"""Convert weather.ts vertex motion in a disposable UE project."""
import argparse
import json
import os
import re
from pathlib import Path
import shutil

import mirror
import render_source
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondPetals'
WEATHER = 'c577c72bf552e5f89ee63465e1a3189023b38159e639cabcb7e8c7a6c9b9a1b1'


def source():
    data = (stage.ROOT / 'src/render/world/weather.ts').read_text(encoding='utf-8')
    if not render_source.matches('world/weather', data, WEATHER):
        raise ValueError('weather.ts differs from 09d97f4')
    return data


def motion(kind, normals=False):
    data = source()
    turn = data.split('const ROTATE = /* glsl */ `')[1].split('`')[0]
    shader = data.split('const ' + kind + ' = /* glsl */ `')[1].split('`')[0]
    body = shader.split('void main() {')[1].split('vWorld =')[0]
    # The steady-season branch of sweep has no displacement. Do not read a
    # particle simulation or use the run RNG to drive these layers.
    body = body.replace('sweep(p, aSeed.w)', 'vec2(0,1)')
    body = body.replace('${WATER_LEVEL.toFixed(3)}', '-0.060')
    body = body.replace('${(WATER_LEVEL + 0.012).toFixed(3)}', '-0.048')
    body = re.sub(r'vColor = .*?;', '', body)
    body = body.replace('turn(', 'petal.turn(').replace('mod(', 'petal.wrap(')
    text = 'struct Blossom {\n' + turn + """
float2 wrap(float2 x, float2 y) { return x - y*floor(x/y); }
float wrap(float x, float y) { return x - y*floor(x/y); }
};
Blossom petal;
float3 position = float3(-Base.y, Base.z, Base.x) * .01;
float3 normal = float3(-Direction.y, Direction.z, Direction.x);
float3 cameraPosition = float3(-Eye.y, Eye.z, Eye.x) * .01;
float4 aSeed = float4(Seed, Phase);
float4 aSpin = float4(Spin, Weight);
float3 uBox = float3(38,11,36);
float2 uBlown = float2(0,0);
float4 uMotion = float4(Motion, Size);
float3 vNormalW;
""" + body
    text += '\nreturn vNormalW;' if normals else '\nreturn float3(world.z, -world.x, world.y) * 100 - Base;'
    for old, new in (('vec2', 'float2'), ('vec3', 'float3'), ('vec4', 'float4'), ('mix', 'lerp'),
                     ('near', 'cameraFade'), ('normal', 'petalNormal'), ('position', 'petalPosition')):
        text = re.sub(r'\b' + old + r'\b', new, text)
    return text


def lighting(scene):
    water = mirror.reflection(scene)
    lights = water[water.index('float3 lamp'):water.index('float3 body')]
    return """
float3 web = float3(-At.y, At.z, At.x) * .01;
float3 n = normalize(Stem) * Facing;
float factor = dot(n, normalize(float3(-6,11,5))) * .5 + .5;
float3 glow = Key * (3.1 * factor*factor * .30) + Hemi * (.24 + .1*n.y);
""" + lights + 'return min(Tint * Gain * (glow + lamp), .96);'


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
    scene = json.loads((DEST.parent / 'Generated/PondData/Scene.json').read_text(encoding='utf-8'))
    stage.write(folder / 'petals.json', dict(colors=scene['spring']['colors'], light=lighting(scene), layers={
        layer: [motion(layer.upper()), motion(layer.upper(), True)] for layer in ('Falling', 'Floating')
    }))
    stage.run_job(folder, args.engine, 'editor_petals.py', 'petals')
    assets = folder / 'Content/PondPetals'
    if {p.name for p in assets.iterdir()} != {'Falling.uasset', 'Floating.uasset'}:
        raise ValueError('incomplete petal package')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Petal materials, installed', args.install)


if __name__ == '__main__':
    main()
