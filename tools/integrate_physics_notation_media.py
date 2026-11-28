"""Snapshot and integrate reviewed notation-only model media replacements."""
import argparse
import copy
import hashlib
import json
import posixpath
import shutil
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as ET

WORK=Path('tmp/physics_notation_20261018').resolve()
TOPICS={'self_induction','traveling_wave_energy','grating_count','gas_temperature_mass',
        'speed_distribution','equipartition','reverse_cycle','carnot_efficiency','photoelectric'}
NS={'p':'http://schemas.openxmlformats.org/presentationml/2006/main',
    'a':'http://schemas.openxmlformats.org/drawingml/2006/main',
    'r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def prepare():
    plan=json.loads((WORK/'plan.json').read_text(encoding='utf-8'))
    public=Path(plan['publicRoot'])
    old={r['directory']:r for r in plan['lessons']}
    media=[]
    for row in plan['allLessons']:
        if row['topic_id'] not in TOPICS:continue
        folder=WORK/'baseline'/row['directory'];folder.mkdir(parents=True,exist_ok=True)
        for name,expected in row['sha256'].items():
            source=public/row['directory']/name
            assert sha(source)==expected
            if not (folder/name).exists():shutil.copy2(source,folder/name)
        assets=[]
        for name in ('media-observation.mp4','media-observation.png','media-observation.json'):
            source=public/row['directory']/'assets'/name
            dest=folder/'assets'/name;dest.parent.mkdir(parents=True,exist_ok=True)
            if dest.exists():assert sha(dest)==sha(source)
            else:shutil.copy2(source,dest)
            assets.append({'relative':row['directory']+'/assets/'+name,'sha256':sha(source)})
        if row['directory'] not in old:
            old[row['directory']]=copy.deepcopy(row);old[row['directory']]['records']=[]
        old[row['directory']]['notationMediaUpdated']=True
        media.append({'course':row['course'],'lessonNo':row['lessonNo'],'directory':row['directory'],
                      'topic_id':row['topic_id'],'page':row['mediaPage'],'assets':assets})
    assert len(media)==15 and len(old)==24
    plan['lessons']=list(old.values());plan['mediaLessons']=media
    plan['textChangedLessonCount']=14;plan['mediaChangedLessonCount']=15
    save(WORK/'plan.json',plan)
    print(json.dumps({'affectedLessons':len(old),'mediaLessons':len(media)},ensure_ascii=False))

def pptx_media():
    plan=json.loads((WORK/'plan.json').read_text(encoding='utf-8'))
    generated=json.loads((WORK/'media_labels/media_repair_report.json').read_text(encoding='utf-8'))
    topics={t['topic_id']:t for t in generated['topics']}
    assert set(topics)==TOPICS
    report=[]
    for lesson in plan['mediaLessons']:
        key=lesson['directory'];topic=topics[lesson['topic_id']]
        video=Path(topic['video_path']);poster=Path(topic['poster_path'])
        assert sha(video)==topic['video_sha256'] and sha(poster)==topic['poster_sha256']
        base=WORK/'candidates'/key/'lesson.pptx'
        if not base.exists():base=WORK/'baseline'/key/'lesson.pptx'
        out=WORK/'media_candidates'/key/'lesson.pptx';out.parent.mkdir(parents=True,exist_ok=True)
        with ZipFile(base) as old:
            parts=old.namelist()
            video_parts=[p for p in parts if p.lower().endswith('.mp4')]
            assert len(video_parts)==1
            original_video=(WORK/'baseline'/key/'assets/media-observation.mp4').read_bytes()
            assert old.read(video_parts[0])==original_video
            posters=[]
            for part in parts:
                if not part.startswith('ppt/slides/slide') or not part.endswith('.xml'):continue
                xml=ET.fromstring(old.read(part))
                for pic in xml.findall('.//p:pic',NS):
                    prop=pic.find('p:nvPicPr/p:cNvPr',NS)
                    if prop is None or 'course-media-poster' not in (prop.get('name'),prop.get('descr')):continue
                    rid=pic.find('p:blipFill/a:blip',NS).get('{'+NS['r']+'}embed')
                    relpart=posixpath.join(posixpath.dirname(part),'_rels',posixpath.basename(part)+'.rels')
                    rel=next(r for r in ET.fromstring(old.read(relpart)) if r.get('Id')==rid)
                    target=rel.get('Target')
                    target=target.lstrip('/') if target.startswith('/') else posixpath.normpath(posixpath.join(posixpath.dirname(part),target))
                    posters.append(target)
            assert len(posters)==1
            assert old.read(posters[0])==(WORK/'baseline'/key/'assets/media-observation.png').read_bytes()
            replacements={video_parts[0]:video.read_bytes(),posters[0]:poster.read_bytes()}
            with ZipFile(out,'w') as new:
                for info in old.infolist():new.writestr(info,replacements.get(info.filename,old.read(info.filename)))
        with ZipFile(base) as old,ZipFile(out) as new:
            assert old.namelist()==new.namelist()
            changed=[p for p in old.namelist() if old.read(p)!=new.read(p)]
            assert set(changed)==set(replacements)
        asset_out=WORK/'media_candidates'/key/'assets';asset_out.mkdir(parents=True,exist_ok=True)
        shutil.copy2(video,asset_out/'media-observation.mp4');shutil.copy2(poster,asset_out/'media-observation.png')
        metadata=json.loads((WORK/'baseline'/key/'assets/media-observation.json').read_text(encoding='utf-8-sig'))
        metadata.update(video_path=str(Path(plan['publicRoot'])/key/'assets/media-observation.mp4'),
                        video_sha256=topic['video_sha256'],poster_sha256=topic['poster_sha256'],
                        notation_revision='2026-10-18: 标签采用真实下标，模型状态、几何和时长保持。',
                        notation_physics_data_unchanged=True,notation_generation_evidence=str(WORK/'media_labels/media_repair_report.json'))
        if topic.get('prompt_id'):metadata['notation_prompt_id']=topic['prompt_id']
        save(asset_out/'media-observation.json',metadata)
        report.append({'directory':key,'course':lesson['course'],'lessonNo':lesson['lessonNo'],'topic_id':lesson['topic_id'],
                       'output':str(out),'sha256':sha(out),'changedParts':changed,'allOtherPartsByteIdentical':True})
    save(WORK/'pptx_media_integration.json',{'passed':True,'lessons':report})
    print(json.dumps({'mediaPptx':len(report)},ensure_ascii=False))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('phase',choices=['prepare','pptx']);args=parser.parse_args()
    if args.phase=='prepare':prepare()
    else:pptx_media()
