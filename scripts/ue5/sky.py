"""Translate the original horizon, moon, clouds and mountain ridges into a UE material."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import shutil

import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondSky'
HASHES = {
    'world/sky': 'ece4c4fa0a3509dc63d1905fb2f289314d95bb2face6e99514480afa0ad92d40',
    'environment': 'd6594c9bf0accd9dcb0cd5254ff8dea496bb1d2e49f59e09e3ffd7813f7dbc52',
    'palette': 'bb86709fb5949fffd685356959817cb8eaa7a90b626f47ea4c434966a925f4f3',
}


def source(key):
    text = (stage.ROOT / 'src/render' / (key + '.ts')).read_text(encoding='utf-8')
    if hashlib.sha256(text.encode()).hexdigest() != HASHES[key]:
        raise ValueError(key + ': changed since 09d97f4')
    return text


def sky_code():
    sky = source('world/sky').split('${HEAVEN_GLSL}')[1].split('`')[0]
    helpers, body = sky.split('void main() {')
    env = source('environment').split('export const HEAVEN_GLSL = /* glsl */ `')[1].split('`')[0]
    eye, rest = env[env.index('const vec3 EYE'):].split('vec2 heavenAt(vec3 d) {')
    args = 'Texture2D Field, SamplerState FieldSampler, '
    methods = 'vec2 heavenAt(' + args + 'float uTime, float uHeaven, vec3 d) {\n' + eye + rest + helpers
    methods = methods.replace('float ridge(', 'float ridge(' + args)
    body = body.split('gl_FragColor =')[0]
    body = body.replace('heavenAt(', 'dome.heavenAt(Field, FieldSampler, uTime, uHeaven, ')
    body = body.replace('ridge(', 'dome.ridge(Field, FieldSampler, ')
    body = body.replace('slate(', 'dome.slate(').replace('hash(', 'dome.hash(')
    body = body.replace('vec2(atan(d.x, -d.z) * 0.3183)', '(atan(d.x, -d.z) * 0.3183).xx')
    text = 'struct PondClouds {\n' + methods + '};\nPondClouds dome;\n' + """
float3 vDir = float3(Ray.y, -Ray.z, -Ray.x);
float uStars = max(0.0, 1 - (uTop.r + uTop.g + uTop.b) * 14) * (1.0 - max(uClouds, uHeaven));
""" + body + '\nreturn c;'
    for old, new in (('vec2', 'float2'), ('vec3', 'float3'), ('mix', 'lerp'), ('fract', 'frac'),
                     ('atan', 'atan2'), ('far', 'falloff'), ('open', 'aperture'), ('hash', 'twinkleHash')):
        text = re.sub(r'\b' + old + r'\b', new, text)
    return (text.replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,')
            .replace('textureLod(uNoise,', 'Texture2DSampleLevel(Field, FieldSampler,'))


def palette():
    result = {}
    text = source('palette')
    for season in ('spring', 'summer', 'autumn', 'winter'):
        block = text.split('  ' + season + ': {')[1].split('  },')[0]
        colors = {key: color for key, color in re.findall(r"(\w+): c\('#([0-9a-f]{6})'\)", block)}
        if not {'skyTop', 'skyMid', 'skyHorizon', 'disc', 'fog'} <= colors.keys():
            raise ValueError(season + ': sky palette')
        result[season] = colors
    return result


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
    (folder / 'sky.ush').write_text(sky_code(), encoding='utf-8')
    stage.write(folder / 'palette.json', palette())
    stage.run_job(folder, args.engine, 'editor_sky.py', 'sky')
    assets = folder / 'Content/PondSky'
    if not (assets / 'PondHorizon.uasset').is_file():
        raise ValueError('missing horizon')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Sky material, installed', args.install)


if __name__ == '__main__':
    main()
