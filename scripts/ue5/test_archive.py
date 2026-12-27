import tempfile
from pathlib import Path
import unittest
from zipfile import ZipFile

from package import verify_archive


class ArchiveFixtures(unittest.TestCase):
    """Artificial headers test rejection paths. They are not executable builds."""
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / 'log.txt').write_text('done')

    def test_logs_alone_do_not_count(self):
        for target in ('Mac', 'Win64', 'Android'):
            with self.subTest(target=target), self.assertRaises(SystemExit):
                verify_archive(self.root, target)

    def test_signing_files_block_archiving(self):
        for name in ('signing.JKS', 'key.properties', 'fixture.p12'):
            with self.subTest(name=name):
                (self.root / name).touch()
                with self.assertRaisesRegex(SystemExit, 'signing'):
                    verify_archive(self.root, 'Android')
                (self.root / name).unlink()

    def test_windows_requires_game_and_cook(self):
        game = self.root / 'Windows/HonKiem/Binaries/Win64/HonKiem.exe'
        game.parent.mkdir(parents=True)
        exe = b'MZ' + bytes(58) + (64).to_bytes(4, 'little') + b'PE\0\0\x64\x86' + bytes(16) + b'\x02\0\x0b\x02'
        (self.root / 'HonKiem.exe').write_bytes(exe)
        with self.assertRaisesRegex(SystemExit, 'x64'):
            verify_archive(self.root, 'Win64')
        game.write_bytes(exe)
        with self.assertRaisesRegex(SystemExit, 'pack'):
            verify_archive(self.root, 'Win64')
        pack = self.root / 'Windows/HonKiem/Content/Paks/HonKiem-Windows.pak'
        pack.parent.mkdir(parents=True)
        pack.write_bytes(b'fixture')
        verify_archive(self.root, 'Win64')
        for bad in (exe[:64], exe.replace(b'\x64\x86', b'\x4c\x01'), exe[:-3] + b'\x20\x0b\x02'):
            game.write_bytes(bad)
            with self.assertRaisesRegex(SystemExit, 'x64'):
                verify_archive(self.root, 'Win64')

    def test_requires_one_arm64_game_apk(self):
        path = self.root / 'HonKiem-arm64.apk'
        path.write_bytes(b'not a zip')
        lib = 'lib/arm64-v8a/libUnreal.so'
        header = b'\x7fELF\x02\x01\x01' + bytes(9) + b'\x03\0\xb7\0'
        with self.assertRaisesRegex(SystemExit, 'arm64'):
            verify_archive(self.root, 'Android')
        for target, data in [(lib, header[:10]), (lib, header[:-2] + b'\x3e\0'),
                             ('lib/x86_64/libUnreal.so', header)]:
            with ZipFile(path, 'w') as archive:
                archive.writestr('AndroidManifest.xml', b'fixture')
                archive.writestr(target, data)
            with self.assertRaisesRegex(SystemExit, 'arm64'):
                verify_archive(self.root, 'Android')
        with ZipFile(path, 'w') as archive:
            archive.writestr(lib, header)
        with self.assertRaisesRegex(SystemExit, 'arm64'):
            verify_archive(self.root, 'Android')
        with ZipFile(path, 'a') as archive:
            archive.writestr('AndroidManifest.xml', b'fixture')
        verify_archive(self.root, 'Android')
        (self.root / 'copy.apk').write_bytes(path.read_bytes())
        with self.assertRaisesRegex(SystemExit, 'arm64'):
            verify_archive(self.root, 'Android')
