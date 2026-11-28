"""Math-safe duplicate-option repair prompts and bounded retry feedback."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import llm
from exam_blueprint import (
    ChoiceOptionRepairSpec,
    ExamBlueprintError,
    TargetedExamRepairPlan,
)


def repair_spec() -> ChoiceOptionRepairSpec:
    return ChoiceOptionRepairSpec(
        number=3,
        stem="选择正确的物理关系。",
        options=(r"$F=ma$", r"$F=-ma$", r"$F=-ma$", r"$F=\mu_0 ma$"),
        answer="A",
        analysis="正确选项为 A。",
        editable_labels=("C",),
        keeper_labels=("B",),
        locked_labels=("A", "B", "D"),
    )


@pytest.mark.parametrize("targeted", [False, True])
def test_local_repair_prompt_preserves_mathematical_meaning(targeted):
    spec = repair_spec()
    messages = (
        llm._targeted_exam_repair_messages(TargetedExamRepairPlan((spec,), ()))
        if targeted else llm._choice_option_repair_messages((spec,))
    )
    system = messages[0]["content"]
    assert "忽略大小写" not in system
    assert "空格、标点" not in system
    for instruction in (
        "必须保留并区分", "大小写", "正负号", "运算符", "上下标",
        "括号", "希腊字母", "F=ma 与 F=-ma", "r^2 与 r_2",
        "不能作为重复项合并", "无数学含义的中文句读",
        "editable_labels", "locked_labels",
    ):
        assert instruction in system
    data = json.loads(messages[1]["content"].split("\n", 1)[1])
    item = data["choice_repairs"][0] if targeted else data[0]
    assert item["options"] == dict(zip("ABCD", spec.options))
    assert item["editable_labels"] == ["C"]
    assert item["locked_labels"] == ["A", "B", "D"]
    assert item["fixed_answer"] == "A"
    assert item["analysis"] == spec.analysis


def test_duplicate_label_groups_remain_retryable_and_reach_feedback():
    message = "第 3 题存在重复选项。重复标签组：A/B、C/D。"
    error = ExamBlueprintError(message)
    base = llm._choice_option_repair_messages((repair_spec(),))
    previous = '{"repairs":[{"number":3,"options":["x","x","y","y"]}]}'
    feedback = llm._local_repair_retry_messages(base, error, previous)
    assert llm._retryable_local_repair_error(error)
    assert feedback[:2] == base
    assert len(base) == 2
    assert feedback[-2] == {"role": "assistant", "content": previous}
    assert message in feedback[-1]["content"]
    assert "仍只能修改已授权字段" in feedback[-1]["content"]
    assert "不要生成整卷" in feedback[-1]["content"]


@pytest.mark.parametrize("message", [
    "第 3 题选项 A 已锁定，必须逐字保持不变。",
    "选择题答案 A 必须出现 1～4 次。",
    "模型未返回完整 JSON。",
])
def test_unrelated_errors_do_not_authorize_extra_duplicate_retries(message):
    assert not llm._retryable_local_repair_error(ExamBlueprintError(message))
