"""Thạch Đăng Vệ, the Lantern Warden: a drowned guardian whose head is a stone lantern."""

import math
import os
import random
from itertools import zip_longest

from mathutils import Euler, Matrix, Quaternion, Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

from lib import rig, scene
from lib.geo import TAU, Geo, box, lathe, loft, mix, place, ring, rock, scale_color, sphere, srgb, trs, tube
from lib.scene import FPS
from models.blades import blunt, cut, curve, plate

WHITE = (1.0, 1.0, 1.0)
STONE, STONE_DARK, STONE_PALE = srgb("#60666e"), srgb("#33373d"), srgb("#989ea2")
LACQUER, LACQUER_WORN = srgb("#252a35"), srgb("#434d60")
BRONZE, BRONZE_WORN = srgb("#7c6a44"), srgb("#b39b63")
IRON = srgb("#474c55")
ROBE, ROBE_FADED, ROBE_WET = srgb("#642423"), srgb("#8a3a31"), srgb("#2a1417")
ROPE, ROPE_DARK = srgb("#b59a62"), srgb("#57472a")
CORD = srgb("#97402c")
MOSS, MOSS_DARK = srgb("#66753c"), srgb("#2c3a24")
VERDIGRIS = srgb("#4f7567")
SHELL, SHELL_DARK = srgb("#c2bcab"), srgb("#4d4a42")
SCORCH = srgb("#141316")
RUST = srgb("#4a382c")
PAPER, PAPER_OLD, INK = srgb("#cdb878"), srgb("#6f5a34"), srgb("#8e1f18")
STEEL_LOW, STEEL_HIGH = srgb("#59616c"), srgb("#a7b2bf")

# --- Skeleton -----------------------------------------------------------------

# Joints at rest. The left side (+X) is given; the right side mirrors it.
HIPS = Vector((0, 0.06, 1.56))
SPINE = Vector((0, 0.08, 1.86))
CHEST = Vector((0, 0.06, 2.16))
NECK = Vector((0, -0.16, 2.76))
HEAD = Vector((0, -0.28, 2.94))
LANTERN = Vector((0, -0.32, 3.40))
CORE = Vector((0, -0.70, 2.44))
SODE_HOOK = Vector((0.66, 0.0, 3.08))
SHOULDER = Vector((1.00, 0.00, 2.66))
ELBOW = Vector((1.36, 0.08, 1.96))
WRIST = Vector((1.54, -0.12, 1.24))
PALM = Vector((1.58, -0.20, 0.95))
THIGH = Vector((0.38, 0.05, 1.50))
KNEE = Vector((0.50, -0.08, 0.84))
ANKLE = Vector((0.54, 0.06, 0.20))
TOE = Vector((0.60, -0.36, 0.06))

# Paper seals hanging from the rim of the lantern: direction from straight ahead towards his left, width, length.
SEALS = {"seal_1": (27, 0.27, 0.56), "seal_2": (-36, 0.20, 0.36)}
SEAL_RIM = 0.605

# The odachi at rest points forward from the right fist, its edge down.
GRIP = Vector((-1.50, -0.20, 0.95))
GUARD_AT = 0.21
BLADE_BASE = 0.28
BLADE_TIP = 2.52


def right(v):
    return Vector((-v.x, v.y, v.z))


# --- Shapes ---------------------------------------------------------------------

def moved(shape, matrix):
    return [matrix @ v for v in shape[0]], shape[1]


def limb_frame(a, b):
    """Local axes of a limb: x outwards, y forwards, z from joint a to joint b."""
    z = (b - a).normalized()
    x = (Vector((1, 0, 0)) - z * z.x).normalized()
    m = Matrix((x, z.cross(x), z)).transposed().to_4x4()
    m.translation = a
    return m


def hexagon(angle):
    """Radius of a unit hexagon with a corner towards -Y, and nearness to a corner from 0 to 1."""
    a = (math.degrees(angle) + 90) % 60 - 30
    return math.cos(math.radians(30)) / math.cos(math.radians(a)), abs(a) / 30


def hex_ring(radius, z, columns=6):
    out = []
    for i in range(columns):
        a = TAU * i / columns - math.pi / 2
        r = radius * hexagon(a)[0]
        out.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    return out


def ahead(angle):
    """Level direction at an angle from straight ahead towards his left."""
    a = math.radians(angle)
    return Vector((math.sin(a), -math.cos(a), 0.0))


def shell(outer, thickness, normal):
    """A closed sheet from a grid of points; `normal` gives the outward direction at a point."""
    rows, cols = len(outer), len(outer[0])
    top = [p for row in outer for p in row]
    verts = top + [p - normal(p) * thickness for p in top]
    n = rows * cols
    faces = []
    for r in range(rows - 1):
        for c in range(cols - 1):
            a, b = r * cols + c, r * cols + c + 1
            quad = (a, b, b + cols, a + cols)
            faces += [quad, tuple(n + i for i in reversed(quad))]
    border = ([r * cols for r in range(rows)] + [(rows - 1) * cols + c for c in range(1, cols)]
              + [r * cols + cols - 1 for r in range(rows - 2, -1, -1)] + list(range(cols - 2, 0, -1)))
    for a, b in zip(border, border[1:] + border[:1]):
        faces.append((a, b, n + b, n + a))
    return verts, faces


def paint_last(geo, colors):
    geo.colors[-len(colors):] = colors


def block(geo, size, matrix, color, weight, bevel=0.02, mat="M_Stone"):
    geo.add(moved(box(size, bevel), matrix), color, mat, weight)


def lamellar(geo, surface, plates, weight, rng, lap=0.016, thick=0.032, hem=0.24, capped=False, ends=True):
    """One row of overlapping lacquered plates with a bronze hem.

    surface(u, v, lift) is the point u along the row and v down it, `lift` metres
    off the base surface. Each plate's leading edge rides over its neighbour.
    `capped` closes the upper edge, for rows nothing else covers; a row that
    runs all the way round needs no `ends`.
    """
    columns = []
    for j in range(plates):
        tone = rng.uniform(0.78, 1.22)
        columns += [(j / plates, lap, tone), ((j + 1) / plates, 0.0, tone)]
    n = len(columns)
    outside = surface(0.5, 0.5, 0.1) - surface(0.5, 0.5, 0.0)
    way = (surface(0.6, 0.5, 0) - surface(0.5, 0.5, 0)).cross(surface(0.5, 0.6, 0) - surface(0.5, 0.5, 0)).dot(outside)

    def strip(profile, shades, mat):
        verts = [surface(u, v, lift + over) for v, over in profile for u, lift, _ in columns]
        faces = [(r * n + c, r * n + c + 1, (r + 1) * n + c + 1, (r + 1) * n + c) for r in range(len(profile) - 1) for c in range(n - 1)]
        faces = faces if way > 0 else [tuple(reversed(f)) for f in faces]
        geo.add((verts, faces), mat=mat, weight=weight, closed=False, normals=domed(verts, n, way))
        paint_last(geo, [scale_color(shade, tone) for shade in shades[:len(profile)] for _, _, tone in columns])

    dark, worn = mix(LACQUER, LACQUER_WORN, 0.1), mix(LACQUER, LACQUER_WORN, 0.8)
    # Down the plates; then the hem: out, round its lip and back up the inside.
    face = [(0.0, 0.0), (1 - hem, 0.0)]
    lip = [(1 - hem, 0.010), (1.0, 0.018), (1.0, -thick), (1 - hem, -thick)]
    back = [(1 - hem, -thick), (0.0, -thick)] + face[:1] * capped
    strip(face, [dark, worn], "M_Skin")
    strip(lip, [BRONZE, BRONZE_WORN, BRONZE, BRONZE], "M_Steel")
    strip(back, [LACQUER, LACQUER, LACQUER_WORN], "M_Skin")
    if ends:
        for u, lift, _ in (columns[0], columns[-1]):
            outline = [surface(u, v, lift + over) for v, over in face + lip[1:3] + back[1:2]]
            normal = (outline[1] - outline[0]).cross(outline[-1] - outline[0])
            if normal.dot(surface(0.5, 0.5, 0) - outline[0]) > 0:
                outline.reverse()
            geo.add((outline, [tuple(range(len(outline)))]), LACQUER_WORN, "M_Skin", weight, closed=False)


def domed(verts, n, way):
    """Normals of slightly swollen plates, so that no plate flashes all at once. n vertices per row, two per plate."""
    out = [Vector() for _ in verts]
    for r in range(0, len(verts) // n - 1, 2):
        for c in range(0, n, 2):
            corners = [r * n + c, r * n + c + 1, (r + 1) * n + c, (r + 1) * n + c + 1]
            a, b, d, e = (verts[i] for i in corners)
            along, down = (b - a + e - d).normalized(), (d - a + e - b).normalized()
            up = along.cross(down).normalized() * (1 if way > 0 else -1)
            for i, x, y in zip(corners, (-1, 1, -1, 1), (-1, -1, 1, 1)):
                out[i] = (up + along * 0.24 * x + down * 0.16 * y).normalized()
    return out


def lacing(geo, surface, plates, weight, color=CORD):
    """Cords holding a lamellar row to the one above: one flat stitch per plate."""
    for j in range(plates):
        u, w = (j + 0.5) / plates, 0.16 / plates
        verts = [surface(u + du, v, 0.022) for v in (0.04, 0.62) for du in (-w, w)]
        geo.add((verts, [(0, 2, 3, 1)]), color, "M_Cloth", weight, closed=False)
        paint_last(geo, [scale_color(color, 0.6)] * 2 + [color] * 2)


def twisted_rope(path, radius, twist, lobes=3, n=12, closed=False):
    """A laid rope along a path. `twist` is the turn per step in degrees; returns a shape and its strand shading."""
    pts = [Vector(p) for p in path]
    count = len(pts)
    verts, tone = [], []
    side = None
    for i, p in enumerate(pts):
        a, b = (pts[i - 1], pts[(i + 1) % count]) if closed else (pts[max(0, i - 1)], pts[min(count - 1, i + 1)])
        t = (b - a).normalized()
        if side is None:
            side = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        side = (side - t * side.dot(t)).normalized()
        up = t.cross(side)
        r = radius[i] if isinstance(radius, (list, tuple)) else radius
        for k in range(n):
            phi = TAU * k / n
            lobe = math.cos(lobes * phi)
            a = phi + math.radians(twist * i)
            verts.append(p + (side * math.cos(a) + up * math.sin(a)) * r * (0.88 + 0.16 * lobe))
            tone.append(0.5 + 0.5 * lobe)
    faces = []
    for i in range(count if closed else count - 1):
        for k in range(n):
            a, b = i * n, (i + 1) % count * n
            # On a closed loop the last ring has turned by whole strands, so match them up.
            shift = round(twist * count / 360 * n) if closed and i == count - 1 else 0
            faces.append((a + k, a + (k + 1) % n, b + (k + 1 + shift) % n, b + (k + shift) % n))
    if not closed:
        faces += [tuple(range(n)), tuple(range((count - 1) * n, count * n))]
    return (verts, faces), tone


# --- Marks on surfaces ------------------------------------------------------------

def split(shape):
    """The same shape with its quads cut along the shorter diagonal. What is laid onto a
    surface only fits if the renderer has no say in how that surface is folded."""
    verts, faces = shape
    out = []
    for f in faces:
        if len(f) != 4:
            out.append(f)
            continue
        a, b, c, d = f
        short = (verts[a] - verts[c]).length <= (verts[b] - verts[d]).length
        out += [(a, b, c), (a, c, d)] if short else [(a, b, d), (b, c, d)]
    return verts, out


class Surface:
    """Something other parts can be laid onto."""

    def __init__(self, shape):
        self.tree = BVHTree.FromPolygons(*shape)

    def hit(self, origin, direction):
        """Point and outward normal where a ray lands, or None."""
        point, normal, _, _ = self.tree.ray_cast(Vector(origin), Vector(direction).normalized())
        if point is None:
            return None
        return point, normal if normal.dot(Vector(direction)) < 0 else -normal

    def near(self, p):
        point, normal, _, _ = self.tree.find_nearest(p)
        return point, normal if normal.dot(p - point) >= 0 else -normal


def fissure(geo, surface, points, width, weight, fade=1.0, step=0.075):
    """A burning crack along points on a surface: a low ridge of light whose sides sink into the stone."""
    line = [Vector(points[0])]
    for a, b in zip(points, points[1:]):
        pieces = max(1, round((Vector(b) - Vector(a)).length / step))
        line += [Vector(a).lerp(Vector(b), k / pieces) for k in range(1, pieces + 1)]
    last = len(line) - 1
    verts = []
    for i, p in enumerate(line):
        t = (line[min(last, i + 1)] - line[max(0, i - 1)]).normalized()
        base, normal = surface.near(p)
        across = normal.cross(t).normalized()
        half = max(0.004, width * 0.8 * (1 - (i / last) ** 1.8 * fade) * (1.0 if i % 2 else 0.72))
        for side in (-1, 0, 1):
            q, n = surface.near(base + across * half * side)
            verts.append(q + n * (0.016 + half * 0.4 if side == 0 else -0.006))
    faces = [(3 * i + k, 3 * i + k + 1, 3 * i + k + 4, 3 * i + k + 3) for i in range(last) for k in (0, 1)]
    geo.add((verts, faces), WHITE, "M_Glow", weight, closed=False)


def jagged(rng, start, end, steps, sway):
    """A wandering line between two points."""
    a, b = Vector(start), Vector(end)
    d = b - a
    side = d.cross(Vector((0.31, 0.87, 0.38))).normalized() if abs(d.normalized().y) < 0.8 else d.cross(Vector((0, 0, 1))).normalized()
    out = [a]
    for i in range(1, steps):
        out.append(a + d * ((i + rng.uniform(-0.25, 0.25)) / steps) + side * rng.uniform(0.4, 1.0) * sway * (1 if i % 2 else -1))
    return out + [b]


def barnacles(geo, surface, center, direction, count, spread, size, weight, rng):
    """A colony of shells where the ray from `center` lands."""
    d = Vector(direction).normalized()
    side = d.orthogonal().normalized()
    up = d.cross(side)
    n = 6
    for k in range(count):
        a, r = rng.uniform(0, TAU), spread * math.sqrt(k / count)
        found = surface.hit(Vector(center) + side * math.cos(a) * r + up * math.sin(a) * r, d)
        if not found:
            continue
        p, normal = found
        s = size * rng.uniform(0.55, 1.15) * (1.2 if k == 0 else 1)
        x = normal.orthogonal().normalized()
        lean = (x * math.cos(a) + normal.cross(x) * math.sin(a)) * 0.25 * s
        rings = [ring(p + normal * h * s + lean * h, s * w, n=n, z_axis=normal, x_axis=x) for h, w in ((-0.15, 0.62), (0.55, 0.40), (0.62, 0.27), (0.30, 0.13))]
        geo.add(loft(rings, cap_start=False), mat="M_Stone", weight=weight)
        tone = rng.uniform(0.8, 1.1)
        paint_last(geo, [scale_color(c, tone * (1.0 if i % 2 else 0.86)) for c in (SHELL_DARK, SHELL, SHELL, SHELL_DARK) for i in range(n)])


def weed(geo, top, length, width, weight, rng, color=MOSS_DARK):
    """A strand of pondweed hanging from an edge."""
    p, drift = Vector(top), Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0)).normalized()
    rows = []
    for k in range(5):
        t = k / 4
        w = width * (1 - t * 0.75) * (1.15 if k % 2 else 0.9)
        q = p + Vector((0, 0, -length * t)) + drift * 0.05 * math.sin(t * 4 + p.x * 9)
        rows.append([q - drift.cross(Vector((0, 0, 1))) * w / 2, q + drift.cross(Vector((0, 0, 1))) * w / 2])
    geo.add(shell(rows, 0.008, lambda _: drift), lambda q: mix(color, MOSS, 0.55 * (p.z - q.z) / length), "M_Cloth", weight)


# --- The lantern ------------------------------------------------------------------

EAVE = 1.02


def roof_point(angle, v):
    """The roof's upper face in lantern space: v runs from the finial (0) to the eave (1)."""
    flat, corner = hexagon(angle)
    r = (0.17 + (EAVE - 0.17) * v) * flat * (1 + 0.075 * corner ** 4 * v ** 3 - 0.03 * (1 - corner) * v)
    z = 0.79 + 0.42 * (1 - v) ** 1.75 + 0.20 * corner ** 2.6 * v ** 3
    return Vector((r * math.cos(angle), r * math.sin(angle), z))


def lantern_roof(geo, at, weight):
    per_side = 8
    columns = 6 * per_side
    angles = [TAU * i / columns - math.pi / 2 for i in range(columns)]
    # Bites broken out of the eave: (angle, half-width in degrees, depth).
    bites = [(-61, 5, 0.075), (-8, 7, 0.10), (47, 5, 0.06), (112, 9, 0.12), (161, 5, 0.08), (228, 6, 0.07)]

    def worn(angle, v, drop=0.0):
        p = roof_point(angle, v)
        for center, wide, deep in bites:
            off = abs((math.degrees(angle) - center + 180) % 360 - 180)
            if off < wide * 1.6:
                p *= 1 - deep * (1 - off / (wide * 1.6)) / max(0.2, math.hypot(p.x, p.y))
        return p + Vector((0, 0, -drop + 0.008 * noise.noise(p * 5)))

    open_rows, open_cols = (0.20, 0.47), range(1, per_side - 1)
    thick = 0.115
    # The upper tier of the roof steps up from the lower one.
    rows = [(0.965, 0.0), (0.875, 0.0), (0.855, 0.034), (0.74, 0.030), (0.60, 0.016), (open_rows[1], 0.0), (open_rows[0], 0.0), (0.08, 0.0), (0.0, 0.0)]
    rings = [[Vector((p.x * 0.5, p.y * 0.5, 0.70)) for p in (roof_point(a, 0.9) for a in angles)],
             [worn(a, 0.95, thick) for a in angles], [worn(a, 1.0, thick * 0.82) for a in angles],
             [worn(a, 1.0, 0.020) for a in angles],
             *[[worn(a, v, -lift) for a in angles] for v, lift in rows]]
    verts, faces = loft(rings, cap_start=False, cap_end=True)
    window = 4 + rows.index((open_rows[1], 0.0))  # ring index of the lower sill
    holes = {window * columns + side * per_side + c for side in range(6) for c in open_cols}
    kept = [f for f in faces if not (len(f) == 4 and f[0] in holes)]
    shape = split(([at @ v for v in verts], kept))
    geo.add(shape, STONE, "M_Stone", weight, closed=False)

    for side in range(6):
        a0, a1 = angles[side * per_side + open_cols[0]], angles[side * per_side + open_cols[-1]] + TAU / columns
        steps = len(open_cols)
        span = [a0 + (a1 - a0) * k / steps for k in range(steps + 1)]
        border = [(a, open_rows[1]) for a in span] + [(a, open_rows[0]) for a in reversed(span)]
        center = roof_point((a0 + a1) / 2, sum(open_rows) / 2)
        up = Vector((center.x * 0.55, center.y * 0.55, 0.42)).normalized()

        def rim(grow, height):
            return [at @ (center + (worn(a, v) - center) * grow + up * height) for a, v in border]

        # A raised frame, then the wall down to the fire.
        loops = [rim(1.13, -0.004), rim(1.10, 0.020), rim(1.0, 0.022), rim(0.95, -0.060)]
        m = len(border)
        faces = [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i) for r in range(3) for i in range(m)]
        geo.add(([p for loop in loops for p in loop], faces), mat="M_Stone", weight=weight, closed=False)
        paint_last(geo, [c for c in (STONE, STONE_PALE, STONE_PALE, SCORCH) for _ in range(m)])
        embers = rim(0.98, -0.055) + [at @ (center + up * 0.030)]
        geo.add((embers, [(i, (i + 1) % m, m) for i in range(m)]), WHITE, "M_Glow", weight, closed=False)
        slope = (worn((a0 + a1) / 2, open_rows[1]) - worn((a0 + a1) / 2, open_rows[0])).normalized()
        across = up.cross(slope).normalized()
        for x in (-0.085, 0.085):
            grid = Matrix((across, slope, across.cross(slope))).transposed().to_4x4()
            grid.translation = center + across * x + slope * 0.02 + up * 0.012
            geo.add(moved(box((0.036, 0.36, 0.036)), at @ grid), STONE, "M_Stone", weight, smooth=False)

    for side in range(6):
        a = angles[side * per_side]
        out = Vector((math.cos(a), math.sin(a), 0))
        line = [roof_point(a, v) + Vector((0, 0, 0.018)) for v in (0.02, 0.2, 0.4, 0.6, 0.78, 0.92, 1.0)]
        radii = [0.040, 0.046, 0.050, 0.054, 0.056, 0.058, 0.060]
        if side != 4:  # one corner has lost its curl
            tip = line[-1]
            line += [tip + out * 0.075 + Vector((0, 0, 0.045)), tip + out * 0.105 + Vector((0, 0, 0.125)), tip + out * 0.060 + Vector((0, 0, 0.185)),
                    tip + out * 0.012 + Vector((0, 0, 0.165))]
            radii += [0.056, 0.047, 0.034, 0.016]
        geo.add(tube([at @ p for p in line], radii, n=6), STONE_PALE, "M_Stone", weight)

    finial = [(0.215, 1.180), (0.235, 1.215), (0.205, 1.252), (0.120, 1.270), (0.105, 1.292), (0.150, 1.322), (0.182, 1.372), (0.180, 1.425), (0.140, 1.485),
            (0.078, 1.540), (0.030, 1.585), (0.0, 1.625)]
    geo.add(moved(lathe(finial, 16, cap_start=False), at), lambda p: mix(STONE, STONE_PALE, (p.z - (at.translation.z + 1.2)) * 2.2), "M_Stone", weight)
    return Surface(shape)


def firebox(geo, at, weight):
    """The chamber under the roof: two slanted openings in front that read as eyes, grilles elsewhere."""
    wall, low, high = 0.485, 0.205, 0.735
    for r, z, h in ((wall + 0.035, low + 0.03, 0.075), (wall + 0.035, high - 0.02, 0.09)):
        geo.add(moved(loft([hex_ring(r - 0.012, z - h / 2), hex_ring(r, z - h / 2 + 0.014), hex_ring(r, z + h / 2 - 0.014), hex_ring(r - 0.012, z + h / 2)]),
                at), STONE, "M_Stone", weight, smooth=False)
    corners = hex_ring(wall, 0.0)
    for i, c in enumerate(corners):
        turn = math.degrees(math.atan2(c.y, c.x))
        front = i == 0
        size = (0.13, 0.15, high - low) if front else (0.10, 0.125, high - low)
        block(geo, size, at @ trs((c.x * 0.96, c.y * 0.96, (low + high) / 2), (0, 0, turn)), STONE_PALE if front else STONE, weight, 0.02)
    for i in range(6):
        a, b = corners[i], corners[(i + 1) % 6]
        mid, along = (a + b) / 2, (b - a).normalized()
        face = at @ Matrix.Translation((mid.x, mid.y, 0)) @ Matrix((along, mid.normalized(), (0, 0, 1))).transposed().to_4x4()
        half = (b - a).length / 2 - 0.04
        if i in (0, 5):
            # The brow comes down towards the middle post, the lid rises away from it.
            s = -1 if i == 0 else 1
            brow = [(s * half, high - 0.30), (s * half, high), (-s * half, high), (-s * half, high - 0.05)]
            lid = [(s * half, low), (s * half, low + 0.055), (-s * half, low + 0.175), (-s * half, low)]
            for outline, reach in ((brow, 0.095), (lid, 0.055)):
                slab = [Vector((x, y, z)) for y in (0.0, reach) for x, z in outline]
                geo.add(moved((slab, [(0, 1, 2, 3), (4, 5, 6, 7), *[(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)]]),
                        face @ Matrix.Translation((0, -0.02, 0))), STONE_PALE, "M_Stone", weight, smooth=False)
        else:
            for x in ((-0.115, 0.0, 0.115) if i in (2, 3) else (-0.075, 0.075)):
                geo.add(moved(box((0.042, 0.05, high - low)), face @ trs((x, 0, (low + high) / 2))), STONE, "M_Stone", weight, smooth=False)
            geo.add(moved(box((half * 2, 0.045, 0.045)), face @ trs((0, 0, 0.47))), STONE, "M_Stone", weight, smooth=False)


def flame(geo, at, weight):
    """The burning core, seen through every opening."""
    n, rows = 12, 9
    rings = []
    for k in range(rows):
        t = k / (rows - 1)
        r = 0.31 * math.sin(math.pi * (0.16 + 0.80 * t ** 0.72)) ** 0.85
        rings.append([Vector((math.cos(TAU * i / n + t * 1.3) * r * (1 + 0.13 * math.cos(3 * TAU * i / n)),
                math.sin(TAU * i / n + t * 1.3) * r * (1 + 0.13 * math.cos(3 * TAU * i / n)), 0.19 + 0.60 * t))
                      for i in range(n)])
    geo.add(moved(loft(rings), at), WHITE, "M_Glow", weight)


def seal_top(name):
    return LANTERN + ahead(SEALS[name][0]) * SEAL_RIM + Vector((0, 0, HEAD.z + 0.155 - LANTERN.z))


def seals(geo, rng):
    """Paper charms that once bound him, pasted to the rim and torn below."""
    for name, (angle, width, length) in SEALS.items():
        out, top = ahead(angle), seal_top(name)
        side = Vector((-out.y, out.x, 0))
        rows, columns = 5, 3
        torn = [rng.uniform(0.72, 1.0) for _ in range(columns)]

        def at(u, v, lift=0.0):
            wave = 0.020 * math.sin(v * 5.0 + angle) * v
            return top + side * (width * (u - 0.5) * (1 - 0.06 * v)) + Vector((0, 0, -length * v)) + out * (wave + lift + 0.012)

        grid = [[at(c / (columns - 1), r / (rows - 1) * (torn[c] if r == rows - 1 else 1)) for c in range(columns)] for r in range(rows)]
        geo.add(shell(grid, 0.010, lambda _, out=out: out), mat="M_Cloth", weight=name)
        shades = [mix(PAPER, PAPER_OLD, max(0.0, r / (rows - 1) - 0.35) * 1.4 + 0.12 * (c != 1)) for r in range(rows) for c in range(columns)]
        paint_last(geo, shades + shades)
        # Brushwork: a roof, a writhing line under it, two short strokes and the stamp.
        strokes = [(0.18, 0.13, 0.82, 0.10, 0.045), (0.54, 0.12, 0.42, 0.25, 0.075), (0.42, 0.25, 0.68, 0.36, 0.075), (0.68, 0.36, 0.36, 0.54, 0.075),
                   (0.16, 0.30, 0.44, 0.33, 0.035), (0.76, 0.44, 0.84, 0.55, 0.060), (0.68, 0.62, 0.68, 0.73, 0.130)]
        for u0, v0, u1, v1, w in strokes:
            du, dv = (0.0, w * width / length) if abs(v1 - v0) < 0.05 else (w, 0.0)
            quad = [at(u0 - du, v0 - dv, 0.007), at(u1 - du, v1 - dv, 0.007), at(u1 + du, v1 + dv, 0.007), at(u0 + du, v0 + dv, 0.007)]
            if (quad[1] - quad[0]).cross(quad[2] - quad[0]).dot(out) < 0:
                quad.reverse()
            geo.add((quad, [(0, 1, 2, 3)]), INK, "M_Cloth", name, closed=False)


def lantern(geo, rng):
    at = Matrix.Translation(Vector((LANTERN.x, LANTERN.y, HEAD.z)))
    head = "head"
    # The stand: a lotus underside carrying a hexagonal slab.
    petals = []
    for r, z in ((0.33, -0.05), (0.44, 0.0), (0.56, 0.055), (0.60, 0.105)):
        petals.append([Vector((math.cos(a), math.sin(a), 0)) * r * (1 + 0.055 * abs(math.sin(6 * a)) - 0.03) + Vector((0, 0,
                z)) for a in (TAU * i / 36 for i in range(36))])
    geo.add(moved(loft(petals), at), STONE, "M_Stone", head)
    geo.add(moved(loft([hex_ring(0.625, 0.085, 24), hex_ring(0.665, 0.115, 24), hex_ring(0.665, 0.180, 24), hex_ring(0.640, 0.205, 24),
            hex_ring(0.42, 0.210, 24)]), at), STONE, "M_Stone", head)
    # Burning oil in a channel around the chamber.
    channel = hex_ring(0.560, 0.213, 24) + hex_ring(0.600, 0.213, 24)
    geo.add(([at @ p for p in channel], [(i, 24 + i, 24 + (i + 1) % 24, (i + 1) % 24) for i in range(24)]), WHITE, "M_Glow", head, closed=False)
    firebox(geo, at, head)
    flame(geo, at, "flame")
    skin = lantern_roof(geo, at, head)
    for angle, reach in ((-64, 0.97), (-112, 0.84), (-4, 0.99), (52, 0.88), (118, 0.97), (186, 0.90)):
        a, b = (roof_point(math.radians(angle + turn), v) for turn, v in ((rng.uniform(-6, 6), 0.55), (0, reach)))
        trunk = jagged(rng, at @ a, at @ b, 5, 0.045)
        fissure(geo, skin, trunk, 0.034, head, step=0.12)
        fork = trunk[2]
        side = roof_point(math.radians(angle + rng.choice((-1, 1)) * 13), min(0.95, reach * 0.94))
        fissure(geo, skin, jagged(rng, fork, at @ side, 3, 0.03), 0.022, head, step=0.12)
    barnacles(geo, skin, at @ roof_point(math.radians(100), 0.78) + Vector((0, 0, 1)), (0, 0, -1), 7, 0.17, 0.070, head, rng)
    barnacles(geo, skin, at @ roof_point(math.radians(-150), 0.86) + Vector((0, 0, 1)), (0, 0, -1), 5, 0.13, 0.065, head, rng)
    for angle, length in ((22, 0.30), (38, 0.20), (141, 0.34), (152, 0.22), (205, 0.27), (-37, 0.18)):
        p = at @ (roof_point(math.radians(angle), 0.985) - Vector((0, 0, 0.09)))
        weed(geo, p, length, 0.055, head, rng)


# --- Torso ------------------------------------------------------------------------

# The barrel of the chest: height, depth offset, half width, half depth.
CHEST_FORM = [(1.98, 0.08, 0.58, 0.44), (2.06, 0.07, 0.70, 0.53), (2.18, 0.05, 0.82, 0.62), (2.32, 0.02, 0.94, 0.70), (2.46, -0.01, 1.02, 0.74),
              (2.58, -0.02, 1.01, 0.71), (2.68, -0.02, 0.90, 0.62), (2.76, -0.03, 0.72, 0.52), (2.84, -0.06, 0.54, 0.43)]
FRONT = -math.pi / 2


def chest(geo, rng):
    n = 40
    verts, faces = loft([ring((0, y, z), rx, ry, n=n, power=2.5, phase=FRONT) for z, y, rx, ry in CHEST_FORM])
    # Hewn, not turned: shave flats off the barrel and keep their borders crisp.
    middle, size = Vector((0, 0.01, 2.44)), Vector((1.02, 0.74, 0.64))
    planes = [(Vector((rng.uniform(-1, 1), rng.uniform(-1, 0.8), rng.uniform(-0.45, 0.55))).normalized(), rng.uniform(0.87, 0.95)) for _ in range(22)]
    out, flats = [], []
    for v in verts:
        q = Vector((c / s for c, s in zip(v - middle, size)))
        on = None
        for i, (d, h) in enumerate(planes):
            over = q.dot(d) - h
            if over > 0:
                q -= d * over
                on = i
        rough = noise.noise_vector(v * 4) * (0.016 if on is None else 0.0)
        out.append(Vector((c * s for c, s in zip(q, size))) + middle + rough)
        flats.append(on)
    shape = split((out, faces))
    geo.add(shape, STONE, "M_Stone", "chest")
    geo.smooth[-len(shape[1]):] = [len({flats[i] for i in f}) > 1 or flats[f[0]] is None for f in shape[1]]
    skin = Surface(shape)

    def front(x, z):
        return skin.hit((x, -3, z), (0, 1, 0))[0]

    # The core has burst through the breast; fissures run out from it.
    wound = [(0.0, 0.19), (0.09, 0.105), (0.185, 0.03), (0.095, -0.07), (0.045, -0.19), (-0.06, -0.11), (-0.19, -0.05), (-0.10, 0.075)]
    rim = [front(x, CORE.z + z) + Vector((0, 0.015, 0)) for x, z in wound]
    geo.add((rim + [front(0, CORE.z) + Vector((0, -0.055, 0))], [((i + 1) % 8, i, 8) for i in range(8)]), WHITE, "M_Glow", "chest", closed=False)
    runs = [((0.07, 0.12), (0.36, 0.24), 0.052), ((0.15, 0.03), (0.78, 0.04), 0.056), ((0.06, -0.12), (0.34, -0.27), 0.046),
            ((-0.03, -0.12), (-0.20, -0.28), 0.046), ((-0.16, -0.05), (-0.78, -0.08), 0.056), ((-0.09, 0.09), (-0.44, 0.23), 0.054)]
    for (x0, z0), (x1, z1), width in runs:
        line = [front(p.x, p.z) for p in jagged(rng, (x0, 0, CORE.z + z0), (x1, 0, CORE.z + z1), 5, 0.055)]
        fissure(geo, skin, line, width, "chest")
        fork = line[2]
        x, z = fork.x + rng.uniform(0.12, 0.20) * (1 if x1 > 0 else -1), fork.z + rng.choice((-1, 1)) * rng.uniform(0.09, 0.15)
        fissure(geo, skin, [fork, front((fork.x + x) / 2, (fork.z + z) / 2 + 0.02), front(x, z)], width * 0.6, "chest", step=0.1)
    for x0, z0, x1, z1 in ((0.10, 2.66, 0.38, 2.30), (-0.16, 2.64, -0.46, 2.28)):
        line = [skin.hit((p.x, 3, p.z), (0, -1, 0))[0] for p in jagged(rng, (x0, 0, z0), (x1, 0, z1), 5, 0.06)]
        fissure(geo, skin, line, 0.044, "chest", step=0.1)
    barnacles(geo, skin, (0.70, -3, 2.30), (0, 1, 0), 8, 0.19, 0.075, "chest", rng)
    barnacles(geo, skin, (-0.50, 3, 2.36), (0, -1, 0), 7, 0.20, 0.075, "chest", rng)
    straps(geo, skin)


def straps(geo, skin):
    """Lacquered braces over the shoulders, front and back, with a bronze buckle on each."""
    for x, way in ((0.52, 1), (-0.52, 1), (0.42, -1), (-0.42, -1)):
        rows = []
        for k in range(7):
            z = 2.74 - 0.50 * k / 6
            rows.append([p + normal * 0.045 for p, normal in (skin.hit((x + side * 0.075, -3 * way, z), (0, way, 0)) for side in (-way, way))])
        middle = Vector((x, 0.0, 2.45))
        geo.add(shell(rows, 0.05, lambda p, middle=middle: (p - middle).normalized()), lambda p: mix(LACQUER, LACQUER_WORN, 0.5 + 0.5 * math.sin(p.z * 60)),
                "M_Steel", "chest")
        p, normal = skin.hit((x, -3 * way, 2.50), (0, way, 0))
        turn = normal.to_track_quat("Y", "Z").to_matrix().to_4x4()
        block(geo, (0.21, 0.05, 0.10), Matrix.Translation(p + normal * 0.055) @ turn, BRONZE_WORN, "chest", 0.018, "M_Steel")


GIRDLE_FORM = [(2.28, 0.90, 0.69), (2.06, 0.755, 0.60), (1.84, 0.690, 0.570), (1.60, 0.685, 0.575)]


def girdle(geo, rng):
    """Three lamellar bands from the ribs down to the belt."""
    def form(z):
        for (z0, x0, y0), (z1, x1, y1) in zip(GIRDLE_FORM, GIRDLE_FORM[1:]):
            if z >= z1:
                break
        t = min(1.0, max(0.0, (z0 - z) / (z0 - z1)))
        return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t

    for k, weight in enumerate(({"chest": 0.7, "spine": 0.3}, "spine", {"spine": 0.6, "hips": 0.4})):
        def around(u, v, lift, k=k):
            a, z = TAU * u + 0.12 * k + 0.4, 2.27 - 0.20 * k - 0.245 * v
            rx, ry = (r + lift + 0.045 * v for r in form(z))
            return Vector((rx * math.cos(a), 0.06 + ry * math.sin(a), z))
        lamellar(geo, around, 18, weight, rng, capped=k == 0, ends=False)
        if k:
            lacing(geo, around, 18, weight)
    geo.add(loft([ring((0, 0.08, z), rx, ry, n=20) for z, rx, ry in ((1.38, 0.46, 0.40), (1.58, 0.58, 0.48), (1.90, 0.60, 0.49), (2.12, 0.60, 0.48))]),
            ROBE_WET, "M_Cloth", lambda p: rig.blend("hips", "spine", (p.z - 1.62) / 0.2))


def collar(geo):
    """Iron and stone around the neck, thick enough to carry the lantern."""
    n = 28
    rings = [((0, -0.07, 2.690), 0.700, 0.590), ((0, -0.09, 2.735), 0.725, 0.615), ((0, -0.13, 2.815), 0.640, 0.555), ((0, -0.16, 2.885), 0.560, 0.500),
            ((0, -0.16, 2.900), 0.515, 0.460), ((0, -0.16, 2.83), 0.47, 0.42)]
    geo.add(loft([ring(c, rx, ry, n=n) for c, rx, ry in rings]), mat="M_Steel", weight="chest")
    paint_last(geo, [c for c in (BRONZE, BRONZE_WORN, IRON, IRON, IRON, SCORCH) for _ in range(n)])
    for i in range(10):
        a = TAU * (i + 0.5) / 10
        p = Vector((0.690 * math.cos(a), -0.11 + 0.590 * math.sin(a), 2.780))
        geo.add(place(sphere(0.046, 6, 3), p, scale=(1, 1, 0.9)), BRONZE_WORN, "M_Steel", "chest")

    def neck(p):
        return rig.blend("neck", "head", (p.z - 2.82) / 0.12)

    geo.add(loft([ring((0, -0.18 - 0.30 * (z - 2.68), z), r, n=16) for z,
            r in ((2.68, 0.40), (2.81, 0.395), (2.845, 0.425), (2.885, 0.425), (2.915, 0.38), (2.99, 0.36))]), SCORCH, "M_Stone", neck)


# --- Arms --------------------------------------------------------------------------

PAULDRON = Vector((0.92, 0.0, 2.62))
SODE = [(-30, 8), (0, 34), (26, 59), (51, 84), (76, 110)]


def pauldron(geo, rng):
    """Five rows of lacquered plates stepping down the shoulder like roof tiles."""
    bone = "pauldron_L"

    def dome(a, t, r):
        return PAULDRON + Vector((math.sin(a) * r * 1.06, t, math.cos(a) * r))

    for k, (a0, a1) in enumerate(SODE):
        def surface(u, v, lift, k=k, a0=a0, a1=a1):
            t = 2 * u - 1
            r = (0.60 + 0.020 * k + 0.095 * v + lift) * (1 - 0.26 * abs(t) ** 2.4) + 0.06 * abs(t) ** 6 * v
            return dome(math.radians(a0 + (a1 - a0) * v), (0.50 + 0.035 * k) * t * (1 + 0.06 * v), r)
        lamellar(geo, surface, 9, bone, rng, lap=0.020, thick=0.042, capped=k == 0)
        if k:
            lacing(geo, surface, 9, bone)
    for t in (-0.62, 0.0, 0.62):
        p = dome(math.radians(-13), 0.50 * t, 0.685 * (1 - 0.26 * abs(t) ** 2.4))
        geo.add(place(sphere(0.058, 7, 4), p, scale=(1, 1, 0.75)), BRONZE_WORN, "M_Steel", bone)


def sleeve(geo, rng):
    m = limb_frame(SHOULDER, ELBOW)
    n = 24
    rows = [(-0.22, 0.25), (-0.04, 0.365), (0.12, 0.385), (0.27, 0.35), (0.42, 0.34), (0.56, 0.32), (0.68, 0.345), (0.80, 0.385)]
    rings, shades = [], []
    for k, (z, r) in enumerate(rows):
        t = k / (len(rows) - 1)
        for i in range(n):
            a = TAU * i / n
            # Folds wind round the arm from the shoulder seam and open towards the torn hem.
            fold = math.cos(6 * a + 3.4 * z) * (0.075 + 0.055 * t) + math.cos(3 * a - 5.0 * z) * 0.03
            hem = rng.uniform(-0.10, 0.10) if k == len(rows) - 1 else 0.0
            rings.append(Vector((math.cos(a) * r * (1 + fold), math.sin(a) * r * (1 + fold), z + hem)))
            shades.append(scale_color(mix(ROBE_FADED, ROBE, 0.2 + 0.8 * t), 1 + 4.2 * fold))
    rings = [rings[k:k + n] for k in range(0, len(rings), n)]
    rings.append([Vector((p.x * 0.80, p.y * 0.80, p.z - 0.10)) for p in rings[-1]])
    geo.add(moved(loft(rings), m), mat="M_Cloth", weight="upper_arm_L")
    paint_last(geo, shades + [ROBE_WET] * n)
    geo.add(place(rock((0.255, 0.255, 0.275), seed=rng.randrange(99), subdivisions=2, roughness=0.12), ELBOW), STONE_DARK, "M_Stone",
            lambda p: rig.blend("lower_arm_L", "upper_arm_L", 0.5 + (p.z - ELBOW.z) * 3))


def forearm(geo, rng):
    bone = "lower_arm_L"
    m = limb_frame(ELBOW, WRIST)
    profile = [(0.02, 0.20), (0.12, 0.265), (0.27, 0.310), (0.45, 0.318), (0.64, 0.290), (0.80, 0.235)]
    verts, faces = loft([ring((0, 0, z), r, r * 0.95, n=20, power=2.3) for z, r in profile])
    shape = split(([m @ v + noise.noise_vector(v * 7) * 0.016 for v in verts], faces))
    geo.add(shape, STONE, "M_Stone", bone)
    skin = Surface(shape)

    def on(angle, z):
        a = math.radians(angle)
        d = m.to_3x3() @ Vector((math.cos(a), math.sin(a), 0))
        return skin.hit(m @ Vector((0, 0, z)) + d, -d)[0]

    for a0, z0, a1, z1, width in ((62, 0.05, 40, 0.46, 0.050), (15, 0.07, -22, 0.44, 0.042), (112, 0.07, 92, 0.44, 0.046), (-62, 0.09, -46, 0.42, 0.038)):
        line = [on(a0 + (a1 - a0) * t + 11 * (1 if i % 2 else -1), z0 + (z1 - z0) * t) for i, t in enumerate(k / 4 for k in range(5))]
        fissure(geo, skin, line, width, bone, fade=0.5, step=0.12)
        fissure(geo, skin, [line[2], on((a0 + a1) / 2 + 27, (z0 + z1) / 2 + 0.05), on((a0 + a1) / 2 + 38, (z0 + z1) / 2 + 0.02)], width * 0.65, bone, step=0.12)

    # The gauntlet: two flared cuffs over the wrist.
    for z0, z1, r0, r1 in ((0.36, 0.63, 0.325, 0.400), (0.56, 0.85, 0.345, 0.440)):
        def cuff(u, v, lift, z0=z0, z1=z1, r0=r0, r1=r1):
            a = TAU * u + 0.35
            r = r0 + (r1 - r0) * v + lift
            return m @ Vector((r * math.cos(a), r * 0.94 * math.sin(a), z0 + (z1 - z0) * v))
        lamellar(geo, cuff, 9, bone, rng, lap=0.016, capped=z0 < 0.5, ends=False)
    for a in (25, 85, 145, 265):
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)) * 0.94, 0))
        geo.add(place(sphere(0.040, 7, 4), m @ (d * 0.400 + Vector((0, 0, 0.665)))), BRONZE_WORN, "M_Steel", bone)


def digit(geo, points, width, weights, color=STONE):
    """A stone finger: one hewn block per joint."""
    for (a, b), bone in zip(zip(points, points[1:]), weights):
        a, b = Vector(a), Vector(b)
        z = (b - a).normalized()
        x = Vector((0, 1, 0)) - z * z.y
        x = x.normalized()
        m = Matrix((x, z.cross(x), z)).transposed().to_4x4()
        m.translation = (a + b) / 2
        block(geo, (width, width * 1.05, (b - a).length + width * 0.35), m, color, bone, width * 0.24)
        width *= 0.93


def fist(geo):
    """The sword hand, closed around a grip that runs along Y. Modelled on the left and mirrored."""
    grip, hand = right(GRIP), "hand_L"

    def at(x, y, z):
        return grip + Vector((x, y, z))

    block(geo, (0.185, 0.430, 0.360), Matrix.Translation(at(0.150, 0.0, 0.085)), STONE, hand, 0.055)
    block(geo, (0.065, 0.375, 0.290), Matrix.Translation(at(0.250, 0.0, 0.105)), LACQUER_WORN, hand, 0.026, "M_Steel")
    for y in (-0.157, -0.052, 0.052, 0.157):
        digit(geo, [at(0.170, y, -0.080), at(0.060, y, -0.140), at(-0.095, y, -0.105), at(-0.115, y, 0.035)], 0.102, [hand] * 3)
    digit(geo, [at(0.100, -0.232, 0.155), at(-0.060, -0.236, 0.130), at(-0.150, -0.150, 0.045)], 0.112, [hand] * 2)


def claw(geo):
    """The free hand, half open."""
    def at(x, y, z):
        return PALM + Vector((x, y, z))

    hand = "hand_L"
    block(geo, (0.185, 0.430, 0.360), Matrix.Translation(at(0.025, 0.0, 0.100)), STONE, hand, 0.055)
    block(geo, (0.065, 0.375, 0.290), Matrix.Translation(at(0.125, 0.0, 0.120)), LACQUER_WORN, hand, 0.026, "M_Steel")
    for y, reach in ((-0.160, 0.94), (-0.054, 1.0), (0.054, 0.97), (0.160, 0.86)):
        digit(geo, [at(0.035, y, -0.056), at(0.035, y * 1.06, -0.056 - 0.185 * reach), at(-0.040, y * 1.08, -0.056 - 0.340 * reach),
                at(-0.130, y * 1.08, -0.056 - 0.425 * reach)], 0.102, ["fingers_L", "claws_L", "claws_L"])
    digit(geo, [at(-0.025, -0.218, 0.112), at(-0.094, -0.306, -0.012), at(-0.150, -0.294, -0.144)], 0.112, ["thumb_L"] * 2)


def challengers(geo):
    """Blades and arrows of those who came before, broken off in his armour."""
    def lay(shape, frame, color, mat, bone):
        geo.add(moved(shape, frame), color, mat, bone)

    for point, out, twist, bone in (((1.22, -0.28, 3.17), (0.58, -0.36, 0.73), 20, "pauldron_L"), ((-1.02, 0.34, 3.18), (-0.34, 0.60, 0.72), 70, "pauldron_R"),
                                    ((0.30, 0.60, 2.62), (0.22, 0.80, 0.52), -30, "chest")):
        frame = Matrix.Translation(point) @ Vector(out).to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(math.radians(twist), 4,
                "Z") @ Matrix.Scale(1.2, 4)
        lay(loft([[Vector((x * 0.062, y * 0.020, z)) for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))] for z in (-0.12, 0.30)]), frame,
            lambda p: mix(STEEL_LOW, RUST, 0.55 + 0.9 * noise.noise(p * 14)), "M_Steel", bone)
        lay(loft([ring((0, 0, z), 0.110, 0.092, n=8) for z in (0.29, 0.325)]), frame, BRONZE, "M_Steel", bone)
        lay(tube([(0, 0, 0.32), (0, 0, 0.47), (0, 0, 0.64)], [0.036, 0.032, 0.040], n=6), frame,
                lambda p: mix(ROPE_DARK, ROBE_WET, 0.5 + 0.5 * math.sin(p.z * 70)), "M_Cloth", bone)
    for point, out, length, bone in (((1.50, 0.10, 2.92), (0.80, 0.24, 0.40), 0.52, "pauldron_L"), ((1.36, 0.30, 3.05), (0.60, 0.55, 0.52), 0.40, "pauldron_L"),
                                             ((-1.42, -0.16, 3.02), (-0.66, -0.30, 0.60), 0.46, "pauldron_R"),
                                             ((-0.34, 0.66, 2.44), (-0.20, 0.86, 0.36), 0.50, "chest")):
        frame = Matrix.Translation(point) @ Vector(out).to_track_quat("Z", "Y").to_matrix().to_4x4()
        lay(tube([(0, 0, -0.10), (0, 0, length)], 0.017, n=4), frame, ROPE_DARK, "M_Cloth", bone)
        for turned in (0, 90):
            vane = [Vector((x, 0, length - z)) for x, z in ((-0.052, 0.17), (0.052, 0.17), (0.052, 0.03), (-0.052, 0.03))]
            for face in ((0, 1, 2, 3), (3, 2, 1, 0)):
                geo.add(moved((vane, [face]), frame @ Matrix.Rotation(math.radians(turned), 4, "Z")), ROPE, "M_Cloth", bone, closed=False)


# --- Waist and legs -------------------------------------------------------------------

BELT = Vector((0, 0.075, 1.640))
KNOT = BELT + Vector((0.20, -0.695, -0.010))


def rope_end(x, length):
    """Centre line of a loose end of the belt: top, middle and tip of the tassel."""
    top = KNOT + Vector((x, -0.055, -0.07))
    return [top + Vector((x * 0.35 * t, -0.03 * t, -length * t)) for t in (0.0, 0.5, 1 + 0.2 / length)]


TAIL_LENGTHS = ((-0.075, 0.60), (0.095, 0.76))
TAILS = [rope_end(x, length) for x, length in TAIL_LENGTHS]


def belt(geo, rng):
    steps = 54
    path = [BELT + Vector((0.725 * math.cos(a), 0.615 * math.sin(a), 0.020 * math.sin(a))) for a in (TAU * i / steps for i in range(steps))]
    shape, tone = twisted_rope(path, 0.120, 40.0, n=9, closed=True)
    geo.add(shape, mat="M_Cloth", weight="hips")
    paint_last(geo, [scale_color(mix(ROPE_DARK, ROPE, t), rng.uniform(0.88, 1.08)) for t in tone])

    for (a, b, c), r in ((((-0.17, 0.05, 0.075), (0.0, -0.085, 0.02), (0.15, 0.05, -0.085)), 0.078),
            (((-0.15, 0.06, -0.08), (0.01, -0.11, 0.0), (0.17, 0.05, 0.08)), 0.074), (((0.0, 0.06, 0.13), (0.02, -0.15, 0.01), (-0.01, 0.05, -0.13)), 0.070)):
        shape, tone = twisted_rope([KNOT + p for p in curve([a, b, c])[::3]], r, 26.0, n=9)
        geo.add(shape, mat="M_Cloth", weight="hips")
        paint_last(geo, [mix(ROPE_DARK, ROPE, t) for t in tone])
    for i, ((x, length), (top, _, _)) in enumerate(zip(TAIL_LENGTHS, TAILS), 1):
        bones = (f"tail_{i}", f"tail_{i}_low")
        path = [top + Vector((x * 0.35 * t, -0.03 * t, -length * t)) for t in (k / 9 for k in range(10))]
        shape, tone = twisted_rope(path, [0.060] * 8 + [0.072, 0.050], 34.0, n=9)

        def hang(p, bones=bones, top=top, length=length):
            return rig.blend(*bones, 0.5 + ((top.z - p.z) / length - 0.5) * 2.5)

        geo.add(shape, mat="M_Cloth", weight=hang)
        paint_last(geo, [mix(ROPE_DARK, ROPE, t) for t in tone])
        end = path[-1]
        brush = [[end + Vector((math.cos(a) * r, math.sin(a) * r, z + (rng.uniform(-0.05, 0.05) if k == 3 else 0))) for a in (TAU * i / 9 for i in range(9))]
                 for k, (r, z) in enumerate(((0.046, 0.02), (0.070, -0.04), (0.082, -0.13), (0.088, -0.23)))]
        geo.add(loft(brush), mat="M_Cloth", weight=bones[1])
        paint_last(geo, [scale_color(ROPE, shade * (0.7 if i % 2 else 1.0)) for shade in (0.7, 1.05, 0.95, 0.7) for i in range(9)])


# Robe panels around the hips: angle from the front towards the left, length, and whether it hangs in front.
PANELS = [(0, 1.16, True), (46, 1.02, False), (90, 1.10, True), (135, 1.06, False), (180, 1.18, True), (225, 0.98, False), (270, 1.12, True),
        (314, 1.06, False)]


def panel_line(angle, s, length, out=0.0):
    """Centre line of the robe at an angle: s runs from the belt (0) to the hem (1)."""
    a = math.radians(angle)
    rx, ry = 0.66 + 0.36 * s ** 0.85 + out, 0.55 + 0.40 * s ** 0.85 + out
    return Vector((rx * math.sin(a), BELT.y - ry * math.cos(a), 1.66 - length * s))


def robe(geo, rng):
    columns, rows = 7, 6
    for i, (center, length, over) in enumerate(PANELS):
        spread = 27.5
        torn = [rng.uniform(-0.10, 0.16) for _ in range(columns + 1)]
        torn[rng.randrange(1, columns)] = 0.36
        torn[rng.randrange(1, columns)] = 0.24
        grid = []
        for r in range(rows + 1):
            row = []
            for c in range(columns + 1):
                s = r / rows * (1 - torn[c] * (r / rows) ** 2)
                fold = 0.050 * s ** 0.8 * math.cos((c / columns * 2 + i * 0.37) * TAU)
                row.append(panel_line(center + spread * (2 * c / columns - 1) * (1 + 0.05 * s), s, length, fold + (0.028 if over else 0.0)))
            grid.append(row)

        def outward(p):
            return Vector((p.x, (p.y - BELT.y) * 1.2, 0.30)).normalized()

        def hang(p, i=i, length=length):
            return rig.blend(f"robe_{i}", f"robe_{i}_low", 0.5 + ((1.66 - p.z) / length - 0.5) * 3.0)

        geo.add(shell(grid, 0.022, outward), mat="M_Cloth", weight=hang)
        shades = []
        for r in range(rows + 1):
            for c in range(columns + 1):
                s = r / rows
                fold = math.cos((c / columns * 2 + i * 0.37) * TAU)
                tint = mix(ROBE_FADED, ROBE, s * 1.6) if s < 0.55 else mix(ROBE, ROBE_WET, (s - 0.55) * 2.0)
                shades.append(scale_color(tint, 1.0 + 0.30 * fold))
        paint_last(geo, shades + [scale_color(c, 0.45) for c in shades])


def tassets(geo, rng):
    """Short lamellar flaps hanging from the belt over the robe."""
    for center in (24, -24, 68, -68, 113, -113, 158, -158):
        for k in range(2):
            def surface(u, v, lift, k=k, center=center):
                s = 0.045 + 0.205 * (k + v)
                a = center + 19.5 * (2 * u - 1) * (1 - 0.05 * k)
                return panel_line(a, s, 1.1, 0.075 + 0.030 * v + lift)
            nearest = min(range(len(PANELS)), key=lambda i: abs((PANELS[i][0] - center + 180) % 360 - 180))
            lamellar(geo, surface, 4, f"robe_{nearest}", rng, lap=0.016, thick=0.028)
            if k:
                lacing(geo, surface, 4, f"robe_{nearest}")


def leg(geo):
    thigh = limb_frame(THIGH, KNEE)
    geo.add(moved(loft([ring((0, 0, z), r, n=12) for z, r in ((-0.10, 0.25), (0.10, 0.275), (0.35, 0.255), (0.60, 0.22), (0.72, 0.18))]), thigh),
            ROBE_WET, "M_Cloth", lambda p: rig.blend("shin_L", "thigh_L", 0.5 + (p.z - KNEE.z) * 5))
    shin = limb_frame(KNEE, ANKLE)
    n = 16

    def shaft(z, r, ridge):
        # A keel down the front of the shin.
        return [Vector((math.cos(a) * r, math.sin(a) * r * (1 + ridge * max(0.0, math.sin(a)) ** 6), z)) for a in (TAU * i / n for i in range(n))]

    greave = [(-0.02, 0.22, 0.1), (0.03, 0.255, 0.2), (0.05, 0.245, 0.2), (0.20, 0.250, 0.22), (0.38, 0.225, 0.2), (0.50, 0.220, 0.16), (0.52, 0.245, 0.16),
            (0.58, 0.260, 0.14), (0.60, 0.22, 0.1)]
    geo.add(moved(loft([shaft(*row) for row in greave]), shin), mat="M_Steel", weight="shin_L")
    paint_last(geo, [c for c in (BRONZE, BRONZE_WORN, LACQUER_WORN, LACQUER_WORN, LACQUER, LACQUER, BRONZE, BRONZE_WORN, BRONZE) for _ in range(n)])
    cop = [Vector((math.cos(TAU * i / 6 + math.pi / 6), 0, math.sin(TAU * i / 6 + math.pi / 6))) for i in range(6)]
    front = KNEE + Vector((0.01, -0.13, 0.02))
    geo.add(loft([[front + Vector((p.x * r, -y, p.z * r * 1.1)) for p in cop] for r,
            y in ((0.19, 0.0), (0.205, 0.045), (0.165, 0.085), (0.155, 0.075), (0.06, 0.125))]), mat="M_Steel",
            weight={"shin_L": 0.5, "thigh_L": 0.5})
    paint_last(geo, [c for c in (BRONZE, BRONZE_WORN, BRONZE_WORN, LACQUER_WORN, LACQUER_WORN) for _ in range(6)])

    turn = Matrix.Translation((ANKLE.x, 0, 0)) @ Matrix.Rotation(math.radians(8), 4, "Z")
    sole = [(-0.155, 0.26), (-0.185, 0.05), (-0.195, -0.20), (-0.15, -0.36), (0.15, -0.36), (0.205, -0.18), (0.185, 0.06), (0.15, 0.26)]
    rows = [(0.0, 0.96), (0.03, 1.0), (0.12, 1.0), (0.16, 0.93)]
    geo.add(moved(loft([[Vector((x * k, y * k, z)) for x, y in sole] for z, k in rows]), turn), STONE_DARK, "M_Stone", "foot_L")
    geo.add(moved(loft([ring((0, y, z), rx, ry, n=14, power=2.6) for y, z, rx,
            ry in ((-0.02, 0.13, 0.175, 0.24), (0.0, 0.20, 0.17, 0.21), (0.04, 0.27, 0.155, 0.165), (0.06, 0.34, 0.13, 0.13))]), turn), STONE, "M_Stone",
            "foot_L")
    for x, w, y in ((-0.108, 0.115, -0.345), (0.012, 0.115, -0.375), (0.125, 0.105, -0.330)):
        block(geo, (w, 0.21, 0.135), turn @ trs((x, y, 0.100), (6, 0, -x * 60)), STONE, "foot_L", 0.032)


# --- Odachi -----------------------------------------------------------------------------

def odachi(geo):
    """Three metres of chipped steel, modelled along +Z like the flying blades and then laid in the fist."""
    sword = Geo()
    notches = [(0.66, 0.040), (0.98, 0.066), (1.10, 0.028), (1.50, 0.050), (1.83, 0.036), (2.02, 0.070)]

    def along(z):
        return (z - BLADE_BASE) / (BLADE_TIP - BLADE_BASE)

    def edge(z):
        t = along(z)
        return 0.125 + 0.03 * t - 0.20 * t * t

    def spine(z):
        return -0.105 - 0.14 * along(z) ** 2

    spans, z = [], BLADE_BASE
    for at, deep in notches:
        spans.append(cut([(edge(z), z), (edge((z + at) / 2), (z + at) / 2), (edge(at) - 0.002, at)], 0.070))
        spans.append(cut([(edge(at) - 0.002, at), (edge(at) - deep, at + deep * 0.7)], 0.036))
        z = at + deep * 1.9
        spans.append(cut([(edge(at) - deep, at + deep * 0.7), (edge(z), z)], 0.036))
    spans.append(cut([(edge(z), z), (edge(2.24), 2.24), (-0.110, 2.41), (spine(BLADE_TIP), BLADE_TIP)], 0.070))
    spans.append(blunt([(spine(h), h) for h in (BLADE_TIP, 2.2, 1.8, 1.4, 1.0, 0.6, BLADE_BASE)], STEEL_HIGH, 0.028, 0.6))
    spans.append(blunt([(spine(BLADE_BASE), BLADE_BASE), (edge(BLADE_BASE), BLADE_BASE)], STEEL_HIGH, 0.014, 0.6))

    def paint(p):
        streak = noise.noise(Vector((p.x * 22, 0.3, p.z * 3.2)))
        rust = max(0.0, noise.noise(Vector((p.x * 8 + 4, 1.7, p.z * 4)))) * 0.9
        return mix(scale_color(mix(STEEL_LOW, STEEL_HIGH, 0.35 + 0.25 * along(p.z)), 1 + 0.35 * streak), RUST, rust)

    plate(sword, spans, lambda x, z: 0.038 - 0.010 * along(z), paint, honed=True, grid=0.14)
    # Hexagonal guard, collar, bound grip and cap.
    guard = [[Vector((p.x, p.y * 0.72, z)) for p in hex_ring(0.255 * k, z, 24)] for z,
            k in ((GUARD_AT - 0.026, 0.94), (GUARD_AT - 0.014, 1.0), (GUARD_AT + 0.014, 1.0), (GUARD_AT + 0.026, 0.94))]
    sword.add(loft(guard), lambda p: mix(BRONZE, BRONZE_WORN, math.hypot(p.x, p.y) * 3.4), "M_Steel")
    sword.add(loft([ring((0.008, 0, z), rx, ry, n=12, power=3) for z, rx, ry in ((0.22, 0.138, 0.062), (0.325, 0.136, 0.056), (0.340, 0.126, 0.048))]),
            BRONZE_WORN, "M_Steel")
    rows, n = 18, 10
    rings = []
    for k in range(rows + 1):
        rings.append([p * (1.07 if (i + k) % 2 else 0.95) + Vector((0, 0, 0.19 - 0.74 * k / rows)) for i, p in enumerate(ring((0, 0, 0), 0.074, 0.062, n=n))])
    sword.add(loft(rings), mat="M_Cloth")
    paint_last(sword, [ROPE_DARK if (i + k) % 2 == 0 else ROPE for k in range(rows + 1) for i in range(n)])
    sword.add(loft([ring((0, 0, z), r, r * 0.86, n=12) for z, r in ((-0.535, 0.078), (-0.550, 0.092), (-0.610, 0.094), (-0.640, 0.070))]), BRONZE_WORN,
            "M_Steel")
    sword.weights = [{"weapon": 1.0} for _ in sword.verts]
    lay = Matrix(((0, 1, 0), (0, 0, -1), (-1, 0, 0))).to_4x4()
    lay.translation = GRIP
    geo.merge(sword, lay)


# --- Weathering ------------------------------------------------------------------------------

def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def weather(geo):
    """Paints wear by shape: pale edges, stained hollows, moss on ledges, algae near the water."""
    count = len(geo.verts)
    normals = [Vector() for _ in range(count)]
    links = [set() for _ in range(count)]
    material = [None] * count
    for face, mat in zip(geo.faces, geo.mats):
        pts = [geo.verts[i] for i in face]
        normal = Vector()
        for a, b in zip(pts, pts[1:] + pts[:1]):
            normal += a.cross(b)
        for i, j in zip(face, face[1:] + face[:1]):
            normals[i] += normal
            links[i].add(j)
            links[j].add(i)
            material[i] = mat
    fires = [p for p, mat in zip(geo.verts, material) if mat == "M_Glow"]
    heat = KDTree(len(fires))
    for i, p in enumerate(fires):
        heat.insert(p, i)
    heat.balance()
    for i, p in enumerate(geo.verts):
        mat = material[i]
        if mat in (None, "M_Glow"):
            continue
        n = normals[i].normalized()
        bend = sum(n.dot((p - geo.verts[j]).normalized()) for j in links[i] if (p - geo.verts[j]).length > 1e-6) / max(1, len(links[i]))
        c = geo.colors[i]
        broad, fine = noise.noise(p * 1.7 + Vector((3, 1, 4))), noise.noise(p * 7.0)
        if mat == "M_Stone":
            c = scale_color(c, 1 + 0.20 * broad + 0.14 * fine)
            c = mix(c, STONE_PALE, 0.65 * smoothstep(0.10, 0.42, bend))
            c = scale_color(c, 1 - 0.55 * smoothstep(0.03, 0.30, -bend))
            streak = noise.noise(Vector((p.x * 6, p.y * 6, p.z * 0.9)))
            c = scale_color(c, 1 - 0.42 * smoothstep(0.05, 0.45, streak) * (1 - 0.7 * abs(n.z)))
            ledge = smoothstep(0.45, 0.85, n.z) * smoothstep(-0.05, 0.30, broad + 0.5 * fine)
            algae = 0.75 * smoothstep(0.75, 0.10, p.z) * smoothstep(-0.4, 0.3, fine)
            c = mix(c, mix(MOSS_DARK, MOSS, 0.5 + 0.5 * fine), min(0.9, 0.85 * ledge + algae))
            c = mix(c, SCORCH, 0.8 * smoothstep(0.13, 0.03, heat.find(p)[2]))
        elif mat in ("M_Steel", "M_Skin"):
            c = scale_color(c, 1 + 0.55 * smoothstep(0.08, 0.35, bend) + 0.12 * fine)
            c = mix(c, VERDIGRIS, 0.5 * smoothstep(0.18, 0.45, broad + 0.4 * fine) * (0.4 + 0.6 * smoothstep(2.6, 0.4, p.z)))
        elif mat == "M_Cloth":
            c = scale_color(c, 1 + 0.16 * broad + 0.10 * fine)
            c = mix(c, MOSS_DARK, 0.45 * smoothstep(0.85, 0.35, p.z) * smoothstep(-0.2, 0.4, broad))
        geo.colors[i] = c


# --- Assembly --------------------------------------------------------------------------------

def body():
    rng = random.Random(41)
    geo = Geo()
    lantern(geo, rng)
    seals(geo, rng)
    collar(geo)
    chest(geo, rng)
    girdle(geo, rng)
    belt(geo, rng)
    robe(geo, rng)
    tassets(geo, rng)
    for mirror, hand in ((False, claw), (True, fist)):
        side = Geo()
        pauldron(side, rng)
        sleeve(side, rng)
        forearm(side, rng)
        hand(side)
        leg(side)
        geo.merge(side.mirrored() if mirror else side)
    challengers(geo)
    odachi(geo)
    weather(geo)
    return geo


def skeleton():
    def pair(name, parent, head, tail):
        up = parent[:-2] if parent.endswith("_L") else None
        return [(f"{name}_L", parent, head, tail), (f"{name}_R", f"{up}_R" if up else parent, right(head), right(tail))]

    up = Vector((0, 0, 0.12))
    bones = [("root", None, Vector((0, 0, 0)), Vector((0, 0, 0.4))), ("hips", "root", HIPS, SPINE), ("spine", "hips", SPINE, CHEST),
             ("chest", "spine", CHEST, NECK),
             ("neck", "chest", NECK, HEAD), ("head", "neck", HEAD, HEAD + Vector((0, 0, 1.2))), ("flame", "head", LANTERN - Vector((0, 0, 0.24)), LANTERN + up),
             ("socket_core", "chest", CORE, CORE + up), ("socket_lantern", "head", LANTERN, LANTERN + up)]
    bones += [(name, "head", seal_top(name), seal_top(name) - Vector((0, 0, SEALS[name][2]))) for name in SEALS]
    bones += pair("pauldron", "chest", SODE_HOOK, Vector((1.45, 0.0, 2.70)))
    bones += pair("upper_arm", "chest", SHOULDER, ELBOW)
    bones += pair("lower_arm", "upper_arm_L", ELBOW, WRIST)
    bones += pair("hand", "lower_arm_L", WRIST, PALM)
    bones += pair("thigh", "hips", THIGH, KNEE)
    bones += pair("shin", "thigh_L", KNEE, ANKLE)
    bones += pair("foot", "shin_L", ANKLE, TOE)
    knuckles, second = PALM + Vector((0.035, 0, -0.056)), PALM + Vector((0.035, 0, -0.241))
    bones += [("fingers_L", "hand_L", knuckles, second), ("claws_L", "fingers_L", second, second + Vector((-0.16, 0, -0.24))),
              ("thumb_L", "hand_L", PALM + Vector((-0.025, -0.218, 0.112)), PALM + Vector((-0.150, -0.294, -0.144)))]
    # The edge of the blade faces down, so distances from the grip to the edge are drops.
    base, tip = GRIP + Vector((0, -BLADE_BASE, -0.125)), GRIP + Vector((0, -BLADE_TIP, 0.245))
    bones += [("weapon", "hand_R", GRIP, GRIP + Vector((0, -0.5, 0))),
              ("socket_blade_base", "weapon", base, base + up), ("socket_blade_tip", "weapon", tip, tip + up)]
    for i, (angle, length, _) in enumerate(PANELS):
        top, knee, hem = (panel_line(angle, s, length) for s in (0.0, 0.5, 1.0))
        bones += [(f"robe_{i}", "hips", top, knee), (f"robe_{i}_low", f"robe_{i}", knee, hem)]
    for i, (top, half, end) in enumerate(TAILS, 1):
        bones += [(f"tail_{i}", "hips", top, half), (f"tail_{i}_low", f"tail_{i}", half, end)]
    return bones


# --- Posing ----------------------------------------------------------------------------------

# He is posed by what a body does, not bone by bone. Angles are degrees in the character's own axes.
#   rise           height of the whole body
#   hips           offset x y z, then lean, tilt, turn
#   torso          lean, tilt, turn of the chest from the hips
#   look           pitch, roll, yaw of the lantern, whatever the torso does
#   arm_L, arm_R   the hand, from its shoulder, in the axes of the chest
#   elbow_L, _R    the side the elbow points to
#   blade          direction from straight ahead towards his left, height, and roll: at 90 the edge leads a cut from right to left
#   palm           turn of the forearm, then bend of the wrist (x, y)
#   curl           how far the free hand is closed
#   foot_L, _R     the ankle over the ground x y, lift, pitch (heel up), yaw
#   plant          where the fist and the tip of a planted sword are, and how firmly (0..1)
#   flame          size of the fire in the lantern
STANCE = {
    "rise": (0.0,),
    "hips": (0.0, 0.02, -0.24, 6.0, 0.0, -14.0),
    "torso": (13.0, 0.0, -4.0),
    "look": (-15.0, 0.0, 0.0),
    "arm_L": (0.56, -0.62, -1.04),
    "arm_R": (-0.42, -0.34, -1.16),
    "elbow_L": (0.8, 0.7, -0.2),
    "elbow_R": (-0.8, 0.8, -0.2),
    "blade": (-28.0, -19.0, 52.0),
    "palm": (0.0, 0.0, 0.0),
    "curl": (16.0,),
    "foot_L": (0.66, -0.30, 0.0, 0.0, 14.0),
    "foot_R": (-0.70, 0.36, 0.0, 0.0, -32.0),
    "plant": (-1.30, -0.95, 2.10, -1.22, -1.34, -0.30, 0.0),
    "flame": (1.0,),
}
WRIST_LIMIT = 55.0
SOLE_TOE = Vector((0.0, -0.50, -0.20))
SOLE_HEEL = Vector((0.0, 0.25, -0.20))


def pose(base, **changes):
    return {**base, **changes}


def turn(x=0.0, y=0.0, z=0.0):
    """A rotation written the way lib.rig reads it."""
    return Euler((math.radians(x), math.radians(y), math.radians(z)), "XYZ").to_matrix()


def angles(m):
    return tuple(math.degrees(a) for a in m.to_euler("XYZ"))


def between(a, b):
    return a.rotation_difference(b).to_matrix()


def share(m, part):
    """The same rotation, part of the way."""
    return Quaternion().slerp(m.to_quaternion(), part).to_matrix()


def framed(z, hinge):
    return Matrix((hinge, z.cross(hinge), z)).transposed()


class Limb:
    """Two bones and the hinge between them, solved for where the far end should be."""

    def __init__(self, a, b, c):
        self.upper, self.lower = (b - a).length, (c - b).length
        axis = (c - a).normalized()
        out = b - a
        hinge = axis.cross((out - axis * out.dot(axis)).normalized())
        self.rest = framed((b - a).normalized(), hinge).transposed(), framed((c - b).normalized(), hinge).transposed()

    def solve(self, a, c, pole):
        """Rotations of both bones, and where the hinge and the far end come to lie."""
        reach = c - a
        far = min(reach.length, (self.upper + self.lower) * 0.998)
        axis = reach.normalized()
        out = (pole - axis * pole.dot(axis)).normalized()
        along = (self.upper ** 2 + far ** 2 - self.lower ** 2) / (2 * far)
        b = a + axis * along + out * math.sqrt(max(0.0, self.upper ** 2 - along ** 2))
        c = a + axis * far
        hinge = axis.cross(out)
        return framed((b - a).normalized(), hinge) @ self.rest[0], framed((c - b).normalized(), hinge) @ self.rest[1], b, c


ARMS = {"L": Limb(SHOULDER, ELBOW, WRIST), "R": Limb(right(SHOULDER), right(ELBOW), right(WRIST))}
LEGS = {"L": Limb(THIGH, KNEE, ANKLE), "R": Limb(right(THIGH), right(KNEE), right(ANKLE))}


def on_side(v, side):
    return v if side == "L" else right(v)


def blade_frame(azimuth, height, roll):
    """Rotation that brings the resting sword into a direction with its edge rolled."""
    a, h, r = (math.radians(x) for x in (azimuth, height, roll))
    along = Vector((math.cos(h) * math.sin(a), -math.cos(h) * math.cos(a), math.sin(h)))
    down = Vector((math.sin(h) * math.sin(a), -math.sin(h) * math.cos(a), -math.cos(h)))
    left = Vector((math.cos(a), math.sin(a), 0.0))
    edge = down * math.cos(r) + left * math.sin(r)
    return Matrix((along.cross(edge), -along, -edge)).transposed()


def twist_about(m, axis):
    """The part of a rotation that spins about an axis."""
    q = m.to_quaternion()
    q = Quaternion((q.w, *(axis * Vector((q.x, q.y, q.z)).dot(axis))))
    return q.normalized().to_matrix() if q.magnitude > 1e-6 else Matrix.Identity(3)


class Figure:
    """One moment of a performance: the rotation of every bone, and where the lower body is."""

    def __init__(self, p):
        self.bones = {"root": {"loc": (0.0, 0.0, p["rise"][0])}, "flame": {"scale": p["flame"] * 3}}
        self.legs = []
        self.hips = HIPS + Vector(p["hips"][:3])
        self.hips_turn = turn(*p["hips"][3:])
        self.bones["hips"] = {"loc": p["hips"][:3], "rot": p["hips"][3:]}
        lean = Vector(p["torso"])
        spine, chest = turn(*lean * 0.45), turn(*lean * 0.55)
        at_spine = self.hips + self.hips_turn @ (SPINE - HIPS)
        spine_turn = self.hips_turn @ spine
        self.chest = at_spine + spine_turn @ (CHEST - SPINE)
        self.chest_turn = spine_turn @ chest
        gaze = turn(*p["look"])
        look = self.chest_turn.transposed() @ gaze
        neck = share(look, 0.4)
        self.set("spine", spine)
        self.set("chest", chest)
        self.set("neck", neck)
        self.set("head", neck.transposed() @ look)
        for name, (angle, _, _) in SEALS.items():
            # Paper hangs straight down, a little away from the throat.
            down = Vector((0, 0, -1))
            self.set(name, gaze.transposed() @ turn(z=p["look"][2]) @ between(down, (down + ahead(angle) * 0.20).normalized()))
        self.sword_arm(p)
        self.free_arm(p)
        self.leg("L", p["foot_L"])
        self.leg("R", p["foot_R"])

    def set(self, bone, m, **more):
        self.bones[bone] = {"rot": angles(m), **more}

    def shoulder(self, side, hand):
        """The joint rides up as the arm is raised."""
        lift = Vector((0.0, 0.0, 0.16 * smoothstep(-0.3, 0.9, hand.normalized().z)))
        return self.chest + self.chest_turn @ (on_side(SHOULDER, side) - CHEST + lift), lift

    def finish_arm(self, side, upper, lower, lift):
        shoulder = self.chest_turn.transposed() @ upper
        self.set(f"upper_arm_{side}", shoulder, loc=tuple(lift))
        self.set(f"lower_arm_{side}", upper.transposed() @ lower)
        # The shoulder plates ride on the arm, but only so far.
        rest = on_side(ELBOW - SHOULDER, side).normalized()
        swing = rest.rotation_difference(shoulder @ rest)
        axis, angle = swing.to_axis_angle()
        self.bones[f"pauldron_{side}"] = {"rot": angles(Matrix.Rotation(min(0.40 * angle, math.radians(34)), 3, axis)), "loc": tuple(lift * 0.7)}

    def sword_arm(self, p):
        hand = Vector(p["arm_R"])
        a, lift = self.shoulder("R", hand)
        fist, sword = a + self.chest_turn @ hand, blade_frame(*p["blade"])
        planted = p["plant"][6]
        if planted > 0:
            fist = fist.lerp(Vector(p["plant"][:3]), planted)
            sword = share(between(sword @ Vector((0, -1, 0)), (Vector(p["plant"][3:6]) - fist).normalized()), planted) @ sword
        pole, wrist = self.chest_turn @ Vector(p["elbow_R"]), right(WRIST)
        axis = right(WRIST - ELBOW).normalized()
        limit = math.radians(WRIST_LIMIT)
        grasp = sword
        for _ in range(5):
            upper, lower, _, end = ARMS["R"].solve(a, fist - grasp @ (GRIP - wrist), pole)
            bend = lower.transposed() @ sword
            spin = twist_about(bend, axis)
            lower = lower @ spin
            bend = spin.transposed() @ bend
            angle = bend.to_quaternion().angle
            held = share(bend, min(1.0, limit / max(angle, 1e-6)))
            grasp = lower @ held
        self.finish_arm("R", upper, lower, lift)
        self.set("hand_R", held)
        self.set("weapon", held.transposed() @ bend)
        self.wrist_bend = math.degrees(angle)
        self.fist, self.sword = end + grasp @ (GRIP - wrist), sword

    def free_arm(self, p):
        hand = Vector(p["arm_L"])
        a, lift = self.shoulder("L", hand)
        palm, pole = a + self.chest_turn @ hand, self.chest_turn @ Vector(p["elbow_L"])
        spin = Matrix.Rotation(math.radians(p["palm"][0]), 3, (WRIST - ELBOW).normalized())
        wrist = turn(p["palm"][1], p["palm"][2])
        lower = self.chest_turn
        for _ in range(5):
            upper, lower, _, end = ARMS["L"].solve(a, palm - lower @ (PALM - WRIST), pole)
            lower = lower @ spin @ wrist
        self.finish_arm("L", upper, lower @ wrist.transposed(), lift)
        self.set("hand_L", wrist)
        self.palm = end + lower @ (PALM - WRIST)
        curl = p["curl"][0]
        self.set("fingers_L", turn(0, curl))
        self.set("claws_L", turn(0, curl * 0.9))
        self.set("thumb_L", turn(-0.25 * curl, 0.5 * curl))

    def leg(self, side, foot):
        x, y, lift, pitch, yaw = foot
        heading = turn(z=yaw)
        pivot = SOLE_TOE if pitch >= 0 else SOLE_HEEL
        ground = Vector((x, y, lift)) + heading @ Vector((0, pivot.y, 0))
        stand = heading @ turn(x=pitch)
        ankle = ground - stand @ pivot
        hip = self.hips + self.hips_turn @ (on_side(THIGH, side) - HIPS)
        pole = heading @ Vector((0.16 if side == "L" else -0.16, -1.0, 0.0))
        upper, lower, knee, end = LEGS[side].solve(hip, ankle, pole)
        self.set(f"thigh_{side}", self.hips_turn.transposed() @ upper)
        self.set(f"shin_{side}", upper.transposed() @ lower)
        self.set(f"foot_{side}", lower.transposed() @ stand)
        self.legs.append((hip, knee, end))
        self.stretch = max(getattr(self, "stretch", 0.0), (ankle - end).length)


# --- Cloth -------------------------------------------------------------------------------------

def bent(a, b, limit):
    """Direction b, brought back to within an angle of direction a."""
    swing = a.rotation_difference(b)
    return b if swing.angle <= limit else Quaternion(swing.axis, limit) @ a


class Strand:
    """A robe panel or a rope end: two weights on a string that hangs from the hips."""

    BEND = math.radians(48)
    FASTEST = 6.0

    def __init__(self, bones, line, stiff, girth, cone):
        """girth scales the legs it lies on; cone is how far from its rest direction it may swing."""
        self.bones, self.line, self.stiff, self.girth, self.cone = bones, line, stiff, girth, math.radians(cone)
        self.lengths = [(b - a).length for a, b in zip(line, line[1:])]
        top = line[0] - Vector((0, BELT.y, 0))
        self.out = Vector((top.x, top.y, 0)).normalized()
        self.points = None

    def place(self, figure, height):
        self.ends = [figure.hips + figure.hips_turn @ (p - HIPS) + height for p in self.line]
        self.way = figure.hips_turn @ self.out

    def begin(self):
        self.points = [p.copy() for p in self.ends[1:]]
        self.speeds = [Vector(), Vector()]
        self.last, self.top = self.ends, self.ends[0]

    def step(self, dt, part, legs, floor, wind):
        goals = [a.lerp(b, part) for a, b in zip(self.last, self.ends)]
        side = Vector((-self.way.y, self.way.x, 0))
        carried = goals[0] - self.top
        self.top = goals[0]
        before = [p.copy() for p in self.points]
        for i, p in enumerate(self.points):
            off = goals[i + 1] - p
            pull = off * self.stiff[i] + side * off.dot(side) * 40.0 + (wind - self.speeds[i]) * 3.2
            self.speeds[i] += (pull + Vector((0, 0, -9.8))) * dt
            p += self.speeds[i] * dt
        for _ in range(2):
            for i, p in enumerate(self.points):
                for (a, b), radius in legs:
                    self.clear(p, a, b, radius * self.girth)
                p.z = max(p.z, floor)
                # Whatever pushes it, cloth is only so quick to give way.
                step = p - before[i] - carried
                self.points[i] = before[i] + carried + step * min(1.0, self.FASTEST * dt / max(step.length, 1e-9))
            self.tie(goals)
        self.speeds = [(p - was) / dt for p, was in zip(self.points, before)]

    def tie(self, goals):
        """Brings the weights back to the length of the string, and the string to how far it can bend."""
        top, along, limit = goals[0], (goals[1] - goals[0]).normalized(), self.cone
        for i, p in enumerate(self.points):
            aim = bent(along, (p - top).normalized(), limit)
            self.points[i] = top + aim * self.lengths[i]
            top, along, limit = self.points[i], aim, self.BEND

    def clear(self, p, a, b, radius):
        """Lifts a weight off the limb a-b: outwards from an upright leg, upwards from a level one."""
        limb = b - a
        way = self.way + Vector((0, 0, 0.6))
        way = (way - limb * way.dot(limb) / limb.length_squared).normalized()
        d = p - (a + limb * min(1.0, max(0.0, (p - a).dot(limb) / limb.length_squared)))
        out = d.dot(way)
        # The limb counts as a ridge that falls away to both sides, so cloth slides onto it without a jump.
        push = radius - 4.0 * (d - way * out).length_squared - out
        if push > 0:
            p += way * push

    def hang(self, figure):
        """Rotations that lay the two bones along the string."""
        out, parent, top, rest = {}, figure.hips_turn, self.ends[0], self.line
        for i, bone in enumerate(self.bones):
            along = parent @ (rest[i + 1] - rest[i])
            whole = between(along, self.points[i] - top) @ parent
            out[bone] = {"rot": angles(parent.transposed() @ whole)}
            parent, top = whole, self.points[i]
        return out


class Drape:
    """Everything that hangs from him and follows late: robe, rope ends, shoulder plates and paper."""

    STEPS = 4

    def __init__(self):
        self.strands = [Strand((f"robe_{i}", f"robe_{i}_low"), [panel_line(angle, s, length) for s in (0.0, 0.5, 1.0)], (26.0, 11.0), 1.0, 80)
                        for i, (angle, length, _) in enumerate(PANELS)]
        self.strands += [Strand((f"tail_{i}", f"tail_{i}_low"), line, (18.0, 8.0), 0.72, 42) for i, line in enumerate(TAILS, 1)]
        # Stiffness and drag of whatever swings on a hinge, then its angle and speed.
        self.springs = {**{f"pauldron_{side}": (340.0, 17.0) for side in "LR"}, **{name: (90.0, 7.0) for name in SEALS}}
        self.swings = {}
        self.legs = None

    def follow(self, figure, height, wind):
        """Moves on by one frame and adds what hangs to the figure."""
        up = Vector((0, 0, height))
        legs = [[p + up for p in leg] for leg in figure.legs]
        for strand in self.strands:
            strand.place(figure, up)
            if strand.points is None:
                strand.begin()
        last, floor = self.legs or legs, 0.03
        dt = 1 / FPS / self.STEPS
        for k in range(1, self.STEPS + 1):
            part = k / self.STEPS
            limbs = []
            for old, new in zip(last, legs):
                hip, knee, ankle = (a.lerp(b, part) for a, b in zip(old, new))
                limbs += [((hip, knee), 0.34), ((knee, ankle), 0.30)]
            for strand in self.strands:
                strand.step(dt, part, limbs, floor, wind)
        self.legs = legs
        for strand in self.strands:
            strand.last = strand.ends
            figure.bones.update(strand.hang(figure))
        for bone, (stiff, drag) in self.springs.items():
            goal = Vector(figure.bones[bone]["rot"])
            now, speed = self.swings.get(bone, (goal, Vector()))
            for _ in range(self.STEPS):
                speed = speed + ((goal - now) * stiff - speed * drag) * dt
                now = now + speed * dt
            self.swings[bone] = now, speed
            figure.bones[bone]["rot"] = tuple(now)


# --- Performance ----------------------------------------------------------------------------------

class Take:
    """A clip told as a few keys per control. Every control flows through its own keys
    and comes to rest at the first, the last and wherever it turns back. A key marked
    `hit` is run into at full speed and stops dead."""

    def __init__(self, name, seconds, base, loop=False, wind=(0, 0, 0), leap=0.0, after=None):
        """leap is how high the game lifts him meanwhile; after is the take that always comes before."""
        self.name, self.seconds, self.loop, self.after = name, seconds, loop, after
        self.wind, self.leap = Vector(wind), leap
        self.tracks = {control: [(0.0, value, False)] for control, value in base.items()}
        self.layers = []

    def at(self, time, hit=False, **controls):
        for control, value in controls.items():
            self.tracks[control].append((time, tuple(value) if isinstance(value, (tuple, list)) else (value,), hit))
        return self

    def layer(self, function):
        """Adds small motion on top: function(time) gives offsets per control."""
        self.layers.append(function)
        return self

    def sample(self, time):
        now = {control: flow(track, time) for control, track in self.tracks.items()}
        for function in self.layers:
            for control, offset in function(time).items():
                offset = offset if isinstance(offset, tuple) else (offset,)
                now[control] = tuple(a + b for a, b in zip_longest(now[control], offset, fillvalue=0.0))
        return now

    def height(self, time):
        """How high the game lifts him while this clip plays."""
        part = min(1.0, time / self.seconds)
        return self.leap * 4 * part * (1 - part)


def flow(track, time):
    if len(track) == 1 or time <= 0:
        return track[0][1]
    if time >= track[-1][0]:
        return track[-1][1]
    i = next(k for k in range(len(track) - 1) if time < track[k + 1][0])
    (t0, a, _), (t1, b, _) = track[i], track[i + 1]
    span, u = t1 - t0, (time - t0) / (t1 - t0)
    out = []
    for c in range(len(a)):
        m0, m1 = tangent(track, i, c, False) * span, tangent(track, i + 1, c, True) * span
        d = b[c] - a[c]
        out.append(a[c] + u * (m0 + u * ((3 * d - 2 * m0 - m1) + u * (m0 + m1 - 2 * d))))
    return tuple(out)


def tangent(track, i, c, arriving):
    """Slope at a key: none where the motion turns back, so nothing overshoots its keys."""
    time, _, hit = track[i]

    def slope(a, b):
        return (b[1][c] - a[1][c]) / (b[0] - a[0])

    if hit:
        return slope(track[i - 1], track[i]) * 1.9 if arriving else 0.0
    if i == 0 or i == len(track) - 1:
        return 0.0
    before, after = slope(track[i - 1], track[i]), slope(track[i], track[i + 1])
    if before * after <= 0:
        return 0.0
    h0, h1 = time - track[i - 1][0], track[i + 1][0] - time
    return 3 * (h0 + h1) / ((2 * h1 + h0) / before + (h1 + 2 * h0) / after)


def play(take, drape):
    """The frames of a take, with cloth that carries on from whatever was played before."""
    count = round(take.seconds * FPS)
    for k in range(count if take.loop else count + 1):
        time = k / FPS
        now = take.sample(time)
        figure = Figure(now)
        drape.follow(figure, take.height(time) + now["rise"][0], take.wind)
        yield time, figure


def prepare(take, drape):
    """Leaves the cloth the way it is when a take begins."""
    if take.after:
        prepare(take.after, drape)
        for _ in play(take.after, drape):
            pass
        return
    now = take.sample(0.0)
    for _ in range(FPS):
        drape.follow(Figure(now), now["rise"][0], take.wind)


def frames(take):
    """Every frame of a take as (time, figure). The last frame of a loop is its first."""
    drape = Drape()
    prepare(take, drape)
    if not take.loop:
        yield from play(take, drape)
        return
    laps = [list(play(take, drape)) for _ in range(4)]
    for (time, figure), (_, earlier) in zip(laps[-1], laps[-2]):
        # Cloth never comes round exactly: end on the lap before, which did lead into this one.
        merge = smoothstep(0.55, 1.0, time / take.seconds)
        for bone, held in figure.bones.items():
            if merge > 0 and "rot" in held:
                a, b = (turn(*bones[bone]["rot"]).to_quaternion() for bones in (figure.bones, earlier.bones))
                held["rot"] = angles(a.slerp(b, merge).to_matrix())
        yield time, figure
    yield take.seconds, laps[-1][0][1]


def perform(arm, take):
    clip = rig.Clip(arm, take.name, take.seconds, take.loop)
    for time, figure in frames(take):
        clip.key(time, **figure.bones)
    clip.done()


def wave(time, seconds, late=0.0):
    return math.sin(TAU * (time / seconds - late))


def tremble(time, amount):
    """A shiver through heavy stone: two beats that never quite agree."""
    a, b = wave(time, 0.087), wave(time, 0.061, 0.3)
    return {"hips": (0.012 * amount * a, 0.008 * amount * b, 0.0, 0.0, 0.5 * amount * b, 0.0), "torso": (0.9 * amount * b, 0.7 * amount * a, 0.8 * amount * b),
            "look": (1.3 * amount * a, 1.0 * amount * b, 0.0), "arm_L": (0.0, 0.0, 0.022 * amount * b), "arm_R": (0.0, 0.0, 0.020 * amount * a)}


def idle():
    def breathe(t):
        slow, late = wave(t, 3.0), wave(t, 3.0, 0.12) - wave(0, 3.0, 0.12)
        weight, double = 1 - math.cos(TAU * t / 3.0), wave(t, 1.5)
        return {"hips": (0.035 * slow, 0.0, 0.016 * weight, 0.0, 0.8 * slow, 1.2 * slow), "torso": (-1.6 * weight, 0.0, 0.0),
                "look": (1.2 * weight, 1.2 * slow, 2.2 * slow),
                "arm_L": (0.02 * late, -0.03 * weight, 0.022 * weight), "arm_R": (-0.015 * late, 0.0, 0.020 * weight),
                "blade": (1.6 * slow, -1.3 * weight, 0.0),
                "curl": 7.0 * weight, "flame": 0.05 * slow + 0.03 * double}

    return Take("idle", 3.0, STANCE, loop=True).layer(breathe)


SPEED = 2.6


def move():
    seconds, stance = 1.3, 0.54
    stride = SPEED * seconds * stance

    def foot(phase, x, yaw):
        if phase < stance:
            t = phase / stance
            pitch = -15 * (1 - smoothstep(0.0, 0.16, t)) + 40 * smoothstep(0.72, 1.0, t) ** 1.4
            return x, stride * (t - 0.47), 0.0, pitch, yaw
        # Swing: leaves and lands at the speed of the ground.
        t, away = (phase - stance) / (1 - stance), SPEED * seconds * (1 - stance)
        y0, y1 = stride * 0.53, stride * -0.47
        d = y1 - y0
        y = y0 + t * (away + t * ((3 * d - 3 * away) + t * (2 * away - 2 * d)))
        return x, y, 0.27 * math.sin(math.pi * t ** 1.15) ** 1.2, 40 * (1 - smoothstep(0.0, 0.55, t)) - 15 * smoothstep(0.55, 1.0, t), yaw

    def gait(t):
        phase = t / seconds
        swing, step = math.cos(TAU * phase), math.cos(2 * TAU * (phase - 0.30))
        over, fall = math.cos(TAU * (phase - 0.29)), math.cos(2 * TAU * (phase - 0.08))
        left, other = foot(phase % 1, 0.52, 10), foot((phase + 0.5) % 1, -0.52, -10)
        return {"foot_L": left, "foot_R": other, "hips": (0.11 * over, 0.02 * fall, 0.050 * step, 0.0, 2.5 * over, -11 * swing),
                "torso": (2.2 * fall, 3.0 * over, 17 * swing), "look": (-1.2 * fall, 1.5 * over, 0.0),
                "arm_L": (0.0, 0.44 * swing, 0.05 * step), "arm_R": (0.0, -0.17 * swing, 0.03 * step),
                "blade": (-5 * swing, 2.6 * math.cos(2 * TAU * (phase - 0.16)), 0.0),
                "flame": 0.05 * fall}

    base = pose(STANCE, hips=(0, 0.03, -0.29, 9, 0, 0), torso=(12, 0, 0), foot_L=(0,) * 5, foot_R=(0,) * 5, arm_L=(0.50, -0.20, -1.17),
            arm_R=(-0.48, -0.30, -1.10), blade=(-32, -15, 52))
    return Take("move", seconds, base, loop=True, wind=(0, SPEED, 0)).layer(gait)


COILED = pose(STANCE, hips=(-0.20, 0.24, -0.44, 9, 0, -40), torso=(9, -7, -46), look=(-10, 0, -4), arm_R=(-1.20, -0.42, -0.12), elbow_R=(-0.3, 0.9, -0.6),
              blade=(-132, 15, 90), arm_L=(1.02, -0.50, -0.42), palm=(40, 0, 0), curl=(-10,), foot_L=(0.66, -0.46, 0, 0, 10), foot_R=(-0.80, 0.56, 0, 0, -58))


def cleave():
    windup = Take("cleave_windup", 0.9, STANCE)
    windup.at(0.20, foot_L=(0.66, -0.36, 0.07, -8, 12)).at(0.38, hit=True, foot_L=COILED["foot_L"])
    windup.at(0.34, foot_R=(-0.74, 0.44, 0.05, 12, -46)).at(0.52, hit=True, foot_R=COILED["foot_R"])
    windup.at(0.26, arm_R=(-1.02, -0.52, -0.62), blade=(-74, -4, 40))
    windup.at(0.60, **{k: COILED[k] for k in ("arm_L", "palm", "curl", "elbow_R")}, hips=(-0.16, 0.20, -0.38, 9, 0, -36), torso=(9, -6, -41),
            arm_R=(-1.18, -0.44, -0.18), blade=(-126, 11, 90))
    windup.at(0.9, **{k: COILED[k] for k in ("hips", "torso", "look", "arm_R", "blade")})

    cut_ = Take("cleave", 0.4, COILED, after=windup)
    cut_.at(0.09, hips=(0.0, -0.06, -0.44, 13, 0, 2), torso=(17, 2, 4), arm_R=(-0.42, -1.34, -0.62), elbow_R=(-0.9, 0.3, 0.1), blade=(-8, -13, 90),
            arm_L=(1.0, 0.0, -0.75))
    cut_.at(0.20, hips=(0.10, -0.24, -0.40, 14, 0, 26), torso=(17, 5, 32), arm_R=(0.22, -1.34, -0.55), blade=(80, -7, 92), arm_L=(1.08, 0.52, -0.98),
            elbow_L=(0.7, 0.3, 0.6), foot_R=(-0.76, 0.44, 0, 24, -26))
    cut_.at(0.40, hips=(0.13, -0.29, -0.36, 11, 0, 35), torso=(13, 7, 45), look=(-7, 0, 10), arm_R=(0.74, -1.06, -0.34), blade=(130, 5, 95),
            arm_L=(0.98, 0.80, -1.04), foot_R=(-0.72, 0.36, 0, 26, -14))
    return windup, cut_, *cleave_back(cut_)


# Where the first cut leaves him, and how he gathers for the one that comes back: right foot forward, blade behind the left shoulder.
SPENT = pose(COILED, hips=(0.13, -0.29, -0.36, 11, 0, 35), torso=(13, 7, 45), look=(-7, 0, 10), arm_R=(0.74, -1.06, -0.34), elbow_R=(-0.9, 0.3, 0.1),
             blade=(130, 5, 95), arm_L=(0.98, 0.80, -1.04), elbow_L=(0.7, 0.3, 0.6), foot_R=(-0.72, 0.36, 0, 26, -14))
GATHERED_LEFT = pose(SPENT, hips=(0.12, -0.10, -0.46, 9, 0, 44), torso=(8, 8, 54), look=(-9, 0, 2), arm_R=(0.70, -0.78, 0.02), blade=(166, 17, 270),
                     arm_L=(1.06, 0.46, -0.72), foot_L=(0.70, 0.02, 0, 10, 30), foot_R=(-0.56, -0.46, 0, 0, -6))


def cleave_back(before):
    """The mirror of the cut before it. Only the warden of autumn follows up like this."""
    windup = Take("cleave_back_windup", 0.9, SPENT, after=before)
    windup.at(0.26, foot_R=(-0.68, -0.06, 0.12, 14, -10)).at(0.46, hit=True, foot_R=GATHERED_LEFT["foot_R"])
    windup.at(0.44, foot_L=(0.68, -0.30, 0, 4, 16)).at(0.62, foot_L=GATHERED_LEFT["foot_L"])
    # The wrist turns over, so the edge leads on the way back.
    windup.at(0.30, arm_R=(0.78, -0.92, -0.18), blade=(146, 12, 180))
    windup.at(0.62, hips=(0.12, -0.12, -0.42, 9, 0, 41), torso=(8, 8, 50), look=GATHERED_LEFT["look"], arm_R=(0.72, -0.80, -0.03), blade=(162, 15, 262),
              arm_L=GATHERED_LEFT["arm_L"])
    windup.at(0.9, **{k: GATHERED_LEFT[k] for k in ("hips", "torso", "arm_R", "blade")})

    cut_ = Take("cleave_back", 0.4, GATHERED_LEFT, after=windup)
    cut_.at(0.09, hips=(0.02, -0.28, -0.46, 13, 0, 6), torso=(16, 0, 6), arm_R=(-0.10, -1.42, -0.52), blade=(14, -12, 270), arm_L=(1.10, 0.10, -0.80))
    cut_.at(0.20, hips=(-0.08, -0.34, -0.42, 13, 0, -20), torso=(16, -4, -26), arm_R=(-0.92, -1.12, -0.46), blade=(-72, -7, 268), arm_L=(0.98, -0.38, -0.86),
            foot_L=(0.70, 0.02, 0, 26, 18))
    cut_.at(0.40, hips=(-0.12, -0.34, -0.38, 10, 0, -30), torso=(12, -6, -40), look=(-7, 0, -8), arm_R=(-1.24, -0.62, -0.30), blade=(-124, 6, 265),
            arm_L=(0.84, -0.62, -0.92), foot_L=(0.68, 0.0, 0, 28, 8))
    return windup, cut_


CROUCHED = pose(STANCE, hips=(0, 0.16, -0.70, 17, 0, -8), torso=(25, 0, -10), look=(-14, 0, 0), arm_R=(-0.52, 0.28, 0.98), elbow_R=(-0.8, 0.5, 0.2),
                blade=(14, 124, 34), arm_L=(0.52, -0.95, -0.72), palm=(-20, 0, 0), curl=(-12,), foot_L=(0.74, -0.34, 0, 0, 18), foot_R=(-0.78, 0.40, 0, 0, -34))
LEAP_HEIGHT = 4.6


def leap():
    windup = Take("leap_windup", 0.7, STANCE)
    windup.at(0.20, arm_R=(-1.10, -0.45, -0.30), blade=(-40, 38, 46), elbow_R=(-0.8, 0.8, -0.2))
    windup.at(0.50, hips=(0, 0.14, -0.64, 16, 0, -8), torso=(23, 0, -10), look=CROUCHED["look"], arm_L=CROUCHED["arm_L"], palm=CROUCHED["palm"], curl=(-12,))
    windup.at(0.42, foot_L=CROUCHED["foot_L"], foot_R=CROUCHED["foot_R"], arm_R=(-0.62, 0.10, 0.92), blade=(12, 108, 34), elbow_R=CROUCHED["elbow_R"])
    windup.at(0.7, hips=CROUCHED["hips"], torso=CROUCHED["torso"], arm_R=CROUCHED["arm_R"], blade=CROUCHED["blade"])

    jump = Take("leap", 0.7, CROUCHED, leap=LEAP_HEIGHT, after=windup)
    jump.at(0.11, hips=(0, -0.10, 0.12, 6, 0, -4), torso=(-4, 0, -8), look=(-12, 0, 0), arm_R=(-0.42, 0.18, 1.20), arm_L=(0.62, -0.55, -0.55),
            foot_L=(0.48, 0.10, -0.16, 52, 10), foot_R=(-0.50, 0.32, -0.12, 58, -12))
    jump.at(0.34, hips=(0, -0.06, 0.14, -4, 0, -4), torso=(-14, 0, -10), look=(6, 0, 0), arm_R=(-0.40, 0.42, 1.14), blade=(12, 146, 24),
            arm_L=(0.72, -0.95, 0.18), curl=(-18,), foot_L=(0.48, -0.14, 0.30, 30, 10), foot_R=(-0.50, 0.46, 0.14, 62, -12))
    jump.at(0.54, hips=(0, -0.06, 0.02, 4, 0, 0), torso=(4, 0, -4), look=(10, 0, 0), arm_R=(-0.42, 0.05, 1.12), blade=(9, 118, 0), arm_L=(0.90, -0.50, 0.05),
            foot_L=(0.64, -0.44, 0.10, -6, 14), foot_R=(-0.66, 0.34, 0.08, 16, -24))
    jump.at(0.70, hit=True, hips=(0, -0.12, -0.60, 20, 0, 6), torso=(30, 0, 10), look=(-8, 0, 0), arm_R=(-0.30, -1.22, -0.80), elbow_R=(-0.9, 0.4, 0.1),
            blade=(-6, -15, 0), arm_L=(1.10, 0.35, -0.55), foot_L=(0.76, -0.48, 0, 0, 18), foot_R=(-0.80, 0.36, 0, 0, -36))
    return windup, jump


GATHERED = pose(STANCE, hips=(0, 0.12, -0.42, 11, 0, 0), torso=(28, 0, 0), look=(40, 0, 0), arm_L=(1.16, 0.02, -0.78), arm_R=(-1.16, 0.02, -0.78),
                palm=(70, 0, 0), curl=(-14,), blade=(-80, -13, 60), flame=(1.28,), foot_L=(0.76, -0.26, 0, 0, 20), foot_R=(-0.78, 0.30, 0, 0, -34))


def barrage():
    windup = Take("barrage_windup", 0.8, STANCE)
    windup.at(0.30, foot_L=GATHERED["foot_L"], foot_R=GATHERED["foot_R"], arm_L=(0.92, -0.40, -0.92), arm_R=(-0.92, -0.38, -0.92), blade=(-56, -14, 56),
            flame=0.62)
    windup.at(0.52, hips=(0, 0.10, -0.36, 10, 0, 0), torso=(24, 0, 0), look=(34, 0, 0), flame=0.70)
    windup.at(0.80, **{k: GATHERED[k] for k in ("hips", "torso", "look", "arm_L", "arm_R", "palm", "curl", "blade", "flame")})
    windup.layer(lambda t: tremble(t, 0.7 * smoothstep(0.35, 0.8, t)))

    pour = Take("barrage", 1.2, GATHERED, after=windup)
    pour.at(0.10, hips=(0, -0.08, -0.22, -3, 0, 0), torso=(-15, 0, 0), look=(-34, 0, 0), arm_L=(1.10, 0.62, -0.62), arm_R=(-1.10, 0.62, -0.62),
            blade=(-98, -4, 60), curl=(-24,), flame=1.32)
    pour.at(0.90, hips=(0, -0.06, -0.26, -2, 0, 0), torso=(-18, 0, 0), look=(-37, 0, 0), arm_L=(1.16, 0.58, -0.54), arm_R=(-1.16, 0.58, -0.54),
            blade=(-101, -2, 60), flame=1.22)
    pour.at(1.20, hips=(0, 0.02, -0.30, 7, 0, -6), torso=(12, 0, -2), look=(4, 0, 0), arm_L=(0.62, -0.20, -1.12), arm_R=(-0.62, -0.16, -1.08), palm=(20, 0, 0),
            curl=(10,), blade=(-52, -16, 52), flame=0.86)
    pour.layer(lambda t: tremble(t, 1.0 - 0.95 * smoothstep(0.85, 1.15, t)))
    return windup, pour


PLANTED = pose(STANCE, hips=(-0.08, -0.04, -0.28, 8, 0, 4), torso=(13, -4, 8), look=(-2, 0, 4), arm_R=(-0.42, -0.95, -0.35), elbow_R=(-1.0, 0.25, 0.45),
               blade=(4, -84, 180), plant=(*STANCE["plant"][:6], 1.0),
               arm_L=(0.70, -1.00, -0.62), palm=(110, 0, 0), curl=(26,), foot_L=(0.68, -0.26, 0, 0, 16), foot_R=(-0.72, 0.34, 0, 0, -32))


def summon():
    windup = Take("summon_windup", 0.8, STANCE)
    windup.at(0.24, hips=(-0.02, 0.04, -0.12, 2, 0, -8), torso=(4, 0, -6), look=(-6, 0, 0), arm_R=(-0.62, -0.92, 0.10), elbow_R=PLANTED["elbow_R"],
            blade=(-6, -64, 150), plant=(-1.34, -0.84, 2.62, -1.22, -1.22, 0.20, 0.7))
    windup.at(0.40, hit=True, hips=(-0.08, -0.06, -0.36, 12, 0, 2), torso=(20, -4, 4), look=(10, 0, 4), arm_R=PLANTED["arm_R"], blade=PLANTED["blade"],
            plant=PLANTED["plant"])
    windup.at(0.40, arm_L=(0.52, -0.40, -1.18), palm=(30, 0, 0), curl=(30,))
    windup.at(0.80, **{k: PLANTED[k] for k in ("hips", "torso", "look", "arm_L", "palm", "curl")}, flame=1.1)
    windup.layer(lambda t: tremble(t, 0.4 * smoothstep(0.45, 0.8, t)))

    call = Take("summon", 0.6, pose(PLANTED, flame=(1.1,)), after=windup)
    call.at(0.15, hips=(-0.06, -0.02, -0.12, 1, 0, 6), torso=(-7, -5, 14), look=(-24, 0, 6), arm_L=(0.62, -0.72, 0.98), palm=(150, 0, 0), curl=(-26,),
            flame=1.32)
    call.at(0.60, hips=(-0.06, -0.02, -0.14, 1, 0, 6), torso=(-8, -5, 13), look=(-25, 0, 5), arm_L=(0.60, -0.68, 1.02), curl=(-20,), flame=1.18)
    call.layer(lambda t: tremble(t, 0.7 * smoothstep(0.1, 0.2, t) * (1 - 0.6 * smoothstep(0.35, 0.6, t))))
    return windup, call


# The sword held point down over his head, and driven into the pond with his whole weight.
HOISTED = pose(STANCE, hips=(0, 0.10, -0.10, -3, 0, -2), torso=(-13, 0, -2), look=(-24, 0, 0), arm_R=(-0.52, -0.62, 1.02), elbow_R=(-1.0, 0.2, 0.2),
               blade=(4, -80, 180), plant=(-0.62, -1.02, 4.45, -0.50, -1.36, 2.00, 1.0), arm_L=(0.46, -0.66, 0.92), elbow_L=(1.0, 0.2, 0.2), palm=(40, 0, 0),
               curl=(38,), flame=(1.2,), foot_L=(0.72, -0.34, 0, 0, 16), foot_R=(-0.74, 0.34, 0, 0, -32))
DRIVEN = (-0.62, -1.24, 1.92, -0.48, -1.62, -0.42, 1.0)


def art():
    """He asks the season for its own weapon: see ARTS in src/game/enemies/arts.ts."""
    windup = Take("art_windup", 1.0, STANCE)
    windup.at(0.24, hips=(0, 0.06, -0.36, 10, 0, -6), torso=(18, 0, -4), look=(8, 0, 0), arm_R=(-0.56, -0.86, -0.40), elbow_R=(-1.0, 0.2, 0.4),
              blade=(0, -66, 160), plant=(-0.80, -1.12, 2.50, -0.66, -1.50, 0.10, 0.8), arm_L=(0.46, -0.80, -0.72), flame=0.7)
    windup.at(0.30, foot_L=(0.70, -0.40, 0.08, -6, 16)).at(0.46, hit=True, foot_L=HOISTED["foot_L"]).at(0.40, foot_R=HOISTED["foot_R"])
    windup.at(0.72, **{k: HOISTED[k] for k in ("hips", "torso", "look", "arm_R", "elbow_R", "blade", "plant", "arm_L", "elbow_L", "palm", "curl")}, flame=1.1)
    windup.at(1.0, hips=(0, 0.13, -0.08, -4, 0, -2), torso=(-16, 0, -2), look=(-30, 0, 0), plant=(-0.62, -0.96, 4.55, -0.50, -1.28, 2.10, 1.0), flame=1.2)
    windup.layer(lambda t: tremble(t, 0.7 * smoothstep(0.6, 1.0, t)))

    top = pose(HOISTED, hips=(0, 0.13, -0.08, -4, 0, -2), torso=(-16, 0, -2), look=(-30, 0, 0), plant=(-0.62, -0.96, 4.55, -0.50, -1.28, 2.10, 1.0))
    drive = Take("art", 3.2, top, after=windup)
    drive.at(0.17, hit=True, hips=(-0.02, -0.10, -0.66, 17, 0, 2), torso=(30, 0, 2), look=(18, 0, 0), plant=DRIVEN, arm_R=(-0.42, -1.00, -0.62),
             arm_L=(0.02, -1.12, -0.52), elbow_L=(0.9, 0.3, 0.4), curl=(44,), flame=1.35)
    drive.at(0.60, hips=(-0.02, -0.06, -0.50, 12, 0, 2), torso=(18, 0, 2), look=(-22, 0, 0), flame=1.42)
    drive.at(2.55, hips=(-0.02, -0.05, -0.46, 11, 0, 2), torso=(15, 0, 2), look=(-28, 0, 0), plant=DRIVEN, arm_R=(-0.42, -1.00, -0.62), arm_L=(0.02, -1.12, -0.52),
             elbow_L=(0.9, 0.3, 0.4), curl=(44,), elbow_R=HOISTED["elbow_R"], blade=HOISTED["blade"], flame=1.35)
    drive.at(2.86, hips=(0, 0.08, -0.22, 2, 0, -6), torso=(2, 0, -4), look=(-8, 0, 0), plant=(-1.00, -1.06, 2.55, -0.92, -1.62, 0.30, 0.7), arm_R=(-0.52, -0.66, -0.60),
             arm_L=(0.52, -0.62, -0.94), curl=(18,), flame=0.9)
    drive.at(3.2, **{k: STANCE[k] for k in ("hips", "torso", "look", "arm_R", "elbow_R", "blade", "arm_L", "elbow_L", "palm", "curl")}, plant=(*STANCE["plant"][:6], 0.0),
             flame=0.8)
    drive.layer(lambda t: tremble(t, 1.0 * smoothstep(0.2, 0.35, t) * (1 - smoothstep(2.4, 2.8, t))))
    return windup, drive


def roar():
    take = Take("roar", 1.6, STANCE)
    take.at(0.28, hips=(0, 0.08, -0.50, 14, 0, -4), torso=(32, 0, -4), look=(30, 0, 0), arm_L=(0.10, -1.02, -0.72), arm_R=(-0.42, -0.86, -0.92),
            blade=(-14, -14, 40), curl=(55,), flame=0.55)
    take.at(0.26, foot_R=(-0.80, 0.24, 0.24, 14, -26)).at(0.42, hit=True, foot_R=(-0.88, 0.26, 0, 0, -34))
    take.at(0.36, foot_L=(0.72, -0.30, 0.04, 0, 16)).at(0.46, foot_L=(0.82, -0.28, 0, 0, 22))
    take.at(0.46, hips=(0, -0.10, -0.24, -5, 0, 0), torso=(-18, 0, 0), look=(-38, 0, 0), arm_L=(1.36, 0.34, 0.02), arm_R=(-1.36, 0.34, 0.0),
            elbow_L=(0.2, 0.6, -0.8), elbow_R=(-0.2, 0.6, -0.8), palm=(80, 0, 0), curl=(-26,), blade=(-104, 24, 60), flame=1.32)
    take.at(1.12, hips=(0, -0.08, -0.28, -4, 0, 0), torso=(-20, 0, 0), look=(-40, 0, 0), arm_L=(1.38, 0.40, 0.08), arm_R=(-1.38, 0.40, 0.06),
            blade=(-107, 27, 60), flame=1.24)
    take.at(1.60, hips=(0, 0.02, -0.28, 7, 0, -10), torso=(14, 0, -3), look=(-8, 0, 0), arm_L=(0.60, -0.40, -1.12), arm_R=(-0.56, -0.34, -1.10),
            elbow_L=STANCE["elbow_L"], elbow_R=STANCE["elbow_R"], palm=(10, 0, 0), curl=(10,), blade=(-36, -14, 52), flame=1.0)
    return take.layer(lambda t: tremble(t, 1.25 * smoothstep(0.38, 0.46, t) * (1 - smoothstep(1.0, 1.35, t))))


CRUTCH = (-1.06, -0.98, 1.86, -0.98, -1.72, -0.36)


def stagger():
    take = Take("stagger", 1.2, STANCE)
    take.at(0.09, hips=(0.08, 0.16, -0.22, -6, 3, -6), torso=(-16, 8, 8), look=(-26, 12, -12), arm_L=(0.96, -0.25, -0.55), arm_R=(-0.86, -0.50, -0.70),
            blade=(-40, 6, 70), flame=0.5)
    take.at(0.16, foot_R=(-0.68, 0.48, 0.06, 20, -26), plant=(*CRUTCH, 0.0)).at(0.24, foot_L=(0.66, -0.44, 0.08, 0, 12))
    take.at(0.36, hit=True, foot_L=(0.66, -0.60, 0, 0, 12), foot_R=(-0.52, 0.66, 0, 72, -12), plant=(*CRUTCH, 1.0), blade=(6, -72, 180),
            elbow_R=(-1.0, 0.2, 0.2))
    take.at(0.40, hit=True, hips=(-0.04, 0.02, -0.78, 14, -4, -8), torso=(26, -8, -8), look=(30, 6, 0), arm_L=(0.42, -0.52, -1.08), flame=0.45)
    take.at(0.62, hips=(-0.04, 0.02, -0.73, 12, -4, -8), torso=(22, -7, -8), look=(24, 5, 0), flame=0.75)
    take.at(0.84, hips=(-0.05, 0.02, -0.77, 14, -4, -8), torso=(27, -8, -8), look=(28, 4, 0), flame=0.55)
    take.at(0.92, foot_R=(-0.52, 0.66, 0, 72, -12), foot_L=(0.66, -0.60, 0, 0, 12), plant=(*CRUTCH, 1.0))
    take.at(1.20, hips=(-0.04, 0.02, -0.42, 11, -2, -10), torso=(20, -4, -6), look=(2, 2, 0), foot_R=(-0.64, 0.50, 0, 30, -24), foot_L=(0.66, -0.44, 0, 0, 12),
            arm_L=(0.46, -0.44, -1.18), plant=(-1.16, -0.98, 1.70, -1.10, -2.20, 0.10, 1.0), blade=(0, -50, 180), flame=0.9)
    return take.layer(lambda t: {"flame": 0.09 * wave(t, 0.13) * smoothstep(0.05, 0.2, t) * (1 - smoothstep(0.8, 1.2, t))})


def death():
    take = Take("death", 2.4, STANCE)
    take.at(0.12, hips=(0.04, 0.14, -0.20, -5, 0, -8), torso=(-18, -6, 6), look=(-28, -8, 10), arm_L=(0.92, -0.30, -0.62), arm_R=(-0.86, -0.42, -0.80),
            blade=(-44, 4, 60), flame=1.25)
    take.at(0.40, hips=(0.08, 0.20, -0.30, 5, 2, -6), torso=(13, 6, -8), look=(20, 10, 0), arm_L=(0.62, -0.66, -0.96), arm_R=(-0.62, -0.30, -1.12),
            blade=(-52, -16, 62), flame=0.45)
    take.at(0.34, foot_L=(0.64, -0.22, 0, 0, 12), foot_R=(-0.68, 0.42, 0, 8, -26)).at(0.56, foot_L=(0.56, 0.20, 0.10, 34, 8))
    take.at(0.62, flame=0.8).at(0.76, hit=True, foot_L=(0.48, 0.60, 0, 76, 6), foot_R=(-0.50, 0.66, 0, 76, -8))
    take.at(0.80, hit=True, hips=(0, 0.06, -0.86, 2, 0, -2), torso=(16, 0, -4), look=(26, 4, 0), arm_L=(0.50, -0.34, -1.24), arm_R=(-0.58, -0.30, -1.12),
            blade=(-48, -5, 74), flame=0.4)
    take.at(1.10, hips=(0, 0.08, -0.84, 0, 0, -2), torso=(4, 0, -3), look=(-4, 3, 0), arm_L=(0.50, -0.20, -1.28), flame=0.72)
    take.at(1.62, hit=True, hips=(0, 0.02, -0.92, 24, 0, 0), torso=(38, 5, -6), look=(64, 8, 0), arm_L=(0.42, -1.02, -0.98), arm_R=(-0.72, -0.72, -0.92),
            blade=(-54, -3, 86), curl=(30,), flame=0.12)
    take.at(1.80, hips=(0, 0.02, -0.90, 23, 0, 0), torso=(36, 5, -6), look=(60, 8, 0), flame=0.2)
    take.at(2.05, hips=(0, 0.02, -0.92, 25, 0, 0), torso=(39, 6, -7), look=(66, 9, 0), flame=0.02)
    return take.layer(lambda t: {"flame": 0.13 * wave(t, 0.11) * smoothstep(0.1, 0.3, t) * (1 - smoothstep(1.2, 1.7, t))})


def spawn():
    curled = pose(STANCE, rise=(-5.1,), hips=(0, 0.04, -0.42, 14, 0, 0), torso=(34, 0, 0), look=(44, 0, 0), arm_L=(0.10, -0.62, -1.12),
                  arm_R=(-0.26, -0.48, -1.14), blade=(-8, -66, 0), curl=(40,), flame=(0.35,),
                  foot_L=(0.56, -0.20, 0, 0, 10), foot_R=(-0.58, 0.20, 0, 0, -16))
    take = Take("spawn", 2.0, curled)
    take.at(0.45, rise=-3.1).at(0.95, rise=-1.05).at(1.42, rise=0.0)
    take.at(0.70, hips=(0, 0.04, -0.40, 13, 0, 0), torso=(31, 0, 0), look=(40, 0, 0), arm_L=(0.14, -0.62, -1.10), arm_R=(-0.34, -0.48, -1.12),
            blade=(-12, -62, 0), flame=0.6)
    take.at(1.42, hips=(0, -0.02, -0.12, 0, 0, -6), torso=(-6, 0, -2), look=(-22, 0, 0), arm_L=(0.92, -0.10, -0.86), arm_R=(-0.92, -0.20, -0.80),
            blade=(-62, 6, 60), curl=(-20,), flame=1.3)
    take.at(1.36, foot_L=curled["foot_L"], foot_R=curled["foot_R"]).at(1.56, foot_L=(0.62, -0.26, 0.10, 0, 12)).at(1.72, hit=True, foot_L=STANCE["foot_L"],
            foot_R=(-0.60, 0.22, 0, 0, -18))
    take.at(1.84, foot_R=(-0.66, 0.30, 0.03, 6, -26)).at(1.78, hips=(0.02, 0.03, -0.29, 8, 0, -12), torso=(17, 0, -4), look=(-6, 0, 0),
            arm_R=(-0.50, -0.36, -1.12), arm_L=(0.52, -0.44, -1.16), blade=(-30, -21, 54))
    take.at(2.0, **{k: v for k, v in STANCE.items() if k not in ("rise", "elbow_L", "elbow_R", "palm", "plant")})
    return take.layer(lambda t: tremble(t, 0.5 * (1 - smoothstep(0.9, 1.4, t))))


def takes():
    return [spawn(), idle(), move(), *cleave(), *leap(), *barrage(), *summon(), *art(), roar(), stagger(), death()]


def build_mesh():
    geo = body()
    swells, geo.normals = geo.normals, [None] * len(geo.verts)
    obj = geo.build("warden_body")
    # Plates get their domed normals here, so that every other edge keeps its own.
    mesh = obj.data
    corners = [n.vector.copy() for n in mesh.corner_normals]
    for face in mesh.polygons:
        for loop in face.loop_indices:
            wanted = swells[mesh.loops[loop].vertex_index]
            if wanted is not None and wanted.dot(face.normal) > 0.8:
                corners[loop] = wanted
    mesh.normals_split_custom_set(corners)
    return obj


def build(out_dir):
    mesh = build_mesh()
    scene.bake_ao([mesh], distance=0.55, strength=0.8, rays=56, floor=0.0)
    arm = rig.armature("warden", skeleton())
    rig.skin(mesh, arm)
    for take in takes():
        perform(arm, take)
    scene.export_glb(os.path.join(out_dir, "warden.glb"), [arm], animated=True)
