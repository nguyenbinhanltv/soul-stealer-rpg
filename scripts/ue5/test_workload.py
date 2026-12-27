import csv
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from workload import COLUMNS, percentile, summarize


class WorkloadChecks(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.path = self.root / ('Workload-' + 'A' * 32 + '.csv')
        self.log = (
            'Pond workload warm 2 run 36 RHI Metal screen 100.00 secondary 100.00 dynamic 0 cap 0.00 vsync 0\n'
            'Pond workload first sample 2.5000 s 1920x1080\n'
            'Pond workload complete frames 380 rounds 1 ' + self.path.name)
        self.rows = [[i / 10, 100, 2, 5, 0, 120, 1800, 0, min(i, 268), int(i == 42),
                      1920, 1080, 1024, 256, 0] for i in range(380)]

    def report(self, log=None):
        with self.path.open('w', encoding='utf-8', newline='') as f:
            writer = csv.writer(f)
            writer.writerow(COLUMNS)
            writer.writerows(self.rows)
        return summarize(self.log if log is None else log, self.root)

    def test_engine_errors_in_completed_runs_are_not_measurements(self):
        for message in ['LogOutputDevice: Error: === Handled ensure: ===', 'Assertion failed',
                        'Ensure condition failed', 'LogTemp: Fatal:']:
            with self.subTest(message=message), self.assertRaisesRegex(ValueError, 'runtime error'):
                self.report(self.log + message)

    def test_nearest_rank_warmup_and_unknown_memory(self):
        self.assertEqual(percentile(list(range(1, 101)), .95), 95)
        self.rows[0][2] = 90
        result = self.report()
        self.assertTrue(result['smoke_only'])
        self.assertEqual(result['minutes'], [])
        self.assertIsNone(result['final_120_s'])
        self.assertEqual(result['measured_frames'], 360)
        self.assertEqual(result['game_p95_ms'], 2)
        self.assertEqual(result['frames_over_100_ms'], 0)
        for key in ['peak_sampled_metal_allocated_B', 'gpu_p95_ms', 'restart_5_to_20_process_change_pct']:
            self.assertIsNone(result[key])

    def test_incomplete_or_duplicated_capture(self):
        for log in (self.log * 2, self.log.replace('complete', 'waiting'),
                    self.log.replace('warm 2 run 36', 'warm 120 run 600'), self.log + '\nPond match stopped'):
            with self.subTest(log=log), self.assertRaises(ValueError):
                self.report(log)
        self.rows.pop()
        with self.assertRaisesRegex(ValueError, 'truncated'):
            self.report()

    def test_final_window_and_warmup_are_disjoint(self):
        # 7200 intervals of 100 ms. Move 20 ms from one interval to its neighbour.
        self.rows = [[i / 10, 100, 2, 5, 0, 120, 1800, 0, min(i, 268), int(i == 42),
                      1920, 1080, 1024, 256, 0] for i in range(7200)]
        for index in [10, 1300, 6000]:
            self.rows[index][1] += 20
            self.rows[index + 1][0] += .02
            self.rows[index + 1][1] -= 20
        result = self.report(self.log.replace('2 run 36', '120 run 600').replace('frames 380', 'frames 7200')
                             + '\nAudio Buffer Underrun')
        self.assertFalse(result['smoke_only'])
        self.assertEqual(result['warmup_frames_over_100_ms'], 1)
        self.assertEqual(result['frames_over_100_ms'], 2)
        self.assertEqual(result['final_120_s']['frames_over_100_ms'], 1)
        self.assertEqual(result['audio_underrun_messages'], 1)
        windows = result['minutes']
        self.assertEqual([w['frames'] for w in windows], [600] * 10)
        self.assertEqual([w['minute'] for w in windows if w['frames_over_100_ms']], [1, 9])
        self.assertEqual(sum(w['frames_over_100_ms'] for w in windows), 2)
        self.assertTrue(all(w['gpu_p95_ms'] is None and w['render_p95_ms'] == 5 for w in windows))

    def test_bad_sample(self):
        for column, value in [(0, .05), (1, 0), (4, 'NaN'), (8, 26), (9, 1), (10, 1600)]:
            original = self.rows[14][column]
            self.rows[14][column] = value
            with self.subTest(column=column), self.assertRaises(ValueError):
                self.report()
            self.rows[14][column] = original


if __name__ == '__main__':
    unittest.main()
