"""Pure synthetic-only tests: never main(--probe), production files or models."""
import contextlib,copy,importlib.util,io,json,sys,unittest
from pathlib import Path
sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location('four_tight_pure',Path(__file__).with_name('probe_physics_four_tight_edges.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def fixture():
 return{'schemaVersion':1,'kind':'four_additive_tight_edge_readonly_probe_scope_not_repair_approval','courseId':'dawua','lessons':[{'lessonNo':n,'newTargetPages':c[0][:],'unchangedOldScopeTargets':c[1][:],'currentPdfSha256':c[2]}for n,c in m.CONFIG.items()],'fixedInterface':{'relative':'audits/AB_STATIC_SUPPLEMENT_CLOSURE_AND_FOUR_TIGHT_EDGE_INTERFACE_INVENTORY_20261025_001.json','sha256':m.INTERFACE_SHA},'remainingOriginalBackup':{'relative':'remaining_originals_36/BACKUP_RECEIPT.json','sha256':m.BACKUP_SHA},'old94Scope':{'relative':'CONFIRMED_ANSWER_CLIPPING_SCOPE.json','sha256':m.OLD_SCOPE_SHA},'outputRelative':'amendments/A11_A12_A15_tight_edges_20261025/probes/current-baselines-001','outputFreshRequired':True,**{k:False for k in('oldScopeOrCandidateExpanded','pdfOrPptAuthorAllowed','actualCandidateCreated','repairApproval','productionApproval','sourceCommitAllowed')}}
def g(start,end,text='',parent=0,depth=2):return{'start':start,'end':end,'nativeGlyphText':text,'parentStart':parent,'depth':depth,'operationsSha256':'a'*64}
def groups():return[g(1,9,'题目条件'),g(10,19,'图中量'),g(20,29,'图内下方说明'),g(30,39,'参考答案')]
def picture(index=7):
 frame=[120,120,480,330];return{'pictureIndex':index,'frameEMU':[int(x*9525)for x in frame],'frame1280px':frame,'crop':[],'ancestorGroupTransforms':[],'localTransform':{'attributes':{}},'variants':[{'assetClass':'outlined_standalone_svg','sha256':m.sha(b'complete'),'viewBox':'0 0 1600 1100','extractedPath':'SYNTHETIC_ONLY'}]}
class Tests(unittest.TestCase):
 def test_valid_scope(self):self.assertEqual(m.validate_scope(fixture()),fixture())
 def test_exact_four(self):self.assertEqual(sum(len(x[0])for x in m.CONFIG.values()),4)
 def test_boundary_not_geometry(self):
  q,a,s=m.select_native_boundary_span(groups());self.assertEqual((q['start'],a['end']), (1,39));self.assertEqual([(x['start'],x['end'])for x in s],[(10,19),(20,29)])
 def test_many_envelopes_union_not_bbox(self):
  r=m.zero_padding_union([{'boundsPt':[1,2,3,4]},{'boundsPt':[8,9,10,11]}],[20,21,22,23]);self.assertEqual(len(r['rectanglesPt']),3);self.assertEqual(r['paddingPixels'],0);self.assertFalse(r['pixelProofPerformed'])
 def test_original_picture_not_assumed_index1(self):
  p,v,b,frame=m.select_source_bound_picture([{'pictureIndex':0,'variants':[{'assetClass':'raster'}]},picture()],b'raw',lambda _:b'complete',lambda raw,outlined:{'fullNormalizedTreeExact':True});self.assertEqual(p['pictureIndex'],7);self.assertEqual(frame,[90.,202.5,450.,450.])
 def test_strict_basic_balanced(self):m.audit_block([([],b'q'),([0,0,1,1],b're'),([],b'W'),([],b'n'),([],b'BT'),(['/F',12],b'Tf'),(['x'],b'Tj'),([],b'ET'),([],b'Q')])
 def test_default_describe_no_execution(self):
  out=io.StringIO()
  with contextlib.redirect_stdout(out):m.main([])
  v=json.loads(out.getvalue());self.assertFalse(v['actualProbeExecuted']);self.assertFalse(v['pdfAuthorAllowed'])
 def test_conflicting_cli_rejected_without_payload(self):
  with self.assertRaises(ValueError):m.main(['--probe','--describe'])
 def test_no_model_or_pdf_runtime_loaded(self):
  for name in('pypdf','lxml','PIL','numpy','torch','faster_whisper','ctranslate2'):self.assertNotIn(name,sys.modules)

def scope_mutation(name,mutate):
 def run(self):
  f=fixture();mutate(f)
  with self.assertRaises(ValueError):m.validate_scope(f)
 setattr(Tests,'test_scope_'+name,run)
for name,mutate in{
 'wrong_course':lambda x:x.update(courseId='dawub'),'unknown_key':lambda x:x.update(extra=True),'missing_key':lambda x:x.pop('repairApproval'),'order':lambda x:x['lessons'].reverse(),'wrong_pdf':lambda x:x['lessons'][0].update(currentPdfSha256='0'*64),'extra_target':lambda x:x['lessons'][0]['newTargetPages'].append(28),'missing_target':lambda x:x['lessons'][2]['newTargetPages'].pop(),'old_scope_changed':lambda x:x['lessons'][0]['unchangedOldScopeTargets'].pop(),'interface_sha':lambda x:x['fixedInterface'].update(sha256='0'*64),'interface_path':lambda x:x['fixedInterface'].update(relative='../elsewhere'),'backup_sha':lambda x:x['remainingOriginalBackup'].update(sha256='0'*64),'output_escape':lambda x:x.update(outputRelative='../outside'),'not_fresh':lambda x:x.update(outputFreshRequired=False)}.items():scope_mutation(name,mutate)
for flag in('oldScopeOrCandidateExpanded','pdfOrPptAuthorAllowed','actualCandidateCreated','repairApproval','productionApproval','sourceCommitAllowed'):scope_mutation(flag,lambda x,flag=flag:x.update({flag:True}))
def boundary_bad(name,mutate):
 def run(self):
  f=groups();mutate(f)
  with self.assertRaises(ValueError):m.select_native_boundary_span(f)
 setattr(Tests,'test_boundary_'+name,run)
for name,mut in{'missing_question':lambda x:x[0].update(nativeGlyphText='条件'),'missing_answer':lambda x:x[-1].update(nativeGlyphText='答案'),'duplicate_question':lambda x:x.append(g(40,49,'题目')),'gap':lambda x:x[2].update(start=21),'partial_start':lambda x:x[1].update(start=11),'partial_end':lambda x:x[2].update(end=28),'foreign_parent':lambda x:x[2].update(parentStart=99),'wrong_depth':lambda x:x[2].update(depth=3),'empty':lambda x:x.__delitem__(slice(1,3)),'reversed':lambda x:x[-1].update(start=0)}.items():boundary_bad(name,mut)
for op in(b'Do',b'INLINE IMAGE',b'BI',b'ID',b'EI',b'sh',b'BAD',b'DP',b'MP'):
 def run(self,op=op):
  with self.assertRaises(ValueError):m.audit_block([([],b'q'),([],op),([],b'Q')])
 setattr(Tests,'test_unsupported_'+op.decode().replace(' ','_'),run)
for name,block in{'pendingpath':[([],b'q'),([0,0],b'm'),([],b'Q')],'pendingclip':[([],b'q'),([0,0,1,1],b're'),([],b'W'),([],b'Q')],'opentext':[([],b'q'),([],b'BT'),([],b'Q')],'underflowtext':[([],b'q'),([],b'ET'),([],b'Q')],'textoutside':[([],b'q'),(['x'],b'Tj'),([],b'Q')],'qimbalance':[([],b'q'),([],b'q'),([],b'Q')],'earlyqclose':[([],b'q'),([],b'Q'),([],b'q'),([],b'Q')]}.items():
 def run(self,block=block):
  with self.assertRaises(ValueError):m.audit_block(block)
 setattr(Tests,'test_block_'+name,run)
def picture_bad(name,mutate):
 def run(self):
  p=picture();mutate(p)
  with self.assertRaises(ValueError):m.complete_frame(p,p['variants'][0])
 setattr(Tests,'test_picture_'+name,run)
for name,mut in{'crop':lambda p:p.update(crop=[{'l':'1'}]),'group':lambda p:p.update(ancestorGroupTransforms=[{}]),'rotation':lambda p:p['localTransform']['attributes'].update(rot='10'),'viewbox':lambda p:p['variants'][0].update(viewBox='0 0 1600 1000'),'frame_cross':lambda p:p.update(frame1280px=[1200,120,480,330]),'frame_zero':lambda p:p.update(frame1280px=[120,120,0,0]),'aspect':lambda p:p.update(frame1280px=[120,120,400,330]),'emu_mismatch':lambda p:p['frameEMU'].__setitem__(0,1),'nan':lambda p:p['frame1280px'].__setitem__(0,float('nan'))}.items():picture_bad(name,mut)
def source_reject(name,pics,reader,binder):
 def run(self):
  with self.assertRaises(ValueError):m.select_source_bound_picture(pics,b'raw',reader,binder)
 setattr(Tests,'test_binding_'+name,run)
source_reject('raster_only',[{'variants':[{'assetClass':'raster'}]}],lambda _:b'complete',lambda a,b:{})
source_reject('ambiguous',[picture(),picture(8)],lambda _:b'complete',lambda a,b:{})
source_reject('variant_changed',[picture()],lambda _:b'changed',lambda a,b:{})
source_reject('complete_geometry_changed',[picture()],lambda _:b'complete',lambda a,b:(_ for _ in()).throw(ValueError('tree differs')))
for i,rect in enumerate([[0,0,0,1],[-1,0,1,1],[0,0,961,540],[0,0,1,float('nan')]]):
 def run(self,rect=rect):
  with self.assertRaises(ValueError):m.zero_padding_union([{'boundsPt':rect}],[1,2,3,4])
 setattr(Tests,'test_union_invalid_'+str(i),run)
for i,relative in enumerate(['../x.json','assets/../x.svg','/absolute.json','assets//x.svg','assets\\..\\x.svg','http://bad','x:ads.json','x%20.svg','x\n.svg']):
 def run(self,relative=relative):
  with self.assertRaises(ValueError):m.relative_safe(relative)
 setattr(Tests,'test_relative_'+str(i),run)
if __name__=='__main__':unittest.main()
