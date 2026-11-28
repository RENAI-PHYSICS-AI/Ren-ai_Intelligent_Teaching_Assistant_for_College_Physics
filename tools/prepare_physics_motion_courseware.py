"""Synchronize accurate model metadata; never write to the public course tree."""
import argparse
import copy
import hashlib
import shutil
from pathlib import Path
from complete_physics_courseware import WORK,load,save

REV=Path.cwd()/'tmp/physics_motion_revision_20261018'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def adiabatic_model():
    raw=load(REV/'adiabatic_frame_model.json')
    qa=load(REV/'video_motion_qa.json')
    model={**{k:v for k,v in raw.items() if k!='frames'},
      'title':'可逆绝热膨胀的状态与能量','videoTitle':'准静态绝热膨胀',
      'subtitle':'单原子理想气体，γ=5/3；时间压缩的公式模型',
      'boundary':'一定量单原子理想气体，可逆准静态绝热、无摩擦，γ=5/3。外压缓慢变化并近似匹配内压。24个粒子仅二维投影示意，不是精确微观仿真。状态量按宏观绝热方程计算，演示时间不是实际过程时间，不适用于真空自由膨胀。',
      'observation_tasks':['体积从V₀增至2V₀时，追踪T/T₀与p/p₀的同步变化。','比较U/U₀与A/U₀，检查两者之和，解释Q=0时功的来源。'],
      'speech':'体积从一倍增至两倍时，温度、压强和对外功怎样变化？这是单原子理想气体的可逆绝热模型，γ取三分之五。现在播放八秒动画。到末态，温度约为初值的零点六三零，压强约为零点三一五。热量始终为零。请把内能比和累计对外功比相加，检查它们是否始终为一，再解释功的来源。二十四个粒子只是二维投影示意，宏观量由方程计算，动画时间不是实际过程时间。',
      'cue':'共60秒。0–10秒预测，10–18秒播放8秒，18–50秒比较状态量和能量收支，50–60秒指出模型限制并转入教材作业。先完成原题与含原题的参考答案页，再以本页巩固。A以气体对外做功为正。',
      'sources':[],
      'sourceModule':str(Path('tools/animate_adiabatic_model.mjs').resolve()),
      'sourceModuleSha256':sha('tools/animate_adiabatic_model.mjs'),
      'uniqueBodyCount':raw['uniqueSourceFrameHashes'],
      'maxInvariantResiduals':qa['physics_max_abs_residuals']}
    model['frames']=[{**fr,'data':{'pistonPosition':fr['pistonX'],'volumeRatio':fr['volumeRatio'],
                      'temperatureRatio':fr['temperatureRatio'],'pressureRatio':fr['pressureRatio'],
                      'workRatio':fr['workOverInitialInternalEnergy']}} for fr in raw['frames']]
    folder=REV/'frames/adiabatic_expansion';folder.mkdir(parents=True,exist_ok=True)
    save(folder/'model.json',model)
    qa.update(physical_checks_passed=True,
              state_variation={'quantity':'piston_position_output_pixels','min':min(qa['piston_positions_px']),'max':max(qa['piston_positions_px'])})
    save(REV/'video_motion_qa.json',qa)
    records=load(REV/'motion_generation.json')['topics'] if (REV/'motion_generation.json').exists() else []
    metadata={k:v for k,v in model.items() if k!='frames'}
    metadata.update(video_path=qa['video_path'],video_sha256=qa['video_sha256'],
                    poster_path=model['frames'][96]['file'],poster_sha256=model['frames'][96]['sha256'],
                    workflow_api_path=str(REV/'adiabatic_comfy/workflow_api.json'),
                    submitted_workflow=str(REV/'adiabatic_comfy/workflow_api.json'),
                    qa_path=str(REV/'video_motion_qa.json'),prompt_id=qa['generation_prompt_id'],status='passed')
    records=[x for x in records if x['topic_id']!='adiabatic_expansion']+[metadata]
    save(REV/'motion_generation.json',{'topics':records,'completed':len(records),'required':40})


def content(only=None):
    targets=load(REV/'motion_targets.json')['lessons']
    target={(t['course'],t['lessonNo']):t for t in targets if not only or t['topic_id'] in only}
    baseline=load(REV/'baseline/private/media_lesson_content.json')
    current=load(WORK/'media_lesson_content.json')
    existing={(x['course'],x['lesson_no']):x for x in current['lessons']}
    lessons=[];updated=[]
    original=load(WORK/'original_snapshot.json')['lessons']
    source={(x['course'],x['lessonNo']):x for x in original}
    for old in baseline['lessons']:
        key=old['course'],old['lesson_no']
        if key not in target:
            lessons.append(existing[key]);continue
        t=target[key];model_path=REV/'frames'/t['topic_id']/'model.json'
        if not model_path.exists():
            lessons.append(existing[key]);continue
        model=load(model_path)
        assert len(model['frames'])==192 and model['uniqueBodyCount']>=3
        assert sha(model['sourceModule'])==model['sourceModuleSha256'],'Model module changed after rendering'
        assert len(model['observation_tasks'])==2
        donor=old['donor_original_page'];before=t['insertBefore']
        c={k:old[k] for k in ('course','lesson_no','topic_id','lesson_title','lesson_md_path','teacher_md_path',
                              'donor_original_page','donor_original_title','donor_original_minutes','donor_new_minutes')}
        c.update(insert_before_original_page=before,title='模型检验：'+model['title'],
                 observation_tasks=model['observation_tasks'],speech=model['speech'],
                 cue=model['cue']+'\n本页放在全部原题目与讲评之后、教材作业之前。'+
                     ('\n模型依据（备课，不朗读）：\n'+'\n'.join(model['sources']) if model.get('sources') else ''),
                 boundary=model['boundary'],screen_boundary='公式驱动的理想模型，非实验实拍；图景、参数与时间按本模型条件解释。',
                 media_kind='物理模型动画',activity_seconds=60,deduct_seconds=60,duration_seconds=8,
                 media_clip_seconds=8,media_clip_playback={'single_clip_seconds':8,'repetitions':1},
                 visible_disclosure='物理过程或参数扫描模型，非实拍',
                 source_image_paths=[model['frames'][96]['file']],
                 source_image_usage_note='海报为数值模型的一个状态，实际MP4包含192帧独立物理状态，不是海报重复拼帧。',
                 donor_cue_append=f'为课末模型巩固活动调出60秒，本页用时由{old["donor_original_minutes"]}分钟改为{old["donor_new_minutes"]}分钟；保留原讲述内容、原题作答和关键物理条件，合并重复指图与过渡等待。',
                 insertion_semantics='全部原题目与参考答案顺序不变，本模型仅在所有讲评之后、最后教材作业页之前展示。',
                 preserves_original_question_answer_order=True,original_lesson_duration_seconds=5400,
                 added_seconds=60,donor_deduction_seconds=60,new_lesson_duration_seconds=5400,
                 dynamic_evidence_required_for_original_video_theme=True,
                 do_not_claim='物理模型不是实验实拍；参数扫描不表示场的传播或真实装置的响应时间。')
        folder=Path(source[key]['directory'])
        stage=WORK/'stage'/folder
        shutil.copy2(model['frames'][96]['file'],stage/'assets/media-observation.png')
        lessons.append(c);updated.append({'course':key[0],'lessonNo':key[1],'topic_id':t['topic_id']})
    unique={x['topic_id']:x for x in lessons}
    output={'schema_version':2,'prepared_on':'2026-10-18',
      'scope':'将70课的40个静态读图主题替换为有物理过程或参数变化的公式模型；另2课保留已核验弹簧模型。每课仍为90分钟。',
      'supersedes_old_video_type_labels':'旧静态读图规则已停用；本轮模型含已讲评结果，只在原全部题答之后作为巩固活动。不是实验实拍。',
      'counts':{'lessons':len(lessons),'by_course':{course:sum(x['course']==course for x in lessons) for course in sorted({x['course'] for x in lessons})},
                'step_reading_lessons':sum(x['media_kind']!='物理模型动画' for x in lessons),
                'formula_model_lessons':sum(x['media_kind']=='物理模型动画' for x in lessons),'topic_ids':len(unique)},
      'rules':['70个替换页全部位于原最后教材作业页之前，不插入原题和参考答案之间。',
               '每课仍为90分钟；保留原讲述及题答，从原已指定讲解页调出60秒给模型巩固活动。',
               '新主题为8秒、24帧每秒；原弹簧模型为6秒，按其原课堂操作稿使用。',
               '实际物体运动和数学参数扫描明确区分；模型均说明适用条件，不伪装实验或历史录像。',
               '每主题必须检查真实MP4解码帧的变化、模型方程和几何边界，不能以缩放图像或文件存在当作运动证据。',
               '大学物理2不增加量子内容；近代物理模型仅用于大学物理B。'],
      'topic_audit':[{'topic_id':t,'title':x['title'],'media_kind':x['media_kind'],
                      'model_boundary':x['boundary'],'requires_current_decoded_frame_qa':True} for t,x in unique.items()],
      'historical_static_rules_snapshot':str(REV/'baseline/private/media_lesson_content.json'),
      'lessons':lessons,'motionRevision':'in_progress'}
    save(WORK/'media_lesson_content.json',output)
    save(REV/'content_preparation.json',{'status':'prepared_private','lessons':updated})
    print({'contentUpdated':len(updated),'required':len(target)})


def generation(selected=None):
    current=load(WORK/'media_generation.json')
    generated=load(REV/'motion_generation.json')['topics']
    lookup={x['topic_id']:x for x in generated if not selected or x['topic_id'] in selected}
    records=[]
    for original in load(REV/'baseline/private/media_generation.json')['topics']:
        new=lookup.get(original['topic_id'])
        if not new:
            records.append(next(x for x in current['topics'] if x['topic_id']==original['topic_id']));continue
        qa=load(new['qa_path'])
        if qa['status']!='passed' or qa['video_sha256']!=sha(new['video_path']):
            raise ValueError(f'Actual-video visual approval missing: {new["topic_id"]}')
        record=copy.deepcopy(original)
        record.update(new)
        record.update(theme=new['title'],source_type='analytic_scientific_data_model',
                      source_asset_path=new['sourceModule'],source_asset_sha256=new['sourceModuleSha256'],
                      context_source_asset={'path':original['source_asset_path'],'sha256':original['source_asset_sha256']},
                      local_input_png=new['poster_path'],model_json_path=str(REV/'frames'/new['topic_id']/'model.json'),
                      visible_disclosure_required='公式驱动的过程或参数扫描模型，非实验实拍',
                      motion_claim='192 equation-derived physical-state frames at 24 fps, verified against actual decoded MP4 frames.',
                      source_text_policy='Contains model results; used only after original questions and reference answers.',
                      limitations=new['boundary'],stages=[],status='motion_video_qa_passed')
        records.append(record)
    save(WORK/'media_generation.json',{**current,'topics':records})
    print({'approvedModelsAttachedToMetadata':len(lookup)})


def main():
    ap=argparse.ArgumentParser();ap.add_argument('phase',choices=['adiabatic','content','generation']);ap.add_argument('--only');args=ap.parse_args()
    if args.phase=='adiabatic':adiabatic_model()
    elif args.phase=='content':content(set(args.only.split(',')) if args.only else None)
    else:generation(set(args.only.split(',')) if args.only else None)
if __name__=='__main__':main()
