"""The ice of winter where it matters: what closes round a body, and what swims in a hole.

`ice_shell` stands round a body that is one metre high and one metre thick on each side of its middle, and is stretched to fit whoever is
in it: a ring of six-sided crystals that lean on each other out of a mound of rime. `ice_floe` is one slab, broken off all round.

COLOR_0: red is how pale the ice is, green how far up a vertex stands, blue its own shade.
"""

import math
import os
import random

from mathutils import Vector, noise

from lib import scene
from lib.geo import TAU, Geo, lathe, loft


def pale(seed):
    """Dark and clear at the root, white where it was broken and at the tips."""

    def color(p, *_):
        up = min(1.0, max(0.0, p.z))
        grain = 0.5 + 0.5 * noise.noise(Vector((p.x * 5 + seed, p.y * 5, p.z * 3)))
        return (min(1.0, 0.25 + 0.55 * up + 0.25 * grain), up, grain)

    return color


def crystal(geo, rng, root, way, long, thick, seed):
    way = way.normalized()
    side = way.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
    other = way.cross(side)
    turn = rng.uniform(0, TAU)
    rows = []
    for share, wide in ((-0.08, 1.0), (0.45, 0.92), (0.72, 0.78)):
        row = []
        for i in range(6):
            a = turn + TAU * i / 6
            # The shoulders of the faces do not all end at the same height.
            up = share + (0.10 * ((i * 2) % 3) - 0.10 if share > 0.6 else 0.0)
            row.append(root + way * (long * up) + (side * math.cos(a) + other * math.sin(a)) * thick * wide)
        rows.append(row)
    tip = root + way * long + side * (thick * 0.2)
    rows.append([tip + (side * math.cos(turn + TAU * i / 6) + other * math.sin(turn + TAU * i / 6)) * thick * 0.04 for i in range(6)])
    geo.add(loft(rows, True, True), pale(seed), "M_Stone")


def add_shell(geo):
    rng = random.Random(4)
    # Rime round the feet.
    mound = [(1.32, -0.03), (1.20, 0.05), (1.02, 0.10), (0.86, 0.09), (0.70, 0.02)]
    verts, faces = lathe(mound, 22, False, False)
    bent = [Vector(v) * 1.0 for v in verts]
    for v in bent:
        k = 1 + 0.16 * noise.noise(Vector((v.x * 1.7, v.y * 1.7, 4)))
        v.x, v.y = v.x * k, v.y * k
    geo.add((bent, faces), pale(1), "M_Stone")
    # Tall ones that hold him, and short ones that have only grown on them.
    for k in range(8):
        a = TAU * (k + rng.uniform(-0.22, 0.22)) / 8
        out = Vector((math.cos(a), math.sin(a), 0))
        lean = rng.uniform(-0.16, 0.10)
        crystal(geo, rng, out * rng.uniform(0.80, 0.94), Vector((out.x * lean, out.y * lean, 1)), rng.uniform(0.52, 0.98), rng.uniform(0.17, 0.25), k)
    for k in range(9):
        a = TAU * (k + 0.5 + rng.uniform(-0.3, 0.3)) / 9
        out = Vector((math.cos(a), math.sin(a), 0))
        crystal(geo, rng, out * rng.uniform(1.0, 1.14), Vector((out.x * 0.55, out.y * 0.55, 1)), rng.uniform(0.20, 0.42), rng.uniform(0.09, 0.15), 20 + k)


def add_floe(geo):
    """One metre from the middle to its furthest corner."""
    rng = random.Random(11)
    corners = []
    for k in range(7):
        a = TAU * (k + rng.uniform(-0.3, 0.3)) / 7
        corners.append((math.cos(a) * rng.uniform(0.72, 1.0), math.sin(a) * rng.uniform(0.72, 1.0)))
    rows = [[Vector((x * k, y * k, z)) for x, y in corners] for k, z in ((0.80, -0.16), (0.98, -0.04), (1.0, 0.03), (0.93, 0.055))]

    def color(p, *_):
        grain = 0.5 + 0.5 * noise.noise(Vector((p.x * 3, p.y * 3, 2)))
        edge = min(1.0, math.hypot(p.x, p.y))
        return (0.30 + 0.35 * grain + 0.35 * edge ** 4, min(1.0, max(0.0, (p.z + 0.16) / 0.215)), grain)

    geo.add(loft(rows, True, True), color, "M_Stone")


def build(out_dir):
    made = []
    for name, add in (("ice_shell", add_shell), ("ice_floe", add_floe)):
        geo = Geo()
        add(geo)
        made.append(geo.build(name, sharp=20))
        print("ICE", name, geo.triangles())
    scene.export_glb(os.path.join(out_dir, "ice.glb"), made)
