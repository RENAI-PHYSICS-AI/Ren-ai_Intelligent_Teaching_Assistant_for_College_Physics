"""Small read-only diagnostic for entity and PDF cover text synchronization."""
import json
import re
from pathlib import Path
from pypdf import PdfReader
from pypdf._cmap import get_encoding
from pypdf.generic import ContentStream

data=json.loads(Path('tmp/physics_complete_20261018/completion_inputs.json').read_text(encoding='utf-8'))
keys=[]
for lesson in data['lessons']:
    if any(any(re.search(r'&(?:gt|lt|amp|quot|apos|nbsp);',p[k]) for k in ('speech','question','cue')) for p in lesson['pages']):
        keys.append(f'{lesson["course"]}:{lesson["lessonNo"]}')
print('ENTITIES=' + ','.join(keys))
lesson=next(l for l in data['lessons'] if l['course']=='大学物理2' and l['lessonNo']==1)
reader=PdfReader(Path(lesson['sourceDirectory'])/'lesson.pdf')
page=reader.pages[0]
maps={font:get_encoding(page['/Resources']['/Font'][font]) for font in page['/Resources']['/Font']}
print('FONTS', [(key, value[0]) for key,value in maps.items()])
font=None
for operands,operator in ContentStream(page.get_contents(),reader).operations:
    if operator==b'Tf':
        font=operands[0]
    if operator in (b'Tj',b'TJ'):
        if operator==b'Tj':
            item=operands[0]
            raw=item if isinstance(item,bytes) else item.original_bytes
            encoding,cmap=maps[font]
            coded=raw.decode(encoding)
            actual=''.join(cmap.get(char,char) for char in coded)
            if len(actual)>5:
                print(font,repr(raw),repr(coded),repr(actual),str(list(cmap.items())[:5]))
print('EXTRACTED',repr(page.extract_text()))
