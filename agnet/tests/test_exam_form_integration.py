"""Exercise actual app wiring without importing the production app or database."""
import ast
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP))
from exam_form import ExamFormSubmission, TASKS, build_exam_form_request
from teacher_exam import (
    EXAM_REQUEST_FULL_GENERATION, EXAM_REQUEST_SOURCE_MATERIAL,
    source_material_answer_requested, source_material_artifact_requested,
    source_material_artifact_revision_requested,
)


def tree():
    return ast.parse((APP / "app.py").read_text(encoding="utf-8"))


def assignment(name):
    return next(node for node in ast.walk(tree()) if isinstance(node, ast.Assign)
                and any(isinstance(target, ast.Name) and target.id == name for target in node.targets))


def run(node, scope):
    exec(compile(ast.Module(body=[node], type_ignores=[]), "app wiring", "exec"), scope)


@pytest.mark.parametrize("mode,shown", [("assistant", False), ("teaching_discussion", False), ("teaching_exam", True)])
def test_form_only_renders_inside_exam_column(mode, shown):
    calls = []
    scope = {"agent_mode": mode, "PORTAL_TEACHING_EXAM": "teaching_exam",
             "st": SimpleNamespace(session_state={}),
             "render_exam_form": lambda **kwargs: calls.append(kwargs)}
    run(assignment("exam_form_submission"), scope)
    assert bool(calls) == shown


@pytest.mark.parametrize("task", TASKS)
def test_explicit_task_wins_over_attachment_and_free_text_classifiers(task):
    question, kind = build_exam_form_request(task=task, academic_year="2026-2027",
        term="第一学期", course="大学物理1", exam_name="期末考试",
        requirements="请参考附件及上一条回答中的试卷和答案。")
    submission = ExamFormSubmission(question, kind, (object(),), task)
    scope = {
        "exam_form_submission": submission, "quick_question": None,
        "question": question, "agent_mode": "teaching_exam", "PORTAL_TEACHING_EXAM": "teaching_exam",
        "EXAM_REQUEST_FULL_GENERATION": EXAM_REQUEST_FULL_GENERATION,
        "EXAM_REQUEST_SOURCE_MATERIAL": EXAM_REQUEST_SOURCE_MATERIAL,
        "source_material_answer_requested": source_material_answer_requested,
        "source_material_artifact_requested": source_material_artifact_requested,
        "source_material_artifact_revision_requested": source_material_artifact_revision_requested,
        "exam_retrieval_task": lambda *args: (_ for _ in ()).throw(AssertionError("must not reuse old task")),
    }
    branch = next(node for node in ast.walk(tree()) if isinstance(node, ast.If)
        and any(isinstance(child, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "teacher_exam_request_kind"
                for t in child.targets) for child in node.body))
    run(branch, scope)
    assert scope["teacher_exam_request_kind"] == kind
    for name in ("is_full_exam_generation", "artifact_file_requested", "artifact_revision_requested",
                 "artifact_delivery_requested", "source_answer_artifacts_requested", "scoped_exam_task"):
        run(assignment(name), scope)
    assert scope["is_full_exam_generation"] == (task == "生成整套试卷")
    assert scope["source_answer_artifacts_requested"] == (task == "生成参考答案与评分标准")
    assert not scope["artifact_delivery_requested"]
    assert scope["scoped_exam_task"] == question


def test_form_pdf_uses_the_existing_attachment_validation_and_message_path():
    nodes = tree().body
    start = next(i for i, node in enumerate(nodes) if isinstance(node, ast.Assign)
        and any(isinstance(t, ast.Name) and t.id == "uploaded_images" for t in node.targets))
    end = next(i for i in range(start, len(nodes)) if isinstance(nodes[i], ast.If)
        and ast.unparse(nodes[i].test) == "uploaded_images and (not typed_question)")
    payload = b"%PDF-test"
    uploaded = SimpleNamespace(name="reference.pdf", size=len(payload), type="application/pdf", getvalue=lambda: payload)
    marks = []
    scope = {"exam_form_submission": ExamFormSubmission("question", "source_material_task", (uploaded,)),
             "quick_question": None, "typed_input": None, "mark_answer_in_progress": lambda: marks.append(True),
             "UPLOAD_MAX_COUNT": 6, "UPLOAD_MAX_ITEM_BYTES": 20*1024**2, "UPLOAD_MAX_TOTAL_BYTES": 40*1024**2}
    for node in nodes[start:end]:
        run(node, scope)
    assert marks == [True]
    assert scope["typed_question"] == "question"
    assert scope["uploaded_images"] == [{"data": payload, "name": "reference.pdf", "mime": "application/pdf"}]
