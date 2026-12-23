"""Renders a contact sheet of an exported GLB, to judge a model without the game.

    blender -b --factory-startup -P scripts/blender/preview.py -- \
        --glb public/assets/ronin.glb --out /tmp/ronin.png \
        --shots front,side,back,game,game:slash_1@0.15 [--node ronin_hat] [--size 420] [--zoom 1.0]

A shot is view[:clip@seconds]. Views: front, side, back, top, low, game (the in-game camera angle),
face (a close three-quarter view of the upper third).
"""

import argparse
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

VIEWS = {  # yaw from the front, pitch above the horizon
    "front": (0, 8), "side": (90, 8), "back": (180, 12), "top": (0, 80),
    "low": (25, -4), "game": (0, 46), "game34": (35, 46), "three": (35, 14), "face": (28, 10),
}


def world_bounds(objects):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objects:
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            p = ev.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, p))
            hi = Vector(map(max, hi, p))
    return lo, hi


def main():
    ap = argparse.ArgumentParser(prog="preview")
    ap.add_argument("--glb", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--shots", default="front,side,back,game")
    ap.add_argument("--node")
    ap.add_argument("--size", type=int, default=420)
    ap.add_argument("--columns", type=int, default=4)
    ap.add_argument("--samples", type=int, default=24)
    ap.add_argument("--zoom", type=float, default=1.0)
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 60
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(args.glb))
    # The importer adds a bone display shape; keep it out of the picture.
    for o in list(scene.objects):
        if o.type == "MESH" and not o.data.materials and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o)
    if args.node:
        wanted = set()
        for o in scene.objects:
            if o.name in args.node.split(","):
                wanted.add(o)
                wanted.update(o.children_recursive)
        for o in scene.objects:
            if o.type == "MESH" and o not in wanted:
                o.hide_render = True
    shown = [o for o in scene.objects if o.type == "MESH" and not o.hide_render]
    lo, hi = world_bounds(shown)
    center, size = (lo + hi) / 2, (hi - lo).length

    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.09, 0.12, 0.17, 1)
    bg.inputs[1].default_value = 1.0
    for rot, energy, color in (((50, 10, 25), 3.4, (1, 0.93, 0.85)), ((-62, 0, 160), 4.0, (0.75, 0.88, 1)), ((70, 0, -70), 0.8, (0.8, 0.85, 1))):
        light = bpy.data.lights.new("sun", "SUN")
        light.energy, light.color, light.angle = energy, color, 0.1
        o = bpy.data.objects.new("sun", light)
        o.rotation_euler = [math.radians(a) for a in rot]
        scene.collection.objects.link(o)
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 70
    cam = bpy.data.objects.new("cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = args.size
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"

    arm = next((o for o in scene.objects if o.type == "ARMATURE"), None)
    tiles = []
    for i, shot in enumerate(args.shots.split(",")):
        view, _, pose = shot.partition(":")
        focus, reach = center.copy(), size
        if arm is not None and arm.animation_data:
            arm.animation_data.action = None
            for t in arm.animation_data.nla_tracks:
                t.mute = True
            for pb in arm.pose.bones:
                pb.matrix_basis.identity()
        if pose:
            clip, _, seconds = pose.partition("@")
            action = next((a for a in bpy.data.actions if a.name == clip or a.name.startswith(clip + "_" + arm.name) or a.name.rsplit(".", 1)[0] == clip), None)
            if action is None:
                raise SystemExit(f"no clip {clip}; have {[a.name for a in bpy.data.actions]}")
            arm.animation_data.action = action
            if getattr(action, "slots", None):
                arm.animation_data.action_slot = action.slots[0]
            f = float(seconds or 0) * 60
            scene.frame_set(int(f), subframe=f - int(f))
        bpy.context.view_layer.update()
        if view == "face":
            focus.z = lo.z + (hi.z - lo.z) * 0.8
            reach = size * 0.42
        yaw, pitch = (math.radians(a) for a in VIEWS[view])
        # glTF import keeps characters facing -Y.
        d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
        cam.location = focus + d * reach * 2.05 / args.zoom
        cam.rotation_euler = (focus - cam.location).to_track_quat("-Z", "Y").to_euler()
        path = f"{args.out}.{i}.png"
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(path)
        px = np.empty(args.size * args.size * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        tiles.append(px.reshape(args.size, args.size, 4))
        os.remove(path)

    cols = min(args.columns, len(tiles))
    rows = math.ceil(len(tiles) / cols)
    sheet = np.zeros((rows * args.size, cols * args.size, 4), dtype=np.float32)
    sheet[..., 3] = 1
    for i, tile in enumerate(tiles):
        r, c = rows - 1 - i // cols, i % cols
        sheet[r * args.size:(r + 1) * args.size, c * args.size:(c + 1) * args.size] = tile
    out = bpy.data.images.new("sheet", cols * args.size, rows * args.size)
    out.pixels.foreach_set(sheet.ravel())
    out.filepath_raw = os.path.abspath(args.out)
    out.file_format = "PNG"
    out.save()
    print("WROTE", args.out)


try:
    main()
except BaseException:
    import traceback

    traceback.print_exc()
    sys.stdout.flush()
    os._exit(1)
