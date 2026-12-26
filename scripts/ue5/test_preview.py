from pathlib import Path
import tempfile
import unittest

from preview import digest, package_name, publish


class PreviewTests(unittest.TestCase):
    def test_names(self):
        self.assertEqual(package_name('husk', '/Game/Generated/husk/a/husk_body.husk_body'),
                         'husk/a/husk_body.uasset')
        for path in ['husk/../a.a', 'husk/x.a', 'husk/husk:a.a', 'other/a.a', 'husk//a.a']:
            with self.subTest(path=path), self.assertRaises(ValueError):
                package_name('husk', '/Game/Generated/' + path)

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
