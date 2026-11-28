import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),work=path.join(root,'tmp/physics_scene_20261012');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const save=async(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n');
const plan=await read(path.join(work,'revision_plan.json')),stage=plan.stage;
const report=await read(path.join(work,'audit_report.json'));
if(report.mode!=='complete'||!report.passed)throw new Error('Complete successful audit is required before final metadata');
const m=await read(path.join(stage,'manifest.json'));
const previous=await read(path.join(plan.target,'manifest.json'));
const timestamp=new Date().toISOString();
const visuals=m.artifacts.flatMap(a=>a.visuals.map(v=>({course:a.course,lessonNo:a.lessonNo,lessonTitle:a.title,...v})));
const changedPages=plan.updates.reduce((n,u)=>n+u.pages.length,0);
const newAssets=plan.updates.flatMap(u=>u.addedAssets);
const questionScenes=m.artifacts.reduce((n,a)=>n+a.visuals.filter(v=>a.pageRoles[v.slide-1]?.label==='题目').length,0);
const definitions=[
 ['scene-semicircle','两条路径比较','同一A、B间的半圆弧与直径，统一深蓝/青/金配色；只画已知路径，不标路程值或位移结论。'],
 ['scene-friction-scenes','传送带与纯滚动','上下两幅：运动传送带上的物块、向右纯滚动的轮子；仅给已知运动方向，不画摩擦力及功的结论。'],
 ['scene-skaters','滑冰者相互推开','俯视示意推开前后两名滑冰者，以虚线圈示整体系统；不预设质量或速度相等，不写守恒结论。'],
 ['scene-explosion','运动物体爆炸','完整运动物体与爆炸后碎片，以虚线圈示完整系统；不画碎片速度结果，不假设总动量为零。'],
 ['scene-door','开门的力臂','俯视门扇、固定铰链、两个备选施力点与等大力；不画力矩大小结论。'],
 ['scene-equal-length-pendulums','单摆的小角度条件','两根等长单摆，分别标5°与40°、L；悬点/竖直线/摆线符合几何关系，不标简谐近似结论。'],
 ['scene-independent','独立光源','两个独立光源同频率，光束通往公共空白屏；不预绘稳定干涉图样或相干性结论。'],
 ['scene-one-slit-covered','双缝遮挡','双缝装置中仅一缝被遮挡，另一缝开放，观察屏留空；不预绘图样或强度结论。'],
 ['scene-eleven-fringes','条纹间距计数','严格11条等间隔线，编号1至11，第1至2条间距2.0mm，全跨度记L=?；不标10个间隔或20mm答案。'],
 ['scene-newton','牛顿环和劈尖装置','平凸透镜凸面接触平板与空气劈尖的截面，仅装置、接触和膜厚几何；不画中心明暗或半波损失结论。'],
 ['scene-same-endpoint-pv','同起终态的不同过程','p-V坐标中同A、B两个过程路径，仅方向和条件；不填面积、功热数值或结论。'],
];
const added=new Set(newAssets);
const generated=visuals.filter(v=>added.has(v.file)&&/\.png$/i.test(v.file));
const grouped=new Map();
for(const v of generated){
 const current=grouped.get(v.file)??{file:v.file,sha256:v.sha256,course:v.course,lessonNo:v.lessonNo,pages:[],declaration:'AI生成教学示意图，非参考PPT截图、非实物照片；几何比例不可用于定量测量。'};
 current.pages.push(v.slide);grouped.set(v.file,current);
}
for(const v of grouped.values()){
 const file=path.basename(v.file);
 const entry=definitions.find(([prefix])=>file.startsWith(prefix));
 v.topic=entry?.[1]??file;
 v.drawingRequirements=entry?.[2]??'根据题目已知条件生成统一深蓝/青/金配色的物理情景图，不含答案。';
 v.generationMethod='Built-in image generation; selection checked visually and then embedded as an independent image.';
}
await save(path.join(stage,'情景图配图记录.json'),{schemaVersion:1,updatedAt:timestamp,scope:'本次新增PNG配图的教学要求与使用位置；SVG为既有矢量图的安全编辑/复用，详见视觉素材来源。',generatedImages:[...grouped.values()],definitions:definitions.map(([prefix,topic,drawingRequirements])=>({prefix,topic,drawingRequirements}))});
await save(path.join(stage,'视觉素材来源.json'),{schemaVersion:2,generatedAt:timestamp,visualCount:visuals.length,uniqueCount:new Set(visuals.map(v=>v.file)).size,definition:'visualCount为课件中实际图片引用次数，uniqueCount按相对文件路径去重；不含独立公式。',visuals});
const summary={lessons:32,slides:967,changedPages,additionalTypographyPages:report.checks.typographyExplicitlyReviewed??0,addedAssets:newAssets.length,visualPlacements:visuals.length,uniqueVisualFiles:new Set(visuals.map(v=>v.file)).size,questionPagesWithScenes:questionScenes,questions:207,answers:207,durationMinutesPerLesson:90};
m.sceneRevision={...m.sceneRevision,...summary,addedVisualPlacements:visuals.length-previous.artifacts.reduce((n,a)=>n+a.visuals.length,0),completedAt:timestamp};await save(path.join(stage,'manifest.json'),m);
const reviews={};for(const f of ['qa_course1_scenes.json','qa_course2_scenes.json','qa_course1_svg.json','qa_course1_crosscheck.json','qa_course1_formula_regression.json','qa_transcript_pdf_scenes.json','qa_final_course1_scenes.json','qa_final_course2_scenes.json','qa_scene_regression.json','qa_expected_typography_changes.json','qa_isolated_pdf_answers.json']){
 const p=path.join(work,f);try{reviews[f]=await read(p);}catch(e){if(e.code!=='ENOENT')throw e;}
}
const oldReport=await read(path.join(stage,'课件检查报告.json'));
await save(path.join(stage,'课件检查报告.json'),{checkedAt:timestamp,passed:true,summary,checks:report.checks,finalPptxRender:{decks:32,slides:967,renderer:report.renderer},regressionInterpretation:'原始像素比较报告保留所有差异，不抹去诊断结果。场景修改之外的正文上下标差异，须通过单独的源文、结构和逐张目视审查；其他页面保持原阈值。本报告checks记录最终通过的覆盖量。',visualReviews:reviews,previousHistoryRevision:{checkedAt:oldReport.checkedAt,summary:oldReport.summary},limitations:report.limitations});
const build=await read(path.join(stage,'build-report.json'));build.sceneRevision={status:'success',finishedAt:timestamp,...summary,checks:report.checks,originalBuildRecordPreserved:true};await save(path.join(stage,'build-report.json'),build);
let md=await fs.readFile(path.join(stage,'README.md'),'utf8');
md=md.replace(/本目录包含32次课[^\r\n]+/,`本目录包含32次课，共967页课件。每次课为2课时、90分钟，提供PowerPoint、UTF-8 Markdown及16:9 PDF，并配有逐页教师逐字稿。全套现有${visuals.length}处教学图示引用（${new Set(visuals.map(v=>v.file)).size}个独立图文件），包括原有历史背景配图。`);
md=md.replace('- 原有SVG图和LaTeX公式源继续保留，新增历史场景为独立PNG图像。图片统一配色，不使用参考课件整页截图。','- 原有SVG图和LaTeX公式源继续保留。此次系统补齐情景、装置、读图及建模配图；新图与原图统一配色，不使用参考课件整页截图。');
md=md.replace(/- manifest\.json记录[^\r\n]+/,'- manifest.json记录当前页数、计时与文件信息。build-report.json保留原构建记录，sceneRevision为本次修订摘要；课件检查报告.json记录当前32套课件的检查结果。');
md=md.replace('历史配图的提示词与声明见“历史背景配图记录.json”，完整视觉素材记录见“视觉素材来源.json”。','历史配图的提示词与声明见“历史背景配图记录.json”；本次情景图要求与使用位置见“情景图配图记录.json”，完整视觉素材记录见“视觉素材来源.json”。');
md=md.replace('[历史背景补充说明（教师备课）](<历史背景补充说明.md>)','[历史背景补充说明（教师备课）](<历史背景补充说明.md>) / [本次情景图修订说明](<情景图修订说明.md>)');
await fs.writeFile(path.join(stage,'README.md'),md);
const pptxIndexFile=path.join(stage,'PowerPoint课件索引.md');
let pptxIndex=await fs.readFile(pptxIndexFile,'utf8');
pptxIndex=pptxIndex.replace('标题和正文为可编辑文本。原有图景及公式为独立矢量图对象，新增历史场景为独立PNG图像，均未采用整页课件截图。各课assets目录保留相应素材。',`标题和正文为可编辑文本。图景及公式为独立矢量图或PNG图像，均未采用整页课件截图。各课assets目录保留相应素材。本次系统补齐情景、装置和读图配图，全套有${visuals.length}处图示引用，${questionScenes}页问题页含对应情景图。`);
pptxIndex=pptxIndex.replace('本次增加16个历史主题，','保留16个历史主题，');
pptxIndex=pptxIndex.replace('## 大学物理1','本次修订内容见[情景图修订说明](<情景图修订说明.md>)。问题页仅给条件；下一页保留同一题目并给参考答案。\n\n## 大学物理1');
await fs.writeFile(pptxIndexFile,pptxIndex);
const teacherIndexFile=path.join(stage,'教师逐字稿索引.md');
let teacherIndex=await fs.readFile(teacherIndexFile,'utf8');
teacherIndex=teacherIndex.replace('历史背景、课堂提问与讲评均已纳入相应页序和计时。','历史背景、物理情景图的指图引导、课堂提问与讲评均已纳入相应页序和计时。');
await fs.writeFile(teacherIndexFile,teacherIndex);
await fs.writeFile(path.join(stage,'情景图修订说明.md'),`# 情景图修订说明\n\n已系统检查大学物理1、大学物理2共32次课、967页。此次修改${changedPages}页，新增${newAssets.length}个配图资产，保持每次课90分钟与原有课件页数不变。\n\n- 对物体运动、受力、实验装置、几何关系等具体情景补图；纯概念辨析不强制加装饰图。\n- 题目图只显示已知条件和观察对象，不提前标出待求量、结果箭头或结论；下一页保留完整题目并提供参考答案。\n- “同伴审图”统一改为“看图讨论”；保留原有同伴讨论活动。\n- 逐字稿同步增加指图与读图引导，并写入PowerPoint备注。\n- 教材作业、历史模块及原始资产保留；没有添加可见来源行或重复图内标题。\n- 全部课件重新生成Markdown、PDF和PowerPoint，逐字稿同步生成Markdown及PDF。\n\n全套有${visuals.length}处教学图示引用、${questionScenes}页带图问题页。新增PNG为AI教学示意，不作为历史照片、实物复原或定量读数依据。\n\n检查包括源文件/题答配对/计时/公式与图像解码、32套最终PowerPoint的导入与逐页渲染、967页备注与逐字稿一致性。实际Microsoft PowerPoint应用打开检查未执行，不能将导入渲染视为本机Office实测。\n`);
console.log(JSON.stringify({phase:'metadata',...summary,generatedPngFiles:grouped.size}));
