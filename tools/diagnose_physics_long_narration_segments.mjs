// Read-only local PCM/metadata audit. No ASR, listening or remote requests.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve('tmp/physics_teacher_voice_full_dawu1_20261023');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const db=rms=>20*Math.log10(Math.max(rms,1e-12));
function pcmWav(bytes){
 if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw Error('Invalid WAV');
 let fmt,data;
 for(let p=12;p+8<=bytes.length;){const n=bytes.readUInt32LE(p+4),kind=bytes.toString('ascii',p,p+4);if(p+8+n>bytes.length)throw Error('Truncated RIFF');
 if(kind==='fmt ')fmt={format:bytes.readUInt16LE(p+8),channels:bytes.readUInt16LE(p+10),sampleRate:bytes.readUInt32LE(p+12),bits:bytes.readUInt16LE(p+22)};
 if(kind==='data')data=bytes.subarray(p+8,p+8+n);p+=8+n+(n%2);}
 if(!fmt||!data||fmt.format!==1||fmt.channels!==1||fmt.bits!==16)throw Error('Expected mono PCM16 WAV');
 const count=data.length/2;
 function rmsRange(from,to){let square=0;for(let i=from;i<to;i++){const x=data.readInt16LE(i*2)/32768;square+=x*x;}return Math.sqrt(square/Math.max(1,to-from));}
 const windows=[],hop=Math.round(fmt.sampleRate*.01);
 // Windows are aligned backwards from the final sample, so the final 10ms is
 // always a complete window rather than an anomalously short remainder.
 for(let end=count;end>0;end-=hop){const start=Math.max(0,end-hop);windows.push({start:start/fmt.sampleRate,end:end/fmt.sampleRate,rmsDbfs:db(rmsRange(start,end))});}
 const trailing={};for(const threshold of [-50,-45,-40]){let samples=0;for(const w of windows){if(w.rmsDbfs>=threshold)break;samples+=Math.round((w.end-w.start)*fmt.sampleRate);}trailing[String(threshold)]=samples/fmt.sampleRate;}
 let exactZeros=0;for(let i=count-1;i>=0&&data.readInt16LE(i*2)===0;i--)exactZeros++;
 const endLevels={};for(const seconds of [.3,.1,.03,.01])endLevels[String(seconds)]=db(rmsRange(Math.max(0,count-Math.round(seconds*fmt.sampleRate)),count));
 return {...fmt,samples:count,durationSeconds:count/fmt.sampleRate,lastWindowRmsDbfs:endLevels,trailingLowEnergySeconds:trailing,trailingExactZeroSeconds:exactZeros/fmt.sampleRate,lastSampleNormalized:data.readInt16LE((count-1)*2)/32768,lastTenMillisecondWindows:windows.slice(0,50).reverse(),wholeRmsDbfs:db(rmsRange(0,count))};
}
function median(nums){if(!nums.length)return null;const a=[...nums].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;}
function summarize(records){return {count:records.length,medianDurationSeconds:median(records.map(r=>r.durationSeconds)),medianHanCharacters:median(records.map(r=>r.hanCharacters)),medianEndRms03Dbfs:median(records.map(r=>r.lastWindowRmsDbfs['0.3'])),medianEndRms01Dbfs:median(records.map(r=>r.lastWindowRmsDbfs['0.1'])),medianTrailingBelow50Seconds:median(records.map(r=>r.trailingLowEnergySeconds['-50'])),medianTrailingBelow45Seconds:median(records.map(r=>r.trailingLowEnergySeconds['-45'])),medianTrailingBelow40Seconds:median(records.map(r=>r.trailingLowEnergySeconds['-40'])),end01AboveMinus30Dbfs:records.filter(r=>r.lastWindowRmsDbfs['0.1']>-30).length,end01AboveMinus40Dbfs:records.filter(r=>r.lastWindowRmsDbfs['0.1']>-40).length,trailingBelow45Under30Milliseconds:records.filter(r=>r.trailingLowEnergySeconds['-45']<.03).length};}
const records=[],lessons=[],errors=[];
for(const lessonNo of [1,2]){
 const work=path.join(root,`lesson${String(lessonNo).padStart(2,'0')}`),stateBytes=await fs.readFile(path.join(work,'voice_state.json')),state=JSON.parse(stateBytes),specBytes=await fs.readFile(path.join(work,'script.json')),spec=JSON.parse(specBytes);
 const snapshot={lessonNo,stateFileSha256:sha(stateBytes),scriptFileSha256:sha(specBytes),stateStatusAtRead:state.status,completedSegments:Object.values(state.segments).filter(e=>e.status==='completed').length,totalSpecSegments:spec.segments.length};
 for(const [id,entry]of Object.entries(state.segments)){
  if(entry.status!=='completed')continue;
  try{
   const file=path.join(work,'audio',id+'.wav'),bytes=await fs.readFile(file);if(sha(bytes)!==entry.sha256)throw Error('Saved audio hash mismatch');
   const s=spec.segments.find(s=>s.id===id);if(!s)throw Error('Missing spec segment');
   const wav=pcmWav(bytes),r={lessonNo,id,page:s.page,file,sha256:entry.sha256,fullCharacters:Array.from(s.spokenText).length,hanCharacters:(s.spokenText.match(/\p{Script=Han}/gu)||[]).length,sourceTextBegins:s.spokenText.slice(0,48),sourceTextEnds:s.spokenText.slice(-90),recordedInspectionDuration:entry.inspection?.duration,reusedFromApprovedModule:Boolean(entry.reusedFrom),...wav};
   r.isExact4088SecondCluster=Math.abs(r.durationSeconds-40.88)<1/24000;r.durationIn80MillisecondUnits=r.durationSeconds/.08;
   if(entry.inspection&&Math.abs(r.durationSeconds-entry.inspection.duration)>1e-7)errors.push({lessonNo,id,error:'Recorded inspection duration mismatch'});
   records.push(r);
  }catch(e){errors.push({lessonNo,id,error:String(e)});}
 }
 lessons.push(snapshot);
}
const histogram={};for(const r of records){const key=r.durationSeconds.toFixed(5);histogram[key]=(histogram[key]||0)+1;}
const histogramSorted=Object.entries(histogram).map(([seconds,count])=>({seconds:Number(seconds),count})).sort((a,b)=>b.count-a.count||b.seconds-a.seconds);
const capped=records.filter(r=>r.isExact4088SecondCluster),normal=records.filter(r=>r.durationSeconds<35),middle=records.filter(r=>r.durationSeconds>=35&&!r.isExact4088SecondCluster);
const comparison={exact4088SecondCluster:summarize(capped),shorterThan35SecondControls:summarize(normal),between35AndCapNonCluster:summarize(middle),approvedModuleControls:summarize(records.filter(r=>r.reusedFromApprovedModule)),maximumDurationSeconds:Math.max(...records.map(r=>r.durationSeconds)),anyCompletedOutputLongerThan4088Seconds:records.some(r=>r.durationSeconds>40.88+1/24000),clusterHanRange:capped.length?[Math.min(...capped.map(r=>r.hanCharacters)),Math.max(...capped.map(r=>r.hanCharacters))]:null};
const conclusion={strongEvidenceForFixedOutputLengthCeiling:capped.length>=5&&!comparison.anyCompletedOutputLongerThan4088Seconds,exactCeilingSeconds:40.88,ceilingSamplesAt24k:981120,compatibleCodecStepsAt80Milliseconds:511,notAProofOfSpecificMaxNewTokens512:true,reason:'Many independent generations with different text lengths terminate at exactly the same 981120-sample duration (40.88 s = 511 × 0.08 s), with no longer completed output. A hard generation/codec length ceiling is much more plausible than independent natural sentence endings. Tail RMS/low-energy comparisons quantify whether these endpoints preserve natural silence; they cannot identify omitted spoken words.',semanticCompletionVerified:false,specificRemoteServerConfigurationVerified:false,perceptualListeningPerformed:false,asrPerformed:false,recommendation:'Quarantine the suspect long-segment first pass. Split at sentence/clause boundaries to substantially shorter text (main plan <=135 Han characters), retain all approved historical audio/cache, and verify new output lengths and endings. Do not mark the full course complete from file existence or Gradio Finished alone.'};
const diagnostic={schemaVersion:1,createdAtUtc:new Date().toISOString(),scope:'College Physics 1 current lesson01/lesson02 completed audio only',readOnlyMediaInspection:true,remoteCalls:0,publicFilesModified:0,windowMethod:'Mono PCM16 RMS; last 0.3/0.1/0.03/0.01 s; final-aligned 10 ms nonoverlapping trailing windows below -50/-45/-40 dBFS. Windowed silence is objective low-energy evidence, not phonetic/text alignment.',lessons,durationHistogram:histogramSorted,comparison,conclusion,errors,segments:records};
const output=path.join(root,'long_segment_diagnostic.json');await fs.writeFile(output,JSON.stringify(diagnostic,null,2)+'\n');
console.log(JSON.stringify({output,lessons,durationHistogram:histogramSorted.slice(0,12),comparison,conclusion,errors},null,2));
