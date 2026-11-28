import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {assertNoActiveVisualHold,runStrictPublisher} from './full_physics_publication_gate.mjs';

test('visual hold rejects before publisher invocation, regardless of stale pass or malformed hold',async()=>{
 const work=await fs.mkdtemp(path.join(os.tmpdir(),'physics-visual-hold-'));
 await assertNoActiveVisualHold(work);
 await fs.writeFile(path.join(work,'visual_review_full.json'),'{"passed":true}');
 await assertNoActiveVisualHold(work);
 for(const content of ['{"passed":false,"unresolvedErrors":[{"page":1}]}','{}','invalid-json','']){
  await fs.writeFile(path.join(work,'visual_review_hold.json'),content);
  await assert.rejects(assertNoActiveVisualHold(work),/active visual hold blocks publication/);
  await assert.rejects(runStrictPublisher(work,{dryRun:true}),/active visual hold blocks publication/);
  await assert.rejects(runStrictPublisher(work,{dryRun:false}),/active visual hold blocks publication/);
 }
 // Test evidence intentionally remains recoverable in this unique OS-temp dir.
});
