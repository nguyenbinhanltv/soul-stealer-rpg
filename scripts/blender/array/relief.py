"""What an array master cuts into the ground, as a map that the light of the game shades. Started by build.mjs.

It is a drum of bronze unrolled: every row of the picture is one twelfth of a circle, and goes round without a seam. The first is the middle
with its star, as far as 1.86 m, with an even scale from the middle outwards. The next two are the rings of a small and of a great array.
There the scale grows with the distance, so a circle in it stays one. The last is the front of a stone that stands up.

Red and green say which way a place faces, sideways and outwards, blue how open it lies and alpha how much light stands in it. All of it is
worked out from heights in metres, cut the way a mason cuts: lines that are not quite straight, sloping sides, edges that have chipped.
"""
import json
import math
import sys

import numpy as np

o = json.loads(sys.argv[sys.argv.index('--') + 1])
SIDE, FINE = o['side'], o['fine']
S = SIDE * FINE
PIECES = 12
GROWS = math.tau / PIECES
WRAP = lambda d: d - np.round(d)
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
v, u = ((np.mgrid[0:S, 0:S].astype(np.float32) + 0.5) / S)


def noise(power, seed, lo, hi):
    """The same from every edge to the opposite one, as strong as 1 on the average."""
    f = np.hypot(np.fft.rfftfreq(S)[None] * S, np.fft.fftfreq(S)[:, None] * S)
    kept = np.where((f >= lo) & (f <= hi), np.maximum(f, 1e-3) ** -power, 0)
    n = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((S, S))) * kept, s=(S, S))
    return (n / n.std()).astype(np.float32)


class Row:
    """x and y are metres on the ground, seen from the middle of the piece: x goes round, y goes outwards."""

    def __init__(self, seed, radius, x, y, goes_round):
        self.radius, self.x, self.y, self.round = radius, x, y, goes_round
        self.high = np.zeros((S, S), np.float32)
        self.shine = np.zeros((S, S), np.float32)
        self.wanders = noise(1.7, seed, 2, 26) * 0.0021 + noise(1.0, seed + 1, 18, 120) * 0.0009
        self.chips = np.maximum(0, noise(1.2, seed + 2, 10, 90) - 1.5) * 0.007

    def cut(self, inside, deep, wall, shine=1.0):
        """`inside`: metres from the edge of the line, more than nothing within it. `wall`: how broad its sloping side is."""
        d = inside + self.wanders + self.chips
        t = np.clip(d / wall + 0.1, 0, 1)
        self.high = np.minimum(self.high, -deep * (0.55 * t + 0.45 * t * t * (3 - 2 * t)))
        self.shine = np.maximum(self.shine, ease(0.12, 0.8, d / wall) * shine)

    def ring(self, at, half, deep, wall, shine=1.0):
        self.cut(half - np.abs(self.radius - at), deep, wall, shine)

    def many(self, n):
        """Metres sideways from the nearest of `n` places in the piece, and which one it is."""
        k = np.floor(u * n)
        return ((u * n - k) - 0.5) / n * self.round, k

    def teeth(self, n, low, high, deep, wall, shine, down=False):
        x, _ = self.many(n)
        broad = self.round / n * 0.42
        t = (self.radius - low) / (high - low)
        t = 1 - t if down else t
        slant = math.hypot(1, 0.42 * 2.9 / n)
        self.cut(np.minimum(np.minimum((broad * (1 - t) - np.abs(x)) / slant, self.radius - low), high - self.radius), deep, wall, shine)

    def ladder(self, n, low, high, half, deep, wall, shine):
        x, _ = self.many(n)
        self.cut(np.minimum(half - np.abs(x), np.minimum(self.radius - low, high - self.radius)), deep, wall, shine)

    def eyes(self, n, at, size, deep, wall, shine):
        """Rings with a point in them, each tied to the next."""
        x, _ = self.many(n)
        y, apart = self.radius - at, at * GROWS / n
        far = np.hypot(x, y)
        self.cut(size * 0.15 - np.abs(far - size), deep, wall, shine)
        self.cut(size * 0.3 - far, deep, wall, shine)
        for k in (-1, 0, 1):
            a, long = x - (k + 0.5) * apart, math.hypot(apart, 1.84 * size)
            east, north = apart / long, -1.84 * size / long
            along, off = a * east + y * north, np.abs(a * north - y * east)
            self.cut(np.minimum(size * 0.11 - off, long / 2 - size * 0.42 - np.abs(along)), deep * 0.9, wall, shine)

    def shape(self, x, y, points):
        far = np.full((S, S), 9.0, np.float32)
        inside = np.zeros((S, S), bool)
        for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
            ex, ey, wx, wy = bx - ax, by - ay, x - ax, y - ay
            t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
            far = np.minimum(far, np.hypot(wx - ex * t, wy - ey * t))
            inside ^= ((ay > y) != (by > y)) & (x < ex * (y - ay) / (by - ay + 1e-12) + ax)
        return np.where(inside, far, -far)

    def birds(self, n, at, size, deep, wall, shine):
        """Those that fly round the drum: a long beak, a crest, a wing, a tail like a fan, and legs drawn back."""
        x, _ = self.many(n)
        x, y = x / size, (self.radius - at) / size
        for part in (
            [(0.50, 0.02), (0.26, 0.055), (0.20, 0.075), (0.12, 0.045), (0.02, 0.055), (-0.16, 0.04), (-0.21, 0.0), (-0.10, -0.05), (0.04, -0.055), (0.13, -0.01), (0.20, 0.022), (0.27, 0.018)],
            [(0.24, 0.07), (0.16, 0.085), (0.02, 0.17), (0.12, 0.06)],
            [(-0.13, 0.03), (-0.47, 0.10), (-0.43, 0.015), (-0.48, -0.06), (-0.13, -0.035)],
            [(0.08, 0.04), (0.03, 0.15), (-0.10, 0.26), (-0.32, 0.30), (-0.20, 0.18), (-0.14, 0.04)],
            [(0.05, -0.05), (-0.02, -0.15), (-0.18, -0.24), (-0.30, -0.25), (-0.17, -0.14), (-0.10, -0.045)],
        ):
            self.cut(self.shape(x, y, part) * size, deep, wall, shine)

    def scrolls(self, n, at, size, deep, wall, shine):
        """Two spirals that are one line, like water round a stone."""
        x, _ = self.many(n)
        y = self.radius - at
        half = size * 0.062
        for side in (-1, 1):
            px, py = side * (x - side * size * 0.98), side * y
            far, a = np.hypot(px, py), np.arctan2(py, px)
            for turn in range(3):
                b = a + math.tau * turn
                on = (b > -math.pi) & (b < math.tau * 1.55)
                line = size * (1.0 - 0.095 * (b + math.pi))
                self.cut(np.where(on & (line > size * 0.08), half - np.abs(far - line), -9), deep, wall, shine)

    def finish(self):
        """Wear, then which way it faces and how much of the sky it sees."""
        self.high += noise(1.1, 91, 8, 300) * np.where(self.high < -0.008, 0.0009, 0.0003)
        over = lambda a, dy, dx: np.roll(np.pad(a, ((S // 4,) * 2, (0, 0)), 'edge'), (-dy, -dx), (0, 1))[S // 4 : S // 4 + S]
        side = self.round / S
        up = np.gradient(self.radius, axis=0)
        slope_x = (np.roll(self.high, -1, 1) - np.roll(self.high, 1, 1)) / (2 * side)
        slope_y = np.gradient(self.high, axis=0) / up
        long = np.sqrt(1 + slope_x**2 + slope_y**2)
        ways = 20
        sky = np.zeros((S, S), np.float32)
        for k in range(ways):
            a = math.tau * k / ways
            highest = np.zeros((S, S), np.float32)
            for step in (1, 2, 3, 5, 7, 10, 14, 19, 26, 36, 50, 68):
                dx, dy = round(math.cos(a) * step), round(math.sin(a) * step)
                if dx or dy:
                    highest = np.maximum(highest, (over(self.high, dy, dx) - self.high) / np.hypot(dx * side, dy * up))
            sky += 1 - highest / np.sqrt(1 + highest**2)
        small = lambda a: a.reshape(SIDE, FINE, SIDE, FINE).mean((1, 3))
        return np.stack([small(-slope_x / long) * 0.5 + 0.5, small(-slope_y / long) * 0.5 + 0.5, small(sky / ways), small(self.shine)], -1)


def middle(edge):
    row = Row(11, v * edge, None, None, None)
    row.round = np.maximum(v * edge, 0.02) * GROWS
    r = row.radius
    x = (u - 0.5) * row.round
    # A star of twelve that has been left standing: the ground round it is cut away, and its edge is the deepest.
    half = np.interp(r, [0.0, 0.30, 0.92], [0.2, 0.082, 0.0]).astype(np.float32)
    slant = 0.95
    out = (np.abs(x) - half) * slant
    out = np.where(r < 0.27, -9, np.where(r > 0.92, np.hypot(x, r - 0.92), out))
    row.cut(np.minimum(np.minimum(out - 0.004, 0.034 - out), 1.0 - r), 0.045, 0.012, 1.0)
    row.cut(np.minimum(out - 0.002, 0.985 - r), 0.020, 0.018, 0.0)
    aside = row.round / 2 - np.abs(x)
    for k in range(3):
        row.cut(np.minimum(0.011 - np.abs((r - (0.60 + 0.115 * k)) - aside * 1.3) * 0.6, 0.03 + 0.028 * k - aside), 0.034, 0.008, 0.5)
    row.ring(1.02, 0.024, 0.050, 0.015)
    row.eyes(1, 1.225, 0.125, 0.034, 0.012, 0.8)
    row.ring(1.43, 0.018, 0.040, 0.012, 0.9)
    row.teeth(3, 1.475, 1.655, 0.034, 0.016, 0.45)
    row.ring(1.73, 0.026, 0.052, 0.016)
    return row.finish()


def small_ring(inner):
    r = inner * np.exp(GROWS * v)
    row = Row(23, r, None, None, r * GROWS)
    row.birds(1, 2.15, 0.86, 0.036, 0.013, 0.55)
    row.ring(2.42, 0.022, 0.050, 0.015)
    row.teeth(6, 2.465, 2.71, 0.040, 0.018, 0.45)
    # The channel that the light runs round in, as deep as a hand is broad.
    row.ring(2.90, 0.105, 0.15, 0.085)
    row.ring(2.76, 0.011, 0.028, 0.008, 0.5)
    return row.finish()


def great_ring(inner):
    r = inner * np.exp(GROWS * v)
    row = Row(37, r, None, None, r * GROWS)
    row.ring(3.255, 0.026, 0.055, 0.016)
    row.eyes(3, 3.50, 0.125, 0.038, 0.013, 0.8)
    row.ring(3.745, 0.026, 0.055, 0.016)
    row.scrolls(1, 4.09, 0.41, 0.046, 0.015, 0.85)
    row.ring(4.425, 0.026, 0.055, 0.016)
    row.teeth(6, 4.47, 4.72, 0.046, 0.022, 0.45)
    row.ring(4.915, 0.115, 0.17, 0.092)
    row.ring(4.775, 0.012, 0.030, 0.009, 0.5)
    return row.finish()


def front(wide, high):
    """The front of a standing stone: `radius` is how high it is."""
    row = Row(53, v * high, None, None, np.full((S, S), wide, np.float32))
    x, y = (u - 0.5) * wide, v * high
    edge = np.minimum(wide / 2 - np.abs(x), np.minimum(y, high - y))
    row.cut(0.008 - np.abs(edge - 0.045), 0.022, 0.007, 0.8)
    far = np.hypot(x, y - high * 0.66)
    for size in (0.125, 0.082):
        row.cut(0.0075 - np.abs(far - size), 0.026, 0.007, 0.9)
    row.cut(0.028 - far, 0.03, 0.010)
    a = np.arctan2(y - high * 0.66, x)
    off = np.abs(WRAP(a / math.tau * 12)) / 12 * math.tau * far
    row.cut(np.minimum(np.minimum(0.007 * (1.9 - far / 0.07) - off * 0.9, far - 0.02), 0.074 - far), 0.02, 0.005, 0.8)
    row.cut(np.where((y > 0.1 * high) & (y < 0.44 * high), 0.0085 - np.abs(x), -9), 0.03, 0.008)
    for k in range(5):
        at = high * (0.13 + 0.07 * k)
        row.cut(np.where(np.abs(x) < 0.11, 0.0065 - np.abs(y - at - np.abs(x) * 0.7), -9), 0.018, 0.006, 0.6)
    return row.finish()


rows = [middle(o['middle']), small_ring(o['small']), great_ring(o['great']), front(o['wide'], o['high'])]
(np.clip(np.concatenate(rows), 0, 1) * 255 + 0.5).astype(np.uint8).tofile(o['out'])
