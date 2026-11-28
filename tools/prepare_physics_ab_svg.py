"""Make inherited SVG text presentation explicit for the Office outline path."""
import sys
from pathlib import Path
from lxml import etree as ET
SVG='http://www.w3.org/2000/svg'
root=ET.fromstring(Path(sys.argv[1]).read_bytes())
for node in root.findall('.//{'+SVG+'}text'):
    for attr in ['font-size','font-family','font-weight','fill','text-anchor']:
        if attr not in node.attrib:
            for parent in node.iterancestors():
                if attr in parent.attrib:
                    node.set(attr,parent.get(attr));break
    if node.text and node.text.strip():
        if len(node):
            raise ValueError('Mixed unpositioned SVG text is not supported')
        span=ET.SubElement(node,'{'+SVG+'}tspan',x=node.get('x','0'),dy='0')
        span.text=node.text;node.text=None
Path(sys.argv[2]).write_bytes(ET.tostring(root,encoding='utf8'))
