"""Unused pure support for exact finite FloatObject serialization, no author CLI.

Installed pypdf6.10.0 FloatObject.write_to_stream uses myrepr(), which rounds
unchanged existing operands. This subclass uses built-in repr(float(value)),
then Decimal ordinary notation. No global precision change or monkeypatch.
Call only on a separately authorised target ContentStream operation tree.
"""
from decimal import Decimal
import math
from pypdf.generic import ArrayObject, DictionaryObject, FloatObject

def decimal_roundtrip_token(value):
    """ASCII ordinary decimal, preserving finite binary float and float syntax."""
    if not isinstance(value,FloatObject):
        raise TypeError('Only existing pypdf FloatObject values may be wrapped')
    number=float(value)
    if not math.isfinite(number):
        raise ValueError('NaN and infinity are not valid PDF numeric operands')
    # FloatObject.__repr__ itself is deliberately NOT used.
    token=format(Decimal(repr(number)),'f')
    if '.' not in token:
        token+='.0'  # Root-authorised narrow lexical FloatObject preservation.
    if 'e' in token.lower() or float(token)!=number:
        raise ValueError('Ordinary-decimal exact float roundtrip failed')
    return token.encode('ascii')

class RoundTripFloatObject(FloatObject):
    def __new__(cls,value):
        decimal_roundtrip_token(value)  # Reject before FloatObject's fallback.
        return float.__new__(cls,float(value))

    def write_to_stream(self,stream,encryption_key=None):
        # Like current pypdf, this numeric token has no encryption operation.
        stream.write(decimal_roundtrip_token(self))

def _wrap(value):
    if isinstance(value,FloatObject):
        return RoundTripFloatObject(value)
    if type(value) in (list,ArrayObject):
        return type(value)(_wrap(x) for x in value)
    if type(value) is tuple:
        return tuple(_wrap(x) for x in value)
    if type(value) in (dict,DictionaryObject):
        result=type(value)()
        for key,item in value.items():
            result[key]=_wrap(item)  # Original keys and all non-float leaves.
        return result
    return value

def wrap_target_operation_floats(operations):
    """New RAM container tree, only FloatObject leaves replaced; never mutates.

    This is not a source/scope/authorisation gate. The caller must separately
    select only approved target pages and revalidate complete resources/media,
    non-target raw streams and exact saved/reparsed operations. No file IO,
    PDF writer, rendering, approval, source-ready or publication is supplied.
    """
    if type(operations) is not list:
        raise TypeError('Expected pypdf target operations list')
    for item in operations:
        if not isinstance(item,(list,tuple)) or len(item)!=2 or not isinstance(item[1],bytes) or not item[1]:
            raise ValueError('Expected unchanged operands/opcode pairs')
        item[1].decode('ascii','strict')
    return _wrap(operations)

if __name__=='__main__':
    raise SystemExit('SUPPORT ONLY: no author CLI, no PDF write or source readiness.')
