"""Teacher-only text/vision routing must not leak keys or change student paths."""
import ast
from pathlib import Path
from unittest.mock import patch

import pytest

from test_llm_model_routing import SETTINGS, FakeResponse, stream_response, json_response
import llm
from model_queue import FairSingleSlotQueue

APP = Path(__file__).resolve().parents[1]
TEACHER = {
    **SETTINGS,
    "PHYSICS_API_KEY": "student-secret-do-not-forward",
    "PHYSICS_EXAM_API_KEY": "old-exam-secret-do-not-forward",
    "PHYSICS_MODEL_BROKER_URL": "http://127.0.0.1:8605",
    "PHYSICS_MODEL_BROKER_INTERNAL_KEY": "internal-secret-do-not-forward",
    "PHYSICS_TEACHER_BASE_URL": "http://teacher.example/v1",
    "PHYSICS_TEACHER_MODEL": "Qwen3.8-27B",
    "PHYSICS_TEACHER_CONTEXT_WINDOW": "262144",
}


def settings(name, default=""):
    return TEACHER.get(name, default)


@pytest.mark.parametrize("mode", ["assistant", "teaching_exam", "teaching_discussion"])
def test_both_teacher_portals_use_qwen_for_vision_and_dialogue(mode):
    with (
        patch.object(llm, "setting", side_effect=settings),
        patch.object(llm.requests, "Session") as session,
        patch.object(llm.requests, "post") as student_post,
        patch.object(llm, "current_lease_headers") as old_lease,
    ):
        client = session.return_value.__enter__.return_value
        client.post.side_effect = [json_response("图片文字：速度为2m/s"), stream_response("回答正确")]
        answer = "".join(llm.stream_answer(
            "读图并回答", "", [], images=[{"data": b"test-image", "mime": "image/png"}],
            agent_mode=mode, teacher_identity=True, generate_exam_artifacts=False))
    assert answer == "回答正确"
    student_post.assert_not_called()
    old_lease.assert_not_called()
    assert client.trust_env is False
    assert len(client.post.call_args_list) == 2
    for call in client.post.call_args_list:
        assert call.args[0] == "http://teacher.example/v1/chat/completions"
        assert call.kwargs["json"]["model"] == "Qwen3.8-27B"
        assert "Authorization" not in call.kwargs["headers"]
        assert "X-Model-Lease" not in call.kwargs["headers"]
        assert call.kwargs["allow_redirects"] is False
    first, second = client.post.call_args_list
    assert first.kwargs["json"]["messages"][-1]["content"][-1]["type"] == "image_url"
    assert "速度为2m/s" in second.kwargs["json"]["messages"][-1]["content"]
    assert not second.kwargs["json"]["messages"][-1]["content"].endswith("/no_think")


def test_students_still_use_mimo_for_both_stages():
    with (
        patch.object(llm, "setting", side_effect=settings),
        patch.object(llm.requests, "post", side_effect=[json_response("识别"), stream_response()]) as post,
        patch.object(llm.requests, "Session") as teacher_session,
    ):
        list(llm.stream_answer("识图", "", [], images=[{"data": b"image"}]))
    teacher_session.assert_not_called()
    for call in post.call_args_list:
        assert call.args[0] == SETTINGS["PHYSICS_BASE_URL"] + "/chat/completions"
        assert call.kwargs["json"]["model"] == "mimo-vl-local-prod"
        assert call.kwargs["headers"]["Authorization"] == "Bearer student-secret-do-not-forward"


def test_missing_teacher_endpoint_is_fail_closed():
    with (
        patch.object(llm, "setting", side_effect=lambda name, default="": "" if name == "PHYSICS_TEACHER_BASE_URL" else settings(name, default)),
        patch.object(llm.requests, "post") as post,
        patch.object(llm.requests, "Session") as session,
        pytest.raises(RuntimeError, match="PHYSICS_TEACHER_BASE_URL"),
    ):
        list(llm.stream_answer("问题", "", [], teacher_identity=True))
    post.assert_not_called()
    session.assert_not_called()


@pytest.mark.parametrize("images", [None, [{"data": b"image"}]])
def test_teacher_redirects_are_rejected(images):
    with (
        patch.object(llm, "setting", side_effect=settings),
        patch.object(llm.requests, "Session") as session,
        pytest.raises(RuntimeError, match="重定向"),
    ):
        session.return_value.__enter__.return_value.post.return_value = FakeResponse(status=302)
        list(llm.stream_answer("问题", "", [], images=images, teacher_identity=True))


def test_teacher_key_is_independent_and_context_limit_is_256k():
    def keyed(name, default=""):
        return "teacher-key" if name == "PHYSICS_TEACHER_API_KEY" else settings(name, default)
    with (
        patch.object(llm, "setting", side_effect=keyed),
        patch.object(llm.requests, "Session") as session,
        patch.object(llm, "_history_for_context", return_value=[]) as history,
    ):
        client = session.return_value.__enter__.return_value
        client.post.return_value = stream_response()
        list(llm.stream_answer("问题", "", [], teacher_identity=True))
    assert client.post.call_args.kwargs["headers"]["Authorization"] == "Bearer teacher-key"
    assert history.call_args.kwargs["context_window_setting"] == "PHYSICS_TEACHER_CONTEXT_WINDOW"


def test_teacher_queue_selects_local_fifo_without_touching_deepseek_broker():
    tree = ast.parse((APP / "app.py").read_text(encoding="utf-8"))
    nodes = [node for node in tree.body if isinstance(node, ast.FunctionDef)
             and node.name in {"exam_generation_queue", "_bounded_queue_setting"}]
    for node in nodes:
        node.decorator_list = []
    def reject_remote(*args):
        raise AssertionError("Qwen teacher calls must not reserve the DeepSeek slot")
    namespace = {"setting": settings, "FairSingleSlotQueue": FairSingleSlotQueue,
                 "RemoteSingleSlotQueue": reject_remote}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), "app.py", "exec"), namespace)
    assert isinstance(namespace["exam_generation_queue"](), FairSingleSlotQueue)
    source = (APP / "app.py").read_text(encoding="utf-8")
    assert "teacher_model_identity = is_verified_teacher(account_state)" in source
    assert "teacher_identity=teacher_model_identity" in source


def test_full_exam_uses_qwen_structured_output_and_teacher_context():
    from test_exam_blueprint import valid_blueprint_json
    with (
        patch.object(llm, "setting", side_effect=settings),
        patch.object(llm.requests, "Session") as session,
        patch.object(llm, "_history_for_context", return_value=[]) as history,
        patch.object(llm, "current_lease_headers") as old_lease,
    ):
        client = session.return_value.__enter__.return_value
        client.post.return_value = stream_response(valid_blueprint_json())
        result = "".join(llm.stream_answer(
            "生成2025-2026学年第二学期大学物理1补考试卷，考试日期2026年8月", "", [],
            agent_mode="teaching_exam", teacher_identity=True, generate_exam_artifacts=True))
    assert result
    assert client.post.call_args.kwargs["json"]["model"] == "Qwen3.8-27B"
    assert all(call.kwargs["context_window_setting"] == "PHYSICS_TEACHER_CONTEXT_WINDOW"
               for call in history.call_args_list)
    old_lease.assert_not_called()
