"""Spring palette and per-material inputs from the pinned web scene. Host only."""
import hashlib
import json
import math
from pathlib import Path
import struct

import render_source

ROOT = Path(__file__).resolve().parents[2]
PINS = {
    'aim': 'fe5b8a1146ccefe745b9db3319ba9a4fa58278c7ebfc2fd3ee12c8b2ac7e1dbc',
    'actors/rise': '35085968c1161bdd62a8351f4f3ac767ab12c204cfcbb2e84418d8dfe999ad9b',
    'stylized': '3e5c40e426ccf4ce1a77782e49db23ccd00fa27bf84c371b382904bef6f5f857',
    'actors/player': '62eca85b6918b8c700862ab7505e211bffc67206937b7c420ecec3a74c731c79',
    'actors/enemyView': '92061d853531f3fc0971f30968c68d45987326d4c80b53c35de0aab39d2cdb13',
    'actors/weld': '2c6c8288175289efaaa3c10299c269a53bf9b392141fdc5f4586188a268b10ff',
    'actors/bladeView': 'a1f6f3ecbba80bf66e5b0b793bb7172cd037f0bcda38ac71a6222693577f0b40',
    'world/greatBell': '3be728e5facbacc864b43eaaece625d7f9b0ff917bdec258df6f93c4ac41bec3',
    'noise': '570b644d6894e0e146fee1ec6267ca180de2737297426c6fc4a3f02df7e4b1ae',
    'world/lanterns': '4cc2fa9e0b6b07fa7c7e13ed563aa3f3cd666f76231494fbf9ed39c171e735a7',
    'world/lights': 'deb15249ecd7992e13f582c6cb2865e2311e6ad9ea6db5e6d9b9de7de5519578',
    'palette': 'bb86709fb5949fffd685356959817cb8eaa7a90b626f47ea4c434966a925f4f3',
}
HERO = {'M_Skin': .8, 'M_Hair': .6, 'M_Straw': .7, 'M_Bronze': .7, 'M_Steel': .6, 'M_Lacquer': .5}
WEAPONS = {'M_Silver': (.2, 1), 'M_Bronze': (.4, .7), 'M_Iron': (.42, .7)}
ACTORS = {'husk': 'PondShade', 'ronin': 'PondSilk', 'blades': 'PondSteel'}
PARENTS = ('PondVertex', 'PondLeaves', *ACTORS.values())


# The second digest covers the stageSurface extraction used by the shared world renderer.
DIORAMA = {'8234eef4f9a71b0139d2971e9be175f8edbda2216914c45e19338b5c8d3c5617',
           '808f7131b64a6334775ff721f17712944044775c734859949ca473a9f5b1e532'}


def verify():
    source = (ROOT / 'src/render/world/diorama.ts').read_text(encoding='utf-8')
    if not any(render_source.matches('world/diorama', source, digest) for digest in DIORAMA):
        raise ValueError('web lighting changed in world/diorama')
    for name, digest in PINS.items():
        text = (ROOT / 'src/render' / (name + '.ts')).read_text(encoding='utf-8')
        if not render_source.matches(name, text, digest):
            raise ValueError('web lighting changed in ' + name)


def style(key, row):
    name, pbr = row['name'], row['pbrMetallicRoughness']
    rough, metal = pbr.get('roughnessFactor', 1), pbr.get('metallicFactor', 1)
    parent = ACTORS.get(key, PARENTS[int(row.get('doubleSided', False))])
    tint = pbr.get('baseColorFactor', [1, 1, 1, 1])[:3]
    rim = {'M_Wood': .35, 'M_Leaf': .4}.get(name, .3)
    lamp = .3 if key == 'props' and name == 'M_Stone' else 1
    glow = row.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 0)
    fire = key in ('husk', 'wisp', 'ronin') and name == 'M_Glow'
    if key == 'ronin':
        rim = HERO.get(name, 1.15)
    if key in ('husk', 'wisp'):
        parent = 'PondShade'
        rim = 0 if fire else (.88 if key == 'wisp' and name == 'M_Cloth' else .85)
    if key == 'blades':
        rim = {'M_Silver': .75, 'M_Cloth': .2}.get(name, .45)
        rough, metal = WEAPONS.get(name, (rough, metal))
    if key in ACTORS or key == 'wisp':
        # actors/weld.ts packs the three surface factors into normalized bytes.
        def byte(v):
            return math.floor(v * 255 + .5) / 255
        rough, metal, rim = byte(rough), byte(metal), byte(rim / 1.25) * 1.25
    if fire:
        tint, glow = [0, 0, 0], 0
    params = dict(Rough=rough, Metal=metal, Rim=rim, Lamp=lamp, Glow=glow, Fire=int(fire))
    if parent in ('PondVertex', 'PondLeaves'):
        detail = wet = 0
        if key == 'diorama':
            detail = {'M_Stone': .75, 'M_Wood': .5, 'M_Leaf': 0}.get(name, .4)
            wet = 1
        elif key == 'props' and name == 'M_Stone':
            detail, wet = .7, 1
        elif key == 'bell' and name != 'M_Glow':
            # The bronze rack shares its material with the body, which overrides detail at runtime.
            detail, wet = .6, 1
            params.update(Rim=.45, Lamp=.8)
        params['Wet'] = wet
        if parent == 'PondVertex':
            params['Detail'] = detail
    return dict(parent=parent, tint=tint, params=params)


def rest_span(doc, actor='Husk'):
    # Body.Shape uses the merged rest positions, even during a fall.
    positions = [doc['accessors'][p['attributes']['POSITION']] for m in doc['meshes'] for p in m['primitives']]
    low = min(v['min'][1] for v in positions)
    high = max(v['max'][1] for v in positions)
    if not math.isfinite(high - low) or high <= low:
        raise ValueError(f'invalid {actor} span')
    return low * 100, (high - low) * 100


def build(folder):
    verify()
    groups = {}
    for item in json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))['assets']:
        key = item['id']
        data = (folder / 'Input' / (key + '.glb')).read_bytes()
        if hashlib.sha256(data).hexdigest() != item['sha256']:
            raise ValueError('source mismatch ' + key)
        size, = struct.unpack_from('<I', data, 12)
        doc = json.loads(data[20:20 + size])
        for mesh in doc['meshes']:
            for part in mesh['primitives']:
                if ('COLOR_0' in part['attributes']) != (key != 'ronin'):
                    raise ValueError('unexpected vertex colour channel ' + key)
                if key in ('blades', 'ronin') and 'TEXCOORD_0' not in part['attributes']:
                    raise ValueError('missing atlas coordinates ' + key)
        if key == 'husk':
            (folder / 'husk-span.json').write_text(json.dumps(rest_span(doc)), encoding='utf-8')
        groups[key] = {row['name']: style(key, row) for row in doc['materials']}
    if set(groups) != {'husk', 'diorama', 'props', 'bell', 'blades', 'ronin'}:
        raise ValueError('missing pond material group')
    (folder / 'lighting.json').write_text(json.dumps(groups, allow_nan=False), encoding='utf-8')
