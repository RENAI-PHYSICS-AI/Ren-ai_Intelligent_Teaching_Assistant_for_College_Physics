from __future__ import annotations

import asyncio
import contextlib
import hashlib
import json
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from aiohttp import ClientSession, web
from aiohttp.test_utils import TestServer

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from model_broker import BrokerConfig, MODEL, ModelBroker


INTERNAL_KEY = "internal-test-credential-0123456789"
BACKEND_KEY = "backend-test-credential-0123456789"
CLIENT_KEY = "client-test-credential-0123456789"
AUTH = {"Authorization": "Bearer " + CLIENT_KEY}
INTERNAL_AUTH = {"Authorization": "Bearer " + INTERNAL_KEY}


def payload(text="test", **kwargs):
    return {"model": MODEL, "messages": [{"role": "user", "content": text}], **kwargs}


async def until(predicate, timeout=2):
    deadline = asyncio.get_running_loop().time() + timeout
    while not predicate():
        if asyncio.get_running_loop().time() >= deadline:
            raise AssertionError("condition was not reached")
        await asyncio.sleep(0.005)


class Backend:
    def __init__(self):
        self.busy = False
        self.available = True
        self.hold = False
        self.finish = asyncio.Event()
        self.calls = []
        self.authorization = []

    async def slots(self, request):
        if not self.available:
            return web.Response(status=503)
        return web.json_response([{"id": 0, "is_processing": self.busy}])

    async def completion(self, request):
        self.authorization.append(request.headers.get("Authorization"))
        data = await request.json()
        self.calls.append(data)
        self.busy = True
        if data.get("stream"):
            response = web.StreamResponse(headers={"Content-Type": "text/event-stream"})
            await response.prepare(request)
            await response.write(b'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n')
            if self.hold:
                await self.finish.wait()
            self.busy = False
            with contextlib.suppress(ConnectionResetError):
                await response.write(b"data: [DONE]\n\n")
                await response.write_eof()
            return response
        if self.hold:
            await self.finish.wait()
        self.busy = False
        return web.json_response({"choices": [{"message": {"content": "ok"}}]})


@asynccontextmanager
async def setup(tmp_path, **overrides):
    keys_file = tmp_path / "clients.json"
    keys_file.write_text(json.dumps({"clients": [{"name": "tester", "enabled": True,
                      "key_sha256": hashlib.sha256(CLIENT_KEY.encode()).hexdigest()}]}))
    backend = Backend()
    upstream = web.Application()
    upstream.router.add_get("/slots", backend.slots)
    upstream.router.add_post("/v1/chat/completions", backend.completion)
    async with TestServer(upstream) as upstream_server:
        config = BrokerConfig(INTERNAL_KEY, BACKEND_KEY, str(keys_file),
                              backend_url=str(upstream_server.make_url("/")).rstrip("/"),
                              poll_interval=0.005, idle_settle=0.015, **overrides)
        broker = ModelBroker(config)
        await broker.start()
        async with TestServer(broker.application(internal=False)) as public, TestServer(broker.application(internal=True)) as internal:
            async with ClientSession() as client:
                try:
                    yield broker, backend, public, internal, client, keys_file
                finally:
                    backend.finish.set()
                    await broker.close()


async def acquire(client, internal, broker):
    response = await client.post(internal.make_url("/internal/leases"), headers=INTERNAL_AUTH, json={})
    assert response.status == 200
    data = await response.json()
    await until(lambda: broker.active is not None and broker.active.token == data["token"])
    return data["token"], {**INTERNAL_AUTH, "X-Model-Lease": data["token"]}


def test_authentication_and_private_routes(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (_, _, public, internal, client, _):
            for headers in ({}, INTERNAL_AUTH, {"Authorization": "Bearer " + BACKEND_KEY}):
                response = await client.get(public.make_url("/v1/models"), headers=headers)
                assert response.status == 401
            response = await client.post(public.make_url("/internal/leases"), headers=INTERNAL_AUTH, json={})
            assert response.status == 404
            response = await client.post(internal.make_url("/internal/leases"), headers=AUTH, json={})
            assert response.status == 401
            response = await client.get(public.make_url("/health"))
            assert await response.json() == {"status": "ok"}
            response = await client.get(public.make_url("/v1/models"), headers=AUTH)
            assert (await response.json())["data"][0]["id"] == MODEL
    asyncio.run(scenario())


def test_json_sse_and_payload_boundaries(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (_, backend, public, _, client, _):
            url = public.make_url("/v1/chat/completions")
            for override in ({"model": "wrong"}, {"n": 2}, {"max_tokens": 8193}, {"max_tokens": -1},
                             {"max_tokens": True}, {"stream": "true"}, {"id_slot": 0}):
                response = await client.post(url, headers=AUTH, json=payload(**override))
                assert response.status == 400
            response = await client.post(url, headers=AUTH, json=payload())
            assert response.status == 200
            assert (await response.json())["choices"][0]["message"]["content"] == "ok"
            assert backend.calls[-1]["max_tokens"] == 4096
            assert backend.authorization == ["Bearer " + BACKEND_KEY]
            response = await client.post(url, headers=AUTH, json=payload(stream=True, max_completion_tokens=8192))
            assert response.status == 200
            assert "text/event-stream" in response.headers["Content-Type"]
            assert "[DONE]" in await response.text()
            assert backend.calls[-1]["max_tokens"] == 8192
    asyncio.run(scenario())


def test_lease_keeps_whole_exam_and_repairs_atomic(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (broker, backend, public, internal, client, _):
            token, headers = await acquire(client, internal, broker)
            external = asyncio.create_task(client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload("external")))
            await until(lambda: len(broker.waiting) == 1)
            for title in ("exam", "repair"):
                response = await client.post(internal.make_url("/v1/chat/completions"), headers=headers,
                                             json=payload(title, max_tokens=32768))
                assert response.status == 200
                await response.read()
            assert not external.done()
            response = await client.get(internal.make_url("/internal/leases/" + token), headers=INTERNAL_AUTH)
            state = await response.json()
            assert state["state"] == "active" and state["position"] == 0 and state["ttl"] == 60
            await client.delete(internal.make_url("/internal/leases/" + token), headers=INTERNAL_AUTH)
            response = await asyncio.wait_for(external, 2)
            assert response.status == 200
            await response.read()
            assert [call["messages"][0]["content"] for call in backend.calls] == ["exam", "repair", "external"]
            response = await client.delete(internal.make_url("/internal/leases/" + token), headers=INTERNAL_AUTH)
            assert response.status == 200
    asyncio.run(scenario())


def test_external_header_cannot_bypass_lease_or_fifo(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (broker, backend, public, internal, client, _):
            token, _ = await acquire(client, internal, broker)
            external = asyncio.create_task(client.post(public.make_url("/v1/chat/completions"),
                           headers={**AUTH, "X-Model-Lease": token}, json=payload()))
            await until(lambda: len(broker.waiting) == 1)
            assert backend.calls == []
            await client.delete(internal.make_url("/internal/leases/" + token), headers=INTERNAL_AUTH)
            response = await asyncio.wait_for(external, 2)
            assert response.status == 200
            await response.read()
    asyncio.run(scenario())


def test_queue_capacity_timeout_and_per_client_quota(tmp_path):
    async def scenario():
        async with setup(tmp_path, max_waiters=3, per_client_limit=2, wait_timeout=0.15) as (broker, _, public, internal, client, _):
            await acquire(client, internal, broker)
            url = public.make_url("/v1/chat/completions")
            tasks = [asyncio.create_task(client.post(url, headers=AUTH, json=payload())) for _ in range(2)]
            await until(lambda: len(broker.waiting) == 2)
            response = await client.post(url, headers=AUTH, json=payload())
            assert response.status == 429 and response.headers["Retry-After"] == "5"
            for task in tasks:
                response = await asyncio.wait_for(task, 2)
                assert response.status == 504
            assert len(broker.waiting) == 0
            broker.enqueue("one", False)
            broker.enqueue("two", False)
            broker.enqueue("three", False)
            response = await client.post(internal.make_url("/internal/leases"), headers=INTERNAL_AUTH, json={})
            assert response.status == 429
    asyncio.run(scenario())


def test_restart_and_backend_failure_fail_closed(tmp_path):
    async def scenario():
        async with setup(tmp_path, wait_timeout=0.12) as (broker, backend, public, _, client, _):
            for busy, available in ((True, True), (False, False)):
                backend.busy, backend.available = busy, available
                response = await client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload())
                assert response.status == 504
                assert backend.calls == [] and not broker.waiting
    asyncio.run(scenario())


def test_expired_inflight_lease_holds_reservation(tmp_path):
    async def scenario():
        async with setup(tmp_path, lease_ttl=0.09) as (broker, backend, public, internal, client, _):
            token, headers = await acquire(client, internal, broker)
            backend.hold = True
            running = asyncio.create_task(client.post(internal.make_url("/v1/chat/completions"), headers=headers, json=payload("exam")))
            await until(lambda: len(backend.calls) == 1)
            response = await client.post(internal.make_url("/v1/chat/completions"), headers=headers, json=payload("double"))
            assert response.status == 409
            await until(lambda: broker.active is not None and broker.active.released)
            assert broker.active.in_flight
            response = await client.get(internal.make_url("/internal/leases/" + token), headers=INTERNAL_AUTH)
            assert response.status == 410
            waiting = asyncio.create_task(client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload("next")))
            await until(lambda: len(broker.waiting) == 1)
            assert len(backend.calls) == 1
            backend.hold = False
            backend.finish.set()
            response = await running
            await response.read()
            response = await asyncio.wait_for(waiting, 2)
            assert response.status == 200
            await response.read()
            assert len(backend.calls) == 2
    asyncio.run(scenario())


def test_waiting_disconnect_removes_fifo_ticket(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (broker, _, public, internal, client, _):
            await acquire(client, internal, broker)
            task = asyncio.create_task(client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload()))
            await until(lambda: len(broker.waiting) == 1)
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
            await until(lambda: not broker.waiting)
    asyncio.run(scenario())


def test_stream_disconnect_keeps_slot_until_backend_idle(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (broker, backend, public, _, client, _):
            backend.hold = True
            response = await client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload(stream=True))
            await response.content.readany()
            response.close()
            await until(lambda: broker.active is not None and broker.active.released)
            assert backend.busy and not broker.active.in_flight
            waiting = asyncio.create_task(client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload()))
            await until(lambda: len(broker.waiting) == 1)
            assert len(backend.calls) == 1
            backend.hold = False
            backend.finish.set()
            # The mock HTTP handler can be cancelled by transport shutdown;
            # model worker completion is an independent event in production.
            backend.busy = False
            await until(lambda: not backend.busy)
            response = await asyncio.wait_for(waiting, 2)
            assert response.status == 200
            await response.read()
    asyncio.run(scenario())


def test_revocation_reloads_and_cancels_waiting_request(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (broker, backend, public, internal, client, keys_file):
            token, _ = await acquire(client, internal, broker)
            waiting = asyncio.create_task(client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload()))
            await until(lambda: len(broker.waiting) == 1)
            keys_file.write_text('{"clients": []}')
            response = await client.get(public.make_url("/v1/models"), headers=AUTH)
            assert response.status == 401
            await client.delete(internal.make_url("/internal/leases/" + token), headers=INTERNAL_AUTH)
            response = await asyncio.wait_for(waiting, 2)
            assert response.status == 401 and backend.calls == []
    asyncio.run(scenario())


def test_forwarded_header_cannot_override_cidr(tmp_path):
    async def scenario():
        async with setup(tmp_path, allowed_cidrs=("192.168.222.144/29",)) as (_, _, public, _, client, _):
            response = await client.get(public.make_url("/v1/models"), headers={**AUTH, "X-Forwarded-For": "192.168.222.147"})
            assert response.status == 403
    asyncio.run(scenario())


def test_lease_renewal_expiry_and_fifo_cancellation(tmp_path):
    async def scenario():
        async with setup(tmp_path, lease_ttl=0.15) as (broker, _, _, internal, client, _):
            first, _ = await acquire(client, internal, broker)
            tokens = []
            for _ in range(2):
                response = await client.post(internal.make_url("/internal/leases"), headers=INTERNAL_AUTH, json={})
                tokens.append((await response.json())["token"])
            response = await client.get(internal.make_url("/internal/leases/" + tokens[1]), headers=INTERNAL_AUTH)
            assert (await response.json())["position"] == 2
            await client.delete(internal.make_url("/internal/leases/" + tokens[0]), headers=INTERNAL_AUTH)
            await client.delete(internal.make_url("/internal/leases/" + first), headers=INTERNAL_AUTH)
            await until(lambda: broker.active is not None and broker.active.token == tokens[1])
            before = broker.active.expires
            await client.get(internal.make_url("/internal/leases/" + tokens[1]), headers=INTERNAL_AUTH)
            assert broker.active.expires > before
            await until(lambda: tokens[1] not in broker.leases)
            response = await client.get(internal.make_url("/internal/leases/" + tokens[1]), headers=INTERNAL_AUTH)
            assert response.status == 410
    asyncio.run(scenario())


def test_full_proxy_deadline_and_unexpected_failure_always_release(tmp_path):
    async def scenario():
        async with setup(tmp_path, upstream_timeout=0.05) as (broker, _, public, _, client, _):
            async def slow_proxy(request, lease, body, state):
                # Includes arbitrary downstream write backpressure: the outer
                # deadline surrounds the entire operation, not only HTTP I/O.
                await asyncio.sleep(60)
            broker._proxy = slow_proxy
            response = await client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload())
            assert response.status == 504
            await until(lambda: broker.active is None)
            async def broken_proxy(request, lease, body):
                raise RuntimeError("simulated failed response writer")
            broker.perform_proxy = broken_proxy
            response = await client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload())
            assert response.status == 500
            await until(lambda: broker.active is None)
            assert not broker.leases
    asyncio.run(scenario())


def test_body_limit_and_no_nonascii_bearer_crash(tmp_path):
    async def scenario():
        async with setup(tmp_path, body_limit=256) as (broker, backend, public, _, client, _):
            response = await client.get(public.make_url("/v1/models"), headers={"Authorization": "Bearer café"})
            assert response.status == 401
            response = await client.post(public.make_url("/v1/chat/completions"), headers=AUTH, json=payload("x" * 512))
            assert response.status == 413
            await until(lambda: not broker.leases)
            assert backend.calls == []
    asyncio.run(scenario())


def test_shared_key_limit_loads_from_environment(monkeypatch, tmp_path):
    monkeypatch.setenv('MODEL_BROKER_INTERNAL_KEY', INTERNAL_KEY)
    monkeypatch.setenv('MODEL_BROKER_BACKEND_KEY', BACKEND_KEY)
    monkeypatch.setenv('MODEL_BROKER_CLIENT_KEYS_FILE', str(tmp_path / 'clients.json'))
    monkeypatch.setenv('MODEL_BROKER_PER_CLIENT_LIMIT', '16')
    monkeypatch.setenv('MODEL_BROKER_MAX_WAITERS', '16')
    config = BrokerConfig.from_env()
    assert config.per_client_limit == 16
    assert config.max_waiters == 16


def test_shared_key_counts_active_request_in_sixteen_request_limit(tmp_path):
    broker = ModelBroker(BrokerConfig(INTERNAL_KEY, BACKEND_KEY, str(tmp_path / 'clients.json'),
                                     per_client_limit=16))
    active = broker.enqueue('shared-key', False)
    broker.waiting.popleft()
    active.state = 'active'
    broker.active = active
    for _ in range(15):
        broker.enqueue('shared-key', False)
    assert len(broker.waiting) == 15
    try:
        broker.enqueue('shared-key', False)
    except web.HTTPTooManyRequests as exc:
        assert 'Client pending request limit' in exc.text
    else:
        raise AssertionError('The active request must count toward the shared-key limit')


def test_sixteen_shared_key_requests_wait_until_exam_repairs_finish(tmp_path):
    async def scenario():
        async with setup(tmp_path, per_client_limit=16) as (broker, backend, public, internal, client, _):
            token, headers = await acquire(client, internal, broker)
            pending = []
            try:
                for index in range(16):
                    pending.append(asyncio.create_task(client.post(
                        public.make_url('/v1/chat/completions'), headers=AUTH,
                        json=payload(f'shared-{index}'))))
                    await until(lambda: len(broker.waiting) == len(pending))
                rejected = await client.post(public.make_url('/v1/chat/completions'),
                                             headers=AUTH, json=payload('over-limit'))
                assert rejected.status == 429
                for text in ('exam', 'repair-one', 'repair-two'):
                    response = await client.post(internal.make_url('/v1/chat/completions'),
                                                 headers=headers, json=payload(text))
                    assert response.status == 200
                    await response.read()
                assert all(not task.done() for task in pending)
                await client.delete(internal.make_url('/internal/leases/' + token), headers=INTERNAL_AUTH)
                responses = await asyncio.wait_for(asyncio.gather(*pending), timeout=5)
                assert all(response.status == 200 for response in responses)
                for response in responses:
                    await response.read()
                assert [call['messages'][0]['content'] for call in backend.calls] == (
                    ['exam', 'repair-one', 'repair-two'] + [f'shared-{index}' for index in range(16)])
            finally:
                for task in pending:
                    if not task.done():
                        task.cancel()
                await asyncio.gather(*pending, return_exceptions=True)
    asyncio.run(scenario())
