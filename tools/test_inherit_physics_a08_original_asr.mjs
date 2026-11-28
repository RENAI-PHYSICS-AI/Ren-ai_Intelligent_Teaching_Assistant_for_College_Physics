// Invalid invocations reject before reading any materials or creating outputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {main,requireExactCopiedBytes} from './inherit_physics_a08_original_asr.mjs';
for(const args of [[],['--publish'],['--create-certificate','--course=dawua'],['--root=foreign'],['--inspect','--inspect'],['--retry']]){
 test('rejects '+JSON.stringify(args),async()=>assert.rejects(main(args),/one explicit fixed mode/u));
}
test('same copied bytes pass',()=>assert.equal(requireExactCopiedBytes(Buffer.from('copied'),Buffer.from('copied')),true));
test('late modified, truncated or non-buffer import output rejects',()=>{
 for(const value of [Buffer.from('changed'),Buffer.from('copie'),'copied',null])assert.throws(()=>requireExactCopiedBytes(value,Buffer.from('copied')),/actual imported bytes differ/u);
});
