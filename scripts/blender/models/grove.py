"""Trúc Lâm, the bamboo grove: a stalk with its sprays of narrow leaves, and the shoot it comes from.

The stalk stands quite straight here. The game bends it, lets it sway, lets it slide up out of the ground, and cuts it
where a sword has gone through; the culm is hollow, so the cut shows what a cut through bamboo shows.

TEXCOORD_0 of the stalk: how loose a vertex hangs (0: the culm itself, 1: the tip of a leaf), and the phase of its spray.
"""

import math
import os
import random

from mathutils import Matrix, Vector, noise

from lib import scene
from lib.geo import TAU, Geo, mix, scale_color, srgb

UP = Vector((0, 0, 1))
TALL = 6.0
SIDES = 8

CULM_LOW, CULM, CULM_HIGH = srgb("#7d9a45"), srgb("#5f9c45"), srgb("#8cc25a")
CULM_DEEP, WAX, RIDGE = srgb("#2c5f2f"), srgb("#d3dfb4"), srgb("#a8b26a")
LEAF = [srgb(c) for c in ("#143222", "#27583a", "#47853f", "#83b552", "#c6dc83")]
LEAF_DRY = srgb("#b9a55a")
SHEATH_LOW, SHEATH, SHEATH_TIP = srgb("#c9b483"), srgb("#8a6242"), srgb("#5a3a35")
SHEATH_BLADE = srgb("#7fae55")


def lerp(a, b, t):
    return a + (b - a) * t


def tone(stops, t):
    x = min(1.0, max(0.0, t)) * (len(stops) - 1)
    i = min(int(x), len(stops) - 2)
    return mix(stops[i], stops[i + 1], x - i)


def girth(z):
    return 0.080 * (1 - 0.8 * (max(0.0, z) / TALL) ** 1.35)


def joints():
    """Heights of the joints: close together at the foot, wide apart in the middle, and closer again towards the tip."""
    out, z = [], 0.05
    while z < TALL - 0.12:
        out.append(z)
        share = z / TALL
        z += 0.24 + 0.27 * math.sin(math.pi * min(1.0, share * 1.1 + 0.12)) ** 0.8
    return out


def culm(geo, rng, heights):
    rows, paint = [], []

    def row(z, thick, color):
        r = girth(z) * thick
        # Every piece grows a little to the other side.
        sway = 0.009 * noise.noise(Vector((z * 0.9, 3.1, 0))), 0.009 * noise.noise(Vector((z * 0.9, 9.7, 0)))
        rows.append([Vector((math.cos(TAU * i / SIDES) * r + sway[0], math.sin(TAU * i / SIDES) * r + sway[1], z)) for i in range(SIDES)])
        for i in range(SIDES):
            streak = 1.0 + 0.12 * noise.noise(Vector((i * 1.7, z * 1.3, 5.0)))
            paint.append(scale_color(color, streak))

    row(-0.35, 1.02, scale_color(CULM_LOW, 0.5))
    for k, z in enumerate(heights):
        share = z / TALL
        skin = mix(CULM_LOW, CULM, share * 4) if share < 0.25 else mix(CULM, CULM_HIGH, (share - 0.25) * 1.2)
        row(z - 0.020, 1.0, mix(skin, WAX, 0.78 * rng.uniform(0.7, 1.0)))
        row(z, 1.14, mix(RIDGE, WAX, 0.25))
        row(z + 0.020, 0.97, mix(CULM_DEEP, skin, 0.35))
        top = heights[k + 1] if k + 1 < len(heights) else TALL
        row(lerp(z, top, 0.42), 0.985, skin)
    row(TALL, 0.5, CULM_HIGH)
    n = SIDES
    verts = [v for r in rows for v in r]
    faces = [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for k in range(len(rows) - 1) for i in range(n)]
    base = len(geo.colors)
    geo.add((verts, faces), mat="M_Leaf", closed=False, data=(0.0, 0.0))
    geo.colors[base:] = paint
    # Both ends are out of sight: one is in the ground, the other among leaves.


def leaf(geo, at, along, long, wide, shade, phase, hang, axis_out):
    """A narrow blade folded along its middle, which hangs from its stalk."""
    along = along.normalized()
    side = along.cross(UP)
    if side.length < 1e-3:
        side = Vector((1, 0, 0))
    side.normalize()
    over = side.cross(along).normalized()
    middle = at + along * long * 0.38 + UP * 0.012
    points = [at, middle - side * wide * 0.5 + over * wide * 0.2, at + along * long - UP * long * 0.16, middle + side * wide * 0.5 + over * wide * 0.2]
    # Lit as part of the spray, not one by one.
    soft = (axis_out * 0.75 + UP * 0.55 + over * 0.6).normalized()
    dry = 0.55 if shade > 0.93 else 0.0
    base = len(geo.colors)
    geo.add((points, [(0, 1, 2), (0, 2, 3)]), mat="M_Leaf", closed=False, normals=[soft] * 4)
    geo.colors[base:] = [mix(tone(LEAF, t), LEAF_DRY, dry) for t in (shade * 0.55, shade * 0.82, min(1.0, shade * 1.1), shade * 0.9)]
    geo.data[base:] = [(hang * 0.6, phase), (hang * 0.8, phase), (min(1.0, hang + 0.25), phase), (hang * 0.8, phase)]


def branch(geo, rng, z, azimuth, long, phase):
    out = Vector((math.cos(azimuth), math.sin(azimuth), 0))
    side = Vector((-out.y, out.x, 0))
    start = out * girth(z) * 0.6 + UP * z
    bend = rng.uniform(-0.18, 0.18)
    spots = [start,
             start + out * long * 0.36 + UP * long * 0.40 + side * bend * long * 0.3,
             start + out * long * 0.74 + UP * long * 0.58 + side * bend * long * 0.7,
             start + out * long * 1.02 + UP * long * 0.50 + side * bend * long]
    thick = [0.012, 0.009, 0.006, 0.003]
    n = 3
    rows = []
    for k, p in enumerate(spots):
        ahead = (spots[min(3, k + 1)] - spots[max(0, k - 1)]).normalized()
        a = ahead.cross(side).normalized()
        b = ahead.cross(a).normalized()
        rows.append([p + (a * math.cos(TAU * i / n) + b * math.sin(TAU * i / n)) * thick[k] for i in range(n)])
    verts = [v for r in rows for v in r]
    faces = [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for k in range(3) for i in range(n)]
    base = len(geo.colors)
    geo.add((verts, faces), mat="M_Leaf", closed=False)
    geo.colors[base:] = [mix(CULM_DEEP, CULM_HIGH, k / 3) for k in range(4) for _ in range(n)]
    geo.data[base:] = [(0.02 + 0.3 * (k / 3) ** 2, phase) for k in range(4) for _ in range(n)]

    def along(t):
        x = min(2.999, t * 3)
        i = int(x)
        return spots[i].lerp(spots[i + 1], x - i), (spots[i + 1] - spots[i]).normalized()

    sprays = max(4, round(long * 7.4))
    for k in range(sprays):
        t = lerp(0.34, 1.0, (k + rng.uniform(0.1, 0.9)) / sprays)
        at, ahead = along(t)
        way = 1 if k % 2 else -1
        count = rng.choice((3, 4, 4, 5))
        for j in range(count):
            fan = (j - (count - 1) / 2) * 0.42 + way * rng.uniform(0.25, 0.6)
            flat = (Matrix.Rotation(fan, 3, "Z") @ Vector((ahead.x, ahead.y, 0))).normalized()
            down = rng.uniform(0.1, 0.62) + 0.16 * abs(fan)
            reach = rng.uniform(0.25, 0.40)
            height = z + long * 0.5
            shade = 0.38 + 0.26 * t + 0.16 * height / TALL + rng.uniform(-0.14, 0.2) - 0.10 * down
            leaf(geo, at, flat - UP * down, reach, rng.uniform(0.050, 0.068), shade, phase, 0.12 + 0.34 * t * t, flat)


def stalk():
    rng = random.Random(11)
    geo = Geo()
    heights = joints()
    culm(geo, rng, heights)
    turn = 0.4
    high = [z for z in heights if z > 1.75]
    for k, z in enumerate(high):
        share = (z - 1.75) / (TALL - 1.75)
        long = lerp(0.98, 0.42, share) * rng.uniform(0.86, 1.12) * (0.72 if k == 0 else 1.0)
        # Branches come out on alternate sides, one stronger than the other.
        turn += math.pi + rng.uniform(-0.5, 0.5)
        branch(geo, rng, z, turn, long, rng.random())
        branch(geo, rng, z + 0.01, turn + rng.choice((-1, 1)) * rng.uniform(0.7, 1.2), long * rng.uniform(0.62, 0.82), rng.random())
    # The tip is a spray of its own.
    for j in range(9):
        a = TAU * j / 9 + rng.uniform(-0.3, 0.3)
        out = Vector((math.cos(a), math.sin(a), 0))
        leaf(geo, UP * (TALL - 0.05 * (j % 3)), out + UP * rng.uniform(-0.1, 0.9), rng.uniform(0.24, 0.36), 0.05, rng.uniform(0.62, 0.9), 0.5, 0.3, out)
    return geo.build("bamboo_stalk", sharp=180)


def shoot():
    """A shoot as it breaks through: sheath over sheath, each with a small green blade at its tip."""
    rng = random.Random(5)
    geo = Geo()
    tall, wide = 0.52, 0.095

    def body(z):
        return wide * (1 - (z / tall) ** 1.7) ** 0.62 if z < tall else 0.0

    rows = [Vector((0, 0, 0))]
    rings, paint = [], []
    for k in range(8):
        z = lerp(-0.12, tall * 0.985, k / 7)
        r = body(max(0.0, z))
        rings.append([Vector((math.cos(TAU * i / 8) * r, math.sin(TAU * i / 8) * r, z)) for i in range(8)])
        paint += [scale_color(mix(SHEATH_LOW, SHEATH, max(0.0, z) / tall * 1.4), 0.8)] * 8
    verts = [v for r in rings for v in r]
    faces = [(k * 8 + i, k * 8 + (i + 1) % 8, k * 8 + 8 + (i + 1) % 8, k * 8 + 8 + i) for k in range(7) for i in range(8)]
    base = len(geo.colors)
    geo.add((verts, faces), mat="M_Leaf", closed=False)
    geo.colors[base:] = paint
    del rows
    for k in range(9):
        z = lerp(0.02, tall * 0.74, k / 8)
        a = k * 2.4
        out = Vector((math.cos(a), math.sin(a), 0))
        side = Vector((-out.y, out.x, 0))
        r = body(z) * 1.05 + 0.004
        up = lerp(0.19, 0.13, k / 8)
        r2 = body(min(tall * 0.97, z + up * 0.55)) * 1.12 + 0.005
        r3 = body(min(tall * 0.985, z + up)) * 1.2 + 0.010
        points = [out * r * 0.7 - side * r * 0.86 + UP * z, out * r * 1.08 + UP * (z - 0.012), out * r * 0.7 + side * r * 0.86 + UP * z,
                  out * r2 * 0.86 - side * r2 * 0.55 + UP * (z + up * 0.55), out * r2 * 1.10 + UP * (z + up * 0.55), out * r2 * 0.86 + side * r2 * 0.55 + UP * (z + up * 0.55),
                  out * r3 + UP * (z + up)]
        blade = out * (r3 + 0.035) + UP * (z + up + 0.075) + side * rng.uniform(-0.02, 0.02)
        base = len(geo.colors)
        geo.add((points + [out * r3 - side * 0.010 + UP * (z + up - 0.012), blade, out * r3 + side * 0.010 + UP * (z + up - 0.012)],
                 [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 6), (4, 5, 6), (7, 9, 8)]), mat="M_Leaf", closed=False)
        low, mid, tip = mix(SHEATH_LOW, SHEATH, 0.25), mix(SHEATH, SHEATH_TIP, 0.2), SHEATH_TIP
        geo.colors[base:] = [scale_color(low, 0.75), low, scale_color(low, 0.75), scale_color(mid, 0.85), mid, scale_color(mid, 0.85), tip, SHEATH_BLADE, mix(SHEATH_BLADE, LEAF[4], 0.4), SHEATH_BLADE]
    return geo.build("bamboo_shoot", sharp=180)


def build(out_dir):
    objects = [stalk(), shoot()]
    for obj in objects:
        scene.bake_ao([obj], distance=0.5, strength=0.55, rays=32)
    scene.export_glb(os.path.join(out_dir, "grove.glb"), objects)
