"""Quy Tông, the one sword that ten thousand become.

It is forged like the nine flying blades (lib/forge.py) and as large as they are;
the game raises it to the size of a tower. A wheel of small swords turns behind
its guard, the sun of a bronze drum burns at its root, and birds fly up the
steel towards the point.
"""

import math
import os

from lib import scene
from lib.forge import Blade, Steel, assemble, build_ghosts, build_light, pack, save_picture
from lib.geo import TAU
from lib.paint import comb, plain, rings, rope, teeth
from lib.plates import blunt, both, cut

from .blades import RAYSKIN, line

SIZE = 1024

DAWN = Steel((0.40, 0.50, 0.60), (0.76, 0.86, 0.95), (0.95, 0.99, 1.00))
CORD = "#1f3a4d"

# Where the wheel turns, and how far out its swords stand.
HUB, SPOKES, SPREAD = 0.262, 12, 0.300


def one(b):
    # Broad steel whose waist narrows a little before it widens to the shoulders of the point.
    loop = b.steel(both([blunt([(0.060, 0.215), (0.066, 0.250)], 0.008), cut([(0.066, 0.250), (0.094, 0.330)], 0.040),
                         cut(line((0.094, 0.330), (0.080, 0.620), (0.076, 0.900), (0.090, 1.180)), 0.046),
                         cut(line((0.090, 1.180), (0.058, 1.320), (0.000, 1.430)), 0.050)]), 0.021, DAWN, seed=21, temper=0.020)
    b.shine(loop, 0.075)
    # A channel of light, and on either side of it a band of the drums.
    for side in (1, -1):
        b.vein(line((side * 0.030, 0.430), (side * 0.026, 0.700), (side * 0.025, 1.000), (side * 0.026, 1.150), (0.000, 1.330)), 0.0050)
        b.strip(line((side * 0.047, 0.440), (side * 0.041, 0.700), (side * 0.039, 0.930)), 0.015, teeth, 1.0, tone=(0.05, 0.08, 0.12), glow=0.55, flip=side < 0)
    b.birds([(0, 0.500 + 0.118 * i, 90) for i in range(6)], 0.080, glow=1.0)
    b.vein(line((0, 1.170), (0, 1.300)), [0.0070, 0.0015])

    # Hilt: long enough for both hands of a giant.
    b.grip(-0.235, 0.104, 0.0230, 0.0195, CORD, RAYSKIN, turns=11, rows=8)
    b.turned(-0.235, [(0.006, -0.078), (0.022, -0.068), (0.040, -0.044), (0.043, -0.026), (0.030, -0.008), (0.024, 0.006), (0.021, 0.014)], n=12)
    b.band(-0.066, 0.026, 0.0285, 0.0245, rope)
    b.band(0.092, 0.030, 0.0330, 0.0270, comb)

    # The guard: two birds that part, each with a wing swept up along the steel.
    b.bronze(both([blunt(line((0.000, 0.108), (0.060, 0.112), (0.118, 0.092)), 0.012), blunt(line((0.118, 0.092), (0.188, 0.070)), 0.008),
                   blunt(line((0.188, 0.070), (0.150, 0.118), (0.146, 0.150)), 0.008), blunt(line((0.146, 0.150), (0.182, 0.214), (0.190, 0.318)), 0.010),
                   blunt(line((0.190, 0.318), (0.146, 0.262)), 0.008), blunt(line((0.146, 0.262), (0.140, 0.352)), 0.008), blunt(line((0.140, 0.352), (0.106, 0.276), (0.066, 0.238)), 0.010),
                   blunt([(0.066, 0.238), (0.000, 0.300)], 0.010)]), 0.036, border=0.0070, gold=0.8)
    for side in (1, -1):
        b.spots([(side * 0.122, 0.112)], 0.0082)
        b.strip(line((side * 0.092, 0.150), (side * 0.132, 0.196), (side * 0.160, 0.262)), 0.016, comb, gold=0.8)
        b.strip(line((side * 0.080, 0.182), (side * 0.108, 0.216), (side * 0.128, 0.290)), 0.014, rings, gold=0.8)
    with b.apart("sun", (-0.076, -0.076, 0.076, 0.076)) as sun:
        b.drum((0, 0), 0.070, 0.016, rays=12, birds=0, glow=1.0, n=24, seed=5)
    for face in (0, 180):
        b.put(sun, 0, 0.196, 0.030 if face else -0.030, turn=(0, 0, face))

    # The wheel: a rim with a cord round it, and twelve swords that point outwards.
    with b.apart("rim", (-0.262, -0.262, 0.262, 0.262)) as rim:
        b.hoop((0, 0), 0.246, 0.0085, n=48, m=5)
    with b.apart("ray", (-0.034, -0.090, 0.034, 0.156)) as ray:
        small = b.steel(both([blunt([(0.013, -0.020), (0.014, 0.000)], 0.004), cut([(0.014, 0.000), (0.0215, 0.022)], 0.010), cut([(0.0215, 0.022), (0.0185, 0.098)], 0.011),
                              cut([(0.0185, 0.098), (0.000, 0.148)], 0.011)]), 0.0075, DAWN, seed=23, temper=0.006)
        b.vein(line((0, 0.030), (0, 0.112)), [0.0070, 0.0015])
        b.bronze(both([blunt(line((0.000, -0.082), (0.009, -0.052), (0.010, -0.034), (0.028, -0.022)), 0.004), blunt(line((0.028, -0.022), (0.016, 0.000), (0.000, 0.018)), 0.004)]), 0.0110, border=0.0035, gold=0.8)
        b.spots([(0, -0.018)], 0.0055)
    b.float("wheel", (0, 0.0, HUB), (0, 1, 0), spin=0.55, rush=5.0)
    b.put(rim, 0, HUB)
    b.shine([(0.258 * math.sin(TAU * k / 40), HUB + 0.258 * math.cos(TAU * k / 40)) for k in range(40)][::-1], 0.030)
    for i in range(SPOKES):
        a = TAU * (i + 0.5) / SPOKES
        s, c = math.sin(a), math.cos(a)
        b.put(ray, SPREAD * s, HUB + SPREAD * c, turn=(0, math.degrees(a), 0))
        b.shine([(SPREAD * s + p.x * c + p.y * s, HUB + SPREAD * c - p.x * s + p.y * c) for p in small], 0.034)


# One of the ten thousand, in light alone.
MANY = both([blunt([(0.000, -0.225), (0.030, -0.195), (0.019, -0.160)], 0.012), blunt([(0.019, -0.160), (0.019, 0.055)], 0.012),
             blunt([(0.019, 0.055), (0.115, 0.030)], 0.014), blunt([(0.115, 0.030), (0.108, 0.080)], 0.014), blunt([(0.108, 0.080), (0.034, 0.125)], 0.014),
             cut([(0.034, 0.125), (0.052, 0.200)], 0.022), cut([(0.052, 0.200), (0.047, 1.270)], 0.025), cut([(0.047, 1.270), (0.000, 1.460)], 0.025)])


def build(out_dir):
    sword = Blade("one", (-0.205, -0.325, 0.205, 1.445), 0.25, 1.430)
    one(sword)
    places = pack(sword.canvases, SIZE)
    save_picture(sword.canvases, places, SIZE, os.path.join(out_dir, "onesword.webp"))
    body = assemble(sword, places, SIZE)
    scene.bake_ao([body], distance=0.14, strength=0.7, rays=48, skip=())
    scene.export_glb(os.path.join(out_dir, "onesword.glb"), [body, build_light(sword), build_ghosts(((MANY, None),))])
