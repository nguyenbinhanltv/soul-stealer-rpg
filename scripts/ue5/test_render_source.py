import unittest
from unittest.mock import patch

import coils
import ink
import render_source


class SharedRendererTests(unittest.TestCase):
    def test_world_helpers_cannot_change_the_pond_math_or_order(self):
        for name, before, after in [
                ('clear', 'field.time < LAST', 'field.time <= LAST'),
                ('clear', 'this.ground(dt,', 'this.ground(0,'),
                ('clear', '    const danger = ', '    this.calm = 0;\n    const danger = '),
                ('arcs', 'low = false', 'low = true'),
                ('arcs', 'low ? ORDER.stroke : ORDER.arc', 'low ? ORDER.arc : ORDER.stroke'),
                ('arcs', 'reflect: !low', 'reflect: low'),
                ('telegraphs', 'aboveEffects = false', 'aboveEffects = true'),
                ('telegraphs', 'ORDER.glint + 1', 'ORDER.glint + 2')]:
            with self.subTest(name=name, change=before):
                source = ink.source(name)
                changed = source.replace(before, after)
                self.assertNotEqual(source, changed)
                self.assertFalse(render_source.matches('vfx/' + name, changed, ink.HASHES[name]))

    def test_generated_pond_brush_and_warnings_match_the_release(self):
        for code, expected in [
                (coils.fragment(), '56ea0cad6e575fe6bfa4bc8e6cf5542218408085e1fab885dd32a9867f82024d'),
                (ink.glints(), '76b2beeb305725c0705fcb2efd73087b6a81c2df61c1d6f76d55a857f42c75f3'),
                (ink.fragment('telegraphs'), 'cc3f7b322d752e4986cadaedc8e99e79f8ac0dd1d72a479be469900c608a8b2c'),
                (ink.fragment('telegraphs', warnings=True), 'e3987a2e99d13008ad954cbed116c4721b4cf3fa83a9418e16ed09de8e52ee07')]:
            self.assertEqual(render_source.digest(code), expected)

    def test_context_narrowing_cannot_change_the_constructor_body(self):
        source = ink.source('arcs')
        original = ink.HASHES['arcs']
        self.assertTrue(render_source.matches('vfx/arcs', source, original))
        self.assertFalse(render_source.matches('vfx/arcs', source + '// drift', original))

    def test_reviewing_another_wrapper_cannot_change_the_pond_fragment(self):
        name = 'vfx/telegraphs'
        source = ink.source('telegraphs')
        original = ink.HASHES['telegraphs']
        _, blocks, reference = render_source.LAYERS[name]
        changed = source.replace('const FRAGMENT = /* glsl */ `', 'const FRAGMENT = /* glsl */ `\n// drift')
        self.assertNotEqual(changed, source)
        self.assertFalse(render_source.matches(name, source + '// drift', original))
        with patch.dict(render_source.LAYERS, {name: (render_source.digest(changed), blocks, reference)}):
            self.assertFalse(render_source.matches(name, changed, original))
