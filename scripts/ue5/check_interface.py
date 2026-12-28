"""Validate the foreground development probe, without reading local saves or board data."""
import json
import math
import re
import sys
from pathlib import Path


def check_report(log, folder):
    names = re.findall(r'Pond UI export (hon-kiem-benchmark-[A-F0-9]{32}\.json)', log)
    if len(names) != 1:
        raise ValueError('Expected exactly one practice export')
    data = json.loads((folder / names[0]).read_bytes())
    if set(data) != {'build', 'rules', 'seed', 'setup', 'summary', 'actions', 'intervalsMs'}:
        raise ValueError('Unexpected report fields')
    ref = Path(__file__).resolve().parents[2] / 'docs/ue5/ordinary-12345.json'
    if data['build'] != 'UE 5.9.0' or data['rules'] != json.loads(ref.read_bytes())['rules']:
        raise ValueError('Wrong engine or run rules')
    if data['seed'] != 321 or data['setup'] != dict(wave=1, blade='standard', safe=True, biome='spring'):
        raise ValueError('Wrong practice setup')
    times = data['intervalsMs']
    summary = data['summary']
    if not (1 <= len(times) == summary['frames'] <= 3600 and
            all(math.isfinite(t) and t > 0 for t in times) and
            math.isfinite(summary['fps']) and abs(1000 * len(times) / sum(times) - summary['fps']) <= .051):
        raise ValueError('Invalid practice frame sample')
    if summary['hits'] != 0 or not 1 <= len(data['actions']) <= 80:
        raise ValueError('Invalid action record')
    if sum(a['event'] == 'Slash requested' for a in data['actions']) != 1:
        raise ValueError('Expected one practice slash')
    return f"{len(times)} practice intervals, {summary['fps']} FPS"


def check(log):
    if 'LogExit: Exiting.' not in log or re.search(r'Fatal error|Assertion failed|Ensure condition failed|: (?:Error|Fatal):', log, re.I):
        raise ValueError('Application did not exit cleanly')
    if not re.search(r'Pond UI mounted 1280\.0 x 720\.0', log):
        raise ValueError('Use a 1280 x 720 window')
    shots = re.findall(r'Pond UI snapshot (\d+) (\d+)x(\d+) error (\d+)', log)
    if len(shots) != 5 or not all(ok == '1' and int(w) * 9 == int(h) * 16 and error == '0'
                                 for ok, w, h, error in shots):
        raise ValueError('Missing title, settings, sandbox, playing or paused capture')
    labels = re.findall(r'Pond UI focus (.+)', log)
    if [s.strip().casefold() for s in labels] != ['hồn kiếm', 'settings', 'sandbox', 'wave 1', 'formation bell', 'paused', 'volley pointing']:
        raise ValueError(f'Unexpected UI labels {labels}')
    commands = re.findall(r'Pond UI command (\w+) tick \d+', log)
    required = ['ready', 'begin', 'auto', 'resume', 'pause', 'restart', 'title', 'practice', 'pointer', 'pointer', 'export', 'title']
    if [c for c in commands if c not in ('settings', 'check')] != required:
        raise ValueError(f'Unexpected commands {commands}')
    if len(re.findall(r'Pond UI export hon-kiem-benchmark-[A-F0-9]{32}\.json', log)) != 1:
        raise ValueError('Missing practice report')
    sound = re.findall(r'Pond UI settings sound ([\d.]+)', log)
    if sound[:3] != ['1.00', '0.00', '1.00'] or sound.count('0.00') != 1:
        raise ValueError('M must mute once then restore')
    probes = re.findall(r'Pond UI probe (\d+) (\w+) tick (\d+) held (\d+) axes (-?\d+) (-?\d+) hp (\d+) auto (\d+)', log)
    if [int(row[0]) for row in probes] != list(range(30)):
        raise ValueError('Interrupted probe')
    names = ['title'] * 10 + ['playing'] * 5 + ['paused'] * 2 + ['playing'] * 3
    names += ['paused', 'playing', 'paused', 'title', 'title', 'playing', 'playing', 'paused', 'paused', 'title']
    if [row[1] for row in probes] != names:
        raise ValueError('Wrong screen transitions')
    if probes[11][4:6] != ('0', '-1') or probes[12][4:6] != ('0', '0'):
        raise ValueError('Move or release failed')
    if [probes[i][7] for i in [13, 14, 17, 18, 19]] != ['1', '0', '0', '1', '1']:
        raise ValueError('Auto-slash toggle failed')
    ticks = [int(p[2]) for p in probes]
    if not (0 < ticks[10] < ticks[14] <= ticks[15] == ticks[16] < ticks[17] < ticks[20] and 0 < ticks[21] < ticks[20]):
        raise ValueError('Pause, resume or restart failed')
    starts = re.findall(r'Pond UI screen playing tick (\d+) wave (\d)', log)
    if len(starts) != 4 or starts[0][1] != '1' or int(starts[0][0]) > 5 or ticks[27] != ticks[28] or ticks[29] != 0:
        raise ValueError('Infinite Tower must open an ordinary run and title must reset it')
    return f'{len(probes)} stages, {len(shots)} screens, pause held at tick {ticks[15]}'


if __name__ == '__main__':
    content = Path(sys.argv[1]).read_text(encoding='utf-8-sig', errors='replace')
    print(check(content))
    if len(sys.argv) > 2:
        print(check_report(content, Path(sys.argv[2])))
