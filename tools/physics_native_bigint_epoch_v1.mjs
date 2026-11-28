// Non-production, explicitly injected read primitive. No fs import, CLI or IO at import.
import path from 'node:path';
import crypto from 'node:crypto';
import {Buffer} from 'node:buffer';

export const NATIVE_KEYS=Object.freeze(['dev','ino','nlink','size','mode','mtimeNs','ctimeNs']);
export const MAX_COLLECT_BYTES=256n*1024n*1024n;
const MAX_OFFSET=BigInt(Number.MAX_SAFE_INTEGER),MAX_DEPTH=64,MAX_READ_CALLS=1000000,MAX_CHUNK=1024*1024;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function issue(code,message,details){const e=new Error(message);e.code=code;if(details!==undefined)e.details=details;return e;}
function requireValue(value,code,message,details){if(!value)throw issue(code,message,details);}
function decimal(value,label){requireValue(typeof value==='bigint'&&value>=0n,'NATIVE_BIGINT_REQUIRED',label+' must be a nonnegative native BigInt',{field:label,type:typeof value,value:typeof value==='bigint'?value.toString():String(value)});return value.toString(10);}
export function native7(stat){const out={};for(const k of NATIVE_KEYS)out[k]=decimal(stat?.[k],k);return out;}
export function validateNative7(ref){
 requireValue(ref!==null&&typeof ref==='object'&&!Array.isArray(ref)&&Object.keys(ref).length===NATIVE_KEYS.length&&Object.keys(ref).every(k=>NATIVE_KEYS.includes(k)),'NONCANONICAL_REFERENCE','exact seven-field reference required');
 const out={};for(const k of NATIVE_KEYS){requireValue(typeof ref[k]==='string'&&/^(?:0|[1-9][0-9]*)$/u.test(ref[k]),'NONCANONICAL_REFERENCE','canonical nonnegative decimal required',{field:k,value:String(ref[k])});out[k]=ref[k];}return out;
}
export function inodeKey(ref){const n=validateNative7(ref);return n.dev+':'+n.ino;}
function expectedBytes(v){if(typeof v==='bigint'){requireValue(v>=0n,'BAD_EXPECTED_BYTES','expected bytes must be nonnegative');return v;}requireValue(typeof v==='string'&&/^(?:0|[1-9][0-9]*)$/u.test(v),'BAD_EXPECTED_BYTES','expected bytes must be canonical decimal string or BigInt');return BigInt(v);}

// Preserve code/cause/AggregateError.errors, custom own fields and cycles. A
// repeated object is an explicit pointer to its first location, never dropped.
export function errorEvidence(error){
 const seen=new WeakMap();
 function errorName(v){for(let p=v,depth=0;p&&depth<16;p=Object.getPrototypeOf(p),depth++){const d=Object.getOwnPropertyDescriptor(p,'name');if(d)return own(d,'value')&&typeof d.value==='string'?d.value:'Error';}return 'Error';}
 function visit(v,where){
  if(v===undefined)return {$undefined:true};if(typeof v==='bigint')return {$bigint:v.toString()};if(typeof v==='symbol')return {$symbol:String(v)};if(typeof v==='function')return {$function:v.name||''};if(v===null||typeof v!=='object')return v;
  if(seen.has(v))return {$ref:seen.get(v)};seen.set(v,where);if(Array.isArray(v))return v.map((x,i)=>visit(x,where+'/'+i));const out={};
  if(v instanceof Error)out.name=errorName(v);
  for(const key of Object.getOwnPropertyNames(v)){const d=Object.getOwnPropertyDescriptor(v,key);out[key]=own(d,'value')?visit(d.value,where+'/'+key):{$accessor:true};}return out;
 }
 return visit(error,'$');
}

function configuration(io,opts){
 requireValue(io&&typeof io==='object'&&['lstat','realpath','open'].every(k=>typeof io[k]==='function'),'EXPLICIT_IO_REQUIRED','explicit injected IO is mandatory');
 requireValue(opts&&typeof opts==='object'&&!Array.isArray(opts),'BAD_OPTIONS','explicit options required');requireValue(Object.keys(opts).every(k=>['rootPath','physicalRoot','filePath','expected','maxBytes','collectBytes','maxCollectBytes','chunkBytes','maxReadCalls'].includes(k)),'UNKNOWN_OPTION','unknown options cannot change the read contract');const {rootPath,physicalRoot,filePath,expected,maxBytes,collectBytes=false,maxCollectBytes,chunkBytes=262144,maxReadCalls=65536}=opts;
 for(const [name,p]of Object.entries({rootPath,physicalRoot,filePath}))requireValue(typeof p==='string'&&path.isAbsolute(p)&&path.resolve(p)===p,'BAD_ANCHOR',name+' must be an explicit normalized absolute path');
 const rel=path.relative(rootPath,filePath);requireValue(rel!==''&&rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel),'PATH_ESCAPE','file must be strictly below caller anchor');const components=rel.split(path.sep);requireValue(components.length<=MAX_DEPTH,'PATH_DEPTH','finite path depth exceeded');
 requireValue(expected&&typeof expected==='object'&&equal(Object.keys(expected).sort(),['bytes','native7','sha256']),'BAD_EXPECTED','explicit sha256/bytes/native7 (including explicit null) required');requireValue(typeof expected.sha256==='string'&&/^[0-9a-f]{64}$/u.test(expected.sha256),'BAD_EXPECTED_SHA','fixed lowercase SHA256 required');const bytes=expectedBytes(expected.bytes),baseline=expected.native7===null?null:validateNative7(expected.native7);
 requireValue(typeof maxBytes==='bigint'&&maxBytes>0n&&maxBytes<=MAX_OFFSET,'BAD_MAX_BYTES','maxBytes must be positive BigInt within safe Node offset range');requireValue(bytes<=maxBytes,'BYTE_BUDGET','expected size exceeds caller maxBytes');requireValue(typeof collectBytes==='boolean','BAD_COLLECT','collectBytes must be boolean');
 if(maxCollectBytes!==undefined)requireValue(typeof maxCollectBytes==='bigint'&&maxCollectBytes>0n&&maxCollectBytes<=MAX_COLLECT_BYTES,'BAD_MEMORY_BUDGET','maxCollectBytes must be positive BigInt <=256MiB');if(collectBytes)requireValue(maxCollectBytes!==undefined&&bytes<=maxCollectBytes,'MEMORY_BUDGET','collectBytes requires an explicit sufficient memory budget');
 requireValue(Number.isSafeInteger(chunkBytes)&&chunkBytes>0&&chunkBytes<=MAX_CHUNK,'BAD_CHUNK','chunkBytes must be a safe positive integer <=1MiB');requireValue(Number.isSafeInteger(maxReadCalls)&&maxReadCalls>0&&maxReadCalls<=MAX_READ_CALLS,'BAD_READ_BUDGET','finite maxReadCalls required');
 const directories=[{path:rootPath,realPath:physicalRoot}];let logical=rootPath,physical=physicalRoot;for(const c of components.slice(0,-1)){logical=path.join(logical,c);physical=path.join(physical,c);directories.push({path:logical,realPath:physical});}return {rootPath,physicalRoot,filePath,realFile:path.join(physicalRoot,rel),expectedSha:expected.sha256,bytes,baseline,maxBytes,collectBytes,maxCollectBytes,chunkBytes,maxReadCalls,directories};
}
function statKind(s,kind){const n=native7(s);requireValue(typeof s?.isSymbolicLink==='function'&&!s.isSymbolicLink(),'SYMLINK','checked object must not be a link');requireValue(typeof s?.[kind==='file'?'isFile':'isDirectory']==='function'&&s[kind==='file'?'isFile':'isDirectory'](),'WRONG_KIND','wrong filesystem object kind');if(kind==='file')requireValue(n.nlink==='1','FILE_LINK_COUNT','file must have nlink1');return n;}
function unchanged(actual,expected,phase){requireValue(equal(actual,expected),'NATIVE_DRIFT','native seven-field drift',{phase,expected,actual});}

export async function readNativeEpoch(io,options){
 const c=configuration(io,options),trace=[],directoryOpening=[],directoryClosing=[],secondary=[],postClose=[],chunks=[],openingInodes=new Set(),hasher=crypto.createHash('sha256');let primary=null,firstFailure=null,handle=null,closeError=null,closeAttempted=false,p0=null,p0Real=null,total=0n,readCalls=0,payloadComplete=false,digest=null,expectedNativeMatched=false;
 function recordFailure(error,phase,call){if(firstFailure===null)firstFailure={phase,call:call??null};return {phase,error};}
 async function call(phase,op,subject,fn,detail){const event={seq:trace.length,phase,op,path:subject,...(detail?{detail}:{}),outcome:'started'};trace.push(event);try{const result=await fn();event.outcome='returned';if(op==='read')event.bytesRead=typeof result?.bytesRead==='number'?result.bytesRead:errorEvidence(result?.bytesRead);return result;}catch(e){event.outcome='threw';event.error=errorEvidence(e);recordFailure(e,phase,event.seq);throw e;}}
 function check(fn,phase){try{return fn();}catch(e){const event={seq:trace.length,phase,op:'check',outcome:'threw',error:errorEvidence(e)};trace.push(event);recordFailure(e,phase,event.seq);throw e;}}
 async function pathStat(phase){const s=await call(phase,'lstat',c.filePath,()=>io.lstat(c.filePath,{bigint:true}));return check(()=>statKind(s,'file'),phase);}
 async function realFile(phase){const r=await call(phase,'realpath',c.filePath,()=>io.realpath(c.filePath));check(()=>requireValue(r===c.realFile,'PHYSICAL_ESCAPE','leaf differs from caller physical anchor',{expected:c.realFile,actual:r}),phase);return r;}
 async function directory(d,phase){const s=await call(phase,'lstat',d.path,()=>io.lstat(d.path,{bigint:true})),n=check(()=>statKind(s,'directory'),phase),r=await call(phase,'realpath',d.path,()=>io.realpath(d.path));check(()=>requireValue(r===d.realPath,'DIRECTORY_ALIAS','directory differs from caller physical anchor',{path:d.path,expected:d.realPath,actual:r}),phase);return {path:d.path,realPath:r,native7:n};}
 async function afterError(list,phase,fn){try{return await fn();}catch(e){list.push(recordFailure(e,phase));return null;}}
 try{
  for(let i=0;i<c.directories.length;i++){const d=await directory(c.directories[i],'D0.'+i);directoryOpening.push(d);check(()=>requireValue(!openingInodes.has(inodeKey(d.native7)),'INODE_ALIAS','directory chain repeats a dev+ino identity'),'D0.'+i+'.alias');openingInodes.add(inodeKey(d.native7));}
  p0=await pathStat('P0');p0Real=await realFile('P0');check(()=>{requireValue(!openingInodes.has(inodeKey(p0)),'INODE_ALIAS','leaf aliases an opening directory identity');requireValue(BigInt(p0.size)===c.bytes&&BigInt(p0.size)<=c.maxBytes,'SIZE_MISMATCH','P0 size differs from fixed expected bytes/budget',{expected:c.bytes.toString(),actual:p0.size});if(c.baseline){unchanged(p0,c.baseline,'caller baseline');expectedNativeMatched=true;}},'P0.expected');
  handle=await call('OPEN','open',c.filePath,()=>io.open(c.filePath,'r'));check(()=>requireValue(handle&&['stat','read','close'].every(k=>typeof handle[k]==='function'),'BAD_HANDLE','injected handle lacks stat/read/close'),'OPEN.handle');
  const h0=await call('H0','fstat',c.filePath,()=>handle.stat({bigint:true}));check(()=>unchanged(statKind(h0,'file'),p0,'H0'),'H0');
  while(total<c.bytes){check(()=>requireValue(readCalls<c.maxReadCalls,'READ_BUDGET','finite read-call budget exhausted'),'READ.budget');const remaining=c.bytes-total,length=Number(remaining<BigInt(c.chunkBytes)?remaining:BigInt(c.chunkBytes)),buffer=Buffer.allocUnsafe(length),position=Number(total);readCalls++;const q=await call('READ','read',c.filePath,()=>handle.read(buffer,0,length,position),{requested:length,position:total.toString()});const n=q?.bytesRead;check(()=>requireValue(Number.isSafeInteger(n)&&n>0&&n<=length,'SHORT_OR_INVALID_READ','premature EOF or invalid bytesRead',{bytesRead:String(n),requested:length}),'READ.result');total+=BigInt(n);hasher.update(buffer.subarray(0,n));if(c.collectBytes)chunks.push(buffer.subarray(0,n));}
  check(()=>requireValue(readCalls<c.maxReadCalls,'READ_BUDGET','EOF probe exceeds read-call budget'),'EOF.budget');readCalls++;const eof=await call('EOF','read',c.filePath,()=>handle.read(Buffer.alloc(1),0,1,Number(total)),{requested:1,position:total.toString()});check(()=>requireValue(eof?.bytesRead===0,'TRAILING_BYTES','expected EOF probe returned data/invalid count',{bytesRead:String(eof?.bytesRead)}),'EOF.result');payloadComplete=true;digest=hasher.copy().digest('hex');
 }catch(e){primary=recordFailure(e,'primary');}
 finally{
  if(handle){
   await afterError(secondary,'H1',async()=>{const h1=await call('H1','fstat',c.filePath,()=>handle.stat({bigint:true}));check(()=>unchanged(statKind(h1,'file'),p0,'H1'),'H1');});
   await afterError(secondary,'P1',async()=>{const p1=await pathStat('P1');check(()=>unchanged(p1,p0,'P1'),'P1');});await afterError(secondary,'P1.realpath',()=>realFile('P1.realpath'));
   closeAttempted=true;try{await call('CLOSE','close',c.filePath,()=>handle.close());}catch(e){closeError=recordFailure(e,'CLOSE');}
  }
  if(p0){await afterError(postClose,'P2',async()=>{const p2=await pathStat('P2');check(()=>unchanged(p2,p0,'P2'),'P2');});await afterError(postClose,'P2.realpath',()=>realFile('P2.realpath'));}
  // Every successfully sampled opening directory is closed even when another
  // P2/member fails. No payload retry, second open or second close occurs.
  for(let i=0;i<directoryOpening.length;i++){const before=directoryOpening[i],d=c.directories[i];let n=null,r=null;await afterError(postClose,'D2.'+i+'.lstat',async()=>{const s=await call('D2.'+i,'lstat',d.path,()=>io.lstat(d.path,{bigint:true}));n=check(()=>statKind(s,'directory'),'D2.'+i);check(()=>unchanged(n,before.native7,'D2.'+i),'D2.'+i);});await afterError(postClose,'D2.'+i+'.realpath',async()=>{r=await call('D2.'+i,'realpath',d.path,()=>io.realpath(d.path));check(()=>requireValue(r===d.realPath,'DIRECTORY_ALIAS','closing directory differs from caller physical anchor',{path:d.path,expected:d.realPath,actual:r}),'D2.'+i);});directoryClosing.push({path:d.path,realPath:r,native7:n});}
 }
 if(!primary&&secondary.length===0&&!closeError&&postClose.length===0)try{check(()=>{requireValue(payloadComplete&&total===c.bytes,'PAYLOAD_INCOMPLETE','full payload was not completed');requireValue(digest===c.expectedSha,'SHA_MISMATCH','fixed payload hash mismatch',{expected:c.expectedSha,actual:digest});},'FINAL.hash');}catch(e){primary=recordFailure(e,'FINAL.hash');}
 const observation={kind:'native_bigint_epoch_observation_v1',rootPath:c.rootPath,physicalRoot:c.physicalRoot,filePath:c.filePath,realPath:p0Real,native7:p0,bytesRead:total.toString(),expectedBytes:c.bytes.toString(),expectedSha256:c.expectedSha,expectedNative7:c.baseline,sha256:digest??(total>0n?hasher.copy().digest('hex'):null),payloadComplete,readCalls,closeAttempted,expectedNativeMatched,observationOnly:true,sourceReady:false,ownershipVerified:false,publicationVerified:false,directoryOpening,directoryClosing,trace};
 const failures=[...(primary?[primary]:[]),...secondary,...(closeError?[closeError]:[]),...postClose];if(failures.length){const e=new AggregateError(failures.map(x=>x.error),'Native BigInt epoch failed; no retry or qualification',{cause:failures[0].error});e.code='NATIVE_EPOCH_FAILED';e.epochEvidence={firstFailure,primary:primary?{phase:primary.phase,error:errorEvidence(primary.error)}:null,secondary:secondary.map(x=>({phase:x.phase,error:errorEvidence(x.error)})),close:closeError?errorEvidence(closeError.error):null,postClose:postClose.map(x=>({phase:x.phase,error:errorEvidence(x.error)})),observation};throw e;}
 return {...observation,epochClosed:true,expectedHashMatched:true,expectedBytesMatched:true,content:c.collectBytes?Buffer.concat(chunks,Number(total)):null};
}
