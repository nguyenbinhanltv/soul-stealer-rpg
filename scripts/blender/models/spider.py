"""Silk Spider (Nhện Tinh): a spider spirit in black lacquer who wears a stolen face.

The mask on her back is one of those of the Tuồng theatre, white, with flames for brows. The
camera looks down from above, so that is what it sees first, and it looks back. She has tied
it on with a red cord. Everything of lacquer (`M_Stone`) can crack: a breaker that comes down
on it goes through shell and mask alike. Her legs end in needles, and she stands on their
points. The game draws her webs and threads; they come out of `socket_silk`.
"""

import math
import os

from mathutils import Matrix, Quaternion, Vector, noise

from lib import rig, scene
from lib.geo import TAU, Geo, mix, scale_color, sphere, srgb, tube
from models.husk import aim, bend_shading, smooth
from models.toad import bent, rounded

LACQUER = srgb("#1a0d0f")
LACQUER_DEEP = srgb("#080506")
CRIMSON = srgb("#7c1420")
GOLD = srgb("#b98a3c")
BONE = srgb("#e6dccb")
SHADE = srgb("#a08f80")
INK = srgb("#0a0708")
ROUGE = srgb("#b3202c")
CORD = srgb("#a02228")
STEEL = srgb("#9aa2a8")
WHITE = (1.0, 1.0, 1.0)

THORAX = Vector((0.0, -0.26, 0.60))
THORAX_SIZE = Vector((0.27, 0.35, 0.19))
WAIST = Vector((0.0, 0.02, 0.66))
ABDOMEN = Vector((0.0, 0.47, 0.80))
ABDOMEN_SIZE = Vector((0.44, 0.57, 0.38))
# The end of it points up, so that the mask looks ahead as well as at the sky.
TILT = Matrix.Rotation(math.radians(17), 3, "X")
SPINNERET = ABDOMEN + TILT @ Vector((0, 0.60, 0.02))

# From front to back: degrees from straight ahead, and how far out and how high the knee is, and how far out the foot stands.
LEGS = ((21, 0.55, 1.03, 1.10), (57, 0.54, 0.98, 1.02), (97, 0.54, 0.98, 1.02), (133, 0.60, 1.06, 1.20))


def spoke(leg, out, height):
    a = math.radians(LEGS[leg][0])
    return Vector((math.sin(a) * out, THORAX.y - math.cos(a) * out, height))


HIPS = [spoke(i, 0.19, 0.585) for i in range(4)]
KNEES = [spoke(i, LEGS[i][1], LEGS[i][2]) for i in range(4)]
FEET = [spoke(i, LEGS[i][3], 0.0) for i in range(4)]


# --- Body -----------------------------------------------------------------------------

def lacquer(p):
    """Black, with red shining through where the brush has thinned it out."""
    thin = smooth(0.10, 0.46, noise.noise(p * 3.4 + Vector((4.2, 1.7, 0.3))))
    fine = noise.noise(p * 15)
    return scale_color(mix(mix(LACQUER_DEEP, LACQUER, 0.6 + 0.8 * fine), CRIMSON, 0.55 * thin), 1.0 + 0.25 * fine)


def body_weight(p):
    return rig.blend("body", "abdomen", (p.y - 0.0) / 0.14)


def add_body(geo):
    verts, faces = sphere(1.0, 22, 12)

    def carapace(v):
        # Flat at the sides, with a groove down the middle and a step behind the eyes.
        x, y, z = v
        z *= 1.0 + 0.16 * smooth(0.1, -0.7, y) - 0.10 * math.exp(-(x / 0.16) ** 2) * smooth(-0.2, 0.5, y)
        return THORAX + Vector((x * THORAX_SIZE.x * (1.0 - 0.18 * smooth(0.2, -1.0, y)), y * THORAX_SIZE.y, z * THORAX_SIZE.z))

    geo.add(([carapace(v) for v in verts], faces), lacquer, "M_Stone", "body")
    path, radii = rounded([THORAX + Vector((0, 0.24, 0.02)), WAIST, ABDOMEN + TILT @ Vector((0, -0.46, -0.04))], (0.12, 0.062, 0.13), 3)
    geo.add(tube(path, radii, n=10), LACQUER_DEEP, "M_Skin", body_weight)

    verts, faces = sphere(1.0, 26, 16)
    rings = lambda p: 0.5 + 0.5 * math.cos((TILT.inverted() @ (p - ABDOMEN)).y * 19)
    geo.add(([ABDOMEN + TILT @ Vector((v.x * ABDOMEN_SIZE.x, v.y * ABDOMEN_SIZE.y, v.z * ABDOMEN_SIZE.z)) for v in verts], faces),
            lambda p: mix(lacquer(p), CRIMSON, 0.7 * smooth(0.82, 0.98, rings(p)) * smooth(0.95, 0.6, p.z)), "M_Stone", "abdomen")
    for x, out in ((-0.05, 0.10), (0.05, 0.10), (0.0, 0.13)):
        start = ABDOMEN + TILT @ Vector((x, 0.53, -0.02))
        geo.add(tube([start, start + TILT @ Vector((x * 0.4, out, 0.02))], (0.045, 0.016), n=7), SHADE, "M_Skin", "abdomen")


# --- The mask ---------------------------------------------------------------------------

FACE = Vector((0.335, 0.45))


def outline(v):
    """Half its width at the height v, from -1 at the chin to 1 at the crown."""
    return math.sqrt(max(0.0, 1 - v * v)) * (1.0 - 0.20 * smooth(0.1, -0.9, v))


def bump(x, y, at_x, at_y, wide, high):
    return math.exp(-((x - at_x) / wide) ** 2 - ((y - at_y) / high) ** 2)


def relief(x, y):
    """How far the face stands out, for x from -1 to 1 across and y from the chin to the crown."""
    a = abs(x)
    nose = 0.075 * math.exp(-(a / 0.12) ** 2) * smooth(0.28, -0.12, y) * smooth(-0.27, -0.17, y)
    brow = 0.050 * bump(a, y, 0.42, 0.30 + 0.16 * (a - 0.3), 0.30, 0.075)
    cheek = 0.040 * bump(a, y, 0.52, -0.16, 0.20, 0.16)
    socket = -0.045 * bump(a, y, 0.40, 0.10, 0.20, 0.085)
    lips = 0.040 * bump(a, y, 0.0, -0.50, 0.24, 0.045) + 0.036 * bump(a, y, 0.0, -0.62, 0.19, 0.045) - 0.03 * bump(a, y, 0.0, -0.56, 0.26, 0.016)
    chin = 0.030 * bump(a, y, 0.0, -0.80, 0.22, 0.10)
    return nose + brow + cheek + socket + lips + chin


def on_mask(x, y, out=0.0):
    """Point of the mask, on the back of the abdomen."""
    px, py = x * FACE.x, -0.02 + y * FACE.y
    round_there = max(0.05, 1 - (px / (ABDOMEN_SIZE.x * 1.03)) ** 2 - (py / (ABDOMEN_SIZE.y * 1.03)) ** 2)
    return ABDOMEN + TILT @ Vector((px, py, math.sqrt(round_there) * ABDOMEN_SIZE.z + out))


# Painted lines, for the left half: how wide they are in the middle, and whether they are red.
STROKES = (
    (((0.10, 0.20), (0.30, 0.29), (0.52, 0.40), (0.66, 0.56), (0.62, 0.74), (0.50, 0.80)), 0.075, INK),
    (((0.50, 0.24), (0.66, 0.27), (0.80, 0.36), (0.86, 0.50)), 0.050, ROUGE),
    (((0.44, 0.00), (0.54, -0.10), (0.56, -0.24), (0.46, -0.35), (0.31, -0.37)), 0.038, ROUGE),
    (((0.80, 0.02), (0.76, -0.22), (0.63, -0.44), (0.42, -0.66)), 0.044, ROUGE),
    (((0.0, 0.40), (0.0, 0.54), (0.0, 0.76)), 0.046, GOLD),
    (((0.05, 0.42), (0.14, 0.50), (0.15, 0.62), (0.10, 0.72)), 0.034, GOLD),
    (((0.12, 0.38), (0.25, 0.45), (0.29, 0.56)), 0.026, GOLD),
)


def paint(x, y):
    a = abs(x)
    fine = noise.noise(Vector((x * 9, y * 9, 2.2)))
    base = mix(BONE, SHADE, 0.35 * smooth(0.0, 0.5, fine) + 0.65 * smooth(0.80, 1.0, 0.98 * a / max(0.05, outline(y))))
    base = mix(base, SHADE, 0.8 * bump(a, y, 0.40, 0.10, 0.26, 0.13))
    return mix(base, ROUGE, 0.42 * bump(a, y, 0.50, -0.14, 0.20, 0.13))


def height_of(x, y):
    """How far the lacquer of the mask stands off her back."""
    edge = smooth(1.0, 0.86, max(abs(x) / max(0.05, outline(y)), abs(y)))
    return 0.012 + (0.030 + relief(x, y)) * edge


def fill(geo, rim, middle, out, color, mat="M_Skin", rings=1):
    """A painted patch with this outline, which goes round its middle against the clock, so far above the mask."""
    n = len(rim)
    spots = [middle] + [(middle[0] + (x - middle[0]) * k / rings, middle[1] + (y - middle[1]) * k / rings) for k in range(1, rings + 1) for x, y in rim]
    faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for k in range(rings - 1):
        faces += [(1 + k * n + i, 1 + (k + 1) * n + i, 1 + (k + 1) * n + (i + 1) % n, 1 + k * n + (i + 1) % n) for i in range(n)]
    geo.add(([on_mask(x, y, height_of(x, y) + out) for x, y in spots], faces), color, mat, "abdomen", closed=False)


def add_stroke(geo, points, wide, color, side):
    """One line of the brush: it swells and ends in a tip."""
    path, _ = rounded([Vector((side * x, y, 0)) for x, y in points], [0] * len(points), 4)
    if side < 0:
        path.reverse()
    verts, last = [], len(path) - 1
    for i, p in enumerate(path):
        way = (path[min(last, i + 1)] - path[max(0, i - 1)]).normalized()
        t = i / last if side > 0 else 1 - i / last
        half = wide * (0.12 + 0.88 * math.sin(math.pi * min(1.0, 0.12 + 0.88 * t) ** 0.8))
        for k in (1, 0.33, -0.33, -1):
            x, y = p.x - way.y * half * k, p.y + way.x * half * k
            verts.append(on_mask(x, y, height_of(x, y) + 0.010))
    faces = [(4 * i + k, 4 * i + k + 1, 4 * i + k + 5, 4 * i + k + 4) for i in range(last) for k in range(3)]
    geo.add((verts, faces), color, "M_Skin", "abdomen", closed=False)


def add_mask(geo):
    across, up = 28, 34
    spots = [((-1 + 2 * i / across) * outline(y), y) for y in (-0.985 + 1.97 * j / up for j in range(up + 1)) for i in range(across + 1)]
    n = across + 1
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(up) for i in range(across)]
    verts = [on_mask(x, y, height_of(x, y)) for x, y in spots]
    colors = {tuple(round(c, 6) for c in v): paint(x, y) for v, (x, y) in zip(verts, spots)}
    geo.add((verts, faces), lambda p: colors[tuple(round(c, 6) for c in p)], "M_Stone", "abdomen", closed=False)
    for points, wide, color in STROKES:
        for side in (1,) if points[0][0] == 0 and points[-1][0] == 0 else (1, -1):
            add_stroke(geo, points, wide, color, side)
    # The eyes are slits, and something behind them burns.
    for side in (-1, 1):
        rim = [(side * (0.40 + 0.205 * math.cos(a) * side), 0.105 + 0.085 * math.sin(a) * (1.0 if math.sin(a) > 0 else 0.62) + 0.06 * math.cos(a) * side) for a in (TAU * k / 18 for k in range(18))]
        middle = (side * 0.40, 0.11)
        fill(geo, [(middle[0] + (x - middle[0]) * 1.24, middle[1] + (y - middle[1]) * 1.42) for x, y in rim], middle, 0.018, INK, rings=4)
        fill(geo, rim, middle, 0.026, WHITE, "M_Glow", rings=4)
    # Lips like a drawn bow, shut on a dark line.
    top = [(0.27, -0.545), (0.15, -0.470), (0.06, -0.440), (0.0, -0.462), (-0.06, -0.440), (-0.15, -0.470), (-0.27, -0.545)]
    fill(geo, [*top, (-0.12, -0.570), (0.0, -0.578), (0.12, -0.570)], (0.0, -0.52), 0.014, ROUGE, rings=4)
    fill(geo, [(-0.23, -0.575), (-0.13, -0.660), (0.0, -0.695), (0.13, -0.660), (0.23, -0.575), (0.10, -0.600), (0.0, -0.606), (-0.10, -0.600)], (0.0, -0.64), 0.014, ROUGE, rings=4)
    fill(geo, [(-0.30, -0.545), (-0.12, -0.606), (0.0, -0.614), (0.12, -0.606), (0.30, -0.545), (0.12, -0.572), (0.0, -0.580), (-0.12, -0.572)], (0.0, -0.594), 0.019, INK, rings=2)


def add_cord(geo):
    """Tied round her behind the ears of the mask, with the ends hanging down."""
    size = ABDOMEN_SIZE * 1.035
    loop = [ABDOMEN + TILT @ Vector((math.sin(a) * size.x, 0.10 + 0.02 * math.cos(3 * a), math.cos(a) * size.z)) for a in (TAU * i / 30 for i in range(31))]
    red = lambda p: scale_color(CORD, 1 + 0.6 * noise.noise(p * 30))
    geo.add(tube(loop[4:27], 0.021, n=6), red, "M_Skin", "abdomen")
    for side in (-1, 1):
        ear = on_mask(side * 0.97, 0.12, 0.02)
        geo.add(tube([ear + Vector((0, 0, 0.012)), ear + Vector((side * 0.030, 0.01, -0.03))], (0.036, 0.030), n=8), red, "M_Skin", "abdomen")
        path, radii = rounded([ear, ear + Vector((side * 0.075, 0.02, -0.10)), ear + Vector((side * 0.085, 0.04, -0.24)), ear + Vector((side * 0.075, 0.05, -0.38))], (0.018, 0.016, 0.030, 0.012), 2)
        geo.add(tube(path, radii, n=6), red, "M_Skin", "abdomen")


# --- Head and legs ------------------------------------------------------------------------

def add_head(geo):
    for side in (-1, 1):
        for x, y, z, r in ((0.074, -0.592, 0.685, 0.050), (0.162, -0.545, 0.715, 0.032), (0.052, -0.560, 0.762, 0.026), (0.205, -0.460, 0.735, 0.022)):
            verts, faces = sphere(r, 10, 6)
            geo.add(([v + Vector((x * side, y, z)) for v in verts], faces), WHITE, "M_Glow", "body")
        jaw = [Vector((x * side, y, z)) for x, y, z in ((0.075, -0.520, 0.560), (0.095, -0.625, 0.500), (0.085, -0.655, 0.400), (0.040, -0.640, 0.290))]
        path, radii = rounded(jaw, (0.078, 0.074, 0.044, 0.006), 3)
        geo.add(tube(path[:5], radii[:5], n=9), lacquer, "M_Skin", "jaws")
        geo.add(tube(path[4:], radii[4:], n=8), STEEL, "M_Steel", "jaws")
        palp = [Vector((x * side, y, z)) for x, y, z in ((0.150, -0.470, 0.560), (0.235, -0.660, 0.640), (0.215, -0.800, 0.520), (0.170, -0.830, 0.380))]
        path, radii = rounded(palp, (0.040, 0.034, 0.028, 0.012), 3)
        geo.add(tube(path, radii, n=7), leg_tone(palp[0], palp[3]), "M_Skin", "jaws")


def leg_tone(start, end):
    """Bands of red and a thread of gold beneath each."""
    span = max(1e-3, (end - start).length)

    def tone(p):
        along = (p - start).length / span
        band = 0.5 + 0.5 * math.cos(TAU * 2.6 * along)
        base = mix(LACQUER, CRIMSON, smooth(0.70, 0.88, band))
        return scale_color(mix(base, GOLD, 0.9 * smooth(0.05, 0.0, abs(band - 0.66))), 1 + 0.3 * noise.noise(p * 18))

    return tone


def add_legs(geo):
    for i, (hip, knee, foot) in enumerate(zip(HIPS, KNEES, FEET)):
        upper, lower = f"upper{i + 1}_L", f"lower{i + 1}_L"
        out = Vector((knee.x - hip.x, knee.y - hip.y, 0)).normalized()
        shin = knee.lerp(foot, 0.34) + out * 0.075
        ankle = knee.lerp(foot, 0.68) + out * 0.060
        joints = [("body", hip - out * 0.12), (upper, hip), (lower, knee), (None, foot)]
        path, radii = rounded([hip - out * 0.08, hip.lerp(knee, 0.30) + Vector((0, 0, 0.045)), hip.lerp(knee, 0.80) + Vector((0, 0, 0.035)), knee + out * 0.02, shin, ankle],
                              (0.062, 0.072, 0.044, 0.050, 0.040, 0.026), 3)
        geo.add(tube(path, radii, n=8), leg_tone(hip, foot), "M_Skin", rig.chain(joints, 0.07))
        # A collar where the needle is set in.
        geo.add(tube([ankle - out * 0.004 + Vector((0, 0, 0.030)), ankle + out * 0.002 - Vector((0, 0, 0.022))], (0.041, 0.036), n=8), GOLD, "M_Skin", lower)
        needle, thin = rounded([ankle, ankle.lerp(foot, 0.5) + out * 0.022, foot], (0.027, 0.019, 0.003), 3)
        geo.add(tube(needle, thin, n=6), STEEL, "M_Steel", lower)


# --- Rig ----------------------------------------------------------------------------------

def bones():
    out = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("body", "root", THORAX, THORAX + Vector((0, 0, 0.3))),
        ("abdomen", "body", WAIST, WAIST + Vector((0, 0.3, 0.06))),
        ("jaws", "body", Vector((0, -0.48, 0.58)), Vector((0, -0.66, 0.52))),
        ("socket_core", "body", Vector((0, 0.10, 0.72)), Vector((0, 0.10, 0.82))),
        ("socket_silk", "abdomen", SPINNERET, SPINNERET + Vector((0, 0.1, 0))),
    ]
    for side, name in ((1, "L"), (-1, "R")):
        for i, points in enumerate(zip(HIPS, KNEES, FEET)):
            hip, knee, foot = (Vector((p.x * side, p.y, p.z)) for p in points)
            out += [(f"upper{i + 1}_{name}", "body", hip, knee), (f"lower{i + 1}_{name}", f"upper{i + 1}_{name}", knee, foot)]
    return out


# --- Motion -----------------------------------------------------------------------------------

SIDES = ((1, "L"), (-1, "R"))


def animate(arm):
    def pose(body=(0, 0, 0), at=(0, 0, 0), abdomen=(0, 0, 0), jaws=0.0, feet=None, root=(0, 0, 0), roll=(0, 0, 0)):
        """A pose of the whole spider. Feet stay where they are told to, whatever the body does.

        feet   {(leg from 0, side): where its point is, +X outwards on both sides}; at rest by default
        """
        turn = Matrix.Identity(3)
        for axis, deg in zip("XYZ", body):
            turn = Matrix.Rotation(math.radians(deg), 3, axis) @ turn
        feet = feet or {}
        out = dict(root={"loc": root, "rot": roll}, body={"rot": body, "loc": at}, abdomen=abdomen, jaws=(jaws, 0, 0))
        ways = {}
        for side, name in SIDES:
            for i in range(4):
                hip, knee, rest = (Vector((p.x * side, p.y, p.z)) for p in (HIPS[i], KNEES[i], FEET[i]))
                to = feet.get((i, name))
                to = rest if to is None else Vector((to[0] * side, to[1], to[2]))
                carried = THORAX + Vector(at) + turn @ (hip - THORAX)
                upper, lower = bent(hip, knee, rest, hip - carried + to)
                ways |= {f"upper{i + 1}_{name}": upper, f"lower{i + 1}_{name}": lower}
        return aim(arm, out, **{name: tuple(way) for name, way in ways.items()})

    def clip(name, seconds, *keys, loop=False):
        made = rig.Clip(arm, name, seconds, loop=loop)
        for time, options in keys:
            made.key(time, **pose(**options))
        made.done()

    def stand(**moved):
        """Where the feet are, with some of them moved from where they rest: a1=(dx, dy, dz) for both front legs, l3 or r3 for one."""
        feet = {}
        for key, (dx, dy, dz) in moved.items():
            i = int(key[1]) - 1
            for _, name in SIDES:
                if key[0] in ("a", name.lower()):
                    feet[(i, name)] = FEET[i] + Vector((dx, dy, dz))
        return feet

    def everywhere(place):
        return {(i, name): place(i) for i in range(4) for _, name in SIDES}

    REST = {}
    # She breathes, and feels the water with one needle after another.
    clip("idle", 2.0,
         (0.0, REST),
         (0.30, dict(at=(0, 0, 0.015), abdomen=(2, 0, 0), feet=stand(l1=(0.04, -0.10, 0.20)))),
         (0.45, dict(at=(0, 0, 0.022), abdomen=(3, 0, 1), jaws=-6, feet=stand(l1=(0.02, -0.12, 0.03)))),
         (0.60, dict(at=(0, 0, 0.026), abdomen=(4, 0, 1), jaws=-9, feet=stand(l1=(0.03, -0.10, 0.16)))),
         (0.90, dict(at=(0, 0, 0.020), abdomen=(4, 0, 0))),
         (1.25, dict(at=(0, 0, 0.004), abdomen=(1, 0, -1), feet=stand(r1=(0.05, -0.08, 0.18), l4=(0.02, 0.03, 0.06)))),
         (1.42, dict(at=(0, 0, 0.0), jaws=-7, feet=stand(r1=(0.02, -0.12, 0.02)))),
         (1.65, dict(at=(0, 0, -0.006), feet=stand(r1=(0.02, -0.06, 0.12)))),
         loop=True)

    # Two sets of four needles take turns.
    def step(phase):
        feet = {}
        for side, name in SIDES:
            for i in range(4):
                f = (phase + (0.5 if (i + (name == "R")) % 2 else 0.0) + 0.045 * i) % 1.0
                stride = 0.20 if i in (0, 3) else 0.24
                if f < 0.5:
                    moved = Vector((0, stride * (4 * f - 1), 0))
                else:
                    g = (f - 0.5) * 2
                    moved = Vector((0.03 * math.sin(math.pi * g), stride * (1 - 2 * smooth(0, 1, g)), 0.27 * math.sin(math.pi * g)))
                feet[(i, name)] = FEET[i] + moved
        return feet

    clip("move", 0.3,
         *((0.3 * k / 8, dict(at=(0, 0, 0.012 * math.cos(2 * TAU * k / 8)), abdomen=(2 * math.sin(2 * TAU * k / 8), 0, 3 * math.sin(TAU * k / 8)), body=(-2, 1.5 * math.sin(TAU * k / 8), 0), feet=step(k / 8)))
           for k in range(8)),
         loop=True)

    # Rears up and winds the thread between her front legs.
    def weaving(turn, spread=0.0, lift=0.0):
        a = TAU * turn
        feet = {}
        for side, name in SIDES:
            feet[(0, name)] = (0.16 + 0.12 * math.cos(a) + spread, -0.98 + 0.05 * math.sin(a), 0.86 + 0.15 * math.sin(a) + lift)
            feet[(1, name)] = (0.34 - 0.12 * math.cos(a) + spread, -0.86 - 0.05 * math.sin(a), 0.98 - 0.15 * math.sin(a) + lift)
        return feet

    reared = dict(body=(-20, 0, 0), at=(0, 0.09, 0.06), abdomen=(-14, 0, 0))
    clip("spin_windup", 0.7,
         (0.0, REST),
         (0.12, dict(body=(5, 0, 0), at=(0, 0.02, -0.06), feet=stand(a1=(-0.1, -0.05, 0.25)))),
         (0.26, {**reared, "feet": weaving(0.0)}),
         (0.35, {**reared, "feet": weaving(0.33), "jaws": -10}),
         (0.44, {**reared, "feet": weaving(0.66)}),
         (0.53, {**reared, "feet": weaving(1.0), "jaws": -10}),
         (0.61, {**reared, "body": (-25, 0, 0), "at": (0, 0.13, 0.05), "feet": weaving(1.3, -0.04, 0.10)}),
         (0.70, {**reared, "body": (-28, 0, 0), "at": (0, 0.16, 0.04), "feet": weaving(1.4, -0.06, 0.16)}))
    # And casts it open.
    clip("spin", 0.4,
         (0.0, {**reared, "body": (-28, 0, 0), "at": (0, 0.16, 0.04), "feet": weaving(1.4, -0.06, 0.16)}),
         (0.07, dict(body=(2, 0, 0), at=(0, -0.13, 0.02), abdomen=(12, 0, 0), jaws=-26, feet={**weaving(0, 0.52, 0.0), (0, "L"): (0.86, -1.02, 0.94), (0, "R"): (0.86, -1.02, 0.94)})),
         (0.20, dict(body=(4, 0, 0), at=(0, -0.11, 0.0), abdomen=(8, 0, 0), jaws=-18, feet={**weaving(0, 0.56, -0.05), (0, "L"): (0.90, -0.98, 0.80), (0, "R"): (0.90, -0.98, 0.80)})),
         (0.40, dict(body=(2, 0, 0), at=(0, -0.03, -0.02), abdomen=(2, 0, 0), feet=stand(a1=(0.10, -0.03, 0.14), a2=(0.06, 0.0, 0.05)))))
    clip("recover", 0.5,
         (0.0, dict(body=(5, 0, 0), at=(0, -0.02, -0.16), abdomen=(-6, 0, 0))),
         (0.16, dict(body=(2, 0, 0), at=(0, 0, -0.18), abdomen=(-9, 0, 0), jaws=-14)),
         (0.34, dict(body=(-2, 0, 0), at=(0, 0, -0.04), abdomen=(4, 0, 0))),
         (0.50, REST))

    low = dict(at=(0, 0.14, -0.27), body=(-10, 0, 0), abdomen=(-6, 0, 0), feet=stand(a1=(0.02, 0.06, 0.30)))
    clip("pounce_windup", 0.75,
         (0.0, REST),
         (0.16, dict(at=(0, 0.07, -0.20), body=(3, 0, 0), abdomen=(4, 0, 0))),
         (0.36, low),
         (0.44, {**low, "at": (0.014, 0.145, -0.28), "body": (-11, 2, 0)}),
         (0.52, {**low, "at": (-0.014, 0.15, -0.285), "body": (-12, -2, 0)}),
         (0.60, {**low, "at": (0.014, 0.155, -0.29), "body": (-13, 2, 0)}),
         (0.75, {**low, "at": (0, 0.18, -0.30), "body": (-18, 0, 0), "abdomen": (-12, 0, 0), "jaws": -30, "feet": stand(a1=(-0.05, 0.05, 0.62))}))
    # The simulation lifts her. She comes down with all eight needles at once.
    spread = dict(feet=stand(a1=(0.10, -0.06, 0.78), a2=(0.16, -0.10, 0.52), a3=(0.14, 0.05, 0.30), a4=(0.02, 0.16, 0.12)))
    drawn = dict(feet=stand(a1=(-0.16, 0.10, 0.60), a2=(-0.18, 0.02, 0.50), a3=(-0.18, 0.0, 0.46), a4=(-0.16, -0.06, 0.40)))
    clip("pounce", 0.5,
         (0.0, {**low, "at": (0, 0.18, -0.30), "body": (-18, 0, 0), "abdomen": (-12, 0, 0), "jaws": -30, "feet": stand(a1=(-0.05, 0.05, 0.62))}),
         (0.06, dict(body=(-26, 0, 0), at=(0, -0.04, 0.08), abdomen=(14, 0, 0), jaws=-34, feet=stand(a1=(0.0, -0.16, 0.80), a2=(0.10, -0.12, 0.42), a4=(-0.05, 0.12, -0.16)))),
         (0.20, dict(body=(-14, 0, 0), abdomen=(8, 0, 0), jaws=-34, **spread)),
         (0.36, dict(body=(12, 0, 0), abdomen=(-16, 0, 0), jaws=-28, **drawn)),
         (0.50, dict(body=(7, 0, 0), at=(0, -0.03, -0.20), abdomen=(-10, 0, 0), jaws=-8)))

    clip("hurt", 0.25,
         (0.0, REST),
         (0.05, dict(body=(-14, 6, 8), at=(0, 0.13, -0.03), abdomen=(12, 0, -8), jaws=-24, feet=stand(a1=(0.02, 0.05, 0.34)))),
         (0.13, dict(body=(4, -4, -3), at=(0, 0.03, -0.10), abdomen=(-6, 0, 4))),
         (0.25, REST))
    # Her legs slide apart, and she gathers them again.
    slid = stand(a1=(0.18, -0.16, 0.0), a2=(0.26, -0.04, 0.0), a3=(0.26, 0.06, 0.0), a4=(0.16, 0.14, 0.0))
    clip("stagger", 0.7,
         (0.0, REST),
         (0.07, dict(body=(-18, 16, 12), at=(0.02, 0.15, 0.02), abdomen=(16, 0, -14), jaws=-30, feet=stand(r1=(0.10, 0.02, 0.50), r2=(0.14, 0.0, 0.42)))),
         (0.22, dict(body=(7, -13, -8), at=(-0.04, 0.06, -0.30), abdomen=(-12, 0, 12), jaws=-20, feet=slid)),
         (0.40, dict(body=(5, 9, 5), at=(0.03, 0.03, -0.33), abdomen=(-8, 0, -9), jaws=-26, feet=slid)),
         (0.55, dict(body=(2, -4, 0), at=(0, 0.01, -0.18), abdomen=(4, 0, 0), feet=stand(l2=(0.10, 0, 0.20), r3=(0.10, 0, 0.22)))),
         (0.70, REST))

    # Over on her back, face down in the pond, and her legs close like a hand.
    def curled(k):
        return everywhere(lambda i: tuple(FEET[i].lerp(Vector((0.07, THORAX.y + (i - 1.5) * 0.07, 0.10)), k) + Vector((0, 0, 0.10 * k))))

    clip("death", 0.9,
         (0.0, REST),
         (0.08, dict(body=(-22, 0, 0), at=(0, 0.12, 0.10), abdomen=(14, 0, 0), jaws=-36, feet=stand(a1=(0.05, 0, 0.55), a2=(0.12, 0, 0.36)))),
         (0.24, dict(root=(0.72, 0.10, 0.84), roll=(0, -84, 0), jaws=-34, feet=stand(a1=(0.12, -0.10, 0.28), a2=(0.18, 0, 0.22), a3=(0.18, 0, 0.22), a4=(0.12, 0.10, 0.20)))),
         (0.40, dict(root=(0.10, 0.16, 1.30), roll=(0, -172, 0), jaws=-30, feet=curled(0.15))),
         (0.48, dict(root=(0.02, 0.18, 1.26), roll=(0, -186, 0), jaws=-20, feet=curled(0.45))),
         (0.62, dict(root=(0.02, 0.18, 1.12), roll=(0, -178, 0), jaws=-24, feet=curled(0.86))),
         (0.72, dict(root=(0.02, 0.18, 1.10), roll=(0, -181, 0), jaws=-10, feet=curled(0.76))),
         (0.90, dict(root=(0.02, 0.18, 1.08), roll=(0, -180, 0), jaws=-6, feet=curled(0.98))))

    # She lets herself down on a thread.
    hung = dict(body=(16, 0, 0), abdomen=(20, 0, 0), feet=stand(a1=(-0.28, 0.10, 0.46), a2=(-0.24, 0.02, 0.42), a3=(-0.22, 0, 0.42), a4=(-0.20, -0.06, 0.40)))
    clip("spawn", 0.9,
         (0.0, dict(root=(0, 0, 7.5), **hung)),
         (0.18, dict(root=(0, 0, 3.4), **hung)),
         (0.34, dict(root=(0, 0, 0.95), **hung)),
         (0.44, dict(root=(0, 0, 0.42), roll=(0, 0, 10), body=(8, 0, 0), abdomen=(4, 0, 0), feet=stand(a1=(0.05, -0.05, 0.30), a2=(0.08, 0, 0.24), a3=(0.08, 0, 0.24), a4=(0.05, 0.05, 0.22)))),
         (0.54, dict(root=(0, 0, 0.62), roll=(0, 0, -5), body=(2, 0, 0), abdomen=(-4, 0, 0), feet=stand(a1=(0.10, -0.08, 0.10), a2=(0.12, 0, 0.06), a3=(0.12, 0, 0.06), a4=(0.08, 0.08, 0.06)))),
         (0.68, dict(at=(0, 0, -0.24), body=(4, 0, 0), abdomen=(-12, 0, 0), feet=stand(a1=(0.08, -0.06, 0), a2=(0.10, 0, 0), a3=(0.10, 0, 0), a4=(0.08, 0.06, 0)))),
         (0.80, dict(at=(0, 0, 0.05), body=(-4, 0, 0), abdomen=(5, 0, 0), jaws=-20)),
         (0.90, REST))


def build(out_dir):
    geo = Geo()
    add_body(geo)
    add_mask(geo)
    add_cord(geo)
    add_head(geo)
    legs = Geo()
    add_legs(legs)
    geo.merge(legs)
    geo.merge(legs.mirrored())

    body = geo.build("spider_body", sharp=50)
    scene.bake_ao([body], distance=0.35, strength=0.6, floor=0.0)
    bend_shading(body.data, M_Glow=lambda _: Vector((0, 0, 0.8)))
    arm = rig.armature("spider_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "spider.glb"), [arm], animated=True)
