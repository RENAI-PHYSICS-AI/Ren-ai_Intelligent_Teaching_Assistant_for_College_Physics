"""Pure synthetic code-only tests. All PDF writes are BytesIO only.

Never reads an actual receipt/qualification/course PDF/voice/production state;
never invokes describe/preflight/author, Node verifier, a renderer or a model.
Reviewed source helpers alone are hashed/imported. No filesystem PDF/PNG writes.
"""
from __future__ import annotations
import argparse,copy,io,json,sys,types
from pathlib import Path
from unittest.mock import patch
sys.dont_write_bytecode=True
import repair_physics_four_tight_edges_additive_candidates_v2 as m
from pypdf import PdfReader,PdfWriter
from pypdf.generic import ArrayObject,BooleanObject,DecodedStreamObject,DictionaryObject,FloatObject,NameObject,NumberObject,RectangleObject,TextStringObject

h=m.helpers(m.Ledger())                 # source-only pinned imports, not inputs
base=h['base'];form=h['vector'];checks=[]
def equal(a,b):
 if a!=b:raise AssertionError((a,b))
def passed(name,fn):fn();checks.append({'name':name,'passed':True})
def rejected(name,fn):
 try:fn()
 except(ValueError,KeyError,TypeError,IndexError):checks.append({'name':name,'passed':True});return
 raise AssertionError('Accepted forbidden synthetic fixture: '+name)
def forbidden(*a,**k):raise AssertionError('Actual input/model/verifier/author/render/IO invoked')
def stream(data):x=DecodedStreamObject();x.set_data(data);return x
def reopen(w):out=io.BytesIO();w.write(out);return PdfReader(io.BytesIO(out.getvalue()))
def source_fixture(count=1):
 w=PdfWriter()
 for _ in range(count):p=w.add_blank_page(960,540);p[NameObject('/Contents')]=w._add_object(stream(b'q\nQ\n'))
 return reopen(w)
def vector_form(w,nested=None):
 f=stream(b'q .95 .78 .36 rg 0 0 m 100 0 l 50 100 l h f Q');f.update({NameObject('/Type'):NameObject('/XObject'),NameObject('/Subtype'):NameObject('/Form'),NameObject('/BBox'):RectangleObject([0,0,100,100]),NameObject('/Group'):DictionaryObject({NameObject('/Type'):NameObject('/Group'),NameObject('/S'):NameObject('/Transparency'),NameObject('/I'):BooleanObject(True)}),NameObject('/Resources'):DictionaryObject()})
 if nested is not None:f.set_data(b'q /Inner Do Q');f[NameObject('/Resources')]=DictionaryObject({NameObject('/XObject'):DictionaryObject({NameObject('/Inner'):nested})})
 return w._add_object(f.flate_encode())
def donor_fixture(nested=False,noform=False):
 w=PdfWriter();p=w.add_blank_page(960,540);inner=vector_form(w);outer=vector_form(w,inner)if nested else inner;p[NameObject('/Resources')]=DictionaryObject({NameObject('/XObject'):DictionaryObject({NameObject('/F1'):outer}),NameObject('/ExtGState'):DictionaryObject({NameObject('/Alpha'):DictionaryObject({NameObject('/ca'):FloatObject(.16),NameObject('/BM'):NameObject('/Normal')})})});x,y,xx,yy=m.FRAME_PT;clip=f'q {x} {y} {xx-x} {yy-y} re W n '.encode();raw=clip+b'1 0 0 1 160 110 cm /Alpha gs /F1 Do Q'
 if noform:p[NameObject('/Resources')]=DictionaryObject();raw=clip+b'.8 .2 .1 rg 160 110 100 100 re f Q'
 p[NameObject('/Contents')]=w._add_object(stream(raw));r=reopen(w);p=r.pages[0];return r,p,None if noform else p['/Resources']['/XObject']['/F1'].get_object()
def row_fixture(no=11,page=27):
 start,end,count,depth,parent=m.SPANS[(no,page)];groups=[];at=start
 for i in range(count):stop=end if i==count-1 else at+1;groups.append({'start':at,'end':stop,'depth':depth,'parentStart':parent,'operationsSha256':'a'*64});at=stop+1
 emu=[1444657,3462938,3551958,2441972];return{'courseId':'dawua','lessonNo':no,'page':page,'status':'structurally_eligible_only_not_repair_approval','errors':[],'pdfSha256':m.SCOPE[no]['pdf'],'contentDecodedSha256':m.sha(source_fixture().pages[0].get_contents().get_data()),'allOperationsSha256':'1'*64,'originalAllGlyphRecordsSha256':'2'*64,'diagramPictureIndex':1,'diagramPictureIndexOneBased':2,'completeOriginalPptxPicture':{'pictureIndex':1,'crop':[],'ancestorGroupTransforms':[],'localTransform':{'attributes':{}},'frameEMU':emu,'frame1280px':[v/9525 for v in emu]},'completeOriginalPptxSvg':{'assetClass':'outlined_standalone_svg','sha256':'3'*64},'rawSourceSvg':{'sha256':'4'*64,'relative':'assets/original.svg','bytes':10},'candidateInclusiveSpan':[start,end],'exactDirectSiblingGroups':groups,'originalPptFramePt':m.FRAME_PT[:],'oldClipEnvelopes':[{'boundsPage1280px':[10,10,20,20]}for _ in range(count)],'sourceToOutlinedBinding':{'syntheticOnly':True},'spanBoundaryGraphicsStateBefore':{'matrix':[1,0,0,1,0,0],'clipPt':[0,0,960,540],'path':False},'spanBoundaryGraphicsStateAfter':{'matrix':[1,0,0,1,0,0],'clipPt':[0,0,960,540],'path':False}}
def rows_fixture():return[row_fixture(*key)for key in m.SPANS]
def reports_fixture():
 rows=rows_fixture();return{'lessons':[{'lessonNo':11,'pages':[{'page':27,'qualification':rows[0]}]},{'lessonNo':12,'pages':[{'page':24,'qualification':rows[1]}]},{'lessonNo':15,'pages':[{'page':18,'qualification':{'status':'needs_manual_review'}},{'page':24,'qualification':{'status':'needs_manual_review'}}]}],'exactTargetPageCount':4},{'scopePages':[18,24],'exactEligiblePageCount':2,'pages':rows[2:]}
def prove(r,q=None,rows=None,source=None):return m.bound_donor(r,source or source_fixture().pages[0],q or row_fixture(),rows or rows_fixture(),h)

passed('four-and-only-four-row-ordered-scope',lambda:equal([m.validate_four_row(q)for q in m.select_four_rows(*reports_fixture())],list(m.SPANS)))
passed('96-pages-4delta-92unchanged-8carry-25groups',lambda:equal((sum(v['pages']for v in m.SCOPE.values()),sum(len(v['targets'])for v in m.SCOPE.values()),sum(v['pages']-len(v['targets'])for v in m.SCOPE.values()),sum(len(v['carry'])for v in m.SCOPE.values()),sum(x[2]for x in m.SPANS.values())),(96,4,92,8,25)))
for key,value in [('courseId','dawub'),('lessonNo',True),('lessonNo',1),('lessonNo',14),('page',True),('page',26),('page',5),('status','passed'),('errors',['unresolved']),('pdfSha256','0'*64),('diagramPictureIndex',2),('diagramPictureIndexOneBased',1),('candidateInclusiveSpan',[282,1391]),('originalPptFramePt',[1,2,3,4])]:
 def bad(key=key,value=value):q=row_fixture();q[key]=value;return m.validate_four_row(q)
 rejected('fixed-four-'+key+'-'+repr(value),bad)
for name,fn in [('group-count',lambda q:q['exactDirectSiblingGroups'].pop()),('parent',lambda q:q['exactDirectSiblingGroups'][0].update(parentStart=1)),('depth',lambda q:q['exactDirectSiblingGroups'][0].update(depth=3)),('gap',lambda q:q['exactDirectSiblingGroups'][1].update(start=290)),('last-boundary',lambda q:q['exactDirectSiblingGroups'][-1].update(end=1391)),('group-hash',lambda q:q['exactDirectSiblingGroups'][0].update(operationsSha256='x')),('crop',lambda q:q['completeOriginalPptxPicture'].update(crop=[{}])),('ancestor',lambda q:q['completeOriginalPptxPicture'].update(ancestorGroupTransforms=[{}])),('rotate',lambda q:q['completeOriginalPptxPicture']['localTransform'].update(attributes={'rot':1})),('emu-frame',lambda q:q['completeOriginalPptxPicture']['frameEMU'].__setitem__(0,0)),('main-picture',lambda q:q['completeOriginalPptxPicture'].update(pictureIndex=0)),('raster',lambda q:q['completeOriginalPptxSvg'].update(assetClass='png')),('clip-count',lambda q:q['oldClipEnvelopes'].pop())]:
 def bad(fn=fn):q=row_fixture();fn(q);return m.validate_four_row(q)
 rejected('whole-original-'+name,bad)
for key in ['contentDecodedSha256','allOperationsSha256','sourceToOutlinedBinding','rawSourceSvg','completeOriginalPptxSvg','oldClipEnvelopes','spanBoundaryGraphicsStateBefore']:
 def bad(key=key):q=row_fixture();q[key]='different';return m.bind_row(q,rows_fixture())
 rejected('entire-pinned-row-byte-projection-'+key,bad)
for name,fn in [('order',lambda a,b:a['lessons'].reverse()),('missing',lambda a,b:a['lessons'].pop()),('extra',lambda a,b:a['lessons'].append(copy.deepcopy(a['lessons'][0]))),('nested-order',lambda a,b:b['pages'].reverse()),('nested-count',lambda a,b:b.update(exactEligiblePageCount=1)),('old-not-approval',lambda a,b:a.update(exactTargetPageCount=5))]:
 def bad(fn=fn):a,b=reports_fixture();fn(a,b);return m.select_four_rows(a,b)
 rejected('qualification-report-'+name,bad)
for key in m.SPANS:
 passed('strict-form-bound-four-'+str(key),lambda key=key:equal((prove(donor_fixture()[0],row_fixture(*key))['formCount'],prove(donor_fixture()[0],row_fixture(*key))['fixedFourNewRowsOnly']),(1,True)))
passed('nested-transparency-forms-all-audited',lambda:equal(prove(donor_fixture(True)[0])['formCount'],2))
passed('noForm-still-two-independent-strict-gates',lambda:equal(prove(donor_fixture(noform=True)[0])['route'],'strict-no-XObject-original-outlined-SVG'))
def unchanged_form():
 r,p,f=donor_fixture();before=(f._data,f.get_data(),h['proof'].fingerprint(f));g=prove(r);equal(before,(f._data,f.get_data(),h['proof'].fingerprint(f)));equal(g['forms'][0]['isolatedTransparency'],True);equal(g['formsFlattened'],False)
passed('raw-decoded-isolated-alpha-unchanged',unchanged_form)
def form_roundtrip():
 r,p,f=donor_fixture(True);gate=prove(r);w=PdfWriter();w.clone_document_from_reader(source_fixture());target=w.pages[0];h['proof'].isolated_resources(target);target.merge_page(p,over=True,expand=False);equal(m.saved_forms(target,gate,h)['formCount'],2);equal(m.saved_forms(reopen(w).pages[0],gate,h)['allDonorFormResourcesRetainedRawDecodedAndGroupExact'],True)
passed('in-memory-only-merge-save-Forms-resource-Group-byteproof',form_roundtrip)
for kind in ['raw','decoded','group','resources','remove']:
 def bad(kind=kind):
  r,p,f=donor_fixture();gate=prove(r)
  if kind=='raw':f._data+=b' '
  elif kind=='decoded':f.set_data(f.get_data()+b'\n')
  elif kind=='group':f['/Group'][NameObject('/K')]=BooleanObject(True)
  elif kind=='resources':f['/Resources'][NameObject('/ExtGState')]=DictionaryObject()
  else:del p['/Resources']['/XObject']['/F1']
  return m.saved_forms(p,gate,h)
 rejected('saved-form-'+kind,bad)
for called in [True,False]:
 def bad(called=called):
  r,p,f=donor_fixture();x=stream(b'pixel');x.update({NameObject('/Type'):NameObject('/XObject'),NameObject('/Subtype'):NameObject('/Image')});p['/Resources']['/XObject'][NameObject('/F1'if called else'/Hidden')]=x;return prove(r)
 rejected('called-or-hidden-Image-'+str(called),bad)
for key in ['/Font','/Pattern','/ColorSpace','/Shading','/Properties','/Unknown']:
 def bad(key=key):r,p,f=donor_fixture();p['/Resources'][NameObject(key)]=DictionaryObject();return prove(r)
 rejected('all-unused-resources-'+key,bad)
for key in ['/A','/AA','/Metadata','/OC','/OPI','/Ref','/SMask']:
 def bad(key=key):r,p,f=donor_fixture();f[NameObject(key)]=DictionaryObject();return prove(r)
 rejected('form-effect-or-action-'+key,bad)
for key,value in [('/I',BooleanObject(False)),('/K',BooleanObject(True)),('/CS',NameObject('/DeviceRGB')),('/S',NameObject('/Other'))]:
 def bad(key=key,value=value):r,p,f=donor_fixture();f['/Group'][NameObject(key)]=value;return prove(r)
 rejected('nonapproved-Group-'+key,bad)
for key,value in [('/SMask',NameObject('/None')),('/BM',NameObject('/Multiply')),('/TR',NameObject('/Identity')),('/OP',BooleanObject(True))]:
 def bad(key=key,value=value):r,p,f=donor_fixture();p['/Resources']['/ExtGState'][NameObject('/Unused')]=DictionaryObject({NameObject(key):value});return prove(r)
 rejected('hidden-graphics-effect-'+key,bad)
for raw in [b'BT ET',b'BI /W 1 /H 1 /BPC 8 /CS /RGB ID abc EI',b'/Sh sh',b'BX EX',b'/X BMC EMC',b'q 0 0 m 100 100 l h W n 0 0 100 100 re f Q',b'q 0 0 100 100 re W f Q',b'q',b'Q']:
 def bad(raw=raw):
  r,p,f=donor_fixture();x=stream(raw)
  for k,v in f.items():
   if str(k)not in('/Filter','/Length'):x[k]=v
  p['/Resources']['/XObject'][NameObject('/F1')]=x;return prove(r)
 rejected('strict-vector-ops-'+repr(raw),bad)
def cyclic():r,p,f=donor_fixture();f['/Resources'][NameObject('/XObject')]=DictionaryObject({NameObject('/Cycle'):f});return prove(r)
rejected('resource-recursive-cycle',cyclic)
def unused():r,p,f=donor_fixture();p['/Resources']['/XObject'][NameObject('/Hidden')]=copy.deepcopy(f);return prove(r)
rejected('uncalled-Form-not-in-effective-clip-proof',unused)
def escape():r,p,f=donor_fixture();p[NameObject('/Contents')]=stream(b'q /F1 Do Q');return prove(r)
rejected('implicit-Form-BBox-does-not-justify-frame-escape',escape)
for matrix in [[1,0,0,0,0,0],[0,1,-1,0,0,0],[1,.2,0,1,0,0],[1,0,0,1]]:
 def bad(matrix=matrix):r,p,f=donor_fixture();f[NameObject('/Matrix')]=ArrayObject([FloatObject(v)for v in matrix]);return prove(r)
 rejected('Form-matrix-'+str(matrix),bad)
for where,key,value in [('page','/Annots',ArrayObject()),('page','/Rotate',NumberObject(0)),('page','/CropBox',RectangleObject([0,0,959,540])),('root','/OpenAction',DictionaryObject())]:
 def bad(where=where,key=key,value=value):r,p,f=donor_fixture();(p if where=='page'else r.trailer['/Root'])[NameObject(key)]=value;return prove(r)
 rejected('donor-closed-page-catalog-'+key,bad)
for key,value in [('/MediaBox',RectangleObject([0,0,959,540])),('/Rotate',NumberObject(90))]:
 def bad(key=key,value=value):s=source_fixture().pages[0];s[NameObject(key)]=value;return prove(donor_fixture()[0],source=s)
 rejected('qualified-source-geometry-'+key,bad)
def source_drift():s=source_fixture().pages[0];s[NameObject('/Contents')]=stream(b'q 0 g Q');return prove(donor_fixture()[0],source=s)
rejected('qualified-source-decoded-bytes-drift',source_drift)

# Saved whole-document and carry invariants on real synthetic PDF models.
for no in m.SCOPE:
 def positive(no=no):r=source_fixture(m.SCOPE[no]['pages']);before=m.snapshot(r,no,h);equal(m.verify_saved(before,r,no,[],h)['allNonTargetAndCarryRawDecodedOperatorsGlyphResourcesExact'],True);equal(m.verify_document_transfer(before,copy.deepcopy(before),no)['wholeNamesOriginalBytesFontsMp4CatalogInfoExact'],True)
 passed('whole-synthetic-document-unchanged-'+str(no),positive)
 for page in [1,*m.SCOPE[no]['carry'],m.SCOPE[no]['pages']]:
  def bad(no=no,page=page):r=source_fixture(m.SCOPE[no]['pages']);before=m.snapshot(r,no,h);r.pages[page-1][NameObject('/Contents')]=stream(b'q 0 g Q');return m.verify_saved(before,r,no,[],h)
  rejected('nonnew-or-old94carry-raw-op-drift-'+str((no,page)),bad)
for key in ['/CropBox','/TrimBox','/BleedBox','/ArtBox','/Annots']:
 def bad(key=key):r=source_fixture(33);before=m.snapshot(r,11,h);r.pages[26][NameObject(key)]=ArrayObject()if key=='/Annots'else RectangleObject([0,0,960,540]);return m.verify_saved(before,r,11,[],h)
 rejected('target-original-presence-'+key,bad)
for key in ['annotations','catalogExceptPages','infoPresence','info','fonts','embeddedMp4','namesOriginalByteProjection']:
 def bad(key=key):r=source_fixture(33);before=m.snapshot(r,11,h);before[key]='different';return m.verify_saved(before,r,11,[],h)
 rejected('saved-whole-native-global-'+key,bad)
 def bad_transfer(key=key):r=source_fixture(33);a=m.snapshot(r,11,h);b=copy.deepcopy(a);b[key]='different';return m.verify_document_transfer(a,b,11)
 rejected('current-to-old94-whole-global-'+key,bad_transfer)
def lost_stream():r=source_fixture(33);before=m.snapshot(r,11,h);before['resourceStreams']['a-not-existing-stream']+=1;return m.verify_saved(before,r,11,[],h)
rejected('all-original-resource-stream-multiplicities-not-just-hash-set',lost_stream)

# Current->94 wrapper must rederive the native roles, clip states and exact model.
def transfer_fixture(kind='valid',no=11,page=27):
 q=row_fixture(no,page);models=[{'decoded':q['contentDecodedSha256'],'streams':[],'opsSha':q['allOperationsSha256'],'glyphSha':q['originalAllGlyphRecordsSha256'],'text':'native','resources':{},'resourceSha':'r','boxes':{},'ops':[],'glyphs':[]},{'decoded':q['contentDecodedSha256'],'streams':[],'opsSha':q['allOperationsSha256'],'glyphSha':q['originalAllGlyphRecordsSha256'],'text':'native','resources':{},'resourceSha':'r','boxes':{},'ops':[],'glyphs':[]}];groups=copy.deepcopy(q['exactDirectSiblingGroups']);called=[]
 if kind.startswith('model-'):models[1][kind[6:]]='changed'
 if kind=='native-parent':groups[0]['parentStart']=9
 state={'matrix':(1,0,0,1,0,0),'clipPt':[0,0,960,540]};states={q['candidateInclusiveSpan'][0]:state,q['candidateInclusiveSpan'][1]+1:state}
 if kind=='boundary-state':states[q['candidateInclusiveSpan'][1]+1]={'matrix':(1,0,0,1,1,0),'clipPt':[0,0,960,540]}
 result={'envelopes':copy.deepcopy(q['oldClipEnvelopes'])}
 if kind=='clip-union':result['envelopes'][0]['boundsPage1280px']=[0,0,1280,720]
 def remove(*args):called.append('remove');return result
 hh={**h,'ppt':types.SimpleNamespace(group_rows=lambda *a:(groups,[])),'boundary':types.SimpleNamespace(select_native_boundary_span=lambda g:(None,None,g)),'nested':types.SimpleNamespace(select_nested_native_boundary_span=lambda g:{'groups':g}),'v':types.SimpleNamespace(graphics_before_every_op=lambda ops:states),'q2':types.SimpleNamespace(path_state=lambda ops,i:{'path':False}),'base':types.SimpleNamespace(remove_span=remove)}
 with patch.object(m,'target_model',side_effect=models):out=m.transfer_and_remove(None,None,None,None,q,hh)
 equal(called,['remove']);equal(out['envelopes'],q['oldClipEnvelopes'])
passed('transfer-recomputes-both-native-role-boundaries-and-clips-before-removal',transfer_fixture)
for key in [(12,24),(15,18),(15,24)]:passed('direct-or-nested-native-reselection-'+str(key),lambda key=key:transfer_fixture(no=key[0],page=key[1]))
for kind in ['model-decoded','model-streams','model-opsSha','model-glyphSha','model-text','model-resources','model-resourceSha','model-boxes','native-parent','boundary-state','clip-union']:rejected('transfer-'+kind,lambda kind=kind:transfer_fixture(kind))
for kind in ['native-parent','boundary-state','clip-union']:rejected('nested-transfer-'+kind,lambda kind=kind:transfer_fixture(kind,no=15,page=24))

def removal_fixture():
 w=PdfWriter();page=w.add_blank_page(960,540);font=DictionaryObject({NameObject('/Type'):NameObject('/Font'),NameObject('/Subtype'):NameObject('/Type1'),NameObject('/BaseFont'):NameObject('/Helvetica'),NameObject('/Encoding'):NameObject('/WinAnsiEncoding')});page[NameObject('/Resources')]=DictionaryObject({NameObject('/Font'):DictionaryObject({NameObject('/F1'):w._add_object(font)})});page[NameObject('/Contents')]=w._add_object(stream(b'q BT /F1 12 Tf 1 0 0 1 20 500 Tm (OUTSIDE_A) Tj ET q 100 100 200 200 re W n 150 150 20 20 re f Q BT /F1 12 Tf 1 0 0 1 20 20 Tm (OUTSIDE_B) Tj ET Q'));r=reopen(w);page=r.pages[0];cs,fonts,glyphs,text=h['proof'].page_model(page,r);groups,_=h['ppt'].group_rows(cs.operations,glyphs);selected=[g for g in groups if g['depth']==2];equal(len(selected),1);g=selected[0];start,end=g['start'],g['end'];outside=cs.operations[:start]+cs.operations[end+1:];states=h['v'].graphics_before_every_op(cs.operations);state=lambda i:{'matrix':list(states[i]['matrix']),'clipPt':states[i]['clipPt'],**h['q2'].path_state(cs.operations,i)};q={'status':'structurally_eligible_only_not_repair_approval','errors':[],'candidateInclusiveSpan':[start,end],'exactDirectSiblingGroups':m.project_groups(selected),'contentDecodedSha256':m.sha(page.get_contents().get_data()),'allOperationsSha256':base.op_sha(cs.operations),'originalAllGlyphRecordsSha256':m.sha(base.json_bytes(glyphs)),'preservedOutsideOperationsSha256':base.op_sha(outside),'retainedNativeGlyphRecordsSha256':m.sha(base.json_bytes(h['q2'].strip_op([x for x in glyphs if not start<=x['op']<=end]))),'spanBoundaryGraphicsStateBefore':state(start),'spanBoundaryGraphicsStateAfter':state(end+1),'oldClipEnvelopes':h['v'].old_clip_envelopes(page,r,{'candidate':{'groups':selected}})};return r,page,q
def actual_pure_removal():r,p,q=removal_fixture();out=base.remove_span(p,r,q,h);equal(''.join(x['char']for x in out['retained']),'OUTSIDE_AOUTSIDE_B');equal(len(out['envelopes']),1)
passed('actual-pure-balanced-span-removal-keeps-native-raw-glyph-and-font-state',actual_pure_removal)
for field in ['contentDecodedSha256','allOperationsSha256','originalAllGlyphRecordsSha256','preservedOutsideOperationsSha256','retainedNativeGlyphRecordsSha256']:
 def bad(field=field):r,p,q=removal_fixture();q[field]='0'*64;return base.remove_span(p,r,q,h)
 rejected('actual-removal-strict-byte-evidence-'+field,bad)
for name,fn in [('hash',lambda q:q['exactDirectSiblingGroups'][0].update(operationsSha256='0'*64)),('boundary-state',lambda q:q['spanBoundaryGraphicsStateAfter'].update(matrix=[1,0,0,1,1,0])),('clip-rewrite',lambda q:q['oldClipEnvelopes'][0].update(boundsPt=[0,0,960,540])),('extra-clip',lambda q:q['oldClipEnvelopes'].append(copy.deepcopy(q['oldClipEnvelopes'][0]))),('partial-span',lambda q:q['candidateInclusiveSpan'].__setitem__(1,q['candidateInclusiveSpan'][1]-1))]:
 def bad(fn=fn):r,p,q=removal_fixture();fn(q);return base.remove_span(p,r,q,h)
 rejected('actual-removal-no-guess-'+name,bad)

def transfer_record():return{'targetCount':4,'targetNativeSiblingGroupCount':25,'allFourTargetTransferComparisonsExact':True,'differences':[],'actualNewCandidateCreated':False,'repairApproval':False,'targets':[{'lessonNo':q['lessonNo'],'page':q['page'],'candidateInclusiveSpan':q['candidateInclusiveSpan'],'exactDirectSiblingGroups':q['exactDirectSiblingGroups'],'checks':{str(i):True for i in range(16)}}for q in rows_fixture()]}
passed('pinned-readonly-transfer-reference-not-approval',lambda:m.verify_transfer_reference(transfer_record(),rows_fixture()))
for key,value in [('targetCount',5),('targetNativeSiblingGroupCount',24),('allFourTargetTransferComparisonsExact',False),('differences',['x']),('actualNewCandidateCreated',True),('repairApproval',True)]:
 def bad(key=key,value=value):t=transfer_record();t[key]=value;return m.verify_transfer_reference(t,rows_fixture())
 rejected('transfer-metadata-'+key,bad)
for name,fn in [('row-reorder',lambda t:t['targets'].reverse()),('wrong-span',lambda t:t['targets'][0].update(candidateInclusiveSpan=[1,2])),('false-check',lambda t:t['targets'][0]['checks'].update({'0':False})),('incomplete-checks',lambda t:t['targets'][0]['checks'].pop('0'))]:
 def bad(fn=fn):t=transfer_record();fn(t);return m.verify_transfer_reference(t,rows_fixture())
 rejected('transfer-actual-fields-'+name,bad)

# Exact pixel-cell union: do not replace many clips by their bounding rectangle.
zero=m.np.zeros((720,1280,3),dtype=m.np.uint8);env=[{'boundsPage1280px':[10,10,20,20]},{'boundsPage1280px':[40,40,50,50]}];frame=[70,70,10,10]
for x,y in [(10,10),(19,19),(40,40),(49,49),(70,70),(79,79)]:
 def positive(x=x,y=y):b=zero.copy();b[y,x,0]=1;equal(m.exact_pixel_array_proof(zero,b,env,frame)['changedOutside'],0)
 passed('zero-padding-union-contained-pixel-'+str((x,y)),positive)
for x,y in [(0,0),(20,20),(30,30),(60,60),(80,80),(1279,719)]:
 def bad(x=x,y=y):b=zero.copy();b[y,x,0]=1;return m.exact_pixel_array_proof(zero,b,env,frame)
 rejected('union-hole-or-outside-single-pixel-'+str((x,y)),bad)
for badenv,badframe in [([],frame),([{'boundsPage1280px':[-1,0,1,1]}],frame),([{'boundsPage1280px':[2,2,1,1]}],frame),(env,[70,70,float('nan'),10]),(env,[70,70,10])]:rejected('pixel-scope-invalid-'+repr((badenv,badframe)),lambda badenv=badenv,badframe=badframe:m.exact_pixel_array_proof(zero,zero,badenv,badframe))
rejected('not-1280x720-native-geometry',lambda:m.exact_pixel_array_proof(zero[:10],zero[:10],env,frame))

# Synthetic stage receipt contracts; no actual stage/receipt is opened.
def record(relative,source,section,no,i):
 rel=relative.replace('\\','/');suffix=Path(section)/(f'A{no:02d}'if no else'')/rel;return{'relative':relative,'path':str(source/rel),'sha256':'a'*64,'bytes':10,'backup':str(m.T/'backups'/suffix),'staging':str(m.T/'staging'/suffix),'sourceIdentity':{'dev':'1','ino':str(i),'nlink':1},'backupIdentity':{'dev':'1','ino':str(i+1),'nlink':1},'stagingIdentity':{'dev':'1','ino':str(i+2),'nlink':1},'sourceRealPath':str(source/rel),'backupRealPath':str(m.T/'backups'/suffix),'stagingRealPath':str(m.T/'staging'/suffix)}
def receipt_fixture():
 r={'schemaVersion':1,'kind':'a11_a12_a15_four_tight_edges_dual_baseline_preservation','materialRoot':str(m.T),'stageTool':{'path':str(m.STAGE),'sha256':m.STAGE_SHA},'canonicalWrites':0,'pdfAuthoring':0,'voiceWrites':0,'ttsCalls':0,'reviewApprovalsCreated':False,'publicationAllowed':False,'crossBaselineTransferProved':False,'pixelOrVisualReviewPerformed':False,'noWholeQ34NamespaceFreeze':True,'framePtConvention':'xyxy_bounds_not_xywh','selectedPageCount':96,'newDeltaPageCount':4,'preservedNonDeltaPageCount':92,'carriedForwardPageCount':8,'currentSources':[],'candidateBases':[],'supportingEvidence':[],'protectedStableFiles':[{}]*931,'closures':[{}]*22}
 for no,s in m.SCOPE.items():
  source=m.PUBLIC/'大学物理A和B/大学物理A'/s['name'];names=sorted(m.CORE|{f'assets/{i:03d}.svg'for i in range(s['files']-len(m.CORE))});files=[record(x,source,'currentSources',no,no*1000+i*3)for i,x in enumerate(names)];next(f for f in files if f['relative']=='lesson.pdf')['sha256']=s['pdf'];r['currentSources'].append({'courseId':'dawua','lessonNo':no,'sourceDirectory':str(source),'pdfSha256':s['pdf'],'deltaTargetPages':s['targets'][:],'carriedForwardTargets':s['carry'][:],'files':files});source=m.M/f'candidates/remaining94-form-002/dawua-{no}';files=[record(x,source,'candidateBases',no,100000+no*1000+i*3)for i,x in enumerate(m.candidate_names(no))];next(f for f in files if f['relative']=='lesson.pdf')['sha256']=s['candidate'];r['candidateBases'].append({'courseId':'dawua','lessonNo':no,'sourceDirectory':str(source),'pdfSha256':s['candidate'],'pageCount':s['pages'],'files':files})
 r['supportingEvidence']=[record(f'synthetic/support{i:03d}.json',m.M,'supportingEvidence',None,300000+i*3)for i in range(72)];return r
passed('fixed-actual-receipt-shape-synthetic-not-actualverify',lambda:equal(m.validate_receipt(receipt_fixture())['selectedPageCount'],96))
for key,value in [('kind','other'),('schemaVersion',True),('materialRoot','D:/other'),('canonicalWrites',1),('pdfAuthoring',1),('voiceWrites',1),('ttsCalls',1),('publicationAllowed',True),('reviewApprovalsCreated',True),('crossBaselineTransferProved',True),('pixelOrVisualReviewPerformed',True),('noWholeQ34NamespaceFreeze',False),('framePtConvention','xywh'),('selectedPageCount',97),('newDeltaPageCount',5),('preservedNonDeltaPageCount',91),('carriedForwardPageCount',7)]:
 def bad(key=key,value=value):r=receipt_fixture();r[key]=value;return m.validate_receipt(r)
 rejected('backup-contract-'+key,bad)
for name,fn in [('current-order',lambda r:r['currentSources'].reverse()),('candidate-missing',lambda r:r['candidateBases'].pop()),('currentSHA',lambda r:r['currentSources'][0].update(pdfSha256='0'*64)),('baseSHA',lambda r:r['candidateBases'][0].update(pdfSha256='0'*64)),('carry-missing',lambda r:r['currentSources'][0].update(carriedForwardTargets=[])),('source-wrong',lambda r:r['currentSources'][0].update(sourceDirectory='D:/other')),('missing-core',lambda r:r['currentSources'][0]['files'].pop()),('candidate-missing-donor',lambda r:r['candidateBases'][0]['files'].pop()),('extra-support',lambda r:r['supportingEvidence'].append(copy.deepcopy(r['supportingEvidence'][0]))),('protected-incomplete',lambda r:r['protectedStableFiles'].pop()),('closure-incomplete',lambda r:r['closures'].pop())]:
 def bad(fn=fn):r=receipt_fixture();fn(r);return m.validate_receipt(r)
 rejected('complete-preservation-contract-'+name,bad)
for name,fn in [('traversal',lambda f:f.update(relative='../escape')),('empty-relative',lambda f:f.update(relative='')),('drive-relative',lambda f:f.update(relative='C:escape')),('badHash',lambda f:f.update(sha256='x')),('boolSize',lambda f:f.update(bytes=True)),('sourcepath',lambda f:f.update(path='D:/other')),('backuppath',lambda f:f.update(backup=f['staging'])),('stagingpath',lambda f:f.update(staging='D:/outside')),('hardlink',lambda f:f.update(backupIdentity=copy.deepcopy(f['sourceIdentity']))),('boolNlink',lambda f:f['sourceIdentity'].update(nlink=True)),('nlink2',lambda f:f['stagingIdentity'].update(nlink=2)),('realalias',lambda f:f.update(backupRealPath=f['sourceRealPath']))]:
 def bad(fn=fn):r=receipt_fixture();fn(r['currentSources'][0]['files'][0]);return m.validate_receipt(r)
 rejected('independent-double-record-'+name,bad)
passed('Node-and-Python-device-identities-explicitly-not-compared',lambda:equal(m.identity(types.SimpleNamespace(st_dev=17558655348685585717,st_ino=9,st_nlink=1)),('17558655348685585717','9',1)))

for describe,pre,auth,result in [(False,False,False,'preflight'),(False,True,False,'preflight'),(False,False,True,'author'),(True,False,False,'describe')]:passed('exclusive-CLI-'+result+str(pre),lambda describe=describe,pre=pre,auth=auth,result=result:equal(m.validate_invocation(argparse.Namespace(attempt=m.ATTEMPT,describe=describe,preflight_only=pre,authoring_authorized=auth)),result))
for attempt in ['a01-a02-a04-complete-diagrams-001','remaining94-form-002','../old','other','']:
 rejected('never-override-old-or-arbitrary-attempt-'+attempt,lambda attempt=attempt:m.validate_invocation(argparse.Namespace(attempt=attempt,describe=False,preflight_only=False,authoring_authorized=True)))
for d,p,a in [(False,True,True),(True,True,False),(True,False,True),(True,True,True)]:rejected('mode-conflict-'+str((d,p,a)),lambda d=d,p=p,a=a:m.validate_invocation(argparse.Namespace(attempt=m.ATTEMPT,describe=d,preflight_only=p,authoring_authorized=a)))
for no,s in m.SCOPE.items():
 passed('exact-old94-dependency-names-'+str(no),lambda no=no:equal(len(m.candidate_names(no)),{11:14,12:11,15:16}[no]))
 for page in s['targets']+s['carry']:passed('private-output-png-'+str((no,page)),lambda no=no,page=page:equal(m.output_name(no,f'p{page:03d}-candidate.png').parent,m.OUTPUT/f'dawua-{no}'))
 for page in s['carry']:rejected('no-repaired-carry-donor-'+str((no,page)),lambda no=no,page=page:m.output_name(no,f'p{page:03d}-vector-donor.pdf'))
for no,name in [(True,'lesson.pdf'),(1,'lesson.pdf'),(14,'lesson.pdf'),(11,'../lesson.pdf'),(11,'voice.wav'),(12,'p031-base.png'),(15,'p000-candidate.png')]:rejected('output-never-escape-'+str((no,name)),lambda no=no,name=name:m.output_name(no,name))
def existing_attempt():
 c={'lessons':[{'lesson':no,'rows':[{'q':q}for q in rows_fixture()if q['lessonNo']==no]}for no in m.SCOPE],'fixedRows':rows_fixture(),'h':h}
 with patch.object(m,'recheck',lambda c:None),patch.object(Path,'exists',lambda p:True),patch.object(base,'exact_directory',forbidden):m.author(c)
rejected('existing-even-empty-attempt-preserved-before-first-write',existing_attempt)
def wrong_context():
 with patch.object(m,'recheck',lambda c:None),patch.object(Path,'exists',forbidden):m.author({'lessons':[{'lesson':11,'rows':[]}],'fixedRows':[]})
rejected('foreign-incomplete-context-cannot-reach-output',wrong_context)
def no_actual_default():
 with patch.object(m,'preflight',lambda:{}),patch.object(m,'author',forbidden),patch.object(m,'verify_node_snapshot',forbidden),patch('sys.stdout',io.StringIO()):m.main([])
passed('default-only-mocked-readonly-preflight-no-author',no_actual_default)
def no_actual_describe():
 with patch.object(m,'preflight',forbidden),patch.object(m,'author',forbidden),patch.object(m,'verify_node_snapshot',forbidden),patch('sys.stdout',io.StringIO()):m.main(['--describe'])
passed('describe-dispatch-only-mocked-no-preflight-no-write',no_actual_describe)
passed('legacy-scope-and-Form-kernel-pins-not-expanded',lambda:equal((m.FORM_SHA,m.BASE_SHA),( 'd34b297ff9dd71e2881b84cfa54aa4f3c923f3743fc913fd9d2f391cb497d71a','af3b0d4538eacc822ddcfcb715c862d1ce11a038edb222839c94c637593895a2')))

# V2 codec regression seam: actual verify_node_snapshot function and original
# strict receipt validator, but a synthetic receipt, fake ledger and mocked
# subprocess. No Node process/verifier or actual receipt is touched here.
def node_proof_fixture():return{'receipt':{'path':str(m.RECEIPT),'sha256':m.RECEIPT_SHA},'currentSources':[{'lessonNo':n,'files':m.SCOPE[n]['files']}for n in m.SCOPE],'candidateBases':[{'lessonNo':n,'files':len(m.candidate_names(n))}for n in m.SCOPE],'supportingEvidence':72,'protectedStableFiles':931,'canonicalWrites':0,'pdfAuthoring':0,'publicationAllowed':False}
def node_stdout_fixture(raw):
 reads=[];calls=[]
 class SyntheticLedger:
  def read(self,path,expected):
   reads.append((path,expected));return m.json_bytes(receipt_fixture())if path==m.RECEIPT else b'synthetic-code-byte-placeholder'
 def run(args,**kwargs):
  calls.append((args,kwargs));equal(args,[str(m.NODE),str(m.STAGE),'--verify']);equal(kwargs,{'cwd':m.REPO,'stdin':m.subprocess.DEVNULL,'capture_output':True,'check':True,'timeout':900});return types.SimpleNamespace(stdout=raw)
 with patch.object(m.subprocess,'run',run):out=m.verify_node_snapshot(SyntheticLedger())
 equal(reads,[(m.STAGE,m.STAGE_SHA),(m.NODE,m.RUNTIME_PINS[m.NODE]),(m.RECEIPT,m.RECEIPT_SHA)]);equal(len(calls),1);return out
for bom in [False,True]:
 def good(bom=bom):p=node_proof_fixture();raw=(b'\xef\xbb\xbf'if bom else b'')+(json.dumps(p,ensure_ascii=False)+'\n').encode('utf-8');equal(node_stdout_fixture(raw),p)
 passed('V2-actual-contract-UTF8-Chinese-JSON-'+('BOM'if bom else'noBOM'),good)
for name,raw in [('invalid-leading-byte',b'\xff{}'),('invalid-interior-byte',b'{"x":"\xc3("}'),('truncated-multibyte',b'{"x":"\xe4\xb8'),('UTF8-surrogate',b'{"x":"\xed\xa0\x80"}'),('UTF16-not-accepted',b'\xff\xfe{\x00}\x00'),('incomplete-JSON',b'{'),('two-JSON-values',b'{}\n{}')]:rejected('V2-node-stdout-strict-reject-'+name,lambda raw=raw:node_stdout_fixture(raw))
for name,fn in [('receiptSHA',lambda p:p['receipt'].update(sha256='0'*64)),('receiptPath',lambda p:p['receipt'].update(path='D:/other')),('canonicalWrites',lambda p:p.update(canonicalWrites=1)),('pdfAuthoring',lambda p:p.update(pdfAuthoring=1)),('publicationAllowed',lambda p:p.update(publicationAllowed=True))]:
 def bad(fn=fn):p=node_proof_fixture();fn(p);return node_stdout_fixture(json.dumps(p,ensure_ascii=False).encode('utf-8'))
 rejected('V2-standard-decoding-does-not-weaken-protocol-'+name,bad)

print(json.dumps({'pureCasesPassed':len(checks),'checks':checks,'actualPreflightOrAuthorRun':False,'actualNodeVerifierRun':False,'courseInputOrReceiptRead':False,'filesystemPdfOrPngWrites':0,'modelOrNetworkActions':0},ensure_ascii=False))

