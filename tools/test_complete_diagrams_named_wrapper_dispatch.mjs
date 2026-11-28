// Read code bytes and use synthetic dispatch functions only; no production CLI,
// authority/preparation factory, lock, acceptance, renderer or publication.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {parseCompletePublicationArguments} from './full_physics_complete_diagrams_publication_gate_v2.mjs';
const oldPath=path.resolve('tmp/physics_courseware_layout_revision_20261024/amendments/A01_A02_A04_complete_diagrams_20261025/design/frozen_named_outer_before_complete_diagrams_20261025_001.mjs');
const original=fs.readFileSync(oldPath),current=fs.readFileSync(path.resolve('tools/publish_full_physics_course_video.mjs'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const block=" // Fixed complete diagrams use only the additive, independently reviewed V2 gate.\n"+
 " const completeRoot=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');\n"+
 " if(roots.length===1&&path.resolve(roots[0].slice(7))===completeRoot)return (await import('./full_physics_complete_diagrams_publication_gate_v2.mjs')).main(args);\n";
const complete=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');
const layout=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
const a02=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
const pi=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const newGate='./full_physics_complete_diagrams_publication_gate_v2.mjs';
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
test('only three additive lines changed; every old byte retained outside branch',()=>{
 assert.equal(hash(original),'1003276fc34f44fe7615ddfdd852d6ff5041af338e906fb01f664a260713830b');
 assert.equal(current.toString('utf8').split(block).length,2);
 assert.equal(Buffer.from(current.toString('utf8').replace(block,''),'utf8').equals(original),true);
});
for(const mode of [undefined,'--dry-run','--accept-layout-visual','--publish','--resume-publish'])test('exact new root routes only to V2: '+String(mode),async()=>{
 const args=['--root='+complete,'--course=dawua','--lesson=1',...(mode?[mode]:[])];
 const result=await currentRoute(args);assert.equal(result.module,newGate);assert.equal(result.args,args);
 assert.equal(parseCompletePublicationArguments(args).action,mode||'--dry-run');
});
for(const root of [layout,a02,pi,path.resolve('tmp/not-a-production-root')])test('old dispatch and unchanged fallback: '+path.basename(root),async()=>{
 const args=['--root='+root,'--course=dawua','--lesson=1','--dry-run'];
 assert.deepEqual(await currentRoute(args),await oldRoute(args));
});
test('duplicate roots cannot enter new additive branch',async()=>{
 const args=['--root='+complete,'--root='+complete,'--course=dawua','--lesson=1'];
 assert.deepEqual(await currentRoute(args),await oldRoute(args));
 assert.throws(()=>parseCompletePublicationArguments(args));
});
for(const bad of [['--course=dawub','--lesson=1'],['--course=dawua','--lesson=3'],['--course=dawua','--lesson=01'],['--course=dawua','--lesson=1','--force'],['--course=dawua','--lesson=1','--publish','--dry-run']])test('V2 parser rejects unsafe new-root arguments '+JSON.stringify(bad),async()=>{
 const args=['--root='+complete,...bad];assert.equal((await currentRoute(args)).module,newGate);
 assert.throws(()=>parseCompletePublicationArguments(args));
});
test('resolved equivalent spelling still must pass literal new-root parser',async()=>{
 const args=['--root='+complete+path.sep,'.'].join('');
 const argv=[args,'--course=dawua','--lesson=1'];
 assert.equal((await currentRoute(argv)).module,newGate);assert.throws(()=>parseCompletePublicationArguments(argv));
});
