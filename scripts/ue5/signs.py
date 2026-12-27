"""Kiếm Chỉ and Kim Chung shaders from the original brush fragments."""
import argparse
import os
from pathlib import Path
import shutil

import coils
import ink
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondSigns'
SOURCES = {
    'pointing': '405abfb9fc8427ddccb0161802f114d3397aaa576591e466ee53c55f5e3e9e6b',
    'bell': 'f28825f0886b2ffaa8985385cab7519c2291baa74c68448f9219e5e55ea51c82',
}


def fragment(name):
    common = ink.source('shading').split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    source = coils.shader(name, SOURCES[name]).split('const FRAGMENT = /* glsl */ `')[1].split('`')[0]
    before, body = source.split('void main() {')
    body = body.rsplit('}', 1)[0]
    if name == 'pointing':
        args = """
float2 vAt = U0;
float3 vState = float3(U1, 0);
float vSign = U2.x, vLong = U2.y, uNow = U3.x;
float3 uTint = float3(.11443537, .87136712, 1.);
"""
        body = body.replace('return;', '')
    else:
        args = """
float3 vAt = float3(U0, U1.x);
float vEdge = U1.y, vFar = U2.x, uNow = U3.y;
float4 vPlace = float4(0, 0, U2.y, U3.x / .7);
float2 vBlow = float2(U3.x, U3.x < .7 ? 1. : 0.);
float4 vTint = float4(Tint.rgb, .34);
"""
        common += 'float line(' + before.split('float line(')[1]
        body = body.replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,')
        body = body.replace('discard;', 'return float4(0,0,0,0);')
        for fn in ('line', 'spread', 'kindle'):
            body = body.replace(fn + '(', 'Brush.' + fn + '(')
    body = body.replace('paint(', 'return Brush.paint(')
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
    for name in SOURCES:
        (folder / (name + '.ush')).write_text(fragment(name), encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_signs.py', 'signs')
    assets = folder / 'Content/PondSigns'
    if {p.name for p in assets.iterdir()} != {'Pointing.uasset', 'Bell.uasset'}:
        raise ValueError('missing formation shader')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Formation materials, installed', args.install)


if __name__ == '__main__':
    main()
