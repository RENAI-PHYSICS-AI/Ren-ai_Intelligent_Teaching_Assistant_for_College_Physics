"""Regressions for the labelled, straight-line spring sketch seen in exam PDFs."""
from __future__ import annotations

from copy import deepcopy
import unittest

from exam_diagrams import _diagram_layout, question_diagram


def part(shape, x, y, x2=None, y2=None, label=""):
    return dict(shape=shape, x=x, y=y, x2=x if x2 is None else x2,
                y2=y if y2 is None else y2, label=label)


def screenshot_sketch(*, hatch=False):
    # A straight "spring", small mass box and an axis split around -A, O and A.
    # The axis and its ticks put this sketch beyond the old seven-shape cutoff.
    items = [part("line", 1.2, 5.2, 6.5, 5.2, "k"),
             part("rectangle", 6.5, 4.8, 7.5, 5.6, "m")]
    items.extend(part("line", start, 3.3, end, 3.3)
                 for start, end in ((1.2, 3.2), (3.9, 5.3), (6.0, 7.3), (8.0, 9.2)))
    for x, label in ((3.55, "-A"), (5.65, "O"), (7.65, "A")):
        items += [part("line", x, 3.1, x, 3.6), part("label", x, 3.3, label=label)]
    items.append(part("label", 5.65, 3.05, label="x"))
    if hatch:
        items.append(part("line", 1.2, 4.5, 1.2, 6.0))
        items.extend(part("line", .8, y - .25, 1.2, y) for y in (4.8, 5.3, 5.8))
    return items


STEM = ("一弹簧振子，弹簧劲度系数 k = 100 N/m，振子质量 m = 0.1 kg。"
        "将振子从平衡位置向右拉伸 0.05 m 后由静止释放。求振动的角频率、周期和位移方程。")


class SpringSketchRegressionTests(unittest.TestCase):
    def assert_recognizable_spring(self, items):
        # Connected sloping segments in the spring itself, excluding wall hatches.
        middle = [p for p in items if p["shape"] == "line"
                  and 2 <= p["x"] < p["x2"] <= 6.5 and p["y"] != p["y2"]]
        self.assertGreaterEqual(len(middle), 6)
        for a, b in zip(middle, middle[1:]):
            self.assertEqual((a["x2"], a["y2"]), (b["x"], b["y"]))
            self.assertLess((a["y2"] - a["y"]) * (b["y2"] - b["y"]), 0)

    def test_axis_segments_do_not_hide_an_unclear_spring(self):
        source = screenshot_sketch()
        original = deepcopy(source)
        self.assertGreater(sum(p["shape"] != "label" for p in source), 7)
        result = question_diagram(STEM, source)
        self.assert_recognizable_spring(result)
        self.assertEqual(source, original)
        self.assertNotEqual(tuple(source), result)
        self.assertFalse({"-A", "O", "A", "x"} & {p["label"] for p in result})

    def test_wall_hatches_do_not_count_as_a_coiled_spring(self):
        source = screenshot_sketch(hatch=True)
        diagonals = [p for p in source if p["shape"] == "line"
                     and p["x"] != p["x2"] and p["y"] != p["y2"]]
        self.assertEqual(len(diagonals), 3)
        self.assert_recognizable_spring(question_diagram(STEM, source))

    def test_mass_label_is_inside_the_block_with_clearance_at_both_sizes(self):
        result = question_diagram(STEM, screenshot_sketch())
        for compact in (False, True):
            with self.subTest(compact=compact):
                _, _, shapes, labels = _diagram_layout(result, compact=compact)
                blocks = [shape for shape in shapes if shape[0] == "rectangle"]
                masses = [(x, y) for x, y, label in labels if label == "m"]
                self.assertEqual(len(blocks), 1)
                self.assertEqual(len(masses), 1)
                _, left, bottom, right, top, _ = blocks[0]
                x, y = masses[0]
                self.assertAlmostEqual(x, (left + right) / 2)
                self.assertAlmostEqual(y, (bottom + top) / 2)
                # A 9 pt symbol and its 1 pt mask padding need physical clearance.
                self.assertGreater(min(x - left, right - x), .18)
                self.assertGreater(min(y - bottom, top - y), .18)

    def test_standardizing_an_existing_clear_spring_is_idempotent(self):
        first = question_diagram(STEM, screenshot_sketch(hatch=True))
        self.assertEqual(question_diagram(STEM, first), first)

    def test_mass_labels_on_retained_blocks_are_also_centered(self):
        for label in ("m", "m1", "m_1", "m₁"):
            for compact in (False, True):
                with self.subTest(label=label, compact=compact):
                    source = [part("rectangle", 6.5, 4.8, 7.5, 5.6, label),
                              part("line", 1.2, 5.2, 6.5, 5.2)]
                    _, _, shapes, labels = _diagram_layout(source, compact=compact)
                    _, left, bottom, right, top, _ = shapes[0]
                    self.assertEqual(len(labels), 1)
                    x, y, text = labels[0]
                    self.assertEqual(text, label)
                    self.assertAlmostEqual(x, (left + right) / 2)
                    self.assertAlmostEqual(y, (bottom + top) / 2)

    def test_points_used_in_the_question_are_preserved(self):
        source = tuple(screenshot_sketch())
        for referenced in ("以 O 点为平衡位置", "物块从 A 点释放"):
            with self.subTest(referenced=referenced):
                self.assertEqual(question_diagram(STEM + referenced, source), source)

    def test_special_systems_do_not_lose_their_original_geometry(self):
        source = tuple(screenshot_sketch(hatch=True))
        for condition in ("存在阻尼", "存在摩擦", "受周期力作用", "受水平外力作用",
                          "由驱动机构带动", "受恒力作用", "弹簧为非线性弹簧",
                          "两个质量块", "两根弹簧串联", "两弹簧并联", "耦合振动",
                          "2 根弹簧", "两条弹簧", "连接两物块", "连接多个物体",
                          "两物块的质量分别为 m1 和 m2", "物体质量分别为 m1 和 m2",
                          "置于斜面", "弹簧竖直悬挂", "经滑轮连接重物", "发生碰撞"):
            with self.subTest(condition=condition):
                self.assertEqual(question_diagram(STEM + condition, source), source)


if __name__ == "__main__":
    unittest.main()
