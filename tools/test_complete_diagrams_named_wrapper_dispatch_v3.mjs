// Code bytes and synthetic dispatch only. No production factory or action.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {parseCompletePublicationArguments} from './full_physics_complete_diagrams_publication_gate_v3.mjs';
const design=path.resolve('tmp/physics_courseware_layout_revision_20261024/amendments/A01_A02_A04_complete_diagrams_20261025/design');
const original=fs.readFileSync(path.join(design,'frozen_named_outer_before_complete_diagrams_20261025_001.mjs'));
const prior=fs.readFileSync(path.join(design,'frozen_named_outer_before_gate_v3_20261025_001.mjs'));
const current=fs.readFileSync(path.resolve('tools/publish_full_physics_course_video.mjs'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const block=" // Fixed complete diagrams use only the additive, independently reviewed V3 gate.\n"+
 " const completeRoot=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');\n"+
 " if(roots.length===1&&path.resolve(roots[0].slice(7))===completeRoot)return (await import('./full_physics_complete_diagrams_publication_gate_v3.mjs')).main(args);\n";
const priorBlock=block.replace('reviewed V3 gate','reviewed V2 gate').replace('publication_gate_v3.mjs','publication_gate_v2.mjs');
const complete=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');
const layout=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
const a02=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
const pi=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const newGate='./full_physics_complete_diagrams_publication_gate_v3.mjs';
function route(bytes){
 const source=bytes.toString('utf8'),begin=source.indexOf(' const layoutRoot=',source.indexOf('export async function main('));
 const end=source.indexOf(' const opts=parsePublicationArguments(args);',begin);
 assert.ok(begin>0&&end>begin);
 const prefix=source.slice(begin,end).replace(/return \(await import\('([^']+)'\)\)\.main\(args\);/gu,(_,name)=>'return dispatch('+JSON.stringify(name)+',args);');
 assert.equal(prefix.includes('import('),false);
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const fn=new AsyncFunction('args','path','dispatch',prefix+'\nreturn {legacy:true,args};');
 return args=>fn(args,path,(module,exactArgs)=>({module,args:exactArgs}));
}
const currentRoute=route(current),oldRoute=route(original);
test('only the reviewed three-line branch differs from the untouched original',()=>{
 assert.equal(hash(original),'1003276fc34f44fe7615ddfdd852d6ff5041af338e906fb01f664a260713830b');
 assert.equal(current.toString('utf8').split(block).length,2);
 assert.equal(Buffer.from(current.toString('utf8').replace(block,''),'utf8').equals(original),true);
});
test('only V2-to-V3 comment and import changed from exact independent prior snapshot',()=>{
 assert.equal(hash(prior),'0b751e99f79421ab5f2b98afad6463b5db04f04f093bbded6b42cb73e0e8024a');
 assert.equal(Buffer.from(current.toString('utf8').replace(block,priorBlock),'utf8').equals(prior),true);
});
test('the selected V3 module still has the independently audited exact hash',()=>{
 assert.equal(hash(fs.readFileSync(path.resolve('tools/full_physics_complete_diagrams_publication_gate_v3.mjs'))),'f1ef52d05b4206b58d74124b6d6c3aef74c5a20d557674ff01a1372a35cbdc3f');
});
for(const mode of [undefined,'--dry-run','--accept-layout-visual','--publish','--resume-publish'])test('exact root routes only to V3: '+String(mode),async()=>{
 const args=['--root='+complete,'--course=dawua','--lesson=1',...(mode?[mode]:[])];
 const result=await currentRoute(args);assert.equal(result.module,newGate);assert.equal(result.args,args);
 assert.equal(parseCompletePublicationArguments(args).action,mode||'--dry-run');
});
for(const root of [layout,a02,pi,path.resolve('tmp/not-a-production-root')])test('old dispatch and fallback remain unchanged: '+path.basename(root),async()=>{
 const args=['--root='+root,'--course=dawua','--lesson=1','--dry-run'];
 assert.deepEqual(await currentRoute(args),await oldRoute(args));
});
test('duplicate roots cannot enter the complete-diagrams branch',async()=>{
 const args=['--root='+complete,'--root='+complete,'--course=dawua','--lesson=1'];
 assert.deepEqual(await currentRoute(args),await oldRoute(args));
 assert.throws(()=>parseCompletePublicationArguments(args));
});
for(const bad of [['--course=dawub','--lesson=1'],['--course=dawua','--lesson=3'],['--course=dawua','--lesson=01'],['--course=dawua','--lesson=1','--force'],['--course=dawua','--lesson=1','--publish','--dry-run']])test('V3 parser rejects unsafe arguments '+JSON.stringify(bad),async()=>{
 const args=['--root='+complete,...bad];assert.equal((await currentRoute(args)).module,newGate);
 assert.throws(()=>parseCompletePublicationArguments(args));
});
test('resolved equivalent spelling still must pass the literal fixed-root parser',async()=>{
 const argv=['--root='+complete+path.sep+'.','--course=dawua','--lesson=1'];
 assert.equal((await currentRoute(argv)).module,newGate);assert.throws(()=>parseCompletePublicationArguments(argv));
});
