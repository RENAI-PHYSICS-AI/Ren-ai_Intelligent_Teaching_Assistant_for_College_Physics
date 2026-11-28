"""Private preservation-first spring alignment repair; NEVER publishes.

prepare freezes current source, makes exact SVG coordinate-only candidates and
Office SVG donors. assemble grafts only approved media parts and edits only the
matching PDF polylines. report verifies candidate bytes and preservation proofs.
"""
from __future__ import annotations
import argparse
from collections import Counter
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import posixpath
import shutil
import subprocess
import zipfile
from lxml import etree as E
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, FloatObject, IndirectObject, StreamObject

W = Path("tmp/physics_video_spring5_repair_20261023").resolve()
VOICE = Path("tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson05").resolve()
CORE = ["lesson.md", "lesson.pdf", "lesson.pptx", "逐字稿.md", "逐字稿.pdf"]
SPECS = [
    {"page": 20, "asset": "slide-18-question.svg", "endpointX": 750, "deltaY": 42.5},
    {"page": 21, "asset": "slide-18.svg", "endpointX": 405, "deltaY": 2.5},
    {"page": 23, "asset": "slide-20-question.svg", "endpointX": 750, "deltaY": 42.5},
    {"page": 24, "asset": "slide-20.svg", "endpointX": 505, "deltaY": -2.5},
]
NS = {"s": "http://www.w3.org/2000/svg", "p": "http://schemas.openxmlformats.org/presentationml/2006/main", "a": "http://schemas.openxmlformats.org/drawingml/2006/main", "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships", "asvg": "http://schemas.microsoft.com/office/drawing/2016/SVG/main"}

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def digest(b): return hashlib.sha256(b).hexdigest()
def load(p): return json.loads(Path(p).read_text(encoding="utf-8"))
def save(p, value):
    p = Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
def coords(value): return [tuple(map(float, p.split(","))) for p in value.split()]
def same_points(a, b): return len(a) == len(b) and all(abs(x-y) < 1e-6 for p, q in zip(a, b) for x, y in zip(p, q))
def put_new(p, data):
    p = Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists():
        assert p.read_bytes() == data, f"Refusing to overwrite differing private candidate: {p}"
    else:
        with p.open("xb") as f: f.write(data)
def assert_baseline():
    b = load(W/"baseline_manifest.json")
    for f in b["files"]:
        assert sha(f["source"]) == f["sha256"], f"Public source changed: {f['source']}"
        assert sha(W/"baseline"/f["relative"]) == f["sha256"]
    return b
def package_part(slide_part, target):
    return target.lstrip("/") if target.startswith("/") else posixpath.normpath(posixpath.join(posixpath.dirname(slide_part), target))

def prepare():
    W.mkdir(parents=True, exist_ok=True)
    spec = load(VOICE/"script.json"); lesson = Path(spec["sourceLessonPath"]).parent
    assert lesson.name.startswith("05_") and spec["lessonNo"] == 5
    old = load(VOICE/"source_hashes.json")
    names = CORE + ["assets/"+s["asset"] for s in SPECS]
    files = []
    for name in names:
        src = lesson/name
        if name in old: assert sha(src) == old[name]["sha256"]
        dst = W/"baseline"/name
        put_new(dst, src.read_bytes())
        files.append({"relative": name, "source": str(src), "sha256": sha(src)})
    generator = Path("tools/prepare_physics_question_scenes.mjs").resolve()
    put_new(W/"baseline_code"/generator.name, generator.read_bytes())
    baseline = {"publicRoot": str(lesson), "changedPages": [20,21,23,24], "files": files, "originalGeneratorSha256": sha(generator)}
    save(W/"baseline_manifest.json", baseline)
    save(W/"baseline.json", baseline)
    plan = deepcopy(SPECS)
    with zipfile.ZipFile(W/"baseline/lesson.pptx") as z:
        for s in plan:
            data = (W/"baseline/assets"/s["asset"]).read_bytes(); root = E.fromstring(data)
            springs = [n for n in root.xpath("//*[local-name()='polyline']") if n.get("stroke") == "#20c9d8" and coords(n.get("points", "")) and abs(coords(n.get("points"))[-1][0] - s["endpointX"]) < 1e-6]
            assert len(springs) == 1, s
            spring = springs[0]; points = coords(spring.get("points"))
            blocks = [n for n in root.xpath("//*[local-name()='rect']") if n.get("stroke") == "#20c9d8" and abs(float(n.get("x", "-999")) - s["endpointX"]) < 1e-6 and float(n.get("y")) <= points[-1][1] <= float(n.get("y")) + float(n.get("height"))]
            assert len(blocks) == 1
            block = blocks[0]; center = float(block.get("y")) + float(block.get("height"))/2
            assert abs(points[-1][1] + s["deltaY"] - center) < 1e-9
            new_points = [(x, y+s["deltaY"]) for x, y in points]
            new = " ".join(f"{x:g},{y:g}" for x,y in new_points)
            token = ('points="' + spring.get("points") + '"').encode()
            assert data.count(token) == 1
            fixed = data.replace(token, ('points="'+new+'"').encode(), 1)
            put_new(W/"candidate/assets"/s["asset"], fixed)
            slide = f"ppt/slides/slide{s['page']}.xml"
            rels = E.fromstring(z.read(f"ppt/slides/_rels/slide{s['page']}.xml.rels")); relmap = {r.get("Id"): package_part(slide,r.get("Target")) for r in rels}
            matches = []
            for pic in E.fromstring(z.read(slide)).findall(".//p:pic",NS):
                svg = pic.find(".//asvg:svgBlip",NS)
                if svg is None: continue
                svg_part = relmap[svg.get("{"+NS["r"]+"}embed")]
                office = z.read(svg_part); er = E.fromstring(office)
                candidates = [n for n in er.xpath("//*[local-name()='polyline']") if same_points(coords(n.get("points","")),points)]
                if not candidates: continue
                assert len(candidates) == 1
                blip = pic.find("p:blipFill/a:blip",NS); png_part = relmap[blip.get("{"+NS["r"]+"}embed")]
                xf = pic.find("p:spPr/a:xfrm",NS)
                matches.append((svg_part,png_part,office,candidates[0],xf))
            assert len(matches) == 1, (s,matches)
            svg_part,png_part,office,poly,xf = matches[0]
            old_token = ('points="'+poly.get("points")+'"').encode(); assert office.count(old_token) == 1
            put_new(W/"office"/s["asset"],office.replace(old_token,('points="'+new+'"').encode(),1))
            off=xf.find("a:off",NS); ext=xf.find("a:ext",NS)
            s.update(originalPoints=points,finalPoints=new_points,blockCenterY=center,svgPart=svg_part,pngPart=png_part,svgSha256=digest(fixed),officeSha256=sha(W/"office"/s["asset"]),framePx={"left":int(off.get("x"))/9525,"top":int(off.get("y"))/9525,"width":int(ext.get("cx"))/9525,"height":int(ext.get("cy"))/9525})
    save(W/"geometry_plan.json",{"passed":True,"specs":plan,"onlyPointYTranslation":True,"keptDetachedReleaseSpringUnchanged":True})
    assert_baseline()
    print(json.dumps({"status":"prepared_private_candidates","work":str(W),"specs":plan},ensure_ascii=False))

def video_facts(reader):
    facts=[]
    for pi,page in enumerate(reader.pages,1):
        for ref in page.get("/Annots",[]):
            a=ref.get_object()
            if a.get("/Subtype")!="/RichMedia": continue
            f=a["/RichMediaContent"]["/Configurations"][0]["/Instances"][0]["/Asset"]
            facts.append({"page":pi,"filename":str(f["/F"]),"sha256":digest(f["/EF"]["/F"].get_data()),"rect":[float(x) for x in a["/Rect"]],"appearance":digest(a["/AP"]["/N"].get_data()),"activation":str(a["/RichMediaSettings"]["/Activation"]["/Condition"]),"deactivation":str(a["/RichMediaSettings"]["/Deactivation"]["/Condition"])})
    return facts
def stream_graph(value):
    seen=set(); result=Counter()
    def visit(obj):
        if isinstance(obj,IndirectObject):
            key=(id(obj.pdf),obj.idnum,obj.generation)
            if key in seen:return
            seen.add(key);obj=obj.get_object()
        if isinstance(obj,StreamObject): result[digest(obj.get_data())]+=1
        if isinstance(obj,dict):
            for k,v in obj.items():
                if str(k) not in ["/Parent","/P"]:visit(v)
        elif isinstance(obj,(list,tuple)):
            for v in obj:visit(v)
    visit(value);return result
def pdf_attachments(reader):
    return {str(k):[digest(b) for b in v] for k,v in reader.attachments.items()}

def assemble():
    assert_baseline(); plan=load(W/"geometry_plan.json")["specs"]
    original=W/"baseline/lesson.pptx"; out=W/"candidate/lesson.pptx"
    assert not out.exists()
    with zipfile.ZipFile(original) as z:
        infos=z.infolist(); parts={n:z.read(n) for n in z.namelist()}
    for s in plan:
        parts[s["svgPart"]]=(W/"office"/s["asset"]).read_bytes()
        parts[s["pngPart"]]=(W/"fallback"/s["asset"].replace(".svg",".png")).read_bytes()
    with zipfile.ZipFile(out,"x",compression=zipfile.ZIP_DEFLATED) as z:
        for i in infos:z.writestr(i,parts[i.filename])
    with zipfile.ZipFile(original) as a,zipfile.ZipFile(out) as b:
        assert a.namelist()==b.namelist()
        changed=[n for n in a.namelist() if a.read(n)!=b.read(n)]
        assert set(changed)=={s[k] for s in plan for k in ["svgPart","pngPart"]}
        notes=[n for n in a.namelist() if n.startswith("ppt/notesSlides/")]
        assert all(a.read(n)==b.read(n) for n in notes)
        movies=[n for n in a.namelist() if n.lower().endswith((".mp4",".webm",".avi"))]
        assert all(a.read(n)==b.read(n) for n in movies)
    reader=PdfReader(W/"baseline/lesson.pdf"); writer=PdfWriter();writer.clone_document_from_reader(reader)
    assert len(reader.pages)==30
    changes=[]
    for s in plan:
        page=writer.pages[s["page"]-1]; cs=ContentStream(page.get_contents(),writer); before=deepcopy(cs.operations); pts=s["originalPoints"]; found=[]
        for i,(args,op) in enumerate(cs.operations):
            if op!=b"m" or len(args)!=2:continue
            run=cs.operations[i:i+len(pts)]
            if len(run)==len(pts) and all(op2==(b"m" if j==0 else b"l") and len(a)==2 and all(abs(float(a[k])-p[k])<1e-3 for k in [0,1]) for j,((a,op2),p) in enumerate(zip(run,pts))) and cs.operations[i+len(pts)][1]==b"S":found.append(i)
        assert len(found)==1,(s["page"],found)
        start=found[0]
        for i in range(start,start+len(pts)):cs.operations[i][0][1]=FloatObject(float(cs.operations[i][0][1])+s["deltaY"])
        assert len(before)==len(cs.operations)
        for i,(b,a) in enumerate(zip(before,cs.operations)):
            if start<=i<start+len(pts):
                assert b[1]==a[1] and b[0][0]==a[0][0] and abs(float(a[0][1])-float(b[0][1])-s["deltaY"])<1e-8
            else: assert a==b
        page.replace_contents(cs)
        changes.append({"page":s["page"],"firstOperation":start,"points":len(pts),"deltaY":s["deltaY"],"otherOperationsIdentical":True})
    pdf=W/"candidate/lesson.pdf"
    with pdf.open("xb") as f:writer.write(f)
    after=PdfReader(pdf)
    assert len(after.pages)==30 and video_facts(reader)==video_facts(after)
    assert pdf_attachments(reader)==pdf_attachments(after)
    unaffected=[]
    for i,(a,b) in enumerate(zip(reader.pages,after.pages),1):
        assert a.extract_text()==b.extract_text(),f"PDF text changed on {i}"
        assert stream_graph(a.get("/Resources",{}))==stream_graph(b.get("/Resources",{})),f"PDF resources changed on {i}"
        assert stream_graph(a.get("/Annots",[]))==stream_graph(b.get("/Annots",[])),f"PDF annotations changed on {i}"
        if i not in [20,21,23,24]:
            assert a.get_contents().get_data()==b.get_contents().get_data(),i;unaffected.append(i)
    assert_baseline()
    save(W/"assembly_report.json",{"passed":True,"status":"private_candidate_not_published","changedPages":[20,21,23,24],"pptxChangedParts":changed,"pptxAllOtherPartsByteIdentical":True,"pptxNotesByteIdentical":True,"pptxMoviePartsByteIdentical":True,"pdfChanges":changes,"pdfUnaffectedPageContentByteIdentical":unaffected,"pdfAllPageTextIdentical":True,"pdfAllPageResourceStreamsIdentical":True,"pdfAllAnnotationStreamsIdentical":True,"pdfVideosExactlyPreserved":video_facts(after),"pdfAttachmentsExactlyPreserved":pdf_attachments(after),"candidatePptxSha256":sha(out),"candidatePdfSha256":sha(pdf)})
    print(json.dumps({"passed":True,"candidatePptx":str(out),"candidatePdf":str(pdf),"changedParts":changed,"changedPages":[20,21,23,24]}))

def report():
    b=assert_baseline(); assembly=load(W/"assembly_report.json");finalizer=load(W/"qa/finalizer.json")
    assert assembly["passed"] and finalizer["firstPartyImport"]["passed"]
    final=W/"final/lesson.pptx"; assert sha(final)==sha(W/"candidate/lesson.pptx")==finalizer["finalSha256"]
    changed=["lesson.pptx","lesson.pdf"]+["assets/"+s["asset"] for s in SPECS]
    files=[]
    for name in changed:
        src=final if name=="lesson.pptx" else W/"candidate"/name
        baseline=next(f for f in b["files"] if f["relative"]==name)
        files.append({"relative":name,"path":str(src),"beforeSha256":baseline["sha256"],"sha256":sha(src),"publicTarget":str(Path(b["publicRoot"])/name)})
    unchanged=[f for f in b["files"] if f["relative"] in ["lesson.md","逐字稿.md","逐字稿.pdf"]]
    generator=Path("tools/prepare_physics_question_scenes.mjs").resolve()
    save(W/"candidate_report.json",{"status":"private_candidate_ready_for_root_visual_review_NOT_PUBLISHED","passed":True,"publicRoot":b["publicRoot"],"changedPages":[20,21,23,24],"files":files,"unchangedCoreFiles":unchanged,"originalSourcesStillUnchanged":True,"generatorCodeChange":{"path":str(generator),"beforeSha256":b["originalGeneratorSha256"],"sha256":sha(generator),"generatorExecuted":False},"assemblyReport":str(W/"assembly_report.json"),"finalizerReport":str(W/"qa/finalizer.json"),"candidatePptx":str(final),"candidatePdf":str(W/"candidate/lesson.pdf"),"actualRootVisualReviewRequired":True,"publicWritesPerformed":False})
    print(json.dumps({"passed":True,"status":"private_only","report":str(W/"candidate_report.json"),"files":files},ensure_ascii=False))

def render_pdf():
    """Render-only verification through bundled Poppler, no image drawing."""
    from PIL import Image, ImageChops
    pp=Path("C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe")
    for label,pdf in [("pdf-before",W/"baseline/lesson.pdf"),("pdf-after",W/"candidate/lesson.pdf")]:
        out=W/"qa"/label;out.mkdir(parents=True,exist_ok=True)
        subprocess.run([str(pp),"-png","-scale-to-x","1920","-scale-to-y","1080",str(pdf),str(out/"page")],check=True,capture_output=True)
    unchanged=[];changes=[]
    for n in range(1,31):
        name=f"page-{n:02d}.png";a=Image.open(W/"qa/pdf-before"/name).convert("RGB");b=Image.open(W/"qa/pdf-after"/name).convert("RGB")
        assert a.size==b.size==(1920,1080)
        box=ImageChops.difference(a,b).getbbox()
        if n not in [20,21,23,24]:assert box is None,n;unchanged.append(n)
        else:assert box is not None,n;changes.append({"page":n,"changedPixelBoundingBox":box,"before":str(W/"qa/pdf-before"/name),"after":str(W/"qa/pdf-after"/name)})
    save(W/"qa/pdf_render_preservation.json",{"passed":True,"allCandidatePdfPagesRendered":30,"unchangedPagesPixelIdentical":unchanged,"changedPages":changes})
    print(json.dumps({"phase":"pdf_render_verified","unchangedPages":len(unchanged),"changedPages":changes}))

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("phase",choices=["prepare","assemble","render-pdf","report"]);args=ap.parse_args()
    {"prepare":prepare,"assemble":assemble,"render-pdf":render_pdf,"report":report}[args.phase]()
