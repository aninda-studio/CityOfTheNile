# SPDX-License-Identifier: GPL-3.0-or-later
"""The small ones: the Cape hare of the desert edge on a skeleton of its own; field rat, house mouse and long-eared hedgehog on the low skeleton of
the mongoose. (docs/research/life/animals-wild.md, "hare", "rat", "mouse", "hedgehog".)
"""
import math

import numpy as np

from . import gaits
from .cats import LOW
from .gaits import ease, wave
from .kit import body
from .paw import Paw

HARE = Paw('hare', 0.24, joints=dict(
    hip=(-0.52, 0.72), stifle=(-0.24, 0.46), hock=(-0.74, 0.26), heel=(-0.60, 0.055), toeB=(-0.38, 0.0),
    shoulder=(0.42, 0.62), elbow=(0.28, 0.46), wrist=(0.36, 0.19), ankle=(0.37, 0.060), toeF=(0.44, 0.0),
    croup=(-0.52, 0.99), waist=(-0.06, 0.80), neck=(0.42, 0.78), nape=(0.54, 0.96), poll=(0.64, 1.12), chin=(0.72, 1.00), nose=(0.98, 0.98),
    tail=[(-0.74, 0.80), (-0.84, 0.82), (-0.92, 0.80)]),
    wide=dict(hip=0.13, hind=0.15, shoulder=0.11, fore=0.09, ear=0.05),
    ways=dict(walk=1.8, trot=3.2, run=6.0, gallop=gaits.BOUND, lift=0.16, high=0.34, nod=3.0, sway=0.5, bounce=0.16, wrist=60, up=6.0, walking=4.0, graze=42, drink=40, lie=0.42, haunch=0.30,
              trail=9, tail=4.0, ear=0.8, prick=0.7))
HARE.module = __name__
HARE.acts('run graze crouch down up swim')


def squat(p, t, up=0.0):
    """A hare rests on its long hind feet, the back round, the fore paws together under the chest."""
    f, h = HARE, HARE.h
    p.move(z=(-0.30 + 0.10 * up) * h, x=0.03 * h)
    p.turn('root', down=-9 - 26 * up).turn('chest', down=10 - 12 * up - 0.8 * wave(t, 0, 3))
    for s, q in (('R', 1), ('L', -1)):
        hip = p.world('root')[1][0] / h
        p.reach('thigh' + s, 'shank' + s, f.rig['cannon' + s], np.array([hip - 0.17, q * 0.17, 0.05]) * h, (1, 0.4 * q, 0.4))
        p.level('cannon' + s, down=-52).level('foot' + s, down=-4)
        sx = p.world('arm' + s)[1][0] / h
        f.foot(p, 'hoof' + s, sx - f.j['shoulder'][0] - 0.02 + 0.02 * (s == 'R'), -q * 0.02, 0.0)


@HARE.rig.act('stand', moments=8, ms=5200)
def stand(p, t):
    squat(p, t)
    f = HARE
    f.carry(p, 6, 6 + 1.0 * wave(t, 0, 4), right=8 * math.sin(math.tau * t))
    for s, q in (('R', 1), ('L', -1)):
        p.turn('ear' + s, down=-14 + 10 * math.sin(math.tau * (t + 0.2 * q)), right=-q * 12)


@HARE.rig.act('alert', moments=5, ms=2600)
def alert(p, t):
    """Upright on the haunches, ears high."""
    squat(p, t, 1.0)
    f = HARE
    f.carry(p, 4, -3, right=9 * math.sin(math.tau * t))
    for s, q in (('R', 1), ('L', -1)):
        p.turn('ear' + s, down=18, right=-q * 25)


HARE.rig.acts['sit'] = HARE.rig.acts['stand']


@HARE.rig.act('walk', moments=12, ms=0, stride=1.5 * HARE.h)
def hop(p, t):
    """Going slowly it hops: both fore paws, one after the other, then the hind feet together."""
    f, h = HARE, HARE.h
    keep, f.ways = f.ways, f.ways | dict(run=1.5, bounce=0.07, high=0.16)
    f.do_run(p, t)
    f.ways = keep


@body(HARE.rig, 'hare', near=460, far=130)
def hare(b):
    f, h = HARE, HARE.h
    b.layers[0].update(cell=0.024 * h, soft=0.10 * h)
    f.flesh(b, chest=0.205, belly=0.222, rump=0.225, narrow=0.80, sag=0.0, back=-0.03, neck=(0.150, 0.125), thin=0.86, skull=0.135, muzzle=0.080, thigh=0.215, arm=0.085, bone=0.040, foot=0.052,
            jaw=0.046, wither=0.04, brow=0.92, hooks=0.0)
    f.ears(b, [(-0.02, 0.040, 0.060), (-0.10, 0.075, 0.210), (-0.17, 0.095, 0.360), (-0.21, 0.100, 0.500)], [0.036, 0.062, 0.056, 0.0], thick=0.55)
    a = f.at((-0.70, 0.83))
    b.tube('tail1', [a, a + np.array([-0.09, 0, 0.05]) * h, a + np.array([-0.16, 0, 0.09]) * h], [0.060 * h, 0.075 * h, 0.0], part=1, sides=5)
    b.paint(2, lambda p: (p[:, 2] < 0.50 * h) & (np.abs(p[:, 1]) < 0.10 * h) & (p[:, 0] < 0.40 * h))


def low(b, f, **flesh):
    h = f.h
    b.layers[0].update(cell=0.030 * h, soft=0.10 * h)
    f.flesh(b, **(dict(chest=0.235, belly=0.260, rump=0.240, narrow=0.92, sag=0.02, neck=(0.200, 0.165), thin=0.95, skull=0.160, muzzle=0.050, thigh=0.150, arm=0.095, bone=0.040, foot=0.055,
                       jaw=0.040, wither=0.05, brow=0.95, hooks=0.0) | flesh))


@body(LOW.rig, 'rat', near=260, far=80)
def rat(b):
    """The speckled rat of the fields; the mouse borrows its body."""
    f, h = LOW, LOW.h
    low(b, f)
    f.ears(b, [(0.03, 0.110, 0.070), (0.00, 0.165, 0.130), (0.02, 0.170, 0.190)], [0.050, 0.075, 0.0], part=1, thick=0.6)
    pts = [f.at((-0.98, 0.72))] + [f.at(q) for q in f.j['tail'][1:]]
    b.tube(['tail1', ('tail2', 'tail1', 0.5), ('tail3', 'tail2', 0.5), 'tail3'], pts, [k * h for k in (0.055, 0.040, 0.030, 0.0)], part=3, sides=3)


@body(LOW.rig, 'hedgehog', near=300, far=90)
def hedgehog(b):
    """A ball of spines on short legs, a pale pointed face, big ears. The tail of the skeleton stays empty."""
    f, h = LOW, LOW.h
    low(b, f, chest=0.300, belly=0.330, rump=0.300, neck=(0.260, 0.190), skull=0.165, muzzle=0.048)
    f.ears(b, [(0.02, 0.120, 0.080), (0.00, 0.180, 0.160), (0.02, 0.180, 0.240)], [0.060, 0.085, 0.0], part=2, thick=0.6)
    middle = f.at((-0.12, 0.60))
    n = 26
    for k in range(n):                                           # spines, spread evenly over the upper half
        z = 0.10 + 0.88 * (k + 0.5) / n
        a = k * 2.399963
        way = np.array([math.cos(a) * math.sqrt(1 - z * z) * 1.75, math.sin(a) * math.sqrt(1 - z * z) * 0.78, z])
        if way[1] < 0:
            continue
        p = middle + way * np.array([0.42, 0.34, 0.33]) * h
        b.tube('chest' if p[0] > f.at('waist')[0] else 'root', [p, p + way / np.linalg.norm(way) * 0.17 * h - np.array([0.07, 0, 0]) * h], [0.085 * h, 0.0], part=1, sides=3, both=True, far=False)
    b.paint(1, lambda p: (p[:, 2] > 0.52 * h) & (p[:, 0] < 0.80 * h))


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # fur, tail or ears, belly, (bare tail)
    'hare': [dict(name='sandy-grey', colours=['#a08a68', '#2a241f', '#d6cbb5', '#5a4a38'], pied=0, common=0.6, missions=ALWAYS),
             dict(name='reddish', colours=['#a47d56', '#2a241f', '#d6cbb5', '#5a4a38'], pied=0, common=0.4, missions=ALWAYS)],
    'rat': [dict(name='speckled', colours=['#7a6647', '#a8733f', '#c9bb9d', '#5c4c3a'], pied=0, common=1.0, missions=ALWAYS)],
    'hedgehog': [dict(name='pale-spined', colours=['#c4b492', '#8f7f66', '#d8ccb4', '#5a4a38'], pied=0, common=1.0, missions=ALWAYS)],
}
