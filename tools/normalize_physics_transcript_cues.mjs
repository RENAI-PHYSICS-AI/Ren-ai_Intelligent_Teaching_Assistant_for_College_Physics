import fs from 'node:fs/promises';
import path from 'node:path';
const dir=process.argv[2];
const changes=[];
for(const group of ['c1_01_08','c1_09_16','c2_01_08','c2_09_16']){
  const input=JSON.parse(await fs.readFile(path.join(dir,group+'_inputs.json'),'utf8'));
  const file=path.join(dir,group+'_narration.json');
  const authored=JSON.parse(await fs.readFile(file,'utf8'));
  let changed=false;
  for(const lesson of authored.lessons){
    const source=input.lessons.find(x=>x.course===lesson.course&&x.lessonNo===lesson.lessonNo);
    for(const page of lesson.pages){
      const original=source.pages.find(x=>x.page===page.page);
      if(original.minutes!==2||original.role!=='题目')continue;
      const matches=[...page.cue.matchAll(/(\d+)\s*秒/g)];
      if(matches.length!==2||matches[0][1]==='45'&&matches[1][1]==='25')continue;
      const before=page.cue;
      let occurrence=0;
      page.cue=page.cue.replace(/(\d+)(\s*秒)/g,(_,n,unit)=>[45,25][occurrence++]+unit);
      changes.push({course:lesson.course,lessonNo:lesson.lessonNo,page:page.page,before,after:page.cue});
      changed=true;
    }
  }
  if(changed)await fs.writeFile(file,JSON.stringify(authored,null,2)+'\n','utf8');
}
await fs.writeFile(path.join(dir,'cue_timing_adjustments.json'),JSON.stringify({rule:'Two-minute paired activities: 45s individual + 25s partner; 50s reserved for spoken introduction and feedback.',changes},null,2)+'\n');
console.log(JSON.stringify({adjustedPages:changes.length}));
