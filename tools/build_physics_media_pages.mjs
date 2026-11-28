// Author only the new observation pages. Original deck parts are merged without
// re-export, so the already-reviewed native formulae and diagrams stay intact.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Presentation, PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';

const root=process.cwd(),work=path.resolve('tmp/physics_complete_20261018');
const argv=process.argv.slice(2), only=argv.includes('--only')?argv[argv.indexOf('--only')+1]:null;
const keysFile=argv.includes('--keys-file')?argv[argv.indexOf('--keys-file')+1]:null;
const selectedKeys=keysFile?new Set(JSON.parse(await fs.readFile(keysFile,'utf8')).lessons.map(x=>`${x.course}:${x.lessonNo}`)):null;
const data=JSON.parse(await fs.readFile(path.join(work,'completion_inputs.json'),'utf8'));
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const results=[];

function wrap(text,width,size){
  const lines=[];let line='',length=0;
  const closing=/^[，。、；：！？）》】〕〉」』”’%％]/u;
  const opening=/[（《【〔〈「『“‘]$/u;
  const advanceOf=char=>/[\u3400-\u9fff\u3000-\u303f\uff01-\uff60]/u.test(char)?size:size*.59;
  for(const char of text){
    const advance=advanceOf(char);
    if(char==='\n'||length+advance>width){
      let carry='';
      if(line&&(closing.test(char)||opening.test(line))){carry=[...line].at(-1);line=[...line].slice(0,-1).join('');}
      if(line)lines.push(line.trimEnd());line=carry;length=carry?advanceOf(carry):0;
      if(char==='\n')continue;
    }
    line+=char;length+=advance;
  }
  if(line)lines.push(line);
  return lines.join('\n');
}
function text(slide,name,value,left,top,width,height,size,color='#f7fbff',bold=false,align='left'){
  const s=slide.shapes.add({geometry:'textbox',name,position:{left,top,width,height},fill:'none',line:{fill:'none',width:0}});
  s.text=value;s.text.style={fontFamily:'Microsoft YaHei',typeface:'Microsoft YaHei',fontSize:size,color,bold,alignment:align,verticalAlignment:'top',autoFit:'none',wrap:'none',insets:0,lineSpacing:1.35};
  return s;
}
for(const lesson of data.lessons){
  const key=`${lesson.course}:${lesson.lessonNo}`;if((only&&only!==key)||(selectedKeys&&!selectedKeys.has(key)))continue;
  const folder=lesson.stageDirectory,c=lesson.media,poster=path.join(folder,'assets/media-observation.png');
  await fs.access(poster);
  const p=Presentation.create({slideSize:{width:1280,height:720}}),s=p.slides.add();
  s.background.fill='#07172a';
  s.shapes.add({geometry:'rect',name:'theme-cyan-top',position:{left:0,top:0,width:870,height:6},fill:'#20c9d8',line:{fill:'none',width:0}});
  s.shapes.add({geometry:'rect',name:'theme-gold-top',position:{left:870,top:0,width:410,height:6},fill:'#f4c95d',line:{fill:'none',width:0}});
  text(s,'media-heading',c.title,74,52,1132,61,38,'#c0e8d0',true);
  s.shapes.add({geometry:'rect',name:'heading-rule',position:{left:74,top:119,width:1132,height:1},fill:'#20515b',line:{fill:'none',width:0}});
  s.images.add({blob:await fs.readFile(poster),contentType:'image/png',alt:'course-media-poster',name:'course-media-poster',fit:'contain',position:{left:74,top:156,width:750,height:421.875}});
  text(s,'observation-mode',`${c.media_kind==='物理模型动画'?'公式驱动模型':'分步读图'} · ${c.duration_seconds||(c.media_kind==='物理模型动画'?6:12)}秒`,858,148,340,35,20,'#70e4eb',true);
  let y=203;
  for(let index=0;index<c.observation_tasks.length;index++){
    const task=wrap(c.observation_tasks[index],324,24);
    text(s,`task-${index+1}`,task,868,y,338,152,24);
    text(s,`task-bullet-${index+1}`,'•',842,y,22,40,24,'#20c9d8');
    y+=170;
  }
  text(s,'one-minute-activity','先预测 → 观察 → 交流\n用1分钟说清图景与模型条件',858,555,340,68,18,'#b8c9d9');
  text(s,'playback-instruction','单击画面播放内嵌视频。PDF需使用支持富媒体的阅读器。',74,593,750,28,17,'#b8c9d9');
  const boundary=c.screen_boundary||(c.media_kind==='物理模型动画'?'理想模型，非实验实拍；屏幕位移未作米制标定。':'静态示意图的分步观察，非实验实拍；镜头变化不代表物体运动。');
  text(s,'media-boundary',boundary,74,626,1132,28,17,'#b8c9d9');
  s.shapes.add({geometry:'rect',name:'footer-rule',position:{left:74,top:674,width:1132,height:1},fill:'#314453',line:{fill:'none',width:0}});
  text(s,'course-footer',lesson.course,74,685,320,25,14,'#9eafbd');
  text(s,'lesson-footer',`第${String(lesson.lessonNo).padStart(2,'0')}课 · ${lesson.title}`,500,685,650,25,14,'#9eafbd',false,'right');
  text(s,'page-counter',`${lesson.mediaPage}/${lesson.newSlideCount}`,1168,685,38,25,14,'#f4c95d',true,'right');
  const note=lesson.pages[lesson.mediaPage-1].noteText;
  s.speakerNotes.textFrame.setText(note);s.speakerNotes.setVisible(true);
  await (await PresentationFile.exportPptx(p)).save(path.join(folder,'media-page.pptx'));
  // Artifact Tool exposes the image alt through public API; normalize its
  // exported cNvPr name in the merger, using the unique alt as the stable key.
  // Native PDF export was attempted on the first page and failed in the
  // supplied runtime (#standard-fonts/Helvetica is absent). Keep the native
  // editable PPT and use its high-resolution verified preview for this one
  // inserted PDF page, without modifying the bundled runtime.
  const png=await p.export({slide:s,format:'png',scale:2});
  await fs.writeFile(path.join(folder,'media-page.png'),new Uint8Array(await png.arrayBuffer()));
  const layout=await s.export({format:'layout'});
  await fs.writeFile(path.join(folder,'media-page.layout.json'),await layout.text());
  results.push({course:lesson.course,lessonNo:lesson.lessonNo,mediaPage:lesson.mediaPage});
  console.log(JSON.stringify(results.at(-1)));
}
if(only||selectedKeys){
  const prior=JSON.parse(await fs.readFile(path.join(work,'media_page_receipt.json'),'utf8')).pages;
  const current=new Set(results.map(x=>`${x.course}:${x.lessonNo}`));
  await fs.writeFile(path.join(work,'media_page_receipt_partial.json'),JSON.stringify({pages:results},null,2));
  await fs.writeFile(path.join(work,'media_page_receipt.json'),JSON.stringify({pages:[...prior.filter(x=>!current.has(`${x.course}:${x.lessonNo}`)),...results]},null,2));
}else await fs.writeFile(path.join(work,'media_page_receipt.json'),JSON.stringify({pages:results},null,2));
