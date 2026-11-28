"""Read-only consistency audit for A/B published candidates."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as ET
from pypdf import PdfReader

NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
def sha(data):
    return hashlib.sha256(data).hexdigest()
def check(value, message):
    if not value:
        raise ValueError(message)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--stage', required=True)
    parser.add_argument('--work', required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--partial', action='store_true')
    args = parser.parse_args()
    stage, work = Path(args.stage), Path(args.work)
    manifest = json.loads((stage / 'manifest.json').read_text(encoding='utf8'))
    ppt_manifest_path = stage / ('pptx_manifest_partial.json' if args.partial else 'pptx_manifest.json')
    if args.partial and not ppt_manifest_path.exists():
        ppt_manifest_path = stage / 'pptx_manifest.json'
    ppt_manifest = json.loads(ppt_manifest_path.read_text(encoding='utf8'))
    notes = json.loads((work / 'notes_inputs.json').read_text(encoding='utf8'))
    lookup = {(x['course'], x['lessonNo']): x for x in notes['lessons']}
    ppt_lookup = {(x['course'], x['lessonNo']): x for x in ppt_manifest['artifacts']}
    if not args.partial:
        check(len(manifest['artifacts']) == 40, 'A/B must contain 40 lessons')
        for course in ['大学物理A', '大学物理B']:
            check(sorted(a['lessonNo'] for a in manifest['artifacts'] if a['course'] == course) == list(range(1, 21)), 'Course sequence')
    records = []
    for artifact in manifest['artifacts']:
        key = artifact['course'], artifact['lessonNo']
        if args.partial and key not in ppt_lookup:
            continue
        check(key in ppt_lookup and key in lookup, f'Missing deck/notes {key}')
        note = lookup[key]
        folder = stage / artifact['directory']
        markdown = (stage / artifact['markdown']).read_bytes()
        check(sha(markdown) == artifact['markdownSha256'] == note['sourceLessonMarkdownSha256'], f'Markdown changed {key}')
        text = markdown.decode('utf8')
        pages = list(re.finditer(r'<!--\s*slide:\s*(\d+);\s*type:\s*([a-z]+)\s*-->', text))
        check(len(pages) == artifact['slideCount'] == len(note['pages']), f'Slide count {key}')
        check(abs(sum(p['minutes'] for p in note['pages']) - 90) < .001, f'Class duration {key}')
        check(not re.search(r'\ufffd|\bTODO\b|\bTBD\b|待补充|此处填入|（解答）', text), f'Placeholder/title suffix {key}')
        for visual in artifact['visuals']:
            check(sha((stage / visual['file']).read_bytes()) == visual['sha256'], f'Visual changed {key}')
        pdf = PdfReader(stage / artifact['pdf'])
        check(len(pdf.pages) == artifact['slideCount'], f'PDF count {key}')
        for page in pdf.pages:
            check(abs(float(page.mediabox.width) - 960) < .5 and abs(float(page.mediabox.height) - 540) < .5, f'PDF dimensions {key}')
        teacher = PdfReader(folder / '逐字稿.pdf')
        teacher_text = '\n'.join(p.extract_text() or '' for p in teacher.pages)
        for p in note['pages']:
            check(f"课件第{p['page']:02d}页" in teacher_text, f'Transcript coverage {key}:{p["page"]}')
        check(sha((folder / '逐字稿.md').read_bytes()) == note['sourceMarkdownSha256'], f'Transcript changed {key}')
        ppt = ppt_lookup[key]
        deck = stage / ppt['pptx']
        check(sha(deck.read_bytes()) == ppt['pptxSha256'], f'PPT changed {key}')
        receipt = json.loads(Path(ppt['validationReport']).read_text(encoding='utf8'))
        check(receipt['finalSha256'] == ppt['pptxSha256'] and receipt['firstPartyImport']['passed'], f'PPT finalizer {key}')
        layout = json.loads((work / 'source_layout' / artifact['directory'] / 'layout.json').read_text(encoding='utf8'))
        check(layout['sourcePdfSha256'] == sha((stage / artifact['pdf']).read_bytes()), f'PDF provenance {key}')
        check(layout['sourceMarkdownSha256'] == sha(markdown), f'PPT Markdown provenance {key}')
        for page in layout['pages']:
            for block in page['textBlocks']:
                check(''.join(block['sourceLines']) == block['sourceText'], f'Native wraps {key}:{page["page"]}')
        with ZipFile(deck) as package:
            slide_names = [n for n in package.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)]
            check(len(slide_names) == artifact['slideCount'], f'PPT count {key}')
            for p in note['pages']:
                xml = ET.fromstring(package.read(f"ppt/notesSlides/notesSlide{p['page']}.xml"))
                actual = '\n'.join(''.join(part.itertext()) for part in xml.findall('.//a:p', NS)).rstrip()
                check(actual == p['noteText'].rstrip(), f'PPT notes mismatch {key}:{p["page"]}')
                if p['role'] == '题目':
                    next_page = note['pages'][p['page']]
                    check(next_page['title'] == p['title'] and '参考答案' in next_page['role'], f'Question/answer title {key}:{p["page"]}')
                    check('参考答案' not in p['question'], f'Question leaks text answer {key}:{p["page"]}')
                    check(next_page['question'] == p['question'], f'Question differs on answer page {key}:{p["page"]}')
        records.append(dict(course=key[0], lessonNo=key[1], slides=artifact['slideCount'], visuals=len(artifact['visuals']), durationMinutes=90, notesExact=True, nativeWrapsExact=True, pdfPages=len(pdf.pages), teacherPdfPages=len(teacher.pages), pptxSha256=ppt['pptxSha256']))
        print(json.dumps(records[-1], ensure_ascii=False), flush=True)
    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(dict(passed=True, lessons=len(records), slides=sum(r['slides'] for r in records), artifacts=records), ensure_ascii=False, indent=2), encoding='utf8')

if __name__ == '__main__':
    main()
