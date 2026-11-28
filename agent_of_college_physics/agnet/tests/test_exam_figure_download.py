"""The application must export the same normalized figures as the paper."""
import ast
import io
import json
from pathlib import Path
import zipfile

import exam_artifacts
import exam_blueprint
from exam_artifacts import ExamArtifactBundle, extract_named_tex_documents
from exam_diagrams import diagram_svg, question_diagram
from test_exam_figures_units import illustrated_blueprint_data


def test_standard_figure_is_shared_by_compiler_and_download():
    data = illustrated_blueprint_data()
    question = data['questions'][19]
    question['stem'] = '杨氏双缝干涉实验中，双缝间距d和到屏距离L已知，求条纹间距与波长的关系。'
    question['diagram'] = [dict(shape='line', x=2, y=3, x2=8, y2=3, label='')]
    original = json.loads(json.dumps(data))
    source = Path(__file__).resolve().parents[1] / 'app.py'
    functions = [node for node in ast.parse(source.read_text(encoding='utf-8')).body
                 if isinstance(node, ast.FunctionDef)
                 and node.name in {'prepare_exam_response', '_append_exam_download_archive'}]
    compiled = {}

    def compile_documents(text, **_kwargs):
        documents = extract_named_tex_documents(text)
        compiled.update({doc.name: doc.source for doc in documents})
        return tuple(ExamArtifactBundle(doc.name, doc.source.encode(), doc.name.replace('.tex', '.pdf'),
                                        b'%PDF-test', 'test', 0) for doc in documents)

    namespace = {**vars(exam_artifacts), **vars(exam_blueprint),
                 'normalize_latex': lambda text: text, 'exam_output_looks_binary': lambda text: False,
                 'exam_response_summary': lambda text: '',
                 'TEACHER_EXAM_TEMPLATE_FILE': Path('/missing-template/main.tex'),
                 '_EXAM_ARTIFACT_TOTAL_BYTES': 16*1024**2,
                 'build_exam_artifact_bundles': compile_documents}
    exec(compile(ast.Module(body=functions, type_ignores=[]), str(source), 'exec'), namespace)
    _, artifacts, error = namespace['prepare_exam_response'](json.dumps(data, ensure_ascii=False))
    assert error == ''
    normalized = question_diagram(question['stem'], tuple(question['diagram']))
    assert normalized != tuple(question['diagram'])
    assert data == original
    archive = next(item['data'] for item in artifacts if item['name'].endswith('.zip'))
    with zipfile.ZipFile(io.BytesIO(archive)) as zipped:
        assert zipped.read('fig/question_20.svg') == diagram_svg(normalized)
        assert zipped.read('main.tex').decode() == compiled['main.tex']
        assert {'main.pdf', 'answer.pdf', 'main.tex', 'answer.tex'} <= set(zipped.namelist())
