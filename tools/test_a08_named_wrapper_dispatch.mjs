// Synthetic dispatch only; no gate factory, source transaction or publication.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const old=fs.readFileSync(path.resolve('tmp/physics_courseware_layout_revision_20261024/design/frozen_named_outer_before_A08_exact_hold_20261026_001.mjs'));
const fresh=fs.readFileSync(path.resolve('tools/publish_full_physics_course_video.mjs'));
const block=" // Only A08's exact historical figure-caption hold uses the additive compatibility gate.\n"+
 " if(roots.length===1&&path.resolve(roots[0].slice(7))===layoutRoot&&args.includes('--course=dawua')&&args.some(a=>/^--lesson=0*8$/u.test(a)))return (await import('./full_physics_layout_publication_gate_a08_v2.mjs')).main(args);\n";
const roots={layout:path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024'),complete:path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025'),a02:path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025'),pi:path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024')};
function route(raw){const source=raw.toString('utf8'),begin=source.indexOf(' const layoutRoot=',source.indexOf('export async function main(')),end=source.indexOf(' const opts=parsePublicationArguments(args);',begin);assert.ok(begin>0&&end>begin);const code=source.slice(begin,end).replace(/return \(await import\('([^']+)'\)\)\.main\(args\);/gu,(_,name)=>'return dispatch('+JSON.stringify(name)+',args);');assert.equal(code.includes('import('),false);const Fn=Object.getPrototypeOf(async function(){}).constructor,fn=new Fn('args','path','dispatch',code+'\nreturn {legacy:true,args};');return args=>fn(args,path,(module,originalArgs)=>({module,args:originalArgs}));}
const before=route(old),after=route(fresh),gate='./full_physics_layout_publication_gate_a08_v2.mjs';
test('only exact two-line insertion differs from independently retained 9e9 source',()=>{assert.equal(sha(old),'9e9f3adb1e9e61dfb57aa1fa5f0a57dc0c52e7d65a6ab916c8bf4600db6a8989');assert.equal(fresh.toString('utf8').split(block).length,2);assert.ok(Buffer.from(fresh.toString('utf8').replace(block,'')).equals(old));});
test('old frozen gate and new exact compatibility module stay reviewed',()=>{assert.equal(sha(fs.readFileSync('tools/full_physics_layout_publication_gate.mjs')),'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483');assert.equal(sha(fs.readFileSync('tools/full_physics_layout_publication_gate_a08_v2.mjs')),'9fd9ef84a8edf5f95ada2ffd2d1e040a142b69052a6d42fc93a61268942dec0e');});
for(const mode of [undefined,'--dry-run','--accept-layout-visual','--publish'])for(const no of ['8','08'])test('only layout A08 new route '+no+' '+mode,async()=>{const args=['--root='+roots.layout,'--course=dawua','--lesson='+no,...(mode?[mode]:[])];const result=await after(args);assert.equal(result.module,gate);assert.equal(result.args,args);});
for(const [label,root]of Object.entries(roots))for(const [course,count]of [['dawu2',16],['dawua',20],['dawub',20]])for(let lesson=1;lesson<=count;lesson++){
 if(label==='layout'&&course==='dawua'&&lesson===8)continue;
 test('unchanged prior route '+label+' '+course+lesson,async()=>{const args=['--root='+root,'--course='+course,'--lesson='+lesson,'--dry-run'];assert.deepEqual(await after(args),await before(args));});
}
for(const root of [roots.layout,roots.pi,roots.complete])test('duplicate root cannot enter A08: '+root,async()=>{const args=['--root='+root,'--root='+roots.layout,'--course=dawua','--lesson=8'];assert.deepEqual(await after(args),await before(args));});
test('other canonical root spelling still routes through exact new gate validation',async()=>{const args=['--root='+roots.layout+path.sep+'.','--course=dawua','--lesson=8'];assert.equal((await after(args)).module,gate);});
