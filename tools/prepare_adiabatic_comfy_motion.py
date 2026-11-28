"""Upload the reviewed, equation-derived frames and build an ordered video graph.

No diffusion is used: it would not enforce thermodynamic equations. ComfyUI
assembles the actual unique frame sequence and encodes H.264 on the user's server.
"""
import hashlib
from pathlib import Path
from comfy_physics_client import request_json,upload_reference,save_json
from complete_physics_courseware import load

BASE='http://192.168.1.237:8188'
WORK=Path.cwd()/'tmp/physics_motion_revision_20261018'


def main():
    model=load(WORK/'adiabatic_frame_model.json')
    stats=request_json(BASE,'/system_stats',timeout=5)
    assert any('RX 9070' in d['name'] for d in stats['devices']), 'Expected user-selected GPU not active'
    queue=request_json(BASE,'/queue',timeout=5)
    assert not queue.get('queue_running') and not queue.get('queue_pending'),'Server busy; no interruption'
    assert stats['system']['ram_free']>22*1024**3,'Insufficient headroom for explicit IMAGE sequence'
    cache=WORK/'adiabatic_uploads.json'
    records=load(cache)['frames'] if cache.exists() else []
    byframe={r['frame']:r for r in records}
    for frame in model['frames']:
        local=Path(frame['file'])
        checksum=hashlib.sha256(local.read_bytes()).hexdigest()
        assert checksum==frame['sha256']
        if frame['frame'] in byframe:
            assert byframe[frame['frame']]['sha256']==checksum,'Uploaded frame differs from current model'
            continue
        uploaded,name=upload_reference(BASE,local,'20261018_motion','adiabatic',frame['frame'])
        records.append({'frame':frame['frame'],'sha256':checksum,'remote':name,'uploaded':uploaded})
        save_json(cache,{'frames':records,'server':BASE})
        if frame['frame']%24==0:print(f'Uploaded {frame["frame"]}/{len(model["frames"])} equation frames',flush=True)
    records.sort(key=lambda r:r['frame'])
    graph={}
    counter=0
    def add(kind,inputs):
        nonlocal counter
        counter+=1
        graph[str(counter)]={'class_type':kind,'inputs':inputs}
        return [str(counter),0]
    refs=[add('LoadImage',{'image':r['remote']}) for r in records]
    def batch(values):
        if len(values)==1:return values[0]
        n=len(values)//2
        return add('ImageBatch',{'image1':batch(values[:n]),'image2':batch(values[n:])})
    images=batch(refs)
    video=add('CreateVideo',{'images':images,'fps':model['fps']})
    save=add('SaveVideo',{'video':video,'filename_prefix':'codex_physics/20261018_motion/adiabatic_true_motion',
                          'format':'mp4','format.codec':'h264'})
    save_json(WORK/'adiabatic_motion_api.json',graph)
    save_json(WORK/'adiabatic_workflow_metadata.json',{'frameCount':len(refs),'fps':model['fps'],
              'durationSeconds':model['duration_seconds'],'videoNode':save[0],
              'deviceAtPreparation':stats['devices'],'orderedFrameIds':[r['frame'] for r in records],
              'sourceFrameHashes':[r['sha256'] for r in records],
              'diffusionNodes':0,'motionComesFrom':'Equation-derived existing-vector frames, not camera motion'})
    print(f'Prepared {len(graph)} nodes, {len(refs)} unique frames. Not submitted.')


if __name__=='__main__':main()
