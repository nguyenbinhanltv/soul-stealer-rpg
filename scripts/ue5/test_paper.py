import unittest
from unittest.mock import patch

import paper


class PaperTests(unittest.TestCase):
    def test_ink_and_woodblock(self):
        text = paper.code()
        self.assertIn('float steps = 5.0;', text)
        self.assertIn('float3 pigment = lerp(', text)
        self.assertIn('uPrint > .5 ? .0016 : .05', text)
        self.assertIn('margin = 0.028;', text)
        self.assertIn('margin = 0.045;', text)
        self.assertEqual(text.count('brush.bend('), 2)
        self.assertEqual(text.count('depthAt('), 6)
        self.assertEqual(text.count('brush.patches('), 1)
        self.assertIn('GetSceneTextureViewSize(14).zw', text)
        self.assertIn('140.0 / 139.5', text)
        self.assertIn('World.z * .01', text)
        self.assertIn('sum /= 16.0;', text)
        self.assertIn('1 - Viewport.y', text)
        for old in ('gl_FragColor', 'texture2D(', 'uUnproject', 'vec2(', 'vec3(', '#ifdef', 'mix('):
            self.assertNotIn(old, text)

    def test_packaged_material_is_included(self):
        # The brush is loaded by name. Nothing else references its asset during cook.
        game = paper.DEST.parents[1] / 'Config/DefaultGame.ini'
        self.assertIn(f'+DirectoriesToAlwaysCook=(Path="/Game/{paper.DEST.name}")', game.read_text().splitlines())
        ignore = paper.DEST.parents[2] / '.gitignore'
        self.assertIn(f'/HonKiem/Content/{paper.DEST.name}/', ignore.read_text().splitlines())

    def test_changed_source_stops_import(self):
        with patch.object(paper, 'PAINT', 'changed'), self.assertRaises(ValueError):
            paper.code()
