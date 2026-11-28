// Repair a validator-only first-page pre-roll accounting defect. No media edit.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const work=path.resolve(process.argv[2]||'tmp/physics_teacher_voice_20261023/module01');
const file=path.join(work,'video_report.json');
const oldBytes=await fs.readFile(file),r=JSON.parse(oldBytes);
const timeline=JSON.parse(await fs.readFile(path.join(work,'timeline.json'),'utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
if(hash(await fs.readFile(r.output))!==r.outputSha256)throw Error('Output video changed');
if(r.passed||Object.entries(r.checks).filter(([,v])=>!v).some(([k])=>k!=='pageTransitionTiming'))throw Error('This recovery only handles initial pre-roll accounting');
const raw=r.encoding.pageAndCaptionPresentation,lead=r.encoding.audioSchedulingLeadSeconds;
const first=raw.find(x=>x.page===timeline.segments[0].page&&x.segmentId===timeline.segments[0].id);
if(!first||first.activeTime>0||first.activeTime < -lead-.025)throw Error('First page not evidenced during the expected pre-roll');
const oldTransitions=r.pageTransitions;
r.pageTransitions=timeline.segments.filter((s,i,all)=>i===0||s.page!==all[i-1].page).map(s=>{
 const actual=raw.find(x=>x.page===s.page&&x.segmentId===s.id&&x.activeTime>=s.start-(s.start===0?lead+.025:.05));
 const effective=actual?(s.start===0&&actual.activeTime<0?0:actual.activeTime):null;
 return {page:s.page,segmentId:s.id,planned:s.start,actual:effective,recordedActiveTime:actual?.activeTime??null,differenceSeconds:effective===null?null:effective-s.start};
});
r.checks.pageTransitionTiming=r.pageTransitions.every(x=>x.actual!==null&&Math.abs(x.differenceSeconds)<.15);
r.passed=Object.values(r.checks).every(Boolean);
r.status=r.passed?'automated_checks_passed_pending_visual_and_listening_review':'automated_check_failed';
r.validatorCorrection={at:new Date().toISOString(),reason:'First page is preloaded during the intentional 60ms audio pre-roll; its first subsequent subtitle change is not a page transition.',originalTransitions:oldTransitions,originalReportSha256:hash(oldBytes),videoModified:false};
await fs.writeFile(path.join(work,'video_report.initial_check.json'),oldBytes,{flag:'wx'});
await fs.writeFile(file,JSON.stringify(r,null,2)+'\n');
console.log(JSON.stringify({passed:r.passed,pageTransitions:r.pageTransitions,mediaUnchanged:true}));
