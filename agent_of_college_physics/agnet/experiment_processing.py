"""Streamlit workbench for measured physics experiment data."""
from __future__ import annotations

import csv
import io

import streamlit as st

from biprism_form import render_biprism_form
from inertia_processing import InertiaMeasurements, calculate_inertia, parse_measurements
from specific_heat_form import render_specific_heat_form


PREFIX = "inertia_input_"
DRAFT_KEY = "_inertia_processing_draft"
RESULT_KEY = "_inertia_processing_result"
DEFAULT_FIXTURE = 0.179e-4
PROCESSING_EXPERIMENTS = ("转动惯量测定", "双棱镜干涉测波长", "固体比热容")
MEASUREMENTS = {
    "t0": ("空载周期 T₀", "s", 1.0),
    "t1": ("圆盘周期 T₁", "s", 1.0),
    "d": ("圆盘直径 D", "cm", 0.01),
    "t2": ("圆环周期 T₂", "s", 1.0),
    "d1": ("圆环外径 D₁", "cm", 0.01),
    "d2": ("圆环内径 D₂", "cm", 0.01),
    "t3": ("球体周期 T₃", "s", 1.0),
    "d3": ("球体直径 D₃", "cm", 0.01),
}
MASSES = {"m": "圆盘质量 m", "m1": "圆环质量 m₁", "m2": "球体质量 m₂"}
FORMULAS = (
    r"I_1^{\prime}=\frac{m\bar D^2}{8},\qquad "
    r"I_0=\frac{I_1^{\prime}\bar T_0^2}{\bar T_1^2-\bar T_0^2},\qquad "
    r"k=\frac{4\pi^2 I_1^{\prime}}{\bar T_1^2-\bar T_0^2}",
    r"I_2=\frac{k\bar T_2^2}{4\pi^2}-I_0,\qquad "
    r"I_2^{\prime}=\frac{m_1(\bar D_1^2+\bar D_2^2)}{8}",
    r"I_3=\frac{k\bar T_3^2}{4\pi^2}-I_{\mathrm{fixture}},\qquad "
    r"I_3^{\prime}=\frac{m_2\bar D_3^2}{10}",
    r"\eta_1=\frac{|I_2-I_2^{\prime}|}{I_2}\times100\%,\qquad "
    r"\eta_2=\frac{|I_3-I_3^{\prime}|}{I_3}\times100\%",
)


def empty_draft() -> dict:
    return {**dict.fromkeys(MEASUREMENTS, ""), **dict.fromkeys(MASSES, None),
            "sphere_fixture_inertia": DEFAULT_FIXTURE}


def measurements_from_draft(draft: dict) -> InertiaMeasurements:
    values = {}
    for name, (label, _unit, scale) in MEASUREMENTS.items():
        values[name] = tuple(value * scale for value in parse_measurements(draft[name], label))
    for name, label in MASSES.items():
        if draft[name] is None:
            raise ValueError(f"请填写{label}（kg）。")
        values[name] = draft[name]
    if draft["sphere_fixture_inertia"] is None:
        raise ValueError("请填写球体夹具转动惯量（kg·m²）。")
    values["sphere_fixture_inertia"] = draft["sphere_fixture_inertia"]
    return InertiaMeasurements(**values)


def result_rows(result) -> list[dict]:
    return [
        {"物理量": label, "数值": value, "单位": unit}
        for label, value, unit in (
            ("圆盘理论转动惯量 I₁′", result.i1_theory, "kg·m²"),
            ("空载转动惯量 I₀", result.i0, "kg·m²"),
            ("扭转常量 k", result.k, "N·m/rad"),
            ("圆环实测转动惯量 I₂", result.i2_measured, "kg·m²"),
            ("圆环理论转动惯量 I₂′", result.i2_theory, "kg·m²"),
            ("圆环相对偏差 η₁（以实测值为分母）", result.eta1 * 100, "%"),
            ("球体实测转动惯量 I₃", result.i3_measured, "kg·m²"),
            ("球体理论转动惯量 I₃′", result.i3_theory, "kg·m²"),
            ("球体相对偏差 η₂（以实测值为分母）", result.eta2 * 100, "%"),
        )
    ]


def build_report(data: InertiaMeasurements, result) -> str:
    lines = [
        "# 转动惯量测定 · 数据处理记录", "",
        "计算依据：仁爱实验数据处理.ipynb 中的 RI 函数。",
        "各组重复测量先取算术平均值，再代入公式；周期为单次振动周期。", "",
        "## 原始数据与均值", "",
        "| 物理量 | 原始测量值 | 算术平均值 | 单位 |",
        "| --- | --- | --- | --- |",
    ]
    for name, (label, unit, scale) in MEASUREMENTS.items():
        raw = ", ".join(f"{value / scale:.10g}" for value in getattr(data, name))
        lines.append(f"| {label} | {raw} | {result.means[name] / scale:.10g} | {unit} |")
    for name, label in MASSES.items():
        lines.append(f"| {label} | {getattr(data, name):.10g} | — | kg |")
    lines.extend([
        f"| 球体夹具转动惯量 | {data.sphere_fixture_inertia:.10g} | — | kg·m² |",
        "", "直径由 cm 换算为 m 后计算。", "", "## 计算结果", "",
        "| 物理量 | 数值 | 单位 |", "| --- | --- | --- |",
    ])
    for row in result_rows(result):
        lines.append(f"| {row['物理量']} | {row['数值']:.10g} | {row['单位']} |")
    lines.extend(["", "## 公式与计算约定", ""])
    for formula in FORMULAS:
        lines.extend(["$$", formula, "$$", ""])
    lines.extend([
        "相对偏差沿用原 Notebook 的定义，以实测转动惯量为分母。",
        "球体计算扣除单独的球体夹具转动惯量；默认值为 0.179×10⁻⁴ kg·m²，应按实际仪器核对。",
        "本记录不包含不确定度评定；原 RI 函数未提供该部分计算。", "",
    ])
    return "\n".join(lines)


def results_csv(result) -> bytes:
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=["物理量", "数值", "单位"])
    writer.writeheader()
    writer.writerows(result_rows(result))
    return buffer.getvalue().encode("utf-8-sig")


def _replace_draft(values: dict) -> None:
    st.session_state[DRAFT_KEY] = dict(values)
    for name, value in values.items():
        st.session_state[PREFIX + name] = value
    st.session_state.pop(RESULT_KEY, None)


def _measurement_input(name: str) -> None:
    label, unit, _scale = MEASUREMENTS[name]
    st.text_input(
        f"{label}（{unit}）", key=PREFIX + name, max_chars=4000,
        placeholder="填写一个或多个测量值",
        help="重复测量值用空格、逗号或分号分隔，程序自动取算术平均值。",
    )


def _mass_input(name: str) -> None:
    st.number_input(
        f"{MASSES[name]}（kg）", min_value=0.0, value=None, step=0.0001,
        format="%.4f", key=PREFIX + name, placeholder="填写质量",
    )


def _select_processing_experiment(experiment: str) -> None:
    st.session_state._processing_experiment = experiment


def render_processing_navigation() -> None:
    # Keep selection outside widget state so hiding the sidebar preserves it.
    selected = st.session_state.get(
        "_processing_experiment",
        st.session_state.get("processing_experiment_choice", PROCESSING_EXPERIMENTS[0]),
    )
    if selected not in PROCESSING_EXPERIMENTS:
        selected = PROCESSING_EXPERIMENTS[0]
    st.session_state._processing_experiment = selected
    for category, experiment, label, key in (
        ("力学实验", "转动惯量测定", "↻ 转动惯量测定", "processing_experiment_inertia"),
        ("热学实验", "固体比热容", "♨ 固体比热容", "processing_experiment_specific_heat"),
        ("光学实验", "双棱镜干涉测波长", "◇ 双棱镜干涉测波长", "processing_experiment_biprism"),
    ):
        st.markdown(f"**{category}**")
        st.button(
            label, key=key, use_container_width=True,
            on_click=_select_processing_experiment, args=(experiment,),
        )


def render_experiment_processing() -> None:
    # The app's theme switch is independent of Streamlit's native widget theme.
    # Follow its CSS variables so labels, tables and downloads stay legible.
    st.markdown("""
<style>
.st-key-experiment_processing_workbench [data-testid="stWidgetLabel"] p,
.st-key-experiment_processing_workbench [data-testid="stTable"] th,
.st-key-experiment_processing_workbench [data-testid="stTable"] td,
.st-key-experiment_processing_workbench [data-testid="stMetricValue"],
.st-key-experiment_processing_workbench [data-testid="stMetricLabel"] p,
.st-key-experiment_processing_workbench [data-testid="stAlert"] p {
  color:var(--mode-title,#17324d)!important;
}
.st-key-experiment_processing_workbench [data-testid="stTextInputRootElement"],
.st-key-experiment_processing_workbench [data-testid="stNumberInputContainer"],
.st-key-experiment_processing_workbench [data-testid="stDownloadButton"] button {
  background:var(--mode-hover,rgba(128,145,163,.08))!important;
  border:1px solid rgba(128,145,163,.3)!important;
}
.st-key-experiment_processing_workbench input,
.st-key-experiment_processing_workbench [data-testid="stDownloadButton"] button p,
.st-key-experiment_processing_workbench [data-testid="stNumberInput"] button {
  color:var(--mode-title,#17324d)!important;
  background:transparent!important;
}
.st-key-experiment_processing_workbench input::placeholder {
  color:var(--mode-muted,#718296)!important;
}
.st-key-experiment_processing_workbench [data-testid="stTooltipIcon"] button,
.st-key-experiment_processing_workbench [data-testid="stNumberInput"] button svg {
  color:var(--mode-muted,#718296)!important;
}
.st-key-experiment_processing_workbench [data-testid="stExpander"] summary {
  background:var(--mode-hover,rgba(128,145,163,.08))!important;
  color:var(--mode-title,#17324d)!important;
}
.st-key-experiment_processing_workbench [data-testid="stExpander"] summary p {
  color:var(--mode-title,#17324d)!important;
}
</style>
""", unsafe_allow_html=True)
    with st.container(key="experiment_processing_workbench"):
        st.title("物理实验数据处理")
        if st.session_state.get("_processing_experiment") == "双棱镜干涉测波长":
            render_biprism_form()
        elif st.session_state.get("_processing_experiment") == "固体比热容":
            render_specific_heat_form()
        else:
            _render_inertia_workbench()


def _render_inertia_workbench() -> None:
    st.subheader("转动惯量测定")
    st.write("录入扭摆实验数据，计算扭转常量、圆环与球体的转动惯量及相对偏差。")
    st.caption("周期单位 s，直径单位 cm，质量单位 kg。支持重复测量值，以空格、逗号或分号分隔。")

    # Non-widget state survives Streamlit's widget cleanup when switching modes.
    owner = (st.session_state.get("user_id"), st.session_state.get("username"))
    if st.session_state.get("_inertia_processing_owner") != owner:
        _replace_draft(empty_draft())
        st.session_state["_inertia_processing_owner"] = owner
    draft = st.session_state.get(DRAFT_KEY, empty_draft())
    for name, value in draft.items():
        # Explicit assignment rehydrates remounted browser widgets, including
        # keys that Streamlit still retains in its previous-run widget state.
        key = PREFIX + name
        st.session_state[key] = st.session_state.get(key, value)

    st.button("清空测量数据", key="inertia_clear", on_click=_replace_draft,
              args=(empty_draft(),), use_container_width=True)

    left, right = st.columns(2)
    with left:
        with st.container(border=True):
            st.markdown("#### 1. 空载与圆盘标定")
            _measurement_input("t0")
            _measurement_input("t1")
            _measurement_input("d")
            _mass_input("m")
    with right:
        with st.container(border=True):
            st.markdown("#### 2. 圆环测量")
            _measurement_input("t2")
            _measurement_input("d1")
            _measurement_input("d2")
            _mass_input("m1")
    left, right = st.columns(2)
    with left:
        with st.container(border=True):
            st.markdown("#### 3. 球体测量")
            _measurement_input("t3")
            _measurement_input("d3")
            _mass_input("m2")
    with right:
        with st.container(border=True):
            st.markdown("#### 4. 仪器参数")
            st.number_input(
                "球体夹具转动惯量（kg·m²）", min_value=0.0, value=None,
                step=0.0000001, format="%.7f", key=PREFIX + "sphere_fixture_inertia",
            )
            st.caption("默认 0.179×10⁻⁴ kg·m²，沿用原 Notebook。请按本实验仪器核对或修改。")
            st.caption("T₀～T₃ 均填写单次振动周期；若记录的是 n 次振动总时长，请先除以 n。")

    draft = {name: st.session_state[PREFIX + name] for name in empty_draft()}
    st.session_state[DRAFT_KEY] = dict(draft)
    previous = st.session_state.get(RESULT_KEY)
    if previous and previous[0] != draft:
        st.session_state.pop(RESULT_KEY, None)
        st.info("测量数据已修改，请重新计算。")
    if st.button("计算转动惯量", key="inertia_calculate", type="primary", use_container_width=True):
        st.session_state.pop(RESULT_KEY, None)
        try:
            data = measurements_from_draft(draft)
            result = calculate_inertia(data)
        except ValueError as exc:
            st.error(str(exc))
        else:
            st.session_state[RESULT_KEY] = (dict(draft), data, result)

    saved = st.session_state.get(RESULT_KEY)
    if saved:
        _draft, data, result = saved
        st.subheader("计算结果")
        st.table([
            {**row, "数值": f"{row['数值']:.6g}"}
            for row in result_rows(result)
        ])
        st.caption("η₁、η₂ 以实测转动惯量为分母，与原 Notebook 一致。")
        with st.expander("查看测量均值"):
            st.table([
                {"物理量": label, "测量次数": len(getattr(data, name)),
                 "均值": f"{result.means[name] / scale:.8g}", "单位": unit}
                for name, (label, unit, scale) in MEASUREMENTS.items()
            ])
        report_col, csv_col = st.columns(2)
        report_col.download_button(
            "下载完整处理记录（Markdown）", build_report(data, result).encode("utf-8"),
            file_name="转动惯量测定_数据处理记录.md", mime="text/markdown; charset=utf-8",
            on_click="ignore", use_container_width=True,
        )
        csv_col.download_button(
            "下载计算结果（CSV）", results_csv(result), file_name="转动惯量测定_计算结果.csv",
            mime="text/csv; charset=utf-8", on_click="ignore", use_container_width=True,
        )

    with st.expander("计算公式与说明"):
        st.write("各组测量先取算术平均值，直径换算为 m 后代入以下公式。")
        for formula in FORMULAS:
            st.latex(formula)
        st.caption("球体单独扣除夹具转动惯量。相对偏差以实测值为分母；本页暂不评定不确定度。")
