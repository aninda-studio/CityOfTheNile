# SPDX-License-Identifier: GPL-3.0-or-later
"""The dogs of the town and their cousins of the desert edge, on one skeleton of 0.52 m at the shoulder.

Hound: slim, long-legged, narrow head, pricked ears, tail curled over the back, a broad woven collar tied in a bow. Village dog up to the sixth
mission: middle-sized, sandy, longish ears, pointed muzzle, curled tail. From the seventh mission the small dog of the lanes: short legs, thick
short muzzle, drooping ears, a stubby curly tail, white or tan with big black patches. (docs/research/life/animals-kept.md, "hound", "dog, puppy";
docs/research/visual/people-animals.md, "dog"). Jackal: a big rough dog, blackish yellow, a mane on neck and shoulders, black tail tip. Fox: sandy
red, black backs of the ears, a full tail with a white tip. Striped hyena, 0.65 to 0.8 m: a sloping back, a crest from the ears to the tail, dark
stripes across the flanks (docs/research/life/animals-wild.md).
"""
import copy

import numpy as np

from .kit import body
from .paw import Paw

DOG = Paw('dog', 0.52)
DOG.module = __name__
DOG.acts('stand alert walk trot run graze drink lie sleep sit shake scratch call howl dig crouch pounce creep listen down up swim')


def canine(b, f, **flesh):
    b.layers[0]['cell'] = 0.0024
    f.flesh(b, **(dict(chest=0.182, belly=0.150, rump=0.128, narrow=0.68, sag=-0.012, back=0.0, neck=(0.120, 0.088), thin=0.74, skull=0.084, muzzle=0.047, thigh=0.110, arm=0.072,
                       bone=0.028, foot=0.040, hooves=None, jaw=0.032, wither=0.05, brow=0.94, hooks=0.0) | flesh))


def ring_tail(b, f, r=(0.034, 0.030, 0.012), high=1.0, part=0):
    """The tail curled up over the back; it wags with the first bone."""
    line = [(-0.545, 0.905), (-0.640, 0.985), (-0.665, 1.085), (-0.590, 1.165), (-0.485, 1.160), (-0.435, 1.085)]
    line = [(x, 0.905 + (z - 0.905) * high) for x, z in line]
    b.tube('tail1', [f.at(q, y=0.012 * k) for k, q in enumerate(line)], [r[0] * f.h, r[0] * f.h, r[1] * f.h, r[1] * f.h, r[1] * 0.85 * f.h, r[2] * f.h], part=part, sides=4,
           wind=[0, 0, 0.1, 0.1, 0.1, 0.1])


@body(DOG.rig, 'hound', near=640, far=170)
def hound(b):
    f = DOG
    canine(b, f, chest=0.190, belly=0.140, rump=0.122, neck=(0.108, 0.076), skull=0.076, muzzle=0.042, thigh=0.108, arm=0.066, bone=0.026, foot=0.038)
    f.ears(b, [(-0.005, 0.050, 0.030), (-0.020, 0.070, 0.095), (-0.020, 0.082, 0.165), (-0.010, 0.088, 0.225)], [0.034, 0.046, 0.034, 0.0], thick=0.8)
    ring_tail(b, f, (0.030, 0.024, 0.010))
    # the broad collar and its bow
    a, c = f.at('neck', x=0.075, z=0.075), f.at('nape', x=-0.020, z=-0.045)
    b.tube([('nape', 'neck', 0.5)] * 2, [a, c], [0.128 * f.h, 0.116 * f.h], part=2, sides=8, flat=((0, 1, 0), 0.86), tip=False)
    for y in (0.02, -0.0):
        b.tube('nape', [f.at('nape', x=-0.115, z=0.055, y=y), f.at('nape', x=-0.175, z=0.105, y=y * 4 + 0.02)], [0.018 * f.h, 0.034 * f.h], part=2, sides=4, both=True)


@body(DOG.rig, 'dog', near=620, far=170)
def dog(b):
    f = DOG
    canine(b, f)
    f.ears(b, [(0.000, 0.062, 0.010), (0.000, 0.105, 0.045), (0.022, 0.130, 0.000), (0.045, 0.130, -0.060)], [0.028, 0.042, 0.036, 0.0], thick=0.35)
    ring_tail(b, f, (0.036, 0.034, 0.014))


@body(DOG.rig, 'cur', near=600, far=170)
def cur(b):
    """The small dog of the lanes: its body is as deep as its legs are short."""
    f = DOG
    canine(b, f, chest=0.218, belly=0.200, rump=0.160, narrow=0.74, sag=0.02, neck=(0.140, 0.112), skull=0.106, muzzle=0.066, thigh=0.122, arm=0.082, bone=0.033, foot=0.045, jaw=0.042)
    f.ears(b, [(0.000, 0.085, 0.010), (0.010, 0.135, 0.010), (0.030, 0.155, -0.060), (0.045, 0.148, -0.130)], [0.030, 0.052, 0.052, 0.0], thick=0.35)
    ring_tail(b, f, (0.046, 0.044, 0.018), high=0.72)


def brush(b, f, wide, tip):
    """The hanging tail of the wild ones, thick with hair, its end of another colour."""
    pts = [f.at((-0.53, 0.905)), f.at((-0.60, 0.835)), *[f.at(q) for q in f.j['tail'][1:]]]
    end = pts[-1] + (pts[-1] - pts[-2]) * 0.55
    bones = ['tail1', 'tail1', ('tail2', 'tail1', 0.5), ('tail3', 'tail2', 0.5), 'tail3', 'tail3']
    b.tube(bones, [*pts, end], [wide * k * f.h for k in (0.45, 0.70, 1.0, 1.05, 0.80, 0.0)], part=0, sides=5, wind=[0, 0, 0.1, 0.2, 0.3, 0.4])
    a = pts[-1] - (pts[-1] - pts[-2]) * 0.25
    b.tube('tail3', [a, pts[-1] + (end - pts[-1]) * 0.1, end + (end - pts[-1]) * 0.12], [wide * 0.86 * f.h, wide * 0.90 * f.h, 0.0], part=tip, sides=5, wind=[0.3, 0.3, 0.4])


@body(DOG.rig, 'jackal', near=680, far=180)
def jackal(b):
    f = DOG
    canine(b, f, chest=0.196, belly=0.164, rump=0.140, neck=(0.148, 0.108), skull=0.086, muzzle=0.044, thigh=0.114, bone=0.029, foot=0.039)
    f.ears(b, [(0.000, 0.052, 0.030), (-0.010, 0.075, 0.080), (-0.008, 0.088, 0.135), (0.000, 0.092, 0.178)], [0.036, 0.046, 0.034, 0.0], thick=0.8)
    brush(b, f, 0.066, 3)
    # the dark saddle from the mane to the loins
    h = f.h
    b.paint(1, lambda p: (p[:, 2] > 0.885 * h) & (np.abs(p[:, 1]) < 0.088 * h) & (p[:, 0] < 0.50 * h) & (p[:, 0] > -0.42 * h))


@body(DOG.rig, 'fox', near=640, far=170)
def fox(b):
    f = DOG
    canine(b, f, chest=0.178, belly=0.160, rump=0.138, neck=(0.128, 0.096), skull=0.090, muzzle=0.038, thigh=0.108, bone=0.027, foot=0.037)
    f.ears(b, [(0.000, 0.055, 0.030), (-0.015, 0.082, 0.095), (-0.015, 0.098, 0.170), (0.000, 0.104, 0.230)], [0.040, 0.056, 0.040, 0.0], part=3, thick=0.8)
    brush(b, f, 0.098, 2)
    # white throat and breast
    h = f.h
    b.paint(2, lambda p: (p[:, 0] > 0.44 * h) & (p[:, 2] < 1.07 * h - 0.0 * p[:, 0]) & (p[:, 2] > 0.55 * h) & (np.abs(p[:, 1]) < 0.055 * h))


@body(DOG.rig, 'hyena', near=680, far=180)
def hyena(b):
    """High in front and low behind."""
    f, h = copy.copy(DOG), DOG.h
    f.j = DOG.j | dict(croup=(-0.42, 0.845), hip=(-0.43, 0.735))
    canine(b, f, chest=0.205, belly=0.172, rump=0.122, wither=0.075, neck=(0.168, 0.120), skull=0.102, muzzle=0.062, thigh=0.104, arm=0.080, bone=0.031, foot=0.042, jaw=0.042)
    f.ears(b, [(0.000, 0.060, 0.030), (-0.015, 0.088, 0.105), (-0.012, 0.102, 0.180), (0.000, 0.104, 0.235)], [0.038, 0.054, 0.040, 0.0], part=1, thick=0.8)
    brush(b, f, 0.086, 1)
    crest = [(0.62, 1.165), (0.50, 1.045), (0.34, 0.985), (0.10, 0.940), (-0.16, 0.890), (-0.40, 0.845)]
    b.sheet(['nape', ('nape', 'neck', 0.5), ('neck', 'chest', 0.5), 'chest', ('chest', 'root', 0.5), 'root'], [[f.at(c, z=-0.05), f.at((c[0] - 0.055, c[1] + k))] for c, k in zip(crest, (0.07, 0.125, 0.150, 0.120, 0.080, 0.03))],
            part=1, wind=0.2)
    b.paint(1, lambda p: (p[:, 2] > 0.40 * h) & (p[:, 0] < 0.40 * h) & (np.sin(p[:, 0] / h * 27 + 3.0 * p[:, 2] / h) > 0.62))
    b.paint(3, lambda p: (p[:, 0] > 0.92 * h) & (p[:, 2] > 0.90 * h))


EARLY, LATE, ALWAYS = [1, 2, 3, 4, 5, 6], [7, 8], [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # coat, patches, collar, (ears of the fox)
    'hound': [
        dict(name='sandy', colours=['#b48a5e', '#5a4030', '#3f7a5a', '#2a211b'], pied=0, common=0.60, missions=EARLY),
        dict(name='white-spotted', colours=['#d9ccb4', '#3b2d24', '#3f7a5a', '#2a211b'], pied=0.24, common=0.40, missions=EARLY),
        dict(name='sandy, later', colours=['#b48a5e', '#5a4030', '#3f7a5a', '#2a211b'], pied=0, common=0.45, missions=LATE),
        dict(name='white-spotted, later', colours=['#d9ccb4', '#3b2d24', '#3f7a5a', '#2a211b'], pied=0.24, common=0.30, missions=LATE),
        dict(name='tan-and-white', colours=['#a8754a', '#ded2bc', '#3f7a5a', '#2a211b'], pied=0.30, common=0.15, missions=LATE),
        dict(name='black', colours=['#2d2723', '#cdbfa8', '#3f7a5a', '#1c1815'], pied=0.16, common=0.10, missions=LATE),
    ],
    # The coat of the village dog before the seventh mission is a guess: plain sandy, as village dogs of the country are mostly reddish today.
    'dog': [
        dict(name='sandy', colours=['#ab8259', '#7a5a3e', '#d8c8aa', '#2a211b'], pied=0, common=0.55, missions=ALWAYS),
        dict(name='reddish', colours=['#94633f', '#6a4630', '#d2c0a2', '#2a211b'], pied=0, common=0.30, missions=ALWAYS),
        dict(name='pale', colours=['#c3a67f', '#8a6a4a', '#ddcfb4', '#2a211b'], pied=0, common=0.15, missions=ALWAYS),
    ],
    'cur': [
        dict(name='white-black', colours=['#d8ccb6', '#28221e', '#d8c8aa', '#28221e'], pied=0.36, common=0.45, missions=ALWAYS),
        dict(name='tan-black', colours=['#ab7f55', '#2c241f', '#d8c8aa', '#28221e'], pied=0.32, common=0.35, missions=ALWAYS),
        dict(name='tan', colours=['#ad835a', '#7a5a3e', '#d8c8aa', '#28221e'], pied=0, common=0.20, missions=ALWAYS),
    ],
    'jackal': [
        dict(name='blackish-yellow', colours=['#94784f', '#5f4c35', '#c9b48e', '#1d1916'], pied=0, common=0.7, missions=ALWAYS),
        dict(name='greyer', colours=['#8a7758', '#574836', '#c2b08e', '#1d1916'], pied=0, common=0.3, missions=ALWAYS),
    ],
    'hyena': [dict(name='grey-striped', colours=['#8f8168', '#62553f', '#b9ab8c', '#2f2823'], pied=0, common=1.0, missions=ALWAYS)],
    'fox': [
        dict(name='sandy-red', colours=['#ab6f42', '#7d4d2e', '#ddd0b8', '#2a2320'], pied=0, common=0.7, missions=ALWAYS),
        dict(name='sandy', colours=['#b0835a', '#805a3c', '#ddd0b8', '#2a2320'], pied=0, common=0.3, missions=ALWAYS),
    ],
}
