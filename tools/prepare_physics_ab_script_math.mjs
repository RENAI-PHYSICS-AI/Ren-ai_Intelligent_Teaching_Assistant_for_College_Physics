import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/physics-script.cjs');
const sharp=require('sharp');
const input=process.argv[2],out=path.resolve('tmp/physics_ab_20261014/script_math');
await fs.mkdir(out,{recursive:true});
const data=JSON.parse(await fs.readFile(input,'utf8')),unique=new Set();
for(const lesson of data.lessons)for(const p of lesson.pages)for(const m of (p.question??'').matchAll(/\$\$\s*([\s\S]*?)\s*\$\$/g))unique.add(m[1].trim());
for(const formula of unique){
 const digest=crypto.createHash('sha256').update('physics-equation-svg-v2\0'+formula).digest('hex');
 const source=path.resolve('tmp/.physics-equation-cache',digest+'.svg');
 await sharp(source,{density:288}).png().toFile(path.join(out,digest+'.png'));
}
console.log(JSON.stringify({scriptMath:unique.size}));
