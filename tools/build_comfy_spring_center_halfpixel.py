"""Build only a fixed deterministic existing-pixel ComfyUI graph. Never submit.

This unused builder does not render/encode an image/video, call a server, load a
model or modify an old input. CLI requires --build, a validated fixed local
ImageBlend schema cache and a fresh private output directory. MP4 timing remains
unverified until a separately authorised actual submission/decoded comparison.
"""
from __future__ import annotations
import argparse
from copy import deepcopy
import hashlib
import json
import math
import os
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
M=ROOT/'tmp/physics_courseware_layout_revision_20261024'
PRIVATE=M/'amendments/SPRING_CENTER_THREE_20261026'
OUT=PRIVATE/'dynamic-halfpixel-builder-001'
SCHEMA=PRIVATE/'support/ImageBlend_object_info.json'
PREFIX='codex_physics/20261026/spring_center_halfpixel_001'
PINS={
 'builder':('tools/build_comfy_analytic_spring.py','0993987c34880b198f0bf502add5761c7b9f65782cb5e3eba627811e0792a468'),
 'workflow':('tmp/physics_comfy_20261018/analytic_spring_hd_final/workflow_api.json','955324e0ea1f163c2a096d2c0d9b3c9bf2e90dda2a6bf3f135e29deacd7e38b1'),
 'parameters':('tmp/physics_comfy_20261018/analytic_hd_graph/analytic_spring_parameters.json','b81fce19828bc6be728857a8670d75c9f5e2a8121f632413969de7e1af521b73'),
 'reference':('tmp/physics_comfy_20261018/spring_v3/spring_2026101806_00001_.png','5e85bd7a9ba96fb6f321564095863121600964162727640fe5518779753d58b6'),
 'old_mp4':('tmp/physics_comfy_20261018/analytic_spring_hd_final/analytic_spring_final_00002_.mp4','64450c62e45b16d559a1feb2df681a8474d7d1e7ed197d1bc7bbda67c1956515'),
 'pts':('tmp/physics_teacher_voice_full_2ab_pi_20261024/visual_prechecks/spring_energy_true_pixel_geometry_inventory_20261026_001/ACTUAL_FRAME_TIMESTAMPS_144.json','148172860981b996a6dec6d46afcc7416299b1aba8637c45a704ae15e670bdda'),
 'wall_proposal':('tmp/physics_courseware_layout_revision_20261024/audits/SPRING_ENERGY_PIXEL_SOURCE_QUALIFICATION_INVENTORY_20261026_001/FINITE_SOURCE_CLONE_CANDIDATE_AND_JUNCTION_RISK_NOT_APPROVAL.json','bef7c8aec180c0bcb30246a5a0352c1a6aae431a73404f33e99aee96f7ae5d1d'),
 'block_proposal':('tmp/physics_courseware_layout_revision_20261024/audits/SPRING_ENERGY_PIXEL_SOURCE_QUALIFICATION_INVENTORY_20261026_001/FINITE_BLOCK_OUTER_AA_CLONE_CANDIDATE_NOT_APPROVAL.json','0bb1a010f090728e7481f357032118bc58c441ed3111167793c52d4fd38b5a28'),
 'stop_point':('tmp/physics_courseware_layout_revision_20261024/audits/SPRING_ENERGY_PIXEL_SOURCE_QUALIFICATION_INVENTORY_20261026_001/FINAL_FINITE_PROPOSALS_STOP_POINT_NOT_APPROVAL.json','eadf163b046109a54d8269dd1bf6e148eb1225e5b320c06bdb407512e150adcf')
}
WALL={'donor':[133,217,140,233],'target':[133,248,140,264],'tile_origin':[112,136],'local_target':[21,112],'pixels':112}
BLOCK={'donor':[688,289,689,299],'target':[688,251,689,261],'tile_origin':[688,202],'local_target':[0,49],'pixels':10}
ALLOWED={'LoadImage','ImageCrop','EmptyImage','ImageCompositeMasked','ImageScale','ImageBlend','ImageBatch','CreateVideo','SaveVideo'}
FINAL_SCALE={'upscale_method':'lanczos','width':1280,'height':720,'crop':'disabled'}

def require(v,message):
 if not v:raise ValueError(message)

def validate_blend_schema(info):
 require(isinstance(info,dict) and 'ImageBlend' in info,'fixed ImageBlend object_info cache required')
 n=info['ImageBlend'];require(n.get('output')==['IMAGE'],'ImageBlend must output one IMAGE')
 inp=n.get('input',{});r=inp.get('required',{})
 require(set(r)=={'image1','image2','blend_factor','blend_mode'} and not inp.get('optional'),'unsupported ImageBlend required/optional inputs')
 require(r['image1'][0]=='IMAGE' and r['image2'][0]=='IMAGE','ImageBlend image inputs')
 require(r['blend_factor'][0]=='FLOAT' and isinstance(r['blend_factor'][1],dict),'ImageBlend FLOAT factor schema')
 opts=r['blend_factor'][1];require(opts.get('min',0)<=0.5<=opts.get('max',1),'ImageBlend factor0.5 unsupported')
 require(isinstance(r['blend_mode'][0],list) and 'normal' in r['blend_mode'][0],'ImageBlend normal mode unsupported')
 return True

def old_frame_positions(old):
 def walk(n):
  z=old[n]
  if z['class_type']=='ImageBatch':return walk(z['inputs']['image1'][0])+walk(z['inputs']['image2'][0])
  require(z['class_type']=='ImageScale' and {k:v for k,v in z['inputs'].items() if k!='image'}==FINAL_SCALE,'old exact complete-frame scale arguments')
  wall=old[z['inputs']['image'][0]];block=old[wall['inputs']['destination'][0]]
  spring=old[block['inputs']['destination'][0]];scale=old[spring['inputs']['source'][0]]
  require(all(q['class_type']=='ImageCompositeMasked' for q in [wall,block,spring]) and scale['class_type']=='ImageScale','old primitive chain')
  require(wall['inputs']==dict(destination=wall['inputs']['destination'],source=['4',0],x=112,y=136,resize_source=False) and block['inputs']==dict(destination=block['inputs']['destination'],source=['3',0],x=block['inputs']['x'],y=202,resize_source=False),'old tile ordering/geometry')
  require(spring['inputs']==dict(destination=['6',0],source=spring['inputs']['source'],x=136,y=230,resize_source=False) and scale['inputs']==dict(image=['2',0],width=scale['inputs']['width'],height=52,upscale_method='bilinear',crop='disabled'),'old spring geometry')
  x=block['inputs']['x'];require(scale['inputs']['width']==x+4-136,'old horizontal law')
  return [x]
 require(old['259']['class_type']=='CreateVideo' and old['260']['class_type']=='SaveVideo','fixed old video nodes')
 require({k:v for k,v in old['259']['inputs'].items() if k!='images'}==dict(fps=24.0,bit_depth='auto',color_space='sRGB',codec='h264'),'old exact CreateVideo arguments')
 require(old['260']['inputs']==dict(video=['259',0],filename_prefix='codex_physics/20261018/analytic_spring_final',format='mp4',**{'format.codec':'h264'}),'old exact SaveVideo arguments')
 return walk(old['259']['inputs']['images'][0])

class Graph:
 def __init__(self):self.nodes={};self.memo={}
 def add(self,kind,inputs,title):
  k=json.dumps([kind,inputs],sort_keys=True)
  if k in self.memo:return self.memo[k]
  ref=[str(len(self.nodes)+1),0];self.nodes[ref[0]]={'class_type':kind,'inputs':inputs,'_meta':{'title':title}};self.memo[k]=ref;return ref
 def crop(self,src,b,title):return self.add('ImageCrop',dict(image=src,x=b[0],y=b[1],width=b[2]-b[0],height=b[3]-b[1]),title)
 def paste(self,dst,src,x,y,title):return self.add('ImageCompositeMasked',dict(destination=dst,source=src,x=x,y=y,resize_source=False),title)
 def batch(self,refs):
  if len(refs)==1:return refs[0]
  m=len(refs)//2;return self.add('ImageBatch',{'image1':self.batch(refs[:m]),'image2':self.batch(refs[m:])},f'Original chronological batch{len(refs)}')

def build_graph(old,final_parameters,blend_schema):
 """Pure graph construction. Supplied data only; no files/network/writes."""
 validate_blend_schema(blend_schema)
 positions=old_frame_positions(old)
 expected=[math.floor(592+96*math.cos(2*math.pi*(i/24)/2)+0.5) for i in range(144)]
 require(positions==expected and len(set(positions))==25,'exact144 original positions/25unique')
 p=final_parameters
 require(p['fps']==24 and p['frame_count']==144 and p['output_dimensions']==[1280,720] and p['period_s']==2 and p['amplitude_source_px']==96,'old final timing/model metadata')
 require([z['crop_x_raster_px'] for z in p['frames']]==expected,'original parameter order')
 require(old['1']['class_type']=='LoadImage' and old['1']['inputs']=={'image':'codex_physics/20261018/20261018_spring_2026101806.png'},'fixed original remote reference key; bytes unverified')
 require(old['2']['inputs']=={'image':['1',0],'width':556,'height':52,'x':136,'y':230},'old exact spring source crop')
 require(old['3']['inputs']=={'image':['1',0],'width':118,'height':136,'x':688,'y':202},'old exact block source crop')
 require(old['4']['inputs']=={'image':['1',0],'width':28,'height':244,'x':112,'y':136},'old exact wall source crop')
 require(old['5']['inputs']==dict(width=668,height=138,batch_size=1,color=663352),'old exact blank')
 require(old['6']['inputs']==dict(destination=['1',0],source=['5',0],x=138,y=200,resize_source=False),'old exact clear region')
 g=Graph();ref=g.add('LoadImage',deepcopy(old['1']['inputs']),'Exact original reference; remote bytes require future check')
 spring=g.crop(ref,[136,230,692,282],'Unchanged original52-row spring crop')
 raw_block=g.crop(ref,[688,202,806,338],'Unchanged118x136 block source tile')
 raw_wall=g.crop(ref,[112,136,140,380],'Original wall source tile')
 wall_donor=g.crop(ref,WALL['donor'],'Exact same-source7x16 wall donor')
 wall=g.paste(raw_wall,wall_donor,*WALL['local_target'],'Only112-pixel approximate wall clone; not hidden-pixel recovery')
 block_donor=g.crop(ref,BLOCK['donor'],'Exact same-source1x10 block outer-AA donor')
 block=g.paste(raw_block,block_donor,*BLOCK['local_target'],'Only10-pixel crop-margin clone; block body unchanged')
 blank=g.add('EmptyImage',deepcopy(old['5']['inputs']),'Original active-region blank color and dimensions')
 base=g.paste(ref,blank,138,200,'Original clear[138,806)x[200,338); rail unchanged')
 rendered={};frames=[]
 for i,x in enumerate(positions):
  if x not in rendered:
   scaled=g.add('ImageScale',dict(image=spring,upscale_method='bilinear',width=x+4-136,height=52,crop='disabled'),f'Original horizontal spring scale for x{x}')
   low=g.paste(base,scaled,136,244,'Spring shift+14px canvas only')
   high=g.paste(base,scaled,136,245,'Spring shift+15px canvas only')
   half=g.add('ImageBlend',dict(image1=low,image2=high,blend_factor=0.5,blend_mode='normal'),'Half-pixel mean; two canvases differ only by spring paste')
   after_block=g.paste(half,block,x,202,'Block pasted AFTER blend: no block blur/vertical movement')
   after_wall=g.paste(after_block,wall,112,136,'Derivative wall restored AFTER blend and block')
   final=deepcopy(FINAL_SCALE)
   final['image']=after_wall;rendered[x]=g.add('ImageScale',final,'Original complete-frame1280x720 scale')
  frames.append(rendered[x])
 create=deepcopy(old['259']['inputs']);create['images']=g.batch(frames)
 video=g.add('CreateVideo',create,'Original24fps/H264 args; actual future PTS must be checked')
 save=deepcopy(old['260']['inputs']);save['video']=video;save['filename_prefix']=PREFIX
 g.add('SaveVideo',save,'NEW prefix only; builder never submits')
 require(all(n['class_type'] in ALLOWED for n in g.nodes.values()),'only deterministic image/video primitives')
 for k,n in g.nodes.items():
  for v in n['inputs'].values():
   if isinstance(v,list):require(len(v)==2 and v[1]==0 and v[0] in g.nodes and int(v[0])<int(k),'invalid/non-topological graph link')
 return g.nodes,{'frame_count':144,'fps':24,'resolution':[1280,720],'original_positions':positions,'unique_positions':25,'wall_clone':deepcopy(WALL),'block_clone':deepcopy(BLOCK),'clone_pixels':122,'nominal_translation_down_px':14.5,'original_model_frames':deepcopy(p['frames']),'save_prefix':PREFIX,'workflowBuiltOnly':True,'submitted':False,'candidateCreated':False,'sourceReady':False,'actualMp4PtsCompared':False,'actualStoredDuration5_998Verified':False,'actualRemoteReferenceBytesVerified':False,'actualRemoteOutputPrefixFreshnessVerified':False,'warning':'Local graph recipe only. Original144PTS/time_base1/16000/stored5.998s must be compared against actual future output; nominal24fps does not prove timing equality. Clone repairs are approximate122-pixel deltas, not exact hidden-pixel recovery.'}

def file_record(p):
 s=p.stat();require(p.is_file() and not p.is_symlink() and s.st_nlink==1,'regular independent fixed input required')
 b=p.read_bytes();t=p.stat();require((s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns)==(t.st_dev,t.st_ino,t.st_size,t.st_mtime_ns),'input changed while read')
 return b,{'path':str(p),'realpath':str(p.resolve()),'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'dev':str(s.st_dev),'ino':str(s.st_ino),'nlink':s.st_nlink}

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--build',action='store_true');args=ap.parse_args()
 require(args.build,'explicit--build required; no automatic build/submit')
 require(not OUT.exists() and not OUT.is_symlink(),'fixed output already exists; no overwrite/resume')
 inputs={};records={}
 for name,(rel,pin) in PINS.items():
  b,r=file_record(ROOT/rel);require(r['sha256']==pin,'fixed old input SHA differs:'+name);inputs[name]=b;records[name]=r
 schema_bytes,schema_record=file_record(SCHEMA);schema=json.loads(schema_bytes);validate_blend_schema(schema)
 old=json.loads(inputs['workflow']);params=json.loads(inputs['parameters'])['final']
 graph,metadata=build_graph(old,params,schema)
 metadata['old_inputs']=records;metadata['suppliedImageBlendSchema']=schema_record
 metadata['originalPtsLedger']=json.loads(inputs['pts']);require(len(metadata['originalPtsLedger']['frames'])==144,'144originalPTS required')
 for name,(rel,_) in PINS.items():require(file_record(ROOT/rel)[1]==records[name],'fixed input changed before output')
 require(file_record(SCHEMA)[1]==schema_record,'schema cache changed before output')
 expected_real=Path('D:/gittemp/仁爱大学物理智能助教/tmp/physics_courseware_layout_revision_20261024')
 require(M.is_dir() and not M.is_symlink() and M.resolve()==expected_real,'known material physical mapping required')
 for parent in [M/'amendments',PRIVATE]:
  require(parent.is_dir() and not parent.is_symlink() and parent.resolve()==expected_real/parent.relative_to(M),'existing private ancestor must have exact physical mapping')
 OUT.mkdir(exist_ok=False)
 for name,o in [('workflow_api.json',graph),('parameters.json',metadata)]:
  with (OUT/name).open('xb') as f:f.write((json.dumps(o,ensure_ascii=False,indent=2)+'\n').encode());f.flush();os.fsync(f.fileno())
 print(json.dumps({'status':'workflow_built_only_not_submitted','output':str(OUT),'nodes':len(graph),'sourceReady':False,'actualMp4TimingVerified':False}))

if __name__=='__main__':main()
