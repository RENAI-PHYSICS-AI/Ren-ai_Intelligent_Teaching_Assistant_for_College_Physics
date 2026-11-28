"""Validate the final layered repair, then transactionally replace exact files.

Default is a private-only preparation/preflight. --publish is explicit and
requires the final crop repair and root visual signoff; never closes apps.
"""
import argparse,hashlib,json,shutil,zipfile
from collections import Counter
from pathlib import Path
from pypdf import PdfReader
from publish_physics_history_portraits import publish,windows_delete_probe,safe_target,sha
from qa_vector_notation_integrity import video_facts
from patch_vector_pdf_fragments import annotation_proof
W=Path('tmp/physics_vector_notation_20261021').resolve()
CORE=('lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf')
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def save(p,x):Path(p).parent.mkdir(parents=True,exist_ok=True);Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def must(b,msg):
 if not b:raise ValueError(msg)
def mp4s(p):
 with zipfile.ZipFile(p)as z:return Counter(hashlib.sha256(z.read(n)).hexdigest()for n in z.namelist()if n.lower().endswith('.mp4'))
def main(do_publish):
 iv=load(W/'inventory.json');public=Path(iv['publicRoot']);plan=load(W/'shape_plan.json');svg=load(W/'svg_label_repair_proof.json')
 nativeqa=load(W/'notation_integrity_qa.json');must(nativeqa['passed'],'Native integrity QA did not pass')
 must(load(W/'visual_review_c1.json')['passed'],'C1 visual review absent')
 must(load(W/'visual_review_a.json')['status']=='passed','A visual review absent')
 must(load(W/'visual_review_c2_b.json')['inScopeNotationStatus']=='passed','C2/B visual review absent')
 must(load(W/'svg_label_visual_qa.json')['status']=='passed','Diagram label visual review absent')
 must(load(W/'root_final_visual_signoff.json')['passed'],'Root final visual signoff absent')
 must(svg['status']=='prepared','SVG candidates not ready')
 crop=load(W/'crop_repair_proof.json');must(crop['status']=='prepared'and crop['visualInspection']['status']=='passed'and crop['annotationsAndAllMediaUnchanged'],'Crop repair not passed')
 cropdir='大学物理A和B/大学物理B/10_光的衍射与单缝';croppdf=W/'crop_candidates'/cropdir/'lesson.pdf'
 must(sha(croppdf)==crop['candidatePdfSha256'],'Crop PDF SHA stale')
 must(sha(crop['sourcePdf'])==crop['sourcePdfSha256']and sha(crop['sourcePptx'])==crop['sourcePptxSha256'],'Crop input SHA stale')
 native_dirs={p['directory']for p in plan['pages']};svg_dirs={r['directory']for r in svg['lessons']};dirs=native_dirs|svg_dirs
 must(len(dirs)==26,'Final affected lesson set changed')
 lessonmap={l['directory']:l for l in iv['lessons']}
 evidence_names=['inventory.json','shape_plan.json','audit_c1_a.json','audit_c2_b.json','svg_audit_c2_b.json','notation_integrity_qa.json','visual_review_c1.json','visual_review_a.json','visual_review_c2_b.json','svg_label_repair_proof.json','svg_label_visual_qa.json','root_final_visual_signoff.json','crop_repair_proof.json','teacher_pdf_receipt.json','source_sync_receipt.json']
 evidence={W/n:sha(W/n)for n in evidence_names}
 validated={}
 for course in ('大学物理1','大学物理2','大学物理A','大学物理B'):
  f=W/f'pptx_validation_{course}.json';r=load(f);must(r['passed'],'PPT finalizer report pending');evidence[f]=sha(f)
  for l in r['lessons']:validated[l['directory']]=l
 svf=W/'pptx_validation_svg_all.json';svr=load(svf);must(svr['passed'],'SVG PPT finalizer pending');evidence[svf]=sha(svf)
 for l in svr['lessons']:validated[l['directory']]=l
 must(set(validated)==dirs,'Finalizer lesson set differs')
 selected={};finalcore={};entries=[];skips=0
 for l in iv['lessons']:
  d=l['directory'];selected[d]={}
  for n,oldsha in l['coreSha256'].items():
   must(sha(W/'baseline'/d/n)==oldsha,'Baseline snapshot changed')
   must(sha(public/d/n)==oldsha,'Concurrent public core edit: '+d+'/'+n)
   candidates=[W/'baseline'/d/n]
   if d in native_dirs and(W/'candidates'/d/n).exists():candidates.insert(0,W/'candidates'/d/n)
   if d in svg_dirs:candidates.insert(0,W/'svg_candidates'/d/n)
   if n=='lesson.pptx'and d in dirs:candidates.insert(0,W/('validated-svg'if d in svg_dirs else'validated')/d/n)
   if d==cropdir and n=='lesson.pdf':candidates.insert(0,croppdf)
   source=candidates[0];newsha=sha(source);relative=d+'/'+n
   selected[d][n]=source;finalcore[relative]=newsha
   if d in dirs:
    if n=='lesson.pptx':must(newsha==validated[d]['sha256'],'Final PPT mismatch')
    if newsha!=oldsha:entries.append({'relative':relative,'source':source,'beforeSha256':oldsha,'afterSha256':newsha,'backup':W/'baseline'/d/n})
    else:skips+=1
  must(len(PdfReader(selected[d]['lesson.pdf']).pages)==l['slides'],'PDF slide count changed')
 # Reopen each final PPT and PDF independently, with the final layer selected.
 media=[]
 for d,l in lessonmap.items():
  oldppt=W/'baseline'/d/'lesson.pptx';newppt=selected[d]['lesson.pptx']
  must(mp4s(oldppt)==mp4s(newppt),'PPT video bytes changed: '+d)
  old=PdfReader(W/'baseline'/d/'lesson.pdf');new=PdfReader(selected[d]['lesson.pdf'])
  must(video_facts(old)==video_facts(new),'PDF embedded video changed: '+d)
  must(annotation_proof(old)==annotation_proof(new),'PDF annotations changed: '+d)
  media.extend({'directory':d,**r}for r in video_facts(new))
 must(len(media)==74,'Not all 74 video occurrences remain')
 # Independently verify every SVG-layer byte change and the three carried cores.
 for l in svg['lessons']:
  d=l['directory'];old=Path(l['sourceCore']['lesson.pptx']['path']);new=selected[d]['lesson.pptx']
  with zipfile.ZipFile(old)as a,zipfile.ZipFile(new)as b:
   must(a.namelist()==b.namelist(),'SVG ZIP parts changed')
   changes=[n for n in a.namelist()if a.read(n)!=b.read(n)]
   must(set(changes)==set(l['changedPptxParts']),'SVG changed parts exceed approval')
   must(all(n.startswith('ppt/media/')and n.endswith(('.svg','.png'))for n in changes),'SVG repair modified slide or note XML')
  for n in ('lesson.md','逐字稿.md','逐字稿.pdf'):must(sha(selected[d][n])==l['sourceCore'][n]['sha256'],'SVG layer changed source or narration')
 # Preserve old loose assets before replacing seven exact paths.
 for r in svg['records']:
  relative=r['directory']+'/'+r['asset'];old=public/relative;backup=W/'baseline'/relative;source=W/'svg_candidates'/relative
  must(sha(old)==r['sourceAssetSha256'],'Concurrent SVG source edit')
  if not backup.exists():backup.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(old,backup)
  must(sha(backup)==r['sourceAssetSha256'],'SVG backup SHA mismatch')
  must(sha(source)==sha(r['modifiedSourceSvg']),'Loose SVG differs from reviewed label repair')
  entries.append({'relative':relative,'source':source,'beforeSha256':r['sourceAssetSha256'],'afterSha256':sha(source),'backup':backup})
 # Update current index/hash metadata without discarding earlier revisions.
 meta=W/'publication_metadata';meta.mkdir(exist_ok=True)
 manifest=load(W/'baseline/完整课件清单.json')
 revision={'date':'2026-10-21','inspectedLessons':72,'inspectedSlides':2201,'updatedLessons':26,'modifiedSlidePages':98,'nativeTextShapes':135,'diagramLabels':10,'teacherPdfUpdates':9,'videoOccurrencesPreserved':74,'minutesPerLesson':90,'nativePlaybackRetested':False,'integrityQA':str(W/'final_publication_qa.json')}
 manifest['vectorNotationRevision20261021']=revision
 for row in manifest['lessons']:
  d=row['directory'];row['sha256']={n:finalcore[d+'/'+n]for n in CORE}
  if d in dirs:
   row['vectorNotationChecked20261021']=True;row['pptxFinalizerReceipt']=validated[d]['finalizerReceipt']
 save(meta/'完整课件清单.json',manifest)
 index=(W/'baseline/全部课件索引.md').read_text(encoding='utf8')
 addition='2026-10-21：已复查四门课72次课、2201页，修复矢量箭头、点积/叉乘与上下标混排，并同步图内标签、教师题目与PPT备注。26套课件、98页涉及更新。原题答顺序、每课90分钟及74次内嵌视频接入保留。另修复一页PDF示意图底部裁切。\n\n'
 at=index.index('## 大学物理1');(meta/'全部课件索引.md').write_text(index[:at]+addition+index[at:],encoding='utf8')
 report=(W/'baseline/完整课件检查报告.md').read_text(encoding='utf8')
 report+='\n\n## 2026-10-21 矢量与混排记号复查\n\n复查四门课全部72课、2201页可见数学内容，以及引用SVG标签。按物理含义区分一般矢量式、一维标量、分量和大小，不机械地给所有字母加箭头。\n\n26套课件的98页更新：135处原生文字区域重新排版数学片段，7幅图内10处标签规范；问题页和含题目的答案页同步。9份教师稿PDF重新编排，讲述、操作提示和每课90分钟保持。另恢复大学物理B第10课第25页原始SVG完整图像，补回被原PDF裁去的轴标与图内注语。\n\n受影响的26套PPT通过包结构、几何、字体、导入和全页渲染检查，共813页；所有更改文字区域和7幅图已可视复核。全部72套的74次PPT/PDF内嵌视频及PDF注释逐项核对，视频字节与本轮基准一致。未新增PowerPoint或Adobe原生播放实测。原文件保存在私有事务备份中，可恢复。\n'
 (meta/'完整课件检查报告.md').write_text(report,encoding='utf8')
 for r in iv['metadata']:
  n=r['relative'];must(sha(public/n)==r['sha256'],'Concurrent metadata edit')
  entries.append({'relative':n,'source':meta/n,'beforeSha256':r['sha256'],'afterSha256':sha(meta/n),'backup':W/'baseline'/n})
 # Every publication target and evidence path is explicit, SHA-bound and private-backed.
 for e in entries:
  must(safe_target(public,e['relative'])==public/e['relative'],'Unsafe publication target')
  must(sha(e['backup'])==e['beforeSha256'],'Missing recoverable baseline backup')
 locks=[x for e in entries if(x:=windows_delete_probe(public/e['relative']))]
 summary={'passed':True,'inspectedLessons':72,'inspectedPages':2201,'updatedLessons':26,'updatedPages':98,'renderedFinalPptSlides':sum(lessonmap[d]['slides']for d in dirs),'embeddedMediaOccurrences':len(media),'coreFilesChecked':360,'changedFiles':len(entries),'lockedFiles':locks,'allFinalMediaPreserved':True,'finalSources':{d:{n:{'path':str(p),'sha256':sha(p)}for n,p in files.items()}for d,files in selected.items()if d in dirs},'files':[dict(e,source=str(e['source']),backup=str(e['backup']))for e in entries]}
 save(W/'final_publication_qa.json',summary);evidence[W/'final_publication_qa.json']=sha(W/'final_publication_qa.json')
 for e in entries:evidence[e['source']]=e['afterSha256']
 for p,h in evidence.items():must(sha(p)==h,'Evidence changed during preparation')
 context={'work':W,'public':public,'entries':entries,'changes':entries,'skips':skips,'locked':locks,'baselineCore':{l['directory']+'/'+n:h for l in iv['lessons']for n,h in l['coreSha256'].items()},'expectedFinalCore':finalcore,'evidencePaths':evidence,'checkedBaselineFiles':370}
 if do_publish:return publish(context)
 print(json.dumps({'status':'ready'if not locks else'locked','changedFiles':len(entries),'skippedIdenticalFiles':skips,'lockedFiles':locks,'updatedLessons':len(dirs)},ensure_ascii=False))
 return 0 if not locks else 3
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--publish',action='store_true');args=parser.parse_args();raise SystemExit(main(args.publish))
