"""Guard the shader inputs and conversion before opening the Editor."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import flame
import ink
import signs


class BrushTests(unittest.TestCase):
    def test_shader_channels(self):
        arc, sector = ink.fragment('arcs'), ink.fragment('telegraphs')
        for text in (arc, sector):
            self.assertEqual(text.count('return Brush.paint('), 1)
            self.assertIn('return float4(0,0,0,0);', text)
            self.assertIn('saturate(cover)', text)
            self.assertNotRegex(text, r'\b(?:mix|texture2D|vec[234]|gl_FragColor|uniform|discard|varying)\b|\$\{')
        self.assertEqual(arc.count('Texture2DSampleBias(Field, FieldSampler,'), 2)
        self.assertIn('float4(U0, U1)', arc)
        self.assertIn('Brush.slice(vAt, vSize.y, r)', sector)
        self.assertIn('if (d > 0.35)', sector)

    def test_sword_fingers_and_bell(self):
        pointing, bell = signs.fragment('pointing'), signs.fragment('bell')
        for text in (pointing, bell):
            self.assertNotRegex(text, r'\b(?:mix|texture2D|vec[234]|gl_FragColor|uniform|discard|varying)\b|\$\{|return;')
            self.assertIn('saturate(cover)', text)
        self.assertEqual(pointing.count('return Brush.paint('), 2)
        self.assertIn('vSign = U2.x, vLong = U2.y', pointing)
        self.assertIn('float3 vAt = float3(U0, U1.x)', bell)
        self.assertIn('Brush.brushLine(', bell)
        self.assertIn('Texture2DSample(Field, FieldSampler,', bell)

    def test_foe_and_returned_fire(self):
        shader = flame.fragment()
        self.assertEqual(shader.count('Texture2DSample(Field, FieldSampler,'), 2)
        self.assertIn('Eye.z < 0.0 ? .35 : 1.', shader)
        self.assertIn('lerp(uDeep, uHisDeep, vHis)', shader)
        self.assertIn('return Brush.paint(c * shape * vPower', shader)
        self.assertNotRegex(shader, r'\b(?:mix|texture2D|vec[234]|uniform|discard|varying)\b|\$\{')

    def test_unapproved_source(self):
        with tempfile.TemporaryDirectory() as d, patch.object(ink, 'ROOT', Path(d)):
            path = Path(d) / 'src/render/vfx/arcs.ts'
            path.parent.mkdir(parents=True)
            path.write_text('// drift', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, '09d97f4'):
                ink.source('arcs')
