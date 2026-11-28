from __future__ import annotations

from dataclasses import replace
from pathlib import Path
import sys

import pytest


APP_DIR = Path(__file__).resolve().parents[1]
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from inertia_processing import InertiaMeasurements, calculate_inertia, parse_measurements


@pytest.fixture
def sample() -> InertiaMeasurements:
    return InertiaMeasurements(
        t0=(0.5041,), t1=(0.8617,), t2=(1.073,), t3=(0.9357,),
        d=(0.09886,), d1=(0.09829,), d2=(0.09373,), d3=(0.12256,),
        m=0.716, m1=0.7042, m2=0.9465,
    )


def test_notebook_sample_matches_independent_decimal_reference(sample):
    result = calculate_inertia(sample)
    # Independently evaluated with 55-digit Decimal arithmetic and a decimal pi.
    expected = {
        "i1_theory": 0.0008747103142,
        "i0": 0.00045510648494110052356,
        "k": 0.070703248112377825615,
        "i2_measured": 0.0016068479926109839871,
        "i2_theory": 0.001623730011925,
        "eta1": 0.010506295176424401208,
        "i3_measured": 0.0015501246583789522894,
        "i3_theory": 0.00142173325824,
        "eta2": 0.082826500078527876437,
    }
    for name, value in expected.items():
        assert getattr(result, name) == pytest.approx(value, rel=1e-12, abs=1e-15)
    assert result.means == {
        name: getattr(sample, name)[0]
        for name in ("t0", "t1", "t2", "t3", "d", "d1", "d2", "d3")
    }


def test_repeated_readings_are_averaged_before_squaring(sample):
    repeated = replace(
        sample,
        t0=(0.4041, 0.6041), t1=(0.7617, 0.8617, 0.9617),
        t2=(0.973, 1.173), t3=(0.8357, 1.0357),
        d=(0.08886, 0.10886), d1=(0.08829, 0.10829),
        d2=(0.08373, 0.10373), d3=(0.11256, 0.13256),
    )
    result = calculate_inertia(repeated)
    reference = calculate_inertia(sample)
    for name in result.__dataclass_fields__:
        assert getattr(result, name) == pytest.approx(getattr(reference, name))


def test_si_dimensions_have_expected_scaling(sample):
    # A fixture-free system with all lengths doubled has four times the inertia.
    base_data = replace(sample, sphere_fixture_inertia=0)
    base = calculate_inertia(base_data)
    scaled = calculate_inertia(replace(
        base_data, d=(0.19772,), d1=(0.19658,), d2=(0.18746,), d3=(0.24512,),
    ))
    for field in ("i1_theory", "i0", "k", "i2_measured", "i2_theory", "i3_measured", "i3_theory"):
        assert getattr(scaled, field) == pytest.approx(4 * getattr(base, field))
    assert scaled.eta1 == pytest.approx(base.eta1)
    assert scaled.eta2 == pytest.approx(base.eta2)


def test_sphere_uses_configurable_fixture_not_empty_tray(sample):
    base = calculate_inertia(sample)
    without_fixture = calculate_inertia(replace(sample, sphere_fixture_inertia=0))
    assert without_fixture.i3_measured - base.i3_measured == pytest.approx(0.179e-4)
    assert without_fixture.i2_measured == base.i2_measured


@pytest.mark.parametrize("text, expected", [
    ("0.5", (0.5,)),
    ("[0.5, 0.6；0.7;\n0.8，0.9\t1]", (0.5, 0.6, 0.7, 0.8, 0.9, 1.0)),
    ("1e-3 2E-3", (0.001, 0.002)),
    ("  [ 1; 2; 3 ]  ", (1.0, 2.0, 3.0)),
])
def test_parse_readings(text, expected):
    assert parse_measurements(text) == expected


@pytest.mark.parametrize("text", [
    "", " ", "[]", "[,，;；]", "0", "-1", "NaN", "inf", "-inf", "1e9999",
    "1, bad", "[1, 2", "1, 2]", "[[1]]", "1/2", "__import__('os')", None,
])
def test_parse_rejects_invalid_readings_with_field_label(text):
    with pytest.raises(ValueError, match="圆盘周期"):
        parse_measurements(text, "圆盘周期")


@pytest.mark.parametrize("field", ["t0", "t1", "t2", "t3", "d", "d1", "d2", "d3"])
@pytest.mark.parametrize("readings", [(), (0,), (-1,), (float("nan"),), (float("inf"),), ("abc",), None, "0.5"])
def test_calculate_validates_each_series(sample, field, readings):
    with pytest.raises(ValueError):
        calculate_inertia(replace(sample, **{field: readings}))


@pytest.mark.parametrize("field", ["m", "m1", "m2"])
@pytest.mark.parametrize("mass", [0, -1, float("nan"), float("inf"), "abc", None])
def test_calculate_validates_each_mass(sample, field, mass):
    with pytest.raises(ValueError):
        calculate_inertia(replace(sample, **{field: mass}))


@pytest.mark.parametrize("fixture", [-1, float("nan"), float("inf"), None])
def test_calculate_rejects_invalid_fixture(sample, fixture):
    with pytest.raises(ValueError, match="夹具"):
        calculate_inertia(replace(sample, sphere_fixture_inertia=fixture))


@pytest.mark.parametrize("changes, message", [
    ({"t1": (0.5041,)}, "T₁"),
    ({"t1": (0.4,)}, "T₁"),
    ({"d1": (0.09373,)}, "外径"),
    ({"d1": (0.09,)}, "外径"),
    ({"t2": (0.5041,)}, "圆环实测"),
    ({"t2": (0.4,)}, "圆环实测"),
    ({"sphere_fixture_inertia": 1}, "球体实测"),
])
def test_calculate_rejects_inconsistent_measurements(sample, changes, message):
    with pytest.raises(ValueError, match=message):
        calculate_inertia(replace(sample, **changes))


@pytest.mark.parametrize("changes", [
    {"d": (1e200,)},
    {"m": 1e308, "d": (10,)},
    {"t0": (1e-200,), "t1": (2e-200,)},
    {"t3": (1e200,)},
])
def test_extreme_inputs_raise_readable_value_error(sample, changes):
    with pytest.raises(ValueError, match="数值溢出或精度不足"):
        calculate_inertia(replace(sample, **changes))
