"""The stage: a lantern pond on a floating island of rock.

Axes are Blender's, so the far side of the pond is +Y and the camera looks from
-Y. Bearings read like a compass seen from above: 0 is the far side, 90 the
right, 180 the near side, 270 the left.
"""

import math
import os
import random
from functools import cache

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
from mathutils.kdtree import KDTree

from lib import scene
from lib.geo import TAU, Geo, box, lathe, loft, mix, place, scale_color, srgb, trs, tube


def polar(radius, bearing, z=None):
    b = math.radians(bearing)
    flat = (math.sin(b) * radius, math.cos(b) * radius)
    return Vector(flat) if z is None else Vector((*flat, z))


# --- Layout -------------------------------------------------------------------

WATER = -0.06
# Inside this radius everything is flat and walkable, except the lantern footings.
CLEAR = 15.3
# The same rule as LANTERNS in src/game/config.ts, whose z runs towards the camera.
LANTERNS = [Vector((math.sin(a) * 8.2, -math.cos(a) * 8.2)) for a in (math.pi / 8 + i * math.pi / 4 for i in range(8))]
FOOTING_TOP = 0.15
# Where paths meet the bank: the gate first, then three beaches.
LANDINGS = (0, 91, 184, 267)
GATE_Y = 17.7
COURT_TOP = 0.42
ISLET = polar(19.4, 308)
ISLET_TOP = 0.26
# How far the pond reaches out around the islet: (bearing, radius).
BAY = ((285, 0.0), (286, 15.5), (291, 16.6), (295, 18.7), (299, 21.4), (304, 23.0), (310, 23.4), (316, 23.1),
       (320, 22.3), (323, 21.0), (326, 19.2), (329, 17.3), (334, 15.5), (335, 0.0))
BRIDGE_FROM, BRIDGE_TO = ISLET + Vector((0.763, 0.646)) * 2.05, ISLET + Vector((0.763, 0.646)) * 6.75
BOAT = polar(16.6, 262.5)
# Lotus grows in patches of open water: (centre, pads).
LOTUS_BEDS = [(polar(r, b), n) for r, b, n in (
    (11.5, 46, 4), (13.7, 65, 3), (11.3, 131, 3), (13.6, 153, 4), (11.8, 221, 4), (13.9, 243, 3), (11.6, 312, 3),
                                               (13.9, 338, 3), (17.1, 316, 3))]
# Trees: (radius, bearing, turn, scale). Neighbours alternate between the two kinds.
TREES = (
    (19.7, 18.2, 20, 1.1), (18.9, 28.5, 140, 0.95), (19.2, 45.5, 250, 1.22), (18.7, 55, 80, 0.9),
    (18.9, 70, 310, 1.12), (18.3, 84, 170, 0.92), (18.8, 101, 30, 1.02), (18.5, 256, 200, 0.94),
    (18.9, 271, 100, 1.14), (18.3, 284, 330, 0.88), (24.4, 299, 60, 1.06), (24.7, 314, 220, 1.2),
    (19.5, 335.5, 290, 1.0), (19.4, 349, 120, 1.16),
)
# Beside the gate steps, on the islet, and on the right bank: (point, scale).
EXTRA_LANTERNS = [(Vector((2.85, 16.35)), 1.12), (Vector((-2.85, 16.35)), 1.12), (ISLET + Vector((1.35, -1.75)), 0.86),
                  (polar(17.0, 78), 1.0)]
REEDS = (17, 21, 53, 58, 62, 78, 108, 112, 126, 144, 148, 166, 201, 206, 226, 231, 247, 281, 340, 344)

# --- Colours ------------------------------------------------------------------

STONES = [srgb(c) for c in ("#b6b6b1", "#a7aaaa", "#bfbaad", "#9ea4a8", "#b0aca1", "#989c9d", "#aaa69a")]
ROCKS = [srgb(c) for c in ("#8d8c87", "#7d8080", "#989386", "#868681")]
MOSSES = [srgb(c) for c in ("#566732", "#6f8040", "#8d9b56")]
GRASS, STRAW = srgb("#7b8548"), srgb("#c9b873")
EARTHS = [srgb(c) for c in ("#4a3b2b", "#66523b", "#84715a")]
SILT, BARK = srgb("#3b362b"), srgb("#5d4a3a")
PLASTER, BRICK, SOOT = srgb("#e6dcc4"), srgb("#b0785a"), srgb("#7a7362")
TIMBER, SHINGLE, LACQUER = srgb("#8f745d"), srgb("#6f6660"), srgb("#d8452f")


# --- Small maths --------------------------------------------------------------

def ramp(a, b, x):
    """0 at a, 1 at b, smooth between; a may be larger than b."""
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def fbm(p, scale=1.0, seed=0.0, octaves=3):
    """Smooth noise around 0, mostly within -0.7..0.7."""
    q = Vector((p[0], p[1], p[2] if len(p) > 2 else 0.0)) * scale
    return noise.fractal(q + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, octaves)


# --- Outlines: closed loops of 2D points, counter-clockwise from above --------

def edge_distance(p, loop):
    """How far a 2D point is from the nearest edge of a loop."""
    best = 1e9
    x, y = p[0], p[1]
    for a, b in zip(loop, loop[1:] + loop[:1]):
        dx, dy = b.x - a.x, b.y - a.y
        t = min(1.0, max(0.0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy + 1e-12)))
        best = min(best, math.hypot(a.x + dx * t - x, a.y + dy * t - y))
    return best


def inside(p, loop):
    x, y = p[0], p[1]
    hit = False
    for a, b in zip(loop, loop[1:] + loop[:1]):
        if (a.y > y) != (b.y > y) and x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x:
            hit = not hit
    return hit


def inset(loop, widths):
    """Moves every point inwards by its own width."""
    out = []
    for i, p in enumerate(loop):
        along = (loop[(i + 1) % len(loop)] - loop[i - 1]).normalized()
        out.append(p + Vector((-along.y, along.x)) * widths[i])
    return out


def fill(outer, points=(), holes=()):
    """Delaunay triangles over the area of a loop. Returns 2D points and triangles facing up."""
    loops = [outer, *holes]
    coords = [Vector(p) for loop in loops for p in loop] + [Vector(p) for p in points]
    edges, base = [], 0
    for loop in loops:
        edges += [(base + i, base + (i + 1) % len(loop)) for i in range(len(loop))]
        base += len(loop)
    verts, _, faces, *_ = delaunay_2d_cdt(coords, edges, [], 1, 1e-7, False)
    kept = []
    for f in faces:
        a, b, c = (verts[i] for i in f)
        if any(inside((a + b + c) / 3, hole) for hole in holes):
            continue
        kept.append(tuple(f) if (b - a).cross(c - a) > 0 else tuple(reversed(f)))
    return verts, kept


def sow(spacing, picks, accept, taken=()):
    """Keeps those of a stream of random points that lie `spacing` apart and pass accept(point)."""
    cell = spacing / math.sqrt(2)
    grid, out = {}, []
    for p in taken:
        grid.setdefault((int(p[0] // cell), int(p[1] // cell)), []).append(p)
    for p in picks:
        i, j = int(p.x // cell), int(p.y // cell)
        near = (q for a in range(i - 2, i + 3) for b in range(j - 2, j + 3) for q in grid.get((a, b), ()))
        if any((p.x - q[0]) ** 2 + (p.y - q[1]) ** 2 < spacing * spacing for q in near) or not accept(p):
            continue
        grid.setdefault((i, j), []).append(p)
        out.append(p)
    return out


def scatter(rng, spacing, box, accept, taken=(), tries=22):
    """Fills a box (x0, y0, x1, y1) with random points `spacing` apart where accept(point) holds."""
    x0, y0, x1, y1 = box
    count = int(tries * (x1 - x0) * (y1 - y0) / (spacing * spacing))
    return sow(spacing, (Vector((rng.uniform(x0, x1), rng.uniform(y0, y1))) for _ in range(count)), accept, taken)


def bounds(loop):
    return min(p.x for p in loop), min(p.y for p in loop), max(p.x for p in loop), max(p.y for p in loop)


# --- Paint --------------------------------------------------------------------

def moss_color(p):
    t = 0.5 + 0.75 * fbm(p, 2.6, 8)
    return mix(MOSSES[0], MOSSES[1], t * 2) if t < 0.5 else mix(MOSSES[1], MOSSES[2], t * 2 - 1)


def mossiness(p, bias=0.0):
    """Where moss likes to grow, 0..1. One field for the whole pond, so patches run across joints."""
    return ramp(-0.12, 0.5, fbm(p, 0.38, 3) + 0.4 * fbm(p, 1.9, 4) + bias)


def stone_paint(base, seed, outline=None, moss=0.0, wear=0.16):
    """Weathered stone: mottled, paler along worn edges, moss creeping in from the joints."""
    def paint(p):
        c = scale_color(base, 1.0 + 0.12 * fbm(p, 1.3, seed) + 0.12 * fbm(p, 5.2, seed + 1))
        c = mix(c, scale_color(c, 0.8), ramp(0.1, 0.6, fbm(p, 0.8, 5)))
        if outline is None:
            return c
        edge = edge_distance(p, outline)
        c = scale_color(c, 1.0 + wear * ramp(0.05, 0.0, edge))
        cover = mossiness(p, moss) * ramp(0.12, 0.0, edge + 0.1 * fbm(p, 4.0, 6))
        return mix(c, moss_color(p), 0.75 * cover)

    return paint


# --- Paving stones ------------------------------------------------------------

def polyline(line):
    """Length of a polyline, and a function giving the point and unit direction at a distance along it."""
    lengths = [(b - a).length for a, b in zip(line, line[1:])]
    total = sum(lengths)

    def at(d):
        for a, b, length in zip(line, line[1:], lengths):
            if d <= length or b is line[-1]:
                return a + (b - a) * (d / length), (b - a) / length
            d -= length

    return total, at


def arc(radius, start, end, steps):
    return [Vector((math.cos(lerp(start, end, i / steps)), math.sin(lerp(start, end, i / steps)))) * radius
            for i in range(steps + 1)]


def sector(r0, r1, a0, a1, gap):
    """Sides of a ring segment, with half the joint width taken off each edge."""
    r0, r1 = r0 + gap / 2, r1 - gap / 2
    i, o = gap / 2 / r0, gap / 2 / r1
    steps = max(2, round((a1 - a0) * r1 / 0.3))
    outer = arc(r1, a0 + o, a1 - o, steps)
    inner = arc(r0, a1 - i, a0 + i, steps)
    return [[inner[-1], outer[0]], outer, [outer[-1], inner[0]], inner]


def crack(sides, rng, first, second, gap=0.014):
    """Breaks a stone in two along a jagged line between two of its sides."""
    def cut(side):
        length, at = polyline(side)
        d = length * rng.uniform(0.34, 0.66)
        point, _ = at(d)
        walked, head = 0.0, [side[0]]
        for a, b in zip(side, side[1:]):
            walked += (b - a).length
            if walked >= d:
                break
            head.append(b)
        return head + [point], [point] + side[len(head):]

    a_head, a_tail = cut(sides[first])
    b_head, b_tail = cut(sides[second])
    start, end = a_head[-1], b_head[-1]
    across = Vector((-(end - start).y, (end - start).x))
    jag = [start] + [start.lerp(end, t) + across * rng.uniform(-0.12, 0.12) for t in (0.28, 0.52, 0.77)] + [end]
    pieces = [
        [a_tail, *sides[first + 1:second], b_head, jag[::-1]],
        [b_tail, *sides[second + 1:], *sides[:first], a_head, jag],
    ]
    push = across.normalized() * gap
    return [[[p + push * k for p in side] for side in piece] for piece, k in zip(pieces, (-0.5, 0.5))]


def worn_outline(sides, rng, spacing=0.27, wander=0.007, chips=0.2):
    """Turns the ideal sides of a stone into a hand-cut, chipped outline."""
    corner = [rng.uniform(0.05, 0.12) if rng.random() < chips else rng.uniform(0.012, 0.028) for _ in sides]
    outline = []
    for i, side in enumerate(sides):
        length, at = polyline(side)
        start, end = corner[i], length - corner[(i + 1) % len(sides)]
        if end <= start:
            start, end = length * 0.4, length * 0.6
        n = max(1, round((end - start) / spacing))
        for k in range(n + 1):
            inner = 0 < k < n
            p, along = at(lerp(start, end, (k + (rng.uniform(-0.25, 0.25) if inner else 0)) / n))
            nick = rng.uniform(0.015, 0.04) if inner and rng.random() < chips * 0.6 else 0.0
            outline.append(p + Vector((-along.y, along.x)) * (rng.uniform(-wander, wander) + nick))
    return outline


def paving(outline, rng, top=0.0, depth=0.1, chamfer=0.02, spacing=0.42, tilt=(0.0, 0.0), dish=0.005):
    """A flat stone from its outline: worn chamfer, faintly uneven top, open underneath.

    `top` is its highest point. Tilt is the slope along x and y.
    """
    x0, y0, x1, y1 = bounds(outline)
    middle = Vector((x0 + x1, y0 + y1)) / 2
    drop = abs(tilt[0]) * (x1 - x0) / 2 + abs(tilt[1]) * (y1 - y0) / 2
    seed = rng.uniform(0, 40)

    def level(p):
        slope = tilt[0] * (p.x - middle.x) + tilt[1] * (p.y - middle.y)
        return top - drop + slope - dish * min(1.0, abs(fbm(p, 1.6, seed)) * 1.8)

    widths = [chamfer * rng.uniform(0.7, 1.7) for _ in outline]
    lip = inset(outline, widths)
    inner = scatter(rng, spacing, (x0, y0, x1, y1), lambda p: inside(p, lip) and edge_distance(p, lip) > spacing * 0.36)
    flat, faces = fill(lip, inner)
    verts = [Vector((*p, level(p))) for p in flat]
    n, base = len(outline), len(verts)
    verts += [Vector((*p, level(p))) for p in lip]
    verts += [Vector((*p, level(p) - w * rng.uniform(0.7, 1.1))) for p, w in zip(outline, widths)]
    verts += [Vector((*p, top - depth)) for p in outline]
    for i in range(n):
        j = (i + 1) % n
        for upper, lower in ((base, base + n), (base + n, base + 2 * n)):
            faces.append((lower + i, lower + j, upper + j, upper + i))
    return verts, faces


def lay(geo, sides, rng, moss=0.0, tone=1.0, chips=0.2, spacing=0.27, **shape):
    """Cuts, wears and paints one stone and adds it."""
    outline = worn_outline(sides, rng, spacing=spacing, chips=chips)
    base = scale_color(rng.choice(STONES), tone * rng.uniform(0.78, 1.1))
    geo.add(paving(outline, rng, **shape), stone_paint(base, rng.uniform(0, 60), outline, moss), "M_Stone",
            closed=False)


# --- The dais -----------------------------------------------------------------

def carved_petal(length, width, base, floor, rise):
    """One lotus petal in relief, lying along +Y with its tip pointed and a crease down the middle."""
    shape = ((0.0, 0.5), (0.2, 0.82), (0.42, 1.0), (0.62, 0.92), (0.8, 0.6), (0.92, 0.27))
    section = ((-1.0, 0.0), (-0.88, 0.62), (-0.46, 1.0), (0.0, 0.7), (0.46, 1.0), (0.88, 0.62), (1.0, 0.0))
    verts, faces = [], []
    for t, w in shape:
        lift = 0.78 + 0.22 * math.sin(math.pi * min(1.0, t * 1.15))
        verts += [Vector((x * w * width, base + t * length, floor + rise * z * lift)) for x, z in section]
    n = len(section)
    for k in range(len(shape) - 1):
        for i in range(n - 1):
            a = k * n + i
            faces.append((a, a + 1, a + n + 1, a + n))
    tip = len(verts)
    verts.append(Vector((0, base + length, floor)))
    last = (len(shape) - 1) * n
    faces += [(last + i, last + i + 1, tip) for i in range(n - 1)]
    return verts, faces


def turned(shape, angle):
    c, s = math.cos(angle), math.sin(angle)
    return [Vector((v.x * c - v.y * s, v.x * s + v.y * c, v.z)) for v in shape[0]], shape[1]


def relief_paint(base, floor, crest):
    """Dirt and moss settle in the carving; the high points are rubbed pale."""
    def paint(p):
        c = scale_color(base, 1.0 + 0.14 * fbm(p, 2.4, 31) + 0.08 * fbm(p, 9.0, 32))
        high = ramp(floor, crest, p.z)
        groove = mix(scale_color(c, 0.56), moss_color(p), 0.6 * mossiness(p, 0.12))
        return mix(groove, scale_color(c, 1.08), high)

    return paint


def add_medallion(geo):
    """The centre stone: an open lotus in shallow relief within a plain rim."""
    floor = -0.034
    stone = scale_color(srgb("#c2bcae"), 1.04)
    paint = relief_paint(stone, floor, -0.006)
    profile = [(1.018, -0.1), (1.012, -0.018), (0.985, 0.0), (0.93, 0.0), (0.915, -0.008), (0.9, floor), (0.6, floor),
               (0.3, floor), (0.0, floor)]
    geo.add(lathe(profile, 72, cap_start=False), paint, "M_Stone", closed=False)
    for count, length, width, base, rise, phase in ((12, 0.36, 0.135, 0.51, 0.024, 0.5),
                                                    (12, 0.40, 0.125, 0.28, 0.029, 0.0),
                                                    (8, 0.30, 0.105, 0.12, 0.033, 0.5)):
        shape = carved_petal(length, width, base, floor, rise)
        for i in range(count):
            geo.add(turned(shape, TAU * (i + phase) / count), paint, "M_Stone", closed=False)
    geo.add(lathe([(0.16, floor), (0.155, -0.012), (0.13, -0.002), (0.0, -0.002)], 28, cap_start=False), paint,
            "M_Stone", closed=False)


def ridge(line, width, floor, crest, shoulder=0.45):
    """A raised line of carving with sloping flanks. `shoulder` is how much of its width is flat on top."""
    top = [(shoulder, crest), (-shoulder, crest)] if shoulder else [(0.0, crest)]
    section = [(1.0, floor), *top, (-1.0, floor)]
    verts, faces, n = [], [], len(section)
    for i, p in enumerate(line):
        along = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        left = Vector((-along.y, along.x)) * width / 2
        verts += [Vector((*(p + left * k), z)) for k, z in section]
    for i in range(len(line) - 1):
        for k in range(n - 1):
            a = i * n + k
            faces.append((a, a + 1, a + n + 1, a + n))
    return verts, faces


def visible_runs(points, seen, spacing):
    """The stretches of a finely sampled line where seen(point) holds, redrawn with points about `spacing` apart."""
    runs, run = [], []
    for p in [*points, None]:
        if p is not None and seen(p):
            run.append(p)
            continue
        if len(run) > 3:
            length, at = polyline(run)
            n = max(2, round(length / spacing))
            runs.append([at(length * i / n)[0] for i in range(n + 1)])
        run = []
    return runs


def add_wave_ring(geo, rng):
    """A band of carved waves around the lotus: two rows of nested crests rolling outwards between plain borders."""
    r0, r1, floor, blocks, phase = 1.04, 1.62, -0.024, 9, 0.1
    step = TAU / blocks
    paints = []
    for b in range(blocks):
        a0 = phase + b * step
        paints.append(relief_paint(scale_color(rng.choice(STONES), rng.uniform(0.98, 1.1)), floor, -0.004))
        outline = worn_outline(sector(r0, r1, a0, a0 + step, 0.026), rng, spacing=0.26, chips=0.1)
        geo.add(paving(outline, rng, top=floor, chamfer=0.012, spacing=0.3, dish=0.002), paints[b], "M_Stone",
                closed=False)
        for r in (r0 + 0.045, r1 - 0.045):
            geo.add(ridge(arc(r, a0 + 0.028 / r, a0 + step - 0.028 / r, 8), 0.05, floor, -0.003), paints[b], "M_Stone",
                    closed=False)

    waves = 2 * blocks
    inner = [polar(r0 + 0.075, 90 - math.degrees(phase + (i + 0.5) * TAU / waves)) for i in range(waves)]
    outer = [polar(r0 + 0.262, 90 - math.degrees(phase + i * TAU / waves)) for i in range(waves)]
    for feet, reach, hidden in ((inner, 0.186, []), (outer, 0.208, inner)):
        def seen(p):
            around = (math.atan2(p.y, p.x) - phase) % step
            on_stone = min(around, step - around) * p.length > 0.03
            in_front = all((p - q).length > 0.186 + 0.034 for q in hidden)
            return on_stone and in_front and r0 + 0.08 < p.length < r1 - 0.085

        for foot in feet:
            out = math.atan2(foot.y, foot.x)
            for share, shoulder in ((1.0, 0.45), (0.56, 0.0)):
                crest = [foot + Vector((math.cos(out + t), math.sin(out + t))) * reach * share
                         for t in (lerp(-1.75, 1.75, k / 60) for k in range(61))]
                for line in visible_runs(crest, seen, 0.058):
                    b = int(((math.atan2(line[0].y, line[0].x) - phase) % TAU) / step)
                    geo.add(ridge(line, 0.044, floor, -0.004, shoulder), paints[b], "M_Stone", closed=False)


def add_dais_bed(geo):
    """What lies in the joints: silt, and moss swelling almost level with the stones where it is damp."""
    radii = [1.0, 1.64, 2.2, 2.78, 3.3, 3.84, 4.3, 4.8, 5.23, 5.78, 6.05]
    n = 56
    verts, faces = [], []
    for r in radii:
        for i in range(n):
            p = Vector((math.cos(TAU * i / n), math.sin(TAU * i / n))) * r
            z = lerp(-0.052, -0.014, mossiness(p, 0.06)) - 0.05 * ramp(5.2, 5.6, r)
            verts.append(Vector((*p, z)))
    for k in range(len(radii) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))
    geo.add((verts, faces), lambda p: mix(SILT, moss_color(p), ramp(0.12, 0.5, mossiness(p, 0.06))), "M_Stone",
            closed=False)


def add_ring(geo, rng, r0, r1, count, phase, gap=0.03, cracked=(), shattered=(), missing=(), top=0.0, reach=0.0,
             center=Vector((0, 0)), **stone):
    """One ring of fitted stones, some cracked in two, shattered or gone. `reach` roughens the outer edge."""
    cuts = [phase + TAU * (i + rng.uniform(-0.1, 0.1)) / count for i in range(count)]
    cuts.append(cuts[0] + TAU)
    for i in range(count):
        if i in missing:
            continue
        sides = [[p + center for p in side]
                 for side in sector(r0, r1 + rng.uniform(-reach, reach), cuts[i], cuts[i + 1], gap)]
        pieces = [sides]
        if i in shattered:
            pieces = [bit for half in crack(sides, rng, 0, 2, 0.03) for bit in crack(half, rng, 1, 3, 0.03)]
        elif i in cracked:
            pieces = crack(sides, rng, *rng.choice(((0, 2), (1, 3))))
        for piece in pieces:
            lay(geo, piece, rng, top=top - rng.uniform(0.0, 0.02 if i in shattered else 0.009),
                tilt=(rng.uniform(-0.004, 0.004), rng.uniform(-0.004, 0.004)), **stone)


def add_dais(geo):
    rng = random.Random(1207)
    add_dais_bed(geo)
    add_medallion(geo)
    add_wave_ring(geo, rng)
    add_ring(geo, rng, 1.65, 2.78, 11, 0.0, cracked=(3, 8), moss=-0.2)
    add_ring(geo, rng, 2.78, 3.84, 17, 0.12, cracked=(1, 7, 12), moss=-0.08)
    add_ring(geo, rng, 3.84, 4.8, 23, 0.05, cracked=(4, 11, 19), shattered=(15,), moss=0.04)
    add_ring(geo, rng, 4.8, 5.22, 34, 0.0, moss=0.14, tone=0.9, chamfer=0.032, chips=0.35)
    add_ring(geo, rng, 5.24, 5.78, 25, 0.1, moss=0.2, tone=0.82, top=-0.022, missing=(6,), chips=0.4, reach=0.05,
             depth=0.2, chamfer=0.026)
    add_ring(geo, rng, 5.78, 6.26, 23, 0.0, moss=0.22, tone=0.74, top=-0.04, missing=(2, 3, 9, 14, 20), chips=0.5,
             reach=0.16, depth=0.2, chamfer=0.024)


# --- Stepping slabs and lantern footings --------------------------------------

def slab_sides(rng, center, width, depth, turn, corners):
    """An irregular slab: corners on a stretched ring, no two slabs alike."""
    c, s = math.cos(turn), math.sin(turn)
    phase = rng.uniform(0, TAU) if corners != 4 else TAU / 8
    points = []
    for i in range(corners):
        loose = 0.24 if corners != 4 else 0.07
        a = phase + TAU * (i + rng.uniform(-loose, loose)) / corners
        x = math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)) * width / 2 * rng.uniform(0.92, 1.08)
        y = math.copysign(abs(math.sin(a)) ** 0.7, math.sin(a)) * depth / 2 * rng.uniform(0.92, 1.08)
        points.append(center + Vector((x * c - y * s, x * s + y * c)))
    return [[a, b] for a, b in zip(points, points[1:] + points[:1])]


def slab_plan():
    """Where the stepping slabs lie: a formal path to the gate, three loose ones, and strays between.

    Returns [(centre, radius, sides, kind)].
    """
    rng = random.Random(77)
    slabs = []

    def put(center, width, depth, turn, corners, kind):
        slabs.append((center, max(width, depth) / 2, slab_sides(rng, center, width, depth, turn, corners), kind))

    y = 6.98
    while y < 15.0:
        depth = rng.uniform(0.92, 1.12)
        put(Vector((rng.uniform(-0.1, 0.1), y + depth / 2 - 0.5)), rng.uniform(1.6, 1.95), depth,
            rng.uniform(-0.03, 0.03), 4, "path")
        y += depth + 0.16
    for bearing in (91, 184, 267):
        r, side = 6.95, rng.uniform(-0.3, 0.3)
        while r < 14.9:
            size = rng.uniform(1.05, 1.4)
            across = polar(1, bearing + 90)
            put(polar(r, bearing) + across * side, size, size * rng.uniform(0.7, 0.86),
                math.radians(rng.uniform(-24, 24) - bearing), rng.choice((5, 6, 6, 7)), "path")
            r += rng.uniform(1.18, 1.42)
            side = max(-0.62, min(0.62, side + rng.uniform(-0.55, 0.55)))
    strays = 0
    for _ in range(4000):
        if strays == 25:
            break
        p = polar(rng.uniform(7.0, 14.5), rng.uniform(0, 360))
        size = rng.uniform(0.62, 1.2)
        gap = min((p - c).length - r for c, r, *_ in slabs) - size / 2
        keep_clear = [(lamp, 1.05) for lamp in LANTERNS] + [(bed, 1.3) for bed, _ in LOTUS_BEDS]
        clear = all((p - spot).length > room + size / 2 for spot, room in keep_clear)
        if 0.14 < gap < 1.5 and clear:
            put(p, size, size * rng.uniform(0.68, 0.9), rng.uniform(0, TAU), rng.choice((5, 6, 7)), "stray")
            strays += 1
    return slabs


def add_slabs(geo):
    rng = random.Random(501)
    for i, (_, _, sides, kind) in enumerate(slab_plan()):
        split = i in (2, 5, 12, 19, 27, 34, 41)
        for piece in crack(sides, rng, 0, len(sides) // 2, gap=0.02) if split else [sides]:
            slope = math.radians(0.9)
            lay(geo, piece, rng, moss=0.02 if kind == "path" else 0.22, tone=0.94, chips=0.3, chamfer=0.028, depth=0.22,
                tilt=(rng.uniform(-slope, slope) * 0.7, rng.uniform(-slope, slope) * 0.7), dish=0.008)


def add_footings(geo):
    """Each lantern stands on a stepped octagonal plinth inside its own small ring of stones."""
    rng = random.Random(88)
    top = FOOTING_TOP
    profile = [(0.498, -0.08), (0.498, 0.05), (0.476, 0.072), (0.43, 0.078), (0.43, top - 0.022), (0.408, top),
               (0.3, top), (0.0, top)]
    for lamp in LANTERNS:
        add_ring(geo, rng, 0.5, 0.98, 6, rng.uniform(0, TAU), gap=0.028, center=lamp, reach=0.07, moss=0.2, tone=0.9,
                 top=-0.002, chips=0.3, depth=0.24, chamfer=0.026, spacing=0.3)
        paint = stone_paint(scale_color(rng.choice(STONES), 0.95), rng.uniform(0, 60))
        verts, faces = turned(lathe(profile, 8, cap_start=False), TAU / 16 + math.atan2(-lamp.x, lamp.y))
        geo.add(([v + Vector((*lamp, 0)) for v in verts], faces),
                lambda p: mix(paint(p), moss_color(p), 0.8 * mossiness(p, 0.1) * ramp(0.12, 0.0, p.z)), "M_Stone",
                closed=False)


# --- Age: moss cushions and hairline cracks laid over the paving --------------

def cushion(rng, center, size, rise):
    """A small, uneven pad of moss that sinks into the stone at its rim."""
    n = 7
    phase = rng.uniform(0, TAU)
    rim = [polar(size * rng.uniform(0.78, 1.18), math.degrees(-phase - TAU * i / n)) for i in range(n)]
    verts = [Vector((*center, rise))]
    verts += [Vector((*(center + p * 0.62), rise * 0.72)) for p in rim] + [Vector((*(center + p), -0.024)) for p in rim]
    faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    faces += [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]
    return verts, faces


def add_moss(geo):
    """Moss swells out of the joints where it is damp: round the dais, on the slabs and about the lanterns."""
    rng = random.Random(909)
    # Each patch is (middle, direction the joint runs, number of pads).
    patches = []
    for r in (1.64, 2.78, 3.84, 4.8, 5.23, 5.78):
        count = round(r * 5)
        for i in range(count):
            a = TAU * (i + rng.random()) / count
            p = Vector((math.cos(a), math.sin(a))) * r
            if mossiness(p, -0.2 + 0.07 * r) > rng.uniform(0.5, 0.95):
                patches.append((p, Vector((-p.y, p.x)) / r, rng.randrange(2, 5)))
    for center, radius, sides, _ in slab_plan():
        outline, b = [side[0] for side in sides], rng.uniform(0, 360)
        p = center + polar(radius * rng.uniform(0.5, 0.85), b)
        if inside(p, outline) and edge_distance(p, outline) > 0.12:
            patches.append((p, polar(1, b + 90), rng.randrange(1, 3)))
    for lamp in LANTERNS:
        for _ in range(2):
            b = rng.uniform(0, 360)
            patches.append((lamp + polar(0.52, b), polar(1, b + 90), 2))
    for middle, along, pads in patches:
        for k in range(pads):
            step = (k - (pads - 1) / 2) * 0.085 + rng.uniform(-0.02, 0.02)
            seat = middle + along * step + polar(rng.uniform(0, 0.03), rng.uniform(0, 360))
            geo.add(cushion(rng, seat, rng.uniform(0.045, 0.095), rng.uniform(0.002, 0.006)),
                    lambda p: scale_color(moss_color(p), 0.95 + 0.2 * ramp(-0.02, 0.006, p.z)), "M_Stone", closed=False)


def add_hairlines(geo):
    """Fine cracks wandering across the larger stones."""
    rng = random.Random(314)
    for start in scatter(rng, 1.15, (-5.2, -5.2, 5.2, 5.2), lambda p: 1.8 < p.length < 5.0):
        heading, p = rng.uniform(0, TAU), start
        line = [p]
        for _ in range(rng.randrange(4, 8)):
            heading += rng.uniform(-0.75, 0.75)
            p = p + Vector((math.cos(heading), math.sin(heading))) * rng.uniform(0.06, 0.15)
            line.append(p)
        verts = []
        for i, q in enumerate(line):
            along = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
            half = 0.0065 * math.sin(math.pi * (i + 0.35) / (len(line) - 0.3))
            verts += [Vector((*(q + Vector((-along.y, along.x)) * half * k), 0.0015)) for k in (1, -1)]
        faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(line) - 1)]
        geo.add((verts, faces), scale_color(SILT, 0.8), "M_Stone", closed=False)


# --- Lie of the land ----------------------------------------------------------

def bearing_of(p):
    return math.degrees(math.atan2(p[0], p[1])) % 360


def apart(a, b):
    """Degrees between two bearings."""
    return abs((a - b + 180) % 360 - 180)


def along_table(table, x):
    """Smooth interpolation through (x, value) rows."""
    for (x0, v0), (x1, v1) in zip(table, table[1:]):
        if x <= x1:
            return lerp(v0, v1, ramp(x0, x1, x))
    return table[-1][1]


def shore_radius(bearing):
    """The pond is a rough circle, with a bay at the back left for the islet and level landings where paths end."""
    p = polar(1.0, bearing)
    r = max(15.44, 15.8 + 0.36 * fbm(p, 2.4, 21) + 0.12 * fbm(p, 9.0, 22))
    for landing in LANDINGS:
        r = lerp(15.46, r, ramp(4.5, 9.0, apart(bearing, landing)))
    return max(r, along_table(BAY, bearing))


def edge_radius(bearing):
    """Where the island breaks off."""
    p = polar(1.0, bearing)
    r = 20.9 + 1.0 * fbm(p, 1.9, 23) + 0.5 * fbm(p, 6.5, 24)
    return r + 4.9 * ramp(290, 302, bearing) * ramp(333, 318, bearing)


def islet_radius(angle):
    return 2.88 + 0.42 * fbm((math.cos(angle), math.sin(angle)), 1.7, 25)


def resample(loop, spacing):
    """Even points along a closed loop."""
    total, at = polyline(loop + loop[:1])
    n = round(total / spacing)
    return [at(total * i / n)[0] for i in range(n)]


@cache
def pond_loop():
    return resample([polar(shore_radius(b), b) for b in (359.75 - i / 4 for i in range(1440))], 0.34)


@cache
def edge_loop():
    return resample([polar(edge_radius(b), b) for b in (359.75 - i / 4 for i in range(1440))], 1.1)


@cache
def islet_loop():
    return resample([ISLET + Vector((math.cos(a), math.sin(a))) * islet_radius(a)
                     for a in (TAU * i / 180 for i in range(180))], 0.34)


@cache
def shore_tree():
    points = resample(pond_loop(), 0.08) + resample(islet_loop(), 0.08)
    tree = KDTree(len(points))
    for i, p in enumerate(points):
        tree.insert((*p, 0.0), i)
    tree.balance()
    return tree


def inland(p):
    """Metres from the water's edge: positive on land, negative in the pond."""
    out = Vector((p[0], p[1])) - ISLET
    land = out.length < islet_radius(math.atan2(out.y, out.x)) or math.hypot(p[0], p[1]) > shore_radius(bearing_of(p))
    d = shore_tree().find((p[0], p[1], 0.0))[2]
    return d if land else -d


@cache
def lantern_levels():
    return [(spot, open_height(spot)) for spot, _ in EXTRA_LANTERNS]


def land_height(p):
    """The lie of the land, with a level patch under each lantern that stands on it."""
    h = open_height(p)
    for spot, level in lantern_levels():
        h = lerp(h, level, ramp(1.0, 0.5, math.hypot(p[0] - spot.x, p[1] - spot.y)))
    return h


def open_height(p):
    d = inland(p)
    if d < 0:
        return WATER + max(d, -0.6) * 0.9
    far = ramp(-6.0, 9.0, p[1])
    bank = lerp(0.13, 0.27, far) * (1.0 + 0.8 * fbm(p, 0.9, 41))
    beach = min(ramp(3.0, 7.0, apart(bearing_of(p), b)) for b in LANDINGS)
    rise = lerp(0.05, 0.12, far) * d + 0.2 * fbm(p, 0.33, 42) * ramp(0.4, 2.5, d) + 0.04 * fbm(p, 1.7, 43)
    h = WATER + (bank * lerp(0.25, 1.0, beach) - WATER) * ramp(-0.02, lerp(0.7, 0.24, beach), d) + max(rise, -0.05)
    # Level ground under the gate and its steps, and around the tower.
    h = lerp(h, COURT_TOP - 0.06, ramp(3.4, 2.4, abs(p[0])) * ramp(16.2, 16.8, p[1]) * ramp(20.4, 19.2, p[1]))
    if abs(p[0]) < 2.3 and p[1] < 16.8:
        h = min(h, -0.02)
    return lerp(h, ISLET_TOP, ramp(2.4, 1.6, (Vector((p[0], p[1])) - ISLET).length))


def land_paint(p):
    """Turf and moss over dark soil, worn bare where paths come ashore."""
    d = inland(p)
    soil = scale_color(mix(EARTHS[0], EARTHS[1], 0.4 + 0.9 * fbm(p, 1.6, 44)), lerp(0.4, 0.9, ramp(0.0, 0.5, d)))
    gravel = scale_color(EARTHS[2], 1.0 + 0.3 * fbm(p, 4.2, 45))
    turf = mix(moss_color(p), GRASS, ramp(-0.35, 0.45, fbm(p, 0.7, 46)))
    turf = scale_color(turf, 1.0 + 0.4 * fbm(p, 1.1, 47) + 0.2 * fbm(p, 5.0, 48))
    cover = ramp(0.0, 0.13, d + 0.1 * fbm(p, 2.4, 53)) * ramp(-0.62, -0.3, fbm(p, 0.8, 49))
    trodden = ramp(7.5, 2.5, min(apart(bearing_of(p), b) for b in LANDINGS)) * ramp(2.8, 0.6, d + 0.8 * fbm(p, 1.4, 50))
    return mix(mix(soil, turf, cover), gravel, 0.85 * trodden)


def add_banks(geo):
    """The strip of land around the pond, and the islet, with extra points where rocks stand on it."""
    rng = random.Random(93)
    feet = rock_feet()
    pond, islet = pond_loop(), islet_loop()
    n = len(pond)
    steps = (0.0, 0.12, 0.27, 0.6)
    near = [p for d in steps for p in (inset(pond, [-d] * n) if d else pond)]
    box = (-27, -23, 23, 27)
    edge = edge_loop()

    def open_land(p):
        r, b = p.length, bearing_of(p)
        return shore_radius(b) + 0.7 < r < edge_radius(b) - 0.35 and inland(p) > 0.8

    spread = scatter(rng, 0.76, box, open_land, taken=feet)
    verts, faces = fill(edge, near + spread + [p for p in feet if inland(p) > 0.05], holes=[inset(pond, [0.4] * n)])
    geo.add(([Vector((*p, land_height(p))) for p in verts], faces), land_paint, "M_Stone", closed=False)

    m = len(islet)
    shelf = [p for d in steps for p in (inset(islet, [d] * m) if d else islet)]
    middle = scatter(rng, 0.45, (ISLET.x - 3, ISLET.y - 3, ISLET.x + 3, ISLET.y + 3),
                     lambda p: inland(p) > 0.75 and (p - ISLET).length < 3)
    verts, faces = fill(inset(islet, [-0.4] * m), shelf + middle)
    geo.add(([Vector((*p, land_height(p))) for p in verts], faces), land_paint, "M_Stone", closed=False)


# --- Rocks --------------------------------------------------------------------

def shape_of(bm):
    """The points and faces of a mesh, sorted: bmesh returns them in an order that changes from run to run."""
    points = sorted(bm.verts, key=lambda v: tuple(v.co))
    index = {v: i for i, v in enumerate(points)}
    faces = []
    for f in bm.faces:
        around = [index[v] for v in f.verts]
        first = around.index(min(around))
        faces.append(tuple(around[first:] + around[:first]))
    shape = [v.co.copy() for v in points], sorted(faces)
    bm.free()
    return shape


def facings(verts, faces):
    """Area-weighted normal at every vertex."""
    out = [Vector() for _ in verts]
    for f in faces:
        a = verts[f[0]]
        n = sum(((verts[f[i]] - a).cross(verts[f[i + 1]] - a) for i in range(1, len(f) - 1)), Vector())
        for i in f:
            out[i] += n
    return [n.normalized() if n.length > 0 else Vector((0, 0, 1)) for n in out]


def add_faced(geo, shape, paint, mat="M_Stone", **options):
    """Adds an outward-wound shape whose paint also depends on which way each point faces."""
    verts, faces = shape
    geo.add(shape, mat=mat, closed=False, **options)
    geo.colors[-len(verts):] = [paint(p, n) for p, n in zip(verts, facings(verts, faces))]


def boulder(size, seed, cuts=9, worn=0.16, grain=1):
    """A weathered rock: a block hacked by random planes, its edges worn round. Higher `grain` keeps more facets."""
    rng = random.Random(seed)
    bm = bmesh.new()
    if grain:
        bmesh.ops.create_icosphere(bm, subdivisions=grain, radius=1.12)
    else:
        tumbled = Euler([rng.uniform(0, TAU) for _ in range(3)]).to_matrix().to_4x4()
        bmesh.ops.create_cube(bm, size=1.55, matrix=tumbled)
    for _ in range(cuts):
        normal = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0.25, 0.7))).normalized()
        cut = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], dist=1e-4,
                                     plane_co=normal * rng.uniform(0.62, 0.9), plane_no=normal, clear_outer=True)
        rim = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if rim:
            bmesh.ops.edgeloop_fill(bm, edges=rim)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(20), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.12)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-3)
    bm.normal_update()
    sharp = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0.0) > math.radians(22)]
    bmesh.ops.bevel(bm, geom=sharp, offset=worn, offset_type="OFFSET", segments=1, profile=0.5, affect="EDGES",
                    clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    verts, faces = shape_of(bm)
    off = Vector((rng.uniform(-50, 50), rng.uniform(-50, 50), rng.uniform(-50, 50)))
    shaped = []
    for v in verts:
        q = v * (1.0 + 0.1 * noise.noise(v * 1.4 + off))
        # The lower half spreads instead of tucking under, so the rock sits in the ground rather than on it.
        spread = 1.0 + 0.75 * max(0.0, 0.1 - q.z)
        shaped.append(Vector((q.x * size[0] * spread, q.y * size[1] * spread, q.z * size[2])))
    return shaped, faces


def rock_paint(seed, foot, moss=0.0):
    """Grey rock, damp at the foot, moss over the shoulders."""
    base = ROCKS[int(seed) % len(ROCKS)]

    def paint(p, n):
        c = scale_color(base, 1.0 + 0.26 * fbm(p, 1.2, seed) + 0.16 * fbm(p, 4.6, seed + 1))
        c = mix(c, EARTHS[2], 0.45 * ramp(0.1, 0.6, fbm(p, 0.9, seed + 2)))
        c = scale_color(c, lerp(0.52, 1.0, ramp(foot - 0.05, foot + 0.3, p.z)) * lerp(0.86, 1.1, ramp(-0.2, 0.9, n.z)))
        cover = ramp(0.35, 0.8, n.z + 0.35 * fbm(p, 2.3, 51)) * ramp(-0.35, 0.15, fbm(p, 0.7, 52) + moss)
        return mix(c, moss_color(p), 0.95 * cover)

    return paint


def set_rock(geo, center, size, turn, seed, sink=0.3, moss=0.0, **cut):
    """Beds a rock into the land (or the shallows): its foot follows the slope, and faces nobody can see are dropped."""
    ground = max(land_height(center), WATER - 0.12)
    middle = ground + size[2] * (1 - sink)
    verts, faces = place(boulder(size, seed, **cut), (*center, middle), (0, 0, turn))
    land = [max(land_height(v), WATER - 0.05) for v in verts]
    for v, level in zip(verts, land):
        if v.z < middle - 0.25 * size[2]:
            v.z = min(v.z, level - 0.1)
    buried = [v.z < level - 0.06 for v, level in zip(verts, land)]
    # Moving the foot bends its faces, so cut them into the triangles the water will be measured against.
    faces = [(f[0], f[i], f[i + 1]) for f in faces if not all(buried[i] for i in f) for i in range(1, len(f) - 1)]
    used = sorted({i for f in faces for i in f})
    index = {old: new for new, old in enumerate(used)}
    add_faced(geo, ([verts[i] for i in used], [tuple(index[i] for i in f) for f in faces]),
              rock_paint(seed, ground, moss))


# The large rocks: (radius, bearing, size, turn, seed). Low ones on the near side.
OUTCROPS = (
    (17.5, 33.5, (1.35, 1.1, 1.5), 20, 3), (18.4, 37.5, (1.6, 1.25, 2.2), 70, 14),
    (16.7, 38.5, (0.95, 0.8, 0.9), 10, 9), (17.2, 29.5, (0.8, 0.65, 0.75), 50, 27),
    (16.9, 63, (1.2, 0.95, 1.05), 100, 5), (17.7, 60, (0.8, 0.7, 0.8), 30, 16),
    (16.6, 97.5, (0.85, 0.7, 0.62), 0, 11), (17.4, 116, (1.1, 0.9, 0.7), 40, 21),
    (17.0, 136, (0.9, 0.8, 0.5), 80, 7), (17.6, 157, (1.0, 0.8, 0.5), 15, 31),
    (17.1, 196, (0.9, 0.75, 0.48), 60, 13), (17.7, 219, (1.1, 0.85, 0.55), 5, 18),
    (16.9, 240, (0.95, 0.8, 0.6), 95, 24), (16.7, 277, (1.2, 0.95, 1.0), 45, 8),
    (17.6, 280.5, (0.9, 0.8, 1.2), 20, 33), (17.3, 341.5, (1.1, 0.9, 1.1), 65, 6),
    (18.4, 344.5, (0.8, 0.7, 1.25), 0, 12), (22.0, 326.5, (1.2, 0.9, 1.3), 30, 19),
)


@cache
def rock_plan():
    """Every rock on the banks: the outcrops, then a broken line along the water. [(centre, size, turn, seed, sink)]"""
    rng = random.Random(41)
    rocks = [(polar(r, b), size, turn, seed, 0.28) for r, b, size, turn, seed in OUTCROPS]
    for loop, scale in ((pond_loop(), 1.0), (islet_loop(), 0.8)):
        i = 0
        while i < len(loop) - 2:
            p = loop[i]
            bearing, on_islet = bearing_of(p), loop is not pond_loop()
            keep_clear = ((BRIDGE_FROM, 1.5), (BRIDGE_TO, 1.5), (BOAT, 2.1),
                          *((spot, 1.4) for spot, _ in EXTRA_LANTERNS))
            in_the_way = any((p - spot).length < room for spot, room in keep_clear)
            at_landing = not on_islet and (min(apart(bearing, b) for b in LANDINGS) < 5.0 or apart(bearing, 0) < 11.0)
            if in_the_way or at_landing or fbm(p, 0.3, 61) < -0.26:
                i += 2
                continue
            long = rng.uniform(0.26, 0.62) * scale * lerp(0.9, 1.35, ramp(-4, 10, p.y))
            size = (long, long * rng.uniform(0.66, 0.9), long * rng.uniform(0.55, 0.85))
            along = (loop[(i + 1) % len(loop)] - loop[i - 1]).normalized()
            # Up the bank round the pond, out into the shallows round the islet.
            center = p + Vector((along.y, -along.x)) * long * rng.uniform(0.1, 0.5)
            if not on_islet:
                center *= max(1.0, (CLEAR + 0.08 + long) / center.length)
            rocks.append((center, size, math.degrees(math.atan2(along.y, along.x)) + rng.uniform(-30, 30),
                          rng.randrange(1000), 0.42))
            i += max(1, round(long * rng.uniform(1.5, 2.6) / 0.34))
    return rocks


def add_rocks(geo):
    for center, size, turn, seed, sink in rock_plan():
        large = max(size) > 0.75
        set_rock(geo, center, size, turn, seed, sink, moss=0.12, cuts=13 if large else 4, worn=0.065 if large else 0.15,
                 grain=1 if large else 0)


def rock_feet():
    """Points at the foot of every larger rock, where the ground darkens, and round the lanterns, where it is level."""
    feet = [spot + polar(reach, 45 * k) for spot, _ in EXTRA_LANTERNS for reach in (0.0, 0.5, 1.0)
            for k in range(8 if reach else 1)]
    for center, size, turn, *_ in rock_plan():
        if max(size) < 0.42:
            continue
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        for reach in (0.92, 1.3):
            for k in range(8):
                x, y = math.cos(TAU * k / 8) * size[0] * reach, math.sin(TAU * k / 8) * size[1] * reach
                feet.append(center + Vector((x * c - y * s, x * s + y * c)))
    return feet


# --- What grows and lies on the banks -----------------------------------------

@cache
def rock_surface():
    geo = Geo()
    add_rocks(geo)
    return BVHTree.FromPolygons(geo.verts, geo.faces)


def under_rock(p, margin=0.06):
    """True where a rock covers the ground at a point, or within `margin` of it."""
    around = [p] + [p + polar(margin, 90 * k) for k in range(4)]
    return any(rock_surface().ray_cast(Vector((q.x, q.y, 9.0)), Vector((0, 0, -1)))[0] is not None for q in around)


def bare_ground(p):
    """True where nothing else stands: no boat, court, tower, lantern, bridge end or rock."""
    taken = ((BOAT, 1.1), (ISLET, 2.1), (BRIDGE_FROM, 0.9), (BRIDGE_TO, 0.9),
             *((spot, 0.6) for spot, _ in EXTRA_LANTERNS))
    if abs(p.x) < 2.75 and p.y > 15 or any((p - spot).length < room for spot, room in taken):
        return False
    return not under_rock(p)


def ashore(rng, reach, count):
    """A stream of random points on the bank, up to `reach` metres from the pond."""
    loop = pond_loop()
    for _ in range(count):
        i = rng.randrange(len(loop))
        along = (loop[(i + 1) % len(loop)] - loop[i - 1]).normalized()
        yield loop[i] + Vector((along.y, -along.x)) * rng.uniform(0.0, reach) + along * rng.uniform(-0.2, 0.2)


def add_blade(geo, rng, foot, height, bent):
    """One blade of grass, broad side to the camera's side of the pond and lit like the ground it stands on."""
    turn = rng.uniform(-0.7, 0.7)
    across = Vector((math.cos(turn), math.sin(turn), 0)) * rng.uniform(0.016, 0.028)
    lean = polar(height * rng.uniform(0.12, 0.6), rng.uniform(0, 360), 0.0)
    tip = foot + lean + Vector((0, 0, height * 0.94))
    fresh = scale_color(mix(moss_color(foot), GRASS, rng.random()), rng.uniform(0.95, 1.3))
    root, end = scale_color(fresh, 0.4), mix(fresh, STRAW, rng.uniform(0.2, 1.0))
    if bent:
        middle = foot + lean * 0.3 + Vector((0, 0, height * 0.58))
        verts = [foot - across, foot + across, middle + across * 0.8, middle - across * 0.8, tip]
        faces, colors = [(0, 1, 2, 3), (3, 2, 4)], [root, root, fresh, fresh, end]
    else:
        verts = [foot - across, foot + across, tip]
        faces, colors = [(0, 1, 2)], [root, root, end]
    normal = (Vector((0, -0.45, 0.9)) + lean / height * 0.4).normalized()
    geo.add((verts, faces), mat="M_Leaf", closed=False, normals=[normal] * len(verts))
    geo.colors[-len(verts):] = colors


def add_grass(geo):
    """Turf fringes along the water and across the banks, with taller tufts in the lee of the rocks."""
    rng = random.Random(202)

    def grows(p):
        d, b = inland(p), bearing_of(p)
        on_a_path = min(apart(b, landing) for landing in LANDINGS[1:]) < 6.0
        if on_a_path or not 0.05 < d < 3.4 or p.length > edge_radius(b) - 0.4:
            return False
        thinning = rng.random() * (0.6 + d) < 1.0
        return thinning and fbm(p, 0.75, 63) > (-0.16 if p.y > 2 else -0.02) + 0.12 * d and bare_ground(p)

    def tuft(seat, height, blades, bent):
        for _ in range(blades):
            foot = seat + polar(rng.uniform(0.0, 0.13), rng.uniform(0, 360))
            if under_rock(foot, 0.03):
                continue
            add_blade(geo, rng, Vector((*foot, land_height(foot) - 0.02)), height * rng.uniform(0.55, 1.1), bent)

    for seat in sow(0.36, ashore(rng, 3.4, 9000), grows):
        tuft(seat, lerp(0.17, 0.3, ramp(-4, 8, seat.y)) * rng.uniform(0.75, 1.3), rng.randrange(6, 10), False)
    for center, size, *_ in rock_plan():
        if max(size) < 0.55 or center.y < 0:
            continue
        # Step out from the rock until there is ground to grow in.
        away = polar(1, rng.uniform(90, 270))
        seat = next((q for q in (center + away * (max(size) * k / 10) for k in range(8, 18)) if not under_rock(q, 0.1)),
                    None)
        if seat and inland(seat) > 0.05 and seat.length > CLEAR + 0.2:
            tuft(seat, rng.uniform(0.34, 0.5), 9, True)


def add_pebbles(geo):
    """Shingle washed up where the paths come ashore and in the gaps between the shore rocks."""
    rng = random.Random(77)
    n = 6

    def washed(p):
        if p.length < CLEAR + 0.24:
            return False
        d, landing = inland(p), min(apart(bearing_of(p), b) for b in LANDINGS[1:])
        beach = d < 1.5 and landing < 7.0 + 3 * fbm(p, 1.1, 64)
        return (beach or d < 0.3 and fbm(p, 1.0, 65) > 0.16) and bare_ground(p)

    for seat in sow(0.36, ashore(rng, 1.5, 5000), washed):
        size, turn = rng.uniform(0.05, 0.12) * (1.0 if rng.random() < 0.85 else 1.6), rng.uniform(0, TAU)
        long = Vector((math.cos(turn), math.sin(turn))) * size
        short = Vector((-long.y, long.x)) * 0.72
        ground = max(land_height(seat), WATER - 0.02)
        verts = []
        for reach, z in ((1.0, -0.3), (0.66, 0.5)):
            for i in range(n):
                wide = reach * rng.uniform(0.86, 1.1)
                rim = long * (math.cos(TAU * i / n) * wide) + short * (math.sin(TAU * i / n) * wide)
                verts.append(Vector((*(seat + rim), ground + size * z)))
        faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))]
        tone = scale_color(rng.choice(ROCKS), rng.uniform(0.75, 1.2))
        add_faced(geo, (verts, faces), lambda _, normal: scale_color(tone, lerp(0.6, 1.1, ramp(-0.1, 0.9, normal.z))))


def add_roots(geo):
    """Roots of the shore trees, gripping the bank on their way down to the water."""
    rng = random.Random(58)
    lamps = [spot for spot, _ in EXTRA_LANTERNS]
    for i, (r, b, _, scale) in enumerate(TREES):
        trunk = polar(r, b)
        if inland(trunk) > 3.2 or abs(trunk.x) < 5.5:
            continue
        for k in range(3):
            heading = b + 180 + (k - 1) * 48 + rng.uniform(-14, 14)
            steps = rng.randrange(5, 8)
            if any((trunk + polar(reach, heading) - spot).length < 0.9 for spot in lamps for reach in (0.6, 1.2, 1.8)):
                continue
            line, radii = [], []
            p = trunk + polar(0.16, heading)
            for j in range(steps + 1):
                t = j / steps
                radius = scale * lerp(0.105, 0.018, t ** 0.7)
                rise = radius * lerp(0.9, -0.4, t) * (1 if j % 2 else 0.55)
                line.append(Vector((*p, max(land_height(p), WATER - 0.1) + rise)))
                radii.append(radius)
                heading += rng.uniform(-24, 24)
                p = p + polar(rng.uniform(0.2, 0.32), heading)
            if any(q.xy.length > edge_radius(bearing_of(q)) - 0.3 for q in line):
                continue
            add_faced(geo, tube(line, radii, 5, cap=False), wood_paint(BARK, polar(1, heading, 0), i * 7 + k, moss=0.9))


# --- The broken edge of the island --------------------------------------------

# Layers from the turf down: (depth, how far the layer stands out, colour).
STRATA = (
    (0.0, 0.0, "#54603a"), (0.07, 0.09, "#4a5230"), (0.2, 0.0, "#3a2c1f"), (0.5, -0.14, "#5a4330"),
    (0.57, 0.2, "#8b8071"), (0.95, 0.26, "#7b7267"), (1.02, -0.06, "#4a4139"), (1.4, -0.02, "#6d6357"),
    (1.47, 0.28, "#86796a"), (2.0, 0.2, "#6a6158"), (2.1, -0.25, "#3f3a35"), (2.7, 0.1, "#5f5850"),
    (3.3, 0.0, "#4d4843"), (3.9, 0.0, "#3b3835"), (4.4, 0.0, "#2e2c2b"),
)


def fractured(x, level):
    """Steps of random width and height in -1..1: rock splits into blocks, not waves."""
    column = math.floor(x * 0.95 + 0.35 * math.sin(x * 2.3 + level) + level * 7.7)
    return 2 * noise.cell(Vector((column + 0.5, level + 0.5, 3.5))) - 1


def add_cliff(geo):
    """Turf, soil and split rock, tapering away under the island."""
    rim = [Vector(p) for p in edge_loop()]
    n = len(rim)
    walk = [i * 1.1 for i in range(n)]
    verts, colors = [], []
    for k, (depth, out, color) in enumerate(STRATA):
        taper = 0.2 * depth + 0.38 * depth ** 2.1
        rough = ramp(0.3, 1.2, depth)
        for i, p in enumerate(rim):
            block = fractured(walk[i], k // 2)
            ragged = 0.3 * block + 0.5 * fbm((*p, depth), 0.35, 72)
            r = p.length - taper * (1.0 + 0.3 * fbm(p, 0.16, 71)) + out + rough * ragged
            sag = depth * (1.0 + 0.32 * fbm(p, 0.2, 73)) + rough * 0.12 * block
            flat = p.normalized() * max(r, 1.2)
            q = Vector((*flat, land_height(p) - sag))
            verts.append(q)
            colors.append(scale_color(srgb(color), 1.0 + 0.3 * fbm(q, 0.9, 74) + 0.16 * block * rough))
    faces = [(k * n + i, k * n + i + n, k * n + (i + 1) % n + n, k * n + (i + 1) % n) for k in range(len(STRATA) - 1)
             for i in range(n)]
    faces.append(tuple(reversed(range(len(verts) - n, len(verts)))))
    geo.add((verts, faces), mat="M_Stone", closed=False)
    geo.colors[-len(verts):] = colors


# --- Masonry on the banks -----------------------------------------------------

def rect(x0, y0, x1, y1):
    points = [Vector((x0, y0)), Vector((x1, y0)), Vector((x1, y1)), Vector((x0, y1))]
    return [[a, b] for a, b in zip(points, points[1:] + points[:1])]


def add_court(geo):
    """Three broad steps out of the pond and the paved court under the gate."""
    rng = random.Random(616)
    rows = ((15.46, 16.0, 0.13, 3, 2.1), (16.0, 16.56, 0.275, 3, 2.25), (16.56, 17.35, COURT_TOP, 4, 2.45),
            (17.35, 18.2, COURT_TOP, 3, 2.45), (18.2, 19.0, COURT_TOP, 4, 2.4))
    for y0, y1, top, count, half in rows:
        cuts = [-half + 2 * half * (i + (rng.uniform(-0.12, 0.12) if 0 < i < count else 0)) / count
                for i in range(count + 1)]
        for x0, x1 in zip(cuts, cuts[1:]):
            lay(geo, rect(x0 + 0.012, y0 + 0.012, x1 - 0.012, y1 - 0.012), rng, moss=0.0,
                top=top - rng.uniform(0, 0.012), depth=0.3, chamfer=0.035, chips=0.35, spacing=0.3)


def masonry(geo, rng, center, size, turn, tone=1.0):
    """One roughly squared building stone."""
    block = box(size, min(size) * 0.13)
    verts, faces = place(block, (0, 0, 0), (rng.uniform(-1.5, 1.5), rng.uniform(-1.5, 1.5), 0))
    verts = [v * (1.0 + 0.05 * noise.noise(v * 5 + Vector(center) * 3)) for v in verts]
    add_faced(geo, place((verts, faces), center, (0, 0, turn)),
              rock_paint(rng.randrange(100), center[2] - size[2] * 0.6, 0.05 if tone > 0.9 else 0.3))


def add_wall(geo, rng, line, height, ruin=0.0):
    """A dry-stone wall along a polyline, its top course broken away towards the end by `ruin`."""
    length, at = polyline(line)
    courses = max(2, round(height / 0.3))
    for course in range(courses):
        tall = height / courses
        d = rng.uniform(0.0, 0.2)
        while d < length - 0.15:
            long = rng.uniform(0.42, 0.8) * (1.25 if course == courses - 1 else 1.0)
            middle = d + long / 2
            d += long
            if course / courses > 1.0 - ruin * ramp(0.35, 1.0, middle / length) + rng.uniform(-0.1, 0.1):
                continue
            p, along = at(min(middle, length))
            deep = 0.5 if course == courses - 1 else rng.uniform(0.38, 0.46)
            z = land_height(p) - 0.08 + tall * (course + 0.5)
            masonry(geo, rng, (*p, z), (long * 0.97, deep, tall * rng.uniform(0.96, 1.06)),
                    math.degrees(math.atan2(along.y, along.x)), tone=0.8 if course == courses - 1 else 1.0)


def add_walls(geo):
    rng = random.Random(733)
    add_wall(geo, rng, [Vector((2.75, 17.75)), Vector((4.9, 17.6)), Vector((7.4, 16.95))], 1.05, ruin=0.75)
    add_wall(geo, rng, [Vector((-2.75, 17.75)), Vector((-4.6, 17.7)), Vector((-6.3, 17.35))], 1.05, ruin=0.5)
    for b0, b1, r in ((103, 113, 18.2), (146, 156, 18.6), (228, 238, 18.4)):
        add_wall(geo, rng, [polar(r, lerp(b0, b1, i / 3)) for i in range(4)], 0.58, ruin=0.9)


# --- The tower on the islet ---------------------------------------------------

def pointed_arch(width, spring, rise, sill, steps=5):
    """Outline of an opening with a pointed crown, counter-clockwise from the outside, as (x, z)."""
    half = width / 2
    radius = (half * half + rise * rise) / (2 * half)
    sweep = math.atan2(rise, radius - half)
    turns = [sweep * i / steps for i in range(steps + 1)]
    right = [Vector((half - radius + radius * math.cos(a), spring + radius * math.sin(a))) for a in turns]
    left = [Vector((-q.x, q.y)) for q in reversed(right[:-1])]
    return [Vector((-half, sill)), Vector((half, sill)), *right, *left]


def pierced_wall(rng, width, height, holes, thickness, grain=0.36):
    """An upright wall facing -Y from y = 0, with real openings through it."""
    across, up = round(width / grain), round(height / grain)
    outer = ([Vector((-width / 2 + width * i / across, 0)) for i in range(across)]
             + [Vector((width / 2, height * i / up)) for i in range(up)]
             + [Vector((width / 2 - width * i / across, height)) for i in range(across)]
             + [Vector((-width / 2, height - height * i / up)) for i in range(up)])
    free = scatter(rng, grain, (-width / 2, 0, width / 2, height),
                   lambda p: edge_distance(p, outer) > grain * 0.4
                   and all(edge_distance(p, h) > grain * 0.4 and not inside(p, h) for h in holes))
    flat, faces = fill(outer, free, holes)
    verts = [Vector((p.x, 0, p.y)) for p in flat]
    base = len(verts)
    verts += [Vector((p.x, thickness, p.y)) for p in flat]
    faces = faces + [tuple(base + i for i in reversed(f)) for f in faces]
    for hole in holes:
        base, n = len(verts), len(hole)
        verts += [Vector((p.x, 0, p.y)) for p in hole] + [Vector((p.x, thickness, p.y)) for p in hole]
        faces += [(base + i, base + (i + 1) % n, base + n + (i + 1) % n, base + n + i) for i in range(n)]
    return verts, faces


def archivolt(hole, width=0.07, proud=0.035):
    """A plain raised band around an opening, from sill to sill."""
    line = hole[1:] + hole[:1]
    verts, faces = [], []
    for i, p in enumerate(line):
        along = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        out = Vector((along.y, -along.x))
        for reach, y in ((0.0, 0.0), (0.0, -proud), (width, -proud), (width, 0.0)):
            q = p + out * reach
            verts.append(Vector((q.x, y, q.y)))
    for i in range(len(line) - 1):
        for k in range(3):
            a = i * 4 + k
            faces.append((a, a + 1, a + 5, a + 4))
    return verts, faces


def string_course(rng, width, depth, profile):
    """A moulding swept round a rectangle; profile is (outset, height) from the bottom up. Chipped by age."""
    rings = []
    across, back = max(3, round(width / 0.32)), max(3, round(depth / 0.32))
    for out, z in profile:
        w, d = width / 2 + out, depth / 2 + out
        loop = ([Vector((lerp(-w, w, i / across), -d, z)) for i in range(across)]
                + [Vector((w, lerp(-d, d, i / back), z)) for i in range(back)]
                + [Vector((lerp(w, -w, i / across), d, z)) for i in range(across)]
                + [Vector((-w, lerp(d, -d, i / back), z)) for i in range(back)])
        rings.append([p * (1 - rng.uniform(0, 0.012)) if out > 0.05 else p for p in loop])
    return loft(rings, cap_start=False)


def plaster_paint(seed, grime=1.0):
    """Old lime plaster: rain streaks, soot under the ledges, brick showing where it has fallen away."""
    def paint(p, n):
        c = scale_color(PLASTER, lerp(1.1, 0.92, grime) + 0.2 * fbm(p, 0.9, seed) + 0.12 * fbm(p, 4.0, seed + 1))
        streak = fbm((p.x * 4.2, p.y * 4.2, p.z * 0.22), 1.0, seed + 2)
        c = mix(c, SOOT, grime * (0.55 * ramp(0.08, 0.5, streak) + 0.12 * ramp(0.1, 0.5, fbm(p, 1.7, seed + 3))))
        c = mix(c, BRICK, grime * 0.8 * ramp(0.34, 0.42, fbm(p, 1.15, seed + 4)))
        on_ledges = ramp(0.75, 0.9, n.z) * ramp(-0.4, 0.05, fbm(p, 1.6, 55))
        at_foot = 0.8 * ramp(1.3, 0.3, p.z) * ramp(0.0, 0.4, fbm(p, 1.5, 56))
        return mix(c, moss_color(p), min(0.95, on_ledges + at_foot))

    return paint


def hip_roof(width, depth, height, lift, rows=6, cols=8):
    """A small tiled roof: slopes that sag, corners that sweep up. Starts under the eaves."""
    def loop(shrink, z, flare):
        points = []
        corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        for (x0, y0), (x1, y1) in zip(corners, corners[1:] + corners[:1]):
            for i in range(cols):
                t = i / cols
                corner = abs(2 * t - 1) ** 3
                x, y = lerp(x0, x1, t), lerp(y0, y1, t)
                points.append(Vector((x * width / 2 * shrink * (1 + 0.05 * corner * flare),
                                      y * depth / 2 * shrink * (1 + 0.05 * corner * flare), z + lift * corner * flare)))
        return points

    rings = [loop(0.72, -0.02, 0.0), loop(1.0, -0.03, 1.0), loop(1.0, 0.035, 1.0)]
    for k in range(1, rows + 1):
        t = k / rows
        rings.append(loop(1 - 0.93 * t, 0.035 + (height - 0.035) * (0.38 * t + 0.62 * t * t), (1 - t) ** 2))
    return loft(rings, cap_start=False, cap_end=True)


def tile_paint(p, n):
    rows = 0.5 + 0.5 * math.sin(p.z * 58)
    c = scale_color(mix(srgb("#5d4a40"), srgb("#776456"), 0.5 + fbm(p, 3.0, 57)), 0.8 + 0.3 * rows)
    return mix(c, moss_color(p), 0.85 * ramp(-0.05, 0.35, fbm(p, 2.2, 58)) * ramp(0.2, 0.7, n.z))


# Each storey: width, depth, height, then openings per long and short side as (count, width, spring, rise).
STOREYS = (
    (2.95, 2.5, 1.72, (3, 0.6, 0.78, 0.44), (2, 0.6, 0.78, 0.44)),
    (2.3, 1.92, 1.4, (3, 0.46, 0.66, 0.34), (2, 0.46, 0.66, 0.34)),
    (1.56, 1.3, 1.08, (1, 0.5, 0.52, 0.3), (1, 0.44, 0.52, 0.3)),
)


def add_tower(geo):
    """Three shrinking storeys of pointed arches under a small swept roof."""
    rng = random.Random(1886)
    local = Geo()
    paint, trim = plaster_paint(60), plaster_paint(60, grime=0.4)
    for width, depth, base in ((3.6, 3.15, 0.0), (3.32, 2.87, 0.14)):
        step = [(0.0, base - 0.25), (0.0, base + 0.1), (-0.035, base + 0.14), (-0.3, base + 0.14)]
        add_faced(local, string_course(rng, width, depth, step), trim)
    z = 0.28
    for width, depth, height, long_side, short_side in STOREYS:
        for k in range(4):
            count, w, spring, rise = long_side if k % 2 == 0 else short_side
            side, reach = (width, depth / 2) if k % 2 == 0 else (depth, width / 2)
            pitch = (side - 0.3) / count
            holes = [[p + Vector(((i - (count - 1) / 2) * pitch, 0)) for p in pointed_arch(w, spring, rise, 0.06)]
                     for i in range(count)]
            matrix = trs((0, 0, z), (0, 0, 90 * k)) @ Matrix.Translation((0, -reach, 0))
            pieces = [(pierced_wall(rng, side, height, holes, 0.24), paint)]
            # Only the sides that face the pond carry carved bands.
            if k != 2:
                pieces += [(archivolt(hole), trim) for hole in holes]
            for (verts, faces), finish in pieces:
                add_faced(local, ([matrix @ v for v in verts], faces), finish)
        for sx in (-1, 1):
            for sy in (-1, 1):
                pier = box((0.24, 0.24, height), 0.03)
                add_faced(local, place(pier, (sx * (width / 2 - 0.09), sy * (depth / 2 - 0.09), z + height / 2)), trim)
        z += height
        ledge = [(0.0, z - 0.02), (0.05, z), (0.06, z + 0.05), (0.13, z + 0.09), (0.15, z + 0.17), (0.11, z + 0.2),
                 (-0.2, z + 0.22), (-0.42, z + 0.22)]
        add_faced(local, string_course(rng, width, depth, ledge), trim)
        z += 0.21
    width, depth = STOREYS[-1][:2]
    roof = hip_roof(width + 0.62, depth + 0.62, 0.62, 0.2)
    add_faced(local, place(roof, (0, 0, z - 0.02)), tile_paint)
    for sx in (-1, 1):
        for sy in (-1, 1):
            line = [Vector((sx * (width / 2 + 0.31) * (1 - 0.93 * t) * (1 + 0.05 * (1 - t) ** 2),
                            sy * (depth / 2 + 0.31) * (1 - 0.93 * t) * (1 + 0.05 * (1 - t) ** 2),
                            z + 0.03 + 0.585 * (0.38 * t + 0.62 * t * t) + 0.2 * (1 - t) ** 2))
                    for t in (0.98, 0.75, 0.5, 0.28, 0.1, 0.0)]
            tip = line[-1] + Vector((sx * 0.09, sy * 0.09, 0.09))
            add_faced(local, tube(line + [tip, tip + Vector((sx * 0.02, sy * 0.02, 0.09))],
                                  [0.05, 0.05, 0.05, 0.05, 0.05, 0.048, 0.036, 0.012], 6), tile_paint)
    crown = [(0.14, z + 0.52), (0.15, z + 0.62), (0.08, z + 0.68), (0.07, z + 0.74), (0.12, z + 0.82), (0.13, z + 0.9),
             (0.08, z + 1.0), (0.03, z + 1.09), (0.0, z + 1.18)]
    add_faced(local, lathe(crown, 10, cap_start=False), trim)
    geo.merge(local, trs((*ISLET, ISLET_TOP - 0.06), (0, 0, 27)))


# --- Timber -------------------------------------------------------------------

def wood_paint(base, axis, seed, moss=0.0, wear=0.25):
    """Weathered timber: grain runs along `axis`, tops bleached by the sun."""
    axis = Vector(axis).normalized()

    def paint(p, n):
        across = p - axis * (p.dot(axis) * 0.94)
        c = scale_color(base, 1.0 + 0.36 * fbm(across, 7.0, seed) + 0.16 * fbm(p, 1.6, seed + 1))
        c = scale_color(c, lerp(0.82, 1.0 + wear, ramp(-0.1, 1.0, n.z)))
        return mix(c, moss_color(p), moss * ramp(0.45, 0.9, n.z) * ramp(-0.1, 0.3, fbm(p, 1.8, seed + 2)))

    return paint


def squared(width, height, ease):
    """Section of a sawn timber with eased edges, as (towards the left, up)."""
    w, h = width / 2, height / 2
    return [(-w + ease, -h), (w - ease, -h), (w, -h + ease), (w, h - ease), (w - ease, h), (-w + ease, h),
            (-w, h - ease), (-w, -h + ease)]


def beam(a, b, width, height, cuts=3, ease=0.018, camber=0.0):
    """A squared timber from a to b with eased edges. Camber lifts its ends."""
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    side = Vector((0, 0, 1)).cross(along)
    side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
    up = along.cross(side)
    rings = []
    for k in range(cuts + 1):
        t = k / cuts
        middle = a.lerp(b, t) + Vector((0, 0, camber * abs(2 * t - 1) ** 2.2))
        rings.append([middle + side * x + up * z for x, z in squared(width, height, ease)])
    return loft(rings)


def add_beam(geo, a, b, width, height, base=TIMBER, seed=0, moss=0.0, **shape):
    add_faced(geo, beam(a, b, width, height, **shape), wood_paint(base, Vector(b) - Vector(a), seed, moss), "M_Wood")


def add_post(geo, foot, height, radius, seed, base=TIMBER, sides=14):
    """A round post, thicker at the foot, a little out of true."""
    rows = [(radius * 1.02, 0.0), (radius * 1.08, 0.12 * height), (radius, 0.4 * height),
            (radius * 0.95, 0.75 * height), (radius * 0.92, height)]
    verts, faces = lathe(rows, sides)
    for v in verts:
        if v.xy.length > 0:
            bark = (*v.xy.normalized(), v.z * 0.4)
            v.x, v.y = v.x * (1 + 0.05 * fbm(bark, 2.0, seed)), v.y * (1 + 0.05 * fbm(bark, 2.0, seed + 3))
    add_faced(geo, ([v + Vector(foot) for v in verts], faces), wood_paint(base, (0, 0, 1), seed), "M_Wood")


# --- The gate -----------------------------------------------------------------

GATE_HALF = 1.95
EAVE = 1.28


def gate_roof(u, v):
    """A point on top of the gate roof: u is -1..1 along the ridge, v is 0 at the ridge and 1 at the eaves."""
    z = 4.62 + 0.2 * u * u - 0.92 * (1.42 * v - 0.42 * v * v) + 0.36 * abs(u) ** 3 * v * v
    return Vector((u * (2.72 + 0.3 * v), v * EAVE, z))


def add_shingles(geo, rng):
    """Overlapping courses of split shingles, each a separate board."""
    rows = 7
    for face in (-1, 1):
        for row in range(rows):
            u = -1.0
            shift = rng.uniform(0.0, 0.05)
            while u < 0.995:
                wide = rng.uniform(0.1, 0.165)
                u0, u1 = u, min(1.0, u + wide + (shift if u == -1.0 else 0))
                if 1.0 - u1 < 0.05:
                    u1 = 1.0
                u = u1
                v0, v1 = max(0.0, row / rows - 0.02), min(1.05, (row + 1.18) / rows + rng.uniform(-0.02, 0.02))
                raised = rng.uniform(0.0, 0.012)
                verts = []
                for v, thick in ((v0, 0.012), (v1, 0.05 + raised)):
                    for w in (u0 + 0.004, u1 - 0.004):
                        p = gate_roof(w, v)
                        verts += [p + Vector((0, 0, thick)), p + Vector((0, 0, thick - 0.045))]
                faces = [(2, 6, 4, 0), (6, 7, 5, 4), (4, 5, 1, 0), (3, 7, 6, 2)]
                verts = [Vector((p.x, p.y * face, p.z)) for p in verts]
                if face < 0:
                    faces = [f[::-1] for f in faces]
                tone = scale_color(SHINGLE, rng.uniform(0.72, 1.25))
                add_faced(geo, (verts, faces), wood_paint(tone, (0, face, -0.5), rng.uniform(0, 50), moss=0.9),
                          "M_Wood")


def add_roof_lining(geo):
    """What closes the roof behind the shingles: boards seen from beneath, and a dark underlay seen between them."""
    cols = 12
    # The last row of boards turns up to meet the edge of the lowest shingles.
    boards = ((0.0, -0.045), (0.35, -0.045), (0.7, -0.045), (1.0, -0.045), (1.045, 0.012))
    underlay = ((0.0, -0.02), (0.35, -0.02), (0.7, -0.02), (1.0, -0.02))
    for rows, side, tone in ((boards, -1, 0.75), (underlay, 1, 0.35)):
        for face in (-1, 1):
            points = [gate_roof(lerp(-1, 1, i / cols), v) + Vector((0, 0, drop)) for v, drop in rows
                      for i in range(cols + 1)]
            verts = [Vector((p.x, p.y * face, p.z)) for p in points]
            faces = [(a, a + cols + 1, a + cols + 2, a + 1)
                     for a in (k * (cols + 1) + i for k in range(len(rows) - 1) for i in range(cols))]
            if face == side:
                faces = [f[::-1] for f in faces]
            add_faced(geo, (verts, faces), wood_paint(scale_color(TIMBER, tone), (0, 1, 0), 130), "M_Wood")


def add_gate(geo):
    """A weathered village gate: two great braced posts, a tie beam, a lintel and a swept shingle roof."""
    rng = random.Random(404)
    local = Geo()
    foot = COURT_TOP + 0.26
    for sx in (-1, 1):
        add_post(local, (sx * GATE_HALF, 0, foot), 3.42 - foot + 0.2, 0.2, 80 + sx)
        add_post(local, (sx * GATE_HALF, 1.15, COURT_TOP + 0.1), 2.25, 0.115, 90 + sx, sides=10)
        for z in (1.25, 2.38):
            add_beam(local, (sx * GATE_HALF, -0.36, z), (sx * GATE_HALF, 1.42, z), 0.09, 0.2, seed=95 + z)
        # Brackets carry the lintel's overhang.
        for dx in (-1, 1):
            add_beam(local, (sx * GATE_HALF + dx * 0.16, 0, 2.93), (sx * GATE_HALF + dx * 0.52, 0, 3.2), 0.1, 0.13,
                     seed=99 + dx, cuts=1)
        for y in (-0.92, 0.92):
            add_beam(local, (sx * GATE_HALF, 0.0, 3.62), (sx * GATE_HALF, y, 3.62), 0.12, 0.16, seed=97 + y, cuts=2)
    add_beam(local, (-2.5, 0, 2.72), (2.5, 0, 2.72), 0.13, 0.25, seed=101, cuts=6)
    add_beam(local, (-2.86, 0, 3.35), (2.86, 0, 3.35), 0.27, 0.3, seed=102, cuts=8, camber=0.1, ease=0.03)
    for y in (-0.92, 0.92):
        add_beam(local, (-2.8, y, 3.74), (2.8, y, 3.74), 0.13, 0.15, seed=103 + y, cuts=8, camber=0.24)
    add_beam(local, (-2.6, 0, 4.4), (2.6, 0, 4.4), 0.14, 0.2, seed=105, cuts=6, camber=0.17)
    for x in (-1.1, 1.1):
        add_beam(local, (x, 0, 3.48), (x, 0, 4.34), 0.13, 0.15, seed=106 + x, cuts=2)
    # Name board between lintel and tie beam, tilted to be read from below.
    board = beam((-0.62, -0.2, 3.03), (0.62, -0.2, 3.03), 0.07, 0.46, cuts=4, ease=0.012)
    add_faced(local, board, wood_paint(srgb("#3a2a22"), (1, 0, 0), 108), "M_Wood")
    for z in (2.8, 3.26):
        add_beam(local, (-0.7, -0.22, z), (0.7, -0.22, z), 0.11, 0.06, base=srgb("#7a5a34"), seed=109 + z, cuts=2,
                 ease=0.01)
    for x in (-0.68, 0.68):
        add_beam(local, (x, -0.22, 2.8), (x, -0.22, 3.26), 0.11, 0.06, base=srgb("#7a5a34"), seed=112 + x, cuts=1,
                 ease=0.01)
    moon = place(lathe([(0.17, 0.0), (0.17, 0.02), (0.15, 0.03), (0.125, 0.018), (0.1, 0.018), (0.085, 0.03),
                        (0.0, 0.036)], 20, cap_start=False), (0, -0.236, 3.03), (90, 0, 0))
    add_faced(local, moon, wood_paint(srgb("#d9a441"), (1, 0, 0), 114), "M_Wood")
    for u in (i / 6 for i in range(-6, 7)):
        for face in (-1, 1):
            a, b = (gate_roof(u * 0.97, v) + Vector((0, 0, -0.1)) for v in (0.6, 0.98))
            add_beam(local, (a.x, a.y * face, a.z), (b.x, b.y * face, b.z), 0.075, 0.085, seed=120 + u, cuts=1,
                     ease=0.012)
    add_roof_lining(local)
    add_shingles(local, rng)
    ridge_line = [gate_roof(u, 0) + Vector((0, 0, 0.09)) for u in (i / 6 for i in range(-6, 7))]
    for sx, end in ((-1, ridge_line[0]), (1, ridge_line[-1])):
        horn = [end + Vector((sx * d, 0, h)) for d, h in ((0.12, 0.05), (0.22, 0.14), (0.27, 0.26), (0.24, 0.36))]
        ridge_line = horn[::-1] + ridge_line if sx < 0 else ridge_line + horn
    radii = [0.02, 0.05, 0.075, 0.095] + [0.11] * 13 + [0.095, 0.075, 0.05, 0.02]
    add_faced(local, tube(ridge_line, radii, 8, up=(0, 1, 0)),
              wood_paint(scale_color(SHINGLE, 0.9), (1, 0, 0), 140, moss=0.6), "M_Wood")
    geo.merge(local, trs((0, GATE_Y, 0)))


def add_gate_bases(geo):
    """Drum-shaped stone feet under the gate posts."""
    for sx in (-1, 1):
        for y, r, h in ((0.0, 0.33, 0.27), (1.15, 0.2, 0.11)):
            profile = [(r * 1.06, -0.1), (r * 1.06, h * 0.25), (r * 1.12, h * 0.5), (r * 1.02, h * 0.85), (r * 0.86, h),
                       (0.0, h)]
            verts, faces = lathe(profile, 16, cap_start=False)
            center = Vector((sx * GATE_HALF, GATE_Y + y, COURT_TOP))
            add_faced(geo, ([v + center for v in verts], faces), rock_paint(3 + sx, COURT_TOP, 0.0))


# --- The bridge ---------------------------------------------------------------

def bridge_point(t, side=0.0, height=0.0):
    """A point on the bridge: t runs 0..1 from the islet to the bank, side and height are metres."""
    along = (BRIDGE_TO - BRIDGE_FROM).normalized()
    across = Vector((-along.y, along.x))
    flat = BRIDGE_FROM.lerp(BRIDGE_TO, t) + across * side
    return Vector((*flat, lerp(0.3, 0.46, t) + 0.86 * (1 - (2 * t - 1) ** 2) + height))


def follow(side, height, t0, t1, width, thick, cuts, ease=0.015):
    """A timber bent along the arch."""
    along = (BRIDGE_TO - BRIDGE_FROM).normalized()
    across = Vector((-along.y, along.x, 0))
    rings = []
    for k in range(cuts + 1):
        p = bridge_point(lerp(t0, t1, k / cuts), side, height)
        rings.append([p + across * x + Vector((0, 0, z)) for x, z in squared(width, thick, ease)])
    return loft(rings)


def add_bridge(geo):
    """A steep little red bridge: planked deck, two rails, lotus-bud posts."""
    rng = random.Random(1865)
    along = (BRIDGE_TO - BRIDGE_FROM).normalized()
    axis = Vector((*along, 0))
    across = Vector((-along.y, along.x, 0))
    half = 0.62

    def red(seed, wear=0.2):
        return wood_paint(LACQUER, axis, seed, wear=wear)

    for side in (-half + 0.08, half - 0.08):
        add_faced(geo, follow(side, -0.17, 0.0, 1.0, 0.13, 0.24, 12), red(150 + side), "M_Wood")
    planks = 25
    for i in range(planks):
        t = (i + 0.5) / planks
        a, b = bridge_point(t - 0.45 / planks), bridge_point(t + 0.45 / planks)
        slope = (b - a) / 2
        middle = (a + b) / 2 + Vector((0, 0, rng.uniform(-0.006, 0.006)))
        right = -across * (half + rng.uniform(0.0, 0.035))
        up = right.cross(slope).normalized() * 0.025
        verts = [middle + right * x + slope * y + up * z for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
        faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
        board = scale_color(mix(srgb("#7d5640"), LACQUER, rng.uniform(0.0, 0.4)), rng.uniform(0.8, 1.15))
        add_faced(geo, (verts, faces), wood_paint(board, across, rng.uniform(0, 90), wear=0.35), "M_Wood")
    for side in (-half + 0.05, half - 0.05):
        add_faced(geo, follow(side, 0.72, 0.015, 0.985, 0.095, 0.085, 14, 0.02), red(160 + side, 0.4), "M_Wood")
        add_faced(geo, follow(side, 0.4, 0.015, 0.985, 0.05, 0.065, 14, 0.012), red(165 + side), "M_Wood")
        for i in range(7):
            t = lerp(0.015, 0.985, i / 6)
            end = i in (0, 6)
            r = 0.075 if end else 0.05
            tall = 0.94 if end else 0.76
            profile = [(r, -0.2), (r, tall - 0.16), (r * 1.35, tall - 0.14), (r * 1.35, tall - 0.1),
                       (r * 0.75, tall - 0.08)]
            if end:
                profile += [(r * 1.25, tall), (r * 1.05, tall + 0.07), (0.0, tall + 0.17)]
            else:
                profile = profile[:2] + [(r, tall - 0.08)]
            verts, faces = lathe(profile, 10 if end else 8, cap_start=False)
            p = bridge_point(t, side)
            add_faced(geo, ([v + p for v in verts], faces), wood_paint(LACQUER, (0, 0, 1), 170 + i + side), "M_Wood")
        for i in range(18):
            t = lerp(0.015, 0.985, (i + 0.5) / 18)
            p = bridge_point(t, side)
            add_faced(geo, beam(p, p + Vector((0, 0, 0.39)), 0.035, 0.035, cuts=1, ease=0.006), red(180 + i), "M_Wood")
    for t in (0.3, 0.7):
        for side in (-0.42, 0.42):
            top = bridge_point(t, side, -0.2)
            lean = across * (0.1 if side > 0 else -0.1)
            pile = tube([Vector((top.x, top.y, -0.45)) + lean, Vector((top.x, top.y, -0.02)) + lean * 0.75, top],
                        [0.085, 0.08, 0.07], 8)
            add_faced(geo, pile, wood_paint(scale_color(LACQUER, 0.6), (0, 0, 1), 200 + side), "M_Wood")
        a, b = bridge_point(t, -0.6, -0.36), bridge_point(t, 0.6, -0.36)
        add_beam(geo, a, b, 0.1, 0.12, base=LACQUER, seed=204, cuts=2)


# --- The boat -----------------------------------------------------------------

def add_boat(geo):
    """A small plank-built sampan drawn up on the left beach, its pole laid across the thwarts."""
    local = Geo()
    hull = []
    for i in range(13):
        t = i / 6 - 1
        fullness = (1 - abs(t) ** 2.4) ** 0.7
        side, floor = 0.05 + 0.4 * fullness, 0.02 + 0.26 * fullness
        keel, rim = 0.2 * abs(t) ** 3, 0.34 + 0.2 * t * t
        section = ((-side, rim), (-floor, keel), (floor, keel), (side, rim), (side - 0.035, rim),
                   (floor - 0.02, keel + 0.05), (0.02 - floor, keel + 0.05), (0.035 - side, rim))
        hull.append([Vector((x, -1.7 * t, z)) for x, z in section])
    add_faced(local, loft(hull), wood_paint(TIMBER, (0, 1, 0), 300, moss=0.4), "M_Wood")
    for y in (-0.85, 0.0, 0.8):
        add_beam(local, (-0.4, y, 0.3), (0.4, y, 0.3), 0.17, 0.035, base=scale_color(TIMBER, 1.15), seed=301 + y,
                 cuts=1, ease=0.008)
    pole = tube([(0.12, -1.75, 0.36), (0.06, -0.2, 0.345), (-0.05, 1.55, 0.4)], [0.018, 0.02, 0.018], 6)
    add_faced(local, pole, wood_paint(STRAW, (0, 1, 0), 305), "M_Wood")
    geo.merge(local, trs((*BOAT, land_height(BOAT) + 0.02), (3, -5, 24)))


# --- The pond surface ---------------------------------------------------------

FOAM_REACH = 0.9


class Waterline:
    """Where solid things cut the surface of the pond, measured on the finished meshes."""

    def __init__(self, objects):
        verts, faces, cuts, walls = [], [], [], []
        for obj in objects:
            base = len(verts)
            verts += [v.co.copy() for v in obj.data.vertices]
            faces += [tuple(base + i for i in p.vertices) for p in obj.data.polygons]
        self.solid = BVHTree.FromPolygons(verts, faces)
        for f in faces:
            above = [verts[i].z > WATER for i in f]
            if all(above) or not any(above):
                continue
            ends = []
            for i, j in zip(f, f[1:] + f[:1]):
                a, b = verts[i], verts[j]
                if (a.z > WATER) != (b.z > WATER):
                    ends.append(a.lerp(b, (WATER - a.z) / (b.z - a.z)).xy)
            normal = (verts[f[1]] - verts[f[0]]).cross(verts[f[2]] - verts[f[0]]).xy
            if len(ends) == 2 and (ends[0] - ends[1]).length > 1e-5 and normal.length > 1e-9:
                cuts.append((ends[0], ends[1], normal.normalized()))
        # Each cut stands as a little upright wall, so the nearest point on it is the nearest in plan.
        points = []
        for k, (a, b, _) in enumerate(cuts):
            points += [Vector((*a, -1)), Vector((*b, -1)), Vector((*b, 1)), Vector((*a, 1))]
            walls.append((4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3))
        self.cuts = cuts
        self.line = BVHTree.FromPolygons(points, walls)

    def distance(self, p):
        return self.line.find_nearest((p[0], p[1], 0.0))[3]

    def buried(self, p):
        """True under a stone or a bank, false in open water and under the bridge."""
        _, normal, _, _ = self.solid.ray_cast(Vector((p[0], p[1], WATER)), Vector((0, 0, 1)))
        return normal is not None and normal.z > 0


def water_points(line, rng):
    """Points that follow every waterline and its offsets, then fill the open water evenly."""
    taken, grid = [], {}

    def keep(p, spacing):
        reach = int(spacing // 0.2) + 1
        i, j = int(p.x // 0.2), int(p.y // 0.2)
        for a in range(i - reach, i + reach + 1):
            for b in range(j - reach, j + reach + 1):
                if any((p - q).length < spacing for q in grid.get((a, b), ())):
                    return
        grid.setdefault((i, j), []).append(p)
        taken.append(p)

    samples = []
    for a, b, out in line.cuts:
        n = max(1, round((b - a).length / 0.05))
        samples += [(a.lerp(b, (k + 0.5) / n), out) for k in range(n)]

    def in_pond(p):
        return 5.3 < p.length and inland(p) < 0.02

    edge = [(p, out) for p, out in samples if p.length > 5.3 and inland(p) < 0.06]
    for p, out in edge:
        if not line.buried(p + out * 0.01):
            keep(p, 0.25)
    for reach, spacing in ((0.17, 0.27), (0.45, 0.36), (FOAM_REACH, 0.46)):
        for p, out in edge:
            q = p + out * reach
            if in_pond(q) and line.distance(q) > reach * 0.96 and not line.buried(q):
                keep(q, spacing)
    # The sheet runs on a little way under the banks and the dais.
    for loop in (inset(pond_loop(), [-0.32] * len(pond_loop())), inset(islet_loop(), [0.32] * len(islet_loop())),
                 arc(5.1, 0, TAU, 96)[:-1]):
        for p in loop:
            keep(p, 0.25)

    def open_water(p):
        return in_pond(p) and line.distance(p) > 0.3 and not line.buried(p)

    return taken + scatter(rng, 0.45, (-24, -17, 17, 24), open_water, taken=taken, tries=16)


def add_water(geo, objects):
    """One flat sheet. Data u is closeness to anything solid at the surface, v the depth."""
    line = Waterline(objects)
    points = water_points(line, random.Random(6))
    flat, _, faces, *_ = delaunay_2d_cdt(points, [], [], 0, 1e-6, False)
    kept = []
    for f in faces:
        a, b, c = (flat[i] for i in f)
        middle = (a + b + c) / 3
        reaches_water = any(inland(a.lerp(b, t).lerp(c, u)) < 0 for t in (0.0, 0.5, 1.0) for u in (0.0, 0.5, 1.0))
        if middle.length > 5.12 and (inland(middle) < 0.31 or reaches_water):
            kept.append(tuple(f) if (b - a).cross(c - a) > 0 else tuple(reversed(f)))

    def shading(p):
        d = 0.0 if line.buried(p) else line.distance(p)
        shore = min(max(0.0, -inland(p)), max(0.0, p.length - 5.8))
        depth = 0.62 * ramp(0.0, 3.4, shore) + 0.38 * ramp(0.0, 1.3, d)
        # The exporter flips v, so store its complement and the game reads the depth itself.
        return 1.0 - min(1.0, d / FOAM_REACH), 1.0 - (depth if d > 0 else 0.0)

    used = sorted({i for f in kept for i in f})
    index = {old: new for new, old in enumerate(used)}
    geo.add(([Vector((*flat[i], WATER)) for i in used], [tuple(index[i] for i in f) for f in kept]),
            (1.0, 1.0, 1.0), "M_Water", closed=False, data=shading, normals=[Vector((0, 0, 1))] * len(used))


# --- Anchors ------------------------------------------------------------------

def facing_center(p):
    """Turn about Z, in degrees, that points a prop's front (-Y) at the middle of the pond."""
    return math.degrees(math.atan2(-p[0], p[1]))


def lotus_plan():
    """Pads in loose clusters: none touch, and all keep clear of stone. Every third one carries a flower."""
    rng = random.Random(2718)
    stones = [(c, r) for c, r, *_ in slab_plan()] + [(lamp, 1.0) for lamp in LANTERNS]
    pads = []
    for center, count in LOTUS_BEDS:
        placed = 0
        for _ in range(600):
            if placed == count:
                break
            scale = rng.uniform(0.72, 1.28)
            p = center + polar(rng.uniform(0.0, 1.15), rng.uniform(0, 360))
            room = 0.45 * scale
            off_pads = all((p - q).length > room + 0.45 * k for q, k, _ in pads)
            off_stones = all((p - c).length > r + room + 0.12 for c, r in stones)
            if off_pads and off_stones and -inland(p) > room + 0.75:
                pads.append((p, scale, rng.uniform(0, 360)))
                placed += 1
    return pads


def clear_shore(bearing):
    """A spot in the shallows near a bearing, as close to the bank as the rocks allow and outside the arena."""
    spots = [polar(shore_radius(b) - out, b) for step in range(14)
             for b in (bearing + step * 0.6, bearing - step * 0.6) for out in (0.06, 0.2, 0.34)]
    return next(p for p in spots if p.length > CLEAR + 0.12 and not under_rock(p, 0.14))


def anchors():
    """Named points where the game stands lanterns, trees, lotus and reeds."""
    out = []

    def put(kind, spots):
        for i, (p, z, turn, scale) in enumerate(spots, 1):
            out.append(scene.empty(f"anchor_{kind}_{i:02d}", loc=(p[0], p[1], z), rot=(0, 0, turn), scale=scale))

    lamps = [(p, FOOTING_TOP, facing_center(p), 1.0) for p in LANTERNS]
    lamps += [(p, land_height(p) - 0.03, facing_center(p), k) for p, k in EXTRA_LANTERNS]
    put("lantern", lamps)
    put("tree", [(polar(r, b), land_height(polar(r, b)) - 0.05, turn, k) for r, b, turn, k in TREES])
    put("lotus", [(p, WATER, turn, k) for p, k, turn in lotus_plan()])
    rng = random.Random(55)
    reeds = [clear_shore(b) for b in REEDS] + [ISLET + Vector((math.cos(a), math.sin(a))) * (islet_radius(a) + 0.08)
                                               for a in (2.4, 3.3, 5.2)]
    # A clump is modelled to be seen from its front, so each keeps roughly facing where the cameras stand.
    put("reed", [(p, WATER - 0.03, rng.uniform(-18, 48), rng.uniform(0.8, 1.15) * (0.8 if p.y < 0 else 1.0))
                 for p in reeds])
    return out


# --- Putting it together ------------------------------------------------------

def split(geo, test):
    """Two halves of a Geo by where each face lies, so the camera can skip the half it does not see."""
    halves = (Geo(), Geo())
    maps = ({}, {})
    for f, mat, smooth in zip(geo.faces, geo.mats, geo.smooth):
        k = 0 if test(sum((geo.verts[i] for i in f), Vector()) / len(f)) else 1
        half, index = halves[k], maps[k]
        for i in f:
            if i not in index:
                index[i] = len(half.verts)
                for name in ("verts", "colors", "weights", "data", "normals"):
                    getattr(half, name).append(getattr(geo, name)[i])
        half.faces.append(tuple(index[i] for i in f))
        half.mats.append(mat)
        half.smooth.append(smooth)
    return halves


def bake_sky(objects, reach, strength, samples=96):
    """Darkens vertex colours where geometry within `reach` metres shuts out the sky.

    Does what scene.bake_ao does, but inside Cycles: a stage of this size has too
    many vertices to trace from Python.
    """
    stage = bpy.context.scene
    stage.render.engine = "CYCLES"
    stage.cycles.device = "CPU"
    stage.cycles.samples = samples
    stage.cycles.use_denoising = False
    stage.world = stage.world or bpy.data.worlds.new("sky")
    stage.world.light_settings.distance = reach
    for obj in stage.objects:
        obj.select_set(obj in objects)
    bpy.context.view_layer.objects.active = objects[0]
    for obj in objects:
        layers = obj.data.color_attributes
        layers.active_color = layers.new(name="Sky", type="FLOAT_COLOR", domain="POINT")
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    for obj in objects:
        layers = obj.data.color_attributes
        for tone, sky in zip(layers["Color"].data, layers["Sky"].data):
            k = 1.0 - strength * (1.0 - min(1.0, sky.color[0]))
            tone.color = (*(c * k for c in tone.color[:3]), 1.0)
        layers.remove(layers["Sky"])
        layers.active_color = layers["Color"]


def absorb(obj, extra):
    """Joins one mesh object into another."""
    with bpy.context.temp_override(active_object=obj, object=obj, selected_objects=[obj, extra],
                                   selected_editable_objects=[obj, extra]):
        bpy.ops.object.join()


def stand_ins():
    """Rough lanterns and trunks that shade the ground during the bake. Never exported."""
    geo = Geo()
    for p in LANTERNS:
        outline = [(0.3, 0), (0.12, 0.3), (0.12, 0.9), (0.26, 1.05), (0.24, 1.4), (0.46, 1.45), (0.0, 1.85)]
        geo.add(place(lathe(outline, 10), (*p, FOOTING_TOP)))
    for r, b, _, k in TREES:
        p = polar(r, b)
        geo.add(tube([(*p, land_height(p) - 0.2), (*p, land_height(p) + 0.25), (*p, 2.4)],
                     [0.42 * k, 0.24 * k, 0.2 * k], 8))
    return geo.build("stand_ins")


def build(out_dir):
    def gather(*adders):
        geo = Geo()
        for add in adders:
            add(geo)
        return geo

    def halves(geo):
        return split(geo, lambda p: p.y > 0)

    far, near = halves(gather(add_banks, add_rocks, add_cliff, add_court, add_walls, add_gate_bases))
    stone = {"ground": gather(add_dais, add_slabs, add_footings), "ground_far": far, "ground_near": near,
             "tower": gather(add_tower)}
    timber = {"gate": gather(add_gate), "bridge": gather(add_bridge), "boat": gather(add_boat)}
    stone_objects = [geo.build(name, sharp=38) for name, geo in stone.items()]
    timber_objects = [geo.build(name, sharp=38) for name, geo in timber.items()]
    objects = stone_objects + timber_objects

    shade = stand_ins()
    bake_sky(objects, reach=0.25, strength=0.65)
    bake_sky(stone_objects, reach=2.0, strength=0.5)
    # The gate roof casts a real shadow, so timber needs less of the wide shading.
    bake_sky(timber_objects, reach=2.0, strength=0.2)
    bpy.data.objects.remove(shade)

    # Small things join after the bake: a vertex hidden under a pebble would smear its darkness over the ground.
    for obj, litter in zip(objects, (gather(add_moss, add_hairlines), *halves(gather(add_pebbles, add_roots)))):
        absorb(obj, litter.build("litter", sharp=75))

    surface = Geo()
    add_water(surface, objects)
    objects += [surface.build("water"), gather(add_grass).build("grass")]
    scene.export_glb(os.path.join(out_dir, "diorama.glb"), objects + anchors())
