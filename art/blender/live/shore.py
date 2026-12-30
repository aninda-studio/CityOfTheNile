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


def shaft(down, lean=0.0, q=1, right=0.0):
    """The turning of a hand that holds a long shaft (paddle, pole, steering oar, spear) with its working end at -x: the thumb points up the shaft and
    the wrist comes from behind it. `down`: where that end points, 90 straight down, less ahead, more astern; `lean`: how far it leans out over the
    side `q` (1 right, -1 left)."""
    return turning(right=right) @ turning(over=-lean * q) @ turning(down=down + 180)


@act('spear', moments=14, ms=4600)
def spear(f, p, t):
    """The legs apart, both hands on the long spear: its two prongs hang still above the water while the eye follows the fish; then the thrust, steeply
    down before him, and it is drawn out again (docs/research/life/work-steps.md 4)."""
    aim = ease(t, 0.02, 0.24) * (1 - ease(t, 0.70, 0.76))
    go = ease(t, 0.68, 0.75) * (1 - ease(t, 0.84, 1.0))
    f.hips(p, x=-0.020 * aim + 0.010 * go, z=f.p['root'][2] - 0.040 - 0.030 * go, down=8 + 16 * go, right=10 * aim - 6 * go)
    f.spine(p, down=12 + 14 * go, right=12 * aim - 8 * go)
    f.feet(p, r=(-0.110, 0.016, 28, 0.14), l=(0.080, 0.012, 8, 0.10))
    f.face(p, down=30)
    m = shaft(down=52 + 6 * go)
    at = np.array([0.030 - 0.060 * aim + 0.150 * go, 0.115 - 0.040 * go, 0.760 + 0.110 * aim - 0.170 * go])
    f.hold(p, 'R', at, m, pole=(-0.5, 1.0, 0.1))
    f.hand(p, 'L', at - m @ (0.300, 0.0, 0.0), pole=(0.0, 1.0, -0.6))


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
    """`q`: 1 on the right side of the boat, -1 on the left. He kneels close to the rail, and the shaft stands outside of it: the near fist just above the
    rail, the far one on top of the shaft before his face. The blade goes in ahead of him, is drawn along the side until it is behind his hip, comes out
    and swings forward over the water. The boats leave him so much room to the rail that nothing touches it (`KNEELS`, boats.py)."""
    near, over = ('R', 'L') if q > 0 else ('L', 'R')
    pull = ease(t, 0.06, 0.50) * (1 - ease(t, 0.60, 0.98))
    air = math.sin(math.pi * min(1.0, max(0.0, (t - 0.52) / 0.48)))
    f.kneel(p, x=0.010, z=0.230, down=6 + 12 * (1 - pull))
    f.spine(p, down=8 + 16 * (1 - pull), right=q * (16 * pull - 10), over=4 * q)
    f.face(p, down=6)
    m = shaft(down=62 + 52 * pull, lean=11 + 46 * air, q=q)
    at = np.array([0.310 - 0.270 * pull, q * (0.240 + 0.010 * air), 0.235 + 0.085 * air])
    f.hold(p, near, at, m, pole=(-0.5, 1.0, 0.1))
    f.hand(p, over, at + m @ (0.270, 0.0, 0.0), pole=(0.2, 0.9, -0.5))


@act('paddle', moments=12, ms=1700)
def paddle(f, p, t):
    """On the knees at the side, the face to the bow: the short paddle is set in far before and drawn along the hull, on the right."""
    _paddle(f, p, t, 1)


@act('paddle-left', moments=12, ms=1700)
def paddle_left(f, p, t):
    """The same on the left side of the boat."""
    _paddle(f, p, t, -1)


def _pole(f, p, push, high=0.840):
    """With both hands on the pole at his right, outside of the boat; `push`: how far he has pressed it down and away."""
    f.hips(p, x=-0.030 + 0.045 * push, y=0.012, z=f.p['root'][2] - 0.020 - 0.035 * push, down=4 + 14 * push, right=8, over=3)
    f.spine(p, down=5 + 14 * push, right=12, over=5)
    f.feet(p, r=(-0.080, 0.014, 22, 0.12), l=(0.080, 0.010, 8, 0.10))
    f.face(p, down=10, right=12)
    m = shaft(down=86 + 16 * push, lean=13)
    at = np.array([0.120 + 0.040 * push, 0.205, high - 0.300 * push])
    f.hold(p, 'R', at, m, pole=(-0.4, 1.0, -0.1))
    f.hand(p, 'L', at + m @ (0.150, 0.0, 0.0), pole=(0.1, 1.0, -0.6))


@act('pole', moments=14, ms=3400)
def pole(f, p, t):
    """Standing in the boat: the pole is set to the bottom over the side, pushed down and away, and drawn up again."""
    _pole(f, p, ease(t, 0.10, 0.60) * (1 - ease(t, 0.66, 0.98)))


@act('pole-still', moments=6, ms=5200)
def pole_still(f, p, t):
    """The pole stands on the bottom beside the boat and holds her where she is; he gives way a little with her."""
    _pole(f, p, 0.20 + 0.06 * math.sin(math.tau * t))


@act('sound', moments=16, ms=9000)
def sound(f, p, t):
    """The man in the bow: he holds the long pole slanting ahead over the water, lets it sink until it stands on the bottom beside the ship, looks after it,
    draws it up, and shows the way with a stretched arm (docs/research/life/ranks.md 2.7, "Ship's captain")."""
    dip = ease(t, 0.08, 0.24) * (1 - ease(t, 0.36, 0.52))
    show = ease(t, 0.58, 0.68) * (1 - ease(t, 0.86, 0.98))
    f.hips(p, y=0.010 * dip, z=f.p['root'][2] - 0.014 - 0.020 * dip, down=2 + 9 * dip, right=6 * dip - 4 * show, over=3 * dip)
    f.spine(p, down=3 + 14 * dip, right=10 * dip - 6 * show, over=5 * dip)
    f.feet(p, r=(-0.050, 0.014, 22, 0.10), l=(0.060, 0.010, 6, 0.08))
    f.face(p, down=24 * dip + 2, right=14 * dip - 6 * show)
    m = shaft(down=36 + 52 * dip, lean=12 * dip)
    at = np.array([0.130 + 0.010 * dip, 0.205, 0.760 - 0.130 * dip])
    f.hold(p, 'R', at, m, pole=(-0.4, 1.0, -0.1))
    held, shown = at + m @ (0.160, 0.0, 0.0), np.array([0.345, -0.140, 0.815])
    f.hand(p, 'L', held + (shown - held) * show, pole=(0.0, 1.0, -0.6))


# Where the fists are of those who hold a thing that hangs in the rigging or on a post: shares of a man's height before him, beside him, above the deck.
# The ships go by the same numbers: their tillers and the ropes of the yard end in these hands (boats.py).
HELM, HELMS, ROPES = (0.300, 0.250, 0.430), (0.285, 0.235, 0.480), (0.270, 0.150, 0.700)


@act('helm', moments=8, ms=6000)
def helm(f, p, t):
    """On the heels under the great oar that lies on its post: the right hand on the tiller that hangs down from it, the left on the knee, the eye ahead
    (docs/research/visual/town-boats.md, "m7")."""
    s = math.sin(math.tau * t)
    f.squat(p, down=12)
    f.spine(p, down=6 + s, right=7 + 2 * s)
    f.face(p, down=-2, right=9 * math.sin(math.tau * (t + 0.2)) - 4)
    f.hand(p, 'R', (HELM[0], HELM[1] + 0.006 * s, HELM[2]), pole=(-0.3, 1.0, -0.5))
    f.hand(p, 'L', (0.225, -0.075, 0.235), pole=(-0.3, 1.0, -0.2))


@act('helms', moments=8, ms=6000)
def helms(f, p, t):
    """On the heels between two such oars, one on each side of the stern: a tiller in each hand."""
    s = math.sin(math.tau * t)
    f.squat(p, down=10)
    f.spine(p, down=6, right=4 * s)
    f.face(p, down=-2, right=8 * math.sin(math.tau * (t + 0.2)))
    for side, q in (('R', 1), ('L', -1)):
        f.hand(p, side, (HELMS[0] - 0.006 * q * s, q * HELMS[1] + 0.006 * s, HELMS[2]), pole=(-0.3, 1.0, -0.5))


@act('braces', moments=8, ms=5600)
def braces(f, p, t):
    """On the roof of the deck house, in each hand the rope from one end of the upper yard: with them he holds the sail to the wind."""
    s = math.sin(math.tau * t)
    f.hips(p, x=-0.030, y=0.008 * s, z=f.p['root'][2] - 0.020, down=-2, right=3 * s)
    f.spine(p, down=4, right=4 * s)
    f.feet(p, r=(-0.060, 0.024, 22, 0.10), l=(0.045, 0.022, 8, 0.08))
    f.face(p, down=-14, right=6 * math.sin(math.tau * (t + 0.3)))
    for side, q in (('R', 1), ('L', -1)):
        f.hand(p, side, (ROPES[0] - 0.012 * q * s, q * ROPES[1], ROPES[2] - 0.008 * q * s), pole=(-0.5, 1.0, -0.4))


STEEP, ASIDE = 42, 25                                               # how a steering oar lies: degrees below level, and out from the line astern


def _steer(f, p, t, q):
    """`q`: 1 with the oar at his right, -1 at his left. The loom lies before his chest; the shaft goes over the rail beside him, down and astern, and
    its blade stands on edge in the water."""
    near, over = ('R', 'L') if q > 0 else ('L', 'R')
    s = math.sin(math.tau * t)
    f.hips(p, y=0.012 * s * q, z=f.p['root'][2] - 0.012, down=3, right=10 * q)
    f.spine(p, down=6, right=(10 + 4 * s) * q)
    near_foot, far_foot = (-0.055, 0.018, 24, 0.10), (0.055, 0.014, 6, 0.08)
    f.feet(p, r=near_foot if q > 0 else far_foot, l=far_foot if q > 0 else near_foot)
    f.face(p, down=2, right=8 * math.sin(math.tau * (t + 0.2)))
    m = shaft(down=180 - STEEP, right=(-ASIDE + 3 * s) * q)
    at = np.array([0.045, q * (0.165 + 0.012 * s), 0.680])
    f.hold(p, near, at, m, pole=(-0.7, 0.9, -0.2))
    f.hand(p, over, at + m @ (0.200, 0.0, 0.0), pole=(-0.2, 1.0, -0.6))


@act('steer', moments=8, ms=5000)
def steer(f, p, t):
    """In the stern with the long steering oar, the face to the bow, the oar at his right."""
    _steer(f, p, t, 1)


@act('steer-left', moments=8, ms=5000)
def steer_left(f, p, t):
    """The same with the oar at his left: two men steer a middling ship, one on each side."""
    _steer(f, p, t, -1)


@act('split', moments=10, ms=2200)
def split(f, p, t):
    """On the heels at the sloping board, the knife goes along the fish."""
    k = ease(t, 0.10, 0.44) * (1 - ease(t, 0.60, 0.90))
    f.squat(p, x=-0.060, z=0.170, down=22)
    f.spine(p, down=28)
    f.face(p, down=36)
    f.hand(p, 'L', (0.300, -0.060, 0.170), pole=(-0.3, 1.0, 0.0))
    f.hand(p, 'R', (0.330 - 0.110 * k, 0.040 - 0.030 * k, 0.185 + 0.03 * (1 - k)), pole=(-0.3, 1.0, 0.0))
