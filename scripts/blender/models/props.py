"""Loose props for the pond: the stone lantern and its flame, lotus, and reeds, what blades break off paper and stone, and the peak that a
divine weapon raises.

Each stands on its own origin. All but the last three are placed by the anchors in diorama.glb.
"""

import math
import os
import random

from mathutils import Matrix, Vector, noise

from lib import scene
from lib.geo import TAU, Geo, lathe, loft, mix, rock, scale_color, srgb, tube

GRANITE, GRANITE_WARM, GRIME = srgb("#918f87"), srgb("#a3967f"), srgb("#45443c")
MOSS_DARK, MOSS_LIGHT = srgb("#4f6130"), srgb("#7f8f4d")
PAD_LIGHT, PAD_DARK, PAD_RIM = srgb("#6f9a4c"), srgb("#2f5f36"), srgb("#8a6a3a")
PETAL_TIP, PETAL_MID, PETAL_BASE = srgb("#e0608f"), srgb("#f6bccd"), srgb("#fbf0dc")
REED_ROOT, REED_LEAF, REED_TIP, CATTAIL = srgb("#46552a"), srgb("#8a9e4c"), srgb("#d2c07a"), srgb("#7a4c2c")

SIDES = 6
BROKEN_CORNER = 4


def ramp(a, b, x):
    """0 at a, 1 at b, smooth between; a may be larger than b."""
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def fbm(p, scale, seed):
    return noise.fractal(Vector(p) * scale + Vector((seed * 17.31, seed * 5.93, seed * 11.77)), 1.0, 2.0, 3)


def facings(verts, faces):
    """Area-weighted normal at every vertex."""
    out = [Vector() for _ in verts]
    for f in faces:
        a = verts[f[0]]
        n = sum(((verts[f[i]] - a).cross(verts[f[i + 1]] - a) for i in range(1, len(f) - 1)), Vector())
        for i in f:
            out[i] += n
    return [n.normalized() if n.length > 0 else Vector((0, 0, 1)) for n in out]


# --- The lantern --------------------------------------------------------------

def granite(p, n):
    """Speckled stone, streaked by rain, with moss on every ledge that holds water."""
    c = mix(GRANITE, GRANITE_WARM, 0.5 + 0.9 * fbm(p, 2.2, 3))
    c = scale_color(c, 1.0 + 0.24 * fbm(p, 5.0, 4) + 0.2 * fbm(p, 17.0, 5))
    around = (p.x * 9, p.y * 9, p.z * 0.8)
    c = mix(c, GRIME, 0.7 * ramp(0.02, 0.45, fbm(around, 1.0, 6)) * ramp(0.9, 0.3, n.z))
    side = 0.25 * p.y + 0.12 * p.x
    moss = ramp(0.2, 0.7, n.z + 0.5 * fbm(p, 4.0, 7)) * ramp(-0.18, 0.12, fbm(p, 2.6, 8) + side)
    return mix(c, mix(MOSS_DARK, MOSS_LIGHT, 0.5 + 0.9 * fbm(p, 9.0, 9)), 0.92 * moss)


def add_stone(geo, shape, wear=0.0):
    """Adds painted stone. `wear` is how deep, as a share of the radius, time has bitten into it."""
    verts, faces = shape
    if wear:
        for v in verts:
            bite = 1.0 - wear * ramp(0.05, 0.4, fbm(v, 5.5, 13))
            v.x, v.y = v.x * bite, v.y * bite
    geo.add((verts, faces), mat="M_Stone", closed=False)
    geo.colors[-len(verts):] = [granite(p, n) for p, n in zip(verts, facings(verts, faces))]


def hexagon(radius, z, steps=1, bow=0.0, lift=0.0):
    """Points round a hexagon with flats towards the front. `bow` pulls the sides in, `lift` raises the corners."""
    corners = [Vector((math.cos(TAU * i / SIDES), math.sin(TAU * i / SIDES), 0)) * radius for i in range(SIDES)]
    points = []
    for a, b in zip(corners, corners[1:] + corners[:1]):
        for k in range(steps):
            t = k / steps
            corner = abs(2 * t - 1) ** 2.4
            p = a.lerp(b, t) * (1.0 - bow * (1.0 - corner))
            points.append(Vector((p.x, p.y, z + lift * corner)))
    return points


def tiers(profile, steps=1):
    """A hexagonal stack from (radius, z) rows."""
    return loft([hexagon(r, z, steps) for r, z in profile], cap_start=False, cap_end=True)


def lotus_band(radius, z0, z1, count, flare, tuck):
    """A ring of carved petals bulging out between two heights."""
    n = count * 6
    rings = []
    for t, swell in ((0.0, 0.0), (0.25, 0.75), (0.6, 1.0), (0.85, 0.8), (1.0, 0.3)):
        ring = []
        for i in range(n):
            a = TAU * i / n
            petal = abs(math.cos(count * a / 2)) ** 0.6
            r = lerp(radius, radius + flare, t) + tuck * swell * petal
            dip = 0.012 * (1 - petal) * swell * (1 if flare < 0 else -1)
            ring.append(Vector((math.cos(a) * r, math.sin(a) * r, lerp(z0, z1, t) + dip)))
        rings.append(ring)
    return loft(rings, cap_start=False, cap_end=False)


def firebox_side(half, z0, z1, thick):
    """One wall of the light chamber: a frame round an arched opening, its outer face on y = 0 looking along -Y."""
    w, spring, crown, sill = half - 0.025, z1 - 0.082, z1 - 0.03, z0 + 0.02
    inner, outer = [(-w, sill), (w, sill), (w, spring)], [(-half, z0), (half, z0), (half, spring)]
    # Each point of the arch pairs with a point on the frame; the second and the second last take its corners.
    for angle, reach in ((38, 1.0), (72, 0.4), (108, -0.4), (142, -1.0)):
        a = math.radians(angle)
        inner.append((w * math.cos(a), spring + (crown - spring) * math.sin(a)))
        outer.append((half * reach, z1))
    inner.append((-w, spring))
    outer.append((-half, spring))
    n = len(inner)
    loops = ((outer, 0.0), (inner, 0.0), (inner, thick), (outer, thick))
    verts = [Vector((x, y, z)) for loop, y in loops for x, z in loop]
    faces = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(3)
             for i in range(n)]
    return verts, faces


def glazing_bar(x0, x1, z0, z1):
    """A thin bar of the lattice that holds the paper, seen from outside only."""
    verts = [Vector((x, y, z)) for y in (0.007, 0.02) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]
    return verts, [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7), (4, 5, 1, 0)]


def add_firebox(geo, z0, z1, radius):
    """Six arched windows, each with a cross of glazing bars."""
    apothem = radius * math.cos(math.pi / SIDES)
    half = radius * math.sin(math.pi / SIDES)
    bar = 0.006
    cross = z0 + (z1 - z0) * 0.62
    pieces = [firebox_side(half, z0, z1, 0.035), glazing_bar(-bar, bar, z0, z1),
              glazing_bar(-half, half, cross - bar, cross + bar)]
    for k in range(SIDES):
        turn = Matrix.Rotation(TAU * k / SIDES, 4, "Z") @ Matrix.Translation((0, -apothem, 0))
        for verts, faces in pieces:
            add_stone(geo, ([turn @ v for v in verts], faces))


def add_roof(geo, z):
    """A broad hexagonal roof: sagging slopes, corners that curl up, ribs along the hips. One corner has broken off."""
    steps = 6
    rows = [(0.20, 0.035, 0.0, 0.0), (0.33, 0.025, 0.07, 0.02), (0.452, 0.012, 0.18, 0.058),
            (0.465, 0.052, 0.18, 0.065), (0.39, 0.09, 0.13, 0.037), (0.31, 0.135, 0.08, 0.02),
            (0.23, 0.195, 0.03, 0.006), (0.155, 0.262, 0.0, 0.0), (0.115, 0.305, 0.0, 0.0)]
    add_stone(geo, loft([hexagon(r, z + h, steps, bow, lift) for r, h, bow, lift in rows], cap_start=False), wear=0.05)
    hip = [(0.10, 0.315), (0.165, 0.265), (0.24, 0.203), (0.32, 0.156), (0.4, 0.128), (0.462, 0.128), (0.5, 0.162),
           (0.498, 0.208), (0.466, 0.216)]
    radii = [0.03, 0.03, 0.03, 0.031, 0.034, 0.037, 0.034, 0.026, 0.014]
    for k in range(SIDES):
        out = Vector((math.cos(TAU * k / SIDES), math.sin(TAU * k / SIDES), 0))
        end = 6 if k == BROKEN_CORNER else len(hip)
        add_stone(geo, tube([out * r + Vector((0, 0, z + h)) for r, h in hip[:end]], radii[:end], 8))


def lantern_stone():
    """A garden lantern 1.9 m tall: stepped base, waisted shaft, lotus platform, firebox, swept roof and jewel."""
    geo = Geo()
    add_stone(geo, tiers([(0.40, -0.03), (0.40, 0.07), (0.38, 0.095), (0.345, 0.1), (0.345, 0.135), (0.328, 0.155),
                          (0.2, 0.158)], 5), wear=0.09)
    add_stone(geo, lotus_band(0.30, 0.15, 0.25, 12, -0.13, 0.03))
    # The shaft flares at both ends to reach over the petals it stands on and into the ones it carries.
    shaft = [(0.2, 0.245), (0.16, 0.262), (0.148, 0.285), (0.128, 0.36), (0.118, 0.47), (0.12, 0.535), (0.142, 0.55),
             (0.152, 0.575), (0.142, 0.6), (0.12, 0.615), (0.118, 0.68), (0.128, 0.78), (0.155, 0.86), (0.18, 0.885)]
    add_stone(geo, lathe(shaft, 24, cap_start=False, cap_end=False), wear=0.05)
    add_stone(geo, lotus_band(0.165, 0.88, 1.0, 12, 0.105, 0.03))
    add_stone(geo, tiers([(0.27, 0.975), (0.34, 0.98), (0.352, 0.995), (0.352, 1.03), (0.338, 1.047), (0.2, 1.05)], 5),
              wear=0.07)
    add_firebox(geo, 1.048, 1.39, 0.262)
    add_stone(geo, tiers([(0.18, 1.385), (0.28, 1.387), (0.295, 1.397), (0.295, 1.415), (0.24, 1.43)], 3))
    add_roof(geo, 1.41)
    finial = [(0.115, 1.7), (0.12, 1.73), (0.075, 1.745), (0.06, 1.76), (0.085, 1.785), (0.1, 1.81), (0.092, 1.845),
              (0.06, 1.872), (0.025, 1.89), (0.0, 1.905)]
    add_stone(geo, lathe(finial, 18, cap_start=False), wear=0.06)
    return geo.build("lantern_stone", sharp=47)


def lantern_light():
    """The paper drum inside the firebox. The game colours it and makes it glow."""
    geo = Geo()
    drum = loft([hexagon(r, z) for r, z in ((0.2, 1.06), (0.222, 1.1), (0.226, 1.22), (0.222, 1.34), (0.2, 1.375))])
    geo.add(drum, (1.0, 1.0, 1.0), "M_Glow")
    return geo.build("lantern_light")


# --- Lotus --------------------------------------------------------------------

def lotus_pad():
    """A floating leaf: notched, veined, its rim turned up and gently rippled."""
    veins, per = 13, 4
    notch = math.radians(17)
    columns = veins * per + 1
    radii = (0.045, 0.14, 0.24, 0.325, 0.385, 0.405)
    verts, faces, colors = [], [], []

    def point(i, r):
        t = i / (columns - 1)
        a = lerp(notch / 2, TAU - notch / 2, t) - math.pi / 2
        rim = ramp(0.2, 0.4, r)
        edge = 1.0 + 0.035 * math.sin(5 * a + 1) * rim + 0.02 * math.sin(11 * a) * rim
        pinch = 1.0 - 0.16 * math.exp(-min(t, 1 - t) * 34) * rim
        vein = abs(math.cos(math.pi * i / per))
        ripple = 0.6 + 0.4 * math.sin(4 * a + 0.6) + 0.25 * math.sin(9 * a)
        z = 0.006 + 0.05 * ripple * ramp(0.3, 0.42, r) ** 1.5 + 0.0055 * vein * ramp(0.42, 0.1, r)
        return Vector((math.cos(a) * r * edge * pinch, math.sin(a) * r * edge * pinch, z)), vein

    for r in radii:
        for i in range(columns):
            p, vein = point(i, r)
            verts.append(p)
            c = mix(PAD_DARK, PAD_LIGHT, 0.45 + 0.7 * fbm((*p.xy, 0), 5.0, 12) + 0.25 * ramp(0.35, 0.05, r))
            c = mix(c, scale_color(PAD_LIGHT, 1.35), 0.55 * vein ** 6 * ramp(0.42, 0.2, r))
            colors.append(mix(c, PAD_RIM, 0.75 * ramp(0.37, 0.41, r)))
    center = len(verts)
    verts.append(Vector((0, 0, 0.013)))
    colors.append(scale_color(PAD_LIGHT, 1.3))
    for k in range(len(radii) - 1):
        for i in range(columns - 1):
            a = k * columns + i
            faces.append((a, a + columns, a + columns + 1, a + 1))
    faces += [(center, i, i + 1) for i in range(columns - 1)]
    geo = Geo()
    geo.add((verts, faces), mat="M_Leaf", closed=False)
    geo.colors[:] = colors
    return geo.build("lotus_pad", sharp=180)


def lotus_petal(length, width, open_angle, cup, base, height):
    """A cupped petal rooted near the centre, leaning out by `open_angle` degrees from upright."""
    rows = ((0.0, 0.34), (0.2, 0.7), (0.45, 1.0), (0.7, 0.88), (0.88, 0.5), (1.0, 0.06))
    verts, faces, colors = [], [], []
    lean = math.radians(open_angle)
    reach, rise = base, height
    previous = 0.0
    for t, w in rows:
        # Petals leave the base steeply and curl back upright near the tip.
        angle = lean * (1.12 - 0.5 * t)
        reach += (t - previous) * length * math.sin(angle)
        rise += (t - previous) * length * math.cos(angle)
        previous = t
        for x in (-1.0, -0.5, 0.0, 0.5, 1.0):
            hollow = cup * (x * x) * w
            verts.append(Vector((x * w * width / 2, reach - hollow * math.cos(angle), rise + hollow * math.sin(angle))))
            c = mix(PETAL_BASE, PETAL_MID, ramp(0.05, 0.5, t))
            colors.append(scale_color(mix(c, PETAL_TIP, ramp(0.42, 1.0, t + 0.1 * abs(x))), 1.0 - 0.1 * (1 - abs(x))))
    for k in range(len(rows) - 1):
        for i in range(4):
            a = k * 5 + i
            faces.append((a, a + 5, a + 6, a + 1))
    return verts, faces, colors


def lotus_flower():
    """An open lotus, about 0.3 m across, resting on its pad."""
    rng = random.Random(5)
    geo = Geo()
    for count, length, width, angle, cup, base, height, phase in (
            (8, 0.135, 0.088, 74, 0.016, 0.03, 0.024, 0.0), (8, 0.13, 0.082, 54, 0.02, 0.027, 0.034, 0.5),
            (7, 0.118, 0.072, 34, 0.022, 0.022, 0.042, 0.2), (5, 0.098, 0.06, 16, 0.022, 0.016, 0.048, 0.6)):
        for i in range(count):
            verts, faces, colors = lotus_petal(length * rng.uniform(0.94, 1.06), width, angle + rng.uniform(-5, 5), cup,
                                               base, height)
            a = TAU * (i + phase) / count + rng.uniform(-0.06, 0.06)
            c, s = math.cos(a), math.sin(a)
            geo.add(([Vector((v.x * c - v.y * s, v.x * s + v.y * c, v.z)) for v in verts], faces), mat="M_Leaf",
                    closed=False)
            geo.colors[-len(verts):] = colors
    pod = lathe([(0.012, 0.03), (0.02, 0.06), (0.03, 0.082), (0.029, 0.088), (0.0, 0.087)], 10, cap_start=False)
    geo.add(pod, lambda p: mix(srgb("#8f9a3c"), srgb("#e3c65a"), ramp(0.06, 0.088, p.z)), "M_Leaf", closed=False)
    for i in range(14):
        a = TAU * (i + 0.5) / 14
        out = Vector((math.cos(a), math.sin(a), 0))
        geo.add(tube([out * 0.024 + Vector((0, 0, 0.05)), out * 0.042 + Vector((0, 0, 0.088 + 0.008 * (i % 2)))],
                     [0.0025, 0.0042], 3), srgb("#f0c44c"), "M_Leaf")
    return geo.build("lotus_flower", sharp=180)


# --- Reeds --------------------------------------------------------------------

def clump_normal(p):
    """Shades the clump as one soft bush seen from its front (-Y), whichever way a blade happens to face.

    A normal that points away from the camera would catch the full rim light and turn the blade white.
    """
    return Vector((p.x * 1.3, -0.75 + p.y * 0.5, 0.5 + 0.3 * p.z)).normalized()


def add_blade(geo, root, lean, height, width, turn, phase, droop):
    """A long folded leaf that arches over under its own weight."""
    out = Vector((math.cos(turn), math.sin(turn), 0))
    across = Vector((-out.y, out.x, 0))
    rows = 6
    verts, faces, data, colors = [], [], [], []
    for k in range(rows + 1):
        t = k / rows
        rise = height * t - 0.22 * droop * t ** 3
        middle = root + out * (lean * t + droop * t ** 3) + Vector((0, 0, rise))
        w = width * (0.55 + 0.9 * t) * (1 - t) ** 0.55 if t < 1 else 0.0
        for x, fold in ((-1, 0.0), (0, -0.35), (1, 0.0)):
            verts.append(middle + across * (x * w / 2) + out * (fold * w))
            data.append((t, phase))
            c = mix(REED_ROOT, REED_LEAF, ramp(0.0, 0.4, t))
            c = mix(c, REED_TIP, ramp(0.62, 1.0, t + 0.25 * phase - 0.12))
            colors.append(scale_color(c, 0.85 + 0.35 * phase + (0.12 if x == 0 else 0)))
    for k in range(rows):
        for i in range(2):
            a = k * 3 + i
            faces.append((a, a + 1, a + 4, a + 3))
    geo.add((verts, faces), mat="M_Leaf", closed=False, normals=[clump_normal(v) for v in verts])
    geo.data[-len(verts):] = data
    geo.colors[-len(verts):] = colors


def add_cattail(geo, root, lean, height, turn, phase):
    """A straight stalk with a brown velvet head."""
    def at(t):
        return root + Vector((math.cos(turn), math.sin(turn), 0)) * (lean * t * t) + Vector((0, 0, height * t))

    def sway(p):
        return min(1.0, max(0.0, (p.z - root.z) / height)), phase

    stalk = tube([at(t) for t in (0.0, 0.4, 0.75, 1.0)], [0.008, 0.007, 0.006, 0.003], 4)
    geo.add(stalk, lambda p: mix(REED_ROOT, REED_LEAF, ramp(0, 0.5, p.z)), "M_Leaf", data=sway)
    head = tube([at(t) for t in (0.76, 0.775, 0.83, 0.89, 0.91)], [0.008, 0.02, 0.022, 0.02, 0.007], 7)
    geo.add(head, lambda p: scale_color(CATTAIL, 1 + 0.25 * fbm(p, 14.0, 21)), "M_Leaf", data=sway)


def reeds():
    rng = random.Random(33)
    geo = Geo()
    for i in range(19):
        a, r = rng.uniform(0, TAU), 0.17 * math.sqrt(rng.random())
        height = rng.uniform(0.5, 0.98) * (1.0 - 0.9 * r)
        root = Vector((math.cos(a) * r, math.sin(a) * r, -0.04))
        lean, width, turn = rng.uniform(0.04, 0.2) + r * 0.6, rng.uniform(0.026, 0.04), a + rng.uniform(-0.7, 0.7)
        add_blade(geo, root, lean, height, width, turn, phase=rng.random(), droop=rng.uniform(0.05, 0.3))
    for i in range(4):
        a = TAU * (i + rng.uniform(-0.2, 0.2)) / 4
        root = Vector((math.cos(a) * 0.07, math.sin(a) * 0.07, -0.04))
        add_cattail(geo, root, rng.uniform(0.03, 0.12), rng.uniform(0.86, 1.13), a, rng.random())
    return geo.build("reeds", sharp=180)


# --- What breaks off ------------------------------------------------------------
#
# Both are thrown about by the dozen and tinted by the game, so their vertex colours are no colours:
# red holds how light a spot is, green how far it still glows from what broke it.

SCRAP_EDGE = ((-0.52, -0.16), (-0.30, -0.42), (0.02, -0.27), (0.20, -0.44), (0.47, -0.22), (0.36, 0.02),
              (0.55, 0.20), (0.24, 0.43), (0.06, 0.25), (-0.19, 0.46), (-0.34, 0.18), (-0.58, 0.13))


def paper_scrap():
    """Torn out of a lantern or an umbrella: curled, one crease across it, and eaten away by fire all the way round."""
    def curl(x, z):
        return 0.55 * x * x - 0.25 * z * z + 0.16 * abs(x + 0.4 * z)

    rows = ((1.0, (0.04, 1.0)), (0.80, (0.45, 0.25)), (0.62, (1.0, 0.0)))
    verts = [Vector((x * k, curl(x * k, z * k), z * k)) for k, _ in rows for x, z in SCRAP_EDGE] + [Vector((0, 0, 0))]
    n = len(SCRAP_EDGE)
    faces = [(a + i, a + (i + 1) % n, a + n + (i + 1) % n, a + n + i) for a in (0, n) for i in range(n)]
    faces += [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)]
    geo = Geo()
    geo.add((verts, faces), mat="M_Leaf", closed=False)
    geo.colors = [(shade * (0.9 + 0.1 * math.sin(7.0 * i)), glow, 0.0) for _, (shade, glow) in rows for i in range(n)] + [(0.92, 0.0, 0.0)]
    return geo.build("paper_scrap", sharp=180)


def rubble():
    """A block out of a body of stone, about a metre in radius. Its lower side is where it broke off."""
    verts, faces = rock((1.0, 0.84, 0.92), seed=23, subdivisions=2, roughness=0.18, cuts=10)
    level = -0.30
    fresh = [v.z < level for v in verts]
    verts = [Vector((v.x, v.y, level + 0.16 * fbm(v, 1.7, 5))) if low else v for v, low in zip(verts, fresh)]
    geo = Geo()
    for broken in (False, True):
        chosen = [f for f in faces if all(fresh[i] for i in f) == broken]
        index = {old: new for new, old in enumerate(sorted({i for f in chosen for i in f}))}
        shape = [verts[i] for i in index], [tuple(index[i] for i in f) for f in chosen]

        def paint(p):
            grain = 1.0 + 0.5 * fbm(p, 2.6, 8)
            if broken:
                return 0.5 * grain, ramp(0.95, 0.15, math.hypot(p.x, p.y)), 0.0
            # Its edges are worn, and the light seeps over the one it broke along.
            return 0.8 * grain * (0.82 + 0.25 * p.z), 0.45 * ramp(level + 0.22, level, p.z), 0.0

        geo.add(shape, paint, "M_Stone", closed=False)
    return geo.build("rubble", sharp=16)


def crag(height, girth, seed, loc=(0, 0), lean=(0, 0), sides=9):
    """One pinnacle of a cliff: ledges cut into it all the way up, and clefts that run down between its pillars."""
    levels = (-0.16, 0.0, 0.13, 0.16, 0.33, 0.37, 0.55, 0.60, 0.76, 0.80, 0.92, 1.0)
    girths = (1.12, 1.0, 0.93, 0.80, 0.75, 0.62, 0.56, 0.43, 0.38, 0.25, 0.17, 0.03)
    rng = random.Random(seed)
    # Every pillar keeps its depth from foot to top, or the clefts would not run down.
    depth = [1.0 + (0.16 if i % 2 else -0.17) + rng.uniform(-0.10, 0.10) for i in range(sides)]
    turn = [TAU * (i + rng.uniform(-0.22, 0.22)) / sides for i in range(sides)]
    rows = []
    for level, wide in zip(levels, girths):
        row = []
        for a, d in zip(turn, depth):
            r = girth * wide * lerp(d, 1.0, 0.35 * max(0.0, level)) * rng.uniform(0.93, 1.07)
            z = level + (rng.uniform(-0.025, 0.025) if 0.0 < level < 1.0 else 0.0)
            row.append(Vector((loc[0] + math.cos(a) * r + lean[0] * z, loc[1] + math.sin(a) * r + lean[1] * z, z * height)))
        rows.append(row)
    return loft(rows)


def stone_peak():
    """A mountain in small, a metre high: one pinnacle and two lower ones that lean on it. The game thrusts it out of the pond."""
    geo = Geo()
    for i, (height, girth, loc, lean) in enumerate((
            (1.0, 0.38, (0.0, 0.0), (0.05, -0.03)),
            (0.62, 0.29, (0.31, 0.11), (0.12, 0.05)),
            (0.44, 0.26, (-0.28, -0.17), (-0.12, -0.08)))):
        def paint(p, height=height, girth=girth, loc=loc, lean=lean, seed=41 + i):
            up = p.z / height
            off = math.hypot(p.x - loc[0] - lean[0] * up, p.y - loc[1] - lean[1] * up)
            cleft = ramp(0.0, -0.22, off / (girth * max(0.05, 1.0 - 0.95 * up)) - 1.0)
            grain = 1.0 + 0.45 * fbm(p, 7.0, seed)
            # Pale where the weather gets at it; what lifted it still glows deep in the clefts.
            return (0.42 + 0.55 * ramp(0.05, 0.9, p.z)) * grain * (1.0 - 0.45 * cleft), cleft * ramp(0.85, 0.15, up), 0.0

        geo.add(crag(height, girth, 11 + 7 * i, loc, lean), paint, "M_Stone")
    return geo.build("stone_peak", sharp=22)


def build(out_dir):
    lantern = lantern_stone()
    scene.bake_ao([lantern], distance=0.35, strength=0.8, rays=48, floor=0.0)
    flower, clump = lotus_flower(), reeds()
    scene.bake_ao([flower], distance=0.1, strength=0.55, rays=32)
    scene.bake_ao([clump], distance=0.25, strength=0.55, rays=32)
    scene.export_glb(os.path.join(out_dir, "props.glb"), [lantern, lantern_light(), lotus_pad(), flower, clump, paper_scrap(), rubble(), stone_peak()])
