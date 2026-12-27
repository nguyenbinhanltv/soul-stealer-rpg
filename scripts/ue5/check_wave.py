"""Stage the U01 tape without replacing user data, or verify a Development wave log."""
import argparse
import hashlib
from pathlib import Path
import re

REFERENCE = Path(__file__).resolve().parents[2] / 'docs/ue5/ordinary-12345.tape'
SHA256 = '4a4c4552d8927959a749f15523443735f0179e3d8c2d97c64fd58e84a31d9116'
SUMMARY = re.compile(r'Pond wave tick 1059 kills 32 points 345 hp 123 souls 35 fan 4 '
                     r'rng 3730415965 draws 532 poses ([1-9][0-9]*) passed 1')


def stage(diagnostics):
    data = REFERENCE.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError('U01 reference changed')
    target = diagnostics / 'U01' / REFERENCE.name
    target.parent.mkdir(exist_ok=True, parents=True)
    try:
        with target.open('xb') as out:
            out.write(data)
    except FileExistsError:
        if target.is_symlink() or target.read_bytes() != data:
            raise ValueError('existing replay differs, kept untouched: ' + str(target)) from None
    return target


def verify(log, metal=False):
    if re.search(r'Fatal error|Assertion failed|Ensure condition failed|: Error:', log, re.I):
        raise ValueError('engine error during wave')
    if metal and not re.search(r'LogMetal: Display:\s+Device ID:\s+\d+', log):
        raise ValueError('Metal device missing')
    rows = re.findall(r'LogTemp: Display: (Pond wave [^\r\n]+)', log)
    result = SUMMARY.fullmatch(rows[0]) if len(rows) == 1 else None
    if not result:
        raise ValueError('missing, repeated or divergent wave result')
    return dict(tick=1059, kills=32, points=345, hp=123, souls=35, blades=4,
                rng=3730415965, draws=532, poses=int(result.group(1)))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--stage', type=Path, help='HonKiem/Saved/Diagnostics folder')
    mode.add_argument('--log', type=Path, help='Development -HonKiemWaveCapture log')
    args = parser.parse_args()
    if args.stage:
        print(stage(args.stage))
    else:
        print(verify(args.log.read_text(encoding='utf-8', errors='replace')))
