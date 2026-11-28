from __future__ import annotations

from dataclasses import replace
from pathlib import Path
import sys

import pytest


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from biprism_processing import BiprismMeasurements, calculate_biprism, parse_positions


@pytest.fixture
def sample() -> BiprismMeasurements:
    return BiprismMeasurements(
        fringe_positions=(5.521, 5.242, 5.015, 4.732, 4.517, 4.295, 4.018, 3.815, 3.590, 3.310),
        screen_positions=(114.0, 650.5),
        image_positions=(2.187, 4.711, 2.281, 1.600),
    )


def test_notebook_sample_matches_independent_decimal_reference(sample):
    result = calculate_biprism(sample)
    assert result.interval_count == 5
    assert result.sorted_positions == (
        3.310, 3.590, 3.815, 4.018, 4.295, 4.517, 4.732, 5.015, 5.242, 5.521,
    )
    assert result.paired_differences == pytest.approx((1.207, 1.142, 1.200, 1.224, 1.226))
    # Independent 40-digit Decimal calculation from the notebook's raw readings.
    expected = {
        "fringe_spacing_mm": 0.23996,
        "distance_mm": 536.5,
        "image_separation_1_mm": 2.524,
        "image_separation_2_mm": 0.681,
        "source_separation_mm": 1.311046909915888555,
        "wavelength_mm": 0.0005863910838833487748,
        "wavelength_nm": 586.3910838833487748,
    }
    for field, value in expected.items():
        assert getattr(result, field) == pytest.approx(value, rel=1e-12, abs=1e-15)


def test_adjacent_pair_is_valid_when_n_is_one():
    result = calculate_biprism(BiprismMeasurements(
        fringe_positions=(0.25, 0),
        screen_positions=(500, 0),
        image_positions=(-1, 1, 0, 0.5),
    ))
    assert result.interval_count == 1
    assert result.paired_differences == (0.25,)
    assert result.fringe_spacing_mm == 0.25
    assert result.source_separation_mm == 1
    assert result.wavelength_nm == 500


def test_fringe_entry_order_does_not_change_result(sample):
    expected = calculate_biprism(sample)
    for readings in (
        tuple(reversed(sample.fringe_positions)),
        tuple(sample.fringe_positions[index] for index in (1, 5, 3, 9, 4, 0, 8, 6, 7, 2)),
    ):
        assert calculate_biprism(replace(sample, fringe_positions=readings)) == expected


def test_image_readings_keep_their_measurement_pairs(sample):
    result = calculate_biprism(replace(sample, image_positions=(-10, -6, -9, -8)))
    assert result.image_separation_1_mm == 4
    assert result.image_separation_2_mm == 1
    assert result.source_separation_mm == 2
    reverse_each_pair = calculate_biprism(replace(sample, image_positions=(-6, -10, -8, -9)))
    assert reverse_each_pair == result


def test_coordinate_origins_may_be_zero_or_negative(sample):
    translated = replace(
        sample,
        fringe_positions=tuple(value - 5.521 for value in sample.fringe_positions),
        screen_positions=tuple(value - 650.5 for value in sample.screen_positions),
        image_positions=(2.187 - 4.711, 0, 2.281 - 1.600, 0),
    )
    reference = calculate_biprism(sample)
    result = calculate_biprism(translated)
    assert result.fringe_spacing_mm == pytest.approx(reference.fringe_spacing_mm)
    assert result.distance_mm == reference.distance_mm
    assert result.source_separation_mm == pytest.approx(reference.source_separation_mm)
    assert result.wavelength_nm == pytest.approx(reference.wavelength_nm)


@pytest.mark.parametrize("text, expected", [
    ("[-1, 0；1;\n2，3\t4]", (-1, 0, 1, 2, 3, 4)),
    ("-1e-3 2E-3", (-0.001, 0.002)),
    (" ( -2; 0 ) ", (-2, 0)),
    ("【0，1】", (0, 1)),
])
def test_parse_supports_reading_separators_and_coordinate_signs(text, expected):
    assert parse_positions(text) == expected


@pytest.mark.parametrize("text", [
    "", "[]", "NaN", "inf", "-inf", "1e9999", "1, bad",
    "[1, 2", "1, 2]", "[[1]]", "1/2", "__import__('os')", None,
])
def test_parse_rejects_invalid_input_with_field_label(text):
    with pytest.raises(ValueError, match="条纹位置"):
        parse_positions(text, "条纹位置")


@pytest.mark.parametrize("field, readings, message", [
    ("fringe_positions", (), "偶数"),
    ("fringe_positions", (1,), "偶数"),
    ("fringe_positions", (1, 2, 3), "偶数"),
    ("fringe_positions", (1, 2, 2, 3), "不能重复"),
    ("screen_positions", (114,), "2 个"),
    ("screen_positions", (114, 650, 700), "2 个"),
    ("screen_positions", (114, 114), "距离必须大于 0"),
    ("image_positions", (1, 2), "4 个"),
    ("image_positions", (1, 1, 2, 3), "像位置必须不同"),
    ("image_positions", (1, 2, 3, 3), "像位置必须不同"),
    ("fringe_positions", (0, float("nan")), "有限数值"),
    ("screen_positions", (0, float("inf")), "有限数值"),
    ("image_positions", (0, 1, 0, float("-inf")), "有限数值"),
    ("fringe_positions", (0, True), "有效数字"),
    ("screen_positions", (0, "abc"), "有效数字"),
    ("image_positions", None, "一组位置读数"),
    ("fringe_positions", "0 1", "一组位置读数"),
])
def test_invalid_measurements_raise_actionable_errors(sample, field, readings, message):
    with pytest.raises(ValueError, match=message):
        calculate_biprism(replace(sample, **{field: readings}))


@pytest.mark.parametrize("changes", [
    {"fringe_positions": (-1.7e308, -1.6e308, 1.6e308, 1.7e308)},
    {"screen_positions": (-1e308, 1e308)},
    {"image_positions": (0, 1e200, 0, 1e200)},
    {"image_positions": (0, 1e-200, 0, 1e-200)},
    {"fringe_positions": (0, 1e-300), "screen_positions": (0, 1e308)},
    {"fringe_positions": (0, 1e308)},
])
def test_numeric_overflow_and_underflow_raise_readable_errors(sample, changes):
    with pytest.raises(ValueError, match="数值溢出或精度不足"):
        calculate_biprism(replace(sample, **changes))
