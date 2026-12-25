"""Paints a finished model all over: unwraps it, finds out for every pixel of its picture where on
the model that lies, and lets the model's own script colour it there.

Patterns are made from places in space, so they run on over every seam. The colours of the
vertices, with the shade between the parts already in them, are what the painting starts from. When
it is done they are white, and the picture holds everything.
"""

import math

import bpy
import numpy as np

from .forge import strip_profile, to_srgb
from .paint import smoothstep

# Pixels by which colour runs over the border of every island, for the smaller copies of the picture.
BLEED = 12

_LATTICE = np.random.default_rng(11).random((64, 64, 64)).astype(np.float32)


def noise3(p, scale=1.0, seed=0, octaves=3):
    """Soft noise from 0 to 1. `scale` is how many lumps there are to the metre, or one number for each axis."""
    q = p * np.asarray(scale, np.float32) + np.float32(seed * 7.31 + 100)
    out, size, total = np.zeros(p.shape[:-1], np.float32), 1.0, 0.0
    for o in range(octaves):
        u = q * 2 ** o + o * 5.17
        i = np.floor(u).astype(np.int64)
        f = u - i
        f = f * f * (3 - 2 * f)
        value = 0
        for corner in range(8):
            d = np.array([corner & 1, corner >> 1 & 1, corner >> 2 & 1])
            w = np.prod(np.where(d == 1, f, 1 - f), axis=-1)
            j = (i + d) & 63
            value = value + w * _LATTICE[j[..., 0], j[..., 1], j[..., 2]]
        out += size * value
        total += size
        size *= 0.5
    return out / total


def ridges(p, scale=1.0, seed=0, octaves=2):
    """Thin winding lines: 1 on a line, falling to 0 beside it."""
    return 1 - np.abs(2 * noise3(p, scale, seed, octaves) - 1)


def cells(p, scale=1.0, seed=0):
    """Scattered points: the distance to the nearest, how much further the next one is, and a number for each cell."""
    q = p * np.asarray(scale, np.float32) + np.float32(seed * 3.77 + 100)
    i = np.floor(q).astype(np.int64)
    first = np.full(p.shape[:-1], 9.0, np.float32)
    second, own = first.copy(), np.zeros_like(first)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                j = i + np.array([dx, dy, dz])
                k = j & 63
                at = [_LATTICE[(k[..., 0] + a) & 63, (k[..., 1] + b) & 63, (k[..., 2] + c) & 63] for a, b, c in ((0, 0, 0), (17, 5, 41), (29, 47, 3))]
                d = np.sqrt(sum((j[..., n] + at[n] - q[..., n]) ** 2 for n in range(3)))
                nearer = d < first
                second = np.where(nearer, first, np.minimum(second, d))
                own = np.where(nearer, at[0], own)
                first = np.where(nearer, d, first)
    return first, second - first, own


class Skin:
    """What the painter knows of every painted pixel, in one row each:

    p, n    place and direction on the model at rest
    rgb     colour, linear; paint by changing it
    data    the two free numbers the parts were given
    border  metres to the nearest edge where its sheet ends or folds back
    part    number of the group of faces it belongs to, as given in `parts`
    rough   how rough it is, as a share of what its material has

    `share` gives a part more or less of the picture than its size asks for.
    """

    def __init__(self, obj, parts, share=None, size=1024, angle=66.0, gap=0.0035):
        self.obj, self.size = obj, size
        mesh = obj.data
        group = np.asarray(parts, np.int32)
        self._unwrap(angle, gap, group, share or {})
        mesh.calc_loop_triangles()
        count = len(mesh.loop_triangles)
        loops, polys, slots = np.zeros(count * 3, np.int32), np.zeros(count, np.int32), np.zeros(count, np.int32)
        mesh.loop_triangles.foreach_get("loops", loops)
        mesh.loop_triangles.foreach_get("polygon_index", polys)
        mesh.loop_triangles.foreach_get("material_index", slots)
        loops = loops.reshape(-1, 3)
        vert = np.zeros(len(mesh.loops), np.int32)
        mesh.loops.foreach_get("vertex_index", vert)

        def read(items, name, width, dtype=np.float32):
            out = np.zeros(len(items) * width, dtype)
            items.foreach_get(name, out)
            return out.reshape(-1, width)

        uv = read(mesh.uv_layers["Atlas"].data, "uv", 2)
        free = read(mesh.uv_layers["Data"].data, "uv", 2) if "Data" in mesh.uv_layers else np.zeros_like(uv)
        places, colors = read(mesh.vertices, "co", 3), read(mesh.color_attributes["Color"].data, "color", 4)[:, :3]
        normals = read(mesh.corner_normals, "vector", 3)
        names = [m.name for m in mesh.materials]
        self.names = names

        owner = np.full((size, size), -1, np.int32)
        weights = np.zeros((size, size, 3), np.float32)
        for t in range(count):
            if names[slots[t]] == "M_Glow":
                continue
            (ax, ay), (bx, by), (cx, cy) = uv[loops[t]] * size - 0.5
            area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
            if abs(area) < 1e-9:
                continue
            x0, x1 = max(0, math.floor(min(ax, bx, cx))), min(size - 1, math.ceil(max(ax, bx, cx)))
            y0, y1 = max(0, math.floor(min(ay, by, cy))), min(size - 1, math.ceil(max(ay, by, cy)))
            x, y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
            wb = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area
            wc = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area
            w = np.stack([1 - wb - wc, wb, wc], -1)
            # Half a pixel beyond its border as well, or thin triangles would fall between the pixels.
            reach = 0.75 * max(math.hypot(bx - ax, by - ay), math.hypot(cx - bx, cy - by), math.hypot(ax - cx, ay - cy)) / abs(area)
            inside = (w > -reach).all(-1)
            sure = (w >= 0).all(-1)
            at = np.s_[y0:y1 + 1, x0:x1 + 1]
            take = inside & (sure | (owner[at] < 0))
            owner[at] = np.where(take, t, owner[at])
            weights[at] = np.where(take[..., None], np.clip(w, 0, 1), weights[at])
        self.known = owner >= 0
        tri = owner[self.known]
        w = weights[self.known]
        w = w / w.sum(-1, keepdims=True)
        corner = loops[tri]

        def spread(values):
            return (values[corner] * w[..., None]).sum(1)

        self.p = spread(places[vert])
        self.n = spread(normals)
        self.n /= np.maximum(1e-6, np.linalg.norm(self.n, axis=-1, keepdims=True))
        self.rgb = spread(colors[vert])
        self.data = spread(free)
        self.border = self._borders(places, vert[corner[:, 0]])
        self.part = group[polys[tri]]
        self.material = slots[tri]
        self.rough = np.ones(len(self.p), np.float32)
        side = np.linalg.norm(np.cross(places[vert[corner[:, 1]]] - places[vert[corner[:, 0]]], places[vert[corner[:, 2]]] - places[vert[corner[:, 0]]]), axis=-1)
        flat = np.abs(np.cross(uv[corner[:, 1]] - uv[corner[:, 0]], uv[corner[:, 2]] - uv[corner[:, 0]])) * size * size
        print(f"{obj.name}: {self.known.mean():.0%} of the picture used, {math.sqrt(np.median(flat / np.maximum(side, 1e-12))):.0f} pixels to the metre", flush=True)

    def of(self, material):
        return self.material == self.names.index(material) if material in self.names else np.zeros(len(self.p), bool)

    def lay(self, mask, color):
        """Covers what the mask shows, 0 to 1."""
        self.rgb += (np.asarray(color, np.float32) - self.rgb) * mask[:, None]

    def tone(self, factor):
        """Makes it lighter or darker."""
        self.rgb *= factor[:, None]

    def gloss(self, mask, rough):
        """Smooths what the mask shows: water, lacquer, worn stone."""
        self.rough += (rough - self.rough) * mask

    def save(self, path, quality=86):
        """Writes the picture, and takes the colours off the vertices."""
        size = self.size
        out = np.zeros((size, size, 4), np.float32)
        out[self.known, :3] = to_srgb(np.clip(self.rgb, 0, 1))
        # Never quite transparent: an encoder forgets colours that nobody could see. In few steps, as transparency is kept without loss.
        out[self.known, 3] = np.clip(np.round(self.rough * 8) / 8, 0.25, 1)
        known = self.known.copy()
        for _ in range(BLEED):
            total, count = np.zeros_like(out), np.zeros((size, size), np.float32)
            for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
                near = np.roll(known, step, axis)
                total += np.roll(out, step, axis) * near[..., None]
                count += near
            fresh = ~known & (count > 0)
            out[fresh] = total[fresh] / count[fresh][:, None]
            known |= fresh
        out[~known] = out[self.known].mean(0)
        image = bpy.data.images.new("skin", size, size, alpha=True)
        image.alpha_mode = "CHANNEL_PACKED"
        image.pixels.foreach_set(out.astype(np.float32).ravel())
        image.filepath_raw = path
        image.file_format = "WEBP"
        image.save(quality=quality)
        strip_profile(path)

        mesh = self.obj.data
        colors = np.ones(len(mesh.vertices) * 4, np.float32)
        mesh.color_attributes["Color"].data.foreach_set("color", colors)
        if "Data" in mesh.uv_layers:
            mesh.uv_layers.remove(mesh.uv_layers["Data"])
        for material in mesh.materials:
            # Tells the game what the transparency of the picture means.
            material["wear"] = 1

    def _unwrap(self, angle, gap, group, share):
        mesh = self.obj.data
        atlas = mesh.uv_layers.new(name="Atlas")
        mesh.uv_layers.active = atlas
        atlas.active_render = True
        bpy.ops.object.select_all(action="DESELECT")
        self.obj.select_set(True)
        bpy.context.view_layer.objects.active = self.obj
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=gap, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        # Everything held on to before a change of mode points nowhere after it.
        atlas = mesh.uv_layers["Atlas"].data
        spots = np.zeros(len(mesh.loops) * 2, np.float32)
        atlas.foreach_get("uv", spots)
        spots = spots.reshape(-1, 2)
        # No island holds faces of two parts, as these share no vertices.
        starts, totals = np.zeros(len(mesh.polygons), np.int32), np.zeros(len(mesh.polygons), np.int32)
        mesh.polygons.foreach_get("loop_start", starts)
        mesh.polygons.foreach_get("loop_total", totals)
        scale = np.ones(len(mesh.loops), np.float32)
        glow = [i for i, m in enumerate(mesh.materials) if m.name == "M_Glow"]
        for polygon, first, count in zip(mesh.polygons, starts, totals):
            scale[first:first + count] = 0.05 if polygon.material_index in glow else share.get(int(group[polygon.index]), 1.0)
        atlas.foreach_set("uv", (spots * scale[:, None]).ravel())
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, rotate_method="ANY", scale=True, margin_method="FRACTION", margin=gap, shape_method="CONCAVE")
        bpy.ops.object.mode_set(mode="OBJECT")

    def _borders(self, places, vertex):
        """Metres from every painted pixel to the nearest edge where its sheet ends or folds back. `vertex` is one of its triangle's."""
        mesh = self.obj.data
        sides = {}
        for polygon in mesh.polygons:
            for key in polygon.edge_keys:
                sides.setdefault(key, []).append(polygon.normal)
        owner = list(range(len(places)))

        def root(v):
            while owner[v] != v:
                owner[v] = owner[owner[v]]
                v = owner[v]
            return v

        for a, b in sides:
            owner[root(a)] = root(b)
        rims = {}
        for (a, b), normals in sides.items():
            if len(normals) == 1 or normals[0].dot(normals[1]) < 0.2:
                rims.setdefault(root(a), []).append((a, b))
        far = np.full(len(vertex), 9.0, np.float32)
        sheet = np.array([root(v) for v in range(len(places))])[vertex]
        order = np.argsort(sheet, kind="stable")
        firsts = np.flatnonzero(np.r_[True, np.diff(sheet[order]) != 0])
        for at in np.split(order, firsts[1:]):
            for a, b in rims.get(int(sheet[at[0]]), ()):
                way = places[b] - places[a]
                t = np.clip((self.p[at] - places[a]) @ way / max(1e-12, float(way @ way)), 0, 1)
                far[at] = np.minimum(far[at], np.linalg.norm(self.p[at] - places[a] - t[:, None] * way, axis=-1))
        return far


__all__ = ["Skin", "cells", "noise3", "ridges", "smoothstep"]
