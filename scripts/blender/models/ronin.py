"""The hero: a lean ronin in a nón lá, with his katana, its sheath and eleven clips.

Garments are parametric shells. The outside of a garment runs down to its hem,
turns under it and climbs back up the inside, so cloth has real thickness while
every material stays single-sided. Each vertex carries its own colour and skin
weights, because folds decide both.

Clips are written as stances: where the hips, the sword, the hands and the feet
are at a given moment. A small solver bends the arms and legs to match, and
springs add what trails behind, such as the hakama and the sheath.
"""

import math
import os
import random
from bisect import bisect_right

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector, noise

from lib.geo import TAU, Geo, loft, mix, prism, ring, scale_color, srgb, tube
from lib.rig import Clip, armature, attach, skin
from lib.scene import FPS, bake_ao, export_glb

# --- Palette ---------------------------------------------------------------

STRAW_LIGHT, STRAW, STRAW_DARK = srgb("#e3cd9b"), srgb("#c3a56c"), srgb("#8a6a3a")
STRAW_SHADE = srgb("#3a2c1b")
KIMONO_LIGHT, KIMONO, KIMONO_DARK = srgb("#6b7793"), srgb("#465068"), srgb("#272c3a")
TRIM_LIGHT, TRIM = srgb("#8591ab"), srgb("#5a6580")
LINING, LINING_DARK = srgb("#dcd5c6"), srgb("#8f8879")
SASH_LIGHT, SASH, SASH_DARK = srgb("#9a3a3c"), srgb("#74272b"), srgb("#421519")
HAKAMA_LIGHT, HAKAMA, HAKAMA_DARK = srgb("#464b5a"), srgb("#262a35"), srgb("#12141a")
WRAP_LIGHT, WRAP, WRAP_DARK = srgb("#b9b19f"), srgb("#97907f"), srgb("#5d584d")
SKIN_LIGHT, SKIN, SKIN_DARK = srgb("#f6bf90"), srgb("#e6a878"), srgb("#a06642")
SKIN_RED, LIP, STUBBLE = srgb("#cf7c5a"), srgb("#a35a45"), srgb("#907362")
HAIR_LIGHT, HAIR = srgb("#3a3538"), srgb("#17151a")
TABI, TABI_DARK = srgb("#2f3440"), srgb("#1b1e26")
STEEL_EDGE, STEEL_BEVEL, STEEL, STEEL_BACK = srgb("#f6f9fc"), srgb("#c6d0db"), srgb("#8d99a8"), srgb("#a9b6c5")
IRON, BRASS = srgb("#4a4744"), srgb("#c29a52")
LACQUER_LIGHT, LACQUER = srgb("#7c4a45"), srgb("#231619")

# --- Rest pose ---------------------------------------------------------------
# Joints on the left side; the right side is the mirror image.

HIPS, SPINE, CHEST = Vector((0, 0.0, 0.95)), Vector((0, 0.004, 1.05)), Vector((0, 0.004, 1.18))
NECK, HEAD, CROWN = Vector((0, 0.030, 1.425)), Vector((0, 0.012, 1.515)), Vector((0, 0.0, 1.715))
SHOULDER, ELBOW, WRIST = Vector((0.170, 0.012, 1.368)), Vector((0.359, 0.027, 1.142)), Vector((0.483, -0.030, 0.932))
HIP, KNEE, ANKLE = Vector((0.092, 0.005, 0.91)), Vector((0.108, -0.012, 0.49)), Vector((0.112, 0.022, 0.088))
TOE = Vector((0.132, -0.125, 0.030))

HAT_RADIUS, HAT_HEIGHT = 0.42, 0.20
HAT_TILT = 13.0  # degrees back, so a camera above the brim still finds the mouth
BLADE_LENGTH, BLADE_BASE = 0.72, 0.075
BODY_SHARP = 180.0  # degrees: no edge is hard, or the pleats would flash wherever they turn away from the eye


def on(side, v):
    """A left-side point moved to `side` (1 left, -1 right)."""
    return Vector((v[0] * side, v[1], v[2]))


def bone_on(name, side):
    return f"{name}_{'L' if side > 0 else 'R'}"


# --- Small maths -------------------------------------------------------------

def smooth(x, a=0.0, b=1.0):
    """0 at a, 1 at b, eased in between. a may be greater than b."""
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bell(x, center, width):
    d = (x - center) / width
    return math.exp(-d * d)


def crease(x):
    """Folds of cloth: rounded ridges at 1 that meet in tight valleys at 0, one per unit."""
    return abs(math.sin(math.pi * x)) ** 0.8


class Curve:
    """A smooth line through (x, value) keys which never overshoots them.

    Values are numbers or tuples of numbers. With `period` it repeats; with
    `rest` it starts and stops at zero speed, as a movement does.
    """

    def __init__(self, keys, period=None, rest=False):
        keys = sorted(keys, key=lambda k: k[0])
        self.scalar = not isinstance(keys[0][1], (tuple, list, Vector))
        points = [(x, (v,) if self.scalar else tuple(v)) for x, v in keys]
        self.period, self.rest = period, rest
        if period is not None:
            points = [(x - period, v) for x, v in points[-2:]] + points + [(x + period, v) for x, v in points[:2]]
        self.xs = [x for x, _ in points]
        self.values = [v for _, v in points]
        self.slopes = list(zip(*(self._tangents(axis) for axis in zip(*self.values))))

    def _tangents(self, v):
        """Monotone cubic (Fritsch-Butland) tangents."""
        x, n = self.xs, len(self.xs)
        if n == 1:
            return [0.0]
        h = [x[i + 1] - x[i] for i in range(n - 1)]
        d = [(v[i + 1] - v[i]) / h[i] for i in range(n - 1)]
        m = [0.0 if self.rest else d[0]]
        for i in range(1, n - 1):
            if d[i - 1] * d[i] <= 0:
                m.append(0.0)
            else:
                w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
                m.append((w1 + w2) / (w1 / d[i - 1] + w2 / d[i]))
        return m + [0.0 if self.rest else d[-1]]

    def __call__(self, x):
        if self.period is not None:
            x %= self.period
        xs = self.xs
        if x <= xs[0]:
            out = self.values[0]
        elif x >= xs[-1]:
            out = self.values[-1]
        else:
            i = bisect_right(xs, x) - 1
            h = xs[i + 1] - xs[i]
            t = (x - xs[i]) / h
            a, b = (1 + 2 * t) * (1 - t) ** 2, t * t * (3 - 2 * t)
            c, d = t * (1 - t) ** 2 * h, t * t * (t - 1) * h
            out = tuple(a * p + b * q + c * m + d * k for p, q, m, k in
                        zip(self.values[i], self.values[i + 1], self.slopes[i], self.slopes[i + 1]))
        return out[0] if self.scalar else out


# --- Rows of vertices ----------------------------------------------------------
# A row is a list of (position, colour, weights).

def in_order(values):
    """Geo asks for a value by position; parametric parts know theirs by index."""
    it = iter(values)
    return lambda _p: next(it)


def add_rows(geo, rows, mat="M_Cloth", cap_start=True, cap_end=True, sheet=False):
    """Skins the rows into one part. A sheet is open and must run left to right, bottom to top."""
    flat = [v for row in rows for v in row]
    shape = loft([[v[0] for v in row] for row in rows], cap_start, cap_end, closed=not sheet)
    geo.add(shape, in_order([v[1] for v in flat]), mat, in_order([v[2] for v in flat]), closed=not sheet)


def tucked_hem(rows, thickness, back, inside):
    """Rows that turn the end of a tube inwards and run `back` rows up its inside."""
    def middle(row):
        return sum((v[0] for v in row), Vector()) / len(row)

    def inset(row, amount):
        center = middle(row)
        return [(p + (center - p).normalized() * amount, inside, w) for p, _, w in row]

    fall = (middle(rows[-1]) - middle(rows[-2])).normalized() * thickness * 0.5
    lip = [(p + fall, mix(outer[1], inside, 0.4), w) for (p, _, w), outer in zip(inset(rows[-1], thickness * 0.5), rows[-1])]
    return [lip] + [inset(row, thickness) for row in reversed(rows[-back:])]


def tone(dark, base, light, t):
    """dark at 0, base at 0.5, light at 1."""
    return mix(dark, base, t * 2) if t < 0.5 else mix(base, light, t * 2 - 1)


def grain(p, scale=9.0, seed=0.0):
    """-1..1 noise for breaking up flat colour."""
    return noise.noise(p * scale + Vector((seed * 7.1, seed * 3.3, seed * 5.7)))


# --- Skin weights shared by everything on the torso ------------------------------

def torso_weight(p):
    """Pelvis, waist and rib cage by height; the shoulder caps follow the arms."""
    if p.z < 1.11:
        t = smooth(p.z, 0.99, 1.11)
        w = {"hips": 1 - t, "spine": t}
    else:
        t = smooth(p.z, 1.11, 1.26)
        w = {"spine": 1 - t, "chest": t}
    arm = 0.62 * smooth(abs(p.x), 0.115, 0.195) * smooth(p.z, 1.27, 1.38)
    if arm > 0:
        w = {k: v * (1 - arm) for k, v in w.items()}
        w[bone_on("upper_arm", p.x)] = arm
    return w


# --- Head ------------------------------------------------------------------------

# Rings are named by their height at the front of the face; they climb towards the
# ears so that the jaw gets an underside. Height -> front y, back y, half width,
# rise at the side, rise at the back, squareness of the front.
SKULL = Curve([
    (1.395, (-0.030, 0.088, 0.064, 0.020, 0.045, 2.0)),
    (1.430, (-0.034, 0.076, 0.054, 0.015, 0.035, 2.0)),
    (1.460, (-0.038, 0.068, 0.0505, 0.016, 0.030, 2.0)),
    (1.474, (-0.046, 0.067, 0.0520, 0.023, 0.030, 2.0)),
    (1.481, (-0.068, 0.069, 0.0560, 0.035, 0.032, 1.9)),
    (1.487, (-0.0865, 0.074, 0.0615, 0.043, 0.036, 1.85)),
    (1.498, (-0.0940, 0.080, 0.0660, 0.042, 0.040, 1.95)),
    (1.516, (-0.0935, 0.087, 0.0690, 0.036, 0.042, 2.1)),
    (1.534, (-0.0945, 0.092, 0.0705, 0.028, 0.038, 2.2)),
    (1.554, (-0.0950, 0.095, 0.0720, 0.020, 0.030, 2.25)),
    (1.580, (-0.0945, 0.097, 0.0735, 0.012, 0.020, 2.25)),
    (1.610, (-0.0930, 0.098, 0.0750, 0.006, 0.010, 2.2)),
    (1.640, (-0.0930, 0.097, 0.0755, 0.0, 0.0, 2.15)),
    (1.668, (-0.0850, 0.090, 0.0710, 0.0, 0.0, 2.1)),
])
SKULL_Y = 0.012
NOSE_DEPTH = Curve([(1.5510, 0), (1.5545, 0.0125), (1.5595, 0.0245), (1.5655, 0.0285), (1.5715, 0.0262),
                    (1.585, 0.0185), (1.600, 0.0115), (1.613, 0.0055), (1.626, 0.0025), (1.638, 0)])
NOSE_WIDTH = Curve([(1.551, 0.0125), (1.558, 0.0162), (1.566, 0.0142), (1.574, 0.0104), (1.590, 0.0086), (1.612, 0.0095)])
MOUTH_Z = 1.5335

FACE_ANGLES = (0, 3.3, 6.7, 10.2, 14, 18.5, 23.5, 29.5, 36.5, 44.5, 54, 65, 78, 97, 122, 150, 180)
FACE_RINGS = (1.395, 1.425, 1.452, 1.470, 1.4785, 1.4835, 1.4885, 1.4945, 1.5015, 1.5090, 1.5160, 1.5220, 1.5272,
              1.5312, 1.5338, 1.5365, 1.5405, 1.5455, 1.5510, 1.5550, 1.5600, 1.5655, 1.5715, 1.5800, 1.5890,
              1.5975, 1.6035, 1.6085, 1.6145, 1.6205, 1.6270, 1.6380, 1.6650)


def head_point(phi, height, lift=0.0):
    """A point on the bare head. phi is 0 at the front and grows towards the left ear."""
    front, back, half, rise_side, rise_back, power = SKULL(height)
    s, c = math.sin(phi), math.cos(phi)
    e = 2 / power if c > 0 else 1.0
    depth = SKULL_Y - front if c > 0 else back - SKULL_Y
    x = half * math.copysign(abs(s) ** e, s)
    y = SKULL_Y - depth * math.copysign(abs(c) ** e, c)
    z = height + (rise_side * (1 - c ** 1.3) if c > 0 else rise_side + (rise_back - rise_side) * (-c) ** 1.3)
    out = Vector((x / half ** 2, (y - SKULL_Y) / depth ** 2, 0)).normalized()
    return Vector((x, y, z)) + out * lift, out


def mouth_line(a):
    """Height of the parting of the lips at distance a from the middle: a tired, level mouth."""
    return MOUTH_Z - 0.0022 * (a / 0.026) ** 2


def face_relief(x, z):
    """How far the features stand out from the bare head."""
    a = abs(x)
    d = NOSE_DEPTH(z) / (1 + (a / NOSE_WIDTH(z)) ** 4)
    lips = mouth_line(a)
    corner = 1 - smooth(a, 0.015, 0.027)
    d += 0.0046 * bell(z, lips + 0.0062, 0.0040) * corner
    d += 0.0054 * bell(z, lips - 0.0063, 0.0046) * (1 - smooth(a, 0.012, 0.024))
    d -= 0.0052 * bell(z, lips, 0.0018) * (1 - smooth(a, 0.021, 0.030))
    d -= 0.0020 * bell(a, 0.0285, 0.004) * bell(z, lips, 0.006)
    d -= 0.0036 * bell(z, 1.5165, 0.0055) * (1 - smooth(a, 0.010, 0.026))
    d += 0.0060 * bell(z, 1.5000, 0.0105) * bell(a, 0.0, 0.019)
    d -= 0.0022 * bell(a, 0.0185 + (1.558 - z) * 0.45, 0.0035) * smooth(z, 1.522, 1.534) * smooth(z, 1.566, 1.556)
    d += 0.0058 * bell(a, 0.050, 0.016) * bell(z, 1.589, 0.011)
    d -= 0.0062 * bell(a, 0.049, 0.015) * bell(z, 1.548, 0.015)
    d -= 0.0105 * bell(a, 0.031, 0.0165) * bell(z, 1.6080, 0.0085)
    d += 0.0056 * bell(a, 0.031, 0.0115) * bell(z, 1.6060, 0.0056)
    d += 0.0052 * bell(a, 0.028, 0.022) * bell(z, 1.6245, 0.0060)
    return d


def face_color(p):
    a = abs(p.x)
    if p.y > 0.02 or p.z < 1.478:
        return scale_color(mix(SKIN, SKIN_DARK, 0.35 * bell(p.z, 1.476, 0.016)), 0.95 + 0.08 * grain(p, 30))
    c = mix(SKIN, SKIN_LIGHT, bell(a, 0.0, 0.008) * bell(p.z, 1.575, 0.02) + 0.5 * bell(a, 0.05, 0.015) * bell(p.z, 1.589, 0.01))
    c = mix(c, SKIN_RED, 0.45 * bell(a, 0.044, 0.018) * bell(p.z, 1.572, 0.014) + 0.5 * bell(a, 0.0, 0.016) * bell(p.z, 1.561, 0.007))
    jaw = smooth(p.z, 1.556, 1.538) * (1 - 0.35 * bell(a, 0.045, 0.015) * bell(p.z, 1.552, 0.012))
    c = mix(c, STUBBLE, 0.50 * jaw * (0.85 + 0.3 * grain(p, 160)))
    lips = mouth_line(a)
    mouth = (1 - smooth(a, 0.019, 0.026)) * bell(p.z, lips - 0.001, 0.0078)
    c = mix(c, LIP, 0.85 * mouth)
    c = mix(c, scale_color(SKIN_DARK, 0.45), 0.9 * bell(p.z, lips, 0.0019) * (1 - smooth(a, 0.022, 0.029)))
    c = scale_color(c, 1 - 0.55 * bell(a, 0.0085, 0.0055) * bell(p.z, 1.5535, 0.0028))
    c = mix(c, HAIR, 0.95 * smooth(a, 0.009, 0.016) * smooth(a, 0.056, 0.040) * bell(p.z, 1.6275, 0.0044))
    c = mix(c, HAIR, 0.95 * smooth(a, 0.012, 0.020) * smooth(a, 0.048, 0.040) * bell(p.z, 1.6035, 0.0030))
    shade = smooth(p.z, 1.572, 1.618)  # the hat keeps the eyes dark
    return scale_color(mix(c, SKIN_DARK, 0.5 * shade), (1 - 0.30 * shade) * (1 + 0.06 * grain(p, 60)))


def head_weight(height):
    if height < 1.41:
        return {"chest": 1.0}
    if height < 1.44:
        return {"chest": 0.4, "neck": 0.6}
    if height < 1.465:
        return {"neck": 1.0}
    if height < 1.476:
        return {"neck": 0.5, "head": 0.5}
    return {"head": 1.0}


def add_head(geo):
    half = [math.radians(a) for a in FACE_ANGLES]
    angles = half + [TAU - a for a in reversed(half[1:-1])]
    rows = []
    for height in FACE_RINGS:
        row = []
        for phi in angles:
            p, out = head_point(phi, height)
            if p.y < 0.02 and height > 1.476:
                p = p + out * face_relief(p.x, p.z)
            row.append((p, face_color(p), head_weight(height)))
        rows.append(row)
    add_rows(geo, rows, "M_Skin")


# --- Hair ------------------------------------------------------------------------

HAIR_SHAPE = Curve([  # height -> half width, front y, back y
    (1.495, (0.060, -0.050, 0.080)), (1.530, (0.0705, -0.088, 0.094)), (1.560, (0.0765, -0.097, 0.102)),
    (1.600, (0.0830, -0.101, 0.108)), (1.640, (0.0850, -0.102, 0.108)), (1.670, (0.0800, -0.094, 0.100)),
    (1.692, (0.0680, -0.078, 0.084)), (1.708, (0.0500, -0.056, 0.062)), (1.719, (0.0280, -0.032, 0.036)),
    (1.724, (0.0020, 0.000, 0.004)),
])
HAIR_LINE = Curve([(0, 1.664), (35, 1.658), (54, 1.640), (66, 1.585), (76, 1.550), (90, 1.553), (106, 1.566),
                   (124, 1.533), (150, 1.507), (180, 1.501)])


def hair_point(phi, z, lift=0.0):
    half, front, back = HAIR_SHAPE(z)
    s, c = math.sin(phi), math.cos(phi)
    depth = SKULL_Y - front if c > 0 else back - SKULL_Y
    return Vector(((half + lift) * s, SKULL_Y - (depth + lift) * c, z))


def hair_color(strand, p):
    return scale_color(mix(HAIR, HAIR_LIGHT, strand), 1 + 0.12 * grain(p, 40))


def add_hair(geo):
    """A cap combed back from the hairline to the tie at the nape. The hat hides the crown."""
    columns, rows = 28, []
    for k, t in enumerate((0.0, 0.0, 0.05, 0.10, 0.155, 0.215, 0.285, 0.38, 0.58, 1.0)):
        row = []
        for i in range(columns):
            phi = TAU * i / columns
            turn = abs((math.degrees(phi) + 180) % 360 - 180)
            low = HAIR_LINE(turn)
            strand = (k % 2) * (0.7 + 0.3 * math.sin(i * 2.3 + k))
            p = hair_point(phi, low + (1.7235 - low) * t, -0.007 if k == 0 else 0.0035 * strand - 0.001)
            row.append((p, hair_color(0.1 + 0.8 * strand, p) if k else HAIR, {"head": 1.0}))
        rows.append(row)
    add_rows(geo, rows, "M_Skin")
    add_locks(geo)
    add_ponytail(geo)


LOCKS = (  # points as (angle, height, lift) from root to tip, width
    (((60, 1.645, 0.002), (62, 1.605, 0.009), (59, 1.565, 0.012), (54, 1.528, 0.011), (50, 1.497, 0.018)), 0.0060),
    (((67, 1.640, 0.002), (71, 1.596, 0.008), (72, 1.556, 0.010), (69, 1.520, 0.012), (64, 1.490, 0.018)), 0.0072),
    (((78, 1.625, 0.002), (81, 1.585, 0.008), (80, 1.550, 0.010), (77, 1.522, 0.012)), 0.0066),
    (((-60, 1.645, 0.002), (-63, 1.602, 0.009), (-61, 1.566, 0.012), (-56, 1.535, 0.011), (-53, 1.510, 0.016)), 0.0064),
    (((-69, 1.640, 0.002), (-73, 1.596, 0.008), (-75, 1.552, 0.011), (-72, 1.514, 0.014), (-69, 1.486, 0.018)), 0.0070),
    (((-80, 1.625, 0.002), (-82, 1.585, 0.008), (-82, 1.548, 0.010), (-79, 1.524, 0.012)), 0.0062),
    (((-19, 1.668, 0.004), (-24, 1.634, 0.010), (-31, 1.600, 0.011), (-37, 1.566, 0.009), (-38, 1.545, 0.010)), 0.0036),
    (((27, 1.668, 0.004), (32, 1.630, 0.010), (40, 1.594, 0.011), (44, 1.556, 0.009)), 0.0040),
)


def add_locks(geo):
    """Loose strands that frame the face below the brim."""
    steps = 6
    for index, (points, width) in enumerate(LOCKS):
        path = Curve([(i / (len(points) - 1), tuple(hair_point(math.radians(a), z, lift)))
                      for i, (a, z, lift) in enumerate(points)])
        line = [Vector(path(i / steps)) for i in range(steps + 1)]
        radii = [width * (0.7 + 0.5 * math.sin(math.pi * min(1, i / steps * 1.2))) * (1 - (i / steps) ** 2 * 0.95)
                 for i in range(steps + 1)]
        out = Vector((line[2].x, line[2].y, 0)).normalized()
        shape = tube(line, radii, n=5, flatten=0.45, up=out.cross(Vector((0, 0, 1))))
        geo.add(shape, lambda p, k=index: hair_color(0.35 + 0.3 * math.sin(p.z * 260 + k), p), "M_Skin", "head")


def add_ponytail(geo):
    path = Curve([(0.0, (0, 0.090, 1.516)), (0.12, (0.001, 0.116, 1.508)), (0.28, (0.004, 0.139, 1.482)),
                  (0.55, (0.010, 0.149, 1.415)), (0.8, (0.010, 0.150, 1.350)), (1.0, (0.004, 0.158, 1.292))])
    radius = Curve([(0, 0.016), (0.12, 0.0125), (0.2, 0.017), (0.45, 0.0215), (0.75, 0.0165), (0.92, 0.0075), (1, 0.0008)])
    columns, rows = 10, []
    for k in range(11):
        t = k / 10
        c, ahead = Vector(path(t)), Vector(path(min(1, t + 0.02))) - Vector(path(max(0, t - 0.02)))
        row = []
        for i, p in enumerate(ring(c, 1.0, n=columns, z_axis=ahead, x_axis=(1, 0, 0))):
            strand = 1.0 if i % 2 else 0.0
            p = c + (p - c) * radius(t) * (1.08 if strand else 0.86)
            sway = 0.45 * smooth(t, 0.2, 1.0)
            row.append((p, hair_color(0.15 + 0.6 * strand, p), {"head": 1 - sway, "chest": sway}))
        rows.append(row)
    add_rows(geo, rows, "M_Skin")
    tie = [Vector(path(t)) for t in (0.085, 0.10, 0.12, 0.14, 0.155)]
    geo.add(tube(tie, [0.0145, 0.0172, 0.0160, 0.0172, 0.0145], n=10), lambda p: mix(SASH, SASH_LIGHT, 0.5 + 0.5 * math.sin(p.y * 900)), "M_Cloth", "head")


def add_chin_strap(geo):
    """The hat's ribbon, from under the brim along the cheeks to a small knot below the chin."""
    stops = ((94, 1.632, 0.016), (90, 1.590, 0.013), (84, 1.550, 0.0075), (75, 1.518, 0.0050), (62, 1.497, 0.0045),
             (46, 1.4855, 0.0045), (26, 1.4795, 0.0050), (0, 1.4770, 0.0060))
    left = [head_point(math.radians(a), h, lift) for a, h, lift in stops]
    points = left + [(on(-1, p), on(-1, n)) for p, n in reversed(left[:-1])]
    rows = []
    for i, (p, out) in enumerate(points):
        along = (points[min(i + 1, len(points) - 1)][0] - points[max(i - 1, 0)][0]).normalized()
        out = (out - along * out.dot(along)).normalized()
        if 5 <= i <= len(points) - 6:
            out = (out * 0.35 + Vector((0, 0, -1))).normalized()
        across = along.cross(out)
        color = mix(SASH, SASH_LIGHT, 0.35 + 0.3 * math.sin(i * 1.9))
        rows.append([(p + across * w + out * d, scale_color(color, k), {"head": 1.0})
                     for w, d, k in ((-0.0062, 0.0, 0.7), (-0.0050, 0.0026, 1.1), (0.0050, 0.0026, 1.1), (0.0062, 0.0, 0.7), (0.0, -0.0012, 0.5))])
    add_rows(geo, rows)


# --- Kimono ----------------------------------------------------------------------

TORSO_Y = 0.004
TORSO = Curve([  # height -> half width, front depth, back depth
    (0.96, (0.150, 0.104, 0.110)), (1.03, (0.143, 0.100, 0.103)), (1.10, (0.149, 0.109, 0.107)),
    (1.17, (0.165, 0.120, 0.117)), (1.25, (0.179, 0.127, 0.125)), (1.32, (0.187, 0.126, 0.126)),
    (1.37, (0.187, 0.116, 0.119)), (1.400, (0.173, 0.103, 0.111)), (1.420, (0.147, 0.089, 0.103)),
    (1.437, (0.115, 0.074, 0.096)), (1.452, (0.086, 0.058, 0.091)),
])
COLLAR = Curve([  # the neckline from the nape round the left of the neck, across the heart, to the right hip
    (0.00, (0.000, 0.093, 1.476)), (0.09, (0.046, 0.077, 1.476)), (0.17, (0.073, 0.036, 1.466)),
    (0.25, (0.079, -0.010, 1.446)), (0.34, (0.066, -0.054, 1.413)), (0.44, (0.041, -0.091, 1.372)),
    (0.55, (0.008, -0.117, 1.322)), (0.68, (-0.031, -0.131, 1.255)), (0.82, (-0.068, -0.131, 1.180)),
    (1.00, (-0.104, -0.116, 1.078)),
])


def torso_point(phi, z, lift=0.0):
    """A point on the kimono before its folds, and the way out of the surface there."""
    half, front, back = TORSO(z)
    s, c = math.sin(phi), math.cos(phi)
    depth = front if c > 0 else back
    e = 2 / 2.25
    p = Vector((half * math.copysign(abs(s) ** e, s), TORSO_Y - depth * math.copysign(abs(c) ** e, c), z))
    out = Vector((p.x / half ** 2, (p.y - TORSO_Y) / depth ** 2, 0)).normalized()
    above, below = TORSO(z + 0.004), TORSO(z - 0.004)
    flare = (above[0] - below[0]) * out.x ** 2 + (above[1 if c > 0 else 2] - below[1 if c > 0 else 2]) * out.y ** 2
    out = Vector((out.x, out.y, -flare / 0.008)).normalized()
    return p + out * lift, out


def onto_torso(p):
    """The point of the kimono, before its folds, that lies in the same direction from the spine."""
    z = min(1.45, max(0.97, p.z))
    half, front, back = TORSO(z)
    y = p.y - TORSO_Y
    k = (abs(p.x / half) ** 2.25 + abs(y / (front if y < 0 else back)) ** 2.25) ** (-1 / 2.25)
    return Vector((p.x * k, TORSO_Y + y * k, p.z))


def collar_point(side, t):
    """The middle of the collar band: free around the neck, then flat on the kimono."""
    x, y, z = COLLAR(t)
    half, front, _ = TORSO(min(1.45, max(0.97, z)))
    on_cloth = TORSO_Y - front * (1 - min(1.0, abs(x) / half) ** 2.25) ** (1 / 2.25)
    return on(side, (x, y + (on_cloth - y) * smooth(t, 0.26, 0.42), z))


COLLAR_LINES = [[collar_point(side, end * k / 32) for k in range(33)] for side, end in ((1, 1.0), (-1, 0.54))]
NECKLINE = Curve(sorted((math.atan2(p.x, TORSO_Y - p.y), p.z) for p in COLLAR_LINES[0] if p.x >= 0))  # angle from the front -> height of the collar


def beside_collar(p):
    """0 where the collar lies, 1 once clear of it, so folds never push through the band."""
    near = 1.0
    for line in COLLAR_LINES:
        for a, b in zip(line, line[1:]):
            along = b - a
            t = min(1.0, max(0.0, (p - a).dot(along) / along.length_squared))
            near = min(near, (p - a - along * t).length)
    return smooth(near, 0.022, 0.062)


def over_wrap(p):
    """1 on the left panel, which is worn on top, 0 on the right one."""
    edge = 0.008 - (1.322 - p.z) * 0.46
    return smooth(p.x, edge - 0.012, edge + 0.004) if p.z < 1.33 else float(p.x > 0)


def torso_fold(phi, p):
    """0..1 height of the folds in the upper kimono, and how far they stand out."""
    turn = math.degrees(phi) % 360
    wobble = 0.35 * noise.noise(p * 5 + Vector((3, 1, 7)))
    gathers = crease(turn / 24 + 0.35 * math.sin(phi * 3)) * smooth(p.z, 1.25, 1.12)
    if turn < 90 or turn > 270:
        # Pulled from each shoulder towards the opposite hip.
        lean = 1 if over_wrap(p) > 0.5 else -1
        drag = crease((p.z * 0.80 - lean * p.x * 0.75) * 11.5 + wobble) * bell(p.z, 1.235, 0.115)
    else:
        drag = crease((p.z * 0.72 + abs(p.x) * 0.9) * 10.5 + wobble) * bell(p.z, 1.26, 0.12)
    fold = max(gathers, drag)
    return fold, (0.017 * fold * smooth(p.z, 1.42, 1.31) + 0.010 * bell(p.z, 1.135, 0.035)) * smooth(p.z, 1.092, 1.125)


def kimono_color(p, fold, seed=0.0):
    t = 0.24 + 0.38 * smooth(p.z, 1.02, 1.42) + 0.34 * (fold - 0.4) + 0.10 * grain(p, 7, seed) + 0.06 * grain(p, 45, seed)
    return tone(KIMONO_DARK, KIMONO, KIMONO_LIGHT, min(1, max(0, t)))


def add_torso(geo):
    columns, rows = 56, []
    for z in (1.04, 1.095, 1.112, 1.13, 1.15, 1.172, 1.195, 1.218, 1.241, 1.264, 1.288, 1.312, 1.337, 1.362, 1.386, 1.405, 1.422, 1.438, 1.452):
        row = []
        for i in range(columns):
            phi = TAU * i / columns
            p, out = torso_point(phi, z)
            fold, lift = torso_fold(phi, p)
            clear = beside_collar(p)
            fold, lift = 0.45 + (fold - 0.45) * clear, lift * clear - 0.006 * (1 - clear)
            if math.cos(phi) > 0:
                lift += 0.006 * over_wrap(p)
                lift -= 0.070 * smooth(z - NECKLINE(abs(math.atan2(p.x, TORSO_Y - p.y))), 0.0, 0.010) * smooth(z, 1.306, 1.335)
            p = p + out * lift
            row.append((p, kimono_color(p, fold), torso_weight(p)))
        rows.append(row)
    add_rows(geo, rows)


def add_chest(geo):
    """Skin inside the open collar, from the throat to the breastbone."""
    middle = Curve([(1.275, -0.112), (1.33, -0.102), (1.37, -0.086), (1.40, -0.067), (1.418, -0.050), (1.434, -0.038), (1.450, -0.025)])
    rows = []
    for z in (1.275, 1.315, 1.35, 1.378, 1.398, 1.411, 1.421, 1.433, 1.450):
        row = []
        for i in range(13):
            x = -0.078 + 0.156 * i / 12
            a = abs(x)
            y = middle(z) + (2.6 + 4.0 * smooth(z, 1.415, 1.450)) * x * x
            y -= 0.0065 * bell(z, 1.417 + 0.22 * a, 0.0075) * smooth(a, 0.008, 0.022)
            y += 0.0060 * bell(a, 0.0, 0.011) * bell(z, 1.419, 0.011) + 0.0025 * bell(a, 0.0, 0.007) * smooth(z, 1.40, 1.36)
            p = Vector((x, y, z))
            hollow = 0.5 * bell(a, 0.0, 0.012) * bell(z, 1.420, 0.012) + 0.25 * bell(a, 0.0, 0.006) * smooth(z, 1.41, 1.36)
            row.append((p, mix(scale_color(SKIN, 0.95 + 0.08 * grain(p, 30)), SKIN_DARK, hollow), torso_weight(p)))
        rows.append(row)
    add_rows(geo, rows, "M_Skin", sheet=True)


def add_band(geo, side, stops, width, offset, height, thickness, paint):
    """A strip of cloth lying on the torso along the neckline.

    offset moves it towards the throat, height away from the body.
    """
    rows = []
    for t in stops:
        c = collar_point(side, t)
        along = (collar_point(side, min(1, t + 0.02)) - collar_point(side, max(0, t - 0.02))).normalized()
        _, out = torso_point(math.atan2(c.x, TORSO_Y - c.y), min(1.45, max(0.97, c.z)))
        standing = smooth(t, 0.38, 0.14)
        out = out.lerp(Vector((out.x, out.y, 0)).normalized() + Vector((0, 0, 0.55)), standing).normalized()
        out = (out - along * out.dot(along)).normalized()
        inner = along.cross(out) * side
        up, sunk = height(t), -2.2 * (1 - standing)  # on the kimono the edges go right into the cloth
        section = [(-0.5, -2.2, 0.62), (-0.48, 0.70, 0.95), (-0.37, 1.0, 1.12), (0.37, 1.0, 1.06), (0.48, 0.70, 1.16), (0.5, sunk, 0.62)]
        row = []
        for w, d, shade in section:
            p = c + inner * (w * width + offset)
            p = onto_torso(p).lerp(p, standing) + out * (up + d * thickness)
            row.append((p, scale_color(paint(p), shade), torso_weight(p)))
        rows.append(row if side > 0 else row[::-1])
    add_rows(geo, rows)


def add_collar(geo):
    def trim(p):
        return mix(TRIM, TRIM_LIGHT, 0.35 + 0.4 * smooth(p.z, 1.1, 1.45) + 0.25 * grain(p, 14))

    def lining(p):
        return mix(LINING, LINING_DARK, 0.18 + 0.3 * grain(p, 18))

    whole = [0, 0.045, 0.09, 0.13, 0.17, 0.21, 0.25, 0.295, 0.34, 0.39, 0.44, 0.495, 0.55, 0.615, 0.68, 0.75, 0.82, 0.91, 1.0]
    crossing = [t for t in whole if t <= 0.62]  # the right side ends here, under the left one
    on_top = lambda t: 0.003 + 0.005 * smooth(t, 0.36, 0.56)
    below = lambda t: 0.003 - 0.018 * smooth(t, 0.50, 0.61)
    add_band(geo, 1, whole, 0.044, 0.0, on_top, 0.008, trim)
    add_band(geo, -1, crossing, 0.044, 0.0, below, 0.008, trim)
    add_band(geo, 1, crossing[:-1], 0.030, 0.0185, lambda t: on_top(t) - 0.002 - 0.016 * smooth(t, 0.45, 0.54), 0.005, lining)
    add_band(geo, -1, crossing[:-1], 0.030, 0.0185, lambda t: below(t) - 0.002, 0.005, lining)


# --- Arms ------------------------------------------------------------------------

def arm_frame(side):
    """Upper arm and forearm directions, and the way the elbow points."""
    s, e, w = on(side, SHOULDER), on(side, ELBOW), on(side, WRIST)
    reach = (w - s).normalized()
    point = (e - s) - reach * (e - s).dot(reach)
    return (e - s).normalized(), (w - e).normalized(), point.normalized()


SLEEVE_SIZE = Curve([  # along the sleeve -> depth at the inside of the elbow, at its point, and half thickness
    (0.00, (0.022, 0.024, 0.014)), (0.125, (0.030, 0.034, 0.020)), (0.160, (0.040, 0.048, 0.030)),  # hidden in the shoulder
    (0.19, (0.088, 0.078, 0.046)), (0.26, (0.085, 0.079, 0.051)), (0.50, (0.073, 0.090, 0.060)),
    (0.80, (0.074, 0.122, 0.067)), (1.00, (0.082, 0.150, 0.074)),
])


def add_sleeve(geo, side):
    """A wide kimono sleeve: narrow at the shoulder, hanging open below the elbow."""
    upper, fore, point = arm_frame(side)
    shoulder, elbow = on(side, SHOULDER), on(side, ELBOW)
    path = Curve([(0.0, on(side, (0.088, 0.016, 1.372))), (0.12, on(side, (0.136, 0.015, 1.361))),
                  (0.26, on(side, (0.192, 0.015, 1.332))), (0.50, shoulder + upper * 0.165),
                  (0.80, shoulder + upper * 0.275), (1.0, elbow + (upper + fore).normalized() * 0.050)])
    columns, folds, rows = 28, 6, []
    phase = 0.0 if side > 0 else 0.37
    for t in (0.0, 0.125, 0.16, 0.19, 0.25, 0.33, 0.42, 0.52, 0.62, 0.71, 0.79, 0.86, 0.93, 0.975, 1.0):
        c = Vector(path(t))
        along = (Vector(path(min(1, t + 0.02))) - Vector(path(max(0, t - 0.02)))).normalized()
        back = (point - along * point.dot(along)).normalized()
        wide = along.cross(back)
        inside, elbow_side, thick = SLEEVE_SIZE(t)
        row = []
        for i in range(columns):
            a = TAU * i / columns
            ca, sa = math.cos(a), math.sin(a)
            fold = crease(folds * i / columns + 0.9 * t + phase + 0.16 * math.sin(a * 2 + t * 5))
            pinch = crease(t * 8 + 0.5 * ca) * bell(t, 0.76, 0.2) * smooth(ca, 0.5, -0.7)
            open_end = smooth(t, 0.18, 1.0)
            size = 1 + (0.05 + 0.27 * open_end) * (fold - 0.55) - 0.16 * pinch
            p = c + back * (ca * (elbow_side if ca > 0 else inside) * size) + wide * (sa * thick * size)
            p += along * (0.090 * ((1 + ca) / 2) ** 1.7 * t ** 4 + 0.012 * (fold - 0.5) * t ** 6)
            shade = 0.40 + 0.46 * (fold - 0.55) * (0.4 + 0.6 * open_end) - 0.22 * pinch + 0.16 * smooth(t, 0.5, 0.0) + 0.09 * grain(p, 8, side)
            color = tone(KIMONO_DARK, KIMONO, KIMONO_LIGHT, min(1, max(0, shade)))
            if t > 0.95:
                color = mix(TRIM, TRIM_LIGHT, 0.2 + 0.6 * fold)
            follow = max(smooth(t, 0.03, 0.34), torso_weight(p).get(bone_on("upper_arm", side), 0.0))
            bend = 0.78 * smooth(t, 0.64, 1.0)
            w = {"chest": 1 - follow, bone_on("upper_arm", side): follow * (1 - bend), bone_on("lower_arm", side): follow * bend}
            row.append((p, color, w))
        rows.append(row)
    rows += tucked_hem(rows, 0.007, 3, scale_color(LINING_DARK, 0.42))
    add_rows(geo, rows, cap_start=False)


def add_forearm(geo, side):
    """Strips of cloth wound from below the elbow over the wrist."""
    _, fore, point = arm_frame(side)
    elbow, wrist = on(side, ELBOW), on(side, WRIST)
    length = (wrist - elbow).length
    radius = Curve([(0.0, 0.020), (0.035, 0.0360), (0.075, 0.0430), (0.14, 0.038), (length - 0.02, 0.0300), (length + 0.03, 0.0310)])
    back = (point - fore * point.dot(fore)).normalized()
    wide = fore.cross(back)
    columns, turns, rows = 12, 9, []
    stops = [(0.0, 0.0, 0)]  # the slim end stays hidden in the sleeve however far the elbow bends
    for k in range(turns):
        start = 0.012 + (length + 0.010) * k / turns
        stops += [(start, 0.0036, k), (start + (length + 0.010) / turns * 0.86, 0.0006, k)]
    rng = random.Random(11 + side)
    worn = [rng.uniform(-0.5, 0.5) for _ in range(turns)]
    for d, proud, k in stops:
        row = []
        for i in range(columns):
            a = TAU * i / columns
            along = d + 0.0085 * math.cos(a + 0.8)
            p = elbow + fore * along + (back * math.cos(a) + wide * math.sin(a) * 0.92) * (radius(along) + proud)
            t = (0.66 if proud > 0.002 else 0.22) + 0.30 * worn[k] + 0.22 * grain(p, 30, side)
            hand = 0.85 * smooth(along, length - 0.030, length + 0.022)
            row.append((p, tone(WRAP_DARK, WRAP, WRAP_LIGHT, min(1, max(0, t))), {bone_on("lower_arm", side): 1 - hand, bone_on("hand", side): hand}))
        rows.append(row)
    add_rows(geo, rows)


# --- Hands ----------------------------------------------------------------------
# Modelled as a right hand hanging down: fingers -Z, thumb -Y, palm +X, wrist at the origin.

GRIP_TILT = math.radians(14)
GRIP_CENTER = Vector((0.033, 0.0, -0.094))
KNUCKLES = (  # y, z of the knuckle; bone lengths; radius at the base
    (-0.0325, -0.0985, (0.044, 0.028, 0.023), 0.0104),
    (-0.0105, -0.0965, (0.048, 0.031, 0.024), 0.0107),
    (0.0115, -0.0915, (0.045, 0.029, 0.023), 0.0102),
    (0.0320, -0.0845, (0.036, 0.022, 0.020), 0.0091),
)
GRIP = ((32, 66, 52), (31, 65, 52), (31, 66, 52), (30, 70, 56))
COMMAND = ((3, 9, 7), (6, 11, 8), (60, 84, 50), (64, 84, 54))  # index and middle extended, the others folded


def hand_matrix(side):
    fore = arm_frame(side)[1]
    thumb = Vector((0, -1, 0))
    thumb = (thumb - fore * thumb.dot(fore)).normalized()
    m = Matrix((thumb.cross(fore), -thumb, -fore)).transposed().to_4x4()
    m.translation = on(side, WRIST)
    return m


def finger_line(start, angles, lengths):
    """Joint positions of a finger that curls towards +X."""
    points, bend, p = [Vector(start)], 0.0, Vector(start)
    for angle, length in zip(angles, lengths):
        bend += math.radians(angle)
        p = p + Vector((math.sin(bend), 0, -math.cos(bend))) * length
        points.append(p)
    return points


def add_digit(geo, joints, radius, bone):
    """A finger or thumb: a tapering tube, fuller at the joints, with a rounded tip."""
    line, radii = [joints[0]], [radius * 1.04]
    for k, (a, b) in enumerate(zip(joints, joints[1:])):
        slim = radius * (1 - 0.09 * k)
        line += [a.lerp(b, 0.3), a.lerp(b, 0.72)]
        radii += [slim * 0.99, slim * 0.93]
        if k < len(joints) - 2:
            line.append(b)
            radii.append(slim * 0.98)
    end = (joints[-1] - joints[-2]).normalized()
    line += [joints[-1], joints[-1] + end * radius * 0.42]
    radii += [radius * 0.66, radius * 0.24]

    def color(p):
        near = min((p - j).length for j in joints[1:-1])
        return scale_color(mix(SKIN, SKIN_RED, 0.55 * bell(near, 0.0, 0.010)), 0.97 + 0.12 * grain(p, 50))

    geo.add(tube(line, radii, n=6, up=(0, 1, 0)), color, "M_Skin", bone)


def hand_geo(pose, thumb):
    """One hand in the canonical frame, wrapped in cloth up to the knuckles."""
    geo = Geo()
    outline = Curve([  # height -> centre x, half thickness, centre y, half width
        (-0.106, (0.001, 0.0095, -0.001, 0.040)), (-0.094, (0.0005, 0.0130, -0.001, 0.0435)),
        (-0.060, (0.000, 0.0165, -0.002, 0.0425)), (-0.030, (0.000, 0.0185, -0.001, 0.0365)),
        (0.000, (0.000, 0.0200, 0.000, 0.0270)), (0.018, (0.000, 0.0195, 0.000, 0.0240)),
    ])
    rows = []
    for k, z in enumerate((0.018, -0.006, -0.012, -0.029, -0.034, -0.052, -0.058, -0.082, -0.096, -0.106)):
        cx, thick, cy, wide = outline(z)
        proud = 0.0016 if k in (2, 4, 6) else 0.0
        row = []
        for p in ring((cx, cy, z), thick + proud, wide + proud, n=14, power=2.7):
            p = Vector((p.x, p.y, p.z + 0.14 * p.y * smooth(z, 0.0, -0.06)))
            t = 0.56 + 0.26 * (proud > 0) - 0.2 * (k in (3, 5, 7)) + 0.2 * grain(p, 40)
            color = tone(WRAP_DARK, WRAP, WRAP_LIGHT, t) if z > -0.09 else mix(SKIN, SKIN_RED, 0.3)
            row.append((p, color, {"hand": 1.0}))
        rows.append(row)
    add_rows(geo, rows[::-1])
    for (y, z, lengths, radius), angles in zip(KNUCKLES, pose):
        add_digit(geo, finger_line((-0.002, y, z), angles, lengths), radius, "hand")
    add_digit(geo, [Vector(p) for p in thumb], 0.0118, "hand")
    return geo


THUMB_ON_GRIP = ((0.005, -0.030, -0.030), (0.020, -0.047, -0.055), (0.046, -0.043, -0.078), (0.059, -0.026, -0.091))
THUMB_FOLDED = ((0.005, -0.030, -0.030), (0.018, -0.041, -0.056), (0.034, -0.026, -0.082), (0.039, -0.004, -0.096))


def add_hand(geo, side):
    if side < 0:
        hand = hand_geo(GRIP, THUMB_ON_GRIP)
    else:
        hand = hand_geo(COMMAND, THUMB_FOLDED).mirrored()
    hand.weights = [{bone_on("hand", side): 1.0} for _ in hand.weights]
    geo.merge(hand, hand_matrix(side))


def add_arms(geo):
    for side in (1, -1):
        add_sleeve(geo, side)
        add_forearm(geo, side)
        add_hand(geo, side)


# --- Sash --------------------------------------------------------------------------

def sash_color(p, ridge, seed=0.0):
    t = 0.30 + 0.45 * ridge + 0.22 * grain(p * Vector((0.3, 0.3, 1)).length, 9, seed)
    return tone(SASH_DARK, SASH, SASH_LIGHT, min(1, max(0, t)))


def add_sash(geo):
    """Three turns of heavy cloth over the top of the hakama, knotted behind the right hip."""
    section = (  # height, how far it stands out, 0..1 ridge
        (0.968, 0.004, 0.0), (0.972, 0.020, 0.4), (0.985, 0.0265, 0.9), (1.004, 0.0250, 0.7), (1.012, 0.0185, 0.0),
        (1.020, 0.0270, 0.7), (1.038, 0.0300, 1.0), (1.055, 0.0255, 0.6), (1.062, 0.0185, 0.0),
        (1.070, 0.0245, 0.7), (1.090, 0.0240, 0.9), (1.106, 0.012, 0.2),
    )
    columns, rows = 38, []
    for z, proud, ridge in section:
        row = []
        for i in range(columns):
            phi = TAU * i / columns
            slant = 0.007 * math.sin(phi + 0.6) + 0.003 * math.sin(phi * 3 + z * 40)
            p, out = torso_point(phi, z + slant)
            tuck = 0.0045 * crease(phi * 1.6 + z * 14) * ridge
            p = p + out * (proud - tuck)
            row.append((p, sash_color(p, ridge - 0.35 * crease(phi * 1.6 + z * 14) * ridge), torso_weight(p)))
        rows.append(row)
    add_rows(geo, rows)
    add_sash_knot(geo)


def add_sash_knot(geo):
    phi = math.radians(-128)
    at, out = torso_point(phi, 1.028, 0.030)
    across = Vector((0, 0, 1)).cross(out).normalized()
    up = Vector((0, 0, 1))

    def local(x, y, z):
        return at + across * x + out * y + up * z

    knot = [local(-0.034, 0.000, 0.020), local(-0.020, 0.016, 0.012), local(0.0, 0.022, 0.0), local(0.020, 0.016, -0.012), local(0.034, 0.000, -0.020)]
    geo.add(tube(knot, [0.014, 0.024, 0.026, 0.024, 0.014], n=9, flatten=0.8), lambda p: sash_color(p, 0.55 + 0.45 * math.sin((p - at).dot(across) * 190)), "M_Cloth", torso_weight)
    for x, lean, length, wide, seed in ((-0.012, -0.10, 0.36, 0.034, 1.0), (0.016, 0.09, 0.29, 0.031, 2.0)):
        rows = []
        for k in range(9):
            t = k / 8
            drop = 0.012 + length * t
            c = local(x + lean * length * t + 0.008 * math.sin(t * 5 + seed), 0.014 + 0.115 * t ** 0.8 + 0.010 * math.sin(t * 6 + seed), -drop)
            half = wide * (0.55 + 0.45 * smooth(t, 0.0, 0.35))
            row = []
            for u, d in ((-1, 0), (-0.45, 1), (0.45, 1), (1, 0), (0.45, -0.7), (-0.45, -0.7)):
                p = c + across * (u * half) + out * (d * 0.0065 + 0.007 * math.sin(u * 2.2 + t * 4 + seed))
                hang = smooth(t, 0.05, 0.55) * 0.75
                row.append((p, sash_color(p, 0.25 + 0.6 * max(0, d), seed), {"hips": 1 - hang, "skirt_R": hang * 0.55, "skirt_B": hang * 0.45}))
            rows.append(row)
        add_rows(geo, rows)


# --- Hakama ------------------------------------------------------------------------

LEG = Curve([  # height -> centre x and y, half width, half depth
    (1.03, (0.080, 0.003, 0.082, 0.110)), (0.92, (0.086, 0.003, 0.098, 0.124)), (0.78, (0.098, 0.001, 0.114, 0.137)),
    (0.62, (0.108, 0.000, 0.127, 0.150)), (0.46, (0.115, 0.000, 0.139, 0.163)), (0.30, (0.121, 0.005, 0.152, 0.178)),
    (0.18, (0.126, 0.010, 0.163, 0.192)), (0.09, (0.130, 0.013, 0.172, 0.203)),
])
PLEAT = ((0.00, 0.00), (0.22, 0.42), (0.48, 0.80), (0.70, 1.00), (0.81, 0.90), (0.91, 0.20))  # a pressed fold: slow rise, sharp edge
PLEATS = 10


def leg_outline(side, theta, z):
    """Where the hakama runs, before pleating. theta is 0 at the front and 90 degrees at the outside of the leg."""
    cx, cy, ax, ay = LEG(z)
    round_leg = Vector((cx + ax * math.sin(theta), cy - ay * math.cos(theta), z))
    # At the waist each leg covers half of the pelvis and meets the other in the middle.
    turn = (math.degrees(theta) + 20) % 360
    if turn <= 220:
        a = math.radians(turn / 220 * 180)
        waist = Vector((0.158 * math.sin(a), 0.003 - 0.114 * math.cos(a), z))
    else:
        waist = Vector((-0.010, 0.003 + 0.114 * (1 - 2 * (turn - 220) / 140), z))
    p = waist.lerp(round_leg, smooth(z, 1.0, 0.72))
    return on(side, p)


def hakama_weight(side, theta, z):
    """Pelvis, thigh and shin by height; the skirt bones hold part of the front, back and outside."""
    leg = smooth(z, 0.985, 0.79)
    shin = smooth(z, KNEE.z + 0.15, KNEE.z - 0.15)
    front, back, outer = (max(0.0, v) ** 1.5 for v in (math.cos(theta), -math.cos(theta), math.sin(theta)))
    loose = 0.36 * smooth(z, 0.88, 0.42) / max(1.0, front + back + outer)
    w = {"skirt_F": loose * front, "skirt_B": loose * back, bone_on("skirt", side): loose * outer}
    held = 1 - sum(w.values())
    w["hips"] = (1 - leg) * held
    w[bone_on("thigh", side)] = leg * (1 - shin) * held
    w[bone_on("shin", side)] = leg * shin * held
    return {k: v for k, v in sorted(w.items(), key=lambda kv: -kv[1])[:4] if v > 0}


def add_hakama_leg(geo, side):
    rng = random.Random(21 + side)
    depth = [rng.uniform(0.75, 1.2) for _ in range(PLEATS)]
    shift = [rng.uniform(-0.10, 0.10) for _ in range(PLEATS)]
    rows = []
    for z in (0.99, 0.925, 0.86, 0.795, 0.725, 0.65, 0.57, 0.49, 0.41, 0.33, 0.25, 0.17, 0.105):
        fall = smooth(z, 1.0, 0.10)
        row = []
        for k in range(PLEATS):
            for s_in, height in PLEAT:
                theta = TAU * (k + s_in + shift[k] * (0.4 + fall) + 0.16 * math.sin(z * 9 + k * 2.1) * fall) / PLEATS
                p = leg_outline(side, theta, z)
                e = 0.012
                ahead, behind = leg_outline(side, theta + e, z), leg_outline(side, theta - e, z)
                out = (ahead - behind).cross(Vector((0, 0, 1))).normalized() * side
                swell = 0.012 * math.sin(theta * 2 + z * 7 + side) * fall
                amount = (0.006 + 0.026 * fall ** 0.8) * depth[k]
                p = p + out * (amount * (height - 0.45) + swell)
                p.z -= 0.012 * (height - 0.5) * smooth(z, 0.3, 0.1)
                t = 0.46 + 0.62 * (height - 0.55) + 0.10 * smooth(z, 0.55, 1.0) + 0.10 * grain(p, 9, side) - 0.12 * smooth(z, 0.25, 0.10)
                color = tone(HAKAMA_DARK, HAKAMA, HAKAMA_LIGHT, min(1, max(0, t)))
                row.append((p, color, hakama_weight(side, theta, z)))
        rows.append(row)
    rows += tucked_hem(rows, 0.008, 2, scale_color(HAKAMA_DARK, 0.7))
    add_rows(geo, rows, cap_start=False)


# --- Feet ----------------------------------------------------------------------------

FOOT = (  # along the foot (toes negative) -> half width, height of the top, sideways drift
    (0.068, 0.013, 0.052, 0.000), (0.060, 0.026, 0.074, 0.000), (0.040, 0.033, 0.094, 0.000), (0.010, 0.034, 0.102, 0.000),
    (-0.025, 0.036, 0.092, 0.001), (-0.060, 0.040, 0.074, 0.003), (-0.095, 0.0455, 0.058, 0.005), (-0.125, 0.0475, 0.047, 0.006),
    (-0.152, 0.0440, 0.039, 0.005), (-0.174, 0.0350, 0.032, 0.002), (-0.187, 0.0200, 0.025, -0.001),
)
SOLE = 0.020


def add_foot(geo, side):
    """A split-toed tabi in a straw sandal, and the wrapped shin inside the hakama."""
    turn = Matrix.Translation(Vector((ANKLE.x, ANKLE.y, 0))) @ Matrix.Rotation(math.radians(8), 4, "Z")

    def at(x, y, z):
        return on(side, turn @ Vector((x, y, z)))

    foot, shin = bone_on("foot", side), bone_on("shin", side)
    rows = []
    for y, half, top, drift in FOOT:
        row = []
        for i in range(14):
            a = TAU * i / 14
            ca, sa = math.cos(a), math.sin(a)
            x = drift + half * math.copysign(abs(sa) ** 0.8, sa)
            z = SOLE - 0.002 + (top - SOLE) * (max(0.0, ca) ** 0.85)
            split = bell(x, -0.013, 0.006) * smooth(y, -0.118, -0.150) * smooth(ca, 0.1, 0.5)
            z -= split * 0.006
            color = mix(TABI_DARK, TABI, 0.25 + 0.75 * smooth(z, SOLE, top) - 0.8 * split)
            row.append((at(x, y, z), scale_color(color, 1 + 0.12 * grain(Vector((x, y, z)), 40)), {foot: 1.0}))
        rows.append(row if side > 0 else row[::-1])
    add_rows(geo, rows)

    leg = []
    for z, r in ((0.070, 0.036), (0.098, 0.036), (0.125, 0.0345), (0.165, 0.036), (0.215, 0.033)):
        ankle = smooth(z, 0.075, 0.135)
        leg.append([(on(side, p), mix(TABI_DARK, TABI, 0.4 + 0.5 * (i % 2)), {foot: 1 - ankle, shin: ankle})
                    for i, p in enumerate(ring((ANKLE.x, ANKLE.y - 0.10 * (z - 0.09), z), r, n=8))])
    add_rows(geo, leg)

    outline = [(half + 0.007, y) for y, half, _, _ in FOOT]
    outline = [(x + d, y) for (x, y), (_, _, _, d) in zip(outline, FOOT)] + [(-x + d, y) for (x, y), (_, _, _, d) in zip(outline, FOOT)][::-1]
    base = prism([(x, -y) for x, y in outline], SOLE, bevel_width=0.004)
    sole = [at(v.x, -v.z, v.y + SOLE / 2) for v in base[0]], base[1]
    straw = lambda p: scale_color(mix(STRAW_DARK, STRAW, 0.5 + 0.5 * math.sin(p.y * 420)), 0.85 + 0.2 * grain(p, 60))
    geo.add(sole, straw, "M_Straw", foot)
    cords = (
        ((-0.013, -0.158, 0.030), (-0.016, -0.140, 0.052), (-0.022, -0.100, 0.066), (-0.034, -0.055, 0.066), (-0.040, -0.015, 0.045), (-0.038, 0.010, 0.026)),
        ((-0.013, -0.158, 0.030), (-0.009, -0.140, 0.053), (0.008, -0.100, 0.070), (0.031, -0.055, 0.070), (0.041, -0.015, 0.045), (0.038, 0.010, 0.026)),
        ((-0.036, 0.020, 0.030), (-0.037, 0.000, 0.080), (-0.020, -0.022, 0.102), (0.0, -0.028, 0.106), (0.020, -0.022, 0.102), (0.037, 0.000, 0.080), (0.036, 0.020, 0.030)),
        ((-0.030, 0.050, 0.028), (-0.034, 0.046, 0.070), (-0.026, 0.066, 0.088), (0.0, 0.076, 0.092), (0.026, 0.066, 0.088), (0.034, 0.046, 0.070), (0.030, 0.050, 0.028)),
    )
    for cord in cords:
        line = Curve([(i / (len(cord) - 1), c) for i, c in enumerate(cord)])
        geo.add(tube([at(*line(i / 5)) for i in range(6)], 0.0056, n=4), lambda p: scale_color(STRAW, 0.95 + 0.25 * math.sin(p.z * 700 + p.y * 500)), "M_Straw", foot)


# --- Hat ---------------------------------------------------------------------------

def add_hat(geo):
    """A nón lá: palm leaf over bamboo hoops, bound at the brim. Apex at the origin, opening downwards."""
    columns, hoops = 72, 10
    rng = random.Random(7)
    leaf = [rng.uniform(-1, 1) for _ in range(columns // 2)]
    slope = HAT_HEIGHT / HAT_RADIUS

    def row(r, lift, paint):
        out = []
        for i in range(columns):
            a = TAU * i / columns
            seam = i % 2
            z = -r * slope + (lift + (0.0013 if seam else 0.0)) * min(1.0, r / 0.05)
            p = Vector((r * math.sin(a), -r * math.cos(a), z))
            out.append((p, paint(p, i, seam, r), {}))
        return out

    def straw(crest):
        def paint(p, i, seam, r):
            along = noise.noise(Vector((i * 0.9, r * 16, 3.1)))
            wide = smooth(r, 0.02, 0.13)  # the ribs meet at the tip, where their contrast would only flicker
            t = 0.50 + (0.17 * leaf[i // 2] + (0.13 if seam else -0.10) + 0.20 * along) * wide + (0.12 if crest else -0.13)
            t += 0.10 * smooth(r, 0.12, 0.40) - 0.22 * smooth(r, 0.10, 0.0) - 0.16 * smooth(r, 0.395, 0.42)
            return tone(STRAW_DARK, STRAW, STRAW_LIGHT, min(1, max(0, t)))
        return paint

    def under(p, i, seam, r):
        return scale_color(STRAW_SHADE, (0.75 if seam else 1.05) * (0.55 + 0.6 * r / HAT_RADIUS))

    rows = [row(0.004, -0.001, straw(True)), row(0.020, 0.0, straw(False))]
    for k in range(hoops):
        r = 0.045 + (HAT_RADIUS - 0.062) * k / (hoops - 1)
        rows.append(row(r, 0.0022, straw(True)))
        if k < hoops - 1:
            rows.append(row(r + 0.021, 0.0, straw(False)))
    rim = lambda shade: lambda p, i, seam, r: scale_color(mix(STRAW, STRAW_LIGHT, 0.55 if i % 4 < 2 else 0.2), shade)
    rows += [row(HAT_RADIUS - 0.007, 0.0004, straw(False)), row(HAT_RADIUS - 0.004, 0.0034, rim(1.0)),
             row(HAT_RADIUS, 0.0026, rim(1.08)), row(HAT_RADIUS + 0.001, -0.0012, rim(0.8)),
             row(HAT_RADIUS - 0.005, -0.0046, rim(0.6)), row(HAT_RADIUS - 0.026, -0.0060, under), row(0.012, -0.0060, under)]
    add_rows(geo, list(reversed(rows)), "M_Straw")


def hat_matrix():
    """Where the hat sits on the head: raised on its inner ring and tipped back."""
    return Matrix.Translation((0, -0.002, 1.764)) @ Matrix.Rotation(math.radians(-HAT_TILT), 4, "X")


def make_hat():
    geo = Geo()
    add_hat(geo)
    hat = geo.build("ronin_hat", sharp=60)
    hat.matrix_world = hat_matrix()
    return hat


# --- Katana and sheath ---------------------------------------------------------------

def blade_spine(z):
    """The curve of the sword: how far it has bent towards its back at height z above the grip."""
    return 0.062 * (max(0.0, z - 0.03) / BLADE_LENGTH) ** 2


def blade_width(q):
    """From edge to back, at the share q of the way from the guard to the point."""
    return 0.0370 - 0.0090 * q


def add_blade(geo):
    """Ridged blade along +Z with its edge towards -Y.

    Steel mirrors the dusk and turns dark, so only the flats are metal. The honed edge and the back
    are painted light and matt: a bright line that shows the sword from every side.
    """
    sections = []
    for q in (0.0, 0.10, 0.22, 0.34, 0.46, 0.58, 0.70, 0.81, 0.90, 0.945, 0.965, 0.982, 0.994, 1.0):
        z = BLADE_BASE + BLADE_LENGTH * q
        point = smooth(q, 0.93, 1.0)
        back = blade_spine(z) + blade_width(q) / 2
        edge = back - blade_width(q) * (1 - point ** 2.2)
        temper = edge + (back - edge) * (0.29 + 0.05 * math.sin(q * 46))
        ridge, corner = back - (back - edge) * 0.34, back - (back - edge) * 0.10
        thick = (0.0094 - 0.0030 * q) * (1 - 0.86 * point ** 2)
        sections.append([Vector((x * thick, y, z)) for x, y in (
            (-0.31, temper), (0, edge), (0.31, temper), (0.5, ridge), (0.40, corner), (0, back), (-0.40, corner), (-0.5, ridge))])
    honed, flat, spine = (STEEL_BEVEL, STEEL_EDGE, STEEL_BEVEL), (STEEL, STEEL_BEVEL, STEEL), (STEEL_BACK,) * 3
    for start, surface, colors in ((0, "M_Cloth", honed), (2, "M_Steel", flat), (4, "M_Cloth", spine), (6, "M_Steel", flat)):
        add_rows(geo, [[(section[(start + k) % 8], c, {}) for k, c in enumerate(colors)] for section in sections], surface, sheet=True)


def add_hilt(geo):
    y0 = blade_spine(BLADE_BASE)
    collar = [[(Vector((x * 0.0070, y0 + y * 0.0205, z)), scale_color(BRASS, k), {}) for x, y in ((-1, -0.9), (0, -1.05), (1, -0.9), (1, 0.9), (0, 1), (-1, 0.9))]
              for z, k in ((0.066, 0.8), (0.072, 1.1), (0.098, 1.0), (0.101, 0.7))]
    add_rows(geo, collar, "M_Steel")

    guard = []
    for r, z, k in ((0.010, 0.0600, 0.7), (0.0335, 0.0600, 0.8), (0.0385, 0.0612, 1.7), (0.0400, 0.0635, 2.1), (0.0385, 0.0658, 1.9), (0.0335, 0.0670, 0.9), (0.010, 0.0670, 0.7)):
        row = []
        for i in range(24):
            a = TAU * i / 24
            lobe = r * (1 - 0.055 * math.cos(4 * a)) if r > 0.02 else r
            row.append((Vector((lobe * math.sin(a), y0 - lobe * math.cos(a), z)), scale_color(IRON, k), {}))
        guard.append(row)
    add_rows(geo, guard, "M_Steel")
    for z0, z1, r in ((0.050, 0.0605, 0.0205), (-0.186, -0.166, 0.0195)):
        ends = [[(Vector((p.x, p.y, z)), scale_color(IRON, k), {}) for p in ring((0, blade_spine(z), z), (r - d) * 0.78, r - d, n=10)]
                for z, d, k in ((z0, 0.006, 0.8), (z0 + 0.003, 0.0, 1.5), (z1 - 0.002, 0.0, 1.2), (z1, 0.003, 0.8))]
        add_rows(geo, ends, "M_Steel")

    rows, turns = [], 9
    for k in range(turns * 2 + 1):
        z = -0.168 + 0.219 * k / (turns * 2)
        waist = 1 - 0.10 * bell(z, -0.06, 0.07)
        row = []
        for i, p in enumerate(ring((0, 0, z), 0.0142 * waist, 0.0182 * waist, n=12)):
            window = i in (0, 6) and k % 2 == 1  # ray skin shows between the crossed wraps
            p = p * 1.0 if not window else Vector((p.x * 0.90, p.y, p.z))
            crossing = 1.0 if (i + k) % 2 else 0.0
            color = LINING if window else mix(srgb("#20242f"), srgb("#4a536a"), 0.25 + 0.6 * crossing)
            row.append((p + Vector((0, blade_spine(z), 0)), color, {}))
        rows.append(row)
    add_rows(geo, rows, "M_Cloth")


def in_grip():
    """The katana's place in the canonical right hand: blade past the thumb, edge past the knuckles."""
    c, s = math.cos(GRIP_TILT), math.sin(GRIP_TILT)
    tip, edge = Vector((0, -c, -s)), Vector((0, s, -c))
    m = Matrix(((-edge).cross(tip), -edge, tip)).transposed().to_4x4()
    m.translation = GRIP_CENTER
    return m


def make_katana():
    geo = Geo()
    add_blade(geo)
    add_hilt(geo)
    geo.weights = [{} for _ in geo.weights]
    katana = geo.build("ronin_katana", sharp=24)
    katana.matrix_world = hand_matrix(-1) @ in_grip()
    return katana


SHEATH_MOUTH = Vector((0.156, -0.112, 1.022))
SHEATH_LINE = Vector((0.13, 0.86, -0.43)).normalized()


def sheath_matrix():
    """At the left hip, edge up. Local +Z runs from the mouth to the end, -Y is the edge side."""
    up = (Vector((0.10, 0, 1)) - SHEATH_LINE * SHEATH_LINE.z).normalized()
    m = Matrix(((-up).cross(SHEATH_LINE), -up, SHEATH_LINE)).transposed().to_4x4()
    m.translation = SHEATH_MOUTH
    return m


def make_sheath():
    """Black lacquer with a red cast; the light along its back is painted in, so it gleams in any season."""
    geo = Geo()
    length = 0.75
    stops = [(0.0, 0.75, 1), (0.003, 1.10, 1), (0.026, 1.10, 1), (0.029, 1.0, 0), (0.14, 1.0, 0), (0.26, 0.985, 0), (0.38, 0.965, 0),
             (0.49, 0.94, 0), (0.60, 0.91, 0), (0.695, 0.88, 0), (0.698, 0.99, 1), (0.738, 0.95, 1), (0.75, 0.55, 1)]
    rows = []
    for z, size, fitting in stops:
        row = []
        for p in ring((0, 0, z), 0.0148 * size, 0.0215 * size, n=14, x_axis=(1, 0, 0)):
            up = -p.y / 0.0215
            gleam = bell(up, 0.62, 0.30) * (0.65 if p.x > 0 else 0.45)
            color = mix(LACQUER, LACQUER_LIGHT, gleam * 1.3)
            if fitting:
                color = mix(scale_color(BRASS, 0.35), BRASS, 0.25 + 0.75 * gleam)
            row.append((p + Vector((0, 0.058 * (z / length) ** 2, 0)), color, {}))
        rows.append(row)
    add_rows(geo, rows, "M_Wood")
    cord = lambda p: mix(SASH, SASH_LIGHT, 0.5 + 0.5 * math.sin((p.x + p.z) * 900))
    coil = [Vector((0.0185 * math.sin(a), -0.0245 * math.cos(a), 0.108 + 0.0095 * a / TAU)) for a in (TAU * i / 9 for i in range(28))]
    geo.add(tube(coil, 0.0048, n=5), cord, "M_Wood", {})
    for sway, drop in ((0.014, 0.17), (0.030, 0.13)):
        fall = Curve([(0, (0.018, 0.0, 0.122)), (0.25, (0.030, 0.030, 0.120 + sway)), (0.6, (0.030, 0.09, 0.105 + sway)), (1, (0.026, drop, 0.070 + sway))])
        geo.add(tube([Vector(fall(i / 6)) for i in range(7)], [0.0044] * 5 + [0.0066, 0.0052], n=5), cord, "M_Wood", {})
    geo.weights = [{} for _ in geo.weights]
    sheath = geo.build("ronin_sheath", sharp=45)
    sheath.matrix_world = sheath_matrix()
    return sheath


# --- Skeleton ------------------------------------------------------------------------

def add_body(geo):
    add_head(geo)
    add_hair(geo)
    add_chin_strap(geo)
    add_torso(geo)
    add_chest(geo)
    add_collar(geo)
    add_arms(geo)
    add_sash(geo)
    for side in (1, -1):
        add_hakama_leg(geo, side)
        add_foot(geo, side)


def bones():
    """(name, parent, head, tail) of every bone, parents first."""
    out = [
        ("root", None, Vector((0, 0, 0)), Vector((0, 0, 0.12))),
        ("hips", "root", HIPS, SPINE),
        ("spine", "hips", SPINE, CHEST),
        ("chest", "spine", CHEST, Vector((0, 0.014, 1.40))),
        ("neck", "chest", NECK, HEAD),
        ("head", "neck", HEAD, CROWN),
    ]
    for side in (1, -1):
        out += [
            (bone_on("upper_arm", side), "chest", on(side, SHOULDER), on(side, ELBOW)),
            (bone_on("lower_arm", side), bone_on("upper_arm", side), on(side, ELBOW), on(side, WRIST)),
            (bone_on("hand", side), bone_on("lower_arm", side), on(side, WRIST), hand_matrix(side) @ Vector((0, 0, -0.095))),
            (bone_on("thigh", side), "hips", on(side, HIP), on(side, KNEE)),
            (bone_on("shin", side), bone_on("thigh", side), on(side, KNEE), on(side, ANKLE)),
            (bone_on("foot", side), bone_on("shin", side), on(side, ANKLE), on(side, TOE)),
            (bone_on("skirt", side), "hips", on(side, (0.150, 0.0, 0.94)), on(side, (0.270, 0.01, 0.35))),
        ]
    out += [
        ("skirt_F", "hips", Vector((0, -0.110, 0.94)), Vector((0, -0.185, 0.35))),
        ("skirt_B", "hips", Vector((0, 0.115, 0.94)), Vector((0, 0.205, 0.35))),
    ]
    katana = hand_matrix(-1) @ in_grip()
    base, tip = BLADE_BASE + 0.025, BLADE_BASE + BLADE_LENGTH
    edge = Vector((0, blade_spine(base) - blade_width(0) / 2, base))
    point = Vector((0, blade_spine(tip) + blade_width(1) / 2, tip))
    ahead = (katana.to_3x3() @ (point - edge)).normalized() * 0.06
    sockets = [
        ("socket_hat", "head", Vector((0, 0.0, 1.700)), Vector((0, 0.0, 0.08))),
        ("socket_scarf_L", "chest", Vector((0.050, 0.112, 1.452)), Vector((0, 0.078, -0.018))),
        ("socket_scarf_R", "chest", Vector((-0.050, 0.112, 1.452)), Vector((0, 0.078, -0.018))),
        ("socket_hand_L", "hand_L", hand_matrix(1) @ Vector((0.004, -0.020, -0.150)), arm_frame(1)[1] * 0.06),
        ("socket_hand_R", "hand_R", katana.translation, katana.to_3x3() @ Vector((0, 0, 0.08))),
        ("socket_sheath", "hips", SHEATH_MOUTH, SHEATH_LINE * 0.08),
        ("socket_back", "chest", Vector((0, 0.290, 1.300)), Vector((0, 0, 0.08))),
        ("socket_chest", "chest", Vector((0, -0.020, 1.270)), Vector((0, 0, 0.08))),
        ("socket_blade_base", "socket_hand_R", katana @ edge, ahead),
        ("socket_blade_tip", "socket_hand_R", katana @ point, ahead),
    ]
    return out + [(name, parent, head, head + axis) for name, parent, head, axis in sockets]


# --- From a stance to bone rotations -----------------------------------------------------
# A stance says where things are, not how joints bend. All angles are in degrees.
# Directions are (heading, rise): heading 0 is straight ahead and grows to his left.

HEART = Vector((0, 0.0, 1.285))  # hands and sword are placed around this point of the chest
PALM = 0.094  # from the wrist to the middle of the palm
ARM = (ELBOW - SHOULDER).length + (WRIST - ELBOW).length + PALM
TOES, HEEL = Vector((0, -0.186, -ANKLE.z)), Vector((0, 0.060, -ANKLE.z))  # where a foot pivots, from the ankle
FOREARM_TWIST = 0.62  # share of a turned wrist that the forearm takes
WRIST_LIMIT = 58.0
FALLEN_HAT = Vector((0.005, 0.030, 0.256)), (35, 0, 13)  # how far its point is from his crown when he lies on the ground, and its turn


def turn(x, y, z):
    return Euler((math.radians(x), math.radians(y), math.radians(z)), "XYZ").to_matrix()


def heading(azimuth, rise):
    a, r = math.radians(azimuth), math.radians(rise)
    return Vector((math.cos(r) * math.sin(a), -math.cos(r) * math.cos(a), math.sin(r)))


def axes(a, b):
    """Rotation whose first two axes are the unit vectors a and b."""
    return Matrix((a, b, a.cross(b))).transposed()


def across(v, axis):
    """The part of v at right angles to a unit axis, made unit length."""
    return (v - axis * v.dot(axis)).normalized()


def pointing(azimuth, rise, roll):
    """The left hand aimed along a direction. Roll 0 has the thumb up, 90 the palm down, -90 the palm up."""
    ahead = heading(azimuth, rise)
    down = across(Vector((0, 0, -1)), ahead)
    r = math.radians(roll)
    return axes(ahead, down * math.cos(r) + ahead.cross(down) * math.sin(r))


def beyond(value, low, high):
    return max(0.0, low - value, value - high)


class Limb:
    """Two bones that reach for a point, bending towards a pole."""

    def __init__(self, start, middle, end):
        self.lengths = (middle - start).length, (end - middle).length
        _, first, second, hinge = self._bend(start, end, middle - start)
        self.rest = axes(first, hinge).transposed(), axes(second, hinge).transposed()
        self.axis = second

    def _bend(self, start, end, pole):
        a, b = self.lengths
        along = (end - start).normalized()
        d = min((end - start).length, (a + b) * 0.9995)
        side = across(pole, along)
        x = (a * a - b * b + d * d) / (2 * d)
        middle = start + along * x + side * math.sqrt(max(0.0, a * a - x * x))
        return middle, (middle - start) / a, (start + along * d - middle) / b, side.cross(along)

    def solve(self, start, end, pole):
        """Position of the middle joint, and both rotations away from the rest pose."""
        middle, first, second, hinge = self._bend(start, end, pole)
        return middle, axes(first, hinge) @ self.rest[0], axes(second, hinge) @ self.rest[1]


class Figure:
    """The skeleton as plain maths. `ease` holds what no stance spells out: how the fist and the elbows sit."""

    def __init__(self):
        self.joints = {name: head for name, _, head, _ in bones()}
        self.parents = {name: parent for name, parent, _, _ in bones()}
        self.arms = {side: Limb(*(on(side, j) for j in (SHOULDER, ELBOW, WRIST))) for side in (1, -1)}
        self.legs = {side: Limb(*(on(side, j) for j in (HIP, KNEE, ANKLE))) for side in (1, -1)}
        self.hands = {side: hand_matrix(side) for side in (1, -1)}
        self.twist = {1: 0.0, -1: 0.0}
        self.at, self.spin = {}, {}

    def child(self, name, spin=None, shift=(0, 0, 0)):
        """Places a joint by its parent; `spin` is its own rotation in the character's axes."""
        parent = self.parents[name]
        self.at[name] = self.at[parent] + self.spin[parent] @ (self.joints[name] - self.joints[parent] + Vector(shift))
        if spin is not None:
            self.spin[name] = spin

    # Trunk

    def stand(self, s):
        """Everything from the hips to the head, and where the shoulders end up."""
        at, spin = self.at, self.spin
        at["root"], spin["root"] = Vector(), Matrix.Identity(3)
        self.child("hips", turn(*s["hips_turn"]), s["hips"])
        self.child("spine", spin["hips"] @ turn(*s["spine"]))
        self.child("chest", spin["spine"] @ turn(*s["chest"]))
        look = turn(*s["look"])
        self.child("neck", spin["chest"].to_quaternion().slerp(look.to_quaternion(), 0.45).to_matrix())
        self.child("head", look)
        for side in (1, -1):
            self.child(bone_on("upper_arm", side), shift=s[bone_on("shoulder", side)])

    def reach(self, side, azimuth, rise, stretch):
        """The point in a direction from the heart where the arm is this straight; 1 is locked."""
        heart = self.at["chest"] + self.spin["chest"] @ (HEART - self.joints["chest"])
        ray, gap = heading(azimuth, rise), self.at[bone_on("upper_arm", side)] - heart
        along = gap.dot(ray)
        return heart + ray * (along + math.sqrt(max(0.0, (stretch * ARM) ** 2 - gap.length_squared + along * along)))

    # Arms

    def fist(self, side, blade, loose=0.0):
        """Hand rotation around a hilt. A loose fist lets the blade fall in line with the forearm."""
        a = GRIP_TILT + math.radians(loose)
        c, s = math.cos(a), math.sin(a)
        return blade @ (self.hands[side].to_3x3() @ axes(Vector((0, -c, -s)), Vector((0, s, -c)))).transposed()

    def wrist_behind(self, side, palm, hand, center=GRIP_CENTER):
        rest = self.hands[side]
        return palm - hand @ (rest @ on(-side, center) - rest.translation)

    def bend(self, side, wrist, hand, swing, s):
        """Bends one arm; `swing` turns the elbow around the line from shoulder to wrist."""
        shoulder = self.at[bone_on("upper_arm", side)]
        pole = self.spin["chest"] @ on(side, s[bone_on("elbow", side)])
        pole = Matrix.Rotation(math.radians(swing * side), 3, (wrist - shoulder).normalized()) @ pole
        limb = self.arms[side]
        elbow, first, second = limb.solve(shoulder, wrist, pole)
        q = (second.transposed() @ hand).to_quaternion()
        twist = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(limb.axis), q.w)
        return elbow, first, second, (twist + math.pi) % TAU - math.pi

    def strain(self, side, wrist, hand, swing, s):
        """How much an arm would rather be elsewhere: bent wrist, wrung forearm, elbow in the ribs or the ground."""
        elbow, _, second, twist = self.bend(side, wrist, hand, swing, s)
        fore = second @ self.arms[side].axis
        v = (hand @ self.hands[side].to_3x3()).transposed() @ fore
        palmwards, outwards = math.degrees(math.atan2(v.x * side, -v.z)), math.degrees(math.atan2(-v.y, -v.z))
        twist = math.degrees(twist)
        cost = beyond(palmwards, -38, 38) ** 2 + 0.06 * palmwards ** 2 + 1.5 * beyond(outwards, -10, 26) ** 2 + 0.06 * outwards ** 2
        cost += beyond(twist, -72, 72) ** 2 + 0.012 * twist ** 2 + 0.03 * swing ** 2
        for p in (elbow, elbow.lerp(wrist, 0.5), wrist):
            p = self.spin["chest"].transposed() @ (p - self.at["chest"])
            if -0.34 < p.z < 0.18:
                cost += (100 * max(0.0, 1 - math.hypot(p.x / 0.235, p.y / 0.185))) ** 2
        return cost + (400 * max(0.0, 0.075 - elbow.z)) ** 2

    def settle(self, s, ease):
        """Lets both arms find the easiest way to do what the stance asks, starting from how they were."""
        self.stand(s)
        palm, ahead = self.reach(-1, *s["sword"]), s["blade"]
        edge = across(palm - self.at["upper_arm_R"], ahead) if ease is None else across(Vector(ease[:3]), ahead)

        def sword_arm(roll, swing, loose):
            hand = self.fist(-1, axes(ahead, Matrix.Rotation(math.radians(roll), 3, ahead) @ edge), loose)
            slack = beyond(loose, -10, 32) ** 2 * 4 + 0.16 * loose ** 2 + 0.02 * roll ** 2
            return self.strain(-1, self.wrist_behind(-1, palm, hand), hand, swing, s) + slack

        def free_arm(swing):
            wrist, hand = self.free_hand(s, palm, axes(ahead, edge))
            return self.strain(1, wrist, hand, swing, s)

        roll, swing, loose = descend(sword_arm, [0.0, *(ease[3:5] if ease else (0.0, 0.0))])
        edge = Matrix.Rotation(math.radians(roll), 3, ahead) @ edge
        return *edge, swing, loose, *descend(free_arm, [ease[5] if ease else 0.0])

    def free_hand(self, s, palm, blade):
        """The left hand: held free, resting on the sheath, or behind the right one on the hilt."""
        rest, side = self.hands[1], 1
        aim = (rest.to_3x3() @ axes(Vector((0, 0, -1)), Vector((0, 1, 0)))).transposed()
        flat = Vector((0, 0, -PALM))
        hand = s["fingers"] @ aim
        wrist = self.wrist_behind(side, self.reach(side, *s["hand"]), hand, flat)
        if s["on_sheath"] > 0:
            hips = self.spin["hips"]
            line = hips @ SHEATH_LINE
            held = axes(across(hips @ Vector((0.0, -0.35, -1.0)), line), line) @ aim
            grip = self.at["hips"] + hips @ (SHEATH_MOUTH + SHEATH_LINE * 0.070 - self.joints["hips"])
            wrist, hand = blend(wrist, hand, self.wrist_behind(side, grip, held), held, s["on_sheath"])
        if s["on_hilt"] > 0:
            held = self.fist(side, blade, 24.0)
            wrist, hand = blend(wrist, hand, self.wrist_behind(side, palm - blade.col[0] * 0.105, held), held, s["on_hilt"])
        return wrist, hand

    def arm(self, side, wrist, hand, swing, s):
        upper, lower, end = (bone_on(b, side) for b in ("upper_arm", "lower_arm", "hand"))
        _, _, second, _ = self.bend(side, wrist, hand, swing, s)
        # What is left of an impossible wrist goes into the hand, around the middle of the palm.
        fore, along = second @ self.arms[side].axis, hand @ self.arms[side].axis
        excess = math.degrees(along.angle(fore)) - WRIST_LIMIT
        if excess > 0:
            palm = wrist + along * PALM
            hand = Matrix.Rotation(math.radians(excess), 3, along.cross(fore).normalized()) @ hand
            wrist = palm - hand @ self.arms[side].axis * PALM
        elbow, first, second, twist = self.bend(side, wrist, hand, swing, s)
        # The forearm turns with the wrist, or the skin between them would wring like a towel.
        twist += TAU * round((self.twist[side] - twist) / TAU)
        self.twist[side] = twist
        self.spin[upper] = first
        self.child(lower, second @ Matrix.Rotation(twist * FOREARM_TWIST, 3, self.arms[side].axis))
        self.at[lower] = elbow
        self.child(end, hand)

    # Legs

    def leg(self, side, s):
        x, y, lift, yaw, pitch = s[bone_on("foot", side)]
        spin = turn(pitch, 0, yaw)
        pivot = TOES if pitch > 0 else HEEL
        ankle = Vector((x, y, ANKLE.z + lift)) + turn(0, 0, yaw) @ pivot - spin @ pivot
        thigh, shin, foot = (bone_on(b, side) for b in ("thigh", "shin", "foot"))
        self.child(thigh)
        _, first, second = self.legs[side].solve(self.at[thigh], ankle, heading(s[bone_on("knee", side)], s["knee_rise"]))
        self.spin[thigh] = first
        self.child(shin, second)
        self.child(foot, spin)

    def hat(self, s):
        """On his head, or on its way to lying over it with the brim on the ground."""
        self.child("socket_hat")
        head, crown = self.spin["head"], self.at["socket_hat"]
        point, lying = FALLEN_HAT[0], turn(*FALLEN_HAT[1]) @ turn(*s["hat_rock"])
        place, spin = blend(crown, head, crown + point - lying @ (hat_matrix().translation - self.joints["socket_hat"]), lying, s["down"])
        rot = (head.transposed() @ spin).to_euler("XYZ")
        return {"rot": tuple(math.degrees(a) for a in rot), "loc": tuple(head.transposed() @ (place - crown))}

    def solve(self, s, ease):
        """Bone rotations and offsets, as Clip wants them, for one stance."""
        self.stand(s)
        palm = self.reach(-1, *s["sword"])
        blade = axes(s["blade"], across(Vector(ease[:3]), s["blade"]))
        hand = self.fist(-1, blade, ease[4])
        self.arm(-1, self.wrist_behind(-1, palm, hand), hand, ease[3], s)
        self.child("socket_hand_R", self.fist(-1, blade))
        self.arm(1, *self.free_hand(s, palm, blade), ease[5], s)
        for side in (1, -1):
            self.leg(side, s)

        pose = {}
        for name, spin in self.spin.items():
            if name != "root":
                local = (self.spin[self.parents[name]].transposed() @ spin).to_euler("XYZ")
                pose[name] = {"rot": tuple(math.degrees(a) for a in local)}
        pose["hips"]["loc"] = s["hips"]
        for side in (1, -1):
            pose[bone_on("upper_arm", side)]["loc"] = s[bone_on("shoulder", side)]
        pose["socket_hat"] = self.hat(s)
        # On the ground the cloth of the hakama settles onto his legs, and the floor pushes the sheath up.
        pose["skirt_F"] = {"loc": (0, 0.40 * s["down"], 0)}
        pose["skirt_B"] = {"loc": (0, -0.14 * s["down"], 0)}
        pose["socket_sheath"] = {"rot": s["sheath"], "loc": (0, 0.022 * s["down"], 0)}
        return pose


def blend(place, spin, to_place, to_spin, share):
    return place.lerp(to_place, share), spin.to_quaternion().slerp(to_spin.to_quaternion(), share).to_matrix()


def descend(cost, start):
    """Walks downhill from a start until no smaller step helps."""
    best, low = list(start), cost(*start)
    for step in (24, 12, 6, 3, 1.5, 0.75, 0.3):
        moving = True
        while moving:
            moving = False
            for axis in range(len(best)):
                for way in (step, -step):
                    trial = list(best)
                    trial[axis] += way
                    c = cost(*trial)
                    if c < low - 1e-6:
                        best, low, moving = trial, c, True
    return best


# --- Follow-through ----------------------------------------------------------------------

def lag(targets, loop, stiffness, damping):
    """A sprung weight chasing one target per frame. Loops run until they repeat; other clips let it come to rest."""
    value, speed, out = targets[0], 0.0, []
    for _ in range(4 if loop else 1):
        out = []
        for target in targets:
            for _ in range(4):
                speed += ((target - value) * stiffness - speed * damping) / (FPS * 4)
                value += speed / (FPS * 4)
            out.append(value)
    if not loop:
        out = [v + (target - v) * smooth(i / (len(out) - 1), 0.7, 1.0) for i, (v, target) in enumerate(zip(out, targets))]
    return out


def rates(values, loop):
    """Change per second of a value sampled once per frame. Clips that do not loop start and end at rest."""
    n = len(values)
    out = [(values[(i + 1) % n] - values[i - 1]) * FPS / 2 for i in range(n)]
    return out if loop else [0.0, *out[1:-1], 0.0]


def limit(value, most):
    return most * math.tanh(value / most)


def drape(poses, loop):
    """Adds what follows the body: the hakama, the sheath in the sash and the hat on its ribbon."""
    def rot(bone, axis):
        return [pose[bone]["rot"][axis] for pose in poses]

    left, right = rot("thigh_L", 0), rot("thigh_R", 0)
    out_left, out_right = rot("thigh_L", 1), rot("thigh_R", 1)
    ahead, up = ([pose["hips"]["loc"][axis] for pose in poses] for axis in (1, 2))
    yaw = rates(rot("hips", 2), loop)
    pitch = rot("hips", 0)
    push, bounce = rates(ahead, loop), rates(up, loop)
    front = lag([min(0.0, 0.62 * min(a, b) - 0.35 * p) - 9 * v for a, b, p, v in zip(left, right, pitch, push)], loop, 520, 26)
    back = lag([max(0.0, 0.62 * max(a, b) - 0.35 * p) - 9 * v for a, b, p, v in zip(left, right, pitch, push)], loop, 430, 22)
    out_l = lag([0.5 * a - 0.022 * w - 5 * v for a, w, v in zip(out_left, yaw, bounce)], loop, 460, 22)
    out_r = lag([0.5 * a - 0.022 * w + 5 * v for a, w, v in zip(out_right, yaw, bounce)], loop, 460, 22)
    tail = lag([-0.028 * w for w in yaw], loop, 380, 16)
    dip = lag([14 * v for v in bounce], loop, 420, 17)
    nod = lag([-0.012 * w for w in rates(rot("head", 0), loop)], loop, 700, 26)
    tilt = lag([0.010 * w for w in yaw], loop, 600, 24)
    for i, pose in enumerate(poses):
        pose["skirt_F"]["rot"] = (limit(front[i], 62), 0, 0)
        pose["skirt_B"]["rot"] = (limit(back[i], 62), 0, 0)
        pose["skirt_L"] = {"rot": (0, limit(out_l[i], 40), 0)}
        pose["skirt_R"] = {"rot": (0, limit(out_r[i], 40), 0)}
        for socket, sway in (("socket_sheath", (limit(dip[i], 9), 0, limit(tail[i], 13))), ("socket_hat", (limit(nod[i], 4), limit(tilt[i], 4), 0))):
            pose[socket]["rot"] = tuple(a + b for a, b in zip(pose[socket]["rot"], sway))


# --- Clips ---------------------------------------------------------------------------------
# Key times are shares of the clip. Channels a clip leaves out stay as they are in GUARD.

GUARD = {
    "hips": (0.0, 0.015, -0.085),
    "hips_turn": (4, 0, -16),
    "spine": (3, 0, -4),
    "chest": (4, 0, -8),
    "look": (4, 0, -2),
    "shoulder_L": (0, 0, 0),
    "shoulder_R": (0, 0, 0),
    "sword": (-70, -52, 0.87),  # heading and rise from the heart, and how straight the arm is
    "blade": (-18, -12),
    "hand": (46, -36, 0.76),
    "fingers": (8, -10, 10),
    "elbow_L": (0.55, 0.45, -0.70),  # as seen by the chest, and mirrored for the right
    "elbow_R": (0.55, 0.45, -0.70),
    "on_sheath": 0.0,
    "on_hilt": 0.0,
    "foot_L": (0.135, -0.165, 0.0, -2, 0),  # place of the ankle, lift, yaw, and pitch (heel up is positive)
    "foot_R": (-0.170, 0.205, 0.0, -38, 0),
    "knee_L": 6,
    "knee_R": -30,
    "knee_rise": 0,
    "down": 0.0,  # 1 when he lies on the ground
    "hat_rock": (0, 0, 0),
    "sheath": (0, 0, 0),
}


def blade_track(keys, period):
    curve = Curve([(t, tuple(heading(*aim))) for t, aim in keys], period, rest=True)
    return lambda t: Vector(curve(t)).normalized()


def fingers_track(keys, period):
    previous, out = None, []
    for t, aim in keys:
        q = pointing(*aim).to_quaternion()
        if previous is not None and previous.dot(q) < 0:
            q.negate()
        previous = q
        out.append((t, tuple(q)))
    curve = Curve(out, period, rest=True)
    return lambda t: Quaternion(curve(t)).normalized().to_matrix()


TRACKS = {"blade": blade_track, "fingers": fingers_track}


def perform(arm, name, seconds, loop=False, ease=None, **channels):
    """Samples a clip once per frame and keys the result.

    Returns how the arms sat at the end: a clip that follows on begins with that ease.
    """
    unknown = set(channels) - set(GUARD)
    if unknown:
        raise ValueError(f"clip {name}: unknown channels {sorted(unknown)}")
    period = 1.0 if loop else None
    tracks = {}
    for channel, value in GUARD.items():
        track = TRACKS.get(channel, lambda keys, period: Curve(keys, period, rest=True))
        tracks[channel] = track(channels.get(channel, [(0.0, value)]), period)

    def stance(t):
        return {channel: track(t) for channel, track in tracks.items()}

    figure = Figure()
    beats = min(24, max(8, round(seconds * 28)))  # the arms settle this often and glide in between
    for _ in range(2 if loop else 1):
        eases = []
        for k in range(beats if loop else beats + 1):
            ease = figure.settle(stance(k / beats), ease)
            eases.append((k / beats, ease))
    sit = Curve(eases, period)

    frames = round(seconds * FPS)
    poses = [figure.solve(stance(i / frames), sit(i / frames)) for i in range(frames if loop else frames + 1)]
    drape(poses, loop)
    clip = Clip(arm, name, frames / FPS, loop=loop)
    for i, pose in enumerate(poses):
        clip.key(i / FPS, **pose)
    clip.done()
    return ease


def wave(center, swell, phase=0.0, beats=1, steps=8):
    """Loop keys that breathe around a value: `swell` is the way and distance it moves, `phase` delays it."""
    return [(k / (steps * beats), tuple(c + d * math.sin(TAU * (k / steps - phase)) for c, d in zip(center, swell)))
            for k in range(steps * beats)]


def title():
    """Standing at rest. Breath starts in the belly, lifts the chest, then the shoulders and the hat."""
    return dict(
        hips=wave((0.012, 0.010, -0.018), (0.004, 0.0, 0.0035), 0.02),
        hips_turn=wave((0, 1.0, -9), (0.3, 0.3, 0.5), 0.0),
        spine=wave((1.5, 0, 2), (-0.7, 0, 0.3), 0.05),
        chest=wave((2.5, 0, 3), (-1.5, 0, 0.4), 0.10),
        look=wave((4.5, 1.0, 6), (-1.2, 0.3, 0.8), 0.20),
        shoulder_L=wave((0, 0, 0), (0.001, 0, 0.006), 0.14),
        shoulder_R=wave((0, 0, 0), (-0.001, 0, 0.006), 0.14),
        sword=wave((-80, -60, 0.925), (0.5, 0.6, 0.0), 0.18),
        blade=wave((-27, -36), (0.8, 1.2), 0.26),
        on_sheath=[(0, 1.0)],
        elbow_L=[(0, (0.75, 0.60, -0.15))],
        foot_L=[(0, (0.128, -0.070, 0, 8, 0))],
        foot_R=[(0, (-0.132, 0.055, 0, -20, 0))],
        knee_L=[(0, 14)],
        knee_R=[(0, -22)],
    )


def idle():
    """A low guard on springy knees: two shallow bounces to a breath."""
    return dict(
        hips=wave((0.004, 0.012, -0.090), (0.004, 0.004, 0.010), 0.0, beats=2),
        hips_turn=wave((4, 0, -16), (0.6, 0.4, 0.8), 0.06),
        spine=wave((3, 0, -4), (-0.8, 0, 0.4), 0.10),
        chest=wave((5, 0, -8), (-1.6, 0, 0.9), 0.16),
        look=wave((5, 0, -2), (0.8, 0.4, -0.7), 0.22),
        shoulder_L=wave((0, 0, 0.002), (0.001, 0, 0.005), 0.20),
        shoulder_R=wave((0, 0, 0.002), (-0.001, 0, 0.005), 0.20),
        sword=wave((-70, -52, 0.87), (1.0, 1.2, 0.008), 0.24),
        blade=wave((-18, -12), (1.8, 2.8), 0.33),
        hand=wave((46, -36, 0.76), (1.2, 1.6, 0.012), 0.28),
        fingers=wave((8, -10, 10), (1.0, 4.0, 2.0), 0.36),
    )


def run():
    """A sprint: long flat strides under a steady upper body, the sword dragged behind on the right."""
    def stride(side, offset):
        x, yaw = 0.075 * side, 5 * side
        path = (  # share of the cycle after contact, ankle y, lift, pitch
            # On the ground it moves back evenly, as fast as he runs. It lands and leaves at that speed too, or it would slide.
            (0.000, -0.350, 0.0, 2), (0.045, -0.170, 0.0, 3), (0.105, 0.070, 0.0, 9), (0.160, 0.290, 0.0, 34), (0.200, 0.440, 0.030, 58),
            (0.290, 0.500, 0.200, 84), (0.400, 0.340, 0.330, 88), (0.520, 0.030, 0.330, 58), (0.640, -0.300, 0.330, 22),
            (0.760, -0.520, 0.290, 0), (0.870, -0.580, 0.170, -8), (0.950, -0.505, 0.055, -2),
        )
        return [((t + offset) % 1, (x * (1.15 if lift > 0.1 else 1), y, lift, yaw, pitch)) for t, y, lift, pitch in path]

    def twice(low, high, lag):
        """Once per step: lowest just after each foot lands."""
        return [((t + lag) % 1, v) for t, v in ((0.08, low), (0.33, high), (0.58, low), (0.83, high))]

    def swap(center, reach, lag=0.0):
        """Left and right strides pull opposite ways; the peak is when the left knee drives forward."""
        return [((k / 8 + lag) % 1, tuple(c + r * math.cos(TAU * (k / 8 - 0.22)) for c, r in zip(center, reach))) for k in range(8)]

    return dict(
        hips=[(t, (0.0, -0.030, z)) for t, z in twice(-0.110, -0.040, 0.0)],
        hips_turn=swap((17, 0, 0), (0, -4, -11)),
        spine=swap((13, 0, -4), (0, 1, 7), 0.02),
        chest=swap((10, 0, -8), (0, 2, 10), 0.05),
        look=swap((8, 0, 0), (0, 0, -1.5), 0.06),
        shoulder_R=[(0, (-0.004, 0.030, 0.006))],
        shoulder_L=swap((0, 0, 0.004), (0, 0.022, 0)),
        sword=swap((-146, -30, 0.92), (3, 2, 0.01), 0.08),
        blade=swap((-166, -32), (4, 4), 0.16),
        hand=[((t + 0.05) % 1, v) for t, v in ((0.22, (122, -33, 0.80)), (0.47, (76, -42, 0.70)), (0.72, (16, -16, 0.74)), (0.97, (66, -42, 0.70)))],
        fingers=[((t + 0.08) % 1, v) for t, v in ((0.22, (60, -48, 10)), (0.47, (24, -22, 8)), (0.72, (-6, 34, 6)), (0.97, (22, -16, 8)))],
        foot_R=stride(-1, 0.0),
        foot_L=stride(1, 0.5),
        knee_R=[(0, -4)],
        knee_L=[(0, 4)],
    )


def prowl():
    """Circling in a low guard: short flat steps, the soles close to the ground. Only the legs of it are ever seen."""
    def step(side, offset):
        x, yaw = 0.125 * side, 6 * side
        path = (  # share of the cycle after contact, ankle y, lift, pitch
            (0.00, -0.400, 0.0, -4), (0.12, -0.173, 0.0, 0), (0.24, 0.054, 0.0, 4), (0.36, 0.281, 0.0, 24), (0.46, 0.470, 0.020, 50),
            (0.60, 0.370, 0.105, 56), (0.74, 0.030, 0.120, 24), (0.88, -0.330, 0.075, 0),
        )
        return [((t + offset) % 1, (x, y, lift, yaw, pitch)) for t, y, lift, pitch in path]

    return dict(
        hips=[(0.08, (0, -0.010, -0.165)), (0.33, (0, -0.010, -0.120)), (0.58, (0, -0.010, -0.165)), (0.83, (0, -0.010, -0.120))],
        hips_turn=[(k / 8, (6, -3 * math.cos(TAU * (k / 8 - 0.22)), -7 * math.cos(TAU * (k / 8 - 0.22)))) for k in range(8)],
        foot_R=step(-1, 0.0),
        foot_L=step(1, 0.5),
        knee_R=[(0, -12)],
        knee_L=[(0, 12)],
    )


SLASH_1 = dict(  # right to left, level
    hips=[(0, (0.0, 0.015, -0.085)), (0.10, (-0.045, 0.065, -0.120)), (0.34, (0.026, -0.070, -0.165)), (0.58, (0.046, -0.100, -0.165)), (1, (0.022, -0.045, -0.105))],
    hips_turn=[(0, (4, 0, -16)), (0.09, (2, -2, -33)), (0.29, (9, 0, 10)), (0.48, (12, 0, 32)), (1, (6, 0, 22))],
    spine=[(0, (3, 0, -4)), (0.12, (-1, -2, -14)), (0.33, (7, 0, 4)), (0.54, (11, 0, 15)), (1, (5, 0, 12))],
    chest=[(0, (4, 0, -8)), (0.14, (-3, 3, -26)), (0.35, (9, -2, 8)), (0.58, (15, -5, 29)), (1, (7, -2, 20))],
    look=[(0, (4, 0, -2)), (0.14, (1, 2, -7)), (0.36, (8, -2, 4)), (0.62, (11, -3, 14)), (1, (5, 0, 8))],
    shoulder_R=[(0, (0, 0, 0)), (0.13, (0.010, 0.025, 0.012)), (0.36, (0.015, -0.035, 0.006)), (0.6, (0.030, -0.030, 0.0)), (1, (0.022, -0.022, 0))],
    sword=[(0, (-70, -52, 0.87)), (0.14, (-122, -4, 0.80)), (0.25, (-64, -8, 0.88)), (0.34, (10, -12, 0.91)), (0.45, (60, -14, 0.91)),
           (0.64, (86, -18, 0.88)), (1, (92, -32, 0.82))],
    blade=[(0, (-18, -12)), (0.08, (-100, 10)), (0.155, (-168, 22)), (0.25, (-104, 5)), (0.34, (-8, -4)), (0.44, (58, -5)), (0.60, (100, -2)),
           (0.78, (122, 2)), (1, (136, -8))],
    hand=[(0, (46, -36, 0.76)), (0.13, (26, -20, 0.80)), (0.36, (96, -44, 0.76)), (0.62, (148, -46, 0.80)), (1, (140, -50, 0.76))],
    fingers=[(0, (8, -10, 10)), (0.15, (-6, 2, 20)), (0.38, (60, -40, 10)), (0.64, (110, -50, 10)), (1, (98, -52, 10))],
    foot_R=[(0, (-0.170, 0.205, 0, -38, 0)), (0.12, (-0.170, 0.205, 0, -38, 0)), (0.36, (-0.165, 0.200, 0, -12, 24)),
            (0.58, (-0.160, 0.195, 0, 0, 36)), (1, (-0.160, 0.195, 0, -4, 28))],
    foot_L=[(0, (0.135, -0.165, 0, -2, 0)), (1, (0.135, -0.165, 0, 6, 0))],
    knee_R=[(0, -30), (0.4, -8), (1, -6)],
    knee_L=[(0, 6), (0.4, 12), (1, 12)],
)

SLASH_2 = dict(  # left to right, rising
    hips=[(0, (0.022, -0.045, -0.105)), (0.12, (0.046, -0.045, -0.195)), (0.34, (-0.005, -0.030, -0.105)), (0.60, (-0.052, 0.035, -0.035)), (1, (-0.032, 0.020, -0.055))],
    hips_turn=[(0, (6, 0, 22)), (0.09, (9, 0, 31)), (0.28, (6, 0, 4)), (0.48, (0, 0, -22)), (1, (2, 0, -15))],
    spine=[(0, (5, 0, 12)), (0.11, (9, 0, 17)), (0.32, (3, 0, 0)), (0.54, (-4, 0, -12)), (1, (-1, 0, -8))],
    chest=[(0, (7, -2, 20)), (0.13, (15, -4, 28)), (0.35, (3, 2, -2)), (0.58, (-9, 9, -29)), (1, (-4, 3, -20))],
    look=[(0, (5, 0, 8)), (0.13, (8, 0, 12)), (0.36, (3, 0, -2)), (0.62, (-2, 3, -9)), (1, (1, 0, -6))],
    shoulder_R=[(0, (0.022, -0.022, 0)), (0.13, (0.032, -0.030, -0.010)), (0.36, (0.0, -0.025, 0.010)), (0.60, (-0.012, 0.020, 0.030)), (1, (-0.008, 0.015, 0.024))],
    sword=[(0, (92, -32, 0.82)), (0.13, (96, -50, 0.84)), (0.24, (52, -34, 0.88)), (0.34, (-14, -5, 0.91)), (0.45, (-58, 20, 0.92)),
           (0.64, (-86, 32, 0.90)), (1, (-90, 26, 0.84))],
    blade=[(0, (136, -8)), (0.14, (156, -36)), (0.24, (96, -40)), (0.34, (10, -20)), (0.44, (-44, 12)), (0.62, (-104, 40)), (0.80, (-126, 48)), (1, (-134, 46))],
    hand=[(0, (140, -50, 0.76)), (0.14, (130, -44, 0.74)), (0.36, (70, -34, 0.78)), (0.60, (40, -22, 0.84)), (1, (42, -28, 0.80))],
    fingers=[(0, (98, -52, 10)), (0.15, (90, -50, 10)), (0.38, (40, -26, 12)), (0.62, (16, -4, 14)), (1, (14, -8, 12))],
    foot_R=[(0, (-0.160, 0.195, 0, -4, 28)), (0.10, (-0.160, 0.195, 0, -6, 32)), (0.38, (-0.166, 0.200, 0, -34, 4)),
            (0.55, (-0.170, 0.205, 0, -46, 0)), (1, (-0.170, 0.205, 0, -44, 0))],
    foot_L=[(0, (0.135, -0.165, 0, 6, 0)), (0.2, (0.135, -0.165, 0, 6, 0)), (0.56, (0.135, -0.165, 0, -6, 16)), (1, (0.135, -0.165, 0, -5, 10))],
    knee_R=[(0, -6), (0.4, -26), (1, -34)],
    knee_L=[(0, 12), (0.5, 2), (1, 2)],
)

SLASH_3 = dict(  # both hands, from above, landing in a deep lunge
    hips=[(0, (-0.032, 0.020, -0.055)), (0.07, (-0.015, 0.030, -0.095)), (0.19, (0.0, -0.010, 0.035)), (0.27, (0.0, -0.045, -0.030)),
          (0.36, (0.0, -0.095, -0.235)), (0.46, (0.0, -0.100, -0.290)), (0.62, (0.0, -0.075, -0.235)), (0.82, (0.0, -0.010, -0.115)),
          (1, (0.0, 0.015, -0.085))],
    hips_turn=[(0, (2, 0, -15)), (0.17, (-6, 0, -6)), (0.34, (14, 0, 2)), (0.46, (18, 0, 2)), (0.64, (14, 0, -2)), (1, (4, 0, -16))],
    spine=[(0, (-1, 0, -8)), (0.19, (-8, 0, -3)), (0.36, (13, 0, 2)), (0.48, (17, 0, 2)), (0.66, (12, 0, 0)), (1, (3, 0, -4))],
    chest=[(0, (-4, 3, -20)), (0.20, (-12, 0, -5)), (0.37, (13, 0, 2)), (0.50, (20, 0, 2)), (0.68, (13, 0, -2)), (1, (4, 0, -8))],
    look=[(0, (1, 0, -6)), (0.18, (-13, 0, -2)), (0.25, (-10, 0, -1)), (0.36, (8, 0, 0)), (0.52, (15, 0, 0)), (0.7, (10, 0, 0)), (1, (4, 0, -2))],
    shoulder_R=[(0, (-0.008, 0.015, 0.024)), (0.19, (0.010, -0.050, 0.040)), (0.37, (0.016, -0.045, -0.010)), (0.6, (0.012, -0.035, -0.010)), (1, (0, 0, 0))],
    shoulder_L=[(0, (0, 0, 0)), (0.19, (-0.014, -0.064, 0.042)), (0.37, (-0.016, -0.045, -0.010)), (0.6, (-0.010, -0.030, -0.010)), (0.85, (0, 0, 0))],
    sword=[(0, (-90, 26, 0.84)), (0.10, (-46, 40, 0.94)), (0.20, (-6, 50, 0.95)), (0.27, (-3, 36, 0.94)), (0.34, (0, 0, 0.92)),
           (0.40, (0, -24, 0.90)), (0.48, (0, -36, 0.88)), (0.60, (-1, -36, 0.86)), (0.74, (-20, -42, 0.84)), (1, (-70, -52, 0.87))],
    blade=[(0, (-134, 46)), (0.10, (-150, 62)), (0.195, (180, 30)), (0.265, (180, 80)), (0.31, (0, 58)), (0.35, (0, 14)), (0.40, (0, -10)),
           (0.48, (0, -20)), (0.60, (0, -18)), (0.76, (-6, -10)), (1, (-18, -12))],
    elbow_R=[(0, (0.55, 0.45, -0.70)), (0.2, (0.90, -0.20, -0.30)), (0.40, (0.80, 0.20, -0.60)), (1, (0.55, 0.45, -0.70))],
    elbow_L=[(0, (0.55, 0.45, -0.70)), (0.2, (0.90, -0.20, -0.30)), (0.40, (0.80, 0.20, -0.60)), (1, (0.55, 0.45, -0.70))],
    hand=[(0, (42, -28, 0.80)), (0.18, (10, 30, 0.80)), (0.6, (14, -30, 0.84)), (0.85, (44, -36, 0.78)), (1, (46, -36, 0.76))],
    fingers=[(0, (14, -8, 12)), (0.18, (0, 50, 10)), (0.6, (4, -20, 10)), (1, (8, -10, 10))],
    on_hilt=[(0, 0.0), (0.16, 1.0), (0.60, 1.0), (0.80, 0.0)],
    foot_R=[(0, (-0.170, 0.205, 0, -44, 0)), (0.08, (-0.170, 0.205, 0, -40, 18)), (0.20, (-0.140, -0.090, 0.10, -14, 4)),
            (0.31, (-0.115, -0.375, 0.0, -6, -6)), (0.35, (-0.115, -0.375, 0, -6, 0)), (0.66, (-0.115, -0.375, 0, -6, 0)),
            (0.82, (-0.150, -0.060, 0.055, -22, 6)), (0.96, (-0.170, 0.205, 0, -38, 0)), (1, (-0.170, 0.205, 0, -38, 0))],
    foot_L=[(0, (0.135, -0.165, 0, -5, 10)), (0.07, (0.135, -0.165, 0, -5, 16)), (0.18, (0.140, 0.080, 0.055, 4, 22)),
            (0.28, (0.150, 0.290, 0, 14, 40)), (0.66, (0.150, 0.290, 0, 14, 44)), (0.80, (0.140, 0.040, 0.045, 4, 16)),
            (0.92, (0.135, -0.165, 0, -2, 0)), (1, (0.135, -0.165, 0, -2, 0))],
    knee_R=[(0, -34), (0.3, -8), (0.66, -8), (1, -30)],
    knee_L=[(0, 2), (0.3, 12), (0.66, 12), (1, 6)],
)

DASH = dict(  # one long line from the fingertips to the point of the sword
    hips=[(0, (0, -0.010, -0.110)), (0.16, (0, -0.030, -0.250)), (0.45, (0, -0.060, -0.300)), (0.78, (0, -0.050, -0.270)), (1, (0, -0.030, -0.170))],
    hips_turn=[(0, (12, 0, -10)), (0.18, (34, 0, -14)), (0.5, (42, 0, -14)), (0.8, (38, 0, -12)), (1, (20, 0, -8))],
    spine=[(0, (8, 0, -4)), (0.22, (14, 0, -8)), (0.8, (14, 0, -8)), (1, (9, 0, -4))],
    chest=[(0, (8, 0, -8)), (0.25, (12, 0, -16)), (0.8, (12, 0, -16)), (1, (9, 0, -8))],
    look=[(0, (8, 0, 0)), (0.3, (20, 0, 0)), (0.8, (18, 0, 0)), (1, (10, 0, 0))],
    shoulder_R=[(0, (0.0, 0.020, 0)), (0.25, (0.004, 0.030, 0.004)), (1, (0.0, 0.025, 0.004))],
    shoulder_L=[(0, (0, 0, 0)), (0.25, (-0.010, -0.040, 0)), (1, (0, -0.010, 0))],
    sword=[(0, (-124, -38, 0.90)), (0.25, (-152, -6, 0.94)), (0.8, (-153, -4, 0.94)), (1, (-146, -24, 0.92))],
    blade=[(0, (-150, -28)), (0.28, (-172, -22)), (0.8, (-172, -20)), (1, (-166, -30))],
    hand=[(0, (30, -24, 0.80)), (0.24, (8, -8, 0.95)), (0.8, (8, -10, 0.94)), (1, (32, -26, 0.78))],
    fingers=[(0, (0, 0, 20)), (0.26, (3, -4, 50)), (0.8, (3, -6, 50)), (1, (6, -8, 14))],
    foot_L=[(0, (0.090, -0.200, 0.02, 2, 0)), (0.2, (0.100, -0.440, 0.05, 2, -8)), (0.5, (0.100, -0.480, 0.03, 2, -4)),
            (0.8, (0.100, -0.400, 0.02, 2, 0)), (1, (0.085, -0.220, 0.02, 4, 0))],
    foot_R=[(0, (-0.090, 0.260, 0.0, -10, 40)), (0.2, (-0.095, 0.560, 0.03, -10, 62)), (0.5, (-0.095, 0.600, 0.06, -10, 70)),
            (0.8, (-0.095, 0.560, 0.08, -10, 68)), (1, (-0.085, 0.360, 0.06, -6, 50))],
    knee_L=[(0, 8)],
    knee_R=[(0, -10)],
)

CAST = dict(  # the left hand sends the blades
    hips=[(0, (0.0, 0.015, -0.085)), (0.16, (-0.012, 0.045, -0.090)), (0.38, (0.026, -0.060, -0.140)), (0.68, (0.026, -0.062, -0.138)), (1, (0.0, 0.015, -0.085))],
    hips_turn=[(0, (4, 0, -16)), (0.14, (1, 0, -4)), (0.36, (8, 0, -30)), (0.68, (8, 0, -30)), (1, (4, 0, -16))],
    spine=[(0, (3, 0, -4)), (0.17, (-2, 0, 5)), (0.38, (6, 0, -12)), (0.70, (6, 0, -12)), (1, (3, 0, -4))],
    chest=[(0, (4, 0, -8)), (0.19, (-3, 0, 12)), (0.40, (7, 0, -22)), (0.72, (7, 0, -21)), (1, (4, 0, -8))],
    look=[(0, (4, 0, -2)), (0.2, (0, 0, 2)), (0.42, (5, 0, 0)), (0.75, (5, 0, 0)), (1, (4, 0, -2))],
    shoulder_L=[(0, (0, 0, 0)), (0.18, (0.0, 0.020, 0.012)), (0.40, (-0.020, -0.050, 0.006)), (0.70, (-0.020, -0.048, 0.006)), (1, (0, 0, 0))],
    sword=[(0, (-70, -52, 0.87)), (0.20, (-60, -46, 0.84)), (0.44, (-118, -44, 0.90)), (0.72, (-118, -46, 0.90)), (1, (-70, -52, 0.87))],
    blade=[(0, (-18, -12)), (0.22, (-10, -2)), (0.48, (-78, -30)), (0.75, (-78, -32)), (1, (-18, -12))],
    hand=[(0, (46, -36, 0.76)), (0.17, (8, 6, 0.50)), (0.24, (6, 8, 0.52)), (0.37, (2, 3, 0.955)), (0.46, (2, 3, 0.935)), (0.72, (2, 2, 0.93)), (1, (46, -36, 0.76))],
    fingers=[(0, (8, -10, 10)), (0.17, (-30, 62, 20)), (0.26, (-16, 50, 24)), (0.38, (0, -3, 46)), (0.46, (0, 6, 46)), (0.72, (0, 4, 46)), (1, (8, -10, 10))],
    foot_R=[(0, (-0.170, 0.205, 0, -38, 0)), (0.2, (-0.170, 0.205, 0, -38, 0)), (0.42, (-0.170, 0.205, 0, -34, 12)),
            (0.7, (-0.170, 0.205, 0, -34, 12)), (1, (-0.170, 0.205, 0, -38, 0))],
)

RECALL = dict(  # and calls them home over his shoulder
    hips=[(0, (0.0, 0.015, -0.085)), (0.16, (0.012, -0.030, -0.125)), (0.46, (-0.020, 0.050, -0.050)), (0.70, (-0.018, 0.045, -0.060)), (1, (0.0, 0.015, -0.085))],
    hips_turn=[(0, (4, 0, -16)), (0.14, (8, 0, -28)), (0.42, (0, 0, 2)), (0.70, (1, 0, 0)), (1, (4, 0, -16))],
    spine=[(0, (3, 0, -4)), (0.16, (6, 0, -10)), (0.45, (-4, 0, 10)), (0.72, (-3, 0, 9)), (1, (3, 0, -4))],
    chest=[(0, (4, 0, -8)), (0.18, (8, 0, -18)), (0.48, (-7, -3, 22)), (0.74, (-5, -2, 19)), (1, (4, 0, -8))],
    look=[(0, (4, 0, -2)), (0.2, (6, 0, -2)), (0.5, (-3, -2, 8)), (0.76, (-1, -1, 6)), (1, (4, 0, -2))],
    shoulder_L=[(0, (0, 0, 0)), (0.18, (-0.012, -0.040, 0.0)), (0.46, (0.006, 0.020, 0.036)), (0.70, (0.008, 0.034, 0.022)), (1, (0, 0, 0))],
    sword=[(0, (-70, -52, 0.87)), (0.22, (-80, -50, 0.88)), (0.52, (-58, -52, 0.86)), (0.76, (-62, -52, 0.86)), (1, (-70, -52, 0.87))],
    blade=[(0, (-18, -12)), (0.25, (-30, -18)), (0.56, (-4, -14)), (0.8, (-10, -12)), (1, (-18, -12))],
    hand=[(0, (46, -36, 0.76)), (0.17, (18, -10, 0.93)), (0.33, (50, 28, 0.90)), (0.47, (92, 44, 0.84)), (0.61, (128, 30, 0.86)),
          (0.76, (124, 4, 0.84)), (1, (46, -36, 0.76))],
    elbow_L=[(0, (0.55, 0.45, -0.70)), (0.28, (0.92, 0.15, -0.35)), (0.60, (0.92, 0.15, -0.35)), (0.85, (0.55, 0.45, -0.70))],
    fingers=[(0, (8, -10, 10)), (0.18, (10, -14, 40)), (0.34, (46, 40, 20)), (0.48, (100, 64, 0)), (0.62, (150, 48, -10)), (0.78, (120, 0, 10)), (1, (8, -10, 10))],
)

HURT = dict(  # snapped back from the front; the head goes last and returns last
    hips=[(0, (0.0, 0.015, -0.085)), (0.22, (-0.010, 0.115, -0.125)), (0.45, (-0.008, 0.100, -0.140)), (1, (0.0, 0.015, -0.085))],
    hips_turn=[(0, (4, 0, -16)), (0.18, (-10, 2, -4)), (0.45, (-4, 1, -8)), (1, (4, 0, -16))],
    spine=[(0, (3, 0, -4)), (0.20, (-12, 0, 6)), (0.5, (2, 0, 0)), (1, (3, 0, -4))],
    chest=[(0, (4, 0, -8)), (0.23, (-16, 4, 14)), (0.55, (8, 0, 0)), (1, (4, 0, -8))],
    look=[(0, (4, 0, -2)), (0.16, (16, 0, -4)), (0.34, (-14, 6, 12)), (0.65, (10, 0, 2)), (1, (4, 0, -2))],
    shoulder_L=[(0, (0, 0, 0)), (0.24, (0.006, 0.0, 0.030)), (1, (0, 0, 0))],
    shoulder_R=[(0, (0, 0, 0)), (0.24, (-0.006, 0.0, 0.030)), (1, (0, 0, 0))],
    sword=[(0, (-70, -52, 0.87)), (0.26, (-92, -14, 0.82)), (0.55, (-82, -36, 0.84)), (1, (-70, -52, 0.87))],
    blade=[(0, (-18, -12)), (0.30, (-62, 34)), (0.6, (-40, 0)), (1, (-18, -12))],
    hand=[(0, (46, -36, 0.76)), (0.24, (48, 6, 0.80)), (0.5, (28, -12, 0.62)), (1, (46, -36, 0.76))],
    fingers=[(0, (8, -10, 10)), (0.26, (30, 44, 10)), (0.55, (-14, 30, 16)), (1, (8, -10, 10))],
    foot_L=[(0, (0.135, -0.165, 0, -2, 0)), (0.22, (0.135, -0.150, 0.012, -2, -16)), (0.5, (0.135, -0.160, 0, -2, 0)), (1, (0.135, -0.165, 0, -2, 0))],
)

DEATH = dict(  # two steps back, the knees go, a breath, then the rest of him
    hips=[(0, (0.0, 0.015, -0.085)), (0.07, (-0.012, 0.110, -0.110)), (0.16, (0.020, 0.150, -0.130)), (0.27, (0.014, 0.120, -0.270)),
          (0.375, (0.0, 0.045, -0.475)), (0.42, (0.0, 0.040, -0.462)), (0.50, (0.010, 0.040, -0.478)), (0.60, (0.016, 0.000, -0.490)),
          (0.72, (0.030, -0.170, -0.640)), (0.80, (0.034, -0.280, -0.818)), (0.85, (0.034, -0.285, -0.806)), (0.91, (0.034, -0.285, -0.822)),
          (1, (0.034, -0.285, -0.824))],
    hips_turn=[(0, (4, 0, -16)), (0.06, (-9, 2, -6)), (0.16, (0, -3, 4)), (0.27, (10, 2, -4)), (0.375, (16, 0, -2)), (0.50, (14, 3, 4)),
               (0.60, (24, 5, 6)), (0.72, (60, 7, 9)), (0.80, (86, 8, 11)), (1, (87, 8, 11))],
    spine=[(0, (3, 0, -4)), (0.07, (-11, 0, 6)), (0.18, (6, 3, 2)), (0.40, (16, 0, 0)), (0.50, (12, 3, 2)), (0.62, (16, 2, 2)), (0.78, (5, 0, 2)),
           (0.84, (2.5, 0, 2)), (0.92, (4, 0, 3)), (1, (4, 0, 3))],
    chest=[(0, (4, 0, -8)), (0.08, (-15, 4, 13)), (0.20, (10, 4, 2)), (0.42, (20, 0, 0)), (0.51, (12, 4, 2)), (0.64, (18, 2, 2)), (0.80, (5, 0, 3)),
           (0.86, (3.5, 0, 4)), (0.93, (5, 0, 4)), (1, (5, 0, 4))],
    look=[(0, (4, 0, -2)), (0.06, (16, 0, -4)), (0.12, (-16, 6, 12)), (0.24, (12, 4, 4)), (0.40, (26, 0, 0)), (0.46, (40, 4, 0)), (0.54, (28, 8, 4)),
          (0.66, (46, 8, 8)), (0.81, (86, 16, 16)), (0.86, (85, 20, 16)), (0.92, (91, 24, 18)), (1, (91, 24, 18))],
    shoulder_L=[(0, (0, 0, 0)), (0.08, (0.006, 0.0, 0.030)), (0.4, (0, -0.010, -0.010)), (1, (0, -0.010, 0.020))],
    shoulder_R=[(0, (0, 0, 0)), (0.08, (-0.006, 0.0, 0.030)), (0.4, (0, -0.010, -0.012)), (1, (0, -0.010, 0.030))],
    sword=[(0, (-70, -52, 0.87)), (0.08, (-96, -8, 0.82)), (0.20, (-74, -44, 0.86)), (0.38, (-52, -60, 0.88)), (0.44, (-50, -58, 0.86)),
           (0.58, (-48, -56, 0.86)), (0.72, (-54, -24, 0.86)), (0.82, (-50, -4.4, 0.88)), (1, (-50, -4.4, 0.88))],
    blade=[(0, (-18, -12)), (0.09, (-66, 36)), (0.22, (-36, -20)), (0.375, (-28, -26)), (0.44, (-28, -18)), (0.58, (-30, -22)), (0.70, (-46, -2)),
           (0.82, (-88, -2.4)), (1, (-90, -2.4))],
    hand=[(0, (46, -36, 0.76)), (0.08, (52, 8, 0.80)), (0.20, (30, -20, 0.66)), (0.40, (34, -58, 0.80)), (0.54, (24, -40, 0.66)),
          (0.67, (46, -30, 0.92)), (0.74, (58, -21, 0.88)), (0.785, (64, -6.2, 0.77)), (0.84, (67, -6.4, 0.74)), (0.91, (68, -4.8, 0.74)),
          (1, (68, -4.4, 0.74))],
    fingers=[(0, (8, -10, 10)), (0.09, (34, 44, 10)), (0.22, (0, 10, 14)), (0.40, (20, -60, 10)), (0.54, (-10, -20, 30)), (0.70, (16, 0, 80)),
             (0.84, (10, -3, 86)), (1, (12, -3, 86))],
    elbow_L=[(0, (0.55, 0.45, -0.70)), (0.62, (0.55, 0.45, -0.70)), (0.82, (0.80, 0.75, -0.30)), (1, (0.80, 0.75, -0.30))],
    elbow_R=[(0, (0.55, 0.45, -0.70)), (0.62, (0.55, 0.45, -0.70)), (0.82, (0.80, 0.75, -0.30)), (1, (0.80, 0.75, -0.30))],
    foot_R=[(0, (-0.170, 0.205, 0, -38, 0)), (0.04, (-0.170, 0.205, 0, -36, 8)), (0.10, (-0.165, 0.400, 0.050, -26, 6)),
            (0.16, (-0.160, 0.545, 0, -16, 6)), (0.24, (-0.155, 0.545, 0, -14, 40)), (0.375, (-0.150, 0.545, 0, -12, 78)),
            (0.66, (-0.150, 0.545, 0, -12, 80)), (0.80, (-0.300, 0.620, 0.060, -40, 140)), (0.88, (-0.330, 0.640, 0.080, -50, 158)),
            (1, (-0.330, 0.640, 0.080, -50, 159))],
    foot_L=[(0, (0.135, -0.165, 0, -2, 0)), (0.13, (0.135, -0.165, 0, -2, 0)), (0.20, (0.140, 0.170, 0.050, 4, 6)), (0.265, (0.140, 0.460, 0, 8, 20)),
            (0.375, (0.140, 0.480, 0, 8, 76)), (0.66, (0.140, 0.480, 0, 8, 80)), (0.81, (0.170, 0.800, 0.020, 8, 146)),
            (0.88, (0.175, 0.840, 0.045, 14, 157)), (1, (0.175, 0.840, 0.045, 14, 158))],
    knee_R=[(0, -30), (0.3, -12), (0.62, -12), (0.82, -88), (1, -88)],
    knee_L=[(0, 6), (0.3, 8), (0.62, 8), (0.82, 50), (1, 50)],
    knee_rise=[(0, 0), (0.62, 0), (0.80, -16), (1, -16)],
    down=[(0, 0.0), (0.70, 0.0), (0.785, 1.0), (1, 1.0)],
    hat_rock=[(0, (0, 0, 0)), (0.80, (0, 0, 0)), (0.85, (-3, 5, 0)), (0.91, (2, -3, 0)), (0.96, (0, 1, 0)), (1, (0, 0, 0))],
    sheath=[(0, (0, 0, 0)), (0.57, (0, 0, 0)), (0.665, (6, -30, -46)), (0.71, (8, -40, -50)), (0.79, (7, -38, -50)), (0.86, (-10, -30, -50)),
            (1, (-10, -30, -50))],  # swings aside before the leg stretches out, or it would run through the hakama
)


# What only his reflection does.

IAI_WINDUP = dict(  # sinks over the right foot, the blade back along the sheath and out of sight
    hips=[(0, (0.0, 0.015, -0.085)), (0.30, (-0.010, 0.050, -0.150)), (0.72, (0.0, 0.035, -0.255)), (1, (0.0, 0.030, -0.265))],
    hips_turn=[(0, (4, 0, -16)), (0.34, (8, 0, 8)), (0.75, (18, 0, 24)), (1, (20, 0, 27))],
    spine=[(0, (3, 0, -4)), (0.38, (7, 0, 6)), (0.78, (12, 0, 10)), (1, (13, 0, 11))],
    chest=[(0, (4, 0, -8)), (0.42, (9, 0, 9)), (0.80, (14, 0, 15)), (1, (15, 0, 17))],
    look=[(0, (4, 0, -2)), (0.45, (12, 0, 2)), (0.8, (10, 0, 0)), (1, (8, 0, 0))],
    shoulder_R=[(0, (0, 0, 0)), (0.6, (0.026, -0.030, -0.006)), (1, (0.030, -0.032, -0.008))],
    sword=[(0, (-70, -52, 0.87)), (0.22, (-10, -44, 0.80)), (0.46, (58, -48, 0.80)), (0.75, (80, -50, 0.80)), (1, (82, -51, 0.80))],
    blade=[(0, (-18, -12)), (0.20, (40, 10)), (0.40, (112, -2)), (0.62, (154, -24)), (1, (160, -28))],
    on_sheath=[(0, 0.0), (0.45, 1.0), (1, 1.0)],
    elbow_L=[(0, (0.55, 0.45, -0.70)), (0.5, (0.75, 0.60, -0.15)), (1, (0.75, 0.60, -0.15))],
    foot_R=[(0, (-0.170, 0.205, 0, -38, 0)), (0.10, (-0.170, 0.205, 0, -34, 12)), (0.32, (-0.140, -0.060, 0.050, -14, 6)), (0.50, (-0.120, -0.270, 0, -4, 0)),
            (1, (-0.120, -0.270, 0, -4, 0))],
    foot_L=[(0, (0.135, -0.165, 0, -2, 0)), (0.14, (0.135, -0.165, 0, 0, 8)), (0.38, (0.145, 0.120, 0.045, 18, 12)), (0.56, (0.155, 0.330, 0, 34, 20)),
            (1, (0.155, 0.330, 0, 34, 24))],
    knee_R=[(0, -30), (0.5, -8), (1, -8)],
    knee_L=[(0, 6), (0.5, 22), (1, 22)],
)

IAI = dict(  # one cut from the hip as he goes through; he stays in it, and only then turns back
    hips=[(0, (0.0, 0.030, -0.265)), (0.08, (0.0, -0.060, -0.270)), (0.18, (0.0, -0.110, -0.300)), (0.60, (0.0, -0.100, -0.285)), (0.80, (0.0, -0.030, -0.170)),
          (1, (0.0, 0.015, -0.085))],
    hips_turn=[(0, (20, 0, 27)), (0.07, (24, 0, 2)), (0.16, (22, 0, -26)), (0.60, (20, 0, -26)), (0.82, (10, 0, -20)), (1, (4, 0, -16))],
    spine=[(0, (13, 0, 11)), (0.08, (13, 0, -2)), (0.18, (11, 0, -15)), (0.60, (11, 0, -14)), (0.82, (6, 0, -8)), (1, (3, 0, -4))],
    chest=[(0, (15, 0, 17)), (0.09, (12, 0, -6)), (0.20, (9, 4, -30)), (0.60, (10, 3, -28)), (0.82, (6, 0, -14)), (1, (4, 0, -8))],
    look=[(0, (8, 0, 0)), (0.10, (12, 0, 0)), (0.24, (22, 0, -8)), (0.58, (26, 0, -8)), (0.80, (10, 0, -4)), (1, (4, 0, -2))],
    shoulder_R=[(0, (0.030, -0.032, -0.008)), (0.09, (0.004, -0.034, 0.006)), (0.20, (-0.014, 0.016, 0.012)), (0.60, (-0.012, 0.014, 0.008)), (1, (0, 0, 0))],
    sword=[(0, (82, -51, 0.80)), (0.045, (48, -24, 0.88)), (0.08, (0, -8, 0.93)), (0.12, (-52, -2, 0.95)), (0.19, (-96, 2, 0.95)), (0.60, (-98, -6, 0.94)),
           (0.80, (-86, -36, 0.89)), (1, (-70, -52, 0.87))],
    blade=[(0, (160, -28)), (0.045, (96, -14)), (0.08, (24, -4)), (0.12, (-50, 2)), (0.19, (-122, 4)), (0.60, (-126, -4)), (0.72, (-104, -26)), (0.84, (-46, -20)),
           (1, (-18, -12))],
    on_sheath=[(0, 1.0), (0.05, 1.0), (0.20, 0.0)],
    elbow_L=[(0, (0.75, 0.60, -0.15)), (0.3, (0.60, 0.50, -0.60)), (1, (0.55, 0.45, -0.70))],
    hand=[(0, (46, -36, 0.76)), (0.18, (118, -30, 0.88)), (0.60, (120, -34, 0.88)), (0.84, (70, -38, 0.78)), (1, (46, -36, 0.76))],
    fingers=[(0, (8, -10, 10)), (0.18, (96, -30, 24)), (0.60, (98, -36, 24)), (0.84, (36, -20, 12)), (1, (8, -10, 10))],
    foot_R=[(0, (-0.120, -0.270, 0, -4, 0)), (0.10, (-0.115, -0.440, 0.015, -4, -6)), (0.17, (-0.115, -0.470, 0, -4, 0)), (0.64, (-0.115, -0.470, 0, -4, 0)),
            (0.78, (-0.150, -0.100, 0.055, -20, 6)), (0.92, (-0.170, 0.205, 0, -38, 0)), (1, (-0.170, 0.205, 0, -38, 0))],
    foot_L=[(0, (0.155, 0.330, 0, 34, 24)), (0.10, (0.150, 0.400, 0, 30, 50)), (0.64, (0.150, 0.400, 0, 30, 52)), (0.78, (0.140, 0.060, 0.050, 8, 18)),
            (0.92, (0.135, -0.165, 0, -2, 0)), (1, (0.135, -0.165, 0, -2, 0))],
    knee_R=[(0, -8), (0.64, -8), (1, -30)],
    knee_L=[(0, 22), (0.64, 16), (1, 6)],
)

AWAKEN = dict(  # folds over whatever it holds back, and throws itself open
    hips=[(0, (0.0, 0.015, -0.085)), (0.24, (0.0, -0.020, -0.230)), (0.38, (0.0, -0.015, -0.245)), (0.50, (0.0, 0.040, 0.010)), (0.76, (0.0, 0.034, 0.0)), (1, (0.0, 0.015, -0.085))],
    hips_turn=[(0, (4, 0, -16)), (0.24, (22, 0, -4)), (0.38, (24, 0, -3)), (0.50, (-8, 0, 0)), (0.76, (-7, 0, -1)), (1, (4, 0, -16))],
    spine=[(0, (3, 0, -4)), (0.26, (18, 0, 0)), (0.39, (20, 0, 0)), (0.51, (-10, 0, 0)), (0.76, (-9, 0, 0)), (1, (3, 0, -4))],
    chest=[(0, (4, 0, -8)), (0.28, (22, 0, 0)), (0.40, (25, 0, 0)), (0.53, (-18, 0, 0)), (0.76, (-15, 0, 0)), (1, (4, 0, -8))],
    look=[(0, (4, 0, -2)), (0.28, (44, 0, 0)), (0.41, (48, 0, 0)), (0.55, (-26, 0, 0)), (0.66, (-22, 4, 3)), (0.78, (-20, -3, -2)), (1, (4, 0, -2))],
    shoulder_L=[(0, (0, 0, 0)), (0.30, (-0.012, -0.030, 0.0)), (0.54, (0.010, 0.030, 0.020)), (0.78, (0.008, 0.026, 0.016)), (1, (0, 0, 0))],
    shoulder_R=[(0, (0, 0, 0)), (0.30, (0.012, -0.030, 0.0)), (0.54, (-0.010, 0.030, 0.020)), (0.78, (-0.008, 0.026, 0.016)), (1, (0, 0, 0))],
    sword=[(0, (-70, -52, 0.87)), (0.28, (-18, -58, 0.74)), (0.40, (-12, -58, 0.72)), (0.54, (-104, -8, 0.94)), (0.78, (-104, -14, 0.93)), (1, (-70, -52, 0.87))],
    blade=[(0, (-18, -12)), (0.28, (-30, -52)), (0.40, (-28, -54)), (0.55, (-96, 14)), (0.78, (-96, 4)), (1, (-18, -12))],
    hand=[(0, (46, -36, 0.76)), (0.28, (4, -40, 0.56)), (0.40, (2, -38, 0.54)), (0.54, (102, -8, 0.94)), (0.78, (102, -12, 0.92)), (1, (46, -36, 0.76))],
    fingers=[(0, (8, -10, 10)), (0.28, (-50, 0, 20)), (0.40, (-50, 4, 20)), (0.55, (92, 24, 10)), (0.78, (92, 16, 10)), (1, (8, -10, 10))],
    foot_R=[(0, (-0.170, 0.205, 0, -38, 0)), (0.20, (-0.170, 0.205, 0, -30, 10)), (0.42, (-0.170, 0.205, 0, -30, 10)), (0.54, (-0.170, 0.205, 0, -34, 0)), (1, (-0.170, 0.205, 0, -38, 0))],
)


def animate(arm):
    perform(arm, "title", 4.0, loop=True, **title())
    perform(arm, "idle", 2.4, loop=True, **idle())
    running = perform(arm, "run", 0.64, loop=True, **run())
    perform(arm, "dash", 0.24, ease=running, **DASH)
    first = perform(arm, "slash_1", 0.40, **SLASH_1)
    second = perform(arm, "slash_2", 0.40, ease=first, **SLASH_2)
    perform(arm, "slash_3", 0.52, ease=second, **SLASH_3)
    perform(arm, "cast", 0.45, **CAST)
    perform(arm, "recall", 0.45, **RECALL)
    perform(arm, "hurt", 0.30, **HURT)
    perform(arm, "death", 1.4, **DEATH)
    perform(arm, "prowl", 0.56, loop=True, **prowl())
    ready = perform(arm, "iai_windup", 0.70, **IAI_WINDUP)
    perform(arm, "iai", 1.20, ease=ready, **IAI)
    perform(arm, "awaken", 1.6, **AWAKEN)


# --- The finished model --------------------------------------------------------------------

def build(out_dir):
    geo = Geo()
    add_body(geo)
    body = geo.build("ronin_body", sharp=BODY_SHARP)
    hat, katana, sheath = make_hat(), make_katana(), make_sheath()
    bpy.context.view_layer.update()
    # The hat shades his face in the game already, so it is baked apart and leaves the skin its colour.
    for group in ([body, katana, sheath], [hat]):
        bake_ao(group, distance=0.34, strength=0.78, rays=40, floor=0.0)

    arm = armature("ronin", bones())
    skin(body, arm)
    attach(hat, arm, "socket_hat")
    attach(katana, arm, "socket_hand_R")
    attach(sheath, arm, "socket_sheath")
    animate(arm)
    export_glb(os.path.join(out_dir, "ronin.glb"), [arm], animated=True)
