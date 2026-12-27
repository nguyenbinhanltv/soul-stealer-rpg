import unittest

import sky


class SkyTests(unittest.TestCase):
    def test_shader_conversion(self):
        code = sky.sky_code()
        self.assertNotRegex(code, r'\b(?:mix|texture2D|textureLod|vec[234]|gl_FragColor|uniform|fract|atan)\b|\$\{')
        self.assertIn('float3(Ray.y, -Ray.z, -Ray.x)', code)
        self.assertEqual(code.count('dome.ridge(Field, FieldSampler,'), 2)
        self.assertIn('i < 3', code)
        self.assertIn('uDiscShape.x + 0.00013', code)
        self.assertIn('return c;', code)

    def test_pinned_palettes(self):
        result = sky.palette()
        self.assertEqual(list(result), ['spring', 'summer', 'autumn', 'winter'])
        self.assertEqual(result['spring']['skyHorizon'], 'c98f9f')
        self.assertEqual(result['spring']['disc'], 'ffe9e0')
        self.assertEqual(len({row['skyHorizon'] for row in result.values()}), 4)
