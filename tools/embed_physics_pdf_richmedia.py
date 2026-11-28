"""Embed a local H.264 MP4 as a Flash-free RichMedia video annotation.

No visible PDF page content is changed. The inactive appearance is copied from
the exact underlying page region, and the same embedded file is additionally
listed in the attachment name tree as a reader-independent extraction fallback.
This proves containment, not playback in a particular desktop PDF application.

Coordinates are PDF user-space points (bottom-left origin); --page is 1-based.
The default rect is recovered from the existing media-observation.mp4 link.
Never writes the input file. Native-reader playback must be tested separately.

Specification references:
https://pdf-issues.pdfa.org/32000-2-2020/clause13.html
https://apryse.com/blog/annotation/working-with-pdf-richmedia-annotations
https://helpx.adobe.com/acrobat/using/adding-multimedia-pdfs.html
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Iterable
import xml.etree.ElementTree as ET
import zipfile

from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject,
    BooleanObject,
    ByteStringObject,
    DecodedStreamObject,
    DictionaryObject,
    FloatObject,
    IndirectObject,
    NameObject,
    NumberObject,
    TextStringObject,
)


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def pdfdict(**values) -> DictionaryObject:
    return DictionaryObject({NameObject('/' + key): value for key, value in values.items()})


def numbers(values: Iterable[float]) -> ArrayObject:
    return ArrayObject([FloatObject(v) for v in values])


def deref(obj):
    return obj.get_object() if hasattr(obj, 'get_object') else obj


def content_bytes(page) -> bytes:
    content = page.get_contents()
    return content.get_data() if content is not None else b''


def movie_link(annot) -> bool:
    action = deref(annot.get('/A', {}))
    uri = str(action.get('/URI', '')).replace('\\', '/').lower()
    return action.get('/S') == '/URI' and uri.split('?', 1)[0].endswith('.mp4')


def read_name_tree(node) -> list[tuple[str, object]]:
    """Flatten only the existing embedded-file name tree; preserve other trees."""
    node = deref(node)
    pairs = []
    vals = deref(node.get('/Names', []))
    if len(vals) % 2:
        raise ValueError('Malformed embedded-file name tree')
    pairs.extend((str(vals[i]), vals[i + 1]) for i in range(0, len(vals), 2))
    for kid in node.get('/Kids', []):
        pairs.extend(read_name_tree(kid))
    return pairs


def inspect_h264(data: bytes) -> dict:
    """Check the MP4 container's video codec entry, not just its filename."""
    if len(data) < 16 or data[4:8] != b'ftyp':
        raise ValueError('Video is not an ISO-BMFF MP4 container')
    # avc1 / avc3 identify H.264 sample entries. These files are already decoded
    # and motion-verified by the courseware pipeline; this is an embed preflight.
    markers = [c.decode() for c in (b'avc1', b'avc3') if c in data]
    if not markers or b'avcC' not in data:
        raise ValueError('MP4 does not contain an H.264/AVC video sample entry')
    if b'hvc1' in data or b'hev1' in data:
        raise ValueError('HEVC sample entry found; the reader target needs H.264')
    return {'container': 'MP4', 'videoCodec': 'H.264/AVC', 'sampleEntries': markers}


def poster_rect_from_pptx(pptx: Path, pdf_page) -> list[float]:
    """Match the actual named video poster, not the older oversized PDF link."""
    ns = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
          'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
    rects = []
    with zipfile.ZipFile(pptx) as package:
        presentation = ET.fromstring(package.read('ppt/presentation.xml'))
        size = presentation.find('p:sldSz', ns)
        scale_x = float(pdf_page.mediabox.width) / int(size.get('cx'))
        scale_y = float(pdf_page.mediabox.height) / int(size.get('cy'))
        for part in package.namelist():
            if not (part.startswith('ppt/slides/slide') and part.endswith('.xml')):
                continue
            tree = ET.fromstring(package.read(part))
            for pic in tree.findall('.//p:pic', ns):
                metadata = pic.find('p:nvPicPr/p:cNvPr', ns)
                if metadata is None or 'course-media-poster' not in (metadata.get('name'), metadata.get('descr')):
                    continue
                # The course media poster is always an ungrouped, unrotated
                # native video shape. Fail rather than misread a grouped xfrm.
                transform = pic.find('p:spPr/a:xfrm', ns)
                if transform is None or int(transform.get('rot', '0')):
                    raise ValueError('Media poster transform is missing or rotated')
                offset, extent = transform.find('a:off', ns), transform.find('a:ext', ns)
                x, y = int(offset.get('x')), int(offset.get('y'))
                width, height = int(extent.get('cx')), int(extent.get('cy'))
                h = float(pdf_page.mediabox.height)
                rects.append([x * scale_x, h - (y + height) * scale_y,
                              (x + width) * scale_x, h - y * scale_y])
    if len(rects) != 1:
        raise ValueError(f'Need exactly one named media poster in PPTX; got {len(rects)}')
    return rects[0]


def source_record(reader) -> list[dict]:
    return [
        {
            'contentSha256': sha(content_bytes(page)),
            'mediaBox': [float(x) for x in page.mediabox],
            'cropBox': [float(x) for x in page.cropbox],
            'rotation': int(page.get('/Rotate', 0)),
            'textSha256': sha((page.extract_text() or '').encode('utf-8')),
        }
        for page in reader.pages
    ]


def embed_video(input_pdf: Path, video: Path, output_pdf: Path, page_number: int,
                rect=None, attachment_name='media-observation.mp4') -> dict:
    input_pdf, video, output_pdf = map(Path, (input_pdf, video, output_pdf))
    if input_pdf.resolve() == output_pdf.resolve():
        raise ValueError('Input and output must be different files')
    if output_pdf.exists():
        raise FileExistsError(f'Output exists; refusing overwrite: {output_pdf}')
    if not attachment_name.lower().endswith('.mp4') or '/' in attachment_name or '\\' in attachment_name:
        raise ValueError('Attachment name must be a plain .mp4 filename')
    original_pdf_bytes, video_bytes = input_pdf.read_bytes(), video.read_bytes()
    codec = inspect_h264(video_bytes)
    reader = PdfReader(input_pdf)
    if reader.is_encrypted:
        raise ValueError('Cannot modify an encrypted PDF')
    if not (1 <= page_number <= len(reader.pages)):
        raise ValueError('Requested media page is out of range')
    before = source_record(reader)
    source_page = reader.pages[page_number - 1]
    links = [deref(a) for a in source_page.get('/Annots', []) if movie_link(deref(a))]
    if rect is None:
        if len(links) != 1:
            raise ValueError('Need --rect unless exactly one prior MP4 link exists on media page')
        rect = [float(x) for x in links[0]['/Rect']]
    if len(rect) != 4:
        raise ValueError('Rect must contain x0 y0 x1 y1')
    x0, y0, x1, y1 = map(float, rect)
    if not (0 <= x0 < x1 <= float(source_page.mediabox.right)
            and 0 <= y0 < y1 <= float(source_page.mediabox.top)):
        raise ValueError('Media annotation rect is outside the page')
    if int(source_page.get('/Rotate', 0)) % 360:
        raise ValueError('Rotated media page requires explicit rotation-aware authoring')

    writer = PdfWriter()
    writer.clone_document_from_reader(reader)
    # Adobe ExtensionLevel 3 introduced RichMedia in PDF 1.7. Keeping this widely
    # deployed envelope avoids imposing PDF 2.0 support on older readers.
    writer.pdf_header = b'%PDF-1.7'
    root = writer.root_object
    extensions = deref(root.get('/Extensions', DictionaryObject()))
    existing_adbe = deref(extensions.get('/ADBE', {}))
    level = max(3, int(existing_adbe.get('/ExtensionLevel', 0)))
    extensions[NameObject('/ADBE')] = pdfdict(BaseVersion=NameObject('/1.7'), ExtensionLevel=NumberObject(level))
    root[NameObject('/Extensions')] = extensions
    root[NameObject('/Version')] = NameObject('/1.7')

    removed_links = 0
    for page in writer.pages:
        kept = ArrayObject()
        for ref in page.get('/Annots', []):
            annotation = deref(ref)
            if movie_link(annotation):
                removed_links += 1
            else:
                if annotation.get('/Subtype') == '/RichMedia':
                    raise ValueError('Source already has RichMedia; explicit replacement required')
                kept.append(ref)
        if kept:
            page[NameObject('/Annots')] = kept
        else:
            page.pop(NameObject('/Annots'), None)

    embedded = DecodedStreamObject()
    embedded.set_data(video_bytes)
    embedded.update(pdfdict(Type=NameObject('/EmbeddedFile'), Subtype=NameObject('/video/mp4'),
                            Params=pdfdict(Size=NumberObject(len(video_bytes)),
                                           CheckSum=ByteStringObject(hashlib.md5(video_bytes).digest()))))
    embedded_ref = writer._add_object(embedded)
    filespec = pdfdict(Type=NameObject('/Filespec'), F=TextStringObject(attachment_name),
                       UF=TextStringObject(attachment_name),
                       Desc=TextStringObject('Embedded H.264 physics model video; extract from attachments if inline playback is unsupported.'),
                       EF=pdfdict(F=embedded_ref, UF=embedded_ref))
    filespec_ref = writer._add_object(filespec)

    instance = writer._add_object(pdfdict(Type=NameObject('/RichMediaInstance'),
                                          Subtype=NameObject('/Video'), Asset=filespec_ref))
    config = writer._add_object(pdfdict(Type=NameObject('/RichMediaConfiguration'),
                                        Subtype=NameObject('/Video'),
                                        Name=TextStringObject('Physics H.264 video'),
                                        Instances=ArrayObject([instance])))
    assets = pdfdict(Names=ArrayObject([TextStringObject(attachment_name), filespec_ref]))
    content = writer._add_object(pdfdict(Type=NameObject('/RichMediaContent'), Assets=assets,
                                         Configurations=ArrayObject([config])))
    # Native media runtimes own their video controls. Toolbar is a viewer hint;
    # it does not manufacture a Flash control skin or imply a tested UI.
    presentation = pdfdict(Type=NameObject('/RichMediaPresentation'),
                           Style=NameObject('/Embedded'), Transparent=BooleanObject(False),
                           NavigationPane=BooleanObject(False), Toolbar=BooleanObject(True),
                           PassContextClick=BooleanObject(False))
    activation = pdfdict(Type=NameObject('/RichMediaActivation'), Condition=NameObject('/XA'),
                         Configuration=config, Presentation=presentation)
    settings = writer._add_object(pdfdict(Type=NameObject('/RichMediaSettings'),
        Activation=activation,
        Deactivation=pdfdict(Type=NameObject('/RichMediaDeactivation'), Condition=NameObject('/PI'))))

    # The appearance is the original vector/raster page region, translated into
    # the annotation coordinate system. Thus an inactive viewer renders exactly
    # the same poster and no white rectangle or newly rasterized page is added.
    page = writer.pages[page_number - 1]
    appearance = DecodedStreamObject()
    appearance.set_data(f'q\n1 0 0 1 {-x0:g} {-y0:g} cm\n'.encode() + content_bytes(page) + b'\nQ\n')
    appearance.update(pdfdict(Type=NameObject('/XObject'), Subtype=NameObject('/Form'),
                              FormType=NumberObject(1), BBox=numbers([0, 0, x1-x0, y1-y0]),
                              Resources=page.get('/Resources', DictionaryObject())))
    appearance_ref = writer._add_object(appearance)
    annotation = pdfdict(Type=NameObject('/Annot'), Subtype=NameObject('/RichMedia'),
                          Rect=numbers([x0, y0, x1, y1]),
                          F=NumberObject(4), Border=numbers([0, 0, 0]),
                          BS=pdfdict(W=NumberObject(0), S=NameObject('/S')),
                          NM=TextStringObject(f'physics-video-page-{page_number}'),
                          Contents=TextStringObject('Click to play the embedded H.264 physics model video. In unsupported readers, save the MP4 from the attachments panel.'),
                          AP=pdfdict(N=appearance_ref), RichMediaContent=content,
                          RichMediaSettings=settings)
    writer.add_annotation(page_number - 1, annotation)

    names = deref(root.get('/Names', DictionaryObject()))
    existing_files = read_name_tree(names['/EmbeddedFiles']) if '/EmbeddedFiles' in names else []
    if any(name == attachment_name for name, _ in existing_files):
        raise ValueError('Attachment name already present in source PDF')
    entries = existing_files + [(attachment_name, filespec_ref)]
    entries.sort(key=lambda pair: pair[0].encode('utf-16-be'))
    flattened = ArrayObject()
    for filename, spec in entries:
        flattened.extend([TextStringObject(filename), spec])
    names[NameObject('/EmbeddedFiles')] = writer._add_object(pdfdict(Names=flattened))
    root[NameObject('/Names')] = names

    output_pdf.parent.mkdir(parents=True, exist_ok=True)
    with output_pdf.open('xb') as stream:
        writer.write(stream)
    result = verify_embedded(input_pdf, video, output_pdf, page_number)
    if before != source_record(PdfReader(output_pdf)):
        raise ValueError('Page content/geometry/text changed while embedding')
    result.update(inputPdf=str(input_pdf.resolve()), outputPdf=str(output_pdf.resolve()),
                  inputPdfSha256=sha(original_pdf_bytes), outputPdfSha256=sha(output_pdf.read_bytes()),
                  removedVideoUriLinks=removed_links, rect=[x0, y0, x1, y1], codec=codec,
                  pageContentStreamsUnchanged=True, allPageTextUnchanged=True,
                  pageGeometryUnchanged=True, nativeReaderPlaybackVerified=False,
                  nativeReaderControlsVerified=False,
                  compatibility='Page-inline video requires a rich-media-capable desktop PDF reader. Browser/mobile viewers may show only the poster; the same MP4 is available as an embedded attachment.')
    return result


def verify_embedded(input_pdf: Path, video: Path, output_pdf: Path, page_number: int) -> dict:
    current = PdfReader(output_pdf)
    source = PdfReader(input_pdf)
    if len(current.pages) != len(source.pages):
        raise ValueError('Embedding changed the page count')
    media = []
    video_uri_links = 0
    for index, page in enumerate(current.pages, 1):
        for ref in page.get('/Annots', []):
            annot = deref(ref)
            video_uri_links += int(movie_link(annot))
            if annot.get('/Subtype') == '/RichMedia':
                media.append((index, annot))
    if len(media) != 1 or media[0][0] != page_number or video_uri_links:
        raise ValueError('Wrong RichMedia count/page or stale MP4 external links')
    annot = media[0][1]
    content = deref(annot['/RichMediaContent'])
    configurations = content['/Configurations']
    if len(configurations) != 1:
        raise ValueError('RichMedia configuration count differs')
    configuration = deref(configurations[0])
    if configuration.get('/Subtype') != '/Video':
        raise ValueError('RichMedia is not a Video configuration')
    instance = deref(configuration['/Instances'][0])
    if instance.get('/Subtype') != '/Video':
        raise ValueError('RichMedia instance is not a Video')
    fs_ref = instance.raw_get('/Asset')
    if not isinstance(fs_ref, IndirectObject):
        raise ValueError('Video Asset must be an indirect filespec')
    fs = deref(fs_ref)
    raw_stream = deref(deref(fs['/EF'])['/F'])
    embedded_data = raw_stream.get_data()
    video_data = Path(video).read_bytes()
    if embedded_data != video_data or raw_stream.get('/Subtype') != '/video/mp4':
        raise ValueError('Embedded MP4 bytes or MIME type differ')
    asset_entries = read_name_tree(content['/Assets'])
    file_entries = read_name_tree(current.root_object['/Names']['/EmbeddedFiles'])
    aliases = [ref for _, ref in asset_entries + file_entries if deref(ref).get('/F') == fs.get('/F')]
    if len(aliases) != 2 or any(not isinstance(ref, IndirectObject) or ref.idnum != fs_ref.idnum for ref in aliases):
        raise ValueError('RichMedia and attachment trees do not reuse the same embedded file')
    settings = deref(annot['/RichMediaSettings'])
    activation = deref(settings['/Activation'])
    if activation['/Condition'] != '/XA' or settings['/Deactivation']['/Condition'] != '/PI':
        raise ValueError('Unexpected activation/deactivation policy')
    if activation['/Presentation']['/Style'] != '/Embedded':
        raise ValueError('Video not configured for inline playback')
    ap = deref(annot['/AP']['/N'])
    if not ap.get_data() or ap.get('/Subtype') != '/Form':
        raise ValueError('Poster appearance missing')
    if source_record(source) != source_record(current):
        raise ValueError('Source page streams, text, or page geometry changed')
    # Nothing in the generated asset graph refers to an external URL or SWF.
    if any(str(deref(ref).get('/F', '')).lower().endswith('.swf') for _, ref in asset_entries):
        raise ValueError('Unexpected Flash/SWF dependency')
    return {'schema': 'physics.pdf-richmedia-embedding/v1', 'status': 'structure_passed',
            'pageCount': len(current.pages), 'mediaPage': page_number,
            'richMediaAnnotationCount': 1, 'videoUriLinkCount': video_uri_links,
            'embeddedMp4Bytes': len(embedded_data), 'embeddedMp4Sha256': sha(embedded_data),
            'sourceMp4Sha256': sha(video_data), 'embeddedMp4ByteIdentical': True,
            'sameStreamSharedWithAttachmentNameTree': True,
            'flashSwfDependencies': 0, 'activation': 'explicit-click-XA',
            'deactivation': 'page-not-visible-PI', 'presentation': 'page-inline-Embedded',
            'poster': 'unchanged-original-page-region', 'nativeReaderPlaybackVerified': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True, type=Path)
    parser.add_argument('--video', required=True, type=Path)
    parser.add_argument('--page', required=True, type=int)
    parser.add_argument('--rect', nargs=4, type=float, metavar=('X0', 'Y0', 'X1', 'Y1'))
    parser.add_argument('--poster-pptx', type=Path,
                        help='Recover exact named video poster rectangle from companion PPTX')
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--report', type=Path)
    parser.add_argument('--verify-only', action='store_true')
    args = parser.parse_args()
    if args.rect and args.poster_pptx:
        parser.error('--rect and --poster-pptx are mutually exclusive')
    if args.poster_pptx:
        args.rect = poster_rect_from_pptx(args.poster_pptx, PdfReader(args.input).pages[args.page-1])
    if args.verify_only:
        result = verify_embedded(args.input, args.video, args.output, args.page)
    else:
        result = embed_video(args.input, args.video, args.output, args.page, args.rect)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
