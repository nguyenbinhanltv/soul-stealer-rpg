"""The shore trees: two old trunks, a crown for each season, and the petals, leaves and flakes in the air.

A tree starts as limbs: lines with a thickness, drawn by hand for character and
then forked by seeded rules. The bark, every crown and the snow all grow from
the same limbs, so they fit each other exactly.
"""

import math
import os
import random
from dataclasses import dataclass

import numpy as np
from mathutils import Matrix, Vector, noise

from lib import scene
from lib.geo import TAU, Geo, loft, mix, scale_color, srgb

UP = Vector((0, 0, 1))

BARK_DEEP, BARK, BARK_PALE = srgb("#241915"), srgb("#6b5345"), srgb("#a8917d")
BARK_YOUNG, LICHEN = srgb("#54392f"), srgb("#989b86")
MOSS_DARK, MOSS_LIGHT = srgb("#353f1f"), srgb("#6c7a3a")

# From the shade inside a crown to the leaves that catch the light.
BLOSSOM = [srgb(c) for c in ("#55283f", "#a4597c", "#e8a2ba", "#facdda", "#fff4f6")]
BLOSSOM_HEART, BUD = srgb("#b3245a"), srgb("#d8457a")
FRESH_LEAF, BRONZE_LEAF = srgb("#8fb04a"), srgb("#a9694a")
WILLOW = [srgb(c) for c in ("#0a2a20", "#1c5a3a", "#47913f", "#93c24b", "#e3ee92")]
BAMBOO_DEEP, BAMBOO, BAMBOO_PALE, BAMBOO_CUT = srgb("#2f6b34"), srgb("#6fae4a"), srgb("#d7e3a0"), srgb("#f3ecc4")
MAPLE = [srgb(c) for c in ("#2c0912", "#74101c", "#b41a1e", "#e04a22", "#f58f32")]
MAPLE_GOLD = srgb("#f7b045")
SNOW = [srgb(c) for c in ("#93abc8", "#c3d3e6", "#e6eef8", "#fbfdff", "#ffffff")]


# --- Small maths --------------------------------------------------------------

def ramp(a, b, x):
    """0 at a, 1 at b, smooth between; a may be larger than b."""
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def tone(stops, t):
    """Colour a share t of the way through evenly spaced stops."""
    x = min(1.0, max(0.0, t)) * (len(stops) - 1)
    i = min(int(x), len(stops) - 2)
    return mix(stops[i], stops[i + 1], x - i)


def fbm(p, scale, seed):
    return noise.fractal(Vector(p) * scale + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, 3)


def wander(p):
    """A smooth random vector. mathutils' own noise_vector differs from one run of Blender to the next."""
    return Vector([noise.noise(p + UP * k) for k in (0.0, 31.7, 67.3)])


def spline(points):
    """A smooth line through the points, densely sampled."""
    p = [Vector(q) for q in points]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for k in range(12):
            t = k / 12
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [*out, p[-2]]


def walked(line):
    """Distance along the line at each of its points."""
    out = [0.0]
    for a, b in zip(line, line[1:]):
        out.append(out[-1] + (b - a).length)
    return out


def resample(line, step):
    """The same line cut into equal pieces of about `step` metres."""
    far = walked(line)
    count = max(2, round(far[-1] / step))
    out, k = [], 0
    for i in range(count + 1):
        want = far[-1] * i / count
        while k < len(line) - 2 and far[k + 1] < want:
            k += 1
        out.append(line[k].lerp(line[k + 1], (want - far[k]) / max(1e-9, far[k + 1] - far[k])))
    return out


# --- Limbs --------------------------------------------------------------------

@dataclass
class Limb:
    line: list
    radii: list
    rank: int  # 0 trunk, 1 limb, 2 branch, 3 twig
    parent_radius: float = 0.0
    clear: float = 0.0  # distance along it at which it comes out of its parent

    def at(self, t):
        """Point, direction and radius a share t of the way along."""
        x = min(len(self.line) - 1.001, max(0.0, t * (len(self.line) - 1)))
        i = int(x)
        a, b = self.line[i], self.line[i + 1]
        return a.lerp(b, x - i), (b - a).normalized(), lerp(self.radii[i], self.radii[i + 1], x - i)

    @property
    def length(self):
        return walked(self.line)[-1]


@dataclass
class Plan:
    """A tree as drawn."""
    seed: int
    trunk: list  # (x, y, z, radius)
    limbs: list  # (index of the parent limb or None for the trunk, share along it, points, radius at the fork)
    twist: float  # turns of the bark from root to tip
    roots: list  # (bearing in degrees, reach)
    burls: list  # (share along the trunk, bearing in radians, height)


@dataclass
class Tree:
    plan: Plan
    trunk: Limb
    leader: Limb
    limbs: list
    branches: list
    twigs: list


def gnarl(line, amount, seed):
    """Knocks a line about, more towards its end, as years of wind do."""
    n = len(line) - 1
    return [p + wander(p * 2.3 + Vector((seed * 3.7, seed * 1.9, 0))) * amount * ramp(0, 0.35, i / n)
            for i, p in enumerate(line)]


def taper(count, start, end, power=0.8):
    return [lerp(start, end, (i / count) ** power) for i in range(count + 1)]


def leave(parent, share, points, radius, step, rank, seed, wobble):
    """A limb that parts from its parent: it follows the parent's own direction before it bends away."""
    start, along, thick = parent.at(share)
    away = (Vector(points[0]) - start).normalized()
    lead = start + along * thick * 0.6 + away * thick * 1.1
    line = resample(gnarl(spline([start, lead, *points]), wobble, seed), step)
    core, fine = resample(parent.line, 0.06), resample(line, 0.04)
    clear = next(far for far, p in zip(walked(fine), fine) if min((p - q).length for q in core) > thick)
    return Limb(line, taper(len(line) - 1, radius, (0.0, 0.014, 0.008, 0.004)[rank]), rank, thick, clear)


def turned(direction, degrees):
    return Matrix.Rotation(math.radians(degrees), 3, "Z") @ direction


def sprout(limb, rng, seed):
    """Side branches along the outer part of a limb. They alternate and spread flat, which makes a tier."""
    out = []
    count = max(3, round(limb.length / 0.46))
    side = rng.choice((-1, 1))
    for i in range(count):
        share = lerp(0.34, 0.9, (i + rng.uniform(0.15, 0.85)) / count)
        start, along, thick = limb.at(share)
        flat = Vector((along.x, along.y, 0)).normalized()
        away = turned(flat, side * rng.uniform(48, 76))
        side = -side
        reach = min(0.98, limb.length * 0.42) * lerp(1.15, 0.65, share) * rng.uniform(0.82, 1.15)
        rise = rng.uniform(0.08, 0.3) * reach
        dip = rng.uniform(-0.06, 0.05)
        points = [start + away * reach * 0.42 + flat * reach * 0.1 + UP * (rise * 0.4 + dip),
                  start + away * reach * 0.78 + flat * reach * 0.34 + UP * (rise * 0.6 + dip * 0.5),
                  start + away * reach + flat * reach * 0.66 + UP * (rise + 0.07)]
        out.append(leave(limb, share, points, max(0.017, thick * 0.55), 0.28, 2, seed + i * 1.7, 0.07))
    return out


def fork(branch, rng, seed, count):
    """Twigs near the end of a branch, sweeping forwards and up."""
    out = []
    side = rng.choice((-1, 1))
    for i in range(count):
        share = lerp(0.4, 0.92, (i + rng.uniform(0.2, 0.8)) / count)
        start, along, thick = branch.at(share)
        away = turned(along, side * rng.uniform(28, 52))
        side = -side
        reach = rng.uniform(0.28, 0.46)
        points = [start + away * reach * 0.5 + UP * rng.uniform(-0.02, 0.05),
                  start + away * reach * 0.8 + along * reach * 0.25 + UP * rng.uniform(0.05, 0.16)]
        out.append(leave(branch, share, points, max(0.008, thick * 0.55), 0.24, 3, seed + i, 0.03))
    return out


def trunk_radii(drawn, line):
    """Thickness along the resampled trunk, read off the drawn points."""
    marks, k = [], 0
    for x, y, z, r in drawn:
        p = Vector((x, y, z))
        k = min(range(k, len(line)), key=lambda i: (line[i] - p).length)
        marks.append((k, r))
    out = []
    for i in range(len(line)):
        a, b = next(((m, n) for m, n in zip(marks, marks[1:]) if m[0] <= i <= n[0]), (marks[-1], marks[-1]))
        out.append(lerp(a[1], b[1], (i - a[0]) / max(1, b[0] - a[0])))
    return out


def grow(plan):
    rng = random.Random(plan.seed)
    line = resample(spline([p[:3] for p in plan.trunk]), 0.215)
    trunk = Limb(line, trunk_radii(plan.trunk, line), 0)
    limbs = []
    for i, (parent, share, points, radius) in enumerate(plan.limbs):
        origin = trunk if parent is None else limbs[parent]
        limbs.append(leave(origin, share, points, radius, 0.25, 1, plan.seed + i, 0.08))
    top = len(line) * 62 // 100
    leader = Limb(trunk.line[top:], trunk.radii[top:], 1)
    branches = [b for i, limb in enumerate([*limbs, leader]) for b in sprout(limb, rng, plan.seed + i * 11)]
    twigs = [t for i, limb in enumerate([*branches, *limbs, leader]) for t in fork(limb, rng, plan.seed + i * 5, 1)]
    return Tree(plan, trunk, leader, limbs, branches, twigs)


# --- The two trees ------------------------------------------------------------

TREE_PLANS = {
    # An old cherry: a heavy trunk that leans out, thinks better of it and throws one long arm over the water.
    "a": Plan(
        seed=11,
        trunk=[(0, 0, -0.24, 0.37), (0.02, 0, 0.12, 0.33), (0.13, -0.03, 0.55, 0.27), (0.25, 0.02, 1.0, 0.245),
               (0.16, 0.08, 1.45, 0.235), (0.02, 0.06, 1.85, 0.19), (0.16, -0.02, 2.35, 0.155), (0.42, 0.0, 2.85, 0.125),
               (0.36, 0.08, 3.4, 0.095), (0.06, 0.06, 3.9, 0.065), (0.12, -0.04, 4.4, 0.036), (0.28, 0.0, 4.78, 0.012)],
        limbs=[
            (None, 0.29, [(-0.42, -0.06, 1.86), (-0.95, -0.3, 2.14), (-1.5, -0.3, 2.2), (-2.02, 0.02, 2.44),
                          (-2.5, 0.02, 2.5)], 0.15),
            (None, 0.40, [(0.3, -0.5, 2.36), (0.12, -1.05, 2.66), (0.38, -1.58, 2.74), (0.3, -2.05, 2.86)], 0.095),
            (None, 0.52, [(0.92, -0.1, 2.88), (1.42, -0.32, 2.98), (1.95, -0.16, 3.2), (2.4, -0.2, 3.22)], 0.1),
            (None, 0.58, [(0.42, 0.62, 3.2), (0.2, 1.14, 3.36), (0.5, 1.62, 3.5), (0.5, 2.05, 3.52)], 0.085),
            (None, 0.72, [(-0.28, 0.06, 3.72), (-0.8, -0.16, 3.92), (-1.24, 0.06, 4.0), (-1.6, 0.0, 4.02)], 0.062),
            (None, 0.80, [(0.55, -0.3, 4.1), (0.98, -0.34, 4.28), (1.34, -0.5, 4.3)], 0.046),
            (0, 0.30, [(-0.98, 0.32, 2.5), (-1.12, 0.86, 2.78), (-1.45, 1.3, 2.84)], 0.075),
        ],
        twist=0.55,
        roots=[(24, 0.92), (95, 0.72), (146, 0.98), (214, 1.05), (266, 0.75), (334, 1.0)],
        burls=[(0.24, 0.4, 0.05), (0.33, 3.6, 0.04)],
    ),
    # A maple the wind has bent into an S, with a second stem that parted from it when both were young.
    "b": Plan(
        seed=29,
        trunk=[(0, 0, -0.24, 0.35), (0.0, 0, 0.12, 0.31), (-0.1, 0.03, 0.55, 0.24), (-0.34, 0.06, 1.05, 0.205),
               (-0.58, 0.02, 1.6, 0.185), (-0.56, -0.08, 2.15, 0.165), (-0.24, -0.1, 2.65, 0.14), (0.12, 0.0, 3.1, 0.115),
               (0.3, 0.06, 3.6, 0.09), (0.18, 0.06, 4.15, 0.06), (0.04, 0.0, 4.65, 0.034), (0.12, 0.0, 5.02, 0.012)],
        limbs=[
            (None, 0.12, [(0.36, 0.05, 1.3), (0.55, 0.16, 1.8), (0.68, 0.34, 2.22), (1.02, 0.47, 2.52), (1.48, 0.5, 2.66),
                          (2.0, 0.38, 2.82), (2.35, 0.42, 2.84)], 0.135),
            (None, 0.345, [(-1.06, -0.14, 2.08), (-1.58, -0.04, 2.2), (-2.08, -0.28, 2.42), (-2.46, -0.22, 2.44)], 0.1),
            (None, 0.47, [(-0.52, -0.66, 2.8), (-0.3, -1.22, 2.98), (-0.56, -1.7, 3.04), (-0.5, -2.0, 3.06)], 0.085),
            (None, 0.555, [(-0.12, 0.6, 3.22), (-0.42, 1.14, 3.42), (-0.28, 1.66, 3.46), (-0.4, 1.95, 3.5)], 0.08),
            (None, 0.65, [(0.78, -0.18, 3.56), (1.24, -0.46, 3.72), (1.72, -0.4, 3.76)], 0.065),
            (None, 0.76, [(-0.26, 0.04, 4.2), (-0.74, -0.14, 4.34), (-1.18, 0.0, 4.36)], 0.048),
            (None, 0.79, [(0.3, 0.36, 4.42), (0.24, 0.76, 4.6), (0.44, 1.08, 4.62)], 0.042),
            (0, 0.52, [(0.96, 0.9, 2.62), (0.86, 1.36, 2.8)], 0.055),
        ],
        twist=-0.7,
        roots=[(36, 0.78), (84, 1.0), (153, 0.92), (205, 0.74), (275, 1.05), (326, 0.88)],
        burls=[(0.3, 2.9, 0.045)],
    ),
}


# --- Bark ---------------------------------------------------------------------

FLUTES = 6
TRUNK_SIDES = FLUTES * 3


def skin(line, radii, sides, swell=lambda k, a: 1.0, turn=lambda k: 0.0):
    """Sweeps a ring along a line and closes it in a point.

    sides   points on each ring; a ring may have half as many as the one before
    swell   factor on the radius for ring k at angle a
    Returns the shape and, per vertex, (ring, angle, outward direction).
    """
    n = len(line) - 1
    counts = [sides(k) for k in range(n)] if callable(sides) else [sides] * n
    x = Vector((1, 0, 0)) if abs((line[1] - line[0]).normalized().x) < 0.9 else Vector((0, 1, 0))
    verts, marks, rows, faces = [], [], [], []
    for k in range(n):
        along = (line[k + 1] - line[max(0, k - 1)]).normalized()
        x = (x - along * x.dot(along)).normalized()
        y = along.cross(x)
        rows.append(range(len(verts), len(verts) + counts[k]))
        for i in range(counts[k]):
            a = TAU * i / counts[k]
            out = x * math.cos(a + turn(k)) + y * math.sin(a + turn(k))
            verts.append(line[k] + out * radii[k] * swell(k, a))
            marks.append((k, a, out))
    for low, high in zip(rows, rows[1:]):
        m, w = len(low), len(high)
        for i in range(w):
            if m == w:
                faces.append((low[i], low[(i + 1) % m], high[(i + 1) % w], high[i]))
            else:
                faces.append((low[2 * i], low[2 * i + 1], high[i]))
                faces.append((low[2 * i + 1], low[(2 * i + 2) % m], high[(i + 1) % w], high[i]))
    tip = len(verts)
    verts.append(line[n].copy())
    marks.append((n, 0.0, (line[n] - line[n - 1]).normalized()))
    faces += [(rows[-1][i], rows[-1][(i + 1) % counts[-1]], tip) for i in range(counts[-1])]
    return (verts, faces), marks


def weathered(p, out, relief, young):
    """Bark at a point: dark in the furrows, pale on the ridges, mossy near the ground and where rain settles."""
    c = mix(BARK_DEEP, BARK, ramp(-1.0, 0.3, relief))
    c = mix(c, BARK_PALE, 0.8 * ramp(0.2, 1.2, relief + 0.6 * fbm(p, 3.1, 2)))
    c = mix(c, BARK_YOUNG, 0.8 * young)
    c = scale_color(c, 1.0 + 0.35 * fbm(p, 6.0, 3))
    c = mix(c, LICHEN, 0.45 * (1 - young) * ramp(0.24, 0.4, fbm(p, 4.2, 9)))
    damp = 0.8 * ramp(0.75, 0.0, p.z) + 0.3 * ramp(0.2, 0.9, out.z) * ramp(2.6, 1.0, p.z)
    moss = ramp(0.42, 0.85, damp + 0.25 * out.z + 0.75 * fbm(p, 2.9, 6)) * (1 - young)
    return mix(c, mix(MOSS_DARK, MOSS_LIGHT, 0.35 + 0.4 * out.z + 0.7 * fbm(p, 8.0, 7)), 0.8 * moss)


def add_bark(geo, shape, colors, closed=True):
    geo.add(shape, mat="M_Wood", closed=closed)
    geo.colors[-len(colors):] = colors


def add_trunk(geo, tree):
    """The trunk: fluted like a rope, each strand running down into a root."""
    plan, trunk = tree.plan, tree.trunk
    rng = random.Random(plan.seed + 1)
    strands = [rng.uniform(0.65, 1.35) for _ in range(FLUTES)]
    n = len(trunk.line) - 1
    slender = next(k for k, r in enumerate(trunk.radii) if r < 0.115)

    def relief(a):
        strand = a / TAU * FLUTES
        return -math.cos(TAU * strand) * strands[round(strand) % FLUTES]

    def swell(k, a):
        z, t = trunk.line[k].z, k / n
        depth = (0.1 + 0.2 * ramp(0.55, 0.0, z)) * ramp(slender + 1, slender - 3, k)
        flare = 1.0 + 0.5 * ramp(0.5, -0.05, z) ** 1.6
        lump = sum(h * math.exp(-((t - at) / 0.055) ** 2 - (1 - math.cos(a - side)) * 3) / trunk.radii[k]
                   for at, side, h in plan.burls)
        return flare * (1.0 + depth * relief(a)) + lump

    shape, marks = skin(trunk.line, trunk.radii, lambda k: TRUNK_SIDES if k <= slender else TRUNK_SIDES // 2, swell,
                        lambda k: plan.twist * TAU * k / n)
    add_bark(geo, shape, [weathered(p, out, relief(a) + 0.5 * fbm(p, 5, 1), ramp(0.5, 0.95, k / n))
                          for p, (k, a, out) in zip(shape[0], marks)])


# Across a root, from one side to the other: (share of its width, drop below the crest per width, further drop in
# metres, relief of the bark). The sides end well below ground, because the shore is never level.
ROOT_PROFILE = ((1.5, 0.5, 0.3, -0.8), (0.8, 0.5, 0.0, 0.2), (0.0, 0.0, 0.0, 0.7), (-0.8, 0.5, 0.0, 0.2),
                (-1.5, 0.5, 0.3, -0.8))


def add_roots(geo, tree):
    """Ridges that run out from the strands of the trunk, grip the ground and dive under it."""
    rng = random.Random(tree.plan.seed + 2)
    for bearing, reach in tree.plan.roots:
        heading = math.radians(bearing)
        p = Vector((math.cos(heading), math.sin(heading), 0)) * 0.1
        crest = [p + UP * 0.66]
        for step, z in ((0.3, 0.32), (0.22, 0.2), (0.22, 0.15), (0.2, 0.07), (0.2, -0.16)):
            heading += rng.uniform(-0.32, 0.32)
            p = p + Vector((math.cos(heading), math.sin(heading), 0)) * step * reach
            crest.append(p + UP * z)
        line = resample(spline(crest), 0.24)
        rows, colors = [], []
        for k, wide in enumerate(taper(len(line) - 1, 0.17, 0.03)):
            along = line[min(len(line) - 1, k + 1)] - line[max(0, k - 1)]
            side = UP.cross(along).normalized()
            rows.append([line[k] + side * x * wide - UP * (drop * wide + sink) for x, drop, sink, _ in ROOT_PROFILE])
            colors += [weathered(v, (side * x + UP * (1 - abs(x) / 1.5)).normalized(), relief, 0.0)
                       for v, (x, _, _, relief) in zip(rows[-1], ROOT_PROFILE)]
        add_bark(geo, loft(rows, closed=False), colors, closed=False)


def add_limb(geo, limb, sides, seed):
    """A limb with a collar where it leaves its parent, never so wide that it shows on the parent's far side."""
    step = limb.length / (len(limb.line) - 1)
    ridges = max(1, sides // 3)
    flare = min(0.8 if limb.rank == 1 else 0.35, 0.82 * limb.parent_radius / limb.radii[0] - 1)

    def swell(k, a):
        collar = 1.0 + flare * math.exp(-max(0.0, k * step - limb.clear) / max(0.03, limb.radii[0] * 1.4))
        return collar * (1.0 + 0.1 * math.cos(ridges * a + seed) + 0.18 * fbm(limb.line[k] + Vector((a, 0, 0)), 3.0, seed))

    shape, marks = skin(limb.line, limb.radii, sides, swell)
    add_bark(geo, shape, [weathered(p, out, 0.9 * math.cos(ridges * a + seed), ramp(0.09, 0.025, limb.radii[k]))
                          for p, (k, a, out) in zip(shape[0], marks)])


def trunk_object(name, tree):
    geo = Geo()
    add_trunk(geo, tree)
    add_roots(geo, tree)
    for sides, limbs in ((6, tree.limbs), (4, tree.branches), (3, tree.twigs)):
        for i, limb in enumerate(limbs):
            add_limb(geo, limb, sides, i)
    obj = geo.build(f"trunk_{name}", sharp=170)
    scene.bake_ao([obj], distance=0.7, strength=0.8, rays=48, floor=-0.02)
    return obj


# --- Clumps -------------------------------------------------------------------

@dataclass
class Clump:
    """A cloud of leaves round the end of a branch."""
    center: Vector
    size: Vector  # half its width, depth and height
    phase: float
    hue: float  # -1..1, how the whole clump leans within the season's colours

    def depth(self, p):
        """0 at the centre, 1 on the surface."""
        q = p - self.center
        return Vector((q.x / self.size.x, q.y / self.size.y, q.z / self.size.z)).length

    def surface(self, d, share=1.0):
        """Where a direction from the centre meets the lumpy surface."""
        lump = share * (1.0 + 0.3 * noise.noise(d * 1.9 + self.center * 3.1))
        return self.center + Vector((d.x * self.size.x, d.y * self.size.y, d.z * self.size.z)) * lump

    def outward(self, p):
        q = p - self.center
        return Vector((q.x / self.size.x ** 2, q.y / self.size.y ** 2, q.z / self.size.z ** 2)).normalized()


def clumps_of(tree, width):
    """Clouds round the ends of limbs and branches, leaving out those that would only fill a neighbour."""
    rng = random.Random(tree.plan.seed + 3)
    tips = [(limb.at(0.97)[0], 1.0) for limb in [*tree.limbs, tree.leader]]
    tips += [(branch.at(0.86)[0], 1.0) for branch in tree.branches]
    out = []
    for p, scale in tips:
        r = width * scale * rng.uniform(0.82, 1.2) * lerp(1.08, 0.84, ramp(2.4, 4.8, p.z))
        if any((p - c.center).length < 0.84 * r for c in out):
            continue
        size = Vector((r * rng.uniform(0.92, 1.1), r * rng.uniform(0.92, 1.1), r * rng.uniform(0.5, 0.62)))
        out.append(Clump(p + UP * size.z * 0.3, size, rng.random(), rng.uniform(-1, 1)))
    return out


def skylight(points, clumps, density):
    """Share of the open sky, 0..1, that reaches each point through the crown."""
    golden = math.pi * (3 - math.sqrt(5))
    height = np.linspace(-0.25, 0.98, 26)
    turn = golden * np.arange(26)
    flat = np.sqrt(1 - height ** 2)
    rays = np.stack([np.cos(turn) * flat, np.sin(turn) * flat, height], axis=1)
    weight = 0.35 + np.maximum(0, height)
    center = np.array([c.center[:] for c in clumps])
    size = np.array([c.size[:] for c in clumps])
    o = (np.array([p[:] for p in points])[:, None] - center) / size
    d = rays[:, None] / size
    a = (d * d).sum(2)
    b = np.einsum("pci,rci->prc", o, d)
    root = np.sqrt(np.maximum(0, b * b - a * ((o * o).sum(2) - 1)[:, None]))
    through = np.maximum(0, (root - b) / a) - np.maximum(0, (-root - b) / a)
    return (np.exp(-density * through.sum(2)) * weight).sum(1) / weight.sum()


# --- Leaves -------------------------------------------------------------------
# Each lies in the XY plane facing +Z, about 1 m from its middle to its tips, as (points, faces, tones).
# A tone is how much lighter that point is than the leaf as a whole.

HEART = -1.0  # tone of the dark middle of a flower


def flower(rng, petals=5):
    """Cupped, rounded petals round a dark heart. No two are quite alike. With three it is a flower seen from the side."""
    points, faces, tones = [Vector((0, 0, -0.12))], [], [HEART]
    cup = 0.05 * (5 - petals)
    for i in range(petals):
        a, long, b = TAU * i / 5 + rng.uniform(-0.07, 0.07), rng.uniform(0.92, 1.06), len(points)
        for turn, r, z, light in ((-0.56, 0.78, 0.05, 0.0), (0.0, 1.0, 0.17, 0.14), (0.56, 0.78, 0.09, 0.03)):
            points.append(Vector((math.cos(a + turn) * r * long, math.sin(a + turn) * r * long, z + cup)))
            tones.append(light)
        faces += [(0, b, b + 1), (0, b + 1, b + 2)]
    return points, faces, tones


def maple_leaf(lobes):
    """Pointed lobes spreading from the end of the stalk, drooping at their tips."""
    reach, spread = {5: ((0.62, 0.95, 1.15, 0.95, 0.62), 0.95), 3: ((0.95, 1.12, 0.95), 1.08)}[lobes]
    points, tones = [Vector((0, -0.28, 0.0))], [-0.12]
    for i, r in enumerate(reach):
        a = (i - (lobes - 1) / 2) * spread
        if i:
            points.append(Vector((math.sin(a - spread / 2) * 0.46, math.cos(a - spread / 2) * 0.46, 0.1)))
            tones.append(-0.08)
        points.append(Vector((math.sin(a) * r, math.cos(a) * r, -0.16 * r)))
        tones.append(0.1)
    return points, [tuple(reversed(range(len(points))))], tones


def blade():
    """A single pointed leaf folded along its rib."""
    points = [Vector((0, 0, 0)), Vector((0.32, 0.5, 0.1)), Vector((0, 1.15, -0.1)), Vector((-0.32, 0.5, 0.1))]
    return points, [(0, 1, 2), (0, 2, 3)], [-0.1, 0.0, 0.1, 0.0]


def bud():
    """A closed flower: three petals wrapped to a point."""
    points = [Vector((math.cos(TAU * i / 3) * 0.42, math.sin(TAU * i / 3) * 0.42, 0)) for i in range(3)]
    return [*points, Vector((0, 0, 1.2))], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], [-0.1, -0.1, -0.1, 0.15]


def facets(sides):
    """The triangles of a rough ball, each as three directions from its middle."""
    rings = [[Vector((math.cos(TAU * i / sides + z) * r, math.sin(TAU * i / sides + z) * r, z)) for i in range(sides)]
             for z, r in ((-0.68, 0.7), (0.02, 1.0), (0.7, 0.68))]
    out = []
    for i in range(sides):
        j = (i + 1) % sides
        out += [(-UP, rings[0][j], rings[0][i]), (rings[2][i], rings[2][j], UP)]
        for low, high in zip(rings, rings[1:]):
            out += [(low[i], low[j], high[j]), (low[i], high[j], high[i])]
    return out


class Foliage:
    """The leaves of one crown."""

    def __init__(self, clumps, seed):
        self.clumps = clumps
        self.rng = random.Random(seed)
        self.heart = sum((c.center for c in clumps), Vector()) / len(clumps) - UP * 0.5
        self.spread = sum(c.size.x * c.size.y for c in clumps)
        self.leaves = []  # (points, faces, tones, clump, paint, direction it faces)

    def hidden(self, clump, p, limit):
        return any(c is not clump and c.depth(p) < limit for c in self.clumps)

    def directions(self, clump, total, low=-0.8):
        """This clump's share of `total` directions, spread evenly over its surface from the top down."""
        rng = self.rng
        count = round(total * clump.size.x * clump.size.y / self.spread)
        golden = math.pi * (3 - math.sqrt(5))
        start = rng.uniform(0, TAU)
        for i in range(count):
            # A clump is flatter than a ball, so more of its surface is on top.
            z = lerp(1.0, low, ((i + rng.uniform(0.2, 0.8)) / count) ** 1.12)
            a = start + golden * i + rng.uniform(-0.25, 0.25)
            flat = math.sqrt(max(0.0, 1 - z * z))
            yield Vector((math.cos(a) * flat, math.sin(a) * flat, z))

    def put(self, clump, d, reach, size, shape, paint, lift=0.2, tumble=0.5):
        """Grows a leaf on a clump, facing outwards and a little up, unless it would be buried in a neighbour."""
        rng = self.rng
        p = clump.surface(d, rng.uniform(*reach))
        if self.hidden(clump, p, 0.78):
            return
        normal = (clump.outward(p) + UP * lift).normalized()
        normal += Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))) * tumble * 0.6
        m = normal.to_track_quat("Z", "Y").to_matrix() @ Matrix.Rotation(rng.uniform(0, TAU), 3, "Z")
        points, faces, tones = shape
        k = rng.uniform(*size)
        self.leaves.append(([p + m @ (q * k) for q in points], faces, tones, clump, paint, m @ UP))

    def fill(self, clump, paint, share=0.52):
        """Large plain leaves lapping round the inside of a clump. They close it to the light, and show only as shade."""
        rng = self.rng
        for corners in facets(6):
            points = [clump.surface(d, share) for d in corners]
            middle = sum(points, Vector()) / 3
            if self.hidden(clump, middle, share * 0.8):
                continue
            out = clump.outward(middle)
            points = [middle + (p - middle) * rng.uniform(1.15, 1.5) + out * rng.uniform(-0.05, 0.05) for p in points]
            self.leaves.append((points, [(0, 1, 2)], [rng.uniform(-0.12, 0.12) for _ in points], clump, paint, out))

    def build(self, name, density):
        return self.mesh(density).build(name)

    def mesh(self, density):
        """Shades every leaf by the sky it sees and gives it the soft normals of its clump."""
        light = skylight([sum(points, Vector()) / len(points) for points, *_ in self.leaves], self.clumps, density)
        low, high = np.percentile(light, (4, 96))
        verts, faces, colors, data, normals = [], [], [], [], []
        for (points, own, tones, clump, paint, face), sky in zip(self.leaves, light.tolist()):
            shade, base = float((sky - low) / (high - low)), len(verts)
            faces += [tuple(base + i for i in f) for f in own]
            for p, t in zip(points, tones):
                out = clump.outward(p)
                own_side = face if face.dot(out) > 0 else -face
                verts.append(p)
                normals.append((out * 0.62 + (p - self.heart).normalized() * 0.3 + UP * 0.2 + own_side * 0.26).normalized())
                colors.append(paint(shade, t))
                data.append((ramp(0.1, 1.15, clump.depth(p)), clump.phase))
        geo = Geo()
        geo.add((verts, faces), mat="M_Leaf", closed=False, normals=normals)
        geo.colors, geo.data = colors, data
        return geo


# --- Spring -------------------------------------------------------------------

def spring(name, tree):
    clumps = clumps_of(tree, 0.56)
    crown = Foliage(clumps, tree.plan.seed + 100)
    rng = crown.rng
    whole, turned_away = [flower(rng) for _ in range(4)], [flower(rng, 3) for _ in range(4)]
    leaf, closed = blade(), bud()

    def petals(low, high, lean, heart):
        def paint(shade, t):
            if t == HEART:
                return mix(tone(BLOSSOM, lerp(low, high, shade) - 0.1), BLOSSOM_HEART, heart)
            return tone(BLOSSOM, lerp(low, high, shade) + t + lean)
        return paint

    def green(shade, t):
        return scale_color(mix(BRONZE_LEAF, FRESH_LEAF, shade + t), 0.6 + 0.5 * shade)

    def pink(shade, t):
        return scale_color(BUD, 0.7 + 0.5 * shade + t)

    for clump in clumps:
        crown.fill(clump, lambda shade, t: tone(BLOSSOM, 0.05 + 0.33 * shade + t))
        # Both kinds share one even spread, so that each fills the gaps the other leaves.
        for d in crown.directions(clump, 1220):
            lean = clump.hue * 0.05 + rng.uniform(-0.06, 0.06)
            if d.z < -0.5 or rng.random() < 0.42:
                crown.put(clump, d, (0.76, 0.9), (0.125, 0.16), rng.choice(turned_away), petals(0.2, 0.78, lean, 0.35))
            else:
                crown.put(clump, d, (0.88, 1.06), (0.1, 0.14), rng.choice(whole), petals(0.34, 0.92, lean, 0.5))
        for d in crown.directions(clump, 90, -0.6):
            crown.put(clump, d, (0.86, 1.0), (0.09, 0.14), leaf, green, tumble=0.9)
        for d in crown.directions(clump, 80, -0.3):
            crown.put(clump, d, (0.9, 1.04), (0.04, 0.06), closed, pink)
    return crown.build(f"foliage_spring_{name}", 1.6)


# --- Summer -------------------------------------------------------------------

STEP = 0.25  # metres between two pairs of leaves on a strand


def strand(root, away, reach, drop, rng):
    """A willow switch: it leaves its bough outwards, bends over under its own weight and hangs. Returns the line it takes."""
    aside = UP.cross(away) * rng.uniform(-0.16, 0.16)
    out = []
    for k in range(9):
        t = k / 8
        over = 1 - (1 - min(1.0, t * 1.7)) ** 2
        out.append(root + away * reach * over + aside * t * t + UP * (0.2 * math.sin(math.pi * min(1.0, t * 2.4)) - drop * t ** 1.5))
    return resample(out, STEP)


def hang(geo, line, lit, rng):
    """Leaves on a switch, in pairs that point down it: four corners make two leaves. They sway more the lower they hang."""
    verts, faces, colors, data, normals = [], [], [], [], []
    n, phase = len(line) - 1, rng.random()
    turn = rng.uniform(0, math.pi)
    for k in range(n):
        along = (line[k + 1] - line[k]).normalized()
        turn += rng.uniform(0.9, 1.5)
        side = Vector((math.cos(turn), math.sin(turn), 0))
        side = (side - along * side.dot(along)).normalized()
        out = side.cross(along)
        long = rng.uniform(0.34, 0.44) * lerp(1.1, 0.7, k / n)
        base = len(verts)
        verts += [line[k], line[k] + side * long * 0.42 + along * long * 0.9, line[k] + along * long * 0.36,
                  line[k] - side * long * 0.42 + along * long * 0.9]
        faces += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
        shade = lit + 0.26 * k / n + rng.uniform(-0.07, 0.07)
        colors += [tone(WILLOW, shade + t) for t in (-0.12, 0.12, -0.02, 0.06)]
        sway = ramp(-0.1, 1.1, k / n)
        data += [(sway, phase), (sway + 0.05, phase), (sway, phase), (sway + 0.05, phase)]
        outward = Vector((line[k].x, line[k].y, 0)).normalized()
        normals += [(outward * 0.35 + UP * 0.8 + (out if out.dot(outward) > 0 else -out) * 0.3).normalized()] * 4
    geo.add((verts, faces), mat="M_Leaf", closed=False, normals=normals)
    geo.colors[-len(colors):], geo.data[-len(data):] = colors, data


def summer(name, tree):
    """A weeping willow: a thin cap of leaves on every bough, and switches that pour from it almost to the water."""
    clumps = clumps_of(tree, 0.5)
    crown = Foliage(clumps, tree.plan.seed + 500)
    rng = crown.rng
    leaf = blade()

    def green(low, high, lean):
        return lambda shade, t: tone(WILLOW, lerp(low, high, shade) + t + lean)

    for clump in clumps:
        crown.fill(clump, green(0.2, 0.5, 0.0), 0.4)
        for d in crown.directions(clump, 260, -0.5):
            crown.put(clump, d, (0.84, 1.06), (0.26, 0.36), leaf, green(0.32, 0.86, clump.hue * 0.05 + rng.uniform(-0.08, 0.08)), 0.1, 0.7)
    geo = crown.mesh(1.4)
    far = max(math.hypot(c.center.x, c.center.y) for c in clumps)
    for clump in clumps:
        center = clump.center
        outward = math.atan2(center.y, center.x)
        # Round the back of a clump there is another one, so most switches fall on the side away from the trunk.
        for i in range(4):
            a = outward + (i - 1.5) / 1.5 * 2.0 + rng.uniform(-0.25, 0.25)
            away = Vector((math.cos(a), math.sin(a), 0))
            root = center + Vector((away.x * clump.size.x, away.y * clump.size.y, clump.size.z * 0.6)) * 0.55
            reach = rng.uniform(0.28, 0.6) * lerp(0.8, 1.15, math.hypot(center.x, center.y) / far)
            drop = min(root.z - rng.uniform(0.35, 1.0), rng.uniform(1.3, 2.7))
            lit = 0.52 + 0.14 * math.cos(a - outward) * math.hypot(center.x, center.y) / far + rng.uniform(-0.05, 0.05)
            hang(geo, strand(root, away, reach, drop, rng), lit, rng)
    return geo.build(f"foliage_summer_{name}")


# --- Autumn -------------------------------------------------------------------

def autumn(name, tree):
    clumps = clumps_of(tree, 0.56)
    crown = Foliage(clumps, tree.plan.seed + 200)
    rng = crown.rng
    whole, small = maple_leaf(5), maple_leaf(3)

    def leaf(low, high, lean, gold=0.0):
        return lambda shade, t: mix(tone(MAPLE, lerp(low, high, shade) + t + lean), MAPLE_GOLD, gold * (0.4 + 0.6 * shade))

    for clump in clumps:
        crown.fill(clump, lambda shade, t: tone(MAPLE, 0.03 + 0.34 * shade + t))
        for d in crown.directions(clump, 1800):
            if d.z < -0.5 or rng.random() < 0.56:
                crown.put(clump, d, (0.72, 0.9), (0.15, 0.2), small,
                          leaf(0.12, 0.58, clump.hue * 0.08 + rng.uniform(-0.05, 0.05)), 0.3)
            else:
                gold = rng.uniform(0.3, 0.8) if rng.random() < 0.09 else 0.0
                crown.put(clump, d, (0.88, 1.08), (0.125, 0.165), whole,
                          leaf(0.28, 0.78, clump.hue * 0.1 + rng.uniform(-0.12, 0.12), gold), 0.6)
    return crown.build(f"foliage_autumn_{name}", 1.6)


# --- Winter -------------------------------------------------------------------

def snow_tone(p, n):
    """White on top, blue where it turns away from the sky."""
    return tone(SNOW, 0.35 + 0.6 * n.z + 0.25 * fbm(p, 3.0, 4))


def add_snow(geo, shape):
    """Adds snow painted by which way it faces. Shapes must already wind outwards."""
    verts, faces = shape
    normals = [Vector() for _ in verts]
    for f in faces:
        n = sum(((verts[f[i]] - verts[f[0]]).cross(verts[f[i + 1]] - verts[f[0]]) for i in range(1, len(f) - 1)), Vector())
        for i in f:
            normals[i] += n
    normals = [n.normalized() if n.length > 0 else UP for n in normals]
    geo.add(shape, mat="M_Leaf", closed=False, normals=normals)
    geo.colors[-len(verts):] = [snow_tone(p, n) for p, n in zip(verts, normals)]


def lie(limb, rng, step=0.11):
    """Where snow stays on a limb, as runs of (point, direction, radius, how deep it lies).

    It piles up in the fork, is heaped in some places and thin in others, and slips off where the limb is steep.
    """
    line = resample(limb.line, step)
    n = len(line) - 1
    seed = UP * rng.uniform(0, 90)
    runs = [[]]
    for k, p in enumerate(line[:-1]):
        along = (line[k + 1] - line[max(0, k - 1)]).normalized()
        clear = k * step - limb.clear
        lodged = ramp(0.45, 0.0, clear) * ramp(0.03, 0.12, limb.parent_radius)
        if clear < -0.03 or abs(along.z) > 0.64 or noise.noise(p * 1.7 + seed) < -0.3 - lodged:
            runs.append([])
            continue
        heap = ramp(-0.4, 0.5, noise.noise(p * 3.1 + seed * 1.3))
        runs[-1].append((p, along, limb.at(k / n)[2], heap + lodged))
    return [run for run in runs if len(run) > 2]


def drift(run, seed):
    """A soft ridge of snow, round at both ends and thinner where the wood is thin or steep."""
    rows, tips = [], []
    for k, (p, along, r, heap) in enumerate(run):
        end = -1 if k == 0 else 1 if k == len(run) - 1 else 0
        load = ramp(-0.008, 0.032, r) * lerp(0.3, 1.0, ramp(0.66, 0.4, abs(along.z))) * (0.62 if end else 1.0)
        up = (UP - along * along.z).normalized()
        side = up.cross(along)
        wide = r * lerp(0.75, 1.0, load) + (0.018 + 0.026 * heap) * load
        high = 0.2 * r + (0.03 + 0.05 * heap) * load
        row = []
        for u in (1.0, 0.55, 0.0, -0.55, -1.0):
            x = u * wide * (1.0 + 0.35 * noise.noise(p * 6.0 + side * u + seed))
            rest = math.sqrt(max(0.0, r * r - min(r, abs(x)) ** 2))
            row.append(p + side * x + up * (rest + high * math.sqrt(1 - u * u) - 0.01 * abs(u)))
        rows.append(row)
        if end:
            tips.append(p + along * end * wide * 1.2 + up * (r + high * 0.15))
    verts, faces = loft(rows, closed=False)
    first, last = len(verts), len(verts) - 5
    faces += [f for i in range(4) for f in ((i + 1, i, first), (last + i, last + i + 1, first + 1))]
    return verts + tips, faces


def winter(name, tree):
    """Bare boughs: snow heaped along every limb and in the forks, and twigs white with frost."""
    rng = random.Random(tree.plan.seed + 300)
    geo = Geo()
    for limb in [*tree.limbs, tree.leader, *tree.branches]:
        for run in lie(limb, rng):
            add_snow(geo, drift(run, UP * rng.uniform(0, 90)))
    for i, branch in enumerate([*tree.branches, *tree.limbs, tree.leader]):
        phase = rng.random()
        for twig in fork(branch, rng, tree.plan.seed + 400 + i * 3, 3):
            shape, marks = skin(twig.line, [max(0.007, r) for r in twig.radii], 3)
            n = len(twig.line) - 1
            geo.add(shape, mat="M_Leaf", normals=[out for _, _, out in marks])
            geo.colors[-len(marks):] = [tone(SNOW, 0.3 + 0.5 * out.z + 0.4 * k / n) for k, _, out in marks]
            geo.data[-len(marks):] = [(k / n, phase) for k, _, _ in marks]
    return geo.build(f"foliage_winter_{name}")


# --- In the air ---------------------------------------------------------------

def particle(name, outline, middle, across, curl, paint):
    """A flat shape facing -Y, fanned round its middle and curled so that it glints as it tumbles.

    outline  (x, z) points counter-clockwise as seen from the front
    across   its longer side in metres
    paint    colour from a point of the flat outline and its share of the way to the rim
    """
    points = [middle, *outline]
    verts = [Vector((x, curl(x, z), z)) for x, z in points]
    low, high = (Vector([pick(v[i] for v in verts) for i in range(3)]) for pick in (min, max))
    scale = across / max(high.x - low.x, high.z - low.z)
    n = len(outline)
    geo = Geo()
    geo.add(([(v - (low + high) / 2) * scale for v in verts], [(0, i + 1, (i + 1) % n + 1) for i in range(n)]),
            mat="M_Leaf", closed=False)
    geo.colors = [paint(x, z, 0.0 if i == 0 else 1.0) for i, (x, z) in enumerate(points)]
    return geo.build(name, sharp=180)


def petal():
    outline = [(0.0, -0.5), (0.22, -0.26), (0.4, 0.1), (0.33, 0.38), (0.13, 0.5), (0.0, 0.4), (-0.13, 0.5),
               (-0.33, 0.38), (-0.4, 0.1), (-0.22, -0.26)]
    return particle("petal_spring", outline, (0.0, 0.05), 0.09, lambda x, z: -0.9 * x * x - 0.35 * z * z,
                    lambda x, z, rim: tone(BLOSSOM, 0.42 + 0.5 * ramp(-0.5, 0.35, z) + 0.06 * rim))


def willow_leaf():
    outline = [(0.0, -0.5), (0.1, -0.2), (0.12, 0.1), (0.0, 0.5), (-0.12, 0.1), (-0.1, -0.2)]
    return particle("leaf_summer", outline, (0.0, 0.0), 0.14, lambda x, z: 1.6 * abs(x) - 0.4 * z * z,
                    lambda x, z, rim: tone(WILLOW, 0.6 + 0.3 * rim + 0.2 * z))


def fallen_leaf():
    blade_points = [(-p.x, p.y) for p in maple_leaf(5)[0]]
    stalk = [(-0.05, -0.27), (0.0, -0.85), (0.05, -0.27)]
    return particle("leaf_autumn", stalk + blade_points[1:], (0.0, 0.18), 0.12,
                    lambda x, z: 0.22 * abs(x) - 0.3 * z * z + 0.1 * x,
                    lambda x, z, rim: tone(MAPLE, 0.86 - 0.34 * rim + 0.2 * (math.hypot(x, z) < 0.6)))


def flake():
    outline = [(math.cos(TAU * i / 12) * r, math.sin(TAU * i / 12) * r) for i, r in enumerate((0.5, 0.2) * 6)]
    return particle("flake_winter", outline, (0.0, 0.0), 0.05, lambda x, z: 0.5 * (x * x + z * z),
                    lambda x, z, rim: tone(SNOW, 0.75 + 0.25 * rim * (math.hypot(x, z) > 0.4)))


# --- Bamboo -------------------------------------------------------------------

def bamboo():
    """A stalk cut to a point, one metre high, as the warden of summer calls them out of the pond. The game stretches it."""
    rng = random.Random(7)
    geo = Geo()
    joints = (0.0, 0.17, 0.35, 0.54, 0.74)
    rings, paint = [], []

    def ring(z, r, color, slant=0.0):
        rings.append([Vector((math.cos(TAU * i / 6) * r, math.sin(TAU * i / 6) * r, z + slant * math.cos(TAU * i / 6))) for i in range(6)])
        paint.extend([color] * 6)

    for z, top in zip(joints, (*joints[1:], 0.9)):
        ring(z, 0.0245, BAMBOO_PALE)
        ring(z + 0.014, 0.019, mix(BAMBOO_DEEP, BAMBOO, z))
        if top < 0.9:
            ring(top - 0.008, 0.0195, mix(BAMBOO, BAMBOO_PALE, 0.25))
    ring(0.92, 0.0185, BAMBOO, 0.07)
    verts = [v for row in rings for v in row]
    faces = [(j * 6 + i, j * 6 + (i + 1) % 6, j * 6 + 6 + (i + 1) % 6, j * 6 + 6 + i) for j in range(len(rings) - 1) for i in range(6)]
    geo.add((verts, faces), mat="M_Leaf", closed=False)
    geo.colors[-len(paint):] = paint
    # The slanted cut on top shows the pale wood inside.
    cut = rings[-1]
    geo.add(([v.copy() for v in cut], [tuple(range(6))]), color=BAMBOO_CUT, mat="M_Leaf", closed=False)
    for joint in joints[2:]:
        for _ in range(2):
            a = rng.uniform(0, TAU)
            away = Vector((math.cos(a), math.sin(a), 0))
            twig = Vector((0, 0, joint)) + away * 0.02
            for k in range(3):
                along = (turned(away, rng.uniform(-50, 50)) + UP * rng.uniform(-0.5, 0.6)).normalized()
                side = along.cross(UP).normalized()
                long = rng.uniform(0.1, 0.16)
                start = twig + (away + UP * 0.5) * 0.02 * k
                shade = rng.uniform(0.45, 0.8)
                points = [start, start + along * long * 0.4 + side * 0.013, start + along * long - UP * 0.02, start + along * long * 0.4 - side * 0.013]
                geo.add((points, [(0, 1, 2), (0, 2, 3)]), color=tone(WILLOW, shade), mat="M_Leaf", closed=False)
    return geo.build("bamboo", sharp=60)


# --- Putting it together ------------------------------------------------------

def build(out_dir):
    objects = [petal(), willow_leaf(), fallen_leaf(), flake(), bamboo()]
    for name, plan in TREE_PLANS.items():
        tree = grow(plan)
        objects += [trunk_object(name, tree), spring(name, tree), summer(name, tree), autumn(name, tree), winter(name, tree)]
    scene.export_glb(os.path.join(out_dir, "trees.glb"), objects)
