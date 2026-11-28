"""Private A01/A02/A04 late-caption candidate author; no production execution.

Import and default preflight never create files. The actual CURRENT dual-backup
receipt is bound to root's actual separately staged evidence. Only a separately
reviewed explicit --authoring-authorized command,
immediately after the PDF edit marker, can create this one fresh private attempt.
No source, production plan, hold, audio, index or public deliverable is written.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import importlib.util
import io
import json
import math
import os
import posixpath
import re
import stat
import subprocess
import sys
import zipfile
from pathlib import Path

sys.dont_write_bytecode = True
from lxml import etree as E
from PIL import Image
import numpy as np
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, DecodedStreamObject, DictionaryObject, NameObject, StreamObject

REPO = Path(__file__).resolve().parent.parent
WORK = REPO / 'tmp/physics_courseware_layout_revision_20261024'
MATERIAL = WORK / 'amendments/A01_A02_A04_complete_diagrams_20261025'
ATTEMPT = 'a01-a02-a04-complete-diagrams-001'
OUTPUT = WORK / 'candidates' / ATTEMPT
RECEIPT_FILE = MATERIAL / 'BASELINE_BACKUP_RECEIPT.json'
# Actual stage completed independently; no caller-selected path/hash is allowed.
# Binding this evidence does NOT authorize executing this tool or editing sources.
ACTUAL_BACKUP_RECEIPT_SHA256 = 'b7073c0f5e3d7e13e5b428cff3aaf8e3d63798fda91b6e55d6924fd7d1832148'
SVG = 'http://www.w3.org/2000/svg'
CORES = ('lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf')
SCOPE = {
    1: {'name': '01_绪论与质点运动描述基础', 'pages': 31,
        'targets': [18, 22, 25], 'carry': [14, 16, 28],
        'pdf': '00f20d0e50a0026102075229a27e032d87add020053f5e08153e1438ff96e1ba'},
    2: {'name': '02_位移、速度与加速度', 'pages': 34,
        'targets': [17, 19, 21, 25], 'carry': [13, 28],
        'pdf': '8b4ed404a658eb006874c17c9ebcccd30340d8817f759744f9a70428cd75f236'},
    4: {'name': '04_牛顿运动定律与受力分析', 'pages': 34,
        'targets': [13, 15], 'carry': [19],
        'pdf': 'bc6267914dd31bc4c527a56b1df92532df8fb1f3e10b7dc37441e83bb6b6e3b0'},
}
PUBLIC = Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
SOURCE_PARENT = PUBLIC / '大学物理A和B/大学物理A'
PUBLIC_INDEX_FILES = (
    PUBLIC / '大学物理1和2/大学物理2/教学视频_课次索引.md',
    PUBLIC / '大学物理A和B/大学物理A/教学视频_课次索引.md',
    PUBLIC / '大学物理A和B/大学物理B/教学视频_课次索引.md',
    PUBLIC / '大学物理2AB_教学视频总索引.md',
)
REFS = {
 'a02Probe': ('amendments/A02_complete_diagrams_20261025/probes/current-8b-001/structural_probe.json', 'ec6f152c0cc82acb707a467463c0f7e6b2c08315bdba19224c8b059f3ef87f2a'),
 'a02Qualification': ('amendments/A02_complete_diagrams_20261025/probes/current-8b-001/span_qualification.json', '6f81bf965e404e51fc85c53e7561594d918240ec6bc94ab8686d17ca4367999f'),
 'a02Scope': ('amendments/A02_complete_diagrams_20261025/probes/current-8b-001/ADDITIONAL_SCOPE_SEED.json', 'ea621463dec0143dbe819f51d5908f91155467b5f44a76bda1fda59df5ba0451'),
 'a14Probe': ('amendments/A01_A04_complete_diagrams_20261025/probes/current-canonicals-001/structural_probe.json', '49f36a38ceacfb4b2cdccb76256e211035994a086dc915bc3b1e97c4c3ae4159'),
 'a14Qualification': ('amendments/A01_A04_complete_diagrams_20261025/probes/current-canonicals-001/span_qualification.json', '440c3f2c73aaa611d1fa2085ec0b7ef9422a330fb9bbc12f38b6479ec9f1d838'),
 'a01Scope': ('amendments/A01_A04_complete_diagrams_20261025/probes/current-canonicals-001/A01/ADDITIONAL_SCOPE_SEED.json', 'e8c36d772513bffe38bac90d7ac166d19c507a25024b65c0fa413cf15fd4a8db'),
 'a04Scope': ('amendments/A01_A04_complete_diagrams_20261025/probes/current-canonicals-001/A04/ADDITIONAL_SCOPE_SEED.json', '9b9d51b8f5062790506423096986a02ba5d640c2aa92dc23aaa31790460dcac3'),
 'authorization': ('USER_AUTHORIZATION.json', '6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8'),
}
PINS = {
 'tools/stage_physics_complete_diagrams_materials.mjs': 'aa3df81fbde44e306491ad3620d9c2ea62518b460ebce31623d30b784a00aea5',
 'tools/patch_vector_pdf_fragments.py': 'a38830e713dfe620121e4d910a542c2f1fbf33045805c7b86648faf7fe0c9c5f',
 'tools/integrate_physics_pptx_media.py': '4cf46f10559ebf206d4ad4b8234bdac40c60b68910f176c7290fc8e446ece2fe',
 'tools/repair_physics_a_layout_candidates.py': '2ea6bbfbb2876826235d9dcfee21d6c68a0e514a2300d9da2b7bd18b24d0261b',
 'tools/repair_remaining_physics_layout_candidates.py': '4ff2d32410649829f03772efc8131d96e1848c44c7f151706afd369fa06f293f',
 'tools/repair_remaining_physics_layout_candidates_v2.py': '7e2a82f44de9cc4b0ebec3a6451dce55b4af2ff6a8749416fdab0eddba37de41',
 'tools/physics_form_vector_donor.py': 'd34b297ff9dd71e2881b84cfa54aa4f3c923f3743fc913fd9d2f391cb497d71a',
 'tools/normalize_physics_pptx_xml.py': '1a108ca7996ef9e9d7784c779a3abb632fcacc2c102e933f75d673484cbf1de4',
 'tmp/physics_courseware_layout_revision_20261024/probes/probe_remaining_pdf_graphics.py': '43918dccaffbae635d448762a40db2079afe6d96a8ed251f56adc047cdf9b621',
 'tmp/physics_courseware_layout_revision_20261024/amendments/A02_complete_diagrams_20261025/qualify_current_a02_complete_diagrams.py': 'd7f38eab5484bcd1d94947c362c87a6310b44db09b2d46b2efd6a30a38e7117b',
 'tmp/physics_courseware_layout_revision_20261024/amendments/A01_A04_complete_diagrams_20261025/qualify_current_a01_a04_complete_diagrams.py': 'e0ed87900b1f41579c082716cc68da6d7d9e049a477f479ff349d60f3a15bb91',
}


def need(ok, message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def json_bytes(value):
    def convert(v):
        if isinstance(v, bytes): return {'bytesHex': v.hex()}
        if isinstance(v, dict): return {str(k): convert(x) for k, x in v.items()}
        if isinstance(v, (list, tuple)): return [convert(x) for x in v]
        return v
    return (json.dumps(convert(value), ensure_ascii=False, sort_keys=True,
                       indent=2, allow_nan=False) + '\n').encode('utf8')


def digest_valid(value):
    return isinstance(value, str) and re.fullmatch('[0-9a-f]{64}', value) is not None


def safe_relative(value):
    need(isinstance(value, str) and value and '\\' not in value and
         not any(ord(c) < 32 for c in value) and not any(c in value for c in ':?#%') and
         all(p not in ('', '.', '..') for p in value.split('/')), 'Unsafe relative path')
    return value


def exact_directory(path, anchor):
    path, anchor = Path(path), Path(anchor)
    need(path.is_absolute() and path.is_relative_to(anchor) and anchor.is_dir() and
         not anchor.is_symlink(), 'Invalid directory anchor')
    resolved = anchor.resolve()
    current = anchor
    for part in path.relative_to(anchor).parts:
        need(part not in ('.', '..'), 'Unsafe directory suffix')
        current = current / part
        need(current.is_dir() and not current.is_symlink() and
             current.resolve() == resolved.joinpath(*current.relative_to(anchor).parts),
             'Directory junction/symlink/absence: ' + str(current))
    return path


def independent(path):
    path = Path(path)
    st = path.lstat()
    need(stat.S_ISREG(st.st_mode) and not path.is_symlink() and st.st_nlink == 1,
         'Independent regular nlink1 required: ' + str(path))
    return st


def read_exact(path, expected, pins, size=None):
    path = Path(path)
    need(digest_valid(expected), 'Unfinalized SHA binding')
    anchors = [WORK, REPO / 'tools', SOURCE_PARENT,
               REPO / 'tmp/physics_teacher_voice_full_2ab_pi_20261024',
               REPO / 'tmp/physics_teacher_voice_full_2ab_layout_20261024',
               REPO / 'tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025',
               REPO / 'tmp/physics_teacher_voice_full_2ab_20261024',
               REPO / 'tmp/physics_teacher_voice_20261022',
               REPO / 'tmp/physics_teacher_voice_20261023']
    anchors += [p.resolve() for p in anchors]
    # Only these four precise current indexes may be read outside fixed A
    # sources; PUBLIC is NOT otherwise an allowed arbitrary file root.
    anchor = PUBLIC if path in PUBLIC_INDEX_FILES else next((p for p in anchors if path.is_relative_to(p)), None)
    need(anchor is not None, 'Input escaped fixed evidence/source roots')
    exact_directory(path.parent, anchor)
    st = independent(path)
    raw = path.read_bytes()
    need(sha(raw) == expected and (size is None or st.st_size == size), 'Input SHA/size changed: ' + str(path))
    need(path not in pins or pins[path] == expected, 'Conflicting pinned SHA')
    pins[path] = expected
    return raw


def helpers():
    # Validate BEFORE importing any old helper. Imports perform no authoring.
    for rel, digest in PINS.items():
        need(sha((REPO / rel).read_bytes()) == digest, 'Frozen pure helper drift: ' + rel)
    def load(rel, name):
        spec = importlib.util.spec_from_file_location(name, REPO / rel)
        module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
        return module
    q2 = load(next(k for k in PINS if k.endswith('qualify_current_a02_complete_diagrams.py')), 'late_q2')
    q14 = load(next(k for k in PINS if k.endswith('qualify_current_a01_a04_complete_diagrams.py')), 'late_q14')
    original = load('tools/repair_physics_a_layout_candidates.py', 'late_original')
    v2 = load('tools/repair_remaining_physics_layout_candidates_v2.py', 'late_v2')
    vector = load('tools/physics_form_vector_donor.py', 'late_donor_vector')
    return {'q2': q2, 'q14': q14, 'proof': q2.p.proof, 'v': q2.v,
            'v2': v2, 'original': original, 'vector': vector, 'ppt': q2.p}


def validate_receipt(receipt):
    need(type(receipt.get('schemaVersion')) is int and receipt.get('schemaVersion') == 1 and
         receipt.get('kind') == 'a01_a02_a04_complete_diagrams_current_dual_backup', 'Wrong three-course current backup')
    need(Path(receipt['materialRoot']) == MATERIAL and receipt.get('canonicalFilesChanged') is False and
         receipt.get('reviewApprovalsCreated') is False and receipt.get('workerOrTtsStarted') is False,
         'Stage is not the fixed non-authoring material snapshot')
    tool = receipt['stageTool']
    need(Path(tool['path']) == REPO / 'tools/stage_physics_complete_diagrams_materials.mjs' and
         tool['sha256'] == PINS['tools/stage_physics_complete_diagrams_materials.mjs'], 'Wrong reviewed stage tool')
    rows = receipt.get('lessons')
    need(isinstance(rows, list) and all(type(r.get('lessonNo')) is int for r in rows) and
         [r.get('lessonNo') for r in rows] == [1, 2, 4], 'Exact A01/A02/A04 ordered scope required')
    for row in rows:
        no = row['lessonNo']; scope = SCOPE[no]
        need(row.get('courseId') == 'dawua' and Path(row['sourceDirectory']) == SOURCE_PARENT / scope['name'] and
             row.get('currentPdfSha256') == scope['pdf'], 'Current lesson identity/PDF differs')
        for category, expected_count in (('materials', None), ('publicDeliverables', 0 if no == 2 else 5)):
            files = row.get(category)
            need(isinstance(files, list) and (expected_count is None or len(files) == expected_count), 'Wrong material/public closure')
            seen = set()
            for record in files:
                # Windows stage uses path.relative() separators. Normalize ONLY
                # this fixed staged relative field; roots/path relations remain exact.
                rel = safe_relative(record['relative'].replace('\\', '/')); key = rel.casefold()
                need(key not in seen and digest_valid(record['sha256']) and type(record['bytes']) is int and record['bytes'] > 0,
                     'Duplicate/invalid file record')
                seen.add(key)
                if category == 'materials':
                    need(rel in CORES or rel.startswith('assets/'), 'Material outside five cores/assets')
                    expected_source = Path(row['sourceDirectory']) / rel
                    suffix = 'materials/' + rel
                else:
                    need('/' not in rel, 'Public deliverable must be exact basename')
                    expected_source = Path(row['sourceDirectory']) / '教学视频' / rel
                    suffix = 'public-deliverables/' + rel
                need(Path(record['path']) == expected_source and
                     Path(record['backup']) == MATERIAL / f'backups/A{no:02d}' / suffix and
                     Path(record['staging']) == MATERIAL / f'staging/A{no:02d}' / suffix,
                     'Fixed copy/source paths differ')
            if category == 'materials':
                need(set(CORES) <= {r['relative'].replace('\\', '/') for r in files} and
                     next(r for r in files if r['relative'] == 'lesson.pdf')['sha256'] == scope['pdf'], 'Missing core/current PDF')
        # Stage must preserve the publication identity, not just list arbitrary five files.
        if no in (1, 4):
            proof = row.get('publicationReceipt')
            need(isinstance(proof, dict) and digest_valid(proof.get('sha256')) and isinstance(proof.get('path'), str),
                 'Published course requires its exact publication-receipt evidence')
        else:
            need(row.get('publicationReceipt') is None, 'Unpublished A02 must not invent a publication receipt')
    need(isinstance(receipt.get('protectedFiles'), list) and receipt['protectedFiles'], 'Protected upstream metadata ledger missing')
    protected = receipt['protectedFiles']; protected_paths = set()
    for record in protected:
        need(isinstance(record.get('path'), str) and Path(record['path']).is_absolute() and
             digest_valid(record.get('sha256')) and type(record.get('bytes')) is int and record['bytes'] > 0,
             'Invalid protected upstream record')
        key = record['path'].replace('\\', '/').casefold()
        need(key not in protected_paths, 'Duplicate protected upstream record'); protected_paths.add(key)
    for row in rows:
        ref = row.get('publicationReceipt')
        if ref is not None:
            need(any(Path(p['path']) == Path(ref['path']) and p['sha256'] == ref['sha256'] for p in protected),
                 'Published receipt must also be in exact protected ledger')
    return rows


def file_closure(root):
    exact_directory(root, WORK if root.is_relative_to(WORK) else SOURCE_PARENT)
    found = {}
    for p in sorted(root.rglob('*')):
        need(p.resolve() == root.resolve() / p.relative_to(root), 'Closure alias')
        if p.is_dir(): need(not p.is_symlink(), 'Closure directory link')
        else:
            st = independent(p)
            found[p.relative_to(root).as_posix()] = {'sha256': sha(p.read_bytes()), 'bytes': st.st_size}
    return found


def verify_closures(receipt, pins):
    rows = validate_receipt(receipt); inodes = set()
    for row in rows:
        no = row['lessonNo']; source = Path(row['sourceDirectory'])
        expected = {r['relative'].replace('\\', '/'): {'sha256': r['sha256'], 'bytes': r['bytes']} for r in row['materials']}
        # Source includes other teaching artifacts: only five cores + ALL assets belong to material closure.
        assets = file_closure(source / 'assets')
        actual = {n: {'sha256': sha((source / n).read_bytes()), 'bytes': (source / n).stat().st_size} for n in CORES}
        actual.update({'assets/' + n: f for n, f in assets.items()})
        need(actual == expected, 'Current five-core/assets closure changed')
        for tree in ('backups', 'staging'):
            need(file_closure(MATERIAL / tree / f'A{no:02d}/materials') == expected, 'Independent complete copy closure changed')
            expected_public = {r['relative'].replace('\\', '/'): {'sha256': r['sha256'], 'bytes': r['bytes']} for r in row['publicDeliverables']}
            public_dir = MATERIAL / tree / f'A{no:02d}/public-deliverables'
            if expected_public: need(file_closure(public_dir) == expected_public, 'Public-deliverable snapshot closure differs')
            elif public_dir.exists(): need(file_closure(public_dir) == {}, 'Unpublished A02 snapshot must be empty')
        for record in row['materials'] + row['publicDeliverables']:
            for key in ('path', 'backup', 'staging'):
                path = Path(record[key]); read_exact(path, record['sha256'], pins, record['bytes'])
                st = independent(path); identity = (st.st_dev, st.st_ino)
                need(st.st_ino != 0 and identity not in inodes, 'Source/backup/staging physical inode alias')
                inodes.add(identity)
        if row['publicDeliverables']:
            publication = json.loads(read_exact(Path(row['publicationReceipt']['path']), row['publicationReceipt']['sha256'], pins))
            # Receipts in the old pipeline list these actual five outputs by path/hash.
            all_records = []
            def collect(value):
                if isinstance(value, dict):
                    if isinstance(value.get('path'), str) and digest_valid(value.get('sha256')): all_records.append(value)
                    for x in value.values(): collect(x)
                elif isinstance(value, list):
                    for x in value: collect(x)
            collect(publication)
            for record in row['publicDeliverables']:
                need(any(Path(r['path']) == Path(record['path']) and r['sha256'] == record['sha256'] for r in all_records),
                     'Public snapshot is not bound to exact previous publication receipt')
    for record in receipt['protectedFiles']:
        read_exact(Path(record['path']), record['sha256'], pins, record['bytes'])
    return rows


def op_sha(operations):
    cs = ContentStream(None, None); cs.operations = operations
    return sha(cs.get_data())


def remove_span(page, reader, q, h):
    proof, v, q2 = h['proof'], h['v'], h['q2']
    need(q.get('status') == 'structurally_eligible_only_not_repair_approval' and q.get('errors') == [], 'Unqualified span')
    cs, fonts, glyphs, _ = proof.page_model(page, reader); start, end = q['candidateInclusiveSpan']
    need(sha(page.get_contents().get_data()) == q['contentDecodedSha256'] and op_sha(cs.operations) == q['allOperationsSha256'] and
         sha(json_bytes(glyphs)) == q['originalAllGlyphRecordsSha256'], 'Exact original contents/operators/glyphs changed')
    groups = q['exactDirectSiblingGroups']
    need(groups and groups[0]['start'] == start and groups[-1]['end'] == end and
         len({(g['depth'], g['parentStart']) for g in groups}) == 1 and
         all(a['end'] + 1 == b['start'] for a, b in zip(groups, groups[1:])), 'Not gap-free same-parent complete groups')
    for g in groups:
        block = cs.operations[g['start']:g['end'] + 1]
        need(op_sha(block) == g['operationsSha256'], 'Actual exact group SHA differs'); q2.audit_block(block)
    outside = cs.operations[:start] + cs.operations[end + 1:]
    retained = q2.strip_op([g for g in glyphs if not start <= g['op'] <= end])
    modified = ContentStream(None, None); modified.operations = outside
    need(op_sha(outside) == q['preservedOutsideOperationsSha256'] and
         sha(json_bytes(retained)) == q['retainedNativeGlyphRecordsSha256'] and
         q2.strip_op(proof.glyph_model(modified, fonts)[0]) == retained, 'Outside glyph/font/operator preservation failed')
    need(q['spanBoundaryGraphicsStateBefore'] == q['spanBoundaryGraphicsStateAfter'], 'Boundary state changed')
    envelopes = v.old_clip_envelopes(page, reader, {'candidate': {'groups': groups}})
    need(envelopes == q['oldClipEnvelopes'] and len(envelopes) == len(groups), 'Exact multi-group CTM/inherited-clip envelopes changed')
    return {'modified': modified, 'retained': retained, 'outside': outside, 'envelopes': envelopes}


def validate_svg_tree(raw, expected_sha, viewbox):
    need(sha(raw) == expected_sha and b'<!DOCTYPE' not in raw.upper() and b'<!ENTITY' not in raw.upper(), 'SVG byte/prolog drift')
    root = E.fromstring(raw, E.XMLParser(resolve_entities=False, no_network=True, remove_blank_text=False))
    need(root.tag == '{' + SVG + '}svg' and root.get('viewBox') == viewbox, 'SVG namespace/viewBox differs')
    forbidden = {'image', 'use', 'text', 'script', 'foreignObject', 'style', 'animate', 'set', 'animateTransform', 'a'}
    ids, refs = set(), []
    for n in root.iter():
        if not isinstance(n.tag, str): continue
        need(n.tag.startswith('{' + SVG + '}') and E.QName(n).localname not in forbidden, 'SVG contains external/active/unoutlined content')
        ident = n.get('id')
        if ident is not None:
            need(ident and ident not in ids, 'Duplicate/empty SVG id'); ids.add(ident)
        for key, value in n.attrib.items():
            local = E.QName(key).localname
            need(not local.lower().startswith('on') and local not in ('href', 'style') and
                 key != '{http://www.w3.org/XML/1998/namespace}base', 'SVG active/style/base/reference attribute forbidden')
            if re.search(r'url\s*\(', value, re.I):
                match = re.fullmatch(r'url\(#([A-Za-z_][A-Za-z0-9_.:-]*)\)', value)
                need(local == 'clip-path' and match is not None, 'Only exact existing local clip-path URLs are allowed')
                refs.append(match.group(1))
    need(all(r in ids for r in refs), 'Unresolved internal clip reference')
    for reference in refs:
        node = next(n for n in root.iter() if n.get('id') == reference)
        need(node.tag == '{' + SVG + '}clipPath', 'Internal clip reference is not a clipPath')
    return root, ids


def overlay_svg(raw, q):
    picture, variant = q['completeOriginalPptxPicture'], q['completeOriginalPptxSvg']
    need(picture['pictureIndex'] == q['diagramPictureIndex'] == 1 and q['diagramPictureIndexOneBased'] == 2 and
         not picture['crop'] and not picture['ancestorGroupTransforms'] and not picture['localTransform']['attributes'], 'Unsupported picture placement/crop/selection')
    root, ids = validate_svg_tree(raw, variant['sha256'], variant['viewBox'])
    frame = [v / 9525 for v in picture['frameEMU']]
    need(frame == picture['frame1280px'] and len(frame) == 4 and all(math.isfinite(v) for v in frame) and
         frame[2] > 0 and frame[3] > 0 and 0 <= frame[0] < frame[0] + frame[2] <= 1280 and
         0 <= frame[1] < frame[1] + frame[3] <= 720, 'Exact original frame outside page')
    placed = copy.deepcopy(root)
    for name, value in zip(('x', 'y', 'width', 'height'), frame): placed.set(name, repr(value))
    placed.set('preserveAspectRatio', 'xMidYMid meet')
    need([E.tostring(c, method='c14n') for c in root] == [E.tostring(c, method='c14n') for c in placed], 'Original SVG descendants changed')
    clip_id = f'late-original-frame-a{q["lessonNo"]:02d}-p{q["page"]:03d}'
    need(clip_id not in ids, 'Outer exact-frame clip id collision')
    outer = E.Element('{' + SVG + '}svg', nsmap={None: SVG}, width='1280', height='720', viewBox='0 0 1280 720')
    defs = E.SubElement(outer, '{' + SVG + '}defs'); clip = E.SubElement(defs, '{' + SVG + '}clipPath', id=clip_id, clipPathUnits='userSpaceOnUse')
    E.SubElement(clip, '{' + SVG + '}rect', **{k: repr(v) for k, v in zip(('x', 'y', 'width', 'height'), frame)})
    E.SubElement(outer, '{' + SVG + '}g', **{'clip-path': f'url(#{clip_id})'}).append(placed)
    return E.tostring(outer, encoding='UTF-8', xml_declaration=True), frame


def resolve_part(source, target):
    need(isinstance(source, str) and isinstance(target, str) and target and not target.startswith('//') and
         all(not any(ord(c) < 33 or ord(c) == 127 for c in x) and not any(c in x for c in '\\:?#%') for x in (source, target)), 'Unsupported OPC target')
    parts = [] if target.startswith('/') else source.split('/')[:-1]
    for part in target.lstrip('/').split('/'):
        need(part != '', 'Empty OPC component')
        if part == '.': continue
        if part == '..': need(parts, 'OPC traversal above root'); parts.pop()
        else: parts.append(part)
    need(parts and parts[-1] not in ('.', '..'), 'Invalid OPC part')
    return '/'.join(parts)


def verify_picture(pptx, q, h, pins):
    ppt = h['ppt']; ns = ppt.NS
    with zipfile.ZipFile(pptx) as package:
        need(len(package.namelist()) == len(set(package.namelist())), 'Duplicate ZIP entries')
        # The frozen helper takes an OPC dict, not ZipFile's object API.
        package_metadata = {n: package.read(n) for n in package.namelist() if not n.startswith('ppt/media/')}
        order = ppt.slides_in_order(package_metadata)
        need(order[q['page'] - 1] == q['slidePart'], 'PPT actual display-order binding differs')
        raw = package.read(q['slidePart']); need(sha(raw) == q['slidePartSha256'], 'PPT slide XML drift')
        tree = E.fromstring(raw, E.XMLParser(resolve_entities=False, no_network=True))
        pics = tree.xpath('//p:pic', namespaces=ns)
        records = [q['completeOriginalPptxPicture']] + q['extraPptPicturesNotSelected']
        need({r['pictureIndex'] for r in records} == set(range(len(pics))), 'Original picture count/index changed')
        relpart = posixpath.join(posixpath.dirname(q['slidePart']), '_rels', posixpath.basename(q['slidePart']) + '.rels')
        relations = E.fromstring(package.read(relpart)); rd = {n.get('Id'): n for n in relations}
        for record in records:
            pic = pics[record['pictureIndex']]
            need(pic.getparent().tag == '{' + ns['p'] + '}spTree', 'Grouped picture needs separate proof')
            x = pic.find('p:spPr/a:xfrm', ns)
            need(x is not None and dict(x.attrib) == record['localTransform']['attributes'], 'PPT transform changed')
            off, ext = x.find('a:off', ns), x.find('a:ext', ns)
            frame = [int(off.get('x')), int(off.get('y')), int(ext.get('cx')), int(ext.get('cy'))]
            need(frame == record['frameEMU'] and not pic.findall('.//a:srcRect', ns), 'PPT frame/crop changed')
            embeds = pic.xpath('.//a:blip|.//asvg:svgBlip', namespaces={**ns, 'asvg': 'http://schemas.microsoft.com/office/drawing/2016/SVG/main'})
            ids = [n.get('{' + ns['r'] + '}embed') for n in embeds]
            need(ids == [v['relationshipId'] for v in record['variants']], 'PPT variants/relationships changed')
            for variant in record['variants']:
                rel = rd[variant['relationshipId']]
                need(rel.get('TargetMode') in (None, 'Internal'), 'External picture relation')
                part = resolve_part(q['slidePart'], rel.get('Target'))
                need(part == variant['part'] and sha(package.read(part)) == variant['sha256'], 'PPT exact original media drift')
                need(read_exact(Path(variant['extractedPath']), variant['sha256'], pins, variant['bytes']) == package.read(part), 'Extracted original differs from package')
        variant = q['completeOriginalPptxSvg']
        need(variant in q['completeOriginalPptxPicture']['variants'] and variant['assetClass'] == 'outlined_standalone_svg', 'Raster/unknown route forbidden')
        return package.read(variant['part'])


def document_snapshot(reader, count, h):
    proof, v, original = h['proof'], h['v'], h['original']
    need(not reader.is_encrypted and len(reader.pages) == count, 'Wrong unencrypted current page count')
    # Box PRESENCE must be sampled before convenience box property access.
    pages = [{'page': i, 'boxes': v.page_boxes(p), 'contents': proof.page_streams(p),
              'resources': proof.fingerprint(p.get('/Resources', DictionaryObject())),
              'namedResources': v.original_resource_ledger(p),
              'otherPageEntries': {str(k): proof.semantic(x) for k, x in p.items() if str(k) not in ('/Parent', '/Contents', '/Resources')}}
             for i, p in enumerate(reader.pages, 1)]
    root = proof.obj(reader.trailer['/Root'])
    return {'pages': pages, 'annotations': proof.annotation_proof(reader),
            'catalogExceptPages': {str(k): proof.semantic(x) for k, x in root.items() if str(k) != '/Pages'},
            'infoPresence': '/Info' in reader.trailer, 'info': proof.semantic(reader.trailer.get('/Info')),
            'fonts': original.source_font_ledger(reader), 'embeddedMp4': original.embedded_mp4_ledger(reader),
            'resourceStreams': proof.stream_counter(proof.resource_streams(reader))}


def verify_structure(before, reader, no, rows, h):
    after = document_snapshot(reader, SCOPE[no]['pages'], h); targets = SCOPE[no]['targets']
    for a, b in zip(before['pages'], after['pages']):
        need(a['boxes'] == b['boxes'] and a['otherPageEntries'] == b['otherPageEntries'], 'Page boxes/entries changed')
        if a['page'] not in targets: need(a == b, 'Non-target/carry page changed: ' + str(a['page']))
    for field in ('annotations', 'catalogExceptPages', 'infoPresence', 'info', 'fonts', 'embeddedMp4'):
        need(before[field] == after[field], 'Original document structure changed: ' + field)
    need(not (before['resourceStreams'] - after['resourceStreams']), 'Original resource stream disappeared')
    proofs = []
    for row in rows:
        page = reader.pages[row['q']['page'] - 1]; cs, _, glyphs, _ = h['proof'].page_model(page, reader)
        need(h['q2'].strip_op(glyphs) == row['retained'], 'Saved native glyph/font-state changed')
        outside = h['v'].retained_block_in_written_ops(cs.operations, row['outside'], op_sha)
        resource = h['v'].verify_original_resource_ledger(page, before['pages'][row['q']['page'] - 1]['namedResources'])
        proofs.append({'page': row['q']['page'], 'outsideOperations': outside, 'originalResourceNames': resource})
    return {'pages': proofs, 'allNonTargetIncludingCarryExact': True,
            'originalPageBoxesPresenceAnnotationsCatalogFontsMediaRetained': True}


def donor_gate(reader, source_page, frame, h):
    need(not reader.is_encrypted and len(reader.pages) == 1, 'Donor must be one unencrypted page')
    resources = h['proof'].obj(reader.pages[0].get('/Resources', DictionaryObject()))
    xs = h['proof'].obj(resources.get('/XObject', DictionaryObject()))
    need(isinstance(xs, DictionaryObject) and not isinstance(xs, StreamObject) and not xs,
         'No Image/Form/XObject donor route authorized for these nine new pages')
    legacy = h['original'].donor_proof(reader, source_page, frame)
    strict = h['vector']._verify_form_vector_donor(reader, frame, require_form=False)
    need(strict['formCount'] == 0 and strict['imagesForbidden'] is True and strict['fontsForbidden'] is True,
         'Donor hidden Form/Image/font rejected')
    return {**strict, 'route': 'strict-no-XObject-original-outlined-SVG', 'legacyNoXObjectGate': legacy,
            'fixed87FormScopeNotExtended': True}


def preflight():
    need(digest_valid(ACTUAL_BACKUP_RECEIPT_SHA256), 'Actual new three-course dual backup is not frozen; author/preflight disabled')
    need((REPO / 'tmp').resolve() == Path('D:/gittemp/仁爱大学物理智能助教/tmp'), 'Known tmp junction changed')
    exact_directory(MATERIAL, WORK); pins = {}; h = helpers()
    for rel, digest in PINS.items(): read_exact(REPO / rel, digest, pins)
    read_exact(Path(__file__), sha(Path(__file__).read_bytes()), pins)
    refs = {name: {'path': str(WORK / rel), 'sha256': digest} for name, (rel, digest) in REFS.items()}
    data = {name: read_exact(Path(ref['path']), ref['sha256'], pins) for name, ref in refs.items()}
    receipt = json.loads(read_exact(RECEIPT_FILE, ACTUAL_BACKUP_RECEIPT_SHA256, pins))
    lessons = verify_closures(receipt, pins)
    probe2, probe14 = json.loads(data['a02Probe']), json.loads(data['a14Probe'])
    q2, q14 = json.loads(data['a02Qualification']), json.loads(data['a14Qualification'])
    contexts = []
    for lesson in lessons:
        no = lesson['lessonNo']; source = MATERIAL / f'backups/A{no:02d}/materials'; reader = PdfReader(source / 'lesson.pdf')
        before = document_snapshot(reader, SCOPE[no]['pages'], h)
        if no == 2: probe_rows, frozen, qualifier = probe2['pages'], q2['pages'], h['q2']
        else:
            probe_rows = next(l for l in probe14['lessons'] if l['lessonNo'] == no)['pages']
            frozen = next(l for l in q14['lessons'] if l['lessonNo'] == no)['pages']; qualifier = h['q14']
        need([q['page'] for q in frozen] == SCOPE[no]['targets'], 'Frozen exact delta scope differs')
        rows = []
        for probe, q in zip(probe_rows, frozen):
            actual = qualifier.qualify(probe, reader)
            need(actual == q and q['pdfSha256'] == SCOPE[no]['pdf'], 'Actual fresh qualification differs')
            row = remove_span(reader.pages[q['page'] - 1], reader, q, h)
            raw = verify_picture(source / 'lesson.pptx', q, h, pins)
            raw_md = read_exact(Path(q['rawSourceSvg']['path']), q['rawSourceSvg']['sha256'], pins, q['rawSourceSvg']['bytes'])
            need(h['q2'].exact_source_outline(raw_md, raw) == q['sourceToOutlinedBinding'], 'Complete MD/PPT source-binding changed')
            svg, frame = overlay_svg(raw, q)
            rows.append({**row, 'q': q, 'svg': svg, 'frame': frame})
        contexts.append({'lesson': no, 'reader': reader, 'before': before, 'rows': rows, 'sourcePdf': source / 'lesson.pdf'})
    context = {'receipt': receipt, 'refs': refs, 'pins': pins, 'h': h, 'lessons': contexts}
    recheck(context)
    return context


def recheck(context):
    verify_closures(context['receipt'], context['pins'])
    for path, digest in list(context['pins'].items()): read_exact(path, digest, context['pins'])


def validate_invocation(args):
    need(args.attempt == ATTEMPT and not (args.preflight_only and args.authoring_authorized), 'Wrong attempt/invocation combination')
    return 'author' if args.authoring_authorized else 'preflight'


def output_name(no, name):
    need(no in SCOPE, 'Wrong output lesson')
    allowed = {'lesson.pdf', 'CANDIDATE_STRUCTURAL_REPORT.json'}
    for page in SCOPE[no]['targets']:
        allowed.update(f'p{page:03d}-{suffix}' for suffix in ('original-picture-overlay.svg', 'vector-donor.pdf', 'donor-job.json', 'source.png', 'candidate.png'))
    for page in SCOPE[no]['carry']:
        allowed.update(f'p{page:03d}-{suffix}' for suffix in ('source.png', 'carry.png'))
    need(name in allowed, 'Unapproved private output')
    return OUTPUT / f'A{no:02d}' / name


def write_output(no, name, raw):
    path = output_name(no, name); exact_directory(path.parent, WORK)
    with path.open('xb') as f: f.write(raw); f.flush(); os.fsync(f.fileno())
    independent(path); return path


def render_png(pdf, page, no, name, h):
    need(page in SCOPE[no]['targets'] + SCOPE[no]['carry'], 'Render outside target/carry scope')
    result = subprocess.run([str(h['original'].POPPLER), '-f', str(page), '-l', str(page), '-singlefile',
                             '-scale-to-x', '1280', '-scale-to-y', '720', '-png', str(pdf)],
                            stdin=subprocess.DEVNULL, capture_output=True, check=True, timeout=180)
    raw = result.stdout
    need(raw.startswith(b'\x89PNG\r\n\x1a\n') and Image.open(io.BytesIO(raw)).size == (1280, 720), 'Unexpected full-page Poppler output')
    return write_output(no, name, raw)


def author(context):
    # Call only by explicit CLI, AFTER root's PDF edit marker and frozen pins.
    recheck(context); h = context['h']
    need(not OUTPUT.exists() and not OUTPUT.is_symlink(), 'Never reuse private attempt, including a partial failure')
    h['original'].safe_directory(WORK, 'candidates', create=True)
    # mkdir itself is exclusive; a raced-in even empty attempt is not accepted.
    OUTPUT.mkdir()
    exact_directory(OUTPUT, WORK)
    reports = []
    for c in context['lessons']:
        no = c['lesson']; h['original'].safe_directory(WORK, f'candidates/{ATTEMPT}/A{no:02d}', create=True)
        writer = PdfWriter(); writer.clone_document_from_reader(c['reader']); donor_records = []
        for row in c['rows']:
            q = row['q']; page_no = q['page']; prefix = f'p{page_no:03d}'
            svg_file = write_output(no, prefix + '-original-picture-overlay.svg', row['svg'])
            donor_file = output_name(no, prefix + '-vector-donor.pdf')
            job = write_output(no, prefix + '-donor-job.json', json_bytes({'svg': str(svg_file), 'pdf': str(donor_file)}))
            subprocess.run([str(h['original'].NODE), '--input-type=module', '-e', h['original'].CHROME_JS, str(job)],
                           cwd=REPO, stdin=subprocess.DEVNULL, capture_output=True, check=True, timeout=180)
            independent(donor_file); donor = PdfReader(donor_file)
            gate = donor_gate(donor, c['reader'].pages[page_no - 1], row['frame'], h)
            page = writer.pages[page_no - 1]
            boxes = {k: page.raw_get(k) for k in h['v'].BOX_KEYS if k in page}
            had_annots = '/Annots' in page; annots = page.raw_get('/Annots') if had_annots else None
            stream = DecodedStreamObject(); stream.set_data(row['modified'].get_data())
            page[NameObject('/Contents')] = writer._add_object(stream); h['proof'].isolated_resources(page)
            page.merge_page(donor.pages[0], over=True, expand=False)
            if had_annots: page[NameObject('/Annots')] = annots
            elif '/Annots' in page: del page['/Annots']
            h['v'].restore_original_box_entries(page, boxes)
            donor_records.append({'page': page_no, 'donorPdfSha256': sha(donor_file.read_bytes()), 'overlaySvgSha256': sha(row['svg']), 'proof': gate})
        raw = io.BytesIO(); writer.write(raw); candidate = write_output(no, 'lesson.pdf', raw.getvalue())
        structural = verify_structure(c['before'], PdfReader(candidate), no, c['rows'], h)
        pixels, carry = [], []
        for row in c['rows']:
            page = row['q']['page']; prefix = f'p{page:03d}'
            old = render_png(c['sourcePdf'], page, no, prefix + '-source.png', h)
            new = render_png(candidate, page, no, prefix + '-candidate.png', h)
            pixels.append({'page': page, 'proof': h['v2'].pixel_diff(old, new, row['envelopes'], row['frame']),
                           'source': {'path': str(old), 'sha256': sha(old.read_bytes())}, 'candidate': {'path': str(new), 'sha256': sha(new.read_bytes())}})
        for page in SCOPE[no]['carry']:
            old = render_png(c['sourcePdf'], page, no, f'p{page:03d}-source.png', h)
            new = render_png(candidate, page, no, f'p{page:03d}-carry.png', h)
            need(np.array_equal(np.asarray(Image.open(old).convert('RGB')), np.asarray(Image.open(new).convert('RGB'))), 'Carried repair pixel changed')
            carry.append({'page': page, 'source': {'path': str(old), 'sha256': sha(old.read_bytes())},
                          'candidate': {'path': str(new), 'sha256': sha(new.read_bytes())}, 'changedPixels': 0, 'humanViewed': False})
        recheck(context)
        report = {'schemaVersion': 1, 'kind': 'late_complete_diagrams_private_candidate_not_approval',
                  'courseId': 'dawua', 'lessonNo': no, 'currentBaselinePdfSha256': SCOPE[no]['pdf'],
                  'pageCount': SCOPE[no]['pages'], 'deltaTargetPages': SCOPE[no]['targets'], 'carriedForwardTargets': SCOPE[no]['carry'],
                  'candidatePdf': {'path': str(candidate), 'sha256': sha(candidate.read_bytes())},
                  'actualBackupReceipt': {'path': str(RECEIPT_FILE), 'sha256': ACTUAL_BACKUP_RECEIPT_SHA256},
                  'evidence': context['refs'], 'author': {'path': str(Path(__file__)), 'sha256': sha(Path(__file__).read_bytes())},
                  'helperPins': PINS, 'structural': structural, 'donors': donor_records, 'targetPixelProofs': pixels, 'carryPixelProofs': carry,
                  'protectedInputFiles': [{'path': str(p), 'sha256': digest} for p, digest in sorted(context['pins'].items(), key=lambda x: str(x[0]))],
                  'allProtectedInputsRehashedUnchanged': True, 'callerAffirmedArtifactEditMarker': True,
                  'visualReviewPassed': False, 'holdResolved': False, 'publicationAllowed': False, 'publicWrites': 0, 'ttsCalls': 0,
                  'limits': ['Private candidate structural/zero-padding pixel proof, not actual visual approval or new video review.',
                             'All nine main diagrams come from exact existing outlined PPT SVG with complete MD provenance; no new drawing.',
                             'No Image/Form donor fallback is authorized. Actual Form output must reject and preserve this failed attempt.',
                             'No source/plan/audio/ASR/hold/index/publication action occurs. Historical published files are backup-only.']}
        path = write_output(no, 'CANDIDATE_STRUCTURAL_REPORT.json', json_bytes(report)); reports.append({'path': str(path), 'sha256': sha(path.read_bytes())})
    recheck(context)
    print(json.dumps({'privateCandidates': reports, 'visualReviewPassed': False, 'publicWrites': 0}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preflight-only', action='store_true')
    parser.add_argument('--authoring-authorized', action='store_true')
    parser.add_argument('--attempt', default=ATTEMPT)
    args = parser.parse_args(); mode = validate_invocation(args); context = preflight()
    if mode == 'preflight':
        print(json.dumps({'readOnly': True, 'pdfFilesWritten': 0, 'scope': {n: s['targets'] for n, s in SCOPE.items()}})); return
    author(context)


if __name__ == '__main__': main()
