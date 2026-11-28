"""Solid specific-heat calculation using copper as the reference sample.

Masses use one common unit (the form uses grams), and measured time intervals
use seconds. Each material may have its own number of repeated measurements.
The comparison uses mean time intervals over the same temperature
range: c_sample = m_cu * mean_dt_sample * c_cu / (m_sample * mean_dt_cu).
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import re
from statistics import mean


COPPER_SPECIFIC_HEAT = 393.0  # J/(kg·℃)


@dataclass(frozen=True)
class SpecificHeatMeasurements:
    m_cu: float
    m_fe: float
    m_al: float
    dt_cu: tuple[float, ...]
    dt_fe: tuple[float, ...]
    dt_al: tuple[float, ...]


@dataclass(frozen=True)
class SpecificHeatResult:
    mean_dt_cu: float
    mean_dt_fe: float
    mean_dt_al: float
    c_fe: float
    c_al: float


def _positive_number(value: object, label: str) -> float:
    try:
        if isinstance(value, bool):
            raise ValueError
        number = float(value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{label}必须是有效数字。") from exc
    if not math.isfinite(number):
        raise ValueError(f"{label}必须是有限数值，不能使用 NaN 或无穷大。")
    if number <= 0:
        raise ValueError(f"{label}必须大于 0。")
    return number


def parse_time_intervals(text: str, label: str = "时间间隔") -> tuple[float, ...]:
    """Read positive numbers separated by spaces, commas or semicolons."""
    if not isinstance(text, str):
        raise ValueError(f"{label}必须以文本输入。")
    content = text.strip()
    bracket_pairs = {"[": "]", "(": ")", "【": "】", "（": "）"}
    if content and content[0] in bracket_pairs and content[-1] == bracket_pairs[content[0]]:
        content = content[1:-1].strip()
    tokens = [token for token in re.split(r"[\s,，;；]+", content) if token]
    if not tokens:
        raise ValueError(f"请至少输入一个{label}。")
    return tuple(_positive_number(token, label) for token in tokens)


def _time_intervals(values: tuple[float, ...], label: str) -> tuple[float, ...]:
    if isinstance(values, (str, bytes)):
        raise ValueError(f"{label}必须是一组时间读数。")
    try:
        readings = tuple(_positive_number(value, label) for value in values)
    except TypeError as exc:
        raise ValueError(f"{label}必须是一组时间读数。") from exc
    if not readings:
        raise ValueError(f"请至少输入一个{label}。")
    return readings


def calculate_specific_heat(data: SpecificHeatMeasurements) -> SpecificHeatResult:
    """Calculate iron and aluminium specific heat in J/(kg·℃), unrounded."""
    m_cu = _positive_number(data.m_cu, "铜的质量")
    m_fe = _positive_number(data.m_fe, "铁的质量")
    m_al = _positive_number(data.m_al, "铝的质量")
    dt_cu = _time_intervals(data.dt_cu, "铜的时间间隔")
    dt_fe = _time_intervals(data.dt_fe, "铁的时间间隔")
    dt_al = _time_intervals(data.dt_al, "铝的时间间隔")

    try:
        mean_dt_cu = float(mean(dt_cu))
        mean_dt_fe = float(mean(dt_fe))
        mean_dt_al = float(mean(dt_al))
        # Using ratios keeps a change of common mass unit from affecting results.
        c_fe = (m_cu / m_fe) * (mean_dt_fe / mean_dt_cu) * COPPER_SPECIFIC_HEAT
        c_al = (m_cu / m_al) * (mean_dt_al / mean_dt_cu) * COPPER_SPECIFIC_HEAT
        if not all(math.isfinite(value) and value > 0 for value in (
            mean_dt_cu, mean_dt_fe, mean_dt_al, c_fe, c_al,
        )):
            raise OverflowError
    except (OverflowError, ZeroDivisionError) as exc:
        raise ValueError("数据导致数值溢出或精度不足，请检查质量、时间读数和单位。") from exc

    return SpecificHeatResult(mean_dt_cu, mean_dt_fe, mean_dt_al, c_fe, c_al)
