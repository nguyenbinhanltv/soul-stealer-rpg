"""Import the two original moving pieces, blade outline and family of lights for Quy Tông."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

import coils
import ink
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondMyriad'
SWORD = 'db17a6b4557fe6588c510da6d567e602a137b033dda760a4596051ee27d2f219'
LIGHT = 'b679b831c717315bb368748695977f2034cdb4dd2afbb2bbb1330798a2f68812'
PHANTOMS = '715c95332c73c8c70d82ad49a6a174fbf8f604a97152dab536e5898a38397380'


def fragment(light):
    source = coils.shader('../actors/swordLight', LIGHT) if light else coils.shader('phantoms', PHANTOMS)
    text = source.split('const FRAGMENT = /* glsl */ `')[1].split('`')[0]
    body = text.split('void main() {')[1].rsplit('}', 1)[0]
    body = body.replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,')
    args = """
float3 uTint = float3(.11443537,.87136712,1.);
"""
    if light:
        args += """
float3 uHot = lerp(uTint, float3(1.,1.,1.), .7);
float3 vAt = float3(U0, 0.);
float2 vEdge = U1;
float uPower = U2.x, uFlame = U2.y, uClock = U3.x;
"""
        return ink.hlsl(args + body.replace('gl_FragColor =', 'return').replace('far', 'outerEdge'))
    common = ink.source('shading').split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    args += """
float3 vAt = float3(U0, U1.x);
float vCover = U1.y, uNow = U3.x;
float4 vTint = float4(uTint * U2.x, U2.y);
"""
    body = body.replace('spread(', 'Brush.spread(').replace('kindle(', 'Brush.kindle(')
    body = body.replace('paint(', 'return Brush.paint(')
    return ink.hlsl('struct FBrush {\n' + common + '\n};\nFBrush Brush;\n' + args + body)


def process(folder):
    subprocess.run(['node', str(Path(__file__).with_name('pieces.mjs')), str(folder), '--onesword'],
                   check=True, cwd=stage.ROOT)
    report = json.loads((folder / 'pieces.json').read_text(encoding='utf-8'))
    if report['blades'] != SWORD or len(report['meshes']) != 2 or report['total'] != 9600:
        raise ValueError('missing guard or blade')
    for name, n, indices in [('light', 466, 1398), ('ghosts', 208, 618)]:
        if len(report[name]['vertices']) != n or len(report[name]['indices']) != indices:
            raise ValueError('missing blade outline')
    for name in ('Phantom', 'SwordLight'):
        (folder / (name + '.ush')).write_text(fragment(name == 'SwordLight'), encoding='utf-8')
    return report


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
    entry = dict(id='onesword', file='onesword.glb', sha256=SWORD)
    folder = stage.prepare(dict(revision=stage.REVISION, assets=[entry]))
    print(folder, flush=True)
    process(folder)
    for source in ('Generated/Spring', 'Generated/Surface', 'Generated/blades'):
        shutil.copytree(DEST.parent / source, folder / 'Content' / source)
    stage.run_job(folder, args.engine, 'editor_myriad.py', 'myriad')
    assets = folder / 'Content/PondMyriad'
    if len(list(assets.rglob('*.uasset'))) != 4 or not (assets / 'Data/Steel.json').is_file():
        raise ValueError('incomplete great sword')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Quy Tông, installed', args.install)


if __name__ == '__main__':
    main()
