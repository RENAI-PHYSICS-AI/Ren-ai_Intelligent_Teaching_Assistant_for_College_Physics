"""The two teacher workspaces contain three distinct, isolated answer modes."""
from __future__ import annotations

import ast
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import pytest

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import llm
import storage
from test_llm_model_routing import stream_response
from test_teacher_qwen_routing import settings as teacher_settings


MODES = ("assistant", "teaching_discussion", "teaching_exam")
LEARNING_MODE_LABELS = ["💬  智能助教", "📊  可视化实验", "🎬  视频课程", "🧮  物理实验数据处理"]


class SessionState(dict):
    __getattr__ = dict.__getitem__
    __setattr__ = dict.__setitem__


def app_helpers(**initial_state):
    tree = ast.parse((APP_DIR / "app.py").read_text(encoding="utf-8"))
    wanted = {"active_agent_mode", "select_teacher_exam_section"}
    nodes = [node for node in tree.body
             if isinstance(node, ast.FunctionDef) and node.name in wanted]
    assert {node.name for node in nodes} == wanted
    resets = []
    st = SimpleNamespace(
        session_state=SessionState(initial_state),
        query_params={"portal": "teacher_exam", "unrelated": "keep"},
    )
    scope = {
        "st": st,
        "PORTAL_ASSISTANT": "assistant",
        "PORTAL_TEACHING_EXAM": "teaching_exam",
        "TEACHER_DISCUSSION_MODE": "teaching_discussion",
        "reset_history_view": lambda: resets.append(True),
    }
    exec(compile(ast.Module(body=nodes, type_ignores=[]), "app.py", "exec"), scope)
    return scope, st, resets


@pytest.mark.parametrize("portal", [None, "assistant", "unknown"])
def test_discussion_state_cannot_replace_assistant_workspace(portal):
    scope, _st, _resets = app_helpers(
        teacher_portal=portal, teacher_exam_section="discussion",
    )
    assert scope["active_agent_mode"]() == "assistant"


@pytest.mark.parametrize(
    ("section", "mode"),
    [(None, "teaching_exam"), ("exam", "teaching_exam"),
     ("discussion", "teaching_discussion")],
)
def test_exam_workspace_defaults_to_legacy_exam_history(section, mode):
    scope, _st, _resets = app_helpers(
        teacher_portal="teaching_exam", teacher_exam_section=section,
    )
    assert scope["active_agent_mode"]() == mode


@pytest.mark.parametrize("section", ["discussion", "exam"])
def test_section_change_keeps_portal_but_clears_cross_mode_ui_state(section):
    scope, st, resets = app_helpers(
        teacher_portal="teaching_exam",
        workspace_mode="教研考试",
        messages=[{"role": "assistant", "content": "旧栏目回答"}],
        _quoted_message={"content": "不能跨栏目引用"},
    )
    query_before = dict(st.query_params)
    scope["select_teacher_exam_section"](section)
    assert st.session_state.teacher_portal == "teaching_exam"
    assert st.session_state.teacher_exam_section == section
    assert st.query_params == query_before
    assert st.session_state.messages == []
    assert "workspace_mode" not in st.session_state
    assert "_quoted_message" not in st.session_state
    assert resets == [True]


@pytest.mark.parametrize(
    ("portal", "section"),
    [("assistant", "discussion"), (None, "exam"),
     ("teaching_exam", "assistant"), ("teaching_exam", "")],
)
def test_invalid_section_switch_is_fail_closed(portal, section):
    scope, st, resets = app_helpers(
        teacher_portal=portal, messages=[{"content": "keep"}],
    )
    before = dict(st.session_state)
    query_before = dict(st.query_params)
    with pytest.raises(ValueError):
        scope["select_teacher_exam_section"](section)
    assert dict(st.session_state) == before
    assert st.query_params == query_before
    assert resets == []


def test_only_discussion_profile_has_teacher_discussion_instructions():
    assistant_prompt, _ = llm._agent_profile("assistant")
    discussion_prompt, discussion_label = llm._agent_profile("teaching_discussion")
    exam_prompt, _ = llm._agent_profile("teaching_exam")
    assert assistant_prompt == llm.SYSTEM_PROMPT
    assert exam_prompt == llm.TEACHER_EXAM_SYSTEM_PROMPT
    assert discussion_prompt != assistant_prompt
    assert discussion_prompt != exam_prompt
    assert "教学研讨" in discussion_label
    assert "考试命题" in discussion_prompt
    assert "main.tex" not in discussion_prompt


@pytest.mark.parametrize("artifacts", [None, False, True])
def test_discussion_stays_on_teacher_qwen_without_exam_gate_or_structure(artifacts):
    with (
        patch.object(llm, "setting", side_effect=teacher_settings),
        patch.object(llm, "classify_teacher_exam_request") as classify,
        patch.object(llm, "exam_generation_metadata_prompt") as metadata,
        patch.object(llm.requests, "Session") as session,
        patch.object(llm.requests, "post") as student_request,
    ):
        client = session.return_value.__enter__.return_value
        client.post.return_value = stream_response("请在考试命题栏目组卷。")
        response = "".join(llm.stream_answer(
            "请生成一份大学物理试卷", "公共教材内容", [],
            agent_mode="teaching_discussion", teacher_identity=True,
            generate_exam_artifacts=artifacts,
        ))
    assert response == "请在考试命题栏目组卷。"
    classify.assert_not_called()
    metadata.assert_not_called()
    student_request.assert_not_called()
    request = client.post.call_args
    assert request.args[0] == "http://teacher.example/v1/chat/completions"
    assert request.kwargs["json"]["model"] == "Qwen3.8-27B"
    assert "response_format" not in request.kwargs["json"]
    assert "教学研讨" in request.kwargs["json"]["messages"][0]["content"]


def test_teacher_assistant_keeps_original_assistant_prompt():
    with (
        patch.object(llm, "setting", side_effect=teacher_settings),
        patch.object(llm.requests, "Session") as session,
    ):
        client = session.return_value.__enter__.return_value
        client.post.return_value = stream_response("动量是质量与速度的乘积。")
        list(llm.stream_answer(
            "什么是动量", "", [], agent_mode="assistant", teacher_identity=True,
        ))
    assert client.post.call_args.kwargs["json"]["messages"][0]["content"] == llm.SYSTEM_PROMPT


def sidebar_app():
    """Run real Streamlit controls without importing app or opening its database."""
    from streamlit.testing.v1 import AppTest

    tree = ast.parse((APP_DIR / "app.py").read_text(encoding="utf-8"))
    helpers = [node for node in tree.body if isinstance(node, ast.FunctionDef)
               and node.name in {
                   "active_agent_mode", "select_teacher_exam_section", "leave_teacher_portal",
               }]
    sidebar = next(node for node in reversed(tree.body) if isinstance(node, ast.With)
                   and ast.unparse(node.items[0].context_expr) == "st.sidebar")
    # The first divider marks the end of the entry/section/mode controls.
    prefix = []
    for node in sidebar.body:
        prefix.append(node)
        if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call):
            if ast.unparse(node.value.func) == "st.divider":
                break
    sidebar.body = prefix
    setup = ast.parse('''
import streamlit as st
PORTAL_ASSISTANT = "assistant"
PORTAL_TEACHING_EXAM = "teaching_exam"
TEACHER_DISCUSSION_MODE = "teaching_discussion"
account_state = {"teacher": st.session_state.get("_test_teacher", True)}
def is_verified_teacher(account):
    return account["teacher"]
def reset_history_view():
    st.session_state._reset_count = st.session_state.get("_reset_count", 0) + 1
''').body
    before = ast.parse("agent_mode = active_agent_mode()").body
    after = ast.parse('''
st.session_state._test_active_mode = active_agent_mode()
st.session_state._test_rendered_workspace = workspace_mode
''').body
    mini = ast.Module(body=[*setup, *helpers, *before, sidebar, *after], type_ignores=[])
    return AppTest.from_string(ast.unparse(ast.fix_missing_locations(mini)))


def test_rendered_assistant_retains_learning_mode_and_top_level_switch():
    app = sidebar_app()
    app.session_state.teacher_portal = "assistant"
    app.session_state.teacher_exam_section = "discussion"
    app.run()
    assert not app.exception
    assert app.radio(key="workspace_mode").options == LEARNING_MODE_LABELS
    assert any("sidebar-mode-label" in item.value for item in app.markdown)
    buttons = {button.key: button.label for button in app.button}
    assert buttons == {"switch_teacher_portal_top": "⇄ 切换教师工作入口"}
    app.radio(key="workspace_mode").set_value("可视化实验").run()
    assert not app.exception
    assert app.session_state.workspace_mode == "可视化实验"
    assert app.session_state.visual_experiment_category == "力学实验"
    assert app.session_state._test_active_mode == "assistant"


def test_rendered_exam_has_nested_sections_and_section_click_keeps_portal():
    app = sidebar_app()
    app.session_state.teacher_portal = "teaching_exam"
    app.session_state._quoted_message = {"content": "old"}
    app.session_state.messages = [{"role": "assistant", "content": "old"}]
    app.run()
    assert not app.exception
    buttons = {button.key: button.label for button in app.button}
    assert buttons == {
        "switch_teacher_portal_top": "⇄ 切换教师工作入口",
        "teacher_section_discussion": "💬 教学研讨",
        "teacher_section_exam": "📝 考试命题",
    }
    assert len(app.radio) == 0
    assert not any("sidebar-mode-label" in item.value for item in app.markdown)
    assert app.session_state.workspace_mode == "教研考试"
    assert app.session_state._test_rendered_workspace == "教研考试"
    assert app.session_state._test_active_mode == "teaching_exam"
    app.button(key="teacher_section_discussion").click().run()
    assert not app.exception
    assert app.session_state.teacher_portal == "teaching_exam"
    assert app.session_state._test_active_mode == "teaching_discussion"
    assert len(app.radio) == 0
    assert not any("sidebar-mode-label" in item.value for item in app.markdown)
    assert app.session_state.workspace_mode == "教研考试"
    assert app.session_state.messages == []
    assert "_quoted_message" not in app.session_state
    assert app.session_state._reset_count == 1
    app.button(key="teacher_section_exam").click().run()
    assert not app.exception
    assert app.session_state.teacher_portal == "teaching_exam"
    assert app.session_state._test_active_mode == "teaching_exam"
    assert len(app.radio) == 0
    app.button(key="switch_teacher_portal_top").click().run()
    assert not app.exception
    assert "teacher_portal" not in app.session_state
    assert app.session_state._test_active_mode == "assistant"
    assert app.radio(key="workspace_mode").options == LEARNING_MODE_LABELS


@pytest.mark.parametrize("section", ["discussion", "exam"])
@pytest.mark.parametrize("previous_workspace", ["智能助教", "可视化实验", "物理实验数据处理"])
def test_teacher_sections_remove_redundant_mode_controls_and_override_stale_workspace(
    section, previous_workspace,
):
    app = sidebar_app()
    # Start with the real assistant radio mounted, then enter a teacher section.
    # Its old widget value must not leave either section in the experiment hub.
    app.session_state.teacher_portal = "assistant"
    app.run()
    app.radio(key="workspace_mode").set_value(previous_workspace).run()
    assert not app.exception
    app.session_state.teacher_portal = "teaching_exam"
    app.session_state.teacher_exam_section = section
    app.run()
    assert not app.exception
    assert len(app.radio) == 0
    assert not any("sidebar-mode-label" in item.value for item in app.markdown)
    assert {button.key: button.label for button in app.button} == {
        "switch_teacher_portal_top": "⇄ 切换教师工作入口",
        "teacher_section_discussion": "💬 教学研讨",
        "teacher_section_exam": "📝 考试命题",
    }
    assert app.session_state.workspace_mode == "教研考试"
    assert app.session_state._previous_workspace_mode == "教研考试"
    assert app.session_state._test_rendered_workspace == "教研考试"
    assert app.session_state._test_active_mode == (
        "teaching_discussion" if section == "discussion" else "teaching_exam"
    )


def test_rendered_student_never_sees_teacher_entry_or_sections():
    app = sidebar_app()
    app.session_state._test_teacher = False
    app.run()
    assert not app.exception
    assert len(app.button) == 0
    assert app.radio(key="workspace_mode").options == LEARNING_MODE_LABELS
    assert any("sidebar-mode-label" in item.value for item in app.markdown)


@pytest.mark.parametrize("is_teacher", [False, True])
def test_processing_mode_is_available_without_changing_assistant_or_visual_state(is_teacher):
    app = sidebar_app()
    app.session_state._test_teacher = is_teacher
    if is_teacher:
        app.session_state.teacher_portal = "assistant"
    app.session_state.messages = [{"role": "assistant", "content": "保留课程问答"}]
    app.session_state.visual_experiment_category = "光学实验"
    app.session_state.visual_experiment_name = "牛顿环"
    app.run()
    app.radio(key="workspace_mode").set_value("物理实验数据处理").run()
    assert not app.exception
    assert app.session_state.workspace_mode == "物理实验数据处理"
    assert app.session_state._previous_workspace_mode == "物理实验数据处理"
    assert app.session_state._test_active_mode == "assistant"
    assert app.session_state.messages == [{"role": "assistant", "content": "保留课程问答"}]
    assert app.session_state.visual_experiment_category == "光学实验"
    assert app.session_state.visual_experiment_name == "牛顿环"

    app.radio(key="workspace_mode").set_value("可视化实验").run()
    assert not app.exception
    assert app.session_state.visual_experiment_category == "力学实验"
    assert app.session_state.visual_experiment_name == "杨氏模量"
    app.radio(key="workspace_mode").set_value("智能助教").run()
    assert not app.exception
    assert app.session_state._test_active_mode == "assistant"
    assert app.session_state.messages == [{"role": "assistant", "content": "保留课程问答"}]


@pytest.fixture
def mode_history(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "DB_FILE", tmp_path / "hierarchy.db")
    storage.init_db()
    user_id, _ = storage.create_user("teacher_hierarchy", "isolated-history-password")
    assert user_id is not None
    turns = {}
    for mode in MODES:
        question_id = storage.save_message(
            user_id, {"role": "user", "content": f"{mode} question"}, agent_mode=mode,
        )
        answer_id = storage.save_message(
            user_id,
            {"role": "assistant", "content": f"{mode} answer", "parent_message_id": question_id},
            agent_mode=mode,
        )
        turns[mode] = (question_id, answer_id)
    return user_id, turns


def test_three_histories_pages_and_model_context_are_isolated(mode_history):
    user_id, turns = mode_history
    for mode in MODES:
        assert [row["id"] for row in storage.load_messages(user_id, agent_mode=mode)] == list(turns[mode])
        page, has_more = storage.load_messages_page(user_id, limit=8, agent_mode=mode)
        assert [row["id"] for row in page] == list(turns[mode])
        assert not has_more
        assert [row["content"] for row in storage.load_context_messages(user_id, agent_mode=mode)] == [
            f"{mode} question", f"{mode} answer",
        ]


def test_references_and_deletions_cannot_cross_teacher_sections(mode_history):
    user_id, turns = mode_history
    for mode in MODES:
        own_answer = turns[mode][1]
        assert storage.load_message_reference(user_id, own_answer, agent_mode=mode)["id"] == own_answer
        for other_mode in MODES:
            if other_mode != mode:
                other_answer = turns[other_mode][1]
                assert storage.load_message_reference(user_id, other_answer, agent_mode=mode) is None
                assert storage.delete_answer_turn(user_id, other_answer, agent_mode=mode) == ()
    storage.clear_messages(user_id, agent_mode="teaching_discussion")
    assert storage.load_messages(user_id, agent_mode="teaching_discussion") == []
    for old_mode in ("assistant", "teaching_exam"):
        assert [row["id"] for row in storage.load_messages(user_id, agent_mode=old_mode)] == list(turns[old_mode])
