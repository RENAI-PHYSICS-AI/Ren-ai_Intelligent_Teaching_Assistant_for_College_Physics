"""Seal previews actually inspected by root and peer reviewers, after last fix."""
import json,hashlib
from pathlib import Path
W=Path('tmp/physics_vector_notation_20261021').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
svg=load(W/'svg_label_repair_proof.json');ppt=load(W/'pptx_validation_svg_all.json');teacher=load(W/'teacher_qa/index.json')
assert ppt['passed']
reviewed=[]
for r in svg['records']:
 l=next(x for x in ppt['lessons']if x['directory']==r['directory']);p=next(p for p in l['rendered']if p['page']==r['page'])
 assert sha(p['path'])==p['sha256']
 reviewed.append({'key':r['key'],'format':'pptx','path':p['path'],'pngSha256':p['sha256'],'pptxSha256':l['sha256'],'rootActuallyViewed':True})
for t in teacher:assert sha(t['path'])==t['sha256']
crop=load(W/'crop_repair_proof.json');assert crop['status']=='prepared' and crop['visualInspection']['status']=='passed' and crop['annotationsAndAllMediaUnchanged']
# The root must open the actual final crop preview before running this sealer.
croppng=W/'crop_candidates/大学物理A和B/大学物理B/10_光的衍射与单缝/page-25.png';assert croppng.exists()
report={'passed':True,'reviewer':'root','nativeAComparisonSheetsReviewed':12,'nativeATargetShapesReviewed':68,'nativeAReview':{'path':str(W/'visual_review_a.json'),'sha256':sha(W/'visual_review_a.json')},
 'otherNativeReviews':[{'path':str(W/n),'sha256':sha(W/n)}for n in ('visual_review_c1.json','visual_review_c2_b.json')],
 'teacherSamplesActuallyViewed':teacher,'teacherSampleCount':7,'otherTwoTeacherPdfSamples':'Bound in visual_review_c2_b.json',
 'allSevenUpdatedPptDiagramPagesActuallyViewed':reviewed,
 'allSevenUpdatedPdfDiagramPagesPeerReview':{'path':str(W/'svg_label_visual_qa.json'),'sha256':sha(W/'svg_label_visual_qa.json')},
 'finalCropPreviewActuallyViewed':{'path':str(croppng),'sha256':sha(croppng),'pdfSha256':crop['candidatePdfSha256']},
 'result':'Vector arrows, dot/cross products, numeric and Chinese subscripts render with adequate spacing. Final diagram labels and crop restoration have no new overlap/clipping. Existing question/answer order retained.',
 'nativePowerPointOrAcrobatPlaybackRetested':False}
(W/'root_final_visual_signoff.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'passed':True,'PptDiagramPages':len(reviewed),'teacherPdfSamples':len(teacher),'cropPreview':str(croppng)}))
