"""UNUSED fixed private combination; only an explicit parent invocation writes.

No native donor author, renderer, source writer, model, or publication action.
The actual Artifact Tool donor is pinned provenance, not an adopted whole deck.
"""
from copy import copy
import hashlib
import importlib.util
from io import BytesIO
import json
import os
from pathlib import Path
import sys
from zipfile import ZipFile
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject

REPO = Path(__file__).absolute().parents[1]
TOOLS = REPO / 'tools'
M = REPO / 'tmp/physics_courseware_layout_revision_20261024'
BASE = M / 'amendments/SPRING_CENTER_THREE_20261026'
OUT = BASE / 'fraction-static-combined-attempt-001'
DONOR_ROOT = BASE / 'fraction-native-donor-attempt-001'
ORIGINAL_PPT = BASE / 'backup-attempt-001/copy-a/dawub-01/materials/lesson.pptx'
CURRENT_PPT = BASE / 'static-draft-attempt-004/static-drafts/dawub-01/lesson.pptx'
CURRENT_PDF = BASE / 'static-pdf-exact-numbers-attempt-001/dawub-01.pdf'
FRACTION = TOOLS / 'support_b01_p23_native_fraction_reflow_v2.py'
BASE_SUPPORT = TOOLS / 'author_physics_spring_center_static_support_v5.py'
MAIN = TOOLS / 'combine_b01_p23_native_fraction.mjs'
PINS = {
    ORIGINAL_PPT: 'f21243c00f474846311a7e9d89f20044b40716fe7ab62917991f68d1f842ca96',
    CURRENT_PPT: 'b31f497537645600b7a8dd4ffacb986e3647d11f4889cb5711ffd897d5de131c',
    CURRENT_PDF: '144f1434ea19359ef52e490d50587a716547fdd1ed410663cb17eb81d726bf86',
    DONOR_ROOT / 'artifact-tool-donor.pptx': 'cff3879b86378cd2f7e17fef81421d6e245adcdeb296b0bdf474d0ceb6fe468d',
    DONOR_ROOT / 'ACTUAL_NATIVE_DONOR_NOT_READY.json': '166b743296e595aef6025ded05f646619446117b2bf6264a9c09f7d0d67e854a',
    BASE / 'static-draft-attempt-004/PPT_STATIC_DRAFT_NOT_READY.json': '15ea850489178bf1fb210328b68215753738ca088f14a4cdc1f1e126b0ff14e9',
    BASE / 'static-pdf-exact-numbers-attempt-001/PDF_STATIC_EXACT_NUMBERS_NOT_READY.json': '9a070117b5a1c5fbf773654dba91918ba2b6456c77e30c32ea0d6df325b00850',
    BASE / 'static-draft-attempt-004/static_plan.json': 'd8fe8d55e4cbc9911dc1840081b949d1c896b270be6344c69d8362e8328b56f3',
    BASE / 'static-draft-attempt-004/operation.json': '3fee0cd2a94e34ee42474ad25220ba2aab8793cd12f11c3afe6a53c67c882273',
    FRACTION: '9c5d7554da2869035cb390ab54beb2da4ad7e96e1f87ceae73e2378ec869e52c',
    BASE_SUPPORT: 'b07cd8b5dd3566c500f78e98c77b5f5d913d96739b1c9310de6670d81c2eba78',
    TOOLS / 'author_b01_p23_fraction_native_donor.mjs': '752a3fa6ebfa55637acc1acd7d093aeb0fcc9ea17295fe3e8d7a4deb25e5f30c',
    M / 'design/B01_P23_NATIVE_FRACTION_REFLOW_READONLY_PLAN_ROOT_20261026_001.json': 'a37802edc20962472f5874890589dbafdeb0e713765f931ef2ba73a05dcea860',
}
DONOR_EVIDENCE = [ORIGINAL_PPT, FRACTION,
    M / 'design/B01_P23_NATIVE_FRACTION_REFLOW_READONLY_PLAN_ROOT_20261026_001.json',
    TOOLS / 'author_b01_p23_fraction_native_donor.mjs',
    *[DONOR_ROOT / n for n in ['before-native.png', 'before-inspect.json',
        'after-inspect.json', 'after-native.png', 'artifact-tool-donor.pptx',
        'artifact-tool-donor.pptx.inspect.ndjson']]]

def need(v, message):
    if not v: raise ValueError('B01 fraction combination: ' + message)

def sha(b): return hashlib.sha256(b).hexdigest()

class Reader:
    """Only fixed materials/tools and exact outputs; finite identity observations."""
    def __init__(self): self.files, self.dirs = {}, {}
    def directory(self, p):
        s = p.lstat()
        expected = p if p == TOOLS else Path('D:/gittemp/仁爱大学物理智能助教/tmp') / p.relative_to(REPO / 'tmp')
        need(p.is_dir() and not p.is_symlink() and p.resolve() == expected, 'directory alias')
        r = (str(p.resolve()), s.st_dev, s.st_ino)
        need(p not in self.dirs or self.dirs[p] == r, 'directory identity drift')
        self.dirs[p] = r
    def parents(self, p):
        if p.parent == TOOLS: self.directory(TOOLS); return
        need(p.is_relative_to(M), 'outside fixed material root')
        self.directory(M)
        q = M
        for n in p.parent.relative_to(M).parts: q /= n; self.directory(q)
    def read(self, p, h=None):
        need(p in PINS or p in DONOR_EVIDENCE or p in [Path(__file__).absolute(), MAIN,
            OUT / 'operation.json', OUT / 'grafted/lesson.pptx', OUT / 'final/lesson.pdf'], 'unapproved input/output')
        self.parents(p)
        def identity():
            s=p.lstat(); need(p.is_file() and not p.is_symlink() and s.st_nlink == 1, 'file alias/hardlink')
            need(p.resolve() == p.parent.resolve() / p.name, 'file physical path')
            return (str(p.resolve()), s.st_dev, s.st_ino, s.st_size, s.st_nlink, s.st_mtime_ns)
        a=identity(); b=p.read_bytes(); need(identity() == a and len(b) == a[3], 'file read drift')
        r=(*a, sha(b)); need(h is None or r[-1] == h, 'fixed raw SHA')
        need(p not in self.files or self.files[p] == r, 'file identity/hash drift')
        self.files[p]=r; return b
    def finish(self):
        for p,r in list(self.files.items()): self.read(p,r[-1])
        for p in list(self.dirs): self.directory(p)

def load_module(reader, p, name):
    reader.read(p, PINS[p]); spec=importlib.util.spec_from_file_location(name,p)
    module=importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    reader.read(p,PINS[p]); return module

def graft_zip(current, part, replacement):
    """RAM only; untouched package member payloads and ZIP metadata stay exact."""
    with ZipFile(BytesIO(current)) as before:
        infos=before.infolist(); names=[i.filename for i in infos]
        need(len(names)==len(set(names)) and names.count(part)==1, 'duplicate/missing ZIP part')
        payloads={i.filename:before.read(i.filename) for i in infos}
        signatures=[(i.header_offset,i.CRC,i.file_size,i.compress_size) for i in infos]
        target=BytesIO()
        with ZipFile(target,'w') as after:
            after.comment=before.comment
            for info in infos: after.writestr(copy(info),replacement if info.filename==part else payloads[info.filename])
        need(signatures==[(i.header_offset,i.CRC,i.file_size,i.compress_size) for i in infos], 'source ZipInfo mutated')
        need(all(before.read(n)==payloads[n] for n in names), 'source ZIP no longer readable')
    result=target.getvalue()
    verify_zip(current,result,part,replacement)
    return result

def verify_zip(current, result, part, replacement):
    with ZipFile(BytesIO(current)) as a, ZipFile(BytesIO(result)) as b:
        need(a.namelist()==b.namelist() and len(set(b.namelist()))==len(b.namelist()) and a.comment==b.comment, 'ZIP names/order/comment drift')
        metadata=('filename','date_time','compress_type','comment','extra','create_system','create_version','extract_version','flag_bits','volume','internal_attr','external_attr')
        for x,y in zip(a.infolist(),b.infolist()):
            need(all(getattr(x,k)==getattr(y,k) for k in metadata), 'ZIP member metadata drift')
            need(b.read(y.filename)==(replacement if x.filename==part else a.read(x.filename)), 'non-target ZIP payload drift')
    return True

def pdf_baseline(base, r):
    return {'catalog':base.sem({k:v for k,v in r.trailer['/Root'].items() if k!='/Pages'}),
        'pages':[{'core':base.core_page(p),'streams':base.streams(p),'native':p.extract_text(),
            'annotationPages':base.annotation_page_links(r,p)} for p in r.pages]}

def verify_pdf(base, original, result, expected):
    a=PdfReader(BytesIO(original)); b=PdfReader(BytesIO(result)); need(len(a.pages)==len(b.pages)==25, '25-page PDF required')
    prior=pdf_baseline(base,a)
    need(prior['catalog']==base.sem({k:v for k,v in b.trailer['/Root'].items() if k!='/Pages'}), 'catalog/Names/media drift')
    for pn,p in enumerate(b.pages,1):
        old=prior['pages'][pn-1]
        need(old['core']==base.core_page(p) and old['annotationPages']==base.annotation_page_links(b,p), 'page Resources/fonts/boxes/Annots/ownership drift')
        if pn==23:
            c=p.raw_get('/Contents'); need(c.get_object().get_data()==expected, 'saved p23 raw decoded bytes drift')
            need([i+1 for i,q in enumerate(b.pages) if q.raw_get('/Contents')==c]==[23], 'p23 Contents shared')
            need(old['native'].replace('\n','')==p.extract_text().replace('\n',''), 'visible native text concatenation drift')
        else: need(old['streams']==base.streams(p) and old['native']==p.extract_text(), 'other24 raw/decoded Contents/native drift')
    return {'all25PageResourcesFontsBoxesAnnotationsAndOwnersPreserved':True,
        'catalogNamesAndEmbeddedMediaPreserved':True,'other24PagesRawDecodedContentsNativePreserved':True,
        'p23DecodedBytes':len(expected),'p23DecodedSha256':sha(expected), 'sameVisibleTextIgnoringOnlyLinefeeds':True}

def qualify():
    io=Reader(); raw={p:io.read(p,h) for p,h in PINS.items()}
    fraction=load_module(io,FRACTION,'fixed_fraction'); base=load_module(io,BASE_SUPPORT,'fixed_static_proofs')
    receipt=json.loads(raw[DONOR_ROOT/'ACTUAL_NATIVE_DONOR_NOT_READY.json'])
    need(receipt['kind']=='actual_artifact_tool_native_fraction_donor_not_source_ready' and receipt['displayPage']==23
        and receipt['anchor']=='sh/p4z6tcri' and receipt['oldLines']==list(fraction.OLD_LINES)
        and receipt['newLines']==list(fraction.NEW_LINES) and receipt['onlyNativeTextRangesEdited'] is True
        and receipt['originalFacadePropertiesPreserved'] is True
        and all(receipt[k] is False for k in ['sourceReady','publicationReady','visualVerified']), 'actual donor receipt contract')
    need([Path(r['path']) for r in receipt['evidence']]==DONOR_EVIDENCE,'exact ten donor evidence refs')
    for r in receipt['evidence']: need(len(io.read(Path(r['path']),r['sha256']))==r['bytes'], 'donor evidence bytes')
    need(receipt['authorTool']['sha256']==PINS[TOOLS/'author_b01_p23_fraction_native_donor.mjs']
        and Path(receipt['authorTool']['path'])==TOOLS/'author_b01_p23_fraction_native_donor.mjs'
        and Path(receipt['donor']['path'])==DONOR_ROOT/'artifact-tool-donor.pptx'
        and receipt['donor']['sha256']==PINS[DONOR_ROOT/'artifact-tool-donor.pptx'], 'actual donor author/source binding')
    original=fraction.read_fixed_pptx_slide(raw[ORIGINAL_PPT])
    with ZipFile(BytesIO(raw[CURRENT_PPT])) as z:
        need(base.display_slide_parts(z)[22]==fraction.PART and z.read(fraction.PART)==original,'current PPT p23 must remain exact original')
    with ZipFile(BytesIO(raw[DONOR_ROOT/'artifact-tool-donor.pptx'])) as z:
        parts=base.display_slide_parts(z); need(len(parts)==25,'donor true display count'); donor=z.read(parts[22])
    replacement,native_proof=fraction.graft_fixed_artifact_tool_donor_partition(original,donor)
    need(sha(replacement)=='f042a5c0da84bb3f1a17f64ba03d4289b0fe36f7949084f89d22ed863d3867e5','actual strict donor graft bytes')
    r=PdfReader(BytesIO(raw[CURRENT_PDF])); need(len(r.pages)==25,'current PDF count')
    c=r.pages[22].raw_get('/Contents'); need(getattr(c,'idnum',None)==539 and getattr(c,'generation',None)==0
        and [i+1 for i,p in enumerate(r.pages) if p.raw_get('/Contents')==c]==[23],'current p23 unique539:0 ownership')
    changed,pdf_proof=fraction.repartition_fixed_pdf_decoded_stream(c.get_object().get_data())
    need(sha(changed)=='f6755705ac745510f2f18659d3689e798d169a2e176ac22a9c82fb051a1a7aa0','fixed repartition bytes')
    io.finish(); return io,base,raw,replacement,changed,{'nativeGraft':native_proof,'pdfRepartition':pdf_proof}

def write_exact(io,p,b):
    io.parents(p); need(not p.exists() and not p.is_symlink(),'output already exists')
    with p.open('xb') as f: f.write(b); f.flush(); os.fsync(f.fileno())
    need(io.read(p,sha(b))==b,'saved bytes drift')

def main(mode):
    need(mode in ['--validate-only','--write-combined'],'explicit fixed helper mode')
    io,base,raw,replacement,changed,proof=qualify()
    if mode=='--validate-only': return {'qualifiedInMemoryOnly':True,'authorCalled':False,'sourceReady':False}
    job=json.loads(io.read(OUT/'operation.json'))
    need(job['kind']=='b01_p23_native_fraction_private_combination_v1' and job['outputRoot']==str(OUT)
        and job['supportHelper']=={'path':str(Path(__file__).absolute()),'sha256':sha(io.read(Path(__file__).absolute()))}
        and job['authorTool']=={'path':str(MAIN),'sha256':sha(io.read(MAIN))}
        and job['pins']=={str(p):h for p,h in PINS.items()}
        and all(job[k] is False for k in ['sourceReady','publicationReady','visualVerified']), 'fixed parent operation')
    io.finish()
    ppt=graft_zip(raw[CURRENT_PPT],'ppt/slides/slide22.xml',replacement)
    ppt_path=OUT/'grafted/lesson.pptx'; write_exact(io,ppt_path,ppt)
    verify_zip(raw[CURRENT_PPT],io.read(ppt_path), 'ppt/slides/slide22.xml',replacement)
    reader=PdfReader(BytesIO(raw[CURRENT_PDF])); writer=PdfWriter(); writer.clone_document_from_reader(reader)
    stream=DecodedStreamObject(); stream.set_data(changed); writer.pages[22].replace_contents(stream)
    buf=BytesIO(); writer.write(buf); pdf_path=OUT/'final/lesson.pdf'; write_exact(io,pdf_path,buf.getvalue())
    proof['savedPdf']=verify_pdf(base,raw[CURRENT_PDF],io.read(pdf_path),changed)
    io.finish()
    return {'schemaVersion':1,'kind':'b01_fraction_combined_saved_structure_not_ready',
        'outputs':[{'path':str(p),'sha256':sha(io.read(p)),'bytes':p.stat().st_size} for p in [ppt_path,pdf_path]],
        'structure':proof,'fractionChanged':True,'dynamicChanged':False,'sourceReady':False,
        'publicationReady':False,'visualVerified':False,'limits':['Saved structures are not actual combined-candidate render or whole-course acceptance.','Finite before/after byte and identity samples, not an atomic filesystem transaction.']}

if __name__=='__main__':
    need(len(sys.argv)==2,'one fixed mode required'); print(json.dumps(main(sys.argv[1]),ensure_ascii=False))
