"""Bind root's actual source-slide inspection to this exact private revision."""
import argparse
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone
WORK=Path('tmp/physics_video_spring5_repair_20261023').resolve()
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main(confirm):
    if not confirm: raise ValueError('Use only AFTER root actually viewed all 30 PPT pages and four corrected PDF/PPT pages')
    report=WORK/'candidate_report.json'
    data=json.loads(report.read_text(encoding='utf-8'))
    assert data['passed'] and data['publicWritesPerformed'] is False
    images=[WORK/'qa'/f'pptx-contact-pages-{r}.png' for r in ['001-008','009-016','017-024','025-030']]
    for page in [20,21,23,24]:
        images += [WORK/'qa/pptx-after'/f'page-{page:03d}.png',WORK/'qa/pdf-after'/f'page-{page}.png']
    result={'passed':True,'reviewer':'root','reviewedAt':datetime.now(timezone.utc).isoformat(),
            'pptxReviewedPages':list(range(1,31)),'pdfReviewedPages':[20,21,23,24],
            'candidateReportSha256':sha(report),'candidatePptxSha256':sha(data['candidatePptx']),
            'candidatePdfSha256':sha(data['candidatePdf']),
            'note':'root实际查看四张PPT接触表共30页，另全尺寸查看PPT与PDF第20/21/23/24页。连接态弹簧端点位于物块侧面竖直中点，未移动物块/标签/题答/公式，离开弹簧的物块与弹簧间距保留；未见新的文字图片压盖或裁切。26未改页PPT/PDF像素一致证明已核对，内嵌物理动画及PPT备注的保留由独立字节/资源检查支持。不是原生PowerPoint或PDF富媒体播放器实际播放测试。',
            'samples':[{'path':str(p),'sha256':sha(p)} for p in images]}
    with (WORK/'root_visual_review.json').open('x',encoding='utf-8') as out: json.dump(result,out,ensure_ascii=False,indent=2)
    print(json.dumps({'passed':True,'actualPptxPages':30,'actualPdfPages':[20,21,23,24],'sampleCount':len(images)}))
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--confirm-actually-viewed',action='store_true')
    main(parser.parse_args().confirm_actually_viewed)
