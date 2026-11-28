import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {exactChild,materialFiles,independentCopy,SCOPE,main} from './stage_physics_ab_remaining_layout.mjs';

test('fixed scope is unique A05-A20 then B01-B20 only',()=>{
 assert.equal(SCOPE.length,36);
 assert.equal(new Set(SCOPE.map(x=>`${x.courseId}-${x.lessonNo}`)).size,36);
 assert.deepEqual(SCOPE.slice(0,16),Array.from({length:16},(_,i)=>({courseId:'dawua',lessonNo:i+5})));
 assert.deepEqual(SCOPE.slice(16),Array.from({length:20},(_,i)=>({courseId:'dawub',lessonNo:i+1})));
});
test('main refuses arguments before reading production',async()=>{
 await assert.rejects(main(['--unsafe=anything']),/accepts no arguments/);
});
test('child creation rejects unsafe targets',async()=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout36-safety-'));
 for(const relative of ['', '..','sub/../elsewhere','sub\\..\\elsewhere',path.resolve(base,'absolute')])await assert.rejects(exactChild(base,relative),/unsafe/);
 const result=await exactChild(base,path.join('one','two'));
 assert.equal(await fs.realpath(result),path.join(await fs.realpath(base),'one','two'));
});
test('directory alias is rejected rather than followed',async()=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout36-alias-'));
 const outside=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout36-outside-'));
 await fs.symlink(outside,path.join(base,'alias'),process.platform==='win32'?'junction':'dir');
 await assert.rejects(exactChild(base,path.join('alias','nested')),/realpath differs/);
 assert.deepEqual(await fs.readdir(outside),[]);
});
test('material alias refuses any closure snapshot',async()=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout36-material-'));
 const outside=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout36-material-out-'));
 await fs.symlink(outside,path.join(base,'assets'),process.platform==='win32'?'junction':'dir');
 await assert.rejects(materialFiles(base),/alias/);
});
test('independent copy preserves closure and refuses reuse or drift',async()=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout36-copy-'));
 const source=await exactChild(base,'source');
 await fs.mkdir(path.join(source,'assets'));
 await fs.writeFile(path.join(source,'lesson.txt'),'test source unchanged',{flag:'wx'});
 await fs.writeFile(path.join(source,'assets','diagram.txt'),'test asset unchanged',{flag:'wx'});
 const expected=await materialFiles(source),dest=path.join(base,'copy');
 await independentCopy(source,dest,expected,base);
 assert.deepEqual(await materialFiles(dest),expected);
 for(const r of expected)assert.equal((await fs.lstat(path.join(dest,r.relative))).nlink,1);
 await assert.rejects(independentCopy(source,dest,expected,base),/never overwrite/);
 const bad=expected.map(r=>({...r,sha256:'0'.repeat(64)}));
 await assert.rejects(independentCopy(source,path.join(base,'bad'),bad,base),/source changed/);
 assert.deepEqual(await materialFiles(source),expected);
});
