"""Loopback-only LAN model bridge; public network policy belongs to Nginx.

DeepSeek always goes through its existing admission broker. MiMo uses the
same revocable client registry and never exposes a backend credential.
"""
from __future__ import annotations

import asyncio
import contextlib
import os
import ssl
import time
from dataclasses import dataclass

from aiohttp import ClientError, ClientSession, ClientTimeout, web

from model_broker import BrokerConfig, MODEL, ModelBroker, error


MIMO_MODEL = "mimo-vl-local-prod"


@dataclass(frozen=True)
class GatewayConfig:
    internal_key: str
    deepseek_backend_key: str
    mimo_backend_key: str
    client_keys_file: str
    ca_file: str = ""
    mimo_url: str = "http://127.0.0.1:1237"
    deepseek_url: str = "https://192.168.222.147:1238"
    concurrency: int = 4
    pending_limit: int = 16
    wait_timeout: float = 900
    upstream_timeout: float = 1800
    body_limit: int = 8 * 1024**2
    poll_interval: float = 0.2

    @classmethod
    def from_env(cls):
        config = cls(
            internal_key=os.environ["MODEL_BROKER_INTERNAL_KEY"],
            deepseek_backend_key=os.environ["MODEL_BROKER_BACKEND_KEY"],
            mimo_backend_key=os.environ["LLAMA_API_KEY"],
            client_keys_file=os.environ["MODEL_BROKER_CLIENT_KEYS_FILE"],
            ca_file=os.environ["LAN_MODEL_GATEWAY_CA_FILE"],
        )
        if min(map(len, (config.internal_key, config.deepseek_backend_key,
                         config.mimo_backend_key))) < 24:
            raise ValueError("Missing model bridge credentials")
        return config


class Gateway:
    def __init__(self, config: GatewayConfig):
        self.config = config
        self.validators = {
            name: ModelBroker(BrokerConfig(
                config.internal_key, config.deepseek_backend_key,
                config.client_keys_file, model=model,
                allowed_cidrs=("127.0.0.0/8", "::1/128"),
                body_limit=config.body_limit,
            )) for name, model in (("mimo", MIMO_MODEL), ("deepseek", MODEL))
        }
        self.pending = 0
        self.active = 0
        # A previous bridge process may have left backend work after restart.
        self.quarantined = True
        self._slots = asyncio.Semaphore(config.concurrency)
        self.session: ClientSession | None = None
        self._tls = ssl.create_default_context(cafile=config.ca_file or None)

    def authenticate(self, request: web.Request, model: str) -> str:
        # Neither X-Forwarded-For nor an internal lease header is consulted.
        identity = self.validators[model].authenticate(request, False)
        if request.headers.get("Authorization") == "Bearer " + self.config.mimo_backend_key:
            raise error(401, "A client credential is required")
        return identity

    async def models(self, request):
        model = request.match_info["model"]
        self.authenticate(request, model)
        if model == "deepseek":
            return await self.proxy(request, model, "/v1/models")
        return web.json_response({"object": "list", "data": [
            {"id": MIMO_MODEL, "object": "model", "owned_by": "local"}
        ]}, headers={"Cache-Control": "no-store"})

    async def queue(self, request):
        model = request.match_info["model"]
        self.authenticate(request, model)
        if model == "deepseek":
            return await self.proxy(request, model, "/v1/queue")
        return web.json_response({"active": self.active,
                                  "waiting": max(0, self.pending - self.active),
                                  "capacity": self.config.pending_limit,
                                  "concurrency": self.config.concurrency,
                                  "quarantined": self.quarantined},
                                 headers={"Cache-Control": "no-store"})

    async def backend_idle(self) -> bool:
        assert self.session is not None
        try:
            async with self.session.get(
                self.config.mimo_url + "/slots",
                headers={"Authorization": "Bearer " + self.config.mimo_backend_key},
                timeout=ClientTimeout(total=3), allow_redirects=False,
            ) as response:
                if response.status != 200:
                    return False
                slots = await response.json()
                return isinstance(slots, list) and bool(slots) and all(
                    isinstance(slot, dict) and slot.get("is_processing") is False
                    for slot in slots)
        except (ClientError, asyncio.TimeoutError, ValueError, TypeError):
            return False

    async def wait_slot(self, request):
        deadline = time.monotonic() + self.config.wait_timeout
        task = asyncio.create_task(self._slots.acquire())
        acquired = False
        try:
            while not task.done():
                if request.transport is None or request.transport.is_closing():
                    raise ConnectionResetError
                if time.monotonic() >= deadline:
                    raise error(504, "MiMo queue wait deadline exceeded")
                await asyncio.wait({task}, timeout=self.config.poll_interval)
            await task
            acquired = True
        finally:
            if not acquired:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task
                # Cancellation may race with a successful semaphore acquire.
                if not task.cancelled() and task.exception() is None:
                    self._slots.release()

    async def completion(self, request):
        model = request.match_info["model"]
        self.authenticate(request, model)
        if model == "deepseek":
            payload = await self.validators[model].payload(request, False)
            return await self.proxy(request, model, "/v1/chat/completions", payload)
        if self.pending >= self.config.pending_limit:
            raise error(429, "MiMo pending request limit reached")
        self.pending += 1
        acquired = False
        try:
            if self.quarantined:
                if not await self.backend_idle():
                    raise error(503, "MiMo is waiting for backend recovery")
                self.quarantined = False
            payload = await self.validators[model].payload(request, False)
            # Local image bytes avoid backend URL fetching on behalf of clients.
            for message in payload["messages"]:
                content = message.get("content")
                if isinstance(content, list):
                    for part in content:
                        if isinstance(part, dict) and part.get("type") == "image_url":
                            image = part.get("image_url", {})
                            if not isinstance(image, dict) or not str(image.get("url", "")).startswith("data:image/"):
                                raise error(400, "MiMo images must use image data URLs")
            await self.wait_slot(request)
            acquired = True
            self.authenticate(request, model)
            if request.transport is None or request.transport.is_closing():
                raise ConnectionResetError
            if self.quarantined:
                raise error(503, "MiMo is waiting for backend recovery")
            self.active += 1
            try:
                return await self.proxy(request, model, "/v1/chat/completions", payload)
            finally:
                self.active -= 1
        finally:
            if acquired:
                self._slots.release()
            self.pending -= 1

    async def proxy(self, request, model, path, payload=None):
        state = {}
        timeout = self.config.upstream_timeout
        if model == "deepseek":
            timeout += self.config.wait_timeout + 100
        try:
            return await asyncio.wait_for(
                self._proxy(request, model, path, payload, state), timeout=timeout)
        except asyncio.TimeoutError:
            response = state.get("response")
            if response is not None and response.prepared:
                if request.transport:
                    request.transport.close()
                return response
            raise error(504, "Model request deadline exceeded") from None

    async def _proxy(self, request, model, path, payload, state):
        assert self.session is not None
        is_mimo = model == "mimo"
        base = self.config.mimo_url if is_mimo else self.config.deepseek_url
        authorization = ("Bearer " + self.config.mimo_backend_key
                         if is_mimo else request.headers["Authorization"])
        timeout = self.config.upstream_timeout
        if not is_mimo:
            timeout += self.config.wait_timeout + 100
        response = None
        complete = False
        try:
            async with self.session.request(
                request.method, base + path, json=payload,
                headers={"Authorization": authorization, "Accept-Encoding": "identity"},
                ssl=self._tls if base.startswith("https:") else None,
                timeout=ClientTimeout(total=timeout), allow_redirects=False,
            ) as upstream:
                if 300 <= upstream.status < 400:
                    raise error(502, "Upstream redirects are not permitted")
                headers = {"Content-Type": upstream.headers.get("Content-Type", "application/json"),
                           "Cache-Control": "no-store", "X-Accel-Buffering": "no"}
                if "Retry-After" in upstream.headers:
                    headers["Retry-After"] = upstream.headers["Retry-After"]
                if "Content-Encoding" in upstream.headers:
                    headers["Content-Encoding"] = upstream.headers["Content-Encoding"]
                response = web.StreamResponse(status=upstream.status, headers=headers)
                state["response"] = response
                disconnected = False
                try:
                    await response.prepare(request)
                except ConnectionError:
                    disconnected = True
                async for chunk in upstream.content.iter_chunked(65536):
                    if not disconnected:
                        try:
                            await response.write(chunk)
                        except ConnectionError:
                            disconnected = True
                    # Drain after disconnect, retaining MiMo admission until
                    # upstream completes. Closing a socket does not stop inference.
                complete = True
                if not disconnected:
                    with contextlib.suppress(ConnectionError):
                        await response.write_eof()
                return response
        except (ClientError, asyncio.TimeoutError):
            if response is not None and response.prepared:
                if request.transport:
                    request.transport.close()
                return response
            raise error(504, "Model upstream unavailable or deadline exceeded") from None
        finally:
            if is_mimo and not complete:
                # An aborted backend request may still run. Fail closed until
                # its slot state confirms idle before admitting more LAN work.
                self.quarantined = True

    def application(self):
        app = web.Application(client_max_size=self.config.body_limit)

        async def session_context(app):
            async with ClientSession(trust_env=False, auto_decompress=False) as session:
                self.session = session
                yield
                self.session = None

        app.cleanup_ctx.append(session_context)
        app.router.add_get("/{model:mimo|deepseek}/v1/models", self.models)
        app.router.add_get("/{model:mimo|deepseek}/v1/queue", self.queue)
        app.router.add_post("/{model:mimo|deepseek}/v1/chat/completions", self.completion)
        return app


if __name__ == "__main__":
    web.run_app(Gateway(GatewayConfig.from_env()).application(),
                host="127.0.0.1", port=8606, access_log=None,
                handler_cancellation=False, print=lambda *_: None)
