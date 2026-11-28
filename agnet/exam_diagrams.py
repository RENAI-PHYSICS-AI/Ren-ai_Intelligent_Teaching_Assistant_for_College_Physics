"""Bounded, declarative exam figures: no model-supplied executable drawing code."""
from __future__ import annotations

import math
import re
from html import escape

DIAGRAM_SCHEMA = {
    "type": "array", "maxItems": 24,
    "items": {
        "type": "object", "additionalProperties": False,
        "required": ["shape", "x", "y", "x2", "y2", "label"],
        "properties": {
            "shape": {"type": "string", "enum": ["line", "arrow", "rectangle", "circle", "label"]},
            **{key: {"type": "number", "minimum": 0.3, "maximum": 9.7}
               for key in ("x", "y", "x2", "y2")},
            "label": {"type": "string", "maxLength": 24},
        },
    },
}


def validate_diagram(value, text_validator, error_type):
    if not isinstance(value, list) or len(value) > 24:
        raise error_type("diagram 必须为最多24个图元的数组。")
    result = []
    for item in value:
        if not isinstance(item, dict) or set(item) != {"shape", "x", "y", "x2", "y2", "label"}:
            raise error_type("题图图元字段不完整或包含未知字段。")
        if item["shape"] not in {"line", "arrow", "rectangle", "circle", "label"}:
            raise error_type("不支持的题图图元。")
        for key in ("x", "y", "x2", "y2"):
            val = item[key]
            if type(val) not in (int, float) or not math.isfinite(val) or not 0.3 <= val <= 9.7:
                raise error_type("题图坐标必须为0.3～9.7之间的有限数值。")
        if item["shape"] == "circle":
            radius = abs(item["x2"] - item["x"])
            if radius <= 0 or any(not radius <= item[key] <= 10 - radius for key in ("x", "y")):
                raise error_type("题图圆的半径无效或越出画布。")
        label = text_validator(item["label"], "题图标注", minimum=0, maximum=24)
        result.append({**item, "label": label})
    if result and not any(item["shape"] != "label" for item in result):
        raise error_type("题图不能只有文字标注，必须包含实际图形。")
    return tuple(result)


def _part(shape, x, y, x2=None, y2=None, label=""):
    return dict(shape=shape, x=x, y=y, x2=x if x2 is None else x2,
                y2=y if y2 is None else y2, label=label)


def _has_variable(stem, variable):
    return bool(re.search(r"(?<![A-Za-z])" + re.escape(variable) + r"(?![A-Za-z])", stem))


def _young_diagram(stem):
    # Two actual openings in the slit plate, and two paths to the same screen point.
    items = [_part("line", 2.5, a, 2.5, b) for a, b in ((2.8, 4.0), (4.3, 5.7), (6.0, 7.2))]
    items += [_part("line", 8.5, 2.8, 8.5, 7.2),
              _part("line", 2.5, 4.15, 8.5, 6.2), _part("line", 2.5, 5.85, 8.5, 6.2),
              _part("label", 2.5, 7.7, label="双缝"), _part("label", 8.5, 7.7, label="屏")]
    if _has_variable(stem, "d"):
        items += [_part("line", 1.5, 4.15, 1.5, 5.85),
                  _part("line", 1.3, 4.15, 2.2, 4.15), _part("line", 1.3, 5.85, 2.2, 5.85),
                  _part("label", .9, 5, label="d")]
    distance = "L" if _has_variable(stem, "L") else "D" if _has_variable(stem, "D") else ""
    if distance:
        items += [_part("line", 2.5, 2.1, 8.5, 2.1),
                  _part("line", 2.5, 1.9, 2.5, 2.3), _part("line", 8.5, 1.9, 8.5, 2.3),
                  _part("label", 5.5, 2.6, label=distance)]
    return tuple(items)


def _spring_diagram(stem):
    items = [_part("line", 1.3, 4.1, 1.3, 6.1)]
    items += [_part("line", 1, y - .3, 1.3, y) for y in (4.4, 5.1, 5.8)]
    vertices = [(1.3, 5.1), (2.1, 5.1), (2.4, 5.5), (3, 4.7), (3.6, 5.5),
                (4.2, 4.7), (4.8, 5.5), (5.4, 4.7), (6, 5.5), (6.3, 5.1), (7, 5.1)]
    items += [_part("line", *a, *b) for a, b in zip(vertices, vertices[1:])]
    items += [_part("rectangle", 7, 4.3, 8.1, 5.9),
              _part("line", 1.3, 4.15, 8.8, 4.15),
              _part("label", 4.2, 6.1, label="k" if _has_variable(stem, "k") else "弹簧")]
    if re.search(r"质量\s*(?:为|是)?\s*(?:\\\(|\$)?m(?![A-Za-z])", stem):
        items.append(_part("label", 7.55, 5.1, label="m"))
    # An arrow asserts a positive direction; use it only when the question states one.
    if re.search(r"(?:向右|右方).{0,8}(?:为正|正方向)|(?:正方向).{0,8}(?:向右|右方)", stem):
        items.append(_part("arrow", 6.8, 3.3, 8.8, 3.3, label="x"))
    return tuple(items)


def question_diagram(stem, items):
    """Render clear basic spring systems and repair sparse standard optics sketches.

    Call this with the same stem and stored primitives for both TeX and SVG exports.
    No missing diagram is fabricated here, and unfamiliar systems pass through
    unchanged. Templates contain geometry, never a computed exam answer.
    """
    items = tuple(items)
    geometry = [item for item in items if item["shape"] != "label"]
    if not geometry:
        return items
    # Do not replace a referenced point with an unlabelled generic arrangement.
    if any(re.fullmatch(r"(?:S_?[12]|S[₁₂]|P|O|A|B)", item["label"])
           and item["label"] in stem for item in items):
        return items
    diagonals = sum(item["shape"] in ("line", "arrow") and
                    item["x"] != item["x2"] and item["y"] != item["y2"] for item in geometry)
    if (len(geometry) <= 7
            and re.search(r"双缝.*干涉|(?:杨氏|杨式|杨)?双缝(?:实验|试验)", stem)
            and not re.search(r"三缝|多缝|光栅|薄膜|玻璃片|介质|浸入|倾斜|斜入射|移动.*缝|缝.*移动", stem)
            and diagonals < 2):
        return _young_diagram(stem)
    if ("弹簧" in stem and re.search(r"振子|振动|物块|小球|质量", stem)
            and re.search(r"水平|向右|左右|横向", stem)
            and not re.search(r"竖直|垂直|斜面|斜置|倾斜|悬挂|悬吊|转动|旋转|滑轮|碰撞|串联|并联|耦合|两根|两个|两弹簧|双弹簧|多根|多弹簧|两侧|阻尼|摩擦|驱动|外力|周期力|水平力|恒力|非线性|变劲度", stem)
            and not re.search(r"[2-9二三四五六七八九两]\s*(?:根|条|个|只)\s*(?:相同的?|不同的?)?\s*弹簧|(?:两|多)(?:个|只)?(?:物块|物体|小球|质点)|[2-9]\s*(?:个|只)\s*(?:物块|物体|小球|质点)|m(?:_?1|₁).*m(?:_?2|₂)", stem)):
        # Axis ticks and wall hatching can make a poor straight-line sketch look
        # "detailed" by primitive count. Use the question's physical setup here.
        # The template places m inside the block and draws an actual zigzag spring.
        return _spring_diagram(stem)
    return items


def _diagram_layout(items, compact=False):
    """One physical layout shared by TikZ and SVG, in centimetres.

    Project the established 4.8 by 2.8 cm canvas first, then fit actual geometry
    instead of reserving all ten input units. Uniform fitting preserves that
    geometry and round circles. Label margins are physical, so compact diagrams
    retain readable type rather than shrinking their labels.
    """
    bounds = []
    for item in items:
        x, y, x2, y2 = item["x"] * .48, item["y"] * .28, item["x2"] * .48, item["y2"] * .28
        if item["shape"] == "circle":
            radius = abs(item["x2"] - item["x"]) * .28
            bounds += [(x - radius, y - radius), (x + radius, y + radius)]
        elif item["shape"] == "label":
            bounds.append((x, y))
        else:
            bounds += [(x, y), (x2, y2)]
    min_x, min_y = (min(point[index] for point in bounds) for index in (0, 1))
    max_x, max_y = (max(point[index] for point in bounds) for index in (0, 1))
    target_w, target_h = (5.2, 2.2) if compact else (6.0, 2.8)
    scale = min((target_w - 1.0) / max(max_x - min_x, .5),
                (target_h - .65) / max(max_y - min_y, .5))
    width, height = (max_x - min_x) * scale + 1.0, (max_y - min_y) * scale + .65
    shapes, labels = [], []
    for item in items:
        x, y = (item["x"] * .48 - min_x) * scale + .5, (item["y"] * .28 - min_y) * scale + .3
        x2, y2 = (item["x2"] * .48 - min_x) * scale + .5, (item["y2"] * .28 - min_y) * scale + .3
        shape = item["shape"]
        shapes.append((shape, x, y, x2, y2, abs(item["x2"] - item["x"]) * .28 * scale))
        if item["label"]:
            # Existing shape labels refer to their starting point, not the
            # midpoint of a ray or an object's centre. Explicit label primitives
            # in the controlled templates carry their own unambiguous position.
            if shape == "rectangle" and re.fullmatch(r"m(?:_?\d+|[₀₁₂₃₄₅₆₇₈₉]+)?", item["label"]):
                lx, ly = (x + x2) / 2, (y + y2) / 2
            else:
                lx, ly = x, y if shape == "label" else y + .18
            labels.append((lx, ly, item["label"]))
    return width, height, shapes, labels


def diagram_tikz(items, tex_escape, *, compact=False):
    if not items:
        return ""
    width, height, shapes, labels = _diagram_layout(items, compact)
    lines = [r"\par{\centering", r"\begin{tikzpicture}[x=1cm,y=1cm,line width=.5pt,font=\fontsize{9}{10}\selectfont]",
             f"\\path[use as bounding box] (0,0) rectangle ({width:g},{height:g});"]
    for shape, x, y, x2, y2, radius in shapes:
        start, end = f"({x:g},{y:g})", f"({x2:g},{y2:g})"
        if shape in ("line", "arrow"):
            lines.append(f"\\draw{'[->]' if shape == 'arrow' else ''} {start} -- {end};")
        elif shape == "rectangle":
            lines.append(f"\\draw {start} rectangle {end};")
        elif shape == "circle":
            lines.append(f"\\draw {start} circle [radius={radius:g}cm];")
    for x, y, label in labels:
        lines.append(f"\\node[fill=white,inner sep=1pt] at ({x:g},{y:g}) {{{tex_escape(label)}}};")
    return "\n".join(lines + [r"\end{tikzpicture}", r"\par}"]) + "\n"


def diagram_svg(items, *, compact=False):
    if not items:
        return b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>\n'
    width, height, shapes, labels = _diagram_layout(items, compact)
    # Use one hundred SVG units per cm; font size corresponds to the same 9 pt.
    pixels = 100
    lines = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width:g}cm" height="{height:g}cm" viewBox="0 0 {width * pixels:g} {height * pixels:g}">',
             '<defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L5,3 L0,6" fill="none" stroke="black"/></marker></defs>',
             '<g stroke="black" stroke-width="1.76" fill="none">']
    for shape, x, y, x2, y2, radius in shapes:
        x, x2, y, y2 = x * pixels, x2 * pixels, (height - y) * pixels, (height - y2) * pixels
        if shape in ('line', 'arrow'):
            marker = ' marker-end="url(#arrow)"' if shape == 'arrow' else ''
            lines.append(f'<line x1="{x:g}" y1="{y:g}" x2="{x2:g}" y2="{y2:g}"{marker}/>')
        elif shape == 'rectangle':
            lines.append(f'<rect x="{min(x,x2):g}" y="{min(y,y2):g}" width="{abs(x2-x):g}" height="{abs(y2-y):g}"/>')
        elif shape == 'circle':
            lines.append(f'<circle cx="{x:g}" cy="{y:g}" r="{radius * pixels:g}"/>')
    lines.append('</g>')
    for x, y, label in labels:
        lines.append(f'<text x="{x * pixels:g}" y="{(height - y) * pixels:g}" text-anchor="middle" dominant-baseline="central" font-size="31.75" font-family="serif" fill="black" stroke="white" stroke-width="6" paint-order="stroke fill">{escape(label)}</text>')
    return ('\n'.join(lines) + '\n</svg>\n').encode('utf-8')
