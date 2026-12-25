"""Drowned Husk: the hunched spirit of a drowned swordsman.

It has no legs. An empty robe hangs from the shoulders in ragged layers and
trails off just above the water. Everything is dark except the two things a
player must read from above: the bone mask and the claws.
"""

import math
import os
import random

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.geometry import delaunay_2d_cdt

from lib import rig, scene
from lib.geo import TAU, Geo, loft, mix, place, ring, scale_color, speckle, sphere, srgb, tube
from lib.skin import Skin, cells, noise3, ridges, smoothstep

MANTLE = srgb("#48706f")
ROBE = srgb("#27525a")
UNDER = srgb("#1a3a3a")
HEM = srgb("#050b0d")
LAPEL = srgb("#66857f")
FLESH = srgb("#738883")
FLESH_DARK = srgb("#2a3f41")
BONE = srgb("#f2ead6")
SOCKET = srgb("#0d1110")
BONE_STAIN = srgb("#7f8c74")
VOID = srgb("#04080a")
HAIR = srgb("#0d1715")
WEED = srgb("#34502c")
LACQUER = srgb("#34161a")
WHITE = (1.0, 1.0, 1.0)

HIPS_Z = 0.66
KNEE_Z = 0.38
HEM_Z = 0.08

# What the painter tells apart.
CLOTH, WEEDS, WOOD, HAIRS, FACE, ARMS, INSIDE = range(7)

SHOULDER = Vector((0.215, 0.00, 1.33))
ELBOW = Vector((0.455, 0.07, 1.03))
WRIST = Vector((0.405, -0.27, 0.77))
PALM = Vector((0.385, -0.36, 0.66))

NECK = Vector((0.0, -0.11, 1.40))
HEAD = Vector((0.0, -0.262, 1.385))
MASK = Vector((0.0, -0.328, 1.362))
MASK_TILT = -28.0  # Bent double, it still glares up at its prey, and so at the camera.

ROBE_CHAINS = ("F", "FL", "BL", "B", "BR", "FR")

# Horizontal rings the cloth lies on, from the neck down: height, centre y, half-width,
# half-depth, and how much lower the front is than the middle. The back rises into a hump.
SHOULDERS = (
    (1.405, -0.115, 0.075, 0.058, 0.100),
    (1.390, -0.045, 0.185, 0.128, 0.152),
    (1.305, 0.015, 0.262, 0.178, 0.150),
    (1.170, 0.050, 0.298, 0.202, 0.110),
    (1.000, 0.062, 0.310, 0.212, 0.045),
    (0.820, 0.062, 0.316, 0.220, -0.030),
)
SKIRT = (
    (0.835, 0.064, 0.158, 0.130, 0.0),
    (0.700, 0.056, 0.178, 0.150, 0.0),
    (0.540, 0.050, 0.216, 0.192, 0.0),
    (0.380, 0.046, 0.262, 0.242, 0.0),
    (0.220, 0.050, 0.315, 0.300, 0.0),
    (0.080, 0.064, 0.385, 0.375, 0.0),
)
SCALP = (
    (1.532, -0.262, 0.010, 0.010, 0.0),
    (1.505, -0.260, 0.078, 0.072, 0.0),
    (1.430, -0.256, 0.126, 0.112, 0.0),
    (1.320, -0.256, 0.148, 0.128, 0.0),
    (1.180, -0.258, 0.156, 0.136, 0.0),
    (1.030, -0.260, 0.158, 0.138, 0.0),
    (0.860, -0.262, 0.156, 0.136, 0.0),
)


def smooth(edge0, edge1, x):
    t = min(1.0, max(0.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)


def around(angle, center, rx, ry):
    """Point on a horizontal ellipse. Angle 0 is the front and 90 the character's left."""
    a = math.radians(angle)
    return Vector((center[0] + math.sin(a) * rx, center[1] - math.cos(a) * ry, center[2]))


def drape(rings, angle, down):
    """Point on a surface of stacked rings; `down` counts rings from the first and may be fractional."""
    i = min(int(down), len(rings) - 2)
    z, y, rx, ry, tilt = (a + (b - a) * (down - i) for a, b in zip(rings[i], rings[i + 1]))
    return around(angle, (0, y, z - tilt * math.cos(math.radians(angle))), rx, ry)


def drape_normal(rings, angle, down):
    sideways = drape(rings, angle + 2, down) - drape(rings, angle - 2, down)
    return (drape(rings, angle, down + 0.1) - drape(rings, angle, down)).cross(sideways).normalized()


# --- Torn cloth -------------------------------------------------------------

def strip(points, outs, widths, lean=0.0, rag=0.0, camber=0.22, thickness=0.012, lined_from=0, rng=None):
    """A torn strip of cloth: a thin creased blade that follows `points` to a tip.

    outs        where the outer face looks: one direction, or one per point
    widths      half-width at every point but the last, which is the tip
    lean        -1..1, which edge stays straight while the other is torn towards it
    rag         how uneven the edges are, as a fraction of the width
    lined_from  first row that also gets an inner face; rows above it lie against the body
    Returns the shape and, per vertex, its side: -1 or 1 on the edges, 0 on the
    outer crease and 2 on the inner one.
    """
    pts = [Vector(p) for p in points]
    outs = [Vector(o) for o in outs] if isinstance(outs, list) else [Vector(outs)] * len(pts)
    last, full = len(pts) - 1, max(widths)
    verts, sides, rows = [], [], []
    for i, p in enumerate(pts):
        along = (pts[min(last, i + 1)] - pts[max(0, i - 1)]).normalized()
        out = (outs[i] - along * outs[i].dot(along)).normalized()
        across = along.cross(out)
        w = widths[i] if i < last else 0.0
        p = p + across * (lean * (full - w))
        if i == last:
            verts.append(p)
            sides.append(0)
            break
        left, right = (w * (1 + rng.uniform(-rag, rag)) if rng and i else w for _ in range(2))
        row = {-1: p - across * left, 0: p + out * (w * camber), 1: p + across * right}
        if i >= lined_from:
            row[2] = p + out * (w * camber - thickness)
        rows.append({side: len(verts) + k for k, side in enumerate(row)})
        verts += row.values()
        sides += row
    tip = len(verts) - 1
    faces = []
    for i, a in enumerate(rows):
        b = rows[i + 1] if i + 1 < len(rows) else None
        around_edge = ((-1, 0), (0, 1), (1, 2), (2, -1)) if 2 in a else ((-1, 0), (0, 1))
        for s, t in around_edge:
            faces.append((a[s], a[t], b[t], b[s]) if b else (a[s], a[t], tip))
    return (verts, faces), sides


def add_strip(geo, cloth, tone, weight, mat="M_Cloth", fray=0.3):
    """Adds a strip, a little paler along its frayed edges and darker underneath."""
    shape, sides = cloth
    start = len(geo.verts)
    geo.add(shape, tone, mat, weight, closed=False)
    for i, side in enumerate(sides, start):
        geo.colors[i] = scale_color(geo.colors[i], 0.45 if side == 2 else 1.0 + fray * abs(side))


def tear(width, count, keep):
    """Half-widths that taper away to a point after `keep` of the strip."""
    return [w * (1.0 if i / count < keep else 1.0 - ((i / count - keep) / (1.0 - keep)) ** 1.4) for i, w in zip(range(count), width)]


def cloth_tone(top, z_top, z_hem, seed, tint):
    """Faded at the shoulders, soaked black at the hem."""
    noisy = speckle(scale_color(top, tint), 0.4, 7.0, seed)
    return lambda p: mix(HEM, noisy(p), smooth(z_hem, z_top, p.z) ** 1.15)


def hang(geo, rng, rings, count, reach, color, span, weight, start=0.0, gap=0.0, keep=0.45, lift=0.0, rows=6, tint=(0.75, 1.25), turn=0.0, swing=6):
    """A layer of cloth torn into `count` tails of uneven width that hang side by side.

    reach   (shortest, longest) tail, counted in rings of the surface it hangs on
    span    (height where the colour is full, height where it is soaked black)
    gap     degrees left open at the front
    weight  function of a tail's middle angle returning its skin weights
    """
    shares = [rng.uniform(0.55, 1.45) for _ in range(count)]
    scale = (360 - gap) / sum(shares)
    angle = gap / 2 + turn
    for i, share in enumerate(shares):
        half = share * scale / 2
        middle = angle + half
        angle += 2 * half
        long = rng.uniform(0.6, 1.0) if i % 2 else rng.uniform(0.0, 0.5)
        length = reach[0] + (reach[1] - reach[0]) * long
        drift = rng.uniform(-swing, swing)
        downs = [start + (length - start) * k / rows for k in range(rows + 1)]
        points, outs, chords = [], [], []
        for k, down in enumerate(downs):
            at = middle + drift * (k / rows) ** 2
            normal = drape_normal(rings, at, down)
            points.append(drape(rings, at, down) + normal * lift)
            outs.append(normal)
            chords.append((drape(rings, at + half, down) - drape(rings, at - half, down)).length * 0.53)
        cloth = strip(points, outs, tear(chords, rows, keep), rng.choice((-0.9, -0.6, 0.5, 0.85)), 0.14, rng.uniform(0.16, 0.30), 0.014, int(rows * keep), rng)
        add_strip(geo, cloth, cloth_tone(color, *span, i * 0.37 + turn, rng.uniform(*tint)), weight(middle))


def bend_shading(mesh, **bends):
    """Adds the vector `bend(point)` to the shading normals of a material, for every M_Name=bend.

    The camera looks down from about 45 degrees. Cloth that flares out is seen almost
    edge-on, and the light on silhouettes would bleach what must stay dark; and the game
    lets a glow fade where it turns away from the eye. Bent towards the sky, dark cloth
    stays dark and a glow is at its hottest in the middle.
    """
    normals = [corner.vector.copy() for corner in mesh.corner_normals]
    for face in mesh.polygons:
        bend = bends.get(mesh.materials[face.material_index].name)
        for i in face.loop_indices if bend else ():
            p = mesh.vertices[mesh.loops[i].vertex_index].co
            normals[i] = (normals[i] + bend(p)).normalized()
    mesh.normals_split_custom_set(normals)


# --- Robe ---------------------------------------------------------------------

def skirt_weight(angle):
    """Weights for cloth hanging at `angle`, shared by the two nearest robe chains."""
    slot = (angle % 360) / 60
    a, f = int(slot) % 6, smooth(0, 1, slot % 1)

    def weight(p):
        hips = smooth(HIPS_Z - 0.10, HIPS_Z + 0.06, p.z)
        lower = 1 - smooth(KNEE_Z - 0.10, KNEE_Z + 0.10, p.z)
        out = {"hips": hips}
        for name, share in ((ROBE_CHAINS[a], 1 - f), (ROBE_CHAINS[(a + 1) % 6], f)):
            out[f"robe_{name}1"] = share * (1 - hips - lower)
            out[f"robe_{name}2"] = share * lower
        return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])

    return weight


def mantle_weight(_angle):
    """Cloth over the shoulders lifts part of the way with the arms."""
    def weight(p):
        neck = 0.6 * smooth(0.17, 0.08, (p - NECK).length)
        arm = (1 - neck) * 0.6 * smooth(0.15, 0.30, abs(p.x))
        return {"chest": 1 - arm - neck, "upper_arm_L" if p.x > 0 else "upper_arm_R": arm, "neck": neck}

    return weight


def body_weight(p):
    if p.z < 0.90:
        return rig.blend("hips", "spine", (p.z - 0.74) / 0.14)
    if p.z < 1.20:
        return rig.blend("spine", "chest", (p.z - 1.00) / 0.16)
    return rig.blend("chest", "neck", 0.6 * smooth(0.17, 0.08, (p - NECK).length))


def core_weight(p):
    low = 1 - smooth(0.30, 0.60, p.z)
    return {"hips": 1 - low, "robe_F1": low * 0.34, "robe_BL1": low * 0.33, "robe_BR1": low * 0.33}


def add_robe(geo, rng):
    # The darkness inside: it stops the eye from seeing water through the gaps.
    core = [ring((0, y, z), rx, ry, n=12) for z, y, rx, ry in
            ((0.12, 0.05, 0.012, 0.012), (0.24, 0.045, 0.11, 0.10), (0.42, 0.045, 0.16, 0.145), (0.64, 0.05, 0.15, 0.125))]
    geo.part = INSIDE
    geo.add(loft(core), VOID, weight=core_weight)
    geo.part = CLOTH
    torso = ((0.62, 0.050, 0.152, 0.126, 0.0), (0.76, 0.060, 0.146, 0.120, 0.0), (0.84, 0.066, 0.142, 0.116, 0.0),
             (0.97, 0.064, 0.185, 0.152, 0.02), (1.12, 0.050, 0.238, 0.180, 0.07), (1.24, 0.028, 0.252, 0.178, 0.12),
             (1.335, -0.012, 0.215, 0.150, 0.145), (1.385, -0.060, 0.150, 0.100, 0.140), (1.40, -0.115, 0.066, 0.050, 0.10))
    rings = [[drape((r, r), 360 * i / 14, 0) for i in range(14)] for r in torso]
    geo.add(loft(rings), cloth_tone(ROBE, 1.25, 0.45, 1.0, 0.8), weight=body_weight)

    hang(geo, rng, SKIRT, 11, (4.5, 5.15), UNDER, (0.85, 0.06), skirt_weight, start=1.0, keep=0.35, lift=-0.022, rows=7, swing=10)
    hang(geo, rng, SKIRT, 9, (2.7, 4.3), ROBE, (0.90, 0.16), skirt_weight, keep=0.5, turn=20)
    add_sash(geo, rng)
    hang(geo, rng, SHOULDERS, 10, (3.9, 5.8), ROBE, (1.36, 0.55), mantle_weight, gap=44, keep=0.5, lift=0.004)
    hang(geo, rng, SHOULDERS, 9, (2.5, 4.4), MANTLE, (1.36, 0.50), mantle_weight, gap=66, keep=0.45, lift=0.022, turn=8)
    add_pondweed(geo, rng)


def add_pondweed(geo, rng):
    """Weed the pond left on its back: thin green lines that break up the dark cloth from above."""
    geo.part = WEEDS
    for angle, start, end in ((122, 1.0, 4.2), (140, 1.3, 5.4), (156, 1.0, 3.4), (198, 1.0, 4.9), (216, 1.3, 3.6), (240, 1.2, 4.6)):
        wander = rng.uniform(-16, 16)
        rows = [start + (end - start) * k / 6 for k in range(7)]
        angles = [angle + wander * math.sin(2.2 * k / 6) for k in range(7)]
        normals = [drape_normal(SHOULDERS, a, d) for a, d in zip(angles, rows)]
        points = [drape(SHOULDERS, a, d) + n * 0.054 for a, d, n in zip(angles, rows, normals)]
        cloth = strip(points, normals, [0.010, 0.016, 0.019, 0.017, 0.014, 0.010], 0.4, 0.35, 0.35, 0.010, 4, rng)
        add_strip(geo, cloth, speckle(WEED, 0.6, 14, angle), mantle_weight(angle), fray=0.4)


def add_sash(geo, rng):
    """Belt with two trailing ends, and the crossed lapels that say this was once a swordsman."""
    belt = [ring((0, 0.065, z), rx, ry, n=16) for z, rx, ry in
            ((0.775, 0.160, 0.130), (0.790, 0.176, 0.146), (0.842, 0.174, 0.144), (0.857, 0.156, 0.126))]
    geo.add(loft(belt, False, False), speckle(FLESH_DARK, 0.4, 9), weight="hips", closed=False)
    for side, shift, drop in ((1, 0.045, 0.32), (-1, 0.085, 0.25)):
        points = [Vector((0.05 + shift * side * t, -0.088 - 0.07 * t, 0.82 - drop * t)) for t in (0, 0.3, 0.6, 0.85, 1)]
        cloth = strip(points, (0, -1, 0.1), [0.022, 0.027, 0.030, 0.022], 0.6 * side, 0.15, rng=rng)
        add_strip(geo, cloth, cloth_tone(FLESH_DARK, 0.85, 0.30, side, 1.5), skirt_weight(20))
    for side in (-1, 1):
        points = [Vector((side * x, y, z)) for x, y, z in
                  ((0.085, -0.170, 1.330), (0.085, -0.172, 1.21), (0.050, -0.150, 1.08), (-0.015, -0.108, 0.95), (-0.055, -0.070, 0.85))]
        cloth = strip(points, (0, -1, 0.15), [0.030, 0.038, 0.038, 0.030], camber=0.18, thickness=0.016, lined_from=9)
        add_strip(geo, cloth, speckle(LAPEL, 0.35, 8, side), body_weight, fray=0.15)


def add_scabbard(geo):
    """An empty, snapped scabbard still tucked into the belt."""
    start, end = Vector((0.185, -0.19, 0.92)), Vector((0.275, 0.52, 0.62))
    axis = end - start
    points = [start + axis * t + Vector((0, 0, -0.035 * math.sin(math.pi * t))) for t in (0, 0.003, 0.045, 0.05, 0.40, 0.70, 0.71, 0.77, 0.78, 1)]
    lacquer = speckle(LACQUER, 0.5, 9)

    def tone(p):
        t = (p - start).dot(axis) / axis.length_squared
        if t < 0.002:
            return VOID
        return scale_color(FLESH, 0.6) if t < 0.047 or 0.705 < t < 0.775 else lacquer(p)

    geo.add(tube(points, (0.017, 0.026, 0.026, 0.022, 0.023, 0.022, 0.027, 0.027, 0.021, 0.016), n=7, flatten=0.72, up=(0, 0, 1)), tone, "M_Skin", "hips")


# --- Head -----------------------------------------------------------------------

def closed_curve(points, per_span=3):
    """Catmull-Rom through a closed loop of 2D points."""
    n, out = len(points), []
    for i in range(n):
        p0, p1, p2, p3 = (Vector(points[(i + k) % n]) for k in (-1, 0, 1, 2))
        for s in range(per_span):
            t = s / per_span
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return out


def inside(point, polygon):
    x, y = point
    hit = False
    for (x1, y1), (x2, y2) in zip(polygon, polygon[1:] + polygon[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def hex_points(outline, spacing):
    """Evenly spaced points covering the bounding box of an outline."""
    xs, ys = [p.x for p in outline], [p.y for p in outline]
    rows, columns = int((max(ys) - min(ys)) / (spacing * 0.866)) + 1, int((max(xs) - min(xs)) / spacing) + 1
    return [Vector((min(xs) + (i + 0.5 * (j % 2)) * spacing, min(ys) + j * spacing * 0.866)) for j in range(rows) for i in range(columns)]


def plate(outline, holes, points, surface, rim=None, creases=()):
    """A thin curved plate cut from a flat outline, with real holes.

    points   extra flat points that let the plate curve between its edges
    surface  maps a flat (x, y) to the front of the plate
    rim      offset from the front edge to the back edge, or None for bare paper
    creases  flat polylines that triangles may not cross
    Returns the open-backed shape, the flat position of each vertex, and how many are on the front.
    """
    flat, edges = [], []
    for loop, closed in ((outline, True), *((h, True) for h in holes), *((c, False) for c in creases)):
        base, n = len(flat), len(loop)
        flat += loop
        edges += [(base + i, base + (i + 1) % n) for i in range(n if closed else n - 1)]
    flat, _, tris, _, _, _ = delaunay_2d_cdt(flat + list(points), edges, [], 0, 1e-5)

    def solid(tri):
        a, b, c = (flat[i] for i in tri)
        middle = (a + b + c) / 3
        return (b - a).cross(c - a) > 1e-7 and inside(middle, outline) and not any(inside(middle, h) for h in holes)

    kept = [tuple(tri) for tri in tris if solid(tri)]
    index = {old: new for new, old in enumerate(sorted({i for tri in kept for i in tri}))}
    where = [flat[i] for i in index]
    front = len(where)
    verts = [surface(p) for p in where]
    faces = [tuple(index[i] for i in tri) for tri in kept]
    if rim is not None:
        directed = {(f[k], f[(k + 1) % 3]) for f in faces for k in range(3)}
        border = sorted((a, b) for a, b in directed if (b, a) not in directed)
        behind = {}
        for i in sorted({i for edge in border for i in edge}):
            behind[i] = len(verts)
            verts.append(verts[i] + Vector(rim))
            where.append(where[i])
        faces += [(b, a, behind[a], behind[b]) for a, b in border]
    return (verts, faces), where, front


def mask_surface(p):
    """Long and hollow-cheeked, with a heavy brow: a mask, not a face."""
    x, z = p
    y = -0.115 * (1 - (x / 0.155) ** 2 - (z / 0.215) ** 2)
    y -= 0.020 * math.exp(-((x / 0.022) ** 2)) * smooth(-0.10, 0.05, z)
    y -= 0.018 * math.exp(-(((z - 0.070 - 0.20 * abs(x)) / 0.020) ** 2)) * (1 - (x / 0.15) ** 2)
    y += 0.016 * math.exp(-(((abs(x) - 0.075) / 0.032) ** 2) - ((z + 0.075) / 0.050) ** 2)
    return Vector((x, y, z))


def eye(side, taller=1.0):
    """Narrow slanted slit."""
    out = []
    for i in range(10):
        a = TAU * i / 10
        x, z = math.cos(a) * 0.053, math.sin(a) * (0.013 if math.sin(a) < 0 else 0.019)
        z *= taller
        tilt = math.radians(20)
        out.append(Vector((side * (0.066 + x * math.cos(tilt) - z * math.sin(tilt)), 0.022 + x * math.sin(tilt) + z * math.cos(tilt))))
    return out if side > 0 else out[::-1]


CRACK = ((-0.040, 0.235), (-0.026, 0.150), (-0.060, 0.098), (-0.044, 0.030), (-0.078, -0.022), (-0.052, -0.070), (-0.074, -0.112), (-0.058, -0.165))


def add_mask(geo):
    half = ((0.0, 0.186), (0.060, 0.190), (0.112, 0.168), (0.143, 0.108), (0.146, 0.030), (0.128, -0.050),
            (0.096, -0.118), (0.052, -0.180), (0.0, -0.212))
    outline = closed_curve([*half, *((-x, z) for x, z in reversed(half[1:-1]))][::-1], 3)
    widths = [0.016 * (1 - i / (len(CRACK) - 1)) ** 0.7 for i in range(len(CRACK))]
    crack = [Vector((x - w, z)) for (x, z), w in zip(CRACK, widths)] + [Vector((x + w, z + 0.004)) for (x, z), w in reversed(list(zip(CRACK, widths))[:-1])]
    chip = [Vector(p) for p in ((0.072, 0.24), (0.086, 0.166), (0.114, 0.150), (0.108, 0.112), (0.18, 0.090), (0.18, 0.24))]
    shape, where, front = plate(outline, [eye(1), eye(-1), crack, chip], hex_points(outline, 0.030), mask_surface, (0, 0.04, 0))

    grime = [Vector(p) for p in (*CRACK, *chip[1:5])]
    lids = eye(1) + eye(-1)
    grain = speckle((1, 1, 1), 0.25, 16)

    def tone(i):
        p = where[i]
        near = min((p - g).length for g in grime)
        # Dark water has run down from the eyes.
        tears = smooth(0.034, 0.010, abs(abs(p.x) - 0.062)) * smooth(-0.17, -0.02, p.y) * smooth(0.05, 0.02, p.y)
        color = mix(BONE, BONE_STAIN, max(0.6 * smooth(-0.04, -0.23, p.y), 0.4 * smooth(0.05, 0.012, near)))
        color = mix(color, FLESH_DARK, 0.7 * tears)
        # Black sockets: on bare bone the embers would hardly show.
        color = mix(color, SOCKET, smooth(0.042, 0.012, min((p - lid).length for lid in lids)))
        color = tuple(a * b for a, b in zip(color, grain(Vector((p.x, 0, p.y)))))
        return color if i < front else scale_color(color, 0.25)

    start = len(geo.verts)
    seat = Matrix.Translation(MASK) @ Matrix.Rotation(math.radians(MASK_TILT), 4, "X")
    geo.add(([seat @ v for v in shape[0]], shape[1]), mat="M_Skin", weight="head", closed=False)
    for i in range(len(where)):
        geo.colors[start + i] = tone(i)

    # Embers behind the slits: the mask itself cuts their shape.
    for side in (1, -1):
        glow = [seat @ (mask_surface(p) + Vector((0, 0.012, 0))) for p in eye(side, 1.35)]
        geo.add((glow, [tuple(range(len(glow)))]), WHITE, "M_Glow", "head", closed=False)


def add_head(geo, rng):
    skull = place(sphere(1.0, 14, 9), HEAD, (MASK_TILT, 0, 0), (0.108, 0.100, 0.130))
    geo.add(skull, speckle(HAIR, 0.5, 12), weight="head")
    neck = tube([NECK + Vector((0, 0.05, 0.01)), NECK + Vector((0, -0.02, 0)), HEAD], [0.062, 0.056, 0.055], n=8)
    geo.add(neck, VOID, weight=lambda p: rig.blend("neck", "head", (-p.y - 0.12) / 0.10))

    # Wet hair: long curtains beside the mask, short at the nape where the collar hides it.
    for bone, turn, open_angle, count, reach in (("hair_L", -97, 262, 5, (4.2, 5.9)), ("hair_R", 97, 262, 5, (4.4, 6.0)), ("hair_B", 0, 264, 4, (2.6, 3.4))):
        def weight(_angle, bone=bone):
            return lambda p: rig.blend(bone, "head", (p.z - 1.26) / 0.14)

        hang(geo, rng, SCALP, count, reach, HAIR, (1.0, 0.0), weight, gap=open_angle, keep=0.4, rows=7, tint=(1.0, 3.2), turn=turn, swing=7)


# --- Arms -----------------------------------------------------------------------

def left_arm(rng):
    geo = Geo()
    geo.part = ARMS
    joints = rig.chain([("upper_arm_L", SHOULDER), ("lower_arm_L", ELBOW), ("hand_L", WRIST), (None, PALM)], 0.05)
    upper, lower = ELBOW - SHOULDER, WRIST - ELBOW
    points = [SHOULDER + upper * 0.55, ELBOW - upper * 0.12, ELBOW + Vector((0.010, 0.018, -0.002)), ELBOW + lower * 0.14,
              ELBOW + lower * 0.42, WRIST - lower * 0.16, WRIST, PALM]
    skin_tone = speckle(FLESH, 0.4, 10)

    def flesh(p):
        return mix(FLESH_DARK, skin_tone(p), smooth(1.08, 0.80, p.z))

    geo.add(tube(points, [0.040, 0.036, 0.046, 0.036, 0.040, 0.027, 0.030, 0.034], n=9), flesh, "M_Skin", joints)
    add_claws(geo, flesh)
    add_sleeve(geo, rng, joints)
    return geo


def add_claws(geo, flesh):
    """Long fingers that turn into bone hooks."""
    ahead = (PALM - WRIST).normalized()
    side = Vector((1, 0, 0))
    side = (side - ahead * side.dot(ahead)).normalized()
    under = side.cross(ahead) if side.cross(ahead).y > 0 else ahead.cross(side)
    palm = [ring(WRIST + ahead * a, w, t, n=8, z_axis=ahead, x_axis=side) for a, w, t in
            ((0.0, 0.030, 0.027), (0.045, 0.048, 0.028), (0.115, 0.060, 0.026), (0.165, 0.052, 0.020))]
    geo.add(loft(palm), flesh, "M_Skin", "hand_L")

    # (offset across the palm, start along it, splay in degrees, length)
    for offset, start, splay, size in ((-0.042, 0.120, -17, 1.10), (0.0, 0.130, 0, 1.26), (0.042, 0.120, 18, 1.12), (-0.044, 0.040, -48, 0.90)):
        turn = Matrix.Rotation(math.radians(-splay), 3, under)
        out, across = turn @ ahead, turn @ side
        base = WRIST + ahead * start + side * offset
        path = [base + (out * a + under * b) * size for a, b in ((0, 0), (0.055, -0.014), (0.115, -0.006), (0.168, 0.030), (0.198, 0.088), (0.194, 0.148))]
        shape = tube(path, [r * size ** 0.5 for r in (0.0165, 0.0195, 0.0180, 0.0150, 0.0098, 0.0012)], n=6, up=across)

        def along(p, base=base, out=out, size=size):
            return (p - base).dot(out) / size

        geo.add(shape, lambda p: mix(flesh(p), BONE, smooth(0.040, 0.095, along(p))), "M_Skin",
                lambda p: rig.blend("hand_L", "claws_L", along(p) / 0.09))


def add_sleeve(geo, rng, joints):
    geo.part = CLOTH
    axis = ELBOW - SHOULDER
    tone = cloth_tone(ROBE, 1.30, 0.70, 5, 1.0)
    rings = [ring(SHOULDER + axis * t, r, r * 0.92, n=12, z_axis=axis) for t, r in ((-0.15, 0.060), (0.05, 0.088), (0.45, 0.080), (0.85, 0.082), (0.98, 0.060))]
    geo.add(loft(rings), tone, weight=lambda p: joints(p) if p.z < 1.25 else rig.blend("upper_arm_L", "chest", (p.z - 1.28) / 0.10))
    for i in range(6):
        angle = 60 * i + rng.uniform(-10, 10)
        out = around(angle, (0, 0, 0), 1, 1)
        top = SHOULDER + axis * 0.58 + out * 0.062
        drop = rng.uniform(0.22, 0.40)
        cuff = top + axis * 0.30
        points = [top, top + out * 0.034 + axis * 0.27, cuff + out * 0.044 + Vector((0, 0, -drop * 0.45)), cuff + out * 0.040 + Vector((0, 0, -drop))]
        cloth = strip(points, out, [0.044, 0.052, 0.040], rng.choice((-0.8, 0.8)), 0.15, 0.25, 0.012, 1, rng)
        add_strip(geo, cloth, cloth_tone(ROBE, 1.20, 0.60, i, rng.uniform(0.8, 1.3)),
                  lambda p: rig.blend("sleeve_L", "upper_arm_L", (p.z - 0.95) / 0.12))


# --- Rig ------------------------------------------------------------------------

def bones():
    out = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("hips", "root", (0, 0.045, HIPS_Z), (0, 0.060, 0.82)),
        ("spine", "hips", (0, 0.060, 0.82), (0, 0.065, 1.08)),
        ("chest", "spine", (0, 0.065, 1.08), (0, 0.0, 1.36)),
        ("neck", "chest", (0, -0.06, 1.39), (0, -0.21, 1.375)),
        ("head", "neck", (0, -0.21, 1.375), (0, -0.25, 1.53)),
        ("hair_B", "head", (0, -0.15, 1.42), (0, -0.05, 1.22)),
        ("socket_core", "chest", (0, 0.0, 1.12), (0, 0.0, 1.22)),
    ]
    for side, name in ((1, "L"), (-1, "R")):
        def flip(p, side=side):
            return Vector((p[0] * side, p[1], p[2]))

        out += [
            (f"hair_{name}", "head", flip((0.146, -0.25, 1.34)), flip((0.150, -0.25, 1.00))),
            (f"upper_arm_{name}", "chest", flip(SHOULDER), flip(ELBOW)),
            (f"sleeve_{name}", f"upper_arm_{name}", flip((0.415, 0.06, 1.06)), flip((0.425, 0.05, 0.76))),
            (f"lower_arm_{name}", f"upper_arm_{name}", flip(ELBOW), flip(WRIST)),
            (f"hand_{name}", f"lower_arm_{name}", flip(WRIST), flip(PALM)),
            (f"claws_{name}", f"hand_{name}", flip(PALM), flip(PALM + (PALM - WRIST) * 1.5)),
        ]
    for i, name in enumerate(ROBE_CHAINS):
        top, knee, hem = around(i * 60, (0, 0.048, HIPS_Z), 0.17, 0.14), around(i * 60, (0, 0.046, KNEE_Z), 0.25, 0.23), around(i * 60, (0, 0.06, HEM_Z), 0.37, 0.36)
        out += [(f"robe_{name}1", "hips", top, knee), (f"robe_{name}2", f"robe_{name}1", knee, hem)]
    return out


# --- Motion ---------------------------------------------------------------------

def rotation(value):
    """Matrix of a keyed rotation: (x, y, z) degrees or {"rot": ...}."""
    x, y, z = value.get("rot", (0, 0, 0)) if isinstance(value, dict) else value
    return Matrix.Rotation(math.radians(z), 3, "Z") @ Matrix.Rotation(math.radians(y), 3, "Y") @ Matrix.Rotation(math.radians(x), 3, "X")


def degrees(turn):
    """A quaternion as the (x, y, z) degrees that clips are keyed with."""
    return tuple(math.degrees(a) for a in turn.to_euler("XYZ"))


def aim(arm, pose, **directions):
    """Completes a pose by pointing bones, parents first, along directions in the character's space.

    A fourth number twists the bone about itself, in degrees.
    """
    pose = dict(pose)
    for name, (x, y, z, *twist) in directions.items():
        bone = arm.data.bones[name]
        carried = Matrix.Identity(3)
        for parent in reversed(bone.parent_recursive):
            carried = carried @ rotation(pose.get(parent.name, (0, 0, 0)))
        want = carried.inverted() @ Vector((x, y, z)).normalized()
        turn = (bone.tail_local - bone.head_local).rotation_difference(want)
        if twist:
            turn = Quaternion(want, math.radians(twist[0])) @ turn
        pose[name] = degrees(turn)
    return pose


class SwayClip(rig.Clip):
    """A clip whose loose parts, such as cloth and hair, follow the keyed motion by themselves.

    Every loose bone is a damped pendulum that wants its rest direction relative
    to its parent. The keyed pose is played to see how the body moves, the
    pendulums are simulated against it, and their swing is written as ordinary
    keys, so the exported clip needs no physics.

    loose    {bone: (stiffness in Hz, damping ratio, droop, limit)}, parents before children.
             droop is 0 for cloth that turns with its parent and 1 for cloth that always
             hangs the way it does at rest; limit is the widest swing in degrees
    wind     steady push in m/s2, e.g. backwards while running
    current  strength of the slow swirl that keeps things drifting in stillness
    floor    height loose ends cannot sink below, or None
    after    clip this one continues from, so that nothing jumps between the two
    into     clip whose first pose the loose parts ease into over the second half
    """

    KEY_EVERY = 2

    def __init__(self, arm, name, seconds, loose, loop=False, wind=(0, 0, 0), current=0.0, floor=None, after=None, into=None):
        super().__init__(arm, name, seconds, loop)
        self.loose = loose
        self.wind = Vector(wind)
        self.current = current
        self.floor = floor
        self.after = after
        self.into = into
        self.state = {}
        self.first = {}

    def done(self):
        action = super().done()
        poses = self._play(action)
        bpy.data.actions.remove(action)
        for frame, turns in self._simulate(poses):
            self.key(frame / rig.FPS, **{b: degrees(turn) for b, turn in turns.items()})
        return super().done()

    def _play(self, action):
        """Per frame, how far each bone that carries something loose has moved from rest."""
        arm = self.arm
        carriers = {arm.data.bones[b].parent.name for b in self.loose} - set(self.loose)
        arm.animation_data.action = action
        arm.animation_data.action_slot = action.slots[0]
        poses = []
        for frame in range(round(self.seconds * rig.FPS) + 1):
            bpy.context.scene.frame_set(frame)
            poses.append({b: arm.pose.bones[b].matrix @ arm.data.bones[b].matrix_local.inverted() for b in carriers})
        arm.animation_data.action = None
        return poses

    def _simulate(self, poses):
        frames = len(poses) - 1
        if self.after is not None:
            self.state = {b: (tail.copy(), speed.copy()) for b, (tail, speed) in self.after.state.items()}
        elif self.loop:
            for frame in range(5 * frames):
                self._step(poses[frame % frames], frame % frames)
        else:
            for _ in range(3 * rig.FPS):
                self._step(poses[0], 0)
        self.first = self._step(poses[0], 0, dt=0.0)
        keys = [(0, self.first)]
        for frame in range(1, frames + 1):
            turns = self._step(poses[frame], frame)
            if self.into is not None:
                ease = smooth(0.5, 1.0, frame / frames)
                turns = {b: turn.slerp(self.into.first[b], ease) for b, turn in turns.items()}
            if frame % self.KEY_EVERY == 0 or frame == frames:
                keys.append((frame, turns))
        return keys

    def _step(self, carried, frame, dt=1 / rig.FPS):
        """Advances every pendulum by one frame and returns their rotations."""
        moved, turns = dict(carried), {}
        phase = TAU * frame / rig.FPS / (self.seconds if self.loop else 2.0)
        for i, (name, (hertz, damping, droop, limit)) in enumerate(self.loose.items()):
            bone = self.arm.data.bones[name]
            parent = moved[bone.parent.name]
            rest = bone.tail_local - bone.head_local
            head, length = parent @ bone.head_local, rest.length
            target = head + (parent.to_3x3() @ rest).lerp(rest, droop).normalized() * length
            tail, speed = self.state.get(name, (target, Vector()))
            omega = TAU * hertz
            swirl = Vector((math.sin(phase + i * 1.9), math.cos(phase + i * 2.7), 0.0)) * self.current
            speed = speed + ((target - tail) * omega ** 2 - speed * (2 * damping * omega) + self.wind + swirl) * dt
            reach = tail + speed * dt - head
            excess = reach.angle(target - head) - math.radians(limit)
            if excess > 0:
                reach.rotate(Quaternion(reach.cross(target - head), excess))
            reach = head + reach.normalized() * length
            if self.floor is not None and reach.z < self.floor:
                drop = max(-length, min(length, self.floor - head.z))
                flat = Vector((reach.x - head.x, reach.y - head.y, 0)).normalized()
                reach = head + flat * math.sqrt(length ** 2 - drop ** 2) + Vector((0, 0, drop))
            if dt:
                speed = (reach - tail) / dt
            self.state[name] = (reach, speed)
            turn = rest.rotation_difference(parent.to_3x3().inverted() @ (reach - head))
            turns[name] = turn
            pivot = Matrix.Translation(bone.head_local)
            moved[name] = parent @ pivot @ turn.to_matrix().to_4x4() @ pivot.inverted()
        return turns


LOOSE = {f"robe_{c}{k}": (1.5, 0.42, 0.45, 60) if k == 1 else (1.15, 0.42, 0.3, 60) for c in ROBE_CHAINS for k in (1, 2)}
LOOSE |= {f"{name}_{side}": (1.7, 0.55, 0.9, 38) for name in ("hair", "sleeve") for side in "LR"}
LOOSE |= {"hair_B": (1.6, 0.5, 0.3, 30)}

BODY = ("hips", "spine", "chest", "neck", "head")


def animate(arm):
    def clip(name, seconds, **options):
        return SwayClip(arm, name, seconds, LOOSE, **options)

    def pose(hips=(0, 0, 0), lift=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0),
             left=None, right=None, claws=(0, 0), loom=1.0):
        """A whole-body pose.

        lift         offset of the hips in metres
        left, right  directions of upper arm, forearm and hand; the right arm's are mirrored, so +X is always outwards
        claws        how far the (left, right) fingers curl; negative spreads them
        loom         size of the striking hand, exaggerated so the attack reads from far above
        """
        out = dict(zip(BODY, ({"rot": hips, "loc": lift}, spine, chest, neck, head)))
        for side, sign, limbs, curl in (("L", 1, left or RELAXED, claws[0]), ("R", -1, right or RELAXED, claws[1])):
            named = {f"{bone}_{side}": (x * sign, y, z) for bone, (x, y, z) in zip(("upper_arm", "lower_arm", "hand"), limbs)}
            out = aim(arm, out, **named)
            out[f"claws_{side}"] = (curl, 0, 0)
        out["hand_R"] = {"rot": out["hand_R"], "scale": (loom,) * 3}
        return out

    RELAXED = (ELBOW - SHOULDER, WRIST - ELBOW, PALM - WRIST)
    REST = pose()

    idle = clip("idle", 2.0, loop=True, current=1.6)
    idle.key(0.0, **REST)
    idle.key(0.5, hips={"loc": (0.012, 0, 0.022)}, neck=(0, 0, 5), claws_L=(-16, 0, 0))
    idle.key(1.0, **pose(hips=(0, 1.5, 0), lift=(0, 0, 0.036), spine=(4, 0, 0), chest=(5, 0, 0), head=(-6, 6, 0), claws=(4, 4),
                         left=((0.60, 0.10, -0.79), (-0.05, -0.70, -0.66), (0, -0.5, -0.85)),
                         right=((0.60, 0.10, -0.79), (-0.05, -0.70, -0.66), (0, -0.5, -0.85))))
    idle.key(1.5, hips={"loc": (-0.012, 0, 0.014)}, neck=(0, 0, -5), claws_R=(-16, 0, 0))
    idle.done()

    # A loping glide: one arm claws ahead while the other trails.
    ahead = ((0.42, -0.72, -0.42), (0.0, -0.80, -0.55), (0.0, -0.55, -0.82))
    trailing = ((0.55, 0.62, -0.55), (0.25, 0.30, -0.92), (0.1, -0.1, -1.0))
    move = clip("move", 0.8, loop=True, wind=(0, 5.5, 0.4), current=1.0, floor=0.02)
    for start, turn, limbs, claws in ((0.0, 1, dict(left=trailing, right=ahead), (6, -24)), (0.4, -1, dict(left=ahead, right=trailing), (-24, 6))):
        move.key(start, **pose(hips=(17, 0, 7 * turn), lift=(0, 0, -0.09), spine=(9, 0, 5 * turn), chest=(7, -3 * turn, 8 * turn), neck=(-10, 0, -9 * turn),
                               head=(-15, 0, -7 * turn), claws=claws, **limbs))
        move.key(start + 0.2, hips={"loc": (0, 0, -0.03)})
    move.done()

    # Rears back and up with the right claw spread high, holds, then rakes across. The
    # simulation deals the damage 0.06 s into the rake.
    raised = dict(hips=(-13, 0, -8), lift=(0, 0.02, 0.10), spine=(-9, 0, -8), chest=(-10, 0, -16), neck=(6, 0, 14), head=(10, 0, 14))
    high = ((0.66, 0.22, 0.72), (0.22, 0.05, 0.97), (0.05, -0.80, 0.60))
    guard = ((0.55, -0.55, -0.62), (-0.10, -0.98, 0.05), (0.0, -0.85, -0.50))
    windup = clip("claw_windup", 0.5, current=1.6)
    windup.key(0.0, **REST)
    windup.key(0.10, **pose(hips=(8, 0, 5), lift=(0, 0, -0.05), spine=(6, 0, 4), chest=(4, 0, 6), head=(-10, 0, -8), claws=(0, 14),
                            right=((0.66, 0.30, -0.68), (0.2, -0.55, -0.80), (0, -0.3, -0.95))))
    windup.key(0.30, **pose(**raised, left=guard, right=high, claws=(-20, -34), loom=1.4))
    windup.key(0.38, claws_R=(-42, 0, 0), chest=(-12, 0, -18))
    windup.key(0.44, claws_R=(-34, 0, 0), chest=(-11, 0, -17))
    windup.key(0.50, claws_R=(-42, 0, 0), chest=(-13, 0, -19), head=(12, 0, 15))
    windup.done()

    claw = clip("claw", 0.3, current=1.6, floor=0.02, after=windup)
    claw.key(0.0, **{**pose(**raised, left=guard, right=high, claws=(-20, -42), loom=1.4), "chest": (-13, 0, -19), "head": (12, 0, 15)})
    claw.key(0.03, **pose(hips=(8, 0, 2), lift=(0, -0.05, 0.03), spine=(5, 0, 4), chest=(8, 0, 6), neck=(-4, 0, 0), head=(-6, 0, -4),
                          claws=(-10, -30), loom=1.4,
                          left=((0.62, 0.05, -0.75), (0.1, -0.8, -0.5), (0, -0.6, -0.75)), right=((0.42, -0.62, 0.62), (0.05, -0.90, 0.42), (0, -0.98, 0.0))))
    claw.key(0.07, **pose(hips=(20, 0, 12), lift=(0, -0.11, -0.07), spine=(13, 0, 10), chest=(15, 0, 18), neck=(-14, 0, -14), head=(-20, 0, -14),
                          claws=(0, -6), loom=1.4,
                          left=((0.60, 0.62, -0.50), (0.45, 0.25, -0.85), (0.2, 0.0, -1.0)),
                          right=((-0.10, -0.90, -0.36), (-0.35, -0.86, -0.32), (-0.30, -0.80, -0.50))))
    claw.key(0.13, **pose(hips=(23, 0, 18), lift=(0, -0.12, -0.10), spine=(14, 0, 14), chest=(16, 0, 26), neck=(-16, 0, -20), head=(-22, 0, -20),
                          claws=(4, 20), loom=1.3,
                          left=((0.60, 0.70, -0.40), (0.55, 0.45, -0.72), (0.3, 0.2, -0.95)),
                          right=((-0.55, -0.66, -0.44), (-0.88, -0.30, -0.30), (-0.92, 0.05, -0.28))))
    claw.key(0.30, **pose(hips=(19, 0, 14), lift=(0, -0.09, -0.08), spine=(11, 0, 10), chest=(12, 0, 18), neck=(-12, 0, -14), head=(-17, 0, -14), claws=(0, 12),
                          left=((0.60, 0.55, -0.58), (0.35, 0.10, -0.93), (0.1, -0.1, -1.0)),
                          right=((-0.35, -0.68, -0.56), (-0.70, -0.45, -0.46), (-0.74, -0.20, -0.56))))
    claw.done()

    hurt = clip("hurt", 0.25, current=1.6, into=idle)
    hurt.key(0.0, **REST)
    hurt.key(0.05, **pose(hips=(-14, 4, 6), lift=(0, 0.05, -0.02), spine=(-10, 3, 6), chest=(-13, 4, 12), neck=(-6, 0, 6), head=(-10, 14, 10), claws=(-30, -30),
                          left=((0.80, -0.30, -0.25), (0.45, -0.80, 0.30), (0.3, -0.6, 0.6)),
                          right=((0.86, 0.10, -0.40), (0.55, -0.70, 0.0), (0.4, -0.7, 0.3))))
    hurt.key(0.13, **pose(hips=(-5, 1, 2), lift=(0, 0.02, -0.02), spine=(-3, 1, 2), chest=(-4, 1, 4), neck=(-3, 0, 2), head=(4, 3, 2), claws=(-10, -10)))
    hurt.key(0.25, **REST)
    hurt.done()

    stagger = clip("stagger", 0.6, current=1.6, floor=0.02, into=idle)
    stagger.key(0.0, **REST)
    stagger.key(0.07, **pose(hips=(-18, 6, 10), lift=(0, 0.06, -0.04), spine=(-12, 5, 8), chest=(-16, 6, 14), neck=(-8, 0, 8), head=(-14, 16, 12),
                             claws=(-34, -34),
                             left=((0.85, -0.20, 0.10), (0.55, -0.55, 0.62), (0.4, -0.2, 0.9)),
                             right=((0.90, 0.20, -0.20), (0.70, -0.60, 0.25), (0.5, -0.5, 0.6))))
    stagger.key(0.22, **pose(hips=(-8, -13, -10), lift=(-0.04, 0.04, -0.10), spine=(-3, -9, -8), chest=(0, -10, -12), neck=(4, -6, 0), head=(12, -16, -6),
                             claws=(-10, 6),
                             left=((0.88, 0.05, -0.45), (0.70, -0.55, -0.45), (0.4, -0.6, -0.6)),
                             right=((0.45, 0.45, -0.75), (0.30, -0.10, -0.95), (0.1, 0.0, -1.0))))
    stagger.key(0.40, **pose(hips=(10, 7, 4), lift=(0.02, 0.0, -0.10), spine=(8, 5, 4), chest=(10, 6, 5), neck=(8, 2, 0), head=(14, 10, 4), claws=(8, 8),
                             left=((0.45, -0.15, -0.88), (0.05, -0.35, -0.94), (0, -0.1, -1.0)),
                             right=((0.45, -0.10, -0.88), (0.05, -0.30, -0.95), (0, -0.1, -1.0))))
    stagger.key(0.60, **REST)
    stagger.done()

    # The spirit lets go: one last arch, then the empty robe drops and spreads on the water.
    death = clip("death", 0.7, floor=0.0)
    death.key(0.0, **REST)
    death.key(0.10, **pose(hips=(-12, 0, 6), lift=(0, 0.03, 0.05), spine=(-14, 0, 6), chest=(-20, 0, 8), neck=(-14, 0, 0), head=(-30, 8, 0), claws=(-36, -36),
                           left=((0.90, 0.05, 0.25), (0.60, -0.25, 0.75), (0.3, -0.1, 0.95)),
                           right=((0.92, 0.10, 0.10), (0.65, -0.25, 0.70), (0.3, -0.1, 0.95))))
    death.key(0.26, **pose(hips=(6, -4, -4), lift=(0, 0.02, -0.18), spine=(14, -4, 0), chest=(16, -6, -4), neck=(4, 0, 0), head=(-4, -10, 0), claws=(-10, -10),
                           left=((0.88, -0.25, 0.10), (0.60, -0.65, 0.35), (0.3, -0.8, 0.3)),
                           right=((0.88, -0.20, 0.0), (0.62, -0.68, 0.25), (0.3, -0.8, 0.2))))
    flat = dict(hips=(52, -4, -6), spine=(28, -5, 0), chest=(6, -8, -6), neck=(-44, 0, 6), head=(-56, -14, 10))
    death.key(0.44, **pose(**flat, lift=(0, 0.10, -0.555), claws=(-16, -12),
                           left=((0.82, -0.50, -0.34), (0.42, -0.88, -0.20), (0.1, -0.98, -0.04)),
                           right=((0.90, -0.30, -0.34), (0.66, -0.72, -0.20), (0.3, -0.95, -0.04))))
    death.key(0.52, hips={"loc": (0, 0.10, -0.525)}, head=(-49, -14, 10))
    death.key(0.62, hips={"loc": (0, 0.10, -0.555)}, head=(-56, -14, 10))
    death.done()

    # Claws break the surface first, then it hauls itself out.
    reaching = ((0.22, -0.12, 0.97), (0.0, -0.10, 1.0), (0.0, -0.25, 0.95))
    spawn = clip("spawn", 0.9, current=1.6, into=idle)
    spawn.key(0.0, root={"loc": (0, 0, -2.75)}, **pose(hips=(-6, 0, 0), spine=(-8, 0, 0), chest=(-8, 0, 0), neck=(-14, 0, 0), head=(-18, 0, 0),
                                                       claws=(-20, -20), left=reaching, right=reaching))
    spawn.key(0.20, root={"loc": (0, 0, -1.45)})
    spawn.key(0.36, root={"loc": (0, 0, -0.38)}, **pose(hips=(-8, 0, 0), spine=(-10, 0, 0), chest=(-10, 0, 0), neck=(-10, 0, 0), head=(-14, 0, 0),
                                                        claws=(-40, -40),
                                                        left=((0.55, -0.10, 0.83), (0.10, -0.15, 0.98), (0, -0.4, 0.9)),
                                                        right=((0.55, -0.10, 0.83), (0.10, -0.15, 0.98), (0, -0.4, 0.9))))
    spawn.key(0.50, root={"loc": (0, 0, 0.12)}, **pose(hips=(-6, 0, 0), spine=(-6, 0, 0), chest=(-8, 0, 0), neck=(-4, 0, 0), head=(-6, 0, 0), claws=(-36, -36),
                                                       left=((0.94, -0.15, 0.30), (0.62, -0.70, 0.35), (0.2, -0.9, 0.2)),
                                                       right=((0.94, -0.15, 0.30), (0.62, -0.70, 0.35), (0.2, -0.9, 0.2))))
    spawn.key(0.68, root={"loc": (0, 0, -0.05)}, **pose(hips=(8, 0, 0), spine=(6, 0, 0), chest=(8, 0, 0), neck=(-4, 0, 0), head=(-8, 0, 0), claws=(4, 4),
                                                        left=((0.62, 0.05, -0.78), (0.0, -0.72, -0.68), (0, -0.4, -0.9)),
                                                        right=((0.62, 0.05, -0.78), (0.0, -0.72, -0.68), (0, -0.4, -0.9))))
    spawn.key(0.90, root={"loc": (0, 0, 0)}, **REST)
    spawn.done()


# --- Paint ------------------------------------------------------------------------



def waves(angle, height, size=0.105):
    """Rows of overlapping arcs, the old pattern for a calm sea: 1 on a line, 0 between."""
    best = np.zeros_like(angle)
    done = np.zeros(angle.shape, bool)
    # Every row lies on the one above it, so the lowest one that reaches a place is the one to be seen.
    row = np.floor(height / (size * 0.5))
    for k in (-1, 0, 1):
        j = row + k
        shift = (np.mod(j, 2) * 0.5) * size
        x = np.mod(angle - shift + size / 2, size) - size / 2
        far = np.hypot(x, height - j * size * 0.5) / size
        arcs = np.maximum.reduce([smoothstep(np.abs(far - r), 0.055, 0.02) for r in (0.46, 0.31, 0.16)])
        mine = (far < 0.5) & ~done
        best = np.where(mine, arcs, best)
        done |= mine
    return best


def paint(body, parts, path):
    """What water and years have done to it: a robe with a faded pattern of waves, tide marks and torn threads, a mask that has cracked."""
    skin = Skin(body, parts, {FACE: 2.6, ARMS: 1.25, HAIRS: 0.7, WEEDS: 0.7, WOOD: 0.8, INSIDE: 0.1})
    p, z = skin.p, skin.p[:, 2]
    turn = np.arctan2(p[:, 0], -(p[:, 1] - 0.05))
    cloth, hair, weed = skin.part == CLOTH, skin.part == HAIRS, skin.part == WEEDS
    flesh, wood, face = skin.part == ARMS, skin.part == WOOD, skin.part == FACE
    sleeve = cloth & (np.abs(p[:, 0]) > 0.27)

    # Cloth: threads that hang, folds worn pale on their ridges, the pattern where it has not been washed out.
    threads = noise3(p, (150, 150, 16), 1, 2)
    folds = noise3(p, (15, 15, 2.2), 2, 3)
    lit = skin.rgb.sum(-1) > 0.012
    tone = 0.50 + 0.55 * threads + 1.05 * smoothstep(folds, 0.36, 0.72)
    skin.tone(np.where(cloth, tone, 1.0).astype(np.float32))
    worn = smoothstep(noise3(p, 4.5, 3), 0.42, 0.62)
    around_body = turn * 0.27
    lines = waves(around_body, z + 0.012 * (noise3(p, 9, 4) - 0.5)) * worn * smoothstep(z, 0.22, 0.42) * smoothstep(z, 1.34, 1.18)
    skin.lay(np.where(cloth & lit & ~sleeve, 0.62 * lines, 0).astype(np.float32), srgb("#8fb0a6"))
    # Each time the pond fell, it left a line of salt.
    level = z + 0.10 * (noise3(p, 5, 5) - 0.5)
    for height, strength in ((0.66, 0.5), (0.43, 0.75), (0.31, 0.45)):
        line = smoothstep(np.abs(level - height), 0.011, 0.003) + 0.35 * smoothstep(level, height - 0.10, height) * (level < height)
        skin.lay(np.where(cloth, strength * line * smoothstep(noise3(p, 21, 6), 0.3, 0.6), 0).astype(np.float32), srgb("#7f9c94"))
    slime = smoothstep(noise3(p, 6.5, 7), 0.54, 0.70) * smoothstep(z, 0.95, 0.35)
    skin.lay(np.where(cloth, 0.75 * slime, 0).astype(np.float32), srgb("#2c4526"))
    # Torn borders: a dark wet seam, and beyond it the pale ends of threads. Lying cloth shows none, or it would look like snow.
    hanging = cloth & lit & (np.abs(skin.n[:, 2]) < 0.75)
    skin.tone(np.where(cloth, 1 - 0.5 * smoothstep(np.abs(skin.border - 0.011), 0.008, 0.002), 1.0).astype(np.float32))
    ends = smoothstep(skin.border, 0.016 * noise3(p, (120, 120, 9), 8, 1) + 0.001, 0.001)
    skin.lay(np.where(hanging, 0.45 * ends, 0).astype(np.float32), srgb("#6f8f8a"))
    skin.gloss(np.where(cloth, smoothstep(z, 0.62, 0.15), 0).astype(np.float32), 0.45)

    # Hair: wet strands with a cold shine between black ones.
    strands = noise3(p, (170, 170, 7), 9, 2)
    skin.tone(np.where(hair, 0.35 + 2.3 * smoothstep(strands, 0.42, 0.78), 1.0).astype(np.float32))
    skin.lay(np.where(hair, 0.45 * smoothstep(strands, 0.66, 0.80), 0).astype(np.float32), srgb("#5f7d78"))
    skin.tone(np.where(weed, 0.55 + 0.95 * noise3(p, (90, 90, 30), 10, 2), 1.0).astype(np.float32))

    skin.gloss(np.where(hair | weed, 1.0, 0).astype(np.float32), 0.5)

    # Drowned flesh: blotches, and veins that run towards the claws.
    blotch = noise3(p, 17, 11)
    skin.tone(np.where(flesh, 0.62 + 0.80 * blotch, 1.0).astype(np.float32))
    nail = skin.rgb.sum(-1) > 1.15
    veins = smoothstep(ridges(p, (34, 34, 15), 12), 0.88, 0.97)
    skin.lay(np.where(flesh & ~nail, 0.70 * veins, 0).astype(np.float32), srgb("#24423f"))
    grooves = smoothstep(ridges(p, (60, 60, 26), 13), 0.86, 0.96)
    skin.lay(np.where(flesh & nail, 0.55 * grooves, 0).astype(np.float32), srgb("#6d6047"))

    skin.gloss(np.where(flesh, smoothstep(blotch, 0.4, 0.7), 0).astype(np.float32), 0.6)

    # The scabbard has lost most of its lacquer.
    chipped = smoothstep(noise3(p, 30, 14), 0.54, 0.60)
    skin.lay(np.where(wood, 0.85 * chipped, 0).astype(np.float32), srgb("#54463a"))
    skin.lay(np.where(wood, 0.6 * smoothstep(np.abs(noise3(p, 30, 14) - 0.545), 0.022, 0.006), 0).astype(np.float32), srgb("#8a6a4c"))

    # The mask, seen from its own side: cracks like old ivory, two strokes of ink over the brow, tears.
    seat = (Matrix.Translation(MASK) @ Matrix.Rotation(math.radians(MASK_TILT), 4, "X")).inverted()
    m = np.array(seat.to_3x3(), np.float32)
    q = p @ m.T + np.array(seat.translation, np.float32)
    x, up = q[:, 0], q[:, 2]
    bone = face & (skin.rgb.sum(-1) > 0.05)
    skin.tone(np.where(face, 0.96 + 0.26 * noise3(q, (40, 40, 12), 15), 1.0).astype(np.float32))
    _, gap, _ = cells(q + 0.02 * (noise3(q, 22, 16)[:, None] - 0.5), (27, 1, 21), 17)
    crackle = smoothstep(gap, 0.075, 0.012) * smoothstep(noise3(q, 13, 18), 0.40, 0.58)
    skin.lay(np.where(bone, 0.85 * crackle, 0).astype(np.float32), srgb("#3d3527"))
    for side in (1, -1):
        s = x * side
        brow = np.abs(up - (0.084 + 0.52 * (s - 0.028) - 1.9 * (s - 0.03) ** 2)) - 0.0115 * smoothstep(s, 0.022, 0.050) * smoothstep(s, 0.132, 0.085)
        skin.lay(np.where(bone & (s > 0.018) & (s < 0.134), 0.9 * smoothstep(brow, 0.0035, -0.002) * smoothstep(noise3(q, (90, 90, 90), 19, 1), 0.22, 0.42), 0).astype(np.float32), srgb("#1b2a33"))
        for at, width, end in ((0.052, 0.0052, -0.150), (0.071, 0.0036, -0.092), (0.083, 0.0028, -0.128)):
            wander = at + 0.006 * np.sin(up * 34 + at * 90)
            tear = smoothstep(np.abs(s - wander), width, width * 0.35) * smoothstep(up, end, end + 0.05) * (up < 0.018)
            skin.lay(np.where(bone, 0.85 * tear, 0).astype(np.float32), srgb("#20302f"))
    skin.gloss(np.where(bone, 0.8 * smoothstep(noise3(q, 15, 21), 0.35, 0.6), 0).astype(np.float32), 0.55)
    # A ring of ink with a dot on the forehead, the seal that should have held it down.
    mark = np.hypot(x, up - 0.135)
    seal = np.maximum(smoothstep(np.abs(mark - 0.020), 0.0042, 0.0015), smoothstep(mark, 0.0085, 0.0055))
    skin.lay(np.where(bone, 0.80 * seal * smoothstep(noise3(q, 70, 20, 1), 0.25, 0.45), 0).astype(np.float32), srgb("#1b2a33"))
    skin.save(path)


def build(out_dir):
    rng = random.Random(7)
    geo = Geo()
    geo.part = CLOTH
    add_robe(geo, rng)
    geo.part = WOOD
    add_scabbard(geo)
    geo.part = HAIRS
    add_head(geo, rng)
    geo.part = FACE
    add_mask(geo)
    left = left_arm(rng)
    geo.merge(left)
    geo.merge(left.mirrored())

    body = geo.build("husk_body", sharp=64)
    scene.bake_ao([body], distance=0.55, strength=0.7)
    paint(body, geo.parts, os.path.join(out_dir, "husk.webp"))
    bend_shading(
        body.data,
        M_Cloth=lambda p: Vector((0, 0, 0.25 + 0.75 * smooth(1.10, 0.35, p.z))),
        M_Glow=lambda _: Vector((0, 0, 0.9)),
    )
    arm = rig.armature("husk_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "husk.glb"), [arm], animated=True)
