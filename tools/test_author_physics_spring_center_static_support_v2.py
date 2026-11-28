"""Pure/BytesIO only. Never calls prepare/assemble, reads actual sources, or writes files."""
import ast, copy, hashlib, importlib.util, io, json, zipfile
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, NumberObject, FloatObject, ByteStringObject

HERE=Path(__file__).absolute().parent
spec=importlib.util.spec_from_file_location('unused_static_support',HERE/'author_physics_spring_center_static_support_v2.py')
m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
count=0
def yes(v):
    global count
    assert v; count+=1
def rejects(fn):
    global count
    try: fn()
    except (ValueError,KeyError,IndexError,TypeError): count+=1; return
    raise AssertionError('expected strict rejection')
def geometry(b,token,dy=18):
    at=b.index(token); return {'rawSvgSha256':m.sha(b),'pointsAttributeByteSpanExclusive':[at,at+len(token)],'pointsRaw':token.decode(),'pointsRawSha256':m.sha(token),'outsidePointsRawSha256':m.sha(b[:at]+b[at+len(token):]),'requiredUniformDeltaY':dy}
token=b'1,2 3.00,4.20 5,-2 7,8'
yes(m.translate_points(token,18)==b'1,20 3.00,22.20 5,16 7,26')
yes(m.translate_points(token,55)==b'1,57 3.00,59.20 5,53 7,63')
for bad in [0,14,14.5,19,56,None]: rejects(lambda bad=bad:m.translate_points(token,bad))
for bad in [b'1,2',b'1,2 3,4 5,6 7,8 script',b'1e2,2 3,4 5,6 7,8',b'1;2 3,4 5,6 7,8']:
    rejects(lambda bad=bad:m.translate_points(bad,18))
b=b'<svg xmlns="http://www.w3.org/2000/svg"><polyline stroke="cyan" points="'+token+b'"/><rect y="100"/></svg>'
g=geometry(b,token); out=m.patch_svg(b,g); yes(out==b.replace(token,m.translate_points(token,18))); yes(out.endswith(b'<rect y="100"/></svg>'))
for key,value in [('rawSvgSha256','0'*64),('pointsRawSha256','0'*64),('outsidePointsRawSha256','0'*64),('pointsAttributeByteSpanExclusive',[1,9]),('pointsRaw','different')]:
    bad={**g,key:value};rejects(lambda bad=bad:m.patch_svg(b,bad))
double=b.replace(b'</svg>',b'<polyline points="'+token+b'"/></svg>'); rejects(lambda:m.patch_svg(double,geometry(double,token)))
rows=[{'key':k,'page':p} for k,ps in m.SCOPE.items() for p in ps];yes(m.validate_scope(rows) is None)
for bad in [rows[:-1],rows+[rows[0]],[{**r,'page':30} if i==0 else r for i,r in enumerate(rows)],list(reversed(rows))]: rejects(lambda bad=bad:m.validate_scope(bad))
before=[([NumberObject(1),NumberObject(2)],b'm'),([NumberObject(3),NumberObject(4)],b'l'),([],b'S'),([ByteStringObject(b'original-native')],b'Tj')]
row={'page':1,'md':{'requiredUniformDeltaY':18},'pdf':{'lookupUnique':True,'matches':[{'owner':'page:1','sharedFormHasMultipleInvocations':False,'firstPointOperation':0,'pointCount':2,'pointOperands':[[1,2],[3,4]],'paintOperation':2}]}}
after=m.modify_ops(before,row);yes(float(after[0][0][1])==20 and float(after[1][0][1])==22);yes(before[0][0][1]==2 and m.operations(after[2:])==m.operations(before[2:]))
for mutate in [lambda r:r['pdf'].update(lookupUnique=False),lambda r:r['pdf']['matches'][0].update(owner='form:2'),lambda r:r['pdf']['matches'][0].update(sharedFormHasMultipleInvocations=True),lambda r:r['pdf']['matches'][0].update(pointCount=3),lambda r:r['pdf']['matches'][0].update(firstPointOperation=1)]:
    bad=copy.deepcopy(row);mutate(bad);rejects(lambda bad=bad:m.modify_ops(before,bad))
bad=copy.deepcopy(before);bad[1]=([NumberObject(3),NumberObject(4)],b'c');rejects(lambda:m.modify_ops(bad,row))
yes(m.sem(ByteStringObject(b'abc'))!=m.sem(ByteStringObject(b'abd')))
# ContentStream parsing can normalize bytes. The pre-parse decoded stream must not be called reencoded/raw-identical.
raw=b'1  2 m\n3 4 l\nS\n'
cs=ContentStream(None,None);cs.set_data(raw);yes(cs.get_data()==raw);ops=cs.operations;yes(cs.get_data()!=raw);yes(m.operations(ops)==[[[1,2],'m'],[[3,4],'l'],[[],'S']])
writer=PdfWriter();page=writer.add_blank_page(width=100,height=100);stream=ContentStream(None,writer);stream.set_data(raw);page.replace_contents(stream);packed=io.BytesIO();writer.write(packed);reader=PdfReader(io.BytesIO(packed.getvalue()));yes(reader.pages[0].get_contents().get_data()==raw)
def fixture():
    """Synthetic authority arguments only; not preimages of actual pinned source files."""
    svg=b'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100"><polyline points="'+token+b'"/><rect y="100"/></svg>';g=geometry(svg,token)
    png=b'\x89PNG\r\n\x1a\n'+(13).to_bytes(4,'big')+b'IHDR'+(1600).to_bytes(4,'big')+(1100).to_bytes(4,'big')+b'\x08\x06\x00\x00\x00'
    sources={};rows=[];supplement={'pageContentOwnership':{}};pic=b'<p:pic/>'
    for key,pages in m.SCOPE.items():
        package=io.BytesIO();count_unique={'dawu2-01':8,'dawub-01':9,'dawub-02':6}[key]
        with zipfile.ZipFile(package,'w',compression=zipfile.ZIP_DEFLATED) as z:
            z.writestr('ppt/presentation.xml',b'<p:presentation xmlns:p="'+m.NS['p'].encode()+b'"><p:sldSz cx="12192000" cy="6858000"/></p:presentation>')
            for i,page in enumerate(pages):
                slide=f'ppt/slides/slide{page}.xml';sv=f'ppt/media/diagram-{page}.svg';pn=f'ppt/media/diagram-{page}.png';xml=b'<p:sld xmlns:p="'+m.NS['p'].encode()+b'"><p:cSld><p:spTree>'+pic+pic+b'</p:spTree></p:cSld></p:sld>'
                z.writestr(slide,xml);z.writestr(sv,svg);z.writestr(pn,png)
                md=m.BACK/'copy-a'/key/'materials/assets'/f'diagram-{i%count_unique}.svg';sources[str(md)]=svg
                rows.append({'key':key,'page':page,'md':{**g,'sourceCopy':str(md)},'ppt':{'variants':[{'kind':'svg','part':sv,'sha256':m.sha(svg),'packageOwners':[{}],'geometry':g},{'kind':'primary','part':pn,'sha256':m.sha(png),'packageOwners':[{}]}],'frameEMU':{'attributes':{},'children':[{'off':{'x':'95250','y':'190500'}},{'ext':{'cx':'4762500','cy':'2857500'}}]},'srcRect':None,'slidePart':slide,'pictureIndexZeroBased':1}})
            z.writestr('ppt/notesSlides/notes1.xml',b'original note');z.writestr('ppt/media/unchanged.mp4',b'original-media')
        sources[str(m.BACK/'copy-a'/key/'materials/lesson.pptx')]=package.getvalue();sources[str(m.BACK/'copy-a'/key/'materials/lesson.pdf')]=b'PDF inert pure fixture'
        supplement['pageContentOwnership'][key]={'targets':[{'page':p,'allTargetContentsStreamOwnersAreThisPageOnly':True} for p in pages]}
    sources[str(m.BACK/'copy-a/dawub-02/old94-base/lesson.pdf')]=b'old94 inert pure fixture';receipt={'copiedMaterials':[{'copies':[p],'sha256':m.sha(b),'bytes':len(b)} for p,b in sources.items()]}
    sources[str(m.BACK/'BASELINE_BACKUP_RECEIPT.json')]=m.jb(receipt);sources[str(m.PAIR)]=b'{}'
    original={'inputs':[{'path':p,'sha256':m.sha(b),'bytes':len(b)} for p,b in sources.items()]};return {'staticTargets':rows},supplement,receipt,original,sources
args=fixture();expected=m.deriveExpectedStaticPlan(*args);yes(len(expected['packages'])==3 and len(expected['rows'])==27 and len(expected['mdSvgOutputs'])==23);yes(m.deriveExpectedStaticPlan(*args)==expected);yes(m.validate_plan_bytes(m.jb(expected),expected)==expected)
for mutation in [lambda p:p.update(packages=[]),lambda p:p['packages'].pop(),lambda p:p['packages'][0].update(sourcePptx='foreign'),lambda p:p['packages'][0].update(slideCount=0),lambda p:p['packages'][0]['allPartSha256'].clear(),lambda p:p['rows'][0].update(svgPart='ppt/slides/slide3.xml'),lambda p:p['rows'][0].update(primaryPart='ppt/media/unchanged.mp4'),lambda p:p['rows'][0]['framePx'].update(left=99),lambda p:p['rows'][0].update(srcRect={'l':1000}),lambda p:p['rows'][0].update(originalFallbackSize=[1,1]),lambda p:p['rows'][0]['svg'].update(sha256='0'*64),lambda p:p['rows'][0]['svg'].update(path=str(m.OUT/'foreign.svg')),lambda p:p['rows'][0].update(fallback=str(m.OUT/'foreign.png')),lambda p:p['originalInputs'].pop(),lambda p:p['mdSvgOutputs'].pop(),lambda p:p['mdSvgOutputs'][0].update(bytes=0),lambda p:p.update(extra='unknown')]:
    bad=copy.deepcopy(expected);mutation(bad);rejects(lambda bad=bad:m.validate_plan_bytes(m.jb(bad),expected))
rejects(lambda:m.validate_plan_bytes(m.jb(expected)+b' ',expected))
broken=list(copy.deepcopy(args));broken[3]['inputs'].pop();rejects(lambda:m.deriveExpectedStaticPlan(*broken))
broken=list(copy.deepcopy(args));broken[4].pop(next(iter(broken[4])));rejects(lambda:m.deriveExpectedStaticPlan(*broken))
broken=list(copy.deepcopy(args));first=next(iter(broken[4]));broken[4][first]+=b'x';rejects(lambda:m.deriveExpectedStaticPlan(*broken))
broken=list(copy.deepcopy(args));broken[1]['pageContentOwnership']['dawu2-01']['targets']=[];rejects(lambda:m.deriveExpectedStaticPlan(*broken))
source=args[4][str(m.BACK/'copy-a/dawu2-01/materials/lesson.pptx')];replacements={r['svgPart']:b'larger changed SVG payload '+b'x'*300 for r in expected['rows'] if r['key']=='dawu2-01'};replacements.update({r['primaryPart']:b'changed PNG payload '+b'z'*400 for r in expected['rows'] if r['key']=='dawu2-01'})
saved,changed=m.graft_package(source,replacements);yes(set(changed)==set(replacements))
with zipfile.ZipFile(io.BytesIO(source)) as old,zipfile.ZipFile(io.BytesIO(saved)) as new:
    yes(old.namelist()==new.namelist());yes(all(new.read(n)==replacements.get(n,old.read(n)) for n in old.namelist()));yes(old.read('ppt/notesSlides/notes1.xml')==new.read('ppt/notesSlides/notes1.xml'));yes(old.read('ppt/media/unchanged.mp4')==new.read('ppt/media/unchanged.mp4'))
rejects(lambda:m.graft_package(source,{'unknown-part':b'new'}))
copier=m.copy.copy
try:
    m.copy.copy=lambda x:x
    rejects(lambda:m.graft_package(source,replacements))  # reproduces original ZipInfo mutation, now refused before source reread
finally:m.copy.copy=copier
for filename in ['author_physics_spring_center_static_support_v2.py','test_author_physics_spring_center_static_support_v2.py']:ast.parse((HERE/filename).read_text(encoding='utf-8'))
print(f'{count} pure/BytesIO assertions + 2 AST checks passed; actual author/prepare/assemble calls: 0')

