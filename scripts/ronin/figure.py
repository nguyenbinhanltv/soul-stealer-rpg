"""Turns the finished figure of the workshop into the one the game draws.

    blender -b FIGURE.blend --python-exit-code 1 -P scripts/ronin/figure.py -- FOLDER

writes FOLDER/figure.glb, the parts on their bones at rest, and FOLDER/figure.webp,
the one picture they share. FIGURE.blend is the character the workshop registered;
it is not part of this repository.

The workshop's figure has about 85,000 triangles and five large pictures. The game
sees him from ten metres away and draws him in several passes, so what nobody can
see is cut off, the rest is thinned out, and all colours move to one picture.
Runs once per figure; build.mjs adds sockets and clips.
"""

import math
import os
import random
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

ATLAS = 2048
"""Triangles each part may keep."""
BUDGET = {
    "Body": 15600,
    "Head": 4000,
    "Hair": 2900,
    "Spring_01_ponytail": 900,
    "Spring_02_front_locks": 1500,
    "Spring_03_skirt": 1700,
    "Gear_Hat": 2300,
    "Gear_SashEnd": 400,
    "Gear_Scabbard": 760,
    "Gear_Scarf": 1100,
    "Gear_Sword": 1100,
    "Gear_Tassels": 560,
    "Gear_ScarfLong": 400,
    "Gear_ScarfShort": 400,
}
"""Pixels a part gets for its size, against the cloth of the body."""
SHARPNESS = {"Head": 1.8, "Hair": 0.45, "Spring_01_ponytail": 0.5, "Spring_02_front_locks": 0.6, "Gear_Hat": 0.95, "Gear_Sword": 1.25}
"""The ends of the scarf, which the game lets blow: their length and width in metres."""
STRIPS = {"Gear_ScarfLong": (0.835, 0.172), "Gear_ScarfShort": (0.555, 0.17)}
"""Strips of cloth whose torn outline exists only as transparency in the picture."""
TORN = ("Gear_SashEnd", "Gear_ScarfLong", "Gear_ScarfShort")
"""Parts that hide what lies behind them in every pose. Hat, scarf and hems come and go."""
COVERS = ("Body", "Head", "Hair", "Spring_02_front_locks")
CULLED = ("Body", "Head", "Hair", "Spring_01_ponytail", "Spring_02_front_locks")

"""Bones the game has no use for, and who takes over what they held. The ends of the scarf are cloth there."""
DROPPED = {"eye.L": "head", "eye.R": "head", "Scarf_long": "upperChest", "Scarf_short": "upperChest"}
"""What the game calls the parts. All that hangs from one bone alone becomes a part of its own."""
JOINED = {
    "ronin_body": ("Body", "Head", "Hair", "Spring_01_ponytail", "Spring_02_front_locks", "Spring_03_skirt", "Gear_Scarf", "Gear_SashEnd", "Gear_Tassels"),
    "ronin_hat": ("Gear_Hat",),
    "ronin_katana": ("Gear_Sword",),
    "ronin_sheath": ("Gear_Scabbard",),
    "ronin_scarf_L": ("Gear_ScarfLong",),
    "ronin_scarf_R": ("Gear_ScarfShort",),
}
"""Roughness and metalness. The picture has light and shade of its own, so metal is only half as bare as real metal."""
MATERIALS = {
    "M_Cloth": (0.92, 0.0),
    "M_Skin": (0.62, 0.0),
    "M_Hair": (0.55, 0.0),
    "M_Straw": (0.78, 0.0),
    "M_Lacquer": (0.3, 0.0),
    "M_Bronze": (0.42, 0.5),
    "M_Steel": (0.24, 0.6),
    "M_Glow": (0.5, 0.0),
}
"""How much more light the straw of his hat and all crimson cloth give back, by colour. The workshop
shows him as a portrait. The game shows him small, at dusk, on grey stone, and these two are what the eye finds."""
STRAW = (3.2, 3.05, 1.75)
CRIMSON = (3.6, 0.5, 0.62)
"""Where in the picture of the gear each material lies, in pixels from its top left corner."""
GEAR = {"M_Steel": (4, 1130, 2044, 1226), "M_Bronze": (1130, 931, 2036, 1121), "M_Lacquer": (720, 1232, 2044, 1312)}

started = time.time()


def say(*words):
    print(f"FIGURE {time.time() - started:5.1f}s", *words, flush=True)


def triangles(mesh):
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def corner_normals(o):
    """How the workshop's figure catches the light: a tree of its faces and the normal at each of their corners."""
    mesh = o.data
    mesh.calc_loop_triangles()
    place = o.matrix_world
    turn = place.to_3x3().inverted().transposed()
    verts = [place @ v.co for v in mesh.vertices]
    faces = [tuple(t.vertices) for t in mesh.loop_triangles]
    normals = [tuple((turn @ mesh.corner_normals[l].vector).normalized() for l in t.loops) for t in mesh.loop_triangles]
    return BVHTree.FromPolygons(verts, faces), verts, faces, normals


def relight(o, light):
    """Gives the thinned part the normals of the full one, so that fewer triangles do not show as facets or seams."""
    tree, verts, faces, normals = light
    mesh = o.data
    found = [None] * len(mesh.loops)
    for p in mesh.polygons:
        for l in p.loop_indices:
            corner = mesh.vertices[mesh.loops[l].vertex_index].co
            # A little inside the face: at a hard edge this decides which side of it is meant.
            spot = corner.lerp(p.center, 0.12)
            best = None
            for hit, _, face, _ in tree.find_nearest_range(spot, 0.004) or [tree.find_nearest(spot)]:
                a, b, c = (verts[i] for i in faces[face])
                facing = (b - a).cross(c - a)
                if facing.length < 1e-12:
                    continue
                cost = (hit - spot).length - 0.004 * facing.normalized().dot(p.normal)
                if best is None or cost < best[0]:
                    best = (cost, hit, face)
            if best is None:
                found[l] = p.normal.copy()
                continue
            _, hit, face = best
            a, b, c = (verts[i] for i in faces[face])
            whole = (b - a).cross(c - a)
            n = whole.normalized()
            size = whole.length
            u, v = (c - b).cross(hit - b).dot(n) / size, (a - c).cross(hit - c).dot(n) / size
            na, nb, nc = normals[face]
            mixed = na * u + nb * v + nc * (1 - u - v)
            found[l] = mixed.normalized() if mixed.length > 1e-6 and mixed.dot(p.normal) > -0.2 else p.normal.copy()
    # Corners that nearly agree become one, or every vertex would be stored several times.
    around = {}
    for l in mesh.loops:
        around.setdefault(l.vertex_index, []).append(l.index)
    for loops in around.values():
        left = list(loops)
        while left:
            first = found[left[0]].copy()
            near = [l for l in left if found[l].dot(first) > 0.8]
            mean = sum((found[l] for l in near), Vector()).normalized()
            for l in near:
                found[l] = mean
            left = [l for l in left if l not in near]
    mesh.normals_split_custom_set([tuple(n) for n in found])


def prepare():
    """Leaves only the parts the game needs, in one space, without face shapes."""
    for o in list(bpy.data.objects):
        if o.type == "ARMATURE" or o.name in BUDGET:
            continue
        bpy.data.objects.remove(o, do_unlink=True)
    parts = {name: bpy.data.objects[name] for name in BUDGET}
    for o in parts.values():
        if o.data.shape_keys:
            o.shape_key_clear()
        if o.data.users > 1:
            o.data = o.data.copy()
        place = o.matrix_world.copy()
        o.data.transform(place)
        o.matrix_world.identity()
        mesh = bmesh.new()
        mesh.from_mesh(o.data)
        bmesh.ops.remove_doubles(mesh, verts=mesh.verts, dist=2e-5)
        bmesh.ops.triangulate(mesh, faces=mesh.faces)
        mesh.to_mesh(o.data)
        mesh.free()
    return parts


def cull(parts):
    """Drops faces that no ray from outside can reach."""
    verts, faces = [], []
    for name in COVERS:
        mesh = parts[name].data
        start = len(verts)
        verts += [v.co.copy() for v in mesh.vertices]
        faces += [[start + i for i in p.vertices] for p in mesh.polygons]
    tree = BVHTree.FromPolygons(verts, faces)
    rng = random.Random(1)
    ways = []
    for i in range(48):
        y = 1 - 2 * (i + 0.5) / 48
        r, a = math.sqrt(1 - y * y), i * 2.39996 + rng.random() * 0.2
        ways.append(Vector((r * math.cos(a), y, r * math.sin(a))))
    for name in CULLED:
        o = parts[name]
        mesh = bmesh.new()
        mesh.from_mesh(o.data)
        hidden = []
        for f in mesh.faces:
            n, c = f.normal, f.calc_center_median()
            if n.length < 0.5:
                hidden.append(f)
                continue
            spots = [c] + [c.lerp(v.co, 0.7) for v in f.verts]
            seen = False
            for side in (1, -1):
                for spot in spots if side > 0 else spots[:1]:
                    start = spot + n * (side * 4e-4)
                    if any(way.dot(n) * side > 0.05 and tree.ray_cast(start, way, 2.5)[0] is None for way in ways):
                        seen = True
                        break
                if seen:
                    break
            if not seen:
                hidden.append(f)
        # A hidden face beside a seen one stays: the thinning may not open a gap there.
        lost = set(hidden)
        lost = [f for f in lost if all(all(g in lost for g in v.link_faces) for v in f.verts)]
        bmesh.ops.delete(mesh, geom=lost, context="FACES")
        mesh.to_mesh(o.data)
        mesh.free()
        say("cull", name, "drops", len(lost), "of", len(lost) + len(o.data.polygons))


def yielding(o):
    """How freely a vertex may go, 1 being at once: the front of the face and the hands keep more than broad cloth."""
    group = o.vertex_groups.new(name="yield")
    names = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        keep = 0.0
        if o.name == "Head":
            # He looks along -Y in here.
            keep = 0.6 if v.co.y < -0.02 and 1.43 < v.co.z < 1.60 else 0.0
        elif o.name == "Body":
            keep = 0.5 * sum(g.weight for g in v.groups if names[g.group].startswith(("hand", "thumb", "index", "middle", "ring", "little")))
        group.add([v.index], 1 - min(keep, 0.9), "REPLACE")
    return group.name


def thin(parts):
    for name, o in parts.items():
        have, want = triangles(o.data), BUDGET[name]
        if have > want:
            bpy.context.view_layer.objects.active = o
            m = o.modifiers.new("thin", "DECIMATE")
            m.ratio = want / have
            m.use_collapse_triangulate = True
            if name in ("Head", "Body"):
                m.vertex_group = yielding(o)
                m.vertex_group_factor = 0.02
            while o.modifiers.find("thin") > 0:
                bpy.ops.object.modifier_move_up(modifier="thin")
            bpy.ops.object.modifier_apply(modifier="thin")
            if "yield" in o.vertex_groups:
                o.vertex_groups.remove(o.vertex_groups["yield"])
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        say("thin", name, have, "->", triangles(o.data))


def picture_of(o, slot=0):
    nodes = o.data.materials[slot].node_tree
    return next((n.image for n in nodes.nodes if n.type == "TEX_IMAGE" and n.image), None) if nodes else None


def pixels(image):
    """Rows from the bottom up, like UVs."""
    w, h = image.size
    out = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(out)
    return out.reshape(h, w, 4)


def outline(mask):
    """Closed lines round a mask of pixels, as corners of pixels."""
    padded = np.pad(mask, 1)
    ahead = {}
    for y, x in zip(*np.nonzero(padded)):
        for dy, dx, a, b in ((-1, 0, (x, y), (x + 1, y)), (0, 1, (x + 1, y), (x + 1, y + 1)), (1, 0, (x + 1, y + 1), (x, y + 1)), (0, -1, (x, y + 1), (x, y))):
            if not padded[y + dy, x + dx]:
                ahead.setdefault(a, []).append(b)
    loops = []
    while ahead:
        start = next(iter(ahead))
        loop, at = [], start
        while True:
            loop.append((at[0] - 1, at[1] - 1))
            following = ahead[at]
            step = following.pop()
            if not following:
                del ahead[at]
            at = step
            if at == start:
                break
        loops.append(loop)
    return loops


def straighten(line, tolerance):
    """Douglas and Peucker: drops the points of an open line that lie closer than this to what remains."""
    a, b = np.array(line[0], float), np.array(line[-1], float)
    if len(line) < 3:
        return list(line)
    along = b - a
    rel = np.array(line, float) - a
    size = np.hypot(*along)
    off = np.hypot(rel[:, 0], rel[:, 1]) if size < 1e-9 else np.abs(rel[:, 0] * along[1] - rel[:, 1] * along[0]) / size
    k = int(off.argmax())
    if off[k] <= tolerance:
        return [line[0], line[-1]]
    return straighten(line[: k + 1], tolerance)[:-1] + straighten(line[k:], tolerance)


def cut_out(o, picture, tolerance=2.2, grid=34):
    """Remakes a strip with its painted outline as real edges, so that nothing has to be transparent."""
    mesh = o.data
    mesh.calc_loop_triangles()
    h, w = picture.shape[:2]
    size = np.array((w, h), float)
    uv = np.array([d.uv for d in mesh.uv_layers[0].data], float) * size
    lo, hi = np.floor(uv.min(0)).astype(int) - 2, np.ceil(uv.max(0)).astype(int) + 2
    lo, hi = np.maximum(lo, 0), np.minimum(hi, (w, h))
    solid = picture[lo[1]:hi[1], lo[0]:hi[0], 3]
    # Threads thinner than this cannot be cut out.
    for axis in (0, 1):
        kernel = np.ones(7) / 7
        solid = np.apply_along_axis(lambda line: np.convolve(np.pad(line, 3, mode="edge"), kernel, "valid"), axis, solid)
    mask = solid > 0.5
    points, edges = [], []
    for loop in outline(mask):
        if len(loop) < 60:
            continue
        far = len(loop) // 2
        ring = straighten(loop[: far + 1], tolerance)[:-1] + straighten(loop[far:] + loop[:1], tolerance)[:-1]
        start = len(points)
        points += [Vector((x, y)) for x, y in ring]
        edges += [(start + i, start + (i + 1) % len(ring)) for i in range(len(ring))]
    border = np.array([tuple(p) for p in points])
    for y in range(grid // 2, mask.shape[0], grid):
        for x in range(grid // 2, mask.shape[1], grid):
            if mask[y, x] and np.hypot(*(border - (x, y)).T).min() > grid * 0.45:
                points.append(Vector((x, y)))
    flat, _, faces, *_ = delaunay_2d_cdt(points, edges, [], 0, 1e-4)
    kept = []
    for face in faces:
        c = sum((flat[i] for i in face), Vector((0, 0))) / len(face)
        if mask[min(int(c.y), mask.shape[0] - 1), min(int(c.x), mask.shape[1] - 1)]:
            kept.append(tuple(face))

    # Every new point takes place and weights from the triangle of the old strip it lies on in the picture.
    triangles = [tuple(t.loops) for t in mesh.loop_triangles]
    spread = BVHTree.FromPolygons([Vector((u, v, 0)) for u, v in uv], triangles)
    names = [g.name for g in o.vertex_groups]
    owner = [l.vertex_index for l in mesh.loops]
    places, weights, coords = [], [], []
    for p in flat:
        at = Vector((p.x + lo[0], p.y + lo[1], 0))
        hit, _, face, _ = spread.find_nearest(at)
        a, b, c = triangles[face]
        ab, ac, ap = uv[b] - uv[a], uv[c] - uv[a], np.array((hit.x, hit.y)) - uv[a]
        area = ab[0] * ac[1] - ab[1] * ac[0]
        s = (ap[0] * ac[1] - ap[1] * ac[0]) / area
        t = (ab[0] * ap[1] - ab[1] * ap[0]) / area
        shares = ((a, 1 - s - t), (b, s), (c, t))
        places.append(sum((mesh.vertices[owner[k]].co * share for k, share in shares), Vector()))
        mixed = {}
        for k, share in shares:
            for g in mesh.vertices[owner[k]].groups:
                mixed[names[g.group]] = mixed.get(names[g.group], 0) + g.weight * share
        weights.append(mixed)
        coords.append((at.x / w, at.y / h))
    used = sorted({i for face in kept for i in face})
    index = {old: new for new, old in enumerate(used)}
    out = bpy.data.meshes.new(mesh.name)
    out.from_pydata([places[i] for i in used], [], [tuple(index[i] for i in face) for face in kept])
    layer = out.uv_layers.new(name="UVMap")
    for loop in out.loops:
        layer.data[loop.index].uv = coords[used[loop.vertex_index]]
    for m in mesh.materials:
        out.materials.append(m)
    # The old strip says which side is out.
    before = sum((t.normal * t.area for t in mesh.loop_triangles), Vector())
    out.calc_loop_triangles()
    if before.dot(sum((t.normal * t.area for t in out.loop_triangles), Vector())) < 0:
        out.flip_normals()
    o.data = out
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    for new, old in enumerate(used):
        for name, weight in weights[old].items():
            (o.vertex_groups.get(name) or o.vertex_groups.new(name=name)).add([new], weight, "REPLACE")


def shines(o):
    """Faces that glow and need no picture."""
    return {i for i, m in enumerate(o.data.materials) if m.name == "Gear_glow"}


def lay_out(parts):
    """A second map on which all parts share one square."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts.values():
        layers = o.data.uv_layers
        layers[0].name = "old"
        layers.active = layers.new(name="atlas", do_init=True)
        glowing = shines(o)
        for p in o.data.polygons:
            p.select = p.material_index not in glowing
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    for name, o in parts.items():
        mesh = o.data
        mesh.calc_loop_triangles()
        layer = mesh.uv_layers["atlas"].data
        uv = np.empty(len(mesh.loops) * 2, np.float32)
        layer.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2)
        glowing = shines(o)
        tri = np.array([tuple(t.loops) for t in mesh.loop_triangles if t.material_index not in glowing])
        a, b, c = uv[tri[:, 0]], uv[tri[:, 1]], uv[tri[:, 2]]
        flat = np.abs((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]).sum() / 2
        real = sum(t.area for t in mesh.loop_triangles if t.material_index not in glowing)
        uv *= math.sqrt(real / flat) * SHARPNESS.get(name, 1.0) * 0.2
        layer.foreach_set("uv", uv.ravel())
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, rotate_method="ANY", scale=True, margin_method="FRACTION", margin=0.0028, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


def halved(picture):
    h, w = picture.shape[:2]
    return picture.reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3))


def smooth(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def lifted(light, gains):
    """Brighter without ever going past white."""
    gains = np.array(gains)
    return gains * light / (1 + np.maximum(gains - 1, 0) * light)


def graded(colour, part):
    """Colours of a part as the game needs them, see STRAW and CRIMSON."""
    light = np.where(colour <= 0.04045, colour / 12.92, ((colour + 0.055) / 1.055) ** 2.4)
    if part == "Gear_Hat":
        light = lifted(light, STRAW)
    else:
        r, g, b = np.maximum(light, 1e-4).T
        # Skin, leather and bronze are reddish as well, but all of them have less blue than green.
        share = (smooth(r / g, 1.9, 2.8) * smooth(b / g, 0.85, 1.0) * smooth(r, 0.01, 0.03))[:, None]
        light = light * (1 - share) + lifted(light, CRIMSON) * share
    return np.where(light <= 0.0031308, light * 12.92, 1.055 * np.maximum(light, 1e-9) ** (1 / 2.4) - 0.055)


def repaint(parts):
    """Draws every triangle from its old picture into the shared one, at twice the size, then shrinks that."""
    big = ATLAS * 2
    canvas = np.zeros((big, big, 3), np.float32)
    filled = np.zeros((big, big), bool)
    levels = {}
    for name, o in parts.items():
        mesh = o.data
        mesh.calc_loop_triangles()
        glowing = shines(o)
        old, new = (np.empty(len(mesh.loops) * 2, np.float32) for _ in range(2))
        mesh.uv_layers["old"].data.foreach_get("uv", old)
        mesh.uv_layers["atlas"].data.foreach_get("uv", new)
        old, new = old.reshape(-1, 2).astype(np.float64), new.reshape(-1, 2).astype(np.float64) * big
        for t in mesh.loop_triangles:
            if t.material_index in glowing:
                continue
            loops = list(t.loops)
            p, q = new[loops], old[loops]
            image = picture_of(o, t.material_index)
            if image.name not in levels:
                full = pixels(image)
                chain = [full] if image.size[0] <= 2048 else [None, halved(full)]
                while chain[-1].shape[0] > 256:
                    chain.append(halved(chain[-1]))
                levels[image.name] = chain
            chain = levels[image.name]
            d1, d2 = p[1] - p[0], p[2] - p[0]
            area = d1[0] * d2[1] - d1[1] * d2[0]
            if abs(area) < 1e-6:
                continue
            e1, e2 = q[1] - q[0], q[2] - q[0]
            wide = image.size[0]
            level = 0.5 * math.log2(max(1e-9, abs(e1[0] * e2[1] - e1[1] * e2[0]) * wide * wide / abs(area)))
            level = min(len(chain) - 1, max(0 if chain[0] is not None else 1, round(level)))
            source = chain[level]
            x0, y0 = np.maximum(np.floor(p.min(0) - 1.5), 0).astype(int)
            x1, y1 = np.minimum(np.ceil(p.max(0) + 1.5), big).astype(int)
            gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5 - p[0, 0], np.arange(y0, y1) + 0.5 - p[0, 1])
            s = (gx * d2[1] - gy * d2[0]) / area
            r = (d1[0] * gy - d1[1] * gx) / area
            # A little beyond the edges, so that neighbours leave no crack.
            slack = 1.0 * max(np.hypot(*d1), np.hypot(*d2), np.hypot(*(d2 - d1))) / abs(area)
            inside = (s >= -slack) & (r >= -slack) & (s + r <= 1 + slack)
            core = (s >= 0) & (r >= 0) & (s + r <= 1)
            view = filled[y0:y1, x0:x1]
            put = core | (inside & ~view)
            if not put.any():
                continue
            s, r = s[put], r[put]
            size = source.shape[0]
            u = np.clip((q[0, 0] + s * e1[0] + r * e2[0]) * size - 0.5, 0, size - 1.001)
            v = np.clip((q[0, 1] + s * e1[1] + r * e2[1]) * size - 0.5, 0, size - 1.001)
            iu, iv = u.astype(int), v.astype(int)
            fu, fv = (u - iu)[:, None], (v - iv)[:, None]
            colour = (source[iv, iu] * (1 - fu) + source[iv, iu + 1] * fu) * (1 - fv) + (source[iv + 1, iu] * (1 - fu) + source[iv + 1, iu + 1] * fu) * fv
            canvas[y0:y1, x0:x1][put] = graded(colour[:, :3], name)
            view |= put
    say("painted", f"{filled.mean():.0%} of the square")
    weight = filled.astype(np.float32).reshape(ATLAS, 2, ATLAS, 2).sum((1, 3))
    small = (canvas * filled[..., None]).reshape(ATLAS, 2, ATLAS, 2, 3).sum((1, 3)) / np.maximum(weight, 1)[..., None]
    # Colour runs on past every edge, or distant views would mix in the empty ground.
    known = weight > 0
    for _ in range(24):
        total = np.zeros_like(small)
        count = np.zeros(known.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            near = np.roll(known, (dy, dx), (0, 1))
            total += np.roll(small, (dy, dx), (0, 1)) * near[..., None]
            count += near
        grow = ~known & (count > 0)
        small[grow] = total[grow] / count[grow][:, None]
        known |= grow
    small[~known] = small[known].mean(0)
    return small


def hat_frame(o):
    """Middle of the brim and the way the hat points, from its outermost ring of vertices."""
    points = [v.co.copy() for v in o.data.vertices]
    frame = Matrix.Translation(sum(points, Vector()) / len(points))
    for _ in range(12):
        back = frame.inverted()
        own = np.array([tuple(back @ p) for p in points])
        out = np.hypot(own[:, 0], own[:, 1])
        rim = own[out > 0.97 * out.max()]
        middle = (rim.min(0) + rim.max(0)) / 2
        up = np.linalg.svd(rim - rim.mean(0))[2][2]
        up = Vector(up if up[2] > 0 else -up)
        frame = frame @ Matrix.Translation(Vector(middle)) @ Vector((0, 0, 1)).rotation_difference(up).to_matrix().to_4x4()
    return frame


def dress(parts):
    """One material per kind of surface, all with the same picture."""
    kinds = {}
    for name, (rough, metal) in MATERIALS.items():
        m = kinds[name] = bpy.data.materials.new(name)
        m.use_nodes = True
        surface = m.node_tree.nodes["Principled BSDF"]
        surface.inputs["Roughness"].default_value = rough
        surface.inputs["Metallic"].default_value = metal
        m.use_backface_culling = False
    slots = list(MATERIALS)
    hands = ("hand", "thumb", "index", "middle", "ring", "little")
    for name, o in parts.items():
        mesh = o.data
        glowing = shines(o)
        old = mesh.uv_layers["old"].data
        groups = [g.name for g in o.vertex_groups]
        wanted = []
        for p in mesh.polygons:
            kind = {"Head": "M_Skin", "Hair": "M_Hair", "Spring_01_ponytail": "M_Hair", "Spring_02_front_locks": "M_Hair", "Gear_Hat": "M_Straw"}.get(name, "M_Cloth")
            if p.material_index in glowing:
                kind = "M_Glow"
            elif name == "Body":
                held = sum(g.weight for v in p.vertices for g in mesh.vertices[v].groups if groups[g.group].startswith(hands))
                kind = "M_Skin" if held > 1.5 else kind
            elif name in ("Gear_Sword", "Gear_Scabbard"):
                u = sum(old[l].uv.x for l in p.loop_indices) / len(p.loop_indices) * 2048
                v = 2048 - sum(old[l].uv.y for l in p.loop_indices) / len(p.loop_indices) * 2048
                kind = next((k for k, (x0, y0, x1, y1) in GEAR.items() if x0 <= u <= x1 and y0 <= v <= y1), kind)
            wanted.append(slots.index(kind))
        if name in STRIPS:
            flatten(o)
        mesh.materials.clear()
        for kind in kinds.values():
            mesh.materials.append(kind)
        mesh.polygons.foreach_set("material_index", wanted)
        mesh.uv_layers.remove(mesh.uv_layers["old"])


def flatten(o):
    """Lays a strip out as it was painted: metres across it from its middle, and down from where it is held."""
    mesh = o.data
    old = mesh.uv_layers["old"].data
    at = {l.vertex_index: old[l.index].uv.copy() * 2048 for l in mesh.loops}
    length, wide = STRIPS[o.name]
    start, end = min(p.x for p in at.values()), max(p.x for p in at.values())
    low, high = min(p.y for p in at.values()), max(p.y for p in at.values())
    for v in mesh.vertices:
        p = at[v.index]
        v.co = Vector((((p.y - low) / (high - low) - 0.5) * wide, 0, (start - p.x) / (end - start) * length))
    mesh.update()


def rebone(parts):
    """Takes out bones the game does not need; their weight goes to whoever is named for them."""
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    rig.animation_data_clear()
    gone = {}
    for bone in rig.data.bones:
        heir = next((to for start, to in DROPPED.items() if bone.name.startswith(start)), None)
        if heir or bone.name.endswith("_CharakitEnd"):
            gone[bone.name] = heir or bone.parent.name
    for o in parts.values():
        names = [g.name for g in o.vertex_groups]
        moved = {}
        for v in o.data.vertices:
            for g in v.groups:
                if names[g.group] in gone:
                    moved.setdefault(gone[names[g.group]], []).append((v.index, g.weight))
        for heir, weights in moved.items():
            group = o.vertex_groups.get(heir) or o.vertex_groups.new(name=heir)
            for i, weight in weights:
                group.add([i], weight, "ADD")
        for name in names:
            if name in gone:
                o.vertex_groups.remove(o.vertex_groups[name])
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name in gone:
        rig.data.edit_bones.remove(rig.data.edit_bones[name])
    bpy.ops.object.mode_set(mode="OBJECT")
    for bone in rig.pose.bones:
        for c in list(bone.constraints):
            bone.constraints.remove(c)
    rig.data.pose_position = "REST"
    return rig


def join(parts):
    out = {}
    for name, members in JOINED.items():
        bpy.ops.object.select_all(action="DESELECT")
        for member in members:
            parts[member].select_set(True)
        first = parts[members[0]]
        bpy.context.view_layer.objects.active = first
        if len(members) > 1:
            bpy.ops.object.join()
        used = {p.material_index for p in first.data.polygons}
        for i in reversed(range(len(first.data.materials))):
            if i not in used:
                first.active_material_index = i
                bpy.ops.object.material_slot_remove()
        first.name = first.data.name = name
        out[name] = first
    return out


def export(joined, rig, path):
    """The hat stands upright in a space of its own, so that the game can measure its brim."""
    hat = joined["ronin_hat"]
    frame = hat_frame(hat)
    hat.data.transform(frame.inverted())
    hat.modifiers.clear()
    hat.vertex_groups.clear()
    hat.parent = None
    hat.matrix_world = frame
    say("hat at", [round(v, 4) for v in frame.translation], "leans", round(math.degrees(frame.to_3x3().col[2].angle(Vector((0, 0, 1)))), 2))
    for name in ("ronin_scarf_L", "ronin_scarf_R"):
        joined[name].modifiers.clear()
        joined[name].vertex_groups.clear()
        joined[name].parent = None
    bpy.ops.object.select_all(action="DESELECT")
    for o in (*joined.values(), rig):
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=False, export_yup=True,
        export_skins=True, export_def_bones=False, export_animations=False, export_morph=False,
        export_normals=True, export_tangents=False, export_materials="EXPORT", export_image_format="NONE",
        export_extras=False, export_cameras=False, export_lights=False, export_influence_nb=4,
    )


def save_picture(rgb, path):
    image = bpy.data.images.new("ronin", ATLAS, ATLAS, alpha=False)
    image.pixels.foreach_set(np.dstack([rgb, np.ones((ATLAS, ATLAS), np.float32)]).astype(np.float32).ravel())
    image.filepath_raw = path
    image.file_format = "WEBP"
    image.save(quality=90)
    # Only the picture itself: without a colour profile there is nothing a browser could convert.
    with open(path, "rb") as file:
        data = file.read()
    at = 12
    while data[at:at + 4] != b"VP8 ":
        size = int.from_bytes(data[at + 4:at + 8], "little")
        at += 8 + size + size % 2
    body = b"WEBP" + data[at:]
    with open(path, "wb") as file:
        file.write(b"RIFF" + len(body).to_bytes(4, "little") + body)


def main():
    folder, *options = sys.argv[sys.argv.index("--") + 1:]
    folder = os.path.abspath(folder)
    light = {name: corner_normals(bpy.data.objects[name]) for name in BUDGET}
    say("light")
    parts = prepare()
    say("parts", sum(triangles(o.data) for o in parts.values()))
    cull(parts)
    gear = pixels(picture_of(parts["Gear_SashEnd"]))
    for name in TORN:
        cut_out(parts[name], gear)
        say("cut out", name, triangles(parts[name].data))
    thin(parts)
    say("in all", sum(triangles(o.data) for o in parts.values()))
    lay_out(parts)
    say("laid out")
    save_picture(repaint(parts), os.path.join(folder, "figure.webp"))
    dress(parts)
    rig = rebone(parts)
    for name, o in parts.items():
        if name not in STRIPS:
            relight(o, light[name])
    say("lit")
    export(join(parts), rig, os.path.join(folder, "figure.glb"))
    if "--keep" in options:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder, "figure.blend"))
    say("done")


main()
