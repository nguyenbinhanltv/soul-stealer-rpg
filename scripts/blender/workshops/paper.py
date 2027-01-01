"""Paper atelier. The linked four-view boards determine profiles and livery.
The hat keeps its underside open. Reverse seams continue inside both sleeves."""

import itertools
from math import cos, pi, sin, tau

from finale import crane
from loom import (
    BRASS,
    CORD,
    EDGE,
    GLOW,
    GOLD,
    HAIR,
    INK,
    IVORY,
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
    shift,
    stamp,
)
from tailor import body, cord, cuff, hand, legs, stud, tassel, tool

INKWASH = stamp(0)
GOWN = stamp(0, 0xFFF7EE)
INDIGO = stamp(1)
BURNT = stamp(2)
LACQUER = stamp(3, finish=2)
NIGHT = 0x1B2036


def mask(g, narrow):
    j = 6
    g.turn(
        j,
        NIGHT,
        [
            (1.294, 0.068, 0.075),
            (1.391, 0.093, 0.093),
            (1.537, 0.101, 0.112),
            (1.626, 0.081, 0.091),
        ],
        12,
    )
    g.ball(j, HAIR, (0, 1.50, -0.019), (0.131, 0.164, 0.131), 16, 9)
    for s in SIDES:
        for i in range(3):
            g.sweep(
                j,
                INK if i % 2 else HAIR,
                [
                    (0.088 * s, 1.568, 0.06 - i * 0.054, 0.032, 0.028),
                    (0.124 * s, 1.465, 0.076 - i * 0.055, 0.024, 0.031),
                    ((0.127 + i * 0.007) * s, 1.392, 0.065 - i * 0.049, 0.012, 0.02),
                    (0.104 * s, 1.348 - i * 0.018, 0.083 - i * 0.036, 0.001, 0.002),
                ],
                6,
            )
    # A porcelain face cut along the ridge of the nose. The painted cheek marks
    # run on the same surface as the eye sockets even when the head tilts back.
    stops = [
        (1.312, 0.003, 0.162),
        (1.352, 0.039, 0.166),
        (1.40, 0.076, 0.168),
        (1.445, 0.102, 0.168),
        (1.49, 0.122, 0.158),
        (1.512, 0.123, 0.154),
        (1.548, 0.116, 0.147),
        (1.593, 0.097, 0.116),
        (1.625, 0.038, 0.085),
    ]

    def face(u, y, offset=0.0):
        for (a, w, d), (b, r, t) in itertools.pairwise(stops):
            if y <= b:
                f = (y - a) / (b - a)
                x, z = (w + (r - w) * f) * u, d + (t - d) * f
                z -= abs(u) ** 1.74 * (0.078 if y > 1.4 else 0.05) + 0.011 * abs(u)
                z += 0.025 * max(0, 1 - abs(u * 4.8)) * max(0, 1 - abs(y - 1.435) * 11)
                return Vector((x, y, z + offset))
        raise ValueError(y)

    rows = [[face(k / 8, y) for k in range(-8, 9)] for y, _, _ in stops]
    g.surface(
        j,
        PEARL,
        rows,
        wrap=False,
        shade=lambda i, k, p: 0.99 - 0.31 * abs((k - 8) / 8) ** 2,
    )
    for s in SIDES:
        g.line(j, UMBRA, [face(s * 0.998, y) for y, _, _ in stops], 0.006, 5)
        for mat, xys, offset in [
            (
                INK,
                [
                    (0.08, 1.46, 0.0007),
                    (0.24, 1.484, 0.014),
                    (0.45, 1.496, 0.019),
                    (0.67, 1.506, 0.013),
                    (0.9, 1.534, 0.0008),
                ],
                0.005,
            ),
            (
                glaze(0x94232A),
                [
                    (0.29, 1.371, 0.001),
                    (0.32, 1.413, 0.004),
                    (0.373, 1.46, 0.008),
                    (0.41, 1.489, 0.009),
                ],
                0.003,
            ),
            (
                RED,
                [
                    (0.15, 1.521, 0.001),
                    (0.29, 1.547, 0.008),
                    (0.21, 1.566, 0.008),
                    (0.43, 1.603, 0.007),
                ],
                0.004,
            ),
        ]:
            pts = [
                [face(u * s, y + (v - 1) * w, offset) for v in range(3)]
                for u, y, w in xys
            ]
            g.surface(j, mat, pts, wrap=False, reverse=s > 0)
        g.ball(j, GLOW, face(0.419 * s, 1.495, 0.011), (0.009, 0.011, 0.007), 7, 4)
        if not narrow:
            pts = [
                face(u * s, y, 0.006)
                for u, y in [(0.75, 1.58), (0.56, 1.561), (0.645, 1.548), (0.41, 1.532)]
            ]
            g.sweep(
                j, RED, [(*p, r) for p, r in zip(pts, (0.008, 0.007, 0.005, 0.001))], 5
            )


def scholar_hat(g):
    j = 6

    def brim(p, a, i):
        return shift(p, 0, 0.16 * p.z + 0.038 * p.x + 0.006 * cos(4 * a))

    # Ribbed conical crown. The front lip lifts to expose the tilted mask.
    g.turn(
        j,
        NIGHT,
        [
            (1.567, 0.317, 0.309, 0, -0.026),
            (1.585, 0.31, 0.302, 0, -0.026),
            (1.62, 0.247, 0.236, 0, -0.026),
            (1.683, 0.118, 0.115, 0, -0.026),
            (1.72, 0.038, 0.038, 0, -0.026),
        ],
        48,
        folds=16,
        depth=0.02,
        deform=brim,
        caps=(False, True),
    )
    g.turn(
        j,
        glaze(0x581929),
        [
            (1.566, 0.318, 0.309, 0, -0.026),
            (1.627, 0.174, 0.16, 0, -0.026),
            (1.663, 0.046, 0.044, 0, -0.026),
        ],
        32,
        deform=brim,
        caps=False,
        reverse=True,
    )
    g.turn(
        j,
        LACQUER,
        [
            (1.552, 0.322, 0.317, 0, -0.026),
            (1.565, 0.326, 0.32, 0, -0.026),
            (1.581, 0.318, 0.311, 0, -0.026),
        ],
        48,
        deform=brim,
        caps=False,
        double=True,
    )
    for i in range(24):
        a = i * tau / 24
        u, v = sin(a), cos(a)

        def at(y, w, u=u, v=v, a=a):
            return brim(Vector((u * w, y, v * w - 0.026)), a, 0)

        g.sweep(
            j,
            GOLD if i % 3 == 0 else BRASS,
            [
                (*at(y, r), k)
                for y, r, k in [
                    (1.568, 0.324, 0.005),
                    (1.601, 0.282, 0.0039),
                    (1.658, 0.178, 0.0032),
                    (1.72, 0.04, 0.0023),
                ]
            ],
            5,
        )
        if i in [4, 8, 16, 20]:
            p = at(1.554, 0.313)
            g.band(j, BRASS, p, p - Y * 0.061, 0.004, 5)
            g.ball(j, GOLD, p - Y * 0.053, 0.011, 7, 4)
            tassel(g, j, p - Y * 0.063, 0.116, RED, 0.007 * u, 0.009)
    for i in range(10):
        a = i * tau / 10
        vec = Vector((sin(a), 0.48, cos(a))).normalized()
        g.ball(
            j,
            GOLD,
            (0.038 * sin(a), 1.731, -0.026 + 0.038 * cos(a)),
            (0.012, 0.038, 0.011),
            7,
            4,
            axis=vec,
            hint=vec.cross(Y),
        )
    g.ball(j, BRASS, (0, 1.737, -0.026), 0.033, 10, 5)
    g.ball(j, glaze(RED), (0, 1.766, -0.026), 0.017, 8, 5)


def brush_crest(g, elite):
    j = 6
    g.turn(
        j,
        INDIGO,
        [
            (1.552, 0.135, 0.141),
            (1.596, 0.14, 0.14),
            (1.656, 0.113, 0.116),
            (1.683, 0.071, 0.066),
        ],
        20,
    )
    g.hoop(j, BRASS, (0, 1.565, 0), (0.134, 0.14), 0.009)
    for h in (1.653, 1.69):
        g.hoop(j, GOLD, (0, h, -0.01), 0.063, 0.012, n=12)
    g.sweep(
        j,
        HAIR,
        [
            (0, 1.665, -0.013, 0.057),
            (0.009, 1.726, -0.03, 0.061),
            (0.019, 1.758, -0.109, 0.079),
            (0.026, 1.72, -0.161, 0.058),
            (0.04, 1.627, -0.193, 0.019),
        ],
        16,
        steps=2,
        folds=6,
        depth=0.12,
        twist=0.32,
    )
    tassel(g, j, (0.05, 1.71, -0.173), 0.198, lean=0.039)
    for s in SIDES:
        p = (0.11 * s, 1.566, 0.034)
        g.sweep(
            j,
            PEARL,
            [
                (*p, 0.024, 0.019),
                (0.19 * s, 1.59, 0.03, 0.026, 0.014),
                (0.235 * s, 1.649, 0.009, 0.038, 0.017),
                (0.293 * s, 1.729, -0.048, 0.003, 0.002),
            ],
            7,
            steps=2,
            hint=Y,
        )
        g.sweep(
            j,
            GOLD,
            [
                (0.127 * s, 1.546, 0.039, 0.008),
                (0.211 * s, 1.598, 0.04, 0.009),
                (0.24 * s, 1.657, 0.026, 0.004),
                (0.296 * s, 1.731, -0.043, 0.001),
            ],
            5,
            steps=2,
        )
        stud(g, j, (0.131 * s, 1.567, 0.039), 0.031)
        if elite:
            g.sweep(
                j,
                LACQUER,
                [
                    (0.157 * s, 1.592, -0.017, 0.04, 0.021),
                    (0.242 * s, 1.711, -0.059, 0.054, 0.02),
                    (0.211 * s, 1.849, -0.096, 0.033, 0.019),
                    (0.16 * s, 1.979, -0.09, 0.023, 0.016),
                    (0.202 * s, 2.03, -0.08, 0.014, 0.012),
                    (0.247 * s, 1.991, -0.067, 0.002, 0.004),
                ],
                9,
                steps=3,
                hint=X,
            )


def scroll(g, j, a, b, r, mat):
    a, b = Vector(a), Vector(b)
    u = (b - a).normalized()
    g.band(j, mat, a, b, r, 14)
    for p, t in ((a, 1), (b, -1)):
        g.band(j, UMBRA, p - u * t * 0.024, p + u * t * 0.043, r * 1.07, 14)
        for d in (-0.02, 0.02):
            g.band(j, GOLD, p + u * (d * t), p + u * ((d + 0.011) * t), r * 1.14, 14)
        g.ball(
            j, BRASS, p - u * (0.026 * t), (r * 0.7, r * 0.27, r * 0.7), 10, 4, axis=u
        )
        g.hoop(j, MAROON, p + u * t * 0.101, r, 0.011, axis=u, n=14)


def quill(g, j, s, grip, large):
    axis = Vector((s * (0.054 if large else 0.083), 1.0, 0.027)).normalized()
    p = Vector(grip)
    end = tool(
        g,
        j,
        p,
        axis,
        -0.734,
        0.58 if large else 0.495,
        0.027 if large else 0.024,
        LACQUER,
    )
    tassel(g, j, p - axis * 0.73, 0.172, lean=s * 0.017)
    g.sweep(
        j,
        BRASS,
        [
            (*(end + axis * d), r)
            for d, r in [
                (0, 0.036),
                (0.04, 0.05),
                (0.071, 0.043),
                (0.106, 0.056),
                (0.144, 0.058),
            ]
        ],
        12,
    )
    for t, w in ((0.003, 0.039), (0.05, 0.048), (0.117, 0.056), (0.142, 0.057)):
        g.hoop(j, GOLD, end + axis * t, w, 0.008, n=12, axis=axis)

    def tip(mat, stations):
        g.sweep(
            j,
            mat,
            [(*(end + axis * h + X * (s * x)), r) for h, x, r in stations],
            16,
            steps=2,
            folds=6,
            depth=0.091,
            twist=0.38,
        )

    tip(
        BURNT,
        [
            (0.146, 0, 0.052),
            (0.197, 0.001, 0.068),
            (0.265, 0.014, 0.063),
            (0.312, 0.029, 0.049),
        ],
    )
    tip(
        EDGE,
        [
            (0.305, 0.027, 0.05),
            (0.365, 0.041, 0.037),
            (0.42, 0.03, 0.019),
            (0.463, 0.007, 0.001),
        ],
    )
    for i in range(5):
        a = i * tau / 5
        d = Vector((sin(a), 0, cos(a)))
        g.sweep(
            j,
            INK,
            [
                (*(end + axis * h + X * (s * x) + d * r), w)
                for h, x, r, w in [
                    (0.21, 0.006, 0.07, 0.0008),
                    (0.277, 0.016, 0.066, 0.005),
                    (0.327, 0.03, 0.046, 0.008),
                ]
            ],
            5,
        )


def painter_sleeves(g):
    for j, s in [(9, -1), (11, 1)]:
        hold = s > 0
        shoulder = (0.208 * s, 1.219, 0)
        elbow = (0.373 * s, 1.012, 0.039)
        palm = (0.412 * s, 1.045, 0.36) if hold else (0.442 * s, 0.772, 0.292)
        start = (0.398 * s, 1.011, 0.188) if hold else (0.424 * s, 0.924, 0.195)
        g.sweep(
            j,
            GOWN,
            [
                (*shoulder, 0.086, 0.064),
                (0.264 * s, 1.204, 0, 0.127, 0.099),
                (0.311 * s, 1.157, 0, 0.127, 0.108),
                (*elbow, 0.124, 0.128),
                (*start, 0.104, 0.112),
            ],
            18,
            steps=2,
            folds=6,
            depth=0.057,
            twist=0.42,
            hint=Z,
            mapping=lambda u, v: (u, 0.99 - v * 0.29),
        )
        cuff(g, j, start, Vector(palm) + Vector((0, 0.019, -0.042)), BRASS)
        # The hand turns with the brush. Behind every arm comes its wrist.
        hand(g, j + 1 if hold else j, palm, s, skin=0xE9D6C7, hold=hold)
        # Bell sleeves in two weights. Edge and lining are separately turned back.
        y = 1.029 if hold else 0.925
        z = 0.14 if hold else 0.077
        x = s * 0.384

        def drift(p, a, i, s=s):
            return shift(
                p,
                s * 0.051 * (1 - i / 5),
                (0.08 * sin(a * 2 + 0.8 * s) + 0.095 * cos(a)) * (1 - i / 5),
                0.03 * cos(a),
            )

        rows = [
            (y - 0.497, 0.151, 0.177, x, z - 0.036),
            (y - 0.405, 0.174, 0.179, x, z - 0.031),
            (y - 0.269, 0.163, 0.173, x, z - 0.007),
            (y - 0.142, 0.152, 0.139, x, z),
            (y - 0.033, 0.13, 0.118, x, z),
            (y + 0.081, 0.123, 0.117, x - s * 0.016, z - 0.046),
        ]
        g.turn(
            j,
            GOWN,
            rows,
            28,
            deform=drift,
            caps=False,
            folds=8,
            depth=0.077,
            twist=0.31,
            mapping=lambda u, v: (u, 0.13 + v * 0.86),
        )
        g.turn(
            j,
            INDIGO,
            rows[:3],
            28,
            deform=drift,
            caps=False,
            reverse=True,
            folds=8,
            depth=0.077,
            twist=0.31,
        )
        for d, w, mat in ((0, 0.047, INDIGO), (0.045, 0.009, BRASS)):
            g.turn(
                j,
                mat,
                [
                    (y - 0.502 + d + t, 0.157 + t * 0.3, 0.186, x, z - 0.034)
                    for t in (0, w)
                ],
                28,
                deform=lambda p, a, i: drift(p, a, 0),
                caps=False,
                folds=8,
                depth=0.077,
                mapping=lambda u, v: (u, 0.14 + 0.105 * v),
            )
        if hold:
            quill(g, j + 1, s, palm, True)


def painter(g):
    legs(g, covered=True)
    # Hem follows the pelvis. The cloth at the waist follows the torso.
    g.turn(
        0,
        NIGHT,
        [
            (0.098, 0.346, 0.29),
            (0.16, 0.352, 0.286),
            (0.417, 0.289, 0.225),
            (0.644, 0.259, 0.21),
            (0.826, 0.235, 0.175),
        ],
        36,
        folds=10,
        depth=0.09,
        twist=0.27,
    )

    def skirt(p, a, i):
        return shift(
            p,
            0.033 * sin(a * 2 + 0.8) * (1 - i / 7),
            (0.024 * cos(9 * a) + 0.049 * sin(3 * a) + 0.064 * cos(a)) * (1 - i / 7),
            -0.032 * (1 - i / 7),
        )

    g.turn(
        lambda i, k, p: (0, 5, max(0, min(1, (p.y - 0.52) * 2.9))),
        INKWASH,
        [
            (0.156, 0.381, 0.327),
            (0.201, 0.378, 0.323),
            (0.302, 0.355, 0.31),
            (0.455, 0.321, 0.261),
            (0.573, 0.283, 0.233),
            (0.689, 0.259, 0.207),
            (0.781, 0.218, 0.177),
            (0.862, 0.197, 0.148),
        ],
        52,
        folds=11,
        depth=0.071,
        twist=0.21,
        deform=skirt,
        caps=False,
        double=True,
        seam=-pi * 0.5,
        mapping=lambda u, v: (1 - abs(2 * u - 1), v),
    )
    g.ribbon(
        0,
        NIGHT,
        [
            (0.009, 0.127, 0.31, 0.046, 0.024, 0.005),
            (0.036, 0.38, 0.303, 0.036, 0.006, 0.001),
            (0.025, 0.612, 0.236, 0.019, 0, 0),
            (0.01, 0.785, 0.202, 0.011, 0, 0),
        ],
        steps=2,
    )
    body(
        g,
        GOWN,
        inner=NIGHT,
        binding=GOWN,
        sash=NIGHT,
        mapping=lambda u, v: (u, 0.55 + 0.43 * v),
    )
    g.turn(
        5,
        NIGHT,
        [
            (1.234, 0.092, 0.1),
            (1.285, 0.109, 0.103),
            (1.359, 0.155, 0.131),
            (1.409, 0.17, 0.13),
        ],
        20,
        deform=lambda p, a, i: shift(p, 0, -0.12 * max(0, cos(a)) ** 3),
        caps=False,
        double=True,
    )
    scroll(g, 5, (-0.335, 0.924, -0.214), (0.335, 0.924, -0.214), 0.074, INDIGO)
    for j, s in ((7, -1), (8, 1)):
        g.ribbon(
            j,
            BURNT,
            [
                (0.329 * s, 0.325, -0.304, 0.052, -0.039 * s, 0.008),
                (0.278 * s, 0.471, -0.377, 0.065, 0, -0.014),
                (0.2 * s, 0.674, -0.317, 0.057, 0, 0.015),
                (0.152 * s, 0.912, -0.283, 0.045, 0, 0),
            ],
            steps=2,
            ripple=0.33,
            cols=7,
        )
    for s in SIDES:
        g.ribbon(
            5,
            NIGHT,
            [
                (0.057 * s, 0.24, -0.326, 0.035, 0.017 * s, -0.014),
                (0.029 * s, 0.524, -0.315, 0.051, 0, 0),
                (0.094 * s, 0.856, -0.27, 0.051, 0, 0.01),
            ],
            steps=2,
        )
    cord(g, 5, (0.012, 0.795, 0.218), 0.82)
    mask(g, True)
    scholar_hat(g)
    painter_sleeves(g)


def brush(g, elite=False):
    legs(g)
    body(g, INDIGO, inner=IVORY, binding=NIGHT, sash=MAROON)
    for s in SIDES:
        g.ribbon(
            0,
            INDIGO,
            [
                (0.19 * s, 0.472, 0.163, 0.107, -0.118 * s, -0.074 * s),
                (0.132 * s, 0.617, 0.195, 0.14, -0.042 * s, -0.073 * s),
                (0.117 * s, 0.764, 0.155, 0.107, 0, -0.067 * s),
                (0.098 * s, 0.843, 0.148, 0.091, 0, -0.063 * s),
            ],
            steps=2,
            cols=8,
            ripple=0.6,
        )
        g.ribbon(
            0,
            LACQUER,
            [
                (0.169 * s, 0.359, -0.162, 0.061, 0.021, 0.018 * s),
                (0.122 * s, 0.617, -0.196, 0.147, 0, 0.044 * s),
                (0.11 * s, 0.808, -0.159, 0.09, 0, 0.022 * s),
            ],
            steps=2,
        )
        g.line(
            5,
            BRASS,
            [
                (0.204 * s, 1.266, 0.089),
                (0.131 * s, 1.195, 0.174),
                (0.009, 1.077, 0.2),
                (-0.159 * s, 0.941, 0.132),
            ],
            0.009,
            5,
            steps=2,
        )
        j = 9 if s > 0 else 7
        hold = s > 0 or elite
        g.sweep(
            j,
            INDIGO,
            [
                (0.215 * s, 1.21, 0, 0.089, 0.069),
                (0.273 * s, 1.198, 0.002, 0.116, 0.1),
                (0.305 * s, 1.137, 0.01, 0.121, 0.12),
                (0.354 * s, 1.038, 0.019, 0.14, 0.122),
            ],
            16,
            steps=2,
            folds=6,
            depth=0.058,
            twist=0.28,
            hint=Z,
        )
        g.sweep(
            j,
            UMBRA,
            [
                (0.349 * s, 1.047, 0.016, 0.143, 0.126),
                (0.357 * s, 1.03, 0.021, 0.143, 0.126),
            ],
            16,
            hint=Z,
            caps=False,
        )
        a = Vector((0.383 * s, 0.947, 0.068))
        p = (
            Vector((0.422 * s, 0.976, 0.33))
            if hold
            else Vector((0.417 * s, 0.739, 0.164))
        )
        b = a.lerp(p, 0.78)
        g.sweep(
            j,
            0x504553,
            [
                (0.31 * s, 1.118, 0, 0.084),
                (0.372 * s, 0.995, 0.037, 0.091),
                (*a, 0.067),
                (*b, 0.043),
                (*p, 0.037),
            ],
            10,
            steps=2,
            folds=4,
            depth=0.06,
            twist=1.8,
        )
        cuff(g, j, a, b, 0x392F37)
        g.band(j, IVORY, a, a.lerp(b, 0.21), 0.072, 10)
        # The hand turns with the brush. Behind every arm comes its wrist.
        hand(g, j + 1 if hold else j, p, s, hold=hold)
        if hold:
            offset = 0.139 if elite and s < 0 else 0
            scroll(
                g,
                5,
                (-0.233 * s, 0.714, -0.199 - offset),
                (0.275 * s, 1.352, -0.205 - offset),
                0.073,
                INKWASH,
            )
            quill(g, j + 1, s, p, False)
    g.ribbon(
        0,
        BURNT,
        [
            (-0.008, 0.32, 0.186, 0.107, 0.057, -0.013),
            (0.018, 0.493, 0.228, 0.121, 0, 0),
            (0.012, 0.786, 0.2, 0.076, 0, 0),
        ],
        cols=8,
        steps=2,
        ripple=0.73,
    )
    cord(g, 5, (0.122, 0.817, 0.18), 0.83)
    tassel(g, 5, (-0.165, 0.854, 0.153), 0.157)
    g.ball(5, BRASS, (-0.173, 0.707, 0.163), (0.04, 0.057, 0.036))
    mask(g, False)
    brush_crest(g, elite)


def brush_elite(g):
    brush(g, True)


def marten(g):
    fur = 0x313044
    shade = 0x1F1D30
    streak = 0x47435A
    bib = 0xF2D7AE
    g.sweep(
        1,
        fur,
        [
            (0, 0.483, -0.466, 0.065, 0.093),
            (0, 0.477, -0.394, 0.147, 0.161),
            (0, 0.466, -0.292, 0.18, 0.189),
            (0, 0.436, -0.119, 0.135, 0.124),
            (0, 0.438, 0.052, 0.149, 0.131),
            (0, 0.455, 0.211, 0.169, 0.176),
            (0, 0.493, 0.327, 0.156, 0.169),
            (0, 0.568, 0.389, 0.111, 0.129),
            (0, 0.636, 0.428, 0.103, 0.092),
        ],
        20,
        steps=2,
        folds=8,
        depth=0.038,
        twist=0.56,
    )
    # Sweep the fur backwards along the haunches instead of drawing concentric bands.
    for i, s in enumerate(SIDES):
        for rear in (True, False):
            j = 2 + 4 * i + (0 if rear else 2)
            d = -1 if rear else 1
            x = s * 0.146
            h = 0.39 * d
            ankle = -0.442 if rear else 0.362
            g.sweep(
                lambda i, k, p, j=j: (j + 1, j, min(1, max(0, (p.y - 0.147) * 6.7))),
                fur,
                [
                    (x, 0.542, 0.295 * d, 0.073, 0.089),
                    (x, 0.456, 0.314 * d, 0.09, 0.131),
                    (x, 0.349, 0.288 * d, 0.072, 0.09),
                    (x, 0.268, 0.352 * d, 0.053, 0.073),
                    (x, 0.213, h, 0.042, 0.051),
                    (x, 0.145, ankle, 0.037, 0.041),
                    (x, 0.066, ankle + 0.007, 0.033, 0.037),
                ],
                12,
                steps=2,
                folds=5,
                depth=0.07,
                twist=0.73,
            )
            if not rear:
                g.sweep(
                    j + 1, GOLD, [(x, 0.12, 0.364, 0.043), (x, 0.083, 0.365, 0.039)], 9
                )
            g.ball(j + 1, shade, (x, 0.049, ankle + 0.032), (0.052, 0.046, 0.074), 9, 5)
            for t in (-1, 0, 1):
                g.ball(
                    j + 1,
                    fur,
                    (x + t * 0.028, 0.027, ankle + 0.089 - 0.007 * abs(t)),
                    (0.021, 0.024, 0.032),
                    7,
                    4,
                )
                g.sweep(
                    j + 1,
                    0xAF967D,
                    [
                        (x + t * 0.028, 0.026, ankle + 0.109, 0.009),
                        (x + t * 0.029, 0.009, ankle + 0.132, 0.001),
                    ],
                    5,
                )
            for t in range(3):
                a = 0.103 - t * 0.042
                g.sweep(
                    j,
                    streak if t % 2 else shade,
                    [
                        (0.141 * s, 0.545 - a, 0.304 * d + a * 0.43, 0.031),
                        (0.214 * s, 0.49 - a, 0.294 * d - a * 0.26, 0.034),
                        (0.208 * s, 0.417 - a, 0.294 * d - 0.089, 0.001),
                    ],
                    6,
                )
    for i in range(-3, 4):
        g.sweep(
            1,
            bib if i % 2 else IVORY,
            [
                (0.025 * i, 0.603, 0.428, 0.041),
                (0.032 * i, 0.481, 0.47 - 0.011 * abs(i), 0.04),
                (0.027 * i, 0.262 + 0.054 * abs(i), 0.448 - 0.007 * abs(i), 0.001),
            ],
            7,
        )
    g.hoop(
        1, MAROON, (0, 0.574, 0.37), (0.144, 0.16), 0.023, axis=(0, 0.84, 0.54), n=20
    )
    g.hoop(
        1, CORD, (0, 0.572, 0.375), (0.153, 0.173), 0.009, axis=(0, 0.84, 0.54), n=20
    )
    g.hoop(1, BRASS, (0, 0.467, 0.524), 0.025, 0.007, axis=Z, n=10)
    g.ball(1, BRASS, (0, 0.408, 0.534), 0.051, 12, 6)
    g.hoop(1, GOLD, (0, 0.407, 0.534), 0.051, 0.006, n=12)
    g.band(1, INK, (0, 0.377, 0.576), (0, 0.404, 0.584), 0.005, 5)
    tassel(g, 1, (0.095, 0.509, 0.49), 0.134, lean=0.025, w=0.011)
    # Broad skull narrowing sharply into the muzzle, two cupped ears and cheek ruffs.
    g.sweep(
        10,
        fur,
        [
            (0, 0.698, 0.339, 0.068, 0.083),
            (0, 0.711, 0.413, 0.139, 0.143),
            (0, 0.707, 0.487, 0.148, 0.129),
            (0, 0.694, 0.548, 0.123, 0.104),
            (0, 0.67, 0.601, 0.073, 0.061),
            (0, 0.649, 0.678, 0.039, 0.031),
        ],
        18,
        steps=2,
        folds=6,
        depth=0.024,
    )
    g.ball(10, bib, (0, 0.619, 0.604), (0.061, 0.042, 0.076), 12, 5)
    g.ball(10, glaze(0x191221), (0, 0.648, 0.675), (0.038, 0.029, 0.024), 10, 5)
    for s in SIDES:
        g.sweep(
            10,
            shade,
            [
                (0.085 * s, 0.758, 0.439, 0.064, 0.065),
                (0.123 * s, 0.828, 0.438, 0.064, 0.053),
                (0.159 * s, 0.916, 0.409, 0.032, 0.023),
                (0.17 * s, 0.982, 0.406, 0.001, 0.002),
            ],
            11,
            steps=2,
        )
        g.ribbon(
            10,
            glaze(0x994138),
            [
                (0.106 * s, 0.789, 0.498, 0.028, -s * 0.008, 0),
                (0.125 * s, 0.841, 0.492, 0.043, -s * 0.013, -s * 0.013),
                (0.159 * s, 0.93, 0.437, 0.002, 0, 0),
            ],
            ridge=(0, 0.002, -0.005),
            steps=2,
            double=False,
        )
        for i in range(4):
            g.sweep(
                10,
                IVORY if i % 2 else bib,
                [
                    (0.038 * s, 0.647 - i * 0.009, 0.596, 0.021, 0.024),
                    (0.103 * s, 0.675 - i * 0.02, 0.554 - i * 0.019, 0.033, 0.025),
                    (
                        (0.194 - i * 0.013) * s,
                        0.711 - i * 0.043,
                        0.469 - i * 0.014,
                        0.001,
                        0.001,
                    ),
                ],
                7,
                steps=2,
            )
        v = Vector((0.071 * s, 0.714, 0.594))
        for m, u, k in ((INK, 0.0, 1.0), (GLOW, 0.008, 0.7), (INK, 0.016, 0.26)):
            g.ball(
                10,
                m,
                v + Z * u,
                (0.012 * k, 0.039 * k, 0.017 * k),
                9,
                5,
                axis=(s, 0.417, -0.53),
                hint=Y,
            )
        for i in range(3):
            g.sweep(
                10,
                IVORY,
                [
                    (s * 0.043, 0.632, 0.638 + i * 0.005, 0.003),
                    (s * 0.144, 0.642 - i * 0.011, 0.647 + i * 0.023, 0.002),
                    (s * 0.215, 0.634 - i * 0.033, 0.601 + i * 0.041, 0.0006),
                ],
                4,
            )
    # A question mark contour is still readable from the overhead camera.
    g.sweep(
        11,
        fur,
        [
            (0, 0.483, -0.385, 0.079),
            (0, 0.493, -0.558, 0.105),
            (0.01, 0.591, -0.722, 0.117),
            (0.026, 0.789, -0.758, 0.119),
            (0.055, 0.961, -0.684, 0.102),
            (0.077, 1.086, -0.577, 0.082),
        ],
        18,
        steps=3,
        folds=8,
        depth=0.063,
        twist=0.56,
    )
    g.sweep(
        11,
        LACQUER,
        [
            (0.062, 1.005, -0.652, 0.103),
            (0.081, 1.086, -0.564, 0.097),
            (0.102, 1.145, -0.463, 0.086),
        ],
        16,
        steps=2,
    )
    for p, r in [
        ((0.059, 1.011, -0.651), 0.105),
        ((0.068, 1.035, -0.625), 0.1),
        ((0.095, 1.133, -0.493), 0.093),
        ((0.103, 1.147, -0.467), 0.089),
    ]:
        g.hoop(11, GOLD, p, r, 0.01, axis=(0.22, 0.646, 0.74), n=16)
    g.sweep(
        11,
        IVORY,
        [
            (0.101, 1.143, -0.466, 0.084),
            (0.117, 1.182, -0.32, 0.097),
            (0.123, 1.157, -0.194, 0.089),
            (0.139, 1.101, -0.119, 0.064),
        ],
        18,
        steps=3,
        folds=7,
        depth=0.074,
        twist=0.37,
    )
    g.sweep(
        11,
        EDGE,
        [
            (0.138, 1.112, -0.128, 0.068),
            (0.143, 1.051, -0.081, 0.051),
            (0.133, 0.967, -0.054, 0.025),
            (0.108, 0.909, -0.069, 0.001),
        ],
        16,
        steps=2,
        folds=7,
        depth=0.08,
        twist=0.39,
    )


def inkstand(g):
    """Carp rising from a gilded bronze inkstone against a crossed pair of brushes."""
    g.turn(
        0,
        glaze(0x703725),
        [(0, 0.332), (0.014, 0.356), (0.115, 0.351), (0.135, 0.329)],
        8,
        seam=-pi / 8,
    )
    g.turn(
        0,
        glaze(0x584332),
        [
            (0.132, 0.219),
            (0.172, 0.262),
            (0.236, 0.295),
            (0.302, 0.291),
            (0.353, 0.248),
            (0.376, 0.23),
            (0.393, 0.232),
            (0.387, 0.211),
            (0.334, 0.217),
        ],
        18,
        caps=False,
    )
    for y, r in ((0.146, 0.242), (0.382, 0.234)):
        g.hoop(0, BRASS, (0, y, 0), r, 0.014, n=18)
    g.turn(0, glaze(0x130E24), [(0.34, 0.22), (0.367, 0.217)], 18)
    for i in range(9):
        a = i * tau / 9
        p = Vector((0.285 * sin(a), 0.262, 0.285 * cos(a)))
        side = Vector((cos(a), 0, -sin(a)))
        for s in (-1, 0, 1):
            vec = Y + side * (s * 0.91)
            g.sweep(
                0,
                GOLD if s == 0 else BRASS,
                [
                    (*(p - Y * 0.049), 0.007, 0.008),
                    (*(p + side * s * 0.034), 0.022, 0.013),
                    (*(p + vec * 0.077), 0.001, 0.003),
                ],
                5,
                hint=side,
            )
    for s in SIDES:
        axis = Vector((s * 0.357, 1.0, -0.063)).normalized()
        p = Vector((s * 0.034, 0.296, -0.109))
        tip = tool(g, 0, p, axis, 0, 0.437, 0.027, LACQUER)
        g.sweep(0, BRASS, [(*tip, 0.036), (*(tip + axis * 0.124), 0.044)], 10)
        for t in (0, 0.103):
            g.band(0, GOLD, tip + axis * t, tip + axis * (t + 0.016), 0.046, 10)
        g.sweep(
            0,
            IVORY,
            [
                (*(tip + axis * t), w)
                for t, w in ((0.12, 0.04), (0.19, 0.052), (0.248, 0.042))
            ],
            10,
            folds=4,
            depth=0.089,
        )
        g.sweep(
            0,
            glaze(INK),
            [
                (*(tip + axis * 0.233), 0.044),
                (*(tip + axis * 0.297), 0.028),
                (*(tip + axis * 0.375 + X * s * 0.02), 0.001),
            ],
            8,
        )
    g.sweep(
        0,
        GOLD,
        [
            (0.153, 0.377, 0.238, 0.025),
            (0.245, 0.434, 0.196, 0.041),
            (0.238, 0.528, 0.129, 0.069),
            (0.186, 0.627, 0.099, 0.084),
            (0.114, 0.69, 0.069, 0.064),
            (0.061, 0.722, 0.06, 0.024),
        ],
        10,
        steps=2,
    )
    for s in SIDES:
        g.ball(0, INK, (0.107, 0.692, 0.062 + 0.056 * s), 0.014, 6, 3)
        g.ribbon(
            0,
            RED,
            [
                (0.124 + s * 0.061, 0.275, 0.292 + s * 0.029, 0.002, 0, 0),
                (0.109 + s * 0.037, 0.348, 0.269, 0.039, 0, 0.011),
                (0.177, 0.395, 0.236, 0.014, 0, 0),
            ],
            cols=3,
            steps=2,
        )
        g.ribbon(
            0,
            RED,
            [
                (0.182, 0.565, 0.104 + 0.062 * s, 0.022, 0, 0),
                (0.118, 0.542, 0.105 + 0.097 * s, 0.025, 0.009, 0.004),
                (0.104, 0.521, 0.074 + 0.099 * s, 0.001, 0, 0),
            ],
            cols=2,
        )
    g.ribbon(
        0,
        RED,
        [
            (0.277, 0.462, 0.153, 0.013, 0, 0),
            (0.29, 0.569, 0.12, 0.047, -0.009, 0),
            (0.218, 0.654, 0.097, 0.039, 0, 0),
            (0.141, 0.672, 0.06, 0.021, 0, 0),
        ],
        cols=4,
        ripple=0.73,
    )


def basket(g):
    g.turn(
        0,
        0x96633C,
        [
            (0.009, 0.223),
            (0.104, 0.268),
            (0.226, 0.293),
            (0.243, 0.273),
            (0.116, 0.249),
        ],
        16,
    )
    for h, w in ((0.029, 0.24), (0.124, 0.279), (0.237, 0.293)):
        g.hoop(0, 0xE2B968, (0, h, 0), w, 0.013, n=16)
    for i in range(16):
        a = tau * i / 16

        def at(t, y, w, a=a):
            return (w * sin(a + t), y, w * cos(a + t))

        g.line(
            0,
            0xD2A362,
            [at(-0.12, 0.018, 0.235), at(0, 0.119, 0.281), at(0.19, 0.24, 0.294)],
            0.012,
            4,
        )
    for i in range(6):
        a = i * tau / 6
        vec = Vector((sin(a), 0, cos(a)))
        h = 0.507 - 0.103 * (i % 3)
        p = vec * 0.216 + Y * h
        g.band(0, INKWASH if i % 2 else BURNT, vec * 0.119 + Y * 0.105, p, 0.069, 9)
        g.band(0, 0xA27450, p - Y * 0.004, p + Y * 0.002, 0.047, 8)
        g.hoop(0, RED, p - Y * 0.109 - vec * 0.027, 0.069, 0.012, n=9)


PROPS = {"prop-inkstand": inkstand, "prop-basket": basket}
PROPS["prop-crane"] = crane
