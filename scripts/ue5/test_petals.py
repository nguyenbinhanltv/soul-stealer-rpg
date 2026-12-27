import unittest

import petals


class MotionTests(unittest.TestCase):
    def test_gpu_motion(self):
        for layer in ('FALLING', 'FLOATING'):
            p, n = petals.motion(layer), petals.motion(layer, True)
            self.assertNotRegex(p, r'\b(?:vec[234]|mix|mod|varying|gl_Position|uniform|near|vColor)\b|\$\{')
            self.assertEqual(p.split('return float3(world.z')[0], n.split('return vNormalW;')[0])
            self.assertIn('petal.turn(', p)
            self.assertIn('float3(world.z, -world.x, world.y) * 100 - Base', p)
            self.assertIn('float3(-Base.y, Base.z, Base.x)', p)
            self.assertIn('float4(Seed, Phase)', p)
        self.assertIn('petal.wrap(p.xz', petals.motion('FALLING'))
        self.assertIn('-0.060', petals.motion('FALLING'))
        self.assertIn('-0.048', petals.motion('FLOATING'))
