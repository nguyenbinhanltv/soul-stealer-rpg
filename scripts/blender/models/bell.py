"""Hồng Chung, the great bell of a temple, in a rack of black lacquer.

It hangs from a bồ lao, the small dragon that roars when it is struck. Ribs divide
the bronze into panels, and in each upper one a sign is cut deep into it: waves for
water, a crescent for the moon, peaks for the mountain, and for the heart the star in
the middle of a bronze drum. Those cuts, the stars round the bosses and the ring
along the lip are a mesh of their own, which the game fills with light from the lip
up as the bell gathers its voice (src/render/world/greatBell.ts).

Bell and light are modelled round the point they hang from, PIVOT above the water.
"""

import math
import os

from mathutils import Matrix, Vector, noise

from lib import scene
from lib.geo import TAU, Geo, box, lathe, loft, mix, place, ring, scale_color, sphere, srgb, tube

STONE, STONE_DARK, STONE_PALE = srgb("#666b70"), srgb("#2f3338"), srgb("#9a9d9b")
MOSS = srgb("#66753c")
LACQUER, LACQUER_WORN, OXBLOOD = srgb("#1b181d"), srgb("#5a4540"), srgb("#5a1d1a")
BRONZE, BRONZE_WORN, VERDIGRIS = srgb("#463c2e"), srgb("#8c7852"), srgb("#3d6a60")
STROKE = 1.35                 # of every line that shines, against the numbers below
SOOT = srgb("#17130f")
WHITE = (1.0, 1.0, 1.0)

PIVOT = 2.50
SIZE = 1.14                   # of the bell, against the numbers below
LIP, CROWN = -1.66, -0.24     # heights below the pivot
POST, BEAM = 0.93, 2.68
TOP = 0.10                    # of the plinth

# Radius of the bronze at every height, from the lip up.
OUTER = [(0.500, -1.660), (0.548, -1.650), (0.556, -1.610), (0.538, -1.560), (0.506, -1.480), (0.484, -1.380), (0.468, -1.240), (0.458, -1.080),
         (0.450, -0.920), (0.440, -0.760), (0.426, -0.620), (0.402, -0.500), (0.362, -0.400), (0.300, -0.320), (0.210, -0.265), (0.100, -0.243), (0.0, -0.240)]


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, scale, seed):
    return noise.fractal(Vector(p) * scale + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, 3)


def stone(p):
    c = mix(STONE, STONE_PALE, 0.35 + 0.8 * fbm(p, 2.6, 3))
    c = mix(c, MOSS, 0.65 * smooth(0.0, 0.45, fbm(p, 3.1, 7) + 0.1))
    return mix(STONE_DARK, scale_color(c, 1.0 + 0.3 * fbm(p, 9.0, 4)), smooth(-0.12, 0.08, p.z))


def lacquer(p):
    grain = fbm((p.x * 3, p.y * 9, p.z * 2.0), 1.4, 12)
    c = mix(LACQUER, OXBLOOD, 0.5 + 0.8 * fbm(p, 1.7, 11))
    return mix(c, LACQUER_WORN, 0.8 * smooth(0.12, 0.45, grain))


def bronze(p):
    c = mix(BRONZE, BRONZE_WORN, 0.45 + 0.9 * fbm(p, 5.0, 21))
    # Green has run down from the crown, and settled above the lip.
    streak = fbm((p.x * 7, p.y * 7, p.z * 1.2), 1.0, 22)
    return mix(c, VERDIGRIS, 0.85 * smooth(0.0, 0.4, streak + 0.25 * smooth(-0.9, -0.3, p.z)))


def polished(p):
    """Where hands and beams have touched it for three hundred years."""
    return mix(bronze(p), BRONZE_WORN, 0.7)


# --- The bell ---------------------------------------------------------------------------------

def radius_at(z):
    for (r0, z0), (r1, z1) in zip(OUTER[2:], OUTER[3:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            return r0 + (r1 - r0) * t
    return OUTER[2][0] if z < OUTER[2][1] else 0.0


def on_bell(turn, z, out=0.0):
    """A point on the bronze: `turn` in radians from the front, to its left."""
    r = radius_at(z) + out
    return Vector((math.sin(turn) * r, -math.cos(turn) * r, z))


def hoop(z, half, out):
    r = radius_at(z)
    return lathe([(r - 0.01, z - half), (r + out, z - half * 0.6), (r + out, z + half * 0.6), (r - 0.01, z + half)], 40, False, False)


def add_bell(geo):
    geo.add(lathe(OUTER, 40, False, False), bronze, "M_Bronze")
    inner = [(0.500, -1.660), (0.455, -1.620), (0.425, -1.450), (0.405, -1.000), (0.370, -0.560), (0.270, -0.370), (0.0, -0.320)]
    verts, faces = lathe(inner, 24, False, False)
    geo.add((verts, [tuple(reversed(f)) for f in faces]), SOOT, "M_Bronze", closed=False)
    for z, half, out in ((-1.470, 0.016, 0.016), (-1.425, 0.012, 0.012), (-0.985, 0.012, 0.012), (-0.880, 0.012, 0.012), (-0.520, 0.014, 0.014)):
        geo.add(hoop(z, half, out), polished, "M_Bronze")
    # Pairs of ribs run down between the panels.
    for k in range(4):
        for off in (-0.085, 0.085):
            turn = TAU * (k + 0.5) / 4 + off
            for top, foot in ((-0.53, -0.87), (-0.995, -1.41)):
                line = [on_bell(turn, top + (foot - top) * t, 0.002) for t in (0, 0.33, 0.66, 1)]
                geo.add(tube(line, 0.010, 4, cap=False), polished, "M_Bronze", closed=False)
        # Where they cross the belt sits a boss, which is what the beam strikes.
        for turn in (TAU * (k + 0.5) / 4,):
            at = on_bell(turn, -0.932)
            stud = lathe([(0.092, -0.004), (0.090, 0.012), (0.066, 0.020), (0.060, 0.036), (0.038, 0.052), (0.0, 0.057)], 14, cap_start=False)
            facing = Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "X")
            geo.add(([at + facing @ v for v in stud[0]], stud[1]), polished, "M_Bronze")
    # Petals of a lotus round the lip, points up.
    petals = 20
    for i in range(petals):
        turn = TAU * i / petals
        rows = []
        for t, half in ((0.0, 0.060), (0.35, 0.070), (0.7, 0.048), (1.0, 0.004)):
            z = -1.635 + 0.135 * t
            lift = 0.017 * (1 - t * 0.6)
            rows.append([on_bell(turn + side * half / 0.53, z, lift if abs(side) < 0.5 else -0.004) for side in (-1, -0.45, 0.45, 1)])
        verts = [v for row in rows for v in row]
        faces = [(k * 4 + j, k * 4 + j + 1, k * 4 + j + 5, k * 4 + j + 4) for k in range(3) for j in range(3)]
        geo.add((verts, faces), polished, "M_Bronze", closed=False)


def add_dragon(geo):
    """Bồ lao: two heads that bite the crown, one back that arches between them through the ring of the rack."""
    back = [(-0.205, -0.262), (-0.235, -0.180), (-0.200, -0.085), (-0.110, -0.022), (0.0, 0.000), (0.110, -0.022), (0.200, -0.085), (0.235, -0.180), (0.205, -0.262)]
    geo.add(tube([(x, 0, z) for x, z in back], [0.050, 0.046, 0.042, 0.040, 0.040, 0.040, 0.042, 0.046, 0.050], 9), polished, "M_Bronze")
    for i in range(1, 8):
        # Fins along the spine.
        a, b = Vector((back[i][0], 0, back[i][1])), Vector((back[i][0] * 1.32, 0, back[i][1] + 0.075 - 0.10 * abs(back[i][0])))
        geo.add(tube([a, (a + b) / 2 + Vector((0, 0, 0.01)), b], [0.030, 0.020, 0.003], 5, flatten=0.45, up=(1, 0, 0)), polished, "M_Bronze")
    for side in (1, -1):
        head = Vector((side * 0.205, 0, -0.262))
        geo.add(place(sphere(1.0, 10, 7), head + Vector((side * 0.012, 0, 0.018)), scale=(0.068, 0.058, 0.056)), polished, "M_Bronze")
        for y in (-1, 1):
            geo.add(place(sphere(0.017, 6, 4), head + Vector((side * 0.048, y * 0.042, 0.040))), polished, "M_Bronze")
            geo.add(tube([head + Vector((side * 0.01, y * 0.035, 0.055)), head + Vector((side * -0.03, y * 0.075, 0.105)), head + Vector((side * -0.01, y * 0.095, 0.150))], [0.014, 0.011, 0.002], 5), polished, "M_Bronze")


# --- What shines ----------------------------------------------------------------------------------

def arc(x, y, r, start, end, steps):
    """Part of a circle, its angles in degrees against the clock from the right."""
    return [(x + r * math.cos(math.radians(start + (end - start) * i / steps)), y + r * math.sin(math.radians(start + (end - start) * i / steps))) for i in range(steps + 1)]


# Water, moon, mountain, heart: lines in a square from -1 to 1. No art of this game holds writing, nor what looks like it.
SIGNS = (
    [[(-0.95 + 1.9 * i / 16, y + 0.17 * math.sin(TAU * i / 8)) for i in range(17)] for y in (0.62, 0.0, -0.62)],
    [arc(-0.12, 0, 0.92, 48, 312, 18) + arc(0.27, 0, 0.72, 288, 72, 14)[1:-1] + arc(-0.12, 0, 0.92, 48, 48, 1)[:1]],
    [[(-1.0, -0.72), (-0.52, 0.22), (-0.28, -0.12), (0.12, 0.92), (0.50, 0.06), (0.66, 0.30), (1.0, -0.72), (-1.0, -0.72)], [(-0.12, 0.18), (0.06, 0.02), (0.20, 0.24), (0.36, 0.10)]],
    [arc(0, 0, 0.94, 0, 360, 24), [(math.cos(TAU * i / 16) * r, math.sin(TAU * i / 16) * r) for i in range(17) for r in ((0.66, 0.27)[i % 2],)]],
)


def add_stroke(geo, turn, middle, points, half):
    """A line cut into the bronze, `points` in metres to its left and up from the middle."""
    path = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        steps = max(1, round(math.hypot(x1 - x0, y1 - y0) / 0.045))
        path += [(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps) for i in range(steps)]
    path.append(points[-1])
    closed = math.dist(path[0], path[-1]) < 1e-6
    verts = []
    for i, (x, y) in enumerate(path):
        (ax, ay), (bx, by) = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        if closed and i in (0, len(path) - 1):
            (ax, ay), (bx, by) = path[-2], path[1]
        size = math.hypot(bx - ax, by - ay) or 1.0
        nx, ny = -(by - ay) / size, (bx - ax) / size
        # The brush lifts at both ends.
        wide = STROKE * half * (0.72 if not closed and i in (0, len(path) - 1) else 1.0)
        for s in (-1, 1):
            z = middle + y + ny * wide * s
            verts.append(on_bell(turn + (x + nx * wide * s) / radius_at(z), z, 0.006))
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(path) - 1)]
    normal = Vector((math.sin(turn), -math.cos(turn), 0))
    a, b, c = (verts[k] for k in faces[0][:3])
    if (b - a).cross(c - a).dot(normal) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    geo.add((verts, faces), WHITE, "M_Glow", closed=False, data=lambda p: ((p.z - LIP) / (CROWN - LIP), 0.5))


def add_light(geo):
    for k, sign in enumerate(SIGNS):
        turn = TAU * k / 4
        for line in sign:
            add_stroke(geo, turn, -0.695, [(x * 0.122, y * 0.122) for x, y in line], 0.0085)
        # A lotus in the lower panels.
        add_stroke(geo, turn, -1.200, [(0, -0.090), (-0.046, 0.0), (0, 0.105), (0.046, 0.0), (0, -0.090)], 0.0070)
        for side in (-1, 1):
            for petal in (((0.018, -0.092), (0.082, -0.030), (0.112, 0.070), (0.050, 0.030)), ((0.040, -0.098), (0.130, -0.062), (0.188, 0.018), (0.112, 0.002))):
                add_stroke(geo, turn, -1.200, [(side * x, y) for x, y in petal], 0.0070)
        # Every boss is the sun of a drum: rays round it.
        sun = TAU * (k + 0.5) / 4
        for i in range(12):
            a = TAU * i / 12
            near, far = 0.104, 0.142 if i % 2 else 0.128
            if abs(math.sin(a)) * far > 0.098:
                far = 0.098 / abs(math.sin(a))
            if far - near > 0.008:
                add_stroke(geo, sun, -0.932, [(math.cos(a) * near, math.sin(a) * near), (math.cos(a) * far, math.sin(a) * far)], 0.0075)
        # Along the belt, between two bosses.
        for i in range(5):
            x = (i - 2) * 0.085
            add_stroke(geo, turn, -0.932, [(x - 0.026, -0.018), (x, 0.022), (x + 0.026, -0.018)], 0.0065)
    dashes = 36
    for i in range(dashes):
        add_stroke(geo, TAU * i / dashes, -1.448, [(-0.028, 0), (0.028, 0)], 0.0060)
    for i in range(24):
        add_stroke(geo, TAU * i / 24, -0.468, [(-0.030, -0.012), (0, 0.014), (0.030, -0.012)], 0.0060)


# --- The rack ---------------------------------------------------------------------------------------

def add_plinth(geo):
    """A worn round of stone that the water laps at."""
    sides = 18
    rows = []
    for r, z in ((1.24, -0.30), (1.21, 0.02), (1.16, TOP - 0.01), (1.02, TOP)):
        rows.append([Vector((math.cos(TAU * i / sides) * r * (1 + 0.03 * fbm((i * 0.7, r, 0), 1.0, 5)), math.sin(TAU * i / sides) * r * (1 + 0.03 * fbm((i * 0.7, 9.0, r), 1.0, 6)), z)) for i in range(sides)])
    geo.add(loft(rows, False, True), stone, "M_Stone")


def add_rack(geo):
    for side in (1, -1):
        x = side * POST
        geo.add(place(box((0.34, 0.34, 0.16), 0.03), (x, 0, TOP + 0.06)), stone, "M_Stone")
        # A foot that reaches out before and behind, and rolls up at its ends.
        foot = [(-0.60, 0.30), (-0.56, 0.20), (-0.44, 0.165), (-0.20, 0.19), (0.0, 0.20), (0.20, 0.19), (0.44, 0.165), (0.56, 0.20), (0.60, 0.30)]
        geo.add(tube([(x, y, z + 0.02) for y, z in foot], [0.030, 0.050, 0.062, 0.070, 0.075, 0.070, 0.062, 0.050, 0.030], 7), lacquer, "M_Wood")
        post = [(0.082, 0.16), (0.092, 0.24), (0.086, 0.34), (0.080, 1.40), (0.074, 2.50), (0.070, BEAM + 0.10)]
        geo.add(place(lathe(post, 12), (x, 0, 0)), lacquer, "M_Wood")
        for y in (-1, 1):
            geo.add(tube([(x, y * 0.44, 0.22), (x, y * 0.24, 0.55), (x, y * 0.075, 0.80)], [0.034, 0.030, 0.026], 6), lacquer, "M_Wood")
        # Rings of old bronze, and a bud on top of the post.
        for z in (0.42, 2.36):
            geo.add(place(lathe([(0.070, z - 0.05), (0.098, z - 0.035), (0.098, z + 0.035), (0.070, z + 0.05)], 12, False, False), (x, 0, 0)), polished, "M_Bronze")
        geo.add(place(lathe([(0.05, BEAM + 0.09), (0.088, BEAM + 0.13), (0.058, BEAM + 0.17), (0.080, BEAM + 0.23), (0.062, BEAM + 0.31), (0.0, BEAM + 0.40)], 10, cap_start=False), (x, 0, 0)), polished, "M_Bronze")
        # A bracket between post and beam, cut like a cloud.
        cloud = [(0.07, 2.34), (0.20, 2.40), (0.24, 2.50), (0.34, 2.53), (0.38, 2.63)]
        geo.add(tube([(side * (POST - dx), 0, z) for dx, z in cloud], [0.022, 0.034, 0.030, 0.034, 0.022], 6), lacquer, "M_Wood")
    # The beam sags a little under three hundred years of bronze, and its ends turn up.
    line = [(-1.40, 0.17), (-1.33, 0.07), (-1.18, 0.015), (-0.60, -0.005), (0.0, -0.015), (0.60, -0.005), (1.18, 0.015), (1.33, 0.07), (1.40, 0.17)]
    rings = [ring((x, 0, BEAM + z), wide, tall, n=8, z_axis=(1, 0, 0), x_axis=(0, 1, 0), power=4.0, phase=TAU / 16) for (x, z), wide, tall in zip(line, (0.03, 0.055, 0.075, 0.085, 0.090, 0.085, 0.075, 0.055, 0.03), (0.035, 0.065, 0.085, 0.095, 0.105, 0.095, 0.085, 0.065, 0.035))]
    geo.add(loft(rings), lacquer, "M_Wood")
    geo.add(tube([(-POST, 0, 0.50), (0, 0, 0.485), (POST, 0, 0.50)], 0.042, 6), lacquer, "M_Wood")
    # The ring it hangs from goes round the beam and under the back of the dragon.
    loop = [(math.sin(a) * 0.060, math.cos(a) * 0.125, BEAM - 0.105 + 0.15 * math.sin(a * 1.0 + TAU / 4)) for a in (TAU * i / 16 for i in range(17))]
    geo.add(tube([(0.0, y, z) for _, y, z in loop], 0.022, 6, cap=False), polished, "M_Bronze")


def build(out_dir):
    rack, bell, light = Geo(), Geo(), Geo()
    add_plinth(rack)
    add_rack(rack)
    add_bell(bell)
    add_dragon(bell)
    add_light(light)
    for part in (bell, light):
        part.verts = [v * SIZE for v in part.verts]
    frame = rack.build("bell_rack", sharp=38)
    body = bell.build("bell_body", sharp=44)
    glow = light.build("bell_light", sharp=180)
    scene.bake_ao([frame], distance=0.6, strength=0.7, rays=48, floor=0.0)
    scene.bake_ao([body], distance=0.35, strength=0.7, rays=48)
    for obj in (body, glow):
        obj.location = (0, 0, PIVOT)
    scene.export_glb(os.path.join(out_dir, "bell.glb"), [frame, body, glow])
    print("BELL triangles", rack.triangles(), bell.triangles(), light.triangles())
