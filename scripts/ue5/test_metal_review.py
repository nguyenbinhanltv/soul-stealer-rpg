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

    def test_distinct_traces(self):
        self.assertEqual(len(self.review()['runs']), 3)
        (self.root / '2.csv').write_text('1')
        with self.assertRaisesRegex(ValueError, 'duplicate capture'):
            self.review()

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
