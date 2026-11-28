"""Explicit teacher task form; reuse the existing upload and generation pipeline."""
from __future__ import annotations

import re
from dataclasses import dataclass

import streamlit as st

from teacher_exam import (
    EXAM_REQUEST_FULL_GENERATION,
    EXAM_REQUEST_GENERAL,
    EXAM_REQUEST_SOURCE_MATERIAL,
)

TASKS = ("生成整套试卷", "命题蓝图", "专项出题", "审核现有试题", "生成参考答案与评分标准")
COURSES = ("大学物理1", "大学物理2", "大学物理A", "大学物理B")
TERMS = ("第一学期", "第二学期")
STANDARD_TYPES = ("单项选择题", "填空题", "计算题")
QUESTION_TYPES = (*STANDARD_TYPES, "判断题", "简答题", "实验题")
DIFFICULTIES = ("基础", "中等", "较难", "分层搭配")


@dataclass(frozen=True)
class ExamFormSubmission:
    question: str
    request_kind: str
    files: tuple
    task: str = ""


def build_exam_form_request(
    *, task, academic_year, term, course, exam_name, topics="", difficulty="中等",
    total_score=100, duration_minutes=90, question_types=(), requirements="", exam_date="",
) -> tuple[str, str]:
    """Validate explicit choices; never guess metadata or task intent from prose."""
    def clean(value, label, maximum):
        text = str(value or "").strip()
        if len(text) > maximum:
            raise ValueError(f"{label}不能超过 {maximum} 字。")
        return text

    academic_year = clean(academic_year, "学年", 40)
    term = clean(term, "学期", 20)
    course = clean(course, "科目", 40)
    exam_name = clean(exam_name, "考试名称", 80)
    missing = [label for label, value in (
        ("学年", academic_year), ("学期", term), ("科目", course), ("考试名称", exam_name),
    ) if not value]
    if missing:
        raise ValueError("请补充：" + "、".join(missing) + "。")
    years = re.fullmatch(r"(20\d{2})\s*[-—–至/]\s*(20\d{2})(?:\s*学年)?", academic_year)
    if years is None or int(years[2]) != int(years[1]) + 1:
        raise ValueError("学年请填写连续两年，例如 2026-2027。")
    academic_year = f"{years[1]}-{years[2]}"
    if task not in TASKS or term not in TERMS or course not in COURSES:
        raise ValueError("请选择有效的任务、学期和科目。")
    if difficulty not in DIFFICULTIES:
        raise ValueError("请选择有效的难度。")
    if type(total_score) is not int or not 1 <= total_score <= 300:
        raise ValueError("总分应为 1～300 的整数。")
    if type(duration_minutes) is not int or not 1 <= duration_minutes <= 360:
        raise ValueError("时长应为 1～360 分钟的整数。")
    types = tuple(question_types or ())
    if any(value not in QUESTION_TYPES for value in types) or len(set(types)) != len(types):
        raise ValueError("请选择有效且不重复的题型。")
    topics = clean(topics, "章节与知识点", 1000)
    requirements = clean(requirements, "具体要求", 5000)
    exam_date = clean(exam_date, "考试日期", 80)
    title = f"{academic_year}学年{term}，{course}{exam_name}"
    if task == TASKS[0]:
        if total_score != 100 or (types and set(types) != set(STANDARD_TYPES)):
            raise ValueError("整套试卷使用标准三页模板：总分100分，题型为单项选择题、填空题、计算题。")
        types = STANDARD_TYPES
        action = f"请生成一份{title}的试卷，并提供参考答案、评分标准及编译好的 PDF 和 TeX 文件。"
        kind = EXAM_REQUEST_FULL_GENERATION
    elif task == "命题蓝图":
        action = "请设计命题蓝图，列出知识点、能力层级、题型、题量及分值分布。本次只提供蓝图，不生成整套试卷。"
        kind = EXAM_REQUEST_GENERAL
    elif task == "专项出题":
        action = "请按指定章节与题型生成专项练习题及解析，本次不生成整套试卷。"
        kind = EXAM_REQUEST_GENERAL
    elif task == "审核现有试题":
        action = "请审核我提供的试题，检查可解性、歧义、量纲、答案、难度和分值，给出修改建议。本次不另出新卷。"
        kind = EXAM_REQUEST_SOURCE_MATERIAL
    else:
        action = "请为我提供的试卷生成逐题参考答案与评分标准，提供编译好的 PDF 和 TeX 文件，不另出新卷。"
        kind = EXAM_REQUEST_SOURCE_MATERIAL
    lines = [
        action, f"任务：{task}", f"学年：{academic_year}", f"学期：{term}",
        f"科目：{course}", f"考试名称：{exam_name}",
        f"章节与知识点：{topics or '按该课程的知识库及命题规范确定'}",
        f"难度：{difficulty}", f"总分：{total_score}分", f"时长：{duration_minutes}分钟",
        "题型：" + ("、".join(types) if types else "按任务要求确定"),
        "考试日期：" + (exam_date or "未提供，请留空，不得虚构"),
    ]
    if requirements:
        lines.extend(("具体要求或待审核的试题：", requirements))
    return "\n".join(lines), kind


def render_exam_form(*, disabled: bool = False) -> ExamFormSubmission | None:
    with st.container(border=True):
        st.subheader("📝 考试命题设置")
        task = st.selectbox("任务", TASKS, key="exam_form_task", disabled=disabled)
        full_exam = task == TASKS[0]
        with st.form("exam_request_form", clear_on_submit=False):
            st.caption("学年、学期、科目、考试名称为必填项；考试日期可留空。填写后点击提交才会开始处理。")
            left, right = st.columns(2)
            with left:
                academic_year = st.text_input("学年 *", placeholder="2026-2027", key="exam_form_year", max_chars=40, disabled=disabled)
                course = st.selectbox("科目 *", COURSES, index=None, placeholder="请选择科目", key="exam_form_course", disabled=disabled)
            with right:
                term = st.selectbox("学期 *", TERMS, index=None, placeholder="请选择学期", key="exam_form_term", disabled=disabled)
                exam_name = st.text_input("考试名称 *", placeholder="期末考试（也可填写期中考试、补考等）", key="exam_form_name", max_chars=80, disabled=disabled)
            topics = st.text_input("章节与知识点", key="exam_form_topics", max_chars=1000, disabled=disabled)
            difficulty_col, score_col, duration_col = st.columns(3)
            with difficulty_col:
                difficulty = st.selectbox("难度", DIFFICULTIES, index=1, key="exam_form_difficulty", disabled=disabled)
            with score_col:
                # Separate keys keep blueprint choices from overwriting fixed exam values.
                total_score = st.number_input("总分", min_value=1, max_value=300, value=100,
                    key="exam_form_score" if not full_exam else "exam_form_standard_score", disabled=disabled or full_exam)
            with duration_col:
                duration = st.number_input("时长（分钟）", min_value=1, max_value=360, value=90,
                    key="exam_form_duration", disabled=disabled)
            types = st.multiselect("题型", QUESTION_TYPES, default=list(STANDARD_TYPES) if full_exam else [],
                key="exam_form_types" if not full_exam else "exam_form_standard_types", disabled=disabled or full_exam)
            if full_exam:
                st.caption("整套试卷沿用标准三页模板：100分，10道单选题、5道双空填空题、5道计算题。其他分值或题型请先选择“命题蓝图”或“专项出题”。")
            requirements = st.text_area("具体要求或待审核的试题", height=150, max_chars=5000,
                placeholder="例如：与前两个学期的试题尽量不重复，可以联网搜索资料。", key="exam_form_requirements", disabled=disabled)
            exam_date = st.text_input("考试日期（可留空）", max_chars=80, key="exam_form_date", disabled=disabled)
            files = st.file_uploader("题目或参考资料", type=["png", "jpg", "jpeg", "webp", "pdf"],
                accept_multiple_files=True, max_upload_size=20, key="exam_form_files", disabled=disabled)
            st.caption("可上传图片或 PDF；引用历史回答请使用对应回答下的“引用回答”。")
            submitted = st.form_submit_button("提交命题任务", type="primary", use_container_width=True, disabled=disabled)
        if submitted and not disabled:
            try:
                question, kind = build_exam_form_request(
                    task=task, academic_year=academic_year, term=term, course=course, exam_name=exam_name,
                    topics=topics, difficulty=difficulty, total_score=100 if full_exam else total_score,
                    duration_minutes=duration, question_types=STANDARD_TYPES if full_exam else types,
                    requirements=requirements, exam_date=exam_date,
                )
            except ValueError as exc:
                st.error(str(exc))
                return None
            return ExamFormSubmission(question, kind, tuple(files or ()), task=task)
    return None
