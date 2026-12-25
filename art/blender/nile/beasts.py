# SPDX-License-Identifier: GPL-3.0-or-later
"""Beasts of the farm and the house: one skin over a skeleton, in true proportion, standing, walking,
grazing or lying. `size` is about the height of the back in tiles (an ox 1.4 m = 0.31)."""
import math

import numpy as np

from . import stage
from .flesh import skin
from .materials import custom
from .people import _bent, _turn
from .shapes import ball, rod, tube

__all__ = ['ox', 'donkey', 'goat', 'sheep', 'goose', 'dog', 'cat', 'pig', 'COATS']

COATS = {
    'red': dict(base='#7d543a', shade='#63412c', light='#946a4e'),
    'dun': dict(base='#a78a66', shade='#8b7152', light='#bda380'),
    'black': dict(base='#33291f', shade='#231b14', light='#493c30'),
    'white': dict(base='#dcd2c0', shade='#c3b7a1', light='#ece5d7'),
    'pied': dict(base='#dcd2c0', shade='#c9bda8', light='#ece5d7', spots=('#3a2b20', 0.52, 3.1)),
    'redpied': dict(base='#dcd2c0', shade='#c9bda8', light='#ece5d7', spots=('#84502f', 0.50, 3.4)),
    'ass': dict(base='#8f8579', shade='#746b60', light='#aaa196'),
    'goat': dict(base='#7b624b', shade='#5d4937', light='#977d64'),
    'goatpied': dict(base='#cfc3af', shade='#b3a690', light='#e2d9c9', spots=('#4a3626', 0.5, 8.0)),
    'wool': dict(base='#cbb996', shade='#ab9a78', light='#dfd0b2'),
    'hound': dict(base='#ab8a60', shade='#8f714b', light='#c2a47b'),
    'tabby': dict(base='#a08a68', shade='#75624a', light='#b9a482'),
    'swine': dict(base='#5d4a3d', shade='#453629', light='#786455'),
    'greygoose': dict(base='#8d8273', shade='#6d6356', light='#b3a999'),
}


def _coat(name):
    if name in COATS:
        custom('coat-' + name, bump=0.16, grain=26, rough=0.75, **COATS[name])
        return 'coat-' + name
    return name


class Beast:
    """Works in shares of its own size, facing east with its middle at (0, 0), then turned into place."""

    def __init__(self, x, y, z, face, size):
        self.x, self.y, self.z, self.s = x, y, z, size
        self.a = math.radians({'e': 0, 's': 90, 'w': 180, 'n': 270, 1: 0, -1: 180}.get(face, face))
        self.bones = []

    def at(self, p):
        q = _turn((p[0] * self.s, p[1] * self.s, p[2] * self.s), self.a)
        return (self.x + q[0], self.y + q[1], self.z + q[2])

    def bone(self, p, q, r1, r2=None, thin=None):
        """`thin`: how much narrower from side to side than from top to bottom."""
        b = (self.at(p), self.at(q), r1 * self.s, (r1 if r2 is None else r2) * self.s)
        self.bones.append(b if thin is None else b + ((_turn((0, 1, 0), self.a), thin),))

    def line(self, points, r, m, ends=0.4, n=6):
        tube([self.at(p) for p in points], r * self.s, m, n=n, ends=ends)


def _four(b, act, phase, long=1.0, leg=1.0, stout=1.0, neck=(0.30, 0.30), head=(0.25, 0.17), thick=1.0, belly=0.0):
    """Trunk, legs, neck and head of a four-footed beast. `neck`: how far forward and up the head is carried;
    `head`: its length and drop. Gives the place of the poll and the way the head points."""
    down = act == 'graze'
    lying = act == 'lie'
    drop = 0.46 * leg if lying else 0.0
    top = 0.80 * 1.0 - drop
    f, r = 0.30 * long, -0.36 * long
    b.bone((f, 0, top - 0.14), (0.02, 0, top - 0.17 - belly), 0.185 * stout, 0.20 * stout, 0.80)
    b.bone((0.02, 0, top - 0.17 - belly), (r + 0.06, 0, top - 0.12), 0.20 * stout, 0.165 * stout, 0.80)
    b.bone((f + 0.03, 0, top + 0.01), (r - 0.02, 0, top + 0.005), 0.075 * stout, 0.080 * stout)
    b.bone((r + 0.02, 0.05, top - 0.10), (r + 0.02, -0.05, top - 0.10), 0.125 * stout)
    # legs: a slow walk sets down hind left, fore left, hind right, fore right
    for i, (px, side, late, hind) in enumerate(((f - 0.01, 1, 0.25, False), (f - 0.01, -1, 0.75, False), (r + 0.02, 1, 0.0, True), (r + 0.02, -1, 0.5, True))):
        y = side * 0.088 * stout
        hip = (px, y, top - 0.16)
        if lying:
            knee = (px + (0.16 if not hind else 0.20), y * 1.5, 0.07)
            b.bone(hip, knee, 0.085 if hind else 0.07, 0.036)
            b.bone(knee, (px - (0.05 if not hind else 0.02), y * 1.35, 0.035), 0.036, 0.024)
            continue
        dx = lift = 0.0
        if act in ('walk', 'plough', 'tread'):
            t = (phase + late) % 1
            dx = 0.15 * (1 - 2 * t / 0.64) if t < 0.64 else 0.15 * (-1 + 2 * (t - 0.64) / 0.36)
            lift = 0.0 if t < 0.64 else 0.085 * math.sin(math.pi * (t - 0.64) / 0.36)
        elif i in (1, 2):
            dx = -0.05
        foot = (px + dx * leg + (0.0 if not hind else -0.02), y, 0.045 + lift)
        if hind:
            stifle = (px + 0.07, y, top - 0.30)
            b.bone(hip, stifle, 0.115 * stout, 0.066 * stout)
            hock, end = _bent(stifle, (foot[0], foot[1], foot[2] + 0.03), 0.25 * leg, 0.27 * leg, (-1, 0, 0))
            b.bone(stifle, hock, 0.062 * stout, 0.033)
            b.bone(hock, end, 0.032, 0.023)
        else:
            b.bone((px, y * 0.9, top - 0.10), hip, 0.10 * stout, 0.080 * stout)
            knee, end = _bent(hip, (foot[0], foot[1], foot[2] + 0.03), 0.33 * leg, 0.27 * leg, (1, 0, 0.1))
            b.bone(hip, knee, 0.068 * stout, 0.035)
            b.bone(knee, end, 0.034, 0.024)
        b.bone(end, (end[0] + 0.012, y, foot[2] - 0.018), 0.027, 0.032)
    start = (f + 0.10, 0, top - 0.04)
    if down:
        poll = (f + 0.10 + neck[0] * 1.15, 0, 0.30)
        nose = (poll[0] + head[0] * 0.55, 0, 0.06)
    else:
        nod = 0.02 * math.sin(phase * math.tau * 2) if act == 'walk' else 0.0
        poll = (f + 0.10 + neck[0], 0, top + neck[1] + nod)
        nose = (poll[0] + head[0], 0, poll[2] - head[1])
    b.bone(start, ((start[0] + poll[0]) / 2, 0, (start[2] + poll[2]) / 2 - 0.01), 0.135 * thick, 0.10 * thick, 0.72)
    b.bone(((start[0] + poll[0]) / 2, 0, (start[2] + poll[2]) / 2 - 0.01), poll, 0.10 * thick, 0.075 * thick, 0.80)
    return poll, nose, top, r


def _place(x, y, z, face, act, who, thing=''):
    deg = {'e': 0, 's': 90, 'w': 180, 'n': 270, 1: 0, -1: 180}.get(face, face)
    return stage.place(x, y, z, deg, act, who, thing)


def ox(x, y, face=1, size=0.31, coat='redpied', step=0.0, z=0.0, long_horns=True, act='stand', phase=0.0, load=None, horns=None):
    """The long-horned ox of Egypt: tall, lean, small hump, wide lyre horns. horns: 'long', 'short', 'none'."""
    if not stage.wanted() or _place(x, y, z, face, act, 'ox' if long_horns else 'cow'):
        return
    b = Beast(x, y, z, face, size)
    poll, nose, top, back = _four(b, 'walk' if step else act, phase or step, neck=(0.27, 0.10), head=(0.22, 0.20), thick=1.05, belly=0.02)
    b.bone(poll, nose, 0.078, 0.046, 0.85)
    b.bone((0.30, 0, top + 0.02), (0.22, 0, top + 0.03), 0.09)                                    # hump
    b.bone((0.42, 0, top - 0.20), (0.62, 0, poll[2] - 0.17 if act != 'graze' else 0.24), 0.045, 0.03, 0.5)    # dewlap
    skin(b.bones, _coat(coat), cell=0.0055, soft=0.018 * size / 0.31)
    horns = horns or ('long' if long_horns else 'short')
    up = 1 if act != 'graze' else 0.6
    for q in (-1, 1):
        if horns != 'none':
            k = 1.0 if horns == 'long' else 0.42
            b.line([(poll[0], q * 0.05, poll[2] + 0.055), (poll[0] + 0.02, q * (0.05 + 0.13 * k), poll[2] + 0.10 * up), (poll[0] + 0.05, q * (0.05 + 0.19 * k), poll[2] + 0.055 + 0.26 * k * up),
                    (poll[0] + 0.03, q * (0.05 + 0.15 * k), poll[2] + 0.055 + 0.42 * k * up)], 0.025, 'horn', 0.25)
        b.line([(poll[0] - 0.03, q * 0.055, poll[2] + 0.01), (poll[0] - 0.05, q * 0.16, poll[2] - 0.01)], 0.030, _coat(coat), 0.5)
    sway = 0.03 * math.sin(phase * math.tau)
    b.line([(back - 0.07, 0, top - 0.02), (back - 0.125, sway, top - 0.24), (back - 0.12, sway * 1.6, 0.26)], 0.020, _coat(coat), 0.8)
    b.line([(back - 0.12, sway * 1.6, 0.27), (back - 0.12, sway * 1.8, 0.16)], 0.032, 'hair', 0.4)
    return b


def donkey(x, y, face=1, size=0.235, load=None, step=0.0, z=0.0, act='stand', phase=0.0):
    """A donkey; load: material of the two panniers or bundles it carries."""
    if not stage.wanted() or _place(x, y, z, face, act, 'donkey', load if isinstance(load, str) else ''):
        return
    b = Beast(x, y, z, face, size)
    poll, nose, top, back = _four(b, 'walk' if step else act, phase or step, neck=(0.24, 0.27), head=(0.24, 0.22), stout=0.92, thick=0.95)
    b.bone(poll, nose, 0.080, 0.050, 0.8)
    skin(b.bones, _coat('ass'), cell=0.0048, soft=0.013)
    ball(*b.at((nose[0] + 0.005, 0, nose[2])), 0.055 * size, _coat('white'), n=8)
    for q in (-1, 1):
        b.line([(poll[0] - 0.02, q * 0.04, poll[2] + 0.05), (poll[0] - 0.045, q * 0.075, poll[2] + 0.17), (poll[0] - 0.03, q * 0.085, poll[2] + 0.28)], 0.034, _coat('ass'), 0.35)
    b.line([(poll[0] - 0.05, 0, poll[2] + 0.07), (0.44, 0, top + 0.16), (0.30, 0, top + 0.08)], 0.026, 'hair', 0.9)
    b.line([(back - 0.07, 0, top - 0.03), (back - 0.11, 0, top - 0.25), (back - 0.10, 0, 0.30)], 0.020, _coat('ass'), 1.1)
    if load:
        for q in (-1, 1):
            c = [((p[0], p[1], p[2])) for p in ((-0.20, q * 0.27, top - 0.14), (0.18, q * 0.27, top - 0.14))]
            skin([(b.at(c[0]), b.at(c[1]), 0.15 * size, 0.15 * size)], load, cell=0.006, name='load')
        b.line([(0, -0.2, top - 0.02), (0, 0, top + 0.10), (0, 0.2, top - 0.02)], 0.06, 'linen', 1.0)
    return b


def goat(x, y, face=1, size=0.16, coat='goat', z=0.0, act='stand', phase=0.0):
    if not stage.wanted() or _place(x, y, z, face, act, 'goat'):
        return
    b = Beast(x, y, z, face, size)
    poll, nose, top, back = _four(b, act, phase, neck=(0.20, 0.27), head=(0.20, 0.14), stout=0.95, thick=0.8)
    b.bone(poll, nose, 0.078, 0.045, 0.85)
    skin(b.bones, _coat(coat), cell=0.0036, soft=0.010)
    for q in (-1, 1):
        b.line([(poll[0], q * 0.035, poll[2] + 0.06), (poll[0] - 0.08, q * 0.09, poll[2] + 0.22), (poll[0] - 0.12, q * 0.17, poll[2] + 0.34)], 0.030, 'horn', 0.3)
        b.line([(poll[0] - 0.02, q * 0.05, poll[2] + 0.02), (poll[0] - 0.02, q * 0.13, poll[2] - 0.08)], 0.030, _coat(coat), 0.6)
    b.line([(nose[0] - 0.05, 0, nose[2] - 0.03), (nose[0] - 0.06, 0, nose[2] - 0.15)], 0.022, _coat(coat), 0.3)
    b.line([(back - 0.08, 0, top - 0.02), (back - 0.14, 0, top + 0.06)], 0.028, _coat(coat), 0.5)


def sheep(x, y, face=1, size=0.16, coat='wool', z=0.0, act='stand', phase=0.0, horns='spiral'):
    """The old long-legged hair sheep with level spiral horns; horns='curl' for the later fat-tailed breed."""
    if not stage.wanted() or _place(x, y, z, face, act, 'sheep'):
        return
    b = Beast(x, y, z, face, size)
    poll, nose, top, back = _four(b, act, phase, neck=(0.21, 0.20), head=(0.20, 0.13), stout=1.05 if horns == 'spiral' else 1.18, thick=0.95)
    b.bone(poll, nose, 0.080, 0.045, 0.85)
    skin(b.bones, _coat(coat), cell=0.0036, soft=0.010)
    for q in (-1, 1):
        if horns == 'spiral':
            pts = [(poll[0] - 0.01 + 0.03 * math.sin(t * 2.2), q * (0.05 + 0.075 * t), poll[2] + 0.05 + 0.03 * math.cos(t * 2.2)) for t in np.linspace(0, 4.6, 14)]
            b.line(pts, 0.026, 'horn', 0.3)
        else:
            pts = [(poll[0] - 0.03 - 0.09 * math.sin(t), q * (0.07 + 0.02 * t), poll[2] - 0.03 + 0.09 * math.cos(t)) for t in np.linspace(0.2, 4.6, 12)]
            b.line(pts, 0.034, 'horn', 0.35)
    b.line([(back - 0.07, 0, top - 0.04), (back - 0.12, 0, top - 0.26), (back - 0.11, 0, 0.26)], 0.03 if horns == 'spiral' else 0.07, _coat(coat), 0.6)


def pig(x, y, face=1, size=0.14, z=0.0, act='stand', phase=0.0):
    if not stage.wanted() or _place(x, y, z, face, act, 'pig'):
        return
    b = Beast(x, y, z, face, size)
    poll, nose, top, back = _four(b, act, phase, leg=0.72, stout=1.2, neck=(0.16, -0.02), head=(0.26, 0.12), thick=1.15)
    b.bone(poll, nose, 0.115, 0.05)
    skin(b.bones, _coat('swine'), cell=0.0036, soft=0.012)


def dog(x, y, face=1, size=0.13, coat='hound', z=0.0, act='stand', phase=0.0):
    """The lean hunting dog of the tomb pictures: prick ears, tightly curled tail."""
    if not stage.wanted() or _place(x, y, z, face, act, 'dog'):
        return
    b = Beast(x, y, z, face, size)
    poll, nose, top, back = _four(b, act, phase, stout=0.76, neck=(0.18, 0.24), head=(0.24, 0.07), thick=0.68, belly=-0.05)
    b.bone(poll, nose, 0.070, 0.030)
    skin(b.bones, _coat(coat), cell=0.003, soft=0.008)
    for q in (-1, 1):
        b.line([(poll[0] - 0.02, q * 0.04, poll[2] + 0.04), (poll[0] - 0.03, q * 0.055, poll[2] + 0.16)], 0.030, _coat(coat), 0.2)
    b.line([(back - 0.08 - 0.075 * math.sin(t), 0, top + 0.06 - 0.075 * math.cos(t)) for t in np.linspace(0, 5.2, 10)], 0.018, _coat(coat), 0.8)


def cat(x, y, face=1, size=0.075, coat='tabby', z=0.0, act='sit', phase=0.0):
    """A cat sitting upright, as in the pictures; act 'walk' for one that goes about."""
    if not stage.wanted() or _place(x, y, z, face, act, 'cat'):
        return
    b = Beast(x, y, z, face, size)
    if act == 'sit':
        b.bone((-0.12, 0, 0.24), (0.06, 0, 0.62), 0.22, 0.13)
        for q in (-1, 1):
            b.bone((0.10, q * 0.07, 0.52), (0.15, q * 0.07, 0.03), 0.06, 0.04)
            b.bone((-0.12, q * 0.14, 0.14), (0.10, q * 0.15, 0.05), 0.12, 0.05)
        head = (0.12, 0, 0.90)
        b.bone((0.06, 0, 0.66), head, 0.11, 0.12)
        tail = [(-0.28, 0, 0.08), (-0.20, 0.26, 0.05), (0.12, 0.28, 0.05)]
    else:
        poll, nose, top, back = _four(b, act, phase, stout=0.8, neck=(0.14, 0.10), head=(0.10, 0.02), thick=0.8)
        head = poll
        b.bone(poll, nose, 0.12, 0.08)
        tail = [(back - 0.08, 0, top), (back - 0.24, 0, top + 0.10), (back - 0.34, 0, top + 0.34)]
    skin(b.bones, _coat(coat), cell=0.0026, soft=0.006)
    for q in (-1, 1):
        b.line([(head[0], q * 0.06, head[2] + 0.08), (head[0] - 0.01, q * 0.085, head[2] + 0.22)], 0.05, _coat(coat), 0.1)
    b.line(tail, 0.04, _coat(coat), 0.7)


def goose(x, y, face=1, size=0.10, z=0.0, act='stand', phase=0.0, coat='greygoose'):
    """A grey goose of the farmyard, waddling when act is 'walk', feeding when it is 'graze'."""
    if not stage.wanted() or _place(x, y, z, face, act, 'goose'):
        return
    b = Beast(x, y, z, face, size)
    roll = 0.05 * math.sin(phase * math.tau) if act == 'walk' else 0.0
    b.bone((0.20, roll, 0.56), (-0.20, roll, 0.56), 0.22, 0.17, 0.9)
    b.bone((-0.20, roll, 0.58), (-0.50, roll, 0.62), 0.14, 0.035)
    head = (0.52, roll, 0.06) if act == 'graze' else (0.50, roll, 1.12)
    mid = (0.46, roll, 0.40) if act == 'graze' else (0.40, roll, 0.84)
    b.bone((0.26, roll, 0.62), mid, 0.12, 0.062)
    b.bone(mid, head, 0.060, 0.062)
    skin(b.bones, _coat(coat), cell=0.0032, soft=0.008)
    ball(*b.at((0.05, roll, 0.42)), 0.15 * size, _coat('white'), rx=0.2 * size, n=9)
    rod(b.at((head[0] + 0.03, roll, head[2])), b.at((head[0] + 0.19, roll, head[2] - 0.05)), 0.036 * size, 'beak', r2=0.012 * size)
    for q, late in ((-1, 0.0), (1, 0.5)):
        dx = 0.12 * math.sin((phase + late) * math.tau) if act == 'walk' else 0.0
        rod(b.at((0.0, q * 0.10, 0.40)), b.at((dx, q * 0.10, 0.02)), 0.028 * size, 'beak', n=5)
        ball(*b.at((dx + 0.05, q * 0.10, 0.015)), 0.05 * size, 'beak', rz=0.012 * size, n=6)
