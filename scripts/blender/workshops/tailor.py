"""Shared garment details. Sleeves and trousers bridge existing animated pivots."""

from math import cos, sin, tau

from loom import (
    BRASS,
    CLOTH,
    CORD,
    GOLD,
    INK,
    IVORY,
    MAROON,
    RED,
    SIDES,
    SKIN,
    UMBRA,
    Vector,
    Z,
    shift,
)


def tassel(g, j, origin, length=0.19, color=RED, lean=0.025, w=0.016):
    x, y, z = origin
    g.sweep(
        j,
        color,
        [
            (x + lean, y - length, z - 0.01, w * 1.6),
            (x + lean * 0.37, y - length * 0.56, z, w),
            (x, y - length * 0.24, z, w * 0.78),
            (x, y - 0.01, z, w * 0.36),
        ],
        8,
        folds=4,
        depth=0.19,
        twist=0.15,
    )
    g.band(j, GOLD, (x, y, z), (x, y - length * 0.21, z), w * 0.91, 7)


def cord(g, j, origin, scale=1.0):
    x, y, z = origin
    for s in SIDES:
        g.line(
            j,
            CORD,
            [
                (x + u * scale * s, y + v * scale, z + t * scale)
                for u, v, t in [
                    (0, 0, 0),
                    (0.096, 0.022, -0.013),
                    (0.13, -0.025, 0),
                    (0.056, -0.037, 0.017),
                    (0, 0, 0),
                ]
            ],
            0.014 * scale,
            6,
            steps=2,
        )
    g.ball(j, RED, origin, (0.032 * scale, 0.029 * scale, 0.032 * scale), 8, 4)
    for s in SIDES:
        tassel(
            g,
            j,
            (x + s * 0.016 * scale, y - 0.018 * scale, z),
            (0.23 + s * 0.046) * scale,
            lean=s * 0.044 * scale,
            w=0.015 * scale,
        )


def stud(g, j, p, r, axis=Z, face=BRASS, edge=GOLD):
    axis = Vector(axis).normalized()
    g.ball(j, face, p, (r, r * 0.34, r), 12, 4, axis=axis)
    g.hoop(
        j, edge, Vector(p) + axis * r * 0.16, r * 0.89, r * 0.095, n=12, m=4, axis=axis
    )


def seal(g, j, p, r):
    stud(g, j, p, r, face=UMBRA)
    for i in range(6):
        a = tau * i / 6
        u = Vector((sin(a), cos(a), 0))
        g.ball(
            j,
            GOLD,
            Vector(p) + u * r * 0.49 + Z * r * 0.29,
            (r * 0.105, r * 0.28, r * 0.074),
            5,
            3,
            axis=u,
            hint=Z.cross(u),
        )
    g.ball(j, GOLD, Vector(p) + Z * 0.32 * r, r * 0.22, 7, 4)


def legs(g, dye=CLOTH, *, wide=False, covered=False, wrap=INK, wood=False):
    for i, s in enumerate(SIDES):
        x, j = (0.23 if wide else 0.146) * s, 1 + 2 * i
        w = 1.27 if wide else 1
        g.turn(
            lambda i, k, p, j=j: (j + 1, j, min(1, max(0, (p.y - 0.34) * 6.25))),
            dye,
            [
                (0.375, 0.075 * w, 0.077, x, 0.045),
                (0.414, 0.107 * w, 0.116, x, 0.06),
                (0.44, 0.105 * w, 0.11, x, 0.059),
                (0.463, 0.147 * w, 0.139, x, 0.044),
                (0.56, 0.154 * w, 0.167, x, 0.018),
                (0.677, 0.144 * w, 0.144, x, 0),
                (0.746, 0.156 * w, 0.147, x * 0.92, 0),
                (0.816, 0.112 * w, 0.113, x * 0.79, 0),
            ],
            10 if covered else 16,
            folds=6,
            depth=0.08,
            twist=1.07,
        )
        g.turn(
            j + 1,
            wrap,
            [
                (0.061, 0.055 * w, 0.06, x, 0),
                (0.125, 0.058 * w, 0.061, x, 0.008),
                (0.208, 0.067 * w, 0.071, x, 0.017),
                (0.32, 0.086 * w, 0.091, x, 0.033),
                (0.384, 0.084 * w, 0.097, x, 0.041),
                (0.42, 0.074 * w, 0.074, x, 0.045),
            ],
            10,
        )
        for t in range(1 if covered else 3):
            h = 0.13 + t * 0.102
            v = 0.065 * w + t * 0.011
            g.turn(
                j + 1,
                BRASS if wood else (0x907358 if t == 1 else 0x5C4340),
                [
                    (h, v, v, x, 0.008 + 0.013 * t),
                    (h + 0.014, v + 0.003, v + 0.003, x, 0.011 + 0.013 * t),
                ],
                10,
                caps=False,
                deform=lambda p, a, i, t=t: shift(p, 0, 0.034 * sin(a + 0.8 * t)),
            )
        g.turn(
            j + 1,
            INK,
            [
                (0.016, 0.086 * w, 0.155, x, 0.056),
                (0.049, 0.088 * w, 0.152, x, 0.058),
                (0.079, 0.084 * w, 0.136, x, 0.059),
                (0.104, 0.072 * w, 0.094, x, 0.031),
                (0.135, 0.054 * w, 0.06, x, 0.009),
            ],
            12,
            deform=lambda p, a, i, s=s: shift(
                p, 0.019 * s * cos(a), 0.03 * max(0, cos(a)) ** 4
            ),
        )
        g.turn(
            j + 1,
            BRASS if wood else 0x836046,
            [
                (0.003, 0.084 * w, 0.154, x, 0.056),
                (0.019, 0.09 * w, 0.158, x, 0.056),
                (0.029, 0.089 * w, 0.156, x, 0.056),
            ],
            12,
            deform=lambda p, a, i, s=s: shift(
                p, 0.019 * s * cos(a), 0.03 * max(0, cos(a)) ** 4
            ),
        )


def body(g, dye, *, inner=IVORY, binding=INK, thick=1, sash=MAROON, mapping=None):
    g.turn(
        5,
        dye,
        [
            (0.79, 0.204 * thick, 0.168),
            (0.887, 0.198 * thick, 0.15),
            (0.98, 0.193 * thick, 0.15),
            (1.112, 0.245 * thick, 0.165),
            (1.21, 0.285 * thick, 0.163),
            (1.257, 0.255 * thick, 0.146),
            (1.288, 0.178 * thick, 0.123),
            (1.331, 0.086, 0.095),
        ],
        24,
        folds=7,
        depth=0.046,
        twist=1.0,
        mapping=mapping,
    )
    # Overlapping lapels taper towards the shoulder.
    for s in (-1, 1):
        for u, mat in ((1.0, inner), (1.25, binding)):
            g.ribbon(
                5,
                mat,
                [
                    (-s * 0.139, 0.935, 0.13 + s * 0.009, 0.028, -s * 0.018, s * 0.032),
                    (-s * 0.021, 1.064, 0.179 + s * 0.01, 0.033, -s * 0.027, 0.001),
                    (s * (0.077 * u), 1.21, 0.162, 0.034, -s * 0.024, -s * 0.011),
                    (s * 0.125 * u, 1.296, 0.067, 0.023, -s * 0.016, -s * 0.02),
                    (s * 0.091 * u, 1.347, -0.064, 0.026, -s * 0.003, 0),
                ],
                steps=2,
                cols=3,
                double=False,
                mapping=mapping,
            )
    g.turn(
        5,
        sash,
        [
            (0.765, 0.241 * thick, 0.2),
            (0.803, 0.246 * thick, 0.203),
            (0.86, 0.227 * thick, 0.192),
            (0.888, 0.224 * thick, 0.179),
            (0.929, 0.221 * thick, 0.18),
            (0.956, 0.219 * thick, 0.169),
        ],
        24,
        folds=5,
        depth=0.043,
        twist=0.72,
        deform=lambda p, a, i: shift(p, 0, 0.02 * sin(a + 0.47 * i)),
    )
    for i in range(2):
        g.turn(
            5,
            CORD if i == 0 else BRASS,
            [(0.855, 0.243 * thick, 0.2), (0.872, 0.244 * thick, 0.201)],
            24,
            caps=False,
            deform=lambda p, a, k, i=i: shift(p, 0, (0.035 - i * 0.083) * sin(a)),
        )
    seal(g, 5, (0, 0.87, 0.21), 0.069 * thick)


def hand(g, j, pos, s, *, skin=SKIN, hold=True, bands=True):
    x, y, z = pos
    if hold:
        g.ball(j, skin, (x + 0.023 * s, y, z - 0.024), (0.045, 0.068, 0.046), 9, 5)
        for i in range(4):
            h = y + 0.044 - i * 0.028
            g.sweep(
                j,
                skin,
                [
                    (x + 0.053 * s, h, z - 0.019, 0.015),
                    (x + 0.045 * s, h + 0.001, z + 0.035, 0.018),
                    (x + 0.007 * s, h, z + 0.043, 0.016),
                    (x - 0.018 * s, h - 0.004, z + 0.029, 0.013),
                ],
                6,
                steps=2,
            )
        g.sweep(
            j,
            skin,
            [
                (x + s * 0.028, y + 0.009, z - 0.046, 0.026),
                (x - s * 0.029, y + 0.044, z - 0.041, 0.02),
                (x - s * 0.041, y + 0.046, z + 0.004, 0.016),
            ],
            7,
            steps=2,
        )
    else:
        g.ball(j, skin, (x, y, z), (0.037, 0.082, 0.061), 9, 5)
        for i in range(4):
            d = z + 0.045 - i * 0.029
            k = y - 0.117 - 0.02 * sin(i * 0.96)
            g.sweep(
                j,
                skin,
                [
                    (x, y - 0.043, d, 0.015),
                    (x + 0.006 * s, k + 0.035, d + 0.006, 0.014),
                    (x - 0.009 * s, k, d + 0.013, 0.012),
                    (x - 0.023 * s, k - 0.013, d + 0.009, 0.008),
                ],
                5,
            )
        g.sweep(
            j,
            skin,
            [
                (x, y + 0.011, z + 0.034, 0.022),
                (x - 0.014 * s, y - 0.041, z + 0.071, 0.018),
                (x - 0.028 * s, y - 0.073, z + 0.07, 0.011),
            ],
            6,
        )


def cuff(g, j, a, b, material, w=0.056):
    a, b = Vector(a), Vector(b)
    g.sweep(j, material, [(*a, w * 1.26), (*a.lerp(b, 0.41), w * 1.13), (*b, w)], 10)
    for f in (0, 0.81):
        g.band(j, GOLD, a.lerp(b, f), a.lerp(b, f + 0.14), w * (1.34 - 0.26 * f), 10)


def tool(g, j, p, axis, lo, hi, radius, mat, *, cap=GOLD):
    p, axis = Vector(p), Vector(axis).normalized()
    g.band(j, mat, p + axis * lo, p + axis * hi, radius, 10)
    for d in (lo, hi - 0.04):
        g.band(j, cap, p + axis * d, p + axis * (d + 0.04), radius * 1.35, 10)
    return p + axis * hi


def plank(g, j, mat, p, w, h, d):
    x, y, z = p
    ring = [
        (-1, 0.75),
        (-0.96, 1),
        (0.96, 1),
        (1, 0.75),
        (1, -0.75),
        (0.96, -1),
        (-0.96, -1),
        (-1, -0.75),
    ]
    g.surface(
        j,
        mat,
        [
            [
                Vector((x + u * w * 0.5 * a, y + b * h * 0.5, z + v * d * 0.5 * a))
                for u, v in ring
            ]
            for a, b in ((0.98, -1), (1, -0.82), (1, 0.82), (0.98, 1))
        ],
        caps=True,
    )
