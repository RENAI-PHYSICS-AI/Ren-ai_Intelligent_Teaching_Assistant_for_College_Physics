"""Pure in-memory regression tests; never render/author a real course PDF."""
from __future__ import annotations

import argparse
import copy
import io
import stat
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np
from lxml import etree as E
from PIL import Image
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (ArrayObject, ContentStream, DecodedStreamObject,
    DictionaryObject, FloatObject, NameObject, NumberObject, RectangleObject)

import repair_physics_a02_p013_amended_candidate as a


def stream(raw):
    out = DecodedStreamObject()
    out.set_data(raw)
    return out


def reader_of(writer):
    # Synthetic fixture bytes only, no file ever created.
    out = io.BytesIO()
    writer.write(out)
    return PdfReader(io.BytesIO(out.getvalue()))


def source_fixture():
    w = PdfWriter()
    for i in range(34):
        page = w.add_blank_page(width=960, height=540)
        page[NameObject('/Contents')] = w._add_object(stream(b'q 0 g 1 1 2 2 re f Q'))
    font = DictionaryObject({NameObject('/Type'): NameObject('/Font'),
        NameObject('/Subtype'): NameObject('/Type1'), NameObject('/BaseFont'): NameObject('/Helvetica'),
        NameObject('/Encoding'): NameObject('/WinAnsiEncoding')})
    p = w.pages[12]
    p[NameObject('/Resources')] = DictionaryObject({NameObject('/Font'):
        DictionaryObject({NameObject('/F1'): w._add_object(font)})})
    raw = (b'q q q 0 0 100 100 re W n BT /F1 12 Tf 1 0 0 1 0 0 Tm (Question) Tj ET Q '
           b'q 10 20 30 40 re W n 12 22 10 10 re f Q '
           b'q 100 0 100 100 re W n BT /F1 12 Tf 1 0 0 1 100 0 Tm (Answer) Tj ET Q Q Q '
           b'q 0.2 w 200 200 m 210 210 l S Q')
    p[NameObject('/Contents')] = w._add_object(stream(raw))
    return reader_of(w)


def qualification(reader):
    page = reader.pages[12]
    cs, fonts, glyphs, _ = a.proof.page_model(page, reader)
    groups = [g for g in a.inspect_groups(cs.operations) if g['depth'] == 3]
    selected = groups[1]
    start, end = selected['start'], selected['end']
    keep = a.glyph_records([g for g in glyphs if not start <= g['op'] <= end])
    matrix = [1., 0., 0., 1., 0., 0.]
    state = {'matrix': matrix, 'clipPt': [0., 0., 960., 540.],
             'openTextObjects': 0, 'pendingPath': False}
    return {'status': 'structurally_eligible_only_not_repair_approval', 'errors': [], 'page': 13,
        'contentDecodedSha256': a.sha(page.get_contents().get_data()),
        'originalAllGlyphRecordsSha256': a.sha(a.probe_json_bytes(glyphs)),
        'allOperationsSha256': a.op_sha(cs.operations), 'candidateInclusiveSpan': [start, end],
        'exactDirectSiblingGroups': [{**selected, 'individuallyBalancedQ': True,
            'individuallyBalancedText': True, 'noPendingPathAtGroupEnd': True}],
        'removedNativeGlyphText': '', 'preservedOutsideOperationsSha256':
            a.op_sha(cs.operations[:start] + cs.operations[end + 1:]),
        'preservedOutsideOperationCount': len(cs.operations[:start] + cs.operations[end + 1:]),
        'retainedNativeGlyphCount': len(keep), 'retainedNativeText': ''.join(g['char'] for g in keep),
        'retainedNativeGlyphRecordsSha256': a.sha(a.probe_json_bytes(keep)),
        'firstClipRectangle': {'index': start + 1, 'args': [10, 20, 30, 40]},
        'spanBoundaryGraphicsStateBefore': state,
        'spanBoundaryGraphicsStateAfter': copy.deepcopy(state)}


def valid_candidate():
    source = source_fixture()
    q = qualification(source)
    modified, keep, outside, _ = a.remove_qualified_span(source.pages[12], source, q)
    snapshot = a.document_snapshot(source)
    w = PdfWriter()
    w.clone_document_from_reader(source)
    w.pages[12][NameObject('/Contents')] = w._add_object(stream(modified.get_data()))
    return source, snapshot, w, keep, outside


class IdentityAndInvocation(unittest.TestCase):
    def identity(self):
        return {'amendmentId': a.AMENDMENT_ID, 'courseId': 'dawua', 'lessonNo': 2,
                'currentPdfSha256': a.BASE_PDF_SHA, 'deltaTargetPages': [13],
                'carriedForwardTargets': [28], 'pageCount': 34}
    def test_current_exact_identity(self): a.validate_identity(self.identity())
    def test_wrong_or_legacy_baseline(self):
        x = self.identity(); x['currentPdfSha256'] = 'a' * 64
        with self.assertRaises(ValueError): a.validate_identity(x)
    def test_only_one_delta_not_p28(self):
        for pages in ([13, 28], [28], [], [12], [13, 13]):
            x = self.identity(); x['deltaTargetPages'] = pages
            with self.subTest(pages=pages), self.assertRaises(ValueError): a.validate_identity(x)
    def test_wrong_course_lesson_count_or_carry(self):
        for key, value in [('courseId', 'dawub'), ('lessonNo', 1), ('pageCount', 33),
                           ('carriedForwardTargets', []), ('amendmentId', 'generic')]:
            x = self.identity(); x[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError): a.validate_identity(x)
    def args(self, **kwargs):
        return argparse.Namespace(**{'authoring_authorized': False, 'preflight_only': False,
                                     'attempt': a.ATTEMPT, **kwargs})
    def test_default_is_read_only(self): self.assertEqual(a.validate_invocation(self.args()), 'preflight')
    def test_explicit_preflight_is_read_only(self):
        self.assertEqual(a.validate_invocation(self.args(preflight_only=True)), 'preflight')
    def test_explicit_author_only(self):
        self.assertEqual(a.validate_invocation(self.args(authoring_authorized=True)), 'author')
    def test_author_cannot_mix_preflight(self):
        with self.assertRaises(ValueError): a.validate_invocation(self.args(authoring_authorized=True, preflight_only=True))
    def test_wrong_or_reused_attempt_name(self):
        for value in ('../a02-p013-amended-001', 'a02-p013-amended-002', 'original-svg-001', '', '/tmp'):
            with self.subTest(value=value), self.assertRaises(ValueError): a.validate_invocation(self.args(attempt=value))
    def test_unfinalized_real_bindings_fail_before_any_author(self):
        with patch.object(a, 'FROZEN_BINDINGS', None), patch.object(a, 'author') as author:
            with self.assertRaises(ValueError): a.preflight()
            author.assert_not_called()
    def test_default_main_never_calls_author(self):
        with patch.object(sys, 'argv', ['tool']), patch.object(a, 'preflight', return_value={}), patch.object(a, 'author') as author:
            a.main()
            author.assert_not_called()


class QualifiedRemoval(unittest.TestCase):
    def setUp(self):
        self.reader = source_fixture(); self.q = qualification(self.reader)
    def runq(self, q=None):
        return a.remove_qualified_span(self.reader.pages[12], self.reader, q or self.q)
    def test_exact_groups_keep_question_answer_and_outer_vector(self):
        modified, keep, outside, clips = self.runq()
        self.assertEqual(''.join(g['char'] for g in keep), 'QuestionAnswer')
        self.assertEqual(len(clips), 1)
        self.assertEqual(clips[0]['boundsPt'], [10., 20., 40., 60.])
        self.assertEqual(a.op_sha(modified.operations), a.op_sha(outside))
    def mutate_fail(self, fn):
        q = copy.deepcopy(self.q); fn(q)
        with self.assertRaises((ValueError, KeyError, IndexError)): self.runq(q)
    def test_wrong_page(self): self.mutate_fail(lambda q: q.__setitem__('page', 28))
    def test_status_not_success(self): self.mutate_fail(lambda q: q.__setitem__('status', 'needs_review'))
    def test_nonempty_or_malformed_errors(self):
        for errors in (['unknown'], {}, None):
            with self.subTest(errors=errors): self.mutate_fail(lambda q: q.__setitem__('errors', errors))
    def test_content_sha_changed(self): self.mutate_fail(lambda q: q.__setitem__('contentDecodedSha256', '0'*64))
    def test_all_ops_sha_changed(self): self.mutate_fail(lambda q: q.__setitem__('allOperationsSha256', '0'*64))
    def test_start_inside_group(self): self.mutate_fail(lambda q: q['candidateInclusiveSpan'].__setitem__(0, q['candidateInclusiveSpan'][0]+1))
    def test_end_past_group(self): self.mutate_fail(lambda q: q['candidateInclusiveSpan'].__setitem__(1, q['candidateInclusiveSpan'][1]+1))
    def test_group_parent_changed(self): self.mutate_fail(lambda q: q['exactDirectSiblingGroups'][0].__setitem__('parentStart', 999))
    def test_group_digest_changed(self): self.mutate_fail(lambda q: q['exactDirectSiblingGroups'][0].__setitem__('operationsSha256', '0'*64))
    def test_group_balance_flags_mandatory(self): self.mutate_fail(lambda q: q['exactDirectSiblingGroups'][0].__setitem__('noPendingPathAtGroupEnd', False))
    def test_outside_ops_changed(self): self.mutate_fail(lambda q: q.__setitem__('preservedOutsideOperationsSha256', '0'*64))
    def test_outside_glyph_byte_hash_changed(self): self.mutate_fail(lambda q: q.__setitem__('retainedNativeGlyphRecordsSha256', '0'*64))
    def test_original_clip_changed(self): self.mutate_fail(lambda q: q['firstClipRectangle']['args'].__setitem__(0, 11))
    def test_inherited_clip_changed(self):
        self.mutate_fail(lambda q: (q['spanBoundaryGraphicsStateBefore']['clipPt'].__setitem__(0, 5), q['spanBoundaryGraphicsStateAfter']['clipPt'].__setitem__(0, 5)))
    def test_unbalanced_boundary(self): self.mutate_fail(lambda q: q['spanBoundaryGraphicsStateAfter'].__setitem__('pendingPath', True))
    def test_hidden_image_and_unknown_effects(self):
        for op in (b'Do', b'INLINE IMAGE', b'BI', b'sh', b'BX', b'evil'):
            with self.subTest(op=op), self.assertRaises(ValueError): a.audit_balanced_group([([], b'q'), ([], op), ([], b'Q')])
    def test_crossing_text_and_unpainted_path_rejected(self):
        for ops in ([([],b'q'),([],b'BT'),([],b'Q')], [([],b'q'),([0,0],b'm'),([],b'Q')],
                    [([],b'q'),([],b'ET'),([],b'Q')]):
            with self.subTest(ops=ops), self.assertRaises(ValueError): a.audit_balanced_group(ops)


class OriginalSvg(unittest.TestCase):
    def fixture(self):
        raw = b'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="960" viewBox="0 0 500 480"><g><path d="M0 0 L10 0 L0 10z" fill="#f00"/><metadata>original</metadata></g></svg>'
        frame = [10, 20, 100, 96]
        return raw, {'svgSha256': a.sha(raw), 'viewBox':'0 0 500 480', 'crop':[],
            'ancestorGroupTransforms':[], 'localTransform':{'attributes':{}},
            'frameEMU':[v*9525 for v in frame], 'frame1280px':frame}
    def test_contain_only_original_descendants_and_color(self):
        raw, pic = self.fixture(); out, frame = a.original_overlay(raw, a.sha(raw), pic)
        root = E.fromstring(out)
        placed = root[-1][0]
        self.assertEqual(placed.get('preserveAspectRatio'), 'xMidYMid meet')
        self.assertEqual(E.tostring(E.fromstring(raw)[0], method='c14n'), E.tostring(placed[0], method='c14n'))
    def test_source_bytes_changed(self):
        raw, pic = self.fixture()
        with self.assertRaises(ValueError): a.original_overlay(raw+b' ', a.sha(raw), pic)
    def test_crop_group_rotation_rejected(self):
        for field, value in [('crop',[1]), ('ancestorGroupTransforms',[1]), ('localTransform',{'attributes':{'rot':'1'}})]:
            raw, pic = self.fixture(); pic[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError): a.original_overlay(raw, a.sha(raw), pic)
    def test_frame_not_emu_exact(self):
        raw,pic=self.fixture();pic['frame1280px'][0]+=1
        with self.assertRaises(ValueError):a.original_overlay(raw,a.sha(raw),pic)
    def test_frame_outside_page(self):
        raw,pic=self.fixture();pic['frameEMU']=[0,0,2000*9525,2000*9525];pic['frame1280px']=[0,0,2000,2000]
        with self.assertRaises(ValueError):a.original_overlay(raw,a.sha(raw),pic)
    def test_no_text_raster_use_script_style_or_url(self):
        for tag in ('text','image','use','script','foreignObject','style'):
            raw,pic=self.fixture();raw=raw.replace(b'<g>',('<g><'+tag+'/>').encode());pic['svgSha256']=a.sha(raw)
            with self.subTest(tag=tag),self.assertRaises(ValueError):a.original_overlay(raw,a.sha(raw),pic)
    def test_no_external_attribute_or_local_fragment(self):
        for attr in ('href="http://example.invalid/x"', 'fill="url(#x)"'):
            raw,pic=self.fixture();raw=raw.replace(b'<g>',('<g '+attr+'>').encode());pic['svgSha256']=a.sha(raw)
            with self.subTest(attr=attr),self.assertRaises(ValueError):a.original_overlay(raw,a.sha(raw),pic)


class DocumentPreservation(unittest.TestCase):
    def test_exact_current_p28_and_all33_untouched(self):
        _,before,w,keep,outside=valid_candidate()
        got=a.verify_candidate_structure(before,reader_of(w),keep,outside)
        self.assertEqual(len(got['untouchedPages']),33)
        self.assertIn(28,[r['page'] for r in got['untouchedPages']])
    def test_non_target_contents_change_including_p28(self):
        for index in (0,27,33):
            _,before,w,keep,outside=valid_candidate();w.pages[index][NameObject('/Contents')]=w._add_object(stream(b'q Q'))
            with self.subTest(index=index),self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_p28_raw_encoding_must_not_be_rewritten_even_same_decoded(self):
        _,before,w,keep,outside=valid_candidate();w.pages[27][NameObject('/Contents')]=w._add_object(w.pages[27].get_contents().flate_encode())
        with self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_non_target_resource_name_change(self):
        _,before,w,keep,outside=valid_candidate();w.pages[27][NameObject('/Resources')]=DictionaryObject({NameObject('/Different'):NumberObject(1)})
        with self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_box_value_or_presence_change(self):
        for key,value in [('/CropBox',RectangleObject([0,0,960,540])),('/Rotate',NumberObject(90)),('/UserUnit',NumberObject(2))]:
            _,before,w,keep,outside=valid_candidate();w.pages[12][NameObject(key)]=value
            with self.subTest(key=key),self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_annotation_changed(self):
        _,before,w,keep,outside=valid_candidate();w.pages[27][NameObject('/Annots')]=ArrayObject([DictionaryObject({NameObject('/Subtype'):NameObject('/Link'),NameObject('/Rect'):RectangleObject([0,0,1,1])})])
        with self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_catalog_names_or_metadata_changed(self):
        _,before,w,keep,outside=valid_candidate();w.root_object[NameObject('/Names')]=DictionaryObject()
        with self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_original_font_changed(self):
        _,before,w,keep,outside=valid_candidate();w.pages[12]['/Resources']['/Font']['/F1'][NameObject('/BaseFont')]=NameObject('/Courier')
        with self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_retained_glyph_bytes_or_font_state_changed(self):
        _,before,w,keep,outside=valid_candidate();w.pages[12][NameObject('/Contents')]=w._add_object(stream(b'q Q'))
        with self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_outside_vector_root_changed_or_duplicated(self):
        _,before,w,keep,outside=valid_candidate();bad=ContentStream(None,None);bad.operations=outside+outside
        w.pages[12][NameObject('/Contents')]=w._add_object(stream(bad.get_data()))
        with self.assertRaises(ValueError):a.verify_candidate_structure(before,reader_of(w),keep,outside)
    def test_wrong_page_count(self):
        w=PdfWriter();w.add_blank_page(width=960,height=540)
        with self.assertRaises(ValueError):a.document_snapshot(reader_of(w))


class DonorGate(unittest.TestCase):
    def donor(self):
        w=PdfWriter();p=w.add_blank_page(width=960,height=540)
        p[NameObject('/Contents')]=w._add_object(stream(b'q 15 450 75 75 re W n 0 0 960 540 re f Q'))
        return w
    def test_strict_no_xobject_original_gate_preserved(self):
        source=source_fixture();got=a.verify_no_xobject_donor(reader_of(self.donor()),source.pages[12],[20,20,100,100])
        self.assertTrue(got['originalNoXObjectGateUnchanged']);self.assertEqual(got['formCount'],0)
    def test_unused_image_form_font_pattern_or_gstate_mask_rejected(self):
        changes=[('/XObject',DictionaryObject({NameObject('/X1'):DictionaryObject()})),
                 ('/Font',DictionaryObject({NameObject('/F1'):DictionaryObject()})),
                 ('/Pattern',DictionaryObject()),('/Shading',DictionaryObject()),
                 ('/ExtGState',DictionaryObject({NameObject('/G1'):DictionaryObject({NameObject('/SMask'):NameObject('/None')})}))]
        for key,value in changes:
            w=self.donor();w.pages[0]['/Resources'][NameObject(key)]=value
            with self.subTest(key=key),self.assertRaises(ValueError):a.verify_no_xobject_donor(reader_of(w),source_fixture().pages[12],[20,20,100,100])
    def test_hidden_image_do_unknown_operator_or_unbounded_paint(self):
        for raw in (b'q /X Do Q',b'q BI ID EI Q',b'q 0 0 10 10 re f Q',b'q evil Q'):
            w=self.donor();w.pages[0][NameObject('/Contents')]=w._add_object(stream(raw))
            with self.subTest(raw=raw),self.assertRaises(Exception):a.verify_no_xobject_donor(reader_of(w),source_fixture().pages[12],[20,20,100,100])
    def test_donor_action_rejected(self):
        w=self.donor();w.root_object[NameObject('/OpenAction')]=DictionaryObject()
        with self.assertRaises(ValueError):a.verify_no_xobject_donor(reader_of(w),source_fixture().pages[12],[20,20,100,100])
    def test_donor_annotation_rejected(self):
        w=self.donor();w.pages[0][NameObject('/Annots')]=ArrayObject([DictionaryObject()])
        with self.assertRaises(ValueError):a.verify_no_xobject_donor(reader_of(w),source_fixture().pages[12],[20,20,100,100])


class ZeroPadding(unittest.TestCase):
    def diff(self,point):
        x=np.zeros((720,1280,3),dtype=np.uint8);y=x.copy();y[point[1],point[0]]=(255,255,255)
        with patch.object(a.v2.Image,'open',side_effect=[Image.fromarray(x),Image.fromarray(y)]),patch.object(a.v2,'file_sha',return_value='a'*64):
            return a.exact_pixel_difference(Path('before.png'),Path('after.png'),[{'boundsPage1280px':[10,10,20,20]}],[30,30,10,10])
    def test_inside_old_clip(self):self.assertEqual(self.diff((12,12))['changedPixels'],1)
    def test_inside_exact_original_frame(self):self.assertEqual(self.diff((32,32))['addedPaddingPixels'],0)
    def test_one_pixel_padding_not_allowed(self):
        with self.assertRaises(ValueError):self.diff((9,12))
    def test_between_clip_and_frame_not_allowed(self):
        with self.assertRaises(ValueError):self.diff((25,12))
    def test_page_border_not_allowed(self):
        with self.assertRaises(ValueError):self.diff((0,0))


class CurrentBackupAndProtectedInputs(unittest.TestCase):
    def receipt(self):
        names=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf','assets/original.svg']
        files=[{'relative':n,'sha256':a.BASE_PDF_SHA if n=='lesson.pdf' else 'a'*64,'bytes':10} for n in names]
        return {'schemaVersion':1,'kind':'a02_p013_current_baseline_backup',
            'amendmentId':a.AMENDMENT_ID,'productionId':'physics-full-2ab-20261024',
            'courseId':'dawua','lessonNo':2,'currentPdfSha256':a.BASE_PDF_SHA,
            'deltaTargetPages':[13],'carriedForwardTargets':[28],'actualVisualResolutionTargets':[13,28],
            'source':str(a.SOURCE_DIRECTORY),'backup':str(a.MATERIAL/'backups/current-A02'),
            'staging':str(a.MATERIAL/'staging/current-A02'),'files':files,
            'sourceHashes':{n:{'path':str(a.SOURCE_DIRECTORY/n),'sha256':next(f['sha256'] for f in files if f['relative']==n)} for n in names[:5]},
            'canonicalFilesChanged':False,'voiceFilesChanged':False,'reviewApprovalsCreated':False,'workerOrTtsStarted':False}
    def test_current_complete_receipt_shape(self):self.assertEqual(len(a.validate_backup_shape(self.receipt())),6)
    def test_wrong_legacy_pdf_or_receipt_type(self):
        for key,value in [('currentPdfSha256','b'*64),('kind','old_pi_backup'),('pageCount',33),
                          ('source','D:/other'),('actualVisualResolutionTargets',[13])]:
            r=self.receipt();r[key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):a.validate_backup_shape(r)
    def test_missing_nonpdf_core(self):
        r=self.receipt();r['files']=[f for f in r['files'] if f['relative']!='lesson.md']
        with self.assertRaises((ValueError,KeyError)):a.validate_backup_shape(r)
    def test_relative_traversal_absolute_ads_case_duplicate_reject(self):
        for rel in ('../outside','D:/other','assets/../a.svg','assets/a.svg:stream','/absolute','assets//a.svg'):
            r=self.receipt();r['files'][-1]['relative']=rel
            with self.subTest(rel=rel),self.assertRaises(ValueError):a.validate_backup_shape(r)
        r=self.receipt();r['files'].append({**r['files'][0],'relative':'LESSON.MD'})
        with self.assertRaises(ValueError):a.validate_backup_shape(r)
    def test_core_hash_or_path_differs(self):
        for key,value in [('sha256','c'*64),('path','D:/other/lesson.md')]:
            r=self.receipt();r['sourceHashes']['lesson.md'][key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):a.validate_backup_shape(r)
    def test_backup_cannot_claim_any_production_mutation(self):
        for key in ('canonicalFilesChanged','voiceFilesChanged','reviewApprovalsCreated','workerOrTtsStarted'):
            r=self.receipt();r[key]=True
            with self.subTest(key=key),self.assertRaises(ValueError):a.validate_backup_shape(r)
    def run_closure(self,change=None,inode_alias=False):
        r=self.receipt();files=a.validate_backup_shape(r)
        expected={rel:{'sha256':f['sha256'],'bytes':f['bytes']} for rel,f in files.items()}
        def tree(root):
            got=copy.deepcopy(expected)
            if change and Path(root)==a.SOURCE_DIRECTORY:change(got)
            return got
        calls=[]
        def fake_protect(path,digest,pins,expected_size=None):calls.append((str(path),digest,expected_size));pins[path]=digest;return b'fixture'
        def fstat(path,*args,**kwargs):return SimpleNamespace(st_dev=1,st_ino=1 if inode_alias else str(path))
        with patch.object(a,'tree_files',side_effect=tree),patch.object(a,'protect',side_effect=fake_protect),patch.object(Path,'stat',fstat):
            a.recheck_material_closure(r,files,{})
        return calls
    def test_every_canonical_backup_staging_entry_rehashed_not_only_protected(self):
        calls=self.run_closure();self.assertEqual(len(calls),18)
        self.assertIn(str(a.SOURCE_DIRECTORY/'assets/original.svg'),[c[0] for c in calls])
        self.assertIn(str(a.SOURCE_DIRECTORY/'lesson.pdf'),[c[0] for c in calls])
    def test_nonpdf_original_asset_changed_before_or_after_reject(self):
        with self.assertRaises(ValueError):self.run_closure(lambda x:x['assets/original.svg'].__setitem__('sha256','d'*64))
    def test_canonical_pdf_must_still_be_current_during_author(self):
        with self.assertRaises(ValueError):self.run_closure(lambda x:x['lesson.pdf'].__setitem__('sha256','d'*64))
    def test_unknown_new_canonical_file_reject(self):
        with self.assertRaises(ValueError):self.run_closure(lambda x:x.__setitem__('extra',{'sha256':'d'*64,'bytes':1}))
    def test_cross_tree_inode_alias_reject(self):
        with self.assertRaises(ValueError):self.run_closure(inode_alias=True)
    def test_nlink2_regular_file_reject(self):
        with patch.object(Path,'lstat',return_value=SimpleNamespace(st_mode=stat.S_IFREG,st_nlink=2)),patch.object(Path,'is_symlink',return_value=False):
            with self.assertRaises(ValueError):a.independent_file(Path('source'))
    def test_symlink_regular_file_reject(self):
        with patch.object(Path,'lstat',return_value=SimpleNamespace(st_mode=stat.S_IFREG,st_nlink=1)),patch.object(Path,'is_symlink',return_value=True):
            with self.assertRaises(ValueError):a.independent_file(Path('source'))
    def test_no_author_write_if_recheck_fails(self):
        with patch.object(a,'recheck_context',side_effect=ValueError('old hold drift')),patch.object(a,'write_exclusive') as save:
            with self.assertRaises(ValueError):a.author({})
            save.assert_not_called()
    def test_readonly_stage_loader_bound_exact_sha_and_receipt(self):
        path=a.MATERIAL/'BASELINE_BACKUP_RECEIPT.json';r=self.receipt()
        result={'path':str(path),'sha256':'b'*64,'receipt':r}
        with patch.object(a.proof,'file_sha',return_value='c'*64),patch.object(a.subprocess,'run',return_value=SimpleNamespace(stdout=__import__('json').dumps(result))) as proc:
            self.assertEqual(a.readonly_backup_loader(path,'b'*64,'c'*64),r)
            self.assertEqual(proc.call_args.args[0][-1],a.STAGE_READER_JS)
        result['sha256']='d'*64
        with patch.object(a.proof,'file_sha',return_value='c'*64),patch.object(a.subprocess,'run',return_value=SimpleNamespace(stdout=__import__('json').dumps(result))):
            with self.assertRaises(ValueError):a.readonly_backup_loader(path,'b'*64,'c'*64)
    def test_readonly_stage_loader_code_changed_no_child(self):
        with patch.object(a.proof,'file_sha',return_value='d'*64),patch.object(a.subprocess,'run') as proc:
            with self.assertRaises(ValueError):a.readonly_backup_loader(a.MATERIAL/'BASELINE_BACKUP_RECEIPT.json','b'*64,'c'*64)
            proc.assert_not_called()


class ExclusiveRender(unittest.TestCase):
    def png(self,size=(1280,720)):
        raw=io.BytesIO();Image.new('RGB',size).save(raw,format='PNG');return raw.getvalue()
    def test_renderer_stdout_only_then_exclusive_own_write(self):
        raw=self.png();dest=a.OUTPUT/'p13-source.png'
        with patch.object(a.subprocess,'run',return_value=SimpleNamespace(stdout=raw)) as run,patch.object(a,'write_exclusive') as save:
            self.assertEqual(a.render_exclusive_png(Path('original.pdf'),13,dest),dest)
            args=run.call_args.args[0]
            self.assertEqual(args[-1],'original.pdf');self.assertNotIn(str(dest),args)
            save.assert_called_once_with(dest,raw)
    def test_no_wrong_page_render(self):
        with patch.object(a.subprocess,'run') as run:
            with self.assertRaises(ValueError):a.render_exclusive_png(Path('original.pdf'),12,a.OUTPUT/'p13-source.png')
            run.assert_not_called()
    def test_wrong_canvas_or_non_png_not_written(self):
        for raw in (self.png((1279,720)),b'not-a-png'):
            with self.subTest(raw=raw[:8]),patch.object(a.subprocess,'run',return_value=SimpleNamespace(stdout=raw)),patch.object(a,'write_exclusive') as save:
                with self.assertRaises(ValueError):a.render_exclusive_png(Path('original.pdf'),13,a.OUTPUT/'p13-source.png')
                save.assert_not_called()
    def test_only_fixed_private_output_names(self):
        for path in (a.OUTPUT/'public.pdf',a.OUTPUT.parent/'lesson.pdf',a.SOURCE_DIRECTORY/'lesson.pdf'):
            with self.subTest(path=path),patch.object(a,'directory_is_physical') as directory:
                with self.assertRaises(ValueError):a.write_exclusive(path,b'no')
                directory.assert_not_called()


class InternalOpcRelationshipTargets(unittest.TestCase):
    SOURCE='ppt/slides/slide13.xml'
    def test_actual_three_root_absolute_image_targets(self):
        for target in ('/ppt/media/image27.png','/ppt/media/image28.png','/ppt/media/image12.svg'):
            with self.subTest(target=target):
                self.assertEqual(a.normalize_opc_part_target(self.SOURCE,target),target[1:])
    def test_actual_relative_fragment_media_form(self):
        for target in ('../media/coursemedia_notation.svg','../media/coursemedia_notation.png'):
            with self.subTest(target=target):
                self.assertEqual(a.normalize_opc_part_target(self.SOURCE,target),'ppt/media/'+target.split('/')[-1])
    def test_both_real_forms_resolve_same_exact_zip_bytes_and_hash(self):
        member='ppt/media/image12.svg';raw=b'fixed-original-svg-bytes';package={member:raw}
        for target in ('/ppt/media/image12.svg','../media/image12.svg'):
            actual=a.normalize_opc_part_target(self.SOURCE,target)
            self.assertEqual(actual,member);self.assertEqual(a.sha(package[actual]),a.sha(raw))
    def test_above_package_root_rejected_not_normpath_collapsed(self):
        for target in ('../../../ppt/media/image12.svg','/../ppt/media/image12.svg','../../..'):
            with self.subTest(target=target),self.assertRaises(ValueError):
                a.normalize_opc_part_target(self.SOURCE,target)
    def test_urls_drives_unc_and_data_rejected(self):
        for target in ('https://example.invalid/a.svg','file:///ppt/media/a.svg','C:/ppt/media/a.svg',
                       '//server/share/a.svg','data:image/svg+xml,original'):
            with self.subTest(target=target),self.assertRaises(ValueError):
                a.normalize_opc_part_target(self.SOURCE,target)
    def test_query_fragment_backslash_and_encoded_traversal_rejected(self):
        for target in ('../media/a.svg?x=1','../media/a.svg#glyph','..\\media\\a.svg',
                       '../%2e%2e/media/a.svg','../media/a%2f.svg'):
            with self.subTest(target=target),self.assertRaises(ValueError):
                a.normalize_opc_part_target(self.SOURCE,target)
    def test_empty_control_and_double_slash_rejected(self):
        for target in ('',' ../media/a.svg','../media/a.svg ','../media/a\x00.svg','/ppt//media/a.svg'):
            with self.subTest(target=target),self.assertRaises(ValueError):
                a.normalize_opc_part_target(self.SOURCE,target)
    def test_source_name_is_not_filesystem_or_relative_path(self):
        for source in ('/ppt/slides/slide13.xml','../slides/slide13.xml','C:/ppt/slides/slide13.xml',
                       'ppt\\slides\\slide13.xml','ppt//slides/slide13.xml'):
            with self.subTest(source=source),self.assertRaises(ValueError):
                a.normalize_opc_part_target(source,'../media/a.svg')
    def test_resolved_wrong_member_remains_different_for_exact_variant_gate(self):
        self.assertNotEqual(a.normalize_opc_part_target(self.SOURCE,'/ppt/media/other.svg'),'ppt/media/image12.svg')


if __name__=='__main__':unittest.main()
