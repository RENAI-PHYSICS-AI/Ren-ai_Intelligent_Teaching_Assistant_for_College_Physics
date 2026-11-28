"""Attach generated, reviewed media to private lesson staging folders only."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

WORK = Path.cwd() / 'tmp/physics_complete_20261018'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--partial', action='store_true')
    parser.add_argument('--only')
    args = parser.parse_args()
    media = json.loads((WORK / ('media_generation_partial.json' if args.partial else 'media_generation.json')).read_text(encoding='utf-8'))
    lookup = {t['topic_id']: t for t in media['topics']}
    lessons = json.loads((WORK / 'completion_inputs.json').read_text(encoding='utf-8'))['lessons']
    records = []
    for lesson in lessons:
        if args.only and f'{lesson["course"]}:{lesson["lessonNo"]}' not in args.only.split(','):
            continue
        topic = lookup.get(lesson['media']['topic_id'])
        if not topic:
            if args.partial:
                continue
            raise ValueError('Missing topic')
        folder = Path(lesson['stageDirectory']) / 'assets'
        for field, name, checksum in [('video_path','media-observation.mp4','video_sha256'),
                                      ('poster_path','media-observation.png','poster_sha256')]:
            source, target = Path(topic[field]), folder / name
            if hashlib.sha256(source.read_bytes()).hexdigest() != topic[checksum]:
                raise ValueError('Media checksum changed')
            shutil.copy2(source, target)
        provenance = {k:topic[k] for k in ('topic_id','video_kind','video_path','video_sha256','poster_sha256','duration_seconds')}
        provenance.update({'course':lesson['course'],'lessonNo':lesson['lessonNo'], 'page':lesson['mediaPage'],
            'status':'embedded_after_pptx_merge','source_asset_path':topic['source_asset_path'],
            'source_asset_sha256':topic['source_asset_sha256'], 'prompt_id':topic.get('prompt_id'),
            'boundary':lesson['media']['boundary'],
            'disclosure':'公式驱动模型，非实拍' if lesson['media']['media_kind']=='物理模型动画' else '分步读图，非实验实拍'})
        (folder / 'media-observation.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2),encoding='utf-8')
        records.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'topic_id':topic['topic_id']})
    receipt=WORK/('media_attach_partial.json' if args.partial else 'media_attach.json')
    if args.only and receipt.exists():
        keys={(x['course'],x['lessonNo']) for x in records}
        records=[x for x in json.loads(receipt.read_text(encoding='utf-8'))['lessons'] if (x['course'],x['lessonNo']) not in keys]+records
    receipt.write_text(json.dumps({'lessons':records},ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'attached':len(records)}))


if __name__=='__main__':
    main()
