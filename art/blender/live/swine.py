# SPDX-License-Identifier: GPL-3.0-or-later
"""The pig of the village and the reeds: lean, high-legged, a ridged back with dark bristles, a long slender snout; never pink and smooth. Its young
borrow its body, smaller; the half-wild one of the marsh is larger, its young are striped along the back.
(docs/research/life/animals-kept.md, "pig, piglet": 0.55 to 0.7 m at the shoulder, 1.1 m long; docs/research/visual/people-animals.md, "pig".)
"""
import math

import numpy as np

from .four import Four
from .gaits import bump, wave
from .kit import body

PIG = Four('pig', 0.62, joints=dict(
    hip=(-0.47, 0.76), stifle=(-0.33, 0.52), hock=(-0.56, 0.335), heel=(-0.53, 0.080), toeB=(-0.475, 0.0),
    shoulder=(0.47, 0.66), elbow=(0.36, 0.50), wrist=(0.375, 0.265), ankle=(0.37, 0.080), toeF=(0.415, 0.0),
    croup=(-0.50, 0.925), waist=(-0.05, 0.80), neck=(0.44, 0.76), nape=(0.62, 0.83), poll=(0.78, 0.88), chin=(0.80, 0.75), nose=(1.20, 0.58),
    tail=[(-0.68, 0.86), (-0.735, 0.76), (-0.75, 0.62)]),
    wide=dict(hip=0.115, hind=0.11, shoulder=0.115, fore=0.10, ear=0.07),
    ways=dict(walk=1.05, trot=1.6, run=2.3, lift=0.08, high=0.14, nod=3.0, sway=2.8, bounce=0.035, up=8.0, walking=4.0, lie=0.50, lean=10.0, graze=38, drink=40, crane=0.93, tail=16.0,
              ear=0.8, call=-14.0, gape=16.0, wrist=48))
PIG.module = __name__
PIG.acts('stand alert walk trot run drink lie shake call down up swim')


def swine(b, f, **flesh):
    b.layers[0]['cell'] = 0.0028
    f.flesh(b, **(dict(chest=0.232, belly=0.236, rump=0.186, narrow=0.64, sag=0.015, back=-0.020, neck=(0.205, 0.165), thin=0.66, skull=0.130, muzzle=0.052, thigh=0.142, arm=0.094,
                       bone=0.029, foot=0.036, hooves=2, jaw=0.050, wither=0.06, brow=0.76, hooks=0.0) | flesh))
    # the disc of the snout
    way = f.at('nose') - f.at('poll')
    way /= np.linalg.norm(way)
    n = f.at('nose', z=0.006)
    b.tube('head', [n - way * 0.055 * f.h, n - way * 0.012 * f.h, n], [0.054 * f.h, 0.060 * f.h, 0.044 * f.h], part=1, sides=6)
    f.ears(b, [(-0.010, 0.085, 0.045), (0.000, 0.125, 0.115), (0.040, 0.145, 0.165), (0.085, 0.140, 0.190)], [0.040, 0.066, 0.052, 0.0], thick=0.55)


def crest(b, f, high, part=1):
    """Bristles along the ridge from the brow to the loins."""
    line = [(0.80, 0.985), (0.62, 0.985), (0.44, 0.990), (0.20, 0.985), (-0.08, 0.970), (-0.36, 0.955)]
    rows = [[f.at(q, z=-0.045), f.at((q[0] - 0.02, q[1]), z=high * k)] for q, k in zip(line, (0.4, 0.9, 1.0, 0.8, 0.55, 0.15))]
    b.sheet(['head', 'nape', 'neck', 'chest', 'chest', 'root'], rows, part=part, wind=0.12)


def curl(b, f, r=0.016):
    """The thin tail, curled once."""
    line = [(-0.665, 0.865), (-0.730, 0.850), (-0.765, 0.795), (-0.735, 0.745), (-0.700, 0.775), (-0.715, 0.815)]
    b.tube('tail1', [f.at(q, y=0.02 * k / 5) for k, q in enumerate(line)], [r * f.h * (1.3 - 0.12 * k) for k in range(6)], part=0, sides=3, wind=[0, 0, 0.1, 0.2, 0.2, 0.2])


@body(PIG.rig, 'pig', near=640, far=170)
def pig(b):
    swine(b, PIG)
    crest(b, PIG, 0.055)
    curl(b, PIG)


@body(PIG.rig, 'boar', near=680, far=180)
def boar(b):
    """The half-wild boar: high at the shoulder, long in the head, with tusks."""
    f = PIG
    swine(b, f, chest=0.262, belly=0.236, rump=0.172, back=-0.035, neck=(0.235, 0.180), skull=0.138, muzzle=0.056, wither=0.075)
    crest(b, f, 0.095)
    b.tube('head', [f.at((1.075, 0.600), y=0.040), f.at((1.090, 0.640), y=0.072), f.at((1.070, 0.690), y=0.080)], [0.012 * f.h, 0.010 * f.h, 0.0], part=3, sides=3, both=True)
    f.rope(b, (0.022, 0.012), tuft=(0.10, 0.018), tuft_part=1, sides=3)


@body(PIG.rig, 'striped', near=560, far=150)
def striped(b):
    """The young of the reeds: brown with pale stripes from the neck to the rump."""
    f, h = PIG, PIG.h
    swine(b, f, chest=0.215, belly=0.222, rump=0.176, neck=(0.200, 0.165), skull=0.140, muzzle=0.054)
    b.paint(3, lambda p: (p[:, 0] < 0.40 * h) & (p[:, 0] > -0.62 * h) & (((np.abs(p[:, 1]) > 0.045 * h) & (np.abs(p[:, 1]) < 0.080 * h) & (p[:, 2] > 0.80 * h))
                                                                         | ((np.abs(p[:, 1]) > 0.10 * h) & (p[:, 2] > 0.70 * h) & (p[:, 2] < 0.765 * h))))
    curl(b, f)


@PIG.rig.act('root', moments=10, ms=2600)
def root(p, t):
    """The snout in the ground, pushed ahead and thrown up with the earth."""
    f, h = PIG, PIG.h
    push = 0.5 + 0.5 * wave(t, 0.3, 2)
    f.bow(p, 9)
    p.turn('root', over=0.8 * math.sin(math.tau * t))
    f.plant(p, {'hoofL': (0.10, 0.01), 'hoofR': (-0.03, 0), 'footR': (0.04, 0), 'footL': (-0.07, 0)}, {'footL': 5})
    f.muzzle(p, None, 0.0 + 0.045 * (1 - push), 36 + 10 * push, right=9 * math.sin(math.tau * t), y=0.05 * math.sin(math.tau * t))
    p.set('jaw', down=5 * (0.5 - 0.5 * wave(t, 0.1, 4)))
    f.idle(p, t)


@PIG.rig.act('graze', moments=8, ms=2200)
def graze(p, t):
    """Eating what lies about."""
    f = PIG
    side = math.sin(math.tau * t)
    f.bow(p, 8)
    f.plant(p, {'hoofL': (0.06, 0), 'footL': (-0.05, 0)})
    f.muzzle(p, None, 0.020 + 0.010 * wave(t, 0, 4), 36, right=14 * side, y=0.09 * side)
    p.set('jaw', down=9 * (0.5 - 0.5 * wave(t, 0.1, 4)))
    f.idle(p, t)


@PIG.rig.act('sleep', moments=4, ms=5200)
def sleep(p, t):
    """Flat on its side in the shade or the mud."""
    f, h = PIG, PIG.h
    breath = wave(t)
    p.move(z=(-0.580 + 0.005 * breath) * h, y=-0.40 * h)
    p.turn('root', over=86).turn('chest', over=2 + 0.9 * breath)
    for s, a, c in (('R', -12, 16), ('L', 4, 8)):
        p.turn('arm' + s, down=a).turn('fore' + s, down=c).turn('hoof' + s, down=22)
        p.turn('thigh' + s, down=-a * 0.8).turn('shank' + s, down=c).turn('cannon' + s, down=-8).turn('foot' + s, down=24)
    p.turn('neck', down=5).turn('nape', down=6).turn('head', down=5)
    for s, at in (('R', 0.3), ('L', 0.7)):
        p.turn('ear' + s, right=-20 * bump(t, at, 0.2))


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
# The colours are a guess of the looks sheet: dark brown to black.
COATS = {
    # coat, bristles and snout, hooves, tusks or stripes
    'pig': [
        dict(name='dark-brown', colours=['#4a382d', '#2a211c', '#2b2420', '#cbbf9f'], pied=0, common=0.45, missions=ALWAYS),
        dict(name='black-brown', colours=['#332a25', '#1d1815', '#231e1b', '#cbbf9f'], pied=0, common=0.35, missions=ALWAYS),
        dict(name='rusty', colours=['#6a4a35', '#33261e', '#2b2420', '#cbbf9f'], pied=0, common=0.20, missions=ALWAYS),
    ],
    'boar': [
        dict(name='grey-brown', colours=['#4b4038', '#211b18', '#231e1b', '#d6caa9'], pied=0, common=0.6, missions=ALWAYS),
        dict(name='black-brown', colours=['#38302a', '#1c1714', '#231e1b', '#d6caa9'], pied=0, common=0.4, missions=ALWAYS),
    ],
    'striped': [dict(name='striped', colours=['#7a5638', '#4a382d', '#2b2420', '#c7a877'], pied=0, common=1.0, missions=ALWAYS)],
}
