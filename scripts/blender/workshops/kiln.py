"""Bat Trang kiln. Matched cobalt half-shells, fired clay and the kiln mistress."""

from math import cos, pi, sin, tau
from random import Random

from finale import offering
from loom import (
    BRASS,
    GLOW,
    GOLD,
    HAIR,
    INK,
    MAROON,
    PEARL,
    RED,
    SIDES,
    UMBRA,
    Vector,
    X,
    Y,
    Z,
    glaze,
    glint,
    shift,
    stamp,
)
from tailor import body, cord, hand, legs, seal, stud, tassel

PORCELAIN = stamp(0, finish=2)
BLUE = stamp(1)
SCALE = stamp(2, finish=6)
SILK = stamp(3)
VIOLET = glaze(0x262049)
IRON = glint(0x463341)
COPPER = glint(0xB45D34)
CLAY = 0xAC5A32
SOOT = 0x342835
FIRE = (0xFF6C10, 6)
LAVA = (0xFFB434, 6)
PEACOCK = glaze(0x19598A)
NAVY = 0x222850


def chimney(g, j, pos, scale, tilt=0.0):
    def at(x, y, z):
        return Vector(pos) + Vector((x + y * tilt, y, z)) * scale

    def rim(y, r):
        g.hoop(j, GOLD, at(0, y, 0), r * scale, 0.012 * scale, n=16, m=4)

    g.sweep(
        j,
        COPPER,
        [
            (*at(0, y, 0), r * scale)
            for y, r in [
                (0, 0.178),
                (0.034, 0.205),
                (0.061, 0.198),
                (0.145, 0.147),
                (0.226, 0.116),
                (0.294, 0.138),
                (0.316, 0.143),
                (0.332, 0.129),
                (0.326, 0.106),
                (0.27, 0.098),
                (0.192, 0.081),
            ]
        ],
        20,
        hint=X,
    )
    g.band(j, FIRE, at(0, 0.156, 0), at(0, 0.221, 0), 0.113 * scale, 12)
    for y, r in ((0.04, 0.2), (0.074, 0.195), (0.3, 0.142)):
        rim(y, r)
    for i in range(10):
        a = i * tau / 10
        u, v = sin(a), cos(a)
        g.sweep(
            j,
            LAVA if i % 3 == 0 else FIRE,
            [
                (*at(u * r, y, v * r), w * scale)
                for y, r, w in [
                    (0.085, 0.18, 0.021),
                    (0.149, 0.149, 0.024),
                    (0.18, 0.135, 0.017),
                ]
            ],
            6,
        )


def beetle(g, elite=False):
    # The belly carries the legs and dissipates heat through fluted bronze ribs.
    g.ball(1, IRON, (0, 0.587, -0.072), (0.617, 0.301, 0.81), 22, 10)
    for y, w, h in ((0.433, 0.579, 0.72), (0.5, 0.604, 0.773), (0.617, 0.638, 0.823)):
        g.hoop(1, BRASS, (0, y, -0.072), (w, h), 0.023, n=24)
    g.ball(1, SCALE, (0, 0.703, -0.07), (0.61, 0.446, 0.788), 24, 11)
    g.sweep(
        1,
        VIOLET,
        [
            (0, 0.582, 0.431, 0.214, 0.158),
            (0, 0.582, 0.617, 0.303, 0.202),
            (0, 0.553, 0.758, 0.271, 0.199),
            (0, 0.512, 0.879, 0.208, 0.149),
            (0, 0.469, 0.944, 0.106, 0.083),
            (0, 0.435, 1.002, 0.049, 0.031),
        ],
        14,
        steps=2,
        folds=5,
        depth=0.068,
        twist=0.14,
    )
    seal(g, 1, (0, 0.766, 0.769), 0.068)
    for s in SIDES:
        base = 2 if s < 0 else 6
        for i in range(3):
            z = (i - 1) * 0.38
            j = base + i
            a = Vector((s * 0.317, 0.489, z))
            k = Vector((s * (0.813 - 0.061 * abs(i - 1)), 0.553, z * 1.54))
            f = Vector((s * (0.975 - 0.087 * abs(i - 1)), 0.142, z * 1.93))
            q = Vector((s * 0.124, -0.132, 0.223 * (i - 1)))
            g.sweep(j, IRON, [(*a, 0.084), (*a.lerp(k, 0.66), 0.063), (*k, 0.054)], 9)
            g.ball(j, BRASS, k, 0.084, 8, 4)
            g.sweep(
                j,
                VIOLET,
                [
                    (*k, 0.062),
                    (*k.lerp(f, 0.34), 0.094),
                    (*k.lerp(f, 0.72), 0.072),
                    (*f, 0.046),
                    (*(f + q * 0.5), 0.032),
                    (*(f + q), 0.003),
                ],
                9,
            )
            for v in (0.14, 0.75):
                g.band(
                    j,
                    BRASS,
                    k.lerp(f, v),
                    k.lerp(f, v + 0.075),
                    0.085 if v < 0.5 else 0.077,
                    9,
                )
            g.line(
                j,
                BRASS,
                [
                    k + Z * 0.053,
                    k.lerp(f, 0.33) + Z * 0.089,
                    k.lerp(f, 0.78) + Z * 0.063,
                ],
                0.008,
                4,
            )
        g.ball(
            1,
            INK,
            (0.163 * s, 0.541, 0.901),
            (0.049, 0.113, 0.052),
            9,
            5,
            axis=(s, 0.56, -0.4),
            hint=Y,
        )
        g.ball(
            1,
            GLOW,
            (0.164 * s, 0.536, 0.929),
            (0.028, 0.088, 0.041),
            9,
            5,
            axis=(s, 0.56, -0.4),
            hint=Y,
        )
        g.sweep(
            1,
            BRASS,
            [
                (0.057 * s, 0.528, 0.98, 0.012),
                (0.182 * s, 0.606, 0.901, 0.028),
                (0.274 * s, 0.645, 0.794, 0.003),
            ],
            6,
            steps=2,
        )
        w = 1.28 if elite else 1
        g.sweep(
            1,
            IRON,
            [
                (0.155 * s, 0.447, 0.817, 0.067, 0.051),
                (0.249 * w * s, 0.384, 0.992, 0.086 * w, 0.077),
                (0.288 * w * s, 0.277, 1.149, 0.096 * w, 0.068),
                (0.234 * w * s, 0.174, 1.264, 0.066 * w, 0.055),
                (0.098 * s, 0.125, 1.354, 0.004, 0.003),
            ],
            10,
            steps=3,
        )
        g.sweep(
            1,
            GOLD,
            [
                (0.211 * s, 0.47, 0.888, 0.011),
                (0.292 * w * s, 0.436, 1.021, 0.018),
                (0.321 * w * s, 0.299, 1.219, 0.016),
                (0.261 * w * s, 0.193, 1.295, 0.011),
                (0.098 * s, 0.125, 1.358, 0.001),
            ],
            5,
            steps=2,
        )
        for i in range(3):
            g.sweep(
                1,
                BRASS,
                [
                    (0.237 * w * s, 0.384 - 0.062 * i, 1.018 + 0.076 * i, 0.052),
                    (0.147 * w * s, 0.323 - 0.067 * i, 1.092 + 0.068 * i, 0.001),
                ],
                6,
            )
        # Shell hinges sit on the outer edges. The gap reveals a hot core
        # while charging. Full UV panel per wing, no stretched polar cap.
        wing = base + 3

        def plate(t, a, s=s):
            b = 0.086 + (pi - 0.172) * t
            return Vector(
                (
                    s * (0.016 + 0.68 * sin(b) * sin(a)),
                    0.603 + 0.615 * sin(b) * cos(a) + 0.126 * max(0, cos(b)) ** 4,
                    -0.076 + 0.88 * cos(b),
                )
            )

        rows = [[plate(i / 18, k * pi / 22) for k in range(13)] for i in range(19)]
        g.surface(wing, PORCELAIN, rows, wrap=False, reverse=s < 0)
        for k in (0, 12):
            g.line(wing, BRASS, [row[k] for row in rows], 0.021, 6)
        for i in (0, 18):
            g.line(wing, BRASS, rows[i], 0.022, 6)
        for t in (0.17, 0.42, 0.65, 0.87):
            a = plate(t, 1.47)
            g.line(
                wing, BRASS, [plate(t, r) for r in (1.71, 1.55, 1.42, 1.35)], 0.027, 7
            )
            g.ball(wing, GOLD, a, 0.041, 7, 4)
        if elite:
            chimney(g, wing, (0.279 * s, 1.105, -0.193), 1.23, s * 0.33)
    if not elite:
        chimney(g, 1, (0, 1.155, -0.281), 1.09)
    g.line(
        1,
        FIRE,
        [
            (0, 0.742, 0.826),
            (0, 1.114, 0.454),
            (0, 1.214, 0.103),
            (0, 1.195, -0.36),
            (0, 1.032, -0.701),
            (0, 0.755, -0.924),
        ],
        0.028,
        8,
        steps=2,
    )


def beetle_elite(g):
    beetle(g, True)


def palm(g, j, p, angle, r, spread, pleats, hue):
    x, y, z = p

    def at(t, d, fold=0):
        u = angle + spread * t
        return Vector((x + sin(u) * d * r, y + cos(u) * d * r, z + fold * r))

    g.band(j, SOOT, at(0, -0.19), at(0, 0.218), r * 0.043, 9)
    for d0, d1, mat in ((0.32, 0.71, hue), (0.71, 0.91, 0xE59954), (0.91, 1.0, SCALE)):
        rows = []
        for d in (d0, (d0 + d1) * 0.5, d1):
            row = []
            for k in range(2 * pleats + 1):
                f = k / pleats - 1
                edge = (
                    (0.058 * sin(pi * k * 0.5) if r < 0.45 else 0.014 * sin(5 * k))
                    if d == 1
                    else 0
                )
                row.append(at(f, d + edge, d * 0.039 * (k % 2)))
            rows.append(row)
        g.surface(j, mat, rows, wrap=False, double=True)
    for i in range(pleats + 1):
        u = 2 * i / pleats - 1
        g.sweep(
            j,
            BRASS if r < 0.45 or i in (0, pleats) else SOOT,
            [
                (*at(u, 0.061), r * 0.019),
                (*at(u, 0.61), r * 0.011),
                (*at(u, 0.974), r * 0.008),
            ],
            5,
        )
    stud(g, j, at(0, 0.084, 0.031), r * 0.061)


def fan(g):
    legs(g, 0x433641, wrap=0x9E7953)
    body(g, NAVY, binding=0x444260, sash=SOOT)
    g.ribbon(
        5,
        0xC57B39,
        [
            (0, 0.941, 0.181, 0.186, 0, 0),
            (0, 1.1, 0.189, 0.153, 0, 0),
            (0, 1.224, 0.175, 0.102, 0, 0),
        ],
        cols=9,
        ripple=0.49,
        steps=2,
    )
    g.ball(5, PORCELAIN, (0, 1.126, 0.211), (0.073, 0.029, 0.074), 14, 5, axis=Z)
    g.hoop(5, GOLD, (0, 1.126, 0.211), 0.073, 0.009, axis=Z, n=14)
    g.ribbon(
        0,
        SILK,
        [
            (0, 0.396, 0.182, 0.217, 0, 0),
            (0.013, 0.61, 0.224, 0.254, -0.025, 0),
            (0, 0.776, 0.204, 0.192, 0, 0),
        ],
        steps=2,
        cols=10,
        ripple=0.47,
    )
    g.ribbon(
        0,
        0xAB6232,
        [
            (0, 0.429, 0.244, 0.186, 0.064, 0.009),
            (0.036, 0.592, 0.282, 0.197, 0.014, 0),
            (0, 0.815, 0.212, 0.161, 0, 0),
        ],
        steps=2,
        cols=8,
        ripple=0.37,
    )
    g.ribbon(
        0,
        0x603129,
        [
            (-0.084, 0.45, 0.272, 0.054, 0.019, 0),
            (-0.09, 0.563, 0.298, 0.051, 0.011, 0),
        ],
        double=False,
    )
    cord(g, 5, (0.064, 0.808, 0.217), 0.95)
    g.turn(
        5,
        0x94623E,
        [
            (0.799, 0.119, 0.103, 0, -0.238),
            (1.135, 0.147, 0.125, 0, -0.259),
            (1.149, 0.132, 0.109, 0, -0.259),
            (1.073, 0.125, 0.104, 0, -0.259),
        ],
        14,
    )
    for h in range(5):
        g.hoop(
            5,
            0xD0A567,
            (0, 0.818 + 0.083 * h, -0.251),
            (0.124 + 0.006 * h, 0.111 + 0.005 * h),
            0.009,
            n=14,
        )
    for i in range(11):
        u = i * tau / 11
        g.sweep(
            5,
            0xEFBC69,
            [
                (0.075 * sin(u), 1.055, -0.256 + 0.06 * cos(u), 0.018),
                (
                    0.1 * sin(u),
                    1.194 + 0.057 * sin(3 * u),
                    -0.253 + 0.097 * cos(u),
                    0.014,
                ),
            ],
            6,
        )
    for s in SIDES:
        j = 7 if s < 0 else 8
        p = Vector((s * 0.41, 0.94, 0.33)) if s > 0 else Vector((-0.424, 0.718, 0.148))
        g.line(
            5,
            0xD6A25E,
            [
                (s * 0.091, 1.199, 0.192),
                (s * 0.171, 1.275, 0.107),
                (s * 0.17, 1.283, -0.079),
                (s * 0.096, 1.129, -0.27),
            ],
            0.019,
            6,
            steps=2,
        )
        g.sweep(
            j,
            0x333041,
            [
                (0.206 * s, 1.216, 0, 0.079),
                (0.272 * s, 1.189, 0.009, 0.103),
                (0.33 * s, 1.083, 0.022, 0.109),
                (0.365 * s, 1.031, 0.037, 0.122),
            ],
            14,
            hint=Z,
            steps=2,
            folds=5,
            depth=0.07,
            twist=0.77,
        )
        g.sweep(
            j,
            0xD5BA91,
            [(0.328 * s, 1.091, 0.027, 0.089), (0.387 * s, 0.96, 0.059, 0.077)],
            11,
        )
        g.sweep(
            j,
            0xC28A61,
            [
                (0.362 * s, 1.012, 0.046, 0.061),
                (0.389 * s, 0.936, 0.064, 0.071),
                (*Vector((0.385 * s, 0.948, 0.077)).lerp(p, 0.52), 0.063),
                (*p, 0.038),
            ],
            10,
            steps=2,
        )
        hand(g, j, p, s, skin=0xCB9164, hold=s > 0)
        if s < 0:
            for d in (-0.026, 0.026):
                g.line(
                    0,
                    0xE3AA64,
                    [(s * 0.206 + d, 0.81, 0.122), (0.312 * s + d, 0.417, 0.163)],
                    0.018,
                )
        else:
            palm(g, 9, p, 0.838, 0.712, 1.013, 11, 0xECD091)
            tassel(g, j, p - Y * 0.084, 0.187)
    g.sweep(
        6, SOOT, [(0, 1.272, 0, 0.073), (0, 1.445, 0, 0.121), (0, 1.596, 0, 0.138)], 14
    )
    g.turn(
        6,
        SCALE,
        [
            (1.351, 0.058, 0.053, 0, 0.05),
            (1.397, 0.094, 0.083, 0, 0.045),
            (1.482, 0.125, 0.109, 0, 0.035),
            (1.552, 0.123, 0.1, 0, 0.023),
            (1.591, 0.073, 0.068, 0, 0),
        ],
        16,
    )
    for s in SIDES:
        g.ball(
            6,
            INK,
            (0.052 * s, 1.476, 0.131),
            (0.022, 0.046, 0.014),
            9,
            4,
            axis=(s, 0.26, -0.28),
            hint=Y,
        )
        g.ball(
            6,
            GLOW,
            (0.052 * s, 1.476, 0.149),
            (0.012, 0.034, 0.016),
            8,
            4,
            axis=(s, 0.26, -0.28),
            hint=Y,
        )
        g.line(
            6,
            0xD1A573,
            [(0.181 * s, 1.517, 0), (0.127 * s, 1.395, 0.061), (0, 1.328, 0.09)],
            0.008,
            5,
        )
    g.turn(
        6,
        0x53342B,
        [(1.489, 0.354), (1.532, 0.332), (1.618, 0.226), (1.712, 0.071)],
        48,
        folds=16,
        depth=0.025,
        twist=0.106,
        caps=False,
        double=True,
        deform=lambda p, a, i: shift(p, 0, 0.32 * p.z - 0.14 * p.x + 0.035),
    )
    for i in range(20):
        u = i * tau / 20
        g.sweep(
            6,
            0xB58B52,
            [
                (
                    w * sin(u),
                    y + 0.035 + w * (0.32 * cos(u) - 0.14 * sin(u)),
                    w * cos(u),
                    r,
                )
                for y, w, r in [
                    (1.491, 0.354, 0.006),
                    (1.543, 0.326, 0.005),
                    (1.628, 0.222, 0.004),
                    (1.712, 0.071, 0.003),
                ]
            ],
            4,
        )
    g.hoop(6, 0xE8B675, (0, 1.525, 0), 0.364, 0.013, n=32, axis=(0.14, 1, -0.32))
    for i in range(3):
        g.hoop(
            6,
            RED,
            (0, 1.716 + 0.024 * i, 0),
            0.103 - 0.021 * i,
            0.026,
            n=15,
            axis=(0.08 * i, 1, -0.122 * i),
        )
    g.ball(6, MAROON, (0, 1.768, 0), (0.053, 0.045, 0.065))


def empress(g):
    j = 6
    g.turn(
        j,
        PEARL,
        [(1.25, 0.077, 0.076), (1.313, 0.061, 0.06), (1.404, 0.065, 0.061, 0, 0.004)],
        14,
    )

    # Slightly concave temples, raised cheek and brow planes, softened chin.
    def mould(p, a, i):
        if cos(a) > 0:
            z = 0.011 * max(0.0, 1.0 - abs(abs(p.x) - 0.049) * 23.0)
            p.z += z * [0, 0.2, 0.4, 1.0, -0.55, 0.76, 0.0, 0.0, 0.0][i]
        return p

    g.turn(
        j,
        glaze(0xFFE9D2),
        [
            (1.344, 0.024, 0.035, 0, 0.068),
            (1.36, 0.05, 0.06, 0, 0.048),
            (1.392, 0.076, 0.081, 0, 0.029),
            (1.438, 0.101, 0.101, 0, 0.012),
            (1.469, 0.104, 0.099, 0, 0.009),
            (1.495, 0.106, 0.109, 0, 0.008),
            (1.542, 0.112, 0.111, 0, 0.002),
            (1.59, 0.092, 0.092, 0, -0.006),
            (1.62, 0.054, 0.071, 0, -0.014),
        ],
        26,
        deform=mould,
    )
    g.sweep(
        j,
        PEARL,
        [
            (0, 1.42, 0.109, 0.014, 0.009),
            (0, 1.429, 0.122, 0.016, 0.012),
            (0, 1.445, 0.117, 0.012, 0.014),
            (0, 1.491, 0.111, 0.01, 0.009),
        ],
        9,
    )
    g.ball(j, glaze(0x9D2535), (0, 1.396, 0.114), (0.027, 0.008, 0.009), 10, 4)
    g.ball(j, glaze(0xD04B50), (0, 1.387, 0.112), (0.021, 0.006, 0.008), 9, 4)
    for s in SIDES:
        g.sweep(
            j,
            INK,
            [
                (0.015 * s, 1.456, 0.116, 0.001),
                (0.041 * s, 1.463, 0.116, 0.011),
                (0.068 * s, 1.469, 0.097, 0.009),
                (0.09 * s, 1.488, 0.073, 0.001),
            ],
            7,
            hint=Y,
            steps=2,
        )
        g.ball(j, GLOW, (0.047 * s, 1.461, 0.122), (0.01, 0.006, 0.006), 8, 4)
        g.sweep(
            j,
            INK,
            [
                (0.016 * s, 1.488, 0.122, 0.003),
                (0.051 * s, 1.501, 0.112, 0.006),
                (0.077 * s, 1.5, 0.087, 0.003),
                (0.097 * s, 1.488, 0.055, 0.001),
            ],
            6,
            steps=2,
        )
        g.ball(j, PEARL, (0.099 * s, 1.439, -0.004), (0.02, 0.042, 0.022), 8, 5)
        g.hoop(j, GOLD, (0.112 * s, 1.398, 0.006), 0.022, 0.006, n=10, axis=Z)
        g.sweep(
            j,
            GOLD,
            [
                (0.112 * s, 1.384, 0.007, 0.008),
                (0.115 * s, 1.328, 0.011, 0.014),
                (0.112 * s, 1.307, 0.014, 0.002),
            ],
            8,
        )
        g.sweep(
            j,
            HAIR,
            [
                (s * 0.11, 1.423, 0, 0.017, 0.037),
                (s * 0.105, 1.509, 0.024, 0.03, 0.047),
                (s * 0.082, 1.565, 0.044, 0.051, 0.083),
                (s * 0.019, 1.598, 0.012, 0.049, 0.08),
            ],
            10,
            steps=2,
        )
    g.ball(j, HAIR, (0, 1.547, -0.046), (0.139, 0.132, 0.127), 18, 9)
    for r, y in ((0.106, 1.639), (0.091, 1.72), (0.063, 1.786)):
        g.ball(
            j,
            0x251C29,
            (0, y, -0.062),
            (r, r * 0.8, r),
            16,
            6,
            folds=8,
            depth=0.075,
            twist=0.53,
        )
        g.hoop(j, BRASS, (0, y + 0.047, -0.062), r * 0.785, 0.007, n=18)
    for i in range(-3, 4):
        a = i * 0.403
        v = Vector((sin(a), cos(a), -0.29)).normalized()
        p = Vector((0, 1.61, 0.086))

        def leaf(t, w, z, p=p, v=v):
            return (*(p + v * t + Z * z), w, w * 0.65)

        g.sweep(
            j,
            BRASS,
            [
                leaf(0.008, 0.018, 0),
                leaf(0.087, 0.043, 0.009),
                leaf(0.16, 0.002, 0.004),
            ],
            9,
            steps=2,
            hint=(cos(a), -sin(a), 0),
        )
        g.sweep(
            j,
            PORCELAIN,
            [
                leaf(0.036, 0.01, 0.023),
                leaf(0.089, 0.031, 0.032),
                leaf(0.15, 0.001, 0.016),
            ],
            8,
            hint=(cos(a), -sin(a), 0),
        )
    g.ball(j, GOLD, (0, 1.55, 0.117), (0.012, 0.021, 0.007), 8, 4)
    g.ball(j, glaze(RED), (0, 1.548, 0.124), (0.007, 0.013, 0.004), 7, 4)
    for s in SIDES:
        g.sweep(
            j,
            GOLD,
            [
                (0, 1.639, 0.121, 0.011),
                (0.132 * s, 1.641, 0.03, 0.019),
                (0.243 * s, 1.677, -0.018, 0.005),
            ],
            8,
        )
        g.band(
            j, BRASS, (s * 0.194, 1.666, -0.009), (s * 0.194, 1.512, -0.011), 0.005, 5
        )
        for y in (1.607, 1.571, 1.494):
            g.ball(j, GOLD, (s * 0.194, y, -0.011), (0.011, 0.024, 0.011), 7, 4)
    # Freestanding halo attached to the upper back.
    for radius, tube, mat in (
        (0.363, 0.031, COPPER),
        (0.342, 0.007, GOLD),
        (0.388, 0.006, GOLD),
    ):
        g.hoop(5, mat, (0, 1.583, -0.224), radius, tube, n=56, m=8, axis=Z)
    g.hoop(5, FIRE, (0, 1.583, -0.197), 0.364, 0.008, n=54, m=5, axis=Z)
    for i in range(16):
        a = i * tau / 16
        g.ball(5, GOLD, (0.364 * sin(a), 1.583 + 0.364 * cos(a), -0.194), 0.013, 7, 4)


def peacock(g):
    for s in SIDES:
        for i in range(3):
            x = (0.132 - 0.047 * i) * s
            y = 0.739 - 0.085 * i
            z = 0.297 + 0.066 * i
            g.ribbon(
                5,
                GOLD,
                [
                    (x, y - 0.143, z + 0.039, 0.002, 0, 0),
                    (x, y - 0.057, z, 0.041, 0.007 * s, 0),
                    (x * 0.6, y + 0.041, z - 0.039, 0.034, 0, 0),
                    (x * 0.25, y + 0.1, z - 0.067, 0.003, 0, 0),
                ],
                cols=4,
                steps=2,
            )
            p = Vector((x, y - 0.07, z + 0.023))
            g.ball(5, PEACOCK, p, (0.022, 0.04, 0.008), 9, 4, axis=(0.1 * s, 1, -0.36))
            g.ball(5, NAVY, p + Z * 0.008, (0.011, 0.022, 0.005), 8, 4)
    g.sweep(
        5,
        GOLD,
        [
            (0.022, 0.697, 0.312, 0.026),
            (0.043, 0.785, 0.259, 0.071),
            (-0.019, 0.893, 0.247, 0.023),
            (-0.021, 0.95, 0.232, 0.018),
            (0.019, 0.977, 0.228, 0.031),
            (0.08, 0.963, 0.212, 0.002),
        ],
        8,
        steps=2,
    )
    g.ball(5, INK, (0.023, 0.982, 0.259), 0.007, 7, 4)
    for s in SIDES:
        tassel(g, 5, (s * 0.184, 0.746, 0.187), 0.216, lean=0.059 * s)


def potter(g):
    # The unbroken fired vase is the lower garment. Keep the original leg
    # pivots inside the shell while the upper cloth follows the chest.
    g.turn(
        0,
        PORCELAIN,
        [
            (0.026, 0.5),
            (0.108, 0.49),
            (0.229, 0.481),
            (0.354, 0.446),
            (0.501, 0.382),
            (0.64, 0.318),
            (0.756, 0.253),
            (0.842, 0.208),
        ],
        48,
        seam=-pi * 0.5,
        mapping=lambda u, v: (1 - abs(2 * u - 1), v),
    )
    for y, r, mat in (
        (0.013, 0.522, BRASS),
        (0.036, 0.509, UMBRA),
        (0.087, 0.502, GOLD),
        (0.106, 0.497, NAVY),
    ):
        g.hoop(0, mat, (0, y, 0), r, 0.016, n=38)
    g.turn(0, BRASS, [(0.019, 0.51), (0.09, 0.501)], 40, caps=False)
    for i in range(24):
        a = i * tau / 24
        g.ball(
            0,
            GOLD,
            (0.505 * sin(a), 0.056, 0.505 * cos(a)),
            (0.028, 0.018, 0.028),
            7,
            4,
        )
    for i in range(3):
        a = i * tau / 3 + 0.32

        def at(b, y, r, a=a):
            return (sin(a + b) * r, y, cos(a + b) * r)

        g.sweep(
            0,
            FIRE,
            [
                (*at(b, y, r), w)
                for b, y, r, w in [
                    (0, 0.106, 0.495, 0.01),
                    (0.134, 0.196, 0.49, 0.008),
                    (0.059, 0.272, 0.477, 0.007),
                    (0.202, 0.357, 0.45, 0.006),
                    (0.118, 0.45, 0.41, 0.004),
                    (0.225, 0.527, 0.373, 0.002),
                ]
            ],
            5,
        )
    for s in SIDES:
        for sign in SIDES:
            g.ribbon(
                lambda i, k, p: (0, 5, max(0, min(1, (p.y - 0.44) * 2.5))),
                SILK,
                [
                    (0.552 * s, 0.143, 0.089 * sign, 0.012 * s, 0.018, 0.044 * sign),
                    (0.49 * s, 0.263, 0.136 * sign, 0.027 * s, -0.058, -0.126 * sign),
                    (0.414 * s, 0.489, 0.171 * sign, 0.061 * s, -0.066, -0.133 * sign),
                    (0.316 * s, 0.623, 0.144 * sign, 0.054 * s, -0.035, -0.114 * sign),
                    (0.188 * s, 0.795, 0.121 * sign, 0.029 * s, -0.011, -0.109 * sign),
                ],
                steps=2,
                cols=10,
                ridge=(s * 0.038, 0, 0.014 * sign),
                ripple=0.72,
            )
    body(g, BLUE, inner=GOLD, binding=SILK, sash=MAROON)
    empress(g)
    peacock(g)
    for s in SIDES:
        for i in (-1, 0, 1):
            j = (7 if s < 0 else 10) + i + 1
            a = Vector((0.204 * s, 1.208 - 0.065 * (-i), -0.038))
            b = Vector((s * (0.589 - 0.106 * i * i), 1.127 + i * 0.286, -0.063))
            p = Vector((s * (0.813 - 0.195 * i * i), 1.13 + 0.514 * i, 0.15))
            v = (p - b).normalized()
            g.sweep(
                j,
                PEARL,
                [
                    (*a, 0.071, 0.062),
                    (*a.lerp(b, 0.47), 0.066, 0.057),
                    (*b, 0.046, 0.05),
                    (*b.lerp(p, 0.329), 0.062, 0.051),
                    (*b.lerp(p, 0.846), 0.037, 0.041),
                    (*p, 0.034, 0.035),
                ],
                12,
                steps=2,
            )
            g.band(j, BRASS, a.lerp(b, 0.29), a.lerp(b, 0.366), 0.069, 12)
            g.band(j, GOLD, p - v * 0.117, p - v * 0.087, 0.048, 12)
            g.band(j, GOLD, p - v * 0.078, p - v * 0.065, 0.042, 12)
            g.sweep(
                j,
                PORCELAIN,
                [
                    (*b.lerp(p, 0.382), 0.062),
                    (*b.lerp(p, 0.531), 0.057),
                    (*b.lerp(p, 0.641), 0.051),
                ],
                12,
                caps=False,
            )
            if i == -1:
                g.ball(j, PEARL, p, (0.086, 0.036, 0.076), 10, 5)
                x, y, z = p
                g.turn(
                    j,
                    COPPER,
                    [
                        (y + 0.019, 0.051, 0.051, x, z),
                        (y + 0.054, 0.092, 0.092, x, z),
                        (y + 0.129, 0.126, 0.126, x, z),
                        (y + 0.126, 0.11, 0.11, x, z),
                        (y + 0.071, 0.079, 0.079, x, z),
                    ],
                    16,
                )
                g.hoop(j, GOLD, p + Y * 0.125, 0.124, 0.008, n=16)
                g.band(j, LAVA, p + Y * 0.101, p + Y * 0.116, 0.114, 14)
                for k in range(4):
                    g.line(
                        j,
                        PEARL,
                        [
                            shift(p, 0.014 * s, 0.007, (k - 1.5) * 0.033),
                            shift(p, 0.079 * s, 0.036, (k - 1.5) * 0.033),
                            shift(p, 0.094 * s, 0.062, (k - 1.5) * 0.032),
                        ],
                        0.012,
                    )
            elif i == 0:
                hand(g, j, p, s, skin=PEARL)
                for k in SIDES:
                    g.sweep(
                        j,
                        BRASS,
                        [
                            (*(p + Vector((s * x + k * w, y, z))), r)
                            for x, y, z, w, r in [
                                (-0.068, -0.092, 0, 0, 0.013),
                                (0.015, 0.034, 0, 0.023, 0.012),
                                (0.131, 0.248, -0.023, 0.033, 0.012),
                                (0.152, 0.303, -0.032, 0.027, 0.016),
                                (0.144, 0.328, -0.033, 0.007, 0.005),
                            ]
                        ],
                        6,
                    )
            else:
                hand(g, j, p, s, skin=PEARL)
                palm(g, j, p, 0.37 * s, 0.25, 0.96, 7, 0xECCD90)


def pottery(g, x, z, h, w, dye, base=0.0, open_mouth=True):
    def rows(points):
        return [(base + y * h, w * r, w * r, x, z) for y, r in points]

    g.turn(
        0,
        dye,
        rows(
            [
                (0, 0.62),
                (0.056, 0.66),
                (0.21, 0.85),
                (0.47, 1.0),
                (0.64, 0.97),
                (0.76, 0.87),
                (0.84, 0.55),
                (0.901, 0.37),
                (0.968, 0.34),
                (1.0, 0.44),
            ]
        ),
        14,
        caps=(True, False),
        seam=-pi * 0.5,
        mapping=lambda u, v: (1 - abs(2 * u - 1), v),
    )
    g.turn(
        0,
        0xD3B989,
        rows(
            [(0.957, 0.4), (1.0, 0.46), (1.026, 0.439), (1.019, 0.305), (0.886, 0.28)]
        ),
        14,
    )
    g.hoop(0, NAVY, (x, base + h * 0.075, z), w * 0.72, h * 0.014, n=14, m=4)
    if not open_mouth:
        g.ball(
            0,
            glaze(0x779D82),
            (x, base + h * 1.021, z),
            (w * 0.44, h * 0.046, w * 0.44),
            10,
            4,
        )
        g.ball(0, BRASS, (x, base + h * 1.08, z), h * 0.051, 6, 3)


def kiln(g):
    rng = Random(708)
    clay = (0x9D5841, 0xB76842, 0x7D4136, 0x934434, 0xB55A34, 0xA45E42)

    def arch(a, r, z):
        return Vector((r * cos(a), 0.584 + r * sin(a), z))

    def brick(p, m):
        # Four radial edges and two bevelled ends. Shadow mortar seen through the gaps.
        g.surface(0, m, [p[:4], p[4:]], caps=True)

    # A dark slab keeps the ash bed above the old rocky waterline.
    g.turn(
        0,
        0x573738,
        [
            (-0.62, 5.63, 3.62, 0, -1.778),
            (-0.113, 5.52, 3.41, 0, -1.778),
            (0.016, 5.42, 3.293, 0, -1.778),
        ],
        4,
        seam=pi / 4,
    )
    for k in range(-5, 6):
        g.turn(
            0,
            rng.choice(clay),
            [
                (-0.218, 0.296, 0.389, k * 0.406, 0.371),
                (0.079, 0.292, 0.373, k * 0.406, 0.371),
            ],
            4,
            seam=pi / 4,
        )
    for side in SIDES:
        x = 1.716 * side
        g.line(0, CLAY, [(x, -0.14, -2.58), (x, 0.323, -2.58)], 0.95, 8)
        for r in range(3):
            for k in range(3):
                y = 0.107 + r * 0.19
                q = 1.202 + 0.35 * k
                g.turn(
                    0,
                    clay[rng.randrange(6)],
                    [
                        (y - 0.09, 0.251, 0.39, q * side, 0),
                        (y + 0.09, 0.248, 0.381, q * side, 0),
                    ],
                    4,
                    seam=pi * 0.25,
                )
    # Recess the hot refractory lining behind the arch so coals catch parallax.
    for r, m, z in [
        (1.203, 0x2B1821, -0.53),
        (1.087, 0xDF4A13, -0.47),
        (0.9, FIRE, -0.452),
        (0.68, LAVA, -0.391),
    ]:
        row = [arch(i * pi / 18, r, z) for i in range(19)]
        g.surface(
            0,
            m,
            [[Vector((p.x, -0.081, z)) for p in row], row],
            wrap=False,
            reverse=True,
        )
    g.surface(
        0,
        0x41242B,
        [[arch(i * pi / 20, 1.062, z) for i in range(21)] for z in (-1.53, 0.072)],
        wrap=False,
        reverse=True,
    )
    # Staggered voussoirs at the aperture, with three different firing temperatures.
    for ring in range(3):
        n = 13 + ring * 4
        r = 1.074 + 0.315 * ring
        z = 0.24 - 0.11 * ring
        for i in range(n):
            a, b = (i + 0.027) * pi / n, (i + 0.973) * pi / n
            p = [
                arch(t, w, d)
                for d in (z - 0.49, z + rng.uniform(-0.025, 0.015))
                for t, w in [(a, r), (a, r + 0.302), (b, r + 0.302), (b, r)]
            ]
            mat = (
                rng.choice((0x4A2924, 0x683623, 0x88432B))
                if ring == 0
                else rng.choice(clay)
            )
            brick(p, mat)
    for side in SIDES:
        for d in (0.07, -1.88, -3.68):
            g.band(
                0, COPPER, (side * 2.085, -0.21, d), (side * 2.085, 0.63, d), 0.084, 7
            )
        for i in range(6):
            x = 2.081 * side
            z = -0.678 - i * 0.642
            g.turn(
                0,
                rng.choice(clay),
                [(-0.14, 0.406, 0.474, x * 0.85, z), (0.59, 0.418, 0.47, x * 0.85, z)],
                4,
                seam=pi / 4,
            )
    # Vault formed from hand-sized courses, with a thin dark mortar shell.
    g.surface(
        0,
        0x462933,
        [[arch(i * pi / 22, 2.015, z) for i in range(23)] for z in (-4.21, 0.015)],
        wrap=False,
    )
    for i in range(22):
        n = 8 - (i % 2)
        a, b = (i + 0.022) * pi / 22, (i + 0.978) * pi / 22
        for k in range(n):
            z0 = -0.04 - 4.09 * (k + 0.017) / n
            z1 = -0.04 - 4.09 * (k + 0.984) / n
            r = rng.uniform(2.034, 2.072)
            brick(
                [
                    arch(t, w, d)
                    for d in (z1, z0)
                    for t, w in [(a, 1.994), (a, r), (b, r), (b, 1.994)]
                ],
                rng.choice(clay),
            )
    g.surface(
        0,
        0x693331,
        [[arch(i * pi / 18, r, -4.149) for i in range(19)] for r in (0.001, 2.048)],
        wrap=False,
    )
    for z in (0.04, -1.88, -3.716):
        g.line(
            0, COPPER, [arch(i * pi / 26, 2.05, z) for i in range(27)], 0.082, 7, hint=Z
        )
        for i in range(7):
            a = (i + 0.5) * pi / 7
            g.ball(0, BRASS, arch(a, 2.134, z), 0.061, 6, 4)
    for a in (0.37, 1.11, pi - 1.11, pi - 0.37):
        g.band(0, COPPER, arch(a, 2.076, 0.046), arch(a, 2.076, -4.131), 0.067, 7)
    chimney(g, 0, (0, 2.36, -3.373), 3.18)
    for i in range(7):
        p = Vector(
            (rng.uniform(-0.953, -0.588), 0.114 + i * 0.083, rng.uniform(-0.58, -0.09))
        )
        q = Vector(
            (
                rng.uniform(0.67, 0.943),
                rng.uniform(0.09, 0.758),
                rng.uniform(-0.787, -0.021),
            )
        )
        g.band(0, SCALE, p, q, 0.126, 7)
    for i in range(11):
        x, z = rng.uniform(-0.81, 0.81), rng.uniform(-0.29, 0.163)
        h = 0.43 + (1 - abs(x)) * 0.49 + rng.uniform(-0.15, 0.15)
        g.sweep(
            0,
            (0xFF7A13, 7),
            [
                (x, 0.103, z, 0.13, 0.084),
                (x + 0.043, 0.31, z, 0.116, 0.074),
                (x - 0.075, 0.54 * h + 0.168, z - 0.036, 0.078, 0.05),
                (x + 0.022, h, z - 0.036, 0.003, 0.001),
            ],
            6,
            steps=2,
        )
        g.sweep(
            0,
            (0xFFD036, 7),
            [
                (x, 0.084, z + 0.072, 0.09),
                (x + 0.059, 0.293, z + 0.081, 0.061),
                (x - 0.037, h * 0.654, z + 0.075, 0.003),
            ],
            6,
        )
    for i in range(32):
        x, z = rng.uniform(-1.04, 1.04), rng.uniform(-0.51, 0.317)
        g.ball(
            0,
            rng.choice([FIRE, LAVA, SCALE, RED]),
            (x, rng.uniform(0.012, 0.168), z),
            (0.152, 0.092, 0.109),
            7,
            4,
            axis=(rng.uniform(-0.54, 0.54), 1, rng.uniform(-0.63, 0.63)),
        )
    # Stacked fuel on the right. Shelf and celadon-ware to the left.
    for i in range(3):
        for k in range(4 - i):
            a = (2.36 + 0.321 * k + 0.163 * i, 0.167 + 0.273 * i, -0.167)
            g.band(0, 0x553027, a, shift(a, 0.075, 0.04, -1.44), 0.163, 8)
            g.band(0, 0xB97D4B, a, shift(a, 0, 0, 0.043), 0.147, 8)
    for x in (-3.64, -2.296):
        for z in (-1.549, -0.91):
            g.band(0, 0x66402E, (x, 0, z), (x, 1.822, z), 0.065, 8)
    for i, h in enumerate((0.757, 1.616)):
        for k in range(4):
            z = -0.937 - 0.18 * k
            g.band(0, 0x996849, (-3.76, h, z), (-2.13, h, z), 0.119, 4)
        for k in range(3):
            x = -3.483 + k * 0.48
            g.turn(
                0,
                PORCELAIN if i == 1 else PEARL,
                [
                    (h + 0.098, 0.091, 0.091, x, -1.113),
                    (h + 0.164, 0.151, 0.151, x, -1.113),
                    (h + 0.274, 0.209, 0.209, x, -1.113),
                    (h + 0.28, 0.192, 0.192, x, -1.113),
                    (h + 0.128, 0.087, 0.087, x, -1.113),
                ],
                12,
            )
    pottery(g, -2.468, -0.238, 1.226, 0.307, PORCELAIN)
    pottery(g, -3.166, -0.301, 1.36, 0.35, glaze(0x7FA88B), open_mouth=False)


def shield(g, cracked=False):
    # Echo the 1.8m collision against shards. No part is used as a player collider.
    g.turn(0, BRASS, [(0, 1.697), (0.037, 1.726), (0.103, 1.696), (0.131, 1.611)], 32)
    profile = [
        (0.116, 1.622),
        (0.229, 1.564),
        (0.53, 1.361),
        (0.754, 1.124),
        (0.908, 0.876),
        (0.961, 0.693),
    ]
    g.turn(
        0,
        PORCELAIN,
        profile,
        48,
        seam=-pi * 0.25,
        mapping=lambda u, v: (1 - abs(2 * (u * 2 % 1) - 1), v),
    )
    for y, r, mat in (
        (0.022, 1.732, GOLD),
        (0.117, 1.624, GOLD),
        (0.143, 1.61, NAVY),
        (0.902, 0.9, NAVY),
    ):
        g.hoop(0, mat, (0, y, 0), r, 0.018, n=36, m=4)
    for i in range(10):
        a = i * tau / 10
        g.sweep(
            0,
            BRASS,
            [
                (sin(a) * r, y, cos(a) * r, w, w * 0.49)
                for r, y, w in (
                    (0.124, 1.004, 0.051),
                    (0.309, 1.002, 0.11),
                    (0.638, 0.961, 0.006),
                )
            ],
            7,
            hint=(cos(a), 0, -sin(a)),
        )
    g.ball(0, GOLD, (0, 0.996, 0), (0.219, 0.11, 0.219), 10, 5)
    g.hoop(0, BRASS, (0, 1.197, 0), 0.143, 0.051, n=14, axis=Z)
    if cracked:
        for i in range(7):
            base = i * tau / 7
            points = []
            for k, (h, r) in enumerate(profile):
                a = base + 0.094 * sin(i * 6 + k * 2.0)
                points.append(((r + 0.014) * sin(a), h + 0.012, (r + 0.014) * cos(a)))
            g.line(0, SOOT, points, 0.043, 6)
            g.line(
                0,
                FIRE,
                [(x * 1.019, y + 0.028, z * 1.019) for x, y, z in points],
                0.022,
                6,
            )


def wheel(g):
    g.turn(
        0,
        SCALE,
        [
            (0, 0.782),
            (0.073, 0.817),
            (0.131, 0.672),
            (0.158, 0.654),
            (0.227, 0.871),
            (0.271, 0.891),
        ],
        24,
    )
    g.hoop(0, BRASS, (0, 0.256, 0), 0.879, 0.023, n=24)
    g.hoop(0, 0xB57D49, (0, 0.278, 0), 0.663, 0.021, n=24)
    for i in range(6):
        a = i * tau / 6
        g.band(
            0,
            0x6B362D,
            (0.834 * sin(a), 0.02, 0.834 * cos(a)),
            (0.747 * sin(a), 0.239, 0.747 * cos(a)),
            0.115,
            7,
        )


def clay(g):
    g.turn(
        0,
        glaze(0xB87748),
        [
            (0.27, 0.54),
            (0.326, 0.546),
            (0.395, 0.391),
            (0.428, 0.39),
            (0.46, 0.299),
            (0.486, 0.322),
            (0.535, 0.248),
            (0.56, 0.269),
            (0.619, 0.206),
            (0.673, 0.139),
            (0.69, 0.041),
        ],
        20,
        folds=4,
        depth=0.054,
        twist=0.81,
        deform=lambda p, a, i: shift(p, 0.009 * i, 0.009 * cos(a * 3 + i), 0.0),
    )


def case(g):
    pottery(g, -0.12, 0.047, 0.894, 0.241, PORCELAIN)
    pottery(g, 0.186, -0.224, 0.726, 0.195, glaze(0x729484), open_mouth=False)


PROPS = {
    "prop-oven": kiln,
    "prop-glaze": shield,
    "prop-crack": lambda g: shield(g, True),
    "prop-turntable": wheel,
    "prop-clay": clay,
    "prop-vases": case,
}
PROPS["prop-offering"] = offering
