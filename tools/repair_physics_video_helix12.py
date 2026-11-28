"""Private, preservation-first lesson12 helix-phase repair; never publishes.

Reflect and uniformly shrink only the existing 360-point yellow curve about
y=585. Derive its scale from the actual red velocity arrow so the first polyline
segment is parallel to it. Preserve all X coordinates, SVG bytes outside this
points attribute, PPTX members and PDF operations outside this curve.
"""
from __future__ import annotations
import argparse
from collections import Counter
from copy import deepcopy
import hashlib
import json
import math
from pathlib import Path
import posixpath
import subprocess
import zipfile
from lxml import etree as E
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, FloatObject, IndirectObject, StreamObject

class PreciseCoordinate(FloatObject):
    """Avoid the library's default six-decimal rounding for changed curve Ys."""
    def write_to_stream(self, stream, encryption_key=None):
        stream.write(format(float(self), ".12f").rstrip("0").rstrip(".").encode("ascii"))

W = Path("tmp/physics_video_helix12_repair_20261023").resolve()
VOICE = Path("tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson12").resolve()
CORE = ["lesson.md", "lesson.pdf", "lesson.pptx", "逐字稿.md", "逐字稿.pdf"]
PAGE, COUNT, ASSET, CENTER = 11, 33, "slide-08.svg", 585.0
NS = {"p": "http://schemas.openxmlformats.org/presentationml/2006/main", "a": "http://schemas.openxmlformats.org/drawingml/2006/main", "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships", "asvg": "http://schemas.microsoft.com/office/drawing/2016/SVG/main"}

def digest(b): return hashlib.sha256(b).hexdigest()
def sha(p): return digest(Path(p).read_bytes())
def load(p): return json.loads(Path(p).read_text(encoding="utf-8"))
def save(p, value):
    p = Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
def put_new(p, data):
    p = Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists():
        assert p.read_bytes() == data, f"Refusing to overwrite differing private file: {p}"
    else:
        with p.open("xb") as f: f.write(data)
def coords(value): return [tuple(map(float, p.split(","))) for p in value.split()]
def same_points(a, b): return len(a) == len(b) and all(abs(x-y) < 1e-6 for p,q in zip(a,b) for x,y in zip(p,q))
def package_part(slide_part, target):
    return target.lstrip("/") if target.startswith("/") else posixpath.normpath(posixpath.join(posixpath.dirname(slide_part), target))
def assert_baseline():
    b = load(W/"baseline_manifest.json")
    for f in b["files"]:
        assert sha(f["source"]) == f["sha256"], f"Public source changed: {f['source']}"
        assert sha(W/"baseline"/f["relative"]) == f["sha256"]
    return b
def curve_from(data):
    root = E.fromstring(data)
    rows = [n for n in root.xpath("//*[local-name()='polyline']") if n.get("stroke") == "#f4c95d" and len(coords(n.get("points", ""))) == 360]
    assert len(rows) == 1, f"Expected exactly one 360-point yellow curve: {len(rows)}"
    return root, rows[0], coords(rows[0].get("points"))
def path_runs(reader, points):
    found = []
    for pn, page in enumerate(reader.pages, 1):
        cs = ContentStream(page.get_contents(), reader)
        for i,(args,op) in enumerate(cs.operations):
            if op != b"m" or len(args) != 2 or any(abs(float(args[k])-points[0][k]) > 1e-3 for k in (0,1)): continue
            run = cs.operations[i:i+len(points)]
            if len(run) == len(points) and all(op2 == (b"m" if j == 0 else b"l") and len(a) == 2 and all(abs(float(a[k])-p[k]) < 1e-3 for k in (0,1)) for j,((a,op2),p) in enumerate(zip(run,points))) and cs.operations[i+len(points)][1] == b"S":
                found.append({"page": pn, "firstOperation": i, "points": len(points), "paintOperator": "S"})
    return found

def prepare():
    W.mkdir(parents=True, exist_ok=True)
    spec = load(VOICE/"script.json"); lesson = Path(spec["sourceLessonPath"]).parent
    assert spec["lessonNo"] == 12 and lesson.name.startswith("12_")
    frozen = load(VOICE/"source_hashes.json")
    files = []
    for name in CORE + ["assets/"+ASSET]:
        src = lesson/name
        if name in frozen: assert sha(src) == frozen[name]["sha256"]
        put_new(W/"baseline"/name, src.read_bytes())
        files.append({"relative":name, "source":str(src), "sha256":sha(src), "bytes":src.stat().st_size})
    baseline = {"publicRoot":str(lesson), "lessonNo":12, "totalPages":COUNT, "changedPages":[PAGE], "files":files}
    save(W/"baseline_manifest.json",baseline)
    save(W/"baseline.json",baseline)
    data = (W/"baseline/assets"/ASSET).read_bytes(); root,poly,points = curve_from(data)
    assert points[:2] == [(300.,585.),(302.8,595.14)] and points[-1] == (1305.2,584.6)
    assert min(y for x,y in points) == 440 and max(y for x,y in points) == 730
    assert (min(y for x,y in points)+max(y for x,y in points))/2 == CENTER
    assert all(points[i+1][0] > points[i][0] for i in range(len(points)-1))
    red = [n for n in root.xpath("//*[local-name()='line']") if n.get("stroke") == "#ff8e83"]
    assert len(red) == 1
    arrow = [(float(red[0].get("x1")),float(red[0].get("y1"))),(float(red[0].get("x2")),float(red[0].get("y2")))]
    assert arrow == [(300.,585.),(535.,390.)]
    first_dx=points[1][0]-points[0][0];first_dy=points[1][1]-points[0][1]
    arrow_dx=arrow[1][0]-arrow[0][0];arrow_dy=arrow[1][1]-arrow[0][1]
    assert first_dx>0 and first_dy>0 and arrow_dx>0 and arrow_dy<0
    scale=-(arrow_dy/arrow_dx)/(first_dy/first_dx)
    assert 0 < scale < 1
    fixed_value = " ".join(f"{x:.12g},{CENTER-scale*(y-CENTER):.12g}" for x,y in points)
    fixed_points = coords(fixed_value)
    assert all(abs(new_y-(CENTER-scale*(old_y-CENTER)))<1e-8 and new_x==old_x for (old_x,old_y),(new_x,new_y) in zip(points,fixed_points))
    token = ('points="'+poly.get("points")+'"').encode(); replacement = ('points="'+fixed_value+'"').encode()
    assert data.count(token) == 1
    fixed = data.replace(token,replacement,1)
    assert fixed.replace(replacement,token,1) == data
    put_new(W/"candidate/assets"/ASSET,fixed)
    assert same_points(curve_from(fixed)[2],fixed_points)
    slide = f"ppt/slides/slide{PAGE}.xml"
    with zipfile.ZipFile(W/"baseline/lesson.pptx") as z:
        rels = E.fromstring(z.read(f"ppt/slides/_rels/slide{PAGE}.xml.rels"))
        rm = {r.get("Id"):package_part(slide,r.get("Target")) for r in rels}
        matches = []
        for pic in E.fromstring(z.read(slide)).findall(".//p:pic",NS):
            svg = pic.find(".//asvg:svgBlip",NS)
            if svg is None: continue
            part = rm[svg.get("{"+NS["r"]+"}embed")]
            office = z.read(part)
            try: office_root,office_poly,office_points = curve_from(office)
            except AssertionError: continue
            if not same_points(office_points,points): continue
            blip = pic.find("p:blipFill/a:blip",NS); png = rm[blip.get("{"+NS["r"]+"}embed")]
            xf = pic.find("p:spPr/a:xfrm",NS); off=xf.find("a:off",NS);ext=xf.find("a:ext",NS)
            matches.append((part,png,office,office_poly,{"left":int(off.get("x"))/9525,"top":int(off.get("y"))/9525,"width":int(ext.get("cx"))/9525,"height":int(ext.get("cy"))/9525}))
        assert len(matches) == 1
        svg_part,png_part,office,office_poly,frame = matches[0]
        assert svg_part == "ppt/media/image8.svg" and png_part == "ppt/media/image22.png"
        references = {part:[n for n in z.namelist() if n.endswith(".rels") and part.rsplit("/",1)[1].encode() in z.read(n)] for part in (svg_part,png_part)}
        assert all(v == ["ppt/slides/_rels/slide11.xml.rels"] for v in references.values())
        oldtoken = ('points="'+office_poly.get("points")+'"').encode(); assert office.count(oldtoken) == 1
        newoffice = office.replace(oldtoken,replacement,1); assert newoffice.replace(replacement,oldtoken,1) == office
        put_new(W/"office"/ASSET,newoffice)
        media_hashes = {p:{"sha256":digest(z.read(p)),"bytes":len(z.read(p))} for p in (svg_part,png_part)}
    reader=PdfReader(W/"baseline/lesson.pdf"); assert len(reader.pages) == COUNT
    pdf_runs=path_runs(reader,points); assert pdf_runs == [{"page":11,"firstOperation":677,"points":360,"paintOperator":"S"}],pdf_runs
    pdf_ops=ContentStream(reader.pages[PAGE-1].get_contents(),reader).operations
    pdf_points=[tuple(float(v) for v in args) for args,op in pdf_ops[677:677+360]]
    pdf_arrow_matches=[]
    for i,(args,op) in enumerate(pdf_ops[:-2]):
        args2,op2=pdf_ops[i+1]
        if op==b"m" and op2==b"l" and pdf_ops[i+2][1]==b"S" and len(args)==len(args2)==2:
            ends=[tuple(float(v) for v in args),tuple(float(v) for v in args2)]
            if same_points(ends,arrow):pdf_arrow_matches.append((i,ends))
    assert len(pdf_arrow_matches)==1 and pdf_arrow_matches[0][0]==1044
    pdf_arrow=pdf_arrow_matches[0][1]
    pdf_scale=-((pdf_arrow[1][1]-pdf_arrow[0][1])/(pdf_arrow[1][0]-pdf_arrow[0][0]))/((pdf_points[1][1]-pdf_points[0][1])/(pdf_points[1][0]-pdf_points[0][0]))
    pdf_fixed=[(x,CENTER-pdf_scale*(y-CENTER)) for x,y in pdf_points]
    pdf_geometry={"originalFirstSegment":pdf_points[:2],"redVelocityArrow":pdf_arrow,"redArrowOperation":1044,"k_pdf":pdf_scale,"k_svg":scale,"kDifference":pdf_scale-scale,"sourceVsPdfMaxCoordinateDifference":max(abs(a-b) for xy,p in zip(pdf_points,points) for a,b in zip(xy,p)),"explanation":"The original PDF curve has float32-rounded coordinates. PDF derives its own constant Y projection factor from its actual first segment and actual red arrow, preserving its original X coordinates exactly.","originalHalfAmplitude":(max(y for x,y in pdf_points)-min(y for x,y in pdf_points))/2,"newHalfAmplitude":(max(y for x,y in pdf_fixed)-min(y for x,y in pdf_fixed))/2,"centerY":CENTER,"centerStartPeriodPreserved":True,"newFirstSegment":pdf_fixed[:2],"initialSegmentParallelToActualPdfRedArrow":True}
    curve_slope=(fixed_points[1][1]-fixed_points[0][1])/(fixed_points[1][0]-fixed_points[0][0])
    arrow_slope=(arrow[1][1]-arrow[0][1])/(arrow[1][0]-arrow[0][0])
    assert abs(curve_slope-arrow_slope)<1e-8
    parallel_error=(fixed_points[1][0]-fixed_points[0][0])*arrow_dy-(fixed_points[1][1]-fixed_points[0][1])*arrow_dx
    assert abs(parallel_error)<1e-6
    plan={"passed":True,"onlyExistingCurveYReflectionAndConstantScale":True,"centerY":CENTER,"scaleY":scale,"totalPages":COUNT,"changedPages":[PAGE],"specs":[{"page":PAGE,"asset":ASSET,"svgPart":svg_part,"pngPart":png_part,"framePx":frame,"originalPoints":points,"finalPoints":fixed_points,"redArrowUnchanged":arrow,"sourceAssetBeforeSha256":digest(data),"sourceAssetAfterSha256":digest(fixed),"officeSvgBeforeSha256":digest(office),"officeSvgAfterSha256":digest(newoffice),"mediaBefore":media_hashes,"references":references,"pdfRuns":pdf_runs,"originalPdfPoints":pdf_points,"finalPdfPoints":pdf_fixed,"pdfScaleY":pdf_scale,"pdfRedArrow":pdf_arrow}],"pdfGeometryAudit":pdf_geometry,"geometryAudit":{"pointCount":len(points),"xUnchanged":True,"fullPathSameConstantTransform":True,"formula":"newY = 585 - k*(oldY - 585)","k":scale,"kDerivation":"-(redArrowDy/redArrowDx)/(oldFirstSegmentDy/oldFirstSegmentDx)","oldYRange":[440,730],"newYRange":[min(y for x,y in fixed_points),max(y for x,y in fixed_points)],"oldHalfAmplitude":145,"newHalfAmplitude":145*scale,"centerYUnchanged":True,"firstPointUnchanged":fixed_points[0]==points[0],"xPeriodAndPitchUnchanged":True,"firstSegmentOld":points[:2],"firstSegmentNew":fixed_points[:2],"initialDirectionQuadrantNowMatchesRedArrow":True,"initialCurveSlopeAfter":curve_slope,"redArrowSlope":arrow_slope,"initialPolylineSegmentParallelToRedArrow":True,"parallelDeterminantAfterRounding":parallel_error,"parallelDeterminantTolerance":1e-6,"scopeCaveat":"This is a geometric projection schematic. Only the curve Y projection is uniformly reflected and scaled. The initial polyline segment is parallel to the existing red velocity arrow within the recorded rounding tolerance; the center, start, all X coordinates, X period and pitch labels remain unchanged. No physical radius value is changed or newly asserted."}}
    save(W/"geometry_plan.json",plan);assert_baseline()
    print(json.dumps({"status":"prepared_private_candidate_not_published","work":str(W),"page":PAGE,"parts":[svg_part,png_part],"framePx":frame,"geometryAudit":plan["geometryAudit"]},ensure_ascii=False))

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
    seen=set();result=Counter()
    def visit(obj):
        if isinstance(obj,IndirectObject):
            key=(id(obj.pdf),obj.idnum,obj.generation)
            if key in seen:return
            seen.add(key);obj=obj.get_object()
        if isinstance(obj,StreamObject):result[digest(obj.get_data())]+=1
        if isinstance(obj,dict):
            for k,v in obj.items():
                if str(k) not in ("/Parent","/P"):visit(v)
        elif isinstance(obj,(list,tuple)):
            for v in obj:visit(v)
    visit(value);return result
def attachments(reader):return {str(k):[digest(b) for b in v] for k,v in reader.attachments.items()}

def assemble():
    assert_baseline();plan=load(W/"geometry_plan.json");s=plan["specs"][0]
    original=W/"baseline/lesson.pptx";out=W/"candidate/lesson.pptx"
    assert load(W/"author/authoring_receipt.json")["passed"]
    with zipfile.ZipFile(original) as z:infos=z.infolist();parts={n:z.read(n) for n in z.namelist()}
    parts[s["svgPart"]]=(W/"office"/ASSET).read_bytes()
    parts[s["pngPart"]]=(W/"fallback"/ASSET.replace(".svg",".png")).read_bytes()
    if not out.exists():
        with zipfile.ZipFile(out,"x",compression=zipfile.ZIP_DEFLATED) as z:
            for info in infos:z.writestr(info,parts[info.filename])
    else:
        with zipfile.ZipFile(out) as z:
            assert z.namelist()==list(parts) and all(z.read(n)==v for n,v in parts.items()),"Differing private PPTX candidate"
    with zipfile.ZipFile(original) as a,zipfile.ZipFile(out) as b:
        assert a.namelist()==b.namelist()
        changed=[n for n in a.namelist() if a.read(n)!=b.read(n)]
        assert set(changed)=={s["svgPart"],s["pngPart"]}
        notes=[n for n in a.namelist() if n.startswith("ppt/notesSlides/")]
        assert all(a.read(n)==b.read(n) for n in notes)
        movies=[n for n in a.namelist() if n.lower().endswith((".mp4",".webm",".avi"))]
        assert all(a.read(n)==b.read(n) for n in movies)
        ppt_media=[{"part":n,"beforeSha256":digest(a.read(n)),"sha256":digest(b.read(n))} for n in changed]
    reader=PdfReader(W/"baseline/lesson.pdf");writer=PdfWriter();writer.clone_document_from_reader(reader)
    assert len(reader.pages)==COUNT
    page=writer.pages[PAGE-1];cs=ContentStream(page.get_contents(),writer);before=deepcopy(cs.operations)
    start=s["pdfRuns"][0]["firstOperation"];points=s["originalPdfPoints"];new=s["finalPdfPoints"]
    for j,(old,final) in enumerate(zip(points,new)):
        args,op=cs.operations[start+j]
        assert op==(b"m" if j==0 else b"l") and len(args)==2
        assert all(abs(float(args[k])-old[k])<1e-3 for k in (0,1))
        assert old[0]==final[0] and abs(final[1]-(CENTER-s["pdfScaleY"]*(old[1]-CENTER)))<1e-8
        args[1]=PreciseCoordinate(final[1])
    assert len(before)==len(cs.operations)
    changed_operations=[]
    for i,(old,newop) in enumerate(zip(before,cs.operations)):
        if start<=i<start+len(points):
            assert old[1]==newop[1] and old[0][0]==newop[0][0]
            assert abs(float(newop[0][1])-(CENTER-s["pdfScaleY"]*(float(old[0][1])-CENTER)))<1e-8
            if old!=newop:changed_operations.append(i)
        else:assert old==newop
    page.replace_contents(cs);pdf=W/"candidate/lesson.pdf"
    with pdf.open("xb") as f:writer.write(f)
    after=PdfReader(pdf);assert len(after.pages)==COUNT
    assert video_facts(reader)==video_facts(after) and attachments(reader)==attachments(after)
    assert dict(reader.metadata or {})==dict(after.metadata or {})
    unaffected=[]
    for i,(a,b) in enumerate(zip(reader.pages,after.pages),1):
        assert a.extract_text()==b.extract_text(),f"PDF text changed on {i}"
        assert stream_graph(a.get("/Resources",{}))==stream_graph(b.get("/Resources",{})),f"PDF resources changed on {i}"
        assert stream_graph(a.get("/Annots",[]))==stream_graph(b.get("/Annots",[])),f"PDF annotation streams changed on {i}"
        assert len(a.get("/Annots",[]))==len(b.get("/Annots",[]))
        if i!=PAGE:assert a.get_contents().get_data()==b.get_contents().get_data(),i;unaffected.append(i)
    assert path_runs(after,s["finalPdfPoints"])==s["pdfRuns"]
    reopened=ContentStream(after.pages[PAGE-1].get_contents(),after).operations
    actual_new=[tuple(float(v) for v in args) for args,op in reopened[start:start+360]]
    assert all(a[0]==b[0] and abs(a[1]-b[1])<1e-9 for a,b in zip(actual_new,new))
    ar=s["pdfRedArrow"];det=(actual_new[1][0]-actual_new[0][0])*(ar[1][1]-ar[0][1])-(actual_new[1][1]-actual_new[0][1])*(ar[1][0]-ar[0][0])
    assert abs(det)<1e-6
    assert_baseline()
    save(W/"assembly_report.json",{"passed":True,"status":"private_candidate_NOT_PUBLISHED","changedPages":[PAGE],"pptxChangedParts":changed,"pptxMediaHashes":ppt_media,"pptxOtherMembersByteIdentical":True,"pptxNotesByteIdentical":True,"pptxMoviesByteIdentical":True,"pdfChanges":{"page":PAGE,"firstOperation":start,"pathPointCount":len(points),"changedYCoordinateCount":len(changed_operations),"changedOperations":changed_operations,"otherOperationsIdentical":True,"onlyYReflectionAndConstantScale":True,"scaleY":s["pdfScaleY"],"reopenedAllXPreserved":True,"reopenedAllYTransformErrorLessThan":1e-9,"reopenedInitialParallelDeterminant":det,"parallelDeterminantTolerance":1e-6},"pdfUnaffectedPageContentsByteIdentical":unaffected,"pdfAllTextIdentical":True,"pdfAllResourceStreamsIdentical":True,"pdfAllAnnotationStreamsIdentical":True,"pdfMetadataPreserved":True,"pdfVideoFactsPreserved":video_facts(after),"pdfAttachmentsPreserved":attachments(after),"candidatePptxSha256":sha(out),"candidatePdfSha256":sha(pdf)})
    print(json.dumps({"phase":"assembled_private_only","passed":True,"parts":changed,"changedPages":[PAGE]}))

def render_pdf():
    from PIL import Image,ImageChops
    assert_baseline()
    pp=Path("C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe")
    for label,pdf in [("pdf-before",W/"baseline/lesson.pdf"),("pdf-after",W/"candidate/lesson.pdf")]:
        out=W/"qa"/label;out.mkdir(parents=True,exist_ok=True)
        subprocess.run([str(pp),"-png","-scale-to-x","1920","-scale-to-y","1080",str(pdf),str(out/"page")],check=True,capture_output=True)
    unchanged=[];changed=[]
    for n in range(1,COUNT+1):
        name=f"page-{n:02d}.png";a=Image.open(W/"qa/pdf-before"/name).convert("RGB");b=Image.open(W/"qa/pdf-after"/name).convert("RGB")
        assert a.size==b.size==(1920,1080)
        box=ImageChops.difference(a,b).getbbox()
        if n!=PAGE:assert box is None,n;unchanged.append(n)
        else:assert box is not None;changed.append({"page":n,"changedPixelBoundingBox":box,"before":str(W/"qa/pdf-before"/name),"after":str(W/"qa/pdf-after"/name),"beforeSha256":sha(W/"qa/pdf-before"/name),"sha256":sha(W/"qa/pdf-after"/name)})
    save(W/"qa/pdf_render_preservation.json",{"passed":True,"allCandidatePagesRendered":COUNT,"unchangedPagesPixelIdentical":unchanged,"changedPages":changed})
    assert_baseline();print(json.dumps({"phase":"pdf_render_verified","allPages":COUNT,"unchangedPages":len(unchanged),"changedPages":changed}))

def report():
    b=assert_baseline();assembly=load(W/"assembly_report.json");finalizer=load(W/"qa/finalizer.json")
    pptqa=load(W/"qa/pptx_render_preservation.json");pdfqa=load(W/"qa/pdf_render_preservation.json")
    assert assembly["passed"] and finalizer["firstPartyImport"]["passed"] and pptqa["passed"] and pdfqa["passed"]
    assert len(pptqa["unchangedPagesPixelIdentical"])==len(pdfqa["unchangedPagesPixelIdentical"])==32
    final=W/"final/lesson.pptx";assert sha(final)==sha(W/"candidate/lesson.pptx")==finalizer["finalSha256"]
    files=[]
    for name in ["lesson.pptx","lesson.pdf","assets/"+ASSET]:
        src=final if name=="lesson.pptx" else W/"candidate"/name
        old=next(f for f in b["files"] if f["relative"]==name)
        files.append({"relative":name,"path":str(src),"beforeSha256":old["sha256"],"sha256":sha(src),"publicTarget":str(Path(b["publicRoot"])/name)})
    save(W/"candidate_report.json",{"status":"private_candidate_ready_for_root_visual_review_NOT_PUBLISHED","passed":True,"publicRoot":b["publicRoot"],"lessonNo":12,"totalPages":COUNT,"changedPages":[PAGE],"files":files,"unchangedCoreFiles":[f for f in b["files"] if f["relative"] in ("lesson.md","逐字稿.md","逐字稿.pdf")],"geometryAudit":load(W/"geometry_plan.json")["geometryAudit"],"pdfGeometryAudit":load(W/"geometry_plan.json")["pdfGeometryAudit"],"allOriginalAndFinalCoordinates":str(W/"geometry_plan.json"),"assemblyReport":str(W/"assembly_report.json"),"finalizerReport":str(W/"qa/finalizer.json"),"pptxRenderReport":str(W/"qa/pptx_render_preservation.json"),"pdfRenderReport":str(W/"qa/pdf_render_preservation.json"),"publicSourcesUnchanged":True,"actualRootVisualReviewRequired":True,"rootVisualReviewPassedClaimed":False,"publicWritesPerformed":False,"voiceOrVideoModified":False,"candidatePptx":str(final),"candidatePdf":str(W/"candidate/lesson.pdf")})
    print(json.dumps({"phase":"candidate_report_ready_private_only","report":str(W/"candidate_report.json"),"files":files},ensure_ascii=False))

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("phase",choices=["prepare","assemble","render-pdf","report"]);args=ap.parse_args()
    {"prepare":prepare,"assemble":assemble,"render-pdf":render_pdf,"report":report}[args.phase]()
