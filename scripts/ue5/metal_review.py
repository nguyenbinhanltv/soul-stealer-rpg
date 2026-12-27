"""Recompute three Mac trials from local logs and CSV files, never from edited summaries."""
import argparse
import json
from pathlib import Path
import re

from mac_pond import digest_file, launch
from workload import require, summarize


def review(trials, diagnostics):
    require(len(trials) == 3, 'expected three runs')
    binary = None
    traces, digests, reports = set(), set(), []
    for trial in trials:
        meta = json.loads((trial / 'run.json').read_text(encoding='utf-8'))
        require(meta['mode'] == 'measure' and meta['args'] == launch('measure'), 'unexpected launch profile')
        require(re.fullmatch('[0-9a-f]{64}', meta['binary']), 'invalid executable digest')
        if binary is None:
            binary = meta['binary']
        require(meta['binary'] == binary, 'different executables')
        log = (trial / 'pond.stdout').read_text(encoding='utf-8', errors='replace')
        report = summarize(log, diagnostics)
        require(not report['smoke_only'] and report['rhi'] == 'Metal' and report['viewport'] == [1920, 1080]
                and report['settings'] == dict(screen_pct=100, secondary_pct=100, dynamic=0, fps_cap=0, vsync=0),
                'unexpected Metal measurement')
        name = report['trace']
        digest = digest_file(diagnostics / name)
        require(name not in traces and digest not in digests, 'duplicate capture')
        traces.add(name)
        digests.add(digest)
        reports.append(dict(start=meta['start'], csv_sha256=digest, **report))
    return dict(executable_sha256=binary, runs=reports)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('diagnostics', type=Path)
    parser.add_argument('trials', nargs=3, type=Path)
    args = parser.parse_args()
    print(json.dumps(review(args.trials, args.diagnostics), indent=2, allow_nan=False))
