"""Course and lesson selection for the published physics teaching videos."""
from __future__ import annotations

from urllib.parse import quote, urlsplit, urlunsplit

import streamlit as st

from config import setting
from course_video_catalog import LONG_VIDEO_SUFFIX, load_catalog, resolve_courseware_path, resolve_video_path
from proxy_paths import with_public_prefix


COURSE_KEY = "_video_course_id"
LESSONS_KEY = "_video_course_lessons"


def duration_label(seconds: float | int | None) -> str:
    """Show the actual runtime of the selected video."""
    if not seconds or seconds <= 0:
        return "时长待更新"
    minutes, seconds = divmod(round(seconds), 60)
    return f"{minutes}分{seconds:02d}秒"


def _course_media_url(
    course_id: str, lesson_id: str, extension: str, *, page_url: str | None = None
) -> str:
    path = f"/course-videos/{quote(course_id, safe='')}/{quote(lesson_id, safe='')}.{extension}"
    path = with_public_prefix(
        path,
        setting("PHYSICS_PUBLIC_BASE_URL", ""),
        setting("PHYSICS_GATEWAY_PUBLIC_PREFIX", ""),
    )
    # st.video treats custom relative URLs as local filenames. Use the browser's
    # actual origin, including when reached through a public HTTPS tunnel.
    browser = urlsplit(page_url or st.context.url or "")
    if browser.scheme not in {"http", "https"} or not browser.netloc:
        raise ValueError("Browser URL is not ready")
    return urlunsplit((browser.scheme, browser.netloc, path, "", ""))


def course_video_url(course_id: str, lesson_id: str, *, page_url: str | None = None) -> str:
    return _course_media_url(course_id, lesson_id, "mp4", page_url=page_url)


def _remember_course() -> None:
    st.session_state[COURSE_KEY] = st.session_state["video_course_choice"]


def _remember_lesson(course_id: str, widget_key: str) -> None:
    selections = dict(st.session_state.get(LESSONS_KEY, {}))
    selections[course_id] = st.session_state[widget_key]
    st.session_state[LESSONS_KEY] = selections


def render_video_courses(*, lesson_container=None) -> None:
    st.title("视频课程")
    try:
        courses = load_catalog()["courses"]
    except (OSError, ValueError, KeyError, TypeError):
        st.warning("课程目录暂时不可用，请稍后重试。")
        return
    if not courses:
        st.info("视频课程正在整理中。")
        return

    course_ids = [course["id"] for course in courses]
    by_course = {course["id"]: course for course in courses}
    selected_course = st.session_state.get(COURSE_KEY)
    if selected_course not in by_course:
        selected_course = course_ids[0]
    st.session_state[COURSE_KEY] = selected_course
    course_id = st.radio(
        "课程", course_ids, index=course_ids.index(selected_course),
        format_func=lambda value: by_course[value]["title"],
        key="video_course_choice", on_change=_remember_course,
        horizontal=True,
    )
    course = by_course[course_id]
    lessons = course["lessons"]
    if not lessons:
        st.info("这门课的视频正在整理中。")
        return

    lesson_ids = [lesson["id"] for lesson in lessons]
    by_lesson = {lesson["id"]: lesson for lesson in lessons}
    selections = dict(st.session_state.get(LESSONS_KEY, {}))
    selected_lesson = selections.get(course_id)
    if selected_lesson not in by_lesson:
        selected_lesson = lesson_ids[0]
    selections[course_id] = selected_lesson
    st.session_state[LESSONS_KEY] = selections
    widget_key = f"video_lesson_choice_{course_id}"
    positions = {value: index + 1 for index, value in enumerate(lesson_ids)}
    with (lesson_container if lesson_container is not None else st.sidebar):
        st.caption(f"{course['title']} · 共{len(lessons)}课")
        with st.container(height=480):
            lesson_id = st.radio(
                "课次", lesson_ids, index=lesson_ids.index(selected_lesson),
                format_func=lambda value: (
                    f"第{positions[value]:02d}课 · {by_lesson[value]['title']}"
                    f" · {duration_label(by_lesson[value].get('duration_seconds'))}"
                ),
                key=widget_key, on_change=_remember_lesson, args=(course_id, widget_key),
            )
    lesson = by_lesson[lesson_id]
    st.subheader(f"{course['title']} · 第{positions[lesson_id]:02d}课：{lesson['title']}")
    video_id = lesson_id
    duration = lesson.get("duration_seconds")
    if "long_video" in lesson:
        version = st.radio(
            "视频版本", ["短版", "90 分钟版"], horizontal=True,
            key=f"video_version_{course_id}_{lesson_id}",
        )
        if version == "90 分钟版":
            video_id += LONG_VIDEO_SUFFIX
            duration = lesson["long_video"]["duration_seconds"]
    st.caption(f"时长：{duration_label(duration)} · 共{len(lessons)}课")
    try:
        resolve_courseware_path(course_id, lesson_id)
    except (OSError, ValueError, KeyError, RuntimeError):
        st.caption("本课 PDF 课件暂未上架。")
    else:
        try:
            pdf_url = _course_media_url(course_id, lesson_id, "pdf")
        except ValueError:
            st.caption("本课 PDF 下载正在准备中。")
        else:
            st.link_button("下载本课 PDF 课件", pdf_url, icon=":material/download:")

    try:
        video_path = resolve_video_path(course_id, video_id)
        available = video_path is not None and video_path.is_file()
    except (OSError, ValueError, KeyError, RuntimeError):
        available = False
    if not available:
        st.info("本课视频暂未就绪，请选择其他课次或稍后重试。")
        return
    # Keep large MP4 files out of Streamlit's per-process in-memory media store.
    # The same-origin gateway serves them with HTTP Range support for seeking.
    try:
        url = course_video_url(course_id, video_id)
    except ValueError:
        st.info("播放器正在准备中，请稍后刷新页面。")
        return
    st.video(url, format="video/mp4", autoplay=False)
