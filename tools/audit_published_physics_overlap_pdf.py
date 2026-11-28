"""Independent, read-only verification of the final published 72-lesson batch."""
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as E
from pypdf import PdfReader

WORK=Path.cwd()/'tmp/physics_overlap_pdf_20261018'
SVG='http://www.w3.org/2000/svg'
def sha(data):return hashlib.sha256(data).hexdigest()
def file_sha(path):return sha(Path(path).read_bytes())
def load(path):return json.loads(Path(path).read_text(encoding='utf-8'))

def main():
    plan=load(WORK/'publication-r4/plan.json')
    receipt=load(WORK/'publication_receipt.json')
    if receipt.get('status')!='completed' or receipt.get('fileCount')!=len(plan['files']):raise ValueError('Publication incomplete')
    baseline=load(WORK/'baseline.json');public=Path(plan['publicRoot'])
    for item in plan['files']:
        if file_sha(item['target'])!=item['afterSha256']:raise ValueError('Published SHA mismatch: '+item['relative'])
    rows=[]
    for lesson in baseline['lessons']:
        folder=public/lesson['directory'];old=WORK/'baseline'/lesson['directory']
        mp4=(folder/'assets/media-observation.mp4').read_bytes();metadata_text=0
        with ZipFile(folder/'lesson.pptx') as z,ZipFile(old/'lesson.pptx') as before:
            if z.testzip():raise ValueError('Corrupt PPT')
            for part in z.namelist():
                if part.endswith('.svg'):
                    root=E.fromstring(z.read(part))
                    metadata_text+=len(root.findall('.//{'+SVG+'}metadata//{'+SVG+'}text'))
                if part.startswith('ppt/notesSlides/') and part.endswith('.xml') and z.read(part)!=before.read(part):raise ValueError('Speaker notes changed')
            videos=[p for p in z.namelist() if p.lower().endswith('.mp4')]
            if len(videos)!=1 or z.read(videos[0])!=mp4:raise ValueError('PPT embedded video differs')
            if metadata_text:raise ValueError('Renderable SVG metadata text remains')
        pdf=PdfReader(folder/'lesson.pdf');source=PdfReader(old/'lesson.pdf')
        if len(pdf.pages)!=lesson['slideCount']:raise ValueError('PDF page count differs')
        rich=[];uris=0;preserved=0
        for index,page in enumerate(pdf.pages):
            if tuple(page.mediabox)!=(0,0,960,540):raise ValueError('PDF dimensions differ')
            if index!=lesson['mediaPage']-1:
                a=source.pages[index].get_contents();b=page.get_contents()
                if (a.get_data() if a else b'')!=(b.get_data() if b else b''):raise ValueError('Original PDF page changed')
                preserved+=1
            for ref in page.get('/Annots',[]):
                annot=ref.get_object()
                if annot.get('/Subtype')=='/RichMedia':rich.append((index+1,annot))
                action=annot.get('/A',{})
                if hasattr(action,'get_object'):action=action.get_object()
                uris+=int(str(action.get('/URI','')).lower().endswith('.mp4'))
        if len(rich)!=1 or rich[0][0]!=lesson['mediaPage'] or uris:raise ValueError('PDF media count/page/URI differs')
        content=rich[0][1]['/RichMediaContent'];configuration=content['/Configurations'][0].get_object()
        instance=configuration['/Instances'][0].get_object();filespec=instance['/Asset'];stream=filespec['/EF']['/F']
        if stream.get_data()!=mp4:raise ValueError('PDF embedded video differs')
        embedded=pdf.root_object['/Names']['/EmbeddedFiles']['/Names']
        if len(embedded)!=2 or embedded[1].get_object()['/EF']['/F'].get_data()!=mp4:raise ValueError('PDF attachment alias missing')
        text=(folder/'lesson.md').read_text(encoding='utf-8')
        if 'PPT与PDF均已内嵌视频' not in text:raise ValueError('Markdown guidance missing')
        for match in re.finditer(r'\]\((assets/[^)]+)\)',text):
            if not (folder/match.group(1)).is_file():raise ValueError('Broken Markdown asset link')
        for filename in ('逐字稿.md','逐字稿.pdf'):
            if file_sha(folder/filename)!=file_sha(old/filename):raise ValueError('Transcript changed')
        rows.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'pptxSha256':file_sha(folder/'lesson.pptx'),
                     'pdfSha256':file_sha(folder/'lesson.pdf'),'slides':len(pdf.pages),'pdfNonMediaPagesPreserved':preserved,
                     'svgMetadataRenderableText':metadata_text,'pptxInternalMp4':True,'pdfInternalMp4':True,
                     'pdfVideoExternalLinks':uris,'notesAndTranscriptsUnchanged':True})
    result={'schema':'physics.published-overlap-pdf-audit/v1','status':'passed','lessons':rows,
            'lessonCount':len(rows),'totalSlides':sum(x['slides'] for x in rows),
            'nonMediaPdfPagesPreserved':sum(x['pdfNonMediaPagesPreserved'] for x in rows),
            'publishedFiles':len(plan['files']),'publicationReceiptSha256':file_sha(WORK/'publication_receipt.json')}
    (WORK/'published_independent_audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:v for k,v in result.items() if k!='lessons'},ensure_ascii=False))

if __name__=='__main__':main()
