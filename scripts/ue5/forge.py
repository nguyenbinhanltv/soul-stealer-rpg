"""Restore the great sword's own colour and inlay atlas and its point-first dissolve."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

import light
import myriad
import stage
import wisp

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondForge'
PIXELS = '7cda6d138ed9d0b8a84f743eb115ee40ba50e7456e750169b6a6c86d76756839'


def recipe():
    light.verify()
    sword = wisp.pinned('onesword')
    if sword['sha256'] != myriad.SWORD:
        raise ValueError('expected the original great sword')
    bounds = wisp.pinned('props')['bounds']['lantern_light']
    doc = stage.glb((stage.SOURCE / 'onesword.glb').read_bytes(), 'onesword')
    surfaces = {m['name']: light.style('blades', m) for m in doc['materials'] if m['name'] in ('M_Silver', 'M_Bronze')}
    if len(surfaces) != 2:
        raise ValueError('incomplete materials')
    # greatSword.ts uses a negative span from the tip to the base. UE local Z is in cm.
    box = sword['bounds']['blade_one']
    return dict(revision=stage.REVISION, assets=[sword], surfaces=surfaces,
                span=[box[5], box[2] - box[5]], height=(bounds[2] + bounds[5]) / 200)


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
    pixels = json.loads(subprocess.check_output(['node', str(Path(__file__).with_name('webp.mjs')),
                                                 str(folder), 'onesword']))
    if pixels != dict(pixelCount=1536 * 1536, pixels=PIXELS):
        raise ValueError('unexpected RGBA pixels in onesword')
    src = DEST.parent / 'Generated'
    scene = json.loads((src / 'PondData/Scene.json').read_text(encoding='utf-8'))
    if scene['revision'] != stage.REVISION:
        raise ValueError('different scene')
    stage.write(folder / 'spring.json', scene['spring'])
    noise = Path('Spring/PondNoise.uasset')
    (folder / 'Content/Generated' / noise.parent).mkdir(parents=True)
    shutil.copyfile(src / noise, folder / 'Content/Generated' / noise)
    stage.run_job(folder, args.engine, 'editor_forge.py', 'forge')
    assets = folder / 'Content/PondForge'
    if {p.name for p in assets.iterdir()} != {'OneAtlas.uasset', 'PondGreat.uasset', 'M_Silver.uasset', 'M_Bronze.uasset'}:
        raise ValueError('missing engraved steel')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Quy Tông atlas, installed', args.install)


if __name__ == '__main__':
    main()
