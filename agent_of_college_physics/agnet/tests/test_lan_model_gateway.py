from __future__ import annotations

import asyncio
import hashlib
import json
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from unittest.mock import Mock

import pytest
from aiohttp import ClientError, ClientSession, web
from aiohttp.test_utils import TestServer, make_mocked_request

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from lan_model_gateway import Gateway, GatewayConfig
from model_broker import MODEL as DEEPSEEK_MODEL


MIMO_MODEL = "mimo-vl-local-prod"
INTERNAL_KEY = "internal-lan-test-credential-0123456789"
DEEPSEEK_KEY = "deepseek-lan-test-backend-0123456789"
MIMO_KEY = "mimo-lan-test-backend-0123456789"
CLIENT_KEY = "client-lan-test-credential-0123456789"
AUTH = {"Authorization": "Bearer " + CLIENT_KEY}


class InferenceTestServer(TestServer):
    async def _make_runner(self, **kwargs):
        # TestServer normally cancels handlers on client disconnect, unlike
        # production web.run_app. Inference continues after a socket closes.
        kwargs["handler_cancellation"] = False
        return await super()._make_runner(**kwargs)


def payload(text="test", *, model=MIMO_MODEL, **kwargs):
    return {"model": model, "messages": [{"role": "user", "content": text}], **kwargs}


async def until(predicate, timeout=2):
    deadline = asyncio.get_running_loop().time() + timeout
    while not predicate():
        if asyncio.get_running_loop().time() >= deadline:
            raise AssertionError("condition was not reached")
        await asyncio.sleep(0.005)


class Backend:
    """A backend that keeps generating after its downstream disconnects."""

    def __init__(self, model):
        self.model = model
        self.calls = []
        self.headers = []
        self.active = set()
        self.releases = {}
        self.hold = False
        self.maximum_active = 0
        self.stream_disconnected = False

    async def models(self, request):
        self.headers.append(dict(request.headers))
        return web.json_response({"object": "list", "data": [{"id": self.model}]})

    async def queue(self, request):
        self.headers.append(dict(request.headers))
        return web.json_response({"active": bool(self.active), "waiting": 0})

    async def slots(self, request):
        return web.json_response(
            [{"id": index, "is_processing": index < len(self.active)} for index in range(4)]
        )

    async def completion(self, request):
        body = await request.json()
        self.calls.append(body)
        self.headers.append(dict(request.headers))
        index = len(self.calls) - 1
        self.active.add(index)
        self.maximum_active = max(self.maximum_active, len(self.active))
        release = self.releases[index] = asyncio.Event()
        try:
            if body.get("stream"):
                response = web.StreamResponse(headers={"Content-Type": "text/event-stream"})
                await response.prepare(request)
                await response.write(b'data: {"choices":[{"delta":{"content":"first"}}]}\n\n')
                if self.hold:
                    await release.wait()
                try:
                    await response.write(b"data: [DONE]\n\n")
                    await response.write_eof()
                except (ConnectionResetError, RuntimeError):
                    self.stream_disconnected = True
                return response
            if self.hold:
                await release.wait()
            return web.json_response({"choices": [{"message": {"content": "ok"}}]})
        finally:
            self.active.discard(index)

    def release_all(self):
        self.hold = False
        for event in self.releases.values():
            event.set()


@asynccontextmanager
async def setup(tmp_path, **overrides):
    registry = tmp_path / "clients.json"
    registry.write_text(json.dumps({"clients": [{
        "name": "lan-shared", "enabled": True,
        "key_sha256": hashlib.sha256(CLIENT_KEY.encode()).hexdigest(),
    }]}), encoding="utf-8")
    mimo, deepseek = Backend(MIMO_MODEL), Backend(DEEPSEEK_MODEL)

    def application(backend):
        app = web.Application()
        app.router.add_get("/slots", backend.slots)
        app.router.add_get("/v1/models", backend.models)
        app.router.add_get("/v1/queue", backend.queue)
        app.router.add_post("/v1/chat/completions", backend.completion)
        return app

    async with InferenceTestServer(application(mimo)) as mimo_server, InferenceTestServer(application(deepseek)) as deepseek_server:
        config = GatewayConfig(
            INTERNAL_KEY, DEEPSEEK_KEY, MIMO_KEY, str(registry),
            mimo_url=str(mimo_server.make_url("/")).rstrip("/"),
            deepseek_url=str(deepseek_server.make_url("/")).rstrip("/"),
            poll_interval=0.005, **overrides,
        )
        gateway = Gateway(config)
        async with InferenceTestServer(gateway.application()) as server:
            async with ClientSession() as client:
                try:
                    yield gateway, mimo, deepseek, server, client, registry
                finally:
                    mimo.release_all()
                    deepseek.release_all()


def test_public_authentication_revocation_and_fail_closed_registry(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (_, _, _, server, client, registry):
            for model in ("mimo", "deepseek"):
                url = server.make_url(f"/{model}/v1/models")
                for key in (None, "wrong", INTERNAL_KEY, DEEPSEEK_KEY, MIMO_KEY):
                    headers = {} if key is None else {"Authorization": "Bearer " + key}
                    response = await client.get(url, headers=headers)
                    assert response.status == 401
                    await response.read()
                response = await client.get(url, headers=AUTH)
                assert response.status == 200
                data = await response.json()
                assert data["data"][0]["id"] == (MIMO_MODEL if model == "mimo" else DEEPSEEK_MODEL)
            document = json.loads(registry.read_text())
            document["clients"][0]["enabled"] = False
            registry.write_text(json.dumps(document))
            for model in ("mimo", "deepseek"):
                response = await client.get(server.make_url(f"/{model}/v1/models"), headers=AUTH)
                assert response.status == 401
                await response.read()
            registry.write_text("invalid registry")
            response = await client.get(server.make_url("/mimo/v1/models"), headers=AUTH)
            assert response.status == 503
    asyncio.run(scenario())


def test_forwarded_headers_cannot_authorize_a_non_loopback_peer(tmp_path):
    gateway = Gateway(GatewayConfig(INTERNAL_KEY, DEEPSEEK_KEY, MIMO_KEY,
                                    str(tmp_path / "clients.json")))
    transport = Mock()
    transport.get_extra_info.side_effect = lambda name, default=None: (
        ("203.0.113.7", 1234) if name == "peername" else default
    )
    request = make_mocked_request("GET", "/mimo/v1/models", transport=transport,
                                 headers={**AUTH, "X-Forwarded-For": "127.0.0.1"})
    with pytest.raises(web.HTTPForbidden):
        gateway.authenticate(request, "mimo")


def test_private_routes_and_unbounded_backend_parameters_are_unavailable(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (_, mimo, _, server, client, _):
            for path in ("/mimo/slots", "/mimo/v1/slots", "/deepseek/internal/leases", "/v1/models"):
                response = await client.get(server.make_url(path), headers=AUTH)
                assert response.status == 404
                await response.read()
            url = server.make_url("/mimo/v1/chat/completions")
            for override in ({"model": "wrong"}, {"n": 2}, {"n": True},
                             {"max_tokens": 8193}, {"max_tokens": -1},
                             {"max_tokens": True}, {"stream": "true"},
                             {"id_slot": 0}, {"cache_prompt": True}):
                response = await client.post(url, headers=AUTH, json=payload(**override))
                assert response.status == 400, override
                await response.read()
            assert mimo.calls == []
    asyncio.run(scenario())


def test_json_and_image_payloads_preserve_correct_backend_credentials(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (_, mimo, deepseek, server, client, _):
            spoofed = {**AUTH, "X-Model-Lease": "private-lease", "X-Forwarded-For": "203.0.113.7"}
            response = await client.post(server.make_url("/deepseek/v1/chat/completions"),
                                         headers=spoofed, json=payload(model=DEEPSEEK_MODEL))
            assert response.status == 200
            await response.read()
            assert deepseek.headers[-1]["Authorization"] == AUTH["Authorization"]
            assert "X-Model-Lease" not in deepseek.headers[-1]
            assert "X-Forwarded-For" not in deepseek.headers[-1]
            messages = [{"role": "user", "content": [
                {"type": "text", "text": "Describe the image"},
                {"type": "image_url", "image_url": {"url": "data:image/png;base64,aGVsbG8="}},
            ]}]
            response = await client.post(server.make_url("/mimo/v1/chat/completions"),
                                         headers=spoofed, json={**payload(), "messages": messages})
            assert response.status == 200
            assert (await response.json())["choices"][0]["message"]["content"] == "ok"
            assert mimo.calls[-1]["messages"] == messages
            assert mimo.headers[-1]["Authorization"] == "Bearer " + MIMO_KEY
            assert "X-Model-Lease" not in mimo.headers[-1]
            assert "X-Forwarded-For" not in mimo.headers[-1]
            messages[0]["content"][1]["image_url"]["url"] = "http://127.0.0.1/private"
            response = await client.post(server.make_url("/mimo/v1/chat/completions"),
                                         headers=AUTH, json={**payload(), "messages": messages})
            assert response.status == 400
            assert len(mimo.calls) == 1
    asyncio.run(scenario())


def test_body_limit_precedes_backend_admission(tmp_path):
    async def scenario():
        async with setup(tmp_path, body_limit=256) as (_, mimo, deepseek, server, client, _):
            for model, name in ((MIMO_MODEL, "mimo"), (DEEPSEEK_MODEL, "deepseek")):
                response = await client.post(server.make_url(f"/{name}/v1/chat/completions"),
                                             headers=AUTH, json=payload("x" * 512, model=model))
                assert response.status == 413
                await response.read()
            assert mimo.calls == [] and deepseek.calls == []
    asyncio.run(scenario())


def test_mimo_pending_limit_counts_running_and_waiting_and_preserves_fifo(tmp_path):
    async def scenario():
        async with setup(tmp_path, concurrency=1, pending_limit=2) as (_, mimo, _, server, client, _):
            mimo.hold = True
            url = server.make_url("/mimo/v1/chat/completions")
            first = asyncio.create_task(client.post(url, headers=AUTH, json=payload("first")))
            await until(lambda: len(mimo.calls) == 1)
            second = asyncio.create_task(client.post(url, headers=AUTH, json=payload("second")))
            await asyncio.sleep(0.05)
            third = await client.post(url, headers=AUTH, json=payload("over-limit"))
            assert third.status == 429
            assert "Retry-After" in third.headers
            await third.read()
            assert len(mimo.calls) == 1
            mimo.release_all()
            responses = await asyncio.wait_for(asyncio.gather(first, second), 2)
            for response in responses:
                assert response.status == 200
                await response.read()
            assert [call["messages"][0]["content"] for call in mimo.calls] == ["first", "second"]
            assert mimo.maximum_active == 1
    asyncio.run(scenario())


def test_mimo_runs_four_slots_and_returns_queue_wait_timeout(tmp_path):
    async def scenario():
        async with setup(tmp_path, concurrency=4, pending_limit=16, wait_timeout=0.12) as (_, mimo, _, server, client, _):
            mimo.hold = True
            url = server.make_url("/mimo/v1/chat/completions")
            running = [asyncio.create_task(client.post(url, headers=AUTH, json=payload(str(i)))) for i in range(4)]
            await until(lambda: len(mimo.calls) == 4)
            waiting = await client.post(url, headers=AUTH, json=payload("timeout"))
            assert waiting.status == 504
            await waiting.read()
            assert len(mimo.calls) == 4 and mimo.maximum_active == 4
            mimo.release_all()
            responses = await asyncio.wait_for(asyncio.gather(*running), 2)
            for response in responses:
                assert response.status == 200
                await response.read()
    asyncio.run(scenario())


def test_sse_first_chunk_is_live_and_disconnect_drains_before_releasing_slot(tmp_path):
    async def scenario():
        async with setup(tmp_path, concurrency=1, pending_limit=2) as (_, mimo, _, server, client, _):
            mimo.hold = True
            url = server.make_url("/mimo/v1/chat/completions")
            response = await asyncio.wait_for(client.post(url, headers=AUTH, json=payload("stream", stream=True)), 1)
            assert response.status == 200
            assert "text/event-stream" in response.headers["Content-Type"]
            line = await asyncio.wait_for(response.content.readline(), 1)
            assert b"first" in line
            assert len(mimo.active) == 1
            response.close()
            waiting = asyncio.create_task(client.post(url, headers=AUTH, json=payload("next")))
            await asyncio.sleep(0.08)
            assert len(mimo.calls) == 1 and not waiting.done()
            mimo.releases[0].set()
            await until(lambda: len(mimo.calls) == 2)
            mimo.release_all()
            result = await asyncio.wait_for(waiting, 2)
            assert result.status == 200
            await result.read()
            assert mimo.stream_disconnected is False
            assert mimo.maximum_active == 1
    asyncio.run(scenario())


def test_timed_out_backend_quarantines_new_work_until_confirmed_idle(tmp_path):
    async def scenario():
        async with setup(tmp_path, concurrency=1, upstream_timeout=0.08) as (gateway, mimo, _, server, client, _):
            mimo.hold = True
            url = server.make_url("/mimo/v1/chat/completions")
            response = await client.post(url, headers=AUTH, json=payload("slow"))
            assert response.status == 504
            await response.read()
            assert gateway.quarantined and len(mimo.active) == 1
            refused = await client.post(url, headers=AUTH, json=payload("must-wait"))
            assert refused.status == 503
            await refused.read()
            assert len(mimo.calls) == 1
            mimo.release_all()
            await until(lambda: not mimo.active)
            recovered = await client.post(url, headers=AUTH, json=payload("recovered"))
            assert recovered.status == 200
            await recovered.read()
            assert not gateway.quarantined and len(mimo.calls) == 2
    asyncio.run(scenario())


def test_startup_waits_for_generation_left_by_previous_gateway(tmp_path):
    async def scenario():
        async with setup(tmp_path) as (gateway, mimo, _, server, client, _):
            mimo.active.add(-1)
            url = server.make_url("/mimo/v1/chat/completions")
            response = await client.post(url, headers=AUTH, json=payload("must-wait"))
            assert response.status == 503
            await response.read()
            assert gateway.quarantined and mimo.calls == []
            mimo.active.clear()
            recovered = await client.post(url, headers=AUTH, json=payload("safe"))
            assert recovered.status == 200
            await recovered.read()
            assert not gateway.quarantined and len(mimo.calls) == 1
    asyncio.run(scenario())


def test_queued_revoked_credential_cannot_reach_backend(tmp_path):
    async def scenario():
        async with setup(tmp_path, concurrency=1) as (gateway, mimo, _, server, client, registry):
            mimo.hold = True
            url = server.make_url("/mimo/v1/chat/completions")
            running = asyncio.create_task(client.post(url, headers=AUTH, json=payload("running")))
            await until(lambda: len(mimo.calls) == 1)
            waiting = asyncio.create_task(client.post(url, headers=AUTH, json=payload("revoked")))
            await until(lambda: gateway.pending == 2)
            document = json.loads(registry.read_text())
            document["clients"][0]["enabled"] = False
            registry.write_text(json.dumps(document))
            mimo.release_all()
            finished, refused = await asyncio.wait_for(asyncio.gather(running, waiting), 2)
            assert finished.status == 200 and refused.status == 401
            await finished.read()
            await refused.read()
            assert len(mimo.calls) == 1
            assert gateway.pending == 0 and gateway.active == 0
    asyncio.run(scenario())


def test_full_proxy_deadline_includes_downstream_write_backpressure(tmp_path, monkeypatch):
    original_write = web.StreamResponse.write

    async def blocked_gateway_write(response, data):
        if response.headers.get("X-Accel-Buffering") == "no":
            await asyncio.sleep(60)
        return await original_write(response, data)

    monkeypatch.setattr(web.StreamResponse, "write", blocked_gateway_write)

    async def scenario():
        async with setup(tmp_path, upstream_timeout=0.08) as (gateway, _, _, server, client, _):
            response = await client.post(server.make_url("/mimo/v1/chat/completions"),
                                         headers=AUTH, json=payload(stream=True))
            assert response.status == 200
            with pytest.raises(ClientError):
                await asyncio.wait_for(response.read(), 1)
            await until(lambda: gateway.quarantined and gateway.active == 0)
            assert gateway.pending == 0
    asyncio.run(scenario())
