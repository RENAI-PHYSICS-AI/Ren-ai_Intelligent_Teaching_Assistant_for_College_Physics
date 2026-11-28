"""Publish the checked, narrowly-scoped spring alignment edit with backups."""
import hashlib,json,os,shutil,ctypes
from ctypes import wintypes
from pathlib import Path
from PIL import Image,ImageChops
W=Path('tmp/physics_spring_center_20261019').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,v):Path(p).parent.mkdir(parents=True,exist_ok=True);Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
b=load(W/'baseline.json');p=Path(b['publicRoot']);d=b['directory']
q=load(W/'independent_qa.json');assert q.get('passed') is True or q.get('status')=='passed'
assert q['revision']=='r3' and q['pptxSha256']==sha(W/'final-r3/lesson.pptx') and q['pdfSha256']==sha(W/'candidate-r3/lesson.pdf')
f=load(W/'qa-r3/finalizer.json');assert f['firstPartyImport']['passed']
assert f['finalSha256']==sha(W/'final-r3/lesson.pptx')==sha(W/'candidate-r3/lesson.pptx')
assert load(W/'assembly_receipt-r3.json')['passed']
# Whole-deck render comparison, bound to the exact last published source hash.
prior=Path('tmp/physics_rotation_20261019').resolve();source=load(prior/'root_final_qa.json')['lessons'][0]
assert source['files']['lesson.pptx']==sha(W/'baseline'/d/'lesson.pptx')
pixel=[]
for i in range(1,37):
 if i in [30,31]:continue
 a=Image.open(prior/'pptx_qa-r4'/d/f'slide-{i:02d}.png').convert('RGB');c=Image.open(W/'qa-r3'/f'slide-{i:02d}.png').convert('RGB')
 assert ImageChops.difference(a,c).getbbox() is None,i
 pixel.append(i)
manifest=load(W/'baseline/完整课件清单.json');row=next(x for x in manifest['lessons'] if x['directory']==d)
row['sha256']['lesson.pptx']=sha(W/'final-r3/lesson.pptx');row['sha256']['lesson.pdf']=sha(W/'candidate-r3/lesson.pdf')
row['allOriginalLooseAssetsByteIdentical']=False
row['pptxFinalizerReceipt']=str(W/'qa-r3/finalizer.json');row['pdfEmbeddingProof']=str(W/'assembly_receipt-r3.json')
row['springConnectionRevision']={'pages':[30,31],'connectionAtVerticalMidpoint':True,
 'svgCoordinates':[{'page':30,'centerY':725,'deltaY':55},{'page':31,'centerY':538,'deltaY':18}],
 'allOriginalNotesAndVideosPreserved':True,'independentEvidence':str(W/'independent_qa.json')}
manifest['springConnectionRevision']={'affectedLessons':1,'affectedPages':2,'allOther71LessonCoreFilesPreserved':True}
save(W/'metadata/完整课件清单.json',manifest)
report=(W/'baseline/完整课件检查报告.md').read_text(encoding='utf8')
report+='\n## 弹簧与物块连接位置\n\n大学物理2第01课第30、31页的同一道题，问题页与答案页均将弹簧连接至物块侧面的竖直中点。仅平移弹簧折线，保留物块、文字、公式、题答顺序及全部备注和视频；PPT、PDF和Markdown的SVG配图同步更新。其余页面未改。\n'
(W/'metadata/完整课件检查报告.md').write_text(report,encoding='utf8')
targets={d+'/lesson.pptx':W/'final-r3/lesson.pptx',d+'/lesson.pdf':W/'candidate-r3/lesson.pdf',
 d+'/assets/slide-20.svg':W/'candidate/assets/slide-20.svg',d+'/assets/slide-20-question.svg':W/'candidate/assets/slide-20-question.svg',
 '完整课件清单.json':W/'metadata/完整课件清单.json','完整课件检查报告.md':W/'metadata/完整课件检查报告.md'}
for r in b['files']:assert sha(p/r['relative'])==r['sha256'],'User modified source: '+r['relative']
oldmanifest=load(W/'baseline/完整课件清单.json')
for l in oldmanifest['lessons']:
 for n,h in l['sha256'].items():assert sha(p/l['directory']/n)==h,(l['directory'],n)
# Check replacement sharing rights before the first public write. This does
# not delete or alter a file and catches an open WPS PDF early.
kernel=ctypes.WinDLL('kernel32',use_last_error=True)
kernel.CreateFileW.argtypes=[wintypes.LPCWSTR,wintypes.DWORD,wintypes.DWORD,wintypes.LPVOID,wintypes.DWORD,wintypes.DWORD,wintypes.HANDLE]
kernel.CreateFileW.restype=wintypes.HANDLE
kernel.CloseHandle.argtypes=[wintypes.HANDLE]
for rel in targets:
 handle=kernel.CreateFileW(str(p/rel),0x10000,7,None,3,0,None)
 if handle==wintypes.HANDLE(-1).value:raise ctypes.WinError(ctypes.get_last_error())
 kernel.CloseHandle(handle)
proof={'passed':True,'unchangedPptxRenderPages':pixel,'files':[]}
for rel,src in targets.items():
 dst=p/rel;assert dst.resolve().is_relative_to(p.resolve())
 temp=dst.with_name(dst.name+'.codex-spring-center.tmp');assert not temp.exists()
 shutil.copy2(src,temp);assert sha(temp)==sha(src);os.replace(temp,dst)
 proof['files'].append({'relative':rel,'sha256':sha(src)});assert sha(dst)==sha(src)
for l in manifest['lessons']:
 for n,h in l['sha256'].items():assert sha(p/l['directory']/n)==h,(l['directory'],n)
save(W/'publication_receipt.json',proof)
print(json.dumps({'passed':True,'publishedFiles':len(targets),'unchangedPptxRenderPages':len(pixel),'checkedCoreFiles':360},ensure_ascii=False))
