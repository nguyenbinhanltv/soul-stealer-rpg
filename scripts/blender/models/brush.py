"""The strokes of the brush: one picture that every effect written in ink takes its marks from.

The sheets in ../ink were drawn in black on white, see docs/concepts/prompts/ink-*.txt. Here they are cut up, brought to
size and laid out on one picture, on which black is nothing and white is ink. A card of the same name carries it into
the game, with the place of every mark in its extras: left, top, right, bottom, from 0 to 1.
"""

import os

import bpy
import numpy as np

from lib.forge import strip_profile

SHEETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ink")
WIDE, HIGH = 1024, 2048
# What a picture of paper and ink has at its ends is neither white nor black.
PAPER, INK = 0.03, 0.95

# mark: sheet, its place there and its place on the picture, each as left, top, width, height in pixels. Marks keep at least
# 12 pixels from each other, or small copies of the picture mix them. tests/ink.test.ts looks after that.
MARKS = {
    # Strokes, from where the brush sets down to where it lifts off. They fill the whole width.
    "wet": ("strokes", (0, 6, 1536, 178), (0, 4, 1024, 76)),
    "dry": ("strokes", (0, 206, 1536, 162), (0, 92, 1024, 72)),
    "split": ("strokes", (0, 386, 1536, 168), (0, 176, 1024, 74)),
    "breath": ("strokes", (0, 574, 1536, 100), (0, 262, 1024, 44)),
    "torn": ("strokes", (0, 676, 1536, 196), (0, 318, 1024, 86)),
    "hook": ("strokes", (0, 870, 1536, 152), (0, 416, 1024, 68)),
    # The body of a river dragon, whose back runs along the middle, and the hairs of a dry brush. Both go on for ever.
    "body": ("body", (0, 413, 1536, 306), (0, 496, 1024, 116)),
    "hairs": ("strokes", (330, 212, 640, 148), (0, 624, 1024, 60)),
    # A dragon's head in profile, looking to the right. Its neck runs out of the picture on the left.
    "head": ("head", (0, 84, 1536, 788), (0, 700, 612, 314)),
    # What a blow leaves: lightning in all directions, ink in all directions, and ink thrown to the right.
    "star": ("splashes", (30, 516, 646, 492), (628, 700, 204, 156)),
    "blot": ("splashes", (100, 24, 480, 470), (848, 700, 168, 164)),
    "spray": ("splashes", (836, 30, 676, 464), (848, 876, 168, 140)),
    # A crack that runs to the right and branches.
    "vein": ("splashes", (786, 540, 750, 452), (628, 868, 208, 148)),
    # The golden turtle with a mountain on its back, looking to the right.
    "turtle": ("turtle", (4, 0, 1528, 1016), (0, 1030, 768, 511)),
    # What is left where two become one: a stroke wound up.
    "swirl": ("feathers", (1028, 456, 488, 480), (784, 1030, 236, 232)),
    # Feathers with their quills on the left: a full one, one that curls and a slim one.
    "plume": ("feathers", (26, 82, 484, 216), (784, 1278, 200, 89)),
    "curl": ("feathers", (1054, 92, 452, 216), (784, 1382, 188, 90)),
    "quill": ("feathers", (524, 174, 500, 80), (784, 1488, 236, 38)),
    # The Lac bird: its left wing, whose shoulder is at the lower right, and its body with the bill to the right.
    "wing": ("bird", (20, 4, 716, 1008), (0, 1556, 341, 480)),
    "bird": ("bird", (890, 28, 632, 984), (356, 1556, 308, 480)),
    # Stone and water that a blow throws up from the ground, which is its lower edge.
    "crown": ("feathers", (20, 346, 1012, 612), (680, 1556, 344, 208)),
}
# These are blended with themselves over this share of their width, so that nobody finds the seam.
ENDLESS = {"hairs": 0.25}


def sheet(name):
    """How much ink there is, 0 to 1, row by row from the top."""
    image = bpy.data.images.load(os.path.join(SHEETS, f"{name}.webp"))
    image.colorspace_settings.name = "Non-Color"
    width, height = image.size
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    ink = 1 - pixels.reshape(height, width, 4)[::-1, :, 0]
    return np.clip((ink - PAPER) / (INK - PAPER), 0, 1)


def shares(new, old):
    """For each of `new` pixels, how much of each of the `old` ones falls on it."""
    edges = np.linspace(0, old, new + 1)
    low, high = edges[:-1, None], edges[1:, None]
    at = np.arange(old)[None, :]
    overlap = np.clip(np.minimum(high, at + 1) - np.maximum(low, at), 0, None)
    return (overlap / overlap.sum(1, keepdims=True)).astype(np.float32)


def resized(ink, width, height):
    return shares(height, ink.shape[0]) @ ink @ shares(width, ink.shape[1]).T


def endless(ink, share):
    """Its end runs over into its beginning."""
    lap = int(ink.shape[1] * share)
    rest = ink.shape[1] - lap
    out = ink[:, :rest].copy()
    part = np.linspace(0, 1, lap, dtype=np.float32)[None, :]
    out[:, :lap] = ink[:, :lap] * np.sqrt(part) + ink[:, rest:] * np.sqrt(1 - part)
    return np.clip(out, 0, 1)


def build(out):
    picture = np.zeros((HIGH, WIDE), np.float32)
    sheets = {}
    places = {}
    for mark, (name, (left, top, width, height), (x, y, w, h)) in MARKS.items():
        if name not in sheets:
            sheets[name] = sheet(name)
        ink = sheets[name][top:top + height, left:left + width]
        if mark in ENDLESS:
            ink = endless(ink, ENDLESS[mark])
        if picture[y:y + h, x:x + w].any():
            raise ValueError(f"the mark {mark} lies on another one")
        picture[y:y + h, x:x + w] = resized(ink, w, h)
        places[mark] = [round(v, 6) for v in (x / WIDE, y / HIGH, (x + w) / WIDE, (y + h) / HIGH)]

    image = bpy.data.images.new("brush", WIDE, HIGH)
    image.colorspace_settings.name = "Non-Color"
    pixels = np.ones((HIGH, WIDE, 4), np.float32)
    pixels[..., :3] = picture[::-1, :, None]
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = os.path.join(out, "brush.webp")
    image.file_format = "WEBP"
    image.save(quality=80)
    strip_profile(image.filepath_raw)

    card = bpy.data.meshes.new("brush")
    card.from_pydata([(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)], [], [(0, 1, 2, 3)])
    corners = card.uv_layers.new(name="UVMap")
    for loop in card.loops:
        x, _, z = card.vertices[loop.vertex_index].co
        corners.data[loop.index].uv = (x, z)
    card.materials.append(bpy.data.materials.new("M_Brush"))
    obj = bpy.data.objects.new("brush", card)
    for mark, place in places.items():
        obj[mark] = place
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, "brush.glb"), export_format="GLB", export_extras=True, export_yup=True)
