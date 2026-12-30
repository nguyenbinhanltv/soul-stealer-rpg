"""Keep the resting blade strokes on the original brush atlas."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess

import ink
import render_source
import ribbons
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondCoils'
BRUSH = '1d49e1dc49400ead7069d02b9cb1e290eba49821d7fe93a21fadf8a586128983'


def document(name, expected):
    data = (stage.SOURCE / (name + '.glb')).read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError('changed source ' + name)
    return {n['name']: n['extras'] for n in stage.glb(data, name)['nodes'] if n.get('extras')}


def edges():
    nodes = document('blades', ribbons.BLADES)
    values = []
    for kind in ('slash', 'pierce', 'crush'):
        for i in range(1, 4):
            source = nodes[f'blade_{kind}_{i}']
            if not 0 < source['base'] < source['tip'] < 3:
                raise ValueError('bad edge')
            values.append([source['base'], source['tip']])
    return {'blades': ribbons.BLADES, 'edges': values}


def shader(name, digest):
    text = (stage.ROOT / 'src/render/vfx' / (name + '.ts')).read_text(encoding='utf-8')
    if not render_source.matches('vfx/' + name, text, digest):
        raise ValueError(name + ' differs from 09d97f4')
    return render_source.without_lords('vfx/' + name, text)


def fragment():
    brush = shader('brush', '323dc05b43dd17b6b5a90cdb9127759becf9c3b92544203a2796985e73291186')
    strokes = shader('strokes', '02dc2a59857c0a1f76a301cda41817b29bc6090fda2d7c67328bacd18352244b')
    hairs = document('brush', BRUSH)['brush']['hairs']
    uniform = ','.join(f'{v:.6f}' for v in hairs)
    common = ink.source('shading').split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    code = brush.split('float lasts(float deep,')[1].split('void written(')[0]
    code = code.replace('textureLod(uBrush,', 'Texture2DSampleLevel(Field, FieldSampler,')
    code = code.replace('${HAIRS_LONG.toFixed(1)}', '4.4')
    head = 'float lasts(float deep, float along, float v, Texture2D Field, SamplerState FieldSampler) {\n'
    code = head + 'float4 HAIRS=float4(' + uniform + ');\n' + code.split('{', 1)[1]
    body = strokes.split('    float across = (v - 0.5)')[1].split('\n  }')[0]
    body = 'float across = (v - 0.5)' + body
    body = body.replace('lasts(', 'Brush.lasts(').replace(', v) /', ', v, Field, FieldSampler) /')
    body = body.replace(', v), 1.0 - there', ', v, Field, FieldSampler), 1.0 - there')
    body = body.replace('stays(', 'Brush.stays(').replace('kindle(', 'Brush.kindle(').replace('paint(', 'return Brush.paint(')
    args = """
float v = saturate(U0.x), along = U0.y, seed = U1.x, there = saturate(U1.y);
float4 vTint = float4(U2.xy, U3.x, along);
float3 INK = float3(.012,.03,.06);
float soft = max(1e-5, fwidth(v) * 2.);
"""
    return ink.hlsl('struct FCoil {\n' + common + code + '};\nFCoil Brush;\n' + args + body)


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
    folder = stage.prepare({'assets': [dict(id='brush', file='brush.glb', sha256=BRUSH)]})
    print(folder, flush=True)
    (folder / 'Derived').mkdir()
    output = subprocess.check_output(['node', str(Path(__file__).with_name('webp.mjs')), str(folder), 'brush'])
    if json.loads(output)['pixelCount'] != 1024 * 2048:
        raise ValueError('changed brush')
    (folder / 'coils.ush').write_text(fragment(), encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_coils.py', 'coils')
    assets = folder / 'Content/PondCoils'
    if not all((assets / file).is_file() for file in ('BladeCoil.uasset', 'BladeBrush.uasset')):
        raise ValueError('missing brush material')
    (assets / 'Data').mkdir()
    stage.write(assets / 'Data/Edges.json', edges())
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Blade coils, installed', args.install)


if __name__ == '__main__':
    main()
