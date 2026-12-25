"""Vong Thuyền, the boat of the dead.

The boats on the bronze drums of Đông Sơn carry the dead to the other shore: a
bird's head at the bow, its long beak open, tail feathers at the stern, and a
drum on deck. This is one of them, black with age, and the bands of the drums
run along its side. Souls hang from it in lanterns of paper.

Four nodes, all in the axes of the boat: `ferry_body`, `ferry_man` with the
crown of feathers he wears on the drums, `ferry_pole`, modelled round his grip,
and `ferry_lamp`, one lantern round the hook it hangs from. The game places and
moves them (src/render/actors/ferry.ts). The bow points to -Y.
"""

import math
import os
import random

from mathutils import Vector, noise

from lib import scene
from lib.geo import TAU, Geo, box, lathe, loft, mix, place, ring, scale_color, sphere, srgb, tube

WOOD, WOOD_PALE, WOOD_DARK = srgb("#2c2523"), srgb("#6a5a4c"), srgb("#100e10")
MOSS = srgb("#4a5a34")
BRONZE, BRONZE_WORN, VERDIGRIS = srgb("#54452c"), srgb("#a88d50"), srgb("#3f7568")
ROPE, ROPE_DARK = srgb("#8d7a58"), srgb("#4d3f2c")
ROBE, ROBE_PALE, ROBE_DARK = srgb("#33353f"), srgb("#5d606c"), srgb("#111218")
PLUME, PLUME_TIP = srgb("#a9a28e"), srgb("#3a3f4c")
BONE = srgb("#cfc4a8")
PAPER, PAPER_OLD, INK = srgb("#d8c79a"), srgb("#8f7747"), srgb("#5b1a16")
SCORCH = srgb("#060608")
WHITE = (1.0, 1.0, 1.0)

HALF = 3.1            # from the middle to where bow and stern begin to rise
BEAM = 0.80
DECK = 0.24
# Where the hooks stand, towards the bow, how far out and how high the lanterns hang: the numbers of FERRY in config.ts.
LAMPS = (2.5, 1.3, 0.1, -1.1, -2.3)
OUT, HOOK = 1.0, 1.62
STERN = 2.62          # where the ferryman stands
GRIP = Vector((0.0, STERN - 0.36, 1.56))


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, scale, seed):
    return noise.fractal(Vector(p) * scale + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, 3)


# --- What things are painted like -----------------------------------------------------------

def wood(p):
    grain = fbm((p.x * 7, p.y * 0.9, p.z * 7), 1.0, 12)
    c = mix(WOOD, WOOD_PALE, 0.30 + 0.75 * grain)
    c = scale_color(c, 1.0 + 0.35 * fbm(p, 5.0, 13))
    # Green and wet where the water has stood on it.
    c = mix(c, MOSS, 0.6 * smooth(0.05, 0.4, fbm(p, 2.7, 14) + 0.2) * smooth(0.42, 0.05, p.z))
    return mix(WOOD_DARK, c, smooth(-0.10, 0.20, p.z))


def bronze(p):
    c = mix(BRONZE, BRONZE_WORN, 0.4 + 0.9 * fbm(p, 6.0, 21))
    return mix(c, VERDIGRIS, 0.8 * smooth(0.02, 0.38, fbm(p, 3.7, 22)))


def rope(p):
    return mix(ROPE_DARK, ROPE, 0.5 + 0.9 * fbm(p, 16.0, 31))


def robe(p):
    c = mix(ROBE, ROBE_PALE, 0.25 + 0.7 * fbm((p.x * 5, p.y * 5, p.z * 0.8), 1.0, 41))
    return mix(ROBE_DARK, c, smooth(0.20, 0.85, p.z))


# --- The hull ---------------------------------------------------------------------------------

def beam_at(y):
    """Half the breadth of the hull, fuller behind the middle than before it."""
    t = abs(y) / (HALF + 0.75)
    full = 2.6 if y > 0 else 2.2
    return BEAM * max(0.0, 1 - t ** full) ** 0.75


def sheer_at(y):
    """Height of its edge: it rises towards both ends."""
    return 0.50 + 0.50 * (abs(y) / HALF) ** 2.6


def section(y, inner=False):
    """From the edge on the left, under the keel, to the edge on the right. Every plank laps over the one below."""
    b, top, keel = beam_at(y), sheer_at(y), -0.26 + 0.34 * (abs(y) / HALF) ** 3
    planks = 4
    out = []
    for i in range(planks):
        for lap in (0.0, 1.0):
            u = (i + lap) / planks
            a = u * math.pi / 2
            r = b + 0.024 * lap
            x, z = r * math.cos(a) ** 0.62, top - (top - keel) * math.sin(a) ** 1.25
            out.append(Vector((max(x, 0.0), y, z)))
    left = out[:-1]
    if inner:
        left = [Vector((max(0.0, p.x - 0.055), y, max(p.z, DECK - 0.03))) for p in left]
    bottom = [] if inner else [Vector((0, y, keel))]
    return left + bottom + [Vector((-p.x, p.y, p.z)) for p in left[::-1]]


def add_hull(geo):
    stations = 26
    rows = [section(-HALF - 0.62 + (2 * HALF + 1.24) * i / stations) for i in range(stations + 1)]
    verts, faces = loft(rows, False, False, closed=False)
    geo.add((verts, faces), wood, "M_Wood", closed=False)
    # Its other side, seen from the deck.
    inside = [section(-HALF - 0.5 + (2 * HALF + 1.0) * i / 18, True) for i in range(19)]
    verts, faces = loft(inside, False, False, closed=False)
    geo.add((verts, [tuple(reversed(f)) for f in faces]), lambda p: scale_color(wood(p), 0.7), "M_Wood", closed=False)
    # A rail along the edge.
    for side in (1, -1):
        line = [Vector((side * (beam_at(y) + 0.005), y, sheer_at(y) + 0.02)) for y in (-HALF - 0.55 + (2 * HALF + 1.1) * i / 22 for i in range(23))]
        geo.add(tube(line, 0.046, 6, up=(0, 0, 1)), wood, "M_Wood")
    # The planks one walks on, each a little different.
    rng = random.Random(5)
    y = -2.75
    while y < 2.95:
        wide = rng.uniform(0.20, 0.30)
        half = max(0.12, beam_at(y + wide / 2) - 0.06)
        tone = rng.uniform(0.7, 1.35)
        geo.add(place(box((half * 2, wide - 0.016, 0.045), 0.008), (0, y + wide / 2, DECK + rng.uniform(-0.008, 0.008)), (0, 0, rng.uniform(-0.8, 0.8))), lambda p, tone=tone: scale_color(wood(p + Vector((0, 0, 0.3))), tone), "M_Wood")
        y += wide
    # Ribs that look out over the deck.
    for y in (-2.1, -1.2, -0.3, 0.6, 1.5):
        for side in (1, -1):
            b = beam_at(y)
            geo.add(tube([(side * (b - 0.13), y, DECK), (side * (b - 0.065), y, DECK + 0.13), (side * (b - 0.03), y, sheer_at(y) + 0.01)], [0.035, 0.035, 0.028], 5), wood, "M_Wood")


def add_bands(geo):
    """The bands of a bronze drum along both sides: rings joined by slanting lines, between two rows of teeth."""
    def on_side(side, y, down):
        b = beam_at(y)
        a = 0.20 + down * 0.5
        top, keel = sheer_at(y), -0.26 + 0.34 * (abs(y) / HALF) ** 3
        return Vector((side * (b * math.cos(a) ** 0.62 + 0.030), y, top - (top - keel) * math.sin(a) ** 1.25))
    for side in (1, -1):
        for i in range(15):
            y = -2.52 + i * 0.36
            at = on_side(side, y, 0.36)
            way = Vector((side, 0, -0.18)).normalized()
            for r, wide in ((0.082, 0.013), (0.038, 0.012)):
                hoop = [at + Vector((0, math.cos(a) * r, math.sin(a) * r)) for a in (TAU * k / 10 for k in range(11))]
                geo.add(tube(hoop, wide, 4, up=way, cap=False), bronze, "M_Bronze")
            geo.add(place(sphere(0.017, 5, 4), at), bronze, "M_Bronze")
            if i < 14:
                far = on_side(side, y + 0.36, 0.36)
                geo.add(tube([at + Vector((0, 0.06, 0.055)), far + Vector((0, -0.06, -0.055))], 0.010, 4), bronze, "M_Bronze")
        for down in (0.02, 0.74):
            line = [on_side(side, -2.66 + 5.32 * k / 20, down) for k in range(21)]
            geo.add(tube(line, 0.014, 4), bronze, "M_Bronze")


# --- Its ends ---------------------------------------------------------------------------------

def add_bow(geo):
    """The head of a bird on a long neck. Its beak is open, and its eye is the eye of a drum: ring round ring."""
    neck = [Vector((0, y, z)) for y, z in ((-2.55, 0.10), (-3.15, 0.36), (-3.60, 0.84), (-3.80, 1.42), (-3.82, 1.90), (-3.92, 2.22))]
    geo.add(tube(neck, [0.10, 0.20, 0.20, 0.165, 0.165, 0.12], 10, up=(1, 0, 0), flatten=1.35), wood, "M_Wood")
    head = Vector((0, -3.98, 2.20))
    geo.add(place(sphere(1.0, 14, 9), head, scale=(0.17, 0.30, 0.22)), wood, "M_Wood")
    # Beak: two blades, the upper one hooked at its tip.
    upper = [head + Vector((0, y, z)) for y, z in ((-0.18, 0.05), (-0.46, 0.08), (-0.80, 0.04), (-1.10, -0.07), (-1.22, -0.20))]
    lower = [head + Vector((0, y, z)) for y, z in ((-0.16, -0.10), (-0.42, -0.17), (-0.72, -0.24), (-0.98, -0.34))]
    ivory = lambda p: mix(WOOD_PALE, BONE, smooth(-4.25, -4.75, p.y) * 0.85 + 0.1)
    geo.add(tube(upper, [0.105, 0.085, 0.060, 0.035, 0.006], 8, up=(1, 0, 0), flatten=1.5), ivory, "M_Cloth")
    geo.add(tube(lower, [0.080, 0.062, 0.040, 0.006], 8, up=(1, 0, 0), flatten=1.1), ivory, "M_Cloth")
    for side in (1, -1):
        eye = head + Vector((side * 0.155, -0.05, 0.05))
        for r, out, wide in ((0.115, 0.0, 0.018), (0.074, 0.016, 0.014)):
            hoop = [eye + Vector((side * out, math.cos(a) * r, math.sin(a) * r)) for a in (TAU * k / 14 for k in range(15))]
            geo.add(tube(hoop, wide, 5, up=(1, 0, 0), cap=False), bronze, "M_Bronze")
        geo.add(place(sphere(0.040, 8, 6), eye + Vector((side * 0.020, 0, 0))), WHITE, "M_Glow")
    # The crest that streams back from it, as on the drums.
    for k, (up, long) in enumerate(((0.20, 0.95), (0.12, 0.80), (0.02, 0.62))):
        root = head + Vector((0, 0.16, up))
        line = [root, root + Vector((0, long * 0.35, 0.20 - k * 0.05)), root + Vector((0, long * 0.72, 0.24 - k * 0.10)), root + Vector((0, long, 0.12 - k * 0.14)), root + Vector((0, long * 0.98, 0.0 - k * 0.14))]
        geo.add(tube(line, [0.060, 0.055, 0.045, 0.030, 0.006], 6, up=(1, 0, 0), flatten=1.4), wood, "M_Wood")
    for z in (1.18, 1.32, 1.46):
        geo.add(tube([Vector((math.cos(a) * 0.185, -3.79 + math.sin(a) * 0.245 + (1.32 - z) * -0.12, z + math.sin(a) * 0.05)) for a in (TAU * k / 14 for k in range(15))], 0.020, 5, cap=False), bronze, "M_Bronze")


def add_stern(geo):
    """Tail feathers, five of them, that open like a hand."""
    post = [Vector((0, y, z)) for y, z in ((2.55, 0.10), (3.15, 0.36), (3.55, 0.82), (3.72, 1.32))]
    geo.add(tube(post, [0.10, 0.19, 0.17, 0.11], 9, up=(1, 0, 0), flatten=1.35), wood, "M_Wood")
    root = Vector((0, 3.68, 1.22))
    for i, (a, long) in enumerate(((-26, 0.95), (-4, 1.25), (18, 1.38), (40, 1.22), (62, 0.92))):
        a = math.radians(a)
        way = Vector((0, math.sin(a), math.cos(a)))
        bend = Vector((0, math.cos(a), -math.sin(a)))
        line = [root + way * long * t + bend * 0.30 * t * t for t in (0.0, 0.3, 0.6, 0.85, 1.0)]
        geo.add(tube(line, [0.050, 0.085, 0.110, 0.085, 0.010], 6, up=(1, 0, 0), flatten=0.9), lambda p: wood(p + Vector((0, 0, 0.4))), "M_Wood")
        for side in (1, -1):
            # A ring at the end of every feather, like the eye of a peacock.
            eye = line[3] + Vector((side * 0.085, 0, 0))
            hoop = [eye + bend * math.cos(b) * 0.052 + way * math.sin(b) * 0.070 for b in (TAU * k / 10 for k in range(11))]
            geo.add(tube(hoop, 0.012, 4, up=(1, 0, 0), cap=False), bronze, "M_Bronze")


# --- On deck -----------------------------------------------------------------------------------

def add_drum(geo):
    """A drum of bronze under the middle of the boat's back, and a star on its face."""
    foot = Vector((0, -0.55, DECK + 0.03))
    shape = [(0.40, 0.0), (0.385, 0.05), (0.31, 0.22), (0.30, 0.34), (0.36, 0.44), (0.415, 0.52), (0.42, 0.585), (0.435, 0.60), (0.435, 0.625), (0.0, 0.625)]
    geo.add(place(lathe(shape, 22, cap_start=False), foot), bronze, "M_Bronze")
    top = foot + Vector((0, 0, 0.63))
    for r in (0.37, 0.30, 0.225):
        geo.add(tube([top + Vector((math.cos(a) * r, math.sin(a) * r, 0)) for a in (TAU * k / 20 for k in range(21))], 0.009, 4, cap=False), bronze, "M_Bronze")
    # The sun in the middle has fourteen rays on the oldest of them.
    for k in range(14):
        a = TAU * k / 14
        out, aside = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        geo.add(([top + out * 0.05 + aside * 0.018, top + out * 0.05 - aside * 0.018, top + out * 0.19, top + out * 0.05 + aside * 0.018 + Vector((0, 0, 0.012)), top + out * 0.05 - aside * 0.018 + Vector((0, 0, 0.012)), top + out * 0.19 + Vector((0, 0, 0.004))],
                 [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)]), WHITE, "M_Glow")
    geo.add(place(sphere(0.055, 10, 4, (1, 1, 0.35)), top), WHITE, "M_Glow")
    for a in (0.6, 2.54, 3.74, 5.68):
        # Ropes that keep it where it is.
        out = Vector((math.cos(a), math.sin(a), 0))
        geo.add(tube([foot + out * 0.34 + Vector((0, 0, 0.36)), foot + out * 0.52 + Vector((0, 0, 0.16)), foot + out * 0.62], 0.016, 5), rope, "M_Cloth")


def add_hooks(geo):
    """Bent rods on both sides, each with a hook at its end."""
    for along in LAMPS:
        for side in (1, -1):
            y = -along
            b, top = beam_at(y), sheer_at(y)
            line = [(side * (b - 0.02), y, top - 0.18), (side * (b + 0.01), y, top + 0.35), (side * (b + 0.04), y, HOOK - 0.18), (side * (0.60 * b + 0.42), y, HOOK + 0.06), (side * OUT, y, HOOK + 0.045), (side * (OUT + 0.02), y, HOOK)]
            geo.add(tube(line, [0.032, 0.029, 0.025, 0.021, 0.016, 0.010], 6), wood, "M_Wood")
            geo.add(tube([Vector((side * (b + 0.012), y, top + 0.03 + 0.022 * k)) + Vector((math.cos(k * 2.1) * 0.036, math.sin(k * 2.1) * 0.036, 0)) for k in range(7)], 0.012, 4), rope, "M_Cloth")
    # A coil of rope, and a few bones somebody has left behind.
    for k in range(3):
        geo.add(place(tube([(math.cos(a) * (0.17 - 0.02 * k), math.sin(a) * (0.17 - 0.02 * k), 0) for a in (TAU * i / 14 for i in range(15))], 0.028, 5, cap=False), (0.26, 1.35, DECK + 0.045 + 0.045 * k)), rope, "M_Cloth")
    skull = Vector((-0.30, 0.52, DECK + 0.12))
    geo.add(place(sphere(1.0, 10, 7), skull, (0, 0, 24), (0.088, 0.112, 0.090)), BONE, "M_Cloth")
    geo.add(place(box((0.10, 0.06, 0.05), 0.012), skull + Vector((-0.03, -0.09, -0.065)), (0, 0, 24)), BONE, "M_Cloth")
    for side in (1, -1):
        geo.add(place(sphere(0.024, 6, 4), skull + Vector((side * 0.036 - 0.035, -0.092, 0.004))), SCORCH, "M_Cloth")


# --- The ferryman ------------------------------------------------------------------------------

def add_ferryman(geo):
    at = Vector((0, STERN, DECK))
    rng = random.Random(11)
    # A robe with nobody in it, torn at the hem. Folds run down it.
    n = 22
    rows = []
    for z, rx, ry, lean in ((0.02, 0.40, 0.36, 0.05), (0.22, 0.345, 0.31, 0.04), (0.55, 0.275, 0.235, 0.02), (0.88, 0.235, 0.185, 0.0), (1.12, 0.250, 0.175, -0.02), (1.30, 0.262, 0.165, -0.05), (1.42, 0.200, 0.140, -0.08), (1.50, 0.105, 0.105, -0.10)):
        row = []
        for i in range(n):
            a = TAU * i / n
            fold = 1 + 0.085 * math.sin(a * 7 + z * 1.5) * smooth(1.2, 0.2, z)
            hem = 0.16 * abs(noise.noise(Vector((i * 0.9, 3.3, 0)))) * smooth(0.3, 0.0, z)
            row.append(at + Vector((math.cos(a) * rx * fold, math.sin(a) * ry * fold + lean, z + hem)))
        rows.append(row)
    geo.add(loft(rows, True, True), robe, "M_Cloth")
    # A hood over darkness, and two eyes in it.
    head = at + Vector((0, -0.13, 1.66))
    geo.add(place(sphere(1.0, 14, 9), head + Vector((0, 0.035, 0.0)), scale=(0.165, 0.185, 0.205)), robe, "M_Cloth")
    rim = [head + Vector((math.cos(a) * 0.125, -0.125 - 0.035 * math.sin(a), math.sin(a) * 0.165 - 0.01)) for a in (TAU * k / 16 for k in range(17))]
    geo.add(tube(rim, 0.034, 6, cap=False), robe, "M_Cloth")
    geo.add(place(sphere(1.0, 12, 7), head + Vector((0, -0.095, -0.01)), scale=(0.115, 0.070, 0.150)), SCORCH, "M_Cloth")
    for side in (1, -1):
        geo.add(place(sphere(1.0, 7, 5), head + Vector((side * 0.045, -0.160, 0.015)), (0, side * -14, 0), (0.020, 0.010, 0.011)), WHITE, "M_Glow")
    # The crown of feathers of the people on the drums.
    band = [head + Vector((math.cos(a) * 0.172, 0.03 + math.sin(a) * 0.190, 0.085 + 0.02 * math.sin(a))) for a in (TAU * k / 18 for k in range(19))]
    geo.add(tube(band, 0.022, 5, cap=False), bronze, "M_Bronze")
    for k in range(9):
        a = math.radians(-74 + 148 * k / 8)
        long = 0.62 + 0.20 * math.cos(a) + rng.uniform(-0.03, 0.03)
        root = head + Vector((math.sin(a) * 0.150, 0.075, 0.075 + math.cos(a) * 0.045))
        out = Vector((math.sin(a) * 0.86, 0.10, math.cos(a))).normalized()
        line = [root, root + out * long * 0.35 + Vector((0, 0.02, 0)), root + out * long * 0.72 + Vector((0, 0.08, 0)), root + out * long + Vector((0, 0.20, 0))]
        far = root + out * long
        paint = lambda p, root=root, far=far: mix(PLUME, PLUME_TIP, smooth(0.55, 0.9, (p - root).length / (far - root).length))
        geo.add(tube(line, [0.016, 0.040, 0.046, 0.005], 6, up=(1, 0, 0), flatten=0.35), paint, "M_Cloth")
    # Sleeves that reach for the pole, one hand above the other. Of the hands there are only bones.
    for side, height in ((1, 0.20), (-1, -0.24)):
        shoulder = at + Vector((side * 0.21, -0.05, 1.34))
        hand = GRIP + Vector((side * 0.030, 0.03, height))
        elbow = (shoulder + hand) / 2 + Vector((side * 0.17, 0.05, -0.17))
        geo.add(tube([shoulder, elbow, elbow.lerp(hand, 0.62), hand + (elbow - hand).normalized() * 0.09], [0.095, 0.105, 0.125, 0.115], 9), robe, "M_Cloth")
        geo.add(tube([elbow.lerp(hand, 0.6), hand], [0.026, 0.026], 6), BONE, "M_Cloth")
        for f in range(4):
            z = -0.045 + 0.030 * f
            geo.add(tube([hand + Vector((side * 0.026, 0.03, z)), hand + Vector((0, -0.052, z + 0.004)), hand + Vector((-side * 0.045, 0.0, z))], [0.012, 0.012, 0.007], 5), BONE, "M_Cloth")


def add_pole(geo):
    """A long staff, shod with bronze. The game turns it round the hands that hold it."""
    line = [Vector((0, 0.012 * math.sin(z * 2.0), z)) for z in (-2.35, -1.6, -0.8, 0.0, 0.8, 1.45)]
    geo.add(tube(line, [0.030, 0.034, 0.036, 0.036, 0.034, 0.030], 8), wood, "M_Wood")
    geo.add(place(lathe([(0.0, -3.02), (0.022, -2.80), (0.052, -2.50), (0.030, -2.42), (0.044, -2.34), (0.036, -2.22)], 6, cap_start=False, cap_end=False), (0, 0, 0)), bronze, "M_Bronze")
    # On top the sun of the drums, with a ring round it.
    top = Vector((0, 0, 1.62))
    geo.add(tube([top + Vector((math.cos(a) * 0.15, 0, math.sin(a) * 0.15)) for a in (TAU * k / 16 for k in range(17))], 0.018, 5, cap=False), bronze, "M_Bronze")
    geo.add(place(sphere(0.060, 9, 6), top), WHITE, "M_Glow")
    for k in range(8):
        a = TAU * k / 8
        out = Vector((math.cos(a), 0, math.sin(a)))
        geo.add(tube([top + out * 0.055, top + out * 0.150], [0.012, 0.007], 4), bronze, "M_Bronze")


# --- A lantern --------------------------------------------------------------------------------

def add_lamp(geo):
    """Paper on ribs of bamboo, long and narrow, with a word on it that has run in the rain. Its light is a mesh of its own colour."""
    n, tall = 10, 0.44
    top = -0.16
    profile = [(0.082, top), (0.135, top - 0.05), (0.158, top - 0.14), (0.162, top - 0.24), (0.148, top - 0.35), (0.098, top - tall)]
    rows = [ring((0, 0, z), r * (1.0 if k % 2 else 0.985), n=n) for k, (r, z) in enumerate(profile)]
    verts, faces = loft(rows, False, False)
    geo.add((verts, faces), lambda p: mix(PAPER, PAPER_OLD, 0.4 + 0.9 * fbm(p, 6.0, 51)), "M_Leaf", closed=False)
    for k in range(n // 2):
        a = TAU * (k * 2 + 0.0) / n
        geo.add(tube([Vector((math.cos(a) * (r + 0.004), math.sin(a) * (r + 0.004), z)) for r, z in profile], 0.007, 3), rope, "M_Cloth")
    for z, r in ((top + 0.008, 0.092), (top - tall - 0.008, 0.106)):
        geo.add(place(lathe([(r - 0.02, z - 0.022), (r, z - 0.018), (r, z + 0.018), (r - 0.02, z + 0.022)], n, True, True), (0, 0, 0)), wood, "M_Cloth")
    # The ring and cord it hangs by, and a tassel below.
    geo.add(tube([(0, 0, 0.0), (0.004, 0, -0.07), (0, 0, top + 0.02)], 0.009, 4), rope, "M_Cloth")
    geo.add(place(lathe([(0.012, top - tall - 0.03), (0.022, top - tall - 0.07), (0.034, top - tall - 0.24), (0.0, top - tall - 0.25)], 7, cap_start=False), (0, 0, 0)), INK, "M_Cloth")


def build(out_dir):
    body, man, pole, lamp = Geo(), Geo(), Geo(), Geo()
    add_hull(body)
    add_bands(body)
    add_bow(body)
    add_stern(body)
    add_drum(body)
    add_hooks(body)
    add_ferryman(man)
    add_pole(pole)
    add_lamp(lamp)
    hull = body.build("ferry_body", sharp=42)
    ferryman = man.build("ferry_man", sharp=55)
    staff = pole.build("ferry_pole", sharp=42)
    lantern = lamp.build("ferry_lamp", sharp=45)
    scene.bake_ao([hull, ferryman], distance=0.6, strength=0.75, rays=48)
    scene.bake_ao([staff], distance=0.2, strength=0.5, rays=24)
    # Where the hands hold the pole.
    staff["grip"] = [round(c, 4) for c in (GRIP.x, GRIP.z, -GRIP.y)]
    scene.export_glb(os.path.join(out_dir, "ferry.glb"), [hull, ferryman, staff, lantern])
    for name, geo in (("body", body), ("man", man), ("pole", pole), ("lamp", lamp)):
        print("FERRY", name, geo.triangles())
