// Native editable slide text, genuine portrait assets and retained apparatus art.
import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';import {createRequire} from 'node:module';
import {FileBlob,Presentation,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {makeNativeBulletParagraphs} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__history_portrait__.cjs');
const {chromium}=require('playwright');
const workArg=process.argv.find(x=>x.startsWith('--work='));
const W=await fs.realpath(workArg?workArg.slice(7):'tmp/physics_history_portraits_20261019'),plan=JSON.parse(await fs.readFile(path.join(W,'authored_plan.json'),'utf8')),people=JSON.parse(await fs.readFile(path.join(W,'persons.json'),'utf8')).persons;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const C={bg:'#07172a',white:'#f7fbff',title:'#c0e8d0',muted:'#b8c9d9',cyan:'#20c9d8',gold:'#f4c95d',rule:'#20515b'};
function wrap(text,max){let line='',out=[];const weight=c=>/[\u3400-\u9fff\u3000-\u303f\uff01-\uff60]/u.test(c)?1:.55;for(const ch of text){if(ch==='\n'){out.push(line);line='';continue;}if([...line].reduce((n,c)=>n+weight(c),0)+weight(ch)>max&&!/[，。；：！？、）】》,.!?;:]/u.test(ch)){out.push(line);line='';}line+=ch;}if(line)out.push(line);if(out.length>1){const n=out.length-1;if([...out[n]].reduce((s,c)=>s+weight(c),0)<3&&[...out[n-1]].length>8){const previous=[...out[n-1]];let move=previous.splice(-3).join('');while(previous.length&&/^[，。；：！？、）】》,.!?;:]/u.test(move))move=previous.pop()+move;out[n-1]=previous.join('');out[n]=move+out[n];}}return out.join('\n');}
async function before(){for(const l of plan.lessons){const p=await PresentationFile.importPptx(await FileBlob.load(path.join(W,'baseline',l.directory,'lesson.pptx'))),page=l.pages.find(x=>x.donorKind);const n=page.oldPage??3,s=p.slides.items[n-1],out=path.join(W,'before',l.directory);await fs.mkdir(out,{recursive:true});
 await fs.writeFile(path.join(out,'history.png'),Buffer.from(await(await p.export({slide:s,format:'png',scale:1})).arrayBuffer()));
 await fs.writeFile(path.join(out,'history.layout.json'),await(await s.export({format:'layout'})).text());
 const inspect=await p.inspect({select:`$.slides[${n-1}]`,include:['id','index','layout','elements.id','elements.kind','elements.text','elements.position','notes.text']});await fs.writeFile(path.join(out,'inspect.ndjson'),inspect.ndjson+'\n');
 console.log(JSON.stringify({phase:'before',course:l.course,lesson:l.lessonNo,page:n}));}}
async function make(l,page){const p=Presentation.create({slideSize:{width:1280,height:720}}),s=p.slides.add();s.background.fill=C.bg;let seq=0,svg='';
 const rect=(x,y,w,h,color)=>{s.shapes.add({geometry:'rect',name:'history-rule-'+(++seq),position:{left:x,top:y,width:w,height:h},fill:color,line:{width:0,fill:'none'}});svg+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;};
 const text=(x,y,w,h,value,size=24,color=C.white,bold=false,align='left')=>{const sh=s.shapes.add({geometry:'textbox',name:'history-text-'+(++seq),position:{left:x,top:y,width:w,height:h},fill:'none',line:{width:0,fill:'none'}});sh.text=value;sh.text.style={fontFamily:'Microsoft YaHei',typeface:'Microsoft YaHei',fontSize:size,color,bold,alignment:align,verticalAlignment:'top',wrap:'none',autoFit:'none',insets:0,lineSpacing:1.28};
 const xx=align==='center'?x+w/2:align==='right'?x+w:x;svg+=String(value).split('\n').map((line,i)=>`<text x="${xx}" y="${y+size*.98+i*size*1.28}" font-family="Microsoft YaHei" font-size="${size}" font-weight="${bold?700:400}" fill="${color}" text-anchor="${align==='center'?'middle':align==='right'?'end':'start'}">${esc(line)}</text>`).join('');};
 const img=async(file,x,y,w,h,alt)=>{const bytes=await fs.readFile(file),type=path.extname(file).toLowerCase()==='.png'?'image/png':'image/jpeg';s.images.add({blob:bytes,contentType:type,name:'history-image-'+(++seq),alt,fit:'contain',position:{left:x,top:y,width:w,height:h}});svg+=`<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" href="data:${type};base64,${bytes.toString('base64')}"/>`;};
 const bullet=(value,x,y,w,size)=>{const lines=wrap(value,(w-35)/size),h=lines.split('\n').length*size*1.28+8,sh=s.shapes.add({geometry:'textbox',name:'history-bullet-'+(++seq),position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});sh.text=makeNativeBulletParagraphs([lines],{marginLeftPoints:18,hangingPoints:9,spaceAfterPoints:0});sh.text.style={fontFamily:'Microsoft YaHei',typeface:'Microsoft YaHei',fontSize:size,color:C.white,autoFit:'none',wrap:'none',verticalAlignment:'top',insets:0,lineSpacing:1.28};svg+=`<circle cx="${x+8}" cy="${y+size*.63}" r="3.7" fill="${C.cyan}"/>`;svg+=lines.split('\n').map((line,i)=>`<text x="${x+26}" y="${y+size*.98+i*size*1.28}" font-family="Microsoft YaHei" font-size="${size}" fill="${C.white}">${esc(line)}</text>`).join('');return y+h+18;};
 rect(0,0,870,6,C.cyan);rect(870,0,410,6,C.gold);text(74,48,1132,65,page.title,38,C.title,true);rect(74,119,1132,1,C.rule);
 const persons=page.personIds.map(id=>people.find(q=>q.id===id)),pair=persons.length===2;
 const assets=[];
 if(page.scenePath){
  if(!pair){const a=persons[0];await img(path.join(W,a.imagePath),82,171,245,325,a.imageNature);text(74,516,260,34,a.displayName,25,C.title,true,'center');text(74,553,260,30,a.displayDates,20,C.muted,false,'center');text(70,590,270,62,wrap(a.displayImageNature,14),18,C.muted,false,'center');}
  else{for(let i=0;i<2;i++){const a=persons[i],x=74+i*300;await img(path.join(W,a.imagePath),x,166,250,292,a.imageNature);text(x,477,250,35,a.displayName,25,C.title,true,'center');text(x,514,250,30,a.displayDates,19,C.muted,false,'center');text(x,550,250,65,wrap(a.displayImageNature,13),17,C.muted,false,'center');}}
  const sceneX=pair?690:365,sceneY=pair?410:190,sceneW=pair?500:385,sceneH=pair?155:257;
  await img(path.join(W,'baseline',l.directory,page.scenePath),sceneX,sceneY,sceneW,sceneH,page.sceneAlt);
  text(sceneX,sceneY+sceneH+9,sceneW,50,wrap(page.sceneCaption,sceneW/17),17,C.muted);
  let y=171;const x=pair?690:786,w=pair?515:420;for(const b of page.bullets)y=bullet(b,x,y,w,pair?23:23);
  const bx=pair?74:365,by=pair?629:532,bw=pair?1132:840,bs=pair?21:23;
  text(bx,by,bw,pair?38:112,wrap(page.bridge,bw/bs),bs,C.gold);
 }else{
  for(let i=0;i<2;i++){const a=persons[i],x=74+i*285;await img(path.join(W,a.imagePath),x,167,235,310,a.imageNature);text(x,493,235,36,a.displayName,25,C.title,true,'center');text(x,532,235,30,a.displayDates,19,C.muted,false,'center');text(x,566,235,52,wrap(a.displayImageNature,13),17,C.muted,false,'center');}
  let y=177;for(const b of page.bullets)y=bullet(b,670,y,535,24);text(670,487,535,160,page.visualBridge??wrap(page.bridge,535/23),23,C.gold);
 }
 for(const a of persons)assets.push({source:path.join(W,a.imagePath),destination:a.portraitAsset,sha256:a.imageSha256});
 rect(74,674,1132,1,'#314453');text(74,686,300,24,l.course,14,'#9eafbd');text(410,686,738,24,`第${String(l.lessonNo).padStart(2,'0')}课 · ${l.title}`,14,'#9eafbd',false,'right');text(1158,686,48,24,`${page.page}/${l.pages.length}`,14,C.gold,true,'right');
 s.speakerNotes.textFrame.setText(page.noteText);s.speakerNotes.setVisible(true);
 const stem=path.join(W,'donors',`${l.course}_${l.lessonNo}_${page.uid}`);await fs.mkdir(path.dirname(stem),{recursive:true});
 await(await PresentationFile.exportPptx(p)).save(stem+'.pptx');await fs.writeFile(stem+'.png',Buffer.from(await(await p.export({slide:s,format:'png',scale:2})).arrayBuffer()));await fs.writeFile(stem+'.layout.json',await(await s.export({format:'layout'})).text());
 const full=`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${C.bg}"/>${svg}</svg>`;await fs.writeFile(stem+'.svg',full);
 return {course:l.course,lessonNo:l.lessonNo,uid:page.uid,historyId:page.historyId,pptx:stem+'.pptx',png:stem+'.png',pdf:stem+'.pdf',svg:stem+'.svg',pptxSha256:sha(await fs.readFile(stem+'.pptx')),pngSha256:sha(await fs.readFile(stem+'.png')),assets};
}
if(process.argv.includes('--before'))await before();else{
 const only=process.argv.includes('--sample')?new Set(['huygens','field','quantum_light','coulomb']):null,records=[];
 for(const l of plan.lessons){const page=l.pages.find(x=>x.donorKind);if(only&&(!only.has(page.historyId)||records.some(x=>x.historyId===page.historyId)))continue;records.push(await make(l,page));console.log(JSON.stringify({phase:'donor',course:l.course,lesson:l.lessonNo,topic:page.historyId}));}
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
 try{const page=await browser.newPage({viewport:{width:1280,height:720}});for(const r of records){const svg=await fs.readFile(r.svg,'utf8');await page.setContent(`<html><head><meta charset="utf-8"><style>@page{size:1280px 720px;margin:0}html,body{margin:0;width:1280px;height:720px;background:${C.bg}}svg{display:block}</style></head><body>${svg}</body></html>`);await page.evaluate(()=>document.fonts.ready);await page.pdf({path:r.pdf,width:'1280px',height:'720px',printBackground:true,margin:{top:0,right:0,bottom:0,left:0}});r.pdfSha256=sha(await fs.readFile(r.pdf));}}finally{await browser.close();}
 await fs.writeFile(path.join(W,only?'donor_receipt.sample.json':'donor_receipt.json'),JSON.stringify({status:only?'sample':'prepared',planSha256:sha(await fs.readFile(path.join(W,'authored_plan.json'))),records},null,2));
}
