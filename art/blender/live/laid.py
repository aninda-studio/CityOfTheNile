# SPDX-License-Identifier: GPL-3.0-or-later
"""What lies on the ground for a while because somebody put it down. One bone and no movement; it is low, for nobody walks round it.

Fodder (docs/research/life/animals-kept.md, "cattle", its year): from July to October, while the fields are under water, the herds stand on high ground
and are fed chaff, straw, reeds, sedges and pondweed. How large such a heap was is a guess: an armful, spread a little.
"""
import math

import numpy as np

from .kit import Rig, body

METRE = 1 / 4.6
LAID = Rig('things', 'laid', [('root', None, (0, 0, 0))])
LAID.height = 0.13 * METRE


@LAID.act('stand', moments=2, ms=4000)
def lies(p, t):
    """It lies there."""


WIDE, TALL = 0.62 * METRE, 0.12 * METRE                             # half its breadth, and its height


def dome(x, y):
    """How high the heap is at a point: lumpy, and flat towards its rim."""
    r = math.hypot(x / 1.15, y) / WIDE
    lump = 0.16 * math.sin(9.0 * x / WIDE + 1.3) * math.cos(7.0 * y / WIDE)
    return TALL * max(0.0, (1 - r * r) * (1 + lump))


@body(LAID, 'fodder', near=320, far=90)
def fodder(b):
    rng = np.random.default_rng(11)
    sides = 10

    def ring(share, high):
        out = []
        for k in range(sides):
            a, r = math.tau * (k + 0.35 * rng.uniform(-1, 1)) / sides, WIDE * share * rng.uniform(0.82, 1.12)
            x, y = 1.15 * r * math.cos(a), r * math.sin(a)
            out.append((x, y, dome(x, y) * rng.uniform(0.85, 1.1) if high else 0.0))
        return out

    points = ring(0.80, False) + ring(0.48, True) + [(0.02 * METRE, 0.0, dome(0, 0))]
    faces = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)]
    faces += [(sides + k, sides + (k + 1) % sides, 2 * sides) for k in range(sides)]
    b.solid('root', points, faces, part=0, smooth=True)
    # stalks and leaves as they fell: more of them lie one way than the other, and many reach over the rim
    for k in range(66):
        a = rng.normal(0.5, 0.85)
        r, turn = WIDE * math.sqrt(rng.random()), rng.random() * math.tau
        x, y = 1.15 * r * math.cos(turn), r * math.sin(turn)
        long, broad = rng.uniform(0.28, 0.60) * METRE, rng.uniform(0.013, 0.026) * METRE
        c, s = math.cos(a), math.sin(a)
        rows = []
        for q in (0.5, 0.0, -0.5):
            px, py = x + c * long * q, y + s * long * q
            z = dome(px, py) + rng.uniform(0.012, 0.040) * METRE
            tilt = rng.uniform(-0.3, 0.3) * broad
            rows.append([(px + s * broad / 2, py - c * broad / 2, z), (px - s * broad / 2, py + c * broad / 2, max(0.002, z + tilt))])
        b.sheet('root', rows, part=1 if k % 3 else 2, far=k % 3 == 0, two=False)


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # the heap in the shade, its stalks, and others between them
    'fodder': [dict(name='straw', colours=['#9d8550', '#c4ad73', '#8b884d', '#8b884d'], pied=0, common=0.55, missions=ALWAYS),
               dict(name='reeds', colours=['#666b40', '#8b9557', '#b5a368', '#b5a368'], pied=0, common=0.45, missions=ALWAYS)],
}
