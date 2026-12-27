"""Stage the U01 tape without replacing user data, or verify a Development wave log."""
import argparse
import hashlib
import json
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


FULL = {
    'ordeal': (71, 815, 130., 97, 4, 743663103, 1262, 5079, 23),
    'ordinary': (77, 885, 130., 97, 4, 664569306, 1405, 5603, 23),
    'bear': (77, 885, 136., 97, 4, 160616030, 1393, 5603, 11),
    'call': (75, 860, 125.25, 100, 3, 1743993355, 1354, 5478, 45),
}


def milestones(call, bear=False):
    events = ['109 waveStart', '1059 waveClear', '1296 waveStart', '1956 intentReady']
    if call:
        events += ['1957 myriad', '2001 myriadRise', '2121 myriadGather', '2163 myriadFall']
    end = 2508 if call else 2615
    strike = 'boltCaught' if bear else 'skyfall'
    return [*events, f'{end} waveClear', f'{end} ordeal', f'{end+224} {strike}',
            f'{end+330} {strike}', f'{end+487} {strike}', f'{end+487} ordealPassed',
            '3308 waveStart' if call else '3415 waveStart' if bear else '3487 waveStart']


# The reference and guard tapes share the same storm. Count distinct simulation
# ticks, since a frozen hit can be drawn on several consecutive display frames.
STORM = ((253, 2761, 2839, 1.9), (254, 2867, 2945, 1.9), (255, 2988, 3102, 4.8))
CHARGES = ((2839, 4), (2945, 8), (3102, 16), (3549, 15), (3553, 14), (3554, 13), (3557, 12), (3563, 11))


# [first tick, last tick, target, first star or zero], checked against
# createSim() by the ordinary tape in native/pond.check.mjs.
PARRY_SPANS = json.loads((Path(__file__).parent / 'native/parry-spans.json').read_bytes())


def verify_parry(log):
    expected = {tick: (target, bool(star and tick >= star))
                for first, last, target, star in PARRY_SPANS for tick in range(first, last + 1)}
    rows = re.findall(r'Pond parry (\d+) id (-?\d+) left ([0-9.]+) vertices (\d+)', log)
    if not rows or len(rows) != log.count('Pond parry '):
        raise ValueError('missing or malformed parry measurements')
    ticks = []
    for at, owner, seconds, count in rows:
        tick, left, vertices = int(at), float(seconds), int(count)
        star = left <= .28
        if expected.get(tick) != (int(owner), star) or not 0 <= left <= .5:
            raise ValueError(f'unexpected parry warning at {tick}')
        # A spent ring disappears at contact. Very small positive remaining
        # times also print as 0.000000000, with the ring still allocated.
        if vertices not in ((4, 8) if not left else (8,) if star else (4,)):
            raise ValueError(f'incorrect parry geometry at {tick}')
        ticks.append(tick)
    if ticks != sorted(ticks) or set(ticks) != set(expected):
        raise ValueError('parry warning sequence')
    return dict(ticks=len(expected), stars=sum(star for _, star in expected.values()))


def verify_storm(log, bear=False):
    """Verify the circles and lightning emitted by -HonKiemMeasureStorm."""
    circles = re.findall(r'Pond circle (\d+) id (\d+) radius (\S+) fill (\S+) snap (\S+) presence (\S+) '
                         r'pattern (\d+) yellow (\d+)', log)
    if len(circles) != log.count('Pond circle ') or {int(row[1]) for row in circles} != {s[0] for s in STORM}:
        raise ValueError('unexpected or incomplete storm circle')
    for owner, start, hit, radius in STORM:
        rows = [row for row in circles if int(row[1]) == owner]
        ticks = [int(row[0]) for row in rows]
        if sorted(set(ticks)) != list(range(start, hit + 11)) or sorted(ticks) != ticks:
            raise ValueError(f'storm circle timing {owner}')
        last = 0.
        for tick, _, width, fill, snap, visible, pattern, yellow in rows:
            age = int(tick) - hit
            impact = max(.001, age / 10.2) if age >= 0 else 0.
            f = float(fill)
            if not (float(width) == radius and last <= f <= 1 and (f == 1) == (age >= 0)
                    and abs(float(snap) - impact) <= 1e-6 and 0 <= float(visible) <= 1
                    and (age < 0 or float(visible) == 1) and pattern == yellow == '0'):
                raise ValueError(f'invalid storm fill or impact {owner} at tick {tick}')
            last = f

    bolts = [tuple(map(int, row)) for row in re.findall(
        r'Pond lightning (\d+) links (\d+) vertices (\d+) laden (\d+)', log)]
    if not bolts or len(bolts) != log.count('Pond lightning '):
        raise ValueError('incomplete lightning trace')
    ticks = [row[0] for row in bolts]
    if sorted(ticks) != ticks:
        raise ValueError('lightning out of order')
    for tick, links, vertices, power in bolts:
        if not (0 < links <= 390 and vertices == links * 4 and 2839 <= tick <= 3600):
            raise ValueError(f'invalid lightning geometry at {tick}')
        if bear:
            expected = next(n for start, n in reversed(CHARGES) if tick >= start)
            if power != expected or (tick in (2839, 2945, 3102) and links <= 15):
                raise ValueError(f'invalid lightning charge at {tick}')
        elif links != 15 or power:
            raise ValueError(f'unexpected charge or branch at {tick}')
    if bear:
        if not {start for start, _ in CHARGES}.issubset(ticks) or ticks[-1] != 3600:
            raise ValueError('missing lightning catch or discharge')
    elif set(ticks) != {tick for _, _, hit, _ in STORM for tick in range(hit, hit + 25)}:
        raise ValueError('wrong duration of ordinary lightning')
    return dict(circles=len(STORM), lightning_ticks=len(set(ticks)), peak_links=max(row[1] for row in bolts))


# From the two manual presses in native/pond.check.mjs. Tick, enemy, side,
# point of contact in metres, blade angle in radians.
CONTACTS = ((353, 8, 1, .119550067, .804910874, .147447919),
            (398, 11, 0, -.926575303, .065980341, -1.199105977))


def verify_counter(log):
    rows = re.findall(r'Pond counter (\d+) foe (\d+) side (\d+) x ([-.\d]+) z ([-.\d]+) facing ([-.\d]+)', log)
    if len(rows) != 2 or log.count('Pond counter ') != 3 or log.count('Pond counter trial 420 passed 1') != 1:
        raise ValueError('missing or duplicate counter')
    lights = re.findall(r'Pond clash (\d+) side (\d+) vertices (\d+)', log)
    if (len(lights) != log.count('Pond clash ') or any(side not in ('0', '1') for _, side, _ in lights)
            or [int(t) for t, _, _ in lights] != sorted(int(t) for t, _, _ in lights)):
        raise ValueError('malformed clash measurement')
    for row, target in zip(rows, CONTACTS):
        if tuple(map(int, row[:3])) != target[:3] or any(
                abs(float(v) - ref) > 1e-8 for v, ref in zip(row[3:], target[3:])):
            raise ValueError('counter location or timing')
        hits = [(int(at), int(count)) for at, side, count in lights if int(side) == target[2]]
        # Four quads at contact. The two strokes expire first, then the star
        # and the expanding ring. Exclude any simultaneous threat warning.
        stages = [n for i, (_, n) in enumerate(hits) if not i or n != hits[i - 1][1]]
        if stages != [16, 12, 8, 4] or hits[0][0] != target[0] or hits[-1][0] > target[0] + 20:
            raise ValueError('counter light timing')
    return dict(run='counter', tick=420, contacts=2, peak_vertices=max(int(n) for _, _, n in lights))


def verify(log, metal=False, second=False, full=False, call=False, bear=False, ordeal=False, counter=False):
    if re.search(r'Fatal error|Assertion failed|Ensure condition failed|: Error:', log, re.I):
        raise ValueError('engine error during wave')
    if metal and not re.search(r'LogMetal: Display:\s+Device ID:\s+\d+', log):
        raise ValueError('Metal device missing')
    if sum((second, full, call, bear, ordeal, counter)) > 1:
        raise ValueError('choose a single run')
    if counter:
        return verify_counter(log)
    totals = re.findall(r'LogTemp: Display: Pond full ([^\r\n]+)', log)
    beats = re.findall(r'LogTemp: Display: Pond milestone ([^\r\n]+)', log)
    charge = re.findall(r'LogTemp: Display: Pond laden ([^\r\n]+)', log)
    if charge != (['11'] if bear else []):
        raise ValueError('unexpected remaining lightning charge')
    if full or call or bear or ordeal:
        key = 'ordeal' if ordeal else 'call' if call else 'bear' if bear else 'ordinary'
        end = 3307 if ordeal else 3600
        expected_beats = milestones(call, bear)
        if ordeal:
            expected_beats.pop()  # stop before the third wave starts
        kills, points, hp, souls, fan, rng, draws, dealt, taken = FULL[key]
        expected = (f'{key} tick {end} wave 3 kills {kills} points {points} hp {hp:.2f} souls {souls} '
                    f'fan {fan} rng {rng} draws {draws} dealt {dealt} taken {taken} passed 1')
        if beats != expected_beats or totals != [expected] or 'Pond wave tick' in log:
            raise ValueError(f'divergent {end}-tick milestones or result')
        return dict(run=key, tick=end, wave=3, kills=kills, points=points, hp=hp, souls=souls,
                    blades=fan, rng=rng, draws=draws, dealt=dealt, taken=taken)
    if beats or totals:
        raise ValueError('unexpected long replay')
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
    parser.add_argument('--metal', action='store_true', help='require a Metal device in the log')
    parser.add_argument('--parry', action='store_true', help='check -HonKiemMeasureParry on the ordinary tape')
    parser.add_argument('--storm', action='store_true', help='also verify -HonKiemMeasureStorm with --full, --ordeal or --bear')
    workload = parser.add_mutually_exclusive_group()
    workload.add_argument('--full', action='store_true', help='verify -HonKiemFullTape')
    workload.add_argument('--bear', action='store_true', help='verify -HonKiemBearTape with three deliberate guards')
    workload.add_argument('--call', action='store_true', help='verify -HonKiemCallTape with a single extra X')
    workload.add_argument('--ordeal', action='store_true', help='verify -HonKiemOrdeal through the intermission')
    workload.add_argument('--counter', action='store_true', help='verify the two manual parries of -HonKiemCounterTape')
    workload.add_argument('--second', action='store_true', help='verify -HonKiemSecondWave')
    args = parser.parse_args()
    if args.parry and (not args.log or not (args.full or args.ordeal)):
        parser.error('--parry requires --log with --full or --ordeal')
    if args.storm and (not args.log or not (args.full or args.bear or args.ordeal)):
        parser.error('--storm requires --log with --full, --ordeal or --bear')
    if args.stage:
        print(stage(args.stage))
    else:
        log = args.log.read_text(encoding='utf-8', errors='replace')
        result = verify(log, metal=args.metal, second=args.second, full=args.full, call=args.call,
                        bear=args.bear, ordeal=args.ordeal, counter=args.counter)
        if args.parry:
            result['parry'] = verify_parry(log)
        if args.storm:
            result['storm'] = verify_storm(log, bear=args.bear)
        print(result)
