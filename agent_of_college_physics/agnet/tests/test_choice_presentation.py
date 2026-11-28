"""Choice labels belong to the template, while formula notation stays intact."""
from __future__ import annotations

import json

import pytest

from test_exam_blueprint import valid_blueprint_data
from exam_blueprint import (
    ExamBlueprintError,
    _choice_column,
    _duplicate_option_groups,
    _option_display_values,
    choice_option_repair_specs,
    parse_exam_blueprint,
    tex_escape,
)


@pytest.mark.parametrize('options', [
    ('A.2π/k', 'B.k/2π', 'C.2π/ω', 'D.ω/2π'),
    ('A. 2π/k', 'B. k/2π', 'C. 2π/ω', 'D. ω/2π'),
    ('(A) 2π/k', '(B) k/2π', '(C) 2π/ω', '(D) ω/2π'),
    ('(A)2π/k', '(B)k/2π', '(C)2π/ω', '(D)ω/2π'),
    ('（Ａ）2π/k', '（Ｂ）k/2π', '（Ｃ）2π/ω', '（Ｄ）ω/2π'),
    ('Ａ．2π/k', 'Ｂ．k/2π', 'Ｃ．2π/ω', 'Ｄ．ω/2π'),
])
def test_choice_renderer_supplies_exactly_one_label_per_option(options):
    expected = ('2π/k', 'k/2π', '2π/ω', 'ω/2π')
    data = valid_blueprint_data()
    data['questions'][0]['options'] = list(options)
    question = parse_exam_blueprint(json.dumps(data, ensure_ascii=False)).questions[0]
    # Preserve the stored options for locked-option repairs and historical data.
    assert question.options == options
    rendered = _choice_column((question,), start=1, include_heading=False)
    for label, value in zip('ABCD', expected):
        assert rendered.count(f'({label})') == 1
        assert f'({label}) {tex_escape(value)}' in rendered


@pytest.mark.parametrize('options', [
    ('A.5', 'A:B', '(A+B)', 'D=2'),
    ('A.5', 'B.2', 'C=3', 'D=4'),
    ('D.5', 'C.2', 'B.3', 'A.4'),
    ('(A)2', '(B)3', 'C=4', 'D=5'),
])
def test_ambiguous_math_is_preserved_without_ordered_four_label_consensus(options):
    assert _option_display_values(options) == options
    data = valid_blueprint_data()
    data['questions'][0]['options'] = list(options)
    question = parse_exam_blueprint(json.dumps(data, ensure_ascii=False)).questions[0]
    rendered = _choice_column((question,), start=1, include_heading=False)
    for label, value in zip('ABCD', options):
        assert f'({label}) {tex_escape(value)}' in rendered


def test_ordered_label_consensus_still_detects_duplicate_option_content():
    options = ('A.2π/k', 'B.2π/k', 'C.2π/ω', 'D.ω/2π')
    assert _duplicate_option_groups(options) == ((0, 1),)
    data = valid_blueprint_data()
    data['questions'][0]['options'] = list(options)
    raw = json.dumps(data, ensure_ascii=False)
    with pytest.raises(ExamBlueprintError, match='第 1 题存在重复选项'):
        parse_exam_blueprint(raw)
    spec, = choice_option_repair_specs(raw)
    assert spec.editable_labels == ('B',)
    assert spec.locked_labels == ('A', 'C', 'D')


@pytest.mark.parametrize('expression', ['A: B', '(A) B'])
def test_deduplication_removes_only_the_outer_label_and_preserves_inner_math(expression):
    options = (f'A. {expression}', 'B. B', 'C. C', 'D. D')
    assert _option_display_values(options) == (expression, 'B', 'C', 'D')
    assert _duplicate_option_groups(options) == ()
    data = valid_blueprint_data()
    data['questions'][0]['options'] = list(options)
    raw = json.dumps(data, ensure_ascii=False)
    question = parse_exam_blueprint(raw).questions[0]
    assert choice_option_repair_specs(raw) == ()
    rendered = _choice_column((question,), start=1, include_heading=False)
    assert f'(A) {tex_escape(expression)}' in rendered
