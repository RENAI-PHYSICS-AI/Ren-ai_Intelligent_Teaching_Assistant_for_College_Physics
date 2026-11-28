"""Surgical vector/formula fallback replacement in two private PPTX copies."""
import copy
import hashlib
import json
import math
import posixpath
import sys
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as E

WORK=Path.cwd()/'tmp/physics_overlap_pdf_20261018'
FORM=WORK/'formula-repair-r4'
NS={'p':'http://schemas.openxmlformats.org/presentationml/2006/main',
    'a':'http://schemas.openxmlformats.org/drawingml/2006/main',
    'r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    's':'http://schemas.microsoft.com/office/drawing/2016/SVG/main'}
def sha(b):return hashlib.sha256(b).hexdigest()
def part_target(part,target):return posixpath.normpath(target.lstrip('/') if target.startswith('/') else posixpath.join(posixpath.dirname(part),target))

def pad():
    r=E.fromstring((FORM/'equation-source.svg').read_bytes())
    x,y,w,h=map(float,r.get('viewBox').split())
    r.set('viewBox',f'{x-6} {y-4} {w+12} {h+8}')
    r.set('width',f'{w+12}pt');r.set('height',f'{h+8}pt')
    r.set('fill','#f7fbff')
    r.set('color','#f7fbff')
    r.set('data-source-equation',(FORM/'equation-source.tex').read_text(encoding='utf-8').strip())
    (FORM/'equation-padded.svg').write_bytes(E.tostring(r,encoding='UTF-8',xml_declaration=True))
    print(json.dumps({'width':w+12,'height':h+8}))

def patch():
    baseline=json.loads((WORK/'baseline.json').read_text(encoding='utf-8'))
    svg=(FORM/'equation-office.svg').read_bytes();png=(FORM/'equation-fallback.png').read_bytes()
    b=E.fromstring(svg);_,_,w,h=map(float,b.get('viewBox').split())
    a=next(x for x in baseline['lessons'] if x['course']=='大学物理A' and x['lessonNo']==13)
    with ZipFile(WORK/'candidates-r2'/a['directory']/'lesson.pptx') as z: old_hash=sha(z.read('ppt/media/image20.svg'))
    records=[]
    for lesson in baseline['lessons']:
        source=WORK/'candidates-r2'/lesson['directory']/'lesson.pptx'
        with ZipFile(source) as z:
            hits=[n for n in z.namelist() if n.endswith('.svg') and sha(z.read(n))==old_hash]
            if not hits:continue
            if (lesson['course'],lesson['lessonNo']) not in {('大学物理1',11),('大学物理A',13)} or len(hits)!=1:raise ValueError('Unexpected formula reuse')
            replacements={hits[0]:svg}; changed=[]
            for part in z.namelist():
                if not(part.startswith('ppt/slides/slide') and part.endswith('.xml')):continue
                rel=posixpath.join(posixpath.dirname(part),'_rels',posixpath.basename(part)+'.rels')
                relations={x.get('Id'):x.get('Target') for x in E.fromstring(z.read(rel))}
                r=E.fromstring(z.read(part))
                for pic in r.findall('.//p:pic',NS):
                    blip=pic.find('p:blipFill/a:blip',NS)
                    if blip is None:continue
                    vectors=blip.findall('a:extLst/a:ext/s:svgBlip',NS)
                    if not vectors:continue
                    vector=part_target(part,relations[vectors[0].get('{'+NS['r']+'}embed')])
                    if vector!=hits[0]:continue
                    fallback=part_target(part,relations[blip.get('{'+NS['r']+'}embed')])
                    replacements[fallback]=png
                    tr=pic.find('p:spPr/a:xfrm',NS);off=tr.find('a:off',NS);ext=tr.find('a:ext',NS)
                    before={'x':int(off.get('x')),'y':int(off.get('y')),'cx':int(ext.get('cx')),'cy':int(ext.get('cy'))}
                    # Preserve horizontal frame/centre. Increase its height only
                    # to maintain the padded SVG's actual aspect ratio.
                    new_h=round(before['cx']*h/w);off.set('y',str(round(before['y']+(before['cy']-new_h)/2)));ext.set('cy',str(new_h))
                    replacements[part]=E.tostring(r,encoding='UTF-8',xml_declaration=True)
                    changed.append({'part':part,'fallback':fallback,'beforeFrame':before,
                                    'afterFrame':{'x':int(off.get('x')),'y':int(off.get('y')),'cx':int(ext.get('cx')),'cy':int(ext.get('cy'))}})
            if len(changed)!=1:raise ValueError('Need exactly one equation picture')
            target=WORK/'candidates-r4'/lesson['directory']/'lesson.pptx';target.parent.mkdir(parents=True,exist_ok=True)
            with target.open('xb') as stream,ZipFile(stream,'w') as out:
                out.comment=z.comment
                for info in z.infolist():out.writestr(copy.copy(info),replacements.get(info.filename,z.read(info.filename)))
            with ZipFile(target) as out:
                if out.testzip() or out.namelist()!=z.namelist():raise ValueError('Invalid package')
                for name in z.namelist():
                    if out.read(name)!=replacements.get(name,z.read(name)):raise ValueError('Unexpected package change')
            records.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'directory':lesson['directory'],
                            'sourceSha256':sha(source.read_bytes()),'candidateSha256':sha(target.read_bytes()),
                            'svgPart':hits[0],'svgSha256':sha(svg),'pngSha256':sha(png),
                            'changedParts':list(replacements),'pictures':changed,
                            'allOtherPartsByteIdentical':True,'correctSourceMdAndPdfUnchanged':True})
    if len(records)!=2:raise ValueError('Expected exactly two reused equations')
    (FORM/'repair.json').write_text(json.dumps({'sourceEquation':(FORM/'equation-source.tex').read_text(encoding='utf-8').strip(),'lessons':records},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'repairedLessons':len(records)},ensure_ascii=False))

if __name__=='__main__':pad() if sys.argv[1]=='pad' else patch()
