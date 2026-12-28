# SPDX-License-Identifier: GPL-3.0-or-later
"""On the water and at its edge: nets, lines, spears, and the work in a boat. Postures: docs/research/visual/people-animals.md, part 2 ("fishWork",
"fowling"); rowers face the stern, paddlers the bow: docs/research/visual/town-boats.md, "The boats".
"""
import math

import numpy as np

from .folk import act
from .gaits import bump, ease
from .pose import turning


@act('haul', moments=12, ms=2400)
def haul(f, p, t):
    """The long net comes in hand over hand: a man of the row leans back, takes in, and grips farther out. He faces the water."""
    s = math.sin(math.tau * t)
    f.hips(p, x=-0.055 - 0.020 * s, z=f.p['root'][2] - 0.060, down=-6 - 5 * s)
    f.spine(p, down=10 + 5 * s, right=9 * s)
    f.feet(p, r=(-0.080, 0.022, 20, 0.14), l=(0.105, 0.020, 6, 0.08))
    f.face(p, down=8)
    for side, late, q in (('R', 0.0, 1), ('L', 0.5, -1)):
        u = (t - late) % 1.0
        far = 1 - ease(u, 0.0, 0.58) if u < 0.58 else ease(u, 0.58, 1.0)
        off = 0.0 if u < 0.58 else 0.040 * math.sin(math.pi * (u - 0.58) / 0.42)
        f.hand(p, side, (0.125 + 0.165 * far, q * (0.012 + off), 0.575 - 0.030 * far + off), pole=(-0.6, 1.0, -0.3))


@act('angle', moments=8, ms=5600)
def angle(f, p, t):
    """Seated at the edge of the bank or in the boat, the line in one hand."""
    s = math.sin(math.tau * t)
    k = bump(t, 0.70, 0.08)
    f.stool(p, z=0.120, ahead=0.225, wide=0.030)
    f.spine(p, down=24 + s)
    f.face(p, down=20)
    f.hold(p, 'R', (0.265, 0.060, 0.330 + 0.05 * k), turning(down=-22 - 16 * k), pole=(-0.4, 1.0, -0.3))
    f.hand(p, 'L', (0.215, -0.060, 0.265), pole=(-0.4, 1.0, -0.2))


@act('spear', moments=14, ms=4600)
def spear(f, p, t):
    """The spear is held level above the shoulder while the eye follows the fish; then the thrust."""
    aim = ease(t, 0.02, 0.24) * (1 - ease(t, 0.70, 0.76))
    go = ease(t, 0.68, 0.75) * (1 - ease(t, 0.84, 1.0))
    f.hips(p, x=-0.020 * aim + 0.030 * go, z=f.p['root'][2] - 0.030 - 0.020 * go, down=8 + 18 * go, right=14 * aim - 12 * go)
    f.spine(p, down=8 + 12 * go, right=16 * aim - 14 * go)
    f.feet(p, r=(-0.110, 0.012, 26, 0.12), l=(0.090, 0.006, 6, 0.08))
    f.face(p, down=22)
    m = turning(down=22 + 14 * go, right=-3)
    at = np.array([0.020 - 0.085 * aim + 0.290 * go, 0.150 - 0.050 * go, 0.780 + 0.115 * aim - 0.120 * go])
    f.hold(p, 'R', at, m, pole=(-0.4, 1.0, -0.2))
    f.hand(p, 'L', (0.300 - 0.110 * go, -0.030 - 0.060 * go, 0.740 - 0.160 * go), pole=(0.0, 1.0, -0.6))


def fists(t):
    """Where a rower's fists are (shares of his height: before him, above the deck) and how far he has pulled. On the way back he presses the loom down,
    so that the blade clears the water. The oars of the boats go by the same numbers (hulls.py)."""
    pull = ease(t, 0.06, 0.52) * (1 - ease(t, 0.58, 0.98))
    return 0.375 - 0.195 * pull, 0.480 + 0.020 * pull - 0.085 * math.sin(math.pi * ease(t, 0.55, 1.0)), pull


@act('row', moments=12, ms=2500)
def row(f, p, t):
    """Seated, the back to where the ship goes: forward with straight arms, the blade in, back with the whole body, the hands to the ribs."""
    x, z, pull = fists(t)
    f.stool(p, z=0.215, ahead=0.215, down=14 - 24 * pull)
    f.spine(p, down=16 - 20 * pull)
    f.face(p, down=6)
    f.hand(p, 'R', (x, 0.050, z), pole=(-0.5, 1.0, -0.3))
    f.hand(p, 'L', (x, -0.050, z), pole=(-0.5, 1.0, -0.3))


def _paddle(f, p, t, q):
    """`q`: 1 on the right side of the boat, -1 on the left."""
    near, over = ('R', 'L') if q > 0 else ('L', 'R')
    draw = ease(t, 0.08, 0.54)
    air = ease(t, 0.60, 0.98)
    x = 0.260 - 0.250 * draw + 0.250 * air
    up = 0.090 * math.sin(math.pi * min(1.0, max(0.0, (t - 0.56) / 0.44)))
    f.kneel(p, z=0.230, down=6 + 12 * (1 - draw + air))
    f.spine(p, down=12, right=8 * q * (draw - air), over=6 * q)
    f.face(p, down=8)
    m = turning(down=74 - 40 * (draw - air) + 8, right=4 * q)
    at = np.array([x, 0.165 * q, 0.330 + up])
    f.hold(p, near, at, m, pole=(-0.5, 1.0, 0.1))
    f.hand(p, over, at - m @ (0.215, 0.030 * q, 0), pole=(0.2, 0.9, -0.5))


@act('paddle', moments=12, ms=1700)
def paddle(f, p, t):
    """On the knees at the side, the face to the bow: the short paddle is set in far before and drawn along the hull, on the right."""
    _paddle(f, p, t, 1)


@act('paddle-left', moments=12, ms=1700)
def paddle_left(f, p, t):
    """The same on the left side of the boat."""
    _paddle(f, p, t, -1)


@act('pole', moments=14, ms=3400)
def pole(f, p, t):
    """Standing in the boat: the pole is set to the bottom, pushed down hand after hand, and drawn up again."""
    push = ease(t, 0.10, 0.60) * (1 - ease(t, 0.66, 0.98))
    f.hips(p, x=-0.030 + 0.035 * push, z=f.p['root'][2] - 0.020 - 0.030 * push, down=4 + 16 * push, right=8)
    f.spine(p, down=6 + 14 * push, right=8)
    f.feet(p, r=(-0.080, 0.014, 22, 0.12), l=(0.080, 0.010, 8, 0.10))
    f.face(p, down=6)
    a = 90 + 14 * push
    m = turning(down=a)
    z = 0.830 - 0.330 * push
    f.hold(p, 'R', (0.150 + 0.030 * push, 0.150, z), m, pole=(-0.4, 1.0, -0.2))
    f.hold(p, 'L', (0.165 + 0.020 * push, 0.120, z - 0.190 + 0.060 * push), m, pole=(0.1, 1.0, -0.6))


@act('steer', moments=8, ms=5000)
def steer(f, p, t):
    """In the stern with the long steering oar, the face to the bow: its loom lies before the chest, the blade trails in the water behind him, at the right."""
    s = math.sin(math.tau * t)
    f.hips(p, y=0.012 * s, z=f.p['root'][2] - 0.012, down=3, right=8)
    f.spine(p, down=5, right=6 + 4 * s)
    f.feet(p, r=(-0.055, 0.018, 24, 0.10), l=(0.055, 0.014, 6, 0.08))
    f.face(p, down=2, right=8 * math.sin(math.tau * (t + 0.2)))
    m = turning(down=38, right=180 - 13 + 3 * s)                    # +x of the oar is its blade: astern, down, and a little out over the side
    at = np.array([0.035, 0.150 + 0.012 * s, 0.640])
    f.hold(p, 'R', at, m, pole=(-0.7, 0.9, -0.2))
    f.hand(p, 'L', at - m @ (0.200, 0.0, 0), pole=(-0.2, 1.0, -0.6))


@act('split', moments=10, ms=2200)
def split(f, p, t):
    """On the heels at the sloping board, the knife goes along the fish."""
    k = ease(t, 0.10, 0.44) * (1 - ease(t, 0.60, 0.90))
    f.squat(p, x=-0.060, z=0.170, down=22)
    f.spine(p, down=28)
    f.face(p, down=36)
    f.hand(p, 'L', (0.300, -0.060, 0.170), pole=(-0.3, 1.0, 0.0))
    f.hand(p, 'R', (0.330 - 0.110 * k, 0.040 - 0.030 * k, 0.185 + 0.03 * (1 - k)), pole=(-0.3, 1.0, 0.0))
