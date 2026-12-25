"""Scene reset, the shared material set, ambient-occlusion baking and GLB export."""

import math
import os

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

FPS = 60

# Every material the game knows. Colour comes from vertex colours, so parts with
# the same surface share one material and therefore one draw call. The runtime
# looks materials up by these names; M_Glow is recoloured there.
#            roughness metallic two-sided emission
MATERIALS = {
    "M_Cloth": (0.92, 0.0, False, 0.0),
    "M_Skin": (0.65, 0.0, False, 0.0),
    "M_Straw": (0.78, 0.0, False, 0.0),
    "M_Wood": (0.82, 0.0, False, 0.0),
    "M_Stone": (0.90, 0.0, False, 0.0),
    "M_Steel": (0.26, 0.9, False, 0.0),
    "M_Silver": (0.32, 0.25, False, 0.0),
    "M_Bronze": (0.40, 0.5, False, 0.0),
    "M_Iron": (0.56, 0.3, False, 0.0),
    "M_Jade": (0.24, 0.0, False, 0.0),
    "M_Storm": (0.50, 0.0, False, 0.0),
    "M_Leaf": (0.72, 0.0, True, 0.0),
    "M_Water": (0.08, 0.0, False, 0.0),
    "M_Glow": (0.50, 0.0, False, 4.0),
}


def reset():
    """Empties the file so each asset starts clean."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.unit_settings.system = "METRIC"


def material_for(name):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    rough, metal, two_sided, glow = MATERIALS[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not two_sided
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    attr = tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Color"
    tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    if glow > 0:
        bsdf.inputs["Emission Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        bsdf.inputs["Emission Strength"].default_value = glow
    return mat


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None, **extras):
    """A named point in space. Extras arrive in glTF as node.extras."""
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.1
    obj.location = loc
    obj.rotation_euler = [math.radians(a) for a in rot]
    obj.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    for key, value in extras.items():
        obj[key] = value
    return obj


def _directions(count):
    """Evenly spread directions on the unit sphere."""
    golden = math.pi * (3 - math.sqrt(5))
    out = []
    for i in range(count):
        z = 1 - 2 * (i + 0.5) / count
        r = math.sqrt(max(0.0, 1 - z * z))
        out.append(Vector((math.cos(golden * i) * r, math.sin(golden * i) * r, z)))
    return out


def bake_ao(objects, distance=1.0, strength=0.75, rays=64, floor=None, tint=(0.0, 0.0, 0.0), skip=("M_Glow",)):
    """Darkens vertex colours where nearby geometry blocks the sky.

    objects   meshes that both cast and receive; they must be in world space
    distance  how far a surface can be and still occlude
    floor     height of an imaginary ground plane that also occludes, or None
    tint      colour that full occlusion fades to
    """
    objects = list(objects)
    verts, polys = [], []
    for obj in objects:
        base = len(verts)
        m = obj.matrix_world
        verts += [m @ v.co for v in obj.data.vertices]
        polys += [tuple(base + i for i in p.vertices) for p in obj.data.polygons]
    tree = BVHTree.FromPolygons(verts, polys)
    dirs = _directions(rays)
    for obj in objects:
        mesh = obj.data
        rot = obj.matrix_world.to_3x3()
        colors = mesh.color_attributes["Color"].data
        # Taken before the first colour is written: after that Blender would work them all out again for every vertex.
        normals = [(rot @ v.normal).normalized() for v in mesh.vertices]
        skipped = set()
        for p in mesh.polygons:
            if mesh.materials and mesh.materials[p.material_index].name in skip:
                skipped.update(p.vertices)
        for v in mesh.vertices:
            if v.index in skipped:
                continue
            n = normals[v.index]
            origin = obj.matrix_world @ v.co + n * 0.004
            blocked = total = 0.0
            for d in dirs:
                facing = d.dot(n)
                if facing <= 0.05:
                    continue
                total += facing
                hit = tree.ray_cast(origin, d, distance)
                if hit[0] is not None:
                    blocked += facing * (1.0 - hit[3] / distance)
                elif floor is not None and d.z < 0 and (floor - origin.z) / d.z < distance:
                    blocked += facing * (1.0 - max(0.0, (floor - origin.z) / d.z) / distance)
            k = strength * (blocked / total if total else 0.0)
            c = colors[v.index].color
            colors[v.index].color = tuple(c[i] * (1 - k) + tint[i] * k for i in range(3)) + (1.0,)


def export_glb(path, objects, animated=False):
    """Writes the objects (and their children) to a GLB."""
    chosen = set()

    def take(obj):
        chosen.add(obj)
        for child in obj.children:
            take(child)

    for obj in objects:
        take(obj)
    for obj in bpy.context.scene.objects:
        obj.select_set(obj in chosen)
    bpy.context.view_layer.objects.active = next(iter(objects))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=not animated,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_attributes=True,
        export_extras=True,
        export_cameras=False,
        export_lights=False,
        export_skins=True,
        export_def_bones=False,
        export_leaf_bone=False,
        export_animations=animated,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_anim_slide_to_zero=True,
        export_reset_pose_bones=True,
        export_rest_position_armature=True,
    )
