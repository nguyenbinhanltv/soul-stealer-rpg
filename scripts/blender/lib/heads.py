"""The beasts whose heads guard the swords, as moulds to be cast, see sculpt.py.

Only the right half of the front is described. Places are (x, f, z): to the
right, to the front and up, in metres, with the space between the eyes at the
origin. The dyes say what a surface is, whatever lies next to it.
"""

import numpy as np

from .plates import curve, even
from .sculpt import Mould, ball, leaf, rope

SKIN, GOLD, EYE, THROAT = range(4)


def _hem(points, width, height, keel, share=0.66, steps=12):
    """The upper border of a leaf, on its surface: its middle line, moved aside by a share of its width."""
    line = np.array([tuple(p) for p in even(curve(points), steps)])
    way = np.gradient(line, axis=0)
    aside = np.stack([-way[:, 2], way[:, 0]], 1)
    aside /= np.maximum(1e-9, np.linalg.norm(aside, axis=1))[:, None]
    # Upwards, or outwards where the leaf itself points up.
    if aside[len(aside) // 2] @ np.array([0.35, 1.0]) < 0:
        aside = -aside
    wide, tall = (np.interp(np.linspace(0, 1, len(line)), np.linspace(0, 1, len(v)), v) for v in (width, height))
    line[:, 0] += aside[:, 0] * wide * share
    line[:, 1] += tall * (1 - share ** keel) ** (1 / keel)
    line[:, 2] += aside[:, 1] * wide * share
    return [tuple(p) for p in line]


def _flame(m, points, width, height, keel, melt):
    """A lock with a crest along its middle and a hem of gold."""
    m.add(leaf(points, width, height, 10, keel), melt)
    m.add(rope(_hem(points, width, height, keel), (0.0018, 0.0030, 0.0027, 0.0012), 12), 0.0010, GOLD)


# The mane: root, bend and tip of every lock, from the ear to the chin. The hind row shows between those of the front one.
FRONT_LOCKS = (
    ((0.052, 0.020, 0.012), (0.094, 0.022, 0.032), (0.140, 0.008, 0.016), (0.156, 0.000, 0.034)),
    ((0.056, 0.022, -0.012), (0.100, 0.025, 0.004), (0.146, 0.010, -0.018), (0.164, 0.000, -0.006)),
    ((0.056, 0.022, -0.036), (0.100, 0.025, -0.032), (0.142, 0.010, -0.064), (0.162, 0.000, -0.062)),
    ((0.050, 0.022, -0.060), (0.088, 0.024, -0.070), (0.120, 0.010, -0.108), (0.142, 0.000, -0.116)),
)
HIND_LOCKS = (
    ((0.040, 0.006, 0.040), (0.082, 0.008, 0.066), (0.118, 0.004, 0.056), (0.138, 0.000, 0.076)),
    ((0.060, 0.006, -0.004), (0.110, 0.008, 0.008), (0.150, 0.004, 0.002), (0.166, 0.000, 0.016)),
    ((0.060, 0.006, -0.046), (0.104, 0.008, -0.050), (0.144, 0.004, -0.086), (0.160, 0.000, -0.090)),
    ((0.040, 0.008, -0.080), (0.066, 0.010, -0.106), (0.084, 0.004, -0.136), (0.104, 0.000, -0.150)),
)


def dragon(step=0.0012):
    """The dragon of the Lý: a mask with open jaws, a mane like a wheel of flames, and the antlers of a deer."""
    m = Mould(0.180, 0.088, -0.170, 0.262, step)

    for row, width in ((HIND_LOCKS, (0.012, 0.0165, 0.012, 0.0008)), (FRONT_LOCKS, (0.014, 0.0185, 0.0125, 0.0008))):
        for points in row:
            _flame(m, points, width, (0.010, 0.013, 0.008, 0.0020), 1.2, 0.0015)

    # A crown of three flames rises in front of the steel.
    for points, width in ((((0.034, 0.016, 0.030), (0.046, 0.022, 0.062), (0.036, 0.014, 0.092), (0.046, 0.008, 0.116)), (0.012, 0.015, 0.009, 0.0008)),
                          (((0.000, 0.022, 0.020), (0.000, 0.028, 0.066), (0.000, 0.022, 0.104), (0.000, 0.016, 0.140)), (0.017, 0.023, 0.012, 0.0008))):
        _flame(m, points, width, (0.012, 0.012, 0.008, 0.002), 1.2, 0.003)

    # The skull, and how it draws in towards the snout.
    m.add(ball((0.000, 0.006, 0.000), (0.064, 0.044, 0.056)), 0.006)
    m.add(ball((0.034, 0.020, -0.046), (0.030, 0.026, 0.040)), 0.008)
    m.add(ball((0.000, 0.014, -0.092), (0.040, 0.034, 0.026)), 0.010)
    m.add(ball((0.000, 0.000, -0.064), (0.040, 0.026, 0.050)), 0.006)
    m.add(leaf(((0.000, 0.036, 0.030), (0.000, 0.052, 0.000), (0.000, 0.064, -0.020)), (0.012, 0.014, 0.020), (0.012, 0.014, 0.014), 6, 2.0), 0.010)

    # Deep sockets, and in each an eye that looks out from under its brow.
    m.carve(ball((0.0345, 0.050, -0.003), (0.0215, 0.020, 0.0150)), 0.006)
    m.add(ball((0.0345, 0.0320, -0.0035), (0.0155, 0.0125, 0.0120)), 0.0008, EYE)
    m.add(rope(((0.016, 0.046, -0.013), (0.034, 0.0450, -0.0190), (0.055, 0.034, -0.009)), (0.0026, 0.0032, 0.0018), 8), 0.003)

    # Brows like two flames, with tongues that lick upwards.
    m.add(leaf(((0.007, 0.060, -0.002), (0.022, 0.058, 0.009), (0.046, 0.046, 0.016), (0.070, 0.030, 0.034), (0.084, 0.018, 0.058)), (0.0075, 0.0092, 0.0090, 0.0068, 0.0008), (0.010, 0.011, 0.010, 0.007, 0.002), 12, 1.5), 0.002, GOLD)
    for points in (((0.026, 0.052, 0.012), (0.033, 0.048, 0.026), (0.028, 0.040, 0.042)), ((0.048, 0.042, 0.018), (0.056, 0.036, 0.034), (0.051, 0.028, 0.054))):
        m.add(leaf(points, (0.0068, 0.0052, 0.0008), (0.008, 0.006, 0.002), 8, 1.5), 0.0025, GOLD)
    # A leaf of gold on the forehead.
    m.add(leaf(((0.000, 0.052, 0.006), (0.000, 0.050, 0.030), (0.000, 0.038, 0.066)), (0.0050, 0.0115, 0.0008), (0.007, 0.009, 0.003), 8, 1.2), 0.0015, GOLD)

    # The snout.
    m.add(ball((0.0205, 0.0590, -0.0300), (0.0130, 0.0130, 0.0105)), 0.003, GOLD)
    m.add(ball((0.0000, 0.0680, -0.0225), (0.0145, 0.0125, 0.0125)), 0.003, GOLD)
    m.carve(ball((0.0205, 0.0730, -0.0325), (0.0060, 0.0080, 0.0046)), 0.0015, THROAT)

    # The jaws stand wide open.
    m.carve(ball((0.000, 0.066, -0.0775), (0.0330, 0.0440, 0.0285)), 0.004, THROAT)
    m.add(rope(((0.000, 0.0660, -0.0430), (0.022, 0.0610, -0.0420), (0.040, 0.0480, -0.0480), (0.0435, 0.0390, -0.0680), (0.034, 0.0430, -0.0980), (0.017, 0.0520, -0.1090), (0.000, 0.0550, -0.1100)), (0.0062, 0.0066, 0.0066, 0.0056, 0.0056, 0.0062, 0.0062), 20), 0.0018, GOLD)
    m.add(leaf(((0.000, 0.028, -0.096), (0.000, 0.050, -0.094), (0.000, 0.066, -0.100)), (0.014, 0.012, 0.005), (0.006, 0.006, 0.004), 6, 2.0), 0.002, SKIN)
    for points, width in ((((0.0265, 0.0590, -0.0440), (0.0290, 0.0640, -0.0620), (0.0255, 0.0640, -0.0790)), (0.0066, 0.0048, 0.0006)), (((0.0230, 0.0500, -0.1060), (0.0255, 0.0590, -0.0920), (0.0225, 0.0600, -0.0770)), (0.0056, 0.0042, 0.0006))):
        m.add(rope(points, width, 8), 0.0008, GOLD)
    for x, z, down in ((0.0045, -0.0470, 1), (0.0135, -0.0475, 1), (0.0045, -0.1035, -1), (0.0125, -0.1035, -1)):
        m.add(rope(((x, 0.0590, z), (x, 0.0600, z - 0.0095 * down)), (0.0042, 0.0014), 3), 0.0006, GOLD)
    m.add(ball((0.000, 0.040, -0.1190), (0.024, 0.020, 0.010)), 0.006)

    # Cheeks curled like a cloud.
    m.add(ball((0.0600, 0.0250, -0.0420), (0.0190, 0.0150, 0.0195)), 0.002)
    turns = [(0.0600 + 0.0135 * k * np.cos(a), 0.0350 + 0.0050 * (1 - k), -0.0420 + 0.0140 * k * np.sin(a)) for k, a in ((1 - 0.055 * i, 2.4 - 0.62 * i) for i in range(16))]
    m.add(rope(turns, (0.0030, 0.0026), 36), 0.0010, GOLD)

    # Antlers in the plane of the blade, far enough aside to leave it free.
    horn = ((0.040, 0.012, 0.050), (0.078, 0.014, 0.082), (0.112, 0.010, 0.118), (0.118, 0.006, 0.166), (0.102, 0.003, 0.202), (0.114, 0.000, 0.244))
    m.add(rope(horn, (0.0150, 0.0140, 0.0122, 0.0098, 0.0064, 0.0010), 18), 0.003, GOLD)
    m.add(rope(((0.096, 0.011, 0.098), (0.134, 0.008, 0.112), (0.146, 0.004, 0.142), (0.139, 0.000, 0.172)), (0.0105, 0.0092, 0.0062, 0.0009), 12), 0.004, GOLD)
    return m
