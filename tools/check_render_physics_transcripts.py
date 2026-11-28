"""Read-only semantic/layout checks, then render every transcript page for visual review."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import pdfplumber
from PIL import Image, ImageDraw, ImageFont

POPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', required=True)
    ap.add_argument('--qa', required=True)
    ap.add_argument('--group')
    args = ap.parse_args()
    root, qa = Path(args.root), Path(args.qa)
    qa.mkdir(parents=True, exist_ok=True)
    manifest_path = root / ('transcript_manifest.json' if not args.group else f'transcript_manifest_{args.group}.json')
    manifest = json.loads(manifest_path.read_text(encoding='utf8'))
    reports = []
    font = ImageFont.truetype('C:/Windows/Fonts/simhei.ttf', 20)
    def check(artifact):
        folder = root / artifact['course'] / artifact['folder']
        pdf = folder / '逐字稿.pdf'
        md = (folder / '逐字稿.md').read_text(encoding='utf8')
        errors = []
        if len(re.findall(r'^## 课件第\d+页', md, re.M)) != artifact['sourcePages']:
            errors.append('Markdown source-page count')
        if artifact['durationMinutes'] != 90:
            errors.append('duration')
        with pdfplumber.open(pdf) as document:
            for i, page in enumerate(document.pages, 1):
                if abs(page.width - 595.276) > .1 or abs(page.height - 841.89) > .1:
                    errors.append(f'page {i} not A4')
                chars = [c for c in page.chars if c.get('text','').strip()]
                for c in chars:
                    # CJK line breaking allows one terminal punctuation mark to hang slightly into the margin.
                    right_limit = page.width-37 if c['text'] in '。，；：！？、”’）】' else page.width-43
                    if c['x0'] < 44 or c['x1'] > right_limit or c['top'] < 35 or c['bottom'] > page.height-15:
                        errors.append(f'page {i} out-of-bounds text')
                        break
                text = page.extract_text() or ''
                if f'讲稿第{i}页' not in text:
                    errors.append(f'page {i} footer')
                if '\ufffd' in text or '待补充' in text:
                    errors.append(f'page {i} replacement/placeholder')
                # Require each wrapped line to remain on its own baseline. Header/footer use separate size.
                lines = {}
                for c in chars:
                    baseline = round(c['matrix'][5], 1)
                    lines.setdefault(baseline, []).append(c)
                sorted_lines = sorted(lines)
                for a, b in zip(sorted_lines, sorted_lines[1:]):
                    if 0.5 < b-a < 5 and lines[a][0]['size'] == lines[b][0]['size']:
                        errors.append(f'page {i} close baselines')
                        break
        leaf = qa / artifact['course'] / artifact['folder']
        leaf.mkdir(parents=True, exist_ok=True)
        subprocess.run([str(POPLER), '-r', '85', '-png', str(pdf), str(leaf/'page')], check=True,
                       capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW)
        pngs = sorted(leaf.glob('page-*.png'))
        if len(pngs) != artifact['pdfPages']:
            errors.append('PNG count')
        contacts = []
        for start in range(0, len(pngs), 4):
            selected = pngs[start:start+4]
            opened = [Image.open(p).convert('RGB') for p in selected]
            width, height = opened[0].size
            sheet = Image.new('RGB', (width*2+30, (height+34)*2+20), '#dbe2e8')
            draw = ImageDraw.Draw(sheet)
            for n, im in enumerate(opened):
                x, y = 10+(n%2)*(width+10), 10+(n//2)*(height+34)
                draw.text((x,y), f'{artifact["course"]} {artifact["lessonNo"]:02d} 讲稿{start+n+1:02d}页', fill='#102536', font=font)
                sheet.paste(im, (x,y+27))
            contact = leaf / f'contact-{start//4+1:02d}.png'
            sheet.save(contact)
            contacts.append(str(contact.resolve()))
        return {'course':artifact['course'],'lessonNo':artifact['lessonNo'],'pdfPages':artifact['pdfPages'],
                'sourcePages':artifact['sourcePages'],'spokenHanCount':artifact['spokenHanCount'],
                'contacts':contacts, 'errors':errors,
                'pdfSha256':hashlib.sha256(pdf.read_bytes()).hexdigest(),
                'pngs':[{'path':str(p.resolve()),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in pngs]}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for result in pool.map(check, manifest['artifacts']):
            reports.append(result)
            print(json.dumps({k:result[k] for k in ['course','lessonNo','pdfPages','errors']},ensure_ascii=False),flush=True)
    (qa/'render_audit.json').write_text(json.dumps({'artifacts':reports,'errors':sum((r['errors'] for r in reports),[])},ensure_ascii=False,indent=2),encoding='utf8')
    if any(r['errors'] for r in reports):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
