"""Isolated guard tests only: no model load, inference, TTS or public writes."""
from __future__ import annotations
import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import wave

sys.dont_write_bytecode = True
WORKSPACE = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('course_small_test_target', WORKSPACE / 'tools/verify_physics_course_small_asr.py')
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)


def put(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


class GuardTests(unittest.TestCase):
    def setUp(self):
        parent = WORKSPACE / 'tmp/physics_teacher_voice_full_2ab_20261024/asr_independent_tests'
        parent.mkdir(parents=True, exist_ok=True)
        # Intentionally retained isolated fixtures; never remove source trees.
        self.root = Path(tempfile.mkdtemp(prefix='guard-', dir=parent)).resolve()
        self.work = self.root / 'dawu2/lesson05'
        self.work.mkdir(parents=True)
        self.segment = {'id': 'p01-01', 'page': 1, 'title': '隔离测试', 'spokenText': '仅用于本地隔离守卫测试。'}
        source = {'course': '大学物理2', 'courseId': 'dawu2', 'lessonNo': 5,
                  'scopePages': [1], 'segments': [self.segment]}
        put(self.work / 'script.json', source)
        put(self.work / 'narration_review.json', {'passed': True})
        review = self.root / 'reviewed_narration/dawu2/lesson05.json'
        put(review, {'passed': True})
        inventory, profile, reference = self.root / 'course_inventory.json', self.root / 'profile.json', self.root / 'reference.wav'
        put(inventory, {'fixture': True})
        put(profile, {'fixture': True})
        reference.write_bytes(b'private-test-reference')
        put(self.root / 'production_plan.json', {'inventory': {'path': str(inventory)},
            'voiceProfile': {'path': str(profile), 'referenceFile': str(reference)}})
        sources = {}
        for name in tool.CORE_NAMES:
            file = self.root / 'private-source-fixture' / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(('private fixture ' + name).encode('utf-8'))
            sources[name] = {'path': str(file), 'sha256': tool.sha(file)}
        put(self.work / 'source_hashes.json', sources)
        self.write_wav()
        audio = self.work / 'audio/p01-01.wav'
        voice = {'status': 'audio_complete', 'specSha': 'canonical-fixture', 'segments': {
            'p01-01': {'status': 'completed', 'sha256': tool.sha(audio), 'inspection': {'duration': 1.0}}}}
        put(self.work / 'voice_state.json', voice)
        prior = {'segment_id': 'p01-01', 'page': 1, 'expected_text': self.segment['spokenText'],
                 'audio_path': str(audio), 'audio_sha256': tool.sha(audio), 'transcript': '隔离测试'}
        put(self.work / 'local_asr/p01-01.json', prior)
        put(self.work / 'local_asr/review_candidates.json', {'candidate_count': 0, 'candidates': []})
        report = {'complete_for_frozen_spec': True, 'spec_sha256': tool.sha(self.work / 'script.json'),
                  'tested_segments': 1, 'completed_wav_segments': 1, 'expected_frozen_spec_segments': 1,
                  'missing_segment_ids': [], 'segment_results': [str(self.work / 'local_asr/p01-01.json')]}
        put(self.work / 'local_asr/local_asr_report.json', report)
        self.binding = {'schemaVersion': 1, 'productionId': 'physics-full-2ab-20261024',
            'root': str(self.root), 'rootReal': str(self.root), 'course': '大学物理2', 'courseId': 'dawu2',
            'lessonNo': 5, 'scopePages': [1], 'workDirectory': str(self.work), 'sourceHashes': sources,
            'rawSpecSha256': tool.sha(self.work / 'script.json'), 'canonicalSpecSha256': 'canonical-fixture',
            'productionPlanSha256': tool.sha(self.root / 'production_plan.json'),
            'inventorySha256': tool.sha(inventory), 'sourceReviewFile': str(review),
            'sourceReviewSha256': tool.sha(review), 'voiceStateSha256': tool.sha(self.work / 'voice_state.json'),
            'narrationReviewSha256': tool.sha(self.work / 'narration_review.json'), 'asrAudit': {
                'reportSha256': tool.sha(self.work / 'local_asr/local_asr_report.json'),
                'candidatesSha256': tool.sha(self.work / 'local_asr/review_candidates.json'), 'candidateSegmentIds': []}}

    def write_wav(self, duration=1.0, rate=24000):
        file = self.work / 'audio/p01-01.wav'
        file.parent.mkdir(exist_ok=True)
        with wave.open(str(file), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
            w.writeframes(b'\0\0' * int(duration * rate))

    def change(self, relative, edit, binding_key=None):
        path = self.work / relative
        data = tool.read_json(path); edit(data); put(path, data)
        if binding_key:
            self.binding[binding_key] = tool.sha(path)
        if relative == 'local_asr/local_asr_report.json':
            self.binding['asrAudit']['reportSha256'] = tool.sha(path)

    def reject(self, match, ids=None):
        with self.assertRaisesRegex(RuntimeError, match):
            tool.audit_inputs(self.binding, ['p01-01'] if ids is None else ids)

    def test_positive_coverage_fixture_without_model(self):
        source, voice, report, candidates, protected, audit = tool.audit_inputs(self.binding, ['p01-01'])
        self.assertTrue(audit['passed'])
        self.assertEqual((audit['course'], audit['courseId'], audit['lessonNo']), ('大学物理2', 'dawu2', 5))
        self.assertEqual(audit['rawSpecSha256'], self.binding['rawSpecSha256'])
        self.assertEqual(len(audit['source_core_checks']), 5)
        self.assertFalse((self.root / 'asr_independent').exists())

    def test_explicit_ids_required(self):
        with self.assertRaisesRegex(RuntimeError, 'Explicit'):
            tool.validate_selection('dawu2', 5, None, False)

    def test_no_default_empty_ids(self):
        with self.assertRaisesRegex(RuntimeError, 'Explicit'):
            tool.validate_selection('dawu2', 5, [], False)

    def test_duplicate_ids(self):
        with self.assertRaisesRegex(RuntimeError, 'Duplicate'):
            tool.validate_selection('dawu2', 5, ['p01-01', 'p01-01'], False)

    def test_unsafe_ids(self):
        with self.assertRaisesRegex(RuntimeError, 'Unsafe'):
            tool.validate_selection('dawu2', 5, ['../p01-01'], False)

    def test_coverage_only_cannot_select_ids(self):
        with self.assertRaisesRegex(RuntimeError, 'mutually'):
            tool.validate_selection('dawu2', 5, ['p01-01'], True)

    def test_wrong_course_and_range(self):
        for course, lesson in [('dawu1', 5), ('dawu2', 17), ('dawua', 0), ('dawub', 21)]:
            with self.assertRaisesRegex(RuntimeError, 'Invalid'):
                tool.validate_selection(course, lesson, ['p01-01'], False)

    def test_foreign_work(self):
        self.binding['workDirectory'] = str(self.root / 'dawub/lesson05')
        self.reject('Work escaped')

    def test_non_spec_id(self):
        self.reject('not in exact frozen spec', ['p99-99'])

    def test_spec_drift(self):
        self.change('script.json', lambda x: x.update(course='大学物理B'))
        self.reject('raw spec drift')

    def test_voice_incomplete(self):
        self.change('voice_state.json', lambda x: x.update(status='producing'), 'voiceStateSha256')
        self.reject('checkpoint incomplete')

    def test_wrong_audio_hash(self):
        self.change('local_asr/p01-01.json', lambda x: x.update(audio_sha256='0' * 64))
        self.reject('WAV/base-ASR/spec mismatch')

    def test_wrong_expected_speech(self):
        self.change('local_asr/p01-01.json', lambda x: x.update(expected_text='外来稿'))
        self.reject('WAV/base-ASR/spec mismatch')

    def test_missing_core_key(self):
        self.change('source_hashes.json', lambda x: x.pop('lesson.pptx'))
        self.reject('five source')

    def test_changed_public_source_fixture(self):
        Path(self.binding['sourceHashes']['lesson.pdf']['path']).write_bytes(b'changed')
        self.reject('Public source drift')

    def test_incomplete_base_report(self):
        self.change('local_asr/local_asr_report.json', lambda x: x.update(complete_for_frozen_spec=False))
        self.reject('Complete all-segment')

    def test_missing_base_ids(self):
        self.change('local_asr/local_asr_report.json', lambda x: x.update(missing_segment_ids=['p01-01']))
        self.reject('Complete all-segment')

    def test_wrong_report_spec_hash(self):
        self.change('local_asr/local_asr_report.json', lambda x: x.update(spec_sha256='0' * 64))
        self.reject('Complete all-segment')

    def test_wrong_coverage_count(self):
        self.change('local_asr/local_asr_report.json', lambda x: x.update(tested_segments=2))
        self.reject('Complete all-segment')

    def test_foreign_result_same_filename(self):
        foreign = self.root / 'other/p01-01.json'
        put(foreign, tool.read_json(self.work / 'local_asr/p01-01.json'))
        self.change('local_asr/local_asr_report.json', lambda x: x.update(segment_results=[str(foreign)]))
        self.reject('Foreign private input')

    def test_wrong_ordered_result(self):
        self.change('local_asr/local_asr_report.json', lambda x: x.update(segment_results=[str(self.work / 'local_asr/p02-01.json')]))
        self.reject('Foreign private input')

    def test_wrong_audio_format(self):
        self.write_wav(rate=16000)
        digest = tool.sha(self.work / 'audio/p01-01.wav')
        self.change('voice_state.json', lambda x: x['segments']['p01-01'].update(sha256=digest), 'voiceStateSha256')
        self.change('local_asr/p01-01.json', lambda x: x.update(audio_sha256=digest))
        self.reject('Unusable/capped PCM')

    def test_capped_audio(self):
        self.write_wav(duration=40.88)
        digest = tool.sha(self.work / 'audio/p01-01.wav')
        self.change('voice_state.json', lambda x: x['segments']['p01-01'].update(sha256=digest, inspection={'duration': 40.88}), 'voiceStateSha256')
        self.change('local_asr/p01-01.json', lambda x: x.update(audio_sha256=digest))
        self.reject('Unusable/capped PCM')

    def test_wrong_duration(self):
        self.change('voice_state.json', lambda x: x['segments']['p01-01'].update(inspection={'duration': 2}), 'voiceStateSha256')
        self.reject('duration mismatch')

    def test_inventory_drift(self):
        put(self.root / 'course_inventory.json', {'changed': True})
        self.reject('inventory drift')

    def test_source_review_drift(self):
        put(Path(self.binding['sourceReviewFile']), {'changed': True})
        self.reject('source review changed')

    def test_result_duplicate_and_started_duplicate(self):
        out = tool.output_directory(self.binding); out.mkdir(parents=True)
        for suffix in ['.json', '.started.json']:
            file = out / ('p01-01' + suffix)
            put(file, {'private_fixture': True})
            with self.assertRaisesRegex(RuntimeError, 'already recorded or started'):
                tool.reject_existing_ids(out, ['p01-01'])
            file.unlink()  # Exact, newly-created test-only file, not user data.

    def test_exclusive_output_refuses_different_bytes(self):
        file = self.root / 'private-record.json'
        tool.write_exclusive(file, {'a': 1})
        tool.write_exclusive(file, {'a': 1}, allow_identical=True)
        with self.assertRaisesRegex(RuntimeError, 'Existing independent record differs'):
            tool.write_exclusive(file, {'a': 2}, allow_identical=True)
        self.assertEqual(tool.read_json(file), {'a': 1})

    def test_cli_has_no_download_or_output_override(self):
        help_text = subprocess.run([sys.executable, '-X', 'utf8', str(WORKSPACE / 'tools/verify_physics_course_small_asr.py'), '--help'],
                                   cwd=WORKSPACE, capture_output=True, text=True, encoding='utf-8', timeout=10)
        self.assertEqual(help_text.returncode, 0)
        self.assertNotIn('--download-model', help_text.stdout)
        self.assertNotIn('--output', help_text.stdout)
        missing = subprocess.run([sys.executable, '-X', 'utf8', str(WORKSPACE / 'tools/verify_physics_course_small_asr.py')],
                                 cwd=WORKSPACE, capture_output=True, text=True, encoding='utf-8', timeout=10)
        self.assertNotEqual(missing.returncode, 0)

    def test_exact_cached_model_constants_unchanged(self):
        legacy_spec = importlib.util.spec_from_file_location('old_small_readonly_test', WORKSPACE / 'tools/verify_physics_local_small_asr.py')
        legacy = importlib.util.module_from_spec(legacy_spec); legacy_spec.loader.exec_module(legacy)
        self.assertEqual((tool.REPO, tool.REVISION, tool.FILES), (legacy.REPO, legacy.REVISION, legacy.FILES))

    def base_provenance_fixture(self):
        base = self.root / 'private-cached-model-fixture'
        records = []
        for name in tool.FILES:
            file = base / 'models/faster-whisper-base' / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(('private guard fixture ' + name).encode())
            records.append({'name': name, 'sha256': tool.sha(file)})
        put(base / 'model_manifest.json', {'repository': 'Systran/faster-whisper-base',
            'revision': tool.BASE_REVISION, 'files': records})
        put(base / 'install_report.json', {'private_fixture': True})
        decoder = base / 'ffmpeg-test-placeholder.exe'
        decoder.write_bytes(b'not executable; provenance guard fixture only')
        report = {'model_revision': tool.BASE_REVISION, 'model_manifest_sha256': tool.sha(base / 'model_manifest.json'),
                  'install_report_sha256': tool.sha(base / 'install_report.json'),
                  'audio_decoder': {'sha256': tool.sha(decoder)}}
        return base, decoder, report

    def test_base_provenance_positive_without_inference(self):
        base, decoder, report = self.base_provenance_fixture()
        with patch.object(tool, 'BASE', base), patch.object(tool, 'FFMPEG', decoder):
            tool.verify_base_provenance(report)

    def test_base_provenance_rejects_wrong_revision(self):
        base, decoder, report = self.base_provenance_fixture()
        report['model_revision'] = 'foreign'
        with patch.object(tool, 'BASE', base), patch.object(tool, 'FFMPEG', decoder):
            with self.assertRaisesRegex(RuntimeError, 'provenance differs'):
                tool.verify_base_provenance(report)

    def test_base_provenance_rejects_changed_weight(self):
        base, decoder, report = self.base_provenance_fixture()
        (base / 'models/faster-whisper-base/model.bin').write_bytes(b'changed private fixture')
        with patch.object(tool, 'BASE', base), patch.object(tool, 'FFMPEG', decoder):
            with self.assertRaisesRegex(RuntimeError, 'Cached base model changed'):
                tool.verify_base_provenance(report)

    def test_base_provenance_rejects_changed_dependencies(self):
        base, decoder, report = self.base_provenance_fixture()
        report['install_report_sha256'] = '0' * 64
        with patch.object(tool, 'BASE', base), patch.object(tool, 'FFMPEG', decoder):
            with self.assertRaisesRegex(RuntimeError, 'dependency provenance'):
                tool.verify_base_provenance(report)

    def test_base_provenance_rejects_changed_decoder(self):
        base, decoder, report = self.base_provenance_fixture()
        report['audio_decoder']['sha256'] = '0' * 64
        with patch.object(tool, 'BASE', base), patch.object(tool, 'FFMPEG', decoder):
            with self.assertRaisesRegex(RuntimeError, 'decoder differs'):
                tool.verify_base_provenance(report)

    def test_offline_socket_guard_before_network(self):
        code = ('import importlib.util,socket; '
                f's=importlib.util.spec_from_file_location("guard",{str(WORKSPACE / "tools/verify_physics_course_small_asr.py")!r}); '
                'm=importlib.util.module_from_spec(s); s.loader.exec_module(m); '
                'm.install_offline_guard(); socket.getaddrinfo("invalid.test",80)')
        child = subprocess.run([sys.executable, '-B', '-X', 'utf8', '-c', code], cwd=WORKSPACE,
                               capture_output=True, text=True, encoding='utf-8', timeout=10)
        self.assertNotEqual(child.returncode, 0)
        self.assertIn('Network forbidden', child.stderr)


if __name__ == '__main__':
    unittest.main(verbosity=2)
