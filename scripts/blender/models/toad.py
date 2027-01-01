"""Moon Toad (Thiềm Thừ): the three-legged toad that swallowed the moon, and now swallows souls.

It has the skin of the bronze toads on the rims of Đông Sơn drums, brown metal gone green
in the creases. On its back it carries the seven stars of the Plough. They are what the
camera, which looks down from above, sees best, and the game lights one of them for every
soul in its belly. Three parts are left to the game: `belly` swells, `star_1` to `star_7`
grow, and `tongue_mid` and `tongue_tip` go wherever the tongue does.
"""

import math
import os
import random

from mathutils import Matrix, Quaternion, Vector, noise

from lib import rig, scene
from lib.geo import TAU, Geo, ico, lathe, loft, mix, place, scale_color, sphere, srgb, tube
from models.husk import aim, bend_shading, smooth

BRONZE = srgb("#75572e")
BRONZE_DARK = srgb("#1f1a12")
VERDIGRIS = srgb("#2f6f5c")
PALE = srgb("#b89c66")
PALE_DARK = srgb("#54452c")
MAW = srgb("#4a0f16")
TONGUE = srgb("#c23a44")
PUPIL = srgb("#070506")
CORD = srgb("#8c2f28")
COIN = srgb("#b08a4a")
WHITE = (1.0, 1.0, 1.0)

SEGMENTS = 28
BODY = Vector((0.0, 0.10, 0.46))
JAW = Vector((0.0, -0.34, 0.57))
TONGUE_ROOT = Vector((0.0, -0.44, 0.578))
TONGUE_MID = Vector((0.0, -0.60, 0.578))
TONGUE_END = Vector((0.0, -0.78, 0.578))
THROAT = Vector((0.0, -0.50, 0.375))

# From the rump to the snout: y, height of the middle, half-width, how far it reaches up and down.
STATIONS = (
    (0.620, 0.450, 0.030, 0.030, 0.030),
    (0.560, 0.450, 0.250, 0.190, 0.170),
    (0.420, 0.470, 0.430, 0.330, 0.270),
    (0.220, 0.480, 0.570, 0.440, 0.350),
    (0.000, 0.480, 0.640, 0.500, 0.385),
    (-0.180, 0.500, 0.620, 0.490, 0.385),
    (-0.340, 0.550, 0.560, 0.405, 0.370),
    (-0.500, 0.580, 0.530, 0.320, 0.310),
    (-0.660, 0.590, 0.465, 0.235, 0.240),
    (-0.800, 0.585, 0.350, 0.150, 0.160),
    (-0.885, 0.578, 0.200, 0.080, 0.085),
    (-0.920, 0.575, 0.030, 0.020, 0.020),
)

SHOULDER = Vector((0.44, -0.26, 0.44))
ELBOW = Vector((0.82, -0.10, 0.46))
WRIST = Vector((0.72, -0.48, 0.085))
FINGERS = Vector((0.76, -0.74, 0.03))
HIP = Vector((0.0, 0.36, 0.44))
KNEE = Vector((0.0, 0.94, 0.60))
ANKLE = Vector((0.0, 0.70, 0.095))
TOES = Vector((0.0, 1.12, 0.03))

EYE = Vector((0.30, -0.47, 0.905))
GAZE = Vector((0.58, -0.66, 0.42)).normalized()

# The Plough, seen from above, from the bowl to the end of the handle.
STARS = ((-0.31, -0.13), (-0.37, 0.09), (-0.13, 0.18), (-0.05, -0.02), (0.12, 0.09), (0.25, 0.19), (0.29, 0.37))
STAR = 0.062


# --- Skin ---------------------------------------------------------------------------

def station(y):
    """The numbers of STATIONS at any y, along a smooth curve."""
    ys = [s[0] for s in STATIONS]
    i = next((k for k in range(len(ys) - 1) if y >= ys[k + 1]), len(ys) - 2)
    f = min(1.0, max(0.0, (y - ys[i]) / (ys[i + 1] - ys[i])))
    p0, p1, p2, p3 = (STATIONS[max(0, min(len(ys) - 1, i + k))][1:] for k in (-1, 0, 1, 2))
    return [max(0.01, 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
            for a, b, c, d in zip(p0, p1, p2, p3)]


def skin(y, angle, out=0.0):
    """Point on the body. Angle 0 is the top of the back and 90 its left flank."""
    zc, wide, up, down = station(y)
    a = math.radians(angle)
    s, c = math.sin(a), math.cos(a)
    x = math.copysign(abs(s) ** 0.86, s) * (wide + out)
    z = math.copysign(abs(c) ** 0.86, c) * ((up if c > 0 else down) + out)
    return Vector((x, y, zc + z))


def back(x, y, out=0.0):
    """Point on the back above (x, y), and which way it looks there."""
    def at(px, py):
        zc, wide, up, _ = station(py)
        s = min(0.98, abs(px) / wide) ** (1 / 0.86)
        return Vector((px, py, zc + math.sqrt(1 - s * s) ** 0.86 * up))

    p = at(x, y)
    normal = (at(x + 0.02, y) - at(x - 0.02, y)).cross(at(x, y + 0.02) - at(x, y - 0.02)).normalized()
    return p + normal * out, normal


def lip(y):
    """Height of the slit of the mouth, which grins up towards its corners."""
    return 0.572 + 0.075 * smooth(-0.72, -0.36, y)


def tone(p):
    """Bronze above, pale beneath, green where water has stood."""
    zc, _, up, down = station(max(-0.92, min(0.62, p.y)))
    high = (p.z - zc) / (up if p.z > zc else down)
    blotch = noise.noise(p * 4.6 + Vector((3.1, 0.4, 7.7)))
    fine = noise.noise(p * 17)
    base = mix(PALE_DARK, PALE, smooth(-1.0, -0.2, high)) if high < -0.15 else mix(PALE, BRONZE, smooth(-0.15, 0.18, high))
    base = mix(base, BRONZE_DARK, 0.85 * smooth(0.02, 0.28, blotch) * smooth(-0.1, 0.3, high))
    green = smooth(0.10, 0.42, noise.noise(p * 3.1 + Vector((9.4, 2.2, 1.3)))) * smooth(-0.2, 0.2, high)
    return scale_color(mix(base, VERDIGRIS, 0.7 * green), 1.0 + 0.35 * fine)


def body_weight(p):
    """The head turns by itself, the belly swells sideways and down."""
    if p.y < -0.18:
        return rig.blend("body", "head", (-0.20 - p.y) / 0.20)
    zc = station(min(0.6, p.y))[0]
    round_there = smooth(-0.20, 0.02, p.y) * smooth(0.60, 0.40, p.y)
    return rig.blend("body", "belly", 0.92 * round_there * smooth(0.42, 0.02, p.z - zc))


def jaw_weight(p):
    return rig.blend("body", "jaw", (-0.26 - p.y) / 0.16)


def add_body(geo):
    def shape(stops, squash):
        rings = []
        for y in stops:
            ring = [skin(y, -360 * i / SEGMENTS) for i in range(SEGMENTS)]
            rings.append([squash(p) for p in ring])
        return loft(rings)

    def above(p):
        return Vector((p.x, p.y, max(p.z, lip(p.y)))) if p.y < -0.345 else p

    def below(p):
        p = Vector((p.x * 0.985, p.y, p.z))
        return Vector((p.x, p.y, min(p.z, lip(p.y) - 0.004)))

    def fleshy(p):
        """The roof and the floor of the mouth."""
        inside = p.y < -0.36 and abs(p.z - lip(p.y)) < 0.006 and abs(p.x) < station(p.y)[1] * 0.93
        return MAW if inside else tone(p)

    trunk = (0.62, 0.59, 0.55, 0.48, 0.40, 0.31, 0.22, 0.12, 0.02, -0.08, -0.17, -0.25, -0.34, -0.36, -0.44, -0.53, -0.62, -0.70, -0.78, -0.84, -0.89, -0.92)
    geo.add(shape(trunk, above), fleshy, "M_Skin", body_weight)
    geo.add(shape((-0.24, -0.33, -0.36, -0.44, -0.53, -0.62, -0.70, -0.78, -0.84, -0.89, -0.915), below), fleshy, "M_Skin", jaw_weight)
    # The sac under its chin, which it blows up to croak.
    verts, faces = sphere(1.0, 18, 11, (0.30, 0.25, 0.14))
    geo.add(([v + THROAT for v in verts], faces), lambda p: scale_color(mix(PALE, PALE_DARK, 0.4 + 0.8 * noise.noise(p * 9)), 1.1), "M_Skin", "throat")


def add_warts(geo, rng):
    """Crowded towards the spine, the largest behind the eyes. They keep clear of the stars."""
    placed = [(Vector((x, y)), 0.13) for x, y in STARS]
    for size, count in ((0.050, 9), (0.034, 22), (0.022, 30)):
        tries = 0
        while count and tries < 900:
            tries += 1
            y = rng.uniform(-0.36, 0.52)
            x = rng.uniform(-0.9, 0.9) * station(y)[1]
            here = Vector((x, y))
            if any((here - other).length < room + size * 0.8 for other, room in placed):
                continue
            placed.append((here, size * 1.15))
            count -= 1
            add_wart(geo, *back(x, y), size * rng.uniform(0.85, 1.2), rng)
    # The glands behind the eyes.
    for side in (-1, 1):
        for k in range(3):
            p, n = back(side * (0.36 + 0.035 * k), -0.27 + 0.10 * k)
            add_wart(geo, p, n, 0.085 - 0.014 * k, rng)


def add_wart(geo, at, normal, size, rng, weight=None):
    verts, faces = ico(1.0, 2 if size > 0.045 else 1)
    # What sits in the skin is seen by nobody.
    faces = [f for f in faces if max(verts[i].z for i in f) > 0.02]
    turn = Vector((0, 0, 1)).rotation_difference(normal)
    top = mix(BRONZE, PALE, rng.uniform(0.1, 0.6))
    placed = [at + turn @ Vector((v.x * size, v.y * size, v.z * size * 0.72)) for v in verts]
    geo.add((placed, faces), lambda p: mix(BRONZE_DARK, top, smooth(-0.1, 0.75, (p - at).dot(normal) / (size * 0.72))), "M_Skin", weight or body_weight(at), closed=False)


def add_stars(geo):
    """A crater of bronze with a pearl of light in it. The game makes the pearl small until a soul lies in it."""
    for i, (x, y) in enumerate(STARS):
        at, normal = back(x, y)
        turn = Vector((0, 0, 1)).rotation_difference(normal)
        rim = [(0.105, -0.03), (0.098, 0.008), (0.082, 0.026), (0.066, 0.020), (0.052, 0.004), (0.0, 0.000)]
        verts, faces = lathe(rim, 11, False, False)
        geo.add(([at + turn @ v for v in verts], faces), lambda p, at=at: mix(PUPIL, BRONZE, smooth(0.045, 0.085, (p - at).length)), "M_Skin", body_weight(at), closed=False)
        verts, faces = sphere(STAR, 9, 5, (1, 1, 0.82))
        geo.add(([at + turn @ (v + Vector((0, 0, 0.020))) for v in verts], faces), WHITE, "M_Glow", f"star_{i + 1}")


# --- Head -----------------------------------------------------------------------------

def add_eyes(geo):
    for side in (-1, 1):
        eye = Vector((EYE.x * side, EYE.y, EYE.z))
        gaze = Vector((GAZE.x * side, GAZE.y, GAZE.z))
        to_gaze = Vector((0, 0, 1)).rotation_difference(gaze)
        # A bulge that carries the eye, and a lid that leaves only a slit of an angry look.
        verts, faces = sphere(1.0, 13, 7, (0.185, 0.205, 0.19))
        geo.add(([v + eye - gaze * 0.075 - Vector((0, 0, 0.055)) for v in verts], faces), tone, "M_Skin", "head")
        verts, faces = sphere(0.142, 14, 8)
        level = Vector((-gaze.y, gaze.x, 0)).normalized()
        up = gaze.cross(level).normalized()
        # Where on the iris it lies, seen along the gaze. The game paints it by that; no blue tells it from the stars.
        iris = lambda p, eye=eye, level=level, up=up: (0.5 + 0.5 * (p - eye).dot(level) / 0.142, 0.5 + 0.5 * (p - eye).dot(up) / 0.142, 0.0)
        geo.add(([v + eye for v in verts], faces), iris, "M_Glow", "head")
        profile = [(0.166 * math.sin(a), -0.166 * math.cos(a)) for a in (math.radians(d) for d in (0, 25, 50, 75, 97, 112))]
        profile.append((0.146 * math.sin(math.radians(114)), -0.146 * math.cos(math.radians(114))))
        verts, faces = lathe(profile, 14, False, False)
        scowl = Quaternion(Vector((1, 0, 0)), math.radians(30)) @ Quaternion(Vector((0, 1, 0)), math.radians(-14 * side)) @ to_gaze
        geo.add(([eye + scowl @ v for v in verts], faces), lambda p, eye=eye, gaze=gaze: mix(BRONZE_DARK, tone(p), smooth(0.075, -0.02, (p - eye).dot(gaze))), "M_Skin", "head", closed=False)
        # The lower lid, a fold along the line on which the ball comes out of the bulge.
        bulge, wide = eye - gaze * 0.075 - Vector((0, 0, 0.055)), Vector((0.185, 0.205, 0.19))
        fold = []
        for k in range(11):
            a = math.radians(188 + 164 * k / 10)
            out = level * math.cos(a) + up * math.sin(a)
            for step in range(90, 0, -2):
                p = eye + (gaze * math.cos(math.radians(step)) + out * math.sin(math.radians(step))) * 0.142
                q = p - bulge
                if (q.x / wide.x) ** 2 + (q.y / wide.y) ** 2 + (q.z / wide.z) ** 2 > 1:
                    break
            fold.append(p)
        geo.add(tube(fold, [0.010 + 0.011 * math.sin(math.pi * k / 10) for k in range(11)], n=5, up=gaze), lambda p: scale_color(mix(tone(p), PALE, 0.25), 0.8), "M_Skin", "head")
        # Three horns on the brow.
        for k, (a, high) in enumerate(((-34, 0.075), (2, 0.105), (38, 0.080))):
            out = (up * math.cos(math.radians(a)) - level * side * math.sin(math.radians(a)) + gaze * 0.12).normalized()
            horn = place(lathe([(0.034, 0.0), (0.021, high * 0.5), (0.0, high)], 6, False, False), (0, 0, 0))
            turn = Vector((0, 0, 1)).rotation_difference((out - gaze * 0.30).normalized())
            foot = eye + out * 0.150
            geo.add(([foot + turn @ v for v in horn[0]], horn[1]), lambda p, foot=foot, high=high: mix(BRONZE_DARK, PALE, smooth(0.2, 1.0, (p - foot).length / high)), "M_Skin", "head", closed=False)
        # The slit of a toad lies flat.
        slit = [eye + (gaze * math.cos(a) * math.cos(b) + level * math.sin(a) + up * math.sin(b)).normalized() * 0.1455
                for a, b in ((0.62 * math.cos(TAU * i / 14), 0.17 * math.sin(TAU * i / 14)) for i in range(14))]
        geo.add(([eye + gaze * 0.149, *slit], [(0, 1 + i, 1 + (i + 1) % 14) for i in range(14)]), PUPIL, "M_Skin", "head", closed=False)
        nose, normal = back(side * 0.10, -0.80)
        verts, faces = ico(0.022, 1)
        geo.add(([nose + v for v in verts], faces), PUPIL, "M_Skin", "head")


def tongue_weight(p):
    """Rings between the root and the tip are pulled out in proportion, so it stretches evenly wherever the tip goes."""
    if p.y > TONGUE_MID.y:
        return linear("jaw", "tongue_mid", (TONGUE_ROOT.y - p.y) / (TONGUE_ROOT.y - TONGUE_MID.y))
    return linear("tongue_mid", "tongue_tip", (TONGUE_MID.y - p.y) / (TONGUE_MID.y - TONGUE_END.y))


def linear(a, b, t):
    t = min(1.0, max(0.0, t))
    return {a: 1 - t, b: t}


def add_tongue(geo):
    points = [TONGUE_ROOT.lerp(TONGUE_END, i / 18) for i in range(19)]
    radii = [0.078 - 0.030 * smooth(0.0, 0.7, i / 18) for i in range(19)]
    geo.add(tube(points, radii, n=9, up=(1, 0, 0), flatten=0.8), lambda p: mix(MAW, TONGUE, smooth(-0.44, -0.56, p.y)), "M_Skin", tongue_weight)
    verts, faces = sphere(1.0, 11, 6, (0.115, 0.095, 0.075))
    geo.add(([v + TONGUE_END for v in verts], faces), WHITE, "M_Glow", "tongue_tip")


def add_cord(geo):
    """Somebody once hung a coin round its neck, for luck."""
    loop = [skin(-0.30 + 0.05 * math.cos(TAU * i / 26), 360 * i / 26, 0.022) for i in range(27)]
    strands = [p + Vector((0, 0.010 * math.sin(i * 2.4), 0.010 * math.cos(i * 2.4))) for i, p in enumerate(loop)]
    geo.add(tube(strands, 0.024, n=6, cap=False), lambda p: scale_color(CORD, 1 + 0.6 * noise.noise(p * 30)), "M_Skin", body_weight, closed=False)
    at, normal = back(0.0, -0.20, 0.022)
    turn = Vector((0, 0, 1)).rotation_difference(normal)
    ring = [(0.036, 0.012), (0.104, 0.012), (0.114, 0.018), (0.128, 0.018), (0.132, 0.0), (0.128, -0.012), (0.036, -0.012)]
    verts, faces = lathe(ring, 20, False, False)
    faces += [(i, (i + 1) % 20, 120 + (i + 1) % 20, 120 + i) for i in range(20)]
    # The hole in the middle is square.
    square = [Vector((max(-0.032, min(0.032, v.x * 1.4)), max(-0.032, min(0.032, v.y * 1.4)), v.z)) if math.hypot(v.x, v.y) < 0.04 else v for v in verts]
    geo.add(([at + turn @ v for v in square], faces), lambda p: scale_color(COIN, 1 + 0.4 * noise.noise(p * 25)), "M_Bronze", "body")


# --- Legs -------------------------------------------------------------------------------

def rounded(points, radii, steps=3):
    """A smooth limb through a few points."""
    spots, sizes, last = [], [], len(points) - 1
    for i in range(last):
        p0, p1, p2, p3 = (points[max(0, min(last, i + k))] for k in (-1, 0, 1, 2))
        for k in range(steps):
            f = k / steps
            spots.append(0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
            sizes.append(radii[i] + (radii[i + 1] - radii[i]) * smooth(0, 1, f))
    return [*spots, points[last]], [*sizes, radii[last]]


def add_arm(geo):
    joints = [("body", SHOULDER + Vector((-0.16, 0.02, 0.02))), ("arm_L", SHOULDER), ("fore_L", ELBOW), ("hand_L", WRIST), (None, FINGERS)]
    path, radii = rounded([SHOULDER + Vector((-0.14, 0.03, 0.0)), SHOULDER.lerp(ELBOW, 0.40) + Vector((0, 0.01, 0.03)), SHOULDER.lerp(ELBOW, 0.92) + Vector((-0.01, 0.0, 0.0)),
                           ELBOW.lerp(WRIST, 0.22) + Vector((0.03, 0.02, 0.0)), ELBOW.lerp(WRIST, 0.62), WRIST + Vector((0, 0.01, 0.0)), WRIST.lerp(FINGERS, 0.25)],
                          (0.175, 0.182, 0.138, 0.138, 0.104, 0.070, 0.056), 2)
    geo.add(tube(path, radii, n=11, up=(0, 0, 1)), limb_tone, "M_Skin", rig.chain(joints, 0.13))
    add_knobs(geo, path, radii, rig.chain(joints, 0.13), Vector((0.35, -0.25, 1.0)), 23)
    add_foot(geo, WRIST + Vector((0, -0.03, -0.045)), (FINGERS - WRIST), 0.27, (-42, -14, 14, 44), 0.027, "hand_L", 0.45)


def add_leg(geo):
    joints = [("body", HIP + Vector((0, -0.16, 0))), ("thigh", HIP), ("shin", KNEE), ("foot", ANKLE), (None, TOES)]
    path, radii = rounded([HIP + Vector((0, -0.14, 0.02)), HIP.lerp(KNEE, 0.32) + Vector((0, 0, 0.03)), HIP.lerp(KNEE, 0.72) + Vector((0, 0, 0.0)), KNEE + Vector((0, -0.045, -0.055)),
                           KNEE.lerp(ANKLE, 0.42) + Vector((0, 0.035, 0.0)), KNEE.lerp(ANKLE, 0.78), ANKLE + Vector((0, 0.01, 0.0)), ANKLE.lerp(TOES, 0.2)],
                          (0.250, 0.285, 0.235, 0.165, 0.158, 0.108, 0.082, 0.066), 2)
    geo.add(tube(path, radii, n=13, up=(1, 0, 0)), limb_tone, "M_Skin", rig.chain(joints, 0.14))
    add_knobs(geo, path, radii, rig.chain(joints, 0.14), Vector((0, 0.45, 1.0)), 29)
    add_foot(geo, ANKLE + Vector((0, 0.02, -0.055)), TOES - ANKLE, 0.46, (-52, -26, 0, 26, 52), 0.034, "foot", 0.72)


def add_knobs(geo, path, radii, weight, above, seed):
    """Warts on the upper side of a limb."""
    rng = random.Random(seed)
    points = [Vector(p) for p in path]
    for k in range(9):
        i = 1 + (k * (len(points) - 4)) // 9
        way = (points[i + 1] - points[i]).normalized()
        f = rng.uniform(0, 1)
        out = Quaternion(way, rng.uniform(-1.1, 1.1)) @ (above - way * above.dot(way)).normalized()
        size = rng.uniform(0.018, 0.040)
        at = points[i].lerp(points[i + 1], f) + out * ((radii[i] + (radii[i + 1] - radii[i]) * f) * 0.985)
        add_wart(geo, at, out, size, rng, weight(at))


def limb_tone(p):
    bands = 0.5 + 0.5 * math.sin(p.y * 21 + p.x * 9 + 2 * noise.noise(p * 5))
    base = mix(BRONZE, BRONZE_DARK, 0.75 * smooth(0.55, 0.9, bands))
    green = smooth(0.12, 0.4, noise.noise(p * 3.7 + Vector((1.4, 8.2, 3.3))))
    return scale_color(mix(base, VERDIGRIS, 0.55 * green), 1 + 0.3 * noise.noise(p * 16))


def add_foot(geo, root, ahead, length, spread, radius, bone, webbed):
    """Toes with round pads, and skin between them that reaches out to the share `webbed` of their length."""
    ahead = Vector((ahead.x, ahead.y, 0)).normalized()
    ends = []
    for angle in spread:
        way = Quaternion(Vector((0, 0, 1)), math.radians(angle)) @ ahead
        far = length * (1 - 0.16 * abs(angle) / 50)
        middle, end = root + way * far * 0.55 + Vector((0, 0, 0.022)), root + way * far - Vector((0, 0, 0.004))
        geo.add(tube([root, middle, end], (radius * 1.25, radius, radius * 0.8), n=6), limb_tone, "M_Skin", bone)
        geo.add(place(ico(radius * 1.45, 1), end, scale=(1, 1, 0.7)), PALE_DARK, "M_Skin", bone)
        ends.append((way, far))
    for (a, long_a), (b, long_b) in zip(ends, ends[1:]):
        middle = (a + b).normalized() * min(long_a, long_b) * webbed * 0.82
        verts = [root + Vector((0, 0, 0.012)), root + a * long_a * webbed + Vector((0, 0, 0.012)), root + middle + Vector((0, 0, 0.004)), root + b * long_b * webbed + Vector((0, 0, 0.012))]
        geo.add((verts, [(0, 1, 2), (0, 2, 3)]), scale_color(PALE_DARK, 0.8), "M_Skin", bone, closed=False)


# --- Rig ----------------------------------------------------------------------------------

def bones():
    out = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("body", "root", BODY, BODY + Vector((0, 0, 0.3))),
        ("belly", "body", BODY + Vector((0, 0, 0.06)), BODY + Vector((0, 0, 0.30))),
        ("head", "body", JAW + Vector((0, 0.06, 0.10)), JAW + Vector((0, -0.24, 0.10))),
        ("jaw", "head", JAW, JAW + Vector((0, -0.4, -0.02))),
        ("throat", "jaw", THROAT + Vector((0, 0.05, 0.10)), THROAT + Vector((0, 0.05, -0.1))),
        ("tongue_mid", "jaw", TONGUE_MID, TONGUE_MID + Vector((0, -0.1, 0))),
        ("tongue_tip", "jaw", TONGUE_END, TONGUE_END + Vector((0, -0.1, 0))),
        ("thigh", "body", HIP, KNEE),
        ("shin", "thigh", KNEE, ANKLE),
        ("foot", "shin", ANKLE, TOES),
        ("socket_core", "body", BODY, BODY + Vector((0, 0, 0.1))),
        ("socket_mouth", "jaw", TONGUE_ROOT, TONGUE_ROOT + Vector((0, -0.1, 0))),
    ]
    for side, name in ((1, "L"), (-1, "R")):
        shoulder, elbow, wrist, fingers = (Vector((p.x * side, p.y, p.z)) for p in (SHOULDER, ELBOW, WRIST, FINGERS))
        out += [(f"arm_{name}", "body", shoulder, elbow), (f"fore_{name}", f"arm_{name}", elbow, wrist), (f"hand_{name}", f"fore_{name}", wrist, fingers)]
    for i, (x, y) in enumerate(STARS):
        at, normal = back(x, y)
        out.append((f"star_{i + 1}", "body", at, at + normal * 0.1))
    return out


# --- Motion -----------------------------------------------------------------------------------

def bent(root, middle, end, target):
    """Directions of the two parts of a limb that reaches for a target, bent to the same side as at rest."""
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
    def pose(body=(0, 0, 0), at=(0, 0, 0), head=(0, 0, 0), jaw=0.0, throat=1.0, left=None, right=None, leg=None, sole=None, palms=None, root=(0, 0, 0), roll=(0, 0, 0)):
        """A pose of the whole toad. Hands and foot stay where they are told to, whatever the body does.

        body, at     turn and move the body
        left, right  where the wrists are, +X outwards on both sides; at rest by default
        leg, sole    where the ankle is, and which way the foot points
        palms        which way the fingers point, +X outwards
        root, roll   moves and turns everything
        """
        turn = Matrix.Identity(3)
        for axis, deg in zip("XYZ", body):
            turn = Matrix.Rotation(math.radians(deg), 3, axis) @ turn

        def carried(p):
            return BODY + Vector(at) + turn @ (p - BODY)

        out = dict(root={"loc": root, "rot": roll}, body={"rot": body, "loc": at}, head=head, jaw=(jaw, 0, 0), throat={"scale": (throat,) * 3})
        ways = {}
        for side, name, wrist in ((1, "L", left), (-1, "R", right)):
            def flip(p, side=side):
                return Vector((p[0] * side, p[1], p[2]))

            upper, lower = bent(flip(SHOULDER), flip(ELBOW), flip(WRIST), carried(flip(SHOULDER)) * -1 + flip(wrist or WRIST) + flip(SHOULDER))
            ways |= {f"arm_{name}": upper, f"fore_{name}": lower, f"hand_{name}": flip(palms or FINGERS - WRIST)}
        upper, lower = bent(HIP, KNEE, ANKLE, HIP - carried(HIP) + Vector(leg or ANKLE))
        ways |= {"thigh": upper, "shin": lower, "foot": Vector(sole or TOES - ANKLE)}
        return aim(arm, out, **{name: tuple(way) for name, way in ways.items()})

    def clip(name, seconds, *keys, loop=False):
        made = rig.Clip(arm, name, seconds, loop=loop)
        for time, options in keys:
            made.key(time, **pose(**options))
        made.done()

    REST = {}
    low = dict(at=(0, 0.02, -0.10), body=(3, 0, 0), throat=1.05)
    # In the air: hands reach ahead, the one leg trails.
    stretched = dict(left=(0.60, -0.78, 0.22), right=(0.60, -0.78, 0.22), palms=(0.1, -0.5, -0.6), leg=(0, 1.36, 0.10), sole=(0, 0.75, -0.5))
    tucked = dict(left=(0.66, -0.72, 0.10), right=(0.66, -0.72, 0.10), palms=(0.1, -0.7, -0.35), leg=(0, 0.92, 0.16), sole=(0, 0.6, -0.25))

    # The throat flutters, the head looks about.
    clip("idle", 2.0,
         (0.0, REST),
         (0.25, dict(at=(0, 0, 0.006), throat=1.28)),
         (0.5, dict(at=(0, 0, 0.014), head=(0, 0, 7), throat=1.0)),
         (0.75, dict(at=(0, 0, 0.018), head=(0, 0, 8), throat=1.30)),
         (1.0, dict(at=(0, 0, 0.012), head=(-3, 0, 4), throat=1.0)),
         (1.25, dict(at=(0, 0, 0.002), head=(-2, 0, -4), throat=1.26)),
         (1.5, dict(at=(0, 0, -0.008), head=(0, 0, -7), throat=1.0)),
         (1.75, dict(at=(0, 0, -0.006), head=(0, 0, -5), throat=1.28)),
         loop=True)

    # One hop. The simulation moves it between the push and the landing, see HOP in enemies/toad.ts.
    clip("move", 0.46,
         (0.0, low),
         (0.05, dict(at=(0, 0.03, -0.14), body=(-3, 0, 0))),
         (0.10, dict(body=(-20, 0, 0), at=(0, -0.05, 0.10), root=(0, 0, 0.08), left=(0.70, -0.52, 0.10), right=(0.70, -0.52, 0.10), leg=(0, 1.02, 0.02))),
         (0.20, dict(body=(-13, 0, 0), root=(0, 0, 0.56), **stretched)),
         (0.28, dict(body=(3, 0, 0), root=(0, 0, 0.58), **stretched)),
         (0.35, dict(body=(13, 0, 0), root=(0, 0, 0.30), **tucked)),
         (0.39, dict(body=(10, 0, 0), at=(0, 0, -0.03), root=(0, 0, 0.0), leg=(0, 0.74, 0.12))),
         (0.43, dict(body=(4, 0, 0), at=(0, 0, -0.17), throat=1.2)),
         loop=True)

    clip("tongue_windup", 0.3,
         (0.0, REST),
         (0.10, dict(at=(0, 0.10, -0.09), body=(4, 0, 0), jaw=2, throat=1.5)),
         (0.22, dict(at=(0, 0.12, -0.04), body=(-9, 0, 0), head=(-7, 0, 0), jaw=26, throat=1.3)),
         (0.30, dict(at=(0, 0.13, -0.03), body=(-11, 0, 0), head=(-9, 0, 0), jaw=33, throat=1.2)))
    clip("tongue", 0.5,
         (0.0, dict(at=(0, 0.13, -0.03), body=(-11, 0, 0), head=(-9, 0, 0), jaw=33, throat=1.2)),
         (0.06, dict(at=(0, -0.13, 0.0), body=(2, 0, 0), head=(-15, 0, 0), jaw=40, throat=0.9)),
         (0.25, dict(at=(0, -0.10, -0.01), body=(1, 0, 0), head=(-13, 0, 0), jaw=36, throat=0.95)),
         (0.40, dict(at=(0, -0.02, -0.02), body=(-3, 0, 0), head=(-10, 0, 0), jaw=34)),
         (0.50, dict(at=(0, 0.03, -0.02), body=(-6, 0, 0), head=(-8, 0, 0), jaw=30, throat=1.1)))
    # Gulps down whatever it has caught, or gets its breath back.
    clip("recover", 0.45,
         (0.0, dict(at=(0, 0.03, -0.04), body=(-6, 0, 0), head=(-6, 0, 0), jaw=24, throat=1.2)),
         (0.06, dict(at=(0, 0.01, -0.09), body=(6, 0, 0), head=(6, 0, 0), jaw=0, throat=1.75)),
         (0.17, dict(at=(0, 0.02, -0.04), body=(-5, 0, 0), head=(-8, 0, 0), throat=1.9)),
         (0.28, dict(at=(0, 0, 0.03), body=(-2, 0, 0), throat=0.9)),
         (0.45, REST))

    crouched = dict(at=(0, 0.14, -0.19), body=(-7, 0, 0), throat=1.1)
    clip("pounce_windup", 0.8,
         (0.0, REST),
         (0.18, dict(at=(0, 0.10, -0.17), body=(4, 0, 0), throat=1.4)),
         (0.40, crouched),
         (0.48, {**crouched, "at": (0.012, 0.145, -0.20), "body": (-8, 1.5, 0)}),
         (0.56, {**crouched, "at": (-0.012, 0.15, -0.205), "body": (-9, -1.5, 0)}),
         (0.64, {**crouched, "at": (0.012, 0.155, -0.21), "body": (-10, 1.5, 0)}),
         (0.80, {**crouched, "at": (0, 0.17, -0.22), "body": (-14, 0, 0), "throat": 1.3}))
    # The simulation lifts it. It comes down flat, belly first.
    wide = dict(left=(1.02, -0.52, 0.42), right=(1.02, -0.52, 0.42), palms=(0.7, -0.5, -0.1))
    clip("pounce", 0.55,
         (0.0, {**crouched, "at": (0, 0.17, -0.22), "body": (-14, 0, 0)}),
         (0.07, dict(body=(-30, 0, 0), at=(0, -0.04, 0.06), left=(0.62, -0.62, 0.12), right=(0.62, -0.62, 0.12), leg=(0, 1.32, -0.12), sole=(0, 0.5, -0.8))),
         (0.24, dict(body=(-10, 0, 0), leg=(0, 1.34, 0.34), sole=(0, 0.8, 0.1), throat=1.2, **wide)),
         (0.42, dict(body=(9, 0, 0), leg=(0, 1.22, 0.46), sole=(0, 0.8, 0.3), throat=1.3, **wide)),
         (0.55, dict(body=(5, 0, 0), at=(0, 0, -0.10), left=(0.95, -0.52, 0.09), right=(0.95, -0.52, 0.09), leg=(0, 0.92, 0.12), throat=1.4)))

    # Sits up and blows itself up like a bellows.
    proud = dict(body=(-19, 0, 0), at=(0, 0.05, 0.10), head=(-4, 0, 0))
    clip("croak_windup", 1.0,
         (0.0, REST),
         (0.16, dict(at=(0, 0.02, -0.08), body=(4, 0, 0), throat=0.9)),
         (0.40, {**proud, "throat": 1.45}),
         (0.50, {**proud, "throat": 1.3}),
         (0.68, {**proud, "throat": 1.75}),
         (0.76, {**proud, "throat": 1.6}),
         (1.00, {**proud, "at": (0, 0.06, 0.13), "body": (-23, 0, 0), "throat": 2.05}))
    clip("croak", 0.45,
         (0.0, {**proud, "at": (0, 0.06, 0.13), "body": (-23, 0, 0), "throat": 2.05}),
         (0.05, dict(body=(7, 0, 0), at=(0, -0.06, -0.10), head=(-22, 0, 0), jaw=42, throat=1.0)),
         (0.20, dict(body=(3, 0, 0), at=(0, -0.04, -0.08), head=(-18, 0, 0), jaw=36, throat=0.8)),
         (0.45, dict(at=(0, 0, -0.03), jaw=6)))

    clip("hurt", 0.25,
         (0.0, REST),
         (0.05, dict(body=(-13, 7, 9), at=(0, 0.13, -0.05), jaw=18, throat=0.7)),
         (0.13, dict(body=(5, -4, -3), at=(0, 0.03, -0.09), throat=1.3)),
         (0.25, REST))
    # Bowled over on one side and back.
    clip("stagger", 0.7,
         (0.0, REST),
         (0.07, dict(body=(-14, 20, 14), at=(0.02, 0.15, 0.02), jaw=30, right=(0.80, -0.62, 0.34))),
         (0.22, dict(body=(6, -27, -10), at=(-0.05, 0.08, -0.11), jaw=16, head=(8, 0, 10), left=(0.86, -0.56, 0.44))),
         (0.40, dict(body=(8, 17, 6), at=(0.04, 0.04, -0.14), jaw=22, head=(9, 0, -9), right=(0.80, -0.52, 0.20))),
         (0.56, dict(body=(3, -6, 0), at=(0, 0.01, -0.09), jaw=6)),
         (0.70, REST))
    # Thrown on its back, with three legs in the air.
    upturned = dict(left=(0.62, -0.40, 0.14), right=(0.62, -0.40, 0.14), leg=(0, 0.86, 0.10), palms=(0.3, -0.5, 0.2), jaw=24)
    clip("death", 0.8,
         (0.0, REST),
         (0.09, dict(body=(-16, 0, 0), at=(0, 0.10, 0.10), jaw=34, throat=1.7)),
         (0.24, dict(root=(0.72, 0.10, 0.72), roll=(0, -82, 0), **upturned)),
         (0.40, dict(root=(0.10, 0.18, 1.02), roll=(0, -172, 0), **upturned)),
         (0.47, dict(root=(0.02, 0.20, 1.12), roll=(0, -184, 0), **upturned)),
         (0.55, dict(root=(0.02, 0.20, 1.00), roll=(0, -178, 0), **upturned)),
         (0.80, dict(root=(0.02, 0.20, 0.90), roll=(0, -181, 0), **{**upturned, "jaw": 12, "leg": (0, 0.98, 0.16)})))

    # First only its eyes look out of the water.
    clip("spawn", 0.9,
         (0.0, dict(root=(0, 0, -1.30))),
         (0.26, dict(root=(0, 0, -0.80), head=(-6, 0, 0))),
         (0.44, dict(root=(0, 0, -0.76), head=(-8, 0, 0))),
         (0.50, dict(root=(0, 0, -0.84), body=(6, 0, 0))),
         (0.66, dict(root=(0, 0, 0.32), body=(-15, 0, 0), **stretched)),
         (0.75, dict(root=(0, 0, 0.0), body=(7, 0, 0), at=(0, 0, -0.10))),
         (0.80, dict(at=(0, 0, -0.18), throat=1.4)),
         (0.90, REST))


def build(out_dir):
    rng = random.Random(5)
    geo = Geo()
    add_body(geo)
    add_warts(geo, rng)
    add_stars(geo)
    add_eyes(geo)
    add_tongue(geo)
    add_cord(geo)
    limb = Geo()
    add_arm(limb)
    geo.merge(limb)
    geo.merge(limb.mirrored())
    add_leg(geo)

    body = geo.build("toad_body", sharp=50)
    scene.bake_ao([body], distance=0.35, strength=0.6, floor=0.0)
    bend_shading(body.data, M_Glow=lambda _: Vector((0, 0, 0.8)))
    arm = rig.armature("toad_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "toad.glb"), [arm], animated=True)
