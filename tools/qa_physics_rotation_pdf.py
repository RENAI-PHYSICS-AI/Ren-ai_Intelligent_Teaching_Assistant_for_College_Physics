"""Render private rotation candidates; verify preservation outside counters."""
from __future__ import annotations
import argparse,hashlib,json,subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image,ImageChops
from pypdf import PdfReader

POPPLER=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,obj):Path(p).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf8')

def render(job):
    source,prefix,dpi,reuse=job;prefix.parent.mkdir(parents=True,exist_ok=True)
    if not reuse:
        proc=subprocess.run([str(POPPLER),'-r',str(dpi),'-png',str(source),str(prefix)],capture_output=True)
        if proc.returncode:raise RuntimeError(proc.stderr.decode(errors='replace'))
    files=sorted(prefix.parent.glob(prefix.name+'-*.png'))
    expected=len(PdfReader(source).pages)
    if len(files)!=expected:raise AssertionError('Render count '+str(source))
    return {'source':str(source),'sourceSha256':sha(source),'prefix':str(prefix),'pages':expected,
        'images':[{'path':str(p),'sha256':sha(p)} for p in files]}

def image_at(record,page):
    return Image.open(record['images'][page-1]['path']).convert('RGB')

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--work',default='tmp/physics_rotation_20261019');ap.add_argument('--output',default='candidates-r2');ap.add_argument('--dpi',type=int,default=96)
    ap.add_argument('--qa-output',default='pdf_qa-r2');ap.add_argument('--reuse-renders')
    a=ap.parse_args();work=Path(a.work).resolve();plan=json.loads((work/'authored_plan.json').read_text(encoding='utf8'))
    dest=work/a.qa_output;dest.mkdir(parents=True,exist_ok=True);jobs=[];lookup={}
    for i,l in enumerate(plan['lessons'],1):
        for kind,source in [('final',work/a.output/l['directory']/'lesson.pdf'),('baseline',work/'baseline'/l['directory']/'lesson.pdf'),('teacher',work/a.output/l['directory']/'逐字稿.pdf')]:
            reuse=bool(a.reuse_renders and kind!='final')
            folder=work/a.reuse_renders if reuse else dest
            if reuse and kind=='teacher':
                prev=json.loads((folder/'render_receipt.json').read_text(encoding='utf8'))['records'][i-1]['teacher']
                if sha(source)!=prev['sourceSha256']:raise AssertionError('Reused teacher PDF changed')
            if reuse and kind=='baseline':
                old=json.loads((work/'baseline.json').read_text(encoding='utf8'))['lessons'][i-1]
                if old['directory']!=l['directory'] or sha(source)!=old['sha256']['lesson.pdf']:raise AssertionError('Baseline changed')
            lookup[(i,kind)]=len(jobs);jobs.append((source,folder/f'{i}-{kind}'/'page',a.dpi,reuse))
    with ThreadPoolExecutor(max_workers=4) as pool:rendered=list(pool.map(render,jobs))
    proof=[];changed=[]
    for i,l in enumerate(plan['lessons'],1):
        f=rendered[lookup[(i,'final')]];b=rendered[lookup[(i,'baseline')]];unmodified=[]
        for index,p in enumerate(l['pages'],1):
            if p.get('donorKind'):
                changed.append({'course':l['course'],'lessonNo':l['lessonNo'],'page':index,'uid':p['uid'],'kind':p['donorKind'],**f['images'][index-1]});continue
            if p['oldPage']==1:
                changed.append({'course':l['course'],'lessonNo':l['lessonNo'],'page':index,'uid':p['uid'],'kind':'cover',**f['images'][index-1]});continue
            before,after=image_at(b,p['oldPage']),image_at(f,index)
            if before.size!=after.size:raise AssertionError('Size changed')
            crop=(0,0,before.width,round(before.height*(540-31)/540))
            diff=ImageChops.difference(before.crop(crop),after.crop(crop));box=diff.getbbox()
            if box:
                path=dest/f'diff-{i}-{index}.png';diff.save(path)
                raise AssertionError(f'Original appearance changed outside footer {l["course"]}:{l["lessonNo"]} p{index} old{p["oldPage"]} bbox{box}')
            unmodified.append({'page':index,'oldPage':p['oldPage'],'outsideFooterPixelIdentical':True})
        proof.append({'course':l['course'],'lessonNo':l['lessonNo'],'unchangedPages':unmodified,'rendered':f,'teacher':rendered[lookup[(i,'teacher')]]})
    save(dest/'render_receipt.json',{'passed':True,'dpi':a.dpi,'records':proof,'changedPages':changed})
    print(json.dumps({'passed':True,'renderedPages':sum(x['pages'] for x in rendered),'changedVisualReviewPages':len(changed),'receipt':str(dest/'render_receipt.json')},ensure_ascii=False))

if __name__=='__main__':main()
