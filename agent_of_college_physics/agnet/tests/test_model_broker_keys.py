import hashlib
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from manage_model_broker_keys import create_client, read_clients, revoke_client


def test_separate_secret_file_and_hash_only_registry(tmp_path):
    registry, secret = tmp_path / "clients.json", tmp_path / "private/client.json"
    result = create_client(registry, secret, "teacher-one", "https://server.test/v1")
    credential = json.loads(secret.read_text())
    assert "api_key" not in result
    assert credential["api_key"] not in registry.read_text()
    assert read_clients(registry)["clients"][0]["key_sha256"] == hashlib.sha256(credential["api_key"].encode()).hexdigest()
    revoke_client(registry, "teacher-one")
    assert read_clients(registry)["clients"][0]["enabled"] is False


def test_existing_names_or_secret_files_are_never_overwritten(tmp_path):
    registry, secret = tmp_path / "clients.json", tmp_path / "client.json"
    create_client(registry, secret, "one", "https://server.test/v1")
    original = secret.read_bytes(), registry.read_bytes()
    with pytest.raises(ValueError):
        create_client(registry, tmp_path / "new.json", "one", "https://server.test/v1")
    with pytest.raises(FileExistsError):
        create_client(registry, secret, "two", "https://server.test/v1")
    assert original == (secret.read_bytes(), registry.read_bytes())


@pytest.mark.parametrize("name,url", [("", "https://host/v1"), ("x\ny", "https://host/v1"), ("name", "http://host/v1")])
def test_invalid_create_never_writes(tmp_path, name, url):
    with pytest.raises(ValueError):
        create_client(tmp_path / "clients.json", tmp_path / "secret.json", name, url)
    assert list(tmp_path.iterdir()) == []
