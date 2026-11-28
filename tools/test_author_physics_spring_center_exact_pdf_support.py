"""Pure/BytesIO only; never run the author or read the actual source/PPT stage."""
import ast, importlib.util, io
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, FloatObject, NumberObject, ByteStringObject
HERE=Path(__file__).absolute().parent
def imported(name,file):
    s=importlib.util.spec_from_file_location(name,HERE/file);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m=imported('exact_author','author_physics_spring_center_exact_pdf_support.py');base=imported('frozen_base','author_physics_spring_center_static_support_v5.py');precision=imported('exact_float','physics_pdf_roundtrip_float_support.py')
n=0
def yes(v):
    global n
    assert v;n+=1
ops=[([FloatObject(0.123456789123),FloatObject(-0.0),NumberObject(7)],b'cm'),([ByteStringObject(b'\x00\xffCID')],b'Tj')]
original=m.exact_operations(base,ops);wrapped=precision.wrap_target_operation_floats(ops);yes(m.exact_operations(base,wrapped)==original);yes(wrapped[0][0][2] is ops[0][0][2] and wrapped[1][0][0] is ops[1][0][0]);yes(m.number_ledger(ops)[1][2]=='-0x0.0p+0')
stream=ContentStream(None,None);stream.operations=wrapped;parsed=ContentStream(None,None);parsed.set_data(stream.get_data());yes(m.exact_operations(base,parsed.operations)==original)
default=ContentStream(None,None);default.operations=ops;rounded=ContentStream(None,None);rounded.set_data(default.get_data());yes(m.exact_operations(base,rounded.operations)!=original)
yes(m.number_ledger([FloatObject(1.0)])!=m.number_ledger([NumberObject(1)]));yes(m.number_ledger([FloatObject(0.0)])!=m.number_ledger([FloatObject(-0.0)]))
source=PdfWriter();source.add_blank_page(width=100,height=100);b=io.BytesIO();source.write(b);reader=PdfReader(io.BytesIO(b.getvalue()));writer=PdfWriter();writer.clone_document_from_reader(reader)
dest=ContentStream(None,writer);dest.operations=precision.wrap_target_operation_floats(ops);writer.pages[0].replace_contents(dest);out=io.BytesIO();writer.write(out);saved=PdfReader(io.BytesIO(out.getvalue()));yes(m.exact_operations(base,ContentStream(saved.pages[0].get_contents(),saved).operations)==original)
yes(m.OUT.name=='static-pdf-exact-numbers-attempt-001');yes(m.V5_SHA=='b07cd8b5dd3566c500f78e98c77b5f5d913d96739b1c9310de6670d81c2eba78')
for name in ['author_physics_spring_center_exact_pdf_support.py','test_author_physics_spring_center_exact_pdf_support.py']:ast.parse((HERE/name).read_text(encoding='utf-8'))
print(f'{n} pure/BytesIO assertions + 2 AST passed; actual author/source/PPT reads: 0')
