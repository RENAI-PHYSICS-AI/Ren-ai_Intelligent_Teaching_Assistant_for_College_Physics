"""Exact-current PDF/media preparation for the frozen 2/A/B plan; no public writes."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess
from pypdf import PdfReader

PUBLIC = Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new').resolve()
FIXED = {'dawu2': ('大学物理2', '大学物理1和2', 16), 'dawua': ('大学物理A', '大学物理A和B', 20), 'dawub': ('大学物理B', '大学物理A和B', 20)}
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
CORE = ['lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf']

def sha(p):
    h = hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda: f.read(1024 * 1024), b''): h.update(b)
    return h.hexdigest()

def frozen_json(p, value):
    data = (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    if p.exists():
        if p.read_bytes() != data: raise ValueError(f'Refusing prepared input change: {p}')
    else:
        with p.open('xb') as f: f.write(data)

def dimensions(p):
    with p.open('rb') as f: h = f.read(24)
    if len(h) != 24 or h[:8] != b'\x89PNG\r\n\x1a\n' or h[12:16] != b'IHDR': raise ValueError('Invalid PNG')
    return struct.unpack('>II', h[16:24])

def embedded_sha(annotation):
    names = annotation['/RichMediaContent']['/Assets']['/Names']
    if len(names) % 2: raise ValueError('Malformed RichMedia asset names')
    hashes = set()
    for i in range(1, len(names), 2):
        spec = names[i].get_object()
        if '/EF' not in spec: raise ValueError('Missing embedded movie stream')
        hashes.add(hashlib.sha256(spec['/EF']['/F'].get_data()).hexdigest())
    if len(hashes) != 1: raise ValueError('Each video rectangle must bind one exact movie')
    return hashes.pop()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', required=True, type=Path)
    ap.add_argument('--course', required=True, choices=FIXED)
    ap.add_argument('--lesson', required=True, type=int)
    ap.add_argument('--render', action='store_true')
    a = ap.parse_args()
    root = a.root.resolve()
    plan_file = root / 'production_plan.json'
    plan = json.loads(plan_file.read_text(encoding='utf-8'))
    course, group, count = FIXED[a.course]
    if plan.get('schemaVersion') != 1 or plan.get('productionId') != 'physics-full-2ab-20261024' or Path(plan['publicRoot']).resolve() != PUBLIC: raise ValueError('Wrong production scope')
    if not 1 <= a.lesson <= count: raise ValueError('Wrong lesson number')
    rows = [x for x in plan['lessons'] if x['courseId'] == a.course and x['lessonNo'] == a.lesson]
    if len(rows) != 1: raise ValueError('Nonunique lesson')
    l = rows[0]
    work = root / a.course / f'lesson{a.lesson:02d}'
    source = Path(l['sourceDirectory']).resolve()
    if l['course'] != course or Path(l['workDirectory']).resolve() != work or source.parent != PUBLIC / group / course or not source.name.startswith(f'{a.lesson:02d}_'): raise ValueError('Wrong lesson source/work scope')
    if sorted(l['sourceHashes']) != sorted(CORE): raise ValueError('Five exact source hashes required')
    for n in CORE:
        item = l['sourceHashes'][n]
        if Path(item['path']).resolve() != source / n or sha(source / n) != item['sha256']: raise ValueError(f'Current source changed: {n}')
    md = (source / 'lesson.md').read_text(encoding='utf-8-sig')
    parts = re.split(r'(?=<!--\s*slide:\s*\d+\s*;)', md)
    links = {}
    pages = []
    for part in parts:
        m = re.search(r'<!--\s*slide:\s*(\d+)\s*;', part)
        if not m: continue
        p = int(m[1]); pages.append(p)
        links[p] = [str(x) for x in re.findall(r'\]\(<?([^)>]+\.mp4)>?\)', part)]
    if pages != l['scopePages'] or pages != list(range(1, len(pages) + 1)): raise ValueError('PDF/Markdown ordered coverage differs')
    reader = PdfReader(source / 'lesson.pdf')
    if len(reader.pages) != len(pages): raise ValueError('PDF page count differs')
    media = []
    for p, page in enumerate(reader.pages, 1):
        box = list(map(float, page.mediabox))
        if box[:2] != [0., 0.] or abs(box[2] / box[3] - 16 / 9) > 1e-6 or page.get('/Rotate', 0) != 0 or list(page.cropbox) != list(page.mediabox): raise ValueError('Unsupported page geometry; manual review required')
        annotations = [v.get_object() for v in page.get('/Annots', []) if str(v.get_object().get('/Subtype')) == '/RichMedia']
        if len(annotations) != len(links.get(p, [])): raise ValueError(f'All actual MP4s and embedded rectangles must match on page {p}')
        unmatched = [(x, embedded_sha(x)) for x in annotations]
        for link in links.get(p, []):
            movie = (source / link).resolve()
            if not movie.is_relative_to(source) or movie.suffix.lower() != '.mp4': raise ValueError('Out-of-scope movie')
            movie_hash = sha(movie)
            candidates = [i for i, (_, h) in enumerate(unmatched) if h == movie_hash]
            if len(candidates) != 1: raise ValueError('Exact PDF embedded movie/linked MP4 hash mismatch')
            annotation, _ = unmatched.pop(candidates[0])
            x0, y0, x1, y1 = map(float, annotation['/Rect'])
            if not 0 <= x0 < x1 <= box[2] or not 0 <= y0 < y1 <= box[3]: raise ValueError('Video rectangle outside original page')
            rect = {'x': x0 * 1280 / box[2], 'y': (box[3] - y1) * 720 / box[3], 'width': (x1 - x0) * 1280 / box[2], 'height': (y1 - y0) * 720 / box[3]}
            media.append({'page': p, 'file': str(movie), 'rect': rect, 'loop': True, 'muted': True, 'sourceSha256': movie_hash, 'kind': 'existing embedded physical model animation', 'rectangleSource': 'Exact PDF RichMedia rectangle, movie bytes independently matched to MD link'})
    work.mkdir(parents=True, exist_ok=True)
    frozen_json(work / 'source_hashes.json', l['sourceHashes'])
    frozen_json(work / 'media_manifest.json', {'coordinateSpace': {'width': 1280, 'height': 720}, 'media': media})
    slides = work / 'slides'
    if slides.is_symlink() or (slides.exists() and slides.is_junction()): raise ValueError('New slide directory must not be a junction')
    slides.mkdir(exist_ok=True)
    if a.render:
        for p in pages:
            target = slides / f'page-{p:03d}.png'
            if target.exists():
                if dimensions(target) != (1920, 1080): raise ValueError('Existing PNG dimensions differ')
                continue
            prefix = slides / f'.render-{p:03d}'
            if prefix.with_suffix('.png').exists(): raise ValueError('Uncommitted render exists; inspect rather than replace')
            subprocess.run([str(POPPLER), '-f', str(p), '-l', str(p), '-singlefile', '-scale-to-x', '1920', '-scale-to-y', '1080', '-png', str(source / 'lesson.pdf'), str(prefix)], check=True, capture_output=True)
            if dimensions(prefix.with_suffix('.png')) != (1920, 1080): raise ValueError('Rendered PNG dimensions differ')
            prefix.with_suffix('.png').rename(target)
    actual = sorted(slides.glob('page-*.png'))
    if any(p.name not in [f'page-{n:03d}.png' for n in pages] for p in actual): raise ValueError('Unexpected PNG page')
    source_unchanged = all(sha(source / n) == l['sourceHashes'][n]['sha256'] for n in CORE)
    if not source_unchanged: raise ValueError('Original source changed during render')
    report = {'schemaVersion': 1, 'course': course, 'courseId': a.course, 'lessonNo': a.lesson, 'pageCount': len(pages), 'preparedSlides': len(actual), 'mediaCount': len(media), 'sourceFilesUntouched': True, 'sourcePlanSha256': sha(plan_file), 'slideHashes': [{'page': int(p.stem[-3:]), 'file': str(p), 'sha256': sha(p)} for p in actual], 'allSlidesRendered': len(actual) == len(pages), 'publicWrites': 0, 'networkCalls': 0}
    report_file = work / 'input_preparation.json'
    if report_file.exists():
        previous = json.loads(report_file.read_text(encoding='utf-8'))
        if previous.get('allSlidesRendered') and previous != report: raise ValueError('Frozen completed render report differs')
    report_file.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'course': course, 'lesson': a.lesson, 'pages': len(pages), 'slidesPrepared': len(actual), 'media': media, 'publicWrites': 0}, ensure_ascii=False), flush=True)

if __name__ == '__main__': main()
