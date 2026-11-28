from __future__ import annotations

from collections import deque
import contextvars
from pathlib import Path
import sys
import threading
import time

import pytest
import requests

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import model_broker_client as client
from model_queue import ModelQueueError, ModelQueueFull, ModelQueueTimeout


BASE_URL = "http://127.0.0.1:8605"
TOKEN = "test-lease_token"


def _status(state="active", position=0, *, token=TOKEN, ttl=60):
    return {"token": token, "state": state, "position": position, "ttl": ttl}


class FakeResponse:
    def __init__(self, payload=None, status_code=200):
        self.payload = payload
        self.status_code = status_code

    def json(self):
        if isinstance(self.payload, BaseException):
            raise self.payload
        return self.payload

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass


class FakeTransport:
    def __init__(self, monkeypatch, *responses, delete_error=None):
        self.responses = deque(responses)
        self.calls = []
        self.lock = threading.Lock()
        self.delete_error = delete_error
        monkeypatch.setattr(client.requests, "Session", self.session)

    def session(self):
        transport = self

        class Session:
            trust_env = True

            def __enter__(self):
                return self

            def __exit__(self, *_):
                pass

            def request(self, method, url, **kwargs):
                with transport.lock:
                    transport.calls.append((method, url, kwargs, self.trust_env))
                    if method == "DELETE":
                        result = transport.delete_error or FakeResponse(status_code=204)
                    else:
                        if not transport.responses:
                            raise AssertionError("unexpected HTTP request")
                        result = transport.responses.popleft()
                if isinstance(result, BaseException):
                    raise result
                return result

        return Session()

    def methods(self):
        with self.lock:
            return [call[0] for call in self.calls]


def _queue():
    return client.RemoteSingleSlotQueue(BASE_URL, "internal-secret", poll_interval=0.002)


@pytest.fixture(autouse=True)
def clean_context():
    context_token = client._current_lease.set(None)
    yield
    lease = client._current_lease.get()
    if lease is not None:
        lease.release()
    client._current_lease.reset(context_token)


def test_active_lease_is_bound_to_context_and_release_is_idempotent(monkeypatch):
    transport = FakeTransport(monkeypatch, FakeResponse(_status()))
    lease = _queue().acquire(timeout=1)
    assert client.current_lease_headers() == {"X-Model-Lease": TOKEN}
    assert lease.__enter__() is lease
    lease.release()
    lease.release()
    with pytest.raises(ModelQueueError):
        client.current_lease_headers()
    assert transport.methods() == ["POST", "DELETE"]
    for _, url, kwargs, trust_env in transport.calls:
        assert url.startswith(BASE_URL + "/internal/leases")
        assert kwargs["headers"] == {"Authorization": "Bearer internal-secret"}
        assert kwargs["timeout"] == (3.0, 10.0)
        assert kwargs["allow_redirects"] is False
        assert trust_env is False
    assert transport.calls[0][2]["json"] == {}


def test_waiting_reports_server_positions_and_renews_until_admitted(monkeypatch):
    transport = FakeTransport(
        monkeypatch,
        FakeResponse(_status("waiting", 2)),
        FakeResponse(_status("waiting", 1)),
        FakeResponse(_status()),
    )
    progress = []

    def on_wait(elapsed, position):
        # No active job/authorization exists while a UI wait callback runs.
        with pytest.raises(ModelQueueError):
            client.current_lease_headers()
        progress.append((elapsed, position))

    with _queue().acquire(timeout=1, on_wait=on_wait):
        assert client.current_lease_headers()["X-Model-Lease"] == TOKEN
    assert [position for _, position in progress] == [2, 1]
    assert progress[1][0] >= progress[0][0] >= 0
    assert transport.methods() == ["POST", "GET", "GET", "DELETE"]


def test_wait_deadline_removes_ticket_even_when_delete_fails(monkeypatch):
    transport = FakeTransport(
        monkeypatch,
        FakeResponse(_status("waiting", 1)),
        delete_error=requests.ConnectionError("delete unavailable"),
    )
    queue = client.RemoteSingleSlotQueue(BASE_URL, "internal-secret", poll_interval=1)
    with pytest.raises(ModelQueueTimeout):
        queue.acquire(timeout=0.01)
    assert transport.methods() == ["POST", "DELETE"]


def test_ui_cancellation_removes_waiter_without_masking_exception(monkeypatch):
    class Rerun(BaseException):
        pass

    transport = FakeTransport(
        monkeypatch,
        FakeResponse(_status("waiting", 1)),
        delete_error=requests.ConnectionError("cleanup failed"),
    )

    def cancel(*_):
        raise Rerun("rerun requested")

    with pytest.raises(Rerun, match="rerun requested"):
        _queue().acquire(timeout=1, on_wait=cancel)
    assert transport.methods() == ["POST", "DELETE"]


@pytest.mark.parametrize(
    ("status_code", "exception"),
    [(429, ModelQueueFull), (410, ModelQueueError), (503, ModelQueueError), (401, ModelQueueError), (302, ModelQueueError)],
)
def test_broker_errors_are_mapped_without_following_redirects(monkeypatch, status_code, exception):
    transport = FakeTransport(monkeypatch, FakeResponse(status_code=status_code))
    with pytest.raises(exception):
        _queue().acquire(timeout=1)
    assert transport.methods() == ["POST"]


def test_poll_failure_removes_ticket_and_does_not_expose_token_url(monkeypatch):
    transport = FakeTransport(
        monkeypatch,
        FakeResponse(_status("waiting", 1)),
        requests.ConnectionError(BASE_URL + "/internal/leases/" + TOKEN),
    )
    with pytest.raises(ModelQueueError) as error:
        _queue().acquire(timeout=1)
    assert TOKEN not in str(error.value)
    assert error.value.__suppress_context__ is True
    assert transport.methods() == ["POST", "GET", "DELETE"]


@pytest.mark.parametrize("change", [{"state": []}, {"state": "unknown"}, {"ttl": -1}, {"ttl": float("nan")}, {"position": True}])
def test_invalid_status_cleans_up_known_ticket(monkeypatch, change):
    payload = _status()
    payload.update(change)
    transport = FakeTransport(monkeypatch, FakeResponse(payload))
    with pytest.raises(ModelQueueError):
        _queue().acquire(timeout=1)
    assert transport.methods() == ["POST", "DELETE"]


@pytest.mark.parametrize("payload", [[], None, {"token": "../bad"}, ValueError("malformed JSON")])
def test_invalid_payload_fails_closed(monkeypatch, payload):
    transport = FakeTransport(monkeypatch, FakeResponse(payload))
    with pytest.raises(ModelQueueError):
        _queue().acquire(timeout=1)
    assert transport.methods() == ["POST"]


def test_mismatched_poll_token_only_releases_original_ticket(monkeypatch):
    transport = FakeTransport(
        monkeypatch,
        FakeResponse(_status("waiting", 1)),
        FakeResponse(_status(token="someone-elses-token")),
    )
    with pytest.raises(ModelQueueError):
        _queue().acquire(timeout=1)
    assert transport.calls[-1][1] == BASE_URL + "/internal/leases/" + TOKEN


def test_job_error_is_not_masked_by_failed_release(monkeypatch):
    transport = FakeTransport(
        monkeypatch,
        FakeResponse(_status()),
        delete_error=requests.ConnectionError("delete failed"),
    )
    with pytest.raises(RuntimeError, match="job failed"):
        with _queue().acquire(timeout=1):
            raise RuntimeError("job failed")
    assert transport.methods() == ["POST", "DELETE"]
    with pytest.raises(ModelQueueError):
        client.current_lease_headers()


def test_nested_acquire_is_rejected_without_extra_ticket(monkeypatch):
    transport = FakeTransport(monkeypatch, FakeResponse(_status()))
    queue = _queue()
    with queue.acquire(timeout=1):
        with pytest.raises(ModelQueueError):
            queue.acquire(timeout=1)
    assert transport.methods() == ["POST", "DELETE"]


def test_thread_start_failure_releases_ticket_and_clears_context(monkeypatch):
    transport = FakeTransport(monkeypatch, FakeResponse(_status()))

    def fail_start(_):
        raise RuntimeError("no threads available")

    monkeypatch.setattr(threading.Thread, "start", fail_start)
    with pytest.raises(RuntimeError, match="no threads available"):
        _queue().acquire(timeout=1)
    assert transport.methods() == ["POST", "DELETE"]
    with pytest.raises(ModelQueueError):
        client.current_lease_headers()


def test_heartbeat_renews_then_failure_invalidates_shared_context(monkeypatch):
    monkeypatch.setattr(client, "_HEARTBEAT_INTERVAL", 0.005)
    transport = FakeTransport(
        monkeypatch,
        FakeResponse(_status()),
        FakeResponse(_status()),
        FakeResponse(status_code=503),
    )
    lease = _queue().acquire(timeout=1)
    copied_context = contextvars.copy_context()
    lease._heartbeat_thread.join(timeout=1)
    assert not lease._heartbeat_thread.is_alive()
    assert transport.methods() == ["POST", "GET", "GET", "DELETE"]
    with pytest.raises(ModelQueueError):
        client.current_lease_headers()
    with pytest.raises(ModelQueueError):
        copied_context.run(client.current_lease_headers)
    lease.release()
    assert transport.methods()[-1] == "DELETE"


def test_expired_lease_is_rejected_even_before_next_heartbeat(monkeypatch):
    FakeTransport(monkeypatch, FakeResponse(_status()))
    lease = _queue().acquire(timeout=1)
    with lease._lock:
        lease._expires_at = time.monotonic() - 1
    with pytest.raises(ModelQueueError):
        client.current_lease_headers()
    assert lease._stop.is_set()
    lease.release()


def test_context_manager_entry_failure_releases_ticket(monkeypatch):
    transport = FakeTransport(monkeypatch, FakeResponse(_status()))
    lease = _queue().acquire(timeout=1)
    with lease._lock:
        lease._expires_at = time.monotonic() - 1
    with pytest.raises(ModelQueueError):
        with lease:
            raise AssertionError("expired context manager must not enter")
    assert transport.methods() == ["POST", "DELETE"]
    assert client._current_lease.get() is None


def test_release_stops_heartbeat_and_cross_thread_release_fails_closed(monkeypatch):
    transport = FakeTransport(monkeypatch, FakeResponse(_status()))
    lease = _queue().acquire(timeout=1)
    errors = []

    def release_in_worker():
        try:
            client.current_lease_headers()
        except ModelQueueError:
            errors.append("unbound thread")
        lease.release()

    worker = threading.Thread(target=release_in_worker)
    worker.start()
    worker.join(timeout=1)
    lease._heartbeat_thread.join(timeout=1)
    assert errors == ["unbound thread"]
    assert not worker.is_alive()
    assert not lease._heartbeat_thread.is_alive()
    with pytest.raises(ModelQueueError):
        client.current_lease_headers()
    lease.release()  # Idempotent owner-thread release also clears its context.
    assert client._current_lease.get() is None
    assert transport.methods() == ["POST", "DELETE"]


@pytest.mark.parametrize("url", ["https://example.com", "http://192.168.1.1:8605", "ftp://127.0.0.1", "http://key@127.0.0.1", "http://127.0.0.1?key=secret", "http://127.0.0.1#secret", "http://127.0.0.1/elsewhere", "http://127.0.0.1:bad", "http://127.0.0.1:0"])
def test_broker_url_must_stay_on_loopback(url):
    with pytest.raises(ValueError):
        client.RemoteSingleSlotQueue(url, "internal-secret")


@pytest.mark.parametrize("url", [BASE_URL, "http://localhost:8605/", "https://127.0.0.1:8605", "http://[::1]:8605"])
def test_valid_loopback_urls(url):
    assert client.RemoteSingleSlotQueue(url, "internal-secret").base_url == url.rstrip("/")


@pytest.mark.parametrize("key", ["", " ", "secret\rheader", "secret\nheader"])
def test_internal_key_is_required_and_cannot_inject_headers(key):
    with pytest.raises(ValueError):
        client.RemoteSingleSlotQueue(BASE_URL, key)


def test_no_active_lease_always_fails_closed():
    with pytest.raises(ModelQueueError):
        client.current_lease_headers()
