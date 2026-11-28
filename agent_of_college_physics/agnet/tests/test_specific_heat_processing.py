from __future__ import annotations

from dataclasses import replace
from pathlib import Path
import sys

import pytest


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from specific_heat_processing import (
    COPPER_SPECIFIC_HEAT,
    SpecificHeatMeasurements,
    calculate_specific_heat,
    parse_time_intervals,
)


@pytest.fixture
def sample():
    return SpecificHeatMeasurements(
        m_cu=12.7, m_fe=11.1, m_al=4.0,
        dt_cu=(28.35, 29.63, 27.75, 26.55, 27.88),
        dt_fe=(29.43, 30.77, 27.63, 28.95, 30.43),
        dt_al=(22.77, 21.54, 21.66, 22.34, 22.16),
    )


def test_notebook_sample_matches_independent_decimal_reference(sample):
    result = calculate_specific_heat(sample)
    assert COPPER_SPECIFIC_HEAT == 393.0
    # Reference results calculated independently using 45-digit Decimal arithmetic.
    assert result.mean_dt_cu == pytest.approx(28.032, rel=1e-13)
    assert result.mean_dt_fe == pytest.approx(29.442, rel=1e-13)
    assert result.mean_dt_al == pytest.approx(22.094, rel=1e-13)
    assert result.c_fe == pytest.approx(472.265821686412439837, rel=1e-13)
    assert result.c_al == pytest.approx(983.459647902397260274, rel=1e-13)


def test_common_mass_scale_does_not_change_specific_heat(sample):
    grams = calculate_specific_heat(sample)
    kilograms = calculate_specific_heat(replace(
        sample, m_cu=0.0127, m_fe=0.0111, m_al=0.004,
    ))
    assert kilograms.c_fe == pytest.approx(grams.c_fe, rel=1e-13)
    assert kilograms.c_al == pytest.approx(grams.c_al, rel=1e-13)


def test_independent_means_allow_single_and_different_repeat_counts():
    result = calculate_specific_heat(SpecificHeatMeasurements(
        m_cu=10, m_fe=10, m_al=5,
        dt_cu=(10,), dt_fe=(15, 25), dt_al=(2, 4, 9),
    ))
    assert (result.mean_dt_cu, result.mean_dt_fe, result.mean_dt_al) == (10, 20, 5)
    # Longer sample cooling time must be in the numerator, not the denominator.
    assert result.c_fe == 786
    assert result.c_al == 393


@pytest.mark.parametrize("text, expected", [
    ("[1, 2；3;\n4，5\t6]", (1, 2, 3, 4, 5, 6)),
    (" ( 1e-3; 2E-3 ) ", (0.001, 0.002)),
    ("【2，2】", (2, 2)),
    ("（3）", (3,)),
])
def test_parser_accepts_common_separators_brackets_and_repeated_readings(text, expected):
    assert parse_time_intervals(text) == expected


@pytest.mark.parametrize("text", [
    "", "[]", "0", "-1", "NaN", "inf", "1e9999", "True",
    "1, bad", "[1, 2", "1/2", "__import__('os')", None,
])
def test_parser_rejects_invalid_readings_without_evaluating_expressions(text):
    with pytest.raises(ValueError, match="铜的时间间隔"):
        parse_time_intervals(text, "铜的时间间隔")


@pytest.mark.parametrize("field, value, message", [
    ("m_cu", True, "有效数字"),
    ("m_fe", 0, "大于 0"),
    ("m_al", -1, "大于 0"),
    ("m_cu", None, "有效数字"),
    ("m_fe", float("inf"), "有限数值"),
    ("m_al", float("nan"), "有限数值"),
    ("dt_cu", (), "至少输入一个"),
    ("dt_fe", None, "一组时间读数"),
    ("dt_al", "1 2", "一组时间读数"),
    ("dt_cu", (1, False), "有效数字"),
    ("dt_fe", (1, 0), "大于 0"),
    ("dt_al", (1, -1), "大于 0"),
    ("dt_cu", (1, float("nan")), "有限数值"),
    ("dt_fe", (1, float("inf")), "有限数值"),
])
def test_invalid_measurements_raise_readable_errors(sample, field, value, message):
    with pytest.raises(ValueError, match=message):
        calculate_specific_heat(replace(sample, **{field: value}))


@pytest.mark.parametrize("changes", [
    {"m_cu": 1e308, "m_fe": 1e-308},
    {"dt_cu": (1e-308,), "dt_al": (1e308,)},
    {"m_cu": 1e-308, "m_al": 1e308},
])
def test_overflow_and_underflow_raise_actionable_error(sample, changes):
    with pytest.raises(ValueError, match="数值溢出或精度不足"):
        calculate_specific_heat(replace(sample, **changes))
