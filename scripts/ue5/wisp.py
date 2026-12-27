"""Import the original ranged enemy, keeping all 27 joints and eight clips at 60 Hz."""
import argparse
import csv
import json
import os
from pathlib import Path
import shutil
import subprocess

import light
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondWisp'
WISP = '3e8c33e19bbba1a61055274cedb5c918d8acc577cdd5bd8db46a8ad80093a544'


def pinned(name):
    with (stage.ROOT / 'docs/ue5/assets-09d97f4.csv').open(encoding='utf-8') as entries:
        reference = {row[1]: row[-1] for row in csv.reader(entries)}
    entry = json.loads((stage.SOURCE / 'manifest.json').read_text(encoding='utf-8'))['assets'][name]
    return stage.describe(dict(entry, id=name), reference)


def recipe():
    light.verify()
    actor = pinned('wisp')
    if (actor['sha256'] != WISP or len(actor['joints']) != 27 or len(actor['clips']) != 8
            or actor['meshes'] != ['wisp_body']):
        raise ValueError('changed wisp rig')
    bounds = pinned('props')['bounds']['lantern_light']
    doc = stage.glb((stage.SOURCE / 'wisp.glb').read_bytes(), 'wisp')
    surfaces = {m['name']: light.style('wisp', m) for m in doc['materials']}
    return dict(revision=stage.REVISION, assets=[actor], surfaces=surfaces,
                span=light.rest_span(doc, 'Wisp'), height=(bounds[2] + bounds[5]) / 200)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine:
        parser.error('need UE_ROOT')
    if args.install and (DEST.exists() or DEST.is_symlink()):
        parser.error(f'refusing to overwrite {DEST}')
    stage.OUT = stage.ROOT / 'artifacts/ue5/u09'
    folder = stage.prepare(recipe())
    print(folder, flush=True)
    (folder / 'Derived').mkdir()
    subprocess.run(['node', str(Path(__file__).with_name('tracks.mjs')), str(folder)], check=True, cwd=stage.ROOT)
    src = DEST.parent / 'Generated'
    scene = json.loads((src / 'PondData/Scene.json').read_text(encoding='utf-8'))
    if scene['revision'] != stage.REVISION:
        raise ValueError('different environment')
    stage.write(folder / 'spring.json', scene['spring'])
    noise = Path('Spring/PondNoise.uasset')
    (folder / 'Content/Generated' / noise.parent).mkdir(parents=True)
    shutil.copyfile(src / noise, folder / 'Content/Generated' / noise)
    stage.run_job(folder, args.engine, 'editor_wisp.py', 'wisp')
    stage.run_job(folder, args.engine, 'editor_measure.py', 'measure')
    subprocess.run(['node', str(Path(__file__).with_name('wisp-diff.mjs')), str(folder)], check=True, cwd=stage.ROOT)
    result = json.loads((folder / 'report.json').read_text(encoding='utf-8'))['wisp']
    assets = folder / 'Content/PondWisp'
    if result['errors'] or len(result['bones']) != 27 or not (assets / 'Data/Wisp.json').is_file():
        raise ValueError('incomplete enemy')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Wisp', len(result['bones']), 'bones,', len(result['originalDurations']), 'clips, installed', args.install)


if __name__ == '__main__':
    main()
