"""Synthetic RAM/BytesIO tests only; no source/backup/candidate reads or writes."""
from copy import deepcopy
from io import BytesIO
import importlib.util
from pathlib import Path
import unittest
from zipfile import ZipFile

s=importlib.util.spec_from_file_location('fraction_support',Path(__file__).with_name('support_b01_p23_native_fraction_reflow_v2.py'))
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)

def slide(lines):
 run=lambda t:'<a:r><a:rPr sz="1800" b="0"><a:latin typeface="Microsoft YaHei"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Microsoft YaHei"/></a:rPr><a:t>'+t+'</a:t></a:r>'
 return ('<p:sld xmlns:p="'+m.NS['p']+'" xmlns:a="'+m.NS['a']+'"><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="10" name="native-text-8"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="6260306" y="2018852"/><a:ext cx="5077720" cy="988514"/></a:xfrm></p:spPr><p:txBody><a:bodyPr wrap="none"/><a:lstStyle/><a:p><a:pPr><a:lnSpc><a:spcPts val="2520"/></a:lnSpc></a:pPr>'+('<a:br/>'.join(run(t) for t in lines))+'<a:endParaRPr lang="zh-CN"/></a:p></p:txBody></p:sp><p:sp><p:nvSpPr><p:cNvPr id="11" name="unrelated"/></p:nvSpPr><p:txBody><a:p><a:r><a:t>outside intact</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>').encode()

def stream():
 b=b'q\nQ\n'*146
 for h,y in zip(m.OLD_HEX,m.YS):
  b+=b'BT\n/F20 24 Tf\n1 0 0 -1 657.25 '+str(y).encode()+b' Tm\n<'+h.upper().encode()+b'> Tj\nET\n'
 return b+b'q\n0 0 960 540 re\nW n\nQ\n'

class SupportTests(unittest.TestCase):
 def test_unicode_three_lines_exact_concatenation(self):
  self.assertEqual(''.join(m.OLD_LINES),''.join(m.NEW_LINES))
  self.assertEqual((len(m.OLD_LINES),len(m.NEW_LINES)),(3,3))
  self.assertEqual(m.NEW_LINES[1][:4],'1/√2')
  self.assertEqual(''.join(m.NEW_LINES).count('²'),1)

 def test_raw_cid_same_total_and_exact_new_partition(self):
  self.assertEqual(''.join(m.OLD_HEX),''.join(m.NEW_HEX))
  self.assertEqual(tuple(len(h)//4 for h in m.OLD_HEX),(22,30,3))
  self.assertEqual(tuple(len(h)//4 for h in m.NEW_HEX),(20,19,16))
  self.assertTrue(m.NEW_HEX[1].startswith('0017001502700018'))
  self.assertIn('0073',m.NEW_HEX[2])

 def test_native_donor_graft_only_target_text(self):
  original=slide(m.OLD_LINES);donor=slide(m.NEW_LINES)
  out,proof=m.graft_artifact_tool_donor_partition(original,donor)
  self.assertEqual(out,donor)
  self.assertEqual(m._shape(out)[2],m.NEW_LINES)
  self.assertTrue(proof['requiresActualArtifactToolDonorProvenance'])
  self.assertFalse(proof['actualPptRenderFitVerified']);self.assertFalse(proof['sourceReady'])

 def test_donor_unrelated_export_change_is_not_grafted(self):
  original=slide(m.OLD_LINES);donor=slide(m.NEW_LINES).replace(b'outside intact',b'UNRELATED EXPORT DRIFT')
  out,_=m.graft_artifact_tool_donor_partition(original,donor)
  self.assertIn(b'outside intact',out);self.assertNotIn(b'UNRELATED EXPORT DRIFT',out)

 def test_donor_styles_and_geometry_reject(self):
  for a,b in [(b'sz="1800"',b'sz="1700"'),(b'cx="5077720"',b'cx="5077721"'),
   (b'Microsoft YaHei',b'Arial'),(b'wrap="none"',b'wrap="square"'),(b'val="2520"',b'val="2500"'),(b'b="0"',b'b="1"')]:
   with self.subTest(change=a),self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(slide(m.OLD_LINES),slide(m.NEW_LINES).replace(a,b))

 def test_donor_changed_words_squared_or_extra_break_reject(self):
  variants=[(m.NEW_LINES[0]+'1',m.NEW_LINES[1],m.NEW_LINES[2]),
   (m.NEW_LINES[0],m.NEW_LINES[1],m.NEW_LINES[2].replace('²','^2')),
   (m.NEW_LINES[0],m.NEW_LINES[1][:-1],m.NEW_LINES[2])]
  for lines in variants:
   with self.subTest(lines=lines),self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(slide(m.OLD_LINES),slide(lines))
  with self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(slide(m.OLD_LINES),slide(m.NEW_LINES).replace(b'<a:br/>',b'<a:br/><a:br/>',1))

 def test_original_shape_wrong_identity_and_duplicate_reject(self):
  for a,b in [(b'id="10"',b'id="12"'),(b'native-text-8',b'native-text-9')]:
   with self.subTest(a=a),self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(slide(m.OLD_LINES).replace(a,b),slide(m.NEW_LINES))
  duplicate=slide(m.OLD_LINES).replace(b'id="11"',b'id="10"')
  with self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(duplicate,slide(m.NEW_LINES))

 def test_xml_entity_and_nonbytes_reject(self):
  for v in [b'<!DOCTYPE x>'+slide(m.OLD_LINES),b'<!ENTITY x "a">'+slide(m.OLD_LINES),slide(m.OLD_LINES).decode()]:
   with self.subTest(type=type(v)),self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(v,slide(m.NEW_LINES))

 def test_pptx_fixed_whole_input_gate_rejects_synthetic_bytesio(self):
  buf=BytesIO()
  with ZipFile(buf,'w') as z:z.writestr(m.PART,slide(m.OLD_LINES))
  with self.assertRaisesRegex(ValueError,'whole PPTX SHA'):m.read_fixed_pptx_slide(buf.getvalue())

 def test_fixed_slide_graft_rejects_unbound_synthetic(self):
  with self.assertRaisesRegex(ValueError,'original slide22 XML'):m.graft_fixed_artifact_tool_donor_partition(slide(m.OLD_LINES),slide(m.NEW_LINES))

 def test_bytesio_pdf_stream_partition_only_three_literals(self):
  original=stream();buf=BytesIO(original)
  out,p=m._repartition_three_cid_literals(buf.getvalue())
  self.assertEqual(len(out),len(original));self.assertNotEqual(out,original)
  self.assertEqual(m._parse(out)[295][1],b'Tj')
  self.assertEqual(p['tjOperations'],[295,300,305]);self.assertTrue(p['outsideRawBytesByteExact'])
  self.assertFalse(p['sourceReady']);self.assertFalse(p['actualPdfRenderFitVerified'])
  before=m._parse(original);after=m._parse(out)
  self.assertEqual([i for i,(a,b) in enumerate(zip(before,after)) if a!=b],[295,300,305])

 def test_all_pdf_non_target_raw_gaps_preserved(self):
  original=stream();out,p=m._repartition_three_cid_literals(original)
  oc=nc=0
  for (a,b),(c,d),h in zip(p['oldSpansHalfOpen'],p['newSpansHalfOpen'],m.NEW_HEX):
   self.assertEqual(original[oc:a],out[nc:c]);self.assertEqual(out[c:d],h.upper().encode());oc=b;nc=d
  self.assertEqual(original[oc:],out[nc:])

 def test_pdf_input_not_mutated(self):
  original=stream();before=bytes(original);m._repartition_three_cid_literals(original);self.assertEqual(original,before)

 def test_tj_indices_not_merely_matching_elsewhere(self):
  with self.assertRaises(ValueError):m._repartition_three_cid_literals(b'q\n'+stream())
  with self.assertRaises(ValueError):m._repartition_three_cid_literals(stream().replace(b'> Tj',b'> TJ',1))

 def test_pdf_baselines_and_font_fixed(self):
  for a,b in [(b'15358 Tm',b'15359 Tm'),(b'657.25',b'658.25'),(b'/F20 24 Tf',b'/F19 24 Tf'),(b'/F20 24 Tf',b'/F20 23 Tf')]:
   with self.subTest(a=a),self.assertRaises(ValueError):m._repartition_three_cid_literals(stream().replace(a,b,1))

 def test_pdf_cid_change_duplicate_or_malformed_reject(self):
  for v in [stream().replace(b'0073',b'0074',1),stream()+b'<'+m.OLD_HEX[0].upper().encode()+b'> Tj\n',
   stream().replace(m.OLD_HEX[0].upper().encode(),m.OLD_HEX[0].lower().encode()),stream()[:100]]:
   with self.subTest(length=len(v)),self.assertRaises((ValueError,IndexError)):m._repartition_three_cid_literals(v)

 def test_public_fixed_pdf_entry_never_accepts_synthetic_or_reencoded(self):
  with self.assertRaisesRegex(ValueError,'before-parse'):m.repartition_fixed_pdf_decoded_stream(stream())
  with self.assertRaisesRegex(ValueError,'whole PDF SHA'):m.read_fixed_pdf_page23_decoded(b'%PDF-1.7\nsynthetic')

 def test_no_reapplication_and_existing_correct_partition_reject(self):
  out,_=m._repartition_three_cid_literals(stream())
  with self.assertRaises(ValueError):m._repartition_three_cid_literals(out)
  with self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(slide(m.NEW_LINES),slide(m.NEW_LINES))

 def test_pdf_opaque_outside_is_unchanged(self):
  original=stream()+b'q\n/XObject42 Do\nQ\n'
  out,_=m._repartition_three_cid_literals(original)
  self.assertTrue(out.endswith(b'q\n/XObject42 Do\nQ\n'))
  # Resources/Annots/catalog are not arguments and are not rewritten by support.


FONTS='<a:solidFill><a:srgbClr val="EEF8FF"/></a:solidFill><a:latin typeface="Microsoft YaHei"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Microsoft YaHei"/>'
DEFAULT='<a:defPPr algn="l"><a:defRPr sz="1800" b="0">'+FONTS+'</a:defRPr></a:defPPr>'

def factual_slide(lines):
 return slide(lines).replace(b'<a:rPr sz="1800" b="0">',b'<a:rPr sz="1800" b="0" lang="zh-CN">').replace(
  b'<a:lstStyle/>',('<a:lstStyle>'+DEFAULT+'</a:lstStyle>').encode()).replace(
  b'</a:lnSpc></a:pPr>',('</a:lnSpc><a:defRPr sz="1800" b="0" spc="0" lang="zh-CN">'+FONTS+'</a:defRPr></a:pPr>').encode())

def normalized_donor(lines):
 data=factual_slide(lines).replace(b' lang="zh-CN"',b'')
 added=''.join(DEFAULT.replace('defPPr','lvl'+str(i)+'pPr') for i in range(1,10))
 return data.replace(b'</a:lstStyle>',added.encode()+b'</a:lstStyle>')

def replace_lang_at(data,index,value):
 import re
 at=list(re.finditer(b' lang="zh-CN"',data))[index]
 return data[:at.start()]+value+data[at.end():]

class ProvedNormalizationTests(unittest.TestCase):
 def test_known_five_lang_and_nine_level_copies_positive(self):
  original=factual_slide(m.OLD_LINES);donor=normalized_donor(m.NEW_LINES)
  result,proof=m.graft_artifact_tool_donor_partition(original,donor)
  self.assertEqual(result,factual_slide(m.NEW_LINES))
  facts=proof['donorValidationOnlyNormalizations']
  self.assertEqual(sum(x['kind']=='proved_missing_lang' for x in facts),5)
  self.assertEqual([x['level'] for x in facts if x['kind']=='proved_duplicate_level_style'],list(range(1,10)))
  self.assertEqual(result.count(b'lang="zh-CN"'),5)
  self.assertEqual(len(m._shape(result)[1].find('p:txBody/a:lstStyle',m.NS)),1)
  self.assertEqual(''.join(m._shape(result)[2]).count('²'),1)

 def test_each_proved_missing_lang_individually_positive(self):
  original=factual_slide(m.OLD_LINES)
  for i in range(5):
   donor=replace_lang_at(factual_slide(m.NEW_LINES),i,b'')
   with self.subTest(i=i):
    result,proof=m.graft_artifact_tool_donor_partition(original,donor)
    self.assertEqual(result,factual_slide(m.NEW_LINES))
    self.assertEqual(len(proof['donorValidationOnlyNormalizations']),1)

 def test_each_language_value_change_or_empty_still_rejects(self):
  for i in range(5):
   for value in [b' lang="en-US"',b' lang=""',b' lang="zh-cn"']:
    donor=replace_lang_at(factual_slide(m.NEW_LINES),i,value)
    with self.subTest(i=i,value=value),self.assertRaises(ValueError):
     m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),donor)

 def test_lang_omission_outside_five_paths_not_normalized(self):
  original=factual_slide(m.OLD_LINES).replace(b'<a:bodyPr ',b'<a:bodyPr lang="zh-CN" ')
  donor=normalized_donor(m.NEW_LINES)
  with self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(original,donor)
  original=factual_slide(m.OLD_LINES).replace(b'<a:defPPr algn="l">',b'<a:defPPr algn="l" lang="zh-CN">')
  with self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(original,donor)

 def test_added_lang_extra_attribute_not_normalized(self):
  donor=normalized_donor(m.NEW_LINES).replace(b'<a:bodyPr ',b'<a:bodyPr lang="zh-CN" ')
  with self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),donor)

 def test_each_added_level_value_change_rejects(self):
  for i in range(1,10):
   marker=('<a:lvl'+str(i)+'pPr algn="l">').encode()
   for extra in [b' marL="0"',b' lang="zh-CN"']:
    donor=normalized_donor(m.NEW_LINES).replace(marker,marker[:-1]+extra+b'>')
    with self.subTest(level=i,extra=extra),self.assertRaises(ValueError):
     m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),donor)

 def test_each_added_level_nested_style_change_rejects(self):
  for i in range(1,10):
   exact=DEFAULT.replace('defPPr','lvl'+str(i)+'pPr').encode()
   changed=exact.replace(b'EEF8FF',b'EEF8FE')
   donor=normalized_donor(m.NEW_LINES).replace(exact,changed)
   with self.subTest(level=i),self.assertRaises(ValueError):
    m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),donor)

 def test_added_levels_missing_extra_or_reordered_reject(self):
  donor=normalized_donor(m.NEW_LINES)
  level9=DEFAULT.replace('defPPr','lvl9pPr').encode()
  variants=[donor.replace(level9,b''),donor.replace(b'</a:lstStyle>',DEFAULT.replace('defPPr','lvl10pPr').encode()+b'</a:lstStyle>'),
   donor.replace(b'lvl1pPr',b'TEMP').replace(b'lvl2pPr',b'lvl1pPr').replace(b'TEMP',b'lvl2pPr'),
   donor.replace(b'lvl9pPr',b'lvl8pPr')]
  for d in variants:
   with self.subTest(length=len(d)),self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),d)

 def test_added_level_child_or_changed_original_default_reject(self):
  donor=normalized_donor(m.NEW_LINES)
  variants=[donor.replace(b'</a:lvl4pPr>',b'<a:buNone/></a:lvl4pPr>'),
   donor.replace(DEFAULT.encode(),DEFAULT.replace('sz="1800"','sz="1700"').encode(),1)]
  for d in variants:
   with self.subTest(d=d[-30:]),self.assertRaises(ValueError):m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),d)

 def test_normalization_does_not_mask_geometry_words_or_squared(self):
  for a,b in [(b'x="6260306"',b'x="6260307"'),('²'.encode(),b'^2'),('最大'.encode(),'最小'.encode())]:
   with self.subTest(a=a),self.assertRaises(ValueError):
    m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),normalized_donor(m.NEW_LINES).replace(a,b))

 def test_noop_export_not_mistaken_for_actual_reflow_donor(self):
  with self.assertRaises(ValueError):
   m.graft_artifact_tool_donor_partition(factual_slide(m.OLD_LINES),normalized_donor(m.OLD_LINES))

 def test_validation_does_not_mutate_either_tree(self):
  old=m._shape(factual_slide(m.OLD_LINES))[1];donor=m._shape(normalized_donor(m.NEW_LINES))[1]
  before=(m.tree_signature(old),m.tree_signature(donor))
  signature,facts=m._donor_signature_with_proved_noop_normalizations(old,donor)
  self.assertEqual((m.tree_signature(old),m.tree_signature(donor)),before)
  self.assertEqual(signature,m.tree_signature(old,True))
  self.assertEqual(len(facts),14)


if __name__=='__main__':unittest.main(verbosity=2)

