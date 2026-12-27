import hashlib
import io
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
        stream = io.BytesIO()
        with ZipFile(stream, 'w') as archive:
            for name in restore.FOLDERS:
                archive.writestr(f'unreal/HonKiem/Content/{name}/Data/file', b'original')
        self.data = stream.getvalue()
        pin = patch.object(restore, 'SHA256', hashlib.sha256(self.data).hexdigest())
        pin.start()
        self.addCleanup(pin.stop)

    def test_wrong_archive_never_installs(self):
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            restore.restore(self.data + b'changed', self.project)
        self.assertEqual(list(self.content.iterdir()), [])

    def test_resume_and_repeat(self):
        folder = self.content / 'Generated/Data'
        folder.mkdir(parents=True)
        (folder / 'file').write_bytes(b'original')
        (folder / 'mine').write_bytes(b'edited')
        self.assertEqual(restore.restore(self.data, self.project), list(restore.FOLDERS[1:]))
        self.assertEqual(restore.restore(self.data, self.project), [])
        self.assertEqual((folder / 'mine').read_bytes(), b'edited')
        for name in restore.FOLDERS:
            self.assertEqual((self.content / name / 'Data/file').read_bytes(), b'original')

    def test_last_folder_conflict_prevents_partial_install(self):
        folder = self.content / 'PondInk/Data'
        folder.mkdir(parents=True)
        (folder / 'file').write_bytes(b'local')
        with self.assertRaisesRegex(ValueError, 'Preserving'):
            restore.restore(self.data, self.project)
        self.assertEqual((folder / 'file').read_bytes(), b'local')
        self.assertEqual(list(self.content.iterdir()), [folder.parent])
        self.assertEqual(list(self.project.iterdir()), [self.content])
