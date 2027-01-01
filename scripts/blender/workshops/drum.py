"""Dong Son processional figures and instruments. One rigged surface per
character, one shared engraved atlas. The sun count is geometry, not a decal.
"""

from math import cos, pi, sin, tau

from finale import echo
from loom import (
    BRASS,
    CORD,
    GLOW,
    GOLD,
    HAIR,
    IVORY,
    SIDES,
    Vector,
    X,
    Y,
    Z,
    frame,
    glaze,
    glint,
    shift,
    stamp,
)
from tailor import cuff, hand, plank, stud, tassel

BRONZE = stamp(3, 0xFFF3CC, 1)
SHADOW = stamp(3, 0x9B9C96, 1)
FACE = stamp(3, 0xFFDFA2, 1)
DRUM = stamp(0, 0xFFF9DF, 1)
STORY = stamp(1, 0xFFFBDC, 1)
FLAG = stamp(2, 0xFFF3DB, 0)
PATINA = glint(0x377876)
SLATE = glint(0x284253)
BLUE = 0x263758
SKY = 0x335077
BLACK = 0x141822
SCARLET = 0xB52024
DARK_RED = 0x721D22
INDIGO = 0x282A44
BONE = glaze(0xFFEDC9)
HONEY = glint(0xF2BF6B)
GLINT = (0x42DCA9, 4)
LEATHER = 0x4C2A28
UMBER = 0x87542B


def register(i, tile=1):
    """UV on a single register of the cast relief."""
    lo, hi = [
        (0.018, 0.115),
        (0.126, 0.244),
        (0.266, 0.414),
        (0.429, 0.584),
        (0.622, 0.725),
        (0.771, 0.891),
        (0.891, 0.989),
    ][i]
    return lambda u, v: (u, 1 - hi + (hi - lo) * v)


def vane(g, j, mat, p, q, span, bend, trim=True):
    # Canoe shaped cross-sections keep a real underside on a flapping wing.
    # Midrib and tip are solid. Side edges converge before the coloured point.
    a, b, d, v = map(Vector, (p, q, bend, span))

    def pos(t):
        return a.lerp(b, t) + d * (4 * t * (1 - t))

    prof = [
        (0, 0.23),
        (0.22, 0.83),
        (0.51, 1),
        (0.82, 0.668),
        (0.956, 0.192),
        (1, 0.014),
    ]
    g.sweep(
        j,
        mat,
        [(*pos(t), v.length * w, v.length * 0.261 * w) for t, w in prof],
        6,
        hint=v,
        shade=lambda i, k, p: 1.05 if k in (0, 3, 4) else 0.81,
        caps=False,
    )
    if trim:
        axis = (b - a).normalized()
        n = v.cross(axis).normalized()
        points = []
        for t, w in prof:
            points.append(
                (
                    *(pos(t) + v * 0.802 * w + n * v.length * w * 0.09),
                    v.length * (0.078 - 0.059 * t),
                )
            )
        g.sweep(j, HONEY, points, 4, hint=n, caps=False)


def bell(g, j, p, r):
    x, y, z = p

    def mold(mat, rows):
        g.turn(j, mat, [(y + k * r, w * r, w * r, x, z) for k, w in rows], 10)

    mold(
        BRONZE, [(-0.91, 1), (-0.75, 0.868), (0.08, 0.66), (0.34, 0.488), (0.48, 0.146)]
    )
    for h, w in ((-0.869, 0.976), (-0.611, 0.843), (0.048, 0.696)):
        g.hoop(j, GOLD, (x, y + r * h, z), w * r, 0.078 * r, n=10, m=4)
    mold(SHADOW, [(-1.29, 0.18), (-0.797, 0.27)])
    g.ball(j, HONEY, (x, y - 1.32 * r, z), 0.304 * r, 8, 4)
    g.hoop(j, HONEY, (x, y + 0.616 * r, z), 0.251 * r, 0.092 * r, axis=Z, n=8, m=4)


def bird_leg(g, j, s):
    x = s * 0.133
    a, b, c = (
        Vector((s * 0.15, 0.8, 0)),
        Vector((x, 0.494, -0.102)),
        Vector((x, 0.074, 0.035)),
    )
    g.ball(j, PATINA, a, (0.088, 0.098, 0.121), 10, 5)
    g.sweep(
        j,
        BRONZE,
        [
            (*a, 0.071),
            (*a.lerp(b, 0.36), 0.062),
            (*a.lerp(b, 0.62), 0.035),
            (*b, 0.026),
        ],
        9,
    )
    for t, r in ((0.42, 0.062), (0.837, 0.037)):
        g.band(j, HONEY, a.lerp(b, t), a.lerp(b, t + 0.061), r, 8)
    g.ball(j, SHADOW, b, 0.054, 10, 5)
    stud(g, j, b + X * s * 0.04, 0.048, X * s)
    g.sweep(
        j,
        BRONZE,
        [
            (*b, 0.027),
            (*b.lerp(c, 0.098), 0.029),
            (*b.lerp(c, 0.5), 0.02),
            (*b.lerp(c, 0.848), 0.029),
            (*c, 0.04),
        ],
        8,
    )
    for t in (0.091, 0.157, 0.79, 0.889):
        g.band(j, HONEY, b.lerp(c, t), b.lerp(c, t + 0.032), 0.034, 8)
    g.ball(j, BRONZE, c, (0.05, 0.042, 0.05), 9, 4)
    for i in (-1, 0, 1, 2):
        f = 1 if i != 2 else -1
        d = (0.238 if not i else 0.172) if f > 0 else 0.116
        a = Vector((0.086 * i * s if f > 0 else 0.012 * s, 0, d * f))
        g.sweep(
            j,
            BRONZE,
            [
                (*(c + a * t + Y * h), r)
                for t, h, r in [
                    (0, 0, 0.022),
                    (0.448, -0.036, 0.021),
                    (0.75, -0.034, 0.017),
                    (0.808, -0.032, 0.014),
                ]
            ],
            7,
        )
        g.sweep(
            j,
            GOLD,
            [
                (*(c + a * t + Y * h), r)
                for t, h, r in [
                    (0.737, -0.032, 0.016),
                    (0.918, -0.036, 0.014),
                    (1.066, -0.07, 0.002),
                ]
            ],
            6,
            steps=2,
        )
        g.band(j, HONEY, c + a * 0.441 - Y * 0.031, c + a * 0.523 - Y * 0.036, 0.023, 6)


def bird_wing(g, j, s, elite):
    feathers = SLATE if elite else BONE
    a = Vector((0.21 * s, 1.102, 0.118))
    b = Vector((0.31 * s, 1.004, -0.287))
    g.sweep(
        j,
        PATINA,
        [
            (*a, 0.112),
            (*a.lerp(b, 0.46), 0.143),
            (*b, 0.092),
            (s * 0.399, 0.72, -0.392, 0.044),
        ],
        10,
    )
    # Overlap from primaries to coverts. The lowest tips clear the feet even
    # when the wing opens with the existing shoulder pivot.
    for layer, n in enumerate((9, 8, 6, 4)):
        for i in range(n):
            t = i / (n - 1)
            x = 0.22 + 0.039 * layer
            y = 1.094 - 0.203 * t + 0.05 * layer
            z = 0.199 - 0.642 * t + 0.068 * layer
            h = (
                [0.262, 0.43, 0.65, 0.864][layer]
                + (0.37 - 0.102 * layer) * t
                - 0.117 * sin(t * pi)
            )
            tip = (
                s * (0.43 + 0.033 * layer + 0.128 * t),
                h,
                z - 0.149 - t * (0.468 - 0.094 * layer),
            )
            lead = layer == 3
            mat = (
                [PATINA, SLATE, BLUE, STORY]
                if elite
                else [PATINA, feathers, feathers, STORY]
            )[layer]
            if layer == 1 and i % 3 == 1:
                mat = SLATE if elite else IVORY
            vane(
                g,
                j,
                mat,
                (s * x, y, z),
                tip,
                (0.013 * s, 0.029, -0.086 + 0.007 * layer),
                (0.077 * s, 0.044, -0.021),
                trim=layer < 2 or lead,
            )
    p = (0.371 * s, 1.125, 0.127)
    stud(g, j, p, 0.093, X * s, SHADOW, HONEY)
    g.ball(j, HONEY, (0.395 * s, 1.125, 0.127), (0.029, 0.056, 0.056), 10, 5)
    if elite:
        for i in range(2):
            pos = Vector(
                (s * (0.518 + 0.058 * i), 0.936 - 0.086 * i, 0.058 - 0.241 * i)
            )
            g.line(j, SCARLET, [p, pos + Y * 0.108, pos], 0.013, 5)
            stud(g, j, pos, 0.112, X * s, HONEY, SHADOW)
            g.hoop(j, GOLD, pos + s * X * 0.031, 0.048, 0.006, axis=X * s, n=10, m=4)
            g.ball(j, GLOW, pos + s * X * 0.041, 0.021, 7, 4)
        g.ribbon(
            j,
            SCARLET,
            [
                (s * 0.289, 1.062, 0.187, s * 0.022, 0.019, 0),
                (s * 0.476, 0.808, 0.205, s * 0.034, 0, 0.009),
                (s * 0.564, 0.563, 0.16, s * 0.024, 0.012, -0.026),
                (s * 0.688, 0.222, 0.111, s * 0.018, 0.022, -0.022),
                (s * 0.812, 0.139, 0.21, s * 0.001, 0, -0.004),
            ],
            steps=2,
            ridge=(0, 0.012, 0.009),
        )


def bird_neck(g, elite):
    enamel = SLATE if elite else BONE
    points = [
        (0, 0.906, 0.194, 0.166),
        (0, 1.05, 0.284, 0.144),
        (0, 1.213, 0.289, 0.109),
        (0, 1.333, 0.191, 0.088),
        (0, 1.428, 0.053, 0.081),
        (0, 1.568, -0.004, 0.073),
        (0, 1.743, 0.079, 0.079),
        (0, 1.8, 0.222, 0.081),
    ]
    g.sweep(5, enamel, points, 14, steps=3)
    for i in (1, 3, 5):
        a = Vector(points[i][:3])
        u = (Vector(points[i + 1][:3]) - Vector(points[i - 1][:3])).normalized()
        r = points[i][3] + 0.006
        g.band(5, HONEY, a - u * 0.015, a + u * 0.016, r, 14)
    g.sweep(
        5,
        STORY,
        [(0, 0.924, 0.215, 0.195), (0, 0.962, 0.243, 0.185), (0, 0.992, 0.249, 0.174)],
        18,
        mapping=register(0),
        caps=False,
    )
    g.sweep(
        5,
        enamel,
        [
            (0, 1.789, 0.092, 0.062, 0.04),
            (0, 1.793, 0.173, 0.112, 0.107),
            (0, 1.789, 0.266, 0.144, 0.124),
            (0, 1.766, 0.394, 0.101, 0.078),
            (0, 1.728, 0.469, 0.069, 0.053),
        ],
        16,
        steps=2,
    )
    for s in SIDES:
        g.ball(5, SHADOW, (s * 0.109, 1.791, 0.31), (0.048, 0.052, 0.067), 9, 5)
        g.hoop(5, GOLD, (s * 0.14, 1.792, 0.316), 0.036, 0.008, axis=X * s, n=10, m=4)
        g.ball(5, glaze(0x28BFA0), (s * 0.147, 1.792, 0.316), (0.028, 0.03, 0.03), 9, 5)
        g.ball(5, GLOW, (s * 0.166, 1.789, 0.329), 0.02, 7, 4)
        g.sweep(
            5,
            HONEY,
            [
                (s * 0.062, 1.811, 0.135, 0.008),
                (s * 0.135, 1.85, 0.252, 0.019),
                (s * 0.13, 1.819, 0.338, 0.009),
                (s * 0.059, 1.761, 0.456, 0.013),
                (s * 0.036, 1.706, 0.504, 0.004),
            ],
            6,
            steps=2,
        )
        g.sweep(
            5,
            PATINA,
            [
                (s * 0.066, 1.795, 0.116, 0.032),
                (s * 0.121, 1.754, 0.22, 0.058),
                (s * 0.135, 1.756, 0.267, 0.01),
            ],
            7,
        )
    for s in SIDES:
        g.sweep(
            5,
            HONEY if s > 0 else BRASS,
            [
                (0, 1.739 + 0.021 * s, 0.409, 0.086, 0.037),
                (0, 1.704 + 0.022 * s, 0.568, 0.051, 0.024),
                (0, 1.6 + 0.014 * s, 0.842, 0.028, 0.013),
                (0, 1.423 + s * 0.002, 1.169, 0.003, 0.002),
            ],
            10,
            steps=2,
        )
    for k in range(-3, 4):
        side = sin(k * pi * 0.5)
        base = Vector((0.027 * k, 1.862 - 0.004 * k * k, 0.212))
        tip = Vector(
            (0.073 * k, 1.946 - 0.041 * abs(k) + 0.107 * side, -0.52 + abs(k) * 0.075)
        )
        g.sweep(
            5,
            SCARLET if k % 2 == 0 or elite else DARK_RED,
            [
                (
                    *(
                        base.lerp(tip, t)
                        + Vector((0.026 * side, -0.063 * t + 0.111 * sin(t * tau), 0))
                    ),
                    r,
                    r * 0.58,
                )
                for t, r in [
                    (0, 0.018),
                    (0.267, 0.045),
                    (0.464, 0.046),
                    (0.759, 0.017),
                    (1, 0.001),
                ]
            ],
            7,
            steps=3,
        )
    if elite:
        for s in SIDES:
            g.sweep(
                5,
                CORD,
                [
                    (s * 0.036, 1.86, 0.266, 0.032),
                    (s * 0.09, 1.947, 0.101, 0.053),
                    (s * 0.136, 2.113, -0.14, 0.037),
                    (s * 0.228, 2.173, -0.396, 0.018),
                    (s * 0.253, 2.119, -0.568, 0.003),
                ],
                8,
                steps=3,
            )
    g.band(5, SCARLET, (0, 1.69, 0.582), (0, 1.473, 0.582), 0.009, 5)
    bell(g, 5, (0, 1.455, 0.582), 0.052)
    for s in SIDES:
        g.line(
            5,
            DARK_RED,
            [
                (s * 0.204, 1.082, 0.137),
                (s * 0.136, 1.011, 0.334),
                (0, 0.899, 0.43),
                (0, 0.826, 0.43),
            ],
            0.013,
            6,
            steps=2,
        )
    bell(g, 5, (0, 0.801, 0.43), 0.071)


def stork(g, elite=False):
    g.sweep(
        0,
        STORY,
        [
            (0, 0.97, -0.607, 0.093, 0.092),
            (0, 0.953, -0.381, 0.209, 0.156),
            (0, 0.948, -0.147, 0.26, 0.244),
            (0, 0.979, 0.128, 0.261, 0.253),
            (0, 1.064, 0.269, 0.169, 0.191),
            (0, 1.153, 0.308, 0.057, 0.081),
        ],
        18,
        steps=2,
    )
    for i in range(-3, 4):
        vane(
            g,
            0,
            SLATE if elite else BONE,
            (0.051 * i, 1.148, -0.128),
            (0.122 * i, 0.461 + 0.066 * abs(i), -1.022 + abs(i) * 0.105),
            (0.094, 0, 0),
            (0, 0.098, -0.069),
        )
    for k, s in enumerate(SIDES):
        bird_leg(g, 1 + k * 2, s)
        bird_wing(g, 2 + k * 2, s, elite)
    bird_neck(g, elite)


def stork_elite(g):
    stork(g, True)


def sun(g, j, center, r, normal=Z, full=True, spokes=14, deep=False):
    """Radial engraving follows a disc in local space, including the reverse of
    the drummer's halo. Leave the inset plain beneath the fourteen raised rays.
    """
    d = Vector(normal).normalized()
    u, v = frame(d, X)
    center = Vector(center)
    n = 56 if full else 28

    def rim(t, size, h=0):
        return center + r * ((u * sin(t) + v * cos(t)) * size + d * h)

    def ring(mat, rows):
        profile = [[rim(k * tau / n, size, h) for k in range(n)] for size, h in rows]

        def uv(t, z):
            size = rows[round(z * (len(rows) - 1))][0]
            return 0.5 + 0.492 * size * sin(t * tau), 0.5 - 0.492 * size * cos(t * tau)

        g.surface(j, mat, profile, mapping=uv)

    ring(
        DRUM,
        [(1, -0.034), (0.968, 0.002), (0.737, 0.019), (0.35, 0.033), (0.326, 0.036)],
    )
    ring(SHADOW, [(0.334, 0.036), (0.136, 0.05), (0.026, 0.064)])
    for frac, h, radius in (
        (1, -0.022, 0.027),
        (0.967, 0.009, 0.012),
        (0.34, 0.04, 0.012),
    ):
        g.hoop(j, HONEY, center + d * (h * r), r * frac, r * radius, axis=d, n=n, m=4)
    width = 0.194 if full else 0.251
    longest = 0.561 if deep else (0.326 if full else 0.692)
    for k in range(spokes):
        t = k * tau / spokes
        root = rim(t, 0.061, 0.084)
        end = rim(t, longest, 0.043 if full else 0.027)
        one = [rim(t - width, 0.122, 0.064), root, rim(t + width, 0.122, 0.064)]
        two = [
            rim(t - width * 0.54, 0.166, 0.061),
            rim(t, 0.162, 0.093),
            rim(t + width * 0.54, 0.166, 0.061),
        ]
        g.surface(
            j,
            HONEY,
            [
                one,
                two,
                [
                    rim(t - 0.004, longest - 0.009, 0.043),
                    end,
                    rim(t + 0.004, longest - 0.009, 0.043),
                ],
            ],
            wrap=False,
            double=True,
        )
    g.ball(
        j,
        HONEY,
        center + d * r * 0.084,
        (0.092 * r, 0.046 * r, 0.092 * r),
        10,
        4,
        axis=d,
    )
    g.hoop(j, BRASS, center + d * r * 0.11, 0.086 * r, 0.014 * r, n=14, m=4, axis=d)


def mirror(g, j, p, r):
    p = Vector(p)
    g.sweep(
        j,
        BRONZE,
        [
            (*(p + Z * (t * r)), w * r)
            for t, w in [(-0.296, 0.59), (-0.209, 0.932), (-0.131, 1), (0, 1)]
        ],
        18,
    )
    sun(g, j, p, r, full=False, spokes=10)


def sandals(g, j, s, x, w, wide):
    skin = 0xA96643 if wide else FACE
    g.turn(
        j,
        INDIGO,
        [
            (0.372, 0.093 * w, 0.115, x, 0.038),
            (0.425, 0.113 * w, 0.133, x, 0.04),
            (0.528, 0.149 * w, 0.164, x, 0.019),
            (0.765, 0.153 * w, 0.154, x * 0.836, 0),
        ],
        12,
        folds=4,
        depth=0.095,
        twist=0.317,
    )
    g.turn(
        j + 1,
        skin,
        [
            (0.026, 0.074 * w, 0.122, x, 0.05),
            (0.063, 0.082 * w, 0.127, x, 0.056),
            (0.11, 0.074 * w, 0.093, x, 0.014),
            (0.151, 0.07 * w, 0.082, x, 0.004),
        ],
        12,
    )
    for t in range(5):
        g.ball(
            j + 1,
            skin,
            (x + (t - 2) * 0.031 * w * s, 0.044, 0.186 - t * 0.011),
            ((0.021 - 0.001 * t) * w, 0.023 - 0.001 * t, 0.048),
            7,
            4,
        )
    if wide:
        g.turn(
            j + 1,
            LEATHER,
            [(0.004, 0.098 * w, 0.167, x, 0.068), (0.029, 0.103 * w, 0.171, x, 0.066)],
            14,
        )
        g.sweep(
            j + 1,
            LEATHER,
            [
                (x - 0.096 * w, 0.046, 0.132, 0.021),
                (x - 0.054 * w, 0.082, 0.127, 0.019),
                (x, 0.096, 0.131, 0.023),
                (x + 0.061 * w, 0.078, 0.133, 0.019),
                (x + 0.089 * w, 0.039, 0.137, 0.018),
            ],
            6,
            hint=Z,
            steps=2,
        )
    else:
        g.hoop(j + 1, HONEY, (x, 0.11, 0.013), (0.081, 0.101), 0.009, n=12, m=4)


def kilt(g, wide):
    w = 1.21 if wide else 1
    # Separate flounces on the thighs remain clear of the knees on the stride.
    for i, s in enumerate(SIDES):
        x = s * 0.198 * w
        shin = s * (0.23 if wide else 0.146)
        j = 1 + 2 * i
        sandals(g, j, s, shin, w, wide)
        for row in range(2):
            y = 0.439 + 0.153 * row

            def hem(p, a, k, s=s):
                return shift(
                    p, 0, 0.039 * s * sin(a - 0.3) + 0.014 * cos(a * 4) - 0.026 * cos(a)
                )

            g.turn(
                j,
                INDIGO if row == 0 else SKY,
                [
                    (y, 0.168 * w, 0.204, x, 0.029),
                    (y + 0.056, 0.171 * w, 0.211, x, 0.029),
                    (y + 0.15, 0.146 * w, 0.178, x * 0.89, 0.017),
                    (y + 0.2, 0.123 * w, 0.143, x * 0.562, 0.012),
                ],
                18,
                folds=6,
                depth=0.11,
                twist=0.178,
                deform=hem,
            )
            g.turn(
                j,
                STORY,
                [
                    (y + 0.007, 0.17 * w, 0.207, x, 0.029),
                    (y + 0.041, 0.174 * w, 0.214, x, 0.029),
                ],
                18,
                caps=False,
                folds=6,
                depth=0.11,
                twist=0.178,
                deform=hem,
                mapping=register(0),
            )
        g.turn(
            j + 1,
            BRONZE if not wide else 0xB29771,
            [
                (0.096, 0.082 * w, 0.093, shin, 0.006),
                (0.157, 0.081 * w, 0.089, shin, 0.017),
                (0.264, 0.09 * w, 0.107, shin, 0.031),
                (0.389, 0.103 * w, 0.112, shin, 0.039),
                (0.441, 0.093 * w, 0.116, shin, 0.042),
            ],
            12,
            folds=4,
            depth=0.026,
            twist=0.41,
        )
        for h in range(4):
            y = 0.145 + 0.076 * h
            r = 0.0915 + h * 0.0065
            g.turn(
                j + 1,
                LEATHER if wide else HONEY,
                [
                    (y, r * w, r + 0.014, shin, 0.014 + 0.01 * h),
                    (y + 0.019, r * w, r + 0.018, shin, 0.016 + 0.01 * h),
                ],
                12,
                caps=False,
                deform=lambda p, a, i, h=h: shift(p, 0, 0.022 * sin(a + 1.87 * h)),
            )
        if not wide:
            g.ribbon(
                j + 1,
                STORY,
                [
                    (shin, 0.119, 0.113, 0.042, 0, 0),
                    (shin, 0.277, 0.146, 0.062, 0.008, -0.003),
                    (shin, 0.407, 0.165, 0.073, 0, 0),
                ],
                steps=2,
                cols=5,
            )


def mantle(g, wide):
    w = 1.222 if wide else 1
    # Overlapping cuirass plates read as a continuous procession at distance.
    g.turn(
        5,
        LEATHER,
        [
            (0.725, 0.218 * w, 0.176),
            (0.931, 0.207 * w, 0.161),
            (1.134, 0.264 * w, 0.184),
            (1.233, 0.275 * w, 0.182),
            (1.301, 0.202 * w, 0.16),
            (1.375, 0.098 * w, 0.103),
        ],
        22,
    )
    for row, (h, r, m, d) in enumerate(
        [
            (0.795, 0.224, 0.221, 0.191),
            (0.942, 0.243, 0.242, 0.201),
            (1.099, 0.277, 0.282, 0.215),
        ]
    ):
        g.turn(
            5,
            STORY,
            [
                (h, r * w, d),
                (h + 0.05, (r + 0.009) * w, d + 0.007),
                (h + 0.127, (m + 0.016) * w, d + 0.013),
                (h + 0.176, m * w, d),
            ],
            24,
            mapping=register([3, 2, 1][row]),
        )
        for t in (0, 0.152):
            g.turn(
                5,
                HONEY,
                [
                    (h + t, (r + 0.013) * w, d + 0.011),
                    (h + t + 0.014, (r + 0.014) * w, d + 0.014),
                ],
                24,
                caps=False,
            )
    g.turn(
        5,
        INDIGO,
        [
            (0.547, 0.286 * w, 0.215),
            (0.644, 0.28 * w, 0.21),
            (0.768, 0.246 * w, 0.198),
            (0.815, 0.218 * w, 0.157),
        ],
        22,
        folds=6,
        depth=0.07,
        twist=0.27,
    )
    if wide:
        g.ribbon(
            5,
            STORY,
            [
                (0, 0.458, 0.256, 0.119, 0.018, -0.031),
                (0, 0.593, 0.267, 0.146, 0.023, -0.017),
                (0, 0.762, 0.219, 0.111, -0.013, 0),
            ],
            steps=2,
            cols=6,
            ridge=(0, 0.01, 0.024),
            mapping=register(3),
        )
    if not wide:
        for k in range(-2, 3):
            a = k * 0.542
            for i in range(2):
                y = 0.476 + 0.151 * i - 0.013 * cos(a * 6)

                def p(r, y, d, a=a):
                    return Vector(
                        (r * sin(a) + d * cos(a), y, r * 0.792 * cos(a) - d * sin(a))
                    )

                rows = [
                    [p(r - 0.221 * d * d, h, d) for d in [-b, 0, b]]
                    for r, h, b in [
                        (0.391 - i * 0.039, y, 0.107),
                        (0.379 - i * 0.041, y + 0.083, 0.107),
                        (0.295 - i * 0.034, y + 0.193, 0.087),
                    ]
                ]
                g.surface(
                    5,
                    STORY,
                    rows,
                    wrap=False,
                    mapping=register(2 if i == 1 else 0),
                    double=True,
                )
                g.line(5, HONEY, rows[0] + [row[-1] for row in rows[1:]], 0.008, 5)
    for i in range(3):
        y = 0.748 + 0.048 * i
        g.turn(
            5,
            SLATE if wide else DARK_RED,
            [
                (y, 0.254 * w, 0.205),
                (y + 0.019, 0.262 * w, 0.218),
                (y + 0.046, 0.25 * w, 0.201),
            ],
            22,
            folds=6,
            depth=0.049,
            twist=0.36,
            deform=lambda p, a, k, i=i: shift(p, 0, 0.021 * sin(2 * a + i)),
        )
    g.ball(
        5, SKY if wide else SCARLET, (0.141, 0.806, 0.198), (0.089, 0.052, 0.061), 11, 5
    )
    for s in SIDES:
        y = 0.43 if wide else 0.229
        g.ribbon(
            5,
            SKY if wide else FLAG,
            [
                (0.143 + s * 0.091, y - s * 0.051, 0.347, 0.074, -0.049 * s, -0.031),
                (0.198 + s * 0.045, 0.562, 0.322, 0.081, 0.014, -0.02),
                (0.151 + s * 0.034, 0.726, 0.257, 0.073, 0.021, 0),
                (0.129, 0.826, 0.211, 0.054, 0, -0.016),
            ],
            steps=2,
            cols=6,
            ridge=(0, 0.017, 0.026),
            ripple=0.73,
        )
    if not wide:
        mirror(g, 5, (0, 0.818, 0.235), 0.081)
    else:
        mirror(g, 5, (0, 1.055, 0.259), 0.164)
        g.ribbon(
            5,
            LEATHER,
            [
                (-0.243, 0.865, 0.126, 0.039, -0.04, 0.034),
                (-0.092, 1.022, 0.242, 0.044, -0.038, 0),
                (0.134, 1.214, 0.24, 0.044, -0.039, -0.012),
                (0.251, 1.303, 0.057, 0.045, -0.022, -0.046),
            ],
            steps=3,
            cols=4,
        )
        for k in range(4):
            x = k * 0.069 - 0.072
            g.hoop(
                5, HONEY, (x, 1.047 + 0.057 * k, 0.254), 0.024, 0.007, axis=Z, n=9, m=4
            )


def face(g, masked):
    wide = 1.136 if masked else 1
    g.turn(
        6,
        FACE,
        [
            (1.342, 0.079, 0.093, 0, 0.023),
            (1.401, 0.117 * wide, 0.129, 0, 0.018),
            (1.451, 0.132 * wide, 0.128, 0, 0.028),
            (1.51, 0.157 * wide, 0.151, 0, 0.017),
            (1.558, 0.153 * wide, 0.145, 0, 0.016),
            (1.62, 0.164 * wide, 0.145, 0, 0.008),
            (1.684, 0.145 * wide, 0.146),
            (1.72, 0.095, 0.107),
        ],
        22,
        folds=4,
        depth=0.021,
    )
    g.ball(
        6,
        HAIR,
        (0, 1.553, -0.076),
        (0.169 * wide, 0.199, 0.132),
        18,
        8,
        folds=9,
        depth=0.047,
        twist=0.52,
    )
    for s in SIDES:
        g.ball(6, BRONZE, (s * 0.163 * wide, 1.48, 0.019), (0.041, 0.061, 0.035), 9, 5)
        g.hoop(
            6, HONEY, (s * 0.17 * wide, 1.428, 0.023), 0.042, 0.009, axis=Z, n=10, m=5
        )
        g.sweep(
            6,
            SHADOW,
            [
                (s * 0.021, 1.543, 0.161, 0.013),
                (s * 0.067 * wide, 1.552, 0.159, 0.034),
                (s * 0.124 * wide, 1.571, 0.111, 0.024),
                (s * 0.159 * wide, 1.6, 0.062, 0.007),
            ],
            8,
            hint=Y,
            steps=2,
        )
        g.sweep(
            6,
            BLACK,
            [
                (s * 0.029, 1.543, 0.185, 0.006),
                (s * 0.072 * wide, 1.547, 0.184, 0.021),
                (s * 0.117 * wide, 1.562, 0.15, 0.017),
                (s * 0.142 * wide, 1.58, 0.096, 0.003),
            ],
            7,
            steps=2,
        )
        g.sweep(
            6,
            GLOW,
            [
                (s * 0.035, 1.538, 0.19, 0.002),
                (s * 0.072 * wide, 1.546, 0.204, 0.012),
                (s * 0.112 * wide, 1.56, 0.165, 0.003),
            ],
            7,
            steps=2,
        )
        g.sweep(
            6,
            HONEY if masked else 0x433129,
            [
                (s * 0.008, 1.567, 0.17, 0.003),
                (s * 0.063 * wide, 1.59, 0.177, 0.018),
                (s * 0.117 * wide, 1.61, 0.14, 0.017),
                (s * 0.162 * wide, 1.642, 0.081, 0.003),
            ],
            7,
            steps=2,
        )
        g.sweep(
            6,
            BRONZE,
            [
                (0.048 * s, 1.448, 0.168, 0.022),
                (0.093 * wide * s, 1.47, 0.143, 0.041),
                (0.134 * wide * s, 1.513, 0.111, 0.031),
                (0.163 * wide * s, 1.551, 0.074, 0.009),
            ],
            9,
            steps=2,
        )
        if masked:
            g.sweep(
                6,
                SHADOW,
                [
                    (0.016 * s, 1.562, 0.194, 0.015),
                    (0.066 * s, 1.605, 0.169, 0.046),
                    (0.139 * s, 1.642, 0.117, 0.041),
                    (0.193 * s, 1.691, 0.051, 0.005),
                ],
                9,
                steps=2,
            )
            g.sweep(
                6,
                GOLD,
                [
                    (0.016 * s, 1.564, 0.209, 0.007),
                    (0.072 * s, 1.584, 0.211, 0.012),
                    (0.144 * s, 1.626, 0.16, 0.012),
                    (0.193 * s, 1.691, 0.052, 0.002),
                ],
                6,
                steps=2,
            )
            g.hoop(
                6,
                GOLD,
                (s * 0.104, 1.616, 0.193),
                (0.024, 0.016),
                0.006,
                axis=Z,
                n=9,
                m=4,
            )
            g.line(
                6,
                HONEY,
                [
                    (s * 0.047, 1.451, 0.189),
                    (s * 0.114, 1.49, 0.184),
                    (s * 0.159, 1.525, 0.131),
                    (s * 0.18, 1.586, 0.056),
                ],
                0.009,
                5,
                steps=2,
            )
    g.sweep(
        6,
        HONEY,
        [
            (0, 1.469, 0.171, 0.029, 0.028),
            (0, 1.481, 0.201, 0.037, 0.028),
            (0, 1.536, 0.18, 0.021, 0.018),
            (0, 1.612, 0.145, 0.012, 0.023),
        ],
        10,
    )
    for s in SIDES:
        g.ball(6, BRASS, (s * 0.036, 1.481, 0.185), (0.024, 0.019, 0.032), 8, 4)
        g.ball(6, BLACK, (s * 0.03, 1.475, 0.209), (0.01, 0.008, 0.01), 6, 3)
    if masked:
        g.ball(6, BLACK, (0, 1.402, 0.151), (0.113, 0.053, 0.037), 13, 6)
        for k in range(-4, 5):
            x = k * 0.02
            g.turn(
                6,
                IVORY,
                [
                    (1.409 - k * k * 0.001, 0.008, 0.011, x, 0.186 - k * k * 0.0017),
                    (1.435 - k * k * 0.001, 0.01, 0.012, x, 0.177 - k * k * 0.0017),
                ],
                6,
            )
        for s in SIDES:
            g.sweep(
                6,
                GOLD,
                [
                    (0, 1.448, 0.192, 0.008),
                    (s * 0.064, 1.437, 0.184, 0.013),
                    (0.113 * s, 1.409, 0.159, 0.014),
                    (0.118 * s, 1.373, 0.14, 0.009),
                    (0.064 * s, 1.348, 0.136, 0.009),
                    (0, 1.356, 0.159, 0.013),
                ],
                6,
                steps=2,
            )
            g.sweep(
                6,
                IVORY,
                [
                    (s * 0.081, 1.377, 0.173, 0.017),
                    (s * 0.085, 1.414, 0.192, 0.012),
                    (s * 0.094, 1.464, 0.196, 0.001),
                ],
                7,
            )
        g.ball(6, SHADOW, (0, 1.628, 0.157), (0.039, 0.041, 0.023), 9, 4)
        g.ball(6, HONEY, (0, 1.628, 0.174), 0.019, 8, 4)
        g.turn(
            6,
            BLACK,
            [
                (1.652, 0.17, 0.143, 0, -0.027),
                (1.699, 0.184, 0.184, 0, -0.028),
                (1.736, 0.137, 0.149, 0, -0.038),
                (1.771, 0.079, 0.089, 0, -0.043),
            ],
            20,
            folds=9,
            depth=0.041,
            twist=0.517,
        )
        g.ball(
            6,
            HAIR,
            (0, 1.843, -0.053),
            (0.104, 0.119, 0.109),
            18,
            8,
            folds=8,
            depth=0.079,
            twist=0.43,
        )
        for i in range(3):
            y = 1.748 + i * 0.021
            g.hoop(
                6,
                SCARLET if i % 2 == 0 else DARK_RED,
                (0, y, -0.05),
                0.102,
                0.023,
                n=12,
                m=5,
            )
        for s in SIDES:
            g.ribbon(
                6,
                FLAG,
                [
                    (0.046 * s, 1.779, -0.106, 0.031, 0, 0),
                    (0.09 * s, 1.673, -0.268, 0.044, 0, 0),
                    (0.17 * s, 1.464, -0.26, 0.045, -0.015, -0.011),
                    (0.218 * s, 1.351, -0.311, 0.034, -0.036, 0.013),
                ],
                steps=2,
                cols=3,
            )
    else:
        g.line(
            6,
            BLACK,
            [(-0.055, 1.406, 0.163), (0, 1.426, 0.181), (0.055, 1.406, 0.163)],
            0.009,
            6,
            steps=2,
        )
        for s in SIDES:
            g.sweep(
                6,
                HAIR,
                [
                    (s * 0.147, 1.52, 0.064, 0.019),
                    (s * 0.119, 1.41, 0.129, 0.033),
                    (s * 0.062, 1.365, 0.164, 0.04),
                    (0, 1.35, 0.156, 0.027),
                ],
                8,
                steps=2,
            )
            g.sweep(
                6,
                BLACK,
                [
                    (s * 0.006, 1.452, 0.172, 0.012),
                    (s * 0.061, 1.443, 0.185, 0.016),
                    (s * 0.091, 1.391, 0.187, 0.017),
                    (0.109 * s, 1.316, 0.197, 0.004),
                ],
                7,
                steps=2,
            )
            g.sweep(
                6,
                BLACK,
                [
                    (s * 0.012, 1.402, 0.167, 0.022),
                    (s * 0.044, 1.329, 0.225, 0.047),
                    (s * 0.051, 1.216, 0.264, 0.032),
                    (s * 0.057, 1.084, 0.279, 0.032),
                    (s * 0.074, 1.003, 0.276, 0.003),
                ],
                12,
                folds=5,
                depth=0.131,
                twist=0.28,
                steps=2,
            )
            for h, z, r in [(1.206, 0.267, 0.037), (1.089, 0.278, 0.033)]:
                g.hoop(6, HONEY, (s * 0.055, h, z), r, 0.007, n=10, m=4)


def striker(g, j, p, s, large):
    p = Vector(p)
    shaft = Vector(
        (s * 0.229, 0.937, 0.135) if large else (s * 0.237, 0.459, 0.78)
    ).normalized()
    top = p + shaft * (0.504 if large else 0.341)
    root = p - shaft * (0.683 if large else 0.296)
    g.band(j, LEATHER, root, top, 0.039 if large else 0.027, 10)
    for i in range(7):
        a = root.lerp(top, i / 7)
        g.band(
            j,
            HONEY if i in (0, 1, 5, 6) else DARK_RED,
            a,
            a + shaft * 0.025,
            (0.051 if large else 0.032),
            8,
        )
    g.sweep(
        j,
        SHADOW,
        [
            (*(top + shaft * k), r)
            for k, r in [(-0.066, 0.043), (-0.013, 0.059), (0.034, 0.093)]
        ],
        9,
    )
    if large:
        g.sweep(
            j,
            STORY,
            [
                (*(top + shaft * t), r)
                for t, r in [
                    (0.004, 0.108),
                    (0.049, 0.163),
                    (0.149, 0.186),
                    (0.248, 0.184),
                    (0.348, 0.163),
                    (0.391, 0.101),
                ]
            ],
            19,
            mapping=register(1),
        )
        for t in (0.057, 0.323):
            g.band(j, HONEY, top + shaft * t, top + shaft * (t + 0.034), 0.177, 18)
        g.ball(j, BRONZE, top + shaft * 0.37, (0.133, 0.046, 0.133), 16, 5, axis=shaft)
        tassel(g, j, root + Y * 0.107, 0.114, SCARLET, 0.056 * s, 0.013)
    else:
        g.ball(
            j,
            SCARLET,
            top + shaft * 0.107,
            (0.101, 0.15, 0.101),
            13,
            7,
            axis=shaft,
            folds=5,
            depth=0.04,
            twist=0.29,
        )
        g.hoop(j, GOLD, top + shaft * 0.063, 0.102, 0.011, axis=shaft, n=12, m=4)
        g.ribbon(
            j,
            FLAG,
            [
                (*(top - shaft * 0.076), 0.032, 0.01, 0),
                (*shift(top, s * 0.099, -0.164, 0.028), 0.036, 0, 0.018),
                (*shift(top, s * 0.113, -0.328, 0.087), 0.019, 0.004, 0.026),
                (*shift(top, s * 0.192, -0.537, 0.143), 0.027, 0.012, 0.046),
            ],
            steps=2,
            cols=4,
        )
        tassel(g, j, top, 0.212, SCARLET, -0.053 * s, 0.016)


def arms(g, wide):
    skin = 0xB77453 if wide else BRONZE
    for i, s in enumerate(SIDES):
        j = (7 if wide else 8) + 2 * i
        a = Vector((0.282 * s, 1.227, 0))
        b = Vector(((0.443 if wide else 0.412) * s, 1.011, 0.061))
        p = Vector(
            (0.571 * s, 0.981, 0.253)
            if wide and s > 0
            else ((0.514 * s, 0.817, 0.182) if wide else (0.518 * s, 0.892, 0.26))
        )
        size = 1.187 if wide else 0.983
        # Rounded deltoid over the shoulder socket with a separate rolling
        # biceps contour and relief armlet.
        g.ball(
            j,
            skin,
            a,
            (0.127 * size, 0.136 * size, 0.146 * size),
            14,
            8,
            axis=b - a,
            hint=Z,
        )
        g.sweep(
            j,
            skin,
            [(*a, 0.111 * size), (*a.lerp(b, 0.52), 0.108 * size), (*b, 0.073 * size)],
            13,
        )
        g.ball(
            j,
            skin,
            a.lerp(b, 0.547) + Z * 0.049,
            (0.081 * size, 0.147 * size, 0.076 * size),
            11,
            5,
            axis=b - a,
            hint=Z,
        )
        g.ball(j, skin, b, 0.078 * size, 10, 5)
        g.sweep(
            j,
            skin,
            [
                (*b, 0.074 * size),
                (*b.lerp(p, 0.337), 0.093 * size),
                (*b.lerp(p, 0.71), 0.067 * size),
                (*p, 0.052 * size),
            ],
            10,
        )
        if wide:
            g.band(
                j,
                STORY,
                a.lerp(b, 0.45),
                a.lerp(b, 0.769),
                0.151,
                16,
                mapping=register(2),
            )
            for t in (0.436, 0.739):
                g.band(j, GOLD, a.lerp(b, t), a.lerp(b, t + 0.047), 0.153, 16)
        cuff(g, j, b.lerp(p, 0.273), b.lerp(p, 0.808), STORY, 0.077 * size)
        # Whoever strikes turns the mallet over in the hand. Behind every arm comes its wrist.
        grip = j if wide and s < 0 else j + 1
        hand(g, grip, p, s, skin=skin, bands=False)
        if wide and s < 0:
            q = p + Vector((-0.043, -0.258, 0.031))
            for t in SIDES:
                g.band(j, LEATHER, p, q + X * t * 0.092 + Y * 0.119, 0.016, 6)
            mirror(g, j, q, 0.162)
        else:
            striker(g, grip, p, s, wide)


def strongman(g):
    kilt(g, True)
    mantle(g, True)
    arms(g, True)
    face(g, True)
    for i, mat in enumerate([DARK_RED, SCARLET, DARK_RED]):
        g.turn(
            5,
            mat,
            [
                (1.239 + i * 0.031, 0.284, 0.208),
                (1.27 + i * 0.032, 0.301, 0.218),
                (1.322 + i * 0.025, 0.219, 0.154),
            ],
            24,
            folds=6,
            depth=0.065,
            twist=0.46,
            deform=lambda p, a, k, i=i: shift(
                p, 0, 0.035 * sin(a * 2 + i) + 0.038 * min(0, -cos(a))
            ),
        )
    g.ribbon(
        5,
        FLAG,
        [
            (-0.189, 1.332, -0.039, 0.069, 0, 0),
            (-0.252, 1.31, 0.173, 0.07, -0.019, -0.021),
            (-0.22, 1.204, 0.227, 0.073, 0, -0.021),
            (-0.193, 1.031, 0.262, 0.073, 0.03, 0.005),
        ],
        steps=2,
        cols=6,
        ripple=0.93,
    )


def headdress(g):
    for h, r, d in [(1.607, 0.176, 0.156), (1.74, 0.161, 0.162)]:
        g.turn(
            6,
            HONEY,
            [(h, r, d, 0, -0.022), (h + 0.019, r + 0.003, d + 0.003, 0, -0.022)],
            18,
        )
    g.turn(
        6,
        STORY,
        [
            (1.617, 0.176, 0.156, 0, -0.022),
            (1.683, 0.18, 0.169, 0, -0.022),
            (1.755, 0.167, 0.163, 0, -0.022),
        ],
        20,
        mapping=register(0),
    )
    g.ball(
        6,
        BLUE,
        (0, 1.755, -0.025),
        (0.142, 0.038, 0.141),
        14,
        5,
        folds=6,
        depth=0.091,
        twist=0.33,
    )
    for s in SIDES:
        for i in range(7):
            x = 0.046 + i * 0.057
            t = i / 6
            a = Vector((s * (0.027 + 0.021 * i), 1.717, -0.047))
            b = Vector((s * x, 2.084 - 0.301 * t * t, -0.186))
            d = Vector((s * 0.014, 0.04 + 0.069 * t, 0.044))
            mat = SCARLET if not i else (BONE if i % 2 == 0 else BLUE)
            vane(g, 6, mat, a, b, (0.046, 0.005, 0.021), d, trim=False)
            g.line(
                6,
                HONEY if i == 0 else SHADOW,
                [a + Z * 0.009, a.lerp(b, 0.5) + d + Z * 0.013, b],
                0.004,
                4,
            )
        # A long-billed bronze bird across the brow.
        g.sweep(
            6,
            HONEY,
            [
                (0.023 * s, 1.68, 0.163, 0.024),
                (0.072 * s, 1.711, 0.156, 0.031),
                (0.137 * s, 1.735, 0.147, 0.016),
                (0.199 * s, 1.717, 0.134, 0.001),
            ],
            6,
            steps=2,
        )
    g.sweep(
        6,
        BRONZE,
        [
            (0, 1.621, 0.152, 0.016),
            (0, 1.691, 0.164, 0.029),
            (0, 1.747, 0.167, 0.016),
            (0.025, 1.759, 0.168, 0.016),
            (0.093, 1.756, 0.176, 0.001),
        ],
        7,
    )


def halo(g):
    p = Vector((0, 1.29, -0.477))
    r = 0.627
    g.sweep(
        7,
        STORY,
        [
            (*(p + Z * t), r * h)
            for t, h in [
                (-0.102, 0.98),
                (-0.086, 1.0),
                (-0.03, 1.002),
                (0.067, 1.0),
                (0.108, 0.983),
            ]
        ],
        32,
        hint=X,
        mapping=register(1),
    )
    # A full engraved back, with a lighter segmented annulus facing the camera.
    sun(g, 7, p - Z * 0.11, r, -Z)
    sun(g, 7, p + Z * 0.109, r, Z)
    for s in SIDES:
        g.ribbon(
            7,
            DARK_RED,
            [
                (0.123 * s, 0.716, -0.611, 0.054, 0.027 * s, 0.019),
                (0.392 * s, 0.954, -0.613, 0.044, 0.034 * s, 0),
                (0.554 * s, 1.266, -0.608, 0.05, 0.009, 0),
                (0.61 * s, 1.458, -0.544, 0.041, 0, 0.024),
                (0.576 * s, 1.501, -0.397, 0.038, 0, 0.014),
                (0.209 * s, 1.26, -0.043, 0.054, 0.022, -0.014),
            ],
            steps=2,
            cols=3,
            ridge=(0, 0.017, -0.021),
            ripple=0.44,
        )
        g.ribbon(
            5,
            SCARLET,
            [
                (s * 0.196, 0.893, 0.142, 0.021, 0.023, -0.041),
                (s * 0.232, 1.131, 0.175, 0.042, 0, -0.027),
                (s * 0.216, 1.294, 0.092, 0.044, 0, -0.042),
                (s * 0.236, 1.377, -0.164, 0.052, 0.023, -0.021),
                (s * 0.319, 1.284, -0.376, 0.052, 0.023, 0),
            ],
            steps=2,
            cols=4,
        )
        stud(g, 5, (s * 0.215, 1.052, 0.169), 0.043)
    tassel(g, 7, (0, 0.69, -0.586), 0.295, SCARLET, 0.04, 0.029)


def keeper(g):
    kilt(g, False)
    mantle(g, False)
    face(g, False)
    headdress(g)
    arms(g, False)
    halo(g)
    for i, s in enumerate(SIDES):
        j = 8 + 2 * i
        for layer, mat in enumerate([BLUE, SKY, BONE]):
            for k in range(6):
                v = k / 5
                p = Vector((s * 0.232, 1.242 + 0.037 * layer, 0.122 - 0.212 * v))
                q = Vector(
                    (
                        s * (0.389 + 0.146 * sin(v * pi) - 0.012 * layer),
                        0.856 + 0.127 * layer + 0.066 * sin(pi * v),
                        0.192 - 0.457 * v,
                    )
                )
                vane(
                    g,
                    j,
                    mat,
                    p,
                    q,
                    (0.003, 0.009, 0.069),
                    (s * 0.083, 0.051, 0.011),
                    trim=False,
                )
        g.sweep(
            j,
            HONEY,
            [
                (0.231 * s, 1.282, -0.103, 0.009),
                (0.284 * s, 1.349, 0.017, 0.019),
                (0.351 * s, 1.264, 0.146, 0.016),
                (0.373 * s, 1.179, 0.154, 0.003),
            ],
            6,
            steps=2,
        )


def bird_finial(g, x, y, z, s, r):
    def p(a, b, c):
        return Vector((x + s * r * a, y + r * b, z + r * c))

    g.sweep(
        0,
        BRONZE,
        [
            (*p(u, v, 0), k * r, d * r)
            for u, v, k, d in [
                (-0.19, 0, 0.26, 0.151),
                (-0.201, 0.136, 0.16, 0.122),
                (-0.044, 0.36, 0.122, 0.086),
                (0.015, 0.517, 0.138, 0.128),
                (0.074, 0.601, 0.179, 0.133),
                (0.176, 0.603, 0.081, 0.067),
            ]
        ],
        9,
        steps=2,
    )
    g.sweep(
        0,
        HONEY,
        [
            (*p(0.117, 0.614, 0), 0.087 * r),
            (*p(0.416, 0.591, 0), 0.032 * r),
            (*p(0.886, 0.56, 0), 0.002 * r),
        ],
        8,
    )
    g.ball(0, SLATE, p(0.063, 0.637, 0.122), 0.062 * r, 8, 4)
    g.ball(0, GOLD, p(0.063, 0.637, 0.169), 0.031 * r, 6, 3)
    for k in range(3):
        vane(
            g,
            0,
            HONEY,
            p(-0.2, 0.041, 0.016 * k),
            p(-1.043 + 0.14 * k, 0.54 - 0.14 * k, 0.02 * k),
            (0, 0.087 * r, 0),
            (0, -0.042 * r, 0),
        )


def gong_frame(g):
    # A stepped carved beam, inverse bracket curls and the two feet sit on
    # the rear bank. The suspended gong pivots independently on its own cord.
    oak = glaze(0x7E3021)
    plank(g, 0, STORY, (0, 0.539, 0), 7.01, 0.624, 0.481)
    plank(g, 0, oak, (0, 7.273, 0), 8.39, 0.55, 0.448)
    for y in (0.207, 0.879, 6.974, 7.551):
        plank(g, 0, HONEY, (0, y, 0.17), 7.589, 0.073, 0.137)
    for s in SIDES:
        x = 3.533 * s
        plank(g, 0, oak, (x, 3.833, 0), 0.55, 6.898, 0.501)
        for d in SIDES:
            plank(g, 0, HONEY, (x + d * 0.204, 3.86, 0.259), 0.032, 5.649, 0.024)
            plank(g, 0, oak, (x, 0.246, d * 0.791), 0.967, 0.508, 1.889)
            plank(g, 0, GOLD, (x, 0.086, d * 1.262), 0.99, 0.086, 0.913)
            g.sweep(
                0,
                oak,
                [
                    (x, 1.932, 0, 0.272, 0.352),
                    (x, 1.195, d * 0.245, 0.37, 0.491),
                    (x, 0.838, d * 0.833, 0.31, 0.32),
                    (x, 0.461, d * 1.481, 0.347, 0.201),
                ],
                10,
                hint=X,
                steps=2,
            )
            g.line(
                0,
                BRASS,
                [
                    (x + 0.31 * s, 0.524, d * 1.419),
                    (x + 0.315 * s, 1.039, d * 0.72),
                    (x + 0.292 * s, 1.942, d * 0.194),
                ],
                0.041,
                5,
                steps=3,
            )
        for y in (1.64, 3.021, 5.221, 6.466):
            plank(g, 0, BRONZE, (x, y, 0), 0.647, 0.399, 0.586)
            plank(g, 0, STORY, (x, y, 0.308), 0.622, 0.283, 0.031)
            for t in SIDES:
                plank(g, 0, GOLD, (x, y + 0.19 * t, 0), 0.689, 0.047, 0.622)
        for y in (2.302, 4.183, 5.872):
            g.ribbon(
                0,
                STORY,
                [
                    (x, y - 0.343, 0.259, 0.186, 0, 0),
                    (x, y + 0.342, 0.259, 0.186, 0, 0),
                ],
                cols=4,
                double=False,
                mapping=register(1),
            )
        for t in SIDES:
            start = x + 0.214 * t
            g.sweep(
                0,
                oak,
                [
                    (start, 5.89, 0, 0.136),
                    (start + t * 0.191, 6.322, 0, 0.109),
                    (start + t * 0.331, 6.374, 0, 0.12),
                    (start + t * 0.609, 6.716, 0, 0.133),
                    (start + t * 0.577, 6.834, 0, 0.121),
                    (start + t * 0.41, 6.728, 0, 0.027),
                ],
                9,
                steps=2,
                hint=Z,
            )
            g.line(
                0,
                GOLD,
                [
                    (start, 6.081, 0.107),
                    (start + t * 0.431, 6.57, 0.098),
                    (start + t * 0.585, 6.79, 0.127),
                ],
                0.023,
                5,
                steps=2,
            )
        g.sweep(
            0,
            oak,
            [
                (s * 3.921, 7.27, 0, 0.242, 0.276),
                (s * 4.451, 7.285, 0, 0.239, 0.271),
                (s * 4.811, 7.586, 0, 0.224, 0.182),
                (s * 4.989, 8.121, 0, 0.039, 0.042),
            ],
            12,
            steps=3,
            hint=Z,
        )
        g.line(
            0,
            HONEY,
            [
                (s * 3.186, 7.156, 0.23),
                (s * 4.37, 7.158, 0.209),
                (s * 4.742, 7.433, 0.163),
                (s * 4.978, 8.066, 0.054),
            ],
            0.043,
            6,
            steps=3,
        )
        bird_finial(g, 2.136 * s, 7.506, 0, s, 1.16)
        # Rope loops over the painted beam and through a cast eye on the gong.
        for k in (-1, 0, 1):
            g.line(
                0,
                SCARLET,
                [
                    (s * (1.122 + 0.069 * k), 6.138, 0.133),
                    (s * (1.033 + 0.073 * k), 7.278, 0.272),
                    (s * (1.014 + 0.078 * k), 7.664, 0.132),
                    (s * (1.033 + 0.073 * k), 7.543, -0.245),
                    (s * (1.122 + 0.069 * k), 6.088, -0.087),
                ],
                0.052,
                7,
                steps=2,
            )
        g.hoop(0, HONEY, (s * 1.131, 6.159, 0.177), 0.196, 0.052, axis=X, n=12, m=5)
        tassel(g, 0, (s * 1.132, 6.61, 0.315), 0.71, SCARLET, 0.08 * s, 0.087)
    mirror(g, 0, (0, 7.482, 0.326), 0.538)
    for i in range(-4, 5):
        a = i * 0.282
        d = Vector((sin(a), cos(a), 0))
        c = Vector((0, 7.482, 0.24))
        g.sweep(
            0,
            HONEY,
            [
                (*(c + d * h), r)
                for h, r in [
                    (0.482, 0.047),
                    (0.62, 0.088),
                    (0.963 - 0.069 * (i % 2), 0.006),
                ]
            ],
            7,
        )


def gong(g):
    g.sweep(
        0,
        BRONZE,
        [
            (0, 0, h, r)
            for h, r in [
                (-0.324, 2.413),
                (-0.249, 2.729),
                (-0.036, 2.76),
                (0.101, 2.72),
                (0.133, 2.502),
            ]
        ],
        48,
    )
    sun(g, 0, (0, 0, 0.134), 2.76, Z, deep=True)
    for r, d in [(2.763, 0), (2.707, 0.118), (1.649, 0.164)]:
        g.hoop(0, HONEY, (0, 0, d), r, 0.031, axis=Z, n=56, m=5)
    g.ball(0, BRONZE, (0, 0, 0.279), (0.395, 0.294, 0.395), 18, 8, axis=Z)
    g.hoop(0, GOLD, (0, 0, 0.341), 0.397, 0.036, axis=Z, n=22, m=5)


def frog(g, theta):
    d = Vector((sin(theta), 0, cos(theta)))
    across = Vector((d.z, 0, -d.x))
    forward = -d

    def at(x, h, z):
        return d * 0.717 + across * x + Y * (1.455 + h) + forward * z

    g.ball(0, BRONZE, at(0, 0.064, -0.027), (0.096, 0.073, 0.146), 9, 5, hint=across)
    g.ball(0, HONEY, at(0, 0.149, 0.081), (0.091, 0.055, 0.078), 8, 4, hint=across)
    for s in SIDES:
        g.ball(0, SHADOW, at(s * 0.066, 0.181, 0.091), 0.027, 7, 4)
        g.line(
            0,
            BRASS,
            [
                at(s * 0.044, 0.045, -0.132),
                at(s * 0.101, 0.025, -0.044),
                at(s * 0.119, 0.081, -0.102),
            ],
            0.023,
            6,
        )
        g.line(
            0,
            BRONZE,
            [
                at(s * 0.065, 0.121, 0.037),
                at(s * 0.077, 0.004, 0.045),
                at(s * 0.067, 0.001, 0.102),
            ],
            0.017,
            5,
        )


def drum(g):
    g.turn(
        0,
        STORY,
        [
            (-0.01, 1),
            (0.084, 1.027),
            (0.237, 0.96),
            (0.42, 0.782),
            (0.587, 0.699),
            (0.749, 0.701),
            (0.928, 0.768),
            (1.068, 0.91),
            (1.209, 0.972),
            (1.337, 0.991),
            (1.409, 0.967),
        ],
        26,
    )
    for y, r in [
        (0.091, 1.023),
        (0.166, 0.992),
        (0.512, 0.751),
        (0.779, 0.716),
        (0.986, 0.847),
        (1.361, 0.989),
        (1.404, 0.979),
    ]:
        g.hoop(0, HONEY, (0, y, 0), r, 0.018, n=28, m=4)
    for i in range(4):
        a = (i + 0.5) * tau / 4
        d = Vector((sin(a), 0, cos(a)))
        p = d * 0.941 + Y * 1.133
        # Twisted bail and the two attachment bosses.
        for s in SIDES:
            g.ball(0, HONEY, p + Y * s * 0.114, 0.062, 8, 4)
            g.hoop(
                0,
                BRONZE,
                p + d * 0.116 + Y * 0.009 * s,
                (0.18, 0.101),
                0.024,
                axis=(d.z, 0, -d.x),
                n=16,
                m=4,
            )
        frog(g, (i + 0.18) * tau / 4)
    sun(g, 0, (0, 1.43, 0), 1, Y)


def holder(g):
    g.turn(
        0,
        STORY,
        [
            (0, 0.167),
            (0.054, 0.154),
            (0.106, 0.106),
            (0.274, 0.216),
            (0.389, 0.236),
            (0.46, 0.197),
            (0.512, 0.118),
            (0.591, 0.124),
            (0.619, 0.167),
        ],
        14,
    )
    for y, r in [(0.023, 0.172), (0.417, 0.231), (0.589, 0.141)]:
        g.hoop(0, HONEY, (0, y, 0), r, 0.014, n=14, m=4)
    for i in (-1, 0, 1):
        a = Vector((0.077 * i, 0.54, 0))
        d = Vector((0.26 * i, 1, 0.08 * i)).normalized()
        b = a + d * (0.686 if not i else 0.501)
        g.band(0, LEATHER, a, b, 0.024, 7)
        g.sweep(
            0,
            HONEY,
            [
                (*(b + d * t), r)
                for t, r in [(-0.144, 0.033), (-0.077, 0.081), (0.011, 0.098)]
            ],
            9,
        )
        g.ball(0, SCARLET, b, (0.129, 0.138, 0.129), 10, 6, axis=d)
        tassel(g, 0, b - Y * 0.093, 0.21, SCARLET, i * 0.066, 0.019)
        vane(
            g,
            0,
            IVORY,
            b - Y * 0.102,
            b + Vector((0.091 * i, -0.421, 0.092)),
            (0.034, 0.003, 0.018),
            (0.046, 0.003, 0.011),
            False,
        )


def banner(g):
    g.turn(0, SHADOW, [(-0.14, 0.276), (0.24, 0.261), (0.426, 0.086)], 9)
    g.band(0, LEATHER, (0, 0, 0), (0, 3.064, 0), 0.05, 8)
    g.band(0, BRONZE, (-0.79, 3.04, 0), (0.79, 3.04, 0), 0.06, 10)
    bird_finial(g, 0, 3.058, 0, -1, 0.553)

    def wave(t):
        return Vector(
            (
                0.14 * sin(7 * t),
                0.611 + 2.426 * t,
                0.258 - 0.18 * t + 0.113 * sin(8 * t),
            )
        )

    g.ribbon(
        0,
        FLAG,
        [(*wave(i / 12), 0.602, 0, 0.064 * sin(i * 0.88)) for i in range(13)],
        cols=12,
        ridge=(0, 0.02, 0.09),
        ripple=0.72,
    )
    for s in SIDES:
        g.line(
            0,
            GOLD,
            [
                wave(i / 12) + Vector((0.598 * s, 0, 0.064 * s * sin(i * 0.88)))
                for i in range(13)
            ],
            0.018,
            5,
        )
        g.ball(0, HONEY, (s * 0.79, 3.04, 0), 0.09, 8, 5)
    for i in range(9):
        tassel(
            g,
            0,
            wave(0) + Vector(((i - 4) * 0.139, 0, 0)),
            0.326,
            SCARLET,
            0.019,
            0.043,
        )


PROPS = {
    "prop-stand": gong_frame,
    "prop-gong": gong,
    "prop-drum": drum,
    "prop-mallets": holder,
    "prop-banner": banner,
}
PROPS["prop-echo"] = echo
