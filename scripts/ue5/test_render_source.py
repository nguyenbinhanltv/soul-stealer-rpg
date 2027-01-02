import unittest
from unittest.mock import patch

import coils
import digits
import flame
import grade
import grove
import ink
import light
import lotus
import render_source
import sky
import stage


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

    def test_the_scenery_of_the_web_cannot_change_the_light_of_the_pond(self):
        pins = {name: {pin} for name, pin in {**light.PINS, **sky.HASHES}.items()}
        pins['world/diorama'] = light.DIORAMA
        pins['actors/grove'] = {grove.ACTOR}
        for name, before, after in [
                ('world/diorama', 'rim: 0.3, detail: 0.75', 'rim: 0.3, detail: 0.7'),
                ('world/lanterns', '0.9 + 0.07', '0.9 + 0.08'),
                ('world/lights', 'const REACH = 15', 'const REACH = 16'),
                ('world/lights', 'if (!kept) return;', ''),
                ('world/lights', 'palette.keyDirection, DISTANCE', 'palette.keyDirection, 30'),
                ('world/diorama', 'light && !env.kept ?', 'light ?'),
                ('aim', 'shadow.camera.right * 2', 'shadow.camera.right'),
                ('world/greatBell', 'rim: 0.45', 'rim: 0.5'),
                ('stylized', 'if (env.season) dress(shader);', 'dress(shader);'),
                ('stylized', 'env.air ? VERTEX_AIR : VERTEX_WIND', 'VERTEX_AIR'),
                ('actors/grove', 'LEANS * (0.75', 'LEANS * (0.7'),
                ('world/lanterns', 'env.air && plainerLantern', 'plainerLantern'),
                ('world/lanterns', 'swept && !sim.workshop?.site ? 1 : 0', 'swept ? 1 : 0'),
                ('environment', 'if (!scenery) return;', ''),
                ('environment', 'new Vector4(0, 0, 0, 0) }', 'new Vector4() }'),
                ('stylized', '!defined(ST_STAGE) && (', '('),
                ('palette', 'if (!omen) palette.keyIntensity', 'palette.keyIntensity'),
                ('palette', 'flags.dusk && DUSK', 'DUSK'),
                ('world/sky', '(flags.moonpath ?', '(!flags.moonpath ?'),
                ('world/lights', 'const HUSHED = 0.85', 'const HUSHED = 0.8'),
                ('actors/player', '!bearing && flags.clips &&', '!bearing &&'),
                ('actors/player', "if (player.action === 'moon') return", "if (player.action !== 'moon') return"),
                ('actors/player', "player.action === 'dash' || isPassing(player)", 'isPassing(player)'),
                ('actors/player', 'M_Hair: 0.6', 'M_Hair: 0.7')]:
            with self.subTest(name=name):
                source = (stage.ROOT / 'src/render' / (name + '.ts')).read_text(encoding='utf-8')
                known = pins[name]
                changed = source.replace(before, after)
                self.assertNotEqual(source, changed)
                self.assertTrue(any(render_source.matches(name, source, pin) for pin in known))
                self.assertFalse(any(render_source.matches(name, changed, pin) for pin in known))
                self.assertFalse(any(render_source.matches(name, source + '// drift', pin) for pin in known))

    def test_the_arc_of_the_lords_does_not_reach_the_pond(self):
        pins = {'vfx/telegraphs': ink.HASHES['telegraphs'], 'vfx/clear': ink.HASHES['clear'], 'vfx/bolts': flame.BOLTS}
        for name, before, after in [
                ('vfx/telegraphs', 'd = front - vSize.z * 0.5', 'd = front - vSize.z'),
                ('vfx/telegraphs', 'vShape > 2.5 ? vSize.z : r', 'vShape > 1.5 ? vSize.z : r'),
                ('vfx/telegraphs', 'vShape < 1.5', 'vShape < 2.5'),
                ('vfx/telegraphs', 'line: 2, band: 3', 'line: 3, band: 2'),
                ('vfx/telegraphs', 'snap == 0.0', 'snap >= 0.0'),
                ('vfx/telegraphs', 'if (snap < 0.0) {', 'if (snap <= 0.0) {'),
                ('vfx/clear', "shape === 'band'", "shape !== 'circle'"),
                ('vfx/clear', 'distance > radius + ROOM', 'distance > radius'),
                ('vfx/bolts', "Pick<Kit, 'uniforms'>", 'any')]:
            with self.subTest(name=name, change=before):
                source = (stage.ROOT / 'src/render' / (name + '.ts')).read_text(encoding='utf-8')
                changed = source.replace(before, after)
                self.assertNotEqual(source, changed)
                self.assertTrue(render_source.matches(name, source, pins[name]))
                self.assertFalse(render_source.matches(name, changed, pins[name]))
                self.assertFalse(render_source.matches(name, source + '// drift', pins[name]))
        for text in ink.source('telegraphs'), ink.source('clear'):
            self.assertNotIn('band', text)
            self.assertNotIn('foil', text)

    def test_what_the_foes_of_the_tower_wear_does_not_reach_the_pond(self):
        for name, before, after in [
                ('actors/weld', 'hides(shader, material);', 'hides(shader, plain);'),
                ('actors/weld', "vSurface.y;'", "vSurface.x;'"),
                ('actors/weld', 'limelight(shader, material);', 'limelight(shader, plain);'),
                ('actors/enemyView', 'dressed(kind, familyOf', 'dressed(other, familyOf')]:
            with self.subTest(name=name, change=before):
                source = (stage.ROOT / 'src/render' / (name + '.ts')).read_text(encoding='utf-8')
                changed = source.replace(before, after)
                self.assertNotEqual(source, changed)
                self.assertTrue(render_source.matches(name, source, light.PINS[name]))
                self.assertFalse(render_source.matches(name, changed, light.PINS[name]))

    def test_the_layers_of_the_open_world_do_not_reach_the_pond(self):
        pins = {'post': grade.POST, 'vfx/arcs': ink.HASHES['arcs'], 'vfx/glints': ink.HASHES['glints'], 'vfx/shading': ink.HASHES['shading']}
        for name, before, after in [
                ('post', '  #else\n  c += vec3(0.16', '  #endif\n  c += vec3(0.16'),
                ('post', 'edge) * 0.62 * uFrame', 'edge) * 0.63 * uFrame'),
                ('post', '#ifdef SLIPS\nuniform', 'uniform'),
                ('vfx/arcs', '#ifdef DEEP\n  if (vHand', '#ifndef DEEP\n  if (vHand'),
                ('vfx/arcs', 'if (vHand > 2.5)', 'if (vHand > 1.5)'),
                ('vfx/arcs', 'hand: HAND.sheet,', 'hand: HAND.threads,'),
                ('vfx/glints', '...BUNDLES }', '...BUNDLES, star: 1 }'),
                ('vfx/shading', "new Color('#10191a')", "new Color('#10191b')")]:
            with self.subTest(name=name, change=before):
                source = (stage.ROOT / 'src/render' / (name + '.ts')).read_text(encoding='utf-8')
                changed = source.replace(before, after)
                self.assertNotEqual(source, changed)
                self.assertTrue(render_source.matches(name, source, pins[name]))
                self.assertFalse(render_source.matches(name, changed, pins[name]))
                self.assertFalse(render_source.matches(name, source + '// drift', pins[name]))
        for text in ink.source('arcs'), ink.source('glints'), ink.source('shading'), grade.code():
            for word in '#ifdef DEEP', 'SLIPS', 'uSlip', './hands':
                self.assertNotIn(word, text)

    def test_the_other_callings_of_the_tower_do_not_reach_the_pond(self):
        pins = {'palette': light.PINS['palette'], 'emblems': lotus.EMBLEMS, 'vfx/lotuses': lotus.LOTUS, 'vfx/numbers': digits.NUMBERS}
        for name, before, after in [
                ('palette', "aftershock: c('#6fd6e8')", "aftershock: c('#6fd6e9')"),
                ('palette', "bones: c('#9fd8d0')", "bones: c('#9fd8d1')"),
                ('emblems', '  twinforce:', '  bones:'),
                ('emblems', '  gather:', '  bones:'),
                ('vfx/lotuses', '...OATH_ORDER])]', '])]'),
                ('vfx/lotuses', 'const CLOSED = 0.1', 'const CLOSED = 0.2'),
                ('vfx/lotuses', '|| sim.vows.length)', '|| sim.gifts.length)'),
                ('vfx/numbers', "'halfmoon', 'turned'", "'halfmoon', 'flight', 'turned'"),
                ('vfx/numbers', '? FACE : BLADE_FACE', '? BLADE_FACE : FACE')]:
            with self.subTest(name=name, change=before):
                path = 'src/emblems.ts' if name == 'emblems' else 'src/render/' + name + '.ts'
                source = (stage.ROOT / path).read_text(encoding='utf-8')
                changed = source.replace(before, after)
                self.assertNotEqual(source, changed)
                self.assertTrue(render_source.matches(name, source, pins[name]))
                self.assertFalse(render_source.matches(name, changed, pins[name]))
                self.assertFalse(render_source.matches(name, source + '// drift', pins[name]))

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
