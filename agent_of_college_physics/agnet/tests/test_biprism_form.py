"""Exercise biprism input, traceable exports and student state without services."""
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

from biprism_form import DRAFT_KEY, RESULT_KEY, build_report, results_csv


MEASUREMENTS = {
    "fringe_positions": "5.521 5.242 5.015 4.732 4.517 4.295 4.018 3.815 3.590 3.310",
    "slit": 114.0, "eyepiece": 650.5,
    "image_1_left": 2.187, "image_1_right": 4.711,
    "image_2_left": 2.281, "image_2_right": 1.600,
}


def processing_app():
    return AppTest.from_string('''
import streamlit as st
from biprism_form import render_biprism_form
st.session_state.setdefault("user_id", 7)
st.session_state.setdefault("username", "student_a")
mode = st.radio("工作模式", ("物理实验数据处理", "其他模式"), key="test_mode")
if mode == "物理实验数据处理":
    render_biprism_form()
''', default_timeout=10).run()


def enter_measurements(app=None):
    app = app if app is not None else processing_app()
    for name, value in MEASUREMENTS.items():
        widgets = app.text_input if isinstance(value, str) else app.number_input
        widgets(key="biprism_input_" + name).set_value(value)
    return app.run()


def calculate_example(app=None):
    app = enter_measurements(app)
    assert not app.exception
    app.button(key="biprism_calculate").click().run()
    assert not app.exception
    assert not app.error
    return app


def assert_no_result(app):
    assert not app.exception
    assert RESULT_KEY not in app.session_state
    assert not app.get("download_button")
    assert not app.table


def test_form_starts_blank_without_example_presets_and_requires_measurements():
    app = processing_app()
    assert_no_result(app)
    assert app.text_input(key="biprism_input_fringe_positions").value == ""
    assert all(widget.value is None for widget in app.number_input)
    assert {button.label for button in app.button} == {"清空测量数据", "计算波长"}
    app.button(key="biprism_calculate").click().run()
    assert_no_result(app)
    assert app.error


def test_manual_notebook_readings_produce_positive_spacing_and_expected_wavelength():
    app = calculate_example()
    _draft, data, result = app.session_state[RESULT_KEY]
    assert result.wavelength_nm == pytest.approx(586.3910838833488)
    assert result.wavelength_mm == pytest.approx(0.0005863910838833488)
    assert result.fringe_spacing_mm == pytest.approx(0.23996)
    assert result.distance_mm == pytest.approx(536.5)
    assert result.image_separation_1_mm == pytest.approx(2.524)
    assert result.image_separation_2_mm == pytest.approx(0.681)
    assert result.source_separation_mm == pytest.approx(1.3110469099158886)
    assert result.interval_count == 5
    assert result.paired_differences == pytest.approx((1.207, 1.142, 1.2, 1.224, 1.226))
    assert data.image_positions == (2.187, 4.711, 2.281, 1.6)
    assert len(app.get("download_button")) == 2
    assert len(app.table) == 2
    assert len(app.table[0].value) == 7
    assert len(app.table[1].value) == 5
    assert app.metric[0].value == "586.391 nm"


def test_both_exports_include_raw_order_pairings_units_method_and_results():
    app = calculate_example()
    _draft, data, result = app.session_state[RESULT_KEY]
    report = build_report(data, result)
    coordinate_labels = {
        "slit": "狭缝位置 l₁", "eyepiece": "测微目镜位置 l₂",
        "image_1_left": "第一次成像：左像位置 d₁′",
        "image_1_right": "第一次成像：右像位置 d₂′",
        "image_2_left": "第二次成像：左像位置 d₁″",
        "image_2_right": "第二次成像：右像位置 d₂″",
    }
    coordinate_formula = (
        r"l=|l_1-l_2|,\qquad d^{\prime}=|d_1^{\prime}-d_2^{\prime}|,\qquad "
        r"d^{\prime\prime}=|d_1^{\prime\prime}-d_2^{\prime\prime}|"
    )
    for name, label in coordinate_labels.items():
        assert app.number_input(key="biprism_input_" + name).label == f"{label}（mm）"
        assert f"| {label} | {MEASUREMENTS[name]:.12g} | mm |" in report
    assert coordinate_formula in app.latex[1].value
    assert coordinate_formula in report
    assert "| 条纹位置（输入顺序 1） | 5.521 | mm |" in report
    assert "| 条纹位置（输入顺序 10） | 3.31 | mm |" in report
    assert "| 波长 λ（nm） | 586.391083883 | nm |" in report
    assert "配对数 N = 5" in report
    assert "四个像位置不排序、不重新配对" in report

    payload = results_csv(data, result)
    assert payload.startswith(b"\xef\xbb\xbf")
    csv_text = payload.decode("utf-8-sig")
    visible_text = "\n".join(item.value for item in (*app.caption, *app.markdown, *app.latex))
    for content in (visible_text, report, csv_text):
        for removed_text in ("计算依据", "仁爱实验数据处理.ipynb", "FdP", "Notebook", "不确定度", "x_S", "x_E", "a₁", "b₁", "a₂", "b₂"):
            assert removed_text not in content
    rows = list(csv.DictReader(io.StringIO(csv_text)))
    raw = [row for row in rows if row["类别"] == "原始数据"]
    assert len(raw) == 16
    assert tuple(float(row["数值"]) for row in raw[:10]) == data.fringe_positions
    assert tuple(float(row["数值"]) for row in raw[10:]) == (*data.screen_positions, *data.image_positions)
    assert [row["物理量"] for row in raw[10:]] == list(coordinate_labels.values())
    assert all(row["单位"] == "mm" for row in raw)
    assert all(row["类别"] != "来源" for row in rows)
    assert any(row["类别"] == "方法" and "每对跨越 N" in row["说明"] for row in rows)
    formulas = [row["说明"] for row in rows if row["类别"] == "公式"]
    assert len(formulas) == 3
    assert formulas[1] == coordinate_formula
    nm = next(row for row in rows if row["物理量"] == "波长 λ（nm）")
    assert nm["单位"] == "nm"
    assert float(nm["数值"]) == pytest.approx(586.3910838833488)
    pair = next(row for row in rows if row["物理量"] == "第 1 对差值")
    assert float(pair["数值"]) == pytest.approx(1.207)
    assert pair["说明"] == "x_i=3.31; x_(i+N)=4.517; N=5"


@pytest.mark.parametrize("name,value", [
    ("fringe_positions", "-0.5 0.5"),
    ("eyepiece", 700.0),
])
def test_edit_invalidates_result_and_downloads_until_recalculation(name, value):
    app = calculate_example()
    widgets = app.text_input if isinstance(value, str) else app.number_input
    widgets(key="biprism_input_" + name).set_value(value).run()
    assert_no_result(app)
    assert any("重新计算" in item.value for item in app.info)
    app.button(key="biprism_calculate").click().run()
    assert not app.error
    assert RESULT_KEY in app.session_state
    assert len(app.get("download_button")) == 2


@pytest.mark.parametrize("name,value", [
    ("fringe_positions", "1 2 3"),
    ("fringe_positions", "1 nan"),
    ("fringe_positions", "1 1"),
    ("image_1_right", 2.187),
    ("eyepiece", 114.0),
    ("slit", None),
])
def test_bad_or_missing_measurements_show_an_error_without_stale_results(name, value):
    app = calculate_example()
    widgets = app.text_input if isinstance(value, str) else app.number_input
    widgets(key="biprism_input_" + name).set_value(value)
    app.button(key="biprism_calculate").click().run()
    assert_no_result(app)
    assert app.error
    assert app.error[0].value.strip()


def test_two_fringe_readings_and_signed_positions_are_accepted_without_repairing_images():
    app = enter_measurements()
    app.text_input(key="biprism_input_fringe_positions").set_value("[-0.5，+0.5]")
    app.number_input(key="biprism_input_slit").set_value(-114.0)
    app.number_input(key="biprism_input_eyepiece").set_value(422.5)
    app.number_input(key="biprism_input_image_1_left").set_value(-2.187)
    app.number_input(key="biprism_input_image_1_right").set_value(-4.711)
    app.button(key="biprism_calculate").click().run()
    assert not app.exception
    assert not app.error
    _draft, data, result = app.session_state[RESULT_KEY]
    assert result.interval_count == 1
    assert result.fringe_spacing_mm == pytest.approx(1.0)
    assert result.distance_mm == pytest.approx(536.5)
    assert result.image_separation_1_mm == pytest.approx(2.524)
    assert result.image_separation_2_mm == pytest.approx(0.681)
    assert data.image_positions == (-2.187, -4.711, 2.281, 1.6)


@pytest.mark.parametrize("with_result", [False, True])
def test_draft_and_optional_result_survive_hiding_the_work_mode(with_result):
    app = calculate_example() if with_result else enter_measurements()
    app.radio(key="test_mode").set_value("其他模式").run()
    app.run()  # Exercise Streamlit's cleanup of hidden widget keys.
    assert not app.text_input
    app.radio(key="test_mode").set_value("物理实验数据处理").run()
    assert not app.exception
    assert app.text_input(key="biprism_input_fringe_positions").value == MEASUREMENTS["fringe_positions"]
    assert app.number_input(key="biprism_input_slit").value == 114.0
    assert app.session_state[DRAFT_KEY] == MEASUREMENTS
    if with_result:
        assert app.session_state[RESULT_KEY][2].wavelength_nm == pytest.approx(586.3910838833488)
        assert len(app.get("download_button")) == 2
    else:
        assert_no_result(app)


def test_clear_removes_all_readings_and_results():
    app = calculate_example()
    app.button(key="biprism_clear").click().run()
    assert_no_result(app)
    assert app.text_input(key="biprism_input_fringe_positions").value == ""
    assert all(widget.value is None for widget in app.number_input)


@pytest.mark.parametrize("identity,value", [("user_id", 8), ("username", "student_b")])
def test_owner_change_clears_prior_readings_and_downloads(identity, value):
    app = calculate_example()
    app.session_state[identity] = value
    app.run()
    assert_no_result(app)
    assert app.text_input(key="biprism_input_fringe_positions").value == ""
    assert all(widget.value is None for widget in app.number_input)
