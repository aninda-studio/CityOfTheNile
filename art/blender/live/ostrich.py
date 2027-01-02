# SPDX-License-Identifier: GPL-3.0-or-later
"""The ostrich of the desert edge, 2 m high: the cock black with white plumes in wings and tail, the hen grey-brown; neck and legs bare.
(docs/research/life/animals-wild.md, "ostrich".)
"""
import math

import numpy as np

from .bird import Bird
from .gaits import wave
from .kit import body


class Ratite(Bird):
    def feeding(self, p, down, *more, **told):
        """So tall a bird bends its legs and tips over to reach the ground."""
        p.move(z=-0.050 * down * self.h)
        super().feeding(p, down, *more, **told)


OSTRICH = Ratite('ostrich', 2.05, joints=dict(
    root=(-0.01, 0.555), hip=(0.010, 0.480), ankle=(-0.060, 0.235), toes=(0.0, 0.024), claw=(0.085, 0.0),
    neck=(0.130, 0.590), mid=(0.205, 0.695), nape=(0.205, 0.870), head=(0.225, 1.000), beak=(0.250, 1.000), tip=(0.318, 0.980), tail=(-0.160, 0.570), rump=(-0.26, 0.55), wing=(0.07, 0.60)),
    wide=0.050, ways=dict(walk=0.78, run=1.75, lift=0.13, bob=0.12, waddle=1.6, folds=62.0, dip=32.0))
OSTRICH.module = __name__
OSTRICH.acts('stand alert walk run peck preen drink')
OSTRICH.rig.acts['graze'] = OSTRICH.rig.acts['peck']


@OSTRICH.rig.act('lie', moments=4, ms=5200)
def lie(p, t):
    """Squatting on its shanks, the neck upright."""
    f, h = OSTRICH, OSTRICH.h
    p.move(z=(-0.340 + 0.004 * wave(t)) * h)
    for s, q in (('R', 1), ('L', -1)):
        p.reach('shin' + s, 'leg' + s, f.rig['toes' + s], np.array([0.010, q * (f.wide + 0.02), 0.026]) * h, (-1, 0.15 * q, -0.25)).level('toes' + s, down=2)
    x, z = f.rest()
    f.head(p, x - 0.02, z - 0.36, 3, right=18 * math.sin(math.tau * t))


OSTRICH.rig.acts['sleep'] = OSTRICH.rig.acts['lie']


@body(OSTRICH.rig, 'ostrich', near=620, far=170)
def ostrich(b):
    f, h, at = OSTRICH, OSTRICH.h, OSTRICH.at
    b.layers[0].update(cell=0.0085, soft=0.030 * h)
    b.cone('root', at((0.085, 0.585)), at((-0.06, 0.575)), 0.108 * h, 0.128 * h, flat=0.88)
    b.cone('root', at((-0.06, 0.575)), at((-0.20, 0.565)), 0.126 * h, 0.066 * h, flat=0.86)
    b.cone('neck', at((0.10, 0.585)), at('mid', x=-0.012, z=-0.012), 0.070 * h, 0.034 * h, part=1)
    b.cone('mid', at('mid', x=-0.008), at('nape', x=0.0), 0.030 * h, 0.0195 * h, part=1, fine=1.6)
    b.cone('nape', at('nape'), at('head', x=-0.004), 0.0195 * h, 0.0185 * h, part=1, fine=1.6)
    b.cone('head', at('head', x=-0.010, z=0.004), at('beak', x=-0.004), 0.030 * h, 0.022 * h, part=1, fine=2, flat=0.9)
    f.bill(b, 0.0185, part=2, sag=0.004)
    # the bare strong thighs, and shanks as thin as a stick
    f.legs(b, thick=0.0150, thigh=0.066, feather=2, toes=1)
    # wings: soft plumes that hang over the sides, pale at the ends
    b.cone('wingR', at((0.085, 0.620), 0.095), at((-0.13, 0.600), 0.112), 0.058 * h, 0.062 * h, flat=0.45, soft=0.012 * h)
    for x, z, long in ((-0.06, 0.560, 0.10), (-0.12, 0.570, 0.12), (-0.18, 0.590, 0.11)):
        a = at((x, z), 0.118)
        b.tube('wingR', [a, a + np.array([-0.050, 0.014, -0.030]) * h, a + np.array([-0.050 - long * 0.5, 0.006, -0.040 - long * 0.5]) * h], [0.030 * h, 0.036 * h, 0.0], part=3, sides=4, both=True, wind=[0.1, 0.4, 0.9],
               flat=((0, 1, 0), 0.4))
    for y in (0.0, 0.042, -0.042):
        a = at((-0.205, 0.590), y)
        b.tube('tail', [a, a + np.array([-0.055, y * 0.3, 0.020]) * h, a + np.array([-0.115, y * 0.6, -0.045]) * h], [0.036 * h, 0.044 * h, 0.0], part=3, sides=4, wind=[0.1, 0.4, 0.8])


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # body, neck and head, bill and legs, plumes
    'ostrich': [dict(name='cock', colours=['#26211f', '#a58a7c', '#9b7d6c', '#ddd6c8'], pied=0, common=0.4, missions=ALWAYS),
                dict(name='hen', colours=['#766755', '#9c8674', '#8d7665', '#b3a58e'], pied=0, common=0.6, missions=ALWAYS)],
}
