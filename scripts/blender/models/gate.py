"""Quỷ Môn, the gate to the world below.

Black lacquer on wet stone under a roof that turns up at its corners, and on
the edge of that roof the bronze face of a hổ phù, the tiger that guards what
must stay shut. Along the ridge stand small cups, one for each soul it can
take back; the game lights them. It has no clips: doors, roof, posts and face
hang from bones of their own, and the game moves those (src/render/actors/gate.ts).
"""

import math
import os
import random

from mathutils import Matrix, Vector, noise

from lib import rig, scene
from lib.geo import TAU, Geo, box, lathe, loft, mix, place, ring, scale_color, sphere, srgb, trs, tube

STONE, STONE_DARK, STONE_PALE = srgb("#666b70"), srgb("#2f3338"), srgb("#9a9d9b")
MOSS, MOSS_DARK = srgb("#66753c"), srgb("#2c3a24")
LACQUER, LACQUER_WORN, OXBLOOD = srgb("#1b181d"), srgb("#4a3a3c"), srgb("#4b1a1a")
TILE, TILE_DARK, TILE_PALE = srgb("#39414d"), srgb("#1c2027"), srgb("#66707c")
BRONZE, BRONZE_WORN, VERDIGRIS = srgb("#5f4e30"), srgb("#a78a4c"), srgb("#41675c")
IRON, RUST = srgb("#3d4149"), srgb("#5a3a27")
PAPER, PAPER_OLD, INK = srgb("#cdb878"), srgb("#8b7445"), srgb("#8e1f18")
BONE = srgb("#d8cdb0")
SCORCH = srgb("#0d0c0f")
WHITE = (1.0, 1.0, 1.0)

FLOOR = 0.20
POST = 1.24
HINGE = Vector((1.005, -0.06, 0))
DOOR = 0.975          # width of one wing
SILL, HEAD = FLOOR + 0.03, 2.30
FACE = Vector((0, -1.02, 3.56))
LAMPS = 12


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, scale, seed):
    return noise.fractal(Vector(p) * scale + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, 3)


# --- What things are painted like -----------------------------------------------------------

def stone(p):
    c = mix(STONE, STONE_PALE, 0.35 + 0.8 * fbm(p, 2.6, 3))
    c = scale_color(c, 1.0 + 0.3 * fbm(p, 9.0, 4))
    # Wet and dark where it stands in the water, green above that.
    c = mix(c, MOSS, 0.7 * smooth(0.05, 0.5, fbm(p, 3.1, 7) + 0.25) * smooth(1.1, 0.1, p.z))
    return mix(STONE_DARK, c, smooth(-0.1, 0.22, p.z))


def plinth(p):
    """The same stone for the large blocks, which have corners only at their edges."""
    c = scale_color(mix(STONE, STONE_PALE, 0.25), 1.0 + 0.25 * fbm(p, 1.7, 5))
    return mix(STONE_DARK, mix(c, MOSS, 0.22), smooth(-0.1, 0.2, p.z))


def lacquer(p):
    grain = fbm((p.x * 9, p.y * 9, p.z * 1.1), 1.0, 12)
    c = mix(LACQUER, OXBLOOD, 0.42 + 0.7 * fbm(p, 1.4, 11))
    return mix(c, LACQUER_WORN, 0.75 * smooth(0.16, 0.5, grain))


def bronze(p):
    c = mix(BRONZE, BRONZE_WORN, 0.4 + 0.9 * fbm(p, 6.0, 21))
    return mix(c, VERDIGRIS, 0.75 * smooth(0.05, 0.42, fbm(p, 3.7, 22)))


def iron(p):
    return mix(IRON, RUST, smooth(0.0, 0.5, fbm(p, 7.0, 31)))


def tiles(p):
    c = mix(TILE, TILE_PALE, 0.25 + 0.9 * fbm(p, 4.0, 41))
    c = mix(c, MOSS_DARK, 0.6 * smooth(0.1, 0.45, fbm(p, 2.2, 42)))
    return scale_color(c, 1.0 + 0.4 * fbm(p, 14.0, 43))


# --- The parts --------------------------------------------------------------------------------

def add_plinth(geo):
    for size, at in (((3.72, 1.62, 0.60), (0, 0.02, FLOOR - 0.30)), ((2.50, 0.46, 0.52), (0, -0.99, FLOOR - 0.36)), ((2.90, 0.40, 0.50), (0, -1.32, FLOOR - 0.45))):
        geo.add(place(box(size, 0.045), at), plinth, "M_Stone", "root")
    # A sill of worn wood, over which one steps.
    geo.add(place(box((2.06, 0.20, 0.13), 0.02), (0, -0.05, FLOOR + 0.02)), lacquer, "M_Wood", "root")


def add_post(geo, side):
    bone = "post_L" if side > 0 else "post_R"
    x = side * POST
    foot = [(0.37, FLOOR - 0.02), (0.38, FLOOR + 0.07), (0.33, FLOOR + 0.10), (0.36, FLOOR + 0.17), (0.35, FLOOR + 0.24), (0.27, FLOOR + 0.31), (0.23, FLOOR + 0.33)]
    geo.add(place(lathe(foot, 18, cap_start=False, cap_end=True), (x, 0, 0)), stone, "M_Stone", "root")
    shaft = [(0.225, FLOOR + 0.30), (0.232, 0.9), (0.225, 1.7), (0.205, 2.6), (0.190, 3.42)]
    geo.add(place(lathe(shaft, 16), (x, 0, 0)), lacquer, "M_Wood", bone)
    for z, r in ((0.66, 0.240), (0.76, 0.240), (2.46, 0.222), (2.56, 0.220)):
        geo.add(place(lathe([(r - 0.02, z - 0.03), (r + 0.012, z - 0.022), (r + 0.012, z + 0.022), (r - 0.02, z + 0.03)], 16, False, False), (x, 0, 0)), bronze, "M_Bronze", bone)
    # A pillar of stone beside it, with the bud of a lotus on top, as in front of every temple.
    px = side * 1.72
    geo.add(place(box((0.36, 0.40, 1.12), 0.03), (px, -0.10, FLOOR + 0.52)), stone, "M_Stone", "root")
    geo.add(place(box((0.46, 0.50, 0.11), 0.025), (px, -0.10, FLOOR + 1.10)), stone, "M_Stone", "root")
    bud = [(0.10, 1.35), (0.17, 1.40), (0.13, 1.46), (0.18, 1.55), (0.185, 1.64), (0.13, 1.76), (0.05, 1.86), (0.0, 1.92)]
    geo.add(place(lathe(bud, 10, cap_start=False), (px, -0.10, 0)), stone, "M_Stone", "root")


def add_chains(geo):
    """Links that hang from the corners of the roof, each with a bell of bronze."""
    link = [Vector((math.cos(a) * 0.030, 0, math.sin(a) * 0.052)) for a in (TAU * i / 8 for i in range(9))]
    for side in (1, -1):
        x, y, top = side * 2.10, -0.80, 3.78
        for i in range(9):
            turn = 90 if i % 2 else 0
            geo.add(place(tube(link, 0.011, 4, cap=False), (x, y, top - 0.05 - 0.078 * i), (0, 0, turn + 20)), iron, "M_Iron", "roof")
        z = top - 0.05 - 0.078 * 9
        bell = [(0.0, z + 0.03), (0.05, z + 0.02), (0.085, z - 0.04), (0.095, z - 0.16), (0.125, z - 0.24), (0.118, z - 0.25), (0.08, z - 0.16)]
        geo.add(place(lathe(bell[::-1], 10, False, False), (x, y, 0)), bronze, "M_Bronze", "roof", closed=False)
        geo.add(place(sphere(0.045, 8, 5), (x, y, z - 0.23)), WHITE, "M_Glow", "roof")


def add_beams(geo):
    def beam(half, z, height, depth, y=0.0):
        geo.add(place(box((half * 2, depth, height), 0.025), (0, y, z)), lacquer, "M_Wood", "roof")
        for side in (1, -1):
            # The ends are shod with bronze.
            geo.add(place(box((0.13, depth + 0.03, height + 0.03), 0.012), (side * (half - 0.05), y, z)), bronze, "M_Bronze", "roof")
    beam(1.66, 2.84, 0.25, 0.36)
    beam(1.86, 3.36, 0.22, 0.44)
    geo.add(place(box((2.24, 0.12, 0.36)), (0, 0.02, 3.12)), lacquer, "M_Wood", "roof")
    # Between the lintel and the doors, a board with a row of teeth in front of it.
    geo.add(place(box((2.06, 0.12, 0.48)), (0, 0.05, 2.52)), lacquer, "M_Wood", "roof")
    for i in range(9):
        x = (i - 4) * 0.215
        long = 0.34 if i in (2, 6) else 0.20
        geo.add(place(lathe([(0.0, -long), (0.030, -long * 0.55), (0.052, -0.02), (0.05, 0.03)], 7), (x, -0.20, 2.70)), lambda p: mix(BONE, BRONZE, smooth(2.52, 2.70, p.z)), "M_Bronze", "roof")
    # Brackets that carry the eaves.
    for x in (-1.24, -0.62, 0.62, 1.24):
        for k, (reach, z) in enumerate(((0.46, 3.18), (0.72, 3.34), (0.92, 3.50))):
            geo.add(place(box((0.13, reach * 2, 0.11), 0.015), (x, 0, z)), lacquer, "M_Wood", "roof")
            if k < 2:
                for y in (-1, 1):
                    geo.add(place(box((0.20, 0.13, 0.07), 0.012), (x, y * (reach - 0.05), z + 0.08)), bronze, "M_Bronze", "roof", smooth=False)


def add_chamber(geo):
    """What lies behind the doors: nothing, with walls round it."""
    for side in (1, -1):
        geo.add(place(box((0.07, 0.62, HEAD - FLOOR + 0.2)), (side * 1.04, 0.28, (HEAD + FLOOR) / 2)), SCORCH, "M_Wood", "root")
    geo.add(place(box((2.14, 0.08, 2.62)), (0, 0.60, FLOOR + 1.30)), lacquer, "M_Wood", "root")
    geo.add(place(box((2.14, 0.62, 0.08)), (0, 0.28, HEAD + 0.12)), SCORCH, "M_Wood", "roof")
    for x in (-0.7, 0, 0.7):
        geo.add(place(box((0.12, 0.10, 2.5), 0.015), (x, 0.66, FLOOR + 1.25)), lacquer, "M_Wood", "root")


# --- The roof -----------------------------------------------------------------------------------

HALF, EAVE, RIDGE = 1.98, 1.00, 4.30


def roof_at(u, v):
    """A point on the roof: u is -1..1 along the ridge, v is 0 at the ridge and 1 (or -1) at the eaves."""
    a, w = abs(u), abs(v)
    z = RIDGE + 0.10 * a * a - 0.80 * (1.5 * w - 0.5 * w * w) + 0.40 * a ** 3.2 * w ** 1.6
    return Vector((u * (HALF + 0.24 * w * a), v * EAVE, z))


def add_roof(geo):
    cols, rows = 16, 6
    top = [[roof_at(2 * i / cols - 1, v) for i in range(cols + 1)] for v in (k / rows * 2 - 1 for k in range(rows + 1))]
    under = [[p - Vector((0, 0, 0.10)) for p in row] for row in top]
    # One closed shell: over the top from eave to eave, and back beneath.
    shell = top + under[::-1]
    verts = [p for row in shell for p in row]
    n, m = cols + 1, len(shell)
    faces = [(k * n + i, k * n + i + 1, ((k + 1) % m) * n + i + 1, ((k + 1) % m) * n + i) for k in range(m) for i in range(cols)]
    for i in (0, cols):
        faces.append(tuple(k * n + i for k in range(m)))
    geo.add((verts, faces), lambda p: scale_color(tiles(p), 0.6), "M_Stone", "roof")
    # Rows of round tiles, each with a disc of bronze at its end.
    ribs = 19
    for i in range(ribs):
        u = (2 * i / (ribs - 1) - 1) * 0.985
        for side in (1, -1):
            line = [roof_at(u, side * v) + Vector((0, 0, 0.012)) for v in (0.05, 0.28, 0.52, 0.76, 1.02)]
            geo.add(tube(line, 0.056, 6, cap=False), tiles, "M_Stone", "roof", closed=False)
            end = line[-1]
            way = (line[-1] - line[-2]).normalized()
            geo.add(loft([ring(end - way * 0.01, 0.060, n=8, z_axis=way), ring(end + way * 0.018, 0.060, n=8, z_axis=way), ring(end + way * 0.028, 0.030, n=8, z_axis=way)], False), bronze, "M_Bronze", "roof")
    # The ridge, whose ends curl up like flames.
    line = [roof_at(u, 0) + Vector((0, 0, 0.07)) for u in (i / 8 for i in range(-8, 9))]
    curl = ((0.10, 0.03), (0.21, 0.12), (0.26, 0.26), (0.20, 0.40), (0.08, 0.46), (0.02, 0.38))
    for side in (-1, 1):
        tip = [line[0 if side < 0 else -1] + Vector((side * d, 0, h)) for d, h in curl]
        line = tip[::-1] + line if side < 0 else line + tip
    wide = [0.018, 0.045, 0.075, 0.095, 0.105, 0.110]
    geo.add(tube(line, wide + [0.115] * 17 + wide[::-1], 8, up=(0, 1, 0)), tiles, "M_Stone", "roof")
    for side in (1, -1):
        # And two more flames behind each of them.
        for back, height in ((0.26, 0.30), (0.50, 0.20)):
            foot = roof_at(side * (1 - back / HALF), 0) + Vector((0, 0, 0.12))
            geo.add(tube([foot, foot + Vector((side * 0.05, 0, height * 0.5)), foot + Vector((side * 0.16, 0, height * 0.9)), foot + Vector((side * 0.13, 0, height * 1.15))], [0.055, 0.048, 0.030, 0.006], 6), tiles, "M_Stone", "roof")
        for v in (-1, 1):
            # The hips end in hooks.
            hip = [roof_at(side, v * w) + Vector((0, 0, 0.03)) for w in (0.1, 0.4, 0.7, 1.0)]
            hip += [hip[-1] + Vector((side * d, v * d * 0.8, h)) for d, h in ((0.10, 0.10), (0.13, 0.24), (0.06, 0.33))]
            geo.add(tube(hip, [0.07, 0.07, 0.07, 0.07, 0.055, 0.035, 0.008], 6), tiles, "M_Stone", "roof")


def lamps():
    """Where the cups stand, from the middle outwards, now left, now right."""
    out = []
    for i in range(LAMPS):
        side = 1 if i % 2 == 0 else -1
        x = 0.34 + 0.195 * (i // 2)
        p = roof_at(side * x / HALF, 0)
        out.append(Vector((side * x, 0, p.z + 0.165)))
    return out


def add_ridge(geo):
    for at in lamps():
        cup = [(0.020, -0.03), (0.024, 0.025), (0.052, 0.050), (0.058, 0.085), (0.042, 0.078), (0.0, 0.055)]
        geo.add(place(lathe(cup, 8, cap_start=False), at), bronze, "M_Bronze", "roof")
    # A dark moon in a cloud of bronze.
    middle = roof_at(0, 0) + Vector((0, 0, 0.36))
    geo.add(place(sphere(0.135, 14, 9), middle), WHITE, "M_Glow", "roof")
    for i in range(7):
        a = math.pi * (i / 6) - math.pi / 2
        out = Vector((math.sin(a), 0, math.cos(a)))
        side = Vector((out.z, 0, -out.x)) * (1 if i >= 3 else -1)
        geo.add(tube([middle + out * 0.13, middle + out * 0.21 + side * 0.02, middle + out * 0.29 + side * 0.07, middle + out * (0.36 if i % 2 else 0.31) + side * 0.05], [0.045, 0.045, 0.028, 0.005], 6), bronze, "M_Bronze", "roof")
    geo.add(place(lathe([(0.20, -0.30), (0.16, -0.22), (0.10, -0.16), (0.13, -0.10), (0.10, -0.06)], 10), middle), bronze, "M_Bronze", "roof")


# --- The face -------------------------------------------------------------------------------------

def add_face(geo):
    """Hổ phù: brows like clouds, eyes that start out of the head, and no lower jaw, since the gate itself is its mouth."""
    at = trs(FACE, (14, 0, 0))

    def add(shape, color=bronze, mat="M_Bronze", mirror=True, closed=True):
        for side in ((1, -1) if mirror else (1,)):
            verts = [at @ Vector((v.x * side, v.y, v.z)) for v in shape[0]]
            geo.add((verts, shape[1]), color, mat, "mask", closed=closed)

    def lump(centre, radii, n=12, rows=8):
        return place(sphere(1.0, n, rows), centre, scale=radii)

    add(lump((0, 0.10, 0.06), (0.60, 0.22, 0.46), 18, 10), mirror=False)
    add(lump((0, -0.06, 0.27), (0.24, 0.15, 0.19)), mirror=False)
    # Snout, nostrils, cheeks and the lip the fangs come out of.
    add(lump((0, -0.20, -0.13), (0.17, 0.15, 0.115)), mirror=False)
    add(lump((0.085, -0.29, -0.15), (0.068, 0.062, 0.054), 9, 6))
    add(lump((0.27, -0.10, -0.15), (0.19, 0.16, 0.14)))
    add(tube([(0.0, -0.22, -0.275), (0.16, -0.23, -0.262), (0.33, -0.16, -0.25), (0.46, -0.04, -0.17), (0.52, 0.02, -0.03)], [0.052, 0.056, 0.056, 0.046, 0.018], 8))
    ivory = lambda p: mix(BONE, BRONZE_WORN, smooth(FACE.z - 0.42, FACE.z - 0.26, p.z))
    for x, y, long, r in ((0.045, -0.235, 0.09, 0.030), (0.125, -0.24, 0.11, 0.034), (0.225, -0.215, 0.29, 0.050), (0.325, -0.165, 0.12, 0.034), (0.405, -0.10, 0.10, 0.030)):
        add(tube([(x, y, -0.27), (x * 1.03, y - 0.03, -0.27 - long * 0.55), (x * 0.98, y - 0.005, -0.27 - long)], [r, r * 0.72, 0.003], 7), ivory)
    # Eyes in heavy lids, under brows that roll up at their ends.
    add(lump((0.215, -0.155, 0.085), (0.150, 0.095, 0.125)))
    add(lump((0.215, -0.222, 0.082), (0.088, 0.072, 0.080), 12, 8), WHITE, "M_Glow")
    brow = [(0.045, -0.235, 0.085), (0.105, -0.265, 0.185), (0.225, -0.255, 0.255), (0.36, -0.20, 0.255), (0.475, -0.13, 0.315), (0.505, -0.11, 0.425), (0.425, -0.12, 0.475), (0.375, -0.13, 0.42), (0.41, -0.135, 0.375)]
    add(tube(brow, [0.036, 0.060, 0.070, 0.066, 0.060, 0.050, 0.040, 0.030, 0.012], 8))
    # Ears, horns, and the mane, lock by lock like flames.
    add(tube([(0.47, 0.02, 0.24), (0.60, -0.02, 0.33), (0.70, 0.0, 0.47)], [0.085, 0.070, 0.006], 7, flatten=0.55))
    add(tube([(0.17, -0.06, 0.42), (0.21, -0.10, 0.56), (0.31, -0.08, 0.68), (0.44, -0.02, 0.74), (0.55, 0.0, 0.86)], [0.056, 0.050, 0.040, 0.027, 0.004], 7), lambda p: mix(BRONZE, BONE, 0.7))
    for x, z, a, long in ((0.52, 0.10, 78, 0.34), (0.54, -0.03, 98, 0.38), (0.50, -0.15, 118, 0.36), (0.42, -0.24, 140, 0.28)):
        a = math.radians(a)
        out, bend = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a))) * -1
        root = Vector((x, 0.02, z))
        add(tube([root, root + out * long * 0.4 - bend * 0.03 + Vector((0, -0.05, 0)), root + out * long * 0.78 + bend * 0.02, root + out * long + bend * 0.12], [0.074, 0.066, 0.040, 0.004], 7, flatten=0.7))
    # The mark of a king on its forehead.
    for z, half in ((0.40, 0.055), (0.345, 0.085), (0.29, 0.055)):
        add(place(box((half * 2, 0.03, 0.020)), (0, -0.205 + 0.18 * (z - 0.29), z)), WHITE, "M_Glow", mirror=False)


# --- The doors ----------------------------------------------------------------------------------

def add_door(geo, side):
    bone = "door_L" if side > 0 else "door_R"
    rng = random.Random(7 + side)
    tall, middle = HEAD - SILL, (HEAD + SILL) / 2

    def add(shape, color, mat, smooth_=True):
        """`shape` lies in the plane of the door, x from the hinge to the seam, its face towards -y."""
        verts = [Vector((HINGE.x - v.x, HINGE.y + v.y, v.z)) for v in shape[0]]
        geo.add(([Vector((v.x * side, v.y, v.z)) for v in verts], shape[1]), color, mat, bone, smooth=smooth_)

    planks = 4
    for i in range(planks):
        w = DOOR / planks
        tone = rng.uniform(0.75, 1.3)
        add(place(box((w - 0.012, 0.085, tall - rng.uniform(0.0, 0.03)), 0.012), (w * (i + 0.5), 0, middle)), lambda p, tone=tone: scale_color(lacquer(p), tone), "M_Wood")
    for z in (SILL + 0.16, middle - 0.18, HEAD - 0.20):
        add(place(box((DOOR - 0.05, 0.115, 0.10), 0.010), (DOOR / 2 - 0.02, 0, z)), iron, "M_Iron")
    for row in range(4):
        z = SILL + 0.40 + row * 0.46 + (0.06 if row > 1 else 0)
        for col in range(4):
            x = DOOR * (col + 0.5) / 4
            if row in (1, 2) and col == 3:
                continue  # the knocker's place
            add(place(lathe([(0.046, 0.0), (0.042, 0.022), (0.026, 0.040), (0.0, 0.047)], 8, cap_start=False), (x, -0.042, z), (90, 0, 0)), bronze, "M_Bronze")
    # A small beast that holds a ring in its teeth.
    knock = Vector((DOOR - 0.155, -0.075, middle + 0.05))
    add(place(sphere(1.0, 10, 7), knock, scale=(0.095, 0.055, 0.105)), bronze, "M_Bronze")
    for x in (-0.035, 0.035):
        add(place(sphere(0.022, 6, 4), knock + Vector((x, -0.05, 0.035))), WHITE, "M_Glow")
    hoop = [knock + Vector((math.sin(a) * 0.105, -0.045 - 0.02 * math.cos(a), -0.135 - math.cos(a) * 0.105)) for a in (TAU * i / 14 for i in range(15))]
    add(tube(hoop, 0.018, 6, cap=False), iron, "M_Iron")
    # Strips of paper that were meant to keep it shut.
    for x, z, turn, long in ((0.36, middle + 0.42, 9, 0.58), (0.60, middle - 0.42, -13, 0.46)):
        sheet = place(box((0.155, 0.008, long)), (0, 0, 0), (0, turn, 0))
        verts = [v + Vector((x, -0.062 - 0.012 * math.sin(v.z * 9), z)) for v in sheet[0]]
        add((verts, sheet[1]), lambda p: mix(PAPER, PAPER_OLD, 0.5 + 1.2 * fbm(p, 5.0, 51)), "M_Cloth", False)
        for k in range(4):
            mark = place(box((0.085 if k % 2 else 0.055, 0.004, 0.030)), (0, -0.007, long * (0.34 - 0.2 * k)), (0, 0, 0))
            turned = place(mark, (x, -0.066, z), (0, turn, 0))
            add(turned, INK, "M_Cloth", False)


def bones():
    up = Vector((0, 0, 0.3))
    out = [("root", None, (0, 0, 0), up)]
    for side, hand in ((1, "L"), (-1, "R")):
        at = Vector((side * POST, 0, FLOOR))
        out.append((f"post_{hand}", "root", at, at + up))
        hinge = Vector((side * HINGE.x, HINGE.y, SILL))
        out.append((f"door_{hand}", "root", hinge, hinge + up))
    beam = Vector((0, 0, 2.84))
    out.append(("roof", "root", beam, beam + up))
    out.append(("mask", "roof", FACE, FACE + up))
    core = Vector((0, -0.2, 1.3))
    out.append(("socket_core", "root", core, core + up))
    return out


def build(out_dir):
    geo = Geo()
    add_plinth(geo)
    add_chamber(geo)
    for side in (1, -1):
        add_post(geo, side)
        add_door(geo, side)
    add_beams(geo)
    add_roof(geo)
    add_ridge(geo)
    add_chains(geo)
    add_face(geo)
    body = geo.build("gate_body", sharp=42)
    scene.bake_ao([body], distance=0.7, strength=0.72, rays=48, floor=0.0)
    arm = rig.armature("gate_rig", bones())
    rig.skin(body, arm)
    # In the axes of the game: left, up, ahead.
    body["lamps"] = [round(c, 4) for p in lamps() for c in (p.x, p.z + 0.07, -p.y)]
    scene.export_glb(os.path.join(out_dir, "gate.glb"), [arm])
    print("GATE triangles", geo.triangles())
