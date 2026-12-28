# SPDX-License-Identifier: GPL-3.0-or-later
"""What a tied beast wears and is tied to: a broad collar of rope, and from it a rope straight down to a peg in the ground, as the tame oryx of the
great yards stand in the tombs of the Old Kingdom (docs/research/life/animals-kept.md, "oryx, ibex, gazelle"). Donkeys and cattle are tied so
too: that they were tied is known, the peg under the collar is taken over from the oryx [guess].

A thing of its own for each skeleton, held by whoever is tied as a man holds his staff. The rope hangs from the neck and ends at the right fore
foot, which stays where it is as long as the beast does. The peg is driven deep: no more than a stub shows, which looks the same when the foot is
folded under.
"""
import math

import numpy as np

from .antelopes import SLIM
from .farm import ASS, OX
from .flock import SMALL
from .kit import body

ROPE, CORD, PEG = '#a8905f', '#93794f', '#6a4f35'


def tether(b, f, deep, wide, along=0.44, broad=0.045, aside=0.02):
    """`deep`, `wide`: half the neck there, as shares of the height; `along`: how far up the neck; `broad`: half the collar's breadth."""
    h = f.h
    a, c = np.array(f.j['neck']), np.array(f.j['nape'])
    way = (c - a) / np.linalg.norm(c - a)
    m, up = a + (c - a) * along, np.array([-way[1], way[0]])
    ring = [f.at(m + up * deep * math.cos(w), y=wide * math.sin(w)) for w in (math.tau * k / 8 for k in range(9))]
    b.tube('neck', ring, [0.016 * h] * 9, part=ROPE, sides=4, flat=((way[0], 0, way[1]), broad / 0.016), tip=False)
    low = m - up * deep
    foot = f.at((low[0] + 0.03, 0.0), y=f.w['fore'] + aside)
    top = f.at(low)
    peg = foot + np.array([0.0, 0.0, 0.030 * h])
    b.tube(['neck', ('neck', 'hoofR', 0.5), 'hoofR'], [top, (top + peg) / 2 + np.array([0.012 * h, 0, -0.01 * h]), peg], [0.0085 * h] * 3, part=CORD, sides=3, tip=False)
    b.tube('hoofR', [foot, foot + np.array([0.004 * h, 0, 0.045 * h])], [0.018 * h, 0.021 * h], part=PEG, sides=5, tip=False)


@body(OX.rig, 'tether-ox', near=110, far=80, kind='tool')
def tether_ox(b):
    tether(b, OX, 0.150, 0.088)


@body(ASS.rig, 'tether-donkey', near=110, far=80, kind='tool')
def tether_donkey(b):
    tether(b, ASS, 0.146, 0.078)


@body(SLIM.rig, 'tether-oryx', near=110, far=80, kind='tool')
def tether_oryx(b):
    tether(b, SLIM, 0.126, 0.084)


@body(SMALL.rig, 'tether-ibex', near=110, far=80, kind='tool')
def tether_ibex(b):
    tether(b, SMALL, 0.124, 0.080)
