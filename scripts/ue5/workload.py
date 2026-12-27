"""Read one Development workload. The report never certifies device or release readiness."""
import argparse
import csv
from collections import defaultdict
import json
import math
from pathlib import Path
import re

COLUMNS = ('elapsed_s,frame_ms,game_ms,render_ms,gpu_ms,draws,primitives,round,tick,cast,'
           'width,height,process_B,textures_B,metal_B').split(',')


def require(test, reason):
    if not test:
        raise ValueError(reason)


def only(pattern, log):
    matches = re.findall(pattern, log)
    require(len(matches) == 1, 'missing or duplicated log marker ' + pattern[:22])
    return matches[0]


def percentile(values, fraction):
    """Nearest rank, without interpolation."""
    return sorted(values)[math.ceil(len(values) * fraction) - 1]


def read_frames(path, expected, warmup, duration):
    with path.open(encoding='utf-8', newline='') as stream:
        reader = csv.reader(stream)
        require(next(reader, []) == COLUMNS, 'unexpected metrics header')
        frames = []
        elapsed = 0.
        for number, fields in enumerate(reader, 1):
            require(len(fields) == len(COLUMNS), f'missing or extra field on frame {number}')
            row = dict(zip(COLUMNS, [float(x) for x in fields[:5]] + [int(x) for x in fields[5:]]))
            require(all(math.isfinite(v) and v >= 0 for v in row.values()), f'invalid counter on frame {number}')
            require(abs(row['elapsed_s'] - elapsed) < .00001 and row['frame_ms'] > 0,
                    f'gapped or reversed frame clock at {number}')
            require(row['cast'] <= 1 and row['width'] > 0 and row['height'] > 0, 'invalid frame')
            if frames:
                last = frames[-1]
                require((row['round'] == last['round'] and 0 <= row['tick'] - last['tick'] <= 5)
                        or (row['round'] == last['round'] + 1 and row['tick'] <= 5), 'discontinuous simulation')
            else:
                require(row['round'] == 0 and row['tick'] <= 5, 'late start')
            elapsed = row['elapsed_s'] + row['frame_ms'] / 1000
            frames.append(row)
    require(frames and len(frames) == expected, 'truncated workload')
    require(frames[-1]['elapsed_s'] < warmup + duration <= elapsed + 1e-6, 'wrong measured duration')
    return frames


def observed(rows, name, quantile=1):
    # RHI counters are asynchronous. Report distributions, not paired latency.
    values = [f[name] for f in rows if f[name] > 0]
    if not values or (not name.endswith('_B') and len(values) < .99 * len(rows)):
        return None
    return percentile(values, quantile)


def minutes(rows, warmup, duration):
    # Assign each frame once, according to its start time. Do not clip long stalls.
    buckets = [[] for _ in range(duration // 60)]
    for row in rows:
        buckets[int((row['elapsed_s'] - warmup) // 60)].append(row)
    result = []
    for index, bucket in enumerate(buckets):
        item = dict(minute=index + 1, frames=len(bucket))
        if bucket:
            times = [r['frame_ms'] for r in bucket]
            item.update(frame_p95_ms=percentile(times, .95), frame_p99_ms=percentile(times, .99),
                        frames_over_100_ms=sum(ms > 100 for ms in times),
                        game_p95_ms=observed(bucket, 'game_ms', .95),
                        render_p95_ms=observed(bucket, 'render_ms', .95),
                        gpu_p95_ms=observed(bucket, 'gpu_ms', .95))
        result.append(item)
    return result


def summarize(log, diagnostics):
    require(not re.search(r'Pond match stopped|Fatal error|Pond blocked|Failed to compile Material|'
                          r'Assertion failed|Ensure condition failed|: (?:Error|Fatal):', log, re.I),
            'runtime error in workload')
    warm, run, rhi, screen, secondary, dynamic, cap, vsync = only(
        r'Pond workload warm (\d+) run (\d+) RHI (\S+) screen ([\d.-]+) secondary ([\d.-]+)'
        r' dynamic ([\d.-]+) cap ([\d.-]+) vsync ([\d.-]+)', log)
    warmup, duration = int(warm), int(run)
    require((warmup, duration) in ((2, 36), (120, 600)), 'unexpected workload schedule')
    launch, w, h = only(r'Pond workload first sample ([\d.]+) s (\d+)x(\d+)', log)
    count, rounds, filename = only(
        r'Pond workload complete frames (\d+) rounds (\d+) (Workload-[0-9A-Fa-f]{32}\.csv)', log)
    path = diagnostics / filename
    frames = read_frames(path, int(count), warmup, duration)
    require(all((f['width'], f['height']) == (int(w), int(h)) for f in frames), 'viewport changed')
    require(frames[-1]['round'] in (int(rounds), int(rounds) - 1), 'inconsistent restart count')
    first = next((r for r in frames if r['cast']), None)
    require(first is not None and first['round'] == 0 and 42 <= first['tick'] <= 46, 'missing or late first cast')
    memory = defaultdict(list)
    results = defaultdict(list)
    for f in frames:
        results[f['round']].append(f)
        if f['process_B'] > 0:
            memory[f['round']].append(f['process_B'])
    for n in range(int(rounds)):
        expected = 1178 if n % 4 == 3 else 268
        require(results[n] and results[n][-1]['tick'] == expected, f'wrong outcome in round {n}')
        require(sum(r['cast'] for r in results[n]) == int(expected == 268), f'wrong cast count in round {n}')

    measured = [f for f in frames if f['elapsed_s'] >= warmup]
    require(measured, 'no frames after warmup')
    ms = [f['frame_ms'] for f in measured]
    tail = [f['frame_ms'] for f in measured if f['elapsed_s'] >= warmup + duration - 120]
    # These are most recently reported RHI values. No per-frame alignment claim.
    def counter(name, quantile=1):
        return observed(measured, name, quantile)

    def growth():
        # A round restart resets combat state, it does not reload the map.
        if any(len(memory[n]) < 2 or n >= int(rounds) for n in (5, 20)):
            return None
        return round(100 * (memory[20][-1] / memory[5][-1] - 1), 3)

    return {
        'trace': filename, 'smoke_only': duration == 36, 'rhi': rhi,
        'warmup_s': warmup, 'target_s': duration, 'viewport': [int(w), int(h)],
        'settings': dict(screen_pct=float(screen), secondary_pct=float(secondary), dynamic=int(dynamic),
                         fps_cap=float(cap), vsync=int(vsync)),
        'first_sample_from_engine_start_s': float(launch),
        'first_cast_frame_ms': first['frame_ms'], 'completed_rounds': int(rounds),
        'minutes': minutes(measured, warmup, duration) if duration == 600 else [],
        'measured_frames': len(ms), 'mean_fps': round(1000 * len(ms) / sum(ms), 3),
        'frame_p95_ms': percentile(ms, .95), 'frame_p99_ms': percentile(ms, .99),
        'final_120_s': None if duration < 120 else {
            'mean_fps': round(1000 * len(tail) / sum(tail), 3),
            'frame_p95_ms': percentile(tail, .95), 'frame_p99_ms': percentile(tail, .99),
            'frames_over_100_ms': sum(v > 100 for v in tail),
        },
        'warmup_frames_over_100_ms': sum(f['elapsed_s'] < warmup and f['frame_ms'] > 100 for f in frames),
        'audio_underrun_messages': log.count('Audio Buffer Underrun'),
        'frame_max_ms': max(ms), 'frames_over_100_ms': sum(v > 100 for v in ms),
        'game_p95_ms': counter('game_ms', .95), 'render_p95_ms': counter('render_ms', .95),
        'gpu_p95_ms': counter('gpu_ms', .95), 'draws_max': counter('draws'),
        'primitives_max': counter('primitives'), 'peak_sampled_process_B': counter('process_B'),
        'peak_sampled_metal_allocated_B': counter('metal_B'), 'peak_sampled_texture_B': counter('textures_B'),
        'restart_5_to_20_process_change_pct': growth(),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('log', type=Path)
    parser.add_argument('diagnostics', type=Path, help='Saved/Diagnostics directory containing the original CSV')
    args = parser.parse_args()
    print(json.dumps(summarize(args.log.read_text(encoding='utf-8', errors='replace'), args.diagnostics),
                     indent=2, allow_nan=False))
