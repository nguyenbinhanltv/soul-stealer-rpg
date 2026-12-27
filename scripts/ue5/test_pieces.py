import shutil
import tempfile
import unittest
from pathlib import Path

import forge
import myriad
import pieces
import stage


class PiecesTests(unittest.TestCase):
    def test_steel_from_original_glb(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / 'Input').mkdir()
            shutil.copyfile(stage.SOURCE / 'blades.glb', folder / 'Input/blades.glb')
            value = pieces.process(folder)
            glb = stage.glb((folder / 'pieces.glb').read_bytes(), 'pieces')
            self.assertIn('KHR_mesh_quantization', glb['extensionsRequired'])
            self.assertEqual(len(glb['meshes']), 38)
            self.assertEqual([len(f['parts']) for f in value['forms']], [0, 3, 8, 0, 2, 7, 1, 3, 5])
            self.assertEqual(sum(m['visible'] for m in value['meshes'].values()), 27160)
            self.assertEqual(sum(f['count'] for f in value['forms']), 27208)

    def test_lights_and_guard_from_original_sword(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / 'Input').mkdir()
            shutil.copyfile(stage.SOURCE / 'onesword.glb', folder / 'Input/onesword.glb')
            value = myriad.process(folder)
            self.assertEqual([f['id'] for f in value['forms']], ['blade_one'])
            self.assertEqual(value['forms'][0]['parts'], [[0, .33, 0, .55, 0, 0, -1, 5, 0, 0, 0, 0, 0]])
            self.assertEqual([m['visible'] for m in value['meshes'].values()], [7434, 2136])
            self.assertEqual(value['meshes']['blade_one_piece_0']['bounds'][5], 143.00537109375)
            for layer, groups in [('ghosts', {0}), ('light', {0, 1})]:
                shape = value[layer]
                self.assertEqual({v[4] for v in shape['vertices']}, groups)
                self.assertEqual(set(shape['indices']), set(range(len(shape['vertices']))))
            for name in ['Phantom', 'SwordLight']:
                code = (folder / (name + '.ush')).read_text(encoding='utf-8')
                self.assertIn('Texture2DSample(Field, FieldSampler,', code)
                self.assertNotIn('texture2D(', code)
                self.assertNotIn('gl_FragColor', code)

    def test_engraved_steel_uses_tip_to_grip_span(self):
        spec = forge.recipe()
        self.assertEqual(spec['assets'][0]['sha256'], myriad.SWORD)
        self.assertEqual(spec['span'], [143.00537109375, -179.1015625])
        self.assertEqual(set(spec['surfaces']), {'M_Silver', 'M_Bronze'})
        self.assertEqual(spec['surfaces']['M_Silver']['params']['Metal'], 1)
        self.assertAlmostEqual(spec['surfaces']['M_Bronze']['params']['Metal'], 179 / 255)
