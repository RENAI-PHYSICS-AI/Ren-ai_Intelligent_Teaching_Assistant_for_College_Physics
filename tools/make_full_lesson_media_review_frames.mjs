// Private diagnostic extraction only: these frames are NOT a visual approval.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
const work=path.resolve(process.argv[2]||'');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const reportBytes=await fs.readFile(path.join(work,'full_video_report.json'));
const report=JSON.parse(reportBytes);
if(report.passed!==true||Object.keys(report.checks||{}).length!==11||Object.values(report.checks).some(v=>v!==true))throw Error('All eleven automated checks must pass');
const video=path.join(work,'lesson-full.mp4');
if(sha(await fs.readFile(video))!==report.outputSha256)throw Error('Video hash changed');
const out=path.join(work,'review_sheets_full');await fs.mkdir(out,{recursive:true});
const decoder=path.resolve('tmp/physics_full_video_encoder_20261023/bin/ffmpeg-9.0.2-essentials_build/bin/ffmpeg.exe');
const samples=[];
for(const media of report.mediaVerification||[]){
 if(media.actualFramesNotPosterOnly!==true||media.sampleTimes.length<2)throw Error('Media verification incomplete');
 for(const [i,time]of media.sampleTimes.entries()){
  const result=spawnSync(decoder,['-hide_banner','-loglevel','error','-nostdin','-ss',String(time),'-i',video,'-frames:v','1','-f','image2pipe','-vcodec','png','pipe:1'],{encoding:null,maxBuffer:16e6,windowsHide:true});
  if(result.status!==0||result.error)throw Error('Actual video decode failed: '+String(result.stderr));
  const file=path.join(out,`media-page-${String(media.page).padStart(3,'0')}-phase${i+1}.png`);
  try{await fs.writeFile(file,result.stdout,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||sha(await fs.readFile(file))!==sha(result.stdout))throw e;}
  samples.push({page:media.page,time,file,sha256:sha(result.stdout)});
 }
}
const manifest={purpose:'Actual decoded media phase frames for manual viewing; NOT an approval',videoSha256:report.outputSha256,automatedReportSha256:sha(reportBytes),samples};
const bytes=Buffer.from(JSON.stringify(manifest,null,2)+'\n'),file=path.join(out,'media_frames_index.json');
try{await fs.writeFile(file,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||sha(await fs.readFile(file))!==sha(bytes))throw e;}
console.log(JSON.stringify({file,sha256:sha(bytes),samples}));
