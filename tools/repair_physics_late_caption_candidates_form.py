"""Independent A02/A04 six-page vector-Form candidate route.

Import has no production IO. Default CLI is read-only preflight. Actual authoring
requires root's separately reviewed explicit flag and a new PDF edit marker.
The failed attempt001 and its completed A01 candidate are read-only evidence.
No canonical, public, plan, voice, hold or review record is edited here.
The old nine-page no-XObject author and the old public 87-row Form gate remain
unchanged. This route is restricted to six exact rows in two frozen reports.
"""
from __future__ import annotations

import argparse
import importlib.util
import io
import json
import os
import sys
import subprocess
from pathlib import Path

sys.dont_write_bytecode = True
from PIL import Image
import numpy as np
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

REPO = Path(__file__).resolve().parent.parent
WORK = REPO / 'tmp/physics_courseware_layout_revision_20261024'
BASE_FILE = REPO / 'tools/repair_physics_late_caption_candidates.py'
BASE_SHA = 'af3b0d4538eacc822ddcfcb715c862d1ce11a038edb222839c94c637593895a2'
FORM_FILE = REPO / 'tools/physics_form_vector_donor.py'
FORM_SHA = 'd34b297ff9dd71e2881b84cfa54aa4f3c923f3743fc913fd9d2f391cb497d71a'
ATTEMPT = 'a02-a04-complete-diagrams-form-002'
OUTPUT = WORK / 'candidates' / ATTEMPT
OLD_ATTEMPT = WORK / 'candidates/a01-a02-a04-complete-diagrams-001'
BACKUP_SHA = 'b7073c0f5e3d7e13e5b428cff3aaf8e3d63798fda91b6e55d6924fd7d1832148'
QUALIFICATIONS = {
    2: (WORK / 'amendments/A02_complete_diagrams_20261025/probes/current-8b-001/span_qualification.json',
        '6f81bf965e404e51fc85c53e7561594d918240ec6bc94ab8686d17ca4367999f'),
    4: (WORK / 'amendments/A01_A04_complete_diagrams_20261025/probes/current-canonicals-001/span_qualification.json',
        '440c3f2c73aaa611d1fa2085ec0b7ef9422a330fb9bbc12f38b6479ec9f1d838'),
}
SCOPE = {
    2: {'pages': 34, 'targets': [17, 19, 21, 25], 'carry': [13, 28],
        'pdf': '8b4ed404a658eb006874c17c9ebcccd30340d8817f759744f9a70428cd75f236'},
    4: {'pages': 34, 'targets': [13, 15], 'carry': [19],
        'pdf': 'bc6267914dd31bc4c527a56b1df92532df8fb1f3e10b7dc37441e83bb6b6e3b0'},
}
A01_PDF = OLD_ATTEMPT / 'A01/lesson.pdf'
A01_PDF_SHA = '48f8b7d1271bd3256917acf352a778c1f6f8a31cc2e38e442a3a759851b499c9'
A01_REPORT = OLD_ATTEMPT / 'A01/CANDIDATE_STRUCTURAL_REPORT.json'
A01_REPORT_SHA = '4a236d9966de32ce0a72afc9a6f8354579ab709d1712923279eeaefbbdc7f62e'
FAILED_DONOR = OLD_ATTEMPT / 'A02/p017-vector-donor.pdf'
FAILED_DONOR_SHA = 'c018e4c4e2fa64faf642cb2424a9b13a3d1568331157f0836ef1c58624f9fada'


def need(ok, message):
    if not ok: raise ValueError(message)


def load_base():
    # Validate BEFORE import. No old globals, scope, main or author are changed.
    import hashlib
    for file, digest in ((BASE_FILE, BASE_SHA), (FORM_FILE, FORM_SHA)):
        st = file.lstat()
        need(file.is_file() and not file.is_symlink() and st.st_nlink == 1 and
             hashlib.sha256(file.read_bytes()).hexdigest() == digest, 'Frozen old tool drift/alias')
    spec = importlib.util.spec_from_file_location('late_six_frozen_base', BASE_FILE)
    base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
    need(base.ACTUAL_BACKUP_RECEIPT_SHA256 == BACKUP_SHA and
         base.OUTPUT == OLD_ATTEMPT and list(base.SCOPE) == [1, 2, 4], 'Frozen base identity differs')
    for no, scope in SCOPE.items():
        need(all(base.SCOPE[no][key] == value for key, value in scope.items()), 'Current source/delta/carry scope drift')
    return base


def select_six_rows(q2, q14):
    """Pure extraction; inputs must separately have exact pinned raw file hashes."""
    need(isinstance(q2, dict) and isinstance(q14, dict), 'Qualification reports required')
    rows2 = q2['pages']
    lessons = q14['lessons']
    need(isinstance(lessons, list) and [x.get('lessonNo') for x in lessons] == [1, 4], 'Exact original A01/A04 qualification order required')
    rows4 = lessons[1]['pages']
    out = []
    for no, rows in ((2, rows2), (4, rows4)):
        need(isinstance(rows, list) and [x.get('page') for x in rows] == SCOPE[no]['targets'], 'Exact six original row order required')
        for row in rows:
            validate_identity(row)
            need(row['lessonNo'] == no, 'Qualification lesson identity differs')
            out.append(row)
    return out


def validate_identity(row):
    need(isinstance(row, dict) and row.get('courseId') == 'dawua' and
         type(row.get('lessonNo')) is int and row['lessonNo'] in SCOPE and
         type(row.get('page')) is int and row['page'] in SCOPE[row['lessonNo']]['targets'], 'Outside the fixed six-page route')
    need(row.get('pdfSha256') == SCOPE[row['lessonNo']]['pdf'] and
         row.get('status') == 'structurally_eligible_only_not_repair_approval' and row.get('errors') == [], 'Wrong current PDF or unqualified original row')
    need(row.get('diagramPictureIndex') == 1 and row.get('diagramPictureIndexOneBased') == 2 and
         row['completeOriginalPptxPicture']['pictureIndex'] == 1 and
         row['completeOriginalPptxSvg']['assetClass'] == 'outlined_standalone_svg', 'Only the complete original outlined SVG is allowed')
    picture = row['completeOriginalPptxPicture']
    need(not picture['crop'] and not picture['ancestorGroupTransforms'] and
         not picture['localTransform']['attributes'], 'Unproved original image transform')
    need([x / 9525 for x in picture['frameEMU']] == picture['frame1280px'], 'Original frame EMU differs')
    return (row['lessonNo'], row['page'])


def bind_exact_row(row, rows, base):
    key = validate_identity(row)
    matches = [r for r in rows if (r.get('lessonNo'), r.get('page')) == key]
    need(len(matches) == 1 and base.json_bytes(row) == base.json_bytes(matches[0]), 'Not the exact immutable original qualification row')
    return matches[0]


def _verify_bound_six_donor(reader, source_page, row, rows, base, h):
    """Pure kernel for synthetic tests; production callers use the pinned wrapper."""
    q = bind_exact_row(row, rows, base)
    vector = h['vector']; frame = q['completeOriginalPptxPicture']['frame1280px']
    need(vector.numbers(source_page.get('/MediaBox', []), 4) == [0., 0., 960., 540.] and
         int(source_page.get('/Rotate', 0)) == 0, 'Source page geometry differs')
    need(base.sha(source_page.get_contents().get_data()) == q['contentDecodedSha256'], 'Source page decoded bytes differ')
    # The strict internal proof audits all resources (including unused entries),
    # every recursive Form/normal isolated group and every effective paint clip.
    # It never rewrites or flattens any stream, and forbids Image/font/etc.
    gate = vector._verify_form_vector_donor(reader, frame, require_form=False)
    need(gate['imagesForbidden'] is True and gate['fontsForbidden'] is True and
         gate['formsFlattened'] is False and gate['allResourcesIncludingUnusedAudited'] is True and
         gate['allPaintExplicitlyOrImplicitlyFrameClipped'] is True, 'Incomplete vector-only proof')
    if gate['formCount'] == 0:
        # Do not weaken the old no-XObject route for simple SVG output.
        gate = base.donor_gate(reader, source_page, frame, h)
    gate.update({'fixedSixPageScopeOnly': True, 'fixed87FormScopeNotExtended': True,
                 'courseId': 'dawua', 'lessonNo': q['lessonNo'], 'page': q['page'],
                 'qualificationReportSha256': QUALIFICATIONS[q['lessonNo']][1],
                 'originalStandaloneSvgSha256': q['completeOriginalPptxSvg']['sha256'],
                 'originalMdSvgSha256': q['rawSourceSvg']['sha256'],
                 'currentSourcePdfSha256': q['pdfSha256'],
                 'sourcePageDecodedSha256': q['contentDecodedSha256'],
                 'originalFrameEMU': q['completeOriginalPptxPicture']['frameEMU'],
                 'originalFrame1280px': frame,
                 'sourceToOutlinedBinding': q['sourceToOutlinedBinding'],
                 'visualInspectionPerformed': False, 'publicationApproved': False})
    return gate


def fixed_rows(base, pins):
    documents = {n: json.loads(base.read_exact(p, digest, pins)) for n, (p, digest) in QUALIFICATIONS.items()}
    return select_six_rows(documents[2], documents[4])


def verify_six_page_vector_donor(reader, source_page, row, context):
    """Production gate: six exact row + source/PPT/MD pins, never arbitrary Form."""
    base, h, pins = context['base'], context['h'], context['pins']
    rows = fixed_rows(base, pins); q = bind_exact_row(row, rows, base)
    # Re-prove package/display-order/frame/all original pictures and full MD
    # provenance instead of treating the mere presence of an outlined SVG as OK.
    pptx = base.MATERIAL / f'backups/A{q["lessonNo"]:02d}/materials/lesson.pptx'
    raw = base.verify_picture(pptx, q, h, pins)
    md = q['rawSourceSvg']; raw_md = base.read_exact(Path(md['path']), md['sha256'], pins, md['bytes'])
    need(h['q2'].exact_source_outline(raw_md, raw) == q['sourceToOutlinedBinding'], 'Exact original MD/PPT outline binding changed')
    overlay, frame = base.overlay_svg(raw, q)
    expected = next(c for c in context['lessons'] if c['lesson'] == q['lessonNo'])
    prepared = next(r for r in expected['rows'] if r['q']['page'] == q['page'])
    need(prepared['svg'] == overlay and prepared['frame'] == frame, 'Donor input differs from fixed complete original overlay')
    return _verify_bound_six_donor(reader, source_page, q, rows, base, h)


def verify_written_donor_forms(page, donor_proof, h):
    if donor_proof['formCount']:
        result = h['vector'].verify_form_resources_retained(page, donor_proof)
        need(result['allDonorFormResourcesRetainedRawDecodedAndGroupExact'] is True, 'Written Form preservation proof missing')
        return result
    need(donor_proof['route'] == 'strict-no-XObject-original-outlined-SVG', 'Unknown donor route')
    return {'formCount': 0, 'noDonorFormsToPreserve': True}


def verify_a01_reference(report, base):
    need(report.get('courseId') == 'dawua' and type(report.get('lessonNo')) is int and report['lessonNo'] == 1 and
         report.get('kind') == 'late_complete_diagrams_private_candidate_not_approval' and
         report.get('currentBaselinePdfSha256') == base.SCOPE[1]['pdf'] and report.get('pageCount') == 31 and
         report.get('deltaTargetPages') == [18, 22, 25] and report.get('carriedForwardTargets') == [14, 16, 28], 'A01 candidate identity/scope differs')
    need(Path(report['candidatePdf']['path']) == A01_PDF and report['candidatePdf']['sha256'] == A01_PDF_SHA and
         Path(report['actualBackupReceipt']['path']) == base.RECEIPT_FILE and report['actualBackupReceipt']['sha256'] == BACKUP_SHA and
         Path(report['author']['path']) == BASE_FILE and report['author']['sha256'] == BASE_SHA, 'A01 candidate provenance differs')
    need(report.get('allProtectedInputsRehashedUnchanged') is True and report.get('visualReviewPassed') is False and
         report.get('holdResolved') is False and report.get('publicationAllowed') is False, 'A01 reference is not structural-only evidence')


def preflight():
    base = load_base()
    # This frozen old function performs read-only original qualification and
    # complete source/backup/staging/public/upstream ledger checks for 1/2/4.
    # Its main/author/write/render functions are NOT called.
    context = base.preflight(); context['base'] = base
    context['lessons'] = [c for c in context['lessons'] if c['lesson'] in SCOPE]
    need([c['lesson'] for c in context['lessons']] == [2, 4], 'Only A02/A04 may be authored')
    pins = context['pins']; rows = fixed_rows(base, pins)
    base.read_exact(BASE_FILE, BASE_SHA, pins); base.read_exact(FORM_FILE, FORM_SHA, pins)
    base.read_exact(Path(__file__), base.sha(Path(__file__).read_bytes()), pins)
    for c in context['lessons']:
        need([r['q']['page'] for r in c['rows']] == SCOPE[c['lesson']]['targets'], 'Exact remaining six target pages required')
        for r in c['rows']: bind_exact_row(r['q'], rows, base)
    base.read_exact(A01_PDF, A01_PDF_SHA, pins)
    report = json.loads(base.read_exact(A01_REPORT, A01_REPORT_SHA, pins)); verify_a01_reference(report, base)
    base.read_exact(FAILED_DONOR, FAILED_DONOR_SHA, pins)
    # Entire failed tree, including all A01 PDFs/PNGs/report and A02 partial
    # outputs, must remain byte-for-byte and file-set exact throughout this run.
    old_closure = base.file_closure(OLD_ATTEMPT)
    need(old_closure and all(not k.startswith('A04/') for k in old_closure), 'Failed attempt001 scope unexpectedly changed')
    for rel, record in old_closure.items(): base.read_exact(OLD_ATTEMPT / rel, record['sha256'], pins, record['bytes'])
    context['oldAttemptClosure'] = old_closure
    context['a01Reference'] = {'candidatePdf': {'path': str(A01_PDF), 'sha256': A01_PDF_SHA},
                               'report': {'path': str(A01_REPORT), 'sha256': A01_REPORT_SHA},
                               'authoringRepeated': False, 'visualReviewInheritedOrInvented': False}
    recheck(context)
    return context


def recheck(context):
    base = context['base']; base.recheck(context)
    need(base.file_closure(OLD_ATTEMPT) == context['oldAttemptClosure'], 'Failed attempt001 was changed/extended')


def validate_invocation(args):
    need(args.attempt == ATTEMPT and not (args.preflight_only and args.authoring_authorized), 'Wrong fresh attempt or conflicting mode')
    return 'author' if args.authoring_authorized else 'preflight'


def output_name(no, name):
    need(type(no) is int and no in SCOPE, 'A01 or another lesson may not be reauthored')
    names = {'lesson.pdf', 'CANDIDATE_STRUCTURAL_REPORT.json'}
    for page in SCOPE[no]['targets']:
        names.update(f'p{page:03d}-{suffix}' for suffix in ('original-picture-overlay.svg', 'vector-donor.pdf', 'donor-job.json', 'source.png', 'candidate.png'))
    for page in SCOPE[no]['carry']: names.update(f'p{page:03d}-{suffix}' for suffix in ('source.png', 'carry.png'))
    need(name in names, 'Private output outside exact two-lesson/six-page scope')
    return OUTPUT / f'A{no:02d}' / name


def write_output(no, name, raw, base):
    path = output_name(no, name); base.exact_directory(path.parent, WORK)
    with path.open('xb') as stream: stream.write(raw); stream.flush(); os.fsync(stream.fileno())
    base.independent(path); return path


def render_png(pdf, page, no, name, context):
    need(page in SCOPE[no]['targets'] + SCOPE[no]['carry'], 'Render outside exact target/carry scope')
    result = subprocess.run([str(context['h']['original'].POPPLER), '-f', str(page), '-l', str(page), '-singlefile',
                             '-scale-to-x', '1280', '-scale-to-y', '720', '-png', str(pdf)],
                            stdin=subprocess.DEVNULL, capture_output=True, check=True, timeout=180)
    raw = result.stdout
    need(raw.startswith(b'\x89PNG\r\n\x1a\n') and Image.open(io.BytesIO(raw)).size == (1280, 720), 'Unexpected full-page PNG')
    return write_output(no, name, raw, context['base'])


def author(context):
    # Root alone may explicitly invoke, after a new marker and reviewed pins.
    recheck(context); base, h = context['base'], context['h']
    need([c['lesson'] for c in context['lessons']] == [2, 4], 'Forbidden author context scope')
    need(not OUTPUT.exists() and not OUTPUT.is_symlink(), 'Never reuse any successful/failed private attempt')
    h['original'].safe_directory(WORK, 'candidates', create=True); OUTPUT.mkdir()
    base.exact_directory(OUTPUT, WORK); reports = []
    for c in context['lessons']:
        no = c['lesson']; h['original'].safe_directory(WORK, f'candidates/{ATTEMPT}/A{no:02d}', create=True)
        writer = PdfWriter(); writer.clone_document_from_reader(c['reader']); donors = []
        for row in c['rows']:
            q = row['q']; page_no = q['page']; prefix = f'p{page_no:03d}'
            svg_file = write_output(no, prefix + '-original-picture-overlay.svg', row['svg'], base)
            donor_file = output_name(no, prefix + '-vector-donor.pdf')
            job = write_output(no, prefix + '-donor-job.json', base.json_bytes({'svg': str(svg_file), 'pdf': str(donor_file)}), base)
            subprocess.run([str(h['original'].NODE), '--input-type=module', '-e', h['original'].CHROME_JS, str(job)],
                           cwd=REPO, stdin=subprocess.DEVNULL, capture_output=True, check=True, timeout=180)
            base.independent(donor_file); donor = PdfReader(donor_file)
            gate = verify_six_page_vector_donor(donor, c['reader'].pages[page_no - 1], q, context)
            page = writer.pages[page_no - 1]
            boxes = {k: page.raw_get(k) for k in h['v'].BOX_KEYS if k in page}
            had_annots = '/Annots' in page; annots = page.raw_get('/Annots') if had_annots else None
            stream = DecodedStreamObject(); stream.set_data(row['modified'].get_data())
            page[NameObject('/Contents')] = writer._add_object(stream); h['proof'].isolated_resources(page)
            page.merge_page(donor.pages[0], over=True, expand=False)
            if had_annots: page[NameObject('/Annots')] = annots
            elif '/Annots' in page: del page['/Annots']
            h['v'].restore_original_box_entries(page, boxes)
            immediate = verify_written_donor_forms(page, gate, h)
            donors.append({'page': page_no, 'donorPdfSha256': base.sha(donor_file.read_bytes()),
                           'overlaySvgSha256': base.sha(row['svg']), 'proof': gate,
                           'immediateMergedFormPreservation': immediate})
        raw = io.BytesIO(); writer.write(raw); candidate = write_output(no, 'lesson.pdf', raw.getvalue(), base)
        reopened = PdfReader(candidate)
        structural = base.verify_structure(c['before'], reopened, no, c['rows'], h)
        for record in donors:
            record['savedPdfFormPreservation'] = verify_written_donor_forms(reopened.pages[record['page'] - 1], record['proof'], h)
        pixels, carry = [], []
        for row in c['rows']:
            page = row['q']['page']; prefix = f'p{page:03d}'
            old = render_png(c['sourcePdf'], page, no, prefix + '-source.png', context)
            new = render_png(candidate, page, no, prefix + '-candidate.png', context)
            pixels.append({'page': page, 'proof': h['v2'].pixel_diff(old, new, row['envelopes'], row['frame']),
                           'source': {'path': str(old), 'sha256': base.sha(old.read_bytes())},
                           'candidate': {'path': str(new), 'sha256': base.sha(new.read_bytes())}})
        for page in SCOPE[no]['carry']:
            old = render_png(c['sourcePdf'], page, no, f'p{page:03d}-source.png', context)
            new = render_png(candidate, page, no, f'p{page:03d}-carry.png', context)
            need(np.array_equal(np.asarray(Image.open(old).convert('RGB')), np.asarray(Image.open(new).convert('RGB'))), 'Carry pixel changed')
            carry.append({'page': page, 'source': {'path': str(old), 'sha256': base.sha(old.read_bytes())},
                          'candidate': {'path': str(new), 'sha256': base.sha(new.read_bytes())}, 'changedPixels': 0, 'humanViewed': False})
        recheck(context)
        report = {'schemaVersion': 1, 'kind': 'late_six_complete_diagrams_vector_form_private_candidate_not_approval',
                  'courseId': 'dawua', 'lessonNo': no, 'currentBaselinePdfSha256': SCOPE[no]['pdf'],
                  'pageCount': 34, 'deltaTargetPages': SCOPE[no]['targets'], 'carriedForwardTargets': SCOPE[no]['carry'],
                  'candidatePdf': {'path': str(candidate), 'sha256': base.sha(candidate.read_bytes())},
                  'actualBackupReceipt': {'path': str(base.RECEIPT_FILE), 'sha256': BACKUP_SHA},
                  'completedA01ReadOnlyReference': context['a01Reference'], 'evidence': context['refs'],
                  'author': {'path': str(Path(__file__)), 'sha256': base.sha(Path(__file__).read_bytes())},
                  'frozenBaseAuthor': {'path': str(BASE_FILE), 'sha256': BASE_SHA},
                  'formPureHelper': {'path': str(FORM_FILE), 'sha256': FORM_SHA},
                  'helperPins': base.PINS, 'structural': structural, 'donors': donors,
                  'targetPixelProofs': pixels, 'carryPixelProofs': carry,
                  'failedAttempt001Closure': context['oldAttemptClosure'],
                  'protectedInputFiles': [{'path': str(p), 'sha256': digest} for p, digest in sorted(context['pins'].items(), key=lambda x: str(x[0]))],
                  'allProtectedInputsRehashedUnchanged': True, 'failedAttempt001Unchanged': True,
                  'fixed87FormScopeNotExtended': True, 'allDonorFormsSavedRawDecodedGroupResourcesExact': True,
                  'callerAffirmedArtifactEditMarker': True, 'visualReviewPassed': False,
                  'holdResolved': False, 'publicationAllowed': False, 'publicWrites': 0, 'ttsCalls': 0,
                  'limits': ['Structural and exact zero-padding pixel proof only; no visual/MP4/hold/publication approval.',
                             'Only six exact qualified original SVG rows in A02/A04; no A01 reauthoring.',
                             'Image/font/shading/pattern/actions/cycles/nonrectangular/escaping clips forbidden, including unused resources.',
                             'Isolated normal transparent vector Forms preserved, not flattened, rasterized or redrawn.',
                             'No source/plan/audio/ASR/hold/index/publication action. Failed attempt001 remains byte-exact.']}
        file = write_output(no, 'CANDIDATE_STRUCTURAL_REPORT.json', base.json_bytes(report), base)
        reports.append({'path': str(file), 'sha256': base.sha(file.read_bytes())})
    recheck(context)
    print(json.dumps({'privateCandidates': reports, 'a01ReadOnlyReference': context['a01Reference'],
                      'visualReviewPassed': False, 'publicWrites': 0}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preflight-only', action='store_true')
    parser.add_argument('--authoring-authorized', action='store_true')
    parser.add_argument('--attempt', default=ATTEMPT)
    args = parser.parse_args(); mode = validate_invocation(args); context = preflight()
    if mode == 'preflight':
        print(json.dumps({'readOnly': True, 'pdfFilesWritten': 0, 'scope': {n: s['targets'] for n, s in SCOPE.items()},
                          'a01ReadOnlyReference': context['a01Reference']})); return
    author(context)


if __name__ == '__main__': main()
