// Negative tests only: never fabricate passed visual review or publish media.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
const fixtureRoot=path.resolve('tmp/physics_teacher_voice_full_dawu1_20261023/publication_negative_tests');
const source=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_20261023/module02/script.json','utf8'));
const baseline=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_full_dawu1_20261023/lesson01/source_hashes.json','utf8'));
const publicDir=path.join(path.dirname(source.sourceLessonPath),'教学视频');
const sourceNames=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function snapshot(){return {publicNames:(await fs.readdir(publicDir)).sort(),sources:await Promise.all(sourceNames.map(async n=>[n,sha(await fs.readFile(path.join(path.dirname(source.sourceLessonPath),n)))]))};}
const before=await snapshot(),results=[];
async function check(label,spec,baselineValue,pattern){
 const dir=path.join(fixtureRoot,label);await fs.mkdir(dir,{recursive:true});
 await fs.writeFile(path.join(dir,'script.json'),JSON.stringify(spec,null,2)+'\n');
 if(baselineValue)await fs.writeFile(path.join(dir,'source_hashes.json'),JSON.stringify(baselineValue,null,2)+'\n');
 const inputNames=(await fs.readdir(dir)).sort();
 const result=spawnSync(process.execPath,['tools/publish_physics_full_lesson_video.mjs',dir,'--dry-run'],{encoding:'utf8',windowsHide:true});
 const text=result.stdout+result.stderr;
 if(result.status===0||!pattern.test(text))throw Error(`${label}: wrong result ${text}`);
 if(JSON.stringify(inputNames)!==JSON.stringify((await fs.readdir(dir)).sort()))throw Error(`${label}: dry run wrote private files`);
 results.push({test:label,passed:true,expectedFailure:pattern.source,noOutputFilesCreated:true});
}
await check('module-is-not-full',source,null,/fullLesson must be true/);
await check('unsafe-stem',{...source,fullLesson:true,outputStem:'..\\outside'},null,/unsafe outputStem/);
await check('partial-page-scope',{...source,fullLesson:true,outputStem:'第01课_安全测试'},baseline,/scopePages must cover every original Markdown page/);
await check('changed-source-baseline',{...source,fullLesson:true,outputStem:'第01课_安全测试'}, {...baseline,'lesson.pdf':{...baseline['lesson.pdf'],sha256:'0'.repeat(64)}},/Original courseware changed/);
const allPages=Array.from({length:31},(_,i)=>i+1);
await check('missing-actual-video-review',{...source,fullLesson:true,outputStem:'第01课_安全测试',scopePages:allPages},baseline,/ENOENT/);
const after=await snapshot();if(JSON.stringify(before)!==JSON.stringify(after))throw Error('Public courseware or output listing changed during negative tests');
const output={passed:true,negativeTestsOnly:true,visualReviewFabricated:false,publicWrites:0,sourceHashesUnchanged:true,tests:results};
await fs.writeFile(path.join(fixtureRoot,'test_report.json'),JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output,null,2));
