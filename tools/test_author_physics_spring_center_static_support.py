"""Pure/BytesIO only. Never calls prepare/assemble, reads actual sources, or writes files."""
import ast, copy, hashlib, importlib.util, io
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, NumberObject, FloatObject, ByteStringObject

HERE=Path(__file__).absolute().parent
spec=importlib.util.spec_from_file_location('unused_static_support',HERE/'author_physics_spring_center_static_support.py')
m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
count=0
def yes(v):
    global count
    assert v; count+=1
def rejects(fn):
    global count
    try: fn()
    except (ValueError,KeyError,IndexError,TypeError): count+=1; return
    raise AssertionError('expected strict rejection')
def geometry(b,token,dy=18):
    at=b.index(token); return {'rawSvgSha256':m.sha(b),'pointsAttributeByteSpanExclusive':[at,at+len(token)],'pointsRaw':token.decode(),'pointsRawSha256':m.sha(token),'outsidePointsRawSha256':m.sha(b[:at]+b[at+len(token):]),'requiredUniformDeltaY':dy}
token=b'1,2 3.00,4.20 5,-2 7,8'
yes(m.translate_points(token,18)==b'1,20 3.00,22.20 5,16 7,26')
yes(m.translate_points(token,55)==b'1,57 3.00,59.20 5,53 7,63')
for bad in [0,14,14.5,19,56,None]: rejects(lambda bad=bad:m.translate_points(token,bad))
for bad in [b'1,2',b'1,2 3,4 5,6 7,8 script',b'1e2,2 3,4 5,6 7,8',b'1;2 3,4 5,6 7,8']:
    rejects(lambda bad=bad:m.translate_points(bad,18))
b=b'<svg xmlns="http://www.w3.org/2000/svg"><polyline stroke="cyan" points="'+token+b'"/><rect y="100"/></svg>'
g=geometry(b,token); out=m.patch_svg(b,g); yes(out==b.replace(token,m.translate_points(token,18))); yes(out.endswith(b'<rect y="100"/></svg>'))
for key,value in [('rawSvgSha256','0'*64),('pointsRawSha256','0'*64),('outsidePointsRawSha256','0'*64),('pointsAttributeByteSpanExclusive',[1,9]),('pointsRaw','different')]:
    bad={**g,key:value};rejects(lambda bad=bad:m.patch_svg(b,bad))
double=b.replace(b'</svg>',b'<polyline points="'+token+b'"/></svg>'); rejects(lambda:m.patch_svg(double,geometry(double,token)))
rows=[{'key':k,'page':p} for k,ps in m.SCOPE.items() for p in ps];yes(m.validate_scope(rows) is None)
for bad in [rows[:-1],rows+[rows[0]],[{**r,'page':30} if i==0 else r for i,r in enumerate(rows)],list(reversed(rows))]: rejects(lambda bad=bad:m.validate_scope(bad))
before=[([NumberObject(1),NumberObject(2)],b'm'),([NumberObject(3),NumberObject(4)],b'l'),([],b'S'),([ByteStringObject(b'original-native')],b'Tj')]
row={'page':1,'md':{'requiredUniformDeltaY':18},'pdf':{'lookupUnique':True,'matches':[{'owner':'page:1','sharedFormHasMultipleInvocations':False,'firstPointOperation':0,'pointCount':2,'pointOperands':[[1,2],[3,4]],'paintOperation':2}]}}
after=m.modify_ops(before,row);yes(float(after[0][0][1])==20 and float(after[1][0][1])==22);yes(before[0][0][1]==2 and m.operations(after[2:])==m.operations(before[2:]))
for mutate in [lambda r:r['pdf'].update(lookupUnique=False),lambda r:r['pdf']['matches'][0].update(owner='form:2'),lambda r:r['pdf']['matches'][0].update(sharedFormHasMultipleInvocations=True),lambda r:r['pdf']['matches'][0].update(pointCount=3),lambda r:r['pdf']['matches'][0].update(firstPointOperation=1)]:
    bad=copy.deepcopy(row);mutate(bad);rejects(lambda bad=bad:m.modify_ops(before,bad))
bad=copy.deepcopy(before);bad[1]=([NumberObject(3),NumberObject(4)],b'c');rejects(lambda:m.modify_ops(bad,row))
yes(m.sem(ByteStringObject(b'abc'))!=m.sem(ByteStringObject(b'abd')))
# ContentStream parsing can normalize bytes. The pre-parse decoded stream must not be called reencoded/raw-identical.
raw=b'1  2 m\n3 4 l\nS\n'
cs=ContentStream(None,None);cs.set_data(raw);yes(cs.get_data()==raw);ops=cs.operations;yes(cs.get_data()!=raw);yes(m.operations(ops)==[[[1,2],'m'],[[3,4],'l'],[[],'S']])
writer=PdfWriter();page=writer.add_blank_page(width=100,height=100);stream=ContentStream(None,writer);stream.set_data(raw);page.replace_contents(stream);packed=io.BytesIO();writer.write(packed);reader=PdfReader(io.BytesIO(packed.getvalue()));yes(reader.pages[0].get_contents().get_data()==raw)
for filename in ['author_physics_spring_center_static_support.py','test_author_physics_spring_center_static_support.py']:ast.parse((HERE/filename).read_text(encoding='utf-8'))
print(f'{count} pure/BytesIO assertions + 2 AST checks passed; actual author/prepare/assemble calls: 0')
