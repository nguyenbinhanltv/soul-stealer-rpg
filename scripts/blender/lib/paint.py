"""Paints the picture of a model, in metres, from the same lines the mesh is made of.

A Canvas shows a thing from the front. Every mark on it is a mask with a colour,
and may raise the surface or make it glow. At the end the heights are turned
into light and shade, so that ornament looks cut into the metal. Rows run from
the bottom up, like UVs, and colours are linear.

Glow is kept in the transparency of the picture: opaque is dark, and what is
nearly transparent shines. The game gives it its colour.
"""

import math

import numpy as np

TAU = math.tau


def smoothstep(x, a, b):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def fract(x):
    return x - np.floor(x)


def blend(a, b, t):
    """Colours or numbers; `t` is a number or an array."""
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    if np.ndim(t) and (a.ndim == 1 or b.ndim == 1 or a.ndim > np.ndim(t)):
        t = t[..., None]
    return a + (b - a) * t


_LATTICE = np.random.default_rng(7).random((256, 256)).astype(np.float32)


def cloud(x, y, octaves=3, seed=0):
    """Soft noise from 0 to 1 with details of about one unit and smaller."""
    out, size, total = np.zeros_like(x), 1.0, 0.0
    for o in range(octaves):
        u, v = x * 2 ** o + seed * 17.3 + o * 5.1, y * 2 ** o + seed * 9.7 + o * 3.3
        i, j = np.floor(u).astype(np.int32), np.floor(v).astype(np.int32)
        fu, fv = u - i, v - j
        fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
        a, b = _LATTICE[j & 255, i & 255], _LATTICE[j & 255, (i + 1) & 255]
        c, d = _LATTICE[(j + 1) & 255, i & 255], _LATTICE[(j + 1) & 255, (i + 1) & 255]
        out += size * ((a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv)
        total += size
        size *= 0.5
    return out / total


def blurred(a, radius):
    """Three passes of a box, which come close to a bell curve."""
    r = max(1, int(round(radius)))
    for _ in range(3):
        for axis in (0, 1):
            pad = [(r + 1, r) if k == axis else (0, 0) for k in range(a.ndim)]
            total = np.cumsum(np.pad(a, pad, mode="edge"), axis=axis, dtype=np.float64)
            n = a.shape[axis]
            ahead = np.take(total, np.arange(2 * r + 1, n + 2 * r + 1), axis=axis)
            behind = np.take(total, np.arange(0, n), axis=axis)
            a = ((ahead - behind) / (2 * r + 1)).astype(np.float32)
    return a


# --- Where things are -----------------------------------------------------------

class Area:
    """A window of a canvas: the places of its pixels, and where it lies in the whole."""

    def __init__(self, canvas, at):
        self.canvas, self.at = canvas, at
        self.x, self.z = canvas.x[at], canvas.z[at]

    def ink(self, d):
        """A mask with soft borders from a distance in metres that is positive inside."""
        return np.clip(d * self.canvas.fineness + 0.5, 0.0, 1.0)

    def line(self, points, closed=False):
        """For every pixel: distance to a line, how far along it that is, and on which side (left is positive)."""
        pts = [(float(p[0]), float(p[1])) for p in points]
        if closed:
            pts.append(pts[0])
        best = np.full(self.x.shape, 1e9, np.float32)
        along, side = np.zeros_like(best), np.zeros_like(best)
        run = 0.0
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            ex, ez = bx - ax, bz - az
            size = math.hypot(ex, ez)
            if size < 1e-9:
                continue
            wx, wz = self.x - ax, self.z - az
            t = np.clip((wx * ex + wz * ez) / (size * size), 0.0, 1.0)
            dx, dz = wx - ex * t, wz - ez * t
            d = dx * dx + dz * dz
            near = d < best
            best = np.where(near, d, best)
            along = np.where(near, run + t * size, along)
            side = np.where(near, (ex * wz - ez * wx) / size, side)
            run += size
        d = np.sqrt(best)
        return d, along, np.copysign(d, side)

    def shape(self, loop):
        """Distance to a closed outline, positive inside."""
        inside = np.zeros(self.x.shape, bool)
        pts = [(float(p[0]), float(p[1])) for p in loop]
        for (ax, az), (bx, bz) in zip(pts, pts[1:] + pts[:1]):
            if az == bz:
                continue
            crosses = (az > self.z) != (bz > self.z)
            inside ^= crosses & (self.x < (bx - ax) * (self.z - az) / (bz - az) + ax)
        d, _, _ = self.line(loop, closed=True)
        return np.where(inside, d, -d)

    def polar(self, centre):
        """Distance from a point, and the angle there from straight up."""
        dx, dz = self.x - centre[0], self.z - centre[1]
        return np.hypot(dx, dz), np.arctan2(dx, dz)


class Canvas:
    """`density` pixels to the metre; painted at `fine` times that and reduced at the end."""

    def __init__(self, name, x0, z0, x1, z1, density=540, fine=2):
        self.name, self.x0, self.z0 = name, x0, z0
        self.density, self.fine, self.fineness = density, fine, density * fine
        self.w, self.h = math.ceil((x1 - x0) * density), math.ceil((z1 - z0) * density)
        xs = x0 + (np.arange(self.w * fine, dtype=np.float32) + 0.5) / self.fineness
        zs = z0 + (np.arange(self.h * fine, dtype=np.float32) + 0.5) / self.fineness
        self.x, self.z = np.meshgrid(xs, zs)
        size = self.x.shape
        self.rgb = np.zeros((*size, 3), np.float32)
        self.height, self.glow, self.cover = (np.zeros(size, np.float32) for _ in range(3))

    def around(self, points, reach=0.0):
        """The window that holds some points and `reach` metres more on every side."""
        xs, zs = [p[0] for p in points], [p[1] for p in points]
        k = self.fineness
        c0, c1 = int((min(xs) - reach - self.x0) * k) - 2, int((max(xs) + reach - self.x0) * k) + 3
        r0, r1 = int((min(zs) - reach - self.z0) * k) - 2, int((max(zs) + reach - self.z0) * k) + 3
        h, w = self.x.shape
        return Area(self, np.s_[max(0, r0):min(h, max(0, r1)), max(0, c0):min(w, max(0, c1))])

    def lay(self, area, mask, color=None, height=None, lift=None, glow=None):
        """Covers what the mask shows. `height` replaces the one below in millimetres, `lift` adds to it."""
        at = area.at
        if color is not None:
            self.rgb[at] = blend(self.rgb[at], color, mask)
        if height is not None:
            self.height[at] += (height - self.height[at]) * mask
        if lift is not None:
            self.height[at] += lift * mask
        if glow is not None:
            self.glow[at] += (glow - self.glow[at]) * mask
        elif color is not None:
            self.glow[at] *= 1 - mask
        self.cover[at] = 1 - (1 - self.cover[at]) * (1 - mask)

    def shade_under(self, area, mask, depth=0.55, radius=0.012):
        """Darkens what lies next to something that will be laid on top."""
        soft = blurred(mask, radius * self.fineness)
        self.rgb[area.at] *= (1 - depth * soft)[..., None]

    def developed(self, relief=0.55, light=(-0.5, 0.66)):
        """The finished picture: rows of colour and glow, `density` pixels to the metre."""
        k = self.fineness / 1000  # pixels to the millimetre
        dz, dx = np.gradient(blurred(self.height, 1), 1 / k)
        up = 1.0
        size = np.sqrt(dx * dx + dz * dz + up * up)
        lit = (-dx * light[0] - dz * light[1] + up) / size
        cavity = self.height - blurred(self.height, 0.004 * self.fineness)
        shade = 1 + relief * np.clip(lit - 1, -0.75, 0.9) + 0.10 * np.clip(cavity, -2.5, 2.5)
        rgb = self.rgb * np.clip(shade, 0.25, 1.9)[..., None]
        f = self.fine

        def reduced(a):
            return a.reshape(self.h, f, self.w, f, *a.shape[2:]).mean((1, 3))

        # Everything was laid on black, so colours at a border are dark by as much as it is thin.
        cover, rgb, glow = reduced(self.cover), reduced(rgb), reduced(self.glow)
        known = cover > 0.02
        rgb[known] /= cover[known][:, None]
        glow[known] /= cover[known]
        # Colour runs over the outlines, or the border of a mesh would show what is behind it.
        for _ in range(10):
            if known.all():
                break
            total, count = np.zeros_like(rgb), np.zeros_like(cover)
            shine = np.zeros_like(cover)
            for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
                near = np.roll(known, step, axis)
                total += np.roll(rgb, step, axis) * near[..., None]
                shine += np.roll(glow, step, axis) * near
                count += near
            fresh = ~known & (count > 0)
            rgb[fresh] = total[fresh] / count[fresh][:, None]
            glow[fresh] = shine[fresh] / count[fresh]
            known |= fresh
        return np.dstack([np.clip(rgb, 0, 1), np.clip(glow, 0, 1)])


# --- Ornament -------------------------------------------------------------------
#
# Bands from the bronze drums of Đông Sơn. Each takes how far along the band a
# pixel is, in widths of the band, and how far across, 0 to 1; it returns what
# stands up from the ground, 0 to 1. `soft` is the size of a pixel in the same unit.

def teeth(u, v, soft):
    """Sawteeth that stand on one border."""
    peak = 1 - np.abs(2 * fract(u / 0.62) - 1)
    return np.clip((peak - v) / (3 * soft) + 0.5, 0, 1)


def comb(u, v, soft):
    """Short bars side by side."""
    return np.clip((0.25 - np.abs(fract(u / 0.34) - 0.5)) * 0.34 / soft + 0.5, 0, 1)


def rings(u, v, soft):
    """Circles with a dot, joined by slanting lines."""
    cell = 1.25
    x, y = (fract(u / cell) - 0.5) * cell, v - 0.5
    r = np.hypot(x, y)
    out = np.clip((0.07 - np.abs(r - 0.33)) / soft + 0.5, 0, 1)
    out = np.maximum(out, np.clip((0.13 - r) / soft + 0.5, 0, 1))
    slant = np.abs((np.abs(x) - cell / 2) * 0.95 * np.sign(x) - y * 0.72) - 0.055
    return np.maximum(out, np.clip(-slant / soft + 0.5, 0, 1) * (r > 0.38))


_KEY = np.array([[int(c) for c in row] for row in (
    "11111111111110",
    "00000000000010",
    "01111111110010",
    "01000000010010",
    "01001111010010",
    "01001001010010",
    "01001000010010",
    "01001111110010",
    "01000000000010",
    "01111111111110",
)][::-1], np.float32)


def thunder(u, v, soft):
    """The squared spiral that has meant thunder since the bronze age."""
    h, w = _KEY.shape
    x, y = fract(u / (w / h)) * w, np.clip(v, 0, 0.9999) * h
    return _KEY[np.minimum(h - 1, y.astype(int)), np.minimum(w - 1, x.astype(int))]


def rope(u, v, soft):
    """A twisted cord."""
    return 0.5 + 0.5 * np.sin(TAU * (u / 0.7 + 0.55 * v)) * np.sqrt(np.clip(4 * v * (1 - v), 0, 1))


def plain(u, v, soft):
    return np.ones_like(u)


# A bird from the drums, flying to the right, one unit long: long bill, crest, spread wing, fan of a tail.
BIRD = [
    (0.50, 0.015), (0.27, 0.060), (0.235, 0.092), (0.13, 0.165), (0.180, 0.080), (0.09, 0.050), (0.03, 0.065),
    (-0.02, 0.31), (-0.13, 0.35), (-0.115, 0.245), (-0.205, 0.265), (-0.17, 0.165), (-0.25, 0.170), (-0.18, 0.062),
    (-0.30, 0.055), (-0.50, 0.120), (-0.455, 0.035), (-0.50, -0.040), (-0.30, -0.020),
    (-0.12, -0.085), (0.02, -0.070), (0.11, -0.012), (0.20, 0.018), (0.27, 0.018),
]


def bird_at(place, heading, size, flip=False):
    """The bird's outline somewhere on a canvas; `heading` in radians from the x axis."""
    c, s = math.cos(heading), math.sin(heading)
    m = -1 if flip else 1
    out = [(place[0] + size * (x * c - m * y * s), place[1] + size * (x * s + m * y * c)) for x, y in BIRD]
    return out[::-1] if flip else out
