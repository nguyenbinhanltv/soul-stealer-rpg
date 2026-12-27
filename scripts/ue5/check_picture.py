"""Check the Mac picture probe, using only files named by the corresponding run."""
import argparse
import hashlib
import re
import zlib
from pathlib import Path

STEPS = ['title', 'playing'] + ['picture'] * 10 + ['paused', 'picture', 'picture', 'paused', 'playing']
PROBE = re.compile(r'Pond UI probe (\d+) (\w+) tick (\d+) camera ([-.\d]+) ([-.\d]+) ([-.\d]+) style (\d+)')
PNG = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x0a\x00\x00\x00\x05\xa0'
FILE = re.compile(r'Pond picture 2560 x 1440 saved (hon-kiem-wave-1-spring-[A-F0-9]{32}\.png)\s*$')


def validate_png(data):
    if not data.startswith(PNG) or not data.endswith(b'\0\0\0\0IEND\xaeB\x60\x82'):
        raise ValueError('Expected a 2560 x 1440 PNG')
    pos = 8
    has_pixels = False
    while pos < len(data):
        size = int.from_bytes(data[pos:pos+4], 'big')
        end = pos + 8 + size
        kind = data[pos+4:pos+8]
        if end + 4 > len(data) or zlib.crc32(data[pos+4:end]) != int.from_bytes(data[end:end+4], 'big'):
            raise ValueError('Damaged PNG chunk')
        if kind == b'IDAT' and size:
            has_pixels = True
        if kind == b'IEND' and end + 4 != len(data):
            raise ValueError('Unexpected data after PNG')
        pos = end + 4
    if not has_pixels:
        raise ValueError('PNG has no image data')


def check(log, folder):
    if 'LogExit: Exiting.' not in log or re.search(r'Fatal error|Assertion failed|Ensure condition failed|: (?:Error|Fatal):', log, re.I):
        raise ValueError('Application did not exit cleanly')
    rows = PROBE.findall(log)
    if [(int(r[0]), r[1]) for r in rows] != list(enumerate(STEPS)):
        raise ValueError('Expected 17 picture stages including both entry paths and resume')
    tick = int(rows[2][2])
    if tick <= 0 or not all(int(r[2]) == tick for r in rows[2:16]) or int(rows[16][2]) <= tick:
        raise ValueError('Simulation did not freeze and then resume')
    if [r[-1] for r in rows[2:12]] != ['1'] * 3 + ['2'] * 4 + ['0'] * 3:
        raise ValueError('Expected ink, print and plain in that order')
    eye = [tuple(map(float, r[3:6])) for r in rows]
    # After a scroll the web camera eases into place. Only the live view must stay exact.
    if eye[6] == eye[5] or eye[12] != eye[15] or eye[2] != eye[13]:
        raise ValueError('Camera did not move or return to its original position')

    # A saved file alone is insufficient. The React status must acknowledge each write.
    events, digests = [], set()
    stage = None
    for line in log.splitlines():
        if match := PROBE.search(line):
            stage = int(match[1])
        if 'Pond UI command inscription ' in line:
            if stage not in (2, 6, 9) or not line.strip().endswith(f'tick {tick}'):
                raise ValueError('Picture requested outside a stationary capture stage')
            events.append(stage)
        elif 'Pond picture ' in line:
            match = FILE.search(line)
            if not match:
                raise ValueError('Unexpected picture name or resolution')
            path = folder / match[1]
            if path.is_symlink() or not path.is_file() or path.stat().st_size > 18 * 1024 * 1024:
                raise ValueError('Missing or unexpected picture file')
            data = path.read_bytes()
            validate_png(data)
            digests.add(hashlib.sha256(data).hexdigest())
            events.append('write')
        elif 'Pond UI focus picture' in line:
            events.append('saved' if line.strip().endswith('picture Saved') else 'failed')
    if events != [2, 'write', 'saved', 6, 'write', 'saved', 9, 'write', 'saved'] or len(digests) != 3:
        raise ValueError('Expected three distinct pictures with save acknowledgements')
    return f'Ink, print, plain at tick {tick}, resumed by tick {rows[16][2]}'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('log', type=Path)
    parser.add_argument('pictures', type=Path)
    args = parser.parse_args()
    print(check(args.log.read_text(errors='replace'), args.pictures))
