"""Capture the current four-lesson baseline before targeted rotation-method edits."""
import hashlib,json,shutil
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as ET
from integrate_physics_pptx_media import slides_in_order,read_package,extract_notes_text,target_of_type,REL

ROOT=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
WORK=Path('tmp/physics_rotation_20261019').resolve()
KEYS={('大学物理2',1),('大学物理2',2),('大学物理B',2),('大学物理B',3)}
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,value):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def main():
    if (WORK/'baseline.json').exists():raise ValueError('Baseline already exists')
    manifest=json.loads((ROOT/'完整课件清单.json').read_text(encoding='utf-8-sig'))
    selected=[]
    for row in manifest['lessons']:
        if (row['course'],row['lessonNo']) not in KEYS:continue
        directory=row['directory'];source=ROOT/directory;out=WORK/'baseline'/directory
        shutil.copytree(source,out)
        files=[]
        for p in sorted(source.rglob('*')):
            if p.is_file():files.append({'relative':str(p.relative_to(ROOT)).replace('\\','/'),'sha256':sha(p)})
        package,_=read_package(out/'lesson.pptx');pages=[]
        ns={'a':'http://schemas.openxmlformats.org/drawingml/2006/main','p':'http://schemas.openxmlformats.org/presentationml/2006/main'}
        for number,part in enumerate(slides_in_order(package),1):
            xml=ET.fromstring(package[part]);shapes=xml.findall('.//p:sp',ns)
            texts=[''.join(s.xpath('.//a:t/text()',namespaces=ns)) for s in shapes]
            notes=target_of_type(package,part,REL+'notesSlide');assert len(notes)==1
            pages.append({'page':number,'part':part,'title':texts[0] if texts else '',
                          'nativeText':texts,'notePart':notes[0],'notes':extract_notes_text(package[notes[0]])})
        assert len(pages)==row['slides']
        selected.append({**row,'files':files,'pages':pages})
    assert len(selected)==4
    for filename in ('完整课件清单.json','全部课件索引.md','完整课件检查报告.md'):
        shutil.copy2(ROOT/filename,WORK/'baseline'/filename)
    save(WORK/'baseline.json',{'publicRoot':str(ROOT),'work':str(WORK),'lessons':selected,
                             'allLessons':manifest['lessons']})
    print(json.dumps({'snapshotLessons':len(selected),'work':str(WORK)},ensure_ascii=False))
if __name__=='__main__':main()
