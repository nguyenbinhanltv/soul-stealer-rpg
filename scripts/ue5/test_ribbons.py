import unittest

import ribbons


class RibbonTests(unittest.TestCase):
    def test_knots_on_nine_shapes(self):
        rows = ribbons.hems()['forms']
        self.assertEqual(list(map(len, rows)), [1, 2, 3] * 3)
        self.assertEqual(rows[0][0], [0, -.236, 0, .62, .042])
        self.assertTrue(all(0 < w < length for shape in rows for _, _, _, length, w in shape))

    def test_silk_brush(self):
        code = ribbons.fragment()
        self.assertNotRegex(code, r'\b(?:vec[234]|mix|gl_FragColor|uniform|texture2D|discard)\b|\$\{')
        self.assertIn('return Brush.paint(cloth * whole, 0.90 * whole);', code)
        self.assertIn('Texture2DSample(Field, FieldSampler', code)
        self.assertIn('vAt.y > 0.86', code)
