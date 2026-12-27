import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import restore


class RestoreTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.project = Path(temp.name).resolve()
        self.content = self.project / 'Content'
        self.content.mkdir()
        steel = patch.object(restore, 'STEEL', hashlib.sha256(b'steel').hexdigest())
        steel.start()
        self.addCleanup(steel.stop)
        stream = io.BytesIO()
        with ZipFile(stream, 'w') as archive:
            base = 'unreal/HonKiem/Content/Generated/'
            archive.writestr(base + 'Surface/PondSteel.uasset', b'steel')
            scene = {'packages': {'Surface/PondSteel.uasset': restore.OLD_STEEL}}
            archive.writestr(base + 'PondData/Scene.json', json.dumps(scene))
            for name in restore.LEGACY_FOLDERS:
                archive.writestr(f'unreal/HonKiem/Content/{name}/Data/file', b'original')
        self.data = stream.getvalue()
        pin = patch.object(restore, 'LEGACY_SHA256', hashlib.sha256(self.data).hexdigest())
        pin.start()
        self.addCleanup(pin.stop)

    def test_wrong_archive_never_installs(self):
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            restore.restore(self.data + b'changed', self.project)
        self.assertEqual(list(self.content.iterdir()), [])

    def test_resume_and_repeat(self):
        folder = self.content / 'PondEffects/Data'
        folder.mkdir(parents=True)
        (folder / 'file').write_bytes(b'original')
        (folder / 'mine').write_bytes(b'edited')
        self.assertEqual(restore.restore(self.data, self.project), ['Generated', 'PondFonts', 'PondInk'])
        self.assertEqual(restore.restore(self.data, self.project), [])
        self.assertEqual((folder / 'mine').read_bytes(), b'edited')
        for name in restore.LEGACY_FOLDERS:
            self.assertEqual((self.content / name / 'Data/file').read_bytes(), b'original')

        generated = self.content / 'Generated'
        scene = json.loads((generated / 'PondData/Scene.json').read_bytes())
        self.assertEqual(scene['packages']['Surface/PondSteel.uasset'], restore.STEEL)
        self.assertEqual((generated / 'Surface/PondSteel.uasset').read_bytes(), b'steel')

    def test_bad_material_stops_before_install(self):
        with patch.object(restore, 'STEEL', '0' * 64):
            with self.assertRaisesRegex(ValueError, 'Scene package mismatch'):
                restore.restore(self.data, self.project)
        self.assertEqual(list(self.content.iterdir()), [])

    def test_last_folder_conflict_prevents_partial_install(self):
        folder = self.content / 'PondInk/Data'
        folder.mkdir(parents=True)
        (folder / 'file').write_bytes(b'local')
        with self.assertRaisesRegex(ValueError, 'Preserving'):
            restore.restore(self.data, self.project)
        self.assertEqual((folder / 'file').read_bytes(), b'local')
        self.assertEqual(list(self.content.iterdir()), [folder.parent])
        self.assertEqual(list(self.project.iterdir()), [self.content])

    def modern(self, *, version=(5, 9, 0), damage=False, omit=None):
        stream = io.BytesIO()
        base = 'unreal/HonKiem/Content/'
        scene = dict(engine=version, revision='09d97f40b903b91ea73883817802f3e9f656b5d9',
                     packages={'Surface/PondSteel.uasset': hashlib.sha256(b'new').hexdigest()})
        with ZipFile(stream, 'w') as z:
            z.writestr(base + 'Generated/PondData/Scene.json', json.dumps(scene))
            z.writestr(base + 'Generated/Surface/PondSteel.uasset', b'damaged' if damage else b'new')
            for name in restore.FOLDERS:
                if name != omit and name != 'Generated':
                    z.writestr(base + name + '/sample.uasset', b'data')
        return stream.getvalue()

    def apply(self, data):
        with patch.object(restore, 'SHA256', hashlib.sha256(data).hexdigest()):
            return restore.restore(data, self.project)

    def test_current_snapshot_verifies_without_rewriting_legacy_metadata(self):
        data = self.modern()
        self.assertEqual(self.apply(data), list(restore.FOLDERS))
        material = self.content / 'Generated/Surface/PondSteel.uasset'
        self.assertEqual(material.read_bytes(), b'new')
        self.assertEqual(self.apply(data), [])
        (self.content / 'PondWisp/sample.uasset').write_bytes(b'local')
        with self.assertRaisesRegex(ValueError, 'Preserving local changes'):
            self.apply(data)
        self.assertEqual((self.content / 'PondWisp/sample.uasset').read_bytes(), b'local')

    def test_offline_initial_590_still_checks_the_inventory(self):
        data = self.modern()
        with patch.object(restore, 'INITIAL_590', hashlib.sha256(data).hexdigest()):
            self.assertEqual(restore.restore(data, self.project), list(restore.FOLDERS))
            self.assertEqual(restore.restore(data, self.project), [])
        damaged = self.modern(damage=True)
        with patch.object(restore, 'INITIAL_590', hashlib.sha256(damaged).hexdigest()):
            with self.assertRaisesRegex(ValueError, 'scene mismatch'):
                restore.restore(damaged, self.project)

    def test_previous_stone_snapshot_is_offline_only(self):
        data = self.modern()
        with patch.object(restore, 'STONE_590', hashlib.sha256(data).hexdigest()), \
                patch.object(restore, 'PROJECT', self.project), \
                patch.object(restore.subprocess, 'check_output', return_value=data), \
                patch('sys.argv', ['restore.py']), patch('sys.stderr', new_callable=io.StringIO):
            with self.assertRaises(SystemExit):
                restore.main()
            self.assertFalse(any(self.content.iterdir()))
            self.assertTrue(restore.restore(data, self.project))
            self.assertFalse(restore.restore(data, self.project))

    def test_github_rejects_a_valid_but_outdated_snapshot(self):
        data = self.modern()
        with patch.object(restore, 'INITIAL_590', hashlib.sha256(data).hexdigest()), \
                patch.object(restore, 'PROJECT', self.project), \
                patch.object(restore.subprocess, 'check_output', return_value=data), \
                patch('sys.argv', ['restore.py']), patch('sys.stderr', new_callable=io.StringIO) as err:
            with self.assertRaises(SystemExit):
                restore.main()
            self.assertIn('SHA-256 mismatch', err.getvalue())
        self.assertEqual(list(self.content.iterdir()), [])

    def test_invalid_scene_never_installs(self):
        for change in [dict(version=[5, 6, 1]), dict(damage=True), dict(omit='PondStorm')]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                self.apply(self.modern(**change))
        self.assertEqual(list(self.content.iterdir()), [])

    def test_last_current_folder_conflict_keeps_every_other_folder_absent(self):
        last = self.content / 'PondWisp'
        last.mkdir()
        (last / 'sample.uasset').write_bytes(b'custom')
        with self.assertRaisesRegex(ValueError, 'Preserving local changes'):
            self.apply(self.modern())
        self.assertEqual(list(self.content.iterdir()), [last])
        self.assertEqual((last / 'sample.uasset').read_bytes(), b'custom')
