"""Private one-page after-proof; never edits the supplied PPT/PDF."""
import argparse,json,hashlib,subprocess
from pathlib import Path
import integrate_physics_pptx_media as opc
import check_history_layout_native_geometry as check

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--pptx',required=True);ap.add_argument('--pdf',required=True)
 ap.add_argument('--pptx-page',type=int,default=4);ap.add_argument('--pdf-page',type=int,default=4);args=ap.parse_args()
 root=Path('tmp/physics_history_layout_recheck_20261019').resolve();work=root/'after_b19';work.mkdir(parents=True,exist_ok=True)
 original=json.loads((root/'inventory.json').read_text(encoding='utf8'));row=next(r for r in original['pages'] if r['course']=='大学物理B' and r['lessonNo']==19).copy()
 package,_=opc.read_package(args.pptx);row.update(pptxPath=str(Path(args.pptx).resolve()),pdfPath=str(Path(args.pdf).resolve()),
   pptxSha256=check.sha(args.pptx),pdfSha256=check.sha(args.pdf),slidePart=opc.slides_in_order(package)[args.pptx_page-1],page=args.pdf_page)
 check.save(work/'inventory.json',{'publicRoot':original['publicRoot'],'pages':[row]});check.W=work;check.extract()
 subprocess.run(['C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe',
   'tools/measure_history_native_text_recheck.mjs',str(work)],check=True)
 check.finish();after=json.loads((work/'geometry_audit.json').read_text(encoding='utf8'))
 before=json.loads((root/'geometry_inputs.json').read_text(encoding='utf8'));old=next(r for r in before['records'] if r['course']=='大学物理B' and r['lessonNo']==19)
 new=json.loads((work/'geometry_inputs.json').read_text(encoding='utf8'))['records'][0]
 oldtexts={s['name']:s for s in old['nativeTextShapes']};newtexts={s['name']:s for s in new['nativeTextShapes']}
 if oldtexts.keys()!=newtexts.keys():raise AssertionError('Text shape set changed')
 edits=[]
 for name,a in oldtexts.items():
  b=newtexts[name]
  if check.norm(a['text'])!=check.norm(b['text']):raise AssertionError('Non-whitespace text changed '+name)
  if a['bbox']!=b['bbox']:raise AssertionError('Text frame geometry changed '+name)
  if a['text']!=b['text']:edits.append({'shape':name,'before':a['text'],'after':b['text']})
 if len(edits)!=1 or edits[0]['shape']!='history-text-16':raise AssertionError('Expected one bridge-only line break change')
 if after['status']!='passed':raise AssertionError('After geometry still has findings')
 result={'status':'passed','beforeAuditPath':str(root/'geometry_audit.json'),'beforeAuditSha256':check.sha(root/'geometry_audit.json'),
    'afterAuditPath':str(work/'geometry_audit.json'),'afterAuditSha256':check.sha(work/'geometry_audit.json'),
    'characterContentUnchanged':True,'allTextFramesUnchanged':True,'lineBreakOnlyEdits':edits,
    'pptxPath':row['pptxPath'],'pptxSha256':row['pptxSha256'],'pdfPath':row['pdfPath'],'pdfSha256':row['pdfSha256'],
    'findingsAfter':0,'publicFilesWritten':0}
 check.save(root/'geometry_after_b19_proof.json',result)
 before_audit=json.loads((root/'geometry_audit.json').read_text(encoding='utf8'))
 final_records=[after['records'][0] if r['course']=='大学物理B' and r['lessonNo']==19 else r for r in before_audit['records']]
 if any(r['findings'] for r in final_records):raise AssertionError('Unresolved collection geometry findings')
 final_report={'schema':1,'status':'passed','publicFilesWritten':0,
   'validatedState':'33 unchanged public history pages plus the private repaired B19 page, bound by artifact hashes. Publication is handled separately by root.',
   'scope':{'historyPages':len(final_records),'portraits':sum(len(r['portraitLabels']) for r in final_records),'nativeTextShapes':sum(len(r['textShapes']) for r in final_records)},
   'beforeAuditPath':str(root/'geometry_audit.json'),'beforeAuditSha256':check.sha(root/'geometry_audit.json'),
   'afterProofPath':str(root/'geometry_after_b19_proof.json'),'afterProofSha256':check.sha(root/'geometry_after_b19_proof.json'),
   'findings':[],'approvedLineBreakRepairs':1,'minBodyToFooterRuleGapPx':min(r['bodyToFooterRuleGapPx'] for r in final_records),'records':final_records,
   'claimBoundary':'Installed-font advance/height metrics and actual PDF glyph/image geometry, not native PowerPoint execution. Before evidence is preserved unchanged.'}
 check.save(root/'geometry_final_audit.json',final_report)
 print(json.dumps({'status':'passed','findingsAfter':0,'lineBreakOnlyEdits':len(edits)}))

if __name__=='__main__':main()
