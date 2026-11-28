from unittest.mock import patch
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm
from model_queue import ModelQueueError
from test_teacher_exam import SETTINGS, stream_response


def broker_settings(name, default=""):
    overrides = {
        "PHYSICS_MODEL_BROKER_URL": "http://127.0.0.1:8605",
        "PHYSICS_MODEL_BROKER_INTERNAL_KEY": "internal-test-key",
        "PHYSICS_EXAM_API_KEY": "must-not-be-used",
    }
    return overrides.get(name, SETTINGS.get(name, default))


def test_teacher_chat_uses_broker_and_current_batch_lease():
    with (
        patch.object(llm, "setting", side_effect=broker_settings),
        patch.object(llm, "current_lease_headers", return_value={"X-Model-Lease": "test-lease"}) as lease,
        patch.object(llm.requests, "Session") as session,
    ):
        client = session.return_value.__enter__.return_value
        client.post.return_value = stream_response()
        result = "".join(llm.stream_answer("什么是动量？", "", [], agent_mode="teaching_exam", generate_exam_artifacts=False))
    assert result == "完成"
    post = client.post
    assert post.call_args.args[0] == "http://127.0.0.1:8605/v1/chat/completions"
    assert post.call_args.kwargs["headers"]["Authorization"] == "Bearer internal-test-key"
    assert post.call_args.kwargs["headers"]["X-Model-Lease"] == "test-lease"
    assert lease.call_count >= 2  # initial admission and actual model request
    assert client.trust_env is False
    assert post.call_args.kwargs["allow_redirects"] is False


def test_broker_failure_never_falls_back_to_raw_deepseek():
    with (
        patch.object(llm, "setting", side_effect=broker_settings),
        patch.object(llm, "current_lease_headers", side_effect=ModelQueueError("expired")),
        patch.object(llm.requests, "post") as post,
        pytest.raises(ModelQueueError),
    ):
        list(llm.stream_answer("什么是动量？", "", [], agent_mode="teaching_exam", generate_exam_artifacts=False))
    post.assert_not_called()


def test_student_model_does_not_use_exam_broker_or_private_lease():
    with (
        patch.object(llm, "setting", side_effect=broker_settings),
        patch.object(llm, "current_lease_headers") as lease,
        patch.object(llm.requests, "post", return_value=stream_response()) as post,
    ):
        assert "".join(llm.stream_answer("什么是动量？", "", [])) == "完成"
    lease.assert_not_called()
    assert post.call_args.args[0] == SETTINGS["PHYSICS_BASE_URL"] + "/chat/completions"
    assert "X-Model-Lease" not in post.call_args.kwargs["headers"]
