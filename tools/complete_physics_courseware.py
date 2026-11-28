"""Preservation-first staging and synchronization of the 72 published lessons.

This module never publishes implicitly. Original scientific figures and question /
answer bodies are kept, and all existing public artifacts are snapshotted before
any replacement. New slide authoring is done separately with Artifact Tool.
"""
import argparse
import hashlib
import html
import io
import json
import re
import shutil
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf._cmap import get_encoding
from pypdf.generic import ByteStringObject, ContentStream, DecodedStreamObject, TextStringObject
from pypdf.generic import ArrayObject, DictionaryObject, FloatObject, NameObject, TextStringObject
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT = Path.cwd()
WORK = ROOT / 'tmp/physics_complete_20261018'
PUBLIC = Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
PLAN = ROOT / 'tmp/physics_comfy_20261018/all_courses_video_plan.json'
CORE = ['lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf']


def digest(data):
    return hashlib.sha256(data).hexdigest()


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def save(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def source_lessons():
    return load(PLAN)['lessons']


def snapshot():
    report = WORK / 'original_snapshot.json'
    if report.exists():
        data = load(report)
        for lesson in data['lessons']:
            for rec in lesson['files']:
                if digest(Path(rec['backup']).read_bytes()) != rec['sha256']:
                    raise ValueError('Snapshot was changed')
        print(json.dumps({'snapshot': 'reused', 'lessons': len(data['lessons'])}))
        return
    lessons = []
    for entry in source_lessons():
        source = Path(entry['lesson_md_path']).parent
        relative = source.relative_to(PUBLIC)
        backup = WORK / 'original' / relative
        stage = WORK / 'stage' / relative
        backup.mkdir(parents=True, exist_ok=True)
        stage.mkdir(parents=True, exist_ok=True)
        files = []
        for name in CORE:
            original = source / name
            content = original.read_bytes()
            shutil.copy2(original, backup / name)
            shutil.copy2(original, stage / name)
            files.append({'name': name, 'sha256': digest(content), 'bytes': len(content),
                          'original': str(original), 'backup': str(backup / name)})
        shutil.copytree(source / 'assets', stage / 'assets', dirs_exist_ok=True)
        md = (source / 'lesson.md').read_text(encoding='utf-8')
        count = len(re.findall(r'<!-- slide: \d+;', md))
        if count != len(PdfReader(source / 'lesson.pdf').pages):
            raise ValueError(f'Original PDF/MD count mismatch {relative}')
        lessons.append({'course': entry['course'], 'lessonNo': entry['lesson_no'],
                        'title': entry['lesson_title'], 'directory': relative.as_posix(),
                        'oldSlideCount': count, 'files': files,
                        'oldAssets': {p.name: digest(p.read_bytes()) for p in (source / 'assets').iterdir() if p.is_file()}})
    if len(lessons) != 72:
        raise ValueError('Not 72 lessons')
    save(report, {'schema': 1, 'publicRoot': str(PUBLIC), 'lessons': lessons})
    print(json.dumps({'snapshotted': len(lessons), 'slides': sum(x['oldSlideCount'] for x in lessons)}))


def normalize(text):
    text = re.sub(r'<!--[\s\S]*?-->', '', text).strip()
    return text


def parse_transcript(text):
    sections = list(re.finditer(r'^## 课件第(\d+)页 ([^\n]+)\n([\s\S]*?)(?=^## 课件第|\Z)', text, re.M))
    pages = []
    for i, match in enumerate(sections):
        if int(match[1]) != i + 1:
            raise ValueError('Transcript order')
        body = match[3]
        timing = re.search(r'(\d\d:\d\d)-(\d\d:\d\d) / ([\d.]+)分钟', body)
        blocks = dict((m[1], normalize(m[2])) for m in re.finditer(r'^### ([^\n]+)\n([\s\S]*?)(?=^### |\Z)', body, re.M))
        role = re.search(r'<!-- page-role: (.*?) -->', body)[1]
        if not timing or not blocks.get('讲述') or not blocks.get('教师操作'):
            raise ValueError('Incomplete original transcript')
        pages.append({'oldPage': i + 1, 'title': match[2], 'role': role,
                      'minutes': float(timing[3]), 'speech': blocks['讲述'],
                      'cue': blocks['教师操作'], 'question': blocks.get('课件题目', '')})
    if abs(sum(x['minutes'] for x in pages) - 90) > 1e-6:
        raise ValueError('Original timing not 90 minutes')
    return text[:sections[0].start()], pages


def clock(value):
    seconds = round(value * 60)
    return f'{seconds//60:02d}:{seconds%60:02d}'


def readable(text):
    text = re.sub(r'[\u2010-\u2015]', '-', text)
    text = re.sub(r'<sub>(.*?)</sub>', lambda m: '_' + m[1], text, flags=re.S)
    text = re.sub(r'<sup>(.*?)</sup>', lambda m: '^(' + m[1] + ')', text, flags=re.S)
    return html.unescape(text).strip()


def prepare(selected=None):
    snapshot()
    data = load(WORK / 'original_snapshot.json')
    content = {(x['course'], x.get('lesson_no', x.get('lessonNo'))): x for x in load(WORK / 'media_lesson_content.json')['lessons']}
    topics = load(WORK / 'media_topics.json')
    topic_list = topics.get('topics', topics)
    if isinstance(topic_list, list):
        topic_list = {x['topic_id']: x for x in topic_list}
    manifest = []
    prior={(x['course'],x['lessonNo']):x for x in load(WORK/'completion_inputs.json')['lessons']} if selected else {}
    for original in data['lessons']:
        key = original['course'], original['lessonNo']
        if selected and f'{key[0]}:{key[1]}' not in selected:
            manifest.append(prior[key])
            continue
        c = content[key]
        relative = Path(original['directory'])
        folder = WORK / 'stage' / relative
        source = WORK / 'original' / relative
        prefix, pages = parse_transcript((source / '逐字稿.md').read_text(encoding='utf-8'))
        before = c['insert_before_original_page']
        donor = c['donor_original_page']
        if not (1 <= before <= len(pages)) or pages[donor-1]['minutes'] <= 1:
            raise ValueError(f'Invalid insertion/donor {key}')
        pages[donor-1]['minutes'] -= 1
        pages[donor-1]['cue'] += '\n' + c.get('donor_cue_append', '本页原讲解时间压缩1分钟，将这1分钟用于配套媒体观察页；保留本页的核心定义、条件和结论。')
        new_page = {'oldPage': None, 'title': c['title'], 'role': '媒体观察', 'minutes': 1,
                    'speech': c['speech'], 'cue': c['cue'] + '\n模型边界：' + c['boundary'], 'question': ''}
        pages.insert(before-1, new_page)
        elapsed = 0
        for i, p in enumerate(pages):
            p['page'] = i + 1
            p['time'] = f'{clock(elapsed)}-{clock(elapsed+p["minutes"])}'
            p['minutes'] = int(p['minutes']) if float(p['minutes']).is_integer() else p['minutes']
            p['noteText'] = '\n'.join([f'课件第{i+1:02d}页 {readable(p["title"])}',
                f'时间：{p["time"]} / {p["minutes"]}分钟', f'页面类型：{p["role"]}', '',
                *(['课件题目', readable(p['question']), ''] if p['question'] else []),
                '讲述', readable(p['speech']), '', '教师操作（不朗读）', readable(p['cue'])])
            elapsed += p['minutes']
        if elapsed != 90:
            raise ValueError('New duration')
        md = (source / 'lesson.md').read_text(encoding='utf-8')
        md = md.replace('90分钟 · 24页课堂版', f'90分钟 · {len(pages)}页课堂版')
        starts = list(re.finditer(r'<!-- slide: (\d+); type: ([^>]+) -->', md))
        front = md[:starts[0].start()]
        front = re.sub(r'slide_count: \d+', f'slide_count: {len(pages)}', front)
        # New visual is stored separately; do not rename or rewrite existing assets.
        if re.search(r'^visual_count: \d+', front, re.M):
            front = re.sub(r'^(visual_count: )(\d+)', lambda m: m[1] + str(int(m[2])+1), front, flags=re.M)
        old_blocks = [md[m.start():(starts[i+1].start() if i+1 < len(starts) else len(md))].strip() for i,m in enumerate(starts)]
        old_blocks = [re.sub(r'\s*---\s*$', '', b).strip() for b in old_blocks]
        rendered = []
        for p in pages:
            if p['oldPage']:
                block = old_blocks[p['oldPage']-1]
                block = re.sub(r'<!-- slide: \d+;', f'<!-- slide: {p["page"]};', block, count=1)
                block = re.sub(r'<!-- speaker: [\s\S]*? -->', '', block).strip()
                block += '\n\n<!-- speaker: ' + p['speech'].replace('-->', '') + ' -->'
            else:
                block = '\n\n'.join([f'<!-- slide: {p["page"]}; type: media -->\n<!-- page-role: 媒体观察 -->\n<!-- speaker: {p["speech"]} -->',
                    '## ' + p['title'],
                    '\n\n'.join('- ' + task for task in c['observation_tasks']),
                    '![物理图景：媒体观察关键帧](assets/media-observation.png)',
                    '[播放配套短片（PPT已内嵌；PDF点击此处）](assets/media-observation.mp4)',
                    '*' + c['boundary'] + '*'])
            rendered.append(block)
        (folder / 'lesson.md').write_text(front + '\n\n---\n\n'.join(rendered) + '\n', encoding='utf-8')
        transcript = [prefix.strip(), '']
        for p in pages:
            transcript.extend([f'## 课件第{p["page"]:02d}页 {p["title"]}', '',
                f'{p["time"]} / {p["minutes"]}分钟' + (f' / {p["role"]}' if p['role'] != '讲解' else ''), '',
                f'<!-- page-role: {p["role"]} -->', '',
                *(['### 课件题目', '', p['question'], ''] if p['question'] else []),
                '### 讲述', '', p['speech'], '', '### 教师操作', '', p['cue'], ''])
        transcript[0] = re.sub(r'\n<!-- source-sha256: [a-f0-9]+ -->', '', transcript[0])
        (folder / '逐字稿.md').write_text('\n'.join(transcript), encoding='utf-8')
        manifest.append({**original, 'folder': relative.name, 'title': original['title'],
            'chapter': re.search(r'^chapter: (.+)$', front, re.M)[1].strip('"'),
            'media': c, 'newSlideCount': len(pages), 'insertBefore': before,
            'mediaPage': before, 'pages': pages,
            'stageDirectory': str(folder), 'sourceDirectory': str(source),
            'publicDirectory': str(PUBLIC / relative)})
    save(WORK / 'completion_inputs.json', {'version': 1, 'lessons': manifest, 'sourcePageCount': sum(x['newSlideCount'] for x in manifest)})
    print(json.dumps({'prepared': len(manifest), 'slides': sum(x['newSlideCount'] for x in manifest)}))


def pdf(selected=None):
    pdfmetrics.registerFont(TTFont('CourseYaHei', 'C:/Windows/Fonts/msyh.ttc', subfontIndex=0))
    report_path = WORK / 'pdf_merge_receipt.json'
    records = load(report_path)['lessons'] if selected and report_path.exists() else []
    for lesson in load(WORK / 'completion_inputs.json')['lessons']:
        if selected and f'{lesson["course"]}:{lesson["lessonNo"]}' not in selected:
            continue
        folder = Path(lesson['stageDirectory'])
        original = PdfReader(Path(lesson['sourceDirectory']) / 'lesson.pdf')
        media_file = folder / 'media-page.pdf'
        # Runtime-native PDF export is unavailable (#standard-fonts/Helvetica).
        # The newly authored slide alone is embedded at 2560x1440 resolution;
        # all original PDF pages remain original vector/text content.
        preview = folder / 'media-page.png'
        canvas = Canvas(str(media_file), pagesize=(960, 540))
        canvas.drawImage(str(preview), 0, 0, width=960, height=540)
        canvas.save()
        media_pdf = PdfReader(folder / 'media-page.pdf')
        if len(media_pdf.pages) != 1:
            raise ValueError('Media PDF not one slide')
        writer = PdfWriter()
        for p in lesson['pages']:
            if p['oldPage']:
                page = original.pages[p['oldPage']-1]
                if p['oldPage'] == 1 and lesson['course'] == '大学物理2':
                    repair_cover_count(page, original, lesson['newSlideCount'])
                overlay = io.BytesIO()
                canvas = Canvas(overlay, pagesize=(960, 540))
                # Only the far-right old page counter is hidden, all physics
                # content above it remains the original PDF streams.
                canvas.setFillColorRGB(7/255, 23/255, 42/255)
                canvas.rect(870, 4, 41, 23, stroke=0, fill=1)
                canvas.setFillColorRGB(1, .79, .31)
                canvas.setFont('CourseYaHei', 9.6)
                canvas.drawRightString(903, 15.7, f'{p["page"]}/{lesson["newSlideCount"]}')
                canvas.save()
                page.merge_page(PdfReader(overlay).pages[0])
                writer.add_page(page)
            else:
                writer.add_page(media_pdf.pages[0])
                # PDF is static. A relative URI opens the self-contained local
                # media file; no dependency on the remote ComfyUI server.
                writer.add_annotation(len(writer.pages)-1, DictionaryObject({
                    NameObject('/Type'): NameObject('/Annot'), NameObject('/Subtype'): NameObject('/Link'),
                    NameObject('/Rect'): ArrayObject([FloatObject(x) for x in (50, 65, 630, 430)]),
                    NameObject('/Border'): ArrayObject([FloatObject(0)]*3),
                    NameObject('/A'): DictionaryObject({NameObject('/S'): NameObject('/URI'), NameObject('/URI'): TextStringObject('assets/media-observation.mp4')})}))
        writer.add_metadata({'/Title': f'{lesson["course"]} 第{lesson["lessonNo"]:02d}次课 {lesson["title"]}', '/Author': '大学物理教学'})
        target = folder / 'lesson.pdf'
        with target.open('wb') as stream:
            writer.write(stream)
        if len(PdfReader(target).pages) != lesson['newSlideCount']:
            raise ValueError('PDF slide count')
        records = [r for r in records if (r['course'],r['lessonNo']) != (lesson['course'],lesson['lessonNo'])]
        records.append({'course': lesson['course'], 'lessonNo': lesson['lessonNo'], 'pages': lesson['newSlideCount'], 'sha256': digest(target.read_bytes())})
    save(WORK / 'pdf_merge_receipt.json', {'lessons': records})
    print(json.dumps({'pdfs': len(records), 'pages': sum(x['pages'] for x in records)}))


def repair_cover_count(page, reader, count):
    """Replace just two original PDF CID glyphs; retain font/position/vector art."""
    maps = {name: get_encoding(font.get_object()) for name,font in page['/Resources']['/Font'].items()}
    stream = ContentStream(page.get_contents(), reader)
    active_font = None
    events = []
    old_text, new_text = '90分钟 · 24页课堂版', f'90分钟 · {count}页课堂版'
    for operands, operator in stream.operations:
        if operator == b'Tf':
            active_font = operands[0]
        if operator != b'Tj' or active_font not in maps:
            continue
        item = operands[0]
        raw = bytes(item) if isinstance(item, ByteStringObject) else item.original_bytes
        encoding, cmap = maps[active_font]
        if not isinstance(encoding, str):
            continue
        coded = raw.decode(encoding)
        actual = ''.join(cmap.get(char, char) for char in coded)
        events.append({'operands':operands,'coded':coded,'actual':actual,'encoding':encoding,'cmap':cmap})
    joined = ''.join(event['actual'] for event in events)
    if joined.count(old_text) != 1:
        raise ValueError(f'Expected one obsolete cover count, found {joined.count(old_text)}')
    start = joined.index(old_text)
    edits = {start+i:new for i,(old,new) in enumerate(zip(old_text,new_text)) if old!=new}
    offset = 0
    for event in events:
        local_edits = {index-offset:char for index,char in edits.items() if offset<=index<offset+len(event['actual'])}
        if local_edits:
            if len(event['coded']) != len(event['actual']):
                raise ValueError('Cover needs one CID per Unicode character')
            reverse = {value:key for key,value in event['cmap'].items() if isinstance(key,str) and len(key)==1}
            replacement = list(event['coded'])
            for index,char in local_edits.items():
                if char not in reverse:
                    raise ValueError(f'Missing original cover glyph {char!r}')
                replacement[index] = reverse[char]
            event['operands'][0] = ByteStringObject(''.join(replacement).encode(event['encoding']))
        offset += len(event['actual'])
    # In-place operand edits do not invalidate ContentStream's serialized cache.
    # Reassign operations before attaching the new stream to the reader page.
    stream.operations = stream.operations
    serialized = DecodedStreamObject()
    serialized.set_data(stream.get_data())
    page[NameObject('/Contents')] = serialized
    if new_text not in page.extract_text():
        raise ValueError('Cover count repair did not extract correctly: ' + repr(page.extract_text()))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('phase', choices=['snapshot', 'prepare', 'pdf'])
    parser.add_argument('--only')
    args = parser.parse_args()
    if args.phase == 'pdf':
        pdf(set(args.only.split(',')) if args.only else None)
    elif args.phase == 'prepare':
        prepare(set(args.only.split(',')) if args.only else None)
    else:
        snapshot()


if __name__ == '__main__':
    main()
