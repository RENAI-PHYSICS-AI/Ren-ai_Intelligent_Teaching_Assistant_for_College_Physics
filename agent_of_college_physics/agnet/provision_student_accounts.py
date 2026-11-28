"""Safely provision verified students from an explicitly selected JSON roster.

The input is a JSON array of ``institutional_id`` / ``real_name`` objects.  This
utility deliberately does not initialize a database, reset existing accounts,
or infer which deployment should receive the students.  A read-only preview is
the default; ``--apply`` and an existing database path are required for writes.
"""
from __future__ import annotations

import argparse
from datetime import datetime
from getpass import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
from typing import Any
import uuid


PASSWORD_ENV = "PHYSICS_STUDENT_INITIAL_PASSWORD"
_ID_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{2,63}\Z")
_USER_COLUMNS = {
    "id", "username", "display_name", "identity_type", "institutional_id",
    "real_name", "identity_verified", "salt", "password_salt", "password_hash",
    "role", "created_at", "is_active",
}
_ROSTER_COLUMNS = {
    "id", "identity_type", "institutional_id", "real_name", "is_active",
    "bound_user_id", "created_at", "updated_at", "bound_at",
}


def _hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    """Match the runtime format without importing its database initializer."""
    salt = salt if salt is not None else secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), 240_000
    ).hex()
    return salt, digest


def _name_key(value: Any) -> str:
    return "".join(str(value or "").split())


def _normalize_entries(entries: list[dict[str, str]]) -> tuple[list[dict[str, str]], int]:
    if not isinstance(entries, list) or not entries:
        raise ValueError("学生名单必须是非空 JSON 数组")
    students: dict[str, dict[str, str]] = {}
    duplicates = 0
    for index, item in enumerate(entries, 1):
        if not isinstance(item, dict):
            raise ValueError(f"名单第 {index} 行必须是包含学号和姓名的对象")
        student_id, name = item.get("institutional_id"), item.get("real_name")
        if not isinstance(student_id, str) or not isinstance(name, str):
            raise ValueError(f"名单第 {index} 行的学号和姓名必须为文本，以保留前导零")
        student_id, name = student_id.strip(), name.strip()
        if not _ID_PATTERN.fullmatch(student_id):
            raise ValueError(f"名单第 {index} 行学号格式无效（3～64 位字母、数字、下划线或短横线）")
        if not name or len(name) > 100 or any(ord(char) < 32 for char in name):
            raise ValueError(f"名单第 {index} 行姓名为空、过长或含控制字符")
        prior = students.get(student_id)
        if prior:
            if _name_key(prior["real_name"]) != _name_key(name):
                raise ValueError(f"学号 {student_id} 在输入名单中对应不同姓名，未修改数据库")
            duplicates += 1
        else:
            students[student_id] = {"institutional_id": student_id, "real_name": name}
    return list(students.values()), duplicates


def _connect(path: Path, *, writable: bool = False) -> sqlite3.Connection:
    conn = sqlite3.connect(path.as_uri() + ("?mode=rw" if writable else "?mode=ro"),
                           uri=True, timeout=30, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    if not writable:
        conn.execute("PRAGMA query_only=ON")
    return conn


def _check_schema(conn: sqlite3.Connection) -> list[str]:
    for table, required in (("users", _USER_COLUMNS), ("identity_roster", _ROSTER_COLUMNS)):
        columns = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})")}
        missing = required - columns
        if missing:
            raise ValueError(f"目标数据库缺少 {table} 必需字段：{', '.join(sorted(missing))}")
    users = {row["name"] for row in conn.execute("PRAGMA table_info(users)")}
    return [f"users.{field}" for field in ("session_version", "must_change_password")
            if field not in users]


def _preflight(conn: sqlite3.Connection, students: list[dict[str, str]]) -> tuple[list, list]:
    actions, conflicts = [], []
    for student in students:
        student_id, name = student["institutional_id"], student["real_name"]
        rosters = conn.execute("SELECT * FROM identity_roster WHERE institutional_id=?",
                               (student_id,)).fetchall()
        accounts = conn.execute("SELECT * FROM users WHERE username=? OR institutional_id=?",
                                (student_id, student_id)).fetchall()
        roster = rosters[0] if len(rosters) == 1 else None
        reason = ""
        if len(rosters) > 1:
            reason = "学号在名册中存在多个身份或重复记录"
        elif roster is not None:
            if roster["identity_type"] != "student":
                reason = "学号已属于非学生名册"
            elif roster["is_active"] != 1:
                reason = "学生名册记录已停用，不能自动重新激活"
            elif _name_key(roster["real_name"]) != _name_key(name):
                reason = "学生姓名与现有名册不一致"
        if reason:
            conflicts.append({**student, "reason": reason})
            continue
        bound_id = roster["bound_user_id"] if roster is not None else None
        if bound_id is not None:
            account = conn.execute("SELECT * FROM users WHERE id=?", (bound_id,)).fetchone()
            if account is None:
                reason = "名册绑定的账号不存在"
            elif account["is_active"] != 1:
                reason = "已绑定账号处于停用状态"
            elif account["role"] != "student" or account["identity_type"] != "student":
                reason = "已绑定账号不是学生身份/权限"
            elif (account["identity_verified"] != 1
                  or account["institutional_id"] != student_id
                  or _name_key(account["real_name"]) != _name_key(name)):
                reason = "已有账号与名册的身份绑定不一致"
            elif any(row["id"] != bound_id for row in accounts):
                reason = "学号与其他账号的用户名或学号/工号冲突"
            elif conn.execute("SELECT 1 FROM identity_roster WHERE bound_user_id=? AND id<>?",
                              (bound_id, roster["id"])).fetchone():
                reason = "已有账号被多个名册记录绑定"
            if not reason:
                actions.append({**student, "action": "skip_existing", "user_id": bound_id,
                                "username": account["username"], "roster_id": roster["id"]})
        elif accounts:
            reason = "学号与已有账号冲突或账号未正确绑定，不能自动覆盖"
        else:
            actions.append({**student, "action": "create", "username": student_id,
                            "roster_id": roster["id"] if roster is not None else None})
        if reason:
            conflicts.append({**student, "reason": reason})
    return actions, conflicts


def _backup_locked_database(db_path: Path, backup_dir: Path) -> Path:
    """Snapshot the committed DB while another connection owns the write lock.

    Backing up the writing connection inside BEGIN IMMEDIATE can wait forever.
    A separate read-only connection sees the pre-import state (including WAL)
    and is safe because no competing writer can commit until we release it.
    """
    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    path = backup_dir / f"{db_path.stem}-before-students-{stamp}-{uuid.uuid4().hex[:8]}.sqlite3"
    descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    os.close(descriptor)
    source = _connect(db_path)
    destination = sqlite3.connect(path)
    try:
        source.backup(destination)
        if destination.execute("PRAGMA quick_check").fetchone()[0] != "ok":
            raise RuntimeError("导入前数据库备份校验失败，未导入学生")
    finally:
        destination.close()
        source.close()
    return path


def provision_students(
    db_path: str | Path,
    entries: list[dict[str, str]],
    *,
    initial_password: str | None = None,
    apply: bool = False,
    backup_dir: str | Path | None = None,
) -> dict[str, Any]:
    """Preview/import students, preserving existing accounts completely.

    Conflicts return ``applied=False`` with a conflict report and no writes.
    Malformed input, missing schema, lock/backup/SQL failures raise an exception;
    all account/roster writes share one rollback-protected transaction.
    The returned report never contains passwords, salts or password hashes.
    """
    students, duplicates = _normalize_entries(entries)
    path = Path(db_path).expanduser().resolve(strict=True)
    if not path.is_file():
        raise ValueError("--db 必须明确指定已存在的数据库文件")
    if apply and (not isinstance(initial_password, str) or len(initial_password) < 6):
        raise ValueError("新学生账号初始密码至少需要 6 个字符")
    conn = _connect(path, writable=apply)
    try:
        conn.execute("BEGIN IMMEDIATE" if apply else "BEGIN")
        missing_schema = _check_schema(conn)
        actions, conflicts = _preflight(conn, students)
        creates = [item for item in actions if item["action"] == "create"]
        report = {
            "database": str(path), "mode": "apply" if apply else "dry_run",
            "applied": False, "input_rows": len(entries), "duplicate_rows": duplicates,
            "unique_students": len(students), "create_students": len(creates),
            "existing_students": len(actions) - len(creates), "created_students": 0,
            "new_roster_entries": sum(item["roster_id"] is None for item in creates),
            "required_schema_updates": missing_schema, "backup": None,
            "conflicts": conflicts, "actions": actions,
        }
        if not apply or conflicts:
            conn.rollback()
            return report
        if missing_schema:
            raise ValueError("请先部署并初始化首次登录改密功能，再导入学生：" + ", ".join(missing_schema))
        if creates:
            destination = (Path(backup_dir).expanduser().resolve() if backup_dir is not None
                           else path.parent / "backups")
            report["backup"] = str(_backup_locked_database(path, destination))
            now = datetime.now().isoformat()
            for item in creates:
                student_id, name = item["institutional_id"], item["real_name"]
                roster_id = item["roster_id"]
                if roster_id is None:
                    cursor = conn.execute(
                        """INSERT INTO identity_roster
                           (identity_type, institutional_id, real_name, is_active, created_at, updated_at)
                           VALUES ('student', ?, ?, 1, ?, ?)""", (student_id, name, now, now))
                    roster_id = cursor.lastrowid
                salt, password_hash = _hash_password(initial_password)
                cursor = conn.execute(
                    """INSERT INTO users
                       (username, display_name, identity_type, institutional_id, real_name,
                        identity_verified, salt, password_salt, password_hash, role,
                        session_version, must_change_password,
                        created_at, is_active)
                       VALUES (?, ?, 'student', ?, ?, 1, ?, ?, ?, 'student',
                               1, 1, ?, 1)""",
                    (student_id, name, student_id, name, salt, salt, password_hash, now))
                user_id = cursor.lastrowid
                binding = conn.execute(
                    """UPDATE identity_roster SET bound_user_id=?, bound_at=?, updated_at=?
                       WHERE id=? AND bound_user_id IS NULL AND is_active=1""",
                    (user_id, now, now, roster_id))
                if binding.rowcount != 1:
                    raise RuntimeError("学生名册绑定状态在导入期间发生变化，已撤销整批操作")
                item["roster_id"], item["user_id"] = roster_id, user_id
        conn.commit()
        report["applied"] = True
        report["created_students"] = len(creates)
        return report
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, type=Path, help="Existing target SQLite database")
    parser.add_argument("--input", required=True, type=Path, help="UTF-8 normalized JSON student list")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true", help="Apply after successful preflight and backup")
    mode.add_argument("--dry-run", action="store_true", help="Read-only preview (the default)")
    parser.add_argument("--backup-dir", type=Path, help="Defaults to a backups folder beside the database")
    parser.add_argument("--report", type=Path, help="Write a NEW private JSON report; never contains passwords")
    args = parser.parse_args(argv)
    if args.report and (args.report.exists() or not args.report.parent.is_dir()):
        parser.error("报告文件必须尚不存在，且其父目录必须存在")
    try:
        entries = json.loads(args.input.read_text(encoding="utf-8-sig"))
        password = None
        if args.apply:
            password = os.environ.get(PASSWORD_ENV) or getpass("学生账号初始密码：")
        report = provision_students(args.db, entries, initial_password=password,
                                    apply=args.apply, backup_dir=args.backup_dir)
    except (OSError, ValueError, sqlite3.Error, RuntimeError) as exc:
        print(f"学生导入未完成，账号变更已撤销：{exc}")
        return 1
    summary = {key: value for key, value in report.items() if key not in {"actions", "conflicts"}}
    summary["conflict_count"] = len(report["conflicts"])
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if args.report:
        try:
            descriptor = os.open(args.report, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            with os.fdopen(descriptor, "w", encoding="utf-8") as target:
                json.dump(report, target, ensure_ascii=False, indent=2)
                target.write("\n")
        except OSError as exc:
            print(f"数据库操作结果如上，但报告保存失败：{exc}")
            return 3
    return 2 if report["conflicts"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
