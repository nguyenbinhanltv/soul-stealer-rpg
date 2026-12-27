"""Stage the U01 tape without replacing user data, or verify a Development wave log."""
import argparse
import hashlib
from pathlib import Path
import re

REFERENCE = Path(__file__).resolve().parents[2] / 'docs/ue5/ordinary-12345.tape'
SHA256 = '4a4c4552d8927959a749f15523443735f0179e3d8c2d97c64fd58e84a31d9116'
SUMMARY = re.compile(r'Pond wave tick 1059 kills 32 points 345 hp 123 souls 35 fan 4 '
                     r'rng 3730415965 draws 532 poses ([1-9][0-9]*) passed 1')

SECOND = re.compile(r'Pond wave tick 2615 kills 71 points 815 hp 129\.5 souls 90 fan 4 '
                    r'rng 1375498773 draws 1260 wisps ([1-9][0-9]*) passed 1')
# All seven windups matter. Three are cut short and must never spawn a shot.
RANGED = (
    'windup tick 1505 foe 131 rig 1',
    'windup tick 1689 foe 148 rig 1',
    'bolt tick 1737 foe 148 rig 1',
    'deflect tick 1757',
    'windup tick 1857 foe 165 rig 1',
    'windup tick 2132 foe 193 rig 1',
    'bolt tick 2180 foe 193 rig 1',
    'windup tick 2323 foe 213 rig 1',
    'hit tick 2324',
    'windup tick 2355 foe 193 rig 1',
    'bolt tick 2371 foe 213 rig 1',
    'bolt tick 2403 foe 193 rig 1',
    'windup tick 2542 foe 213 rig 1',
)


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


def verify(log, metal=False, second=False):
    if re.search(r'Fatal error|Assertion failed|Ensure condition failed|: Error:', log, re.I):
        raise ValueError('engine error during wave')
    if metal and not re.search(r'LogMetal: Display:\s+Device ID:\s+\d+', log):
        raise ValueError('Metal device missing')
    rows = re.findall(r'LogTemp: Display: (Pond wave [^\r\n]+)', log)
    pattern = SECOND if second else SUMMARY
    result = pattern.fullmatch(rows[0]) if len(rows) == 1 else None
    if not result:
        raise ValueError('missing, repeated or divergent wave result')
    events = tuple(re.findall(r'LogTemp: Display: Pond ranged ([^\r\n]+)', log))
    if events != (RANGED if second else ()):
        raise ValueError('missing or divergent ranged events')
    if second:
        petals = re.findall(r'LogTemp: Display: Pond lotus ([^\r\n]+)', log)
        if petals != ['vertices 4347 indices 19872 seals 12 signs 12 sockets 1']:
            raise ValueError('incomplete offer mesh or missing sockets')
        flames = re.findall(r'LogTemp: Display: Pond fire ([^\r\n]+)', log)
        if flames != [
            'tick 1749 out 1 returned 0 vertices 6 ground 4',
            'tick 1762 out 0 returned 1 vertices 6 ground 4',
            'tick 2417 out 2 returned 0 vertices 12 ground 8',
        ]:
            raise ValueError('missing or divergent fire geometry')
        wisps = int(result.group(1))
        if wisps < 2:
            raise ValueError('incomplete Wisp pool')
        return dict(tick=2615, kills=71, points=815, hp=129.5, souls=90, blades=4,
                    rng=1375498773, draws=1260, wisps=wisps, ranged=len(events))
    return dict(tick=1059, kills=32, points=345, hp=123, souls=35, blades=4,
                rng=3730415965, draws=532, poses=int(result.group(1)))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--stage', type=Path, help='HonKiem/Saved/Diagnostics folder')
    mode.add_argument('--log', type=Path, help='Development -HonKiemWaveCapture log')
    parser.add_argument('--second', action='store_true', help='verify -HonKiemSecondWave')
    args = parser.parse_args()
    if args.stage:
        print(stage(args.stage))
    else:
        print(verify(args.log.read_text(encoding='utf-8', errors='replace'), second=args.second))
