"""Exercise experiment workspace dispatch without opening the app database."""
from __future__ import annotations

import ast
from pathlib import Path
from types import SimpleNamespace

import pytest


APP_SOURCE = Path(__file__).resolve().parents[1] / "app.py"


def app_tree():
    return ast.parse(APP_SOURCE.read_text(encoding="utf-8"))


def calls(node, name):
    return any(
        isinstance(child, ast.Call) and ast.unparse(child.func) == name
        for child in ast.walk(node)
    )


def test_processing_renderer_is_imported_and_routes_before_knowledge_loading():
    tree = app_tree()
    assert any(
        isinstance(node, ast.ImportFrom)
        and node.module == "experiment_processing"
        and any(alias.name == "render_experiment_processing" for alias in node.names)
        for node in tree.body
    )
    processing_index = next(
        i for i, node in enumerate(tree.body)
        if isinstance(node, ast.If) and calls(node, "render_experiment_processing")
    )
    kb_index = next(i for i, node in enumerate(tree.body) if calls(node, "KB_FILE.exists"))
    assert processing_index < kb_index


@pytest.mark.parametrize(
    ("workspace_mode", "expected"),
    [("物理实验数据处理", "processing"), ("可视化实验", "visual")],
)
def test_experiment_routes_stop_before_building_or_reading_the_knowledge_base(workspace_mode, expected):
    nodes = app_tree().body
    start = next(
        i for i, node in enumerate(nodes)
        if isinstance(node, ast.If)
        and (calls(node, "render_experiment_hub") or calls(node, "render_experiment_processing"))
    )
    end = next(i for i, node in enumerate(nodes) if calls(node, "load_kb") and i > start)
    rendered = []

    class Stopped(Exception):
        pass

    def stop():
        raise Stopped

    def unexpected_knowledge_access(*args, **kwargs):
        raise AssertionError("experiment tools must not build or load the knowledge base")

    scope = {
        "workspace_mode": workspace_mode,
        "render_experiment_processing": lambda: rendered.append("processing"),
        "render_experiment_hub": lambda: rendered.append("visual"),
        "st": SimpleNamespace(stop=stop),
        "KB_FILE": SimpleNamespace(exists=unexpected_knowledge_access, stat=unexpected_knowledge_access),
        "build": unexpected_knowledge_access,
        "load_kb": unexpected_knowledge_access,
    }
    dispatch = ast.Module(body=nodes[start:end + 1], type_ignores=[])
    with pytest.raises(Stopped):
        exec(compile(dispatch, "app.py", "exec"), scope)
    assert rendered == [expected]
