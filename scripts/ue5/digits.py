"""Bake the web damage digits after loading Be Vietnam Pro, including the strong-hit star."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import subprocess

import coils
import ink
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondDigits'
GLYPHS = '5790a5d1983f8fcd1c55e4c87f3e2eb1354d71592521346d4989f3a77e931bc5'
NUMBERS = '7ea1f7ee10c48c3d5c34772ebfc873a45edc145426e85f70feba12ec1eceb953'
FONT = '7c5d0871188c09339a6eb46948420ed9b11f3d06ea3ff1c5d1cf41b06a3504e7'


def fragment():
    coils.shader('glyphs', GLYPHS)
    text = coils.shader('numbers', NUMBERS)
    common = ink.source('shading').split('uniform sampler2D uNoise;')[1].split('// The noise')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    code = text.split('const FRAGMENT =')[1].split('void main() {')[1].split('}')[0]
    code = code.replace('texture2D(tGlyphs,', 'Texture2DSampleBias(Field, FieldSampler,')
    code = code.replace('discard;', 'return float4(0,0,0,0);').replace('paint(', 'return Brush.paint(')
    args = 'float2 vUv = U0; float4 vTint = float4(U1, U2);'
    return ink.hlsl('struct FBrush {\n' + common + '\n};\nFBrush Brush;\n' + args + '\n' + code)


def validate(atlas, data):
    if (data['width'], data['height']) != (1100, 128) or hashlib.sha256(atlas).hexdigest() != data['sha256']:
        raise ValueError('incorrect glyph atlas')
    if len(data['coverage']) != 11 or any(min(c['face'], c['edge']) < 1000 for c in data['coverage']):
        raise ValueError('missing a face or outline')
    steps = data['advance']
    if len(steps) != 11 or not all(0.3 < step < 0.7 for step in steps) or not math.isclose(steps[10], .52, abs_tol=1e-6):
        raise ValueError('invalid glyph advances')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine:
        parser.error('need UE_ROOT')
    if args.install and (DEST.exists() or DEST.is_symlink()):
        parser.error(f'refusing to overwrite {DEST}')
    font = stage.ROOT / 'node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-latin-800-normal.woff2'
    if hashlib.sha256(font.read_bytes()).hexdigest() != FONT:
        raise ValueError('unexpected Be Vietnam Pro 800')
    code = fragment()
    stage.OUT = stage.ROOT / 'artifacts/ue5/u09'
    folder = stage.prepare(dict(revision=stage.REVISION, assets=[], glyphs=GLYPHS, numbers=NUMBERS, face=FONT))
    print(folder, flush=True)
    data = json.loads(subprocess.check_output(['node', str(Path(__file__).with_suffix('.mjs')), str(folder)]))
    validate((folder / 'Digits.png').read_bytes(), data)
    (folder / 'numbers.ush').write_text(code, encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_digits.py', 'digits')
    assets = folder / 'Content/PondDigits'
    if {p.name for p in assets.iterdir()} != {'Digits.uasset', 'Numbers.uasset'}:
        raise ValueError('incomplete glyph assets')
    (assets / 'Data').mkdir()
    stage.write(assets / 'Data/Digits.json', dict(revision=stage.REVISION, **data))
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('11 glyphs', data['sha256'], 'installed', args.install)


if __name__ == '__main__':
    main()
