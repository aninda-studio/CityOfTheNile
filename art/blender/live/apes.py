# SPDX-License-Identifier: GPL-3.0-or-later
"""The green monkey and the olive baboon, brought from the south and kept by the great, on one skeleton. Baboon: 0.76 m and a tail of 0.56 m that
stands up for its first quarter and then hangs as if broken; olive-grey, a dog's muzzle. Green monkey: 0.4 to 0.6 m, the tail nearly as long, a
black face between pale whiskers, a greenish back. (docs/research/life/animals-kept.md, "monkey", "baboon".)
"""
import math

import numpy as np

from . import gaits
from .gaits import bump, ease, wave
from .kit import body
from .paw import Paw

APE = Paw('ape', 0.55, joints=dict(
    hip=(-0.44, 0.76), stifle=(-0.21, 0.50), hock=(-0.45, 0.135), heel=(-0.33, 0.045), toeB=(-0.20, 0.0),
    shoulder=(0.42, 0.74), elbow=(0.335, 0.46), wrist=(0.395, 0.125), ankle=(0.420, 0.045), toeF=(0.520, 0.0),
    croup=(-0.42, 0.915), waist=(-0.04, 0.82), neck=(0.42, 0.86), nape=(0.55, 0.975), poll=(0.655, 1.050), chin=(0.70, 0.945), nose=(1.000, 0.860),
    tail=[(-0.555, 0.865), (-0.625, 1.075), (-0.800, 0.905), (-0.900, 0.610), (-0.925, 0.350)]),
    wide=dict(hip=0.10, hind=0.120, shoulder=0.115, fore=0.105, ear=0.09),
    ways=dict(walk=1.40, run=2.7, gallop=gaits.GALLOP, lift=0.10, high=0.18, wrist=10, tip=34, nod=2.0, sway=3.0, bounce=0.05, up=9.0, walking=5.0, tail=5.0, ear=0.0, graze=30, drink=36, crane=0.95))
APE.module = __name__
APE.acts('stand alert walk run drink')
RUMP = 0.215                                                    # height of the hip when it sits


def seated(p, t, lean=0.0):
    """On the rump, the back round, knees up, the feet flat ahead. `lean`: bowed so many degrees further forward."""
    f, h = APE, APE.h
    p.move(z=(RUMP - f.j['hip'][1]) * h, x=0.20 * h)
    p.turn('root', down=-62 + lean * 0.3).turn('chest', down=20 + lean * 0.7 - 0.8 * wave(t, 0, 2))
    x = p.world('root')[1][0] / h
    for s, q in (('R', 1), ('L', -1)):
        p.reach('thigh' + s, 'shank' + s, f.rig['cannon' + s], np.array([x + 0.19 + 0.02 * q, q * 0.17, 0.135]) * h, (0.35, 0.40 * q, 1))
        p.level('cannon' + s, right=q * 14).level('foot' + s, right=q * 14)
    # the tail comes out under the rump and lies on the ground
    for bone, down, right in zip(f.tail, (-92, 32, 70, 84), (8, 24, 46, 72)):
        p.level(bone, down=down, right=right)


def hand(p, s, goal, down=-70, pole=None):
    """Brings one hand to a place (tiles)."""
    f, q = APE, 1 if s == 'R' else -1
    p.reach('arm' + s, 'fore' + s, f.rig['shin' + s], goal, pole or (-0.5, 0.55 * q, -0.5))
    p.level('shin' + s, down=down).level('hoof' + s, down=down)


def on_knee(p, s):
    q = 1 if s == 'R' else -1
    hand(p, s, p.world('shank' + s)[1] + np.array([0.05, -0.02 * q, 0.055]) * APE.h, -58)


@APE.rig.act('sit', moments=8, ms=5200)
def sit(p, t):
    """Hands on the knees; it looks about by jerks."""
    seated(p, t)
    look = 34 * (ease(t, 0.08, 0.14) - ease(t, 0.42, 0.48)) - 30 * (ease(t, 0.58, 0.64) - ease(t, 0.90, 0.96))
    p.turn('neck', down=6).turn('nape', down=4).level('head', down=4, right=look)
    on_knee(p, 'R')
    on_knee(p, 'L')


@APE.rig.act('sleep', moments=4, ms=5600)
def sleep(p, t):
    """Sitting, the chin on the breast."""
    seated(p, t, 12)
    p.turn('neck', down=26).turn('nape', down=16).level('head', down=48 + 1.5 * wave(t))
    on_knee(p, 'R')
    on_knee(p, 'L')


APE.rig.acts['lie'] = APE.rig.acts['sit']


@APE.rig.act('eat', moments=12, ms=2600)
def eat(p, t):
    """One hand after the other from the ground to the mouth."""
    f, h = APE, APE.h
    seated(p, t, 8)
    up = [ease((t + late) % 1, 0.10, 0.34) * (1 - ease((t + late) % 1, 0.55, 0.85)) for late in (0.0, 0.5)]
    p.turn('neck', down=12).turn('nape', down=8).level('head', down=16 - 6 * max(up), right=8 * math.sin(math.tau * t))
    p.set('jaw', down=9 * (0.5 - 0.5 * wave(t, 0, 5)))
    lips = p.at('head', f.at('nose', x=-0.01, z=-0.045))
    base = p.world('root')[1][0]
    for s, q, k in (('R', 1, up[0]), ('L', -1, up[1])):
        ground = np.array([base + 0.44 * h, q * 0.09 * h, 0.075 * h])
        way = ground * (1 - k) + (lips + np.array([0.0, q * 0.03, -0.01]) * h) * k
        way[0] += 0.10 * h * math.sin(math.pi * k)
        hand(p, s, way, 0 - 120 * k)


APE.rig.acts['feed'] = APE.rig.acts['eat']


@APE.rig.act('graze', moments=8, ms=2400)
def graze(p, t):
    """Picks from the ground with one hand as it goes, the eyes on it."""
    f, h = APE, APE.h
    p.move(z=-0.05 * h).turn('root', down=5).turn('chest', down=7)
    f.plant(p, {'footR': (0.06, 0.01), 'footL': (-0.05, -0.01), 'hoofL': (0.04, 0)})
    k = 0.05 + 0.95 * ease(t, 0.12, 0.40) * (1 - ease(t, 0.62, 0.90))
    f.carry(p, 20, 26 - 6 * k, right=6 + 5 * math.sin(math.tau * t))
    lips = p.at('head', f.at('nose', x=-0.02, z=-0.055))
    ground = f.at('toeF', y=f.w['fore'] * 0.4, x=0.18, z=0.060)
    hand(p, 'R', ground * (1 - k) + lips * k + np.array([0.06 * h * math.sin(math.pi * k), 0, 0]), -20 - 70 * k, pole=(-1, 0.3, -0.2))
    f.idle(p, t, 0.8)


@APE.rig.act('scratch', moments=8, ms=1300)
def scratch(p, t):
    """Sits and scratches its side with quick strokes."""
    f, h = APE, APE.h
    seated(p, t, 4)
    p.turn('neck', down=10, right=18).turn('nape', down=8, right=14).level('head', down=22, right=38)
    a = math.tau * 3 * t
    side = p.at('chest', f.at((0.12, 0.62), y=0.17))
    hand(p, 'R', side + np.array([0.02, 0.02, 0.05 * math.sin(a)]) * h, -20 + 10 * math.sin(a), pole=(-0.2, 1, -0.1))
    on_knee(p, 'L')


@APE.rig.act('yawn', moments=10, ms=3000)
def yawn(p, t):
    """Shows its teeth: a threat, not tiredness."""
    wide = ease(t, 0.12, 0.40) * (1 - ease(t, 0.62, 0.86))
    seated(p, t)
    p.turn('neck', down=6 - 14 * wide).turn('nape', down=4 - 10 * wide).level('head', down=4 - 40 * wide)
    p.set('jaw', down=42 * wide)
    on_knee(p, 'R')
    on_knee(p, 'L')


@APE.rig.act('call', moments=8, ms=1500)
def call(p, t):
    """Barks standing on all fours."""
    f, h = APE, APE.h
    yap = bump(t, 0.2, 0.10) + bump(t, 0.65, 0.10)
    p.turn('chest', down=-3 * yap)
    f.plant(p, {'footL': (-0.06, 0), 'hoofL': (0.04, 0)})
    f.carry(p, -5, -6 - 8 * yap)
    p.set('jaw', down=22 * yap)


def ape(b, f, tail, end, **flesh):
    """`tail`: half thickness at the root, the bend and the end."""
    h = f.h
    b.layers[0].update(cell=0.0026, soft=0.012)
    f.flesh(b, **(dict(chest=0.200, belly=0.165, rump=0.135, narrow=0.76, sag=0.0, neck=(0.148, 0.112), thin=0.92, skull=0.112, muzzle=0.056, thigh=0.112, arm=0.080, bone=0.034, foot=0.046, hooves=3,
                       jaw=0.044, wither=0.05, brow=0.94, hooks=0.0) | flesh))
    line = [f.at((-0.50, 0.835)), *[f.at(q) for q in f.j['tail']]]
    b.tube(['tail1', 'tail1', ('tail2', 'tail1', 0.5), ('tail3', 'tail2', 0.5), ('tail4', 'tail3', 0.5), 'tail4'], [*line], np.interp(np.linspace(0, 1, 6), [0, 0.5, 1], tail) * h, part=end, sides=5, tip=False)


@body(APE.rig, 'baboon', near=700, far=220)
def baboon(b):
    """Broad and high at the shoulders under thick hair, narrow behind, a ruff at the cheeks: so that one knows it from behind too."""
    f, h = APE, APE.h
    ape(b, f, (0.050, 0.038, 0.030), 0, chest=0.226, belly=0.150, rump=0.112, narrow=0.86, neck=(0.165, 0.112), thin=1.0, skull=0.104, muzzle=0.054, thigh=0.108, arm=0.094, bone=0.040, foot=0.050)
    b.cone('chest', f.at((0.40, 0.880)), f.at((0.13, 0.850)), 0.192 * h, 0.120 * h, flat=1.16, soft=0.05 * h)
    b.pair('chest', f.at((0.39, 0.80), y=0.135), f.at((0.24, 0.72), y=0.120), 0.112 * h, 0.080 * h, soft=0.05 * h)
    b.pair('head', f.at((0.655, 1.035), y=0.082), f.at((0.735, 0.940), y=0.086), 0.080 * h, 0.062 * h, fine=1.6)
    b.paint(2, lambda p: (p[:, 0] > 0.60 * h) & (p[:, 0] < 0.86 * h) & (p[:, 2] > 0.84 * h) & (np.abs(p[:, 1]) > 0.090 * h))
    b.paint(1, lambda p: (p[:, 0] > 0.815 * h) & (p[:, 2] > 0.70 * h) & (np.abs(p[:, 1]) < 0.080 * h))
    b.paint(1, lambda p: (p[:, 0] < -0.500 * h) & (p[:, 2] > 0.58 * h) & (p[:, 2] < 0.81 * h) & (np.abs(p[:, 1]) < 0.12 * h))
    b.pair('head', f.at((0.690, 1.075), y=0.118), f.at((0.700, 1.075), y=0.130), 0.034 * h, 0.030 * h, part=1, fine=2, soft=0.004)


@body(APE.rig, 'monkey', near=560, far=160)
def monkey(b):
    """Slighter, with a round head and a short face; its tail is longer."""
    f, h = APE, APE.h
    ape(b, f, (0.034, 0.030, 0.030), 0, chest=0.178, belly=0.158, neck=(0.128, 0.110), skull=0.132, muzzle=0.060, thigh=0.108, arm=0.070, bone=0.032, foot=0.044)
    a, c = (f.at(q) for q in f.j['tail'][-2:])
    b.tube('tail4', [c, c + (c - a) * 0.6, c + (c - a) * 1.15], [0.030 * h, 0.030 * h, 0.024 * h], part=3, sides=4)
    b.paint(2, lambda p: (p[:, 0] > 0.660 * h) & (p[:, 2] > 0.78 * h))
    b.paint(1, lambda p: (p[:, 0] > 0.745 * h) & (p[:, 2] > 0.76 * h) & (np.abs(p[:, 1]) < 0.085 * h) & (p[:, 2] < 1.085 * h))
    b.paint(2, lambda p: (p[:, 2] < 0.62 * h) & (np.abs(p[:, 1]) < 0.10 * h) & (p[:, 0] < 0.40 * h) & (p[:, 0] > -0.45 * h))


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # back, face and seat, belly and whiskers, hands and feet
    'baboon': [dict(name='olive', colours=['#736d5b', '#2f2824', '#9b937c', '#38302a'], pied=0, common=0.6, missions=ALWAYS),
               dict(name='olive-brown', colours=['#6d614c', '#2f2824', '#938873', '#38302a'], pied=0, common=0.4, missions=ALWAYS)],
    'monkey': [dict(name='green', colours=['#7d785f', '#231f1c', '#d3c8ac', '#4a4538'], pied=0, common=1.0, missions=ALWAYS)],
}
