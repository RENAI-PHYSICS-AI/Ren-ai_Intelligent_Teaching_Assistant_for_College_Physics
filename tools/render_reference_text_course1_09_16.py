from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description='Read-only C1 09–16 text/answer visual QA rendering')
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--pdftoppm', type=Path, required=True)
    args = parser.parse_args()
    root = args.root.resolve()
    manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8-sig'))
    records = []
    for artifact in manifest['artifacts']:
        if artifact['course'] != '大学物理1' or not 9 <= artifact['lessonNo'] <= 16:
            continue
        pdf = root / artifact['pdf']
        visual_pages = {item['slide'] for item in artifact['visuals']}
        relative_directory = Path(artifact['pdf']).parent
        for role in artifact['pageRoles']:
            if role['hasAnswer'] or (role['questionOnly'] and role['page'] not in visual_pages):
                records.append({
                    'lesson': artifact['lessonNo'],
                    'page': role['page'],
                    'sourceSlide': role['sourceSlide'],
                    'role': 'mainAnswer' if role['repeatedQuestion'] else
                            'answer' if role['hasAnswer'] else 'textQuestion',
                    'pdf': str(pdf),
                    'pdfSha256': hashlib.sha256(pdf.read_bytes()).hexdigest(),
                    'png': str(args.out.resolve() / relative_directory / f"p{role['page']:02d}.png"),
                })
    if len(records) != 72:
        raise ValueError(f'Expected 24 text questions + 48 answers; selected {len(records)}')

    def render(record: dict) -> None:
        png = Path(record['png'])
        png.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([
            str(args.pdftoppm.resolve()), '-f', str(record['page']), '-l', str(record['page']),
            '-singlefile', '-png', '-r', '96', record['pdf'], str(png.with_suffix('')),
        ], check=True, capture_output=True)
        if not png.is_file():
            raise RuntimeError(f'Missing rendered page {png}')
        record['pngSha256'] = hashlib.sha256(png.read_bytes()).hexdigest()

    with ThreadPoolExecutor(max_workers=4) as executor:
        list(executor.map(render, records))
    index = args.out.resolve() / 'render-index.json'
    index.write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'pages': len(records), 'textQuestions': 24, 'answers': 48,
                      'index': str(index)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
