"""Turns simulated dust into pictures that the game can light. Started by build.mjs.

What each of them says of a place, in bytes: how open it lies, which is the mean of the light from six sides; how much more of it comes from
the right than from the left, and from above than from below; and how thick the dust is.
"""
import glob
import json
import math
import os
import sys

import numpy as np
import openvdb

# k: how fast it hides what is behind it, kl: how fast it swallows light, both for each metre.
o = dict(k=9, kl=5, pitch=None)
o.update(json.loads(sys.argv[sys.argv.index('--') + 1]))
BOX, AT, SHOWS = (np.array(o[key], np.float32) for key in ('box', 'at', 'shows'))
W, H, D = o['width'], o['height'], o['depth']

# Right, up and away from the eye: straight from the side, or down from the height of the camera of the game.
if o['pitch'] is None:
    axes = np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]], np.float32)
else:
    p = math.radians(o['pitch'])
    axes = np.array([[1, 0, 0], [0, math.sin(p), math.cos(p)], [0, math.cos(p), -math.sin(p)]], np.float32)
du, dv, dw = SHOWS / (W, H, D)
u = ((np.arange(W) + 0.5) / W - 0.5) * SHOWS[0]
v = (0.5 - (np.arange(H) + 0.5) / H) * SHOWS[1]
w = ((np.arange(D) + 0.5) / D - 0.5) * SHOWS[2]
PLANE = AT + u[None, :, None] * axes[0] + v[:, None, None] * axes[1]


def sample(grid, q):
    """Between its eight neighbours, and nothing outside of it."""
    shape = np.array(grid.shape)
    low = np.floor(q).astype(np.int32)
    part = (q - low).astype(np.float32)
    flat, out = grid.ravel(), np.zeros(q.shape[:-1], np.float32)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                at = low + np.array([dx, dy, dz])
                inside = ((at >= 0) & (at < shape)).all(-1)
                at = np.clip(at, 0, shape - 1)
                share = (part[..., 0] if dx else 1 - part[..., 0]) * (part[..., 1] if dy else 1 - part[..., 1]) * (part[..., 2] if dz else 1 - part[..., 2])
                out += flat[(at[..., 0] * shape[1] + at[..., 1]) * shape[2] + at[..., 2]] * share * inside
    return out


def moved(plane, by, axis):
    """Nothing comes in from the other side."""
    out = np.zeros_like(plane)
    source, target = [slice(None)] * 2, [slice(None)] * 2
    source[axis] = slice(0, -by) if by > 0 else slice(-by, None)
    target[axis] = slice(by, None) if by > 0 else slice(0, by)
    out[tuple(target)] = plane[tuple(source)]
    return out


def lit(dust, axis, back, step):
    """How much light from that side still comes to each place. A second, softer share is light that has been scattered."""
    ways = np.flip(dust, axis) if back else dust
    through = np.cumsum(ways, axis) * step * o['kl']
    through = np.flip(through, axis) if back else through
    return 0.72 * np.exp(-through) + 0.28 * np.exp(-0.22 * through)


def spread(plane, hole):
    """Where there is nothing the light of the nearest dust goes on, so that nothing dark creeps in between two texels."""
    fill, count = plane * ~hole, (~hole).astype(np.float32)
    for by in (2, 4, 8, 16, 32):
        for axis in (0, 1):
            fill = fill + moved(fill, by, axis) + moved(fill, -by, axis)
            count = count + moved(count, by, axis) + moved(count, -by, axis)
    plane[hole] = (fill / np.maximum(count, 1e-6))[hole]


with open(o['out'] + '.part', 'wb') as out:
    for frame in o['frames']:
        grid = openvdb.read(sorted(glob.glob(f"{o['folder']}/data/*_{frame:04d}.vdb"))[0], 'density')
        voxel = grid.transform.voxelSize()[0]
        cells = np.zeros([round(float(side) / voxel) for side in BOX], np.float32)
        grid.copyToArray(cells, ijk=(0, 0, 0))
        dust = np.zeros((H, W, D), np.float32)
        for n in range(D):
            dust[..., n] = sample(cells, (PLANE + w[n] * axes[2] - (AT - BOX / 2)) / voxel - 0.5)
        hides = dust * o['k'] * dw
        weight = (1 - np.exp(-hides)) * np.exp(-(np.cumsum(hides, 2) - hides))
        thick = weight.sum(2)
        seen = lambda light: (weight * light).sum(2) / np.maximum(thick, 1e-4)
        right, left = seen(lit(dust, 1, True, du)), seen(lit(dust, 1, False, du))
        top, bottom = seen(lit(dust, 0, False, dv)), seen(lit(dust, 0, True, dv))
        front = seen(lit(dust, 2, False, dw))
        planes = [(right + left + top + bottom + 2 * front) / 6, (right - left) / 2, (top - bottom) / 2]
        for plane in planes:
            spread(plane, thick < 0.02)
        picture = np.stack([planes[0], planes[1] * 0.5 + 0.5, planes[2] * 0.5 + 0.5, thick], -1)
        out.write((np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
os.replace(o['out'] + '.part', o['out'])
