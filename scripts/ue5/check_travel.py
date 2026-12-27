"""Verify 20 real Entry reloads, separate from in-map restarts or steady frame measurements."""
import argparse
import json
from pathlib import Path
import re


def verify(log):
    if log.count('Pond travel complete') != 1 or re.search(
            r'Fatal error|Pond blocked|TravelFailure|Pond match stopped|Pond load failed', log, re.I):
        raise ValueError('incomplete or failed map travel')
    events = re.findall(r'Pond travel (ready|settled) (\d+) (.+)', log)
    if [(tag, int(i)) for tag, i, _ in events] != [
            (kind, i) for i in range(21) for kind in ('ready', 'settled')]:
        raise ValueError('missing, repeated or unordered map')
    memory, wait = [], []
    size = None
    for tag, _, info in events:
        if tag == 'ready':
            match = re.fullmatch(r'wait (\d+\.\d+) size ([1-9]\d*x[1-9]\d*)', info.strip())
            if not match or float(match[1]) <= 0 or size and match[2] != size:
                raise ValueError('wrong load time or viewport')
            wait.append(float(match[1]))
            size = match[2]
        else:
            match = re.fullmatch(r'tick 268 process ([1-9]\d*)', info.strip())
            if not match:
                raise ValueError('invalid settling tick or missing memory')
            memory.append(int(match[1]))
    return dict(viewport=size, launch_s=wait[0], reload_s=wait[1:], settled_B=memory,
                process_change_pct=round(100 * (memory[20] / memory[5] - 1), 3),
                over_budget=memory[20] * 100 > memory[5] * 105)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('log', type=Path)
    print(json.dumps(verify(parser.parse_args().log.read_text(encoding='utf-8', errors='replace')), indent=2))
