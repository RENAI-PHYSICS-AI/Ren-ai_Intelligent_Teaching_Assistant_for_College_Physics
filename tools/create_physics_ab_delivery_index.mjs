import fs from 'node:fs/promises';
import path from 'node:path';
const stage=path.resolve('output/大学物理AB课件_20261014');
const m=JSON.parse(await fs.readFile(path.join(stage,'manifest.json'),'utf8'));
const out=['# 大学物理A/B课件索引','','大学物理A、B各20次课、40学时；每次2学时、90分钟。章节顺序按教学日历通用模板，不使用模板学年。','','每课提供Markdown、PDF、PowerPoint以及独立教师逐字稿。PowerPoint每页的备注已放入对应逐字稿；使用演讲者视图可查看。题目页与答案页分开，答案页保留题目。','','大学物理B第3周空白的4学时，按已确认的安排用于第13周“12.1量子论的出现”。',''];
for(const course of ['大学物理A','大学物理B']){out.push(`## ${course}`,'','| 次课 | 日历周 | 内容 | 课件 | 逐字稿 |','| --- | --- | --- | --- | --- |');for(const a of m.artifacts.filter(a=>a.course===course).sort((a,b)=>a.lessonNo-b.lessonNo)){const p=a.directory;out.push(`| ${String(a.lessonNo).padStart(2,'0')} | ${a.week} | ${a.title}（${a.chapter}） | [PPT](${p}/lesson.pptx) · [PDF](${p}/lesson.pdf) · [Markdown](${p}/lesson.md) | [PDF](${p}/逐字稿.pdf) · [Markdown](${p}/逐字稿.md) |`);}out.push('');}
out.push('## 使用说明','','作业依据祝之光《物理学》第五版布置，课末列出复习章节、必做及选做题。教师可根据学生基础调整题量。课件中的情景图用于表达模型、方向和几何关系；未声明比例的示意图不用于量取数据。','','原大学物理1/2集中在同级“大学物理1和2”文件夹，原文件内容保持不变。');
await fs.writeFile(path.join(stage,'大学物理AB课件索引.md'),out.join('\n')+'\n');
await fs.writeFile(path.join(stage,'README.md'),['# 大学物理教学课件','','- [大学物理A/B课件与逐字稿索引](大学物理AB课件索引.md)','- 大学物理A：20次课，40学时','- 大学物理B：20次课，40学时','- 大学物理1和2：原两套课件集中保存，未删除原文件','','每次课2学时、90分钟。A/B按教学日历章节顺序编排；日历学年视为通用模板信息。B第3周空白4学时已用于第13周量子论。','','打开各课lesson.pptx即可授课，逐字稿在备注中；lesson.pdf用于投影/分发，lesson.md用于后续维护。',''].join('\n'));
console.log(JSON.stringify({lessons:m.artifacts.length,slides:m.totalSlides,index:'大学物理AB课件索引.md'}));
