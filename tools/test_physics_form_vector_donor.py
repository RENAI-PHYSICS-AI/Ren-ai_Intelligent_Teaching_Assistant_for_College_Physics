"""Synthetic in-memory PDFs only; no real qualification/author/render call."""
import copy
import io
import unittest
from pypdf import PdfReader,PdfWriter
from pypdf.generic import ArrayObject,BooleanObject,ContentStream,DecodedStreamObject,DictionaryObject,FloatObject,NameObject,NumberObject,RectangleObject
import physics_form_vector_donor as form

FRAME=[100,100,300,200]


def stream(data):
    s=DecodedStreamObject();s.set_data(data);return s


def vector_form(writer,nested=None):
    f=stream(b'q 0.95 0.78 0.36 rg 0 0 m 100 0 l 50 100 l h f Q')
    f.update({NameObject('/Type'):NameObject('/XObject'),NameObject('/Subtype'):NameObject('/Form'),NameObject('/BBox'):RectangleObject([0,0,100,100]),NameObject('/Group'):DictionaryObject({NameObject('/Type'):NameObject('/Group'),NameObject('/S'):NameObject('/Transparency'),NameObject('/I'):BooleanObject(True)}),NameObject('/Resources'):DictionaryObject()})
    if nested is not None:
        f.set_data(b'q /Inner Do Q')
        f[NameObject('/Resources')]=DictionaryObject({NameObject('/XObject'):DictionaryObject({NameObject('/Inner'):nested})})
    return writer._add_object(f)


def fixture(nested=False):
    w=PdfWriter();p=w.add_blank_page(width=960,height=540)
    original=vector_form(w)
    outer=vector_form(w,original) if nested else original
    p[NameObject('/Resources')]=DictionaryObject({NameObject('/XObject'):DictionaryObject({NameObject('/F1'):outer}),NameObject('/ExtGState'):DictionaryObject({NameObject('/Alpha'):DictionaryObject({NameObject('/ca'):FloatObject(.16),NameObject('/BM'):NameObject('/Normal')})})})
    p[NameObject('/Contents')]=w._add_object(stream(b'q 75 315 225 150 re W n 1 0 0 1 100 350 cm /Alpha gs /F1 Do Q'))
    output=io.BytesIO();w.write(output);raw=output.getvalue();r=PdfReader(io.BytesIO(raw))
    return r,r.pages[0],r.pages[0]['/Resources']['/XObject']['/F1'].get_object(),raw


class StrictFormTests(unittest.TestCase):
    def test_vector_form_transparency_and_raw_unchanged(self):
        r,p,f,raw=fixture();before=(f._data,form.proof.fingerprint(f),form.proof.fingerprint(p['/Resources']))
        q=form._verify_form_vector_donor(r,FRAME)
        self.assertTrue(q['vectorOnly']);self.assertFalse(q['rasterOnly']);self.assertEqual(q['formCount'],1)
        self.assertTrue(q['forms'][0]['isolatedTransparency']);self.assertFalse(q['forms'][0]['knockout'])
        self.assertEqual(before,(f._data,form.proof.fingerprint(f),form.proof.fingerprint(p['/Resources'])))
    def test_nested_forms_exact(self):
        r,p,f,raw=fixture(True);q=form._verify_form_vector_donor(r,FRAME)
        self.assertEqual(q['formCount'],2);self.assertEqual(len(q['formCalls']),2)
        self.assertEqual(q['paintCount'],1)
    def test_written_resources_retained(self):
        r,p,f,raw=fixture(True);q=form._verify_form_vector_donor(r,FRAME)
        self.assertTrue(form.verify_form_resources_retained(p,q)['allDonorFormResourcesRetainedRawDecodedAndGroupExact'])
    def test_retained_form_raw_or_group_change_rejected(self):
        for kind in ('raw','group','removed'):
            r,p,f,raw=fixture();q=form._verify_form_vector_donor(r,FRAME)
            if kind=='raw':f.set_data(f.get_data()+b'\n')
            elif kind=='group':f['/Group'][NameObject('/K')]=BooleanObject(True)
            else:del p['/Resources']['/XObject']['/F1']
            with self.subTest(kind=kind),self.assertRaises(ValueError):form.verify_form_resources_retained(p,q)
    def test_image_and_uncalled_image_resource_rejected(self):
        for called in (True,False):
            r,p,f,raw=fixture();image=stream(b'pixels');image[NameObject('/Subtype')]=NameObject('/Image');image[NameObject('/Type')]=NameObject('/XObject')
            p['/Resources']['/XObject'][NameObject('/F1' if called else '/Unused')]=image
            with self.subTest(called=called),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_forbidden_resource_categories_even_empty_or_unused(self):
        for key in ('/Font','/ColorSpace','/Pattern','/Shading','/Properties','/Unknown'):
            r,p,f,raw=fixture();p['/Resources'][NameObject(key)]=DictionaryObject()
            with self.subTest(key=key),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_unknown_resources_in_nested_form_rejected(self):
        r,p,f,raw=fixture(True);inner=f['/Resources']['/XObject']['/Inner'].get_object();inner['/Resources'][NameObject('/Font')]=DictionaryObject()
        with self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_cyclic_form_resources_rejected(self):
        r,p,f,raw=fixture();f[NameObject('/Resources')]=DictionaryObject({NameObject('/XObject'):DictionaryObject({NameObject('/Cycle'):f})})
        with self.assertRaisesRegex(ValueError,'cycle'):form._verify_form_vector_donor(r,FRAME)
    def test_unused_form_cannot_skip_effective_clip_proof(self):
        r,p,f,raw=fixture();other=copy.deepcopy(f);p['/Resources']['/XObject'][NameObject('/Unused')]=other
        with self.assertRaisesRegex(ValueError,'Uncalled'):form._verify_form_vector_donor(r,FRAME)
    def test_unknown_form_keys_or_type_rejected(self):
        for key in ('/Metadata','/OC','/OPI','/Ref','/SMask','/A','/AA'):
            r,p,f,raw=fixture();f[NameObject(key)]=DictionaryObject()
            with self.subTest(key=key),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_transparency_group_must_preserve_isolation_normal_case(self):
        for key,value in [('/I',BooleanObject(False)),('/K',BooleanObject(True)),('/CS',NameObject('/DeviceRGB')),('/S',NameObject('/Other'))]:
            r,p,f,raw=fixture();f['/Group'][NameObject(key)]=value
            with self.subTest(key=key),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_missing_transparency_group_rejected(self):
        r,p,f,raw=fixture();del f['/Group']
        with self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_unknown_or_rotated_form_matrix_rejected(self):
        for values in ([1,0,0,1],[1,0,0,0,0,0],[0,1,-1,0,0,0],[1,.2,0,1,0,0]):
            r,p,f,raw=fixture();f[NameObject('/Matrix')]=ArrayObject([FloatObject(x) for x in values])
            with self.subTest(values=values),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_axis_matrix_and_implicit_bbox_are_composed(self):
        r,p,f,raw=fixture();f[NameObject('/Matrix')]=ArrayObject([FloatObject(v) for v in [1,0,0,1,5,2]])
        q=form._verify_form_vector_donor(r,FRAME)
        self.assertEqual(q['formCalls'][0]['implicitFormBBoxPt'],[105,352,205,452])
    def test_unbounded_page_paint_rejected(self):
        r,p,f,raw=fixture();p[NameObject('/Contents')]=stream(b'q 0 0 960 540 re f /F1 Do Q')
        with self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_bbox_provides_implicit_clip_when_no_parent_frame_clip(self):
        r,p,f,raw=fixture();p[NameObject('/Contents')]=stream(b'q 1 0 0 1 100 350 cm /Alpha gs /F1 Do Q')
        self.assertTrue(form._verify_form_vector_donor(r,FRAME)['allPaintExplicitlyOrImplicitlyFrameClipped'])
    def test_form_bbox_outside_frame_and_no_ancestor_clip_rejected(self):
        r,p,f,raw=fixture();p[NameObject('/Contents')]=stream(b'q /F1 Do Q')
        with self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_unknown_nonrectangular_clip_rejected(self):
        r,p,f,raw=fixture();f.set_data(b'q 0 0 m 100 100 l h W n 0 0 100 100 re f Q')
        with self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_clip_with_paint_same_operator_rejected(self):
        r,p,f,raw=fixture();f.set_data(b'q 0 0 100 100 re W f Q')
        with self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_text_inline_shading_compat_marked_and_unknown_operator_rejected(self):
        for data in (b'BT ET',b'BI /W 1 /H 1 /BPC 8 /CS /RGB ID abc EI',b'/Sh sh',b'BX EX',b'/X BMC EMC',b'1 2 nonsense'):
            r,p,f,raw=fixture();f.set_data(data)
            with self.subTest(data=data),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_unknown_graphics_effects_even_unused_rejected(self):
        for key,value in [('/SMask',NameObject('/None')),('/BM',NameObject('/Multiply')),('/TR',NameObject('/Identity')),('/OP',BooleanObject(True))]:
            r,p,f,raw=fixture();gs=DictionaryObject({NameObject(key):value});p['/Resources']['/ExtGState'][NameObject('/Unused')]=gs
            with self.subTest(key=key),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_missing_selected_resources_rejected(self):
        for data in (b'q /Missing Do Q',b'q /Missing gs /F1 Do Q'):
            r,p,f,raw=fixture();p[NameObject('/Contents')]=stream(data)
            with self.subTest(data=data),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_q_path_pending_and_unterminated_state_rejected(self):
        for data in (b'q',b'Q',b'q 0 0 m Q',b'q 0 0 100 100 re W Q'):
            r,p,f,raw=fixture();f.set_data(data)
            with self.subTest(data=data),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_page_and_catalog_actions_and_boxes_rejected(self):
        for target,key,value in [('page','/Annots',ArrayObject()),('page','/Rotate',NumberObject(0)),('catalog','/OpenAction',DictionaryObject()),('page','/CropBox',RectangleObject([0,0,959,540]))]:
            r,p,f,raw=fixture();obj=p if target=='page' else r.trailer['/Root'];obj[NameObject(key)]=value
            with self.subTest(target=target,key=key),self.assertRaises(ValueError):form._verify_form_vector_donor(r,FRAME)
    def test_bad_frames_and_singular_matrices_rejected(self):
        for values in ([-1,0,10,10],[0,0,0,1],[0,0,1281,720],[0,0,float('nan'),1]):
            r,p,f,raw=fixture()
            with self.subTest(values=values),self.assertRaises(ValueError):form._verify_form_vector_donor(r,values)
    def test_public_route_cannot_accept_unqualified_synthetic_row(self):
        r,p,f,raw=fixture()
        with self.assertRaises(ValueError):form.verify_form_vector_donor(r,p,{'courseId':'dawua','lessonNo':5,'page':14})


if __name__=='__main__':unittest.main()
