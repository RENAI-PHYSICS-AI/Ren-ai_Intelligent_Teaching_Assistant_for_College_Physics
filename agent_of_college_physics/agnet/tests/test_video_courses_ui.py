"""Run real course selectors/player metadata without copying MP4 into memory."""
from __future__ import annotations

import ast
from pathlib import Path
import sys
from types import SimpleNamespace

import pytest
from streamlit.testing.v1 import AppTest

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import video_courses


@pytest.fixture
def video_ui(tmp_path, monkeypatch):
    file = tmp_path / "lesson.mp4"
    file.write_bytes(b"synthetic video existence check only")
    catalog = {"courses": [
        {"id": course_id, "title": title, "lessons": [
            {"id": lesson_id, "title": f"{title}内容{lesson_id}", "duration_seconds": duration,
             "path": f"{course_id}/{lesson_id}.mp4"}
            for lesson_id, duration in (("01", 1202), ("02", 1550))
        ]}
        for course_id, title in (("dawu1", "大学物理1"), ("dawu2", "大学物理2"),
                                ("dawua", "大学物理A"), ("dawub", "大学物理B"))
    ]}
    monkeypatch.setattr(video_courses, "load_catalog", lambda: catalog)
    monkeypatch.setattr(video_courses, "resolve_video_path", lambda *_: file)
    monkeypatch.setattr(video_courses, "resolve_courseware_path", lambda *_: tmp_path / "lesson.pdf")
    monkeypatch.setattr(video_courses.st, "context", SimpleNamespace(url="https://example.school/agent/"))
    monkeypatch.setattr(video_courses, "setting", lambda name, default="": {
        "PHYSICS_PUBLIC_BASE_URL": "https://192.168.222.147:1234/agent/",
    }.get(name, default))
    return catalog


def app():
    return AppTest.from_string('''
import streamlit as st
from video_courses import render_video_courses
mode = st.radio("模式", ["视频课程", "其他模式"], key="test_workspace")
if mode == "视频课程":
    render_video_courses()
else:
    st.info("其他模式")
''').run()


def test_all_four_courses_have_a_lesson_selector_and_one_non_autoplay_player(video_ui):
    page = app()
    assert not page.exception
    assert page.radio(key="video_course_choice").options == ["大学物理1", "大学物理2", "大学物理A", "大学物理B"]
    assert page.radio(key="video_course_choice").proto.horizontal
    assert not page.selectbox
    assert [radio.key for radio in page.sidebar.radio] == ["video_lesson_choice_dawu1"]
    assert len(page.get("video")) == 1
    player = page.get("video")[0].proto
    assert player.url == "https://example.school/agent/course-videos/dawu1/01.mp4"
    assert not player.autoplay
    assert "20分02秒" in page.sidebar.radio(key="video_lesson_choice_dawu1").options[0]
    assert len(page.sidebar.radio(key="video_lesson_choice_dawu1").options) == 2
    for course_id in ("dawu2", "dawua", "dawub"):
        page.radio(key="video_course_choice").set_value(course_id).run()
        assert not page.exception
        assert not page.selectbox
        assert [radio.key for radio in page.sidebar.radio] == [f"video_lesson_choice_{course_id}"]
        assert len(page.sidebar.radio(key=f"video_lesson_choice_{course_id}").options) == 2
        assert len(page.get("video")) == 1
        assert page.get("video")[0].proto.url == f"https://example.school/agent/course-videos/{course_id}/01.mp4"


def test_each_course_keeps_its_lesson_across_course_and_workspace_switches(video_ui):
    page = app()
    page.sidebar.radio(key="video_lesson_choice_dawu1").set_value("02").run()
    page.radio(key="video_course_choice").set_value("dawu2").run()
    page.sidebar.radio(key="video_lesson_choice_dawu2").set_value("02").run()
    page.radio(key="video_course_choice").set_value("dawu1").run()
    assert not page.exception
    assert page.sidebar.radio(key="video_lesson_choice_dawu1").value == "02"
    assert page.get("video")[0].proto.url.endswith("/dawu1/02.mp4")
    page.radio(key="test_workspace").set_value("其他模式").run()
    page.run()
    page.radio(key="test_workspace").set_value("视频课程").run()
    assert not page.exception
    assert page.radio(key="video_course_choice").value == "dawu1"
    assert page.sidebar.radio(key="video_lesson_choice_dawu1").value == "02"
    page.radio(key="video_course_choice").set_value("dawu2").run()
    assert page.sidebar.radio(key="video_lesson_choice_dawu2").value == "02"


def test_download_follows_course_and_lesson_without_affecting_player(video_ui, monkeypatch):
    def resolve_pdf(course_id, lesson_id):
        if (course_id, lesson_id) == ("dawub", "02"):
            raise FileNotFoundError

    monkeypatch.setattr(video_courses, "resolve_courseware_path", resolve_pdf)
    page = app()
    assert page.get("link_button")[0].proto.url == "https://example.school/agent/course-videos/dawu1/01.pdf"
    page.sidebar.radio(key="video_lesson_choice_dawu1").set_value("02").run()
    assert page.get("link_button")[0].proto.url == "https://example.school/agent/course-videos/dawu1/02.pdf"
    page.radio(key="video_course_choice").set_value("dawub").run()
    assert page.get("link_button")[0].proto.url == "https://example.school/agent/course-videos/dawub/01.pdf"
    page.sidebar.radio(key="video_lesson_choice_dawub").set_value("02").run()
    assert not page.get("link_button")
    assert page.get("video")[0].proto.url.endswith("/dawub/02.mp4")
    assert any("PDF 课件暂未上架" in caption.value for caption in page.caption)


def test_90_minute_version_uses_same_lesson_and_pdf(video_ui):
    for course in video_ui["courses"][:2]:
        course["lessons"][0]["long_video"] = {"duration_seconds": 5400, "path": f"{course['id']}/01-90min.mp4"}
    page = app()
    for course_id in ("dawu1", "dawu2"):
        page.radio(key="video_course_choice").set_value(course_id).run()
        version_key = f"video_version_{course_id}_01"
        assert page.radio(key=version_key).options == ["短版", "90 分钟版"]
        assert page.get("video")[0].proto.url.endswith(f"/{course_id}/01.mp4")
        page.radio(key=version_key).set_value("90 分钟版").run()
        assert not page.exception
        assert len(page.get("video")) == 1
        assert page.get("video")[0].proto.url.endswith(f"/{course_id}/01-90min.mp4")
        assert page.get("link_button")[0].proto.url.endswith(f"/{course_id}/01.pdf")
        assert any("90分00秒" in caption.value for caption in page.caption)
        page.sidebar.radio(key=f"video_lesson_choice_{course_id}").set_value("02").run()
        assert all(radio.label != "视频版本" for radio in page.radio)
        assert page.get("video")[0].proto.url.endswith(f"/{course_id}/02.mp4")


def test_reserved_sidebar_slot_keeps_lessons_before_user_history(video_ui):
    page = AppTest.from_string('''
import streamlit as st
from video_courses import render_video_courses
with st.sidebar:
    st.subheader("🎬 视频课程")
    slot = st.container()
    st.caption("用户与历史")
render_video_courses(lesson_container=slot)
''').run()

    def sidebar_order():
        return [(element.type, element.key if element.type == "radio" else element.value)
                for element in page.sidebar if element.type in {"subheader", "caption", "radio"}]

    assert not page.exception
    assert sidebar_order() == [
        ("subheader", "🎬 视频课程"), ("caption", "大学物理1 · 共2课"),
        ("radio", "video_lesson_choice_dawu1"), ("caption", "用户与历史"),
    ]
    assert "video_course_choice" not in [radio.key for radio in page.sidebar.radio]
    page.radio(key="video_course_choice").set_value("dawua").run()
    assert not page.exception
    assert sidebar_order() == [
        ("subheader", "🎬 视频课程"), ("caption", "大学物理A · 共2课"),
        ("radio", "video_lesson_choice_dawua"), ("caption", "用户与历史"),
    ]
    page.sidebar.radio(key="video_lesson_choice_dawua").set_value("02").run()
    assert not page.exception
    assert page.get("video")[0].proto.url.endswith("/dawua/02.mp4")
    assert not page.selectbox


@pytest.mark.parametrize("error", [FileNotFoundError("private/server/path"), ValueError("private/server/path")])
def test_missing_or_rejected_video_does_not_mount_a_broken_player(video_ui, monkeypatch, error):
    def unavailable(*_):
        raise error
    monkeypatch.setattr(video_courses, "resolve_video_path", unavailable)
    page = app()
    assert not page.exception
    assert not page.get("video")
    assert len(page.info) == 1
    assert "private/server/path" not in page.info[0].value


def test_missing_catalog_is_a_safe_message(video_ui, monkeypatch):
    def unavailable():
        raise FileNotFoundError("private/server/path")
    monkeypatch.setattr(video_courses, "load_catalog", unavailable)
    page = app()
    assert not page.exception
    assert not page.get("video")
    assert page.warning[0].value == "课程目录暂时不可用，请稍后重试。"


@pytest.mark.parametrize("course,lesson,expected", [("removed-course", "02", "02"), ("dawu1", "removed-lesson", "01")])
def test_removed_saved_selections_recover_to_available_choices(video_ui, course, lesson, expected):
    page = AppTest.from_string('from video_courses import render_video_courses\nrender_video_courses()')
    page.session_state[video_courses.COURSE_KEY] = course
    page.session_state[video_courses.LESSONS_KEY] = {"dawu1": lesson}
    page.run()
    assert not page.exception
    assert page.radio(key="video_course_choice").value == "dawu1"
    assert page.sidebar.radio(key="video_lesson_choice_dawu1").value == expected


@pytest.mark.parametrize("public_base,gateway_prefix,expected", [
    ("", "", "http://localhost:8501/course-videos/dawu1/01.mp4"),
    ("https://internal.example/agent/", "", "http://localhost:8501/agent/course-videos/dawu1/01.mp4"),
    ("", "/agent", "http://localhost:8501/agent/course-videos/dawu1/01.mp4"),
])
def test_player_urls_use_browser_origin_and_the_configured_proxy_path(monkeypatch, public_base, gateway_prefix, expected):
    monkeypatch.setattr(video_courses, "setting", lambda name, default="": {
        "PHYSICS_PUBLIC_BASE_URL": public_base, "PHYSICS_GATEWAY_PUBLIC_PREFIX": gateway_prefix,
    }.get(name, default))
    assert video_courses.course_video_url("dawu1", "01", page_url="http://localhost:8501/?mode=light") == expected


def test_video_workspace_stops_before_knowledge_loading_or_model_calls():
    tree = ast.parse((APP_DIR / "app.py").read_text(encoding="utf-8"))
    def calls(node, target):
        return any(isinstance(child, ast.Call) and ast.unparse(child.func) == target for child in ast.walk(node))
    video_index = next(index for index, node in enumerate(tree.body)
                       if isinstance(node, ast.If) and calls(node, "render_video_courses"))
    knowledge_index = next(index for index, node in enumerate(tree.body)
                           if isinstance(node, ast.If) and calls(node, "KB_FILE.exists"))
    assert video_index < knowledge_index
    rendered = []
    class Stopped(Exception):
        pass
    def stop():
        raise Stopped
    def unexpected(*args, **kwargs):
        raise AssertionError("Videos must not load knowledge or call a model")
    namespace = {"workspace_mode": "视频课程", "render_video_courses": lambda **kwargs: rendered.append("video"),
                 "video_lesson_container": object(),
                 "st": SimpleNamespace(stop=stop), "KB_FILE": SimpleNamespace(exists=unexpected),
                 "stream_answer": unexpected, "build": unexpected}
    with pytest.raises(Stopped):
        exec(compile(ast.Module(body=tree.body[video_index:knowledge_index + 1], type_ignores=[]), "app.py", "exec"), namespace)
    assert rendered == ["video"]
