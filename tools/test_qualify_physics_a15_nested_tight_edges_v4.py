"""Only synthetic objects/operations; never main(--qualify), current PDF or model."""
import contextlib,copy,hashlib,importlib.util,io,json,sys,unittest
from pathlib import Path
sys.dont_write_bytecode=True
s=importlib.util.spec_from_file_location('new_A15_pure',Path(__file__).with_name('qualify_physics_a15_nested_tight_edges_v4.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
H='a'*64
def g(a,b,depth,parent,text=''):return{'start':a,'end':b,'depth':depth,'parentStart':parent,'nativeGlyphText':text,'operationsSha256':H}
def groups():return[g(0,99,1,None,'original root'),g(1,89,2,0,'original wrapper'),g(3,9,3,1,'页标题题目与参考答案'),g(10,19,3,1,'题目给定条件'),g(20,39,3,1,'主图第一部分'),g(40,59,3,1,'主图底注'),g(60,69,3,1,'参考答案原文'),g(70,88,3,1,'大学物理A'),g(90,98,2,0,'18/33'),g(100,119,1,None,'完整外部补字'),g(101,118,2,100,'外部补字内容')]
def row(page=18):return{'courseId':'dawua','lessonNo':15,'page':page,'pageCount':33,'pdfSha256':m.SOURCE_SHA['lesson.pdf'],'pptxSha256':m.SOURCE_SHA['lesson.pptx'],'glyphModelError':None,'sourcePage':{'page':page,'pageCount':33,'role':'题目与参考答案','assets':[{'relative':f'assets/page-{page:02d}.svg','sha256':m.ASSET_SHA[page]}]},'contentDecodedSha256':H,'allOperationsSha256':H,'glyphRecordsSha256':H,'slidePartSha256':H}
def op_sha(v):return hashlib.sha256(repr(v).encode()).hexdigest()
class T(unittest.TestCase):
 def test_select_nested_unique_real_roles_without_hardcoded_span(self):
  r=m.select_nested_native_boundary_span(groups());self.assertEqual([(g['start'],g['end'])for g in r['groups']],[(20,39),(40,59)]);self.assertEqual(r['mainWrapper']['start'],1);self.assertEqual(r['supplementalRoots'][0]['start'],100)
 def test_changed_valid_group_lengths_rederive_not_hardcoded(self):
  f=groups();f[4]['end']=34;f[5]['start']=35;r=m.select_nested_native_boundary_span(f);self.assertEqual([(x['start'],x['end'])for x in r['groups']],[(20,34),(35,59)])
 def test_nested_graphic_subgroup_not_confused_with_direct_siblings(self):
  f=groups();f.insert(5,g(21,30,4,20,'within diagram'));r=m.select_nested_native_boundary_span(f);self.assertEqual(len(r['groups']),2)
 def test_outside_entire_supplement_retained(self):
  ops=list(range(120));f=groups()[-2];f['operationsSha256']=op_sha(ops[100:120]);out,proof=m.preserved_supplemental_sequence(ops,20,59,[f],op_sha);self.assertEqual(out,ops[:20]+ops[60:]);self.assertEqual(out[-20:],ops[100:]);self.assertEqual(proof[0]['nativeGlyphText'],'完整外部补字')
 def test_original_frozen_report_and_scope_pins(self):self.assertEqual(m.REPORT_SHA,'f9ef830df96280047f930970f03ef58de6e3f975e4b769855ddc449c5f26502f');self.assertEqual(len(m.PAGES),2)
 def test_exact_original_wrapper_main_and_supplement_roots_returned(self):
  r=m.select_nested_native_boundary_span(groups());self.assertEqual(r['outerRoot']['start'],0);self.assertEqual(r['question']['nativeGlyphText'],'题目给定条件');self.assertEqual(r['answer']['nativeGlyphText'],'参考答案原文')
 def test_default_description_has_no_actual_action(self):
  out=io.StringIO()
  with contextlib.redirect_stdout(out):m.main([])
  d=json.loads(out.getvalue());self.assertFalse(d['actualQualificationExecuted']);self.assertFalse(d['pdfAuthorAllowed']);self.assertEqual(d['onlyPages'],[18,24])
 def test_no_pdf_model_or_picture_runtime_imported(self):
  for n in('pypdf','lxml','PIL','numpy','torch','faster_whisper','ctranslate2'):self.assertNotIn(n,sys.modules)
 def test_picture_compare_ignores_only_new_extraction_path(self):
  a={'frameEMU':[1,2,3,4],'variants':[{'sha256':H,'extractedPath':'old'}]};b=copy.deepcopy(a);b['variants'][0]['extractedPath']='new';self.assertEqual(m.strip_extracted(a),m.strip_extracted(b));b['variants'][0]['sha256']='b'*64;self.assertNotEqual(m.strip_extracted(a),m.strip_extracted(b))
for page in(18,24):
 def test(self,page=page):self.assertTrue(m.validate_probe_identity(page,row(page)))
 setattr(T,f'test_exact_current_page_{page}',test)
def bad_tree(name,mut):
 def test(self):
  f=groups();mut(f)
  with self.assertRaises(ValueError):m.select_nested_native_boundary_span(f)
 setattr(T,'test_tree_refuses_'+name,test)
for name,mut in{
 'no_outer':lambda f:f.pop(0),'no_wrapper':lambda f:f.pop(1),'outer_shifted':lambda f:f[0].update(start=2),'wrapper_depth2_to3':lambda f:f[1].update(depth=3),'wrapper_parent':lambda f:f[1].update(parentStart=None),'wrong_role_parent':lambda f:f[3].update(parentStart=0),'wrong_role_depth':lambda f:f[3].update(depth=2),'old_depth2_roles':lambda f:[x.update(depth=2,parentStart=0)for x in f[3:7]],'no_question':lambda f:f[3].update(nativeGlyphText='已知'),'no_answer':lambda f:f[6].update(nativeGlyphText='解答'),'duplicate_question':lambda f:f[4].update(nativeGlyphText='题目额外'),'duplicate_answer':lambda f:f[5].update(nativeGlyphText='参考答案额外'),'reverse_role':lambda f:(f[3].update(nativeGlyphText='参考答案'),f[6].update(nativeGlyphText='题目')),'start_gap':lambda f:f[4].update(start=21),'end_gap':lambda f:f[5].update(end=58),'middle_gap':lambda f:f[4].update(end=38),'overlap':lambda f:f[5].update(start=39),'cross_wrapper':lambda f:f[5].update(end=91),'delete_native_footer':lambda f:f[4].update(nativeGlyphText='大学物理A'),'delete_embedded_question':lambda f:f[5].update(nativeGlyphText='这是题目内容'),'delete_embedded_answer':lambda f:f[5].update(nativeGlyphText='图中参考答案'),'unsorted':lambda f:f.reverse(),'duplicate_start':lambda f:f[5].update(start=20),'bool_start':lambda f:f[3].update(start=True),'float_end':lambda f:f[5].update(end=59.0),'bad_sha':lambda f:f[3].update(operationsSha256='wrong'),'bad_text_type':lambda f:f[4].update(nativeGlyphText=None),'unknown_parent':lambda f:f[4].update(parentStart=999),'no_supplement':lambda f:f.__delitem__(slice(-2,None)),'supplement_gap':lambda f:(f[-2].update(start=102),f[-1].update(start=103,parentStart=102)),'supplement_under_wrapper':lambda f:f[-2].update(parentStart=1,depth=3),'third_root':lambda f:f.append(g(120,130,1,None,'unknown extra')),'negative_start':lambda f:f[3].update(start=-1),'zero_length':lambda f:f[3].update(end=10),'nonstring_sha':lambda f:f[3].update(operationsSha256=123)
}.items():bad_tree(name,mut)
def bad_row(name,mut):
 def test(self):
  f=row();mut(f)
  with self.assertRaises((ValueError,KeyError)):m.validate_probe_identity(18,f)
 setattr(T,'test_identity_refuses_'+name,test)
for name,mut in{'course':lambda f:f.update(courseId='dawub'),'lesson':lambda f:f.update(lessonNo=14),'page':lambda f:f.update(page=24),'count':lambda f:f.update(pageCount=32),'pdf':lambda f:f.update(pdfSha256='b'*64),'pptx':lambda f:f.update(pptxSha256='b'*64),'glyph_error':lambda f:f.update(glyphModelError='unknown'),'role':lambda f:f['sourcePage'].update(role='题目'),'asset_path':lambda f:f['sourcePage']['assets'][0].update(relative='assets/other.svg'),'asset_sha':lambda f:f['sourcePage']['assets'][0].update(sha256='b'*64),'extra_asset':lambda f:f['sourcePage']['assets'].append(copy.deepcopy(f['sourcePage']['assets'][0])),'source_page':lambda f:f['sourcePage'].update(page=24),'source_count':lambda f:f['sourcePage'].update(pageCount=32),'op_sha':lambda f:f.update(allOperationsSha256='x'),'content_sha':lambda f:f.update(contentDecodedSha256='x'),'glyph_sha':lambda f:f.update(glyphRecordsSha256='x'),'part_sha':lambda f:f.update(slidePartSha256='x')}.items():bad_row(name,mut)
for page in(17,19,25,True,'18',18.0,None):
 def test(self,page=page):
  with self.assertRaises(ValueError):m.validate_probe_identity(page,row())
 setattr(T,'test_no_page_override_'+str(page).replace('.','_'),test)
def bad_supplement(name,mut):
 def test(self):
  ops=list(range(120));g1=groups()[-2];g1['operationsSha256']=op_sha(ops[100:120]);mut(g1)
  with self.assertRaises(ValueError):m.preserved_supplemental_sequence(ops,20,59,[g1],op_sha)
 setattr(T,'test_supplement_refuses_'+name,test)
for name,mut in{'sha_drift':lambda g:g.update(operationsSha256='b'*64),'inside_target':lambda g:g.update(start=30),'parent_changed':lambda g:g.update(parentStart=0),'depth_changed':lambda g:g.update(depth=2),'beyond_ops':lambda g:g.update(end=120),'zero_length':lambda g:g.update(start=119)}.items():bad_supplement(name,mut)
class NativeText(str):
 def __new__(cls,value,raw):
  obj=str.__new__(cls,value);obj.original_bytes=raw;return obj
 def __deepcopy__(self,memo):return NativeText(str(self),self.original_bytes)
def producer_json_safe(value):
 if isinstance(value,NativeText):return {'originalBytesHex':value.original_bytes.hex()}
 if isinstance(value,dict):return {str(k):producer_json_safe(v)for k,v in value.items()}
 if isinstance(value,(list,tuple)):return [producer_json_safe(x)for x in value]
 return value
def native_fixture():
 return {'allAnnotations':[{'page':1,'type':'RichMedia'}],'catalogNamesSha256':H,'catalogNamesSemantic':{'/EmbeddedFiles':{'/Names':[NativeText('media-observation.mp4',b'media-observation.mp4'),{'type':'stream','rawSha256':H}]}},'embeddedMp4':[{'sha256':H,'bytes':100}],'physicalFonts':[{'name':'OriginalFont','rawSha256':H}],'resourceStreams':[{'path':'first','rawSha256':H,'decodedSha256':'b'*64},{'path':'second','rawSha256':'c'*64,'decodedSha256':'d'*64}]}
class NativeRepresentation(unittest.TestCase):
 def test_actual_text_string_projection_accepted(self):
  current=native_fixture();original=producer_json_safe(current);self.assertNotEqual(current,original);self.assertEqual(m.validate_native_representation(current,original,producer_json_safe),original)
 def test_plain_original_json_current_also_exact(self):
  original=producer_json_safe(native_fixture());self.assertEqual(m.validate_native_representation(original,original,producer_json_safe),original)
 def test_resource_records_order_and_duplicates_preserved(self):
  current=native_fixture();current['resourceStreams'].append(copy.deepcopy(current['resourceStreams'][0]));original=producer_json_safe(current);self.assertEqual(m.validate_native_representation(current,original,producer_json_safe)['resourceStreams'],original['resourceStreams'])
 def test_comparison_never_changes_input(self):
  current=native_fixture();before=copy.deepcopy(current);original=producer_json_safe(current);m.validate_native_representation(current,original,producer_json_safe);self.assertEqual(current,before);self.assertIsInstance(current['catalogNamesSemantic']['/EmbeddedFiles']['/Names'][0],NativeText)
 def test_old_v2_and_diagnostic_fixed_pins(self):
  self.assertEqual(m.PREVIOUS_V2_SHA,'2d50eff8a92f449df93d1862ed31ac55ac321866e71ed8134dbe4f0f77e45e57');self.assertEqual(m.DIAGNOSIS_SHA,'5f4861513bdf211155c3e4e34635d412950115cbda47195c9f2be099a2ac2214');self.assertEqual(m.OUT.name,'a15-nested-qualifier-v4-001')
 def test_json_numeric_type_equality_not_accepted_as_byte_equivalence(self):
  current=native_fixture();current['embeddedMp4'][0]['bytes']=1;original=producer_json_safe(current);current['embeddedMp4'][0]['bytes']=True
  self.assertEqual(producer_json_safe(current),original)
  with self.assertRaises(ValueError):m.validate_native_representation(current,original,producer_json_safe)
def native_bad(name,mut):
 def test(self):
  current=native_fixture();original=producer_json_safe(current);mut(current)
  with self.assertRaises((ValueError,TypeError)):m.validate_native_representation(current,original,producer_json_safe)
 setattr(NativeRepresentation,'test_refuses_'+name,test)
for name,mut in{
 'resource_order_changed':lambda x:x['resourceStreams'].reverse(),
 'resource_record_removed':lambda x:x['resourceStreams'].pop(),
 'resource_record_duplicated':lambda x:x['resourceStreams'].append(copy.deepcopy(x['resourceStreams'][0])),
 'resource_raw_sha':lambda x:x['resourceStreams'][0].update(rawSha256='e'*64),
 'resource_decoded_sha':lambda x:x['resourceStreams'][0].update(decodedSha256='e'*64),
 'resource_path':lambda x:x['resourceStreams'][0].update(path='third'),
 'catalog_names_semantic_original_bytes':lambda x:x['catalogNamesSemantic']['/EmbeddedFiles']['/Names'].__setitem__(0,NativeText('media-observation.mp4',b'media-observation.MP4')),
 'name_plain_unicode_replaces_original_bytes':lambda x:x['catalogNamesSemantic']['/EmbeddedFiles']['/Names'].__setitem__(0,'media-observation.mp4'),
 'embedded_name_stream_sha':lambda x:x['catalogNamesSemantic']['/EmbeddedFiles']['/Names'][1].update(rawSha256='e'*64),
 'names_semantic_order':lambda x:x['catalogNamesSemantic']['/EmbeddedFiles']['/Names'].reverse(),
 'catalog_names_hash':lambda x:x.update(catalogNamesSha256='e'*64),
 'font_original_bytes':lambda x:x['physicalFonts'][0].update(rawSha256='e'*64),
 'annotation_changed':lambda x:x['allAnnotations'][0].update(type='Unknown'),
 'media_original_hash':lambda x:x['embeddedMp4'][0].update(sha256='e'*64),
 'media_bytes':lambda x:x['embeddedMp4'][0].update(bytes=101),
 'json_bool_for_integer':lambda x:x['embeddedMp4'][0].update(bytes=True),
 'missing_top_field':lambda x:x.pop('allAnnotations'),
 'extra_top_field':lambda x:x.update(unknown=[]),
}.items():native_bad(name,mut)
for name,bad in{'none_current':None,'list_current':[],'missing_fields':{},'bool_current':True}.items():
 def test(self,bad=bad):
  with self.assertRaises(ValueError):m.validate_native_representation(bad,producer_json_safe(native_fixture()),producer_json_safe)
 setattr(NativeRepresentation,'test_refuses_'+name,test)
def test_original_field_set_exact(self):
 current=native_fixture();original=producer_json_safe(current);original['extra']=None
 with self.assertRaises(ValueError):m.validate_native_representation(current,original,producer_json_safe)
NativeRepresentation.test_original_field_set_exact=test_original_field_set_exact
def test_missing_producer(self):
 with self.assertRaises(ValueError):m.validate_native_representation(native_fixture(),producer_json_safe(native_fixture()),None)
NativeRepresentation.test_missing_producer=test_missing_producer

# Only source-code ASTs and synthetic bytes are used below. The original
# producer's Path.read_text expression executes against an in-memory
# TextIOWrapper, not a temporary file or any real lesson/source namespace.
import ast,re
from unittest import mock
FIXED_ORIGINAL_PRODUCER=Path(__file__).parent.parent/'tmp/physics_courseware_layout_revision_20261024/probes/probe_remaining_pdf_graphics.py'
FIXED_PRODUCER_SHA='43918dccaffbae635d448762a40db2079afe6d96a8ed251f56adc047cdf9b621'
producer_bytes=FIXED_ORIGINAL_PRODUCER.read_bytes()
if hashlib.sha256(producer_bytes).hexdigest()!=FIXED_PRODUCER_SHA:raise ValueError('frozen original producer code changed')
producer_tree=ast.parse(producer_bytes.decode('utf8'))
source_fn=next(n for n in producer_tree.body if isinstance(n,ast.FunctionDef)and n.name=='source_page')
source_scope={'re':re,'Path':Path,'sha':lambda b:hashlib.sha256(b).hexdigest()}
exec(compile(ast.Module(body=[source_fn],type_ignores=[]),str(FIXED_ORIGINAL_PRODUCER),'exec'),source_scope)
pure_original_source_page=source_scope['source_page']
def original_path_read_text_memory(raw):
 calls=[];fake=Path('synthetic-original-producer-only.md')
 def memory_open(path,mode='r',buffering=-1,encoding=None,errors=None,newline=None):
  if path!=fake or mode!='r' or encoding!='utf-8-sig' or errors is not None or newline is not None:raise AssertionError('original Path.read_text contract changed')
  calls.append((mode,encoding,errors,newline))
  return io.TextIOWrapper(io.BytesIO(raw),encoding=encoding,errors=errors,newline=newline)
 with mock.patch('io.open',side_effect=memory_open):
  # Exact original producer expression, not a hand-coded string replacement.
  result=fake.read_text(encoding='utf-8-sig')
 if calls!=[('r','utf-8-sig',None,None)]:raise AssertionError('actual original expression not exercised exactly once')
 return result
def synthetic_md(eol='\n',title='  原标题  ',body='题目与答案均保留'):
 return '<!-- slide: 1; type: theory -->'+eol+'<!-- page-role: 题目与参考答案 -->'+eol+'## '+title+eol+body+eol
class OriginalMarkdownDecoding(unittest.TestCase):
 def test_pins_prior_v3_and_actual_diagnosis(self):
  self.assertEqual(m.PREVIOUS_V3_SHA,'ef10abbca96f7a0ccf29c2e66313f7f93614ef2f9cebe3894115031d791ae364')
  self.assertEqual(m.MD_DIAGNOSIS_SHA,'3d7c30387ba023e714f2bb2043c52fb73f5bb7247f35542c98be39b4a8b79888')
  self.assertEqual(m.OUT.name,'a15-nested-qualifier-v4-001')
 def test_source_page_original_expression_exact_after_crlf(self):
  raw=synthetic_md('\r\n').encode('utf8');old=pure_original_source_page(original_path_read_text_memory(raw),1,Path('synthetic-only'),{})
  actual=pure_original_source_page(m.decode_original_md(raw),1,Path('synthetic-only'),{})
  self.assertEqual(actual,old);self.assertEqual(m.json_bytes(actual),m.json_bytes(old));self.assertEqual(actual['title'],'原标题  ')
 def test_old_rawdecode_reproduces_two_field_difference_not_coerced(self):
  raw=synthetic_md('\r\n').encode('utf8');old=pure_original_source_page(original_path_read_text_memory(raw),1,Path('synthetic-only'),{})
  actual=pure_original_source_page(raw.decode('utf-8-sig'),1,Path('synthetic-only'),{})
  self.assertEqual([k for k in sorted(old)if old[k]!=actual[k]],['mdBodySha256','title'])
  self.assertEqual(actual['title'],old['title']+'\r')
 def test_does_not_strip_source_title_spaces_or_body(self):
  original='  \t保留首尾 \t \r\n';self.assertEqual(m.decode_original_md(original.encode('utf8')),'  \t保留首尾 \t \n')
  raw=synthetic_md('\r',title='  不应trim  ',body='  仍保留正文空格  ').encode('utf8')
  actual=pure_original_source_page(m.decode_original_md(raw),1,Path('synthetic-only'),{})
  self.assertEqual(actual['title'],'不应trim  ')
  self.assertEqual(actual,pure_original_source_page(original_path_read_text_memory(raw),1,Path('synthetic-only'),{}))
 def test_real_helper_does_not_use_manual_strip_replace_or_live_source_read(self):
  tree=ast.parse(Path(m.__file__).read_text(encoding='utf8'));fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef)and n.name=='decode_original_md')
  attrs=[n.attr for n in ast.walk(fn)if isinstance(n,ast.Attribute)]
  for forbidden in('strip','lstrip','rstrip','replace','read_text','read_bytes'):self.assertNotIn(forbidden,attrs)
  self.assertIn('TextIOWrapper',attrs);self.assertIn('BytesIO',attrs)
 def test_actual_main_decode_argument_is_pinned_physical_ledger_read(self):
  tree=ast.parse(Path(m.__file__).read_text(encoding='utf8'));fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef)and n.name=='main')
  md_assigns=[n for n in ast.walk(fn)if isinstance(n,ast.Assign)and any(isinstance(t,ast.Name)and t.id=='md'for t in n.targets)]
  self.assertEqual(len(md_assigns),1);call=md_assigns[0].value
  self.assertEqual(ast.unparse(call),"decode_original_md(ledger.read(source / 'lesson.md', SOURCE_SHA['lesson.md']))")
 def test_prior_strict_pure_comparison_functions_ast_identical(self):
  old_tree=ast.parse(Path(m.PREVIOUS_V3).read_text(encoding='utf8'));new_tree=ast.parse(Path(m.__file__).read_text(encoding='utf8'))
  old={n.name:ast.dump(n,include_attributes=False)for n in old_tree.body if isinstance(n,ast.FunctionDef)}
  new={n.name:ast.dump(n,include_attributes=False)for n in new_tree.body if isinstance(n,ast.FunctionDef)}
  self.assertEqual(set(new)-set(old),{'decode_original_md'});self.assertEqual(set(old)-set(new),set())
  for name in sorted(set(old)-{'main'}):self.assertEqual(new[name],old[name],name)
 def test_source_page_mismatch_not_silently_projected_or_ignored_in_main(self):
  tree=ast.parse(Path(m.__file__).read_text(encoding='utf8'));fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef)and n.name=='main')
  wanted="source_page == row['sourcePage']"
  self.assertTrue(any(isinstance(n,ast.Compare)and ast.unparse(n)==wanted for n in ast.walk(fn)))
 def test_no_actual_or_model_namespace_loaded_by_tests(self):
  for n in('pypdf','lxml','PIL','torch','faster_whisper','ctranslate2'):self.assertNotIn(n,sys.modules)
 def test_long_multibyte_crlf_boundary_matches_original_reader(self):
  for raw in(b'a'*8191+b'\r\nb',b'\xef\xbb\xbf'+('汉字'*5000+'\r\n末\r').encode('utf8')):
   self.assertEqual(m.decode_original_md(raw),original_path_read_text_memory(raw))
 def test_305_native_stream_order_and_multiplicity_remain_exact(self):
  current=native_fixture();current['resourceStreams']=[{'path':str(i),'rawSha256':hashlib.sha256(str(i).encode()).hexdigest(),'decodedSha256':H}for i in range(305)]
  original=producer_json_safe(current);self.assertEqual(m.validate_native_representation(current,original,producer_json_safe),original)
  current['resourceStreams'][152],current['resourceStreams'][153]=current['resourceStreams'][153],current['resourceStreams'][152]
  with self.assertRaises(ValueError):m.validate_native_representation(current,original,producer_json_safe)
for name,raw,expected in[
 ('empty',b'',''),('bom_only',b'\xef\xbb\xbf',''),('incremental_bom_prefix1',b'\xef',''),('incremental_bom_prefix2',b'\xef\xbb',''),('plain_ascii',b'abc','abc'),('lf',b'a\nb\n','a\nb\n'),('crlf',b'a\r\nb\r\n','a\nb\n'),('lone_cr',b'a\rb\r','a\nb\n'),('mixed',b'a\rb\r\nc\n','a\nb\nc\n'),('trailing_cr',b'xyz\r','xyz\n'),('leading_crlf',b'\r\nxyz','\nxyz'),('consecutive_cr',b'\r\r\n\r','\n\n\n'),('bom_crlf',b'\xef\xbb\xbfa\r\nb','a\nb'),('double_bom',b'\xef\xbb\xbf\xef\xbb\xbfa','\ufeffa'),('internal_bom','前\ufeff后\r\n'.encode('utf8'),'前\ufeff后\n'),('non_newline_unicode','甲\u0085乙\u2028丙\u2029丁\r\n'.encode('utf8'),'甲\u0085乙\u2028丙\u2029丁\n'),('spaces_tabs',b'  \ta  \r\n\t','  \ta  \n\t'),('embedded_nul',b'a\x00b\r\n','a\x00b\n'),('chinese_crlf','题目\r\n参考答案\r'.encode('utf8'),'题目\n参考答案\n'),('no_final_newline','标题\r\n正文'.encode('utf8'),'标题\n正文')
]:
 def test(self,raw=raw,expected=expected):
  before=hashlib.sha256(raw).hexdigest();self.assertEqual(original_path_read_text_memory(raw),expected);self.assertEqual(m.decode_original_md(raw),expected);self.assertEqual(hashlib.sha256(raw).hexdigest(),before)
 setattr(OriginalMarkdownDecoding,'test_exact_original_Path_read_text_'+name,test)
for name,raw in{'invalid_ff':b'\xff','invalid_c0af':b'\xc0\xaf','truncated_three_byte':b'\xe4\xb8','invalid_bom_prefix_followed_by_ascii':b'\xefx','utf16_not_utf8':b'\xff\xfea\x00'}.items():
 def test(self,raw=raw):
  with self.assertRaises(UnicodeDecodeError):original_path_read_text_memory(raw)
  with self.assertRaises(UnicodeDecodeError):m.decode_original_md(raw)
 setattr(OriginalMarkdownDecoding,'test_strict_utf8_rejects_'+name,test)
for name,value in{'none':None,'text':'a\r\n','bytearray':bytearray(b'a'),'list':[1],'bool':True,'integer':42}.items():
 def test(self,value=value):
  with self.assertRaises(ValueError):m.decode_original_md(value)
 setattr(OriginalMarkdownDecoding,'test_verified_bytes_only_'+name,test)
for field,value in{'title':'changed title','mdBodySha256':'b'*64,'role':'题目','pageCount':2}.items():
 def test(self,field=field,value=value):
  raw=synthetic_md('\r\n').encode('utf8');a=pure_original_source_page(m.decode_original_md(raw),1,Path('synthetic-only'),{});b=copy.deepcopy(a);b[field]=value
  self.assertNotEqual(a,b);self.assertNotEqual(m.json_bytes(a),m.json_bytes(b))
 setattr(OriginalMarkdownDecoding,'test_actual_source_page_field_drift_not_accepted_'+field,test)
if __name__=='__main__':unittest.main()
