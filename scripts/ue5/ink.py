"""Convert the pinned web brush fragments, preserving premultiplied cover."""
import argparse
import os
from pathlib import Path
import re
import shutil

import render_source
import stage

ROOT = stage.ROOT
DEST = ROOT / 'unreal/HonKiem/Content/PondInk'
HASHES = {
    'arcs': '8d69f94f400bfeb56826f87e556bcd3fd7a9965b22897d905ee2f5276245f017',
    'telegraphs': '15c93312e7114a5f9a501e8896c7c691b2396f2964c0b18edd9fc149d42d0915',
    'shading': '530ba81bfecf7d457e9d1723628b2b347afef935925e3563bd83bee88ec1098c',
}


def source(name):
    path = ROOT / 'src/render/vfx' / (name + '.ts')
    data = path.read_text(encoding='utf-8')
    if not render_source.matches('vfx/' + name, data, HASHES[name]):
        raise ValueError(name + ': source differs from 09d97f4')
    return data


def hlsl(text):
    for old, new in (('vec2', 'float2'), ('vec3', 'float3'), ('vec4', 'float4'),
                     ('mix', 'lerp'), ('fract', 'frac'), ('line', 'brushLine'), ('near', 'edgeNear')):
        text = re.sub(r'\b' + old + r'\b', new, text)
    text = re.sub(r'float3\(([15]\.0)\)', r'float3(\1, \1, \1)', text)
    return text


def fragment(name, *, warnings=False):
    common = source('shading').split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    text = source(name).split('const FRAGMENT = /* glsl */ `')[1].split('`')[0]
    before, body = text.split('void main() {')
    if name == 'arcs':
        args = 'float4 vStroke = float4(U0, U1), vLook = float4(U2, U3); float3 vTint = Tint.rgb;'
        body = body.replace('texture2D(uNoise,', 'Texture2DSampleBias(Field, FieldSampler,')
    else:
        common += 'float slice(' + before.split('float slice(')[1]
        if warnings:
            # U1.y carries the full seed. Colour channels encode discrete settings, never the seed.
            args = """float2 vAt = U0, uSnow = float2(0,0);
float4 vSize = float4(U1.x, .85, 0, U1.y), vState = float4(U2, U3);
float vPattern = round(Tint.g * 255.), vShape = Tint.r;
float3 uTint = float3(1, lerp(.04231141, .75294222, Tint.b), .01370208);"""
        else:
            args = """float2 vAt = U0, uSnow = float2(0,0);
float4 vSize = float4(U1, 0, Tint.r), vState = float4(U2, U3);
float vPattern = 0, vShape = 1;
float3 uTint = float3(1, 0.04231141, 0.01370208);"""
        body = body.replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,')
        body = body.replace('${MARGIN.toFixed(2)}', '0.35')
    body = body.rsplit('}', 1)[0].replace('discard;', 'return float4(0,0,0,0);')
    for method in ['spread', 'deepen', 'kindle', 'slice', 'paint']:
        body = body.replace(method + '(', 'Brush.' + method + '(')
    body = body.replace('Brush.paint(', 'return Brush.paint(')
    if 'return Brush.paint(' not in body or '${' in body or 'texture2D(' in body:
        raise ValueError(name + ': unconverted fragment')
    return hlsl('struct FBrush {\n' + common + '\n};\nFBrush Brush;\n' + args + '\n' + body)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine:
        parser.error('need UE_ROOT')
    if args.install and (DEST.exists() or DEST.is_symlink()):
        parser.error(f'refusing to overwrite {DEST}')
    stage.OUT = ROOT / 'artifacts/ue5/u06'
    folder = stage.prepare({'assets': []})
    print(folder, flush=True)
    noise = Path('Generated/Spring/PondNoise.uasset')
    (folder / 'Content' / noise).parent.mkdir(parents=True)
    shutil.copyfile(DEST.parent / noise, folder / 'Content' / noise)
    for name in ('arcs', 'telegraphs'):
        (folder / (name + '.ush')).write_text(fragment(name), encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_ink.py', 'ink')
    assets = folder / 'Content/PondInk'
    if {p.name for p in assets.iterdir()} != {'PondArc.uasset', 'PondSector.uasset', 'PondSpark.uasset'}:
        raise ValueError('incomplete brush package')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Created three local materials, installed:', args.install)


if __name__ == '__main__':
    main()
