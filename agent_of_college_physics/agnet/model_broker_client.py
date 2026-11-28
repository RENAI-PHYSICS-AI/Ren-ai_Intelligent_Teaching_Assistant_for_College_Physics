"""Fail-closed client for the shared, single-slot model broker.

The broker owns FIFO ordering.  A lease covers one complete application job,
including its follow-up/repair requests, rather than one HTTP completion.
"""

from __future__ import annotations

import contextvars
import ipaddress
import math
import re
import threading
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from urllib.parse import quote, urlsplit

import requests

from model_queue import ModelQueueError, ModelQueueFull, ModelQueueTimeout


_HTTP_TIMEOUT = (3.0, 10.0)
_HEARTBEAT_INTERVAL = 10.0
_TOKEN_PATTERN = re.compile(r"[A-Za-z0-9_-]{1,256}\Z")
_current_lease: contextvars.ContextVar[RemoteModelLease | None] = contextvars.ContextVar(
    "physics_model_broker_lease", default=None
)


@dataclass(frozen=True)
class _TicketStatus:
    state: str
    position: int
    ttl: float


def _validate_base_url(base_url: str) -> str:
    """Keep the broker's privileged internal key on the local host only."""
    if not isinstance(base_url, str):
        raise ValueError("model broker URL must be an HTTP(S) loopback URL")
    try:
        parsed = urlsplit(base_url)
        host = parsed.hostname
        if host == "localhost":
            loopback = True
        else:
            loopback = bool(host and ipaddress.ip_address(host).is_loopback)
        port = parsed.port  # Also validate invalid/non-numeric ports.
    except (TypeError, ValueError):
        raise ValueError("model broker URL must be an HTTP(S) loopback URL") from None
    if (
        parsed.scheme not in {"http", "https"}
        or not loopback
        or parsed.username is not None
        or parsed.password is not None
        or parsed.query
        or parsed.fragment
        or parsed.path not in {"", "/"}
        or port == 0
    ):
        raise ValueError("model broker URL must be an HTTP(S) loopback URL")
    return base_url.rstrip("/")


def _ticket_token(payload: Mapping[str, object]) -> str:
    token = payload.get("token")
    if not isinstance(token, str) or not _TOKEN_PATTERN.fullmatch(token):
        raise ModelQueueError("共享模型排队服务返回了无效的租约。")
    return token


def _ticket_status(payload: Mapping[str, object], token: str) -> _TicketStatus:
    if _ticket_token(payload) != token:
        raise ModelQueueError("共享模型排队服务返回了不匹配的租约。")
    state = payload.get("state")
    position = payload.get("position")
    ttl = payload.get("ttl")
    if (
        not isinstance(state, str)
        or state not in {"waiting", "active"}
        or not isinstance(position, int)
        or isinstance(position, bool)
        or position < (1 if state == "waiting" else 0)
        or (state == "active" and position != 0)
        or not isinstance(ttl, (int, float))
        or isinstance(ttl, bool)
        or not math.isfinite(ttl)
        or ttl <= 0
    ):
        raise ModelQueueError("共享模型排队服务返回了无效的租约状态。")
    return _TicketStatus(str(state), position, float(ttl))


def current_lease_headers() -> dict[str, str]:
    """Return proof of admission, or refuse a call without a healthy lease."""
    lease = _current_lease.get()
    if lease is None:
        raise ModelQueueError("尚未取得共享模型租约，请先进入模型队列。")
    return lease._headers()


class RemoteModelLease:
    """An application-job lease, renewed until release or the first failure."""

    def __init__(
        self, queue: RemoteSingleSlotQueue, token: str, expires_at: float, ttl: float
    ) -> None:
        self._queue = queue
        self._token = token
        self._expires_at = expires_at
        self._renew_interval = min(_HEARTBEAT_INTERVAL, ttl / 3)
        self._lock = threading.Lock()
        self._released = False
        self._healthy = True
        self._stop = threading.Event()
        self._heartbeat_thread = threading.Thread(
            target=self._heartbeat, name="model-broker-heartbeat", daemon=True
        )

    def _headers(self) -> dict[str, str]:
        with self._lock:
            if self._released or not self._healthy or time.monotonic() >= self._expires_at:
                self._healthy = False
                self._stop.set()
                raise ModelQueueError("共享模型租约已失效，请重新排队后重试。")
            return {"X-Model-Lease": self._token}

    def _heartbeat(self) -> None:
        while not self._stop.wait(self._renew_interval):
            try:
                self._headers()
                started = time.monotonic()
                payload = self._queue._request("GET", self._queue._lease_path(self._token))
                status = _ticket_status(payload, self._token)
                if status.state != "active" or time.monotonic() >= started + status.ttl:
                    raise ModelQueueError("共享模型租约已失效，请重新排队后重试。")
                with self._lock:
                    if self._released or not self._healthy:
                        return
                    # Counting from request start is conservative about transport delay.
                    self._expires_at = started + status.ttl
                    self._renew_interval = min(_HEARTBEAT_INTERVAL, status.ttl / 3)
            except BaseException:
                # A renewal may have failed after the server accepted it.  Never
                # guess: require a new queue admission instead of reusing this lease.
                with self._lock:
                    self._healthy = False
                self._stop.set()
                try:
                    self.release()
                except BaseException:
                    pass
                return

    def release(self) -> None:
        # ContextVars cannot be cleared in another thread's context.  Release
        # still invalidates the shared object; a later owner-thread call clears it.
        if _current_lease.get() is self:
            _current_lease.set(None)
        with self._lock:
            if self._released:
                return
            self._released = True
            self._healthy = False
        self._stop.set()
        self._queue._release_ticket(self._token)

    def __enter__(self) -> RemoteModelLease:
        try:
            self._headers()
        except BaseException:
            try:
                self.release()
            except BaseException:
                pass
            raise
        return self

    def __exit__(self, exc_type, exc, traceback) -> None:
        if exc_type is None:
            self.release()
            return
        try:
            self.release()
        except BaseException:
            # Cleanup must not replace a failed job, cancellation or UI rerun.
            pass


class RemoteSingleSlotQueue:
    """HTTP adapter for a bounded FIFO broker shared by all model consumers."""

    def __init__(self, base_url: str, api_key: str, *, poll_interval: float = 1.0) -> None:
        self.base_url = _validate_base_url(base_url)
        if not isinstance(api_key, str) or not api_key.strip() or "\r" in api_key or "\n" in api_key:
            raise ValueError("model broker internal key must be configured")
        if not math.isfinite(poll_interval) or poll_interval <= 0:
            raise ValueError("poll_interval must be positive and finite")
        self._api_key = api_key.strip()
        self.poll_interval = poll_interval

    @staticmethod
    def _lease_path(token: str) -> str:
        return "/internal/leases/" + quote(token, safe="")

    def _request(self, method: str, path: str) -> Mapping[str, object]:
        try:
            # Sessions are per-request because acquisitions and heartbeats run
            # concurrently.  Neither proxies nor redirects may receive this key.
            with requests.Session() as session:
                session.trust_env = False
                with session.request(
                    method,
                    self.base_url + path,
                    headers={"Authorization": "Bearer " + self._api_key},
                    json={} if method == "POST" else None,
                    timeout=_HTTP_TIMEOUT,
                    allow_redirects=False,
                ) as response:
                    status_code = response.status_code
                    if method == "DELETE" and (200 <= status_code < 300 or status_code in {404, 410}):
                        return {}
                    if status_code == 429:
                        raise ModelQueueFull("共享教研模型排队人数已达上限，请稍后重试。")
                    if status_code == 410:
                        raise ModelQueueError("共享模型租约已过期，请重新排队后重试。")
                    if not 200 <= status_code < 300:
                        raise ModelQueueError("共享模型排队服务暂时不可用，请稍后重试。")
                    payload = response.json()
                    if not isinstance(payload, Mapping):
                        raise ModelQueueError("共享模型排队服务返回了无效的响应。")
                    return payload
        except (requests.RequestException, ValueError):
            # Request exceptions contain the lease URL.  Suppress that detail
            # instead of exposing tokens through error messages or chaining.
            raise ModelQueueError("共享模型排队服务暂时不可用，请稍后重试。") from None

    def _release_ticket(self, token: str) -> None:
        try:
            self._request("DELETE", self._lease_path(token))
        except Exception:
            # The server expires abandoned tickets; a failed DELETE must not
            # turn a successful job into a failure or mask the original error.
            pass

    def acquire(
        self,
        *,
        timeout: float | None = None,
        on_wait: Callable[[float, int], None] | None = None,
    ) -> RemoteModelLease:
        if timeout is not None and (not math.isfinite(timeout) or timeout <= 0):
            raise ValueError("timeout must be positive and finite")
        if _current_lease.get() is not None:
            raise ModelQueueError("当前任务已有共享模型租约，不能重复排队。")
        started = time.monotonic()
        deadline = None if timeout is None else started + timeout
        token: str | None = None
        lease: RemoteModelLease | None = None
        try:
            requested_at = time.monotonic()
            payload = self._request("POST", "/internal/leases")
            token = _ticket_token(payload)
            while True:
                status = _ticket_status(payload, token)
                now = time.monotonic()
                if deadline is not None and now >= deadline:
                    raise ModelQueueTimeout("等待共享教研模型超时，请稍后重试。")
                if now >= requested_at + status.ttl:
                    raise ModelQueueError("共享模型租约已失效，请重新排队后重试。")
                if status.state == "active":
                    lease = RemoteModelLease(self, token, requested_at + status.ttl, status.ttl)
                    _current_lease.set(lease)
                    lease._heartbeat_thread.start()
                    return lease
                # UI callbacks run outside HTTP requests and all lease locks.
                if on_wait is not None:
                    on_wait(now - started, status.position)
                remaining = None if deadline is None else deadline - time.monotonic()
                if remaining is not None and remaining <= 0:
                    raise ModelQueueTimeout("等待共享教研模型超时，请稍后重试。")
                delay = min(self.poll_interval, status.ttl / 3)
                time.sleep(delay if remaining is None else min(delay, remaining))
                if deadline is not None and time.monotonic() >= deadline:
                    raise ModelQueueTimeout("等待共享教研模型超时，请稍后重试。")
                requested_at = time.monotonic()
                payload = self._request("GET", self._lease_path(token))
        except BaseException:
            try:
                if lease is not None:
                    lease.release()
                elif token is not None:
                    self._release_ticket(token)
            except BaseException:
                pass
            raise
