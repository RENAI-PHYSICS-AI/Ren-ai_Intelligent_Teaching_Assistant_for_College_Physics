"""Transplant only Artifact-authored bridge text and replace its PDF page."""
import hashlib,json,zipfile,re
from pathlib import Path
from copy import deepcopy
from lxml import etree as ET
from integrate_physics_pptx_media import read_package,slides_in_order,NS,target_of_type,REL,package_integrity
from merge_physics_history_portraits import merge_pdf
W=Path('tmp/physics_history_layout_recheck_20261019').resolve();R=W/'repair'
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
spec=load(R/'repair_spec.json');plan=load(R/'authored_plan.json')['lessons'][0];receipt=load(R/'donor_receipt.json');donor=receipt['records'][0]
assert receipt['planSha256']==sha(R/'authored_plan.json')
for ext in ('pptx','pdf','png'):assert sha(donor[ext])==donor[ext+'Sha256']
base=R/'baseline'/spec['directory'];out=R/'candidate';out.mkdir(exist_ok=True)
assert sha(base/'lesson.pptx')==spec['sourcePptxSha256'] and sha(base/'lesson.pdf')==spec['sourcePdfSha256']
pkg,infos=read_package(base/'lesson.pptx');ordered=slides_in_order(pkg);part=ordered[3];original=dict(pkg)
dpkg,_=read_package(donor['pptx']);droot=ET.fromstring(dpkg[slides_in_order(dpkg)[0]]);root=ET.fromstring(pkg[part])
def find(r):
 items=r.xpath('//p:sp[p:nvSpPr/p:cNvPr[@name="'+spec['targetShapeName']+'"]]',namespaces=NS)
 assert len(items)==1;return items[0]
oldshape=find(root);newshape=find(droot)
def text(s):return ''.join(s.xpath('.//a:t/text()',namespaces=NS))
assert text(oldshape)==text(newshape)==spec['oldBridge']
old_text=oldshape.find('p:txBody',namespaces=NS);new_text=newshape.find('p:txBody',namespaces=NS)
def signature(r):return (r.tag,tuple(sorted(r.attrib.items())),r.text if r.tag!='{'+NS['a']+'}t' else None,tuple(signature(c) for c in r))
assert signature(old_text)==signature(new_text),'Only literal run text / line allocation may change'
oldshape.replace(old_text,deepcopy(new_text));pkg[part]=ET.tostring(root,encoding='UTF-8',xml_declaration=True)
assert all(pkg[k]==v for k,v in original.items() if k!=part)
assert package_integrity(pkg)['passed'] and slides_in_order(pkg)==ordered
with zipfile.ZipFile(out/'lesson.pptx','x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for k,v in pkg.items():z.writestr(deepcopy(infos[k]),v)
after,_=read_package(out/'lesson.pptx');assert set(after)==set(original)
unchanged_slides=[i for i,p in enumerate(ordered,1) if after[p]==original[p]]
notes=[]
for p in ordered:
 n=target_of_type(original,p,REL+'notesSlide')[0];assert after[n]==original[n];notes.append(n)
assert unchanged_slides==[i for i in range(1,33) if i!=4]
pdf=merge_pdf(base/'lesson.pdf',{donor['uid']:donor},plan['pages'],out/'lesson.pdf')
proof={'passed':True,'changedPptxPart':part,'changedTextShape':spec['targetShapeName'],'onlyLineAllocationChanged':True,'allOtherPptxPartsByteIdentical':True,
 'unchangedSlideXmlPages':unchanged_slides,'notesXmlUnchanged':len(notes),'sameZipPartSet':True,'allOriginalMediaByteIdentical':True,
 'sourcePptxSha256':spec['sourcePptxSha256'],'pptxSha256':sha(out/'lesson.pptx'),'sourcePdfSha256':spec['sourcePdfSha256'],'pdfSha256':sha(out/'lesson.pdf'),'pdfProof':pdf}
(R/'assembly_receipt.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'passed':True,'onlyPptxShapeTextChanged':spec['targetShapeName'],'notesXmlUnchanged':32,'otherSlidesUnchanged':31,'publicFilesWritten':0}))
