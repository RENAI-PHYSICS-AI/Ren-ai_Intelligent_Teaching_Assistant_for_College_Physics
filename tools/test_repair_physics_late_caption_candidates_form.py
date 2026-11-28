"""Pure synthetic in-memory regression tests; no real preflight/author/render.

Only reviewed Python source modules are imported. No course PDF/qualification,
candidate, production state, voice, model, process inventory or network is read.
All PDF serialization below is BytesIO; no temporary directories or cleanup.
"""
from __future__ import annotations
import argparse
import copy
import io
import json
from pathlib import Path
from unittest.mock import patch
import sys
import types

sys.dont_write_bytecode = True
import repair_physics_late_caption_candidates_form as m
import physics_form_vector_donor as form
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (ArrayObject, BooleanObject, DecodedStreamObject,
                          DictionaryObject, FloatObject, NameObject,
                          NumberObject, RectangleObject)

# Code-only pinned imports; helpers() hashes/imports code but never qualifies,
# reads a course input or runs a helper's main/preflight/author.
base = m.load_base()
h = base.helpers()
FRAME = [100, 100, 300, 200]
checks = []


def equal(a, b):
    if a != b: raise AssertionError((a, b))


def passed(name, fn):
    fn(); checks.append({'name': name, 'passed': True})


def rejected(name, fn):
    try: fn()
    except (ValueError, KeyError, TypeError, IndexError):
        checks.append({'name': name, 'passed': True}); return
    raise AssertionError('Accepted forbidden fixture: ' + name)


def forbidden(*args, **kwargs):
    raise AssertionError('Actual production/preflight/author/render/IO invoked')


def stream(raw):
    value = DecodedStreamObject(); value.set_data(raw); return value


def serialize(writer):
    out = io.BytesIO(); writer.write(out); return PdfReader(io.BytesIO(out.getvalue()))


def source_fixture(count=1):
    writer = PdfWriter()
    for _ in range(count):
        p = writer.add_blank_page(960, 540)
        p[NameObject('/Contents')] = writer._add_object(stream(b'q\nQ\n'))
    return serialize(writer)


def vector_form(writer, nested=None):
    f = stream(b'q .95 .78 .36 rg 0 0 m 100 0 l 50 100 l h f Q')
    f.update({NameObject('/Type'): NameObject('/XObject'), NameObject('/Subtype'): NameObject('/Form'),
              NameObject('/BBox'): RectangleObject([0, 0, 100, 100]),
              NameObject('/Group'): DictionaryObject({NameObject('/Type'): NameObject('/Group'),
                  NameObject('/S'): NameObject('/Transparency'), NameObject('/I'): BooleanObject(True)}),
              NameObject('/Resources'): DictionaryObject()})
    if nested is not None:
        f.set_data(b'q /Inner Do Q')
        f[NameObject('/Resources')] = DictionaryObject({NameObject('/XObject'): DictionaryObject({NameObject('/Inner'): nested})})
    return writer._add_object(f.flate_encode())


def donor_fixture(nested=False, noform=False):
    w = PdfWriter(); p = w.add_blank_page(960, 540)
    f = vector_form(w); outer = vector_form(w, f) if nested else f
    p[NameObject('/Resources')] = DictionaryObject({NameObject('/XObject'): DictionaryObject({NameObject('/F1'): outer}),
        NameObject('/ExtGState'): DictionaryObject({NameObject('/Alpha'): DictionaryObject({NameObject('/ca'): FloatObject(.16), NameObject('/BM'): NameObject('/Normal')})})})
    data = b'q 75 315 225 150 re W n 1 0 0 1 100 350 cm /Alpha gs /F1 Do Q'
    if noform:
        p[NameObject('/Resources')] = DictionaryObject()
        data = b'q 75 315 225 150 re W n .8 .2 .1 rg 100 350 100 100 re f Q'
    p[NameObject('/Contents')] = w._add_object(stream(data))
    reader = serialize(w); p = reader.pages[0]
    return reader, p, None if noform else p['/Resources']['/XObject']['/F1'].get_object()


def row_fixture(no=2, page=17):
    source = source_fixture().pages[0]
    return {'courseId': 'dawua', 'lessonNo': no, 'page': page,
            'status': 'structurally_eligible_only_not_repair_approval', 'errors': [],
            'pdfSha256': m.SCOPE[no]['pdf'], 'contentDecodedSha256': base.sha(source.get_contents().get_data()),
            'diagramPictureIndex': 1, 'diagramPictureIndexOneBased': 2,
            'completeOriginalPptxPicture': {'pictureIndex': 1, 'crop': [], 'ancestorGroupTransforms': [],
                'localTransform': {'attributes': {}}, 'frameEMU': [v * 9525 for v in FRAME], 'frame1280px': FRAME[:]},
            'completeOriginalPptxSvg': {'assetClass': 'outlined_standalone_svg', 'sha256': 'a' * 64},
            'rawSourceSvg': {'path': 'D:/synthetic/md.svg', 'sha256': 'b' * 64, 'bytes': 10},
            'sourceToOutlinedBinding': {'syntheticOnly': True}, 'candidateInclusiveSpan': [1, 2]}


def reports_fixture():
    rows2 = [row_fixture(2, p) for p in m.SCOPE[2]['targets']]
    rows4 = [row_fixture(4, p) for p in m.SCOPE[4]['targets']]
    return {'pages': rows2}, {'lessons': [{'lessonNo': 1, 'pages': []}, {'lessonNo': 4, 'pages': rows4}]}


def rows_fixture(): return m.select_six_rows(*reports_fixture())


def prove(reader, q=None, rows=None, source=None):
    q = row_fixture() if q is None else q
    return m._verify_bound_six_donor(reader, source or source_fixture().pages[0], q,
                                    rows_fixture() if rows is None else rows, base, h)


passed('exact-six-rows', lambda: equal([(r['lessonNo'], r['page']) for r in rows_fixture()], [(2, 17), (2, 19), (2, 21), (2, 25), (4, 13), (4, 15)]))
passed('only-two-lessons-six-deltas-three-carries', lambda: equal((list(m.SCOPE), sum(len(v['targets']) for v in m.SCOPE.values()), sum(len(v['carry']) for v in m.SCOPE.values())), ([2, 4], 6, 3)))
for key, value in [('courseId', 'dawub'), ('lessonNo', 1), ('lessonNo', 3), ('lessonNo', True), ('page', True), ('page', 13), ('page', 28), ('pdfSha256', '0' * 64), ('status', 'passed'), ('errors', ['held']), ('diagramPictureIndex', 0), ('diagramPictureIndexOneBased', 1)]:
    def bad(key=key, value=value):
        q = row_fixture(); q[key] = value; return m.bind_exact_row(q, rows_fixture(), base)
    rejected('qualification-' + key + '-' + repr(value), bad)
for field in ['contentDecodedSha256', 'rawSourceSvg', 'completeOriginalPptxSvg', 'sourceToOutlinedBinding', 'candidateInclusiveSpan']:
    def drift(field=field):
        q = row_fixture(); q[field] = 'altered'; return m.bind_exact_row(q, rows_fixture(), base)
    rejected('exact-entire-original-row-' + field, drift)
for name, mutate in [('crop', lambda q: q['completeOriginalPptxPicture'].update(crop=[{}])),
                     ('rotation', lambda q: q['completeOriginalPptxPicture']['localTransform'].update(attributes={'rot': 1})),
                     ('group', lambda q: q['completeOriginalPptxPicture'].update(ancestorGroupTransforms=[{}])),
                     ('frame', lambda q: q['completeOriginalPptxPicture']['frameEMU'].__setitem__(0, 0)),
                     ('raster', lambda q: q['completeOriginalPptxSvg'].update(assetClass='png'))]:
    def bad(mutate=mutate): q = row_fixture(); mutate(q); return m.validate_identity(q)
    rejected('original-provenance-' + name, bad)
for name, fn in [('missing', lambda a, b: a['pages'].pop()), ('extra', lambda a, b: a['pages'].append(copy.deepcopy(a['pages'][0]))),
                 ('reorder', lambda a, b: a['pages'].reverse()), ('a14-order', lambda a, b: b['lessons'].reverse()),
                 ('A01-extra', lambda a, b: b['lessons'].append({'lessonNo': 1, 'pages': []}))]:
    def bad(fn=fn): a, b = reports_fixture(); fn(a, b); return m.select_six_rows(a, b)
    rejected('fixed-report-scope-' + name, bad)
for no, scope in m.SCOPE.items():
    for page in scope['targets']:
        def positive(no=no, page=page):
            r, p, f = donor_fixture(); result = prove(r, row_fixture(no, page))
            equal(result['formCount'], 1); equal(result['fixedSixPageScopeOnly'], True)
            equal(result['fixed87FormScopeNotExtended'], True); equal(result['formsFlattened'], False)
            equal(result['qualificationReportSha256'], m.QUALIFICATIONS[no][1])
        passed(f'actual-pure-vector-Form-scope-A{no}p{page}', positive)


def transparency_preserved():
    r, p, f = donor_fixture(); before = (f._data, f.get_data(), form.proof.fingerprint(f), form.proof.fingerprint(p['/Resources']))
    result = prove(r)
    equal(result['allResourcesIncludingUnusedAudited'], True); equal(result['forms'][0]['isolatedTransparency'], True)
    equal(before, (f._data, f.get_data(), form.proof.fingerprint(f), form.proof.fingerprint(p['/Resources'])))
passed('alpha16-isolated-raw-decoded-resource-unchanged', transparency_preserved)
passed('nested-vector-Forms-all-audited', lambda: equal(prove(donor_fixture(True)[0])['formCount'], 2))
passed('no-Form-still-original-legacy-gate', lambda: equal(prove(donor_fixture(noform=True)[0])['route'], 'strict-no-XObject-original-outlined-SVG'))


def roundtrip_merged():
    r, p, f = donor_fixture(True); gate = prove(r)
    source = source_fixture(); w = PdfWriter(); w.clone_document_from_reader(source); target = w.pages[0]
    form.proof.isolated_resources(target); target.merge_page(p, over=True, expand=False)
    immediate = m.verify_written_donor_forms(target, gate, h)
    reopened = serialize(w); saved = m.verify_written_donor_forms(reopened.pages[0], gate, h)
    equal(immediate['formCount'], 2); equal(saved['allDonorFormResourcesRetainedRawDecodedAndGroupExact'], True)
passed('actual-in-memory-merge-save-reopen-raw-decoded-Group-resources', roundtrip_merged)
for kind in ['raw', 'decoded', 'group', 'resources', 'removed']:
    def bad(kind=kind):
        r, p, f = donor_fixture(); gate = prove(r)
        if kind == 'raw': f._data += b' '
        elif kind == 'decoded': f.set_data(f.get_data() + b'\n')
        elif kind == 'group': f['/Group'][NameObject('/K')] = BooleanObject(True)
        elif kind == 'resources': f['/Resources'][NameObject('/ExtGState')] = DictionaryObject()
        else: del p['/Resources']['/XObject']['/F1']
        return m.verify_written_donor_forms(p, gate, h)
    rejected('saved-Form-preservation-' + kind, bad)
for called in [True, False]:
    def bad(called=called):
        r, p, f = donor_fixture(); image = stream(b'pixels')
        image.update({NameObject('/Type'): NameObject('/XObject'), NameObject('/Subtype'): NameObject('/Image')})
        p['/Resources']['/XObject'][NameObject('/F1' if called else '/Unused')] = image
        return prove(r)
    rejected('Image-even-unused-' + str(called), bad)
for key in ['/Font', '/ColorSpace', '/Pattern', '/Shading', '/Properties', '/Unknown']:
    def bad(key=key):
        r, p, f = donor_fixture(); p['/Resources'][NameObject(key)] = DictionaryObject(); return prove(r)
    rejected('unused-resource-category-' + key, bad)
for key in ['/A', '/AA', '/Metadata', '/OC', '/OPI', '/Ref', '/SMask']:
    def bad(key=key):
        r, p, f = donor_fixture(); f[NameObject(key)] = DictionaryObject(); return prove(r)
    rejected('Form-unknown-action-or-effect-' + key, bad)
for key, value in [('/I', BooleanObject(False)), ('/K', BooleanObject(True)), ('/CS', NameObject('/DeviceRGB')), ('/S', NameObject('/Other'))]:
    def bad(key=key, value=value):
        r, p, f = donor_fixture(); f['/Group'][NameObject(key)] = value; return prove(r)
    rejected('Form-nonisolated-group-' + key, bad)
for key, value in [('/SMask', NameObject('/None')), ('/BM', NameObject('/Multiply')), ('/TR', NameObject('/Identity')), ('/OP', BooleanObject(True))]:
    def bad(key=key, value=value):
        r, p, f = donor_fixture(); p['/Resources']['/ExtGState'][NameObject('/Unused')] = DictionaryObject({NameObject(key): value}); return prove(r)
    rejected('unused-graphics-effect-' + key, bad)
for data in [b'BT ET', b'BI /W 1 /H 1 /BPC 8 /CS /RGB ID abc EI', b'/Sh sh', b'BX EX', b'/X BMC EMC',
             b'q 0 0 m 100 100 l h W n 0 0 100 100 re f Q', b'q 0 0 100 100 re W f Q', b'q', b'Q']:
    def bad(data=data):
        r, p, f = donor_fixture(); decoded = stream(data)
        # Keep resource and group dictionary, but replace encoded payload with a
        # synthetic stream to exercise the actual forbidden operator proof.
        for key, value in f.items():
            if str(key) not in ('/Filter', '/Length'): decoded[key] = value
        p['/Resources']['/XObject'][NameObject('/F1')] = decoded
        return prove(r)
    rejected('forbidden-vector-operators-' + repr(data), bad)


def cycle():
    r, p, f = donor_fixture(); f['/Resources'][NameObject('/XObject')] = DictionaryObject({NameObject('/Cycle'): f}); return prove(r)
rejected('recursive-Form-cycle', cycle)
def unused():
    r, p, f = donor_fixture(); p['/Resources']['/XObject'][NameObject('/Unused')] = copy.deepcopy(f); return prove(r)
rejected('unused-Form-cannot-escape-effective-clip-proof', unused)
def unbounded():
    r, p, f = donor_fixture(); p[NameObject('/Contents')] = stream(b'q /F1 Do Q'); return prove(r)
rejected('Form-BBox-escaping-original-frame', unbounded)
def unbounded_page():
    r, p, f = donor_fixture(); p[NameObject('/Contents')] = stream(b'q 0 0 960 540 re f /F1 Do Q'); return prove(r)
rejected('page-paint-escaping-original-frame', unbounded_page)
for where, key, value in [('page', '/Annots', ArrayObject()), ('page', '/Rotate', NumberObject(0)),
                         ('catalog', '/OpenAction', DictionaryObject()), ('page', '/CropBox', RectangleObject([0, 0, 959, 540]))]:
    def bad(where=where, key=key, value=value):
        r, p, f = donor_fixture(); (p if where == 'page' else r.trailer['/Root'])[NameObject(key)] = value; return prove(r)
    rejected('donor-page-catalog-' + key, bad)
for matrix in [[1, 0, 0, 0, 0, 0], [0, 1, -1, 0, 0, 0], [1, .2, 0, 1, 0, 0], [1, 0, 0, 1]]:
    def bad(matrix=matrix):
        r, p, f = donor_fixture(); f[NameObject('/Matrix')] = ArrayObject([FloatObject(x) for x in matrix]); return prove(r)
    rejected('Form-matrix-' + repr(matrix), bad)
for key, value in [('/MediaBox', RectangleObject([0, 0, 959, 540])), ('/Rotate', NumberObject(90))]:
    def bad(key=key, value=value):
        source = source_fixture().pages[0]; source[NameObject(key)] = value; return prove(donor_fixture()[0], source=source)
    rejected('source-page-geometry-' + key, bad)
def source_drift():
    source = source_fixture().pages[0]; source[NameObject('/Contents')] = stream(b'q 0 g Q'); return prove(donor_fixture()[0], source=source)
rejected('source-original-decoded-stream-drift', source_drift)


def untouched_native(no):
    reader = source_fixture(34); before = base.document_snapshot(reader, 34, h)
    equal(base.verify_structure(before, reader, no, [], h)['allNonTargetIncludingCarryExact'], True)
for no in [2, 4]: passed('34-page-native-document-unchanged-A' + str(no), lambda no=no: untouched_native(no))
for no, pages in [(2, [1, 13, 28, 34]), (4, [1, 19, 34])]:
    for page in pages:
        def bad(no=no, page=page):
            r = source_fixture(34); before = base.document_snapshot(r, 34, h)
            r.pages[page - 1][NameObject('/Contents')] = stream(b'q 0 g Q'); return base.verify_structure(before, r, no, [], h)
        rejected(f'non-target-or-carry-original-raw-drift-A{no}p{page}', bad)
for key in ['/CropBox', '/TrimBox', '/BleedBox', '/ArtBox', '/Annots']:
    def bad(key=key):
        r = source_fixture(34); before = base.document_snapshot(r, 34, h)
        r.pages[16][NameObject(key)] = ArrayObject() if key == '/Annots' else RectangleObject([0, 0, 960, 540])
        return base.verify_structure(before, r, 2, [], h)
    rejected('target-entries-box-presence-retained-' + key, bad)


for pre, auth, result in [(False, False, 'preflight'), (True, False, 'preflight'), (False, True, 'author')]:
    passed(f'CLI-mode-{pre}-{auth}', lambda pre=pre, auth=auth, result=result: equal(m.validate_invocation(argparse.Namespace(attempt=m.ATTEMPT, preflight_only=pre, authoring_authorized=auth)), result))
rejected('CLI-conflicting-modes', lambda: m.validate_invocation(argparse.Namespace(attempt=m.ATTEMPT, preflight_only=True, authoring_authorized=True)))
for attempt in ['a01-a02-a04-complete-diagrams-001', '../overwrite', 'other', '']:
    rejected('CLI-never-reuse-old-or-arbitrary-attempt-' + repr(attempt), lambda attempt=attempt: m.validate_invocation(argparse.Namespace(attempt=attempt, preflight_only=False, authoring_authorized=True)))
for no, scope in m.SCOPE.items():
    for page in scope['targets']:
        passed(f'output-fresh-A{no}p{page}', lambda no=no, page=page: equal(m.output_name(no, f'p{page:03d}-candidate.png'), m.OUTPUT / f'A{no:02d}' / f'p{page:03d}-candidate.png'))
    for page in scope['carry']: passed(f'output-carry-only-A{no}p{page}', lambda no=no, page=page: equal(m.output_name(no, f'p{page:03d}-carry.png').name, f'p{page:03d}-carry.png'))
for no, name in [(1, 'lesson.pdf'), (True, 'lesson.pdf'), (3, 'lesson.pdf'), (2, '../lesson.pdf'), (2, 'p013-candidate.png'), (4, 'p019-candidate.png'), (2, 'voice.wav')]:
    rejected('output-scope-' + repr((no, name)), lambda no=no, name=name: m.output_name(no, name))
def existing_attempt_rejected():
    context = {'base': base, 'h': h, 'lessons': [{'lesson': 2}, {'lesson': 4}]}
    with patch.object(m, 'recheck', lambda c: None), patch.object(Path, 'exists', lambda p: True), patch.object(h['original'], 'safe_directory', forbidden):
        rejected('existing-even-empty-attempt-refused-before-write', lambda: m.author(context))
existing_attempt_rejected()
def author_wrong_scope_rejected():
    context = {'base': base, 'h': h, 'lessons': [{'lesson': 1}, {'lesson': 2}, {'lesson': 4}]}
    with patch.object(m, 'recheck', lambda c: None), patch.object(Path, 'exists', forbidden):
        rejected('A01-context-cannot-reach-author-output', lambda: m.author(context))
author_wrong_scope_rejected()
def default_no_writes():
    ctx = {'a01Reference': {'synthetic': True}}
    with patch.object(sys, 'argv', ['tool']), patch.object(m, 'preflight', lambda: ctx), patch.object(m, 'author', forbidden), patch('sys.stdout', io.StringIO()): m.main()
passed('default-main-only-mocked-readonly-preflight', default_no_writes)


def a01_report():
    return {'courseId': 'dawua', 'lessonNo': 1, 'kind': 'late_complete_diagrams_private_candidate_not_approval',
            'currentBaselinePdfSha256': base.SCOPE[1]['pdf'], 'pageCount': 31, 'deltaTargetPages': [18, 22, 25], 'carriedForwardTargets': [14, 16, 28],
            'candidatePdf': {'path': str(m.A01_PDF), 'sha256': m.A01_PDF_SHA},
            'actualBackupReceipt': {'path': str(base.RECEIPT_FILE), 'sha256': m.BACKUP_SHA},
            'author': {'path': str(m.BASE_FILE), 'sha256': m.BASE_SHA}, 'allProtectedInputsRehashedUnchanged': True,
            'visualReviewPassed': False, 'holdResolved': False, 'publicationAllowed': False}
passed('A01-exact-existing-candidate-reference-not-approval', lambda: m.verify_a01_reference(a01_report(), base))
for field, value in [('lessonNo', 2), ('deltaTargetPages', [18]), ('carriedForwardTargets', []), ('visualReviewPassed', True), ('publicationAllowed', True), ('holdResolved', True)]:
    def bad(field=field, value=value): x = a01_report(); x[field] = value; return m.verify_a01_reference(x, base)
    rejected('A01-reference-' + field, bad)
for field in ['candidatePdf', 'actualBackupReceipt', 'author']:
    def bad(field=field): x = a01_report(); x[field]['sha256'] = '0' * 64; return m.verify_a01_reference(x, base)
    rejected('A01-reference-drift-' + field, bad)
passed('old-no-XObject-author-and87-public-gate-not-modified', lambda: equal((m.BASE_SHA, m.FORM_SHA), ('af3b0d4538eacc822ddcfcb715c862d1ce11a038edb222839c94c637593895a2', 'd34b297ff9dd71e2881b84cfa54aa4f3c923f3743fc913fd9d2f391cb497d71a')))


def fixed_report_reads():
    q2, q14 = reports_fixture(); seen = []
    def read(path, digest, pins):
        seen.append((path, digest)); return json.dumps(q2 if path == m.QUALIFICATIONS[2][0] else q14).encode()
    with patch.object(base, 'read_exact', read): rows = m.fixed_rows(base, {})
    equal(seen, list(m.QUALIFICATIONS.values())); equal(len(rows), 6)
passed('public-fixed-reader-only-two-exact-report-path-SHA-pairs', fixed_report_reads)


def public_binding(kind='valid'):
    q = row_fixture(); source = source_fixture().pages[0]; seen = []
    expected_overlay = b'complete synthetic original overlay'
    context = {'base': base, 'pins': {}, 'h': {**h, 'q2': types.SimpleNamespace(
        exact_source_outline=lambda a, b: {'wrong': True} if kind == 'outline-drift' else q['sourceToOutlinedBinding'])},
        'lessons': [{'lesson': 2, 'rows': [{'q': q, 'svg': b'altered' if kind == 'overlay-drift' else expected_overlay, 'frame': FRAME}]}]}
    def picture(path, row, helpers, pins):
        equal(path, base.MATERIAL / 'backups/A02/materials/lesson.pptx'); equal(row, q)
        seen.append('PPT-all-original-pictures'); return b'original outlined SVG'
    def md_read(path, digest, pins, size):
        equal((path, digest, size), (Path(q['rawSourceSvg']['path']), 'b' * 64, 10))
        seen.append('MD-original-exact-bytes'); return b'originalMD'
    with patch.object(m, 'fixed_rows', lambda b, pins: rows_fixture()), patch.object(base, 'verify_picture', picture), \
         patch.object(base, 'read_exact', md_read), patch.object(base, 'overlay_svg', lambda raw, row: (expected_overlay, FRAME)):
        result = m.verify_six_page_vector_donor(donor_fixture()[0], source, q, context)
    equal(seen, ['PPT-all-original-pictures', 'MD-original-exact-bytes'])
    equal(result['fixedSixPageScopeOnly'], True)
passed('public-gate-reproves-PPT-MD-outline-overlay-before-Form', public_binding)
for kind in ['outline-drift', 'overlay-drift']:
    rejected('public-gate-' + kind, lambda kind=kind: public_binding(kind))


def old_attempt_recheck(drift=False):
    closure = {'A01/lesson.pdf': {'sha256': 'a' * 64, 'bytes': 20}, 'A02/partial.pdf': {'sha256': 'b' * 64, 'bytes': 10}}
    actual = copy.deepcopy(closure)
    if drift: actual['A02/new-file.txt'] = {'sha256': 'c' * 64, 'bytes': 5}
    with patch.object(base, 'recheck', lambda c: None), patch.object(base, 'file_closure', lambda p: actual):
        return m.recheck({'base': base, 'oldAttemptClosure': closure})
passed('failed-old-attempt-full-file-set-exact', old_attempt_recheck)
rejected('failed-old-attempt-late-file-addition', lambda: old_attempt_recheck(True))

print(json.dumps({'pureCasesPassed': len(checks), 'checks': checks,
                  'realPreflightRun': False, 'actualAuthorRun': False,
                  'pdfOrPngFilesWritten': 0, 'productionOrNetworkActions': 0}, ensure_ascii=False))
