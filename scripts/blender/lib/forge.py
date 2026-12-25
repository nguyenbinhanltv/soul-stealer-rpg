"""Forges a weapon: every part is cut as a mesh and painted in the same breath.

A Blade lies in the XZ plane with the middle of its grip at the origin, its
point along +Z and its cutting edge towards +X. Its picture shows it from -Y;
the other side wears the same picture. Parts that float are pieces of their own,
with a pivot and habits which the game reads (src/render/actors/living.ts).
"""

import math
from collections import namedtuple
from contextlib import contextmanager

import bpy
import numpy as np
from mathutils import Matrix, Vector

from .geo import TAU, Geo, lathe, loft, place, ring, rock, sphere, srgb
from .paint import Area, Canvas, bird_at, blend, blurred, cloud, comb, fract, plain, rings, rope, smoothstep, teeth
from .plates import WHITE, blunt, curve, cut, even, fill, halo, inset, plate, trace
from .sculpt import relief

SHINE = srgb("#f7fbff")
BRONZE, BRONZE_DARK, PATINA = srgb("#e8bd6a"), srgb("#4b3418"), srgb("#3d6f63")
# Old bronze that nobody touches: nearly black in the depths, and the green of deep water where light gets to it.
ABYSS, VERDIGRIS = srgb("#0e2322"), srgb("#3f8c7a")
INK = srgb("#0a0d12")

# Colours of steel: by the guard, near the point, and where the edge was hardened.
Steel = namedtuple("Steel", "low high temper")
# A mesh, the canvas it is painted on, and where it goes from there.
Part = namedtuple("Part", "geo canvas matrix")


def to_game(v):
    """From Blender's axes to those of the game. Exporters turn meshes, but not numbers."""
    return [v[0], v[2], -v[1]]


class Blade:
    def __init__(self, name, box, base, tip):
        self.name, self.base, self.tip = name, base, tip
        self.canvas = Canvas(name, *box)
        self.canvases = [self.canvas]
        self.parts = {}  # by piece, the weapon itself first
        self.lights = {}
        self.habits = []
        self.silks = []
        self.cleft = None  # half its width, and between which heights it closes
        self._work_on("")

    # --- Pieces -------------------------------------------------------------------

    def float(self, name, pivot=(0, 0, 0), axis=(0, 1, 0), spin=0.0, rush=0.0, bob=0.0, spread=(0, 0, 0), swing=0.0):
        """What follows floats. It is drawn where it is when the weapon has closed up.

        spin, rush  turns about `axis` in radians per second, at rest and in flight
        bob         metres it rises and sinks along the blade
        spread      where it goes when the weapon opens
        swing       radians it turns about `axis` when the weapon opens
        """
        self.habits += [*to_game(pivot), spin, *to_game(Vector(axis).normalized()), rush, *to_game(spread), swing, bob]
        self._work_on(name)

    def _work_on(self, name):
        self.piece = name
        self.geo = Geo()
        self.parts[name] = [Part(self.geo, self.canvas, None)]

    @contextmanager
    def apart(self, name, box, **fineness):
        """Cuts and paints something on a sheet of its own. Nothing of it shows until it is `put` somewhere."""
        before = self.canvas, self.geo
        self.canvas, self.geo = Canvas(f"{self.name}_{name}", *box, **fineness), Geo()
        self.canvases.append(self.canvas)
        part = Part(self.geo, self.canvas, None)
        try:
            yield part
        finally:
            self.canvas, self.geo = before

    def put(self, part, x=0.0, z=0.0, y=0.0, turn=(0, 0, 0), size=1.0):
        """Adds a copy of something made apart; `turn` in degrees about X, then Y, then Z."""
        matrix = Matrix.Translation((x, y, z))
        for axis, degrees in zip("ZYX", reversed(turn)):
            matrix = matrix @ Matrix.Rotation(math.radians(degrees), 4, axis)
        self.parts[self.piece].append(part._replace(matrix=matrix @ Matrix.Scale(size, 4)))

    def shine(self, loop, reach=0.05):
        """Light that burns along an outline."""
        self.lights.setdefault(self.piece, []).append(halo(loop, reach))

    def silk(self, at, length, width):
        """A ribbon that hangs from here. The game weaves it."""
        self.silks += [*to_game(at), length, width]

    # --- Metal and stone ------------------------------------------------------------

    def _base(self, loop):
        a = self.canvas.around(loop, 0.02)
        d = a.shape(loop)
        return a, d, a.ink(d)

    def _edge(self, area, spans):
        """Distance to the nearest sharpened stretch."""
        e = np.full(area.x.shape, 1.0, np.float32)
        for span in spans:
            if span.rim == 0:
                e = np.minimum(e, area.line(curve(span.points)[::3] + [span.points[-1]])[0])
        return e

    def steel(self, spans, half, tone, seed=0, temper=0.026, level=0.0, channels=(), shadow=True, smooth=True):
        """Folded steel with a temper line like a bank of cloud along the edge. If it is not `smooth`, every slope is a facet."""
        loop = plate(self.geo, spans, half, "M_Silver", channels, smooth=smooth)
        a, d, mask = self._base(loop)
        z0, z1 = min(p.y for p in loop), max(p.y for p in loop)
        grain = cloud(a.x * 34, a.z * 4.5, 3, seed)
        folds = 0.5 + 0.5 * np.sin(TAU * (cloud(a.x * 8, a.z * 2.4, 2, seed + 3) * 7 + grain * 0.7))
        color = blend(tone.low, tone.high, np.clip((a.z - z0) / (z1 - z0), 0, 1))
        color = color * (1 + 0.42 * (grain - 0.5) + 0.20 * (folds - 0.5))[..., None]
        e = self._edge(a, spans)
        bank = temper * (0.62 + 0.76 * cloud((a.x + a.z) * 15, (a.z - a.x) * 15, 2, seed + 5))
        color = blend(color, tone.temper, 0.78 * (1 - smoothstep(e, bank * 0.72, bank * 1.2)))
        color = blend(color, SHINE, 0.75 * np.exp(-((e - bank) / 0.0020) ** 2))
        keen = 1 - smoothstep(e, 0.0015, 0.0070)
        color = blend(color, SHINE, keen)
        if shadow:
            self.canvas.shade_under(a, mask)
        self.canvas.lay(a, mask, color, height=level + 1.6 * smoothstep(d, 0.0, 0.012), glow=0.24 * keen)
        return loop

    def bronze(self, spans, half, level=6.0, seed=0, border=0.0065, ground=0.35, gold=0.0, old=False):
        """Cast bronze: a raised, worn border round a field that has turned green, or nearly black if it is `old`."""
        loop = plate(self.geo, spans, half, "M_Bronze")
        a, d, mask = self._base(loop)
        raised = 1 - smoothstep(d, border, border * 1.45)
        self.canvas.shade_under(a, mask)
        color = blend(self._aged(a, ground + 0.5 * smoothstep(d, 0.03, 0.0), seed), self._metal(a, raised, seed, gold), raised) if old else self._metal(a, np.maximum(raised, ground), seed, gold)
        self.canvas.lay(a, mask, color, height=level + 1.3 * raised)
        return loop

    def _aged(self, a, up, seed=0):
        """Old bronze, from its depths, 0, to its heights, 1."""
        patches = cloud(a.x * 24, a.z * 24, 3, seed + 6)
        return blend(ABYSS, np.asarray(VERDIGRIS, np.float32) * (0.62 + 0.76 * patches)[..., None], np.clip(up, 0, 1))

    def _metal(self, a, raised, seed=0, gold=0.0):
        """What stands up is worn bright, what lies deep is dark and green."""
        worn = cloud(a.x * 30, a.z * 30, 3, seed + 11)
        deep = blend(BRONZE_DARK, PATINA, np.clip((cloud(a.x * 17, a.z * 17, 2, seed + 2) - 0.42) * 3.2, 0, 1) * (1 - 0.8 * gold))
        return blend(deep, np.asarray(BRONZE, np.float32) * (0.80 + 0.42 * worn)[..., None], np.clip(raised, 0, 1))

    def iron(self, spans, half, seed=0, low="#2e3641", high="#738297", level=0.0, edge=0.016):
        """Black iron from a fallen star: the grain of rock, a polished edge."""
        loop = plate(self.geo, spans, half, "M_Iron")
        a, d, mask = self._base(loop)
        color, grain, pits = self._ore(a, seed, low, high)
        e = self._edge(a, spans)
        chips = edge * (0.55 + 0.9 * cloud(a.x * 55, a.z * 55, 2, seed + 9))
        color = blend(color, srgb("#b9c7d6"), 0.85 * (1 - smoothstep(e, chips * 0.75, chips)))
        keen = 1 - smoothstep(e, 0.0020, 0.0065)
        color = blend(color, SHINE, keen)
        self.canvas.shade_under(a, mask)
        self.canvas.lay(a, mask, color, height=level + 2.6 * (grain - 0.5) - 1.2 * pits + 2.2 * smoothstep(d, 0, 0.012), glow=0.20 * keen)
        return loop

    def _ore(self, a, seed, low="#2e3641", high="#738297"):
        """Colour of rock, its grain and its pits."""
        grain = cloud(a.x * 21, a.z * 21, 5, seed)
        facet = cloud(a.x * 6.5, a.z * 5, 2, seed + 7)
        color = blend(srgb(low), srgb(high), np.clip(0.5 + 1.5 * (facet - 0.5) + 1.1 * (grain - 0.5), 0, 1))
        pits = smoothstep(cloud(a.x * 46, a.z * 46, 2, seed + 4), 0.66, 0.80)
        return color * (1 - 0.5 * pits)[..., None], grain, pits

    def jade(self, spans, half, seed=0, low="#5f9d8b", high="#e6fbf0", level=2.0, glow=0.10):
        """Milky stone with light inside."""
        loop = plate(self.geo, spans, half, "M_Jade")
        a, d, mask = self._base(loop)
        milk = cloud(a.x * 13, a.z * 8, 4, seed)
        color = blend(srgb(low), srgb(high), np.clip(0.35 + 1.5 * (milk - 0.35) + 0.5 * (1 - smoothstep(d, 0.0, 0.010)), 0, 1))
        self.canvas.lay(a, mask, color, height=level + 1.4 * smoothstep(d, 0, 0.010), glow=glow)
        return loop

    def light(self, spans, half):
        """A plate of nothing but light, which falls in strands like water."""
        loop = plate(self.geo, spans, half, "M_Jade")
        a = self.canvas.around(loop, 0.02)
        d = a.shape(loop)
        strands = cloud(a.x * 120, a.z * 5, 2, 5)
        self.canvas.lay(a, a.ink(d + 0.004), INK, height=0, glow=np.clip(0.55 + 0.9 * (strands - 0.25) + 0.3 * (1 - smoothstep(d, 0, 0.012)), 0.45, 1))
        return loop

    def storm(self, spans, half=0.003):
        """The dark floor of a cleft in which the game lets lightning run, see src/render/actors/storm.ts."""
        loop = plate(self.geo, spans, half, "M_Storm")
        a, d, mask = self._base(loop)
        self.canvas.lay(a, mask, blend(srgb("#0b1330"), INK, smoothstep(d, 0.0, 0.016)), height=-6, glow=0)
        return loop

    def ghost(self, spans, half, spine):
        """A blade of nothing but light: bright along its outline and along the line `spine`, clear in between."""
        loop = plate(self.geo, spans, half, "M_Jade")
        a = self.canvas.around(loop, 0.02)
        d = a.shape(loop)
        ridge = a.line(spine)[0]
        glow = 0.34 + 0.66 * np.maximum(1 - smoothstep(d, 0.0030, 0.0062), 1 - smoothstep(ridge, 0.0020, 0.0050))
        self.canvas.lay(a, a.ink(d + 0.004), INK, height=0, glow=glow)
        return loop

    def cast(self, mould, x=0.0, z=0.0, triangles=3000, seed=0, level=8.0):
        """Bronze cast in the round, painted from its own relief: what stands out is worn bright, what lies deep is dark. The dyes are those of heads.py."""
        verts, faces, normals = mould.pour(triangles)
        at = Vector((x, 0, z))
        self.geo.add(([v + at for v in verts], faces), WHITE, "M_Bronze", closed=False, normals=normals)
        a = self.canvas.around([(x - mould.x[-1], z + mould.z[0]), (x + mould.x[-1], z + mould.z[-1])], 0.004)
        cover, depth, (_, gold, eyes, throat) = mould.seen(a.x - x, a.z - z, 4)
        near, wide = (1000 * relief(depth, cover, r * self.canvas.fineness) for r in (0.0028, 0.0100))
        up = np.clip(0.34 + 0.30 * near + 0.07 * wide, 0, 1)
        # Only the sharpest crests are rubbed down to the metal.
        color = blend(self._aged(a, up, seed), self._metal(a, np.ones_like(up), seed, 1.0), 0.55 * smoothstep(near, 0.9, 2.2))
        color = blend(color, self._metal(a, 0.35 + 0.75 * up, seed, 1.0), gold)
        color = blend(color, ABYSS, 0.95 * throat)
        self.canvas.shade_under(a, cover)
        self.canvas.lay(a, cover, color, height=level + 0.55 * near + 0.10 * wide)
        self.canvas.lay(a, eyes, INK, glow=1.0)

    def pebble(self, size, seed):
        """A splinter of the same iron, for the middle of a sheet of its own."""
        verts, faces = rock(size, seed, 1, 0.22, 6)
        self.geo.add((verts, faces), WHITE, "M_Iron", smooth=False)
        c = self.canvas
        a = c.around([(c.x0, c.z0), (c.x0 + c.w / c.density, c.z0 + c.h / c.density)])
        c.lay(a, np.ones_like(a.x), self._ore(a, seed)[0], height=0)

    def feather(self, root, angle, length, width, tone, seed=0, half=0.0055):
        """A feather of steel that points `angle` degrees to the left of straight up. Returns its outline."""
        s, c = math.sin(math.radians(angle)), math.cos(math.radians(angle))

        def at(side, along):
            bent = side * width - 0.10 * length * along * along
            return Vector((root[0] + bent * c - along * length * s, root[1] + bent * s + along * length * c))

        right = [at(*p) for p in ((0.10, 0.0), (0.42, 0.12), (0.62, 0.42), (0.50, 0.74), (0.0, 1.0))]
        left = [at(*p) for p in ((0.0, 1.0), (-0.40, 0.80), (-0.52, 0.62))]
        notch = [at(*p) for p in ((-0.52, 0.62), (-0.30, 0.56), (-0.56, 0.42), (-0.46, 0.18), (-0.10, 0.0))]
        loop = self.steel([cut(right, width * 0.34), cut(left, width * 0.34), cut(notch[:3], width * 0.22), cut(notch[2:], width * 0.30), blunt([notch[-1], right[0]], 0.004)], half, tone, seed, temper=width * 0.22)
        self.line([at(0.0, 0.04), at(0.02, 0.5), at(0.0, 0.93)], [0.007, 0.005, 0.002], glow=0.9)
        return loop

    # --- Ornament on what is there already --------------------------------------------

    def _strip(self, points, width):
        line = [(p[0], p[1]) for p in curve(points)]
        a = self.canvas.around(line, width)
        d, along, side = a.line(line)
        soft = 1 / self.canvas.fineness
        total = sum(math.dist(p, q) for p, q in zip(line, line[1:]))
        ends = np.clip(np.minimum(along, total - along) / soft, 0, 1)
        return a, along, side, a.ink(width / 2 - d) * ends, soft

    def strip(self, points, width, motif, lift=1.3, tone="bronze", flip=False, seed=0, glow=None, gold=0.0):
        """A band of ornament along a line."""
        a, along, side, mask, soft = self._strip(points, width)
        v = side / width + 0.5
        raised = motif(along / width, 1 - v if flip else v, soft / width)
        if tone == "bronze":
            self.canvas.lay(a, mask, self._metal(a, raised, seed, gold), lift=lift * raised, glow=glow and glow * raised)
        else:
            # Cut into whatever it runs over.
            self.canvas.lay(a, mask * raised, tone, lift=-lift, glow=glow)

    def framed(self, points, width, motif, seed=0, **options):
        """A band of ornament between two raised lines."""
        self.strip(points, width, plain, 0.8, seed=seed)
        self.strip(points, width * 0.80, lambda u, v, s: np.zeros_like(u), -0.8, seed=seed)
        self.strip(points, width * 0.66, motif, seed=seed, **options)

    def vein(self, points, width, glow=1.0, rim=True):
        """A groove filled with light. `width` may be one number, or one for every point."""
        line = [(p[0], p[1]) for p in points]
        widths = list(width) if isinstance(width, (list, tuple)) else [width] * len(line)
        a = self.canvas.around(line, max(widths) + 0.01)
        reach = np.full(a.x.shape, -1.0, np.float32)
        for (p, q), (w0, w1) in zip(zip(line, line[1:]), zip(widths, widths[1:])):
            d, along, _ = a.line([p, q])
            size = math.dist(p, q) or 1e-9
            reach = np.maximum(reach, (w0 + (w1 - w0) * along / size) / 2 - d)
        if rim:
            self.canvas.lay(a, a.ink(reach + 0.0042) * 0.85, INK, lift=-1.2)
        self.canvas.lay(a, a.ink(reach), INK, glow=glow)

    def line(self, points, width, glow=1.0, rim=True):
        """A vein along a smooth curve; widths run evenly along it."""
        pts = even(curve(points), 6 * (len(points) - 1))
        if isinstance(width, (list, tuple)):
            at = np.linspace(0, len(width) - 1, len(pts))
            width = [float(w) for w in np.interp(at, range(len(width)), width)]
        self.vein(pts, width, glow, rim)

    def spots(self, centres, radius, glow=1.0, rim=True):
        """Inlaid dots of light."""
        for i, c in enumerate(centres):
            r0 = radius[i] if isinstance(radius, (list, tuple)) else radius
            a = self.canvas.around([c], r0 * 2)
            r, _ = a.polar(c)
            if rim:
                self.canvas.lay(a, a.ink(r0 * 1.5 - r), self._metal(a, np.ones_like(r)), lift=0.9)
                self.canvas.lay(a, a.ink(r0 * 1.12 - r), INK, lift=-1.2)
            self.canvas.lay(a, a.ink(r0 - r), INK, glow=glow)

    def moons(self, centres, radius, phases):
        """The moon as it waxes: `phases` from 0, new, to 1, full."""
        for c, phase in zip(centres, phases):
            a = self.canvas.around([c], radius * 2)
            r, _ = a.polar(c)
            self.canvas.lay(a, a.ink(radius * 1.28 - r), INK, lift=-1.1)
            dx, dz = a.x - c[0], a.z - c[1]
            shore = (1 - 2 * phase) * np.sqrt(np.clip(radius * radius - dz * dz, 0, None))
            self.canvas.lay(a, np.minimum(a.ink(radius - r), a.ink(dx - shore)), INK, glow=1.0)

    def birds(self, places, size, flip=False, glow=None, seed=0):
        """Birds of the drums, each at (x, z, heading in degrees)."""
        for x, z, heading in places:
            loop = bird_at((x, z), math.radians(heading), size, flip)
            a = self.canvas.around(loop, 0.01)
            mask = a.ink(a.shape(loop))
            if glow:
                self.canvas.lay(a, mask, INK, glow=glow)
            else:
                self.canvas.lay(a, mask, self._metal(a, np.ones_like(a.x), seed), lift=1.5)

    def turtle_shell(self, loop, cell, seed=0, glow=0.0):
        """Six-cornered plates over an area, with light in the seams if wanted."""
        a = self.canvas.around(loop)
        d = a.shape(loop)
        x, z = a.x / cell, a.z / cell
        q, r = x * 2 / 3, -x / 3 + z * math.sqrt(3) / 3
        s = -q - r
        rq, rr, rs = np.round(q), np.round(r), np.round(s)
        dq, dr, ds = np.abs(rq - q), np.abs(rr - r), np.abs(rs - s)
        rq = np.where((dq > dr) & (dq > ds), -rr - rs, rq)
        rr = np.where(~((dq > dr) & (dq > ds)) & (dr > ds), -rq - rs, rr)
        cx, cz = rq * 1.5, (rr + rq / 2) * math.sqrt(3)
        lx, lz = np.abs(x - cx), np.abs(z - cz)
        rim = np.minimum(math.sqrt(3) / 2 - lz, math.sqrt(3) / 2 - (lx * math.sqrt(3) / 2 + lz / 2))
        seam = 1 - smoothstep(rim, 0.07, 0.15)
        nest = smoothstep(rim, 0.36, 0.44) * (1 - smoothstep(rim, 0.50, 0.58))
        mask = a.ink(d - 0.006)
        self.canvas.lay(a, mask, self._metal(a, 0.95 - 0.95 * seam - 0.5 * nest, seed, 0.7), lift=2.2 * smoothstep(rim, 0.05, 0.6) - 0.6 * nest,
                        glow=glow * seam if glow else None)

    # --- Turned and round parts ---------------------------------------------------------

    def band(self, z, height, rx, ry, motif=teeth, level=7.0, seed=0, n=10):
        """A ferrule."""
        h = height / 2
        self.geo.add(loft([ring((0, 0, z + dz), rx * k, ry * k, n=n, power=2.5) for k, dz in ((0.86, -h), (1.0, -h * 0.55), (1.0, h * 0.55), (0.86, h))]), WHITE, "M_Bronze")
        self._drawn([(-rx, z - h), (rx, z - h), (rx, z + h), (-rx, z + h)], level, seed)
        self.strip([(-rx * 1.1, z), (rx * 1.1, z)], height * 0.60, motif, seed=seed)

    def _drawn(self, loop, level, seed=0, raised=1.0):
        a, d, mask = self._base(loop)
        self.canvas.shade_under(a, mask)
        self.canvas.lay(a, mask, self._metal(a, np.full_like(d, raised), seed), height=level)

    def grip(self, z0, z1, rx, ry, cord, skin, turns=7, n=8, rows=6):
        """Silk cord crossed over the skin of a ray."""
        self.geo.add(loft([ring((0, 0, z0 + (z1 - z0) * k / rows), rx * w, ry * w, n=n) for k in range(rows + 1)
                           for w in (0.93 + 0.12 * math.sin(math.pi * k / rows),)]), WHITE, "M_Cloth")
        loop = [(-rx * 1.1, z0), (rx * 1.1, z0), (rx * 1.1, z1), (-rx * 1.1, z1)]
        a, _, mask = self._base(loop)
        # The cord is seen going round: it runs steeper towards the sides.
        round_ = np.arcsin(np.clip(a.x / (rx * 1.08), -1, 1)) / math.pi
        t = (a.z - z0) / (z1 - z0) * turns
        over, under = np.abs(fract(t + round_ * 0.98) - 0.5), np.abs(fract(t - round_ * 0.98 + 0.5) - 0.5)
        width = 0.31
        top = 1 - smoothstep(np.minimum(over, under), width * 0.86, width)
        ridge = np.maximum(1 - over / width, 1 - under / width).clip(0, 1)
        thread = 0.86 + 0.28 * fract((t + round_ * np.where(over < under, 1, -1)) * 9)
        pearls = cloud(a.x * 170, a.z * 170, 1)
        color = blend(np.asarray(srgb(skin), np.float32) * (0.72 + 0.5 * pearls)[..., None], np.asarray(srgb(cord), np.float32) * thread[..., None], top)
        color = color * (1 - 0.45 * np.abs(round_) * 2)[..., None]
        self.canvas.lay(a, mask, color, height=2 + 3.4 * np.sqrt(ridge) * top)

    def lacquer(self, z0, z1, rx, ry, seed=0, n=12):
        """A grip of black lacquer between two sleeves of bronze with sawteeth, and thin rings round its middle."""
        rows = [(z0, 0.94), (z0 + 0.006, 1.0), (z1 - 0.006, 1.0), (z1, 0.94)]
        self.geo.add(loft([ring((0, 0, z), rx * k, ry * k, n=n) for z, k in rows]), WHITE, "M_Bronze")
        a, _, mask = self._base([(-rx * 1.05, z0), (rx * 1.05, z0), (rx * 1.05, z1), (-rx * 1.05, z1)])
        round_ = np.sqrt(np.clip(1 - (a.x / (rx * 1.02)) ** 2, 0, 1))
        shade = (0.020 + 0.030 * cloud(a.x * 30, a.z * 6, 2, seed)) * (0.45 + 0.9 * round_)
        self.canvas.lay(a, mask, np.stack([shade * 0.95, shade * 1.05, shade * 1.35], -1), height=3 + 4 * round_)
        sleeve = (z1 - z0) * 0.27
        for at, flip in ((z0 + sleeve / 2, False), (z1 - sleeve / 2, True)):
            self.framed([(-rx * 1.05, at), (rx * 1.05, at)], sleeve, teeth, seed=seed, flip=flip)
        for k in (-1, 0, 1):
            self.strip([(-rx * 1.05, (z0 + z1) / 2 + k * sleeve * 0.55), (rx * 1.05, (z0 + z1) / 2 + k * sleeve * 0.55)], 0.0055, plain, 1.2, seed=seed, gold=1.0)

    def hoop(self, centre, radius, thick, n=16, m=6, level=5.0, seed=0, motif=rope):
        """A ring that stands in the plane of the weapon."""
        verts, faces = [], []
        for i in range(n):
            a = TAU * i / n
            for j in range(m):
                b = TAU * j / m
                r = radius + thick * math.cos(b)
                verts.append(Vector((centre[0] + r * math.cos(a), thick * math.sin(b), centre[1] + r * math.sin(a))))
                faces.append((i * m + j, i * m + (j + 1) % m, (i + 1) % n * m + (j + 1) % m, (i + 1) % n * m + j))
        self.geo.add((verts, faces), WHITE, "M_Bronze")
        area = self.canvas.around([centre], radius + thick * 2)
        r, angle = area.polar(centre)
        across = (r - radius) / (2 * thick) + 0.5
        mask = area.ink(thick * 1.15 - np.abs(r - radius))
        raised = 0.35 + 0.65 * motif(angle * radius / (2 * thick), np.clip(across, 0, 1), 0.02)
        self.canvas.shade_under(area, mask, radius=0.008)
        self.canvas.lay(area, mask, self._metal(area, raised, seed), height=level + 2.5 * np.sqrt(np.clip(4 * across * (1 - across), 0, 1)))

    def bead(self, centre, radius, color="#dffbee", glow=0.45, mat="M_Jade", deep=1.0, tall=1.0, n=8, level=6.0):
        """A ball of jade or of light."""
        self.geo.add(place(sphere(radius, n, max(4, n // 2 + 1)), (centre[0], 0, centre[1]), scale=(1, deep, tall)), WHITE, mat)
        a = self.canvas.around([centre], radius * 1.8 * max(1, tall))
        r = np.hypot(a.x - centre[0], (a.z - centre[1]) / tall)
        spark = np.exp(-(((a.x - centre[0] + radius * 0.35) ** 2 + (a.z - centre[1] - radius * 0.4 * tall) ** 2) / (radius * 0.3) ** 2))
        mask = a.ink(radius * 1.08 - r)
        self.canvas.shade_under(a, mask, radius=0.006)
        ball = np.asarray(srgb(color), np.float32) * (0.55 + 0.55 * np.sqrt(np.clip(1 - (r / radius) ** 2, 0, 1)))[..., None]
        self.canvas.lay(a, mask, blend(ball, SHINE, 0.8 * spark), height=level, glow=glow)

    def turned(self, z, profile, n=10, level=6.0, seed=0, raised=0.85):
        """A pommel or spike from (radius, height) pairs, lowest first."""
        self.geo.add(place(lathe(profile, n), (0, 0, z)), WHITE, "M_Bronze")
        right = [(r, z + h) for r, h in profile]
        loop = right + [(-x, h) for x, h in reversed(right)]
        self._drawn(loop, level, seed, raised)
        a = self.canvas.around(loop)
        wide = np.interp(a.z, [h for _, h in right], [r for r, _ in right]).astype(np.float32)
        self.canvas.lay(a, 0.6 * a.ink(a.shape(loop)) * np.clip(np.abs(a.x) / wide, 0, 1) ** 2.5, BRONZE_DARK)
        # Two grooves where it is widest.
        r, h = max(right)
        for dz in (-0.0045, 0.0045):
            self.canvas.lay(a, 0.8 * a.ink(0.0012 - np.abs(a.z - h - dz)) * a.ink(a.shape(loop)), BRONZE_DARK, lift=-1.0)

    # --- The face of a drum -------------------------------------------------------------

    def drum(self, centre, radius, half, rays=12, birds=8, glow=0.0, level=6.0, seed=0, n=28, canvas=None):
        """A disc that is the face of a bronze drum: star, rings, birds in flight, sawteeth."""
        loop = [Vector((centre[0] + radius * math.sin(TAU * i / n), centre[1] + radius * math.cos(TAU * i / n))) for i in range(n)][::-1]
        plate(self.geo, [blunt([loop[i], loop[(i + 1) % n]], radius * 0.05, 0.6) for i in range(n)], half, "M_Bronze")
        draw_drum(self, centre, radius, rays, birds, glow, level, seed)

    def medal(self, centre, radius, half, rays=12, beads=24, level=6.0, seed=0, n=24):
        """A small drum with only its star, a ring of beads and a broad rim, which can still be read from afar."""
        loop = [Vector((centre[0] + radius * math.sin(TAU * i / n), centre[1] + radius * math.cos(TAU * i / n))) for i in range(n)][::-1]
        plate(self.geo, [blunt([loop[i], loop[(i + 1) % n]], radius * 0.07, 0.6) for i in range(n)], half, "M_Bronze")
        a = self.canvas.around([centre], radius * 1.1)
        r, angle = a.polar(centre)
        ray = np.abs(2 * fract(angle / TAU * rays + 0.5) - 1)
        to_bead = (fract(angle / TAU * beads) - 0.5) / beads * TAU * r
        raised = np.maximum.reduce([a.ink(radius * (0.19 + 0.42 * (1 - ray) ** 1.3) - r), a.ink(radius * 0.022 - np.abs(r - radius * 0.690)),
                                    a.ink(radius * 0.036 - np.hypot(to_bead, r - radius * 0.785)), a.ink(r - radius * 0.875)])
        mask = a.ink(radius - r)
        self.canvas.shade_under(a, mask)
        self.canvas.lay(a, mask, blend(self._aged(a, 0.32 * np.ones_like(r), seed), self._metal(a, np.ones_like(r), seed, 1.0), raised), height=level + 1.5 * raised)


def draw_drum(b, centre, radius, rays=12, birds=8, glow=0.0, level=6.0, seed=0):
    c = b.canvas
    a = c.around([centre], radius * 1.1)
    r, angle = a.polar(centre)
    p = r / radius
    px = 1 / (c.fineness * radius)

    def between(lo, hi):
        return np.clip(np.minimum(p - lo, hi - p) / px + 0.5, 0, 1)

    def band(lo, hi, motif, count):
        width = (hi - lo) * radius
        length = TAU * (lo + hi) / 2 * radius
        unit = {rings: 1.25, comb: 0.34, teeth: 0.62}[motif]
        # A whole number of repeats goes round.
        times = max(3, round(length / width / unit)) if count is None else count
        u = (angle / TAU + 0.5) * times * unit
        return motif(u, np.clip((p - lo) / (hi - lo), 0, 1), px / (hi - lo)) * between(lo, hi)

    mask = a.ink(radius - r)
    ray = np.abs(2 * fract(angle / TAU * rays + 0.5) - 1)
    star = np.clip((0.115 + 0.175 * (1 - ray) ** 1.25 - p) / px + 0.5, 0, 1)
    raised = star.copy()
    for at, w in ((0.315, 0.010), (0.350, 0.010), (0.490, 0.010), (0.520, 0.010), (0.745, 0.010), (0.775, 0.010), (0.875, 0.012)):
        raised = np.maximum(raised, between(at - w, at + w))
    raised = np.maximum(raised, band(0.365, 0.475, rings, None))
    raised = np.maximum(raised, band(0.790, 0.862, comb, None))
    raised = np.maximum(raised, between(0.905, 1.1))
    flock = np.zeros_like(raised)
    for i in range(birds):
        t = TAU * i / birds
        at = (centre[0] + math.sin(t) * radius * 0.632, centre[1] + math.cos(t) * radius * 0.632)
        loop = bird_at(at, -t, radius * min(0.40, 0.66 * TAU * 0.632 / birds))
        w = c.around(loop, 0.004)
        spot = np.zeros_like(c.height)
        spot[w.at] = w.ink(w.shape(loop))
        flock = np.maximum(flock, spot[a.at])
    raised = np.maximum(raised, flock)
    c.shade_under(a, mask)
    c.lay(a, mask, b._metal(a, raised, seed, 0.4), height=level + 1.5 * raised)
    if glow:
        c.lay(a, mask * np.maximum(star, 0.75 * flock) * glow, INK, glow=1.0)


# --- The formation ------------------------------------------------------------------

SECTORS = 12
"""The rings of the drum that turn by themselves: from, to, as shares of the radius."""
RINGS = ((0.0, 0.345), (0.345, 0.475), (0.475, 0.755), (0.755, 1.0))


def seal(name, w=232, h=512):
    """The face of a drum drawn in light, one sector of it unrolled: angles run across the picture, the radius up."""
    c = Canvas(name, 0, 0, w, h, density=1)
    turn = TAU / SECTORS
    # A little more than one sector, so that nothing shows where two of them meet.
    c.margin = 6
    angle = (c.x - w / 2) / (w - 2 * c.margin) * turn
    r = c.z / h
    c.x, c.z = r * np.sin(angle), r * np.cos(angle)
    c.fineness = h * c.fine
    a = Area(c, np.s_[:, :])
    ink = a.ink

    def ring(at, half):
        return ink(half - np.abs(r - at))

    def between(lo, hi):
        return ink(np.minimum(r - lo, hi - r))

    def band(lo, hi, motif, times, unit):
        return motif((angle / turn + 0.5) * times * unit, np.clip((r - lo) / (hi - lo), 0, 1), 1 / (c.fineness * (hi - lo))) * between(lo, hi)

    side = np.minimum(np.abs(angle) / (turn / 2), 1)
    ray = 0.105 + 0.200 * (1 - side) ** 1.15
    marks = ink(ray - r) * (0.55 + 0.45 * smoothstep(r, 0.0, 0.1))
    # Between two rays, the eye of a peacock's feather.
    for s in (-1, 1):
        x, z = 0.245 * math.sin(s * turn / 2), 0.245 * math.cos(turn / 2)
        d = np.hypot(c.x - x, c.z - z)
        marks = np.maximum(marks, np.maximum(ink(0.0045 - np.abs(d - 0.026)), ink(0.010 - d)))
    for at, half in ((0.328, 0.0045), (0.362, 0.0045), (0.458, 0.0045), (0.492, 0.0045), (0.738, 0.0045), (0.772, 0.0045), (0.905, 0.0075), (0.930, 0.0030)):
        marks = np.maximum(marks, ring(at, half))
    marks = np.maximum(marks, band(0.373, 0.447, rings, 2, 1.25))
    bird = bird_at((-0.006, 0.612), 0.05, 0.286)
    d = a.shape(bird)
    marks = np.maximum(marks, np.maximum(ink(d) * 0.55, ink(0.0040 - np.abs(d - 0.002))))
    marks = np.maximum(marks, ink(0.0050 - np.hypot(c.x - 0.063, c.z - 0.628)))
    marks = np.maximum(marks, band(0.785, 0.838, comb, 9, 0.34))
    marks = np.maximum(marks, band(0.846, 0.898, lambda u, v, soft: teeth(u, 1 - v, soft), 5, 0.62))
    marks = np.maximum(marks, ink(0.930 + 0.055 * (1 - np.abs(2 * fract(side * 1.5 + 0.5) - 1)) - r) * between(0.93, 1))
    soft = blurred(np.pad(marks, 40, mode="edge"), 9)[40:-40, 40:-40]
    c.rgb[:] = np.clip(0.92 * marks + 0.42 * soft, 0, 1)[..., None]
    c.cover[:] = 1
    return c


def build_seal(canvas, places, size, steps=3):
    """A disc of four rings that wears the unrolled picture. One metre in radius, facing -Y."""
    left, bottom = places[canvas.name]
    geo, piece = Geo(), []
    inner = canvas.w - 2 * canvas.margin
    for index, (lo, hi) in enumerate(RINGS):
        radii = [lo + (hi - lo) * k / 2 for k in range(3)]
        for sector in range(SECTORS):
            points, spots, faces = [], [], []
            for r in radii:
                for k in range(steps + 1):
                    angle = TAU * (sector + k / steps) / SECTORS
                    points.append((r * math.sin(angle), 0, r * math.cos(angle)))
                    spots.append(((left + canvas.margin + inner * k / steps) / size, (bottom + min(canvas.h - 1.5, max(1.5, r * canvas.h))) / size))
            for row in range(len(radii) - 1):
                for k in range(steps):
                    i = row * (steps + 1) + k
                    faces.append((i, i + 1, i + steps + 2, i + steps + 1))
            geo.add((points, faces), WHITE, "M_Jade", closed=False, normals=[(0, -1, 0)] * len(points))
            geo.data[-len(points):] = spots
            piece += [index] * len(points)
    obj = geo.build("seal")
    number_pieces(obj, piece)
    return obj


# --- All of them together -----------------------------------------------------------

def pack(canvases, size, gap=6):
    """Finds every sheet a place on one square: tall ones in rows, small ones on top of each other in what is left.

    Returns {name: (left, bottom)} in pixels.
    """
    places, shelves = {}, []  # [left, bottom, width left, height]
    top = gap
    for c in sorted(canvases, key=lambda c: (-c.h, -c.w, c.name)):
        w, h = c.w + gap, c.h + gap
        spot = next((s for s in shelves if s[2] >= w and s[3] >= h), None)
        if spot is None:
            if top + h > size or gap + w > size:
                raise ValueError(f"No room for {c.name} on {size} pixels")
            spot = [gap, top, size - gap, h]
            shelves.append(spot)
            top += h
        x, y, _, height = spot
        places[c.name] = (x, y)
        spot[0] += w
        spot[2] -= w
        if height - h > gap * 4:
            shelves.append([x, y + h, w, height - h])
    return places


def assemble(blade, places, size):
    """The Blender object: one mesh with the coordinates of the picture and, for every vertex, the piece it belongs to."""
    whole, piece = Geo(), []
    for index, parts in enumerate(blade.parts.values()):
        for geo, canvas, matrix in parts:
            left, bottom = places[canvas.name]
            geo.data = [((left + (v.x - canvas.x0) * canvas.density) / size, (bottom + (v.z - canvas.z0) * canvas.density) / size) for v in geo.verts]
            whole.merge(geo, matrix)
            piece += [index] * len(geo.verts)
    # What was cast in the round brings its own normals. All other edges stay as crisp as they are.
    given, whole.normals = whole.normals, [None] * len(whole.normals)
    obj = whole.build(f"blade_{blade.name}", sharp=38)
    if any(n is not None for n in given):
        corners = [0] * len(obj.data.loops)
        obj.data.loops.foreach_get("vertex_index", corners)
        obj.data.normals_split_custom_set([given[i][:] if given[i] is not None else (0, 0, 0) for i in corners])
    number_pieces(obj, piece)
    obj["base"], obj["tip"] = blade.base, blade.tip
    if blade.habits:
        obj["pieces"] = [float(v) for v in blade.habits]
    if blade.cleft:
        obj["cleft"] = [float(v) for v in blade.cleft]
    obj["silks"] = [float(v) for v in blade.silks]
    return obj


def build_light(blade):
    """The band of light round it. Its coordinates run from grip to point, and from the steel outwards."""
    geo, piece = Geo(), []
    names = list(blade.parts)
    for name, halos in blade.lights.items():
        for points, faces, out in halos:
            geo.add((points, faces), WHITE, "M_Jade", closed=False, normals=[(0, -1, 0)] * len(points))
            # The exporter turns pictures upside down, and takes this for a place in one.
            geo.data[-len(points):] = [((p.z - blade.base) / (blade.tip - blade.base), 1 - v) for p, v in zip(points, out)]
            piece += [names.index(name)] * len(points)
    obj = geo.build(f"light_{blade.name}")
    number_pieces(obj, piece)
    return obj


def build_ghosts(families, reach=0.055):
    """
    Flat shapes of the families for swords made of light. Each vertex knows how
    far along the sword it is, and how deep: 0 on the outline, 1 within, and -1
    where the light around it ends. `families` holds outlines and the width of
    their bright border, or None where every stretch brings its own.
    """
    geo, piece = Geo(), []

    def add(points, faces, depths, index):
        geo.add((points, faces), WHITE, "M_Jade", closed=False, normals=[(0, -1, 0)] * len(points))
        # The exporter turns pictures upside down, and takes this for a place in one.
        geo.data[-len(points):] = [(p.z, 1 - d) for p, d in zip(points, depths)]
        piece.extend([index] * len(points))

    for index, (spans, border) in enumerate(families):
        loop = trace([s._replace(bevel=border) for s in spans] if border else spans)
        crest = [q for q, _ in inset(loop)]
        n = len(loop)
        band = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        add([Vector((p.x, 0, p.y)) for p in [c.p for c in loop] + crest], band, [0.0] * n + [1.0] * n, index)
        points, faces, _ = fill(crest)
        add([Vector((p.x, 0, p.y)) for p in points], faces, [1.0] * len(points), index)
        points, faces, out = halo([c.p for c in loop], reach)
        add(points, faces, [-far for far in out], index)
    obj = geo.build("ghosts")
    number_pieces(obj, piece)
    return obj


def number_pieces(obj, piece):
    """Attributes whose names begin with an underscore are exported as they are."""
    numbers = obj.data.attributes.new("_piece", "FLOAT", "POINT")
    numbers.data.foreach_set("value", [float(p) for p in piece])


def to_srgb(rgb):
    return np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(np.clip(rgb, 0.0031308, 1), 1 / 2.4) - 0.055)


# What shines is nearly transparent, but never quite: an encoder forgets colours that nobody could see.
THINNEST = 0.06


def save_picture(canvases, places, size, path):
    """One picture of all sheets. The more a place shines, the more transparent it is."""
    out = np.zeros((size, size, 4), np.float32)
    out[..., 3] = 1
    for c in canvases:
        x, y = places[c.name]
        picture = c.developed()
        out[y:y + c.h, x:x + c.w, :3] = to_srgb(picture[..., :3])
        out[y:y + c.h, x:x + c.w, 3] = 1 - (1 - THINNEST) * picture[..., 3]
    image = bpy.data.images.new("blades", size, size, alpha=True)
    image.alpha_mode = "CHANNEL_PACKED"
    image.pixels.foreach_set(out.ravel())
    image.filepath_raw = path
    image.file_format = "WEBP"
    image.save(quality=88)
    strip_profile(path)


def strip_profile(path):
    """Leaves only the picture: without a colour profile there is nothing a browser could convert."""
    with open(path, "rb") as file:
        data = file.read()
    at, kept = 12, b""
    while at < len(data):
        kind, size = data[at:at + 4], int.from_bytes(data[at + 4:at + 8], "little")
        chunk = data[at:at + 8 + size + size % 2]
        if kind == b"VP8X":
            # Of its flags, only the one for transparency still holds.
            chunk = chunk[:8] + bytes([chunk[8] & 0x10]) + chunk[9:]
        if kind in (b"VP8X", b"ALPH", b"VP8 "):
            kept += chunk
        at += len(chunk)
    with open(path, "wb") as file:
        file.write(b"RIFF" + (4 + len(kept)).to_bytes(4, "little") + b"WEBP" + kept)
