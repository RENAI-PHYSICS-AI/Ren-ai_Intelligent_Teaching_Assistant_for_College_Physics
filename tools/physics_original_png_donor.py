"""Pinned seven-page PNG-only PDF repair primitives. No CLI or filesystem writes.

The public API is fail-closed to the seven original classification rows below.
It does not relax the separate SVG/vector gate. Authoring callers must obtain
their own authorization/marker, clone the source PDF, preserve its non-target
objects, and reopen any bytes they elect to write. A successful structural
proof is not a visual review or permission to publish.
"""
from __future__ import annotations

import hashlib
import io
import json
import math
from pathlib import Path
import struct
import zlib

from PIL import Image
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (ArrayObject, BooleanObject, ContentStream, DecodedStreamObject,
    DictionaryObject, EncodedStreamObject, FloatObject, NameObject, NumberObject, RectangleObject)

import patch_vector_pdf_fragments as proof


PROOF_HELPER_SHA256 = 'a38830e713dfe620121e4d910a542c2f1fbf33045805c7b86648faf7fe0c9c5f'
CLASSIFICATION_SHA256 = '9d618efa33dfeca6e02a6e78c71b023c0bd6df7c7b37d0f00df2961836ef65ad'
PROBE_SHA256 = '50408236c672004d2e3f998238f4e27211c1c6346948700cf9158ae4b46a106e'
PAGE_BOX = (0., 0., 960., 540.)
# Read-only inventory of all seven original Image ColorSpace/profile streams.
# No DeviceRGB/sRGB equivalence is assumed: clone these exact original objects.
FIXED_COLOR_SPACE_SHA256 = '9ac11e7d3e5fe860851277c89e8cc6d9daab2e5121450def23f8fe2d1162ce6f'
FIXED_ICC_RAW_SHA256 = '71eb28f56f0d00b51e83e0331019fd84e6240f28561991090aa03077f0d2446c'
FIXED_ICC_DECODED_SHA256 = 'd9f822e8083f2f4d1c91e887454be5f75e8c7144b2853408f361e3c4a7a6b36d'
# Row hashes use canonical UTF-8 JSON: ensure_ascii=False, sort_keys=True,
# separators=(',', ':'). These bind every path, original span and source hash.
FIXED_ROWS = {
    ('dawua', 5, 16): ('23e26f55591ad85df84c4481e5551fa28548ddecf64658163c3d417f5c05400f', 'ee3130b710d1ec3e56726094bb720f60b773bf3ebd7c592484a2361df43ddfa7', (1389166, 3462938, 3662958, 2441972)),
    ('dawua', 11, 5): ('952d56ac3146f6cdf4f5d3fad81c713b7e4f1aecd58d156868d52d03480c9141', 'd15cc233fbddf7c35e3054b8aad66ea6219bedc8d277fd7501a8231d3cd07b0e', (1342170, 3400273, 3756941, 2504627)),
    ('dawua', 14, 14): ('df6873259a429e6a8f5295ce21ebdc11754e3af62230e220e2f4b9c3d8d145c0', 'c163e8cd808f4acc566851e77a77acf6db5cfaf10cba0495027ec800aecdf46b', (1513620, 3628873, 3414041, 2276027)),
    ('dawub', 16, 16): ('ae8f47ca3342908a10e8dc0098e519b3db8638c74841a69b0ad8b1f814d4e9d8', '02ff6c25e0e01b5bcb0743a75c91847b5df3d38fef2d7fdfbc02444950230c18', (1389166, 3462938, 3662958, 2441972)),
    ('dawub', 19, 11): ('ff165cf2f79dd6386c620ce83598096f99b40978db5057a98a2fdc409f8e352f', 'cb0b5e19a21bde48c1e2bf566f4d1cb54ed890f0574ded5f5611efa2885df5d7', (1513620, 3628873, 3414041, 2276027)),
    ('dawub', 19, 27): ('2cd66a3c3ed3ef5b21e102c24f61881c7bc8b505899d1e99a6b4627bba1838c5', '13aa8604a333cba583d98413f7577fb0b60f8fcbdcfe2f52d091b01546bc2868', (1513620, 3628873, 3414041, 2276027)),
    ('dawub', 20, 22): ('231fffd17da8c78c36d8d6922ef2a54d240ce1964a18d74515a9f85e110fa1c0', '069b7b1a13ff6c6a9953b0dc23af1e92f5d6a7d5885f4179d6ee25b82abbb34a', (1513620, 3628873, 3414041, 2276027)),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def canonical(value):
    def safe(v):
        if isinstance(v, bytes):
            return {'rawBytesHex': v.hex()}
        if isinstance(v, dict):
            return {k: safe(x) for k, x in v.items()}
        if isinstance(v, (list, tuple)):
            return [safe(x) for x in v]
        return v
    return json.dumps(safe(value), ensure_ascii=False, sort_keys=True,
                      separators=(',', ':'), allow_nan=False).encode('utf8')


def ops_bytes(ops):
    cs = ContentStream(None, None)
    cs.operations = list(ops)
    return cs.get_data()


def _helper_pin():
    require(proof.file_sha(Path(proof.__file__)) == PROOF_HELPER_SHA256,
            'Read-only native glyph proof helper changed')


def _reader_bytes(reader):
    stream = reader.stream
    require(hasattr(stream, 'seek') and hasattr(stream, 'read'), 'Reader source must remain seekable')
    position = stream.tell()
    try:
        stream.seek(0)
        raw = stream.read()
    finally:
        stream.seek(position)
    require(isinstance(raw, bytes), 'PDF source must be binary')
    return raw


def _source_png(raw, pinned_sha):
    """Prove 8-bit native RGB/RGBA, never palette conversion or compositing."""
    require(type(raw) is bytes and sha(raw) == pinned_sha, 'Original PNG byte hash mismatch')
    require(raw[:8] == b'\x89PNG\r\n\x1a\n', 'Source is not PNG')
    pos, chunks, idat_ended = 8, [], False
    while pos < len(raw):
        require(pos + 12 <= len(raw), 'Truncated PNG chunk header')
        count = struct.unpack('>I', raw[pos:pos+4])[0]
        tag = raw[pos+4:pos+8]
        require(count <= len(raw) - pos - 12, 'Truncated PNG chunk')
        body = raw[pos+8:pos+8+count]
        crc = struct.unpack('>I', raw[pos+8+count:pos+12+count])[0]
        require(zlib.crc32(tag + body) & 0xffffffff == crc, 'PNG CRC mismatch')
        require(tag in (b'IHDR', b'IDAT', b'IEND', b'caBX'),
                'Unproved PNG mode, color profile, transparency, animation or ancillary transformation')
        require(not chunks or tag != b'IHDR', 'Repeated IHDR')
        if tag == b'IDAT':
            require(not idat_ended, 'Nonconsecutive IDAT')
        elif b'IDAT' in [t for t, _ in chunks]:
            idat_ended = True
        chunks.append((tag, body))
        pos += count + 12
        if tag == b'IEND':
            require(count == 0 and pos == len(raw), 'PNG has data after IEND')
            break
    require(chunks and chunks[0][0] == b'IHDR' and len(chunks[0][1]) == 13
            and chunks[-1][0] == b'IEND' and any(t == b'IDAT' for t, _ in chunks), 'Incomplete PNG')
    width, height, depth, color, compression, filtering, interlace = struct.unpack('>IIBBBBB', chunks[0][1])
    require(depth == 8 and color in (2, 6) and compression == filtering == interlace == 0,
            'Only proved noninterlaced 8-bit RGB/RGBA originals accepted')
    require(0 < width <= 16384 and 0 < height <= 16384 and width * height <= 32_000_000,
            'Unsafe or empty original PNG dimensions')
    with Image.open(io.BytesIO(raw)) as image:
        require(image.format == 'PNG' and image.mode == ('RGB' if color == 2 else 'RGBA')
                and image.size == (width, height) and getattr(image, 'n_frames', 1) == 1,
                'Pillow decoded source mode/dimensions differ from original IHDR')
        image.load()
        pixels = image.tobytes()
    if color == 2:
        rgb, alpha = pixels, None
    else:
        # Preserve even hidden RGB under zero alpha, without premultiplication.
        rgb = bytes(v for i, v in enumerate(pixels) if i % 4 != 3)
        alpha = pixels[3::4]
    require(len(rgb) == width * height * 3 and (alpha is None or len(alpha) == width * height),
            'Decoded PNG byte count mismatch')
    require(sha(raw) == pinned_sha, 'PNG bytes changed during decoding')
    return {'width': width, 'height': height, 'mode': 'RGB' if color == 2 else 'RGBA',
            'rgb': rgb, 'alpha': alpha, 'sourceSha256': pinned_sha,
            'rgbSha256': sha(rgb), 'alphaSha256': sha(alpha) if alpha is not None else None}


def _geometry(frame_emu, page_box, width, height):
    require(isinstance(frame_emu, (list, tuple)) and len(frame_emu) == 4
            and all(type(x) is int for x in frame_emu), 'EMU frame must contain four original integers')
    require(isinstance(page_box, (list, tuple)) and len(page_box) == 4
            and all(type(x) in (int, float) and math.isfinite(x) for x in page_box), 'Invalid page box')
    require(tuple(map(float, page_box)) == PAGE_BOX, 'Only pinned unrotated 960x540 original page box accepted')
    x, y, w, h = [x / 12700 for x in frame_emu]
    require(x >= 0 and y >= 0 and w > 0 and h > 0 and x+w <= 960 and y+h <= 540,
            'Original frame outside page or empty')
    bottom = 540 - y - h
    scale = min(w / width, h / height)
    dw, dh = width * scale, height * scale
    return {'framePt': [x, bottom, x+w, bottom+h],
            'imageMatrix': [dw, 0., 0., dh, x+(w-dw)/2, bottom+(h-dh)/2],
            'frameEMU': list(frame_emu), 'pageBox': list(PAGE_BOX),
            'placement': 'original-full-EMU-frame-xMidYMid-contain-explicit-rect-clip'}


def _public_source_pin(raw, pinned_sha, frame_emu):
    matches = [v for v in FIXED_ROWS.values() if v[1] == pinned_sha and v[2] == tuple(frame_emu)]
    require(len(matches) == 1 and sha(raw) == pinned_sha, 'PNG/frame is outside the seven approved original pairs')


def _image_stream(pixels, width, height, color_space):
    stream = DecodedStreamObject()
    stream.set_data(pixels)
    for key, value in {'/Type': NameObject('/XObject'), '/Subtype': NameObject('/Image'),
                       '/Width': NumberObject(width), '/Height': NumberObject(height),
                       '/ColorSpace': NameObject(color_space), '/BitsPerComponent': NumberObject(8),
                       '/Interpolate': BooleanObject(False)}.items():
        stream[NameObject(key)] = value
    return stream.flate_encode()


def _icc_color_space_proof(original_color_space, *, require_fixed=False):
    color = proof.obj(original_color_space)
    require(isinstance(color, ArrayObject) and len(color) == 2 and color[0] == '/ICCBased',
            'Original ColorSpace must be the explicit ICCBased array, never DeviceRGB fallback')
    profile = proof.obj(color[1])
    require(isinstance(profile, EncodedStreamObject) and set(profile) == {'/N','/Filter'}
            and profile.get('/N') == 3 and profile.get('/Filter') == '/FlateDecode',
            'Original ICC encoded stream/dictionary is not the proved RGB Flate profile')
    require(type(profile._data) is bytes, 'Original ICC encoded bytes are unavailable')
    raw, decoded = profile._data, profile.get_data()
    require(len(decoded) >= 128 and struct.unpack('>I', decoded[:4])[0] == len(decoded)
            and decoded[16:20] == b'RGB ' and decoded[36:40] == b'acsp',
            'Original ICC header is not a complete RGB profile')
    record = {'kind':'ICCBased', 'colorSpaceSemanticSha256':proof.fingerprint(color),
              'profileDictionary':{'/N':3,'/Filter':'/FlateDecode'},
              'profileRawStreamSha256':sha(raw), 'profileDecodedStreamSha256':sha(decoded),
              'profileRawStreamBytes':len(raw), 'profileDecodedStreamBytes':len(decoded),
              'profileStreamSemanticSha256':proof.fingerprint(profile)}
    if require_fixed:
        require(record['colorSpaceSemanticSha256'] == FIXED_COLOR_SPACE_SHA256
                and record['profileRawStreamSha256'] == FIXED_ICC_RAW_SHA256
                and record['profileDecodedStreamSha256'] == FIXED_ICC_DECODED_SHA256,
                'Original ICC differs from the fixed seven-page ColorSpace/profile bytes')
    return record


def _build_png_donor_in_memory(raw, pinned_sha, frame_emu, page_box, *, original_color_space=None):
    source = _source_png(raw, pinned_sha)
    geo = _geometry(frame_emu, page_box, source['width'], source['height'])
    color_before = (_icc_color_space_proof(original_color_space)
                    if original_color_space is not None else None)
    writer = PdfWriter()
    page = writer.add_blank_page(width=960, height=540)
    page[NameObject('/CropBox')] = RectangleObject(PAGE_BOX)
    image = _image_stream(source['rgb'], source['width'], source['height'], '/DeviceRGB')
    if original_color_space is not None:
        # Clone the original encoded ICC stream and dictionary; do not recreate,
        # decompress/recompress, calibrate or transform the source RGB pixels.
        original_color = proof.obj(original_color_space)
        cloned_profile = proof.obj(original_color[1]).clone(writer)
        cloned_color = ArrayObject([original_color[0].clone(writer), writer._add_object(cloned_profile)])
        require(_icc_color_space_proof(cloned_color) == color_before,
                'Original ColorSpace/ICC changed while cloning into in-memory donor')
        image[NameObject('/ColorSpace')] = cloned_color
    if source['alpha'] is not None:
        mask = _image_stream(source['alpha'], source['width'], source['height'], '/DeviceGray')
        image[NameObject('/SMask')] = writer._add_object(mask)
    reference = writer._add_object(image)
    page[NameObject('/Resources')] = DictionaryObject({NameObject('/XObject'):
        DictionaryObject({NameObject('/PNGImage'): reference})})
    x0, y0, x1, y1 = geo['framePt']
    num = lambda xs: [FloatObject(x) for x in xs]
    cs = ContentStream(None, None)
    cs.operations = [([], b'q'), (num([x0, y0, x1-x0, y1-y0]), b're'),
                     ([], b'W'), ([], b'n'), (num(geo['imageMatrix']), b'cm'),
                     ([NameObject('/PNGImage')], b'Do'), ([], b'Q')]
    page[NameObject('/Contents')] = writer._add_object(cs)
    target = io.BytesIO()
    writer.write(target)
    result = target.getvalue()
    verified = _verify_png_donor(PdfReader(io.BytesIO(result)), raw, pinned_sha, frame_emu, page_box,
                                 original_color_space=original_color_space)
    require(original_color_space is None or _icc_color_space_proof(original_color_space) == color_before,
            'Caller original ColorSpace/profile mutated during cloning')
    require(sha(raw) == pinned_sha, 'Original PNG changed after in-memory authoring')
    verified['donorPdfSha256'] = sha(result)
    return result, verified


def build_png_donor_in_memory(rawBytes, pinnedSHA, frameEMU, pageBox, *, originalColorSpace):
    """Return bytes/proof only; no real source donor has been authored by tests."""
    _helper_pin()
    _public_source_pin(rawBytes, pinnedSHA, frameEMU)
    _icc_color_space_proof(originalColorSpace, require_fixed=True)
    return _build_png_donor_in_memory(rawBytes, pinnedSHA, frameEMU, pageBox,
                                      original_color_space=originalColorSpace)


def _plain_image(image, width, height, color_space, allow_smask=False):
    image = proof.obj(image)
    keys = {'/Type', '/Subtype', '/Width', '/Height', '/ColorSpace', '/BitsPerComponent',
            '/Interpolate', '/Filter', '/Length'} | ({'/SMask'} if allow_smask else set())
    require(set(image).issubset(keys) and image.get('/Type') == '/XObject'
            and image.get('/Subtype') == '/Image', 'Donor image has unproved entries or is not Image')
    require(int(image.get('/Width', -1)) == width and int(image.get('/Height', -1)) == height
            and int(image.get('/BitsPerComponent', -1)) == 8
            and (color_space is None or image.get('/ColorSpace') == color_space),
            'Donor image dimensions, mode or bit depth differ')
    require(image.get('/Filter') == '/FlateDecode' and '/DecodeParms' not in image,
            'Donor image must be lossless plain Flate without predictors/transforms')
    require('/Interpolate' in image and image['/Interpolate'].value is False,
            'Donor image interpolation must be explicitly false')
    return image


def _verify_png_donor(reader, raw, pinned_sha, frame_emu, page_box, *, original_color_space=None):
    source = _source_png(raw, pinned_sha)
    geo = _geometry(frame_emu, page_box, source['width'], source['height'])
    require(not reader.is_encrypted and len(reader.pages) == 1, 'Donor must be one unencrypted page')
    catalog = proof.obj(reader.trailer['/Root'])
    require(set(catalog).issubset({'/Type', '/Pages'}) and catalog.get('/Type') == '/Catalog',
            'Donor catalog contains side effects/resources')
    page = reader.pages[0]
    require(set(page).issubset({'/Type', '/Parent', '/Resources', '/MediaBox', '/CropBox', '/Contents'}),
            'Donor page contains unproved annotations/rotation/side effects')
    require(list(map(float, page.mediabox)) == list(PAGE_BOX)
            and list(map(float, page.cropbox)) == list(PAGE_BOX), 'Donor page/crop box changed')
    resources = proof.obj(page.get('/Resources'))
    require(set(resources) == {'/XObject'}, 'Donor has fonts, forms or extra resources')
    xobjects = proof.obj(resources['/XObject'])
    require(set(xobjects) == {'/PNGImage'}, 'Donor must expose exactly the fixed Image XObject')
    expected_color = (_icc_color_space_proof(original_color_space)
                      if original_color_space is not None else None)
    image = _plain_image(xobjects['/PNGImage'], source['width'], source['height'],
                         None if expected_color else '/DeviceRGB', True)
    if expected_color:
        actual_color = _icc_color_space_proof(image.get('/ColorSpace'))
        require(actual_color == expected_color,
                'Donor original ColorSpace/ICC semantic, raw or decoded stream bytes differ')
    require(image.get_data() == source['rgb'], 'Donor RGB pixels differ from the original PNG')
    if source['alpha'] is None:
        require('/SMask' not in image, 'RGB original gained alpha')
    else:
        require('/SMask' in image, 'Original alpha was lost')
        mask = _plain_image(image['/SMask'], source['width'], source['height'], '/DeviceGray')
        require(mask.get_data() == source['alpha'], 'Donor alpha differs from the original PNG')
    try:
        ops = ContentStream(page.get_contents(), reader).operations
    except Exception as error:
        raise ValueError('Donor content is not a proved parseable operation stream') from error
    require([op for _, op in ops] == [b'q', b're', b'W', b'n', b'cm', b'Do', b'Q'],
            'Donor has additional drawing/text or lacks explicit clip')
    require(all(not args for args, op in ops if op in (b'q', b'W', b'n', b'Q'))
            and [str(x) for x in ops[5][0]] == ['/PNGImage'], 'Donor operation operands changed')
    x0, y0, x1, y1 = geo['framePt']
    for actual, expected in ((ops[1][0], [x0, y0, x1-x0, y1-y0]), (ops[4][0], geo['imageMatrix'])):
        require(len(actual) == len(expected) and all(math.isfinite(float(a)) and abs(float(a)-b) <= 1e-5
                for a, b in zip(actual, expected)), 'Donor frame/contain matrix changed')
    require(sha(raw) == pinned_sha, 'Source PNG changed during verification')
    return {'schemaVersion': 1, 'rasterOnly': True, 'vectorOnly': False,
            'sourcePngSha256Before': pinned_sha, 'sourcePngSha256After': sha(raw),
            'sourceMode': source['mode'], 'dimensions': [source['width'], source['height']],
            'rgbPixelsSha256': source['rgbSha256'], 'alphaPixelsSha256': source['alphaSha256'],
            'rgbPixelExact': True, 'alphaPixelExact': True, 'noLossyReencoding': True,
            'singleFixedImageDo': True, 'allPaintExplicitlyFrameClipped': True,
            'colorSpacePreservation':({'exactOriginalColorSpacePreserved':True,
                'noColorConversion':True, **expected_color} if expected_color else None), **geo}


def verify_png_donor(reader, rawBytes, pinnedSHA, frameEMU, pageBox, *, originalColorSpace):
    _helper_pin()
    _public_source_pin(rawBytes, pinnedSHA, frameEMU)
    _icc_color_space_proof(originalColorSpace, require_fixed=True)
    return _verify_png_donor(reader, rawBytes, pinnedSHA, frameEMU, pageBox,
                              original_color_space=originalColorSpace)


def _multiply(m, n):
    a,b,c,d,e,f = m
    aa,bb,cc,dd,ee,ff = n
    return (a*aa+c*bb, b*aa+d*bb, a*cc+c*dd, b*cc+d*dd, a*ee+c*ff+e, b*ee+d*ff+f)


def _clip_rectangles(ops, start, end):
    """Trace prefix CTM AND inherited active clips; no depth or .32 guess.

    Unknown/nonrectangular clipping is tracked as unproved until its enclosing
    Q restores a proved clip. It must not reach the target Image Do.
    """
    matrix, stack, records = (1.,0.,0.,1.,0.,0.), [], []
    clip, path, nonrect, pending = list(PAGE_BOX), [], False, False
    endings = {b'n',b'S',b's',b'f',b'f*',b'F',b'B',b'B*',b'b',b'b*'}
    for i, (args, op) in enumerate(ops[:end+1]):
        if op == b'q':
            stack.append((matrix, None if clip is None else clip[:]))
        elif op == b'Q':
            require(stack, 'Original q/Q underflow')
            matrix, clip = stack.pop()
        elif op == b'cm':
            v = tuple(map(float, args))
            require(len(v) == 6 and all(math.isfinite(x) for x in v), 'Invalid original CTM')
            matrix = _multiply(matrix, v)
        elif op == b're':
            require(len(args) == 4, 'Invalid original rectangle')
            x,y,w,h = map(float, args)
            a,b,c,d,e,f = matrix
            xx = [a*x+e, a*(x+w)+e]; yy = [d*y+f, d*(y+h)+f]
            rect = [min(xx), min(yy), max(xx), max(yy)]
            require(all(math.isfinite(v) for v in rect), 'Invalid clip geometry')
            axis = abs(b) < 1e-8 and abs(c) < 1e-8
            path.append({'operator':i, 'rectanglePt':rect, 'ctm':list(matrix), 'axisAligned':axis})
        elif op in (b'm',b'l',b'c',b'v',b'y',b'h'):
            nonrect = True
        elif op in (b'W',b'W*'):
            require(not pending, 'Repeated pending clip')
            pending = True
        elif op in endings:
            if pending:
                proved = len(path) == 1 and not nonrect and path[0]['axisAligned']
                if proved and clip is not None:
                    rect = path[0]['rectanglePt']
                    clip = [max(clip[0],rect[0]),max(clip[1],rect[1]),min(clip[2],rect[2]),min(clip[3],rect[3])]
                    require(clip[0] <= clip[2] and clip[1] <= clip[3], 'Disjoint original active clip')
                else:
                    clip = None
                if any(start <= r['operator'] <= end for r in path):
                    require(proved and op == b'n' and clip is not None,
                            'Candidate clip or inherited active clip is unproved/nonrectangular')
                    records.append({**path[0], 'effectiveClipPt':clip[:]})
            elif any(start <= r['operator'] <= end for r in path):
                raise ValueError('Candidate path is not an explicit clip')
            path, nonrect, pending = [], False, False
        elif start <= i <= end and op == b'Do':
            require(clip is not None and not path and not nonrect and not pending,
                    'Target Image Do inherits unknown clip or pending path')
    require(records, 'Original PNG span has no proved rectangular clip')
    return records


def _groups(ops):
    result, stack = [], []
    for i, (_, op) in enumerate(ops):
        if op == b'q':
            stack.append(i)
        elif op == b'Q':
            require(stack, 'Original graphics state underflow')
            first = stack.pop()
            result.append({'start': first, 'end': i, 'depth': len(stack)+1,
                           'parentStart': stack[-1] if stack else None,
                           'operationsSha256': sha(ops_bytes(ops[first:i+1]))})
    require(not stack, 'Original graphics state unbalanced')
    return result


def _qualify_original_png_span(page, reader, row, source_raw, *, require_fixed_color_space=False):
    pdf_raw = _reader_bytes(reader)
    require(sha(pdf_raw) == row['pdfSha256'], 'Original PDF bytes differ from classification')
    require(reader.pages[row['page']-1].indirect_reference == page.indirect_reference,
            'Requested page is not the classified reader page')
    require(list(map(float, page.mediabox)) == list(PAGE_BOX)
            and list(map(float, page.cropbox)) == list(PAGE_BOX)
            and int(page.get('/Rotate', 0)) == 0, 'Original page geometry changed')
    require(sha(page.get_contents().get_data()) == row['originalPdfContentDecodedSha256'],
            'Original decoded page content changed')
    pristine = PdfReader(io.BytesIO(pdf_raw)).pages[row['page']-1]
    require(proof.fingerprint(page.get('/Resources')) == proof.fingerprint(pristine.get('/Resources'))
            and proof.fingerprint(page.get('/Annots')) == proof.fingerprint(pristine.get('/Annots')),
            'Parsed reader resources/annotations were modified from original PDF bytes')
    c = row['candidate']
    require(c['method'] == 'single_complete_image_Do_sibling_between_exact_question_and_answer'
            and c['pictureIndex'] == row['diagramPictureIndex'] == 1 and len(c['groups']) == 1,
            'Not the single exact original PNG classification')
    source, ppt = row['sourceDiagram'], row['pptDiagram']
    require(source['format'] == 'PNG' and source['assetClass'] == 'raster'
            and source['mode'] in ('RGB', 'RGBA') and not ppt['crop'] and not ppt['ancestorGroupTransforms']
            and ppt['pictureIndex'] == 1 and len(ppt['variants']) == 1
            and ppt['variants'][0]['sha256'] == source['sha256'], 'PPT/MD PNG identity/crop evidence changed')
    decoded = _source_png(source_raw, source['sha256'])
    require([decoded['width'], decoded['height'], decoded['mode']] == [source['width'], source['height'], source['mode']],
            'Original PNG metadata mismatch')
    resources_before = proof.fingerprint(page.get('/Resources'))
    try:
        cs, fonts, glyphs, _ = proof.page_model(page, reader)
    except Exception as error:
        raise ValueError('Original page is not a proved parseable native operation stream') from error
    ops = cs.operations
    start, end = c['candidateInclusiveSpan']
    require(type(start) is int and type(end) is int and 0 <= start < end < len(ops), 'Invalid candidate range')
    groups = _groups(ops)
    actual = next((g for g in groups if g['start'] == start and g['end'] == end), None)
    expected = c['groups'][0]
    require(actual and all(actual[k] == expected[k] for k in ('start', 'end', 'depth', 'parentStart', 'operationsSha256')),
            'Original PNG q/Q sibling changed')
    require(actual['depth'] == c['depth'] and actual['parentStart'] == c['parentStart'], 'Candidate parent/depth differs')
    for label, boundary, before in (('questionGroup', start-1, True), ('answerGroup', end+1, False)):
        expected_group = c[label]
        got = next((g for g in groups if g['start'] == expected_group['start'] and g['end'] == expected_group['end']), None)
        require(got and got['depth'] == actual['depth'] and got['parentStart'] == actual['parentStart']
                and got['operationsSha256'] == expected_group['operationsSha256']
                and got['end' if before else 'start'] == boundary, 'Question/answer exact sibling boundary changed')
        require(''.join(g['char'] for g in glyphs if got['start'] <= g['op'] <= got['end']) == expected_group['nativeGlyphText'],
                'Question/answer native text differs')
    removed = [g for g in glyphs if start <= g['op'] <= end]
    require(not removed and expected['nativeGlyphText'] == '', 'PNG span contains native glyphs/formulas')
    allowed = {b'q', b'Q', b're', b'W', b'W*', b'n', b'cm', b'RG', b'rg', b'gs', b'Do'}
    target = ops[start:end+1]
    require(all(op in allowed for _, op in target), 'PNG span has text, path paint, marked content or external side effect')
    calls = [{'index': i, 'args': [str(a) for a in args]} for i, (args, op) in enumerate(ops) if start <= i <= end and op == b'Do']
    require(len(calls) == 1 and calls == expected['xobjects'] and len(calls[0]['args']) == 1,
            'Candidate must contain exactly the pinned Image Do')
    resources = proof.obj(page['/Resources'])
    for args, op in target:
        if op == b'gs':
            require(len(args) == 1, 'Invalid original graphics state selection')
            gs = proof.obj(proof.obj(resources.get('/ExtGState', {}))[args[0]])
            require(set(gs).issubset({'/ca','/CA','/BM'}) and all(float(gs[k]) == 1 for k in ('/ca','/CA') if k in gs)
                    and gs.get('/BM', '/Normal') == '/Normal', 'PNG span graphics state has unproved effects')
    image_name = calls[0]['args'][0]
    image = proof.obj(proof.obj(resources['/XObject'])[image_name])
    require(image.get('/Subtype') == '/Image' and image.get('/Type') == '/XObject'
            and not any(k in image for k in ('/Decode','/ImageMask','/Mask','/SMask','/Alternates','/OPI','/OC')),
            'Original Do is not a plain RGB image or has unproved effects')
    require(int(image.get('/Width',-1)) == decoded['width'] and int(image.get('/Height',-1)) == decoded['height']
            and int(image.get('/BitsPerComponent',-1)) == 8 and decoded['alpha'] is None,
            'Original PDF image dimensions/alpha do not match classified RGB original')
    color = proof.obj(image.get('/ColorSpace'))
    if color == '/DeviceRGB' and not require_fixed_color_space:
        # Private synthetic tests only. Every real public seven-page route
        # requires its exact original ICC stream, never a DeviceRGB fallback.
        color_proof = {'kind':'DeviceRGB', 'syntheticFixtureOnly':True}
    else:
        color_proof = _icc_color_space_proof(color, require_fixed=require_fixed_color_space)
    require(image.get_data() == decoded['rgb'], 'Original PDF Image pixels differ from original PNG')
    retained = [{k:v for k,v in g.items() if k != 'op'} for g in glyphs if not start <= g['op'] <= end]
    modified = ContentStream(None, None)
    modified.operations = ops[:start] + ops[end+1:]
    got, _ = proof.glyph_model(modified, fonts)
    require([{k:v for k,v in g.items() if k != 'op'} for g in got] == retained,
            'Removing the exact PNG sibling changed outside native glyph bytes/font state')
    outside = ops_bytes(ops[:start] + ops[end+1:])
    require(modified.get_data() == outside and proof.fingerprint(page['/Resources']) == resources_before,
            'Non-target operations or resources changed during qualification')
    rects = _clip_rectangles(ops, start, end)
    rect_pt = [r['effectiveClipPt'] for r in rects]
    rect_px = [[x0*4/3, (540-y1)*4/3, x1*4/3, (540-y0)*4/3] for x0,y0,x1,y1 in rect_pt]
    info = {'schemaVersion':1, 'rasterOnly':True, 'vectorOnly':False,
            'candidateInclusiveSpan':[start,end], 'spanInclusive':[start,end],
            'exactDirectSiblingGroups':[actual], 'removedNativeText':'',
            'outsideNativeGlyphRecordsSha256':sha(canonical(retained)),
            'preservedOutsideOperationsSha256':sha(outside), 'retainedGlyphCount':len(retained),
            'originalResourcesSemanticSha256':resources_before,
            'oldClipRectanglesPt':rect_pt, 'oldClipRectanglesPagePx':rect_px,
            'originalClipCtmRecords':rects,
            'originalImageResourceProof':{'name':image_name, 'subtype':'/Image',
                'semanticSha256':proof.fingerprint(image), 'rgbPixelExact':True,
                'rgbPixelsSha256':decoded['rgbSha256'], 'pngSha256':source['sha256'],
                'sourceMode':decoded['mode'], 'dimensions':[decoded['width'],decoded['height']],
                'originalColorSpaceProof':color_proof},
            'originalPdfSha256':row['pdfSha256'],
            'originalPdfContentDecodedSha256':row['originalPdfContentDecodedSha256'],
            'classificationSha256':CLASSIFICATION_SHA256, 'probeSha256':PROBE_SHA256,
            'visualInspectionPerformed':False, 'publicationApproved':False}
    return modified, info, retained


def qualify_original_png_span(pageObj, reader, mappingRow):
    """Read-only qualification/removal simulation, exact seven-page scope only."""
    _helper_pin()
    key = (mappingRow.get('courseId'), mappingRow.get('lessonNo'), mappingRow.get('page'))
    require(key in FIXED_ROWS and sha(canonical(mappingRow)) == FIXED_ROWS[key][0],
            'Classification row is outside the seven pinned originals or has changed')
    source = mappingRow['sourceDiagram']
    raw = Path(source['path']).read_bytes()
    ppt_raw = Path(mappingRow['pptDiagram']['variants'][0]['extractedPath']).read_bytes()
    require(raw == ppt_raw and sha(raw) == FIXED_ROWS[key][1]
            and tuple(mappingRow['pptDiagram']['frameEMU']) == FIXED_ROWS[key][2],
            'MD/PPT original PNG bytes or EMU frame changed')
    result = _qualify_original_png_span(pageObj, reader, mappingRow, raw, require_fixed_color_space=True)
    require(Path(source['path']).read_bytes() == raw
            and Path(mappingRow['pptDiagram']['variants'][0]['extractedPath']).read_bytes() == ppt_raw,
            'Original PNG changed during read-only qualification')
    return result
