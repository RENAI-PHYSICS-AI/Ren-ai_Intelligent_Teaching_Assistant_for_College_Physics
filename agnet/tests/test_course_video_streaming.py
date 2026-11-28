"""Real HTTP checks for course video playback, seeking and catalog isolation."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import json
from pathlib import Path
import sys
from unittest.mock import patch

import pytest
from aiohttp import ClientSession
from aiohttp.test_utils import TestServer
from yarl import URL

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import course_video_catalog
import gateway

COURSES = {"dawu1": "大学物理1", "dawu2": "大学物理2", "dawua": "大学物理A", "dawub": "大学物理B"}
VIDEO = b"\x00\x00\x00\x18ftypmp42" + bytes(range(256)) * 48
PDF = b"%PDF-1.7\ncourseware fixture\n%%EOF\n"


@pytest.fixture
def media(tmp_path, monkeypatch):
    root = tmp_path / "videos"
    catalog_path = tmp_path / "catalog.json"
    catalog = {"schema_version": 1, "courses": []}
    for course_id, title in COURSES.items():
        folder = root / course_id
        folder.mkdir(parents=True)
        (folder / "lesson01.mp4").write_bytes(VIDEO)
        (folder / "lesson01.pdf").write_bytes(PDF + course_id.encode("ascii"))
        catalog["courses"].append({
            "id": course_id, "title": title,
            "lessons": [{"id": "lesson01", "title": "第一课", "duration_seconds": 1200.25,
                         "path": f"{course_id}/lesson01.mp4"}],
        })
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setenv("PHYSICS_COURSE_VIDEO_CATALOG", str(catalog_path))
    monkeypatch.setenv("PHYSICS_COURSE_VIDEO_DIR", str(root))
    return root, catalog_path, catalog


@asynccontextmanager
async def video_client():
    # An accidental proxy fall-through cannot silently pass a media assertion.
    with patch.object(gateway, "PUBLIC_PATH_PREFIX", "/agent"), patch.object(
        gateway, "STREAMLIT_UPSTREAM", "http://127.0.0.1:1"
    ):
        async with TestServer(gateway.create_app()) as server, ClientSession() as client:
            yield server, client


@pytest.mark.parametrize("prefix", ["", "/agent"])
@pytest.mark.parametrize("course_id", list(COURSES))
def test_first_playback_serves_original_video_from_each_course(media, prefix, course_id):
    async def check():
        async with video_client() as (server, client):
            async with client.get(server.make_url(f"{prefix}/course-videos/{course_id}/lesson01.mp4")) as response:
                assert response.status == 200
                assert await response.read() == VIDEO
                assert response.headers["Content-Type"] == "video/mp4"
                assert response.headers["Content-Length"] == str(len(VIDEO))
                assert response.headers["Accept-Ranges"] == "bytes"
                assert response.headers["X-Content-Type-Options"] == "nosniff"
                assert response.headers["Cache-Control"] == "public, max-age=0, must-revalidate"
                assert "Content-Encoding" not in response.headers
    asyncio.run(check())


@pytest.mark.parametrize("prefix", ["", "/agent"])
def test_pdf_download_is_the_selected_courses_attachment(media, prefix):
    async def check():
        async with video_client() as (server, client):
            url = server.make_url(f"{prefix}/course-videos/dawub/lesson01.pdf")
            async with client.get(url) as response:
                assert response.status == 200
                assert response.headers["Content-Type"] == "application/pdf"
                assert response.headers["Content-Disposition"] == 'attachment; filename="dawub-lesson01.pdf"'
                assert await response.read() == PDF + b"dawub"
    asyncio.run(check())


def test_90_minute_video_uses_its_own_range_stream_and_the_same_pdf(media):
    root, catalog_path, catalog = media
    long_video = VIDEO * 3
    for course in ("dawu1", "dawua"):
        (root / course / "lesson01-90min.mp4").write_bytes(long_video)
    catalog["courses"][0]["lessons"][0]["long_video"] = {
        "path": "dawu1/lesson01-90min.mp4", "duration_seconds": 5400,
    }
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False), encoding="utf-8")

    async def check():
        async with video_client() as (server, client):
            path = "/agent/course-videos/dawu1/lesson01-90min"
            async with client.get(server.make_url(path + ".mp4"), headers={"Range": "bytes=-64"}) as response:
                assert response.status == 206
                assert response.headers["Content-Range"].endswith(f"/{len(long_video)}")
                assert await response.read() == long_video[-64:]
            async with client.get(server.make_url(path + ".pdf")) as response:
                assert response.status == 200
                assert await response.read() == PDF + b"dawu1"
            async with client.get(server.make_url("/agent/course-videos/dawua/lesson01-90min.mp4")) as response:
                assert response.status == 404
    asyncio.run(check())


def test_missing_and_unlisted_pdfs_do_not_affect_video_playback(media):
    root, _, _ = media
    (root / "dawu1/lesson01.pdf").unlink()
    (root / "dawu1/unlisted.pdf").write_bytes(PDF)

    async def check():
        async with video_client() as (server, client):
            for name in ("lesson01.pdf", "unlisted.pdf"):
                async with client.get(server.make_url(f"/course-videos/dawu1/{name}")) as response:
                    assert response.status == 404
            async with client.get(server.make_url("/course-videos/dawu1/lesson01.mp4")) as response:
                assert response.status == 200
                assert await response.read() == VIDEO
    asyncio.run(check())


@pytest.mark.parametrize("range_header, first, last", [
    ("bytes=0-127", 0, 127),
    ("bytes=4096-8191", 4096, 8191),
    ("bytes=4096-", 4096, len(VIDEO) - 1),
    ("bytes=-128", len(VIDEO) - 128, len(VIDEO) - 1),
])
def test_seek_and_resume_use_partial_disk_responses(media, range_header, first, last):
    async def check():
        async with video_client() as (server, client):
            async with client.get(server.make_url("/agent/course-videos/dawu1/lesson01.mp4"),
                                  headers={"Range": range_header}) as response:
                assert response.status == 206
                assert response.headers["Content-Range"] == f"bytes {first}-{last}/{len(VIDEO)}"
                assert response.headers["Content-Length"] == str(last - first + 1)
                assert await response.read() == VIDEO[first:last + 1]
    asyncio.run(check())


def test_head_conditional_cache_and_unsatisfiable_range(media):
    async def check():
        async with video_client() as (server, client):
            url = server.make_url("/agent/course-videos/dawub/lesson01.mp4")
            async with client.head(url) as response:
                assert response.status == 200
                assert await response.read() == b""
                assert response.headers["Content-Length"] == str(len(VIDEO))
                etag = response.headers["ETag"]
            async with client.get(url, headers={"If-None-Match": etag}) as response:
                assert response.status == 304
                assert await response.read() == b""
            async with client.get(url, headers={"Range": f"bytes={len(VIDEO) + 100}-"}) as response:
                assert response.status == 416
                assert response.headers["Content-Range"] == f"bytes */{len(VIDEO)}"
    asyncio.run(check())


@pytest.mark.parametrize("path", [
    "/course-videos", "/course-videos/", "/course-videos/dawu3/lesson01.mp4",
    "/course-videos/dawu1/missing.mp4", "/course-videos/dawu1/lesson01.json",
    "/course-videos/dawu1/lesson01.mp4/extra", "/course-videos/dawu1/private.mp4",
    "/course-videos/dawu1/%2e%2e%2fprivate.mp4", "/course-videos/%2e%2e/lesson01.mp4",
    "/course-videos/dawu1/%5c..%5cprivate.mp4",
])
def test_unknown_paths_and_unlisted_files_are_not_exposed(media, path):
    root, _, _ = media
    (root / "dawu1/private.mp4").write_bytes(b"unlisted-private-content")
    async def check():
        async with video_client() as (server, client):
            # Preserve the encoded attack path rather than letting the HTTP
            # client normalize /course-videos/../ into an unrelated app route.
            url = URL(str(server.make_url("/")).rstrip("/") + path, encoded=True)
            async with client.get(url) as response:
                assert response.status == 404
                assert b"unlisted-private-content" not in await response.read()
    asyncio.run(check())


def test_missing_published_file_returns_not_found(media):
    root, _, _ = media
    (root / "dawu1/lesson01.mp4").unlink()
    async def check():
        async with video_client() as (server, client):
            async with client.get(server.make_url("/course-videos/dawu1/lesson01.mp4")) as response:
                assert response.status == 404
    asyncio.run(check())


def test_writes_are_rejected(media):
    async def check():
        async with video_client() as (server, client):
            async with client.post(server.make_url("/course-videos/dawu1/lesson01.mp4"), data=b"replacement") as response:
                assert response.status == 405
                assert set(response.headers["Allow"].split(",")) == {"GET", "HEAD"}
    asyncio.run(check())
    assert (media[0] / "dawu1/lesson01.mp4").read_bytes() == VIDEO


@pytest.mark.parametrize("relative", [
    "../outside.mp4", "dawu1/../../outside.mp4", "/outside.mp4",
    "C:/outside.mp4", "dawu1\\outside.mp4", "dawu2/lesson01.mp4",  # portable-path-test-fixture
    "dawu1/private.txt", "dawu1/lesson01.mp4\x00",
])
def test_manifest_cannot_expand_media_root_or_serve_other_file_types(media, relative):
    _, catalog_path, catalog = media
    catalog["courses"][0]["lessons"][0]["path"] = relative
    catalog_path.write_text(json.dumps(catalog), encoding="utf-8")
    async def check():
        async with video_client() as (server, client):
            async with client.get(server.make_url("/course-videos/dawu1/lesson01.mp4")) as response:
                assert response.status == 503
                assert "outside" not in await response.text()
    asyncio.run(check())


@pytest.mark.parametrize("broken", [
    "not-json", "[]", '{"schema_version":1,"courses":[null]}',
    '{"schema_version":1,"courses":[{"id":"dawu1","title":"大学物理1","lessons":[null]}]}',
    '{"schema_version":1,"courses":[]}',
])
def test_malformed_catalog_returns_safe_service_unavailable(media, broken):
    _, catalog_path, _ = media
    catalog_path.write_text(broken, encoding="utf-8")
    async def check():
        async with video_client() as (server, client):
            async with client.get(server.make_url("/course-videos/dawu1/lesson01.mp4")) as response:
                assert response.status == 503
                assert await response.text() == "Course videos are temporarily unavailable."
    asyncio.run(check())


def test_symlink_cannot_escape_video_root(media, tmp_path):
    root, _, _ = media
    outside = tmp_path / "private-outside.mp4"
    outside.write_bytes(b"private-outside-content")
    link = root / "dawu1/lesson01.mp4"
    link.unlink()
    try:
        link.symlink_to(outside)
    except OSError:
        pytest.skip("This Windows account cannot create symbolic links")
    with pytest.raises(FileNotFoundError):
        course_video_catalog.resolve_video_path("dawu1", "lesson01")
    async def check():
        async with video_client() as (server, client):
            async with client.get(server.make_url("/course-videos/dawu1/lesson01.mp4")) as response:
                assert response.status == 404
                assert b"private-outside-content" not in await response.read()
    asyncio.run(check())
