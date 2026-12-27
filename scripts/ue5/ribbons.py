"""Read the nine blade hems in the source GLB and reuse its silk shading in UE."""
import argparse
import hashlib
import math
import os
from pathlib import Path
import shutil

import ink
import render_source
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondRibbons'
BLADES = 'b446afb29a5a66a81dcfb24d0bf330b55da24aa3dd5ec33b32ce3abc998016a9'
SHADER = '7f3d950b02997476762932c2e7c1836e110b6c5fb6e659c3e86981779754d7b7'


def hems():
    glb = (stage.SOURCE / 'blades.glb').read_bytes()
    if hashlib.sha256(glb).hexdigest() != BLADES:
        raise ValueError('blades.glb differs from 09d97f4')
    nodes = stage.glb(glb, 'blades')['nodes']
    forms = []
    for family in ('slash', 'pierce', 'crush'):
        for shape in range(1, 4):
            name = f'blade_{family}_{shape}'
            node, = [n for n in nodes if n.get('name') == name]
            numbers = node['extras']['silks']
            if len(numbers) != shape * 5 or not all(math.isfinite(x) for x in numbers):
                raise ValueError('missing or invalid silk ' + name)
            forms.append([numbers[k:k+5] for k in range(0, len(numbers), 5)])
    return {'blades': BLADES, 'forms': forms}


def fragment():
    text = (stage.ROOT / 'src/render/actors/silks.ts').read_text(encoding='utf-8')
    if not render_source.matches('actors/silks', text, SHADER):
        raise ValueError('silks.ts differs from 09d97f4')
    common = ink.source('shading').split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    body = text.split('const FRAGMENT = /* glsl */ `')[1].split('`')[0].split('void main() {')[1].rsplit('}', 1)[0]
    body = body.replace('discard;', 'return float4(0,0,0,0);').replace('paint(', 'return Brush.paint(')
    body = body.replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,').replace('vec3(peak)', 'peak.xxx')
    inputs = """
float2 vAt = U0;
float vFold = U1.x, vHere = U1.y, vSeed = U2.x;
float3 vTint = float3(U2.y, U3.xy);
float3 uLit = Tint.rgb;
"""
    return ink.hlsl('struct Cloth {\n' + common + '\n};\nCloth Brush;\n' + inputs + body)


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
    (folder / 'ribbons.ush').write_text(fragment(), encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_ribbons.py', 'ribbons')
    assets = folder / 'Content/PondRibbons'
    if not (assets / 'BladeRibbon.uasset').is_file():
        raise ValueError('missing silk material')
    (assets / 'Data').mkdir()
    stage.write(assets / 'Data/Hems.json', hems())
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Blade ribbons, installed', args.install)


if __name__ == '__main__':
    main()
