from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

from PIL import Image, ImageChops
from pypdf import PdfReader


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    parser.add_argument('before_qa', type=Path)
    parser.add_argument('after_qa', type=Path)
    args = parser.parse_args()
    manifests = [json.loads((root / 'manifest.json').read_text(encoding='utf-8-sig'))
                 for root in (args.before, args.after)]
    previous, current = manifests
    assert len(previous['artifacts']) == len(current['artifacts']) == 32
    assert sum(a['slideCount'] for a in current['artifacts']) == 769
    unchanged_pairs = unchanged_visuals = retained_bodies = 0
    raster_rounding_pages = []
    for old, new in zip(previous['artifacts'], current['artifacts']):
        assert (old['course'], old['lessonNo']) == (new['course'], new['lessonNo'])
        selected = new['course'] == '大学物理1' and new['lessonNo'] == 2
        assert new['durationMinutes'] == 90
        assert sum(t['minutes'] for t in new['slideTimings']) == 90
        assert old['homework'] == new['homework']
        for visual in new['visuals']:
            old_visual = next(v for v in old['visuals'] if v['file'] == visual['file'])
            assert old_visual['sha256'] == visual['sha256']
            unchanged_visuals += 1
        if not selected:
            for kind in ('markdown', 'pdf'):
                assert old['sha256'][kind] == new['sha256'][kind]
                assert hashlib.sha256((args.after / new[kind]).read_bytes()).hexdigest() == new['sha256'][kind]
            unchanged_pairs += 1
            continue
        assert old['slideCount'] == 24 and new['slideCount'] == 25
        assert new['questionOnlyPages'] == [9]
        assert new['slideTimings'][8]['minutes'] == 2 and new['slideTimings'][9]['minutes'] == 1
        pdf = PdfReader(args.after / new['pdf'])
        old_pdf = PdfReader(args.before / old['pdf'])
        texts = [p.extract_text() or '' for p in pdf.pages]
        assert '参考答案' not in texts[8]
        assert '参考答案' in texts[9]
        assert '异号减速' not in texts[8]
        assert all(f'{i + 1}/25' in text.replace(' ', '') for i, text in enumerate(texts))
        markdown = (args.after / new['markdown']).read_text(encoding='utf-8')
        question = markdown.split('<!-- slide: 9;')[1].split('<!-- slide: 10;')[0]
        assert '参考答案' not in question and '异号减速' not in question
        assert '建议用时2分钟' in question
        for old_page in range(1, 25):
            new_page = old_page if old_page < 9 else old_page + 1
            old_image = Image.open(args.before_qa / old['directory'] / f'p{old_page:02d}.png').convert('RGB')
            new_image = Image.open(args.after_qa / new['directory'] / f'p{new_page:02d}.png').convert('RGB')
            assert old_image.size == new_image.size == (1280, 720)
            # Footer numbering changes; all original content must stay identical.
            assert re.sub(r'\d+/24$', '', old_pdf.pages[old_page - 1].extract_text()) == re.sub(r'\d+/25$', '', texts[new_page - 1])
            diff = ImageChops.difference(old_image, new_image).crop((0, 0, 1280, 660))
            changed_pixels = sum(1 for pixel in diff.get_flattened_data() if any(pixel))
            max_delta = max(max(channel) for channel in diff.getextrema())
            # Poppler's full-document page translation can change antialiasing
            # at 2–4 bullet-edge pixels after insertion. Text and SVG hashes
            # above must still be exactly identical, with a strict raster bound.
            assert changed_pixels <= 4 and max_delta <= 17, (old_page, new_page, changed_pixels, max_delta)
            if changed_pixels:
                raster_rounding_pages.append({'old': old_page, 'new': new_page, 'pixels': changed_pixels, 'maxDelta': max_delta})
            retained_bodies += 1
    assert unchanged_pairs == 31 and unchanged_visuals == 384 and retained_bodies == 24
    print(json.dumps({'status': 'success', 'unchangedLessonPairs': unchanged_pairs,
                      'unchangedSvgAssets': unchanged_visuals, 'retainedPageBodies': retained_bodies,
                      'minorRasterAntialiasing': raster_rounding_pages,
                      'questionPage': 9, 'answerPage': 10, 'minutes': 90, 'totalPages': 769}, ensure_ascii=False))


if __name__ == '__main__':
    main()
