"""Publish only reviewed layout repairs and self-contained lesson PDFs.

Prepare is private. Publish requires --execute and rechecks every source hash,
all 72 PPT finalizer receipts, all 72 PDF proofs and the exact public baseline.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
from pathlib import Path

WORK = Path.cwd() / 'tmp/physics_overlap_pdf_20261018'
PUBLICATION = WORK / 'publication-r4'


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def save(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def assert_bound(base, child):
    base, child = Path(base).resolve(), Path(child).resolve()
    if not child.is_relative_to(base) or child == base:
        raise ValueError('Target escapes intended root: ' + str(child))


def evidence():
    baseline = load(WORK / 'baseline.json')
    repairs = load(WORK / 'pptx_metadata_repairs.json')['lessons']
    rows = []
    for course in ('大学物理1', '大学物理2', '大学物理A', '大学物理B'):
        batch = load(WORK / f'pptx_validation_r2_{course}.json')
        if batch.get('passed') is not True or batch.get('errors'):
            raise ValueError('PPT validation is incomplete: ' + course)
        rows.extend(batch['lessons'])
    if len(rows) != 72 or sum(x['slideCount'] for x in rows) != 2194:
        raise ValueError('Wrong PPT lesson/slide coverage')
    ppt = {x['directory']: x for x in rows}
    # Two late visual-review findings concern stale formula images only. Their
    # regenerated SVG/PNG versions go through the same complete finalizer.
    for key in ('大学物理1_11', '大学物理A_13'):
        revision = load(WORK / f'pptx_validation_r4_{key}.json')
        if revision.get('passed') is not True or revision.get('errors') or len(revision['lessons']) != 1:
            raise ValueError('Final formula repair validation is incomplete: ' + key)
        row = revision['lessons'][0]
        previous = ppt[row['directory']]
        media_page = next(x['mediaPage'] for x in baseline['lessons'] if x['directory'] == row['directory'])
        if row['rendered'][media_page-1]['sha256'] != previous['rendered'][media_page-1]['sha256']:
            raise ValueError('Late formula repair changed the media donor')
        ppt[row['directory']] = row
    pdf_batch = load(WORK / 'pdf_validation.json')
    if pdf_batch.get('status') != 'passed' or pdf_batch.get('completed') != 72 or pdf_batch.get('errors'):
        raise ValueError('PDF batch has not passed all 72 lessons')
    pdf = {x['directory']: x for x in pdf_batch['lessons']}
    if len(pdf) != 72:
        raise ValueError('Missing or duplicate PDF lesson')
    for lesson in baseline['lessons']:
        key = lesson['directory']
        p, d = ppt[key], pdf[key]
        if sha(p['path']) != p['sha256']:
            raise ValueError('Validated PPT changed')
        finalizer = load(p['finalizerReceipt'])
        if finalizer['finalSha256'] != p['sha256'] or finalizer['firstPartyImport'].get('passed') is not True:
            raise ValueError('Finalizer receipt is stale')
        if len(p['rendered']) != lesson['slideCount']:
            raise ValueError('Not every slide has a render')
        for image in p['rendered']:
            if sha(image['path']) != image['sha256'] or image['pptxSha256'] != p['sha256']:
                raise ValueError('Slide render is stale')
        if sha(d['path']) != d['sha256'] or d['status'] != 'passed':
            raise ValueError('PDF proof is stale')
        canonical_pdf = WORK / 'validated-r2' / key / 'lesson.pdf'
        if sha(canonical_pdf) != d['sha256']:
            raise ValueError('Validated PDF copy differs')
        embed = d['embedding']
        if (embed['richMediaAnnotationCount'] != 1 or embed['videoUriLinkCount'] != 0
                or not embed['embeddedMp4ByteIdentical'] or embed['flashSwfDependencies'] != 0):
            raise ValueError('PDF is not self-contained RichMedia video')
        original_video = WORK / 'baseline' / key / 'assets/media-observation.mp4'
        if embed['embeddedMp4Sha256'] != sha(original_video):
            raise ValueError('PDF video differs from verified original model')
        if d['nonMediaPagesContentTextGeometryUnchanged'] != lesson['slideCount'] - 1:
            raise ValueError('Original PDF pages were not all preserved')
    return baseline, repairs, ppt, pdf


def prepare():
    baseline, repairs, ppt, pdf = evidence()
    public = Path(baseline['publicRoot'])
    stage = PUBLICATION
    if (stage / 'plan.json').exists():
        raise ValueError('Publication already prepared; do not refresh a sealed plan')
    stage.mkdir(parents=True, exist_ok=True)
    manifest = load(WORK / 'baseline/完整课件清单.json')
    all_rows = {x['directory']: x for x in manifest['lessons']}
    baseline_files = {x['relative']: x for l in baseline['lessons'] for x in l['files']}
    original_metadata = {x['relative']: x for x in baseline['metadata']}
    files = []

    def item(relative, source, old_hash):
        target = public / relative
        assert_bound(public, target)
        source = Path(source).resolve()
        files.append({'relative': relative, 'source': str(source), 'target': str(target.resolve()),
                      'beforeSha256': old_hash, 'afterSha256': sha(source), 'bytes': source.stat().st_size})

    for lesson in baseline['lessons']:
        key = lesson['directory']
        for name, source in [('lesson.pptx', ppt[key]['path']), ('lesson.pdf', pdf[key]['path']),
                             ('lesson.md', WORK / 'candidates-r2' / key / 'lesson.md')]:
            relative = key + '/' + name
            item(relative, source, baseline_files[relative]['sha256'])
            all_rows[key]['sha256'][name] = sha(source)
        row = all_rows[key]
        row.update(allOriginalAssetsByteIdentical=False,
                   allOriginalLooseAssetsByteIdentical=True,
                   allOriginalVisualGeometryPreserved=True,
                   allOriginalPhysicsBodiesPreserved=True,
                   allNotesExactlySynchronized=True,
                   embeddedVideoInternal=True, pdfEmbeddedVideoInternal=True,
                   pdfEmbeddedVideoSha256=pdf[key]['embedding']['embeddedMp4Sha256'],
                   pdfNativeReaderPlaybackTested=False,
                   pptxFinalizerReceipt=ppt[key]['finalizerReceipt'],
                   pdfEmbeddingProof=str((WORK / 'pdf_embed/r3' / key / 'proof.json').resolve()))
        if (lesson['course'], lesson['lessonNo']) in {('大学物理1', 11), ('大学物理A', 13)}:
            row.update(pptxFormulaImageRegenerated=True,
                       allOriginalVisualGeometryPreserved=False,
                       originalPhysicsDiagramGeometryPreserved=True,
                       formulaRepair='两点电荷例题的场强相加公式按原正确Markdown/PDF重新编译并留出边距。')
    manifest.update(powerPointActualPlaybackTested=False,
                    powerPointTestingLimitation='已在WPS桌面抽查大学物理2第01课第13页，修正后叠字消失；未在Microsoft PowerPoint实测。用户按Esc后停止桌面操作。',
                    pdfEmbeddedVideoLessons=72, pdfNativeReaderPlaybackTested=False,
                    svgMetadataCompatibilityRevision={'lessons': 72,
                        'changedSvgParts': sum(x['changedSvgCount'] for x in repairs),
                        'sourceLabelsMadeInert': sum(x['sourceLabelsMadeInert'] for x in repairs),
                        'visiblePathsAndNativeGeometryUnchanged': True,
                        'allPptxSlidesRendered': 2194},
                    formulaImageCompatibilityRevision={'lessons': ['大学物理1:11', '大学物理A:13'],
                        'sourceMarkdownAndPdfAlreadyCorrect': True,
                        'method': '仅重编译PPT公式图像，与正确Markdown/PDF对齐，并留出边距。'},
                    pdfRichMediaRevision={'lessons': 72, 'flashSwfDependencies': 0,
                        'externalVideoLinks': 0, 'sameMp4AlsoAvailableInAttachments': True,
                        'mediaPageCount': 72, 'allOtherPdfPagesPreserved': 2122,
                        'nativeReaderPlaybackVerified': False,
                        'compatibility': '页内播放需要支持富媒体的阅读器；不支持时显示静态封面，也可从附件面板提取内嵌MP4。'})
    manifest_file = stage / '完整课件清单.json'
    save(manifest_file, manifest)
    item('完整课件清单.json', manifest_file, original_metadata['完整课件清单.json']['sha256'])

    index = (WORK / 'baseline/全部课件索引.md').read_text(encoding='utf-8')
    old = 'PPT内已嵌入媒体，逐页备注含教师逐字稿。Markdown和PDF同步；PDF为静态关键帧，可点击画面打开本地短片。'
    new = 'PPT和学生PDF均已真正内嵌MP4，复制单个文件即可携带视频。PPT逐页备注保留教师逐字稿。PDF在支持富媒体的阅读器中点击画面播放；不支持的阅读器显示静态封面，也可从附件面板提取视频。'
    if index.count(old) != 1:
        raise ValueError('Index guidance changed since baseline')
    index = index.replace(old, new).replace(
        '建议首次授课前用本机PowerPoint放映抽查视频与字体；本轮桌面控制权限不足，未作实际放映实测。',
        '已修正示意图文字重复绘制的兼容性问题，并在WPS抽查截图页确认。建议授课前用本机PowerPoint和支持富媒体的PDF阅读器试播；尚未在Adobe桌面阅读器中实测PDF视频。')
    index_file = stage / '全部课件索引.md'
    index_file.write_text(index, encoding='utf-8')
    item('全部课件索引.md', index_file, original_metadata['全部课件索引.md']['sha256'])

    report = '''# 完整课件检查摘要

当前目录包含72套课件及72份教师逐字稿，共2194页课件；每次课2学时、90分钟。课序、原问题页和含原题的参考答案页、教材作业及历史背景保留。

## 文字叠加修正

全部72套PPT中的示意图已清除可被部分播放器重复绘制的SVG元数据文字副本。原标签仍以可见矢量轮廓保留，源文字以惰性字符串保存。未移动原物理示意图、文字框、箭头或改变物理条件。原逐页备注和MP4保持原字节。

大学物理1第11课与大学物理A第13课的两点电荷例题另有旧PPT公式图像问题，已按原本正确的Markdown/PDF重新编译场强相加公式并留出边距。正确题文、数值结果、PDF原公式和逐字稿不改动。

已扫描四门课的原生文字框、示意图标签重叠与越界。对封面和相邻行空白边界相交作了区分，未将空白框边缘当成字形重叠而重排。72套PPT通过完整包、版式和导入检查，并重新渲染2194页。截图中的大学物理2第01课第13页已在WPS桌面核对，参数文字恢复单层显示。

## PDF内嵌视频

72份学生课件PDF各真正内嵌1个H.264 MP4，以RichMedia配置为点击激活、页内播放、离页停播。每个PDF还将同一视频登记在附件面板，未重复存储视频数据；没有外部MP4依赖，也没有SWF依赖。

全部内嵌视频与原已验证的动态模型逐字节一致。媒体页更新播放提示，其他2122页的原页面内容流、文字和尺寸保持。逐页核对PDF内媒体图片与PPT媒体画面的像素一致，内嵌前后使用同一PDF渲染器的画面完全一致。

## 播放限制

PDF页内播放需要支持富媒体的阅读器，例如桌面Adobe Acrobat Reader。浏览器、手机或部分办公软件可能只显示静态封面；这不表示视频未内嵌。不支持页内播放时，可从阅读器附件面板提取media-observation.mp4播放。

本轮未在Adobe桌面阅读器中实测视频播放，也未在Microsoft PowerPoint中实测；WPS只完成上述问题页的静态显示核验。用户按Esc后已停止桌面控制，后续检查均为文件检查。

## 媒体性质

72课使用41个公式驱动的物理过程或明确标注的参数扫描模型，均非实验实拍。上轮已将40个静态读图主题替换为动态模型，70课更新；2课原弹簧模型保留。本轮未重新生成或更改视频。

旧版文件已在工作区私有备份；原物理内容、逐字稿和视频均可恢复。
'''
    report_file = stage / '完整课件检查报告.md'
    report_file.write_text(report, encoding='utf-8')
    item('完整课件检查报告.md', report_file, original_metadata['完整课件检查报告.md']['sha256'])

    # This shared usage note is the only additional published metadata file.
    readme_source = public / '共用媒体素材/README.md'
    readme_backup = WORK / 'baseline/共用媒体素材/README.md'
    readme_backup.parent.mkdir(parents=True, exist_ok=True)
    if readme_backup.exists():
        if sha(readme_backup) != sha(readme_source):
            raise ValueError('Shared README changed')
    else:
        shutil.copy2(readme_source, readme_backup)
    readme = readme_backup.read_text(encoding='utf-8')
    old = 'PPT中视频为内嵌文件，无需连接ComfyUI服务器。Markdown/PDF通过各课assets中的同名本地短片访问。'
    new = 'PPT和学生PDF均内嵌视频，无需连接ComfyUI服务器。PDF页内播放需使用支持富媒体的阅读器；不支持时可从PDF附件面板提取MP4。Markdown仍通过各课assets中的同名视频文件访问。'
    if readme.count(old) != 1:
        raise ValueError('Shared README guidance was not found')
    readme_file = stage / '共用媒体素材/README.md'
    readme_file.parent.mkdir(parents=True, exist_ok=True)
    readme_file.write_text(readme.replace(old, new), encoding='utf-8')
    item('共用媒体素材/README.md', readme_file, sha(readme_backup))
    plan = {'schema': 'physics.overlap-pdf-publication/v1', 'status': 'prepared',
            'publicRoot': str(public.resolve()), 'files': files,
            'lessonCount': 72, 'pptxCount': 72, 'pdfCount': 72, 'markdownCount': 72,
            'baselineSha256': sha(WORK / 'baseline.json'), 'pdfEvidenceSha256': sha(WORK / 'pdf_validation.json')}
    save(stage / 'plan.json', plan)
    print(json.dumps({'phase': 'prepared', 'files': len(files), 'lessons': 72}, ensure_ascii=False))


def publish(execute):
    if not execute:
        raise ValueError('Publication requires --execute')
    baseline, _, _, _ = evidence()
    plan = load(PUBLICATION / 'plan.json')
    if plan['baselineSha256'] != sha(WORK / 'baseline.json') or plan['pdfEvidenceSha256'] != sha(WORK / 'pdf_validation.json'):
        raise ValueError('Plan evidence changed')
    public = Path(plan['publicRoot']).resolve()
    planned = {x['relative']: x for x in plan['files']}
    # No user edits may be lost: unchanged lesson files must still match the
    # snapshot, and planned files can only be the old or exact prepared bytes.
    for lesson in baseline['lessons']:
        for record in lesson['files']:
            target = Path(record['original'])
            allowed = {record['sha256']}
            if record['relative'] in planned:
                allowed.add(planned[record['relative']]['afterSha256'])
            if sha(target) not in allowed:
                raise ValueError('Public user file changed: ' + str(target))
    for item in plan['files']:
        target, source = Path(item['target']), Path(item['source'])
        assert_bound(public, target)
        if target != public / item['relative'] or sha(source) != item['afterSha256']:
            raise ValueError('Publication path or source changed')
        if sha(target) not in {item['beforeSha256'], item['afterSha256']}:
            raise ValueError('Public target changed: ' + str(target))
        # Open without writing to detect most application write locks before
        # changing any files. No app is closed and no unsaved work is touched.
        with target.open('rb+'):
            pass
    receipt = {'schema': plan['schema'], 'status': 'publishing', 'completed': []}
    receipt_file = WORK / 'publication_receipt.json'
    for item in plan['files']:
        source, target = Path(item['source']), Path(item['target'])
        if sha(target) != item['afterSha256']:
            temporary = target.with_name(target.name + '.codex-overlap-update.tmp')
            if temporary.exists():
                raise ValueError('Unexpected pre-existing temporary target: ' + str(temporary))
            shutil.copy2(source, temporary)
            if sha(temporary) != item['afterSha256']:
                raise ValueError('Copy changed bytes')
            os.replace(temporary, target)
        if sha(target) != item['afterSha256']:
            raise ValueError('Published bytes differ')
        receipt['completed'].append({'relative': item['relative'], 'sha256': item['afterSha256']})
        save(receipt_file, receipt)
    receipt.update(status='completed', fileCount=len(receipt['completed']), lessons=72)
    save(receipt_file, receipt)
    print(json.dumps({'status': 'completed', 'files': receipt['fileCount'], 'lessons': 72}, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['prepare', 'publish'])
    parser.add_argument('--execute', action='store_true')
    args = parser.parse_args()
    prepare() if args.mode == 'prepare' else publish(args.execute)
