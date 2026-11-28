from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

from pypdf import PdfReader


def normal(value: str) -> str:
    return unicodedata.normalize('NFKC', value)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('root', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--require-separated', action='store_true')
    args = parser.parse_args()
    manifest = json.loads((args.root / 'manifest.json').read_text(encoding='utf-8-sig'))
    rows = []
    errors = []
    status_counts = Counter()
    headings_with_suffix = []
    for artifact in manifest['artifacts']:
        label = f"{artifact['course']}/{artifact['lessonNo']:02d}"
        for kind in ('markdown', 'pdf'):
            if hashlib.sha256((args.root / artifact[kind]).read_bytes()).hexdigest() != artifact['sha256'][kind]:
                errors.append(f'{label}: {kind} hash differs')
        markdown = (args.root / artifact['markdown']).read_text(encoding='utf-8-sig')
        pages = []
        for match in re.finditer(r'<!-- slide: (\d+); type: (\w+) -->([\s\S]*?)(?=<!-- slide: \d+; type:|\Z)', markdown):
            body = match[3]
            heading = re.search(r'^##? (.+)$', body, re.M)
            pages.append({'page': int(match[1]), 'type': match[2], 'body': body,
                          'title': heading[1] if heading else ''})
        reader = PdfReader(args.root / artifact['pdf'])
        roles = {item['page']: item for item in artifact.get('pageRoles', [])}
        if len(pages) != artifact['slideCount'] or len(reader.pages) != artifact['slideCount']:
            errors.append(f'{label}: page count mismatch')
        visual_pages = {v['slide'] for v in artifact['visuals']}
        for index, page in enumerate(pages):
            if re.search(r'[（(]\s*解答\s*[）)]', page['title']):
                headings_with_suffix.append(f"{label}/{page['page']:02d}")
            if '### 参考答案' not in page['body']:
                continue
            previous = pages[index - 1] if index else None
            preceding_question = bool(previous and previous['title'] == page['title']
                                      and '### 参考答案' not in previous['body'])
            repeated_main_question = '### 题目' in page['body'] and '### 解题过程' in page['body']
            main_question = None
            if repeated_main_question:
                source_number = 14 if artifact['course'] == '大学物理1' else 15
                main_question = next((p for p in pages if roles.get(p['page'], {}).get('sourceSlide') == source_number
                                      and '### 参考答案' not in p['body']), None)
                status = '主例题题目保留；答案页重复完整题干' if main_question else '主例题缺题目页'
            elif preceding_question:
                status = '题目页保留；答案页含题目与参考答案'
            elif page['type'] == 'check':
                status = '已有前置纯问题页' if preceding_question else '课堂互动缺前置问题页'
            elif page['title'] == '例题解答':
                status = '主例题答案页需补完整题干'
            else:
                status = '微例题或拓展例题尚未分题答'
            visible = normal(reader.pages[index].extract_text() or '')
            if '参考答案' not in visible:
                errors.append(f"{label}/{page['page']:02d}: answer heading absent from PDF")
            if not re.search(r'^> .+', page['body'], re.M):
                errors.append(f"{label}/{page['page']:02d}: empty answer block")
            question_only_text = None
            question_page = previous if preceding_question else main_question
            if question_page:
                question_only_text = normal(reader.pages[question_page['page'] - 1].extract_text() or '')
                if '参考答案' in question_only_text:
                    errors.append(f"{label}/{question_page['page']:02d}: question contains answer heading")
                question_bullets = re.findall(r'^- (.+)$', question_page['body'], re.M)
                answer_question_body = (page['body'].split('### 题目', 1)[1].split('### 解题过程', 1)[0]
                                        if repeated_main_question else page['body'].split('### 参考答案', 1)[0])
                answer_bullets = re.findall(r'^- (.+)$', answer_question_body, re.M)
                if question_bullets != answer_bullets:
                    errors.append(f"{label}/{page['page']:02d}: answer page does not repeat full questions")
            elif args.require_separated:
                errors.append(f"{label}/{page['page']:02d}: independent question page missing")
            rows.append({'course': artifact['course'], 'lesson': artifact['lessonNo'],
                         'page': page['page'], 'title': page['title'], 'type': page['type'],
                         'status': status, 'hasVisual': page['page'] in visual_pages,
                         'questionPage': question_page['page'] if question_page else None,
                         'repeatedQuestion': bool(question_page),
                         'visibleText': visible,
                         'questionPageText': question_only_text,
                         'pdf': artifact['pdf']})
            status_counts[status] += 1
    if len(rows) != 199:
        errors.append(f'Expected 199 reference-answer pages; found {len(rows)}')
    if args.require_separated and headings_with_suffix:
        errors.append('Answer headings have unwanted parenthesized suffix')
    report = {'status': 'success' if not errors else 'failed', 'root': str(args.root.resolve()),
              'lessons': len(manifest['artifacts']), 'referenceAnswerPages': len(rows),
              'counts': dict(status_counts), 'headingsWithAnswerSuffix': headings_with_suffix,
              'errors': errors, 'pages': rows}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({key: value for key, value in report.items() if key != 'pages'}, ensure_ascii=False))
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
