"""Nine-Tailed Fox (Cửu Vĩ Hồ): white, on black legs, with a mark of cinnabar on her brow.

She lay on the ground of the lake until it was dug out. Her coat is the only white thing on the
pond, so that she is seen at once, and so is whatever pretends to be her. Each of her nine tails
is a brush that has been dipped into fire: the tip (`M_Glow`) burns for as long as the ninth of
her life lasts that hangs on it. The game moves the tails, and takes them away one after the other.
"""

import math
import os

import numpy as np
from mathutils import Matrix, Vector, noise

from lib import rig, scene
from lib.clay import Clay, ball, both, limb
from lib.geo import TAU, Geo, mix, place, scale_color, sphere, srgb, tube
from models.husk import aim, bend_shading, smooth
from models.toad import rounded

SNOW = srgb("#efe8dc")
CREAM = srgb("#d8c6ac")
SHADE = srgb("#a9978a")
INK = srgb("#1b1517")
INK_DEEP = srgb("#0a0809")
CLAW = srgb("#6d5f58")
CINNABAR = srgb("#b3261c")
EMBER = srgb("#d9542a")
WHITE = (1.0, 1.0, 1.0)

BODY = Vector((0, 0.02, 1.00))
CHEST = Vector((0, -0.14, 1.02))
NECK = Vector((0, -0.52, 1.14))
HEAD = Vector((0, -0.80, 1.52))
NOSE = Vector((0, -1.28, 1.50))
HIPS = Vector((0, 0.22, 1.01))
JAW = Vector((0, -0.94, 1.52))
RUMP = Vector((0, 0.66, 1.08))

# Shoulder, elbow, wrist and the point it stands on; and hip, knee, hock and the same.
FORE = [Vector(p) for p in ((0.135, -0.42, 0.92), (0.155, -0.34, 0.62), (0.150, -0.44, 0.30), (0.150, -0.50, 0.0))]
HIND = [Vector(p) for p in ((0.125, 0.46, 0.94), (0.175, 0.30, 0.60), (0.160, 0.64, 0.36), (0.160, 0.57, 0.0))]

TAILS = 9
LINKS = 5
LENGTH = 1.75


def way_of(tail):
    """Where it points in the file: spread out like a fan, so that none lies in another."""
    u = (tail - (TAILS - 1) / 2) / ((TAILS - 1) / 2)
    turn, lift = u * math.radians(74), math.radians(40 - 26 * u * u)
    return Vector((math.sin(turn) * math.cos(lift), math.cos(turn) * math.cos(lift), math.sin(lift)))


def root_of(tail):
    u = (tail - (TAILS - 1) / 2) / ((TAILS - 1) / 2)
    return RUMP + Vector((0.085 * u, 0.05 - 0.05 * u * u, 0.05 - 0.07 * u * u))


# --- The body -------------------------------------------------------------------------

def body_clay():
    clay = Clay()
    clay.add(limb([(0, -0.46, 1.00), (0, -0.14, 0.99), (0, 0.16, 1.01), (0, 0.48, 1.03)], [0.225, 0.215, 0.160, 0.185]))
    clay.add(ball((0, -0.44, 0.94), (0.19, 0.25, 0.27)), 0.10)
    clay.add(both(ball((0.115, 0.46, 0.93), (0.115, 0.21, 0.25), (-18, 0, 0))), 0.08)
    clay.add(both(ball((0.120, -0.40, 0.96), (0.095, 0.15, 0.24), (12, 0, 0))), 0.08)
    clay.add(ball((0, 0.62, 1.07), (0.13, 0.12, 0.12)), 0.08)
    # A long neck in a thick ruff.
    clay.add(limb([(0, -0.48, 1.08), (0, -0.66, 1.29), (0, -0.80, 1.50)], [0.205, 0.165, 0.118]), 0.10)
    clay.add(ball((0, -0.64, 1.14), (0.165, 0.14, 0.23), (-28, 0, 0)), 0.09)
    # Skull, brow, cheeks, and a narrow muzzle.
    clay.add(ball((0, -0.90, 1.60), (0.132, 0.165, 0.118), (12, 0, 0)), 0.05)
    clay.add(both(ball((0.082, -0.89, 1.555), (0.075, 0.115, 0.075))), 0.05)
    clay.add(limb([(0, -0.98, 1.575), (0, -1.12, 1.535), (0, -1.255, 1.512)], [0.086, 0.052, 0.030]), 0.055)
    clay.cut(both(ball((0.098, -1.045, 1.612), (0.045, 0.060, 0.030), (0, 0, -24))), 0.03)
    # Legs like those of a deer.
    front = [(0.130, -0.40, 0.88), (0.150, -0.35, 0.63), (0.152, -0.415, 0.42), (0.150, -0.445, 0.28), (0.150, -0.475, 0.07)]
    clay.add(both(limb(front, [0.098, 0.062, 0.043, 0.041, 0.038])), 0.06)
    clay.add(both(ball((0.150, -0.515, 0.050), (0.050, 0.070, 0.048))), 0.03)
    hind = [(0.125, 0.45, 0.86), (0.168, 0.32, 0.62), (0.166, 0.50, 0.46), (0.160, 0.625, 0.355), (0.160, 0.575, 0.07)]
    clay.add(both(limb(hind, [0.135, 0.088, 0.052, 0.043, 0.037])), 0.06)
    clay.add(both(ball((0.160, 0.53, 0.050), (0.050, 0.070, 0.048))), 0.03)
    return clay


def coat(p):
    """Snow, greyer and warmer below, black from the elbows down, and black again on the bridge of the nose."""
    fine = noise.noise(p * 9.0)
    grain = noise.noise(Vector((p.x * 38, p.y * 11, p.z * 26)))
    base = mix(SNOW, CREAM, 0.55 * smooth(1.05, 0.70, p.z + 0.06 * fine))
    base = mix(base, SHADE, 0.30 * smooth(0.25, 0.75, grain))
    # Down her back runs a line that the brush has only just touched.
    spine = math.exp(-((p.x + 0.012 * fine) / 0.045) ** 2) * smooth(1.10, 1.20, p.z) * smooth(-0.72, -0.40, p.y) * smooth(0.72, 0.30, p.y)
    base = mix(base, CINNABAR, 0.62 * spine * smooth(-0.35, 0.20, noise.noise(Vector((3, p.y * 7, 0)))))
    # Black stockings, ragged at the hem.
    if p.z < 0.82 and p.y < 1.0:
        hem = 0.52 + 0.09 * noise.noise(Vector((p.x * 24, p.y * 24, 3.0))) + (0.05 if p.y > 0 else 0.0)
        base = mix(base, INK, smooth(hem + 0.05, hem - 0.05, p.z))
    if p.y < -0.80 and p.z > 1.40:
        base = mix(base, SHADE, 0.35 * smooth(-1.05, -1.22, p.y))
        base = mix(base, INK, smooth(-1.225, -1.262, p.y))
    return scale_color(base, 1.0 + 0.10 * fine)


LEG_JOINTS = {
    1: [("chest", FORE[0] + Vector((0, 0.02, 0.2))), ("arm_L", FORE[0]), ("fore_L", FORE[1]), ("paw_L", FORE[2]), (None, FORE[3])],
    -1: [("hips", HIND[0] + Vector((0, 0.02, 0.2))), ("thigh_L", HIND[0]), ("shin_L", HIND[1]), ("foot_L", HIND[2]), (None, HIND[3])],
}
LEGS = {front: rig.chain(joints, 0.06) for front, joints in LEG_JOINTS.items()}
TRUNK = rig.chain([("hips", (0, 0.75, 1.05)), ("body", HIPS), ("chest", CHEST), ("neck", NECK), ("head", HEAD), (None, NOSE)], 0.12)


def skin(p):
    """The trunk bends along its spine, and gives way to the legs below the ribs."""
    trunk = TRUNK(p)
    share = smooth(0.94, 0.68, p.z) * smooth(0.03, 0.08, abs(p.x)) if p.y > -0.75 else 0.0
    if share <= 0:
        return trunk
    side = "_L" if p.x > 0 else "_R"
    leg = LEGS[1 if p.y < 0.06 else -1](Vector((abs(p.x), p.y, p.z)))
    out = {bone: w * (1 - share) for bone, w in trunk.items()}
    for bone, w in leg.items():
        name = bone[:-2] + side if bone.endswith("_L") else bone
        out[name] = out.get(name, 0) + w * share
    return out


class Coat:
    """Finds the surface again, for whatever is painted on it or grows out of it."""

    def __init__(self, clay):
        self.clay = clay

    def depth(self, p):
        return float(self.clay.distance(np.array([tuple(p)], float))[0])

    def normal(self, p, e=0.004):
        return Vector([self.depth(p + d) - self.depth(p - d) for d in (Vector((e, 0, 0)), Vector((0, e, 0)), Vector((0, 0, e)))]).normalized()

    def seen(self, p, way):
        """Where a line from p along `way` meets her, or the point of her that it comes closest to."""
        p, way = Vector(p), Vector(way).normalized()
        gone, best, least = 0.0, p, 1e9
        while gone < 1.0:
            d = self.depth(p + way * gone)
            if d < least:
                best, least = p + way * gone, d
            if d < 5e-4:
                return best
            gone += max(d * 0.8, 4e-4)
        for _ in range(4):
            best = best - self.normal(best) * self.depth(best)
        return best


def add_patch(geo, coat_of, rim, eye, color, mat, out, bone="head", rings=2):
    """Something flat laid onto her, with this outline, seen from `eye`: a function from (x, y) to a point and a direction."""
    n = len(rim)
    middle = (sum(x for x, _ in rim) / n, sum(y for _, y in rim) / n)
    spots = [middle] + [(middle[0] + (x - middle[0]) * k / rings, middle[1] + (y - middle[1]) * k / rings) for k in range(1, rings + 1) for x, y in rim]
    verts = []
    for x, y in spots:
        p = coat_of.seen(*eye(x, y))
        verts.append(p + coat_of.normal(p) * out)
    faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for k in range(rings - 1):
        faces += [(1 + k * n + i, 1 + (k + 1) * n + i, 1 + (k + 1) * n + (i + 1) % n, 1 + k * n + (i + 1) % n) for i in range(n)]
    # Whichever way round the outline goes, it faces outwards.
    a, b, c = (verts[i] for i in faces[0])
    if (b - a).cross(c - a).dot(coat_of.normal(verts[0])) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    geo.add((verts, faces), color, mat, bone, closed=False)


def from_above(x, y):
    """The brow and the bridge of the nose, x across and y towards the crown."""
    return Vector((x, -1.10 + y, 1.95)), Vector((0, 0.10, -1))


def from_aside(side):
    """One side of her face, x towards the nose and y upwards."""
    return lambda x, y: (Vector((side * 0.40, -1.22 - x, 1.625 + y)), Vector((-side, 0.70, -0.10)))


def add_face(geo, coat_of):
    for side in (-1, 1):
        look = from_aside(side)
        # The eye is a slit that climbs to the ear, and its line goes on behind it.
        almond = [(0.066 * math.cos(a), 0.0195 * math.sin(a) * (1.0 if math.sin(a) > 0 else 0.55) - 0.30 * 0.066 * math.cos(a)) for a in (TAU * k / 16 for k in range(16))]
        line = [(x * 1.34 - 0.012, y * 1.75 + 0.002) for x, y in almond]
        shifted = lambda pts: [(x + 0.040, y + 0.012) for x, y in pts]
        add_patch(geo, coat_of, shifted(line), look, INK_DEEP, "M_Skin", 0.003)
        add_patch(geo, coat_of, shifted([(-0.084, 0.052), (-0.116, 0.072), (-0.175, 0.094), (-0.126, 0.056), (-0.092, 0.024)]), look, INK_DEEP, "M_Skin", 0.003)
        add_patch(geo, coat_of, shifted(almond), look, WHITE, "M_Glow", 0.009)
        # Three strokes of cinnabar on the cheek.
        for k in range(3):
            y = -0.040 - 0.026 * k
            add_patch(geo, coat_of, [(0.030 - 0.012 * k, y), (-0.030, y + 0.010), (-0.110 + 0.014 * k, y + 0.026), (-0.034, y - 0.002), (0.0, y - 0.006)], look, CINNABAR, "M_Skin", 0.003)
    # A flame on her brow.
    flame = [(0.0, 0.005), (0.026, 0.050), (0.034, 0.088), (0.019, 0.120), (0.012, 0.160), (0.0, 0.205), (-0.012, 0.160), (-0.019, 0.120), (-0.034, 0.088), (-0.026, 0.050)]
    add_patch(geo, coat_of, flame, from_above, CINNABAR, "M_Skin", 0.003, rings=3)
    for side in (-1, 1):
        add_patch(geo, coat_of, [(side * x, y) for x, y in ((0.040, 0.062), (0.058, 0.094), (0.060, 0.135), (0.048, 0.110))], from_above, CINNABAR, "M_Skin", 0.003)
    verts, faces = sphere(1.0, 10, 7)
    geo.add(([Vector((v.x * 0.026, -1.274 + v.y * 0.022, 1.518 + v.z * 0.020)) for v in verts], faces), INK_DEEP, "M_Skin", "head")


def add_jaw(geo):
    path, radii = rounded([Vector((0, -0.93, 1.515)), Vector((0, -1.06, 1.490)), Vector((0, -1.225, 1.484))], (0.058, 0.040, 0.017), 4)
    geo.add(tube(path, radii, n=9, flatten=0.62), lambda p: mix(SNOW, SHADE, 0.5), "M_Cloth", "jaw")
    # The inside of her mouth, and four teeth.
    path, radii = rounded([Vector((0, -0.94, 1.533)), Vector((0, -1.07, 1.508)), Vector((0, -1.215, 1.495))], (0.043, 0.031, 0.012), 3)
    geo.add(tube(path, radii, n=8, flatten=0.45), srgb("#4a1014"), "M_Skin", "jaw")
    for side in (-1, 1):
        for at, tip, r, bone in (((0.019, -1.205, 1.502), (0.021, -1.214, 1.462), 0.0075, "head"), ((0.014, -1.195, 1.492), (0.016, -1.205, 1.524), 0.006, "jaw")):
            a, b = (Vector((side * x, y, z)) for x, y, z in (at, tip))
            geo.add(tube([a, b], (r, 0.001), n=5), SNOW, "M_Skin", bone)


def add_ears(geo):
    """Tall, black at the back and the tip, and red inside."""
    for side, name in ((1, "ear_L"), (-1, "ear_R")):
        base, tip = Vector((side * 0.074, -0.845, 1.665)), Vector((side * 0.150, -0.800, 1.985))
        way = (tip - base).normalized()
        out = Vector((side * 0.62, -0.70, 0.30))
        out = (out - way * out.dot(way)).normalized()
        across = way.cross(out).normalized()
        rows, cols, verts = 7, 8, []
        for back in (0, 1):
            for i in range(rows + 1):
                t = i / rows
                half = 0.078 * (1 - t) ** 0.72 * (1 + 0.55 * t) + 0.001
                for k in range(cols + 1):
                    a = (k / cols - 0.5) * math.radians(196)
                    hollow = 0.050 * math.cos(a) * (1 - t) ** 0.6
                    verts.append(base + way * (tip - base).length * t + across * math.sin(a) * half - out * (hollow + 0.011 * back * (1 - 0.7 * t)))
        n, size = cols + 1, (rows + 1) * (cols + 1)
        sheet = [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for i in range(rows) for k in range(cols)]
        inner = [verts[:size], sheet]
        outer = [verts[size:], sheet]
        # The hem closes the two sheets.
        loop = [i * n for i in range(rows + 1)] + [rows * n + k for k in range(1, n)] + [i * n + cols for i in range(rows - 1, -1, -1)]
        hem = [verts[i] for i in loop] + [verts[size + i] for i in loop]
        m = len(loop)
        hems = [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)]
        up = lambda p: (p - base).dot(way) / (tip - base).length
        red = lambda p: mix(mix(CINNABAR, INK, 0.35), INK_DEEP, smooth(0.45, 0.95, up(p)))
        black = lambda p: mix(SNOW, INK, smooth(0.10, 0.42, up(p) + 0.10 * noise.noise(p * 22)))
        for (vs, fs), color, faces_out in ((inner, red, True), (outer, black, False), ((hem, hems), black, None)):
            a, b, c = (vs[i] for i in fs[0][:3])
            if faces_out is not None and ((b - a).cross(c - a).dot(out) > 0) != faces_out:
                fs = [tuple(reversed(f)) for f in fs]
            geo.add((vs, fs), color, "M_Cloth", name, closed=False)
        # Tufts at the root of it.
        for k in range(3):
            root = base + across * (k - 1) * 0.034 + way * 0.01 + out * 0.004
            add_tuft(geo, root, (way * 0.9 + out * 0.35 + across * (k - 1) * 0.3).normalized(), 0.115, 0.018, SNOW, name)


def add_tuft(geo, root, way, length, wide, color, bone, bend=Vector((0, 0, 0)), lies=None):
    """A lock of fur: flat, thick in the middle, and pointed. One that `lies` on the coat, whose normal that is, has no underside."""
    way = way.normalized()
    x = way.cross(lies or Vector((0, 0, 1)))
    x = x.normalized() if x.length > 0.1 else Vector((1, 0, 0))
    up = x.cross(way).normalized()
    spots = [(0.0, 0.62), (0.40, 1.0), (0.75, 0.55), (1.0, 0.0)]
    verts = []
    for t, w in spots:
        c = root + way * length * t + bend * length * t * t
        verts += [c - x * wide * w, c + up * wide * 0.42 * w, c + x * wide * w, c - up * wide * 0.25 * w]
    faces = [(4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k) for i in range(3) for k in range(2 if lies else 4)]
    geo.add((verts, faces), color, "M_Cloth", bone, **({"closed": False} if lies else {}))


def add_paws(geo):
    """Four toes on each, the middle ones ahead, and a claw that the stone keeps short."""
    for bone, x, y in (("paw", 0.150, -0.548), ("foot", 0.160, 0.497)):
        for side, name in ((1, "L"), (-1, "R")):
            for off, ahead, size in ((-0.040, 0.0, 0.86), (-0.0145, 0.026, 1.0), (0.0145, 0.026, 1.0), (0.040, 0.0, 0.86)):
                at = Vector((side * x + off, y - ahead, 0.030 * size))
                geo.add(place(sphere(1.0, 6, 4), at, (-8, 0, -off * 260), (0.0165 * size, 0.040 * size, 0.029 * size)), scale_color(INK, 1.25), "M_Cloth", f"{bone}_{name}")
                tip = at + Vector((off * 0.25, -0.034 * size, -0.004))
                geo.add(tube([tip, tip + Vector((off * 0.10, -0.022, -0.002)), tip + Vector((off * 0.16, -0.036, -0.016))], [0.0085, 0.0060, 0.0008], n=4), CLAW, "M_Skin", f"{bone}_{name}")


def add_fur(geo, coat_of):
    """Locks that break the outline: the ruff, the cheeks, the elbows, the haunches and the belly."""
    def lock(p, way, length, wide, weight=skin, lies=False):
        p = Vector(p)
        n = coat_of.normal(p)
        p = p - n * coat_of.depth(p)
        way = Vector(way).normalized()
        flat = (way - n * way.dot(n) + n * (0.20 if lies else 0.34)).normalized()
        # All of it follows the spot that it grows from.
        add_tuft(geo, p - n * (0.004 if lies else 0.012), flat, length, wide, coat, weight(p), Vector((0, 0, -0.06 if lies else -0.28)), n if lies else None)

    # The ruff hangs in rows round her throat, longest in front.
    for row, (z, y) in enumerate(((1.42, -0.72), (1.34, -0.66), (1.24, -0.60), (1.13, -0.54), (1.01, -0.50))):
        count = 15
        for k in range(count):
            a = math.radians(-150 + 300 * (k + 0.5 * (row % 2)) / (count - 1))
            front = 0.5 + 0.5 * math.cos(a)
            p = Vector((math.sin(a) * 0.24, y - math.cos(a) * 0.24, z - 0.10 * front))
            lock(p, (math.sin(a) * 0.25, 0.55 - 0.45 * front, -1), 0.12 + 0.08 * front, 0.027)
    for side in (-1, 1):
        for k in range(4):
            lock((side * 0.17, -0.90 + 0.035 * k, 1.60 - 0.045 * k), (side * 0.75, 0.9, -0.42 - 0.16 * k), 0.140 - 0.012 * k, 0.022)
        for k in range(4):
            lock((side * 0.20, -0.27 + 0.02 * k, 0.80 - 0.055 * k), (side * 0.15, 0.8, -0.55), 0.11, 0.026)
        for k in range(5):
            lock((side * 0.23, 0.56 + 0.012 * k, 0.98 - 0.075 * k), (side * 0.12, 0.85, -0.55), 0.13, 0.032)
        for k in range(6):
            lock((side * 0.10, -0.22 + 0.10 * k, 0.76 + 0.012 * k), (side * 0.10, 0.7, -0.6), 0.10, 0.030, TRUNK)
    # Her coat lies in rows from the withers to the root of the tails, each over the next, and longer on the haunches.
    for row in range(9):
        y = 0.64 - 0.115 * row
        for k in range(11):
            a = math.radians(-112 + 224 * (k + 0.5 * (row % 2)) / 10.5)
            low = 1 - math.cos(a)
            p = (math.sin(a) * 0.30, y + 0.02 * math.sin(7 * k + row), 1.00 + math.cos(a) * 0.26)
            lock(p, (math.sin(a) * 0.10, 1, -0.16 - 0.30 * low), 0.215 + 0.04 * math.sin(3 * k + 2 * row), 0.025, lies=True)
    # Breeches behind the thighs, and feathers down the back of the forelegs to the hem of the stockings.
    for side in (-1, 1):
        for k in range(6):
            lock((side * (0.20 - 0.006 * k), 0.60 - 0.035 * k, 0.90 - 0.062 * k), (side * 0.25, 0.8, -0.75), 0.18 - 0.012 * k, 0.023, lies=True)
            lock((side * 0.25, 0.46 - 0.030 * k, 0.92 - 0.060 * k), (side * 0.20, 0.55, -0.85), 0.17 - 0.010 * k, 0.024, lies=True)
        for k in range(4):
            lock((side * 0.155, -0.26 - 0.012 * k, 0.66 - 0.055 * k), (side * 0.05, 0.6, -0.9), 0.10 - 0.010 * k, 0.019)
    # Behind, under the tails, her coat falls in three rows from their roots to the hocks, each over the next.
    for row, count in enumerate((4, 3, 3)):
        for side in (-1, 1):
            for k in range(count):
                u = (k + 0.5 + 0.5 * (row % 2)) / count
                lock((side * 0.245 * u, 0.80 - 0.20 * u * u - 0.03 * row, 1.05 - 0.115 * row - 0.05 * u), (side * (0.10 + 0.16 * u), 0.42, -1), 0.21 - 0.018 * row, 0.033, lies=True)
    for k in range(14):
        lock((0.055 * (-1) ** k, -0.60 + 0.085 * k, 1.36), (0.16 * (-1) ** k, 1, -0.12), 0.19, 0.019)


# --- The tails -----------------------------------------------------------------------------

BRUSH = ((0.0, 0.040), (0.10, 0.056), (0.28, 0.098), (0.48, 0.132), (0.66, 0.138), (0.80, 0.104), (0.92, 0.050), (1.0, 0.004))
# From here on it is fire.
LIT = 0.82


def girth(t):
    for (a, ra), (b, rb) in zip(BRUSH, BRUSH[1:]):
        if t <= b:
            return ra + (rb - ra) * smooth(0, 1, (t - a) / (b - a))
    return 0.0


def add_tail(geo, tail):
    root, way = root_of(tail), way_of(tail)
    x = way.cross(Vector((0, 0, 1))).normalized()
    up = x.cross(way)
    names = [f"tail_{tail}_{k}" for k in range(LINKS)]
    joints = [("hips", root - way * 0.14)] + [(names[k], root + way * LENGTH * k / LINKS) for k in range(LINKS)] + [(None, root + way * LENGTH)]
    weight = rig.chain(joints, 0.13)
    along = lambda p: (p - root).dot(way) / LENGTH

    def fur(p):
        t = along(p)
        fine = noise.noise(Vector((tail * 7.7, 0, 0)) + p * 16)
        base = mix(SNOW, CREAM, 0.35 + 0.35 * fine)
        # The hair has drawn the colour up, further in one place than in another.
        base = mix(base, EMBER, 0.80 * smooth(0.50, 0.74, t + 0.09 * fine))
        return mix(base, CINNABAR, smooth(0.66, 0.84, t + 0.07 * fine))

    n, rows = 10, 13
    cut = [LIT * k / rows for k in range(rows + 1)]
    ring = lambda t, k, grow=1.0: root + way * LENGTH * t + (x * math.cos(TAU * k / n) + up * math.sin(TAU * k / n)) * girth(t) * grow
    verts = [ring(t, k) for t in cut for k in range(n)]
    faces = [((i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for i in range(rows) for k in range(n)]
    geo.add((verts, faces), fur, "M_Cloth", weight, closed=False)
    ends = (LIT - 0.03, 0.87, 0.915, 0.96, 1.0)
    verts = [ring(t, k, 0.90) for t in ends for k in range(n)]
    faces = [((i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for i in range(len(ends) - 1) for k in range(n)]
    geo.add((verts, faces), WHITE, "M_Glow", weight, closed=False)
    # Locks that part from it, the last ones over the fire.
    for i, t in enumerate((0.26, 0.40, 0.54, 0.66, 0.76)):
        count = 5
        for k in range(count):
            a = TAU * (k + 0.5 * (i % 2)) / count + tail
            side = x * math.cos(a) + up * math.sin(a)
            add_tuft(geo, root + way * LENGTH * t + side * girth(t) * 0.90, (way + side * 0.30).normalized(), 0.27 - 0.02 * i, 0.036, fur, weight)


# --- Rig ----------------------------------------------------------------------------------

def bones():
    out = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("body", "root", BODY, BODY + Vector((0, 0, 0.3))),
        ("chest", "body", CHEST, NECK),
        ("neck", "chest", NECK, HEAD),
        ("head", "neck", HEAD, NOSE),
        ("jaw", "head", JAW, JAW + Vector((0, -0.28, -0.03))),
        ("hips", "body", HIPS, RUMP),
        ("socket_core", "body", Vector((0, -0.10, 1.05)), Vector((0, -0.10, 1.15))),
        ("socket_mouth", "head", Vector((0, -1.22, 1.50)), Vector((0, -1.32, 1.49))),
    ]
    for side, name in ((1, "L"), (-1, "R")):
        flip = lambda p: Vector((p.x * side, p.y, p.z))
        out.append((f"ear_{name}", "head", Vector((side * 0.074, -0.845, 1.665)), Vector((side * 0.150, -0.800, 1.985))))
        for parent, parts, points in (("chest", ("arm", "fore", "paw"), FORE), ("hips", ("thigh", "shin", "foot"), HIND)):
            for part, a, b in zip(parts, points, points[1:]):
                out.append((f"{part}_{name}", parent, flip(a), flip(b)))
                parent = f"{part}_{name}"
    for tail in range(TAILS):
        root, way, parent = root_of(tail), way_of(tail), "hips"
        for k in range(LINKS):
            name = f"tail_{tail}_{k}"
            out.append((name, parent, root + way * LENGTH * k / LINKS, root + way * LENGTH * (k + 1) / LINKS))
            parent = name
    return out


# --- Motion -----------------------------------------------------------------------------------

def turned(degrees):
    out = Matrix.Identity(3)
    for axis, deg in zip("XYZ", degrees):
        out = Matrix.Rotation(math.radians(deg), 3, axis) @ out
    return out


def leg(start, points, target, sole, frame):
    """Directions of the three parts of a leg that begins at `start` and stands on `target`, its last part turned by `sole` degrees."""
    a, b, c, d = points
    last = turned((sole, 0, 0)) @ (d - c)
    upper, lower = (b - a).length, (c - b).length
    way = target - last - start
    reach = min(way.length, (upper + lower) * 0.995)
    way.normalize()
    along = (c - a).normalized()
    side = b - a
    side = frame @ (side - along * side.dot(along))
    side = (side - way * side.dot(way)).normalized()
    out = (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach)
    joint = way * out + side * math.sqrt(max(0.0, upper ** 2 - out * out))
    return joint, way * reach - joint, last


SIDES = ((1, "L"), (-1, "R"))
LIMBS = (("fore", FORE, ("arm", "fore", "paw")), ("hind", HIND, ("thigh", "shin", "foot")))


def animate(arm):
    def pose(at=(0, 0, 0), body=(0, 0, 0), chest=(0, 0, 0), hips=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), jaw=0.0, ears=0.0, feet=None, root=(0, 0, 0)):
        """A pose of the whole fox but for her tails. Her feet stand where they are told to, whatever the body does.

        feet  {("fore" or "hind", side): (x outwards, y, z, sole)}; where they are at rest by default. A sole of -70 lies flat.
        jaw   degrees that it is open; ears: degrees that they lie back
        """
        feet = feet or {}
        whole = turned(body)
        carried = lambda p: BODY + Vector(at) + whole @ (p - BODY)
        frames = {"fore": (whole @ turned(chest), CHEST), "hind": (whole @ turned(hips), HIPS)}
        out = dict(root={"loc": root}, body={"rot": body, "loc": at}, chest=chest, hips=hips, neck=neck, head=head, jaw=(jaw, 0, 0),
                   ear_L=(-ears, 0, ears * 0.3), ear_R=(-ears, 0, -ears * 0.3))
        ways = {}
        for kind, points, parts in LIMBS:
            frame, pivot = frames[kind]
            for side, name in SIDES:
                flip = lambda p: Vector((p.x * side, p.y, p.z))
                bones_of = [flip(p) for p in points]
                x, y, z, sole = feet.get((kind, name), (points[3].x, points[3].y, 0.0, 0.0))
                start = carried(pivot) + frame @ (bones_of[0] - pivot)
                for part, way in zip(parts, leg(start, bones_of, Vector((x * side, y, z)), sole, frame)):
                    ways[f"{part}_{name}"] = tuple(way)
        return aim(arm, out, **ways)

    def clip(name, seconds, *keys, loop=False):
        made = rig.Clip(arm, name, seconds, loop=loop)
        for time, options in keys:
            made.key(time, **pose(**options))
        made.done()

    def feet(**moved):
        """fore, hind for both of a pair, fore_L and so on for one: (x, y, z, sole) added to where they rest."""
        out = {}
        for kind, points, _ in LIMBS:
            for _, name in SIDES:
                dx, dy, dz, sole = moved.get(f"{kind}_{name}", moved.get(kind, (0, 0, 0, 0)))
                out[(kind, name)] = (points[3].x + dx, points[3].y + dy, dz, sole)
        return out

    REST = {}
    clip("idle", 2.4,
         (0.0, REST),
         (0.35, dict(at=(0.012, 0, -0.008), neck=(2, 0, 4), head=(3, 0, 6), ears=4)),
         (0.50, dict(at=(0.016, 0, -0.012), neck=(2, 0, 5), head=(3, 4, 8), ears=16)),
         (0.62, dict(at=(0.018, 0, -0.014), neck=(3, 0, 5), head=(4, 5, 8))),
         (1.20, dict(at=(0, 0, -0.022), body=(1, 0, 0), chest=(1, 0, 0), neck=(4, 0, 0), head=(5, 0, 0), ears=-3)),
         (1.75, dict(at=(-0.016, 0, -0.012), neck=(1, 0, -5), head=(2, -5, -8), feet=feet(fore_R=(0, -0.03, 0.10, 38)))),
         (1.98, dict(at=(-0.012, 0, -0.008), neck=(1, 0, -4), head=(2, -4, -6), ears=8, feet=feet(fore_R=(0, -0.05, 0.03, 12)))),
         (2.12, dict(at=(-0.008, 0, -0.004), neck=(1, 0, -2), head=(1, -2, -3))),
         loop=True)

    # She trots: one foreleg goes with the hind leg across from it.
    def step(phase, stride):
        out = {}
        for kind, points, _ in LIMBS:
            for _, name in SIDES:
                f = (phase + (0.5 if (kind == "fore") == (name == "R") else 0.0) + (0.04 if kind == "hind" else 0.0)) % 1.0
                x, y = points[3].x * 0.72, points[3].y
                if f < 0.46:
                    g = f / 0.46
                    out[(kind, name)] = (x, y - stride + 2 * stride * g, 0.0, 18 * smooth(0.6, 1.0, g))
                else:
                    g = (f - 0.46) / 0.54
                    out[(kind, name)] = (x, y + stride - 2 * stride * smooth(0, 1, g), 0.23 * math.sin(math.pi * g) ** 1.2, 62 * math.sin(math.pi * min(1.0, g * 1.15)))
        return out

    clip("move", 0.5,
         *((0.5 * k / 10, dict(at=(0, 0, 0.030 * math.cos(2 * TAU * k / 10 + 0.8) - 0.03), body=(2.0 * math.sin(2 * TAU * k / 10), 0, 0), chest=(0, 0, 3 * math.sin(TAU * k / 10)),
                               hips=(0, 2.5 * math.sin(TAU * k / 10), -3 * math.sin(TAU * k / 10)), neck=(10 - 2.0 * math.sin(2 * TAU * k / 10), 0, 0), head=(-6, 0, 0), ears=8, feet=step(k / 10, 0.36)))
           for k in range(10)),
         loop=True)

    # She springs as a fox does on a mouse: up as steep as a wave, over in an arch, and down head first.
    # Down in front, up behind, and a moment in which only her haunches move. Then her hind feet come in under her.
    low = dict(at=(0, 0.10, -0.30), body=(13, 0, 0), chest=(4, 0, 0), hips=(-6, 0, 0), neck=(12, 0, 0), head=(-18, 0, 0), ears=34,
               feet=feet(fore=(0.05, -0.20, 0, -34), hind=(0.03, 0.04, 0, 0)))
    coiled = dict(at=(0, 0.26, -0.40), body=(3, 0, 0), chest=(16, 0, 0), hips=(-20, 0, 0), neck=(4, 0, 0), head=(-20, 0, 0), jaw=24, ears=48,
                  feet=feet(fore=(0.05, -0.16, 0, -30), hind=(0.04, -0.20, 0, -16)))
    clip("pounce_windup", 0.74,
         (0.0, REST),
         (0.12, dict(at=(0, 0.02, -0.10), body=(6, 0, 0), neck=(8, 0, 0), head=(-8, 0, 0), ears=18)),
         (0.32, low),
         (0.42, {**low, "at": (0.022, 0.11, -0.31), "hips": (-6, 5, 6)}),
         (0.52, {**low, "at": (-0.022, 0.12, -0.315), "hips": (-6, -5, -6), "jaw": 8}),
         (0.60, {**low, "at": (0.018, 0.14, -0.33), "hips": (-6, 4, 5), "jaw": 14}),
         (0.74, coiled))
    # The simulation lifts her. She comes down on her forepaws, and the others follow after that.
    dives = dict(at=(0, -0.08, -0.32), body=(27, 0, 0), chest=(8, 0, 0), hips=(12, 0, 0), neck=(2, 0, 0), head=(-26, 0, 0), jaw=12, ears=40,
                 feet=feet(fore=(0.06, -0.26, 0, -34), hind=(0.03, 0.12, 0.40, 54)))
    clip("pounce", 0.42,
         (0.0, coiled),
         (0.05, dict(at=(0, -0.16, 0.10), body=(-36, 0, 0), chest=(-16, 0, 0), hips=(16, 0, 0), neck=(20, 0, 0), head=(12, 0, 0), jaw=32, ears=52,
                     feet=feet(fore=(0, -0.30, 0.62, 50), hind=(0, 0.52, -0.08, 60)))),
         (0.11, dict(at=(0, -0.08, 0.16), body=(-22, 0, 0), chest=(6, 0, 0), hips=(6, 0, 0), neck=(20, 0, 0), head=(6, 0, 0), jaw=26, ears=52,
                     feet=feet(fore=(-0.02, -0.14, 0.62, 76), hind=(-0.01, 0.34, 0.26, 72)))),
         (0.20, dict(at=(0, 0, 0.18), body=(8, 0, 0), chest=(24, 0, 0), hips=(-28, 0, 0), neck=(16, 0, 0), head=(-6, 0, 0), jaw=20, ears=46,
                     feet=feet(fore=(-0.03, 0.0, 0.46, 74), hind=(-0.02, -0.12, 0.48, 50)))),
         (0.31, dict(at=(0, -0.04, 0.10), body=(40, 0, 0), chest=(-6, 0, 0), hips=(14, 0, 0), neck=(-16, 0, 0), head=(-26, 0, 0), jaw=36, ears=44,
                     feet=feet(fore=(0.01, -0.36, 0.06, -20), hind=(0.02, 0.44, 0.84, 84)))),
         (0.42, dives))
    landed = dict(at=(0, -0.02, -0.34), body=(16, 0, 0), chest=(6, 0, 0), hips=(-12, 0, 0), neck=(4, 0, 0), head=(-14, 0, 0), jaw=8, ears=26,
                  feet=feet(fore=(0.05, -0.22, 0, -30), hind=(0.04, -0.20, 0, -12)))
    clip("recover", 0.8,
         (0.0, dives),
         (0.08, dict(at=(0, -0.02, -0.44), body=(7, 0, 0), chest=(12, 0, 0), hips=(-18, 0, 0), neck=(10, 0, 0), head=(-24, 0, 0), jaw=6, ears=30,
                     feet=feet(fore=(0.08, -0.24, 0, -38), hind=(0.06, -0.22, 0, -18)))),
         (0.22, {**landed, "at": (0, 0.03, -0.36), "neck": (14, 0, 0), "head": (-12, 0, 0), "jaw": 18}),
         (0.42, dict(at=(0, 0.02, -0.18), body=(6, 0, 0), neck=(12, 0, 0), head=(-6, 0, 0), jaw=16, ears=18, feet=feet(fore=(0.02, -0.08, 0, -8), hind=(0.02, -0.10, 0, -4)))),
         (0.62, dict(at=(0, 0, 0.012), body=(-2, 0, 0), neck=(-4, 0, 0), head=(2, 0, 0), jaw=4)),
         (0.80, REST))

    # Her head goes down between her paws, and everything behind it goes up.
    bow = dict(at=(0, 0.06, -0.20), body=(20, 0, 0), chest=(8, 0, 0), hips=(-20, 0, 0), neck=(14, 0, 0), head=(-34, 0, 0), jaw=20, ears=46,
               feet=feet(fore=(0.08, -0.26, 0, -38), hind=(0.06, 0.0, 0, 0)))
    clip("lash_windup", 0.82,
         (0.0, REST),
         (0.14, dict(at=(0, -0.02, 0.02), body=(-5, 0, 0), neck=(-8, 0, 0), head=(6, 0, 0), ears=10)),
         (0.40, bow),
         (0.66, {**bow, "at": (0, 0.07, -0.21), "jaw": 28}),
         (0.82, {**bow, "at": (0, 0.10, -0.23), "body": (22, 0, 0), "hips": (-26, 0, 0), "jaw": 34, "ears": 54}))
    clip("lash", 0.7,
         (0.0, {**bow, "at": (0, 0.10, -0.23), "body": (22, 0, 0), "hips": (-26, 0, 0), "jaw": 34, "ears": 54}),
         (0.10, {**bow, "at": (0, -0.08, -0.26), "body": (24, 0, 0), "hips": (6, 0, 0), "jaw": 14}),
         (0.40, {**bow, "at": (0, -0.05, -0.27), "body": (22, 0, 0), "hips": (0, 0, 0), "jaw": 22}),
         (0.70, landed))

    # She sits half down and calls to the sky.
    call = dict(at=(0, 0.06, -0.10), body=(-17, 0, 0), chest=(-6, 0, 0), hips=(6, 0, 0), neck=(-20, 0, 0), head=(-34, 0, 0), jaw=30, ears=44,
                feet=feet(fore=(0.02, -0.03, 0, 0), hind=(0.05, -0.12, 0, -14)))
    clip("fires_windup", 0.95,
         (0.0, REST),
         (0.20, dict(at=(0, -0.01, -0.06), body=(8, 0, 0), neck=(16, 0, 0), head=(12, 0, 0), ears=20)),
         (0.48, call),
         (0.62, {**call, "head": (-37, 4, 0), "jaw": 34}),
         (0.76, {**call, "head": (-37, -4, 0), "jaw": 34}),
         (0.95, {**call, "neck": (-24, 0, 0), "head": (-38, 0, 0), "jaw": 36}))
    clip("fires", 0.85,
         (0.0, {**call, "neck": (-24, 0, 0), "head": (-38, 0, 0), "jaw": 36}),
         (0.12, dict(at=(0, -0.05, -0.08), body=(4, 0, 0), chest=(4, 0, 0), neck=(12, 0, 0), head=(-6, 0, 0), jaw=32, ears=40, feet=feet(fore=(0.04, -0.08, 0, -8)))),
         (0.62, dict(at=(0, -0.05, -0.09), body=(5, 0, 0), chest=(4, 0, 0), neck=(13, 0, 0), head=(-8, 0, 0), jaw=26, ears=36, feet=feet(fore=(0.04, -0.08, 0, -8)))),
         (0.85, dict(at=(0, -0.02, -0.12), body=(5, 0, 0), neck=(10, 0, 0), head=(-6, 0, 0), jaw=12, ears=20, feet=feet(fore=(0.03, -0.08, 0, -8)))))

    # Down on her haunches, straight and still, with her chin on her chest.
    sits = dict(at=(0, 0.02, -0.25), body=(-41, 0, 0), chest=(4, 0, 0), hips=(-4, 0, 0), neck=(20, 0, 0), head=(20, 0, 0),
                feet=feet(fore=(-0.045, 0.10, 0, 0), hind=(0.055, -0.46, 0.012, -66)))
    clip("sit", 2.4,
         (0.0, sits),
         (0.6, {**sits, "at": (0, 0.02, -0.243), "chest": (3, 0, 0), "head": (19, 0, 0)}),
         (1.2, {**sits, "at": (0, 0.02, -0.238), "chest": (2, 0, 0), "head": (18, 0, 0)}),
         (1.8, {**sits, "at": (0, 0.02, -0.244), "chest": (3, 0, 0), "head": (19, 0, 0)}),
         loop=True)
    # She goes round herself like a cat, and there is only mist left.
    clip("veil_windup", 0.85,
         (0.0, REST),
         (0.22, dict(at=(0, 0, -0.10), chest=(4, 0, 14), hips=(0, 0, -8), neck=(6, 0, 20), head=(4, 6, 22), ears=16)),
         (0.55, dict(at=(0, 0.04, -0.28), body=(4, 0, 0), chest=(6, 0, 22), hips=(0, 0, -16), neck=(16, 0, 30), head=(18, 8, 28), ears=30, feet=feet(fore=(0.0, 0.10, 0, 0), hind=(0.0, -0.14, 0, -10)))),
         (0.85, dict(at=(0, 0.04, -0.44), body=(4, 0, 0), chest=(8, 0, 26), hips=(-4, 0, -20), neck=(20, 0, 34), head=(24, 8, 32), ears=40, feet=feet(fore=(0.02, 0.06, 0, -40), hind=(0.06, -0.24, 0.01, -50)))))

    clip("flit", 0.3,
         (0.0, dict(at=(0, 0.04, -0.20), body=(4, 0, 0), neck=(8, 0, 0), head=(-8, 0, 0), ears=20)),
         (0.10, dict(at=(0, 0, 0.16), body=(-6, 0, 0), neck=(4, 0, 0), head=(2, 0, 0), ears=40, feet=feet(fore=(-0.02, 0.02, 0.30, 58), hind=(-0.02, 0.10, 0.24, 50)))),
         (0.20, dict(at=(0, 0, 0.10), body=(4, 0, 0), neck=(4, 0, 0), head=(-2, 0, 0), ears=34, feet=feet(fore=(0.02, -0.08, 0.12, 10), hind=(0.02, 0.0, 0.20, 30)))),
         (0.30, dict(at=(0, 0, -0.16), body=(5, 0, 0), neck=(8, 0, 0), head=(-8, 0, 0), ears=14, feet=feet(fore=(0.05, -0.08, 0, -8), hind=(0.05, 0.02, 0, 0)))))

    clip("roar", 1.6,
         (0.0, landed),
         (0.22, dict(at=(0, 0.06, -0.20), body=(9, 0, 0), neck=(20, 0, 0), head=(20, 0, 0), ears=20, feet=feet(fore=(0.07, -0.06, 0, -8), hind=(0.07, 0.05, 0, 0)))),
         (0.46, {**call, "feet": feet(fore=(0.09, -0.06, 0, -4), hind=(0.09, -0.06, 0, -8))}),
         *((0.46 + 0.10 * k, {**call, "head": (-37, 5 * (-1) ** k, 3 * (-1) ** k), "jaw": 40, "feet": feet(fore=(0.09, -0.06, 0, -4), hind=(0.09, -0.06, 0, -8))}) for k in range(1, 8)),
         (1.36, dict(at=(0, 0, -0.10), body=(6, 0, 0), neck=(12, 0, 0), head=(-6, 0, 0), jaw=20, ears=30, feet=feet(fore=(0.05, -0.05, 0, -5), hind=(0.05, 0, 0, 0)))),
         (1.60, REST))
    clip("hurt", 0.3,
         (0.0, REST),
         (0.06, dict(at=(0, 0.10, -0.04), body=(-7, 5, 5), chest=(0, 0, 8), neck=(-10, 0, 10), head=(-12, 8, 14), jaw=28, ears=50, feet=feet(fore_L=(0.02, 0, 0.12, 24)))),
         (0.15, dict(at=(0, 0.04, -0.10), body=(4, -2, 0), neck=(10, 0, -4), head=(4, -4, -4), jaw=12, ears=30)),
         (0.30, REST))

    # Down on her belly, with her chin on the stone, and up again at the end.
    down = dict(at=(0, 0.02, -0.64), body=(2, 5, 0), chest=(2, 0, 0), hips=(-15, 6, 0), neck=(38, 0, 6), head=(-26, 8, 8), jaw=14, ears=56,
                feet=feet(fore=(0.05, -0.36, 0.02, -72), hind=(0.10, -0.30, 0.012, -66)))
    clip("stagger", 1.0,
         (0.0, REST),
         (0.05, dict(at=(0, 0.14, 0.02), body=(-13, 9, 7), neck=(-14, 0, 12), head=(-18, 10, 16), jaw=36, ears=58, feet=feet(fore_L=(0.04, -0.06, 0.26, 30), fore_R=(0.02, 0, 0.08, 10)))),
         (0.13, dict(at=(0.03, 0.08, -0.30), body=(8, -7, -5), neck=(18, 0, -10), head=(8, -8, -12), jaw=24, ears=50, feet=feet(fore=(0.10, -0.14, 0, -30), hind=(0.08, -0.08, 0, -10)))),
         (0.22, {**down, "at": (0, 0.04, -0.67), "neck": (44, 0, 6), "jaw": 22}),
         (0.36, down),
         (0.52, {**down, "at": (0, 0.02, -0.615), "chest": (0, 0, 0), "neck": (34, 0, 5), "jaw": 20}),
         (0.68, down),
         (0.80, dict(at=(0, 0.04, -0.42), body=(8, -4, 0), neck=(26, 0, -4), head=(-8, -4, -6), jaw=16, ears=40, feet=feet(fore=(0.08, -0.16, 0, -36), hind=(0.07, -0.14, 0, -24)))),
         (0.92, dict(at=(0, 0.0, -0.08), body=(-3, 0, 0), neck=(2, 0, 0), head=(0, 0, 4), ears=16)),
         (1.0, REST))

    # Once more she lifts her head, and then she lies down as if to sleep.
    clip("death", 2.4,
         (0.0, REST),
         (0.10, dict(at=(0, 0.16, 0.04), body=(-16, 6, 6), neck=(-18, 0, 8), head=(-24, 8, 10), jaw=40, ears=60, feet=feet(fore_L=(0.04, -0.08, 0.34, 34), fore_R=(0.02, -0.02, 0.16, 16)))),
         (0.34, dict(at=(0, 0.06, -0.26), body=(8, -6, -4), neck=(16, 0, -6), head=(6, -6, -8), jaw=18, ears=44, feet=feet(fore=(0.09, -0.12, 0, -26), hind=(0.07, -0.08, 0, -10)))),
         (0.62, {**down, "at": (0, 0.04, -0.66)}),
         (0.95, {**down, "neck": (2, 0, 4), "head": (-34, 0, 4), "jaw": 30, "ears": 40}),
         (1.25, {**down, "neck": (0, 0, 2), "head": (-38, 0, 2), "jaw": 26, "ears": 36}),
         (1.70, {**down, "at": (0, 0.02, -0.68), "body": (2, 9, 0), "neck": (42, 0, 14), "head": (-22, 16, 18), "jaw": 6, "ears": 30}),
         (2.40, {**down, "at": (0, 0.02, -0.69), "body": (2, 10, 0), "neck": (44, 0, 16), "head": (-22, 18, 20), "jaw": 2, "ears": 26}))

    # The water gives her back: she comes up sitting, shakes it off, and stands.
    clip("spawn", 2.0,
         (0.0, {**sits, "root": (0, 0, -2.3), "head": (34, 0, 0)}),
         (0.70, {**sits, "root": (0, 0, 0.02), "head": (34, 0, 0)}),
         (0.95, {**sits, "head": (12, 0, 0), "ears": 10}),
         (1.12, dict(at=(0, 0.02, -0.14), body=(-12, 0, 0), neck=(8, 0, 0), head=(6, 0, 0), ears=20, feet=feet(fore=(0, 0.02, 0, 0), hind=(0.03, -0.16, 0, -16)))),
         *((1.20 + 0.07 * k, dict(at=(0, 0, -0.08), body=(2, 9 * (-1) ** k, 0), chest=(0, 6 * (-1) ** k, 0), hips=(0, -9 * (-1) ** k, 0), neck=(16, 10 * (-1) ** k, 0), head=(6, 22 * (-1) ** k, 0), ears=26, feet=feet(fore=(0.05, 0, 0, 0), hind=(0.05, 0, 0, 0)))) for k in range(6)),
         (1.76, dict(at=(0, 0, 0.0), body=(-3, 0, 0), neck=(-6, 0, 0), head=(-2, 0, 0), ears=-4)),
         (2.0, REST))


def build(out_dir):
    clay = body_clay()
    coat_of = Coat(clay)
    geo = Geo()
    geo.add(clay.shape((-0.36, -1.36, -0.04), (0.36, 0.84, 1.80), 0.026, keep=0.42), coat, "M_Cloth", skin)
    add_face(geo, coat_of)
    add_jaw(geo)
    add_ears(geo)
    add_paws(geo)
    add_fur(geo, coat_of)
    for tail in range(TAILS):
        add_tail(geo, tail)
    print("fox triangles", geo.triangles())

    body = geo.build("fox_body", sharp=60)
    scene.bake_ao([body], distance=0.30, strength=0.55, floor=None)
    bend_shading(body.data, M_Glow=lambda _: Vector((0, 0, 0.6)))
    arm = rig.armature("fox_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "fox.glb"), [arm], animated=True)
