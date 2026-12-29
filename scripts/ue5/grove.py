"""Import the Trúc Lâm GLB and preserve its web cut, bend and emissive functions."""
import argparse
import csv
import json
import os
from pathlib import Path
import shutil

import ink
import render_source
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondGrove'
GLB = '0292e481fd1695e8d0ec000ed7d9ccff872fd8b3d7fdd770cafb9253668d19d1'
ACTOR = '0bd98295ecf383295fe4b5b70194c1e4a68e9215c442ba50a653e17552499ce2'
MESHES = {'bamboo_stalk', 'bamboo_shoot'}


def recipe():
    src = json.loads((stage.SOURCE / 'manifest.json').read_text(encoding='utf-8'), object_pairs_hook=stage.unique)
    with (stage.ROOT / 'docs/ue5/assets-09d97f4.csv').open(encoding='utf-8-sig', newline='') as stream:
        reference = {row[1]: row[-1] for row in csv.reader(stream)}
    item = stage.describe(dict(src['assets']['grove'], id='grove'), reference)
    if item['sha256'] != GLB or set(item['bounds']) != MESHES or item['joints'] or item['clips']:
        raise ValueError('unexpected grove')
    return dict(revision=stage.REVISION, assets=[item])


def shaders():
    code = (stage.ROOT / 'src/render/actors/grove.ts').read_text(encoding='utf-8')
    if not render_source.matches('actors/grove', code, ACTOR):
        raise ValueError('grove shader changed')

    def block(name):
        return ink.hlsl(code.split('const ' + name + ' = /* glsl */ `')[1].split('`')[0])

    # Interchange maps (x,y,z) metres to (x,z,y) centimetres. Web growth
    # operates in mesh space. Only the last offset is transformed to world.
    bend = block('VERTEX_BEND').split('vStalk = ')[1]
    bend = bend.replace('(instanceMatrix * float4(transformed, 1.0)).y', 'World.z * .01')
    bend = bend.replace('${TALL.toFixed(1)}', '6.0')
    bend = """
float3 transformed = Model.xzy * .01;
float4 aBend = float4(Bend, Heat);
float3 aStalk = State;
float2 uv = Tex;
float4 vStalk = """ + bend + """
float phase = Tex.y * 6.2832 + Wind.z;
float sway = sin(Wind.y * 1.5 + phase) * .6 + sin(Wind.y * 3.7 + phase * 2.3) * .25 + .35;
float2 breeze = Wind.x * float2(.86, .51);
transformed.xz += breeze * (sway * Tex.x * .26);
transformed.y -= abs(sway) * Tex.x * .26 * .15 * length(breeze);
return transformed.xzy * 100 - Model;
"""
    cut = block('FRAGMENT_CUT').replace('${TEETH.toFixed(3)}', '.240').replace('atan(', 'atan2(')
    cut = cut.split('if (stalkDeep <')[0]
    cut = """
float3 vStalkAt = Model.xzy * .01;
float4 vStalkCut = float4(Plane, DistanceAlong);
float4 vStalk = float4(Heat, State.xy, smoothstep(0., .02, Tex.x));
""" + cut + 'return float3(stalkDeep, vStalk.w, Heat);'
    wood = block('FRAGMENT_WOOD').replace('!gl_FrontFacing', 'Side < 0.')
    wood = """
float3 diffuseColor = Pigment * Tint;
float stalkDeep = Cut.x;
float4 vStalk = float4(Cut.z, 0, 0, Cut.y);
""" + wood + 'return diffuseColor;'
    heat = block('FRAGMENT_HEAT').replace('totalEmissiveRadiance +=', 'return')
    heat = """
float3 uStalkTint = float3(.11443537, .87136712, 1.);
float stalkDeep = max(0., Cut.x);
float4 vStalk = float4(Cut.z, 0, 0, Cut.y);
""" + heat
    return {'Bend': bend, 'Cut': cut, 'Wood': wood, 'Heat': heat}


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
    folder = stage.prepare(recipe())
    print(folder, flush=True)
    noise = Path('Generated/Spring/PondNoise.uasset')
    (folder / 'Content' / noise).parent.mkdir(parents=True)
    shutil.copyfile(DEST.parent / noise, folder / 'Content' / noise)
    stage.write(folder / 'shaders.json', shaders())
    stage.run_job(folder, args.engine, 'editor_grove.py', 'grove')
    assets = folder / 'Content/PondGrove'
    report = json.loads((folder / 'grove.json').read_text(encoding='utf-8'))
    if set(report['meshes']) != MESHES or report['error'] > .1:
        raise ValueError('incomplete grove package')
    for name, path in report['meshes'].items():
        stem = f'Bamboo/grove/StaticMeshes/{name}'
        if path != f'/Game/PondGrove/{stem}.{name}' or not (assets / (stem + '.uasset')).is_file():
            raise ValueError(name + ': missing package')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('2 meshes, maximum bound error (cm)', report['error'], 'installed', args.install)


if __name__ == '__main__':
    main()
