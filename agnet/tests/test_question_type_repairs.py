import json
import sys
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm
from exam_blueprint import (
    ExamBlueprintError, apply_targeted_exam_repairs, blueprint_to_dict,
    parse_exam_blueprint, targeted_exam_repair_plan,
)
from test_exam_blueprint import valid_blueprint_data
from test_exam_figures_units import illustrated_blueprint_data
from test_exam_structured_fallback import EXAM_REQUEST, setting_value, stream_response


def encode(data):
    return json.dumps(data, ensure_ascii=False)


def source():
    data = illustrated_blueprint_data()
    data['questions'][10]['answer'] = '第一空为6；第二空为n'
    data['questions'][10]['fill_units'] = ['μC', '无量纲']
    data['questions'][15].update(
        type='fill_blank', score=4, title='',
        stem='均匀圆盘质量m、半径R，绕中心垂直盘面的轴转动，转动惯量为[[BLANK]]；角速度为ω时动能为[[BLANK]]。',
        answer='mR^2/2；mR^2ω^2/4', fill_units=['kg·m^2', 'J'],
        analysis='圆盘转动惯量为mR^2/2，转动动能由Jω^2/2求得。',
        rubric=[{'points': 2, 'criterion': '转动惯量正确'}, {'points': 2, 'criterion': '转动动能正确'}],
    )
    return data


def payload():
    replacement = deepcopy(source()['questions'][15])
    replacement.update(
        type='calculation', score=10, title='计算题', fill_units=[],
        stem='均匀圆盘质量m、半径R，绕中心垂直盘面的轴转动。推导该轴转动惯量，并求角速度为ω时的转动动能。',
        answer='J=mR^2/2，E=mR^2ω^2/4。',
        analysis='取同心圆环，dm=2mr dr/R^2。J=∫r^2dm=mR^2/2，故E=Jω^2/2=mR^2ω^2/4。',
        rubric=[{'points': 4, 'criterion': '正确构造同心圆环积分'},
                {'points': 4, 'criterion': '积分得转动惯量mR^2/2'},
                {'points': 2, 'criterion': '求得转动动能mR^2ω^2/4'}],
        diagram=[dict(shape='circle', x=5, y=5, x2=8, y2=5, label='圆盘'),
                 dict(shape='line', x=5, y=5, x2=8, y2=5, label='R')],
    )
    return {'choice_repairs': [], 'fill_stem_repairs': [],
            'fill_answer_repairs': [{'number': 11, 'answers': ['6', 'n']}],
            'question_type_repairs': [replacement]}


def test_combines_answer_and_true_type_conversion_without_touching_other_slots():
    data = source()
    assert sum(q['score'] for q in data['questions']) == 94
    plan = targeted_exam_repair_plan(encode(data))
    assert [spec.number for spec in plan.question_type_repairs] == [16]
    assert [q.number for q in plan.fill_answer_repairs] == [11]
    assert not plan.fill_stem_repairs and not plan.diagram_repairs
    result = apply_targeted_exam_repairs(encode(data), encode(payload()))
    expected = deepcopy(data)
    expected['questions'][10]['answer'] = '6；n'
    expected['questions'][15] = payload()['question_type_repairs'][0]
    assert blueprint_to_dict(result) == expected
    assert sum(q.score for q in result.questions) == 100
    assert [sum(q.question_type == kind for q in result.questions)
            for kind in ('single_choice', 'fill_blank', 'calculation')] == [10, 5, 5]


@pytest.mark.parametrize('kind', ['unknown_type', 'number', 'missing', 'bad_score',
                                  'target_bad_score', 'target_bad_rubric', 'total', 'duplicate', 'course'])
def test_nonlocal_or_structural_errors_still_block_repair(kind):
    data = source()
    if kind == 'unknown_type':
        data['questions'][15]['type'] = 'essay'
    elif kind == 'number':
        data['questions'][15]['number'] = 17
    elif kind == 'missing':
        del data['questions'][15]['analysis']
    elif kind == 'bad_score':
        data['questions'][0]['score'] = 4
    elif kind == 'target_bad_score':
        data['questions'][15]['score'] = 7
    elif kind == 'target_bad_rubric':
        data['questions'][15]['rubric'][0]['points'] = 1
    elif kind == 'total':
        data['total_score'] = 94
    elif kind == 'duplicate':
        data['questions'][11]['stem'] = data['questions'][10]['stem']
    else:
        data['questions'][15]['analysis'] = '狭义相对论中的转动。'
    with pytest.raises(ExamBlueprintError):
        targeted_exam_repair_plan(encode(data))


def test_legacy_type_errors_remain_strict():
    data = valid_blueprint_data()
    data['questions'][15]['type'] = 'fill_blank'
    with pytest.raises(ExamBlueprintError, match='类型应为'):
        targeted_exam_repair_plan(encode(data))


@pytest.mark.parametrize('kind', ['missing', 'duplicate', 'unauthorized', 'extra', 'type', 'score',
                                  'title', 'chapter', 'difficulty', 'blanks', 'rubric', 'one_rubric', 'diagram',
                                  'units', 'course', 'duplicate_stem', 'length'])
def test_replacement_coverage_and_full_final_validation(kind):
    data, repairs = source(), payload()
    q = repairs['question_type_repairs'][0]
    if kind == 'missing':
        repairs['question_type_repairs'] = []
    elif kind == 'duplicate':
        repairs['question_type_repairs'].append(deepcopy(q))
    elif kind == 'unauthorized':
        q['number'] = 17
    elif kind == 'extra':
        q['explanation'] = 'unexpected'
    elif kind in ('type', 'title', 'chapter', 'difficulty'):
        q[kind] = 'invalid'
    elif kind == 'score':
        q['score'] = 4
    elif kind == 'blanks':
        q['stem'] = data['questions'][15]['stem']
    elif kind == 'rubric':
        q['rubric'][0]['points'] = 3
    elif kind == 'one_rubric':
        q['rubric'] = [{'points': 10, 'criterion': '答案正确'}]
    elif kind == 'diagram':
        q['diagram'] = []
    elif kind == 'units':
        q['fill_units'] = ['m', 's']
    elif kind == 'course':
        q['analysis'] = '由狭义相对论求解。'
    elif kind == 'duplicate_stem':
        q['stem'] = data['questions'][16]['stem']
    else:
        q['stem'] = '圆盘转动' * 100
    with pytest.raises(ExamBlueprintError):
        apply_targeted_exam_repairs(encode(data), encode(repairs))


def test_only_two_slots_may_be_replaced_and_two_slot_schema_is_bounded():
    data = source()
    second = deepcopy(data['questions'][15])
    second.update(number=17, stem='细杆长l、质量m，绕中心垂直杆的轴转动，惯量为[[BLANK]]；角速度ω时动能为[[BLANK]]。', chapter='细杆转动')
    data['questions'][16] = second
    plan = targeted_exam_repair_plan(encode(data))
    assert [s.number for s in plan.question_type_repairs] == [16, 17]
    schema = llm._targeted_exam_repair_schema(plan)['properties']['question_type_repairs']
    assert schema['minItems'] == schema['maxItems'] == 2
    assert [s['properties']['number']['const'] for s in schema['items']['anyOf']] == [16, 17]
    third = deepcopy(second)
    third.update(number=18, stem='质点距离转轴为r，质量M，其转动惯量为[[BLANK]]，动能为[[BLANK]]。')
    data['questions'][17] = third
    with pytest.raises(ExamBlueprintError, match='超过两题'):
        targeted_exam_repair_plan(encode(data))


def test_mislabeled_but_structurally_valid_question_still_requires_explicit_replacement():
    data = illustrated_blueprint_data()
    data['questions'][15]['type'] = 'fill_blank'
    plan = targeted_exam_repair_plan(encode(data))
    assert [s.number for s in plan.question_type_repairs] == [16]
    with pytest.raises(ExamBlueprintError):
        parse_exam_blueprint(encode(data))


def test_single_bounded_request_repairs_both_defects():
    responses = [stream_response(encode(item)) for item in (source(), payload())]
    events = []
    with patch.object(llm, 'setting', side_effect=setting_value), \
         patch.object(llm, '_request_verify', return_value=False), \
         patch.object(llm.requests, 'post', side_effect=responses) as post:
        result = ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam',
                                          exam_event_callback=lambda e, d: events.append((e, d))))
    assert post.call_count == 2
    assert parse_exam_blueprint(result).questions[10].answer == '6；n'
    assert events[0][1]['question_numbers'] == [11, 16]
    assert events[0][1]['question_type_question_numbers'] == [16]
    request = post.call_args_list[1].kwargs['json']
    item = request['response_format']['json_schema']['schema']['properties']['question_type_repairs']['items']
    assert item['properties']['number']['const'] == 16
    assert item['properties']['type']['const'] == 'calculation'
    assert item['properties']['score']['const'] == 10
    assert item['properties']['title']['const'] == '计算题'
    assert item['properties']['rubric']['minItems'] == 2
    assert '不得强制两空同类' in request['messages'][0]['content']
    assert '不能只改type把填空题伪装成计算题' in request['messages'][0]['content']


def test_bad_type_replacement_does_not_trigger_whole_exam_regeneration():
    bad = payload()
    bad['question_type_repairs'][0]['type'] = 'fill_blank'
    responses = [stream_response(encode(item)) for item in (source(), bad)]
    with patch.object(llm, 'setting', side_effect=setting_value), \
         patch.object(llm, '_request_verify', return_value=False), \
         patch.object(llm.requests, 'post', side_effect=responses) as post:
        with pytest.raises(llm.ExamGenerationError):
            ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam'))
    assert post.call_count == 2
