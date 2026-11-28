"""One fixed, read-only A15 resource mismatch diagnosis. Not qualification.

No author/render/subprocess/network/model; only a fresh private diagnostic JSON.
Original qualifier/probe/source bytes are never modified or normalized in place.
"""
import collections, importlib.util, json, sys
from pathlib import Path
sys.dont_write_bytecode = True
REPO=Path('D:/OneDrive/文档/我的文件/git/TJRAC/仁爱大学物理智能助教')
TOOL=REPO/'tools/qualify_physics_a15_nested_tight_edges_v2.py'
TOOL_SHA='2d50eff8a92f449df93d1862ed31ac55ac321866e71ed8134dbe4f0f77e45e57'
OUT=REPO/'tmp/physics_courseware_layout_revision_20261024/amendments/A11_A12_A15_tight_edges_20261025/audits/a15_native_resource_difference_pipeline_20261025_001/DIAGNOSIS.json'
def need(v,s):
 if not v: raise ValueError(s)
def digest(b):
 import hashlib
 return hashlib.sha256(b).hexdigest()
def first_diff(a,b,where='$'):
 if a==b:return None
 if isinstance(a,dict) and isinstance(b,dict):
  if set(a)!=set(b):return {'path':where,'kind':'dictionary_keys','currentKeys':list(map(str,a)),'originalKeys':list(map(str,b))}
  for k in sorted(a,key=str):
   d=first_diff(a[k],b[k],where+'/'+str(k))
   if d:return d
 if isinstance(a,(list,tuple)) and isinstance(b,(list,tuple)):
  if len(a)!=len(b):return {'path':where,'kind':'length','currentLength':len(a),'originalLength':len(b)}
  for i,(x,y) in enumerate(zip(a,b)):
   d=first_diff(x,y,where+'/'+str(i))
   if d:return d
 return {'path':where,'kind':'value_or_type','currentType':type(a).__name__,'originalType':type(b).__name__,'currentRepr':repr(a)[:1200],'originalRepr':repr(b)[:1200]}
def main():
 need(not OUT.exists() and OUT.resolve()==OUT.parents[4].resolve()/OUT.relative_to(OUT.parents[4]),'fresh physical private output only')
 need(digest(TOOL.read_bytes())==TOOL_SHA,'frozen qualifier changed')
 spec=importlib.util.spec_from_file_location('a15_frozen_readonly_definitions',TOOL);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 base=m.load_base();ledger=base.ProtectedLedger();ledger.read(TOOL,TOOL_SHA);ledger.read(Path(__file__))
 old=json.loads(ledger.read(m.OLD/'structural_qualification_report.json',m.REPORT_SHA));lesson=next(x for x in old['lessons']if x['courseId']=='dawua' and x['lessonNo']==15)
 source=Path(lesson['currentCanonicalSourceHashes']['lesson.pdf']['path']).parent
 for name,h in m.SOURCE_SHA.items():ledger.read(source/name,h)
 original_ref=lesson['nativeResourcesMedia'];original_bytes=ledger.read(Path(original_ref['path']),original_ref['sha256']);original=json.loads(original_bytes)
 whole_ref=lesson['wholeCurrentPageLedger'];whole=json.loads(ledger.read(Path(whole_ref['path']),whole_ref['sha256']))
 for f,h in base.PURE_PINS:ledger.read(f,h)
 q=base.load_exact(base.QFILE,base.QSHA,'a15_resource_readonly_proof_helpers');p,v=q.p,q.v
 from pypdf import PdfReader
 from pypdf.generic import DictionaryObject
 reader=PdfReader(source/'lesson.pdf');need(not reader.is_encrypted and len(reader.pages)==33,'fixed original 33 pages required')
 annotations=p.proof.annotation_proof(reader);current_whole=[]
 for no,page in enumerate(reader.pages,1):
  cs,fonts,glyphs,text=p.proof.page_model(page,reader);current_whole.append({'page':no,'contents':p.proof.page_streams(page),'allOperationsSha256':q.op_sha(cs.operations),'boxes':v.page_boxes(page),'resourcesSemanticSha256':p.proof.fingerprint(page.get('/Resources',DictionaryObject())),'resourceNamesLedger':v.original_resource_ledger(page),'nativeGlyphRecordsSha256':m.sha(p.json_bytes(glyphs)),'nativeGlyphText':text,'glyphCount':len(glyphs),'annotations':annotations[no-1]})
 current={'allAnnotations':annotations,'catalogNamesSha256':p.proof.fingerprint(reader.trailer['/Root'].get('/Names',DictionaryObject())),'catalogNamesSemantic':p.proof.semantic(reader.trailer['/Root'].get('/Names',DictionaryObject())),'embeddedMp4':v.previous.embedded_mp4_ledger(reader),'physicalFonts':v.previous.source_font_ledger(reader),'resourceStreams':p.proof.resource_streams(reader)}
 safe=p.json_safe(current);keys=list(current);need(set(keys)==set(original),'unexpected native top field set')
 fields={k:{'currentType':type(current[k]).__name__,'originalType':type(original[k]).__name__,'pythonEqual':current[k]==original[k],'safeJsonEqual':p.json_safe(current[k])==original[k],'currentJsonSha256':digest(p.json_bytes(current[k])),'originalJsonSha256':digest(p.json_bytes(original[k])),'firstRawDiff':first_diff(current[k],original[k]),'firstSafeJsonDiff':first_diff(p.json_safe(current[k]),original[k])}for k in keys}
 counter=lambda rows:collections.Counter(p.json_bytes(row)for row in rows)
 a,b=counter(current['resourceStreams']),counter(original['resourceStreams']);resource={'currentCount':len(current['resourceStreams']),'originalCount':len(original['resourceStreams']),'rawOrderEqual':current['resourceStreams']==original['resourceStreams'],'exactFullRecordCounterEqual':a==b,'onlyCurrentRecords':[{'record':json.loads(k),'count':n}for k,n in (a-b).items()],'onlyOriginalRecords':[{'record':json.loads(k),'count':n}for k,n in (b-a).items()]}
 repeated=p.proof.resource_streams(reader);resource['repeatedSameReaderRawOrderEqual']=repeated==current['resourceStreams'];resource['repeatedSameReaderFullCounterEqual']=counter(repeated)==a
 result={'schemaVersion':1,'kind':'fixed_A15_readonly_native_resource_difference_diagnostic_not_qualification','qualifier':{'path':str(TOOL),'sha256':TOOL_SHA},'oldReport':{'path':str(m.OLD/'structural_qualification_report.json'),'sha256':m.REPORT_SHA},'originalNative':original_ref,'currentSourceHashes':lesson['currentCanonicalSourceHashes'],'all33RawBaselineEqual':current_whole==whole,'all33FirstDiff':first_diff(current_whole,whole),'rawPythonEqual':current==original,'safeJsonEqual':safe==original,'originalNativeRawFileSha256':digest(original_bytes),'currentNativeJsonSha256':digest(p.json_bytes(current)),'originalNativeJsonSha256':digest(p.json_bytes(original)),'topFields':fields,'resourceStreamsComparison':resource,'protectedInputs':ledger.finish(),'actualQualificationExecuted':False,'pdfFilesWritten':0,'sourceWrites':0,'normalizationOrAcceptanceDecisionMade':False,'visualReviewPerformed':False,'repairApproval':False,'limitations':['Only exact existing values/types/order are compared. Counter equality, if observed, is diagnostic and does not by itself approve any change to a resource-preservation gate.','No qualifier, author, renderer, donor, candidate, source, plan, voice, hold or production approval is written.']}
 OUT.parent.mkdir(parents=True,exist_ok=False)
 with OUT.open('xb')as f:f.write(p.json_bytes(result))
 print(json.dumps({'path':str(OUT),'sha256':digest(OUT.read_bytes()),'all33Equal':result['all33RawBaselineEqual'],'rawEqual':result['rawPythonEqual'],'safeJsonEqual':result['safeJsonEqual'],'unequalFields':[k for k,x in fields.items()if not x['pythonEqual']],'firstRawDiff':first_diff(current,original),'resourceStreams':resource},ensure_ascii=True))
if __name__=='__main__':main()
