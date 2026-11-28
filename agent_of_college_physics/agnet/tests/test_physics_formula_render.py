"""Linear physics notation becomes bounded, server-owned TeX math."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from exam_blueprint import _fill_expression_tex, _safe_inline_physics_formula, tex_escape


@pytest.mark.parametrize('source, expected', [
    ('√(k/m)', r'\(\sqrt{k/m}\)'),
    ('sqrt(k/m)', r'\(\sqrt{k/m}\)'),
    ('sqrt ((k+m)/(m-k))', r'\(\sqrt{(k+m)/(m-k)}\)'),
    ('sqrt(1+sqrt(k/m))', r'\(\sqrt{1+\sqrt{k/m}}\)'),
    ('2π√(m/k)', r'\(2\pi \sqrt{m/k}\)'),
    ('√2', r'\(\sqrt{2}\)'),
    ('10⁻¹²', r'\(10^{-12}\)'),
    ('10^-12', r'\(10^{-12}\)'),
    ('10^12', r'\(10^{12}\)'),
    ('3×10⁻¹²', r'\(3\times 10^{-12}\)'),
    ('x(t)', r'\(x(t)\)'),
    ('x(t).', r'\(x(t)\).'),
    ('C_V', r'\(C_V\)'),
    ('C_V=20.8 J/(mol·K)', r'\(C_V=20.8\,\mathrm{J/(mol\cdot K)}\)'),
    ('k=100N/m', r'\(k=100\,\mathrm{N/m}\)'),
    ('m=0.1kg', r'\(m=0.1\,\mathrm{kg}\)'),
    ('v=2 m/s²', r'\(v=2\,\mathrm{m/s^{2}}\)'),
    ('(T_1=300 K)', r'\((T_1=300\,\mathrm{K})\)'),
    ('x=3 m+4 m', r'\(x=3\,\mathrm{m}+4\,\mathrm{m}\)'),
])
def test_physics_notation(source, expected):
    assert tex_escape(source) == expected


def test_stem_boundary_and_punctuation_stay_outside_math():
    assert tex_escape('求位移方程 x(t)，若摩尔热容 C_V=20.8 J/(mol·K)。') == (
        r'求位移方程 \(x(t)\)，若摩尔热容 \(C_V=20.8\,\mathrm{J/(mol\cdot K)}\)。'
    )
    assert tex_escape('√(k/m) 与 √(m/k)') == r'\(\sqrt{k/m}\) 与 \(\sqrt{m/k}\)'


@pytest.mark.parametrize('source', [
    'sqrt(k/m))', 'sqrt((k/m)', 'sqrt()', '√', '√()',
    'x^^2', 'x_', 'x_{2)', 'x}{y', r'\sqrt{k/m}', r'\frac{k}{m}',
    r'\input{/etc/passwd}', r'\write18{touch x}', r'\csname input\endcsname{a}',
    r'\mu\input{a}', r'\mu\\',
])
def test_malformed_or_untrusted_formula_is_not_executed(source):
    assert _safe_inline_physics_formula(source) is None
    rendered = tex_escape(source)
    assert r'\(' not in rendered
    if '\\' in source:
        assert r'\textbackslash{}' in rendered


def test_units_do_not_rewrite_symbolic_ratios_or_plain_text():
    assert tex_escape('k/m') == r'\(k/m\)'
    assert tex_escape('T=2T') == r'\(T=2T\)'
    assert tex_escape('2m') == '2m'
    assert tex_escape('Acos(ωt+φ)') == r'\(A\cos(\omega t+\phi )\)'
    assert tex_escape('ordinary English text') == 'ordinary English text'
    assert tex_escape('C_V=20.8 example') == r'\(C_V=20.8 example\)'


def test_fill_answers_share_roots_and_negative_exponents():
    assert tex_escape('√(k/m)；2πsqrt(m/k)') == r'\(\sqrt{k/m}\)；\(2\pi \sqrt{m/k}\)'
    assert _fill_expression_tex('10⁻¹²') == r'\(10^{-12}\)'
    assert _fill_expression_tex('1e-12') == r'\(1\times 10^{-12}\)'
    assert _fill_expression_tex('√2') == r'\(\sqrt{2}\)'
