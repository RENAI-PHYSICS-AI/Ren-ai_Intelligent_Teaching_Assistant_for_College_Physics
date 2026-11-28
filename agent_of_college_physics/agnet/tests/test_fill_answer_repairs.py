import json
import sys
from pathlib import Path
from unittest.mock import patch

import pytest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm
from exam_blueprint import (
    ExamBlueprintError, _normalize_fill_answer, apply_targeted_exam_repairs,
    blueprint_to_dict, parse_exam_blueprint, targeted_exam_repair_plan, tex_escape,
)
from test_exam_figures_units import illustrated_blueprint_data
from test_exam_structured_fallback import stream_response, setting_value, EXAM_REQUEST


def fixture():
    data = illustrated_blueprint_data()
    data['questions'][13]['answer'] = '第一空：qU；第二空：mv^2/2'
    return data


def repair():
    return {'choice_repairs': [], 'fill_stem_repairs': [],
            'fill_answer_repairs': [{'number': 14, 'answers': ['qU', 'mv^2/2']}]}


@pytest.mark.parametrize('raw, expected', [
    ('$a$；$b$', 'a；b'), ('a，b', 'a；b'), ('qU、mv^2/2', 'qU；mv^2/2'),
    ('√2；∞', '√2；∞'), ('1e-3; v₀', '1e-3；v₀'), ('a；b', 'a；b'),
])
def test_normalization(raw, expected):
    assert _normalize_fill_answer(raw, 14) == expected


@pytest.mark.parametrize('raw', ['1,000', 'atan2(y,x),b', r'\frac{1}{2}；a', 'x=2；3', 'a；(b', '1/0；2', 'v__0；a', 'x^^2；a'])
def test_ambiguous_or_invalid_answers_not_guessed(raw):
    with pytest.raises(ExamBlueprintError):
        _normalize_fill_answer(raw, 14)


def test_repair_changes_only_authorized_answer():
    data = fixture()
    raw = json.dumps(data, ensure_ascii=False)
    plan = targeted_exam_repair_plan(raw)
    assert [q.number for q in plan.fill_answer_repairs] == [14]
    result = apply_targeted_exam_repairs(raw, json.dumps(repair(), ensure_ascii=False))
    data['questions'][13]['answer'] = 'qU；mv^2/2'
    assert blueprint_to_dict(result) == data


@pytest.mark.parametrize('kind', ['extra', 'wrong_number', 'missing', 'duplicate', 'bad_answer'])
def test_rejects_invalid_repair_payload(kind):
    payload = repair()
    if kind == 'extra':
        payload['fill_answer_repairs'][0]['fill_units'] = ['N', 'J']
    elif kind == 'wrong_number':
        payload['fill_answer_repairs'][0]['number'] = 13
    elif kind == 'missing':
        payload['fill_answer_repairs'] = []
    elif kind == 'duplicate':
        payload['fill_answer_repairs'] *= 2
    else:
        payload['fill_answer_repairs'][0]['answers'] = ['qU']
    with pytest.raises(ExamBlueprintError):
        apply_targeted_exam_repairs(json.dumps(fixture(), ensure_ascii=False), json.dumps(payload, ensure_ascii=False))


def test_unrelated_checks_stay_strict():
    for mutate in [lambda d: d['questions'][13].update(fill_units=[]),
                   lambda d: d.update(total_score=99),
                   lambda d: d['questions'][13].update(answer='1/0；2')]:
        data = fixture()
        mutate(data)
        with pytest.raises(ExamBlueprintError):
            targeted_exam_repair_plan(json.dumps(data, ensure_ascii=False))


def test_end_to_end_answer_only_repair():
    responses = [stream_response(json.dumps(d, ensure_ascii=False)) for d in (fixture(), repair())]
    events = []
    with patch.object(llm, 'setting', side_effect=setting_value), patch.object(llm, '_request_verify', return_value=False), patch.object(llm.requests, 'post', side_effect=responses) as post:
        result = ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam',
                                          exam_event_callback=lambda e, d: events.append((e, d))))
    assert post.call_count == 2
    assert parse_exam_blueprint(result).questions[13].answer == 'qU；mv^2/2'
    assert events[0][1]['fill_answer_question_numbers'] == [14]
    schema = post.call_args_list[1].kwargs['json']['response_format']['json_schema']['schema']
    assert schema['properties']['fill_answer_repairs']['items']['properties']['number']['enum'] == [14]


def test_math_pairs_render_without_losing_symbols():
    rendered = tex_escape('3×10^3；sqrt(2)/ω')
    assert r'\times' in rendered and r'\sqrt{2}' in rendered and r'\omega' in rendered
    assert tex_escape('∞；v₀').count(r'\(') == 2
    assert '10^{-3}' in tex_escape('10^−3；2')


def test_combined_missing_figure_and_answer_share_one_plan():
    data = fixture()
    data['questions'][17]['stem'] = '如图所示，给定两个电荷及其坐标，求原点电场强度。'
    raw = json.dumps(data, ensure_ascii=False)
    plan = targeted_exam_repair_plan(raw)
    assert [q.number for q in plan.fill_answer_repairs] == [14]
    assert [q.number for q in plan.diagram_repairs] == [18]
    payload = repair()
    payload['diagram_repairs'] = [{'number': 18, 'diagram': data['questions'][16]['diagram']}]
    result = apply_targeted_exam_repairs(raw, json.dumps(payload, ensure_ascii=False))
    assert result.questions[13].answer == 'qU；mv^2/2'
    assert result.questions[17].diagram


@pytest.mark.parametrize('succeeds', [True, False])
def test_answer_repair_retries_are_bounded(succeeds):
    bad = repair()
    bad['fill_answer_repairs'][0]['answers'] = ['第一空qU', 'mv^2/2']
    responses = [stream_response(json.dumps(d, ensure_ascii=False)) for d in (fixture(), bad, repair() if succeeds else bad)]
    def configured(name, default=''):
        if name == 'PHYSICS_EXAM_LOCAL_REPAIR_ATTEMPTS':
            return '2'
        return setting_value(name, default)
    with patch.object(llm, 'setting', side_effect=configured), patch.object(llm, '_request_verify', return_value=False), patch.object(llm.requests, 'post', side_effect=responses) as post:
        if succeeds:
            result = ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam'))
            assert parse_exam_blueprint(result).questions[13].answer == 'qU；mv^2/2'
        else:
            with pytest.raises(llm.ExamGenerationError):
                ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam'))
    assert post.call_count == 3
