"""Cuts plates of metal, stone or jade from outlines.

An outline is a closed line in the XZ plane, anticlockwise seen from -Y. A bevel
runs round it, and channels may be sunk into both flats.
"""

import math
from collections import namedtuple

from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

WHITE = (1.0, 1.0, 1.0)


# --- Lines --------------------------------------------------------------------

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


def arc(a, b, bulge, count=8):
    """Points on a circle from a to b that swings out by `bulge` metres to the right of the way."""
    a, b = Vector(a), Vector(b)
    chord = b - a
    c = chord.length
    right = Vector((chord.y, -chord.x)) / c
    if abs(bulge) < 1e-6:
        return [a.lerp(b, i / count) for i in range(count + 1)]
    r = (c * c / 4 + bulge * bulge) / (2 * bulge)
    centre = (a + b) / 2 + right * (bulge - r)
    out = []
    start = math.atan2((a - centre).y, (a - centre).x)
    sweep = math.atan2((b - centre).y, (b - centre).x) - start
    sweep = (sweep + math.pi) % math.tau - math.pi
    if abs(bulge) > c / 2:
        sweep -= math.copysign(math.tau, sweep)
    for i in range(count + 1):
        angle = start + sweep * i / count
        out.append(centre + Vector((math.cos(angle), math.sin(angle))) * abs(r))
    return out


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
Span = namedtuple("Span", "points bevel rim")
Corner = namedtuple("Corner", "p bevel rim")


def cut(points, bevel=0.03):
    """A sharpened stretch."""
    return Span(points, bevel, 0.0)


def blunt(points, bevel=0.010, rim=0.55):
    """An unsharpened stretch, such as a spine."""
    return Span(points, bevel, rim)


def trace(spans):
    """Joins spans end to end into a closed loop. Where two meet, the sharper one wins."""
    loop = []
    for span in spans:
        for i, p in enumerate(smooth(span.points)):
            corner = Corner(p, span.bevel, span.rim)
            if i == 0 and loop:
                loop[-1] = _sharper(loop[-1], corner)
            else:
                loop.append(corner)
    loop[0] = _sharper(loop[0], loop.pop())
    return loop


def _sharper(a, b):
    return Corner(a.p, min(a.bevel, b.bevel), min(a.rim, b.rim))


def mirrored(spans):
    """The same stretch on the other side of the blade's axis, still anticlockwise."""
    return [s._replace(points=[(-p[0], p[1]) for p in reversed(s.points)]) for s in reversed(spans)]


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


def inside(p, loop):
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
        if abs(area) < 1e-10 or any(inside((a + b + c) / 3, hole) for hole in holes):
            continue
        kept.append(tuple(t) if area > 0 else (t[0], t[2], t[1]))
    on_outer = [o[0] if o and o[0] < len(outer) else None for o in origins]
    return [Vector(p) for p in points], kept, on_outer


# --- Plates -------------------------------------------------------------------

def _both_sides(geo, verts, faces, mat, smooth=True):
    """Adds a surface given for the -Y side, and its reflection for the +Y side."""
    geo.add((verts, faces), WHITE, mat, closed=False, smooth=smooth)
    geo.add(([Vector((v.x, -v.y, v.z)) for v in verts], [tuple(reversed(f)) for f in faces]), WHITE, mat, closed=False, smooth=smooth)


def _band(a, b):
    """Quads between two loops of equal length."""
    n = len(a)
    return a + b, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]


def plate(geo, spans, half, mat, channels=(), sink=0.45, smooth=True):
    """Cuts one plate and returns its outline.

    half      half the plate's thickness, a number or a function of (x, z)
    channels  loops sunk into both flats
    smooth    False for a bevel made of facets
    """
    thick = half if callable(half) else lambda x, z: half

    def at(p, y):
        return Vector((p.x, y, p.y))

    loop = trace(spans)
    n = len(loop)
    inner = inset(loop)
    rim = [at(c.p, -c.rim * thick(*c.p)) for c in loop]
    crest = [at(q, -thick(*q) * fit ** 0.75) for q, fit in inner]
    _both_sides(geo, *_band(rim, crest), mat, smooth)

    cuts = [[Vector(p) for p in c] for c in channels]
    points, faces, on_crest = fill([q for q, _ in inner], cuts)
    _both_sides(geo, [at(p, -thick(*p) if k is None else crest[k].y) for p, k in zip(points, on_crest)], faces, mat)

    wall = [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n) if loop[i].rim or loop[(i + 1) % n].rim]
    if wall:
        geo.add((rim + [Vector((v.x, -v.y, v.z)) for v in rim], wall), WHITE, mat, closed=False)

    for pts in cuts:
        _both_sides(geo, *_band([at(p, -thick(*p)) for p in pts], [at(p, -thick(*p) * (1 - sink)) for p in pts]), mat)
        points, faces, _ = fill(pts)
        _both_sides(geo, [at(p, -thick(*p) * (1 - sink)) for p in points], faces, mat)
    return [c.p for c in loop]


# --- Light ----------------------------------------------------------------------

def halo(loop, reach):
    """A flat band round an outline: (points, faces, how far out each point is, 0 to 1)."""
    pts = [Vector(p) for p in loop]
    n = len(pts)
    points, faces, out = [], [], []

    def put(p, far):
        points.append(Vector((p.x, 0, p.y)))
        out.append(far)
        return len(points) - 1

    corners = []
    for i, p in enumerate(pts):
        before, after = (p - pts[i - 1]).normalized(), (pts[(i + 1) % n] - p).normalized()
        turn = math.atan2(before.x * after.y - before.y * after.x, before.dot(after))
        inner = put(p, 0.0)
        if turn > 0.35:  # light fans out round a corner
            steps = max(1, round(turn / 0.6))
            start = math.atan2(-before.x, before.y)
            rim = [put(p + Vector((math.cos(start + turn * k / steps), math.sin(start + turn * k / steps))) * reach, 1.0) for k in range(steps + 1)]
            faces += [(inner, a, b) for a, b in zip(rim, rim[1:])]
        else:
            bisector, _, _ = _corner_frame(pts, i)
            rim = [put(p - bisector * reach, 1.0)]
        corners.append((inner, rim[0], rim[-1]))
    for i, (inner, _, last) in enumerate(corners):
        ahead, first, _ = corners[(i + 1) % n]
        faces.append((inner, last, first, ahead))
    return points, faces, out
