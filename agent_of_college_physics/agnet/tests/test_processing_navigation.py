"""Run the data-processing navigation and real forms without app services."""
from __future__ import annotations

from pathlib import Path
import sys

import pytest
from streamlit.testing.v1 import AppTest


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))


INERTIA = "转动惯量测定"
BIPRISM = "双棱镜干涉测波长"
SPECIFIC_HEAT = "固体比热容"
NAVIGATION_KEYS = {
    INERTIA: "processing_experiment_inertia",
    SPECIFIC_HEAT: "processing_experiment_specific_heat",
    BIPRISM: "processing_experiment_biprism",
}


def processing_app(*, run=True):
    app = AppTest.from_string('''
import streamlit as st
from experiment_processing import render_experiment_processing, render_processing_navigation
st.session_state.setdefault("user_id", 7)
st.session_state.setdefault("username", "student_a")
mode = st.radio("工作模式", ("物理实验数据处理", "其他模式"), key="test_mode")
if mode == "物理实验数据处理":
    with st.sidebar:
        render_processing_navigation()
    render_experiment_processing()
else:
    st.info("其他模式")
''', default_timeout=10)
    return app.run() if run else app


def assert_selected(app, selected):
    assert not app.exception
    assert not app.sidebar.radio
    assert app.session_state["_processing_experiment"] == selected
    assert [heading.value for heading in app.title] == ["物理实验数据处理"]
    experiment_headings = {heading.value for heading in app.subheader} & {INERTIA, BIPRISM, SPECIFIC_HEAT}
    assert experiment_headings == {selected}


def select_experiment(app, experiment):
    app.button(key=NAVIGATION_KEYS[experiment]).click().run()


def assert_restored_input(widget, expected):
    """Check the browser update as well as AppTest's server-side state.

    A restored session value alone can pass AppTest while a newly mounted
    browser input remains blank. Streamlit must explicitly send that value.
    """
    expected_value = pytest.approx(expected) if isinstance(expected, float) else expected
    assert widget.value == expected_value
    assert widget.proto.set_value, f"{widget.key} did not send its restored value to the browser"
    assert widget.proto.value == expected_value


def test_sidebar_selection_changes_the_rendered_experiment():
    app = processing_app()
    assert [heading.value for heading in app.sidebar.markdown] == [
        "**力学实验**", "**热学实验**", "**光学实验**",
    ]
    assert [(button.key, button.label) for button in app.sidebar.button] == [
        (NAVIGATION_KEYS[INERTIA], "↻ 转动惯量测定"),
        (NAVIGATION_KEYS[SPECIFIC_HEAT], "♨ 固体比热容"),
        (NAVIGATION_KEYS[BIPRISM], "◇ 双棱镜干涉测波长"),
    ]
    assert all(button.proto.type == "secondary" for button in app.sidebar.button)
    assert_selected(app, INERTIA)
    select_experiment(app, BIPRISM)
    assert_selected(app, BIPRISM)
    assert not any(widget.key.startswith("inertia_input_") for widget in app.text_input)
    select_experiment(app, SPECIFIC_HEAT)
    assert_selected(app, SPECIFIC_HEAT)
    assert app.text_input(key="specific_heat_input_dt_cu").value == ""
    assert app.number_input(key="specific_heat_input_m_cu").value is None
    assert not any(widget.key.startswith(("inertia_input_", "biprism_input_")) for widget in app.text_input)
    select_experiment(app, INERTIA)
    assert_selected(app, INERTIA)
    assert app.text_input(key="inertia_input_t0").value == ""


@pytest.mark.parametrize("experiment", [BIPRISM, SPECIFIC_HEAT])
def test_selected_experiment_survives_hiding_the_entire_processing_mode(experiment):
    app = processing_app()
    select_experiment(app, experiment)
    assert_selected(app, experiment)
    app.radio(key="test_mode").set_value("其他模式").run()
    assert not app.exception
    assert [widget.key for widget in app.radio] == ["test_mode"]
    assert not app.sidebar.button
    assert app.session_state["_processing_experiment"] == experiment
    # A further hidden rerun also exercises Streamlit's widget cleanup.
    app.run()
    app.radio(key="test_mode").set_value("物理实验数据处理").run()
    assert_selected(app, experiment)
    assert [button.key for button in app.sidebar.button] == list(NAVIGATION_KEYS.values())


def test_each_experiment_retains_its_own_draft_across_switching_and_hiding():
    app = processing_app()
    app.text_input(key="inertia_input_t0").set_value("0.501, 0.503")
    app.number_input(key="inertia_input_m").set_value(0.716)
    app.run()
    select_experiment(app, BIPRISM)
    assert_selected(app, BIPRISM)
    assert app.text_input(key="biprism_input_fringe_positions").value == ""
    assert app.number_input(key="biprism_input_slit").value is None
    app.text_input(key="biprism_input_fringe_positions").set_value("5.5, 5.2, 4.9, 4.6")
    app.number_input(key="biprism_input_slit").set_value(-12.5)
    app.run()
    assert app.session_state["_inertia_processing_draft"]["t0"] == "0.501, 0.503"
    assert app.session_state["_biprism_processing_draft"]["fringe_positions"] == "5.5, 5.2, 4.9, 4.6"
    select_experiment(app, SPECIFIC_HEAT)
    assert_selected(app, SPECIFIC_HEAT)
    assert app.text_input(key="specific_heat_input_dt_cu").value == ""
    assert app.number_input(key="specific_heat_input_m_cu").value is None
    app.text_input(key="specific_heat_input_dt_cu").set_value("12.1, 12.3")
    app.number_input(key="specific_heat_input_m_cu").set_value(0.0821)
    app.run()
    assert app.session_state["_specific_heat_processing_draft"]["dt_cu"] == "12.1, 12.3"

    select_experiment(app, INERTIA)
    assert_selected(app, INERTIA)
    assert_restored_input(app.text_input(key="inertia_input_t0"), "0.501, 0.503")
    assert_restored_input(app.number_input(key="inertia_input_m"), 0.716)
    app.text_input(key="inertia_input_t0").set_value("0.504").run()
    select_experiment(app, BIPRISM)
    assert_selected(app, BIPRISM)
    assert_restored_input(app.text_input(key="biprism_input_fringe_positions"), "5.5, 5.2, 4.9, 4.6")
    assert_restored_input(app.number_input(key="biprism_input_slit"), -12.5)
    select_experiment(app, SPECIFIC_HEAT)
    assert_selected(app, SPECIFIC_HEAT)
    assert_restored_input(app.text_input(key="specific_heat_input_dt_cu"), "12.1, 12.3")
    assert_restored_input(app.number_input(key="specific_heat_input_m_cu"), 0.0821)

    app.radio(key="test_mode").set_value("其他模式").run()
    assert not app.exception
    assert not app.text_input
    assert not app.number_input
    app.run()
    app.radio(key="test_mode").set_value("物理实验数据处理").run()
    assert_selected(app, SPECIFIC_HEAT)
    assert_restored_input(app.text_input(key="specific_heat_input_dt_cu"), "12.1, 12.3")
    assert_restored_input(app.number_input(key="specific_heat_input_m_cu"), 0.0821)
    select_experiment(app, BIPRISM)
    assert_selected(app, BIPRISM)
    assert_restored_input(app.text_input(key="biprism_input_fringe_positions"), "5.5, 5.2, 4.9, 4.6")
    assert_restored_input(app.number_input(key="biprism_input_slit"), -12.5)
    select_experiment(app, INERTIA)
    assert_selected(app, INERTIA)
    assert_restored_input(app.text_input(key="inertia_input_t0"), "0.504")
    assert_restored_input(app.number_input(key="inertia_input_m"), 0.716)


@pytest.mark.parametrize("stale_selection", [None, "已移除的实验"])
def test_invalid_saved_experiment_defaults_to_inertia(stale_selection):
    app = processing_app(run=False)
    app.session_state["_processing_experiment"] = stale_selection
    app.session_state["processing_experiment_choice"] = stale_selection
    app.run()
    assert_selected(app, INERTIA)
