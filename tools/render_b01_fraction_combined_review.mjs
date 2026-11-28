// Read-only candidate rendering into one fresh private review directory.
// This records generated evidence, never claims an image has been viewed.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile),repo=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const center=path.join(repo,'tmp/physics_courseware_layout_revision_20261024/amendments/SPRING_CENTER_THREE_20261026');
const root=path.join(center,'fraction-static-combined-attempt-001');
const out=path.join(center,'fraction-static-combined-render-001');
const modules='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const poppler='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe';
const pins={
 [path.join(root,'final/lesson.pptx')]:'875404769c3ee238f37ccc27d63906d083a24b38a68198bf1a4dbda1379ef1d3',
 [path.join(root,'final/lesson.pdf')]:'a0dd1e23965597c7b981e85171abdcead5c3766d6275bbdff0a9605ed42316f7',
 [path.join(root,'FRACTION_STATIC_COMBINED_NOT_READY.json')]:'2ecfe0111217b8d3beab810b9c8897e986e9513e1c7b153a77a5fc9ff0077190',
};
const pages=[3,8,9,10,14,16,18,19,21,22,23],evidence=new Map();
const need=(x,m)=>{if(!x)throw Error(m);},hash=b=>createHash('sha256').update(b).digest('hex');
async function snapshot(p,h){const s=await fs.lstat(p,{bigint:true});need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n,'regular independent file only');const b=await fs.readFile(p),t=await fs.lstat(p,{bigint:true});const id=q=>({dev:String(q.dev),ino:String(q.ino),bytes:Number(q.size),mtimeNs:String(q.mtimeNs)});need(JSON.stringify(id(s))===JSON.stringify(id(t)),'input changed during read');const r={path:p,...id(s),sha256:hash(b)};need(!h||r.sha256===h,'fixed candidate SHA mismatch');need(!evidence.has(p)||JSON.stringify(evidence.get(p))===JSON.stringify(r),'file identity/hash drift');evidence.set(p,r);return b;}
async function write(p,b){const f=await fs.open(p,'wx');try{await f.writeFile(b);await f.sync();}finally{await f.close();}await snapshot(p,hash(b));}
need(process.argv.length===3&&process.argv[2]==='--render-fixed-candidates','explicit render only mode');
try{await fs.lstat(out);throw Error('existing review refuses overwrite/resume');}catch(e){if(e.code!=='ENOENT')throw e;}
need(await fs.realpath(center)==='D:\\gittemp\\仁爱大学物理智能助教\\tmp\\physics_courseware_layout_revision_20261024\\amendments\\SPRING_CENTER_THREE_20261026','fixed physical review parent');
for(const[p,h]of Object.entries(pins))await snapshot(p,h);
await fs.mkdir(out);for(const d of ['native','pdf'])await fs.mkdir(path.join(out,d));
process.env.RUNTIME_NODE_MODULES=modules;
const {FileBlob,PresentationFile}=await import(pathToFileURL(path.join(modules,'@oai/artifact-tool/dist/artifact_tool.mjs')).href);
const {Canvas,loadImage,FontLibrary}=await import(pathToFileURL(path.join(modules,'@oai/artifact-tool/node_modules/skia-canvas/lib/index.js')).href);
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const presentation=await PresentationFile.importPptx(await FileBlob.load(path.join(root,'final/lesson.pptx')));
need(presentation.slides.items.length===25,'true display count25');
const records=(await presentation.inspect({select:'$.slides[22]',include:['id','index','elements.id','elements.name','elements.text','elements.position','elements.style','elements.paragraphs']})).records;
const target=records[0].elements.filter(x=>x.name==='native-text-8');
need(target.length===1&&target[0].text==='周期增至原来的√2倍，最大速率变为原来的\n1/√2，总机械能仍为0.090 J。\nk与A不变，E=kA²/2不变。','saved native fraction partition');
await write(path.join(out,'p23-native-inspect.json'),Buffer.from(JSON.stringify(records,null,2)+'\n'));
for(const pn of pages){
 const file='p'+String(pn).padStart(2,'0')+'.png';
 await write(path.join(out,'native',file),Buffer.from(await(await presentation.export({slide:presentation.slides.items[pn-1],format:'png',scale:1})).arrayBuffer()));
 await exec(poppler,['-f',String(pn),'-l',String(pn),'-singlefile','-scale-to','1600','-png',path.join(root,'final/lesson.pdf'),path.join(out,'pdf',file.slice(0,-4))],{windowsHide:true,encoding:'utf8',maxBuffer:1024*1024});
 await snapshot(path.join(out,'pdf',file));
}
for(const kind of ['native','pdf']){
 const w=520,h=293,caption=28,columns=3,canvas=new Canvas(w*columns,(h+caption)*Math.ceil(pages.length/columns)),ctx=canvas.getContext('2d');
 ctx.fillStyle='#162738';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.font='18px Microsoft YaHei';ctx.fillStyle='#ffffff';
 for(let i=0;i<pages.length;i++){const x=(i%columns)*w,y=Math.floor(i/columns)*(h+caption),img=await loadImage(path.join(out,kind,'p'+String(pages[i]).padStart(2,'0')+'.png'));ctx.drawImage(img,x,y,w,h);ctx.fillText(kind+' · p'+pages[i],x+10,y+h+21);}
 await write(path.join(out,kind+'-contact.png'),await canvas.toBuffer('png'));
}
for(const r of [...evidence.values()])await snapshot(r.path,r.sha256);
await write(path.join(out,'RENDERED_EVIDENCE_NOT_VISUAL_APPROVAL.json'),Buffer.from(JSON.stringify({schemaVersion:1,kind:'rendered_B01_fixed_combined_candidates_not_visual_approval',pages,evidence:[...evidence.values()],nativeRenderer:'Artifact Tool with explicit Microsoft YaHei font files; not native PowerPoint execution',pdfRenderer:'Poppler scale-to1600',visualVerified:false,sourceReady:false,publicationReady:false,limits:['Rendering is not actual viewing.','11 affected static pages only, not complete lesson film/subtitles/dynamic review.','No canonical source, media, narration, review or public file edited.']},null,2)+'\n'));
console.log(JSON.stringify({out,pages,visualVerified:false,sourceReady:false,publicationReady:false}));
