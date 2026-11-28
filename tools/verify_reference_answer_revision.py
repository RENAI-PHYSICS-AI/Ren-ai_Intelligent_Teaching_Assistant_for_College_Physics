from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

from PIL import Image, ImageChops


def load(path: Path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def page_bodies(markdown: str):
    return {int(match[1]): re.sub(r'\s*---\s*$', '', re.sub(
        r'<!-- speaker:[\s\S]*?-->', '', match[2])).strip()
        for match in re.finditer(r'<!-- slide: (\d+); type: \w+ -->([\s\S]*?)(?=<!-- slide: \d+; type:|\Z)', markdown)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('old_root', type=Path)
    parser.add_argument('new_root', type=Path)
    parser.add_argument('old_qa', type=Path)
    parser.add_argument('new_qa', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    old_manifest, new_manifest = [load(root / 'manifest.json') for root in (args.old_root, args.new_root)]
    old_artifacts = {(a['course'], a['lessonNo']): a for a in old_manifest['artifacts']}
    reference_catalog = []
    unchanged_body_pages = []
    changed_body_pages = []
    errors = []
    original_asset_count = 0
    exact_pixel_pages = 0
    render_noise_pages = []
    for artifact in new_manifest['artifacts']:
        key = (artifact['course'], artifact['lessonNo'])
        old = old_artifacts[key]
        old_md = (args.old_root / old['markdown']).read_text(encoding='utf-8-sig')
        new_md = (args.new_root / artifact['markdown']).read_text(encoding='utf-8-sig')
        old_bodies, new_bodies = page_bodies(old_md), page_bodies(new_md)
        if old['homework'] != artifact['homework']:
            errors.append(f'{key}: textbook homework changed')
        if artifact['durationMinutes'] != 90 or sum(t['minutes'] for t in artifact['slideTimings']) != 90:
            errors.append(f'{key}: timing changed')
        if artifact.get('answerOnlyPages'):
            errors.append(f'{key}: answer-only pages remain')
        for original_file in (args.old_root / old['directory'] / 'assets').glob('slide-*.svg'):
            if '-question' in original_file.name:
                continue
            current_file = args.new_root / artifact['directory'] / 'assets' / original_file.name
            if not current_file.exists() or hashlib.sha256(original_file.read_bytes()).digest() != hashlib.sha256(current_file.read_bytes()).digest():
                errors.append(f'{key}: original asset changed {original_file.name}')
            original_asset_count += 1
        old_questions = old.get('questionOnlyPages', [])
        # The v23 baseline has one inserted question at p09 in lessons 1/2 only.
        if any(p != 9 for p in old_questions):
            errors.append(f'{key}: unsupported baseline question mapping')
        for role in artifact['pageRoles']:
            if role['questionOnly']:
                continue
            base = role['sourceSlide']
            old_page = base + (1 if old_questions and base >= 9 else 0)
            old_png = args.old_qa / old['directory'] / f'p{old_page:02d}.png'
            new_png = args.new_qa / artifact['directory'] / f"p{role['page']:02d}.png"
            if not old_png.exists() or not new_png.exists():
                errors.append(f'{key}: rendered page missing')
                continue
            with Image.open(old_png) as a, Image.open(new_png) as b:
                if a.size != b.size:
                    errors.append(f'{key}: render size changed')
                    continue
                # Page numbers necessarily change. Compare the entire teaching
                # body, including figures, excluding only the bottom footer.
                a_body = a.crop((0, 0, a.width, 650)).convert('RGB')
                b_body = b.crop((0, 0, b.width, 650)).convert('RGB')
                unchanged = a_body.tobytes() == b_body.tobytes()
                if unchanged:
                    exact_pixel_pages += 1
                elif old_bodies.get(old_page) == new_bodies.get(role['page']):
                    # Chromium/Poppler may quantize a few antialiased bullet-edge
                    # pixels differently when PDF page positions change. Accept
                    # only identical Markdown and <=50 low-amplitude pixels;
                    # changes to characters, formulas or layout stay reviewable.
                    diff = ImageChops.difference(a_body, b_body)
                    box = diff.getbbox()
                    if box:
                        changed_pixels = sum(px != (0, 0, 0) for px in diff.crop(box).get_flattened_data())
                        maximum_delta = max(high for _, high in diff.getextrema())
                        if changed_pixels <= 50 and maximum_delta <= 32:
                            unchanged = True
                            render_noise_pages.append({'course': key[0], 'lesson': key[1],
                                'page': role['page'], 'pixels': changed_pixels,
                                'maximumChannelDelta': maximum_delta})
            item = {'course': key[0], 'lesson': key[1], 'sourceSlide': base,
                    'page': role['page'], 'oldPage': old_page}
            (unchanged_body_pages if unchanged else changed_body_pages).append(item)
            reference_catalog.append({**item, 'hasAnswer': role['hasAnswer']})
        # The published homework page is retained literally; only its page/footer
        # position changes after the additional question pages are inserted.
        old_last = re.split(r'<!-- slide: \d+; type: summary -->', old_md)[-1]
        new_last = re.split(r'<!-- slide: \d+; type: summary -->', new_md)[-1]
        if old_last != new_last:
            errors.append(f'{key}: homework page text changed')
    if original_asset_count != 384:
        errors.append('Expected 384 preserved original assets')
    report = {'status': 'success' if not errors else 'failed',
              'lessons': len(new_manifest['artifacts']),
              'pages': sum(a['slideCount'] for a in new_manifest['artifacts']),
              'originalAssetsPreserved': original_asset_count,
              'newQuestionAssets': len(list(args.new_root.rglob('slide-*-question.svg'))),
              'unchangedTeachingBodyPages': len(unchanged_body_pages),
              'exactPixelMatchingBodyPages': exact_pixel_pages,
              'identicalSourceWithTinyRenderNoisePages': render_noise_pages,
              'changedTeachingBodyPages': changed_body_pages,
              'errors': errors}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    summary = {k: v for k, v in report.items() if k not in {'changedTeachingBodyPages', 'identicalSourceWithTinyRenderNoisePages'}}
    summary['identicalSourceWithTinyRenderNoisePages'] = len(render_noise_pages)
    print(json.dumps(summary, ensure_ascii=False))
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
