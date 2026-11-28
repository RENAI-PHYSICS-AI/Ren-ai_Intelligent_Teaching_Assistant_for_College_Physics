// UNUSED A20-only pure proposal helpers. No fs, CLI, writes, subprocesses,
// inference, current-state certification, sensory review, or publication.
// Callers must obtain and independently audit actual byte/native attestations.
// This is not a safe actual copier/writer and cannot make a formal file.
import path from 'node:path';
import {createHash} from 'node:crypto';
import {explicitReviewReferences} from './physics_layout_asr_inheritance.mjs';
import {validateAsrReviewShape} from './full_physics_publication_gate.mjs';

const need=(v,m)=>{if(!v)throw Error('A20 pure proposal refused: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clone=v=>structuredClone(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/u.test(v);
const text=v=>typeof v==='string'&&v.trim().length>0;
export const PI=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const M=path.resolve('tmp/physics_courseware_layout_revision_20261024');
export const PI_REAL=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const M_REAL=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_courseware_layout_revision_20261024');
export const IND='asr_independent/dawua/lesson20';
export const WORK='dawua/lesson20';
export const FORMAL=path.join(PI,WORK,'asr_review_full.json');
export const PINS=Object.freeze({
 plan:'990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b',
 script:'63c6b76f7ec5ceabda36e0b511172bacae7cd90cb7c0a763cb99d6f42f893802',
 voice:'251e867b8cff8e70fd57936f0180961caa4583049ea0b5622fb5608e336814dd',
 narration:'4c0cdcac559bc0f24322d70d7b4b054fac069c42c0e22c8f53aa49d2e40ca3d6',
 source:'91a26b812e0b273224b4c3c31fd3bb43a54c05a051a3051532b03911406fada4',
 base:'888f6a08d33d07f44d49502e14d80b44a7441b2398d7faad2304972a97242e3b',
 candidates:'14bcac15a4c90f05d2e255ca160392f8cf0882af2bfa636c47bb8e0d50152ef5',
 candidateBase:'8292d031f1735492a09cca311b5575fac002fb8809258acc9dd2f2cba934d356',
 human:'82e22f4b5fb8fa68f877b95f571a94ed0e949b6fd963d3d0aa20ef1f21884b0d',
 rootReading:'6ea77f5fd2a8137a4be5931e17a1b15c435ae723edb6666013d265a459540bcb',
 profile:'4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1',
 reference:'ed5fa401ef55dece1840b6b99a401fb04c25edf323138b966e012da8f0836e7e'
});
export const IDS=Object.freeze('p01-01 p01-02 p02-01 p02-02 p02-03 p03-01 p03-02 p03-03 p04-01 p04-02 p04-03 p05-01 p05-02 p05-03 p06-01 p06-02 p06-03 p07-01 p07-02 p07-03 p08-01 p08-02 p08-03 p09-01 p09-02 p09-03 p10-01 p10-02 p10-03 p11-01 p11-02 p12-01 p12-02 p12-03 p13-01 p13-02 p13-03 p14-01 p14-02 p14-03 p15-01 p15-02 p15-03 p16-01 p16-02 p17-01 p17-02 p17-03 p18-01 p18-02 p18-03 p18-04 p19-01 p19-02 p19-03 p20-01 p20-02 p20-03 p21-01 p21-02 p21-03 p22-01 p22-02 p23-01 p23-02 p23-03 p24-01 p24-02 p24-03 p25-01 p25-02 p26-01 p26-02 p26-03 p27-01 p27-02 p27-03 p28-01 p28-02 p29-01 p29-02 p29-03 p30-01 p30-02 p31-01 p31-02 p31-03'.split(' '));
export const SMALL_IDS=Object.freeze('p03-01 p04-02 p05-02 p06-02 p07-02 p09-01 p12-02 p13-01 p14-01 p17-01 p18-01 p18-02 p18-03 p19-01 p20-01 p21-01 p22-01 p22-02 p23-03 p31-01'.split(' '));
export const HUMAN_IDS=Object.freeze(['p18-02','p18-03','p20-01','p21-01','p12-02','p19-01']);
export const QUESTION_ID='["request_user_input_async","call_9dc0367f09324aa694ccbbacf6a50f29",0]';
// Original raw bytes are never edited. Destination names are new aliases.
// Source paths remain preserved inside the original JSON, not silently rebound.
export const COPY_ROWS=Object.freeze([
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/independent_review-20261025T223101-02f0bd1148.json",
    "independent_review-20261025T223101-02f0bd1148.json",
    "9edaaf797ad9949bc4b25458b9ef97fcfba8946b401636cfbf933c35af7fb801",
    154527
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p03-01.json",
    "p03-01.json",
    "f70c7af5b8c4b14f4304e31a41f6d106e05bb0bf95c17be27a9dce565242d829",
    15816
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p03-01.started.json",
    "p03-01.started.json",
    "2d8c91a0c91ebd84aab866968f4e669215e75994f1caf1e3fbe1436eb005549b",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p04-02.json",
    "p04-02.json",
    "1b94d40b356a405aa96447000fd35a4f4b66b55da93942532bdce483ca58d04d",
    17733
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p04-02.started.json",
    "p04-02.started.json",
    "490a7f290c09d45c1da6171e965742af9de35ddb65686bdf5f279d6ef38401fd",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p05-02.json",
    "p05-02.json",
    "878dd2285eee1c13981227759783683658e6b1b84554d66b4cee3af0f11cb399",
    14960
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p05-02.started.json",
    "p05-02.started.json",
    "7d582e8ee712f48336601e5e20e36c5dc5c4bc9dbf7e593505fe16b34ea0f389",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p06-02.json",
    "p06-02.json",
    "f6a07fb736906e2a41cf78e073a1251f38565c82b24365ae7ebbdce96b3a1f79",
    17300
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p06-02.started.json",
    "p06-02.started.json",
    "9b9a9116b59532d3c325383c7da8800356a6653aaeaaa3ce0fc55e841a95911a",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p07-02.json",
    "p07-02.json",
    "201af442effe8730f3c3b3799984e4c9f1af47dd69f13087f335b7db8281e6a7",
    16341
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p07-02.started.json",
    "p07-02.started.json",
    "7e878c913d952e9e24bd6a44b0472cfdffe1a97802b61dda751a2757bd424c05",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p09-01.json",
    "p09-01.json",
    "6f5ad863f9b9ee6fdc467b0a7f559d3b538f1fcc96c9234d4a7e76c8e6f86825",
    16556
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p09-01.started.json",
    "p09-01.started.json",
    "0bb624df50e7acbe4defbf0b134dea3a6921563d69e05731fd2b3213500897c1",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p12-02.json",
    "p12-02.json",
    "6bfcc270dffdfea65f8550e948e545ea08958428374ca41cf7ffe21fa1d6acdd",
    16228
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p12-02.started.json",
    "p12-02.started.json",
    "cec1e48ce1605e23d22dc974283c1882af4e06c4372344171e481c1b9cdfa355",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p13-01.json",
    "p13-01.json",
    "ac277747ac2ceb0bd677d8b91537d050608ac59885dc0496fc45cf9486eae1e7",
    16673
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p13-01.started.json",
    "p13-01.started.json",
    "78097099111255ee22075ceaf593261dd84d90888228ed827c6879309cfcc65e",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p14-01.json",
    "p14-01.json",
    "864b70da40bc2267a5d4ec8f3e0e333a9289499ce588500ad77f7bcef7da7b51",
    17267
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p14-01.started.json",
    "p14-01.started.json",
    "3f987491e3b467cb561e3e7dd15c9d828516da66981d68a63da0074a0f53afed",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p17-01.json",
    "p17-01.json",
    "d3e5f56513fbcdc4e7e958017cdf4a7bb92f0a7e2376f02ee53b8fad54f16025",
    15501
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p17-01.started.json",
    "p17-01.started.json",
    "150a605257f1f200fc378fedebf0cb227df72f27f67436683a23f2926805e40b",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p18-01.json",
    "p18-01.json",
    "9ecc02588a04d83c7b6ab81a1aae512093f23fc46b986273a6a7e4d5ff27fb73",
    15525
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p18-01.started.json",
    "p18-01.started.json",
    "dfee8a6ad773c06fc1c82514cd6dc4020d92e10256b9c65773ce0c3ae2bb37d2",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p18-02.json",
    "p18-02.json",
    "eeb38581b0d8ff87ecc63d1c6ced74853bf4dae399e8f04def77e1bdfe9b4212",
    15544
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p18-02.started.json",
    "p18-02.started.json",
    "05579602af27444a06df9581da3f2b83cbe893124766ea96672321f4d8e45578",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p18-03.json",
    "p18-03.json",
    "f749c3aaf993319fdb0f8634fe32c7c967ed23289002b41836c4ee2e8281aa97",
    15492
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p18-03.started.json",
    "p18-03.started.json",
    "8c1200fa4dac4d698dd1bfa09300ee5430b43d5554f3cc1e577a5fa1a4321ac1",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p19-01.json",
    "p19-01.json",
    "f1b4631ab40bdbed63e0a7cdd0a18cb6b1be0018fea340a5b7242f5be1145195",
    16407
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p19-01.started.json",
    "p19-01.started.json",
    "efe23da82b0eccb55a9e61a382dfbabfed3b6fe439d9c5a58e95c51204397a0b",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p20-01.json",
    "p20-01.json",
    "40adfbd7063ba7d4f36f44bfa1c4584764f0343774e7db35663fdfd07b1cc059",
    15473
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p20-01.started.json",
    "p20-01.started.json",
    "9722804305d0fca466b06ddeceb113488891c34b2c932cc00196ff81e844a370",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p21-01.json",
    "p21-01.json",
    "505e6ba0306da182f0936c6bddc259bcd4f03d3e0759d5ca9a2d30c8303546c6",
    15855
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p21-01.started.json",
    "p21-01.started.json",
    "0ad1fe38a790e8b60acf8e91adf05fdaf98b800acc6c1e0340831a8b483e68e0",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p22-01.json",
    "p22-01.json",
    "4d2ebc3de6504fdeff21e4a0478fd5ec28e2e6bae11ad0582a11ddd0d9521031",
    16496
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p22-01.started.json",
    "p22-01.started.json",
    "1face0450856da707315fb19705ab7aa7b9b2f6c8a608ff2d0c168708d258a45",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p22-02.json",
    "p22-02.json",
    "aabb558a1e52c6ac9ddcaae0b342a5b57c3185897456e36922a67a80f95d7e79",
    16053
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p22-02.started.json",
    "p22-02.started.json",
    "ca765736a53bc062368201f9327e41f9cf5b8cf5aaa86614e36a0b89e13b3ca2",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p23-03.json",
    "p23-03.json",
    "898e335c677abb5eccd2567b5fd18e53fd15a37fb1aa6e95482112acb955cdb2",
    15584
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p23-03.started.json",
    "p23-03.started.json",
    "6245ca080002488adceb76966ace4d5883b20c9dbd5288ff61653a09b094a0ee",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p31-01.json",
    "p31-01.json",
    "9a9ba93bf7900d83dc16701dcaf4022fcd5e21ba68cf0cc8cbbd76ddbd3d502e",
    14784
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/p31-01.started.json",
    "p31-01.started.json",
    "42107e1b567f3a1cf41c8b349facfee4758cffcbbdb1fb8cb41d2a8f711855f7",
    592
  ],
  [
    "audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001/source_and_asr_coverage_audit.json",
    "source_and_asr_coverage_audit.json",
    "5eadbd560585f5ad3bc558b0a031b6ca03d82dd5bb695bc5b56fabbe7aa2dbd1",
    130102
  ],
  [
    "audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001/01_p18-02_fraction.wav",
    "provenance/clips/01_p18-02_fraction.wav",
    "3668cc0cc63d07d9ad6741e1d1483543d40a6a36d4196741e627b7ae6d00cec1",
    331244
  ],
  [
    "audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001/02_p18-03_fraction_and_unit.wav",
    "provenance/clips/02_p18-03_fraction_and_unit.wav",
    "3754a29026050c66fb16bebeb28fc1bd92df1e6c514b7a2c24eb1c65f5a580ac",
    585644
  ],
  [
    "audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001/03_p20-01_two_ratios.wav",
    "provenance/clips/03_p20-01_two_ratios.wav",
    "5f37b058c60843a16e0e25118de92edb5f2dc19cee3fe7cff71e305d5aa45e51",
    265004
  ],
  [
    "audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001/04_p21-01_per_metre.wav",
    "provenance/clips/04_p21-01_per_metre.wav",
    "0023e3bdd6857d436d1ae1fea1a172e2dcc539c4106b7e837996534b6ab186a2",
    112364
  ],
  [
    "audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001/05_p12-02_energy_density_unit.wav",
    "provenance/clips/05_p12-02_energy_density_unit.wav",
    "6a45c7a6fde5bd3306a113e7f77d4d8cf4e64bef7370b4a917975389c0399b6f",
    110444
  ],
  [
    "audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001/06_p19-01_negative_sign.wav",
    "provenance/clips/06_p19-01_negative_sign.wav",
    "345817250c49557ded03155d2f7526fe72281b7eb9badce8fb9aae2fbe3c6c49",
    164204
  ],
  [
    "audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001/SIX_PCM_CLIPS_MANIFEST_NOT_LISTENED.json",
    "provenance/SIX_PCM_CLIPS_MANIFEST_NOT_LISTENED.json",
    "0339c1081a10c05c6ed512b128964073eb57d61715d999513b1657c62433532a",
    27096
  ],
  [
    "audits/A20_SIX_REVIEW_PRESENTATION_ROOT_20261026_001/QUESTION_ISSUED_AWAITING_REAL_REPLY.json",
    "provenance/QUESTION_ISSUED_AWAITING_REAL_REPLY.json",
    "d787984e488af751ab32546fd5b7648303d7d7f39020eff634a4560742097311",
    2701
  ],
  [
    "audits/A20_SIX_REVIEW_PRESENTATION_ROOT_20261026_001/SIX_PUBLIC_CLIP_DELIVERY_NOT_CONFIRMATION.json",
    "provenance/SIX_PUBLIC_CLIP_DELIVERY_NOT_CONFIRMATION.json",
    "d1cda0a50564c192d50ade3dc08ba112fc3ce294c6564fd449a6c260746dc238",
    15248
  ],
  [
    "audits/A20_ROOT_ACTUAL_87_BASE_20_SMALL_TEXT_RECHECK_AFTER_SIX_CONFIRMATIONS_20261026_001.json",
    "provenance/A20_ROOT_ACTUAL_87_BASE_20_SMALL_TEXT_RECHECK_AFTER_SIX_CONFIRMATIONS_20261026_001.json",
    "6ea77f5fd2a8137a4be5931e17a1b15c435ae723edb6666013d265a459540bcb",
    7583
  ]
].map(r=>Object.freeze(r)));
export const META_ROWS=Object.freeze([
  [
    "dawua/lesson20/script.json",
    "63c6b76f7ec5ceabda36e0b511172bacae7cd90cb7c0a763cb99d6f42f893802",
    65482
  ],
  [
    "dawua/lesson20/voice_state.json",
    "251e867b8cff8e70fd57936f0180961caa4583049ea0b5622fb5608e336814dd",
    119158
  ],
  [
    "dawua/lesson20/narration_review.json",
    "4c0cdcac559bc0f24322d70d7b4b054fac069c42c0e22c8f53aa49d2e40ca3d6",
    38386
  ],
  [
    "reviewed_narration/dawua/lesson20.json",
    "91a26b812e0b273224b4c3c31fd3bb43a54c05a051a3051532b03911406fada4",
    53654
  ]
].map(r=>Object.freeze(r)));
const readingTarget=COPY_ROWS.find(r=>r[2]===PINS.rootReading)[1];
const ref=(relative,sha256)=>({path:path.join(PI,relative),sha256});
export function a20ProposedCopies(){
 return COPY_ROWS.map(([sourceRelative,targetRelative,sha256,bytes])=>({
  sourcePath:path.join(M,sourceRelative),targetPath:path.join(PI,IND,targetRelative),sha256,bytes
 }));
}
// This merely validates supplied bytes/attestations; it does not obtain them.
export function validateA20CopyAttestation(rows){
 const expected=a20ProposedCopies();
 need(Array.isArray(rows)&&rows.length===52,'exact 52 independently copied files required');
 for(let i=0;i<rows.length;i++){
  const a=rows[i],e=expected[i];
  for(const k of ['sourcePath','targetPath','sha256','bytes'])need(a?.[k]===e[k],'copy identity/order/raw differs: '+i+'/'+k);
  need(a.sourceRealPath===path.join(M_REAL,COPY_ROWS[i][0])&&a.targetRealPath===path.join(PI_REAL,IND,COPY_ROWS[i][1]),'copy logical/physical alias escaped');
  need(text(a.sourceIdentity)&&text(a.targetIdentity)&&a.sourceIdentity!==a.targetIdentity,'copy inode identity is shared/unknown');
  need(a.sourceNlink===1&&a.targetNlink===1&&a.rawBytesEqual===true,'copy lacks independent raw-byte comparison');
 }
 return true;
}
export function assertA20RawHasNoSelectedExternalReferences(jsonObjects){
 need(Array.isArray(jsonObjects)&&jsonObjects.length===46,'46 original JSON objects must be closure checked');
 for(const object of jsonObjects)need(explicitReviewReferences(object).length===0,'original raw now has selected references; stop for another design, do not rebind or skip');
 return true;
}
export function a20CoverageReferences(){
 return [
  ref(WORK+'/local_asr/local_asr_report.json',PINS.base),
  ref(WORK+'/local_asr/review_candidates.json',PINS.candidates),
  ...META_ROWS.map(([r,h])=>ref(r,h)),
  ref('manual_listening_requests/USER_CONFIRMATION_A20_20261026_001.json',PINS.human),
  ...COPY_ROWS.map(([,r,h])=>ref(IND+'/'+r,h))
 ];
}
// Exact source schema/data must be independently byte-hashed before this pure call.
export function buildA20StrictReviewProposal({spec,rootReading,human,copyAttestation,rawDigests}){
 validateA20CopyAttestation(copyAttestation);
 for(const k of ['plan','script','voice','narration','source','base','candidates','human','rootReading'])need(rawDigests?.[k]===PINS[k],'current raw pin differs: '+k);
 need(spec?.courseId==='dawua'&&spec.course==='大学物理A'&&spec.lessonNo===20&&spec.fullLesson===true&&same(spec.scopePages,Array.from({length:31},(_,i)=>i+1))&&same(spec.segments?.map(s=>s.id),IDS),'exact A20 frozen spec/pages/87 IDs required');
 need(rootReading?.kind==='root_actual_full_a20_text_recheck_and_six_human_focus_joins_not_formal_asr_file'&&rootReading.reviewer==='/root'&&rootReading.rawScriptSha256===PINS.script&&rootReading.voiceStateSha256===PINS.voice,'exact original Root reading identity required');
 const actual=rootReading.actualReading;
 need(actual?.all87ExpectedAndBaseCompleteTextsActuallyReadByRootThisTurn===true&&actual.all20SelectedSmallCompleteTextsChunksAndTailProjectionsActuallyReadByRootThisTurn===true&&same(actual.orderedIds,IDS)&&same(actual.selectedSmallIds,SMALL_IDS)&&actual.rootPerceptualListeningPerformed===false,'actual full text review not bound; cannot manufacture reading/listening');
 need(rootReading.confirmedTtsDefect===false&&rootReading.pronunciationVerified===false&&rootReading.captionSemanticAlignmentVerified===false&&rootReading.formalAsrReviewCreated===false,'original reading limits differ');
 const d=rootReading.candidateDecision;
 need(d?.segmentId==='p05-02'&&d.baseResultSha256===PINS.candidateBase&&d.smallResultSha256===COPY_ROWS.find(r=>r[1]==='p05-02.json')[2]&&d.baseCandidateCount===1&&d.decision==='no_confirmed_tts_defect_in_reviewed_text_evidence'&&text(d.finding),'the one actually read candidate decision differs');
 need(human?.kind==='user_supplied_six_exact_a20_listening_confirmations_not_full_asr_pass'&&human.courseId==='dawua'&&human.lessonNo===20&&human.rawScriptSha256===PINS.script&&human.voiceStateSha256===PINS.voice&&human.questionItemId===QUESTION_ID&&human.verbatimUserAnswer==='六段均正确'&&same(human.confirmedItems?.map(x=>x.segmentId),HUMAN_IDS),'exact six original focused answers required');
 need(human.wholeLessonListeningClaimed===false&&human.allSegmentPronunciationVerified===false&&human.assistantNewListeningClaimed===false,'human answer cannot become whole listening');
 for(const x of human.confirmedItems)need(text(x.questionFocus)&&hash(x.sourceAudioSha256)&&hash(x.clipSha256)&&hash(x.pcmSha256)&&Array.isArray(x.fixedRangeFrames)&&x.fixedRangeFrames.length===2,'missing original exact focus/PCM witness');
 const reviewedAt=rootReading.reviewedAt;
 need(text(reviewedAt)&&Number.isFinite(Date.parse(reviewedAt)),'actual original reader timestamp missing');
 const review={
  schemaVersion:1,kind:'full_a20_asr_text_review_with_six_exact_human_focus_confirmations',
  productionId:'physics-full-2ab-20261024',productionPlanSha256:PINS.plan,
  courseId:'dawua',course:'大学物理A',lessonNo:20,scopePages:clone(spec.scopePages),
  passed:true,reviewer:rootReading.reviewer,reviewedAt,allSegmentsCoverageReviewed:true,
  specSha256:PINS.script,voiceStateSha256:PINS.voice,narrationReviewSha256:PINS.narration,
  sourceReviewSha256:PINS.source,approvedProfileSha256:PINS.profile,referenceSha256:PINS.reference,
  asrReportSha256:PINS.base,asrCandidatesSha256:PINS.candidates,segmentIds:clone(IDS),
  candidateSegmentIds:['p05-02'],coverageEvidence:a20CoverageReferences(),
  decisions:[{segmentId:'p05-02',decision:'no_confirmed_tts_defect',basis:d.finding,
   evidence:[ref(WORK+'/local_asr/p05-02.json',PINS.candidateBase),ref(IND+'/p05-02.json',d.smallResultSha256),ref(IND+'/'+readingTarget,PINS.rootReading)]}],
  supplementalObservations:clone(rootReading.criticalSameSegmentObservations||[]),
  narrowUserListeningConfirmation:{
   confirmationRecord:ref('manual_listening_requests/USER_CONFIRMATION_A20_20261026_001.json',PINS.human),
   questionItemId:QUESTION_ID,verbatimUserAnswer:human.verbatimUserAnswer,
   fixedFocusedItems:clone(human.confirmedItems),wholeLessonListeningClaimed:false,
   anyOtherWavOrNeighbouringPhraseConfirmed:false
  },
  originalActualReadingRecord:ref(IND+'/'+readingTarget,PINS.rootReading),
  errors:[],unresolvedErrors:[],confirmedTtsDefect:false,
  pronunciationVerified:false,captionSemanticAlignmentVerified:false,
  note:'本记录仅集成原Root真实87段expected/base与20段small全文、单候选文字复核，以及用户六个原WAV窗口的精准回答；ASR/字节覆盖不是听审，未逐句听审。读审reader/time保持原记录，不虚构新阅读、全音节发音或逐词字幕对齐；同音识别不是自动TTS缺陷，不靠物理计算猜声音。p20-01末负四点八焦仅由该段small文字支持，不借p18-03人答。原M诊断/问题/交付raw独立复制入Pi但保留原路径和false历史字段；非selected provenance不是放宽通用闭包。源提交、原声独立导入、证书、实际新视频及全部视觉/发布门仍未获批准。'
 };
 const context={planSha256:PINS.plan},lesson={courseId:'dawua',course:'大学物理A',lessonNo:20,scopePages:spec.scopePages};
 validateAsrReviewShape(review,{context,lesson,spec,asr:{specSha256:PINS.script,reportSha256:PINS.base,candidatesSha256:PINS.candidates,candidateSegmentIds:['p05-02']}});
 return review; // IN-RAM proposal only. No caller may treat this return as saved/verified.
}

// Production callers must use this byte-checking wrapper, not pass an unbound
// parsed object to the RAM semantic kernel above. No files are read here.
export function buildA20StrictReviewProposalFromBytes({specBytes,rootReadingBytes,humanBytes,copyAttestation,rawDigests}){
 const parsed={};
 for(const [key,bytes,pin] of [['spec',specBytes,'script'],['rootReading',rootReadingBytes,'rootReading'],['human',humanBytes,'human']]){
  need(Buffer.isBuffer(bytes),'actual original raw Buffer required: '+key);
  need(createHash('sha256').update(bytes).digest('hex')===PINS[pin],'supplied original raw bytes changed: '+key);
  parsed[key]=JSON.parse(bytes);
 }
 return buildA20StrictReviewProposal({...parsed,copyAttestation,rawDigests});
}

const relative=p=>typeof p==='string'&&!p.includes('\\')&&!p.startsWith('/')&&!p.endsWith('/')&&!p.split('/').some(n=>!n||n==='.'||n==='..');
const childrenOf=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'';
const sensitive=p=>p.split('/').some(n=>/asr|started|recognition/iu.test(n));
function namespaceExpected(kind){
 if(kind==='work')return {closed:false,files:['after_a06_cap_asr.log',...IDS.map(id=>'local_asr/'+id+'.json'),'local_asr/local_asr_report.json','local_asr/review_candidates.json'],dirs:['local_asr']};
 if(kind==='small')return {closed:true,files:COPY_ROWS.slice(0,42).map(r=>r[1]),dirs:[]};
 if(kind==='staged')return {closed:true,files:COPY_ROWS.map(r=>r[1]),dirs:['provenance','provenance/clips']};
 if(kind==='sourceClips')return {closed:true,files:[...COPY_ROWS.filter(r=>r[0].includes('A20_SIX_ACTUAL_REVIEW_CLIPS')).map(r=>r[0].split('/').at(-1)),'make_fixed_six_pcm_clips.py'],dirs:[]};
 if(kind==='sourcePresentation')return {closed:true,files:['copy_fixed_six_for_user.py','QUESTION_ISSUED_AWAITING_REAL_REPLY.json','SIX_PUBLIC_CLIP_DELIVERY_NOT_CONFIRMATION.json'],dirs:[]};
 throw Error('unknown A20 namespace kind');
}
// Snapshot contract: a REAL recursive lstat walk must include root "" and every
// child, parent before child, with bigint dev/ino rendered as decimal strings.
// This pure guard cannot prove a caller walked a real filesystem.
export function validateA20RecursiveInventory(entries,kind){
 const expected=namespaceExpected(kind),files=new Set(expected.files),dirs=new Set(['',...expected.dirs]);
 need(Array.isArray(entries)&&entries.length>=1&&entries.length<=4096,'bounded complete recursive namespace required');
 const seen=new Map();
 for(const row of entries){
  const p=row?.relativePath;
  need(p===''||relative(p),'unsafe relative namespace path');
  need(!seen.has(p),'duplicate namespace entry');
  need(row.type==='directory'||row.type==='file','symlink/reparse/unknown type');
  for(const k of ['dev','ino'])need(typeof row[k]==='string'&&/^[0-9]+$/u.test(row[k]),'exact bigint identity required');
  need(row.nlink==='1','non-independent namespace object');
  need(row.type==='directory'?row.bytes===null:Number.isSafeInteger(row.bytes)&&row.bytes>=0,'namespace byte length differs');
  if(p==='')need(seen.size===0&&row.type==='directory','root must be physical directory first');
  else need(seen.get(childrenOf(p))?.type==='directory','incomplete recursive walk/unknown parent');
  if(expected.closed||sensitive(p)){
   need(row.type==='directory'?dirs.has(p):files.has(p),'unknown nested ASR/started/recognition or closed-namespace object: '+p);
  }
  seen.set(p,row);
 }
 need(seen.get('')?.type==='directory','root missing');
 for(const n of expected.files)need(seen.get(n)?.type==='file','required namespace file missing: '+n);
 for(const n of expected.dirs)need(seen.get(n)?.type==='directory','required namespace directory missing: '+n);
 return true;
}
const KINDS=['work','small','staged','sourceClips','sourcePresentation'];
export function a20NamespaceLocation(kind){
 const names={
  work:[PI,PI_REAL,WORK],small:[M,M_REAL,'audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001'],
  staged:[PI,PI_REAL,IND],sourceClips:[M,M_REAL,'audits/A20_SIX_ACTUAL_REVIEW_CLIPS_PIPELINE_20261026_001'],
  sourcePresentation:[M,M_REAL,'audits/A20_SIX_REVIEW_PRESENTATION_ROOT_20261026_001']
 };
 need(Object.hasOwn(names,kind),'unknown A20 namespace selector');
 const [logical,physical,relative]=names[kind];
 return {logical:path.join(logical,relative),physical:path.join(physical,relative)};
}
function statIdentity(st){
 need(st&&!st.isSymbolicLink()&&(st.isDirectory()||st.isFile()),'reparse/symlink/unknown native object');
 need(typeof st.dev==='bigint'&&typeof st.ino==='bigint'&&st.nlink===1n,'exact bigint independent native stat required');
 const type=st.isDirectory()?'directory':'file';
 need(type==='directory'||typeof st.size==='bigint'&&st.size>=0n&&st.size<=BigInt(Number.MAX_SAFE_INTEGER),'unsafe native byte length');
 return {type,dev:st.dev.toString(),ino:st.ino.toString(),nlink:'1',bytes:type==='directory'?null:Number(st.size)};
}
// Read-only recursive collector, dependency-injected only for RAM tests or a
// separately reviewed Root caller. Fixed logical and physical roots; no path
// selector, file hashing, root loader, factory, writer or automatic invocation.
export async function captureA20RecursiveInventory(kind,{io}){
 const root=a20NamespaceLocation(kind),entries=[];
 need(io&&typeof io.lstat==='function'&&typeof io.realpath==='function'&&typeof io.readdir==='function','read-only namespace IO required');
 const visit=async relativePath=>{
  need(entries.length<4096,'recursive inventory exceeds fixed bound');
  const file=path.join(root.logical,relativePath),expectedReal=path.join(root.physical,relativePath);
  const before=statIdentity(await io.lstat(file,{bigint:true}));
  need(await io.realpath(file)===expectedReal,'recursive namespace alias escaped fixed physical root');
  entries.push({relativePath,...before});
  if(before.type==='directory'){
   const names=(await io.readdir(file)).slice().sort();
   need(names.length<4096&&names.every(n=>typeof n==='string'&&n!=='.'&&n!=='..'&&!/[\\/]/u.test(n))&&new Set(names).size===names.length,'invalid recursive child name');
   for(const name of names)await visit(relativePath?relativePath+'/'+name:name);
   need(same((await io.readdir(file)).slice().sort(),names),'child names changed during recursive capture');
  }
  need(await io.realpath(file)===expectedReal&&same(statIdentity(await io.lstat(file,{bigint:true})),before),'namespace native identity changed during capture');
 };
 await visit('');validateA20RecursiveInventory(entries,kind);return entries;
}
function checkInventorySet(value){
 need(value&&same(Object.keys(value),KINDS),'all fixed recursive namespace sets required in exact order');
 for(const kind of KINDS)validateA20RecursiveInventory(value[kind],kind);
}
// Only an injected RAM-friendly closing kernel. Both callbacks must be Root's
// independently reviewed read-only actual lstat/hash implementations; none is
// provided here. Ordinary large assets get names/native checking, not full hashes.
// Includes a final directory recapture AFTER the final fixed-file reread.
export async function finishA20FiniteClosure({baselineNamespaces,baselineFiles,captureNamespaces,recheckFixedFiles}){
 checkInventorySet(baselineNamespaces);need(Array.isArray(baselineFiles)&&baselineFiles.length>0,'actual fixed byte/native baseline missing');
 const checkDirs=async()=>{const n=await captureNamespaces();checkInventorySet(n);need(same(n,baselineNamespaces),'recursive names/native identities changed');};
 const checkFiles=async()=>{need(same(await recheckFixedFiles(),baselineFiles),'fixed bytes/native identity changed');};
 for(let round=0;round<2;round++){await checkDirs();await checkFiles();await checkDirs();}
 await checkFiles();await checkDirs();
 return {finiteChecksPassed:true,crossFileAtomicityClaimed:false,actualCopyOrFormalWritePerformed:false};
}

