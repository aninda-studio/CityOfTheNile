# SPDX-License-Identifier: GPL-3.0-or-later
"""Birds of the shallows on long legs: herons on one skeleton; storks, cranes, spoonbill, flamingo and avocet on another; the cattle egret stands on
that of the ibis. Every one has a second body for the air: herons draw the neck in when they fly, the others stretch it out.
Sizes and colours: docs/research/life/birds.md, by the name of each bird.
"""
import copy
import math

import numpy as np

from .bird import Bird, Wing
from .birds import IBIS
from .kit import body

HERON = Bird('heron', 0.90, joints=dict(
    root=(-0.03, 0.520), hip=(0.000, 0.420), ankle=(-0.055, 0.205), toes=(0.0, 0.016), claw=(0.095, 0.0),
    neck=(0.125, 0.595), mid=(0.215, 0.660), nape=(0.165, 0.810), head=(0.205, 0.930), beak=(0.242, 0.930), tip=(0.415, 0.895), tail=(-0.20, 0.480), rump=(-0.32, 0.43), wing=(0.09, 0.585)),
    wide=0.045, ways=dict(walk=0.50, run=0.95, lift=0.15, bob=0.30, waddle=1.6, dip=20.0))
HERON.module = __name__
HERON.acts('stand alert walk run probe peck preen sleep drink call')


def heronlike(b, f, thick=1.0, neck=1.0):
    """Parts: 0 back and wings, 1 neck and belly, 2 bill and legs, 3 cap and plumes."""
    f.fine(b)
    f.trunk(b, [((0.085, 0.550), 0.080 * thick), ((-0.08, 0.525), 0.088 * thick), ((-0.24, 0.455), 0.038 * thick), ((-0.32, 0.420), 0.016)], part=0)
    b.paint(1, lambda p: (p[:, 2] < 0.520 * f.h + 0.30 * p[:, 0]) & (np.abs(p[:, 1]) < 0.060 * f.h))
    f.throat(b, (0.060 * thick, 0.034 * neck, 0.022 * neck, 0.024 * neck), part=1)
    f.skull(b, 0.030 * (0.6 + 0.4 * neck), part=1, flat=0.82)
    f.folded(b, [((0.085, 0.590), 0.050 * thick, 0.062), ((-0.12, 0.530), 0.048 * thick, 0.068), ((-0.30, 0.440), 0.014, 0.022)], (0, 0))
    f.legs(b, thick=0.0108, thigh=0.040, feather=1)


@body(HERON.rig, 'heron', near=380, far=120)
def heron(b):
    f, at = HERON, HERON.at
    heronlike(b, f)
    f.bill(b, 0.0165, part=2)
    # the black band over the eye runs out into two plumes at the nape
    b.tube('head', [at((0.235, 0.950)), at((0.195, 0.957)), at((0.140, 0.935)), at((0.075, 0.890))], [0.011 * f.h, 0.015 * f.h, 0.010 * f.h, 0.0], part=3, sides=4, wind=[0, 0, 0.3, 0.8])
    # a line of black dots down the throat; the dark edge of the folded wing
    b.tube('mid', [at('mid', x=0.034, z=0.00), at('nape', x=0.026, z=-0.02)], [0.010 * f.h, 0.006 * f.h], part=3, sides=3, far=False)
    b.tube('wingR', [at((-0.10, 0.500), 0.092), at((-0.30, 0.425), 0.034)], [0.020 * f.h, 0.0], part=3, sides=3, both=True)


@body(HERON.rig, 'nightheron', near=340, far=110)
def nightheron(b):
    """Thick-set and hunched, half the size of the grey heron."""
    f, at = HERON, HERON.at
    heronlike(b, f, thick=1.30, neck=2.1)
    b.tube('head', [at('beak', x=-0.01), at('tip', x=-0.060)], [0.024 * f.h, 0.0], part=3, sides=5)
    b.paint(3, lambda p: (p[:, 2] > 0.945 * f.h) | ((p[:, 2] > 0.60 * f.h) & (np.abs(p[:, 1]) < 0.035 * f.h) & (p[:, 0] < 0.03 * f.h)))


@body(IBIS.rig, 'egret', near=360, far=110)
def egret(b):
    """The cattle egret: white, hunched, thick-necked, a short yellow bill; buff on crown, breast and back in summer."""
    f, at = IBIS, IBIS.at
    f.fine(b, soft=0.030)
    f.trunk(b, [((0.085, 0.575), 0.100), ((-0.10, 0.560), 0.106), ((-0.27, 0.520), 0.046), ((-0.36, 0.490), 0.018)])
    f.throat(b, (0.080, 0.050, 0.040, 0.040), part=0)
    f.skull(b, 0.046, part=1)
    f.folded(b, [((0.110, 0.605), 0.060, 0.072), ((-0.16, 0.565), 0.054, 0.078), ((-0.34, 0.500), 0.018, 0.026)])
    b.tube('head', [at('beak', x=-0.012), at((0.405, 0.922)), at((0.475, 0.895))], [0.022 * f.h, 0.014 * f.h, 0.0], part=3, sides=5)
    b.paint(1, lambda p: ((p[:, 2] > 0.655 * f.h) & (p[:, 0] < 0.05 * f.h)) | ((p[:, 0] > 0.20 * f.h) & (p[:, 2] < 0.70 * f.h)))
    f.legs(b, thick=0.0120, thigh=0.050)


# The little egret has the heron's shape at little more than half its size, all white with a black bill.
body(HERON.rig, 'littleegret', near=380, far=120)(heron)


# ---------------------------------------------------------------- storks and their like

STORK = Bird('stork', 1.08, joints=dict(
    root=(-0.02, 0.565), hip=(0.010, 0.470), ankle=(-0.045, 0.240), toes=(0.0, 0.014), claw=(0.070, 0.0),
    neck=(0.140, 0.620), mid=(0.205, 0.705), nape=(0.180, 0.835), head=(0.195, 0.940), beak=(0.226, 0.936), tip=(0.400, 0.862), tail=(-0.19, 0.540), rump=(-0.30, 0.50), wing=(0.10, 0.620)),
    wide=0.045, ways=dict(walk=0.62, run=1.15, lift=0.14, bob=0.40, waddle=1.6, dip=26.0))
STORK.module = __name__
STORK.acts('stand alert walk run peck probe preen sleep drink')


@STORK.rig.act('sweep', moments=10, ms=1900)
def sweep(p, t):
    """The bill drawn from side to side through the water, as spoonbill, avocet and flamingo feed."""
    f, side = STORK, math.sin(math.tau * t)
    f.feeding(p, 0.92, f.j['hip'][0] + 0.30, 58, deep=0.030, y=0.16 * side)
    p.turn('neck', right=14 * side)


def storklike(b, f, thick=1.0, neck=(0.070, 0.036, 0.026, 0.027), neck_part=0, wings=(0, 1), legs=2, tail=0, skull=0.034):
    f.fine(b, soft=0.030)
    f.trunk(b, [((0.090, 0.600), 0.094 * thick), ((-0.07, 0.582), 0.102 * thick), ((-0.20, 0.550), 0.046 * thick), ((-0.30, 0.512), 0.018)], part=0)
    f.throat(b, neck, part=neck_part)
    f.skull(b, skull, part=neck_part, flat=0.86)
    f.folded(b, [((0.090, 0.632), 0.054 * thick, 0.070), ((-0.09, 0.600), 0.052 * thick, 0.078), ((-0.32, 0.520), 0.018, 0.028)], wings)
    f.legs(b, thick=0.0115, thigh=0.042, part=legs, feather=0)


def stork_(b):
    """White with black flight feathers, or, under the name of the black stork, black with a white belly."""
    f = STORK
    storklike(b, f)
    f.bill(b, 0.0205, part=2)
    b.paint(3, lambda p: (p[:, 2] < 0.545 * f.h) & (np.abs(p[:, 1]) < 0.060 * f.h) & (p[:, 0] < 0.10 * f.h))


body(STORK.rig, 'stork', near=360, far=110)(stork_)
body(STORK.rig, 'blackstork', near=360, far=110)(stork_)


@body(STORK.rig, 'saddlebill', near=380, far=120)
def saddlebill(b):
    f, at = STORK, STORK.at
    storklike(b, f, neck=(0.052, 0.034, 0.026, 0.028), neck_part=1, wings=(1, 1), legs=1)
    tip = at('tip', x=0.03, z=-0.012)
    a = at('beak', x=-0.012)
    for k, (u, v, part) in enumerate(((0.0, 0.30, 2), (0.30, 0.52, 1), (0.52, 1.0, 2))):
        r = (0.024, 0.0185, 0.0150, 0.0)
        b.tube('head', [a + (tip - a) * u, a + (tip - a) * v], [r[k] * f.h, r[k + 1] * f.h], part=part, sides=5, tip=k == 2)
    b.cone('head', at((0.225, 0.952)), at((0.285, 0.930)), 0.016 * f.h, 0.010 * f.h, part=3, fine=2, soft=0.004 * f.h)
    b.paint(0, lambda p: (p[:, 0] < -0.255 * f.h) & (p[:, 2] < 0.56 * f.h) & (p[:, 2] > 0.44 * f.h))


@body(STORK.rig, 'crane', near=400, far=130)
def crane(b):
    """Pale grey; throat and nape dark, a white stripe down the side of the neck, red crown, dark plumes drooping over the tail."""
    f, at = STORK, STORK.at
    storklike(b, f, neck=(0.062, 0.030, 0.0225, 0.025), neck_part=0, wings=(0, 1), legs=2, skull=0.031)
    b.tube('head', [at('beak', x=-0.012), at((0.315, 0.905))], [0.0175 * f.h, 0.0], part=2, sides=5)
    b.paint(1, lambda p: (p[:, 2] > 0.70 * f.h) & (p[:, 0] > 0.10 * f.h))
    b.tube([('nape', 'mid', 0.5), 'nape', 'head'], [at((0.186, 0.775), 0.022), at((0.178, 0.850), 0.021), at((0.188, 0.945), 0.027)], [0.008 * f.h, 0.012 * f.h, 0.010 * f.h], part=3, sides=3, both=True)
    b.tube('head', [at((0.215, 0.964)), at((0.180, 0.968))], [0.012 * f.h, 0.012 * f.h], part='#8e3226', sides=4, tip=False, far=False)
    for y, x, long in ((0.0, 0.0, 1.0), (0.036, 0.012, 0.85), (-0.036, 0.012, 0.85)):
        b.tube(['root', ('tail', 'root', 0.6), 'tail'], [at((-0.14 + x, 0.655), y * 0.6), at((-0.29 + x, 0.605), y), at((-0.29 - 0.10 * long + x, 0.475), y * 1.3)], [0.026 * f.h, 0.040 * f.h, 0.0], part=1, sides=4,
               wind=[0.05, 0.4, 0.9], far=y == 0.0)


@body(STORK.rig, 'spoonbill', near=360, far=110)
def spoonbill(b):
    f, at = STORK, STORK.at
    storklike(b, f, neck=(0.066, 0.034, 0.025, 0.027), wings=(0, 0), legs=2)
    a, c = at('beak', x=-0.010), at('tip', x=-0.010)
    b.tube('head', [a, a + (c - a) * 0.72], [0.018 * f.h, 0.012 * f.h], part=2, sides=4, tip=False, flat=((0, 0, 1), 0.6))
    b.tube('head', [a + (c - a) * 0.66, a + (c - a) * 0.86, c], [0.012 * f.h, 0.032 * f.h, 0.018 * f.h], part='#8c7433', sides=5, flat=((0, 0, 1), 0.35))
    b.paint(3, lambda p: (p[:, 0] > 0.155 * f.h) & (p[:, 2] < 0.70 * f.h))


@body(STORK.rig, 'flamingo', near=380, far=120)
def flamingo(b):
    """White with a breath of pink; the scarlet of the wing shows as a line along its edge."""
    f, at = STORK, STORK.at
    storklike(b, f, thick=0.86, neck=(0.044, 0.020, 0.0165, 0.018), wings=(0, 1), legs=2, skull=0.026)
    b.tube('head', [at('beak', x=-0.010), at((0.262, 0.918)), at((0.268, 0.892))], [0.019 * f.h, 0.018 * f.h, 0.014 * f.h], part=2, sides=5, tip=False)
    b.tube('head', [at((0.268, 0.896)), at((0.262, 0.862))], [0.015 * f.h, 0.0], part=3, sides=4)


@body(STORK.rig, 'avocet', near=260, far=100)
def avocet(b):
    """White, black cap and hind neck, black bars on the wing, a thin bill bent upwards."""
    f, at = STORK, STORK.at
    storklike(b, f, thick=1.05, neck=(0.066, 0.040, 0.032, 0.034), wings=(1, 0), legs=2, skull=0.042)
    b.tube('head', [at('beak', x=-0.010), at((0.320, 0.908)), at((0.420, 0.930))], [0.014 * f.h, 0.009 * f.h, 0.0], part=3, sides=3)
    b.paint(3, lambda p: (p[:, 2] > 0.945 * f.h) | ((p[:, 2] > 0.74 * f.h) & (p[:, 0] < (0.180 + 0.02 * np.sign(p[:, 2] - 0.90 * f.h)) * f.h)))


# ---------------------------------------------------------------- in the air

HERON_UP = Wing('heron-wing', 0.97, 1.73, joints=dict(neck=(0.15, -0.012), nape=(0.20, -0.035), head=(0.225, 0.000), tail=(-0.19, 0.0), legs=(-0.12, -0.04)), chord=0.30,
                ways=dict(beat=35.0, speed=12.0, beats=3.0, held=-5.0, up=4.0))
HERON_UP.module = __name__
HERON_UP.acts('fly glide soar rise land')
HERON_UP.rig.acts['stand'] = HERON_UP.rig.acts['glide']


def drawn_in(b, f, thick=1.0, chest=1, back=0, edge=3, width=0.10, legs=-0.50, fingers=4, tail=0):
    """A heron on the wing: the neck folded, so that the breast bulges, the legs far behind."""
    h, at = f.h, f.at
    f.fine(b, 0.0160, 0.024)
    f.trunk(b, [((0.120, -0.010), 0.062 * thick), ((-0.04, -0.012), 0.070 * thick), ((-0.20, 0.000), 0.030 * thick)], part=back)
    b.cone('neck', at((0.135, -0.020)), at((0.205, -0.030)), 0.052 * thick * h, 0.036 * thick * h, part=chest)
    b.cone('head', at('head', x=-0.010), at('head', x=0.035), 0.030 * thick * h, 0.020 * thick * h, part=chest, fine=2)
    f.wing(b, part=back, edge=edge, width=width, fingers=fingers)
    f.fan(b, -0.17, -0.29, 0.060, part=tail)
    if legs:
        f.feet(b, legs)


@body(HERON_UP.rig, 'heron-wing', near=320, far=190)
def heron_up(b):
    f = HERON_UP
    drawn_in(b, f)
    f.beak(b, [(0.030, 0.0), (0.090, -0.004), (0.165, -0.012)], 0.0150)
    b.tube('head', [f.at('head', x=0.030, z=0.020), f.at('head', x=-0.030, z=0.024), f.at('head', x=-0.100, z=0.004)], [0.008 * f.h, 0.014 * f.h, 0.0], part=3, sides=3, far=False)


body(HERON_UP.rig, 'littleegret-wing', near=320, far=190)(heron_up)


@body(HERON_UP.rig, 'nightheron-wing', near=300, far=190)
def nightheron_up(b):
    f = HERON_UP
    drawn_in(b, f, thick=1.35, edge=None, legs=-0.40)
    f.beak(b, [(0.035, 0.0), (0.110, -0.012)], 0.020, part=3)
    b.paint(3, lambda p: (p[:, 2] > 0.012 * f.h) & (np.abs(p[:, 1]) < 0.055 * f.h) & (p[:, 0] > -0.06 * f.h))


@body(HERON_UP.rig, 'egret-wing', near=300, far=190)
def egret_up(b):
    f = HERON_UP
    drawn_in(b, f, thick=1.15, chest=0, edge=None, legs=-0.44)
    f.beak(b, [(0.030, 0.0), (0.105, -0.008)], 0.0165, part=3)
    b.paint(1, lambda p: (p[:, 0] > 0.225 * f.h) & (p[:, 2] > 0.008 * f.h))


STORK_UP = Wing('stork-wing', 1.12, 1.91, joints=dict(neck=(0.170, 0.0), nape=(0.270, 0.0), head=(0.370, 0.004), tail=(-0.200, 0.0), legs=(-0.12, -0.04)), chord=0.275,
                ways=dict(beat=28.0, speed=16.0, beats=3.0, held=4.0, up=6.0))
STORK_UP.module = __name__
STORK_UP.acts('fly glide soar rise land')
STORK_UP.rig.acts['stand'] = STORK_UP.rig.acts['glide']


def stretched(b, f, thick=1.0, neck=(0.052, 0.024, 0.021), neck_part=0, back=0, edge=1, width=0.135, legs=-0.50, legs_part=2, fingers=5, skull=0.027, chord=None, half=None):
    f.fine(b, 0.0155, 0.022)
    f.trunk(b, [((0.120, -0.010), 0.066 * thick), ((-0.04, -0.012), 0.074 * thick), ((-0.20, 0.000), 0.032 * thick)], part=0)
    f.ahead(b, neck, skull, part=neck_part)
    g = copy.copy(f)
    g.chord, g.half = chord or f.chord, half or f.half
    g.wing(b, part=back, edge=edge, width=width, fingers=fingers)
    f.fan(b, -0.17, -0.30, 0.070, part=0)
    if legs:
        f.feet(b, legs, part=legs_part)


def stork_up(b):
    f = STORK_UP
    stretched(b, f)
    f.beak(b, [(0.030, 0.0), (0.090, -0.004), (0.180, -0.012)], 0.0165)
    b.paint(3, lambda p: (p[:, 2] < -0.020 * f.h) & (p[:, 0] < 0.10 * f.h))


body(STORK_UP.rig, 'stork-wing', near=320, far=190)(stork_up)
body(STORK_UP.rig, 'blackstork-wing', near=320, far=190)(stork_up)


@body(STORK_UP.rig, 'saddlebill-wing', near=330, far=190)
def saddlebill_up(b):
    f = STORK_UP
    stretched(b, f, neck_part=1, back=1, edge=0, width=0.10, legs_part=1)
    f.beak(b, [(0.030, 0.0), (0.110, -0.004), (0.215, -0.014)], 0.0175)
    b.tube('head', [f.at('head', x=0.085, z=-0.003), f.at('head', x=0.120, z=-0.005)], [0.0165 * f.h, 0.0150 * f.h], part=1, sides=4, tip=False, far=False)


@body(STORK_UP.rig, 'crane-wing', near=340, far=190)
def crane_up(b):
    f = STORK_UP
    stretched(b, f, neck=(0.046, 0.0205, 0.0195), width=0.150, skull=0.025, legs_part=2)
    f.beak(b, [(0.026, 0.0), (0.110, -0.006)], 0.0150)
    b.paint(1, lambda p: p[:, 0] > 0.245 * f.h)
    b.tube(['nape', 'head'], [f.at('nape', x=0.020, z=0.016), f.at('head', x=0.0, z=0.020)], [0.012 * f.h, 0.012 * f.h], part=3, sides=3, tip=False, far=False)


@body(STORK_UP.rig, 'spoonbill-wing', near=320, far=190)
def spoonbill_up(b):
    f = STORK_UP
    stretched(b, f, edge=None, legs=-0.46)
    f.beak(b, [(0.026, 0.0), (0.085, -0.006), (0.130, -0.010)], 0.0150)
    a = f.at('head', x=0.125, z=-0.010)
    b.tube('head', [a, a + np.array([0.035, 0, -0.004]) * f.h, a + np.array([0.060, 0, -0.008]) * f.h], [0.012 * f.h, 0.028 * f.h, 0.012 * f.h], part='#8c7433', sides=4, flat=((0, 0, 1), 0.35))


@body(STORK_UP.rig, 'flamingo-wing', near=330, far=190)
def flamingo_up(b):
    """The open wing: scarlet before, black behind."""
    f = STORK_UP
    stretched(b, f, thick=0.84, neck=(0.032, 0.0155, 0.0150), back=1, edge=3, width=0.150, legs=-0.62, skull=0.022, chord=0.235, half=0.68)
    f.beak(b, [(0.022, 0.0), (0.050, -0.012), (0.056, -0.050)], 0.0165, part=3)


@body(STORK_UP.rig, 'avocet-wing', near=260, far=170)
def avocet_up(b):
    f = STORK_UP
    stretched(b, f, thick=1.05, neck=(0.055, 0.032, 0.030), edge=3, width=0.09, legs=-0.50, skull=0.036, fingers=2, chord=0.235)
    f.beak(b, [(0.030, 0.0), (0.110, 0.0), (0.190, 0.022)], 0.0110, part=3)
    b.paint(3, lambda p: (p[:, 0] > 0.34 * f.h) & (p[:, 2] > 0.012 * f.h))


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
one = lambda name, *colours: [dict(name=name, colours=list(colours), pied=0, common=1.0, missions=ALWAYS)]
COATS = {
    # back and wings, neck and belly, bill and legs, cap and plumes
    'heron': one('grey', '#7f8689', '#d8d4ca', '#8f7a45', '#25262a'),
    'nightheron': [dict(name='grown', colours=['#8b9196', '#d5cfc2', '#a3914f', '#22252b'], pied=0, common=0.75, missions=ALWAYS),
                   dict(name='young', colours=['#6b5640', '#a8977c', '#8f8450', '#54422f'], pied=0.12, common=0.25, missions=ALWAYS)],
    # white, buff in the warm months (here on every third bird), legs, bill
    'egret': [dict(name='white', colours=['#e9e5da', '#e3dcca', '#3a3530', '#c79a35'], pied=0, common=0.62, missions=ALWAYS),
              dict(name='buff', colours=['#e9e5da', '#cfa468', '#6b5136', '#cf9232'], pied=0, common=0.38, missions=ALWAYS)],
    'littleegret': one('white', '#e9e5da', '#ebe7dd', '#2a2623', '#e6e2d7'),
    # body, flight feathers, bill and legs, belly
    'stork': one('white', '#e4dfd3', '#211e1f', '#a8432c', '#e4dfd3'),
    'blackstork': one('black', '#25262a', '#1b1c20', '#9d3b2a', '#dcd6c9'),
    # body, neck and wings, bill, saddle
    'saddlebill': one('black-and-white', '#e4dfd3', '#1f2025', '#a83827', '#cfa02f'),
    # body, dark parts, legs and bill, stripe of the neck
    'crane': [dict(name='grey', colours=['#9a9fa1', '#33353a', '#4b4841', '#d6d2c7'], pied=0, common=0.8, missions=ALWAYS),
              dict(name='young', colours=['#948f86', '#6b5c4c', '#55503f', '#9d8f7c'], pied=0, common=0.2, missions=ALWAYS)],
    'spoonbill': one('white', '#e9e5da', '#e9e5da', '#272423', '#d9b87c'),
    # body, wing, legs and bill, black
    'flamingo': one('rosy', '#e6d3cb', '#b34a3a', '#c98a80', '#232021'),
    # body, bars, legs, black
    'avocet': one('black-and-white', '#e6e2d8', '#24242a', '#7f8e96', '#24242a'),
}
for name in list(COATS):
    COATS[f'{name}-wing'] = COATS[name]
