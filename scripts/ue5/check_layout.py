"""Compare the Mac Development UI against the original web build on system WebKit."""
import argparse
import json
import math
from pathlib import Path

REVISION = '09d97f40b903b91ea73883817802f3e9f656b5d9'
SCREENS = ('title', 'settings', 'sandbox', 'playing', 'paused')


def clean(text):
    # WebKit and Chromium serialize line breaks and font-family quoting differently.
    return ' '.join(text.split())


def describe(row):
    font = tuple(part.strip().strip('"\'') for part in row['font'].split(','))
    return (row['tag'], clean(row['name']), row['classes'], font, row['size'], row['color'])


def compare(reference, actual):
    if reference['size'] != [1280, 720] or reference['size'] != actual['size']:
        raise ValueError('Unexpected viewport')
    target, rows = reference['buttons'], actual['buttons']
    if not target or len(target) != len(rows):
        raise ValueError(f'Expected {len(target)} elements, saw {len(rows)}')
    differences, worst = [], 0.
    for i, (expected, row) in enumerate(zip(target, rows)):
        label = f"{i} {clean(expected['name'])[:52]}"
        for name, a, b in zip(('tag', 'text', 'classes', 'font', 'size', 'color'), describe(expected), describe(row)):
            if a != b:
                differences.append(f'{label} {name} {b!r} expected {a!r}')
        box, web = row['rect'], expected['rect']
        if len(web) != 4 or len(box) != 4 or not all(map(math.isfinite, box + web)):
            raise ValueError('Invalid bounding rectangle')
        delta = max(abs(v - w) for v, w in zip(box, web))
        worst = max(worst, delta)
        if delta > 1:
            differences.append(f'{label} {delta:.3f}px {box} expected {web}')
    return dict(elements=len(rows), maximum_css_px=worst, differences=differences)


def measure(baseline, folder):
    data = json.loads(baseline.read_bytes())
    if data['ref'] != REVISION:
        raise ValueError('Expected original 09d97f4 layout.json')
    if data.get('renderer') != 'WKWebView' or 'AppleWebKit/' not in data.get('agent', ''):
        raise ValueError('Generate the web reference with interface-web.mjs --webkit on this Mac')
    return {key: compare(data['screens'][key], json.loads((folder / f'Pond{key.title()}.json').read_bytes()))
            for key in SCREENS}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline', type=Path, help='layout.json from interface-web.mjs --webkit')
    parser.add_argument('folder', type=Path, help='Saved/Diagnostics/UI/<batch> from the game log')
    args = parser.parse_args()
    result = measure(args.baseline, args.folder)
    print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))
    if any(screen['differences'] for screen in result.values()):
        raise SystemExit(1)
