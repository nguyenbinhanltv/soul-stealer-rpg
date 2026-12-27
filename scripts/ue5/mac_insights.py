"""Capture one diagnostic Metal pass and export UE 5.9 Insights counters separately from timing runs."""
import argparse
import csv
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile

from mac_pond import digest_file, launch
from workload import require, summarize

# Mesh draws can exclude non-mesh passes. Do not substitute them for submitted RHI draws.
COUNTERS = {
    'draws': 'NumDraws_GPU0_Graphics_0',
    'primitives': 'NumPrimitives_GPU0_Graphics_0',
    'mesh': 'STAT_MeshDrawCalls',
    'rhi': 'STAT_RHIDraws',
    'rhiprim': 'STAT_RHIPrimitives',
}


def counter_csv(path):
    previous = -1.
    count = nonzero = maximum = 0
    with path.open(encoding='utf-8-sig', newline='') as stream:
        rows = csv.reader(stream)
        require(next(rows, None) == ['Time', 'Value'], 'expected Insights Time,Value')
        for row in rows:
            require(len(row) == 2, 'unexpected counter columns')
            time, value = float(row[0]), int(row[1])
            require(math.isfinite(time) and time >= 0 and time >= previous and value >= 0,
                    'invalid or unsorted counter')
            previous = time
            count += 1
            nonzero += value > 0
            maximum = max(maximum, value)
    require(count > 0, 'empty counter export')
    return dict(samples=count, nonzero=nonzero, observed_max=maximum or None)


def review(folder):
    with (folder / 'count.csv').open(encoding='utf-8-sig', newline='') as stream:
        catalog = [item['Name'] for item in csv.DictReader(stream)]
    counters = {}
    for label, name in COUNTERS.items():
        require(catalog.count(name) == 1, 'missing or ambiguous counter ' + name)
        counters[name] = counter_csv(folder / (label + '.csv'))
    with (folder / 'timers.csv').open(encoding='utf-8-sig', newline='') as stream:
        timers = {}
        for row in csv.DictReader(stream):
            name = row['Name']
            if name in ('BasePass', 'ShadowDepths', 'PostProcessing', 'RenderDeferredLighting'):
                count, seconds = int(row['Count']), float(row['Incl'])
                require(count > 0 and math.isfinite(seconds) and seconds > 0,
                        'invalid timer ' + name)
                timers.setdefault(name, []).append(dict(instances=count, inclusive_s=seconds))
    require('BasePass' in timers and 'PostProcessing' in timers, 'missing render timings')
    return dict(diagnostic_only=True, counters=counters, timers=timers)


def export(insights, trace, folder):
    # Insights changes its working directory on startup.
    require(not any(c in str(folder) for c in '"\r\n'), 'invalid export folder')
    commands = folder / 'query.rsp'
    with commands.open('x', encoding='utf-8') as output:
        # ExportCounters takes the rest of the line literally, including any quote marks.
        print(f'TimingInsights.ExportCounters {folder}/count.csv', file=output)
        print(f'TimingInsights.ExportTimerStatistics "{folder}/timers.csv"', file=output)
        for label, name in COUNTERS.items():
            print(f'TimingInsights.ExportCounterValues "{folder}/{label}.csv" -counter={name}', file=output)
    with (folder / 'insights.log').open('xb') as log:
        subprocess.run([insights, '-OpenTraceFile=' + str(trace), '-NoUI', '-AutoQuit', '-NoSplash',
                        '-Unattended', '-NoAnalytics', '-ExecOnAnalysisCompleteCmd=@=' + str(commands),
                        '-abslog=' + str(folder / 'analysis.log'), '-stdout', '-FullStdOutLogOutput'],
                       stdout=log, stderr=subprocess.STDOUT, timeout=240, check=True)
    return review(folder)


def capture(engine, root, diagnostics):
    if sys.platform != 'darwin':
        raise SystemExit('Requires a packaged Mac build and Unreal Insights')
    insights = engine / 'Engine/Binaries/Mac/UnrealInsights.app/Contents/MacOS/UnrealInsights'
    app = root / 'archive/HonKiem.app'
    binary = app / 'Contents/MacOS/HonKiem'
    require(insights.is_file() and binary.is_file() and diagnostics.is_dir(), 'check engine, app and diagnostics')
    subprocess.run(['codesign', '--verify', '--deep', '--strict', app], check=True)
    output = Path(tempfile.mkdtemp(dir=root, prefix='insights-'))
    print('Output', output, flush=True)
    trace = diagnostics / (output.name + '.utrace')
    require(not trace.exists() and not trace.is_symlink(), 'trace already exists')
    args = [arg + ',stat unit,stat RHI,stat SceneRendering' if arg.startswith('-ExecCmds=') else arg
            for arg in launch('smoke')]
    args += ['-trace=frame,gpu,counters,stats,bookmark', '-tracefile=' + str(trace)]
    stdout = output / 'pond.stdout'
    with stdout.open('xb') as log:
        subprocess.run([binary, *args], cwd=root, stdout=log, stderr=subprocess.STDOUT, timeout=240, check=True)
    run = summarize(stdout.read_text(encoding='utf-8', errors='replace'), diagnostics)
    require(run['smoke_only'] and run['rhi'] == 'Metal' and run['viewport'] == [1920, 1080],
            'expected short Metal capture')
    require(trace.is_file() and trace.stat().st_size > 0, 'missing UE trace')
    result = export(insights, trace, output)
    result.update(binary=digest_file(binary), trace=trace.name, sha256=digest_file(trace),
                  workload=run['trace'], args=args[:-1])
    text = json.dumps(result, indent=2, allow_nan=False)
    (output / 'report.json').write_text(text + '\n', encoding='utf-8')
    print(text)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('engine', type=Path)
    parser.add_argument('root', type=Path, help='package.py output directory')
    parser.add_argument('diagnostics', type=Path, help='HonKiem/Saved/Diagnostics')
    args = parser.parse_args()
    capture(args.engine.resolve(), args.root.resolve(), args.diagnostics.resolve())
