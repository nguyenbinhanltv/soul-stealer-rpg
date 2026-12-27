"""Move the Wisp's hostile and returned fire to a cooked premultiplied material."""
import argparse
import os
from pathlib import Path
import shutil

import coils
import ink
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondFlame'
BOLTS = 'bae8d7c103e189ad2a54019e5667d7423c4a1b09a46ead1290ac4350172963c2'


def fragment():
    common = ink.source('shading').split('uniform sampler2D uNoise;')[1].split('`')[0]
    common = common.replace('void paint', 'float4 paint').replace('gl_FragColor =', 'return')
    text = coils.shader('bolts', BOLTS).split('const FRAGMENT = /* glsl */ `')[1].split('`')[0]
    code = text.split('void main() {')[1].rsplit('}', 1)[0]
    code = code.replace('texture2D(uNoise,', 'Texture2DSample(Field, FieldSampler,')
    code = code.replace('discard;', 'return float4(0,0,0,0);')
    code = code.replace('spread(', 'Brush.spread(').replace('kindle(', 'Brush.kindle(')
    code = code.replace('paint(', 'return Brush.paint(')
    args = """
float2 vAt = U0;
float3 vLook = float3(U1, U2.x);
float vHis = U2.y, vPower = Eye.z < 0.0 ? .35 : 1.;
float3 uTint = float3(1., .04231141, .01370208), uDeep = float3(.42,.02,.008);
float3 uHis = float3(.11443537,.87136712,1.), uHisDeep = float3(.03,.26,.62);
// marks.glow, centered at the bolt's exact ground projection.
if (U3.x > .5) {
    float glow = pow(max(0., 1. - length(U0)), 2.2);
    return Brush.paint(lerp(uTint, uHis, vHis) * glow * .42, .16 * glow);
}
"""
    return ink.hlsl('struct FBrush {\n' + common + '\n};\nFBrush Brush;\n' + args + code.replace('far', 'behind'))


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
    folder = stage.prepare({'assets': []})
    print(folder, flush=True)
    noise = Path('Generated/Spring/PondNoise.uasset')
    (folder / 'Content' / noise).parent.mkdir(parents=True)
    shutil.copyfile(DEST.parent / noise, folder / 'Content' / noise)
    (folder / 'Fire.ush').write_text(fragment(), encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_flame.py', 'flame')
    assets = folder / 'Content/PondFlame'
    if {p.name for p in assets.iterdir()} != {'Fire.uasset'}:
        raise ValueError('missing fire material')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Wisp flame, installed', args.install)


if __name__ == '__main__':
    main()
