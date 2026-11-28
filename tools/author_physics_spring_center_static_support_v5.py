"""Unused fixed static-draft support. Only root may execute after review/markers.
No canonical/Pi lesson reads, source write, model, renderer, publish or approval.
"""
from __future__ import annotations
import copy, hashlib, io, json, os, posixpath, re, stat, sys, zipfile
from decimal import Decimal
from pathlib import Path
from lxml import etree as E
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, FloatObject, IndirectObject, StreamObject, TextStringObject

REPO=Path(__file__).absolute().parents[1]
M=REPO/'tmp/physics_courseware_layout_revision_20261024'
BASE=M/'amendments/SPRING_CENTER_THREE_20261026'
OUT=BASE/'static-draft-attempt-004'
BACK=BASE/'backup-attempt-001'
INS=BASE/'static-inspection-001'
PAIR=REPO/'tmp/physics_teacher_voice_full_2ab_pi_20261024/visual_prechecks/repeated_spring_geometry_inventory_20261025_001/STRICT_SPRING_MD_PPT_PAIR_SCOPE_LEDGER_V2.json'
PI=REPO/'tmp/physics_teacher_voice_full_2ab_pi_20261024'
PHYSICAL_TMP=Path('D:/gittemp/仁爱大学物理智能助教/tmp')
PINS={BACK/'BASELINE_BACKUP_RECEIPT.json':'7b5ef25b1bf8b2e6e0154d9015f9327359f99b54259394dde81da320410ed510',INS/'ACTUAL_STATIC_SOURCE_STRUCTURE_NOT_APPROVAL.json':'ea1caf151cc81a9a7fbb322def6ec514d96acc02e8525eacaf398999a595a844',INS/'CONTENT_OWNERSHIP_CLIPS_FRACTION_SUPPLEMENT_NOT_APPROVAL.json':'b8415af68b84f803b9cf77b79bae12bc104d17a83e2c4355381ad9147ecdd803',INS/'INPUT_IDENTITY_SHA_LEDGER.json':'ef86d97945c0081c2bef0614b40ac6b8699cee46152a9d69c93aa3f459617153',PAIR:'2cc15fcc87393ad6d5ed7f8ea1d673c92c3564785a8278b96159a7f321607b92'}
SCOPE={'dawu2-01':[3,15,16,17,24,25,26,27,33,34],'dawub-01':[3,8,9,10,14,16,18,19,21,22],'dawub-02':[17,18,19,22,23,24,25]}
NS={'p':'http://schemas.openxmlformats.org/presentationml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main'}
OFFICE_REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PACKAGE_REL='http://schemas.openxmlformats.org/package/2006/relationships'
def need(v,m):
    if not v: raise ValueError('Static draft: '+m)
def sha(b): return hashlib.sha256(b).hexdigest()
def jb(v): return (json.dumps(v,ensure_ascii=False,sort_keys=True,indent=2,allow_nan=False)+'\n').encode()
DIRECTORIES={}
def remember_directory(p,expected):
    s=p.lstat(); need(stat.S_ISDIR(s.st_mode) and not p.is_symlink() and p.resolve()==expected,'directory alias')
    item={'dev':str(s.st_dev),'ino':str(s.st_ino),'realpath':str(expected)}
    need(str(p) not in DIRECTORIES or DIRECTORIES[str(p)]==item,'directory identity drift'); DIRECTORIES[str(p)]=item
def checked_parent(p,create=False):
    p=Path(p).absolute(); need('..' not in p.parts,'parent traversal')
    anchor= M if p==M or M in p.parents else PI if p==PAIR else None
    need(anchor is not None,'unknown fixed private boundary')
    expected=PHYSICAL_TMP/anchor.relative_to(REPO/'tmp'); remember_directory(anchor,expected)
    current=anchor
    for part in p.parent.relative_to(anchor).parts:
        current=current/part
        if not current.exists():
            need(create and (current==OUT or OUT in current.parents),'missing readonly ancestor')
            current.mkdir()  # each parent was verified first; never recursive across an alias
        remember_directory(current,expected/current.relative_to(anchor))
    return p
def identity(p):
    p=checked_parent(p); s=p.lstat(); need(stat.S_ISREG(s.st_mode) and not p.is_symlink() and s.st_nlink==1,'file alias/hardlink '+str(p))
    need(p.resolve()==p.parent.resolve()/p.name,'file realpath differs from checked parent')
    return {'realpath':str(p.resolve()),'dev':str(s.st_dev),'ino':str(s.st_ino),'nlink':s.st_nlink,'bytes':s.st_size,'mtimeNs':s.st_mtime_ns}
READS={}
def read(p,h=None):
    p=Path(p).absolute(); allowed=(p in PINS or p==OUT/'operation.json' or BACK/'copy-a' in p.parents or OUT in p.parents)
    need(allowed,'not an exact private source/output or fixed metadata exception'); a=identity(p); b=p.read_bytes(); need(a==identity(p) and len(b)==a['bytes'],'file changed during read')
    if h: need(sha(b)==h,'raw SHA mismatch '+str(p))
    row={'path':str(p),'sha256':sha(b),**a}; need(str(p) not in READS or READS[str(p)]==row,'read identity drift'); READS[str(p)]=row; return b
def finish():
    for r in list(READS.values()): read(r['path'],r['sha256'])
    for p,d in list(DIRECTORIES.items()): remember_directory(Path(p),Path(d['realpath']))
def write(p,b):
    p=Path(p).absolute(); need(OUT in p.parents,'write outside fresh static draft'); parent=p.parent
    need(OUT.is_dir() and not OUT.is_symlink(),'main must exclusively create attempt first'); checked_parent(p,create=True)
    with p.open('xb') as f: f.write(b); f.flush(); os.fsync(f.fileno())
    need(read(p,sha(b))==b,'exclusive output readback'); return {'path':str(p),'sha256':sha(b),'bytes':len(b)}
def translate_points(token,dy):
    need(isinstance(token,bytes) and dy in (18,55),'only fixed uniform delta18/55'); number=rb'-?\d+(?:\.\d+)?'; pattern=re.compile(rb'('+number+rb'),('+number+rb')'); matches=list(pattern.finditer(token)); need(len(matches)>=4,'points shape')
    need(pattern.sub(b'',token).strip()==b'' or pattern.sub(b'',token).strip(b' \t\r\n')==b'','unknown points syntax')
    out=bytearray(); start=0
    for m in matches: out.extend(token[start:m.start(2)]); out.extend(format(Decimal(m.group(2).decode())+Decimal(dy),'f').encode()); start=m.end(2)
    out.extend(token[start:]); return bytes(out)
def patch_svg(b,geometry):
    need(sha(b)==geometry['rawSvgSha256'],'SVG raw authority'); a,z=geometry['pointsAttributeByteSpanExclusive']; token=b[a:z]
    need(token.decode('ascii')==geometry['pointsRaw'] and sha(token)==geometry['pointsRawSha256'] and sha(b[:a]+b[z:])==geometry['outsidePointsRawSha256'],'unique exact raw points span')
    delta=geometry['requiredUniformDeltaY']; new=translate_points(token,delta); out=b[:a]+new+b[z:]
    before=E.fromstring(b); after=E.fromstring(out); old=[e for e in before.iter() if E.QName(e).localname=='polyline' and e.get('points','').encode()==token]; changed=[e for e in after.iter() if E.QName(e).localname=='polyline' and e.get('points','').encode()==new]; need(len(old)==len(changed)==1,'unique source/draft polyline'); need(all(old[0].get(k)==changed[0].get(k) for k in old[0].keys() if k!='points'),'non-point polyline attributes changed')
    return out
def png_size(b):
    need(b[:8]==b'\x89PNG\r\n\x1a\n' and b[12:16]==b'IHDR' and len(b)>24,'PNG header'); return [int.from_bytes(b[16:20],'big'),int.from_bytes(b[20:24],'big')]
def validate_scope(rows):
    need(len(rows)==27,'exact27 rows')
    for key,pages in SCOPE.items(): need([r['page'] for r in rows if r['key']==key]==pages,'fixed static pages '+key)
    need(not any(r['key']=='dawu2-01' and r['page'] in [30,31] for r in rows),'kept pages forbidden')
def sem(v,seen=None):
    seen=set() if seen is None else seen
    if isinstance(v,IndirectObject):
        key=(id(v.pdf),v.idnum,v.generation)
        if key in seen: return '<cycle>'
        return sem(v.get_object(),seen|{key})
    if isinstance(v,StreamObject): return {'streamRawSha256':sha(v._data),'streamDecodedSha256':sha(v.get_data()),'dictionary':{str(k):sem(x,seen) for k,x in sorted(v.items()) if str(k) not in ['/Length','/Parent','/P']}}
    if isinstance(v,dict): return {str(k):sem(x,seen) for k,x in sorted(v.items()) if str(k) not in ['/Parent','/P']}
    if isinstance(v,(list,tuple)): return [sem(x,seen) for x in v]
    if isinstance(v,bytes): return {'bytesHex':v.hex()}
    if isinstance(v,TextStringObject):
        try: raw=v.original_bytes
        except Exception: raw=None
        return {'text':str(v),'originalBytesHex':None if raw is None else raw.hex()}
    if isinstance(v,(str,int,float,bool)) or v is None: return v
    return str(v)
def operations(v): return [[sem(a),o.decode('ascii')] for a,o in v]
def streams(page):
    v=page.get('/Contents'); v=v.get_object() if isinstance(v,IndirectObject) else v
    return [sem(x) for x in v] if isinstance(v,list) else [sem(v)]
def core_page(page): return sem({k:v for k,v in page.items() if str(k) not in ['/Contents','/Parent']})
def annotation_page_links(reader,page):
    owners={p.indirect_reference.idnum:i+1 for i,p in enumerate(reader.pages) if p.indirect_reference is not None}; result=[]
    annotations=page.get('/Annots',[]); annotations=annotations.get_object() if isinstance(annotations,IndirectObject) else annotations
    for ref in annotations:
        annotation=ref.get_object(); owner=annotation.raw_get('/P') if '/P' in annotation else None
        result.append(None if owner is None else owners.get(owner.idnum,'unknown_page') if isinstance(owner,IndirectObject) else 'unexpected_direct_page')
    return result
def modify_ops(before,row):
    m=row['pdf']['matches']; need(len(m)==1 and row['pdf']['lookupUnique'] and m[0]['owner']=='page:'+str(row['page']) and not m[0]['sharedFormHasMultipleInvocations'],'direct uniquely owned original path'); m=m[0]; start=m['firstPointOperation']; n=m['pointCount']; original=m['pointOperands']; need(n==len(original) and m['paintOperation']==start+n and before[start+n][1]==b'S','point/paint operation scope'); after=copy.deepcopy(before)
    for i,p in enumerate(original):
        a,op=before[start+i]; need(op==(b'm' if i==0 else b'l') and len(a)==2 and all(abs(float(a[k])-p[k])<1e-9 for k in [0,1]),'original PDF point identity differs'); after[start+i][0][1]=FloatObject(float(a[1])+row['md']['requiredUniformDeltaY'])
    for i,(a,b) in enumerate(zip(before,after)):
        if start<=i<start+n: need(a[1]==b[1] and a[0][0]==b[0][0] and float(b[0][1])-float(a[0][1])==row['md']['requiredUniformDeltaY'],'only point y delta')
        else: need(operations([a])==operations([b]),'other PDF operation changed')
    return after
def check_job():
    job=json.loads(read(OUT/'operation.json'))
    need(job['kind']=='fixed_three_static_only_draft_operation_v5' and job['sourceReady'] is False and job['publicationReady'] is False and job['visualVerified'] is False and job['outputRoot']==str(OUT),'fixed operation')
    need(job['supportHelper']['path']==str(Path(__file__).absolute()) and job['supportHelper']['sha256']==sha(Path(__file__).read_bytes()),'main must bind exact support helper')
    need(job['pins']=={str(k):v for k,v in PINS.items()},'exact private input pins')
    return job
def display_slide_parts(z):
    """Original presentation display order only. Orphan slide parts remain in the ZIP."""
    root=E.fromstring(z.read('ppt/presentation.xml')); lists=root.findall('p:sldIdLst',NS); need(len(lists)==1,'unique original display slide list')
    rel_root=E.fromstring(z.read('ppt/_rels/presentation.xml.rels')); need(E.QName(rel_root).namespace==PACKAGE_REL,'original presentation relationships namespace')
    relationships={}
    for rel in rel_root:
        need(E.QName(rel).localname=='Relationship' and E.QName(rel).namespace==PACKAGE_REL,'unknown presentation relationship element')
        key=rel.get('Id'); need(key and key not in relationships,'duplicate/empty presentation rId'); relationships[key]=rel
    result=[]; seen_ids=set(); seen_rids=set()
    for item in lists[0]:
        need(E.QName(item).localname=='sldId' and E.QName(item).namespace==NS['p'],'unknown display slide list element')
        sid=item.get('id'); rid=item.get('{'+OFFICE_REL+'}id'); need(sid and sid not in seen_ids and rid and rid not in seen_rids,'repeated/empty display id or rId'); seen_ids.add(sid); seen_rids.add(rid)
        rel=relationships.get(rid); need(rel is not None and rel.get('Type')==OFFICE_REL+'/slide' and rel.get('TargetMode') in [None,'Internal'],'missing/foreign/external slide relationship')
        target=rel.get('Target'); need(target and not any(x in target for x in ['\\',':','%','#','?']) and '..' not in target.split('/'),'unknown slide target URI')
        part=target[1:] if target.startswith('/') else posixpath.normpath(posixpath.join('ppt',target))
        need(re.fullmatch(r'ppt/slides/slide\d+\.xml',part) and part in z.namelist() and part not in result,'unknown/missing/repeated display slide target'); result.append(part)
    need(result,'empty actual display slide list'); return result
def _derive(report,supplement,receipt,original,source_bytes):
    """Pure fixed-source derivation: returns expected plan/payloads; no reads or writes."""
    rows=report['staticTargets']; validate_scope(rows)
    copied={f['copies'][0]:f for f in receipt['copiedMaterials']}; expected={str(BACK/'BASELINE_BACKUP_RECEIPT.json'),str(PAIR)}
    for key in SCOPE:
        for name in ['lesson.pptx','lesson.pdf']: expected.add(str(BACK/'copy-a'/key/'materials'/name))
    expected.add(str(BACK/'copy-a/dawub-02/old94-base/lesson.pdf')); expected.update(r['md']['sourceCopy'] for r in rows)
    need(len(expected)==32 and len(original['inputs'])==32 and {r['path'] for r in original['inputs']}==expected and set(source_bytes)==expected,'exact32 input boundary')
    for r in original['inputs']:
        b=source_bytes[r['path']]; need(sha(b)==r['sha256'] and len(b)==r['bytes'],'raw source SHA/length authority')
        if r['path'] in copied: need(copied[r['path']]['sha256']==sha(b),'backup source ref mismatch')
    need(set(supplement['pageContentOwnership'])==set(SCOPE),'exact three content ownership authorities')
    for key,proof in supplement['pageContentOwnership'].items(): need([t['page'] for t in proof['targets']]==SCOPE[key] and all(t['allTargetContentsStreamOwnersAreThisPageOnly'] for t in proof['targets']),'shared original Contents')
    generated={}; payloads={}; plan=[]; package_rows=[]
    for key in SCOPE:
        src=BACK/'copy-a'/key/'materials/lesson.pptx'; b=source_bytes[str(src)]; need(sha(b)==copied[str(src)]['sha256'],'original PPT authority'); z=zipfile.ZipFile(io.BytesIO(b)); need(len(z.namelist())==len(set(z.namelist())),'duplicate OPC parts'); slide_xml=[z.read(n) for n in z.namelist() if re.match(r'ppt/slides/slide\d+\.xml$',n)]; fonts=sorted({e.get('typeface') for x in slide_xml for e in E.fromstring(x).iter() if E.QName(e).localname in ['latin','ea','cs'] and e.get('typeface') and not e.get('typeface').startswith('+')})
        size=E.fromstring(z.read('ppt/presentation.xml')).find('p:sldSz',NS); need(size is not None,'original slide size'); displayed=display_slide_parts(z)
        package_rows.append({'key':key,'sourcePptx':str(src),'sourceSha256':sha(b),'slideCount':len(displayed),'displaySlideParts':displayed,'slideSizeEMU':size.get('cx')+','+size.get('cy'),'fonts':fonts,'notesParts':[n for n in z.namelist() if n.startswith('ppt/notesSlides/')],'allPartSha256':{n:sha(z.read(n)) for n in z.namelist()}})
        for r in [r for r in rows if r['key']==key]:
            need(0<r['page']<=len(displayed) and displayed[r['page']-1]==r['ppt']['slidePart'],'display page must match exact original report slidePart')
            md=Path(r['md']['sourceCopy']); need(BACK/'copy-a'/key/'materials/assets' in md.parents and md.suffix=='.svg','fixed same-course MD SVG'); mb=source_bytes[str(md)]; need(sha(mb)==copied[str(md)]['sha256'],'MD backup authority'); fixed=patch_svg(mb,r['md']); dst=OUT/'md-svg'/key/md.relative_to(BACK/'copy-a'/key/'materials')
            if str(dst) not in generated: generated[str(dst)]={'path':str(dst),'sha256':sha(fixed),'bytes':len(fixed)}; payloads[str(dst)]=fixed
            else: need(generated[str(dst)]['sha256']==sha(fixed),'shared MD disagrees')
            v=next(v for v in r['ppt']['variants'] if v['kind']=='svg'); primary=next(v for v in r['ppt']['variants'] if v['kind']=='primary'); need(len(v['packageOwners'])==len(primary['packageOwners'])==1,'shared PPT picture part'); sb=z.read(v['part']); need(sha(sb)==v['sha256'] and sha(z.read(primary['part']))==primary['sha256'],'source PPT members'); patched=patch_svg(sb,v['geometry']); svg_out=OUT/'office-svg'/key/('page-%02d.svg'%r['page']); sr={'path':str(svg_out),'sha256':sha(patched),'bytes':len(patched)}; payloads[str(svg_out)]=patched; size=png_size(z.read(primary['part'])); root=E.fromstring(patched); need([float(root.get('width')),float(root.get('height'))]==size,'original fallback/SVG dimensions differ'); frame=r['ppt']['frameEMU']; off=next(x['off'] for x in frame['children'] if 'off'in x); ext=next(x['ext'] for x in frame['children'] if 'ext'in x)
            plan.append({'key':key,'page':r['page'],'svgPart':v['part'],'primaryPart':primary['part'],'svg':sr,'fallback':str(OUT/'fallback'/key/('page-%02d.png'%r['page'])),'originalFallbackSize':size,'pictureIndexZeroBased':r['ppt']['pictureIndexZeroBased'],'pictureCount':len(E.fromstring(z.read(r['ppt']['slidePart'])).findall('.//p:pic',NS)),'framePx':{k:float(value)/9525 for k,value in zip(['left','top','width','height'],[off['x'],off['y'],ext['cx'],ext['cy']])},'srcRect':r['ppt']['srcRect'],'originalFrameEMU':frame})
    need(len(generated)==23 and len(plan)==27 and [r['key'] for r in package_rows]==list(SCOPE),'fixed23MD/27PPT/3packages output count')
    return {'schemaVersion':1,'kind':'fixed_static_only_not_ready','rows':plan,'packages':package_rows,'originalInputs':original['inputs'],'mdSvgOutputs':list(generated.values()),'sourceReady':False,'publicationReady':False,'visualVerified':False,'unresolved':['B01_p23_fraction_unmodified','dynamic_spring_energy_unmodified']},payloads
def deriveExpectedStaticPlan(report,supplement,receipt,original,source_bytes):
    return _derive(report,supplement,receipt,original,source_bytes)[0]
def expected_from_fixed_sources():
    check_job(); metadata={p:json.loads(read(p,h)) for p,h in PINS.items()}; original=metadata[INS/'INPUT_IDENTITY_SHA_LEDGER.json']; source_bytes={}
    for r in original['inputs']:
        source_bytes[r['path']]=read(r['path'],r['sha256']); got=identity(r['path']); need(all(got[k]==r[k] for k in ['realpath','dev','ino','nlink','bytes','mtimeNs']),'original inspection identity differs')
    report=metadata[INS/'ACTUAL_STATIC_SOURCE_STRUCTURE_NOT_APPROVAL.json']
    plan,payloads=_derive(report,metadata[INS/'CONTENT_OWNERSHIP_CLIPS_FRACTION_SUPPLEMENT_NOT_APPROVAL.json'],metadata[BACK/'BASELINE_BACKUP_RECEIPT.json'],original,source_bytes)
    return plan,payloads,report
def validate_plan_bytes(raw,expected):
    need(json.loads(raw)==expected and raw==jb(expected),'static plan must exactly equal fixed-source canonical derivation'); return expected
def validated_plan():
    expected,payloads,report=expected_from_fixed_sources(); validate_plan_bytes(read(OUT/'static_plan.json'),expected)
    for p,b in payloads.items(): need(read(p,sha(b))==b,'derived SVG payload differs')
    finish(); return expected,report
def prepare():
    plan,payloads,_=expected_from_fixed_sources()
    for p,b in payloads.items(): write(p,b)
    finish(); write(OUT/'static_plan.json',jb(plan)); validate_plan_bytes(read(OUT/'static_plan.json'),plan); finish(); print(json.dumps({'preparedStaticOnly':True,'verifiedPackageKeys':[r['key'] for r in plan['packages']],'verifiedSvgCounts':{'md':len(plan['mdSvgOutputs']),'ppt':len(plan['rows'])},'sourceReady':False}))
def validate_plan():
    plan,_=validated_plan(); print(json.dumps({'staticPlanSha256':sha(jb(plan)),'verifiedPackageKeys':[r['key'] for r in plan['packages']],'sourceReady':False}))
def graft_package(source,replacements):
    before=zipfile.ZipFile(io.BytesIO(source)); infos=before.infolist(); need(len(infos)==len({i.filename for i in infos}) and set(replacements)<=set(before.namelist()),'exact original OPC members')
    payloads={info.filename:before.read(info.filename) for info in infos}; packed=io.BytesIO(); info_state=lambda:[(i.filename,i.header_offset,i.CRC,i.compress_size,i.file_size,i.flag_bits) for i in infos]; original_info_state=info_state()
    with zipfile.ZipFile(packed,'w',compression=zipfile.ZIP_DEFLATED) as z:
        for info in infos: z.writestr(copy.copy(info),replacements.get(info.filename,payloads[info.filename]))
    need(info_state()==original_info_state,'source ZipInfo mutated while grafting')
    with zipfile.ZipFile(io.BytesIO(packed.getvalue())) as z:
        need(z.namelist()==before.namelist(),'OPC order/parts changed'); changed=[n for n in z.namelist() if z.read(n)!=payloads[n]]; need(set(changed)==set(replacements),'only exact source-derived SVG/PNG pairs may change')
        for n in before.namelist(): need(before.read(n)==payloads[n] and (n in replacements or z.read(n)==payloads[n]),'source ZipInfo or non-target payload changed')
    return packed.getvalue(),changed
def assemble_ppt():
    plan,report=validated_plan(); outputs=[]
    for r in plan['originalInputs']: read(r['path'],r['sha256'])
    for package in plan['packages']:
        key=package['key']; b=read(package['sourcePptx'],package['sourceSha256']); before=zipfile.ZipFile(io.BytesIO(b)); replacements={}
        for r in [r for r in plan['rows'] if r['key']==key]:
            replacements[r['svgPart']]=read(r['svg']['path'],r['svg']['sha256']); fb=read(r['fallback']); need(png_size(fb)==r['originalFallbackSize'],'Edge fallback dimensions changed'); replacements[r['primaryPart']]=fb
        need(len(replacements)==2*len(SCOPE[key]),'exact source-derived pairs'); ppt=OUT/'grafted'/key/'lesson.pptx'; packed,changed=graft_package(b,replacements); write(ppt,packed); need(read(ppt)==packed,'saved graft bytes')
        outputs.append({'key':key,'graftedPptx':{'path':str(ppt),'sha256':sha(read(ppt))},'changedPptParts':changed,'allOtherOriginalZipPartPayloadsAndOrderUnchanged':True})
    need([r['key'] for r in outputs]==list(SCOPE),'actual three graft outputs'); finish(); write(OUT/'PPT_GRAFT_STRUCTURAL_REPORT_NOT_READY.json',jb({'schemaVersion':1,'kind':'partial_static_ppt_grafts_not_ready','outputs':outputs,'sourceReady':False,'publicationReady':False,'visualVerified':False,'pdfAuthorCalled':False,'fractionChanged':False,'dynamicChanged':False})); finish(); print(json.dumps({'staticPptGraftsCreated':len(outputs),'verifiedPackageKeys':[r['key'] for r in outputs],'pdfAuthorCalled':False,'sourceReady':False}))
def assemble_pdf():
    plan,report=validated_plan(); outputs=[]
    # This separate command is called by main only after a completed PPT-only receipt.
    for r in plan['originalInputs']: read(r['path'],r['sha256'])
    for key in SCOPE:
        need(not (OUT/'static-drafts'/key/'lesson.pdf').exists(),'pre-existing PDF, no overwrite/resume')
    for key in SCOPE:
        base=Path(report['pdfBasesAndResourceGraphs'][key]['basePdf']['path']); fixed_base=BACK/'copy-a'/key/('old94-base/lesson.pdf' if key=='dawub-02' else 'materials/lesson.pdf'); need(base==fixed_base,'fixed PDF authority, no canonical fallback'); old=read(base,report['pdfBasesAndResourceGraphs'][key]['basePdf']['sha256']); reader=PdfReader(io.BytesIO(old)); writer=PdfWriter(); writer.clone_document_from_reader(reader); target={r['page']:r for r in report['staticTargets'] if r['key']==key}; expected_ops={}; target_stream_evidence={}
        for pn,r in target.items():
            content=reader.pages[pn-1].get_contents(); original_decoded=content.get_data(); cs=ContentStream(content,reader); after=modify_ops(cs.operations,r); expected_ops[pn]=operations(after); target_stream_evidence[pn]={'originalLeafStreams':streams(reader.pages[pn-1]),'originalCombinedDecodedSha256BeforeOperationsParse':sha(original_decoded),'originalCombinedDecodedBytesBeforeOperationsParse':len(original_decoded),'expectedOperationsSemanticSha256':sha(jb(expected_ops[pn]))}; dest=ContentStream(None,writer); dest.operations=after; writer.pages[pn-1].replace_contents(dest)
        pdf=OUT/'static-drafts'/key/'lesson.pdf'; saved=io.BytesIO(); writer.write(saved); write(pdf,saved.getvalue())
        new=PdfReader(io.BytesIO(read(pdf))); need(len(new.pages)==len(reader.pages),'PDF page count'); need(sem({k:v for k,v in reader.trailer['/Root'].items() if k!='/Pages'})==sem({k:v for k,v in new.trailer['/Root'].items() if k!='/Pages'}),'catalog Names/media/other entries drift')
        for pn,(a,c) in enumerate(zip(reader.pages,new.pages),1):
            need(core_page(a)==core_page(c),'page boxes/native/resources/fonts/annots/media drift '+str(pn)); need(annotation_page_links(reader,a)==annotation_page_links(new,c),'annotation page ownership drift'); need(a.extract_text()==c.extract_text(),'native PDF text changed')
            if pn in target: need(operations(ContentStream(c.get_contents(),new).operations)==expected_ops[pn],'saved target operator stream differs beyond exact point y edits')
            else: need(streams(a)==streams(c),'non-target raw/decoded Contents changed '+str(pn))
        outputs.append({'key':key,'pdf':{'path':str(pdf),'sha256':sha(read(pdf))},'changedPdfPages':list(target),'targetStreamEvidence':target_stream_evidence,'targetContentsReserializedNotOriginalRawBytes':True,'nonTargetPdfNativeResourceAnnotsNamesMediaPreserved':True})
    need([r['key'] for r in outputs]==list(SCOPE),'actual three PDF outputs'); finish(); write(OUT/'STATIC_DRAFT_STRUCTURAL_REPORT_NOT_READY.json',jb({'schemaVersion':1,'kind':'partial_static_spring_center_drafts_not_ready','outputs':outputs,'sourceReady':False,'publicationReady':False,'visualVerified':False,'fractionChanged':False,'dynamicChanged':False,'unresolved':['B01_p23_fraction_hard_break','spring_energy_dynamic_geometry_and_wall_cleanup'],'actualCandidateVisualReviewRequired':True,'limits':['Exact static y edits only; not a complete three-lesson repair.','No visual/clip-clearance/pixel/glyph-fit verdict.','Artifact Tool authored intermediary and original-package graft are separate retained artifacts.']})); finish(); print(json.dumps({'staticDraftsCreated':len(outputs),'verifiedPackageKeys':[r['key'] for r in outputs],'sourceReady':False}))
if __name__=='__main__':
    need(len(sys.argv)==2 and sys.argv[1] in ['prepare','validate-plan','assemble-ppt','assemble-pdf'],'fixed internal static stages only')
    {'prepare':prepare,'validate-plan':validate_plan,'assemble-ppt':assemble_ppt,'assemble-pdf':assemble_pdf}[sys.argv[1]]()


