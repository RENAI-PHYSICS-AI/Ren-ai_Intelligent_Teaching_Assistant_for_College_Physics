"""Synthetic roster tests contain no real student information or XLS dependency."""
from __future__ import annotations

import importlib.util
from pathlib import Path
import sys
from types import SimpleNamespace
import zipfile

import pytest


TOOL = Path(__file__).resolve().parents[2] / "tools" / "read_student_rosters.py"
spec = importlib.util.spec_from_file_location("student_roster_reader", TOOL)
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)


def prepare(tmp_path, monkeypatch, records, id_type=1):
    headers = ["学年", "学期", "学号", "姓名", "课程名称", "手机号"]
    rows = [headers, *records]
    sheet = SimpleNamespace(
        nrows=len(rows), row_values=lambda i: rows[i],
        cell_value=lambda r, c: rows[r][c],
        cell=lambda r, c: SimpleNamespace(ctype=id_type, value=rows[r][c]),
    )
    module = SimpleNamespace(XL_CELL_TEXT=1, open_workbook=lambda **_: SimpleNamespace(sheets=lambda: [sheet]))
    monkeypatch.setitem(sys.modules, "xlrd", module)
    with zipfile.ZipFile(tmp_path / "roster.zip", "w") as archive:
        archive.writestr("roster.xls", b"synthetic XLS placeholder")
    return tmp_path


def test_reads_ids_as_text_deduplicates_and_minimizes_personal_data(tmp_path, monkeypatch):
    row = ["2026-2027", "1", "0012345678", "测试学生", "大学物理1", "not imported"]
    directory = prepare(tmp_path, monkeypatch, [row, row])
    students, summary = reader.read_rosters(directory)
    assert students == [{"institutional_id": "0012345678", "real_name": "测试学生"}]
    assert summary["rows"] == 2
    assert summary["duplicate_rows"] == 1
    assert summary["unique_students"] == 1
    assert "not imported" not in repr((students, summary))


def test_conflicting_names_fail_closed(tmp_path, monkeypatch):
    first = ["2026-2027", "1", "0012345678", "测试学生甲", "大学物理1", ""]
    second = [*first]
    second[3] = "测试学生乙"
    with pytest.raises(ValueError, match="Conflicting names"):
        reader.read_rosters(prepare(tmp_path, monkeypatch, [first, second]))


def test_mixed_terms_fail_closed(tmp_path, monkeypatch):
    first = ["2026-2027", "1", "0012345678", "测试学生", "大学物理1", ""]
    second = [*first]
    second[1] = "2"
    with pytest.raises(ValueError, match="exactly one academic term"):
        reader.read_rosters(prepare(tmp_path, monkeypatch, [first, second]))


def test_numeric_ids_are_not_silently_converted(tmp_path, monkeypatch):
    row = ["2026-2027", "1", 12345678.0, "测试学生", "大学物理1", ""]
    with pytest.raises(ValueError, match="must be text"):
        reader.read_rosters(prepare(tmp_path, monkeypatch, [row], id_type=2))
