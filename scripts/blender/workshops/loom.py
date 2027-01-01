"""Contour drawing in the game's bind coordinates. +Y is up and +Z the face.
The resulting quads, UVs, vertex paint and weights remain editable in Blender.
"""

from math import cos, pi, sin, tau

from mathutils import Vector

X, Y, Z = (Vector(v) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
SIDES = (-1, 1)


def linear(rgb):
    def f(n):
        v = n / 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(f((rgb >> s) & 255) for s in (16, 8, 0))


def uv(tile, u, v):
    """A 2% inset from each motif prevents bleeding through the first mip levels."""
    if tile is None:
        return 0.25, 0.75
    return ((tile % 2 + 0.02 + 0.96 * u) * 0.5, (1 - tile // 2 + 0.02 + 0.96 * v) * 0.5)


def curve(points, steps):
    """Interpolating spline, including its radii. No moving the ends off their sockets."""
    if steps < 2:
        return points
    rows = []
    for i in range(len(points) - 1):
        p, a, b, q = (
            points[max(0, min(i + j, len(points) - 1))] for j in (-1, 0, 1, 2)
        )
        for k in range(steps):
            t = k / steps
            rows.append(
                tuple(
                    a[j]
                    + 0.5
                    * t
                    * (
                        (b[j] - p[j])
                        + t
                        * (
                            2 * p[j]
                            - 5 * a[j]
                            + 4 * b[j]
                            - q[j]
                            + t * (3 * (a[j] - b[j]) + q[j] - p[j])
                        )
                    )
                    for j in range(len(a))
                )
            )
    return rows + [points[-1]]


def frame(axis, hint):
    v = Vector(hint)
    side = v - axis * axis.dot(v)
    if side.length_squared < 0.000001:
        side = axis.orthogonal()
    side.normalize()
    return side, side.cross(axis).normalized()


def shift(origin, dx=0, dy=0, dz=0):
    return Vector(origin) + Vector((dx, dy, dz))


def glint(rgb):
    return (rgb, 1)


def glaze(rgb):
    return (rgb, 2)


def stamp(tile, rgb=0xFFFFFF, finish=0):
    return (rgb, finish, tile)


def tone(mat, k):
    rgb, finish, tile = (mat, 0, None) if type(mat) is int else (*mat, None)[:3]
    return (*linear(rgb), finish, tile, k)


GOLD = glint(0xFFCE71)
BRASS = glint(0xC5803C)
UMBRA = glint(0x6E3627)
IVORY = 0xFFEBCA
PEARL = glaze(0xFFF2DA)
WHITE = 0xFFFFFF
CLOTH = 0x333047
INK = 0x19192A
HAIR = 0x262132
MAROON = 0x641930
RED = 0xC33925
CORD = 0xE04428
SKIN = 0xE2AF88
GLOW = (0xFF8925, 3)
EDGE = (0x352038, 4)


class Loom:
    def __init__(self):
        self.vertices, self.faces, self.uvs = [], [], []
        self.colors, self.weights, self.finishes = [], [], []

    def vertex(self, p, joint, dye, shade):
        r, g, b, finish, tile, k = dye
        k *= shade
        self.vertices.append((p[0], -p[2], p[1]))
        self.colors.append((r * k, g * k, b * k, 1.0))
        self.finishes.append(finish if tile is None else finish + 8)
        self.weights.append(joint if isinstance(joint, int) else tuple(joint))

    def surface(
        self,
        joint,
        mat,
        rows,
        *,
        wrap=True,
        caps=False,
        reverse=False,
        shade=None,
        mapping=None,
        double=False,
        light=1,
    ):
        """Index shared rings. Split the single UV seam on export, keeping smooth normals."""
        n, m = len(rows[0]), len(rows)
        if n < 2 or m < 2:
            raise ValueError("a contour requires two stations")
        cols = n if wrap else n - 1
        base = len(self.vertices)
        dye = tone(mat, light)
        tile = dye[-2]
        idx = lambda i, k: base + i * n + k % n

        for i, row in enumerate(rows):
            for k, p in enumerate(row):
                j = joint(i, k, p) if callable(joint) else joint
                self.vertex(p, j, dye, shade(i, k, p) if shade else 1.0)

        def face(order, coords):
            if reverse:
                order, coords = order[::-1], coords[::-1]
            self.faces.append(order)
            self.uvs.extend(coords)

        def tex(i, k):
            u, v = k / cols, i / (m - 1)
            return uv(tile, *(mapping(u, v) if mapping else (u, v)))

        for i in range(m - 1):
            for k in range(cols):
                face(
                    (idx(i, k), idx(i, k + 1), idx(i + 1, k + 1), idx(i + 1, k)),
                    (tex(i, k), tex(i, k + 1), tex(i + 1, k + 1), tex(i + 1, k)),
                )
        if wrap and caps:
            for i in (0, m - 1):
                if isinstance(caps, tuple) and not caps[int(i > 0)]:
                    continue
                # Separate cap normals from the contour at knife edges.
                start = len(self.vertices)
                for k in range(n):
                    p = rows[i][k]
                    self.vertex(
                        p, self.weights[idx(i, k)], dye, 0.86 if i == 0 else 1.0
                    )
                keys = list(range(n) if i else reversed(range(n)))
                face(
                    tuple(start + k for k in keys),
                    tuple(
                        uv(
                            tile,
                            0.5 + 0.44 * sin(k * tau / n),
                            0.5 + 0.44 * cos(k * tau / n),
                        )
                        for k in keys
                    ),
                )
        if double:
            self.surface(
                joint,
                mat,
                rows,
                wrap=wrap,
                reverse=not reverse,
                shade=shade,
                mapping=mapping,
                light=light * 0.8,
            )

    def turn(
        self,
        joint,
        mat,
        stations,
        n=12,
        *,
        folds=0,
        depth=0,
        seam=-pi,
        twist=0,
        deform=None,
        caps=True,
        **kw,
    ):
        """Stations bottom-to-top (height, x radius, z radius, centre x, centre z)."""
        rows = []
        for i, data in enumerate(stations):
            y, w = data[:2]
            h = data[2] if len(data) > 2 else w
            x, z = data[3:5] if len(data) > 3 else (0.0, 0.0)
            row = []
            for k in range(n):
                a = seam + k * tau / n
                r = 1 + depth * cos(folds * a + twist * i)
                p = Vector((x + w * r * sin(a), y, z + h * r * cos(a)))
                row.append(deform(p, a, i) if deform else p)
            rows.append(row)
        self.surface(joint, mat, rows, caps=caps, **kw)

    def sweep(
        self,
        joint,
        mat,
        stations,
        n=8,
        *,
        hint=X,
        steps=1,
        caps=True,
        folds=0,
        depth=0,
        twist=0,
        deform=None,
        **kw,
    ):
        """Parallel-transport contour along a spatial curve (x, y, z, w[, h])."""
        # A round section and an oval can be adjacent. Interpolate both radii.
        data = curve([(*s, s[3]) if len(s) == 4 else s for s in stations], steps)
        centers = [Vector(r[:3]) for r in data]
        rows = []
        for i, p in enumerate(centers):
            tangent = (
                centers[min(i + 1, len(data) - 1)] - centers[max(0, i - 1)]
            ).normalized()
            hint, across = frame(tangent, hint)
            w = max(0.0005, data[i][3])
            h = max(0.0005, data[i][4]) if len(data[i]) > 4 else w
            row = []
            for k in range(n):
                a = k * tau / n - pi
                r = 1.0 + depth * sin(folds * a + twist * i)
                v = p + (hint * (w * sin(a)) + across * (h * cos(a))) * r
                row.append(deform(v, a, i) if deform else v)
            rows.append(row)
        self.surface(joint, mat, rows, caps=caps, **kw)

    def line(self, joint, mat, points, r, n=6, **kw):
        self.sweep(joint, mat, [(*p, r) for p in points], n, **kw)

    def band(self, joint, mat, a, b, radius, n=10, **kw):
        self.line(joint, mat, [a, b], radius, n, **kw)

    def ball(self, joint, mat, p, size, n=10, levels=6, *, axis=Y, hint=X, **kw):
        axis = Vector(axis).normalized()
        if isinstance(size, (int, float)):
            size = (size, size, size)
        stations = []
        for i in range(levels + 1):
            a = (i / levels - 0.5) * (pi - 0.12)
            pos = Vector(p) + axis * (sin(a) * size[1])
            stations.append((*pos, cos(a) * size[0], cos(a) * size[2]))
        self.sweep(joint, mat, stations, n, hint=hint, **kw)

    def hoop(self, joint, mat, center, r, tube, *, axis=Y, hint=X, n=20, m=5, **kw):
        side, across = frame(Vector(axis).normalized(), hint)
        w, h = r if isinstance(r, tuple) else (r, r)
        rows = []
        for i in range(m + 1):
            t = i * tau / m
            row = []
            for k in range(n):
                a = k * tau / n
                pos = (
                    Vector(center)
                    + side * ((w + tube * cos(t)) * sin(a))
                    + across * ((h + tube * cos(t)) * cos(a))
                )
                row.append(pos + Vector(axis).normalized() * (tube * sin(t)))
            rows.append(row)
        self.surface(joint, mat, rows, **kw)

    def ribbon(
        self,
        joint,
        mat,
        stations,
        *,
        steps=1,
        cols=4,
        ridge=(0, 0, 0.01),
        ripple=0,
        double=True,
        **kw,
    ):
        """Rows (centre and vector to right selvedge), with a raised ridge."""
        rows = []
        for i, data in enumerate(curve(stations, steps)):
            p, span = Vector(data[:3]), Vector(data[3:])
            row = []
            for k in range(cols + 1):
                u = 2 * k / cols - 1
                row.append(
                    p
                    + span * u
                    + Vector(ridge) * (1 - abs(u) + ripple * sin(2 * pi * u + 0.4 * i))
                )
            rows.append(row)
        self.surface(joint, mat, rows, wrap=False, double=double, **kw)
