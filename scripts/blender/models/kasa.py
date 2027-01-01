"""Paper Umbrella: an old rain umbrella that nobody came back for.

It hops on the one leg that has grown where the handle was. The canopy hangs half
shut round it like a cloak, with one eye staring out of the pale ring and a tongue
lolling from a tear beneath. To attack it throws the canopy open and skims over the
water as a spinning blade, so the ring painted on the paper is what the camera, which
looks down from above, sees best. A fire inside shines through the holes in the paper.
"""

import math
import os
import random

from mathutils import Matrix, Quaternion, Vector

from lib import rig, scene
from lib.geo import TAU, Geo, box, lathe, loft, mix, place, scale_color, speckle, sphere, srgb, tube
from models.husk import SwayClip, add_strip, around, bend_shading, degrees, smooth, strip

PAPER = srgb("#7c2720")
PAPER_DARK = srgb("#3a1214")
RING = srgb("#bfa97e")
LINING = srgb("#2a1512")
STAIN = srgb("#1a0d0c")
CHAR = srgb("#0c0605")
BAMBOO = srgb("#6b4a2a")
LACQUER = srgb("#1c0f10")
ROPE = srgb("#a88a58")
FLESH = srgb("#8fa096")
FLESH_DARK = srgb("#35494a")
TONGUE = srgb("#a8233a")
TONGUE_DARK = srgb("#4c0f1c")
WOOD = srgb("#4a2f1e")
TOOTH = srgb("#e6dcc0")
WHITE = (1.0, 1.0, 1.0)

APEX = 1.72
LENGTH = 0.92
NECK = 0.035
RIBS = 10
STEP = 360 / RIBS
# Degrees between the ribs and the shaft, as modelled. Poses open and close them from here.
REST = 30.0
# Where the pale ring lies along a rib.
RING_AT = (0.40, 0.63)

HIP, KNEE, ANKLE = 0.95, 0.52, 0.115
EYE_AT, EYE = 0.505, 0.122
MOUTH = (0.775, 0.905)


# --- Canopy ---------------------------------------------------------------------

def rib_direction(angle, spread=REST):
    """Unit vector along a rib at `angle` when the ribs stand `spread` degrees off the shaft."""
    a = math.radians(spread)
    return around(angle, (0, 0, -math.cos(a)), math.sin(a), math.sin(a))


def pleat(angle):
    """0 on a rib, 1 half-way between two."""
    return math.sin(math.pi * ((angle / STEP) % 1.0))


def canopy(angle, s, out=0.0):
    """Point on the paper at `angle`, `s` of the way from the crown to the hem, pushed `out` from it."""
    face = smooth(30, 60, abs((angle + 180) % 360 - 180))
    bow = 0.045 * math.sin(math.pi * min(1.0, s))
    sunk = (0.03 + 0.12 * face) * s * LENGTH * pleat(angle)
    a = math.radians(REST)
    r = NECK + s * LENGTH * math.sin(a) + (bow - sunk + out) * math.cos(a)
    z = APEX - s * LENGTH * math.cos(a) + (bow - sunk + out) * math.sin(a)
    return around(angle, (0, 0, z), r, r)


def canopy_weight(angle):
    """The paper hangs between the two ribs beside it."""
    f = (angle / STEP) % 1.0
    i = int(math.floor(angle / STEP + 1e-6)) % RIBS
    f = 0.0 if f > 1 - 1e-6 else f
    return rig.blend(f"rib_{i}", f"rib_{(i + 1) % RIBS}", f)


def in_turn(values):
    """For Geo.add: hands out one value per vertex, in order."""
    left = iter(values)
    return lambda _: next(left)


def hem(panel, f, torn):
    """How far down the paper reaches. It sags between the ribs, and some of it has gone."""
    deep = torn.get(panel, 0.0)
    v = 1 - abs(2 * f - 1)
    return 1.0 - 0.055 * math.sin(math.pi * f) - deep * v ** 1.3


def add_canopy(geo, rng):
    """Oiled paper, dyed with the snake's eye that such umbrellas wear: dark crown, pale ring, dark hem."""
    torn = {1: 0.10, 2: 0.42, 5: 0.30, 6: 0.08, 7: 0.50}
    blots, dust = speckle(WHITE, 1.1, 5, 2), speckle(WHITE, 0.5, 17, 5)
    streak = [rng.uniform(0.75, 1.15) for _ in range(RIBS * 4)]

    def dye(s, column):
        if RING_AT[0] <= s <= RING_AT[1]:
            base = RING
        elif s < RING_AT[0]:
            base = mix(PAPER_DARK, PAPER, smooth(0.05, 0.36, s))
        else:
            base = mix(PAPER, PAPER_DARK, smooth(0.80, 1.0, s))
        return scale_color(base, streak[column % len(streak)])

    a, b = RING_AT
    outer = (0.0, 0.19, a - 0.012, a, b, b + 0.012, 0.80, 1.0)
    inner = (0.05, 0.35, 0.70, 1.0)
    columns = 4
    for levels, lift in ((outer, 0.0), (inner, -0.012)):
        for panel in range(RIBS):
            verts, colors, weights = [], [], []
            for s in levels:
                for c in range(columns + 1):
                    f = c / columns
                    angle = (panel + f) * STEP
                    # Above the ring nothing moves, or a torn panel would drag the pattern up with it.
                    reach = s if s <= b + 0.02 else b + 0.02 + (s - b - 0.02) / (0.98 - b) * (hem(panel, f, torn) - b - 0.02)
                    p = canopy(angle, reach, lift)
                    verts.append(p)
                    tone = dye(s, panel * 4 + min(c, 3)) if lift == 0 else mix(LINING, STAIN, s)
                    colors.append(tuple(x * min(1.12, y) * z for x, y, z in zip(tone, blots(p), dust(p))))
                    weights.append(canopy_weight(angle))
            n = columns + 1
            faces = [(r * n + c, r * n + c + 1, (r + 1) * n + c + 1, (r + 1) * n + c) for r in range(len(levels) - 1) for c in range(columns)]
            # Angles grow towards the left, so seen from outside these run clockwise.
            if lift == 0:
                faces = [f[::-1] for f in faces]
            geo.add((verts, faces), in_turn(colors), "M_Cloth", in_turn(weights), closed=False)


def add_ribs(geo):
    """Bamboo under the paper, with bare tips that stick out of the hem like claws."""
    for i in range(RIBS):
        angle = i * STEP
        points = [canopy(angle, s, -0.020) for s in (0.02, 0.25, 0.5, 0.75, 0.94)] + [canopy(angle, 1.10, -0.004)]
        geo.add(tube(points, (0.009, 0.010, 0.011, 0.012, 0.013, 0.003), n=5), speckle(BAMBOO, 0.5, 20, i), "M_Wood", f"rib_{i}")


def patch(outline, angle, s, tall):
    """Points of a flat outline laid on the paper around a spot. x is metres sideways and y metres downwards."""
    r = NECK + s * LENGTH * math.sin(math.radians(REST))
    return [(angle + math.degrees(x / r), s + y * tall) for x, y in outline]


def add_holes(geo, rng):
    """Burnt through from inside: ragged holes that let the fire out, each in a scorched rim."""
    spots = ((52, 0.70, 0.050), (92, 0.27, 0.034), (128, 0.52, 0.058), (166, 0.76, 0.044), (200, 0.34, 0.040),
             (236, 0.55, 0.050), (270, 0.24, 0.030), (306, 0.74, 0.056), (318, 0.32, 0.030), (30, 0.26, 0.028), (182, 0.56, 0.030))
    for angle, s, size in spots:
        ragged = [rng.uniform(0.62, 1.2) for _ in range(8)]
        for grow, out, color, mat in ((1.55, 0.004, CHAR, "M_Cloth"), (1.0, 0.009, WHITE, "M_Glow")):
            flat = [(math.cos(TAU * i / 8) * size * k * grow, math.sin(TAU * i / 8) * size * k * grow) for i, k in enumerate(ragged)]
            at = patch(flat, angle, s, 1 / LENGTH)
            verts = [canopy(a, t, out) for a, t in at] + [canopy(angle, s, out)]
            # Outlines run with x to the left and y down, which is counter-clockwise from outside.
            faces = [(i, (i + 1) % 8, 8) for i in range(8)]
            geo.add((verts, [f[::-1] for f in faces]), color, mat, in_turn([canopy_weight(a) for a, _ in at] + [canopy_weight(angle)]), closed=False)


def add_crown(geo):
    """The paper cap over the joint of the ribs, tied down with cord."""
    cap = [(0.150, APEX - 0.150), (0.158, APEX - 0.140), (0.118, APEX - 0.045), (0.062, APEX + 0.020), (0.056, APEX + 0.045),
           (0.074, APEX + 0.095), (0.050, APEX + 0.130), (0.0, APEX + 0.110)]
    verts, faces = lathe(cap, 20, False, False)
    pleated = [Vector((v.x * k, v.y * k, v.z)) for v, k in ((v, 1 + 0.07 * math.cos(10 * math.atan2(v.y, v.x))) for v in verts)]
    geo.add((pleated, faces), speckle(LACQUER, 0.5, 16), "M_Cloth", "spin", closed=False)
    for z, r in ((APEX + 0.026, 0.066), (APEX + 0.044, 0.064)):
        loop = [around(360 * i / 12, (0, 0, z), r, r) for i in range(13)]
        geo.add(tube(loop, 0.012, n=5, up=(0, 0, 1), cap=False), speckle(ROPE, 0.5, 40), "M_Straw", "spin", closed=False)


# --- Face -------------------------------------------------------------------------

def eye_frame():
    """Matrix that puts a shape made around the origin, looking along +Z, on the front of the canopy."""
    a = math.radians(REST)
    out = Vector((0, -math.cos(a), math.sin(a)))
    left = Vector((1, 0, 0))
    up = out.cross(left)
    return Matrix.Translation(canopy(0, EYE_AT, 0.0)) @ Matrix((left, up, out)).transposed().to_4x4()


def seated(shape, frame):
    return [frame @ v for v in shape[0]], shape[1]


def dome(radius, height, n=20, rows=4, base=0.0):
    profile = [(radius * math.cos(math.pi / 2 * i / rows), base + height * math.sin(math.pi / 2 * i / rows)) for i in range(rows)]
    return lathe([*profile, (0, base + height)], n, False, False)


def add_eye(geo):
    frame = eye_frame()
    socket = [(EYE * 1.34, -0.020), (EYE * 1.26, 0.012), (EYE * 1.12, 0.028), (EYE * 1.0, 0.024), (EYE * 0.94, 0.0)]
    verts, faces = lathe(socket, 26, False, False)
    # Scorched into the paper, so its outer edge is anything but round.
    ragged = [1 + 0.13 * math.sin(i * 2.4) * math.cos(i * 1.1) for i in range(26)]
    verts = [Vector((v.x * ragged[i % 26], v.y * ragged[i % 26], v.z)) if i < 52 else v for i, v in enumerate(verts)]
    geo.add(seated((verts, faces), frame), speckle(CHAR, 0.6, 30), "M_Cloth", "eye", closed=False)
    # Where on the iris it lies, along the slit and across it, as on the toad.
    flat = frame.inverted()
    geo.add(seated(dome(EYE, 0.062, 22), frame), lambda p: (0.5 + 0.5 * (flat @ p).y / EYE, 0.5 + 0.5 * (flat @ p).x / EYE, 0.0), "M_Glow", "eye", closed=False)
    # A slit that has narrowed with hate, on a bone of its own so that it can roll.
    slit = [(0.0, 0.082), (0.026, 0.046), (0.034, 0.0), (0.026, -0.046), (0.0, -0.082), (-0.026, -0.046), (-0.034, 0.0), (-0.026, 0.046)]

    def on_ball(x, y, out):
        return Vector((x, y, 0.062 * math.sqrt(max(0.0, 1 - (x * x + y * y) / EYE ** 2)) + out))

    verts = [on_ball(x, y, 0.005) for x, y in slit] + [on_ball(0, 0, 0.007)]
    geo.add(seated((verts, [(i + 1 if i < 7 else 0, i, 8) for i in range(8)]), frame), CHAR, "M_Cloth", "pupil", closed=False)
    add_lids(geo, frame)


def add_lids(geo, frame):
    """Paper lids. The upper one hangs over the eye and slants, so it always looks angry."""
    for name, top, span, slant in (("lid", 1, 62, 17), ("lid_low", -1, 38, -8)):
        rows = []
        for k in range(5):
            lift = math.radians(4 + span * k / 4)
            row = []
            for i in range(13):
                a = math.pi * i / 12
                p = Vector((math.cos(a), math.sin(a) * math.cos(lift), math.sin(a) * math.sin(lift)))
                row.append(Vector((p.x * EYE * 1.12, top * p.y * EYE * 1.12, p.z * 0.086 + 0.004)))
            rows.append(row)
        verts, faces = loft(rows, closed=False)
        turn = Matrix.Rotation(math.radians(slant), 4, "Z")
        verts = [turn @ v for v in verts]
        if top > 0:
            faces = [f[::-1] for f in faces]
        geo.add(seated((verts, faces), frame), speckle(mix(PAPER, PAPER_DARK, 0.45), 0.6, 26), "M_Cloth", name, closed=False)


def add_mouth(geo):
    """A tear under the eye, with splinters of rib for teeth."""
    top, low = MOUTH
    upper = [(-0.165, 0.030), (-0.120, 0.004), (-0.085, 0.022), (-0.045, -0.004), (0.0, 0.014), (0.050, -0.006), (0.090, 0.020), (0.130, 0.002), (0.168, 0.034)]
    lower = [(0.125, 0.092), (0.080, 0.112), (0.035, 0.126), (-0.020, 0.120), (-0.070, 0.114), (-0.118, 0.088)]
    middle = (top + low) / 2
    r = NECK + middle * LENGTH * math.sin(math.radians(REST))
    flat = [(math.degrees(x / r), top + y / LENGTH) for x, y in (*upper, *lower)]
    verts = [canopy(a, s, 0.006) for a, s in flat] + [canopy(0, middle, 0.002)]
    n = len(flat)
    geo.add((verts, [((i + 1) % n, i, n) for i in range(n)]), CHAR, "M_Cloth", in_turn([canopy_weight(a) for a, _ in flat] + [canopy_weight(0)]), closed=False)
    for x, down, long in ((-0.112, 0.012, 0.040), (-0.066, 0.014, 0.052), (0.072, 0.014, 0.056), (0.112, 0.014, 0.038), (-0.095, 0.100, -0.036), (0.102, 0.100, -0.042)):
        a = math.degrees(x / r)
        s = top + down / LENGTH
        base = canopy(a, s, 0.010)
        tip = canopy(a, s + long / LENGTH, 0.026)
        geo.add(tube([base, base.lerp(tip, 0.5) + Vector((0, -0.004, 0)), tip], (0.013, 0.010, 0.001), n=5), TOOTH, "M_Stone", canopy_weight(a))


def tongue_path():
    root = canopy(0, 0.84, 0.0)
    return [root, root + Vector((0.006, -0.085, -0.030)), root + Vector((0.016, -0.125, -0.165)), root + Vector((0.030, -0.120, -0.330)),
            root + Vector((0.020, -0.135, -0.480)), root + Vector((-0.006, -0.190, -0.560))]


def add_tongue(geo):
    points = tongue_path()
    fine = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = (points[max(0, min(len(points) - 1, i + k))] for k in (-1, 0, 1, 2))
        for f in (0.0, 0.5):
            fine.append(0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    fine.append(points[-1])
    widths = [0.050, 0.058, 0.062, 0.060, 0.062, 0.064, 0.066, 0.066, 0.060, 0.040, 0.012]
    low, high = points[-1].z, points[0].z

    def tone(p):
        return mix(TONGUE, TONGUE_DARK, 0.75 * smooth(high - 0.12, high, p.z) + 0.15 * smooth(low + 0.1, low, p.z))

    joints = [("tongue_a", points[0]), ("tongue_b", points[2]), ("tongue_c", points[3]), (None, points[5])]
    geo.add(tube(fine, widths, n=8, flatten=0.30, up=(1, 0, 0)), speckle(tone, 0.25, 30), "M_Skin", rig.chain(joints, 0.08))


# --- Rags, shaft and leg ---------------------------------------------------------

RAGS = ((70, 0.30), (142, 0.38), (214, 0.32), (286, 0.40))


def rag_path(i):
    angle, drop = RAGS[i]
    top = canopy(angle, 0.95, -0.004)
    return top, top + around(angle, (0, 0, -drop * 0.5), 0.030, 0.030), top + around(angle + 20, (0, 0, -drop), 0.024, 0.024)


def add_rags(geo, rng):
    """Shreds of the paper that came off the hem and still hang by a thread."""
    for i, (angle, drop) in enumerate(RAGS):
        top, middle, end = rag_path(i)
        points = [top.lerp(middle, k / 2) for k in range(2)] + [middle.lerp(end, k / 3) for k in range(4)]
        out = around(angle, (0, 0, 0.15), 1, 1)
        widths = [0.055, 0.060, 0.052, 0.040, 0.026, 0.0]
        dye = speckle(scale_color(PAPER if i % 2 else PAPER_DARK, rng.uniform(0.9, 1.2)), 0.5, 14, i)
        add_strip(geo, strip(points, out, widths, rng.choice((-0.8, 0.8)), 0.2, 0.28, 0.010, 0, rng), dye, f"rag_{i}")


def add_shaft(geo):
    z = [APEX - 0.05, 1.45, 1.44, 1.43, 1.20, 1.19, 1.18, HIP - 0.02]
    radii = [0.017, 0.017, 0.023, 0.017, 0.017, 0.023, 0.017, 0.017]
    geo.add(tube([(0, 0, h) for h in z], radii, n=8), speckle(BAMBOO, 0.4, 14), "M_Wood", "body")


def leg_weight(p):
    if p.z > KNEE:
        return rig.blend("thigh", "body", (p.z - (HIP - 0.06)) / 0.10) if p.z > HIP - 0.08 else rig.blend("shin", "thigh", 0.5 + (p.z - KNEE) / 0.12)
    if p.z < ANKLE + 0.05:
        return rig.blend("foot", "shin", 0.5 + (p.z - ANKLE) / 0.07)
    return rig.blend("shin", "thigh", 0.5 + (p.z - KNEE) / 0.12)


def add_leg(geo, rng):
    """Thin, drowned and hard as wood, bound at the shin."""
    heights = (HIP + 0.02, 0.86, 0.74, 0.62, 0.555, KNEE, 0.485, 0.43, 0.34, 0.24, 0.165, ANKLE, 0.092)
    radii = (0.030, 0.056, 0.060, 0.050, 0.046, 0.049, 0.043, 0.050, 0.049, 0.036, 0.029, 0.034, 0.032)
    calf = [0, 0, 0.002, 0, -0.004, -0.010, -0.002, 0.012, 0.016, 0.008, 0, 0, 0]

    def tone(p):
        return mix(FLESH, FLESH_DARK, smooth(0.62, 0.95, p.z) + 0.35 * smooth(0.25, 0.08, p.z))

    geo.add(tube([(0, y, z) for z, y in zip(heights, calf)], radii, n=9), speckle(tone, 0.4, 11), "M_Skin", leg_weight)
    for i in range(5):
        z = 0.205 + i * 0.030
        r = 0.040 + 0.0035 * i
        loop = [around(360 * k / 10, (0, 0.006 + 0.002 * i, z + 0.012 * math.sin(TAU * k / 10 + i)), r, r) for k in range(11)]
        geo.add(tube(loop, 0.011, n=5, up=(0, 0, 1), cap=False), speckle(scale_color(ROPE, 0.55), 0.5, 40, i), "M_Straw", "shin", closed=False)
    # The foot, long and flat, with toes that grip the thong.
    foot = [((0, 0.050, 0.088), 0.034), ((0, 0.005, 0.098), 0.040), ((0, -0.060, 0.088), 0.042), ((0, -0.112, 0.078), 0.040)]
    geo.add(tube([p for p, _ in foot], [r for _, r in foot], n=8, flatten=0.72, up=(1, 0, 0)), speckle(FLESH, 0.3, 14), "M_Skin", "foot")
    for i in range(5):
        x = (i - 2) * 0.0175
        size = 0.0135 if i != 1 else 0.018
        geo.add(place(sphere(size, 7, 5, (1, 1.5, 0.9)), (x, -0.150 + 0.006 * abs(i - 1.5), 0.074)), scale_color(FLESH, 0.9), "M_Skin", "foot")


def add_clog(geo):
    """A high clog, the only one of its pair."""
    grain = speckle(WOOD, 0.5, 18)
    geo.add(place(box((0.150, 0.330, 0.026), 0.007), (0, -0.045, 0.049)), grain, "M_Wood", "foot")
    for y in (-0.105, 0.030):
        geo.add(place(box((0.140, 0.034, 0.044), 0.005), (0, y, 0.018)), scale_color(WOOD, 0.75), "M_Wood", "foot")
    for side in (-1, 1):
        thong = [Vector(p) for p in ((0, -0.135, 0.064), (side * 0.028, -0.095, 0.120), (side * 0.060, -0.030, 0.108), (side * 0.066, 0.030, 0.062))]
        geo.add(tube(thong, (0.009, 0.013, 0.013, 0.009), n=6), PAPER, "M_Cloth", "foot")


# --- Rig ------------------------------------------------------------------------------

def bones():
    eye = canopy(0, EYE_AT, 0.0)
    out = eye + (eye_frame().to_3x3() @ Vector((0, 0, 0.12)))
    path = tongue_path()
    made = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("stand", "root", (0, 0, 0.02), (0, 0, 0.22)),
        ("body", "stand", (0, 0, HIP), (0, 0, HIP + 0.3)),
        ("thigh", "body", (0, 0, HIP), (0, 0, KNEE)),
        ("shin", "thigh", (0, 0, KNEE), (0, 0, ANKLE)),
        ("foot", "shin", (0, 0, ANKLE), (0, -0.15, 0.06)),
        ("spin", "body", (0, 0, APEX - 0.35), (0, 0, APEX)),
        ("socket_core", "body", (0, 0, 1.30), (0, 0, 1.40)),
    ]
    for i in range(RIBS):
        made.append((f"rib_{i}", "spin", (0, 0, APEX), Vector((0, 0, APEX)) + rib_direction(i * STEP) * LENGTH))
    made += [
        ("eye", "rib_0", eye, out),
        ("pupil", "eye", eye, out),
        ("lid", "eye", eye, out),
        ("lid_low", "eye", eye, out),
        ("tongue_a", "rib_0", path[0], path[2]),
        ("tongue_b", "tongue_a", path[2], path[3]),
        ("tongue_c", "tongue_b", path[3], path[5]),
    ]
    for i, (angle, _) in enumerate(RAGS):
        top, _, end = rag_path(i)
        made.append((f"rag_{i}", f"rib_{round(angle / STEP) % RIBS}", top, end))
    return made


# --- Motion -----------------------------------------------------------------------------

LOOSE = {"tongue_a": (1.9, 0.30, 0.8, 75), "tongue_b": (1.6, 0.28, 0.7, 80), "tongue_c": (1.5, 0.26, 0.5, 85)}
LOOSE |= {f"rag_{i}": (1.5, 0.30, 0.8, 85) for i in range(len(RAGS))}

THIGH, SHIN = HIP - KNEE, KNEE - ANKLE
AXIS = Vector((0, -math.cos(math.radians(REST)), math.sin(math.radians(REST))))


def about(axis, angle):
    return degrees(Quaternion(axis, math.radians(angle)))


def animate(arm):
    def clip(name, seconds, **options):
        return SwayClip(arm, name, seconds, LOOSE, **options)

    def pose(spread=32, skew=(0, 0), tilt=(0, 0, 0), at=(0, 0, 0), knee=14, swing=0, lean=(0, 0, 0), spin=0, look=(0, 0), lid=0, low=0):
        """A pose of the whole umbrella.

        spread   degrees between the ribs and the shaft
        skew     (towards an angle, by how much) the canopy opens further on one side than on the other
        tilt     turns the body about the hip; lean turns everything about the clog
        at       moves the body, on top of what bending the knee does
        knee     how far the leg is bent, and swing how far it reaches forward
        spin     turns the canopy about its shaft
        look     (left, up) turn of the pupil; lid and low close the lids
        """
        bend = math.radians(knee)
        drop = (THIGH + SHIN) * (1 - math.cos(bend))
        out = dict(stand=lean, body={"rot": tilt, "loc": (at[0], at[1], at[2] - drop)},
                   thigh=(-knee - swing, 0, 0), shin=(2 * knee * 1.03, 0, 0), foot=(-knee + swing - tilt[0], 0, 0), spin=(0, 0, spin),
                   pupil=degrees(Quaternion((0, 0, 1), math.radians(look[0])) @ Quaternion((1, 0, 0), math.radians(-look[1]))),
                   lid=(lid, 0, 0), lid_low=(-low, 0, 0))
        side, more = skew
        for i in range(RIBS):
            wide = spread + more * math.cos(math.radians(i * STEP - side))
            rest, want = rib_direction(i * STEP), rib_direction(i * STEP, wide)
            out[f"rib_{i}"] = degrees(rest.rotation_difference(want))
        return out

    REST_POSE = pose()

    idle = clip("idle", 2.0, loop=True, current=1.4)
    idle.key(0.0, **REST_POSE)
    idle.key(0.5, **pose(35, (90, 3), (3, 4, 6), (0, 0, 0.012), 10, look=(12, 0)))
    idle.key(1.0, **pose(30, (0, 0), (5, 0, 0), knee=20, look=(8, -6)))
    idle.key(1.30, **pose(32, (180, 2), (2, -3, -5), knee=16, look=(-12, 0)))
    idle.key(1.38, **pose(32, (180, 2), (2, -3, -5), knee=16, look=(-12, 0), lid=52, low=22))
    idle.key(1.46, **pose(33, (270, 3), (2, -4, -6), knee=15, look=(-12, 2)))
    idle.done()

    # One hop. The clog meets the water ahead of the body and leaves it behind.
    move = clip("move", 0.62, loop=True, wind=(0, 3.4, 0), current=1.0)
    move.key(0.0, **pose(40, (0, 0), (10, 0, 0), (0, 0, 0.03), 8, 22))
    move.key(0.09, **pose(22, (0, 0), (16, 0, -3), (0, 0, -0.02), 40, 4))
    move.key(0.19, **pose(27, (0, 0), (18, 0, 0), (0, 0, 0.01), 12, -24))
    move.key(0.34, **pose(46, (0, 0), (6, 0, 4), (0, 0, 0.36), 34, -8))
    move.key(0.48, **pose(52, (0, 0), (2, 0, 2), (0, 0, 0.26), 26, 16))
    move.done()

    # Shuts tight and squats, then bursts open and begins to turn.
    windup = clip("rush_windup", 0.9, current=1.0)
    windup.key(0.0, **REST_POSE)
    windup.key(0.16, **pose(13, (0, 0), (-10, 0, 0), knee=48, lid=-26, low=-14))
    windup.key(0.24, **pose(11, (0, 0), (-12, 3, 5), knee=52, lid=-28, low=-14))
    windup.key(0.32, **pose(11, (0, 0), (-12, -3, -5), knee=52, lid=-28, low=-14))
    windup.key(0.40, **pose(82, (0, 0), (-4, 0, 0), (0, 0, 0.16), 8, lid=-28, low=-14))
    windup.key(0.48, **pose(70, (0, 0), (6, 0, 0), (0, 0, 0.02), 26, spin=24, lid=-26, low=-14))
    for t, turned in ((0.56, 62), (0.64, 128), (0.71, 214), (0.77, 304), (0.82, 394), (0.86, 480), (0.90, 576)):
        part = (t - 0.48) / 0.42
        windup.key(t, **pose(70 + 6 * part, (0, 0), (6 + 10 * part, 0, 0), (0, 0, -0.10 * part), 26 + 30 * part, 24 * part, spin=turned, lid=-26, low=-14))
    windup.done()

    # Skims along with its leg tucked up, a little lower at the front.
    rush = clip("rush", 0.6, wind=(0, 3.0, 0), after=windup)
    turns = 24
    for i in range(turns + 1):
        part = i / turns
        dip = math.sin(math.pi * min(1.0, part * 1.6 + 0.2))
        settle = smooth(0.8, 1.0, part)
        rush.key(0.6 * part, **pose(76 + 4 * dip, (0, 0), (16 + 4 * dip - 10 * settle, 4 * math.sin(TAU * 2 * part), 0), (0, 0, -0.10 - 0.16 * dip), 56 + 14 * dip, 24 + 26 * dip,
                                    spin=576 + 84 * i, lid=-26, low=-14))
    rush.done()

    # Comes down reeling, its eye rolling, the canopy hanging open on one side.
    daze = clip("recover", 1.2, after=rush, into=idle, current=1.0)
    began = 576 + 84 * turns
    whole = 360 * math.ceil((began + 420) / 360)
    for i in range(13):
        part = i / 12
        out = 1 - (1 - min(1.0, part / 0.5)) ** 2.2
        wobble = (1 - part) ** 0.7
        a = TAU * 2.2 * part
        daze.key(1.2 * part, **pose(76 - 44 * smooth(0.0, 0.42, part) + 10 * math.sin(a * 1.3) * wobble, (180 * part * 3, 16 * wobble * min(1, part * 4)),
                                    (6 * (1 - part) + 16 * wobble * math.sin(a), 16 * wobble * math.cos(a), 0), (0, 0, -0.10 * (1 - min(1, part * 4))),
                                    14 + 42 * (1 - smooth(0.0, 0.25, part)) + 10 * wobble * math.sin(a * 2) ** 2, 24 * (1 - smooth(0.0, 0.2, part)),
                                    (5 * wobble * math.cos(a), 5 * wobble * math.sin(a), 0), spin=began + (whole - began) * out,
                                    look=(0, 0), lid=26 * smooth(0.05, 0.3, part) * (1 - smooth(0.8, 1.0, part)), low=8 * wobble))
    for i in range(15):
        part = i / 14
        a, size = TAU * 2.5 * part, 26 * math.sin(math.pi * part) ** 0.5
        daze.key(1.2 * part, pupil=degrees(Quaternion((0, 0, 1), math.radians(size * math.cos(a))) @ Quaternion((1, 0, 0), math.radians(size * math.sin(a)))))
    daze.done()

    hurt = clip("hurt", 0.25, current=1.0, into=idle)
    hurt.key(0.0, **REST_POSE)
    hurt.key(0.05, **pose(50, (180, 14), (-24, 8, 10), (0, 0.06, 0.02), 24, lid=40, low=26))
    hurt.key(0.13, **pose(22, (0, 0), (8, -4, -4), knee=26, lid=20, low=10))
    hurt.key(0.25, **REST_POSE)
    hurt.done()

    stagger = clip("stagger", 0.6, current=1.0, into=idle)
    stagger.key(0.0, **REST_POSE)
    stagger.key(0.07, **pose(62, (180, 18), (-30, 12, 20), (0, 0.10, 0.05), 20, 20, lid=50, low=30))
    stagger.key(0.22, **pose(24, (90, 10), (18, -20, -12), (0, 0.02, -0.02), 46, lean=(0, 7, 0), look=(20, -10), lid=20))
    stagger.key(0.38, **pose(42, (270, 10), (-10, 14, 8), (0, 0, 0.02), 18, lean=(0, -5, 0), look=(-20, 10), lid=12))
    stagger.key(0.50, **pose(28, (0, 0), (5, -5, -3), knee=22))
    stagger.key(0.60, **REST_POSE)
    stagger.done()

    # Turned inside out, as the wind does to umbrellas, and over it goes.
    death = clip("death", 0.7, floor=0.02)
    death.key(0.0, **REST_POSE)
    death.key(0.08, **pose(84, (180, 10), (-18, 0, 0), (0, 0.04, 0.10), 10, lid=-26, low=-14))
    death.key(0.18, **pose(128, (0, 6), (-8, 8, 20), (0, 0.02, 0.08), 12, spin=30, lid=-28, low=-14))
    death.key(0.30, **pose(120, (90, 12), (6, 18, 34), (0, 0, -0.06), 40, spin=60, lean=(0, 24, 0), look=(0, 22), lid=-10))
    death.key(0.46, **pose(112, (90, 22), (4, 26, 40), (0, 0, -0.10), 44, spin=78, lean=(0, 66, 0), look=(0, 26), lid=20))
    death.key(0.55, **pose(100, (90, 20), (4, 22, 40), (0, 0, -0.08), 40, spin=80, lean=(0, 61, 0), look=(0, 26), lid=44, low=10))
    death.key(0.66, **pose(106, (90, 24), (4, 27, 40), (0, 0, -0.10), 44, spin=80, lean=(0, 66, 0), look=(0, 26), lid=60, low=24))
    death.done()

    # Drills up out of the pond, shut, and shakes the water off.
    spawn = clip("spawn", 0.9, current=1.0, into=idle)
    spawn.key(0.0, root={"loc": (0, 0, -2.2), "rot": (0, 0, -200)}, **pose(9, knee=2, lid=60, low=26))
    spawn.key(0.22, root={"loc": (0, 0, -1.1), "rot": (0, 0, -120)}, **pose(9, knee=2, lid=60, low=26))
    spawn.key(0.42, root={"loc": (0, 0, 0.22), "rot": (0, 0, -40)}, **pose(12, knee=4, lid=60, low=26))
    spawn.key(0.54, root={"loc": (0, 0, 0.0), "rot": (0, 0, -10)}, **pose(66, knee=42, lid=-20, low=-10))
    spawn.key(0.64, root={"loc": (0, 0, 0.0), "rot": (0, 0, 0)}, **pose(26, (0, 0), (0, 8, 14), knee=8))
    spawn.key(0.74, root={"loc": (0, 0, 0.0), "rot": (0, 0, 0)}, **pose(38, (0, 0), (0, -6, -10), knee=18))
    spawn.key(0.90, root={"loc": (0, 0, 0), "rot": (0, 0, 0)}, **REST_POSE)
    spawn.done()


def bend_cloth(p):
    """Turned towards the sky, or the light on silhouettes would bleach the paper; but not so far that the pleats vanish."""
    return Vector((0, 0, 0.55))


def build(out_dir):
    rng = random.Random(23)
    geo = Geo()
    add_canopy(geo, rng)
    add_ribs(geo)
    add_holes(geo, rng)
    add_crown(geo)
    add_eye(geo)
    add_mouth(geo)
    add_tongue(geo)
    add_rags(geo, rng)
    add_shaft(geo)
    add_leg(geo, rng)
    add_clog(geo)

    body = geo.build("kasa_body", sharp=46)
    scene.bake_ao([body], distance=0.30, strength=0.55, floor=0.0)
    bend_shading(body.data, M_Cloth=bend_cloth, M_Glow=lambda _: Vector((0, 0, 0.8)))
    arm = rig.armature("kasa_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "kasa.glb"), [arm], animated=True)
