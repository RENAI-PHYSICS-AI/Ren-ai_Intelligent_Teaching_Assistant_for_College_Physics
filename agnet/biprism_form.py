"""Streamlit form and traceable exports for the Fresnel biprism experiment."""
from __future__ import annotations

import csv
import io

import streamlit as st

from biprism_processing import BiprismMeasurements, calculate_biprism, parse_positions


PREFIX = "biprism_input_"
DRAFT_KEY = "_biprism_processing_draft"
RESULT_KEY = "_biprism_processing_result"
OWNER_KEY = "_biprism_processing_owner"
COORDINATES = {
    "slit": "狭缝位置 l₁",
    "eyepiece": "测微目镜位置 l₂",
    "image_1_left": "第一次成像：左像位置 d₁′",
    "image_1_right": "第一次成像：右像位置 d₂′",
    "image_2_left": "第二次成像：左像位置 d₁″",
    "image_2_right": "第二次成像：右像位置 d₂″",
}
SYMBOLS = (
    "l₁、l₂ 分别为狭缝与测微目镜的位置；"
    "d₁′、d₂′ 为第一次成像的两个位置；d₁″、d₂″ 为第二次成像的两个位置。"
)
METHOD = (
    "条纹须为连续的同类条纹（全为亮纹或全为暗纹），不能跳过条纹。"
    "将 2N 个条纹位置按升序排列，后 N 项与前 N 项逐项作差，"
    "每对跨越 N 个条纹间隔；差值的平均值再除以 N，得到正值条纹间距。"
    "两次成像读数各自成对取绝对差，四个像位置不排序、不重新配对。"
)
FORMULAS = (
    r"\Delta x=\frac{1}{N^2}\sum_{i=1}^{N}(x_{i+N}-x_i),\qquad x_1<x_2<\cdots<x_{2N}",
    r"l=|l_1-l_2|,\qquad d^{\prime}=|d_1^{\prime}-d_2^{\prime}|,\qquad d^{\prime\prime}=|d_1^{\prime\prime}-d_2^{\prime\prime}|",
    r"d=\sqrt{d^{\prime}d^{\prime\prime}},\qquad \lambda=\frac{\Delta x\,d}{l},\qquad \lambda_{\mathrm{nm}}=10^6\lambda_{\mathrm{mm}}",
)


def empty_draft() -> dict:
    return {"fringe_positions": "", **dict.fromkeys(COORDINATES, None)}


def measurements_from_draft(draft: dict) -> BiprismMeasurements:
    fringe = parse_positions(draft["fringe_positions"], "条纹位置")
    for name, label in COORDINATES.items():
        if draft[name] is None:
            raise ValueError(f"请填写{label}（mm）。")
    return BiprismMeasurements(
        fringe_positions=fringe,
        screen_positions=(draft["slit"], draft["eyepiece"]),
        image_positions=tuple(draft[name] for name in (
            "image_1_left", "image_1_right", "image_2_left", "image_2_right",
        )),
    )


def result_rows(result) -> list[dict]:
    return [
        {"物理量": label, "数值": value, "单位": unit}
        for label, value, unit in (
            ("条纹间距 Δx", result.fringe_spacing_mm, "mm"),
            ("狭缝至测微目镜距离 l", result.distance_mm, "mm"),
            ("第一次像间距 d′", result.image_separation_1_mm, "mm"),
            ("第二次像间距 d″", result.image_separation_2_mm, "mm"),
            ("虚光源间距 d", result.source_separation_mm, "mm"),
            ("波长 λ（mm）", result.wavelength_mm, "mm"),
            ("波长 λ（nm）", result.wavelength_nm, "nm"),
        )
    ]


def difference_rows(result) -> list[dict]:
    n = result.interval_count
    return [
        {"配对序号 i": i + 1, "前半位置 xᵢ（mm）": result.sorted_positions[i],
         "后半位置 xᵢ₊ₙ（mm）": result.sorted_positions[i + n],
         "差值（mm）": difference, "跨越间隔数 N": n}
        for i, difference in enumerate(result.paired_differences)
    ]


def _raw_rows(data: BiprismMeasurements) -> list[dict]:
    rows = [{"物理量": f"条纹位置（输入顺序 {i}）", "数值": value, "单位": "mm"}
            for i, value in enumerate(data.fringe_positions, 1)]
    for name, value in zip(COORDINATES, (*data.screen_positions, *data.image_positions)):
        rows.append({"物理量": COORDINATES[name], "数值": value, "单位": "mm"})
    return rows


def build_report(data: BiprismMeasurements, result) -> str:
    lines = [
        "# 双棱镜干涉测波长 · 数据处理记录", "",
        "## 原始测量数据", "", "全部位置读数均以 mm 为单位；条纹原始读数保留输入顺序。", "",
        "| 物理量 | 原始读数 | 单位 |", "| --- | --- | --- |",
    ]
    for row in _raw_rows(data):
        lines.append(f"| {row['物理量']} | {row['数值']:.12g} | {row['单位']} |")
    lines.extend([
        "", "## 逐差处理", "", METHOD, "",
        f"读数共 2N = {len(data.fringe_positions)} 个，配对数 N = {result.interval_count}；每对跨越 {result.interval_count} 个条纹间隔。", "",
        "| 配对序号 i | 前半位置 xᵢ（mm） | 后半位置 xᵢ₊ₙ（mm） | 差值（mm） | 跨越间隔数 N |",
        "| --- | --- | --- | --- | --- |",
    ])
    for row in difference_rows(result):
        lines.append("| " + " | ".join(f"{value:.12g}" for value in row.values()) + " |")
    lines.extend(["", "## 计算结果", "", "| 物理量 | 数值 | 单位 |", "| --- | --- | --- |"])
    for row in result_rows(result):
        lines.append(f"| {row['物理量']} | {row['数值']:.12g} | {row['单位']} |")
    lines.extend(["", "## 公式与计算约定", ""])
    for formula in FORMULAS:
        lines.extend(["$$", formula, "$$", ""])
    lines.extend([SYMBOLS, ""])
    return "\n".join(lines)


def results_csv(data: BiprismMeasurements, result) -> bytes:
    """Export a complete record, including the original input order and pairings."""
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(["类别", "物理量", "数值", "单位", "说明"])
    writer.writerow(["方法", "逐差法与成像配对", "", "", METHOD])
    for row in _raw_rows(data):
        writer.writerow(["原始数据", row["物理量"], row["数值"], row["单位"], ""])
    writer.writerow(["逐差处理", "配对数 N", result.interval_count, "", "每对跨越 N 个条纹间隔"])
    for row in difference_rows(result):
        writer.writerow([
            "逐差处理", f"第 {row['配对序号 i']} 对差值", row["差值（mm）"], "mm",
            f"x_i={row['前半位置 xᵢ（mm）']:.12g}; x_(i+N)={row['后半位置 xᵢ₊ₙ（mm）']:.12g}; N={result.interval_count}",
        ])
    for row in result_rows(result):
        writer.writerow(["计算结果", row["物理量"], row["数值"], row["单位"], ""])
    for formula in FORMULAS:
        writer.writerow(["公式", "计算公式", "", "", formula])
    writer.writerow(["说明", "符号", "", "", SYMBOLS])
    return buffer.getvalue().encode("utf-8-sig")


def _replace_draft(values: dict) -> None:
    st.session_state[DRAFT_KEY] = dict(values)
    for name, value in values.items():
        st.session_state[PREFIX + name] = value
    st.session_state.pop(RESULT_KEY, None)


def _coordinate_input(name: str) -> None:
    st.number_input(
        f"{COORDINATES[name]}（mm）", value=None, step=0.001, format="%.3f",
        key=PREFIX + name, placeholder="填写位置读数",
    )


def render_biprism_form() -> None:
    st.subheader("双棱镜干涉测波长")
    st.write("录入条纹与成像位置，以逐差法求条纹间距，并计算光的波长。")
    st.caption("所有位置读数均使用 mm，可填写带正负号的坐标。")

    owner = (st.session_state.get("user_id"), st.session_state.get("username"))
    if st.session_state.get(OWNER_KEY) != owner:
        _replace_draft(empty_draft())
        st.session_state[OWNER_KEY] = owner
    for name, value in st.session_state.get(DRAFT_KEY, empty_draft()).items():
        # Preserve incoming edits and explicitly restore values to remounted
        # browser widgets, even when the backend still holds the old keys.
        key = PREFIX + name
        st.session_state[key] = st.session_state.get(key, value)

    st.button("清空测量数据", key="biprism_clear", on_click=_replace_draft,
              args=(empty_draft(),), use_container_width=True)
    with st.container(border=True):
        st.markdown("#### 1. 条纹位置")
        st.text_input(
            "连续同类条纹的位置读数（mm）", key=PREFIX + "fringe_positions", max_chars=4000,
            placeholder="输入偶数个位置读数，至少 2 个",
            help="全部填写连续亮纹或连续暗纹的位置，不混用、不跳纹。可用空格、逗号或分号分隔，也可粘贴带方括号的数据。",
        )
        st.caption("输入 2N 个读数；程序排序后分为前后两半，形成 N 对逐差，每对跨越 N 个条纹间隔。")
    with st.container(border=True):
        st.markdown("#### 2. 狭缝至测微目镜距离")
        left, right = st.columns(2)
        with left:
            _coordinate_input("slit")
        with right:
            _coordinate_input("eyepiece")
    with st.container(border=True):
        st.markdown("#### 3. 两次共轭成像的位置")
        st.caption("移动凸透镜，在两次清晰成像时分别记录两个像的位置。每次的两个读数保持一组，四个读数不排序、不重新配对。")
        left, right = st.columns(2)
        with left:
            st.markdown("**第一次成像 · 像间距 d′**")
            _coordinate_input("image_1_left")
            _coordinate_input("image_1_right")
        with right:
            st.markdown("**第二次成像 · 像间距 d″**")
            _coordinate_input("image_2_left")
            _coordinate_input("image_2_right")

    draft = {name: st.session_state[PREFIX + name] for name in empty_draft()}
    st.session_state[DRAFT_KEY] = dict(draft)
    previous = st.session_state.get(RESULT_KEY)
    if previous and previous[0] != draft:
        st.session_state.pop(RESULT_KEY, None)
        st.info("测量数据已修改，请重新计算。")
    if st.button("计算波长", key="biprism_calculate", type="primary", use_container_width=True):
        st.session_state.pop(RESULT_KEY, None)
        try:
            data = measurements_from_draft(draft)
            result = calculate_biprism(data)
        except ValueError as exc:
            st.error(str(exc))
        else:
            st.session_state[RESULT_KEY] = (dict(draft), data, result)

    saved = st.session_state.get(RESULT_KEY)
    if saved:
        _draft, data, result = saved
        st.subheader("计算结果")
        st.metric("测得波长 λ", f"{result.wavelength_nm:.6g} nm")
        st.table([{**row, "数值": f"{row['数值']:.8g}"} for row in result_rows(result)])
        with st.expander("查看条纹逐差过程"):
            st.caption(f"共 {len(data.fringe_positions)} 个读数，{result.interval_count} 对逐差；每对跨越 {result.interval_count} 个间隔。")
            st.table([
                {key: (f"{value:.8g}" if isinstance(value, float) else value)
                 for key, value in row.items()}
                for row in difference_rows(result)
            ])
        report_col, csv_col = st.columns(2)
        report_col.download_button(
            "下载完整处理记录（Markdown）", build_report(data, result).encode("utf-8"),
            file_name="双棱镜干涉测波长_数据处理记录.md", mime="text/markdown; charset=utf-8",
            key="biprism_download_markdown", on_click="ignore", use_container_width=True,
        )
        csv_col.download_button(
            "下载完整处理记录（CSV）", results_csv(data, result),
            file_name="双棱镜干涉测波长_数据处理记录.csv", mime="text/csv; charset=utf-8",
            key="biprism_download_csv", on_click="ignore", use_container_width=True,
        )

    with st.expander("计算公式与说明"):
        st.write(METHOD)
        for formula in FORMULAS:
            st.latex(formula)
        st.caption(SYMBOLS)
