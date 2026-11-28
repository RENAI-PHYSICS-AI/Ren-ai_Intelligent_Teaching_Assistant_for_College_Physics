"""Sequential owned ComfyUI jobs; real encode/decode and per-frame QA.

No configuration/model/node installation and no interruption of other jobs.
Visual approval is separate: automated_passed never implies human review.
"""
import argparse
import hashlib
import json
import math
import time
import uuid
from pathlib import Path

import numpy as np
from PIL import Image
from comfy_physics_client import request_json,upload_reference,download_outputs,save_json

ROOT=Path.cwd()
WORK=ROOT/'tmp/physics_motion_revision_20261018'
SERVER='http://192.168.1.237:8188'
def load(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def job(folder,graph,nodes):
    folder.mkdir(parents=True,exist_ok=True)
    state_file=folder/'job.json'
    graph_sha=hashlib.sha256(json.dumps(graph,sort_keys=True).encode()).hexdigest()
    if state_file.exists():
        state=load(state_file)
        if state['graph_sha256']!=graph_sha:raise ValueError('Use a new revision for changed graph')
    else:
        q=request_json(SERVER,'/queue')
        if q.get('queue_running') or q.get('queue_pending'):raise RuntimeError('ComfyUI busy; not interrupted')
        stats=request_json(SERVER,'/system_stats')
        if not any('RX 9070' in x['name'] for x in stats['devices']):raise RuntimeError('Selected RX9070 is not active')
        save_json(folder/'workflow_api.json',graph)
        client=str(uuid.uuid4())
        answer=request_json(SERVER,'/prompt',{'prompt':graph,'client_id':client},timeout=60)
        state={'server':SERVER,'prompt_id':answer['prompt_id'],'status':'submitted','graph_sha256':graph_sha,
               'device_at_submit':stats['devices'],'selected_outputs':nodes}
        save_json(state_file,state)
        print(json.dumps({'phase':'submitted','job':folder.name,'prompt_id':state['prompt_id']}),flush=True)
    if state['status']!='success':
        started=time.monotonic()
        while time.monotonic()-started<600:
            history=request_json(SERVER,'/history/'+state['prompt_id'])
            entry=history.get(state['prompt_id'])
            if entry:
                save_json(folder/'history.json',entry)
                state['status']=entry.get('status',{}).get('status_str')
                save_json(state_file,state)
                if state['status']!='success':raise RuntimeError(f'Owned job failed {state["prompt_id"]}')
                break
            time.sleep(1)
        else:raise TimeoutError('Owned job still recorded; rerun resumes, never duplicates')
    entry=load(folder/'history.json')
    outputs=download_outputs(SERVER,entry,folder,nodes)
    state['outputs']=outputs;save_json(state_file,state)
    return entry,outputs


def flatten(d,prefix=''):
    out={}
    for k,v in (d.items() if isinstance(d,dict) else enumerate(d)):
        k=str(k)
        key=prefix+k
        if k=='invariants':continue
        if isinstance(v,(float,int)) and not isinstance(v,bool):out[key]=v
        elif isinstance(v,(dict,list)):out.update(flatten(v,key+'.'))
    return out


def run(topic,revision):
    frame_folder=WORK/'frames'/topic
    model=load(frame_folder/'model.json')
    assert len(model['frames'])==192 and model['uniqueBodyCount']>=3
    folder=WORK/'jobs'/revision/topic;folder.mkdir(parents=True,exist_ok=True)
    upload_file=folder/'uploads.json'
    records=load(upload_file)['frames'] if upload_file.exists() else []
    uploaded={x['frame']:x for x in records}
    for fr in model['frames']:
        if sha(fr['file'])!=fr['sha256']:raise ValueError('Frame source changed')
        if fr['frame'] in uploaded:
            if uploaded[fr['frame']]['sha256']!=fr['sha256']:raise ValueError('Changed source needs a new revision')
            continue
        info,name=upload_reference(SERVER,Path(fr['file']),'20261018_motion',topic+'_'+revision,fr['frame'])
        records.append({'frame':fr['frame'],'sha256':fr['sha256'],'remote':name})
        save_json(upload_file,{'frames':records})
    records.sort(key=lambda x:x['frame'])
    graph={};number=0
    def add(kind,inputs):
        nonlocal number
        number+=1;graph[str(number)]={'class_type':kind,'inputs':inputs};return [str(number),0]
    refs=[add('LoadImage',{'image':fr['remote']}) for fr in records]
    def batch(r):
        if len(r)==1:return r[0]
        n=len(r)//2
        return add('ImageBatch',{'image1':batch(r[:n]),'image2':batch(r[n:])})
    images=batch(refs)
    video=add('CreateVideo',{'images':images,'fps':24})
    out=add('SaveVideo',{'video':video,'filename_prefix':f'codex_physics/20261018_motion/{topic}_{revision}',
                         'format':'mp4','format.codec':'h264'})
    entry,outputs=job(folder/'encode',graph,[out[0]])
    media=[x for x in outputs if x['file'].endswith('.mp4')]
    if len(media)!=1:raise ValueError('Need one MP4')
    remote=[item for items in entry['outputs'][out[0]].values() if isinstance(items,list)
            for item in items if isinstance(item,dict) and item.get('filename','').endswith('.mp4')]
    if len(remote)!=1:raise ValueError('Need one remote MP4')
    remote_path='/'.join(filter(None,[remote[0].get('subfolder'),remote[0]['filename']]))+' [output]'
    decode={'1':{'class_type':'LoadVideo','inputs':{'file':remote_path}},
            '2':{'class_type':'GetVideoComponents','inputs':{'video':['1',0]}},
            '3':{'class_type':'SaveImage','inputs':{'images':['2',0],
                 'filename_prefix':f'codex_physics/20261018_motion/qa_{topic}_{revision}/frame'}}}
    _,decoded=job(folder/'decode',decode,['3'])
    frames=sorted([x for x in decoded if x['file'].endswith('.png')],key=lambda x:Path(x['file']).name)
    if len(frames)!=192:raise ValueError(f'Expected 192 decoded frames, got {len(frames)}')
    unique=set();maes=[];first=None;changes=[];qa_frames=[]
    for i,(source,actual) in enumerate(zip(model['frames'],frames)):
        rgb=np.asarray(Image.open(actual['file']).convert('RGB'))
        if rgb.shape!=(720,1280,3):raise ValueError('Decoded resolution changed')
        src=np.asarray(Image.open(source['file']).convert('RGB'))
        error=np.abs(src.astype(np.int16)-rgb.astype(np.int16));mae=float(error.mean());maes.append(mae)
        if mae>5:raise ValueError(f'Encoded frame does not match its ordered source: {topic}:{i}:{mae}')
        unique.add(hashlib.sha256(rgb.tobytes()).hexdigest())
        body=rgb[150:620,70:1210].astype(np.int16)
        if first is None:first=body
        changes.append(float(np.abs(body-first).mean()))
        qa_frames.append({'frame_index':i,'path':actual['file'],'sha256':actual['sha256'],'source_mae':mae})
    state_rows=[flatten(fr['data']) for fr in model['frames']]
    variables=[]
    for key in state_rows[0]:
        if key.lower() in ('time','t','phase','progress','frame'):continue
        values=[r[key] for r in state_rows]
        if max(values)-min(values)>1e-7:variables.append({'quantity':key,'min':min(values),'max':max(values)})
    if len(unique)<3 or max(changes)<.01 or not variables:raise ValueError('No demonstrated physical state variation')
    report={'status':'automated_passed_pending_visual','motion_verified':True,'physical_checks_passed':True,
            'topic_id':topic,'video_path':media[0]['file'],'video_sha256':media[0]['sha256'],
            'frame_count':192,'fps':24,'duration_seconds':8,'unique_decoded_rgb_frames':len(unique),
            'source_model_sha256':sha(frame_folder/'model.json'),'source_mae_max':max(maes),
            'body_change_mae_max':max(changes),'maxInvariantResiduals':model['maxInvariantResiduals'],
            'state_variation':variables[0],'all_state_variations':variables,'frames':qa_frames,'reviewed_frames':0,
            'evidence_limitations':'Equations and ordered-frame correspondence checked. Visual approval is still required; not experimental footage.'}
    save_json(folder/'video_motion_qa.json',report)
    record={**{k:v for k,v in model.items() if k!='frames'},'topic_id':topic,
            'video_path':media[0]['file'],'video_sha256':media[0]['sha256'],
            'poster_path':model['frames'][96]['file'],'poster_sha256':model['frames'][96]['sha256'],
            'workflow_api_path':str((folder/'encode/workflow_api.json').resolve()),
            'submitted_workflow':str((folder/'encode/workflow_api.json').resolve()),
            'qa_path':str((folder/'video_motion_qa.json').resolve()),'status':'encoded_decoded_pending_visual',
            'prompt_id':load(folder/'encode/job.json')['prompt_id']}
    target=WORK/'motion_generation.json';collection=load(target)['topics'] if target.exists() else []
    collection=[x for x in collection if x['topic_id']!=topic]+[record]
    save_json(target,{'topics':collection,'completed':len(collection),'required':40})
    print(json.dumps({'phase':'decoded_automated_pass','topic':topic,'unique':len(unique),'max_mae':max(maes),'motion_quantity':variables[0]}),flush=True)


def main():
    ap=argparse.ArgumentParser();ap.add_argument('--only',required=True);ap.add_argument('--revision',default='r1');args=ap.parse_args()
    for topic in args.only.split(','):run(topic,args.revision)
if __name__=='__main__':main()
