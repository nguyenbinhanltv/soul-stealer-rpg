"""Water Ghost (Ma Da): somebody the pond has kept, who may only leave when another takes the place.

Mostly it is not seen at all. What shows is black hair that spreads over the water, and in
the middle of it a forehead and two eyes. That is what the camera, which looks down from
above, has to read, so the hair on the water is a part of its own: `spread` opens and closes
it like a fan, and ten locks of two bones each let it trail and swirl. The body hangs beneath
it, out of sight, until the long arms come up. It wears the white linen of mourning.
"""

import math
import os
import random

from mathutils import Matrix, Quaternion, Vector, noise

from lib import rig, scene
from lib.geo import TAU, Geo, loft, mix, place, ring, scale_color, speckle, sphere, srgb, tube
from models.husk import SwayClip, add_strip, aim, around, bend_shading, cloth_tone, hang, rotation, smooth, strip

LINEN = srgb("#c9c7b2")
LINEN_WET = srgb("#5d6a66")
BAND = srgb("#ece7d3")
FLESH = srgb("#b4c9c2")
BRUISE = srgb("#4d6470")
NAIL = srgb("#2b2f33")
HAIR = srgb("#0c1116")
HAIR_SHEEN = srgb("#26343f")
VOID = srgb("#030506")
WHITE = (1.0, 1.0, 1.0)

HEAD = Vector((0.0, -0.10, 1.14))
SKULL = Vector((0.112, 0.128, 0.155))
NECK = Vector((0.0, -0.035, 0.99))
SHOULDER = Vector((0.205, 0.01, 0.90))
ELBOW = Vector((0.45, 0.05, 0.56))
WRIST = Vector((0.36, -0.40, 0.36))
PALM = Vector((0.345, -0.50, 0.32))

# Horizontal rings the hair lies on, from the crown to the water: height, centre y, half-width, half-depth, tilt.
TRESSES = (
    (1.296, -0.095, 0.014, 0.014, 0.0),
    (1.280, -0.095, 0.080, 0.086, 0.0),
    (1.215, -0.090, 0.130, 0.146, 0.0),
    (1.090, -0.075, 0.142, 0.160, 0.0),
    (0.950, -0.030, 0.205, 0.170, 0.0),
    (0.760, 0.000, 0.262, 0.205, 0.0),
    (0.500, 0.025, 0.290, 0.240, 0.0),
    (0.250, 0.030, 0.325, 0.290, 0.0),
    (0.020, 0.030, 0.420, 0.400, 0.0),
)
SHROUD = (
    (0.520, 0.045, 0.158, 0.124, 0.0),
    (0.360, 0.045, 0.190, 0.155, 0.0),
    (0.200, 0.045, 0.255, 0.220, 0.0),
    (0.080, 0.045, 0.360, 0.325, 0.0),
    (0.030, 0.045, 0.540, 0.500, 0.0),
    (0.024, 0.045, 0.740, 0.690, 0.0),
)
LOCKS = 10
LOCK_FROM, LOCK_BEND = 0.12, 0.62


# --- Head -----------------------------------------------------------------------------

def bell(*terms):
    return math.exp(-sum(t * t for t in terms))


def features(d):
    """How deep eyes, mouth and cheeks are at a direction from the middle of the head."""
    front = smooth(0.15, 0.6, -d.y)
    side = abs(d.x)
    return (front * bell((side - 0.37) / 0.19, (d.z - 0.10) / 0.17),
            front * bell(d.x / 0.21, (d.z + 0.56) / 0.17),
            front * bell((side - 0.52) / 0.17, (d.z + 0.30) / 0.22))


def skull(d):
    """A face that has been long in the water: hollow eyes and cheeks, and a mouth that hangs open."""
    socket, mouth, cheek = features(d)
    front = smooth(0.15, 0.6, -d.y)
    p = Vector(a * b for a, b in zip(d, SKULL))
    low = smooth(-0.1, -0.95, d.z)
    p.x *= 1 - 0.36 * low - 0.08 * cheek
    p.z *= 1 + 0.16 * low
    p.y += 0.036 * socket + 0.040 * mouth + 0.018 * cheek
    p.y -= front * 0.012 * bell((d.z - 0.33 - 0.10 * abs(d.x)) / 0.10)
    p.y -= front * 0.024 * bell(d.x / 0.10) * smooth(-0.34, -0.18, d.z) * smooth(0.30, -0.10, d.z)
    return HEAD + p


def add_head(geo, rng):
    across, down = 30, 22
    verts, dirs = [], []
    for j in range(down + 1):
        a = math.pi * j / down
        for i in range(across):
            b = TAU * i / across
            d = Vector((math.sin(a) * math.sin(b), -math.sin(a) * math.cos(b), math.cos(a)))
            dirs.append(d)
            verts.append(skull(d))
    faces = [(j * across + i, (j + 1) * across + i, (j + 1) * across + (i + 1) % across, j * across + (i + 1) % across)
             for j in range(down) for i in range(across)]
    start = len(geo.verts)
    geo.add((verts, faces), mat="M_Skin", weight="head", closed=False)
    for i, d in enumerate(dirs, start):
        socket, mouth, cheek = features(d)
        veins = smooth(0.10, 0.30, noise.noise(d * 5.2 + Vector((2.7, 0.4, 5.1))))
        color = mix(FLESH, BRUISE, min(0.85, 0.34 * veins + 0.6 * cheek + 0.5 * smooth(-0.3, -1.0, d.z)))
        color = mix(color, VOID, min(1.0, 1.5 * socket) if socket > 0.22 else socket)
        color = mix(color, VOID, smooth(0.25, 0.6, mouth))
        hairy = max(smooth(-0.32, -0.12, d.y), smooth(0.62, 0.74, d.z))
        geo.colors[i] = mix(color, HAIR, hairy)
    for side in (1, -1):
        d = Vector((side * 0.36, -0.92, 0.10)).normalized()
        geo.add(place(sphere(1.0, 8, 6), skull(d) + Vector((0, -0.004, 0)), (0, side * 14, 0), (0.021, 0.013, 0.012)), WHITE, "M_Glow", "head")
    geo.add(tube([Vector((0, 0.0, 0.90)), NECK, HEAD + Vector((0, 0.03, -0.06))], [0.062, 0.046, 0.050], n=9), scale_color(BRUISE, 0.9), "M_Skin",
            lambda p: rig.blend("neck", "head", (p.z - 1.0) / 0.08))
    add_hair(geo, rng)
    add_band(geo, rng)


def sheen(color, seed):
    """Wet black hair with a cold light along it."""
    streaks = speckle(WHITE, 0.9, 11.0, seed)
    return lambda p: mix(color, HAIR_SHEEN, max(0.0, min(1.0, streaks(p)[0] - 0.62)))


def tress_weight(angle):
    side = "hair_L" if 25 < angle % 360 < 125 else "hair_R" if 235 < angle % 360 < 335 else None

    def weight(p):
        free = smooth(1.12, 0.96, p.z)
        if side:
            return {"head": 1 - free, side: free}
        low = smooth(0.72, 0.52, p.z)
        return {"head": 1 - free, "hair_B": free * (1 - low), "hair_B2": free * low}

    return weight


def add_hair(geo, rng):
    start = len(geo.verts)
    hang(geo, rng, TRESSES, 11, (6.2, 7.9), HAIR, (1.0, -9.0), tress_weight, gap=104, keep=0.55, rows=9, tint=(0.8, 2.2), swing=8)
    hang(geo, rng, TRESSES, 9, (4.4, 7.0), HAIR, (1.0, -9.0), tress_weight, gap=128, keep=0.45, lift=0.016, rows=8, tint=(1.0, 3.4), turn=9, swing=10)
    for i in range(start, len(geo.verts)):
        geo.colors[i] = mix(geo.colors[i], HAIR_SHEEN, 0.25 * smooth(0.1, 0.5, noise.noise(geo.verts[i] * 9)))
    # A few strands have fallen over the face.
    for x, bend, length in ((0.066, 0.034, 0.40), (-0.052, -0.060, 0.46)):
        points = [HEAD + Vector((x + bend * t, -0.066 - 0.056 * min(1, t * 5) - 0.028 * math.sin(math.pi * min(1, t * 1.2)) + 0.05 * t * t, 0.112 - length * t)) for t in (0, 0.2, 0.42, 0.64, 0.84, 1)]
        add_strip(geo, strip(points, (0, -1, 0.1), [0.006, 0.011, 0.012, 0.009, 0.005], 0.3, 0.2, rng=rng), HAIR, "head", fray=0.6)


def add_band(geo, rng):
    """The white band of mourning, knotted at the back, with two long ends."""
    def at(angle, z, out):
        a = math.radians(angle)
        d = Vector((math.sin(a), -math.cos(a), z)).normalized()
        return skull(d) + Vector((d.x, d.y, 0)) * out

    rows = [[at(360 * i / 28, z, out) for i in range(28)] for z, out in ((0.40, 0.006), (0.42, 0.018), (0.62, 0.016), (0.64, 0.004))]
    geo.add(loft(rows, False, False), speckle(BAND, 0.22, 14), "M_Cloth", "head", closed=False)
    knot = HEAD + Vector((0, 0.150, 0.062))
    geo.add(place(sphere(1.0, 8, 6), knot, scale=(0.034, 0.022, 0.026)), BAND, "M_Cloth", "head")
    for side, drop in ((1, 0.62), (-1, 0.78)):
        points = [knot + Vector((side * (0.02 + 0.10 * t), 0.02 + 0.16 * math.sin(1.7 * t), -drop * t * t - 0.05 * t)) for t in (0, 0.18, 0.38, 0.58, 0.8, 1)]
        cloth = strip(points, [(0, 0.5, 1), (0, 0.8, 0.8), (0, 1, 0.5), (0, 1, 0.3), (0, 1, 0.2), (0, 1, 0.2)], [0.022, 0.032, 0.036, 0.036, 0.030], 0.5 * side, 0.12, lined_from=1, rng=rng)
        add_strip(geo, cloth, lambda p: mix(LINEN_WET, BAND, smooth(0.35, 0.8, p.z)), lambda p: rig.blend("hair_B", "head", (p.z - 1.05) / 0.12), fray=0.1)


# --- Hair on the water --------------------------------------------------------------------

def lock_weight(p):
    """Each lock follows its two nearest pairs of bones, the ends more freely than the roots."""
    slot = (math.degrees(math.atan2(p.x, -p.y)) % 360) / (360 / LOCKS)
    a, f = int(slot) % LOCKS, smooth(0, 1, slot % 1)
    far = math.hypot(p.x, p.y)
    root = 1 - smooth(LOCK_FROM, LOCK_FROM + 0.16, far)
    end = smooth(LOCK_BEND - 0.16, LOCK_BEND + 0.16, far)
    out = {"spread": root}
    for name, share in ((a, 1 - f), ((a + 1) % LOCKS, f)):
        out[f"lock_{name}a"] = share * (1 - root) * (1 - end)
        out[f"lock_{name}b"] = share * (1 - root) * end
    return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])


def add_spread(geo, rng):
    """Strands that float round the head, in three layers: many short ones, and fewer the further they reach."""
    for count, reach, width, height in ((22, (0.55, 0.85), 0.066, 0.016), (19, (0.85, 1.25), 0.052, 0.024), (13, (1.2, 1.62), 0.036, 0.031)):
        for i in range(count):
            angle = 360 * (i + rng.uniform(-0.3, 0.3)) / count
            far = rng.uniform(*reach)
            curl, wave, phase = rng.uniform(-26, 26), rng.uniform(4, 11), rng.uniform(0, TAU)
            points = []
            for k in range(9):
                t = k / 8
                r = 0.008 + (far - 0.008) * t
                points.append(around(angle + curl * t * t + wave * t * math.sin(phase + 5.5 * t), (0, 0, height + 0.006 * math.sin(phase + 4 * t)), r, r))
            widths = [width * (0.55 + 0.75 * math.sin(math.pi * min(1, 0.25 + 0.8 * k / 8))) * (1 - 0.35 * k / 8) for k in range(8)]
            tint = scale_color(HAIR, rng.uniform(0.7, 2.2))
            add_strip(geo, strip(points, (0, 0, 1), widths, rng.uniform(-0.5, 0.5), 0.2, 0.16, 0.006, 99, rng), sheen(tint, i + count), lock_weight, fray=0.5)


# --- Body ------------------------------------------------------------------------------------

def body_weight(p):
    if p.z < 0.46:
        return rig.blend("body", "spine", (p.z - 0.24) / 0.16)
    if p.z < 0.80:
        return rig.blend("spine", "chest", (p.z - 0.56) / 0.16)
    return rig.blend("chest", "neck", 0.7 * smooth(0.92, 1.02, p.z))


def add_body(geo, rng):
    torso = ((-0.10, 0.045, 0.200, 0.160), (0.10, 0.045, 0.176, 0.140), (0.30, 0.050, 0.152, 0.118), (0.46, 0.050, 0.146, 0.110), (0.62, 0.036, 0.180, 0.126),
             (0.76, 0.022, 0.212, 0.134), (0.87, 0.010, 0.218, 0.118), (0.94, -0.006, 0.160, 0.092), (0.985, -0.022, 0.084, 0.066))
    rings = [ring((0, y, z), rx, ry, n=18) for z, y, rx, ry in torso]
    wet = speckle(LINEN, 0.30, 7.0, 2.0)

    def linen(p):
        folds = 0.86 + 0.20 * math.sin(math.atan2(p.x, -p.y) * 9 + 3 * noise.noise(p * 4))
        return scale_color(mix(LINEN_WET, wet(p), smooth(0.05, 0.72, p.z)), folds)

    geo.add(loft(rings), linen, weight=body_weight)
    # The collar crosses the wrong way, as it does on the dead.
    for side in (1, -1):
        points = [Vector((side * x, y, z)) for x, y, z in ((0.080, -0.075, 0.965), (0.086, -0.118, 0.84), (0.048, -0.112, 0.70), (-0.020, -0.092, 0.56), (-0.070, -0.076, 0.44))]
        add_strip(geo, strip(points, (0, -1, 0.15), [0.022, 0.030, 0.030, 0.024], camber=0.18, thickness=0.012, lined_from=9), speckle(BAND, 0.2, 8, side), body_weight, fray=0.1)

    def tail(_angle):
        return lambda p: rig.blend("body", "spine", (p.z - 0.30) / 0.2)

    hang(geo, rng, SHROUD, 13, (3.6, 5.0), LINEN, (0.52, -0.06), tail, keep=0.5, rows=7, tint=(0.7, 1.05), swing=9)


# --- Arms ----------------------------------------------------------------------------------------

def left_arm(rng):
    geo = Geo()
    joints = rig.chain([("upper_arm_L", SHOULDER), ("lower_arm_L", ELBOW), ("hand_L", WRIST), (None, PALM)], 0.05)
    upper, lower = ELBOW - SHOULDER, WRIST - ELBOW
    points = [SHOULDER + upper * 0.1, SHOULDER + upper * 0.5, ELBOW - upper * 0.10, ELBOW + Vector((0.006, 0.014, -0.004)), ELBOW + lower * 0.14, ELBOW + lower * 0.42, WRIST - lower * 0.14, WRIST]

    def flesh(p):
        veins = smooth(0.12, 0.34, noise.noise(p * 11 + Vector((7.1, 1.2, 0.3))))
        return mix(FLESH, BRUISE, 0.15 + 0.45 * veins + 0.30 * smooth(0.50, 0.30, p.z))

    geo.add(tube(points, [0.044, 0.036, 0.031, 0.040, 0.032, 0.035, 0.023, 0.025], n=9), flesh, "M_Skin", joints)
    add_hand(geo, flesh)
    add_sleeve(geo, rng, joints)
    return geo


def add_hand(geo, flesh):
    """A narrow palm and fingers half as long again as they ought to be."""
    ahead = (PALM - WRIST).normalized()
    side = Vector((1, 0, 0))
    side = (side - ahead * side.dot(ahead)).normalized()
    under = side.cross(ahead) if side.cross(ahead).z < 0 else ahead.cross(side)
    palm = [ring(WRIST + ahead * a, w, t, n=8, z_axis=ahead, x_axis=side) for a, w, t in
            ((-0.005, 0.026, 0.022), (0.040, 0.042, 0.022), (0.095, 0.052, 0.020), (0.130, 0.046, 0.016))]
    geo.add(loft(palm), flesh, "M_Skin", "hand_L")
    for offset, start, splay, size in ((-0.040, 0.112, -13, 1.02), (-0.014, 0.124, -4, 1.18), (0.014, 0.124, 5, 1.14), (0.039, 0.110, 15, 0.94), (-0.040, 0.036, -46, 0.80)):
        turn = Matrix.Rotation(math.radians(-splay), 3, under)
        out, across = turn @ ahead, turn @ side
        base = WRIST + ahead * start + side * offset
        path = [base + (out * a + under * b) * size for a, b in ((0, 0), (0.060, -0.016), (0.118, -0.008), (0.172, 0.022), (0.206, 0.066))]

        def along(p, base=base, out=out, size=size):
            return (p - base).dot(out) / size

        geo.add(tube(path, [0.0135, 0.0150, 0.0125, 0.0105, 0.0030], n=6, up=across), lambda p: mix(flesh(p), NAIL, smooth(0.150, 0.195, along(p))), "M_Skin",
                lambda p: rig.blend("hand_L", "fingers_L", along(p) / 0.08))


def add_sleeve(geo, rng, joints):
    axis = ELBOW - SHOULDER
    tone = cloth_tone(LINEN, 1.0, -0.2, 5, 0.95)
    rings = [ring(SHOULDER + axis * t, r, r * 0.92, n=12, z_axis=axis) for t, r in ((-0.16, 0.050), (0.02, 0.078), (0.40, 0.076), (0.80, 0.088), (0.95, 0.070))]
    geo.add(loft(rings), tone, weight=lambda p: joints(p) if p.z < 0.84 else rig.blend("upper_arm_L", "chest", (p.z - 0.86) / 0.08))
    for i in range(6):
        angle = 60 * i + rng.uniform(-10, 10)
        out = around(angle, (0, 0, 0), 1, 1)
        top = SHOULDER + axis * 0.60 + out * 0.060
        drop = rng.uniform(0.18, 0.36)
        cuff = top + axis * 0.34
        points = [top, top + out * 0.030 + axis * 0.28, cuff + out * 0.040 + Vector((0, 0, -drop * 0.45)), cuff + out * 0.036 + Vector((0, 0, -drop))]
        add_strip(geo, strip(points, out, [0.044, 0.054, 0.042], rng.choice((-0.8, 0.8)), 0.15, 0.25, 0.012, 1, rng), cloth_tone(LINEN, 0.95, -0.1, i, rng.uniform(0.75, 1.0)),
                  lambda p: rig.blend("sleeve_L", "upper_arm_L", (p.z - 0.58) / 0.12))


# --- Rig --------------------------------------------------------------------------------------------

BODY_HEAD, SPINE, CHEST = Vector((0, 0.045, 0.04)), Vector((0, 0.05, 0.34)), Vector((0, 0.035, 0.62))


def bones():
    out = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("spread", "root", (0, 0, 0), (0, 0, 0.1)),
        ("body", "root", BODY_HEAD, SPINE),
        ("spine", "body", SPINE, CHEST),
        ("chest", "spine", CHEST, (0, 0.0, 0.94)),
        ("neck", "chest", (0, -0.01, 0.94), (0, -0.05, 1.04)),
        ("head", "neck", (0, -0.05, 1.04), (0, -0.09, 1.24)),
        ("hair_B", "head", (0, 0.10, 1.10), (0, 0.20, 0.64)),
        ("hair_B2", "hair_B", (0, 0.20, 0.64), (0, 0.30, 0.16)),
        ("socket_core", "chest", (0, 0.0, 0.76), (0, 0.0, 0.86)),
    ]
    for i in range(LOCKS):
        start, bend, end = (around(i * 360 / LOCKS, (0, 0, 0.02), r, r) for r in (LOCK_FROM, LOCK_BEND, 1.3))
        out += [(f"lock_{i}a", "spread", start, bend), (f"lock_{i}b", f"lock_{i}a", bend, end)]
    for side, name in ((1, "L"), (-1, "R")):
        def flip(p, side=side):
            return Vector((p[0] * side, p[1], p[2]))

        out += [
            (f"hair_{name}", "head", flip((0.150, -0.09, 1.08)), flip((0.230, -0.06, 0.50))),
            (f"upper_arm_{name}", "chest", flip(SHOULDER), flip(ELBOW)),
            (f"sleeve_{name}", f"upper_arm_{name}", flip(ELBOW + Vector((-0.04, 0, 0.06))), flip(ELBOW + Vector((-0.02, 0.02, -0.22)))),
            (f"lower_arm_{name}", f"upper_arm_{name}", flip(ELBOW), flip(WRIST)),
            (f"hand_{name}", f"lower_arm_{name}", flip(WRIST), flip(PALM)),
            (f"fingers_{name}", f"hand_{name}", flip(PALM), flip(PALM + (PALM - WRIST) * 1.6)),
        ]
    return out


# --- Motion ----------------------------------------------------------------------------------------------

LOOSE = {"hair_L": (1.3, 0.5, 0.8, 50), "hair_R": (1.3, 0.5, 0.8, 50), "hair_B": (1.2, 0.5, 0.7, 45), "hair_B2": (1.0, 0.45, 0.6, 55),
         "sleeve_L": (1.7, 0.55, 0.9, 45), "sleeve_R": (1.7, 0.55, 0.9, 45)}

# How far the body sinks until only forehead and eyes are left above the water, and until nothing is.
DEEP = -1.13
GONE = -1.75


def bent(root, middle, end, target):
    """Directions of the two parts of an arm that reaches for a target, bent to the same side as at rest."""
    upper, lower = (middle - root).length, (end - middle).length
    way = target - root
    reach = min(way.length, (upper + lower) * 0.995)
    way.normalize()
    along = (end - root).normalized()
    side = middle - root
    side = (side - along * side.dot(along)).normalized()
    side = (side - way * side.dot(way)).normalized()
    a = (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach)
    joint = way * a + side * math.sqrt(max(0.0, upper ** 2 - a * a))
    return joint, way * reach - joint


def animate(arm):
    def locks(turn=0.0, trail=0.0, swirl=0.0, phase=0.0, bend=0.0):
        """The hair on the water. `trail` draws it backwards, `swirl` lets it sway, `bend` winds it round the middle."""
        out = {}
        for i in range(LOCKS):
            angle = i * 360 / LOCKS
            off = angle - 360 if angle > 180 else angle
            back = math.copysign(180 - abs(off), off) * trail if abs(off) > 1 else 0
            wave = TAU * (phase + i * 0.29)
            out[f"lock_{i}a"] = (0, 0, turn + back + swirl * math.sin(wave))
            out[f"lock_{i}b"] = (0, 0, bend + back * 0.35 + 1.7 * swirl * math.sin(wave - 1.1))
        return out

    def pose(body=(0, 0, 0), at=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), left=None, right=None, palms=(0, -1, -0.3),
             curl=(0, 0), spread=1.0, whirl=0.0, hair=None):
        """A pose of the whole ghost.

        at           moves the body; the hair on the water stays where it is
        left, right  where the wrists are, +X outwards on both sides
        palms        which way the hands point, +X outwards
        curl         how far the (left, right) fingers close
        spread       how wide the hair lies on the water, and `whirl` how far it has turned
        """
        out = dict(body={"rot": body, "loc": at}, spine=spine, chest=chest, neck=neck, head=head,
                   spread={"rot": (0, 0, whirl), "scale": (spread, spread, 1)}, **(hair or locks()))
        carried = Matrix.Translation(Vector(at))
        for at_joint, value in ((BODY_HEAD, body), (SPINE, spine), (CHEST, chest)):
            carried = carried @ Matrix.Translation(at_joint) @ rotation(value).to_4x4() @ Matrix.Translation(-at_joint)
        for sign, name, wrist, close in ((1, "L", left, curl[0]), (-1, "R", right, curl[1])):
            def flip(p, sign=sign):
                return Vector((p[0] * sign, p[1], p[2]))

            shoulder = carried @ flip(SHOULDER)
            target = flip(wrist) if wrist else carried @ flip(WRIST)
            upper, lower = bent(flip(SHOULDER), flip(ELBOW), flip(WRIST), target - shoulder + flip(SHOULDER))
            hand = flip(palms) if wrist else carried.to_3x3() @ flip(PALM - WRIST)
            out = aim(arm, out, **{f"upper_arm_{name}": tuple(upper), f"lower_arm_{name}": tuple(lower), f"hand_{name}": tuple(hand)})
            out[f"fingers_{name}"] = (close, 0, 0)
        return out

    def clip(name, seconds, *keys, **options):
        made = SwayClip(arm, name, seconds, LOOSE, **options)
        for time, given in keys:
            made.key(time, **pose(**given))
        made.done()
        return made

    under = dict(left=(0.42, 0.10, -1.00), right=(0.42, 0.10, -1.00), palms=(0.2, -0.3, -1))
    sunk = dict(at=(0, 0.13, DEEP), neck=(-26, 0, 0), head=(-34, 0, 0), **under)

    # Eyes that watch, and hair that never quite comes to rest.
    clip("idle", 3.0,
         *((t, {**sunk, "at": (0, 0.13, DEEP + 0.018 * math.sin(TAU * t / 3)), "head": (-34, 0, 7 * math.sin(TAU * t / 3 + 1)), "whirl": 5 * math.sin(TAU * t / 3),
                "hair": locks(swirl=9, phase=t / 3)}) for t in (0, 0.5, 1.0, 1.5, 2.0, 2.5)), loop=True)
    # The hair trails behind it like a cloak.
    clip("move", 1.2,
         *((t, {**sunk, "at": (0, 0.06, DEEP - 0.03 + 0.015 * math.sin(TAU * t / 1.2)), "spread": 1.06,
                "hair": locks(trail=0.50, swirl=10, phase=t / 1.2)}) for t in (0, 0.2, 0.4, 0.6, 0.8, 1.0)), loop=True)
    clip("spawn", 0.9,
         (0.0, {**sunk, "at": (0, 0.13, GONE), "spread": 0.05, "whirl": -150, "hair": locks(bend=70)}),
         (0.45, {**sunk, "at": (0, 0.13, -1.38), "spread": 0.85, "whirl": -35, "hair": locks(bend=30, swirl=6)}),
         (0.70, {**sunk, "spread": 1.10, "whirl": 4, "hair": locks(bend=-8, swirl=8, phase=0.8)}),
         (0.90, {**sunk, "at": (0, 0.13, DEEP), "hair": locks(swirl=9)}))

    # The eyes go under, the hair draws together, and fingers come up on both sides of the place it has painted.
    waiting = dict(body=(20, 0, 0), at=(0, -0.30, -1.27), neck=(-10, 0, 0), head=(-20, 0, 0))
    clip("grasp_windup", 0.85,
         (0.0, {**sunk, "hair": locks(swirl=9)}),
         (0.20, {**sunk, "at": (0, 0.10, -1.30), "spread": 0.86, "whirl": 24, "hair": locks(bend=26)}),
         (0.45, {**waiting, "left": (0.52, -0.90, -0.10), "right": (0.52, -0.90, -0.10), "palms": (0.35, -0.10, 1), "curl": (-8, -8), "spread": 0.62, "whirl": 60, "hair": locks(bend=46)}),
         (0.60, {**waiting, "left": (0.56, -0.92, 0.10), "right": (0.56, -0.92, 0.10), "palms": (0.45, -0.05, 1), "curl": (-26, -26), "spread": 0.55, "whirl": 76, "hair": locks(bend=54)}),
         (0.72, {**waiting, "left": (0.57, -0.92, 0.12), "right": (0.57, -0.92, 0.12), "palms": (0.52, -0.05, 1), "curl": (4, -30), "spread": 0.52, "whirl": 84, "hair": locks(bend=58)}),
         (0.85, {**waiting, "left": (0.60, -0.92, 0.16), "right": (0.60, -0.92, 0.16), "palms": (0.62, 0.0, 1), "curl": (-30, -30), "spread": 0.50, "whirl": 90, "hair": locks(bend=60)}))

    # Up it comes, and the hands close.
    caught = dict(left=(0.13, -0.86, 0.26), right=(0.13, -0.86, 0.26), palms=(-0.45, -0.75, 0.15), curl=(62, 62))
    clip("grasp", 0.3,
         (0.0, {**waiting, "left": (0.60, -0.92, 0.16), "right": (0.60, -0.92, 0.16), "palms": (0.62, 0.0, 1), "curl": (-30, -30), "spread": 0.50, "whirl": 90, "hair": locks(bend=60)}),
         (0.08, dict(body=(26, 0, 0), at=(0, -0.06, -0.34), spine=(8, 0, 0), chest=(6, 0, 0), neck=(-20, 0, 0), head=(-22, 0, 0), spread=0.95, whirl=70, hair=locks(bend=-20), **caught)),
         (0.17, dict(body=(24, 0, 0), at=(0, -0.02, -0.10), spine=(10, 0, 0), chest=(8, 0, 0), neck=(-18, 0, 0), head=(-24, 0, 4), spread=0.82, whirl=50, hair=locks(bend=-14), **caught)),
         (0.30, dict(body=(20, 0, 0), at=(0, 0.0, -0.12), spine=(10, 0, 0), chest=(8, 0, 0), neck=(-16, 0, 0), head=(-20, 0, 0), spread=0.74, whirl=40, hair=locks(), **caught)))

    # It has him by the legs. Five pulls, each deeper than the last, and the final one takes everything.
    pulls = [(0.0, dict(body=(20, 0, 0), at=(0, 0.0, -0.12), spine=(10, 0, 0), chest=(8, 0, 0), neck=(-16, 0, 0), head=(-20, 0, 0), spread=0.74, whirl=40, hair=locks(), **caught))]
    for i in range(4):
        t, lean = 0.10 + i * 0.5, 1 if i % 2 else -1
        slack = dict(body=(22, 0, 3 * lean), at=(0, -0.03, -0.14 - 0.03 * i), spine=(10, 0, 0), chest=(8, 0, 4 * lean), neck=(-16, 0, 0), head=(-20, 0, -8 * lean), spread=0.74, whirl=40 - 12 * i, hair=locks(swirl=8, phase=i * 0.5), **caught)
        heave = dict(body=(-2, 0, -4 * lean), at=(0, 0.10, -0.30 - 0.05 * i), spine=(-6, 0, 0), chest=(-6, 0, -6 * lean), neck=(-4, 0, 0), head=(-26, 0, 10 * lean), spread=0.88, whirl=32 - 12 * i, hair=locks(swirl=8, phase=i * 0.5 + 0.25), **caught)
        pulls += [(t, slack), (t + 0.18, heave), (t + 0.30, heave)]
    pulls += [(2.12, dict(body=(26, 0, 0), at=(0, -0.04, -0.12), spine=(12, 0, 0), chest=(10, 0, 0), neck=(-20, 0, 0), head=(-28, 0, 0), spread=0.70, whirl=-14, hair=locks(), **caught)),
              (2.40, dict(body=(-14, 0, 0), at=(0, 0.16, -0.62), spine=(-10, 0, 0), chest=(-8, 0, 0), neck=(-6, 0, 0), head=(-34, 0, 0), spread=1.05, whirl=-24, hair=locks(), **{**caught, "left": (0.15, -0.74, 0.04), "right": (0.15, -0.74, 0.04)}))]
    clip("drag", 2.4, *pulls, current=1.2)

    # Empty hands feel about for what ought to be there. Then it gives up and sinks.
    def groping(turn, left, right, **more):
        return dict(body=(16, 0, 10 * turn), at=(0, 0, -0.06), spine=(8, 0, 6 * turn), chest=(6, 0, 8 * turn), neck=(-12, 0, 8 * turn), head=(-18, 8 * turn, 10 * turn), left=left, right=right,
                    palms=(0.0, -0.9, -0.45), spread=0.78, **more)

    clip("recover", 1.6,
         (0.0, dict(body=(20, 0, 0), at=(0, 0.0, -0.12), spine=(10, 0, 0), chest=(8, 0, 0), neck=(-16, 0, 0), head=(-20, 0, 0), spread=0.74, whirl=40, hair=locks(), **caught)),
         (0.22, groping(0, (0.34, -0.72, 0.34), (0.34, -0.72, 0.34), whirl=34, curl=(-14, -14))),
         (0.50, groping(1, (0.60, -0.55, 0.22), (0.10, -0.78, 0.20), whirl=26, curl=(20, -16), hair=locks(swirl=8, phase=0.2))),
         (0.80, groping(-1, (0.10, -0.80, 0.18), (0.62, -0.52, 0.24), whirl=18, curl=(-16, 20), hair=locks(swirl=8, phase=0.5))),
         (1.08, dict(body=(-4, 0, 0), at=(0, 0.02, 0.0), spine=(-4, 0, 0), chest=(-6, 0, 0), neck=(-8, 0, 0), head=(-34, 0, 0), left=(0.52, -0.40, 0.72), right=(0.52, -0.40, 0.72), palms=(0.3, -0.5, 0.8), curl=(-26, -26), spread=0.80, whirl=10)),
         (1.30, {**sunk, "at": (0, 0.10, -0.62), "left": (0.44, -0.24, 0.02), "right": (0.44, -0.24, 0.02), "palms": (0.2, -0.2, 1), "spread": 0.92, "whirl": 4, "hair": locks(swirl=8)}),
         (1.60, {**sunk, "hair": locks(swirl=9)}))

    # Torn out of the water. It sways with its arms flung wide.
    flung = dict(left=(0.86, -0.02, 0.92), right=(0.86, -0.02, 0.92), palms=(0.8, 0.0, 0.6), curl=(-34, -34))
    limp = dict(left=(0.62, -0.30, 0.20), right=(0.62, -0.30, 0.20), palms=(0.3, -0.5, -0.8), curl=(10, 10))
    clip("stagger", 1.3,
         (0.0, dict(body=(10, 0, 0), at=(0, 0, -0.30), left=(0.3, -0.8, 0.3), right=(0.3, -0.8, 0.3), spread=0.75)),
         (0.09, dict(body=(-24, 0, 0), at=(0, 0.10, 0.10), spine=(-12, 0, 0), chest=(-12, 0, 0), neck=(-8, 0, 0), head=(-30, 0, 0), spread=1.12, whirl=14, hair=locks(bend=-16), **flung)),
         (0.26, dict(body=(-16, 0, 6), at=(0, 0.08, 0.05), spine=(-8, 0, 0), chest=(-8, 0, 0), neck=(6, 0, 0), head=(16, 0, 10), spread=0.95, whirl=10, **flung)),
         (0.50, dict(body=(14, -8, -10), at=(0, 0.02, 0.0), spine=(10, 0, 0), chest=(12, 0, -6), neck=(14, 0, 0), head=(20, 0, -16), spread=0.80, whirl=4, hair=locks(swirl=8), **limp)),
         (0.80, dict(body=(10, 9, 10), at=(0, 0.02, -0.03), spine=(10, 0, 0), chest=(10, 0, 8), neck=(14, 0, 0), head=(22, 0, 16), spread=0.80, whirl=-4, hair=locks(swirl=8, phase=0.4), **limp)),
         (1.08, dict(body=(14, -5, -4), at=(0, 0.02, -0.06), spine=(10, 0, 0), chest=(8, 0, -4), neck=(6, 0, 0), head=(6, 0, -6), spread=0.80, **limp)),
         (1.30, dict(body=(20, 0, 0), at=(0, 0.0, -0.12), spine=(10, 0, 0), chest=(8, 0, 0), neck=(-16, 0, 0), head=(-20, 0, 0), left=(0.34, -0.72, 0.34), right=(0.34, -0.72, 0.34), palms=(0, -0.9, -0.45), spread=0.78)),
         current=1.4)

    # It stretches up out of the pond, as if somebody had taken its hand.
    clip("death", 0.8,
         (0.0, dict(body=(10, 0, 0), at=(0, 0, -0.12), left=(0.34, -0.6, 0.4), right=(0.34, -0.6, 0.4), spread=0.80)),
         (0.12, dict(body=(-20, 0, 0), at=(0, 0.08, 0.06), spine=(-10, 0, 0), chest=(-10, 0, 0), head=(-26, 0, 0), spread=0.95, **flung)),
         (0.42, dict(body=(-6, 0, 0), at=(0, 0.04, 0.10), spine=(-6, 0, 0), chest=(-10, 0, 0), neck=(-12, 0, 0), head=(-40, 0, 0), left=(0.17, -0.20, 1.86), right=(0.34, -0.10, 1.62), palms=(0, -0.15, 1), curl=(-12, 8), spread=0.60, whirl=40, hair=locks(bend=20))),
         (0.80, dict(body=(-3, 0, 0), at=(0, 0.04, 0.14), spine=(-4, 0, 0), chest=(-8, 0, 0), neck=(-14, 0, 0), head=(-44, 0, 0), left=(0.13, -0.18, 1.94), right=(0.32, -0.08, 1.70), palms=(0, -0.1, 1), curl=(-16, 14), spread=0.25, whirl=110, hair=locks(bend=50))))


def build(out_dir):
    rng = random.Random(11)
    geo = Geo()
    add_spread(geo, rng)
    add_body(geo, rng)
    add_head(geo, rng)
    limb = left_arm(rng)
    geo.merge(limb)
    geo.merge(limb.mirrored())

    body = geo.build("mada_body", sharp=55)
    scene.bake_ao([body], distance=0.30, strength=0.55)
    up = Vector((0, -0.15, 0.7))
    bend_shading(body.data, M_Cloth=lambda _: up, M_Glow=lambda _: Vector((0, 0, 0.8)))
    arm = rig.armature("mada_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "mada.glb"), [arm], animated=True)
