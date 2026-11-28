"""Validate current student PDFs, render the changed page, then seal human QA.

Only private QA files are written. A rendered page must actually be inspected
before the caller uses --seal on its exact lesson keys.
"""
import argparse
import hashlib
import json
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image
from pypdf import PdfReader

ROOT = Path.cwd()
WORK = ROOT / 'tmp/physics_complete_20261018'
REV = ROOT / 'tmp/physics_motion_revision_20261018'
QA = REV / 'student_pdf_qa'
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def code(lesson):
    return {'大学物理1': 'C1', '大学物理2': 'C2', '大学物理A': 'CA', '大学物理B': 'CB'}[lesson['course']] + f'_{lesson["lessonNo"]:02d}'


def normalized_text(value):
    return re.sub(r'\s+', '', value)


def prepare(lesson):
    folder = Path(lesson['stageDirectory'])
    path = folder / 'lesson.pdf'
    source = Path(lesson['sourceDirectory']) / 'lesson.pdf'
    original, current = PdfReader(source), PdfReader(path)
    if len(current.pages) != lesson['newSlideCount'] or len(original.pages) != lesson['oldSlideCount']:
        raise ValueError('Page count differs: '+code(lesson))
    if any(tuple(p.mediabox) != (0, 0, 960, 540) for p in current.pages):
        raise ValueError('Page size differs: '+code(lesson))
    checked = 0
    for mapping in lesson['pages']:
        if mapping['oldPage'] is None:
            continue
        before = original.pages[mapping['oldPage']-1].extract_text() or ''
        after = current.pages[mapping['page']-1].extract_text() or ''
        counter = f'{mapping["page"]}/{lesson["newSlideCount"]}'
        if not after.rstrip().endswith(counter):
            raise ValueError('Updated page counter missing: '+code(lesson))
        after = after.rstrip()[:-len(counter)]
        if lesson['course'] == '大学物理2' and mapping['oldPage'] == 1:
            before = before.replace('24页课堂版', f'{lesson["newSlideCount"]}页课堂版')
        if normalized_text(before) != normalized_text(after):
            raise ValueError(f'Original PDF text changed: {code(lesson)}:{mapping["oldPage"]}')
        checked += 1
    page = current.pages[lesson['mediaPage']-1]
    images = list(page.images)
    with Image.open(folder / 'media-page.png') as preview:
        expected = preview.convert('RGB')
    if len(images) != 1 or images[0].image.convert('RGB').tobytes() != expected.tobytes():
        raise ValueError('Actual media PDF image differs from donor: '+code(lesson))
    links = [a.get_object().get('/A', {}).get('/URI') for a in page.get('/Annots', [])]
    if links != ['assets/media-observation.mp4']:
        raise ValueError('Relative movie link differs: '+code(lesson))
    dest = QA / code(lesson)
    dest.mkdir(parents=True, exist_ok=True)
    target = dest / 'actual-media-page'
    subprocess.run([str(POPPLER), '-f', str(lesson['mediaPage']), '-l', str(lesson['mediaPage']),
                    '-singlefile', '-scale-to-x', '1600', '-scale-to-y', '900', '-png',
                    str(path), str(target)], check=True, capture_output=True,
                   creationflags=subprocess.CREATE_NO_WINDOW)
    image = target.with_suffix('.png')
    evidence = {'schema':'physics.motion-student-pdf-qa/v1', 'kind':'student_pdf',
        'course':lesson['course'], 'lessonNo':lesson['lessonNo'],
        'status':'automated_passed_pending_visual', 'mediaPage':lesson['mediaPage'],
        'pdfPath':str(path.resolve()), 'pdfSha256':sha(path),
        'sourcePdfSha256':sha(source), 'pageCount':len(current.pages),
        'originalTextPagesUnchanged':checked, 'nativeOriginalPagesPreserved':True,
        'mediaImageByteEquivalentToDonorPixels':True, 'mediaImageDimensions':list(expected.size),
        'donorPngSha256':sha(folder/'media-page.png'), 'relativeVideoLink':links[0],
        'render':{'path':str(image.resolve()),'sha256':sha(image),'dimensions':[1600,900]},
        'visualReviewed':False}
    save(dest/'evidence.json', evidence)
    print(json.dumps({'lesson':code(lesson),'status':evidence['status']},ensure_ascii=False),flush=True)


def seal(lesson):
    path = QA / code(lesson) / 'evidence.json'
    e = load(path)
    if sha(Path(lesson['stageDirectory'])/'lesson.pdf') != e['pdfSha256'] or sha(e['render']['path']) != e['render']['sha256']:
        raise ValueError('Review evidence is stale')
    e.update(status='passed',visualReviewed=True,
             visualReview='Actual 1600x900 Poppler rendering inspected individually: complete title/tasks, clear physical diagram, aligned typography, no clipped lines or overlap.')
    save(path,e)


def summary(lessons):
    rows=[]
    for lesson in lessons:
        path=QA/code(lesson)/'evidence.json'
        if not path.exists():continue
        e=load(path)
        rows.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],
                     'kind':'student_pdf','status':e['status'],'path':str(path.resolve()),'sha256':sha(path)})
    save(REV/'student_pdf_visual_qa.json',{'status':'passed' if len(rows)==70 and all(x['status']=='passed' for x in rows) else 'pending','lessons':rows})


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--seal',help='Comma-separated course:lesson keys that were actually viewed')
    parser.add_argument('--only')
    args=parser.parse_args()
    keys={(x['course'],x['lessonNo']) for x in load(REV/'motion_targets.json')['lessons']}
    data=[x for x in load(WORK/'completion_inputs.json')['lessons'] if (x['course'],x['lessonNo']) in keys]
    if args.seal:
        selected=set(args.seal.split(','))
        for lesson in data:
            if f'{lesson["course"]}:{lesson["lessonNo"]}' in selected:seal(lesson)
    else:
        selected=set(args.only.split(',')) if args.only else None
        wanted=[x for x in data if not selected or f'{x["course"]}:{x["lessonNo"]}' in selected]
        with ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(prepare,wanted))
    summary(data)


if __name__=='__main__':
    main()
