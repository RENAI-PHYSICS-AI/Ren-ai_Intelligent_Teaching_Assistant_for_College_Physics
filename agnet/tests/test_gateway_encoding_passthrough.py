"""Compression preservation must cover images, encoded ranges, and WebSockets."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import gzip
from pathlib import Path
import sys
from unittest.mock import patch
import zlib

import pytest
from aiohttp import ClientSession, WSMsgType, web
from aiohttp.test_utils import TestServer


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import gateway


@asynccontextmanager
async def proxy_for(upstream_app):
    async with TestServer(upstream_app) as upstream_server:
        with (
            patch.object(gateway, "STREAMLIT_UPSTREAM", str(upstream_server.make_url("")).rstrip("/")),
            patch.object(gateway, "PUBLIC_PATH_PREFIX", "/agent"),
        ):
            async with TestServer(gateway.create_app()) as proxy_server:
                yield proxy_server


@pytest.mark.parametrize("encoding", ["identity", "gzip", "deflate"])
def test_image_response_reaches_browser_with_exact_decoded_content(encoding):
    # A synthetic PNG-like payload: transport must not interpret the file format.
    original = b"\x89PNG\r\n\x1a\n" + bytes(range(256)) * 32
    wire = (gzip.compress(original, mtime=0) if encoding == "gzip" else
            zlib.compress(original) if encoding == "deflate" else original)

    async def run():
        requests = []

        async def image(request):
            requests.append(request.headers.get("Accept-Encoding"))
            headers = {"Content-Type": "image/png", "Vary": "Accept-Encoding"}
            if encoding != "identity":
                headers["Content-Encoding"] = encoding
            return web.Response(body=wire, headers=headers)

        upstream = web.Application()
        upstream.router.add_get("/media/image.png", image)
        async with proxy_for(upstream) as proxy:
            async with ClientSession() as browser:
                async with browser.get(proxy.make_url("/agent/media/image.png"),
                                       headers={"Accept-Encoding": encoding}) as response:
                    assert response.status == 200
                    assert response.headers["Content-Type"] == "image/png"
                    assert response.headers.get("Content-Encoding") == (
                        None if encoding == "identity" else encoding
                    )
                    assert await response.read() == original
        assert requests == [encoding]

    asyncio.run(run())


def test_range_of_gzip_representation_preserves_wire_bytes_and_representation_length():
    original = b"%PDF-1.7\n" + bytes(range(256)) * 16
    encoded = gzip.compress(original, mtime=0)
    partial = encoded[7:128]

    async def run():
        async def ranged_download(request):
            assert request.headers["Accept-Encoding"] == "gzip"
            assert request.headers["Range"] == "bytes=7-127"
            return web.Response(status=206, body=partial, headers={
                "Content-Type": "application/pdf",
                "Content-Encoding": "gzip",
                "Content-Range": f"bytes 7-127/{len(encoded)}",
                "Accept-Ranges": "bytes",
                "Content-Disposition": 'attachment; filename="main.pdf"',
                "Vary": "Accept-Encoding",
            })

        upstream = web.Application()
        upstream.router.add_get("/media/main.pdf", ranged_download)
        async with proxy_for(upstream) as proxy:
            # A slice of encoded representation is not a standalone gzip stream:
            # a transparent proxy must forward it without attempting decompression.
            async with ClientSession(auto_decompress=False) as browser:
                async with browser.get(proxy.make_url("/agent/media/main.pdf"), headers={
                    "Accept-Encoding": "gzip", "Range": "bytes=7-127",
                }) as response:
                    assert response.status == 206
                    assert response.headers["Content-Encoding"] == "gzip"
                    assert response.headers["Content-Range"] == f"bytes 7-127/{len(encoded)}"
                    assert response.headers["Accept-Ranges"] == "bytes"
                    assert response.headers["Content-Disposition"] == 'attachment; filename="main.pdf"'
                    assert await response.read() == partial

    asyncio.run(run())


def test_gzip_head_response_preserves_encoding_and_has_no_download_body():
    encoded = gzip.compress(b"%PDF-1.7\nhead-probe\n%%EOF", mtime=0)

    async def run():
        methods = []

        async def download(request):
            methods.append(request.method)
            return web.Response(body=encoded, headers={
                "Content-Type": "application/pdf", "Content-Encoding": "gzip",
                "Content-Disposition": 'attachment; filename="main.pdf"',
            })

        upstream = web.Application()
        upstream.router.add_get("/media/main.pdf", download)
        async with proxy_for(upstream) as proxy:
            async with ClientSession() as browser:
                async with browser.head(proxy.make_url("/agent/media/main.pdf")) as response:
                    assert response.status == 200
                    assert response.headers["Content-Encoding"] == "gzip"
                    assert response.headers["Content-Disposition"] == 'attachment; filename="main.pdf"'
                    assert await response.read() == b""
        assert methods == ["HEAD"]

    asyncio.run(run())


def test_http_compression_setting_does_not_break_streamlit_websocket_protocol_or_frames():
    text = "大学物理流式回答" * 1000
    binary = bytes(range(256)) * 64

    async def run():
        received = []

        async def websocket(request):
            socket = web.WebSocketResponse(protocols=["streamlit"], compress=True)
            await socket.prepare(request)
            async for message in socket:
                if message.type == WSMsgType.TEXT:
                    received.append(("text", message.data))
                    await socket.send_str(message.data)
                elif message.type == WSMsgType.BINARY:
                    received.append(("binary", message.data))
                    await socket.send_bytes(message.data)
            return socket

        upstream = web.Application()
        upstream.router.add_get("/_stcore/stream", websocket)
        async with proxy_for(upstream) as proxy:
            async with ClientSession() as browser:
                async with browser.ws_connect(
                    proxy.make_url("/agent/_stcore/stream"), protocols=["streamlit"], compress=15,
                ) as socket:
                    assert socket.protocol == "streamlit"
                    assert socket.compress != 0
                    await socket.send_str(text)
                    message = await socket.receive(timeout=5)
                    assert message.type == WSMsgType.TEXT
                    assert message.data == text
                    await socket.send_bytes(binary)
                    message = await socket.receive(timeout=5)
                    assert message.type == WSMsgType.BINARY
                    assert message.data == binary
        assert received == [("text", text), ("binary", binary)]

    asyncio.run(run())
