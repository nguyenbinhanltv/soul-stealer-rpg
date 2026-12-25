"""The beasts that guard the swords, as moulds to be cast, see sculpt.py.

The dragon looks at whoever faces the blade, so only the right half of its front
is described. Bird and turtle are seen from the side. Places are (x, f, z): to
the right, to the front and up, in metres, with the space between the eyes at
the origin, and that of the turtle in the middle of its shell. The dyes say what a surface is, whatever lies next to it.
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


# The antlers: a beam, and the tines that leave it, each with its thickness.
DEER = (
    (((0.040, 0.012, 0.050), (0.078, 0.014, 0.082), (0.112, 0.010, 0.118), (0.118, 0.006, 0.166), (0.102, 0.003, 0.202), (0.114, 0.000, 0.244)), (0.0150, 0.0140, 0.0122, 0.0098, 0.0064, 0.0010)),
    (((0.096, 0.011, 0.098), (0.134, 0.008, 0.112), (0.146, 0.004, 0.142), (0.139, 0.000, 0.172)), (0.0105, 0.0092, 0.0062, 0.0009)),
)
# Those of an old one sweep out and forward, and have a tine more.
STAG = (
    (((0.040, 0.014, 0.050), (0.092, 0.018, 0.076), (0.150, 0.014, 0.112), (0.178, 0.008, 0.176), (0.158, 0.004, 0.240), (0.176, 0.000, 0.316)), (0.0180, 0.0172, 0.0156, 0.0132, 0.0090, 0.0010)),
    (((0.126, 0.014, 0.094), (0.180, 0.010, 0.100), (0.216, 0.004, 0.134), (0.214, 0.000, 0.184)), (0.0130, 0.0118, 0.0080, 0.0009)),
    (((0.172, 0.009, 0.160), (0.138, 0.010, 0.176), (0.112, 0.006, 0.206), (0.112, 0.000, 0.252)), (0.0110, 0.0100, 0.0074, 0.0009)),
)


def dragon(antlers=DEER, step=0.0012):
    """The dragon of the Lý: a mask with open jaws, a mane like a wheel of flames, and the antlers of a deer."""
    ends = [p for points, _ in antlers for p in points]
    m = Mould(max(0.180, max(p[0] for p in ends) + 0.014), 0.088, -0.170, max(p[2] for p in ends) + 0.018, step)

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
    for i, (points, thick) in enumerate(antlers):
        m.add(rope(points, thick, 12 if i else 18), 0.004 if i else 0.003, GOLD)
    return m


def bird(neck, bill, step=0.0014):
    """
    The Lạc bird of the drums from the side: a long neck, a longer bill, and a crest that streams away behind.
    `neck` are the places (x, z) through which the neck runs up to the head, `bill` is where the bill ends.
    """
    way = np.array(bill, float) / np.hypot(*bill)
    over = np.array((-way[1], way[0])) * (1 if way[0] > 0 else -1)  # what is up for the bird

    def at(ahead, up, front=0.0):
        x, z = way * ahead + over * up
        return (float(x), front, float(z))

    crest = [((-0.004, 0.012), (-0.050, 0.040), (-0.105, 0.036), (-0.165, 0.064)), ((-0.010, 0.002), (-0.052, 0.012), (-0.092, -0.004), (-0.136, 0.010))]
    places = [*((p[0], p[1]) for p in neck), tuple(bill), *(at(*p)[::2] for lock in crest for p in lock)]
    wide = max(abs(x) for x, _ in places) + 0.042
    m = Mould(wide, 0.050, min(z for _, z in places) - 0.040, max(z for _, z in places) + 0.040, step, whole=True)

    spine = [*((x, 0.0, z) for x, z in neck), at(-0.004, -0.002)]
    m.add(leaf(spine, (0.040, 0.036, 0.029, 0.0255, 0.0260), (0.030, 0.026, 0.023, 0.021, 0.021), 18, 1.7), 0.004)
    # Feathers lie on the neck like scales, each with a hem of gold.
    line = np.array([tuple(p) for p in even(curve(spine), 14)])
    for i in range(1, 12, 2):
        a, b = line[i], line[min(14, i + 3)]
        side = 1 if i % 4 == 1 else -1
        aside = np.array((-(b - a)[2], 0, (b - a)[0])) / max(1e-6, np.hypot((b - a)[0], (b - a)[2])) * side
        m.add(leaf([tuple(b + aside * 0.002 + (0, 0.018, 0)), tuple((a + b) / 2 + aside * 0.014 + (0, 0.023, 0)), tuple(a + aside * 0.019 + (0, 0.015, 0))], (0.005, 0.0150, 0.001), (0.006, 0.008, 0.002), 8, 1.3), 0.0015, GOLD if i % 4 == 1 else SKIN)

    m.add(ball((0, 0, 0), (0.0350, 0.0255, 0.0320)), 0.006)
    # The bill: a ridge above, a line where it opens.
    m.add(leaf([at(0.006, -0.001), at(0.5 * np.hypot(*bill), 0.004), (bill[0], 0.0, bill[1])], (0.0240, 0.0135, 0.0010), (0.0190, 0.0115, 0.0012), 14, 1.5), 0.005, GOLD)
    m.carve(leaf([at(0.022, -0.004, 0.018), at(0.62 * np.hypot(*bill), 0.000, 0.010)], (0.0017, 0.0010), (0.0070, 0.0040), 10, 2.0), 0.0008, THROAT)
    for points, width in zip(crest, ((0.0130, 0.0190, 0.0140, 0.0008), (0.0110, 0.0150, 0.0115, 0.0008))):
        _flame(m, [at(x, z, 0.006) for x, z in points], width, (0.010, 0.011, 0.007, 0.0018), 1.2, 0.002)
    m.add(ball(at(0.006, 0.004, 0.0215), 0.0125), 0.001, GOLD)
    m.add(ball(at(0.006, 0.004, 0.0290), (0.0080, 0.0080, 0.0080)), 0.0004, EYE)
    return m


def turtle(step=0.0017):
    """The golden turtle, seen from the side, on its way to the right: shell, three legs, a head like that of a dragon, held high, and a tail of flames."""
    m = Mould(0.292, 0.112, -0.140, 0.262, step, whole=True)

    # Belly and legs first; the shell lies over them.
    m.add(ball((-0.010, 0.000, -0.032), (0.150, 0.070, 0.036)), 0.004)
    for hip, knee, foot, thick in (((-0.112, 0.040, -0.030), (-0.146, 0.062, -0.062), (-0.140, 0.066, -0.092), (0.032, 0.028, 0.023)),
                                   ((0.078, 0.046, -0.030), (0.098, 0.074, -0.066), (0.090, 0.080, -0.100), (0.038, 0.032, 0.026)),
                                   ((0.142, 0.020, -0.026), (0.176, 0.036, -0.056), (0.182, 0.040, -0.084), (0.032, 0.027, 0.021))):
        m.add(rope((hip, knee, foot), thick, 8), 0.004)
        m.add(ball((foot[0] + 0.010, foot[1], foot[2] - 0.008), (thick[2] * 1.45, thick[2] * 1.05, 0.0165)), 0.004)
        for k in (-1, 0, 1):
            x, f = foot[0] + 0.012 + 0.0165 * k, foot[1] + 0.022 - 0.004 * abs(k)
            m.add(rope(((x - 0.002, f - 0.010, foot[2] - 0.004), (x + 0.003, f + 0.002, foot[2] - 0.010), (x + 0.006, f + 0.004, foot[2] - 0.024)), (0.0085, 0.0066, 0.0010), 5), 0.001, GOLD)
        # Scales down the leg.
        for k in range(3):
            t = 0.18 + 0.30 * k
            p = np.array(hip) * (1 - t) + np.array(foot) * t
            m.add(ball((p[0], p[1] + thick[1] * 0.80, p[2]), (0.0145, 0.0090, 0.0115)), 0.0015, GOLD if k % 2 else SKIN)

    # The shell, cut off below, and its rim.
    dome = Mould(0.292, 0.112, -0.140, 0.262, step, whole=True)
    dome.add(ball((-0.022, 0.000, -0.020), (0.180, 0.094, 0.142)), 0.0001)
    dome.carve(ball((-0.022, 0.000, -1.020), (1.020, 1.020, 1.004)), 0.004)
    lower = dome.far < m.far
    m.far = np.minimum(m.far, dome.far)
    m.dye[lower] = SKIN
    rim = [(-0.202, 0.000, -0.006), (-0.172, 0.054, -0.017), (-0.100, 0.088, -0.024), (-0.022, 0.097, -0.026), (0.056, 0.088, -0.024), (0.128, 0.054, -0.015), (0.160, 0.000, 0.000)]
    m.add(rope(rim, 0.0120, 24), 0.002, GOLD)

    # Neck and head.
    neck = ((0.112, 0.000, -0.006), (0.172, 0.000, 0.016), (0.200, 0.000, 0.070), (0.190, 0.000, 0.124), (0.202, 0.000, 0.160))
    m.add(rope(neck, (0.060, 0.056, 0.046, 0.040, 0.036), 16), 0.005)
    for x, z in ((0.206, -0.004), (0.232, 0.026), (0.240, 0.060), (0.234, 0.092), (0.230, 0.122)):
        m.add(leaf(((x - 0.046, 0.040, z + 0.006), (x - 0.018, 0.034, z - 0.002), (x + 0.004, 0.012, z - 0.004)), (0.0095, 0.0120, 0.0070), (0.008, 0.009, 0.007), 6, 1.6), 0.0015, GOLD)
    m.add(ball((0.204, 0.000, 0.178), (0.048, 0.037, 0.037)), 0.006)
    m.add(ball((0.244, 0.000, 0.186), (0.034, 0.027, 0.024)), 0.008)
    m.add(leaf(((0.226, 0.000, 0.204), (0.262, 0.000, 0.206), (0.283, 0.000, 0.188), (0.279, 0.000, 0.164)), (0.0145, 0.0130, 0.0095, 0.0010), (0.022, 0.019, 0.012, 0.002), 10, 1.7), 0.003, GOLD)
    m.add(leaf(((0.204, 0.000, 0.154), (0.240, 0.000, 0.156), (0.264, 0.000, 0.162)), (0.0135, 0.0110, 0.0055), (0.024, 0.019, 0.010), 8, 1.8), 0.002, GOLD)
    m.carve(leaf(((0.214, 0.030, 0.170), (0.246, 0.024, 0.171), (0.272, 0.012, 0.168)), (0.0026, 0.0036, 0.0036), (0.014, 0.014, 0.014), 8, 2.0), 0.001, THROAT)
    m.add(ball((0.216, 0.0320, 0.192), (0.0100, 0.0080, 0.0088)), 0.0006, EYE)
    m.add(leaf(((0.240, 0.026, 0.200), (0.214, 0.036, 0.207), (0.186, 0.030, 0.222), (0.162, 0.014, 0.246)), (0.0055, 0.0084, 0.0076, 0.0008), (0.009, 0.010, 0.009, 0.002), 10, 1.5), 0.0015, GOLD)
    # Locks behind the cheek, and the flames of the tail.
    for points, width in ((((0.190, 0.030, 0.180), (0.156, 0.032, 0.184), (0.120, 0.012, 0.212)), (0.012, 0.016, 0.0008)), (((0.186, 0.032, 0.160), (0.152, 0.034, 0.152), (0.114, 0.012, 0.164)), (0.012, 0.016, 0.0008)), (((0.182, 0.032, 0.138), (0.156, 0.034, 0.120), (0.124, 0.012, 0.120)), (0.011, 0.014, 0.0008))):
        _flame(m, points, width, (0.010, 0.010, 0.003), 1.25, 0.002)
    for points, width in ((((-0.180, 0.004, -0.018), (-0.228, 0.006, 0.000), (-0.262, 0.004, 0.044), (-0.244, 0.000, 0.090), (-0.214, 0.000, 0.080), (-0.220, 0.000, 0.058)), (0.0170, 0.0165, 0.0140, 0.0110, 0.0090, 0.0060)),
                          (((-0.206, 0.004, -0.014), (-0.246, 0.004, -0.030), (-0.272, 0.000, -0.010)), (0.0120, 0.0100, 0.0010))):
        m.add(rope(points, width, 18), 0.003, GOLD)
    return m
