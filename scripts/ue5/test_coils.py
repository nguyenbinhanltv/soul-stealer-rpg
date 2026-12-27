import unittest

import coils


class CoilsTests(unittest.TestCase):
    def test_edges(self):
        edges = coils.edges()['edges']
        self.assertEqual(len(edges), 9)
        self.assertEqual(edges[0], [.19, 1.15])
        self.assertEqual(edges[-1], [.2, 1.29])
        self.assertTrue(all(0 < base < tip < 3 for base, tip in edges))

    def test_brush(self):
        code = coils.fragment()
        self.assertNotRegex(code, r'\b(?:vec[234]|mix|gl_FragColor|uniform|textureLod|discard)\b|\$\{')
        self.assertIn('float4 HAIRS=float4(0.000000,0.304688,1.000000,0.333984);', code)
        self.assertIn('return Brush.paint((INK', code)
        self.assertEqual(code.count('Brush.lasts('), 2)
        self.assertIn('Texture2DSampleLevel(Field, FieldSampler', code)
