"""Build the reflective pond without changing the existing low-quality water material."""
import argparse
import csv
import json
import os
from pathlib import Path
import shutil

import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondMirror'


def vector(row):
    if len(row) != 3:
        raise ValueError('expected 3 coordinates')
    return 'float3(' + ','.join(format(float(v), '.10f') for v in row) + ')'


def reflection(scene):
    if scene['revision'] != stage.REVISION or scene['version'] != 1:
        raise ValueError('wrong pond revision')
    settings = scene['spring']
    assets = json.loads((stage.SOURCE / 'manifest.json').read_text(encoding='utf-8'))['assets']
    with (stage.ROOT / 'docs/ue5/assets-09d97f4.csv').open(encoding='utf-8-sig', newline='') as src:
        reference = {row[1]: row[-1] for row in csv.reader(src)}
    spec = stage.describe(dict(assets['props'], id='props'), reference)
    box = spec['bounds']['lantern_light']
    height = (box[2] + box[5]) / 200
    lamps = [vector([x, y + scale * height, z]) for x, y, z, _, scale in settings['lanterns'][:8]]
    code = Path(__file__).with_name('pond-water.ush').read_text(encoding='utf-8')
    begin, after = code.index('float3 mirror = '), code.index('float3 result = ')
    # UE reflects the view with upright local up. Three mirrors the up vector.
    # Thus the horizontal perturbation is reversed and UV origin is top left.
    code = code[:begin] + """
float2 uv = float2(ScreenUV.x, 1 - ScreenUV.y) + n.xz * float2(-.10, .16);
float3 mirror = min(Texture2DSampleLevel(Lake, LakeSampler, saturate(uv), 1.1).rgb, 5.0);
""" + code[after:]
    code = code.replace('HK_LANTERNS', ', '.join(lamps))
    for name, color in settings['colors'].items():
        code = code.replace('HK_' + name.upper(), vector(color))
    if 'HK_' in code or len(lamps) != 8:
        raise ValueError('unresolved water light')
    return code


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine:
        parser.error('need UE_ROOT')
    if args.install and (DEST.exists() or DEST.is_symlink()):
        parser.error(f'refusing to overwrite {DEST}')
    stage.OUT = stage.ROOT / 'artifacts/ue5/u06'
    folder = stage.prepare({'assets': []})
    print(folder, flush=True)
    noise = Path('Generated/Spring/PondNoise.uasset')
    (folder / 'Content' / noise).parent.mkdir(parents=True)
    shutil.copyfile(DEST.parent / noise, folder / 'Content' / noise)
    data = DEST.parent / 'Generated/PondData/Scene.json'
    code = reflection(json.loads(data.read_text(encoding='utf-8')))
    (folder / 'mirror.ush').write_text(code, encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_mirror.py', 'mirror')
    assets = folder / 'Content/PondMirror'
    if not (assets / 'PondReflection.uasset').is_file():
        raise ValueError('missing mirror')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Mirror material, installed', args.install)


if __name__ == '__main__':
    main()
