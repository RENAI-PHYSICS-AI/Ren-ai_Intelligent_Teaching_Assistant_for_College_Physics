from __future__ import annotations

import importlib.util
import sqlite3
import sys
from pathlib import Path
from unittest.mock import Mock

import pytest


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import analytics_db


@pytest.fixture
def roster_db(tmp_path, monkeypatch):
    db_path = tmp_path / "roster-pagination.db"
    monkeypatch.setattr(analytics_db, "DB_PATH", str(db_path))
    analytics_db.init_db()
    now = "2026-09-19T12:00:00"
    connection = sqlite3.connect(db_path)
    connection.executemany(
        """INSERT INTO users
           (id, username, password_hash, created_at, teacher_approval_status)
           VALUES (?, ?, 'unused-test-hash', ?, ?)""",
        [
            (1, "student-two", now, "not_required"),
            (2, "pending-teacher", now, "pending"),
            (3, "approved-teacher", now, "approved"),
            (4, "student-thousand-two", now, "not_required"),
            (5, "inactive-pending-teacher", now, "pending"),
        ],
    )
    special_names = {37: "百分比%同学", 38: "下划线_同学", 39: "张三", 40: "MixedName"}
    bound_students = {2: 1, 4: 999999, 1002: 4}
    # A stale binding deliberately lacks a users row: binding classification
    # must follow bound_user_id, not whether the LEFT JOIN found a username.
    rows = [
        (
            "student", f"{number:06d}", special_names.get(number, f"学生{number}"),
            1, bound_students.get(number), now, now,
        )
        for number in range(1, 1206)
    ]
    rows.extend(
        [
            ("teacher", "T001", "待审批老师", 1, 2, now, now),
            ("teacher", "T002", "未绑定老师", 1, None, now, now),
            ("teacher", "T003", "已审批老师", 1, 3, now, now),
            ("student", "999999", "停用学生", 0, None, now, now),
            ("teacher", "T999", "停用待审批老师", 0, 5, now, now),
        ]
    )
    connection.executemany(
        """INSERT INTO identity_roster
           (identity_type, institutional_id, real_name, is_active,
            bound_user_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        rows,
    )
    connection.commit()
    connection.close()
    return db_path


@pytest.fixture
def roster_client(roster_db, monkeypatch):
    if all(importlib.util.find_spec(package) is None for package in ("httpx", "httpx2")):
        pytest.skip("requires optional Starlette test client dependency httpx or httpx2")
    from fastapi.testclient import TestClient

    # Import after DB_PATH is redirected because admin_api initializes its DB.
    import admin_api

    monkeypatch.setattr(admin_api, "_load_admin_token", lambda: "test-roster-admin-token")
    monkeypatch.setattr(admin_api, "_AUTH_FAILURES", {})
    with TestClient(admin_api.app) as client:
        yield client, admin_api


def test_default_page_is_bounded_and_reports_the_complete_roster(roster_db):
    result = analytics_db.get_identity_roster_page()

    assert result["total"] == result["total_all"] == 1208
    assert result["page"] == 1
    assert result["page_size"] == 10
    assert result["total_pages"] == 121
    assert len(result["list"]) == 10
    assert [row["institutional_id"] for row in result["list"]] == [
        f"{number:06d}" for number in range(1, 11)
    ]


def test_pagination_reaches_rows_beyond_the_old_thousand_row_cap(roster_db):
    seen_ids = []
    for page in range(1, 26):
        result = analytics_db.get_identity_roster_page(page=page, page_size=50)
        seen_ids.extend(row["id"] for row in result["list"])
        assert result["total"] == 1208

    assert len(seen_ids) == len(set(seen_ids)) == 1208
    assert [row["institutional_id"] for row in result["list"]][-3:] == [
        "T001", "T002", "T003"
    ]


@pytest.mark.parametrize(
    ("query", "expected_id"),
    [
        ("%", "000037"),
        ("_", "000038"),
        ("张三", "000039"),
        ("mixedname", "000040"),
        ("001205", "001205"),
    ],
)
def test_search_is_literal_and_preserves_leading_zero_identifiers(roster_db, query, expected_id):
    result = analytics_db.get_identity_roster_page(q=query)

    assert result["total"] == 1
    assert result["total_all"] == 1208
    assert [row["institutional_id"] for row in result["list"]] == [expected_id]


def test_combined_filters_use_the_roster_binding_not_the_joined_username(roster_db):
    bound = analytics_db.get_identity_roster_page(identity_type="student", binding="bound")
    assert bound["total"] == 3
    assert [row["institutional_id"] for row in bound["list"]] == [
        "000002", "000004", "001002"
    ]
    assert bound["list"][1]["username"] is None

    result = analytics_db.get_identity_roster_page(
        q="老师", identity_type="teacher", binding="unbound"
    )
    assert result["total"] == 1
    assert result["total_all"] == 1208
    assert result["list"][0]["institutional_id"] == "T002"


def test_positive_out_of_range_pages_clamp_to_the_last_page(roster_db):
    result = analytics_db.get_identity_roster_page(page=999999)

    assert result["page"] == result["total_pages"] == 121
    assert len(result["list"]) == 8
    assert result["list"][-1]["institutional_id"] == "T003"


def test_filtering_a_late_page_clamps_to_the_filtered_result(roster_db):
    result = analytics_db.get_identity_roster_page(
        identity_type="teacher", binding="bound", page=121
    )

    assert result["page"] == result["total_pages"] == 1
    assert result["total"] == 2
    assert [row["institutional_id"] for row in result["list"]] == ["T001", "T003"]


def test_no_matches_is_empty_and_inactive_entries_are_excluded(roster_db):
    result = analytics_db.get_identity_roster_page(q="停用", page=50)

    assert result["total"] == 0
    assert result["total_all"] == 1208
    assert result["page"] == 1
    assert result["list"] == []


def test_sql_syntax_in_search_is_only_literal_text(roster_db):
    result = analytics_db.get_identity_roster_page(q="' OR 1=1 --")

    assert result["total"] == 0
    assert result["list"] == []
    assert analytics_db.get_identity_roster_page()["total"] == 1208


def test_stats_and_pending_count_do_not_depend_on_the_returned_page(roster_db):
    result = analytics_db.get_identity_roster_stats(limit=0)

    assert result["list"] == []
    assert result["student_total"] == 1205
    assert result["student_bound"] == 3
    assert result["teacher_total"] == 3
    assert result["teacher_bound"] == 2
    assert result["teacher_pending"] == 1


def test_roster_endpoint_rejects_unauthenticated_requests_before_reading_rows(roster_client, monkeypatch):
    client, admin_api = roster_client
    page_query = Mock(side_effect=AssertionError("unauthenticated roster read"))
    monkeypatch.setattr(admin_api.db, "get_identity_roster_page", page_query)

    response = client.get("/identity-roster")

    assert response.status_code == 401
    page_query.assert_not_called()


def test_roster_endpoint_accepts_token_and_returns_filtered_no_store_response(roster_client):
    client, _ = roster_client
    response = client.get(
        "/identity-roster",
        params={"q": "001205", "identity_type": "student", "binding": "unbound"},
        headers={"X-Admin-Token": "test-roster-admin-token"},
    )

    assert response.status_code == 200
    assert "no-store" in response.headers["cache-control"]
    result = response.json()
    assert result["total"] == 1
    assert result["total_all"] == 1208
    assert result["list"][0]["institutional_id"] == "001205"


def test_roster_endpoint_accepts_admin_session_cookie(roster_client, monkeypatch):
    client, admin_api = roster_client
    monkeypatch.setattr(admin_api, "_valid_admin_session", lambda value: value == "test-valid-session")
    client.cookies.set(admin_api._ADMIN_SESSION_COOKIE, "test-valid-session")

    response = client.get("/identity-roster", params={"identity_type": "teacher"})

    assert response.status_code == 200
    assert response.json()["total"] == 3
    assert "no-store" in response.headers["cache-control"]


@pytest.mark.parametrize(
    "params",
    [
        {"page": "0"},
        {"page": "-1"},
        {"page": "not-a-number"},
        {"page_size": "0"},
        {"page_size": "51"},
        {"identity_type": "administrator"},
        {"binding": "pending"},
    ],
)
def test_roster_endpoint_validates_pagination_and_filter_parameters(roster_client, params):
    client, _ = roster_client

    response = client.get(
        "/identity-roster", params=params,
        headers={"X-Admin-Token": "test-roster-admin-token"},
    )

    assert response.status_code == 422
