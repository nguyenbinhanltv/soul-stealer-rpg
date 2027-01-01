"""Offline orthographic proof. The game camera is checked separately by workshop-gallery."""

import argparse
import sys
from math import pi
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

path = Path(__file__).resolve().parents[3] / "artifacts" / "workshop-art"


def strip(site, name, samples):
    bpy.ops.wm.open_mainfile(filepath=str(path / (site + ".blend")))
    scene = bpy.context.scene
    for obj in list(scene.objects):
        obj.hide_render = True
    src = bpy.data.objects[name]
    bounds = [Vector(p) for p in src.bound_box]
    bottom = min(v.z for v in bounds)
    h = max(v.z for v in bounds) - bottom
    w = (
        max(
            h * 0.78,
            max(v.x for v in bounds) - min(v.x for v in bounds),
            max(v.y for v in bounds) - min(v.y for v in bounds),
        )
        * 1.075
    )
    centre = Vector(
        (
            0,
            (max(v.y for v in bounds) + min(v.y for v in bounds)) * 0.5,
            bottom + h * 0.5,
        )
    )
    poses = [(0, 0), (pi * 0.5, 0), (pi, 0), (-0.7, 0.72)]
    projected = [
        Matrix.Rotation(up, 3, "X") @ Matrix.Rotation(yaw, 3, "Z") @ (v - centre)
        for yaw, up in poses
        for v in (Vector(p.co) for p in src.data.vertices)
    ]
    w = max(w, 2.08 * max(abs(v.x) for v in projected))
    h = max(h, 2.04 * max(abs(v.z) for v in projected))
    for i, (yaw, up) in enumerate(poses):
        obj = bpy.data.objects.new(f"view {i}", src.data)
        scene.collection.objects.link(obj)
        obj.matrix_world = (
            Matrix.Translation(((i - 1.5) * w, 0, 0))
            @ Matrix.Rotation(up, 4, "X")
            @ Matrix.Rotation(yaw, 4, "Z")
            @ Matrix.Translation(-centre)
        )
    cam = bpy.data.cameras.new("Orthographic")
    cam.type = "ORTHO"
    cam.ortho_scale = w * 4.16
    view = bpy.data.objects.new(cam.name, cam)
    scene.collection.objects.link(view)
    view.location = 0, -10, 0
    view.rotation_euler.x = pi / 2
    scene.camera = view
    for i, (xyz, power, color) in enumerate(
        [
            ((-3, -4, 5), 520, (1, 0.88, 0.73)),
            ((2, -4, 1), 235, (0.77, 0.83, 1)),
            ((1, 3, 3), 690, (1, 0.89, 0.76)),
        ]
    ):
        light = bpy.data.lights.new("studio", "AREA")
        light.shape = "DISK"
        light.size = 5
        light.color = color
        light.energy = power
        obj = bpy.data.objects.new(f"Lamp {i}", light)
        scene.collection.objects.link(obj)
        obj.location = xyz
        obj.rotation_euler = (-Vector(xyz)).to_track_quat("-Z", "Y").to_euler()
    scene.world = bpy.data.worlds.new("Stone")
    scene.world.color = (0.28, 0.27, 0.26)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1920
    scene.render.resolution_y = int(1920 * h * 1.21 / cam.ortho_scale)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(path / (name + "-proof.png"))
    bpy.ops.render.render(write_still=True)


ap = argparse.ArgumentParser()
ap.add_argument("site")
ap.add_argument("figures", nargs="+")
ap.add_argument("--samples", type=int, default=8)
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
for figure in args.figures:
    strip(args.site, figure, args.samples)
