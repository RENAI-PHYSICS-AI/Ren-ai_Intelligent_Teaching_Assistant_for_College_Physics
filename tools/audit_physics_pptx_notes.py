"""Independently check exported PPTX notes against published transcript inputs.

Uses ZIP and namespace-aware XML only, never imports the slide generation API.
The presentation relationship list, not ZIP filenames, determines slide order.
"""
import argparse
import hashlib
import json
import posixpath
import re
from pathlib import Path
from zipfile import BadZipFile, ZipFile
from xml.etree import ElementTree as ET

P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PKG = 'http://schemas.openxmlformats.org/package/2006/relationships'
CT = 'http://schemas.openxmlformats.org/package/2006/content-types'
NS = {'p': P, 'a': A, 'r': R}
TYPES = {kind: R + '/' + kind for kind in ('slide', 'notesSlide', 'notesMaster')}


def sha(value):
    return hashlib.sha256(value.encode('utf-8') if isinstance(value, str) else value).hexdigest()


def canonical(text):
    # Only representation-level line endings/boundary newlines may change.
    return text.replace('\r\n', '\n').replace('\r', '\n').strip('\n')


def relationship_path(part):
    folder, name = posixpath.split(part)
    return posixpath.join(folder, '_rels', name + '.rels')


def read_xml(archive, part):
    data = archive.read(part)
    if b'<!DOCTYPE' in data or b'<!ENTITY' in data:
        raise ValueError(f'Unexpected XML declaration in {part}')
    return ET.fromstring(data)


def relationships(archive, source):
    root = read_xml(archive, relationship_path(source))
    result = {}
    for rel in root.findall(f'{{{PKG}}}Relationship'):
        rid = rel.get('Id')
        if rid in result:
            raise ValueError(f'Duplicate relationship Id in {source}')
        result[rid] = dict(rel.attrib)
    return result


def target(source, rel, names):
    if rel.get('TargetMode') == 'External':
        raise ValueError(f'External required relationship from {source}')
    link = rel['Target']
    resolved = posixpath.normpath(link.lstrip('/') if link.startswith('/')
                                 else posixpath.join(posixpath.dirname(source), link))
    if resolved.startswith('../') or resolved not in names:
        raise ValueError(f'Missing/invalid relationship {source} -> {link}')
    return resolved


def body_text(notes):
    bodies = []
    for shape in notes.findall('./p:cSld/p:spTree/p:sp', NS):
        placeholder = shape.find('./p:nvSpPr/p:nvPr/p:ph', NS)
        if placeholder is not None and placeholder.get('type') == 'body':
            bodies.append(shape)
    if len(bodies) != 1:
        raise ValueError(f'Expected one notes body placeholder, found {len(bodies)}')
    text_body = bodies[0].find('p:txBody', NS)
    if text_body is None:
        raise ValueError('Notes body placeholder has no p:txBody')
    paragraphs = []
    for paragraph in text_body.findall('a:p', NS):
        runs = []
        for child in paragraph:
            if child.tag == f'{{{A}}}br':
                runs.append('\n')
            elif child.tag in (f'{{{A}}}r', f'{{{A}}}fld'):
                runs.extend(node.text or '' for node in child.findall('a:t', NS))
        paragraphs.append(''.join(runs))
    return canonical('\n'.join(paragraphs))


def audit_lesson(file, lesson):
    result = {'course': lesson['course'], 'lessonNo': lesson['lessonNo'],
              'pptx': str(file.resolve()), 'expectedPages': len(lesson['pages']),
              'checkedPages': 0, 'pages': [], 'warnings': [], 'errors': []}
    if not file.is_file():
        result['errors'].append('PPTX missing')
        return result
    result['pptxSha256'] = sha(file.read_bytes())
    try:
        with ZipFile(file) as archive:
            names = set(archive.namelist())
            if len(names) != len(archive.namelist()):
                raise ValueError('Duplicate ZIP part names')
            if archive.testzip() is not None:
                raise ValueError('ZIP integrity error')
            overrides = {node.get('PartName').lstrip('/'): node.get('ContentType')
                         for node in read_xml(archive, '[Content_Types].xml').findall(f'{{{CT}}}Override')}
            presentation = read_xml(archive, 'ppt/presentation.xml')
            rels = relationships(archive, 'ppt/presentation.xml')
            slide_ids = presentation.findall('./p:sldIdLst/p:sldId', NS)
            if len(slide_ids) != len(lesson['pages']):
                raise ValueError(f'Slide count {len(slide_ids)} != {len(lesson["pages"])}')
            used_notes, used_slides = set(), set()
            for index, (slide_id, expected) in enumerate(zip(slide_ids, lesson['pages']), 1):
                try:
                    if expected['page'] != index:
                        raise ValueError('Expected notes are out of order')
                    slide_rel = rels.get(slide_id.get(f'{{{R}}}id'))
                    if not slide_rel or slide_rel['Type'] != TYPES['slide']:
                        raise ValueError('Presentation slide relationship missing')
                    slide_part = target('ppt/presentation.xml', slide_rel, names)
                    if slide_part in used_slides:
                        raise ValueError('Slide part reused')
                    used_slides.add(slide_part)
                    slide = read_xml(archive, slide_part)
                    if slide.tag != f'{{{P}}}sld':
                        raise ValueError('Invalid slide root')
                    slide_rels = relationships(archive, slide_part)
                    note_links = [rel for rel in slide_rels.values() if rel['Type'] == TYPES['notesSlide']]
                    if len(note_links) != 1:
                        raise ValueError(f'Expected one notesSlide relationship, found {len(note_links)}')
                    note_part = target(slide_part, note_links[0], names)
                    if note_part in used_notes:
                        raise ValueError('Notes part reused across slides')
                    used_notes.add(note_part)
                    if overrides.get(note_part) != 'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml':
                        raise ValueError('Missing/wrong notesSlide content type')
                    note = read_xml(archive, note_part)
                    if note.tag != f'{{{P}}}notes':
                        raise ValueError('Invalid notes root')
                    note_rels = relationships(archive, note_part)
                    back_links = [rel for rel in note_rels.values() if rel['Type'] == TYPES['slide']]
                    if len(back_links) != 1 or target(note_part, back_links[0], names) != slide_part:
                        raise ValueError('Notes-to-slide back relationship mismatch')
                    master_links = [rel for rel in note_rels.values() if rel['Type'] == TYPES['notesMaster']]
                    if len(master_links) > 1:
                        raise ValueError('Multiple notesMaster relationships')
                    if master_links:
                        master_part = target(note_part, master_links[0], names)
                        if read_xml(archive, master_part).tag != f'{{{P}}}notesMaster':
                            raise ValueError('Invalid notesMaster root')
                    elif 'No notesMaster relationship' not in result['warnings']:
                        result['warnings'].append('No notesMaster relationship')
                    actual = body_text(note)
                    if not actual.strip():
                        raise ValueError('Blank speaker notes')
                    if '\ufffd' in actual or re.search(r'<!--[\s\S]*?-->|</?(?:sub|sup)\b|^#{1,6}\s', actual, re.M):
                        raise ValueError('Literal markup or replacement character in notes')
                    if sha(actual) != expected['notesSha256'] or actual != canonical(expected['noteText']):
                        wanted = canonical(expected['noteText'])
                        first = next((i for i, (a, b) in enumerate(zip(actual, wanted)) if a != b), min(len(actual), len(wanted)))
                        raise ValueError(f'Notes text/hash mismatch at character {first}; lengths {len(actual)}/{len(wanted)}')
                    if not actual.startswith(f'课件第{index:02d}页 {expected["title"]}\n'):
                        raise ValueError('Notes page/title identity mismatch')
                    if f'页面类型：{expected["role"]}\n' not in actual:
                        raise ValueError('Question/answer role mismatch')
                    paired = expected.get('pairedQuestionPage')
                    if expected['role'] == '题目与参考答案':
                        if not paired or paired >= index or lesson['pages'][paired - 1]['role'] != '题目':
                            raise ValueError('Answer lacks earlier question page')
                        if lesson['pages'][paired - 1]['questionSha256'] != expected['questionSha256']:
                            raise ValueError('Answer/question text cross contamination')
                    elif paired is not None:
                        raise ValueError('Non-answer carries question pairing')
                    result['pages'].append({'page': index, 'role': expected['role'],
                                            'slidePart': slide_part, 'notesPart': note_part,
                                            'notesSha256': sha(actual), 'pairedQuestionPage': paired})
                    result['checkedPages'] += 1
                except (ValueError, KeyError, ET.ParseError) as exc:
                    result['errors'].append(f'Page {index}: {exc}')
            note_parts = {name for name in names if re.fullmatch(r'ppt/notesSlides/notesSlide\d+\.xml', name)}
            if note_parts != used_notes:
                result['errors'].append('Missing or orphan notesSlide parts')
    except (ValueError, KeyError, ET.ParseError, BadZipFile, OSError) as exc:
        result['errors'].append(str(exc))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inputs', default='tmp/physics_pptx_20261003/notes_inputs.json')
    parser.add_argument('--pptx-root', required=True)
    parser.add_argument('--pptx-name', help='Override the expected filename in each course/lesson folder')
    parser.add_argument('--report', default='tmp/physics_pptx_20261003/notes_audit.json')
    args = parser.parse_args()
    inputs = json.loads(Path(args.inputs).read_text(encoding='utf8'))
    if len(inputs['lessons']) != 32 or sum(len(lesson['pages']) for lesson in inputs['lessons']) != 935:
        raise ValueError('Expected 32 lessons and 935 notes')
    expected_keys = {(course, lesson) for course in ('大学物理1', '大学物理2') for lesson in range(1, 17)}
    if {(lesson['course'], lesson['lessonNo']) for lesson in inputs['lessons']} != expected_keys:
        raise ValueError('Lesson identity coverage')
    for lesson in inputs['lessons']:
        for page in lesson['pages']:
            if sha(page['noteText']) != page['notesSha256']:
                raise ValueError('Expected notes payload changed')
        if sha(Path(lesson['sourceMarkdown']).read_bytes()) != lesson['sourceMarkdownSha256']:
            raise ValueError('Published transcript changed after notes preparation')
        if sha(Path(lesson['sourceLessonMarkdown']).read_bytes()) != lesson['sourceLessonMarkdownSha256']:
            raise ValueError('Source slides changed after notes preparation')
    artifacts = []
    for lesson in inputs['lessons']:
        relative = Path(lesson['course']) / lesson['folder'] / args.pptx_name if args.pptx_name else Path(lesson['pptxRelative'])
        artifacts.append(audit_lesson(Path(args.pptx_root) / relative, lesson))
    errors = [{'course': item['course'], 'lessonNo': item['lessonNo'], 'error': error}
              for item in artifacts for error in item['errors']]
    output = {'version': 1, 'inputsSha256': sha(Path(args.inputs).read_bytes()),
              'expectedLessons': 32, 'expectedPages': 935,
              'checkedPages': sum(item['checkedPages'] for item in artifacts),
              'artifacts': artifacts, 'errors': errors}
    report = Path(args.report)
    report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print(json.dumps({'lessons': len(artifacts), 'checkedPages': output['checkedPages'],
                      'errors': len(errors), 'report': str(report.resolve())}, ensure_ascii=False))
    if errors or output['checkedPages'] != 935:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
