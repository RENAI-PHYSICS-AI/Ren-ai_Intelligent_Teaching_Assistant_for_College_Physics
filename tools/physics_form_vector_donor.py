"""Separate strict vector-Form donor proof; no CLI, rendering or file writes.

The existing no-XObject gate is intentionally unchanged. Only the pinned 87
outlined original SVG qualifications may use this public route. Images, fonts,
unproved resources/effects, cycles and nonrectangular effective clips fail.
Original Form streams and isolated transparency groups are inspected, never
flattened, rewritten or rasterized. A structural result is not visual approval.
"""
from __future__ import annotations
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import stat

from lxml import etree as E
from pypdf.generic import ArrayObject, ContentStream, DictionaryObject, StreamObject
import patch_vector_pdf_fragments as proof

REPO=Path(__file__).resolve().parent.parent
WORK=REPO/'tmp/physics_courseware_layout_revision_20261024'
QUAL_FILE=WORK/'probes/remaining_36/0cb47fd59c5323314e9c3bd3ec6d57c4cc2ae2b5b6c938ee2f9e0f1587536a16/qualification_e634a750f8a0fa57/svg_span_qualification.json'
QUAL_SHA='a98250bfdd07d52cfbc78037c22b5a6c78fc88d0f875762542f7cc528d579ac6'
PROOF_SHA='a38830e713dfe620121e4d910a542c2f1fbf33045805c7b86648faf7fe0c9c5f'
PAGE_BOX=[0.,0.,960.,540.]
CLIP_TOLERANCE_PT=0.0001
SVG='http://www.w3.org/2000/svg'
ENDINGS={b'n',b'S',b's',b'f',b'f*',b'F',b'B',b'B*',b'b',b'b*'}
PAINTS=ENDINGS-{b'n'}
COUNTS={b'q':0,b'Q':0,b'cm':6,b're':4,b'W':0,b'W*':0,b'n':0,b'S':0,b's':0,b'f':0,b'f*':0,b'F':0,b'B':0,b'B*':0,b'b':0,b'b*':0,
 b'm':2,b'l':2,b'c':6,b'v':4,b'y':4,b'h':0,b'RG':3,b'rg':3,b'G':1,b'g':1,b'w':1,b'J':1,b'j':1,b'M':1,b'd':2,b'i':1,b'gs':1,b'Do':1}


def require(ok,message):
    if not ok:raise ValueError(message)


def sha(raw):return hashlib.sha256(raw).hexdigest()


def canonical(value):return json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode('utf8')


def numbers(args,count=None):
    require(count is None or len(args)==count,'Wrong numeric operand count')
    require(not any(isinstance(v,bool) for v in args),'Boolean is not a vector number')
    try:values=list(map(float,args))
    except Exception as error:raise ValueError('Non-numeric vector operand') from error
    require(all(math.isfinite(v) for v in values),'Nonfinite vector operand')
    return values


def multiply(m,n):
    a,b,c,d,e,f=m;aa,bb,cc,dd,ee,ff=n
    result=(a*aa+c*bb,b*aa+d*bb,a*cc+c*dd,b*cc+d*dd,a*ee+c*ff+e,b*ee+d*ff+f)
    require(all(math.isfinite(v) for v in result) and abs(result[0]*result[3]-result[1]*result[2])>0,'Composed vector CTM is unknown/nonfinite/singular')
    return result


def matrix(args):
    m=tuple(numbers(args,6))
    require(abs(m[0]*m[3]-m[1]*m[2])>1e-12,'Singular vector CTM')
    return m


def rectangle(args,ctm):
    x,y,w,h=numbers(args,4);a,b,c,d,e,f=ctm
    require(abs(b)<1e-10 and abs(c)<1e-10,'Unknown rotated/sheared effective rectangle clip')
    xx=[a*x+e,a*(x+w)+e];yy=[d*y+f,d*(y+h)+f]
    return [min(xx),min(yy),max(xx),max(yy)]


def intersection(a,b):
    out=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
    require(out[0]<=out[2] and out[1]<=out[3],'Disjoint effective vector clip')
    return out


def inside(inner,outer):
    t=CLIP_TOLERANCE_PT
    return inner[0]>=outer[0]-t and inner[1]>=outer[1]-t and inner[2]<=outer[2]+t and inner[3]<=outer[3]+t


def operations(stream,reader):
    try:ops=ContentStream(stream,reader).operations
    except Exception as error:raise ValueError('Unparseable vector stream') from error
    require(ops,'Empty vector stream')
    for args,op in ops:
        require(op in COUNTS and len(args)==COUNTS[op],'Forbidden/unknown vector operator or operand count: '+str(op))
        if op in (b'gs',b'Do'):require(str(args[0]).startswith('/'),'Invalid resource operand')
        elif op==b'd':
            require(isinstance(args[0],ArrayObject),'Dash must be an explicit array')
            dash=numbers(args[0]);phase=numbers([args[1]],1)[0]
            require(len(dash)<=100 and all(v>=0 for v in dash) and (not dash or any(v>0 for v in dash)) and phase>=0,'Invalid vector dash')
        else:
            values=numbers(args)
            if op==b'cm':matrix(args)
            if op in (b'RG',b'rg',b'G',b'g'):require(all(0<=v<=1 for v in values),'Unknown vector color interpretation')
            if op in (b'J',b'j'):require(values[0] in (0,1,2),'Unknown cap/join')
            if op==b'w':require(values[0]>=0,'Negative line width')
            if op==b'M':require(values[0]>=1,'Invalid miter')
            if op==b'i':require(0<=values[0]<=100,'Invalid flatness')
    return ops


def graphics_state(value):
    value=proof.obj(value)
    require(isinstance(value,DictionaryObject) and not isinstance(value,StreamObject),'Graphics state must be a dictionary')
    allowed={'/Type','/CA','/ca','/LC','/LJ','/LW','/ML','/SA','/BM'}
    require(set(value)<=allowed,'Unknown graphics state, mask, blend or external effect')
    require('/Type' not in value or value['/Type']=='/ExtGState','Invalid graphics state Type')
    require(value.get('/BM','/Normal')=='/Normal','Only normal blending is proved')
    for k in ('/CA','/ca'):
        if k in value:require(0<=numbers([value[k]],1)[0]<=1,'Invalid vector alpha')
    for k in ('/LC','/LJ'):
        if k in value:require(numbers([value[k]],1)[0] in (0,1,2),'Unknown graphics cap/join')
    if '/LW' in value:require(numbers([value['/LW']],1)[0]>=0,'Invalid graphics line width')
    if '/ML' in value:require(numbers([value['/ML']],1)[0]>=1,'Invalid graphics miter')
    if '/SA' in value:require(type(getattr(value['/SA'],'value',value['/SA'])) is bool,'Unknown stroke adjustment')
    return proof.fingerprint(value)


class Auditor:
    def __init__(self,reader,allowed):
        self.reader=reader;self.allowed=allowed;self.audited=set();self.visiting=set();self.forms={};self.called=set();self.paint=[];self.calls=[]

    def resources(self,value):
        value=proof.obj(value)
        require(isinstance(value,DictionaryObject) and not isinstance(value,StreamObject),'Vector resources must be a dictionary')
        require(set(value)<={'/ProcSet','/ExtGState','/XObject'},'Forbidden font/image/color/pattern/shading/unknown resource category')
        if '/ProcSet' in value:
            proc=proof.obj(value['/ProcSet'])
            require(isinstance(proc,ArrayObject) and all(str(v) in ('/PDF','/Text','/ImageB','/ImageC','/ImageI') for v in proc),'Unknown ProcSet resource')
        gs=proof.obj(value.get('/ExtGState',DictionaryObject()))
        require(isinstance(gs,DictionaryObject) and not isinstance(gs,StreamObject),'Invalid graphics resource category')
        for v in gs.values():graphics_state(v)
        xs=proof.obj(value.get('/XObject',DictionaryObject()))
        require(isinstance(xs,DictionaryObject) and not isinstance(xs,StreamObject),'Invalid XObject resource category')
        for v in xs.values():self.form(v)
        return value

    def form(self,value):
        form=proof.obj(value);identity=id(form)
        require(identity not in self.visiting,'Recursive Form resource cycle')
        if identity in self.audited:return
        require(isinstance(form,StreamObject) and form.get('/Type')=='/XObject' and form.get('/Subtype')=='/Form','Only vector Form XObjects allowed; Image is forbidden')
        require(set(form)<={'/Type','/Subtype','/FormType','/BBox','/Matrix','/Resources','/Group','/Filter','/Length'},'Unknown Form keys/actions/metadata/effects')
        require(int(form.get('/FormType',1))==1 and form.get('/Filter','/FlateDecode')=='/FlateDecode','Unproved Form type/filter')
        box=numbers(form.get('/BBox',[]),4)
        require(box[0]<box[2] and box[1]<box[3],'Invalid Form BBox')
        fm=matrix(form.get('/Matrix',[1,0,0,1,0,0]));rectangle([box[0],box[1],box[2]-box[0],box[3]-box[1]],fm)
        group=proof.obj(form.get('/Group'))
        require(isinstance(group,DictionaryObject) and set(group)<={'/Type','/S','/I','/K'} and group.get('/Type')=='/Group' and group.get('/S')=='/Transparency' and getattr(group.get('/I'),'value',group.get('/I')) is True and getattr(group.get('/K',False),'value',group.get('/K',False)) is False,'Only preserved isolated non-knockout transparency Forms are proved')
        require(len(self.visiting)<32 and len(self.audited)<256,'Excessive Form recursion/resource count')
        self.visiting.add(identity)
        try:
            resource=self.resources(form.get('/Resources',DictionaryObject()))
            ops=operations(form,self.reader)
            for args,op in ops:
                if op==b'gs':require(args[0] in proof.obj(resource.get('/ExtGState',DictionaryObject())),'Form selects a missing graphics state')
                if op==b'Do':require(args[0] in proof.obj(resource.get('/XObject',DictionaryObject())),'Form selects a missing XObject')
        finally:self.visiting.remove(identity)
        self.audited.add(identity)
        self.forms[identity]={'semanticSha256':proof.fingerprint(form),'rawSha256':sha(form._data),'decodedSha256':sha(form.get_data()),'decodedBytes':len(form.get_data()),'groupSemanticSha256':proof.fingerprint(group),'group':proof.semantic(group),'isolatedTransparency':True,'knockout':False,'bbox':box,'matrix':list(fm),'resourcesSemanticSha256':proof.fingerprint(resource),'operatorCount':len(ops),'resource':resource,'ops':ops,'object':form}

    def execute(self,ops,resource,ctm,clip,chain):
        stack=[];path=[];nonrect=False;pending=None
        for i,(args,op) in enumerate(ops):
            label=chain+':'+str(i)
            if op==b'q':stack.append((ctm,clip[:]))
            elif op==b'Q':
                require(stack and not path and not nonrect and pending is None,'Unbalanced vector graphics/path state')
                ctm,clip=stack.pop()
            elif op==b'cm':ctm=multiply(ctm,matrix(args))
            elif op==b're':path.append((args,ctm))
            elif op in (b'm',b'l',b'c',b'v',b'y',b'h'):nonrect=True
            elif op in (b'W',b'W*'):
                require(not nonrect and len(path)==1 and pending is None,'Unknown/nonrectangular vector clip')
                pending=rectangle(*path[0])
            elif op in ENDINGS:
                if op in PAINTS:
                    require(pending is None and (path or nonrect),'Unproved empty paint or combined paint/clip')
                    require(inside(clip,self.allowed),'Vector paint is not bounded by the original EMU frame')
                    self.paint.append({'stream':chain,'operator':i,'paint':op.decode(),'effectiveClipPt':clip[:]})
                if pending is not None:clip=intersection(clip,pending)
                path=[];nonrect=False;pending=None
            elif op==b'gs':require(args[0] in proof.obj(resource.get('/ExtGState',DictionaryObject())),'Missing selected vector graphics state')
            elif op==b'Do':
                require(not path and not nonrect and pending is None,'Form invoked with a pending current path')
                xs=proof.obj(resource.get('/XObject',DictionaryObject()));require(args[0] in xs,'Missing selected Form')
                form=proof.obj(xs[args[0]]);record=self.forms[id(form)];self.called.add(id(form))
                next_ctm=multiply(ctm,record['matrix']);b=record['bbox']
                form_clip=rectangle([b[0],b[1],b[2]-b[0],b[3]-b[1]],next_ctm)
                effective=intersection(clip,form_clip)
                self.calls.append({'stream':chain,'operator':i,'name':str(args[0]),'formSemanticSha256':record['semanticSha256'],'composedCtm':list(next_ctm),'inheritedClipPt':clip[:],'implicitFormBBoxPt':form_clip,'effectiveClipPt':effective})
                self.execute(record['ops'],record['resource'],next_ctm,effective,label+'/'+str(args[0]))
        require(not stack and not path and not nonrect and pending is None,'Unterminated vector state/path/clip')


def _verify_form_vector_donor(reader,frame1280px,*,require_form=True):
    frame=numbers(frame1280px,4);x,y,w,h=frame
    require(0<=x<x+w<=1280 and 0<=y<y+h<=720,'Original frame outside 1280x720')
    allowed=[x*.75,540-(y+h)*.75,(x+w)*.75,540-y*.75]
    require(not reader.is_encrypted and len(reader.pages)==1,'Form donor must be one unencrypted page')
    catalog=proof.obj(reader.trailer['/Root'])
    require(set(catalog)<={'/Type','/Pages','/ViewerPreferences'} and catalog.get('/Type')=='/Catalog','Donor catalog contains unproved actions/names')
    if '/ViewerPreferences' in catalog:
        vp=proof.obj(catalog['/ViewerPreferences'])
        require(set(vp)=={'/Type','/DisplayDocTitle'} and vp['/Type']=='/ViewerPreferences' and getattr(vp['/DisplayDocTitle'],'value',vp['/DisplayDocTitle']) is True,'Unknown donor viewer action/preference')
    page=reader.pages[0]
    require(set(page)<={'/Type','/Parent','/Resources','/MediaBox','/CropBox','/Contents','/Tabs'} and page.get('/Type')=='/Page','Donor page contains annotations/actions/unknown entries')
    require(numbers(page.get('/MediaBox',[]),4)==PAGE_BOX and numbers(page.get('/CropBox',page['/MediaBox']),4)==PAGE_BOX,'Donor page boxes differ')
    require('/Tabs' not in page or page['/Tabs']=='/S','Unknown donor page tab behavior')
    audit=Auditor(reader,allowed);resource=audit.resources(page.get('/Resources',DictionaryObject()))
    audit.execute(operations(page.get_contents(),reader),resource,(1.,0.,0.,1.,0.,0.),PAGE_BOX[:],'page')
    require(audit.paint and (not require_form or audit.forms),'Empty donor or no isolated vector Form in Form-only route')
    require(audit.called==set(audit.forms),'Uncalled Form resources may not bypass effective paint/clip proof')
    forms=[{k:v for k,v in r.items() if k not in ('resource','ops','object')} for r in audit.forms.values()]
    return {'schemaVersion':1,'route':'strict-isolated-form-outlined-vector','vectorOnly':True,'rasterOnly':False,'imagesForbidden':True,'fontsForbidden':True,'allResourcesIncludingUnusedAudited':True,'formStreamAndGroupEvidenceRecorded':True,'formsFlattened':False,'framePt':allowed,'formCount':len(forms),'forms':forms,'formCalls':audit.calls,'paintCount':len(audit.paint),'paintEffectiveClips':audit.paint,'allPaintExplicitlyOrImplicitlyFrameClipped':True,'clipComparisonTolerancePt':CLIP_TOLERANCE_PT,'visualInspectionPerformed':False,'publicationApproved':False}


def _fixed_qualification(row):
    require(isinstance(row,dict) and row.get('status')=='structurally_eligible_only_not_repair_approval' and row.get('primaryRecoveryClass')=='standalone_outlined_svg' and isinstance(row.get('completeOriginalPptxSvg'),dict),'Only a complete qualified original outlined SVG row may enter the Form route')
    require(proof.file_sha(Path(proof.__file__))==PROOF_SHA,'Pinned native/resource proof helper drift')
    st=QUAL_FILE.lstat();require(stat.S_ISREG(st.st_mode) and not QUAL_FILE.is_symlink() and st.st_nlink==1 and proof.file_sha(QUAL_FILE)==QUAL_SHA,'Pinned 87 SVG qualification changed/aliased')
    data=json.loads(QUAL_FILE.read_bytes());rows=[r for r in data['pages'] if r['status']=='structurally_eligible_only_not_repair_approval']
    require(len(rows)==87,'Exact 87 qualified original SVG sources required')
    key=lambda r:(r.get('courseId'),r.get('lessonNo'),r.get('page'))
    matches=[r for r in rows if key(r)==key(row)]
    require(len(matches)==1 and canonical(matches[0])==canonical(row),'Form-vector route is outside exact fixed 87 SVG qualifications')
    svg=row['completeOriginalPptxSvg'];p=Path(svg['extractedPath']);s=p.lstat()
    require(stat.S_ISREG(s.st_mode) and not p.is_symlink() and s.st_nlink==1 and QUAL_FILE.parent.parent.resolve() in p.resolve().parents and proof.file_sha(p)==svg['sha256'],'Complete original outlined SVG changed/escaped')
    root=E.fromstring(p.read_bytes(),E.XMLParser(resolve_entities=False,no_network=True))
    require(root.get('viewBox')==svg['viewBox'] and not any(E.QName(n).localname in ('text','image','use','script','foreignObject','style') for n in root.iter() if isinstance(n.tag,str)) and not any(k.endswith('href') for n in root.iter() for k in n.attrib),'Original source is not the qualified standalone outlined SVG')
    require([v/9525 for v in row['originalFrameEMU']]==row['originalFrame1280px'],'Original EMU frame differs')
    return svg['sha256']


def verify_form_vector_donor(reader,sourcePage,qualificationRow):
    source_sha=_fixed_qualification(qualificationRow)
    require(numbers(sourcePage.get('/MediaBox',[]),4)==PAGE_BOX and int(sourcePage.get('/Rotate',0))==0,'Source page geometry differs')
    result=_verify_form_vector_donor(reader,qualificationRow['originalFrame1280px'])
    result.update({'qualificationReportSha256':QUAL_SHA,'originalStandaloneSvgSha256':source_sha,'originalFrameEMU':qualificationRow['originalFrameEMU'],'courseId':qualificationRow['courseId'],'lessonNo':qualificationRow['lessonNo'],'page':qualificationRow['page']})
    return result


def verify_form_resources_retained(page,donorProof):
    require(donorProof['route']=='strict-isolated-form-outlined-vector' and donorProof['formCount']>0,'No valid Form-vector proof')
    seen=set();found=[]
    def walk(resources):
        resources=proof.obj(resources)
        for reference in proof.obj(resources.get('/XObject',DictionaryObject())).values():
            value=proof.obj(reference)
            if id(value) in seen:continue
            seen.add(id(value))
            if isinstance(value,StreamObject) and value.get('/Subtype')=='/Form':
                found.append((proof.fingerprint(value),sha(value._data),sha(value.get_data()),proof.fingerprint(value.get('/Group'))))
                walk(value.get('/Resources',DictionaryObject()))
    walk(page.get('/Resources',DictionaryObject()))
    for form in donorProof['forms']:
        require((form['semanticSha256'],form['rawSha256'],form['decodedSha256'],form['groupSemanticSha256']) in found,'Written PDF lost/changed a donor Form raw/decoded/Group/resource object')
    return {'allDonorFormResourcesRetainedRawDecodedAndGroupExact':True,'formCount':donorProof['formCount']}
