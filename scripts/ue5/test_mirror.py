import unittest

import mirror
import stage


class MirrorTests(unittest.TestCase):
    def setUp(self):
        self.settings = {
            'lanterns': [[i, .15, i, 0, 1] for i in range(12)],
            'colors': {key: [.25, .5, .75] for key in ('Shallow', 'Deep', 'Key', 'Flame')},
        }
        self.scene = dict(version=1, revision=stage.REVISION, spring=self.settings)

    def test_reflection(self):
        code = mirror.reflection(self.scene)
        self.assertNotIn('HK_', code)
        self.assertIn('ScreenUV.x, 1 - ScreenUV.y', code)
        self.assertIn('Texture2DSampleLevel(Lake, LakeSampler', code)
        self.assertIn('uv), 1.1', code)
        self.assertIn('float2(-.10, .16)', code)
        self.assertIn('float3 places[8]', code)

    def test_reject_incomplete(self):
        with self.assertRaisesRegex(ValueError, 'revision'):
            mirror.reflection(dict(self.scene, revision='future'))
        self.settings['lanterns'] = self.settings['lanterns'][:7]
        with self.assertRaisesRegex(ValueError, 'water light'):
            mirror.reflection(self.scene)
