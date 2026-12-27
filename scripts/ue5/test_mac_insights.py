import tempfile
from pathlib import Path
import unittest

from mac_insights import COUNTERS, counter_csv, review


class InsightsTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        self.write('count', 'Id,Type,Name\n' + ''.join(
            f'{i},Int64,{name}\n' for i, name in enumerate(COUNTERS.values())))
        self.write('timers', 'Name,Count,Incl\nBasePass,13,0.01\nPostProcessing,7,0.02\n'
                   'RenderDeferredLighting,13,0.03\nRenderDeferredLighting,2,0.001\n')
        for key in COUNTERS:
            self.write(key, 'Time,Value\n0.1,0\n0.3,0\n')

    def write(self, label, contents):
        (self.folder / (label + '.csv')).write_text(contents, encoding='utf-8')

    def test_render_scopes_are_separate_and_zero_is_unknown(self):
        self.write('mesh', 'Time,Value\n0.1,0\n0.1,343\n0.3,10\n')
        result = review(self.folder)
        self.assertTrue(result['diagnostic_only'])
        self.assertEqual(len(result['timers']['RenderDeferredLighting']), 2)
        self.assertEqual(result['counters'][COUNTERS['mesh']], dict(samples=3, nonzero=2, observed_max=343))
        for key in ('draws', 'primitives', 'rhi', 'rhiprim'):
            self.assertIsNone(result['counters'][COUNTERS[key]]['observed_max'])

    def test_rejects_unusable_counters(self):
        for rows in ('', 'nan,2', '0.1,-1', '-0.4,2', '1,3\n0.5,4', '0.1,3,4', '0.2,3.4'):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                self.write('mesh', 'Time,Value\n' + rows)
                counter_csv(self.folder / 'mesh.csv')

    def test_requires_render_scopes_and_expected_catalog(self):
        self.write('timers', 'Name,Count,Incl\nPostProcessing,7,0.1\n')
        with self.assertRaisesRegex(ValueError, 'render timings'):
            review(self.folder)
        self.write('count', 'Id,Type,Name\n0,Int64,STAT_RHIDraws\n')
        with self.assertRaisesRegex(ValueError, 'counter'):
            review(self.folder)
