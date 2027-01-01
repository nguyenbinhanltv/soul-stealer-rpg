"""Flood Dragon (Giao Long): eighteen metres of river that has learnt to hate.

It looks as dragons do on the steles of Lý kings: a long, even body that runs in
bends, a crest like flames, a mane blown back and a pearl under its chin. Ink-dark
scales on the back, ivory plates on the belly. It lies stretched out along +Y in
the file and has no clips: the game lays its spine along the way the head has
come, see src/render/actors/dragon.ts. Everything that glows is lit by the game.
"""

import math
import os
import random

from mathutils import Matrix, Quaternion, Vector, noise

from lib import rig, scene
from lib.geo import TAU, Geo, lathe, loft, mix, scale_color, sphere, srgb, tube
from models.husk import bend_shading, smooth

INK = srgb("#0c1220")
SCALE = srgb("#1d3347")
SHEEN = srgb("#5b8193")
IVORY = srgb("#c2b594")
IVORY_DARK = srgb("#4f4636")
MANE = srgb("#d9d6cb")
MANE_ROOT = srgb("#4d4b48")
CREST = srgb("#8a2a26")
HORN = srgb("#b59f74")
HORN_DARK = srgb("#3a2d1f")
MAW = srgb("#4d0d14")
TOOTH = srgb("#e6dcc0")
PUPIL = srgb("#060407")
WHITE = (1.0, 1.0, 1.0)

BONES = 30
"""Points of the spine, and the metres between them. The game has the same numbers."""
STEP = 0.6
LENGTH = (BONES - 1) * STEP
SIDES = 16

# Metres behind the head, and how thick the body is there.
GIRTH = ((-0.4, 0.35), (0.0, 0.37), (1.6, 0.43), (4.0, 0.56), (8.0, 0.58), (11.5, 0.47), (14.5, 0.28), (16.4, 0.13), (LENGTH, 0.04))

# From the nape to the nose: y, height of the middle, half-width, how far it reaches up and down.
STATIONS = (
    (0.320, 0.010, 0.350, 0.350, 0.340),
    (0.060, 0.060, 0.410, 0.390, 0.340),
    (-0.180, 0.120, 0.480, 0.400, 0.320),
    (-0.400, 0.150, 0.490, 0.360, 0.310),
    (-0.620, 0.110, 0.390, 0.280, 0.270),
    (-0.880, 0.060, 0.300, 0.215, 0.230),
    (-1.140, 0.045, 0.300, 0.215, 0.205),
    (-1.350, 0.060, 0.345, 0.255, 0.200),
    (-1.490, 0.045, 0.290, 0.205, 0.165),
    (-1.580, 0.020, 0.040, 0.040, 0.040),
)
JAW = Vector((0.0, -0.34, -0.06))
EYE = Vector((0.375, -0.545, 0.285))
PEARL = Vector((0.0, -0.86, -0.52))
WHISKER = Vector((0.33, -1.38, 0.00))
WHISKER_JOINTS = 4
WHISKER_STEP = 0.62
LEGS = (("F", 4.2), ("B", 10.2))


# --- Body -----------------------------------------------------------------------------

def curve(table, x):
    """A smooth curve through rows of (x, value...)."""
    last = len(table) - 1
    rising = table[last][0] > table[0][0]
    i = next((k for k in range(last) if (x <= table[k + 1][0]) == rising or x == table[k + 1][0]), last - 1)
    f = min(1.0, max(0.0, (x - table[i][0]) / (table[i + 1][0] - table[i][0])))
    p0, p1, p2, p3 = (table[max(0, min(last, i + k))][1:] for k in (-1, 0, 1, 2))
    return [0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3) for a, b, c, d in zip(p0, p1, p2, p3)]


def girth(y):
    return max(0.03, curve(GIRTH, y)[0])


def spine(y):
    """Every point of the body lies between two points of the spine and follows both."""
    at = min(BONES - 1.0, max(0.0, y / STEP))
    i = min(BONES - 2, int(at))
    f = at - i
    return {f"spine_{i}": 1 - f, f"spine_{i + 1}": f}


def flank(y, angle, out=0.0):
    """Point on the body. Angle 0 is the back, 90 its left side and 180 the belly, which is flat."""
    r = girth(y)
    a = math.radians(angle)
    s, c = math.sin(a), math.cos(a)
    return Vector((s * (r + out), y, c * (r * (1.06 if c > 0 else 0.86) + out)))


def add_body(geo):
    def hide(p):
        low = smooth(0.15, -0.55, p.z / max(0.05, girth(p.y)))
        # The belly is plated: a dark line between any two plates.
        seam = smooth(0.80, 1.0, abs(math.sin(math.pi * p.y / 0.24)))
        plates = mix(IVORY, IVORY_DARK, 0.75 * seam + 0.25 * noise.noise(p * 6))
        return mix(scale_color(INK, 1.3 + 0.6 * noise.noise(p * 5)), plates, low)

    stops = [-0.25 + 0.25 * i for i in range(int((LENGTH + 0.25) / 0.25) + 1)]
    geo.add(loft([[flank(y, -360 * i / SIDES) for i in range(SIDES)] for y in stops]), hide, "M_Skin", lambda p: spine(p.y))


def add_scales(geo, rng):
    """Rows of overlapping plates over the back and the sides. Each lifts at its rear edge, where it catches the light."""
    y, row = 0.10, 0
    while y < LENGTH - 0.9:
        r = girth(y)
        length = 0.20 + 0.42 * r
        across = 9
        for k in range(across):
            angle = ((k + (0.5 if row % 2 else 0.0)) / across - 0.5) * 236 + (0 if row % 2 else 236 / across / 2)
            if abs(angle) > 120:
                continue
            half = 236 / across * 0.62
            lift = 0.030 + 0.045 * r
            shade = rng.uniform(0.75, 1.25)
            front, back = flank(y, angle, 0.004), flank(y + length, angle, lift)
            left, right = flank(y + length * 0.55, angle - half, 0.012), flank(y + length * 0.55, angle + half, 0.012)
            ridge = flank(y + length * 0.55, angle, lift * 0.95)
            tones = [scale_color(INK, shade), scale_color(SHEEN, shade), scale_color(SCALE, shade), scale_color(SCALE, shade), scale_color(mix(SCALE, SHEEN, 0.35), shade)]
            verts = [front, back, left, right, ridge]
            table = {tuple(round(c, 5) for c in v): t for v, t in zip(verts, tones)}
            geo.add((verts, [(0, 4, 2), (0, 3, 4), (2, 4, 1), (4, 3, 1)]), lambda p, table=table: table[tuple(round(c, 5) for c in p)], "M_Iron", lambda p: spine(p.y), smooth=False, closed=False)
        y += length * 0.62
        row += 1


def flame(geo, at, back, side, height, lean, thick, weight, root=CREST, tip=MANE):
    """One tongue of the crest: a thorn that leans back, four faces round a point."""
    end = at + back * lean + side.cross(back).normalized() * height
    verts = [at - back * height * 0.34, at + side * thick, at + back * height * 0.62, at - side * thick, end]
    geo.add((verts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), lambda p: tip if (p - end).length < 1e-4 else root, "M_Skin", weight, smooth=False, closed=False)


def add_crest(geo, rng):
    y = 0.55
    while y < LENGTH - 0.5:
        r = girth(y)
        height = (0.20 + 0.52 * r) * rng.uniform(0.85, 1.15)
        flame(geo, flank(y, 0, -0.03), Vector((0, 1, 0)), Vector((1, 0, 0)), height, height * 0.95, 0.045 + 0.03 * r, spine(y))
        y += 0.16 + 0.30 * r
    # The tail ends in a fan of them.
    for angle in (-64, -40, -18, 0, 18, 40, 64):
        turn = Quaternion(Vector((0, 0, 1)), math.radians(angle))
        way = turn @ Vector((0, 1, 0))
        long = 1.05 - 0.006 * abs(angle)
        base = Vector((0, LENGTH - 0.42, 0))
        middle = base + way * long * 0.5 + Vector((0, 0, 0.05))
        verts = [base, middle + way.cross(Vector((0, 0, 1))) * 0.10, base + way * long + Vector((0, 0, 0.12)), middle - way.cross(Vector((0, 0, 1))) * 0.10, middle + Vector((0, 0, 0.06)), middle - Vector((0, 0, 0.06))]
        geo.add((verts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)]), lambda p, base=base, long=long: mix(CREST, MANE, smooth(0.25, 0.95, (p - base).length / long)), "M_Skin", f"spine_{BONES - 1}", smooth=False, closed=False)


def add_lamps(geo):
    """A row of lights along each side, by which it is seen under the water."""
    y = 1.5
    while y < LENGTH - 2.0:
        r = girth(y)
        for side in (-1, 1):
            at = flank(y, 82 * side, 0.012)
            out = Vector((math.sin(math.radians(82 * side)), 0, math.cos(math.radians(82 * side))))
            verts, faces = sphere(1.0, 8, 4, (0.040, 0.085 + 0.08 * r, 0.045 + 0.03 * r))
            turn = Vector((1, 0, 0)).rotation_difference(out)
            geo.add(([at + turn @ v for v in verts], faces), WHITE, "M_Glow", spine(y))
        y += 1.2


# --- Head -------------------------------------------------------------------------------

def face_point(y, angle, out=0.0):
    zc, wide, up, down = (max(0.01, v) if i else v for i, v in enumerate(curve(STATIONS, y)))
    a = math.radians(angle)
    s, c = math.sin(a), math.cos(a)
    return Vector((math.copysign(abs(s) ** 0.8, s) * (wide + out), y, zc + math.copysign(abs(c) ** 0.8, c) * ((up if c > 0 else down) + out)))


def lip(y):
    """The slit of the mouth waves like that of a crocodile."""
    return -0.045 + 0.035 * math.sin((y + 0.55) * 7.4) + 0.085 * smooth(-0.75, -0.38, y)


def hide(p):
    zc, wide, up, down = curve(STATIONS, max(-1.57, min(0.31, p.y)))
    high = (p.z - zc) / (up if p.z > zc else down)
    base = mix(IVORY, mix(INK, SCALE, 0.55 + 0.6 * noise.noise(p * 6)), smooth(-0.55, 0.0, high))
    ridge = smooth(0.62, 1.0, high) * smooth(0.18, 0.02, abs(p.x)) * smooth(-0.55, -0.75, p.y)
    return mix(scale_color(base, 1 + 0.35 * noise.noise(p * 15)), SHEEN, 0.7 * ridge)


def add_skull(geo):
    def shape(stops, squash):
        return loft([[squash(face_point(y, -360 * i / 22)) for i in range(22)] for y in stops])

    def above(p):
        return Vector((p.x, p.y, max(p.z, lip(p.y)))) if p.y < -0.40 else p

    def below(p):
        p = Vector((p.x * 0.95, p.y, p.z))
        return Vector((p.x, p.y, min(p.z, lip(p.y) - 0.006)))

    def fleshy(p):
        inside = p.y < -0.42 and abs(p.z - lip(p.y)) < 0.010 and abs(p.x) < curve(STATIONS, p.y)[1] * 0.88
        return MAW if inside else hide(p)

    top = (0.32, 0.18, 0.06, -0.06, -0.18, -0.29, -0.39, -0.42, -0.52, -0.62, -0.74, -0.88, -1.02, -1.14, -1.25, -1.35, -1.43, -1.50, -1.55, -1.578)
    geo.add(shape(top, above), fleshy, "M_Skin", lambda p: rig.blend("head", "spine_0", (p.y - 0.02) / 0.30))
    chin = (-0.28, -0.40, -0.52, -0.64, -0.78, -0.92, -1.06, -1.20, -1.32, -1.42, -1.49, -1.53)
    geo.add(shape(chin, below), fleshy, "M_Skin", lambda p: rig.blend("head", "jaw", (-0.30 - p.y) / 0.14))
    for side in (-1, 1):
        # Fangs in front, and a row of smaller teeth that gets shorter towards the corner of the mouth.
        for k in range(8):
            y = -1.42 + 0.115 * k
            long = 0.20 if k == 1 else 0.085 - 0.004 * k
            wide = curve(STATIONS, y)[1] * 0.86
            tooth(geo, Vector((side * wide, y, lip(y) + 0.03)), Vector((0.10 * side, -0.05, -1)), long, "head")
            if k < 7:
                tooth(geo, Vector((side * wide * 0.90, y + 0.058, lip(y + 0.058) - 0.03)), Vector((0.06 * side, 0, 1)), 0.15 if k == 0 else 0.07, "jaw")
        # Nostrils on two bulbs.
        bulb = face_point(-1.40, 40 * side, -0.052)
        verts, faces = sphere(0.078, 10, 6, (1, 1.5, 0.85))
        geo.add(([bulb + v for v in verts], faces), hide, "M_Skin", "head")
        verts, faces = sphere(0.032, 8, 4, (1.3, 0.8, 0.8))
        geo.add(([bulb + Vector((0.026 * side, -0.098, 0.012)) + v for v in verts], faces), PUPIL, "M_Skin", "head")


def tooth(geo, at, way, long, bone):
    way = way.normalized()
    geo.add(tube([at, at + way * long * 0.55, at + way * long + Vector((0, 0.03, 0))], (long * 0.24, long * 0.17, 0.004), n=5), lambda p: mix(IVORY_DARK, TOOTH, smooth(0, long * 0.5, (p - at).length)), "M_Skin", bone)


def add_eyes(geo):
    for side in (-1, 1):
        eye = Vector((EYE.x * side, EYE.y, EYE.z))
        gaze = Vector((0.80 * side, -0.52, 0.30)).normalized()
        verts, faces = sphere(0.118, 12, 7)
        up = Vector((0, 0, 1))
        across = gaze.cross(up).normalized()
        up = across.cross(gaze).normalized()
        # Where on the iris it lies, along the slit and across it, as on the toad.
        geo.add(([eye + v for v in verts], faces), lambda p, eye=eye, up=up, across=across: (0.5 + 0.5 * (p - eye).dot(up) / 0.118, 0.5 + 0.5 * (p - eye).dot(across) / 0.118, 0.0), "M_Glow", "head")
        slit = [eye + (gaze + across * 0.13 * math.cos(a) + up * 0.62 * math.sin(a)).normalized() * 0.1215 for a in (TAU * i / 10 for i in range(10))]
        geo.add(([eye + gaze * 0.124, *slit], [(0, 1 + (i + 1) % 10, 1 + i) for i in range(10)]), PUPIL, "M_Skin", "head", closed=False)
        # A heavy brow that runs out behind into a horn of its own.
        brow = [Vector((0.24 * side, -0.80, 0.26)), Vector((0.35 * side, -0.66, 0.385)), Vector((0.44 * side, -0.48, 0.425)), Vector((0.53 * side, -0.24, 0.44)), Vector((0.64 * side, 0.06, 0.52))]
        geo.add(tube(brow, (0.035, 0.085, 0.105, 0.075, 0.012), n=7), lambda p: mix(SCALE, SHEEN, smooth(0.40, 0.50, p.z)), "M_Iron", "head")
        # The cheek below it.
        cheek = [Vector((0.27 * side, -0.80, 0.10)), Vector((0.42 * side, -0.52, 0.12)), Vector((0.54 * side, -0.22, 0.07)), Vector((0.66 * side, 0.10, 0.02))]
        geo.add(tube(cheek, (0.03, 0.09, 0.10, 0.012), n=7), lambda p: mix(INK, SCALE, 0.7 + 0.5 * noise.noise(p * 9)), "M_Iron", "head")


def add_antlers(geo):
    def tone(p):
        return scale_color(mix(HORN_DARK, HORN, smooth(0.45, 1.05, p.z + 0.25 * p.y)), 1 + 0.35 * noise.noise(p * 14))

    for side in (-1, 1):
        def at(x, y, z, side=side):
            return Vector((x * side, y, z))

        beam = [at(0.20, -0.20, 0.42), at(0.27, 0.02, 0.62), at(0.40, 0.34, 0.80), at(0.58, 0.74, 0.90), at(0.70, 1.16, 1.06), at(0.70, 1.48, 1.34)]
        geo.add(tube(beam, (0.095, 0.085, 0.072, 0.056, 0.036, 0.008), n=8), tone, "M_Skin", "head")
        geo.add(tube([beam[1], at(0.24, 0.02, 0.86), at(0.27, 0.16, 1.10)], (0.060, 0.042, 0.007), n=6), tone, "M_Skin", "head")
        geo.add(tube([beam[3], at(0.80, 0.86, 1.02), at(0.98, 1.10, 1.26)], (0.044, 0.032, 0.006), n=6), tone, "M_Skin", "head")
        geo.add(tube([beam[2], at(0.38, 0.52, 1.04), at(0.44, 0.76, 1.26)], (0.050, 0.036, 0.006), n=6), tone, "M_Skin", "head")


def lock(geo, points, wide, thick, weight, tone):
    """A strand of hair with a sharp back, flat like a brush stroke."""
    last = len(points) - 1
    rings = []
    for i, p in enumerate(points):
        ahead = (points[min(last, i + 1)] - points[max(0, i - 1)]).normalized()
        out = Vector((p.x, 0, p.z + 0.02))
        out = (out - ahead * out.dot(ahead)).normalized()
        side = ahead.cross(out)
        k = max(0.04, math.sin(math.pi * (0.22 + 0.78 * i / last)) ** 0.8)
        rings.append([p + side * wide * k, p + out * thick * k, p - side * wide * k, p - out * thick * k])
    root = points[0]
    length = sum((b - a).length for a, b in zip(points, points[1:]))
    geo.add(loft(rings), lambda p: tone((p - root).length / length), "M_Skin", weight)


def add_mane(geo, rng):
    def weight(p):
        return "head" if p.y < 0.02 else {"head": max(0.0, 1 - p.y / 0.5), **{k: v * min(1.0, p.y / 0.5) for k, v in spine(p.y).items()}}

    def tone(t):
        return mix(MANE_ROOT, MANE, smooth(0.05, 0.5, t))

    for row, (y, count, long) in enumerate(((-0.10, 11, 1.15), (0.14, 12, 1.45), (0.42, 11, 1.25), (0.80, 9, 0.95))):
        for k in range(count):
            angle = ((k + 0.5) / count - 0.5) * (250 if row < 2 else 210) + rng.uniform(-6, 6)
            a = math.radians(angle)
            out = Vector((math.sin(a), 0, math.cos(a)))
            root = (face_point(y, angle, -0.03) if y < 0.3 else flank(y, angle, -0.03))
            size = long * rng.uniform(0.8, 1.15)
            swing = rng.uniform(-0.16, 0.16)
            across = Vector((out.z, 0, -out.x))
            points = [root + Vector((0, size * f, 0)) + out * (0.34 * math.sin(math.pi * min(1.0, f * 0.8)) + 0.10 * f) * size + across * swing * math.sin(f * 5.2) for f in (0.0, 0.22, 0.48, 0.76, 1.0)]
            lock(geo, points, 0.085, 0.040, weight, tone)
    # Brows and beard.
    for side in (-1, 1):
        for k in range(3):
            root = Vector((side * (0.40 + 0.04 * k), -0.62 + 0.11 * k, 0.46))
            points = [root, root + Vector((0.10 * side, 0.20, 0.17 - 0.03 * k)), root + Vector((0.20 * side, 0.46, 0.20 - 0.05 * k)), root + Vector((0.25 * side, 0.76, 0.34 - 0.06 * k))]
            lock(geo, points, 0.050, 0.028, "head", tone)
        for k in range(4):
            root = Vector((side * (0.10 + 0.05 * k), -1.30 + 0.22 * k, -0.15 - 0.01 * k))
            points = [root, root + Vector((0.04 * side, 0.14, -0.17)), root + Vector((0.05 * side, 0.36, -0.30)), root + Vector((0.02 * side, 0.66, -0.34))]
            lock(geo, points, 0.045, 0.028, "jaw", tone)


def add_whiskers(geo):
    """Two feelers, longer than its head. The game lets them trail in the water."""
    for side, name in ((-1, "R"), (1, "L")):
        path = whisker(side)
        steps = 13

        def weight(p, path=path, name=name):
            at = min(WHISKER_JOINTS - 1.0, max(0.0, (p - path[0]).length / WHISKER_STEP))
            i = min(WHISKER_JOINTS - 2, int(at))
            return {f"whisker_{name}{i}": 1 - (at - i), f"whisker_{name}{i + 1}": at - i}

        points = [path[0].lerp(path[-1], i / (steps - 1)) for i in range(steps)]
        geo.add(tube(points, [0.050 * (1 - i / steps) ** 0.7 + 0.006 for i in range(steps)], n=6), lambda p, path=path: mix(HORN, CREST, smooth(0.3, 2.0, (p - path[0]).length)), "M_Skin", weight)


def whisker(side):
    way = Vector((0.55 * side, 0.83, 0.10)).normalized()
    return [Vector((WHISKER.x * side, WHISKER.y, WHISKER.z)) + way * WHISKER_STEP * i for i in range(WHISKER_JOINTS)]


def add_pearl(geo):
    verts, faces = sphere(0.19, 16, 10)
    # A little blue tells the game that fire turns in it.
    geo.add(([PEARL + v for v in verts], faces), (1.0, 1.0, 0.25), "M_Glow", "pearl")
    # Two tongues of flame hold it, as on every roof in the country.
    for side in (-1, 1):
        points = [PEARL + Vector((0.10 * side, 0.02, 0.15)), PEARL + Vector((0.23 * side, 0.10, 0.02)), PEARL + Vector((0.20 * side, 0.28, -0.08)), PEARL + Vector((0.10 * side, 0.50, -0.02))]
        lock(geo, points, 0.055, 0.03, "pearl", lambda t: mix(CREST, MANE, smooth(0.2, 0.9, t)))


# --- Legs -----------------------------------------------------------------------------------

def shoulder(y, side):
    return flank(y, 112 * side, -0.10)


def add_legs(geo):
    def skin(p):
        return mix(mix(INK, SCALE, 0.6 + 0.6 * noise.noise(p * 8)), IVORY_DARK, smooth(-0.40, -0.75, p.z))

    for name, y in LEGS:
        for side, hand in ((1, "L"), (-1, "R")):
            bone = f"leg_{name}{hand}"
            root = shoulder(y, side)
            elbow = root + Vector((0.40 * side, 0.46, -0.02))
            wrist = root + Vector((0.66 * side, 0.02, -0.30))
            geo.add(tube([root, root.lerp(elbow, 0.55) + Vector((0, 0, 0.05)), elbow, elbow.lerp(wrist, 0.55), wrist], (0.21, 0.20, 0.13, 0.105, 0.075), n=9), skin, "M_Skin", bone)
            flame(geo, elbow + Vector((0, 0.05, 0.05)), Vector((0.3 * side, 0.95, 0)).normalized(), Vector((0, 0, 1)), 0.30, 0.34, 0.05, bone)
            for angle in (-46, -14, 18, 160):
                way = Quaternion(Vector((0, 0, 1)), math.radians(angle * -side)) @ Vector((0.18 * side, -1, 0)).normalized()
                toe = wrist + way * 0.24 + Vector((0, 0, 0.03))
                tip = wrist + way * 0.46 - Vector((0, 0, 0.10))
                geo.add(tube([wrist, toe, toe.lerp(tip, 0.45) + Vector((0, 0, 0.02)), tip], (0.055, 0.050, 0.036, 0.004), n=6), lambda p, wrist=wrist: mix(SCALE, TOOTH, smooth(0.24, 0.34, (p - wrist).length)), "M_Skin", bone)


# --- Rig ---------------------------------------------------------------------------------------

def bones():
    ahead = Vector((0, -0.2, 0))
    out = [("root", None, (0, 0, 0), (0, 0, 0.2))]
    out += [(f"spine_{i}", "root", (0, i * STEP, 0), Vector((0, i * STEP, 0)) + ahead) for i in range(BONES)]
    out += [
        ("head", "root", (0, 0, 0), ahead),
        ("jaw", "head", JAW, JAW + ahead),
        ("pearl", "jaw", PEARL, PEARL + ahead),
        ("socket_core", "head", (0, -0.45, 0.12), Vector((0, -0.45, 0.12)) + ahead),
        ("socket_mouth", "head", (0, -1.35, -0.06), Vector((0, -1.35, -0.06)) + ahead),
    ]
    for name, y in LEGS:
        for side, hand in ((1, "L"), (-1, "R")):
            at = shoulder(y, side)
            out.append((f"leg_{name}{hand}", "root", at, at + ahead))
    for side, name in ((1, "L"), (-1, "R")):
        path = whisker(side)
        for i, at in enumerate(path):
            out.append((f"whisker_{name}{i}", f"whisker_{name}{i - 1}" if i else "head", at, at + ahead))
    return out


def build(out_dir):
    rng = random.Random(12)
    geo = Geo()
    add_body(geo)
    add_scales(geo, rng)
    add_crest(geo, rng)
    add_lamps(geo)
    add_skull(geo)
    add_eyes(geo)
    add_antlers(geo)
    add_mane(geo, rng)
    add_whiskers(geo)
    add_pearl(geo)
    add_legs(geo)

    body = geo.build("dragon_body", sharp=48)
    scene.bake_ao([body], distance=0.35, strength=0.6)
    bend_shading(body.data, M_Glow=lambda _: Vector((0, 0, 0.8)))
    arm = rig.armature("dragon_rig", bones())
    rig.skin(body, arm)
    scene.export_glb(os.path.join(out_dir, "dragon.glb"), [arm])
