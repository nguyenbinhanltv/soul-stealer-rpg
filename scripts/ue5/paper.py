"""Build the offline picture brush from the original web shader in an empty project."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import shutil

import stage

DEST = stage.ROOT / 'unreal/HonKiem/Content/PondPaper'
PAINT = '31c36594d636273c965289fce0c95ee7b2d2460b18528bde679c23a0dff54826'


def code():
    raw = (stage.ROOT / 'src/render/painting.ts').read_bytes().replace(b'\r\n', b'\n')
    if hashlib.sha256(raw).hexdigest() != PAINT:
        raise ValueError('Review painting.ts before updating the UE brush')
    source = raw.decode().split('const FRAGMENT =', 1)[1]
    constants = source[source.index('const vec3 PAPER'):source.index('float lumaOf')]
    methods = source[source.index('float spread('):source.index('vec3 placeOf(')]
    # UE returns centimetres along the view axis. Recreate the original
    # perspective depth for the discontinuity tests (0.5 m to 140 m).
    methods = re.sub(r'texture2D\(tDepth, (.+?)\)\.r', r'depthAt(\1)', methods)
    functions = """
struct PondPainter {
    float2 uTexel;
    float3 seen(float2 p) {
        float2 uv = ClampSceneTextureUV(ViewportUVToSceneTextureUV(float2(p.x,1-p.y),14),14);
        float3 srgb = saturate(SceneTextureLookup(uv,14,true).rgb);
        float3 c = lerp(srgb/12.92, pow((srgb+.055)/1.055,2.4), step(.04045,srgb));
        return sqrt(c);
    }
    float depthAt(float2 p) {
        float2 uv = ClampSceneTextureUV(ViewportUVToSceneTextureUV(float2(p.x,1-p.y),1),1);
        float d = max(.5,SceneTextureLookup(uv,1,false).r * .01);
        return saturate(140.0 / 139.5 * (1.0 - .5/d));
    }
    float lumaOf(float3 c) { return dot(c,float3(.2126,.7152,.0722)); }
""" + methods + """
};
PondPainter brush;
float2 vUv = float2(Viewport.x, 1 - Viewport.y);
float2 uTexel = GetSceneTextureViewSize(14).zw;
brush.uTexel = uTexel;
"""
    main = source[source.index('  float measure ='):source.index('  gl_FragColor =')]
    main = re.sub(r'  vec3 place = placeOf.*?  #ifdef PRINT.*?  #endif', """
  float away = distance(World.xyz, Camera.xyz) * .01;
  float mist = smoothstep(uReach * 1.15, uReach * 2.3 + 6.0, away);
  float water = 1.0 - smoothstep(-0.03, 0.03, World.z * .01);
  float3 c = patches(vUv + tremble * (uPrint > .5 ? 4.0 : 5.0), (uPrint > .5 ? 8.0 : 5.5) * unit);
""", main, flags=re.S)
    main = main.replace('#ifdef PRINT', 'float3 sheetColor; float margin, rough; if (uPrint > .5) {')
    main = main.replace('#else', '} else {').replace('#endif', '}')
    main = main.replace('vec3 sheetColor =', 'sheetColor =').replace('float margin =', 'margin =').replace('float rough =', 'rough =')
    main = main.replace('EDGE', '(uPrint > .5 ? .0016 : .05)')
    main = main.replace('texture2D(uNoise, ', 'Texture2DSample(Field, FieldSampler, ')
    main = re.sub(r'\b(lumaOf|patches|bend|spread|seen)\(', r'brush.\1(', main)
    output = """
float3 linearRGB = saturate(sheetColor * sheetColor);
return lerp(12.92 * linearRGB, 1.055 * pow(linearRGB,1./2.4) - .055, step(.0031308,linearRGB));
"""
    text = functions + constants + main + output
    text = text.replace('vec3(0.0)', '(0.0).xxx').replace('vec3(1.0)', '(1.0).xxx')
    for a, b in (('vec2', 'float2'), ('vec3', 'float3'), ('mix', 'lerp')):
        text = re.sub(r'\b' + a + r'\b', b, text)
    if any(word in text for word in ('texture2D(', 'placeOf(', '#if', 'tDepth', 'uNoise', 'uUnproject', 'gl_FragColor')):
        raise ValueError('Incomplete brush material')
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--engine', default=os.getenv('UE_ROOT'))
    args = parser.parse_args()
    if not args.engine:
        parser.error('need UE_ROOT')
    if args.install and (DEST.exists() or DEST.is_symlink() or DEST.parent.resolve() != DEST.parent):
        parser.error(f'refusing to overwrite {DEST}')
    stage.OUT = stage.ROOT / 'artifacts/ue5/u06'
    folder = stage.prepare({'assets': []})
    print(folder, flush=True)
    noise = Path('Generated/Spring/PondNoise.uasset')
    (folder / 'Content' / noise).parent.mkdir(parents=True)
    shutil.copyfile(DEST.parent / noise, folder / 'Content' / noise)
    (folder / 'paper.ush').write_text(code(), encoding='utf-8')
    stage.run_job(folder, args.engine, 'editor_paper.py', 'paper')
    assets = folder / 'Content/PondPaper'
    if not (assets / 'PondPainting.uasset').is_file():
        raise ValueError('missing picture material')
    if args.install:
        shutil.copytree(assets, folder / 'verified')
        (folder / 'verified').rename(DEST)
    print('Picture material, installed', args.install)


if __name__ == '__main__':
    main()
