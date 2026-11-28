"""V2 private 34-lesson/94-page author with separately proved vector Forms.

Import/preflight do not author. Root must review all helpers and run the PDF edit
marker before invoking --authoring-authorized. SVG and PNG have separate gates.
The frozen V1 and failed remaining94-001 attempt remain immutable. No old
no-XObject gate is changed, monkeypatched, bypassed or relaxed.
"""
from __future__ import annotations
import argparse
import copy
import importlib.util
import json
import math
import os
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from lxml import etree as E
from PIL import Image
import numpy as np
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, ContentStream, DecodedStreamObject, DictionaryObject, NameObject, StreamObject

import patch_vector_pdf_fragments as proof
import repair_physics_a_layout_candidates as previous

sys.dont_write_bytecode = True
REPO = Path(__file__).resolve().parent.parent
WORK = previous.WORK
PROBE_DIR = WORK/'probes/remaining_36/0cb47fd59c5323314e9c3bd3ec6d57c4cc2ae2b5b6c938ee2f9e0f1587536a16'
CLASS_FILE = PROBE_DIR/'classification_8c97d9a06a436d45_mapping/diagram_classification.json'
QUAL_FILE = PROBE_DIR/'qualification_e634a750f8a0fa57/svg_span_qualification.json'
QUAL_TOOL = WORK/'probes/qualify_remaining_87_svg_spans.py'
QUAL_TOOL_SHA = 'e634a750f8a0fa5714d71fe8b1b4b695b8cf43d1869ecd86d7bb1d7e264a871a'
PREVIOUS_AUTHOR_SHA = '2ea6bbfbb2876826235d9dcfee21d6c68a0e514a2300d9da2b7bd18b24d0261b'
V1_AUTHOR_SHA='4ff2d32410649829f03772efc8131d96e1848c44c7f151706afd369fa06f293f'
FORM_TOOL=REPO/'tools/physics_form_vector_donor.py'
FORM_TOOL_SHA='d34b297ff9dd71e2881b84cfa54aa4f3c923f3743fc913fd9d2f391cb497d71a'
# Separate finalized helper. Root must review it with this caller before any
# real preflight/author invocation. Importing this caller does not import it.
PNG_TOOL = REPO/'tools/physics_original_png_donor.py'
PNG_TOOL_SHA = '58b02329887f49c176ab5addfba8f7492c3eec3350e5de0869253f3597f06520'
PINS = {
 'USER_AUTHORIZATION.json': '6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8',
 'BACKUP_RECEIPT.json': 'bdb01aee0bb7b5fc8ff812dce0710273df07c58e81055b089766b448d6341d0d',
 'remaining_originals_36/BACKUP_RECEIPT.json': '80289440bdef0f369bb197b9f7d4209328fad3fcd83cfac9cc8fcfa939ffda1a',
 'CONFIRMED_ANSWER_CLIPPING_SCOPE.json': '512c07d64307c5136baf463147536a4e4f8e25c161c8610a0f4039ab984b8278',
 'probes/remaining_36/0cb47fd59c5323314e9c3bd3ec6d57c4cc2ae2b5b6c938ee2f9e0f1587536a16/structural_probe.json': '50408236c672004d2e3f998238f4e27211c1c6346948700cf9158ae4b46a106e',
 str(CLASS_FILE.relative_to(WORK)).replace('\\','/'): '9d618efa33dfeca6e02a6e78c71b023c0bd6df7c7b37d0f00df2961836ef65ad',
 str(QUAL_FILE.relative_to(WORK)).replace('\\','/'): 'a98250bfdd07d52cfbc78037c22b5a6c78fc88d0f875762542f7cc528d579ac6',
 'candidates/original-svg-001/CANDIDATE_STRUCTURAL_REPORT.json': '9be9d14e38bda355ba90abf6815d7cb3d1b9004acf7c3fde2e3254e9b3247c1a',
 'candidates/remaining94-001/dawua-05/p014-donor.pdf':'c074e69234bc4893f4fde8ccee8de7c38eb44719c3f45123fd4459b31826a70a',
 'candidates/remaining94-001/dawua-05/p014-original-svg-overlay.svg':'f14366bef20c56a40c762a2dde0a4f3f96c7e09f1e0d5d0a074256afdf506426',
 'candidates/remaining94-001/dawua-05/p014-donor-job.json':'d3a38d4e635802401bb17634d1e081be5213c7013b80a3802501020a8c195bbf',
}
PNG_KEYS = {('dawua',5,16),('dawua',11,5),('dawua',14,14),('dawub',16,16),('dawub',19,11),('dawub',19,27),('dawub',20,22)}
WRAPPED_KEYS = {('dawua',15,30),('dawua',16,9),('dawua',17,15),('dawua',20,11)}
BOX_KEYS = ('/MediaBox','/CropBox','/TrimBox','/BleedBox','/ArtBox','/Rotate','/UserUnit')
require, sha, file_sha = previous.require, previous.sha, previous.file_sha


def load_module(file, expected, name):
    require(isinstance(expected,str) and re.fullmatch(r'[0-9a-f]{64}',expected), 'Helper has not been finalized/review-pinned: '+str(file))
    previous.regular(file)
    require(file_sha(file)==expected, 'Reviewed helper drift: '+str(file))
    spec=importlib.util.spec_from_file_location(name,file)
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def key(row):
    return (row['courseId'],row['lessonNo'],row['page'])


def unique_pages(rows):
    found={key(row):row for row in rows}
    require(len(rows)==94 and len(found)==94, 'Exact 94 unique pages required')
    return found


def validate_scope(scope, data, mapping, qualifications):
    lookups=[unique_pages(x['pages']) for x in (data,mapping,qualifications)]
    selected={(r['courseId'],r['lessonNo'],p) for r in scope['lessons'] if not(r['courseId']=='dawua' and r['lessonNo']<=4) for p in r['pages']}
    require(len(selected)==94 and all(set(rows)==selected for rows in lookups),'Authority/probe/classification/qualification scope differs')
    require(len({(c,n) for c,n,p in selected})==34,'Exact 34 lesson candidates required')
    require(Counter(r['primaryRecoveryClass'] for r in mapping['pages'])=={'standalone_outlined_svg':87,'original_raster':7},'Exact 87 outlined/7 raster split required')
    require({key(r) for r in mapping['pages'] if r['primaryRecoveryClass']=='original_raster'}==PNG_KEYS,'Raster class may not spread beyond seven fixed pages')
    for k in selected:
        p,m,q=(rows[k] for rows in lookups)
        require(m['diagramPictureIndex']==1 and q['diagramPictureIndex']==1 and m['diagramMappingEvidenceSufficient'] is True,'Only independently mapped picture index 1 may change')
        require(m['pptDiagram']==p['pictures'][1] and m['sourceDiagram']==p['sourcePage']['assets'][0], 'Mapped diagram identity differs')
        require(q['candidateInclusiveSpan']==m['candidate']['candidateInclusiveSpan'] and q['errors']==[], 'Exact qualified span/errors differ')
        wanted='distinct_resource_audit_required' if k in PNG_KEYS else 'structurally_eligible_only_not_repair_approval'
        require(q['status']==wanted,'Qualification status differs; raster may not use SVG approval')
        if k in WRAPPED_KEYS:
            require(q['externalVectorTextPreservation']['knownPreviouslyVectorTextPatchedPage'] is True and q['externalVectorTextPreservation']['outsideRootGroupsRetained'],'Outside vector text must be explicitly preserved')
    return lookups


def page_boxes(page):
    return {name:proof.semantic(page.raw_get(name)) for name in BOX_KEYS if name in page}


def restore_original_box_entries(page,original_entries):
    # pypdf's convenience cropbox access can materialize a missing /CropBox
    # during merging. Preserve original dictionary presence as well as values;
    # neither an original box nor an absent box is silently normalized away.
    for name in BOX_KEYS:
        if name in original_entries:page[NameObject(name)]=original_entries[name]
        elif name in page:del page[name]


def original_resource_ledger(page):
    resources=proof.obj(page.get('/Resources',DictionaryObject()))
    require(isinstance(resources,DictionaryObject),'Original Resources must be a dictionary')
    ledger={}
    for category,value in resources.items():
        value=proof.obj(value)
        if isinstance(value,DictionaryObject) and not isinstance(value,StreamObject):
            ledger[str(category)]={'kind':'named_dictionary','entries':{str(name):proof.fingerprint(entry) for name,entry in value.items()}}
        elif category=='/ProcSet':
            require(isinstance(value,ArrayObject),'Original ProcSet must be an array')
            ledger[str(category)]={'kind':'procset_items','items':[proof.fingerprint(item) for item in value]}
        else:
            ledger[str(category)]={'kind':'exact_value','sha256':proof.fingerprint(value)}
    return ledger


def verify_original_resource_ledger(page,original):
    current=original_resource_ledger(page)
    count=0
    for category,wanted in original.items():
        require(category in current and current[category]['kind']==wanted['kind'],'Original resource category removed/retyped: '+category)
        actual=current[category]
        if wanted['kind']=='named_dictionary':
            require(all(actual['entries'].get(name)==h for name,h in wanted['entries'].items()),'Original named resource removed/changed: '+category)
            count+=len(wanted['entries'])
        elif wanted['kind']=='procset_items':
            have,need=Counter(actual['items']),Counter(wanted['items'])
            require(all(have[h]>=n for h,n in need.items()),'An original ProcSet item was removed')
        else:require(actual['sha256']==wanted['sha256'],'Original scalar/array resource entry changed: '+category)
    return {'allOriginalCategoryNameEntriesSemanticallyIdentical':True,'newDonorResourceNamesAllowed':True,
        'originalCategoryCount':len(original),'originalNamedEntryCount':count,
        'originalLedgerSha256':sha(json.dumps(original,sort_keys=True,separators=(',',':')).encode('utf8')),
        'procSetOriginalItemsRetained':True}


def qualified_original_png_color_space(page,qualification):
    image_proof=qualification['originalImageResourceProof']
    resources=proof.obj(page['/Resources'])
    image=proof.obj(proof.obj(resources['/XObject'])[image_proof['name']])
    require(image.get('/Type')=='/XObject' and image.get('/Subtype')=='/Image' and proof.fingerprint(image)==image_proof['semanticSha256'],'Qualified original PNG image resource changed')
    require('/ColorSpace' in image,'Qualified original image ColorSpace is absent')
    # Pass the original object, never infer DeviceRGB from ICC /N=3. The pinned
    # distinct helper must clone the exact original encoded ICC stream.
    return image.raw_get('/ColorSpace')


def graphics_before_every_op(ops):
    """Actual inherited rectangular clip and CTM, including old outer wraps.

    PDF current paths are NOT q/Q state. Unknown/non-rectangular clipping fails
    closed; there is no bbox-based approximation of an unknown clipping path.
    """
    matrix=(1.,0.,0.,1.,0.,0.)
    clip=[0.,0.,960.,540.]
    stack=[]
    before=[];path_rects=[];nonrect=False;pending_clip=None
    endings=(b'n',b'S',b's',b'f',b'f*',b'F',b'B',b'B*',b'b',b'b*')
    for args,op in ops:
        before.append({'matrix':matrix,'clipPt':clip[:]})
        if op==b'q':stack.append((matrix,clip[:]))
        elif op==b'Q':
            require(bool(stack),'Original CTM stack underflow')
            matrix,clip=stack.pop()
        elif op==b'cm':
            values=tuple(map(float,args))
            require(len(values)==6 and all(math.isfinite(v) for v in values),'Invalid original CTM')
            matrix=previous.multiply(matrix,values)
        elif op==b're':
            # Painted rectangles can be rotated; only a later W/W* requires
            # their exact axis-aligned clip proof, so defer this distinction.
            path_rects.append((list(args),matrix))
        elif op in (b'm',b'l',b'c',b'v',b'y',b'h'):nonrect=True
        elif op in (b'W',b'W*'):
            require(not nonrect and len(path_rects)==1 and pending_clip is None,'Unknown/nonrectangular original active clip')
            pending_clip=previous.bounds_rect(*path_rects[0])
        elif op in endings:
            if pending_clip is not None:clip=previous.intersect(clip,pending_clip)
            path_rects=[];nonrect=False;pending_clip=None
    require(not stack,'Unbalanced original CTM stack')
    require(pending_clip is None,'Original pending clipping path never terminated')
    return before


def matrix_before_every_op(ops):
    return [state['matrix'] for state in graphics_before_every_op(ops)]


def old_clip_envelopes(page,reader,mapped):
    ops=ContentStream(page.get_contents(),reader).operations
    transforms=graphics_before_every_op(ops)
    envelopes=[]
    for group in mapped['candidate']['groups']:
        i=group['start']
        require(ops[i][1]==b'q' and ops[i+1][1]==b're' and ops[i+2][1] in (b'W',b'W*') and ops[i+3][1]==b'n','Unknown original diagram sibling clip prefix')
        raw_rect=previous.bounds_rect(ops[i+1][0],transforms[i+1]['matrix'])
        rect=previous.intersect(raw_rect,transforms[i+1]['clipPt'])
        envelopes.append({'clipOperator':i+1,'originalRawRect':list(map(float,ops[i+1][0])),
             'ctm':list(transforms[i+1]['matrix']),'inheritedActiveClipPt':transforms[i+1]['clipPt'],
             'rawTransformedBoundsPt':raw_rect,'boundsPt':rect,
             'boundsPage1280px':[rect[0]*4/3,(540-rect[3])*4/3,rect[2]*4/3,(540-rect[1])*4/3]})
    require(envelopes,'No exact original clip envelope')
    return envelopes


def retained_block_in_written_ops(ops,expected,operation_sha):
    require(expected,'Empty original outside operator sequence')
    size=len(expected)
    # Canonical operator serialization preserves original raw text bytes. A
    # single full outside sequence must survive, including all outer supplements.
    anchor=operation_sha(expected[:min(10,size)])
    candidates=[i for i in range(len(ops)-size+1) if operation_sha(ops[i:i+min(10,size)])==anchor]
    target_sha=operation_sha(expected)
    matches=[i for i in candidates if operation_sha(ops[i:i+size])==target_sha]
    require(len(matches)==1,'Original full outside operations were changed/reordered/duplicated after merge')
    return {'writtenStartOperator':matches[0],'operatorCount':size,'operationsSha256':target_sha,'allOriginalOutsideOperationsRetained':True}


def create_svg_overlay(qual,qualifier):
    variant=qual['completeOriginalPptxSvg']
    data=Path(variant['extractedPath']).read_bytes()
    require(sha(data)==variant['sha256'],'Complete source SVG changed')
    details=qualifier.probe.image_details(data,'.svg')
    require(details['assetClass']=='outlined_standalone_svg' and all(variant.get(k)==v for k,v in details.items()),'Original standalone SVG details changed')
    root=qualifier.probe.parse(data)
    require(not root.findall('.//{'+previous.SVG+'}style'),'Style-bearing SVG needs an explicit separate audit')
    frame=[v/9525 for v in qual['originalFrameEMU']]
    require(frame==qual['originalFrame1280px'],'Exact original EMU frame differs')
    placed=copy.deepcopy(root)
    for name,value in zip(('x','y','width','height'),frame):placed.set(name,repr(value))
    placed.set('preserveAspectRatio','xMidYMid meet')
    require([E.tostring(n,method='c14n') for n in root]==[E.tostring(n,method='c14n') for n in placed],'An original SVG descendant changed')
    outer=E.Element('{'+previous.SVG+'}svg',nsmap={None:previous.SVG},width='1280',height='720',viewBox='0 0 1280 720')
    defs=E.SubElement(outer,'{'+previous.SVG+'}defs')
    clip=E.SubElement(defs,'{'+previous.SVG+'}clipPath',id='exact-original-picture-frame',clipPathUnits='userSpaceOnUse')
    E.SubElement(clip,'{'+previous.SVG+'}rect',**{k:repr(v) for k,v in zip(('x','y','width','height'),frame)})
    wrapper=E.SubElement(outer,'{'+previous.SVG+'}g',**{'clip-path':'url(#exact-original-picture-frame)'})
    wrapper.append(placed)
    return E.tostring(outer,encoding='UTF-8',xml_declaration=True),frame


def same_qualification(actual,frozen):
    require(actual['status']=='structurally_eligible_only_not_repair_approval' and actual['errors']==[],'Actual SVG qualification failed')
    require(all(frozen.get(k)==v for k,v in actual.items()),'Actual SVG qualification differs from pinned qualification evidence')


def verify_svg_donor(reader,source_page,qualification,form_helper):
    # Selection is explicit and fail-closed. An Image/unknown Form must fail
    # the new helper, never fall back to the old no-XObject validator.
    resources=proof.obj(reader.pages[0].get('/Resources',DictionaryObject()))
    xs=proof.obj(resources.get('/XObject',DictionaryObject()))
    require(isinstance(xs,DictionaryObject) and not isinstance(xs,StreamObject),'Invalid donor XObject resource category')
    if not xs:
        gate=previous.donor_proof(reader,source_page,qualification['originalFrame1280px'])
        return {**gate,'route':'no-XObject-outlined-vector','rasterOnly':False}
    gate=form_helper.verify_form_vector_donor(reader,source_page,qualification)
    require(gate['route']=='strict-isolated-form-outlined-vector' and gate['vectorOnly'] is True and gate['rasterOnly'] is False and gate['formCount']>0 and gate['formsFlattened'] is False,'Separate strict Form-vector proof incomplete')
    return gate


def modified_stream(reader,page_no,probe_row,mapped,qualified,qualifier,png_helper):
    page=reader.pages[page_no-1]
    cs,fonts,glyphs,_=proof.page_model(page,reader)
    require(sha(page.get_contents().get_data())==probe_row['contentDecodedSha256'],'Actual target contents drift')
    if mapped['primaryRecoveryClass']=='standalone_outlined_svg':
        same_qualification(qualifier.qualify_page(probe_row,mapped,reader),qualified)
        special={'route':'original-outlined-svg','vectorOnly':True,'rasterOnly':False}
    else:
        # Distinct helper must independently bind Do/image/resource/pixel source.
        helper_modified,special,helper_retained=png_helper.qualify_original_png_span(page,reader,mapped)
        require(special['candidateInclusiveSpan']==mapped['candidate']['candidateInclusiveSpan'] and special['rasterOnly'] is True and special['vectorOnly'] is False,'Exact distinct PNG resource qualification missing')
    start,end=mapped['candidate']['candidateInclusiveSpan']
    outside=cs.operations[:start]+cs.operations[end+1:]
    modified=ContentStream(None,None)
    modified.operations=outside
    want=[{k:v for k,v in g.items() if k!='op'} for g in glyphs if not start<=g['op']<=end]
    got=proof.glyph_model(modified,fonts)[0]
    require([{k:v for k,v in g.items() if k!='op'} for g in got]==want,'Non-diagram glyph raw bytes/font state differ')
    if mapped['primaryRecoveryClass']=='standalone_outlined_svg':
        require(sha(qualifier.probe.json_bytes(want))==qualified['retainedNativeGlyphRecordsSha256'] and qualifier.operation_sha(outside)==qualified['preservedOutsideOperationsSha256'],'Full outside byte/operator evidence differs')
    else:
        require(helper_modified.get_data()==modified.get_data() and helper_retained==want,'Independent PNG removal/raw glyph evidence differs')
        require(special['outsideNativeGlyphRecordsSha256']==sha(png_helper.canonical(want)),'PNG raw retained glyph hash differs')
        require(special['preservedOutsideOperationsSha256']==qualifier.operation_sha(outside),'PNG outside operations evidence differs')
    envelopes=old_clip_envelopes(page,reader,mapped)
    if mapped['primaryRecoveryClass']=='original_raster':
        require(special['oldClipRectanglesPt']==[r['boundsPt'] for r in envelopes] and special['oldClipRectanglesPagePx']==[r['boundsPage1280px'] for r in envelopes],'Independent PNG original CTM/clip evidence differs')
    return modified,want,outside,special,envelopes


def pixel_diff(before,after,envelopes,frame):
    a=np.asarray(Image.open(before).convert('RGB'))
    b=np.asarray(Image.open(after).convert('RGB'))
    require(a.shape==b.shape==(720,1280,3),'Unexpected comparison PNG geometry')
    changed=np.any(a!=b,axis=2)
    allowed=np.zeros((720,1280),dtype=bool)
    rectangles=[r['boundsPage1280px'] for r in envelopes]+[[frame[0],frame[1],frame[0]+frame[2],frame[1]+frame[3]]]
    pixel_rects=[]
    for x,y,xx,yy in rectangles:
        require(all(math.isfinite(v) for v in (x,y,xx,yy)) and x<=xx and y<=yy,'Invalid proved envelope')
        l,t,r,b=max(0,math.floor(x)),max(0,math.floor(y)),min(1280,math.ceil(xx)),min(720,math.ceil(yy))
        allowed[t:b,l:r]=True
        pixel_rects.append([l,t,r,b])
    outside=int(np.count_nonzero(changed&~allowed))
    require(outside==0,'PNG differs outside exact old clips union original new frame')
    return {'sourcePng':str(before),'sourcePngSha256':file_sha(before),'candidatePng':str(after),'candidatePngSha256':file_sha(after),
       'changedPixels':int(np.count_nonzero(changed)),'changedOutsideOldClipUnionNewFrame':outside,'exactOldClipCTMEvidence':envelopes,
       'newOriginalFrame1280px':frame,'pixelCellEnvelopes':pixel_rects,'addedPaddingPixels':0,'humanViewed':False}


def pin(path,expected,pins):
    previous.regular(path)
    require(file_sha(path)==expected,'Pinned source/evidence drift: '+str(path))
    pins[path]=expected


def recheck_pins(pins):
    for file,h in pins.items():
        previous.regular(file)
        require(file_sha(file)==h,'Protected input changed: '+str(file))


def recheck_trees(trees):
    for root,wanted in trees.items():
        require(previous.tree_ledger(root)==wanted,'Private immutable backup/staging/candidate closure changed: '+str(root))


def validate_invocation(args):
    require(args.preflight_only or args.authoring_authorized,'Root PDF edit marker and explicit author flag required')
    require(not(args.preflight_only and args.authoring_authorized),'Read-only preflight and author invocation must be separate')
    require(re.fullmatch(r'remaining94-form-[a-z0-9][a-z0-9_-]{0,20}',args.attempt),'Fresh independent remaining94-form attempt ID required; never retry frozen failed001')


def preflight():
    require((REPO/'tmp').resolve()==previous.FIXED_TMP_REAL and WORK.is_dir() and not WORK.is_symlink() and WORK.resolve()==previous.FIXED_TMP_REAL/'physics_courseware_layout_revision_20261024','Private root realpath changed')
    pins={};trees={}
    pin(Path(__file__),file_sha(Path(__file__)),pins)
    for rel,h in PINS.items():pin(WORK/rel,h,pins)
    pin(REPO/'tools/repair_physics_a_layout_candidates.py',PREVIOUS_AUTHOR_SHA,pins)
    pin(REPO/'tools/repair_remaining_physics_layout_candidates.py',V1_AUTHOR_SHA,pins)
    pin(REPO/'tools/patch_vector_pdf_fragments.py',previous.HELPER_SHA,pins)
    pin(previous.PI_ROOT/'production_plan.json',previous.PLAN_SHA,pins)
    qualifier=load_module(QUAL_TOOL,QUAL_TOOL_SHA,'pinned_svg_qualification')
    pin(QUAL_TOOL,QUAL_TOOL_SHA,pins)
    png_helper=load_module(PNG_TOOL,PNG_TOOL_SHA,'pinned_original_png_donor')
    pin(PNG_TOOL,PNG_TOOL_SHA,pins)
    form_helper=load_module(FORM_TOOL,FORM_TOOL_SHA,'pinned_form_vector_donor')
    pin(FORM_TOOL,FORM_TOOL_SHA,pins)
    probe=qualifier.probe
    data=json.loads((PROBE_DIR/'structural_probe.json').read_bytes())
    mapping=json.loads(CLASS_FILE.read_bytes())
    quals=json.loads(QUAL_FILE.read_bytes())
    scope=json.loads((WORK/'CONFIRMED_ANSWER_CLIPPING_SCOPE.json').read_bytes())
    source,mapped,qualified=validate_scope(scope,data,mapping,quals)
    receipt=json.loads((WORK/'remaining_originals_36/BACKUP_RECEIPT.json').read_bytes())
    lessons=probe.validate_receipt(receipt)
    for (course,no),(row,files) in lessons.items():
        wanted={rel:desc['sha256'] for rel,desc in files.items()}
        for root_name in ('source','backup','staging'):
            root=Path(row[root_name])
            if root_name!='source':trees[root]=wanted
            for rel,desc in files.items():
                file=root/rel
                pin(file,desc['sha256'],pins)
                require(file.stat().st_size==desc['bytes'],'Original material size drift')
    # Preserve the old four candidates, both receipts and their original material.
    old_candidates=WORK/'candidates/original-svg-001'
    trees[old_candidates]=previous.tree_ledger(old_candidates)
    for rel,h in trees[old_candidates].items():pin(old_candidates/rel,h,pins)
    failed=WORK/'candidates/remaining94-001'
    trees[failed]={str(Path(rel).relative_to('candidates/remaining94-001')).replace('\\','/'):h for rel,h in PINS.items() if rel.startswith('candidates/remaining94-001/')}
    first=json.loads((WORK/'BACKUP_RECEIPT.json').read_bytes())
    for row in first['lessons']:
        for root_name in ('source','backup','staging'):
            if root_name!='source':trees[Path(row[root_name])]={desc['relative'].replace('\\','/'):desc['sha256'] for desc in row['files']}
            for desc in row['files']:pin(Path(row[root_name])/desc['relative'],desc['sha256'],pins)
    # Frozen scripts/reviews and already-complete WAVs are protected. Live
    # unfinished audio workers may legitimately create NEW voices concurrently;
    # this author neither reads their mutable checkpoint as an approval nor writes it.
    plan=json.loads((previous.PI_ROOT/'production_plan.json').read_bytes())
    for lesson in plan['lessons']:
        work=Path(lesson['workDirectory'])
        for file in (work/'script.json',work/'narration_review.json',Path(lesson['reviewedNarrationFile'])):pin(file,file_sha(file),pins)
        state_file=work/'voice_state.json'
        state_bytes=state_file.read_bytes()
        try:state=json.loads(state_bytes)
        except json.JSONDecodeError:continue
        if state.get('status')=='audio_complete':
            pin(state_file,sha(state_bytes),pins)
            for file in [*sorted((work/'audio').glob('*.wav')),work/'narration.wav']:pin(file,file_sha(file),pins)
    for k in sorted(source):
        row=source[k];m=mapped[k];q=qualified[k]
        receipt_row,closure=lessons[(row['course'][-1],k[1])]
        backup=Path(receipt_row['backup'])
        require(Path(row['backupDirectory'])==backup and Path(row['pdf'])==backup/'lesson.pdf' and Path(row['pptx'])==backup/'lesson.pptx' and row['sourceHashes']==receipt_row['sourceHashes'],'Exact backup/diagram/probe source binding differs')
        require(row['pdfSha256']==closure['lesson.pdf']['sha256'] and row['pptxSha256']==closure['lesson.pptx']['sha256'],'Probe PDF/PPT hashes differ from backup closure')
        require(closure[Path(m['sourceDiagram']['relative']).as_posix()]['sha256']==m['sourceDiagram']['sha256'],'Raw diagram hash differs from exact backup closure')
        reader=PdfReader(row['pdf'])
        require(page_boxes(reader.pages[k[2]-1]).get('/MediaBox')==[0,0,960,540],'Unsupported source PDF page geometry')
        with zipfile.ZipFile(row['pptx']) as archive:
            package={n:archive.read(n) for n in archive.namelist() if not n.startswith('ppt/media/')}
            qualifier.bind_picture_to_actual_ppt(row,m,package,archive,pins)
        modified_stream(reader,k[2],row,m,q,qualifier,png_helper)
    recheck_pins(pins)
    recheck_trees(trees)
    return source,mapped,qualified,lessons,qualifier,png_helper,form_helper,pins,trees


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--authoring-authorized',action='store_true')
    ap.add_argument('--preflight-only',action='store_true')
    ap.add_argument('--attempt',default='remaining94-form-002')
    args=ap.parse_args()
    validate_invocation(args)
    source,mapped,qualified,lessons,qualifier,png_helper,form_helper,pins,trees=preflight()
    if args.preflight_only:
        print(json.dumps({'readOnlyPreflight':True,'lessons':34,'pages':94,'svg':87,'png':7,'pdfWrites':0,'protectedFiles':len(pins)},ensure_ascii=False));return
    previous.safe_directory(WORK,'candidates',create=True)
    attempt=WORK/'candidates'/args.attempt
    require(not attempt.exists() and not attempt.is_symlink(),'Never reuse an existing candidate attempt')
    previous.safe_directory(WORK,'candidates/'+args.attempt,create=True)
    result={'schemaVersion':1,'kind':'private_34_lesson_94_page_layout_candidates_v2_separate_form_vector_gate','status':'candidate_only_not_visually_reviewed',
       'evidenceSha256':PINS,'svgQualificationToolSha256':QUAL_TOOL_SHA,'pngHelperSha256':PNG_TOOL_SHA,
       'authorToolSha256':file_sha(Path(__file__)),'previousAuthorHelperSha256':PREVIOUS_AUTHOR_SHA,
       'retainedV1AuthorSha256':V1_AUTHOR_SHA,'separateFormVectorHelperSha256':FORM_TOOL_SHA,
       'proofHelperSha256':previous.HELPER_SHA,'basePlanSha256':previous.PLAN_SHA,'callerAffirmedArtifactEditMarker':True,
       'publicWrites':0,'pptxMdNotesWrites':0,'voiceFilesWritten':0,'ttsCalls':0,'productionPlanWrites':0,'visualReviewPassed':False,'publicationAllowed':False,'lessons':[]}
    by_lesson=defaultdict(list)
    for k in sorted(source):by_lesson[k[:2]].append(k)
    require(len(by_lesson)==34,'Expected 34 independent candidate lessons')
    for (course,no),targets in by_lesson.items():
        row=source[targets[0]]
        original=Path(row['pdf'])
        reader=PdfReader(original)
        require(not reader.is_encrypted,'Encrypted original unsupported')
        streams=[proof.page_streams(p) for p in reader.pages]
        resources=[proof.fingerprint(p.get('/Resources',DictionaryObject())) for p in reader.pages]
        named_resources=[original_resource_ledger(p) for p in reader.pages]
        boxes=[page_boxes(p) for p in reader.pages]
        annots=proof.annotation_proof(reader)
        names=proof.fingerprint(reader.trailer['/Root'].get('/Names',DictionaryObject()))
        mp4=previous.embedded_mp4_ledger(reader)
        fonts=previous.source_font_ledger(reader)
        all_resources=proof.stream_counter(proof.resource_streams(reader))
        writer=PdfWriter();writer.clone_document_from_reader(reader)
        folder=previous.safe_directory(WORK,'candidates/'+args.attempt+'/'+course+f'-{no:02d}',create=True)
        records=[];expected={};donors=[]
        for k in targets:
            p,m,q=source[k],mapped[k],qualified[k]
            modified,want,outside,route,envelopes=modified_stream(reader,k[2],p,m,q,qualifier,png_helper)
            expected[k[2]]=(want,outside)
            donor_file=folder/f'p{k[2]:03d}-donor.pdf'
            frame=q['originalFrame1280px']
            if k in PNG_KEYS:
                raw=Path(m['sourceDiagram']['path']).read_bytes()
                original_color_space=qualified_original_png_color_space(reader.pages[k[2]-1],route)
                donor_bytes,donor_build=png_helper.build_png_donor_in_memory(raw,m['sourceDiagram']['sha256'],q['originalFrameEMU'],[0,0,960,540],originalColorSpace=original_color_space)
                previous.exclusive(donor_file,donor_bytes)
                donor=PdfReader(donor_file)
                donor_gate=png_helper.verify_png_donor(donor,raw,m['sourceDiagram']['sha256'],q['originalFrameEMU'],[0,0,960,540],originalColorSpace=original_color_space)
                require(donor_gate['rasterOnly'] is True and donor_gate['vectorOnly'] is False,'PNG may not be labelled vector')
                require(donor_build['donorPdfSha256']==sha(donor_bytes) and all(donor_build.get(k)==v for k,v in donor_gate.items()),'Reopened PNG donor proof differs from in-memory proof')
                color=donor_gate['colorSpacePreservation']
                require(color['exactOriginalColorSpacePreserved'] is True and color['noColorConversion'] is True and all(color.get(k)==v for k,v in route['originalImageResourceProof']['originalColorSpaceProof'].items()),'Donor color interpretation differs from qualified original image')
            else:
                svg,frame=create_svg_overlay(q,qualifier)
                svg_file=folder/f'p{k[2]:03d}-original-svg-overlay.svg'
                previous.exclusive(svg_file,svg)
                job=folder/f'p{k[2]:03d}-donor-job.json'
                previous.save(job,{'svg':str(svg_file),'pdf':str(donor_file)})
                import subprocess
                subprocess.run([str(previous.NODE),'--input-type=module','-e',previous.CHROME_JS,str(job)],cwd=REPO,check=True,capture_output=True,env={**os.environ,'PYTHONUTF8':'1'})
                donor=PdfReader(donor_file)
                donor_gate=verify_svg_donor(donor,reader.pages[k[2]-1],q,form_helper)
            donors.append(donor)
            target=writer.pages[k[2]-1]
            original_box_entries={name:target.raw_get(name) for name in BOX_KEYS if name in target}
            stream=DecodedStreamObject();stream.set_data(modified.get_data())
            target[NameObject('/Contents')]=writer._add_object(stream)
            proof.isolated_resources(target)
            had_annots='/Annots' in target
            preserved=target.raw_get('/Annots') if had_annots else None
            target.merge_page(donor.pages[0],over=True,expand=False)
            if had_annots:target[NameObject('/Annots')]=preserved
            elif '/Annots' in target:del target['/Annots']
            restore_original_box_entries(target,original_box_entries)
            records.append({'page':k[2],'route':route,'donorSha256':file_sha(donor_file),'donorProof':donor_gate,
                'originalFrameEMU':q['originalFrameEMU'],'oldClipCTMEvidence':envelopes,
                'separatePicturesRetained':m['extraSeparatePictureIndicesToRetain'],
                'externalVectorTextPreservation':q.get('externalVectorTextPreservation')})
        output=folder/'lesson.pdf'
        with output.open('xb') as fh:writer.write(fh)
        previous.regular(output)
        reread=PdfReader(output)
        require(len(reread.pages)==len(reader.pages),'Original page count changed')
        for i,page in enumerate(reread.pages,1):
            require(page_boxes(page)==boxes[i-1],'Original PDF page boxes/dictionary-presence changed')
            if i not in expected:
                require(proof.page_streams(page)==streams[i-1] and proof.fingerprint(page.get('/Resources',DictionaryObject()))==resources[i-1],'Non-target raw/decoded stream/resource changed')
            else:
                wanted,outside=expected[i]
                cs,_,glyphs,_=proof.page_model(page,reread)
                require([{k:v for k,v in g.items() if k!='op'} for g in glyphs]==wanted,'Written retained glyph raw/font state differs')
                record=next(r for r in records if r['page']==i)
                record['allOutsideOperatorsRetained']=retained_block_in_written_ops(cs.operations,outside,qualifier.operation_sha)
                record['allOriginalNamedResourcesRetained']=verify_original_resource_ledger(page,named_resources[i-1])
                if record['donorProof'].get('route')=='strict-isolated-form-outlined-vector':
                    record['newDonorFormsRetained']=form_helper.verify_form_resources_retained(page,record['donorProof'])
        require(proof.annotation_proof(reread)==annots,'Annotations/activation/media rectangle changed')
        require(proof.fingerprint(reread.trailer['/Root'].get('/Names',DictionaryObject()))==names and previous.embedded_mp4_ledger(reread)==mp4,'Catalog Names or embedded movie bytes changed')
        current=proof.stream_counter(proof.resource_streams(reread))
        require(all(current[k]>=v for k,v in all_resources.items()),'An original font/image/media/resource stream was lost/changed')
        require(previous.source_font_ledger(reread)==fonts,'Original physical font dictionaries changed')
        for rec in records:
            i=rec['page'];k=(course,no,i)
            before=previous.render_png(original,i,folder/f'p{i:03d}-source')
            after=previous.render_png(output,i,folder/f'p{i:03d}-candidate')
            rec['pngDifference']=pixel_diff(before,after,rec['oldClipCTMEvidence'],qualified[k]['originalFrame1280px'])
        result['lessons'].append({'courseId':course,'lessonNo':no,'candidatePdf':str(output),'candidatePdfSha256':file_sha(output),
            'sourcePdfSha256':file_sha(original),'pageCount':len(reader.pages),'targetPages':[k[2] for k in targets],
            'originalNativeFontsResourcesMediaBoxesPreserved':True,'pages':records})
    recheck_pins(pins)
    recheck_trees(trees)
    result['protectedFilesRehashed']=len(pins)
    result['limitations']=['No actual visual review/hold resolution is created. All original holds remain active.',
        '87 original outlined SVGs remain vectors. Seven original PNGs remain raster with independently verified exact pixels; no raster-to-vector claim.',
        'Only independently proved isolated transparency vector Forms may use the new separate Form-only gate. The old no-XObject gate is unchanged; no Form is flattened or rasterized.',
        'Unfinished live voice production may continue legitimately; this code only writes this fresh private candidate attempt.',
        'Canonical promotion, a separately frozen source selection/version plan, same-audio reuse proof and actual new full-video QA are not performed.']
    report=attempt/'CANDIDATE_STRUCTURAL_REPORT.json'
    previous.save(report,result)
    print(json.dumps({'report':str(report),'sha256':file_sha(report),'lessons':len(result['lessons']),'pages':94,'publicWrites':0,'visualReviewPassed':False},ensure_ascii=False))


if __name__=='__main__':main()
