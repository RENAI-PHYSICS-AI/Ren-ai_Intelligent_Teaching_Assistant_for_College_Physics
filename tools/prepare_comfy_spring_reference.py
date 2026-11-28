"""Extract existing editable apparatus elements; do not draw a new diagram."""
from pathlib import Path
from copy import deepcopy
import xml.etree.ElementTree as ET

src = Path("D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new/大学物理A和B/大学物理B/01_简谐振动的规律与动力学/assets/page-03.svg")
source_root = ET.parse(src).getroot()
ns = "http://www.w3.org/2000/svg"
ET.register_namespace("", ns)
result = ET.Element(f"{{{ns}}}svg", {"width": "1280", "height": "720", "viewBox": "0 200 1600 900"})
copied = 0
for element in source_root:
    tag = element.tag.rsplit("}", 1)[-1]
    keep = tag in {"rect", "polyline"}
    if tag == "line":
        keep = (element.get("x1") == "170" and element.get("y1") in {"375", "625"}) or element.get("x1") == "146"
    if keep:
        result.append(deepcopy(element))
        copied += 1
if copied != 15:
    raise RuntimeError(f"Unexpected source apparatus structure: {copied} elements")
dest = Path("tmp/physics_comfy_20261018/spring_geometry_reference.svg")
dest.parent.mkdir(parents=True, exist_ok=True)
ET.ElementTree(result).write(dest, encoding="utf-8", xml_declaration=True)
print(dest)
