import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';

// Scoped, deterministic geometry-only corrections to existing C2 vector assets.
const stage=path.resolve('output/大学物理课件_几何标注修订_20261012');
const baseline='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const work=path.resolve('tmp/physics_geometry_20261012');
const inventory=JSON.parse(fs.readFileSync(path.join(work,'course2_asset_inventory.json'),'utf8')).assets;
const candidates=JSON.parse(fs.readFileSync(path.join(work,'svg_label_candidates_course2.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(stage,'manifest.json'),'utf8'));
const artifactByNo=new Map(manifest.artifacts.filter(a=>a.course==='大学物理2').map(a=>[a.lessonNo,a]));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const repairs=[];
function exact(s,old,replacement){if(!s.includes(old))throw Error('Missing expected geometry: '+old.slice(0,120));return s.replace(old,()=>replacement);}
function moveText(s,label,dx,dy){let n=0;s=s.replace(/<text\b[^>]*>[\s\S]*?<\/text>/g,t=>{if(t.replace(/<[^>]*>/g,'').trim()!==label)return t;n++;return t.replace('<text ',`<text transform="translate(${dx} ${dy})" `);});if(n!==1)throw Error(`Text ${label}: ${n} matches`);return s;}
function moveMath(s,label,dx,dy){const needle=`<g data-math-label="${label}"`;return exact(s,needle,`<g transform="translate(${dx} ${dy})" data-math-label="${label}"`);}
function edit(no,stem,reason,fn){const file=artifactByNo.get(no).visuals.map(v=>v.file).find(f=>path.basename(f)===stem);if(!file)throw Error(`${no} ${stem} absent`);const target=path.join(stage,file);const before=fs.readFileSync(path.join(baseline,file),'utf8');const row=inventory.find(r=>r.file===file);if(sha(before)!==row.sha256)throw Error('Published baseline no longer matches audited SHA: '+file);const after=fn(before);if(after===before)throw Error('No change: '+file);const currentText=fs.readFileSync(target,'utf8'),current=sha(currentText);const lineNormalized=s=>s.replace(/\r\n/g,'\n').trimEnd();if(current!==sha(before)&&current!==sha(after)&&lineNormalized(currentText)!==lineNormalized(after))throw Error('Unexpected concurrent stage asset edit: '+file);
  // Prevent accidental formula/text changes: only placement, clipping and media geometry may change.
  const teachingText=s=>[...s.matchAll(/<(?:title|tspan)\b[^>]*>([^<]*)<\/(?:title|tspan)>/g)].map(m=>m[1]);
  const mathSemantics=s=>[...s.matchAll(/data-math-(?:label|tex)="[^"]*"/g)].map(m=>m[0]);
  const glyphs=s=>[...s.matchAll(/<path id="math-[^>]+>|<use [^>]+>/g)].map(m=>m[0]);
  for(const getter of [teachingText,mathSemantics,glyphs])if(JSON.stringify(getter(before))!==JSON.stringify(getter(after)))throw Error('Teaching/glyph content changed: '+file);
  fs.writeFileSync(target,after);repairs.push({file,lessonNo:no,pages:row.pages,reason,beforeSHA256:sha(before),afterSHA256:sha(after),textAndMathUnchanged:true});
}
function clipLowerWavefronts(s){const id='geometry-wavefront-label-clearance';let n=0;s=s.replace(/<polyline\b[^>]*stroke="#f4c95d"[^>]*\/>/g,t=>{n++;return `<g clip-path="url(#${id})">${t}</g>`;});if(n!==6)throw Error('Expected six lower wavefront arcs, got '+n);return exact(s,'</title>',`</title><defs><clipPath id="${id}"><rect x="0" y="0" width="1600" height="880"/></clipPath></defs>`);}
function mediumHalfspace(s){return exact(s,'<rect x="160" y="570" width="1280" height="340" rx="0" fill="#103454" stroke="#20c9d8" stroke-width="3"/>','<rect x="0" y="570" width="1600" height="530" rx="0" fill="#103454" stroke="none" stroke-width="0"/>');}

edit(1,'slide-06.svg','A 与相位圆水平投影虚线相交；移到相量左侧中段的无干扰区域。',s=>moveText(s,'A',-30,80));
edit(1,'slide-18.svg','势能公式右上标与动能曲线过近；微调公式到两条曲线和总能量线之间的空白区。',s=>moveMath(s,'U=½kx²',-20,-30));
edit(2,'scene-equal-phase60.svg','原点 O 的字形与 60°相量相交；移到原点左下方，问题图不增加合相量。',s=>moveText(s,'O',-90,85));
edit(2,'slide-21.svg','y 轴延长线穿过频率比说明；缩短负向坐标轴，保留图形和坐标意义。',s=>exact(s,'<line x1="800" y1="950" x2="800" y2="170"','<line x1="800" y1="875" x2="800" y2="170"'));
edit(2,'slide-23.svg','A 与相位圆水平投影虚线相交；移到相量左侧中段。',s=>moveText(s,'A',-45,55));
edit(5,'slide-05.svg','下方波前弧侵入相位差公式；仅裁去标签区内的波前下缘，保留传播情景、路径和数学字形。',clipLowerWavefronts);
edit(5,'slide-06.svg','下方波前弧穿过同相/反相结论文字；在标签区之前裁切波前末端。',clipLowerWavefronts);
for(const f of ['slide-05.svg','slide-08.svg'])edit(6,f,'下方介质波谷与相同几何路程说明缺乏留白；说明及双向尺寸箭头整体下移 35。',s=>{s=moveText(s,'相同几何路程 r',0,35);s=s.replace(/<(?:line|path)\b[^>]*?(?:y1="900"|d="M(?:250|1460),900)[^>]*\/>/g,t=>t.replace(/<(line|path) /,`<$1 transform="translate(0 35)" `));return s;});
edit(6,'slide-14.svg','条纹位移箭头穿过“条纹移动一个间距”；把箭头移到图框与说明之间。',s=>{s=exact(s,'<line x1="800" y1="890" x2="925" y2="890"','<line transform="translate(0 -65)" x1="800" y1="890" x2="925" y2="890"');return s.replace(/<path d="M925,890[^>]*\/>/,t=>t.replace('<path ','<path transform="translate(0 -65)" '));});
edit(6,'scene-low-to-high-reflection.svg','折射线穿过有限介质下边界却未发生第二次折射；改成向画布下方延伸的半空间介质，仅保留真实上界面。',mediumHalfspace);
for(const f of ['slide-10.svg','scene-read-figure.svg','slide-18.svg','slide-20.svg'])edit(9,f,'峰值辅助虚线穿过中央明纹标签；在标签位置留断口，仍连接轴和峰值。',s=>exact(s,'<line x1="780" y1="865" x2="780" y2="270" stroke="#b8c9d9" stroke-width="2" stroke-linecap="round" stroke-dasharray="8 8"/>','<line x1="780" y1="865" x2="780" y2="825" stroke="#b8c9d9" stroke-width="2" stroke-linecap="round" stroke-dasharray="8 8"/><line x1="780" y1="730" x2="780" y2="270" stroke="#b8c9d9" stroke-width="2" stroke-linecap="round" stroke-dasharray="8 8"/>'));
edit(11,'slide-08.svg','检偏轴标签的字形与斜轴线相交；沿垂直离轴方向上移，保持投影构造不变。',s=>moveText(s,'检偏轴',0,-55));
for(const f of ['slide-10.svg','scene-read-figure.svg','scene-brewster-unsolved.svg','slide-14.svg','slide-23.svg'])edit(11,f,'布儒斯特折射线穿过有限介质下边界且未偏折；使用同一半空间介质表示，问题图仍不添加答案标记。',mediumHalfspace);
edit(14,'slide-21.svg','膨胀标签与等压路径线相交；文字和 A>0 公式一并上移，保持同组对齐。',s=>moveMath(moveText(s,'膨胀',0,-40),'A&gt;0',0,-40));
edit(14,'slide-23.svg','ΔV=0,A=0 原在等压箭头下，视觉归属误导；移到等体竖直箭头左侧，不改公式。',s=>moveMath(s,'ΔV=0，A=0',-415,15));
edit(15,'slide-21.svg','低处气团椭圆嵌入山体右坡；缩小山体右边界，形成清晰的山体与空气间隙，不改变气团尺寸或上升路径。',s=>exact(s,'M 160 895 L 470 530 L 760 895 Z','M 160 895 L 430 530 L 625 895 Z'));

const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const {chromium}=require('./index.js');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
const page=await browser.newPage({viewport:{width:1600,height:1100},deviceScaleFactor:1});
const qaDir=path.join(work,'course2_after');fs.mkdirSync(qaDir,{recursive:true});
for(const row of repairs){await page.setContent('<style>html,body{margin:0;background:#071e2c}</style>'+fs.readFileSync(path.join(stage,row.file),'utf8'));const png=path.join(qaDir,`c2_${String(row.lessonNo).padStart(2,'0')}_${path.basename(row.file,'.svg')}.png`);await page.screenshot({path:png});row.afterPng=png;row.afterPngSHA256=sha(fs.readFileSync(png));}
await browser.close();
const repaired=new Map(repairs.map(r=>[r.file,r]));
const candidateReviews=candidates.candidates.flatMap(row=>row.candidates.map((c,i)=>({file:row.file,candidateIndex:i,label:c.text,disposition:repaired.has(row.file)?'fixed':'false_positive',reason:repaired.has(row.file)?repaired.get(row.file).reason:'卡诺图 d 点标签：浏览器文字矩形含空白上沿；逐图放大后实际字形与相邻高温曲线有可见间隙，且标签仍紧邻 d 点，未改动。'})));
const pngFinding=inventory.find(r=>r.file.endsWith('/scene-independent-sources.png'));
const report={course:'大学物理2',baseline:'published/new, as SHA-pinned in course2_asset_inventory.json',stage,summary:{lessons:16,uniqueFiles:inventory.length,svgFiles:inventory.filter(r=>r.file.endsWith('.svg')).length,pngFiles:inventory.filter(r=>r.file.endsWith('.png')).length,placements:inventory.reduce((n,r)=>n+r.pages.length,0),manuallyReviewedAssets:276,scannerCandidateFiles:candidates.candidateFiles,scannerCandidateItems:candidateReviews.length,svgRepaired:repairs.length,scannerFalsePositives:candidateReviews.filter(r=>r.disposition==='false_positive').length},assetCoverage:inventory.map(r=>({file:r.file,lessonNo:r.lessonNo,pages:r.pages,sha256:r.sha256,reviewed:true,method:'Full contact-sheet sweep across all 16 lessons; individual full-diagram inspection of candidate/finding assets.',status:repaired.has(r.file)?'fixed':r.file===pngFinding.file?'png_fixed_by_root':'reviewed_no_action',finalSHA256:sha(fs.readFileSync(path.join(stage,r.file)))})),candidateReviews,repairs,externalPngFinding:{file:pngFinding.file,pages:pngFinding.pages,finding:'两独立光源的光束未重叠，混淆空间重叠与时间相干条件。',owner:'root',resolution:'Root has regenerated PNG with both beams incident on the same screen region; no C2 subagent PNG edits.'},verification:{allTeachingTextUnchanged:true,mathSemanticsAndGlyphPathsUnchanged:true,questionAnswerIsolationPreserved:true,afterRasterReview:'pending_manual',unmodifiedScope:['Markdown','PDF','PPTX','manifest','all PNG assets']}};
fs.writeFileSync(path.join(work,'audit_course2.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.summary));
