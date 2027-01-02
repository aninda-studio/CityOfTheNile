# SPDX-License-Identifier: GPL-3.0-or-later
"""Bread, beer, thread, cloth and washing. Postures: docs/research/visual/people-animals.md, part 2 ("breadBeer", "spinWeave").
"""
import math

import numpy as np

from .folk import act
from .gaits import bump, ease
from .pose import turning


@act('grind', moments=10, ms=1500)
def grind(f, p, t):
    """m1 to m6: kneeling at the saddle-shaped stone on the ground, the hand stone pushed away with the weight of the back and drawn home."""
    s = -math.cos(math.tau * t)                                   # -1 near, 1 far
    f.kneel(p, x=0.022 * s, z=0.236 + 0.022 * s, down=28 + 9 * s)
    f.spine(p, down=24 + 4 * s)
    f.face(p, down=38)
    x, z = 0.375 + 0.095 * s, 0.112 - 0.022 * s
    f.hand(p, 'R', (x, 0.048, z), pole=(-0.4, 1.0, 0.1))
    f.hand(p, 'L', (x, -0.048, z), pole=(-0.4, 1.0, 0.1))


@act('quern', moments=10, ms=1500)
def quern(f, p, t):
    """m7 and m8: standing bent at the stone on its bench between knee and thigh."""
    s = -math.cos(math.tau * t)
    f.hips(p, x=-0.050 + 0.018 * s, z=f.p['root'][2] - 0.022, down=32 + 6 * s)
    f.spine(p, down=20 + 4 * s)
    f.feet(p, r=(-0.080, 0.012, 10, 0.05), l=(0.030, 0.012, 10, 0.08))
    f.face(p, down=34)
    x, z = 0.350 + 0.080 * s, 0.392 - 0.018 * s
    f.hand(p, 'R', (x, 0.046, z), pole=(-0.4, 1.0, 0.0))
    f.hand(p, 'L', (x, -0.046, z), pole=(-0.4, 1.0, 0.0))


@act('pound', moments=10, ms=1250)
def pound(f, p, t):
    """The long pestle goes up in both hands and falls into the mortar."""
    up = ease(t, 0.0, 0.50) * (1 - ease(t, 0.54, 0.74))
    f.hips(p, x=-0.030, z=f.p['root'][2] - 0.030 + 0.018 * up, down=12 - 8 * up)
    f.spine(p, down=15 - 12 * up)
    f.feet(p, r=(-0.055, 0.020, 14, 0.10), l=(0.055, 0.018, 12, 0.10))
    f.face(p, down=26 - 8 * up)
    m = turning(down=-90)
    z = 0.590 + 0.170 * up
    f.hold(p, 'R', (0.255, 0.006, z + 0.085), m, pole=(-0.4, 1.0, -0.4))
    f.hold(p, 'L', (0.255, -0.006, z), m, pole=(-0.4, 1.0, -0.4))


@act('knead', moments=10, ms=1300)
def knead(f, p, t):
    """Down on the knees at the dough: one fist after the other, with the weight of the shoulders."""
    s = math.sin(math.tau * t)
    f.kneel(p, x=0.004, z=0.224 + 0.006 * abs(s), down=24)
    f.spine(p, down=26, right=4 * s, over=2 * s)
    f.face(p, down=38)
    f.hand(p, 'R', (0.330, 0.050, 0.150 - 0.030 * max(0.0, s) + 0.030 * max(0.0, -s)), pole=(-0.4, 1.0, 0.1))
    f.hand(p, 'L', (0.330, -0.050, 0.150 - 0.030 * max(0.0, -s) + 0.030 * max(0.0, s)), pole=(-0.4, 1.0, 0.1))


@act('bake', moments=10, ms=3200)
def bake(f, p, t):
    """On the heels before the fire: the right hand pokes and turns, the left keeps the glow from the face."""
    k = 0.5 - 0.5 * math.cos(2 * math.tau * t)
    f.squat(p, x=-0.070, z=0.168, down=18)
    f.spine(p, down=22 + 3 * k, right=5)
    f.face(p, down=16, right=16)
    face = p.at('head', (f.p['head'] + (0.140, -0.040, 0.066)) * f.h) / f.h
    f.hand(p, 'L', face, pole=(-0.1, 1.0, -0.7))
    f.hold(p, 'R', (0.265 + 0.060 * k, 0.085, 0.185), turning(down=16, right=-10), pole=(-0.4, 1.0, 0.0))


@act('stir', moments=10, ms=2400)
def stir(f, p, t):
    """Over the big jar or the dye pot: a stick goes round in both hands."""
    s, c = math.sin(math.tau * t), math.cos(math.tau * t)
    f.hips(p, x=-0.045, z=f.p['root'][2] - 0.026, down=24)
    f.spine(p, down=20, right=4 * s)
    f.feet(p, r=(-0.050, 0.022, 14, 0.10), l=(0.060, 0.018, 12, 0.10))
    f.face(p, down=34)
    at = np.array([0.290 + 0.045 * c, 0.045 * s, 0.560])
    m = turning(down=-90 + 9 * c, right=0, over=9 * s)
    f.hold(p, 'R', at + (0, 0.004, 0.075), m, pole=(-0.4, 1.0, -0.3))
    f.hold(p, 'L', at - (0, 0.004, 0), m, pole=(-0.4, 1.0, -0.3))


@act('stir-vat', moments=12, ms=3000)
def stir_vat(f, p, t):
    """Beside a hot vat that is sunk in a bank of mud: from the edge of the bank the end of a long pole goes round in the mash."""
    s, c = math.sin(math.tau * t), math.cos(math.tau * t)
    f.hips(p, x=-0.022 + 0.020 * c, z=f.p['root'][2] - 0.030, down=14 + 4 * c)
    f.spine(p, down=13 + 4 * c, right=7 * s)
    f.feet(p, r=(-0.120, 0.030, 20, 0.14), l=(0.095, 0.020, 10, 0.10))
    f.face(p, down=27)
    tip = np.array([0.815 + 0.085 * c, 0.085 * s, 0.225])
    grip = np.array([0.185 + 0.040 * c, 0.035 * s, 0.640 - 0.012 * c])
    way = (tip - grip) / np.linalg.norm(tip - grip)
    m = turning(down=-math.degrees(math.asin(way[2])), right=math.degrees(math.atan2(way[1], way[0])))
    f.hold(p, 'R', grip + (0, 0.004, 0), m, pole=(-0.5, 1.0, -0.3))
    f.hold(p, 'L', grip + way * 0.140 - (0, 0.004, 0), m, pole=(-0.3, 1.0, -0.5))


@act('spin', moments=12, ms=2600)
def spin(f, p, t):
    """Upright: the thread runs through the raised left hand, the right rolls the spindle down the thigh and lets it drop and turn."""
    roll = ease(t, 0.02, 0.20) * (1 - ease(t, 0.30, 0.52))
    s = math.sin(math.tau * t)
    f.hips(p, y=0.006, z=f.p['root'][2] - 0.008, down=1, over=-1.5)
    f.spine(p, down=4 + 3 * roll, over=1.5)
    f.feet(p, r=(-0.005, 0.0, 8, 0.0), l=(0.045, 0.008, 12, 0.10))
    f.face(p, down=14, right=8)
    f.hand(p, 'L', (0.170, -0.030, 0.900 + 0.020 * s), pole=(-0.1, 1.0, -0.8))
    f.hand(p, 'R', (0.125 - 0.050 * roll, 0.110, 0.600 - 0.115 * roll), pole=(-0.7, 0.9, -0.1))


@act('weave', moments=12, ms=2800)
def weave(f, p, t):
    """At the loom that is pegged to the ground, down on the heels: the thread is passed across and beaten home."""
    beat = bump(t, 0.62, 0.07) + bump(t, 0.78, 0.07)
    s = math.sin(math.tau * t)
    f.squat(p, x=-0.040, z=0.170, down=26, wide=0.030)
    f.spine(p, down=34, right=5 * s)
    f.face(p, down=44)
    f.hand(p, 'R', (0.355 - 0.050 * beat, 0.070 + 0.045 * s, 0.070), pole=(-0.3, 1.0, 0.1))
    f.hand(p, 'L', (0.355 - 0.050 * beat, -0.070 + 0.045 * s, 0.070), pole=(-0.3, 1.0, 0.1))


@act('loom', moments=12, ms=2600)
def loom(f, p, t):
    """m8: seated before the upright loom, the thread passed across at the height of the breast."""
    beat = bump(t, 0.62, 0.07) + bump(t, 0.78, 0.07)
    s = math.sin(math.tau * t)
    f.stool(p, z=0.215, ahead=0.200)
    f.spine(p, down=10, right=5 * s)
    f.face(p, down=8)
    f.hand(p, 'R', (0.295, 0.080 + 0.050 * s, 0.470 - 0.045 * beat), pole=(-0.3, 1.0, -0.5))
    f.hand(p, 'L', (0.295, -0.080 + 0.050 * s, 0.470 - 0.045 * beat), pole=(-0.3, 1.0, -0.5))


@act('wash', moments=10, ms=1500)
def wash(f, p, t):
    """Men's work at the bank: bent over a stone, the linen beaten and rubbed in both hands."""
    up = ease(t, 0.0, 0.44) * (1 - ease(t, 0.52, 0.70))
    f.hips(p, x=-0.060, z=f.p['root'][2] - 0.045, down=42 - 12 * up)
    f.spine(p, down=26 - 8 * up)
    f.feet(p, r=(-0.050, 0.030, 16, 0.12), l=(0.060, 0.026, 14, 0.12))
    f.face(p, down=36)
    f.both(p, (0.290 - 0.020 * up, 0.0, 0.250 + 0.290 * up), apart=0.040, pole=(-0.4, 1.0, 0.0))


@act('milk', moments=8, ms=1100)
def milk(f, p, t):
    """On the heels at the flank of a cow or a goat, the two hands by turns."""
    s = math.sin(math.tau * t)
    f.squat(p, x=-0.050, z=0.170, down=18)
    f.spine(p, down=18)
    f.face(p, down=20, right=10)
    f.hand(p, 'R', (0.290, 0.030, 0.300 + 0.024 * s), pole=(-0.3, 1.0, -0.2))
    f.hand(p, 'L', (0.290, -0.030, 0.300 - 0.024 * s), pole=(-0.3, 1.0, -0.2))


@act('feed-low', moments=10, ms=2800)
def feed_low(f, p, t):
    """On the heels before an ox that lies, or a goose: a lump of dough is held to its mouth and pushed in."""
    a = ease(t, 0.06, 0.30) * (1 - ease(t, 0.56, 0.86))
    f.squat(p, x=-0.050, z=0.172, down=18 + 5 * a)
    f.spine(p, down=20 + 5 * a, right=4 * a)
    f.face(p, down=20)
    f.hand(p, 'L', (0.215, -0.070, 0.225), pole=(-0.4, 1.0, 0.0))
    f.hand(p, 'R', (0.240 + 0.110 * a, 0.045 - 0.020 * a, 0.230 + 0.080 * a), pole=(-0.3, 1.0, -0.1))


@act('feed', moments=10, ms=2400)
def feed(f, p, t):
    """Grain strewn from a bowl on the left arm for geese and ducks."""
    a = ease(t, 0.10, 0.34) * (1 - ease(t, 0.50, 0.86))
    f.hips(p, x=-0.020, z=f.p['root'][2] - 0.014, down=8 + 4 * a)
    f.spine(p, down=10, right=8 * a)
    f.feet(p, r=(-0.020, 0.006, 12, 0.05), l=(0.050, 0.010, 14, 0.12))
    f.face(p, down=24)
    f.hand(p, 'L', f.on(p, 'waist', 0.140, -0.080, 0.610), pole=(-0.5, 0.9, -0.3))
    f.hand(p, 'R', (0.170 + 0.140 * a, -0.030 + 0.200 * a, 0.610 - 0.050 * a), pole=(-0.5, 1.0, -0.4))
