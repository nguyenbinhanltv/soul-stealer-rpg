import json
import struct
import unittest

import light
import stage


class LightTest(unittest.TestCase):
    def test_web_surface_detail_and_wet_edge(self):
        def material(asset, name, double=False):
            return light.style(asset, dict(name=name, pbrMetallicRoughness={}, doubleSided=double))['params']

        expected = (('diorama', 'M_Stone', .75), ('diorama', 'M_Wood', .5),
                    ('diorama', 'M_Water', .4), ('props', 'M_Stone', .7), ('bell', 'M_Bronze', .6))
        for group, name, detail in expected:
            with self.subTest(asset=group, name=name):
                p = material(group, name)
                self.assertEqual((p['Detail'], p['Wet']), (detail, 1))
        bell = material('bell', 'M_Wood')
        self.assertEqual((bell['Rim'], bell['Lamp']), (.45, .8))
        leaf = material('diorama', 'M_Leaf', True)
        self.assertEqual(leaf['Wet'], 1)
        self.assertNotIn('Detail', leaf)
        self.assertEqual(material('props', 'M_Glow')['Wet'], 0)
        for actor in ('ronin', 'husk', 'wisp', 'blades'):
            self.assertFalse({'Detail', 'Wet'} & material(actor, 'M_Cloth').keys())

    def test_web_sources(self):
        light.verify()

    def test_pre_skin_span(self):
        doc = stage.glb((stage.SOURCE / 'husk.glb').read_bytes(), 'husk')
        low, span = light.rest_span(doc)
        self.assertAlmostEqual(low, 4.89501953125)
        self.assertAlmostEqual(low + span, 157.97119140625)
        for a in doc['accessors']:
            a['min'] = a['max'] = [0, 0, 0]
        with self.assertRaisesRegex(ValueError, 'Husk span'):
            light.rest_span(doc)

    def test_surface_coverage(self):
        parents, count = set(), 0
        for key in ['husk', 'diorama', 'props', 'bell', 'ronin', 'blades']:
            blob = (stage.SOURCE / (key + '.glb')).read_bytes()
            size, = struct.unpack_from('<I', blob, 12)
            doc = json.loads(blob[20:20 + size])
            for mat in doc['materials']:
                spec = light.style(key, mat)
                parents.add(spec['parent'])
                count += 1
                if key in ('husk', 'ronin') and mat['name'] == 'M_Glow':
                    self.assertEqual((spec['params']['Fire'], spec['tint']), (1, [0, 0, 0]))
                if key == 'ronin' and mat['name'] == 'M_Cloth':
                    self.assertAlmostEqual(spec['tint'][0], .8)
                    self.assertAlmostEqual(spec['params']['Rim'], 235 / 255 * 1.25)
                if key == 'blades' and mat['name'] == 'M_Silver':
                    self.assertEqual((spec['params']['Metal'], spec['params']['Rough']), (1, .2))
                if key == 'props' and mat['name'] == 'M_Stone':
                    self.assertEqual(spec['params']['Lamp'], .3)
        self.assertEqual(parents, set(light.PARENTS))
        self.assertEqual(count, 28)


if __name__ == '__main__':
    unittest.main()
