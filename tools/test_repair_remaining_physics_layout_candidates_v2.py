"""Pure local gates: no renderer, browser, PDF output, worker or remote call."""
from __future__ import annotations
import argparse
import copy
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image
from lxml import etree as E
from pypdf.generic import ArrayObject, ContentStream, DecodedStreamObject, DictionaryObject, FloatObject, NameObject, NumberObject, RectangleObject

import repair_remaining_physics_layout_candidates_v2 as candidate


def fixture():
    # Existing immutable authority is only read. All negative-case objects below
    # are independent memory copies, never edits of real reports or sources.
    scope=json.loads((candidate.WORK/'CONFIRMED_ANSWER_CLIPPING_SCOPE.json').read_bytes())
    keys=sorted({(r['courseId'],r['lessonNo'],p) for r in scope['lessons']
       if not(r['courseId']=='dawua' and r['lessonNo']<=4) for p in r['pages']})
    source=[];mapped=[];qualified=[]
    for course,no,page in keys:
        identity={'courseId':course,'lessonNo':no,'page':page}
        picture={'identity':[course,no,page]};asset={'raw':[course,no,page]}
        source.append({**identity,'pictures':[{},picture],'sourcePage':{'assets':[asset]}})
        raster=(course,no,page) in candidate.PNG_KEYS
        mapped.append({**identity,'diagramPictureIndex':1,'diagramMappingEvidenceSufficient':True,
             'pptDiagram':picture,'sourceDiagram':asset,'candidate':{'candidateInclusiveSpan':[1,2]},
             'primaryRecoveryClass':'original_raster' if raster else 'standalone_outlined_svg'})
        qualified.append({**identity,'diagramPictureIndex':1,'candidateInclusiveSpan':[1,2],'errors':[],
             'status':'distinct_resource_audit_required' if raster else 'structurally_eligible_only_not_repair_approval',
             'externalVectorTextPreservation':{'knownPreviouslyVectorTextPatchedPage':(course,no,page) in candidate.WRAPPED_KEYS,
                 'outsideRootGroupsRetained':[{'operationsSha256':'a'*64}]}})
    return scope,{'pages':source},{'pages':mapped},{'pages':qualified}


def op_sha(ops):
    stream=ContentStream(None,None);stream.operations=ops
    return candidate.sha(stream.get_data())


class ScopeTests(unittest.TestCase):
    def setUp(self):self.args=fixture()
    def test_exact_94_34_87_7(self):
        lookups=candidate.validate_scope(*self.args)
        self.assertEqual([len(v) for v in lookups],[94]*3)
    def fail_changed(self,fn):
        args=copy.deepcopy(self.args);fn(args)
        with self.assertRaises((ValueError,KeyError,IndexError)):candidate.validate_scope(*args)
    def test_missing_page(self):self.fail_changed(lambda a:a[1]['pages'].pop())
    def test_duplicate_page(self):self.fail_changed(lambda a:a[2]['pages'].__setitem__(0,copy.deepcopy(a[2]['pages'][1])))
    def test_extra_page(self):self.fail_changed(lambda a:a[3]['pages'].append(copy.deepcopy(a[3]['pages'][0])))
    def test_unapproved_scope(self):self.fail_changed(lambda a:a[0]['lessons'][-1]['pages'].append(999))
    def test_wrong_main_picture(self):self.fail_changed(lambda a:a[2]['pages'][0].__setitem__('diagramPictureIndex',2))
    def test_unmapped_picture(self):self.fail_changed(lambda a:a[2]['pages'][0].__setitem__('diagramMappingEvidenceSufficient',False))
    def test_different_original_picture(self):self.fail_changed(lambda a:a[2]['pages'][0].__setitem__('pptDiagram',{}))
    def test_different_raw_source(self):self.fail_changed(lambda a:a[2]['pages'][0].__setitem__('sourceDiagram',{}))
    def test_unqualified_span(self):self.fail_changed(lambda a:a[3]['pages'][0].__setitem__('candidateInclusiveSpan',[1,3]))
    def test_errors_reject(self):self.fail_changed(lambda a:a[3]['pages'][0].__setitem__('errors',['not resolved']))
    def test_errors_object_reject(self):self.fail_changed(lambda a:a[3]['pages'][0].__setitem__('errors',{}))
    def test_raster_cannot_use_svg_status(self):
        def mutate(a):
            next(r for r in a[3]['pages'] if candidate.key(r) in candidate.PNG_KEYS)['status']='structurally_eligible_only_not_repair_approval'
        self.fail_changed(mutate)
    def test_raster_cannot_spread(self):
        def mutate(a):
            rows=a[2]['pages'];r=next(r for r in rows if candidate.key(r) in candidate.PNG_KEYS)
            s=next(r for r in rows if candidate.key(r) not in candidate.PNG_KEYS)
            r['primaryRecoveryClass'],s['primaryRecoveryClass']=s['primaryRecoveryClass'],r['primaryRecoveryClass']
        self.fail_changed(mutate)
    def test_wrapped_outside_text_proof_required(self):
        def mutate(a):
            next(r for r in a[3]['pages'] if candidate.key(r) in candidate.WRAPPED_KEYS)['externalVectorTextPreservation']['outsideRootGroupsRetained']=[]
        self.fail_changed(mutate)


class InvocationTests(unittest.TestCase):
    def invocation(self,**changes):
        data={'authoring_authorized':False,'preflight_only':False,'attempt':'remaining94-form-002'};data.update(changes)
        return argparse.Namespace(**data)
    def test_default_no_author(self):
        with self.assertRaises(ValueError):candidate.validate_invocation(self.invocation())
    def test_readonly_only(self):candidate.validate_invocation(self.invocation(preflight_only=True))
    def test_explicit_author(self):candidate.validate_invocation(self.invocation(authoring_authorized=True))
    def test_cannot_mix_author_and_preflight(self):
        with self.assertRaises(ValueError):candidate.validate_invocation(self.invocation(authoring_authorized=True,preflight_only=True))
    def test_path_and_old_attempts_rejected(self):
        for attempt in ['../remaining94-form-002','original-svg-001','remaining94-001','remaining94-form-../x','remaining94-form-','remaining94-form-X','remaining94-form-a/b']:
            with self.subTest(attempt=attempt),self.assertRaises(ValueError):candidate.validate_invocation(self.invocation(preflight_only=True,attempt=attempt))
    def test_unfinalized_helper_fails_before_import(self):
        with patch.object(candidate.previous,'regular',side_effect=AssertionError('must not reach filesystem')):
            with self.assertRaises(ValueError):candidate.load_module(Path('not-a-helper.py'),None,'not_imported')


class CTMTests(unittest.TestCase):
    def test_nested_outer_translation_and_flip(self):
        ops=[([],b'q'),([.24,0,0,-.24,0,540],b'cm'),([],b'q'),([1,0,0,1,100,100],b'cm'),
             ([],b'q'),([10,20,300,200],b're'),([],b'W'),([],b'n'),([],b'Q'),([],b'Q'),([],b'Q')]
        page=SimpleNamespace(get_contents=lambda:None)
        mapping={'candidate':{'groups':[{'start':4}]}}
        with patch.object(candidate,'ContentStream',return_value=SimpleNamespace(operations=ops)):
            envelope=candidate.old_clip_envelopes(page,None,mapping)[0]
        self.assertEqual(envelope['ctm'],[.24,0,0,-.24,24,516])
        np.testing.assert_allclose(envelope['boundsPt'],[26.4,463.2,98.4,511.2])
        np.testing.assert_allclose(envelope['boundsPage1280px'],[35.2,38.4,131.2,102.4])
        self.assertNotEqual(envelope['boundsPage1280px'],[3.2,6.4,99.2,70.4])
    def test_q_underflow(self):
        with self.assertRaises(ValueError):candidate.matrix_before_every_op([([],b'Q')])
    def test_q_overflow(self):
        with self.assertRaises(ValueError):candidate.matrix_before_every_op([([],b'q')])
    def test_nonfinite_matrix(self):
        with self.assertRaises(ValueError):candidate.matrix_before_every_op([([1,0,0,1,float('nan'),0],b'cm')])
    def test_unknown_clip_prefix(self):
        with patch.object(candidate,'ContentStream',return_value=SimpleNamespace(operations=[([],b'q'),([],b'n'),([],b'n'),([],b'n'),([],b'Q')])):
            with self.assertRaises(ValueError):candidate.old_clip_envelopes(SimpleNamespace(get_contents=lambda:None),None,{'candidate':{'groups':[{'start':0}]}})
    def test_rotated_clip_rejected(self):
        ops=[([],b'q'),([0,1,-1,0,100,0],b'cm'),([],b'q'),([0,0,10,10],b're'),([],b'W'),([],b'n'),([],b'Q'),([],b'Q')]
        with patch.object(candidate,'ContentStream',return_value=SimpleNamespace(operations=ops)):
            with self.assertRaises(ValueError):candidate.old_clip_envelopes(SimpleNamespace(get_contents=lambda:None),None,{'candidate':{'groups':[{'start':2}]}})
    def test_ancestor_rectangular_clip_is_intersected(self):
        ops=[([],b'q'),([0,0,50,50],b're'),([],b'W'),([],b'n'),([],b'q'),([20,20,60,60],b're'),([],b'W'),([],b'n'),([],b'Q'),([],b'Q')]
        with patch.object(candidate,'ContentStream',return_value=SimpleNamespace(operations=ops)):
            e=candidate.old_clip_envelopes(SimpleNamespace(get_contents=lambda:None),None,{'candidate':{'groups':[{'start':4}]}})[0]
        self.assertEqual(e['rawTransformedBoundsPt'],[20,20,80,80])
        self.assertEqual(e['inheritedActiveClipPt'],[0,0,50,50])
        self.assertEqual(e['boundsPt'],[20,20,50,50])
    def test_ancestor_clip_q_restore(self):
        ops=[([],b'q'),([0,0,50,50],b're'),([],b'W'),([],b'n'),([],b'Q'),([],b'q'),([20,20,60,60],b're'),([],b'W'),([],b'n'),([],b'Q')]
        self.assertEqual(candidate.graphics_before_every_op(ops)[6]['clipPt'],[0.,0.,960.,540.])
    def test_nonrectangular_ancestor_clip_rejected(self):
        ops=[([],b'q'),([0,0],b'm'),([20,20],b'l'),([],b'W'),([],b'n'),([],b'Q')]
        with self.assertRaises(ValueError):candidate.graphics_before_every_op(ops)
    def test_multiple_rectangle_clip_rejected(self):
        ops=[([],b'q'),([0,0,50,50],b're'),([5,5,10,10],b're'),([],b'W'),([],b'n'),([],b'Q')]
        with self.assertRaises(ValueError):candidate.graphics_before_every_op(ops)
    def test_pending_clip_rejected(self):
        with self.assertRaises(ValueError):candidate.graphics_before_every_op([([0,0,10,10],b're'),([],b'W')])


class ExactOutsideTests(unittest.TestCase):
    def setUp(self):self.original=[([],b'q'),([NumberObject(2)],b'w'),([],b'Q')]
    def test_original_full_sequence_survives_wrapper(self):
        got=candidate.retained_block_in_written_ops([([],b'q')]+self.original+[([],b'Q'),([],b'q'),([],b'Q')],self.original,op_sha)
        self.assertEqual(got['writtenStartOperator'],1)
    def test_mutated_body_rejected(self):
        with self.assertRaises(ValueError):candidate.retained_block_in_written_ops([([],b'q'),([NumberObject(3)],b'w'),([],b'Q')],self.original,op_sha)
    def test_duplicate_original_rejected(self):
        with self.assertRaises(ValueError):candidate.retained_block_in_written_ops(self.original+self.original,self.original,op_sha)
    def test_missing_outside_vector_supplement_rejected(self):
        expected=self.original+[([],b'q'),([NumberObject(4)],b'w'),([],b'Q')]
        with self.assertRaises(ValueError):candidate.retained_block_in_written_ops(self.original,expected,op_sha)
    def test_empty_outside_rejected(self):
        with self.assertRaises(ValueError):candidate.retained_block_in_written_ops([],[],op_sha)
    def test_box_presence_not_only_value(self):
        page=DictionaryObject({NameObject('/MediaBox'):RectangleObject([0,0,960,540])})
        before=candidate.page_boxes(page)
        page[NameObject('/CropBox')]=RectangleObject([0,0,960,540])
        self.assertNotEqual(before,candidate.page_boxes(page))
    def test_remove_only_materialized_box_and_restore_original_values(self):
        page=DictionaryObject({NameObject('/MediaBox'):RectangleObject([0,0,960,540]),NameObject('/Rotate'):NumberObject(0)})
        original={name:page.raw_get(name) for name in candidate.BOX_KEYS if name in page}
        before=candidate.page_boxes(page)
        page[NameObject('/CropBox')]=RectangleObject([0,0,960,540])
        page[NameObject('/Rotate')]=NumberObject(90)
        candidate.restore_original_box_entries(page,original)
        self.assertEqual(candidate.page_boxes(page),before)
    def test_qualification_extra_changed_metadata_rejected(self):
        with self.assertRaises(ValueError):candidate.same_qualification({'status':'structurally_eligible_only_not_repair_approval','errors':[],'proof':1},{'status':'structurally_eligible_only_not_repair_approval','errors':[],'proof':2})
    def test_qualification_failed_rejected(self):
        with self.assertRaises(ValueError):candidate.same_qualification({'status':'needs_manual_review','errors':[]},{})
    def test_immutable_backup_closure_exact(self):
        wanted={'lesson.pdf':'a'*64,'assets/a.svg':'b'*64}
        with patch.object(candidate.previous,'tree_ledger',return_value=wanted):candidate.recheck_trees({Path('private-backup'):wanted})
    def test_new_file_in_backup_is_rejected(self):
        with patch.object(candidate.previous,'tree_ledger',return_value={'lesson.pdf':'a'*64,'new-file':'b'*64}):
            with self.assertRaises(ValueError):candidate.recheck_trees({Path('private-backup'):{'lesson.pdf':'a'*64}})


class PixelEnvelopeTests(unittest.TestCase):
    def diff(self,point,envelopes=None,frame=None):
        a=np.zeros((720,1280,3),dtype=np.uint8);b=a.copy();b[point[1],point[0]]=(255,255,255)
        images=[Image.fromarray(a),Image.fromarray(b)]
        with patch.object(candidate.Image,'open',side_effect=images),patch.object(candidate,'file_sha',return_value='a'*64):
            return candidate.pixel_diff(Path('source.png'),Path('candidate.png'),envelopes or [{'boundsPage1280px':[10,10,20,20]}],frame or [30,30,10,10])
    def test_old_clip_inside(self):self.assertEqual(self.diff((12,12))['changedPixels'],1)
    def test_original_new_frame_inside(self):self.assertEqual(self.diff((32,32))['changedOutsideOldClipUnionNewFrame'],0)
    def test_pixel_outside_exact_envelope_rejects(self):
        with self.assertRaises(ValueError):self.diff((21,12))
    def test_no_legacy_two_pixel_padding(self):
        with self.assertRaises(ValueError):self.diff((9,12))
    def test_ceil_floor_pixel_cell_envelope_only(self):
        got=self.diff((20,20),[{'boundsPage1280px':[10.2,10.2,20.2,20.2]}])
        self.assertEqual(got['pixelCellEnvelopes'][0],[10,10,21,21])
        self.assertEqual(got['addedPaddingPixels'],0)
    def test_nonfinite_envelope_rejected(self):
        with self.assertRaises(ValueError):self.diff((12,12),[{'boundsPage1280px':[0,0,float('inf'),1]}])


class DistinctPngCallerTests(unittest.TestCase):
    def fixture(self):
        cs=ContentStream(None,None);cs.set_data(b'q q 10 20 30 40 re W n /X Do Q Q')
        modified=ContentStream(None,None);modified.operations=cs.operations[:1]+cs.operations[7:]
        page=SimpleNamespace(get_contents=lambda:cs)
        reader=SimpleNamespace(pages=[page])
        mapped={'primaryRecoveryClass':'original_raster','candidate':{'candidateInclusiveSpan':[1,6],'groups':[{'start':1}]}}
        qualifier=SimpleNamespace(operation_sha=op_sha)
        canonical=lambda v:json.dumps(v,sort_keys=True,separators=(',',':')).encode('utf8')
        info={'candidateInclusiveSpan':[1,6],'rasterOnly':True,'vectorOnly':False,
            'outsideNativeGlyphRecordsSha256':candidate.sha(canonical([])),
            'preservedOutsideOperationsSha256':op_sha(modified.operations),
            'oldClipRectanglesPt':[[10.,20.,40.,60.]],
            'oldClipRectanglesPagePx':[[10*4/3,(540-60)*4/3,40*4/3,(540-20)*4/3]]}
        helper=SimpleNamespace(canonical=canonical,qualify_original_png_span=lambda *args:(modified,info,[]))
        return cs,reader,mapped,qualifier,helper,info,modified
    def run_case(self,mutate=None):
        cs,reader,mapped,qualifier,helper,info,modified=self.fixture()
        if mutate:mutate(info,modified,helper)
        with patch.object(candidate.proof,'page_model',return_value=(cs,{},[],None)),patch.object(candidate.proof,'glyph_model',return_value=([],'')):
            return candidate.modified_stream(reader,1,{'contentDecodedSha256':candidate.sha(cs.get_data())},mapped,{},qualifier,helper)
    def test_distinct_tuple_gate_valid(self):self.assertTrue(self.run_case()[3]['rasterOnly'])
    def test_raster_may_not_claim_vector(self):
        with self.assertRaises(ValueError):self.run_case(lambda info,*unused:info.__setitem__('vectorOnly',True))
    def test_raster_flag_mandatory(self):
        with self.assertRaises(ValueError):self.run_case(lambda info,*unused:info.__setitem__('rasterOnly',False))
    def test_retained_glyph_hash_mismatch(self):
        with self.assertRaises(ValueError):self.run_case(lambda info,*unused:info.__setitem__('outsideNativeGlyphRecordsSha256','0'*64))
    def test_outside_operations_hash_mismatch(self):
        with self.assertRaises(ValueError):self.run_case(lambda info,*unused:info.__setitem__('preservedOutsideOperationsSha256','0'*64))
    def test_effective_clip_mismatch(self):
        with self.assertRaises(ValueError):self.run_case(lambda info,*unused:info.__setitem__('oldClipRectanglesPt',[[0,0,960,540]]))
    def test_removed_stream_mismatch(self):
        def alter(info,modified,helper):modified.operations=[]
        with self.assertRaises(ValueError):self.run_case(alter)


class OriginalResourceTests(unittest.TestCase):
    def fixture(self):
        image=DecodedStreamObject();image.set_data(b'original-pixels')
        resources=DictionaryObject({
            NameObject('/ExtGState'):DictionaryObject({NameObject('/G1'):DictionaryObject({NameObject('/ca'):FloatObject(1)})}),
            NameObject('/ColorSpace'):DictionaryObject({NameObject('/CS1'):NameObject('/DeviceRGB')}),
            NameObject('/XObject'):DictionaryObject({NameObject('/X1'):image}),
            NameObject('/ProcSet'):ArrayObject([NameObject('/PDF'),NameObject('/Text')]),
            NameObject('/UncommonScalar'):NumberObject(7)})
        page=DictionaryObject({NameObject('/Resources'):resources})
        return page,candidate.original_resource_ledger(page)
    def test_exact_resources_pass(self):
        page,ledger=self.fixture();self.assertTrue(candidate.verify_original_resource_ledger(page,ledger)['allOriginalCategoryNameEntriesSemanticallyIdentical'])
    def test_new_donor_names_allowed_only_originals_preserved(self):
        page,ledger=self.fixture();r=page['/Resources']
        r['/ExtGState'][NameObject('/DonorG')]=DictionaryObject()
        r[NameObject('/Pattern')]=DictionaryObject({NameObject('/DonorPattern'):DictionaryObject()})
        r['/ProcSet'].append(NameObject('/ImageC'))
        self.assertTrue(candidate.verify_original_resource_ledger(page,ledger)['newDonorResourceNamesAllowed'])
    def test_original_extgstate_change_rejected(self):
        page,ledger=self.fixture();page['/Resources']['/ExtGState']['/G1'][NameObject('/ca')]=FloatObject(.5)
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_colorspace_change_rejected(self):
        page,ledger=self.fixture();page['/Resources']['/ColorSpace'][NameObject('/CS1')]=NameObject('/DeviceGray')
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_stream_change_rejected(self):
        page,ledger=self.fixture();page['/Resources']['/XObject']['/X1'].set_data(b'different-pixels')
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_resource_name_removed_rejected(self):
        page,ledger=self.fixture();del page['/Resources']['/XObject']['/X1']
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_category_removed_rejected(self):
        page,ledger=self.fixture();del page['/Resources']['/ColorSpace']
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_category_retyped_rejected(self):
        page,ledger=self.fixture();page['/Resources'][NameObject('/ColorSpace')]=ArrayObject()
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_procset_item_removed_rejected(self):
        page,ledger=self.fixture();page['/Resources']['/ProcSet'].pop()
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_procset_type_changed_rejected(self):
        page,ledger=self.fixture();page['/Resources'][NameObject('/ProcSet')]=DictionaryObject()
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)
    def test_original_scalar_changed_rejected(self):
        page,ledger=self.fixture();page['/Resources'][NameObject('/UncommonScalar')]=NumberObject(8)
        with self.assertRaises(ValueError):candidate.verify_original_resource_ledger(page,ledger)


class OriginalPngColorSpaceCallerTests(unittest.TestCase):
    def fixture(self):
        icc=DecodedStreamObject();icc.set_data(b'original-encoded-profile-placeholder')
        icc[NameObject('/N')]=NumberObject(3)
        colors=ArrayObject([NameObject('/ICCBased'),icc])
        image=DecodedStreamObject();image.set_data(b'original-rgb-pixels')
        image.update({NameObject('/Type'):NameObject('/XObject'),NameObject('/Subtype'):NameObject('/Image'),NameObject('/ColorSpace'):colors})
        page=DictionaryObject({NameObject('/Resources'):DictionaryObject({NameObject('/XObject'):DictionaryObject({NameObject('/X1'):image})})})
        qualification={'originalImageResourceProof':{'name':'/X1','semanticSha256':candidate.proof.fingerprint(image)}}
        return page,qualification,image,colors,icc
    def test_original_icc_object_passed_without_device_rgb_inference(self):
        page,q,image,colors,icc=self.fixture()
        self.assertIs(candidate.qualified_original_png_color_space(page,q),colors)
    def test_source_profile_changed_after_qualification_rejected(self):
        page,q,image,colors,icc=self.fixture();icc.set_data(b'changed-profile')
        with self.assertRaises(ValueError):candidate.qualified_original_png_color_space(page,q)
    def test_source_color_space_replaced_after_qualification_rejected(self):
        page,q,image,colors,icc=self.fixture();image[NameObject('/ColorSpace')]=NameObject('/DeviceRGB')
        with self.assertRaises(ValueError):candidate.qualified_original_png_color_space(page,q)
    def test_missing_color_space_rejected_even_rebound_image_hash(self):
        page,q,image,colors,icc=self.fixture();del image['/ColorSpace'];q['originalImageResourceProof']['semanticSha256']=candidate.proof.fingerprint(image)
        with self.assertRaises(ValueError):candidate.qualified_original_png_color_space(page,q)
    def test_non_image_original_resource_rejected(self):
        page,q,image,colors,icc=self.fixture();image[NameObject('/Subtype')]=NameObject('/Form');q['originalImageResourceProof']['semanticSha256']=candidate.proof.fingerprint(image)
        with self.assertRaises(ValueError):candidate.qualified_original_png_color_space(page,q)


class SeparateSvgRouteTests(unittest.TestCase):
    def fixture(self,has_xobject):
        xs=DictionaryObject({NameObject('/Form1'):DictionaryObject()}) if has_xobject else DictionaryObject()
        page=DictionaryObject({NameObject('/Resources'):DictionaryObject({NameObject('/XObject'):xs})})
        reader=SimpleNamespace(pages=[page]);q={'originalFrame1280px':[100,100,300,200]}
        result={'route':'strict-isolated-form-outlined-vector','vectorOnly':True,'rasterOnly':False,'formCount':1,'formsFlattened':False}
        helper=SimpleNamespace(verify_form_vector_donor=lambda *args:result)
        return reader,page,q,helper,result
    def test_empty_xobject_uses_unchanged_previous_gate_only(self):
        r,p,q,helper,result=self.fixture(False)
        helper.verify_form_vector_donor=lambda *args:(_ for _ in ()).throw(AssertionError('must not enter Form route'))
        with patch.object(candidate.previous,'donor_proof',return_value={'vectorOnly':True}) as old:
            gate=candidate.verify_svg_donor(r,p,q,helper)
        self.assertEqual(gate['route'],'no-XObject-outlined-vector');old.assert_called_once()
    def test_nonempty_xobject_uses_separate_form_gate_only(self):
        r,p,q,helper,result=self.fixture(True)
        with patch.object(candidate.previous,'donor_proof',side_effect=AssertionError('must not weaken/retry old gate')):
            self.assertEqual(candidate.verify_svg_donor(r,p,q,helper),result)
    def test_unsupported_form_or_image_does_not_fallback(self):
        r,p,q,helper,result=self.fixture(True)
        helper.verify_form_vector_donor=lambda *args:(_ for _ in ()).throw(ValueError('Image forbidden'))
        with patch.object(candidate.previous,'donor_proof',side_effect=AssertionError('no fallback')):
            with self.assertRaisesRegex(ValueError,'Image forbidden'):candidate.verify_svg_donor(r,p,q,helper)
    def test_strict_form_flags_cannot_be_weakened(self):
        for key,value in [('vectorOnly',False),('rasterOnly',True),('formCount',0),('formsFlattened',True),('route','legacy_relaxed')]:
            r,p,q,helper,result=self.fixture(True);result[key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):candidate.verify_svg_donor(r,p,q,helper)


if __name__=='__main__':unittest.main()
