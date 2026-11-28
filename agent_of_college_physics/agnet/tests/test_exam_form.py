"""The exam workbench collects explicit metadata before starting a model task."""
from __future__ import annotations

from pathlib import Path
import sys

import pytest
from streamlit.testing.v1 import AppTest

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from exam_form import COURSES, STANDARD_TYPES, TASKS, build_exam_form_request
from teacher_exam import (
    EXAM_REQUEST_FULL_GENERATION,
    EXAM_REQUEST_GENERAL,
    EXAM_REQUEST_SOURCE_MATERIAL,
)


BASE = {
    "task": "生成整套试卷",
    "academic_year": "2026-2027",
    "term": "第一学期",
    "course": "大学物理1",
    "exam_name": "期末考试",
}


def request(**changes):
    return build_exam_form_request(**{**BASE, **changes})


def test_available_tasks_courses_and_standard_exam_types():
    assert TASKS == (
        "生成整套试卷", "命题蓝图", "专项出题", "审核现有试题", "生成参考答案与评分标准",
    )
    assert COURSES == ("大学物理1", "大学物理2", "大学物理A", "大学物理B")
    assert STANDARD_TYPES == ("单项选择题", "填空题", "计算题")


def test_full_exam_example_keeps_all_four_metadata_fields():
    question, kind = request()
    assert kind == EXAM_REQUEST_FULL_GENERATION
    for text in ("2026-2027", "第一学期", "大学物理1", "期末考试", "100", "90"):
        assert text in question


@pytest.mark.parametrize("field", ["academic_year", "term", "course", "exam_name"])
@pytest.mark.parametrize("value", ["", "   "])
def test_missing_required_metadata_never_submits(field, value):
    with pytest.raises(ValueError):
        request(**{field: value})


@pytest.mark.parametrize("value", ["2026", "2026-2026", "2027-2026", "2026-2028", "not-a-year"])
def test_academic_year_must_be_two_consecutive_years(value):
    with pytest.raises(ValueError):
        request(academic_year=value)


@pytest.mark.parametrize("changes", [
    {"task": "其他任务"},
    {"term": "第九学期"},
    {"course": "高等数学"},
    {"difficulty": "未知难度"},
    {"total_score": 0},
    {"duration_minutes": 0},
])
def test_unsupported_scope_or_invalid_numbers_are_rejected(changes):
    with pytest.raises(ValueError):
        request(**changes)


def test_full_exam_cannot_silently_override_fixed_standard_template():
    with pytest.raises(ValueError):
        request(total_score=80)
    with pytest.raises(ValueError):
        request(question_types=("计算题",))
    with pytest.raises(ValueError):
        request(question_types=(*STANDARD_TYPES, "简答题"))
    _, kind = request(question_types=STANDARD_TYPES)
    assert kind == EXAM_REQUEST_FULL_GENERATION


@pytest.mark.parametrize("task,kind", [
    ("命题蓝图", EXAM_REQUEST_GENERAL),
    ("专项出题", EXAM_REQUEST_GENERAL),
    ("审核现有试题", EXAM_REQUEST_SOURCE_MATERIAL),
    ("生成参考答案与评分标准", EXAM_REQUEST_SOURCE_MATERIAL),
])
def test_task_routing_is_explicit_not_inferred_from_exam_metadata(task, kind):
    question, actual = request(task=task, requirements="请保留原题编号")
    assert actual == kind
    assert "请保留原题编号" in question


def test_blueprint_carries_custom_inputs_and_optional_exam_date():
    question, kind = request(
        task="命题蓝图", total_score=60, duration_minutes=75,
        question_types=("计算题",), topics="动量守恒与刚体转动",
        difficulty="基础", requirements="不要与前两个学期重复", exam_date="2027年1月15日",
    )
    assert kind == EXAM_REQUEST_GENERAL
    for text in ("60", "75", "计算题", "动量守恒与刚体转动", "基础", "不要与前两个学期重复", "2027年1月15日"):
        assert text in question


def form_app(*, disabled=False):
    return AppTest.from_string(f'''
import streamlit as st
from exam_form import render_exam_form
result = render_exam_form(disabled={disabled!r})
if result is not None:
    st.session_state.submission_count = st.session_state.get("submission_count", 0) + 1
    st.session_state.submitted_question = result.question
    st.session_state.submitted_kind = result.request_kind
    st.session_state.submitted_file_count = len(result.files)
''')


def fill_required(app):
    app.text_input(key="exam_form_year").set_value("2026-2027")
    app.selectbox(key="exam_form_term").set_value("第一学期")
    app.selectbox(key="exam_form_course").set_value("大学物理1")
    app.text_input(key="exam_form_name").set_value("期末考试")
    return app


def submit(app):
    button = next(button for button in app.button if button.label == "提交命题任务")
    return button.click().run()


def test_form_starts_with_blank_required_metadata_and_rejects_empty_submission():
    app = form_app().run()
    assert not app.exception
    assert app.text_input(key="exam_form_year").value == ""
    assert app.selectbox(key="exam_form_term").value is None
    assert app.selectbox(key="exam_form_course").value is None
    assert app.text_input(key="exam_form_name").value == ""
    assert "submission_count" not in app.session_state
    submit(app)
    assert not app.exception
    assert "submission_count" not in app.session_state
    assert app.error or app.warning


def test_form_only_submits_when_explicitly_clicked_and_keeps_date_optional():
    app = fill_required(form_app().run()).run()
    assert not app.exception
    assert "submission_count" not in app.session_state
    submit(app)
    assert not app.exception
    assert app.session_state.submission_count == 1
    assert app.session_state.submitted_kind == EXAM_REQUEST_FULL_GENERATION
    assert app.session_state.submitted_file_count == 0
    for text in ("2026-2027", "第一学期", "大学物理1", "期末考试"):
        assert text in app.session_state.submitted_question
    app.run()
    assert not app.exception
    assert app.session_state.submission_count == 1


def test_form_task_switch_releases_blueprint_score_and_type_controls():
    app = form_app().run()
    assert not app.exception
    assert app.number_input(key="exam_form_standard_score").disabled
    assert app.multiselect(key="exam_form_standard_types").disabled
    app.selectbox(key="exam_form_task").set_value("命题蓝图").run()
    assert not app.exception
    assert not app.number_input(key="exam_form_score").disabled
    assert not app.multiselect(key="exam_form_types").disabled
    fill_required(app)
    app.number_input(key="exam_form_score").set_value(60)
    app.multiselect(key="exam_form_types").set_value(["计算题"])
    submit(app)
    assert not app.exception
    assert app.session_state.submitted_kind == EXAM_REQUEST_GENERAL
    assert "60" in app.session_state.submitted_question
    assert "计算题" in app.session_state.submitted_question


def test_returning_from_blueprint_keeps_full_exam_fixed_at_standard_values():
    app = form_app().run()
    app.selectbox(key="exam_form_task").set_value("命题蓝图").run()
    fill_required(app)
    app.number_input(key="exam_form_score").set_value(60)
    app.multiselect(key="exam_form_types").set_value(["计算题"])
    submit(app)
    app.selectbox(key="exam_form_task").set_value("生成整套试卷").run()
    assert not app.exception
    assert app.number_input(key="exam_form_standard_score").value == 100
    assert app.multiselect(key="exam_form_standard_types").value == list(STANDARD_TYPES)
    submit(app)
    assert not app.exception
    assert app.session_state.submission_count == 2
    assert app.session_state.submitted_kind == EXAM_REQUEST_FULL_GENERATION
    assert "100" in app.session_state.submitted_question


def test_disabled_form_cannot_submit_a_second_model_job():
    app = form_app(disabled=True).run()
    assert not app.exception
    assert next(button for button in app.button if button.label == "提交命题任务").disabled
    assert "submission_count" not in app.session_state
