// Fixed A18 V4 integration invariants only. Host reads are code/test/proposal bytes; no actual source or producer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import * as v3 from './commit_physics_layout_a18_sources_v3.mjs';
import * as v4 from './commit_physics_layout_a18_sources_v4.mjs';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const work=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024/a_completion_20261029');
const read=n=>fs.readFile(new URL('./'+n,import.meta.url));
const IO='physics_layout_a18_precise_source_io_v4.mjs',IO_SHA='ee885f66c6d154f5041ef31ea43308775e4f04a1b63e029694345f8576c115a9';
test('installed V4 IO is exact approved private telemetry bytes, with original V3 retained',async()=>{
 const approved=await fs.readFile(path.join(work,'physics_layout_a18_precise_source_io_read_telemetry_proposal_v1.mjs'));
 assert.equal(hash(approved),IO_SHA);assert((await read(IO)).equals(approved));
 assert.equal(hash(await read('physics_layout_a18_precise_source_io_v3.mjs')),'2e14d9359e7bd8c8d272eab9286cc3279368936c53c192d8423d1e192a667c69');
});
test('source V4 has only exact name/import/dependency key+pin delta from frozen V3',async()=>{
 const prior=await read('commit_physics_layout_a18_sources_v3.mjs');
 assert.equal(hash(prior),'da7f4ec4f7fb8af6c719588207842111cfdae339f3b141640878492222ab61de');
 let actual=(await read('commit_physics_layout_a18_sources_v4.mjs')).toString('utf8');
 const once=(a,b)=>{assert.equal(actual.split(a).length,2);actual=actual.replace(a,()=>b);};
 once('// UNUSED fixed A18 V4 source-only','// UNUSED fixed A18 V3 source-only');
 assert.equal(actual.split(IO).length,3);actual=actual.replaceAll(IO,'physics_layout_a18_precise_source_io_v3.mjs');
 once(IO_SHA,'2e14d9359e7bd8c8d272eab9286cc3279368936c53c192d8423d1e192a667c69');
 assert.equal(actual,prior.toString('utf8'));
});
test('V4 dependency and import pin select only exact new IO; all other exports/functions retained',async()=>{
 assert(v4.SELF.endsWith(path.join('tools','commit_physics_layout_a18_sources_v4.mjs')));
 assert.deepEqual(Object.keys(v4).sort(),Object.keys(v3).sort());
 const want={...v3.DEPENDENCIES};
 delete want['physics_layout_a18_precise_source_io_v3.mjs'];want[IO]=IO_SHA;
 assert.deepEqual(v4.DEPENDENCIES,want);
 for(const k of Object.keys(v3))if(typeof v3[k]==='function')assert.equal(String(v4[k]),String(v3[k]),'function body '+k);
 const text=(await read('commit_physics_layout_a18_sources_v4.mjs')).toString();
 assert(text.includes("from './"+IO+"';"));assert(!text.includes('precise_source_io_v3.mjs'));
});
test('all inherited test bodies restore to exact original fixtures with only import/self labels',async()=>{
 let pure=(await read('test_commit_physics_layout_a18_sources_v4.mjs')).toString();
 pure=pure.replaceAll('commit_physics_layout_a18_sources_v4.mjs','commit_physics_layout_a18_sources_v3.mjs').replaceAll(IO,'physics_layout_a18_precise_source_io_v3.mjs').replaceAll('A18 V4 source-only','A18 V3 source-only').replace("test('V4 reverses","test('V3 reverses");
 assert.equal(pure,(await read('test_commit_physics_layout_a18_sources_v3.mjs')).toString());
 const ram=(await read('test_commit_physics_layout_a18_sources_v4_ram.mjs')).toString().replaceAll('commit_physics_layout_a18_sources_v4.mjs','commit_physics_layout_a18_sources_v3.mjs');
 assert.equal(ram,(await read('test_commit_physics_layout_a18_sources_v3_ram.mjs')).toString());
 const precise=(await read('test_physics_layout_a18_precise_source_io_v4.mjs')).toString().replace("} from './"+IO+"';","} from './physics_layout_a18_precise_source_io_v3.mjs';").replace("test('V4 rejects parent","test('V3 rejects parent");
 assert.equal(precise,(await read('test_physics_layout_a18_precise_source_io_v3.mjs')).toString());
});
test('default describe invokes no filesystem/caller/child/model operation',async()=>{
 const methods=['access','lstat','stat','readFile','readdir','realpath','open','copyFile','rename','mkdir','unlink','writeFile'];
 const saved=new Map();let calls=0;
 try{for(const k of methods){saved.set(k,fs[k]);fs[k]=async()=>{calls++;throw Error('default IO forbidden '+k);};}
  const a=await v4.main([]),b=await v4.main(['--describe']);assert.deepEqual(a,b);
  assert.equal(a.productionContextCreated,false);assert.equal(a.actualIoCalled,false);assert.equal(a.sourceCommits,0);assert.equal(a.fixedKey,'dawua-18');assert.equal(calls,0);
 }finally{for(const[k,v]of saved)fs[k]=v;}
});
test('V4 telemetry leaves all closePhase/writer/ownership source bytes unchanged',async()=>{
 const a=(await read(IO)).toString(),b=(await read('physics_layout_a18_precise_source_io_v3.mjs')).toString(),token=' async function closePhase(label){';
 assert.equal(a.slice(a.indexOf(token)),b.slice(b.indexOf(token)));
 assert.equal(Buffer.byteLength(a.slice(a.indexOf(token))),7221);
 assert.equal(hash(a.slice(a.indexOf(token))),'ed3c20d61b8418ed6ab57c34c08c48cf2de3805a474e16745a4445efc1d15f4a');
});
