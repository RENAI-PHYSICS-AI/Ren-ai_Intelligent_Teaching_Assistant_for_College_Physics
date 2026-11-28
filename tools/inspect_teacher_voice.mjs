// Local-only recording inspection and lossless-to-PCM preparation; no uploads.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__voice__.cjs');
const {chromium}=require('playwright');
const source='D:/2026年10月22日 21点48分.m4a';
const work=path.resolve('tmp/physics_teacher_voice_20261022');
await fs.mkdir(work,{recursive:true});
const input=await fs.readFile(source),hash=crypto.createHash('sha256').update(input).digest('hex');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
let result;
try{
 const page=await browser.newPage();
 result=await page.evaluate(async base64=>{
  const data=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const decoder=new OfflineAudioContext(2,1,48000);
  const b=await decoder.decodeAudioData(data.buffer);
  const channelStats=[];let peak=0,sum=0,clipped=0,dc=0;
  const mono=new Float32Array(b.length);
  for(let c=0;c<b.numberOfChannels;c++){
   const a=b.getChannelData(c);let ss=0,pk=0,clip=0,mean=0;
   for(let i=0;i<a.length;i++){const v=a[i];ss+=v*v;pk=Math.max(pk,Math.abs(v));mean+=v;if(Math.abs(v)>=.999)clip++;mono[i]+=v/b.numberOfChannels;}
   channelStats.push({channel:c+1,peakDbfs:20*Math.log10(pk||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(ss/a.length)||1e-12),samplesNearFullScale:clip,dcOffset:mean/a.length});
  }
  for(const v of mono){peak=Math.max(peak,Math.abs(v));sum+=v*v;dc+=v;if(Math.abs(v)>=.999)clipped++;}
  const window=Math.round(b.sampleRate*.01),rms=[];
  for(let s=0;s<mono.length;s+=window){let v=0,n=Math.min(window,mono.length-s);for(let i=0;i<n;i++)v+=mono[s+i]**2;rms.push(Math.sqrt(v/n));}
  const sorted=[...rms].sort((a,b)=>a-b),quantile=q=>sorted[Math.floor((sorted.length-1)*q)];
  const threshold=Math.max(.005,quantile(.8)*.15);let first=rms.findIndex(v=>v>threshold);
  let last=rms.length-1;while(last>first&&rms[last]<=threshold)last--;
  const start=Math.max(0,first*.01-.1);let end=Math.min(b.duration,start+22),quietScore=Infinity;
  // An energy-minimum boundary is only a candidate, not a transcript alignment.
  for(let t=start+15;t<Math.min(b.duration-.15,start+27);t+=.01){let s=Math.floor(t/.01),val=0;for(let j=0;j<10;j++)val+=rms[s+j]||0;if(val<quietScore){quietScore=val;end=t+.05;}}
  const resampler=new OfflineAudioContext(1,Math.ceil(b.duration*24000),24000);
  const mb=resampler.createBuffer(1,mono.length,b.sampleRate);mb.copyToChannel(mono,0);
  const src=resampler.createBufferSource();src.buffer=mb;src.connect(resampler.destination);src.start();
  const rendered=await resampler.startRendering(),pcm=rendered.getChannelData(0);
  function wavBase64(a){
   const out=new ArrayBuffer(44+a.length*2),v=new DataView(out);const put=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
   put(0,'RIFF');v.setUint32(4,36+a.length*2,true);put(8,'WAVE');put(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,a.length*2,true);
   for(let i=0;i<a.length;i++){const x=Math.min(1,Math.max(-1,a[i]));v.setInt16(44+i*2,Math.round(x<0?x*32768:x*32767),true);}
   const u=new Uint8Array(out);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);
  }
  return {durationSeconds:b.duration,decodedSampleRate:b.sampleRate,originalChannels:b.numberOfChannels,channelStats,monoStats:{peakDbfs:20*Math.log10(peak||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(sum/mono.length)||1e-12),samplesNearFullScale:clipped,dcOffset:dc/mono.length,windowRmsDbfsP10:20*Math.log10(quantile(.1)||1e-12),windowRmsDbfsP80:20*Math.log10(quantile(.8)||1e-12)},energyDetectedSpanSeconds:[first*.01,(last+1)*.01],candidateSeconds:[start,end],fullWav:wavBase64(pcm),candidateWav:wavBase64(pcm.subarray(Math.floor(start*24000),Math.ceil(end*24000))),speechTranscriptVerified:false,perceptualNoiseAssessmentPerformed:false,processing:'Decode AAC using local Edge; arithmetic stereo downmix; resample to 24 kHz; PCM16 WAV. No denoising, compression or loudness normalization.'};
 },input.toString('base64'));
}finally{await browser.close();}
const {fullWav,candidateWav,...stats}=result;
const full=path.join(work,'reference_full_mono_24k.wav'),clip=path.join(work,'reference_candidate_mono_24k.wav');
for(const [filename,base64]of[[full,fullWav],[clip,candidateWav]]){const bytes=Buffer.from(base64,'base64');await fs.writeFile(filename,bytes,{flag:'wx'});}
if(crypto.createHash('sha256').update(await fs.readFile(source)).digest('hex')!==hash)throw new Error('Original recording changed');
const report={source,sourceSha256:hash,originalUntouched:true,externalUploadPerformed:false,...stats,fullWav:full,candidateWav:clip,outputSampleRate:24000,outputChannels:1};
await fs.writeFile(path.join(work,'recording_inspection.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report));
