import unittest

import grade


class GradingTests(unittest.TestCase):
    def test_curve_and_inputs(self):
        code = grade.code()
        self.assertEqual(code.count('SceneTextureFetchFunc(Parameters,14,'), 4)
        self.assertIn('x *= 0.74', code)
        self.assertIn('peak.xxx', code)
        self.assertIn('c = grade.toneMap(c * uExposure);', code)
        self.assertIn('smoothstep(0.12, 0.62, edge)', code)
        self.assertIn('c += Bloom.rgb * uBloom;', code)
        self.assertNotRegex(code, r'\b(?:vec[234]|uniform|texture2D|gl_FragColor|mix|uRing|uWeather)\b')
