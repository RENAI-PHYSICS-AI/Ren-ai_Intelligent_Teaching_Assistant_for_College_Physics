import copy
import json
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm
from exam_blueprint import EXAM_BLUEPRINT_JSON_SCHEMA, ExamBlueprintError, TargetedExamRepairPlan, parse_exam_blueprint
from test_exam_blueprint import valid_blueprint_data, valid_blueprint_json
from test_teacher_qwen_routing import settings
from test_llm_model_routing import stream_response


def strip_unique(value):
    if isinstance(value, dict):
        return {key: strip_unique(child) for key, child in value.items() if key != "uniqueItems"}
    if isinstance(value, list):
        return [strip_unique(child) for child in value]
    return value


@pytest.mark.parametrize("schema", [
    EXAM_BLUEPRINT_JSON_SCHEMA,
    llm._choice_option_repair_schema((SimpleNamespace(number=1),)),
    llm._targeted_exam_repair_schema(TargetedExamRepairPlan(
        choice_repairs=(SimpleNamespace(number=1),), fill_stem_repairs=(), diagram_repairs=(), fill_answer_repairs=())),
])
def test_wire_schema_omits_only_unique_items_without_mutating_canonical_schema(schema):
    payload = {"model": "teacher", "response_format": {"type": "json_schema", "json_schema": {
        "name": "test", "strict": True, "schema": schema,
    }}}
    before = copy.deepcopy(payload)
    adjusted = llm._teacher_schema_payload(payload)
    assert payload == before
    assert adjusted == strip_unique(before)
    assert '"uniqueItems"' in json.dumps(payload)
    assert '"uniqueItems"' not in json.dumps(adjusted)


def test_duplicate_choices_still_fail_local_validation():
    data = valid_blueprint_data()
    data["questions"][0]["options"][1] = data["questions"][0]["options"][0]
    with pytest.raises(ExamBlueprintError, match="重复选项"):
        parse_exam_blueprint(json.dumps(data, ensure_ascii=False))


def test_real_teacher_request_uses_compatible_schema_without_an_extra_generation():
    with patch.object(llm, "setting", side_effect=settings), patch.object(llm.requests, "Session") as session:
        client = session.return_value.__enter__.return_value
        client.post.return_value = stream_response(valid_blueprint_json())
        result = "".join(llm.stream_answer(
            "生成2025-2026学年第二学期大学物理1补考试卷，考试日期2026年8月", "", [],
            agent_mode="teaching_exam", teacher_identity=True, generate_exam_artifacts=True,
        ))
    assert result
    assert client.post.call_count == 1
    schema = client.post.call_args.kwargs["json"]["response_format"]["json_schema"]["schema"]
    assert schema == strip_unique(EXAM_BLUEPRINT_JSON_SCHEMA)
    assert EXAM_BLUEPRINT_JSON_SCHEMA["properties"]["questions"]["items"]["properties"]["options"]["uniqueItems"] is True


def test_api_error_does_not_echo_upstream_secrets_or_prompt_text():
    with pytest.raises(RuntimeError) as error:
        llm._raise_model_api_error({"error": {"code": 500, "message": "Bearer secret-key /home/private/private-question"}})  # portable-path-test-fixture
    assert "secret-key" not in str(error.value)
    assert "/home/private" not in str(error.value)  # portable-path-test-fixture
    assert "500" in str(error.value)
