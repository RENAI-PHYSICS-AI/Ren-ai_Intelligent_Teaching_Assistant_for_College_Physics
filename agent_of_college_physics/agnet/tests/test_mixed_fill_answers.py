"""Each fill blank accepts its own answer type, independently of its peer."""

import json
import sys
from pathlib import Path
from unittest.mock import patch

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm
from exam_blueprint import (
    ExamBlueprintError,
    _normalize_fill_answer,
    blueprint_to_dict,
    parse_exam_blueprint,
)
from test_exam_figures_units import illustrated_blueprint_data
from test_exam_structured_fallback import EXAM_REQUEST, setting_value, stream_response


@pytest.mark.parametrize("first, second", [
    ("2", "a"), ("a", "2"),
    ("-3.5e-3", "ω"), ("ω", "-3.5e-3"),
    ("1/2", "v₀"), ("v₀", "1/2"),
    ("2", "mv^2/2"), ("mv^2/2", "2"),
    ("a", "2π/T"), ("2π/T", "a"),
    ("0", "qU"), ("qU", "0"),
    ("√2", "b"), ("b", "√2"),
])
def test_each_blank_accepts_an_independent_answer_type(first, second):
    data = illustrated_blueprint_data()
    question = data["questions"][10]
    question["answer"] = f"{first}；{second}"
    # Different units are positional metadata, not a common answer-type rule.
    question["fill_units"] = ["m/s", "J"]
    parsed = parse_exam_blueprint(json.dumps(data, ensure_ascii=False))
    assert parsed.questions[10].answer == question["answer"]
    assert list(parsed.questions[10].fill_units) == ["m/s", "J"]
    assert blueprint_to_dict(parsed) == data


@pytest.mark.parametrize("raw, expected", [
    ("$2$；$a$", "2；a"),
    ("$a$；$2$", "a；2"),
    ("(2)；(a)", "(2)；(a)"),
    ("2，a", "2；a"),
    ("a、-2.5e-3", "a；-2.5e-3"),
])
def test_unambiguous_mixed_answer_presentation(raw, expected):
    assert _normalize_fill_answer(raw, 11) == expected


@pytest.mark.parametrize("raw, blank_number", [
    ("答案为2；a", 1),
    ("2；答案为a", 2),
    ("2；3米", 2),
])
def test_invalid_answer_reports_its_own_blank(raw, blank_number):
    with pytest.raises(ExamBlueprintError, match=f"第 11 题第 {blank_number} 空"):
        _normalize_fill_answer(raw, 11)


@pytest.mark.parametrize("answers, units", [
    (["2", "a"], ["m/s", "无量纲"]),
    (["a", "2"], ["无量纲", "J"]),
    (["-3.5e-3", "mv^2/2"], ["m", "J"]),
])
def test_bounded_repair_preserves_mixed_answers_and_unit_order(answers, units):
    data = illustrated_blueprint_data()
    data["questions"][10]["answer"] = f"第一空：{answers[0]}；第二空：{answers[1]}"
    data["questions"][10]["fill_units"] = units
    payload = {
        "choice_repairs": [],
        "fill_stem_repairs": [],
        "fill_answer_repairs": [{"number": 11, "answers": answers}],
    }
    responses = [stream_response(json.dumps(value, ensure_ascii=False))
                 for value in (data, payload)]
    with patch.object(llm, "setting", side_effect=setting_value), \
            patch.object(llm, "_request_verify", return_value=False), \
            patch.object(llm.requests, "post", side_effect=responses) as post:
        result = "".join(llm.stream_answer(EXAM_REQUEST, "", [], agent_mode="teaching_exam"))
    assert post.call_count == 2
    data["questions"][10]["answer"] = "；".join(answers)
    assert blueprint_to_dict(parse_exam_blueprint(result)) == data
