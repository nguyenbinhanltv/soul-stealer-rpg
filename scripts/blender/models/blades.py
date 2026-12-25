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
from lib.geo import TAU
from lib.paint import comb, plain, rings, teeth, thunder
from lib.plates import blunt, both, cut, mirrored, ribbon, zigzag

SIZE = 2048

MOON = Steel((0.40, 0.49, 0.57), (0.72, 0.80, 0.88), (0.92, 0.97, 1.00))
STORM = Steel((0.34, 0.41, 0.58), (0.64, 0.73, 0.92), (0.90, 0.94, 1.00))
PLUME = Steel((0.46, 0.55, 0.62), (0.80, 0.88, 0.94), (0.95, 0.99, 1.00))

INDIGO, CRIMSON, SOOT, RAYSKIN = "#2b4a6b", "#7c2430", "#2a2c33", "#d9d3c4"


def line(*points):
    return [Vector(p) for p in points]


def polygon(points, bevel, rim=0.5, sharp=()):
    """Straight stretches from corner to corner; those named in `sharp` cut."""
    n = len(points)
    return [(cut if i in sharp else blunt)([points[i], points[(i + 1) % n]], bevel, *(() if i in sharp else (rim,))) for i in range(n)]


# --- Nguyệt Đao, the moon sabre ---------------------------------------------------

def moon_hilt(b, wings, cord=INDIGO):
    b.grip(-0.150, 0.112, 0.0175, 0.0145, cord, RAYSKIN)
    b.turned(-0.150, [(0.004, -0.030), (0.016, -0.024), (0.0225, -0.010), (0.020, 0.004), (0.016, 0.008)])
    b.hoop((0, -0.206), 0.026, 0.0055, n=14, m=5)
    b.silk((0, 0, -0.230), 0.62, 0.042)
    b.bronze(wings, 0.016, border=0.006)


def slash_1(b):
    """Tân Nguyệt, the new moon: a slim crescent, and the pale rim of the dark moon behind it."""
    edge = line((0.030, 0.170), (0.074, 0.300), (0.133, 0.500), (0.164, 0.700), (0.148, 0.880), (0.072, 1.050), (-0.075, 1.150))
    back = line((-0.075, 1.150), (0.004, 1.022), (0.056, 0.860), (0.066, 0.700), (0.040, 0.500), (-0.006, 0.300), (-0.030, 0.170))
    loop = b.steel([cut(edge, 0.036), blunt(back, 0.012, 0.7), blunt([back[-1], edge[0]], 0.006)], 0.0125, MOON, seed=1)
    b.shine(loop)
    b.line(line((-0.004, 0.250), (0.030, 0.400), (0.074, 0.560), (0.092, 0.700), (0.082, 0.850), (0.036, 0.985)), [0.004, 0.009, 0.011, 0.009, 0.003])
    b.moons(line((0.060, 0.420), (0.092, 0.520), (0.114, 0.625), (0.119, 0.735), (0.107, 0.845)), 0.0145, (0.12, 0.32, 0.55, 0.78, 1.0))
    moon_hilt(b, [blunt(line((-0.092, 0.205), (-0.052, 0.137), (0.000, 0.112), (0.056, 0.137), (0.102, 0.205)), 0.010),
                  blunt(line((0.102, 0.205), (0.052, 0.170), (0.000, 0.160), (-0.050, 0.170), (-0.092, 0.205)), 0.010)])
    b.strip(line((-0.060, 0.163), (0.000, 0.136), (0.066, 0.163)), 0.020, teeth)
    b.band(0.182, 0.032, 0.040, 0.020, rings)

    b.float("shade", (0.010, 0, 0.680), (0, 0, 1), bob=0.016, spread=(-0.045, 0, 0.0))
    outer = line((-0.054, 0.340), (0.010, 0.470), (0.040, 0.600), (0.044, 0.710), (0.030, 0.840), (-0.022, 0.975), (-0.098, 1.055))
    inner = line((-0.098, 1.055), (-0.036, 0.950), (0.004, 0.830), (0.013, 0.710), (0.006, 0.600), (-0.018, 0.480), (-0.054, 0.340))
    b.shine(b.jade([cut(outer, 0.014), cut(inner, 0.014)], 0.0065, seed=4, glow=0.32), 0.04)


def slash_2(b):
    """Huyền Nguyệt, the stringed moon: blade and heron hold strings of light between them like a harp."""
    edge = line((0.030, 0.165), (0.122, 0.290), (0.198, 0.460), (0.232, 0.665), (0.206, 0.870), (0.106, 1.065), (-0.075, 1.205))
    inner = line((-0.075, 1.205), (0.022, 1.060), (0.096, 0.905), (0.124, 0.735), (0.112, 0.560), (0.066, 0.400), (0.006, 0.262))
    loop = b.steel([cut(edge, 0.046), cut(inner, 0.016), blunt([inner[-1], line((-0.022, 0.165))[0]], 0.008), blunt([line((-0.022, 0.165))[0], edge[0]], 0.006)], 0.0135, MOON, seed=6, temper=0.032)
    b.shine(loop)
    b.birds([(0.096, 0.352, 66), (0.146, 0.492, 77), (0.172, 0.650, 90), (0.160, 0.808, 104), (0.104, 0.950, 121)], 0.104)

    # The heron: a neck that rises from the guard, a crest, and a bill that ends in the point.
    neck = ribbon([(-0.012, 0.165), (-0.052, 0.330), (-0.066, 0.520), (-0.050, 0.720), (-0.012, 0.880), (0.016, 0.980)], [0.022, 0.017, 0.013, 0.013, 0.017, 0.020])
    b.bronze([blunt([neck[i], neck[(i + 1) % len(neck)]], 0.008, 0.6) for i in range(len(neck))], 0.0145, border=0.0045, gold=0.6)
    b.strip(line((-0.012, 0.185), (-0.052, 0.330), (-0.066, 0.520), (-0.050, 0.720), (-0.016, 0.860)), 0.015, comb, gold=0.6)
    head = line((0.030, 0.940), (0.044, 0.985), (0.030, 1.030), (-0.018, 1.115), (-0.075, 1.205), (-0.040, 1.105), (-0.010, 1.030), (-0.030, 1.005), (-0.086, 0.975), (-0.030, 0.955), (0.000, 0.930))
    b.bronze([blunt([head[i], head[(i + 1) % len(head)]], 0.007, 0.5) for i in range(len(head))], 0.0165, border=0.004, gold=0.8)
    b.spots([(0.013, 0.997)], 0.0072)

    for z, left, right in ((0.360, -0.040, 0.046), (0.470, -0.050, 0.086), (0.580, -0.052, 0.112), (0.690, -0.044, 0.122), (0.800, -0.022, 0.118)):
        b.light([blunt(line((left, z - 0.0045), (right, z + 0.0355)), 0.002, 0.6), blunt(line((right, z + 0.0355), (right, z + 0.0445)), 0.002, 0.6),
                 blunt(line((right, z + 0.0445), (left, z + 0.0045)), 0.002, 0.6), blunt(line((left, z + 0.0045), (left, z - 0.0045)), 0.002, 0.6)], 0.0045)

    moon_hilt(b, [blunt(line((-0.112, 0.222), (-0.070, 0.140), (0.000, 0.108), (0.070, 0.140), (0.128, 0.222)), 0.010),
                  blunt(line((0.128, 0.222), (0.062, 0.182), (0.000, 0.172), (-0.056, 0.182), (-0.112, 0.222)), 0.010)])
    b.strip(line((-0.080, 0.176), (0.000, 0.139), (0.092, 0.176)), 0.026, rings)
    b.silk((0, 0, -0.230), 0.44, 0.030)

    for i, (z, angle, length) in enumerate(((0.300, 48, 0.250), (0.420, 36, 0.275), (0.545, 25, 0.270))):
        root = (-0.092 - 0.006 * i, z)
        b.float(f"feather_{i}", (root[0], 0, root[1]), (0, 1, 0), bob=0.008, spread=(-0.050, 0, 0.012), swing=-0.20 + 0.06 * i)
        b.shine(b.feather(root, angle, length, 0.062, PLUME, seed=20 + i), 0.035)


def slash_3(b):
    """Vọng Nguyệt, the full moon: a drum of bronze that turns in the arms of a great crescent."""
    outer = line((-0.238, 0.500), (-0.176, 0.366), (-0.075, 0.292), (0.040, 0.272), (0.150, 0.328), (0.228, 0.455), (0.264, 0.625), (0.250, 0.805), (0.186, 0.965), (0.060, 1.105), (-0.130, 1.210))
    inner = line((-0.130, 1.210), (0.002, 1.058), (0.092, 0.925), (0.138, 0.775), (0.138, 0.625), (0.096, 0.500), (0.010, 0.425), (-0.090, 0.405), (-0.172, 0.428), (-0.238, 0.500))
    loop = b.steel([cut(outer, 0.050), cut(inner, 0.018)], 0.0145, MOON, seed=11, temper=0.036)
    b.shine(loop, 0.06)
    b.birds([(-0.084, 0.343, 0), (0.052, 0.336, 18), (0.152, 0.404, 52), (0.203, 0.540, 80), (0.208, 0.692, 97), (0.172, 0.842, 114), (0.092, 0.978, 131)], 0.112)
    b.line(line((-0.190, 0.434), (-0.086, 0.396), (0.018, 0.411), (0.106, 0.487), (0.151, 0.618), (0.152, 0.778), (0.103, 0.935), (-0.014, 1.080)), [0.002, 0.005, 0.006, 0.006, 0.002])

    moon_hilt(b, [blunt(line((-0.142, 0.262), (-0.092, 0.156), (0.000, 0.104), (0.092, 0.156), (0.142, 0.262)), 0.012),
                  blunt(line((0.142, 0.262), (0.084, 0.222), (0.044, 0.252), (0.026, 0.312), (0.000, 0.330), (-0.026, 0.312), (-0.044, 0.252), (-0.084, 0.222), (-0.142, 0.262)), 0.012)])
    b.strip(line((-0.110, 0.208), (-0.050, 0.156), (0.000, 0.142), (0.050, 0.156), (0.110, 0.208)), 0.026, rings)
    b.bead((0, 0.232), 0.021, deep=0.9)
    b.silk((0.006, 0, -0.230), 0.50, 0.034)
    b.silk((-0.006, 0, -0.230), 0.34, 0.024)

    b.float("moon", (-0.040, 0, 0.665), (0, 1, 0), spin=0.55, rush=5.0, bob=0.010, spread=(-0.030, 0, 0.030))
    b.drum((-0.040, 0.665), 0.150, 0.011, rays=14, birds=8, glow=0.95, seed=3)
    b.shine([(-0.040 + 0.150 * math.cos(TAU * i / 24), 0.665 + 0.150 * math.sin(TAU * i / 24)) for i in range(24)], 0.045)
    for i, (angle, length) in enumerate(((78, 0.205), (59, 0.262), (40, 0.315), (22, 0.350), (5, 0.365))):
        a = math.radians(angle)
        root = (-0.226 - 0.052 * math.sin(a), 0.520 + 0.030 * i + 0.030 * math.cos(a))
        b.float(f"feather_{i}", (root[0], 0, root[1]), (0, 1, 0), bob=0.007, spread=(-0.055 * math.sin(a) - 0.012, 0, 0.030 * math.cos(a)), swing=-0.16 + 0.05 * i)
        b.shine(b.feather(root, angle, length, 0.070, PLUME, seed=30 + i), 0.035)


# --- Kinh Lôi, the thunder sword ----------------------------------------------------

def thunder_hilt(b, cord=SOOT):
    b.grip(-0.160, 0.100, 0.0165, 0.0140, cord, RAYSKIN, turns=8)
    b.turned(-0.160, [(0.003, -0.050), (0.013, -0.042), (0.024, -0.024), (0.026, -0.010), (0.017, 0.002), (0.015, 0.008)])


def straight(half, z0, z1, point, tip):
    """The right half of a two-edged sword, and where its edge runs."""
    return [blunt([(0.62 * half, z0), (0.66 * half, z0 + 0.030)], 0.006), cut([(0.66 * half, z0 + 0.030), (half, z0 + 0.070)], half * 0.5),
            cut([(half, z0 + 0.070), (0.88 * half, (z0 + z1) / 2), (0.90 * half, z1)], half * 0.62), cut([(0.90 * half, z1), (0.62 * half, (z1 + tip) / 2 + 0.01), (point, tip)], half * 0.62)]


def pierce_1(b):
    """Thất Tinh, the seven stars: a slender sword with the Dipper in its steel, and a ring that never lies still."""
    loop = b.steel(both(straight(0.041, 0.150, 1.360, 0.0, 1.500)), 0.0115, STORM, seed=2, temper=0.013)
    b.shine(loop)
    dipper = line((0.000, 0.350), (0.007, 0.492), (-0.004, 0.634), (0.003, 0.776), (-0.012, 0.918), (0.011, 1.020), (0.000, 1.170))
    b.vein(dipper, 0.0042)
    b.spots(dipper, 0.0098)
    b.vein(line((0, 1.215), (0, 1.420)), [0.0050, 0.0012])

    thunder_hilt(b)
    # A cloud on either side of the root.
    b.bronze(both([blunt(line((0.000, 0.098), (0.036, 0.106), (0.074, 0.126)), 0.009), blunt(line((0.074, 0.126), (0.098, 0.156), (0.088, 0.192), (0.060, 0.186), (0.062, 0.164)), 0.009),
                   blunt(line((0.062, 0.164), (0.040, 0.158), (0.030, 0.178), (0.000, 0.202)), 0.009)]), 0.017, border=0.0055, gold=0.4)
    b.strip(line((-0.052, 0.134), (0.000, 0.124), (0.052, 0.134)), 0.019, thunder)
    b.spots([(0, 0.164)], 0.0085)
    b.silk((0, 0, -0.205), 0.70, 0.036)

    with b.apart("ring", (-0.115, -0.115, 0.115, 0.115)) as ring:
        b.hoop((0, 0), 0.090, 0.0068, n=22, m=5)
        for i in range(3):
            a = TAU * i / 3
            b.bead((0.090 * math.cos(a), 0.090 * math.sin(a)), 0.0145, glow=0.8, n=7)
    b.float("ring", (0, 0, 0.330), (0, 0, 1), spin=1.5, rush=9.0, bob=0.030, spread=(0, 0, 0.130))
    b.put(ring, z=0.330, turn=(64, 0, 0))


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

    b.lacquer(-0.122, 0.128, 0.0290, 0.0250, seed=4)
    with b.apart("sun", (-0.066, -0.066, 0.066, 0.066), density=700) as sun:
        b.medal((0, 0), 0.0610, 0.0300, seed=8)
    b.put(sun, z=-0.172)
    for y, turn in ((-0.022, 0), (0.022, 180)):
        b.put(sun, z=0.186, y=y, turn=(0, 0, turn))

    # A guard like two axes, and the head of the dragon in front of it.
    with b.apart("guard", (-0.285, 0.165, 0.285, 0.665), density=640) as guard:
        axe = [blunt(line((0.000, 0.182), (0.074, 0.200), (0.122, 0.222), (0.174, 0.186)), 0.010), blunt(line((0.174, 0.186), (0.226, 0.226), (0.256, 0.276), (0.270, 0.334)), 0.013, 0.25),
               blunt(line((0.270, 0.334), (0.200, 0.306), (0.120, 0.304), (0.000, 0.330)), 0.010)]
        b.bronze(both(axe), 0.021, border=0.0085, ground=0.30, gold=1.0, old=True)
        for side in (1, -1):
            b.birds([(side * 0.206, 0.262, 14 if side > 0 else 166), (side * 0.140, 0.262, 6 if side > 0 else 174)], 0.074, flip=side < 0)
        b.cast(heads.dragon(), z=0.392, triangles=4400)
    b.put(guard)
    b.silk((0, 0, -0.236), 0.86, 0.046)
    b.silk((0, 0, -0.236), 0.60, 0.034)

    # Drawn in light alone, they point where the blade does.
    with b.apart("attendant", (-0.062, -0.275, 0.062, 0.285)) as attendant:
        shape = both([blunt(line((0.000, -0.262), (0.016, -0.256), (0.016, -0.232), (0.0085, -0.222)), 0.004), blunt([(0.0085, -0.222), (0.0085, -0.150)], 0.004), blunt(line((0.0085, -0.150), (0.036, -0.156), (0.056, -0.136)), 0.004),
                      blunt(line((0.056, -0.136), (0.040, -0.118), (0.0205, -0.112)), 0.004), cut([(0.0205, -0.112), (0.0185, 0.170)], 0.010), cut([(0.0185, 0.170), (0.0, 0.272)], 0.010)])
        small = b.ghost(shape, 0.0075, [(0, -0.150), (0, 0.250)])
    for side in (1, -1):
        b.float(f"sword_{'r' if side > 0 else 'l'}", (side * 0.196, 0, 0.790), (0, 0, 1), rush=10.0 * side, bob=0.022, spread=(side * 0.060, 0, -0.050))
        b.put(attendant, side * 0.196, 0.790)
        b.shine([(side * 0.196 + p.x, 0.790 + p.y) for p in small], 0.040)


def pierce_3(b):
    """Thiên Cổ, the drums of heaven: lightning splits the blade, and the thunder god's drums wheel round its root."""
    core = [(0.000, 0.250), (0.010, 0.420), (-0.013, 0.520), (0.013, 0.660), (-0.010, 0.780), (0.012, 0.920), (-0.009, 1.030), (0.008, 1.170), (-0.004, 1.290), (0.003, 1.420), (0.000, 1.552)]
    widths = [0.012, 0.016, 0.018, 0.019, 0.018, 0.017, 0.015, 0.013, 0.010, 0.006, 0.0015]
    gap = zigzag(core, [w + 0.0045 for w in widths])
    n = len(core)
    right, left = gap[:n], gap[n:][::-1]
    # Everything to the right of the lightning, then everything to its left.
    halves = ([cut([(0.058, 0.300), (0.070, 0.420)], 0.030), cut([(0.070, 0.420), (0.061, 0.800), (0.060, 1.330)], 0.038), cut([(0.060, 1.330), (0.040, 1.460), (0.002, 1.560)], 0.034)],
              [cut([(-0.002, 1.560), (-0.040, 1.460), (-0.060, 1.330)], 0.034), cut([(-0.060, 1.330), (-0.061, 0.800), (-0.070, 0.420)], 0.038), cut([(-0.070, 0.420), (-0.058, 0.300)], 0.030)])
    ends = [Vector(p) for p in ((0.058, 0.300), (0.030, 0.220), (0.014, 0.220))], [Vector(p) for p in ((-0.014, 0.220), (-0.030, 0.220), (-0.058, 0.300))]
    down = [right[i] for i in range(n - 2, 0, -1)]
    b.steel([*halves[0], blunt([halves[0][-1].points[-1], down[0]], 0.006), *(blunt([p, q], 0.007, 0.6) for p, q in zip(down, down[1:])), blunt([down[-1], ends[0][2]], 0.007), blunt([ends[0][2], ends[0][1]], 0.006), blunt([ends[0][1], ends[0][0]], 0.006)], 0.0145, STORM, seed=12, temper=0.018)
    up = [left[i] for i in range(1, n - 1)]
    b.steel([*halves[1], blunt([ends[1][2], ends[1][1]], 0.006), blunt([ends[1][1], ends[1][0]], 0.006), blunt([ends[1][0], up[0]], 0.007), *(blunt([p, q], 0.007, 0.6) for p, q in zip(up, up[1:])), blunt([up[-1], halves[1][0].points[0]], 0.006)], 0.0145, STORM, seed=13, temper=0.018)
    b.shine([*(Vector(p) for s in (halves[0][0], halves[0][1], halves[0][2]) for p in s.points[:-1]), Vector((0, 1.575)), *(Vector(p) for s in halves[1] for p in s.points[1:]), Vector((0, 0.260))], 0.06)
    bolt = zigzag(core, widths)
    b.light([cut([bolt[i], bolt[(i + 1) % len(bolt)]], 0.006) for i in range(len(bolt))], 0.0075)

    thunder_hilt(b, CRIMSON)
    b.bronze(both([blunt(line((0.000, 0.092), (0.042, 0.104), (0.066, 0.136)), 0.010), blunt(line((0.066, 0.136), (0.128, 0.142)), 0.007), blunt(line((0.128, 0.142), (0.088, 0.186)), 0.007),
                   blunt(line((0.088, 0.186), (0.132, 0.214)), 0.007), blunt(line((0.132, 0.214), (0.084, 0.240), (0.074, 0.330)), 0.008), blunt(line((0.074, 0.330), (0.046, 0.272), (0.020, 0.262)), 0.007),
                   blunt([(0.020, 0.262), (0.000, 0.286)], 0.007)]), 0.027, border=0.0055, gold=0.7)
    b.strip(line((-0.068, 0.170), (0.000, 0.136), (0.068, 0.170)), 0.024, thunder, gold=0.6)
    b.bead((0, 0.214), 0.0235, glow=0.9, deep=1.2)
    for side in (1, -1):
        b.spots([(side * 0.047, 0.228)], 0.0080)
        b.strip(line((side * 0.028, 0.224), (side * 0.050, 0.248), (side * 0.078, 0.238)), 0.0110, plain, 2.2, gold=0.9)
    b.silk((0.005, 0, -0.212), 0.78, 0.042)
    b.silk((-0.005, 0, -0.212), 0.56, 0.032)
    b.silk((0, 0, -0.212), 0.38, 0.024)

    with b.apart("drum", (-0.056, -0.056, 0.056, 0.056)) as drum:
        b.drum((0, 0), 0.050, 0.016, rays=8, birds=0, glow=1.0, n=14, seed=8)
    b.float("drums", (0, 0.045, 0.330), (0, 1, 0), spin=-0.7, rush=-7.0, spread=(0, 0, 0.0))
    for i in range(8):
        a = TAU * i / 8
        b.put(drum, 0.222 * math.sin(a), 0.330 + 0.222 * math.cos(a), 0.045, turn=(0, 360 * i / 8, 0))
        b.shine([(0.222 * math.sin(a) + 0.050 * math.cos(TAU * k / 12), 0.330 + 0.222 * math.cos(a) + 0.050 * math.sin(TAU * k / 12)) for k in range(12)], 0.026)
    with b.apart("wire", (-0.232, -0.232, 0.232, 0.232)) as wire:
        b.hoop((0, 0), 0.222, 0.0046, n=32, m=4)
    b.put(wire, 0, 0.330, 0.045)

    with b.apart("wing", (-0.04, -0.36, 0.04, 0.36)) as wing:
        small = b.steel(both(straight(0.027, -0.270, 0.210, 0.0, 0.345)), 0.0085, STORM, seed=15, temper=0.009)
        b.vein(line((0, -0.130), (0, 0.250)), [0.0065, 0.0015])
        b.bronze(both([blunt(line((0.000, -0.352), (0.012, -0.310), (0.012, -0.278), (0.034, -0.260)), 0.005), blunt(line((0.034, -0.260), (0.020, -0.244), (0.000, -0.216)), 0.005)]), 0.0115, border=0.004, gold=0.6)
        b.spots([(0, -0.262)], 0.0060)
    for i, (x, z) in enumerate(((0.128, 0.930), (-0.128, 0.930), (0.206, 0.780), (-0.206, 0.780))):
        side = 1 if x > 0 else -1
        b.float(f"sword_{i}", (x, 0, z), (0, 0, 1), rush=10.0 * side, bob=0.022, spread=(side * 0.060, 0, -0.040))
        b.put(wing, x, z)
        b.shine([(x + p.x, z + p.y) for p in small], 0.038)


# --- Phá Sơn, the mountain breaker -----------------------------------------------------

def mountain_hilt(b, cord=CRIMSON):
    b.grip(-0.165, 0.098, 0.0205, 0.0175, cord, RAYSKIN, turns=6)
    b.turned(-0.165, [(0.006, -0.052), (0.024, -0.040), (0.036, -0.022), (0.034, -0.006), (0.020, 0.004), (0.018, 0.010)])


def crush_1(b):
    """Trọng Kiếm, the heavy sword: no edge, no point; the piece that broke off never left it."""
    crack = [(0.128, 0.962), (0.078, 0.915), (0.040, 0.948), (-0.012, 0.872), (-0.052, 0.905), (-0.126, 0.838)]
    b.iron([blunt([(-0.060, 0.150), (0.060, 0.150)], 0.008), blunt([(0.060, 0.150), (0.106, 0.200)], 0.014, 0.4), cut([(0.106, 0.200), (0.116, 0.560), (0.128, 0.962)], 0.030),
            *(blunt([p, q], 0.010, 0.6) for p, q in zip(crack, crack[1:])), cut([(-0.126, 0.838), (-0.116, 0.560), (-0.106, 0.200)], 0.030), blunt([(-0.106, 0.200), (-0.060, 0.150)], 0.014, 0.4)], 0.021, seed=3)
    b.shine(line((0.106, 0.200), (0.116, 0.560), (0.128, 0.962), (0.0, 0.93), (-0.126, 0.838), (-0.116, 0.560), (-0.106, 0.200)))
    b.vein(line((0.030, 0.925), (0.004, 0.800), (0.026, 0.725), (-0.014, 0.640), (0.010, 0.540), (-0.004, 0.455)), [0.010, 0.013, 0.010, 0.011, 0.008, 0.002])
    b.vein(line((0.022, 0.735), (0.060, 0.690), (0.068, 0.640)), [0.008, 0.006, 0.001])
    b.vein(line((-0.012, 0.648), (-0.054, 0.690), (-0.062, 0.742)), [0.008, 0.006, 0.001])
    for z, half in ((0.335, 0.119), (0.560, 0.125)):
        b.bronze([blunt([(-half, z - 0.027), (half, z - 0.027)], 0.006, 0.7), blunt([(half, z - 0.027), (half, z + 0.027)], 0.006, 0.7), blunt([(half, z + 0.027), (-half, z + 0.027)], 0.006, 0.7), blunt([(-half, z + 0.027), (-half, z - 0.027)], 0.006, 0.7)], 0.0265, border=0.005)
        b.strip([(-half + 0.006, z), (half - 0.006, z)], 0.036, rings if z < 0.5 else teeth, 1.6)

    mountain_hilt(b)
    shell = [blunt(line((0.000, 0.086), (0.072, 0.098), (0.128, 0.140)), 0.012, 0.3), blunt(line((0.128, 0.140), (0.134, 0.186), (0.096, 0.216)), 0.012, 0.3), blunt(line((0.096, 0.216), (0.040, 0.226), (0.000, 0.228)), 0.012, 0.3)]
    loop = b.bronze(both(shell), 0.034, border=0.007, gold=0.5)
    b.turtle_shell(loop, 0.0265, seed=2)
    b.silk((0, 0, -0.216), 0.52, 0.052)

    b.float("point", (0, 0, 1.050), (0, 1, 0), bob=0.012, spread=(0.012, 0, 0.055), swing=0.05)
    up = 0.022
    top = [(0.129, 0.962 + up), (0.134, 1.085), (0.092, 1.140), (0.062, 1.108), (0.006, 1.215), (-0.050, 1.120), (-0.082, 1.152), (-0.131, 1.060), (-0.127, 0.838 + up)]
    edge = [cut([p, q], 0.030) for p, q in zip(top, top[1:])]
    b.shine(b.iron([*edge, *(blunt([(x0, z0 + up), (x1, z1 + up)], 0.010, 0.6) for (x0, z0), (x1, z1) in zip(crack[::-1], crack[-2::-1]))], 0.021, seed=4))
    b.vein(line((0.030, 0.968), (0.012, 1.030), (0.030, 1.075)), [0.010, 0.008, 0.001])


def crush_2(b):
    """Liệt Sơn, the cleft mountain: three blocks that light alone holds together, and rings that sing along its back."""
    # On a sheet of its own, for it shows wherever the blocks move apart.
    with b.apart("core", (-0.04, 0.24, 0.04, 1.19)) as core:
        b.light(both([cut([(0.000, 0.250), (0.030, 0.300)], 0.012), cut([(0.030, 0.300), (0.027, 1.100)], 0.016), cut([(0.027, 1.100), (0.000, 1.180)], 0.012)]), 0.013)
    b.put(core)

    def block(points, sharp, seed):
        """A block of iron in a frame of bronze along its back."""
        loop = b.iron(polygon(points, 0.024, 0.45, sharp), 0.024, seed=seed)
        b.shine(loop)

    block([(-0.062, 0.160), (0.062, 0.160), (0.122, 0.225), (0.136, 0.520), (-0.110, 0.425), (-0.104, 0.225)], (2,), 6)
    b.framed(line((-0.080, 0.372), (0.108, 0.444)), 0.052, teeth)
    b.birds([(0.026, 0.292, 12)], 0.150)

    mountain_hilt(b, SOOT)
    wings = [blunt(line((0.000, 0.084), (0.066, 0.096), (0.108, 0.128)), 0.011, 0.35), blunt(line((0.108, 0.128), (0.166, 0.150)), 0.008), blunt(line((0.166, 0.150), (0.150, 0.198), (0.104, 0.206)), 0.010),
             blunt(line((0.104, 0.206), (0.050, 0.214), (0.000, 0.240)), 0.011, 0.35)]
    loop = b.bronze(both(wings), 0.036, border=0.0065, gold=0.5)
    b.turtle_shell([p * 0.92 + Vector((0, 0.013)) for p in loop], 0.0260, seed=5)
    b.silk((0.006, 0, -0.216), 0.56, 0.054)
    b.silk((-0.006, 0, -0.216), 0.38, 0.036)

    b.float("middle", (0, 0, 0.640), (0, 1, 0), bob=0.010, spread=(0.010, 0, 0.045), swing=0.045)
    block([(-0.112, 0.458), (0.138, 0.554), (0.148, 0.850), (-0.120, 0.748)], (1,), 8)
    b.framed(line((-0.088, 0.520), (0.112, 0.596)), 0.050, rings)
    b.framed(line((-0.094, 0.706), (0.120, 0.788)), 0.050, comb)
    b.vein(line((0.020, 0.628), (0.034, 0.668), (0.012, 0.698), (0.028, 0.740)), [0.012, 0.010, 0.010, 0.004])

    b.float("summit", (0, 0, 0.980), (0, 1, 0), bob=0.014, spread=(-0.008, 0, 0.100), swing=-0.05)
    block([(-0.122, 0.782), (0.150, 0.885), (0.158, 1.130), (0.106, 1.185), (0.080, 1.150), (0.012, 1.245), (-0.040, 1.130), (-0.086, 1.165), (-0.128, 1.060)], (1, 2, 3, 4, 5, 6), 9)
    b.framed(line((-0.096, 0.846), (0.122, 0.930)), 0.050, teeth)
    b.birds([(0.020, 1.020, 24)], 0.165)

    with b.apart("ring", (-0.055, -0.055, 0.055, 0.055)) as ring:
        b.hoop((0, 0), 0.040, 0.0085, n=14, m=5)
    for i, z in enumerate((0.300, 0.610, 0.930)):
        b.float(f"ring_{i}", (-0.120 - 0.004 * i, 0, z), (0, 0, 1), spin=0.9 - 0.7 * i, rush=8.0, bob=0.008, spread=(-0.030, 0, 0.0))
        b.put(ring, -0.135 - 0.004 * i, z, turn=(0, 0, 24))


def crush_3(b):
    """Trấn Nhạc, the weight of the peaks: limestone towers round a shaft of light, on the back of the golden turtle."""
    with b.apart("core", (-0.04, 0.32, 0.04, 1.22)) as core:
        b.light(both([cut([(0.000, 0.330), (0.030, 0.400)], 0.014), cut([(0.030, 0.400), (0.026, 1.100)], 0.018), cut([(0.026, 1.100), (0.000, 1.210)], 0.014)]), 0.015)
    b.put(core)
    mountain_hilt(b, INDIGO)

    # The turtle from above: flippers and tail, a shell of thirteen plates, and a head that looks up at the mountain.
    fore = [blunt(line((0.070, 0.290), (0.150, 0.318), (0.212, 0.392)), 0.010, 0.4), blunt(line((0.212, 0.392), (0.222, 0.310), (0.170, 0.240), (0.090, 0.224)), 0.010, 0.4), blunt(line((0.090, 0.224), (0.070, 0.290)), 0.010, 0.4)]
    hind = [blunt(line((0.080, 0.180), (0.056, 0.128)), 0.010, 0.4), blunt(line((0.056, 0.128), (0.112, 0.088), (0.172, 0.092)), 0.010, 0.4), blunt(line((0.172, 0.092), (0.140, 0.150), (0.080, 0.180)), 0.010, 0.4)]
    for limb in (fore[::-1], hind):
        limb = [s._replace(points=list(reversed(s.points))) for s in limb] if limb[0] is fore[-1] else limb
        b.bronze(limb, 0.016, border=0.006, gold=0.9)
        b.bronze(mirrored(limb), 0.016, border=0.006, gold=0.9)
    b.bronze(both([blunt(line((0.000, 0.300), (0.034, 0.312), (0.046, 0.352)), 0.012, 0.4), blunt(line((0.046, 0.352), (0.036, 0.398), (0.000, 0.418)), 0.012, 0.4)]), 0.030, border=0.006, gold=0.9)
    b.spots([(0.027, 0.372), (-0.027, 0.372)], 0.0072)
    shell = b.bronze(both([blunt(line((0.000, 0.078), (0.074, 0.100), (0.124, 0.162)), 0.018, 0.25), blunt(line((0.124, 0.162), (0.132, 0.226), (0.100, 0.292)), 0.018, 0.25), blunt(line((0.100, 0.292), (0.056, 0.326), (0.000, 0.334)), 0.018, 0.25)]), 0.040, border=0.008, gold=0.9)
    b.turtle_shell([p * 0.93 + Vector((0, 0.0145)) for p in shell], 0.0420, seed=6, glow=0.9)
    b.shine(shell, 0.05)
    b.silk((0.008, 0, -0.216), 0.60, 0.056)
    b.silk((-0.008, 0, -0.216), 0.44, 0.042)

    towers = {
        "west": ([(-0.036, 0.444), (-0.036, 0.752), (-0.078, 0.812), (-0.112, 0.744), (-0.150, 0.770), (-0.196, 0.640), (-0.206, 0.520), (-0.150, 0.452)], (-0.055, 0, -0.020), 0.06),
        "east": ([(0.036, 0.444), (0.164, 0.466), (0.226, 0.560), (0.212, 0.690), (0.168, 0.742), (0.132, 0.692), (0.092, 0.716), (0.036, 0.640)], (0.060, 0, -0.010), -0.06),
        "south": ([(0.036, 0.672), (0.090, 0.748), (0.132, 0.726), (0.166, 0.776), (0.182, 0.900), (0.140, 1.010), (0.112, 0.985), (0.076, 1.074), (0.036, 1.060)], (0.050, 0, 0.040), 0.05),
        "north": ([(-0.036, 0.786), (-0.036, 1.082), (-0.068, 1.130), (-0.096, 1.030), (-0.128, 1.052), (-0.160, 0.930), (-0.152, 0.812), (-0.110, 0.790), (-0.080, 0.848)], (-0.050, 0, 0.040), -0.05),
        "peak": ([(0.036, 1.092), (0.082, 1.104), (0.074, 1.168), (0.040, 1.190), (0.004, 1.290), (-0.030, 1.196), (-0.066, 1.178), (-0.070, 1.160), (-0.036, 1.112)], (0.0, 0, 0.085), 0.0),
    }
    for i, (name, (points, spread, swing)) in enumerate(towers.items()):
        middle = sum((Vector(p) for p in points), Vector((0, 0))) / len(points)
        b.float(name, (middle.x, 0, middle.y), (0, 1, 0), bob=0.012, spread=spread, swing=swing)
        n = len(points)
        inside = tuple(k for k in range(n) if abs(points[k][0]) < 0.037 and abs(points[(k + 1) % n][0]) < 0.037)
        loop = b.iron(polygon(points, 0.022, 0.5, tuple(k for k in range(n) if k not in inside)), 0.030, seed=40 + i, low="#3a444f", high="#93a3b2")
        b.shine(loop, 0.055)
    for name, path, width in (("west", ((-0.040, 0.560), (-0.096, 0.590), (-0.120, 0.660), (-0.176, 0.690)), (0.011, 0.010, 0.008, 0.001)), ("east", ((0.040, 0.530), (0.100, 0.560), (0.128, 0.620), (0.190, 0.640)), (0.011, 0.010, 0.008, 0.001)),
                              ("south", ((0.040, 0.880), (0.086, 0.900), (0.110, 0.850), (0.160, 0.856)), (0.011, 0.009, 0.007, 0.001)), ("north", ((-0.040, 0.950), (-0.086, 0.930), (-0.104, 0.880), (-0.144, 0.890)), (0.011, 0.009, 0.007, 0.001))):
        b.vein(line(*path), list(width))

    with b.apart("rock", (-0.045, -0.045, 0.045, 0.045)) as splinter:
        b.pebble((0.034, 0.026, 0.042), 5)
    for i, (z, radius, size, start) in enumerate(((0.560, 0.270, 1.0, 20), (0.700, 0.255, 0.7, 150), (0.860, 0.235, 0.9, 265), (1.020, 0.205, 0.65, 70))):
        a = math.radians(start)
        b.float(f"rock_{i}", (0, 0, z), (0, 0, 1), spin=0.8 - 0.1 * i, rush=9.0, bob=0.022, spread=(0, 0, 0.030 * i))
        b.put(splinter, radius * math.cos(a), z, radius * math.sin(a), turn=(40 * i, 25, 70 * i), size=size)


# --- Build ----------------------------------------------------------------------------

# The window each picture shows, and where the edge begins and ends.
FORMS = {
    "slash_1": (slash_1, (-0.125, -0.250, 0.190, 1.175), 0.19, 1.150),
    "slash_2": (slash_2, (-0.345, -0.250, 0.255, 1.225), 0.20, 1.205),
    "slash_3": (slash_3, (-0.535, -0.250, 0.290, 1.230), 0.20, 1.210),
    "pierce_1": (pierce_1, (-0.115, -0.225, 0.115, 1.520), 0.32, 1.500),
    "pierce_2": (pierce_2, (-0.084, -0.130, 0.084, 1.550), 0.42, 1.530),
    "pierce_3": (pierce_3, (-0.150, -0.225, 0.150, 1.580), 0.22, 1.560),
    "crush_1": (crush_1, (-0.155, -0.230, 0.155, 1.235), 0.20, 1.215),
    "crush_2": (crush_2, (-0.185, -0.230, 0.185, 1.265), 0.20, 1.245),
    "crush_3": (crush_3, (-0.240, -0.230, 0.240, 1.310), 0.20, 1.290),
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
