// Fixed private Artifact Tool native donor only. Not a source/publishing writer.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const SELF=fileURLToPath(import.meta.url),REPO=path.dirname(path.dirname(SELF));
const M=path.join(REPO,'tmp/physics_courseware_layout_revision_20261024');
const BASE=path.join(M,'amendments/SPRING_CENTER_THREE_20261026');
export const OUT=path.join(BASE,'fraction-native-donor-attempt-001');
const SOURCE=path.join(BASE,'backup-attempt-001/copy-a/dawub-01/materials/lesson.pptx');
const MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const PINS={
 [SOURCE]:'f21243c00f474846311a7e9d89f20044b40716fe7ab62917991f68d1f842ca96',
 [path.join(REPO,'tools/support_b01_p23_native_fraction_reflow_v2.py')]:'9c5d7554da2869035cb390ab54beb2da4ad7e96e1f87ceae73e2378ec869e52c',
 [path.join(M,'design/B01_P23_NATIVE_FRACTION_REFLOW_READONLY_PLAN_ROOT_20261026_001.json')]:'a37802edc20962472f5874890589dbafdeb0e713765f931ef2ba73a05dcea860',
};
export const OLD=['周期增至原来的√2倍，最大速率变为原来的1/','√2，总机械能仍为0.090 J。k与A不变，E=kA²/2','不变。'];
export const NEW=['周期增至原来的√2倍，最大速率变为原来的','1/√2，总机械能仍为0.090 J。','k与A不变，E=kA²/2不变。'];
const need=(x,m)=>{if(!x)throw Error('B01 native donor: '+m);},sha=b=>createHash('sha256').update(b).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const knownFiles=new Map(),knownDirs=new Map();
async function directory(p){const s=await fs.lstat(p,{bigint:true}),r=await fs.realpath(p);need(s.isDirectory()&&!s.isSymbolicLink(),'directory alias');const expected=p===path.join(REPO,'tools')?p:path.join('D:/gittemp/仁爱大学物理智能助教/tmp',path.relative(path.join(REPO,'tmp'),p));need(r===expected,'physical parent mismatch');const value={dev:String(s.dev),ino:String(s.ino),realpath:r};need(!knownDirs.has(p)||same(knownDirs.get(p),value),'directory identity changed');knownDirs.set(p,value);}
async function parents(p){if(path.dirname(p)===path.join(REPO,'tools'))return directory(path.dirname(p));const rel=path.relative(M,path.dirname(p));need(!rel.startsWith('..')&&!path.isAbsolute(rel),'outside material boundary');await directory(M);let d=M;for(const part of rel.split(path.sep).filter(Boolean)){d=path.join(d,part);await directory(d);}}
async function read(p,h){await parents(p);const a=await fs.lstat(p,{bigint:true});need(a.isFile()&&!a.isSymbolicLink()&&a.nlink===1n,'file alias');const bytes=await fs.readFile(p),z=await fs.lstat(p,{bigint:true});const id=s=>({dev:String(s.dev),ino:String(s.ino),bytes:Number(s.size),mtimeNs:String(s.mtimeNs),nlink:Number(s.nlink)});need(same(id(a),id(z))&&bytes.length===Number(a.size),'read drift');const r={path:p,...id(a),sha256:sha(bytes)};need(!h||r.sha256===h,'fixed SHA');need(!knownFiles.has(p)||same(knownFiles.get(p),r),'file identity changed');knownFiles.set(p,r);return bytes;}
async function finish(){for(const r of [...knownFiles.values()])await read(r.path,r.sha256);for(const d of knownDirs.keys())await directory(d);}
async function absent(p){try{await fs.lstat(p);throw Error('B01 native donor: existing output refuses resume');}catch(e){if(e.code!=='ENOENT')throw e;}}
async function write(name,bytes){const p=path.join(OUT,name);need(path.dirname(p)===OUT,'fixed direct output');await parents(p);const f=await fs.open(p,'wx');try{await f.writeFile(bytes);await f.sync();}finally{await f.close();}await read(p,sha(bytes));}
function withoutText(value){if(Array.isArray(value))return value.map(withoutText);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>k!=='text').map(([k,v])=>[k,withoutText(v)]));return value;}
export function validateSnapshot(records,lines){need(records.length===1&&records[0].index===22,'actual display23');const hits=records[0].elements.filter(e=>e.name==='native-text-8');need(hits.length===1&&hits[0].id==='sh/p4z6tcri','actual stable native anchor');const target=hits[0];need(target.text===lines.join('\n')&&target.paragraphs.length===1,'exact original/new text and paragraph');need(same(target.position,{left:657.25,top:211.95,width:533.09,height:103.78}),'original frame');need(target.style.fontSize===24&&target.style.typeface==='Microsoft YaHei'&&target.style.color==='#EEF8FF','original native style');need(same(target.paragraphs[0].runs.map(r=>r.text),[lines[0],'\n',lines[1],'\n',lines[2]]),'original three runs/two breaks');return target;}
export async function main(args=process.argv.slice(2)){
 need(args.length===1&&['--preflight','--authoring-authorized'].includes(args[0]),'explicit fixed modes');await absent(OUT);for(const[p,h]of Object.entries(PINS))await read(p,h);await read(SELF);need(OLD.join('')===NEW.join(''),'visible concatenation');await finish();if(args[0]==='--preflight')return {out:OUT,authorCalled:false,sourceReady:false};
 await parents(OUT);await fs.mkdir(OUT);await directory(OUT);process.env.RUNTIME_NODE_MODULES=MODULES;
 const {FileBlob,PresentationFile}=await import(pathToFileURL(path.join(MODULES,'@oai/artifact-tool/dist/artifact_tool.mjs')).href);
 const {FontLibrary}=await import(pathToFileURL(path.join(MODULES,'@oai/artifact-tool/node_modules/skia-canvas/lib/index.js')).href);FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
 const p=await PresentationFile.importPptx(await FileBlob.load(SOURCE));need(p.slides.items.length===25,'display count');
 const query={select:'$.slides[22]',include:['id','index','layout','elements.id','elements.name','elements.kind','elements.text','elements.position','elements.style','elements.paragraphs']};
 const before=(await p.inspect(query)).records,beforeTarget=validateSnapshot(before,OLD),slide=p.resolve(before[0].id),target=p.resolve(beforeTarget.id);
 await write('before-native.png',Buffer.from(await(await p.export({slide,format:'png',scale:1})).arrayBuffer()));
 await write('before-inspect.json',Buffer.from(JSON.stringify(before,null,2)+'\n'));
 for(let i=0;i<3;i++)target.text.get(OLD[i]).text=NEW[i];
 const after=(await p.inspect(query)).records;validateSnapshot(after,NEW);need(same(withoutText(before),withoutText(after)),'native properties changed');need(same(before[0].elements.filter(e=>e.id!==beforeTarget.id),after[0].elements.filter(e=>e.id!==beforeTarget.id)),'other slide content changed');
 await write('after-inspect.json',Buffer.from(JSON.stringify(after,null,2)+'\n'));
 await write('after-native.png',Buffer.from(await(await p.export({slide,format:'png',scale:1})).arrayBuffer()));await finish();
 const donor=path.join(OUT,'artifact-tool-donor.pptx');await absent(donor);await(await PresentationFile.exportPptx(p)).save(donor);await read(donor);await read(donor+'.inspect.ndjson');await finish();
 await write('ACTUAL_NATIVE_DONOR_NOT_READY.json',Buffer.from(JSON.stringify({kind:'actual_artifact_tool_native_fraction_donor_not_source_ready',displayPage:23,anchor:beforeTarget.id,authorTool:knownFiles.get(SELF),originalSource:knownFiles.get(SOURCE),oldLines:OLD,newLines:NEW,onlyNativeTextRangesEdited:true,originalFacadePropertiesPreserved:true,donor:knownFiles.get(donor),evidence:[...knownFiles.values()],sourceReady:false,publicationReady:false,visualVerified:false,limits:['Whole exported donor is provenance only, never a final courseware package.','Actual raw original-XML/CID graft and saved/rendered combined PPT/PDF remain required.']},null,2)+'\n'));
 await finish();return {nativeDonorWritten:true,out:OUT,sourceReady:false,publicationReady:false,visualVerified:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});
