"""The nine flying blades: three families, each in three forms.

    slash   Nguyệt Đao, the moon sabre, and the long-billed bird of the bronze drums
    pierce  Kinh Lôi, the thunder sword, and the dragon
    crush   Phá Sơn, the mountain breaker, and the golden turtle

A form is one function that cuts and paints a weapon at the same time, see
lib/forge.py. Grips are held at the origin, points look along +Z, cutting edges
towards +X. Each weapon knows where its edge begins and ends, `base` and `tip`:
the game's rules are measured against the length up to the point.
"""

import math
import os

from mathutils import Vector

from lib import heads, scene
from lib.forge import Blade, Steel, assemble, build_ghosts, build_light, build_seal, pack, save_picture, seal
from lib.geo import TAU, srgb
from lib.paint import comb, plain, rings, teeth, thunder
from lib.plates import blunt, both, cut, mirrored, ribbon, zigzag

SIZE = 2048

MOON = Steel((0.40, 0.49, 0.57), (0.72, 0.80, 0.88), (0.92, 0.97, 1.00))
STORM = Steel((0.34, 0.41, 0.58), (0.64, 0.73, 0.92), (0.90, 0.94, 1.00))
PLUME = Steel((0.46, 0.55, 0.62), (0.80, 0.88, 0.94), (0.95, 0.99, 1.00))
# Steel that was left black from the forge, and ground bright along its edge.
NIGHT = Steel((0.016, 0.020, 0.030), (0.034, 0.042, 0.062), (0.80, 0.87, 0.94))

SOOT, HIDE, RAYSKIN = "#2a2c33", "#17161a", "#d9d3c4"
# Black iron, and the limestone of the peaks: where it is dark, and where light gets to it.
ORE, PEAK = ("#1d232c", "#566373"), ("#262e38", "#74838f")


def line(*points):
    return [Vector(p) for p in points]


def polygon(points, bevel, rim=0.5, sharp=()):
    """Straight stretches from corner to corner; those named in `sharp` cut."""
    n = len(points)
    return [(cut if i in sharp else blunt)([points[i], points[(i + 1) % n]], bevel, *(() if i in sharp else (rim,))) for i in range(n)]


# --- Nguyệt Đao, the moon sabre ---------------------------------------------------

def moon_hilt(b, silks):
    """Black lacquer, and a pommel like a ring that holds the young moon."""
    b.lacquer(-0.132, 0.112, 0.0225, 0.0190, seed=2)
    b.turned(-0.150, [(0.012, 0.000), (0.026, 0.006), (0.027, 0.016), (0.020, 0.024)], n=8)
    b.crescent((0, -0.198), 0.046)
    for i, (length, width) in enumerate(silks):
        b.silk((0.006 * (i % 2 * 2 - 1) if i else 0, 0, -0.236), length, width)


def wing(b, half, size=1.0, x=0.0, z=0.0, left=True):
    """A wing of old bronze that opens to one side: a bow above, four feathers below, and a bird in flight on it."""
    way = -1 if left else 1

    def at(*points):
        return [Vector((x + way * p[0] * size, z + p[1] * size)) for p in points]

    top = blunt(at((0.000, 0.066), (0.070, 0.084), (0.146, 0.116), (0.214, 0.178)), 0.009, 0.45)
    ends = [blunt(at(*p), 0.007, 0.35) for p in (((0.214, 0.178), (0.206, 0.128), (0.186, 0.100)), ((0.186, 0.100), (0.192, 0.082), (0.158, 0.056)), ((0.158, 0.056), (0.158, 0.036), (0.114, 0.018)), ((0.114, 0.018), (0.104, 0.000), (0.052, -0.012), (0.000, -0.010)))]
    root = blunt(at((0.000, -0.010), (0.000, 0.066)), 0.006, 0.6)
    spans = [top, *ends, root]
    if not left:
        spans = [q._replace(points=list(reversed(q.points))) for q in reversed(spans)]
    loop = b.bronze(spans, half, border=0.0085 * size, ground=0.30, gold=1.0, old=True)
    # Between the feathers, down to where they grow.
    for a, c in (((0.186, 0.100), (0.082, 0.050)), ((0.158, 0.056), (0.068, 0.030))):
        b.strip(at(a, ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 0.004), c), 0.0070, plain, 1.4, gold=1.0)
    p = at((0.092, 0.066))[0]
    b.birds([(p.x, p.y, 156 if left else 24)], 0.086 * size, flip=left)
    return loop


def plume(b, length, width, seed=0):
    """A feather of steel on a sheet of its own, that points up from the origin and bends to the right. Returns the part and its outline."""
    def at(side, along):
        return Vector((side * width + 0.16 * length * along * along, along * length))

    right = [at(*p) for p in ((0.12, 0.0), (0.44, 0.16), (0.56, 0.42), (0.40, 0.74), (0.0, 1.0))]
    left = [at(*p) for p in ((0.0, 1.0), (-0.30, 0.80), (-0.46, 0.50), (-0.36, 0.20), (-0.12, 0.0))]
    with b.apart("plume", (-0.62 * width, -0.012, 0.62 * width + 0.12 * length, length + 0.012), density=460) as part:
        loop = b.steel([cut(right, width * 0.40), cut(left, width * 0.40), blunt([left[-1], right[0]], 0.004)], 0.0060, PLUME, seed, temper=width * 0.20)
        b.strip([at(0.0, 0.03), at(0.0, 0.5), at(0.0, 0.90)], 0.0065, plain, -1.6, tone=srgb("#7f93a6"))
    return part, loop


def feathers(b, part, loop, places, opens):
    """Hangs plumes at (x, z, degrees to the left of straight up, size), each a little behind the last; opened, each swings out by its share of `opens`."""
    for i, (x, z, angle, size) in enumerate(places):
        share = 1 - i / len(places)
        b.float(f"feather_{i}", (x, 0, z), (0, 1, 0), bob=0.006, spread=(-0.030 * share - 0.008, 0, 0.010), swing=-opens * share)
        b.put(part, x, z, 0.006 * (i - len(places) / 2), turn=(0, -angle, 0), size=size)
        c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        b.shine([(x + size * (p.x * c - p.y * s), z + size * (p.x * s + p.y * c)) for p in loop], 0.035)


def slash_1(b):
    """Tân Nguyệt, the new moon: a slim curve with a black back, and only its edge is bright. A folded wing of bronze is the collar."""
    edge = line((0.036, 0.185), (0.072, 0.320), (0.118, 0.500), (0.138, 0.690), (0.118, 0.880), (0.048, 1.045), (-0.075, 1.150))
    back = line((-0.075, 1.150), (0.006, 1.010), (0.052, 0.860), (0.062, 0.690), (0.038, 0.500), (-0.004, 0.320), (-0.034, 0.185))
    b.shine(b.steel([cut(edge, 0.034), blunt(back, 0.014, 0.7), blunt([back[-1], edge[0]], 0.006)], 0.0130, NIGHT, seed=1, temper=0.036))

    moon_hilt(b, [(0.62, 0.042)])
    fan = [blunt(line((-0.040, 0.104), (0.036, 0.104)), 0.008), blunt(line((0.036, 0.104), (0.056, 0.150), (0.082, 0.222)), 0.009, 0.4), blunt(line((0.082, 0.222), (0.036, 0.206)), 0.007, 0.4), blunt(line((0.036, 0.206), (0.018, 0.232)), 0.007, 0.4),
           blunt(line((0.018, 0.232), (-0.024, 0.218)), 0.007, 0.4), blunt(line((-0.024, 0.218), (-0.046, 0.254)), 0.007, 0.4), blunt(line((-0.046, 0.254), (-0.112, 0.262)), 0.007, 0.4), blunt(line((-0.112, 0.262), (-0.076, 0.168), (-0.040, 0.104)), 0.009, 0.4)]
    b.bronze(fan, 0.0215, border=0.0085, ground=0.30, gold=1.0, old=True)
    for end, bend in (((0.036, 0.206), (0.022, 0.150)), ((-0.024, 0.218), (-0.014, 0.156)), ((-0.070, 0.232), (-0.044, 0.164))):
        b.strip(line(end, bend, (bend[0] * 0.45, 0.110)), 0.0075, plain, 1.5, gold=1.0)


def slash_2(b):
    """Huyền Nguyệt, the half moon: the Lạc bird lies along the back of the blade, bill to the point and wing to one side, and three feathers of steel follow it."""
    edge = line((0.034, 0.165), (0.122, 0.290), (0.198, 0.460), (0.232, 0.665), (0.206, 0.870), (0.106, 1.065), (-0.075, 1.205))
    inner = line((-0.075, 1.205), (0.022, 1.060), (0.090, 0.905), (0.114, 0.735), (0.098, 0.560), (0.046, 0.400), (-0.014, 0.262))
    root = Vector((-0.024, 0.165))
    b.shine(b.steel([cut(edge, 0.050), cut(inner, 0.018), blunt([inner[-1], root], 0.008), blunt([root, edge[0]], 0.006)], 0.0140, MOON, seed=6, temper=0.040))

    moon_hilt(b, [(0.66, 0.046), (0.46, 0.034)])
    wing(b, 0.0185, 1.0, -0.010, 0.136)
    wing(b, 0.0185, 0.50, 0.020, 0.150, left=False)
    b.cast(heads.bird(((0.066, -0.258), (-0.004, -0.196), (-0.030, -0.116), (-0.016, -0.050)), (0.150, 0.262)), x=-0.050, z=0.398, triangles=1500)
    with b.apart("sun", (-0.050, -0.050, 0.050, 0.050), density=640) as sun:
        b.medal((0, 0), 0.0460, 0.0290, beads=18, seed=8, n=18)
    b.put(sun, z=0.150)

    part, loop = plume(b, 0.360, 0.088, seed=20)
    feathers(b, part, loop, ((-0.128, 0.372, 34, 0.90), (-0.118, 0.482, 22, 1.0), (-0.096, 0.604, 11, 1.0)), 0.42)


# The ring that Vọng Nguyệt draws: its middle and how far it reaches, across and along.
RING = (0.006, 0.785, 0.266, 0.425)


def on_ring(degrees, inwards=0.0):
    """A place on the ring, or within it; 0 is the side of the edge, 90 the top."""
    x, z, a, b = RING
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    n = Vector((c / a, s / b)).normalized()
    return Vector((x + a * c, z + b * s)) - n * inwards


def slash_3(b):
    """Vọng Nguyệt, the full moon: the blade all but closes round a moon of jade. Seven feathers are the wing that closes it, until he takes aim."""
    turns = [-46 + (126 + 46) * i / 8 for i in range(9)]
    outer = [Vector(p) for p in ((0.046, 0.215), (0.074, 0.330), (0.142, 0.432))] + [on_ring(t) for t in turns]
    inner = [on_ring(t, 0.118 * math.sin(math.pi * min(1, 0.42 + 0.58 * i / 8)) ** 0.7) for i, t in enumerate(turns)][-2::-1] + [Vector(p) for p in ((0.052, 0.500), (-0.004, 0.390), (-0.034, 0.215))]
    b.shine(b.steel([cut(outer, 0.050), cut([outer[-1], *inner], 0.020), blunt([inner[-1], outer[0]], 0.006)], 0.0150, MOON, seed=11, temper=0.042), 0.06)

    moon_hilt(b, [(0.72, 0.050), (0.54, 0.038), (0.40, 0.030)])
    wing(b, 0.0200, 1.12, -0.010, 0.142)
    wing(b, 0.0200, 1.12, 0.010, 0.142, left=False)
    b.cast(heads.bird(((0.066, -0.196), (0.004, -0.150), (-0.022, -0.090), (-0.012, -0.040)), (0.078, 0.176)), x=-0.074, z=0.428, triangles=1400)
    with b.apart("sun", (-0.062, -0.062, 0.062, 0.062), density=640) as sun:
        b.medal((0, 0), 0.0580, 0.0340, seed=8)
    b.put(sun, z=0.176)

    x, z = RING[0] - 0.012, RING[1] + 0.010
    b.float("moon", (x, 0, z), (0, 1, 0), spin=0.35, rush=5.0, bob=0.008, spread=(-0.016, 0, 0.012))
    b.shine(b.moon((x, z), 0.130, 0.0125, seed=3), 0.045)

    part, loop = plume(b, 0.390, 0.092, seed=30)
    places = []
    for i in range(7):
        root = on_ring(238 - 10.5 * i, 0.022)
        places.append((root.x, root.y, 42 - 7.8 * i, 0.82 + 0.032 * i))
    feathers(b, part, loop, places, 0.85)


# --- Kinh Lôi, the thunder sword ----------------------------------------------------

def thunder_hilt(b, silks, guard=0.186, medal=0.0610):
    """Black lacquer between two drums, one for a pommel and one on either side of the guard."""
    b.lacquer(-0.122, 0.128, 0.0290 * medal / 0.0610, 0.0250 * medal / 0.0610, seed=4)
    with b.apart("sun", (-0.066, -0.066, 0.066, 0.066), density=700) as sun:
        b.medal((0, 0), 0.0610, 0.0300, seed=8)
    size = medal / 0.0610
    b.put(sun, z=-0.122 - 0.82 * medal, size=size)
    for y, turn in ((-0.022, 0), (0.022, 180)):
        b.put(sun, z=guard, y=y * size, turn=(0, 0, turn), size=size)
    for i, (length, width) in enumerate(silks):
        b.silk((0, 0, -0.126 - 1.8 * medal), length, width)


def axes(b, size=1.0):
    """A guard like two axes, with a bird on each."""
    def at(*points):
        return line(*((x * size, 0.186 + (z - 0.186) * size) for x, z in points))

    axe = [blunt(at((0.000, 0.182), (0.074, 0.200), (0.122, 0.222), (0.174, 0.186)), 0.010), blunt(at((0.174, 0.186), (0.226, 0.226), (0.256, 0.276), (0.270, 0.334)), 0.013, 0.25),
           blunt(at((0.270, 0.334), (0.200, 0.306), (0.120, 0.304), (0.000, 0.330)), 0.010)]
    b.bronze(both(axe), 0.021, border=0.0085, ground=0.30, gold=1.0, old=True)
    for side in (1, -1):
        (x0, z0), (x1, z1) = at((side * 0.206, 0.262), (side * 0.140, 0.262))
        b.birds([(x0, z0, 14 if side > 0 else 166), (x1, z1, 6 if side > 0 else 174)], 0.074 * size, flip=side < 0)


def attendant(b):
    """A short sword drawn in light alone, on a sheet of its own. Returns the part and its outline."""
    with b.apart("attendant", (-0.062, -0.275, 0.062, 0.285)) as part:
        shape = both([blunt(line((0.000, -0.262), (0.016, -0.256), (0.016, -0.232), (0.0085, -0.222)), 0.004), blunt([(0.0085, -0.222), (0.0085, -0.150)], 0.004), blunt(line((0.0085, -0.150), (0.036, -0.156), (0.056, -0.136)), 0.004),
                      blunt(line((0.056, -0.136), (0.040, -0.118), (0.0205, -0.112)), 0.004), cut([(0.0205, -0.112), (0.0185, 0.170)], 0.010), cut([(0.0185, 0.170), (0.0, 0.272)], 0.010)])
        loop = b.ghost(shape, 0.0075, [(0, -0.150), (0, 0.250)])
    return part, loop


def straight(half, z0, z1, point, tip):
    """The right half of a two-edged sword, and where its edge runs."""
    return [blunt([(0.62 * half, z0), (0.66 * half, z0 + 0.030)], 0.006), cut([(0.66 * half, z0 + 0.030), (half, z0 + 0.070)], half * 0.5),
            cut([(half, z0 + 0.070), (0.88 * half, (z0 + z1) / 2), (0.90 * half, z1)], half * 0.62), cut([(0.90 * half, z1), (0.62 * half, (z1 + tip) / 2 + 0.01), (point, tip)], half * 0.62)]


def pierce_1(b):
    """Thất Tinh, the seven stars: the straight sword of the tales, slender and bright, with the whiskers of a dragon for a guard."""
    b.shine(b.steel(both(straight(0.044, 0.150, 1.360, 0.0, 1.500)), 0.0125, STORM, seed=2, temper=0.014))
    b.spots([(0.0, 0.330 + 0.148 * i) for i in range(7)], 0.0135)
    thunder_hilt(b, [(0.74, 0.040)], guard=0.150, medal=0.0480)
    for side in (1, -1):
        b.strand(line((side * 0.018, 0.142), (side * 0.066, 0.128), (side * 0.112, 0.150), (side * 0.128, 0.196), (side * 0.104, 0.226), (side * 0.078, 0.210)), [0.0160, 0.0150, 0.0125, 0.0100, 0.0050], n=6, steps=11)


# How far the cleft in the steel reaches: half its width, and between which heights it closes.
CLEFT = (0.030, 1.150, 1.385)


def pierce_2(b):
    """Tử Điện, purple lightning: a dragon guards a blade that a bolt has split, and two swords of light attend it."""
    wide, closing, closed = CLEFT
    # One piece of steel with two arms, each with a ridge of its own, and all of it again in the point.
    arm = [cut(line((0.0730, 0.400), (0.0745, 0.780), (0.0790, 1.160)), 0.0225), cut([(0.0790, 1.160), (0.0, 1.530)], 0.0225)]
    inner = [blunt([(0.0, closed), (wide, closing)], 0.0200, 0.42), blunt([(wide, closing), (wide, 0.400)], 0.0200, 0.42), blunt([(wide, 0.400), (0.0730, 0.400)], 0.006)]
    outline = b.steel([*both(arm), *mirrored(inner), *inner], 0.0165, STORM, seed=5, temper=0.012, smooth=False)
    b.shine([p for p in outline if abs(p.x) > wide + 0.002 or p.y > closed + 0.01], 0.055)
    b.cleft = CLEFT
    b.storm(both([cut([(0.0, 0.390), (wide + 0.002, 0.390)], 0.004), cut([(wide + 0.002, 0.390), (wide + 0.002, closing)], 0.004), cut([(wide + 0.002, closing), (0.0, closed + 0.012)], 0.004)]))

    thunder_hilt(b, [(0.86, 0.046), (0.60, 0.034)])
    with b.apart("guard", (-0.285, 0.165, 0.285, 0.665), density=640) as guard:
        axes(b)
        b.cast(heads.dragon(), z=0.392, triangles=4400)
    b.put(guard)

    # They point where the blade does.
    part, small = attendant(b)
    for side in (1, -1):
        b.float(f"sword_{'r' if side > 0 else 'l'}", (side * 0.196, 0, 0.790), (0, 0, 1), rush=10.0 * side, bob=0.022, spread=(side * 0.060, 0, -0.050))
        b.put(part, side * 0.196, 0.790)
        b.shine([(side * 0.196 + p.x, 0.790 + p.y) for p in small], 0.040)


def pierce_3(b):
    """Thiên Cổ, the drums of heaven: two tongues of steel, a storm between them, a crown of six swords of light, and six drums that wheel round the guard."""
    tongue = [cut(line((0.0800, 0.400), (0.0860, 0.760)), 0.0230), cut([(0.0860, 0.760), (0.0740, 0.930)], 0.0230), cut([(0.0740, 0.930), (0.1220, 1.130)], 0.0230), cut([(0.1220, 1.130), (0.0460, 1.560)], 0.0230),
              cut([(0.0460, 1.560), (0.0400, 1.250)], 0.0180), blunt([(0.0400, 1.250), (0.0600, 1.110)], 0.0180, 0.42), blunt([(0.0600, 1.110), (0.0330, 0.940)], 0.0180, 0.42), blunt([(0.0330, 0.940), (0.0330, 0.400)], 0.0180, 0.42), blunt([(0.0330, 0.400), (0.0800, 0.400)], 0.006)]
    right = b.steel(tongue, 0.0170, STORM, seed=12, temper=0.013, smooth=False)
    left = b.steel(mirrored(tongue), 0.0170, STORM, seed=13, temper=0.013, smooth=False)
    b.shine([p for p in right if p.x > 0.062 or p.y > 1.2] + [p for p in left if p.x < -0.062 or p.y > 1.2], 0.06)
    b.cleft = (0.034, 1.120, 1.460)
    b.storm(both([cut([(0.0, 0.390), (0.035, 0.390)], 0.004), cut([(0.035, 0.390), (0.035, 0.940)], 0.004), cut([(0.035, 0.940), (0.062, 1.110)], 0.004), cut([(0.062, 1.110), (0.030, 1.240)], 0.004), cut([(0.030, 1.240), (0.0, 1.330)], 0.004)]))

    thunder_hilt(b, [(0.90, 0.048), (0.66, 0.036), (0.46, 0.028)])
    with b.apart("guard", (-0.285, 0.165, 0.285, 0.735), density=620) as guard:
        axes(b)
        b.cast(heads.dragon(heads.STAG), z=0.392, triangles=3500)
    b.put(guard)

    # Drums as they stand in a temple: narrow in the waist, and a face above and below.
    with b.apart("drum", (-0.054, -0.044, 0.054, 0.044)) as drum:
        b.turned(0, [(0.046, -0.038), (0.036, -0.016), (0.034, 0.004), (0.048, 0.014), (0.048, 0.038)], n=9, old=True)
        b.strip([(-0.05, 0.025), (0.05, 0.025)], 0.0125, teeth, gold=1.0)
    with b.apart("face", (-0.052, -0.052, 0.052, 0.052)) as face:
        b.medal((0, 0), 0.0490, 0.0030, beads=16, n=9)
    b.float("drums", (0, 0, 0.262), (0, 0, 1), spin=-0.6, rush=-7.0)
    for i in range(6):
        a = TAU * (i + 0.5) / 6
        x, y = 0.250 * math.cos(a), 0.250 * math.sin(a)
        b.put(drum, x, 0.262, y)
        b.put(face, x, 0.262 + 0.0385, y, turn=(-90, 0, 0))

    part, small = attendant(b)
    for i, (x, z, angle, size) in enumerate(((0.176, 0.930, 9, 0.92), (0.262, 0.800, 24, 0.86), (0.322, 0.640, 40, 0.80))):
        for side in (1, -1):
            c, d = math.cos(math.radians(angle)) * size, math.sin(math.radians(angle)) * size * side
            b.float(f"sword_{i}{'r' if side > 0 else 'l'}", (side * x, 0, z), (0, 1, 0), bob=0.018, spread=(side * 0.055, 0, 0.020), swing=side * 0.10)
            b.put(part, side * x, z, 0.012 * (i + 1), turn=(0, side * angle, 0), size=size)
            b.shine([(side * x + p.x * c + p.y * d, z - p.x * d + p.y * c) for p in small], 0.036)


# --- Phá Sơn, the mountain breaker -----------------------------------------------------

def mountain_hilt(b, silks):
    """Leather, and the seal of a governor for a pommel."""
    b.grip(-0.128, 0.098, 0.0260, 0.0225, SOOT, HIDE, turns=4)
    for z in (-0.122, 0.092):
        b.band(z, 0.026, 0.0315, 0.0275, plain, n=8)
    b.stone((0, -0.180), 0.050, 0.036, seed=2)
    for length, width in silks:
        b.silk((0, 0, -0.232), length, width)


def bucket(b, top, half=0.036):
    """A collar like the foot of a drum, that holds stone: birds that fly towards the sun."""
    side = [blunt(line((0.0, 0.094), (0.066, 0.096), (0.096, 0.112)), 0.010), blunt(line((0.096, 0.112), (0.118, 0.160), (0.134, top)), 0.010, 0.6), blunt(line((0.134, top), (0.070, top - 0.010), (0.0, top - 0.013)), 0.010)]
    b.bronze(both(side), half, border=0.0095, ground=0.30, gold=1.0, old=True)
    b.strip(line((-0.092, 0.122), (0.0, 0.114), (0.092, 0.122)), 0.020, teeth, gold=1.0)
    for way in (1, -1):
        b.birds([(way * 0.082, 0.176, 172 if way > 0 else 8)], 0.074, flip=way > 0)


def crush_1(b):
    """Trọng Kiếm, the heavy sword: one broad piece of black iron, ground on one side only. Its point broke off, and never left it."""
    crack = [(0.138, 0.985), (0.052, 0.900), (-0.010, 0.880), (-0.060, 0.812), (-0.122, 0.790)]
    b.shine(b.iron([blunt([(-0.106, 0.190), (0.122, 0.190)], 0.008), cut([(0.122, 0.190), (0.129, 0.560), (0.138, 0.985)], 0.052), *(blunt([p, q], 0.014, 0.6) for p, q in zip(crack, crack[1:])),
                    blunt([(-0.122, 0.790), (-0.114, 0.560), (-0.106, 0.190)], 0.016, 0.6)], 0.0250, seed=3, edge=0.050, hewn=0.074, low=ORE[0], high=ORE[1]))
    mountain_hilt(b, [(0.56, 0.054)])
    bucket(b, 0.246)
    with b.apart("sun", (-0.050, -0.050, 0.050, 0.050), density=640) as sun:
        b.medal((0, 0), 0.0450, 0.0420, beads=18, seed=8, n=18)
    b.put(sun, z=0.178)

    b.float("point", (0.020, 0, 1.060), (0, 1, 0), bob=0.012, spread=(0.012, 0, 0.055), swing=0.08)
    up = 0.036
    top = [(0.138, 0.985 + up), (0.142, 1.100), (0.110, 1.215), (0.050, 1.128), (-0.018, 1.082), (-0.056, 1.000), (-0.104, 0.930), (-0.122, 0.790 + up)]
    b.shine(b.iron([cut([top[0], top[1]], 0.040), cut([top[1], top[2]], 0.040), *(blunt([p, q], 0.016, 0.5) for p, q in zip(top[2:], top[3:])),
                    *(blunt([(x0, z0 + up), (x1, z1 + up)], 0.014, 0.6) for (x0, z0), (x1, z1) in zip(crack[::-1], crack[-2::-1]))], 0.0250, seed=4, edge=0.040, hewn=0.074, low=ORE[0], high=ORE[1]))


def splinters(b, places):
    """Stones that circle the blade, each at (height, distance, size, degrees)."""
    with b.apart("rock", (-0.045, -0.045, 0.045, 0.045)) as splinter:
        b.pebble((0.030, 0.024, 0.042), 5)
    for i, (z, radius, size, start) in enumerate(places):
        a = math.radians(start)
        b.float(f"rock_{i}", (0, 0, z), (0, 0, 1), spin=0.7 - 0.1 * i, rush=9.0, bob=0.022, spread=(0, 0, 0.030 * i))
        b.put(splinter, radius * math.cos(a), z, radius * math.sin(a), turn=(40 * i, 25, 70 * i), size=size)


def crush_2(b):
    """Liệt Sơn, the cleft mountain: one crack from edge to edge, light like deep jade in it, and a shell for a collar."""
    low = [(0.152, 0.930), (0.104, 0.880), (0.066, 0.790), (0.010, 0.742), (-0.026, 0.650), (-0.082, 0.596), (-0.128, 0.500)]
    high = [(-0.134, 0.572), (-0.092, 0.660), (-0.038, 0.716), (-0.004, 0.808), (0.050, 0.860), (0.084, 0.948), (0.148, 1.006)]
    # On a sheet of its own, for it shows wherever the halves move apart.
    with b.apart("core", (-0.150, 0.420, 0.170, 1.090)) as core:
        b.light([cut([(-0.082, 0.520), (0.030, 0.640), (0.108, 0.830)], 0.016), cut([(0.108, 0.830), (0.106, 1.000)], 0.012), cut([(0.106, 1.000), (0.000, 0.880), (-0.090, 0.680)], 0.016), cut([(-0.090, 0.680), (-0.082, 0.520)], 0.012)], 0.0130)
    b.put(core)
    b.shine(b.iron([blunt([(-0.112, 0.190), (0.126, 0.190)], 0.008), cut([(0.126, 0.190), (0.140, 0.560), (0.152, 0.930)], 0.052), *(blunt([p, q], 0.016, 0.55) for p, q in zip(low, low[1:])), blunt([(-0.128, 0.500), (-0.112, 0.190)], 0.018, 0.55)],
                   0.0290, seed=6, edge=0.048, hewn=0.078, low=ORE[0], high=ORE[1]))

    mountain_hilt(b, [(0.60, 0.056), (0.40, 0.040)])
    # The turtle has drawn itself in: only its shell, and two horns of the rim.
    horn = [blunt(line((0.0, 0.092), (0.060, 0.096), (0.104, 0.128)), 0.011, 0.5), blunt(line((0.104, 0.128), (0.160, 0.140), (0.192, 0.128)), 0.009, 0.4), blunt(line((0.192, 0.128), (0.184, 0.190), (0.136, 0.236)), 0.012, 0.35), blunt(line((0.136, 0.236), (0.080, 0.292), (0.0, 0.312)), 0.016, 0.3)]
    shell = b.bronze(both(horn), 0.044, border=0.0100, ground=0.30, gold=1.0, old=True)
    b.turtle_shell([p * 0.90 + Vector((0, 0.021)) for p in shell if abs(p.x) < 0.150], 0.0520, seed=5, old=True, at=(0.0, 0.196))
    b.star((0, 0.196), 0.0370)

    b.float("summit", (0.0, 0, 0.900), (0, 1, 0), bob=0.012, spread=(-0.020, 0, 0.070), swing=-0.06)
    top = [(0.148, 1.006), (0.150, 1.130), (0.128, 1.245), (0.062, 1.170), (0.028, 1.146), (-0.022, 1.040), (-0.070, 1.000), (-0.092, 0.880), (-0.140, 0.800), (-0.134, 0.572)]
    b.shine(b.iron([*(blunt([p, q], 0.016, 0.55) for p, q in zip(high, high[1:])), cut([top[0], top[1]], 0.040), cut([top[1], top[2]], 0.040), *(blunt([p, q], 0.018, 0.5) for p, q in zip(top[2:], top[3:]))], 0.0290, seed=9, edge=0.040, hewn=0.078, low=ORE[0], high=ORE[1]))
    splinters(b, ((0.640, 0.205, 0.95, 20), (0.900, 0.190, 0.72, 200)))


def crush_3(b):
    """Trấn Nhạc, the weight of the peaks: a mountain with a cutting edge and a waterfall of light in its middle, on the back of the golden turtle."""
    with b.apart("core", (-0.075, 0.270, 0.085, 1.090)) as core:
        b.light([cut(line((-0.056, 0.280), (0.058, 0.280)), 0.012), cut(line((0.058, 0.280), (0.052, 0.480), (0.066, 0.640), (0.052, 0.800), (0.062, 0.960), (0.030, 1.075)), 0.016), cut(line((0.030, 1.075), (-0.034, 0.980), (-0.040, 0.820), (-0.056, 0.660), (-0.046, 0.480), (-0.056, 0.280)), 0.016)], 0.0150)
    b.put(core)

    ridge = [(0.024, 0.270), (0.150, 0.270), (0.186, 0.480), (0.202, 0.740), (0.198, 0.980), (0.172, 1.140), (0.112, 1.196), (0.052, 1.290), (0.012, 1.206), (-0.030, 1.166), (-0.068, 1.050), (-0.034, 1.030), (0.004, 1.052), (0.034, 0.950), (0.050, 0.800), (0.022, 0.650), (0.042, 0.480)]
    n = len(ridge)
    b.shine(b.iron([cut([ridge[i], ridge[i + 1]], 0.056) if 1 <= i <= 4 else blunt([ridge[i], ridge[(i + 1) % n]], 0.018, 0.5) for i in range(n)], 0.0330, seed=40, edge=0.050, hewn=0.080, low=PEAK[0], high=PEAK[1], gilt=0.013), 0.055)

    mountain_hilt(b, [(0.66, 0.060), (0.48, 0.044), (0.34, 0.034)])
    b.turned(0.100, [(0.034, 0.000), (0.046, 0.024), (0.092, 0.056), (0.112, 0.086)], n=12, old=True)
    # On a sheet of its own, for the rock behind it is painted later.
    with b.apart("turtle", (-0.312, 0.098, 0.290, 0.516)) as beast:
        b.cast(heads.turtle(), x=-0.016, z=0.246, triangles=3000)
        dome = [(-0.038 + 0.158 * math.cos(math.radians(t)), 0.234 + 0.112 * math.sin(math.radians(t))) for t in range(4, 180, 11)]
        b.turtle_shell(dome, 0.0560, seed=6, old=True, at=(-0.038, 0.282))
        b.star((-0.038, 0.282), 0.0400)
    b.put(beast, z=0.009, size=0.955)

    b.float("west", (-0.110, 0, 0.560), (0, 1, 0), bob=0.010, spread=(-0.045, 0, 0.0), swing=-0.05)
    west = [(-0.030, 0.270), (-0.026, 0.480), (-0.042, 0.650), (-0.030, 0.780), (-0.056, 0.880), (-0.098, 1.010), (-0.124, 0.900), (-0.152, 0.850), (-0.170, 0.710), (-0.200, 0.620), (-0.196, 0.440), (-0.150, 0.270)]
    b.shine(b.iron(polygon(west, 0.020, 0.45), 0.0300, seed=41, hewn=0.080, low=PEAK[0], high=PEAK[1], gilt=0.013), 0.055)
    # A lower ridge in front of it.
    b.float("foot", (-0.130, 0, 0.460), (0, 1, 0), bob=0.008, spread=(-0.070, 0, -0.020), swing=-0.09)
    foot = [(-0.064, 0.270), (-0.070, 0.400), (-0.106, 0.500), (-0.138, 0.660), (-0.166, 0.560), (-0.190, 0.530), (-0.226, 0.400), (-0.180, 0.270)]
    with b.apart("ridge", (-0.235, 0.262, -0.055, 0.670)) as part:
        b.iron(polygon(foot, 0.022, 0.40), 0.0420, seed=43, hewn=0.070, low=PEAK[0], high=PEAK[1], gilt=0.012)
    b.put(part)
    splinters(b, ((0.560, 0.275, 1.05, 20), (0.780, 0.262, 0.75, 150), (0.980, 0.240, 0.90, 265)))


# --- Build ----------------------------------------------------------------------------

# The window each picture shows, and where the edge begins and ends.
FORMS = {
    "slash_1": (slash_1, (-0.125, -0.256, 0.160, 1.175), 0.19, 1.150),
    "slash_2": (slash_2, (-0.290, -0.256, 0.255, 1.225), 0.20, 1.205),
    "slash_3": (slash_3, (-0.300, -0.256, 0.305, 1.235), 0.20, 1.210),
    "pierce_1": (pierce_1, (-0.150, -0.130, 0.150, 1.520), 0.32, 1.500),
    "pierce_2": (pierce_2, (-0.084, -0.130, 0.084, 1.550), 0.42, 1.530),
    "pierce_3": (pierce_3, (-0.140, -0.130, 0.140, 1.580), 0.42, 1.560),
    "crush_1": (crush_1, (-0.155, -0.240, 0.160, 1.235), 0.20, 1.215),
    "crush_2": (crush_2, (-0.205, -0.240, 0.205, 1.265), 0.20, 1.245),
    "crush_3": (crush_3, (-0.215, -0.240, 0.215, 1.310), 0.20, 1.290),
}


# What the game multiplies in light, one shape for each family: its outline and the width of its bright border.
GHOSTS = (
    ([cut(line((0.020, 0.080), (0.078, 0.280), (0.140, 0.500), (0.172, 0.700), (0.152, 0.900), (0.070, 1.070), (-0.095, 1.190))),
      cut(line((-0.095, 1.190), (0.000, 1.030), (0.050, 0.860), (0.060, 0.700), (0.034, 0.500), (-0.010, 0.280), (0.020, 0.080)))], 0.032),
    (both(straight(0.054, 0.150, 1.340, 0.0, 1.520)), 0.027),
    (polygon([(-0.050, 0.130), (0.050, 0.130), (0.118, 0.210), (0.140, 1.090), (0.094, 1.145), (0.062, 1.110), (0.006, 1.230), (-0.050, 1.122), (-0.084, 1.158), (-0.140, 1.066), (-0.118, 0.210)], 0.02), 0.040),
)


def forge(names):
    """Cuts and paints some of them."""
    blades = []
    for name in names:
        form, box, base, tip = FORMS[name]
        blade = Blade(name, box, base, tip)
        form(blade)
        blades.append(blade)
    return blades


def build(out_dir):
    blades = forge(FORMS)
    face = seal("seal")
    canvases = [face, *(c for b in blades for c in b.canvases)]
    places = pack(canvases, SIZE)
    save_picture(canvases, places, SIZE, os.path.join(out_dir, "blades.webp"))
    objects = [assemble(b, places, SIZE) for b in blades]
    for obj in objects:
        scene.bake_ao([obj], distance=0.12, strength=0.7, rays=48, skip=())
    scene.export_glb(os.path.join(out_dir, "blades.glb"), [*objects, *(build_light(b) for b in blades), build_ghosts(GHOSTS), build_seal(face, places, SIZE)])
