"""Port the ordinary desktop colour pass from render/post.ts to an isolated UE material."""
import argparse
import os
import re
import shutil

import render_source
import sky
import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondGrade'
POST = '7b4dc97f3b909ea6c9af8b30064513b9b37a2aef3b61d863b897cc8ee57c1d15'


def code():
    source = (stage.ROOT / 'src/render/post.ts').read_text(encoding='utf-8')
    if not render_source.matches('post', source, POST):
        raise ValueError('post.ts differs from 09d97f4')
    source = render_source.without_lords('post', source)
    shader = source.split('const FINAL = /* glsl */ `')[1].split('`')[0]
    curve = shader[shader.index('vec3 filmic('):shader.index('vec3 hush(')]
    curve = curve.replace('vec3(peak)', 'peak.xxx')
    # The camera has unit pre-exposure. UE provides the linear scene and combined
    # bloom as inputs 0 and 2. Sample offsets in scene pixels, not viewport UVs.
    body = """
float3 c = Source.rgb;
float3 n = min(SceneTextureFetchFunc(Parameters,14,1,0).rgb,1.0)
         + min(SceneTextureFetchFunc(Parameters,14,-1,0).rgb,1.0)
         + min(SceneTextureFetchFunc(Parameters,14,0,1).rgb,1.0)
         + min(SceneTextureFetchFunc(Parameters,14,0,-1).rgb,1.0);
"""
    body += shader[shader.index('  c = max(c +'):shader.index('  #ifdef BLOOM')]
    body += """
c += Bloom.rgb * uBloom;
float2 q = Viewport.xy - .5;
float edge = dot(q,q);
"""
    body += shader[shader.index('  c *= 1.0 - smoothstep(0.12'):shader.index('  c += vec3(0.16,')]
    body += shader[shader.index('  c = mix(c, vec3(dot(c,'):shader.index('  gl_FragColor =')]
    body = body.replace('vec3(1.0)', 'vec3(1,1,1)').replace('vec3(dot(c, vec3(0.2126, 0.7152, 0.0722)))',
                                                          'dot(c, vec3(0.2126, 0.7152, 0.0722)).xxx')
    body = body.replace('toneMap(', 'grade.toneMap(')
    body += """
c = saturate(c);
float3 srgb = lerp(12.92 * c, 1.055 * pow(c, 1./2.4) - .055, step(.0031308, c));
float seed = dot(Parameters.SvPosition.xy, float2(12.9898,78.233));
return srgb + (frac(sin(seed + Clock * 3.1) * 43758.5453) - .5) * (1.6 / 255.0);
"""
    result = 'struct PondCurve {\n' + curve + '};\nPondCurve grade;\n' + body
    for old, new in (('mix', 'lerp'), ('vec3', 'float3')):
        result = re.sub(r'\b' + old + r'\b', new, result)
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
    (folder / 'grade.ush').write_text(code(), encoding='utf-8')
    stage.write(folder / 'palette.json', sky.palette())
    stage.run_job(folder, args.engine, 'editor_grade.py', 'grade')
    assets = folder / 'Content/PondGrade'
    if not (assets / 'PondFilm.uasset').is_file():
        raise ValueError('missing colour pass')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Desktop colour material, installed', args.install)


if __name__ == '__main__':
    main()
