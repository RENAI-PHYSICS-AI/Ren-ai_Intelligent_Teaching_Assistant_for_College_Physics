#!/usr/bin/env node
// Independent, read-only evidence checks. Only audit_report.json is written.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const workspace=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),options={work:path.join(workspace,'tmp/physics_history_20261012'),'no-pptx':false};
for(let i=0;i<argv.length;i++) {
  const name=argv[i].replace(/^--/,'');
  if(name==='no-pptx') options[name]=true;
  else if(['work','pptx-root','pptx-manifest','python'].includes(name)&&argv[i+1]) options[name]=argv[++i];
  else throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
}
const work=path.resolve(options.work),reportPath=path.join(work,'audit_report.json');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const lf=text=>text.replace(/^\uFEFF/u,'').replace(/\r\n?/g,'\n');
const key=a=>`${a.course}:${a.lessonNo}`;
const json=async file=>JSON.parse(lf(await fs.readFile(file,'utf8')));
const hash=async file=>sha(await fs.readFile(file));
const exists=async file=>{try {await fs.access(file);return true;} catch(e) {if(e.code==='ENOENT')return false;throw e;}};
const report={schemaVersion:'physics-history-audit.v1',auditedAt:new Date().toISOString(),mode:options['no-pptx']?'non-pptx':'complete',
  errors:[],warnings:[],checks:{},lessons:[],limitations:['Bitmap contents require the separate full-size visual review; this script does not infer text or scientific correctness from PNG pixels.']};
function check(ok,code,context={}) {if(!ok)report.errors.push({code,...context});return Boolean(ok);}
function uniqueMap(items,label) {
  const map=new Map();
  for(const item of items??[]) {check(!map.has(key(item)),'duplicate-lesson',{label,lesson:key(item)});map.set(key(item),item);}
  return map;
}
function splitSlides(text) {
  const clean=lf(text),starts=[...clean.matchAll(/<!--\s*slide:\s*(\d+);\s*type:\s*([a-z]+)\s*-->/g)];
  return starts.map((match,index)=>({page:Number(match[1]),type:match[2],
    raw:clean.slice(match.index,starts[index+1]?.index??clean.length).replace(/\n\s*---\s*$/,'').trim(),
    title:clean.slice(match.index,starts[index+1]?.index??clean.length).match(/^#{1,2}[ \t]+(.+)$/m)?.[1]??''}));
}
const sourceComparable=raw=>lf(raw).replace(/(<!--\s*slide:\s*)\d+(;)/,'$1#$2').replace(/建议用时\d+分钟/g,'建议用时#分钟').trim();
const visible=raw=>raw.replace(/<!--[\s\S]*?-->/g,'').trim();
const questionText=raw=>visible(raw).split(/^### (?:参考答案|解题过程)[ \t]*$/m)[0]
  .split('\n').filter(line=>/^- /.test(line)).join('\n').trim();
const textKey=text=>text.normalize('NFKC').replace(/[‐‑‒–—−]/gu,'-').replace(/[ \t\r\n]+/g,'').replaceAll('｜','|');
const sourceLinePattern=/^[ \t]*(?:[-*][ \t]+)?(?:来源|图片来源|资料来源|参考资料)[：:]/m;
const answerHeadingPattern=/^### (?:参考答案|解题过程)[ \t]*$/m;
const entities=text=>text.replace(/&(?:amp|lt|gt|quot|apos);/g,value=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"})[value]);

const pythonCode=String.raw`
import sys,json,re,hashlib,importlib.util
from pathlib import Path
from zipfile import ZipFile
from pypdf import PdfReader

payload=json.load(sys.stdin)
result={'pdfs':[],'pptx':[],'errors':[]}
for item in payload['documents']:
    try:
        slide_pdf=PdfReader(item['slidePdf'])
        transcript_pdf=PdfReader(item['transcriptPdf'])
        transcript_text=''.join((page.extract_text() or '') for page in transcript_pdf.pages)
        compact=re.sub(r'\s+','',transcript_text)
        missing=[n for n in range(1,item['slideCount']+1) if f'课件第{n:02d}页' not in compact]
        sizes=[{'width':float(page.mediabox.width),'height':float(page.mediabox.height)} for page in slide_pdf.pages]
        result['pdfs'].append({'lesson':item['lesson'],'slidePages':len(slide_pdf.pages),
          'transcriptPages':len(transcript_pdf.pages),'sizes':sizes,'missingTranscriptLabels':missing})
    except Exception as error:
        result['errors'].append({'code':'pdf-inspection','lesson':item['lesson'],'error':str(error)})
if payload.get('pptx'):
    spec=importlib.util.spec_from_file_location('notes_audit',payload['notesAuditModule'])
    audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(audit)
    svg_ns='http://schemas.microsoft.com/office/drawing/2016/SVG/main'
    image_type=audit.R+'/image'
    for item in payload['pptx']:
        note_result=audit.audit_lesson(Path(item['file']),item['notes'])
        record={'lesson':item['lesson'],'sha256':note_result.get('pptxSha256'),
          'checkedNotes':note_result['checkedPages'],'errors':note_result['errors'],
          'warnings':note_result['warnings'],'svgPictures':0,'pngFallbacks':0,'historyImages':[],
          'slideXmlParts':0,'notesXmlParts':0}
        try:
            with ZipFile(item['file']) as archive:
                names=set(archive.namelist())
                record['slideXmlParts']=sum(bool(re.fullmatch(r'ppt/slides/slide\d+\.xml',name)) for name in names)
                record['notesXmlParts']=sum(bool(re.fullmatch(r'ppt/notesSlides/notesSlide\d+\.xml',name)) for name in names)
                pres=audit.read_xml(archive,'ppt/presentation.xml')
                rels=audit.relationships(archive,'ppt/presentation.xml')
                ids=pres.findall('./p:sldIdLst/p:sldId',audit.NS)
                for number,slide_id in enumerate(ids,1):
                    part=audit.target('ppt/presentation.xml',rels[slide_id.get('{'+audit.R+'}id')],names)
                    slide=audit.read_xml(archive,part)
                    slide_rels=audit.relationships(archive,part)
                    hashes=set()
                    for rel in slide_rels.values():
                        if rel.get('Type')==image_type:
                            image=audit.target(part,rel,names)
                            hashes.add(hashlib.sha256(archive.read(image)).hexdigest())
                    for expected in item['historyImages']:
                        if expected['page']==number:
                            record['historyImages'].append({'page':number,'sha256':expected['sha256'],'embedded':expected['sha256'] in hashes})
                    for picture in slide.findall('.//p:pic',audit.NS):
                        vectors=picture.findall('.//{'+svg_ns+'}svgBlip')
                        if not vectors: continue
                        record['svgPictures']+=1
                        if len(vectors)!=1: raise ValueError(f'Page {number}: unexpected SVG extension count')
                        vector_rel=slide_rels.get(vectors[0].get('{'+audit.R+'}embed'))
                        vector_part=audit.target(part,vector_rel,names)
                        if audit.read_xml(archive,vector_part).tag != '{http://www.w3.org/2000/svg}svg':
                            raise ValueError(f'Page {number}: SVG extension is not SVG bytes')
                        fallback=picture.find('./p:blipFill/a:blip',audit.NS)
                        fallback_rel=slide_rels.get(fallback.get('{'+audit.R+'}embed')) if fallback is not None else None
                        fallback_part=audit.target(part,fallback_rel,names)
                        if not archive.read(fallback_part).startswith(b'\x89PNG\r\n\x1a\n'):
                            raise ValueError(f'Page {number}: SVG fallback is not actual PNG bytes')
                        record['pngFallbacks']+=1
        except Exception as error:
            record['errors'].append(str(error))
        result['pptx'].append(record)
print(json.dumps(result,ensure_ascii=False))
`;

async function inspectBinary(payload) {
  const executable=options.python??'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
  return new Promise((resolve,reject)=> {
    const child=spawn(executable,['-B','-X','utf8','-c',pythonCode],{cwd:workspace,windowsHide:true,stdio:['pipe','pipe','pipe']});
    let stdout='',stderr='';child.stdout.on('data',value=>stdout+=value);child.stderr.on('data',value=>stderr+=value);
    child.on('error',reject);child.on('close',code=> {
      if(code!==0)return reject(new Error(`Binary inspection failed (${code}): ${stderr}`));
      try {resolve(JSON.parse(stdout));} catch(error) {reject(new Error(`Invalid inspection response: ${error.message}; ${stderr}`));}
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

try {
  const plan=await json(path.join(work,'revision_plan.json')),baseline=await json(path.join(work,'target_baseline.json'));
  const stage=path.resolve(plan.stage),target=path.resolve(plan.target);
  report.stage=stage;report.target=target;
  check(path.resolve(baseline.target)===target,'baseline-target-mismatch');
  const manifest=await json(path.join(stage,'manifest.json')),original=await json(path.join(target,'manifest.json'));
  const notes=await json(path.join(work,'notes_inputs.json')),transcripts=await json(path.join(work,'transcript_manifest.json'));
  const artifacts=uniqueMap(manifest.artifacts,'slide manifest'),originalMap=uniqueMap(original.artifacts,'original manifest');
  const notesMap=uniqueMap(notes.lessons,'notes inputs'),transcriptMap=uniqueMap(transcripts.artifacts,'transcript manifest');
  const updateMap=uniqueMap(plan.updates,'revision plan');
  for(const [name,map] of [['manifest',artifacts],['original',originalMap],['notes',notesMap],['transcripts',transcriptMap]]) {
    check(map.size===32,'lesson-count',{name,count:map.size});
    for(const course of ['大学物理1','大学物理2'])for(let lessonNo=1;lessonNo<=16;lessonNo++)
      check(map.has(`${course}:${lessonNo}`),'lesson-identity',{name,course,lessonNo});
  }
  check(updateMap.size===16&&plan.modules.length===16,'history-module-coverage',{updates:updateMap.size,modules:plan.modules.length});
  check(plan.totalSlides===967&&notes.sourcePageCount===967,'declared-total-pages');
  check(notes.questionPageCount===207&&notes.answerPageCount===207,'declared-question-answer-count');
  check(sha(await fs.readFile(path.join(work,'transcript_manifest.json')))===notes.transcriptManifestSha256,'notes-transcript-manifest-hash');

  let targetFiles=0,originalAssets=0,untouchedFiles=0,preservedPages=0,pages=0,questions=0,answers=0,newQuestions=0,historyImages=0;
  for(const [relative,expected] of Object.entries(baseline.files)) {
    check(await hash(path.join(target,relative))===expected,'target-changed',{relative});targetFiles++;
    if(/(?:^|\/)assets\//.test(relative)) {
      check(await hash(path.join(stage,relative))===expected,'original-asset-changed',{relative});originalAssets++;
    }
  }
  const documents=[],pptxInputs=[];
  let pptxManifest=null,pptxMap=new Map();
  if(!options['no-pptx']) {
    let pptxManifestFile=options['pptx-manifest'];
    if(!pptxManifestFile)for(const candidate of [path.join(stage,'pptx_manifest.json'),path.join(work,'pptx_manifest.json'),path.join(work,'pptx_build/pptx_manifest.json')])
      if(await exists(candidate)){pptxManifestFile=candidate;break;}
    if(!pptxManifestFile)throw new Error('PPTX manifest missing. Use --no-pptx for the non-PPTX audit.');
    pptxManifest=await json(pptxManifestFile);pptxMap=uniqueMap(pptxManifest.artifacts,'PPTX manifest');
    report.pptxManifest=path.resolve(pptxManifestFile);check(pptxMap.size===32,'pptx-lesson-count',{count:pptxMap.size});
    check(pptxManifest.artifacts.reduce((n,a)=>n+a.slideCount,0)===967,'pptx-total-slide-count');
  }
  for(const [id,a] of artifacts) {
    const old=originalMap.get(id),n=notesMap.get(id),t=transcriptMap.get(id),u=updateMap.get(id);
    if(!old||!n||!t)continue;
    const markdownFile=path.join(stage,a.markdown),pdfFile=path.join(stage,a.pdf),bytes=await fs.readFile(markdownFile);
    const slides=splitSlides(bytes.toString('utf8')),oldSlides=splitSlides(await fs.readFile(path.join(target,old.markdown),'utf8'));
    pages+=slides.length;
    check(slides.length===a.slideCount&&slides.length===n.pages.length&&slides.length===t.sourcePages,'page-coverage',{lesson:id});
    check(slides.every((s,i)=>s.page===i+1),'slide-number-sequence',{lesson:id});
    check(sha(bytes)===a.sha256.markdown&&bytes.length===a.bytes.markdown,'markdown-hash-bytes',{lesson:id});
    const pdfBytes=await fs.readFile(pdfFile);
    check(sha(pdfBytes)===a.sha256.pdf&&pdfBytes.length===a.bytes.pdf,'pdf-hash-bytes',{lesson:id});
    check(a.durationMinutes===90&&a.slideTimings.reduce((sum,item)=>sum+item.minutes,0)===90,'slide-duration',{lesson:id});
    check(n.pages.reduce((sum,item)=>sum+item.minutes,0)===90&&t.durationMinutes===90,'transcript-duration',{lesson:id});
    check(JSON.stringify(a.homework)===JSON.stringify(old.homework),'textbook-homework-changed',{lesson:id});
    check(sha(bytes)===n.sourceLessonMarkdownSha256&&sha(bytes)===t.sourceSha256,'source-md-bindings',{lesson:id});
    const transcriptMd=path.join(stage,a.directory,'逐字稿.md'),transcriptPdf=path.join(stage,a.directory,'逐字稿.pdf');
    const transcriptMdBytes=await fs.readFile(transcriptMd),transcriptText=lf(transcriptMdBytes.toString('utf8'));
    check(sha(transcriptMdBytes)===t.markdownSha256&&sha(transcriptMdBytes)===n.sourceMarkdownSha256,'transcript-md-hash',{lesson:id});
    check(await hash(transcriptPdf)===t.pdfSha256,'transcript-pdf-hash',{lesson:id});
    const sections=[...transcriptText.matchAll(/^## 课件第(\d+)页 ([^\n]+)\n([\s\S]*?)(?=^## 课件第|$(?![\s\S]))/gm)];
    check(sections.length===slides.length&&sections.every((s,i)=>Number(s[1])===i+1),'transcript-page-sequence',{lesson:id});
    if(!u)for(const file of ['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']) {
      const relative=`${a.directory}/${file}`;
      check(await hash(path.join(stage,relative))===baseline.files[relative],'untouched-lesson-file-changed',{lesson:id,relative});untouchedFiles++;
    }
    const pageMap=u?.pageMap??slides.map(s=>({page:s.page,oldPage:s.page,title:s.title}));
    check(pageMap.length===slides.length,'page-map-coverage',{lesson:id});
    const originals=pageMap.filter(p=>p.oldPage!==null);
    check(originals.length===oldSlides.length&&originals.every((p,i)=>p.oldPage===i+1),'original-page-order',{lesson:id});
    for(const m of originals) {
      check(sourceComparable(slides[m.page-1].raw)===sourceComparable(oldSlides[m.oldPage-1].raw),'original-page-content-changed',{lesson:id,oldPage:m.oldPage,newPage:m.page});
      preservedPages++;
    }
    const paired=new Map(),newImages=[];
    for(let index=0;index<slides.length;index++) {
      const s=slides[index],note=n.pages[index],role=a.pageRoles[index],v=visible(s.raw),m=pageMap[index];
      check(note.page===s.page&&textKey(note.title)===textKey(s.title),'notes-page-title',{lesson:id,page:s.page});
      check(sha(note.noteText)===note.notesSha256,'notes-payload-hash',{lesson:id,page:s.page});
      const minutes=Number(s.raw.match(/建议用时(\d+)分钟/)?.[1]);
      check(minutes===note.minutes&&minutes===a.slideTimings[index].minutes,'page-timing-match',{lesson:id,page:s.page});
      check(!sourceLinePattern.test(v),'visible-source-line',{lesson:id,page:s.page});
      check(!/[（(]解答[）)]/.test(s.title),'answer-title-suffix',{lesson:id,page:s.page});
      const headings=[...v.matchAll(/^#{1,6}[ \t]+(.+)$/gm)].map(match=>textKey(match[1]));
      check(headings.filter(h=>h===textKey(s.title)).length===1,'duplicate-visible-title',{lesson:id,page:s.page});
      const expectedRole=role.label||'讲解';
      check(note.role===expectedRole,'role-mismatch',{lesson:id,page:s.page});
      if(note.role==='题目') {
        questions++;
        check(!answerHeadingPattern.test(v)&&!/^>[ \t]*\S/m.test(v),'answer-on-question-page',{lesson:id,page:s.page});
        check(questionText(s.raw).length>0,'empty-question',{lesson:id,page:s.page});
      } else if(note.role==='题目与参考答案') {
        answers++;
        const q=note.pairedQuestionPage,prior=n.pages[q-1];
        check(q>0&&q<s.page&&prior?.role==='题目'&&prior.question===note.question&&prior.questionSha256===note.questionSha256,'question-answer-pair',{lesson:id,page:s.page,questionPage:q});
        paired.set(q,(paired.get(q)??0)+1);
        check(questionText(s.raw)===questionText(slides[q-1].raw),'answer-question-not-repeated',{lesson:id,page:s.page,questionPage:q});
        check(answerHeadingPattern.test(v),'answer-section-missing',{lesson:id,page:s.page});
      }
      if(m?.oldPage===null&&m.kind==='question') {
        newQuestions++;
        const next=slides[index+1],nextMap=pageMap[index+1],module=plan.modules.find(item=>item.id===m.historyId);
        check(nextMap?.kind==='answer'&&nextMap?.historyId===m.historyId&&n.pages[index+1]?.pairedQuestionPage===s.page,'new-question-next-answer',{lesson:id,page:s.page});
        check(questionText(s.raw)===questionText(next.raw),'new-answer-question-not-repeated',{lesson:id,page:s.page});
        check(module?.answer&&!v.includes(module.answer),'new-question-contains-answer',{lesson:id,page:s.page});
      }
      if(sections[index]) {
        const body=sections[index][3],speech=body.match(/^### 讲述\n([\s\S]*?)(?=^### |$(?![\s\S]))/m)?.[1]?.trim(),cue=body.match(/^### 教师操作\n([\s\S]*?)(?=^### |$(?![\s\S]))/m)?.[1]?.trim();
        check(lf(speech??'')===lf(note.speech)&&lf(cue??'')===lf(note.cue),'transcript-notes-text',{lesson:id,page:s.page});
      }
    }
    for(const note of n.pages.filter(p=>p.role==='题目'))check(paired.get(note.page)===1,'question-pair-count',{lesson:id,page:note.page,count:paired.get(note.page)??0});
    for(const visual of a.visuals) {
      const imageFile=path.join(stage,visual.file),imageBytes=await fs.readFile(imageFile);
      check(sha(imageBytes)===visual.sha256,'visual-hash',{lesson:id,page:visual.slide,file:visual.file});
      const slide=slides[visual.slide-1];
      check(Boolean(slide)&&slide.raw.includes(`](${path.relative(path.join(stage,a.directory),imageFile).replaceAll('\\','/')})`),'visual-md-link',{lesson:id,page:visual.slide});
      if(path.extname(imageFile).toLowerCase()==='.svg') {
        const svg=imageBytes.toString('utf8'),texts=[...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(match=>textKey(entities(match[1].replace(/<[^>]+>/g,''))));
        check(!texts.includes(textKey(slide.title)),'duplicate-svg-title',{lesson:id,page:visual.slide});
      }
      if(/\/assets\/history-[^/]+\.png$/.test(visual.file)) {
        historyImages++;newImages.push({page:visual.slide,sha256:visual.sha256,file:visual.file});
      }
    }
    documents.push({lesson:id,slidePdf:pdfFile,transcriptPdf,slideCount:slides.length,transcriptPages:t.pdfPages});
    report.lessons.push({lesson:id,slideCount:slides.length,preservedOriginalPages:oldSlides.length,insertedPages:slides.length-oldSlides.length,minutes:90,
      questions:n.pages.filter(p=>p.role==='题目').length,answers:n.pages.filter(p=>p.role==='题目与参考答案').length,historyImages:newImages.length});
    if(pptxManifest) {
      const p=pptxMap.get(id);
      if(!check(Boolean(p),'pptx-record-missing',{lesson:id}))continue;
      const file=path.join(path.resolve(options['pptx-root']??stage),p.pptx),bytes=await fs.readFile(file);
      check(sha(bytes)===p.pptxSha256&&p.slideCount===slides.length,'pptx-hash-pages',{lesson:id});
      check(p.sourceMarkdownSha256===a.sha256.markdown&&p.sourcePdfSha256===a.sha256.pdf&&p.notesSourceSha256===t.markdownSha256,'pptx-source-bindings',{lesson:id});
      const receipt=await json(p.validationReport);
      check(receipt.finalSha256===p.pptxSha256&&receipt.firstPartyImport?.passed===true,'finalizer-hash-import',{lesson:id});
      for(const validator of ['packageIntegrity','presentationLayout'])check(receipt[validator]?.exitCode===0&&receipt[validator]?.finding_count===0,'finalizer-validator',{lesson:id,validator});
      check(receipt.fontSelection?.passed===true,'finalizer-font',{lesson:id});
      const fallback=await json(p.fallbackReport);
      check(fallback.outputSha256===p.pptxSha256&&fallback.allPngVerified===true&&fallback.nonFallbackPartsByteIdentical===true,'fallback-report',{lesson:id});
      pptxInputs.push({lesson:id,file,notes:n,historyImages:newImages,expectedFallbacks:fallback.fallbackCount});
    }
  }
  check(pages===967&&preservedPages===935,'total-page-coverage',{pages,preservedPages});
  check(questions===207&&answers===207,'actual-question-answer-count',{questions,answers});
  check(newQuestions===8&&historyImages===16,'new-history-page-coverage',{newQuestions,historyImages});
  check(untouchedFiles===80,'untouched-file-count',{untouchedFiles});
  report.checks={lessons:artifacts.size,slides:pages,preservedOriginalPages:preservedPages,insertedPages:pages-preservedPages,questions,answers,newQuestionAnswerPairs:newQuestions,
    historyPngs:historyImages,targetBaselineFilesChecked:targetFiles,originalAssetsChecked:originalAssets,untouchedLessonFilesChecked:untouchedFiles};
  const binaries=await inspectBinary({documents,pptx:pptxInputs,notesAuditModule:path.join(workspace,'tools/audit_physics_pptx_notes.py')});
  report.errors.push(...binaries.errors);
  for(const pdf of binaries.pdfs) {
    const expected=documents.find(item=>item.lesson===pdf.lesson);
    check(pdf.slidePages===expected.slideCount&&pdf.transcriptPages===expected.transcriptPages,'pdf-physical-page-count',{lesson:pdf.lesson,actualSlides:pdf.slidePages,actualTranscriptPages:pdf.transcriptPages});
    check(pdf.sizes.every(size=>Math.abs(size.width-960)<.02&&Math.abs(size.height-540)<.02),'pdf-page-size',{lesson:pdf.lesson});
    check(pdf.missingTranscriptLabels.length===0,'transcript-pdf-page-coverage',{lesson:pdf.lesson,missing:pdf.missingTranscriptLabels});
  }
  report.checks.slidePdfsChecked=binaries.pdfs.length;report.checks.transcriptPdfsChecked=binaries.pdfs.length;
  if(pptxManifest) {
    report.pptx=binaries.pptx;
    let checkedNotes=0,embeddedHistory=0,svgPictures=0;
    for(const p of binaries.pptx) {
      report.errors.push(...p.errors.map(error=>({code:'pptx-xml',lesson:p.lesson,error})));
      const expected=pptxInputs.find(item=>item.lesson===p.lesson);
      check(p.slideXmlParts===expected.notes.pages.length&&p.notesXmlParts===expected.notes.pages.length,'pptx-xml-part-coverage',{lesson:p.lesson,slides:p.slideXmlParts,notes:p.notesXmlParts});
      check(p.svgPictures===p.pngFallbacks&&p.svgPictures===expected.expectedFallbacks,'actual-svg-png-fallbacks',{lesson:p.lesson,svg:p.svgPictures,png:p.pngFallbacks,reported:expected.expectedFallbacks});
      check(p.historyImages.length===expected.historyImages.length&&p.historyImages.every(image=>image.embedded),'history-png-not-embedded',{lesson:p.lesson});
      checkedNotes+=p.checkedNotes;embeddedHistory+=p.historyImages.filter(image=>image.embedded).length;svgPictures+=p.svgPictures;
    }
    check(checkedNotes===967&&embeddedHistory===16,'pptx-global-notes-images',{checkedNotes,embeddedHistory});
    Object.assign(report.checks,{pptxDecksChecked:binaries.pptx.length,exactSpeakerNotesChecked:checkedNotes,historyPngsEmbedded:embeddedHistory,svgPicturesWithRealPngFallback:svgPictures});
  } else report.checks.pptx='explicitly-skipped';
} catch(error) {
  report.errors.push({code:'audit-execution',error:error.message,stack:error.stack});
}
report.passed=report.errors.length===0;
await fs.mkdir(work,{recursive:true});
await fs.writeFile(reportPath,JSON.stringify(report,null,2)+'\n','utf8');
console.log(JSON.stringify({passed:report.passed,mode:report.mode,errors:report.errors.length,checks:report.checks,report:reportPath}));
if(report.errors.length)process.exitCode=1;
