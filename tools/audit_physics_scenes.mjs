#!/usr/bin/env node
// Read-only source/package audit. The sole output is the private audit report.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const options={work:path.join(root,'tmp/physics_scene_20261012'),'no-pptx':false,'no-render':false};
const args=process.argv.slice(2);
for(let i=0;i<args.length;i++){
  const name=args[i].replace(/^--/,'');
  if(['no-pptx','no-render'].includes(name))options[name]=true;
  else if(['work','python','render-audit'].includes(name)&&args[i+1])options[name]=args[++i];
  else throw new Error('Unknown/incomplete argument: '+args[i]);
}
const work=path.resolve(options.work),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const slash=p=>p.replaceAll('\\','/'),lf=s=>s.replace(/^\uFEFF/u,'').replace(/\r\n?/g,'\n'),key=a=>`${a.course}:${a.lessonNo}`;
const expectedTarget=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
const expectedStage=path.join(root,'output/大学物理课件_情景图修订_20261012');
const evidenceFiles={},read=async file=>{const b=await fs.readFile(file);evidenceFiles[path.resolve(file)]=sha(b);return b;};
const json=async file=>JSON.parse(lf((await read(file)).toString('utf8')));
const hash=async file=>sha(await fs.readFile(file));
const report={schemaVersion:'physics-scenes-audit.v1',auditedAt:new Date().toISOString(),
  mode:options['no-pptx']?'non-pptx':options['no-render']?'package-only':'complete',errors:[],warnings:[],checks:{},lessons:[],
  limitations:['Automated checks cannot prove the scientific correctness or answer-free nature of diagram pixels; independent full-size visual review remains required.','Final PPTX rendering uses the recorded renderer, not an unperformed native PowerPoint inspection.']};
const check=(ok,code,context={})=>{if(!ok)report.errors.push({code,...context});return Boolean(ok);};
const contained=(base,relative)=>{if(typeof relative!=='string'||path.isAbsolute(relative))throw new Error('Expected relative path: '+relative);const result=path.resolve(base,relative),rel=path.relative(base,result);if(!rel||rel.startsWith('..'+path.sep)||rel==='..'||path.isAbsolute(rel))throw new Error('Escaping path: '+relative);return result;};
async function snapshot(dir){const files={};const stat=await fs.lstat(dir);if(stat.isSymbolicLink()||!stat.isDirectory())throw new Error('Linked/non-directory snapshot root: '+dir);async function visit(d){for(const e of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isSymbolicLink())throw new Error('Linked snapshot entry: '+f);if(e.isDirectory())await visit(f);else if(e.isFile())files[slash(path.relative(dir,f))]=await hash(f);else throw new Error('Unsupported snapshot entry: '+f);}}await visit(dir);return Object.fromEntries(Object.entries(files).sort(([a],[b])=>a.localeCompare(b)));}
const diff=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]);
function map32(items,label){const map=new Map();for(const a of items??[]){check(!map.has(key(a)),'duplicate-lesson',{label,lesson:key(a)});map.set(key(a),a);}check(map.size===32,'lesson-count',{label,count:map.size});for(const c of ['大学物理1','大学物理2'])for(let n=1;n<=16;n++)check(map.has(`${c}:${n}`),'missing-lesson',{label,lesson:`${c}:${n}`});return map;}
function split(text){const s=lf(text),starts=[...s.matchAll(/<!--\s*slide:\s*(\d+);\s*type:\s*([a-z]+)\s*-->/g)];return starts.map((m,i)=>{const raw=s.slice(m.index,starts[i+1]?.index??s.length).replace(/\n\s*---\s*$/,'').trim();return{page:Number(m[1]),type:m[2],raw,title:raw.match(/^#{1,2}[ \t]+(.+)$/m)?.[1]??'',role:raw.match(/<!--\s*page-role:\s*(.*?)\s*-->/)?.[1]??''};});}
const visible=s=>s.replace(/<!--[\s\S]*?-->/g,'');
// Match the renderer's image + single-line italic caption convention. Figure
// annotations belong to neither the question nor its repeated-answer identity.
const withoutFigures=s=>visible(s)
  .replace(/^!\[[^\r\n]*\]\([^\r\n]+\)[ \t]*(?:\r?\n[ \t]*)*\*([^\r\n]+)\*[ \t]*(?=\r?\n|$)/gm,'')
  .replace(/^!\[[^\r\n]*\]\([^\r\n]+\)[ \t]*$/gm,'');
const question=s=>withoutFigures(s).split(/^### (?:参考答案|解题过程)[ \t]*$/m)[0].split('\n').filter(l=>/^- /.test(l)).join('\n').trim();
const textKey=s=>s.normalize('NFKC').replace(/[‐‑‒–—−]/gu,'-').replace(/\s+/g,'').replaceAll('｜','|');
const answerHeading=/^### (?:参考答案|解题过程)[ \t]*$/m;
// This revision may add scene figures, but must preserve every existing display
// formula, in order. Only insignificant TeX whitespace is normalized.
const displayMath=slides=>slides.flatMap(s=>[...visible(s.raw).matchAll(/\$\$([\s\S]*?)\$\$/g)].map(m=>m[1].replace(/\s+/gu,'')));
const visibleSource=/^[ \t]*(?:[-*][ \t]+)?(?:来源|图片来源|资料来源|参考资料)[：:]/m;
const entities=s=>s.replace(/&(?:amp|lt|gt|quot|apos);/g,v=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"})[v]);
const roots=['manifest.json','build-report.json','课件检查报告.json','README.md','PowerPoint课件索引.md','教师逐字稿索引.md','视觉素材来源.json','情景图修订说明.md','情景图配图记录.json'];
// Only these independently reviewed source-faithful default-style inheritance
// repairs may differ from the baseline render. They are not scene edits, and
// the raw 708-page pixel report must remain unmodified (694 exact / 14 failed).
const typographyScope=new Set([
  '大学物理1:5:15','大学物理1:6:13','大学物理1:6:14','大学物理1:7:25',
  '大学物理1:8:8','大学物理1:8:25','大学物理1:10:13','大学物理1:10:22',
  '大学物理1:11:4','大学物理1:14:22','大学物理2:4:6','大学物理2:8:10',
  '大学物理2:8:11','大学物理2:15:16'
]);
const sameFile=async(a,b)=>typeof a==='string'&&typeof b==='string'&&(await fs.realpath(a))===(await fs.realpath(b));
const pageKey=a=>`${key(a)}:${a.page}`;
function exact14(rows,label){const result=new Map();for(const row of rows??[]){const id=pageKey(row);check(typographyScope.has(id)&&!result.has(id),'typography-proof-page-scope',{label,page:id});result.set(id,row);}check(result.size===14&&[...typographyScope].every(k=>result.has(k)),'typography-proof-page-coverage',{label,count:result.size});return result;}

const pythonCode=String.raw`
import sys,json,re,hashlib,importlib.util,xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile
from pypdf import PdfReader
p=json.load(sys.stdin); result={'pdfs':[],'pptx':[],'pdfRepairs':[],'errors':[]}
for file in p.get('svgSources',[]):
    try:
        if ET.parse(file).getroot().tag != '{http://www.w3.org/2000/svg}svg': raise ValueError('Wrong SVG namespace/root')
    except Exception as e: result['errors'].append({'code':'invalid-source-svg-xml','file':file,'error':str(e)})
for item in p['documents']:
    try:
        d=PdfReader(item['slidePdf']); t=PdfReader(item['transcriptPdf'])
        text=re.sub(r'\s+','',''.join(page.extract_text() or '' for page in t.pages))
        result['pdfs'].append({'lesson':item['lesson'],'slidePages':len(d.pages),'transcriptPages':len(t.pages),
          'sizes':[[float(page.mediabox.width),float(page.mediabox.height)] for page in d.pages],
          'missingTranscriptLabels':[n for n in range(1,item['pages']+1) if f'课件第{n:02d}页' not in text]})
    except Exception as e: result['errors'].append({'code':'pdf-inspection','lesson':item['lesson'],'error':str(e)})
for item in p.get('pdfRepairs',[]):
    r={'lesson':item['lesson'],'unchangedPages':0,'replacedPages':0}
    try:
        original=PdfReader(item['original']); current=PdfReader(item['current']); isolated=PdfReader(item['isolated'])
        if len(original.pages)!=item['expectedPages'] or len(current.pages)!=item['expectedPages'] or len(isolated.pages)!=1: raise ValueError('Repair page-count mismatch')
        def decoded(page):
            contents=page.get_contents()
            return contents.get_data() if contents is not None else b''
        for i,page in enumerate(current.pages,1):
            expected=isolated.pages[0] if i==item['mainPage'] else original.pages[i-1]
            if decoded(page)!=decoded(expected): raise ValueError(f'Decoded content stream changed on page {i}')
            r['replacedPages' if i==item['mainPage'] else 'unchangedPages']+=1
    except Exception as e: result['errors'].append({'code':'pdf-isolated-repair-streams','lesson':item['lesson'],'error':str(e)})
    result['pdfRepairs'].append(r)
if p['pptx']:
    spec=importlib.util.spec_from_file_location('notes_audit',p['notesAuditModule']); audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(audit)
    svg_ns='http://schemas.microsoft.com/office/drawing/2016/SVG/main'
    for item in p['pptx']:
        n=audit.audit_lesson(Path(item['file']),item['notes'])
        r={'lesson':item['lesson'],'sha256':n.get('pptxSha256'),'checkedNotes':n['checkedPages'],'errors':n['errors'],
          'warnings':n['warnings'],'slideParts':0,'notesParts':0,'svgPictures':0,'pngFallbacks':0,'bitmaps':[]}
        try:
            with ZipFile(item['file']) as z:
                names=set(z.namelist());r['slideParts']=sum(bool(re.fullmatch(r'ppt/slides/slide\d+\.xml',x)) for x in names)
                r['notesParts']=sum(bool(re.fullmatch(r'ppt/notesSlides/notesSlide\d+\.xml',x)) for x in names)
                pres=audit.read_xml(z,'ppt/presentation.xml');rels=audit.relationships(z,'ppt/presentation.xml')
                for number,sid in enumerate(pres.findall('./p:sldIdLst/p:sldId',audit.NS),1):
                    part=audit.target('ppt/presentation.xml',rels[sid.get('{'+audit.R+'}id')],names)
                    slide=audit.read_xml(z,part);sr=audit.relationships(z,part);hashes=set()
                    for rel in sr.values():
                        if rel.get('Type')==audit.R+'/image': hashes.add(hashlib.sha256(z.read(audit.target(part,rel,names))).hexdigest())
                    for b in item['bitmaps']:
                        if b['page']==number:r['bitmaps'].append({**b,'embedded':b['sha256'] in hashes})
                    for pic in slide.findall('.//p:pic',audit.NS):
                        vectors=pic.findall('.//{'+svg_ns+'}svgBlip')
                        if not vectors:continue
                        r['svgPictures']+=1
                        if len(vectors)!=1:raise ValueError('Multiple SVG extensions')
                        vp=audit.target(part,sr[vectors[0].get('{'+audit.R+'}embed')],names)
                        if audit.read_xml(z,vp).tag!='{http://www.w3.org/2000/svg}svg':raise ValueError('Invalid SVG bytes')
                        blip=pic.find('./p:blipFill/a:blip',audit.NS)
                        fp=audit.target(part,sr[blip.get('{'+audit.R+'}embed')],names)
                        if not z.read(fp).startswith(b'\x89PNG\r\n\x1a\n'):raise ValueError('SVG fallback is not actual PNG')
                        r['pngFallbacks']+=1
        except Exception as e:r['errors'].append(str(e))
        result['pptx'].append(r)
print(json.dumps(result,ensure_ascii=False))
`;
async function binaries(payload){return new Promise((resolve,reject)=>{const p=spawn(options.python??'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',['-B','-X','utf8','-c',pythonCode],{cwd:root,windowsHide:true,stdio:['pipe','pipe','pipe']});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.on('error',reject);p.on('close',code=>{if(code!==0)return reject(new Error('Binary audit failed: '+err));try{resolve(JSON.parse(out));}catch(e){reject(new Error('Invalid binary audit output: '+e.message+' '+err));}});p.stdin.end(JSON.stringify(payload));});}

try{
  const plan=await json(path.join(work,'revision_plan.json')),baseline=await json(path.join(work,'target_baseline.json'));
  const stage=path.resolve(plan.stage),target=path.resolve(plan.target);report.stage=stage;report.target=target;
  if(stage!==expectedStage||target!==expectedTarget||path.resolve(baseline.target)!==target)throw new Error('Unexpected stage/target/baseline root');
  check(Object.keys(baseline.files).length===656,'baseline-file-count',{actual:Object.keys(baseline.files).length});
  const beforeTarget=await snapshot(target),beforeStage=await snapshot(stage);
  check(diff(baseline.files,beforeTarget).length===0,'target-baseline-conflict',{files:diff(baseline.files,beforeTarget)});
  // The target manifest is already bound by the full baseline snapshot. Do not
  // treat its old bytes as a post-publication invariant: publication replaces it.
  const manifest=await json(path.join(stage,'manifest.json')),original=JSON.parse(lf(await fs.readFile(path.join(target,'manifest.json'),'utf8')));
  const notes=await json(path.join(work,'notes_inputs.json')),transcripts=await json(path.join(work,'transcript_manifest.json'));
  const art=map32(manifest.artifacts,'manifest'),oldMap=map32(original.artifacts,'baseline manifest'),nm=map32(notes.lessons,'notes'),tm=map32(transcripts.artifacts,'transcripts'),um=map32(plan.updates,'plan');
  check(manifest.totalSlides===967&&plan.totalSlides===967&&notes.sourcePageCount===967,'declared-pages');
  check(notes.questionPageCount===207&&notes.answerPageCount===207,'declared-pairs');
  check(evidenceFiles[path.resolve(work,'transcript_manifest.json')]===notes.transcriptManifestSha256,'notes-transcript-manifest-binding');
  const whitelist=new Set(roots),added=new Set();
  for(const u of plan.updates){contained(stage,u.directory);for(const f of ['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'])whitelist.add(slash(path.join(u.directory,f)));for(const f of u.addedAssets??[]){contained(stage,f);check(!added.has(f),'duplicate-added-asset',{file:f});added.add(f);whitelist.add(f);check(!baseline.files[f],'asset-not-new',{file:f});check(f.startsWith(u.directory+'/assets/'),'asset-outside-lesson',{file:f,lesson:key(u)});}}
  const changes=Object.keys(beforeStage).filter(k=>beforeStage[k]!==baseline.files[k]);
  for(const f of Object.keys(baseline.files)){check(f in beforeStage,'stage-deletes-file',{file:f});if(/(?:^|\/)assets\//.test(f))check(beforeStage[f]===baseline.files[f],'original-asset-changed',{file:f});}
  for(const f of changes)check(whitelist.has(f),'unapproved-stage-change',{file:f});
  const actualNewAssets=Object.keys(beforeStage).filter(f=>!baseline.files[f]&&/(?:^|\/)assets\//.test(f));
  check(actualNewAssets.length===added.size&&actualNewAssets.every(f=>added.has(f)),'added-asset-coverage',{declared:added.size,actual:actualNewAssets.length});
  let pm=null;if(!options['no-pptx'])pm=map32((await json(path.join(work,'pptx_manifest.json'))).artifacts,'pptx');
  let repairs=null;const repairFile=path.join(work,'isolated_pdf_answer_repair.json');
  if(await fs.stat(repairFile).catch(e=>{if(e.code==='ENOENT')return null;throw e;})){const receipt=await json(repairFile);check(receipt.applied===true,'pdf-isolated-repair-not-applied');repairs=map32(receipt.artifacts,'isolated answer PDF repairs');}
  const documents=[],pptxInputs=[],pdfRepairInputs=[],usedAssets=new Set(),svgSources=new Set();let pages=0,questions=0,answers=0,placements=0,questionImages=0,changedPages=0,requiredScenes=0,requiredSceneImages=0,requiredSceneLessons=0,mathLessons=0,mathBlocks=0;
  for(const[id,a]of art){
    const old=oldMap.get(id),n=nm.get(id),t=tm.get(id),u=um.get(id);if(!old||!n||!t||!u)continue;
    check(a.directory===old.directory&&a.directory===u.directory,'lesson-directory',{lesson:id});
    const md=await fs.readFile(contained(stage,a.markdown)),pdf=await fs.readFile(contained(stage,a.pdf));
    const ss=split(md.toString('utf8')),os=split(await fs.readFile(contained(target,old.markdown),'utf8'));
    const repair=repairs?.get(id);
    if(repairs){
      const main=ss.filter(s=>/^### 题目[ \t]*$/m.test(s.raw)&&/^### 解题过程[ \t]*$/m.test(s.raw)),dir=path.join(work,'isolated_pdf_answers',a.directory),layout=await json(path.join(work,'source_layout',a.directory,'layout.json'));
      check(main.length===1&&JSON.stringify(repair?.replacedPages)===JSON.stringify(main.map(s=>s.page))&&repair?.directory===a.directory,'pdf-repair-main-answer-only',{lesson:id});
      const labelRepair=a.course==='大学物理2'&&a.lessonNo===2;
      check(Boolean(repair)&&path.resolve(repair.currentPdfPath)===contained(stage,a.pdf)&&path.resolve(repair.originalPdfPath)===path.join(dir,labelRepair?'original-lesson-v2.pdf':'original-lesson.pdf')&&path.resolve(repair.isolatedPdfPath)===path.join(dir,labelRepair?'label-repair-page-20.pdf':'isolated-answer.pdf')&&path.resolve(repair.sourceHtmlPath)===path.join(work,'source_layout',a.directory,'source.html'),'pdf-repair-exact-paths',{lesson:id});
      check(repair?.currentPdfSha256===sha(pdf)&&repair?.sourceMarkdownSha256===sha(md)&&layout.sourceMarkdownSha256===sha(md)&&layout.sourceHtmlSha256===repair?.sourceHtmlSha256&&layout.sourcePdfSha256===repair?.originalPdfSha256,'pdf-repair-source-layout-chain',{lesson:id});
      if(repair){
        check(sha(await read(repair.originalPdfPath))===repair.originalPdfSha256&&sha(await read(repair.isolatedPdfPath))===repair.isolatedPdfSha256&&sha(await read(repair.sourceHtmlPath))===repair.sourceHtmlSha256,'pdf-repair-evidence-hashes',{lesson:id});
        const f=repair.frozenFrame;
        check(f&&['figureHeight','frameHeight','figureAfter','frameAfter'].every(k=>Number.isFinite(f[k])&&f[k]>0)&&Math.abs(f.figureHeight-f.figureAfter)<=.1&&Math.abs(f.frameHeight-f.frameAfter)<=.1,'pdf-repair-frozen-geometry',{lesson:id});
        pdfRepairInputs.push({lesson:id,original:repair.originalPdfPath,current:repair.currentPdfPath,isolated:repair.isolatedPdfPath,expectedPages:ss.length,mainPage:main[0]?.page});
      }
    }
    const oldMath=displayMath(os),newMath=displayMath(ss);
    if(check(JSON.stringify(newMath)===JSON.stringify(oldMath),'display-math-content-or-order-changed',{lesson:id,before:oldMath.length,after:newMath.length,firstMismatch:oldMath.findIndex((value,i)=>newMath[i]!==value)})){mathLessons++;mathBlocks+=oldMath.length;}
    check(ss.length===a.slideCount&&ss.length===old.slideCount&&ss.length===n.pages.length&&ss.length===t.sourcePages,'lesson-page-coverage',{lesson:id});pages+=ss.length;
    check(sha(md)===a.sha256.markdown&&md.length===a.bytes.markdown,'markdown-hash-size',{lesson:id});
    check(sha(pdf)===a.sha256.pdf&&pdf.length===a.bytes.pdf,'pdf-hash-size',{lesson:id});
    check(sha(md)===n.sourceLessonMarkdownSha256&&sha(md)===t.sourceSha256,'markdown-notes-transcript-binding',{lesson:id});
    check(a.durationMinutes===90&&a.slideTimings.reduce((s,x)=>s+x.minutes,0)===90&&n.pages.reduce((s,x)=>s+x.minutes,0)===90&&t.durationMinutes===90,'ninety-minutes',{lesson:id});
    check(JSON.stringify(a.slideTimings)===JSON.stringify(old.slideTimings),'retimed-existing-pages',{lesson:id});
    check(JSON.stringify(a.homework)===JSON.stringify(old.homework),'textbook-homework-changed',{lesson:id});
    const updated=new Set(u.pages);check(updated.size===u.pages.length&&[...updated].every(p=>Number.isInteger(p)&&p>0&&p<=ss.length),'changed-page-list',{lesson:id});changedPages+=updated.size;
    // The lesson's explicitly reviewed scope, not all abstract question pages,
    // determines where a physical scene is mandatory.
    const required=new Set(u.requiredSceneQuestionPages??[]);
    if(check(Array.isArray(u.requiredSceneQuestionPages),'missing-required-scene-scope',{lesson:id}))requiredSceneLessons++;
    check(required.size===(u.requiredSceneQuestionPages??[]).length&&[...required].every(p=>Number.isInteger(p)&&p>0&&p<=ss.length&&ss[p-1].role==='题目'),'required-scene-question-page-list',{lesson:id});requiredScenes+=required.size;
    const titleChanges=new Map(),questionChanges=new Map();
    for(const [field,map] of [['titleChanges',titleChanges],['questionChanges',questionChanges]]){
      check(u[field]===undefined||Array.isArray(u[field]),'invalid-explicit-changes',{lesson:id,field});
      for(const c of u[field]??[]){
        const valid=Number.isInteger(c.page)&&c.page>0&&c.page<=ss.length;
        check(valid&&!map.has(c.page),'duplicate-or-invalid-explicit-change',{lesson:id,field,page:c.page});
        if(!valid)continue;map.set(c.page,c);
        const before=field==='titleChanges'?os[c.page-1]?.title:question(os[c.page-1]?.raw??''),after=field==='titleChanges'?ss[c.page-1].title:question(ss[c.page-1].raw);
        check(typeof c.before==='string'&&typeof c.after==='string'&&c.before===before&&c.after===after&&before!==after&&updated.has(c.page),'explicit-change-exact-before-after',{lesson:id,field,page:c.page});
        if(field==='questionChanges')check(typeof c.reason==='string'&&c.reason.trim().length>0,'question-change-reason',{lesson:id,page:c.page});
      }
    }
    const vmap=new Map();for(const v of a.visuals){check(!vmap.has(v.slide),'multiple-visual-placements-on-page',{lesson:id,page:v.slide});vmap.set(v.slide,v);}
    const transcriptMd=contained(stage,slash(path.join(a.directory,'逐字稿.md'))),transcriptPdf=contained(stage,slash(path.join(a.directory,'逐字稿.pdf')));
    const tb=await fs.readFile(transcriptMd),tt=lf(tb.toString('utf8'));
    check(sha(tb)===t.markdownSha256&&sha(tb)===n.sourceMarkdownSha256,'transcript-md-hash',{lesson:id});check(await hash(transcriptPdf)===t.pdfSha256,'transcript-pdf-hash',{lesson:id});
    check(a.transcript?.markdownSha256===t.markdownSha256&&a.transcript?.pdfSha256===t.pdfSha256,'manifest-transcript-binding',{lesson:id});
    const sections=[...tt.matchAll(/^## 课件第(\d+)页 ([^\n]+)\n([\s\S]*?)(?=^## 课件第|$(?![\s\S]))/gm)];
    check(sections.length===ss.length,'transcript-section-count',{lesson:id});
    const pairs=new Map(),bitmaps=[];let lessonQuestions=0,lessonPlacements=0;
    for(let i=0;i<ss.length;i++){
      const s=ss[i],o=os[i],note=n.pages[i],role=a.pageRoles[i],v=visible(s.raw),context={lesson:id,page:s.page};
      const titleChange=titleChanges.get(s.page),questionChange=questionChanges.get(s.page);
      check(s.page===i+1&&s.type===o?.type&&(s.title===o?.title||(titleChange?.before===o?.title&&titleChange?.after===s.title)),'slide-identity',context);
      check(updated.has(s.page)||s.raw===o?.raw,'unlisted-markdown-page-change',context);
      const oldQuestion=question(o?.raw??''),newQuestion=question(s.raw);
      check(newQuestion===oldQuestion||(questionChange?.before===oldQuestion&&questionChange?.after===newQuestion&&typeof questionChange?.reason==='string'&&questionChange.reason.trim().length>0),'existing-question-changed',context);
      check(!visibleSource.test(v),'visible-source',context);check(!/[（(]解答[）)]/.test(s.title),'answer-title-suffix',context);
      const headings=[...v.matchAll(/^#{1,6}[ \t]+(.+)$/gm)].map(x=>textKey(x[1]));check(headings.filter(h=>h===textKey(s.title)).length===1,'duplicate-title',context);
      check(s.role===(role?.label??'')&&note?.role===(s.role||'讲解')&&note?.page===s.page&&textKey(note?.title??'')===textKey(s.title),'role-notes-identity',context);
      check(!role?.questionScene||s.role==='题目','question-scene-flag-on-non-question',context);
      check(sha(note.noteText)===note.notesSha256,'notes-payload-hash',context);
      check(Number(s.raw.match(/建议用时(\d+)分钟/)?.[1])===note.minutes&&note.minutes===a.slideTimings[i].minutes,'page-duration',context);
      if(s.role==='题目'){
        questions++;lessonQuestions++;check(!answerHeading.test(v)&&!/^>[ \t]*\S/m.test(v),'answer-on-question-page',context);check(question(s.raw).length>0,'empty-question',context);
      }else if(s.role==='题目与参考答案'){
        answers++;const q=note.pairedQuestionPage,qn=n.pages[q-1];
        check(q>0&&q<s.page&&qn?.role==='题目'&&qn.question===note.question&&qn.questionSha256===note.questionSha256,'question-answer-pair',context);
        check(question(s.raw)===question(ss[q-1]?.raw??'')&&answerHeading.test(v),'answer-missing-original-question',context);pairs.set(q,(pairs.get(q)??0)+1);
      }
      const images=[...v.matchAll(/^!\[[^\r\n]*\]\(([^\r\n]+)\)[ \t]*$/gm)];
      check(images.length<=1,'multiple-markdown-images',context);const visual=vmap.get(s.page);
      check(Boolean(images.length)===Boolean(visual),'markdown-visual-placement-count',context);
      if(images.length&&visual){
        const f=contained(stage,visual.file),linked=path.resolve(path.dirname(contained(stage,a.markdown)),images[0][1]);
        check(f===linked,'markdown-image-path',context);const ib=await fs.readFile(f);check(sha(ib)===visual.sha256&&(!visual.bytes||ib.length===visual.bytes),'image-hash-size',{...context,file:visual.file});usedAssets.add(visual.file);placements++;lessonPlacements++;
        if(s.role==='题目')questionImages++;
        if(required.has(s.page))requiredSceneImages++;
        if(/\.(?:png|jpe?g)$/i.test(f))bitmaps.push({page:s.page,sha256:sha(ib),file:visual.file});
        if(/\.svg$/i.test(f)){
          svgSources.add(f);
          const svg=ib.toString('utf8'),texts=[...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m=>entities(m[1].replace(/<[^>]+>/g,'')));
          check(!texts.some(x=>textKey(x)===textKey(s.title)),'duplicate-svg-title',context);
          if(s.role==='题目')check(!texts.some(x=>/参考答案|解题过程/.test(x)),'answer-label-in-question-svg',context);
          check(!/<(?:script|foreignObject|image)\b|\bon\w+\s*=/i.test(svg),'unsafe-svg',context);
        }
      }
      if(required.has(s.page))check(images.length===1,'required-question-without-physical-scene',context);
      const section=sections[i];if(section){const b=section[3],speech=b.match(/^### 讲述\n([\s\S]*?)(?=^### |$(?![\s\S]))/m)?.[1]?.trim(),cue=b.match(/^### 教师操作\n([\s\S]*?)(?=^### |$(?![\s\S]))/m)?.[1]?.trim();check(Number(section[1])===s.page&&textKey(section[2])===textKey(s.title),'transcript-page-identity',context);check(lf(speech??'')===lf(note.speech)&&lf(cue??'')===lf(note.cue),'transcript-exact-notes-text',context);}
    }
    check(vmap.size===lessonPlacements,'orphan-visual-placement',{lesson:id});for(const q of n.pages.filter(p=>p.role==='题目'))check(pairs.get(q.page)===1,'pair-count',{lesson:id,page:q.page});
    documents.push({lesson:id,slidePdf:contained(stage,a.pdf),transcriptPdf,pages:ss.length,transcriptPages:t.pdfPages});
    report.lessons.push({lesson:id,slideCount:ss.length,questions:lessonQuestions,visualPlacements:lessonPlacements,changedPages:[...updated]});
    if(pm){
      const p=pm.get(id);if(!check(Boolean(p),'missing-pptx',{lesson:id}))continue;const file=contained(stage,p.pptx),h=await hash(file);
      check(h===p.pptxSha256&&h===a.sha256.pptx&&p.slideCount===ss.length,'pptx-hash-pages',{lesson:id});
      check(p.sourceMarkdownSha256===a.sha256.markdown&&p.sourcePdfSha256===(repair?.originalPdfSha256??a.sha256.pdf)&&p.notesSourceSha256===t.markdownSha256,'pptx-source-binding',{lesson:id});
      const receipt=await json(p.validationReport),fallback=await json(p.fallbackReport);
      check(receipt.finalSha256===h&&receipt.firstPartyImport?.passed===true&&receipt.fontSelection?.passed===true,'finalizer-hash-import-font',{lesson:id});
      for(const field of ['packageIntegrity','presentationLayout'])check(receipt[field]?.exitCode===0&&receipt[field]?.finding_count===0,'finalizer-validator',{lesson:id,field});
      check(fallback.outputSha256===h&&fallback.allPngVerified===true&&fallback.nonFallbackPartsByteIdentical===true,'fallback-report',{lesson:id});
      pptxInputs.push({lesson:id,file,notes:n,bitmaps,expectedFallbacks:fallback.fallbackCount});
    }
  }
  for(const f of added)check(usedAssets.has(f),'unused-added-asset',{file:f});
  check(pages===967&&questions===207&&answers===207,'global-pages-pairs',{pages,questions,answers});
  check(requiredSceneLessons===32&&requiredSceneImages===requiredScenes,'all-required-question-scenes',{required:requiredScenes,actual:requiredSceneImages,scopedLessons:requiredSceneLessons});
  Object.assign(report.checks,{lessons:art.size,slides:pages,questions,answers,questionPagesWithScenes:questionImages,questionPagesWithoutScenes:questions-questionImages,requiredSceneQuestionPages:requiredScenes,requiredSceneQuestionPagesWithScenes:requiredSceneImages,requiredSceneLessonsChecked:requiredSceneLessons,visualPlacements:placements,changedPages,addedAssets:added.size,displayMathLessonsChecked:mathLessons,displayMathBlocksPreserved:mathBlocks,baselineFilesChecked:Object.keys(beforeTarget).length,originalAssetsPreserved:Object.keys(baseline.files).filter(f=>/(?:^|\/)assets\//.test(f)).length});
  const notesModule=path.join(root,'tools/audit_physics_pptx_notes.py');if(pm)await read(notesModule);
  const binary=await binaries({documents,pptx:pptxInputs,pdfRepairs:pdfRepairInputs,notesAuditModule:notesModule,svgSources:[...svgSources]});report.errors.push(...binary.errors);report.checks.svgSourceXmlFilesChecked=svgSources.size;
  if(repairs){const unchanged=binary.pdfRepairs.reduce((s,r)=>s+r.unchangedPages,0),replaced=binary.pdfRepairs.reduce((s,r)=>s+r.replacedPages,0);check(binary.pdfRepairs.length===32&&unchanged===935&&replaced===32,'pdf-repair-stream-coverage',{decks:binary.pdfRepairs.length,unchanged,replaced});Object.assign(report.checks,{isolatedAnswerPdfRepairsVerified:binary.pdfRepairs.length,pdfRepairUnchangedStreamsVerified:unchanged,pdfRepairReplacedStreamsVerified:replaced});}
  for(const p of binary.pdfs){const d=documents.find(x=>x.lesson===p.lesson);check(p.slidePages===d.pages&&p.transcriptPages===d.transcriptPages&&p.missingTranscriptLabels.length===0,'pdf-pages-transcript-coverage',{lesson:p.lesson});check(p.sizes.every(([w,h])=>Math.abs(w-960)<.02&&Math.abs(h-540)<.02),'pdf-page-geometry',{lesson:p.lesson});}
  check(binary.pdfs.length===32,'pdf-check-count');Object.assign(report.checks,{slidePdfsChecked:binary.pdfs.length,slidePdfPages:binary.pdfs.reduce((s,p)=>s+p.slidePages,0),transcriptPdfsChecked:binary.pdfs.length});
  if(pm){let exact=0,svg=0,bitmaps=0;for(const p of binary.pptx){const e=pptxInputs.find(x=>x.lesson===p.lesson);report.errors.push(...p.errors.map(error=>({code:'pptx-xml',lesson:p.lesson,error})));check(p.slideParts===e.notes.pages.length&&p.notesParts===e.notes.pages.length,'pptx-part-coverage',{lesson:p.lesson});check(p.svgPictures===p.pngFallbacks&&p.svgPictures===e.expectedFallbacks,'svg-real-png-fallbacks',{lesson:p.lesson});check(p.bitmaps.length===e.bitmaps.length&&p.bitmaps.every(x=>x.embedded),'bitmap-placement-embedded',{lesson:p.lesson});exact+=p.checkedNotes;svg+=p.svgPictures;bitmaps+=p.bitmaps.length;}check(exact===967&&binary.pptx.length===32,'exact-notes-coverage',{exact});report.pptx=binary.pptx;Object.assign(report.checks,{pptxDecksChecked:binary.pptx.length,exactSpeakerNotesChecked:exact,finalizersChecked:pptxInputs.length,svgPicturesWithRealPngFallback:svg,bitmapPlacementsVerified:bitmaps});}
  if(!options['no-pptx']&&!options['no-render']){
    check(repairs?.size===32,'final-isolated-answer-pdf-repair-required');
    const renderFile=path.resolve(options['render-audit']??path.join(work,'qa_pptx/render_audit.json')),render=await json(renderFile),rm=map32(render.artifacts,'final render');check(Array.isArray(render.errors)&&render.errors.length===0,'render-errors');let rendered=0;
    for(const[id,a]of art){const r=rm.get(id);if(!r)continue;check(r.slideCount===a.slideCount&&r.pptxSha256===await hash(contained(stage,a.pptx)),'render-pptx-binding',{lesson:id});check(r.pngs.length===a.slideCount&&r.pngs.every((x,i)=>x.page===i+1),'render-page-coverage',{lesson:id});for(const png of r.pngs){const b=await read(png.path);check(sha(b)===png.sha256&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'render-png-hash-signature',{lesson:id,page:png.page});if(b.length>=24)check(b.readUInt32BE(16)===(render.width??1280)&&b.readUInt32BE(20)===(render.height??720),'render-png-size',{lesson:id,page:png.page});rendered++;}}
    check(rendered===967,'render-global-coverage',{rendered});Object.assign(report.checks,{renderedPptxDecks:rm.size,renderedPptxSlides:rendered});report.renderer=render.renderer;
    // A human opening individual, full-size changed-page renders is a separate
    // gate. The report cannot substitute arbitrary or stale previews: every
    // reviewed row is bound to this exact final artifact render and page hash.
    let visualCourses=0,visualPages=0;
    for(const [course,file] of [['大学物理1','qa_final_course1_scenes.json'],['大学物理2','qa_final_course2_scenes.json']]){
      const qa=await json(path.join(work,file));
      check(qa.passed===true&&qa.course===course&&qa.renderAuditSha256===evidenceFiles[renderFile]&&Array.isArray(qa.findings)&&qa.findings.length===0,'final-visual-report-binding',{course});
      const expected=new Map(plan.updates.filter(u=>u.course===course).flatMap(u=>u.pages.map(page=>[`${u.lessonNo}:${page}`,{lessonNo:u.lessonNo,page}]))),seen=new Set();
      check(Array.isArray(qa.reviewedPages),'final-visual-records-missing',{course});
      for(const row of qa.reviewedPages??[]){
        const id=`${course}:${row.lessonNo}`,rk=`${row.lessonNo}:${row.page}`,r=rm.get(id),png=r?.pngs.find(p=>p.page===row.page);
        check(expected.has(rk)&&!seen.has(rk),'final-visual-page-scope',{course,lessonNo:row.lessonNo,page:row.page});seen.add(rk);
        check(row.passed===true&&Boolean(png)&&row.pptxSha256===r?.pptxSha256&&row.pngSha256===png?.sha256&&typeof row.pngPath==='string'&&path.resolve(row.pngPath)===path.resolve(png?.path??work),'final-visual-page-render-binding',{course,lessonNo:row.lessonNo,page:row.page});
      }
      check(seen.size===expected.size&&[...expected.keys()].every(k=>seen.has(k)),'final-visual-page-coverage',{course,expected:expected.size,actual:seen.size});visualCourses++;visualPages+=seen.size;
    }
    check(visualCourses===2&&visualPages===changedPages,'final-visual-global-coverage',{visualCourses,visualPages,changedPages});
    Object.assign(report.checks,{finalVisualCoursesChecked:visualCourses,finalVisualPagesReviewed:visualPages});

    // Unchanged pages need pixel regression against the actual current baseline
    // PPTX render, not the older course's Markdown or a replacement preview.
    const baselineRenders=new Map();
    for(const file of [path.join(root,'tmp/physics_pptx_20261003/qa_integrated/render_audit.json'),path.join(root,'tmp/physics_history_20261012/qa_pptx/render_audit.json')]){
      const previous=await json(file);for(const r of previous.artifacts??[])if(r.pptxSha256===oldMap.get(key(r))?.sha256.pptx)baselineRenders.set(key(r),r);
    }
    const regressionFile=path.join(work,'qa_scene_regression.json'),regression=await json(regressionFile),expectedUnchanged=new Map();
    for(const u of plan.updates){const modified=new Set(u.pages),a=art.get(key(u));for(let page=1;page<=a.slideCount;page++)if(!modified.has(page))expectedUnchanged.set(`${key(u)}:${page}`,u);}
    const regressionErrorsBefore=report.errors.length,typographyFile=path.join(work,'qa_expected_typography_changes.json'),typography=await json(typographyFile);
    check(evidenceFiles[path.resolve(typographyFile)]==='6695113f63f016a9764e7e31a8b7ccbe575d47780dfd18cf17e1e3ec4f8efb40'&&evidenceFiles[path.resolve(regressionFile)]==='5abc7ebf90afa77e319688cb038772f27ab1dca4e0eb54d3774f8bc37a103731','typography-sealed-approval-and-raw-diagnostics');
    check(expectedUnchanged.size===708&&changedPages===259&&regression.passed===false&&Array.isArray(regression.pages)&&regression.summary?.expectedUnchangedPages===708&&regression.summary?.comparedPages===708&&regression.summary?.exactPages===694&&regression.summary?.withinTwoChannelLevels===694&&regression.summary?.findings===14,'pixel-regression-raw-report');
    check(typography.schemaVersion===1&&typography.passed===true&&typography.reviewed===14&&typography.candidateCount===14&&typography.rawRegressionPassed===false&&typography.sourceReadOnly===true&&typography.pixelThresholdUnchanged===true&&typography.mainRevisionPageCountUnchanged===259&&typography.rootCause==='added-lstStyle-default-run-style-not-rPr-change','typography-approved-summary');
    check(await sameFile(typography.sourceRegressionPath,regressionFile)&&typography.sourceRegressionSha256===evidenceFiles[path.resolve(regressionFile)]&&JSON.stringify(typography.sourceRegressionSummary)===JSON.stringify(regression.summary)&&await sameFile(typography.renderAuditPath,renderFile)&&typography.renderAuditSha256===evidenceFiles[renderFile],'typography-final-report-binding');
    const supports={};
    for(const[field,file]of [['independentStructuralProof','qa_typography_structural_support.json'],['independent694ExactProof','qa_typography_694_exact.json'],['visualReviewNotes','qa_expected_typography_visual_notes.json']]){
      const ref=typography[field],sealed={independentStructuralProof:'909ab22df308e5a444d4b36909268b35b0c8c1fef163f57de83fc1c0798e55d5',independent694ExactProof:'d932c68e57d4cb7a5bf7ed9839a94c31b5fcc87c73311cff25d437e90866adc5',visualReviewNotes:'9e2a591b391ded0ecde96d94915b2da3acf753907568b0c5c70faee502358510'}[field];check(ref?.passed===true&&await sameFile(ref?.path,path.join(work,file)),'typography-support-exact-path',{field});const b=await read(ref.path);check(sha(b)===ref.sha256&&ref.sha256===sealed,'typography-support-hash',{field});supports[field]=JSON.parse(lf(b.toString('utf8')));
    }
    const structural=supports.independentStructuralProof,exact=supports.independent694ExactProof,visual=supports.visualReviewNotes;
    check(structural.passed===true&&structural.structuralEvidencePassed===true&&structural.count===14&&structural.rawPixelPassed===false&&structural.sourceRegressionStable===true&&structural.readOnlyStage===true&&structural.sourceRegressionSha256===typography.sourceRegressionSha256&&structural.renderAuditSha256===typography.renderAuditSha256&&await sameFile(structural.sourceRegressionPath,regressionFile),'typography-structural-proof-summary');
    check(exact.passed===true&&exact.count===694&&exact.expectedCount===694&&exact.exactRGBCount===694&&exact.pngSHA256Checks===1388&&exact.sourceRegressionStable===true&&exact.sourceRegressionSha256===typography.sourceRegressionSha256&&await sameFile(exact.sourceRegressionPath,regressionFile)&&Array.isArray(exact.failures)&&exact.failures.length===0,'pixel-exact-independent-proof');
    check(visual.passed===true&&visual.reviewed===14&&visual.imagesOpened===28,'typography-independent-visual-summary');
    const approved=exact14(typography.records,'approval'),structure=exact14(structural.records,'structure'),visuals=exact14(visual.records,'visual');
    let typographyReviewed=0;
    for(const[rk,row]of approved){
      const id=key(row),a=art.get(id),old=oldMap.get(id),s=structure.get(rk),v=visuals.get(rk),raw=regression.pages.find(r=>pageKey(r)===rk);
      check(expectedUnchanged.has(rk)&&Boolean(raw)&&raw.passed===false&&row.rawPixelPassed===false&&row.passed===true&&row.reviewed===true&&typeof row.renderedTypographyChange==='string'&&row.renderedTypographyChange.length>0&&pageKey(row.structuralProofKey??{})===rk,'typography-approved-page',{page:rk});
      for(const f of ['course','lessonNo','page','baselinePptxSha256','newPptxSha256','beforePngSha256','afterPngSha256','maxChannelDifference','meanAbsoluteChannelDifference','pixelsOver2'])check(row[f]===raw?.[f],'typography-raw-result-binding',{page:rk,field:f});
      check(await sameFile(row.before,raw.before)&&await sameFile(row.after,raw.after),'typography-raw-png-paths',{page:rk});
      check(path.resolve(row.baselinePptxPath)===contained(target,old.pptx)&&path.resolve(row.newPptxPath)===contained(stage,a.pptx)&&row.baselinePptxSha256===old.sha256.pptx&&row.newPptxSha256===a.sha256.pptx&&s.baselinePptxSha256===row.baselinePptxSha256&&s.stagePptxSha256===row.newPptxSha256&&await sameFile(s.baselinePptxPath,row.baselinePptxPath)&&await sameFile(s.stagePptxPath,row.newPptxPath),'typography-package-binding',{page:rk});
      check(path.resolve(row.baselineMarkdownPath)===contained(target,old.markdown)&&path.resolve(row.newMarkdownPath)===contained(stage,a.markdown)&&row.baselineMarkdownSha256===old.sha256.markdown&&row.newMarkdownSha256===a.sha256.markdown,'typography-markdown-binding',{page:rk});
      const oldPage=split(await fs.readFile(contained(target,old.markdown),'utf8')).find(p=>p.page===row.page)?.raw,newPage=split(await fs.readFile(contained(stage,a.markdown),'utf8')).find(p=>p.page===row.page)?.raw;
      check(row.pageMarkdownExact===true&&oldPage===newPage&&row.baselinePageMarkdown===oldPage&&row.newPageMarkdown===newPage&&row.baselinePageMarkdownSha256===sha(oldPage)&&row.newPageMarkdownSha256===sha(newPage),'typography-unchanged-page-source',{page:rk});
      const flags=['allTextStringsExact','allNativeRunAttributesExact','allNativeRunSizesBaselinesExact','allEffectiveCharacterPropertiesExact','allShapeGeometryExact','allReferencedAssetsExact','defaultStylesMatchSourceDom','sourceTextAndScriptPropertiesMatch','residualSlideXMLExactAfterMetadataAndListStyleNormalization'];
      check(flags.every(f=>row[f]===true)&&Array.isArray(row.visibleContentChanges)&&row.visibleContentChanges.length===0&&Array.isArray(row.nativeRunChanges)&&row.nativeRunChanges.length===0,'typography-only-default-inheritance',{page:rk});
      check(v.reviewed===true&&v.passed===true&&['noClipping','noMissingContent','noVisualRegression','sourceScriptFaithful'].every(f=>v[f]===true)&&Object.values(row.visualChecks??{}).length>=4&&Object.values(row.visualChecks??{}).every(x=>x===true),'typography-visual-acceptance',{page:rk});
      check(s.structuralEvidencePassed===true&&s.pptxHashesBoundToRegression===true&&['allReferencedAssetsExact','allShapeGeometryExact','allNativeTextExact','allEffectiveCharacterPropertiesExact','allNewListDefaultsMatchSourceBaseCSS','allSourceTextAndScriptSizesBaselinesMatch','residualSlideXMLExactAfterMetadataAndListStyleNormalization'].every(f=>s[f]===true)&&Object.values(s.checks??{}).length===8&&Object.values(s.checks).every(x=>x===true),'typography-structural-invariants',{page:rk});
      check(s.allDescendantShapeCounts?.length===2&&s.allDescendantShapeCounts[0]===s.allDescendantShapeCounts[1]&&s.shapeGeometryRecords?.length===s.allDescendantShapeCounts[0]&&s.shapeGeometryRecords.every(g=>g.exact===true&&g.baselineGeometrySHA===g.stageGeometrySHA),'typography-descendant-geometry-proof',{page:rk});
      check(s.pictureResources?.length>0&&s.pictureResources.every(p=>p.allReferencedAssetsExact===true&&p.normalizedPictureXMLExact===true&&p.referenceCounts?.[0]===p.referenceCounts?.[1]&&p.resources?.length===p.referenceCounts[0]&&p.resources.every(r=>r.exact===true&&/^[a-f0-9]{64}$/.test(r.baselineSHA256)&&r.baselineSHA256===r.stageSHA256)),'typography-all-picture-resources-proof',{page:rk});
      check(s.nativeTextRecords?.length>0&&s.nativeTextRecords.every(t=>t.allTextExact===true&&t.effectiveCharacterPropertiesExact===true&&t.baselineEffectiveCharacterPropertiesSHA256===t.stageEffectiveCharacterPropertiesSHA256),'typography-native-character-proof',{page:rk});
      const layoutPath=path.join(work,'source_layout',a.directory,'layout.json');check(await sameFile(row.sourceLayoutPath,layoutPath)&&await sameFile(s.sourceLayoutPath,layoutPath),'typography-source-layout-path',{page:rk});const layout=await json(layoutPath);
      check(row.sourceLayoutSha256===evidenceFiles[path.resolve(layoutPath)]&&s.sourceLayoutSha256===row.sourceLayoutSha256&&layout.sourceMarkdownSha256===a.sha256.markdown&&JSON.stringify(row.defaultStyleEvidence)===JSON.stringify(s.sourceBlockChecks),'typography-source-layout-proof-binding',{page:rk});
      const sourcePage=layout.pages.find(p=>p.page===row.page),seenBlocks=new Set();let scripts=0;
      for(const b of s.sourceBlockChecks??[]){const src=sourcePage?.textBlocks.find(t=>t.id===b.sourceBlockId);check(Boolean(src)&&!seenBlocks.has(b.sourceBlockId),'typography-source-block-scope',{page:rk,block:b.sourceBlockId});seenBlocks.add(b.sourceBlockId);if(!src)continue;
        const rgb=src.color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/),color=rgb?.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase(),face=src.sourceFont??src.typeface,expected={alignment:({left:'l',right:'r',center:'ctr',justify:'just'})[src.alignment],sz:Math.round(src.fontSize*75),bold:src.bold,color,typefaces:{latin:face,ea:face,cs:face}},d=b.newListDefaults;
        check(b.passed===true&&b.allSourceTextExact===true&&b.baselineHadExplicitListDefaults===false&&b.allSourceRunSizeAndBaselineMatch===true&&Array.isArray(b.issues)&&b.issues.length===0&&d?.exact===true&&d.sourceFontSizeCSSPx===src.fontSize&&JSON.stringify(d.actualDefault)===JSON.stringify(expected)&&JSON.stringify(d.expectedFromSourceBaseCSS)===JSON.stringify(expected),'typography-defaults-match-actual-source-css',{page:rk,block:b.sourceBlockId});
        for(const c of b.scriptCharacters??[]){scripts++;check(c.exact===true&&['subscript','superscript'].includes(c.script)&&c.expectedSzFromCSSPxTimes75===Math.round(c.sourceFontSizeCSSPx*75)&&c.actualSz===c.expectedSzFromCSSPxTimes75&&c.expectedBaseline===(c.script==='subscript'?-25000:30000)&&c.actualBaseline===c.expectedBaseline,'typography-script-size-baseline-proof',{page:rk,block:b.sourceBlockId});}
      }
      check(seenBlocks.size===sourcePage?.textBlocks.length&&scripts>0,'typography-source-block-coverage',{page:rk});typographyReviewed++;
    }
    const compared=new Set();let pixelExact=0,unexpectedPixelFindings=0;
    for(const row of regression.pages??[]){
      const id=key(row),rk=`${id}:${row.page}`,oldRender=baselineRenders.get(id),newRender=rm.get(id),op=oldRender?.pngs.find(p=>p.page===row.page),np=newRender?.pngs.find(p=>p.page===row.page);
      check(expectedUnchanged.has(rk)&&!compared.has(rk),'pixel-regression-page-scope',{lesson:id,page:row.page});compared.add(rk);
      if(typographyScope.has(rk))check(row.passed===false&&approved.has(rk)&&Number.isInteger(row.maxChannelDifference)&&row.maxChannelDifference>2&&row.pixelsOver2>0,'pixel-raw-typography-difference',{lesson:id,page:row.page});
      else {const exactPixel=row.passed===true&&row.maxChannelDifference===0&&row.meanAbsoluteChannelDifference===0&&row.pixelsOver2===0;check(exactPixel,'pixel-regression-difference',{lesson:id,page:row.page});if(exactPixel)pixelExact++;else unexpectedPixelFindings++;}
      check(Boolean(op)&&Boolean(np)&&row.baselinePptxSha256===oldRender?.pptxSha256&&row.newPptxSha256===newRender?.pptxSha256&&row.beforePngSha256===op?.sha256&&row.afterPngSha256===np?.sha256&&typeof row.before==='string'&&typeof row.after==='string'&&path.resolve(row.before)===path.resolve(op?.path??work)&&path.resolve(row.after)===path.resolve(np?.path??work),'pixel-regression-render-binding',{lesson:id,page:row.page});
      if(op)check(sha(await read(op.path))===op.sha256,'pixel-regression-baseline-png-changed',{lesson:id,page:row.page});
    }
    check(compared.size===expectedUnchanged.size&&[...expectedUnchanged.keys()].every(k=>compared.has(k)),'pixel-regression-coverage',{expected:expectedUnchanged.size,actual:compared.size});
    check(pixelExact===694&&typographyReviewed===14&&unexpectedPixelFindings===0,'pixel-regression-approved-coverage',{pixelExact,typographyReviewed,unexpectedPixelFindings});
    Object.assign(report.checks,{pixelRegressionPassed:report.errors.length===regressionErrorsBefore,rawPixelRegressionPassed:regression.passed,rawPixelFindings:regression.summary.findings,unchangedPptxPagesCompared:compared.size,pixelExactPages:pixelExact,typographyExplicitlyReviewed:typographyReviewed,unexpectedPixelFindings});
    const isolatedQa=await json(path.join(work,'qa_isolated_pdf_answers.json')),isolatedReviews=map32(isolatedQa.records,'isolated answer PDF visual review');
    check(isolatedQa.passed===true&&isolatedQa.rendered===32&&isolatedQa.reviewed===32&&isolatedQa.repairReceiptSha256===evidenceFiles[path.resolve(repairFile)],'isolated-answer-pdf-visual-summary');
    let isolatedVisualPages=0;
    for(const[id,a]of art){const row=isolatedReviews.get(id),repair=repairs?.get(id);if(!row||!repair)continue;
      check(row.passed===true&&row.page===repair.replacedPages[0]&&row.pdfSha256===a.sha256.pdf&&row.isolatedPdfSha256===repair.isolatedPdfSha256,'isolated-answer-pdf-visual-repair-binding',{lesson:id});
      const b=await read(row.pngPath),valid=b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
      check(valid&&sha(b)===row.pngSha256,'isolated-answer-pdf-visual-png-hash',{lesson:id});
      if(valid){const w=b.readUInt32BE(16),h=b.readUInt32BE(20);check(w>=1280&&h>=720&&Math.abs(w/h-16/9)<.01,'isolated-answer-pdf-visual-png-geometry',{lesson:id,w,h});}isolatedVisualPages++;
    }
    check(isolatedVisualPages===32,'isolated-answer-pdf-visual-coverage',{isolatedVisualPages});report.checks.isolatedAnswerPdfPagesVisuallyReviewed=isolatedVisualPages;
    const transcriptQa=await json(path.join(work,'qa_transcript_pdf_scenes.json')),transcriptReviews=map32(transcriptQa.records,'final transcript PDF visual review');
    check(transcriptQa.passed===true&&transcriptQa.finalBinding===true&&transcriptQa.sourcePdfReadOnly===true&&transcriptQa.pdfCount===32&&transcriptQa.rendered===64&&transcriptQa.reviewed===64&&Array.isArray(transcriptQa.errors)&&transcriptQa.errors.length===0,'transcript-pdf-visual-summary');
    let reviewedTranscriptPages=0;
    for(const[id,a]of art){const row=transcriptReviews.get(id),t=tm.get(id);if(!row)continue;const pdf=contained(stage,slash(path.join(a.directory,'逐字稿.pdf')));
      check(row.stageCopyExact===true&&path.resolve(row.stagePdf)===pdf&&row.stagePdfSha256===t.pdfSha256&&row.pdfSha256===t.pdfSha256&&row.pdfPages===t.pdfPages,'transcript-pdf-visual-final-binding',{lesson:id});
      check(sha(await read(row.pdf))===row.pdfSha256,'transcript-pdf-visual-build-evidence',{lesson:id});
      check(Array.isArray(row.pages)&&row.pages.length===2&&new Set(row.pages.map(p=>p.pdfPage)).size===2&&row.pages.some(p=>p.kind==='first-page'&&p.pdfPage===1)&&row.pages.some(p=>p.kind==='figure-reading-middle-page'&&p.pdfPage>1),'transcript-pdf-visual-page-scope',{lesson:id});
      for(const p of row.pages??[]){const b=await read(p.png);check(p.reviewed===true&&Number.isInteger(p.pdfPage)&&p.pdfPage>=1&&p.pdfPage<=t.pdfPages&&p.figureGuidancePresent===true&&p.extractedReplacementGlyphCount===0&&Array.isArray(p.issues)&&p.issues.length===0&&Object.values(p.visualChecks??{}).length>=4&&Object.values(p.visualChecks??{}).every(v=>v===true),'transcript-pdf-visual-page-result',{lesson:id,page:p.pdfPage});check(sha(b)===p.pngSha256&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.readUInt32BE(16)===p.pixelSize?.[0]&&b.readUInt32BE(20)===p.pixelSize?.[1],'transcript-pdf-visual-png-binding',{lesson:id,page:p.pdfPage});reviewedTranscriptPages++;}
      const g=row.sceneGuidanceBinding,v=a.visuals.find(v=>v.slide===g?.courseSlide);
      check(g?.course===a.course&&g?.lessonNo===a.lessonNo&&Boolean(v)&&path.resolve(g.sceneAsset)===contained(stage,v?.file??a.markdown)&&g.sceneAssetSha256===v?.sha256&&typeof g.guidanceCue==='string'&&g.guidanceCue.length>0,'transcript-pdf-visual-scene-binding',{lesson:id});
    }
    check(reviewedTranscriptPages===64,'transcript-pdf-visual-global-coverage',{reviewedTranscriptPages});Object.assign(report.checks,{visuallyReviewedTranscriptPdfs:transcriptReviews.size,visuallyReviewedTranscriptPdfPages:reviewedTranscriptPages});
  }
  const afterTarget=await snapshot(target),afterStage=await snapshot(stage);check(diff(beforeTarget,afterTarget).length===0,'target-changed-during-audit');check(diff(beforeStage,afterStage).length===0,'stage-changed-during-audit');
  for(const[file,expected]of Object.entries(evidenceFiles))check(await hash(file)===expected,'audit-evidence-changed',{file});
  report.stageFiles=afterStage;report.stageSnapshotSha256=sha(JSON.stringify(afterStage));report.baselineFiles=baseline.files;report.publicationChanges=changes;report.evidenceFiles=evidenceFiles;
}catch(error){report.errors.push({code:'audit-execution',error:error.message,stack:error.stack});}
report.passed=report.errors.length===0;
await fs.mkdir(work,{recursive:true});const reportPath=path.join(work,'audit_report.json');await fs.writeFile(reportPath,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:report.passed,mode:report.mode,errors:report.errors.length,checks:report.checks,report:reportPath}));if(!report.passed)process.exitCode=1;
