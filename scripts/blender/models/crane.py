"""Spirit Crane: a red-crowned crane that was painted once, and flew out of the picture.

It never lands, so it is modelled in flight: wings spread, neck stretched, legs trailing.
The game looks down on it from above, which is why the backs of its wings carry the
pattern: white like paper, with ink along the inner half, and quills that glow.
"""

import math
import os
import random

from mathutils import Vector

from lib import rig, scene
from lib.geo import Geo, loft, mix, place, ring, scale_color, speckle, sphere, srgb, tube
from models.husk import SwayClip, add_strip, bend_shading, smooth, strip

WHITE = srgb("#fffcf4")
SHADE = srgb("#d3d6d8")
INK = srgb("#15161c")
CROWN = srgb("#c02a26")
BEAK = srgb("#6f6a4c")
LEG = srgb("#22242a")
GLOW = (1.0, 1.0, 1.0)

# The front edge of the left wing, seen from above: shoulder, elbow, wrist, last joint.
SHOULDER, ELBOW, WRIST, TIP = (Vector(p) for p in ((0.07, -0.13, 0.07), (0.40, -0.25, 0.10), (0.80, -0.15, 0.10), (1.02, -0.01, 0.09)))
NECK = [Vector(p) for p in ((0, -0.24, 0.03), (0, -0.40, 0.075), (0, -0.56, 0.085), (0, -0.72, 0.07), (0, -0.86, 0.065))]


def edge(u):
    """Point on the front edge of the left wing, u from the shoulder (0) to the last joint (1)."""
    joints = (SHOULDER, ELBOW, WRIST, TIP)
    lengths = [(b - a).length for a, b in zip(joints, joints[1:])]
    left = u * sum(lengths)
    for a, b, size in zip(joints, joints[1:], lengths):
        if left <= size:
            return a.lerp(b, left / size)
        left -= size
    return TIP.copy()


def wing_weight(u):
    """Which bone of the wing holds what grows at `u`."""
    if u < 0.40:
        return rig.blend("arm_L", "fore_L", (u - 0.28) / 0.12)
    return rig.blend("fore_L", "hand_L", (u - 0.68) / 0.12)


def add_feather(geo, u, long, wide, turn, lift, tone, rng, weight=None, sag=0.02, quill=False, tip=None):
    """One feather that lies back from the front edge. `turn` is degrees outwards from straight back."""
    a = math.radians(turn)
    way = Vector((math.sin(a), math.cos(a), 0))
    root = edge(u) + Vector((0, 0, lift))
    bend = Vector((0.10 * long, 0, 0))
    points = [root + way * (long * k) + bend * (k * k) + Vector((0, 0, -sag * k * k)) for k in (0.0, 0.3, 0.6, 0.84, 1.0)]
    widths = [wide * 0.62, wide * 0.95, wide, wide * 0.72, 0.0]
    dye = tone if tip is None else lambda p: mix(tone, tip, smooth(0.45, 0.8, (p - root).length / long))
    hold = weight or wing_weight(u)
    add_strip(geo, strip(points, (0, 0, 1), widths, 0.0, 0.05, 0.16, 0.007, 0, rng), speckle(dye, 0.18, 14, u * 9), hold, fray=0.10)
    if quill:
        path = [p + Vector((0, 0, 0.010 + 0.10 * wide)) for p in points[:4]]
        geo.add(tube(path, (0.0035, 0.0042, 0.0034, 0.0012), n=4), GLOW, "M_Glow", hold)


def left_wing(rng):
    geo = Geo()
    # Bone and muscle under the front edge.
    path = [edge(k / 9) + Vector((0, 0.022, 0)) for k in range(10)]
    geo.add(tube(path, (0.052, 0.050, 0.045, 0.042, 0.036, 0.032, 0.028, 0.024, 0.018, 0.008), n=8, flatten=0.6, up=(0, 1, 0)), speckle(WHITE, 0.12, 9), "M_Cloth",
            lambda p: wing_weight(min(1.0, max(0.0, (p.x - 0.07) / 0.95))))
    # Ink: the inner flight feathers, which hang over the tail when it stands.
    for i in range(10):
        k = i / 9
        add_feather(geo, 0.04 + 0.60 * k, 0.47 - 0.05 * abs(k - 0.3), 0.050, -6 + 16 * k, -0.006 + 0.002 * (i % 2), INK, rng)
    # Paper: the outer ones, spread like the fingers of a hand.
    for i in range(9):
        k = i / 8
        add_feather(geo, 0.67 + 0.33 * k, 0.50 + 0.15 * math.sin(math.pi * (0.25 + 0.6 * k)), 0.045 - 0.012 * k, 14 + 62 * k ** 1.15, 0.002 * (i % 2), WHITE, rng, quill=True, sag=-0.03 * k, tip=SHADE)
    # Two rows that cover where they grow.
    for i in range(13):
        k = i / 12
        add_feather(geo, 0.02 + 0.94 * k, 0.25 - 0.06 * k, 0.050 - 0.012 * k, -4 + 40 * k ** 1.6, 0.017, WHITE, rng, tip=mix(WHITE, SHADE, 0.6))
    for i in range(14):
        k = i / 13
        add_feather(geo, 0.01 + 0.97 * k, 0.13 - 0.03 * k, 0.040 - 0.012 * k, -2 + 34 * k ** 1.6, 0.030 - 0.010 * k, scale_color(WHITE, 1.04), rng)
    return geo


def add_body(geo, rng):
    spine = ((-0.27, 0.030, 0.045, 0.045), (-0.20, 0.020, 0.085, 0.080), (-0.08, 0.010, 0.120, 0.112), (0.06, 0.008, 0.118, 0.105), (0.20, 0.016, 0.088, 0.074), (0.32, 0.026, 0.040, 0.034))
    rings = [ring((0, y, z), rx, rz, n=14, z_axis=(0, 1, 0), x_axis=(1, 0, 0)) for y, z, rx, rz in spine]
    geo.add(loft(rings), speckle(lambda p: mix(SHADE, WHITE, smooth(-0.08, 0.04, p.z)), 0.14, 9), "M_Cloth", "body")
    # Feathers on the back break up its outline.
    for row, (y, long) in enumerate(((-0.14, 0.17), (-0.02, 0.18), (0.10, 0.18))):
        for i in range(5):
            x = (i - 2) * 0.042
            z = 0.115 - 0.9 * x * x * 6 - 0.012 * row
            points = [Vector((x, y, z)), Vector((x * 1.25, y + long * 0.5, z + 0.006)), Vector((x * 1.35, y + long, z - 0.016))]
            add_strip(geo, strip(points, (x * 4, 0, 1), [0.030, 0.034, 0.0], 0.0, 0.06, 0.2, 0.006, 0, rng), speckle(WHITE, 0.14, 12, i + row), "body", fray=0.06)
    for i in range(7):
        x = (i - 3) / 3
        root = Vector((x * 0.045, 0.26, 0.03))
        way = Vector((x * 0.42, 1, 0)).normalized()
        long = 0.27 - 0.05 * abs(x)
        points = [root, root + way * long * 0.45, root + way * long * 0.8, root + way * long - Vector((0, 0, 0.012))]
        add_strip(geo, strip(points, (0, 0, 1), [0.024, 0.034, 0.030, 0.0], 0.0, 0.05, 0.16, 0.006, 0, rng), speckle(WHITE, 0.14, 12, i), "tail", fray=0.06)


def add_neck(geo):
    hold = rig.chain([("body", NECK[0]), ("neck_a", NECK[1]), ("neck_b", NECK[2]), ("head", NECK[4]), (None, NECK[4] + Vector((0, -0.3, 0)))], 0.07)

    def tone(p):
        # Ink runs down its throat from behind the eyes.
        throat = smooth(-0.30, -0.42, p.y) * (1 - smooth(-0.82, -0.88, p.y))
        return mix(WHITE, INK, throat * (1 - 0.95 * smooth(0.094, 0.108, p.z)))

    path, girth = [NECK[0] + Vector((0, 0.06, -0.01)), *NECK], (0.062, 0.048, 0.034, 0.028, 0.026, 0.030)
    fine = [a.lerp(b, f) for a, b in zip(path, path[1:]) for f in (0.0, 0.5)] + [path[-1]]
    radii = [a + (b - a) * f for a, b in zip(girth, girth[1:]) for f in (0.0, 0.5)] + [girth[-1]]
    geo.add(tube(fine, radii, n=12), speckle(tone, 0.12, 12), "M_Cloth", hold)
    skull = NECK[4] + Vector((0, -0.030, 0.006))
    geo.add(place(sphere(0.040, 12, 9, (0.86, 1.35, 0.92)), skull), speckle(lambda p: mix(INK, WHITE, smooth(-0.91, -0.88, p.y)), 0.1, 14), "M_Cloth", "head")
    geo.add(place(sphere(0.030, 10, 6, (0.92, 1.30, 0.55)), skull + Vector((0, -0.008, 0.030))), CROWN, "M_Skin", "head")
    geo.add(tube([skull + Vector((0, y, z)) for y, z in ((-0.030, 0.0), (-0.10, -0.004), (-0.19, -0.012), (-0.235, -0.018))], (0.020, 0.013, 0.007, 0.001), n=7), BEAK, "M_Stone", "head")
    for side in (-1, 1):
        geo.add(place(sphere(0.0075, 7, 5), skull + Vector((side * 0.032, -0.024, 0.010))), GLOW, "M_Glow", "head")


def add_legs(geo):
    for side in (-1, 1):
        x = side * 0.030
        path = [(x, 0.16, -0.055), (x, 0.30, -0.060), (x, 0.52, -0.045), (x, 0.74, -0.052), (x * 1.2, 0.86, -0.060)]
        geo.add(tube(path, (0.026, 0.013, 0.012, 0.008, 0.007), n=6), LEG, "M_Skin", "legs")
        for toe in (-1, 0, 1):
            geo.add(tube([path[4], (x * 1.2 + toe * 0.022, 0.93, -0.066), (x * 1.2 + toe * 0.026, 0.985, -0.075)], (0.007, 0.005, 0.001), n=5), LEG, "M_Skin", "legs")


def bones():
    made = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("body", "root", (0, 0, 0), (0, -0.2, 0.0)),
        ("neck_a", "body", NECK[1], NECK[2]),
        ("neck_b", "neck_a", NECK[2], NECK[4]),
        ("head", "neck_b", NECK[4], NECK[4] + Vector((0, -0.2, 0))),
        ("tail", "body", (0, 0.24, 0.03), (0, 0.50, 0.03)),
        ("legs", "body", (0, 0.16, -0.05), (0, 0.80, -0.05)),
        ("socket_core", "body", (0, 0, 0), (0, 0, 0.1)),
    ]
    for side, s in (("L", 1), ("R", -1)):
        a, b, c, d = (Vector((p.x * s, p.y, p.z)) for p in (SHOULDER, ELBOW, WRIST, TIP))
        made += [(f"arm_{side}", "body", a, b), (f"fore_{side}", f"arm_{side}", b, c), (f"hand_{side}", f"fore_{side}", c, d)]
    return made


# --- Motion -------------------------------------------------------------------------------

LOOSE = {"tail": (2.4, 0.35, 0.0, 22), "legs": (1.6, 0.30, 0.15, 30)}


def wings(arm, fore, hand, sweep=(0, 0, 0), twist=0.0):
    """Both wings alike. Degrees up at each joint, degrees back at each, and how far their front edges turn down."""
    out = {}
    for side, s in (("L", 1), ("R", -1)):
        for name, up, back in zip(("arm", "fore", "hand"), (arm, fore, hand), sweep):
            out[f"{name}_{side}"] = (twist if name == "arm" else 0, -up * s, back * s)
    return out


def animate(arm):
    def clip(name, seconds, **options):
        return SwayClip(arm, name, seconds, LOOSE, **options)

    def pose(arm_up=8, fore=-4, hand=-3, sweep=(0, 0, 0), twist=0, pitch=0, rise=0.0, neck=(0, 0), look=(0, 0, 0)):
        return dict(body={"rot": (pitch, 0, 0), "loc": (0, 0, rise)}, neck_a=(neck[0], 0, 0), neck_b=(neck[1], 0, 0), head=look, **wings(arm_up, fore, hand, sweep, twist))

    # Hangs on the wind and hardly moves.
    glide = clip("glide", 3.0, loop=True, current=0.8)
    glide.key(0.0, **pose(9, -5, -3))
    glide.key(0.8, **pose(12, -5, -6, twist=2, rise=0.02, look=(0, 0, 9)))
    glide.key(1.6, **pose(7, -3, 0, twist=-1, rise=-0.01, neck=(-2, 1)))
    glide.key(2.3, **pose(11, -7, -4, rise=0.015, look=(0, 0, -11)))
    glide.done()

    # Down hard with open hands, up with folded ones.
    flap = clip("flap", 0.9, loop=True, current=0.6)
    flap.key(0.0, **pose(46, 6, 12, twist=-4, rise=-0.05))
    flap.key(0.16, **pose(24, 12, 22, twist=10, rise=-0.01))
    flap.key(0.34, **pose(-26, 2, 10, twist=8, rise=0.06, pitch=-3))
    flap.key(0.44, **pose(-34, -12, -14, twist=0, rise=0.06, pitch=-2))
    flap.key(0.62, **pose(4, -34, -40, (0, 10, 16), twist=-10, rise=0.01))
    flap.key(0.78, **pose(36, -20, -26, (0, 6, 10), twist=-10, rise=-0.03))
    flap.done()

    # Falls on somebody with its wings laid back, beak first.
    stoop = clip("stoop", 0.5, after=glide, current=0.4)
    stoop.key(0.0, **pose(9, -5, -3))
    stoop.key(0.12, **pose(50, 10, 10, twist=-6, pitch=-14, neck=(14, 10), look=(-10, 0, 0)))
    stoop.key(0.26, **pose(20, -8, -10, (26, 34, 44), pitch=6, neck=(-6, -4)))
    stoop.key(0.5, **pose(12, -8, -10, (34, 44, 54), pitch=8, neck=(-8, -6)))
    stoop.done()

    # Throws everything open, strikes, and beats itself up into the air again.
    strike = clip("strike", 0.8, after=stoop, into=glide, current=0.4)
    strike.key(0.0, **pose(12, -8, -10, (34, 44, 54), pitch=8, neck=(-8, -6)))
    strike.key(0.07, **pose(58, 8, 14, (-14, -8, -4), twist=-24, pitch=-46, rise=0.05, neck=(34, 24), look=(-20, 0, 0)))
    strike.key(0.16, **pose(44, 14, 24, (-10, -4, 0), twist=-10, pitch=-34, rise=0.02, neck=(-20, -26), look=(18, 0, 0)))
    strike.key(0.32, **pose(-34, 0, 8, twist=10, pitch=-20, rise=0.10, neck=(8, 6)))
    strike.key(0.48, **pose(30, -28, -30, (0, 8, 14), twist=-8, pitch=-12))
    strike.key(0.64, **pose(-14, 4, 8, twist=6, pitch=-5, rise=0.04))
    strike.key(0.8, **pose(9, -5, -3))
    strike.done()




def build(out_dir):
    rng = random.Random(41)
    geo = Geo()
    wing = left_wing(rng)
    geo.merge(wing)
    geo.merge(wing.mirrored())
    add_body(geo, rng)
    add_neck(geo)
    add_legs(geo)

    body = geo.build("crane_body", sharp=50)
    scene.bake_ao([body], distance=0.10, strength=0.35)
    # Turned towards the sky, so that the feathers of a wing read as one bright surface.
    bend_shading(body.data, M_Cloth=lambda _: Vector((0, 0, 0.9)))
    arm = rig.armature("crane_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "crane.glb"), [arm], animated=True)
