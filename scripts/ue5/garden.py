"""Build the original garden in an isolated UE project. Keep the base content pack intact."""
import argparse
import csv
import json
import os
from pathlib import Path
import shutil
import subprocess

import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondGarden'
TREES = {'trunk_a', 'trunk_b', 'bamboo', 'petal_spring', 'leaf_summer', 'leaf_autumn', 'flake_winter'} | {
    f'foliage_{season}_{kind}' for season in ('spring', 'summer', 'autumn', 'winter') for kind in ('a', 'b')}


def recipe():
    sources = json.loads((stage.SOURCE / 'manifest.json').read_text(encoding='utf-8'), object_pairs_hook=stage.unique)
    with (stage.ROOT / 'docs/ue5/assets-09d97f4.csv').open(encoding='utf-8-sig', newline='') as stream:
        reference = {row[1]: row[-1] for row in csv.reader(stream)}
    assets = [stage.describe(dict(sources['assets'][key], id=key), reference) for key in ('trees', 'diorama')]
    if set(assets[0]['bounds']) != TREES or assets[0]['joints'] or assets[0]['clips']:
        raise ValueError('trees: unexpected source meshes')
    return dict(revision=stage.REVISION, assets=assets)


def prepare():
    stage.OUT = stage.ROOT / 'artifacts/ue5/u06'
    folder = stage.prepare(recipe())
    subprocess.run(['node', str(Path(__file__).with_suffix('.mjs')), str(folder)], cwd=stage.ROOT, check=True)
    return folder


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine:
        parser.error('need UE_ROOT')
    if args.install and (DEST.exists() or DEST.is_symlink()):
        parser.error(f'refusing to overwrite {DEST}')
    folder = prepare()
    print(folder, flush=True)
    stage.run_job(folder, args.engine, 'editor_garden.py', 'garden')
    assets = folder / 'Content/PondGarden'
    report = json.loads((assets / 'Data/Garden.json').read_text(encoding='utf-8'))
    if set(report['meshes']) != TREES or len(report['anchors']) != 14:
        raise ValueError('incomplete garden package')
    for name, path in report['meshes'].items():
        expected = f'Trees/trees/StaticMeshes/{name}'
        if path != f'/Game/PondGarden/{expected}.{name}' or not (assets / (expected + '.uasset')).is_file():
            raise ValueError(name + ': missing package')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('15 meshes, 14 anchors, maximum bound error (cm)', report['error'], 'installed', args.install)


if __name__ == '__main__':
    main()
