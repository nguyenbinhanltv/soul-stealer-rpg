"""Recompute Mac trials from local logs and CSV files, never from edited summaries."""
import argparse
from datetime import datetime
import json
from pathlib import Path
import re

from mac_pond import digest_file, launch
from workload import require, summarize


def desktop_flags(report):
    """Flag recorded overruns. These counters do not certify presentation or input latency."""
    limits = dict(frame_p95_ms=16.67, frame_p99_ms=20, game_p95_ms=8, gpu_p95_ms=14,
                  draws_max=1200, primitives_max=2000000, peak_sampled_process_B=8 * 1024**3,
                  peak_sampled_metal_allocated_B=4 * 1024**3, frames_over_100_ms=0)
    missing = [key for key in limits if report.get(key) is None]
    over = [key for key, limit in limits.items() if key not in missing and report[key] > limit]
    return dict(over=over, unavailable=missing)


def review(trials, diagnostics, scale_test=False):
    screens = [100, 80, 80, 100] if scale_test else [100, 100, 100]
    mode = 'smoke' if scale_test else 'measure'
    require(len(trials) == len(screens), 'expected four short runs' if scale_test else 'expected three runs')
    binary = None
    traces, digests, reports = set(), set(), []
    for trial, screen in zip(trials, screens):
        meta = json.loads((trial / 'run.json').read_text(encoding='utf-8'))
        require(meta['mode'] == mode and meta['args'] == launch(mode, screen), 'unexpected launch profile')
        require(re.fullmatch('[0-9a-f]{64}', meta['binary']), 'invalid executable digest')
        if binary is None:
            binary = meta['binary']
        require(meta['binary'] == binary, 'different executables')
        log = (trial / 'pond.stdout').read_text(encoding='utf-8', errors='replace')
        report = summarize(log, diagnostics)
        require(report['smoke_only'] == scale_test and report['rhi'] == 'Metal' and report['viewport'] == [1920, 1080]
                and report['settings'] == dict(screen_pct=screen, secondary_pct=100, dynamic=0, fps_cap=0, vsync=0),
                'unexpected Metal measurement')
        name = report['trace']
        digest = digest_file(diagnostics / name)
        require(name not in traces and digest not in digests, 'duplicate capture')
        traces.add(name)
        digests.add(digest)
        if scale_test and reports:
            require(datetime.fromisoformat(meta['start']) > datetime.fromisoformat(reports[-1]['start']),
                    'short runs out of order')
        if not scale_test:
            report['desktop_flags'] = desktop_flags(report)
        reports.append(dict(start=meta['start'], csv_sha256=digest, **report))
    combined = dict(executable_sha256=binary, runs=reports)
    if scale_test:
        combined['diagnostic_only'] = True
    return combined


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('diagnostics', type=Path)
    parser.add_argument('trials', nargs='+', type=Path)
    parser.add_argument('--scale-test', action='store_true', help='four short runs in order 100/80/80/100')
    args = parser.parse_args()
    print(json.dumps(review(args.trials, args.diagnostics, args.scale_test), indent=2, allow_nan=False))
