"""Lantern Wisp: a possessed paper lantern.

The front has torn open between the bamboo hoops. The lower half is hinged at
the back, so the tear gapes like a jaw, and the snapped hoops stick out of it
like tusks. The paper burns brightest around the face and is sooty towards the
caps; everything that is not light is kept dark, so from above it reads as one
ember with a face burnt out of it, trailing rags.
"""

import math
import os
import random

from mathutils import Vector, noise

from lib import rig, scene
from lib.geo import TAU, Geo, ico, lathe, loft, mix, ring, scale_color, speckle, srgb, tube
from models.husk import SwayClip, add_strip, around, bend_shading, plate, smooth, strip, tear

BAMBOO = srgb("#3c2418")
LACQUER = srgb("#1a0f10")
BRASS = srgb("#8a6233")
PAPER = srgb("#c05a34")
PAPER_DIM = srgb("#4a2219")
SOOT = srgb("#150807")
CHAR = srgb("#0c0605")
CLOTH = srgb("#6a2029")
CLOTH_COLD = srgb("#3a2b40")
SOAKED = srgb("#0b0508")
ROPE = srgb("#574632")
WHITE = (1.0, 1.0, 1.0)

# How high the simulation floats it above the water. All heights below are the ones
# seen in the game; the finished model is lowered by this much.
HOVER = 0.35
SINK = Vector((0, 0, HOVER))

MIDDLE = 1.325
HALF_HEIGHT = 0.325
RADIUS = 0.290
CAP_RADIUS = 0.140
COLUMNS = 20
# The wide gap leaves one clear burning band for the eyes.
HOOPS = (-0.262, -0.180, -0.092, 0.000, 0.184, 0.254)
# The paper glows between these heights; beyond them it is too sooty to let light through.
LIT = (HOOPS[0], HOOPS[-1])
# How far behind the paper the sooty inner wall lies.
LINING = 0.024
GUM = -0.090
HINGE = Vector((0.0, 0.20, MIDDLE + GUM))
EMBER = Vector((0.0, 0.0, MIDDLE - 0.25))


# --- Lantern body -----------------------------------------------------------

def girth(y):
    """Radius of the lantern at height y above its middle."""
    v = min(1.0, abs(y) / HALF_HEIGHT)
    return CAP_RADIUS + (RADIUS - CAP_RADIUS) * (1 - v ** 2.2) ** 0.7


def shell(angle, y, out=0.0):
    """Point on the lantern at `angle` and height y above its middle, pushed `out` along the radius."""
    r = girth(y) + out
    return around(angle, (0, 0, MIDDLE + y), r, r)


def paper(p, out=0.0):
    """Paper stretched straight from hoop to hoop. Flat x is metres around the widest part."""
    levels = (-HALF_HEIGHT, *HOOPS, HALF_HEIGHT)
    i = next(k for k in range(len(levels) - 1) if p.y <= levels[k + 1] + 1e-6 or k == len(levels) - 2)
    f = min(1.0, max(0.0, (p.y - levels[i]) / (levels[i + 1] - levels[i])))
    angle = math.degrees(p.x / RADIUS)
    return shell(angle, levels[i], out).lerp(shell(angle, levels[i + 1], out), f)


def shell_weight(p):
    """Upper half to the body, lower half to the jaw."""
    return rig.blend("jaw", "body", 0.5 + (p.z - MIDDLE - GUM) / 0.17)


def eye_hole(side):
    """Burnt through rather than cut: ragged, slanting down to the middle, and never a matching pair."""
    wide, tall = (0.088, 0.058) if side > 0 else (0.080, 0.044)
    ragged = (1.08, 0.84, 1.04, 0.92, 1.12, 0.94, 1.02, 0.86, 1.08, 0.92, 1.00, 0.88)
    out = []
    for i, k in enumerate(ragged):
        a = TAU * i / len(ragged)
        x, y = math.cos(a) * wide * k, math.sin(a) * tall * ragged[(i * 5) % 12]
        out.append(Vector((side * 0.128 + x, max(0.014, min(0.170, 0.090 + y + 0.42 * side * x)))))
    return out


def mouth_hole():
    """A long tear that has sagged open, with shreds of paper left along both lips."""
    upper = ((-0.262, -0.078), (-0.232, -0.030), (-0.200, -0.052), (-0.176, -0.012), (-0.140, -0.074), (-0.104, 0.004), (-0.060, -0.022), (-0.034, 0.012),
             (0.002, -0.080), (0.038, 0.008), (0.090, -0.026), (0.114, 0.000), (0.154, -0.066), (0.186, -0.016), (0.228, -0.044), (0.262, -0.090))
    lower = ((0.236, -0.140), (0.202, -0.122), (0.166, -0.196), (0.122, -0.162), (0.088, -0.224), (0.044, -0.200), (0.002, -0.236),
             (-0.046, -0.188), (-0.088, -0.228), (-0.134, -0.170), (-0.170, -0.202), (-0.212, -0.128))
    return [Vector(p) for p in (*upper, *lower)][::-1]


def add_paper(geo):
    reach = math.pi * RADIUS
    outline = [Vector(p) for p in ((-reach, -HALF_HEIGHT), (reach, -HALF_HEIGHT), (reach, HALF_HEIGHT), (-reach, HALF_HEIGHT))]
    columns = [-reach + 2 * reach * i / COLUMNS for i in range(COLUMNS + 1)]
    hoops = [[Vector((x, y)) for x in columns] for y in (-HALF_HEIGHT, *HOOPS, HALF_HEIGHT)]
    eyes, mouth = [eye_hole(1), eye_hole(-1)], mouth_hole()
    holes = [*eyes, mouth]
    (verts, faces), where, _ = plate(outline, holes, [], paper, creases=hoops)

    def sooty(p):
        """Dark at the caps, lit through where it meets the burning band."""
        y = p.z - MIDDLE
        depth = max(LIT[0] - y, y - LIT[1]) / 0.12
        return mix(PAPER, PAPER_DIM, smooth(-0.1, 0.7, depth))

    lit = [LIT[0] < sum(where[i].y for i in f) / 3 < LIT[1] for f in faces]
    for mat, color, wanted in (("M_Glow", WHITE, True), ("M_Cloth", speckle(sooty, 0.5, 14), False)):
        chosen = [f for f, is_lit in zip(faces, lit) if is_lit == wanted]
        index = {old: new for new, old in enumerate(sorted({i for f in chosen for i in f}))}
        shape = [verts[i] for i in index], [tuple(index[i] for i in f) for f in chosen]
        geo.add(shape, color, mat, shell_weight, closed=False)

    for hole in eyes:
        add_burnt_edge(geo, hole, 0.014)
    # Narrower, or the shreds along the lips would be all soot.
    add_burnt_edge(geo, mouth, 0.007)


def add_burnt_edge(geo, hole, width):
    """Blackens the paper around a hole, which must run counter-clockwise, and gives its edge some thickness."""
    n = len(hole)
    verts = []
    for i, p in enumerate(hole):
        ahead = (hole[(i + 1) % n] - hole[i - 1]).normalized()
        for shift, out in ((-width, 0.003), (0.003, 0.010), (0.003, -0.020)):
            verts.append(paper(p + Vector((-ahead.y, ahead.x)) * shift, out))
    faces = []
    for i in range(n):
        a, b = i * 3, (i + 1) % n * 3
        faces += [(a + k, b + k, b + k + 1, a + k + 1) for k in (0, 1)]
    geo.add((verts, faces), speckle(CHAR, 0.6, 30), "M_Cloth", shell_weight, closed=False)


def add_scorch(geo, rng):
    """Soot that has run down from the top, licked up from below and burnt spots in between."""
    def patch(flat):
        verts = [paper(Vector(p), 0.004) for p in flat]
        geo.add((verts, [tuple(range(len(verts)))]), SOOT, "M_Cloth", shell_weight, closed=False)

    for edge, inward, deep in ((LIT[1], -1, 0.190), (LIT[0], 1, 0.090)):
        x, end = -math.pi * RADIUS, math.pi * RADIUS
        while x < end:
            width = rng.uniform(0.05, 0.13)
            stop = min(end, x + width)
            on_face = min(abs(x), abs(stop)) < 0.27
            depth = rng.uniform(0.02, 0.10) if on_face else deep * rng.uniform(0.15, 1.0) ** 1.6
            if not (inward > 0 and on_face):
                tip = x + (stop - x) * rng.uniform(0.3, 0.7)
                flat = [(x, edge), (stop, edge), (stop - 0.2 * width, edge + inward * depth * 0.35), (tip, edge + inward * depth),
                        (x + 0.2 * width, edge + inward * depth * 0.4)]
                patch(flat if inward > 0 else flat[::-1])
            x = stop

    spots = ((0.41, 0.075, 0.026), (0.52, -0.060, 0.034), (-0.44, 0.045, 0.030), (-0.58, 0.110, 0.022), (-0.50, -0.120, 0.024),
             (0.70, 0.060, 0.036), (-0.76, -0.050, 0.032), (0.33, -0.030, 0.014), (-0.30, 0.020, 0.012))
    for x, y, size in spots:
        patch([(x + math.cos(TAU * i / 7) * size * rng.uniform(0.65, 1.2), y + math.sin(TAU * i / 7) * size * rng.uniform(0.65, 1.2)) for i in range(7)])


def add_hoops(geo):
    """Bamboo hoops. The two that crossed the mouth are snapped and stick out of it like tusks."""
    tone = speckle(BAMBOO, 0.6, 18)
    for y in HOOPS:
        broken = -0.2 < y < 0
        gap = {-0.092: 38, -0.180: 31}.get(y, 0)
        steps = COLUMNS if not broken else COLUMNS - 2
        rows = []
        for i in range(steps + 1):
            angle = gap + (360 - 2 * gap) * i / steps
            tusk = max(0.0, 1 - min(i, steps - i) / 2.5) if broken else 0.0
            half, height = 0.014 * (1 - 0.92 * tusk ** 3), 0.015
            out, rise = 0.062 * tusk ** 1.5, 0.034 * tusk ** 2 * (1 if y < -0.1 else -1)
            rows.append([shell(angle, y - half, out - 0.002), shell(angle, y, out + height), shell(angle, y + half, out - 0.002)])
            if broken:
                rows[-1].append(shell(angle, y, out - 0.016))
            for v in rows[-1]:
                v.z += rise
        verts, faces = loft(rows, closed=broken)
        geo.add((verts, [f[::-1] for f in faces]), tone, "M_Wood", shell_weight, closed=broken)


def add_inside(geo):
    """The soot-black inner wall, seen through the holes, and the fire it spits, which smoulders until a wind-up."""
    heights = (-HALF_HEIGHT + 0.02, -0.26, -0.17, GUM - 0.03, GUM + 0.03, 0.05, 0.17, 0.26, HALF_HEIGHT)
    verts, faces = loft([[shell(30 * i, y, -LINING) for i in range(12)] for y in heights])
    geo.add((verts, [f[::-1] for f in faces]), CHAR, "M_Cloth", shell_weight, closed=False)
    verts, faces = ico(0.085, 3)
    geo.add(([v * (1 + 0.16 * noise.noise(v * 22)) + EMBER for v in verts], faces), WHITE, "M_Glow", "ember")


def add_caps(geo):
    """Lacquered rings. The top one is open, so from above the fire inside shows."""
    grain = speckle(WHITE, 0.5, 14)

    def tone(p):
        r = math.hypot(p.x, p.y)
        base = mix(LACQUER, BRASS, smooth(0.150, 0.166, r)) if p.z > 1.70 or p.z < 0.946 else LACQUER
        return tuple(a * b for a, b in zip(base, grain(p)))

    top = [(0.138, 1.634), (0.152, 1.640), (0.156, 1.655), (0.156, 1.705),
           (0.168, 1.712), (0.168, 1.728), (0.154, 1.736), (0.118, 1.736), (0.110, 1.728), (0.106, 1.625)]
    bottom = [(0.0, 0.900), (0.060, 0.904), (0.120, 0.912), (0.156, 0.920), (0.168, 0.928), (0.168, 0.944),
              (0.156, 0.952), (0.156, 0.990), (0.152, 1.004), (0.138, 1.012)]
    geo.add(lathe(top, 20, False, False), tone, "M_Wood", "body", closed=False)
    geo.add(lathe(bottom, 20, True, False), tone, "M_Wood", "jaw", closed=False)
    geo.add((ring((0, 0, 1.632), 0.108, n=16), [tuple(range(16))]), WHITE, "M_Glow", "body", closed=False)

    bail = [Vector((0.160 * math.cos(a), 0, 1.700 + 0.150 * math.sin(a))) for a in (math.pi * i / 10 for i in range(11))]
    geo.add(tube(bail, 0.0110, n=6, up=(0, 1, 0)), scale_color(BAMBOO, 0.8), "M_Wood", "body")
    loop = [Vector((0.030 * math.sin(TAU * i / 10), 0, 1.872 - 0.030 * math.cos(TAU * i / 10))) for i in range(11)]
    geo.add(tube(loop, 0.0095, n=5, up=(0, 1, 0)), BRASS, "M_Wood", "body")


def add_cord(geo, rng):
    """The rope it once hung from, snapped short."""
    points = [Vector(p) for p in ((-0.012, 0, 1.900), (0.026, 0.006, 1.902), (0.052, 0.014, 1.866), (0.060, 0.022, 1.806), (0.064, 0.026, 1.740))]
    twist = speckle(ROPE, 0.7, 40)
    geo.add(tube(points, (0.012, 0.014, 0.014, 0.014, 0.016), n=6), twist, "M_Cloth", cord_weight)
    for i in range(4):
        spread = around(90 * i + rng.uniform(-20, 20), (0, 0, 0), 0.020, 0.020)
        end = points[-1] + spread + Vector((0, 0, -rng.uniform(0.05, 0.10)))
        add_strip(geo, strip([points[-1], points[-1].lerp(end, 0.5) + spread * 0.3, end], spread, [0.010, 0.009], camber=0.4, thickness=0.010), twist, cord_weight)


def cord_weight(p):
    return rig.blend("cord", "body", (p.z - 1.82) / 0.07)


# --- Rags -----------------------------------------------------------------------

# Angle and drop of each rag. Tatters hang from the bottom cap; ribbons are knotted
# to the top one and fall over the sides and back, clear of the face.
TATTERS = ((14, 0.42), (66, 0.33), (118, 0.44), (172, 0.35), (230, 0.45), (302, 0.38))
RIBBONS = ((82, 1.00), (138, 1.12), (206, 1.06), (270, 0.96))


def tatter_path(i):
    angle, drop = TATTERS[i]
    top, end = around(angle, (0, 0, 0.922), 0.105, 0.105), around(angle + 12, (0, 0, 0.922 - drop), 0.195, 0.195)
    return top, around(angle + 4, (0, 0, 0.922 - drop * 0.48), 0.142, 0.142), end


def ribbon_path(i):
    angle, drop = RIBBONS[i]
    return (around(angle, (0, 0, 1.720), 0.160, 0.160), around(angle, (0, 0, 1.560), 0.270, 0.270), around(angle + 3, (0, 0, 1.370), 0.322, 0.322),
            around(angle + 6, (0, 0, 1.100), 0.330, 0.330), around(angle + 10, (0, 0, 1.720 - drop), 0.340, 0.340))


def along(path, t):
    """Point on a smooth curve through `path`."""
    n = len(path) - 1
    i = min(int(t * n), n - 1)
    f = t * n - i
    p0, p1, p2, p3 = (path[max(0, min(n, i + k))] for k in (-1, 0, 1, 2))
    return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)


def add_rags(geo, rng):
    for kind, spec, path_of in (("tatter", TATTERS, tatter_path), ("ribbon", RIBBONS, ribbon_path)):
        for i, (angle, _) in enumerate(spec):
            path = path_of(i)
            rows = 7 if kind == "tatter" else 10
            points = [along(path, k / rows) for k in range(rows + 1)]
            outs = [around(angle + 10 * k / rows, (0, 0, 0.2), 1, 1) for k in range(rows + 1)]
            base = rng.uniform(0.042, 0.054) if kind == "tatter" else rng.uniform(0.040, 0.050)
            pinch = [1.0] * rows if kind == "tatter" else [0.45, 0.8, *([1.0] * (rows - 2))]
            widths = tear([base * w * (1 + 0.3 * k / rows) for k, w in enumerate(pinch)], rows, 0.55)
            cloth = strip(points, outs, widths, rng.choice((-0.8, -0.5, 0.5, 0.9)), 0.16, 0.3, 0.012, 0 if kind == "tatter" else 4, rng)
            dye = speckle(scale_color(CLOTH_COLD if i % 3 == 1 else CLOTH, rng.uniform(0.85, 1.25)), 0.45, 12, i)
            low, high = min(p.z for p in points), max(p.z for p in points)

            def tone(p, dye=dye, low=low, high=high):
                return mix(SOAKED, dye(p), smooth(low - 0.05, low + 0.75 * (high - low), p.z))

            add_strip(geo, cloth, tone, rag_weight(kind, i))


def rag_weight(kind, i):
    if kind == "tatter":
        top, middle, end = tatter_path(i)
        return rig.chain([("jaw", top + Vector((0, 0, 0.05))), (f"tatter_{i}a", top), (f"tatter_{i}b", middle), (None, end)], 0.05)
    knot, shoulder, _, low, end = ribbon_path(i)
    return rig.chain([("body", knot), (f"ribbon_{i}a", shoulder), (f"ribbon_{i}b", low), (None, end)], 0.09)


# --- Rig ------------------------------------------------------------------------

def bones():
    out = [
        ("root", None, (0, 0, 0), (0, 0, 0.2)),
        ("body", "root", (0, 0, MIDDLE), (0, 0, MIDDLE + 0.3)),
        ("jaw", "body", HINGE, (0, -0.24, MIDDLE - 0.20)),
        ("ember", "body", EMBER, EMBER + Vector((0, -0.12, 0))),
        ("cord", "body", (0.056, 0.018, 1.845), (0.066, 0.028, 1.660)),
        ("socket_core", "body", (0, 0, MIDDLE), (0, 0, MIDDLE + 0.1)),
        ("socket_muzzle", "body", (0, -0.36, MIDDLE - 0.09), (0, -0.46, MIDDLE - 0.09)),
    ]
    for i in range(len(TATTERS)):
        top, middle, end = tatter_path(i)
        out += [(f"tatter_{i}a", "jaw", top, middle), (f"tatter_{i}b", f"tatter_{i}a", middle, end)]
    for i in range(len(RIBBONS)):
        _, shoulder, _, low, end = ribbon_path(i)
        out += [(f"ribbon_{i}a", "body", shoulder, low), (f"ribbon_{i}b", f"ribbon_{i}a", low, end)]
    return [out[0], *((name, parent, Vector(head) - SINK, Vector(tail) - SINK) for name, parent, head, tail in out[1:])]


# --- Motion ---------------------------------------------------------------------

LOOSE = {f"tatter_{i}{k}": (1.15, 0.30, 0.75, 75) if k == "a" else (0.85, 0.30, 0.55, 80) for i in range(len(TATTERS)) for k in "ab"}
LOOSE |= {f"ribbon_{i}{k}": (1.05, 0.40, 0.85, 45) if k == "a" else (0.90, 0.32, 0.65, 75) for i in range(len(RIBBONS)) for k in "ab"}
LOOSE |= {"cord": (1.4, 0.25, 0.95, 70)}


def animate(arm):
    def clip(name, seconds, **options):
        return SwayClip(arm, name, seconds, LOOSE, **options)

    def pose(tilt=(-7, 0, 0), at=(0, 0, 0), swell=(1, 1), jaw=0.0, ember=(0, 0, 0), burn=0.55, churn=0):
        """A pose of the whole lantern.

        tilt, at  turn and move it
        swell     (width, height) scale
        jaw       how far the tear gapes, in degrees
        ember     where the fire has been pushed to, burn its size and churn its roll in degrees
        """
        wide, tall = swell
        return dict(body={"rot": tilt, "loc": at, "scale": (wide, tall, wide)}, jaw=(jaw, 0, 0),
                    ember={"rot": (0.4 * churn, churn, 0), "loc": ember, "scale": (burn,) * 3})

    REST = pose()

    idle = clip("idle", 2.0, loop=True, current=1.7)
    idle.key(0.0, **REST)
    idle.key(0.5, **pose((-9, 5, 5), (0.014, 0, 0.045), jaw=2))
    idle.key(1.0, **pose((-5, 0, 0), (0, 0, 0.004), (1.02, 0.985), 5))
    idle.key(1.5, **pose((-8, -5, -5), (-0.014, 0, -0.040), (0.99, 1.01), 2))
    idle.done()

    move = clip("move", 1.6, loop=True, wind=(0, 4.2, 0), current=1.7)
    move.key(0.0, **pose((9, 0, 0), (0, 0, 0.0), jaw=4))
    move.key(0.4, **pose((13, 11, 9), (0.045, 0, 0.055), (0.98, 1.03), 8))
    move.key(0.8, **pose((9, 0, 0), (0, 0, -0.01), jaw=4))
    move.key(1.2, **pose((13, -11, -9), (-0.045, 0, 0.055), (0.98, 1.03), 8))
    move.done()

    # Swells and tips back with the maw gaping while the fire gathers in it. The moment
    # it lets go the simulation has a bolt in the air, so the fire vanishes at once.
    maw = (0, -0.27, 0.15)
    windup = clip("bolt_windup", 0.8, current=1.7, wind=(0, 1.0, 0))
    windup.key(0.0, **REST)
    windup.key(0.16, **pose((10, 0, 0), (0, 0, -0.07), (0.93, 0.95), 0))
    windup.key(0.46, **pose((-25, 0, 0), (0, 0.05, 0.14), (1.20, 1.16), 21, maw, 0.80, 60))
    windup.key(0.56, **pose((-28, 0, 0), (0, 0.06, 0.16), (1.24, 1.20), 24, maw, 1.05, 110))
    windup.key(0.64, **pose((-27, 2, 0), (0.008, 0.06, 0.155), (1.22, 1.18), 23, maw, 1.00, 160))
    windup.key(0.72, **pose((-28, -2, 0), (-0.008, 0.06, 0.16), (1.26, 1.22), 25, maw, 1.18, 215))
    windup.key(0.80, **pose((-29, 0, 0), (0, 0.06, 0.16), (1.25, 1.21), 25, maw, 1.22, 270))
    windup.done()

    bolt = clip("bolt", 0.3, current=1.7, after=windup)
    bolt.key(0.0, **pose((-29, 0, 0), (0, 0.06, 0.16), (1.25, 1.21), 25, maw, 1.22, 270))
    bolt.key(0.05, **pose((16, 0, 0), (0, -0.10, 0.02), (0.88, 1.06), 34, (0, -0.60, 0.13), 0.45, 330))
    bolt.key(0.07, ember={"scale": (0.02,) * 3})
    bolt.key(0.09, **pose((20, 0, 0), (0, -0.09, 0.0), (0.90, 0.98), 30, burn=0.02))
    bolt.key(0.17, **pose((-4, 0, 0), (0, 0.07, 0.03), (1.04, 0.96), 12, burn=0.02))
    bolt.key(0.30, **pose((-6, 0, 0), (0, 0.02, 0.0), (1.0, 1.0), 5, burn=0.3))
    bolt.done()

    hurt = clip("hurt", 0.25, current=1.7, into=idle)
    hurt.key(0.0, **REST)
    hurt.key(0.05, **pose((-32, 9, 12), (0, 0.11, 0.03), (1.12, 0.80), 18))
    hurt.key(0.13, **pose((6, -5, -5), (0, 0.03, -0.02), (0.95, 1.08), 4))
    hurt.key(0.25, **REST)
    hurt.done()

    # Struck off its axis: it swings like a lantern on a snapped cord.
    stagger = clip("stagger", 0.6, current=1.7, into=idle)
    stagger.key(0.0, **REST)
    stagger.key(0.07, **pose((-36, 16, 24), (0.03, 0.13, 0.0), (1.13, 0.78), 22))
    stagger.key(0.22, **pose((14, -26, -20), (-0.05, 0.02, -0.17), (0.94, 1.07), 12))
    stagger.key(0.38, **pose((-14, 17, 10), (0.03, 0.02, -0.13), (1.03, 0.96), 16))
    stagger.key(0.50, **pose((-5, -7, -3), (-0.01, 0, -0.04), (0.99, 1.01), 5))
    stagger.key(0.60, **REST)
    stagger.done()

    # One last flare, then the frame buckles and it drops on its side, still grinning.
    death = clip("death", 0.7, floor=-HOVER)
    death.key(0.0, **REST)
    death.key(0.09, **pose((-20, 6, 10), (0, 0.04, 0.10), (1.20, 1.18), 26))
    death.key(0.17, **pose((-16, 14, 14), (0, 0.04, 0.07), (0.82, 0.92), 8))
    death.key(0.38, **pose((-34, 48, 24), (0.05, 0.02, -1.06), (0.96, 0.80), 16))
    death.key(0.46, **pose((-40, 60, 28), (0.07, 0.02, -1.07), (1.10, 0.52), 30))
    death.key(0.55, **pose((-38, 56, 26), (0.07, 0.02, -1.02), (1.02, 0.62), 24))
    death.key(0.66, **pose((-40, 60, 28), (0.07, 0.02, -1.08), (1.07, 0.54), 28))
    death.done()

    # Unwinds out of the pond.
    spawn = clip("spawn", 0.9, current=1.7, into=idle)
    spawn.key(0.0, root={"loc": (0, 0, -2.15), "rot": (0, 0, -170)}, **pose((4, 0, 0), swell=(0.86, 1.10)))
    spawn.key(0.30, root={"loc": (0, 0, -0.75), "rot": (0, 0, -95)}, **pose((6, 5, 0), swell=(0.86, 1.12)))
    spawn.key(0.50, root={"loc": (0, 0, 0.13), "rot": (0, 0, -30)}, **pose((-14, -5, 0), swell=(1.10, 0.96), jaw=16))
    spawn.key(0.70, root={"loc": (0, 0, -0.04), "rot": (0, 0, 6)}, **pose((-3, 3, 0), swell=(0.97, 1.02), jaw=2))
    spawn.key(0.90, root={"loc": (0, 0, 0), "rot": (0, 0, 0)}, **REST)
    spawn.done()


def bend_cloth(p):
    """Rags turn towards the sky. The soot inside looks out through the face, so nothing in there catches the light."""
    y = p.z + HOVER - MIDDLE
    inside = abs(y) <= HALF_HEIGHT and math.hypot(p.x, p.y) < girth(y) - 0.9 * LINING
    return Vector((0, -5, 5)) if inside else Vector((0, 0, 0.8))


def build(out_dir):
    rng = random.Random(11)
    geo = Geo()
    add_paper(geo)
    add_scorch(geo, rng)
    add_hoops(geo)
    add_inside(geo)
    add_caps(geo)
    add_cord(geo, rng)
    add_rags(geo, rng)

    geo.verts = [v - SINK for v in geo.verts]

    body = geo.build("wisp_body", sharp=50)
    scene.bake_ao([body], distance=0.35, strength=0.6)
    bend_shading(body.data, M_Cloth=bend_cloth, M_Glow=lambda _: Vector((0, 0, 0.7)))
    arm = rig.armature("wisp_rig", bones())
    rig.skin(body, arm)
    animate(arm)
    scene.export_glb(os.path.join(out_dir, "wisp.glb"), [arm], animated=True)
