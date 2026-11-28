from __future__ import annotations

import ast
import secrets
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import analytics_db
import storage
import user_session


@pytest.fixture
def student(tmp_path, monkeypatch):
    path = tmp_path / "assistant.db"
    monkeypatch.setattr(storage, "DB_FILE", path)
    monkeypatch.setattr(analytics_db, "DB_PATH", str(path))
    storage.init_db()
    analytics_db.init_db()
    salt = secrets.token_bytes(16)
    with storage._connect() as conn:
        user_id = conn.execute(
            """INSERT INTO users
               (username, password_hash, salt, password_salt, must_change_password)
               VALUES (?, ?, ?, ?, 1)""",
            ("002026001", storage._password_hash("123456", salt), salt.hex(), salt.hex()),
        ).lastrowid
    return analytics_db.get_user_by_id(user_id)


def test_both_initializers_preserve_change_flag_and_old_accounts(student):
    existing_id, _ = storage.create_user("existing-user", "existing-password")
    storage.init_db()
    analytics_db.init_db()
    assert analytics_db.get_user_by_username(student["username"])["must_change_password"] == 1
    assert analytics_db.get_user_by_id(existing_id)["must_change_password"] == 0
    assert storage.authenticate("existing-user", "existing-password") == (existing_id, "existing-user")


@pytest.mark.parametrize("initializer", [storage.init_db, analytics_db.init_db])
def test_legacy_schema_migrates_without_forcing_existing_users(student, initializer):
    with storage._connect() as conn:
        conn.execute("ALTER TABLE users DROP COLUMN must_change_password")
    initializer()
    migrated = analytics_db.get_user_by_id(student["id"])
    assert migrated["must_change_password"] == 0
    assert migrated["session_version"] == 1
    assert storage.authenticate(student["username"], "123456") == (student["id"], student["username"])


def test_initial_password_only_allows_session_that_still_requires_change(student):
    assert storage.authenticate_session(student["username"], "123456") == (
        student["id"], student["username"], 1,
    )
    token = user_session.issue_session("test-secret", student["username"], 3600)
    account = user_session.resolve_session("test-secret", token, analytics_db.get_user_by_username)
    assert account["must_change_password"] == 1


def test_password_rotation_revokes_old_credentials_and_sessions(student):
    token = user_session.issue_session("test-secret", student["username"], 3600)
    changed, message = storage.change_password(student["id"], "123456", "personal-password")
    assert changed, message
    updated = analytics_db.get_user_by_id(student["id"])
    assert updated["must_change_password"] == 0
    assert updated["session_version"] == 2
    assert updated["role"] == student["role"]
    assert storage.authenticate(student["username"], "123456") == (None, None)
    assert storage.authenticate_session(student["username"], "personal-password") == (
        student["id"], student["username"], 2,
    )
    assert user_session.resolve_session("test-secret", token, analytics_db.get_user_by_username) is None
    with storage._connect() as conn:
        row = conn.execute("SELECT password_hash, salt, password_salt FROM users WHERE id=?", (student["id"],)).fetchone()
    assert row["salt"] == row["password_salt"]
    assert row["password_hash"] != "personal-password"
    assert analytics_db.authenticate_user(student["username"], "personal-password") is not None


@pytest.mark.parametrize("old,new", [("wrong-pass", "personal-password"), ("123456", "short"), ("123456", "密" * 100)])
def test_invalid_change_preserves_initial_password_requirement(student, old, new):
    changed, _ = storage.change_password(student["id"], old, new)
    assert not changed
    account = analytics_db.get_user_by_id(student["id"])
    assert account["must_change_password"] == 1
    assert account["session_version"] == 1


def test_cannot_reuse_current_password(student):
    assert storage.change_password(student["id"], "123456", "personal-password")[0]
    assert not storage.change_password(student["id"], "personal-password", "personal-password")[0]


def test_password_change_keeps_login_rate_limit(student):
    for _ in range(storage.LOGIN_FAILURE_LIMIT):
        assert not storage.change_password(student["id"], "incorrect", "personal-password")[0]
    with pytest.raises(storage.LoginRateLimited):
        storage.change_password(student["id"], "123456", "personal-password")


def test_password_rotation_does_not_overwrite_concurrent_account_change(student):
    real_authenticate = storage.authenticate

    def revoke_during_verification(*args):
        result = real_authenticate(*args)
        with storage._connect() as conn:
            conn.execute("UPDATE users SET session_version=session_version+1 WHERE id=?", (student["id"],))
        return result

    with patch.object(storage, "authenticate", side_effect=revoke_during_verification):
        assert not storage.change_password(student["id"], "123456", "personal-password")[0]
    assert analytics_db.get_user_by_id(student["id"])["must_change_password"] == 1


def _load_app_function(name, namespace):
    tree = ast.parse((APP_DIR / "app.py").read_text(encoding="utf-8"))
    function = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == name)
    exec(compile(ast.Module(body=[function], type_ignores=[]), "app.py", "exec"), namespace)
    return namespace[name]


def test_mandatory_gate_stops_authenticated_features(student):
    class Stopped(Exception):
        pass

    ui = MagicMock()
    ui.columns.return_value = [MagicMock(), MagicMock(), MagicMock()]
    ui.form_submit_button.return_value = False
    ui.button.return_value = False
    ui.stop.side_effect = Stopped
    gate = _load_app_function("require_password_change", {"st": ui})
    with pytest.raises(Stopped):
        gate(student)
    ui.stop.reset_mock()
    gate(dict(student, must_change_password=0))
    ui.stop.assert_not_called()


def test_long_running_request_rejects_unrotated_password(student):
    namespace = {
        "st": SimpleNamespace(session_state={"user_id": student["id"], "session_version": 1}),
        "analytics_db": analytics_db,
        "AccountAuthorizationChanged": PermissionError,
        "is_verified_teacher": lambda _: False,
    }
    check = _load_app_function("require_current_session", namespace)
    with pytest.raises(PermissionError):
        check()


def test_gate_precedes_admin_teacher_history_and_workspace():
    source = (APP_DIR / "app.py").read_text(encoding="utf-8")
    login_flow = source[source.index("account_state = refresh_account_state()") :]
    position = login_flow.index("require_password_change(account_state)")
    for subsequent in ("redirect_admin_after_login()", "render_teacher_portal_picker()", "load_initial_history("):
        assert position < login_flow.index(subsequent)
