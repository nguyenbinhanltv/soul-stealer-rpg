"""Soft shapes that melt into one another and are cut with rounded knives.

A lump of Clay is a list of steps, each a distance to a simple solid: negative
inside, positive outside. `shape` lays a grid over all of it and draws a skin
where the distance is zero, which gives the pair (verts, faces) that lib.geo
works with. Good for whatever has grown, such as a skull, and nothing for what
has edges.
"""

import bpy
import numpy as np
from mathutils import Euler, Vector


def _turn(degrees):
    return np.array(Euler([np.radians(a) for a in degrees]).to_matrix(), np.float64)


def ball(center, radii, rot=(0, 0, 0)):
    """An ellipsoid, turned by `rot` degrees about X, Y and Z."""
    c, r, m = np.array(center, float), np.array(radii if np.ndim(radii) else (radii,) * 3, float), _turn(rot)

    def distance(p):
        q = (p - c) @ m
        near = np.linalg.norm(q / r, axis=-1)
        slope = np.linalg.norm(q / (r * r), axis=-1)
        return near * (near - 1.0) / np.maximum(slope, 1e-9)

    return distance


def limb(points, radii):
    """A round rod along a line of points, as thick as the radii say."""
    pts = [np.array(p, float) for p in points]
    rs = [radii] * len(pts) if not np.ndim(radii) else list(radii)

    def distance(p):
        best = None
        for a, b, ra, rb in zip(pts, pts[1:], rs, rs[1:]):
            way = b - a
            t = np.clip(((p - a) @ way) / max(1e-9, way @ way), 0.0, 1.0)
            d = np.linalg.norm(p - a - t[..., None] * way, axis=-1) - (ra + (rb - ra) * t)
            best = d if best is None else np.minimum(best, d)
        return best

    return distance


def block(center, half, soft=0.03, rot=(0, 0, 0)):
    """A box with rounded edges."""
    c, h, m = np.array(center, float), np.array(half, float) - soft, _turn(rot)

    def distance(p):
        q = np.abs((p - c) @ m) - h
        return np.linalg.norm(np.maximum(q, 0.0), axis=-1) + np.minimum(q.max(axis=-1), 0.0) - soft

    return distance


def both(solid):
    """The same on either side of X = 0."""
    return lambda p: np.minimum(solid(p), solid(p * np.array((-1.0, 1.0, 1.0))))


def _melt(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b + (a - b) * h - k * h * (1.0 - h)


class Clay:
    def __init__(self):
        self.steps = []

    def add(self, solid, melt=0.05):
        self.steps.append((1, solid, melt))
        return self

    def cut(self, solid, melt=0.03):
        self.steps.append((-1, solid, melt))
        return self

    def distance(self, p):
        out = None
        for sign, solid, melt in self.steps:
            d = solid(p)
            if out is None:
                out = d
            elif sign > 0:
                out = _melt(out, d, melt)
            else:
                out = -_melt(-out, d, melt)
        return out

    def shape(self, low, high, cell, keep=1.0):
        """Verts and faces between two corners. `cell` is the size of the grid in metres, and `keep` the share of the triangles left at the end."""
        low, high = np.array(low, float), np.array(high, float)
        counts = np.ceil((high - low) / cell).astype(int) + 1
        axes = [low[i] + np.arange(counts[i]) * cell for i in range(3)]
        field = np.stack(np.meshgrid(*axes, indexing="ij"), axis=-1)
        f = self.distance(field.reshape(-1, 3)).reshape(field.shape[:3])
        verts, faces = _skin(f, low, cell)
        # Onto the surface itself: the grid only comes near to it.
        for _ in range(3):
            d = self.distance(verts)
            step = cell * 0.05
            slope = np.stack([self.distance(verts + step * axis) - d for axis in np.eye(3)], axis=-1) / step
            verts = verts - (d / np.maximum(np.einsum("ij,ij->i", slope, slope), 0.2))[:, None] * slope
        shape = [Vector(v) for v in verts.tolist()], [tuple(q) for q in faces.tolist()]
        return shape if keep >= 1.0 else thinned(shape, keep)


def _skin(f, low, cell):
    """Surface nets: one vertex in each cell the surface passes, one quad for each edge it crosses."""
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    size = tuple(n - 1 for n in f.shape)
    at = {c: f[c[0]:c[0] + size[0], c[1]:c[1] + size[1], c[2]:c[2] + size[2]] for c in corners}
    total, count = np.zeros((*size, 3)), np.zeros(size)
    for a in corners:
        for axis in range(3):
            if a[axis]:
                continue
            b = tuple(1 if i == axis else v for i, v in enumerate(a))
            fa, fb = at[a], at[b]
            crossed = (fa < 0) != (fb < 0)
            t = np.where(crossed, fa / np.where(crossed, fa - fb, 1.0), 0.0)
            for i in range(3):
                total[..., i] += np.where(crossed, a[i] + (t if i == axis else 0.0), 0.0)
            count += crossed
    used = count > 0
    number = np.full(size, -1, int)
    number[used] = np.arange(used.sum())
    base = np.stack(np.nonzero(used), axis=-1)
    verts = low + (base + total[used] / count[used][:, None]) * cell
    faces = []
    for axis in range(3):
        u, v = [i for i in range(3) if i != axis]
        ahead = [slice(None)] * 3
        ahead[axis] = slice(1, None)
        behind = [slice(None)] * 3
        behind[axis] = slice(None, -1)
        inside = f < 0
        crossed = inside[tuple(ahead)] != inside[tuple(behind)]
        edges = np.stack(np.nonzero(crossed), axis=-1)
        fits = (edges[:, u] > 0) & (edges[:, v] > 0) & (edges[:, u] < size[u]) & (edges[:, v] < size[v])
        edges = edges[fits]
        ring = []
        for du, dv in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            cells = edges.copy()
            cells[:, u] += du
            cells[:, v] += dv
            ring.append(number[tuple(cells.T)])
        faces.append(np.stack(ring, axis=-1))
    return verts, np.concatenate(faces)


def thinned(shape, keep):
    """The same shape with this share of its triangles, fewest where it is flat."""
    mesh = bpy.data.meshes.new("clay")
    mesh.from_pydata([v[:] for v in shape[0]], [], shape[1])
    obj = bpy.data.objects.new("clay", mesh)
    bpy.context.scene.collection.objects.link(obj)
    modifier = obj.modifiers.new("Decimate", "DECIMATE")
    modifier.ratio = keep
    done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out = [v.co.copy() for v in done.vertices], [tuple(p.vertices) for p in done.polygons]
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    return out
