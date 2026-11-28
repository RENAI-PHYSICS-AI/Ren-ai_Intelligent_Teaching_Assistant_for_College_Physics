"""Build page-linked teacher transcripts without modifying any slide deck."""
import argparse
import hashlib
import json
import re
import unicodedata
import html
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, KeepTogether
import reportlab.lib.textsplit as cjk_split
import reportlab.platypus.paragraph as cjk_paragraph
from pypdf import PdfReader

# The bundled CJK breaker has Japanese punctuation but omits Chinese full-width
# commas, semicolons and colons. Keep these closing marks with the previous line.
CHINESE_CLOSING = '，；：？！…’”）】》'
cjk_split.ALL_CANNOT_START += CHINESE_CLOSING
cjk_paragraph.ALL_CANNOT_START += CHINESE_CLOSING


def sha(data):
    return hashlib.sha256(data).hexdigest()


def han(text):
    return len(re.findall(r'[\u3400-\u9fff]', text))


def plain(text):
    text = re.sub(r'[\u2010-\u2015]', '-', text)
    song = pdfmetrics.getFont('Song').face.charToGlyph
    math = pdfmetrics.getFont('Math').face.charToGlyph
    runs = []
    for ch in text:
        name = 'Song' if ord(ch) in song or ch in '\r\n\t' else 'Math'
        if name == 'Math' and ord(ch) not in math:
            raise ValueError(f'Unsupported glyph: {ch!r}')
        # Keep the Latin base and a combining accent in the same math-font run.
        if unicodedata.combining(ch) and runs and runs[-1][0] == 'Song':
            last = runs[-1][1][-1:]
            if last.isascii() and last.isalpha():
                runs[-1][1] = runs[-1][1][:-1]
                runs.append(['Math', last])
        if runs and runs[-1][0] == name:
            runs[-1][1] += ch
        else:
            runs.append([name, ch])
    return ''.join(escape(s).replace('\n','<br/>') if n == 'Song'
                   else '<font name="Math">'+escape(s)+'</font>' for n,s in runs)


def question_xml(text):
    """Preserve legitimate Markdown inline sub/sup markup as typeset scripts."""
    parts = re.split(r'(<(?:sub|sup)>.*?</(?:sub|sup)>)', text)
    rendered = []
    for part in parts:
        match = re.fullmatch(r'<(sub|sup)>(.*?)</\1>', part)
        if match:
            rendered.append(f'<{match[1]}>'+plain(match[2])+f'</{match[1]}>')
        else:
            rendered.append(plain(part))
    return ''.join(rendered)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--inputs', required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--only', help='Group such as c1_01_08')
    parser.add_argument('--expected-pages', type=int, default=935)
    args = parser.parse_args()
    inp, out = Path(args.inputs), Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    pdfmetrics.registerFont(TTFont('Song', 'C:/Windows/Fonts/simsun.ttc', subfontIndex=0))
    pdfmetrics.registerFont(TTFont('Hei', 'C:/Windows/Fonts/simhei.ttf'))
    pdfmetrics.registerFont(TTFont('Math', 'C:/Windows/Fonts/cambria.ttc', subfontIndex=0))
    body = ParagraphStyle('speech', fontName='Song', fontSize=11.5, leading=19.2,
                          spaceAfter=9, wordWrap='CJK', alignment=TA_LEFT)
    heading = ParagraphStyle('section', fontName='Hei', fontSize=14, leading=20,
                             spaceBefore=18, spaceAfter=6, keepWithNext=True, wordWrap='CJK')
    title_style = ParagraphStyle('title', fontName='Hei', fontSize=23, leading=32,
                                spaceAfter=14, wordWrap='CJK')
    meta_style = ParagraphStyle('meta', fontName='Song', fontSize=10, leading=16,
                               textColor=colors.HexColor('#345266'), spaceAfter=8, wordWrap='CJK', keepWithNext=True)
    cue_style = ParagraphStyle('cue', fontName='Song', fontSize=10, leading=16,
                              textColor=colors.HexColor('#4e5963'), spaceBefore=3, spaceAfter=12, wordWrap='CJK')
    question_style = ParagraphStyle('question', parent=body, fontSize=10.5, leading=17, spaceAfter=5)
    results = []
    groups = sorted(inp.glob('*_inputs.json'))
    if args.only:
        groups = [inp / f'{args.only}_inputs.json']
    for group in groups:
        content_file = group.with_name(group.name.replace('_inputs.json', '_narration.json'))
        sources = json.loads(group.read_text(encoding='utf-8'))
        authored = json.loads(content_file.read_text(encoding='utf-8'))
        lookup = {(l['course'], l['lessonNo']): l for l in authored['lessons']}
        for source in sources['lessons']:
            key = (source['course'], source['lessonNo'])
            if key not in lookup:
                if args.only:
                    continue
                raise ValueError(f'Missing lesson {key}')
            source_bytes = Path(source['sourcePath']).read_bytes()
            if sha(source_bytes) != source['sourceSha256']:
                raise ValueError(f'Source changed: {key}')
            pages = lookup[key]['pages']
            if [p['page'] for p in pages] != [p['page'] for p in source['pages']]:
                raise ValueError(f'Page coverage {key}')
            folder = out / source['course'] / source['folder']
            folder.mkdir(parents=True, exist_ok=True)
            pdf_file, md_file = folder / '逐字稿.pdf', folder / '逐字稿.md'
            lesson_heading = f"{source['course']} 第{source['lessonNo']:02d}次课"
            story = [Paragraph(plain(lesson_heading + ' 教师逐字稿'), title_style),
                     Paragraph(plain(source['title']), heading),
                     Paragraph(plain(source['chapter']), meta_style),
                     Paragraph('每次课2课时，共90分钟。时间包含教师讲述、板书、独立作答和同伴讨论。下文“课件第几页”指配套课件PDF页码，页脚为讲稿自身页码。', body),
                     Paragraph('“讲述”中的文字可以直接口述。“教师操作”不朗读。题目页先让学生作答，切换到对应答案页再讲解。板书和讨论的节奏可依据课堂反馈在本页时间内调整。', body)]
            md = [f'# {lesson_heading} 教师逐字稿', '', source['title'], '',
                  f'- 章节：{source["chapter"]}', '- 总时长：90分钟（2课时，含讲述、板书与学生活动）',
                  '- 页码：以下页码对应同文件夹中的 lesson.pdf，不是讲稿PDF页码。',
                  '- 使用：“讲述”可直接口述；“教师操作”不朗读。问题页不提前展示答案。', '',
                  f'<!-- source-sha256: {source["sourceSha256"]} -->', '']
            elapsed = 0
            records = []
            for src, text in zip(source['pages'], pages):
                narration = text.get('narration')
                if not isinstance(narration, list) or not narration or not all(isinstance(x, str) and x.strip() for x in narration):
                    raise ValueError(f'Empty narration {key}:{src["page"]}')
                cue = text.get('cue', '')
                if not cue.strip():
                    raise ValueError(f'Empty teacher cue {key}:{src["page"]}')
                all_text = '\n'.join(narration) + '\n' + cue
                if '\ufffd' in all_text or re.search(r'\b(?:TODO|TBD)\b|待补充|此处填入|同上页逐字稿', all_text):
                    raise ValueError(f'Placeholder {key}:{src["page"]}')
                if re.search(r'\\(?:frac|vec|mathrm|begin|Delta|theta)', all_text):
                    raise ValueError(f'Unspoken LaTeX {key}:{src["page"]}')
                speech_han = han('\n'.join(narration))
                if speech_han < 80:
                    raise ValueError(f'Insufficient verbatim speech {key}:{src["page"]}')
                if src['minutes'] == 1 and speech_han > 190:
                    raise ValueError(f'One-minute answer too long {key}:{src["page"]}: {speech_han}')
                missing_glyphs = sorted({ch for ch in all_text if ord(ch) > 32 and
                                         ord(ch) not in pdfmetrics.getFont('Song').face.charToGlyph and
                                         ord(ch) not in pdfmetrics.getFont('Math').face.charToGlyph})
                if missing_glyphs:
                    raise ValueError(f'Unsupported glyphs {key}:{src["page"]}: {missing_glyphs}')
                end = elapsed + src['minutes']
                time = f'{elapsed:02d}:00-{end:02d}:00'
                section = f'课件第{src["page"]:02d}页 {src["title"]}'
                meta = f'{time} / {src["minutes"]}分钟' + (f' / {src["role"]}' if src['role'] else '')
                section_story = [Paragraph(plain(section), heading), Paragraph(plain(meta), meta_style)]
                md.extend([f'## {section}', '', meta, '', f'<!-- page-role: {src["role"] or "讲解"} -->', ''])
                question = []
                if src['role']:
                    # The original question remains alongside its answer, while speech is independently authored.
                    prefix = re.split(r'^### (?:解题过程|参考答案)', src['markdown'], maxsplit=1, flags=re.M)[0]
                    question = re.findall(r'^- (.+)$', prefix, re.M)
                    question = [html.unescape(x) for x in question]
                    section_story.append(Paragraph('课件题目', meta_style))
                    md.extend(['### 课件题目', ''])
                    for item in question:
                        section_story.append(Paragraph(question_xml(item), question_style))
                        md.extend([f'- {item}', ''])
                md.extend(['### 讲述', ''])
                section_story.append(Paragraph('讲述', meta_style))
                for paragraph in narration[:-1]:
                    section_story.append(Paragraph(plain(paragraph), body))
                    md.extend([paragraph, ''])
                section_story.extend([Paragraph(plain(narration[-1]), body),
                                      Paragraph(plain('教师操作：' + cue), cue_style)])
                story.append(KeepTogether(section_story))
                md.extend([narration[-1], ''])
                md.extend(['### 教师操作', '', cue, ''])
                records.append({'sourcePage': src['page'], 'sourceTitle': src['title'], 'role': src['role'],
                                'minutes': src['minutes'], 'time': time, 'spokenHanCount': han('\n'.join(narration)),
                                'speechSha256': sha('\n'.join(narration).encode('utf8'))})
                elapsed = end
            if elapsed != 90:
                raise ValueError('Duration mismatch')
            def footer(canvas, doc):
                canvas.saveState()
                canvas.setStrokeColor(colors.HexColor('#ced5db'))
                canvas.line(47, 39, A4[0]-47, 39)
                canvas.setFont('Song', 9)
                canvas.setFillColor(colors.HexColor('#526271'))
                canvas.drawString(47, 26, lesson_heading + ' 教师用稿')
                canvas.drawRightString(A4[0]-47, 26, f'讲稿第{doc.page}页')
                canvas.restoreState()
            doc = SimpleDocTemplate(str(pdf_file), pagesize=A4, rightMargin=47, leftMargin=47,
                                    topMargin=45, bottomMargin=53, title=lesson_heading+' 教师逐字稿',
                                    author='大学物理教学', allowSplitting=True)
            doc.build(story, onFirstPage=footer, onLaterPages=footer)
            md_file.write_text(re.sub(r'[\u2010-\u2015]', '-', '\n'.join(md)), encoding='utf-8')
            pdf = PdfReader(pdf_file)
            extracted = '\n'.join(p.extract_text() or '' for p in pdf.pages)
            if re.search(r'</?(?:sub|sup)>', extracted):
                raise ValueError(f'Literal inline math markup in PDF {key}')
            for src in source['pages']:
                if f'课件第{src["page"]:02d}页' not in extracted:
                    raise ValueError(f'PDF missing source page {key}:{src["page"]}')
            record = {**{k: source[k] for k in ['course','lessonNo','title','folder','sourceSha256']},
                      'sourcePages': len(pages), 'pdfPages': len(pdf.pages), 'durationMinutes': elapsed,
                      'spokenHanCount': sum(r['spokenHanCount'] for r in records),
                      'pdf': str(pdf_file.resolve()), 'markdown': str(md_file.resolve()),
                      'pdfSha256': sha(pdf_file.read_bytes()), 'markdownSha256': sha(md_file.read_bytes()), 'pages': records}
            if record['spokenHanCount'] < 5000:
                raise ValueError(f'Insufficient lesson speech {key}: {record["spokenHanCount"]}')
            results.append(record)
            print(json.dumps({k:record[k] for k in ['course','lessonNo','sourcePages','pdfPages','spokenHanCount']}, ensure_ascii=False), flush=True)
    manifest_path = out / ('transcript_manifest.json' if not args.only else f'transcript_manifest_{args.only}.json')
    manifest_path.write_text(json.dumps({'version':1,'artifacts':results},ensure_ascii=False,indent=2), encoding='utf-8')
    if not args.only:
        if len(results) != 32 or sum(r['sourcePages'] for r in results) != args.expected_pages:
            raise ValueError('Final coverage mismatch')
        index = ['# 大学物理教师逐字稿索引', '',
                 '32次课，每次2课时、90分钟。逐字稿逐页对应现有课件。原课件不作改动。', '',
                 '每个课文件夹新增“逐字稿.md”和“逐字稿.pdf”。Markdown用于编辑，PDF用于备课阅读。提问、板书和停顿提示不需要全部朗读。', '']
        for course in ['大学物理1','大学物理2']:
            index.extend([f'## {course}', ''])
            for r in results:
                if r['course'] == course:
                    link = f'{course}/{r["folder"]}'
                    index.extend([f'- 第{r["lessonNo"]:02d}次课 {r["title"]}：[Markdown]({link}/逐字稿.md) / [PDF]({link}/逐字稿.pdf)', ''])
        (out / '教师逐字稿索引.md').write_text('\n'.join(index), encoding='utf-8')


if __name__ == '__main__':
    main()
