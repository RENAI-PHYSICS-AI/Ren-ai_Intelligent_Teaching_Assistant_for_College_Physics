// Private narration preparation only: no network and no public courseware writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root='tmp/physics_teacher_voice_full_dawu1_20261023';
const inventory=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_20261023/course_inventory.json','utf8'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const overrides={
  1:{
    9:[['先独立判断路程和位移，不提前展示参考答案。','先独立判断路程和位移。']],
    15:[['再让学生指回同一轨道位置，判断一周后的初末位置。','再回到同一轨道位置，判断一周后的初末位置。']],
    27:[['让学生分别说路程与初末位置差，换参考系问题另行口头判断。','请分别说明路程与初末位置差，再单独判断换参考系后的情形。']],
    19:[['−10 m和40 m及对应的0 s、5 s','负十米和四十米，以及对应的零秒、五秒']]
  },
  2:{
    6:[['指小球的释放位置与沿槽运动路径，再指右侧水计时装置。请学生比较t与2t两个时刻，不在图上预标4s或3s。','请看小球的释放位置、沿槽运动路径和右侧水计时装置。请比较同一段时间与其两倍时长所对应的两个时刻。']],
    7:[['指小球的释放位置与沿槽运动路径，再指右侧水计时装置。请学生比较t与2t两个时刻，不在图上预标4s或3s。','请看小球的释放位置、沿槽运动路径和右侧水计时装置，比较原时长与两倍时长对应的累计距离。'],['总距离四个s减去第一段的一个s，得到三个s','四倍的第一段距离减去第一段距离，得到第一段距离的三倍']],
    12:[['先说明向右为正，再分别指向给定的v与a箭头。请学生判断第一种情形，再自行把v改为负方向分析第二种情形。','先约定向右为正，观察给定的速度与加速度箭头。先判断第一种情形，再把速度改为负方向分析第二种情形。']],
    15:[['位置图的斜率大，表示速度分量的绝对值大','位置图的斜率绝对值大，表示速度分量的绝对值大']],
    18:[['讨论第三句话时，在同一时间区间比较图像信息，不先指出面积就是位移的结论。','讨论第三句话时，请在同一时间区间比较图像信息。']],
    25:[['这里g写的是重力加速度的大小','这里的重力加速度符号表示它的大小']],
    27:[['x等于二加三乘时间减时间平方','横坐标等于二加三乘时间减时间平方']],
    30:[['指上抛的初始方向与最高点。请学生分别写最高点瞬时速度和加速度，再用v与a的方向关系解释另一问。','请看上抛的初始方向与最高点。分别写最高点瞬时速度和加速度，再用速度与加速度的方向关系解释另一问。']]
  },
  3:{
    3:[['公式里v是非负的速率','公式中的速率是非负量']],
    7:[['沿斜面和平行法线选轴','平行斜面和垂直斜面选轴']],
    10:[['让学生自行画力并说出施力物体。不能把运动箭头当作力，也不能把重力和重力分力重复计入。','请自行画出力并说出施力物体。']],
    11:[['重力mg竖直向下，支持力N垂直斜面向外，滑动摩擦力f沿斜面向上','重力竖直向下，支持力垂直斜面向外，滑动摩擦力沿斜面向上']],
    14:[['后方是m一，前方是m二，外力F作用在前方物块上','后方物块的质量记为质量一，前方物块的质量记为质量二，给定外拉力作用在前方物块上']],
    15:[['整体水平方向外力是F，所以加速度等于F除以总质量m一加m二','整体水平方向只有给定外拉力，所以加速度等于外拉力除以两物块总质量'],['后方m一','后方物块'],['m一乘','后方物块质量乘'],['F减张力等于m二乘加速度','外拉力减张力等于前方物块质量乘加速度']],
    16:[['让学生比较稍后速度方向与现在的方向，再判断合力及速率加倍后的变化；图中不预画合力。','请比较稍后速度方向与现在的方向，再判断合力及速率加倍后的变化。']],
    23:[['加速度为g乘括号内的正弦三十度减零点二乘余弦三十度','加速度等于重力加速度大小，乘以括号中的三十度正弦减去零点二乘三十度余弦']],
    26:[['支持力减mg等于ma，所以向上加速时支持力为m乘g加a','支持力减重力等于质量乘加速度，所以向上加速时，支持力等于质量乘以重力加速度大小与向上加速度大小之和']],
    28:[['作用力与反作用力一问，请学生另说研究对象和施力对象。','作用力与反作用力这一问，请另行说明研究对象和施力对象。']]
  },
  4:{
    24:[['质量m的子弹以速度v射入初始静止、质量M的木块','子弹以给定速度射入初始静止的木块。子弹质量记为小写艾姆，木块质量记为大写艾姆']],
    25:[['初总动量是mv，末态总质量为m加M，共同速度记为V，所以V等于mv除以m加M。','初总动量是子弹质量乘子弹初速度，末态总质量为子弹与木块的质量之和。因此，共同速度等于子弹质量乘子弹初速度，再除以总质量。'],['初动能为二分之一mv平方','初动能为子弹质量乘初速度平方的一半']],
    27:[['当前页不显示参考答案。','先保留自己的判断，下一页再核对。']]
  },
  5:{18:[['30°倾角、5.0 m下滑长度','三十度倾角、五点零米下滑长度']]},
  6:{
    5:[['判断动量变化的规则在转动中仍是变化由作用决定','判断角动量变化的规则在转动中仍是变化由作用决定']],
    9:[['先做定性判断，不在图中给出两个转动惯量结果。','请先做定性判断。']],
    10:[['先做定性判断，不在图中给出两个转动惯量结果。','请核对两种轴对应的质量分布。']],
    15:[['指A、B两点及同一转轴，让学生区分角运动与线运动。图中不预画两点的速度或加速度，回答后再联系离轴距离。','请看同一刚体上的两个点及其共同转轴，区分角运动与线运动。先自行判断，再联系离轴距离解释。']],
    16:[['指A、B两点及同一转轴，让学生区分角运动与线运动。图中不预画两点的速度或加速度，回答后再联系离轴距离。','请看同一刚体上的两个点及其共同转轴，区分角运动与线运动，再联系离轴距离核对。']],
    18:[['不提前口报末角速度与动能','先自行计算末角速度与动能']],
    27:[['力的作用线通过转轴一问，要求学生说清力臂的定义。','关于力的作用线通过转轴这一问，请说明力臂的定义。']],
    28:[['力的作用线通过转轴一问，要求学生说清力臂的定义。','关于力的作用线通过转轴这一问，请说明力臂的定义。']]
  },
  7:{
    9:[['先指明参考轴和力的作用线，再指r与垂直距离，避免把r误当力臂。请学生解释同样大小的力为什么可能有不同效果。','先指明参考轴和力的作用线，再比较位矢长度与垂直距离，避免把位矢长度误当力臂。请解释同样大小的力为什么可能有不同效果。']],
    10:[['先指明参考轴和力的作用线，再指r与垂直距离，避免把r误当力臂。请学生解释同样大小的力为什么可能有不同效果。','先指明参考轴和力的作用线，再比较位矢长度与垂直距离，避免把位矢长度误当力臂。请解释同样大小的力为什么可能有不同效果。']]
  },
  8:{
    3:[['外力矩角冲量相对于所研究变化可忽略','外力矩的角冲量相对于系统角动量的特征尺度可忽略']],
    9:[['先预测I、ω和K的变化，不从图中读取结论。','请先预测转动惯量、角速度和转动动能的变化。']],
    10:[['先预测I、ω和K的变化，不从图中读取结论。','请分别核对转动惯量、角速度和转动动能的变化。']],
    17:[['不展示总惯量或速度结果','暂时保留总惯量与速度的计算结果']],
    21:[['转台惯量四点零，初以两弧度每秒转动','转台惯量四点零千克平方米，初以两弧度每秒转动'],['不报共同速度','暂时保留共同角速度的计算结果']],
    27:[['请学生另说内部做功如何影响动能。','请另外说明内部做功如何影响动能。']],
    28:[['请学生另说内部做功如何影响动能。','请另外说明内部做功如何影响动能。']]
  }
};
function normalize(raw,lesson,page,role){
 let s=raw;
 for(const [a,b] of overrides[lesson]?.[page]||[]) s=s.replaceAll(a,b);
 // These are prose references, not altered mathematical expressions.
 const replacements=[['πR','派乘以半径'],['2R','二乘以半径'],['半径为R','半径记为大写阿尔'],['负三i加四j','负三乘以横轴正向单位矢量，加四乘以纵轴正向单位矢量'],['O撇','欧撇'],['O','欧'],['x轴','横轴'],['y轴','纵轴'],['x分量','横向分量'],['y分量','纵向分量'],['x方向','横向'],['y方向','纵向'],['x、y、z','横、纵、竖三个方向'],['i、j、k','三个基底单位矢量'],['mg','质量乘重力加速度大小']];
 for(const [a,b] of replacements)s=s.replaceAll(a,b);
 if(lesson>1){
   const videoPhrases=[
    ['与旁边同学比较','自行比较两种判断'],['和同桌比较理由','检查自己的理由'],['向同桌解释','用自己的话解释'],['和同桌核对','自行核对'],['与同桌核对','自行核对'],['与同桌对照','自行对照'],['与同桌说明','用自己的话说明'],['与同桌各讲一句理由','逐一讲清理由'],
    ['与同伴核对','自行核对'],['向同伴核对','自行核对'],['向同伴解释','用自己的话解释'],['向同伴说明','用自己的话说明'],['向同伴检查','自行检查'],['和同伴检查','自行检查'],['与同伴检查','自行检查'],['与同伴比较','自行比较'],['给同伴讲理由','用自己的话讲理由'],['同桌各讲一次','分别复述一次'],['请同桌分别解释','请分别解释'],['请同桌互讲一次方法选择','请用自己的话解释方法选择'],
    ['先不翻到答案页','先保留独立判断'],['当前问题页','本页的问题'],['下一页才展示数值','继续观看下一页时再核对数值'],['此页只保留条件','先依据本页给定条件独立计算']
   ];
   for(const [a,b]of videoPhrases)s=s.replaceAll(a,b);
   // Arabic numerals appearing in prose are quantities/time, not problem IDs here.
   const digits='零一二三四五六七八九';
   function integer(v){const n=Number(v);if(n<10)return digits[n];if(n<20)return '十'+(n%10?digits[n%10]:'');if(n<100)return digits[Math.floor(n/10)]+'十'+(n%10?digits[n%10]:'');return String(v).split('').map(d=>digits[Number(d)]).join('');}
   s=s.replace(/\d+(?:\.\d+)?/g,n=>n.includes('.')?integer(n.split('.')[0])+'点'+n.split('.')[1].split('').map(d=>digits[Number(d)]).join(''):integer(n));
   if(role==='题目')s+='如果需要思考时间，可以暂停视频，先独立作答，再继续观看下一页核对。';
 }
 return s.replace(/\s+/g,' ').trim();
}
function split(s){
 const sentences=s.match(/[^。！？]+[。！？]?/gu)||[s];
 const pieces=[];let chunk='';
 for(const sentence of sentences){
   if(chunk.length+sentence.length>230&&chunk){pieces.push(chunk);chunk='';}
   if(sentence.length>240){
      const clauses=sentence.match(/[^，；：]+[，；：]?/gu)||[sentence];
      for(const c of clauses){if(chunk.length+c.length>230&&chunk){pieces.push(chunk);chunk='';}if(c.length>240)throw Error('Unsplittable sentence > 240');chunk+=c;}
   }else chunk+=sentence;
   if(chunk.length>=170){pieces.push(chunk);chunk='';}
 }
 if(chunk){if(pieces.length&&pieces.at(-1).length+chunk.length<=240)pieces[pieces.length-1]+=chunk;else pieces.push(chunk);}
 return pieces;
}
const requested=process.argv.slice(2).map(Number); if(!requested.length)throw Error('Explicit reviewed lesson numbers required');
for(const n of requested){
 const lesson=inventory.lessons.find(x=>x.course==='大学物理1'&&x.lesson_order===n);if(!lesson||n<1||n>8)throw Error('Out of scope');
 for(const [key,p]of Object.entries(lesson.source_paths)){if(['lesson_markdown','script_markdown'].includes(key)&&sha(await fs.readFile(p))!==lesson.source_sha256[key])throw Error('Source changed '+p);}
 let reused=[];
 if(n===1){for(const dir of ['module01','module02'])reused.push(...JSON.parse(await fs.readFile(`tmp/physics_teacher_voice_20261023/${dir}/script.json`,'utf8')).segments);}
 const segments=[],reviews=[];
 for(const p of lesson.pages){
   const old=reused.filter(s=>s.page===p.page_number);
   const speech=normalize(p.narration_text,n,p.page_number,p.role);
   const chunks=old.length?old:split(speech).map((spokenText,i)=>({id:`p${String(p.page_number).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`,page:p.page_number,title:p.title,spokenText,captionText:spokenText}));
   for(const s of chunks)segments.push({...s,sourceNarrationSha256:p.narration_sha256});
   reviews.push({page:p.page_number,title:p.title,role:p.role,sourceNarrationSha256:p.narration_sha256,reviewed:true,reviewMethod:'Source narration read page by page; spoken rendering checked against original physics meaning and question/answer boundaries.',segmentIds:chunks.map(s=>s.id),approvedModuleTextReused:old.length>0,changes:old.length?['Reused approved module narration exactly; source meaning was reviewed in original module.']:['Preserved teaching content and page boundary; normalized explicit symbol references to spoken Chinese.',...(p.role==='题目'&&n>1?['Added explicit pause-video cue before the separate answer page; no answer added to the question page.']:[]),...(overrides[n]?.[p.page_number]||[]).map(([a,b])=>`${a} → ${b}`)],unresolvedErrors:[]});
 }
 const spec={course:'大学物理1',lessonNo:n,moduleTitle:lesson.title,outputStem:`第${String(n).padStart(2,'0')}课_${lesson.title}`,sourceLessonPath:lesson.source_paths.lesson_markdown,sourceTranscriptPath:lesson.source_paths.script_markdown,scopePages:lesson.pages.map(x=>x.page_number),fullLesson:true,scopeDescription:'全课逐页口播；沿用原课次与页序，题目与参考答案各自独立。九十分钟课堂配时包含活动，不等同于连续口播时长。',segments};
 const errors=[];if(spec.scopePages.length!==new Set(segments.map(s=>s.page)).size)errors.push('Page coverage mismatch');
 for(const s of segments){if(s.spokenText.length>240)errors.push(`Too long ${s.id}`);if(/不提前展示参考答案|让学生|教师操作/.test(s.spokenText))errors.push(`Teacher/editor instruction ${s.id}`);if(n>1&&/[A-Za-zα-ωΑ-Ω°−×÷_\\^]/.test(s.spokenText))errors.push(`Literal formula residue ${s.id}`);}
 if(errors.length)throw Error(errors.join('\n'));
 const dir=path.join(root,`lesson${String(n).padStart(2,'0')}`);await fs.mkdir(dir,{recursive:true});
 // Prepared specs become immutable once production starts.
 try{await fs.access(path.join(dir,'voice_state.json'));throw Error('Production checkpoint exists; refusing spec rewrite '+dir);}catch(e){if(e.code!=='ENOENT')throw e;}
 await fs.writeFile(path.join(dir,'script.json'),JSON.stringify(spec,null,2)+'\n');
 await fs.writeFile(path.join(dir,'narration_review.json'),JSON.stringify({course:spec.course,lessonNo:n,sourceSha256:lesson.source_sha256,expectedPages:spec.scopePages,coveredPages:[...new Set(segments.map(s=>s.page))],pageCount:reviews.length,segmentCount:segments.length,maximumSegmentCharacters:Math.max(...segments.map(s=>s.spokenText.length)),allPagesReviewed:true,questionAnswerPageBoundariesPreserved:true,privateOutputsOnly:true,remoteTtsCalls:0,unresolvedErrors:errors,pages:reviews},null,2)+'\n');
 console.log(JSON.stringify({lesson:n,pages:reviews.length,segments:segments.length,reused:reused.length,dir}));
}
