"""Read-only courseware preparation for complete, lesson-ordered teaching videos."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
from pypdf import PdfReader

BASE = Path('tmp/physics_teacher_voice_full_dawu1_20261023').resolve()
INVENTORY = Path('tmp/physics_teacher_voice_20261023/course_inventory.json')
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')

def sha(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''): h.update(b)
    return h.hexdigest()

def write_json(p, value):
    text=json.dumps(value,ensure_ascii=False,indent=2)+'\n'
    p.write_text(text,encoding='utf-8')

def prepare(lesson, render):
    n=lesson['lesson_order']; work=BASE/f'lesson{n:02d}'
    work.mkdir(parents=True,exist_ok=True)
    directory=Path(lesson['directory'])
    names=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']
    sources={name:{'path':str(directory/name),'sha256':sha(directory/name)} for name in names}
    receipt=work/'source_hashes.json'
    if receipt.exists() and json.loads(receipt.read_text(encoding='utf-8'))!=sources:
        raise ValueError(f'Source changed after preparation: {n}')
    write_json(receipt,sources)
    reader=PdfReader(directory/'lesson.pdf')
    count=len(reader.pages)
    if count!=lesson['actual_markdown_slide_count']: raise ValueError('PDF page mismatch')
    media=[]
    for section in re.split(r'(?=<!-- slide: \d+;)',(directory/'lesson.md').read_text(encoding='utf-8')):
        match=re.search(r'<!-- slide: (\d+);',section)
        if not match: continue
        p=int(match[1])
        for link in re.findall(r'\]\(([^)]+\.mp4)\)',section):
            file=(directory/link).resolve()
            if not file.is_relative_to(directory.resolve()):raise ValueError('Out-of-scope video link')
            media.append({'page':p,'file':str(file),'rect':{'x':74,'y':156,'width':750,'height':421.875},
                          'loop':True,'muted':True,'sourceSha256':sha(file),
                          'kind':'existing verified physical model animation'})
    write_json(work/'media_manifest.json',{'coordinateSpace':{'width':1280,'height':720},'media':media})
    slide_dir=work/'slides'; slide_dir.mkdir(exist_ok=True)
    reused=[]; rendered=[]
    if render:
        for p in range(1,count+1):
            target=slide_dir/f'page-{p:03d}.png'
            if target.exists(): continue
            found=None
            if n==1:
                for module in ['module01','module02']:
                    candidate=Path('tmp/physics_teacher_voice_20261023')/module/'slides'/target.name
                    if candidate.exists():found=candidate;break
            if found:
                shutil.copyfile(found,target);reused.append(p)
            else:
                prefix=slide_dir/f'.render-{p:03d}'
                subprocess.run([str(POPPLER),'-f',str(p),'-l',str(p),'-singlefile','-scale-to-x','1920',
                                '-scale-to-y','1080','-png',str(directory/'lesson.pdf'),str(prefix)],check=True,capture_output=True)
                prefix.with_suffix('.png').rename(target);rendered.append(p)
    actual=list(slide_dir.glob('page-*.png'))
    write_json(work/'input_preparation.json',{'lessonNo':n,'pageCount':count,'preparedSlides':len(actual),
              'mediaCount':len(media),'newRenderedPages':rendered,'reusedPages':reused,
              'sourceFilesUntouched':all(sha(Path(v['path']))==v['sha256'] for v in sources.values())})
    print(json.dumps({'lesson':n,'pages':count,'slidesPrepared':len(actual),'media':len(media)},ensure_ascii=False),flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--lesson',type=int);ap.add_argument('--render',action='store_true')
    args=ap.parse_args();inventory=json.loads(INVENTORY.read_text(encoding='utf-8'))
    for lesson in inventory['lessons']:
        if lesson['course']=='大学物理1' and (not args.lesson or lesson['lesson_order']==args.lesson):prepare(lesson,args.render)
