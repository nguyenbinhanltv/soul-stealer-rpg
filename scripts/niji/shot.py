"""Pictures of a character for Niji Animate to start from: whole body, plain studio, turned 45 degrees to the right.

    blender -b --factory-startup -P scripts/niji/shot.py -- --model public/assets/vophu.glb \
        --out docs/concepts/niji/vo-phu --shot the-thu=stance:0 --shot di=walk:0.5 --shot chay=run:0.25

A shot is name=clip:part, the part of the clip from 0 to 1. A model without that clip borrows the pose of one that has
it: --pose-from public/assets/vophu.glb. That needs the bone names of the game or a VRM humanoid.
"""
import argparse
import json
import math
import struct
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

p = argparse.ArgumentParser()
p.add_argument('--model', required=True, help='.glb or .vrm')
p.add_argument('--out', required=True, help='start of the file names')
p.add_argument('--shot', action='append', required=True, help='name=clip:part')
p.add_argument('--pose-from', help='a .glb with the clips, for a model that has none')
p.add_argument('--hide', default='', help='meshes to leave out, with commas between')
p.add_argument('--staff', help='mesh of a brush to turn into a plain staff, so that nobody paints ink')
p.add_argument('--turn', type=float, default=0, help='degrees; 180 for a model that looks the other way')
p.add_argument('--room', type=float, default=0.35, help='metres of free floor added before the figure')
p.add_argument('--size', type=int, default=1600)
a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])

SIDES = {'L': 'left', 'R': 'right'}
VRM = {'hips': 'hips', 'spine': 'spine', 'ribs': 'chest', 'chest': 'upperChest', 'neck': 'neck', 'head': 'head'}
CHILD = {}
for s, side in SIDES.items():
    limbs = dict(collar='Shoulder', upper_arm='UpperArm', lower_arm='LowerArm', hand='Hand', thigh='UpperLeg', shin='LowerLeg', foot='Foot', toes='Toes')
    VRM |= {f'{bone}_{s}': side + name for bone, name in limbs.items()}
    chains = [['collar', 'upper_arm', 'lower_arm', 'hand', 'middle_1'], ['thigh', 'shin', 'foot', 'toes']]
    for finger in ('index', 'middle', 'ring', 'little'):
        VRM |= {f'{finger}_{i}_{s}': side + finger.title() + part for i, part in enumerate(('Proximal', 'Intermediate', 'Distal'), 1)}
        chains.append([f'{finger}_{i}' for i in (1, 2, 3)])
    VRM |= {f'thumb_{i}_{s}': f'{side}Thumb{part}' for i, part in enumerate(('Metacarpal', 'Proximal', 'Distal'), 1)}
    for chain in chains:
        CHILD |= {f'{x}_{s}': f'{y}_{s}' for x, y in zip(chain, chain[1:])}


def load(path):
    """The armature and meshes of a file, and its bones by the names of the game."""
    before = set(bpy.data.objects)
    actions = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    rig = next(o for o in new if o.type == 'ARMATURE')
    if rig.animation_data:
        for track in rig.animation_data.nla_tracks:
            track.mute = True
        rig.animation_data.action = None
    meshes = [o for o in new if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
    with open(path, 'rb') as f:
        data = f.read()
    doc = json.loads(data[20:20 + struct.unpack('<I', data[12:16])[0]])
    ext = doc.get('extensions', {})
    human = ext.get('VRMC_vrm', ext.get('VRM', {})).get('humanoid', {}).get('humanBones', {})
    human = {k: v['node'] for k, v in human.items()} if isinstance(human, dict) else {b['bone']: b['node'] for b in human}
    names = {game: doc['nodes'][human[vrm]].get('name') for game, vrm in VRM.items() if vrm in human}
    names |= {game: game for game in VRM if game in rig.pose.bones}
    clips = {x.name.split('.')[0]: x for x in bpy.data.actions if x not in actions}
    return rig, meshes, {k: v for k, v in names.items() if v in rig.pose.bones}, clips


def play(rig, action, part):
    rig.animation_data_create()
    rig.animation_data.action = action
    if action.slots:
        rig.animation_data.action_slot = action.slots[0]
    low, high = action.frame_range
    frame = low + (high - low) * part
    bpy.context.scene.frame_set(int(frame), subframe=frame - int(frame))
    bpy.context.view_layer.update()


def lowest(meshes):
    deps = bpy.context.evaluated_depsgraph_get()
    floor = 9.0
    for o in meshes:
        if not o.hide_render or o in lent:
            seen = o.evaluated_get(deps)
            floor = min([floor] + [(seen.matrix_world @ v.co).z for v in seen.data.vertices])
    return floor


def rest(rig, name):
    return rig.matrix_world @ rig.data.bones[name].matrix_local


def posed(rig, name):
    return rig.matrix_world @ rig.pose.bones[name].matrix


def borrow(rig, bones, giver, theirs):
    """Turns every bone as the other figure turns it, whatever the arms do when each of them stands at rest."""
    both = [b for b in VRM if b in bones and b in theirs]
    missing = [b for b in ('hips', 'thigh_L', 'shin_L', 'upper_arm_L', 'lower_arm_L') if b not in both]
    if missing:
        sys.exit(f'No bones for {missing}. This model has: {[b.name for b in rig.pose.bones]}')
    for b in rig.pose.bones:
        b.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    depth = lambda b: len(rig.data.bones[bones[b]].parent_recursive)
    for b in sorted(both, key=depth):
        turn = posed(giver, theirs[b]).to_quaternion() @ rest(giver, theirs[b]).to_quaternion().inverted()
        next_ = CHILD.get(b)
        if next_ in both:
            mine = rest(rig, bones[next_]).translation - rest(rig, bones[b]).translation
            want = posed(giver, theirs[next_]).translation - posed(giver, theirs[b]).translation
            turn = (turn @ mine).rotation_difference(want) @ turn
        at = posed(rig, bones[b]).translation
        if b == 'hips':
            at = posed(giver, theirs[b]).translation * (at.z / rest(giver, theirs[b]).translation.z)
        whole = Matrix.LocRotScale(at, turn @ rest(rig, bones[b]).to_quaternion(), None)
        rig.pose.bones[bones[b]].matrix = rig.matrix_world.inverted() @ whole
        bpy.context.view_layer.update()


def staff(o):
    """Takes the thick end off a brush and draws the shaft out to the length it had."""
    m = bmesh.new()
    m.from_mesh(o.data)
    at = np.array([v.co[:] for v in m.verts])
    mid = at.mean(0)
    axis = np.linalg.svd(at - mid, full_matrices=False)[2][0]
    along = (at - mid) @ axis
    round_ = np.linalg.norm((at - mid) - np.outer(along, axis), axis=1)
    thick = along[round_ > 1.4 * np.median(round_)]
    if not len(thick):
        return m.free()
    if thick.mean() < along.mean():
        axis, along, thick = -axis, -along, -thick
    end = thick.min() - 1e-4
    m.verts.ensure_lookup_table()
    left = along[along < end]
    bmesh.ops.delete(m, geom=[m.verts[i] for i in np.flatnonzero(along >= end)], context='VERTS')
    bmesh.ops.holes_fill(m, edges=[e for e in m.edges if e.is_boundary], sides=0)
    m.verts.ensure_lookup_table()
    for i in np.flatnonzero(left > left.max() - 0.06):
        m.verts[i].co += Vector((axis * (along.max() - left.max())).tolist())
    m.to_mesh(o.data)
    m.free()


def studio(tall):
    s = bpy.context.scene
    away = 6.8 * tall
    q = math.sqrt(0.5)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.angle = math.radians(30)
    cam.location = ((a.room - away) * q, (-a.room - away) * q, 0.95 * tall)
    cam.rotation_euler = (math.radians(90), 0, math.radians(-45))
    bpy.ops.mesh.primitive_plane_add(size=600)
    floor = bpy.data.materials.new('floor')
    bpy.context.object.data.materials.append(floor)
    floor.use_nodes = True
    nodes, link = floor.node_tree.nodes, floor.node_tree.links.new
    paint = nodes['Principled BSDF']
    paint.inputs['Base Color'].default_value = (0.36, 0.36, 0.36, 1)
    paint.inputs['Roughness'].default_value = 1
    seen, fade, wall, mix = (nodes.new(f'ShaderNode{n}') for n in ('CameraData', 'MapRange', 'Emission', 'MixShader'))
    fade.interpolation_type = 'SMOOTHSTEP'
    fade.inputs['From Min'].default_value, fade.inputs['From Max'].default_value = away + 0.5, away + 9
    wall.inputs[0].default_value = (0.6, 0.6, 0.6, 1)
    link(seen.outputs['View Distance'], fade.inputs['Value'])
    link(fade.outputs['Result'], mix.inputs[0])
    link(paint.outputs[0], mix.inputs[1])
    link(wall.outputs[0], mix.inputs[2])
    link(mix.outputs[0], nodes['Material Output'].inputs[0])
    s.world = bpy.data.worlds.new('world')
    s.world.use_nodes = True
    sky = s.world.node_tree.nodes['Background'].inputs
    sky[0].default_value, sky[1].default_value = (0.8, 0.8, 0.8, 1), 0.75
    for turn, power in (((0.75, 0.15, -1.1), 2.2), ((1.0, -0.2, 0.6), 0.7)):
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
        sun.data.energy, sun.data.angle, sun.data.use_shadow, sun.rotation_euler = power, 0.25, power > 1, turn
        s.collection.objects.link(sun)
    engines = s.render.bl_rna.properties['engine'].enum_items.keys()
    s.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in engines else 'BLENDER_EEVEE_NEXT'
    s.eevee.taa_render_samples = 64
    s.view_settings.view_transform = 'Standard'
    s.render.resolution_x, s.render.resolution_y = a.size, a.size * 3 // 4
    s.render.image_settings.file_format, s.render.image_settings.quality = 'JPEG', 94


bpy.ops.wm.read_factory_settings(use_empty=True)
lent = []
rig, meshes, bones, clips = load(a.model)
print('meshes:', [o.name for o in meshes], '| clips:', sorted(clips))
giver = None
if a.pose_from:
    giver, lent, theirs, clips = load(a.pose_from)
for o in meshes:
    o.hide_render = o.name in a.hide.split(',')
for o in lent:
    o.hide_render = True
if a.staff:
    staff(bpy.data.objects[a.staff])
head = rest(rig, bones['head']).translation.z if 'head' in bones else 1.5
stand = Matrix.Rotation(math.radians(a.turn), 4, 'Z')
studio(head / 1.5)
for shot in a.shot:
    name, _, what = shot.partition('=')
    clip, _, part = what.partition(':')
    if clip not in clips:
        sys.exit(f'No clip {clip}. There are: {sorted(clips)}. Without clips of its own the model needs --pose-from.')
    play(giver or rig, clips[clip], float(part or 0))
    top = rig
    while top.parent:
        top = top.parent
    if giver:
        borrow(rig, bones, giver, theirs)
        top.location.z += lowest(lent) * head / rest(giver, theirs['head']).translation.z - lowest(meshes)
    keep = top.matrix_world.copy()
    top.matrix_world = stand @ keep
    bpy.context.scene.render.filepath = bpy.path.abspath(f'{a.out}-{name}.jpg')
    bpy.ops.render.render(write_still=True)
    top.matrix_world = keep
    if giver:
        top.location.z = 0
