"""Unused V2 B01 display23 native reflow SUPPORT ONLY; no author CLI or file IO.

The future PPT author MUST use ArtifactTool to edit the native target and supply
that donor. These in-memory guards/grafts do not substitute for that author or
its provenance/render review. PDF support changes only three CID literal spans,
never re-serializes the original content stream and never writes a PDF/PPTX.
No actual source transform, marker, renderer or publication is run by this file.
"""
from copy import deepcopy
import hashlib
from io import BytesIO
import re
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
from zipfile import ZipFile
from pypdf import PdfReader
from pypdf.generic import ByteStringObject, ContentStream, DecodedStreamObject, TextStringObject

PLAN_SHA='a37802edc20962472f5874890589dbafdeb0e713765f931ef2ba73a05dcea860'
METRICS_SHA='4bc97e7ee1678ab37ec6b4cf69ede07929453a23faf2ae4794b98ebc14ffb737'
PPTX_SHA='f21243c00f474846311a7e9d89f20044b40716fe7ab62917991f68d1f842ca96'
PDF_SHA='a5e0a25c7e3e2a3f62a82a2c11ea00bdfc471d1c86eed587fa2238695bcc6371'
DECODED_SHA='0431e900baa6a147de91276e0641939ee6f2caa6e7a9bbf53571f1e47621f965'
SLIDE_SHA='71556d2602b0871dec61e7874692b1727f63c3e9c670a21b52f40cc2cbd58f3d'
PART='ppt/slides/slide22.xml'
OLD_LINES=('周期增至原来的√2倍，最大速率变为原来的1/',
 '√2，总机械能仍为0.090 J。k与A不变，E=kA²/2','不变。')
NEW_LINES=('周期增至原来的√2倍，最大速率变为原来的',
 '1/√2，总机械能仍为0.090 J。','k与A不变，E=kA²/2不变。')
OLD_HEX=(
 '057507ca05cd0a19053d07db0919027000180495036b07c205dd0b2c08e4054a041e053d07db091900170015',
 '02700018036b06c807d108110a080451041e001600140016001f0016000300306f9e0051040a00270409054a036b002b002300510027007300150018',
 '0409054a6f9e')
NEW_HEX=(OLD_HEX[0][:-8],OLD_HEX[0][-8:]+OLD_HEX[1][:68],OLD_HEX[1][68:]+OLD_HEX[2])
TJ=(295,300,305)
TM=(294,299,304)
YS=(15358,15392,15425)
NS={'p':'http://schemas.openxmlformats.org/presentationml/2006/main',
 'a':'http://schemas.openxmlformats.org/drawingml/2006/main'}

def require(v,message):
 if not v:raise ValueError(message)

def sha(b):return hashlib.sha256(b).hexdigest()

def tree_signature(e,mask_text=False):
 return (e.tag,tuple(sorted(e.attrib.items())),'' if mask_text and e.tag=='{'+NS['a']+'}t' else e.text or '',
  e.tail or '',tuple(tree_signature(c,mask_text) for c in e))

def _shape(slide):
 require(type(slide) is bytes and b'<!DOCTYPE' not in slide and b'<!ENTITY' not in slide,'plain XML bytes only')
 root=ET.fromstring(slide)
 found=[s for s in root.findall('.//p:sp',NS) if s.find('p:nvSpPr/p:cNvPr',NS) is not None and s.find('p:nvSpPr/p:cNvPr',NS).get('id')=='10']
 require(len(found)==1,'exact unique shape id10 required')
 s=found[0];require(s.find('p:nvSpPr/p:cNvPr',NS).get('name')=='native-text-8','exact shape name')
 x=s.find('p:spPr/a:xfrm',NS)
 require(x is not None and x.find('a:off',NS).attrib=={'x':'6260306','y':'2018852'} and x.find('a:ext',NS).attrib=={'cx':'5077720','cy':'988514'},'original shape frame required')
 body=s.find('p:txBody',NS);require(body is not None and len(body.findall('a:p',NS))==1,'one original paragraph')
 p=body.find('a:p',NS)
 require([c.tag.split('}')[-1] for c in p]==['pPr','r','br','r','br','r','endParaRPr'],'three runs/two breaks original structure')
 runs=p.findall('a:r',NS)
 for r in runs:
  require([c.tag.split('}')[-1] for c in r]==['rPr','t'],'one native text per run')
  rp=r.find('a:rPr',NS);require(rp.get('sz')=='1800','original18pt run required')
  require(all(rp.find('a:'+k,NS) is not None and rp.find('a:'+k,NS).get('typeface')=='Microsoft YaHei' for k in ['latin','ea','cs']),'original native font')
 return root,s,tuple(r.find('a:t',NS).text or '' for r in runs)

def _donor_signature_with_proved_noop_normalizations(original,donor):
 """Validate only the proved5 lang omissions and9 exact level-style copies.

 Normalization is for donor comparison ONLY. Neither original XML nor donor
 bytes are rewritten or adopted. All unknown/value/style differences remain.
 """
 work=deepcopy(donor);facts=[]
 paths=['p:txBody/a:p/a:pPr/a:defRPr',
  'p:txBody/a:p/a:r[1]/a:rPr','p:txBody/a:p/a:r[2]/a:rPr',
  'p:txBody/a:p/a:r[3]/a:rPr','p:txBody/a:p/a:endParaRPr']
 for path in paths:
  old=original.find(path,NS);new=work.find(path,NS)
  if old is not None and new is not None and old.get('lang')=='zh-CN' and 'lang' not in new.attrib:
   new.set('lang','zh-CN');facts.append({'kind':'proved_missing_lang','path':path})
 old_list=original.find('p:txBody/a:lstStyle',NS);new_list=work.find('p:txBody/a:lstStyle',NS)
 if old_list is not None and new_list is not None and len(old_list)==1 and len(new_list)==10:
  tags=['{'+NS['a']+'}defPPr']+['{'+NS['a']+'}lvl'+str(i)+'pPr' for i in range(1,10)]
  require(old_list[0].tag==tags[0] and [x.tag for x in new_list]==tags,'unknown added level-style sequence')
  require(tree_signature(new_list[0])==tree_signature(old_list[0]),'donor changed original defPPr')
  for i,extra in enumerate(list(new_list)[1:],1):
   comparison=deepcopy(extra);comparison.tag=old_list[0].tag
   require(tree_signature(comparison)==tree_signature(old_list[0]),'added level style is not exact original defPPr copy')
   new_list.remove(extra);facts.append({'kind':'proved_duplicate_level_style','level':i})
 return tree_signature(work,True),facts

def graft_artifact_tool_donor_partition(original_slide,artifact_tool_donor_slide):
 """Unbound RAM seam for synthetic tests, not a fixed-input author entry point.

 Future actual caller must use graft_fixed_artifact_tool_donor_partition and
 independently bind real ArtifactTool author provenance. The donor
 must retain this native shape/style tree except the proved5 lang omissions
 and9 exact level-style copies, used only in donor validation.
 Only the original three a:t byte contents are spliced, so the two logical a:br
 offsets move in unchanged concatenated text. All original non-text XML is kept.
 """
 _,old,lines=_shape(original_slide);_,donor,newlines=_shape(artifact_tool_donor_slide)
 require(lines==OLD_LINES and newlines==NEW_LINES,'exact original/donor three lines required')
 require(''.join(lines)==''.join(newlines) and ''.join(lines).count('²')==1,'visible text/squared preservation')
 donor_signature,normalizations=_donor_signature_with_proved_noop_normalizations(old,donor)
 require(tree_signature(old,True)==donor_signature,'donor changed style/geometry/native structure')
 spans=[x for x in re.finditer(rb'<p:sp(?:\s[^>]*)?>.*?</p:sp>',original_slide,re.S) if re.search(rb'<p:cNvPr\b[^>]*\bid="10"(?:\s|/|>)',x.group())]
 require(len(spans)==1,'exact source p:sp byte span required')
 part=spans[0];texts=list(re.finditer(rb'<a:t(?:\s[^>]*)?>(.*?)</a:t>',part.group(),re.S))
 require(len(texts)==3,'exact three raw native text spans')
 chunks=[];cursor=0
 for match,text in zip(texts,NEW_LINES):
  chunks.extend([part.group()[cursor:match.start(1)],escape(text).encode('utf-8')]);cursor=match.end(1)
 chunks.append(part.group()[cursor:]);replacement=b''.join(chunks)
 result=original_slide[:part.start()]+replacement+original_slide[part.end():]
 rroot,rshape,rlines=_shape(result);oroot,_,_=_shape(original_slide)
 require(rlines==NEW_LINES and tree_signature(oroot,True)==tree_signature(rroot,True),'whole-slide structure changed')
 require(result[:part.start()]==original_slide[:part.start()] and result[part.start()+len(replacement):]==original_slide[part.end():],'non-target XML bytes changed')
 return result,{'supportOnly':True,'requiresActualArtifactToolDonorProvenance':True,'nativeShapeId':'10','part':PART,
  'oldLines':list(lines),'newLines':list(newlines),'visibleTextUnchanged':True,'nonTextXmlPreserved':True,
  'sourceReady':False,'actualPptRenderFitVerified':False,'donorValidationOnlyNormalizations':normalizations}

def graft_fixed_artifact_tool_donor_partition(original_slide,artifact_tool_donor_slide):
 """Fixed original slide-part binding; still requires real ArtifactTool donor."""
 require(type(original_slide) is bytes and len(original_slide)==28372 and sha(original_slide)==SLIDE_SHA,'fixed original slide22 XML SHA/bytes required')
 return graft_artifact_tool_donor_partition(original_slide,artifact_tool_donor_slide)

def read_fixed_pptx_slide(pptx_bytes):
 """Future caller's fixed original binding; read only, no zip writer."""
 require(type(pptx_bytes) is bytes and sha(pptx_bytes)==PPTX_SHA,'fixed original whole PPTX SHA required')
 with ZipFile(BytesIO(pptx_bytes)) as z:
  names=z.namelist();require(len(names)==len(set(names)) and names.count(PART)==1,'unique original ZIP parts')
  slide=z.read(PART)
 require(len(slide)==28372 and sha(slide)==SLIDE_SHA,'original slide22 XML raw bytes required')
 require(_shape(slide)[2]==OLD_LINES,'original native line partition');return slide

def _parse(decoded):
 stream=DecodedStreamObject();stream.set_data(decoded);return ContentStream(stream,None).operations

def _raw_string(v):
 if isinstance(v,ByteStringObject):return bytes(v)
 require(isinstance(v,TextStringObject),'native CID PDF string required');return v.original_bytes

def _check_operations(ops,hexes):
 require(len(ops)>max(TJ),'full target operator range required')
 for tj,tm,y,h in zip(TJ,TM,YS,hexes):
  require(ops[tj][1]==b'Tj' and len(ops[tj][0])==1 and _raw_string(ops[tj][0][0])==bytes.fromhex(h),'exact indexed original CID literal')
  require(ops[tm][1]==b'Tm' and list(ops[tm][0])==[1,0,0,-1,657.25,y],'exact original line baseline')
  require(ops[tm-1][1]==b'Tf' and list(ops[tm-1][0])==['/F20',24],'original F20/24 text font')
  require(ops[tm-2][1]==b'BT' and ops[tj+1][1]==b'ET','original independent text objects')

def _repartition_three_cid_literals(decoded):
 """Pure internal byte splice seam for synthetic RAM tests, no fixed-file gate."""
 require(type(decoded) is bytes,'decoded bytes required')
 require(''.join(OLD_HEX)==''.join(NEW_HEX),'CID concatenation contract')
 before=_parse(decoded);_check_operations(before,OLD_HEX)
 spans=[]
 for old in OLD_HEX:
  needle=b'<'+old.upper().encode()+b'> Tj'
  require(decoded.count(needle)==1,'unique exact uppercase native CID literal required')
  start=decoded.index(needle)+1;spans.append((start,start+len(old)))
 require(spans==sorted(spans),'original literal order')
 out=[];cursor=0
 for (a,b),new in zip(spans,NEW_HEX):out.extend([decoded[cursor:a],new.upper().encode()]);cursor=b
 out.append(decoded[cursor:]);result=b''.join(out)
 require(len(result)==len(decoded),'only same-total-length CID repartition')
 after=_parse(result);_check_operations(after,NEW_HEX)
 require(len(before)==len(after),'operation count changed')
 for i,(a,b) in enumerate(zip(before,after)):
  if i not in TJ:require(a==b,'non-target PDF operation changed')
  else:require(a[1]==b[1] and len(a[0])==len(b[0])==1,'target operator shape changed')
 # Reinsert the three old hex strings into corresponding changed spans: exact
 # equality proves all raw gaps, Tm/Tf/operators/whitespace outside them survived.
 restored=[];cursor=0;delta=0;newspans=[]
 for (a,b),old,new in zip(spans,OLD_HEX,NEW_HEX):
  na=a+delta;nb=na+len(new);newspans.append((na,nb));restored.extend([result[cursor:na],old.upper().encode()]);cursor=nb;delta+=len(new)-len(old)
 restored.append(result[cursor:]);require(b''.join(restored)==decoded,'raw outside-three-literals changed')
 return result,{'supportOnly':True,'tjOperations':list(TJ),'tmOperations':list(TM),'fontResource':'/F20',
  'allCidConcatenationByteExact':True,'onlyThreeCidLiteralSpansChanged':True,'outsideRawBytesByteExact':True,
  'squaredCid0073Unchanged':True,'operationCount':len(before),'sourceReady':False,
  'actualPdfRenderFitVerified':False,'oldSpansHalfOpen':[list(s) for s in spans],'newSpansHalfOpen':[list(s) for s in newspans]}

def repartition_fixed_pdf_decoded_stream(decoded):
 """Fixed original8157B before-parse domain only; never accepts reencoded bytes."""
 require(type(decoded) is bytes and len(decoded)==8157 and sha(decoded)==DECODED_SHA,'fixed original before-parse decoded stream SHA/bytes required')
 return _repartition_three_cid_literals(decoded)

def read_fixed_pdf_page23_decoded(pdf_bytes):
 """Fixed original read support, not full-PDF editing or resource approval."""
 require(type(pdf_bytes) is bytes and sha(pdf_bytes)==PDF_SHA,'fixed original whole PDF SHA required')
 r=PdfReader(BytesIO(pdf_bytes));require(len(r.pages)==25,'original25 pages')
 contents=r.pages[22].raw_get('/Contents')
 require(getattr(contents,'idnum',None)==515 and getattr(contents,'generation',None)==0,'original Contents515:0 required')
 owners=[i+1 for i,p in enumerate(r.pages) if p.raw_get('/Contents')==contents]
 require(owners==[23],'target Contents must be uniquely owned by display23')
 decoded=contents.get_object().get_data()
 require(len(decoded)==8157 and sha(decoded)==DECODED_SHA,'original before-parse decoded domain required')
 return decoded

if __name__=='__main__':
 raise SystemExit('SUPPORT ONLY: no author CLI. Parent must first use ArtifactTool, then separately reviewed packaging/rendering.')

