"""Bind curated history, verified portraits and the untouched current lesson pages."""
import hashlib,json,re
from pathlib import Path
from complete_physics_courseware import parse_transcript
from merge_physics_history_portraits import raw_slide_blocks,prepare_notes
W=Path('tmp/physics_history_portraits_20261019').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
base=load(W/'baseline.json');inventory=load(W/'inventory.json')
modules={x['id']:x for n in ['content_mechanics.json','content_waves_modern.json'] for x in load(W/n)['modules']}
persons={x['id']:x for n in ['source_mechanics_em.json','source_waves_modern.json'] for x in load(W/n)['persons']}
for person in persons.values():
 p=W/person['imagePath'];assert p.is_file();person['imageSha256']=sha(p)
 person['portraitAsset']='assets/portrait-'+person['id']+p.suffix.lower()
shortnames={'huygens':'惠更斯','young':'托马斯·杨','fresnel':'菲涅耳','fraunhofer':'夫琅禾费','brewster':'布儒斯特','joule':'焦耳','carnot':'萨迪·卡诺','perrin':'佩兰','planck':'普朗克','einstein':'爱因斯坦','compton':'康普顿','bohr':'玻尔'}
labels={'galileo':'约1636-1640年肖像画','newton':'据1689年原作临摹的画像','coulomb':'1894年身后肖像画','oersted':'1851年前银版摄影','ampere':'历史肖像版画','faraday':'1841-1842年肖像画','maxwell':'1882年版画（据照片绘制）','huygens':'1671年肖像画','young':'历史肖像画','fresnel':'历史肖像版画','fraunhofer':'历史人物版画','brewster':'真实历史照片','joule':'1874年肖像版画','carnot':'1878年再版书卷首画像','perrin':'真实历史照片','planck':'1933年人物照片','einstein':'1921年人物照片','compton':'真实历史照片','bohr':'真实历史照片'}
for person in persons.values():
 person['displayName']=shortnames.get(person['id'],person['name'])
 person['displayDates']=person['lifeDates'].replace('—','-').replace('–','-')
 person['displayImageNature']=labels[person['id']]
lessons=[];qa=[]
for old in base['lessons']:
 source=W/'baseline'/old['directory'];md=(source/'lesson.md').read_text(encoding='utf8')
 front,blocks=raw_slide_blocks(md);prefix,script=parse_transcript((source/'逐字稿.md').read_text(encoding='utf8'))
 pages=[]
 for i,(block,note) in enumerate(zip(blocks,script),1):
  body=re.sub(r'<!--.*?-->','',block,flags=re.S).strip();body=re.sub(r'\s*---\s*$','',body).strip()
  typ=re.search(r'<!--\s*slide:\s*\d+;\s*type:\s*([^>]+?)\s*-->',block).group(1).strip()
  pages.append({'uid':f'old{i}','oldPage':i,'title':note['title'],'type':typ,'role':note['role'],'minutes':note['minutes'],
   'markdown':body,'narration':note['speech'].split('\n\n'),'cue':note['cue'],'donorKind':None})
 inv=next(x for x in inventory['lessons'] if x['directory']==old['directory'])
 histories=[p for p in inv['history_pages'] if p.get('history_kind')=='history' or p['title'] in inventory['canonicalHistoryTitles']]
 assert len(histories)==(0 if old['course']=='大学物理B' and old['lessonNo'] in [19,20] else 1)
 if histories:
  hp=histories[0];page=pages[hp['page']-1];topic=inventory['canonicalHistoryTitles'][hp['title']];scene=hp['images'][0]
  scene_path=scene['path'];scene_alt=scene['alt'];title=hp['title']
 else:
  topic='quantum_light' if old['lessonNo']==19 else 'quantum_atom'
  title='普朗克与爱因斯坦：量子观念的推进' if topic=='quantum_light' else '玻尔与康普顿：两类量子证据'
  page={'uid':'quantum_history','oldPage':None,'title':title,'type':'content','role':'讲解','minutes':2,'donorKind':'history_portrait'}
  scene_path=None;scene_alt=None;pages.insert(3,page)
  for n in [0,1]:
   assert pages[n]['minutes']==2
   pages[n]['minutes']=1;pages[n]['cue']+='\n本页按1分钟紧凑讲述，保留原讲述内容，减少展示与过渡等待。'
 module=modules[topic];ppl=[persons[x] for x in module['personIds']]
 speech=module['shortSpeech'] if page['minutes']==1 else module['longSpeech'];assert speech
 citations=[]
 for s in module.get('sources',[]):citations.append((s['title'],s['url']))
 for person in ppl:
  for f in person['facts']:citations.append((f.get('sourceTitle',f.get('title','史实资料')),f['url']))
 if topic=='maxwell_boltzmann':citations.append(('University of Maryland：New Foundations Laid by Maxwell and Boltzmann','https://math.umd.edu/~lvrmr/History/Foundations.html'))
 citations=list(dict.fromkeys(citations))
 cue=module['cue']+'\n史实边界（备课，不朗读）：'+module['caveat']
 cue+='\n史实资料（备课查阅，不朗读）：\n'+'\n'.join(t+'\n'+u for t,u in citations)
 for person in ppl:
  cue+='\n人物形象：'+person['displayName']+'；'+person['imageNature']+'；作者：'+person['creator']+'；年代：'+person['imageDate']+'；许可：'+person['license']+'\n'+person['imagePage']
 body='## '+title+'\n\n'+'\n\n'.join('- '+x for x in module['bullets'])+'\n\n'
 for person in ppl:body+='!['+person['displayName']+'（'+person['displayDates']+'），'+person['displayImageNature']+']('+person['portraitAsset']+')\n\n'
 scene_caption='光栅分光教学示意，并非太阳吸收光谱。' if topic=='fraunhofer' else ('磁场现象教学示意，非历史实物照片。' if topic=='field' else '装置与现象教学示意，非历史实物照片。')
 if scene_path:body+='!['+scene_alt+']('+scene_path+')\n\n*'+scene_caption+'*\n\n'
 if topic=='fraunhofer':cue+='\n图景辨析（备课与讲述）：中央配图为光栅分光教学示意，彩色亮线插图不是太阳吸收光谱；太阳光谱暗线是在连续光谱背景中的暗线。'
 body+=module['bridge']
 page.update(title=title,donorKind='history_portrait',historyId=topic,markdown=body,narration=speech.split('\n\n'),cue=cue,
   personIds=module['personIds'],bullets=module['bullets'],bridge=module['bridge'],scenePath=scene_path,sceneAlt=scene_alt,sceneCaption=scene_caption)
 lesson={**{k:old[k] for k in ['course','lessonNo','directory','title']},'oldSlideCount':len(script),'newSlideCount':len(pages),'pages':pages}
 _,prepared=prepare_notes(lesson,source,old);lesson['pages']=prepared
 assert sum(p['minutes'] for p in prepared)==90
 lessons.append(lesson);qa.append({'course':old['course'],'lessonNo':old['lessonNo'],'pages':len(pages),'minutes':90,'historyId':topic,'historyPage':next(p['page'] for p in prepared if p.get('donorKind')),'speechHan':len(re.findall(r'[\u3400-\u9fff]',speech))})
assert len(lessons)==34 and sum(l['newSlideCount']-l['oldSlideCount'] for l in lessons)==2
save(W/'persons.json',{'persons':list(persons.values())})
save(W/'authored_plan.json',{'schema':1,'lessons':lessons,'userVisibleSourcesOnSlides':False})
save(W/'content_plan_qa.json',{'passed':True,'lessonCount':34,'historyTopics':18,'personCount':len(persons),'totalSlides':2201,'classHours':144,'minutesPerLesson':90,'records':qa,'authoredPlanSha256':sha(W/'authored_plan.json')})
print(json.dumps({'passed':True,'lessons':len(lessons),'topics':18,'persons':len(persons),'newSlides':2},ensure_ascii=False))
