import unittest

import lotus


class LotusTest(unittest.TestCase):
    def test_mesh_and_palette_are_pinned(self):
        lotus.validate()
        self.assertEqual(len(lotus.SIGNS), len(set(lotus.SIGNS)))
        self.assertEqual(len(lotus.SIGNS), 11)

    def test_water_and_sign_channels(self):
        sign = lotus.paint(True)
        seal = lotus.paint(False)
        for program in [sign, seal]:
            self.assertNotIn('texture2D(', program)
            self.assertNotIn('${', program)
            self.assertIn('Texture2DSample(Field, FieldSampler,', program)
            self.assertIn('return Brush.paint(', program)
        self.assertIn('Texture2DSampleBias(Atlas, AtlasSampler,', sign)
        self.assertIn('.5 - U0.y * .5', sign)
        self.assertIn('Brush.brushRing(Field, FieldSampler,', seal)
        self.assertIn('atan2(vAt.x, vAt.y)', seal)
