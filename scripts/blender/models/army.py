"""Âm Binh, the soldiers of the night, who march on although their war is long over.

They wear what soldiers of the old kingdom wore: a flat hat of lacquered rattan
with a brass point, a long coat with a broad hem, a sash, scales over the chest,
a round shield of rattan and a spear. Nobody is in it but bones and dark. Below
the knees there is nothing, only mist, and that is drawn by the game.

Every part that moves by itself is a node of its own, all of them looking to -Y:
`army_body` with its shield arm, `army_head` round the neck, `army_spear` round
the hand that holds it, `army_flag` round the foot of its cloth, `army_yoke`,
`army_gong` and `army_mallet`, and the one who leads them: `army_horse`,
`army_lord` in the saddle and `army_mask`, his head, round its neck. The game
places and moves them (src/render/actors/army.ts).
"""

import math
import os
import random

from mathutils import Vector, noise

from lib import scene
from lib.geo import TAU, Geo, box, lathe, loft, mix, place, ring, scale_color, sphere, srgb, tube

COAT, COAT_PALE, COAT_DARK = srgb("#3a3b42"), srgb("#74757c"), srgb("#0d0e12")
SASH = srgb("#6d3a30")
SCALE, SCALE_WORN = srgb("#2a2629"), srgb("#7c6f62")
RATTAN, RATTAN_DARK = srgb("#8c7850"), srgb("#3f3222")
LACQUER = srgb("#241a1a")
BRASS, BRASS_WORN, VERDIGRIS = srgb("#6a5227"), srgb("#c09a4e"), srgb("#4a7b6b")
STEEL, RUST = srgb("#8f959c"), srgb("#5a3a2a")
BONE, BONE_DARK = srgb("#cfc6b0"), srgb("#5e5444")
HIDE, HIDE_PALE = srgb("#26262c"), srgb("#5a5b64")
DARK = srgb("#050508")
WHITE = (1.0, 1.0, 1.0)
FLAG = (srgb("#8d2f24"), srgb("#b98a35"), srgb("#30576a"), srgb("#c9c2ae"), srgb("#23262b"))

HAND = Vector((-0.40, -0.20, 1.02))    # the hand on the spear
NECK = 1.50
SADDLE = Vector((0, 0.08, 1.62))
CROWN = 0.92                           # the neck of the rider above his saddle


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, scale, seed):
    return noise.fractal(Vector(p) * scale + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, 3)


# --- What things are painted like -----------------------------------------------------------

def coat(p):
    c = mix(COAT, COAT_PALE, 0.25 + 0.7 * fbm((p.x * 6, p.y * 6, p.z * 0.9), 1.0, 1))
    return mix(COAT_DARK, c, smooth(0.15, 0.75, p.z))


def brass(p):
    return mix(mix(BRASS, BRASS_WORN, 0.45 + 0.9 * fbm(p, 7.0, 2)), VERDIGRIS, 0.6 * smooth(0.05, 0.4, fbm(p, 4.0, 3)))


def steel(p):
    return mix(STEEL, RUST, smooth(0.0, 0.35, fbm(p, 6.0, 4)))


def shaft(p):
    return mix(LACQUER, RATTAN_DARK, 0.4 + 0.8 * fbm((p.x * 8, p.y * 8, p.z), 1.0, 5))


def rattan(p):
    return mix(RATTAN_DARK, RATTAN, 0.5 + 0.8 * fbm(p, 9.0, 6))


def bone(p):
    return mix(BONE_DARK, BONE, 0.55 + 0.8 * fbm(p, 8.0, 7))


def hide(p):
    return mix(HIDE, HIDE_PALE, 0.25 + 0.8 * fbm(p, 3.4, 8))


def dyed(tone):
    return lambda p: mix(scale_color(tone, 0.45), tone, 0.55 + 0.8 * fbm(p, 6.0, 9))


# --- Clothes ----------------------------------------------------------------------------------

def add_coat(geo, at, rows, folds=7, deep=0.07, seed=0, n=20, torn=0.10):
    """A garment as rings: height, half its breadth, half its depth, and how far it leans forward."""
    rings = []
    low, high = rows[0][0], rows[-1][0]
    for z, rx, ry, lean in rows:
        row = []
        for i in range(n):
            a = TAU * i / n
            fold = 1 + deep * math.sin(a * folds + z * 1.7 + seed) * smooth(high, low, z)
            hem = torn * abs(noise.noise(Vector((i * 0.83, seed + 1.7, 0)))) * smooth(low + 0.25, low, z)
            row.append(at + Vector((math.cos(a) * rx * fold, math.sin(a) * ry * fold - lean, z + hem)))
        rings.append(row)
    geo.add(loft(rings, True, True), coat, "M_Cloth")


def add_scales(geo, at, rows, reach, step=0.074):
    """Rows of small plates over chest or shoulder, each laid over the one below."""
    for k, (z, rx, ry, lean) in enumerate(rows):
        count = max(3, int(2 * reach * (rx + ry) / 2 / step))
        for i in range(count + 1):
            a = -math.pi / 2 - reach + 2 * reach * (i + 0.5 * (k % 2)) / count
            if a > -math.pi / 2 + reach + 0.01:
                continue
            p = at + Vector((math.cos(a) * rx, math.sin(a) * ry - lean, z))
            turn = math.degrees(a) + 90
            geo.add(place(box((step * 0.98, 0.016, 0.092), 0.006), p, (-9, 0, turn)), lambda q, k=k, i=i: mix(SCALE, SCALE_WORN, 0.35 + 0.7 * noise.noise(Vector((k * 3.1, i * 1.7, 0.5)))), "M_Iron")


def add_sash(geo, at, z, rx, ry, lean, tail):
    band = [at + Vector((math.cos(a) * rx, math.sin(a) * ry - lean, z + 0.012 * math.sin(3 * a))) for a in (TAU * k / 18 for k in range(19))]
    geo.add(tube(band, 0.036, 6, up=(0, 0, 1), flatten=0.6, cap=False), dyed(SASH), "M_Cloth")
    for side, long in ((0.05, tail), (0.12, tail * 0.8)):
        root = at + Vector((side, -ry - lean - 0.02, z))
        geo.add(tube([root, root + Vector((0.01, -0.02, -long * 0.4)), root + Vector((0.03, -0.01, -long))], [0.030, 0.046, 0.040], 6, up=(1, 0, 0), flatten=0.3), dyed(SASH), "M_Cloth")


def add_hand(geo, at, along, across):
    """Bones that close round a shaft. `along` is the way of the shaft."""
    along, across = Vector(along).normalized(), Vector(across).normalized()
    out = along.cross(across)
    for f in range(4):
        p = at + along * (-0.045 + 0.030 * f)
        geo.add(tube([p - across * 0.030 + out * 0.032, p + out * -0.006 - across * 0.046, p - out * 0.040, p + across * 0.030 - out * 0.020], [0.013, 0.013, 0.012, 0.008], 5), bone, "M_Cloth")


# --- A soldier -----------------------------------------------------------------------------------

def add_body(geo):
    zero = Vector((0, 0, 0))
    rows = [(0.22, 0.36, 0.30, -0.02), (0.45, 0.325, 0.270, 0.0), (0.72, 0.270, 0.220, 0.01), (0.96, 0.215, 0.165, 0.02), (1.10, 0.205, 0.150, 0.02), (1.28, 0.240, 0.155, 0.02), (1.40, 0.215, 0.135, 0.015), (1.47, 0.100, 0.090, 0.01)]
    add_coat(geo, zero, rows)
    add_scales(geo, zero, [(1.03, 0.222, 0.178, 0.02), (1.105, 0.226, 0.180, 0.02), (1.18, 0.236, 0.182, 0.02), (1.255, 0.250, 0.182, 0.02), (1.33, 0.244, 0.172, 0.02)], 0.95)
    # Straps that hold them.
    for side in (1, -1):
        geo.add(tube([(side * 0.13, -0.165, 1.35), (side * 0.15, -0.09, 1.465), (side * 0.13, 0.08, 1.45), (side * 0.10, 0.165, 1.25)], 0.017, 5), LACQUER, "M_Cloth")
    add_sash(geo, zero, 0.985, 0.232, 0.180, 0.015, 0.46)
    # The arm with the spear, held out from the side.
    shoulder, elbow = Vector((-0.235, 0.0, 1.36)), Vector((-0.42, 0.04, 1.12))
    geo.add(tube([shoulder, elbow, elbow.lerp(HAND, 0.62)], [0.078, 0.086, 0.100], 9), coat, "M_Cloth")
    geo.add(tube([elbow.lerp(HAND, 0.5), HAND], [0.024, 0.022], 5), bone, "M_Cloth")
    add_hand(geo, HAND, (0, 0, 1), (-1, 0, 0))
    # The other one, behind the shield.
    shoulder, elbow, wrist = Vector((0.235, 0.0, 1.36)), Vector((0.40, 0.0, 1.10)), Vector((0.30, -0.26, 1.06))
    geo.add(tube([shoulder, elbow, elbow.lerp(wrist, 0.7)], [0.078, 0.086, 0.092], 9), coat, "M_Cloth")
    add_shield(geo, Vector((0.33, -0.33, 1.04)))


def add_shield(geo, at):
    """Rattan wound into a disc, a brass boss in the middle and the sun of the drums round it."""
    turned = lambda shape: place(shape, at, (90, 0, 22))
    dome = [(0.0, 0.100), (0.10, 0.092), (0.20, 0.066), (0.29, 0.026), (0.335, -0.012), (0.325, -0.030), (0.20, 0.036), (0.0, 0.070)]
    geo.add(turned(lathe(dome, 22, cap_start=False, cap_end=False)), rattan, "M_Cloth")
    for r, z in ((0.330, -0.014), (0.245, 0.050), (0.165, 0.080)):
        hoop = ([Vector((math.cos(a) * r, math.sin(a) * r, z)) for a in (TAU * k / 22 for k in range(23))])
        geo.add(turned(tube(hoop, 0.011, 4, cap=False)), LACQUER, "M_Cloth")
    geo.add(turned(place(sphere(0.062, 10, 6, (1, 1, 0.7)), (0, 0, 0.092))), brass, "M_Bronze")
    for k in range(10):
        a = TAU * k / 10
        out, aside = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        lift = Vector((0, 0, 0.094))
        ray = [out * 0.066 + aside * 0.017 + lift, out * 0.066 - aside * 0.017 + lift, out * 0.150 + Vector((0, 0, 0.082))]
        geo.add(turned((ray + [v + Vector((0, 0, 0.008)) for v in ray], [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)])), brass, "M_Bronze")


def add_skull(geo, at, size=1.0):
    p = lambda x, y, z: at + Vector((x, y, z)) * size
    geo.add(place(sphere(1.0, 12, 8), p(0, 0.01, 0.17), scale=(0.088 * size, 0.108 * size, 0.100 * size)), bone, "M_Cloth")
    geo.add(place(box((0.098 * size, 0.080 * size, 0.080 * size), 0.018 * size), p(0, -0.052, 0.085)), bone, "M_Cloth")
    for side in (1, -1):
        geo.add(place(sphere(0.029 * size, 8, 5, (1, 0.6, 0.9)), p(side * 0.038, -0.084, 0.158)), DARK, "M_Cloth")
        geo.add(place(sphere(0.0125 * size, 6, 4), p(side * 0.038, -0.097, 0.157)), WHITE, "M_Glow")
        geo.add(tube([p(side * 0.030, -0.080, 0.190), p(side * 0.062, -0.074, 0.186), p(side * 0.084, -0.040, 0.168)], 0.011 * size, 4), bone, "M_Cloth")
    geo.add(place(sphere(0.012 * size, 5, 4, (0.8, 0.6, 1.4)), p(0, -0.095, 0.120)), DARK, "M_Cloth")
    # Teeth, in two rows, with a gap between them.
    for k in range(5):
        x = (k - 2) * 0.0165
        for z, h in ((0.078, 0.020), (0.052, 0.018)):
            geo.add(place(box((0.0125 * size, 0.010 * size, h * size), 0.002), p(x, -0.094 + abs(x) * 0.25, z)), BONE, "M_Cloth")


def add_head(geo):
    """Skull and hat, round the neck."""
    zero = Vector((0, 0, 0))
    geo.add(tube([(0, 0.02, -0.06), (0, 0.015, 0.09)], [0.040, 0.036], 7), bone, "M_Cloth")
    add_skull(geo, zero)
    # A flat hat with a brass point and a cord under the chin.
    hat = [(0.310, 0.175), (0.318, 0.185), (0.215, 0.250), (0.110, 0.315), (0.050, 0.350), (0.0, 0.362)]
    geo.add(lathe(hat, 24, cap_start=False), lambda p: mix(LACQUER, SASH, smooth(0.20, 0.32, p.z) * 0.55 + 0.25 * fbm(p, 7.0, 11)), "M_Cloth")
    geo.add(lathe([(0.085, 0.205), (0.312, 0.172)], 24, False, False), RATTAN_DARK, "M_Cloth", closed=False)
    for r, z in ((0.312, 0.180), (0.205, 0.257)):
        geo.add(tube([Vector((math.cos(a) * r, math.sin(a) * r, z)) for a in (TAU * k / 24 for k in range(25))], 0.0085, 4, cap=False), brass, "M_Bronze")
    geo.add(lathe([(0.044, 0.345), (0.030, 0.375), (0.012, 0.395), (0.016, 0.415), (0.0, 0.470)], 8), brass, "M_Bronze")
    for side in (1, -1):
        geo.add(tube([(side * 0.105, 0.0, 0.215), (side * 0.092, -0.035, 0.10), (0, -0.075, 0.018)], 0.006, 4), SASH, "M_Cloth")


def add_spear(geo):
    """A spear, held at its middle: the origin is the hand."""
    geo.add(tube([(0, 0, -0.98), (0, 0, 0.2), (0, 0, 1.42)], [0.015, 0.018, 0.015], 6), shaft, "M_Cloth")
    geo.add(lathe([(0.0, -1.06), (0.018, -0.98), (0.020, -0.90), (0.0165, -0.90)], 6, True, False), brass, "M_Bronze")
    geo.add(lathe([(0.017, 1.36), (0.027, 1.40), (0.020, 1.47), (0.012, 1.50)], 6, False, False), brass, "M_Bronze")
    # Its blade: a leaf with a ridge.
    leaf = [(1.46, 0.012), (1.54, 0.040), (1.62, 0.046), (1.74, 0.028), (1.90, 0.0)]
    rows = [[Vector((-w, 0, z)), Vector((0, -0.012 * min(1, w / 0.03), z)), Vector((w, 0, z)), Vector((0, 0.012 * min(1, w / 0.03), z))] for z, w in leaf]
    geo.add(loft(rows, True, True), steel, "M_Iron")
    rng = random.Random(4)
    for k in range(9):
        # A tassel of horsehair.
        a = TAU * k / 9
        out = Vector((math.cos(a), math.sin(a), 0))
        geo.add(tube([Vector((0, 0, 1.41)) + out * 0.016, Vector((0, 0, 1.35)) + out * 0.062, Vector((0, 0, 1.20 + rng.uniform(-0.04, 0.03))) + out * 0.050], [0.012, 0.015, 0.003], 4), dyed(SASH), "M_Cloth")


def add_flag(geo):
    """The flag of five colours, square within square, with tongues of flame along its edge. It hangs from a rod to the side (+X) of its pole."""
    wide, tall, cells, out = 0.92, 0.98, 10, 0.05
    dye = lambda p, tone: mix(scale_color(tone, 0.5), tone, 0.6 + 0.7 * fbm(p, 5.0, 14))
    for j in range(cells):
        for i in range(cells):
            # Every cell has corners of its own, so that one colour ends where the next begins.
            tone = FLAG[min(i, cells - 1 - i, j, cells - 1 - j)]
            corners = [Vector((out + wide * x / cells, 0, -tall * y / cells)) for x, y in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
            geo.add((corners, [(0, 1, 2, 3)]), lambda p, tone=tone: dye(p, tone), "M_Leaf", closed=False)
    verts, faces = [], []
    # Flames along the two free sides.
    teeth = 6
    for k in range(teeth):
        for base, tip in (((Vector((out + wide, 0, -tall * k / teeth)), Vector((out + wide, 0, -tall * (k + 1) / teeth))), Vector((0.17, 0, -0.10))), ((Vector((out + wide * k / teeth, 0, -tall)), Vector((out + wide * (k + 1) / teeth, 0, -tall))), Vector((0.08, 0, -0.18)))):
            n = len(verts)
            mid = (base[0] + base[1]) / 2 + tip
            verts += [base[0], base[1], mid]
            faces.append((n, n + 2, n + 1))
    geo.add((verts, faces), lambda p: dye(p, FLAG[0]), "M_Leaf", closed=False)


def add_pole(geo):
    """The pole of the flag, from the hand of its bearer, and the rod the cloth hangs from."""
    geo.add(tube([(0, 0, -0.60), (0, 0, 0.8), (0, 0, 2.18)], [0.020, 0.022, 0.017], 6), shaft, "M_Cloth")
    geo.add(tube([(-0.05, 0, 2.02), (0.5, 0, 2.035), (1.02, 0, 2.02)], 0.012, 5), shaft, "M_Cloth")
    geo.add(lathe([(0.018, 2.12), (0.040, 2.16), (0.022, 2.20), (0.030, 2.24), (0.0, 2.40)], 8, False), brass, "M_Bronze")


# --- The gong ------------------------------------------------------------------------------------

def add_yoke(geo):
    """A pole on two shoulders, one in front of the other, with a rack between them. The origin lies on the water in the middle."""
    geo.add(tube([(0, -1.05, 1.53), (0, -0.4, 1.60), (0, 0.4, 1.60), (0, 1.05, 1.53)], [0.030, 0.036, 0.036, 0.030], 8), shaft, "M_Cloth")
    for y in (-1.07, 1.07):
        geo.add(place(sphere(0.045, 8, 5), (0, y, 1.528)), brass, "M_Bronze")
    # Two dragons' necks from which it hangs.
    for side in (1, -1):
        geo.add(tube([(0, side * 0.30, 1.60), (0, side * 0.40, 1.50), (0, side * 0.36, 1.42), (0, side * 0.27, 1.40)], [0.026, 0.024, 0.018, 0.010], 6), brass, "M_Bronze")


def add_gong(geo):
    """The disc, round the pole it hangs from, its face to the side (+X)."""
    middle = Vector((0, 0, -0.62))
    turned = lambda shape: place(shape, middle, (0, 90, 0))
    face = [(0.0, 0.085), (0.075, 0.075), (0.095, 0.045), (0.24, 0.040), (0.36, 0.030), (0.405, 0.0), (0.400, -0.060), (0.385, -0.060), (0.385, -0.005), (0.24, 0.018), (0.0, 0.020)]
    geo.add(turned(lathe(face, 28, False, False)), brass, "M_Bronze")
    for r in (0.15, 0.20, 0.30):
        geo.add(turned(tube([Vector((math.cos(a) * r, math.sin(a) * r, 0.044)) for a in (TAU * k / 28 for k in range(29))], 0.007, 4, cap=False)), BRASS_WORN, "M_Bronze")
    # Words nobody can read any more.
    for k in range(12):
        a = TAU * k / 12
        geo.add(turned(place(box((0.040, 0.016, 0.010), 0.002), (math.cos(a) * 0.255, math.sin(a) * 0.255, 0.044), (0, 0, math.degrees(a) + (0 if k % 2 else 90)))), WHITE, "M_Glow")
    for y in (-0.27, 0.27):
        geo.add(tube([(0, y, 0.0), (0.0, y * 0.96, -0.32)], 0.012, 5), dyed(SASH), "M_Cloth")


def add_mallet(geo):
    """Held at its end: the origin is the hand, and its head points up."""
    geo.add(tube([(0, 0, -0.12), (0, 0, 0.42)], [0.015, 0.013], 6), shaft, "M_Cloth")
    geo.add(place(lathe([(0.0, -0.10), (0.070, -0.085), (0.080, 0.0), (0.070, 0.085), (0.0, 0.10)], 10), (0, 0, 0.44), (90, 0, 0)), dyed(SASH), "M_Cloth")
    for z in (-0.05, 0.05):
        geo.add(tube([Vector((math.cos(a) * 0.080, z, 0.44 + math.sin(a) * 0.080)) for a in (TAU * k / 12 for k in range(13))], 0.007, 4, cap=False), RATTAN, "M_Cloth")


# --- The one who leads them ----------------------------------------------------------------------

def add_horse(geo):
    """A horse in cloth and scales, bones where its face was. It has no feet, as nobody here has."""
    # Trunk, neck and head as one loft of ellipses along a line.
    line = [((0, 0.98, 1.20), 0.10, 0.12), ((0, 0.86, 1.24), 0.24, 0.27), ((0, 0.55, 1.22), 0.31, 0.33), ((0, 0.10, 1.16), 0.30, 0.33), ((0, -0.35, 1.18), 0.29, 0.35), ((0, -0.66, 1.30), 0.23, 0.33), ((0, -0.88, 1.56), 0.155, 0.25), ((0, -1.05, 1.84), 0.120, 0.195), ((0, -1.17, 2.02), 0.105, 0.150)]
    points = [Vector(p) for p, _, _ in line]
    rows = []
    n = 16
    for i, (p, rx, ry) in enumerate(line):
        ahead = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        up = Vector((1, 0, 0)).cross(ahead).normalized()
        rows.append([Vector(p) + Vector((1, 0, 0)) * math.cos(TAU * k / n) * rx + up * math.sin(TAU * k / n) * ry for k in range(n)])
    geo.add(loft(rows, True, True), hide, "M_Cloth")
    # Legs down to the knees.
    for x, y, bend in ((0.17, -0.45, -0.20), (-0.17, -0.40, 0.10), (0.18, 0.72, 0.06), (-0.18, 0.66, -0.16)):
        geo.add(tube([(x, y, 1.08), (x * 1.1, y + bend * 0.5, 0.78), (x * 1.05, y + bend, 0.42), (x, y + bend * 0.4, 0.16)], [0.135, 0.095, 0.052, 0.030], 8), hide, "M_Cloth")
    # Its skull.
    head = Vector((0, -1.20, 2.06))
    snout = [(head + Vector((0, 0.06, 0.03)), 0.105, 0.125), (head + Vector((0, -0.08, -0.02)), 0.108, 0.120), (head + Vector((0, -0.26, -0.14)), 0.075, 0.090), (head + Vector((0, -0.42, -0.26)), 0.060, 0.066), (head + Vector((0, -0.50, -0.33)), 0.050, 0.045)]
    rows = []
    for p, rx, ry in snout:
        ahead = Vector((0, -0.80, -0.60))
        up = Vector((1, 0, 0)).cross(ahead).normalized()
        rows.append([p + Vector((1, 0, 0)) * math.cos(TAU * k / 12) * rx + up * math.sin(TAU * k / 12) * ry for k in range(12)])
    geo.add(loft(rows, True, True), bone, "M_Cloth")
    geo.add(tube([head + Vector((0, -0.02, -0.14)), head + Vector((0, -0.22, -0.27)), head + Vector((0, -0.42, -0.38))], [0.060, 0.045, 0.030], 7, up=(1, 0, 0), flatten=1.2), bone, "M_Cloth")
    for side in (1, -1):
        geo.add(place(sphere(0.040, 8, 5, (0.5, 1, 1)), head + Vector((side * 0.095, -0.075, 0.015))), DARK, "M_Cloth")
        geo.add(place(sphere(0.018, 6, 4), head + Vector((side * 0.112, -0.080, 0.015))), WHITE, "M_Glow")
        geo.add(tube([head + Vector((side * 0.060, 0.06, 0.12)), head + Vector((side * 0.080, 0.06, 0.22)), head + Vector((side * 0.066, 0.02, 0.29))], [0.030, 0.030, 0.004], 5), hide, "M_Cloth")
        # Bridle and rein.
        geo.add(tube([head + Vector((side * 0.070, -0.36, -0.24)), head + Vector((side * 0.110, -0.12, -0.10)), head + Vector((side * 0.105, 0.05, 0.10))], 0.012, 4), dyed(SASH), "M_Cloth")
        geo.add(tube([head + Vector((side * 0.070, -0.36, -0.24)), Vector((side * 0.20, -0.85, 1.62)), Vector((side * 0.10, -0.30, 1.78))], 0.010, 4), dyed(SASH), "M_Cloth")
    # A mane that stands up like smoke.
    rng = random.Random(7)
    for k in range(11):
        t = k / 10
        root = Vector((0, -1.12, 2.16)).lerp(Vector((0, -0.52, 1.66)), t)
        geo.add(tube([root, root + Vector((rng.uniform(-0.04, 0.04), 0.13, 0.10)), root + Vector((rng.uniform(-0.09, 0.09), 0.30, 0.06 + rng.uniform(-0.05, 0.08)))], [0.034, 0.040, 0.003], 5, up=(1, 0, 0), flatten=1.8), HIDE_PALE, "M_Cloth")
    tail = Vector((0, 1.02, 1.30))
    for k in range(5):
        x = (k - 2) * 0.030
        geo.add(tube([tail, tail + Vector((x, 0.20, 0.02)), tail + Vector((x * 2.2, 0.36, -0.30)), tail + Vector((x * 3.4, 0.40, -0.72))], [0.030, 0.040, 0.036, 0.004], 5), HIDE_PALE, "M_Cloth")
    # Cloth over its back with a fringe, and scales over its chest.
    rows = []
    for y in (-0.30, 0.0, 0.35, 0.68):
        rows.append([Vector((math.cos(a) * (0.372 + 0.02 * math.cos(9 * a)), y, 1.19 + math.sin(a) * 0.395 if a > 0 and a < math.pi else 1.19 - (abs(a - (0 if a <= 0 else math.pi)) * 0.75))) for a in (-0.62 + (math.pi + 1.24) * k / 16 for k in range(17))])
    verts, faces = loft(rows, False, False, closed=False)
    geo.add((verts, faces), lambda p: mix(dyed(FLAG[0])(p), dyed(FLAG[1])(p), 1.0 if p.z < 0.86 else 0.0), "M_Leaf", closed=False)
    # A collar with bells that no longer ring.
    collar = [Vector((math.cos(a) * 0.300, -0.60 - math.sin(a) * 0.20, 1.34 + math.sin(a) * 0.30)) for a in (TAU * k / 24 for k in range(25))]
    geo.add(tube(collar, 0.030, 6, cap=False), dyed(FLAG[0]), "M_Cloth")
    for k in range(9):
        a = math.radians(200 + 140 * k / 8)
        at = Vector((math.cos(a) * 0.318, -0.60 - math.sin(a) * 0.215, 1.34 + math.sin(a) * 0.315))
        geo.add(place(lathe([(0.0, 0.034), (0.030, 0.020), (0.036, -0.010), (0.046, -0.036)], 8, False, False), at - Vector((0, 0, 0.035))), brass, "M_Bronze")
    # The saddle.
    geo.add(tube([(0, -0.26, 1.60), (0, -0.05, 1.525), (0, 0.22, 1.535), (0, 0.42, 1.66)], [0.12, 0.17, 0.19, 0.13], 10, up=(1, 0, 0), flatten=0.4), LACQUER, "M_Cloth")


def add_lord(geo):
    """The rider, round his saddle: a coat of scales, tigers' faces on both shoulders, flags on his back and a long sabre at rest."""
    zero = Vector((0, 0, 0))
    rows = [(-0.02, 0.29, 0.27, -0.03), (0.16, 0.235, 0.200, 0.0), (0.32, 0.215, 0.165, 0.02), (0.52, 0.262, 0.175, 0.02), (0.68, 0.285, 0.165, 0.01), (0.80, 0.220, 0.135, 0.0), (0.88, 0.105, 0.095, 0.0)]
    add_coat(geo, zero, rows, folds=5, deep=0.05, seed=3, torn=0.0)
    add_scales(geo, zero, [(0.26, 0.232, 0.196, 0.02), (0.34, 0.236, 0.190, 0.02), (0.42, 0.250, 0.192, 0.02), (0.50, 0.268, 0.196, 0.02), (0.58, 0.282, 0.196, 0.02), (0.66, 0.292, 0.190, 0.01)], 1.15, 0.080)
    # A mirror of brass over the heart.
    geo.add(place(lathe([(0.0, 0.030), (0.070, 0.022), (0.095, 0.0)], 16, False, False), (0, -0.212, 0.55), (90, 0, 0)), brass, "M_Bronze")
    add_sash(geo, zero, 0.20, 0.246, 0.212, 0.0, 0.30)
    for side in (1, -1):
        # Thighs over the horse's sides, and boots that end in nothing.
        geo.add(tube([(side * 0.14, -0.04, 0.02), (side * 0.36, -0.30, -0.08), (side * 0.40, -0.26, -0.46), (side * 0.38, -0.32, -0.72)], [0.140, 0.120, 0.082, 0.040], 9), coat, "M_Cloth")
        # The face of a beast on the shoulder.
        at = Vector((side * 0.315, -0.01, 0.74))
        geo.add(place(sphere(1.0, 12, 8), at, (0, side * 24, 0), (0.125, 0.140, 0.100)), brass, "M_Bronze")
        for ear in (-0.07, 0.07):
            geo.add(tube([at + Vector((side * 0.02, ear, 0.07)), at + Vector((side * 0.05, ear * 1.3, 0.155))], [0.028, 0.004], 5), brass, "M_Bronze")
        for k in range(4):
            geo.add(place(box((0.018, 0.085, 0.130), 0.006), at + Vector((side * 0.070, -0.125 + 0.083 * k, -0.135)), (0, side * -14, 0)), SCALE_WORN, "M_Iron")
    # Two flags in his belt behind, as on the stage.
    for side in (1, -1):
        foot = Vector((side * 0.10, 0.17, 0.42))
        top = Vector((side * 0.52, 0.34, 1.42))
        geo.add(tube([foot, top], [0.012, 0.009], 5), shaft, "M_Cloth")
        along = (top - foot).normalized()
        wide = Vector((side * 0.34, 0.06, -0.20))
        a, b = top - along * 0.02, top - along * 0.62
        verts = [a, a.lerp(b, 0.5), b, a + wide * 0.55 + Vector((0, 0.03, 0.02)), a.lerp(b, 0.5) + wide * 0.62, a.lerp(b, 0.42) + wide * 1.12]
        geo.add((verts, [(0, 1, 4, 3), (1, 2, 4), (3, 4, 5)]), dyed(FLAG[0]), "M_Leaf", closed=False)
    # One hand on the rein, the other on a long sabre that rests on his shoulder.
    rein, grip = Vector((0.10, -0.36, 0.20)), Vector((-0.34, -0.26, 0.28))
    for side, hand in ((1, rein), (-1, grip)):
        shoulder, elbow = Vector((side * 0.27, 0.0, 0.70)), Vector((side * 0.42, 0.02, 0.40))
        geo.add(tube([shoulder, elbow, elbow.lerp(hand, 0.72)], [0.090, 0.092, 0.080], 9), coat, "M_Cloth")
        geo.add(tube([elbow.lerp(hand, 0.55), elbow.lerp(hand, 0.80)], [0.072, 0.062], 8), brass, "M_Bronze")
        add_hand(geo, hand, (0, 0.45, 1) if side < 0 else (0, -1, 0.3), (side, 0, 0))
    way = Vector((-0.12, 0.52, 1)).normalized()
    geo.add(tube([grip - way * 0.30, grip + way * 0.34], [0.018, 0.018], 7), shaft, "M_Cloth")
    guard = grip + way * 0.36
    geo.add(place(sphere(1.0, 10, 6), guard, scale=(0.055, 0.050, 0.022)), brass, "M_Bronze")
    side = Vector((0, 1, -0.52)).normalized()
    blade = [(0.0, 0.030, 0.0), (0.25, 0.038, 0.01), (0.55, 0.052, 0.03), (0.78, 0.046, 0.075), (0.95, 0.004, 0.14)]
    rows = [[guard + way * t + side * (bend - w), guard + way * t + side * bend + Vector((0.008, 0, 0)), guard + way * t + side * (bend + w), guard + way * t + side * bend - Vector((0.008, 0, 0))] for t, w, bend in blade]
    geo.add(loft(rows, True, True), steel, "M_Iron")


def add_mask(geo):
    """His head: a helmet with a neck guard, wings and a red plume, and instead of a face the skull of a man who has seen it all."""
    zero = Vector((0, 0, 0))
    geo.add(tube([(0, 0.02, -0.06), (0, 0.015, 0.10)], [0.050, 0.045], 7), bone, "M_Cloth")
    add_skull(geo, zero, 1.10)
    dome = [(0.140, 0.200), (0.142, 0.240), (0.122, 0.305), (0.075, 0.355), (0.028, 0.380), (0.020, 0.410), (0.036, 0.430), (0.0, 0.470)]
    geo.add(place(lathe(dome, 18, False), (0, 0.012, 0)), brass, "M_Bronze")
    geo.add(place(lathe([(0.138, 0.196), (0.165, 0.190), (0.165, 0.206), (0.138, 0.216)], 18, False, False), (0, 0.012, 0)), LACQUER, "M_Cloth")
    # A flame on the brow.
    geo.add(tube([(0, -0.140, 0.215), (0, -0.165, 0.290), (0, -0.140, 0.365)], [0.045, 0.034, 0.003], 6, up=(1, 0, 0), flatten=2.0), brass, "M_Bronze")
    for side in (1, -1):
        # Wings of a crane on both sides, as the helmets of the temple guards have them.
        for k, long in enumerate((0.24, 0.20, 0.15)):
            root = Vector((side * 0.140, 0.02 + 0.03 * k, 0.235 - 0.02 * k))
            geo.add(tube([root, root + Vector((side * 0.055, 0.03, long * 0.55)), root + Vector((side * 0.040, 0.085, long))], [0.026, 0.030, 0.004], 5, up=(1, 0, 0), flatten=0.5), brass, "M_Bronze")
        for k in range(3):
            geo.add(place(box((0.018, 0.090, 0.070), 0.006), (side * (0.142 + 0.010 * k), 0.035, 0.170 - 0.062 * k), (0, side * -10, 0)), SCALE_WORN, "M_Iron")
    for k in range(5):
        a = math.radians(50 + 20 * k)
        geo.add(place(box((0.075, 0.018, 0.200), 0.006), (math.cos(a) * 0.150, 0.012 + math.sin(a) * 0.150, 0.100), (12, 0, math.degrees(a) - 90)), SCALE_WORN, "M_Iron")
    rng = random.Random(9)
    for k in range(9):
        a = TAU * k / 9
        out = Vector((math.cos(a) * 0.05, math.sin(a) * 0.05 + 0.03, 0))
        top = Vector((0, 0.012, 0.455))
        geo.add(tube([top, top + out + Vector((0, 0.02, 0.13)), top + out * 2.0 + Vector((0, 0.13, 0.10)), top + out * 2.2 + Vector((0, 0.22, -0.06 + rng.uniform(-0.04, 0.04)))], [0.012, 0.022, 0.020, 0.003], 5), dyed(FLAG[0]), "M_Cloth")


def build(out_dir):
    parts = [
        ("army_body", add_body, 50), ("army_head", add_head, 45), ("army_spear", add_spear, 40), ("army_pole", add_pole, 40), ("army_flag", add_flag, 60),
        ("army_yoke", add_yoke, 40), ("army_gong", add_gong, 40), ("army_mallet", add_mallet, 40),
        ("army_horse", add_horse, 50), ("army_lord", add_lord, 48), ("army_mask", add_mask, 45),
    ]
    made = []
    for name, add, sharp in parts:
        geo = Geo()
        add(geo)
        made.append(geo.build(name, sharp=sharp))
        print("ARMY", name, geo.triangles())
    # One after the other: they all stand in the same place here.
    for node in made:
        if node.name != "army_flag":
            scene.bake_ao([node], distance=0.35, strength=0.75, rays=40)
    # Where hands, necks and saddle are, in the axes of the game.
    made[0]["hand"] = [round(c, 4) for c in (HAND.x, HAND.z, -HAND.y)]
    made[0]["neck"] = NECK
    made[8]["saddle"] = [round(c, 4) for c in (SADDLE.x, SADDLE.z, -SADDLE.y)]
    made[9]["neck"] = CROWN
    scene.export_glb(os.path.join(out_dir, "army.glb"), made)
