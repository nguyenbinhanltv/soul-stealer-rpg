"""Vạn Cốt, ten thousand bones.

One general wins his name, and ten thousand bones dry in the field. Nobody came
to bury them, so one night they got up together, as one. He stands in the pond
up to his waist, hands on the edge of the stone, with the skulls of those who
had a name round his neck and the iron that felled them still in his ribs.

He has no clips. Every bone is a bone of its own, straight under the root, and
the game puts each where it belongs (src/render/actors/giant.ts): so they can
fly together out of the water, and fall apart again. The skull is in two halves
along an old crack, for the last stroke. The arms are stretched out to the sides
here, palms down. `giant_rib` is what he builds his cage of.
"""

import math
import os
import random

import numpy as np
from mathutils import Matrix, Quaternion, Vector, noise

from lib import rig, scene
from lib.clay import Clay, ball, block, both, limb
from lib.geo import TAU, Geo, lathe, loft, mix, place, ring, scale_color, sphere, srgb, tube

IVORY, OCHRE, UMBER = srgb("#e2d8bd"), srgb("#b09a6c"), srgb("#5d4a31")
MOSS, SLIME, SOOT = srgb("#5f6b3c"), srgb("#1d2417"), srgb("#14100d")
IRON, RUST = srgb("#4a4e55"), srgb("#6b3d26")
WOOD, ROPE, ROPE_DARK = srgb("#4b3726"), srgb("#8f7a52"), srgb("#3d3221")
WHITE = (1.0, 1.0, 1.0)

HEAD = 0.95                               # metres to one unit of the skull
SKULL = Vector((0, -1.75, 6.42))
HEART = Vector((0, -0.30, 3.55))
SHOULDER = Vector((2.55, -0.05, 4.92))
UPPER, FORE = 4.5, 4.4
HAND = 0.92
SPINE = [Vector(p) for p in ((0, 0.75, -1.3), (0, 1.0, 0.2), (0, 1.12, 1.7), (0, 0.92, 3.2), (0, 0.35, 4.6), (0, -0.30, 5.35))]
VERTEBRAE = 12
NECK = [Vector(p) for p in ((0, -0.52, 5.52), (0, -0.88, 5.70), (0, -1.24, 5.84))]
RIBS = 6
BEADS = 9

# Fingers, seen from the wrist with the palm down: root, heading in degrees towards the little finger, and the length of each bone.
FINGERS = [
    ((0.95, -0.92, -0.16), -46, (0.62, 0.50, 0.46)),
    ((1.60, -0.66, 0.0), -12, (0.80, 0.55, 0.50)),
    ((1.68, -0.22, 0.03), -3, (0.90, 0.62, 0.54)),
    ((1.60, 0.22, 0.0), 6, (0.84, 0.58, 0.52)),
    ((1.42, 0.62, -0.05), 16, (0.66, 0.46, 0.44)),
]


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, scale, seed):
    return noise.fractal(Vector(p) * scale + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, 3)


def on_curve(points, t):
    """A point of a smooth line through all of these, t from 0 to 1."""
    at = min(len(points) - 1.001, max(0.0, t * (len(points) - 1)))
    i, f = int(at), at - int(at)
    p = [points[min(len(points) - 1, max(0, i + k))] for k in (-1, 0, 1, 2)]
    return 0.5 * ((2 * p[1]) + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f ** 3)


# --- What things are painted like -----------------------------------------------------------

def bone(p, wet=1.0, seed=1):
    """Old bone: pale where it stands out, stained in patches, and green and black where the pond has had it."""
    c = mix(IVORY, OCHRE, 0.42 + 0.95 * fbm(p, 0.9, seed))
    c = mix(c, UMBER, 0.62 * smooth(0.12, 0.5, fbm(p, 2.3, seed + 7)))
    c = scale_color(c, 1.0 + 0.22 * fbm(p, 7.0, seed + 11))
    if wet:
        c = mix(c, MOSS, 0.75 * wet * smooth(2.6, 0.7, p.z + 1.3 * fbm(p, 1.3, seed + 3)))
        c = mix(c, SLIME, wet * smooth(1.0, 0.0, p.z + 0.5 * fbm(p, 2.1, seed + 5)))
    return c


def limb_bone(p):
    return bone(p, wet=0.0, seed=21)


def iron(p):
    return mix(IRON, RUST, smooth(-0.15, 0.35, fbm(p, 5.0, 31)))


# --- The skull ------------------------------------------------------------------------------

def cranium(fine=True):
    clay = Clay()
    clay.add(ball((0, 0.14, 0.36), (0.86, 1.08, 0.84)))
    clay.add(ball((0, -0.44, 0.26), (0.70, 0.60, 0.60)), 0.18)
    clay.add(ball((0, 0.55, -0.12), (0.56, 0.52, 0.44)), 0.2)
    # Upper jaw, and the bridge of the nose.
    clay.add(ball((0, -0.78, -0.58), (0.46, 0.42, 0.40)), 0.16)
    # The ridge that holds the teeth, and the wall between it and the nose.
    arch = [math.radians(d) for d in range(-84, 85, 28)]
    clay.add(limb([(0.40 * math.sin(d), -0.69 - 0.44 * math.cos(d), -0.80) for d in arch], 0.105), 0.07)
    clay.add(both(ball((0.19, -1.00, -0.70), (0.17, 0.17, 0.16))), 0.08)
    clay.add(limb(((0, -0.99, 0.10), (0, -1.09, -0.24)), (0.13, 0.075)), 0.08)
    # Brows that frown, and cheekbones that run back to the ears.
    clay.add(both(limb(((0.07, -1.02, 0.09), (0.36, -1.02, 0.21), (0.68, -0.80, 0.12), (0.78, -0.62, -0.08)), (0.12, 0.15, 0.13, 0.10))), 0.07)
    clay.add(both(limb(((0.36, -0.98, -0.50), (0.62, -0.84, -0.40), (0.86, -0.42, -0.26), (0.84, 0.06, -0.16)), (0.17, 0.17, 0.095, 0.08))), 0.07)
    clay.add(both(limb(((0.78, -0.62, -0.08), (0.70, -0.76, -0.36)), (0.09, 0.12))), 0.05)
    # Hollow temples, and the walls between them and the eyes.
    clay.cut(both(ball((1.02, -0.36, 0.02), (0.25, 0.46, 0.40))), 0.10)
    clay.add(both(ball((0.55, -0.46, -0.24), (0.13, 0.34, 0.30))), 0.10)
    clay.add(both(ball((0.27, -0.54, -0.36), (0.22, 0.28, 0.17))), 0.08)
    # Eyes that slant, and the hole of the nose.
    clay.cut(both(ball((0.385, -1.02, -0.13), (0.285, 0.46, 0.25), (0, 16, 0))), 0.05)
    clay.cut(both(ball((0.095, -1.16, -0.50), (0.105, 0.34, 0.19), (0, 14, 0))), 0.03)
    clay.cut(both(ball((0.50, -1.10, -0.66), (0.10, 0.16, 0.13))), 0.08)
    if fine:
        # It is hollow, and somebody has once got through from above.
        clay.cut(ball((0, 0.12, 0.34), (0.70, 0.90, 0.67)), 0.02)
        clay.cut(ball((-0.52, -0.06, 1.12), (0.25, 0.33, 0.30), (0, 20, 30)), 0.02)
        clay.cut(ball((-0.34, -0.36, 1.10), (0.13, 0.18, 0.22)), 0.02)
        clay.cut(ball((0, 0.30, -0.62), (0.26, 0.30, 0.26)), 0.03)
    return clay


def half(side):
    """What lies on the other side of the old crack, which wanders on its way down to the nose."""
    def distance(p):
        z = p[..., 2]
        crack = (0.10 * np.sin(2.3 * z + 0.7) + 0.055 * np.sin(7.1 * z + 1.9)) * np.clip((z + 0.45) / 0.5, 0, 1)
        return side * (p[..., 0] - crack) + 0.006

    return distance


def skull_place(p):
    return SKULL + Vector(p) * HEAD


def skull_paint(p):
    q = (p - SKULL) / HEAD
    c = bone(p, wet=0.0, seed=3)
    # Smoke round the eyes, for as long as there has been fire in them.
    for side in (-1, 1):
        d = (q - Vector((side * 0.385, -0.98, -0.13))).length
        c = mix(c, SOOT, 0.93 * smooth(0.50, 0.24, d + 0.08 * fbm(p, 4.0, 13)))
    c = mix(c, SOOT, 0.9 * smooth(0.26, 0.12, (Vector((q.x, q.y + 1.05, (q.z + 0.50) * 0.7))).length))
    # Inside there is nothing but soot.
    c = mix(c, SOOT, 0.9 * smooth(0.99, 0.90, Vector((q.x / 0.72, (q.y - 0.12) / 0.92, (q.z - 0.34) / 0.69)).length) if q.z > -0.4 else 0.0)
    return mix(c, UMBER, 0.35 * smooth(-0.35, -0.95, q.z))


def tooth(root, tip, wide, deep, out):
    """A tooth between two points. `out` is the way it looks."""
    root, tip = Vector(root), Vector(tip)
    axis = (tip - root).normalized()
    rows = []
    for t, k in ((0.0, 0.72), (0.30, 1.0), (0.78, 0.92), (1.0, 0.55)):
        rows.append(ring(root.lerp(tip, t), deep * k, wide * k, n=6, z_axis=axis, x_axis=out, power=2.6))
    return loft(rows)


def add_skull(geo, rng):
    for side, name in ((1, "skull_L"), (-1, "skull_R")):
        clay = cranium().cut(half(side), 0.0)
        verts, faces = clay.shape((-1.2, -1.45, -1.15), (1.2, 1.35, 1.30), 0.062, keep=0.25)
        geo.add(([skull_place(v) for v in verts], faces), skull_paint, "M_Skin", name)
    enamel = lambda p: mix(mix(IVORY, OCHRE, 0.35), UMBER, 0.6 * smooth(0.0, 0.5, fbm(p, 6.0, 41)))
    for upper in (True, False):
        count = 12 if upper else 11
        for i in range(count):
            if (upper and i == 8) or (not upper and i in (3,)):
                continue  # knocked out
            a = ((i + 0.5) / count - 0.5) * math.radians(176)
            out = Vector((math.sin(a), -math.cos(a), 0)).normalized()
            wide = 0.082 if abs(a) < 0.95 else 0.10
            if upper:
                root = Vector((0.42 * math.sin(a), -0.70 - 0.47 * math.cos(a), -0.84))
                tip = root + Vector((0, 0.02, -0.27 - (0.10 if i in (3, 8) else 0.0) - rng.uniform(0, 0.03)))
                weight = "skull_L" if root.x > 0 else "skull_R"
            else:
                root = Vector((0.385 * math.sin(a), -0.68 - 0.44 * math.cos(a), -1.33))
                tip = root + Vector((0, 0.0, 0.25 + rng.uniform(0, 0.03)))
                weight = "jaw"
            verts, faces = tooth(root, tip, wide, 0.075, out)
            geo.add(([skull_place(v) for v in verts], faces), enamel, "M_Skin", weight)
    jaw = Clay()
    jaw.add(both(limb(((0.70, -0.02, -0.34), (0.70, -0.10, -0.98), (0.45, -0.66, -1.40), (0.0, -1.02, -1.47)), (0.10, 0.145, 0.135, 0.15))), 0.05)
    jaw.add(both(block((0.71, -0.16, -0.66), (0.06, 0.20, 0.36), 0.05, (6, 0, 0))), 0.05)
    jaw.add(ball((0, -1.05, -1.50), (0.24, 0.15, 0.17)), 0.08)
    jaw.add(limb(((-0.36, -0.86, -1.36), (0, -1.08, -1.36), (0.36, -0.86, -1.36)), 0.10), 0.06)
    verts, faces = jaw.shape((-0.95, -1.35, -1.8), (0.95, 0.3, -0.15), 0.066, keep=0.26)
    geo.add(([skull_place(v) for v in verts], faces), lambda p: mix(bone(p, wet=0.0, seed=3), UMBER, 0.3), "M_Skin", "jaw")


def add_eyes(geo):
    for side, name in ((1, "skull_L"), (-1, "skull_R")):
        geo.add(place(sphere(0.10, 10, 6), skull_place((side * 0.375, -0.76, -0.12))), WHITE, "M_Glow", name)
    geo.add(place(sphere(0.30, 10, 7, scale=(1, 1, 1.25)), HEART), WHITE, "M_Glow", "heart")


# --- The trunk --------------------------------------------------------------------------------

def vertebra(cell, keep):
    clay = Clay()
    clay.add(ball((0, 0, 0.13), (0.34, 0.28, 0.10)))
    clay.add(ball((0, 0, -0.13), (0.35, 0.29, 0.10)), 0.06)
    clay.add(ball((0, 0, 0), (0.27, 0.22, 0.18)), 0.05)
    clay.add(limb(((0, 0.18, 0.0), (0, 0.50, -0.12), (0, 0.72, -0.30)), (0.12, 0.09, 0.07)), 0.05)
    clay.add(both(limb(((0.16, 0.16, 0.02), (0.50, 0.30, 0.06)), (0.11, 0.09))), 0.05)
    return clay.shape((-0.7, -0.4, -0.45), (0.7, 0.9, 0.4), cell, keep)


def add_spine(geo):
    one = vertebra(0.07, 0.19)
    for i in range(VERTEBRAE):
        t = (i + 0.5) / VERTEBRAE
        at = on_curve(SPINE, t)
        up = (on_curve(SPINE, min(1, t + 0.02)) - on_curve(SPINE, max(0, t - 0.02))).normalized()
        turn = Vector((0, 0, 1)).rotation_difference(up)
        size = 1.12 - 0.30 * t
        geo.add(([at + turn @ (v * size) for v in one[0]], one[1]), bone, "M_Skin", f"spine_{i // 2}")
    for i, at in enumerate(NECK):
        turn = Vector((0, 0, 1)).rotation_difference(Vector((0, -1.0, 0.45)).normalized())
        geo.add(([at + turn @ (v * 0.72) for v in one[0]], one[1]), bone, "M_Skin", f"neck_{i}")


def rib_path(i, side):
    """From the spine round to the breastbone. The last two float."""
    t = 0.905 - 0.082 * i
    back = on_curve(SPINE, t)
    wide = (1.12, 1.62, 1.94, 2.08, 2.02, 1.80)[i]
    front = Vector((0, -1.18 - 0.09 * i, back.z - 0.45 - 0.20 * i))
    until = (168, 168, 166, 163, 134, 108)[i]
    points = []
    for k in range(11):
        a = math.radians(10 + (until - 10) * k / 10)
        round_ = (1 - math.cos(a)) / 2
        y = back.y + (front.y - back.y) * round_
        z = back.z + (front.z - back.z) * round_ + 0.16 * math.sin(a)
        points.append(Vector((side * wide * math.sin(a) ** 0.86, y, z)))
    return points


def add_ribs(geo, rng):
    for i in range(RIBS):
        for side, hand in ((1, "L"), (-1, "R")):
            points = rib_path(i, side)
            thick = [0.15, 0.155, 0.15, 0.145, 0.14, 0.14, 0.135, 0.13, 0.13, 0.13, 0.12]
            if (i, side) in ((2, -1), (4, 1)):
                # Broken off long ago, with a splinter at the end.
                points, thick = points[:7], [*thick[:5], 0.12, 0.02]
            geo.add(tube(points, thick, n=6, flatten=0.52, up=(0, 0, 1)), bone, "M_Skin", f"rib_{hand}{i}")
    plate = Clay()
    plate.add(ball((0, -1.17, 4.62), (0.36, 0.12, 0.26)))
    plate.add(block((0, -1.31, 3.92), (0.20, 0.09, 0.56), 0.07, (-9, 0, 0)), 0.08)
    plate.add(ball((0, -1.42, 3.28), (0.12, 0.08, 0.24)), 0.06)
    geo.add(plate.shape((-0.6, -1.7, 2.8), (0.6, -0.9, 5.0), 0.075, 0.5), bone, "M_Skin", "sternum")


def add_collar(geo):
    clay = Clay()
    clay.add(limb(((0.24, -1.12, 4.78), (0.95, -1.12, 5.04), (1.75, -0.62, 5.16), (2.42, -0.14, 5.22)), (0.15, 0.105, 0.105, 0.15)))
    clay.add(limb(((2.42, -0.14, 5.22), (1.75, 0.55, 5.02), (0.95, 0.94, 4.66)), (0.17, 0.10, 0.08)), 0.05)
    clay.add(ball((1.52, 0.80, 4.22), (0.70, 0.085, 0.92), (-10, 0, -22)), 0.08)
    clay.add(ball((2.36, 0.10, 4.86), (0.24, 0.24, 0.30)), 0.12)
    verts, faces = clay.shape((0.0, -1.4, 3.0), (2.8, 1.3, 5.6), 0.09, 0.23)
    geo.add((verts, faces), bone, "M_Skin", "collar_L")
    geo.add(([Vector((-v.x, v.y, v.z)) for v in verts], faces), bone, "M_Skin", "collar_R")


# --- Arms and hands, stretched out along +X with the palm down ---------------------------------

def mirrored(shape, side):
    return ([Vector((v.x * side, v.y, v.z)) for v in shape[0]], shape[1])


def wrist(side=1):
    return Vector((side * (SHOULDER.x + UPPER + FORE), SHOULDER.y, SHOULDER.z))


def upper_arm():
    clay = Clay()
    clay.add(limb(((0.10, 0, 0.02), (0.9, 0.03, 0.05), (2.2, 0.05, 0.08), (3.6, 0.02, 0.03), (4.35, 0, 0)), (0.26, 0.19, 0.155, 0.17, 0.24)))
    clay.add(ball((0, 0, 0), 0.37), 0.10)
    clay.add(ball((0.22, -0.20, 0.16), 0.20), 0.08)
    clay.add(ball((UPPER - 0.06, 0.24, 0), (0.24, 0.20, 0.25)), 0.08)
    clay.add(ball((UPPER - 0.06, -0.24, 0), (0.24, 0.20, 0.25)), 0.08)
    return clay.shape((-0.55, -0.65, -0.55), (UPPER + 0.4, 0.65, 0.65), 0.09, 0.24)


def forearm():
    clay = Clay()
    clay.add(limb(((-0.10, 0.12, 0.06), (0.35, 0.16, 0.0), (2.0, 0.30, 0.04), (3.7, 0.20, 0.0), (FORE - 0.12, 0.17, 0)), (0.23, 0.19, 0.115, 0.10, 0.14)))
    clay.add(limb(((0.22, -0.16, 0.0), (0.6, -0.19, 0.02), (2.2, -0.32, 0.06), (3.6, -0.20, 0.0), (FORE - 0.08, -0.13, 0)), (0.19, 0.12, 0.125, 0.15, 0.22)), 0.03)
    return clay.shape((-0.5, -0.7, -0.45), (FORE + 0.3, 0.7, 0.5), 0.085, 0.23)


def palm():
    clay = Clay()
    for x, y, r in ((0.14, -0.20, 0.19), (0.12, 0.14, 0.18), (0.40, -0.36, 0.17), (0.42, -0.08, 0.18), (0.40, 0.20, 0.17), (0.34, 0.42, 0.14)):
        clay.add(ball((x, y, 0), (r, r, r * 0.8)), 0.03)
    for (root, _, _), y in zip(FINGERS[1:], (-0.34, -0.10, 0.16, 0.38)):
        end = Vector(root)
        start = Vector((0.50, y, 0))
        middle = start.lerp(end, 0.5) + Vector((0, 0, 0.05))
        clay.add(limb((start, middle, end), (0.125, 0.085, 0.125)), 0.02)
        clay.add(ball(end - Vector((0.03, 0, 0)), (0.165, 0.15, 0.15)), 0.04)
    start, end = Vector((0.28, -0.44, -0.06)), Vector(FINGERS[0][0])
    clay.add(limb((start, start.lerp(end, 0.5), end), (0.14, 0.095, 0.135)), 0.03)
    verts, faces = clay.shape((-0.2, -1.25, -0.35), (2.0, 0.95, 0.35), 0.066, 0.27)
    return [v * HAND for v in verts], faces


def phalanx(size, thick, claw):
    """One bone of a finger along +X, waisted, with a knuckle at either end; the last one is a claw."""
    if claw:
        rows = ((0.0, 0.55), (0.05, 0.98), (0.18, 0.92), (0.42, 0.66), (0.72, 0.42), (1.0, 0.05))
        verts, faces = lathe([(thick * r, size * x) for x, r in rows], 7)
        # It bends down like a hook.
        return [Vector((v.z, v.y, -v.x * 0.86 - 0.22 * size * (v.z / size) ** 2)) for v in verts], faces
    rows = ((-0.06, 0.45), (0.0, 0.95), (0.14, 1.0), (0.32, 0.66), (0.62, 0.62), (0.86, 0.94), (1.0, 0.80), (1.05, 0.35))
    verts, faces = lathe([(thick * r, size * x) for x, r in rows], 7)
    return [Vector((v.z, v.y, -v.x * 0.88)) for v in verts], faces


def finger_joints(i, side=1):
    """Where the three joints of a finger are and where it ends, in the model."""
    root, heading, sizes = FINGERS[i]
    way = Vector((math.cos(math.radians(heading)), math.sin(math.radians(heading)), 0))
    at = Vector(root)
    out = [at.copy()]
    for size in sizes:
        at = at + way * size
        out.append(at.copy())
    return [wrist(side) + Vector((p.x * HAND * side, p.y * HAND, p.z * HAND)) for p in out]


def add_arms(geo):
    arm, fore, hand = upper_arm(), forearm(), palm()
    for side, name in ((1, "L"), (-1, "R")):
        def put(shape, start, weight, side=side):
            geo.add(([Vector((side * v.x, v.y, v.z)) + start for v in shape[0]], shape[1]), limb_bone, "M_Skin", weight)
        put(arm, Vector((side * SHOULDER.x, SHOULDER.y, SHOULDER.z)), f"arm_{name}")
        put(fore, Vector((side * (SHOULDER.x + UPPER), SHOULDER.y, SHOULDER.z)), f"fore_{name}")
        put(hand, wrist(side), f"palm_{name}")
        for i, (_, heading, sizes) in enumerate(FINGERS):
            turn = Matrix.Rotation(math.radians(heading), 3, "Z")
            joints = finger_joints(i)
            for j, size in enumerate(sizes):
                thick = (0.150, 0.130, 0.118)[j] * (0.92 if i == 4 else 1.05 if i == 0 else 1.0)
                verts, faces = phalanx(size * HAND, thick, j == 2)
                start = joints[j] - wrist()
                put(([turn @ v + start for v in verts], faces), wrist(side), f"finger_{name}{i}{j}")


# --- What he wears, and what is still in him -----------------------------------------------------

def bead_place(i):
    """The necklace: from behind the neck down over the breast."""
    a = (i - (BEADS - 1) / 2) / ((BEADS - 1) / 2)
    return Vector((1.55 * math.sin(a * 1.45), -1.98 + 1.05 * abs(a) ** 2.2, 3.52 + 1.55 * abs(a) ** 1.7))


def small_skull(keep):
    """One of the ten thousand, in units of the great one."""
    clay = cranium(fine=False)
    clay.add(ball((0, -0.80, -1.02), (0.36, 0.34, 0.30)), 0.12)
    return clay.shape((-1.2, -1.45, -1.45), (1.2, 1.35, 1.30), 0.15, keep)


def add_necklace(geo, rng):
    head = small_skull(0.13)
    places = [bead_place(i) for i in range(BEADS)]
    for i, at in enumerate(places):
        size = 0.225 * rng.uniform(0.92, 1.10) * (1.18 if i == BEADS // 2 else 1.0)
        turn = Quaternion((0, 0, 1), math.radians(rng.uniform(-16, 16)) + 0.62 * at.x) @ Quaternion((1, 0, 0), math.radians(rng.uniform(-12, 10)))
        geo.add(([at + turn @ (v * size) for v in head[0]], head[1]), lambda p, at=at, size=size: mix(mix(bone(p, 0.0, 50), UMBER, 0.25), SOOT, 0.55 * smooth(0.2, -0.9, (p - at).z / size)), "M_Skin", f"bead_{i}")
        for side in (-1, 1):
            geo.add(([at + turn @ (Vector((side * 0.37, -0.86, -0.12)) * size + v) for v in sphere(0.040, 5, 3)[0]], sphere(0.040, 5, 3)[1]), WHITE, "M_Glow", f"bead_{i}")

    # The rope they are strung on goes on behind the neck.
    line = [Vector((1.05, 0.10, 5.42)), *reversed([p + Vector((0, 0.06, 0.20)) for p in places]), Vector((-1.05, 0.10, 5.42))]
    names = ["collar_L", *[f"bead_{i}" for i in reversed(range(BEADS))], "collar_R"]
    fine = [on_curve(line, k / 44) for k in range(45)]

    def weight(p):
        near = sorted(range(len(line)), key=lambda k: (line[k] - p).length)[:2]
        a, b = ((line[k] - p).length for k in near)
        return {names[near[0]]: b / (a + b), names[near[1]]: a / (a + b)}

    geo.add(tube(fine, [0.062 + 0.012 * math.sin(k * 2.4) for k in range(45)], n=6), lambda p: mix(ROPE, ROPE_DARK, 0.5 + 0.9 * fbm(p, 9.0, 61)), "M_Straw", weight)


def add_iron(geo, rng):
    """The swords, spears and arrows that did not kill him."""
    def stuck(at, way, build, weight):
        turn = Vector((0, 0, 1)).rotation_difference(Vector(way).normalized())
        for shape, color, mat in build:
            geo.add(([Vector(at) + turn @ v for v in shape[0]], shape[1]), color, mat, weight)

    def sword(long):
        blade = [ring((0, 0.03 * (z / long) ** 2, z), 0.018, 0.075 * (1 if z < long * 0.9 else 0.6), n=4, x_axis=(1, 0, 0)) for z in (-0.5, 0.0, long * 0.5, long * 0.9)]
        guard = place(lathe([(0.19, -0.02), (0.20, 0.0), (0.19, 0.02)], 10), (0, 0.03, long * 0.92))
        grip = tube([Vector((0, 0.03, long * 0.92)), Vector((0, 0.07, long * 0.92 + 0.85))], 0.052, 6)
        return [(loft(blade), iron, "M_Iron"), (guard, iron, "M_Iron"), (grip, lambda p: mix(ROPE_DARK, WOOD, 0.5 + fbm(p, 8, 71)), "M_Cloth")]

    def arrow(long):
        shaft = tube([Vector((0, 0, -0.25)), Vector((0, 0, long))], 0.026, 5)
        vanes = [([Vector((math.cos(a) * r, math.sin(a) * r, z)) for r, z in ((0.02, long - 0.42), (0.13, long - 0.34), (0.13, long - 0.06), (0.02, long))], [(0, 1, 2, 3), (3, 2, 1, 0)]) for a in (0, TAU / 3, 2 * TAU / 3)]
        out = [(shaft, WOOD, "M_Wood")]
        return out + [(v, mix(UMBER, SOOT, 0.4), "M_Leaf") for v in vanes]

    # One went in at the crown and stayed. Others are in the shoulders, the back and between the ribs.
    stuck(skull_place((0.30, 0.10, 1.10)), (0.50, 0.42, 1.0), sword(1.25), "skull_L")
    stuck((-1.62, 0.66, 4.55), (-0.45, 0.55, 1.0), sword(1.35), "collar_R")
    stuck((1.70, 0.62, 4.62), (0.55, 0.35, 0.9), arrow(1.5), "collar_L")
    stuck((1.42, 0.72, 4.40), (0.25, 0.60, 0.8), arrow(1.35), "collar_L")
    stuck((-1.30, -0.98, 3.70), (-0.75, -0.75, 0.42), arrow(1.4), "rib_R3")
    stuck((1.86, -0.52, 3.05), (0.92, -0.42, 0.30), arrow(1.3), "rib_L3")


# --- What he throws and builds ---------------------------------------------------------------------

def cage_rib():
    """One of those that come up round somebody: out of the ground, out a little, and in again over his head. It stands at the origin and bends towards -Y."""
    geo = Geo()
    line = [Vector(p) for p in ((0, -0.25, -1.4), (0, 0.22, 0.0), (0.06, 0.52, 1.3), (0.02, 0.44, 2.6), (-0.05, -0.10, 3.75), (-0.02, -1.00, 4.5), (0, -2.05, 4.62))]
    count = 17
    points = [on_curve(line, k / (count - 1)) for k in range(count)]
    # Swollen and thin by turns, as bone is, and flat like a blade towards the tip.
    thick = [(0.30 + 0.035 * math.sin(k * 1.9)) * (1 - (k / (count - 1)) ** 2.4) ** 0.75 + 0.012 for k in range(count)]
    geo.add(tube(points, thick, n=8, flatten=0.58, up=(1, 0, 0)), lambda p: mix(mix(bone(p, 0.0, 81), MOSS, 0.6 * smooth(1.2, 0.1, p.z)), SLIME, smooth(0.5, -0.3, p.z)), "M_Skin")
    return geo


def spat():
    """What he spits: a skull of the size of a man's head and a half, looking the way it flies, which is -Y."""
    geo = Geo()
    verts, faces = small_skull(0.17)
    size = 0.30
    geo.add(([v * size for v in verts], faces), lambda p: mix(mix(bone(p, 0.0, 91), UMBER, 0.2), SOOT, 0.7 * smooth(0.36, 0.16, min((p / size - Vector((side * 0.385, -1.0, -0.13))).length for side in (-1, 1)))), "M_Skin")
    for side in (-1, 1):
        geo.add(place(sphere(0.045, 6, 4), (side * 0.37 * size, -0.88 * size, -0.12 * size)), WHITE, "M_Glow")
    return geo


# --- Rig ------------------------------------------------------------------------------------------------

def bones():
    """Everything hangs from the root, so that it can be put anywhere."""
    up = Vector((0, 0, 0.3))
    out = [("root", None, (0, 0, 0), up)]

    def one(name, at, parent="root"):
        out.append((name, parent, Vector(at), Vector(at) + up))

    base = skull_place((0, 0.28, -0.52))
    one("skull_L", base)
    one("skull_R", base)
    one("jaw", skull_place((0, 0.0, -0.34)))
    for i, at in enumerate(NECK):
        one(f"neck_{i}", at)
    for i in range(VERTEBRAE // 2):
        one(f"spine_{i}", on_curve(SPINE, (2 * i + 1) / VERTEBRAE))
    for side, hand in ((1, "L"), (-1, "R")):
        for i in range(RIBS):
            one(f"rib_{hand}{i}", rib_path(i, side)[0])
        one(f"collar_{hand}", (side * 2.42, -0.14, 5.22))
        one(f"arm_{hand}", (side * SHOULDER.x, SHOULDER.y, SHOULDER.z))
        one(f"fore_{hand}", (side * (SHOULDER.x + UPPER), SHOULDER.y, SHOULDER.z))
        one(f"palm_{hand}", wrist(side))
        for i in range(len(FINGERS)):
            joints = finger_joints(i, side)
            for j in range(3):
                one(f"finger_{hand}{i}{j}", joints[j])
    one("sternum", (0, -1.17, 4.62))
    one("heart", HEART)
    for i in range(BEADS):
        one(f"bead_{i}", bead_place(i) + Vector((0, 0.06, 0.20)))
    one("socket_core", HEART)
    one("socket_mouth", skull_place((0, -1.05, -1.02)), "jaw")
    return out


def build(out_dir):
    rng = random.Random(4)
    geo = Geo()
    add_skull(geo, rng)
    add_eyes(geo)
    add_spine(geo)
    add_ribs(geo, rng)
    add_collar(geo)
    add_arms(geo)
    add_necklace(geo, rng)
    add_iron(geo, rng)

    body = geo.build("giant_body", sharp=52)
    scene.bake_ao([body], distance=0.85, strength=0.82, tint=tuple(c * 0.5 for c in UMBER))
    arm = rig.armature("giant_rig", bones())
    rig.skin(body, arm)

    extras = [cage_rib().build("giant_rib", sharp=60), spat().build("giant_spat", sharp=60)]
    for extra in extras:
        scene.bake_ao([extra], distance=0.4, strength=0.7)
        # Beside him in the file, and no part of his body.
        extra["loose"] = True
    scene.export_glb(os.path.join(out_dir, "giant.glb"), [arm, *extras])
