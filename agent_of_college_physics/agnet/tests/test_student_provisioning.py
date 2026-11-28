from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys

import pytest


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import provision_student_accounts as provisioner


STUDENTS = [
    {"institutional_id": "0026000001", "real_name": "测试甲"},
    {"institutional_id": "0026000002", "real_name": "测试乙"},
]


def _database(path: Path, *, migrated: bool = True) -> Path:
    with sqlite3.connect(path) as conn:
        conn.executescript("""
            CREATE TABLE users (
                id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE,
                display_name TEXT, identity_type TEXT, institutional_id TEXT, real_name TEXT,
                identity_verified INTEGER DEFAULT 0, salt TEXT, password_salt TEXT,
                password_hash TEXT NOT NULL, role TEXT DEFAULT 'student',
                created_at TEXT NOT NULL, last_login TEXT, is_active INTEGER DEFAULT 1
            );
            CREATE TABLE identity_roster (
                id INTEGER PRIMARY KEY AUTOINCREMENT, identity_type TEXT NOT NULL,
                institutional_id TEXT NOT NULL, real_name TEXT NOT NULL,
                is_active INTEGER DEFAULT 1, bound_user_id INTEGER,
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL, bound_at TEXT,
                UNIQUE(identity_type, institutional_id),
                FOREIGN KEY(bound_user_id) REFERENCES users(id)
            );
        """)
        if migrated:
            conn.execute("ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1")
            conn.execute("ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0")
    return path


@pytest.fixture
def db(tmp_path):
    return _database(tmp_path / "students.sqlite3")


def _rows(db, table):
    with sqlite3.connect(db) as conn:
        conn.row_factory = sqlite3.Row
        return [dict(row) for row in conn.execute(f"SELECT * FROM {table} ORDER BY id")]


def _existing(db, student=STUDENTS[0], *, username=None, bound=True, **overrides):
    values = {
        "username": username or student["institutional_id"], "display_name": "自定义昵称",
        "identity_type": "student", "institutional_id": student["institutional_id"],
        "real_name": student["real_name"], "identity_verified": 1, "role": "student",
        "password_hash": "untouched-existing-hash", "salt": "old-salt", "password_salt": "old-salt",
        "created_at": "2020-01-01", "session_version": 8, "must_change_password": 0,
    }
    values.update(overrides)
    with sqlite3.connect(db) as conn:
        cols = ",".join(values)
        marks = ",".join("?" for _ in values)
        user_id = conn.execute(f"INSERT INTO users ({cols}) VALUES ({marks})", list(values.values())).lastrowid
        if bound:
            _insert_roster(conn, student, bound_user_id=user_id)
    return user_id


def _insert_roster(conn, student=STUDENTS[0], **overrides):
    values = {"identity_type": "student", **student, "created_at": "2020-01-01", "updated_at": "2020-01-01"}
    values.update(overrides)
    return conn.execute(f"INSERT INTO identity_roster ({','.join(values)}) VALUES ({','.join('?' for _ in values)})",
                        list(values.values())).lastrowid


def test_preview_is_read_only_and_deduplicates_text_ids(db):
    before = db.read_bytes()
    entries = [*STUDENTS, {"institutional_id": " 0026000001 ", "real_name": "测试 甲"}]
    report = provisioner.provision_students(db, entries)
    assert report["mode"] == "dry_run"
    assert report["input_rows"] == 3 and report["duplicate_rows"] == 1
    assert report["unique_students"] == report["create_students"] == 2
    assert report["applied"] is False and report["backup"] is None
    assert db.read_bytes() == before
    assert not (db.parent / "backups").exists()
    assert report["actions"][0]["username"] == "0026000001"


def test_apply_hashes_binds_and_requires_password_change_with_verified_backup(db):
    report = provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert report["applied"] is True and report["created_students"] == 2
    users = _rows(db, "users")
    rosters = _rows(db, "identity_roster")
    assert len(users) == len(rosters) == 2
    assert len({user["salt"] for user in users}) == 2
    for user, roster in zip(users, rosters):
        assert user["username"] == user["institutional_id"] == roster["institutional_id"]
        assert user["id"] == roster["bound_user_id"]
        assert user["role"] == user["identity_type"] == "student"
        assert user["identity_verified"] == user["must_change_password"] == user["session_version"] == 1
        assert user["salt"] == user["password_salt"]
        assert hashlib.pbkdf2_hmac("sha256", b"123456", bytes.fromhex(user["salt"]),
                                  240_000).hex() == user["password_hash"]
    assert "123456" not in json.dumps(report)
    assert b"123456" not in db.read_bytes()
    assert _rows(report["backup"], "users") == []
    assert _rows(report["backup"], "identity_roster") == []


def test_rerun_does_not_touch_accounts_passwords_or_rosters(db):
    provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    users, rosters = _rows(db, "users"), _rows(db, "identity_roster")
    report = provisioner.provision_students(db, STUDENTS, initial_password="DIFFERENT", apply=True)
    assert report["created_students"] == 0 and report["existing_students"] == 2
    assert report["backup"] is None and report["applied"] is True
    assert users == _rows(db, "users") and rosters == _rows(db, "identity_roster")


def test_existing_nickname_student_is_skipped_untouched(db):
    _existing(db, username="existing-nickname")
    users, rosters = _rows(db, "users"), _rows(db, "identity_roster")
    report = provisioner.provision_students(db, [STUDENTS[0]], initial_password="123456", apply=True)
    assert report["existing_students"] == 1 and report["created_students"] == 0
    assert report["actions"][0]["username"] == "existing-nickname"
    assert users == _rows(db, "users") and rosters == _rows(db, "identity_roster")


def test_existing_unbound_matching_roster_is_bound_without_duplicate(db):
    with sqlite3.connect(db) as conn:
        roster_id = _insert_roster(conn)
    report = provisioner.provision_students(db, [STUDENTS[0]], initial_password="123456", apply=True)
    assert report["new_roster_entries"] == 0 and report["created_students"] == 1
    assert _rows(db, "identity_roster")[0]["id"] == roster_id
    assert _rows(report["backup"], "identity_roster")[0]["bound_user_id"] is None


@pytest.mark.parametrize("change", [
    {"is_active": 0}, {"role": "teacher"}, {"identity_type": "teacher"},
    {"identity_verified": 0}, {"real_name": "其他姓名"}, {"institutional_id": "9999999999"},
])
def test_inconsistent_existing_account_blocks_entire_batch(db, change):
    _existing(db, **change)
    before_users, before_rosters = _rows(db, "users"), _rows(db, "identity_roster")
    report = provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert report["conflicts"] and report["applied"] is False and report["backup"] is None
    assert before_users == _rows(db, "users") and before_rosters == _rows(db, "identity_roster")


@pytest.mark.parametrize("change", [
    {"identity_type": "teacher"}, {"is_active": 0}, {"real_name": "其他姓名"}, {"bound_user_id": 991},
])
def test_conflicting_roster_blocks_entire_batch(db, change):
    with sqlite3.connect(db) as conn:
        _insert_roster(conn, **change)
    report = provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert report["conflicts"] and report["applied"] is False
    assert _rows(db, "users") == []


@pytest.mark.parametrize("username, active", [(None, 1), ("other-alias", 1), (None, 0)])
def test_unbound_or_inactive_existing_account_never_overwritten(db, username, active):
    _existing(db, username=username, bound=False, is_active=active)
    before = _rows(db, "users")
    report = provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert report["conflicts"] and report["created_students"] == 0
    assert before == _rows(db, "users") and _rows(db, "identity_roster") == []


def test_duplicate_roster_and_alias_collisions_block(db):
    _existing(db, username="nickname")
    _existing(db, STUDENTS[1], username=STUDENTS[0]["institutional_id"], bound=False)
    with sqlite3.connect(db) as conn:
        _insert_roster(conn, STUDENTS[1], identity_type="teacher")
        _insert_roster(conn, STUDENTS[1])
    report = provisioner.provision_students(db, STUDENTS)
    assert len(report["conflicts"]) == 2


def test_account_bound_to_multiple_rosters_is_not_skipped(db):
    user_id = _existing(db)
    with sqlite3.connect(db) as conn:
        _insert_roster(conn, STUDENTS[1], bound_user_id=user_id)
    report = provisioner.provision_students(db, [STUDENTS[0]])
    assert len(report["conflicts"]) == 1 and report["existing_students"] == 0


@pytest.mark.parametrize("entries", [
    [], [{"institutional_id": 260000001, "real_name": "测试"}],
    [{"institutional_id": "0026000001", "real_name": ""}],
    [{"institutional_id": "abc/../def", "real_name": "测试"}],
    [STUDENTS[0], {"institutional_id": "0026000001", "real_name": "不同姓名"}],
])
def test_malformed_input_never_mutates_database(db, entries):
    before = db.read_bytes()
    with pytest.raises(ValueError):
        provisioner.provision_students(db, entries, initial_password="123456", apply=True)
    assert before == db.read_bytes()


def test_database_must_exist_and_is_never_implicitly_created(tmp_path):
    target = tmp_path / "missing.sqlite3"
    with pytest.raises(FileNotFoundError):
        provisioner.provision_students(target, STUDENTS)
    assert not target.exists()


def test_legacy_schema_preview_reports_migrations_apply_blocked(tmp_path):
    target = _database(tmp_path / "legacy.sqlite3", migrated=False)
    before = target.read_bytes()
    preview = provisioner.provision_students(target, STUDENTS)
    assert preview["create_students"] == 2
    assert preview["required_schema_updates"] == ["users.session_version", "users.must_change_password"]
    with pytest.raises(ValueError, match="先部署"):
        provisioner.provision_students(target, STUDENTS, initial_password="123456", apply=True)
    assert target.read_bytes() == before


def test_hash_failure_rolls_back_whole_batch_and_retains_backup(db, monkeypatch):
    original = provisioner._hash_password
    calls = []

    def fail_second(password, salt=None):
        calls.append(1)
        if len(calls) == 2:
            raise RuntimeError("synthetic hash failure")
        return original(password, salt)

    monkeypatch.setattr(provisioner, "_hash_password", fail_second)
    with pytest.raises(RuntimeError, match="synthetic hash failure"):
        provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert _rows(db, "users") == _rows(db, "identity_roster") == []
    backup = list((db.parent / "backups").glob("*.sqlite3"))
    assert len(backup) == 1 and _rows(backup[0], "users") == []


def test_backup_failure_prevents_any_user_or_roster_writes(db, monkeypatch):
    def failed_backup(*args):
        raise OSError("synthetic disk failure")

    monkeypatch.setattr(provisioner, "_backup_locked_database", failed_backup)
    with pytest.raises(OSError, match="synthetic disk failure"):
        provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert _rows(db, "users") == _rows(db, "identity_roster") == []


def test_apply_rechecks_changes_after_preview(db):
    assert provisioner.provision_students(db, STUDENTS)["create_students"] == 2
    _existing(db, bound=False)
    report = provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert report["conflicts"] and report["created_students"] == 0
    assert len(_rows(db, "users")) == 1


def test_backup_and_import_exclude_concurrent_writers_even_with_wal(db, monkeypatch):
    with sqlite3.connect(db) as conn:
        conn.execute("PRAGMA journal_mode=WAL")
    original = provisioner._backup_locked_database
    blocked = []

    def check_lock(path, destination):
        with sqlite3.connect(path, timeout=0.01) as contender:
            with pytest.raises(sqlite3.OperationalError, match="locked"):
                contender.execute("UPDATE users SET is_active=0")
            blocked.append(True)
        return original(path, destination)

    monkeypatch.setattr(provisioner, "_backup_locked_database", check_lock)
    report = provisioner.provision_students(db, STUDENTS, initial_password="123456", apply=True)
    assert blocked and report["created_students"] == 2
    assert _rows(report["backup"], "users") == []


def test_cli_default_preview_no_secret_prompt_or_student_names(db, tmp_path, monkeypatch, capsys):
    input_path = tmp_path / "input.json"
    input_path.write_text(json.dumps(STUDENTS), encoding="utf-8")
    monkeypatch.setattr(provisioner, "getpass", lambda _: pytest.fail("preview must not request password"))
    assert provisioner.main(["--db", str(db), "--input", str(input_path)]) == 0
    output = capsys.readouterr().out
    assert '"mode": "dry_run"' in output and "测试甲" not in output and "0026000001" not in output
    assert _rows(db, "users") == []


def test_cli_apply_uses_env_and_writes_new_report_without_password(db, tmp_path, monkeypatch, capsys):
    input_path, report_path = tmp_path / "input.json", tmp_path / "report.json"
    input_path.write_text(json.dumps(STUDENTS), encoding="utf-8")
    monkeypatch.setenv(provisioner.PASSWORD_ENV, "123456")
    assert provisioner.main(["--db", str(db), "--input", str(input_path), "--apply", "--report", str(report_path)]) == 0
    output = capsys.readouterr().out
    assert "123456" not in output and "测试甲" not in output
    report = json.loads(report_path.read_text(encoding="utf-8"))
    assert report["created_students"] == 2 and "123456" not in json.dumps(report)
    with pytest.raises(SystemExit):
        provisioner.main(["--db", str(db), "--input", str(input_path), "--apply", "--report", str(report_path)])


def test_standalone_apply_never_imports_runtime_database_module(db, tmp_path):
    """An older analytics_db initializes its default DB on import and deadlocks.

    Keep this subprocess isolated from already-imported test modules, and fail
    immediately if any version of the importer touches analytics_db or config.
    """
    script = tmp_path / "provision_student_accounts.py"
    script.write_text(Path(provisioner.__file__).read_text(encoding="utf-8"), encoding="utf-8")
    for module in ("analytics_db", "config", "storage"):
        (tmp_path / f"{module}.py").write_text(
            f"raise AssertionError('imported forbidden runtime module: {module}')\n",
            encoding="utf-8",
        )
    source = tmp_path / "students.json"
    source.write_text(json.dumps(STUDENTS), encoding="utf-8")
    environment = dict(os.environ)
    environment[provisioner.PASSWORD_ENV] = "123456"
    result = subprocess.run(
        [sys.executable, str(script), "--db", str(db), "--input", str(source), "--apply"],
        cwd=tmp_path, env=environment, capture_output=True, text=True, timeout=10,
    )
    assert result.returncode == 0, result.stderr + result.stdout
    assert len(_rows(db, "users")) == 2
    assert not (tmp_path / "data").exists()
