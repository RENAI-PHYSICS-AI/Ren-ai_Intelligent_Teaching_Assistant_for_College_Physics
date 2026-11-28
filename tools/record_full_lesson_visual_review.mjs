// Run ONLY after the named reviewer has actually inspected the decoded images.
// This utility binds that explicit review decision to the exact image/video bytes.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const args=process.argv.slice(2),work=path.resolve(args[0]);
const opt=name=>args.find(s=>s.startsWith(`--${name}=`))?.slice(name.length+3);
const reviewer=opt('reviewer'),note=opt('note'),pageList=opt('pages');
if(!reviewer||!note||!pageList)throw Error('Explicit --reviewer, --note and --pages of ACTUALLY inspected images required');
const pages=pageList.split(',').map(Number);
if(pages.some(n=>!Number.isInteger(n)||n<1))throw Error('Invalid reviewed page list');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const reportFile=path.join(work,'full_video_report.json'),reportBytes=await fs.readFile(reportFile),report=JSON.parse(reportBytes);
if(!report.passed)throw Error('Automated check has not passed');
const videoHash=hash(await fs.readFile(path.join(work,'lesson-full.mp4')));
if(videoHash!==report.outputSha256)throw Error('Video changed since automated verification');
const samples=[];
for(const page of pages){
 const frame=report.decodeVerification.find(s=>s.page===page);if(!frame)throw Error('No actual decoded frame for this page');
 const bytes=await fs.readFile(frame.file);samples.push({page,path:path.relative(work,frame.file),sha256:hash(bytes)});
}
if(JSON.stringify([...new Set(pages)].sort((a,b)=>a-b))!==JSON.stringify(report.scopePages))throw Error('Full visual review must cover every page');
const visual={passed:true,reviewer,reviewedAt:new Date().toISOString(),note,videoSha256:videoHash,automatedReportSha256:hash(reportBytes),samples,
 method:'Actual decoded-page contact-sheet inspection plus selected full-size frames; source-page/footer and caption positions independently pixel-compared by encoder',
 pronunciationVerified:false,captionSemanticAlignmentVerified:false};
await fs.writeFile(path.join(work,'visual_review_full.json'),JSON.stringify(visual,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({passed:true,reviewedPages:pages,videoSha256:videoHash}));
