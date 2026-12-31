"""Stone that has given under a blow, as a map that the light of the game shades. Started by build.mjs.

A floor is cut in two again and again, along and across the way of the force, as stone breaks: pieces with four corners, small at the blow
and large outside. Each is moved a little, and what is then seen from above is baked: which way it faces (red, green), how light it is
against the whole floor (blue, 128 is as the floor) and how open it lies (alpha).
"""
import itertools
import json
import math
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

o = json.loads(sys.argv[sys.argv.index('--') + 1])
SEED, PIT, RIM, TILT, PIECE, LOOSE, RES = (o[key] for key in ('seed', 'pit', 'rim', 'tilt', 'piece', 'loose', 'res'))
ROUND = o['kind'] == 'pit'
random.seed(SEED)
# Metres: how far a pit reaches, how long a rift is, and how thick the stone.
REACH, RIFT, THICK = 1.25, 3.3, 0.3
W, H = (3.6, 3.6) if ROUND else (4.4, 2.2)


def ease(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def edges(piece):
    return zip(piece, piece[1:] + piece[:1])


def area(piece):
    return 0.5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in edges(piece))


def middle(piece):
    x = y = 0
    for a, b in edges(piece):
        c = a[0] * b[1] - b[0] * a[1]
        x += (a[0] + b[0]) * c
        y += (a[1] + b[1]) * c
    whole = 6 * area(piece)
    return x / whole, y / whole


def longest(piece):
    """The way in which it is longest."""
    c = middle(piece)
    xx = xy = yy = 0
    for p in piece:
        dx, dy = p[0] - c[0], p[1] - c[1]
        xx += dx * dx
        xy += dx * dy
        yy += dy * dy
    return 0.5 * math.atan2(2 * xy, xx - yy)


def split(piece, through, way):
    side = [(p[1] - through[1]) * way[0] - (p[0] - through[0]) * way[1] for p in piece]
    left, right = [], []
    for i, p in enumerate(piece):
        j = (i + 1) % len(piece)
        (left if side[i] >= 0 else right).append(p)
        if side[i] * side[j] < 0:
            t = side[i] / (side[i] - side[j])
            q = tuple(p[k] + t * (piece[j][k] - p[k]) for k in (0, 1))
            left.append(q)
            right.append(q)
    return left, right


def where(x, y):
    """How far from the blow, as a share of what it reaches, and which way the force went there."""
    if ROUND:
        a = math.atan2(y, x)
        return math.hypot(x, y) / (REACH * (0.95 + 0.42 * noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, SEED))))), a
    s = (x + RIFT / 2) / RIFT
    c = min(1, max(0, s))
    wide = 0.16 + 0.62 * c**0.8 * (1 - 0.35 * max(0, c - 0.8) / 0.2) + 0.12 * noise.noise(Vector((x * 2.2, 1 if y > 0 else -1, SEED)))
    return math.hypot(y / wide, (s - c) * RIFT / 0.32), math.atan2(y * 1.5, 0.55)


def broken(piece, depth=0):
    c, size = middle(piece), area(piece)
    k, way = where(*c)
    enough = PIECE * (0.0018 + 0.035 * k**2.2 if k < 1 else 0.14 if k < 1.35 else 0.9)
    if size < enough * math.exp(random.gauss(0, 0.95)) or depth > 12 or size < 0.0006:
        return [piece]
    along = longest(piece)
    a = along + math.pi / 2
    if k > 0.1 and random.random() < 0.62:
        a = min((way, way + math.pi / 2), key=lambda q: abs(math.cos(q - along)))
    a += random.gauss(0, 0.24)
    off = 0.12 * math.sqrt(size)
    halves = split(piece, (c[0] + random.gauss(0, 1) * off, c[1] + random.gauss(0, 1) * off), (math.cos(a), math.sin(a)))
    return [piece] if min(map(len, halves)) < 3 else [small for half in halves for small in broken(half, depth + 1)]


def rough(x, y):
    v = Vector((x, y, 0))
    a = noise.noise_vector(v * 7 + Vector((3, 1, SEED))) * 0.016 + noise.noise_vector(v * 28) * 0.006
    return x + a.x, y + a.y


def outline(piece, step=0.022):
    points = []
    for a, b in edges(piece):
        n = max(1, int(math.dist(a, b) / step))
        points += [rough(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n) for t in range(n)]
    return points


corners, faces, inner = [], [], []


def lay(piece):
    """One piece where it has come to lie: sides, a chipped edge, and its top."""
    c = Vector((*middle(piece), 0))
    k, way = where(c.x, c.y)
    r = random.Random(hash(tuple(piece[0])))
    rim, base = outline(piece), len(corners)
    loose = 1 - ease(0.75, 1.3, k)
    out = Vector((math.cos(way), math.sin(way), 0))
    across = Vector((-out.y, out.x, 0))
    lies = -PIT * math.exp(-((k / 0.42) ** 2)) + RIM * math.exp(-(((k - 0.86) / 0.2) ** 2))
    tilt = math.radians(-TILT * math.exp(-(((k - 0.6) / 0.28) ** 2)) + r.gauss(0, 6) * loose)
    high = lies + r.gauss(0, 0.016) * loose
    if r.random() < 0.09 and k < 0.95:
        high -= r.uniform(0.04, 0.1)
    turns = [Matrix.Rotation(math.radians(r.gauss(0, 5) * loose), 4, axis) for axis in (out, 'Z')]
    place = Matrix.Translation(c + Vector((0, 0, high))) @ Matrix.Rotation(tilt, 4, across) @ turns[0] @ turns[1] @ Matrix.Translation(-c)
    for inset, layer in ((0, 'foot'), (0, 'edge'), (1, 'top')):
        for q in rim:
            v = Vector((*q, 0))
            to = c - v
            far = to.length or 1
            near = where(*q)[0]
            chip = (0.003 + 0.010 * max(0, 1 - 0.6 * near)) * (1 - ease(0.8, 1.45, near))
            goes = inset * chip * (0.5 + 1.3 * abs(noise.noise(v * 22)))
            z = {'foot': -THICK, 'edge': -chip * 1.6 * (0.5 + abs(noise.noise(v * 18))), 'top': 0}[layer]
            corners.append(place @ (v + to / far * min(goes, far * 0.4) + Vector((0, 0, z))))
    n = len(rim)
    for ring in (0, 1):
        for i in range(n):
            a, b = base + ring * n + i, base + ring * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
            inner.append(1)
    faces.append(tuple(base + 2 * n + i for i in range(n)))
    inner.append(0)


def drop(at, size, r):
    """What lies loose in it: a box with uneven corners."""
    base = len(corners)
    turn = Matrix.Rotation(r.random() * 6.3, 4, Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized())
    for a, b, c in itertools.product((-1, 1), repeat=3):
        corners.append(Matrix.Translation(at) @ turn @ Vector((a * size * r.uniform(0.6, 1), b * size * 0.7 * r.uniform(0.6, 1), c * size * 0.5 * r.uniform(0.6, 1))))
    for face in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        faces.append(tuple(base + i for i in face))
        inner.append(1)


w, h = W / 2 + 0.3, H / 2 + 0.3
for piece in broken([(-w, -h), (w, -h), (w, h), (-w, h)]):
    lay(piece)
r = random.Random(SEED)
for _ in range(LOOSE * 3):
    if ROUND:
        a, q = r.random() * math.tau, abs(r.gauss(0, 0.42))
        x, y = q * math.cos(a), q * math.sin(a)
    else:
        x, y = r.uniform(-0.5, 0.5) * RIFT, r.gauss(0, 0.16)
    size = 0.012 + 0.045 * r.random() ** 3
    drop(Vector((x, y, -PIT * math.exp(-((where(x, y)[0] / 0.42) ** 2)) + size * 0.3)), size, r)


def stone(name, dark, light, scale, bump):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    grain, ramp, place = nodes.new('ShaderNodeTexNoise'), nodes.new('ShaderNodeValToRGB'), nodes.new('ShaderNodeNewGeometry')
    for key, value in (('Scale', scale), ('Detail', 8), ('Roughness', 0.68)):
        grain.inputs[key].default_value = value
    for element, at, grey in zip(ramp.color_ramp.elements, (0.32, 0.7), (dark, light)):
        element.position, element.color = at, (grey, grey, grey, 1)
    links.new(place.outputs['Position'], grain.inputs['Vector'])
    links.new(grain.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], surface.inputs['Base Color'])
    if bump:
        node = nodes.new('ShaderNodeBump')
        node.inputs['Strength'].default_value, node.inputs['Distance'].default_value = bump, 0.01
        links.new(grain.outputs[0], node.inputs['Height'])
        links.new(node.outputs[0], surface.inputs['Normal'])
    return material


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
mesh = bpy.data.meshes.new('broken')
mesh.from_pydata([tuple(v) for v in corners], [], faces)
solid = bpy.data.objects.new('broken', mesh)
scene.collection.objects.link(solid)
mesh.materials.append(stone('top', 0.5, 0.5, 26, 0))
mesh.materials.append(stone('inner', 0.62, 0.9, 48, 0.8))
mesh.polygons.foreach_set('material_index', inner)
mesh.update()
bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 0, -PIT - 0.05))
soil = bpy.context.object
soil.data.materials.append(stone('soil', 0.16, 0.34, 60, 1))
bpy.ops.mesh.primitive_plane_add(size=1)
sheet = bpy.context.object
sheet.scale = (W, H, 1)
bpy.ops.object.transform_apply(scale=True)
paper = bpy.data.materials.new('sheet')
paper.use_nodes = True
sheet.data.materials.append(paper)
target = paper.node_tree.nodes.new('ShaderNodeTexImage')
paper.node_tree.nodes.active = target

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.use_denoising = False
scene.world = bpy.data.worlds.new('world')
scene.world.light_settings.distance = 0.22


def bake(kind, samples, **more):
    image = bpy.data.images.new(kind, RES, RES, float_buffer=True, is_data=True)
    target.image = image
    scene.cycles.samples = samples
    for thing in bpy.context.selected_objects:
        thing.select_set(False)
    for thing in (solid, soil, sheet):
        thing.select_set(True)
    bpy.context.view_layer.objects.active = sheet
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.3, max_ray_distance=0.7, margin=0, **more)
    out = np.empty(RES * RES * 4, np.float32)
    image.pixels.foreach_get(out)
    return out.reshape(RES, RES, 4)


faces_to, open_, light = bake('NORMAL', 8), bake('AO', 48), bake('DIFFUSE', 8, pass_filter={'COLOR'})
picture = np.stack([faces_to[..., 0], faces_to[..., 1], light[..., 0], open_[..., 0]], -1)
(np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8).tofile(o['out'])
