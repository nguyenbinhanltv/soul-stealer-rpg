import unittest

import grove


class GroveTests(unittest.TestCase):
    def test_original_mesh_and_vertex_space(self):
        plan = grove.recipe()
        entry, = plan['assets']
        self.assertEqual(plan['revision'][:7], '09d97f4')
        self.assertEqual(entry['sha256'], grove.GLB)
        self.assertEqual(set(entry['bounds']), grove.MESHES)
        self.assertEqual(entry['bounds']['bamboo_stalk'][5], 614.55078125)
        self.assertEqual(entry['bounds']['bamboo_shoot'][2], -11.99951171875)

    def test_shader_equations_are_derived_from_web(self):
        shader = grove.shaders()
        self.assertEqual(set(shader), {'Bend', 'Cut', 'Wood', 'Heat'})
        self.assertIn('stalkShare * stalkShare', shader['Bend'])
        self.assertIn('atan2(vStalkAt.z, vStalkAt.x)', shader['Cut'])
        self.assertIn('smoothstep(0.012, 0.03, stalkDeep)', shader['Wood'])
        self.assertIn('exp(-stalkDeep * 24.0)', shader['Heat'])
        for text in shader.values():
            self.assertNotRegex(text, r'\$\{|\b(?:vec[234]|fract|mix|discard|gl_FrontFacing)\b')
