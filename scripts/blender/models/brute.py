"""Stone Brute: a golem of stacked pond boulders, roped like a sacred rock.

Its chest has split around the fire inside. The pieces are cut from a single
boulder, so the light really shines through the gaps between them, and they can
drift apart: a little when it gathers strength, entirely when it dies.
"""

import math
import os
import random

import numpy as np
from mathutils import Matrix, Quaternion, Vector, noise
from mathutils.geometry import convex_hull_2d

from lib import rig, scene
from lib.geo import TAU, Geo, mix, scale_color, speckle, srgb, trs
from lib.paint import teeth, thunder
from lib.skin import Skin, cells, noise3, ridges, smoothstep
from models.husk import SwayClip, degrees, rotation, smooth

SLATE = srgb("#435055")
SLATE_DARK = srgb("#182025")
UMBER = srgb("#4c443c")
SOAKED = srgb("#0a1012")
STAIN = srgb("#3d4a2a")
CHARRED = srgb("#4a150e")
MOSS = srgb("#5f7f2c")
MOSS_DARK = srgb("#22331a")
FERN = srgb("#6d9a3c")
FERN_DARK = srgb("#1f3d22")
STRAW = srgb("#c39a55")
STRAW_DARK = srgb("#4a321a")
PAPER = srgb("#efe3c4")
PAPER_OLD = srgb("#a58f66")
INK = srgb("#7d1712")
WHITE = (1.0, 1.0, 1.0)

CHEST = Vector((0.0, 0.0, 1.60))
CHEST_HALF = (0.66, 0.48, 0.44)
SHOULDER = Vector((0.80, 0.03, 1.94))
ELBOW = Vector((0.97, 0.01, 1.32))
WRIST = Vector((1.00, -0.16, 0.68))
FIST = Vector((0.99, -0.26, 0.41))
HIP = Vector((0.31, 0.05, 0.80))
ANKLE = Vector((0.37, 0.03, 0.27))
HEAD = Vector((0.0, -0.42, 2.02))

# What the painter tells apart.
STONE, GREEN, LEAF, ROPE, SCROLL = range(5)

# Walk: how far a foot reaches ahead and behind, and the share of the cycle it stands.
STEP = 0.48
STANCE = 0.60

# Middle of each piece the chest has split into, measured from CHEST.
SHARDS = tuple(Vector(s) for s in ((0.31, -0.24, 0.12), (-0.30, -0.25, 0.18), (0.02, -0.28, -0.26), (0.24, 0.24, 0.10), (-0.24, 0.22, 0.02)))


# --- Stone --------------------------------------------------------------------
# A stone is the list of planes that bound it, as (normal, distance) pairs. That
# keeps every stone convex and makes cutting one as easy as adding a plane.

def mirror(p, side):
    """A point of the left half, or its mirror image for side -1."""
    return Vector((p[0] * side, p[1], p[2]))


def boulder(center, half, seed, facets=15, chips=4, power=2.8, turn=(0, 0, 0)):
    """An uneven rounded block with some of its corners struck off."""
    rng = random.Random(seed)
    center, spin = Vector(center), trs(rot=turn).to_3x3()
    q = power / (power - 1)

    def reach(n):
        return sum(abs(a * h) ** q for a, h in zip(n, half)) ** (1 / q)

    def anywhere():
        return Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()

    planes = []
    for i in range(facets):
        z = 1 - 2 * (i + 0.5) / facets
        a = math.pi * (3 - math.sqrt(5)) * i + seed
        n = (Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)) + anywhere() * 0.28).normalized()
        planes.append((n, reach(n) * rng.uniform(0.90, 1.0)))
    for _ in range(chips):
        n = anywhere()
        planes.append((n, reach(n) * rng.uniform(0.80, 0.90)))
    return [(spin @ n, d + (spin @ n).dot(center)) for n, d in planes]


def block(center, half, seed, turn=(0, 0, 0)):
    """A squared-off stone, for fingers."""
    rng = random.Random(seed)
    center, spin = Vector(center), trs(rot=turn).to_3x3()

    def side(n, share):
        n = spin @ (Vector(n) + Vector([rng.uniform(-0.12, 0.12) for _ in range(3)])).normalized()
        local = spin.transposed() @ n
        return n, sum(abs(a * h) for a, h in zip(local, half)) * share + n.dot(center)

    faces = [side(n, 0.94) for n in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
    corners = [(x / half[0], y / half[1], z / half[2]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    return faces + [side(n, rng.uniform(0.74, 0.84)) for n in rng.sample(corners, 4)]


def clip(loop, n, d, label):
    """Cuts a loop of (corner, label of the edge that starts there) with a plane; the new edge gets `label`."""
    out = []
    for (p, edge), (q, _) in zip(loop, loop[1:] + loop[:1]):
        a, b = n.dot(p) - d, n.dot(q) - d
        if a <= 0:
            out.append((p, edge))
        if (a <= 0) != (b <= 0):
            out.append((p.lerp(q, a / (a - b)), label if a <= 0 else edge))
    return out


def carve(planes):
    """The facets of a stone: {plane: [(corner, plane across the edge that starts there), ...]}."""
    out = {}
    for i, (n, d) in enumerate(planes):
        side = n.orthogonal().normalized()
        up = n.cross(side)
        loop = [(n * d + (side * x + up * y) * 9, None) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        for j, (m, e) in enumerate(planes):
            if j != i and loop:
                loop = clip(loop, m, e, j)
        if loop:
            out[i] = loop
    return out


def shrink(loop, n, width):
    """A facet with its edges moved inwards. Edges too short to survive that disappear.

    Returns the new corners and, for every corner of `loop`, which of them it became.
    """
    inner = [(p, k) for k, (p, _) in enumerate(loop)]
    for k, (p, _) in enumerate(loop):
        out = (loop[(k + 1) % len(loop)][0] - p).normalized().cross(n)
        inner = clip(inner, out, out.dot(p) - width, k)
    if not inner:
        return [sum((p for p, _ in loop), Vector()) / len(loop)], [0] * len(loop)
    starts = {edge: c for c, (_, edge) in enumerate(inner)}
    became = [next(starts[e % len(loop)] for e in range(k, k + len(loop)) if e % len(loop) in starts) for k in range(len(loop))]
    return [p for p, _ in inner], became


def drift(p):
    """A smooth random vector. Blender's own noise_vector() is seeded by the clock, so no two builds would match."""
    return Vector([noise.noise(p + Vector((0, 0, 31.7 * axis))) for axis in range(3)])


def chisel(planes, width, fine=False):
    """A stone with worn edges, as (shape, normals, facet of each vertex, how far it is from an edge, 0..1).

    One narrow face per edge is enough: every corner keeps the normal of its
    facet, so light rolls over the edge as if it were round. `fine` adds a ring
    of vertices to each facet for richer colour.
    """
    solid = carve(planes)
    verts, owner, depth, faces, corner = [], [], [], [], {}

    def put(p, i, inwards):
        verts.append(p)
        owner.append(i)
        depth.append(inwards)
        return len(verts) - 1

    for i, loop in solid.items():
        inner, became = shrink(loop, planes[i][0], width)
        rows = [[put(p, i, 0.0) for p in inner]]
        for k, c in enumerate(became):
            corner[i, frozenset((loop[k - 1][1], loop[k][1]))] = rows[0][c]
        if len(inner) < 3:
            continue
        middle = sum(inner, Vector()) / len(inner)
        if fine:
            rows.append([put(p.lerp(middle, 0.45), i, 0.6) for p in inner])
            faces += [(a, b, d, c) for a, b, c, d in zip(rows[0], rows[0][1:] + rows[0][:1], rows[1], rows[1][1:] + rows[1][:1])]
        hub = put(middle, i, 1.0)
        faces += [(a, b, hub) for a, b in zip(rows[-1], rows[-1][1:] + rows[-1][:1])]
    for i, loop in solid.items():
        for k, (_, j) in enumerate(loop):
            before, after = loop[k - 1][1], loop[(k + 1) % len(loop)][1]
            if i < j:
                strip = (corner[i, frozenset((before, j))], corner[j, frozenset((i, before))], corner[j, frozenset((i, after))], corner[i, frozenset((j, after))])
                strip = tuple(v for v, w in zip(strip, strip[1:] + strip[:1]) if v != w)
                if len(strip) > 2:
                    faces.append(strip)
            if i < min(j, before):
                faces.append((corner[i, frozenset((before, j))], corner[before, frozenset((i, j))], corner[j, frozenset((i, before))]))
    # Hewn, not polished: the facets undulate a little.
    normals = [(planes[i][0] + drift(p * 4.2) * (0.22 * d)).normalized() for p, i, d in zip(verts, owner, depth)]
    return (verts, faces), normals, owner, depth


def split(planes, seeds, opening, narrow, wide):
    """Cuts a stone into one piece per seed. The gaps are `wide` towards `opening` and `narrow` on the far side."""
    opening = Vector(opening).normalized()
    along = [p.dot(opening) for loop in carve(planes).values() for p, _ in loop]
    k = (wide - narrow) / 2 / (max(along) - min(along))
    slack = narrow / 2 - k * min(along)
    pieces = []
    for a in seeds:
        cuts = []
        for b in seeds:
            if b is not a:
                n = (b - a).normalized()
                tilted = n + opening * k
                cuts.append((tilted.normalized(), (n.dot(a + b) / 2 - slack) / tilted.length))
        pieces.append((list(planes) + cuts, range(len(planes), len(planes) + len(cuts))))
    return pieces


def far_side(planes, start, way):
    """How far along a ray a stone ends, or 0 if the ray misses it."""
    enter, leave = 0.0, 1e9
    for n, d in planes:
        slope, room = n.dot(way), d - n.dot(start)
        if slope > 1e-9:
            leave = min(leave, room / slope)
        elif slope < -1e-9:
            enter = max(enter, room / slope)
        elif room < 0:
            return 0.0
    return leave if leave > enter else 0.0


def add_stone(geo, planes, bone, seed, width=0.034, shade=1.0, cuts=(), fine=False):
    """Paints and adds a stone. `cuts` are the planes that face the fire. Returns the planes."""
    shape, normals, owner, depth = chisel(planes, width, fine)
    rng = random.Random(seed)
    tones = [shade * rng.uniform(0.78, 1.18) for _ in planes]
    offset = Vector((seed * 1.3, 0, 0))
    lit = mix(SLATE, UMBER, rng.uniform(0.0, 0.55))
    start = len(geo.verts)
    geo.part = STONE
    geo.add(shape, mat="M_Stone", weight=bone, normals=normals)
    for k, (p, i, d) in enumerate(zip(shape[0], owner, depth), start):
        n = planes[i][0]
        color = mix(SLATE_DARK, lit, 0.5 + 0.5 * n.z)
        color = mix(color, STAIN, 0.7 * smooth(0.1, 0.9, n.z) * smooth(-0.15, 0.35, noise.noise(p * 2.4 + offset)))
        color = mix(color, SOAKED, 0.85 * smooth(0.72, 0.02, p.z))
        if i in cuts:
            color = mix(color, CHARRED, 0.60)
        geo.colors[k] = scale_color(color, tones[i] * (1.38 - 0.55 * d) * (1 + 0.45 * noise.noise(p * 7 + offset)))
        # For the painter: how far it is from a worn edge, and whether the fire is behind it.
        geo.data[k] = (max(d, 1e-3), 1.0 if i in cuts else 0.0)
    return planes


# --- What grows and hangs on it ----------------------------------------------------

def basis(axis):
    axis = Vector(axis).normalized()
    side = Vector((0, 0, 1)).cross(axis)
    side = side.normalized() if side.length > 0.1 else Vector((1, 0, 0))
    return axis, side, axis.cross(side)


def add_moss(geo, planes, center, axis, spread, seed, bone, thickness=0.050):
    """A soft cushion that hugs a stone around `axis` and ends in a ragged, creeping edge."""
    center = Vector(center)
    axis, side, up = basis(axis)
    offset = Vector((seed * 3.1, seed * 1.7, 0))
    rows, columns = 4, 15
    verts = []

    def settle(tilt, turn, lift):
        way = axis * math.cos(tilt) + (side * math.cos(turn) + up * math.sin(turn)) * math.sin(tilt)
        lumps = 1 + 0.6 * noise.noise(way * 5.0 + offset)
        verts.append(center + way * (far_side(planes, center, way) + lift * lumps))

    settle(0, 0, thickness)
    for r in range(1, rows + 1):
        for c in range(columns):
            turn = TAU * (c + 0.5 * (r % 2)) / columns
            ragged = 1 + 0.55 * noise.noise(Vector((math.cos(turn) * 1.7, math.sin(turn) * 1.7, seed * 2.3)))
            t = r / rows
            settle(math.radians(spread) * ragged * t, turn, thickness * (1 - t ** 4) - 0.012 * (r == rows))
    faces = [(0, 1 + c, 1 + (c + 1) % columns) for c in range(columns)]
    for r in range(rows - 1):
        a, b = 1 + r * columns, 1 + (r + 1) * columns
        shift = (r + 1) % 2
        for c in range(columns):
            d = (c + 1) % columns
            if shift:
                faces += [(a + c, b + c, a + d), (a + d, b + c, b + d)]
            else:
                faces += [(a + c, b + c, b + d), (a + c, b + d, a + d)]
    tone = speckle(MOSS, 0.9, 13, seed)
    geo.part = GREEN
    geo.add((verts, faces), lambda p: mix(MOSS_DARK, tone(p), 0.35 + 0.65 * smooth(-0.3, 0.4, noise.noise(p * 9 + offset))), "M_Stone", bone, closed=False)


def add_fern(geo, root, axis, size, seed, bone, fronds=7):
    """A rosette of arching fronds, each a rib with a row of teeth on either side."""
    rng = random.Random(seed)
    axis, side, up = basis(axis)
    geo.part = LEAF
    pairs = 7
    for f in range(fronds):
        turn = TAU * (f + rng.uniform(-0.25, 0.25)) / fronds
        out = side * math.cos(turn) + up * math.sin(turn)
        across = axis.cross(out)
        length = size * rng.uniform(0.75, 1.1)
        rise = rng.uniform(0.85, 1.35)
        rib = []
        for k in range(pairs + 1):
            t = k / pairs
            rib.append(Vector(root) + (out * (0.90 * t) + axis * (rise * t - 1.05 * t * t)) * length)
        tone = rng.uniform(0.75, 1.25)

        def color(p, tone=tone):
            return scale_color(mix(FERN_DARK, FERN, smooth(0.0, 0.75 * size, (p - Vector(root)).length)), tone)

        arch = [across.cross((rib[min(pairs, k + 1)] - rib[max(0, k - 1)]).normalized()) for k in range(pairs + 1)]
        arch = [n if n.dot(axis) > 0 else -n for n in arch]
        for face in (1, -1):
            verts, faces, normals = list(rib), [], [n * face for n in arch]
            for s in (1, -1):
                for k in range(pairs):
                    t = (k + 0.6) / pairs
                    reach = length * 0.34 * math.sin(math.pi * min(1.0, 0.16 + 0.84 * t)) ** 0.7
                    tip = rib[k].lerp(rib[k + 1], 0.5) + across * (s * reach) + (rib[k + 1] - rib[k]) * 0.9 - axis * (0.22 * reach)
                    n = (arch[k] + across * (0.45 * s)).normalized() * face
                    tri = (k, k + 1, len(verts))
                    faces.append(tri if (rib[k + 1] - rib[k]).cross(tip - rib[k]).dot(n) > 0 else tri[::-1])
                    verts.append(tip)
                    normals.append(n)
            geo.add((verts, faces), color, "M_Stone", bone, closed=False, normals=normals)


def loop_around(stones, center, across, along, count, out):
    """A taut loop round some stones, in the plane of two directions, as (point, outward direction) pairs."""
    flat = []
    for i in range(120):
        a = TAU * i / 120
        way = across * math.cos(a) + along * math.sin(a)
        flat.append(Vector((math.cos(a), math.sin(a))) * max(far_side(s, center, way) for s in stones))
    hull = [flat[i] for i in convex_hull_2d(flat)]
    for _ in range(3):
        hull = [q for a, b in zip(hull, hull[1:] + hull[:1]) for q in (a.lerp(b, 0.25), a.lerp(b, 0.75))]
    lengths = [(b - a).length for a, b in zip(hull, hull[1:] + hull[:1])]
    total, points = sum(lengths), []
    # Starts at the front, which is the -along side.
    first = min(range(len(hull)), key=lambda i: abs(hull[i].x) + (9 if hull[i].y > 0 else 0))
    hull, lengths = hull[first:] + hull[:first], lengths[first:] + lengths[:first]
    walked, i = 0.0, 0
    for k in range(count):
        want = total * k / count
        while walked + lengths[i] < want:
            walked += lengths[i]
            i += 1
        p = hull[i].lerp(hull[(i + 1) % len(hull)], (want - walked) / lengths[i])
        points.append(p)
    result = []
    for k, p in enumerate(points):
        t = (points[(k + 1) % count] - points[k - 1]).normalized()
        n = Vector((t.y, -t.x))
        n = n if n.dot(p) > 0 else -n
        result.append((center + across * (p.x + n.x * out) + along * (p.y + n.y * out), across * n.x + along * n.y))
    return result


def add_cord(geo, points, outs, radius, twist, weight, taper=None):
    """Three-stranded straw rope. The strands are ridges that wind round as the rope goes on."""
    verts, faces, colors = [], [], []
    tone = speckle(STRAW, 0.7, 30)
    last = len(points) - 1
    for i, (p, out) in enumerate(zip(points, outs)):
        t = (points[min(last, i + 1)] - points[max(0, i - 1)]).normalized()
        out = (out - t * out.dot(t)).normalized()
        up = t.cross(out)
        size = radius * (taper[i] if taper else 1.0)
        for k in range(6):
            a = math.radians(60 * k + twist * i)
            v = p + (out * math.cos(a) + up * math.sin(a)) * size * (1.0 if k % 2 == 0 else 0.70)
            verts.append(v)
            colors.append(tone(v) if k % 2 == 0 else STRAW_DARK)
        if i < last:
            a, b = i * 6, i * 6 + 6
            faces += [(a + k, a + (k + 1) % 6, b + (k + 1) % 6, b + k) for k in range(6)]
    faces += [tuple(range(5, -1, -1)), tuple(last * 6 + k for k in range(6))]
    start = len(geo.verts)
    geo.part = ROPE
    geo.add((verts, faces), mat="M_Straw", weight=weight)
    geo.colors[start:] = colors


def add_talisman(geo, top, out, along, length, bone, seed):
    """A paper charm folded over the rope. What is written on it is painted later."""
    rng = random.Random(seed)
    down = Vector((0, 0, -1))
    half = 0.056
    centers = [top + down * 0.02 - out * 0.05 + Vector((0, 0, 0.085)), top + out * 0.045 + Vector((0, 0, 0.070)), top + out * 0.078]
    bend = rng.uniform(-0.02, 0.03)
    for k in range(1, 5):
        t = k / 4
        centers.append(top + out * (0.074 + bend * math.sin(math.pi * t)) + down * (length * t) + along * (0.02 * math.sin(2.4 * t + seed)))
    rows, normals = [], []
    for k, c in enumerate(centers):
        t = (centers[min(len(centers) - 1, k + 1)] - centers[max(0, k - 1)]).normalized()
        n = along.cross(t).normalized()
        n = n if n.dot(out + Vector((0, 0, 0.3))) > 0 else -n
        torn = [(-0.035 * rng.random(), -0.05 * rng.random())[s] if k == len(centers) - 1 else 0.0 for s in (0, 1)]
        rows.append([c - along * half + Vector((0, 0, torn[0])), c + n * 0.012, c + along * half + Vector((0, 0, torn[1]))])
        normals.append(n)
    tone = speckle(PAPER, 0.25, 9, seed)

    def color(p):
        return mix(PAPER_OLD, tone(p), smooth(top.z - length * 1.05, top.z - length * 0.6, p.z))

    geo.part = SCROLL
    faces = [(3 * k + s, 3 * k + s + 1, 3 * k + s + 4, 3 * k + s + 3) for k in range(len(rows) - 1) for s in (0, 1)]
    flip = (rows[3][1] - rows[3][0]).cross(rows[4][0] - rows[3][0]).dot(out) < 0
    for front in (True, False):
        shape = [p for row in rows for p in row], [f if front != flip else f[::-1] for f in faces]
        start = len(geo.verts)
        geo.add(shape, color, "M_Straw", bone, closed=False, normals=[n if front else -n for n in normals for _ in range(3)])
        geo.data[start:] = [(s, k / (len(rows) - 1)) for k in range(len(rows)) for s in (-1.0, 0.0, 1.0)]


# --- Body -------------------------------------------------------------------------

def add_fire(geo, planes, depth, bone):
    """What burns inside a cracked stone: the same stone, `depth` smaller.

    The game lets a glow fade where it turns away from the eye, so it is shaded as if
    it leant towards the sky, where the camera is.
    """
    solid = carve([(n, d - depth) for n, d in planes])
    verts, faces, normals = [], [], []
    for i, loop in solid.items():
        faces.append(tuple(range(len(verts), len(verts) + len(loop))))
        verts += [p for p, _ in loop]
        normals += [(planes[i][0] + Vector((0, 0, 0.8))).normalized()] * len(loop)
    geo.add((verts, faces), WHITE, "M_Glow", bone, closed=False, normals=normals)


def add_torso(geo, plants):
    """Returns where the paper charms are hung, as (hinge, lower end) pairs."""
    add_stone(geo, boulder((0, 0.06, 0.86), (0.37, 0.29, 0.20), 11, 12, 3), "hips", 11)
    add_stone(geo, boulder((0.01, 0.03, 1.14), (0.44, 0.34, 0.20), 12, 12, 3), "spine", 12)

    chest = boulder(CHEST, CHEST_HALF, 5, 16, 4, 2.6, (6, 0, 0))
    for i, (piece, cuts) in enumerate(split(chest, [CHEST + s for s in SHARDS], (0, -0.8, 0.6), 0.012, 0.085)):
        add_stone(geo, piece, f"shard_{i}", 40 + i, 0.030, cuts=cuts, fine=i < 3)
    add_fire(geo, chest, 0.055, "fire")

    left = add_stone(geo, boulder((0.25, 0.36, 2.02), (0.36, 0.30, 0.27), 31, 14, 3), "shard_3", 31)
    right = add_stone(geo, boulder((-0.27, 0.34, 1.96), (0.32, 0.30, 0.25), 32, 14, 3), "shard_4", 32)
    low = add_stone(geo, boulder((0.03, 0.46, 1.62), (0.32, 0.20, 0.22), 33, 12, 3), "shard_4", 33)
    add_moss(geo, left, (0.25, 0.36, 2.02), (0.05, 0.25, 1), 62, 1, "shard_3")
    add_moss(geo, right, (-0.27, 0.34, 1.96), (-0.1, 0.1, 1), 50, 2, "shard_4")
    add_fern(plants, (0.20, 0.42, 2.30), (0.1, 0.45, 1), 0.52, 3, "shard_3")
    add_fern(plants, (-0.36, 0.40, 2.19), (-0.35, 0.35, 1), 0.40, 4, "shard_4", 6)
    return add_rope(geo, [chest, left, right, low])


def add_rope(geo, stones):
    across, along = Vector((1, 0, 0.10)).normalized(), Vector((0, 1, 0.20)).normalized()
    count = 72
    path = loop_around(stones, Vector((0, 0, 1.44)), across, along, count, 0.050)
    path.append(path[0])
    # Whole ridges must meet where the loop closes.
    add_cord(geo, [p for p, _ in path], [o for _, o in path], 0.076, 120 * round(count * 42 / 120) / count, "chest")
    add_knot(geo, *path[0])
    hinges = []
    for i, (k, length) in enumerate(((7, 0.42), (15, 0.36), (64, 0.40), (32, 0.44), (41, 0.38))):
        p, out = path[k]
        t = (path[k + 1][0] - path[k - 1][0]).normalized()
        flat = Vector((out.x, out.y, 0)).normalized()
        add_talisman(geo, p, flat, t, length, f"paper_{i}", i)
        hinges.append((p + flat * 0.075, p + flat * 0.075 - Vector((0, 0, length))))
    return hinges


def add_knot(geo, at, out):
    """Where the rope is tied: a lump, and two frayed ends."""
    at = at + out * 0.035
    ring = [at + Vector((0.050 * math.cos(a), -0.030, 0.105 * math.sin(a))) for a in (TAU * i / 8 for i in range(9))]
    add_cord(geo, ring, [p - at for p in ring[:-1]] + [ring[0] - at], 0.052, 45, "chest")
    for side, drop in ((1, 0.30), (-1, 0.22)):
        start = at + Vector((side * 0.05, -0.02, -0.03))
        points = [start + Vector((side * 0.16 * t, -0.05 * math.sin(2.6 * t), -drop * t ** 1.3)) for t in (0, 0.3, 0.6, 0.85, 1.0)]
        add_cord(geo, points, [Vector((0, -1, 0))] * 5, 0.044, 50, "chest", (1, 1, 1, 1.05, 1.5))


def add_head(geo):
    skull = boulder(HEAD, (0.215, 0.21, 0.19), 24, 13, 2, 3.0, (-24, 0, 0))
    seeds = [HEAD + Vector(s) for s in ((0, 0.0, 0.10), (0, -0.09, -0.10))]
    for i, (piece, cuts) in enumerate(split(skull, seeds, (0, -0.85, 0.5), 0.0, 0.080)):
        add_stone(geo, piece, "head", 50 + i, 0.020, cuts=cuts)
    add_fire(geo, skull, 0.035, "head")


def left_limbs(seed, mossy):
    """One arm and one leg. The right side is a mirrored set grown from another seed, so the two never match."""
    geo = Geo()
    shoulder = add_stone(geo, boulder(SHOULDER, (0.38, 0.37, 0.34), seed + 1, 16, 4), "shoulder_L", seed + 1, fine=True)
    if mossy:
        add_moss(geo, shoulder, SHOULDER, (0.25, 0.05, 1), 60, 5, "shoulder_L")
    else:
        add_moss(geo, shoulder, SHOULDER, (0.35, 0.55, 0.8), 34, 6, "shoulder_L")
    add_stone(geo, boulder((0.93, 0.02, 1.47), (0.21, 0.22, 0.24), seed + 2, 12, 3), "upper_arm_L", seed + 2)
    add_stone(geo, boulder((1.00, -0.12, 0.98), (0.30, 0.32, 0.37), seed + 3, 16, 4, turn=(14, 0, 0)), "lower_arm_L", seed + 3, fine=True)
    add_stone(geo, boulder(FIST, (0.31, 0.26, 0.24), seed + 4, 13, 3), "hand_L", seed + 4)
    for i, x in enumerate((-0.225, -0.075, 0.075, 0.225)):
        arch = abs(i - 1.5)
        finger = block(FIST + Vector((x, -0.25 + 0.05 * arch, -0.03 - 0.02 * arch)), (0.074, 0.12, 0.155), seed + 5 + i, (0, 0, -6 * (i - 1.5)))
        add_stone(geo, finger, "hand_L", seed + 5 + i, 0.020, 1.12)
    add_stone(geo, block(FIST + Vector((-0.30, -0.12, 0.02)), (0.09, 0.16, 0.10), seed + 9, (0, 0, 20)), "hand_L", seed + 9, 0.020, 1.12)
    add_stone(geo, boulder((0.35, 0.03, 0.52), (0.22, 0.235, 0.25), seed + 10, 12, 3), "thigh_L", seed + 10)
    sole = (Vector((0, 0, -1)), 0.012)
    add_stone(geo, [*boulder((0.38, -0.06, 0.16), (0.26, 0.34, 0.165), seed + 11, 13, 3, 3.4), sole], "foot_L", seed + 11)
    return geo


# --- Rig ----------------------------------------------------------------------------

def bones(charms):
    out = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("hips", "root", (0, 0.06, 0.80), (0, 0.05, 1.02)),
        ("spine", "hips", (0, 0.05, 1.02), (0, 0.03, 1.28)),
        ("chest", "spine", (0, 0.03, 1.28), (0, 0.0, 1.90)),
        ("head", "chest", (0, -0.30, 1.96), (0, -0.40, 2.18)),
        ("fire", "chest", CHEST, CHEST + Vector((0, 0, 0.2))),
        ("socket_core", "chest", CHEST, CHEST + Vector((0, 0, 0.1))),
    ]
    out += [(f"shard_{i}", "chest", CHEST + s, CHEST + s + Vector((0, 0, 0.2))) for i, s in enumerate(SHARDS)]
    out += [(f"paper_{i}", "chest", *hinge) for i, hinge in enumerate(charms)]
    for side, name in ((1, "L"), (-1, "R")):
        shoulder, elbow, wrist, fist, hip, ankle, toe = (mirror(p, side) for p in (SHOULDER, ELBOW, WRIST, FIST, HIP, ANKLE, (0.38, -0.30, 0.12)))
        out += [
            (f"shoulder_{name}", "chest", shoulder, shoulder + Vector((0, 0, 0.2))),
            (f"upper_arm_{name}", "chest", shoulder, elbow),
            (f"lower_arm_{name}", f"upper_arm_{name}", elbow, wrist),
            (f"hand_{name}", f"lower_arm_{name}", wrist, fist),
            (f"thigh_{name}", "hips", hip, ankle),
            (f"foot_{name}", "root", ankle, toe),
        ]
    return out


# --- Motion ---------------------------------------------------------------------------

LOOSE = {f"paper_{i}": (1.5, 0.30, 0.95, 55) for i in range(5)}
UPPER, LOWER = (ELBOW - SHOULDER).length, (FIST - ELBOW).length


def carried(arm, pose):
    """Where a pose takes every bone, as matrices that move points of the rest pose."""
    out = {}
    for bone in arm.data.bones:
        value = pose.get(bone.name, (0, 0, 0))
        shift = Vector(value.get("loc", (0, 0, 0))) if isinstance(value, dict) else Vector()
        own = Matrix.Translation(bone.head_local + shift) @ rotation(value).to_4x4() @ Matrix.Translation(-bone.head_local)
        out[bone.name] = out[bone.parent.name] @ own if bone.parent else own
    return out


def swing(rest, want, over):
    """Turns a hanging limb to point at `want`; `over` takes it there by way of the front, as an arm goes overhead."""
    if not over:
        return rest.rotation_difference(want)
    ahead = Vector((0, -1, 0))
    return ahead.rotation_difference(want) @ rest.rotation_difference(ahead)


def add_arm(arm, pose, side, fist, over):
    """Bends an arm so that its fist is at a point in the character's space, whatever the body does."""
    name = "L" if side > 0 else "R"
    chest = carried(arm, pose)["chest"]
    shoulder, elbow, rest_fist = (mirror(p, side) for p in (SHOULDER, ELBOW, FIST))
    start = chest @ shoulder
    way = mirror(fist, side) - start
    length, axis = min(way.length, 0.998 * (UPPER + LOWER)), way.normalized()
    hang = (rest_fist - shoulder).normalized()
    outwards = (elbow - shoulder) - hang * (elbow - shoulder).dot(hang)
    outwards = Vector((side, -0.3, 0)) if over else outwards
    bend = (outwards - axis * outwards.dot(axis)).normalized()
    along = (UPPER ** 2 - LOWER ** 2 + length ** 2) / (2 * length)
    joint = start + axis * along + bend * math.sqrt(max(0.0, UPPER ** 2 - along ** 2))
    upper = swing(elbow - shoulder, joint - start, over)
    lower = swing(rest_fist - elbow, start + axis * length - joint, over)
    local = chest.to_quaternion().inverted() @ upper
    pose[f"upper_arm_{name}"] = degrees(local)
    pose[f"lower_arm_{name}"] = degrees(upper.inverted() @ lower)
    pose[f"shoulder_{name}"] = degrees(Quaternion().slerp(local, 0.35))


def add_leg(arm, pose, side, x, y, z, pitch):
    """Puts a foot down `x, y, z` from where it rests and keeps the thigh between it and the hips."""
    name = "L" if side > 0 else "R"
    hips = carried(arm, pose)["hips"]
    hip, ankle = mirror(HIP, side), mirror(ANKLE, side)
    want = hips.to_3x3().inverted() @ (ankle + Vector((x, y, z)) - hips @ hip)
    pose[f"foot_{name}"] = {"loc": (x, y, z), "rot": (pitch, 0, 0)}
    pose[f"thigh_{name}"] = {"rot": degrees((ankle - hip).rotation_difference(want)), "loc": want.normalized() * ((want.length - (ankle - hip).length) / 2)}


def animate(arm, stones):
    def clip(name, seconds, **options):
        return SwayClip(arm, name, seconds, LOOSE, **options)

    def pose(hips=(0, 0, 0), lift=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), left=FIST, right=FIST,
             feet=((0, 0, 0, 0), (0, 0, 0, 0)), burst=0.0, over=False):
        """A whole-body pose.

        lift         offset of the hips in metres
        left, right  where the fists are; +X is outwards on both sides
        feet         (x, y, z, pitch) of the left and right foot from where they rest
        burst        how far the pieces of the chest drift apart
        over         the arms are raised above the head
        """
        out = {"hips": {"rot": hips, "loc": lift}, "spine": spine, "chest": chest, "head": head}
        for side, fist, foot in ((1, left, feet[0]), (-1, right, feet[1])):
            add_arm(arm, out, side, fist, over)
            add_leg(arm, out, side, *foot)
        for i, s in enumerate(SHARDS):
            out[f"shard_{i}"] = {"loc": s.normalized() * burst}
        return out

    def fist(x=0.0, y=0.0, z=0.0):
        return FIST + Vector((x, y, z))

    REST = pose()

    idle = clip("idle", 2.4, loop=True, current=1.2)
    idle.key(0.0, **REST)
    idle.key(0.6, **pose(lift=(0.025, 0, 0.012), hips=(0, 1.5, 0), chest=(-2, 1.5, 3), head=(2, 0, 7),
                         left=fist(0.02, 0.01, 0.02), right=fist(0, -0.02, 0.03), burst=0.006))
    idle.key(1.2, **pose(lift=(0, 0, 0.045), spine=(-2, 0, 0), chest=(-5, 0, 0), head=(-3, 0, 0),
                         left=fist(0.05, 0.03, 0.07), right=fist(0.05, 0.03, 0.07), burst=0.018))
    idle.key(1.8, **pose(lift=(-0.025, 0, 0.012), hips=(0, -1.5, 0), chest=(-2, -1.5, -3), head=(2, 0, -7),
                         left=fist(0, -0.02, 0.03), right=fist(0.02, 0.01, 0.02), burst=0.006))
    idle.done()

    def stomp(phase):
        """The walk at a point of its cycle. The left foot comes down at 0 and the right one half a cycle later."""
        def wave(shift):
            return math.cos(TAU * (phase - shift))

        feet, jolt = [], 0.0
        for landing in (0.0, 0.5):
            u = (phase - landing) % 1
            jolt += u / 0.05 * math.exp(1 - u / 0.05)
            if u < STANCE:
                feet.append((0, STEP * (2 * u / STANCE - 1), 0, 0))
            else:
                v = (u - STANCE) / (1 - STANCE)
                raised = math.sin(math.pi * v)
                feet.append((0.03 * raised, STEP * (1 - 2 * smooth(0, 1, v)), 0.27 * math.sin(math.pi * v ** 1.1) ** 0.7, 34 * raised * (0.75 - v)))
        reach, height = 0.34 * wave(0.05), 0.07 * (1 - math.cos(2 * TAU * (phase - 0.05))) / 2 + 0.06 - 0.04 * jolt
        bob = 0.035 * math.cos(2 * TAU * (phase - 0.3)) - 0.075 * jolt
        return pose(hips=(9 + 3 * jolt, 4 * wave(0.3), -13 * wave(0)), lift=(0.10 * wave(0.3), -0.02, bob),
                    spine=(4, 1.5 * wave(0.3), 6 * wave(0)), chest=(5 + 3 * jolt, 4 * wave(0.34), 15 * wave(0.03)),
                    head=(-13 + 4 * jolt, -4 * wave(0.3), -7 * wave(0)),
                    left=fist(0.05, reach - 0.02, height), right=fist(0.05, -reach - 0.02, height), feet=feet, burst=0.012 * jolt)

    move = clip("move", 1.1, loop=True, current=0.8, wind=(0, 1.5, 0))
    for k in range(22):
        move.key(1.1 * k / 22, **stomp(k / 22))
    move.done()

    # Crouches, heaves both fists up behind its head and holds them there, trembling.
    apex = Vector((0.335, 0.16, 3.30))
    heave = dict(hips=(-7, 0, 0), spine=(-7, 0, 0), chest=(-12, 0, 0), head=(16, 0, 0), over=True)
    windup = clip("slam_windup", 0.95, current=0.8)
    windup.key(0.0, **REST)
    windup.key(0.14, **pose(hips=(13, 0, 0), lift=(0, -0.03, -0.13), spine=(8, 0, 0), chest=(12, 0, 0), head=(-14, 0, 0),
                            left=fist(-0.10, -0.10, -0.10), right=fist(-0.10, -0.10, -0.10)))
    windup.key(0.32, **pose(hips=(2, 0, 0), lift=(0, 0.0, -0.02), spine=(0, 0, 0), chest=(-2, 0, 0), head=(0, 0, 0),
                            left=(0.50, -1.12, 1.95), right=(0.50, -1.12, 1.95), burst=0.02, over=True))
    windup.key(0.52, **pose(**heave, lift=(0, 0.05, 0.05), left=apex, right=apex, burst=0.055))
    windup.key(0.60, **pose(**heave, lift=(0, 0.06, 0.035), left=apex + Vector((0, 0.05, -0.05)), right=apex + Vector((0, 0.05, -0.05)), burst=0.045))
    for k, shake in enumerate((0.010, -0.012, 0.014, -0.016)):
        at = apex + Vector((0, 0.07 + 0.01 * k, -0.03 - 0.01 * k))
        windup.key(0.68 + 0.07 * k, **pose(**heave, lift=(shake, 0.065 + 0.004 * k, 0.03 - 0.01 * k),
                                           left=at + Vector((shake, 0, 0)), right=at - Vector((shake, 0, 0)), burst=0.052 + 0.004 * k))
    windup.key(0.95, **pose(**heave, lift=(0, 0.085, -0.01), left=apex + Vector((0, 0.12, -0.08)), right=apex + Vector((0, 0.12, -0.08)), burst=0.07))
    windup.done()

    # Both fists hit the ground ahead of it 0.08 s in, when the simulation deals the damage.
    slam = clip("slam", 0.35, current=0.8, after=windup)
    struck = Vector((0.40, -1.62, 0.22))
    bowed = dict(hips=(24, 0, 0), spine=(16, 0, 0), chest=(20, 0, 0), over=True)
    slam.key(0.0, **pose(**heave, lift=(0, 0.085, -0.01), left=apex + Vector((0, 0.12, -0.08)), right=apex + Vector((0, 0.12, -0.08)), burst=0.07))
    slam.key(0.04, **pose(hips=(6, 0, 0), spine=(4, 0, 0), chest=(6, 0, 0), head=(-4, 0, 0), over=True, lift=(0, -0.08, 0.03),
                          left=(0.34, -1.35, 2.25), right=(0.34, -1.35, 2.25), burst=0.04))
    slam.key(0.08, **pose(**bowed, head=(-26, 0, 0), lift=(0, -0.22, -0.16), left=struck, right=struck))
    slam.key(0.13, **pose(**bowed, head=(-14, 0, 0), lift=(0, -0.21, -0.10),
                          left=struck + Vector((0.02, 0, 0.09)), right=struck + Vector((0.02, 0, 0.09)), burst=0.03))
    slam.key(0.20, **pose(**bowed, head=(-24, 0, 0), lift=(0, -0.22, -0.17), left=struck, right=struck, burst=0.0))
    slam.key(0.35, **pose(hips=(23, 0, 0), spine=(15, 0, 0), chest=(19, 0, 0), over=True, head=(-26, 0, 0), lift=(0, -0.22, -0.15), left=struck, right=struck))
    slam.done()

    hurt = clip("hurt", 0.3, current=0.8, into=idle)
    hurt.key(0.0, **REST)
    hurt.key(0.05, **pose(hips=(-7, 3, 6), lift=(0, 0.07, -0.03), spine=(-6, 2, 5), chest=(-11, 3, 9), head=(-16, 10, 12),
                          left=fist(0.10, -0.16, 0.14), right=fist(0.13, 0.05, 0.12), burst=0.045))
    hurt.key(0.15, **pose(hips=(3, 0, -1), lift=(0, 0.02, -0.03), spine=(2, 0, -1), chest=(4, 0, -2), head=(6, -3, -2),
                          left=fist(0.02, 0.06, 0.02), right=fist(0.02, 0.02, 0.02), burst=0.0))
    hurt.key(0.30, **REST)
    hurt.done()

    # Knocked onto its right leg; the left one comes down hard to catch it.
    stagger = clip("stagger", 0.9, current=0.8, into=idle)
    stagger.key(0.0, **REST)
    stagger.key(0.08, **pose(hips=(-11, -4, 8), lift=(-0.03, 0.11, -0.03), spine=(-8, -3, 6), chest=(-14, -4, 10), head=(-22, 8, 14),
                             left=fist(0.24, -0.34, 0.42), right=fist(0.28, 0.0, 0.34), burst=0.06))
    stagger.key(0.28, **pose(hips=(-6, -13, 4), lift=(-0.20, 0.12, -0.05), spine=(-3, -7, 3), chest=(-4, -9, 5), head=(4, -10, 6),
                             left=fist(0.40, -0.10, 0.62), right=fist(0.10, 0.20, 0.06), feet=((0.04, 0.02, 0.26, -14), (0, 0, 0, 0)), burst=0.03))
    stagger.key(0.44, **pose(hips=(9, 5, -3), lift=(0.06, 0.02, -0.15), spine=(6, 4, -2), chest=(10, 5, -4), head=(12, 4, -5),
                             left=fist(0.06, 0.02, -0.07), right=fist(0.16, 0.10, 0.18), burst=0.04))
    stagger.key(0.62, **pose(hips=(4, -3, 2), lift=(-0.03, 0.01, -0.06), spine=(3, -2, 1), chest=(4, -3, 2), head=(-6, -5, 10),
                             left=fist(0.02, 0.0, 0.04), right=fist(0, 0.0, -0.02), burst=0.0))
    stagger.key(0.90, **REST)
    stagger.done()

    collapse(arm, clip("death", 1.0, floor=0.0), stones, REST,
             pose(hips=(-9, 0, 0), lift=(0, 0.06, 0.05), spine=(-7, 0, 0), chest=(-14, 0, 6), head=(-26, 8, 0),
                  left=fist(0.34, -0.12, 0.66), right=fist(0.36, -0.02, 0.58), burst=0.10))

    # A heap of stones heaves up out of the pond and unfolds.
    spawn = clip("spawn", 1.1, current=0.8, into=idle)
    curled = dict(hips=(18, 0, 0), spine=(20, 0, 0), chest=(22, 0, 0), head=(20, 0, 0))
    spawn.key(0.0, root={"loc": (0, 0, -2.75)}, **pose(**curled, lift=(0, 0, -0.25), left=(0.62, -0.62, 1.00), right=(0.62, -0.62, 1.00)))
    spawn.key(0.40, root={"loc": (0, 0, -0.70)}, **pose(**curled, lift=(0, 0, -0.25), left=(0.62, -0.62, 1.00), right=(0.62, -0.62, 1.00)))
    spawn.key(0.62, root={"loc": (0, 0, 0.03)}, **pose(hips=(4, 0, 0), spine=(-2, 0, 0), chest=(-6, 0, 0), head=(-10, 0, 0), lift=(0, 0, 0.02),
                                                       left=fist(0.36, -0.10, 0.75), right=fist(0.36, -0.10, 0.75), burst=0.05))
    spawn.key(0.78, root={"loc": (0, 0, 0)}, **pose(hips=(12, 0, 0), spine=(8, 0, 0), chest=(9, 0, 0), head=(-12, 0, 0), lift=(0, 0, -0.14),
                                                    left=fist(0.05, -0.14, -0.12), right=fist(0.05, -0.14, -0.12), burst=0.0))
    spawn.key(1.10, root={"loc": (0, 0, 0)}, **REST)
    spawn.done()


# Where every stone comes to rest: middle of the stone (x, y), what it leans on, and its turn in degrees.
HEAP = {
    "hips": (0.04, 0.20, 0.0, (24, 10, 20)),
    "spine": (-0.14, -0.30, 0.0, (-18, 22, -30)),
    "chest": (0.0, -0.05, 0.12, (9, -7, 12)),
    "head": (0.16, -1.02, 0.0, (38, 22, 24)),
    "shard_0": (0.36, -0.52, 0.0, (64, 22, 20)),
    "shard_1": (-0.46, -0.58, 0.0, (58, -28, -16)),
    "shard_2": (0.02, -0.72, 0.06, (42, 8, 40)),
    "shard_3": (0.36, 0.46, 0.0, (-50, 20, 18)),
    "shard_4": (-0.42, 0.56, 0.0, (-60, -22, -14)),
    "shoulder_L": (0.92, 0.14, 0.0, (12, 34, 10)),
    "shoulder_R": (0.98, 0.06, 0.0, (-20, -28, 26)),
    "upper_arm_L": (0.80, -0.50, 0.0, (70, 10, 40)),
    "upper_arm_R": (0.66, 0.62, 0.0, (40, -60, 0)),
    "lower_arm_L": (1.26, -0.34, 0.0, (78, 0, 30)),
    "lower_arm_R": (1.16, -0.52, 0.0, (62, 20, -36)),
    "hand_L": (1.02, -0.92, 0.0, (52, 10, 24)),
    "hand_R": (0.72, -1.00, 0.0, (40, -14, -30)),
    "thigh_L": (0.60, 0.70, 0.0, (80, 0, 34)),
    "thigh_R": (0.24, 0.10, 0.0, (-70, 0, -20)),
    "foot_L": (0.44, -0.04, 0.0, (0, 0, 14)),
    "foot_R": (0.46, 0.02, 0.0, (0, 0, -10)),
}


FLOOR = -0.05
GRAVITY = 17.0


def lowest(points, center, turn):
    return min((turn @ (p - center)).z for p in points)


def settle(points, center, turn):
    """Rolls a stone the way it would go by itself, until no small tilt brings its middle any lower."""
    turn, step = turn.copy(), 8.0
    while step > 0.4:
        height = -lowest(points, center, turn)
        tilts = [Quaternion((math.cos(a), math.sin(a), 0), math.radians(step)) @ turn for a in (TAU * i / 8 for i in range(8))]
        best = min(tilts, key=lambda q: -lowest(points, center, q))
        if -lowest(points, center, best) < height - 1e-4:
            turn = best
        else:
            step /= 2
    return turn


def collapse(arm, death, stones, rest, last):
    """The fire flares and goes out, and the stones it held up fall into a heap.

    stones  the points of the rest model that move with each bone
    last    the pose in which the fire lets go
    """
    death.key(0.0, **rest)
    death.key(0.13, **last, fire={"scale": (1.12,) * 3})
    release = 0.18
    death.key(release, **last, fire={"scale": (1.05,) * 3})
    death.key(release + 0.15, fire={"scale": (0.001,) * 3})
    start = carried(arm, last)
    falls = {}
    for name, (x, y, lift, turn) in HEAP.items():
        points = stones[name]
        middle = sum(points, Vector()) / len(points)
        end = settle(points, middle, rotation(turn).to_quaternion())
        low = FLOOR - lowest(points, middle, end)
        falls[name] = (points, middle, start[name] @ middle, start[name].to_quaternion(), Vector((-x if name.endswith("_R") else x, y, low + lift)), end)

    def fall(name, t):
        points, middle, begin, spin, end, settled = falls[name]
        hop = 0.7
        landing = (hop + math.sqrt(hop ** 2 + 2 * GRAVITY * max(0.0, begin.z - end.z))) / GRAVITY
        done = min(1.0, t / landing)
        roll = smooth(0, 1, (t - landing) / 0.20)
        turn = spin.slerp(settled, 0.82 * done + 0.18 * roll)
        at = begin.lerp(end, 0.86 * done + 0.14 * roll)
        at.z = begin.z + hop * t - GRAVITY * t * t / 2 if t < landing else end.z
        bounce = min(0.10, 0.07 * (begin.z - end.z)) * max(0.0, math.sin(math.pi * min(1.0, (t - landing) / 0.17))) if t > landing else 0.0
        at.z = max(at.z, FLOOR - lowest(points, middle, turn)) + bounce
        return Matrix.Translation(at) @ turn.to_matrix().to_4x4() @ Matrix.Translation(-middle)

    for frame in range(round(release * rig.FPS) + 2, round(death.seconds * rig.FPS) + 1, 2):
        moved, keys = {}, {}
        for bone in arm.data.bones:
            parent = moved[bone.parent.name] if bone.parent else Matrix.Identity(4)
            moved[bone.name] = fall(bone.name, frame / rig.FPS - release) if bone.name in falls else parent
            if bone.name in falls:
                own = parent.inverted() @ moved[bone.name]
                keys[bone.name] = {"rot": degrees(own.to_quaternion()), "loc": own @ bone.head_local - bone.head_local}
        death.key(frame / rig.FPS, **keys)
    death.done()


# --- Paint -------------------------------------------------------------------------

# What the charms say: strokes of a brush, across from -1 to 1 and down from 0 to 1.
CHARM = (
    ((0.0, 0.34), (0.0, 0.70)), ((-0.42, 0.385), (0.42, 0.372)), ((-0.55, 0.455), (0.55, 0.440)), ((-0.30, 0.385), (-0.46, 0.50)),
    ((0.30, 0.375), (0.48, 0.50)), ((-0.38, 0.535), (0.38, 0.522)), ((-0.50, 0.60), (0.0, 0.585), (0.50, 0.605)),
    ((0.0, 0.70), (0.34, 0.725), (0.40, 0.775), (0.05, 0.805), (-0.38, 0.79), (-0.44, 0.735), (-0.12, 0.745), (0.10, 0.765)),
    ((-0.10, 0.83), (0.06, 0.94)), ((0.36, 0.83), (0.20, 0.90)), ((-0.36, 0.83), (-0.24, 0.89)),
)


def stroke(x, y, points):
    """Distance to a line, and how far along it that is, 0 to 1."""
    best, along = np.full(x.shape, 9.0, np.float32), np.zeros_like(x)
    lengths = [math.dist(a, b) for a, b in zip(points, points[1:])]
    run = 0.0
    for (ax, ay), (bx, by), size in zip(points, points[1:], lengths):
        t = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (size * size), 0, 1)
        d = np.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
        along = np.where(d < best, (run + t * size) / sum(lengths), along)
        best = np.minimum(best, d)
        run += size
    return best, along


def drum(r, turn):
    """The face of a bronze drum, cut into the stone: a sun, and sawteeth around it. `r` in metres; 1 is cut out."""
    peak = 1 - np.abs(2 * np.mod(turn / TAU * 10, 1) - 1)
    out = smoothstep(r - (0.050 + 0.075 * peak ** 1.5), 0.006, -0.006)
    for at in (0.165, 0.275):
        out = np.maximum(out, smoothstep(np.abs(r - at), 0.013, 0.007))
    count = 18
    return np.maximum(out, teeth(turn / TAU * count * 0.62, np.clip((r - 0.185) / 0.070, 0, 1), 0.10) * (r > 0.182) * (r < 0.258))


# How wide one figure of the girdle is, and how high.
SPIRAL = 0.21, 0.15


def girdle(around, height):
    """A band of the squared spirals that mean thunder. Both in metres."""
    key = thunder(around / SPIRAL[1], height / SPIRAL[1] + 0.5, 0.08) * (np.abs(height) < SPIRAL[1] / 2)
    return np.maximum(key, smoothstep(np.abs(np.abs(height) - 0.105), 0.014, 0.008))


def paint(body, parts, path):
    """A sacred rock: grain and layers, cracks, lichen, streaks of rain, and carvings that somebody made long ago."""
    skin = Skin(body, parts, {SCROLL: 1.7, ROPE: 0.5, LEAF: 0.5, GREEN: 0.75})
    p, n, z = skin.p, skin.n, skin.p[:, 2]
    stone, moss, fern, rope, scroll = (skin.part == each for each in (STONE, GREEN, LEAF, ROPE, SCROLL))

    def only(where, amount):
        return np.where(where, amount, 0).astype(np.float32)

    def shade(where, factor):
        skin.tone(np.where(where, factor, 1).astype(np.float32))

    # Grain, and the layers the rock once settled in.
    shade(stone, 0.86 + 0.58 * noise3(p, 22, 1, 4) + 0.18 * noise3(p, 110, 2, 1))
    slant = p + 0.10 * noise3(p, 3, 3)[:, None]
    shade(stone, 0.80 + 0.40 * noise3(slant, (1.8, 1.8, 30), 4, 2))
    depth, burnt = skin.data[:, 0], skin.data[:, 1]

    # Carved: a drum on each shoulder, a girdle of thunder round each forearm. Rain has taken some of it.
    kept = smoothstep(noise3(p, 7, 5), 0.30, 0.46)
    for side in (1, -1):
        at = p - np.array(mirror(SHOULDER, side), np.float32)
        mine = stone & (np.abs(at) < (0.44, 0.44, 0.44)).all(-1) & (at[:, 2] > -0.12)
        spin = np.arctan2(at[:, 0], at[:, 1])
        far = np.arctan2(np.hypot(at[:, 0], at[:, 1]), at[:, 2]) * 0.36
        arm = p - np.array(mirror((1.00, -0.12, 0.98), side), np.float32)
        low = stone & (np.abs(arm) < (0.40, 0.42, 0.24)).all(-1) & (np.abs(p[:, 0]) > 0.62)
        tilt = math.radians(14)
        height = arm[:, 2] * math.cos(tilt) + arm[:, 1] * math.sin(tilt)
        turn = np.arctan2(arm[:, 0], -arm[:, 1])
        # Whole figures all the way round.
        along = turn / TAU * round(TAU * 0.31 / SPIRAL[0]) * SPIRAL[0]
        for where, cut, lit in ((mine, drum(far, spin), drum(far - 0.008, spin)), (low, girdle(along, height - 0.04), girdle(along, height - 0.032))):
            shade(where, 1 - 0.62 * cut * kept)
            skin.lay(only(where, 0.34 * np.clip(lit - cut, 0, 1) * kept), srgb("#9fb0ac"))

    # Cracks, each with a lit lip, and small holes.
    warped = p + 0.05 * (noise3(p, 9, 6)[:, None] - 0.5)
    for shift, amount in ((0.0, -0.72), (0.006, 0.40)):
        line = smoothstep(ridges(warped + (0, 0, shift), 2.6, 7, 2), 0.972, 0.990) * smoothstep(noise3(p, 4, 8), 0.40, 0.55)
        if amount < 0:
            shade(stone, 1 + amount * line)
            cracked = line
        else:
            skin.lay(only(stone, amount * np.clip(line - cracked, 0, 1)), srgb("#8d9c98"))
    hole, _, own = cells(p, 26, 9)
    shade(stone, 1 - 0.55 * smoothstep(hole, 0.30, 0.16) * (own > 0.62))

    # Edges are worn pale, faces that look down stay damp.
    skin.lay(only(stone & (burnt < 0.5), 0.30 * smoothstep(depth, 0.05, 0.0) * smoothstep(noise3(p, 15, 10), 0.46, 0.68)), srgb("#84918f"))
    skin.gloss(only(stone, smoothstep(n[:, 2], 0.1, -0.6)), 0.6)

    # Lichen grows outwards in rings, where rain falls.
    spot, _, own = cells(p + 0.03 * (noise3(p, 22, 11)[:, None] - 0.5), 5.2, 12)
    size = 0.16 + 0.34 * np.mod(own * 7.3, 1)
    ring = smoothstep(spot, size, size - 0.05) * (0.45 + 0.55 * smoothstep(np.abs(spot - size + 0.05), 0.07, 0.01)) * (own > 0.42)
    ring = ring * smoothstep(n[:, 2], -0.35, 0.25) * smoothstep(z, 0.35, 0.8) * (0.5 + 0.8 * noise3(p, 70, 13, 1))
    ochre = np.mod(own * 13.7, 1) > 0.66
    skin.lay(only(stone & ochre & (burnt < 0.5), 0.60 * ring), srgb("#a58a45"))
    skin.lay(only(stone & ~ochre & (burnt < 0.5), 0.62 * ring), srgb("#8ea394"))

    # Rain has drawn dark streaks down the sides, and the pond stands in the lowest stones.
    streak = smoothstep(noise3(p, (17, 17, 1.3), 14, 2), 0.55, 0.72) * smoothstep(np.abs(n[:, 2]), 0.75, 0.35)
    shade(stone, 1 - 0.32 * streak)
    skin.gloss(only(stone, streak), 0.6)
    skin.gloss(only(stone, smoothstep(z, 0.55, 0.15)), 0.5)
    slime = smoothstep(noise3(p, 8, 15), 0.48, 0.66) * smoothstep(z, 0.75, 0.30)
    skin.lay(only(stone, 0.65 * slime), srgb("#2a3f22"))

    # Beside the clefts of the chest the fire has blackened it.
    seeds = np.array([CHEST + each for each in SHARDS], np.float32)
    near = np.sort(np.linalg.norm(p[:, None] - seeds[None], axis=-1), axis=1)
    chest = stone & (np.abs(p - np.array(CHEST, np.float32)) < (0.70, 0.52, 0.47)).all(-1) & (burnt < 0.5)
    soot = smoothstep(near[:, 1] - near[:, 0] + 0.05 * (noise3(p, 24, 16) - 0.5), 0.13, 0.03) * smoothstep(n[:, 1], 0.4, -0.2)
    skin.lay(only(chest, 0.75 * soot), srgb("#1c1513"))
    glow = smoothstep(ridges(p, 16, 17), 0.80, 0.97)
    skin.lay(only(stone & (burnt > 0.5), 0.80 * glow), srgb("#b04a1c"))

    # Green: cushions of small stars, and leaves with a rib.
    star, _, own = cells(p, 42, 18)
    shade(moss, 0.45 + 0.95 * smoothstep(star, 0.72, 0.10) + 0.25 * own)
    skin.lay(only(moss, 0.55 * smoothstep(noise3(p, 9, 19), 0.55, 0.72)), srgb("#8a8f35"))
    shade(fern, 0.72 + 0.55 * smoothstep(skin.border, 0.001, 0.010) + 0.25 * noise3(p, 60, 20, 1))
    skin.lay(only(fern, 0.5 * smoothstep(noise3(p, 7, 21), 0.60, 0.74)), srgb("#8a6a2c"))
    skin.gloss(only(fern, 1.0), 0.7)

    # Straw, frayed and grey with age.
    shade(rope, 0.55 + 0.85 * noise3(p, (95, 95, 150), 22, 2))
    skin.lay(only(rope, 0.55 * smoothstep(noise3(p, 6, 23), 0.50, 0.68)), srgb("#6a5a3c"))

    # Paper: fibres, stains of rain, singed at the end, and what the monk wrote.
    across, down = skin.data[:, 0], skin.data[:, 1]
    shade(scroll, 0.86 + 0.24 * noise3(p, (60, 60, 14), 25, 2))
    stain = noise3(p, 11, 26)
    skin.lay(only(scroll, 0.55 * smoothstep(np.abs(stain - 0.56), 0.030, 0.006) + 0.22 * (stain > 0.56)), srgb("#8a7146"))
    skin.lay(only(scroll, 0.85 * smoothstep(down + 0.10 * (noise3(p, 26, 27) - 0.5), 0.955, 1.0)), srgb("#2a1c12"))
    ink = np.zeros_like(across)
    for points in CHARM:
        # A sheet is three and a half times as long as it is wide.
        far, along = stroke(across, down * 7, [(x, y * 7) for x, y in points])
        ink = np.maximum(ink, smoothstep(far, 0.085 * (1.15 - 0.55 * along) + 0.02, 0.085 * (1.15 - 0.55 * along) - 0.02))
    frame = np.maximum(smoothstep(np.abs(np.abs(across) - 0.83), 0.05, 0.02) * (down > 0.31), smoothstep(np.abs(down - 0.31), 0.008, 0.003) * (np.abs(across) < 0.85))
    ink = np.maximum(ink, 0.7 * frame) * smoothstep(noise3(p, 85, 28, 1), 0.10, 0.34)
    skin.lay(only(scroll, 0.92 * ink), INK)
    skin.save(path)


def build(out_dir):
    geo, plants = Geo(), Geo()
    charms = add_torso(geo, plants)
    add_head(geo)
    geo.merge(left_limbs(60, True))
    geo.merge(left_limbs(80, False).mirrored())
    stones = {}
    for p, w in zip(geo.verts, geo.weights):
        for bone in w:
            stones.setdefault(bone, []).append(p)
    geo.merge(plants)

    body = geo.build("brute_body")
    scene.bake_ao([body], distance=0.45, strength=0.8)
    paint(body, geo.parts, os.path.join(out_dir, "brute.webp"))
    arm = rig.armature("brute_rig", bones(charms))
    rig.skin(body, arm)
    animate(arm, stones)
    scene.export_glb(os.path.join(out_dir, "brute.glb"), [arm], animated=True)
