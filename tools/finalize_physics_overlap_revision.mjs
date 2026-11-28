// Preserve existing package parts and validate/render the exact repaired bytes.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {FileBlob, PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {finalizePresentation} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';
process.env.RUNTIME_NODE_MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';

const args=process.argv.slice(2),get=(flag,otherwise=null)=>{const i=args.indexOf(flag);return i<0?otherwise:args[i+1];};
const course=get('--course'),only=get('--only');
const revision=get('--revision','r2');
if(!/^r\d+$/.test(revision))throw new Error('Unsafe revision');
const workspace=await fs.realpath(process.cwd());
const work=await fs.realpath('tmp/physics_overlap_pdf_20261018');
const skill='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations';
const python='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const baseline=JSON.parse(await fs.readFile(path.join(work,'baseline.json'),'utf8'));
const lessons=baseline.lessons.filter(l=>(!course||l.course===course)&&(!only||`${l.course}:${l.lessonNo}`===only));
if(!lessons.length)throw new Error('No matching lessons');
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const save=async(file,value)=>{await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(value,null,2)+'\n');};
const manifest={course:course||only||'all',lessons:[],errors:[]};
const manifestFile=path.join(work,`pptx_validation_${revision}_${course||only?.replace(':','_')||'all'}.json`);
for(const lesson of lessons){
  const key=`${lesson.course}:${lesson.lessonNo}`;
  try{
    const candidate=path.join(work,`candidates-${revision}`,lesson.directory,'lesson.pptx');
    const source=path.join(work,'baseline',lesson.directory,'lesson.pptx');
    const final=path.join(work,`validated-${revision}`,lesson.directory,'lesson.pptx');
    const qadir=path.join(work,`pptx_qa-${revision}`,lesson.directory);
    const receipt=path.join(qadir,'finalizer.json');
    await fs.mkdir(qadir,{recursive:true});
    await fs.mkdir(path.dirname(final),{recursive:true});
    const candidateHash=sha(await fs.readFile(candidate));
    if(!await fs.access(final).then(()=>true,()=>false)){
      console.log(JSON.stringify({key,phase:'finalize'}));
      // tmp is a managed junction outside the checkout. Its resolved task
      // build directory, not the checkout's unrelated realpath, bounds these
      // private candidates and validated copies.
      await finalizePresentation({workspaceDir:work,candidatePath:candidate,finalPath:final,
        pythonExecutable:python,integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
        layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
        explicitTotalSlideCount:lesson.slideCount,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],
        layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
        fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:source,referenceSha256:sha(await fs.readFile(source))},
        verifyArtifactToolImport:true,receiptPath:receipt});
    }
    const validated=JSON.parse(await fs.readFile(receipt,'utf8'));
    if(sha(await fs.readFile(final))!==candidateHash||validated.finalSha256!==candidateHash||validated.firstPartyImport?.passed!==true)throw new Error('Finalizer signature mismatch');
    const p=await PresentationFile.importPptx(await FileBlob.load(final));
    if(p.slides.items.length!==lesson.slideCount)throw new Error('Slide count differs');
    const inspection=await p.inspect({select:'$.slides[*]',include:['id','index','title','elements.id','elements.kind','elements.text','elements.alt','notes.text']});
    await fs.writeFile(path.join(qadir,'inspect.ndjson'),inspection.ndjson+'\n');
    const rendered=[];
    for(let index=0;index<p.slides.items.length;index++){
      const file=path.join(qadir,`slide-${String(index+1).padStart(2,'0')}.png`);
      // Resume only when a current image receipt binds it to these final bytes.
      const previousFile=path.join(qadir,`slide-${String(index+1).padStart(2,'0')}.json`);
      let record=await fs.readFile(previousFile,'utf8').then(JSON.parse,()=>null);
      if(!record||record.pptxSha256!==candidateHash||sha(await fs.readFile(file).catch(()=>Buffer.alloc(0)))!==record.sha256){
        const blob=await p.export({slide:p.slides.items[index],format:'png',scale:index+1===lesson.mediaPage?2:1});
        const bytes=Buffer.from(await blob.arrayBuffer());await fs.writeFile(file,bytes);
        record={page:index+1,path:file,sha256:sha(bytes),pptxSha256:candidateHash};
        await save(previousFile,record);
      }
      rendered.push(record);
    }
    const row={course:lesson.course,lessonNo:lesson.lessonNo,directory:lesson.directory,
      path:final,sha256:candidateHash,slideCount:lesson.slideCount,rendered,finalizerReceipt:receipt};
    manifest.lessons.push(row);await save(manifestFile,manifest);
    console.log(JSON.stringify({key,phase:'passed',slides:lesson.slideCount}));
  }catch(error){manifest.errors.push({key,error:error.stack||String(error)});await save(manifestFile,manifest);throw error;}
}
manifest.passed=manifest.errors.length===0&&manifest.lessons.length===lessons.length;await save(manifestFile,manifest);
