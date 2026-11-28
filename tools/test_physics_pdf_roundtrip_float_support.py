"""Pure RAM/BytesIO fixtures. No source PDF, backup, candidate or file writes."""
import importlib.util
from io import BytesIO
import math
from pathlib import Path
import unittest
from pypdf.generic import ArrayObject, ByteStringObject, ContentStream, DecodedStreamObject, DictionaryObject, FloatObject, NameObject, NumberObject, TextStringObject
from pypdf.generic import _base

ORIGINAL_WRITER=FloatObject.write_to_stream
ORIGINAL_PRECISION=_base.FLOAT_WRITE_PRECISION

s=importlib.util.spec_from_file_location('exact_pdf_float_support',Path(__file__).with_name('physics_pdf_roundtrip_float_support.py'))
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)

def serialize_number(v):
    b=BytesIO();v.write_to_stream(b);return b.getvalue()

def parse_stream(b):
    s=DecodedStreamObject();s.set_data(b);return ContentStream(s,None).operations

def ram_roundtrip(ops):
    s=ContentStream(None,None);s.operations=m.wrap_target_operation_floats(ops)
    return parse_stream(s.get_data()),s.get_data()

class ExactFloatTests(unittest.TestCase):
    def test_no_global_precision_change_or_monkeypatch(self):
        m.wrap_target_operation_floats([([FloatObject('0.123975001')],b'w')])
        self.assertIs(FloatObject.write_to_stream,ORIGINAL_WRITER)
        self.assertEqual(_base.FLOAT_WRITE_PRECISION,ORIGINAL_PRECISION)
        self.assertEqual(serialize_number(FloatObject('0.123975001')),b'0.123975')

    def test_actual_pypdf_loss_reproduced_and_subclass_exact(self):
        v=FloatObject('0.123975001')
        self.assertEqual(serialize_number(v),b'0.123975')
        self.assertEqual(m.decimal_roundtrip_token(v),b'0.123975001')
        self.assertEqual(serialize_number(m.RoundTripFloatObject(v)),b'0.123975001')

    def test_four_actual_failure_first_values(self):
        values=['0.123975001','-0.143462017','0.165299997','-0.165299997']
        for value in values:
            with self.subTest(value=value):
                original=FloatObject(value);parsed=parse_stream(m.decimal_roundtrip_token(original)+b' w\n')[0][0][0]
                self.assertIs(type(parsed),FloatObject)
                self.assertEqual(float(parsed).hex(),float(original).hex())

    def test_all_observed_failure_value_families(self):
        values=['0.123975001','-0.143462017','0.143462017','0.129116014','-0.129116014','-0.100423001','0.109589003','-0.109589003','0.119552001','-0.149440005','-0.139477015','-0.167372003','-0.153425023','-0.125528991','-0.146450013','-0.160399005','-0.111581996','0.167372003','0.160399005','0.165299997','-0.165299997','0.144637987','-0.144637987','0.103312999']
        for value in values:
            with self.subTest(value=value):
                old=[([FloatObject(value),NumberObject(7)],b'm')];after,_=ram_roundtrip(old)
                self.assertEqual(after,old)
                self.assertEqual(float(after[0][0][0]).hex(),float(old[0][0][0]).hex())

    def test_scientific_expand_and_float_type_not_integer(self):
        values=[1e20,-1e20,1e-20,-1e-20,1.0,-2.0,1e100]
        for value in values:
            with self.subTest(value=value):
                v=FloatObject(value);token=m.decimal_roundtrip_token(v)
                self.assertNotIn(b'e',token.lower());self.assertIn(b'.',token)
                parsed=parse_stream(token+b' w')[0][0][0]
                self.assertIs(type(parsed),FloatObject);self.assertEqual(float(parsed).hex(),float(v).hex())
        self.assertEqual(m.decimal_roundtrip_token(FloatObject(1e20)),b'100000000000000000000.0')

    def test_extreme_finite_values(self):
        values=[float.fromhex('0x1.fffffffffffffp+1023'),float.fromhex('0x0.0000000000001p-1022'),float.fromhex('0x1.0000000000000p-1022'),-float.fromhex('0x0.0000000000001p-1022')]
        for value in values:
            with self.subTest(value=value):
                old=[([FloatObject(value)],b'w')];after,raw=ram_roundtrip(old)
                self.assertEqual(after,old);self.assertEqual(float(after[0][0][0]).hex(),value.hex())
                self.assertNotIn(b'e',raw.lower())

    def test_positive_negative_zero_sign_and_tokens(self):
        for value,token in [(0.0,b'0.0'),(-0.0,b'-0.0')]:
            v=FloatObject(value);self.assertEqual(m.decimal_roundtrip_token(v),token)
            after,_=ram_roundtrip([([v],b'w')]);self.assertEqual(math.copysign(1,float(after[0][0][0])),math.copysign(1,value))

    def test_nan_inf_reject_before_pypdf_fallback(self):
        for value in [float('nan'),float('inf'),float('-inf')]:
            with self.subTest(value=value),self.assertRaises(ValueError):m.RoundTripFloatObject(FloatObject(value))
        with self.assertRaises(ValueError):m.wrap_target_operation_floats([([FloatObject('inf')],b'w')])

    def test_only_existing_floatobject_constructor(self):
        for value in [1,1.25,'1.25',NumberObject(2),b'1.25',None]:
            with self.subTest(value=value),self.assertRaises(TypeError):m.RoundTripFloatObject(value)

    def test_recursive_typed_containers_and_unchanged_leaf_identity(self):
        number=NumberObject(9);name=NameObject('/F20');string=TextStringObject('unchanged²');cid=ByteStringObject(bytes.fromhex('0073'));raw=b'raw';opcode=b'TJ';key=NameObject('/X')
        d=DictionaryObject();d[key]=ArrayObject([FloatObject('0.123975001'),number,string,cid])
        src=[([d,(FloatObject('-0.143462017'),name,raw)],opcode)]
        out=m.wrap_target_operation_floats(src)
        self.assertIsNot(out,src);self.assertIs(type(out[0]),tuple);self.assertIs(type(out[0][0][0]),DictionaryObject)
        arr=out[0][0][0][key];self.assertIs(type(arr),ArrayObject);self.assertIs(type(arr[0]),m.RoundTripFloatObject)
        self.assertIs(arr[1],number);self.assertIs(arr[2],string);self.assertIs(arr[3],cid)
        self.assertIs(next(iter(out[0][0][0])),key);self.assertIs(out[0][0][1][1],name);self.assertIs(out[0][0][1][2],raw);self.assertIs(out[0][1],opcode)
        self.assertIs(type(src[0][0][0][key][0]),FloatObject)

    def test_non_float_plain_leaves_not_coerced(self):
        leaves=[NumberObject(4),NameObject('/A'),TextStringObject('text'),ByteStringObject(b'\x00\x73'),b'op',1,1.2,True,None]
        out=m._wrap(leaves)
        for old,new in zip(leaves,out):self.assertIs(old,new)

    def test_strict_contentstream_full_operations_roundtrip(self):
        old=parse_stream(b'BT /F20 24 Tf 1 0 0 -1 657.25 15358 Tm <00730017001502700018> Tj ET\n0.123975001 -0.143462017 .165299997 -.165299997 1e+0 w\n'.replace(b'1e+0',b'1.0'))
        after,_=ram_roundtrip(old);self.assertEqual(after,old)
        self.assertEqual(after[3][0][0].original_bytes,old[3][0][0].original_bytes)

    def test_ops_shape_invalid_reject(self):
        for value in [(),{},[([FloatObject(1.2)],'w')],[([FloatObject(1.2)],b'')],[(1,2,3)]]:
            with self.subTest(value=value),self.assertRaises((TypeError,ValueError)):m.wrap_target_operation_floats(value)

if __name__=='__main__':unittest.main(verbosity=2)
