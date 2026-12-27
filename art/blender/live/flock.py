# SPDX-License-Identifier: GPL-3.0-or-later
"""Sheep and goats of the farm, and on the same skeleton their wild kin of the desert, the ibex and the Barbary sheep.

The old sheep: haired, not woolly, long-legged, with a long thin tail and hanging ears; the ram has a mane down its throat and horns that
stand out level to both sides, twisted like a corkscrew. From the seventh mission on another breed stands beside it and takes its place: a long
bushy fleece, and in the ram horns curled round the ears. The goat: a short tail held up, a beard, horns that sweep up and back in a twist, or
plain ones like a sabre. Shoulder 0.65 m for both, body 1.1 and 1.0 m (docs/research/life/animals-kept.md, "sheep, lamb" and "goat, kid";
docs/research/visual/people-animals.md, "sheep" and "goat"). Horns are things of their own: the lives say who wears which. Ibex 0.75 m, Barbary
sheep 0.9 m (animals-wild.md): the lives draw them larger.
"""
import math

import numpy as np

from .four import Four
from .gaits import bump, ease, wave
from .kit import body

SMALL = Four('small-stock', 0.66, joints=dict(
    hip=(-0.41, 0.80), stifle=(-0.29, 0.575), hock=(-0.52, 0.385), heel=(-0.485, 0.085), toeB=(-0.435, 0.0),
    shoulder=(0.49, 0.69), elbow=(0.385, 0.55), wrist=(0.40, 0.305), ankle=(0.392, 0.085), toeF=(0.44, 0.0),
    croup=(-0.43, 0.985), waist=(-0.05, 0.84), neck=(0.44, 0.82), nape=(0.615, 1.05), poll=(0.765, 1.255), chin=(0.80, 1.125), nose=(1.045, 1.035),
    tail=[(-0.560, 0.880), (-0.628, 0.74), (-0.64, 0.56), (-0.63, 0.38)]),
    wide=dict(hip=0.10, hind=0.095, shoulder=0.10, fore=0.085, ear=0.055),
    ways=dict(walk=1.12, trot=1.75, run=2.7, lift=0.10, high=0.20, nod=4.5, sway=1.8, bounce=0.05, up=10.0, walking=9.0, lie=0.48, lean=6.0, graze=30, drink=40, tail=7.0, ear=1.2,
              call=-18.0, gape=15.0))
SMALL.module = __name__
SMALL.acts('stand alert walk trot run forage graze browse drink lie chew sleep shake scratch call down up swim')


def _head(b, f, horns, r, twist=0.0, ring=0.0, sides=5, share=0.8, n=13):
    """Horns from the poll: `horns` [(x, y, z), …], `r` half thickness at the root; `twist`: turns of a corkscrew round that line, `ring` its width."""
    pts = [np.array(q, float) for q in horns]
    if twist:
        fine = []
        long = [0.0]
        for a, c in zip(pts, pts[1:]):
            long.append(long[-1] + np.linalg.norm(c - a))
        for k in range(n):
            s = long[-1] * k / (n - 1)
            q = np.array([np.interp(s, long, [p[i] for p in pts]) for i in range(3)])
            way = pts[-1] - pts[0]
            way /= np.linalg.norm(way)
            u = np.cross(way, (1.0, 0, 0))
            u /= np.linalg.norm(u)
            v = np.cross(way, u)
            a, wide = math.tau * twist * k / (n - 1), ring * min(1, 3 * k / (n - 1)) * (1 - 0.6 * k / (n - 1))
            fine.append(q + (u * math.cos(a) + v * math.sin(a)) * wide)
        pts = fine
    n = len(pts)
    b.tube('head', [f.at('poll', x=x, y=y, z=z) for x, y, z in pts], [r * f.h * (1 - share * (k / (n - 1)) ** 1.2) for k in range(n)], part=2, sides=sides, both=True)


def _tail_up(b, f, long=0.15, wide=0.036):
    """The short tail of a goat, held up."""
    a = f.at((f.j['tail'][0][0] + 0.035, f.j['tail'][0][1] - 0.005))
    c = a + np.array([-0.55, 0, 0.62]) * long * f.h
    b.tube('tail1', [a, (a + c) / 2 + np.array([-0.01, 0, 0]) * f.h, c], [wide * 0.8 * f.h, wide * f.h, 0.0], part=0, sides=4, wind=[0, 0.1, 0.3], flat=((1, 0, 1), 0.5))


def goat_like(b, f, **flesh):
    f.flesh(b, **(dict(chest=0.184, belly=0.196, rump=0.146, narrow=0.66, sag=0.010, back=0.006, neck=(0.112, 0.070), thin=0.56, skull=0.080, muzzle=0.050, thigh=0.106, arm=0.070,
                       bone=0.0245, foot=0.031, hooves=2, jaw=0.036, wither=0.05, brow=0.80, hooks=0.3) | flesh))


@body(SMALL.rig, 'goat', near=640, far=170)
def goat(b):
    """A goat with its beard."""
    f, h = SMALL, SMALL.h
    b.layers[0]['cell'] = 0.0028
    goat_like(b, f)
    f.ears(b, [(-0.015, 0.045, -0.010), (-0.030, 0.105, -0.020), (-0.030, 0.165, -0.050), (-0.015, 0.205, -0.095)], [0.018, 0.038, 0.032, 0.0], thick=0.4)
    _tail_up(b, f)
    # the beard
    a = f.at('chin', x=0.075, z=-0.045)
    b.tube('jaw', [a, a + np.array([0.008, 0, -0.060]) * h, a + np.array([-0.020, 0, -0.135]) * h], [0.020 * h, 0.021 * h, 0.0], part=1, sides=4, wind=[0.1, 0.3, 0.7])


@body(SMALL.rig, 'sheep', near=620, far=170)
def sheep(b):
    """An ewe of the old haired breed: no horns, hanging ears, a long thin tail."""
    f, h = SMALL, SMALL.h
    b.layers[0]['cell'] = 0.0028
    goat_like(b, f, chest=0.196, belly=0.208, rump=0.156, neck=(0.126, 0.078), skull=0.083, muzzle=0.052, thigh=0.112)
    f.ears(b, [(-0.010, 0.050, -0.015), (0.000, 0.098, -0.035), (0.020, 0.128, -0.095), (0.045, 0.130, -0.170)], [0.018, 0.036, 0.036, 0.0], thick=0.4)
    f.rope(b, (0.032, 0.020), tuft=(0.14, 0.026), tuft_part=0)


@body(SMALL.rig, 'ram', near=640, far=190)
def ram(b):
    """The ram of the old breed: a mane down the throat."""
    f, h = SMALL, SMALL.h
    b.layers[0]['cell'] = 0.0028
    goat_like(b, f, chest=0.210, belly=0.204, rump=0.158, neck=(0.144, 0.090), skull=0.086, muzzle=0.054, thigh=0.116)
    f.ears(b, [(-0.005, 0.052, -0.030), (0.010, 0.095, -0.055), (0.030, 0.118, -0.115), (0.055, 0.118, -0.180)], [0.018, 0.034, 0.034, 0.0], thick=0.4)
    f.rope(b, (0.034, 0.022), tuft=(0.15, 0.030), tuft_part=0)
    # the mane: long hair that hangs from throat and breast
    for y in (0.0, 0.034):
        top = [(0.735, 1.11), (0.655, 0.985), (0.585, 0.86), (0.535, 0.72)]
        rows = [[f.at(q, y=y) for q in top], [f.at((q[0] + 0.035, q[1] - 0.085 - 0.02 * k), y=y * 1.5) for k, q in enumerate(top)], [f.at((q[0] - 0.005, q[1] - 0.19 - 0.02 * k), y=y * 1.3) for k, q in enumerate(top)]]
        rows = [[r[k] for r in rows] for k in range(4)]
        b.sheet(['nape', ('nape', 'neck', 0.4), 'neck', ('neck', 'chest', 0.6)], rows, part=1, wind=0.25, both=y > 0, far=y == 0)


@body(SMALL.rig, 'fleece', near=690, far=190)
def fleece(b):
    """Ewe and ram of the later breed: a long bushy coat hangs over the trunk as far as the knees, face and legs are short-haired, the tail is thin."""
    f, h = SMALL, SMALL.h
    b.layers[0]['cell'] = 0.0030
    goat_like(b, f, chest=0.236, belly=0.250, rump=0.200, narrow=0.78, sag=0.030, back=-0.022, neck=(0.186, 0.128), thin=0.80, skull=0.084, muzzle=0.052, thigh=0.150, arm=0.104, wither=0.085)
    b.paint(1, lambda p: (p[:, 2] < 0.375 * h) | ((p[:, 0] > 0.815 * h) & (p[:, 2] > 0.90 * h)))
    f.ears(b, [(-0.010, 0.055, -0.015), (0.000, 0.108, -0.035), (0.020, 0.138, -0.095), (0.045, 0.138, -0.165)], [0.018, 0.036, 0.036, 0.0], thick=0.4, part=1)
    f.rope(b, (0.036, 0.024), tuft=(0.16, 0.034), tuft_part=0)
    # the locks at the lower edge of the coat, and those that hang from the throat
    x = [0.56, 0.42, 0.28, 0.14, 0.0, -0.14, -0.28, -0.42, -0.55]
    low = [0.52, 0.40, 0.45, 0.37, 0.43, 0.36, 0.44, 0.38, 0.50]
    side = [0.10, 0.165, 0.185, 0.190, 0.192, 0.186, 0.172, 0.158, 0.105]
    bones = ['chest'] * 4 + [('chest', 'root', 0.5)] + ['root'] * 4
    b.sheet(bones, [[f.at((q, 0.62), y=y), f.at((q - 0.012, z), y=y * 0.93)] for q, z, y in zip(x, low, side)], part=0, wind=0.12, both=True, far=False)
    top = [(0.800, 1.10), (0.735, 0.985), (0.675, 0.86), (0.610, 0.72)]
    drop = [0.09, 0.17, 0.15, 0.20]
    b.sheet(['nape', ('nape', 'neck', 0.4), 'neck', ('neck', 'chest', 0.6)], [[f.at(q), f.at((q[0] - 0.02, q[1] - d))] for q, d in zip(top, drop)], part=0, wind=0.2, far=False)


# ---- horns, each a thing of its own on the skeleton of sheep and goats

@body(SMALL.rig, 'horns-sabre', near=90, far=90, kind='load')
def horns_sabre(b):
    """Plain horns that rise and bend back like a sabre: goats up to the sixth mission."""
    _head(b, SMALL, [(0.010, 0.026, 0.030), (-0.015, 0.040, 0.130), (-0.085, 0.062, 0.225), (-0.185, 0.088, 0.285), (-0.290, 0.112, 0.290)], 0.030)


@body(SMALL.rig, 'horns-twist', near=150, far=150, kind='load')
def horns_twist(b):
    """Goats of every age: up and back in a loose twist."""
    _head(b, SMALL, [(0.005, 0.030, 0.030), (-0.030, 0.080, 0.170), (-0.105, 0.135, 0.300), (-0.215, 0.185, 0.400)], 0.032, twist=1.4, ring=0.034, sides=4, n=10)


@body(SMALL.rig, 'horns-level', near=170, far=170, kind='load')
def horns_level(b):
    """The ram of the old breed: out to both sides, almost level, twisted like a corkscrew."""
    _head(b, SMALL, [(-0.010, 0.030, 0.030), (-0.020, 0.200, 0.055), (-0.020, 0.560, 0.080)], 0.034, twist=2.6, ring=0.036, sides=4, share=0.72, n=11)


@body(SMALL.rig, 'horns-curled', near=130, far=130, kind='load')
def horns_curled(b):
    """The ram of the later breed: round the ears and forward again beneath them."""
    _head(b, SMALL, [(0.005, 0.040, 0.030), (-0.055, 0.090, 0.050), (-0.115, 0.125, 0.000), (-0.125, 0.148, -0.085), (-0.060, 0.158, -0.145), (0.020, 0.158, -0.130), (0.060, 0.160, -0.070)], 0.042, share=0.86)


@SMALL.rig.act('reach', moments=10, ms=3800)
def reach(p, t):
    """A goat up on its hind legs in a bush: the forefeet hooked over a branch, the neck stretched, tearing off leaves."""
    f, h = SMALL, SMALL.h
    pull = bump(t, 0.25, 0.14) + bump(t, 0.72, 0.14)
    sway = math.sin(math.tau * t)
    p.move(z=0.015 * h, x=-0.02 * h)
    p.turn('root', down=-56 + 1.5 * wave(t, 0, 2), over=1.5 * sway).turn('chest', down=-7)
    for s, x, y in (('R', 0.07, 0.03), ('L', -0.05, 0.02)):
        f.foot(p, 'foot' + s, x, y)
    # the fore feet: one hooked over a branch, one hanging and feeling for a hold
    base = p.world('chest')[1]
    for s, q, x, z in (('R', 1, 0.62, 0.62), ('L', -1, 0.57 + 0.03 * sway, 0.48 + 0.04 * wave(t))):
        goal = base + np.array([x, q * 0.10, z]) * h
        p.reach('arm' + s, 'fore' + s, f.rig['shin' + s], goal + np.array([-0.10, 0, 0.10]) * h, (0.2, 0.2 * q, -1))
        p.level('shin' + s, down=-62).level('hoof' + s, down=-10)
    p.turn('neck', down=6 - 5 * pull).turn('nape', down=8 - 6 * pull)
    p.level('head', down=-30 + 16 * pull, right=9 * sway)
    p.set('jaw', down=9 * (0.5 + 0.5 * wave(t, 0, 5)))
    f.idle(p, t, 0.8)


@SMALL.rig.act('butt', moments=14, ms=2600)
def butt(p, t):
    """Up on the hind legs and down on the other's brow, as bucks and rams do."""
    f, h = SMALL, SMALL.h
    up = ease(t, 0.05, 0.34) * (1 - ease(t, 0.40, 0.55))
    blow = bump(t, 0.56, 0.09)
    p.turn('root', down=-40 * up + 4 * blow).turn('chest', down=-8 * up + 4 * blow)
    p.move(z=0.02 * h * up, x=(0.05 * blow - 0.05 * up) * h)
    for s, x in (('R', 0.05), ('L', -0.05)):
        f.foot(p, 'foot' + s, x)
    if up > 0.03:
        for s, q in (('R', 1), ('L', -1)):
            p.turn('arm' + s, down=-26 * up).turn('fore' + s, down=-30 * up).turn('shin' + s, down=95 * up).turn('hoof' + s, down=20 * up)
    else:
        for s, x in (('R', 0.03), ('L', -0.03)):
            f.foot(p, 'hoof' + s, x)
    f.carry(p, 20 * up + 26 * blow + 6, 34 * up + 38 * blow + 8)
    f.idle(p, t, 0.5)


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
# How common each coat is, is a guess: the painters show dark, speckled and spotted goats, and sheep brown, black, white and pied.
COATS = {
    # coat, line on the back and beard, horns and hooves, patches
    'goat': [
        dict(name='dark-brown', colours=['#4b3526', '#241a14', '#6f6557', '#1f1713'], pied=0, common=0.24, missions=ALWAYS),
        dict(name='red-brown', colours=['#7d4f31', '#33231a', '#6f6557', '#2b1f18'], pied=0, common=0.20, missions=ALWAYS),
        dict(name='black', colours=['#2a2420', '#1a1614', '#5c5449', '#14110f'], pied=0, common=0.16, missions=ALWAYS),
        dict(name='speckled', colours=['#cfc3ad', '#4a3526', '#7a6f5f', '#3a2a20'], pied=0.22, common=0.16, missions=ALWAYS),
        dict(name='spotted', colours=['#6d4a33', '#ddd2bd', '#6f6557', '#2b1f18'], pied=0.30, common=0.14, missions=ALWAYS),
        dict(name='sandy', colours=['#a98763', '#4a3526', '#7a6f5f', '#3a2a20'], pied=0, common=0.10, missions=ALWAYS),
    ],
    'sheep': [
        dict(name='brown', colours=['#6b4a35', '#3d2b20', '#3a332b', '#2b2019'], pied=0, common=0.30, missions=ALWAYS),
        dict(name='white', colours=['#cdbfa6', '#a7957a', '#4a4238', '#3a2f26'], pied=0, common=0.26, missions=ALWAYS),
        dict(name='black', colours=['#2f2823', '#1c1815', '#3a332b', '#171310'], pied=0, common=0.14, missions=ALWAYS),
        dict(name='brown-on-white', colours=['#cbbda3', '#6b4a35', '#4a4238', '#3a2f26'], pied=0.34, common=0.18, missions=ALWAYS),
        dict(name='sandy', colours=['#a58a68', '#6b4a35', '#4a4238', '#3a2f26'], pied=0, common=0.12, missions=ALWAYS),
    ],
}
COATS['ram'] = COATS['sheep']
# The later breed: black, brown, yellow or white (animals-kept.md, "sheep"); face and legs, horns.
COATS['fleece'] = [
    dict(name='white', colours=['#c9bda6', '#a3947c', '#8b7c63', '#3a2f26'], pied=0, common=0.36, missions=[7, 8]),
    dict(name='yellow', colours=['#b39a6d', '#8d7650', '#8b7c63', '#3a2f26'], pied=0, common=0.24, missions=[7, 8]),
    dict(name='brown', colours=['#6d5039', '#49352a', '#7a6c56', '#2b2019'], pied=0, common=0.24, missions=[7, 8]),
    dict(name='black', colours=['#35302b', '#221d1a', '#7a6c56', '#171310'], pied=0, common=0.16, missions=[7, 8]),
]
