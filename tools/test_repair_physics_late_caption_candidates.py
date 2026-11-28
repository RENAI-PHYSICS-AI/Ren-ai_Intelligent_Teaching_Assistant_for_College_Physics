"""Pure in-memory tests only. No preflight/main/renderer/author/production IO.

The sole preflight test patches the backup binding to None and asserts its
first guard rejects it, replacing every IO helper with a forbidden sentinel.
"""
from __future__ import annotations
import argparse
import copy
import io
import importlib.util
import json
import sys
import types
from pathlib import Path
from unittest.mock import patch

sys.dont_write_bytecode = True
FILE = Path(__file__).with_name('repair_physics_late_caption_candidates.py')
spec = importlib.util.spec_from_file_location('late_caption_candidate_under_test', FILE)
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
from lxml import etree as E
from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject, NumberObject
from pypdf import PdfReader, PdfWriter

checks = []
def passed(name, fn):
    fn(); checks.append({'name': name, 'passed': True})
def rejected(name, fn):
    try: fn()
    except (ValueError, KeyError, TypeError, IndexError):
        checks.append({'name': name, 'passed': True}); return
    raise AssertionError('Accepted forbidden fixture: ' + name)
def equal(a, b):
    if a != b: raise AssertionError((a, b))
def forbidden(*args, **kwargs): raise AssertionError('Production IO helper called')

def receipt_fixture():
    lessons = []
    for no, scope in m.SCOPE.items():
        source = m.SOURCE_PARENT / scope['name']; materials = []
        for relative in list(m.CORES) + ['assets/example.svg']:
            materials.append({'relative': relative, 'path': str(source / relative),
                'sha256': scope['pdf'] if relative == 'lesson.pdf' else '1' * 64,
                'bytes': 10, 'backup': str(m.MATERIAL / f'backups/A{no:02d}/materials' / relative),
                'staging': str(m.MATERIAL / f'staging/A{no:02d}/materials' / relative)})
        public = []
        if no != 2:
            for relative in ['video.mp4', 'audio.wav', 'captions.srt', 'script.md', 'chapters.md']:
                public.append({'relative': relative, 'path': str(source / '教学视频' / relative), 'sha256': '2' * 64, 'bytes': 20,
                    'backup': str(m.MATERIAL / f'backups/A{no:02d}/public-deliverables' / relative),
                    'staging': str(m.MATERIAL / f'staging/A{no:02d}/public-deliverables' / relative)})
        lessons.append({'courseId': 'dawua', 'lessonNo': no, 'sourceDirectory': str(source), 'currentPdfSha256': scope['pdf'],
            'materials': materials, 'publicDeliverables': public,
            'publicationReceipt': {'path': str(m.WORK / f'old/A{no:02d}/receipt.json'), 'sha256': '3' * 64} if no != 2 else None})
    return {'schemaVersion': 1, 'kind': 'a01_a02_a04_complete_diagrams_current_dual_backup', 'lessons': lessons,
            'materialRoot': str(m.MATERIAL), 'canonicalFilesChanged': False,
            'reviewApprovalsCreated': False, 'workerOrTtsStarted': False,
            'stageTool': {'path': str(m.REPO / 'tools/stage_physics_complete_diagrams_materials.mjs'),
                          'sha256': m.PINS['tools/stage_physics_complete_diagrams_materials.mjs']},
            'protectedFiles': [{'path': str(m.WORK / 'old/plan.json'), 'sha256': '4' * 64, 'bytes': 30}] +
              [{'path': str(m.WORK / f'old/A{no:02d}/receipt.json'), 'sha256': '3' * 64, 'bytes': 30} for no in (1, 4)]}

def mutate_receipt(fn):
    value = receipt_fixture(); fn(value); return m.validate_receipt(value)

passed('receipt-exact-three-lesson-pure-shape', lambda: equal([r['lessonNo'] for r in m.validate_receipt(receipt_fixture())], [1, 2, 4]))
for field, value in [('schemaVersion', 2), ('kind', 'old_a02_backup')]:
    rejected('receipt-' + field, lambda field=field, value=value: mutate_receipt(lambda r: r.update({field: value})))
for name, fn in [
 ('missing-course', lambda r: r['lessons'].pop()),
 ('extra-course', lambda r: r['lessons'].append(copy.deepcopy(r['lessons'][0]))),
 ('reordered-courses', lambda r: r['lessons'].reverse()),
 ('wrong-course-id', lambda r: r['lessons'][0].update(courseId='dawub')),
 ('wrong-lesson', lambda r: r['lessons'][0].update(lessonNo=3)),
 ('wrong-source-root', lambda r: r['lessons'][0].update(sourceDirectory='D:/another')),
 ('stale-current-pdf', lambda r: r['lessons'][1].update(currentPdfSha256='0' * 64)),
 ('stale-pdf-in-closure', lambda r: r['lessons'][1]['materials'][1].update(sha256='0' * 64)),
 ('missing-core', lambda r: r['lessons'][0]['materials'].pop(0)),
 ('outside-assets', lambda r: r['lessons'][0]['materials'][-1].update(relative='voice.wav')),
 ('duplicate-case', lambda r: r['lessons'][0]['materials'].append({**r['lessons'][0]['materials'][0], 'relative': 'LESSON.md'})),
 ('wrong-backup', lambda r: r['lessons'][0]['materials'][0].update(backup='D:/elsewhere/lesson.md')),
 ('wrong-staging', lambda r: r['lessons'][0]['materials'][0].update(staging=r['lessons'][0]['materials'][0]['backup'])),
 ('wrong-source-file', lambda r: r['lessons'][0]['materials'][0].update(path=r['lessons'][1]['materials'][0]['path'])),
 ('bad-sha', lambda r: r['lessons'][0]['materials'][0].update(sha256='not-a-sha')),
 ('bool-size', lambda r: r['lessons'][0]['materials'][0].update(bytes=True)),
 ('empty-file-size', lambda r: r['lessons'][0]['materials'][0].update(bytes=0)),
 ('public-a02-forbidden', lambda r: r['lessons'][1]['publicDeliverables'].append(r['lessons'][0]['publicDeliverables'][0])),
 ('missing-a01-public', lambda r: r['lessons'][0]['publicDeliverables'].pop()),
 ('nested-public-name', lambda r: r['lessons'][0]['publicDeliverables'][0].update(relative='sub/video.mp4')),
 ('wrong-public-source', lambda r: r['lessons'][0]['publicDeliverables'][0].update(path='D:/other.mp4')),
 ('missing-public-receipt', lambda r: r['lessons'][0].pop('publicationReceipt')),
 ('empty-protected-ledger', lambda r: r.update(protectedFiles=[])),
 ('bool-schema', lambda r: r.update(schemaVersion=True)),
 ('bool-lesson', lambda r: r['lessons'][0].update(lessonNo=True)),
 ('A02-invented-receipt', lambda r: r['lessons'][1].update(publicationReceipt={'path': 'fake', 'sha256': '3' * 64})),
 ('unprotected-public-receipt', lambda r: r['protectedFiles'].pop()),
 ('protected-invalid-sha', lambda r: r['protectedFiles'][0].update(sha256='bad')),
 ('protected-relative-path', lambda r: r['protectedFiles'][0].update(path='relative/plan.json')),
 ('protected-bool-size', lambda r: r['protectedFiles'][0].update(bytes=True)),
 ('protected-duplicate', lambda r: r['protectedFiles'].append(copy.deepcopy(r['protectedFiles'][0]))),
 ('wrong-material-root', lambda r: r.update(materialRoot=str(m.WORK / 'elsewhere'))),
 ('stage-claimed-source-change', lambda r: r.update(canonicalFilesChanged=True)),
 ('stage-claimed-approval', lambda r: r.update(reviewApprovalsCreated=True)),
 ('stage-claimed-worker', lambda r: r.update(workerOrTtsStarted=True)),
 ('wrong-stage-tool', lambda r: r['stageTool'].update(sha256='0' * 64)),
]: rejected('receipt-' + name, lambda fn=fn: mutate_receipt(fn))
def windows_stage_relative():
    r = receipt_fixture()
    for lesson in r['lessons']:
        lesson['materials'][-1]['relative'] = 'assets\\example.svg'
    equal(len(m.validate_receipt(r)), 3)
passed('actual-stage-windows-relative-field-normalized-narrowly', windows_stage_relative)

for value in ['', '/absolute', '../up', 'assets/../up', 'assets//a', 'assets/./a', 'D:/a', 'a\\b', 'a?b', 'a#b', 'a%b', 'a\x00b']:
    rejected('unsafe-relative-' + repr(value), lambda value=value: m.safe_relative(value))
passed('safe-chinese-relative', lambda: equal(m.safe_relative('assets/物理图.svg'), 'assets/物理图.svg'))
for value in [None, '', '0' * 63, 'G' * 64, True]:
    passed('invalid-digest-' + repr(value), lambda value=value: equal(m.digest_valid(value), False))
passed('valid-sha', lambda: equal(m.digest_valid('a' * 64), True))

# Pure path-access classification: no physical index/file is opened.
def simulated_read(path):
    raw = b'memory-only'
    with patch.object(m, 'exact_directory', lambda *a: None), patch.object(m, 'independent', lambda *a: types.SimpleNamespace(st_size=len(raw))), \
         patch.object(Path, 'read_bytes', lambda *a: raw):
        return m.read_exact(path, m.sha(raw), {})
for path in m.PUBLIC_INDEX_FILES:
    passed('exact-index-read-exception-' + str(path.relative_to(m.PUBLIC)), lambda path=path: equal(simulated_read(path), b'memory-only'))
for path in [m.PUBLIC / 'arbitrary.md', m.PUBLIC / '大学物理A和B/大学物理B/not-index.md',
             m.PUBLIC / '大学物理1和2/大学物理2/lesson.pdf', m.PUBLIC / '大学物理A和B/大学物理B/教学视频_课次索引.md.bak']:
    rejected('no-broad-public-read-' + str(path.relative_to(m.PUBLIC)), lambda path=path: simulated_read(path))

def guard_before_io():
    with patch.object(m, 'ACTUAL_BACKUP_RECEIPT_SHA256', None), patch.object(m, 'helpers', forbidden), patch.object(m, 'exact_directory', forbidden), patch.object(m, 'read_exact', forbidden):
        rejected('unfrozen-backup-preflight-fails-before-IO', m.preflight)
guard_before_io()
for pre, auth, expected in [(False, False, 'preflight'), (True, False, 'preflight'), (False, True, 'author')]:
    passed(f'invocation-{pre}-{auth}', lambda pre=pre, auth=auth, expected=expected:
           equal(m.validate_invocation(argparse.Namespace(attempt=m.ATTEMPT, preflight_only=pre, authoring_authorized=auth)), expected))
rejected('conflicting-cli-modes', lambda: m.validate_invocation(argparse.Namespace(attempt=m.ATTEMPT, preflight_only=True, authoring_authorized=True)))
rejected('arbitrary-attempt', lambda: m.validate_invocation(argparse.Namespace(attempt='retry-overwrite', preflight_only=False, authoring_authorized=True)))

SVG = m.SVG
BASE = f'<svg xmlns="{SVG}" viewBox="0 0 1600 1100"><defs><clipPath id="math"><rect width="12" height="13"/></clipPath></defs><g clip-path="url(#math)"><path d="M0 0L2 3Z" fill="#fff"/></g></svg>'.encode()
def svg_validate(raw): return m.validate_svg_tree(raw, m.sha(raw), '0 0 1600 1100')
passed('exact-existing-internal-math-clip-accepted', lambda: equal(svg_validate(BASE)[1], {'math'}))
for name, old, new in [
 ('external-url', b'url(#math)', b'url(http://example.invalid/x)'),
 ('missing-id', b'url(#math)', b'url(#unknown)'),
 ('wrong-type', b'<clipPath id="math">', b'<g id="math">'),
 ('css-uri', b'fill="#fff"', b'fill="url(#math)"'),
 ('style-attribute', b'fill="#fff"', b'style="fill:white"'),
 ('event', b'fill="#fff"', b'onload="alert(1)"'),
 ('href', b'fill="#fff"', b'href="https://example.invalid"'),
 ('xml-base', b'fill="#fff"', b'xml:base="http://example.invalid"'),
 ('unicode-whitespace-url', b'url(#math)', b'url( #math )'),
]:
    raw = BASE.replace(old, new)
    if name == 'wrong-type': raw = raw.replace(b'</clipPath>', b'</g>')
    rejected('SVG-' + name, lambda raw=raw: svg_validate(raw))
for tag in ['image', 'use', 'text', 'script', 'foreignObject', 'style', 'animate', 'set', 'animateTransform', 'a']:
    raw = BASE.replace(b'<path ', ('<' + tag + ' ').encode()).replace(b'/></g>', ('/></g>').encode())
    rejected('SVG-forbidden-' + tag, lambda raw=raw: svg_validate(raw))
for name, raw in [
 ('DTD', b'<!DOCTYPE svg>' + BASE),
 ('entity', b'<!ENTITY x "a">' + BASE),
 ('duplicate-id', BASE.replace(b'<path ', b'<path id="math" ')),
 ('empty-id', BASE.replace(b'id="math"', b'id=""')),
 ('foreign-namespace', BASE.replace(b'<path ', b'<path xmlns="urn:evil" ')),
 ('wrong-viewbox', BASE.replace(b'0 0 1600 1100', b'0 0 500 480')),
]: rejected('SVG-' + name, lambda raw=raw: svg_validate(raw))
rejected('SVG-wrong-bytes', lambda: m.validate_svg_tree(BASE, '0' * 64, '0 0 1600 1100'))

def q_fixture():
    return {'lessonNo': 2, 'page': 17, 'diagramPictureIndex': 1, 'diagramPictureIndexOneBased': 2,
        'completeOriginalPptxPicture': {'pictureIndex': 1, 'crop': [], 'ancestorGroupTransforms': [],
            'localTransform': {'attributes': {}}, 'frameEMU': [1444657, 3462938, 3551958, 2441972],
            'frame1280px': [v / 9525 for v in [1444657, 3462938, 3551958, 2441972]]},
        'completeOriginalPptxSvg': {'sha256': m.sha(BASE), 'viewBox': '0 0 1600 1100'}}
def overlay_check():
    raw, frame = m.overlay_svg(BASE, q_fixture()); root = E.fromstring(raw)
    placed = root[-1][0]
    equal(placed.get('preserveAspectRatio'), 'xMidYMid meet')
    equal([E.tostring(c, method='c14n') for c in E.fromstring(BASE)], [E.tostring(c, method='c14n') for c in placed])
    equal(frame, q_fixture()['completeOriginalPptxPicture']['frame1280px'])
passed('overlay-complete-original-descendants-and-frame-exact', overlay_check)
for name, fn in [
 ('raster-index', lambda q: q.update(diagramPictureIndex=0)),
 ('onebased-confusion', lambda q: q.update(diagramPictureIndexOneBased=1)),
 ('picture-crop', lambda q: q['completeOriginalPptxPicture'].update(crop=[{'l': 1}])),
 ('group-transform', lambda q: q['completeOriginalPptxPicture'].update(ancestorGroupTransforms=[{}])),
 ('local-rotate', lambda q: q['completeOriginalPptxPicture']['localTransform'].update(attributes={'rot': 1})),
 ('wrong-frame', lambda q: q['completeOriginalPptxPicture']['frameEMU'].__setitem__(0, 0)),
 ('off-page-frame', lambda q: q['completeOriginalPptxPicture'].update(frameEMU=[-9525, 0, 9525, 9525], frame1280px=[-1, 0, 1, 1])),
 ('zero-width', lambda q: q['completeOriginalPptxPicture'].update(frameEMU=[0, 0, 0, 9525], frame1280px=[0, 0, 0, 1])),
]:
    def bad(fn=fn): q = q_fixture(); fn(q); return m.overlay_svg(BASE, q)
    rejected('overlay-' + name, bad)
collision = BASE.replace(b'id="math"', b'id="late-original-frame-a02-p017"').replace(b'#math', b'#late-original-frame-a02-p017')
rejected('overlay-generated-id-collision', lambda: m.overlay_svg(collision, {**q_fixture(), 'completeOriginalPptxSvg': {'sha256': m.sha(collision), 'viewBox': '0 0 1600 1100'}}))

for no, scope in m.SCOPE.items():
    for page in scope['targets']:
        passed(f'fixed-output-a{no}p{page}', lambda no=no, page=page: equal(m.output_name(no, f'p{page:03d}-candidate.png'), m.OUTPUT / f'A{no:02d}' / f'p{page:03d}-candidate.png'))
    for page in scope['carry']:
        passed(f'fixed-carry-a{no}p{page}', lambda no=no, page=page: equal(m.output_name(no, f'p{page:03d}-carry.png').name, f'p{page:03d}-carry.png'))
for no, name in [(3, 'lesson.pdf'), (1, '../lesson.pdf'), (1, 'p001-candidate.png'), (2, 'p013-candidate.png'), (4, 'p019-candidate.png'), (1, 'voice.wav')]:
    rejected('output-rejected-' + repr((no, name)), lambda no=no, name=name: m.output_name(no, name))

for source, target, expected in [('ppt/slides/slide17.xml', '../media/image17.svg', 'ppt/media/image17.svg'),
                                  ('ppt/slides/slide17.xml', '/ppt/media/image17.svg', 'ppt/media/image17.svg')]:
    passed('OPC-internal-' + target, lambda source=source, target=target, expected=expected: equal(m.resolve_part(source, target), expected))
for target in ['../../../outside.svg', 'http://invalid', '//server/a', 'a\\b', 'a?b', 'a#b', '%2e%2e/x', '', 'a//b']:
    rejected('OPC-rejected-' + target, lambda target=target: m.resolve_part('ppt/slides/slide17.xml', target))

def donor_fixture(xs):
    page = DictionaryObject({NameObject('/Resources'): DictionaryObject({NameObject('/XObject'): xs})})
    return types.SimpleNamespace(is_encrypted=False, pages=[page])
base_h = {'proof': types.SimpleNamespace(obj=lambda x: x),
          'original': types.SimpleNamespace(donor_proof=lambda *args: {'passed': True}),
          'vector': types.SimpleNamespace(_verify_form_vector_donor=lambda *args, **kwargs: {'formCount': 0, 'imagesForbidden': True, 'fontsForbidden': True})}
passed('no-XObject-donor-route-only', lambda: equal(m.donor_gate(donor_fixture(DictionaryObject()), None, [1, 2, 3, 4], base_h)['route'], 'strict-no-XObject-original-outlined-SVG'))
for subtype in ['/Form', '/Image']:
    xs = DictionaryObject({NameObject('/HiddenUnused'): DictionaryObject({NameObject('/Subtype'): NameObject(subtype)})})
    rejected('even-unused-' + subtype + '-donor-rejected', lambda xs=xs: m.donor_gate(donor_fixture(xs), None, [1, 2, 3, 4], base_h))
stream_category = DecodedStreamObject()
rejected('donor-resource-category-stream', lambda: m.donor_gate(donor_fixture(stream_category), None, [1, 2, 3, 4], base_h))
for field, value in [('formCount', 1), ('imagesForbidden', False), ('fontsForbidden', False)]:
    h = {**base_h, 'vector': types.SimpleNamespace(_verify_form_vector_donor=lambda *a, field=field, value=value, **k: {**{'formCount': 0, 'imagesForbidden': True, 'fontsForbidden': True}, field: value})}
    rejected('donor-strict-' + field, lambda h=h: m.donor_gate(donor_fixture(DictionaryObject()), None, [1, 2, 3, 4], h))

# Real pypdf operation/glyph/clip helpers, but only synthetic in-memory PDFs.
# No qualification main, preflight, renderer or existing material is opened.
h = m.helpers()
def synthetic_page(group_count):
    writer = PdfWriter(); page = writer.add_blank_page(960, 540)
    ops = [([], b'q'), ([], b'q'), ([], b'Q')]; start = len(ops); groups = []
    for i in range(group_count):
        a = len(ops)
        block = [([], b'q'), ([10 + i, 10, 50, 50], b're'), ([], b'W'), ([], b'n'),
                 ([0, 1, 0], b'rg'), ([12 + i, 12, 5, 5], b're'), ([], b'f'), ([], b'Q')]
        ops += [([NumberObject(x) for x in args], op) for args, op in block]
        groups.append({'start': a, 'end': len(ops) - 1, 'depth': 2, 'parentStart': 0,
                       'operationsSha256': m.op_sha(ops[a:]), 'individuallyBalancedQ': True,
                       'individuallyBalancedText': True, 'noPendingPathAtGroupEnd': True})
    end = len(ops) - 1; ops += [([], b'q'), ([], b'Q'), ([], b'Q')]
    cs = m.ContentStream(None, None); cs.operations = ops
    stream = DecodedStreamObject(); stream.set_data(cs.get_data())
    page[NameObject('/Contents')] = writer._add_object(stream)
    data = io.BytesIO(); writer.write(data); reader = PdfReader(io.BytesIO(data.getvalue())); page = reader.pages[0]
    cs, fonts, glyphs, _ = h['proof'].page_model(page, reader)
    outside = cs.operations[:start] + cs.operations[end + 1:]
    state = {'matrix': [1, 0, 0, 1, 0, 0], 'clipPt': [0, 0, 960, 540], 'openTextObjects': 0,
             'pendingPath': False, 'pendingClip': False}
    q = {'status': 'structurally_eligible_only_not_repair_approval', 'errors': [], 'candidateInclusiveSpan': [start, end],
         'contentDecodedSha256': m.sha(page.get_contents().get_data()), 'allOperationsSha256': m.op_sha(cs.operations),
         'originalAllGlyphRecordsSha256': m.sha(m.json_bytes(glyphs)), 'exactDirectSiblingGroups': groups,
         'preservedOutsideOperationsSha256': m.op_sha(outside), 'retainedNativeGlyphRecordsSha256': m.sha(m.json_bytes([])),
         'spanBoundaryGraphicsStateBefore': state, 'spanBoundaryGraphicsStateAfter': copy.deepcopy(state),
         'oldClipEnvelopes': h['v'].old_clip_envelopes(page, reader, {'candidate': {'groups': groups}})}
    return reader, page, q
for count in (1, 4, 5, 7):
    reader, page, q = synthetic_page(count)
    passed(f'real-memory-remove-exact-{count}-sibling-groups',
           lambda reader=reader, page=page, q=q, count=count: equal(len(m.remove_span(page, reader, q, h)['envelopes']), count))
for name, mutate in [
    ('wrong-original-content', lambda q: q.update(contentDecodedSha256='0' * 64)),
    ('wrong-all-ops', lambda q: q.update(allOperationsSha256='0' * 64)),
    ('wrong-all-native-glyphs', lambda q: q.update(originalAllGlyphRecordsSha256='0' * 64)),
    ('wrong-outside-ops', lambda q: q.update(preservedOutsideOperationsSha256='0' * 64)),
    ('wrong-retained-glyphs', lambda q: q.update(retainedNativeGlyphRecordsSha256='0' * 64)),
    ('wrong-group-sha', lambda q: q['exactDirectSiblingGroups'][0].update(operationsSha256='0' * 64)),
    ('group-gap', lambda q: q['exactDirectSiblingGroups'][1].update(start=q['exactDirectSiblingGroups'][1]['start'] + 1)),
    ('different-parent', lambda q: q['exactDirectSiblingGroups'][1].update(parentStart=1)),
    ('cut-final-group', lambda q: q['candidateInclusiveSpan'].__setitem__(1, q['candidateInclusiveSpan'][1] - 1)),
    ('changed-clip-ctm', lambda q: q['oldClipEnvelopes'][0]['ctm'].__setitem__(4, 1)),
    ('missing-one-clip-envelope', lambda q: q['oldClipEnvelopes'].pop()),
    ('changed-boundary-state', lambda q: q['spanBoundaryGraphicsStateAfter'].update(pendingClip=True)),
    ('qualification-errors', lambda q: q.update(errors=['held'])),
]:
    reader, page, q = synthetic_page(7); mutate(q)
    rejected('real-memory-remove-reject-' + name, lambda reader=reader, page=page, q=q: m.remove_span(page, reader, q, h))

# Use the real saved-file snapshot semantics on a memory-only 31-page fixture.
def snapshot_fixture():
    w = PdfWriter()
    for _ in range(31):
        p = w.add_blank_page(960, 540)
        s = DecodedStreamObject(); s.set_data(b'q\nQ\n'); p[NameObject('/Contents')] = w._add_object(s)
    raw = io.BytesIO(); w.write(raw); r = PdfReader(io.BytesIO(raw.getvalue()))
    return r, m.document_snapshot(r, 31, h)
reader, before = snapshot_fixture()
passed('real-memory-all-original-box-presence-no-invented-CropBox', lambda: equal(all(p['boxes'] == {'/MediaBox': [0, 0, 960, 540]} for p in before['pages']), True))
passed('real-memory-all-nontarget-retention', lambda: equal(m.verify_structure(before, reader, 1, [], h)['allNonTargetIncludingCarryExact'], True))
for page_no in (1, 14, 16, 28, 31):
    r, b = snapshot_fixture(); changed = DecodedStreamObject(); changed.set_data(b'q\n0 g\nQ\n')
    r.pages[page_no - 1][NameObject('/Contents')] = changed
    rejected(f'real-memory-nontarget-or-carry-content-{page_no}', lambda r=r, b=b: m.verify_structure(b, r, 1, [], h))
for key in ('/CropBox', '/TrimBox', '/BleedBox', '/ArtBox'):
    from pypdf.generic import ArrayObject, NumberObject
    r, b = snapshot_fixture(); r.pages[17][NameObject(key)] = ArrayObject([NumberObject(x) for x in (0, 0, 960, 540)])
    rejected('real-memory-new-box-presence-' + key, lambda r=r, b=b: m.verify_structure(b, r, 1, [], h))

# The actual independently staged receipt is pinned, not CLI supplied.
passed('actual-backup-pin-exact-stage-receipt', lambda: equal(m.ACTUAL_BACKUP_RECEIPT_SHA256, 'b7073c0f5e3d7e13e5b428cff3aaf8e3d63798fda91b6e55d6924fd7d1832148'))
passed('exact-nine-page-scope', lambda: equal(sum(len(s['targets']) for s in m.SCOPE.values()), 9))
passed('carry-pages-never-delta-targets', lambda: equal(any(set(s['targets']) & set(s['carry']) for s in m.SCOPE.values()), False))
print(json.dumps({'pureCasesPassed': len(checks), 'checks': checks,
    'productionPreflightRun': False, 'actualAuthorRun': False, 'pdfWrites': 0,
    'productionFactoriesOrCimOrLocksOrAudioOrPublicWrites': 0}, ensure_ascii=False))
