"""Takes a character of the workshop down to what the game can draw: fewer triangles, one picture, chains of fewer bones.

    blender -b --factory-startup -P scripts/figures/reduce.py -- WORKSHOP.blend sword-m

The workshop's files are not in this repository. What comes out is: scripts/figures/<name>/figure.glb, picture.webp, chains.json.
"""
import json
import math
import os
import re
import sys

import bmesh
import bpy
import numpy as np

SIZE = 2048
HERE = os.path.dirname(os.path.abspath(__file__))
source, NAME = sys.argv[-2:]
OUT = os.path.join(HERE, NAME)
os.makedirs(OUT, exist_ok=True)

# What each piece is made of, by its picture: name, roughness, metal. Robes are dyed by their roughness, see worldRobes.ts.
CLOTH, SKIN, HAIR, METAL = ('M_Cloth', 0.9, 0), ('M_Skin', 0.7, 0), ('M_Hair', 0.66, 0), ('M_Bronze', 0.6, 0.3)
STRAW, STEEL, LACQUER, GAUZE = ('M_Straw', 0.78, 0), ('M_Steel', 0.24, 0.6), ('M_Lacquer', 0.3, 0), ('M_Gauze', 0.95, 0)
GLOW = ('M_Glow', 0.5, 0)
WHOLE = (0, 0, 1, 1)
# A piece: object, part of the picture's name, what of the picture it uses, where that goes (x, y from the lower left, width, height),
# what it is made of, triangles left, and if it is only a part of what is painted there, which.
UPPER, LOWER = (0, 0, 1024, 1024), (1024, 0, 1024, 1024)
OF_OLD = (0, 0.35, 1, 1), (1280, 1024, 768, 500)
SWORDSMAN_GEAR = [
    ('Gear_Hat', 'ronin_gear', *OF_OLD, STRAW, 1700),
    ('Gear_Hat', 'white4', None, None, GLOW, 384),
    ('Gear_Sword', 'ronin_gear', *OF_OLD, STEEL, 360, (0, 0.402, 1, 0.449)),
    ('Gear_Sword', 'ronin_gear', *OF_OLD, ('M_Grip', 0.8, 0), 300, (0, 0.35, 0.35, 0.402)),
    ('Gear_Sword', 'ronin_gear', *OF_OLD, METAL, 360),
    ('Gear_Sword', 'white4', None, None, GLOW, 40),
    ('Gear_Scabbard', 'ronin_gear', *OF_OLD, LACQUER, 640),
    ('Gear_Scabbard', 'ronin_gear', (0, 0.02, 0.1, 0.06), (1800, 1530, 96, 40), CLOTH, 120),
]
FIGURES = {
    'sword-m': {
        'pieces': [
            ('Body', 'upper_body', WHOLE, UPPER, CLOTH, 6300),
            ('Body', 'lower_body', WHOLE, LOWER, CLOTH, 2800),
            ('Skirt', 'lower_body', WHOLE, LOWER, CLOTH, 4300),
            ('Gear', 'model_', WHOLE, (0, 1024, 640, 640), METAL, 5400),
            ('Gear', 'gear_small', (0, 0, 0.96, 0.83), (0, 1670, 512, 60), CLOTH, 900),
            ('Gear', 'lower_body', WHOLE, LOWER, METAL, 120),
            ('Gear', 'clasp', WHOLE, (648, 1670, 128, 178), METAL, 134),
            ('Hair', 'hair_', WHOLE, (1280, 1530, 512, 512), HAIR, 4600),
            ('Head', 'head_', WHOLE, (640, 1024, 640, 640), SKIN, 4200),
            ('Veil', 'gauze', WHOLE, (0, 1740, 612, 306), GAUZE, 1000),
        ] + SWORDSMAN_GEAR,
        # Nobody looks under a robe that is closed all round. From the last height on it is the belt.
        'hidden': ('Body', 'lower_body', 0.46, 0.98),
    },
    'sword-f': {
        'pieces': [
            ('Body', 'upper_body', WHOLE, UPPER, CLOTH, 5200),
            ('Body', 'lower_body', WHOLE, LOWER, CLOTH, 5000),
            ('Skirt', 'lower_body', WHOLE, LOWER, CLOTH, 4400),
            ('Gear', 'model_', WHOLE, (0, 1024, 640, 640), METAL, 5200),
            ('Gear', 'gear_small', (0, 0, 0.83, 0.68), (0, 1670, 512, 100), CLOTH, 900),
            ('Hair', 'hair_', WHOLE, (1280, 1530, 512, 512), HAIR, 4000),
            ('Head', 'head_', WHOLE, (640, 1024, 640, 640), SKIN, 4000),
            ('Veil', 'gauze', WHOLE, (0, 1780, 512, 256), GAUZE, 520),
        ] + SWORDSMAN_GEAR,
    },
    'fist-m': {
        'pieces': [
            ('Body', 'upper_body', WHOLE, UPPER, CLOTH, 7200),
            ('Body', 'lower_body', WHOLE, LOWER, CLOTH, 8000),
            ('Gear', 'model_', WHOLE, (0, 1024, 768, 768), METAL, 4700),
            ('Gear', 'gear_small', (0, 0, 0.56, 0.37), (0, 1800, 768, 64), CLOTH, 900),
            ('Hair', 'hair_', WHOLE, (1536, 1024, 512, 512), HAIR, 5000),
            ('Head', 'head_', WHOLE, (768, 1024, 768, 768), SKIN, 5000),
        ],
        'arms': 1.32,
    },
    'fist-f': {
        'pieces': [
            ('Body', 'upper_body', WHOLE, UPPER, CLOTH, 7600),
            ('Body', 'lower_body', WHOLE, LOWER, CLOTH, 6200),
            ('Skirt', 'lower_body', WHOLE, LOWER, CLOTH, 680),
            ('Gear', 'model_', WHOLE, (0, 1024, 768, 768), METAL, 5000),
            ('Gear', 'gear_small', (0, 0, 0.6, 0.46), (0, 1800, 768, 80), CLOTH, 1000),
            ('Hair', 'hair_', WHOLE, (1536, 1024, 512, 512), HAIR, 5200),
            ('Head', 'head_', WHOLE, (768, 1024, 768, 768), SKIN, 5000),
        ],
        'arms': 1.32,
    },
    'seal-m': {
        'pieces': [
            ('Body', 'upper_body', WHOLE, UPPER, CLOTH, 7600),
            ('Body', 'lower_body', WHOLE, LOWER, CLOTH, 2800),
            ('Skirt', 'lower_body', WHOLE, LOWER, CLOTH, 5000),
            ('Gear', 'upper_body', WHOLE, UPPER, CLOTH, 200),
            ('Gear', 'gear_small', (0, 0, 0.94, 0.54), (0, 1670, 768, 220), METAL, 3000),
            ('Hair', 'hair_', WHOLE, (1280, 1024, 640, 640), HAIR, 6000),
            ('Head', 'head_', WHOLE, (640, 1024, 640, 640), SKIN, 4200),
            ('Gear_Brush', 'brush', WHOLE, (0, 1024, 640, 320), ('M_Brush', 0.55, 0.15), 1900),
        ],
        'hidden': ('Body', 'lower_body', 0.46, 0.97),
    },
    'seal-f': {
        'pieces': [
            ('Body', 'upper_body', WHOLE, UPPER, CLOTH, 7600),
            ('Body', 'lower_body', WHOLE, LOWER, CLOTH, 2000),
            ('Skirt', 'lower_body', WHOLE, LOWER, CLOTH, 5200),
            ('Gear', 'gear_small', (0, 0, 0.8, 0.8), (0, 1670, 768, 370), METAL, 3000),
            ('Hair', 'hair_', WHOLE, (1280, 1024, 640, 640), HAIR, 6200),
            ('Head', 'head_', WHOLE, (640, 1024, 640, 640), SKIN, 4200),
            ('Gear_Brush', 'brush', (0, 0.55, 1, 1), (0, 1024, 640, 144), ('M_Brush', 0.55, 0.15), 1900),
        ],
        'hidden': ('Body', 'lower_body', 0.46, 1.0),
    },
}
FIGURE = FIGURES[NAME]
# Bones of a chain in the workshop, and how many are left of them.
CHAINS = [
    (r'spring_hair_back_(\d+)_(\d+)$', 'hair_{0}', 3),
    (r'spring_hair_side_([LR])_(\d+)$', 'lock_{0}', 2),
    (r'spring_hair_fringe_([LR])_(\d+)$', 'fringe_{0}', 2),
    (r'spring_gear_scarf_\d+_(\d+)$', 'scarf', 5),
    (r'spring_gear_band_(\d)_(\d+)$', 'sash_{0}', 4),
    (r'spring_knee_([LR]\d)_(\d+)$', 'knee_{0}', 2),
    (r'spring_sleeve_([LR]\d)_(\d+)$', 'sleeve_{0}', 3),
    (r'spring_skirt_([ps]?\d+)_(\d+)$', 'hem_{0}', 3),
]
# What the game draws on its own, by the object it comes from. Everything else is one body.
LOOSE = {'Gear_Hat': 'hat', 'Gear_Sword': 'katana', 'Gear_Scabbard': 'sheath', 'Gear_Brush': 'brush', 'Veil': 'veil'}

bpy.ops.wm.open_mainfile(filepath=os.path.abspath(source))
for view in bpy.context.view_layer.layer_collection.children:
    view.exclude = False
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
arm.animation_data_clear()
for bone in arm.pose.bones:
    bone.matrix_basis.identity()
    for constraint in list(bone.constraints):
        bone.constraints.remove(constraint)

# Which bone each bone becomes.
lengths, ends = {}, {}
found = {}
for bone in arm.data.bones:
    for pattern, title, left in CHAINS:
        m = re.match(pattern, bone.name)
        if m:
            *which, k = m.groups()
            chain = title.format(*which)
            lengths[chain] = max(lengths.get(chain, 0), int(k))
            found[bone.name] = (chain, int(k), left)
into = {}
for name, (chain, k, left) in found.items():
    n = lengths[chain]
    left = min(left, n)
    into[name] = f'{chain}_{1 + (k - 1) * left // n}'
for bone in arm.data.bones:
    if bone.name.endswith('_CharakitEnd'):
        into[bone.name] = into[bone.name.removesuffix('_CharakitEnd')]
        chain = into[bone.name].rsplit('_', 1)[0]
        x, y, z = arm.matrix_world @ bone.head_local
        ends[chain] = [round(x, 4), round(z, 4), round(-y, 4)]
    elif bone.name.startswith('eye.'):
        into[bone.name] = 'head'
    elif re.search(r'\.\d\d\d$', bone.name):
        into[bone.name] = bone.name[:-4]

meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials]
atlas = np.zeros((SIZE, SIZE, 4), np.float32)
atlas[..., 3] = 1
# How brightly each texel of an arm is lit up, so that it does not drown in the dark of the robe behind it.
lift = np.zeros((SIZE, SIZE), np.float32)


def weights_of(o):
    names = [g.name for g in o.vertex_groups]
    kept = {}
    for v in o.data.vertices:
        for g in v.groups:
            name = names[g.group]
            name = into.get(name, into.get(re.sub(r'\.\d\d\d$', '', name), re.sub(r'\.\d\d\d$', '', name)))
            if g.weight > 0 and name in bones_left:
                share = kept.setdefault(name, {})
                share[v.index] = max(share.get(v.index, 0), g.weight) if name in ('Hat', 'Sword', 'Scabbard', 'Brush') else share.get(v.index, 0) + g.weight
    o.vertex_groups.clear()
    for name, share in kept.items():
        group = o.vertex_groups.new(name=name)
        for i, w in share.items():
            group.add([i], min(1, w), 'REPLACE')


bones_left = {b.name for b in arm.data.bones if b.name not in into} | set(into.values())
pasted = {}


def paste(image, box, rect):
    """A part of a picture goes into the common one: averaged down, never up."""
    if (image.name, box) in pasted:
        return
    pasted[image.name, box] = rect
    (u0, v0, u1, v1), (x, y, w, h) = box, rect
    W, H = image.size
    px = np.empty(W * H * 4, np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(H, W, 4)[round(v0 * H):round(v1 * H), round(u0 * W):round(u1 * W)]
    ys, xs = (np.arange(h) + 0.5) / h * px.shape[0], (np.arange(w) + 0.5) / w * px.shape[1]
    k = max(1, round(px.shape[0] / h)), max(1, round(px.shape[1] / w))
    total = 0
    for j in range(k[0]):
        for i in range(k[1]):
            total = total + px[np.clip((ys - k[0] / 2 + j + 0.5).astype(int), 0, px.shape[0] - 1)][:, np.clip((xs - k[1] / 2 + i + 0.5).astype(int), 0, px.shape[1] - 1)]
    total = total / (k[0] * k[1])
    if 'gauze' not in image.name:
        total[..., 3] = 1
    atlas[y:y + h, x:x + w] = total


def material(kind):
    title, rough, metal = kind
    m = bpy.data.materials.get(title)
    if not m or not m.get('own'):
        m = bpy.data.materials.new(title)
        m.name = title
        m['own'] = 1
        m.use_nodes = True
        shader = m.node_tree.nodes['Principled BSDF']
        shader.inputs['Roughness'].default_value = rough
        shader.inputs['Metallic'].default_value = metal
        m.use_backface_culling = False
    return m


def alone(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.hide_set(False)
    o.hide_viewport = False
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


done = {}
for o in meshes:
    used = {p.material_index for p in o.data.polygons}
    if o.data.shape_keys:
        o.shape_key_clear()
    images = {}
    for i in used:
        m = o.data.materials[i]
        images[i] = next(n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
    weights_of(o)
    uv = np.empty(len(o.data.loops) * 2, np.float32)
    layer = o.data.uv_layers.active
    layer.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    # Every face belongs to the piece whose part of the picture it is painted with.
    pieces = [p for p in FIGURE['pieces'] if p[0] == o.name]
    of = np.full(len(o.data.polygons), -1)
    for i, face in enumerate(o.data.polygons):
        image = images[face.material_index]
        cu, cv = uv[list(face.loop_indices)].mean(0)
        for k, (_, picture, box, *_rest) in enumerate(pieces):
            only = _rest[3] if len(_rest) > 3 else box
            if picture in image.name and (only is None or (only[0] <= cu <= only[2] and only[1] <= cv <= only[3])):
                of[i] = k
                break
    if (of < 0).any():
        lost = np.array([uv[list(f.loop_indices)].mean(0) for f in o.data.polygons if of[f.index] < 0])
        raise SystemExit(f'{o.name}: {len(lost)} faces belong to nothing: {lost.min(0)} to {lost.max(0)} of {images}')
    source_images = {k: images[o.data.polygons[int(np.argmax(of == k))].material_index] for k in set(of.tolist())}
    for k, (_, picture, box, rect, kind, left, *_only) in enumerate(pieces):
        if not (of == k).any():
            continue
        if box:
            paste(source_images[k], box, rect)
        # A copy with only these faces.
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.scene.collection.objects.link(c)
        c.modifiers.clear()
        c.matrix_world = o.matrix_world
        q = uv.copy()
        if box:
            q = (q - (box[0], box[1])) / (box[2] - box[0], box[3] - box[1])
            q = (np.clip(q, 0, 1) * (rect[2] - 2, rect[3] - 2) + (rect[0] + 1, rect[1] + 1)) / SIZE
        else:
            q[:] = 0.999
        c.data.uv_layers.active.data.foreach_set('uv', q.ravel())
        c.data.uv_layers.active.name = 'UVMap'
        for other in [l for l in c.data.uv_layers if l != c.data.uv_layers.active]:
            c.data.uv_layers.remove(other)
        for name in [a.name for a in c.data.color_attributes]:
            c.data.color_attributes.remove(c.data.color_attributes[name])
        bm = bmesh.new()
        bm.from_mesh(c.data)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if of[f.index] != k], context='FACES')
        hidden = FIGURE.get('hidden')
        if hidden and hidden[0] == o.name and hidden[1] == picture:
            up = c.matrix_world
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if hidden[2] < (up @ f.calc_center_median()).z < hidden[3]], context='FACES')
            # What is left of a leg gets thinner towards the knee, or the knee would come through the robe when it is bent.
            for v in bm.verts:
                at = up @ v.co
                if at.z > hidden[3] - 0.1:
                    continue
                thin = 1 - 0.38 * min(1, max(0, (at.z - 0.3) / (hidden[2] - 0.3)))
                bone = arm.data.bones['lower_leg.L' if at.x > 0 else 'lower_leg.R']
                a, b = arm.matrix_world @ bone.head_local, arm.matrix_world @ bone.tail_local
                on = a.lerp(b, (a.z - at.z) / (a.z - b.z))
                at.x, at.y = on.x + (at.x - on.x) * thin, on.y + (at.y - on.y) * thin
                v.co = up.inverted() @ at
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        for f in bm.faces:
            f.material_index = 0
            f.smooth = True
        bm.to_mesh(c.data)
        bm.free()
        had = len(c.data.polygons)
        c.data.materials.clear()
        c.data.materials.append(material(kind))
        alone(c)
        if left < had:
            d = c.modifiers.new('d', 'DECIMATE')
            d.ratio = left / had
            d.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier='d')
        if c.data.has_custom_normals:
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
        bpy.ops.object.shade_smooth()
        print('PIECE', NAME, o.name, picture, had, '->', len(c.data.polygons))
        done.setdefault(LOOSE.get(o.name, 'body'), []).append(c)

if FIGURE.get('arms'):
    # The texels of forearms, hands and what they wear, softly outlined.
    for c in done['body']:
        if c.data.materials[0].name in ('M_Hair', 'M_Skin'):
            continue
        names = {g.index: g.name for g in c.vertex_groups}
        arm_of = np.zeros(len(c.data.vertices))
        for v in c.data.vertices:
            arm_of[v.index] = sum(g.weight for g in v.groups if re.match(r'(lower_arm|hand|thumb|index|middle|ring|little)', names[g.group])) + 0.5 * sum(g.weight for g in v.groups if names[g.group].startswith('upper_arm'))
        q = c.data.uv_layers.active.data
        for face in c.data.polygons:
            if arm_of[list(face.vertices)].mean() < 0.4:
                continue
            t = np.array([q[i].uv for i in face.loop_indices]) * SIZE
            lo, hi = np.floor(t.min(0)).astype(int) - 1, np.ceil(t.max(0)).astype(int) + 2
            gx, gy = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
            (ax, ay), (bx, by), (cx, cy) = t
            area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
            if abs(area) < 1e-6:
                continue
            u = ((bx - gx) * (cy - gy) - (cx - gx) * (by - gy)) / area
            v = ((cx - gx) * (ay - gy) - (ax - gx) * (cy - gy)) / area
            inside = (u > -0.3) & (v > -0.3) & (1 - u - v > -0.3)
            view = lift[max(0, lo[1]):hi[1], max(0, lo[0]):hi[0]]
            view[:] = np.maximum(view, inside[:view.shape[0], :view.shape[1]])
    for _ in range(6):
        lift[1:-1, 1:-1] = (lift[1:-1, 1:-1] * 2 + lift[:-2, 1:-1] + lift[2:, 1:-1] + lift[1:-1, :-2] + lift[1:-1, 2:]) / 6
    rgb = atlas[..., :3]
    # Dark places gain more than bright ones, which keep their colour.
    brighter = 1 - (1 - np.clip(rgb, 0, 1)) ** FIGURE['arms']
    atlas[..., :3] = rgb + (brighter - rgb) * lift[..., None]

for o in [o for o in bpy.data.objects if o.type != 'ARMATURE' and not any(o in list_ for list_ in done.values())]:
    bpy.data.objects.remove(o)
kept = []
for name, list_ in done.items():
    bpy.ops.object.select_all(action='DESELECT')
    for c in list_:
        c.select_set(True)
    bpy.context.view_layer.objects.active = list_[0]
    if len(list_) > 1:
        bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active
    whole.name = whole.data.name = name
    kept.append(whole)

# Fewer bones. The first of those that become one gives it its place.
alone(arm)
bpy.ops.object.mode_set(mode='EDIT')
edit = arm.data.edit_bones
heads = {}
for bone in list(edit):
    goal = into.get(bone.name)
    if goal and goal not in heads and bone.name in found:
        heads[goal] = bone.name
parents = {}
for goal, name in heads.items():
    above = edit[name].parent
    while above and above.name in into and into[above.name] == goal:
        above = above.parent
    parents[goal] = into.get(above.name, above.name)
for goal, name in heads.items():
    bone = edit[name]
    bone.name = goal
for goal, above in parents.items():
    edit[goal].use_connect = False
    edit[goal].parent = edit[above]
for bone in list(edit):
    if bone.name in into:
        edit.remove(bone)
bpy.ops.object.mode_set(mode='OBJECT')

for o in kept:
    o.parent = arm
    m = o.modifiers.new('a', 'ARMATURE')
    m.object = arm
    alone(o)
    bare = [v.index for v in o.data.vertices if not v.groups]
    if bare:
        print('BARE', o.name, len(bare))
        (o.vertex_groups.get('hips') or o.vertex_groups.new(name='hips')).add(bare, 1, 'REPLACE')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)

picture = bpy.data.images.new('picture', SIZE, SIZE, alpha=True)
picture.alpha_mode = 'CHANNEL_PACKED'
picture.pixels.foreach_set(atlas.ravel())
picture.file_format = 'WEBP'
picture.save(filepath=os.path.join(OUT, 'picture.webp'), quality=84)
with open(os.path.join(OUT, 'chains.json'), 'w', newline='\n') as f:
    chains = {}
    for goal in heads:
        chains.setdefault(goal.rsplit('_', 1)[0], []).append(goal)
    json.dump({c: {'bones': sorted(b, key=lambda n: int(n.rsplit('_', 1)[1])), 'end': ends.get(c)} for c, b in sorted(chains.items())}, f, indent=1)
    f.write('\n')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'figure.glb'), export_format='GLB', export_animations=False, export_yup=True, export_skins=True, export_influence_nb=4, export_materials='EXPORT', export_normals=True, export_def_bones=False)
print('DONE', NAME, {o.name: len(o.data.polygons) for o in kept}, 'all', sum(len(o.data.polygons) for o in kept), 'bones', len(arm.data.bones))
