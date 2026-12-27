import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import stage
import garden


class StageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source = json.loads((stage.SOURCE / 'manifest.json').read_text(encoding='utf-8'))['assets']
        cls.manifest = dict(version=1, revision=stage.REVISION, assets=[
            dict(id=name, file=name + '.glb', sha256=source[name]['sha256'],
                 clips=list(source[name]['clips']), materials=source[name]['materials']) for name in stage.IDS
        ])

    def test_index(self):
        plan = stage.plan(self.manifest)
        self.assertEqual([len(a['clips']) for a in plan['assets']], [30, 8, 0, 0, 0])
        self.assertEqual([len(a['joints']) for a in plan['assets']], [122, 32, 0, 0, 0])
        self.assertEqual(sum(len(a['bounds']) for a in plan['assets']), 25)
        # bell_body is relative to its hinge, 250 cm above the rack origin.
        self.assertAlmostEqual(plan['assets'][4]['bounds']['bell_body'][2], -189.24560546875)
        self.assertEqual(stage.changes(plan, plan), dict.fromkeys(stage.IDS, 'same'))
        with self.assertRaisesRegex(ValueError, 'unexpected removal'):
            stage.changes(dict(plan, assets=plan['assets'][:-1]), plan)

    def test_changed_interchange_pipeline_requires_fresh_import(self):
        current = stage.plan(self.manifest)
        previous = dict(current, recipe='interchange-glb-3')
        self.assertEqual(stage.changes(current, previous), dict.fromkeys(stage.IDS, 'change'))

    def test_sword_atlas(self):
        recipe = stage.plan(self.manifest, with_blades=True)
        swords = recipe['assets'][-1]
        self.assertEqual(swords['id'], 'blades')
        self.assertEqual(len(swords['bounds']), 20)
        self.assertEqual(len(swords['materials']), 6)
        for form in ('slash', 'pierce', 'crush'):
            for kind in ('blade', 'light'):
                for tier in range(1, 4):
                    self.assertIn(f'{kind}_{form}_{tier}', swords['bounds'])
        self.assertEqual(stage.changes(recipe, stage.plan(self.manifest))['blades'], 'create')
        with self.assertRaisesRegex(ValueError, 'blades: SHA-256'):
            stage.describe(swords, {'blades.glb': '0' * 64})

    def test_garden_sources_are_separate(self):
        trees, scene = garden.recipe()['assets']
        self.assertEqual(set(trees['bounds']), garden.TREES)
        self.assertEqual(len(trees['meshes']), 15)
        self.assertEqual(scene, stage.plan(self.manifest)['assets'][2])
        self.assertNotIn('trees', stage.IDS)
        with self.assertRaisesRegex(ValueError, 'trees: SHA-256'):
            stage.describe(trees, {'trees.glb': '0' * 64})

    def test_invalid_input(self):
        with self.assertRaisesRegex(ValueError, 'duplicate key'):
            json.loads('{"sha256":"a","sha256":"b"}', object_pairs_hook=stage.unique)
        with self.assertRaisesRegex(ValueError, 'pond source'):
            stage.plan(dict(self.manifest, assets=self.manifest['assets'][:-1]))
        item = self.manifest['assets'][0]
        with self.assertRaisesRegex(ValueError, 'material list'):
            stage.describe(dict(item, materials=[]), {'ronin.glb': item['sha256']})
        with self.assertRaisesRegex(ValueError, 'invalid source'):
            stage.describe(dict(item, file='../ronin.glb'), {})
        with self.assertRaisesRegex(ValueError, 'mismatch'):
            stage.describe(dict(item, sha256='0' * 64), {})

    def test_isolated_copies(self):
        plan = stage.plan(self.manifest)
        with tempfile.TemporaryDirectory() as temp, patch.object(stage, 'OUT', Path(temp)):
            first = stage.prepare(plan)
            second = stage.prepare(plan)
            self.assertNotEqual(first, second)
            self.assertEqual((first / 'recipe.json').read_bytes(), (second / 'recipe.json').read_bytes())
            for entry in plan['assets']:
                copy = first / 'Input' / entry['file']
                self.assertFalse(copy.samefile(stage.SOURCE / entry['file']))
                self.assertEqual(copy.read_bytes(), (stage.SOURCE / entry['file']).read_bytes())
