"""Exercise both LAN APIs without printing credentials or disabling TLS."""
from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path
import struct
import time
from urllib.parse import urlparse
import zlib

import requests


def blue_png():
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    pixels = (b"\x00" + b"\x00\x00\xff" * 64) * 64
    data = b"\x89PNG\r\n\x1a\n"
    data += chunk(b"IHDR", struct.pack(">IIBBBBB", 64, 64, 8, 2, 0, 0, 0))
    data += chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b"")
    return "data:image/png;base64," + base64.b64encode(data).decode("ascii")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    private = Path.home() / ".config/renai-physics"
    parser.add_argument("--credentials", type=Path, default=private / "deepseek-lan-shared.json")
    parser.add_argument("--ca", type=Path, default=private / "physics-assistant-ca.crt")
    parser.add_argument("--base-url", default="https://192.168.222.147:1234")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--discovery-only", action="store_true")
    args = parser.parse_args()
    parsed = urlparse(args.base_url)
    if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "::1"}):
        parser.error("Use HTTPS for LAN requests; HTTP is only permitted for loopback testing")
    credential = json.loads(args.credentials.read_text(encoding="utf-8-sig"))
    results = []
    session = requests.Session()
    session.trust_env = False
    session.verify = str(args.ca) if parsed.scheme == "https" else True
    auth = {"Authorization": "Bearer " + credential["api_key"]}
    for name, model in (("mimo", "mimo-vl-local-prod"),
                        ("deepseek", "deepseek/deepseek-v4-flash-avx512")):
        base = args.base_url.rstrip("/") + f"/{name}/v1"
        for label, headers, expected in (("unauthenticated", {}, 401),
                                          ("wrong-key", {"Authorization": "Bearer invalid-test-key"}, 401),
                                          ("models", auth, 200)):
            start = time.monotonic()
            try:
                response = session.get(base + "/models", headers=headers, timeout=(8, 15), allow_redirects=False)
                passed = response.status_code == expected
                if label == "models" and passed:
                    passed = model in [item.get("id") for item in response.json()["data"]]
                results.append({"model": name, "test": label, "status": response.status_code,
                                "passed": passed, "seconds": round(time.monotonic() - start, 2)})
            except requests.RequestException as exc:
                results.append({"model": name, "test": label, "passed": False,
                                "error": type(exc).__name__})
        if args.discovery_only or not results[-1]["passed"]:
            continue
        for stream in (False, True):
            payload = {"model": model, "messages": [{"role": "user", "content": "只回答结果：2+2=？"}],
                       "max_tokens": 256 if name == "mimo" else 32,
                       "temperature": 0, "reasoning_effort": "none", "stream": stream}
            start = time.monotonic()
            label = "stream" if stream else "json"
            try:
                with session.post(base + "/chat/completions", headers=auth, json=payload,
                                  stream=stream, timeout=(8, 2800), allow_redirects=False) as response:
                    response.raise_for_status()
                    done = False
                    first = None
                    if stream:
                        fragments = []
                        for line in response.iter_lines(chunk_size=1):
                            if not line.startswith(b"data: "):
                                continue
                            data = line[6:]
                            if data == b"[DONE]":
                                done = True
                                continue
                            for choice in json.loads(data).get("choices", []):
                                fragment = choice.get("delta", {}).get("content") or ""
                                if fragment:
                                    if first is None:
                                        first = round(time.monotonic() - start, 2)
                                    fragments.append(fragment)
                        text = "".join(fragments)
                    else:
                        text = response.json()["choices"][0]["message"]["content"]
                    text = text.rsplit("</think>", 1)[-1].strip()
                    results.append({"model": name, "test": label, "status": response.status_code,
                                    "passed": "4" in text and (done or not stream), "content": text,
                                    "seconds": round(time.monotonic() - start, 2),
                                    "first_content_seconds": first})
            except (requests.RequestException, ValueError, KeyError) as exc:
                results.append({"model": name, "test": label, "passed": False, "error": type(exc).__name__})
        if name == "mimo":
            start = time.monotonic()
            payload = {"model": model, "max_tokens": 256, "temperature": 0, "messages": [{
                "role": "user", "content": [
                    {"type": "text", "text": "这张图片的主要颜色是什么？只输出颜色。"},
                    {"type": "image_url", "image_url": {"url": blue_png()}},
                ]}]}
            try:
                response = session.post(base + "/chat/completions", headers=auth, json=payload,
                                        timeout=(8, 2800), allow_redirects=False)
                response.raise_for_status()
                text = response.json()["choices"][0]["message"]["content"]
                text = text.rsplit("</think>", 1)[-1].strip()
                results.append({"model": name, "test": "image", "status": response.status_code,
                                "passed": "蓝" in text or "blue" in text.lower(), "content": text,
                                "seconds": round(time.monotonic() - start, 2)})
            except (requests.RequestException, ValueError, KeyError) as exc:
                results.append({"model": name, "test": "image", "passed": False, "error": type(exc).__name__})
    session.close()
    document = {"base_url": args.base_url, "passed": all(item["passed"] for item in results), "tests": results}
    encoded = json.dumps(document, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(encoded + "\n", encoding="utf-8")
    print(encoded)
    return 0 if document["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
