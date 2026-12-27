import tempfile
import unittest
import zlib
from pathlib import Path
from struct import pack

from check_picture import check


def chunk(kind, data):
    return pack('>I', len(data)) + kind + data + pack('>I', zlib.crc32(kind + data))


def fixture(folder):
    lines, files = [], []
    for i, screen in enumerate(['title', 'playing'] + ['picture'] * 10 + ['paused', 'picture', 'picture', 'paused', 'playing']):
        tick = {0: 0, 1: 46, 16: 100}.get(i, 47)
        style = 1 if i < 5 else 2 if i < 9 else 0
        x = -3.5 if 6 <= i < 12 else -1.5
        lines.append(f'Pond UI probe {i} {screen} tick {tick} camera {x} 2.0 0.0 style {style}')
        if i in (2, 6, 9):
            file = folder / f'hon-kiem-wave-1-spring-{i:032X}.png'
            # Only the PNG container is checked. Image content needs review on the device.
            file.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', pack('>IIBBBBB', 2560, 1440, 8, 6, 0, 0, 0))
                             + chunk(b'IDAT', bytes([i])) + chunk(b'IEND', b''))
            files.append(file)
            lines += ['Pond UI command inscription tick 47', f'Pond picture 2560 x 1440 saved {file.name}',
                      'Pond UI focus picture Saved']
    return '\n'.join(lines + ['LogExit: Exiting.']), files


class TestPicture(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.log, self.files = fixture(self.folder)

    def test_complete(self):
        self.assertIn('tick 47', check(self.log, self.folder))

    def test_rejects_movement_missing_style_or_unconfirmed_file(self):
        for original, altered in [
            ('8 picture tick 47', '8 picture tick 48'),
            ('16 playing tick 100', '16 playing tick 47'),
            ('10 picture', '10 playing'),
            ('camera -3.5', 'camera -1.5'),
            ('style 2', 'style 1'),
            ('picture Saved', 'picture'),
            ('inscription tick 47', 'inscription tick 99'),
            ('2560 x 1440', '1280 x 720'),
            ('saved hon-kiem', 'saved ../hon-kiem'),
            ('LogExit: Exiting.', 'LogTemp: Error: failed\nLogExit: Exiting.'),
        ]:
            with self.subTest(altered), self.assertRaises(ValueError):
                check(self.log.replace(original, altered), self.folder)

    def test_rejects_missing_duplicate_or_damaged_file(self):
        target = self.files[0]
        data = target.read_bytes()
        target.unlink()
        with self.assertRaises(ValueError):
            check(self.log, self.folder)
        for invalid in (data[:-1], data[:20] + bytes(4) + data[24:], data.replace(b'IDAT', b'IDAZ'),
                        self.files[-1].read_bytes()):
            target.write_bytes(invalid)
            with self.assertRaises(ValueError):
                check(self.log, self.folder)
