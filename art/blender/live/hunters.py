# SPDX-License-Identifier: GPL-3.0-or-later
"""Birds of prey and the scavengers of the air: kite, falcons, the two vultures and the owls, upright on one skeleton, and on broad fingered wings in
the air; crow and raven fly on the same wings. Sizes and colours: docs/research/life/birds.md, by the name of each bird.
"""
import copy
import math

import numpy as np

from .bird import Bird, Wing
from .gaits import bump, ease, wave
from .kit import body

HAWK = Bird('hawk', 0.40, joints=dict(
    root=(-0.040, 0.430), hip=(0.030, 0.330), ankle=(-0.030, 0.130), toes=(0.0, 0.030), claw=(0.100, 0.0),
    neck=(0.090, 0.640), mid=(0.125, 0.725), nape=(0.115, 0.815), head=(0.145, 0.905), beak=(0.205, 0.905), tip=(0.270, 0.850), tail=(-0.200, 0.240), rump=(-0.42, 0.07), wing=(0.060, 0.620)),
    wide=0.075, ways=dict(walk=0.50, run=0.85, hop=0.75, lift=0.13, bob=0.10, waddle=8.0, folds=45.0, dip=62.0))


class Raptor(Bird):
    """Tears at what it holds down with its feet."""

    def bowed(self, p, k, x, z, down, right=0.0):
        """The body bows by `k`, the feet stay, the tail rises behind."""
        p.turn('root', down=self.ways['dip'] * k).move(z=-0.05 * k * self.h, x=-0.02 * k * self.h)
        self.stands(p, 0.05)
        p.turn('tail', down=-24 * k)
        p.turn('neck', down=20 * k)
        self.beak(p, x, z, down, right=right, base=0)


HAWK.__class__ = Raptor
HAWK.module = __name__
HAWK.acts('stand alert walk run hop preen call')


@HAWK.rig.act('sleep', moments=4, ms=4400)
def hawk_sleep(p, t):
    """At rest on its perch: the head drawn into the shoulders, one foot up in the feathers."""
    f = HAWK
    x, z = f.rest()
    p.turn('root', down=3 + 0.6 * wave(t))
    f.foot(p, 'L', -0.01, -0.5 * f.wide)
    p.reach('shinR', 'legR', f.rig['toesR'], f.at((0.07, 0.17), f.wide * 0.7), (-1, 0, 0)).level('toesR', down=50)
    f.head(p, x - 0.05, z - 0.075, 14)


@HAWK.rig.act('peck', moments=14, ms=2600)
def hawk_tear(p, t):
    """Bends to its feet, grips, tears upward with the whole back, looks round."""
    f = HAWK
    pull = bump(t, 0.26, 0.10) + bump(t, 0.46, 0.10)
    up = ease(t, 0.60, 0.72) * (1 - ease(t, 0.92, 1.0))
    k = 1 - 0.75 * up - 0.10 * pull
    f.bowed(p, k, 0.19 - 0.05 * pull + 0.05 * up, 0.015 + 0.09 * pull + 0.60 * up, 58 - 20 * pull - 46 * up, right=34 * math.sin(math.tau * (t - 0.66) * 1.5) * up)


HAWK.rig.acts['drink'] = HAWK.rig.acts['peck']


def raptor(b, f=HAWK, breast=0.135, belly=0.130, neck=(0.105, 0.078, 0.066, 0.066), skull=0.070, throat=0, head=0, wings=(1, 1), back=1, tail=1, end=(-0.42, 0.070), wide=0.050, bill=0.030, beak=None, thigh=0.075, feather=0, thick=0.017, long=1.0, legs=2):
    """Parts: 0 below, 1 above, 2 bill and legs, 3 head."""
    h, at = f.h, f.at
    f.fine(b, 0.024, 0.036)
    f.trunk(b, [((0.050, 0.590), breast), ((-0.030, 0.440), belly), ((-0.150, 0.300), belly * 0.60), ((-0.240, 0.210), 0.030)], flat=0.94)
    b.paint(back, lambda p: (p[:, 0] < -0.010 * h + 0.45 * (p[:, 2] - 0.52 * h)) & (p[:, 2] < 0.715 * h))
    f.throat(b, neck, part=throat, upper=head, out=0.06)
    f.skull(b, skull, part=head, flat=0.92, back=0.004)
    f.folded(b, [((0.035, 0.640), 0.075, 0.098), ((-0.090, 0.430), 0.072, 0.112), ((-0.330 * long, 0.150), 0.020, 0.030)], wings, flat=0.40)
    (ex, ez) = end
    rows = [[at((-0.170, 0.290), y) for y in (0.038, 0.0, -0.038)], [at(((ex - 0.17) / 2, (ez + 0.29) / 2 + 0.01), y) for y in (wide * 0.9, 0.0, -wide * 0.9)], [at((ex, ez), y) for y in (wide, 0.0, -wide)]]
    b.sheet('tail', rows, part=tail)
    if bill:
        (tx, tz) = beak or f.j['tip']
        a = f.j['beak']
        b.tube('head', [at((a[0] - 0.015, a[1] + 0.006)), at((a[0] + (tx - a[0]) * 0.72, a[1] + 0.006)), at((tx, tz))], [bill * h, bill * 0.68 * h, 0.0], part=legs, sides=4)
    f.legs(b, thick=thick, thigh=thigh, part=legs, feather=feather)


@body(HAWK.rig, 'kite', near=300, far=100)
def kite(b):
    """Long-winged and long-tailed, light in the body; a pale head."""
    raptor(b, breast=0.122, belly=0.116, head=3, end=(-0.50, 0.035), wide=0.056, thigh=0.070)


@body(HAWK.rig, 'falcon', near=290, far=100)
def falcon(b):
    """Big-headed, broad in the shoulder, long pointed wings."""
    f, h = HAWK, HAWK.h
    raptor(b, breast=0.140, belly=0.122, neck=(0.118, 0.098, 0.086, 0.084), skull=0.086, head=3, end=(-0.46, 0.045), wide=0.044, thigh=0.074, bill=0.028, beak=(0.262, 0.862))
    b.pair('head', f.at((0.195, 0.905), 0.055), f.at((0.180, 0.815), 0.064), 0.018 * h, 0.010 * h, part='#3b302a', fine=1.8, soft=0.006 * h)


@body(HAWK.rig, 'vulture', near=320, far=110)
def vulture(b):
    """Dirty white with black flight feathers, a bare yellow face, a thin long bill."""
    f, h = HAWK, HAWK.h
    raptor(b, breast=0.128, belly=0.124, neck=(0.120, 0.090, 0.070, 0.056), skull=0.052, back=0, wings=(0, 1), tail=0, head=0, end=(-0.42, 0.080), wide=0.046, bill=0.020, beak=(0.310, 0.862), thigh=0.066)
    b.paint(3, lambda p: (p[:, 0] > 0.135 * h) & (p[:, 2] > 0.862 * h))


@body(HAWK.rig, 'griffon', near=360, far=120)
def griffon(b):
    """Hunched, a long neck in white down out of a pale ruff, a heavy hooked bill."""
    f, h = HAWK, HAWK.h
    raptor(b, breast=0.150, belly=0.146, neck=(0.064, 0.046, 0.036, 0.042), skull=0.047, throat=3, head=3, wings=(1, 2), tail=2, legs='#7b766c', end=(-0.40, 0.070), wide=0.052, bill=0.031, beak=(0.285, 0.858), thigh=0.090, thick=0.021)
    b.tube('neck', [f.at((0.040, 0.690)), f.at((0.110, 0.700))], [0.092 * h, 0.066 * h], part=3, sides=8, flat=((0, 0, 1), 0.8))


@body(HAWK.rig, 'owl', near=300, far=100)
def owl(b):
    """A great round head without a neck, a pale face, a short tail."""
    f, h = HAWK, HAWK.h
    raptor(b, breast=0.142, belly=0.136, neck=(0.135, 0.128, 0.122, 0.120), skull=0.122, head=1, end=(-0.36, 0.110), wide=0.040, bill=0.0, thigh=0.066, long=0.94)
    b.paint(3, lambda p: (p[:, 0] > 0.195 * h) & (p[:, 2] > 0.815 * h))
    b.cone('head', f.at((0.250, 0.900)), f.at((0.272, 0.865)), 0.016 * h, 0.006 * h, part=2, fine=1.5, soft=0.004 * h)
    for y in (0.050, -0.050):
        b.cone('head', f.at((0.243, 0.925), y), f.at((0.250, 0.925), y), 0.017 * h, 0.012 * h, part='#1b1716', fine=1.8, soft=0.003 * h)


# ---------------------------------------------------------------- in the air

KITE_UP = Wing('kite-wing', 0.60, 1.52, joints=dict(neck=(0.170, 0.0), nape=(0.235, 0.0), head=(0.300, 0.004), tail=(-0.220, 0.0), legs=(-0.14, -0.04)), chord=0.345, sweep=0.06,
               ways=dict(beat=27.0, speed=12.0, beats=3.0, held=4.0, up=7.0))
KITE_UP.module = __name__
KITE_UP.acts('fly glide rise land hover')
KITE_UP.rig.acts['stand'] = KITE_UP.rig.acts['glide']


@KITE_UP.rig.act('dive', moments=4, ms=900)
def stoop(p, t):
    """Wings half shut, feet drawn up, down it goes."""
    KITE_UP.spread(p, 14 + 2 * wave(t), 0.95, hand=-4, twist=4)
    p.turn('root', down=34).turn('neck', down=-10).turn('tail', down=-4 + 2 * wave(t, 0.3))


def raptor_up(b, f=KITE_UP, thick=1.0, neck=(0.070, 0.046, 0.044), skull=0.048, head=3, throat=0, belly=0, back=1, edge=None, width=0.10, chord=None, half=None, sweep=None, fingers=5, tail=1, end=-0.58, wide=0.115, fork=0.0, corner=None, band=0.05, bill=0.022, beak=((0.050, 0.002), (0.090, -0.004), (0.108, -0.026)), feet=None, mantle=None, legs=2, camber=0.022):
    h = f.h
    f.fine(b, 0.0175, 0.028)
    f.trunk(b, [((0.110, -0.010), 0.078 * thick), ((-0.060, -0.012), 0.084 * thick), ((-0.250, 0.0), 0.038 * thick)], part=belly)
    b.paint(back if mantle is None else mantle, lambda p: (p[:, 2] > 0.018 * h) & (p[:, 0] < 0.15 * h))
    f.ahead(b, neck, skull, part=throat, upper=head)
    g = copy.copy(f)
    g.chord, g.half, g.sweep = chord or f.chord, half or f.half, f.sweep if sweep is None else sweep
    g.wing(b, part=back, edge=edge, width=width, fingers=fingers, camber=camber)
    f.fan(b, -0.21, end, wide, part=tail, fork=fork, edge=corner, band=band)
    if bill:
        f.beak(b, list(beak), bill, part=legs)
    if feet:
        f.feet(b, feet, r=0.011, part=legs)


@body(KITE_UP.rig, 'kite-wing', near=320, far=175)
def kite_up(b):
    """Long wings bent at the wrist, the tail forked and turned like a rudder."""
    raptor_up(b, thick=0.92, edge='#33271f', width=0.105, fork=0.085, wide=0.125, end=-0.60)


@body(KITE_UP.rig, 'falcon-wing', near=260, far=165)
def falcon_up(b):
    """Pointed wings, a long narrow tail with a dark band."""
    raptor_up(b, thick=1.0, neck=(0.076, 0.056, 0.054), skull=0.056, chord=0.290, half=1.07, sweep=0.22, edge='#3a322c', width=0.06, fingers=2, end=-0.62, wide=0.080, corner='#2d2724', band=0.045, bill=0.018, beak=((0.052, 0.0), (0.086, -0.018)))


@body(KITE_UP.rig, 'vulture-wing', near=320, far=175)
def vulture_up(b):
    """White before, black behind, the tail a wedge."""
    raptor_up(b, thick=0.98, neck=(0.076, 0.046, 0.034), skull=0.036, head=3, back=0, edge=1, width=0.170, chord=0.350, half=1.20, tail=0, end=-0.42, fork=-0.12, wide=0.110, bill=0.013, beak=((0.036, 0.0), (0.090, -0.002), (0.112, -0.016)))


@body(KITE_UP.rig, 'griffon-wing', near=340, far=180)
def griffon_up(b):
    """A flying door: very broad wings with long fingers, small pale head drawn in, short square tail."""
    raptor_up(b, thick=1.04, neck=(0.078, 0.050, 0.032), skull=0.036, throat=3, head=3, edge=2, width=0.200, chord=0.430, half=1.33, sweep=0.0, fingers=6, tail=2, end=-0.40, wide=0.110, bill=0.017, legs='#5d574e')


@body(KITE_UP.rig, 'owl-wing', near=300, far=170)
def owl_up(b):
    """Broad soft wings, a blunt great head."""
    f, h = KITE_UP, KITE_UP.h
    raptor_up(b, thick=1.06, neck=(0.092, 0.080, 0.078), skull=0.082, head=1, throat=1, chord=0.370, half=1.40, sweep=0.02, fingers=4, end=-0.40, wide=0.090, bill=0)
    b.paint(3, lambda p: p[:, 0] > 0.375 * h)


@body(KITE_UP.rig, 'crow-wing', near=300, far=170)
def crow_up(b):
    raptor_up(b, thick=1.04, neck=(0.074, 0.056, 0.050), skull=0.054, throat=1, head=1, mantle=0, chord=0.380, half=0.99, fingers=5, end=-0.50, wide=0.100, bill=0.022, beak=((0.050, 0.002), (0.105, -0.002), (0.135, -0.012)))


@body(KITE_UP.rig, 'raven-wing', near=300, far=170)
def raven_up(b):
    """The end of the tail is a wedge."""
    raptor_up(b, thick=1.0, neck=(0.076, 0.058, 0.050), skull=0.054, throat=1, head=1, chord=0.365, half=1.05, fingers=5, end=-0.46, fork=-0.10, wide=0.105, bill=0.026, beak=((0.050, 0.004), (0.115, 0.0), (0.150, -0.014)))


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]


def coat(name, *colours, common=1.0, missions=ALWAYS, pied=0.0):
    return dict(name=name, colours=list(colours), pied=pied, common=common, missions=list(missions))


COATS = {
    # below, above, bill and legs, head
    'kite': [coat('home', '#8a5f41', '#54402f', '#c79a3c', '#a89c8a', pied=0.12)],
    'falcon': [coat('kestrel cock', '#cfb48c', '#9a5a38', '#c49a42', '#7d8288', common=0.35, pied=0.25), coat('kestrel hen', '#c9ad84', '#94603f', '#c49a42', '#a0704a', common=0.40, pied=0.35),
               coat('lanner', '#ddcfb4', '#5d6169', '#c2a14c', '#a86a43', common=0.25, pied=0.10)],
    'vulture': [coat('grown', '#d8cfbb', '#2c2826', '#b9a48b', '#d6a637', common=0.75), coat('young', '#6b5a48', '#3c332b', '#8d8375', '#9a958a', common=0.25, pied=0.2)],
    # below, above, flight feathers, neck and ruff
    'griffon': [coat('sandy', '#a88a65', '#a5875f', '#3a322c', '#e0d8c7', pied=0.10)],
    'owl': [coat('barn', '#ece5d5', '#b08a55', '#cdbb9d', '#eee7d9', common=0.6, pied=0.12), coat('little', '#c9b795', '#7a6148', '#b5a45e', '#a08a69', common=0.4, pied=0.4)],
}
for name in list(COATS):
    COATS[f'{name}-wing'] = COATS[name]
COATS['crow-wing'] = [coat('hooded', '#96918a', '#262426', '#1f1d1e', '#262426')]
COATS['raven-wing'] = [coat('brown-necked', '#2a2625', '#232122', '#1c1a1a', '#3a2f2a')]
