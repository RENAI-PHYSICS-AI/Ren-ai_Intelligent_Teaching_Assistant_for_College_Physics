"""Isolated visual QA; no production databases or model services."""
import ast
import sys
from pathlib import Path

import streamlit as st

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "agnet"))
from experiment_processing import render_experiment_processing

st.set_page_config(page_title="物理实验数据处理预览", layout="wide")
tree = ast.parse((root / "agnet/app.py").read_text(encoding="utf-8"))
styles = {}
for node in tree.body:
    if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name):
        name = node.targets[0].id
        if name in {"page_markup", "light_rules", "dark_rules"}:
            styles[name] = ast.literal_eval(node.value)
theme = st.query_params.get("mode", "light")
st.markdown(styles["page_markup"].replace("__THEME_CSS__", styles[theme + "_rules"])
            .replace("__THEME_LINKS__", ""), unsafe_allow_html=True)
with st.sidebar:
    st.subheader("大学物理智能助教")
    mode = st.radio("模式", ["智能助教", "可视化实验", "物理实验数据处理"], index=2)
    st.divider()
    st.markdown("**转动惯量测定**")
if mode == "物理实验数据处理":
    render_experiment_processing()
else:
    st.info("此页面仅用于数据处理模式的隔离验证。")
