from __future__ import annotations

import math
import unittest
from copy import deepcopy
from xml.etree import ElementTree

from exam_diagrams import (question_diagram, diagram_svg, diagram_tikz,
                           validate_diagram, _diagram_layout)


def part(shape="line", x=2, y=4, x2=8, y2=4, label=""):
    return dict(shape=shape, x=x, y=y, x2=x2, y2=y2, label=label)


class DiagramPresentationTests(unittest.TestCase):
    def test_young_sketch_has_openings_screen_and_two_paths(self):
        original = [part(x2=2, y2=8, label="d"), part(x=8, x2=8, y2=8)]
        before = deepcopy(original)
        diagram = question_diagram("双缝干涉实验中，双缝间距 d 增大，条纹间距如何变化？", original)
        self.assertEqual(original, before)
        barrier = [p for p in diagram if p["shape"] == "line" and p["x"] == p["x2"] == 2.5]
        self.assertEqual(len(barrier), 3)
        self.assertLess(barrier[0]["y2"], barrier[1]["y"])
        self.assertLess(barrier[1]["y2"], barrier[2]["y"])
        rays = [p for p in diagram if p["x"] == 2.5 and p["x2"] == 8.5]
        self.assertEqual(len(rays), 2)
        self.assertEqual((rays[0]["x2"], rays[0]["y2"]), (rays[1]["x2"], rays[1]["y2"]))
        self.assertIn("d", [p["label"] for p in diagram])
        self.assertNotIn("L", [p["label"] for p in diagram])
        self.assertNotIn("D", [p["label"] for p in diagram])
        self.assertTrue(any(p["label"] == "屏" for p in diagram))

    def test_distance_label_requires_given_variable(self):
        for variable in ("L", "D"):
            diagram = question_diagram(f"杨氏双缝实验，缝屏距离 {variable}，条纹间距如何变化？", [part()])
            self.assertIn(variable, [p["label"] for p in diagram])

    def test_spring_has_zigzag_and_no_invented_initial_conditions(self):
        diagram = question_diagram("一弹簧振子，劲度系数 k，质量 m，从平衡位置向右拉伸 0.05 m 后释放。", [part(label="k")])
        diagonal = [p for p in diagram if p["shape"] == "line" and p["x"] != p["x2"] and p["y"] != p["y2"]]
        self.assertGreaterEqual(len(diagonal), 7)
        self.assertTrue(any(p["shape"] == "rectangle" for p in diagram))
        self.assertFalse(any(p["shape"] == "arrow" for p in diagram))
        labels = [p["label"] for p in diagram]
        self.assertIn("m", labels)
        self.assertIn("k", labels)
        for invented in ("-A", "A", "0.05", "O", "x"):
            self.assertNotIn(invented, labels)

    def test_direction_only_when_explicit(self):
        diagram = question_diagram("水平弹簧振子，质量 m，取向右为正方向。", [part()])
        self.assertTrue(any(p["shape"] == "arrow" and p["x2"] > p["x"] for p in diagram))

    def test_metre_unit_does_not_invent_mass_symbol(self):
        diagram = question_diagram("水平弹簧振子，质量为 0.1 kg，向右拉伸 0.05 m。", [part()])
        self.assertNotIn("m", [p["label"] for p in diagram])

    def test_referenced_points_are_not_removed_by_a_template(self):
        original = (part(label="P"),)
        self.assertEqual(question_diagram("双缝干涉实验，求屏上 P 点的条纹级次", original), original)

    def test_uncertain_special_detailed_or_missing_diagrams_are_retained(self):
        original = (part(),)
        for stem in ("光栅的多缝干涉", "双缝干涉，其中一缝前插入玻璃片", "双缝实验采用斜入射",
                     "两个水平弹簧连接同一物块", "竖直弹簧振子向右受力", "斜面上水平弹簧振子",
                     "一弹簧振子，质量 m，求角频率", "光的折射", "水平弹簧振子发生碰撞"):
            with self.subTest(stem=stem):
                self.assertEqual(question_diagram(stem, original), original)
        detailed = tuple(part(x=1 + i / 10, y2=4 + i / 10) for i in range(10))
        self.assertEqual(question_diagram("双缝干涉实验", detailed), detailed)
        self.assertEqual(question_diagram("水平弹簧振子", []), ())

    def test_templates_stay_within_bounded_schema(self):
        for stem in ("杨氏双缝实验，d，L", "水平弹簧振子质量 m，劲度系数 k，取向右为正方向"):
            diagram = question_diagram(stem, [part()])
            validated = validate_diagram(list(diagram), lambda text, *args, **kwargs: text, ValueError)
            self.assertEqual(validated, diagram)

    def test_sparse_geometry_is_enlarged_and_height_is_bounded(self):
        items = (part(x=4, y=4, x2=6, y2=5, label="F"),)
        for compact, max_width, max_height in ((True, 5.2, 2.2), (False, 6.0, 2.8)):
            width, height, shapes, labels = _diagram_layout(items, compact)
            self.assertLessEqual(width, max_width + .001)
            self.assertLessEqual(height, max_height + .001)
            self.assertGreater(math.dist(shapes[0][1:3], shapes[0][3:5]), 3)
            text = diagram_tikz(items, str, compact=compact)
            self.assertIn(r"\fontsize{9}{10}", text)
            self.assertIn("fill=white", text)
            self.assertNotIn(r"\begin{center}", text)
            self.assertNotIn("rectangle (10,10)", text)

    def test_circle_remains_round_and_svg_uses_identical_layout(self):
        items = (part("circle", 5, 5, 7, 5, "q"), part("line", 1, 1, 9, 1))
        for compact in (False, True):
            width, height, shapes, labels = _diagram_layout(items, compact)
            root = ElementTree.fromstring(diagram_svg(items, compact=compact))
            self.assertEqual(root.attrib["width"], f"{width:g}cm")
            self.assertEqual(root.attrib["height"], f"{height:g}cm")
            circle = root.find(".//{http://www.w3.org/2000/svg}circle")
            self.assertAlmostEqual(float(circle.attrib["r"]), shapes[0][5] * 100, places=3)
            self.assertIn(f"circle [radius={shapes[0][5]:g}cm]", diagram_tikz(items, str, compact=compact))
            self.assertNotIn("ellipse", diagram_tikz(items, str, compact=compact))
            text = root.find(".//{http://www.w3.org/2000/svg}text")
            self.assertAlmostEqual(float(text.attrib["x"]), labels[0][0] * 100, places=3)
            self.assertAlmostEqual(float(text.attrib["y"]), (height - labels[0][1]) * 100, places=3)

    def test_existing_canvas_aspect_and_label_anchor_are_preserved(self):
        items = (part(x=2, y=3, x2=6, y2=7, label="S1"),)
        _, _, shapes, labels = _diagram_layout(items)
        _, x, y, x2, y2, _ = shapes[0]
        self.assertAlmostEqual((x2 - x) / (y2 - y), .48 / .28)
        self.assertAlmostEqual(labels[0][0], x)
        self.assertGreater(labels[0][1], y)

    def test_labels_draw_after_geometry_and_xml_is_escaped(self):
        items = (part(label="A&B"), part("line", 1, 2, 7, 9))
        tikz = diagram_tikz(items, lambda text: text.replace("&", r"\&"))
        self.assertGreater(tikz.index(r"\node"), tikz.rindex(r"\draw"))
        root = ElementTree.fromstring(diagram_svg(items))
        self.assertEqual(root.find(".//{http://www.w3.org/2000/svg}text").text, "A&B")


if __name__ == "__main__":
    unittest.main()
