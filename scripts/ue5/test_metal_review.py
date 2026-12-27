import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from mac_pond import launch
from metal_review import review


class ReviewFixtures(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.trials = [self.root / str(i) for i in range(3)]
        for trial in self.trials:
            trial.mkdir()
            (trial / 'run.json').write_text(json.dumps(dict(mode='measure', args=launch('measure'),
                                                            binary='a' * 64, start='fixture')))
            (trial / 'pond.stdout').write_text(trial.name)
            (self.root / (trial.name + '.csv')).write_text(trial.name)

    def review(self, **overrides):
        # Separate from the real CSV parser tests in test_workload.py.
        def result(log, _):
            values = dict(trace=log + '.csv', smoke_only=False, rhi='Metal', viewport=[1920, 1080],
                          settings=dict(screen_pct=100, secondary_pct=100, dynamic=0, fps_cap=0, vsync=0))
            values.update(overrides)
            return values
        with patch('metal_review.summarize', side_effect=result):
            return review(self.trials, self.root)

    def test_desktop_limits_keep_unknowns_separate(self):
        flags = self.review(frame_p95_ms=16.67, frame_p99_ms=20.01, frames_over_100_ms=1,
                            peak_sampled_process_B=8 * 1024**3)['runs'][0]['desktop_flags']
        self.assertEqual(flags['over'], ['frame_p99_ms', 'frames_over_100_ms'])
        self.assertIn('gpu_p95_ms', flags['unavailable'])
        self.assertNotIn('peak_sampled_process_B', flags['unavailable'])

    def test_distinct_traces(self):
        self.assertEqual(len(self.review()['runs']), 3)
        (self.root / '2.csv').write_text('1')
        with self.assertRaisesRegex(ValueError, 'duplicate capture'):
            self.review()

    def test_short_diagnostic_order(self):
        self.trials.append(self.root / '3')
        screens = [100, 80, 80, 100]
        for i, (trial, screen) in enumerate(zip(self.trials, screens)):
            trial.mkdir(exist_ok=True)
            meta = dict(mode='smoke', args=launch('smoke', screen), binary='b' * 64,
                        start=f'2026-01-01T10:0{i}:00+00:00')
            (trial / 'run.json').write_text(json.dumps(meta))
            (trial / 'pond.stdout').write_text(str(i))
            (self.root / f'{i}.csv').write_text(str(i))

        def result(log, _):
            return dict(trace=log + '.csv', smoke_only=True, rhi='Metal', viewport=[1920, 1080],
                        settings=dict(screen_pct=screens[int(log)], secondary_pct=100, dynamic=0, fps_cap=0, vsync=0))
        with patch('metal_review.summarize', side_effect=result):
            self.assertTrue(review(self.trials, self.root, True)['diagnostic_only'])
            with self.assertRaises(ValueError):
                review(self.trials[:3], self.root)
            with self.assertRaisesRegex(ValueError, 'out of order'):
                review(self.trials[::-1], self.root, True)
            screens[1] = 100
            with self.assertRaisesRegex(ValueError, 'Metal measurement'):
                review(self.trials, self.root, True)

    def test_reject_mixed_captures(self):
        for changes in [dict(smoke_only=True), dict(rhi='Null'), dict(viewport=[1280, 720])]:
            with self.subTest(changes=changes), self.assertRaisesRegex(ValueError, 'Metal measurement'):
                self.review(**changes)
        path = self.trials[2] / 'run.json'
        meta = json.loads(path.read_text())
        meta['binary'] = 'b' * 64
        path.write_text(json.dumps(meta))
        with self.assertRaisesRegex(ValueError, 'different executables'):
            self.review()
        self.trials.pop()
        with self.assertRaisesRegex(ValueError, 'three runs'):
            self.review()
