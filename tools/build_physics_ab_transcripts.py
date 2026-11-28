"""Create A/B teacher-script PDFs from the exact slide-note input."""
import argparse
import hashlib
import html
import json
import re
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, KeepTogether
from PIL import Image as PILImage
from pypdf import PdfReader
import reportlab.lib.textsplit as cjk_split
import reportlab.platypus.paragraph as cjk_paragraph
cjk_split.ALL_CANNOT_START += '，；：？！…’”）】》'
cjk_paragraph.ALL_CANNOT_START += '，；：？！…’”）】》'

def sha(data):
    return hashlib.sha256(data).hexdigest()

def plain(text):
    text = html.unescape(str(text))
    text = re.sub(r'[\u2010-\u2015]', '-', text)
    # Strip only deliberate inline formatting. Comparisons such as r<R and
    # r>R are content, not HTML tags, and must survive into the teacher PDF.
    text = re.sub(r'</?(?:sub|sup|strong|em|b|i|br|span)(?:\s[^>]*)?/?>', '', text, flags=re.I)
    song = pdfmetrics.getFont('Song').face.charToGlyph
    math = pdfmetrics.getFont('Math').face.charToGlyph
    runs = []
    for char in text:
        name = 'Song' if ord(char) in song or char in '\r\n\t' else 'Math'
        if name == 'Math' and ord(char) not in math:
            raise ValueError(f'Unsupported glyph {char!r}')
        if runs and runs[-1][0] == name:
            runs[-1][1] += char
        else:
            runs.append([name, char])
    return ''.join(escape(t).replace('\n', '<br/>') if n == 'Song' else '<font name="Math">' + escape(t) + '</font>' for n, t in runs)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', required=True)
    parser.add_argument('--stage', required=True)
    parser.add_argument('--only')
    args = parser.parse_args()
    source = json.loads(Path(args.input).read_text(encoding='utf-8'))
    stage = Path(args.stage)
    selected = set(args.only.split(',')) if args.only else None
    pdfmetrics.registerFont(TTFont('Song', 'C:/Windows/Fonts/simsun.ttc', subfontIndex=0))
    pdfmetrics.registerFont(TTFont('Hei', 'C:/Windows/Fonts/simhei.ttf'))
    pdfmetrics.registerFont(TTFont('Math', 'C:/Windows/Fonts/cambria.ttc', subfontIndex=0))
    body = ParagraphStyle('speech', fontName='Song', fontSize=11.5, leading=19.2, spaceAfter=9, wordWrap='CJK')
    heading = ParagraphStyle('heading', fontName='Hei', fontSize=14, leading=20, spaceBefore=16, spaceAfter=6, keepWithNext=True, wordWrap='CJK')
    title = ParagraphStyle('title', fontName='Hei', fontSize=23, leading=32, spaceAfter=14, wordWrap='CJK')
    meta = ParagraphStyle('meta', fontName='Song', fontSize=10, leading=16, textColor=colors.HexColor('#345266'), spaceAfter=8, wordWrap='CJK', keepWithNext=True)
    cue = ParagraphStyle('cue', fontName='Song', fontSize=10, leading=16, textColor=colors.HexColor('#4e5963'), spaceBefore=3, spaceAfter=12, wordWrap='CJK', allowWidows=0, allowOrphans=0)
    results = []
    for lesson in source['lessons']:
        key = f"{lesson['course']}:{lesson['lessonNo']}"
        if selected and key not in selected:
            continue
        folder = stage / lesson['course'] / lesson['folder']
        output = folder / '逐字稿.pdf'
        label = f"{lesson['course']} 第{lesson['lessonNo']:02d}次课"
        compact = key in {'大学物理A:16', '大学物理B:18'}
        body.leading = 18.8 if compact else 19.2
        body.spaceAfter = 7 if compact else 9
        story = [Paragraph(plain(label + ' 教师逐字稿'), title), Paragraph(plain(lesson['title']), heading), Paragraph(plain(lesson.get('chapter', '')), meta), Paragraph('总时长90分钟，包含讲授、板书与学生活动。以下“课件第几页”对应同文件夹的 lesson.pdf。讲述可直接口述，教师操作不朗读。题目页先让学生作答，再切换到包含题目与参考答案的页面。', body)]
        for page in lesson['pages']:
            block_start = len(story)
            story += [Paragraph(plain(f"课件第{page['page']:02d}页 {page['title']}"), heading), Paragraph(plain(f"{page['time']} / {page['minutes']}分钟 / {page['role'] or '讲解'}"), meta)]
            if page.get('question'):
                question = re.sub(r'^#{1,4}\s*', '', page['question'], flags=re.M)
                question = re.sub(r'^-\s*', '', question, flags=re.M)
                story.append(Paragraph('课件题目', meta))
                for index, piece in enumerate(re.split(r'\$\$\s*([\s\S]*?)\s*\$\$', question)):
                    if not piece.strip():
                        continue
                    if index % 2:
                        digest = sha(('physics-equation-svg-v2\0' + piece.strip()).encode('utf8'))
                        image_path = Path('tmp/physics_ab_20261014/script_math') / (digest + '.png')
                        if not image_path.is_file():
                            raise ValueError(f'Missing compiled question formula {key}: {piece}')
                        with PILImage.open(image_path) as picture:
                            width, height = picture.size
                        width, height = width/4, height/4
                        factor = min(1.2, (A4[0]-94)/width, 70/height)
                        story += [Image(str(image_path), width=width*factor, height=height*factor), Spacer(1, 6)]
                    else:
                        story.append(Paragraph(plain(piece.strip()), cue))
            story.append(Paragraph('讲述', meta))
            for paragraph in page['speech'].split('\n\n'):
                if paragraph.strip():
                    story.append(Paragraph(plain(paragraph), body))
            cue_paragraph = Paragraph(plain('教师操作：' + page['cue']), cue)
            story.append(KeepTogether([cue_paragraph]) if key == '大学物理B:15' else cue_paragraph)
            if key in {'大学物理B:14','大学物理B:15','大学物理B:18'} and page is lesson['pages'][-1]:
                story[block_start:] = [KeepTogether(story[block_start:])]
        def footer(canvas, doc):
            canvas.saveState()
            canvas.setStrokeColor(colors.HexColor('#ced5db'))
            canvas.line(47, 39, A4[0] - 47, 39)
            canvas.setFont('Song', 9)
            canvas.setFillColor(colors.HexColor('#526271'))
            canvas.drawString(47, 26, label + ' 教师用稿')
            canvas.drawRightString(A4[0] - 47, 26, f'讲稿第{doc.page}页')
            canvas.restoreState()
        doc = SimpleDocTemplate(str(output), pagesize=A4, rightMargin=47, leftMargin=47, topMargin=45, bottomMargin=53, title=label + ' 教师逐字稿', author='大学物理教学', allowSplitting=True)
        doc.build(story, onFirstPage=footer, onLaterPages=footer)
        pdf = PdfReader(output)
        extracted = '\n'.join(page.extract_text() or '' for page in pdf.pages)
        for page in lesson['pages']:
            if f"课件第{page['page']:02d}页" not in extracted:
                raise ValueError(f"Missing slide in transcript {key}:{page['page']}")
        result = dict(course=lesson['course'], lessonNo=lesson['lessonNo'], sourcePages=len(lesson['pages']), pdfPages=len(pdf.pages), durationMinutes=sum(p['minutes'] for p in lesson['pages']), pdf=str(output.resolve()), pdfSha256=sha(output.read_bytes()))
        results.append(result)
        print(json.dumps(result, ensure_ascii=False), flush=True)
    report = stage / ('transcript_manifest_partial.json' if selected else 'transcript_manifest.json')
    report.write_text(json.dumps(dict(version=1, artifacts=results), ensure_ascii=False, indent=2), encoding='utf-8')

if __name__ == '__main__':
    main()
