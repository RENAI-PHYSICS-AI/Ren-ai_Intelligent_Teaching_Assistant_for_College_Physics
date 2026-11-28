"""Unused fixed PDF-only support. No old writer/assemble, no writes to attempt004."""
import hashlib, importlib.util, io, json, os, sys
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, FloatObject, NumberObject

REPO=Path(__file__).absolute().parents[1]
TOOLS=REPO/'tools'
BASE=REPO/'tmp/physics_courseware_layout_revision_20261024/amendments/SPRING_CENTER_THREE_20261026'
OLD=BASE/'static-draft-attempt-004'
OUT=BASE/'static-pdf-exact-numbers-attempt-001'
V5=TOOLS/'author_physics_spring_center_static_support_v5.py'
V5_SHA='b07cd8b5dd3566c500f78e98c77b5f5d913d96739b1c9310de6670d81c2eba78'
PRECISION_FILE=TOOLS/'physics_pdf_roundtrip_float_support.py'
PRECISION_SHA='773f6ce313b5785b2d4823cde772822c1523bad1e05dc93c1311458a69514314'
META={OLD/'operation.json':'3fee0cd2a94e34ee42474ad25220ba2aab8793cd12f11c3afe6a53c67c882273',OLD/'static_plan.json':'d8fe8d55e4cbc9911dc1840081b949d1c896b270be6344c69d8362e8328b56f3',OLD/'PPT_STATIC_DRAFT_NOT_READY.json':'15ea850489178bf1fb210328b68215753738ca088f14a4cdc1f1e126b0ff14e9'}
def need(v,m):
    if not v:raise ValueError('Exact PDF draft: '+m)
def sha(b):return hashlib.sha256(b).hexdigest()
def jb(v):return (json.dumps(v,ensure_ascii=False,sort_keys=True,indent=2,allow_nan=False)+'\n').encode()
def load_tool(p,h,name):
    s=p.lstat();need(p.is_file() and not p.is_symlink() and s.st_nlink==1 and sha(p.read_bytes())==h,'fixed tool identity/SHA')
    spec=importlib.util.spec_from_file_location(name,p);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);need(sha(p.read_bytes())==h,'tool changed on import');return module
def number_ledger(v,path=()):
    if isinstance(v,FloatObject):return [[list(path),'FloatObject',float(v).hex()]]
    if isinstance(v,NumberObject):return [[list(path),'NumberObject',int(v)]]
    if isinstance(v,(list,tuple)):return [r for i,x in enumerate(v) for r in number_ledger(x,path+(i,))]
    if isinstance(v,dict):return [r for k in sorted(v) for r in number_ledger(v[k],path+(str(k),))]
    return []
def exact_operations(base,ops):return {'values':base.operations(ops),'numericTypesAndExactValues':number_ledger(ops)}
def run():
    need(isinstance(PRECISION_SHA,str) and len(PRECISION_SHA)==64,'precision module is unbound')
    base=load_tool(V5,V5_SHA,'frozen_spring_static_v5');precision=load_tool(PRECISION_FILE,PRECISION_SHA,'frozen_exact_pdf_numbers')
    for p,h in META.items():base.read(p,h)
    plan,report=base.validated_plan()  # fixed-source read-only rederivation; never base.write/assemble
    need(OUT.is_dir() and not OUT.is_symlink(),'main must exclusively create fresh output root')
    base.checked_parent(OUT/'__parent_check__');root_identity=OUT.stat();outputs=[];saved_outputs=[]
    for key in base.SCOPE:
        p=OUT/(key+'.pdf');need(not p.exists() and not p.is_symlink(),'existing PDF, no overwrite/resume')
    for key in base.SCOPE:
        source=report['pdfBasesAndResourceGraphs'][key]['basePdf'];fixed=base.BACK/'copy-a'/key/('old94-base/lesson.pdf' if key=='dawub-02' else 'materials/lesson.pdf');need(Path(source['path'])==fixed,'only fixed original PDF authority')
        raw=base.read(fixed,source['sha256']);reader=PdfReader(io.BytesIO(raw));writer=PdfWriter();writer.clone_document_from_reader(reader)
        original=[{'core':base.core_page(p),'streams':base.streams(p),'native':p.extract_text(),'annotationPages':base.annotation_page_links(reader,p)} for p in reader.pages]
        catalog=base.sem({k:v for k,v in reader.trailer['/Root'].items() if k!='/Pages'});targets={r['page']:r for r in report['staticTargets'] if r['key']==key};expected={};evidence=[]
        for pn,row in targets.items():
            content=reader.pages[pn-1].get_contents();decoded=content.get_data();ops=ContentStream(content,reader).operations;after=base.modify_ops(ops,row);expected[pn]=exact_operations(base,after)
            dest=ContentStream(None,writer);dest.operations=precision.wrap_target_operation_floats(after);writer.pages[pn-1].replace_contents(dest)
            evidence.append({'page':pn,'originalCombinedDecodedSha256BeforeParse':sha(decoded),'expectedExactOperationsSha256':sha(jb(expected[pn]))})
        saved=io.BytesIO();writer.write(saved);p=OUT/(key+'.pdf');base.checked_parent(p)
        with p.open('xb') as f:f.write(saved.getvalue());f.flush();os.fsync(f.fileno())
        identity=base.identity(p);written=p.read_bytes();need(written==saved.getvalue() and base.identity(p)==identity,'saved PDF byte/identity drift');saved_outputs.append((p,identity,sha(written)))
        new=PdfReader(io.BytesIO(written));need(len(new.pages)==len(reader.pages),'page count');need(catalog==base.sem({k:v for k,v in new.trailer['/Root'].items() if k!='/Pages'}),'catalog/Names/media drift')
        for pn,page in enumerate(new.pages,1):
            prior=original[pn-1];need(prior['core']==base.core_page(page),'Resources/fonts/Annots/boxes/page-property drift');need(prior['annotationPages']==base.annotation_page_links(new,page),'annotation ownership drift');need(prior['native']==page.extract_text(),'native text drift')
            if pn in targets:need(exact_operations(base,ContentStream(page.get_contents(),new).operations)==expected[pn],'saved target operations differ, no tolerance')
            else:need(prior['streams']==base.streams(page),'non-target original raw/decoded Contents drift')
        outputs.append({'key':key,'path':str(p),'sha256':sha(written),'bytes':len(written),'sourcePdf':source,'changedPages':list(targets),'targetEvidence':evidence,'savedExactNumericTypesAndOperationsVerified':True,'nativeResourcesNamesAnnotsMediaAndOtherPagesVerified':True})
    need([r['key'] for r in outputs]==list(base.SCOPE),'three verified PDFs');base.finish()
    for p,identity,h in saved_outputs:need(base.identity(p)==identity and sha(p.read_bytes())==h,'output changed after verification')
    need(OUT.stat().st_dev==root_identity.st_dev and OUT.stat().st_ino==root_identity.st_ino and sorted(p.name for p in OUT.iterdir())==sorted(k+'.pdf' for k in base.SCOPE),'fresh output identity/closed three files')
    for p,h in META.items():base.read(p,h)
    need(sha(V5.read_bytes())==V5_SHA and sha(PRECISION_FILE.read_bytes())==PRECISION_SHA,'dependency changed');base.finish()
    print(json.dumps({'schemaVersion':1,'kind':'exact_numbers_partial_static_pdf_structure_not_ready','outputs':outputs,'sourceReady':False,'publicationReady':False,'visualVerified':False,'fractionChanged':False,'dynamicChanged':False,'limits':['Target Contents reserialized; original non-point values/types/CID/opcodes strictly retained.','No new visual, whole repair, source commit or publication approval.']},ensure_ascii=False))
if __name__=='__main__':
    need(len(sys.argv)==1,'fixed internal PDF-only stage, no options');run()
