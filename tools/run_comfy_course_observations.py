"""Run the reviewed topic workflows sequentially on the user's ComfyUI.

Owned prompt IDs are persisted before polling. Resume never duplicates jobs,
and other users' jobs are never interrupted or deleted.
"""
import argparse
import hashlib
import json
import time
import uuid
from pathlib import Path

from comfy_physics_client import request_json, upload_reference, validate_nodes, download_outputs, save_json

WORK = Path.cwd() / 'tmp/physics_complete_20261018'
SERVER = 'http://192.168.1.237:8188'


def run_topic(topic, revision='r1'):
    folder = WORK / ('media_jobs' if revision == 'r1' else 'media_jobs_' + revision) / topic['topic_id']
    folder.mkdir(parents=True, exist_ok=True)
    state_path = folder / 'job.json'
    if state_path.exists():
        state = json.loads(state_path.read_text(encoding='utf-8'))
    else:
        queue = request_json(SERVER, '/queue')
        if queue.get('queue_running') or queue.get('queue_pending'):
            raise RuntimeError('ComfyUI is busy; no job submitted, no interruption')
        stats = request_json(SERVER, '/system_stats')
        if not any('RX 9070' in d['name'] for d in stats['devices']):
            raise RuntimeError('RX 9070 is not selected; no job submitted')
        source = Path(topic['local_input_png'])
        uploaded, remote_name = upload_reference(SERVER, source, '20261018', 'observation_'+topic['topic_id'], 1)
        workflow = json.loads(Path(topic['workflow_api_path']).read_text(encoding='utf-8'))
        for node in workflow.values():
            if node['class_type'] == 'LoadImage':
                node['inputs']['image'] = remote_name
        validate_nodes(SERVER, workflow)
        save_json(folder / 'workflow_api.json', workflow)
        client = str(uuid.uuid4())
        result = request_json(SERVER, '/prompt', {'prompt': workflow, 'client_id': client})
        state = {'topic_id': topic['topic_id'], 'server': SERVER, 'prompt_id': result['prompt_id'],
                 'client_id': client, 'uploaded': uploaded, 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
                 'device_at_submit': stats['devices'], 'status': 'submitted',
                 'output_nodes': [k for k,v in workflow.items() if v['class_type'] in ('SaveImage', 'SaveVideo')]}
        save_json(state_path, state)
    if state['status'] != 'success':
        start = time.monotonic()
        while time.monotonic() - start < 180:
            history = request_json(SERVER, '/history/' + state['prompt_id'])
            entry = history.get(state['prompt_id'])
            if entry:
                save_json(folder / 'history.json', entry)
                state['status'] = entry.get('status', {}).get('status_str')
                save_json(state_path, state)
                if state['status'] != 'success':
                    raise RuntimeError(f'ComfyUI task failed: {state["prompt_id"]}')
                break
            time.sleep(1)
        else:
            raise RuntimeError('Polling limit reached; task not cancelled; rerun resumes the recorded ID')
    else:
        entry = json.loads((folder / 'history.json').read_text(encoding='utf-8'))
    outputs = download_outputs(SERVER, entry, folder, state['output_nodes'])
    state['outputs'] = outputs
    save_json(state_path, state)
    video = [r for r in outputs if Path(r['file']).suffix == '.mp4']
    images = [r for r in outputs if Path(r['file']).suffix == '.png']
    if len(video) != 1 or len(images) != 3:
        raise ValueError(f'Need one video and three exact keyframes, got {len(video)}, {len(images)}')
    poster_node = str(topic.get('output_nodes', {}).get('poster', ''))
    full = [r for r in images if str(r['node']) == poster_node]
    if len(full) != 1:
        raise ValueError('No unique full-figure poster')
    return {**topic, 'status': 'generated_pending_visual_qa', 'prompt_id': state['prompt_id'],
            'video_path': video[0]['file'], 'video_sha256': video[0]['sha256'],
            'poster_path': full[0]['file'], 'poster_sha256': full[0]['sha256'],
            'keyframes': images, 'submitted_workflow': str(folder / 'workflow_api.json')}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--only')
    parser.add_argument('--revision', default='r1')
    parser.add_argument('--update', action='store_true')
    args = parser.parse_args()
    topics = json.loads((WORK / 'media_topics.json').read_text(encoding='utf-8'))['topics']
    if args.only:
        selected = set(args.only.split(','))
        topics = [t for t in topics if t['topic_id'] in selected]
    if not topics:
        raise ValueError('No selected topics')
    output = WORK / ('media_generation_partial.json' if args.only and not args.update else 'media_generation.json')
    records = json.loads(output.read_text(encoding='utf-8'))['topics'] if args.update else []
    for index, topic in enumerate(topics, 1):
        if topic['topic_id'] == 'spring_energy':
            video = Path('tmp/physics_comfy_20261018/analytic_spring_hd_final/analytic_spring_final_00002_.mp4').resolve()
            poster = Path('tmp/physics_comfy_20261018/analytic_hd_qa/frame_00001_.png').resolve()
            if hashlib.sha256(video.read_bytes()).hexdigest() != '64450c62e45b16d559a1feb2df681a8474d7d1e7ed197d1bc7bbda67c1956515':
                raise ValueError('Approved spring video changed')
            result = {**topic, 'status': 'previously_approved_144_frames', 'video_path': str(video),
                      'video_sha256': hashlib.sha256(video.read_bytes()).hexdigest(), 'poster_path': str(poster),
                      'poster_sha256': hashlib.sha256(poster.read_bytes()).hexdigest(), 'output_dimensions': [1280,720]}
        else:
            result = run_topic(topic, args.revision)
        records = [r for r in records if r['topic_id'] != topic['topic_id']]
        records.append(result)
        save_json(output, {'topics': records, 'completed': len(records), 'required': 41 if args.update else len(topics)})
        print(json.dumps({'topic': topic['topic_id'], 'done': index, 'total': len(topics), 'status': result['status']}, ensure_ascii=False), flush=True)
    if len(records) == 41:
        print('All 41 topics generated; visual QA is still required.', flush=True)


if __name__ == '__main__':
    main()
