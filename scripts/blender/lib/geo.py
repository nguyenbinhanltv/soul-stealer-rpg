"""Mesh-building toolkit.

A shape is a pair (verts, faces): a list of Vectors and a list of index tuples.
Shapes are gathered in a Geo together with colour, skin weights and material
per part, and a Geo becomes one Blender object at the end. Nothing here uses
bpy.ops, so results do not depend on selection or context.

Axes are Blender's: Z up, characters face -Y, their left hand is on +X.
The exporter turns that into glTF's Y up, facing +Z.
"""

import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

TAU = math.tau


# --- Colour ---------------------------------------------------------------

def srgb(value):
    """'#rrggbb' to linear RGB, which is what vertex colours store."""
    value = value.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(value[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def mix(a, b, t):
    t = min(1.0, max(0.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def scale_color(c, k):
    return tuple(max(0.0, x * k) for x in c)


def gradient(z0, c0, z1, c1):
    """Colour function: c0 at height z0 blending to c1 at height z1."""
    span = (z1 - z0) or 1e-6
    return lambda p: mix(c0, c1, (p.z - z0) / span)


def speckle(color, amount=0.12, scale=3.0, seed=0.0):
    """Wraps a colour or colour function with soft noise so large faces are not flat."""
    offset = Vector((seed * 7.13, seed * 3.71, seed * 5.37))

    def paint(p):
        base = color(p) if callable(color) else color
        return scale_color(base, 1.0 + amount * noise.noise(p * scale + offset))

    return paint


# --- Shapes ---------------------------------------------------------------

def ring(center, rx, ry=None, n=16, z_axis=(0, 0, 1), x_axis=None, power=2.0, phase=0.0):
    """Points of a (super)ellipse. power 2 is an ellipse, higher is boxier."""
    ry = rx if ry is None else ry
    z = Vector(z_axis).normalized()
    if x_axis is None:
        x_axis = Vector((1, 0, 0)) if abs(z.x) < 0.9 else Vector((0, 1, 0))
    x = Vector(x_axis)
    x = (x - z * x.dot(z)).normalized()
    y = z.cross(x)
    c = Vector(center)
    pts = []
    for i in range(n):
        a = TAU * i / n + phase
        ca, sa = math.cos(a), math.sin(a)
        e = 2.0 / power
        px = math.copysign(abs(ca) ** e, ca) * rx
        py = math.copysign(abs(sa) ** e, sa) * ry
        pts.append(c + x * px + y * py)
    return pts


def loft(rings, cap_start=True, cap_end=True, closed=True):
    """Skins consecutive rings that all have the same number of points."""
    n = len(rings[0])
    verts = [Vector(p) for r in rings for p in r]
    faces = []
    span = n if closed else n - 1
    for k in range(len(rings) - 1):
        a, b = k * n, (k + 1) * n
        for i in range(span):
            j = (i + 1) % n
            faces.append((a + i, a + j, b + j, b + i))
    if closed and cap_start:
        faces.append(tuple(reversed(range(n))))
    if closed and cap_end:
        base = (len(rings) - 1) * n
        faces.append(tuple(base + i for i in range(n)))
    return verts, faces


def lathe(profile, n=24, cap_start=True, cap_end=True):
    """Revolves (radius, z) points around Z. A radius of 0 makes a tip."""
    verts, rows = [], []
    for r, z in profile:
        if r <= 1e-6:
            rows.append([len(verts)] * n)
            verts.append(Vector((0, 0, z)))
        else:
            rows.append(list(range(len(verts), len(verts) + n)))
            verts.extend(ring((0, 0, z), r, n=n))
    faces = []
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            quad = []
            for v in (a[i], a[j], b[j], b[i]):
                if v not in quad:
                    quad.append(v)
            if len(quad) >= 3:
                faces.append(tuple(quad))
    if cap_start and profile[0][0] > 1e-6:
        faces.append(tuple(reversed(rows[0])))
    if cap_end and profile[-1][0] > 1e-6:
        faces.append(tuple(rows[-1]))
    return verts, faces


def tube(points, radii, n=8, flatten=1.0, up=None, cap=True):
    """Sweeps a circle (or an ellipse, with flatten) along a polyline without twisting."""
    pts = [Vector(p) for p in points]
    if not isinstance(radii, (list, tuple)):
        radii = [radii] * len(pts)
    tangents = []
    for i in range(len(pts)):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        tangents.append((b - a).normalized())
    x = Vector(up) if up is not None else Vector((1, 0, 0))
    if abs(tangents[0].dot(x.normalized())) > 0.95:
        x = Vector((0, 1, 0))
    rings = []
    for p, t, r in zip(pts, tangents, radii):
        x = (x - t * x.dot(t)).normalized()
        rings.append(ring(p, r, r * flatten, n=n, z_axis=t, x_axis=x))
    return loft(rings, cap, cap)


def box(size, bevel_width=0.0, segments=1):
    """A box centred on the origin."""
    sx, sy, sz = (s / 2 for s in size)
    verts = [Vector((x, y, z)) for z in (-sz, sz) for y in (-sy, sy) for x in (-sx, sx)]
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    if bevel_width > 0:
        return bevel(verts, faces, bevel_width, segments)
    return verts, faces


def prism(outline, depth, bevel_width=0.0, segments=1):
    """Extrudes a 2D outline (x, z) to `depth` along Y, centred on y = 0."""
    n = len(outline)
    verts = [Vector((x, -depth / 2, z)) for x, z in outline] + [Vector((x, depth / 2, z)) for x, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, n + i, n + j, j))
    if bevel_width > 0:
        return bevel(verts, faces, bevel_width, segments)
    return verts, faces


def sphere(radius=1.0, n=16, rows=10, scale=(1, 1, 1)):
    profile = [(radius * math.sin(math.pi * i / rows), -radius * math.cos(math.pi * i / rows)) for i in range(rows + 1)]
    profile[0] = (0, -radius)
    profile[-1] = (0, radius)
    verts, faces = lathe(profile, n)
    s = Vector(scale)
    return [Vector((v.x * s.x, v.y * s.y, v.z * s.z)) for v in verts], faces


def ico(radius=1.0, subdivisions=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    return _from_bmesh(bm)


def rock(size, seed=0, subdivisions=3, roughness=0.28, cuts=7):
    """A boulder: a noisy sphere with a few flat faces sliced into it."""
    rng = random.Random(seed)
    verts, faces = ico(1.0, subdivisions)
    planes = []
    for _ in range(cuts):
        d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.6, 1))).normalized()
        planes.append((d, rng.uniform(0.62, 0.86)))
    off = Vector((rng.uniform(-50, 50), rng.uniform(-50, 50), rng.uniform(-50, 50)))
    out = []
    for v in verts:
        p = v * (1.0 + roughness * noise.fractal(v * 1.3 + off, 1.0, 2.0, 3))
        for d, h in planes:
            over = p.dot(d) - h
            if over > 0:
                p = p - d * over * 0.92
        out.append(Vector((p.x * size[0], p.y * size[1], p.z * size[2])))
    return out, faces


def bevel(verts, faces, width, segments=1, angle=math.radians(30)):
    """Bevels every edge sharper than `angle`."""
    bm = _to_bmesh(verts, faces)
    bm.normal_update()
    edges = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0.0) > angle]
    bmesh.ops.bevel(bm, geom=edges, offset=width, offset_type="OFFSET", segments=segments,
                    profile=0.5, affect="EDGES", clamp_overlap=True)
    return _from_bmesh(bm)


def subdivide(verts, faces, cuts=1, smooth=0.0):
    bm = _to_bmesh(verts, faces)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True, smooth=smooth)
    return _from_bmesh(bm)


def displace(shape, amount, scale=1.0, seed=0.0, axis=None):
    """Pushes vertices around with noise, along `axis` or in all directions."""
    verts, faces = shape
    off = Vector((seed * 13.7, seed * 5.1, seed * 9.3))
    out = []
    for v in verts:
        if axis is None:
            out.append(v + noise.noise_vector(v * scale + off) * amount)
        else:
            out.append(v + Vector(axis) * (noise.noise(v * scale + off) * amount))
    return out, faces


def place(shape, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Scales, then rotates (XYZ degrees), then moves a shape."""
    if isinstance(scale, (int, float)):
        scale = (scale,) * 3
    m = trs(loc, rot, scale)
    return [m @ v for v in shape[0]], shape[1]


def trs(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    if isinstance(scale, (int, float)):
        scale = (scale,) * 3
    r = Matrix.Identity(4)
    for axis, deg in zip("XYZ", rot):
        r = Matrix.Rotation(math.radians(deg), 4, axis) @ r
    return Matrix.Translation(Vector(loc)) @ r @ Matrix.Diagonal((*scale, 1.0))


def _to_bmesh(verts, faces):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass  # duplicate or degenerate face
    bm.verts.index_update()
    return bm


def _from_bmesh(bm):
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    verts = [v.co.copy() for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return verts, faces


def _outward(verts, faces):
    """Consistent outward winding for a closed shape."""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    kept = []
    for i, f in enumerate(faces):
        try:
            bm.faces.new([vs[k] for k in f])
            kept.append(i)
        except ValueError:
            pass
    bm.verts.index_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    out = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return out


# --- Geo ----------------------------------------------------------------------

class Geo:
    """Parts gathered into one mesh."""

    def __init__(self):
        self.verts = []
        self.faces = []
        self.colors = []   # linear RGB per vertex
        self.weights = []  # {bone: weight} per vertex
        self.data = []     # (u, v) per vertex, exported as TEXCOORD_0
        self.normals = []  # Vector or None per vertex
        self.mats = []     # material name per face
        self.smooth = []   # bool per face

    def add(self, shape, color=(0.8, 0.8, 0.8), mat="M_Cloth", weight=None, smooth=True,
            closed=True, data=None, normals=None):
        """Adds a shape.

        color    linear RGB, or a function of the vertex position
        weight   bone name, {bone: weight}, or a function of the position returning either
        closed   recompute outward winding; pass False for open sheets such as leaves
        data     (u, v), or a function of the position; free-form values for shaders
        normals  one Vector per vertex to override shading normals
        """
        verts, faces = shape
        if closed:
            faces = _outward(verts, faces)
        base = len(self.verts)
        for i, v in enumerate(verts):
            v = Vector(v)
            self.verts.append(v)
            self.colors.append(tuple(color(v) if callable(color) else color)[:3])
            w = weight(v) if callable(weight) else weight
            self.weights.append({w: 1.0} if isinstance(w, str) else dict(w or {}))
            self.data.append(tuple(data(v) if callable(data) else data or (0.0, 0.0)))
            self.normals.append(Vector(normals[i]) if normals is not None else None)
        for f in faces:
            self.faces.append(tuple(base + i for i in f))
            self.mats.append(mat)
            self.smooth.append(smooth)
        return self

    def merge(self, other, matrix=None):
        base = len(self.verts)
        rot = matrix.to_3x3() if matrix is not None else None
        for v, n in zip(other.verts, other.normals):
            self.verts.append(matrix @ v if matrix is not None else v.copy())
            self.normals.append((rot @ n).normalized() if n is not None and rot is not None else n)
        self.colors += other.colors
        self.weights += [dict(w) for w in other.weights]
        self.data += other.data
        flip = matrix is not None and matrix.determinant() < 0
        for f in other.faces:
            f = tuple(base + i for i in f)
            self.faces.append(tuple(reversed(f)) if flip else f)
        self.mats += other.mats
        self.smooth += other.smooth
        return self

    def mirrored(self):
        """A copy reflected across X = 0, with _L and _R bone names swapped."""
        out = Geo()
        out.merge(self, Matrix.Diagonal((-1, 1, 1, 1)))

        def swap(name):
            if name.endswith("_L"):
                return name[:-2] + "_R"
            if name.endswith("_R"):
                return name[:-2] + "_L"
            return name

        out.weights = [{swap(k): v for k, v in w.items()} for w in out.weights]
        return out

    def triangles(self):
        return sum(len(f) - 2 for f in self.faces)

    def build(self, name, sharp=40.0, weld=0.0):
        """Creates the Blender object. Edges sharper than `sharp` degrees stay crisp."""
        from .scene import material_for

        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([v[:] for v in self.verts], [], self.faces)
        slots = []
        for m in self.mats:
            if m not in slots:
                slots.append(m)
        for m in slots:
            mesh.materials.append(material_for(m))
        mesh.polygons.foreach_set("material_index", [slots.index(m) for m in self.mats])
        mesh.polygons.foreach_set("use_smooth", self.smooth)

        colors = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        colors.data.foreach_set("color", [c for rgb in self.colors for c in (*rgb, 1.0)])
        mesh.color_attributes.active_color = colors
        mesh.color_attributes.render_color_index = 0

        if any(d != (0.0, 0.0) for d in self.data):
            uv = mesh.uv_layers.new(name="Data")
            loop_verts = [0] * len(mesh.loops)
            mesh.loops.foreach_get("vertex_index", loop_verts)
            uv.data.foreach_set("uv", [c for i in loop_verts for c in self.data[i]])

        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)

        groups = {}
        for i, w in enumerate(self.weights):
            total = sum(w.values())
            if total <= 0:
                continue
            for bone, value in w.items():
                if value <= 1e-4:
                    continue
                if bone not in groups:
                    groups[bone] = obj.vertex_groups.new(name=bone)
                groups[bone].add([i], value / total, "REPLACE")

        mesh.update()
        if weld > 0:
            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=weld)
            bm.to_mesh(mesh)
            bm.free()
            mesh.update()
        if any(n is not None for n in self.normals) and weld <= 0:
            auto = [v.normal.copy() for v in mesh.vertices]
            mesh.normals_split_custom_set_from_vertices(
                [(n if n is not None else auto[i])[:] for i, n in enumerate(self.normals)])
        else:
            mesh.set_sharp_from_angle(angle=math.radians(sharp))
        return obj
