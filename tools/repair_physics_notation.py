"""Preservation-first repair of explicitly reviewed native PPT subscript spans."""
import copy
import hashlib
import json
import posixpath
import shutil
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as ET

ROOT = Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
WORK = Path('tmp/physics_notation_20261018').resolve()
NS = {'p':'http://schemas.openxmlformats.org/presentationml/2006/main',
      'a':'http://schemas.openxmlformats.org/drawingml/2006/main',
      'r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
def sha(data): return hashlib.sha256(data).hexdigest()
def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

def prepare():
    manifest = json.loads((ROOT/'完整课件清单.json').read_text(encoding='utf-8-sig'))
    audit12 = json.loads((WORK/'audit_12.json').read_text(encoding='utf-8-sig'))
    auditab = json.loads((WORK/'audit_ab.json').read_text(encoding='utf-8-sig'))
    shapes = {}
    for rec in audit12['approvedMissingNativeSubscripts']:
        if rec['course'] not in ('大学物理1','大学物理2'): continue
        key=(rec['directory'],rec['page'],rec['shapeId'])
        span=rec['candidateSpan']
        item=shapes.setdefault(key, {k:rec[k] for k in ('course','directory','shapeId','shapeName','text')})
        item.update(lessonNo=rec['lesson'],part=f"ppt/slides/slide{rec['page']}.xml")
        item.setdefault('spans',[]).append({'start':span['subscriptStart'],'end':span['subscriptEnd'],'kind':'subscript'})
    for rec in auditab['records']:
        key=(rec['directory'],rec['page'],rec['shapeId'])
        assert key not in shapes
        shapes[key]={k:rec[k] for k in ('course','lessonNo','directory','shapeId','shapeName','text')}
        shapes[key].update(part=f"ppt/slides/slide{rec['page']}.xml",spans=[{'start':s['start'],'end':s['end'],'kind':'subscript'} for s in rec['spans']])
    directory='大学物理1和2/大学物理1/03_质点运动描述进阶与牛顿运动定律'
    shapes[(directory,19,'7')]={'course':'大学物理1','lessonNo':3,'directory':directory,
        'part':'ppt/slides/slide19.xml','shapeId':'7','shapeName':'native-bullet-3',
        'text':'临界不侧滑时fₛ,max=μₛN','spans':[{'start':8,'end':12,'kind':'subscript'}]}
    all_baseline=[]
    lessons=[]
    for row in manifest['lessons']:
        records=[v for k,v in shapes.items() if k[0]==row['directory']]
        entry=copy.deepcopy(row)
        for filename,expected in row['sha256'].items():
            data=(ROOT/row['directory']/filename).read_bytes()
            assert sha(data)==expected, f'Public artifact changed: {row["directory"]}/{filename}'
        all_baseline.append(entry)
        if not records: continue
        folder=WORK/'baseline'/row['directory'];folder.mkdir(parents=True,exist_ok=True)
        for filename in row['sha256']:
            shutil.copy2(ROOT/row['directory']/filename,folder/filename)
        with ZipFile(folder/'lesson.pptx') as z:
            pres=ET.fromstring(z.read('ppt/presentation.xml'))
            rels=ET.fromstring(z.read('ppt/_rels/presentation.xml.rels'))
            targets={r.get('Id'):(r.get('Target').lstrip('/') if r.get('Target').startswith('/') else posixpath.normpath(posixpath.join('ppt',r.get('Target')))) for r in rels}
            pages={targets[n.get('{'+NS['r']+'}id')]:i+1 for i,n in enumerate(pres.findall('p:sldIdLst/p:sldId',NS))}
            for rec in records:
                rec['page']=pages[rec['part']]
                xml=ET.fromstring(z.read(rec['part']))
                found=[s for s in xml.findall('.//p:sp',NS) if s.find('p:nvSpPr/p:cNvPr',NS).get('id')==rec['shapeId']]
                assert len(found)==1
                assert ''.join(found[0].itertext()) != ''
                assert ''.join(found[0].xpath('.//a:t/text()',namespaces=NS))==rec['text']
        entry['records']=records
        lessons.append(entry)
    assert len(lessons)==14
    assert sum(len(r['spans']) for l in lessons for r in l['records'])==38
    for filename in ('完整课件清单.json','全部课件索引.md','完整课件检查报告.md'):
        shutil.copy2(ROOT/filename,WORK/'baseline'/filename)
    plan={'publicRoot':str(ROOT),'work':str(WORK),'allLessons':all_baseline,'lessons':lessons,
          'nativeSpanCount':38,'scannedLessonCount':len(all_baseline)}
    save(WORK/'plan.json',plan)
    return plan

def patch_shape(shape,rec):
    text=''.join(shape.xpath('.//a:t/text()',namespaces=NS))
    assert text==rec['text']
    selected=set()
    for span in rec['spans']: selected.update(range(span['start'],span['end']))
    cursor=0
    for para in shape.findall('.//a:p',NS):
        for run in list(para):
            if run.tag!='{'+NS['a']+'}r': continue
            t=run.find('a:t',NS)
            if t is None: continue
            value=t.text or ''
            pieces=[]
            for i,char in enumerate(value):
                style=(cursor+i) in selected
                if pieces and pieces[-1][0]==style: pieces[-1][1]+=char
                else: pieces.append([style,char])
            cursor+=len(value)
            if not any(s for s,_ in pieces): continue
            insert_at=para.index(run)
            for sub,segment in pieces:
                new=copy.deepcopy(run);new.find('a:t',NS).text=segment
                if sub:
                    prop=new.find('a:rPr',NS)
                    if prop is None:
                        prop=ET.Element('{'+NS['a']+'}rPr');new.insert(0,prop)
                    assert int(prop.get('baseline','0'))==0
                    normal=prop.get('sz')
                    if normal is None:
                        default=para.find('a:pPr/a:defRPr',NS)
                        normal=default.get('sz') if default is not None else None
                    assert normal is not None, rec
                    prop.set('sz',str(round(int(normal)*5/6)))
                    prop.set('baseline','-25000')
                para.insert(insert_at,new);insert_at+=1
            para.remove(run)
    assert cursor==len(text)
    assert ''.join(shape.xpath('.//a:t/text()',namespaces=NS))==text
    cursor=0
    for run in shape.findall('.//a:r',NS):
        t=run.find('a:t',NS);value=t.text or ''
        for i in range(len(value)):
            if cursor+i in selected: assert run.find('a:rPr',NS).get('baseline')=='-25000'
        cursor+=len(value)

def patch_pptx(plan):
    report=[]
    for lesson in plan['lessons']:
        src=WORK/'baseline'/lesson['directory']/'lesson.pptx'
        dst=WORK/'candidates'/lesson['directory']/'lesson.pptx';dst.parent.mkdir(parents=True,exist_ok=True)
        bypart={}
        for rec in lesson['records']: bypart.setdefault(rec['part'],[]).append(rec)
        with ZipFile(src) as old,ZipFile(dst,'w') as new:
            for info in old.infolist():
                data=old.read(info.filename)
                if info.filename in bypart:
                    xml=ET.fromstring(data)
                    for rec in bypart[info.filename]:
                        shape=next(s for s in xml.findall('.//p:sp',NS) if s.find('p:nvSpPr/p:cNvPr',NS).get('id')==rec['shapeId'])
                        patch_shape(shape,rec)
                    data=ET.tostring(xml,encoding='UTF-8',xml_declaration=True,standalone=True)
                new.writestr(info,data)
        with ZipFile(src) as old,ZipFile(dst) as new:
            assert old.namelist()==new.namelist()
            changed=[name for name in old.namelist() if old.read(name)!=new.read(name)]
            assert set(changed)==set(bypart)
            for name in bypart:
                before=ET.fromstring(old.read(name));after=ET.fromstring(new.read(name))
                assert ''.join(before.xpath('//a:t/text()',namespaces=NS))==''.join(after.xpath('//a:t/text()',namespaces=NS))
        report.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'directory':lesson['directory'],
                       'changedParts':changed,'spanCount':sum(len(r['spans']) for r in lesson['records']),
                       'allOtherPartsByteIdentical':True,'sha256':sha(dst.read_bytes())})
    save(WORK/'pptx_patch_report.json',{'passed':True,'lessons':report})

if __name__=='__main__':
    plan=prepare();patch_pptx(plan)
    print(json.dumps({'lessons':len(plan['lessons']),'spans':plan['nativeSpanCount'],'plan':str(WORK/'plan.json')},ensure_ascii=False))
