"""Fresnel biprism data processing from 仁爱实验数据处理.ipynb.

All input coordinates use millimetres. Fringe readings must describe 2N
consecutive fringes of the same kind (all bright or all dark). The notebook's
successive-difference method pairs readings N intervals apart. Image readings
remain in their two measured pairs for the lens displacement method.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import re
from statistics import mean


@dataclass(frozen=True)
class BiprismMeasurements:
    fringe_positions: tuple[float, ...]
    screen_positions: tuple[float, ...]
    image_positions: tuple[float, ...]


@dataclass(frozen=True)
class BiprismResult:
    sorted_positions: tuple[float, ...]
    paired_differences: tuple[float, ...]
    interval_count: int
    fringe_spacing_mm: float
    distance_mm: float
    image_separation_1_mm: float
    image_separation_2_mm: float
    source_separation_mm: float
    wavelength_mm: float
    wavelength_nm: float


def _coordinate(value: object, label: str) -> float:
    try:
        if isinstance(value, bool):
            raise ValueError
        number = float(value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{label}必须是有效数字，请仅输入以 mm 为单位的位置读数。") from exc
    if not math.isfinite(number):
        raise ValueError(f"{label}必须是有限数值，不能使用 NaN 或无穷大。")
    return number


def parse_positions(text: str, label: str = "位置读数") -> tuple[float, ...]:
    """Parse coordinates without evaluating code; negative and zero are valid."""
    if not isinstance(text, str):
        raise ValueError(f"{label}必须以文本输入。")
    content = text.strip()
    bracket_pairs = {"[": "]", "(": ")", "【": "】", "（": "）"}
    if content and content[0] in bracket_pairs and content[-1] == bracket_pairs[content[0]]:
        content = content[1:-1].strip()
    tokens = [token for token in re.split(r"[\s,，;；]+", content) if token]
    if not tokens:
        raise ValueError(f"请至少输入一个{label}。")
    return tuple(_coordinate(token, label) for token in tokens)


def _coordinates(values: tuple[float, ...], label: str) -> tuple[float, ...]:
    if isinstance(values, (str, bytes)):
        raise ValueError(f"{label}必须是一组位置读数。")
    try:
        return tuple(_coordinate(value, label) for value in values)
    except TypeError as exc:
        raise ValueError(f"{label}必须是一组位置读数。") from exc


def calculate_biprism(data: BiprismMeasurements) -> BiprismResult:
    """Calculate fringe spacing, virtual-source separation and wavelength.

    Coordinates are not lengths and may be negative or zero. Sorting the
    fringe readings makes their positive physical spacing independent of the
    entry direction. The two image pairs are never sorted together. No
    intermediate value is rounded before computing the wavelength.
    """
    positions = _coordinates(data.fringe_positions, "条纹位置")
    screen = _coordinates(data.screen_positions, "狭缝与测量屏位置")
    images = _coordinates(data.image_positions, "两次成像位置")
    if len(positions) < 2 or len(positions) % 2:
        raise ValueError("请填写至少 2 个且总数为偶数的连续同类条纹位置（全部亮纹或全部暗纹）。")
    if len(set(positions)) != len(positions):
        raise ValueError("条纹位置不能重复，请逐条填写连续同类条纹的位置。")
    if len(screen) != 2:
        raise ValueError("请填写狭缝与测量屏的 2 个位置读数，单位为 mm。")
    if len(images) != 4:
        raise ValueError("请按第一次左、右像及第二次左、右像的顺序填写 4 个位置读数，单位为 mm。")
    if screen[0] == screen[1]:
        raise ValueError("狭缝与测量屏的距离必须大于 0，请检查这两个位置读数。")
    if images[0] == images[1] or images[2] == images[3]:
        raise ValueError("每次成像的两个像位置必须不同，请分别检查两组像位置读数。")

    sorted_positions = tuple(sorted(positions))
    interval_count = len(positions) // 2
    try:
        paired_differences = tuple(
            sorted_positions[index + interval_count] - sorted_positions[index]
            for index in range(interval_count)
        )
        distance = abs(screen[0] - screen[1])
        image_separation_1 = abs(images[0] - images[1])
        image_separation_2 = abs(images[2] - images[3])
        if not all(math.isfinite(value) and value > 0 for value in (
            *paired_differences, distance, image_separation_1, image_separation_2,
        )):
            raise OverflowError
        fringe_spacing = float(mean(paired_differences)) / interval_count
        source_separation = math.sqrt(image_separation_1 * image_separation_2)
        wavelength_mm = fringe_spacing * source_separation / distance
        wavelength_nm = wavelength_mm * 1e6
        if not all(math.isfinite(value) and value > 0 for value in (
            fringe_spacing, source_separation, wavelength_mm, wavelength_nm,
        )):
            raise OverflowError
    except (OverflowError, ZeroDivisionError) as exc:
        raise ValueError("数据导致数值溢出或精度不足，请检查位置读数和单位。") from exc

    return BiprismResult(
        sorted_positions=sorted_positions,
        paired_differences=paired_differences,
        interval_count=interval_count,
        fringe_spacing_mm=fringe_spacing,
        distance_mm=distance,
        image_separation_1_mm=image_separation_1,
        image_separation_2_mm=image_separation_2,
        source_separation_mm=source_separation,
        wavelength_mm=wavelength_mm,
        wavelength_nm=wavelength_nm,
    )
