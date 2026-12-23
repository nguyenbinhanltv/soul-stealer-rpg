"""The flying blades: three archetypes, each in three forms.

Every blade lies at the origin with the middle of its grip there. The point is
along +Z, the cutting edge towards +X and the flats towards -Y and +Y. Each is
its own node; the game picks them by name and reads `base` and `tip`, the
distances from the grip to where the cutting edge starts and to the point.

Blades are cut from plates: a closed outline in the XZ plane, a bevel running
round it, and optional sunken channels that glow. Outlines run anticlockwise
seen from -Y, so up the cutting edge and back down the spine.
"""

import math
import os
import random
from collections import namedtuple

from mathutils import Vector, noise
from mathutils.geometry import delaunay_2d_cdt

from lib import scene
from lib.geo import TAU, Geo, lathe, loft, mix, place, ring, scale_color, sphere, srgb, tube

WHITE = (1.0, 1.0, 1.0)
EDGE = srgb("#f6faff")
BRONZE = srgb("#c39a50")
BRONZE_DARK = srgb("#6e5329")
BONE = srgb("#d8ccb6")
BONE_DARK = srgb("#4a3a34")

# Colours of one blade: flats by the guard, flats near the point, and the back.
Steel = namedtuple("Steel", "low high spine")


# --- Curves -------------------------------------------------------------------

def curve(points):
    """A fine Catmull-Rom line through 2D or 3D points."""
    pts = [Vector(p) for p in points]
    if len(pts) == 2:
        return pts
    line = [pts[0]]
    ends = [pts[0] * 2 - pts[1], *pts, pts[-1] * 2 - pts[-2]]
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for k in range(1, 13):
            t = k / 12
            line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                               + (3 * b - a - 3 * c + d) * t * t * t))
    return line


def even(line, count):
    """`count` + 1 points evenly spaced along a line."""
    lengths = [0.0]
    for a, b in zip(line, line[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    out, k = [], 0
    for i in range(count + 1):
        want = lengths[-1] * i / count
        while k < len(line) - 2 and lengths[k + 1] < want:
            k += 1
        out.append(line[k].lerp(line[k + 1], (want - lengths[k]) / max(1e-9, lengths[k + 1] - lengths[k])))
    return out


def smooth(points, longest=0.17, slack=0.0012):
    """A curve with vertices only where it bends, or every `longest` metres where it does not."""
    line = curve(points)

    def thin(lo, hi):
        a, b = line[lo], line[hi]
        chord = b - a
        far, at = 0.0, None
        for i in range(lo + 1, hi):
            d = line[i] - a
            off = (d - chord * (d.dot(chord) / chord.length_squared)).length
            if off > far:
                far, at = off, i
        if at is None or (far < slack and chord.length < longest):
            return [b]
        at = at if far >= slack else (lo + hi) // 2
        return thin(lo, at) + thin(at, hi)

    if len(line) == 2:
        return even(line, math.ceil((line[1] - line[0]).length / longest))
    return [line[0], *thin(0, len(line) - 1)]


# --- Outlines -----------------------------------------------------------------

# One stretch of an outline. `bevel` is how far the slope reaches inwards, `rim`
# the share of the plate's thickness left at the very edge (0 cuts).
Span = namedtuple("Span", "points bevel rim color")
Corner = namedtuple("Corner", "p bevel rim color")


def cut(points, bevel=0.03):
    """A sharpened stretch."""
    return Span(points, bevel, 0.0, EDGE)


def blunt(points, color, bevel=0.010, rim=0.55):
    """An unsharpened stretch, such as a spine."""
    return Span(points, bevel, rim, color)


def trace(spans):
    """Joins spans end to end into a closed loop. Where two meet, the sharper one wins."""
    loop = []
    for span in spans:
        for i, p in enumerate(smooth(span.points)):
            corner = Corner(p, span.bevel, span.rim, span.color)
            if i == 0 and loop:
                loop[-1] = _sharper(loop[-1], corner)
            else:
                loop.append(corner)
    loop[0] = _sharper(loop[0], loop.pop())
    return loop


def _sharper(a, b):
    keen = b if b.rim < a.rim else a
    return Corner(a.p, min(a.bevel, b.bevel), keen.rim, keen.color)


def mirrored(spans):
    """The same stretch on the other side of the blade's axis, still anticlockwise."""
    return [s._replace(points=[(-x, z) for x, z in reversed(s.points)]) for s in reversed(spans)]


def both(half):
    """A symmetric outline from its right half, which runs from the bottom to the top."""
    return half + mirrored(half)


def _left(d):
    return Vector((-d.y, d.x))


def _corner_frame(pts, i):
    """Inward bisector at a corner, its cosine to the edge normals, and how sharply the outline turns."""
    a, b, c = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
    before, after = (b - a).normalized(), (c - b).normalized()
    bisector = _left(before) + _left(after)
    bisector = bisector.normalized() if bisector.length > 1e-4 else -before
    return bisector, max(0.3, bisector.dot(_left(before))), before.x * after.y - before.y * after.x


def _room(pts, i, direction):
    """How far one can go from corner i along `direction` before leaving the outline."""
    best = 1e9
    p, n = pts[i], len(pts)
    for j in range(n):
        if j == i or (j + 1) % n == i:
            continue
        a = pts[j]
        e = pts[(j + 1) % n] - a
        det = direction.x * e.y - direction.y * e.x
        if abs(det) < 1e-9:
            continue
        w = a - p
        t = (w.x * e.y - w.y * e.x) / det
        u = (w.x * direction.y - w.y * direction.x) / det
        if t > 1e-5 and 0 <= u <= 1:
            best = min(best, t)
    return best


def inset(loop):
    """The inner line of the bevel: [(point, share of the wanted width that fitted)]."""
    pts = [c.p for c in loop]
    n = len(pts)
    frames = [_corner_frame(pts, i) for i in range(n)]
    widths = [min(c.bevel, 0.46 * _room(pts, i, frames[i][0]) * frames[i][1]) for i, c in enumerate(loop)]
    for i, (_, _, turn) in enumerate(frames):
        if turn > 0.6:  # a point: stay behind its neighbours so the bevels meet cleanly
            widths[i] = 0.5 * min(widths[i - 1], widths[(i + 1) % n], widths[i])
    return [(p + direction * (w / mitre), w / c.bevel)
            for p, (direction, mitre, _), w, c in zip(pts, frames, widths, loop)]


def grown(pts, by):
    """A loop moved outwards."""
    return [pts[i] - d * (by / m) for i, (d, m, _) in enumerate(_corner_frame(pts, i) for i in range(len(pts)))]


def ribbon(points, widths):
    """A closed loop around a curve; widths are half-widths spread evenly along it."""
    line = even(curve(points), max(2, 2 * (len(points) - 1)))
    last = len(line) - 1
    left, right = [], []
    for i, p in enumerate(line):
        d = (line[min(last, i + 1)] - line[max(0, i - 1)]).normalized()
        at = i / last * (len(widths) - 1)
        k = min(len(widths) - 2, int(at))
        side = _left(d) * (widths[k] + (widths[k + 1] - widths[k]) * (at - k))
        left.append(p + side)
        right.append(p - side)
    return right + left[::-1]


def zigzag(points, widths):
    """A closed loop around a jagged line, one half-width per point."""
    pts = [Vector(p) for p in points]
    steps = [(b - a).normalized() for a, b in zip(pts, pts[1:])]
    left, right = [], []
    for i, (p, w) in enumerate(zip(pts, widths)):
        before, after = _left(steps[max(0, i - 1)]), _left(steps[min(len(steps) - 1, i)])
        n = (before + after).normalized()
        side = n * (w / max(0.45, n.dot(before)))
        left.append(p + side)
        right.append(p - side)
    return right + left[::-1]


def _inside(p, loop):
    odd = False
    for a, b in zip(loop, loop[1:] + loop[:1]):
        if (a.y > p.y) != (b.y > p.y) and p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x:
            odd = not odd
    return odd


def fill(outer, holes=(), extra=()):
    """Triangulates the area inside `outer` but outside every hole.

    Returns points, triangles, and for each point its index in `outer`, or None.
    """
    verts, loops = [], []
    for loop in (outer, *holes):
        loops.append(list(range(len(verts), len(verts) + len(loop))))
        verts += [Vector(p) for p in loop]
    verts += [Vector(p) for p in extra]
    points, _, tris, origins, *_ = delaunay_2d_cdt(verts, [], loops, 1, 1e-7)
    kept = []
    for t in tris:
        a, b, c = (points[i] for i in t)
        area = (b - a).x * (c - a).y - (b - a).y * (c - a).x
        if abs(area) < 1e-10 or any(_inside((a + b + c) / 3, hole) for hole in holes):
            continue
        kept.append(tuple(t) if area > 0 else (t[0], t[2], t[1]))
    on_outer = [o[0] if o and o[0] < len(outer) else None for o in origins]
    return [Vector(p) for p in points], kept, on_outer


def _grid(outer, holes, spacing):
    """Points spread over an area, clear of its borders."""
    lo = Vector((min(p.x for p in outer), min(p.y for p in outer)))
    hi = Vector((max(p.x for p in outer), max(p.y for p in outer)))
    borders = [p for loop in (outer, *holes) for p in loop]
    out = []
    for r in range(int((hi.y - lo.y) / spacing) + 1):
        for c in range(int((hi.x - lo.x) / spacing) + 1):
            p = lo + Vector(((c + 0.5 * (r % 2)) * spacing, r * spacing))
            if (_inside(p, outer) and not any(_inside(p, h) for h in holes)
                    and min((p - b).length for b in borders) > spacing * 0.6):
                out.append(p)
    return out


# --- Plates -------------------------------------------------------------------

def _painted(geo, verts, faces, colors, mat="M_Steel"):
    """Adds faces that are already wound outwards, with one colour per vertex."""
    geo.add((verts, faces), mat=mat, closed=False)
    geo.colors[-len(verts):] = colors


def _both_sides(geo, verts, faces, colors, mat="M_Steel"):
    """Adds a surface given for the -Y side, and its reflection for the +Y side."""
    _painted(geo, verts, faces, colors, mat)
    _painted(geo, [Vector((v.x, -v.y, v.z)) for v in verts], [tuple(reversed(f)) for f in faces], colors, mat)


def _band(a, b):
    """Quads between two loops of equal length."""
    n = len(a)
    return a + b, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]


def plate(geo, spans, thickness, color, channels=(), holes=(), sink=0.45, trim=EDGE, grid=0.0, honed=False):
    """Cuts one plate.

    thickness  half the plate's thickness, a number or a function of (x, z)
    color      colour of the flats, a function of a position
    channels   loops sunk into both flats, with a glowing floor
    holes      loops cut right through, edged in the colour `trim`
    grid       spacing of extra vertices on the flats, so that broad ones can carry shading
    honed      adds a narrow second bevel along the edge
    """
    half = thickness if callable(thickness) else lambda x, z: thickness

    def at(p, y):
        return Vector((p.x, y, p.y))

    loop = trace(spans)
    n = len(loop)
    inner = inset(loop)
    rim = [at(c.p, -c.rim * half(*c.p)) for c in loop]
    crest = [at(q, -half(*q) * fit ** 0.75) for q, fit in inner]
    slope = [mix(color(v), c.color, 0.42) for v, c in zip(crest, loop)]
    if honed:
        # A second, steeper bevel at the very edge: a bright line that holds up at a distance.
        hone = [r.lerp(q, 0.32) + Vector((0, 0.10 * (q.y - r.y), 0)) for r, q in zip(rim, crest)]
        _both_sides(geo, *_band(rim, hone), [c.color for c in loop] * 2)
        _both_sides(geo, *_band(hone, crest), [mix(m, c.color, 0.25) for m, c in zip(slope, loop)] + slope)
    else:
        _both_sides(geo, *_band(rim, crest), [c.color for c in loop] + slope)

    lips = [grown([Vector(p) for p in h], 0.007) for h in holes]
    cuts = [[Vector(p) for p in c] for c in channels] + lips
    inner_loop = [q for q, _ in inner]
    points, faces, on_crest = fill(inner_loop, cuts, _grid(inner_loop, cuts, grid) if grid else ())
    flat = [at(p, -half(*p) if k is None else crest[k].y) for p, k in zip(points, on_crest)]
    _both_sides(geo, flat, faces, [color(v) for v in flat])

    wall = [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n) if loop[i].rim or loop[(i + 1) % n].rim]
    if wall:
        back = [Vector((v.x, -v.y, v.z)) for v in rim]
        _painted(geo, rim + back, wall, [scale_color(c.color, 0.8) for c in loop] * 2)

    for loop_2d in channels:
        pts = [Vector(p) for p in loop_2d]
        top = [at(p, -half(*p)) for p in pts]
        floor = [at(p, -half(*p) * (1 - sink)) for p in pts]
        _both_sides(geo, *_band(top, floor), [mix(color(v), WHITE, 0.3) for v in top] + [scale_color(color(v), 0.5) for v in floor])
        points, faces, _ = fill(pts)
        _both_sides(geo, [at(p, -half(*p) * (1 - sink)) for p in points], faces, [WHITE] * len(points), "M_Glow")

    for loop_2d, lip in zip(holes, lips):
        pts = [Vector(p) for p in loop_2d]
        m = len(pts)
        brow = [at(p, -half(*p)) for p in lip]
        edge = [at(p, -half(*p) * 0.5) for p in pts]
        _both_sides(geo, *_band(brow, edge), [mix(color(v), trim, 0.6) for v in brow] + [trim] * m)
        verts, faces = _band(edge, [Vector((v.x, -v.y, v.z)) for v in edge])
        _painted(geo, verts, faces, [scale_color(trim, 0.55)] * (2 * m))


def steel_paint(steel, z0, z1, seed):
    """Darker by the guard, lighter towards the point, with a faint grain along the blade."""
    def paint(p):
        c = mix(steel.low, steel.high, (p.z - z0) / (z1 - z0))
        grain = noise.noise(Vector((p.x * 34 + seed, seed * 3.1, p.z * 5)))
        return scale_color(c, 1 + 0.25 * grain)
    return paint


def gilded(root, reach):
    """Dark near the grip, bright towards the tips of a guard."""
    return lambda p: mix(BRONZE_DARK, BRONZE, (math.hypot(p.x, p.z - root) / reach) ** 1.4)


# --- Glowing marks ------------------------------------------------------------

# Strokes in a unit square: (x0, z0, x1, z1). "moon" is 月 and "mountain" is 山,
# after the names of the blades that carry them; the others are only ornament.
MARKS = {
    "moon": [(-0.34, -0.5, -0.24, 0.5), (-0.26, 0.45, 0.32, 0.45), (0.3, 0.5, 0.3, -0.5), (-0.24, 0.14, 0.3, 0.14), (-0.28, -0.17, 0.3, -0.17)],
    "mountain": [(-0.46, -0.42, 0.46, -0.42), (0.0, 0.5, 0.0, -0.42), (-0.42, 0.16, -0.42, -0.45), (0.42, 0.16, 0.42, -0.45)],
    "bolt": [(0.22, 0.5, -0.2, 0.04), (-0.22, 0.07, 0.24, -0.02), (0.22, 0.02, -0.18, -0.5)],
    "gate": [(-0.36, 0.5, -0.36, -0.5), (0.36, 0.5, 0.36, -0.5), (-0.36, 0.1, 0.36, 0.1)],
    "rain": [(-0.34, 0.5, 0.0, 0.18), (0.34, 0.5, 0.0, 0.18), (-0.34, 0.02, 0.0, -0.3), (0.34, 0.02, 0.0, -0.3), (0.0, 0.2, 0.0, -0.5)],
}


def mark(geo, name, center, size, half, stroke=0.012, tilt=0.0):
    """Engraves a glowing character on both flats, `half` metres from the middle plane."""
    ca, sa = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    verts, faces = [], []
    for x0, z0, x1, z1 in MARKS[name]:
        a, b = Vector((x0 * size[0], z0 * size[1])), Vector((x1 * size[0], z1 * size[1]))
        side = _left((b - a).normalized()) * stroke / 2
        faces.append(tuple(range(len(verts), len(verts) + 4)))
        for p in (a - side, b - side, b + side, a + side):
            verts.append(Vector((center[0] + p.x * ca - p.y * sa, -half - 0.002, center[1] + p.x * sa + p.y * ca)))
    _both_sides(geo, verts, faces, [WHITE] * len(verts), "M_Glow")


# --- Fittings -----------------------------------------------------------------

def grip(geo, z0, z1, rx, ry, dark, light, rows=8, n=8):
    """A grip bound in crossed cord: raised where the cord passes, dark where the skin shows."""
    def raised(i, k):
        return (i + k) % 2 == 1

    rings = []
    for k in range(rows + 1):
        swell = 0.95 + 0.10 * math.sin(math.pi * k / rows)
        row = ring((0, 0, 0), rx * swell, ry * swell, n=n)
        rings.append([p * (1.08 if raised(i, k) else 0.95) + Vector((0, 0, z0 + (z1 - z0) * k / rows)) for i, p in enumerate(row)])
    geo.add(loft(rings), mat="M_Cloth")
    geo.colors[-n * (rows + 1):] = [light if raised(i, k) else dark for k in range(rows + 1) for i in range(n)]


def band(geo, z, height, rx, ry, color=BRONZE, n=10):
    """A metal ferrule around the grip or the root of the blade."""
    h = height / 2
    geo.add(loft([ring((0, 0, z + dz), rx * k, ry * k, n=n, power=2.5) for k, dz in ((0.86, -h), (1.0, -h * 0.5), (1.0, h * 0.5), (0.86, h))]),
            lambda p: scale_color(color, 0.7 + 0.4 * (p.z - z + h) / height), "M_Steel")


def torus(center, radius, thick, n=14, m=5):
    """A ring standing in the blade's plane."""
    verts, faces = [], []
    for i in range(n):
        a = TAU * i / n
        for j in range(m):
            b = TAU * j / m
            r = radius + thick * math.cos(b)
            verts.append(Vector(center) + Vector((r * math.cos(a), thick * math.sin(b), r * math.sin(a))))
            faces.append((i * m + j, i * m + (j + 1) % m, (i + 1) % n * m + (j + 1) % m, (i + 1) % n * m + j))
    return verts, faces


def bronze_ring(geo, center, radius, thick):
    geo.add(torus(center, radius, thick), lambda p: mix(BRONZE_DARK, BRONZE, 0.55 + 0.4 * (p.x - center[0] + p.z - center[2]) / radius), "M_Steel")


def horn(geo, points, radius, segments=8, n=6, color=BONE, dark=BONE_DARK):
    """A ridged horn along a 3D curve, thick at the first point."""
    line = even(curve(points), segments)
    radii = [max(0.0012, radius * (1 - (i / segments) ** 1.4) * (1.07 if i % 2 else 0.95)) for i in range(segments + 1)]
    geo.add(tube(line, radii, n=n, flatten=0.8), mat="M_Steel")
    geo.colors[-n * (segments + 1):] = [mix(dark, color, 0.12 + 0.88 * i / segments + (0.14 if i % 2 else -0.08))
                                        for i in range(segments + 1) for _ in range(n)]


def horns(geo, points, radius, **options):
    """The same horn on both sides."""
    for side in (1, -1):
        horn(geo, [(x * side, y, z) for x, y, z in points], radius, **options)


def eye(geo, z, radius, reach, tall=1.0):
    """A glowing gem set through the guard, showing on both flats."""
    geo.add(place(sphere(radius, 8, 5), (0, 0, z), scale=(1, reach, tall)), WHITE, "M_Glow")


def tassel(geo, top, length, color, seed, cord=0.045):
    """A knotted cord with a tassel, hanging from the pommel."""
    rng = random.Random(seed)
    x, y, z = top
    sway = rng.uniform(-0.014, 0.014)
    n, knot = 7, z - cord
    rows = [(0.0035, z), (0.0045, z - cord * 0.6), (0.015, knot), (0.010, knot - 0.016), (0.019, knot - 0.03), (0.024, knot - length)]
    rings = []
    for k, (r, height) in enumerate(rows):
        t = max(0.0, (knot - height) / length)
        frayed = [rng.uniform(-0.1, 0.12) * length if k == len(rows) - 1 else 0.0 for _ in range(n)]
        rings.append([Vector((x + sway * 2 * t + r * math.cos(TAU * i / n), y + r * math.sin(TAU * i / n), height + frayed[i])) for i in range(n)])
    geo.add(loft(rings, cap_start=False), mat="M_Cloth")
    shades = (0.8, 0.8, 1.1, 0.7, 1.0, 0.75)
    geo.colors[-n * len(rows):] = [scale_color(color, shade * (0.62 if i % 2 and k > 3 else 1.0)) for k, shade in enumerate(shades) for i in range(n)]


def shard(geo, center, size, angle, steel, half=0.012):
    """A splinter torn from the blade, hovering beside it with a glowing broken face."""
    w, h = size
    ca, sa = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    outline = [(0.5, -0.12), (0.34, 0.24), (0.02, 0.5), (-0.34, 0.12), (-0.5, -0.3), (-0.05, -0.5)]

    def turned(k):
        return [(center[0] + x * w * k * ca - z * h * k * sa, center[1] + x * w * k * sa + z * h * k * ca) for x, z in outline]

    pts = turned(1.0)
    plate(geo, [cut([a, b], min(w, h) * 0.24) for a, b in zip(pts, pts[1:] + pts[:1])], half, lambda p: steel.high)
    _both_sides(geo, [Vector((x, -half - 0.0025, z)) for x, z in turned(0.46)], [tuple(range(6))], [WHITE] * 6, "M_Glow")


# --- Nguyệt Đao, the moon sabre -------------------------------------------------

SLASH = (
    Steel(srgb("#67778a"), srgb("#a3b4c5"), srgb("#c0cedc")),
    Steel(srgb("#3a5070"), srgb("#7894b6"), srgb("#b9cfe6")),
    Steel(srgb("#1e1c2a"), srgb("#454362"), srgb("#a39dc6")),
)
INDIGO, INDIGO_LIGHT, VIOLET = srgb("#1c2740"), srgb("#6a80aa"), srgb("#6b578f")


def slash_1(geo):
    steel = SLASH[0]
    plate(geo, [
        cut([(0.040, 0.165), (0.098, 0.33), (0.166, 0.54), (0.192, 0.75), (0.152, 0.95), (0.052, 1.09), (-0.088, 1.15)], 0.046),
        blunt([(-0.088, 1.15), (-0.026, 1.01), (0.014, 0.85), (0.018, 0.66), (-0.004, 0.43), (-0.040, 0.165)], steel.spine),
        blunt([(-0.040, 0.165), (0.040, 0.165)], steel.spine),
    ], lambda x, z: 0.019 - 0.006 * (z - 0.16), steel_paint(steel, 0.16, 1.1, 1), grid=0.07, honed=True,
        channels=[ribbon([(0.014, 0.29), (0.050, 0.47), (0.076, 0.66), (0.076, 0.84), (0.034, 1.0)], [0.004, 0.0165, 0.0185, 0.015, 0.002])])
    geo.add(loft([ring((0, 0, 0.142 + dz), 0.086 * k, 0.054 * k, n=16) for k, dz in ((0.88, -0.014), (1, -0.006), (1, 0.006), (0.88, 0.014))]),
            gilded(0.142, 0.09), "M_Steel")
    band(geo, 0.172, 0.036, 0.047, 0.027)
    grip(geo, -0.13, 0.13, 0.027, 0.022, INDIGO, INDIGO_LIGHT)
    band(geo, -0.137, 0.024, 0.031, 0.026)
    bronze_ring(geo, (0, 0, -0.186), 0.032, 0.009)
    tassel(geo, (0, 0, -0.216), 0.13, INDIGO_LIGHT, 3)
    return 0.19, 1.15


def slash_2(geo):
    steel = SLASH[1]

    def half(x, z):
        return 0.021 - 0.006 * (z - 0.16)

    plate(geo, [
        cut([(0.046, 0.17), (0.114, 0.34), (0.196, 0.56), (0.228, 0.78), (0.186, 0.985), (0.078, 1.13), (-0.105, 1.205)], 0.050),
        blunt([(-0.105, 1.205), (-0.030, 1.07), (0.012, 0.95), (0.012, 0.855)], steel.spine),
        # The moon tooth: a second, smaller crescent growing out of the back.
        cut([(0.012, 0.855), (-0.060, 0.885), (-0.178, 1.045)], 0.022),
        blunt([(-0.178, 1.045), (-0.162, 0.84), (-0.100, 0.68), (-0.044, 0.55), (-0.036, 0.36), (-0.046, 0.17)], steel.spine),
        blunt([(-0.046, 0.17), (0.046, 0.17)], steel.spine),
    ], half, steel_paint(steel, 0.16, 1.15, 2), grid=0.08, trim=BRONZE, honed=True,
        holes=[ribbon([(-0.008, 0.31), (0.008, 0.42), (0.030, 0.53), (0.040, 0.63)], [0.002, 0.015, 0.016, 0.002])],
        channels=[ribbon([(0.030, 0.30), (0.090, 0.50), (0.130, 0.75), (0.106, 0.95), (0.022, 1.09)], [0.004, 0.019, 0.024, 0.018, 0.002])])
    mark(geo, "moon", (-0.022, 0.765), (0.094, 0.112), half(0, 0.76), 0.0135, 12)
    mark(geo, "rain", (0.026, 0.236), (0.044, 0.066), half(0, 0.23), 0.010)
    # The guard is a crescent as well, points up.
    outer = blunt([(0.0, 0.112), (0.078, 0.120), (0.150, 0.166), (0.188, 0.272)], BRONZE, 0.012, 0.4)
    inner = blunt([(0.188, 0.272), (0.122, 0.202), (0.056, 0.176), (0.0, 0.172)], BRONZE, 0.012, 0.4)
    plate(geo, both([outer, inner]), 0.026, gilded(0.14, 0.2))
    band(geo, 0.184, 0.046, 0.054, 0.034)
    grip(geo, -0.135, 0.12, 0.028, 0.023, INDIGO, srgb("#8ea3cf"))
    band(geo, -0.143, 0.028, 0.033, 0.028)
    bronze_ring(geo, (0, 0, -0.199), 0.038, 0.010)
    eye(geo, -0.199, 0.016, 0.9)
    tassel(geo, (-0.014, 0, -0.234), 0.16, INDIGO_LIGHT, 4)
    tassel(geo, (0.018, 0, -0.232), 0.125, srgb("#b4c3e2"), 5, cord=0.032)
    return 0.20, 1.205


def slash_3(geo):
    steel = SLASH[2]
    flames = [(-0.085, 1.21), (0.012, 1.02), (-0.142, 1.115), (-0.006, 0.86), (-0.190, 0.965), (-0.024, 0.68), (-0.202, 0.765), (-0.036, 0.49), (-0.176, 0.545)]
    back = []
    for i, (a, b) in enumerate(zip(flames, flames[1:])):
        # Down to the root of a flame in a hollow curve, then out along its flat underside.
        across, down = (0.42, 0.62) if i % 2 == 0 else (0.5, 0.18)
        belly = (a[0] + (b[0] - a[0]) * across, a[1] + (b[1] - a[1]) * down)
        back.append(blunt([a, belly, b], steel.spine, 0.012, 0.4))
    plate(geo, [
        cut([(0.050, 0.17), (0.080, 0.235)], 0.03),
        cut([(0.080, 0.235), (0.164, 0.200)], 0.03),
        cut([(0.164, 0.200), (0.138, 0.275), (0.132, 0.345)], 0.03),
        cut([(0.132, 0.345), (0.226, 0.322)], 0.03),
        cut([(0.226, 0.322), (0.214, 0.46), (0.240, 0.62), (0.250, 0.80), (0.210, 0.99), (0.108, 1.130), (-0.085, 1.21)], 0.050),
        *back,
        blunt([(-0.176, 0.545), (-0.116, 0.38), (-0.054, 0.17)], steel.spine, 0.012, 0.4),
        blunt([(-0.054, 0.17), (0.050, 0.17)], steel.spine),
    ], lambda x, z: 0.025 - 0.008 * (z - 0.16), steel_paint(steel, 0.16, 1.2, 3), grid=0.08, honed=True, channels=[
        ribbon([(0.010, 0.25), (0.058, 0.42), (0.104, 0.62), (0.118, 0.82), (0.088, 0.99), (0.016, 1.11)], [0.006, 0.023, 0.032, 0.031, 0.021, 0.002]),
        zigzag([(0.020, 0.50), (-0.030, 0.575), (-0.062, 0.60), (-0.120, 0.672)], [0.010, 0.012, 0.009, 0.001]),
        zigzag([(0.050, 0.72), (0.002, 0.785), (-0.040, 0.805), (-0.112, 0.880)], [0.010, 0.012, 0.009, 0.001]),
        zigzag([(0.050, 0.90), (0.014, 0.948), (-0.028, 0.970), (-0.082, 1.040)], [0.009, 0.011, 0.008, 0.001]),
    ])
    for x, z, w, h, angle in ((-0.262, 0.625, 0.070, 0.150, 26), (-0.284, 0.870, 0.082, 0.180, 20), (-0.232, 1.105, 0.066, 0.150, 30), (-0.352, 0.755, 0.040, 0.085, 12)):
        shard(geo, (x, z), (w, h), angle, steel)
    horns(geo, [(0.03, 0, 0.142), (0.135, -0.004, 0.112), (0.226, 0, 0.170), (0.238, 0, 0.305)], 0.037, segments=9)
    horns(geo, [(0.03, 0, 0.13), (0.090, 0, 0.066), (0.142, 0, 0.030)], 0.019, segments=4, n=5)
    band(geo, 0.155, 0.078, 0.064, 0.046, srgb("#554c68"))
    eye(geo, 0.155, 0.026, 1.95, 1.3)
    grip(geo, -0.14, 0.115, 0.030, 0.025, srgb("#15121c"), VIOLET)
    band(geo, -0.148, 0.032, 0.036, 0.031, srgb("#554c68"))
    horn(geo, [(0, 0, -0.15), (0.004, 0, -0.215), (-0.026, 0, -0.28)], 0.028, segments=5)
    tassel(geo, (-0.028, 0, -0.166), 0.17, VIOLET, 6, cord=0.055)
    return 0.20, 1.21


# --- Lôi Thương, the lance-sword ------------------------------------------------

PIERCE = (
    Steel(srgb("#848b95"), srgb("#c3ccd6"), srgb("#d3dce5")),
    Steel(srgb("#666d82"), srgb("#b2bcd2"), srgb("#d8e1f2")),
    Steel(srgb("#24232e"), srgb("#525168"), srgb("#aaa8c8")),
)
OCHRE, OCHRE_LIGHT, UMBRA = srgb("#4a3315"), srgb("#cfa24c"), srgb("#96733a")


def wings(feathers, color=BRONZE):
    """Right half of a winged guard from its outline, bottom centre to top centre."""
    return [blunt(points, color, 0.011, 0.35) for points in feathers]


def spike(geo, z, length, radius, steel):
    """A turned metal point under the grip."""
    geo.add(place(lathe([(0.0, -length), (radius * 0.5, -length * 0.62), (radius, -length * 0.2), (radius * 0.72, 0.0)], 8), (0, 0, z)),
            lambda p: mix(BRONZE, steel.high, (z - p.z) / length), "M_Steel")


def pierce_1(geo):
    steel = PIERCE[0]
    plate(geo, both([
        blunt([(0.0, 0.205), (0.029, 0.205)], steel.spine),
        blunt([(0.029, 0.205), (0.028, 0.315)], steel.spine),
        cut([(0.028, 0.315), (0.068, 0.388)], 0.026),
        cut([(0.068, 0.388), (0.057, 0.60), (0.049, 0.90), (0.036, 1.20), (0.0, 1.50)], 0.028),
    ]), lambda x, z: 0.022 - 0.008 * (z - 0.2), steel_paint(steel, 0.2, 1.4, 4), honed=True,
        channels=[ribbon([(0, 0.40), (0, 0.8), (0, 1.27)], [0.0155, 0.0145, 0.002])])
    plate(geo, both(wings([
        [(0.0, 0.146), (0.052, 0.142), (0.116, 0.170), (0.184, 0.278)],
        [(0.184, 0.278), (0.140, 0.232), (0.098, 0.208)],
        [(0.098, 0.208), (0.118, 0.248), (0.126, 0.306)],
        [(0.126, 0.306), (0.096, 0.248), (0.062, 0.220)],
        [(0.062, 0.220), (0.072, 0.252), (0.074, 0.292)],
        [(0.074, 0.292), (0.040, 0.226), (0.0, 0.212)],
    ])), 0.021, gilded(0.16, 0.19))
    band(geo, 0.186, 0.082, 0.036, 0.034)
    grip(geo, -0.17, 0.146, 0.024, 0.022, OCHRE, OCHRE_LIGHT, rows=10)
    band(geo, -0.178, 0.026, 0.029, 0.027)
    spike(geo, -0.188, 0.085, 0.023, steel)
    tassel(geo, (0.026, 0, -0.176), 0.14, srgb("#b4813e"), 8)
    return 0.32, 1.50


def pierce_2(geo):
    steel = PIERCE[1]
    paint = steel_paint(steel, 0.2, 1.4, 5)

    def half(x, z):
        return 0.023 - 0.007 * (z - 0.2)

    plate(geo, both([
        blunt([(0.0, 0.205), (0.037, 0.205)], steel.spine),
        cut([(0.037, 0.205), (0.044, 0.45), (0.041, 0.72), (0.032, 0.92)], 0.017),
        cut([(0.032, 0.92), (0.098, 1.000)], 0.030),
        cut([(0.098, 1.000), (0.073, 1.16), (0.039, 1.34), (0.0, 1.53)], 0.036),
    ]), half, paint, honed=True,
        holes=[ribbon([(0, 0.41), (0, 0.60), (0, 0.79)], [0.004, 0.0165, 0.004])],
        channels=[zigzag([(0.0, 0.925), (0.020, 1.045), (-0.016, 1.085), (0.012, 1.19), (-0.008, 1.225), (0.0, 1.38)], [0.005, 0.015, 0.015, 0.012, 0.011, 0.001])])
    # A strand of light runs through the open slot.
    geo.add(tube([(0, 0, 0.412), (0.004, 0, 0.5), (-0.004, 0, 0.6), (0.004, 0, 0.7), (0, 0, 0.788)], [0.002, 0.0075, 0.0075, 0.0075, 0.002], n=4), WHITE, "M_Glow")
    mark(geo, "bolt", (0, 0.320), (0.050, 0.110), half(0, 0.31), 0.0135)
    mark(geo, "rain", (0, 0.860), (0.040, 0.070), half(0, 0.86), 0.009)
    tine = [cut([(0.076, 0.215), (0.122, 0.33), (0.136, 0.48), (0.116, 0.745)], 0.020),
            blunt([(0.116, 0.745), (0.102, 0.50), (0.088, 0.36), (0.046, 0.245)], steel.spine, 0.009),
            blunt([(0.046, 0.245), (0.076, 0.215)], steel.spine, 0.009)]
    plate(geo, tine, 0.015, paint)
    plate(geo, mirrored(tine), 0.015, paint)
    plate(geo, both(wings([
        [(0.0, 0.126), (0.074, 0.118), (0.164, 0.152), (0.268, 0.302)],
        [(0.268, 0.302), (0.206, 0.240), (0.148, 0.206)],
        [(0.148, 0.206), (0.186, 0.264), (0.206, 0.358)],
        [(0.206, 0.358), (0.160, 0.268), (0.108, 0.222)],
        [(0.108, 0.222), (0.134, 0.270), (0.146, 0.344)],
        [(0.146, 0.344), (0.094, 0.250), (0.0, 0.226)],
    ])), 0.026, gilded(0.15, 0.28))
    eye(geo, 0.176, 0.025, 1.45)
    grip(geo, -0.175, 0.126, 0.025, 0.023, OCHRE, srgb("#e6bd68"), rows=10)
    band(geo, -0.184, 0.030, 0.031, 0.029)
    spike(geo, -0.196, 0.12, 0.028, steel)
    tassel(geo, (0.028, 0, -0.182), 0.17, srgb("#c89a4e"), 9, cord=0.05)
    tassel(geo, (-0.028, 0, -0.182), 0.135, srgb("#94713a"), 10, cord=0.036)
    return 0.22, 1.53


def pierce_3(geo):
    steel = PIERCE[2]
    plate(geo, [
        blunt([(-0.038, 0.205), (0.038, 0.205)], steel.spine),
        cut([(0.038, 0.205), (0.062, 0.38), (0.080, 0.55)], 0.026),
        cut([(0.080, 0.55), (0.166, 0.752)], 0.024),
        cut([(0.166, 0.752), (0.046, 0.655)], 0.024),
        cut([(0.046, 0.655), (0.060, 0.80), (0.068, 0.93)], 0.026),
        cut([(0.068, 0.93), (0.138, 1.128)], 0.022),
        cut([(0.138, 1.128), (0.036, 1.025)], 0.022),
        cut([(0.036, 1.025), (0.036, 1.19), (0.0, 1.56)], 0.026),
        cut([(0.0, 1.56), (-0.032, 1.26), (-0.048, 1.06)], 0.026),
        cut([(-0.048, 1.06), (-0.130, 0.842)], 0.022),
        cut([(-0.130, 0.842), (-0.042, 0.925)], 0.022),
        cut([(-0.042, 0.925), (-0.056, 0.76), (-0.070, 0.63)], 0.026),
        cut([(-0.070, 0.63), (-0.160, 0.402)], 0.024),
        cut([(-0.160, 0.402), (-0.052, 0.485)], 0.024),
        cut([(-0.052, 0.485), (-0.048, 0.34), (-0.038, 0.205)], 0.026),
    ], lambda x, z: 0.027 - 0.009 * (z - 0.2), steel_paint(steel, 0.2, 1.45, 6), honed=True, channels=[
        zigzag([(0.0, 0.27), (0.022, 0.58), (-0.012, 0.645), (0.018, 0.965), (-0.008, 1.02), (0.0, 1.41)], [0.013, 0.024, 0.024, 0.021, 0.019, 0.001])])
    for x, z, w, h, angle in ((0.172, 0.945, 0.046, 0.165, -10), (-0.172, 0.665, 0.046, 0.165, -10), (-0.128, 1.150, 0.038, 0.145, -8), (0.108, 1.330, 0.032, 0.130, -8)):
        shard(geo, (x, z), (w, h), angle, steel, 0.011)
    horns(geo, [(0.02, 0, 0.165), (0.125, 0, 0.126), (0.238, 0, 0.190), (0.280, 0, 0.372)], 0.033, segments=9)
    horns(geo, [(0.02, 0, 0.19), (0.090, 0, 0.226), (0.138, 0, 0.352)], 0.022, segments=5, n=5)
    horns(geo, [(0.02, 0, 0.145), (0.090, 0, 0.072), (0.162, 0, 0.048)], 0.017, segments=4, n=5)
    band(geo, 0.178, 0.078, 0.050, 0.046, srgb("#5b5442"))
    eye(geo, 0.178, 0.027, 1.85, 1.3)
    grip(geo, -0.18, 0.138, 0.026, 0.024, srgb("#17140f"), UMBRA, rows=10)
    band(geo, -0.190, 0.032, 0.033, 0.031, srgb("#5b5442"))
    horn(geo, [(0, 0, -0.195), (0.004, 0, -0.27), (-0.012, 0, -0.37)], 0.027, segments=5)
    tassel(geo, (0.030, 0, -0.186), 0.18, UMBRA, 11, cord=0.05)
    return 0.22, 1.56


# --- Phá Sơn, the mountain breaker ----------------------------------------------

CRUSH = (
    Steel(srgb("#55565c"), srgb("#8b8c93"), srgb("#a19e9a")),
    Steel(srgb("#474345"), srgb("#837b78"), srgb("#b7a58b")),
    Steel(srgb("#201c1e"), srgb("#4e4345"), srgb("#a58d84")),
)
UMBER, UMBER_LIGHT, RUSSET = srgb("#2a1612"), srgb("#9a5a3f"), srgb("#874535")


def spine_rib(geo, points, width, half, color, studs):
    """A heavy bar riveted along the back of a cleaver."""
    side = ribbon(points, [width * 0.7, width, width, width * 0.8])
    m = len(side) // 2
    lines = [side[:m], side[m - 1:m + 1], side[m:], [side[-1], side[0]]]
    plate(geo, [blunt(line, color, 0.011) for line in lines], half, lambda p: scale_color(color, 0.6))
    for p in even(curve(points), studs * 2)[1::2]:
        geo.add(place(sphere(1.0, 7, 4), (p.x, 0, p.y), scale=(width * 0.62, half + 0.010, width * 0.62)), BRONZE, "M_Steel")


def crush_1(geo):
    steel = CRUSH[0]

    def half(x, z):
        return 0.027 - 0.028 * max(0.0, x)

    plate(geo, [
        cut([(0.066, 0.175), (0.086, 0.32), (0.152, 0.47), (0.222, 0.64), (0.258, 0.86), (0.244, 1.075)], 0.056),
        cut([(0.244, 1.075), (0.120, 1.112), (0.0, 1.158), (-0.115, 1.215)], 0.032),
        blunt([(-0.115, 1.215), (-0.136, 1.0), (-0.130, 0.72), (-0.102, 0.42), (-0.066, 0.175)], steel.spine, 0.012),
        blunt([(-0.066, 0.175), (0.066, 0.175)], steel.spine, 0.012),
    ], half, steel_paint(steel, 0.18, 1.2, 7), grid=0.09, honed=True,
        channels=[ribbon([(-0.008, 0.28), (-0.026, 0.48), (-0.040, 0.72), (-0.040, 1.0)], [0.014, 0.018, 0.018, 0.014])])
    mark(geo, "mountain", (0.098, 0.85), (0.155, 0.17), half(0.09, 0.86), 0.026)
    spine_rib(geo, [(-0.070, 0.20), (-0.102, 0.45), (-0.126, 0.75), (-0.122, 1.13)], 0.024, 0.040, steel.spine, 3)
    plate(geo, both([
        blunt([(0.0, 0.116), (0.092, 0.120)], BRONZE, 0.013),
        blunt([(0.092, 0.120), (0.116, 0.151), (0.092, 0.184)], BRONZE, 0.013),
        blunt([(0.092, 0.184), (0.0, 0.188)], BRONZE, 0.013),
    ]), 0.048, gilded(0.15, 0.12))
    grip(geo, -0.14, 0.120, 0.031, 0.026, UMBER, UMBER_LIGHT)
    band(geo, -0.152, 0.038, 0.040, 0.036)
    geo.add(place(sphere(0.038, 10, 6), (0, 0, -0.184), scale=(1, 0.9, 0.72)), lambda p: mix(BRONZE_DARK, BRONZE, 0.5 + p.x * 10), "M_Steel")
    tassel(geo, (0, 0, -0.205), 0.13, RUSSET, 13)
    return 0.20, 1.215


def crush_2(geo):
    steel = CRUSH[1]

    def half(x, z):
        return 0.031 - 0.030 * max(0.0, x)

    # A mountain range cut through the head.
    ridge = [(0.040, 0.892), (0.236, 0.892), (0.196, 0.972), (0.172, 0.940), (0.112, 1.066), (0.080, 0.984), (0.062, 1.006)]
    plate(geo, [
        cut([(0.070, 0.175), (0.092, 0.31)], 0.045),
        cut([(0.092, 0.31), (0.172, 0.322)], 0.035),
        cut([(0.172, 0.322), (0.180, 0.47), (0.250, 0.64), (0.298, 0.86), (0.306, 1.13)], 0.058),
        cut([(0.306, 1.13), (0.180, 1.112), (0.060, 1.13), (-0.02, 1.17), (-0.100, 1.245)], 0.034),
        blunt([(-0.100, 1.245), (-0.142, 1.07)], steel.spine, 0.012),
        cut([(-0.142, 1.07), (-0.230, 1.045), (-0.345, 1.010)], 0.030),
        cut([(-0.345, 1.010), (-0.232, 0.940), (-0.150, 0.85)], 0.030),
        blunt([(-0.150, 0.85), (-0.132, 0.62), (-0.106, 0.40), (-0.070, 0.175)], steel.spine, 0.012),
        blunt([(-0.070, 0.175), (0.070, 0.175)], steel.spine, 0.012),
    ], half, steel_paint(steel, 0.18, 1.2, 8), grid=0.10, honed=True, holes=[ridge], trim=BRONZE,
        channels=[ribbon([(-0.006, 0.27), (-0.024, 0.46), (-0.038, 0.70), (-0.040, 1.05)], [0.016, 0.022, 0.022, 0.016]),
                  zigzag([(-0.072, 0.955), (-0.160, 0.975), (-0.265, 1.003)], [0.018, 0.015, 0.002])])
    mark(geo, "mountain", (0.110, 0.725), (0.150, 0.155), half(0.1, 0.72), 0.025)
    mark(geo, "gate", (0.074, 0.555), (0.088, 0.092), half(0.07, 0.5), 0.0165)
    mark(geo, "rain", (0.052, 0.420), (0.074, 0.098), half(0.05, 0.42), 0.014)
    spine_rib(geo, [(-0.074, 0.20), (-0.104, 0.42), (-0.126, 0.62), (-0.144, 0.83)], 0.026, 0.046, steel.spine, 2)
    for z, x in ((0.38, -0.140), (0.54, -0.158), (0.70, -0.172)):
        bronze_ring(geo, (x, 0, z), 0.045, 0.0095)
    plate(geo, both([
        blunt([(0.0, 0.096), (0.096, 0.096), (0.164, 0.128)], BRONZE, 0.015),
        blunt([(0.164, 0.128), (0.200, 0.222)], BRONZE, 0.015),
        blunt([(0.200, 0.222), (0.130, 0.192), (0.088, 0.218)], BRONZE, 0.015),
        blunt([(0.088, 0.218), (0.0, 0.202)], BRONZE, 0.015),
    ]), 0.054, gilded(0.14, 0.2))
    eye(geo, 0.150, 0.034, 2.1)
    grip(geo, -0.145, 0.10, 0.033, 0.028, UMBER, srgb("#b57048"))
    band(geo, -0.158, 0.042, 0.044, 0.039)
    geo.add(loft([ring((0, 0, z), r, r * 0.85, n=6) for r, z in ((0.036, -0.172), (0.051, -0.198), (0.038, -0.232), (0.012, -0.248))]),
            lambda p: mix(BRONZE_DARK, BRONZE, 0.5 + p.x * 9), "M_Steel")
    tassel(geo, (0, 0, -0.24), 0.15, UMBER_LIGHT, 14)
    return 0.20, 1.245


def crush_3(geo):
    steel = CRUSH[2]
    chipped = [
        cut([(0.076, 0.175), (0.100, 0.29)], 0.045),
        cut([(0.100, 0.29), (0.204, 0.278)], 0.035),
        cut([(0.204, 0.278), (0.186, 0.40)], 0.035),
        cut([(0.186, 0.40), (0.272, 0.428)], 0.035),
        cut([(0.272, 0.428), (0.272, 0.60), (0.324, 0.76)], 0.058),
        cut([(0.324, 0.76), (0.286, 0.805)], 0.045),
        cut([(0.286, 0.805), (0.342, 0.92), (0.366, 1.135)], 0.058),
    ]
    ridge = [(0.366, 1.135), (0.238, 1.065), (0.152, 1.222), (0.074, 1.105), (-0.066, 1.29)]
    peaks = [cut([a, b], 0.042) for a, b in zip(ridge, ridge[1:])]
    fangs = [
        blunt([(-0.066, 1.29), (-0.110, 1.10)], steel.spine, 0.014),
        cut([(-0.110, 1.10), (-0.286, 1.170)], 0.032),
        cut([(-0.286, 1.170), (-0.200, 1.02), (-0.138, 0.90)], 0.032),
        cut([(-0.138, 0.90), (-0.336, 0.925)], 0.032),
        cut([(-0.336, 0.925), (-0.222, 0.79), (-0.138, 0.68)], 0.032),
        cut([(-0.138, 0.68), (-0.294, 0.668)], 0.032),
        cut([(-0.294, 0.668), (-0.196, 0.55), (-0.122, 0.45)], 0.032),
        blunt([(-0.122, 0.45), (-0.078, 0.175)], steel.spine, 0.014),
        blunt([(-0.078, 0.175), (0.076, 0.175)], steel.spine, 0.014),
    ]
    plate(geo, chipped + peaks + fangs, lambda x, z: 0.037 - 0.036 * max(0.0, x), steel_paint(steel, 0.18, 1.25, 9), grid=0.11, honed=True, channels=[
        zigzag([(0.0, 0.25), (-0.026, 0.42), (0.030, 0.55), (-0.018, 0.72), (0.052, 0.86), (0.020, 1.00), (-0.034, 1.19)], [0.018, 0.029, 0.034, 0.036, 0.034, 0.028, 0.002]),
        zigzag([(0.086, 0.565), (0.142, 0.600), (0.190, 0.690), (0.246, 0.725)], [0.020, 0.018, 0.014, 0.001]),
        zigzag([(0.110, 0.875), (0.168, 0.900), (0.210, 0.985), (0.290, 1.042)], [0.022, 0.020, 0.016, 0.001]),
        zigzag([(-0.074, 0.755), (-0.124, 0.800), (-0.176, 0.812), (-0.262, 0.875)], [0.018, 0.016, 0.013, 0.001]),
        zigzag([(-0.032, 0.985), (-0.090, 1.000), (-0.144, 1.042), (-0.222, 1.110)], [0.016, 0.016, 0.013, 0.001]),
    ])
    for x, z, w, h, angle in ((-0.400, 1.100, 0.105, 0.145, 40), (-0.460, 0.835, 0.125, 0.165, 25), (-0.375, 0.580, 0.095, 0.125, 15), (-0.215, 1.330, 0.080, 0.115, 50)):
        shard(geo, (x, z), (w, h), angle, steel, 0.021)
    horns(geo, [(0.03, 0, 0.145), (0.155, 0, 0.090), (0.276, 0, 0.132), (0.312, 0, 0.290)], 0.050, segments=9, n=7)
    horns(geo, [(0.05, -0.02, 0.125), (0.122, -0.03, 0.040), (0.180, -0.02, 0.008)], 0.025, segments=4, n=5)
    band(geo, 0.145, 0.098, 0.082, 0.066, srgb("#5f4840"))
    eye(geo, 0.145, 0.036, 2.3, 1.25)
    grip(geo, -0.15, 0.095, 0.035, 0.030, srgb("#160f0d"), RUSSET)
    band(geo, -0.162, 0.046, 0.048, 0.043, srgb("#5f4840"))
    horn(geo, [(0, 0, -0.165), (0.006, 0, -0.23), (0.044, 0, -0.285)], 0.038, segments=5, n=7)
    tassel(geo, (-0.036, 0, -0.178), 0.18, RUSSET, 15, cord=0.055)
    return 0.20, 1.29


BLADES = {
    "blade_slash_1": slash_1, "blade_slash_2": slash_2, "blade_slash_3": slash_3,
    "blade_pierce_1": pierce_1, "blade_pierce_2": pierce_2, "blade_pierce_3": pierce_3,
    "blade_crush_1": crush_1, "blade_crush_2": crush_2, "blade_crush_3": crush_3,
}


def build(out_dir):
    objects = []
    for name, forge in BLADES.items():
        geo = Geo()
        base, tip = forge(geo)
        obj = geo.build(name)
        scene.bake_ao([obj], distance=0.12, strength=0.6, rays=48)
        obj["base"] = base
        obj["tip"] = tip
        objects.append(obj)
    scene.export_glb(os.path.join(out_dir, "blades.glb"), objects)
