"""Streamlit measurements and complete records for solid specific heat."""
from __future__ import annotations

import csv
import io

import streamlit as st

from specific_heat_processing import (
    COPPER_SPECIFIC_HEAT,
    SpecificHeatMeasurements,
    calculate_specific_heat,
    parse_time_intervals,
)


PREFIX = "specific_heat_input_"
DRAFT_KEY = "_specific_heat_processing_draft"
RESULT_KEY = "_specific_heat_processing_result"
OWNER_KEY = "_specific_heat_processing_owner"
MATERIALS = (("cu", "铜", "Cu"), ("fe", "铁", "Fe"), ("al", "铝", "Al"))
UNIT = "J/(kg·℃)"
METHOD = (
    "在相同测量条件下，记录铜、铁、铝样品经过同一温度区间的时间间隔。"
    "分别对各样品的重复时间读数取算术平均，以铜的比热容为参考，计算铁和铝的比热容。"
    "质量统一使用 g，时间统一使用 s；公式中的质量比无需另作单位换算。"
)
FORMULAS = (
    r"\overline{\Delta t}_{\mathrm{X}}=\frac{1}{n_{\mathrm{X}}}\sum_{i=1}^{n_{\mathrm{X}}}\Delta t_{\mathrm{X},i},\qquad \mathrm{X}\in\{\mathrm{Cu},\mathrm{Fe},\mathrm{Al}\}",
    r"c_{\mathrm{Cu}}=393\ \mathrm{J/(kg\cdot{}^{\circ}C)}",
    r"c_{\mathrm{Fe}}=\frac{m_{\mathrm{Cu}}\,\overline{\Delta t}_{\mathrm{Fe}}}{m_{\mathrm{Fe}}\,\overline{\Delta t}_{\mathrm{Cu}}}\,c_{\mathrm{Cu}}",
    r"c_{\mathrm{Al}}=\frac{m_{\mathrm{Cu}}\,\overline{\Delta t}_{\mathrm{Al}}}{m_{\mathrm{Al}}\,\overline{\Delta t}_{\mathrm{Cu}}}\,c_{\mathrm{Cu}}",
)


def empty_draft() -> dict:
    return {name: value for symbol, _label, _display in MATERIALS
            for name, value in (("m_" + symbol, None), ("dt_" + symbol, ""))}


def measurements_from_draft(draft: dict) -> SpecificHeatMeasurements:
    values = {}
    for symbol, label, _display in MATERIALS:
        mass = draft["m_" + symbol]
        if mass is None:
            raise ValueError(f"请填写{label}样品质量（g）。")
        values["m_" + symbol] = mass
        values["dt_" + symbol] = parse_time_intervals(draft["dt_" + symbol], f"{label}时间间隔")
    return SpecificHeatMeasurements(**values)


def measurement_rows(data: SpecificHeatMeasurements, result) -> list[dict]:
    return [
        {"样品": label, "质量（g）": getattr(data, "m_" + symbol),
         "时间读数个数": len(getattr(data, "dt_" + symbol)),
         "平均时间间隔（s）": getattr(result, "mean_dt_" + symbol)}
        for symbol, label, _display in MATERIALS
    ]


def result_rows(result) -> list[dict]:
    return [{"物理量": label, "数值": value, "单位": UNIT}
            for label, value in (("铜比热容（参考值）", COPPER_SPECIFIC_HEAT),
                                 ("铁比热容", result.c_fe), ("铝比热容", result.c_al))]


def _raw_rows(data: SpecificHeatMeasurements) -> list[dict]:
    rows = []
    for symbol, label, display in MATERIALS:
        rows.append({"物理量": f"{label}样品质量 m_{display}",
                     "数值": getattr(data, "m_" + symbol), "单位": "g"})
        rows.extend({"物理量": f"{label}时间间隔 Δt_{display}（第 {index} 次）", "数值": value, "单位": "s"}
                    for index, value in enumerate(getattr(data, "dt_" + symbol), 1))
    return rows


def calculation_lines(data: SpecificHeatMeasurements, result) -> list[str]:
    return [
        f"铁：c_Fe = ({data.m_cu:.12g} × {result.mean_dt_fe:.12g} × {COPPER_SPECIFIC_HEAT:g}) / "
        f"({data.m_fe:.12g} × {result.mean_dt_cu:.12g}) = {result.c_fe:.12g} {UNIT}",
        f"铝：c_Al = ({data.m_cu:.12g} × {result.mean_dt_al:.12g} × {COPPER_SPECIFIC_HEAT:g}) / "
        f"({data.m_al:.12g} × {result.mean_dt_cu:.12g}) = {result.c_al:.12g} {UNIT}",
    ]


def build_report(data: SpecificHeatMeasurements, result) -> str:
    lines = ["# 固体比热容 · 数据处理记录", "", "## 原始测量数据", "",
             "| 物理量 | 原始读数 | 单位 |", "| --- | --- | --- |"]
    for row in _raw_rows(data):
        lines.append(f"| {row['物理量']} | {row['数值']:.12g} | {row['单位']} |")
    lines.extend(["", "## 平均时间间隔", "", "| 样品 | 质量（g） | 时间读数个数 | 平均时间间隔（s） |",
                  "| --- | --- | --- | --- |"])
    for row in measurement_rows(data, result):
        lines.append(f"| {row['样品']} | {row['质量（g）']:.12g} | {row['时间读数个数']} | {row['平均时间间隔（s）']:.12g} |")
    lines.extend(["", "## 计算结果", "", "| 物理量 | 数值 | 单位 |", "| --- | --- | --- |"])
    for row in result_rows(result):
        lines.append(f"| {row['物理量']} | {row['数值']:.12g} | {row['单位']} |")
    lines.extend(["", "## 计算过程", "", *calculation_lines(data, result), "", "## 计算公式与说明", "", METHOD, ""])
    for formula in FORMULAS:
        lines.extend(["$$", formula, "$$", ""])
    return "\n".join(lines)


def results_csv(data: SpecificHeatMeasurements, result) -> bytes:
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(["类别", "物理量", "数值", "单位", "说明"])
    writer.writerow(["方法", "时间比较法", "", "", METHOD])
    for row in _raw_rows(data):
        writer.writerow(["原始数据", row["物理量"], row["数值"], row["单位"], ""])
    for row in measurement_rows(data, result):
        writer.writerow(["平均时间", f"{row['样品']}平均时间间隔", row["平均时间间隔（s）"], "s",
                         f"读数个数：{row['时间读数个数']}"])
    for row in result_rows(result):
        category = "参考值" if "参考值" in row["物理量"] else "计算结果"
        writer.writerow([category, row["物理量"], row["数值"], row["单位"], ""])
    for line in calculation_lines(data, result):
        writer.writerow(["计算过程", "数值代入", "", "", line])
    for formula in FORMULAS:
        writer.writerow(["公式", "计算公式", "", "", formula])
    return buffer.getvalue().encode("utf-8-sig")


def _replace_draft(values: dict) -> None:
    st.session_state[DRAFT_KEY] = dict(values)
    for name, value in values.items():
        st.session_state[PREFIX + name] = value
    st.session_state.pop(RESULT_KEY, None)


def render_specific_heat_form() -> None:
    st.subheader("固体比热容")
    st.write("录入铜、铁、铝样品的质量与时间间隔，以铜为参考计算铁和铝的比热容。")
    st.caption(f"铜的比热容参考值：{COPPER_SPECIFIC_HEAT:g} {UNIT}。各样品时间须对应相同测量条件和同一温度区间。")

    owner = (st.session_state.get("user_id"), st.session_state.get("username"))
    if st.session_state.get(OWNER_KEY) != owner:
        _replace_draft(empty_draft())
        st.session_state[OWNER_KEY] = owner
    for name, value in st.session_state.get(DRAFT_KEY, empty_draft()).items():
        # Explicit assignment restores browser widgets after switching modes,
        # while retaining edits already supplied by the current widget event.
        key = PREFIX + name
        st.session_state[key] = st.session_state.get(key, value)

    st.button("清空测量数据", key="specific_heat_clear", on_click=_replace_draft,
              args=(empty_draft(),), use_container_width=True)
    for index, (symbol, label, display) in enumerate(MATERIALS, 1):
        with st.container(border=True):
            st.markdown(f"#### {index}. {label}样品")
            st.number_input(f"{label}样品质量 m_{display}（g）", value=None, step=0.001, format="%.3f",
                            key=PREFIX + "m_" + symbol, placeholder="填写样品质量")
            st.text_input(f"{label}时间间隔 Δt_{display}（s）", key=PREFIX + "dt_" + symbol,
                          max_chars=4000, placeholder="填写一次或多次测量的时间间隔",
                          help="至少填写 1 个正数；可用空格、逗号或分号分隔，也可粘贴带方括号的数据。")

    draft = {name: st.session_state[PREFIX + name] for name in empty_draft()}
    st.session_state[DRAFT_KEY] = dict(draft)
    previous = st.session_state.get(RESULT_KEY)
    if previous and previous[0] != draft:
        st.session_state.pop(RESULT_KEY, None)
        st.info("测量数据已修改，请重新计算。")
    if st.button("计算比热容", key="specific_heat_calculate", type="primary", use_container_width=True):
        st.session_state.pop(RESULT_KEY, None)
        try:
            data = measurements_from_draft(draft)
            result = calculate_specific_heat(data)
        except ValueError as exc:
            st.error(str(exc))
        else:
            st.session_state[RESULT_KEY] = (dict(draft), data, result)

    saved = st.session_state.get(RESULT_KEY)
    if saved:
        _draft, data, result = saved
        st.subheader("计算结果")
        iron, aluminum = st.columns(2)
        iron.metric(f"铁的比热容 c_Fe（{UNIT}）", f"{result.c_fe:.6g}")
        aluminum.metric(f"铝的比热容 c_Al（{UNIT}）", f"{result.c_al:.6g}")
        st.table([{key: (f"{value:.8g}" if isinstance(value, float) else value)
                   for key, value in row.items()} for row in measurement_rows(data, result)])
        with st.expander("查看计算过程"):
            for symbol, label, _display in MATERIALS:
                times = getattr(data, "dt_" + symbol)
                st.write(f"{label}平均时间 = ({' + '.join(f'{value:.8g}' for value in times)}) / "
                         f"{len(times)} = {getattr(result, 'mean_dt_' + symbol):.8g} s")
            for line in calculation_lines(data, result):
                st.write(line)
        report_col, csv_col = st.columns(2)
        report_col.download_button(
            "下载完整处理记录（Markdown）", build_report(data, result).encode("utf-8"),
            file_name="固体比热容_数据处理记录.md", mime="text/markdown; charset=utf-8",
            key="specific_heat_download_markdown", on_click="ignore", use_container_width=True,
        )
        csv_col.download_button(
            "下载完整处理记录（CSV）", results_csv(data, result),
            file_name="固体比热容_数据处理记录.csv", mime="text/csv; charset=utf-8",
            key="specific_heat_download_csv", on_click="ignore", use_container_width=True,
        )

    with st.expander("计算公式与说明"):
        st.write(METHOD)
        for formula in FORMULAS:
            st.latex(formula)
