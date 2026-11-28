"""Pure recipe/geometry tests. No builder main, files, server, image or video IO.

The ImageBlend object_info fixture is SYNTHETIC, not fetched service evidence.
Run with Python -B to avoid import bytecode writes.
"""
from copy import deepcopy
import importlib.util
import math
from pathlib import Path
import unittest

HERE=Path(__file__).resolve().parent

def module(name,file):
 s=importlib.util.spec_from_file_location(name,HERE/file)
 m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m

old_module=module('spring_original_pure','build_comfy_analytic_spring.py')
m=module('spring_halfpixel_pure','build_comfy_spring_center_halfpixel.py')

def fixture():
 old,p=old_module.build_workflow(preview=False,output_width=1280,output_height=720)
 schema={'ImageBlend':{'input':{'required':{
  'image1':['IMAGE'],'image2':['IMAGE'],
  'blend_factor':['FLOAT',{'default':0.5,'min':0.0,'max':1.0,'step':0.01}],
  'blend_mode':[['normal','multiply','screen']] }},'output':['IMAGE']}}
 return old,p,schema

def flatten(g,ref):
 n=g[ref[0]]
 if n['class_type']=='ImageBatch':return flatten(g,n['inputs']['image1'])+flatten(g,n['inputs']['image2'])
 return [ref]

def node_of(g,kind):return [(k,n) for k,n in g.items() if n['class_type']==kind]

class RecipeTests(unittest.TestCase):
 def setUp(self):self.old,self.p,self.schema=fixture();self.g,self.meta=m.build_graph(self.old,self.p,self.schema)

 def test_original_formula_144_positions(self):
  expected=[math.floor(592+96*math.cos(math.pi*i/24)+0.5) for i in range(144)]
  self.assertEqual(m.old_frame_positions(self.old),expected)
  self.assertEqual(self.meta['original_positions'],expected)
  self.assertEqual((min(expected),max(expected),len(set(expected))),(496,688,25))

 def test_original_frame_metadata_not_rewritten(self):
  self.assertEqual(self.meta['original_model_frames'],self.p['frames'])
  for i,f in enumerate(self.meta['original_model_frames']):
   self.assertEqual((f['frame'],f['time_s'],f['crop_y_px'],f['spring_width_px']),
    (i,round(i/24,9),202,f['crop_x_raster_px']+4-136))

 def test_no_supplied_object_mutation(self):
  old,p,schema=fixture();before=deepcopy((old,p,schema));m.build_graph(old,p,schema)
  self.assertEqual((old,p,schema),before)

 def test_only_primitives_and_topological_links(self):
  self.assertEqual(set(n['class_type'] for n in self.g.values()),m.ALLOWED)
  for k,n in self.g.items():
   for v in n['inputs'].values():
    if isinstance(v,list):self.assertEqual(v[1],0);self.assertLess(int(v[0]),int(k))
  self.assertEqual(len(node_of(self.g,'SaveVideo')),1)
  self.assertEqual(len(node_of(self.g,'CreateVideo')),1)

 def test_exact_unmodified_reference_and_clear(self):
  ref=node_of(self.g,'LoadImage')[0][0];blank=node_of(self.g,'EmptyImage')[0]
  self.assertEqual(self.g[ref]['inputs'],self.old['1']['inputs'])
  self.assertEqual(blank[1]['inputs'],self.old['5']['inputs'])
  clears=[n for _,n in node_of(self.g,'ImageCompositeMasked') if n['inputs']['destination']==[ref,0]]
  self.assertEqual(len(clears),1)
  self.assertEqual(clears[0]['inputs'],dict(destination=[ref,0],source=[blank[0],0],x=138,y=200,resize_source=False))

 def test_two_clones_exact_source_rectangles_and_122_geometry(self):
  expected=[(m.WALL,[133,217,140,233],[133,248,140,264],[21,112],112),
   (m.BLOCK,[688,289,689,299],[688,251,689,261],[0,49],10)]
  for spec,donor,target,local,pixels in expected:
   self.assertEqual((spec['donor'],spec['target'],spec['local_target'],spec['pixels']),(donor,target,local,pixels))
   self.assertEqual((target[2]-target[0])*(target[3]-target[1]),pixels)
   self.assertEqual([target[0]-spec['tile_origin'][0],target[1]-spec['tile_origin'][1]],local)
   donors=[(k,n) for k,n in node_of(self.g,'ImageCrop') if n['inputs']['x']==donor[0] and n['inputs']['y']==donor[1]]
   self.assertEqual(len(donors),1)
   self.assertEqual((donors[0][1]['inputs']['width'],donors[0][1]['inputs']['height']),(donor[2]-donor[0],donor[3]-donor[1]))
   pastes=[n for _,n in node_of(self.g,'ImageCompositeMasked') if n['inputs']['source']==[donors[0][0],0]]
   self.assertEqual(len(pastes),1);self.assertEqual((pastes[0]['inputs']['x'],pastes[0]['inputs']['y']),tuple(local))
  self.assertEqual(self.meta['clone_pixels'],122)

 def test_25_original_horizontal_bilinear_scales(self):
  bilinear=[n['inputs'] for _,n in node_of(self.g,'ImageScale') if n['inputs']['upscale_method']=='bilinear']
  self.assertEqual(len(bilinear),25)
  self.assertEqual(sorted(z['width'] for z in bilinear),sorted(x+4-136 for x in set(self.meta['original_positions'])))
  self.assertTrue(all(z['height']==52 and z['crop']=='disabled' for z in bilinear))

 def test_25_halfpixel_means_only_y_differs(self):
  blends=node_of(self.g,'ImageBlend');self.assertEqual(len(blends),25)
  for _,blend in blends:
   b=blend['inputs'];self.assertEqual((b['blend_factor'],b['blend_mode']),(0.5,'normal'))
   low=self.g[b['image1'][0]];high=self.g[b['image2'][0]]
   self.assertEqual(low['class_type'],high['class_type']);self.assertEqual(low['class_type'],'ImageCompositeMasked')
   l=deepcopy(low['inputs']);h=deepcopy(high['inputs'])
   self.assertEqual((l.pop('y'),h.pop('y')),(244,245));self.assertEqual(l,h)
   self.assertEqual((l['x'],l['resize_source']),(136,False))

 def test_halfpixel_sample_math_and_53row_union(self):
  # No image library: one scalar column, proving the two integer canvases' mean.
  source=[0.0]*52;source[25]=1.0
  blended={y:0.5*(source[y-244] if 244<=y<296 else 0)+0.5*(source[y-245] if 245<=y<297 else 0) for y in range(244,297)}
  self.assertEqual(len(blended),53);self.assertEqual(blended[269],0.5);self.assertEqual(blended[270],0.5)
  self.assertEqual(sum(y*v for y,v in blended.items())/sum(blended.values()),269.5)

 def test_block_after_mean_then_wall_then_original_scale(self):
  video=node_of(self.g,'CreateVideo')[0][1];refs=flatten(self.g,video['inputs']['images'])
  self.assertEqual(len(refs),144)
  for i,ref in enumerate(refs):
   final=self.g[ref[0]];self.assertEqual({k:v for k,v in final['inputs'].items() if k!='image'},m.FINAL_SCALE)
   wall=self.g[final['inputs']['image'][0]];block=self.g[wall['inputs']['destination'][0]]
   mean=self.g[block['inputs']['destination'][0]]
   self.assertEqual(mean['class_type'],'ImageBlend')
   self.assertEqual((block['inputs']['x'],block['inputs']['y']),(self.meta['original_positions'][i],202))
   self.assertEqual((wall['inputs']['x'],wall['inputs']['y']),(112,136))
   self.assertFalse(block['inputs']['resize_source']);self.assertFalse(wall['inputs']['resize_source'])
  self.assertEqual(len(set(r[0] for r in refs)),25)

 def test_encoding_args_preserved_except_exact_new_prefix(self):
  vc=node_of(self.g,'CreateVideo')[0][1]['inputs'];sv=node_of(self.g,'SaveVideo')[0][1]['inputs']
  self.assertEqual({k:v for k,v in vc.items() if k!='images'},{k:v for k,v in self.old['259']['inputs'].items() if k!='images'})
  self.assertEqual({k:v for k,v in sv.items() if k not in ['video','filename_prefix']},{k:v for k,v in self.old['260']['inputs'].items() if k not in ['video','filename_prefix']})
  self.assertEqual(sv['filename_prefix'],'codex_physics/20261026/spring_center_halfpixel_001')
  self.assertNotEqual(sv['filename_prefix'],self.old['260']['inputs']['filename_prefix'])

 def test_honest_unverified_flags(self):
  for k in ['submitted','candidateCreated','sourceReady','actualMp4PtsCompared','actualStoredDuration5_998Verified','actualRemoteReferenceBytesVerified','actualRemoteOutputPrefixFreshnessVerified']:
   self.assertIs(self.meta[k],False)
  self.assertIn('nominal24fps does not prove timing equality',self.meta['warning'])
  self.assertIn('not exact hidden-pixel recovery',self.meta['warning'])

 def test_schema_missing_or_different_rejected(self):
  variants=[{}, {'ImageBlend':{'output':['MASK']}},deepcopy(self.schema),deepcopy(self.schema),deepcopy(self.schema),deepcopy(self.schema)]
  variants[2]['ImageBlend']['input']['required']['extra']=['INT']
  variants[3]['ImageBlend']['input']['required']['blend_factor'][1]['max']=0.4
  variants[4]['ImageBlend']['input']['required']['blend_mode']=[['multiply']]
  variants[5]['ImageBlend']['input']['optional']={'mask':['MASK']}
  for v in variants:
   with self.subTest(v=v),self.assertRaises((ValueError,KeyError,IndexError,TypeError)):m.build_graph(self.old,self.p,v)

 def test_motion_metadata_mutations_rejected(self):
  for key,value in [('fps',6),('frame_count',143),('output_dimensions',[640,360]),('period_s',3),('amplitude_source_px',95)]:
   p=deepcopy(self.p);p[key]=value
   with self.subTest(key=key),self.assertRaises(ValueError):m.build_graph(self.old,p,self.schema)
  p=deepcopy(self.p);p['frames'][0]['crop_x_raster_px']=687
  with self.assertRaises(ValueError):m.build_graph(self.old,p,self.schema)

 def test_old_recipe_geometry_mutations_rejected(self):
  variants=[('1','image','other.png'),('2','x',135),('3','height',135),('4','width',29),('5','color',0),('6','x',139),('259','fps',25),('260','format.codec','av1')]
  for node,key,value in variants:
   old=deepcopy(self.old);old[node]['inputs'][key]=value
   with self.subTest(node=node,key=key),self.assertRaises(ValueError):m.build_graph(old,self.p,self.schema)

 def test_old_frame_and_scale_mutations_rejected(self):
  first=flatten(self.old,self.old['259']['inputs']['images'])[0][0]
  for key,value in [('height',719),('crop','center'),('upscale_method','bilinear')]:
   old=deepcopy(self.old);old[first]['inputs'][key]=value
   with self.subTest(key=key),self.assertRaises(ValueError):m.build_graph(old,self.p,self.schema)
  old=deepcopy(self.old);old['259']['inputs']['images']=flatten(old,old['259']['inputs']['images'])[0]
  with self.assertRaises(ValueError):m.build_graph(old,self.p,self.schema)

if __name__=='__main__':unittest.main(verbosity=2)
