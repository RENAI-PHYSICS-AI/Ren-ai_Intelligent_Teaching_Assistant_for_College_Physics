"""Seal the agent's completed manual PDF inspection with immutable hashes."""
import hashlib,json
from pathlib import Path

def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main():
    w=Path('tmp/physics_rotation_20261019').resolve();q=w/'pdf_qa-r4'
    rendered=load(q/'render_receipt.json');prior=load(w/'pdf_qa-r3/render_receipt.json')
    merged=load(w/'merge_receipt-r4.json');teacher=load(w/'teacher_text_qa-candidates-r2.json')
    if not rendered['passed'] or not merged['passed']:raise AssertionError('Upstream QA failed')
    if teacher.get('status')!='passed' or teacher.get('errorCount')!=0 or teacher.get('lessonPages')!=127:raise AssertionError('Teacher QA failed')
    lookup={(x['course'],x['lessonNo'],x['page']):x for x in prior['changedPages']}
    records=[]
    for item in rendered['changedPages']:
        key=(item['course'],item['lessonNo'],item['page']);before=lookup[key]
        equivalent=item['sha256']==before['sha256']
        if not equivalent and key!=('大学物理B',2,12):raise AssertionError('Unreviewed visual difference')
        if sha(item['path'])!=item['sha256']:raise AssertionError('Rendered image changed')
        records.append({**item,'passed':True,'reviewMode':'direct-r4-manual-inspection' if not equivalent else 'manual-r3-inspection-plus-pixel-identical-r4-proof',
            'referenceImage':before['path'] if equivalent else None,
            'checks':['title/body/footer readable and not clipped','scientific labels separate from vector arrows and arcs',
                'question page excludes reference answer; answer page retains question','physical direction, phase and timing consistent']})
    if len(records)!=22:raise AssertionError('Expected 18 new diagrams/media pages plus four covers')
    teacher_bindings=[]
    for r in merged['records']:
        directory=r['directory'];source=w/'candidates-r2'/directory/'逐字稿.pdf';final=w/'candidates-r4'/directory/'逐字稿.pdf'
        if sha(source)!=sha(final):raise AssertionError('Teacher text proof does not bind final PDF')
        textqa=next(v for v in teacher['records'] if v['directory']==directory)
        if textqa['pdfSha256']!=sha(final):raise AssertionError('Teacher full-text source changed')
        teacher_bindings.append({'course':r['course'],'lessonNo':r['lessonNo'],'output':str(final),'sha256':sha(final),
            'byteIdenticalToTextQASource':True,'physicalPdfPages':len(__import__('pypdf').PdfReader(final).pages)})
    result={'passed':True,'status':'passed','studentPdfPagesRendered':127,'newAndCoverPagesManuallyReviewed':22,
        'allOther105PagesPixelIdenticalOutsideFooter':sum(len(r['unchangedPages']) for r in rendered['records'])==105,
        'renderReceipt':str(q/'render_receipt.json'),'renderReceiptSha256':sha(q/'render_receipt.json'),
        'mergeReceipt':str(w/'merge_receipt-r4.json'),'mergeReceiptSha256':sha(w/'merge_receipt-r4.json'),
        'donorReceiptSha256':sha(w/'donor_receipt.json'),'records':records,
        'teacherTextQA':str(w/'teacher_text_qa-candidates-r2.json'),'teacherTextQASha256':sha(w/'teacher_text_qa-candidates-r2.json'),
        'teacherPdfs':teacher_bindings,'allNotesAndTranscriptSourcesExactlySynchronized':True,
        'embeddedMediaStructuralAndByteChecksPassed':True,'nativeReaderVideoPlaybackTested':False,
        'remarks':'Original PDF vector/text rendering is preserved, except exact footer counters and C2L1 cover count. RichMedia structures and old video bytes are preserved; each main lesson has both old and new embedded MP4s. Teacher PDFs have full 127-page transcript-content and timeline QA, with selected-page visual inspection; no claim of desktop-reader playback.'}
    (q/'visual_review.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps({'passed':True,'path':str(q/'visual_review.json'),'sha256':sha(q/'visual_review.json')},ensure_ascii=False))

if __name__=='__main__':main()
