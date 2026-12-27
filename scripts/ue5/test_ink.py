"""Guard the shader inputs and conversion before opening the Editor."""
import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import digits
import flame
import ink
import signs
import storm


class BrushTests(unittest.TestCase):
    def test_storm_uses_circle_sector_and_warning_options(self):
        shader = ink.fragment('telegraphs', warnings=True)
        self.assertIn('vShape = Tint.r', shader)
        self.assertIn('round(Tint.g * 255.', shader)
        self.assertIn('lerp(.04231141, .75294222, Tint.b)', shader)
        self.assertIn('if (vShape < 0.5)', shader)
        self.assertIn('Brush.slice(', shader)
        strike = storm.lightning()
        self.assertIn('Brush.kindle(vTint)', strike)
        self.assertIn('float vPower = U1.y', strike)
        for text in (shader, strike):
            self.assertEqual(text.count('return Brush.paint('), 1)
            self.assertNotRegex(text, r'\b(?:mix|texture2D|vec[234]|gl_FragColor|uniform|discard|varying)\b')

    def test_parry_uses_the_original_star_and_brush_ring(self):
        text = ink.glints()
        self.assertIn('Brush.ray(vAt, 1.0, 0.038)', text)
        self.assertIn('Brush.brushRing(Field, FieldSampler,', text)
        self.assertIn('float vKind = kind == 5. ? 2. : kind;', text)
        self.assertIn('float4 vTint = float4(Tint.rgb, U1.y - 2. * kind)', text)
        self.assertEqual(text.count('return Brush.paint('), 4)
        self.assertNotRegex(text, r'\b(?:mix|texture2D|vec[234]|gl_FragColor|uniform|discard|varying)\b')

    def test_original_digit_edges_and_coverage(self):
        text = digits.fragment()
        self.assertIn('Texture2DSampleBias(Field, FieldSampler, vUv, -0.6).rg', text)
        self.assertIn('smoothstep(0.18, 0.62, ink.g)', text)
        self.assertIn('float4 vTint = float4(U1, U2)', text)
        self.assertIn('return Brush.paint(', text)
        self.assertNotRegex(text, r'\b(?:mix|texture2D|vec[234]|gl_FragColor|uniform|discard|varying)\b')
        atlas = b'probe'
        data = dict(width=1100, height=128, coverage=[dict(face=1500, edge=1600) for _ in range(11)],
                    advance=[.55] * 10 + [.52], sha256=hashlib.sha256(atlas).hexdigest())
        digits.validate(atlas, data)
        for invalid in [dict(width=1000), dict(sha256='0' * 64), dict(advance=[.55] * 11),
                        dict(coverage=data['coverage'][:-1] + [dict(face=1300, edge=0)])]:
            with self.assertRaises(ValueError):
                digits.validate(atlas, {**data, **invalid})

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
