"""Issue/revoke LAN API credentials without printing secrets or restarting models."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import tempfile

DEFAULT_KEYS = Path(__file__).resolve().parent.parent / "config" / "model-broker-clients.json"


def read_clients(path: Path) -> dict:
    if not path.exists():
        return {"clients": []}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("clients"), list):
        raise ValueError("Invalid client registry")
    return data


def write_registry(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd, temporary = tempfile.mkstemp(prefix=path.name + ".", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(data, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def create_client(path: Path, credential_file: Path, name: str, base_url: str) -> dict:
    name = name.strip()
    if not name or len(name) > 64 or any(ord(char) < 32 for char in name):
        raise ValueError("Client name must contain 1–64 printable characters")
    if not base_url.startswith("https://"):
        raise ValueError("Public clients must use HTTPS")
    data = read_clients(path)
    if any(row.get("name") == name for row in data["clients"]):
        raise ValueError("Client name already exists; use a new name for a new key")
    key = "dp_lan_" + secrets.token_urlsafe(32)
    credential = {"name": name, "base_url": base_url.rstrip("/"),
                  "model": "deepseek/deepseek-v4-flash-avx512", "api_key": key}
    credential_file.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd = os.open(credential_file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        json.dump(credential, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    data["clients"].append({"name": name, "key_sha256": hashlib.sha256(key.encode()).hexdigest(), "enabled": True})
    write_registry(path, data)
    return {"name": name, "credential_file": str(credential_file), "enabled": True}


def revoke_client(path: Path, name: str) -> dict:
    data = read_clients(path)
    matches = [row for row in data["clients"] if row.get("name") == name]
    if len(matches) != 1:
        raise ValueError("Client name not found or ambiguous")
    matches[0]["enabled"] = False
    write_registry(path, data)
    return {"name": name, "enabled": False}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--keys-file", type=Path, default=DEFAULT_KEYS)
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("create")
    create.add_argument("name")
    create.add_argument("--credential-file", type=Path, required=True)
    create.add_argument("--base-url", default="https://192.168.222.147:1238/v1")
    revoke = commands.add_parser("revoke")
    revoke.add_argument("name")
    commands.add_parser("list")
    args = parser.parse_args()
    if args.command == "create":
        result = create_client(args.keys_file, args.credential_file, args.name, args.base_url)
    elif args.command == "revoke":
        result = revoke_client(args.keys_file, args.name)
    else:
        result = [{"name": row["name"], "enabled": row.get("enabled", False)}
                  for row in read_clients(args.keys_file)["clients"]]
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
