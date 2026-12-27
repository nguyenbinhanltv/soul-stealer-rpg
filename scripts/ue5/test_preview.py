from pathlib import Path
import tempfile
import unittest

from preview import digest, package_name, publish, source_name


class PreviewTests(unittest.TestCase):
    def test_names(self):
        self.assertEqual(package_name('husk', '/Game/Generated/husk/a/husk_body.husk_body'),
                         'husk/a/husk_body.uasset')
        for path in ['husk/../a.a', 'husk/x.a', 'husk/husk:a.a', 'other/a.a', 'husk//a.a']:
            with self.subTest(path=path), self.assertRaises(ValueError):
                package_name('husk', '/Game/Generated/' + path)

    def test_root_suffix_only_maps_the_original_skinned_node(self):
        for name in ['ronin', 'husk', 'wisp']:
            body = name + '_body'
            asset = dict(id=name, meshes=[body, 'sword'], bounds={'sword': []}, joints=['root', 'hips'])
            row = dict(kind='SkeletalMesh', path=f'/Game/{body}_root.{body}_root')
            self.assertEqual(source_name(asset, row), body)
            for changed in [dict(joints=['hips']), dict(meshes=[body, 'other']), dict(bounds={body: []})]:
                self.assertEqual(source_name({**asset, **changed}, row), body + '_root')
            for kind in ['AnimSequence', 'StaticMesh', 'Texture2D']:
                self.assertEqual(source_name(asset, dict(row, kind=kind)), body + '_root')
            self.assertEqual(source_name(asset, dict(row, path='/Game/other.other_root')), 'other_root')

    def test_publish_isolated(self):
        with tempfile.TemporaryDirectory() as root:
            source, project = Path(root) / 'Import', Path(root) / 'Game'
            target = project / 'Content/Generated'
            name = 'husk/husk_body.uasset'
            asset = source / 'Content/Generated' / name
            asset.parent.mkdir(parents=True)
            target.parent.mkdir(parents=True)
            (project / 'Saved').mkdir()
            asset.write_bytes(b'test')
            with self.assertRaisesRegex(ValueError, 'copy changed'):
                publish(source, project, {'packages': {name: '0' * 64}})
            self.assertFalse(target.exists())
            data = {'packages': {name: digest(asset)}}
            self.assertEqual(publish(source, project, data), target)
            self.assertEqual((target / name).read_bytes(), asset.read_bytes())
            self.assertFalse((target / name).samefile(asset))
            self.assertTrue((target / 'PondData/Scene.json').is_file())
            (target / name).write_bytes(b'edited')
            with self.assertRaises(FileExistsError):
                publish(source, project, data)
            self.assertEqual((target / name).read_bytes(), b'edited')
