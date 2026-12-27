import shutil
import tempfile
import unittest
from pathlib import Path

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
