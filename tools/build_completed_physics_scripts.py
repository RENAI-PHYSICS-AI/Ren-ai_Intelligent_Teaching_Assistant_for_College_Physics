"""Render all synchronized teacher scripts, including the new media notes."""
import hashlib
import argparse
import html
import json
import re
from pathlib import Path

from PIL import Image as PILImage
from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, KeepTogether
from build_physics_transcripts import plain, question_xml as source_question_xml


def question_xml(value):
    # The preserved Markdown may legitimately contain &gt;/&lt;. Decode them
    # once before ReportLab XML escaping, never display entity source text.
    return source_question_xml(html.unescape(value))

WORK = Path.cwd() / 'tmp/physics_complete_20261018'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', help='Comma-separated course:lesson keys')
    args = parser.parse_args()
    selected = set(args.only.split(',')) if args.only else None
    data = json.loads((WORK / 'completion_inputs.json').read_text(encoding='utf-8'))
    pdfmetrics.registerFont(TTFont('Song', 'C:/Windows/Fonts/simsun.ttc', subfontIndex=0))
    pdfmetrics.registerFont(TTFont('Hei', 'C:/Windows/Fonts/simhei.ttf'))
    pdfmetrics.registerFont(TTFont('Math', 'C:/Windows/Fonts/cambria.ttc', subfontIndex=0))
    body = ParagraphStyle('speech', fontName='Song', fontSize=11.5, leading=19.2, spaceAfter=9, wordWrap='CJK')
    heading = ParagraphStyle('section', fontName='Hei', fontSize=14, leading=20, spaceBefore=16, spaceAfter=6, keepWithNext=True, wordWrap='CJK')
    title = ParagraphStyle('title', fontName='Hei', fontSize=23, leading=32, spaceAfter=14, wordWrap='CJK')
    meta = ParagraphStyle('meta', fontName='Song', fontSize=10, leading=16, textColor=colors.HexColor('#345266'), spaceAfter=8, wordWrap='CJK', keepWithNext=True)
    cue = ParagraphStyle('cue', fontName='Song', fontSize=10, leading=16, textColor=colors.HexColor('#4e5963'), spaceBefore=3, spaceAfter=12, wordWrap='CJK')
    question = ParagraphStyle('question', parent=body, fontSize=10.5, leading=17, spaceAfter=5)
    results = json.loads((WORK / 'script_pdf_receipt.json').read_text(encoding='utf-8'))['lessons'] if selected else []
    for lesson in data['lessons']:
        key = f'{lesson["course"]}:{lesson["lessonNo"]}'
        if selected and key not in selected:
            continue
        folder = Path(lesson['stageDirectory'])
        label = f'{lesson["course"]} 第{lesson["lessonNo"]:02d}次课'
        story = [Paragraph(plain(label + ' 教师逐字稿'), title), Paragraph(plain(lesson['title']), heading),
                 Paragraph(plain(lesson['chapter']), meta),
                 Paragraph('总时长90分钟，包含讲授、板书与学生活动。下列课件页码与同目录的新版 lesson.pdf、PPT 一致。媒体观察用时从邻近讲解页等量调配；讲述可以直接口述，教师操作不朗读。', body)]
        for page in lesson['pages']:
            story.extend([Paragraph(plain(f'课件第{page["page"]:02d}页 {page["title"]}'), heading),
                          Paragraph(plain(f'{page["time"]} / {page["minutes"]}分钟 / {page["role"]}'), meta)])
            if page.get('question'):
                story.append(Paragraph('课件题目', meta))
                for index, piece in enumerate(re.split(r'\$\$\s*([\s\S]*?)\s*\$\$', page['question'])):
                    if not piece.strip():
                        continue
                    if index % 2:
                        digest = hashlib.sha256(('physics-equation-svg-v2\0' + piece.strip()).encode('utf-8')).hexdigest()
                        image_path = Path('tmp/physics_ab_20261014/script_math') / (digest + '.png')
                        with PILImage.open(image_path) as image:
                            width, height = image.size
                        width, height = width/4, height/4
                        factor = min(1.2, (A4[0]-94)/width, 70/height)
                        story.extend([Image(str(image_path), width=width*factor, height=height*factor), Spacer(1, 6)])
                    else:
                        piece = re.sub(r'^#{1,4}\s*', '', piece.strip(), flags=re.M)
                        piece = re.sub(r'^-\s*', '', piece, flags=re.M)
                        for paragraph in piece.split('\n\n'):
                            if paragraph.strip():
                                story.append(Paragraph(question_xml(paragraph.strip()), question))
            story.append(Paragraph('讲述', meta))
            for paragraph in page['speech'].split('\n\n'):
                if paragraph.strip():
                    story.append(Paragraph(question_xml(paragraph.strip()), body))
            for paragraph in page['cue'].split('\n\n'):
                if paragraph.strip():
                    story.append(Paragraph(question_xml('教师操作：' + paragraph.strip()), cue))
        def footer(canvas, doc):
            canvas.saveState()
            canvas.setStrokeColor(colors.HexColor('#ced5db'))
            canvas.line(47, 39, A4[0]-47, 39)
            canvas.setFont('Song', 9)
            canvas.setFillColor(colors.HexColor('#526271'))
            canvas.drawString(47, 26, label + ' 教师用稿')
            canvas.drawRightString(A4[0]-47, 26, f'讲稿第{doc.page}页')
            canvas.restoreState()
        output = folder / '逐字稿.pdf'
        document = SimpleDocTemplate(str(output), pagesize=A4, rightMargin=47, leftMargin=47,
                    topMargin=45, bottomMargin=53, title=label + ' 教师逐字稿', author='大学物理教学', allowSplitting=True)
        document.build(story, onFirstPage=footer, onLaterPages=footer)
        reader = PdfReader(output)
        text = '\n'.join(page.extract_text() or '' for page in reader.pages)
        for page in lesson['pages']:
            if f'课件第{page["page"]:02d}页' not in text:
                raise ValueError(f'Script PDF missing heading {label}:{page["page"]}')
        result = {'course': lesson['course'], 'lessonNo': lesson['lessonNo'], 'scriptPages': len(reader.pages),
                  'slideNotes': len(lesson['pages']), 'minutes': sum(p['minutes'] for p in lesson['pages']),
                  'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}
        results = [r for r in results if (r['course'], r['lessonNo']) != (lesson['course'], lesson['lessonNo'])]
        results.append(result)
        print(json.dumps(result, ensure_ascii=False), flush=True)
    (WORK / 'script_pdf_receipt.json').write_text(json.dumps({'lessons': results}, ensure_ascii=False, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
