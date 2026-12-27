# SPDX-License-Identifier: GPL-3.0-or-later
"""Cats: the orange-tawny striped cat of the house (from the seventh mission on), and on the same skeleton the larger swamp cat of the reeds, sandy
grey with a short ringed tail and black ear tufts. The mongoose of the dikes goes low on a skeleton of its own.
(docs/research/visual/people-animals.md, "cat"; docs/research/life/animals-kept.md, "cat, kitten"; docs/research/life/animals-wild.md, "junglecat", "mongoose".)
"""
import numpy as np

from .kit import body
from .paw import Paw

CAT = Paw('cat', 0.28, joints=dict(
    hip=(-0.55, 0.80), stifle=(-0.36, 0.52), hock=(-0.68, 0.26), heel=(-0.65, 0.075), toeB=(-0.565, 0.0),
    shoulder=(0.52, 0.68), elbow=(0.39, 0.50), wrist=(0.41, 0.185), ankle=(0.415, 0.075), toeF=(0.49, 0.0),
    croup=(-0.54, 0.955), waist=(-0.06, 0.85), neck=(0.50, 0.85), nape=(0.63, 0.98), poll=(0.75, 1.09), chin=(0.82, 1.00), nose=(1.02, 1.00),
    tail=[(-0.70, 0.89), (-0.92, 0.72), (-1.14, 0.60), (-1.36, 0.56)]),
    wide=dict(hip=0.12, hind=0.115, shoulder=0.115, fore=0.095, ear=0.08),
    ways=dict(walk=1.45, trot=2.1, run=3.3, roll=0.65, lift=0.09, wrist=46, nod=1.4, sway=3.0, up=8.0, walking=10.0, graze=44, drink=42, lie=0.50, side=0.62, haunch=0.24, tail=9.0, ear=0.6,
              call=-10.0, gape=18.0, trail=0, arch=0.24))
CAT.module = __name__
CAT.acts('stand alert walk trot run graze drink lie sleep curl sit shake scratch call dig crouch pounce creep listen down up swim')


def feline(b, f, **flesh):
    b.layers[0].update(cell=0.021 * f.h, soft=0.085 * f.h)
    f.flesh(b, **(dict(chest=0.196, belly=0.186, rump=0.158, narrow=0.74, sag=0.005, back=0.0, neck=(0.140, 0.120), thin=0.86, skull=0.130, muzzle=0.066, thigh=0.130, arm=0.085,
                       bone=0.040, foot=0.056, hooves=None, jaw=0.044, wither=0.05, brow=1.0, hooks=0.0) | flesh))


def ringed(b, f, r, rings, end, long=1.0):
    """A tail with dark rings: pieces of two colours in turn. `long`: share of the skeleton's tail."""
    pts = [f.at((-0.64, 0.905))] + [f.at(q) for q in f.j['tail']]
    pts = [pts[0] + (p - pts[0]) * long for p in pts]
    way = np.array(pts)
    at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))])
    bones = ['tail1', 'tail1', 'tail2', 'tail3']
    n = 2 * rings + 2
    for k in range(n):
        a, e = at[-1] * k / n, at[-1] * (k + 1) / n
        pair = [np.array([np.interp(q, at, way[:, i]) for i in range(3)]) for q in (a, e)]
        name = bones[min(3, int((k + 0.5) / n * 4))]
        dark = k % 2 == 1 and k >= n - 2 * rings
        b.tube(name, pair, [r * f.h * (1 - 0.35 * a / at[-1]), r * f.h * (1 - 0.35 * e / at[-1]) * (0.6 if k == n - 1 else 1)], part=(end if k == n - 1 else 1) if dark else 0, sides=4, tip=k == n - 1)


@body(CAT.rig, 'cat', near=640, far=170)
def cat(b):
    f, h = CAT, CAT.h
    feline(b, f)
    f.ears(b, [(0.020, 0.055, 0.075), (0.010, 0.085, 0.130), (0.012, 0.100, 0.175), (0.020, 0.108, 0.215)], [0.048, 0.050, 0.032, 0.0], thick=0.7)
    ringed(b, f, 0.042, 3, 1)
    # short dark stripes over back and flanks
    b.paint(1, lambda p: (p[:, 0] < 0.42 * h) & (p[:, 0] > -0.66 * h) & (p[:, 2] > 0.72 * h) & (np.sin(p[:, 0] / h * 38 + 2.0 * np.abs(p[:, 1]) / h) > 0.55))


@body(CAT.rig, 'junglecat', near=620, far=170)
def junglecat(b):
    f, h = CAT, CAT.h
    feline(b, f, chest=0.200, belly=0.182, rump=0.156, neck=(0.140, 0.116), skull=0.120, muzzle=0.064, bone=0.040)
    f.ears(b, [(0.020, 0.055, 0.070), (0.005, 0.085, 0.140), (0.005, 0.100, 0.195), (0.012, 0.108, 0.235)], [0.048, 0.052, 0.034, 0.0], thick=0.7)
    a = f.at('poll', x=0.012, y=0.108, z=0.225)
    b.tube('earR', [a, a + np.array([-0.012, 0.008, 0.065]) * h], [0.014 * h, 0.0], part=3, sides=3, both=True)
    ringed(b, f, 0.046, 2, 3, long=0.60)


LOW = Paw('mongoose', 0.21, joints=dict(
    hip=(-0.82, 0.72), stifle=(-0.62, 0.42), hock=(-0.92, 0.26), heel=(-0.90, 0.075), toeB=(-0.80, 0.0),
    shoulder=(0.72, 0.60), elbow=(0.57, 0.40), wrist=(0.62, 0.18), ankle=(0.625, 0.075), toeF=(0.72, 0.0),
    croup=(-0.80, 0.93), waist=(-0.08, 0.80), neck=(0.72, 0.76), nape=(0.94, 0.82), poll=(1.12, 0.86), chin=(1.18, 0.76), nose=(1.50, 0.70),
    tail=[(-1.02, 0.80), (-1.46, 0.62), (-1.94, 0.46), (-2.40, 0.36)]),
    wide=dict(hip=0.14, hind=0.15, shoulder=0.13, fore=0.13, ear=0.08),
    ways=dict(walk=1.6, trot=2.4, run=3.7, roll=0.65, lift=0.10, wrist=44, nod=2.0, sway=3.4, up=16.0, walking=6.0, graze=22, drink=24, crane=0.95, lie=0.42, side=0.56, haunch=0.24, tail=8.0,
              ear=0.3, trail=0))
LOW.module = __name__
LOW.acts('stand alert walk trot run graze drink lie dig swim')


@body(LOW.rig, 'mongoose', near=560, far=150)
def mongoose(b):
    f, h = LOW, LOW.h
    b.layers[0].update(cell=0.024 * h, soft=0.085 * h)
    f.flesh(b, chest=0.225, belly=0.235, rump=0.200, narrow=0.80, sag=0.03, neck=(0.170, 0.140), thin=0.90, skull=0.135, muzzle=0.050, thigh=0.150, arm=0.100, bone=0.044, foot=0.060, hooves=3,
            jaw=0.046, wither=0.05, brow=0.92, hooks=0.0)
    f.ears(b, [(0.02, 0.110, 0.030), (0.01, 0.150, 0.040), (0.02, 0.150, 0.085)], [0.040, 0.045, 0.0], thick=0.8)
    pts = [f.at((-0.92, 0.86))] + [f.at(q) for q in f.j['tail']]
    b.tube(['tail1', 'tail1', ('tail2', 'tail1', 0.5), ('tail3', 'tail2', 0.5), 'tail3'], pts, [k * h for k in (0.150, 0.140, 0.095, 0.060, 0.050)], part=0, sides=5)
    b.tube('tail3', [pts[-1] + np.array([0.06, 0, 0.0]) * h, pts[-1] + np.array([-0.10, 0, -0.03]) * h, pts[-1] + np.array([-0.32, 0, -0.06]) * h], [0.050 * h, 0.085 * h, 0.0], part=3, sides=5)


LATE, ALWAYS = [7, 8], [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # coat, stripes and rings, hooves (none), ear tufts and tail tip
    'cat': [dict(name='tawny', colours=['#a9753f', '#7a5230', '#d8c39a', '#3a281a'], pied=0, common=0.7, missions=LATE),
            dict(name='sandy', colours=['#ab8657', '#84643f', '#d8c39a', '#3a281a'], pied=0, common=0.3, missions=LATE)],
    'junglecat': [dict(name='sandy-grey', colours=['#a48a66', '#7a644a', '#cbb692', '#241e1a'], pied=0, common=1.0, missions=ALWAYS)],
    # speckled black and cream
    'mongoose': [dict(name='speckled', colours=['#7b6f5a', '#5a5040', '#a99a7e', '#241f1b'], pied=0, common=1.0, missions=ALWAYS)],
}
