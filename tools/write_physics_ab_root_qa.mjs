import fs from 'node:fs/promises';
import path from 'node:path';
const work=path.resolve('tmp/physics_ab_20261014');
const folders={14:'14_能量均分与理想气体内能',15:'15_麦克斯韦速率分布',19:'19_黑体辐射与光电效应',20:'20_康普顿效应与玻尔氢原子'};
const records=Object.entries(folders).map(([n,dir])=>({course:'大学物理B',lessonNo:+n,viewedPages:Array.from({length:n==='14'?23:n==='15'?26:30},(_,i)=>i+1),method:'Each source PNG viewed individually in full page by root',directory:dir}));
await fs.writeFile(path.join(work,'qa_visual_root_b14_15_19_20.json'),JSON.stringify({method:'Individual full-size source review followed by corrected-page regressions',totalPages:109,lessons:records,correctionsRechecked:['B14 no heat-capacity formula and nonlinear triatomic figure','B19 ultraviolet discrepancy, photocurrent and stopping voltage graphs','B20 consistent scattering-angle label and 90-degree question figure','A3 arc-length sign','A4 conveyor scene','A5 impulse notation','A7 subscript','A8/9 origin marker','A11 midpoint','A12 Gaussian boundary markers','A14 orientation and filled dielectric','A15 helix tangent','A16 wire and arc geometry','A17 current/loop rotation','A18 piecewise symmetry','A19 fixed magnetic-field direction','B17/18 refrigerator input-power sign and temperature condition']},null,2)+'\n');
console.log(JSON.stringify({rootReviewedPages:109}));
