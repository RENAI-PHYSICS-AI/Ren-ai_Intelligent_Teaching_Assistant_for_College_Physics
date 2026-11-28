"""Pure, local candidate-author guards; never invokes main, Chrome, or PDF IO."""
import copy
import importlib.util
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
spec = importlib.util.spec_from_file_location('layout_candidate', HERE/'repair_physics_a_layout_candidates.py')
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


def good_ops():
    return [([], b'q'), ([10, 20, 30, 40], b're'), ([], b'W*'), ([], b'n'),
            ([0, 0, 1600, 1100], b're'), ([], b'f'), ([], b'Q')]


class VectorGuards(unittest.TestCase):
    def check(self, ops, allowed=(10, 20, 40, 60)):
        return mod.verify_clipped_vector_ops(ops, list(allowed), [0, 0, 960, 540])

    def test_large_source_canvas_can_only_paint_within_exact_clip(self):
        r = self.check(good_ops())
        self.assertEqual(r['paintCount'], 1)
        self.assertEqual(r['paintEffectiveClips'][0]['effectiveClipPt'], [10., 20., 40., 60.])

    def test_unclipped_paint_rejected(self):
        with self.assertRaisesRegex(ValueError, 'frame-bounded'):
            self.check([([], b'q'), ([10, 20, 30, 40], b're'), ([], b'f'), ([], b'Q')])

    def test_wider_clip_rejected(self):
        bad = good_ops()
        bad[1] = ([0, 0, 960, 540], b're')
        with self.assertRaisesRegex(ValueError, 'frame-bounded'):
            self.check(bad)

    def test_forbidden_resource_or_text_operations(self):
        for op in (b'Do', b'BI', b'ID', b'EI', b'sh', b'BT', b'Tf', b'Tj', b'TJ', b"'", b'"'):
            with self.subTest(op=op), self.assertRaisesRegex(ValueError, 'self-contained'):
                bad = good_ops()
                bad.insert(4, ([], op))
                self.check(bad)

    def test_nonrect_clip_rejected(self):
        bad = good_ops()
        bad[1] = ([10, 20], b'm')
        with self.assertRaisesRegex(ValueError, 'nonrectangular'):
            self.check(bad)

    def test_multiple_clip_rectangles_rejected(self):
        bad = good_ops()
        bad.insert(2, ([10, 20, 30, 40], b're'))
        with self.assertRaisesRegex(ValueError, 'nonrectangular'):
            self.check(bad)

    def test_paint_cannot_borrow_future_clip(self):
        bad = good_ops()
        bad[3] = ([], b'f')
        with self.assertRaisesRegex(ValueError, 'Paint and clip'):
            self.check(bad)

    def test_unbalanced_state_rejected(self):
        for bad in (good_ops()[:-1], [([], b'Q')], good_ops() + [([], b'q')]):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.check(bad)

    def test_unterminated_path_rejected(self):
        bad = good_ops()
        bad.insert(-1, ([0, 0], b'm'))
        with self.assertRaisesRegex(ValueError, 'Unbalanced'):
            self.check(bad)

    def test_empty_donor_rejected(self):
        with self.assertRaisesRegex(ValueError, 'empty'):
            self.check([([], b'q'), ([], b'Q')])

    def test_rotated_rect_clip_rejected(self):
        bad = good_ops()
        bad.insert(1, ([1, 1, 0, 1, 0, 0], b'cm'))
        with self.assertRaisesRegex(ValueError, 'Non-axis-aligned'):
            self.check(bad)

    def test_nan_ctm_rejected(self):
        bad = good_ops()
        bad.insert(1, ([1, 0, 0, 1, float('nan'), 0], b'cm'))
        with self.assertRaisesRegex(ValueError, 'Invalid CTM'):
            self.check(bad)

    def test_nested_clip_must_restore_parent_correctly(self):
        ops = [([], b'q'), ([10, 20, 30, 40], b're'), ([], b'W'), ([], b'n'),
               ([], b'q'), ([15, 25, 10, 10], b're'), ([], b'W'), ([], b'n'),
               ([0, 0, 100, 100], b're'), ([], b'f'), ([], b'Q'),
               ([0, 0, 100, 100], b're'), ([], b'f'), ([], b'Q')]
        r = self.check(ops)
        self.assertEqual([v['effectiveClipPt'] for v in r['paintEffectiveClips']], [[15., 25., 25., 35.], [10., 20., 40., 60.]])

    def test_scaled_flipped_page_ctm(self):
        ops = [([], b'q'), ([.75, 0, 0, -.75, 0, 540], b'cm'),
               ([100, 200, 200, 100], b're'), ([], b'W*'), ([], b'n'),
               ([0, 0, 1600, 1100], b're'), ([], b'f'), ([], b'Q')]
        r = self.check(ops, [75, 315, 225, 390])
        self.assertEqual(r['paintEffectiveClips'][0]['effectiveClipPt'], [75., 315., 225., 390.])


class AuthorityGuards(unittest.TestCase):
    def test_default_main_cannot_reach_preflight_or_subprocess(self):
        with patch.object(sys, 'argv', ['repair']), patch.object(mod, 'preflight') as preflight, patch.object(mod.subprocess, 'run') as run:
            with self.assertRaisesRegex(ValueError, 'No authoring'):
                mod.main()
            preflight.assert_not_called()
            run.assert_not_called()

    def test_unsafe_attempt_does_not_reach_inputs(self):
        for attempt in ('../public', '/tmp', 'A1', '', 'a/b', 'a'*32):
            with self.subTest(attempt=attempt), patch.object(sys, 'argv', ['repair', '--authoring-authorized', '--attempt', attempt]), patch.object(mod, 'preflight') as f:
                with self.assertRaisesRegex(ValueError, 'Invalid private'):
                    mod.main()
                f.assert_not_called()

    def test_exact_scope_is_only_eight_a_pages(self):
        self.assertEqual(mod.SPANS, {(1, 14): (304, 2184), (1, 16): (308, 1017), (1, 28): (290, 880),
            (2, 28): (300, 1575), (3, 7): (223, 810), (3, 10): (232, 819), (3, 17): (234, 821), (4, 19): (328, 1362)})

    def test_evidence_pins_exact(self):
        self.assertEqual(len(mod.PINS), 4)
        self.assertEqual(mod.PINS['BACKUP_RECEIPT.json'], 'bdb01aee0bb7b5fc8ff812dce0710273df07c58e81055b089766b448d6341d0d')
        self.assertEqual(mod.PLAN_SHA, '990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b')

    def test_disjoint_clip_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Disjoint'):
            mod.intersect([0, 0, 1, 1], [2, 2, 3, 3])

    def test_matrix_composition(self):
        self.assertEqual(mod.multiply((2, 0, 0, 3, 5, 7), (1, 0, 0, 1, 10, 20)), (2, 0, 0, 3, 25, 67))


if __name__ == '__main__':
    unittest.main()
