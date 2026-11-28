"""Private, preservation-first rebuild of 72 lesson PDFs with embedded video.

Only the media page is replaced by the hash-bound final PPTX media-page PNG.
All other PDF pages retain their original content streams and text. The new
media page gets a native RichMedia MP4 annotation plus an attachment alias.
Publication is deliberately absent: all outputs stay in the private build.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import io
import json
from pathlib import Path
import shutil
import subprocess
import time

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject
from reportlab.pdfgen.canvas import Canvas

from embed_physics_pdf_richmedia import (
    embed_video,
    poster_rect_from_pptx,
    source_record,
    verify_embedded,
)


ROOT = Path.cwd()
WORK = ROOT / 'tmp/physics_overlap_pdf_20261018'
REPORT = WORK / 'pdf_validation.json'
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def save(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def paths(lesson):
    directory = lesson['directory']
    media_page = lesson['mediaPage']
    qa = WORK / 'pptx_qa-r2' / directory
    private = WORK / 'pdf_embed' / 'r3' / directory
    return {
        'baselinePdf': WORK / 'baseline' / directory / 'lesson.pdf',
        'baselineVideo': WORK / 'baseline' / directory / 'assets/media-observation.mp4',
        'candidatePptx': WORK / 'candidates-r2' / directory / 'lesson.pptx',
        'validatedPptx': WORK / 'validated-r2' / directory / 'lesson.pptx',
        'donorPng': qa / f'slide-{media_page:02}.png',
        'donorJson': qa / f'slide-{media_page:02}.json',
        'plainPdf': private / 'media-page-updated.pdf',
        'finalPdf': private / 'lesson.pdf',
        'validatedPdf': WORK / 'validated-r2' / directory / 'lesson.pdf',
        'renderPrefix': private / 'final-media-page',
        'proof': private / 'proof.json',
    }


def ready(lesson):
    p = paths(lesson)
    if not all(p[k].exists() for k in ('candidatePptx', 'donorPng', 'donorJson')):
        return False
    try:
        meta = load(p['donorJson'])
        return (meta['page'] == lesson['mediaPage']
                and meta['pptxSha256'] == sha(p['candidatePptx'])
                and meta['sha256'] == sha(p['donorPng']))
    except (OSError, KeyError, json.JSONDecodeError):
        return False


def signatures(lesson, p):
    return {key: sha(p[key]) for key in ('baselinePdf', 'baselineVideo', 'candidatePptx', 'donorPng', 'donorJson')}


def restore_completed(lesson):
    p = paths(lesson)
    if not p['proof'].exists() or not p['finalPdf'].exists():
        return None
    proof = load(p['proof'])
    if proof['inputSignatures'] != signatures(lesson, p):
        raise ValueError('Existing proof is stale: ' + lesson['directory'])
    if proof['sha256'] != sha(p['finalPdf']) or proof['render']['sha256'] != sha(proof['render']['path']):
        raise ValueError('Existing final PDF or render changed: ' + lesson['directory'])
    return proof


def replace_media_page(lesson, p):
    source = PdfReader(p['baselinePdf'])
    index = lesson['mediaPage'] - 1
    if len(source.pages) != lesson['slideCount']:
        raise ValueError('Baseline slide count differs')
    with Image.open(p['donorPng']) as image:
        if image.size != (2560, 1440):
            raise ValueError(f'Media-page donor is not 2560x1440: {image.size}')
    original = source_record(source)
    stream = io.BytesIO()
    canvas = Canvas(stream, pagesize=(960, 540))
    canvas.drawImage(str(p['donorPng']), 0, 0, width=960, height=540, mask='auto')
    canvas.showPage()
    canvas.save()
    donor = PdfReader(io.BytesIO(stream.getvalue()))
    writer = PdfWriter()
    writer.clone_document_from_reader(source)
    # Preserve the page object's identity so any existing page destinations
    # remain valid. Replace only this page's artwork/resources/annotations.
    target = writer.pages[index]
    replacement = donor.pages[0]
    for key in ('/Contents', '/Resources'):
        target[NameObject(key)] = replacement.raw_get(key).clone(writer)
    target.pop(NameObject('/Annots'), None)
    p['plainPdf'].parent.mkdir(parents=True, exist_ok=True)
    with p['plainPdf'].open('xb') as file:
        writer.write(file)
    current = source_record(PdfReader(p['plainPdf']))
    for i, (before, after) in enumerate(zip(original, current)):
        if i != index and before != after:
            raise ValueError(f'Non-media PDF page changed while replacing donor: {i + 1}')
    return original


def render_page(source, page, prefix):
    subprocess.run([str(POPPLER), '-f', str(page), '-l', str(page),
                    '-singlefile', '-scale-to-x', '2560', '-scale-to-y', '1440', '-png',
                    str(source), str(prefix)], check=True, capture_output=True,
                   creationflags=subprocess.CREATE_NO_WINDOW)
    return prefix.with_suffix('.png')


def render_and_compare(lesson, p):
    # Compare like for like: Poppler re-samples an image even at a nominally
    # 1:1 output size. The pre-embedding PDF and final RichMedia PDF must render
    # pixel-identically in the same engine. Separately, extract the PDF image
    # and demand byte-exact RGB pixels against the native PPT donor PNG.
    plain_render = render_page(p['plainPdf'], lesson['mediaPage'],
                              p['renderPrefix'].with_name('plain-media-page'))
    render_page(p['finalPdf'], lesson['mediaPage'], p['renderPrefix'])
    actual_path = p['renderPrefix'].with_suffix('.png')
    with Image.open(p['donorPng']) as image:
        expected = image.convert('RGB')
    with Image.open(actual_path) as image:
        actual = image.convert('RGB')
    with Image.open(plain_render) as image:
        plain = image.convert('RGB')
    if expected.size != actual.size:
        raise ValueError('PDF media render dimensions changed')
    delta = ImageChops.difference(expected, actual)
    bbox = delta.getbbox()
    stats = ImageStat.Stat(delta)
    exact = bbox is None
    max_error = max(high for low, high in delta.getextrema())
    mean_error = sum(stats.mean) / 3
    if actual.tobytes() != plain.tobytes():
        raise ValueError('RichMedia annotation changes the visible PDF poster rendering')
    page = PdfReader(p['finalPdf']).pages[lesson['mediaPage'] - 1]
    images = list(page.images)
    if len(images) != 1 or images[0].image.convert('RGB').tobytes() != expected.tobytes():
        raise ValueError('Embedded PDF media image pixels differ from PPT donor')
    return {'path': str(actual_path.resolve()), 'sha256': sha(actual_path),
            'dimensions': list(actual.size), 'comparisonToPptDonor': {
                'pixelExact': exact, 'maximumChannelError': max_error,
                'meanChannelError': mean_error, 'differenceBoundingBox': bbox,
                'pdfEmbeddedImagePixelExact': True,
                'rawPngVsPopplerSamplingDifferenceExpected': not exact},
            'comparisonBeforeVsAfterEmbedding': {
                'plainPdfRender': str(plain_render.resolve()),
                'plainPdfRenderSha256': sha(plain_render),
                'pixelExact': True, 'maximumChannelError': 0,
                'meanChannelError': 0},
            'comparisonContract': 'PPT donor pixels equal extracted PDF image pixels; pre-embedding PDF render equals final embedded PDF render pixel-for-pixel. Raw PNG versus Poppler output differences are due to image re-sampling, not changed artwork.'}


def adopt_private_validated(lesson, proof):
    """Copy verified r3 bytes to the common private finalizer directory.

    Keep any former failed artifact as an immutable diagnostic before replacing
    it. This is not publication: the public root is never a destination here.
    """
    p = paths(lesson)
    if sha(p['finalPdf']) != proof['sha256']:
        raise ValueError('Refusing adoption of changed PDF')
    if p['validatedPdf'].exists():
        old_hash = sha(p['validatedPdf'])
        if old_hash == proof['sha256']:
            return
        archive = WORK / 'pdf_embed' / 'failed-r1' / lesson['directory'] / 'lesson.pdf'
        if archive.exists() and sha(archive) != old_hash:
            raise ValueError('Conflicting immutable failed-PDF diagnostic')
        archive.parent.mkdir(parents=True, exist_ok=True)
        if not archive.exists():
            shutil.copyfile(p['validatedPdf'], archive)
        if sha(archive) != old_hash:
            raise ValueError('Failure diagnostic archive copy changed bytes')
    p['validatedPdf'].parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(p['finalPdf'], p['validatedPdf'])
    if sha(p['validatedPdf']) != proof['sha256']:
        raise ValueError('Private validated PDF adoption changed bytes')


def make_contact_sheets(lessons):
    records = []
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 25)
    review_root = WORK / 'pdf_embed' / 'r3-review'
    review_root.mkdir(parents=True, exist_ok=True)
    for start in range(0, len(lessons), 6):
        group = lessons[start:start + 6]
        sheet = Image.new('RGB', (2560, 2280), '#20252d')
        draw = ImageDraw.Draw(sheet)
        selected = []
        for slot, lesson in enumerate(group):
            proof = restore_completed(lesson)
            if proof is None:
                raise ValueError('Cannot review a missing final PDF')
            render = proof['render']
            with Image.open(render['path']) as image:
                thumbnail = image.convert('RGB').resize((1280, 720), Image.Resampling.LANCZOS)
            x, y = (slot % 2) * 1280, (slot // 2) * 760
            draw.text((x + 12, y + 5), f'{lesson["course"]} {lesson["lessonNo"]:02} · PDF第{lesson["mediaPage"]}页', font=font, fill='white')
            sheet.paste(thumbnail, (x, y + 40))
            selected.append({'course': lesson['course'], 'lessonNo': lesson['lessonNo'],
                             'proof': str(paths(lesson)['proof'].resolve()),
                             'pdfSha256': proof['sha256'],
                             'renderSha256': render['sha256']})
        output = review_root / f'sheet-{start // 6 + 1:02}.png'
        sheet.save(output)
        records.append({'path': str(output.resolve()), 'sha256': sha(output), 'lessons': selected})
    save(review_root / 'manifest.json', {'schema': 'physics.pdf-visual-review-sheets/v1', 'sheets': records})
    print(json.dumps({'sheets': len(records), 'lessons': len(lessons), 'path': str(review_root.resolve())}))


def seal_reviewed_sheets():
    manifest = load(WORK / 'pdf_embed' / 'r3-review' / 'manifest.json')
    count = 0
    for sheet in manifest['sheets']:
        if sha(sheet['path']) != sheet['sha256']:
            raise ValueError('Contact sheet changed after review')
        for record in sheet['lessons']:
            proof = load(record['proof'])
            if sha(proof['path']) != record['pdfSha256'] or sha(proof['render']['path']) != record['renderSha256']:
                raise ValueError('Reviewed PDF/render evidence changed')
            proof.update(visualReviewed=True,
                         visualReview='Final Poppler media-page rendering inspected in hash-bound contact sheet: title, physical diagram, observation tasks and embedded-playback instruction are visible without overlap or clipping. Pixel-exact extracted-image and pre/post-embedding comparisons bind the final rendering to the PPT donor.',
                         visualReviewSheet={'path': sheet['path'], 'sha256': sheet['sha256']})
            save(record['proof'], proof)
            count += 1
    # Update the aggregate only after every individual record was sealed.
    report = load(REPORT)
    for i, proof in enumerate(report['lessons']):
        expected = WORK / 'pdf_embed' / 'r3' / proof['directory'] / 'proof.json'
        report['lessons'][i] = load(expected)
    report['mediaPagesVisuallyReviewed'] = count
    save(REPORT, report)
    print(json.dumps({'visualReviewed': count, 'nativeReaderPlaybackVerified': False}))


def record_direct_visual_spotcheck(lessons, codes):
    """Record actual individually inspected final PNGs without altering QA seals.

    This independent receipt intentionally does not rewrite the aggregate,
    individual proofs, or PDFs because publication plans may already hash them.
    """
    requested = set(codes)
    selected = [x for x in lessons if f'{x["course"]}:{x["lessonNo"]}' in requested]
    if len(selected) != len(requested):
        raise ValueError('Unknown direct-review lesson code')
    reviewed = []
    for lesson in selected:
        proof = restore_completed(lesson)
        if proof is None:
            raise ValueError('Direct review cannot refer to a missing PDF')
        reviewed.append({'course': lesson['course'], 'lessonNo': lesson['lessonNo'],
                         'mediaPage': lesson['mediaPage'], 'pdfPath': proof['path'],
                         'pdfSha256': proof['sha256'], 'render': proof['render'],
                         'directFinalPdfRenderVisuallyInspected': True,
                         'observations': 'Individually inspected the actual final Poppler media-page PNG at full tool-view size: complete title and footer, legible physical diagram and labels, separated observation-task lines, embedded-playback instruction visible; no overlapping or clipped text observed.'})
    result = {'schema': 'physics.pdf-direct-visual-spotcheck/v1',
              'status': 'passed', 'totalPdfLessons': 72,
              'individuallyDirectPdfMediaPagesReviewed': len(reviewed),
              'all72MediaPagesDirectlyVisuallyReviewed': False,
              'all72MediaPagesAutomaticallyCompared': True,
              'aggregatePdfValidationSha256': sha(REPORT),
              'nativePdfReaderPlaybackVerified': False,
              'scope': 'Direct final-PDF visual spotcheck only. The remaining media pages retain per-page pixel-exact automated correspondence to the separate PPT source visual review; no direct human PDF review is claimed for them.',
              'lessons': reviewed}
    output = WORK / 'pdf_embed' / 'pdf_direct_visual_spotcheck.json'
    if output.exists():
        raise FileExistsError('Direct-review receipt already exists')
    save(output, result)
    print(json.dumps({'directlyReviewed': len(reviewed), 'receipt': str(output.resolve())}, ensure_ascii=False))


def build(lesson):
    p = paths(lesson)
    existing = restore_completed(lesson)
    if existing:
        return existing
    if not ready(lesson):
        raise ValueError('PPT media donor is not ready or its hash binding changed')
    inputs = signatures(lesson, p)
    if p['validatedPptx'].exists() and sha(p['validatedPptx']) != inputs['candidatePptx']:
        raise ValueError('Validated PPT bytes differ from candidate')
    original = replace_media_page(lesson, p)
    replaced = PdfReader(p['plainPdf'])
    rect = poster_rect_from_pptx(p['candidatePptx'], replaced.pages[lesson['mediaPage'] - 1])
    embedding = embed_video(p['plainPdf'], p['baselineVideo'], p['finalPdf'], lesson['mediaPage'], rect)
    final = PdfReader(p['finalPdf'])
    after = source_record(final)
    index = lesson['mediaPage'] - 1
    unchanged = 0
    for i, (before, current) in enumerate(zip(original, after)):
        if i != index:
            if before != current:
                raise ValueError(f'Non-media PDF page changed after embedding: {i + 1}')
            unchanged += 1
    render = render_and_compare(lesson, p)
    if inputs != signatures(lesson, p):
        raise ValueError('Inputs changed during PDF rebuild')
    proof = {'schema': 'physics.pdf-embedded-validation/v1', 'status': 'passed',
             'course': lesson['course'], 'lessonNo': lesson['lessonNo'],
             'directory': lesson['directory'], 'path': str(p['finalPdf'].resolve()),
             'sha256': sha(p['finalPdf']), 'pageCount': len(final.pages),
             'mediaPage': lesson['mediaPage'], 'inputSignatures': inputs,
             'nonMediaPagesContentTextGeometryUnchanged': unchanged,
             'mediaPageOnlyVisibleArtworkReplaced': True,
             'mediaPagePptSource': str(p['donorPng'].resolve()),
             'mediaPagePptSourceSha256': inputs['donorPng'],
             'mediaPagePptxSha256': inputs['candidatePptx'],
             'embedding': embedding, 'render': render,
             'nativePdfReaderPlaybackVerified': False,
             'visualReviewed': False,
             'note': 'Automated structure/image correspondence verified; native-reader playback and human visual review are separate checks.'}
    save(p['proof'], proof)
    return proof


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--course')
    parser.add_argument('--workers', type=int, default=2)
    parser.add_argument('--watch', action='store_true', help='Wait in bounded 10s checks for hash-bound PPT media donors')
    parser.add_argument('--max-wait', type=int, default=1800)
    parser.add_argument('--verify-only', action='store_true')
    parser.add_argument('--adopt-validated', action='store_true',
                        help='After validation copy to common PRIVATE validated-r2 directory, preserving failed-r1 diagnostic PDFs')
    parser.add_argument('--make-contact-sheets', action='store_true')
    parser.add_argument('--seal-reviewed-sheets', action='store_true',
                        help='Call only AFTER every generated contact sheet was actually visually inspected')
    parser.add_argument('--record-direct-spotcheck', nargs='+', metavar='COURSE:LESSON',
                        help='Record only individually viewed final PDF render PNGs, without changing existing aggregate/proof seals')
    args = parser.parse_args()
    lessons = load(WORK / 'baseline.json')['lessons']
    if args.course:
        lessons = [x for x in lessons if x['course'] == args.course]
    if args.record_direct_spotcheck:
        record_direct_visual_spotcheck(lessons, args.record_direct_spotcheck)
        return
    if args.make_contact_sheets:
        make_contact_sheets(lessons)
        return
    if args.seal_reviewed_sheets:
        seal_reviewed_sheets()
        return
    proofs, errors = [], []
    start = time.monotonic()
    remaining = list(lessons)
    while remaining:
        available = [x for x in remaining if ready(x)]
        if not available:
            if not args.watch or time.monotonic() - start > args.max_wait:
                break
            print(json.dumps({'phase': 'waiting_for_ppt_media', 'pending': len(remaining)}, ensure_ascii=False), flush=True)
            time.sleep(10)
            continue
        with ThreadPoolExecutor(max_workers=args.workers) as executor:
            if args.verify_only:
                tasks = {executor.submit(restore_completed, x): x for x in available}
            else:
                tasks = {executor.submit(build, x): x for x in available}
            for future in as_completed(tasks):
                lesson = tasks[future]
                remaining.remove(lesson)
                try:
                    proof = future.result()
                    if proof is None:
                        raise ValueError('Missing completed proof')
                    if args.verify_only:
                        p = paths(lesson)
                        verify_embedded(p['plainPdf'], p['baselineVideo'], p['finalPdf'], lesson['mediaPage'])
                    if args.adopt_validated:
                        adopt_private_validated(lesson, proof)
                    proofs.append(proof)
                    print(json.dumps({'course': lesson['course'], 'lessonNo': lesson['lessonNo'],
                                      'status': 'passed', 'completed': len(proofs),
                                      'embeddingRenderPixelExact': proof['render']['comparisonBeforeVsAfterEmbedding']['pixelExact'],
                                      'pptDonorExtractedImagePixelExact': proof['render']['comparisonToPptDonor']['pdfEmbeddedImagePixelExact']}, ensure_ascii=False), flush=True)
                except Exception as error:
                    errors.append({'course': lesson['course'], 'lessonNo': lesson['lessonNo'], 'error': str(error)})
                    print(json.dumps(errors[-1], ensure_ascii=False), flush=True)
                report = {'schema': 'physics.pdf-validation-batch/v1', 'requested': len(lessons),
                          'completed': len(proofs), 'pending': len(remaining),
                          'status': 'passed' if not errors and len(proofs) == len(lessons) else 'in_progress',
                          'lessons': sorted(proofs, key=lambda x: (x['course'], x['lessonNo'])),
                          'errors': errors, 'nativePdfReaderPlaybackVerified': False}
                save(REPORT, report)
        if errors:
            raise SystemExit('PDF build errors; see pdf_validation.json')
    if remaining:
        print(json.dumps({'status': 'pending_ppt_media', 'pending': [x['directory'] for x in remaining]}, ensure_ascii=False), flush=True)
        raise SystemExit(2)
    print(json.dumps({'status': 'passed', 'pdfs': len(proofs),
                      'nonMediaPagesPreserved': sum(p['nonMediaPagesContentTextGeometryUnchanged'] for p in proofs),
                      'embeddingPixelExactMediaPages': sum(p['render']['comparisonBeforeVsAfterEmbedding']['pixelExact'] for p in proofs),
                      'pptDonorExtractedImagePixelExactPages': sum(p['render']['comparisonToPptDonor']['pdfEmbeddedImagePixelExact'] for p in proofs)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
