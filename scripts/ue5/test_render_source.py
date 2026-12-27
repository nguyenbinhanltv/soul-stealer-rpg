import unittest
from unittest.mock import patch

import ink
import render_source


class SharedRendererTests(unittest.TestCase):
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
