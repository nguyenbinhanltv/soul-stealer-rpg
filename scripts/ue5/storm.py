"""Circle, sector and lightning shaders from the original brush fragments."""
import argparse
import os
from pathlib import Path
import shutil

import coils
import ink
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondStorm'
LIGHTNING = '21dff4ff84dd556c7f43375def3e3ea1abf2887536bfd5ea1f7eafb7943f0fe3'


def lightning():
    common = ink.source('shading').split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    text = coils.shader('lightning', LIGHTNING).split('const FRAGMENT =')[1].split('`')[1]
    body = text.split('void main() {')[1].rsplit('}', 1)[0]
    body = body.replace('kindle(', 'Brush.kindle(').replace('paint(', 'return Brush.paint(')
    args = 'float3 vAt = float3(U0, U1.x), vTint = float3(U2, U3.x); float vPower = U1.y;'
    return ink.hlsl('struct FBrush {\n' + common + '\n};\nFBrush Brush;\n' + args + body)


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
    (folder / 'lightning.ush').write_text(lightning(), encoding='utf-8')
    (folder / 'warning.ush').write_text(ink.fragment('telegraphs', warnings=True), encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_storm.py', 'storm')
    assets = folder / 'Content/PondStorm'
    if {p.name for p in assets.iterdir()} != {'Lightning.uasset', 'Warnings.uasset'}:
        raise ValueError('missing storm shader')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Storm materials, installed', args.install)


if __name__ == '__main__':
    main()
