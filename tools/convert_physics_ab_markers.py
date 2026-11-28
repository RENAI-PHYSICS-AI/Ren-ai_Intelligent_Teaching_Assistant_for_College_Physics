"""Expand our generated scientific SVG arrow markers into explicit polygons."""
import math,re
from pathlib import Path
from lxml import etree as ET
NS='http://www.w3.org/2000/svg'
base=Path('tmp/physics_ab_20261014/figures')
for name in ['stopping_voltage','photoelectric_iv','ultraviolet_catastrophe','compton90','rectangle_cycle','refrigerator']:
    file=base/(name+'.svg');root=ET.fromstring(file.read_bytes())
    markers={m.get('id'):m for m in root.findall('.//{'+NS+'}marker')}
    count=0
    for p in list(root.findall('.//{'+NS+'}path')):
        marker=p.get('marker-end')
        if not marker:continue
        m=markers[re.fullmatch(r'url\(#(.+)\)',marker)[1]]
        tokens=re.findall(r'[MLHV]|[-+]?(?:\d*\.)?\d+',p.get('d',''))
        x=y=0;last=None;i=0
        while i<len(tokens):
            cmd=tokens[i];i+=1;last=(x,y)
            if cmd in ('M','L'):x,y=map(float,tokens[i:i+2]);i+=2
            elif cmd=='H':x=float(tokens[i]);i+=1
            elif cmd=='V':y=float(tokens[i]);i+=1
            else:raise ValueError('Unsupported marker path')
        dx,dy=x-last[0],y-last[1];length=math.hypot(dx,dy)
        if not length:raise ValueError('Zero-length arrow')
        ux,uy=dx/length,dy/length
        width=p.get('stroke-width')
        if width is None:
            for parent in p.iterancestors():
                if parent.get('stroke-width') is not None:width=parent.get('stroke-width');break
        width=float(width or '1');head=8*width;half=4*width
        color=m.find('{'+NS+'}path').get('fill')
        points=[(x,y),(x-head*ux-half*uy,y-head*uy+half*ux),(x-head*ux+half*uy,y-head*uy-half*ux)]
        polygon=ET.Element('{'+NS+'}polygon',points=' '.join(f'{a:g},{b:g}' for a,b in points),fill=color,stroke='none')
        p.addnext(polygon);del p.attrib['marker-end'];count+=1
    for m in markers.values():m.getparent().remove(m)
    file.write_bytes(ET.tostring(root,encoding='utf8'))
    print(name,count)
