"""Carved figures, carriers and stage of the water-puppet guild.
Model in the game's Y-up rest space. All articulated seams share the old axes.
"""

from math import cos, pi, sin, tau

from finale import greeter
from loom import (
    BRASS,
    CORD,
    GLOW,
    GOLD,
    HAIR,
    INK,
    IVORY,
    MAROON,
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
from tailor import cuff, hand, legs, plank, seal, stud, tassel

TIMBER = stamp(0, 0xFFF2F5, 2)
OX = stamp(0, 0xB4C4DC, 2)
CARP = stamp(1, 0xFFF9DF, 2)
WAVE = stamp(2, 0xADF9EB, 2)
MAPLE = stamp(3, 0xFFD6A5, 2)
CANE = stamp(3, 0xFFE5AE)
GILT = glint(0xFFBE56)
TARNISH = glint(0x60857A)
LACQUER = glaze(0xB41F26)
PEONY = glaze(0xF34833)
INDIGO = 0x212238
JADE = glaze(0x19726C)
BLACK = glaze(0x201822)


def pin(g, j, p, s, r):
    stud(g, j, p, r, X * s, UMBRA, BRASS)
    g.ball(
        j, GILT, shift(p, r * 0.27 * s), (r * 0.51, r * 0.3, r * 0.51), 8, 4, axis=X * s
    )


def bamboo(g, j, a, b, r, count, rings=BRASS):
    a, b = Vector(a), Vector(b)
    g.sweep(j, CANE, [(*a, r * 1.06), (*a.lerp(b, 0.55), r), (*b, r * 0.92)], 8)
    for k in range(count + 1):
        p = a.lerp(b, k / count)
        d = (b - a).normalized() * r * 0.48
        g.sweep(
            j,
            rings if k in (0, count) else 0x91512D,
            [(*(p - d), r), (*p, 1.19 * r), (*(p + d), r)],
            8,
            caps=False,
        )


def standard(g, j, p, side, size):
    # A cut fly edge, asymmetric waves and two long forked streamers.
    x, y, z = p

    def pt(a, b, c=0):
        return x + side * size * a, y + size * b, z + size * c

    g.ribbon(
        j,
        CARP,
        [
            (*pt(t, h, d), 0, w * size, 0)
            for t, h, d, w in [
                (0, -0.33, 0, 0.32),
                (0.37, -0.4, 0.1, 0.325),
                (0.83, -0.31, -0.12, 0.295),
                (1.2, -0.42, 0.02, 0.20),
            ]
        ],
        cols=6,
        steps=3,
        ridge=(0, 0, 0.048 * size),
        ripple=1.1,
    )
    for s in SIDES:
        g.sweep(
            j,
            GILT,
            [
                (*pt(t, h + s * w, d), size * r)
                for t, h, d, w, r in [
                    (0, -0.33, 0, 0.32, 0.023),
                    (0.37, -0.4, 0.1, 0.325, 0.022),
                    (0.83, -0.31, -0.12, 0.295, 0.018),
                    (1.2, -0.42, 0.02, 0.20, 0.012),
                    (1.49, -0.46, 0.07, 0.18, 0.002),
                ]
            ],
            5,
            steps=2,
        )
        g.ribbon(
            j,
            PEONY,
            [
                (*pt(t, h + s * w, d), 0, r * size, 0)
                for t, h, d, w, r in [
                    (1.09, -0.4, 0, 0.11, 0.102),
                    (1.38, -0.46, 0.08, 0.124, 0.065),
                    (1.64, -0.37, -0.14, 0.21, 0.004),
                ]
            ],
            cols=2,
            steps=2,
            ridge=(0, 0, 0.02 * size),
        )
    g.ball(j, GILT, pt(0, 0.04), size * 0.096, 8, 4)


def ox_leg(g, s, f, j):
    x, z = s * 0.34, f * 0.47
    g.turn(
        j,
        INK,
        [
            (0.36, 0.07, 0.08, x, z + f * 0.07),
            (0.505, 0.095, 0.112, x, z + f * 0.06),
            (0.717, 0.13, 0.13, 0.297 * s, z),
            (0.88, 0.12, 0.105, 0.27 * s, z),
        ],
        10,
    )
    # Dished upper plate, with the brass pivot visible on the outside.
    g.turn(
        j,
        TIMBER,
        [
            (0.432, 0.087, 0.088, x, z + 0.06 * f),
            (0.51, 0.116, 0.124, x, z + 0.072 * f),
            (0.636, 0.139, 0.171, x, z + 0.03 * f),
            (0.78, 0.151, 0.186, x, z),
            (0.897, 0.15, 0.18, x, z),
            (1.013, 0.14, 0.164, x * 0.98, z),
            (1.079, 0.095, 0.12, x * 0.95, z),
            (1.114, 0.05, 0.055, x * 0.95, z),
        ],
        14,
        folds=3,
        depth=0.052,
        twist=0.34,
    )
    g.turn(
        j,
        UMBRA,
        [(0.442, 0.097, 0.093, x, z + 0.06 * f), (0.48, 0.113, 0.116, x, z + 0.07 * f)],
        12,
        caps=False,
    )
    pin(g, j, (x + s * 0.145, 0.863, z), s, 0.081)
    g.ball(j + 1, OX, (x, 0.39, z + f * 0.065), (0.096, 0.098, 0.112), 10, 5)
    pin(g, j + 1, (x + s * 0.083, 0.39, z + f * 0.067), s, 0.055)
    g.turn(
        j + 1,
        TIMBER,
        [
            (0.089, 0.071, 0.08, x, z + 0.022),
            (0.14, 0.089, 0.091, x, z + 0.02),
            (0.207, 0.08, 0.089, x, z),
            (0.29, 0.064, 0.075, x, z + 0.043 * f),
            (0.356, 0.082, 0.099, x, z + 0.063 * f),
        ],
        10,
    )
    g.turn(
        j + 1,
        BRASS,
        [(0.144, 0.091, 0.096, x, z + 0.02), (0.169, 0.092, 0.095, x, z + 0.018)],
        10,
        caps=False,
    )
    for t in SIDES:
        g.turn(
            j + 1,
            BLACK,
            [
                (0.006, 0.057, 0.119, x + 0.066 * t, z + 0.057),
                (0.036, 0.063, 0.128, x + 0.06 * t, z + 0.056),
                (0.092, 0.057, 0.108, x + 0.049 * t, z + 0.04),
                (0.129, 0.048, 0.09, x + 0.044 * t, z + 0.027),
            ],
            10,
            deform=lambda p, a, i, t=t: shift(
                p, 0.014 * t * cos(a), 0, 0.015 * cos(2 * a)
            ),
        )
    g.ball(j + 1, BRASS, (x + s * 0.07, 0.117, z + 0.045), 0.03, 7, 4)


def crescent(g, s, origin, size):
    p = Vector(origin)

    def section(x, y, z, r):
        return (*(p + Vector((s * x, y, z)) * size), r * size)

    g.sweep(
        10,
        TARNISH,
        [
            section(*e)
            for e in [
                (0, 0, 0, 0.086),
                (0.136, 0.018, -0.049, 0.107),
                (0.303, 0.056, -0.078, 0.09),
                (0.398, 0.123, -0.071, 0.071),
                (0.432, 0.21, -0.042, 0.059),
            ]
        ],
        12,
        steps=2,
        folds=5,
        depth=0.034,
    )
    g.sweep(
        10,
        GILT,
        [
            section(*e)
            for e in [
                (0.419, 0.164, -0.058, 0.066),
                (0.433, 0.219, -0.04, 0.061),
                (0.402, 0.305, -0.017, 0.035),
                (0.31, 0.384, 0.008, 0.003),
            ]
        ],
        10,
        steps=3,
    )
    for x, y, z, r, a in [
        (0.09, 0.013, -0.034, 0.111, 0.18),
        (0.133, 0.019, -0.046, 0.111, 0.2),
        (0.297, 0.053, -0.078, 0.092, 0.44),
        (0.423, 0.179, -0.053, 0.063, 1.39),
    ]:
        g.hoop(
            10,
            BRASS if a < 0.2 else GOLD,
            section(x, y, z, r)[:3],
            r * size,
            0.0085 * size,
            axis=(s * cos(a), sin(a), 0),
            n=12,
            m=4,
        )
    for u in range(3):
        g.ball(
            10,
            GILT,
            section(0.178 + u * 0.042, 0.023 + 0.009 * u, 0.041 - u * 0.013, 0)[:3],
            0.015 * size,
            6,
            3,
        )


def ox_head(g, elite):
    g.turn(
        10,
        TIMBER,
        [
            (0.692, 0.078, 0.086, 0, 1.01),
            (0.743, 0.147, 0.131, 0, 0.998),
            (0.817, 0.148, 0.16, 0, 0.964),
            (0.913, 0.139, 0.201, 0, 0.907),
            (0.989, 0.199, 0.204, 0, 0.86),
            (1.101, 0.22, 0.236, 0, 0.802),
            (1.208, 0.247, 0.221, 0, 0.75),
            (1.269, 0.201, 0.178, 0, 0.749),
            (1.324, 0.119, 0.124, 0, 0.751),
            (1.34, 0.04, 0.061, 0, 0.744),
        ],
        22,
        folds=5,
        depth=0.059,
    )
    g.ball(10, glaze(0x945643), (0, 0.797, 1.089), (0.154, 0.085, 0.091), 16, 6)
    g.hoop(10, GILT, (0, 0.687, 1.134), (0.079, 0.097), 0.015, axis=Z, n=22, m=6)
    g.line(
        10,
        BLACK,
        [(-0.12, 0.741, 1.089), (0, 0.723, 1.146), (0.12, 0.741, 1.089)],
        0.012,
        7,
        steps=3,
    )
    for s in SIDES:
        g.ball(10, INK, (0.079 * s, 0.823, 1.157), (0.028, 0.018, 0.011), 8, 4)
        g.ball(10, BLACK, (0.167 * s, 1.052, 1.017), (0.058, 0.044, 0.034), 10, 5)
        g.ball(10, GLOW, (0.173 * s, 1.054, 1.038), (0.039, 0.032, 0.025), 9, 5)
        g.line(
            10,
            BRASS,
            [
                (0.113 * s, 1.068, 1.084),
                (0.159 * s, 1.109, 1.066),
                (0.235 * s, 1.139, 0.994),
            ],
            0.009,
            6,
            steps=2,
        )
        g.ball(10, INK, (0.18 * s, 1.054, 1.061), (0.006, 0.017, 0.005), 6, 4)
        g.sweep(
            10,
            OX,
            [
                (0.071 * s, 1.035, 1.073, 0.011),
                (0.136 * s, 1.095, 1.04, 0.036),
                (0.221 * s, 1.125, 0.965, 0.048),
                (0.249 * s, 1.108, 0.87, 0.011),
            ],
            8,
            steps=2,
        )
        g.sweep(
            10,
            TIMBER,
            [
                (0.153 * s, 1.127, 0.758, 0.04, 0.031),
                (0.313 * s, 1.115, 0.773, 0.08, 0.05),
                (0.454 * s, 1.061, 0.755, 0.093, 0.045),
                (0.553 * s, 1.016, 0.712, 0.003, 0.005),
            ],
            9,
            hint=Z,
            steps=2,
        )
        g.ribbon(
            10,
            BRASS,
            [
                (0.236 * s, 1.115, 0.79, 0, 0.008, 0),
                (0.382 * s, 1.093, 0.833, 0, 0.026, 0),
                (0.511 * s, 1.029, 0.766, 0, 0.003, 0),
            ],
            steps=2,
            cols=3,
        )
        tassel(g, 10, (s * 0.434, 1.038, 0.776), 0.279, PEONY, lean=s * 0.034, w=0.025)
        crescent(g, s, (s * 0.179, 1.223, 0.766), 1.05 if elite else 0.96)
        if elite:
            crescent(g, s, (s * 0.098, 1.32, 0.702), 0.837)
    plate = GOLD if elite else GILT
    for s in SIDES:
        g.sweep(
            10,
            plate,
            [
                (0, 0.907, 1.107, 0.005),
                (0.031 * s, 1.058, 1.055, 0.012),
                (0.052 * s, 1.183, 1.01, 0.022),
                (0.122 * s, 1.249, 0.946, 0.009),
                (0.145 * s, 1.274, 0.898, 0.005),
            ],
            6,
            steps=2,
        )
    g.ribbon(
        10,
        plate,
        [
            (0, 0.979, 1.093, 0.008, 0, 0),
            (0, 1.154, 1.037, 0.042, 0, -0.007),
            (0, 1.289, 0.927, 0.091 if elite else 0.048, 0, -0.015),
            (0, 1.345, 0.761, 0.027, 0, 0),
        ],
        steps=2,
        cols=4,
        ridge=(0, 0.007, 0.014),
    )
    if elite:
        seal(g, 10, (0, 1.272, 0.977), 0.111)
        g.ball(10, GLOW, (0, 1.28, 1.026), 0.028, 8, 4)


def ox_saddle(g):
    # Across the back and down both flanks. Selvedges follow the form.
    arch = [
        (-0.463, 0.758),
        (-0.49, 0.916),
        (-0.45, 1.086),
        (-0.334, 1.223),
        (-0.201, 1.298),
        (0, 1.317),
        (0.201, 1.298),
        (0.334, 1.223),
        (0.45, 1.086),
        (0.49, 0.916),
        (0.463, 0.758),
    ]
    rows = [
        [
            Vector((x, y + 0.024 * cos(t * pi), t * (0.266 + 0.056 * abs(x))))
            for x, y in arch
        ]
        for t in (-1, -0.85, -0.56, 0, 0.56, 0.85, 1)
    ]
    # x then +z winds towards the body. Double layer for hanging edges.
    g.surface(1, CARP, rows, wrap=False, reverse=True, double=True)
    for s in SIDES:
        g.line(1, GILT, rows[-1 if s > 0 else 0], 0.016, 6, steps=2)
        g.ribbon(
            1,
            WAVE,
            [
                (s * x, y, 0, 0, 0, 0.267 * s)
                for x, y in [(0.472, 0.742), (0.497, 0.835), (0.51, 0.927)]
            ],
            cols=6,
            ridge=(0.006 * s, 0, 0),
        )
        for x, y in ((0.475, 0.742), (0.51, 0.927)):
            g.band(1, GOLD, (x * s, y, -0.283), (x * s, y, 0.283), 0.012, 6)
        for k in SIDES:
            tassel(g, 1, (0.469 * s, 0.744, 0.24 * k), 0.243, PEONY, 0.01 * s, 0.019)
        for k in range(7):
            g.ball(
                1,
                GILT,
                (0.475 * s, 0.716, k * 0.06 - 0.18),
                (0.012, 0.023, 0.013),
                5,
                3,
            )


def buffalo(g, elite=False):
    g.sweep(
        1,
        OX,
        [
            (0, 0.91, -0.847, 0.094, 0.16),
            (0, 0.884, -0.729, 0.345, 0.278),
            (0, 0.88, -0.5, 0.414, 0.386),
            (0, 0.919, -0.206, 0.444, 0.373),
            (0, 0.91, 0.157, 0.436, 0.366),
            (0, 0.938, 0.386, 0.417, 0.394),
            (0, 1.017, 0.63, 0.346, 0.301),
            (0, 1.044, 0.737, 0.209, 0.167),
        ],
        18,
        steps=2,
        folds=4,
        depth=0.025,
    )
    for s in SIDES:
        for f in SIDES:
            ox_leg(g, s, f, 2 + (s + 1) * 2 + f + 1)
        g.sweep(
            1,
            TIMBER,
            [
                (s * 0.147, 1.156, -0.671, 0.126, 0.059),
                (s * 0.202, 1.15, -0.526, 0.166, 0.104),
                (s * 0.247, 1.144, -0.331, 0.158, 0.094),
            ],
            10,
        )
    g.sweep(
        1,
        TIMBER,
        [
            (0, 1.12, -0.7, 0.052),
            (0, 1.074, -0.838, 0.047),
            (-0.021, 0.916, -0.929, 0.034),
            (-0.061, 0.675, -0.968, 0.025),
            (-0.054, 0.456, -0.942, 0.021),
        ],
        9,
        steps=2,
    )
    g.sweep(
        1,
        BLACK,
        [
            (-0.054, 0.515, -0.94, 0.035),
            (-0.071, 0.413, -0.953, 0.067),
            (-0.111, 0.301, -0.927, 0.048),
            (-0.16, 0.221, -0.872, 0.005),
        ],
        12,
        folds=5,
        depth=0.23,
        twist=0.55,
    )
    g.band(1, GILT, (-0.057, 0.469, -0.946), (-0.054, 0.502, -0.941), 0.044, 9)
    ox_head(g, elite)
    ox_saddle(g)
    for s in SIDES if elite else (0,):
        bottom = Vector((0.135 * s, 1.305, 0.042))
        top = Vector((0.53 * s, 2.112, -0.993))
        a = (top - bottom).normalized()
        g.ball(1, UMBRA, bottom, (0.127, 0.048, 0.178), 10, 5)
        bamboo(g, 1, bottom, top, 0.032, 6)
        for d in (0.027, 0.116):
            g.band(1, GILT, bottom + a * d, bottom + a * (d + 0.038), 0.056, 9)
        for d in (0.067, 0.085, 0.1):
            g.hoop(1, LACQUER, bottom + a * d, 0.045, 0.011, axis=a, n=10, m=4)
        if elite:
            standard(g, 1, top, s, 0.345)


def buffalo_elite(g):
    buffalo(g, True)


def sash(g, mat, hanging, scale):
    g.turn(
        5,
        mat,
        [
            (0.731, 0.269 * scale, 0.233),
            (0.786, 0.279 * scale, 0.234),
            (0.825, 0.27 * scale, 0.232),
            (0.865, 0.273 * scale, 0.233),
            (0.898, 0.252 * scale, 0.233),
        ],
        26,
        folds=6,
        depth=0.041,
        twist=0.65,
        deform=lambda p, a, i: shift(
            p, 0, 0.019 * sin(a * 2 + 0.7) + 0.021 * sin(a + 0.51 * i)
        ),
    )
    g.ball(
        5,
        mat,
        (0.083, 0.809, 0.23),
        (0.079, 0.073, 0.057),
        12,
        6,
        folds=5,
        depth=0.112,
        twist=0.38,
    )
    for s in SIDES:
        g.ribbon(
            5,
            hanging,
            [
                (0.159 + s * 0.035, 0.432 + s * 0.055, 0.295, 0.062, 0.018, -0.028),
                (0.174 + s * 0.034, 0.521, 0.272, 0.055, -0.008, -0.014),
                (0.115 + s * 0.034, 0.707, 0.249, 0.049, 0.011, 0.009),
                (0.078, 0.814, 0.251, 0.04, 0, 0),
            ],
            steps=2,
            cols=5,
            ridge=(0, 0.007, 0.021),
            ripple=1.09,
        )


def jester_legs(g):
    for i, s in enumerate(SIDES):
        j = 2 + i * 2
        x = 0.146 * s
        # The puppet turns at a ball below each cuff, exposing a rolled seam.
        g.turn(
            j - 1,
            INDIGO,
            [
                (0.378, 0.096, 0.099, x, 0.04),
                (0.4, 0.113, 0.111, x, 0.045),
                (0.441, 0.096, 0.1, x, 0.048),
                (0.48, 0.158, 0.144, x, 0.043),
                (0.584, 0.162, 0.164, x, 0.028),
                (0.763, 0.142, 0.159, x * 0.92, 0),
                (0.826, 0.121, 0.124, x * 0.92, 0),
            ],
            16,
            folds=6,
            depth=0.107,
            twist=0.818,
        )
        g.hoop(j - 1, UMBRA, (x, 0.418, 0.042), 0.11, 0.009, n=12, m=4)
        g.turn(
            j,
            MAPLE,
            [
                (0.015, 0.09, 0.096, x, 0.035),
                (0.081, 0.096, 0.103, x, 0.049),
                (0.137, 0.084, 0.097, x, 0.047),
                (0.178, 0.072, 0.069, x, 0.009),
                (0.341, 0.083, 0.096, x, 0.035),
                (0.406, 0.079, 0.082, x, 0.042),
            ],
            12,
            deform=lambda p, a, i, s=s: shift(
                p, 0.009 * s * cos(a), 0, 0.016 * cos(a) ** 2 if i < 3 else 0
            ),
        )
        g.hoop(j, UMBRA, (x, 0.167, 0.012), (0.077, 0.074), 0.005, n=12, m=4)
        for t in range(5):
            g.ball(
                j,
                MAPLE,
                (x + (t - 2) * 0.037 * s, 0.054, 0.21 - t * 0.013),
                (0.03 - 0.002 * t, 0.049 - 0.003 * t, 0.074),
                7,
                4,
            )
    g.turn(
        5,
        CARP,
        [(0.581, 0.371, 0.242), (0.72, 0.351, 0.234), (0.817, 0.272, 0.213)],
        21,
        folds=6,
        depth=0.052,
        twist=0.61,
        deform=lambda p, a, i: shift(p, 0, -0.071 * cos(a * 4) * (0.9 - 0.31 * i)),
    )


def jester_face(g):
    g.turn(
        6,
        MAPLE,
        [
            (1.326, 0.083, 0.083, 0, 0.029),
            (1.355, 0.119, 0.121, 0, 0.039),
            (1.422, 0.183, 0.158, 0, 0.027),
            (1.494, 0.209, 0.195, 0, 0.009),
            (1.562, 0.216, 0.188),
            (1.619, 0.206, 0.181),
            (1.687, 0.195, 0.163),
            (1.735, 0.159, 0.142),
            (1.774, 0.086, 0.072),
            (1.79, 0.036, 0.026),
        ],
        26,
        folds=4,
        depth=0.026,
    )
    g.turn(
        6,
        BLACK,
        [
            (1.397, 0.154, 0.124, 0, -0.079),
            (1.557, 0.221, 0.174, 0, -0.05),
            (1.704, 0.214, 0.163, 0, -0.017),
            (1.777, 0.137, 0.115, 0, -0.015),
            (1.801, 0.039, 0.044),
        ],
        24,
        folds=9,
        depth=0.034,
        twist=0.44,
        deform=lambda p, a, i: shift(
            p,
            0,
            0.283 * max(0, cos(a)) ** 2 * max(0, 1 - i * 0.51),
            (0.045 if i == 0 else 0.008) * max(0, cos(a)) ** 2,
        ),
    )
    for s in SIDES:
        g.ball(6, MAPLE, (0.212 * s, 1.529, -0.007), (0.053, 0.078, 0.044), 11, 6)
        g.ball(
            6, glaze(0xA55330), (0.227 * s, 1.536, 0.026), (0.026, 0.042, 0.013), 9, 5
        )
        g.line(
            6,
            MAPLE,
            [
                (0.216 * s, 1.512, 0.039),
                (0.23 * s, 1.546, 0.04),
                (0.213 * s, 1.553, 0.042),
            ],
            0.011,
            6,
        )
        a = Vector((s * 0.138, 1.723, -0.028))
        u = Vector((s * 0.67, 0.719, -0.09)).normalized()
        g.ball(
            6,
            BLACK,
            a + 0.078 * u,
            (0.079, 0.076, 0.084),
            16,
            8,
            axis=u,
            folds=7,
            depth=0.06,
            twist=0.41,
        )
        for k in (0, 0.022):
            g.hoop(6, LACQUER, a + 0.014 * u + u * k, 0.069, 0.013, axis=u, n=12, m=5)
        g.sweep(
            6,
            BLACK,
            [
                (0.191 * s, 1.542, 0.067, 0.006),
                (0.192 * s, 1.609, 0.071, 0.028),
                (0.177 * s, 1.674, 0.065, 0.034),
            ],
            7,
            steps=2,
        )
        # Relief cheeks and arched laughing eyes tilted up at the outside.
        g.ball(6, MAPLE, (s * 0.129, 1.499, 0.13), (0.074, 0.066, 0.055), 12, 6)
        g.ball(
            6,
            PEONY,
            (s * 0.146, 1.505, 0.167),
            (0.042, 0.036, 0.017),
            10,
            5,
            axis=(s * 0.24, 1, 0),
            hint=(1, 0, -0.67 * s),
        )
        g.sweep(
            6,
            BLACK,
            [
                (0.018 * s, 1.613, 0.187, 0.004),
                (0.059 * s, 1.65, 0.186, 0.013),
                (0.106 * s, 1.675, 0.159, 0.018),
                (0.148 * s, 1.671, 0.133, 0.01),
                (0.175 * s, 1.654, 0.099, 0.001),
            ],
            7,
            steps=2,
            hint=Y,
        )
        g.ball(
            6,
            glaze(0xFFEFD3),
            (0.083 * s, 1.564, 0.179),
            (0.057, 0.023, 0.014),
            13,
            6,
            hint=(1, 0, -0.38 * s),
        )
        g.ball(6, BLACK, (0.074 * s, 1.563, 0.194), (0.019, 0.019, 0.012), 8, 5)
        g.ball(6, GLOW, (0.07 * s, 1.565, 0.203), (0.008, 0.008, 0.004), 6, 3)
        g.sweep(
            6,
            BLACK,
            [
                (0.026 * s, 1.551, 0.205, 0.003),
                (0.069 * s, 1.581, 0.2, 0.009),
                (0.113 * s, 1.581, 0.177, 0.01),
                (0.152 * s, 1.562, 0.149, 0.001),
            ],
            6,
            steps=3,
        )
        g.line(
            6,
            0xA44822,
            [
                (0.039 * s, 1.54, 0.202),
                (0.089 * s, 1.543, 0.187),
                (0.131 * s, 1.55, 0.164),
            ],
            0.004,
            5,
            steps=2,
        )
    g.ball(6, MAPLE, (0, 1.533, 0.198), (0.037, 0.051, 0.031), 10, 6)
    g.ball(6, MAPLE, (0, 1.51, 0.214), (0.051, 0.029, 0.038), 11, 5)
    for s in SIDES:
        g.ball(6, 0x6C2720, (0.027 * s, 1.496, 0.236), (0.011, 0.006, 0.008), 6, 3)
    # Each band is convex in two axes. Do not let the teeth project past the lip.
    for mat, w, z, h in [
        (LACQUER, 0.143, 0.006, 0.047),
        (BLACK, 0.13, 0.011, 0.036),
        (IVORY, 0.113, 0.017, 0.021),
    ]:
        rows = []
        for a in (-1, 0, 1):
            row = []
            for k in range(-9, 10):
                t = k / 9
                x = w * t
                row.append(
                    Vector(
                        (
                            x,
                            1.426 + 2.47 * x * x + a * h * (1 - 0.91 * t * t),
                            0.192 + z - 1.316 * x * x - 0.005 * a * a + 0.011 * a,
                        )
                    )
                )
            rows.append(row)
        g.surface(6, mat, rows, wrap=False)
    for k in range(-4, 5):
        x = k * 0.023
        g.band(
            6,
            0x93512B,
            (x, 1.429 + 2.47 * x * x, 0.209 - 1.316 * x * x),
            (x, 1.446 + 2.05 * x * x, 0.215 - 1.316 * x * x),
            0.0018,
            4,
        )


def jester(g):
    jester_legs(g)
    g.turn(
        5,
        MAPLE,
        [
            (0.766, 0.219, 0.173),
            (0.851, 0.251, 0.226),
            (0.917, 0.272, 0.236),
            (1.003, 0.283, 0.253),
            (1.123, 0.253, 0.192),
            (1.205, 0.239, 0.148),
            (1.258, 0.242, 0.143),
            (1.302, 0.145, 0.119),
            (1.374, 0.102, 0.109),
        ],
        24,
    )
    g.hoop(5, 0x965031, (0, 0.967, 0.249), 0.013, 0.004, axis=Z, n=9, m=4)
    for s in SIDES:
        # Open-front sleeveless jacket.
        rows = []
        for h, rx, rz, gap in [
            (1.023, 0.287, 0.26, 1.29),
            (1.083, 0.288, 0.244, 0.68),
            (1.189, 0.266, 0.195, 0.41),
            (1.273, 0.232, 0.159, 0.44),
            (1.308, 0.128, 0.125, 0.64),
        ]:
            rows.append(
                [
                    Vector((rx * sin(a) * s, h, rz * cos(a)))
                    for a in [gap + (pi - gap) * t / 10 for t in range(11)]
                ]
            )
        g.surface(5, CARP, rows, wrap=False, double=True, reverse=s < 0)
        g.line(5, GILT, [row[0] for row in rows], 0.012, 6, steps=3)
        g.line(5, GILT, rows[0], 0.011, 6)
        j = 7 if s < 0 else 9
        a, b, p = (
            Vector((0.251 * s, 1.23, 0)),
            Vector((0.364 * s, 1.025, 0.069)),
            Vector((0.414 * s, 0.852, 0.19)),
        )
        g.ball(j, MAPLE, a, (0.092, 0.089, 0.086), 11, 5)
        g.sweep(
            j,
            MAPLE,
            [(*a, 0.083), (*a.lerp(b, 0.34), 0.093), (*a.lerp(b, 0.88), 0.071)],
            11,
        )
        g.ball(j, MAPLE, b, 0.068, 11, 5)
        g.sweep(
            j,
            MAPLE,
            [
                (*b.lerp(p, 0.12), 0.068),
                (*b.lerp(p, 0.39), 0.082),
                (*b.lerp(p, 0.86), 0.061),
            ],
            11,
        )
        pin(g, j, shift(a, 0.089 * s, -0.013, 0), s, 0.035)
        pin(g, j, shift(b, 0.057 * s), s, 0.027)
        g.band(j, UMBRA, b.lerp(p, 0.825), b.lerp(p, 0.867), 0.067, 10)
        # Peg and hammer turn over in his hands. Behind every arm comes its wrist.
        j += 1
        hand(g, j, p, s, skin=MAPLE, bands=False)
        if s < 0:
            d = Vector((0.15, 0.89, 0.39))
            g.sweep(
                j,
                CANE,
                [
                    (*(p - 0.267 * d), 0.002),
                    (*(p - 0.112 * d), 0.027),
                    (*(p + 0.188 * d), 0.031),
                    (*(p + 0.208 * d), 0.054),
                ],
                10,
            )
            g.band(j, GILT, p + 0.18 * d, p + 0.227 * d, 0.058, 10)
        else:
            d = Vector((-0.2, 0.49, 0.85))
            top = p + d * 0.233
            g.band(j, TIMBER, p - d * 0.139, top, 0.037, 10)
            u = Vector((0.939, 0.25, 0.116))
            g.sweep(
                j,
                OX,
                [
                    (*(top + k * u), r)
                    for k, r in [
                        (-0.15, 0.082),
                        (-0.126, 0.098),
                        (-0.044, 0.103),
                        (0.113, 0.101),
                        (0.15, 0.082),
                    ]
                ],
                12,
            )
            for t in SIDES:
                g.band(j, BRASS, top + 0.1 * t * u, top + 0.119 * t * u, 0.102, 12)
    sash(g, JADE, WAVE, 1.069)
    # A basket with an uneven bundle of stakes. Keep it to one side behind his shoulder.
    a, b = Vector((-0.118, 0.772, -0.191)), Vector((0.157, 1.317, -0.232))
    d = (b - a).normalized()
    g.sweep(
        5,
        CANE,
        [(*a, 0.121), (*a.lerp(b, 0.49), 0.145), (*b, 0.133)],
        24,
        folds=12,
        depth=0.08,
        twist=0.07,
    )
    for t in (0.03, 0.096, 0.483, 0.52, 0.9, 0.964):
        g.hoop(
            5,
            MAROON if 0.46 < t < 0.57 else UMBRA,
            a.lerp(b, t),
            0.146 if 0.4 < t < 0.6 else 0.133,
            0.014,
            axis=d,
            n=15,
            m=5,
        )
    for i in range(6):
        v = Vector((0.088 * sin(i * 1.047), 0, 0.088 * cos(i * 1.047)))
        end = b + v + (0.094 + 0.052 * sin(4.7 * i)) * d
        g.band(5, CANE, b + v - d * 0.06, end, 0.031, 8)
        g.band(5, GILT, end, end + d * 0.024, 0.042, 9)
    jester_face(g)


def lamp(g, j, pos, r, rich=True):
    x, y, z = pos

    def profile(mat, stations, n=14, **kw):
        g.turn(j, mat, [(y + a * r, w * r, w * r, x, z) for a, w in stations], n, **kw)

    profile(
        LACQUER,
        [
            (-0.99, 0.33),
            (-0.79, 0.71),
            (-0.43, 0.94),
            (0, 1),
            (0.43, 0.94),
            (0.79, 0.71),
            (0.98, 0.33),
        ],
        16,
        folds=8,
        depth=0.055,
    )
    for s in SIDES:
        profile(GOLD, [(s - 0.126, 0.461), (s + 0.126, 0.461)], 10)
    for i in range(8 if rich else 4):
        a = i * (pi / 4 if rich else pi / 2)
        g.line(
            j,
            GLOW,
            [
                (x + r * k * sin(a), y + r * h, z + r * k * cos(a))
                for h, k in [
                    (-0.88, 0.52),
                    (-0.74, 0.822),
                    (0, 1.058),
                    (0.74, 0.822),
                    (0.88, 0.52),
                ]
            ],
            r * 0.038,
            5,
        )
    tassel(g, j, (x, y - r, z), 1.52 * r, PEONY, 0.24 * r, 0.141 * r)


def roof(g, j, center, size, full):
    # All four roof surfaces meet on raised hip ribs. Ridge rolls, batten
    # channels and the upswept corner follow the same section as the clay tiles.
    cx, cy, cz = center

    def vertex(x, y, z):
        return Vector((cx + x * size, cy + y * size, cz + z * size))

    def tile(f, u, v):
        arch = 0.037 * u * u + (0.104 + v * 0.172) * u**6
        return vertex(
            u * (0.745 + 0.255 * v),
            0.358 * (1 - v) ** 2 + 0.026 * (1 - v) + arch,
            f * v * 0.438,
        )

    jade = glaze(0x225557)
    roofMat = stamp(0, 0x60BCD1, 2) if full else jade
    n = 19 if full else 9
    for f in SIDES:
        rows = [[tile(f, k / n, i / 5) for k in range(-n, n + 1)] for i in range(6)]
        g.surface(
            j,
            roofMat,
            rows,
            wrap=False,
            double=True,
            reverse=f > 0,
            shade=lambda i, k, p: 0.75 + 0.09 * ((k + i * 2) % 5),
        )
        for k in range(-n + 1, n):
            pts = [row[k + n] for row in rows]
            g.line(
                j,
                (TARNISH if not full or k % 3 else JADE),
                pts,
                size * (0.012 if full else 0.018),
                5,
                caps=(False, True),
            )
        for i in range(1, 5 if full else 2):
            g.line(j, jade, rows[i], 0.008 * size, 4, caps=False)
        eave = rows[-1]
        g.line(j, UMBRA, [p - Y * size * 0.037 for p in eave], size * 0.046, 6)
        g.line(j, GOLD, eave, size * 0.019, 6)
        for s in SIDES:
            pts = [tile(f, s, i / 6) for i in range(7)]
            g.line(j, GILT, pts, 0.03 * size, 7)
            g.sweep(
                j,
                GOLD,
                [
                    (*vertex(s * x, y, f * z), r * size)
                    for x, y, z, r in [
                        (0.92, 0.208, 0.425, 0.032),
                        (0.998, 0.32, 0.442, 0.037),
                        (1.044, 0.438, 0.447, 0.023),
                        (0.998, 0.491, 0.449, 0.019),
                        (0.979, 0.438, 0.449, 0.004),
                    ]
                ],
                6,
                steps=2,
                hint=Z,
            )
            hip = [
                [
                    tile(f, s, i / 5).lerp(vertex(s * 0.98, 0.244, 0), v)
                    for v in (0, 0.41, 0.77, 1)
                ]
                for i in range(6)
            ]
            g.surface(j, jade, hip, wrap=False, double=True)
            if full:
                g.line(
                    j,
                    GILT,
                    [
                        vertex(s * x, y, f * z)
                        for x, y, z in [
                            (0.963, 0.21, 0.427),
                            (0.99, 0.28, 0.195),
                            (0.998, 0.302, 0),
                        ]
                    ],
                    0.02 * size,
                )
    for m, h, r in [(UMBRA, -0.013, 0.057), (GOLD, 0.029, 0.023)]:
        g.line(
            j, m, [tile(1, k / 7, 0) + Y * size * h for k in range(-7, 8)], size * r, 7
        )
    if full:
        # Swept ceramic ridge ornaments.
        for s in SIDES:
            neck = [
                (0.041, 0.413, 0.023),
                (0.116, 0.542, 0.03),
                (0.18, 0.563, 0.04),
                (0.254, 0.515, 0.045),
                (0.422, 0.476, 0.034),
                (0.53, 0.563, 0.037),
                (0.619, 0.564, 0.021),
                (0.654, 0.517, 0.002),
            ]
            g.sweep(
                j,
                GILT,
                [(*vertex(s * x, y, 0), r * size) for x, y, r in neck],
                8,
                hint=Z,
                steps=3,
            )
            for t in range(4):
                p = vertex(s * (0.22 + 0.079 * t), 0.514 - 0.011 * t, 0)
                g.sweep(
                    j,
                    BRASS,
                    [
                        (*p, 0.028 * size),
                        (*(p + Vector((s * 0.053, 0.08, 0.015)) * size), 0.001 * size),
                    ],
                    5,
                )
        g.ball(
            j,
            GOLD,
            vertex(0, 0.49, 0),
            (0.055 * size, 0.087 * size, 0.055 * size),
            8,
            5,
        )


def pavilion_body(g, j, base, w, full):
    cx, cy, cz = base

    def at(a, b, c):
        return Vector((cx + a * w, cy + b * w, cz + c * w))

    plank(g, j, TIMBER, at(0, 0.006, 0), w * 1.61, w * 0.079, w * 0.747)
    for s in SIDES:
        for f in SIDES:
            g.band(
                j,
                CARP,
                at(s * 0.63, -0.012, f * 0.32),
                at(s * 0.63, 0.68, f * 0.32),
                w * 0.052,
                10,
            )
            for h in (0.066, 0.59):
                g.band(
                    j,
                    BRASS,
                    at(s * 0.63, h - 0.037, f * 0.32),
                    at(s * 0.63, h + 0.037, f * 0.32),
                    w * 0.064,
                    10,
                )
            if full:
                for h in (0.149, 0.508):
                    g.hoop(
                        j,
                        GILT,
                        at(s * 0.63, h, f * 0.32),
                        w * 0.053,
                        w * 0.007,
                        n=10,
                        m=4,
                    )
        # Split curtain with deeper lapped pleats towards the jamb.
        f = 1 if full else -1
        rows = [
            [
                at(
                    s * (0.018 + 0.564 * t + 0.043 * (1 - t) * (1 - a)),
                    0.033 + 0.559 * a + 0.035 * cos(3 * pi * t) * max(0, 1 - a * 5),
                    f * (0.238 + 0.024 * cos(t * 12 * pi + 0.32 * a)),
                )
                for t in (k / 24 for k in range(25))
            ]
            for a in (0, 0.11, 0.56, 0.942, 1)
        ]
        g.surface(
            j,
            LACQUER,
            rows,
            wrap=False,
            reverse=s * f < 0,
            double=True,
            shade=lambda i, k, p: 0.61 + 0.39 * cos(k * pi / 2) * 0.98,
        )
        g.line(j, GOLD, [row[0] for row in rows], w * 0.012, 5)
        g.line(j, BRASS, rows[0], w * 0.011, 5)
        g.band(
            j,
            TIMBER,
            at(s * 0.63, 0.595, f * 0.312),
            at(s * 0.902, 0.595, f * 0.312),
            w * 0.041,
            6,
        )
        g.band(
            j,
            BRASS,
            at(s * 0.823, 0.421, f * 0.332),
            at(s * 0.823, 0.641, f * 0.321),
            w * 0.008,
            5,
        )
        lamp(g, j, at(s * 0.823, 0.39, f * 0.332), 0.087 * w, full)
        if full:
            for h in (0.074, 0.211):
                g.band(
                    j, OX, at(s * 0.76, h, 0.337), at(s * 0.76, h, -0.328), 0.021 * w, 6
                )
            for k in range(-3, 4):
                g.band(
                    j,
                    TIMBER,
                    at(s * 0.76, 0.047, 0.096 * k),
                    at(s * 0.76, 0.211, 0.096 * k),
                    0.014 * w,
                    5,
                )
            for k in range(12):
                h = 0.075 + k * 0.041
                g.band(j, CANE, at(-0.63, h, -0.31), at(0.63, h, -0.31), w * 0.022, 6)
    plank(g, j, CARP, at(0, 0.557, f * 0.308), 1.249 * w, 0.137 * w, 0.071 * w)
    for h in (0.493, 0.618):
        g.band(j, GILT, at(-0.594, h, f * 0.349), at(0.594, h, f * 0.349), w * 0.012, 6)
    plank(g, j, TIMBER, at(0, 0.532, -f * 0.244), 1.401 * w, 0.246 * w, 0.142 * w)
    roof(g, j, at(0, 0.618, 0), w, full)


def fish(g, j, p, w, s=1, rich=False):
    # The axis follows the tail into the opened mouth. Both sides get eyes.
    x, y, z = p

    def at(a, b, c):
        return Vector((x + s * w * a, y + w * b, z + w * c))

    g.sweep(
        j,
        CARP,
        [
            (*at(u, v, 0), w * r, w * d)
            for u, v, r, d in [
                (-0.59, 0.026, 0.058, 0.038),
                (-0.406, -0.031, 0.122, 0.078),
                (-0.157, 0.004, 0.207, 0.151),
                (0.119, 0.035, 0.227, 0.166),
                (0.266, 0.028, 0.185, 0.153),
                (0.382, 0.006, 0.104, 0.092),
            ]
        ],
        12,
        hint=Y,
    )
    g.sweep(
        j,
        LACQUER,
        [
            (*at(u, h, 0), w * r, w * d)
            for u, h, r, d in [
                (0.13, 0.04, 0.225, 0.169),
                (0.251, 0.035, 0.193, 0.155),
                (0.376, 0.029, 0.092, 0.099),
            ]
        ],
        11,
        hint=Y,
    )
    g.hoop(j, GOLD, at(0.389, 0.029, 0), 0.09 * w, 0.021 * w, axis=X, n=10, m=4)
    g.ball(j, INK, at(0.384, 0.026, 0), (0.032 * w, 0.071 * w, 0.071 * w), 7, 4)
    for side in SIDES:
        v = at(0.236, 0.091, side * 0.151)
        g.ball(j, GILT, v, 0.062 * w, 8, 4)
        g.ball(j, BLACK, v + side * Z * (w * 0.037), 0.04 * w, 7, 4)
        if rich:
            g.line(
                j,
                GOLD,
                [
                    at(0.089, 0.206, 0.031 * side),
                    at(0.049, 0.037, 0.179 * side),
                    at(0.203, -0.143, 0.082 * side),
                ],
                0.015 * w,
                5,
                steps=4,
            )
            g.ribbon(
                j,
                GILT,
                [
                    (*at(0.092, -0.01, side * 0.132), 0.067 * w, 0, 0),
                    (*at(-0.064, -0.132, side * 0.229), 0.105 * w, 0.014 * w, 0),
                    (*at(-0.164, -0.222, side * 0.231), 0.002 * w, 0, 0),
                ],
                steps=2,
                cols=4,
                ridge=(0, 0.025 * w, 0),
            )
        g.sweep(
            j,
            PEONY,
            [
                (*at(u, side * h, 0), w * r, w * d)
                for u, h, r, d in [
                    (-0.449, 0.003, 0.072, 0.058),
                    (-0.626, 0.114, 0.083, 0.028),
                    (-0.719, 0.177, 0.057, 0.026),
                    (-0.786, 0.276, 0.002, 0.004),
                ]
            ],
            7,
            hint=Y,
        )
        g.line(
            j,
            GILT,
            [
                at(-0.48, 0.065 * side, 0),
                at(-0.621, 0.196 * side, 0),
                at(-0.767, 0.261 * side, 0),
            ],
            0.012 * w,
            4,
        )
    g.sweep(
        j,
        GILT,
        [
            (*at(u, v, 0), r * w, d * w)
            for u, v, r, d in [
                (0.127, 0.238, 0.019, 0.021),
                (-0.073, 0.267, 0.091, 0.02),
                (-0.25, 0.279, 0.077, 0.021),
                (-0.361, 0.356, 0.003, 0.003),
            ]
        ],
        7,
        hint=Y,
    )


def master_face(g):
    g.turn(
        6,
        LACQUER,
        [
            (1.326, 0.063, 0.078, 0, 0.055),
            (1.364, 0.106, 0.123, 0, 0.034),
            (1.428, 0.121, 0.135, 0, 0.023),
            (1.482, 0.162, 0.158, 0, 0.008),
            (1.546, 0.156, 0.155),
            (1.649, 0.153, 0.151),
            (1.702, 0.098, 0.089),
        ],
        18,
        folds=3,
        depth=0.035,
        twist=0.72,
    )
    g.ball(6, BLACK, (0, 1.538, -0.092), (0.146, 0.157, 0.109), 14, 7)
    g.sweep(
        6,
        PEONY,
        [
            (0, 1.455, 0.169, 0.023),
            (0, 1.485, 0.201, 0.044, 0.031),
            (0, 1.515, 0.18, 0.029),
            (0, 1.591, 0.151, 0.021),
        ],
        9,
    )
    g.line(
        6,
        BLACK,
        [(-0.07, 1.397, 0.164), (0, 1.42, 0.183), (0.07, 1.397, 0.164)],
        0.014,
        7,
        steps=2,
    )
    for s in SIDES:
        g.ball(6, LACQUER, (0.155 * s, 1.468, -0.006), (0.04, 0.068, 0.043), 9, 5)
        g.hoop(6, GOLD, (s * 0.168, 1.414, 0.008), 0.032, 0.007, axis=Z, n=10, m=4)
        g.sweep(
            6,
            BLACK,
            [
                (s * 0.024, 1.532, 0.167, 0.014),
                (s * 0.071, 1.547, 0.15, 0.031),
                (s * 0.118, 1.572, 0.111, 0.018),
                (s * 0.135, 1.584, 0.089, 0.003),
            ],
            7,
            steps=2,
        )
        g.sweep(
            6,
            GLOW,
            [
                (s * 0.035, 1.535, 0.178, 0.002),
                (s * 0.07, 1.547, 0.175, 0.013, 0.011),
                (s * 0.109, 1.564, 0.139, 0.003),
            ],
            6,
            hint=Y,
            steps=2,
        )
        g.sweep(
            6,
            IVORY,
            [
                (s * 0.012, 1.564, 0.17, 0.006),
                (s * 0.069, 1.594, 0.167, 0.015),
                (s * 0.123, 1.611, 0.114, 0.022),
                (s * 0.147, 1.62, 0.089, 0.002),
            ],
            7,
            steps=2,
        )
        g.sweep(
            6,
            LACQUER,
            [
                (s * 0.076, 1.463, 0.141, 0.026),
                (s * 0.122, 1.488, 0.11, 0.032),
                (s * 0.139, 1.503, 0.051, 0.008),
            ],
            7,
        )
        # The two outer locks, silver ridge and black underlayer.
        g.sweep(
            6,
            0xEED9AF,
            [
                (0, 1.452, 0.18, 0.013),
                (s * 0.067, 1.447, 0.189, 0.02),
                (s * 0.093, 1.383, 0.201, 0.029),
                (s * 0.136, 1.315, 0.18, 0.023),
                (s * 0.159, 1.294, 0.185, 0.003),
            ],
            9,
            steps=3,
            folds=4,
            depth=0.14,
            twist=0.23,
        )
        g.sweep(
            6,
            HAIR,
            [
                (s * 0.142, 1.588, 0.033, 0.029),
                (s * 0.143, 1.485, 0.048, 0.021),
                (s * 0.109, 1.394, 0.114, 0.023),
                (s * 0.042, 1.316, 0.188, 0.007),
            ],
            7,
            steps=2,
        )
    g.sweep(
        6,
        0xE8D7C1,
        [
            (0, 1.397, 0.159, 0.063, 0.035),
            (0, 1.33, 0.204, 0.069, 0.046),
            (0, 1.251, 0.221, 0.052, 0.04),
            (-0.009, 1.148, 0.266, 0.045, 0.034),
            (-0.048, 1.055, 0.276, 0.009),
        ],
        15,
        steps=2,
        folds=6,
        depth=0.14,
        twist=0.37,
    )
    g.sweep(
        6,
        IVORY,
        [
            (0, 1.381, 0.19, 0.024),
            (0.004, 1.326, 0.239, 0.021),
            (0.017, 1.23, 0.258, 0.024),
            (0.031, 1.117, 0.3, 0.005),
        ],
        7,
        steps=2,
    )
    # Court hat. Shamrock side lugs mirror the ends of the temple ridge.
    g.turn(
        6,
        BLACK,
        [
            (1.62, 0.166, 0.168),
            (1.669, 0.184, 0.183),
            (1.733, 0.148, 0.156),
            (1.847, 0.176, 0.154),
            (1.891, 0.186, 0.165),
        ],
        16,
        deform=lambda p, a, i: shift(p, 0, -0.013 * cos(a), -0.014 * i),
    )
    for h, r, z in [
        (1.63, 0.169, -0.009),
        (1.709, 0.179, -0.027),
        (1.883, 0.185, -0.055),
    ]:
        g.turn(
            6,
            GILT,
            [(h, r, r * 0.94, 0, z), (h + 0.016, r + 0.002, r * 0.94, 0, z)],
            16,
            deform=lambda p, a, i: shift(p, 0, -0.013 * cos(a)),
        )
    g.turn(
        6, CARP, [(1.898, 0.165, 0.144, 0, -0.055), (1.913, 0.15, 0.129, 0, -0.055)], 18
    )
    g.hoop(6, GOLD, (0, 1.915, -0.055), (0.122, 0.101), 0.007, n=16, m=4)
    g.ball(6, GILT, (0, 1.918, -0.055), (0.044, 0.029, 0.044), 10, 4)
    g.turn(
        6,
        CARP,
        [
            (1.639, 0.176, 0.176, 0, -0.009),
            (1.681, 0.187, 0.18, 0, -0.017),
            (1.708, 0.178, 0.168, 0, -0.024),
        ],
        16,
        caps=False,
    )
    seal(g, 6, (0, 1.769, 0.138), 0.062)
    for s in SIDES:
        for h in (1.692, 1.816):
            g.sweep(
                6,
                GILT,
                [
                    (0.146 * s, h, -0.034, 0.021),
                    (0.193 * s, h - 0.019, -0.041, 0.022),
                    (0.23 * s, h, -0.058, 0.012),
                    (0.238 * s, h + 0.029, -0.061, 0.002),
                ],
                7,
                steps=2,
            )


def master(g):
    legs(g, INDIGO, wood=True, wrap=LACQUER)
    g.turn(
        5,
        CARP,
        [
            (0.764, 0.195, 0.154),
            (0.896, 0.226, 0.188),
            (1.045, 0.236, 0.18),
            (1.178, 0.29, 0.201),
            (1.239, 0.29, 0.17),
            (1.291, 0.244, 0.138),
            (1.346, 0.101, 0.111),
        ],
        24,
        folds=5,
        depth=0.039,
        twist=0.39,
    )
    g.turn(
        5,
        OX,
        [(0.531, 0.324, 0.241), (0.726, 0.276, 0.229), (0.816, 0.251, 0.205)],
        18,
        folds=7,
        depth=0.064,
    )
    for k in range(10):
        a = k * tau / 10

        def point(r, h, u, a=a):
            return Vector((r * sin(a) + u * cos(a), h, 0.79 * r * cos(a) - u * sin(a)))

        bottom = 0.492 + 0.049 * cos(3 * a)
        rows = [
            [point(r - 0.136 * v * v, h + 0.023 * v * v, v) for v in [-width, 0, width]]
            for h, r, width in [
                (bottom, 0.352, 0.111),
                (0.644, 0.336, 0.11),
                (0.824, 0.263, 0.089),
            ]
        ]
        g.surface(5, CARP, rows, wrap=False, double=True)
        g.line(5, GILT, rows[0] + [row[2] for row in rows[1:]], 0.009, 5)
    sash(g, WAVE, WAVE, 1.044)
    for i, s in enumerate(SIDES):
        x = 0.146 * s
        j = 2 + i * 2
        for y, r, z in [
            (0.108, 0.069, 0.012),
            (0.296, 0.093, 0.033),
            (0.362, 0.089, 0.04),
        ]:
            g.hoop(j, GILT, (x, y, z), (r, r * 1.08), 0.008, n=12, m=4)
        g.sweep(
            j,
            GILT,
            [
                (x, 0.094, 0.154, 0.004),
                (x, 0.155, 0.083, 0.018),
                (x, 0.281, 0.118, 0.008),
                (x, 0.351, 0.137, 0.024),
            ],
            7,
            hint=X,
        )
        stud(g, j, (x, 0.325, 0.138), 0.035)
        g.line(
            j,
            GILT,
            [
                (x + s * 0.086, 0.039, 0.086),
                (x + s * 0.078, 0.062, 0.151),
                (x + s * 0.022, 0.106, 0.202),
                (x - s * 0.05, 0.049, 0.144),
            ],
            0.008,
            5,
            steps=2,
        )
    pavilion_body(g, 5, (0, 1.139, -0.383), 0.544, False)
    for s in SIDES:
        g.line(
            5,
            OX,
            [
                (s * 0.169, 0.89, -0.142),
                (s * 0.24, 0.861, -0.37),
                (s * 0.24, 1.14, -0.405),
            ],
            0.034,
            7,
        )
        g.ribbon(
            5,
            TIMBER,
            [
                (0.11 * s, 0.858, 0.169, 0.036, 0, -s * 0.016),
                (0.174 * s, 1.136, 0.169, 0.033, 0, -s * 0.018),
                (0.205 * s, 1.289, 0.083, 0.036, 0, -s * 0.014),
                (0.208 * s, 1.35, -0.204, 0.033, -0.01, 0),
            ],
            steps=2,
            cols=3,
        )
        stud(g, 5, (0.182 * s, 1.209, 0.16), 0.046)
        j = 7 if s < 0 else 8
        a = Vector((0.247 * s, 1.23, 0))
        b = Vector((0.431 * s, 1.025, 0.064))
        p = Vector((0.592 * s, 0.964, 0.269))
        g.sweep(j, LACQUER, [(*a, 0.096), (*a.lerp(b, 0.55), 0.086), (*b, 0.061)], 10)
        g.ball(j, TIMBER, b, 0.079, 11, 5)
        pin(g, j, b + X * s * 0.064, s, 0.032)
        cuff(g, j, b.lerp(p, 0.12), b.lerp(p, 0.829), CARP, 0.069)
        for i in range(3):
            pos = a.lerp(b, 0.561 - 0.233 * i)
            w = 0.133 + 0.015 * i
            g.sweep(
                j,
                CARP,
                [
                    (*pos, w),
                    (*(pos + Vector((-0.051 * s, 0.077, -0.008))), w * 0.93),
                    (*(pos + Vector((-0.09 * s, 0.099, -0.012))), w * 0.45),
                ],
                12,
                hint=Z,
            )
            g.hoop(j, GOLD, pos, w, 0.011, axis=a - b, n=12, m=4)
        hand(g, j, p, s, skin=TIMBER, bands=False)
        # Hand and fish are rigidly in the same shoulder space. The four
        # filaments end on solid wood even at the extreme wind-up angle.
        d = Vector((0.127 * s, 0, 0.04))
        e = Vector((0.028, 0, -0.096 * s))
        c = p - Y * 0.054
        g.band(j, CANE, c - d, c + d, 0.015, 8)
        g.band(j, CANE, c - e, c + e, 0.014, 7)
        below = c + Vector((s * 0.025, -0.469, 0.011))
        for u in (d, e, -d, -e):
            g.band(j, CORD, c + u * 0.886, below + u * 0.374 + Y * 0.026, 0.0039, 4)
        fish(g, j, below, 0.246, s)
    master_face(g)


def pavilion(g):
    pavilion_body(g, 0, (0, 0.119, 0), 1, True)
    # The apron reaches the piles. Moss and brass sheathing at the water line.
    plank(g, 0, OX, (0, 0.075, 0.34), 1.61, 0.069, 0.071)
    for x in (-0.786, -0.413, 0, 0.413, 0.786):
        for f in SIDES:
            g.turn(
                0,
                TIMBER,
                [
                    (-0.124, 0.044, 0.045, x, f * 0.324),
                    (0.079, 0.041, 0.041, x, f * 0.324),
                    (0.118, 0.058, 0.058, x, f * 0.324),
                ],
                9,
            )
            g.turn(
                0,
                TARNISH,
                [
                    (-0.026, 0.046, 0.046, x, f * 0.324),
                    (0.047, 0.044, 0.044, x, f * 0.324),
                ],
                9,
                caps=False,
            )
    for i in range(27):
        x = (i - 13) * 0.053
        plank(g, 0, (BRASS if i % 7 else GILT), (x, 0.127, 0.385), 0.052, 0.019, 0.108)
    for s in SIDES:
        for k in range(3):
            x = s * (0.209 + k * 0.144)
            g.sweep(
                0,
                GILT,
                [
                    (x, 0.637, 0.356, 0.014),
                    (x + s * 0.05, 0.647, 0.364, 0.01),
                    (x + s * 0.067, 0.685, 0.364, 0.009),
                    (x + s * 0.104, 0.698, 0.361, 0.002),
                ],
                6,
                steps=2,
            )
    seal(g, 0, (0, 0.676, 0.365), 0.063)


def river_carp(g):
    g.turn(
        0, WAVE, [(0, 0.385, 0.135), (0.049, 0.408, 0.142), (0.116, 0.354, 0.112)], 14
    )
    g.band(0, GILT, (0, 0.088, 0), (0, 0.419, 0), 0.036, 7)
    for s in SIDES:
        g.sweep(
            0,
            JADE,
            [
                (0, 0.084, 0.064, 0.024),
                (0.276 * s, 0.136, 0.053, 0.053),
                (0.32 * s, 0.212, 0.048, 0.034),
                (0.258 * s, 0.231, 0.038, 0.015),
                (0.243 * s, 0.19, 0.047, 0.004),
            ],
            6,
            steps=2,
        )
    fish(g, 0, (0.054, 0.42, 0), 0.676, -1, True)


def flag(g):
    g.turn(
        0, TIMBER, [(-0.16, 0.135), (0.16, 0.151), (0.342, 0.108), (0.441, 0.065)], 10
    )
    bamboo(g, 0, (0, 0.301, 0), (0, 2.611, 0), 0.043, 8)
    standard(g, 0, (0, 2.611, 0), 1, 0.974)
    g.sweep(
        0, GILT, [(0, 2.632, 0, 0.043), (0, 2.739, 0, 0.072), (0, 2.889, 0, 0.002)], 8
    )


def lotus(g):
    # Asymmetric group of cupped split leaves with radial creases.
    for i, (x, z, r, h) in enumerate(
        [
            (-0.252, 0.227, 0.318, 0.027),
            (0.216, -0.184, 0.361, 0.04),
            (0.289, 0.314, 0.231, 0.055),
            (-0.244, -0.235, 0.248, 0.06),
        ]
    ):
        rows = []
        for t in (0.026, 0.521, 0.943, 1):
            ring = []
            for k in range(17):
                a = i * 1.31 + (tau - 0.24) * k / 16
                d = r * t * (0.94 + 0.076 * sin(5 * a))
                ring.append(
                    Vector(
                        (
                            x + sin(a) * d,
                            h + 0.048 * t * t + 0.013 * t * (sin(6 * a) + 2 * cos(a)),
                            z + cos(a) * d,
                        )
                    )
                )
            rows.append(ring)
        g.surface(
            0,
            (0x3C754C, 0x4D8552, 0x6E9652, 0x507843)[i],
            rows,
            wrap=False,
            reverse=True,
            shade=lambda j, k, p: (0.58 + 0.17 * j) * (0.83 if k % 2 == 0 else 1.0),
        )
    g.line(
        0,
        0x57814C,
        [(0, 0.019, 0), (0.026, 0.209, 0.03), (0.017, 0.345, 0.022)],
        0.014,
        6,
    )
    g.ball(0, GILT, (0.017, 0.348, 0.022), (0.054, 0.051, 0.054), 8, 4)
    for j in range(15):
        a = j * tau / 8
        d = Vector((sin(a), 0, cos(a)))
        v = Vector((cos(a), 0, -sin(a)))
        outside = j < 8
        if not outside:
            a += pi / 8
            d = Vector((sin(a), 0, cos(a)))
            v = Vector((cos(a), 0, -sin(a)))
        m = Vector((0.017, 0.304, 0.022))
        rows = []
        for t, y, width in [
            (0, 0.0, 0.019),
            (0.263, 0.03, 0.053),
            (0.73, 0.057, 0.065),
            (1, 0.118, 0.002),
        ]:
            p = (
                m
                + d * (0.189 if outside else 0.11) * t
                + Y * y * (1 if outside else 1.52)
            )
            rows.append([p - v * width, p - Y * 0.012 * t, p + v * width])
        g.surface(
            0,
            glaze(0xF88181 if outside else 0xFFCACA),
            rows,
            wrap=False,
            double=True,
            shade=lambda i, k, p: 1.16 - 0.14 * i,
        )
    for i in range(8):
        a = i * 2.413
        x, z = 0.37 * sin(a), -0.343 + 0.092 * cos(a)
        g.ribbon(
            0,
            (0x70984D if i % 2 else 0x52724A),
            [
                (x, 0, z, 0.009, 0, 0),
                (x + 0.04, 0.18, z - 0.03, 0.018, 0, 0.006),
                (x + 0.138, 0.39 + 0.129 * sin(a), z + 0.073, 0.001, 0, 0),
            ],
            cols=2,
        )


PROPS = {
    "prop-pavilion": pavilion,
    "prop-carp": river_carp,
    "prop-flag": flag,
    "prop-lotus": lotus,
}
PROPS["prop-greeter"] = greeter
