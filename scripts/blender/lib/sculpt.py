"""Casts things in the round, such as the heads that guard a sword.

A Mould is a block of space that knows for each of its points how far away the
surface is, in metres and negative inside. Shapes are melted on or carved out of
it one after the other. Only a quarter is described: `x` runs from the middle to
the right and `f` from the middle to the front, which is -Y. The rest is its
reflection, so a cast has the same face on both sides of the blade. A beast in
profile is the same only in front and behind: its mould is `whole`.

Every shape is a function of (x, f, z) with the box it lies in.
"""

import math
from collections import namedtuple

import bpy
import numpy as np
import openvdb
from mathutils import Vector

from .paint import blurred
from .plates import curve, even

# `measure` gives distances, `low` and `high` are the corners of what is inside.
Shape = namedtuple("Shape", "measure low high")


# --- Shapes -------------------------------------------------------------------

def ball(centre, radii):
    """An egg whose axes lie along x, f and z."""
    c, r = np.asarray(centre, np.float32), np.asarray((radii,) * 3 if np.isscalar(radii) else radii, np.float32)

    def measure(x, f, z):
        out = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((f - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)
        return (out - 1) * r.min()

    return Shape(measure, c - r, c + r)


def rope(points, radius, steps=10):
    """A round strand along a curve. `radius` may be one number, or several spread evenly along it."""
    return leaf(points, radius, radius, steps, 2.0)


def leaf(points, width, height, steps=10, keel=1.35):
    """A strand along a curve that is `width` to either side and `height` to the front: a lock of hair, a flame, a brow.

    `keel` is its cross-section: 2 is an ellipse, and the closer to 1, the sharper the crest that runs along it.
    """
    line = [np.asarray(p, np.float32) for p in even(curve(points), steps)]
    at = np.linspace(0, 1, len(line))

    def spread(v):
        v = (v, v) if np.isscalar(v) else v
        return np.interp(at, np.linspace(0, 1, len(v)), v).astype(np.float32)

    wide, tall = np.maximum(spread(width), 6e-4), np.maximum(spread(height), 6e-4)

    def measure(x, f, z):
        best = None
        for a, b, w0, w1, h0, h1 in zip(line, line[1:], wide, wide[1:], tall, tall[1:]):
            e = b - a
            t = np.clip(((x - a[0]) * e[0] + (z - a[2]) * e[2] + (f - a[1]) * e[1]) / max(1e-12, float(e @ e)), 0, 1)
            w, h = w0 + (w1 - w0) * t, h0 + (h1 - h0) * t
            aside = np.hypot(x - a[0] - e[0] * t, z - a[2] - e[2] * t) / w
            ahead = np.abs(f - a[1] - e[1] * t) / h
            out = np.sqrt(aside ** 2 + ahead ** 2) if keel == 2.0 else (aside ** keel + ahead ** keel) ** (1 / keel)
            out = (out - 1) * np.minimum(w, h)
            best = out if best is None else np.minimum(best, out)
        return best

    pts, r = np.array(line), max(float(wide.max()), float(tall.max()))
    return Shape(measure, pts.min(0) - r, pts.max(0) + r)


# --- The mould ----------------------------------------------------------------

class Mould:
    """`width` to the right, `depth` to the front, and from `low` to `high`. `step` is the size of its grain. If it is `whole`, it reaches as far to the left."""

    def __init__(self, width, depth, low, high, step=0.0014, whole=False):
        self.step, self.low, self.whole = step, low, whole
        self.size = tuple(math.ceil(v / step) for v in (width * (1 + whole), depth, high - low))
        self.left = -self.size[0] * step / 2 if whole else 0.0
        # The grain lies half a step beside the mirrors, so that the surface meets them exactly.
        self.x, self.f, self.z = ((np.arange(n, dtype=np.float32) + 0.5) * step for n in self.size)
        self.x, self.z = self.x + self.left, self.z + low
        self.far = np.full(self.size, 1.0, np.float32)
        self.dye = np.zeros(self.size, np.uint8)

    def _window(self, shape, reach):
        at = []
        for axis, lo, hi in zip((self.x, self.f, self.z), shape.low, shape.high):
            a, b = np.searchsorted(axis, (lo - reach, hi + reach))
            at.append(slice(max(0, a - 1), min(len(axis), b + 1)))
        x, f, z = self.x[at[0]][:, None, None], self.f[at[1]][None, :, None], self.z[at[2]][None, None, :]
        return tuple(at), shape.measure(x, f, z)

    def add(self, shape, melt=0.004, dye=0):
        """Melts a shape on; `melt` is how far the seam flows. `dye` is a number the painter finds on its surface."""
        at, d = self._window(shape, melt + 3 * self.step)
        old = self.far[at]
        share = np.clip(0.5 + 0.5 * (old - d) / max(melt, 1e-6), 0, 1)
        self.dye[at] = np.where(d < old, dye, self.dye[at])
        self.far[at] = old + (d - old) * share - melt * share * (1 - share)
        return self

    def carve(self, shape, melt=0.002, dye=None):
        """Takes a shape away."""
        at, d = self._window(shape, melt + 3 * self.step)
        old = self.far[at]
        share = np.clip(0.5 + 0.5 * (old + d) / max(melt, 1e-6), 0, 1)
        if dye is not None:
            self.dye[at] = np.where(-d > old - self.step, dye, self.dye[at])
        self.far[at] = -d + (old + d) * share + melt * share * (1 - share)
        return self

    # --- What comes out -------------------------------------------------------------

    def pour(self, triangles):
        """The cast as (points, faces, normals), in Blender's axes, with about this many triangles."""
        # One quarter is enough, and a little of what is behind the mirrors, so that the surface runs on through them.
        some = 3
        aside = 0 if self.whole else some
        field = np.concatenate([self.far[some - 1::-1], self.far], axis=0) if aside else self.far
        field = np.concatenate([field[:, some - 1::-1], field], axis=1)
        grid = openvdb.FloatGrid(1.0)
        grid.copyFromArray(field)
        points, quads = grid.convertToQuads(isovalue=0.0)
        points = (points - (aside - 0.5, some - 0.5, -0.5)) * self.step + (self.left, 0, self.low)
        points[:, 1] *= -1
        slack = self.step * 0.05
        kept = np.all((points[quads][..., 0] > -slack - (9 if self.whole else 0)) & (points[quads][..., 1] < slack), axis=1)
        mirrors = (1,) if self.whole else (1, 0)
        verts, faces = _thinned(points, quads[kept][:, ::-1], triangles / 2 ** len(mirrors), slack * 4, mirrors)
        for axis in mirrors:
            verts, faces = _mirrored(verts, faces, axis, slack * 4)
        normals = self._normals(np.array(verts, np.float32))
        # Whatever way round the quads came: a face looks where its corners do.
        a, b, c = (np.array([verts[f[k]] for f in faces]) for k in range(3))
        looks = np.einsum("ij,ij->i", np.cross(b - a, c - a), sum(normals[[f[k] for f in faces]] for k in range(3)))
        faces = [f if way >= 0 else f[::-1] for f, way in zip(faces, looks)]
        return [Vector(v) for v in verts], faces, [Vector(n) for n in normals]

    def _normals(self, points):
        reach = self.step * 1.6
        out = np.zeros_like(points)
        for axis in range(3):
            step = np.zeros(3, np.float32)
            step[axis] = reach
            out[:, axis] = self._at(points + step) - self._at(points - step)
        return out / np.maximum(1e-9, np.linalg.norm(out, axis=1))[:, None]

    def _aside(self, x):
        """How far from its first grain a place is, across."""
        return x - self.left if self.whole else np.abs(x)

    def _at(self, points):
        """The distance at any point, read between the grains."""
        where = np.stack([self._aside(points[:, 0]), np.abs(points[:, 1]), points[:, 2] - self.low], 1) / self.step - 0.5
        where = np.clip(where, 0, np.array(self.size) - 1.001)
        i = where.astype(int)
        t = where - i
        out = 0
        for corner in range(8):
            o = np.array([corner & 1, corner >> 1 & 1, corner >> 2])
            j = np.minimum(i + o, np.array(self.size) - 1)
            out = out + self.far[j[:, 0], j[:, 1], j[:, 2]] * np.prod(np.where(o, t, 1 - t), axis=1)
        return out

    def seen(self, x, z, dyes=1):
        """What one sees of it from the front at every place of a picture: whether there is anything, how far it stands out in metres, and the share of every dye."""
        inside = self.far < 0
        # Seen from the front, the last grain inside is the first one met.
        last = self.size[1] - 1 - np.argmax(inside[:, ::-1], axis=1)
        there = inside.any(axis=1)
        i, k = np.indices(last.shape)
        ahead = np.minimum(last + 1, self.size[1] - 1)
        near, beyond = self.far[i, last, k], self.far[i, ahead, k]
        depth = np.where(there, (last + 0.5 + near / np.minimum(near - beyond, -1e-6)) * self.step, 0)
        dye = self.dye[i, last, k]

        u = np.clip(self._aside(x) / self.step - 0.5, 0, self.size[0] - 1.001)
        v = np.clip((z - self.low) / self.step - 0.5, 0, self.size[2] - 1.001)
        a, b = u.astype(int), v.astype(int)
        s, t = u - a, v - b

        def read(m):
            m = m.astype(np.float32)
            return (m[a, b] * (1 - s) + m[a + 1, b] * s) * (1 - t) + (m[a, b + 1] * (1 - s) + m[a + 1, b + 1] * s) * t

        cover = read(there)
        depth = read(depth) / np.maximum(cover, 1e-3)
        outside = (np.abs(x) > self.x[-1]) | (z < self.z[0]) | (z > self.z[-1])
        return np.where(outside, 0, cover), depth, [read(there & (dye == n)) for n in range(dyes)]


def _thinned(points, quads, triangles, slack, mirrors=(0, 1)):
    """Fewer triangles with the same shape. What lies on a mirror stays on it."""
    used, quads = np.unique(quads, return_inverse=True)
    points, quads = points[used], quads.reshape(-1, 4)
    mesh = bpy.data.meshes.new("cast")
    mesh.from_pydata(points.tolist(), [], quads.tolist())
    obj = bpy.data.objects.new("cast", mesh)
    bpy.context.scene.collection.objects.link(obj)
    fewer = obj.modifiers.new("fewer", "DECIMATE")
    fewer.ratio = min(1.0, triangles / (2 * len(quads)))
    fewer.use_collapse_triangulate = True
    out = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    verts = np.array([v.co for v in out.vertices])
    faces = [tuple(p.vertices) for p in out.polygons]
    for axis in mirrors:
        verts[np.abs(verts[:, axis]) < slack * 5, axis] = 0
    bpy.data.objects.remove(obj)
    for m in (mesh, out):
        bpy.data.meshes.remove(m)
    return verts.tolist(), faces


def _mirrored(verts, faces, axis, slack):
    """Adds the reflection of a mesh and joins both where they touch the mirror."""
    twin, out = {}, [tuple(v) for v in verts]
    for i, v in enumerate(verts):
        if abs(v[axis]) < slack:
            twin[i] = i
        else:
            twin[i] = len(out)
            out.append(tuple(-c if k == axis else c for k, c in enumerate(v)))
    # A face that lies in the mirror would only double itself.
    whole = [f for f in faces if any(twin[i] != i for i in f)]
    return out, whole + [tuple(twin[i] for i in reversed(f)) for f in whole]


def relief(depth, cover, radius):
    """How far every place stands out from what is around it."""
    around = blurred(depth * cover, radius) / np.maximum(blurred(cover, radius), 1e-3)
    return (depth - around) * cover
