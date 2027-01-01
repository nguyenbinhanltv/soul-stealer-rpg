"""Miniatures from curtain-call.png. The centres are also the moving pivots."""

from math import cos, sin, tau

from loom import (
    BRASS,
    GOLD,
    HAIR,
    INK,
    IVORY,
    MAROON,
    PEARL,
    SIDES,
    UMBRA,
    glaze,
    glint,
    tone,
    uv,
)
from mathutils import Vector


def paper_face(g, mat, *points):
    """Flat double-sided facets. Do not smooth over a fold."""
    for order, shade in ((points, 1.0), (points[::-1], 0.88)):
        start = len(g.vertices)
        for pt in order:
            g.vertex(pt, 0, tone(mat, shade), 1.0)
        g.faces.append(tuple(range(start, start + len(points))))
        g.uvs.extend([uv(None, 0.0, 0.0)] * len(points))


def crane(g):
    # Axis of flight is +Z. The two straight paper seams at |x|=.074
    # are the wing hinges, shared with the vertex deformation in the game.
    tip, stern = (0, -0.086, 0.242), (0, -0.064, -0.256)
    crest = (0, 0.205, -0.065)
    for side in SIDES:
        lo, hi = (0.074 * side, 0.014, -0.237), (0.074 * side, 0.014, 0.192)
        paper_face(g, 0xF5D8B0, lo, stern, tip, hi)
        paper_face(g, 0xFFF6DC, lo, hi, crest)
        paper_face(g, 0xF1E6D6, lo, crest, (0, 0.312, -0.49))
        paper_face(g, 0xFFEFCB, stern, lo, (0, 0.312, -0.49))
        g.band(0, GOLD, lo, (0, 0.312, -0.49), 0.005, 5)
        peak = (0.686 * side, 0.337, -0.314)
        corner = (0.462 * side, 0.081, 0.143)
        fold = (0.287 * side, 0.037, -0.156)
        paper_face(g, 0xFFFCF7, hi, corner, peak)
        paper_face(g, 0xFFE9C5, hi, peak, fold)
        paper_face(g, IVORY, lo, hi, fold)
        paper_face(g, 0xFFF9ED, lo, fold, peak)
        g.line(0, GOLD, [lo, peak, corner, hi], 0.007, 5)
        if side > 0:
            # Print onto the actual lower triangle, including its inclination.
            def paint(u, v, hi=hi, corner=corner, peak=peak):
                return (
                    Vector(hi) * (1 - u - v)
                    + Vector(corner) * u
                    + Vector(peak) * v
                    + Vector((0, 0.004, 0))
                )

            g.line(
                0,
                0xC43517,
                [
                    paint(0.4 + u, 0.284 + v)
                    for u, v in [
                        (-0.137, 0),
                        (0, -0.112),
                        (0.137, 0),
                        (0, 0.112),
                        (-0.137, 0),
                    ]
                ],
                0.007,
                5,
            )
            g.line(
                0,
                0xDC4326,
                [
                    paint(0.41 + u, 0.277 + v)
                    for u, v in [
                        (-0.066, 0),
                        (0.035, -0.04),
                        (-0.01, 0.037),
                        (0.066, 0.01),
                    ]
                ],
                0.009,
                5,
            )
    g.sweep(
        0,
        0xFFF9E4,
        [
            (0, -0.046, 0.201, 0.041, 0.061),
            (0, 0.177, 0.277, 0.033, 0.049),
            (0, 0.369, 0.304, 0.027, 0.035),
            (0, 0.449, 0.36, 0.037, 0.042),
            (0, 0.45, 0.428, 0.04, 0.038),
            (0, 0.435, 0.46, 0.031, 0.021),
        ],
        6,
    )
    g.sweep(
        0, GOLD, [(0, 0.436, 0.455, 0.033, 0.022), (0, 0.405, 0.573, 0.002, 0.004)], 6
    )
    for s in SIDES:
        g.ball(0, 0x6C3423, (s * 0.035, 0.458, 0.424), (0.005, 0.012, 0.014), 6, 3)


def radial(a, distance, sideways, y):
    return (
        distance * sin(a) + sideways * cos(a),
        y,
        distance * cos(a) - sideways * sin(a),
    )


def offering(g):
    """Six distinct upturned palms, an intact celadon bowl, lotus in cobalt."""
    clay, dark, sky = 0xB7643B, 0x72301F, glaze(0x26539B)
    g.turn(0, dark, [(0, 0.719), (0.029, 0.814), (0.181, 0.851), (0.222, 0.723)], 48)
    for y, r in ((0.045, 0.827), (0.174, 0.853), (0.197, 0.795)):
        g.hoop(0, GOLD, (0, y, 0), r, 0.014, n=48)
    for k in range(18):
        a = k * tau / 18
        g.line(
            0,
            BRASS,
            [
                radial(a + 0.162 * i, r, 0, y)
                for i, (y, r) in enumerate(
                    [(0.06, 0.832), (0.149, 0.85), (0.06, 0.832)]
                )
            ],
            0.014,
            5,
        )
    for hand in range(6):
        a = tau * (hand + 0.5) / 6

        def hand_point(r, u, y, a=a):
            return radial(a, r, u, y)

        right = (cos(a), 0, -sin(a))
        g.sweep(
            0,
            clay,
            [
                (*hand_point(r, 0, y), w, d)
                for y, r, w, d in [
                    (0.186, 0.554, 0.206, 0.144),
                    (0.264, 0.591, 0.18, 0.147),
                    (0.477, 0.679, 0.119, 0.108),
                    (0.566, 0.739, 0.115, 0.09),
                    (0.715, 0.88, 0.172, 0.093),
                    (0.823, 0.964, 0.176, 0.081),
                    (0.884, 0.988, 0.128, 0.05),
                ]
            ],
            10,
            hint=right,
            steps=2,
        )
        for y, r, w in (
            (0.383, 0.639, 0.147),
            (0.464, 0.679, 0.13),
            (0.524, 0.706, 0.127),
        ):
            g.hoop(
                0,
                GOLD if y != 0.464 else UMBRA,
                hand_point(r, 0, y),
                w,
                0.026,
                axis=hand_point(0.59, 0, 0.812),
                hint=right,
                n=12,
            )
        for k in range(4):
            u = (k - 1.5) * 0.076
            rise = (0.19, 0.244, 0.219, 0.159)[k]

            def joint(t, u=u, rise=rise):
                return hand_point(
                    0.949 + 0.158 * t - 0.031 * t * t,
                    u * (1 + t * 0.14),
                    0.805 + rise * t,
                )

            g.sweep(
                0,
                0xD08348,
                [
                    (*joint(t), w)
                    for t, w in (
                        (0, 0.049),
                        (0.5, 0.039),
                        (0.881, 0.035),
                        (1, 0.024),
                        (1.04, 0.009),
                    )
                ],
                7,
            )
        g.sweep(
            0,
            clay,
            [
                (*hand_point(r, u, y), w)
                for r, u, y, w in [
                    (0.842, -0.071, 0.659, 0.068),
                    (0.897, -0.153, 0.728, 0.057),
                    (0.93, -0.192, 0.85, 0.052),
                    (0.96, -0.202, 0.914, 0.021),
                ]
            ],
            8,
            steps=2,
        )
        g.ball(0, GOLD, hand_point(0.764, 0, 0.288), 0.053, 8, 4)
    # Outer and inner profiles meet at the same turned lip.
    g.turn(0, sky, [(0.392, 0.31), (0.406, 0.443), (0.474, 0.426), (0.502, 0.37)], 40)
    body = [
        (0.464, 0.34),
        (0.515, 0.536),
        (0.667, 0.78),
        (0.861, 0.936),
        (1.039, 1.012),
        (1.208, 1.069),
    ]

    def inside(r):
        return 0.579 + 0.628 * r * r

    body.extend((inside(i * 0.05), i * 0.05) for i in range(20, 0, -1))
    g.turn(0, PEARL, body, 56)
    g.hoop(0, GOLD, (0, 1.208, 0), 1.034, 0.036, n=56, m=7)
    for y, r in [
        (0.525, 0.569),
        (0.594, 0.686),
        (0.61, 0.707),
        (0.622, 0.729),
        (1.098, 1.043),
        (1.144, 1.058),
    ]:
        g.hoop(0, sky, (0, y, 0), r, 0.013, n=48)
    for r in [0.217, 0.748, 0.785, 0.902, 0.968]:
        g.hoop(0, sky, (0, inside(r) + 0.009, 0), r, 0.012, n=56)
    for i in range(24):
        a = tau * i / 24
        g.line(
            0,
            sky,
            [
                radial(a + q, r, 0, inside(r) + 0.012)
                for q, r in (
                    (0, 0.834),
                    (0.046, 0.869),
                    (0.118, 0.851),
                    (0.16, 0.811),
                    (0.249, 0.83),
                )
            ],
            0.015,
            5,
        )
    for row in range(2):
        for i in range(8):
            a = (i + row * 0.5) * tau / 8
            contours = []
            for r, w in (
                (0.035, 0.01),
                (0.225, 0.099),
                (0.345, 0.104),
                (0.482, 0.076),
                (0.596, 0.027),
                (0.68, 0.004),
            ):
                points = []
                for t in (-1, 0, 1):
                    d = r * (1.0 - row * 0.32)
                    side = t * w * (1.0 - 0.26 * row)
                    y = 0.579 + 0.628 * (d * d + side * side) + 0.016 + 0.029 * row
                    points.append(radial(a, d, side, y))
                contours.append(points)
            g.surface(
                0,
                sky if not row else glaze(0x486EB0),
                contours,
                wrap=False,
                double=True,
            )
    g.ball(0, GOLD, (0, 0.653, 0), (0.105, 0.038, 0.105), 12, 5)


def greeter(g):
    """A lacquered festival puppet, with a hinge just above its boat."""
    from tailor import tassel

    scarlet, amber, obsidian = glaze(0xCB2F1D), glaze(0xFFC891), glaze(HAIR)

    # Below the pivot the pontoon is as steady as the surface of the pond.
    def bow(p, a, i):
        p.y += 0.119 * (abs(p.x) / 0.458) ** 4
        return p

    g.turn(
        0,
        glaze(0x391C1E),
        [
            (0, 0.358, 0.207),
            (0.079, 0.436, 0.235),
            (0.143, 0.473, 0.249),
            (0.151, 0.43, 0.234),
        ],
        20,
        deform=bow,
    )
    g.turn(
        0,
        GOLD,
        [(0.128, 0.469, 0.251), (0.15, 0.474, 0.252), (0.156, 0.413, 0.235)],
        20,
        deform=bow,
    )
    g.turn(0, BRASS, [(0.151, 0.14), (0.165, 0.129), (0.185, 0.137)], 12)
    g.turn(
        0,
        scarlet,
        [
            (0.186, 0.216, 0.185),
            (0.236, 0.243, 0.194),
            (0.51, 0.177, 0.146),
            (0.584, 0.196, 0.161),
            (0.719, 0.231, 0.178),
            (0.784, 0.181, 0.148),
            (0.797, 0.098, 0.1),
        ],
        22,
        folds=11,
        depth=0.049,
        twist=0.27,
    )
    for y, w, d in (
        (0.231, 0.244, 0.197),
        (0.483, 0.183, 0.159),
        (0.534, 0.187, 0.158),
        (0.79, 0.17, 0.154),
    ):
        g.hoop(0, GOLD, (0, y, 0), (w, d), 0.014, n=18)
    g.turn(0, MAROON, [(0.468, 0.195, 0.167), (0.545, 0.184, 0.162)], 18)
    g.ball(0, GOLD, (0, 0.516, 0.167), (0.053, 0.057, 0.016), 10, 4)
    g.turn(0, amber, [(0.756, 0.086), (0.892, 0.093)], 12)
    for i in range(3):
        u = (i - 1) * 0.046
        g.sweep(
            0,
            BRASS,
            [
                (0, 0.269, 0.206, 0.006),
                (u * 0.7, 0.343, 0.201, 0.023),
                (u, 0.394 - 0.033 * abs(i - 1), 0.18, 0.006),
            ],
            6,
        )
    for s in SIDES:
        g.line(
            0,
            GOLD,
            [
                (0.084 * s, 0.783, 0.111),
                (0.146 * s, 0.707, 0.132),
                (0.046 * s, 0.561, 0.156),
                (0.091 * s, 0.234, 0.194),
            ],
            0.014,
            6,
        )
        g.sweep(
            0,
            scarlet,
            [
                (0.149 * s, 0.726, 0.029, 0.107),
                (0.23 * s, 0.655, 0.068, 0.109),
                (0.213 * s, 0.597, 0.145, 0.136),
                (0.131 * s, 0.642, 0.217, 0.12),
                (0.083 * s, 0.664, 0.223, 0.082),
            ],
            10,
            steps=2,
        )
        g.band(0, GOLD, (s * 0.131, 0.635, 0.214), (0.1 * s, 0.658, 0.219), 0.122, 11)
        tassel(
            g, 0, (s * 0.284, 0.687, 0.162), 0.386, glaze(0x2FABA0), s * 0.098, 0.038
        )
        g.ball(0, GOLD, (0.286 * s, 0.682, 0.158), 0.049, 9, 5)
        g.sweep(
            0,
            amber,
            [
                (0.123 * s, 0.64, 0.203, 0.052),
                (0.042 * s, 0.71, 0.242, 0.042, 0.079),
                (0.028 * s, 0.784, 0.257, 0.027, 0.053),
            ],
            9,
        )
        for i in range(4):
            z = 0.202 + i * 0.029
            g.sweep(
                0,
                amber,
                [
                    (s * 0.023, 0.765, z, 0.0145),
                    (0.014 * s, 0.822 - 0.009 * abs(i - 1), z + 0.01, 0.015),
                    (0.012 * s, 0.833 - 0.009 * abs(i - 1), z + 0.011, 0.006),
                ],
                7,
            )

    # Set the face slightly up toward the audience; all its relief rotates together.
    first = len(g.vertices)
    g.turn(
        0,
        amber,
        [
            (0.825, 0.089, 0.082),
            (0.87, 0.168, 0.128, 0, 0.034),
            (0.93, 0.209, 0.173, 0, 0.025),
            (1.014, 0.221, 0.201),
            (1.112, 0.218, 0.179),
            (1.175, 0.201, 0.16),
            (1.243, 0.143, 0.122),
            (1.269, 0.049, 0.066),
        ],
        20,
    )
    g.turn(
        0,
        obsidian,
        [
            (0.88, 0.147, 0.126, 0, -0.078),
            (1.017, 0.227, 0.197, 0, -0.041),
            (1.149, 0.223, 0.191, 0, -0.014),
            (1.233, 0.161, 0.143),
            (1.286, 0.078, 0.081),
        ],
        22,
        folds=10,
        depth=0.018,
        deform=lambda p, a, i: Vector(
            (p.x, p.y + max(0, cos(a)) ** 2 * max(0, 1.0 - 0.49 * i) * 0.341, p.z)
        ),
    )
    g.ball(
        0,
        obsidian,
        (0, 1.337, -0.044),
        (0.129, 0.121, 0.118),
        14,
        7,
        folds=7,
        depth=0.048,
    )
    g.hoop(0, GOLD, (0, 1.268, -0.021), 0.113, 0.018, n=16)
    for s in SIDES:
        g.ball(0, amber, (s * 0.21, 0.971, 0.006), (0.053, 0.069, 0.042), 8, 5)
        g.ball(0, amber, (s * 0.118, 0.967, 0.128), (0.089, 0.084, 0.054), 12, 6)
        g.ball(
            0, glaze(0xEA5840), (s * 0.136, 0.972, 0.179), (0.045, 0.044, 0.011), 10, 5
        )
        g.line(
            0,
            INK,
            [
                (s * 0.036, 1.042, 0.203),
                (s * 0.078, 1.066, 0.188),
                (0.111 * s, 1.067, 0.166),
                (0.142 * s, 1.046, 0.152),
            ],
            0.012,
            6,
            steps=2,
        )
        g.line(
            0,
            HAIR,
            [
                (s * 0.046, 1.131, 0.179),
                (s * 0.111, 1.153, 0.161),
                (s * 0.165, 1.112, 0.131),
            ],
            0.009,
            6,
            steps=2,
        )
        g.ball(
            0,
            GOLD,
            (s * 0.053, 1.287, 0.093),
            (0.025, 0.061, 0.03),
            7,
            4,
            axis=(s * 0.63, 0.743, 0),
        )
    g.ball(0, GOLD, (0, 1.301, 0.105), (0.034, 0.067, 0.024), 9, 4)
    g.ball(0, amber, (0, 0.999, 0.199), (0.035, 0.024, 0.022), 8, 4)
    g.line(
        0,
        glaze(0x9A1617),
        [(-0.075, 0.966, 0.189), (0, 0.931, 0.189), (0.075, 0.966, 0.189)],
        0.017,
        6,
        steps=3,
    )
    g.line(
        0,
        IVORY,
        [(-0.041, 0.954, 0.199), (0, 0.948, 0.199), (0.041, 0.954, 0.199)],
        0.006,
        5,
    )
    for i in range(first, len(g.vertices)):
        x, z, y = g.vertices[i]
        a = -0.23
        h = y - 0.842
        g.vertices[i] = (x, z * cos(a) - h * sin(a), 0.842 + z * sin(a) + h * cos(a))


def echo(g):
    """Four Lạc birds chased in relief around an open bronze mirror."""
    jade = glint(0x387267)
    g.turn(
        0,
        jade,
        [
            (0.012, 0.424),
            (0.012, 0.945),
            (0.034, 0.983),
            (0.051, 0.948),
            (0.057, 0.417),
            (0.03, 0.388),
            (0.012, 0.424),
        ],
        112,
        caps=False,
        folds=28,
        depth=0.019,
    )
    for r in (0.398, 0.466, 0.83, 0.872):
        g.hoop(0, BRASS if r in (0.466, 0.83) else GOLD, (0, 0.062, 0), r, 0.013, n=80)
    g.line(
        0,
        GOLD,
        [
            radial(tau * i / 112, 0.975 * (1.0 + 0.018 * cos(tau * i / 4)), 0, 0.048)
            for i in range(113)
        ],
        0.015,
        5,
    )
    for k in range(28):
        a = k * tau / 28
        g.line(
            0,
            BRASS,
            [
                radial(a + u, r, 0, 0.061)
                for u, r in ((-0.09, 0.891), (0, 0.956), (0.09, 0.891))
            ],
            0.011,
            5,
        )
        g.ball(0, GOLD, radial(a, 0.917, 0, 0.068), 0.018, 6, 3)
    for k in range(4):
        a = tau * k / 4

        def at(u, v, h=0.142, a=a):
            return radial(a + u, v, 0, h)

        # A single sweeping S-curve connects the tail, belly and hooked bill.
        g.sweep(
            0,
            GOLD,
            [
                (*at(u, v, h), d, 0.033)
                for u, v, h, d in [
                    (-0.663, 0.619, 0.121, 0.004),
                    (-0.461, 0.608, 0.128, 0.046),
                    (-0.18, 0.622, 0.128, 0.039),
                    (0.083, 0.645, 0.135, 0.093),
                    (0.272, 0.673, 0.148, 0.064),
                    (0.391, 0.74, 0.151, 0.071),
                    (0.526, 0.731, 0.163, 0.022),
                    (0.708, 0.667, 0.155, 0.004),
                ]
            ],
            8,
            hint=at(0, 1, 0),
        )
        for i in range(3):
            g.sweep(
                0,
                GOLD,
                [
                    (*at(u, v, h), w, 0.019)
                    for u, v, h, w in [
                        (-0.687 + i * 0.083, 0.733 + i * 0.119, 0.116, 0.004),
                        (-0.207 + i * 0.056, 0.731 + i * 0.084, 0.131, 0.049),
                        (0.113, 0.637, 0.163, 0.041),
                    ]
                ],
                7,
                hint=at(0, 1, 0),
            )
        g.line(
            0,
            UMBRA,
            [
                at(0.054, 0.64, 0.192),
                at(-0.064, 0.639, 0.187),
                at(-0.064, 0.577, 0.174),
                at(0.051, 0.584, 0.181),
                at(0.108, 0.63, 0.19),
            ],
            0.008,
            5,
        )
        g.ball(0, INK, at(0.414, 0.744, 0.184), 0.018, 6, 4)
        g.line(
            0, GOLD, [at(-0.579, 0.492), at(-0.13, 0.574), at(-0.047, 0.58)], 0.018, 5
        )
        for j in range(3):
            u = 0.303 + 0.177 * j
            g.line(
                0,
                BRASS,
                [
                    at(u - 0.067, 0.563, 0.066),
                    at(u, 0.493, 0.066),
                    at(u + 0.064, 0.56, 0.066),
                ],
                0.012,
                5,
            )
