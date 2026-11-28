// Pure fixtures only. Does not call inspection, backup, or filesystem helpers.
import assert from 'node:assert/strict';
import path from 'node:path';
import {CORE_NAMES,PUBLIC_ROOT} from './full_physics_production_plan.mjs';
import {MATERIAL_ROOT,LAYOUT_ROOT,PDF_SHAS,parseArgs,validateRelative,copyPaths,validateReceipt} from './stage_physics_complete_diagrams_materials.mjs';
const h='a'.repeat(64),tool=path.resolve('tools/stage_physics_complete_diagrams_materials.mjs');
let count=0;
const yes=f=>{f();count++;},no=f=>{assert.throws(f);count++;};
yes(()=>assert.equal(parseArgs([]),'--inspect'));
for(const mode of ['--inspect','--stage','--verify'])yes(()=>assert.equal(parseArgs([mode]),mode));
for(const args of [['--root=x'],['--stage','--stage'],['--force'],['--overwrite'],['--authoring-authorized']])no(()=>parseArgs(args));
for(const rel of ['lesson.pdf','assets/page-17.svg'])yes(()=>assert.equal(validateRelative(rel),rel));
for(const rel of ['', '../lesson.pdf','assets/../lesson.pdf','/lesson.pdf','D:/lesson.pdf','assets//x','assets/%2e%2e/x','assets/a:b','assets\n/x'])no(()=>validateRelative(rel));
no(()=>copyPaths(3,'lesson.pdf'));no(()=>copyPaths(2,'a.mp4',true));no(()=>copyPaths(1,'dir/a.mp4',true));
yes(()=>assert.equal(copyPaths(2,'assets/page-17.svg').backup,path.join(MATERIAL_ROOT,'backups/A02/materials/assets/page-17.svg')));
function fixture(){const r={schemaVersion:1,kind:'a01_a02_a04_complete_diagrams_current_dual_backup',materialRoot:MATERIAL_ROOT,stageTool:{path:tool,sha256:h},canonicalFilesChanged:false,reviewApprovalsCreated:false,workerOrTtsStarted:false,
  lessons:[1,2,4].map(n=>{const sourceDirectory=path.join(PUBLIC_ROOT,'大学物理A和B/大学物理A',String(n).padStart(2,'0')+'_fixed');const row=(relative,pub=false)=>({relative,path:path.join(sourceDirectory,pub?'教学视频':'',relative),sha256:relative==='lesson.pdf'?PDF_SHAS[n]:h,bytes:10,...copyPaths(n,relative,pub)});return {courseId:'dawua',lessonNo:n,sourceDirectory,currentPdfSha256:PDF_SHAS[n],materials:[...CORE_NAMES,'assets/a.svg'].sort().map(r=>row(r)),publicDeliverables:n===2?[]:['a.mp4','b.wav','c.srt','d.md','e.md'].map(r=>row(r,true))};}),
  protectedFiles:Array.from({length:31},(_,n)=>({path:path.resolve('tmp',String(n)+'.json'),sha256:h,bytes:1}))};for(const [i,n]of [1,4].entries()){const p=path.join(LAYOUT_ROOT,'dawua','lesson'+String(n).padStart(2,'0'),'full_publication_receipt.json');r.lessons.find(l=>l.lessonNo===n).publicationReceipt={path:p,sha256:h};r.protectedFiles[i]={path:p,sha256:h,bytes:1};}return r;}
yes(()=>validateReceipt(fixture()));
const bad=f=>no(()=>{const r=fixture();f(r);validateReceipt(r);});
bad(r=>r.kind='other');bad(r=>r.canonicalFilesChanged=true);bad(r=>r.reviewApprovalsCreated=true);bad(r=>r.workerOrTtsStarted=true);
bad(r=>r.materialRoot=path.resolve('tmp/other'));bad(r=>r.stageTool.path=path.resolve('tools/other.mjs'));bad(r=>r.stageTool.sha256='');
bad(r=>r.lessons.reverse());bad(r=>r.lessons[0].lessonNo=3);bad(r=>r.lessons[0].courseId='dawub');bad(r=>r.lessons[1].currentPdfSha256=h);
bad(r=>r.lessons[0].sourceDirectory=path.join(PUBLIC_ROOT,'大学物理A和B/大学物理B/01_fixed'));
bad(r=>r.lessons[0].materials.push(r.lessons[0].materials[0]));bad(r=>r.lessons[1].materials.splice(1,1));
bad(r=>r.lessons[0].materials.find(f=>f.relative==='lesson.pdf').sha256=h);
bad(r=>r.lessons[0].materials[0].backup=r.lessons[0].materials[0].staging);
bad(r=>r.lessons[0].materials[0].path=path.resolve('tmp/foreign'));
bad(r=>r.lessons[0].materials[0].bytes=0);bad(r=>r.lessons[0].materials[0].sha256='A'.repeat(64));
bad(r=>r.lessons[1].publicDeliverables=r.lessons[0].publicDeliverables);
bad(r=>r.lessons[0].publicDeliverables.pop());bad(r=>r.protectedFiles=[]);bad(r=>r.protectedFiles.push(r.protectedFiles[0]));
bad(r=>r.protectedFiles[0].path='relative');bad(r=>r.protectedFiles[0].sha256='bad');
bad(r=>delete r.lessons[0].publicationReceipt);bad(r=>r.lessons[1].publicationReceipt=r.lessons[0].publicationReceipt);bad(r=>r.lessons[0].publicationReceipt.sha256='b'.repeat(64));
console.log(JSON.stringify({pureTestsPassed:count,actualInspectCalls:0,actualCopyCalls:0,actualPublicOrSourceWrites:0}));
