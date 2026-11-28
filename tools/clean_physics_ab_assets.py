"""Derive small corrections from existing editable SVGs; never modify sources."""
import json, hashlib
from pathlib import Path
from lxml import etree as ET
work=Path('tmp/physics_ab_20261014')
data=json.loads((work/'ab_content.json').read_text(encoding='utf8'))
out=work/'figures';out.mkdir(exist_ok=True)
ns={'s':'http://www.w3.org/2000/svg'}
records=[]
for lesson in data['lessons']:
    for page in lesson['slides']:
        source=page.get('visual',{}).get('source','')
        if not source.endswith('.svg'):
            continue
        kind=None
        if lesson['course']=='大学物理B' and lesson['lessonNo']==14:
            kind='no_heat_capacity'
        elif lesson['course']=='大学物理A' and lesson['lessonNo'] in (8,9):
            kind='clear_origin'
        elif lesson['course']=='大学物理B' and lesson['lessonNo'] in (6,8) and page['role']=='题目与参考答案' and Path(source).name=='slide-20.svg':
            kind='remove_duplicate_footer'
        if not kind:
            continue
        root=ET.fromstring(Path(source).read_bytes());changed=False
        if kind=='no_heat_capacity':
            for group in root.xpath('.//s:g[@data-math-tex]',namespaces=ns):
                tex=group.get('data-math-tex','')
                if 'C_' in tex and 'V' in tex:
                    group.getparent().remove(group);changed=True
        if kind=='clear_origin':
            for text in root.xpath('.//s:text',namespaces=ns):
                if ''.join(text.itertext()).strip()=='O' and 'translate(25 -35)' not in text.get('transform',''):
                    text.set('transform',text.get('transform','')+' translate(25 -35)');changed=True
        if kind=='remove_duplicate_footer':
            for group in root.xpath('./s:g[@data-math-tex]',namespaces=ns):
                child=group.find('{'+ns['s']+'}svg')
                if child is not None and float(child.get('y','0'))>(760 if lesson['lessonNo']==6 else 880):
                    group.getparent().remove(group);changed=True
            for text in root.xpath('./s:text',namespaces=ns):
                if float(text.get('y','0'))>(760 if lesson['lessonNo']==6 else 880):
                    text.getparent().remove(text);changed=True
        if changed:
            output=out/(kind+'-'+hashlib.sha256(source.encode()).hexdigest()[:12]+'.svg')
            output.write_bytes(ET.tostring(root,encoding='utf8'))
            records.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'title':page['title'],'role':page['role'],'source':source,'output':str(output.resolve()),'kind':kind})
polar=work/'polarization_refinement.json'
if polar.exists():
    polar_data=json.loads(polar.read_text(encoding='utf8'))
    records.extend(polar_data if isinstance(polar_data,list) else polar_data['records'])
(work/'asset_refinements.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'derivatives':len(records)},ensure_ascii=False))
