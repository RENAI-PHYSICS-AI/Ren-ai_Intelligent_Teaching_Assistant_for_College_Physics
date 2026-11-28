"""Create private, unreviewed A01--04 PDF candidates from locked original SVGs.

No execution on import. --authoring-authorized asserts the root has JUST run the
required PDF artifact-edit marker. This never publishes or changes courseware.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import math
import os
import re
import stat
import subprocess
import sys
from collections import Counter
from pathlib import Path
from lxml import etree as E
from PIL import Image, ImageChops
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, DecodedStreamObject, DictionaryObject, NameObject, StreamObject

import patch_vector_pdf_fragments as proof

REPO = Path(__file__).resolve().parent.parent
WORK = REPO / 'tmp/physics_courseware_layout_revision_20261024'
PI_ROOT = REPO / 'tmp/physics_teacher_voice_full_2ab_pi_20261024'
FIXED_TMP_REAL = Path('D:/gittemp/仁爱大学物理智能助教/tmp')
NODE = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe')
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
SVG = 'http://www.w3.org/2000/svg'
PINS = {
    'USER_AUTHORIZATION.json': '6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8',
    'BACKUP_RECEIPT.json': 'bdb01aee0bb7b5fc8ff812dce0710273df07c58e81055b089766b448d6341d0d',
    'probes/eight_page_operator_probe.json': '6f782382e7f1b506d0b19e868c4a5b139856f6663fdbdfcd3dcc0e8a48442fc0',
    'probes/eight_page_span_qualification.json': '605a24726739a727aeaff38e4e6df3ca60c61a0e732682350b8e4aa631070a3a',
}
HELPER_SHA = 'a38830e713dfe620121e4d910a542c2f1fbf33045805c7b86648faf7fe0c9c5f'
PLAN_SHA = '990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b'
SPANS = {(1, 14): (304, 2184), (1, 16): (308, 1017), (1, 28): (290, 880),
         (2, 28): (300, 1575), (3, 7): (223, 810), (3, 10): (232, 819),
         (3, 17): (234, 821), (4, 19): (328, 1362)}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def file_sha(p):
    return proof.file_sha(p)


def regular(p):
    st = p.lstat()
    require(stat.S_ISREG(st.st_mode) and not p.is_symlink() and st.st_nlink == 1,
            'Expected independent regular file: ' + str(p))
    return p


def safe_directory(root, relative, create=False):
    """Exact realpath components: no symlink/junction/hardlink alias outputs."""
    require(not root.is_symlink() and root.is_dir(), 'Private root must be an ordinary directory')
    base = root.resolve()
    parts = Path(relative).parts
    require(parts and not Path(relative).is_absolute() and all(p not in ('..', '.') for p in parts), 'Unsafe relative directory')
    cur = root
    for component in parts:
        cur = cur / component
        if cur.exists() or cur.is_symlink():
            require(not cur.is_symlink() and cur.is_dir(), 'Directory alias or non-directory: ' + str(cur))
        elif create:
            cur.mkdir()
        else:
            raise ValueError('Directory absent: ' + str(cur))
        require(cur.resolve() == base.joinpath(*cur.relative_to(root).parts), 'Directory realpath alias: ' + str(cur))
    return cur


def exclusive(p, b):
    require(WORK.resolve() in p.resolve().parents and 'candidates' in p.relative_to(WORK).parts,
            'Output is not in this private candidates tree')
    require(p.parent.resolve() == WORK.resolve().joinpath(*p.parent.relative_to(WORK).parts), 'Output parent alias')
    with p.open('xb') as fh:
        fh.write(b)
    regular(p)


def save(p, obj):
    exclusive(p, (json.dumps(obj, ensure_ascii=False, indent=2) + '\n').encode('utf8'))


def tree_ledger(root):
    require(root.is_dir() and not root.is_symlink(), 'Input root alias')
    base = root.resolve()
    out = {}
    for p in sorted(root.rglob('*')):
        rel = p.relative_to(root).as_posix()
        require(p.resolve() == base.joinpath(*p.relative_to(root).parts), 'Input closure has alias')
        if p.is_dir():
            require(not p.is_symlink(), 'Input closure directory link')
        else:
            regular(p)
            out[rel] = file_sha(p)
    return out


def multiply(m, n):
    a, b, c, d, e, f = m
    aa, bb, cc, dd, ee, ff = n
    return (a*aa+c*bb, b*aa+d*bb, a*cc+c*dd, b*cc+d*dd, a*ee+c*ff+e, b*ee+d*ff+f)


def bounds_rect(args, matrix):
    x, y, w, h = map(float, args)
    a, b, c, d, e, f = matrix
    points = [(a*xx+c*yy+e, b*xx+d*yy+f) for xx, yy in ((x, y), (x+w, y), (x, y+h), (x+w, y+h))]
    require(abs(b) < 1e-8 and abs(c) < 1e-8, 'Non-axis-aligned rectangle clip needs a different proof')
    return [min(p[0] for p in points), min(p[1] for p in points), max(p[0] for p in points), max(p[1] for p in points)]


def intersect(a, b):
    v = [max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])]
    require(v[0] <= v[2] and v[1] <= v[3], 'Disjoint active clip')
    return v


def inside(inner, outer, tol=.02):
    return inner[0] >= outer[0]-tol and inner[1] >= outer[1]-tol and inner[2] <= outer[2]+tol and inner[3] <= outer[3]+tol


def verify_clipped_vector_ops(ops, allowed, page_box):
    """Every paint must be contained by an explicit rectangular active clip.

    No Do/text/shading/inline images, non-rectangular clipping paths or state
    underflow are accepted. The original paths can extend beyond their viewport;
    effective paint cannot. This does NOT use raw path bbox as a deletion rule.
    """
    matrix = (1., 0., 0., 1., 0., 0.)
    clip = list(page_box)
    stack = []
    path_rects = []
    nonrect = False
    pending_clip = None
    paints = []
    endings = (b'n', b'S', b's', b'f', b'f*', b'F', b'B', b'B*', b'b', b'b*')
    forbidden = (b'Do', b'BI', b'ID', b'EI', b'sh', b'BT', b'Tf', b'Tj', b'TJ', b"'", b'"')
    for i, (args, op) in enumerate(ops):
        require(op not in forbidden, 'Donor is not self-contained outlined vector paths: ' + str(op))
        if op == b'q':
            stack.append((matrix, clip[:]))
        elif op == b'Q':
            require(bool(stack) and not path_rects and not nonrect and pending_clip is None, 'Unbalanced donor/path graphics state')
            matrix, clip = stack.pop()
        elif op == b'cm':
            vals = tuple(map(float, args))
            require(len(vals) == 6 and all(math.isfinite(x) for x in vals), 'Invalid CTM')
            matrix = multiply(matrix, vals)
        elif op == b're':
            path_rects.append(bounds_rect(args, matrix))
        elif op in (b'm', b'l', b'c', b'v', b'y', b'h'):
            nonrect = True
        elif op in (b'W', b'W*'):
            require(not nonrect and len(path_rects) == 1 and pending_clip is None, 'Unknown/nonrectangular donor clipping path')
            pending_clip = path_rects[0]
        elif op in endings:
            # Clipping begins at the path-ending operator. A paint-and-clip
            # combination is forbidden, so paint proof cannot silently borrow a
            # clip which did not yet constrain that paint.
            if op != b'n':
                require(pending_clip is None, 'Paint and clip in one path unsupported')
                require(inside(clip, allowed), 'Donor paints without an original-frame-bounded clip')
                paints.append({'operator': i, 'effectiveClipPt': clip[:]})
            if pending_clip is not None:
                clip = intersect(clip, pending_clip)
            path_rects, nonrect, pending_clip = [], False, None
    require(not stack and not path_rects and not nonrect and pending_clip is None and paints, 'Incomplete/empty vector donor')
    return {'vectorOnly': True, 'allPaintExplicitlyFrameClipped': True, 'framePt': allowed,
            'paintCount': len(paints), 'paintEffectiveClips': paints}


def donor_proof(reader, source, frame):
    require(len(reader.pages) == 1, 'Donor must be one page')
    page = reader.pages[0]
    for key in ('/MediaBox', '/CropBox', '/Rotate'):
        require(list(page.get(key, [])) == list(source.get(key, [])) if key != '/Rotate' else int(page.get(key, 0)) == int(source.get(key, 0)) == 0,
                'Donor/source page box or rotation differs')
    require(not page.get('/Annots'), 'Donor has annotations')
    resources = proof.obj(page.get('/Resources', DictionaryObject()))
    require(not proof.obj(resources.get('/XObject', DictionaryObject())), 'Donor has XObject resources')
    require(not proof.obj(resources.get('/Font', DictionaryObject())), 'Outlined donor unexpectedly uses physical fonts')
    allowed = [frame[0]*.75, 540-(frame[1]+frame[3])*.75, (frame[0]+frame[2])*.75, 540-frame[1]*.75]
    return verify_clipped_vector_ops(ContentStream(page.get_contents(), reader).operations, allowed, [0, 0, 960, 540])


def locked_removal(page, reader, row, qualification):
    start, end = SPANS[(row['lessonNo'], row['page'])]
    require(qualification['candidateInclusiveSpan'] == [start, end], 'Candidate span pin mismatch')
    cs, fonts, glyphs, whole = proof.page_model(page, reader)
    require(sha(page.get_contents().get_data()) == row['contentDecodedSha256'], 'Page content pin mismatch')
    ops = cs.operations
    actual = []
    stack = []
    for i, (args, op) in enumerate(ops):
        if op == b'q':
            stack.append(i)
        elif op == b'Q':
            require(bool(stack), 'Original q/Q underflow')
            first = stack.pop()
            if start <= first <= end and len(stack) == 1:
                sub = ContentStream(None, None)
                sub.operations = ops[first:i+1]
                actual.append({'start': first, 'end': i, 'operationsSha256': sha(sub.get_data()),
                               'individuallyBalancedQ': True, 'individuallyBalancedText': True,
                               'noPendingPathAtGroupEnd': True})
    require(not stack and actual == qualification['exactDirectSiblingGroups'], 'Locked direct q/Q diagram groups changed')
    require(actual[0]['start'] == start and actual[-1]['end'] == end and all(b['start'] == a['end']+1 for a, b in zip(actual, actual[1:])), 'Candidate range not an exact continuous group union')
    removed = ''.join(g['char'] for g in glyphs if start <= g['op'] <= end)
    require(removed == qualification['removedNativeGlyphText'] and '参考答案' not in removed and '题目' not in removed, 'Diagram/native-body boundary differs')
    require(not any(op in (b'Do', b'BI', b'ID', b'EI') for _, op in ops[start:end+1]), 'Original diagram has unproven XObjects')
    retain = [{k: v for k, v in g.items() if k != 'op'} for g in glyphs if not start <= g['op'] <= end]
    modified = ContentStream(None, None)
    modified.operations = ops[:start] + ops[end+1:]
    got, text = proof.glyph_model(modified, fonts)
    require([{k: v for k, v in g.items() if k != 'op'} for g in got] == retain, 'Retained native glyph raw bytes/font state changed')
    require(text == qualification['retainedBeforeNativeText'] + qualification['retainedAfterNativeText'], 'Retained native text differs')
    return modified, {'spanInclusive': [start, end], 'groups': actual, 'removedNativeText': removed,
                      'retainedNativeTextSha256': sha(text.encode('utf8')), 'retainedGlyphCount': len(retain)}, retain


def original_svg_overlay(row, qualification):
    pic = qualification['completeOriginalPptxSvg']
    source = regular(Path(pic['extractedPath']))
    require(file_sha(source) == pic['svgSha256'] and pic == row['pictures'][0], 'Original PPT SVG provenance mismatch')
    b = source.read_bytes()
    root = E.fromstring(b, E.XMLParser(resolve_entities=False, no_network=True, remove_blank_text=False))
    require(root.get('viewBox') == pic['viewBox'] and not pic['crop'], 'Original SVG viewport changed')
    forbidden = ('image', 'use', 'text', 'script', 'foreignObject', 'style')
    require(not any(root.findall('.//{' + SVG + '}' + tag) for tag in forbidden), 'SVG is not already self-contained outlined vector paths')
    require(not any(k.endswith('href') for e in root.iter() for k in e.attrib), 'External or fragment SVG references forbidden')
    frame = [v / 9525 for v in pic['frameEMU']]
    require(frame == pic['frame1280px'], 'Original EMU placement changed')
    placed = copy.deepcopy(root)
    for key, value in zip(('x', 'y', 'width', 'height'), frame):
        placed.set(key, repr(value))
    placed.set('preserveAspectRatio', 'xMidYMid meet')
    require([E.tostring(e, method='c14n') for e in root] == [E.tostring(e, method='c14n') for e in placed], 'An original diagram descendant changed')
    outer = E.Element('{' + SVG + '}svg', nsmap={None: SVG}, width='1280', height='720', viewBox='0 0 1280 720')
    defs = E.SubElement(outer, '{' + SVG + '}defs')
    clip = E.SubElement(defs, '{' + SVG + '}clipPath', id='original-ppt-picture-frame', clipPathUnits='userSpaceOnUse')
    E.SubElement(clip, '{' + SVG + '}rect', **{k: repr(v) for k, v in zip(('x', 'y', 'width', 'height'), frame)})
    wrapper = E.SubElement(outer, '{' + SVG + '}g', **{'clip-path': 'url(#original-ppt-picture-frame)'})
    wrapper.append(placed)
    return E.tostring(outer, encoding='UTF-8', xml_declaration=True), frame


CHROME_JS = r'''
import fs from 'node:fs/promises';import{createRequire}from'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__layout__.cjs');
const{chromium}=require('playwright');const j=JSON.parse(await fs.readFile(process.argv[1],'utf8'));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking','--disable-sync','--disable-extensions']});
try{const p=await browser.newPage({viewport:{width:1280,height:720}});await p.route('**/*',r=>r.abort());
const svg=await fs.readFile(j.svg,'utf8');await p.setContent(`<html><head><meta charset="utf-8"><style>@page{size:1280px 720px;margin:0}html,body{margin:0;padding:0;width:1280px;height:720px;background:transparent}svg{display:block}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${svg}</body></html>`);
await p.evaluate(()=>document.fonts.ready);const out=await p.pdf({width:'1280px',height:'720px',preferCSSPageSize:true,printBackground:true,margin:{top:0,right:0,bottom:0,left:0},tagged:false});await fs.writeFile(j.pdf,out,{flag:'wx'});
}finally{await browser.close();}
'''


def embedded_mp4_ledger(reader):
    seen, records = set(), []
    def walk(value):
        value = proof.obj(value)
        if isinstance(value, (dict, list)):
            if id(value) in seen:
                return
            seen.add(id(value))
        if isinstance(value, StreamObject):
            b = value.get_data()
            if b'ftyp' in b[:64] or str(value.get('/Subtype', '')) in ('/video#2Fmp4', '/video/mp4'):
                records.append({'decodedSha256': sha(b), 'bytes': len(b), **proof.stream_hashes(value)})
        if isinstance(value, dict):
            for k, child in value.items():
                if k != '/P':
                    walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)
    walk(reader.trailer['/Root'])
    return sorted(records, key=lambda r: (r['decodedSha256'], r['bytes']))


def source_font_ledger(reader):
    result = []
    for i, page in enumerate(reader.pages, 1):
        resources = proof.obj(page.get('/Resources', DictionaryObject()))
        fonts = proof.obj(resources.get('/Font', DictionaryObject()))
        result.append({'page': i, 'fonts': [{'name': str(k), 'baseFont': str(proof.obj(v).get('/BaseFont', '')),
            'subtype': str(proof.obj(v).get('/Subtype', '')), 'semanticSha256': proof.fingerprint(v)}
            for k, v in sorted(fonts.items(), key=lambda x: str(x[0]))]})
    return result


def render_png(pdf, page, prefix):
    target = Path(str(prefix) + '.png')
    require(not target.exists(), 'Never overwrite a QA render')
    subprocess.run([str(POPPLER), '-f', str(page), '-l', str(page), '-singlefile', '-scale-to-x', '1280',
                    '-scale-to-y', '720', '-png', str(pdf), str(prefix)], check=True, capture_output=True)
    regular(target)
    require(Image.open(target).size == (1280, 720), 'Unexpected PNG canvas')
    return target


def png_difference(before, after, row, qualification):
    a, b = Image.open(before).convert('RGB'), Image.open(after).convert('RGB')
    diff = ImageChops.difference(a, b)
    boxes = []
    # All locked sibling prefix clips are in the original global 4000x2250
    # Chromium coordinates (proved by the pinned original page's initial CTM).
    for group in row['qGroupsDepthAtMost3']:
        s, e = qualification['candidateInclusiveSpan']
        if group['depth'] == 2 and s <= group['start'] <= e:
            x, y, w, h = group['rectangles'][0]['args']
            boxes.append([x*.32, y*.32, (x+w)*.32, (y+h)*.32])
    frame = qualification['completeOriginalPptxSvg']['frame1280px']
    boxes.append([frame[0], frame[1], frame[0]+frame[2], frame[1]+frame[3]])
    # Integer antialiasing envelope is explicit, narrow, and recorded.
    allowed = [[math.floor(x)-2, math.floor(y)-2, math.ceil(xx)+2, math.ceil(yy)+2] for x, y, xx, yy in boxes]
    changed = outside = 0
    for y in range(720):
        for x in range(1280):
            if diff.getpixel((x, y)) != (0, 0, 0):
                changed += 1
                if not any(l <= x <= r and t <= y <= b for l, t, r, b in allowed):
                    outside += 1
    require(outside == 0, 'Source PNG comparison found changes outside locked old/new diagram clips')
    return {'originalPng': str(before), 'originalPngSha256': file_sha(before), 'candidatePng': str(after),
            'candidatePngSha256': file_sha(after), 'changedPixels': changed, 'changedOutsideDiagramEnvelope': outside,
            'allowedOldClipsAndNewFrameWith2pxAntialiasEnvelope': allowed, 'humanViewed': False}


def preflight():
    require((REPO/'tmp').resolve() == FIXED_TMP_REAL, 'Configured private tmp junction changed')
    require(WORK.is_dir() and not WORK.is_symlink() and WORK.resolve() == FIXED_TMP_REAL/'physics_courseware_layout_revision_20261024', 'Private revision root is aliased')
    require(PI_ROOT.resolve() == FIXED_TMP_REAL/'physics_teacher_voice_full_2ab_pi_20261024', 'Voice input root is aliased')
    require(file_sha(REPO/'tools/patch_vector_pdf_fragments.py') == HELPER_SHA, 'Strict proof helper changed')
    for rel, h in PINS.items():
        regular(WORK/rel)
        require(file_sha(WORK/rel) == h, 'Authorization/backup/probe SHA changed: ' + rel)
    require(file_sha(PI_ROOT/'production_plan.json') == PLAN_SHA, 'Frozen pi plan changed')
    receipt = json.loads((WORK/'BACKUP_RECEIPT.json').read_bytes())
    probe = json.loads((WORK/'probes/eight_page_operator_probe.json').read_bytes())
    qual = json.loads((WORK/'probes/eight_page_span_qualification.json').read_bytes())
    require({(p['lessonNo'], p['page']) for p in probe['pages']} == set(SPANS) and len(probe['pages']) == 8, 'Probe scope differs')
    require({(p['lessonNo'], p['page']) for p in qual['pages']} == set(SPANS) and len(qual['pages']) == 8, 'Qualification scope differs')
    all_inputs, source_ledgers, voices = {}, {}, {}
    require([r['lessonNo'] for r in receipt['lessons']] == [1, 2, 3, 4], 'Exact four-lesson scope differs')
    for lesson in receipt['lessons']:
        backup = Path(lesson['backup'])
        expected_backup = WORK/'backups/大学物理A'/Path(lesson['source']).name
        require(backup.resolve() == expected_backup.resolve(), 'Backup directory not exact')
        source_ledgers[lesson['lessonNo']] = tree_ledger(backup)
        wanted = {r['relative'].replace('\\', '/'): r['sha256'] for r in lesson['files']}
        require(source_ledgers[lesson['lessonNo']] == wanted, 'Original 112-file backup closure changed')
        for name, rec in lesson['sourceHashes'].items():
            for p in (backup/name, Path(rec['path'])):
                regular(p)
                require(file_sha(p) == rec['sha256'], 'Five-source mismatch: ' + str(p))
                all_inputs[p] = rec['sha256']
        voice = PI_ROOT/'dawua'/f'lesson{lesson["lessonNo"]:02d}'
        for p in voice.rglob('*'):
            if p.is_file() and (p.suffix.lower() == '.wav' or p.name in ('voice_state.json', 'script.json', 'narration_review.json')):
                regular(p)
                voices[p] = file_sha(p)
        require(any(p.name == 'voice_state.json' for p in voices if p.parent == voice), 'Completed source voice checkpoint missing')
    return receipt, probe, qual, all_inputs, source_ledgers, voices


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--authoring-authorized', action='store_true', help='Only after root successfully ran the required PDF artifact-edit marker')
    ap.add_argument('--attempt', default='original-svg-001')
    args = ap.parse_args()
    require(args.authoring_authorized, 'No authoring: root artifact marker and explicit --authoring-authorized are required')
    require(re.fullmatch(r'[a-z][a-z0-9_-]{0,30}', args.attempt) is not None, 'Invalid private attempt ID')
    receipt, probe, qual, all_inputs, source_ledgers, voices = preflight()
    safe_directory(WORK, 'candidates', create=True)
    target_root = WORK/'candidates'/args.attempt
    require(not target_root.exists() and not target_root.is_symlink(), 'Never reuse/overwrite an attempt')
    safe_directory(WORK, 'candidates/' + args.attempt, create=True)
    pages = {(p['lessonNo'], p['page']): p for p in probe['pages']}
    qualifications = {(p['lessonNo'], p['page']): p for p in qual['pages']}
    result = {'schemaVersion': 1, 'kind': 'private_original_svg_layout_candidates', 'status': 'candidate_created_not_visually_reviewed',
        'callerAffirmedArtifactEditMarker': True, 'authorizationAndEvidenceSha256': PINS, 'basePlanSha256': PLAN_SHA,
        'proofHelperSha256': HELPER_SHA, 'publicWrites': 0, 'ttsCalls': 0, 'pptxMdNotesWrites': 0,
        'visualReviewPassed': False, 'publicationAllowed': False, 'lessons': []}
    for lesson in receipt['lessons']:
        number = lesson['lessonNo']
        pdf = Path(lesson['backup'])/'lesson.pdf'
        reader = PdfReader(pdf)
        require(not reader.is_encrypted, 'Encrypted source unsupported')
        original_resources = proof.resource_streams(reader)
        annotations = proof.annotation_proof(reader)
        names = proof.fingerprint(reader.trailer['/Root'].get('/Names', DictionaryObject()))
        mp4 = embedded_mp4_ledger(reader)
        old_streams = [proof.page_streams(p) for p in reader.pages]
        resource_fps = [proof.fingerprint(p.get('/Resources', DictionaryObject())) for p in reader.pages]
        font_ledger = source_font_ledger(reader)
        writer = PdfWriter()
        writer.clone_document_from_reader(reader)
        folder = safe_directory(WORK, 'candidates/' + args.attempt + f'/A{number:02d}', create=True)
        records, wanted_glyphs, donor_readers = [], {}, []
        for key in sorted(k for k in SPANS if k[0] == number):
            row, q = pages[key], qualifications[key]
            pno = key[1]
            require(file_sha(pdf) == row['pdfSha256'], 'Source PDF differs from original probe')
            require(list(reader.pages[pno-1].mediabox) == [0, 0, 960, 540], 'Original page canvas differs')
            original_ops = ContentStream(reader.pages[pno-1].get_contents(), reader).operations
            require(original_ops[0][1] == b'q' and original_ops[1][1] == b'cm' and list(map(float, original_ops[1][0])) == [.23999999, 0., 0., -.23999999, 0., 540.], 'PNG envelope coordinate basis changed')
            modified, removal, retained = locked_removal(reader.pages[pno-1], reader, row, q)
            wanted_glyphs[pno] = retained
            overlay_svg, frame = original_svg_overlay(row, q)
            svg_file, donor_file = folder/f'p{pno:02d}-original-picture-overlay.svg', folder/f'p{pno:02d}-vector-donor.pdf'
            exclusive(svg_file, overlay_svg)
            job = folder/f'p{pno:02d}-donor-job.json'
            save(job, {'svg': str(svg_file), 'pdf': str(donor_file)})
            subprocess.run([str(NODE), '--input-type=module', '-e', CHROME_JS, str(job)], cwd=REPO, check=True, capture_output=True)
            regular(donor_file)
            donor = PdfReader(donor_file)
            donor_readers.append(donor)
            vector_gate = donor_proof(donor, reader.pages[pno-1], frame)
            page = writer.pages[pno-1]
            stream = DecodedStreamObject()
            stream.set_data(modified.get_data())
            page[NameObject('/Contents')] = writer._add_object(stream)
            proof.isolated_resources(page)
            annots = page.raw_get('/Annots') if '/Annots' in page else None
            page.merge_page(donor.pages[0], over=True, expand=False)
            if annots is not None:
                page[NameObject('/Annots')] = annots
            records.append({'page': pno, 'sourceCompleteSvgSha256': q['completeOriginalPptxSvg']['svgSha256'],
                'originalFrameEMU': q['completeOriginalPptxSvg']['frameEMU'], 'originalViewBox': q['completeOriginalPptxSvg']['viewBox'],
                'overlaySvgSha256': file_sha(svg_file), 'donorSha256': file_sha(donor_file), 'vectorDonor': vector_gate, 'removal': removal})
        output = folder/'lesson.pdf'
        # Byte write is exclusive and exists only under this fresh private attempt.
        with output.open('xb') as fh:
            writer.write(fh)
        regular(output)
        reread = PdfReader(output)
        require(len(reread.pages) == len(reader.pages), 'Page count changed')
        targets = set(wanted_glyphs)
        for i, page in enumerate(reread.pages, 1):
            require(list(page.mediabox) == list(reader.pages[i-1].mediabox), 'Page box changed')
            if i not in targets:
                require(proof.page_streams(page) == old_streams[i-1], 'Non-target raw/decoded contents changed')
                require(proof.fingerprint(page.get('/Resources', DictionaryObject())) == resource_fps[i-1], 'Non-target resource dictionary changed')
            else:
                glyphs = proof.page_model(page, reread)[2]
                require([{k: v for k, v in g.items() if k != 'op'} for g in glyphs] == wanted_glyphs[i], 'Written candidate native glyph bytes/font state changed')
        require(proof.annotation_proof(reread) == annotations, 'Any annotation/media activation/rect changed')
        require(proof.fingerprint(reread.trailer['/Root'].get('/Names', DictionaryObject())) == names, 'Catalog Names changed')
        require(embedded_mp4_ledger(reread) == mp4, 'Embedded MP4 bytes changed')
        before, after = proof.stream_counter(original_resources), proof.stream_counter(proof.resource_streams(reread))
        require(not any(after[k] < count for k, count in before.items()), 'Original font/media/resource stream lost or changed')
        # The donor is outlined and adds no font. Every original physical font
        # object remains identical in every page, including changed pages.
        require(source_font_ledger(reread) == font_ledger, 'Original physical font dictionaries changed')
        for rec in records:
            pno = rec['page']
            original_png = render_png(pdf, pno, folder/f'p{pno:02d}-source')
            candidate_png = render_png(output, pno, folder/f'p{pno:02d}-candidate')
            rec['sourcePngComparison'] = png_difference(original_png, candidate_png, pages[(number, pno)], qualifications[(number, pno)])
        result['lessons'].append({'lessonNo': number, 'sourcePdf': str(pdf), 'sourcePdfSha256': file_sha(pdf),
            'candidatePdf': str(output), 'candidatePdfSha256': file_sha(output), 'pageCount': len(reader.pages),
            'targetPages': sorted(targets), 'nonTargetContentsResourcesIdentical': True, 'nativeGlyphBytesAndPhysicalFontsPreserved': True,
            'allAnnotationsCatalogNamesAndEmbeddedMp4Preserved': True, 'sourceFonts': font_ledger, 'originalEmbeddedMp4': mp4,
            'pages': records})
    # Recheck *all* original materials after the entire four-lesson operation.
    for p, h in {**all_inputs, **voices}.items():
        regular(p)
        require(file_sha(p) == h, 'Source or completed voice changed during authoring: ' + str(p))
    for lesson in receipt['lessons']:
        require(tree_ledger(Path(lesson['backup'])) == source_ledgers[lesson['lessonNo']], 'Original 112-file closure changed')
    for rel, h in PINS.items():
        require(file_sha(WORK/rel) == h, 'Pinned authority/evidence changed during authoring')
    require(file_sha(PI_ROOT/'production_plan.json') == PLAN_SHA, 'Original production plan changed')
    result['preservedVoiceFiles'] = [{'path': str(p), 'sha256': h} for p, h in sorted(voices.items(), key=lambda x: str(x[0]))]
    result['limitations'] = ['No person has visually reviewed these candidates or PNGs in this tool.',
        'Structural/vector/native/media/PNG-envelope checks are not a visual or ASR approval.',
        'Existing visual holds remain active; new source plan and actual revised full-video QA are required before publication.',
        'Only these private PDF candidates are authored. Original MD/PPT/notes/source assets/audio/plan/evidence are untouched.']
    report_path = target_root/'CANDIDATE_STRUCTURAL_REPORT.json'
    save(report_path, result)
    print(str(report_path), file_sha(report_path))


if __name__ == '__main__':
    main()
