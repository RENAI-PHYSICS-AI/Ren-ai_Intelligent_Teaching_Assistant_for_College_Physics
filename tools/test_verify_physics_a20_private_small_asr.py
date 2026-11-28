"""Pure/AST/MemoryFS checks only; never run model, decoder, Node gate or production I/O."""
import argparse
import ast
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path, PureWindowsPath
import stat
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
TOOLS = Path(__file__).resolve().parent
def load(name, file):
    spec = importlib.util.spec_from_file_location(name, TOOLS / file)
    obj = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(obj)
    return obj
m = load('a20_private_small_under_test', 'verify_physics_a20_private_small_asr.py')
old = load('frozen_small_under_test', 'verify_physics_course_small_asr.py')
NEW_TREE = ast.parse((TOOLS / 'verify_physics_a20_private_small_asr.py').read_text(encoding='utf-8'))
OLD_TREE = ast.parse((TOOLS / 'verify_physics_course_small_asr.py').read_text(encoding='utf-8'))
EXPECTED_IDS = ('p03-01','p04-02','p05-02','p06-02','p07-02','p09-01','p12-02',
                'p13-01','p14-01','p17-01','p18-01','p18-02','p18-03','p19-01',
                'p20-01','p21-01','p22-01','p22-02','p23-03','p31-01')
def function(tree, name):
    return next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
def canonical(node):
    return ast.dump(node, include_attributes=False)
def request(**overrides):
    d = dict(root=m.FIXED_ROOT, course='dawua', lesson=20, ids=list(EXPECTED_IDS), coverage_only=False)
    d.update(overrides)
    return SimpleNamespace(**d)

class MemoryPath:
    """Small RAM-only path/identity fixture; no file method reaches the OS."""
    nodes = {}
    aliases = {}
    def __init__(self, value):
        self.value = value.value if isinstance(value, MemoryPath) else PureWindowsPath(str(value))
    def __str__(self): return str(self.value)
    def __hash__(self): return hash(self.value)
    def __eq__(self, other):
        return isinstance(other, MemoryPath) and self.value == other.value
    def __truediv__(self, value): return MemoryPath(self.value / value)
    @property
    def name(self): return self.value.name
    @property
    def parent(self): return MemoryPath(self.value.parent)
    def resolve(self, strict=False):
        resolved = MemoryPath(self.aliases.get(str(self), str(self)))
        if strict and str(resolved) not in self.nodes:
            raise FileNotFoundError(str(self))
        return resolved
    def exists(self): return str(self) in self.nodes
    def is_symlink(self): return bool(self.nodes.get(str(self), {}).get('symlink', False))
    def lstat(self):
        data = self.nodes[str(self)]
        return SimpleNamespace(st_dev=1, st_ino=data['ino'], st_nlink=data.get('nlink', 1),
                               st_mode=data.get('mode', stat.S_IFDIR | 0o700),
                               st_size=data.get('bytes', 0), st_file_attributes=data.get('attrs', 0))
    @classmethod
    def directory(cls, path, inode):
        cls.nodes[str(path)] = dict(ino=inode)

class PreservedOriginalTests(unittest.TestCase):
    def test_original_exact_sha(self):
        self.assertEqual(hashlib.sha256((TOOLS/'verify_physics_course_small_asr.py').read_bytes()).hexdigest(),
                         m.FROZEN_ORIGINAL_SHA256)
    def test_node_gate_and_all_recognition_settings_unchanged(self):
        for key in ('NODE_GATE','REPO','REVISION','BASE_REVISION','FILES','SETTINGS','COURSES','CORE_NAMES'):
            self.assertEqual(getattr(m,key), getattr(old,key), key)
    def test_original_readonly_and_offline_functions_ast_unchanged(self):
        names = ('require','sha','read_json','private_file','write_exclusive','validate_selection',
                 'load_binding','audit_inputs','reject_existing_ids','verify_model',
                 'verify_base_provenance','install_offline_guard','snapshot')
        for name in names:
            with self.subTest(name=name):
                self.assertEqual(canonical(function(NEW_TREE,name)),canonical(function(OLD_TREE,name)))
    def test_whisper_constructor_and_transcribe_ast_unchanged(self):
        def calls(tree, name):
            return [canonical(n) for n in ast.walk(function(tree,'run')) if isinstance(n,ast.Call)
                    and ((isinstance(n.func,ast.Name) and n.func.id==name)
                    or (isinstance(n.func,ast.Attribute) and n.func.attr==name))]
        self.assertEqual(calls(NEW_TREE,'WhisperModel'),calls(OLD_TREE,'WhisperModel'))
        self.assertEqual(calls(NEW_TREE,'transcribe'),calls(OLD_TREE,'transcribe'))
        constructor = next(n for n in ast.walk(function(NEW_TREE,'run')) if isinstance(n,ast.Call)
                           and isinstance(n.func,ast.Name) and n.func.id=='WhisperModel')
        self.assertEqual({k.arg:ast.literal_eval(k.value) for k in constructor.keywords},
                         dict(device='cpu',compute_type='int8',cpu_threads=4,num_workers=1,local_files_only=True))
    def test_decoder_subprocess_ast_unchanged(self):
        def decoders(tree):
            return [canonical(n) for n in ast.walk(function(tree,'run')) if isinstance(n,ast.Call)
                    and isinstance(n.func,ast.Attribute) and n.func.attr=='run']
        self.assertEqual(decoders(NEW_TREE),decoders(OLD_TREE))
    def test_no_heavy_import_at_module_scope(self):
        for node in NEW_TREE.body:
            if isinstance(node,(ast.Import,ast.ImportFrom)):
                names = [a.name for a in node.names] if isinstance(node,ast.Import) else [node.module]
                self.assertFalse(any(n and n.split('.')[0] in ('numpy','faster_whisper','ctranslate2','requests','urllib') for n in names))
    def test_only_exclusive_fresh_directory_creation(self):
        calls=[n for n in ast.walk(function(NEW_TREE,'run')) if isinstance(n,ast.Call)
               and isinstance(n.func,ast.Attribute) and n.func.attr=='mkdir']
        self.assertEqual(len(calls),1)
        self.assertEqual({k.arg:ast.literal_eval(k.value) for k in calls[0].keywords},
                         dict(parents=False,exist_ok=False))
    def test_only_execute_argument_exposed(self):
        adds=[n for n in ast.walk(function(NEW_TREE,'main')) if isinstance(n,ast.Call)
              and isinstance(n.func,ast.Attribute) and n.func.attr=='add_argument']
        self.assertEqual([ast.literal_eval(n.args[0]) for n in adds],['--execute'])
    def test_original_output_duplicate_namespace_is_explicitly_checked(self):
        text=ast.get_source_segment((TOOLS/'verify_physics_a20_private_small_asr.py').read_text(encoding='utf-8'),
                                    function(NEW_TREE,'run'))
        self.assertIn("original_output.exists()",text)
        self.assertIn("original_output.is_symlink()",text)
    def test_no_recognition_via_default_main(self):
        with patch.object(m,'run',side_effect=AssertionError('must not run')),contextlib.redirect_stdout(io.StringIO()) as out:
            m.main([])
        result=json.loads(out.getvalue())
        self.assertFalse(result['recognitionStarted'])
        self.assertFalse(result['privateOutputCreated'])
        self.assertFalse(result['formalAsrReviewPassed'])
        self.assertEqual(result['requestedIds'],list(EXPECTED_IDS))
    def test_execute_only_constructs_exact_request_with_mocked_run(self):
        with patch.object(m,'run') as run:
            m.main(['--execute'])
        m.validate_fixed_request(run.call_args.args[0])

class FixedSelectionTests(unittest.TestCase):
    def test_exact_twenty(self):
        self.assertEqual(m.FIXED_IDS,EXPECTED_IDS)
        self.assertEqual(len(set(m.FIXED_IDS)),20)
        m.validate_fixed_request(request())
    def test_foreign_selectors_and_cli_flags_rejected(self):
        bad=[dict(course='dawub'),dict(lesson=19),dict(coverage_only=True),dict(ids=[]),
             dict(ids=list(EXPECTED_IDS[:-1])),dict(ids=list(EXPECTED_IDS)+['p31-02']),
             dict(ids=list(reversed(EXPECTED_IDS))),dict(ids=list(EXPECTED_IDS[:-1])+['../p31-01']),
             dict(ids=list(EXPECTED_IDS[:-1])+[EXPECTED_IDS[0]]),dict(ids=None),
             dict(root=m.WORKSPACE/'tmp/physics_teacher_voice_full_2ab_layout_20261024')]
        for data in bad:
            with self.subTest(data=data),self.assertRaises((RuntimeError,TypeError)):
                m.validate_fixed_request(request(**data))
        for flag in ('--output','--root','--ids','--course','--lesson','--coverage-only','--download-model','--threads'):
            with self.subTest(flag=flag),patch.object(m,'run',side_effect=AssertionError('must not run')),contextlib.redirect_stderr(io.StringIO()),self.assertRaises(SystemExit):
                m.main([flag,'anything'])

class NativeIdentityTests(unittest.TestCase):
    def setUp(self):
        MemoryPath.nodes={};MemoryPath.aliases={}
        self.file=MemoryPath('D:/private/fixture.wav')
        MemoryPath.nodes[str(self.file)]=dict(ino=7,mode=stat.S_IFREG|0o600,bytes=123)
    def test_regular_native_identity(self):
        with patch.object(m,'Path',side_effect=lambda x:MemoryPath(x)):
            actual=m.native_identity(self.file)
        self.assertEqual(actual['ino'],7)
        self.assertEqual(actual['bytes'],123)
    def test_native_final_link_or_type_rejected(self):
        for field,value in (('symlink',True),('attrs',0x400),('nlink',2),('mode',stat.S_IFDIR)):
            MemoryPath.nodes[str(self.file)]=dict(ino=7,mode=stat.S_IFREG|0o600,bytes=123,**{field:value}) if field!='mode' else dict(ino=7,mode=value)
            with self.subTest(field=field),patch.object(m,'Path',side_effect=lambda x:MemoryPath(x)),self.assertRaises(RuntimeError):
                m.native_identity(self.file)
    def test_double_lstat_inode_change_rejected(self):
        states=[SimpleNamespace(st_dev=1,st_ino=i,st_nlink=1,st_mode=stat.S_IFREG,st_size=1,st_file_attributes=0) for i in (7,8)]
        with patch.object(m,'Path',return_value=self.file),patch.object(MemoryPath,'lstat',side_effect=states),self.assertRaises(RuntimeError):
            m.native_identity(self.file)
    def test_repeated_samebytes_different_inode_rejected(self):
        saved=m._PRIVATE_INPUT_IDENTITIES
        m._PRIVATE_INPUT_IDENTITIES=None
        try:
            def identity(inode):
                return dict(realpath='D:/x',dev=1,ino=inode,nlink=1,mode=stat.S_IFREG,bytes=12)
            with patch.object(m,'check_private_directories'),patch.object(m,'snapshot',return_value={'x':'same'}),patch.object(m,'native_identity',return_value=identity(7)):
                m.private_snapshot(['x'])
            with patch.object(m,'check_private_directories'),patch.object(m,'snapshot',return_value={'x':'same'}),patch.object(m,'native_identity',return_value=identity(8)),self.assertRaises(RuntimeError):
                m.private_snapshot(['x'])
        finally:m._PRIVATE_INPUT_IDENTITIES=saved
    def test_hash_read_identity_change_rejected(self):
        saved=m._PRIVATE_INPUT_IDENTITIES;m._PRIVATE_INPUT_IDENTITIES=None
        try:
            with patch.object(m,'check_private_directories'),patch.object(m,'snapshot',return_value={'x':'same'}),patch.object(m,'native_identity',side_effect=[{'ino':7},{'ino':8}]),self.assertRaises(RuntimeError):
                m.private_snapshot(['x'])
        finally:m._PRIVATE_INPUT_IDENTITIES=saved

class FixedBindingTests(unittest.TestCase):
    def setUp(self):
        self.root=MemoryPath('D:/workspace/tmp/physics_teacher_voice_full_2ab_pi_20261024')
        self.tmp=MemoryPath('D:/gittemp/仁爱大学物理智能助教/tmp')
        self.work=self.tmp/self.root.name/'dawua/lesson20'
        MemoryPath.nodes={};MemoryPath.aliases={}
        self.binding={'root':str(self.root),'rootReal':str(self.tmp/self.root.name),
                      'workDirectory':str(self.work),'productionId':'physics-full-2ab-20261024',
                      'courseId':'dawua','course':'大学物理A','lessonNo':20,'scopePages':list(range(1,32)),
                      **{k:m.FIXED_PINS[k] for k in ('productionPlanSha256','rawSpecSha256','voiceStateSha256')},
                      'asrAudit':{k:m.FIXED_PINS[k] for k in ('reportSha256','candidatesSha256')}}
        self.patches=[patch.object(m,'FIXED_ROOT',self.root),patch.object(m,'PHYSICAL_TMP',self.tmp),
                      patch.object(m,'Path',side_effect=lambda x:MemoryPath(x)),
                      patch.object(m.os.path,'abspath',side_effect=lambda x:x)]
        for p in self.patches:p.start()
    def tearDown(self):
        for p in reversed(self.patches):p.stop()
    def test_exact_pinned_binding(self):m.validate_fixed_binding(self.binding)
    def test_identity_scope_root_and_raw_pins_rejected(self):
        variants={'root':'D:/foreign/Pi','rootReal':'D:/foreign/Pi',
                  'workDirectory':str(self.work.parent/'lesson19'),'productionId':'other',
                  'courseId':'dawub','course':'大学物理B','lessonNo':19,
                  'scopePages':list(range(1,31)),'productionPlanSha256':'0'*64,
                  'rawSpecSha256':'0'*64,'voiceStateSha256':'0'*64}
        for key,value in variants.items():
            with self.subTest(key=key),self.assertRaises(RuntimeError):
                m.validate_fixed_binding({**self.binding,key:value})
    def test_asr_report_and_candidate_pins_rejected(self):
        for key in ('reportSha256','candidatesSha256'):
            with self.subTest(key=key),self.assertRaises(RuntimeError):
                m.validate_fixed_binding({**self.binding,'asrAudit':{**self.binding['asrAudit'],key:'0'*64}})

class MemoryNamespaceTests(unittest.TestCase):
    def setUp(self):
        MemoryPath.nodes={};MemoryPath.aliases={}
        self.tmp=MemoryPath('D:/gittemp/仁爱大学物理智能助教/tmp')
        self.pi=MemoryPath('D:/workspace/tmp/physics_teacher_voice_full_2ab_pi_20261024')
        self.evidence=MemoryPath('D:/workspace/tmp/physics_courseware_layout_revision_20261024')
        self.output=self.evidence/'audits/A20_FIXED_SMALL_DIAGNOSTIC_NARRATION_20261026_001'
        self.real_evidence=self.tmp/self.evidence.name
        self.real_output=self.real_evidence/'audits'/self.output.name
        for p,ino in ((self.real_evidence,11),(self.real_evidence/'audits',12)):
            MemoryPath.directory(p,ino)
        MemoryPath.aliases={str(self.pi):str(self.tmp/self.pi.name),
                            str(self.evidence):str(self.real_evidence),
                            str(self.output.parent):str(self.real_evidence/'audits'),
                            str(self.output):str(self.real_output)}
        self.patches=[patch.object(m,'PHYSICAL_TMP',self.tmp),patch.object(m,'FIXED_ROOT',self.pi),
                      patch.object(m,'FIXED_EVIDENCE',self.evidence),patch.object(m,'FIXED_OUTPUT',self.output),
                      patch.object(m,'Path',side_effect=lambda x:MemoryPath(x)),patch.object(m,'validate_fixed_binding')]
        for p in self.patches:p.start()
        self.old=(m._PRIVATE_DIRECTORY_IDENTITIES,m._OWNED_OUTPUT_IDENTITY)
        m._PRIVATE_DIRECTORY_IDENTITIES=None;m._OWNED_OUTPUT_IDENTITY=None
    def tearDown(self):
        m._PRIVATE_DIRECTORY_IDENTITIES,m._OWNED_OUTPUT_IDENTITY=self.old
        for p in reversed(self.patches):p.stop()
    def test_fresh_exact_private_namespace(self):
        self.assertEqual(m.output_directory({}),self.real_output)
        self.assertFalse(self.real_output.exists())
    def test_existing_unknown_or_partial_namespace_rejected(self):
        MemoryPath.directory(self.real_output,14)
        with self.assertRaises(RuntimeError):m.output_directory({})
    def test_owned_directory_recheck_and_samebytes_replacement(self):
        m.output_directory({})
        MemoryPath.directory(self.real_output,14)
        m._OWNED_OUTPUT_IDENTITY=m.native_identity(self.real_output,True)
        self.assertEqual(m.output_directory({}),self.real_output)
        MemoryPath.directory(self.real_output,99)
        with self.assertRaises(RuntimeError):m.output_directory({})
    def test_parent_inode_drift_rejected(self):
        m.output_directory({})
        MemoryPath.directory(self.real_evidence/'audits',99)
        with self.assertRaises(RuntimeError):m.output_directory({})
    def test_foreign_m_junction_rejected(self):
        MemoryPath.aliases[str(self.evidence)]='D:/foreign/M'
        with self.assertRaises(RuntimeError):m.output_directory({})
    def test_foreign_output_parent_rejected(self):
        MemoryPath.aliases[str(self.output.parent)]='D:/foreign/audits'
        with self.assertRaises(RuntimeError):m.output_directory({})
    def test_target_reparse_rejected(self):
        MemoryPath.nodes[str(self.real_output)]=dict(ino=14,attrs=0x400)
        m._OWNED_OUTPUT_IDENTITY={'ino':14}
        with self.assertRaises(RuntimeError):m.output_directory({})
    def test_unowned_broken_symlink_rejected(self):
        MemoryPath.nodes[str(self.real_output)]=dict(ino=14,symlink=True)
        with self.assertRaises(RuntimeError):m.output_directory({})

if __name__=='__main__':
    unittest.main(verbosity=2)
