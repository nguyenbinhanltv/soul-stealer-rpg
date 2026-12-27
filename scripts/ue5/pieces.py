"""Import the hinged parts of the nine original blade forms as independent rigid meshes."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

import ribbons
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondPieces'


def process(folder):
    subprocess.run(['node', str(Path(__file__).with_suffix('.mjs')), str(folder)], check=True, cwd=stage.ROOT)
    report = json.loads((folder / 'pieces.json').read_text(encoding='utf-8'))
    if report['blades'] != ribbons.BLADES or len(report['meshes']) != 38 or report['total'] != 27208:
        raise ValueError('incomplete steel')
    return report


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
    entry = dict(id='blades', file='blades.glb', sha256=ribbons.BLADES)
    folder = stage.prepare(dict(revision=stage.REVISION, assets=[entry]))
    print(folder, flush=True)
    process(folder)
    for source in ('Generated/Spring', 'Generated/Surface', 'Generated/blades'):
        shutil.copytree(DEST.parent / source, folder / 'Content' / source)
    stage.run_job(folder, args.engine, 'editor_pieces.py', 'pieces')
    assets = folder / 'Content/PondPieces'
    if len(list(assets.rglob('*.uasset'))) != 38 or not (assets / 'Data/Steel.json').is_file():
        raise ValueError('incomplete set of imported blades')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Steel components, installed', args.install)


if __name__ == '__main__':
    main()
