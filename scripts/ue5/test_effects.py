"""Negative fixtures for U06. No Editor installation required."""
import hashlib
from pathlib import Path
import tempfile
import unittest
import wave

from effects import split_shared, verify
from stage import write


class EffectChecks(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.data = dict(rate=44100, souls=[1] * 13,
                         cues={'guard': dict(sound='a', gain=1, rate=1)}, effects={})
        for key in 'abcdefghijklmnopqrst':
            path = self.folder / ('HK_' + key + '.wav')
            with wave.open(str(path), 'wb') as writer:
                writer.setparams((1, 2, 44100, 1, 'NONE', 'PCM'))
                writer.writeframes(b'\x00\x02')
            self.data['effects'][key] = dict(sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                                              gain=1, rest=0, vary=0, echo=0, count=1)

    def run_check(self):
        write(self.folder / 'Cues.json', self.data)
        return verify(self.folder)

    def test_share_only_identical_pond_sources(self):
        base = {'effects': {'a': dict(self.data['effects']['a'], object='/Game/PondEffects/HK_a.HK_a')}}
        split_shared(self.data, base)
        self.assertEqual(self.data['shared'], ['a'])
        self.assertNotIn('a', self.data['effects'])
        self.assertEqual(self.data['cues']['guard']['sound'], 'a')
        self.assertIn('a', base['effects'])

    def test_reject_different_base_metadata_before_splitting(self):
        spec = dict(self.data['effects']['a'], object='/Game/PondEffects/HK_a.HK_a')
        base = {'effects': {'a': spec}}
        for key, value in [('sha256', '0' * 64), ('gain', 0.2), ('object', '/Game/Other/HK_a.HK_a')]:
            base['effects']['a'] = {**spec, key: value}
            with self.assertRaisesRegex(ValueError, 'a base'):
                split_shared(self.data, base)
            self.assertIn('a', self.data['effects'])

    def test_mistyped_effect(self):
        self.assertEqual(self.run_check(), self.data)
        self.data['cues']['guard']['sound'] = 'slassh'
        with self.assertRaisesRegex(ValueError, 'guard references missing sound slassh'):
            self.run_check()

    def test_bad_digest(self):
        self.data['effects']['c']['sha256'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'c digest'):
            self.run_check()

    def test_wrong_sample_count(self):
        self.data['effects']['s']['count'] += 1
        with self.assertRaisesRegex(ValueError, 's format'):
            self.run_check()
