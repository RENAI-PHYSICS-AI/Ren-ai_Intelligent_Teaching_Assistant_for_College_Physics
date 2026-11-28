"""Real HTTP regressions for byte-transparent downloads through the gateway."""

from __future__ import annotations

import asyncio
import gzip
import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from aiohttp import ClientSession, web
from aiohttp.test_utils import TestServer

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import gateway


PAYLOADS = {
    "main.tex": ("application/x-tex", b"\\documentclass{article}\n" + b"exam question\n" * 100),
    "main.pdf": ("application/pdf", b"%PDF-1.7\n" + bytes(range(256)) * 16 + b"\n%%EOF\n"),
}


async def download_through_gateway(
    filename: str,
    *,
    encoding: str,
    range_header: str = "",
    browser_decompress: bool = True,
):
    """Use a fresh upstream and gateway for each first-download assertion."""
    mime, original = PAYLOADS[filename]
    requests = []
    disposition = f'attachment; filename="{filename}"'

    async def upstream_download(request):
        requests.append({
            "path": request.path,
            "encoding": request.headers.get("Accept-Encoding"),
            "range": request.headers.get("Range"),
        })
        body = original
        headers = {"Content-Type": mime, "Content-Disposition": disposition}
        status = 200
        if request.headers.get("Range"):
            assert request.headers["Range"] == "bytes=7-127"
            body = original[7:128]
            status = 206
            headers["Content-Range"] = f"bytes 7-127/{len(original)}"
            headers["Accept-Ranges"] = "bytes"
        if request.headers.get("Accept-Encoding") == "gzip":
            body = gzip.compress(body, mtime=0)
            headers["Content-Encoding"] = "gzip"
            headers["Vary"] = "Accept-Encoding"
        return web.Response(body=body, status=status, headers=headers)

    upstream_app = web.Application()
    upstream_app.router.add_get("/media/{filename}", upstream_download)
    async with TestServer(upstream_app) as upstream_server:
        with (
            patch.object(gateway, "STREAMLIT_UPSTREAM", str(upstream_server.make_url("")).rstrip("/")),
            patch.object(gateway, "PUBLIC_PATH_PREFIX", "/agent"),
        ):
            async with TestServer(gateway.create_app()) as proxy_server:
                headers = {"Accept-Encoding": encoding}
                if range_header:
                    headers["Range"] = range_header
                async with ClientSession(auto_decompress=browser_decompress) as browser:
                    async with browser.get(
                        proxy_server.make_url(f"/agent/media/{filename}"), headers=headers,
                    ) as response:
                        body = await response.read()
                        result = (response.status, dict(response.headers), body)
    assert requests == [{
        "path": f"/media/{filename}",
        "encoding": encoding,
        "range": range_header or None,
    }]
    return result


@pytest.mark.parametrize("filename", ["main.tex", "main.pdf"])
@pytest.mark.parametrize("encoding", ["gzip", "identity"])
def test_first_download_decodes_exact_original_without_retry(filename, encoding):
    status, headers, body = asyncio.run(download_through_gateway(filename, encoding=encoding))
    assert status == 200
    assert body == PAYLOADS[filename][1]
    assert headers["Content-Type"] == PAYLOADS[filename][0]
    assert headers["Content-Disposition"] == f'attachment; filename="{filename}"'
    if encoding == "gzip":
        assert headers["Content-Encoding"] == "gzip"
    else:
        assert "Content-Encoding" not in headers


def test_gzip_wire_bytes_and_encoding_header_are_forwarded_together():
    status, headers, body = asyncio.run(download_through_gateway(
        "main.pdf", encoding="gzip", browser_decompress=False,
    ))
    assert status == 200
    assert headers["Content-Encoding"] == "gzip"
    assert headers["Vary"] == "Accept-Encoding"
    assert body == gzip.compress(PAYLOADS["main.pdf"][1], mtime=0)
    assert gzip.decompress(body) == PAYLOADS["main.pdf"][1]


def test_partial_pdf_download_preserves_range_and_attachment_headers():
    status, headers, body = asyncio.run(download_through_gateway(
        "main.pdf", encoding="identity", range_header="bytes=7-127",
    ))
    assert status == 206
    assert body == PAYLOADS["main.pdf"][1][7:128]
    assert headers["Content-Range"] == f"bytes 7-127/{len(PAYLOADS['main.pdf'][1])}"
    assert headers["Accept-Ranges"] == "bytes"
    assert headers["Content-Disposition"] == 'attachment; filename="main.pdf"'
    assert "Content-Encoding" not in headers
