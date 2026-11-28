// V3 only admits pinned same-lesson canonical media reads and the one actually
// observed interactive Edge process tree. V1/V2 are retained unchanged.
// Pure interpretation of an actual full CIM snapshot. No process/API/IO action.
// Only unchanged fixed-Q34 processes may coexist with the three disjoint PDFs.
import path from 'node:path';
import {same} from './full_physics_production_plan.mjs';
export const LIVE_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const LIVE_PLAN='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
export const Q34=Object.freeze([...Array.from({length:14},(_,i)=>`dawua-${String(i+7).padStart(2,'0')}`),...Array.from({length:20},(_,i)=>`dawub-${String(i+1).padStart(2,'0')}`)]);
export const PYTHON='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
export const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export const OBSERVED_INTERACTIVE_EDGE_ROOT=19656;
export const INTERACTIVE_EDGE_RAW_SHA='1632c6954cf97542e90152b68b4f14293a421d6bde309bffa40915d566fd0d3c';
export const OBSERVED_INTERACTIVE_EDGE=Object.freeze([
  {
    "ProcessId": 19656,
    "ParentProcessId": 18312,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --restart --restore-last-session --flag-switches-begin --flag-switches-end"
  },
  {
    "ProcessId": 17620,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=crashpad-handler \"--user-data-dir=C:\\Users\\junmo\\AppData\\Local\\Microsoft\\Edge\\User Data\" /prefetch:4 --monitor-self-annotation=ptype=crashpad-handler \"--database=C:\\Users\\junmo\\AppData\\Local\\Microsoft\\Edge\\User Data\\Crashpad\" --annotation=IsOfficialBuild=1 --annotation=channel= --annotation=chromium-version=155.0.8059.40 \"--annotation=exe=C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --annotation=plat=Win64 --annotation=prod=Edge --annotation=ver=155.0.4283.45 --initial-client-data=0x28c,0x290,0x294,0x288,0x29c,0x7ffd20c183e0,0x7ffd20c183f0,0x7ffd20c18400"
  },
  {
    "ProcessId": 20516,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=gpu-process --gpu-recent-crash-count=0 --gpu-preferences=WAAAAAAAAADgAAAEAAAAAAAAAAAAAGAAQAAAAAAAAAADAAAAAAAAADgAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAKAAAAAAAAAAoAAAAAAAAAAgAAAAAAAAAEAAAAAIAAAABAAAAAAAAAAgAAAAAAAAACAAAAAAAAAA= --startup-read-main-dll --metrics-shmem-handle=2064,i,13575720753606360120,1020138234389193284,262144 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190708988185955192 --mojo-platform-channel-handle=2228 /prefetch:2"
  },
  {
    "ProcessId": 17520,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=utility --utility-sub-type=network.mojom.NetworkService --lang=zh-CN --service-sandbox-type=none --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --startup-read-main-dll --metrics-shmem-handle=2436,i,15937713173036158360,17287593156158901830,524288 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190708989122997041 --mojo-platform-channel-handle=2412 /prefetch:11"
  },
  {
    "ProcessId": 17936,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=utility --utility-sub-type=storage.mojom.StorageService --lang=zh-CN --service-sandbox-type=service --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --startup-read-main-dll --metrics-shmem-handle=2784,i,6685822739047910323,13443901856937098668,524288 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190708990060038890 --mojo-platform-channel-handle=2552 /prefetch:13"
  },
  {
    "ProcessId": 18844,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=renderer --pdf-upsell-enabled --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --video-capture-use-gpu-memory-buffer --lang=zh-CN --js-flags --device-scale-factor=1 --num-raster-threads=4 --enable-main-frame-before-activation --renderer-client-id=12 --skip-read-main-dll --launch-time-ticks=66036255 --metrics-shmem-handle=5996,i,15858264274700090285,11080401870996333076,1048576 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190708997556373682 --mojo-platform-channel-handle=6016 /prefetch:1"
  },
  {
    "ProcessId": 15804,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=utility --utility-sub-type=edge_search_indexer.mojom.SearchIndexerInterfaceBroker --lang=zh-CN --service-sandbox-type=search_indexer --message-loop-type-ui --video-capture-use-gpu-memory-buffer --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --skip-read-main-dll --metrics-shmem-handle=7060,i,10582797656311261872,10912543222316101224,524288 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190709009737917719 --mojo-platform-channel-handle=7116 /prefetch:14"
  },
  {
    "ProcessId": 4120,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=utility --utility-sub-type=video_capture.mojom.VideoCaptureService --lang=zh-CN --service-sandbox-type=none --video-capture-use-gpu-memory-buffer --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --skip-read-main-dll --metrics-shmem-handle=10316,i,13458792645535785937,10717003751778701432,524288 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190709021919461756 --mojo-platform-channel-handle=10332 /prefetch:14"
  },
  {
    "ProcessId": 23400,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=utility --utility-sub-type=audio.mojom.AudioService --lang=zh-CN --service-sandbox-type=audio --video-capture-use-gpu-memory-buffer --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --skip-read-main-dll --metrics-shmem-handle=10304,i,7024132723311804231,1543370440522967653,524288 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190709020982419907 --mojo-platform-channel-handle=10288 /prefetch:12"
  },
  {
    "ProcessId": 25056,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=renderer --pdf-upsell-enabled --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --video-capture-use-gpu-memory-buffer --lang=zh-CN --js-flags --device-scale-factor=1 --num-raster-threads=4 --enable-main-frame-before-activation --renderer-client-id=349 --skip-read-main-dll --launch-time-ticks=123848607530 --metrics-shmem-handle=6180,i,10745844820007145262,11506810818959599277,1048576 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190709313339476795 --mojo-platform-channel-handle=6696 /prefetch:1"
  },
  {
    "ProcessId": 24908,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=renderer --pdf-upsell-enabled --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --video-capture-use-gpu-memory-buffer --lang=zh-CN --js-flags --device-scale-factor=1 --num-raster-threads=4 --enable-main-frame-before-activation --renderer-client-id=350 --skip-read-main-dll --launch-time-ticks=123848612634 --metrics-shmem-handle=6412,i,483137341333764735,12050159860767492729,1048576 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190709314276518644 --mojo-platform-channel-handle=7920 /prefetch:1"
  },
  {
    "ProcessId": 23764,
    "ParentProcessId": 19656,
    "Name": "msedge.exe",
    "ExecutablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "CommandLine": "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\" --type=renderer --extension-process --renderer-sub-type=extension --pdf-upsell-enabled --unsafely-treat-insecure-origin-as-secure=http://192.168.222.147:1234 --video-capture-use-gpu-memory-buffer --lang=zh-CN --js-flags --device-scale-factor=1 --num-raster-threads=4 --enable-main-frame-before-activation --renderer-client-id=1092 --skip-read-main-dll --launch-time-ticks=693866632639 --metrics-shmem-handle=6368,i,6768123270132512858,12990747621237476908,1048576 --field-trial-handle=2236,i,17702612570000000447,17536638107373801439,262144 --variations-seed-version --pseudonymization-salt-handle=2260,i,15464792424871092511,12755866651680608572,4 --trace-process-track-uuid=3190710009561570602 --mojo-platform-channel-handle=10844 /prefetch:9"
  },
  {
    "ProcessId": 13680,
    "ParentProcessId": 19656,
    "Name": "cmd.exe",
    "ExecutablePath": "C:\\WINDOWS\\system32\\cmd.exe",
    "CommandLine": "C:\\WINDOWS\\system32\\cmd.exe /d /s /c \"\"C:\\Users\\junmo\\.codex\\plugins\\cache\\openai-bundled\\chrome\\latest\\extension-host\\windows\\x64\\extension-host.exe\" chrome-extension://odlomjlbamekndcpllcnffbgeohgkmjh/ --parent-window=0\" < \\\\.\\pipe\\chrome.nativeMessaging.in.1d1cf99951a05418 > \\\\.\\pipe\\chrome.nativeMessaging.out.1d1cf99951a05418"
  },
  {
    "ProcessId": 1800,
    "ParentProcessId": 13680,
    "Name": "conhost.exe",
    "ExecutablePath": "C:\\WINDOWS\\system32\\conhost.exe",
    "CommandLine": "\\??\\C:\\WINDOWS\\system32\\conhost.exe 0x4"
  },
  {
    "ProcessId": 4964,
    "ParentProcessId": 13680,
    "Name": "extension-host.exe",
    "ExecutablePath": "C:\\Users\\junmo\\.codex\\plugins\\cache\\openai-bundled\\chrome\\latest\\extension-host\\windows\\x64\\extension-host.exe",
    "CommandLine": "\"C:\\Users\\junmo\\.codex\\plugins\\cache\\openai-bundled\\chrome\\latest\\extension-host\\windows\\x64\\extension-host.exe\"  chrome-extension://odlomjlbamekndcpllcnffbgeohgkmjh/ --parent-window=0 "
  }
].map(r=>Object.freeze(r)));
export const BIN=path.resolve('tmp/physics_full_video_encoder_20261023/bin/ffmpeg-9.0.2-essentials_build/bin');
const need=(v,m)=>{if(!v)throw Error('Complete-diagrams live queue: '+m);};
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const finite=s=>typeof s==='string'&&s.trim()===s&&s!==''&&Number.isFinite(Number(s))&&Number(s)>=0;
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
export function tokens(line){need(typeof line==='string'&&line.trim()&&!/[\r\n\0\uFFFD]/u.test(line),'complete uncorrupted command required');const out=[];let i=0;while(i<line.length){while(/\s/u.test(line[i]||''))i++;if(i===line.length)break;if(line[i]==='"'){const end=line.indexOf('"',i+1);need(end>i+1&&(end===line.length-1||/\s/u.test(line[end+1])),'unsupported quote boundary');out.push(line.slice(i+1,end));i=end+1;}else{let end=i;while(end<line.length&&!/\s/u.test(line[end]))end++;const s=line.slice(i,end);need(!s.includes('"'),'embedded/escaped quote requires idle retry');out.push(s);i=end;}}return out;}
function fileAt(file,w,rel){return at(file,path.join(w.work,rel))||at(file,path.join(w.workReal,rel));}
export function validateLiveWorkIds(w){need(w&&typeof w.work==='string'&&path.isAbsolute(w.work)&&typeof w.workReal==='string'&&path.isAbsolute(w.workReal)&&Array.isArray(w.segmentIds)&&w.segmentIds.length>0&&w.segmentIds.every(id=>typeof id==='string'&&/^[A-Za-z0-9_-]+$/u.test(id))&&new Set(w.segmentIds).size===w.segmentIds.length,'unique nonempty safe live segment IDs/current work required');return true;}
function insideCurrentAudio(file,w){return typeof file==='string'&&path.isAbsolute(file)&&[w.work,w.workReal].some(root=>{const rel=path.relative(path.join(root,'audio'),file);return rel!==''&&!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep);});}
export function validateSameLessonMedia({lesson,sourceHashes,preparation,manifest,markdown,backupRow,actualFiles}){
 need(lesson&&Q34.includes(key(lesson))&&typeof markdown==='string'&&same(sourceHashes,lesson.sourceHashes)&&same(backupRow?.sourceHashes,lesson.sourceHashes)&&backupRow.courseId===lesson.courseId&&backupRow.lessonNo===lesson.lessonNo&&at(backupRow.source,lesson.sourceDirectory),'media current five-core/backup lesson identity differs');
 need(preparation?.schemaVersion===1&&preparation.course===lesson.course&&preparation.courseId===lesson.courseId&&preparation.lessonNo===lesson.lessonNo&&preparation.pageCount===lesson.scopePages.length&&preparation.preparedSlides===lesson.scopePages.length&&preparation.allSlidesRendered===true&&preparation.sourceFilesUntouched===true&&preparation.sourcePlanSha256===LIVE_PLAN&&preparation.publicWrites===0&&preparation.networkCalls===0,'current prepared input identity/whole scope differs');
 need(manifest?.coordinateSpace?.width===1280&&manifest.coordinateSpace.height===720&&Array.isArray(manifest.media),'exact current media coordinate scope required');
 const parts=markdown.split(/(?=<!--\s*slide:\s*\d+\s*;)/u),pages=[],links=[];for(const part of parts){const m=part.match(/<!--\s*slide:\s*(\d+)\s*;/u);if(!m)continue;const page=Number(m[1]);pages.push(page);for(const match of part.matchAll(/\]\(<?([^)>]+\.mp4)>?\)/gu)){const rel=match[1];need(rel.startsWith('assets/')&&!rel.split(/[\\/]/u).some(x=>!x||x==='.'||x==='..')&&!/[:?#\u0000-\u001f]/u.test(rel),'only exact safe current MD assets MP4 literal');links.push({page,relative:rel,file:path.join(lesson.sourceDirectory,...rel.split('/'))});}}
 need(same(pages,lesson.scopePages)&&links.length===manifest.media.length&&preparation.mediaCount===links.length&&new Set(manifest.media.map(m=>m.page)).size===manifest.media.length,'all current MD media must exactly match manifest');
 for(const [i,m]of manifest.media.entries()){const link=links[i],b=backupRow.files.filter(f=>path.normalize(f.relative)===path.normalize(link.relative)),a=actualFiles.filter(f=>at(f.path,link.file)),r=m.rect;need(m.page===link.page&&at(m.file,link.file)&&b.length===1&&a.length===1&&m.sourceSha256===b[0].sha256&&a[0].sha256===b[0].sha256&&a[0].bytes===b[0].bytes,'media is not exact same-lesson MD/original36 asset bytes');need(m.loop===true&&m.muted===true&&r&&same(Object.keys(r).sort(),['height','width','x','y'])&&Object.values(r).every(Number.isFinite)&&r.x>=0&&r.y>=0&&r.width>=10&&r.height>=10&&r.x+r.width<=1280&&r.y+r.height<=720,'current fixed mux media recipe bounds differ');}
 return {sameLessonReadOnlyMedia:true,mediaCount:links.length,richMediaRectReverifiedByThisCimGuard:false};
}
export function classifyObservedInteractiveEdge(processes){
 const root=processes.find(p=>p.ProcessId===OBSERVED_INTERACTIVE_EDGE_ROOT);if(!root){need(!processes.some(p=>OBSERVED_INTERACTIVE_EDGE.some(x=>x.ProcessId===p.ProcessId)),'orphan/reused observed interactive identity');return [];}
 const wanted=OBSERVED_INTERACTIVE_EDGE.find(p=>p.ProcessId===OBSERVED_INTERACTIVE_EDGE_ROOT);need(same(root,wanted),'observed interactive Edge root identity/launch changed');const allowed=[],seen=new Set();function visit(p){need(!seen.has(p.ProcessId),'interactive Edge ancestry cycle');seen.add(p.ProcessId);const match=OBSERVED_INTERACTIVE_EDGE.find(x=>x.ProcessId===p.ProcessId),edge=at(p.ExecutablePath,EDGE)&&p.Name.toLowerCase()==='msedge.exe',native=[13680,1800,4964].includes(p.ProcessId);need(match&&same(p,match)&&(edge||native),'new/changed interactive browser/native-IPC descendant requires review, not broad whitelist');allowed.push(p.ProcessId);for(const child of processes.filter(x=>x.ParentProcessId===p.ProcessId))visit(child);}visit(root);need(!processes.some(p=>OBSERVED_INTERACTIVE_EDGE.some(x=>x.ProcessId===p.ProcessId)&&!seen.has(p.ProcessId)),'orphan observed native messaging identity');return allowed;
}
function videoFile(file,w){return fileAt(file,w,'lesson-full.mp4')||w.media.some(m=>at(file,m.file)||at(file,m.realFile))||[w.work,w.workReal].some(r=>{const rel=path.relative(r,file).split(path.sep).join('/');return rel==='encode_full/lesson-full.encoding.mp4'||w.scopePages.some(p=>rel===`encode_full/page-${String(p).padStart(3,'0')}/page.mp4`||rel===`encode_full/page-${String(p).padStart(3,'0')}/page.encoding.mp4`);});}
export function validateReadOnlyAsrDecoder(t,w){validateLiveWorkIds(w);need(t.length===19&&at(t[0],path.join(BIN,'ffmpeg.exe'))&&same(t.slice(1,8),['-hide_banner','-loglevel','error','-nostdin','-protocol_whitelist','file,pipe','-i']),'not exact fixed ASR decode prefix');need(insideCurrentAudio(t[8],w)&&w.segmentIds.some(id=>fileAt(t[8],w,'audio/'+id+'.wav'))&&same(t.slice(9),['-map','0:a:0','-vn','-ac','1','-ar','16000','-f','f32le','pipe:1']),'ASR decode must read one same-work exact ID inside current audio and write only pipe');return true;}
export function validateVideoSubprocess(t,w){
 need(t.length>=2&&at(t[0],path.join(BIN,path.basename(t[0]))),'encoder path changed');const ff=path.basename(t[0]).toLowerCase(),a=t.slice(1);
 if(ff==='ffprobe.exe'){let i=0;need(same(a.slice(0,2),['-v','error']),'unknown probe');i=2;if(a[i]==='-count_frames')i++;need(same(a.slice(i,-1),['-show_streams','-show_format','-of','json'])&&videoFile(a.at(-1),w),'probe not confined to selected video/media');return true;}
 need(ff==='ffmpeg.exe','unknown video binary');if(same(a,['-version']))return true;
 if(a.length===14&&same(a.slice(0,4),['-hide_banner','-loglevel','error','-ss'])&&finite(a[4])&&a[5]==='-i'&&videoFile(a[6],w)&&same(a.slice(7),['-frames:v','1','-f','image2pipe','-vcodec','png','pipe:1']))return true;
 if(a.length===18&&same(a.slice(0,4),['-hide_banner','-loglevel','error','-ss'])&&finite(a[4])&&a[5]==='-i'&&fileAt(a[6],w,'lesson-full.mp4')&&a[7]==='-t'&&finite(a[8])&&Number(a[8])<=6.46&&same(a.slice(9),['-map','0:a:0','-ar','24000','-ac','1','-f','s16le','pipe:1']))return true;
 const totalFrames=Math.ceil((w.timeline.durationSeconds+.3)*24),mux=['-hide_banner','-loglevel','warning','-nostdin','-y','-f','concat','-safe','0','-i',path.join(w.work,'encode_full/pages.ffconcat'),'-i',path.join(w.work,'narration.wav'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','128k','-ar','48000','-ac','1','-af','apad','-t',String(totalFrames/24),'-movflags','+faststart',path.join(w.work,'encode_full/lesson-full.encoding.mp4')];
 if(same(a,mux))return true;
 for(const [i,p]of w.scopePages.entries()){
  const start=w.timeline.segments.find(s=>s.page===p)?.start,next=i+1<w.scopePages.length?w.timeline.segments.find(s=>s.page===w.scopePages[i+1])?.start:null;need(Number.isFinite(start)&&(next===null||Number.isFinite(next)),'complete selected timeline required');const count=(next===null?totalFrames:Math.ceil(next*24-1e-7))-Math.ceil(start*24-1e-7),dir=path.join(w.work,'encode_full','page-'+String(p).padStart(3,'0'));
  const q=['-hide_banner','-loglevel','warning','-nostdin','-y','-threads','2','-filter_complex_threads','1','-f','concat','-safe','0','-i',path.join(dir,'frames.ffconcat')],m=w.media.find(m=>m.page===p);
  if(m){const r=Object.fromEntries(Object.entries(m.rect).map(([k,v])=>[k,Math.round(v)]));q.push(...(m.loop===false?[]:['-stream_loop','-1']),'-i',m.file,'-filter_complex',`[0:v]fps=24,setpts=PTS-STARTPTS[base];[1:v]fps=24,scale=${r.width}:${r.height}:force_original_aspect_ratio=decrease,pad=${r.width}:${r.height}:(ow-iw)/2:(oh-ih)/2:color=0x071c2b,setsar=1,setpts=PTS-STARTPTS[movie];[base][movie]overlay=${r.x}:${r.y}:eof_action=repeat:shortest=0,format=yuv420p[v]`,'-map','[v]');}else q.push('-vf','fps=24,setsar=1,format=yuv420p');
  q.push('-an','-frames:v',String(count),'-c:v','libx264','-preset','veryfast','-crf','18','-threads','4','-profile:v','high','-level:v','4.0','-g','96','-keyint_min','24','-pix_fmt','yuv420p','-video_track_timescale','12288','-fps_mode','cfr','-movflags','+faststart','-progress','pipe:1',path.join(dir,'page.encoding.mp4'));if(same(a,q))return true;
 }
 need(false,'unknown renderer arguments, extra input/output/filter or different source scope');
}
export function validateCompleteQueueSnapshot(processes,{states,locks,fixedManifestSha256,workInputs={},currentPid=process.pid,exe=process.execPath}={}){
 need(Array.isArray(processes)&&processes.length&&/^[a-f0-9]{64}$/u.test(fixedManifestSha256),'actual full CIM/fixed34 proof required');const byPid=new Map();for(const p of processes){const zero=p.ProcessId===0&&p.ParentProcessId===0&&p.Name==='System Idle Process'&&p.ExecutablePath===null&&p.CommandLine===null;need(Number.isInteger(p.ProcessId)&&(p.ProcessId>0||zero)&&Number.isInteger(p.ParentProcessId)&&p.ParentProcessId>=0&&typeof p.Name==='string'&&!byPid.has(p.ProcessId),'malformed/duplicate PID');byPid.set(p.ProcessId,p);}
 const self=byPid.get(currentPid),selfTokens=self?tokens(self.CommandLine):[];need(self?.Name.toLowerCase()==='node.exe'&&at(self.ExecutablePath,exe)&&at(selfTokens[0],exe)&&[path.resolve('tools/commit_physics_complete_diagrams_sources_v3.mjs'),'tools/commit_physics_complete_diagrams_sources_v3.mjs','tools\\commit_physics_complete_diagrams_sources_v3.mjs'].includes(selfTokens[1])&&selfTokens.length<=3&&(selfTokens.length===2||['--preflight','--commit','--resume-commit'].includes(selfTokens[2])),'actual exact source committer process required');
 const allowed=new Set([currentPid,...classifyObservedInteractiveEdge(processes)]),proof=[];for(const phase of ['audio','video','asr']){
  const s=states[phase],lock=locks[phase];need(s?.phase===phase&&s.root===LIVE_ROOT&&s.planSha256===LIVE_PLAN&&s.continuationId==='physics-after-known-a06-cap-20261024'&&s.deferralManifestSha256===fixedManifestSha256&&same(s.selectedLessonKeys,Q34)&&same(s.deferredLessonKeys,['dawua-06'])&&Number.isInteger(s.pid)&&s.pid>0&&typeof s.token==='string'&&s.token.length>=16&&Object.keys(s.lessons||{}).every(k=>Q34.includes(k))&&(!s.currentKey||Q34.includes(s.currentKey)),'phase is not exact disjoint Q34');
  const owner=byPid.get(s.pid);if(!owner){need(!s.activeChildPid&&!lock?.activeChildPid&&(!lock||lock.pid===s.pid&&lock.token===s.token),'dead parent with stale/live/unknown child or foreign lock');continue;}
  need(lock?.pid===s.pid&&lock.token===s.token&&lock.phase===phase&&lock.root===LIVE_ROOT&&lock.planSha256===LIVE_PLAN&&lock.continuationId===s.continuationId&&lock.deferralManifestSha256===fixedManifestSha256&&same(lock.selectedLessonKeys,Q34),'live phase lock does not match');const t=tokens(owner.CommandLine);need(owner.Name.toLowerCase()==='node.exe'&&at(owner.ExecutablePath,exe)&&at(t[0],exe)&&t.length===3&&[path.resolve('tools/run_physics_after_a06_cap_batch.mjs'),'tools/run_physics_after_a06_cap_batch.mjs','tools\\run_physics_after_a06_cap_batch.mjs'].includes(t[1])&&t[2]==='--phase='+phase,'unknown live controller');allowed.add(owner.ProcessId);
  if(!s.activeChildPid){need(!lock.activeChildPid,'phase lock has unknown child');continue;}
  const k=key(s.activeChildLesson||{});need(Q34.includes(k)&&s.currentKey===k&&lock.activeChildPid===s.activeChildPid,'child is not current exact unaffected lesson');const proxy=byPid.get(s.activeChildPid),pt=proxy?tokens(proxy.CommandLine):[];need(proxy?.ParentProcessId===s.pid&&proxy.Name.toLowerCase()==='node.exe'&&at(proxy.ExecutablePath,exe)&&at(pt[0],exe)&&same(pt.slice(1),[path.resolve('tools/run_full_physics_course_batch.mjs'),'--internal-child']),'unknown durable proxy');allowed.add(proxy.ProcessId);
  const work=path.join(LIVE_ROOT,s.activeChildLesson.courseId,'lesson'+String(s.activeChildLesson.lessonNo).padStart(2,'0')),calls={audio:{'synthesize_physics_narration.mjs':[path.join(work,'script.json')],'align_physics_lesson_captions.mjs':[work]},video:{'mux_physics_full_lesson_video.mjs':[work]},asr:{'verify_full_lesson_local_asr.py':['--work',work,'--all-completed','--threads','4']}},argv=calls[phase][s.activeChildTool];need(argv,'foreign helper/tool');const children=processes.filter(p=>p.ParentProcessId===proxy.ProcessId);need(children.length<=1,'proxy has multiple helpers');
  for(const h of children){const ht=tokens(h.CommandLine),binary=phase==='asr'?PYTHON:exe;need(at(h.ExecutablePath,binary)&&at(ht[0],binary)&&same(ht.slice(1),[path.resolve('tools',s.activeChildTool),...argv]),'helper executable/args differ');allowed.add(h.ProcessId);
   const w=workInputs[k];if(phase!=='audio'){need(w&&at(w.work,work)&&typeof w.workReal==='string'&&Array.isArray(w.scopePages)&&Array.isArray(w.segmentIds)&&Array.isArray(w.media),'actual current work evidence required for renderer/ASR children');validateLiveWorkIds(w);}
   function descend(parent){for(const child of processes.filter(p=>p.ParentProcessId===parent.ProcessId)){need(!allowed.has(child.ProcessId),'process ancestry cycle');const ct=tokens(child.CommandLine);if(phase==='asr'){need(parent===h&&at(child.ExecutablePath,path.join(BIN,'ffmpeg.exe')),'unexpected base-ASR descendant');validateReadOnlyAsrDecoder(ct,w);need(processes.every(p=>p.ParentProcessId!==child.ProcessId),'decoder spawned child');}
    else if(phase==='video'&&at(child.ExecutablePath,EDGE)){need(at(ct[0],EDGE),'wrong Edge argv0');if(parent===h)need(ct.includes('--remote-debugging-pipe')&&ct.some(x=>x==='--headless'||x.startsWith('--headless='))&&ct.includes('--disable-background-networking')&&ct.some(x=>/^--user-data-dir=.+playwright_chromiumdev_profile-/u.test(x)),'unknown Edge launch');else need(at(parent.ExecutablePath,EDGE)&&ct.some(x=>/^--type=(renderer|gpu-process|utility|crashpad-handler)$/u.test(x)),'unknown Edge descendant');need(ct.every(x=>!/^--(?:load-extension|app|app-id|remote-debugging-port)=/u.test(x)&&!/^file:/iu.test(x)),'unexpected browser source/extension');}
    else if(phase==='video'&&[path.join(BIN,'ffmpeg.exe'),path.join(BIN,'ffprobe.exe')].some(p=>at(child.ExecutablePath,p))){need(parent===h,'encoder/probe must be direct frozen mux child');validateVideoSubprocess(ct,w);need(processes.every(p=>p.ParentProcessId!==child.ProcessId),'encoder spawned child');}else need(false,'unknown helper descendant');allowed.add(child.ProcessId);if(phase==='video'&&at(child.ExecutablePath,EDGE))descend(child);
   }}descend(h);proof.push({phase,key:k,helperPid:h.ProcessId});
  }
 }
 for(const p of processes){if(allowed.has(p.ProcessId))continue;if(/^(node|python|pythonw|ffmpeg|ffprobe|pdftoppm|mutool|chrome|msedge)(\.exe)?$/iu.test(p.Name)){need(typeof p.CommandLine==='string'&&p.CommandLine.trim()&&typeof p.ExecutablePath==='string'&&path.isAbsolute(p.ExecutablePath),'uninspectable related family');need(!/^(ffmpeg|ffprobe|pdftoppm|mutool|chrome|msedge)(\.exe)?$/iu.test(p.Name),'unowned renderer/probe/browser');need(!/(physics|full_lesson|lesson-full\.mp4|大学物理)/iu.test(p.CommandLine),'unknown related process, author/importer/ASR/recovery blocks commit');}}
 return {actualCimInspected:true,fixed34DisjointFromExactThree:true,allowedHelpers:proof,allowedProcessIds:[...allowed],sourceLessonsExcluded:['dawua-01','dawua-02','dawua-04'],processCount:processes.length};
}
