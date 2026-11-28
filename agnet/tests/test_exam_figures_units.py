from __future__ import annotations

import io
import json
import unittest
import zipfile
import ast
from pathlib import Path
from copy import deepcopy

from test_exam_blueprint import valid_blueprint_data
from exam_blueprint import ExamBlueprintError, blueprint_to_dict, parse_exam_blueprint, render_exam_tex, _unit_tex
from exam_artifacts import ExamArtifactBundle, build_exam_download_archive, validate_tex_document
from exam_diagrams import diagram_svg


def illustrated_blueprint_data():
    data = valid_blueprint_data()
    data['schema_version'] = 2
    for question in data['questions']:
        question.update(fill_units=[], diagram=[])
        if question['type'] == 'fill_blank':
            question['fill_units'] = ['m/s', 'J']
            question['answer'] = '2；-3.5e-3'
    data['questions'][1]['diagram'] = [
        dict(shape='rectangle', x=3, y=3, x2=6, y2=6, label='物体'),
        dict(shape='arrow', x=6, y=4, x2=9, y2=4, label='F'),
    ]
    data['questions'][6]['diagram'] = [
        dict(shape='line', x=1, y=5, x2=9, y2=5, label='x'),
        dict(shape='arrow', x=3, y=7, x2=7, y2=7, label='传播方向'),
    ]
    data['questions'][16]['diagram'] = [
        dict(shape='rectangle', x=3, y=3, x2=6, y2=6, label='气体'),
        dict(shape='arrow', x=6, y=4, x2=9, y2=4, label='F'),
    ]
    data['questions'][19]['diagram'] = [
        dict(shape='line', x=2, y=1, x2=2, y2=9, label='双缝'),
        dict(shape='line', x=8, y=1, x2=8, y2=9, label='屏'),
        dict(shape='arrow', x=2, y=4, x2=8, y2=6, label=''),
    ]
    return data


class ExamFiguresUnitsTests(unittest.TestCase):
    def parse(self, data):
        return parse_exam_blueprint(json.dumps(data, ensure_ascii=False))

    def test_roundtrip_render_and_zip(self):
        data = illustrated_blueprint_data()
        blueprint = self.parse(data)
        self.assertEqual(blueprint_to_dict(blueprint), data)
        main, answer = render_exam_tex(blueprint)
        validate_tex_document(main)
        validate_tex_document(answer)
        self.assertEqual(main.count(r'\begin{tikzpicture}'), 4)
        self.assertEqual(main.split(r'\newpage')[0].count(r'\begin{tikzpicture}'), 2)
        self.assertEqual(main.count(r'\newpage'), 2)
        self.assertEqual(main.count(r'\,' + _unit_tex('m/s')), 5)
        self.assertEqual(main.count(r'\,' + _unit_tex('J')), 5)
        bundles = tuple(ExamArtifactBundle(name + '.tex', source.encode(), name + '.pdf', b'%PDF-test', 'test', 0)
                        for name, source in [('main', main), ('answer', answer)])
        assets = {f'fig/question_{q.number}.svg': diagram_svg(q.diagram) for q in blueprint.questions if q.diagram}
        archive = build_exam_download_archive(bundles, minimum_graphics=0, diagram_assets=assets)
        with zipfile.ZipFile(io.BytesIO(archive.zip_bytes)) as zipped:
            self.assertEqual(set(zipped.namelist()), {'main.tex', 'answer.tex', 'main.pdf', 'answer.pdf', *assets})
            self.assertEqual(zipped.read('main.tex'), main.encode())

    def test_rejects_missing_units_and_non_numeric_answers(self):
        for key, value in [('fill_units', []), ('fill_units', ['m', '任意文字']),
                           ('answer', '2米；3焦耳'), ('answer', '答案为a；2'), ('answer', '1/0；2')]:
            with self.subTest(key=key, value=value):
                data = illustrated_blueprint_data()
                data['questions'][10][key] = value
                with self.assertRaises(ExamBlueprintError):
                    self.parse(data)

    def test_numeric_letter_and_symbolic_fill_answers(self):
        for answer in ['a；2', 'a；v', 'qU；mv^2/2', 'ω；2π/T', 'v_0；x²', '-2.5e-3；1/2']:
            with self.subTest(answer=answer):
                data = illustrated_blueprint_data()
                data['questions'][10]['answer'] = answer
                blueprint = self.parse(data)
                self.assertEqual(blueprint.questions[10].answer, answer)
                validate_tex_document(render_exam_tex(blueprint)[1])

    def test_rejects_missing_or_unsafe_diagrams(self):
        original = illustrated_blueprint_data()
        for bad in [[], [dict(shape='input', x=1, y=1, x2=2, y2=2, label='')],
                    [dict(shape='line', x=100, y=1, x2=2, y2=2, label='')],
                    [dict(shape='label', x=1, y=1, x2=2, y2=2, label='无实际图形')]]:
            data = deepcopy(original)
            data['questions'][16]['diagram'] = bad
            with self.assertRaises(ExamBlueprintError):
                self.parse(data)

    def test_legacy_history_still_renders(self):
        blueprint = self.parse(valid_blueprint_data())
        self.assertEqual(blueprint.schema_version, 1)
        validate_tex_document(render_exam_tex(blueprint)[0])

    def test_missing_diagram_is_repaired_without_changing_question(self):
        from exam_blueprint import targeted_exam_repair_plan, apply_targeted_exam_repairs
        data = illustrated_blueprint_data()
        data['questions'][17]['stem'] = '如图所示，已知电场中的两个电荷，求指定位置的电场强度。'
        raw = json.dumps(data, ensure_ascii=False)
        with self.assertRaisesRegex(ExamBlueprintError, '未提供diagram'):
            self.parse(data)
        plan = targeted_exam_repair_plan(raw)
        self.assertEqual([q.number for q in plan.diagram_repairs], [18])
        payload = {'choice_repairs': [], 'fill_stem_repairs': [],
                   'diagram_repairs': [{'number': 18, 'diagram': data['questions'][16]['diagram']}]}
        repaired = apply_targeted_exam_repairs(raw, json.dumps(payload, ensure_ascii=False))
        expected = deepcopy(data)
        expected['questions'][17]['diagram'] = payload['diagram_repairs'][0]['diagram']
        self.assertEqual(blueprint_to_dict(repaired), expected)
        payload['diagram_repairs'][0]['stem'] = '未授权改题'
        with self.assertRaises(ExamBlueprintError):
            apply_targeted_exam_repairs(raw, json.dumps(payload, ensure_ascii=False))

    def test_missing_diagram_uses_existing_bounded_model_repair(self):
        import llm
        from unittest.mock import patch
        from test_exam_structured_fallback import stream_response, setting_value, EXAM_REQUEST
        data = illustrated_blueprint_data()
        data['questions'][17]['stem'] = '如图所示，已知电场中的两个电荷，求指定位置的电场强度。'
        payload = {'choice_repairs': [], 'fill_stem_repairs': [],
                   'diagram_repairs': [{'number': 18, 'diagram': data['questions'][16]['diagram']}]}
        replies = [stream_response(json.dumps(d, ensure_ascii=False)) for d in (data, payload)]
        with patch.object(llm, 'setting', side_effect=setting_value), patch.object(llm, '_request_verify', return_value=False), patch.object(llm.requests, 'post', side_effect=replies) as post:
            result = ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam'))
        self.assertEqual(post.call_count, 2)
        self.assertTrue(self.parse(json.loads(result)).questions[17].diagram)
        repair_schema = post.call_args_list[1].kwargs['json']['response_format']['json_schema']['schema']
        self.assertEqual(repair_schema['properties']['diagram_repairs']['items']['properties']['number']['enum'], [18])

    def test_insufficient_diagrams_get_targeted_plan(self):
        from exam_blueprint import targeted_exam_repair_plan
        data = illustrated_blueprint_data()
        for question in data['questions']:
            question['diagram'] = []
        plan = targeted_exam_repair_plan(json.dumps(data, ensure_ascii=False))
        calculations = [q.number for q in plan.diagram_repairs if q.question_type == 'calculation']
        choices = [q.number for q in plan.diagram_repairs if q.question_type == 'single_choice']
        self.assertEqual(calculations, [17, 20])
        self.assertEqual(len(choices), 2)
        self.assertEqual(sum(number <= 5 for number in choices), 1)

    def test_choice_diagrams_are_required_independently_of_calculation_diagrams(self):
        from exam_blueprint import targeted_exam_repair_plan, apply_targeted_exam_repairs
        data = illustrated_blueprint_data()
        data['questions'][1]['diagram'] = []
        raw = json.dumps(data, ensure_ascii=False)
        with self.assertRaisesRegex(ExamBlueprintError, '至少两道选择题'):
            self.parse(data)
        plan = targeted_exam_repair_plan(raw)
        self.assertEqual(len(plan.diagram_repairs), 1)
        question = plan.diagram_repairs[0]
        self.assertEqual(question.question_type, 'single_choice')
        self.assertLessEqual(question.number, 5)
        diagram = illustrated_blueprint_data()['questions'][1]['diagram']
        payload = {'choice_repairs': [], 'fill_stem_repairs': [],
                   'diagram_repairs': [{'number': question.number, 'diagram': diagram}]}
        repaired = apply_targeted_exam_repairs(raw, json.dumps(payload, ensure_ascii=False))
        expected = deepcopy(data)
        expected['questions'][question.number - 1]['diagram'] = diagram
        self.assertEqual(blueprint_to_dict(repaired), expected)
        self.assertEqual(sum(bool(q.diagram) for q in repaired.questions[:10]), 2)
        self.assertEqual(sum(bool(q.diagram) for q in repaired.questions[15:]), 2)

    def test_unused_units_are_removed_without_changing_question(self):
        data = illustrated_blueprint_data()
        baseline = deepcopy(data)
        for index in (0, 15, 19):
            data['questions'][index]['fill_units'] = ['m/s', 'J']
        self.assertEqual(blueprint_to_dict(self.parse(data)), baseline)
        for invalid in [None, 'J', [1], ['m', 's', 'J'], ['bad\x00unit']]:
            with self.subTest(invalid=invalid):
                data['questions'][15]['fill_units'] = invalid
                with self.assertRaises(ExamBlueprintError):
                    self.parse(data)

    def test_unused_units_do_not_trigger_model_retry(self):
        import llm
        from unittest.mock import patch
        from test_exam_structured_fallback import stream_response, setting_value, EXAM_REQUEST
        data = illustrated_blueprint_data()
        data['questions'][15]['fill_units'] = ['N', 'J']
        with patch.object(llm, 'setting', side_effect=setting_value), patch.object(llm, '_request_verify', return_value=False), patch.object(llm.requests, 'post', return_value=stream_response(json.dumps(data, ensure_ascii=False))) as post:
            result = ''.join(llm.stream_answer(EXAM_REQUEST, '', [], agent_mode='teaching_exam'))
        self.assertEqual(post.call_count, 1)
        self.assertEqual(json.loads(result)['questions'][15]['fill_units'], [])

    def test_legacy_tex_response_always_gets_zip(self):
        import exam_artifacts
        import exam_blueprint
        source = Path(__file__).resolve().parents[1] / 'app.py'
        functions = [n for n in ast.parse(source.read_text(encoding='utf-8')).body
                     if isinstance(n, ast.FunctionDef) and n.name in {'prepare_exam_response', '_append_exam_download_archive'}]
        main, answer = render_exam_tex(self.parse(valid_blueprint_data()))
        bundles = tuple(ExamArtifactBundle(n + '.tex', text.encode(), n + '.pdf', b'%PDF-test', 'test', 0)
                        for n, text in [('main', main), ('answer', answer)])
        def compile_bundles(text, *, asset_root=None):
            return bundles
        namespace = {**vars(exam_artifacts), **vars(exam_blueprint),
                     'normalize_latex': lambda text: text,
                     'exam_response_summary': lambda text: '',
                     'exam_output_looks_binary': lambda text: False,
                     'TEACHER_EXAM_TEMPLATE_FILE': Path('/missing-template/main.tex'),
                     '_EXAM_ARTIFACT_TOTAL_BYTES': 16*1024**2,
                     'build_exam_artifact_bundles': compile_bundles}
        exec(compile(ast.Module(body=functions, type_ignores=[]), str(source), 'exec'), namespace)
        _, artifacts, status = namespace['prepare_exam_response'](f'```latex main.tex\n{main}```\n```latex answer.tex\n{answer}```')
        self.assertEqual(status, '')
        self.assertEqual(len(artifacts), 5)
        self.assertTrue(artifacts[-1]['name'].endswith('.zip'))


if __name__ == '__main__':
    unittest.main()
