import json
import sys
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

import pytest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm
from exam_blueprint import (
    ExamBlueprintError, _normalize_blank_units, _unit_identity, apply_targeted_exam_repairs,
    blueprint_to_dict, parse_exam_blueprint, render_exam_tex, targeted_exam_repair_plan,
)
from test_exam_figures_units import illustrated_blueprint_data
from test_exam_structured_fallback import stream_response, setting_value, EXAM_REQUEST


@pytest.mark.parametrize('inline, unit', [
    ('m/s', 'm/s'), ('（m/s）', 'm/s'), ('(J)', 'J'), ('$N$', 'N'),
    ('µF', 'μF'), ('kg⋅m/s²', 'kg*m/s^2'), ('m / s', 'm/s'),
    ('无量纲', '无量纲'), ('（无量纲）', '无量纲'), ('℃', '℃'),
])
def test_identical_units_removed_once(inline, unit):
    stem = f'第一量为[[BLANK]] {inline}，第二量为[[BLANK]] J。'
    expected = '第一量为[[BLANK]]，第二量为[[BLANK]]。'
    assert _normalize_blank_units(stem, (unit, 'J'), 13) == expected
    assert _normalize_blank_units(expected, (unit, 'J'), 13) == expected


@pytest.mark.parametrize('inline, unit', [
    ('mm', 'm'), ('m/s', 'm'), ('m²', 'm'), ('m s', 'ms'), ('ms', 'm s'),
    ('(m)/s', 'm'), ('$m$^2', 'm'), ('kJ', 'J'), ('nF', 'μF'),
])
def test_units_cannot_be_partially_deleted_or_rescaled(inline, unit):
    stem = f'第一量为[[BLANK]]{inline}，第二量为[[BLANK]]。'
    with pytest.raises(ExamBlueprintError):
        _normalize_blank_units(stem, (unit, 'J'), 13)


@pytest.mark.parametrize('suffix', ['m_0为质量，', 'N=mg，', 'the value，', 'v_0，'])
def test_following_variables_are_not_deleted(suffix):
    stem = '第一量为[[BLANK]]' + suffix + '第二量为[[BLANK]]。'
    assert _normalize_blank_units(stem, ('m', 'J'), 13) == stem


def fixture():
    data = illustrated_blueprint_data()
    data['questions'][12]['stem'] = '给定物体的运动参数，速度大小为[[BLANK]] m/s，动能大小为[[BLANK]] J。'
    return data


def test_screen_failure_normalizes_without_model_retry():
    data = fixture()
    expected = deepcopy(data)
    expected['questions'][12]['stem'] = '给定物体的运动参数，速度大小为[[BLANK]]，动能大小为[[BLANK]]。'
    with patch.object(llm, 'setting', side_effect=setting_value), patch.object(llm, '_request_verify', return_value=False), patch.object(llm.requests, 'post', return_value=stream_response(json.dumps(data, ensure_ascii=False))) as post:
        result = ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam'))
    assert post.call_count == 1
    blueprint = parse_exam_blueprint(result)
    assert blueprint_to_dict(blueprint) == expected
    main, _ = render_exam_tex(blueprint)
    assert ' m/s，' not in main


def test_uncertain_notation_uses_locked_stem_repair():
    data = fixture()
    data['questions'][12]['stem'] = r'给定物体的运动参数，速度大小为[[BLANK]] $\mathrm{m/s}$，动能大小为[[BLANK]] J。'
    raw = json.dumps(data, ensure_ascii=False)
    plan = targeted_exam_repair_plan(raw)
    assert [q.number for q in plan.fill_stem_repairs] == [13]
    assert plan.fill_stem_repairs[0].fill_units == ('m/s', 'J')
    clean = '给定物体的运动参数，速度大小为[[BLANK]]，动能大小为[[BLANK]]。'
    payload = {'choice_repairs': [], 'fill_stem_repairs': [{'number': 13, 'stem': clean}]}
    result = apply_targeted_exam_repairs(raw, json.dumps(payload, ensure_ascii=False))
    data['questions'][12]['stem'] = clean
    assert blueprint_to_dict(result) == data


def test_uncertain_notation_and_answer_share_plan():
    data = fixture()
    data['questions'][12]['stem'] = data['questions'][12]['stem'].replace('m/s', r'$\mathrm{m/s}$')
    data['questions'][13]['answer'] = '第一空为2；第二空为3'
    plan = targeted_exam_repair_plan(json.dumps(data, ensure_ascii=False))
    assert [q.number for q in plan.fill_stem_repairs] == [13]
    assert [q.number for q in plan.fill_answer_repairs] == [14]
    messages = llm._targeted_exam_repair_messages(plan)
    assert 'fixed_units' in messages[1]['content']
