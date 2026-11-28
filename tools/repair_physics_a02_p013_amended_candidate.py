"""A02 p13-only private candidate; no writes on import or default preflight.

The current PDF already contains the p28 repair.  That page is an UNTOUCHED
page here, not an authoring target.  Existing authors/scopes are never changed.
Root must review this new tool, stage two current-material copies, freeze the
actual probe/qualification/receipt hashes, and run the PDF edit marker just
before the explicit --authoring-authorized invocation.  No production action
or approval is performed by this module.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import io
import json
import math
import os
import re
import stat
import subprocess
import sys
import zipfile
import posixpath
from collections import Counter
from pathlib import Path

from lxml import etree as E
from PIL import Image
import numpy as np
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (ArrayObject, ContentStream, DecodedStreamObject,
                           DictionaryObject, NameObject, StreamObject)

import patch_vector_pdf_fragments as proof
import repair_physics_a_layout_candidates as original
import repair_remaining_physics_layout_candidates_v2 as v2
import physics_form_vector_donor as vector_audit

sys.dont_write_bytecode = True
REPO = Path(__file__).resolve().parent.parent
WORK = REPO / 'tmp/physics_courseware_layout_revision_20261024'
MATERIAL = WORK / 'amendments/A02_p013_20261025'
ATTEMPT = 'a02-p013-amended-001'
OUTPUT = WORK / 'candidates' / ATTEMPT / 'A02'
AMENDMENT_ID = 'physics-layout-a02-p013-20261025'
BASE_PDF_SHA = '0fffdfc109f0a03bf263dfac5e0fb7873ab127c0e0e75861361559a37079e01d'
DESIGN_FILE = WORK / 'design/A02_P013_ADDITIVE_REVISION_DESIGN_INVENTORY_20261024T174509Z.md'
TARGET = 13
CARRY = 28
PAGE_COUNT = 34
NON_TARGETS = [p for p in range(1, PAGE_COUNT + 1) if p != TARGET]
BOX_KEYS = v2.BOX_KEYS
SVG = original.SVG
HELPER_PINS = {
    'tools/patch_vector_pdf_fragments.py': 'a38830e713dfe620121e4d910a542c2f1fbf33045805c7b86648faf7fe0c9c5f',
    'tools/repair_physics_a_layout_candidates.py': '2ea6bbfbb2876826235d9dcfee21d6c68a0e514a2300d9da2b7bd18b24d0261b',
    'tools/repair_remaining_physics_layout_candidates_v2.py': '7e2a82f44de9cc4b0ebec3a6451dce55b4af2ff6a8749416fdab0eddba37de41',
    'tools/physics_form_vector_donor.py': 'd34b297ff9dd71e2881b84cfa54aa4f3c923f3743fc913fd9d2f391cb497d71a',
    'tools/stage_physics_a02p13_current_materials.mjs': '9002611d5742be0b1af30146442c769ff03af90fcb92a3c7a464e9937c4c241f',
}
# No guessed/future SHA can authorize IO.  Actual evidence is supplied by the
# separate read-only probe and root's separately reviewed double-backup stage.
# Root will review the final exact bindings before any authoring invocation.
FROZEN_BINDINGS = {
    'probe': {'relative': 'amendments/A02_p013_20261025/probes/current-baseline-001/structural_probe.json',
              'sha256': '6c098a7caf4c5148af7bb1f70fbda733220649a5b230d40931249f94e3009906'},
    'qualification': {'relative': 'amendments/A02_p013_20261025/probes/current-baseline-001/span_qualification.json',
                      'sha256': '317d703c1046dc649c62ea4929a613d8e44697a6b9b7a6d8b2ab7d4b4be71102'},
    'scopeSeed': {'relative': 'amendments/A02_p013_20261025/probes/current-baseline-001/ADDITIONAL_SCOPE_SEED.json',
                  'sha256': '8089548fa0bc5596caf8adb24ce0bee866557d31c560ec071fae0aa3675c43f8'},
    'diagnosticObservations': {'relative': 'amendments/A02_p013_20261025/probes/current-baseline-001/actual_diagnostic_view_observations.json',
                              'sha256': 'd489a2a8b10d0b805211e1d89f271c1ba88e29e826f8f54ef2d5ca5ee4615140'},
    'design': {'relative': 'design/A02_P013_ADDITIVE_REVISION_DESIGN_INVENTORY_20261024T174509Z.md',
               'sha256': 'aa4ecdabde5a5c40584251c3acc6695b37a87cb779d76ee1c339ea25e6b615c2'},
    'backupReceipt': {'relative': 'amendments/A02_p013_20261025/BASELINE_BACKUP_RECEIPT.json',
                      'sha256': '4e7366ddd8c09d2abc38a44741a525ddbd19d2edd41c79c36902565810c2ed3e'},
    'backupScope': {'relative': 'amendments/A02_p013_20261025/AMENDMENT_SCOPE.json',
                    'sha256': '1e6aa325ae16d93582689148c8bb854928b2ed4e8c85d501767f00e2fd26c7c5'},
}
STAGE_TOOL = REPO / 'tools/stage_physics_a02p13_current_materials.mjs'
PROBE_DIRECTORY = MATERIAL / 'probes/current-baseline-001'
SOURCE_DIRECTORY = proof.PUBLIC_ROOT / '大学物理A和B/大学物理A/02_位移、速度与加速度'
PI_ROOT = REPO / 'tmp/physics_teacher_voice_full_2ab_pi_20261024'
LAYOUT_ROOT = REPO / 'tmp/physics_teacher_voice_full_2ab_layout_20261024'
STAGE_READER_JS = "import {loadA02CurrentBackup} from './tools/stage_physics_a02p13_current_materials.mjs'; console.log(JSON.stringify(await loadA02CurrentBackup()));"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def jsonable(value):
    if isinstance(value, bytes):
        return {'bytesHex': value.hex()}
    if isinstance(value, dict):
        return {str(k): jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [jsonable(v) for v in value]
    return value


def canonical(value):
    return json.dumps(jsonable(value), ensure_ascii=False, sort_keys=True,
                      separators=(',', ':'), allow_nan=False).encode('utf8')


def probe_json_bytes(value):
    # Exact frozen diagnostic serialization, including bytesHex and newline.
    return (json.dumps(jsonable(value), ensure_ascii=False, sort_keys=True,
                       indent=2, allow_nan=False) + '\n').encode('utf8')


def op_sha(operations):
    stream = ContentStream(None, None)
    stream.operations = operations
    return sha(stream.get_data())


def glyph_records(glyphs):
    return [{k: v for k, v in g.items() if k != 'op'} for g in glyphs]


def validate_identity(row):
    require(isinstance(row, dict) and row.get('amendmentId') == AMENDMENT_ID,
            'Wrong fixed amendment identity')
    require(row.get('courseId') == 'dawua' and row.get('lessonNo') == 2,
            'Only A02 is in this author')
    require(row.get('currentPdfSha256') == BASE_PDF_SHA,
            'Must start from the current p28-repaired A02 PDF')
    require(row.get('deltaTargetPages') == [13] and
            row.get('carriedForwardTargets') == [28] and
            row.get('pageCount') == 34, 'Exact delta/carry/page count differs')


def validate_invocation(args):
    require(not (args.preflight_only and args.authoring_authorized),
            'Preflight and authoring must be separate invocations')
    require(args.attempt == ATTEMPT, 'Only the fresh fixed p13 amendment attempt is allowed')
    return 'author' if args.authoring_authorized else 'preflight'


def directory_is_physical(path, root):
    """Reject junctions/aliases at every child; the known workspace tmp is not traversed."""
    root = Path(root)
    path = Path(path)
    require(path.is_absolute() and root.is_absolute(), 'Absolute private paths required')
    require(root.exists() and root.is_dir() and not root.is_symlink(), 'Private root absent/aliased')
    root_real = root.resolve()
    rel = path.relative_to(root)
    current = root
    for part in rel.parts:
        require(part not in ('.', '..'), 'Unsafe relative component')
        current = current / part
        require(current.exists() and current.is_dir() and not current.is_symlink(),
                'Private directory absent/aliased: ' + str(current))
        require(current.resolve() == root_real.joinpath(*current.relative_to(root).parts),
                'Private realpath alias: ' + str(current))
    return path


def independent_file(path):
    path = Path(path)
    st = path.lstat()
    require(stat.S_ISREG(st.st_mode) and not path.is_symlink() and st.st_nlink == 1,
            'Independent regular nlink=1 input/output required: ' + str(path))
    return path


def inspect_groups(ops):
    """No fixed depth or coordinates: capture actual complete q/Q groups."""
    stack, groups = [], []
    for i, (args, op) in enumerate(ops):
        if op == b'q':
            stack.append((i, len(stack) + 1, stack[-1][0] if stack else None))
        elif op == b'Q':
            require(stack, 'Original q/Q underflow')
            start, depth, parent = stack.pop()
            groups.append({'start': start, 'end': i, 'depth': depth,
                           'parentStart': parent, 'operationsSha256': op_sha(ops[start:i + 1])})
    require(not stack, 'Original q/Q overflow')
    return sorted(groups, key=lambda g: g['start'])


TEXT_OPERATORS = {b'BT', b'ET', b'Tf', b'Tm', b'Td', b'TD', b'T*', b'Tj',
                  b'TJ', b'Tc', b'Tw', b'Tz', b'TL', b'Ts', b'Tr'}
SOURCE_OPERATORS = (set(vector_audit.COUNTS) - {b'Do'}) | TEXT_OPERATORS


def audit_balanced_group(ops):
    """Removing a whole sibling cannot change outside graphics/text/path state."""
    require(ops and ops[0][1] == b'q' and ops[-1][1] == b'Q', 'Not a complete q/Q group')
    q = text = 0
    path = pending_clip = False
    for i, (args, op) in enumerate(ops):
        require(op in SOURCE_OPERATORS, 'Unproved original diagram operator/effect: ' + str(op))
        if op == b'q':
            q += 1
        elif op == b'Q':
            require(q > 0 and not text and not path and not pending_clip,
                    'Original sibling ends with text/path/state side effects')
            q -= 1
            require(q or i == len(ops) - 1, 'Group closes before its last operator')
        elif op == b'BT':
            require(text == 0, 'Nested original text object')
            text = 1
        elif op == b'ET':
            require(text == 1, 'Original text object underflow')
            text = 0
        elif op in TEXT_OPERATORS:
            require(text == 1, 'Original text operator outside BT/ET')
        elif op in (b're', b'm', b'l', b'c', b'v', b'y', b'h'):
            path = True
        elif op in (b'W', b'W*'):
            require(path and not pending_clip, 'Original clip has no terminating path')
            pending_clip = True
        elif op in vector_audit.ENDINGS:
            path = pending_clip = False
    require(q == 0 and text == 0 and not path and not pending_clip,
            'Unbalanced original sibling')


def remove_qualified_span(page, reader, q):
    require(q.get('status') == 'structurally_eligible_only_not_repair_approval' and
            q.get('errors') == [] and q.get('page') == 13,
            'p13 must have an exact fresh successful structural qualification')
    cs, fonts, glyphs, _ = proof.page_model(page, reader)
    require(sha(probe_json_bytes(glyphs)) == q['originalAllGlyphRecordsSha256'],
            'Current original all-glyph byte/font-state ledger changed')
    require(sha(page.get_contents().get_data()) == q['contentDecodedSha256'],
            'Current p13 decoded content differs from actual probe')
    require(op_sha(cs.operations) == q['allOperationsSha256'], 'Current p13 operators changed')
    start, end = q['candidateInclusiveSpan']
    require(type(start) is int and type(end) is int and 0 <= start <= end < len(cs.operations),
            'Invalid exact qualified inclusive span')
    wanted_groups = q['exactDirectSiblingGroups']
    require(isinstance(wanted_groups, list) and wanted_groups, 'No exact sibling groups')
    fields = ('start', 'end', 'depth', 'parentStart', 'operationsSha256')
    require(all(g.get('individuallyBalancedQ') is True and
                g.get('individuallyBalancedText') is True and
                g.get('noPendingPathAtGroupEnd') is True for g in wanted_groups),
            'Fresh qualification lacks individual state/text/path proof')
    actual = [g for g in inspect_groups(cs.operations) if start <= g['start'] <= end and
              g['depth'] == wanted_groups[0]['depth']]
    require(actual == [{k: g[k] for k in fields} for g in wanted_groups] and
            actual[0]['start'] == start and actual[-1]['end'] == end,
            'Exact qualified sibling groups changed')
    require(len({(g['depth'], g['parentStart']) for g in actual}) == 1 and
            all(a['end'] + 1 == b['start'] for a, b in zip(actual, actual[1:])),
            'Span is not an exact contiguous same-parent sibling union')
    for g in actual:
        audit_balanced_group(cs.operations[g['start']:g['end'] + 1])
    removed = ''.join(g['char'] for g in glyphs if start <= g['op'] <= end)
    require(removed == q['removedNativeGlyphText'] and
            all(t not in removed for t in ('题目', '参考答案')), 'Body or answer native glyph boundary changed')
    outside = cs.operations[:start] + cs.operations[end + 1:]
    retain = glyph_records([g for g in glyphs if not start <= g['op'] <= end])
    require(len(outside) == q['preservedOutsideOperationCount'] and
            len(retain) == q['retainedNativeGlyphCount'] and
            ''.join(g['char'] for g in retain) == q['retainedNativeText'],
            'Original outside operator/native text/count evidence changed')
    modified = ContentStream(None, None)
    modified.operations = outside
    require(glyph_records(proof.glyph_model(modified, fonts)[0]) == retain,
            'Outside native glyph bytes/font state changed while removing group')
    require(op_sha(outside) == q['preservedOutsideOperationsSha256'] and
            sha(probe_json_bytes(retain)) == q['retainedNativeGlyphRecordsSha256'],
            'Exact outside operations/native glyph proof differs')
    envelopes = v2.old_clip_envelopes(page, reader, {'candidate': {'groups': actual}})
    require(len(envelopes) == 1 and q['firstClipRectangle']['index'] == start + 1 and
            envelopes[0]['originalRawRect'] == list(map(float, q['firstClipRectangle']['args'])),
            'Actual original prefix clip differs')
    require(q['spanBoundaryGraphicsStateBefore'] == q['spanBoundaryGraphicsStateAfter'] and
            q['spanBoundaryGraphicsStateBefore']['openTextObjects'] == 0 and
            q['spanBoundaryGraphicsStateBefore']['pendingPath'] is False,
            'Frozen qualification has an unbalanced boundary')
    require(envelopes[0]['ctm'] == q['spanBoundaryGraphicsStateBefore']['matrix'] and
            envelopes[0]['inheritedActiveClipPt'] == q['spanBoundaryGraphicsStateBefore']['clipPt'],
            'Actual inherited clip/CTM differs from fixed fresh state evidence')
    return modified, retain, outside, envelopes


def original_overlay(svg_bytes, expected_sha, picture):
    require(sha(svg_bytes) == expected_sha == picture['svgSha256'], 'Complete original PPT SVG hash differs')
    require(picture['crop'] == [] and picture['ancestorGroupTransforms'] == [] and
            picture['localTransform']['attributes'] == {},
            'Cropped/rotated/grouped original picture needs separate qualification')
    require(b'<!DOCTYPE' not in svg_bytes.upper() and b'<!ENTITY' not in svg_bytes.upper(),
            'SVG DTD/entities forbidden')
    root = E.fromstring(svg_bytes, E.XMLParser(resolve_entities=False, no_network=True,
                                              remove_blank_text=False))
    require(root.tag == '{' + SVG + '}svg' and root.get('viewBox') == picture['viewBox'],
            'Original complete SVG viewport changed')
    forbidden = {'image', 'use', 'text', 'script', 'foreignObject', 'style'}
    require(not any(E.QName(n).localname in forbidden for n in root.iter() if isinstance(n.tag, str)),
            'Only the complete self-contained original outlined SVG is allowed')
    require(not any(k.endswith('href') or (isinstance(v, str) and re.search(r'url\s*\(', v, re.I))
                    for n in root.iter() for k, v in n.attrib.items()), 'SVG references forbidden')
    frame = [v / 9525 for v in picture['frameEMU']]
    require(frame == picture['frame1280px'] and len(frame) == 4 and
            all(math.isfinite(v) for v in frame) and 0 <= frame[0] < frame[0] + frame[2] <= 1280 and
            0 <= frame[1] < frame[1] + frame[3] <= 720, 'Exact original EMU frame differs/escapes page')
    placed = copy.deepcopy(root)
    for name, value in zip(('x', 'y', 'width', 'height'), frame):
        placed.set(name, repr(value))
    placed.set('preserveAspectRatio', 'xMidYMid meet')
    require([E.tostring(n, method='c14n') for n in root] ==
            [E.tostring(n, method='c14n') for n in placed], 'Original SVG descendant changed')
    outer = E.Element('{' + SVG + '}svg', nsmap={None: SVG}, width='1280', height='720', viewBox='0 0 1280 720')
    defs = E.SubElement(outer, '{' + SVG + '}defs')
    clip = E.SubElement(defs, '{' + SVG + '}clipPath', id='original-a02-p13-frame', clipPathUnits='userSpaceOnUse')
    E.SubElement(clip, '{' + SVG + '}rect', **{k: repr(v) for k, v in zip(('x', 'y', 'width', 'height'), frame)})
    wrapper = E.SubElement(outer, '{' + SVG + '}g', **{'clip-path': 'url(#original-a02-p13-frame)'})
    wrapper.append(placed)
    return E.tostring(outer, encoding='UTF-8', xml_declaration=True), frame


def verify_no_xobject_donor(reader, source_page, frame):
    # The fixed 87-page public Form helper is NOT extended to this new page.
    resources = proof.obj(reader.pages[0].get('/Resources', DictionaryObject()))
    require(not proof.obj(resources.get('/XObject', DictionaryObject())), 'No Do/Form/Image donor route is authorized for A02 p13')
    legacy = original.donor_proof(reader, source_page, frame)
    strict = vector_audit._verify_form_vector_donor(reader, frame, require_form=False)
    require(strict['formCount'] == 0 and strict['imagesForbidden'] is True and
            strict['fontsForbidden'] is True, 'p13 donor unexpectedly needs a Form/image/font')
    return {**strict, 'route': 'strict-no-xobject-outlined-vector', 'legacyNoXObjectGate': legacy,
            'originalNoXObjectGateUnchanged': True, 'newPageNotAddedTo87FormScope': True}


def document_snapshot(reader):
    require(not reader.is_encrypted and len(reader.pages) == PAGE_COUNT, 'Current A02 must be an unencrypted 34-page PDF')
    pages = []
    for i, p in enumerate(reader.pages, 1):
        others = {str(k): proof.semantic(v) for k, v in p.items()
                  if str(k) not in ('/Parent', '/Contents', '/Resources')}
        pages.append({'page': i, 'contents': proof.page_streams(p),
                      'resources': proof.fingerprint(p.get('/Resources', DictionaryObject())),
                      'namedResources': v2.original_resource_ledger(p),
                      'boxes': v2.page_boxes(p), 'otherPageEntries': others})
    catalog = proof.obj(reader.trailer['/Root'])
    return {'pages': pages, 'annotations': proof.annotation_proof(reader),
            'catalogExceptPages': {str(k): proof.semantic(v) for k, v in catalog.items() if str(k) != '/Pages'},
            'infoPresence': '/Info' in reader.trailer,
            'info': proof.semantic(reader.trailer.get('/Info')),
            'fonts': original.source_font_ledger(reader),
            'embeddedMp4': original.embedded_mp4_ledger(reader),
            'resourceStreams': proof.stream_counter(proof.resource_streams(reader))}


def verify_candidate_structure(before, candidate_reader, retained_glyphs, outside_ops):
    after = document_snapshot(candidate_reader)
    for a, b in zip(before['pages'], after['pages']):
        require(a['boxes'] == b['boxes'] and a['otherPageEntries'] == b['otherPageEntries'],
                'Page boxes/presence/annotations/other entries changed at p' + str(a['page']))
        if a['page'] != TARGET:
            require(a == b, 'A non-p13 page changed, including carried-forward p28: p' + str(a['page']))
    for name in ('annotations', 'catalogExceptPages', 'infoPresence', 'info', 'fonts', 'embeddedMp4'):
        require(after[name] == before[name], 'Original document/font/media structure changed: ' + name)
    require(not (before['resourceStreams'] - after['resourceStreams']),
            'An original raw/decoded resource stream was removed/changed')
    target = candidate_reader.pages[TARGET - 1]
    cs, _, glyphs, _ = proof.page_model(target, candidate_reader)
    require(glyph_records(glyphs) == retained_glyphs, 'Written p13 outside native glyph bytes/font state changed')
    outside = v2.retained_block_in_written_ops(cs.operations, outside_ops, op_sha)
    resources = v2.verify_original_resource_ledger(target, before['pages'][TARGET - 1]['namedResources'])
    return {'deltaTargetPages': [13], 'carriedForwardTargets': [28],
            'all33NonTargetPagesRawDecodedResourcesIdentical': True,
            'allPageBoxesPresenceAndOtherEntriesIdentical': True,
            'allOriginalNativeFontsMediaAnnotationsCatalogPreserved': True,
            'targetOutsideOperations': outside, 'targetOriginalResources': resources,
            'untouchedPages': [p for p in after['pages'] if p['page'] != TARGET]}


def exact_pixel_difference(before, after, envelopes, frame):
    # Delegate only the frozen zero-padding pure pixel proof, never its author.
    return v2.pixel_diff(before, after, envelopes, frame)


def validate_backup_shape(receipt):
    require(receipt.get('schemaVersion') == 1 and
            receipt.get('kind') == 'a02_p013_current_baseline_backup' and
            receipt.get('productionId') == 'physics-full-2ab-20261024', 'Wrong current-backup receipt')
    require(receipt.get('pageCount', 34) == 34, 'Unexpected backup page count')
    validate_identity({**receipt, 'pageCount': 34})
    require(receipt.get('actualVisualResolutionTargets') == [13, 28], 'Wrong future actual visual targets')
    for field, expected in (('source', SOURCE_DIRECTORY),
                            ('backup', MATERIAL / 'backups/current-A02'),
                            ('staging', MATERIAL / 'staging/current-A02')):
        require(Path(receipt[field]) == expected, 'Current material tree path differs: ' + field)
    files = receipt.get('files')
    require(isinstance(files, list) and len(files) >= 5, 'Missing complete current closure')
    normalized = {}
    for f in files:
        rel = f['relative'].replace('\\', '/')
        require(rel and not Path(rel).is_absolute() and not Path(rel).drive and
                ':' not in rel and not any(ord(c) < 32 for c in rel) and
                all(p not in ('', '.', '..') for p in rel.split('/')), 'Unsafe relative source entry')
        require(rel.casefold() not in normalized and re.fullmatch(r'[0-9a-f]{64}', f['sha256']) and
                type(f['bytes']) is int and f['bytes'] > 0, 'Invalid/duplicate material entry')
        normalized[rel.casefold()] = {'relative': rel, 'sha256': f['sha256'], 'bytes': f['bytes']}
    for name in ('lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf'):
        f = normalized[name.casefold()]
        require(receipt['sourceHashes'][name]['sha256'] == f['sha256'] and
                Path(receipt['sourceHashes'][name]['path']) == SOURCE_DIRECTORY / name,
                'Five-core paths/hashes differ from complete material closure')
    require(normalized['lesson.pdf']['sha256'] == BASE_PDF_SHA, 'Earliest pi PDF is not a current backup')
    require(receipt.get('canonicalFilesChanged') is False and receipt.get('voiceFilesChanged') is False and
            receipt.get('reviewApprovalsCreated') is False and receipt.get('workerOrTtsStarted') is False,
            'A backup receipt cannot claim production approval/mutation')
    return {r['relative']: r for r in normalized.values()}


def tree_files(root):
    root = Path(root)
    trusted = WORK if root == WORK or WORK in root.parents else proof.PUBLIC_ROOT
    require(trusted in root.parents or root == trusted, 'Unexpected material/probe tree root')
    directory_is_physical(root, trusted)
    real = root.resolve()
    result = {}
    for file in sorted(root.rglob('*')):
        require(file.resolve() == real / file.relative_to(root), 'Material closure realpath alias')
        if file.is_dir():
            require(not file.is_symlink(), 'Material directory link')
        else:
            independent_file(file)
            result[file.relative_to(root).as_posix()] = {'sha256': proof.file_sha(file), 'bytes': file.stat().st_size}
    return result


def protect(path, digest, pins, *, expected_size=None):
    path = independent_file(Path(path))
    lexical_roots = [WORK, PI_ROOT, LAYOUT_ROOT, REPO / 'tmp/physics_teacher_voice_20261022',
                     SOURCE_DIRECTORY, REPO / 'tools']
    allowed = lexical_roots + [r.resolve() for r in lexical_roots]
    root = next((r for r in allowed if path == r or r in path.parents), None)
    require(root is not None, 'Protected input outside fixed A02 evidence/source/voice/tool roots')
    directory_is_physical(path.parent, root)
    require(proof.file_sha(path) == digest, 'Protected input SHA changed: ' + str(path))
    if expected_size is not None:
        require(path.stat().st_size == expected_size, 'Protected input size changed')
    old = pins.get(path)
    require(old is None or old == digest, 'Conflicting input pin')
    pins[path] = digest
    return path.read_bytes()


def recheck_material_closure(receipt, files, pins):
    expected = {rel: {'sha256': f['sha256'], 'bytes': f['bytes']} for rel, f in files.items()}
    inodes = set()
    for name in ('source', 'backup', 'staging'):
        root = Path(receipt[name])
        require(tree_files(root) == expected, 'Complete CURRENT ' + name + ' closure changed')
        for rel, f in files.items():
            path = root / rel
            protect(path, f['sha256'], pins, expected_size=f['bytes'])
            st = path.stat()
            token = (st.st_dev, st.st_ino)
            require(token not in inodes, 'Source/backup/staging physical inode alias')
            inodes.add(token)


def readonly_backup_loader(receipt_path, receipt_sha, stage_sha):
    require(proof.file_sha(STAGE_TOOL) == stage_sha, 'Reviewed current-backup stage tool changed')
    run = subprocess.run([str(original.NODE), '--input-type=module', '-e', STAGE_READER_JS],
                         cwd=REPO, stdin=subprocess.DEVNULL, capture_output=True, timeout=180,
                         check=True, encoding='utf8', errors='strict')
    result = json.loads(run.stdout)
    require(Path(result['path']) == receipt_path and result['sha256'] == receipt_sha,
            'Independent read-only backup factory returned another receipt')
    return result['receipt']


def normalize_opc_part_target(source_part, target):
    """Resolve an INTERNAL OPC package name, never a filesystem path/URL.

    OPC root-absolute names begin with one slash; ZIP members do not.  Resolve
    literal dot segments ourselves so traversal above the package root cannot
    be silently discarded by normpath.  These fixed media relationships need
    no percent decoding, query, fragment, drive, UNC or backslash semantics.
    """
    require(isinstance(source_part, str) and isinstance(target, str) and
            source_part and target and source_part == source_part.strip() and
            target == target.strip(), 'Missing/whitespace OPC part reference')
    for value in (source_part, target):
        require(not any(ord(c) < 33 or ord(c) == 127 for c in value) and
                not any(c in value for c in ('\\', ':', '?', '#', '%')),
                'URL/query/fragment/encoded/backslash OPC targets are unsupported')
    require(not source_part.startswith('/') and not source_part.endswith('/') and
            all(p not in ('', '.', '..') for p in source_part.split('/')),
            'Source must be an exact root-relative OPC part name')
    require(not target.startswith('//') and not target.endswith('/') and
            target.split('/')[-1] not in ('.', '..'), 'Invalid root/directory/UNC OPC target')
    absolute = target.startswith('/')
    pieces = target[1:].split('/') if absolute else target.split('/')
    result = [] if absolute else source_part.split('/')[:-1]
    for piece in pieces:
        require(piece != '', 'Empty OPC package-name component')
        if piece == '.':
            continue
        if piece == '..':
            require(result, 'OPC relationship traverses above package root')
            result.pop()
        else:
            result.append(piece)
    require(result, 'OPC relationship resolves to package root')
    return '/'.join(result)


def verify_picture_archive(q, pptx, pins):
    ns = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
          'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
          'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'asvg': 'http://schemas.microsoft.com/office/drawing/2016/SVG/main'}
    picture = q['completeOriginalPptxPicture']
    require(q['diagramPictureIndex'] == picture['pictureIndex'] == 1 and
            q['candidateInclusiveSpan'] == [293, 615], 'Fresh actual main picture/span differs')
    require(picture['crop'] == [] and picture['ancestorGroupTransforms'] == [] and
            picture['localTransform']['attributes'] == {}, 'Original frame has cropping/rotation/group transform')
    with zipfile.ZipFile(pptx) as package:
        require(len(package.namelist()) == len(set(package.namelist())), 'Duplicate PPT ZIP entries')
        require(q['slidePart'] == 'ppt/slides/slide13.xml', 'Wrong fixed source slide')
        raw = package.read(q['slidePart'])
        require(sha(raw) == q['slidePartSha256'], 'Original PPT slide XML changed')
        parser = E.XMLParser(resolve_entities=False, no_network=True)
        tree = E.fromstring(raw, parser)
        pics = tree.xpath('//p:pic', namespaces=ns)
        require(len(pics) == 4, 'Current original A02 p13 picture count differs')
        selected = pics[1]
        require(selected.getparent().tag == '{' + ns['p'] + '}spTree', 'Original main picture became grouped')
        xfrm = selected.find('p:spPr/a:xfrm', namespaces=ns)
        require(xfrm is not None and dict(xfrm.attrib) == {}, 'PPT image rotated/flipped')
        off, ext = xfrm.find('a:off', namespaces=ns), xfrm.find('a:ext', namespaces=ns)
        actual_frame = [int(off.get('x')), int(off.get('y')), int(ext.get('cx')), int(ext.get('cy'))]
        require(actual_frame == picture['frameEMU'], 'PPT EMU picture placement changed')
        require(not selected.findall('.//a:srcRect', namespaces=ns), 'PPT source picture crop appeared')
        relpart = posixpath.join(posixpath.dirname(q['slidePart']), '_rels', posixpath.basename(q['slidePart']) + '.rels')
        rels = E.fromstring(package.read(relpart), parser)
        relations = {n.get('Id'): n for n in rels}
        rids = [n.get('{' + ns['r'] + '}embed') for n in selected.xpath('.//a:blip|.//asvg:svgBlip', namespaces=ns)]
        require(rids == [v['relationshipId'] for v in picture['variants']], 'Original PPT fallback/SVG relationships differ')
        for index, pic in enumerate(pics):
            frozen = picture if index == 1 else next(p for p in q['otherPptPicturesNotSelected'] if p['pictureIndex'] == index)
            for variant in frozen['variants']:
                rel = relations[variant['relationshipId']]
                require(rel.get('TargetMode') in (None, 'Internal'), 'External original PPT resource')
                part = normalize_opc_part_target(q['slidePart'], rel.get('Target'))
                require(part == variant['part'] and sha(package.read(part)) == variant['sha256'],
                        'Original PPT image bytes/part changed')
                extracted = Path(variant['extractedPath'])
                require(PROBE_DIRECTORY in extracted.parents, 'Extracted original image escaped fixed probe')
                require(protect(extracted, variant['sha256'], pins, expected_size=variant['bytes']) == package.read(part),
                        'Extracted original image differs from exact package part')
    variant = q['completeOriginalPptxSvg']
    require(variant in picture['variants'] and variant['assetClass'] == 'outlined_standalone_svg', 'Wrong complete SVG source')
    normalized = {**picture, 'svgSha256': variant['sha256'], 'viewBox': variant['viewBox']}
    return Path(variant['extractedPath']).read_bytes(), normalized


def verify_source_outline(raw, outlined, q):
    require(sha(raw) == q['rawSourceSvg']['sha256'], 'MD original SVG changed')
    parser = E.XMLParser(resolve_entities=False, no_network=True)
    source, placed = E.fromstring(raw, parser), E.fromstring(outlined, parser)
    require(source.get('viewBox') == '180 350 500 480' and placed.get('viewBox') == '0 0 500 480',
            'Original viewBox normalization changed')
    require(len(placed) == 1 and placed[0].tag == '{' + SVG + '}g' and
            placed[0].get('transform') == 'translate(-180 -350)', 'Only original declared normalization is allowed')
    children = list(placed[0])
    require(len(source) == len(children), 'An original SVG child disappeared')
    labels = []
    for old, new in zip(source, children):
        if E.QName(old).localname == 'text':
            m = new.find('{' + SVG + '}metadata')
            require(E.QName(new).localname == 'g' and new.get('data-outlined-text') == ''.join(old.itertext()) and
                    m is not None and m.get('data-source-format') == 'escaped-svg-xml' and m.text,
                    'Original label outline provenance is absent')
            origin = E.fromstring(m.text.encode('utf8'), parser)
            require(E.tostring(origin, method='c14n') == E.tostring(old, method='c14n'), 'Original label text XML changed')
            labels.append({'sourceText': ''.join(old.itertext()), 'escapedSourceXmlSha256': sha(m.text.encode('utf8'))})
        else:
            require(E.tostring(old, method='c14n') == E.tostring(new, method='c14n'), 'Original nontext geometry/color changed')
    require(labels == q['sourceToOutlinedNormalization']['originalTextMetadataExact'], 'Original label list differs')
    return {'completeOriginalNontextGeometryColorsC14nPreserved': True,
            'originalEscapedLabelXmlPreserved': labels, 'normalizationTranslate': [-180, -350],
            'newDrawingOrAiProcessing': False}


def preflight():
    require(isinstance(FROZEN_BINDINGS, dict) and all(isinstance(r.get('sha256'), str) and
            re.fullmatch(r'[0-9a-f]{64}', r['sha256']) for r in FROZEN_BINDINGS.values()),
            'Fresh probe/qualification/current-double-backup bindings are not finalized; no authoring is possible')
    require((REPO / 'tmp').resolve() == original.FIXED_TMP_REAL and
            WORK.resolve() == original.FIXED_TMP_REAL / 'physics_courseware_layout_revision_20261024',
            'Fixed private tmp/evidence root moved')
    directory_is_physical(MATERIAL, WORK)
    pins, refs = {}, {}
    for rel, digest in HELPER_PINS.items():
        protect(REPO / rel, digest, pins)
    protect(Path(__file__), proof.file_sha(Path(__file__)), pins)
    for name, record in FROZEN_BINDINGS.items():
        path = WORK / record['relative']
        raw = protect(path, record['sha256'], pins)
        refs[name] = {'path': str(path), 'sha256': record['sha256'], 'bytes': len(raw)}
    receipt_path = Path(refs['backupReceipt']['path'])
    receipt = json.loads(receipt_path.read_bytes())
    files = validate_backup_shape(receipt)
    protect(STAGE_TOOL, receipt['stageTool']['sha256'], pins)
    require(readonly_backup_loader(receipt_path, refs['backupReceipt']['sha256'], receipt['stageTool']['sha256']) == receipt,
            'Fresh double backup failed the independent read-only stage verifier')
    recheck_material_closure(receipt, files, pins)
    for record in receipt['protectedFiles']:
        protect(Path(record['path']), record['sha256'], pins, expected_size=record['bytes'])
    for record in receipt['upstreamSnapshots']:
        require(MATERIAL / 'upstream_snapshot' == Path(record['path']).parent, 'Snapshot escaped fixed amendment path')
        require(protect(Path(record['path']), record['sha256'], pins, expected_size=record['bytes']) ==
                protect(Path(record['original']['path']), record['original']['sha256'], pins), 'Snapshot no longer exact original bytes')
    q = json.loads(Path(refs['qualification']['path']).read_bytes())
    probe = json.loads(Path(refs['probe']['path']).read_bytes())
    require(q['pdfSha256'] == probe['page']['pdfSha256'] == BASE_PDF_SHA and
            q['pptxSha256'] == files['lesson.pptx']['sha256'] and
            Path(q['pdf']) == SOURCE_DIRECTORY / 'lesson.pdf' and
            Path(q['pptx']) == SOURCE_DIRECTORY / 'lesson.pptx' and
            q['upstreamProbe']['sha256'] == refs['probe']['sha256'] and
            q['scopeSeed']['sha256'] == refs['scopeSeed']['sha256'], 'Fresh actual qualification/source provenance differs')
    require(q['completeOriginalPptxPicture'] == probe['page']['pictures'][1] and
            q['outsideAnswerAndVectorVAndAEntireRootPreserved'] is True and
            any(r['start'] == 731 and r['end'] == 888 for r in q['outsideRootBlocks']), 'Outside original answer/vector root proof missing')
    require(q['questionGroup']['end'] == 292 and q['questionGroup']['nativeGlyphText'].startswith('题目') and
            q['answerGroup']['start'] == 616 and q['answerGroup']['nativeGlyphText'] == '参考答案',
            'Fixed adjacent question/answer native boundary differs')
    pdf = Path(receipt['backup']) / 'lesson.pdf'
    reader = PdfReader(pdf)
    before = document_snapshot(reader)
    require(before['pages'][12]['resources'] == q['originalPageResourcesSemanticSha256'], 'Original p13 resources differ')
    modified, kept, outside, envelopes = remove_qualified_span(reader.pages[12], reader, q)
    svg, picture = verify_picture_archive(q, Path(receipt['backup']) / 'lesson.pptx', pins)
    raw_source = protect(Path(q['rawSourceSvg']['path']), q['rawSourceSvg']['sha256'], pins,
                         expected_size=q['rawSourceSvg']['bytes'])
    provenance = verify_source_outline(raw_source, svg, q)
    overlay, frame = original_overlay(svg, q['completeOriginalPptxSvg']['sha256'], picture)
    context = {'receipt': receipt, 'files': files, 'refs': refs, 'pins': pins, 'qualification': q,
               'probeTree': tree_files(PROBE_DIRECTORY), 'reader': reader, 'before': before,
               'modified': modified, 'retained': kept, 'outside': outside, 'envelopes': envelopes,
               'svg': overlay, 'frame': frame, 'originalSvgProvenance': provenance, 'sourcePdf': pdf}
    recheck_context(context)
    return context


def recheck_context(context):
    recheck_material_closure(context['receipt'], context['files'], context['pins'])
    for path, digest in context['pins'].items():
        independent_file(path)
        require(proof.file_sha(path) == digest, 'Input/source/voice/hold/helper changed: ' + str(path))
    require(tree_files(PROBE_DIRECTORY) == context['probeTree'], 'Immutable fresh probe closure changed')
    r = context['receipt']
    readonly_backup_loader(Path(context['refs']['backupReceipt']['path']),
                           context['refs']['backupReceipt']['sha256'], r['stageTool']['sha256'])


def write_exclusive(path, raw):
    require(path.parent == OUTPUT and path.name in {
        'p13-original-picture-overlay.svg', 'p13-vector-donor.pdf', 'p13-donor-job.json',
        'lesson.pdf', 'p13-source.png', 'p13-candidate.png', 'p28-source.png',
        'p28-carried-forward.png', 'CANDIDATE_STRUCTURAL_REPORT.json'}, 'Unapproved private output name/path')
    directory_is_physical(OUTPUT, WORK)
    with path.open('xb') as out:
        out.write(raw); out.flush(); os.fsync(out.fileno())
    independent_file(path)


def render_exclusive_png(pdf, page, target):
    require(page in (13, 28) and target.parent == OUTPUT, 'Only the two fixed QA pages may render')
    # No output prefix: Poppler emits PNG to stdout. The ONLY final write is
    # our O_EXCL file creation, never Poppler's replace-existing output path.
    run = subprocess.run([str(original.POPPLER), '-f', str(page), '-l', str(page), '-singlefile',
                          '-scale-to-x', '1280', '-scale-to-y', '720', '-png', str(pdf)],
                         stdin=subprocess.DEVNULL, capture_output=True, check=True, timeout=180)
    raw = run.stdout
    require(raw[:8] == b'\x89PNG\r\n\x1a\n' and Image.open(io.BytesIO(raw)).size == (1280, 720),
            'Poppler stdout is not the expected full 1280x720 PNG')
    write_exclusive(target, raw)
    return target


def author(context):
    recheck_context(context)
    attempt = OUTPUT.parent
    require(not attempt.exists() and not attempt.is_symlink(), 'Never reuse/overwrite the single private candidate attempt')
    original.safe_directory(WORK, 'candidates', create=True)
    original.safe_directory(WORK, 'candidates/' + ATTEMPT, create=True)
    original.safe_directory(WORK, 'candidates/' + ATTEMPT + '/A02', create=True)
    svg_file, donor_file = OUTPUT / 'p13-original-picture-overlay.svg', OUTPUT / 'p13-vector-donor.pdf'
    write_exclusive(svg_file, context['svg'])
    job = OUTPUT / 'p13-donor-job.json'
    write_exclusive(job, probe_json_bytes({'svg': str(svg_file), 'pdf': str(donor_file)}))
    subprocess.run([str(original.NODE), '--input-type=module', '-e', original.CHROME_JS, str(job)],
                   cwd=REPO, stdin=subprocess.DEVNULL, check=True, capture_output=True, timeout=180)
    independent_file(donor_file)
    donor = PdfReader(donor_file)
    donor_gate = verify_no_xobject_donor(donor, context['reader'].pages[12], context['frame'])
    writer = PdfWriter(); writer.clone_document_from_reader(context['reader'])
    page = writer.pages[12]
    boxes = {k: page.raw_get(k) for k in BOX_KEYS if k in page}
    had_annots = '/Annots' in page
    annots = page.raw_get('/Annots') if had_annots else None
    content = DecodedStreamObject(); content.set_data(context['modified'].get_data())
    page[NameObject('/Contents')] = writer._add_object(content)
    proof.isolated_resources(page)
    page.merge_page(donor.pages[0], over=True, expand=False)
    if had_annots: page[NameObject('/Annots')] = annots
    elif '/Annots' in page: del page['/Annots']
    v2.restore_original_box_entries(page, boxes)
    out_bytes = io.BytesIO(); writer.write(out_bytes)
    output = OUTPUT / 'lesson.pdf'
    write_exclusive(output, out_bytes.getvalue())
    reread = PdfReader(output)
    structural = verify_candidate_structure(context['before'], reread, context['retained'], context['outside'])
    source_png = render_exclusive_png(context['sourcePdf'], 13, OUTPUT / 'p13-source.png')
    candidate_png = render_exclusive_png(output, 13, OUTPUT / 'p13-candidate.png')
    pixel = exact_pixel_difference(source_png, candidate_png, context['envelopes'], context['frame'])
    carry_before = render_exclusive_png(context['sourcePdf'], 28, OUTPUT / 'p28-source.png')
    carry_after = render_exclusive_png(output, 28, OUTPUT / 'p28-carried-forward.png')
    require(np.array_equal(np.asarray(Image.open(carry_before).convert('RGB')),
                           np.asarray(Image.open(carry_after).convert('RGB'))), 'Carried-forward p28 rendered pixels changed')
    recheck_context(context)
    result = {'schemaVersion': 1, 'kind': 'a02_p013_only_private_pdf_candidate',
        'status': 'candidate_only_not_visually_reviewed', 'amendmentId': AMENDMENT_ID,
        'courseId': 'dawua', 'course': '大学物理A', 'lessonNo': 2,
        'basePdfSha256': BASE_PDF_SHA, 'pageCount': 34, 'deltaTargetPages': [13],
        'carriedForwardTargets': [28], 'actualVisualResolutionTargets': [13, 28],
        'nonTargetPages': NON_TARGETS, 'sourcePdf': str(context['sourcePdf']),
        'sourcePdfSha256': proof.file_sha(context['sourcePdf']), 'candidatePdf': str(output),
        'candidatePdfSha256': proof.file_sha(output), 'evidence': context['refs'],
        'authorTool': {'path': str(Path(__file__)), 'sha256': proof.file_sha(Path(__file__))},
        'helperPins': HELPER_PINS, 'callerAffirmedArtifactEditMarker': True,
        'completeOriginalPptxSvgSha256': context['qualification']['completeOriginalPptxSvg']['sha256'],
        'originalFrameEMU': context['qualification']['completeOriginalPptxPicture']['frameEMU'],
        'originalSvgProvenance': context['originalSvgProvenance'],
        'diagramSpanInclusive': context['qualification']['candidateInclusiveSpan'],
        'donorProof': donor_gate, 'donorPdfSha256': proof.file_sha(donor_file),
        'overlaySvgSha256': proof.file_sha(svg_file), 'targetPageStructuralProof': structural,
        'p13PixelDifference': pixel,
        'p28CarryProof': {'sourcePng': str(carry_before), 'sourcePngSha256': proof.file_sha(carry_before),
            'candidatePng': str(carry_after), 'candidatePngSha256': proof.file_sha(carry_after),
            'changedPixels': 0, 'rawDecodedContentsAndResourcesUnchanged': True, 'humanViewed': False},
        'protectedInputFiles': [{'path': str(p), 'sha256': h} for p, h in sorted(context['pins'].items(), key=lambda r: str(r[0]))],
        'allCanonicalBackupStagingFilesAndVoiceHoldLedgerReverified': True,
        'publicWrites': 0, 'ttsCalls': 0, 'voiceFilesWritten': 0, 'originalSourceFilesWritten': 0,
        'visualReviewPassed': False, 'holdResolved': False, 'publicationAllowed': False,
        'limitations': ['Structural, resource, glyph and exact zero-padding pixel proofs are not visual approval.',
            'Only p13 is a delta. The 33 other pages, especially previously repaired p28, retain current baseline contents/resources.',
            'No old source/plan/hold/voice/evidence is modified. No new listening, ASR inference, video QA, source commit or publication is performed.',
            'Root must actually view the new p13 candidate and full original SVG plus carried-forward p28, then separately approve the candidate.']}
    report = OUTPUT / 'CANDIDATE_STRUCTURAL_REPORT.json'
    write_exclusive(report, probe_json_bytes(result))
    recheck_context(context)
    print(json.dumps({'report': str(report), 'sha256': proof.file_sha(report),
                      'candidatePdf': str(output), 'candidatePdfSha256': result['candidatePdfSha256'],
                      'visualReviewPassed': False, 'publicWrites': 0}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--authoring-authorized', action='store_true')
    parser.add_argument('--preflight-only', action='store_true')
    parser.add_argument('--attempt', default=ATTEMPT)
    args = parser.parse_args()
    mode = validate_invocation(args)
    context = preflight()
    if mode == 'preflight':
        print(json.dumps({'readOnlyPreflight': True, 'pdfWrites': 0,
                          'deltaTargetPages': [13], 'carriedForwardTargets': [28]}, ensure_ascii=False))
        return
    author(context)


if __name__ == '__main__':
    main()
