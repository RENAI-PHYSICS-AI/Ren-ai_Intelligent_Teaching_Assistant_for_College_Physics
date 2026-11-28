"""Single-process, fail-closed DeepSeek admission broker; never log request data.

Run ``python -m model_broker``. Public TLS and loopback-only lease control use
separate applications, but share one FIFO and one upstream client session.
"""
from __future__ import annotations

import asyncio
import contextlib
import hashlib
import hmac
import ipaddress
import json
import os
import secrets
import signal
import ssl
import time
from collections import deque
from dataclasses import dataclass
from pathlib import Path

from aiohttp import ClientError, ClientSession, ClientTimeout, web


MODEL = "deepseek/deepseek-v4-flash-avx512"
DEFAULT_CIDRS = "192.168.222.144/29,192.168.250.0/24,127.0.0.0/8,::1/128"


@dataclass(frozen=True)
class BrokerConfig:
    internal_key: str
    backend_key: str
    client_keys_file: str
    model: str = MODEL
    backend_url: str = "http://127.0.0.1:1236"
    allowed_cidrs: tuple[str, ...] = tuple(DEFAULT_CIDRS.split(","))
    max_waiters: int = 16
    per_client_limit: int = 2
    wait_timeout: float = 900
    lease_ttl: float = 60
    upstream_timeout: float = 1800
    poll_interval: float = 0.2
    idle_settle: float = 0.4
    body_limit: int = 8 * 1024 * 1024

    @classmethod
    def from_env(cls) -> "BrokerConfig":
        config = cls(
            internal_key=os.environ["MODEL_BROKER_INTERNAL_KEY"],
            backend_key=os.environ["MODEL_BROKER_BACKEND_KEY"],
            client_keys_file=os.environ["MODEL_BROKER_CLIENT_KEYS_FILE"],
            model=os.getenv("MODEL_BROKER_MODEL", MODEL),
            allowed_cidrs=tuple(os.getenv("MODEL_BROKER_ALLOWED_CIDRS", DEFAULT_CIDRS).split(",")),
            max_waiters=int(os.getenv("MODEL_BROKER_MAX_WAITERS", "16")),
            per_client_limit=int(os.getenv("MODEL_BROKER_PER_CLIENT_LIMIT", "2")),
            wait_timeout=float(os.getenv("MODEL_BROKER_WAIT_TIMEOUT", "900")),
        )
        if min(len(config.internal_key), len(config.backend_key)) < 24:
            raise ValueError("Broker credentials must contain at least 24 characters")
        if hmac.compare_digest(config.internal_key, config.backend_key):
            raise ValueError("Internal and backend credentials must be distinct")
        if not (1 <= config.max_waiters <= 128 and 1 <= config.per_client_limit <= 16
                and 1 <= config.wait_timeout <= 3600):
            raise ValueError("Invalid broker admission limits")
        return config


@dataclass
class Lease:
    token: str
    client: str
    internal: bool
    deadline: float
    expires: float
    state: str = "waiting"
    in_flight: bool = False
    released: bool = False
    reason: str = ""


def error(status: int, message: str) -> web.HTTPException:
    classes = {400: web.HTTPBadRequest, 401: web.HTTPUnauthorized,
               403: web.HTTPForbidden, 409: web.HTTPConflict, 410: web.HTTPGone,
               429: web.HTTPTooManyRequests, 502: web.HTTPBadGateway,
               503: web.HTTPServiceUnavailable, 504: web.HTTPGatewayTimeout}
    headers = {"Cache-Control": "no-store"}
    if status in {429, 503}:
        headers["Retry-After"] = "5"
    return classes[status](text=json.dumps({"error": {"message": message}}),
                           content_type="application/json", headers=headers)


class ModelBroker:
    def __init__(self, config: BrokerConfig):
        self.config = config
        self.networks = tuple(ipaddress.ip_network(value.strip()) for value in config.allowed_cidrs)
        self.leases: dict[str, Lease] = {}
        self.waiting: deque[Lease] = deque()
        self.active: Lease | None = None
        self.session: ClientSession | None = None
        self._maintainer: asyncio.Task | None = None
        self._maintain_lock = asyncio.Lock()
        self._idle_since: float | None = None

    async def start(self) -> None:
        self.session = ClientSession(trust_env=False, timeout=ClientTimeout(total=self.config.upstream_timeout))
        self._maintainer = asyncio.create_task(self._sweep())

    async def close(self) -> None:
        if self._maintainer:
            self._maintainer.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._maintainer
        if self.session:
            await self.session.close()

    def authenticate(self, request: web.Request, internal: bool) -> str:
        supplied = request.headers.get("Authorization", "")
        key = supplied[7:] if supplied.startswith("Bearer ") else ""
        if not key or len(key) > 512 or not key.isascii():
            raise error(401, "A valid Bearer credential is required")
        if internal:
            if not hmac.compare_digest(key, self.config.internal_key):
                raise error(401, "A valid internal credential is required")
            return "internal"
        # The peer, never a caller-provided forwarding header, controls LAN access.
        try:
            peer = ipaddress.ip_address(request.remote or "")
        except ValueError:
            raise error(403, "Network is not allowed") from None
        if not any(peer in network for network in self.networks):
            raise error(403, "Network is not allowed")
        digest = hashlib.sha256(key.encode()).hexdigest()
        # Credentials are deliberately reloaded for every request: revocation
        # requires neither a broker restart nor any model interruption.
        try:
            document = json.loads(Path(self.config.client_keys_file).read_text(encoding="utf-8-sig"))
            clients = document["clients"]
            if not isinstance(clients, list):
                raise ValueError
            for client in clients:
                expected = str(client.get("key_sha256", ""))
                if client.get("enabled") is True and len(expected) == 64 and hmac.compare_digest(digest, expected):
                    # Hash, not display name, is the quota identity; duplicate
                    # names or entries cannot create additional quota.
                    if hmac.compare_digest(key, self.config.internal_key) or hmac.compare_digest(key, self.config.backend_key):
                        break
                    return digest
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            raise error(503, "Client credential configuration is unavailable") from None
        raise error(401, "A valid client credential is required")

    def enqueue(self, client: str, internal: bool) -> Lease:
        if len(self.waiting) >= self.config.max_waiters:
            raise error(429, "The model queue is full")
        if not internal and sum(lease.client == client for lease in self.leases.values()) >= self.config.per_client_limit:
            raise error(429, "Client pending request limit reached")
        now = time.monotonic()
        lease = Lease(secrets.token_urlsafe(32), client, internal,
                      now + self.config.wait_timeout,
                      now + self.config.lease_ttl if internal else float("inf"))
        self.leases[lease.token] = lease
        self.waiting.append(lease)
        return lease

    def release(self, lease: Lease, reason: str = "released") -> None:
        lease.released = True
        lease.reason = reason
        if lease is not self.active:
            with contextlib.suppress(ValueError):
                self.waiting.remove(lease)
            self.leases.pop(lease.token, None)
        # An active lease is retained until upstream is confirmed idle; closing
        # an HTTP stream does not prove backend generation has stopped.

    def live_lease(self, token: str) -> Lease:
        lease = self.leases.get(token)
        if not lease or lease.released or time.monotonic() >= lease.expires:
            if lease:
                self.release(lease, "expired")
            raise error(410, "The model lease has expired or was released")
        return lease

    def describe(self, lease: Lease) -> dict:
        position = 0 if lease is self.active else list(self.waiting).index(lease) + 1
        return {"token": lease.token, "state": lease.state, "position": position,
                "ttl": self.config.lease_ttl}

    async def backend_idle(self) -> bool:
        assert self.session is not None
        try:
            async with self.session.get(self.config.backend_url + "/slots",
                                        headers={"Authorization": "Bearer " + self.config.backend_key},
                                        timeout=ClientTimeout(total=3), allow_redirects=False) as response:
                if response.status != 200:
                    raise ValueError
                slots = await response.json()
                idle = isinstance(slots, list) and bool(slots) and all(
                    isinstance(slot, dict) and slot.get("is_processing") is False for slot in slots)
        except (ClientError, asyncio.TimeoutError, ValueError, TypeError):
            idle = False
        if not idle:
            self._idle_since = None
            return False
        now = time.monotonic()
        if self._idle_since is None:
            self._idle_since = now
        return now - self._idle_since >= self.config.idle_settle

    async def maintain(self) -> None:
        async with self._maintain_lock:
            now = time.monotonic()
            for lease in list(self.leases.values()):
                if not lease.released and now >= lease.expires:
                    self.release(lease, "expired")
                elif lease.state == "waiting" and now >= lease.deadline:
                    self.release(lease, "timeout")
            if self.active:
                lease = self.active
                if not lease.released or lease.in_flight or not await self.backend_idle():
                    return
                self.leases.pop(lease.token, None)
                self.active = None
            if self.waiting and await self.backend_idle():
                # A concurrent request may have cancelled while the probe awaited.
                while self.waiting:
                    lease = self.waiting.popleft()
                    if not lease.released and time.monotonic() < min(lease.expires, lease.deadline):
                        lease.state = "active"
                        self.active = lease
                        break
                    self.release(lease, "expired")

    async def _sweep(self) -> None:
        while True:
            await self.maintain()
            await asyncio.sleep(self.config.poll_interval)

    async def health(self, request: web.Request) -> web.Response:
        return web.json_response({"status": "ok"}, headers={"Cache-Control": "no-store"})

    async def lease_create(self, request: web.Request) -> web.Response:
        self.authenticate(request, True)
        lease = self.enqueue("internal", True)
        return web.json_response(self.describe(lease), headers={"Cache-Control": "no-store"})

    async def lease_poll(self, request: web.Request) -> web.Response:
        self.authenticate(request, True)
        lease = self.live_lease(request.match_info["token"])
        lease.expires = time.monotonic() + self.config.lease_ttl
        return web.json_response(self.describe(lease), headers={"Cache-Control": "no-store"})

    async def lease_delete(self, request: web.Request) -> web.Response:
        self.authenticate(request, True)
        lease = self.leases.get(request.match_info["token"])
        if lease:
            self.release(lease)
        return web.json_response({"released": True}, headers={"Cache-Control": "no-store"})

    async def models(self, request: web.Request) -> web.Response:
        self.authenticate(request, bool(request.app[INTERNAL]))
        return web.json_response({"object": "list", "data": [{"id": self.config.model, "object": "model", "owned_by": "local"}]},
                                 headers={"Cache-Control": "no-store"})

    async def queue_status(self, request: web.Request) -> web.Response:
        self.authenticate(request, bool(request.app[INTERNAL]))
        return web.json_response({"active": self.active is not None, "waiting": len(self.waiting), "capacity": self.config.max_waiters},
                                 headers={"Cache-Control": "no-store"})

    async def payload(self, request: web.Request, internal: bool) -> dict:
        try:
            payload = await asyncio.wait_for(request.json(), timeout=30)
        except asyncio.TimeoutError:
            raise error(504, "Request body deadline exceeded") from None
        except (ValueError, UnicodeError):
            raise error(400, "Request must be a JSON object") from None
        if not isinstance(payload, dict) or payload.get("model") != self.config.model:
            raise error(400, "The configured model identifier is required")
        allowed = {"model", "messages", "stream", "stream_options", "max_tokens", "max_completion_tokens", "n",
                   "temperature", "top_p", "top_k", "min_p", "presence_penalty", "frequency_penalty",
                   "repeat_penalty", "seed", "stop", "response_format", "reasoning_effort", "tools", "tool_choice"}
        if set(payload) - allowed:
            raise error(400, "Unsupported completion parameter")
        if type(payload.get("n", 1)) is not int or payload.get("n", 1) != 1:
            raise error(400, "Only n=1 is supported")
        messages = payload.get("messages")
        if not isinstance(messages, list) or not messages or not all(isinstance(item, dict) for item in messages):
            raise error(400, "A nonempty messages array is required")
        if type(payload.get("stream", False)) is not bool:
            raise error(400, "stream must be a boolean")
        if "max_tokens" in payload and "max_completion_tokens" in payload:
            raise error(400, "Specify only one output token limit")
        limit = payload.pop("max_completion_tokens", payload.get("max_tokens", 4096))
        if type(limit) is not int or not 1 <= limit <= (32768 if internal else 8192):
            raise error(400, "Output token limit is outside the allowed range")
        payload["max_tokens"] = limit
        if not internal:
            payload.setdefault("reasoning_effort", "none")
        return payload

    async def wait_active(self, request: web.Request, lease: Lease) -> None:
        while lease is not self.active:
            if request.transport is None or request.transport.is_closing():
                raise ConnectionResetError
            if lease.released or time.monotonic() >= lease.deadline:
                raise error(504, "Model queue wait deadline exceeded")
            await asyncio.sleep(self.config.poll_interval)

    async def disconnected(self, request: web.Request) -> None:
        while request.transport is not None and not request.transport.is_closing():
            await asyncio.sleep(self.config.poll_interval)

    async def perform_proxy(self, request: web.Request, lease: Lease, payload: dict) -> web.StreamResponse:
        state: dict[str, web.StreamResponse] = {}
        try:
            return await asyncio.wait_for(self._proxy(request, lease, payload, state), timeout=self.config.upstream_timeout)
        except asyncio.TimeoutError:
            downstream = state.get("response")
            if downstream is not None and downstream.prepared:
                if request.transport:
                    request.transport.close()
                return downstream
            raise error(504, "Backend request deadline exceeded") from None

    async def _proxy(self, request: web.Request, lease: Lease, payload: dict,
                     state: dict[str, web.StreamResponse]) -> web.StreamResponse:
        assert self.session is not None
        deadline = time.monotonic() + self.config.upstream_timeout
        # Every call, including a repair under a retained lease, probes the
        # backend; a previous process may still be generating after a restart.
        while not await self.backend_idle():
            if time.monotonic() >= deadline:
                raise error(504, "Backend did not become idle before the deadline")
            if lease.released:
                raise error(410, "The model lease was released")
            await asyncio.sleep(self.config.poll_interval)
        if lease.released or time.monotonic() >= lease.expires:
            raise error(410, "The model lease expired")
        self._idle_since = None
        upstream = None
        downstream = None
        try:
            upstream = await self.session.post(
                self.config.backend_url + "/v1/chat/completions", json=payload,
                headers={"Authorization": "Bearer " + self.config.backend_key, "Content-Type": "application/json"},
                timeout=ClientTimeout(total=max(0.01, deadline - time.monotonic())), allow_redirects=False)
            if 300 <= upstream.status < 400:
                raise error(502, "Backend redirects are not permitted")
            downstream = web.StreamResponse(status=upstream.status, headers={
                "Content-Type": upstream.headers.get("Content-Type", "application/json"),
                "Cache-Control": "no-store", "X-Accel-Buffering": "no"})
            state["response"] = downstream
            await downstream.prepare(request)
            async for chunk in upstream.content.iter_chunked(65536):
                await downstream.write(chunk)
            await downstream.write_eof()
            return downstream
        except (ClientError, asyncio.TimeoutError):
            if downstream is not None and downstream.prepared:
                if request.transport:
                    request.transport.close()
                return downstream
            raise error(504, "Backend request failed or exceeded its deadline") from None
        finally:
            if upstream is not None:
                upstream.close()
            self._idle_since = None

    async def completion(self, request: web.Request) -> web.StreamResponse:
        internal = bool(request.app[INTERNAL])
        client = self.authenticate(request, internal)
        if internal:
            lease = self.live_lease(request.headers.get("X-Model-Lease", ""))
            if not lease.internal or lease is not self.active or lease.in_flight:
                raise error(409, "An active, unused internal lease is required")
            lease.in_flight = True
        else:
            # External lease headers are never used to select a reservation.
            lease = self.enqueue(client, False)
        proxy = monitor = None
        try:
            payload = await self.payload(request, internal)
            if not internal:
                await self.wait_active(request, lease)
                self.authenticate(request, False)
            lease.in_flight = True
            proxy = asyncio.create_task(self.perform_proxy(request, lease, payload))
            monitor = asyncio.create_task(self.disconnected(request))
            done, _ = await asyncio.wait({proxy, monitor}, return_when=asyncio.FIRST_COMPLETED)
            if proxy in done:
                return await proxy
            raise ConnectionResetError
        except ConnectionResetError:
            raise web.HTTPServiceUnavailable() from None
        finally:
            try:
                for task in (proxy, monitor):
                    if task is not None:
                        task.cancel()
                        # Retrieve all task failures without letting a failed
                        # response write skip the reservation cleanup below.
                        with contextlib.suppress(asyncio.CancelledError, Exception):
                            await task
            finally:
                lease.in_flight = False
                self._idle_since = None
                if not internal:
                    self.release(lease)

    def application(self, *, internal: bool) -> web.Application:
        app = web.Application(client_max_size=self.config.body_limit)
        app[INTERNAL] = internal
        app.router.add_get("/health", self.health)
        app.router.add_get("/v1/models", self.models)
        app.router.add_get("/v1/queue", self.queue_status)
        app.router.add_post("/v1/chat/completions", self.completion)
        if internal:
            app.router.add_post("/internal/leases", self.lease_create)
            app.router.add_get("/internal/leases/{token}", self.lease_poll)
            app.router.add_delete("/internal/leases/{token}", self.lease_delete)
        return app


INTERNAL = web.AppKey("model_broker_internal", bool)


async def serve() -> None:
    config = BrokerConfig.from_env()
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.minimum_version = ssl.TLSVersion.TLSv1_2
    tls.load_cert_chain(os.environ["MODEL_BROKER_TLS_CERT"], os.environ["MODEL_BROKER_TLS_KEY"])
    broker = ModelBroker(config)
    runners: list[web.AppRunner] = []
    stopped = asyncio.Event()
    loop = asyncio.get_running_loop()
    for signum in (signal.SIGINT, signal.SIGTERM):
        with contextlib.suppress(NotImplementedError):
            loop.add_signal_handler(signum, stopped.set)
    await broker.start()
    try:
        for internal, host, port, context in ((True, "127.0.0.1", 8605, None), (False, "0.0.0.0", 1238, tls)):
            runner = web.AppRunner(broker.application(internal=internal), access_log=None, handler_cancellation=True,
                                   shutdown_timeout=10)
            runners.append(runner)
            await runner.setup()
            await web.TCPSite(runner, host, port, ssl_context=context).start()
        await stopped.wait()
    finally:
        for runner in reversed(runners):
            await runner.cleanup()
        await broker.close()


if __name__ == "__main__":
    asyncio.run(serve())
