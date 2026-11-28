"""Pure in-memory synthetic tests. Never reads/authors a real course PDF/PNG."""
import copy
import io
import struct
import unittest
import zlib

from PIL import Image, ImageCms
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (ArrayObject, BooleanObject, ContentStream, DictionaryObject,
    FloatObject, NameObject, NumberObject, RectangleObject)

import physics_original_png_donor as png


FRAME = (127000, 254000, 3810000, 2540000)


def source(mode='RGB'):
    im = Image.new(mode, (3, 2))
    if mode == 'RGB':
        im.putdata([(1,2,3),(4,5,6),(7,8,9),(250,0,128),(0,255,1),(19,20,21)])
    elif mode == 'RGBA':
        im.putdata([(1,2,3,0),(4,5,6,1),(7,8,9,127),(250,0,128,128),(0,255,1,254),(19,20,21,255)])
    b = io.BytesIO()
    im.save(b, format='PNG')
    return b.getvalue()


def chunk(tag, body):
    return struct.pack('>I',len(body)) + tag + body + struct.pack('>I',zlib.crc32(tag+body)&0xffffffff)


def reader_bytes(reader):
    return png._reader_bytes(reader)


def make_donor(mode='RGB'):
    raw = source(mode)
    data, report = png._build_png_donor_in_memory(raw,png.sha(raw),FRAME,png.PAGE_BOX)
    return raw, data, report


def synthetic_icc():
    # Generated in memory, not any real lesson/profile input.
    profile_bytes=ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
    decoded=png.DecodedStreamObject();decoded.set_data(profile_bytes)
    decoded[NameObject('/N')]=NumberObject(3)
    return ArrayObject([NameObject('/ICCBased'),decoded.flate_encode()])


def make_icc_donor(mode='RGB'):
    raw=source(mode);color=synthetic_icc()
    data,report=png._build_png_donor_in_memory(raw,png.sha(raw),FRAME,png.PAGE_BOX,
                                               original_color_space=color)
    return raw,data,report,color


def original_fixture():
    raw = source()
    pixels = png._source_png(raw,png.sha(raw))
    w = PdfWriter()
    pg = w.add_blank_page(width=960,height=540)
    font = DictionaryObject({NameObject('/Type'):NameObject('/Font'),NameObject('/Subtype'):NameObject('/Type1'),
        NameObject('/BaseFont'):NameObject('/Helvetica'),NameObject('/Encoding'):NameObject('/WinAnsiEncoding')})
    img = png._image_stream(pixels['rgb'],3,2,'/DeviceRGB')
    pg[NameObject('/Resources')] = DictionaryObject({
        NameObject('/Font'):DictionaryObject({NameObject('/F1'):w._add_object(font)}),
        NameObject('/XObject'):DictionaryObject({NameObject('/X1'):w._add_object(img)}),
        NameObject('/ExtGState'):DictionaryObject({NameObject('/G1'):DictionaryObject({NameObject('/ca'):FloatObject(1),NameObject('/BM'):NameObject('/Normal')})})})
    cs = ContentStream(None,None)
    cs.set_data(b'q 0.5 0 0 -0.5 0 540 cm\nq BT /F1 12 Tf 1 0 0 1 10 20 Tm (question) Tj ET Q\n'
        b'q 40 60 600 400 re W* n q 500 0 0 -300 50 380 cm 0 0 0 RG 0 0 0 rg /G1 gs /X1 Do Q Q\n'
        b'q BT /F1 12 Tf 1 0 0 1 10 50 Tm (answer+formula) Tj ET Q Q\n')
    pg[NameObject('/Contents')] = w._add_object(cs)
    out=io.BytesIO();w.write(out);data=out.getvalue();r=PdfReader(io.BytesIO(data));p=r.pages[0]
    c,_,glyphs,_=png.proof.page_model(p,r);groups=png._groups(c.operations)
    siblings=sorted([g for g in groups if g['depth']==2],key=lambda g:g['start'])
    q,g,a=siblings
    def group_text(v):
        return ''.join(x['char'] for x in glyphs if v['start']<=x['op']<=v['end'])
    call=[{'index':i,'args':[str(v) for v in args]} for i,(args,op) in enumerate(c.operations) if op==b'Do']
    source_meta={'format':'PNG','assetClass':'raster','mode':'RGB','width':3,'height':2,'sha256':png.sha(raw)}
    row={'page':1,'pdfSha256':png.sha(data),'originalPdfContentDecodedSha256':png.sha(p.get_contents().get_data()),
         'diagramPictureIndex':1,'sourceDiagram':source_meta,
         'pptDiagram':{'crop':[],'ancestorGroupTransforms':[],'pictureIndex':1,'variants':[{'sha256':png.sha(raw)}]},
         'candidate':{'method':'single_complete_image_Do_sibling_between_exact_question_and_answer',
                      'pictureIndex':1,'depth':2,'parentStart':0,'candidateInclusiveSpan':[g['start'],g['end']],
                      'groups':[{**g,'nativeGlyphText':'','xobjects':call}],
                      'questionGroup':{**q,'nativeGlyphText':group_text(q)},
                      'answerGroup':{**a,'nativeGlyphText':group_text(a)}}}
    return raw,r,p,row


def mutated_original(mutator):
    raw,r,p,row=original_fixture()
    cs=ContentStream(p.get_contents(),r)
    mutator(cs,p,row)
    p[NameObject('/Contents')]=cs
    row['originalPdfContentDecodedSha256']=png.sha(cs.get_data())
    # Rebind only the candidate op hash to reach semantic rejection paths.
    s,e=row['candidate']['candidateInclusiveSpan']
    row['candidate']['groups'][0]['operationsSha256']=png.sha(png.ops_bytes(cs.operations[s:e+1]))
    return raw,r,p,row


class DonorTests(unittest.TestCase):
    def test_rgb_roundtrip_exact(self):
        raw,data,report=make_donor()
        self.assertTrue(report['rgbPixelExact']);self.assertFalse(report['vectorOnly'])
        self.assertEqual(report['sourcePngSha256Before'],report['sourcePngSha256After'])
        self.assertEqual(len(PdfReader(io.BytesIO(data)).pages),1)

    def test_rgba_hidden_rgb_and_alpha_exact(self):
        raw,data,report=make_donor('RGBA')
        r=PdfReader(io.BytesIO(data));i=png.proof.obj(png.proof.obj(r.pages[0]['/Resources']['/XObject'])['/PNGImage'])
        self.assertEqual(i.get_data()[:3],bytes([1,2,3]))
        self.assertEqual(png.proof.obj(i['/SMask']).get_data(),bytes([0,1,127,128,254,255]))
        self.assertTrue(report['alphaPixelExact'])

    def test_contain_not_cover(self):
        g=png._geometry((127000,254000,3810000,1270000),png.PAGE_BOX,3,2)
        dw,_,_,dh,x,y=g['imageMatrix'];x0,y0,x1,y1=g['framePt']
        self.assertAlmostEqual(dw/dh,1.5);self.assertEqual(dh,y1-y0)
        self.assertGreater(x,x0);self.assertLess(x+dw,x1)

    def test_no_public_synthetic_authoring(self):
        raw=source()
        with self.assertRaisesRegex(ValueError,'seven approved'):
            png.build_png_donor_in_memory(raw,png.sha(raw),FRAME,png.PAGE_BOX,originalColorSpace=synthetic_icc())

    def test_no_public_synthetic_verification(self):
        raw,data,_=make_donor()
        with self.assertRaisesRegex(ValueError,'seven approved'):
            png.verify_png_donor(PdfReader(io.BytesIO(data)),raw,png.sha(raw),FRAME,png.PAGE_BOX,
                                   originalColorSpace=synthetic_icc())

    def test_original_color_space_keyword_is_required(self):
        raw,data,_=make_donor()
        with self.assertRaises(TypeError):png.build_png_donor_in_memory(raw,png.sha(raw),FRAME,png.PAGE_BOX)
        with self.assertRaises(TypeError):png.verify_png_donor(PdfReader(io.BytesIO(data)),raw,png.sha(raw),FRAME,png.PAGE_BOX)

    def test_synthetic_icc_clone_exact_rgb_and_rgba(self):
        for mode in ('RGB','RGBA'):
            raw,data,report,color=make_icc_donor(mode)
            r=PdfReader(io.BytesIO(data));image=png.proof.obj(r.pages[0]['/Resources']['/XObject']['/PNGImage'])
            original=png._icc_color_space_proof(color);actual=png._icc_color_space_proof(image['/ColorSpace'])
            self.assertEqual(original,actual)
            self.assertEqual(png.proof.obj(color[1])._data,png.proof.obj(image['/ColorSpace'][1])._data)
            self.assertTrue(report['colorSpacePreservation']['exactOriginalColorSpacePreserved'])
            self.assertTrue(report['colorSpacePreservation']['noColorConversion'])
            self.assertTrue(report['rgbPixelExact']);self.assertTrue(report['alphaPixelExact'])

    def test_indirect_reader_original_icc_is_preserved(self):
        color=synthetic_icc();w=PdfWriter();p=w.add_blank_page(width=960,height=540)
        color=ArrayObject([NameObject('/ICCBased'),w._add_object(png.proof.obj(color[1]))])
        p[NameObject('/Resources')]=DictionaryObject({NameObject('/ColorSpace'):
            DictionaryObject({NameObject('/Fixture'):color})})
        source_pdf=io.BytesIO();w.write(source_pdf)
        r=PdfReader(io.BytesIO(source_pdf.getvalue()))
        original=r.pages[0]['/Resources']['/ColorSpace']['/Fixture']
        before=png._icc_color_space_proof(original)
        raw=source();data,report=png._build_png_donor_in_memory(raw,png.sha(raw),FRAME,png.PAGE_BOX,
                                                               original_color_space=original)
        donor=PdfReader(io.BytesIO(data));copied=donor.pages[0]['/Resources']['/XObject']['/PNGImage']['/ColorSpace']
        self.assertEqual(png._icc_color_space_proof(original),before)
        self.assertEqual(png._icc_color_space_proof(copied),before)
        self.assertEqual(png.proof.obj(original[1])._data,png.proof.obj(copied[1])._data)

    def test_synthetic_profile_cannot_pass_fixed_profile_pin(self):
        with self.assertRaisesRegex(ValueError,'fixed seven-page'):
            png._icc_color_space_proof(synthetic_icc(),require_fixed=True)

    def test_icc_input_rejects_device_and_non_rgb_or_side_effects(self):
        for mode in ('DeviceRGB','N1','N4','Alternate','Range','Metadata','DecodeParms','nonflate'):
            color=synthetic_icc();profile=png.proof.obj(color[1])
            if mode=='DeviceRGB':color=NameObject('/DeviceRGB')
            elif mode in ('N1','N4'):profile[NameObject('/N')]=NumberObject(int(mode[1]))
            elif mode=='nonflate':profile[NameObject('/Filter')]=NameObject('/DCTDecode')
            else:profile[NameObject('/'+mode)]=ArrayObject()
            with self.subTest(mode=mode),self.assertRaises(ValueError):png._icc_color_space_proof(color)

    def test_icc_donor_rejects_color_space_profile_and_encoding_drift(self):
        for mode in ('DeviceRGB','DeviceCMYK','profile_bytes','encoded_only','dictionary','color_array'):
            raw,data,_,color=make_icc_donor();r=PdfReader(io.BytesIO(data))
            image=png.proof.obj(r.pages[0]['/Resources']['/XObject']['/PNGImage'])
            profile=png.proof.obj(image['/ColorSpace'][1])
            if mode in ('DeviceRGB','DeviceCMYK'):image[NameObject('/ColorSpace')]=NameObject('/'+mode)
            elif mode=='profile_bytes':
                decoded=bytearray(profile.get_data());decoded[-1]^=1
                replacement=png.DecodedStreamObject();replacement.set_data(bytes(decoded));replacement[NameObject('/N')]=NumberObject(3)
                image[NameObject('/ColorSpace')]=ArrayObject([NameObject('/ICCBased'),replacement.flate_encode()])
            elif mode=='encoded_only':
                decoded=profile.get_data();new_raw=zlib.compress(decoded,0)
                self.assertNotEqual(new_raw,profile._data);profile._data=new_raw
                self.assertEqual(profile.get_data(),decoded)
            elif mode=='dictionary':profile[NameObject('/Alternate')]=NameObject('/DeviceRGB')
            elif mode=='color_array':image['/ColorSpace'].append(NameObject('/DeviceRGB'))
            with self.subTest(mode=mode),self.assertRaises(ValueError):
                png._verify_png_donor(r,raw,png.sha(raw),FRAME,png.PAGE_BOX,original_color_space=color)

    def test_icc_donor_rejects_mismatched_expected_original(self):
        raw,data,_,color=make_icc_donor();different=synthetic_icc()
        profile=png.proof.obj(different[1]);decoded=bytearray(profile.get_data());decoded[-1]^=1
        altered=png.DecodedStreamObject();altered.set_data(bytes(decoded));altered[NameObject('/N')]=NumberObject(3)
        different[1]=altered.flate_encode()
        with self.assertRaisesRegex(ValueError,'ColorSpace/ICC'):
            png._verify_png_donor(PdfReader(io.BytesIO(data)),raw,png.sha(raw),FRAME,png.PAGE_BOX,
                                   original_color_space=different)

    def test_native_modes_refused(self):
        for mode in ('P','L','LA','1','I;16'):
            with self.subTest(mode=mode),self.assertRaises(ValueError):
                raw=source(mode);png._source_png(raw,png.sha(raw))

    def test_bad_pngs(self):
        raw=source()
        variants=[b'JPEG',raw[:-1],raw+b'X',raw[:29]+bytes([raw[29]^1])+raw[30:]]
        for tag,body in [(b'tRNS',b'\x00'*6),(b'iCCP',b'profile'),(b'gAMA',b'\x00'*4),
                         (b'acTL',b'\x00'*8),(b'sRGB',b'\x00')]:
            variants.append(raw[:33]+chunk(tag,body)+raw[33:])
        for i,b in enumerate(variants):
            with self.subTest(i=i),self.assertRaises(ValueError):png._source_png(b,png.sha(b))

    def test_wrong_hash_refused(self):
        with self.assertRaisesRegex(ValueError,'hash'):
            png._source_png(source(),'0'*64)

    def test_bad_geometry(self):
        for frame,box in [((0,0,0,1),png.PAGE_BOX),((-1,0,1,1),png.PAGE_BOX),
                          ((0,0,1,1),[0,0,1280,720]),((0.,0,1,1),png.PAGE_BOX),
                          ((0,0,99_999_999,1),png.PAGE_BOX),((0,0,1,1),[0,0,float('nan'),540])]:
            with self.subTest(frame=frame,box=box),self.assertRaises(ValueError):png._geometry(frame,box,3,2)

    def test_donor_mutations_fail(self):
        cases={
          'annotations':lambda r,p,i:p.__setitem__(NameObject('/Annots'),ArrayObject()),
          'rotation':lambda r,p,i:p.__setitem__(NameObject('/Rotate'),NumberObject(0)),
          'catalog_action':lambda r,p,i:r.trailer['/Root'].__setitem__(NameObject('/OpenAction'),DictionaryObject()),
          'extra_resource':lambda r,p,i:p['/Resources'].__setitem__(NameObject('/Font'),DictionaryObject()),
          'extra_image':lambda r,p,i:p['/Resources']['/XObject'].__setitem__(NameObject('/Other'),i),
          'decode':lambda r,p,i:i.__setitem__(NameObject('/Decode'),ArrayObject()),
          'interpolate':lambda r,p,i:i.__setitem__(NameObject('/Interpolate'),BooleanObject(True)),
          'jpeg_filter':lambda r,p,i:i.__setitem__(NameObject('/Filter'),NameObject('/DCTDecode')),
          'mask':lambda r,p,i:i.__setitem__(NameObject('/Mask'),ArrayObject()),
          'width':lambda r,p,i:i.__setitem__(NameObject('/Width'),NumberObject(4)),
          'bits':lambda r,p,i:i.__setitem__(NameObject('/BitsPerComponent'),NumberObject(16)),
          'color':lambda r,p,i:i.__setitem__(NameObject('/ColorSpace'),NameObject('/DeviceCMYK')),
          'form':lambda r,p,i:i.__setitem__(NameObject('/Subtype'),NameObject('/Form')),
          'alpha_added':lambda r,p,i:i.__setitem__(NameObject('/SMask'),i),
          'crop':lambda r,p,i:p.__setitem__(NameObject('/CropBox'),RectangleObject([0,0,959,540])),
        }
        for name,fn in cases.items():
            with self.subTest(name=name):
                raw,data,_=make_donor();r=PdfReader(io.BytesIO(data));p=r.pages[0]
                image=png.proof.obj(p['/Resources']['/XObject']['/PNGImage']);fn(r,p,image)
                with self.assertRaises(ValueError):png._verify_png_donor(r,raw,png.sha(raw),FRAME,png.PAGE_BOX)

    def test_alpha_removed_or_changed(self):
        for remove in (True,False):
            raw,data,_=make_donor('RGBA');r=PdfReader(io.BytesIO(data));image=png.proof.obj(r.pages[0]['/Resources']['/XObject']['/PNGImage'])
            if remove:del image['/SMask']
            else:image[NameObject('/SMask')]=png._image_stream(bytes([0]*6),3,2,'/DeviceGray')
            with self.assertRaises(ValueError):png._verify_png_donor(r,raw,png.sha(raw),FRAME,png.PAGE_BOX)

    def test_rgb_pixels_changed(self):
        raw,data,_=make_donor();r=PdfReader(io.BytesIO(data));p=r.pages[0]
        p['/Resources']['/XObject'][NameObject('/PNGImage')]=png._image_stream(bytes([0]*18),3,2,'/DeviceRGB')
        with self.assertRaisesRegex(ValueError,'RGB pixels'):png._verify_png_donor(r,raw,png.sha(raw),FRAME,png.PAGE_BOX)

    def test_donor_operation_mutations(self):
        for label,index,operator in [('no_clip',2,b'n'),('text',5,b'BT'),('inline',5,b'BI'),('shade',5,b'sh'),('extra_path',5,b'f')]:
            raw,data,_=make_donor();r=PdfReader(io.BytesIO(data));p=r.pages[0];cs=ContentStream(p.get_contents(),r)
            args,_=cs.operations[index];cs.operations[index]=(args,operator);p[NameObject('/Contents')]=cs
            with self.subTest(label=label),self.assertRaises(ValueError):png._verify_png_donor(r,raw,png.sha(raw),FRAME,png.PAGE_BOX)
        for idx in (1,4):
            raw,data,_=make_donor();r=PdfReader(io.BytesIO(data));p=r.pages[0];cs=ContentStream(p.get_contents(),r)
            args,op=cs.operations[idx];args[0]=FloatObject(float(args[0])+1);p[NameObject('/Contents')]=cs
            with self.subTest(idx=idx),self.assertRaises(ValueError):png._verify_png_donor(r,raw,png.sha(raw),FRAME,png.PAGE_BOX)


class QualificationTests(unittest.TestCase):
    def test_inherited_active_clip_is_intersected(self):
        cs=ContentStream(None,None)
        cs.set_data(b'q 10 20 100 120 re W n q 0 0 200 200 re W* n /X Do Q Q')
        records=png._clip_rectangles(cs.operations,5,10)
        self.assertEqual(records[0]['rectanglePt'],[0.,0.,200.,200.])
        self.assertEqual(records[0]['effectiveClipPt'],[10.,20.,110.,140.])

    def test_unknown_ancestor_clip_refused_at_target(self):
        for prefix in (b'0 0 m 100 0 l 100 100 l h W n ',
                       b'1 0.5 0 1 0 0 cm 0 0 100 100 re W n '):
            cs=ContentStream(None,None);cs.set_data(b'q '+prefix+b'q 0 0 200 200 re W n /X Do Q Q')
            target=next(i for i,(args,op) in enumerate(cs.operations) if i>0 and op==b'q')
            with self.subTest(prefix=prefix),self.assertRaises(ValueError):
                png._clip_rectangles(cs.operations,target,len(cs.operations)-2)

    def test_unknown_clip_restored_before_target_is_safe(self):
        cs=ContentStream(None,None)
        cs.set_data(b'q q 0 0 m 100 0 l 100 100 l h W n Q q 0 0 200 200 re W n /X Do Q Q')
        target=[i for i,(args,op) in enumerate(cs.operations) if op==b'q'][-1]
        records=png._clip_rectangles(cs.operations,target,len(cs.operations)-2)
        self.assertEqual(records[0]['effectiveClipPt'],[0.,0.,200.,200.])

    def test_unterminated_or_painting_clip_refused(self):
        for ending in (b'S',b'f',b'B',b'n'):
            cs=ContentStream(None,None)
            cs.set_data(b'q 0 0 100 100 re '+(b'W ' if ending!=b'n' else b'')+ending+b' /X Do Q')
            with self.subTest(ending=ending),self.assertRaises(ValueError):
                png._clip_rectangles(cs.operations,0,len(cs.operations)-1)

    def test_exact_original_span_preserves_all_outside(self):
        raw,r,p,row=original_fixture();before=p.get_contents().get_data();resources=png.proof.fingerprint(p['/Resources'])
        modified,report,retained=png._qualify_original_png_span(p,r,row,raw)
        self.assertTrue(report['rasterOnly']);self.assertFalse(report['vectorOnly'])
        self.assertEqual(report['retainedGlyphCount'],len('questionanswer+formula'))
        self.assertEqual(report['outsideNativeGlyphRecordsSha256'],png.sha(png.canonical(retained)))
        self.assertEqual(report['oldClipRectanglesPt'],[[20.,310.,320.,510.]])
        self.assertEqual(report['preservedOutsideOperationsSha256'],png.sha(modified.get_data()))
        self.assertEqual(before,p.get_contents().get_data());self.assertEqual(resources,png.proof.fingerprint(p['/Resources']))

    def test_public_scope_fail_closed(self):
        raw,r,p,row=original_fixture();row.update(courseId='dawua',lessonNo=5,page=16)
        with self.assertRaisesRegex(ValueError,'Classification row'):
            png.qualify_original_png_span(p,r,row)

    def test_pin_and_boundary_mutations(self):
        mutations={
            'pdf_sha':lambda row:row.__setitem__('pdfSha256','0'*64),
            'content_sha':lambda row:row.__setitem__('originalPdfContentDecodedSha256','0'*64),
            'picture':lambda row:row.__setitem__('diagramPictureIndex',2),
            'crop':lambda row:row['pptDiagram'].__setitem__('crop',[1]),
            'transformed_group':lambda row:row['pptDiagram'].__setitem__('ancestorGroupTransforms',[1]),
            'ppt_sha':lambda row:row['pptDiagram']['variants'][0].__setitem__('sha256','0'*64),
            'span_sha':lambda row:row['candidate']['groups'][0].__setitem__('operationsSha256','0'*64),
            'question_text':lambda row:row['candidate']['questionGroup'].__setitem__('nativeGlyphText','wrong'),
            'answer_text':lambda row:row['candidate']['answerGroup'].__setitem__('nativeGlyphText','wrong'),
            'question_boundary':lambda row:row['candidate']['questionGroup'].__setitem__('end',0),
            'answer_boundary':lambda row:row['candidate']['answerGroup'].__setitem__('start',0),
            'parent':lambda row:row['candidate'].__setitem__('parentStart',2),
            'do_name':lambda row:row['candidate']['groups'][0]['xobjects'][0].__setitem__('args',['/Other']),
            'native_diagram':lambda row:row['candidate']['groups'][0].__setitem__('nativeGlyphText','formula'),
        }
        for name,fn in mutations.items():
            raw,r,p,row=original_fixture();fn(row)
            with self.subTest(name=name),self.assertRaises(ValueError):png._qualify_original_png_span(p,r,row,raw)

    def test_unproved_span_operators(self):
        for op in (b'BT',b'BI',b'ID',b'EI',b'sh',b'f',b'BDC',b'BX'):
            def change(cs,p,row):
                i=next(i for i,(args,operator) in enumerate(cs.operations) if operator==b'RG')
                cs.operations[i]=([],op)
            raw,r,p,row=mutated_original(change)
            with self.subTest(op=op),self.assertRaises(ValueError):png._qualify_original_png_span(p,r,row,raw)

    def test_original_external_effects_and_image_changes(self):
        for kind in ('alpha','blend','form','mask','pixels','width','color','smask'):
            raw,r,p,row=original_fixture();res=p['/Resources'];im=png.proof.obj(res['/XObject']['/X1'])
            if kind=='alpha':res['/ExtGState']['/G1'][NameObject('/ca')]=FloatObject(.5)
            elif kind=='blend':res['/ExtGState']['/G1'][NameObject('/BM')]=NameObject('/Multiply')
            elif kind=='form':im[NameObject('/Subtype')]=NameObject('/Form')
            elif kind=='mask':im[NameObject('/Mask')]=ArrayObject()
            elif kind=='smask':im[NameObject('/SMask')]=im
            elif kind=='pixels':res['/XObject'][NameObject('/X1')]=png._image_stream(bytes([0]*18),3,2,'/DeviceRGB')
            elif kind=='width':im[NameObject('/Width')]=NumberObject(4)
            elif kind=='color':im[NameObject('/ColorSpace')]=NameObject('/DeviceCMYK')
            with self.subTest(kind=kind),self.assertRaises(ValueError):png._qualify_original_png_span(p,r,row,raw)


if __name__=='__main__':
    unittest.main(verbosity=2)
