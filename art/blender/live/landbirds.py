# SPDX-License-Identifier: GPL-3.0-or-later
"""The small birds of field, village and bank, all on one short-legged skeleton, and the crow and the raven, the same but larger. In the air: doves,
lapwings and their like on round quick wings, swallow, swift and bee-eater on narrow ones; crow and raven in hunters.py, on the broad wings of the kite.
Sizes and colours: docs/research/life/birds.md, by the name of each bird. At the greatest zoom a sparrow is four points
long: silhouette, colour and the way it moves carry it, so the bodies are plain.
"""
import copy

import numpy as np

from .bird import Bird, Wing
from .kit import body

DOVE = Bird('dove', 0.16, joints=dict(
    root=(-0.05, 0.500), hip=(0.020, 0.420), ankle=(-0.060, 0.170), toes=(0.0, 0.030), claw=(0.170, 0.0),
    neck=(0.260, 0.620), mid=(0.330, 0.720), nape=(0.330, 0.835), head=(0.375, 0.915), beak=(0.465, 0.905), tip=(0.580, 0.865), tail=(-0.450, 0.420), rump=(-0.95, 0.30), wing=(0.18, 0.600)),
    wide=0.105, ways=dict(walk=0.90, run=1.30, hop=1.2, lift=0.11, bob=1.0, waddle=4.0, folds=50.0, dip=30.0))
DOVE.module = __name__
DOVE.acts('stand alert walk run hop peck preen sleep call drink')
DOVE.rig.acts['probe'] = DOVE.rig.acts['peck']


def small(b, f=DOVE, breast=0.195, belly=0.200, neck=(0.150, 0.110, 0.095, 0.100), skull=0.108, throat=0, cap=0, wings=(1, 1), tail=1, end=-0.95, wide=0.085, low=None, bill=0.030, beak=None, thick=0.020, thigh=0.075, sag=0.02, back=None):
    """The common shape. Parts: 0 body, 1 wings, 2 bill and legs, 3 marks. `end`: x of the tail's tip, `wide`: half its breadth, `beak`: its tip,
    `back`: a part for the upper side, which is what one sees most of from above."""
    h, at = f.h, f.at
    f.fine(b, 0.036, 0.055)
    f.trunk(b, [((0.170, 0.560), breast), ((-0.120, 0.490), belly), ((-0.45, 0.420), belly * 0.46), ((-0.60, 0.395), 0.030)], flat=0.92)
    if back is not None:
        b.paint(back, lambda p: (p[:, 2] > 0.565 * h + 0.23 * p[:, 0]) & (p[:, 0] < 0.25 * h))
    f.throat(b, neck, part=throat, upper=cap, out=0.10)
    f.skull(b, skull, part=cap, flat=0.90, back=0.0)
    f.folded(b, [((0.170, 0.600), 0.090, 0.130), ((-0.200, 0.520), 0.095, 0.148), ((-0.640, 0.410), 0.024, 0.045)], wings, flat=0.42)
    if tail is not None:
        low = 0.30 if low is None else low
        rows = [[at((-0.42, 0.475), y) for y in (0.050, 0.0, -0.050)], [at((end * 0.55 - 0.42 * 0.45, 0.475 + (low - 0.475) * 0.55 + 0.02), y) for y in (wide * 0.85, 0.0, -wide * 0.85)], [at((end, low), y) for y in (wide, 0.0, -wide)]]
        b.sheet('tail', rows, part=tail, two=True)
    if bill:
        tip = beak or f.j['tip']
        a = np.array(f.j['beak'])
        c = np.array(tip)
        m = (a + c) / 2 + np.array([0, sag])
        b.tube('head', [at((a - (0.03, 0.0)).tolist()), at(m.tolist()), at(c.tolist())], [bill * h, bill * 0.66 * h, 0.0], part=2, sides=4)
    f.legs(b, thick=thick, thigh=thigh, feather=0)


def bars(h, x0, x1, n, off=0.0):
    """True in every second one of n stripes between x0 and x1, counted along the bird."""
    return lambda x: (x > x0 * h) & (x < x1 * h) & (np.floor((x / h - x0) / (x1 - x0) * 2 * n + off) % 2 == 0)


@body(DOVE.rig, 'dove', near=250, far=0)
def dove(b):
    """Small head, full breast, long tail, a mark at the throat; the white of the tail shows only in the air."""
    f, h = DOVE, DOVE.h
    small(b, neck=(0.150, 0.100, 0.078, 0.082), skull=0.088, end=-1.02, wide=0.080, back=1)
    b.paint(3, lambda p: (p[:, 0] > 0.27 * h) & (p[:, 2] < 0.76 * h) & (p[:, 2] > 0.68 * h))


@body(DOVE.rig, 'sparrow', near=240, far=0)
def sparrow(b):
    """Big head, stout bill, short tail; the cock with a black bib."""
    f, h = DOVE, DOVE.h
    small(b, breast=0.220, belly=0.215, neck=(0.180, 0.150, 0.135, 0.130), skull=0.140, cap=1, back=1, end=-0.84, wide=0.065, bill=0.052, beak=(0.600, 0.880), thick=0.024)
    b.paint(3, lambda p: (p[:, 0] > 0.30 * h) & (p[:, 2] < 0.87 * h) & (p[:, 2] > 0.66 * h) & (np.abs(p[:, 1]) < 0.09 * h))
    b.paint(0, lambda p: (p[:, 0] > 0.30 * h) & (p[:, 2] < 0.94 * h) & (p[:, 2] > 0.80 * h) & (np.abs(p[:, 1]) > 0.09 * h))


@body(DOVE.rig, 'lark', near=250, far=0)
def lark(b):
    """Earth-brown, with a pointed crest."""
    f = DOVE
    small(b, breast=0.205, belly=0.205, neck=(0.165, 0.135, 0.118, 0.118), skull=0.124, cap=1, back=1, end=-0.84, wide=0.062, bill=0.034, beak=(0.600, 0.880), thick=0.024)
    b.cone('head', f.at((0.40, 1.00)), f.at((0.285, 1.115)), 0.040 * f.h, 0.006 * f.h, part=1, fine=1.5)


@body(DOVE.rig, 'wagtail', near=230, far=0)
def wagtail(b):
    """Slim, high on its legs, the long tail never still."""
    f, h = DOVE, DOVE.h
    small(b, breast=0.175, belly=0.170, neck=(0.135, 0.115, 0.105, 0.108), skull=0.114, cap=3, back=1, end=-1.28, wide=0.045, low=0.36, bill=0.026, beak=(0.590, 0.885), thick=0.020)
    b.paint(0, lambda p: (p[:, 0] > 0.375 * h) & (p[:, 2] < 0.965 * h) & (p[:, 2] > 0.78 * h))
    b.paint(3, lambda p: (p[:, 0] > 0.20 * h) & (p[:, 2] < 0.755 * h) & (p[:, 2] > 0.64 * h))


@body(DOVE.rig, 'plover', near=240, far=0)
def plover(b):
    """The Egyptian plover: black cap, back and breast band, a white brow, buff below, grey wings. Under its other coat the sand-brown ringed plover."""
    f, h = DOVE, DOVE.h
    small(b, breast=0.195, belly=0.190, neck=(0.160, 0.130, 0.118, 0.122), skull=0.130, cap=3, end=-0.76, wide=0.065, bill=0.030, beak=(0.590, 0.875), thick=0.020)
    b.paint(3, lambda p: (p[:, 2] > 0.60 * h) & (np.abs(p[:, 1]) < 0.075 * h) & (p[:, 0] < 0.10 * h))
    b.paint(0, lambda p: (p[:, 0] > 0.27 * h) & (p[:, 2] < 0.90 * h) & (p[:, 2] > 0.73 * h))
    b.paint(3, lambda p: (p[:, 0] > 0.20 * h) & (p[:, 2] < 0.73 * h) & (p[:, 2] > 0.63 * h))
    b.pair('head', f.at((0.43, 0.985), 0.085), f.at((0.30, 0.985), 0.095), 0.030 * h, 0.018 * h, part='#e8e2d4', fine=1.8, soft=0.01 * h)


@body(DOVE.rig, 'quail', near=230, far=0)
def quail(b):
    """A round brown ball, hardly a tail."""
    f, h = DOVE, DOVE.h
    small(b, breast=0.235, belly=0.255, neck=(0.200, 0.140, 0.105, 0.098), skull=0.102, back=1, end=-0.66, wide=0.050, low=0.38, bill=0.036, beak=(0.545, 0.865), thick=0.024)
    for y in (0.085, -0.085):
        b.tube('root', [f.at((0.16, 0.755), y), f.at((-0.14, 0.725), y * 1.15), f.at((-0.46, 0.565), y * 0.8)], [0.014 * h, 0.018 * h, 0.0], part=3, sides=3, far=False)


@body(DOVE.rig, 'sandgrouse', near=240, far=0)
def sandgrouse(b):
    """Like a stout short-legged dove, sand-coloured, dark below, the tail ends in a needle."""
    f, h = DOVE, DOVE.h
    small(b, breast=0.215, belly=0.225, neck=(0.170, 0.115, 0.090, 0.090), skull=0.096, back=1, tail=1, end=-0.80, wide=0.055, low=0.34, bill=0.034, beak=(0.550, 0.870), thick=0.026, thigh=0.095)
    b.tube('tail', [f.at((-0.72, 0.36)), f.at((-1.16, 0.27))], [0.022 * h, 0.0], part=1, sides=3)
    b.paint(3, lambda p: (p[:, 2] < 0.41 * h) & (p[:, 0] < 0.16 * h) & (p[:, 0] > -0.50 * h))
    b.paint(3, lambda p: (p[:, 0] > 0.20 * h) & (p[:, 2] < 0.66 * h) & (p[:, 2] > 0.60 * h))


@body(DOVE.rig, 'hoopoe', near=300, far=0)
def hoopoe(b):
    """Pinkish orange, black and white bars on wings and tail, a crest laid back over the nape, a long thin bent bill."""
    f, h, at = DOVE, DOVE.h, DOVE.at
    small(b, breast=0.175, belly=0.170, neck=(0.140, 0.110, 0.096, 0.098), skull=0.100, end=-0.98, wide=0.070, bill=0, thick=0.018)
    b.tube('head', [at((0.44, 0.915)), at((0.60, 0.905)), at((0.76, 0.840))], [0.024 * h, 0.015 * h, 0.0], part=2, sides=4)
    b.sheet('head', [[at((0.43, 1.00)), at((0.36, 1.015))], [at((0.30, 1.115)), at((0.20, 1.045))]], part=0)
    b.sheet('head', [[at((0.30, 1.115)), at((0.20, 1.045))], [at((0.245, 1.150)), at((0.135, 1.060))]], part=1)
    band = bars(h, -0.56, 0.10, 4)
    b.paint(3, lambda p: (np.abs(p[:, 1]) > 0.095 * h) & band(p[:, 0]) & (p[:, 2] > 0.36 * h))
    b.sheet('tail', [[at((-0.72, 0.385), y) for y in (0.068, 0.0, -0.068)], [at((-0.80, 0.360), y) for y in (0.070, 0.0, -0.070)]], part=3)


def plovery(b, crest=False):
    """Lapwings: upright on longer legs, short-tailed, round-headed."""
    f, h, at = DOVE, DOVE.h, DOVE.at
    small(b, breast=0.185, belly=0.175, neck=(0.145, 0.105, 0.090, 0.094), skull=0.104, cap=3, back=1, end=-0.78, wide=0.070, bill=0.024, beak=(0.570, 0.880), thick=0.018, thigh=0.065)
    b.paint(3, lambda p: (p[:, 0] > 0.15 * h) & (p[:, 2] > 0.44 * h) & (np.abs(p[:, 1]) < 0.115 * h) & (p[:, 2] < 0.80 * h))
    b.paint(0, lambda p: (np.abs(p[:, 1]) > 0.060 * h) & (p[:, 2] < 0.955 * h) & (p[:, 2] > 0.72 * h) & (p[:, 0] > 0.20 * h) & (p[:, 0] < 0.44 * h))
    if crest:
        b.tube('head', [at((0.34, 0.995)), at((0.22, 1.055)), at((0.10, 1.165))], [0.022 * h, 0.014 * h, 0.0], part=3, sides=3)


@body(DOVE.rig, 'lapwing', near=250, far=0)
def lapwing(b):
    plovery(b)


@body(DOVE.rig, 'northlapwing', near=260, far=0)
def northlapwing(b):
    plovery(b, crest=True)


@body(DOVE.rig, 'kingfisher', near=250, far=0)
def kingfisher(b):
    """Great head, dagger bill, hardly any legs; black and white, or blue and chestnut."""
    f, h, at = DOVE, DOVE.h, DOVE.at
    small(b, breast=0.185, belly=0.170, neck=(0.165, 0.150, 0.140, 0.138), skull=0.140, cap=1, back=1, end=-0.82, wide=0.070, bill=0.046, beak=(0.840, 0.870), thick=0.016, thigh=0.055, sag=0.012)
    b.cone('head', at((0.33, 1.01)), at((0.205, 1.045)), 0.060 * h, 0.014 * h, part=1, fine=1.5)
    b.paint(0, lambda p: (p[:, 0] > 0.29 * h) & (p[:, 2] < 0.84 * h) & (p[:, 2] > 0.70 * h))
    b.paint(3, lambda p: (p[:, 0] > 0.20 * h) & (p[:, 2] < 0.685 * h) & (p[:, 2] > 0.60 * h))


@body(DOVE.rig, 'swallow', near=230, far=0)
def swallow(b):
    """Sits seldom, for mud or on a wall: long wings crossed over a forked tail."""
    f, h, at = DOVE, DOVE.h, DOVE.at
    small(b, breast=0.175, belly=0.165, neck=(0.150, 0.125, 0.112, 0.112), skull=0.116, cap=1, back=1, tail=None, bill=0.030, beak=(0.530, 0.880), thick=0.016, thigh=0.05)
    b.paint(3, lambda p: (p[:, 0] > 0.29 * h) & (p[:, 2] < 0.90 * h) & (p[:, 2] > 0.66 * h) & (np.abs(p[:, 1]) < 0.105 * h))
    b.tube('tail', [at((-0.40, 0.44), 0.040), at((-0.75, 0.37), 0.060), at((-1.25, 0.27), 0.095)], [0.030 * h, 0.018 * h, 0.0], part=1, sides=3, both=True)


@body(DOVE.rig, 'beeeater', near=240, far=0)
def beeeater(b):
    """Slim, bent bill, a black stripe through the eye, two feathers standing out of the middle of the tail."""
    f, h, at = DOVE, DOVE.h, DOVE.at
    small(b, breast=0.160, belly=0.150, neck=(0.135, 0.110, 0.100, 0.102), skull=0.106, cap=1, end=-0.96, wide=0.052, low=0.24, bill=0.028, beak=(0.700, 0.810), sag=0.035, thick=0.015, thigh=0.05)
    b.tube('tail', [at((-0.90, 0.26)), at((-1.20, 0.19))], [0.014 * h, 0.0], part=1, sides=3)
    b.paint(3, lambda p: (p[:, 0] > 0.30 * h) & (p[:, 2] < 0.875 * h) & (p[:, 2] > 0.77 * h) & (np.abs(p[:, 1]) < 0.12 * h))
    b.pair('head', at((0.46, 0.925), 0.075), at((0.33, 0.925), 0.095), 0.024 * h, 0.018 * h, part='#1d1b1a', fine=1.8, soft=0.01 * h)


@body(DOVE.rig, 'crow', near=300, far=100)
def crow(b):
    """Grey body, black head, throat, wings and tail; walks well, head high. The raven is all black, larger and heavier in the bill."""
    f = DOVE
    small(b, breast=0.180, belly=0.185, neck=(0.150, 0.110, 0.096, 0.098), skull=0.104, throat=1, cap=1, end=-0.90, wide=0.075, bill=0.044, beak=(0.665, 0.860), sag=0.022, thick=0.024, thigh=0.085)


# ---------------------------------------------------------------- in the air

DOVE_UP = Wing('dove-wing', 0.27, 0.50, joints=dict(neck=(0.170, 0.010), nape=(0.245, 0.018), head=(0.310, 0.026), tail=(-0.200, 0.0), legs=(-0.10, -0.05)), chord=0.340, sweep=0.08,
               ways=dict(beat=42.0, speed=14.0, beats=6.0, held=4.0, up=8.0))
DOVE_UP.module = __name__
DOVE_UP.acts('fly glide rise land hover')
DOVE_UP.rig.acts['stand'] = DOVE_UP.rig.acts['glide']

SWALLOW_UP = Wing('swallow-wing', 0.18, 0.32, joints=dict(neck=(0.190, 0.008), nape=(0.255, 0.012), head=(0.310, 0.016), tail=(-0.140, 0.0), legs=(-0.08, -0.04)), chord=0.235, sweep=0.30,
                  ways=dict(beat=36.0, speed=10.0, beats=8.0, held=2.0, up=5.0))
SWALLOW_UP.module = __name__
SWALLOW_UP.acts('fly glide land')
SWALLOW_UP.rig.acts['stand'] = SWALLOW_UP.rig.acts['glide']


def small_up(b, f=DOVE_UP, thick=1.0, skull=0.060, cap=0, throat=0, back=1, edge=None, width=0.08, chord=None, half=None, sweep=None, tail=1, root=-0.20, end=-0.50, wide=0.115, fork=0.0, corner=None, band=0.04, beak=0.13, bill=0.020, fingers=3, belly=0, mantle=None, corners=False):
    """Parts as on the ground: 0 body, 1 wings, 2 bill, 3 marks."""
    h = f.h
    f.fine(b, 0.024, 0.038)
    f.trunk(b, [((0.110, -0.015), 0.100 * thick), ((-0.060, -0.012), 0.104 * thick), ((-0.24, 0.0), 0.040 * thick)], part=belly)
    b.paint(back if mantle is None else mantle, lambda p: (p[:, 2] > 0.030 * h) & (p[:, 0] < 0.17 * h))
    f.ahead(b, (0.082 * thick, skull * 0.86, skull * 0.92), skull, part=throat, upper=cap)
    g = copy.copy(f)
    g.chord, g.half, g.sweep = chord or f.chord, half or f.half, f.sweep if sweep is None else sweep
    g.wing(b, part=back, edge=edge, width=width, fingers=fingers, few=True)
    f.fan(b, root, end, wide, part=tail, fork=fork, edge=corner, band=band, corners=corners)
    if beak:
        f.beak(b, [(skull * 0.8, 0.0), (skull * 0.8 + beak, -0.014)], bill, sides=3)


@body(DOVE_UP.rig, 'dove-wing', near=230, far=0)
def dove_up(b):
    """The tail spread like a fan, white at its corners."""
    small_up(b, skull=0.052, edge='#5f5550', width=0.06, end=-0.54, wide=0.150, corner=3, corners=True, band=0.085, beak=0.075, bill=0.016)


def finch_up(b):
    small_up(b, thick=1.12, skull=0.076, cap=1, chord=0.36, half=0.72, end=-0.46, wide=0.080, beak=0.07, bill=0.026)


for name in ('sparrow', 'lark'):
    body(DOVE_UP.rig, f'{name}-wing', near=200, far=0)(finch_up)


@body(DOVE_UP.rig, 'wagtail-wing', near=210, far=0)
def wagtail_up(b):
    small_up(b, thick=0.88, skull=0.060, cap=3, chord=0.30, half=0.72, edge=3, width=0.05, end=-0.66, wide=0.060, corner=0, band=0.10, beak=0.07, bill=0.014)


@body(DOVE_UP.rig, 'plover-wing', near=220, far=0)
def plover_up(b):
    """The open wing flashes black and white."""
    small_up(b, thick=1.0, skull=0.066, cap=3, back=0, edge=3, width=0.09, chord=0.34, half=0.98, sweep=0.14, end=-0.42, wide=0.085, beak=0.07, bill=0.016)
    b.paint(3, lambda p: (p[:, 2] > 0.045 * DOVE_UP.h) & (np.abs(p[:, 1]) < 0.045 * DOVE_UP.h) & (p[:, 0] < 0.17 * DOVE_UP.h))


@body(DOVE_UP.rig, 'quail-wing', near=200, far=0)
def quail_up(b):
    small_up(b, thick=1.34, skull=0.060, chord=0.32, half=0.86, end=-0.36, wide=0.060, beak=0.05, bill=0.020)


@body(DOVE_UP.rig, 'sandgrouse-wing', near=220, far=0)
def sandgrouse_up(b):
    small_up(b, thick=1.20, skull=0.054, chord=0.30, half=1.02, sweep=0.20, edge=3, width=0.045, end=-0.42, wide=0.085, beak=0.05, bill=0.018, fingers=2)
    b.tube('tail', [DOVE_UP.at((-0.38, 0.0)), DOVE_UP.at((-0.60, -0.005))], [0.012 * DOVE_UP.h, 0.0], part=1, sides=3)


def stripe(b, f, u, wide, part, out=0.62, inner=0.075, lift=0.056):
    """A stripe along the spread wing, `u` behind its leading edge and `wide` broad, laid just over it."""
    (ax, ay), (ex, ey), (wx, wy) = f.bone
    rows = [[np.array([x - u * 0.94, y, lift]) * f.h, np.array([x - (u + wide) * 0.94, y, lift - 0.010]) * f.h] for y, x in ((inner, ax + 0.03), (ey + 0.06, ex + 0.03), (wy + 0.02, wx + 0.02), (out, wx - 0.02))]
    b.sheet(['root', 'foreR', 'handR', 'handR'], rows, part=part, both=True, wind=[0, 0.02, 0.05, 0.1])


@body(DOVE_UP.rig, 'hoopoe-wing', near=300, far=0)
def hoopoe_up(b):
    """Like a great moth: broad round black wings with white bars, orange only in front."""
    f = DOVE_UP
    small_up(b, thick=0.88, skull=0.050, back=1, mantle=0, chord=0.40, half=0.80, end=-0.50, wide=0.100, beak=0.20, bill=0.014)
    stripe(b, f, -0.004, 0.085, 0, out=0.40)
    for u in (0.125, 0.215, 0.305):
        stripe(b, f, u, 0.042, 3, out=0.70 if u < 0.2 else 0.52)
    b.sheet('tail', [[f.at((x, 0.016), y) for y in (0.082, 0.0, -0.082)] for x in (-0.37, -0.41)], part=3)


def lapwing_up(b):
    """Broad round wings that flicker black and white, the black tail band."""
    small_up(b, thick=0.92, skull=0.054, cap=3, throat=3, back=1, edge=3, width=0.19, chord=0.40, half=1.12, end=-0.42, wide=0.105, tail=0, corner=3, band=0.07, beak=0.07, bill=0.013, fingers=4)


for name in ('lapwing', 'northlapwing'):
    body(DOVE_UP.rig, f'{name}-wing', near=240, far=0)(lapwing_up)


@body(DOVE_UP.rig, 'kingfisher-wing', near=230, far=0)
def kingfisher_up(b):
    small_up(b, thick=0.96, skull=0.074, cap=1, edge=3, width=0.09, chord=0.32, half=0.84, end=-0.46, wide=0.085, corner=3, band=0.05, beak=0.21, bill=0.026)
    stripe(b, DOVE_UP, 0.10, 0.075, 0, out=0.66)


@body(SWALLOW_UP.rig, 'swallow-wing', near=200, far=0)
def swallow_up(b):
    """Long pointed wings, the tail a deep fork."""
    f = SWALLOW_UP
    small_up(b, f, thick=0.80, skull=0.060, cap=1, throat=3, tail=1, root=-0.14, end=-0.58, wide=0.105, fork=0.30, beak=0.03, bill=0.018, fingers=2)


@body(SWALLOW_UP.rig, 'swift-wing', near=170, far=0)
def swift_up(b):
    """A sickle."""
    f = SWALLOW_UP
    small_up(b, f, thick=0.84, skull=0.058, cap=1, throat=3, half=1.30, chord=0.200, sweep=0.52, tail=1, root=-0.16, end=-0.44, wide=0.055, fork=0.08, beak=0, fingers=1)


@body(SWALLOW_UP.rig, 'beeeater-wing', near=220, far=0)
def beeeater_up(b):
    """Three-cornered wings, coppery, dark along the hind edge; the two middle feathers of the tail stand out."""
    f = SWALLOW_UP
    small_up(b, f, thick=0.72, skull=0.052, cap=1, throat=3, edge=2, width=0.030, half=0.84, chord=0.250, sweep=0.20, tail=1, root=-0.14, end=-0.44, wide=0.075, beak=0.130, bill=0.014, fingers=2)
    b.tube('tail', [f.at((-0.42, 0.004)), f.at((-0.60, 0.004))], [0.011 * f.h, 0.0], part=1, sides=3)


# The yellow wagtail comes through in flocks in spring and autumn; the white one winters here, each by itself.
body(DOVE.rig, 'yellowwagtail', near=230, far=0)(wagtail)
body(DOVE_UP.rig, 'yellowwagtail-wing', near=210, far=0)(wagtail_up)

ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]


EARLY, LATE, SOUTH, NORTH = [1, 2, 3, 4, 5, 6], [7, 8], [2, 6, 8], [1, 3, 4, 5, 7]


def coat(name, *colours, common=1.0, missions=ALWAYS, pied=0.0):
    return dict(name=name, colours=list(colours), pied=pied, common=common, missions=list(missions))


COATS = {
    # body, wings, bill and legs, marks at throat and tail. The laughing dove is sure only from about 2000 BC, the turtle dove from m2 on
    'dove': [coat('laughing', '#ab8d7d', '#8b7f78', '#7c4a48', '#d9cfc2', common=0.67, missions=LATE),
             coat('turtle', '#b2907f', '#86623f', '#8a4c44', '#ddd3c4', common=0.82, missions=EARLY),
             coat('turtle, some', '#b2907f', '#86623f', '#8a4c44', '#ddd3c4', common=0.19, missions=LATE),
             coat('rock', '#8b9097', '#a2a6aa', '#8f4f49', '#53605f', common=0.18, missions=EARLY),
             coat('rock, some', '#8b9097', '#a2a6aa', '#8f4f49', '#53605f', common=0.14, missions=LATE)],
    'sparrow': [coat('cock', '#b5a78f', '#7d5a3c', '#4a4038', '#2b2521', common=0.45, pied=0.2), coat('hen', '#ab9c84', '#86704f', '#75654f', '#ab9c84', common=0.55, pied=0.2)],
    'lark': [coat('crested', '#c2ab86', '#8a7150', '#8b7455', '#6b573d', pied=0.25)],
    'wagtail': [coat('white', '#e6e2d8', '#878c90', '#262423', '#232325')],
    'yellowwagtail': [coat('yellow', '#cfb23a', '#7f8250', '#2b2825', '#8a8450')],
    'plover': [coat('Egyptian', '#d7bd92', '#8f989d', '#7d8790', '#211f20', common=0.7), coat('ringed', '#e4dccb', '#9c8867', '#b37a3c', '#2d2723', common=0.3)],
    'quail': [coat('brown', '#a98c62', '#7a5f40', '#8a7456', '#d8c49a', pied=0.25)],
    'sandgrouse': [coat('sand', '#c5a877', '#b39663', '#6f6456', '#4f3a2a', pied=0.12)],
    # body, black, bill and legs, white
    'hoopoe': [coat('orange', '#c98a5e', '#262120', '#4a423c', '#e9e2d3')],
    'lapwing': [coat('spur-winged', '#ded8ca', '#a18a68', '#2a2625', '#232021')],
    'northlapwing': [coat('northern', '#e2ddd0', '#34443c', '#6d4a40', '#1f2322')],
    # below, above, bill, breast band and wing marks
    'kingfisher': [coat('pied', '#e8e3d6', '#2a2928', '#1f1d1c', '#312f2e', common=0.8, pied=0.35), coat('common', '#b0673a', '#2f7f95', '#2a2524', '#b0673a', common=0.2)],
    'swallow': [coat('home', '#9a5636', '#232b3a', '#1f1c1b', '#7d3d28', common=0.75), coat('passing', '#dccdb0', '#232b3a', '#1f1c1b', '#8a4229', common=0.25)],
    'swift': [coat('pallid', '#6e6356', '#5d5348', '#2a2622', '#b8ad9a')],
    # the little green one lives in the south only
    'beeeater': [coat('little green', '#788d4c', '#6a8047', '#26221f', '#5f9c74', common=0.44, missions=SOUTH),
                 coat('blue-cheeked', '#718e52', '#5e8350', '#26221f', '#a8643c', common=0.5, missions=NORTH), coat('European', '#4f93a0', '#96542f', '#26221f', '#d8b444', common=0.5, missions=NORTH),
                 coat('blue-cheeked, some', '#718e52', '#5e8350', '#26221f', '#a8643c', common=0.28, missions=SOUTH), coat('European, some', '#4f93a0', '#96542f', '#26221f', '#d8b444', common=0.28, missions=SOUTH)],
}
for name in list(COATS):
    COATS[f'{name}-wing'] = COATS[name]
COATS['crow'] = [coat('hooded', '#96918a', '#262426', '#1f1d1e', '#262426')]
COATS['raven'] = [coat('brown-necked', '#2a2625', '#232122', '#1c1a1a', '#3a2f2a')]
body(DOVE.rig, 'raven', near=300, far=100)(crow)
