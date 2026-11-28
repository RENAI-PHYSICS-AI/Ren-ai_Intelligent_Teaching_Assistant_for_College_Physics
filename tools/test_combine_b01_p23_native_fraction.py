"""Pure/BytesIO only. No actual qualify, author, finalizer, or material reads."""
import importlib.util
from io import BytesIO
from pathlib import Path
import unittest
from zipfile import ZipFile, ZipInfo
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, NameObject, DictionaryObject

def module(name, file):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(file))
    result=importlib.util.module_from_spec(spec); spec.loader.exec_module(result); return result

m=module('combination','combine_b01_p23_native_fraction.py')
base=module('frozen_proofs','author_physics_spring_center_static_support_v5.py')
fraction=module('fraction','support_b01_p23_native_fraction_reflow_v2.py')

def package(entries):
    buf=BytesIO()
    with ZipFile(buf,'w') as z:
        z.comment=b'preserve archive comment'
        for name,payload in entries:
            i=ZipInfo(name,(2020,1,2,3,4,6)); i.comment=b'entry comment'; i.external_attr=0o600<<16
            z.writestr(i,payload)
    return buf.getvalue()

def pdf(target=b'q\nQ\n', other=b'q\nQ\n', resource=None):
    w=PdfWriter()
    for i in range(25):
        p=w.add_blank_page(width=960,height=540)
        s=DecodedStreamObject(); s.set_data(target if i==22 else other); p.replace_contents(s)
    if resource is not None: w.pages[22][NameObject('/Resources')]=DictionaryObject({NameObject('/Bogus'):NameObject(resource)})
    out=BytesIO(); w.write(out); return out.getvalue()

class CombinationTests(unittest.TestCase):
    def test_only_target_zip_member_changed(self):
        original=package([('keep.bin',b'keep'),('slide.xml',b'old'),('notes.xml',b'notes')])
        result=m.graft_zip(original,'slide.xml',b'new longer')
        self.assertTrue(m.verify_zip(original,result,'slide.xml',b'new longer'))
        with ZipFile(BytesIO(original)) as z: self.assertEqual(z.read('slide.xml'),b'old')

    def test_orphan_and_media_retained(self):
        original=package([('slide.xml',b'old'),('orphan.xml',b'preserve'),('video.mp4',b'opaque media')])
        with ZipFile(BytesIO(m.graft_zip(original,'slide.xml',b'new'))) as z:
            self.assertEqual(z.read('orphan.xml'),b'preserve'); self.assertEqual(z.read('video.mp4'),b'opaque media')

    def test_duplicate_or_missing_target_reject(self):
        with self.assertRaises(ValueError): m.graft_zip(package([('other',b'a')]),'missing',b'b')
        with self.assertWarns(UserWarning): duplicate=package([('slide',b'a'),('slide',b'b')])
        with self.assertRaises(ValueError): m.graft_zip(duplicate,'slide',b'c')

    def test_extra_or_modified_other_member_reject(self):
        source=package([('slide',b'a'),('keep',b'b')])
        for entries in [[('slide',b'c'),('keep',b'changed')],[('slide',b'c'),('keep',b'b'),('extra',b'd')]]:
            with self.subTest(entries=entries),self.assertRaises(ValueError):m.verify_zip(source,package(entries),'slide',b'c')

    def test_source_zipinfo_survives_real_bytesio_write(self):
        source=package([('slide',b'a'*200),('keep',b'b'*10)])
        first=m.graft_zip(source,'slide',b'short')
        second=m.graft_zip(source,'slide',b'short')
        self.assertEqual(first,second)

    def test_pdf_24_streams_and_resources_preserved(self):
        source=pdf(); changed=b'q\nQ\nq\nQ\n'; result=pdf(target=changed)
        proof=m.verify_pdf(base,source,result,changed)
        self.assertTrue(proof['other24PagesRawDecodedContentsNativePreserved'])
        self.assertTrue(proof['catalogNamesAndEmbeddedMediaPreserved'])

    def test_pdf_other_page_drift_reject(self):
        with self.assertRaisesRegex(ValueError,'other24'):m.verify_pdf(base,pdf(),pdf(other=b'q\nQ\nq\nQ\n'),b'q\nQ\n')

    def test_pdf_target_byte_drift_reject(self):
        with self.assertRaisesRegex(ValueError,'raw decoded'):m.verify_pdf(base,pdf(),pdf(),b'not the saved bytes')

    def test_pdf_resources_drift_reject(self):
        with self.assertRaisesRegex(ValueError,'Resources'):m.verify_pdf(base,pdf(),pdf(resource='/Changed'),b'q\nQ\n')

    def test_fixed_input_scope_and_current_candidates(self):
        self.assertEqual(len(m.PINS),13)
        self.assertEqual(m.PINS[m.CURRENT_PPT],'b31f497537645600b7a8dd4ffacb986e3647d11f4889cb5711ffd897d5de131c')
        self.assertEqual(m.PINS[m.CURRENT_PDF],'144f1434ea19359ef52e490d50587a716547fdd1ed410663cb17eb81d726bf86')
        self.assertEqual(m.OUT.name,'fraction-static-combined-attempt-001')
        self.assertEqual(len(m.DONOR_EVIDENCE),10)

    def test_reader_rejects_unapproved_before_open(self):
        with self.assertRaisesRegex(ValueError,'unapproved'):m.Reader().read(Path('unapproved.bin'))

    def test_unknown_mode_rejected_before_qualification(self):
        for mode in ['--resume','--write','',None]:
            with self.subTest(mode=mode),self.assertRaisesRegex(ValueError,'fixed helper mode'):m.main(mode)

    def test_frozen_support_fixed_domains_and_noop_flags(self):
        self.assertEqual(fraction.PART,'ppt/slides/slide22.xml')
        self.assertEqual(''.join(fraction.OLD_HEX),''.join(fraction.NEW_HEX))
        self.assertEqual(''.join(fraction.OLD_LINES),''.join(fraction.NEW_LINES))
        for malformed in [b'',b'8157 arbitrary bytes']:
            with self.assertRaises(ValueError):fraction.repartition_fixed_pdf_decoded_stream(malformed)

if __name__=='__main__': unittest.main(verbosity=2)
