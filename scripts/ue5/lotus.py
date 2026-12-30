"""Build the first offer from the pinned Three.js mesh, Canvas marks and GLSL."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

import coils
import ink
import mirror
import render_source
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondLotus'
LOTUS = '24daa262e28a006fe684336ae7d603eeb86574a73382a2d87e2774206a1df170'
EMBLEMS = '652a2e2909aaea2c0a45da7414805e19c6986145dfc5a7a313ad9384f7d980dc'
SHAPE = '5e0c4fbc319754f5539a9f8761b5a45d27e0981a66e89a1ca2530cc6642b6b5c'
SIGNS = ['gale', 'thunder', 'moons', 'swords', 'mirror', 'ember', 'lotus', 'bones', 'soulless', 'frail', 'hunted']


def validate():
    coils.shader('growths', SHAPE)
    coils.shader('lotuses', LOTUS)
    for path, digest in (
        ('emblems.ts', EMBLEMS),
        ('render/palette.ts', 'bb86709fb5949fffd685356959817cb8eaa7a90b626f47ea4c434966a925f4f3'),
    ):
        text = (stage.ROOT / 'src' / path).read_text(encoding='utf-8')
        if not render_source.matches(path.removeprefix('render/').removesuffix('.ts'), text, digest):
            raise ValueError('changed ' + path)


def body(name):
    text = coils.shader('lotuses', LOTUS)
    part = text.split('const ' + name + '_FRAGMENT = /* glsl */ `')[1].split('`')[0]
    return part.split('void main() {')[1].rsplit('}', 1)[0]


def paint(sign):
    shading = ink.source('shading')
    common = shading.split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    if sign:
        args = """float4 vState = float4(U1, U2);
float2 vUv = float2((vState.x + U0.x * .5 + .5) / 11., .5 - U0.y * .5);
"""
        code = body('SIGN').replace('texture2D(tSigns,', 'Texture2DSampleBias(Atlas, AtlasSampler,')
    else:
        args = 'float4 vPlace = float4(0,0,U1); float3 vState = float3(U2,U3.y);'
        ring = shading.split('const BRUSH_GLSL = /* glsl */ `')[1].split('`')[0]
        common += ring.replace('brushRing(', 'brushRing(Texture2D Field, SamplerState FieldSampler, ')
        code = body('SEAL').replace('brushRing(', 'Brush.brushRing(Field, FieldSampler, ')
        code = code.replace('pow((reach - t) / 0.05,', 'pow(abs(reach - t) / 0.05,')
    args += 'float3 vTint = Tint.rgb; float2 vAt = U0; float uNow = U3.x;'
    code = code.replace('spread(', 'Brush.spread(').replace('kindle(', 'Brush.kindle(')
    code = code.replace('paint(', 'return Brush.paint(')
    text = 'struct FBrush {\n' + common + '\n};\nFBrush Brush;\n' + args + '\n' + code
    return ink.hlsl(text.replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,').replace('atan(', 'atan2('))


def petal(scene):
    water = mirror.reflection(scene)
    lights = water[water.index('float3 lamp'):water.index('float3 body')]
    colors = scene['spring']['colors']
    args = """
float3 vWorld = float3(-World.y, World.z, World.x) * .01;
float3 vNormalW = float3(U2,U3.x);
float3 vState = float3(U0, U1.x);
float4 vLook = float4(Tint.rgb, U1.y);
float vBlack = 0, Clock = U3.y;
float3 web = vWorld, uKeyDir = normalize(float3(-6,11,5));
"""
    for key, name in [('Key', 'uKey'), ('Hemi', 'uHemi'), ('Rim', 'uRimColor')]:
        args += f'float3 {name} = {mirror.vector(colors[key])};\n'
    args += 'uKey *= 3.1 / 3.14159265;\n'
    code = body('PETAL').replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,')
    code = code.replace('discard;', 'return float4(0,0,0,0);')
    code = code.replace('(gl_FrontFacing ? 1.0 : -1.0)', 'Facing')
    code = code.replace('normalize(cameraPosition - vWorld)', 'normalize(float3(-ToEye.y, ToEye.z, ToEye.x))')
    code = code.replace('vec3 light =', lights + 'vec3 light =').replace('localLight(vWorld, n)', 'lamp')
    code = code.replace('vec3(0.96)', 'vec3(.96,.96,.96)').replace('gl_FragColor =', 'return')
    return ink.hlsl(args + code)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine:
        parser.error('need UE_ROOT')
    if args.install and (DEST.exists() or DEST.is_symlink()):
        parser.error(f'refusing to overwrite {DEST}')
    validate()
    stage.OUT = stage.ROOT / 'artifacts/ue5/u09'
    folder = stage.prepare({'assets': []})
    print(folder, flush=True)
    noise = Path('Generated/Spring/PondNoise.uasset')
    (folder / 'Content' / noise).parent.mkdir(parents=True)
    shutil.copyfile(DEST.parent / noise, folder / 'Content' / noise)
    subprocess.run(['node', 'scripts/ue5/lotus.mjs', str(folder)], cwd=stage.ROOT, check=True)
    model = json.loads((folder / 'Lotus.json').read_text(encoding='utf-8'))
    if model['ids'] != SIGNS:
        raise ValueError('gift order changed')
    scene = json.loads((DEST.parent / 'Generated/PondData/Scene.json').read_text(encoding='utf-8'))
    for name, text in [('Sign', paint(True)), ('Seal', paint(False)), ('Petal', petal(scene))]:
        (folder / (name + '.ush')).write_text(text, encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_lotus.py', 'lotus')
    assets = folder / 'Content/PondLotus'
    if {p.stem for p in assets.glob('*.uasset')} != {'GiftSigns', 'Sign', 'Seal', 'Petal'}:
        raise ValueError('incomplete lotus package')
    (assets / 'Data').mkdir()
    shutil.copyfile(folder / 'Lotus.json', assets / 'Data/Lotus.json')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Lotus art, installed', args.install)


if __name__ == '__main__':
    main()
