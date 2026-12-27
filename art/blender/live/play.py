# SPDX-License-Identifier: GPL-3.0-or-later
"""What children do all day when nobody needs them. The games on the walls of the tombs, c. 2300 and c. 2050 BC: juggling balls, jumping over
stretched hands and feet, tug of war, throwing sticks at a mark: docs/research/visual/people-animals.md, "children".
"""
import math

import numpy as np

from .folk import act
from .gaits import bump, ease


@act('juggle', moments=10, ms=900)
def juggle(f, p, t):
    """Two or three balls of rag and reed, from hand to hand."""
    s = math.sin(math.tau * t)
    f.hips(p, z=f.p['root'][2] - 0.012 - 0.005 * abs(s), down=-2)
    f.spine(p, down=-1)
    f.feet(p, r=(-0.010, 0.012, 12, 0.05), l=(0.035, 0.012, 12, 0.05))
    f.face(p, down=-10)
    f.hand(p, 'R', (0.200, 0.080, f.p['waist'][2] + 0.060 + 0.055 * s), pole=(-0.5, 1.0, -0.6))
    f.hand(p, 'L', (0.200, -0.080, f.p['waist'][2] + 0.060 - 0.055 * s), pole=(-0.5, 1.0, -0.6))


@act('jump', moments=12, ms=1100)
def jump(f, p, t):
    """On the spot, both feet: down in the knees, off, and down again."""
    down = ease(t, 0.0, 0.26) * (1 - ease(t, 0.26, 0.40)) + ease(t, 0.72, 0.84) * (1 - ease(t, 0.86, 1.0))
    u = min(1.0, max(0.0, (t - 0.36) / 0.38))
    air = 4 * u * (1 - u)
    f.hips(p, z=f.p['root'][2] - 0.010 - 0.085 * down + 0.150 * air, x=-0.035 * down, down=20 * down)
    f.spine(p, down=18 * down - 4 * air)
    for side in 'RL':
        f.foot(p, side, x=0.0, z=0.150 * air + 0.035 * air, tip=34 * min(1.0, 3 * air), out=8, knee=0.08)
    for side in 'RL':
        f.arm(p, side, fwd=-26 * down + 74 * air, out=12 + 16 * air, bend=34 + 26 * down)
    f.face(p, down=8 * down)


@act('toss', moments=12, ms=2600)
def toss(f, p, t):
    """Down on the heels round a mark in the dust: a stone or a stick is thrown, and all bend forward to see."""
    back = ease(t, 0.06, 0.26) * (1 - ease(t, 0.32, 0.42))
    out = ease(t, 0.34, 0.44) * (1 - ease(t, 0.60, 0.86))
    f.squat(p, down=18 + 6 * out)
    f.spine(p, down=20 + 12 * out)
    f.face(p, down=26)
    f.hand(p, 'R', (0.230 - 0.070 * back + 0.130 * out, 0.090 + 0.030 * back, 0.200 + 0.130 * back - 0.050 * out), pole=(-0.4, 1.0, -0.2))
    f.hand(p, 'L', (0.225, -0.060, 0.225), pole=(-0.3, 1.0, -0.2))


@act('dig', moments=10, ms=1600)
def dig(f, p, t):
    """The smallest on the ground with mud and sand: both hands scrape, pat and scrape."""
    s = math.sin(math.tau * t)
    f.crossed(p)
    f.spine(p, down=34)
    f.face(p, down=40)
    f.hand(p, 'R', (0.270 - 0.040 * s, 0.055, 0.050 + 0.030 * max(0.0, s)), pole=(-0.3, 1.0, -0.1))
    f.hand(p, 'L', (0.270 + 0.040 * s, -0.055, 0.050 + 0.030 * max(0.0, -s)), pole=(-0.3, 1.0, -0.1))


@act('wave', moments=10, ms=1500)
def wave_(f, p, t):
    """An arm high over the head: to a boat, to a father who comes home from the field."""
    s = math.sin(math.tau * t)
    f.hips(p, z=f.p['root'][2] - 0.010, down=-1, over=2 * s)
    f.spine(p, down=-3, over=-3 * s)
    f.feet(p, r=(-0.010, 0.008, 12, 0.04), l=(0.040, 0.010, 14, 0.10))
    f.face(p, down=-4)
    shoulder = p.world('armR')[1] / f.h
    f.hand(p, 'R', shoulder + (0.060, 0.070 + 0.075 * s, 0.290), pole=(-0.1, 1.0, 0.0))
    f.arm(p, 'L', fwd=6, out=12, bend=26)
