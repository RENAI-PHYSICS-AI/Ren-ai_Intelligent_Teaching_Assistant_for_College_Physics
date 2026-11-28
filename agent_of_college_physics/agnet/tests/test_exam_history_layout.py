"""Exam history must not push the working form away from the active controls."""
from __future__ import annotations

import ast
from contextlib import contextmanager
from pathlib import Path
import sys

import pytest
from streamlit.testing.v1 import AppTest


APP_DIR = Path(__file__).resolve().parents[1]
APP_SOURCE = APP_DIR / "app.py"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))


class Session(dict):
    def __getattr__(self, name):
        return self[name]


class RerunRequested(Exception):
    pass


class RecordingUI:
    def __init__(self, *, messages=(), has_more=False, user_id=7, pending=None,
                 in_progress=False, load_clicked=False):
        self.session_state = Session(
            messages=list(messages), _history_has_more=has_more, user_id=user_id,
            _pending_delete_message=pending, _answer_in_progress=in_progress,
        )
        self.events = []
        self.load_clicked = load_clicked

    @contextmanager
    def _block(self, kind, *args, **kwargs):
        self.events.append((kind, args, kwargs))
        yield self
        self.events.append(("end_" + kind, (), {}))

    def expander(self, *args, **kwargs):
        return self._block("expander", *args, **kwargs)

    def container(self, *args, **kwargs):
        return self._block("container", *args, **kwargs)

    def chat_message(self, *args, **kwargs):
        return self._block("chat_message", *args, **kwargs)

    def caption(self, *args, **kwargs):
        self.events.append(("caption", args, kwargs))

    def markdown(self, *args, **kwargs):
        self.events.append(("markdown", args, kwargs))

    def subheader(self, *args, **kwargs):
        self.events.append(("subheader", args, kwargs))

    def button(self, *args, **kwargs):
        self.events.append(("button", args, kwargs))
        return self.load_clicked and not kwargs.get("disabled", False)

    def rerun(self):
        self.events.append(("rerun", (), {}))
        raise RerunRequested


def load_renderers(ui):
    tree = ast.parse(APP_SOURCE.read_text(encoding="utf-8"))
    names = {
        "latest_exam_turn_start", "render_chat_history", "render_workspace_history",
        "render_latest_exam_turn",
    }
    functions = [node for node in tree.body
                 if isinstance(node, ast.FunctionDef) and node.name in names]
    assert {node.name for node in functions} == names

    def record(name):
        def call(*args, **kwargs):
            ui.events.append((name, args, kwargs))
        return call

    namespace = {
        "st": ui,
        "PORTAL_TEACHING_EXAM": "teaching_exam",
        "load_earlier_history": record("load_earlier_history"),
        "render_quoted_reference": record("quote"),
        "render_history_images": record("images"),
        "render_message_artifacts": record("artifacts"),
        "render_history_visualizations": record("visualizations"),
        "render_history_delete": record("delete"),
        "question_has_answer": lambda _index, message: message.get("id") in {1, 11},
        "normalize_latex": lambda text: "normalized:" + text,
    }
    exec(compile(ast.Module(body=functions, type_ignores=[]), str(APP_SOURCE), "exec"), namespace)
    return namespace


MESSAGES = (
    {"id": 11, "role": "user", "content": "原问题"},
    {"id": 12, "role": "assistant", "content": "原回答", "_has_artifacts": True,
     "parent_message_id": 11},
    {"id": 13, "role": "user", "content": "尚未回答的问题"},
)
OLD_MESSAGES = (
    {"id": 1, "role": "user", "content": "更早的问题"},
    {"id": 2, "role": "assistant", "content": "更早的回答", "_has_artifacts": True,
     "parent_message_id": 1},
)
ALL_MESSAGES = (*OLD_MESSAGES, *MESSAGES)


def test_exam_history_is_collapsed_and_height_bounded_with_stable_keys():
    ui = RecordingUI(messages=ALL_MESSAGES)
    load_renderers(ui)["render_workspace_history"]("teaching_exam")
    expander = next(event for event in ui.events if event[0] == "expander")
    container = next(event for event in ui.events if event[0] == "container")
    assert expander[1] == ("历史对话与文件",)
    assert expander[2]["expanded"] is False
    assert expander[2]["key"] == "exam_history_panel"
    assert container[2]["height"] == 480
    assert container[2]["key"] == "exam_history_scroll"
    assert ui.events.index(expander) < ui.events.index(container)
    hints = " ".join(str(event[1]) for event in ui.events if event[0] == "caption")
    assert "下载" in hints and "引用" in hints


def test_pending_delete_confirmation_expands_exam_history():
    ui = RecordingUI(messages=ALL_MESSAGES, pending="message-2")
    load_renderers(ui)["render_workspace_history"]("teaching_exam")
    assert next(event for event in ui.events if event[0] == "expander")[2]["expanded"] is True


def test_empty_exam_history_does_not_show_an_empty_panel():
    ui = RecordingUI()
    load_renderers(ui)["render_workspace_history"]("teaching_exam")
    assert not any(event[0] in {"expander", "container", "chat_message"} for event in ui.events)


def test_older_history_can_still_be_loaded_when_current_page_is_empty():
    ui = RecordingUI(has_more=True)
    load_renderers(ui)["render_workspace_history"]("teaching_exam")
    assert any(event[0] == "expander" for event in ui.events)
    assert any(event[0] == "button" and event[2]["key"] == "load_earlier_history"
               for event in ui.events)


@pytest.mark.parametrize("mode", ["assistant", "teaching_discussion"])
def test_other_workspaces_keep_unwrapped_chat_history(mode):
    ui = RecordingUI(messages=MESSAGES)
    load_renderers(ui)["render_workspace_history"](mode)
    assert not any(event[0] in {"expander", "container", "artifacts"} for event in ui.events)
    assert [event[1][0] for event in ui.events if event[0] == "chat_message"] == [
        "user", "assistant", "user",
    ]


def test_history_preserves_order_indices_quotes_attachments_and_artifact_controls():
    ui = RecordingUI(messages=ALL_MESSAGES)
    renderers = load_renderers(ui)
    renderers["render_workspace_history"]("teaching_exam")
    renderers["render_latest_exam_turn"]("teaching_exam")
    for renderer in ("quote", "images", "visualizations"):
        assert [event[1][0]["id"] for event in ui.events if event[0] == renderer] == [1, 2, 11, 12, 13]
    artifacts = [event for event in ui.events if event[0] == "artifacts"]
    assert [event[1][0]["id"] for event in artifacts] == [2, 12]
    assert not artifacts[0][2].get("auto_load", False)
    assert artifacts[1][2]["auto_load"] is True
    assert [(event[1][0]["id"], event[1][1]) for event in ui.events if event[0] == "delete"] == [
        (2, 1), (12, 3), (13, 4),
    ]
    assert [event[1][0] for event in ui.events if event[0] == "markdown"] == [
        "normalized:" + message["content"] for message in ALL_MESSAGES
    ]


@pytest.mark.parametrize(("messages", "expected_start"), [
    ((), 0),
    (({"role": "user"},), 0),
    (({"role": "user"}, {"role": "user"}), 1),
    (OLD_MESSAGES, 0),
    (ALL_MESSAGES, 2),
    ((*OLD_MESSAGES, {"role": "user", "id": 9}), 0),
    ((*OLD_MESSAGES, {"role": "assistant", "content": "孤立回答", "parent_message_id": 99}), 2),
    ((*OLD_MESSAGES, {"role": "user", "id": 9},
      {"role": "assistant", "parent_message_id": 99}), 3),
    ((*OLD_MESSAGES, {"role": "user", "id": 9}, {"role": "assistant"}), 2),
    ((*OLD_MESSAGES, {"role": "user", "id": 9}, {"role": "user", "id": 10},
      {"role": "assistant", "parent_message_id": 9}), 2),
    ((*OLD_MESSAGES, {"role": "user", "id": 9},
      {"role": "assistant", "parent_message_id": "9"}), 2),
])
def test_latest_turn_boundary_keeps_paired_question_and_trailing_pending_messages(messages, expected_start):
    assert load_renderers(RecordingUI())["latest_exam_turn_start"](messages) == expected_start


def test_only_old_turns_are_collapsed_latest_turn_is_visible_without_duplicate_rendering():
    ui = RecordingUI(messages=ALL_MESSAGES)
    renderers = load_renderers(ui)
    renderers["render_workspace_history"]("teaching_exam")
    assert [event[1][0]["id"] for event in ui.events if event[0] == "quote"] == [1, 2]
    previous_events = len(ui.events)
    renderers["render_latest_exam_turn"]("teaching_exam")
    current_events = ui.events[previous_events:]
    assert [event[1][0]["id"] for event in current_events if event[0] == "quote"] == [11, 12, 13]
    assert not any(event[0] in {"expander", "container"} for event in current_events)


def test_first_exam_result_remains_visible_and_has_no_empty_history_panel():
    ui = RecordingUI(messages=MESSAGES)
    renderers = load_renderers(ui)
    renderers["render_workspace_history"]("teaching_exam")
    assert not any(event[0] in {"chat_message", "expander"} for event in ui.events)
    renderers["render_latest_exam_turn"]("teaching_exam")
    assert [event[1][0]["id"] for event in ui.events if event[0] == "quote"] == [11, 12, 13]


@pytest.mark.parametrize("mode", ["assistant", "teaching_discussion"])
def test_latest_exam_result_helper_does_not_duplicate_other_modes(mode):
    ui = RecordingUI(messages=MESSAGES)
    load_renderers(ui)["render_latest_exam_turn"](mode)
    assert ui.events == []


def test_sliced_history_preserves_original_message_indices_and_can_disable_pagination():
    ui = RecordingUI(messages=ALL_MESSAGES, has_more=True)
    load_renderers(ui)["render_chat_history"](
        "teaching_exam", start_index=2, end_index=4, show_pagination=False,
        auto_load_artifacts=True,
    )
    assert not any(event[0] == "button" for event in ui.events)
    assert [event[1][0]["id"] for event in ui.events if event[0] == "quote"] == [11, 12]
    assert [(event[1][0]["id"], event[1][1]) for event in ui.events if event[0] == "delete"] == [(12, 3)]


def test_new_messages_after_previous_result_move_only_previous_turn_to_history():
    ui = RecordingUI(messages=ALL_MESSAGES[:-1])
    renderers = load_renderers(ui)
    ui.session_state.messages.extend([
        {"role": "user", "id": 21, "content": "新命题任务"},
        {"role": "assistant", "id": 22, "content": "新生成文件", "parent_message_id": 21},
    ])
    renderers["render_workspace_history"]("teaching_exam")
    old_ids = [event[1][0]["id"] for event in ui.events if event[0] == "quote"]
    assert old_ids == [1, 2, 11, 12]
    ui.events.clear()
    renderers["render_latest_exam_turn"]("teaching_exam")
    assert [event[1][0]["id"] for event in ui.events if event[0] == "quote"] == [21, 22]


def test_pagination_loads_once_and_reruns_before_rendering_old_page():
    ui = RecordingUI(messages=MESSAGES, has_more=True, load_clicked=True)
    with pytest.raises(RerunRequested):
        load_renderers(ui)["render_workspace_history"]("teaching_exam")
    assert sum(event[0] == "load_earlier_history" for event in ui.events) == 1
    assert not any(event[0] == "chat_message" for event in ui.events)


def test_pagination_is_disabled_while_a_model_answer_is_running():
    ui = RecordingUI(messages=MESSAGES, has_more=True, in_progress=True, load_clicked=True)
    load_renderers(ui)["render_workspace_history"]("teaching_exam")
    assert next(event for event in ui.events if event[0] == "button")[2]["disabled"] is True
    assert not any(event[0] in {"load_earlier_history", "rerun"} for event in ui.events)


def test_anonymous_history_has_no_database_pagination_button():
    ui = RecordingUI(messages=MESSAGES, has_more=True, user_id=None)
    load_renderers(ui)["render_workspace_history"]("teaching_exam")
    assert not any(event[0] == "button" for event in ui.events)


def test_history_and_quote_slots_precede_form_but_form_executes_before_history_reruns():
    tree = ast.parse(APP_SOURCE.read_text(encoding="utf-8"))
    assignments = {
        target.id: node for node in tree.body if isinstance(node, ast.Assign)
        for target in node.targets if isinstance(target, ast.Name)
    }
    slots = ("history_container", "quote_container")
    for slot in slots:
        creation = assignments[slot].value
        assert isinstance(creation, ast.Call)
        assert ast.unparse(creation.func) == "st.container"
    assert assignments[slots[0]].lineno < assignments[slots[1]].lineno
    assert assignments[slots[1]].lineno < assignments["exam_form_submission"].lineno
    filled_slots = {
        item.context_expr.id: node for node in tree.body if isinstance(node, ast.With)
        for item in node.items if isinstance(item.context_expr, ast.Name)
    }
    for slot in slots:
        assert assignments["exam_form_submission"].lineno < filled_slots[slot].lineno
        assert filled_slots[slot].end_lineno < assignments["voice_commit"].lineno
    history_calls = [node for node in ast.walk(filled_slots[slots[0]])
                     if isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
                     and node.func.id == "render_workspace_history"]
    assert len(history_calls) == 1
    assert "selected_quote" in ast.unparse(filled_slots[slots[1]])
    latest_calls = [node for node in tree.body if isinstance(node, ast.Expr)
                    and isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name)
                    and node.value.func.id == "render_latest_exam_turn"]
    assert len(latest_calls) == 1
    assert assignments["exam_form_submission"].lineno < latest_calls[0].lineno
    assert latest_calls[0].lineno < assignments["voice_commit"].lineno
    assert assignments["voice_commit"].lineno < assignments["typed_input"].lineno
    form = assignments["exam_form_submission"].value
    assert isinstance(form, ast.IfExp)
    assert isinstance(form.orelse, ast.Constant) and form.orelse.value is None
    assert "PORTAL_TEACHING_EXAM" in ast.unparse(form.test)


def test_actual_history_panel_keeps_download_and_quote_controls_without_losing_form_values():
    # Execute only layout functions, not the full app (which loads databases/models).
    app = AppTest.from_string(f'''
import ast
from pathlib import Path
import streamlit as st
from exam_form import render_exam_form
PORTAL_TEACHING_EXAM = "teaching_exam"
st.session_state.setdefault("messages", [
    {{"id": 11, "role": "user", "content": "历史问题"}},
    {{"id": 12, "role": "assistant", "content": "历史答案", "parent_message_id": 11}},
    {{"id": 21, "role": "user", "content": "最近问题"}},
    {{"id": 22, "role": "assistant", "content": "最近答案", "parent_message_id": 21}},
])
st.session_state.setdefault("user_id", 7)
st.session_state.setdefault("_history_has_more", False)
st.session_state.setdefault("_answer_in_progress", False)
def render_quoted_reference(message): pass
def render_history_images(message): pass
def render_history_visualizations(message): pass
def normalize_latex(text): return text
def question_has_answer(index, message): return False
def render_message_artifacts(message, *, auto_load=False):
    st.download_button("下载 main.pdf", b"%PDF-test", file_name="main.pdf",
                       key="download_" + str(message["id"]), on_click="ignore")
def render_history_delete(message, index):
    if st.button("引用回答", key="quote_test_" + str(message["id"])):
        st.session_state["quoted"] = message["content"]
        st.rerun()
tree = ast.parse(Path({str(APP_SOURCE)!r}).read_text(encoding="utf-8"))
nodes = [node for node in tree.body if isinstance(node, ast.FunctionDef)
         and node.name in {{"latest_exam_turn_start", "render_chat_history", "render_workspace_history", "render_latest_exam_turn"}}]
exec(compile(ast.Module(body=nodes, type_ignores=[]), "history-test", "exec"), globals())
history_container = st.container()
quote_container = st.container()
submission = render_exam_form()
with history_container:
    render_workspace_history(PORTAL_TEACHING_EXAM)
with quote_container:
    if st.session_state.get("quoted"):
        st.caption("下一条消息将引用：" + st.session_state["quoted"])
render_latest_exam_turn(PORTAL_TEACHING_EXAM)
if submission is not None:
    st.session_state["submitted_question"] = submission.question
''').run()
    assert not app.exception
    assert len(app.get("expander")) == 1
    assert app.get("expander")[0].proto.label == "历史对话与文件"
    assert app.get("expander")[0].proto.expanded is False
    assert len(app.get("download_button")) == 2
    assert len(app.get("expander")[0].get("download_button")) == 1
    assert not any(item.value == "最近答案" for item in app.get("expander")[0].get("markdown"))
    app.text_input(key="exam_form_year").set_value("2026-2027")
    app.selectbox(key="exam_form_term").set_value("第一学期")
    app.selectbox(key="exam_form_course").set_value("大学物理1")
    app.text_input(key="exam_form_name").set_value("期末考试")
    app.run()
    app.button(key="quote_test_12").click().run()
    assert not app.exception
    assert app.session_state["quoted"] == "历史答案"
    assert app.text_input(key="exam_form_year").value == "2026-2027"
    assert len(app.get("download_button")) == 2
    assert len(app.get("expander")[0].get("download_button")) == 1
    app.button(key="quote_test_22").click().run()
    assert not app.exception
    assert app.session_state["quoted"] == "最近答案"
    assert app.text_input(key="exam_form_year").value == "2026-2027"
    next(button for button in app.button if button.label == "提交命题任务").click().run()
    assert not app.exception
    assert "2026-2027学年第一学期" in app.session_state["submitted_question"]
