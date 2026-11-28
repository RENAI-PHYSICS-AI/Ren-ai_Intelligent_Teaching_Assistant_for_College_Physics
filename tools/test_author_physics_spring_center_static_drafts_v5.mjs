// Pure facade/scope checks only. No main/preflight/Artifact Tool/Edge/production calls.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {FIXED_SCOPE,validateRows,selectImportedImage,ensureSafeSvg,preserveImage,OUTPUT_ROOT,hash,validateActualOutputNames,validateArtifactSidecar} from './author_physics_spring_center_static_drafts_v5.mjs';
let n=0;const yes=v=>{assert.ok(v);n++;},bad=fn=>{assert.throws(fn);n++;};
const rows=Object.entries(FIXED_SCOPE).flatMap(([key,pages])=>pages.map(page=>({key,page})));yes(validateRows(rows));
bad(()=>validateRows(rows.slice(1)));bad(()=>validateRows([...rows,rows[0]]));bad(()=>validateRows(rows.map((r,i)=>i? r:{...r,page:30})));bad(()=>validateRows([...rows].reverse()));
const row={page:3,pictureCount:2,pictureIndexZeroBased:1,framePx:{left:10,top:20,width:500,height:300}};
const record={index:2,elements:[{id:'sh/native',kind:'textbox'},{id:'im/background',kind:'image',position:{left:0,top:0,width:1280,height:720}},{id:'im/diagram',kind:'image',position:{...row.framePx}}]};
yes(selectImportedImage(record,row)==='im/diagram');
for(const mutation of [r=>r.index++,r=>r.elements.pop(),r=>r.elements[2].position.width++,r=>r.elements[2].id='sh/notImage',r=>r.elements[1].position={...row.framePx}]){const r=structuredClone(record);mutation(r);bad(()=>selectImportedImage(r,row));}
yes(ensureSafeSvg('<svg width="1600" height="1100"><path d="M0 0"/></svg>',[1600,1100]));
for(const text of ['<svg><script/></svg>','<svg><foreignObject/></svg>','<svg><image href="x"/></svg>','<svg><use href="http://x"/></svg>','<svg><style>@import "x"</style></svg>','<svg><path fill="url(http://x)"/></svg>'])bad(()=>ensureSafeSvg(text,[1600,1100]));
for(const size of [[0,1],[5000,20],[1.1,2],[],[1600]])bad(()=>ensureSafeSvg('<svg/>',size));
const image={frame:{left:1,top:2,width:3,height:4},crop:{left:0,right:0,top:0,bottom:0},fit:'contain',geometry:'rect',borderRadius:0,rotation:0,flipHorizontal:false,flipVertical:false,lockAspectRatio:true,alt:'原图',prompt:undefined,replace({blob}){assert.ok(Buffer.isBuffer(blob));this.frame={left:0};this.crop={};this.rotation=90;}};
const before=Object.fromEntries(Object.keys(image).filter(k=>k!=='replace').map(k=>[k,structuredClone(image[k])]));preserveImage(image,Buffer.from('<svg/>'));yes(Object.keys(before).every(k=>JSON.stringify(image[k])===JSON.stringify(before[k])));
const undefinedFit={...before,fit:undefined,replace(){this.fit='cover';}};const savedUndefinedFit=preserveImage(undefinedFit,Buffer.from('<svg/>'));yes(undefinedFit.fit===undefined);yes(Object.keys(savedUndefinedFit).every(k=>JSON.stringify(undefinedFit[k])===JSON.stringify(savedUndefinedFit[k])));
yes(Object.keys(FIXED_SCOPE).length===3&&rows.length===27&&!FIXED_SCOPE['dawu2-01'].includes(30)&&!FIXED_SCOPE['dawu2-01'].includes(31));yes(OUTPUT_ROOT.endsWith('static-draft-attempt-004'));yes(hash(Buffer.from('same'))===hash(Buffer.from('same')));
const source=await fs.readFile(new URL('./author_physics_spring_center_static_drafts_v5.mjs',import.meta.url),'utf8'),support=await fs.readFile(new URL('./author_physics_spring_center_static_support_v5.py',import.meta.url));yes(source.includes(`const SUPPORT_SHA='${hash(support)}'`));
yes(validateActualOutputNames(['c','b','a'],['a','b','c']));bad(()=>validateActualOutputNames([],['a','b','c']));bad(()=>validateActualOutputNames(['a','b'],['a','b','c']));bad(()=>validateActualOutputNames(['a','b','c','foreign'],['a','b','c']));bad(()=>validateActualOutputNames(['a','a','b','c'],['a','b','c']));
const sidecar=[{kind:'deck',id:'pr/deck',name:'Deck'},{kind:'layout',id:'ly/layout'},{kind:'slide',id:'sl/first',slideIndex:0},{kind:'image',id:'im/picture',slideIndex:0},{kind:'shape',id:'sh/shape',slideIndex:0},{kind:'textbox',id:'sh/text',slideIndex:0},{kind:'notes',id:'nt/note',slideIndex:0},{kind:'slide',id:'sl/last',slideIndex:1}];const ndjson=rows=>Buffer.from(rows.map(r=>JSON.stringify(r)).join('\n')+'\n');yes(validateArtifactSidecar(ndjson(sidecar),2).recordCount===8);yes(source.includes('process.env.RUNTIME_NODE_MODULES=MODULES;'));
bad(()=>validateArtifactSidecar(ndjson(sidecar),3));bad(()=>validateArtifactSidecar(ndjson(sidecar.map(r=>r.id==='sl/last'?{...r,slideIndex:0}:r)),2));bad(()=>validateArtifactSidecar(ndjson([...sidecar,{kind:'image',id:'im/extra',slideIndex:2}]),2));bad(()=>validateArtifactSidecar(ndjson([...sidecar,{kind:'unknown',id:'x'}]),2));bad(()=>validateArtifactSidecar(ndjson([...sidecar,null]),2));bad(()=>validateArtifactSidecar(ndjson([...sidecar,[]]),2));bad(()=>validateArtifactSidecar(Buffer.from('{broken}\n'),2));bad(()=>validateArtifactSidecar(Buffer.from('\n'+ndjson(sidecar).toString()),2));
console.log(`${n} pure assertions passed; actual author/render/import/preflight calls: 0`);


