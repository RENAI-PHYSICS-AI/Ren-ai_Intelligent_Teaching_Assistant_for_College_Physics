// Source-only regression; no production factory, file writer or ASR entry.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const old=await fs.readFile('tools/inherit_physics_a08_original_asr.mjs');
assert.equal(hash(old),'0b11bb8432961088e8d8a3686777f2d2c1d53c2f77e5924f9203b5a0e1cf1741');
const text=await fs.readFile('tools/inherit_physics_a08_original_asr_v2.mjs','utf8');
assert(text.includes("import {createA08AsrInheritance as createAsrInheritance,verifyA08AsrInheritance as verifyAsrInheritance,ASR_INHERITANCE_NAME} from './physics_a08_asr_junction_inheritance.mjs';"));
const pin=text.match(/ 'physics_a08_asr_junction_inheritance\.mjs':'([0-9a-f]{64})',/u);
assert(pin,'exact reviewed new bridge hash required; pending draft refuses');
assert.equal(pin[1],hash(await fs.readFile('tools/physics_a08_asr_junction_inheritance.mjs')));
const reversed=text.replace('// A08 V2 certificate writer: same exact local import, separate narrowly pinned junction bridge.','// Fixed A08 certificate writer around the unchanged read-only evidence bridge.')
 .replace("import {createA08AsrInheritance as createAsrInheritance,verifyA08AsrInheritance as verifyAsrInheritance,ASR_INHERITANCE_NAME} from './physics_a08_asr_junction_inheritance.mjs';","import {createAsrInheritance,verifyAsrInheritance,ASR_INHERITANCE_NAME} from './physics_layout_asr_inheritance.mjs';")
 .replace(/ 'physics_a08_asr_junction_inheritance\.mjs':'[0-9a-f]{64}',\n/u,'');
assert.equal(reversed,old.toString('utf8'));
console.log(JSON.stringify({passed:true,sourceAssertions:5,originalUnchanged:true,onlyImportAndFixedBridgePinChanged:true,actualFactories:0,actualEntryCalls:0,productionWrites:0}));
