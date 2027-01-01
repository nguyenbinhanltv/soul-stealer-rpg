"""Blender entry point. See docs/tower/atelier.md for the export and review loop."""

import argparse
import importlib
import json
import sys
from math import pi
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
from lib.scene import bake_ao, reset
from loom import Loom

ROOT = HERE.parents[2]
OUTPUT = ROOT / "artifacts" / "workshop-art"
CONCEPT = ROOT / "docs" / "tower" / "concepts"
RIG = json.loads((ROOT / "src/render/workshops/pivots.json").read_text())
LIBRARY = json.loads((ROOT / "src/render/workshops/library.json").read_text())
SITES = {key: entry["skins"] for key, entry in LIBRARY.items()}


def link(name, data):
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def armature(key):
    arm = bpy.data.armatures.new(key + "-rig")
    obj = link(arm.name, arm)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    pivots = RIG[key.split("-")[0]]["joints"]
    bones = []
    for i, (parent, x, y, z) in enumerate(pivots):
        b = arm.edit_bones.new(f"{key}_{i:02}")
        b.head = x, -z, y
        b.tail = x, -z, y + 0.12
        if parent >= 0:
            b.parent = bones[parent]
        bones.append(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    arm.display_type = "STICK"
    return obj


def garment(key, loom, arm=None):
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata(loom.vertices, [], loom.faces)
    mesh.update()
    if mesh.validate():
        raise ValueError("Invalid topology on " + key)
    mesh.shade_smooth()
    uv = mesh.uv_layers.new(name="Print")
    uv.data.foreach_set("uv", [s for pair in loom.uvs for s in pair])
    colour = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
    colour.data.foreach_set("color", [v for c in loom.colors for v in c])
    mesh.color_attributes.active_color = colour
    finish = mesh.attributes.new("_FINISH", "FLOAT", "POINT")
    finish.data.foreach_set("value", loom.finishes)
    obj = link(key, mesh)
    if arm is None:
        return obj
    groups = [obj.vertex_groups.new(name=b.name) for b in arm.data.bones]
    grouped = {}
    for i, record in enumerate(loom.weights):
        if isinstance(record, int):
            grouped.setdefault((record, 1.0), []).append(i)
        else:
            j, k, mix = record
            if mix < 1:
                grouped.setdefault((j, 1.0 - mix), []).append(i)
            if mix > 0:
                grouped.setdefault((k, mix), []).append(i)
    for (j, w), ids in grouped.items():
        groups[j].add(ids, w, "REPLACE")
    obj.modifiers.new("Bind", "ARMATURE").object = arm
    obj.parent = arm
    return obj


def studio_material(site):
    """The .blend shows the same painted texture and AO as Three, without gameplay effects."""
    mat = bpy.data.materials.new(site + " | dyed silk & glaze")
    if not mat.node_tree:
        mat.use_nodes = True
    mat.use_backface_culling = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    colour = tree.nodes.new("ShaderNodeVertexColor")
    colour.layer_name = "Color"
    colour.location = -830, 300
    mask = tree.nodes.new("ShaderNodeAttribute")
    mask.attribute_name = "_FINISH"
    mask.location = -1000, 540
    gate = tree.nodes.new("ShaderNodeMath")
    gate.operation = "GREATER_THAN"
    gate.inputs[1].default_value = 7
    gate.location = -760, 540
    tree.links.new(mask.outputs["Fac"], gate.inputs[0])
    paper = tree.nodes.new("ShaderNodeTexImage")
    paper.image = bpy.data.images.load(
        str(CONCEPT / (site + "-dyes.png")), check_existing=True
    )
    paper.location = -940, 100
    mix = tree.nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.location = -485, 300
    tree.links.new(gate.outputs[0], mix.inputs[0])
    tree.links.new(colour.outputs[0], mix.inputs[1])
    tree.links.new(paper.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], bsdf.inputs["Base Color"])
    return mat


def board(key, anchor, height):
    name = key.removesuffix("-elite")
    obj = link(name + " | front · profile · back · game", None)
    obj.empty_display_type = "IMAGE"
    obj.data = bpy.data.images.load(str(CONCEPT / (name + ".png")), check_existing=True)
    obj.empty_display_size = height * 1.1 * obj.data.size[0] / obj.data.size[1]
    obj.empty_image_depth = "BACK"
    obj.color[3] = 0.6
    obj.location = anchor + 0.34 * obj.empty_display_size, 1.8, height * 0.51
    obj.rotation_euler.x = pi / 2
    obj.hide_render = True
    obj.hide_set(True)


def build(site, rays):
    reset()
    atelier = importlib.import_module(site)
    if (
        args.only
        and args.only not in SITES[site]
        and args.only not in LIBRARY[site]["props"]
    ):
        raise ValueError(f"{args.only} is not a model in {site}")
    if sorted(getattr(atelier, "PROPS", {})) != sorted(LIBRARY[site]["props"]):
        raise ValueError(f"{site} props and library.json disagree")
    target = site + ("-" + args.only if args.only else "")
    models = []
    for key in SITES[site]:
        if args.only and key != args.only:
            continue
        figure = Loom()
        getattr(atelier, key.replace("-", "_"))(figure)
        arm = armature(key)
        obj = garment(key, figure, arm)
        if rays:
            bake_ao(
                [obj],
                distance=0.16,
                rays=rays,
                strength=0.64,
                floor=0.0,
                tint=(0.034, 0.018, 0.05),
            )
        print(
            key,
            len(obj.data.vertices),
            "vertices,",
            len(obj.data.loop_triangles),
            "triangles",
        )
        models.append((key, arm, obj))
    scenery = []
    for key, sculpt in atelier.PROPS.items():
        if args.only and key != args.only:
            continue
        figure = Loom()
        sculpt(figure)
        obj = garment(key, figure)
        if rays:
            bake_ao([obj], distance=0.18, rays=rays, strength=0.66, floor=0.0)
        print(
            key,
            len(obj.data.vertices),
            "vertices,",
            len(obj.data.loop_triangles),
            "triangles",
        )
        scenery.append(obj)
    for obj in bpy.context.scene.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT / (target + ".glb")),
        export_format="GLB",
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_apply=False,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_attributes=True,
        export_skins=True,
        export_def_bones=False,
        export_leaf_bone=False,
        export_animations=False,
        use_selection=True,
    )
    mat = studio_material(site)
    for i, (key, arm, obj) in enumerate(models):
        arm.location.x = (i - (len(models) - 1) * 0.5) * 2.8
        obj.data.materials.append(mat)
        arm.hide_set(True)
        board(key, arm.location.x, RIG[key.split("-")[0]]["height"])
        obj.select_set(False)
    for i, obj in enumerate(scenery):
        obj.location = ((i - 1) * 4.0, 5.0, 0.0) if models else (0.0, 0.0, 0.0)
        obj.data.materials.append(mat)
        obj.select_set(False)
    if scenery:
        board(site + "-tools", 0.0, 2.4)
        board("curtain-call", scenery[-1].location.x, 2.6)
    bpy.context.view_layer.objects.active = models[-1][2] if models else scenery[0]
    bpy.context.scene.view_settings.view_transform = "Standard"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(
        filepath=str(OUTPUT / (target + ".blend")), compress=True
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("sites", nargs="+", choices=SITES)
    ap.add_argument("--only")
    ap.add_argument("--rays", type=int, default=40)
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    OUTPUT.mkdir(exist_ok=True, parents=True)
    for site in args.sites:
        build(site, args.rays)
