"""Deterministic torsion-pendulum calculations from 仁爱实验数据处理.ipynb.

Inputs use SI units: periods in seconds, diameters in metres, masses in
kilograms, and the sphere fixture's inertia in kg m². Repeated readings are
averaged before applying the original notebook's equations.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import re
from statistics import mean


@dataclass(frozen=True)
class InertiaMeasurements:
    t0: tuple[float, ...]
    t1: tuple[float, ...]
    t2: tuple[float, ...]
    t3: tuple[float, ...]
    d: tuple[float, ...]
    d1: tuple[float, ...]
    d2: tuple[float, ...]
    d3: tuple[float, ...]
    m: float
    m1: float
    m2: float
    sphere_fixture_inertia: float = 0.179e-4


@dataclass(frozen=True)
class InertiaResult:
    means: dict[str, float]
    i1_theory: float
    i0: float
    k: float
    i2_measured: float
    i2_theory: float
    eta1: float
    i3_measured: float
    i3_theory: float
    eta2: float


_SERIES_LABELS = {
    "t0": "空载周期 T₀",
    "t1": "圆盘周期 T₁",
    "t2": "圆环周期 T₂",
    "t3": "球体周期 T₃",
    "d": "圆盘直径 D",
    "d1": "圆环外径 D₁",
    "d2": "圆环内径 D₂",
    "d3": "球体直径 D₃",
}


def _number(value: object, label: str, *, allow_zero: bool = False) -> float:
    try:
        if isinstance(value, bool):
            raise ValueError
        number = float(value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{label}必须是有效数字。") from exc
    if not math.isfinite(number):
        raise ValueError(f"{label}必须是有限数值，不能使用 NaN 或无穷大。")
    if number < 0 or (number == 0 and not allow_zero):
        requirement = "大于或等于 0" if allow_zero else "大于 0"
        raise ValueError(f"{label}必须{requirement}。")
    return number


def parse_measurements(text: str, label: str = "测量值") -> tuple[float, ...]:
    """Parse one or more positive readings, optionally in Julia-style brackets.

    Whitespace, commas, semicolons and their Chinese equivalents separate
    readings. Expressions and code are never evaluated.
    """
    if not isinstance(text, str):
        raise ValueError(f"{label}必须以文本输入。")
    content = text.strip()
    if content.startswith("[") and content.endswith("]"):
        content = content[1:-1].strip()
    tokens = [token for token in re.split(r"[\s,，;；]+", content) if token]
    if not tokens:
        raise ValueError(f"请至少输入一个{label}。")
    return tuple(_number(token, label) for token in tokens)


def _readings_mean(values: tuple[float, ...], label: str) -> float:
    if isinstance(values, (str, bytes)):
        raise ValueError(f"{label}必须是一组测量值。")
    try:
        readings = tuple(_number(value, label) for value in values)
    except TypeError as exc:
        raise ValueError(f"{label}必须是一组测量值。") from exc
    if not readings:
        raise ValueError(f"请至少输入一个{label}。")
    return float(mean(readings))


def calculate_inertia(data: InertiaMeasurements) -> InertiaResult:
    """Calculate inertia and relative discrepancies using the notebook's RI.

    ``eta1`` and ``eta2`` are ratios (multiply by 100 for percent). As in the
    source notebook, their denominators are the measured inertia. The sphere
    measurement subtracts its fixture inertia, not the empty tray inertia.
    """
    means = {
        field: _readings_mean(getattr(data, field), label)
        for field, label in _SERIES_LABELS.items()
    }
    m = _number(data.m, "圆盘质量 m")
    m1 = _number(data.m1, "圆环质量 m₁")
    m2 = _number(data.m2, "球体质量 m₂")
    fixture = _number(data.sphere_fixture_inertia, "球体夹具转动惯量", allow_zero=True)
    if means["t1"] <= means["t0"]:
        raise ValueError("圆盘周期 T₁ 的平均值必须大于空载周期 T₀ 的平均值。")
    if means["d1"] <= means["d2"]:
        raise ValueError("圆环外径 D₁ 的平均值必须大于内径 D₂ 的平均值。")
    if means["t2"] <= means["t0"]:
        raise ValueError("圆环实测转动惯量必须大于 0，圆环周期 T₂ 的平均值必须大于空载周期 T₀。")

    try:
        t0_squared = means["t0"] ** 2
        denominator = means["t1"] ** 2 - t0_squared
        i1_theory = m * means["d"] ** 2 / 8
        i0 = i1_theory * t0_squared / denominator
        k = 4 * math.pi**2 * i1_theory / denominator
        i2_measured = k * means["t2"] ** 2 / (4 * math.pi**2) - i0
        i2_theory = m1 * (means["d1"] ** 2 + means["d2"] ** 2) / 8
        i3_measured = k * means["t3"] ** 2 / (4 * math.pi**2) - fixture
        i3_theory = m2 * means["d3"] ** 2 / 10
        if not all(
            math.isfinite(value)
            for value in (i1_theory, i0, k, i2_measured, i2_theory, i3_measured, i3_theory)
        ):
            raise OverflowError
        if i2_measured <= 0:
            raise ValueError("圆环实测转动惯量必须大于 0，请检查圆环周期 T₂ 和空载周期 T₀。")
        if i3_measured <= 0:
            raise ValueError("球体实测转动惯量必须大于 0，请检查球体周期 T₃ 和夹具转动惯量。")
        if min(i1_theory, i0, k, i2_theory, i3_theory) <= 0:
            raise OverflowError
        eta1 = abs(i2_measured - i2_theory) / i2_measured
        eta2 = abs(i3_measured - i3_theory) / i3_measured
        if not math.isfinite(eta1) or not math.isfinite(eta2):
            raise OverflowError
    except (OverflowError, ZeroDivisionError) as exc:
        raise ValueError("数据导致数值溢出或精度不足，请检查测量值和单位。") from exc

    return InertiaResult(
        means=means,
        i1_theory=i1_theory,
        i0=i0,
        k=k,
        i2_measured=i2_measured,
        i2_theory=i2_theory,
        eta1=eta1,
        i3_measured=i3_measured,
        i3_theory=i3_theory,
        eta2=eta2,
    )
