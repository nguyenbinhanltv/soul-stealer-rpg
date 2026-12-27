"""Check -HonKiemRoundCapture -HonKiemMeasureInk, including a full restart.

This checks geometry submitted by the game thread. GPU presentation and sound
device latency require separate measurements on hardware.
"""
import argparse
import math
from pathlib import Path
import re


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def verify(text):
    require(text.count('Pond match checks complete') == 1, 'missing or duplicate completion')
    require(not re.search(r'Fatal error|Pond match stopped|Failed to compile Material', text, re.I),
            'runtime or material failure')
    # Project one metre perpendicular to the eye ray at the neutral target.
    projection = re.findall(r'Pond projection (\d+)x(\d+) centre ([\d.]+) ([\d.]+) px/m ([\d.]+)', text)
    require(len(projection) == 1, 'expected a single neutral projection')
    width, height, x, y, scale = map(float, projection[0])
    require(width > 0 and height > 0 and abs(x - width / 2) < .01 and abs(y - height / 2) < .01,
            'off-centre neutral projection')
    aspect = max(.46, width / height)
    narrow = max(0, (1.45 - aspect) / (1.45 - .46))
    half_height = 18.5 * math.tan(math.pi / 12)
    if narrow > 0:
        half_height *= 1.45 * (1 - narrow * .15) / aspect
    require(abs(scale - height / (2 * half_height)) < .01, 'wrong camera scale')
    title = re.findall(r'Pond title (\d+)x(\d+) centre ([\d.]+) ([\d.]+) px/m ([\d.]+)', text)
    require(len(title) == 1, 'expected a single title projection')
    tw, th, tx, ty, ts = map(float, title[0])
    aim = width * (0.63 if aspect > 1.2 else 0.5)
    title_scale = height / (2 * 8.2 * math.tan(math.radians(16 + narrow * 10)))
    require((tw, th) == (width, height) and abs(tx - aim) < .01 and abs(ty - height / 2) < .01
            and abs(ts - title_scale) < .01, 'wrong title lens or offset')
    results = re.findall(r'Pond result (\d+) tick (\d+) hp ([\d.]+) kills (\d+) souls (\d+)', text)
    require(results == [('0', '268', '120.0', '2', '3'), ('1', '1178', '0.0', '0', '0'),
                        ('2', '268', '120.0', '2', '3')], 'wrong outcome')
    events = [[], [], []]
    for row in re.findall(r'Pond event (\d+) tick (\d+) kind (\d+) foe (\d+) value (\d+)', text):
        index, *fields = map(int, row)
        events[index].append(fields)
    require([len(group) for group in events] == [31, 49, 31], 'missing or duplicate events')
    require(events[0] == events[2], 'gameplay changed on restart')
    require(sum(e[1] == 8 for e in events[1]) == 12, 'incorrect number of player hits')
    require([e[0] for e in events[0] if e[1] == 0] == [147, 171, 195], 'cut onset changed')
    require([e[0] for e in events[0] if e[1] == 6] == [71, 75, 116, 156, 180, 206], 'impact changed')

    runs = []
    for row in re.findall(r'Pond ink (\d+) ([\d.]+) (\d+) (\d+) (\d+)', text):
        tick, now, arc, sector, spark = row
        t = int(tick)
        if t == 1:
            runs.append([])
        require(runs and abs(float(now) - t / 60) < 1e-8, f'visual clock drift at {t}')
        runs[-1].append((t, int(arc), int(sector), int(spark)))
    require(len(runs) == 3, 'use -HonKiemMeasureInk for all three rounds')
    for rows in runs:
        require(sorted({r[0] for r in rows}) == list(range(1, 256)), 'incomplete ink trace')
        require(all(a % 427 == s % 4 == p % 4 == 0 for _, a, s, p in rows), 'incomplete primitive')
    require(runs[0] == runs[2], 'ink changed on restart')
    marks = {t: (a, s, p) for t, a, s, p in runs[0]}
    # The three player strokes enter at 29%, 28%, 25% of their respective clips.
    # A claw adds three strips between the second and third strokes.
    for tick, strips in [(152, 0), (153, 1), (176, 0), (177, 1), (202, 3), (203, 4)]:
        require(marks[tick][0] == 427 * strips, f'wrong arc count at {tick}')
    require(marks[195][1] == 4 and marks[157][2] > 0, 'claw warning or souls missing')
    return f'{width:g}x{height:g} at {scale:.4f} px/m, 111 events, {sum(map(len, runs))} geometry samples, identical first and last rounds'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('log', type=Path)
    print(verify(parser.parse_args().log.read_text(encoding='utf-8', errors='replace')))
