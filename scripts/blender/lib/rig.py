"""Armatures, skinning and keyframed clips.

Rotations are written in the character's own axes, not in each bone's local
frame: (x, y, z) degrees about X (their left), Y (their back) and Z (up), as
if the character stood in the rest pose. That is what makes poses readable:
a positive X rotation swings a hanging limb backwards on every limb.
Child bones inherit their parent's rotation as usual.
"""

import math

import bpy
from mathutils import Matrix, Vector

from .scene import FPS


def armature(name, bones):
    """Creates an armature.

    bones: list of (name, parent or None, head, tail). Bones whose name starts
    with "socket_" are attachment points: they are exported but never deform.
    """
    data = bpy.data.armatures.new(name)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    for bone_name, parent, head, tail in bones:
        bone = data.edit_bones.new(bone_name)
        bone.head = Vector(head)
        bone.tail = Vector(tail)
        bone.roll = 0.0
        bone.use_deform = not bone_name.startswith("socket_")
        if parent is not None:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return obj


def skin(obj, arm):
    """Binds a mesh whose vertex groups are named after bones."""
    missing = [g.name for g in obj.vertex_groups if g.name not in arm.data.bones]
    if missing:
        raise ValueError(f"{obj.name}: weights for unknown bones {missing}")
    ungrouped = [v.index for v in obj.data.vertices if not v.groups]
    if ungrouped:
        raise ValueError(f"{obj.name}: {len(ungrouped)} vertices have no bone weight")
    obj.parent = arm
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    return obj


def attach(obj, arm, bone):
    """Parents a rigid object to a bone, keeping its current world position."""
    world = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = "BONE"
    obj.parent_bone = bone
    # Bone parenting is relative to the bone's tail.
    b = arm.data.bones[bone]
    tail = b.matrix_local @ Matrix.Translation((0, b.length, 0))
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = (arm.matrix_world @ tail).inverted() @ world
    return obj


def blend(a, b, t):
    """Skin weights that pass smoothly from bone a (t=0) to bone b (t=1)."""
    t = min(1.0, max(0.0, t))
    t = t * t * (3 - 2 * t)
    return {a: 1 - t, b: t}


def chain(joints, softness=0.06):
    """Weight function for a limb: joints is [(bone, start point), ..., (None, end point)].

    Each vertex follows the segment it is nearest to along the limb, blending
    over `softness` metres either side of a joint.
    """
    pts = [Vector(p) for _, p in joints]
    names = [b for b, _ in joints[:-1]]

    def weight(p):
        best, best_d, best_t = 0, 1e9, 0.0
        for i in range(len(names)):
            a, b = pts[i], pts[i + 1]
            ab = b - a
            t = min(1.0, max(0.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
            d = (a + ab * t - p).length
            if d < best_d - 1e-6:
                best, best_d, best_t = i, d, t
        length = (pts[best + 1] - pts[best]).length
        along = best_t * length
        if along < softness and best > 0:
            return blend(names[best - 1], names[best], 0.5 + 0.5 * along / softness)
        if length - along < softness and best < len(names) - 1:
            return blend(names[best], names[best + 1], 0.5 - 0.5 * (length - along) / softness)
        return {names[best]: 1.0}

    return weight


class Clip:
    """One named animation.

    clip = Clip(arm, "idle", 2.4, loop=True)
    clip.key(0.0, chest=(4, 0, 0), hips={"loc": (0, 0, -0.02)})
    clip.key(1.2, chest=(7, 0, 0))
    clip.done()

    A bone holds its last value until it is keyed again. Looping clips repeat
    their first key at the end. Every bone used anywhere in the clip is keyed at
    time 0, at rest unless told otherwise.
    """

    def __init__(self, arm, name, seconds, loop=False):
        self.arm = arm
        self.name = name
        self.seconds = seconds
        self.loop = loop
        self.keys = []

    def key(self, time, **pose):
        norm = {}
        for bone, value in pose.items():
            if bone not in self.arm.pose.bones:
                raise ValueError(f"clip {self.name}: no bone named {bone}")
            if isinstance(value, dict):
                norm[bone] = {k: tuple(v) for k, v in value.items()}
            else:
                norm[bone] = {"rot": tuple(value)}
        self.keys.append((time, norm))
        return self

    def done(self):
        self.keys.sort(key=lambda k: k[0])
        channels = {}
        for time, pose in self.keys:
            for bone, parts in pose.items():
                for part, value in parts.items():
                    channels.setdefault((bone, part), []).append((time, value))
        for (bone, part), track in channels.items():
            rest = (1.0, 1.0, 1.0) if part == "scale" else (0.0, 0.0, 0.0)
            if track[0][0] > 1e-6:
                track.insert(0, (0.0, rest))
            if self.loop:
                track[:] = [k for k in track if k[0] < self.seconds - 1e-6]
                track.append((self.seconds, track[0][1]))
            elif track[-1][0] < self.seconds - 1e-6:
                track.append((self.seconds, track[-1][1]))

        for pb in self.arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
        if self.arm.animation_data is None:
            self.arm.animation_data_create()
        action = bpy.data.actions.new(self.name)
        action.use_fake_user = True
        self.arm.animation_data.action = action
        for (bone, part), track in channels.items():
            pb = self.arm.pose.bones[bone]
            rest = pb.bone.matrix_local.to_3x3()
            inv = rest.inverted()
            previous = None
            for time, value in track:
                frame = time * FPS
                if part == "rot":
                    r = Matrix.Identity(3)
                    for axis, deg in zip("XYZ", value):
                        r = Matrix.Rotation(math.radians(deg), 3, axis) @ r
                    q = (inv @ r @ rest).to_quaternion()
                    if previous is not None and previous.dot(q) < 0:
                        q.negate()
                    previous = q.copy()
                    pb.rotation_quaternion = q
                    pb.keyframe_insert("rotation_quaternion", frame=frame)
                elif part == "loc":
                    pb.location = inv @ Vector(value)
                    pb.keyframe_insert("location", frame=frame)
                elif part == "scale":
                    pb.scale = value
                    pb.keyframe_insert("scale", frame=frame)
                else:
                    raise ValueError(f"clip {self.name}: unknown channel {part}")
        self.arm.animation_data.action = None
        for pb in self.arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
        return action
