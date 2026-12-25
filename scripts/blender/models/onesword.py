"""Quy Tông, the one sword that ten thousand become.

It is forged like the nine flying blades (lib/forge.py) and as large as they are;
the game raises it to the size of a tower. All three spirits of the nine carry it:
the golden turtle bears the steel on its back, the Lạc bird lifts it on its wings,
and the dragon keeps its root. A wheel of small swords turns behind them.
"""

import math
import os

from lib import heads, scene
from lib.forge import Blade, assemble, build_ghosts, build_light, pack, save_picture
from lib.geo import TAU
from lib.paint import teeth
from lib.plates import blunt, both, cut

from .blades import NIGHT, STORM, line, wing

SIZE = 1536

# Where the wheel turns, how wide its rim is, and how far out its swords stand.
HUB, RIM, SPOKES, SPREAD = 0.330, 0.300, 12, 0.362


def one(b):
    # Steel as black as the night, ground bright on both sides; its waist narrows a little before it widens to the shoulders of the point.
    loop = b.steel(both([blunt([(0.060, 0.255), (0.070, 0.290)], 0.008), cut([(0.070, 0.290), (0.102, 0.380)], 0.044),
                         cut(line((0.102, 0.380), (0.086, 0.640), (0.080, 0.900), (0.098, 1.180)), 0.050),
                         cut(line((0.098, 1.180), (0.062, 1.320), (0.000, 1.430)), 0.054)]), 0.0220, NIGHT, seed=21, temper=0.030)
    b.shine(loop, 0.075)
    # A channel of light between two bands of the drums, and birds that fly up the steel towards the point.
    for side in (1, -1):
        b.vein(line((side * 0.030, 0.560), (side * 0.026, 0.760), (side * 0.025, 1.000), (side * 0.026, 1.150), (0.000, 1.330)), 0.0050)
        b.strip(line((side * 0.047, 0.560), (side * 0.042, 0.740), (side * 0.040, 0.930)), 0.014, teeth, 1.0, tone=(0.05, 0.08, 0.12), glow=0.55, flip=side < 0)
    b.birds([(0, 0.720 + 0.110 * i, 90) for i in range(5)], 0.080, glow=1.0)
    b.vein(line((0, 1.170), (0, 1.300)), [0.0070, 0.0015])

    # Hilt: long enough for both hands of a giant.
    b.lacquer(-0.262, 0.112, 0.0270, 0.0235, seed=6)
    with b.apart("sun", (-0.066, -0.066, 0.066, 0.066), density=640) as sun:
        b.medal((0, 0), 0.0610, 0.0320, seed=8)
    b.put(sun, z=-0.300)

    # The bird spreads its wings behind the shell, and looks up along the steel on the side where the turtle does not.
    wing(b, 0.0180, 1.62, -0.036, 0.148)
    wing(b, 0.0180, 1.62, 0.036, 0.148, left=False)
    b.cast(heads.bird(((0.120, -0.226), (0.046, -0.168), (0.004, -0.098), (0.002, -0.040)), (-0.052, 0.186)), x=-0.222, z=0.480, triangles=1300)

    # The turtle, on a foot like that of a drum.
    b.turned(0.094, [(0.030, 0.000), (0.044, 0.022), (0.088, 0.050), (0.108, 0.078)], n=12, old=True)
    with b.apart("turtle", (-0.312, 0.098, 0.290, 0.516), density=520) as beast:
        b.cast(heads.turtle(), x=-0.016, z=0.246, triangles=2300)
        dome = [(-0.038 + 0.158 * math.cos(math.radians(t)), 0.234 + 0.112 * math.sin(math.radians(t))) for t in range(4, 180, 11)]
        b.turtle_shell(dome, 0.0560, seed=6, old=True, at=(-0.038, 0.282))
        b.star((-0.038, 0.282), 0.0400)
    b.put(beast, x=0.030, z=-0.004, size=0.92)

    # The dragon lies over the root of the steel, its antlers on either side of it.
    with b.apart("dragon", (-0.245, 0.390, 0.245, 0.900), density=560) as dragon:
        b.cast(heads.dragon(heads.STAG), z=0.560, triangles=2900)
    b.put(dragon, y=-0.014)

    # The wheel: a rim with a cord round it, and twelve swords that point outwards.
    with b.apart("rim", (-RIM - 0.016, -RIM - 0.016, RIM + 0.016, RIM + 0.016)) as rim:
        b.hoop((0, 0), RIM, 0.0085, n=48, m=5)
    with b.apart("ray", (-0.034, -0.090, 0.034, 0.156)) as ray:
        small = b.steel(both([blunt([(0.013, -0.020), (0.014, 0.000)], 0.004), cut([(0.014, 0.000), (0.0215, 0.022)], 0.010), cut([(0.0215, 0.022), (0.0185, 0.098)], 0.011),
                              cut([(0.0185, 0.098), (0.000, 0.148)], 0.011)]), 0.0075, STORM, seed=23, temper=0.006)
        b.vein(line((0, 0.030), (0, 0.112)), [0.0070, 0.0015])
        b.bronze(both([blunt(line((0.000, -0.082), (0.009, -0.052), (0.010, -0.034), (0.028, -0.022)), 0.004), blunt(line((0.028, -0.022), (0.016, 0.000), (0.000, 0.018)), 0.004)]), 0.0110, border=0.0035, ground=0.30, gold=1.0, old=True)
        b.spots([(0, -0.018)], 0.0055)
    b.float("wheel", (0, 0.0, HUB), (0, 1, 0), spin=0.55, rush=5.0)
    b.put(rim, 0, HUB)
    b.shine([((RIM + 0.012) * math.sin(TAU * k / 40), HUB + (RIM + 0.012) * math.cos(TAU * k / 40)) for k in range(40)][::-1], 0.030)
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
    sword = Blade("one", (-0.390, -0.120, 0.390, 1.445), 0.25, 1.430)
    one(sword)
    places = pack(sword.canvases, SIZE)
    save_picture(sword.canvases, places, SIZE, os.path.join(out_dir, "onesword.webp"))
    body = assemble(sword, places, SIZE)
    scene.bake_ao([body], distance=0.14, strength=0.7, rays=48, skip=())
    scene.export_glb(os.path.join(out_dir, "onesword.glb"), [body, build_light(sword), build_ghosts(((MANY, None),))])
