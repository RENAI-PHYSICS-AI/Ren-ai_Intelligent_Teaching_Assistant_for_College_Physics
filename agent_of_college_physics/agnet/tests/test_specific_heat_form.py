"""Specific heat form behavior, complete exports, and isolated draft state."""
from __future__ import annotations

import csv
import io
from pathlib import Path
import sys

import pytest
from streamlit.testing.v1 import AppTest

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from specific_heat_form import DRAFT_KEY, RESULT_KEY, build_report, results_csv

MEASUREMENTS = {
    "m_cu": 12.7, "m_fe": 11.1, "m_al": 4.0,
    "dt_cu": "28.35 29.63 27.75 26.55 27.88",
    "dt_fe": "29.43 30.77 27.63 28.95 30.43",
    "dt_al": "22.77 21.54 21.66 22.34 22.16",
}


def processing_app():
    return AppTest.from_string('''
import streamlit as st
from specific_heat_form import render_specific_heat_form
st.session_state.setdefault("user_id", 7)
st.session_state.setdefault("username", "student_a")
mode = st.radio("工作模式", ("物理实验数据处理", "其他模式"), key="test_mode")
if mode == "物理实验数据处理":
    render_specific_heat_form()
''', default_timeout=10).run()


def enter_measurements():
    app = processing_app()
    for name, value in MEASUREMENTS.items():
        widgets = app.text_input if isinstance(value, str) else app.number_input
        widgets(key="specific_heat_input_" + name).set_value(value)
    return app.run()


def calculate_example():
    app = enter_measurements()
    app.button(key="specific_heat_calculate").click().run()
    assert not app.exception
    assert not app.error
    return app


def assert_no_result(app):
    assert not app.exception
    assert RESULT_KEY not in app.session_state
    assert not app.get("download_button")
    assert not app.metric


def test_blank_form_has_no_sample_filler_and_requires_input():
    app = processing_app()
    assert_no_result(app)
    assert all(widget.value == "" for widget in app.text_input)
    assert all(widget.value is None for widget in app.number_input)
    assert {button.label for button in app.button} == {"清空测量数据", "计算比热容"}
    app.button(key="specific_heat_calculate").click().run()
    assert_no_result(app)
    assert app.error


def test_sample_data_produces_means_and_both_specific_heats():
    app = calculate_example()
    _draft, data, result = app.session_state[RESULT_KEY]
    assert (result.mean_dt_cu, result.mean_dt_fe, result.mean_dt_al) == pytest.approx((28.032, 29.442, 22.094))
    assert result.c_fe == pytest.approx(472.26582168641244)
    assert result.c_al == pytest.approx(983.4596479023973)
    assert len(data.dt_cu) == 5
    assert app.metric[0].value == "472.266"
    assert app.metric[1].value == "983.46"
    assert all("J/(kg·℃)" in metric.label for metric in app.metric)
    assert len(app.get("download_button")) == 2
    assert len(app.table[0].value) == 3


def test_complete_exports_include_measurements_reference_means_formulas_and_results():
    app = calculate_example()
    _draft, data, result = app.session_state[RESULT_KEY]
    report = build_report(data, result)
    assert "| 铜样品质量 m_Cu | 12.7 | g |" in report
    assert "| 铝时间间隔 Δt_Al（第 5 次） | 22.16 | s |" in report
    assert "| 铁比热容 | 472.265821686 | J/(kg·℃) |" in report
    assert "| 铜 | 12.7 | 5 | 28.032 |" in report
    assert "(12.7 × 29.442 × 393) / (11.1 × 28.032)" in report
    payload = results_csv(data, result)
    assert payload.startswith(b"\xef\xbb\xbf")
    csv_text = payload.decode("utf-8-sig")
    rows = list(csv.DictReader(io.StringIO(csv_text)))
    raw = [row for row in rows if row["类别"] == "原始数据"]
    assert len(raw) == 18
    assert tuple(float(row["数值"]) for row in raw[:6]) == (data.m_cu, *data.dt_cu)
    assert {row["单位"] for row in raw} == {"g", "s"}
    assert len([row for row in rows if row["类别"] == "公式"]) == 4
    assert len([row for row in rows if row["类别"] == "平均时间"]) == 3
    reference = next(row for row in rows if row["类别"] == "参考值")
    assert float(reference["数值"]) == 393
    iron = next(row for row in rows if row["物理量"] == "铁比热容")
    assert float(iron["数值"]) == pytest.approx(472.26582168641244)
    visible = "\n".join(item.value for item in (*app.caption, *app.markdown, *app.latex))
    for content in (visible, report, csv_text):
        assert "Notebook" not in content
        assert "来源" not in content
        assert "不确定度" not in content


@pytest.mark.parametrize("name,value", [("m_fe", 12.0), ("dt_al", "22 24")])
def test_edits_invalidate_outputs_until_recalculation(name, value):
    app = calculate_example()
    widgets = app.text_input if isinstance(value, str) else app.number_input
    widgets(key="specific_heat_input_" + name).set_value(value).run()
    assert_no_result(app)
    assert any("重新计算" in item.value for item in app.info)
    app.button(key="specific_heat_calculate").click().run()
    assert not app.error
    assert RESULT_KEY in app.session_state


@pytest.mark.parametrize("name,value", [("m_fe", 0.0), ("m_cu", None), ("dt_cu", ""),
                                        ("dt_fe", "29 nan"), ("dt_al", "0 22")])
def test_bad_or_missing_readings_show_error_without_old_results(name, value):
    app = calculate_example()
    widgets = app.text_input if isinstance(value, str) else app.number_input
    widgets(key="specific_heat_input_" + name).set_value(value)
    app.button(key="specific_heat_calculate").click().run()
    assert_no_result(app)
    assert app.error


def test_single_reading_and_multiple_separators_are_supported():
    app = enter_measurements()
    app.text_input(key="specific_heat_input_dt_cu").set_value("[28，30；26]")
    app.text_input(key="specific_heat_input_dt_fe").set_value("29")
    app.text_input(key="specific_heat_input_dt_al").set_value("22; 23,24")
    app.button(key="specific_heat_calculate").click().run()
    assert not app.exception
    assert not app.error
    _draft, data, result = app.session_state[RESULT_KEY]
    assert data.dt_cu == (28.0, 30.0, 26.0)
    assert data.dt_fe == (29.0,)
    assert result.mean_dt_al == 23.0


@pytest.mark.parametrize("with_result", [False, True])
def test_draft_and_results_survive_mode_cleanup(with_result):
    app = calculate_example() if with_result else enter_measurements()
    app.radio(key="test_mode").set_value("其他模式").run()
    app.run()
    assert not app.text_input
    app.radio(key="test_mode").set_value("物理实验数据处理").run()
    assert not app.exception
    for name, value in MEASUREMENTS.items():
        widgets = app.text_input if isinstance(value, str) else app.number_input
        assert widgets(key="specific_heat_input_" + name).value == value
    assert app.session_state[DRAFT_KEY] == MEASUREMENTS
    if with_result:
        assert app.session_state[RESULT_KEY][2].c_fe == pytest.approx(472.26582168641244)
        assert len(app.get("download_button")) == 2
    else:
        assert_no_result(app)


def test_clear_removes_all_measurements_and_outputs():
    app = calculate_example()
    app.button(key="specific_heat_clear").click().run()
    assert_no_result(app)
    assert all(widget.value == "" for widget in app.text_input)
    assert all(widget.value is None for widget in app.number_input)


@pytest.mark.parametrize("identity,value", [("user_id", 8), ("username", "student_b")])
def test_owner_change_clears_measurements_and_outputs(identity, value):
    app = calculate_example()
    app.session_state[identity] = value
    app.run()
    assert_no_result(app)
    assert all(widget.value == "" for widget in app.text_input)
    assert all(widget.value is None for widget in app.number_input)
