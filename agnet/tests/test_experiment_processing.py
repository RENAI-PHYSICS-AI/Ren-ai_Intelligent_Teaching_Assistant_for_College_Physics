"""Exercise the experiment workbench without importing the main app or its services."""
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

from experiment_processing import (
    DEFAULT_FIXTURE,
    RESULT_KEY,
    build_report,
    results_csv,
)


EXAMPLE = {
    "t0": "0.5041", "t1": "0.8617", "d": "9.886", "m": 0.716,
    "t2": "1.073", "d1": "9.829", "d2": "9.373", "m1": 0.7042,
    "t3": "0.9357", "d3": "12.256", "m2": 0.9465,
    "sphere_fixture_inertia": DEFAULT_FIXTURE,
}


def processing_app():
    return AppTest.from_string('''
import streamlit as st
from experiment_processing import render_experiment_processing
st.session_state.setdefault("user_id", 7)
st.session_state.setdefault("username", "student_a")
mode = st.radio("工作模式", ("物理实验数据处理", "其他模式"), key="test_mode")
if mode == "物理实验数据处理":
    render_experiment_processing()
''', default_timeout=10).run()


def enter_measurements(app=None):
    app = app if app is not None else processing_app()
    for name, value in EXAMPLE.items():
        widgets = app.text_input if isinstance(value, str) else app.number_input
        widgets(key="inertia_input_" + name).set_value(value)
    return app.run()


def calculate_example(app=None):
    app = enter_measurements(app)
    assert not app.exception
    assert RESULT_KEY not in app.session_state
    app.button(key="inertia_calculate").click().run()
    assert not app.exception
    assert not app.error
    return app


def assert_no_result(app):
    assert not app.exception
    assert RESULT_KEY not in app.session_state
    assert not app.get("download_button")
    assert not app.table


def test_blank_workbench_requires_actual_measurements_before_calculating():
    app = processing_app()
    assert_no_result(app)
    assert all(widget.value == "" for widget in app.text_input)
    assert app.number_input(key="inertia_input_m").value is None
    app.button(key="inertia_calculate").click().run()
    assert_no_result(app)
    assert app.error


def test_notebook_example_calculates_si_results_and_exports_correct_units():
    app = calculate_example()
    _draft, data, result = app.session_state[RESULT_KEY]
    # Regression values calculated independently using the standard radius formulas.
    expected = {
        "i1_theory": 0.0008747103142,
        "i0": 0.00045510648494110045,
        "k": 0.07070324811237781,
        "i2_measured": 0.0016068479926109836,
        "i2_theory": 0.001623730011925,
        "eta1": 0.01050629517642457,
        "i3_measured": 0.001550124658378952,
        "i3_theory": 0.0014217332582400002,
        "eta2": 0.08282650007852754,
    }
    for field, value in expected.items():
        assert getattr(result, field) == pytest.approx(value, rel=1e-10)
    assert data.d == pytest.approx((0.09886,))
    assert data.d3 == pytest.approx((0.12256,))
    assert result.means["d"] == pytest.approx(0.09886)
    assert len(app.get("download_button")) == 2
    assert len(app.table) == 2

    # Export values remain numeric, retain units, and convert deviations to percent.
    encoded_csv = results_csv(result)
    assert encoded_csv.startswith(b"\xef\xbb\xbf")
    exported = {
        row["物理量"]: row
        for row in csv.DictReader(io.StringIO(encoded_csv.decode("utf-8-sig")))
    }
    ball = exported["球体理论转动惯量 I₃′"]
    assert float(ball["数值"]) == pytest.approx(expected["i3_theory"])
    assert ball["单位"] == "kg·m²"
    eta = exported["球体相对偏差 η₂（以实测值为分母）"]
    assert float(eta["数值"]) == pytest.approx(8.282650007852754)
    assert eta["单位"] == "%"
    assert exported["扭转常量 k"]["单位"] == "N·m/rad"

    report = build_report(data, result)
    assert "| 圆盘直径 D | 9.886 | 9.886 | cm |" in report
    assert "| 球体理论转动惯量 I₃′ | 0.001421733258 | kg·m² |" in report
    assert "以实测转动惯量为分母" in report
    assert "夹具转动惯量" in report


def test_repeated_measurements_are_averaged_and_diameters_converted_from_cm():
    app = enter_measurements()
    app.text_input(key="inertia_input_t0").set_value("0.4, 0.5; 0.6")
    app.text_input(key="inertia_input_d").set_value("9.8 10.0")
    app.button(key="inertia_calculate").click().run()
    assert not app.exception
    assert not app.error
    _draft, data, result = app.session_state[RESULT_KEY]
    assert data.t0 == pytest.approx((0.4, 0.5, 0.6))
    assert data.d == pytest.approx((0.098, 0.1))
    assert result.means["t0"] == pytest.approx(0.5)
    assert result.means["d"] == pytest.approx(0.099)
    assert result.i1_theory == pytest.approx(0.0008771895)
    assert "| 圆盘直径 D | 9.8, 10 | 9.9 | cm |" in build_report(data, result)


def test_editing_measurements_removes_stale_downloads_until_recalculation():
    app = calculate_example()
    previous = app.session_state[RESULT_KEY][2].i3_theory
    app.text_input(key="inertia_input_d3").set_value("13").run()
    assert_no_result(app)
    assert any("重新计算" in message.value for message in app.info)
    app.button(key="inertia_calculate").click().run()
    assert not app.exception
    assert not app.error
    assert app.session_state[RESULT_KEY][2].i3_theory > previous
    assert len(app.get("download_button")) == 2


@pytest.mark.parametrize("key,value", [
    ("inertia_input_t0", "not a measurement"),
    ("inertia_input_d", "nan"),
    ("inertia_input_t1", "0.4"),
])
def test_invalid_measurements_show_actionable_errors_without_results(key, value):
    app = calculate_example()
    app.text_input(key=key).set_value(value)
    app.button(key="inertia_calculate").click().run()
    assert_no_result(app)
    assert app.error
    assert app.error[0].value.strip()


@pytest.mark.parametrize("with_result", [False, True])
def test_draft_and_result_survive_switching_to_another_work_mode(with_result):
    app = enter_measurements()
    app.text_input(key="inertia_input_d3").set_value("12.3 12.5").run()
    if with_result:
        app.button(key="inertia_calculate").click().run()
        expected_ball = app.session_state[RESULT_KEY][2].i3_theory
    app.radio(key="test_mode").set_value("其他模式").run()
    assert not app.exception
    assert not app.text_input
    # A second run ensures the old widgets have undergone Streamlit cleanup.
    app.run()
    app.radio(key="test_mode").set_value("物理实验数据处理").run()
    assert not app.exception
    assert app.text_input(key="inertia_input_d3").value == "12.3 12.5"
    assert app.number_input(key="inertia_input_m").value == EXAMPLE["m"]
    if with_result:
        assert app.session_state[RESULT_KEY][2].i3_theory == expected_ball
        assert len(app.get("download_button")) == 2
    else:
        assert_no_result(app)


def test_clear_removes_measurements_and_results_and_restores_default_fixture():
    app = calculate_example()
    app.number_input(key="inertia_input_sphere_fixture_inertia").set_value(0.0001).run()
    app.button(key="inertia_clear").click().run()
    assert_no_result(app)
    assert all(widget.value == "" for widget in app.text_input)
    for mass in ("m", "m1", "m2"):
        assert app.number_input(key="inertia_input_" + mass).value is None
    assert app.number_input(key="inertia_input_sphere_fixture_inertia").value == DEFAULT_FIXTURE


def test_user_change_clears_previous_students_measurements_and_downloads():
    app = calculate_example()
    app.session_state["user_id"] = 8
    app.run()
    assert_no_result(app)
    assert all(widget.value == "" for widget in app.text_input)
    assert app.number_input(key="inertia_input_m").value is None
    assert app.number_input(key="inertia_input_sphere_fixture_inertia").value == DEFAULT_FIXTURE
