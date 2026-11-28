"""Option deduplication must preserve information that changes a physics formula."""
from __future__ import annotations

import json
from pathlib import Path
import sys

import pytest


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from exam_blueprint import (
    ExamBlueprintError,
    _duplicate_option_groups,
    _option_key,
    apply_choice_option_repairs,
    choice_option_repair_specs,
    parse_exam_blueprint,
)
from test_exam_blueprint import valid_blueprint_data


# These expressions differ in syntax carrying physical/mathematical meaning.
# This is deliberately not a symbolic-equivalence or algebra-simplification test.
DISTINCT_OPTIONS = (
    ("F=ma", "F=-ma"),
    ("v0", "-v0"),
    ("v0", "−v0"),
    ("r^2", "r_2"),
    ("2/3", "23"),
    ("0.5", "05"),
    ("m", "M"),
    ("ω", "α"),
    ("ω", "Ω"),
    ("v²", "v₂"),
    ("v²", "v2"),
    ("v₂", "v2"),
    ("v^2", "v2"),
    ("v_2", "v2"),
    ("(x+y)", "x+y"),
    ("x/(y+z)", "x/y+z"),
    ("dU=δQ-δW", "dU=δQ+δW"),
    ("dU=δQ-δW", "du=δQ-δW"),
    ("F<0", "F>0"),
    ("F<0", "F≤0"),
    ("F≤0", "F≥0"),
    ("F=0", "F≠0"),
    ("F=0", "F!=0"),
    ("1,2", "12"),
    ("n!", "n"),
    ("n！", "n"),
    ("f'", "f"),
    ("|x|", "x"),
    ("(A+B)", "+B"),
    ("A.5", "5"),
    ("A:B", "B"),
)

FORMATTING_DUPLICATES = (
    ("A. 动量守恒！", "B、动 量守恒。"),
    ("A. F=ma", "B: F = ma。"),
    ("A．ω²", "D）ω²"),
    ("选项A：m/M", "选项B： m / M"),
    ("A. 合外力为零", "C、合外力为零；"),
    ("(A) F=ma", "B. F=ma"),
    ("（A） 动量守恒", "D）动量守恒。"),
)


@pytest.mark.parametrize(("left", "right"), DISTINCT_OPTIONS)
def test_different_physics_notation_never_collapses_to_one_option(left, right):
    assert _option_key(left) != _option_key(right)
    assert _duplicate_option_groups((left, right)) == ()


@pytest.mark.parametrize(("left", "right"), FORMATTING_DUPLICATES)
def test_labels_whitespace_and_chinese_sentence_endings_do_not_forge_distinct_options(left, right):
    assert _option_key(left) == _option_key(right)
    assert _duplicate_option_groups((left, right)) == ((0, 1),)


def test_equivalence_groups_preserve_original_indices_and_multiple_real_duplicate_pairs():
    options = ("A. F = ma", "B. F=-ma", "C、F=ma。", "D、F = -ma。")
    assert _duplicate_option_groups(options) == ((0, 2), (1, 3))


@pytest.mark.parametrize("options", [
    ("v²", "v₂", "v2", "-v²"),
    ("v^2", "v_2", "v2", "-v^2"),
    ("m", "M", "ω", "Ω"),
])
def test_unicode_scripts_plain_digits_and_case_remain_four_distinct_choices(options):
    assert _duplicate_option_groups(options) == ()


def encode(data):
    return json.dumps(data, ensure_ascii=False)


@pytest.mark.parametrize(("left", "right"), DISTINCT_OPTIONS)
def test_full_exam_parser_accepts_math_distinctions_without_requesting_repairs(left, right):
    data = valid_blueprint_data()
    options = [left, right, "其余选项甲", "其余选项乙"]
    data["questions"][2]["options"] = options
    raw = encode(data)
    parsed = parse_exam_blueprint(raw)
    assert parsed.questions[2].options == tuple(options)
    assert choice_option_repair_specs(raw) == ()


@pytest.mark.parametrize(("left", "right"), FORMATTING_DUPLICATES)
def test_full_exam_parser_still_rejects_real_formatted_duplicates(left, right):
    data = valid_blueprint_data()
    data["questions"][2]["options"] = [left, right, "其余选项甲", "其余选项乙"]
    raw = encode(data)
    with pytest.raises(ExamBlueprintError, match="第 3 题存在重复选项"):
        parse_exam_blueprint(raw)
    specs = choice_option_repair_specs(raw)
    assert [spec.number for spec in specs] == [3]


def test_local_repair_can_replace_actual_duplicate_with_a_distinct_negative_formula():
    data = valid_blueprint_data()
    data["questions"][0]["options"] = ["F=ma", "F = ma。", "F=0", "F=2ma"]
    raw = encode(data)
    with pytest.raises(ExamBlueprintError, match="第 1 题存在重复选项"):
        parse_exam_blueprint(raw)
    specs = choice_option_repair_specs(raw)
    assert len(specs) == 1
    assert specs[0].editable_labels == ("B",)
    repaired = apply_choice_option_repairs(raw, encode({
        "repairs": [{"number": 1, "options": ["F=ma", "F=-ma", "F=0", "F=2ma"]}],
    }))
    assert repaired.questions[0].options == ("F=ma", "F=-ma", "F=0", "F=2ma")
    assert repaired.questions[0].answer == data["questions"][0]["answer"]
    assert repaired.questions[0].analysis == data["questions"][0]["analysis"]
    original = parse_exam_blueprint(encode(valid_blueprint_data()))
    assert repaired.questions[1:] == original.questions[1:]


def test_local_repair_cannot_disguise_duplicate_as_label_spacing_or_punctuation():
    data = valid_blueprint_data()
    data["questions"][0]["options"] = ["F=ma", "F=ma", "F=0", "F=2ma"]
    with pytest.raises(ExamBlueprintError, match="第 1 题存在重复选项"):
        apply_choice_option_repairs(encode(data), encode({
            "repairs": [{"number": 1, "options": ["F=ma", "B、F = ma。", "F=0", "F=2ma"]}],
        }))


def test_real_duplicate_math_repair_leaves_case_and_greek_distractors_locked():
    data = valid_blueprint_data()
    data["questions"][0]["options"] = ["ω", "ω。", "Ω", "α"]
    raw = encode(data)
    spec, = choice_option_repair_specs(raw)
    assert spec.editable_labels == ("B",)
    assert spec.locked_labels == ("A", "C", "D")
    repaired = apply_choice_option_repairs(raw, encode({
        "repairs": [{"number": 1, "options": ["ω", "-ω", "Ω", "α"]}],
    }))
    assert repaired.questions[0].options == ("ω", "-ω", "Ω", "α")
