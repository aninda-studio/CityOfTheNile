# SPDX-License-Identifier: GPL-3.0-or-later
"""What people carry and work with. A thing hangs on a bone of its bearer and is described where the resting body holds it; the act does the rest.

    LOADS are named by what and how: `basket-head`, `sack-shoulder`, `pots-yoke`, `jar-hands`, `duck-bag`. The second word is the act that bears it (going.py).
    TOOLS lie along +x through the resting right fist, and the act turns the hand: `staff`, `sickle`, `hoe`.

The old take the things of grown people (their bones lie alike: `sharesThings` in src/life/ids.ts); for the young some are made again in their size, `basket-head-youth`.
Shapes and measures: docs/research/visual/people-animals.md, part 2, and docs/research/visual/crafts-goods.md.
"""
import math

import numpy as np

from .builds import ADULT, YOUTH
from .craft import LEVER
from .field import BLADE, HANDLE, NARROW
from .kit import body
from .pose import turning

WOOD, DARK, POT, PALE, BLACK = '#8c6a48', '#6c4e33', '#a4603e', '#c6b08a', '#3a241a'
CANE, RIB, LINEN, MUD, BRICK = '#b8965a', '#7a5a34', '#ddd3be', '#66523f', '#8d775c'
COPPER, FLINT, REED, STRAW, BREAD = '#a9683f', '#cbc3b0', '#8f9a58', '#c4a765', '#b4854a'
DOUGH, FISH, HIDE, STONE, LIME = '#dccaa4', '#8f978f', '#75503a', '#56534c', '#d6ccb6'
ROPE, GRAIN, GREEN, WHITE, FIG = '#a48b60', '#c39f4e', '#6f8646', '#e8e0d0', '#5d3a44'
MAT, RUSH = '#b79d62', '#94793f'                                  # as in laid.py
LOAF, CRUST = '#8d6a45', '#6f4f33'                                # emmer bread: brown, darker where it lay on the embers
M = 1 / 1.65                                                      # a metre, as a share of the height of a grown man


def thing(name, near, far, kind='load', mirror=False, young=False):
    """A load or a tool, fn(f, b); `young`: also in the size of a child of nine."""
    def keep(fn):
        body(ADULT.rig, name, near=near, far=far, kind=kind, mirror=mirror)(lambda b: fn(ADULT, b))
        if young:
            body(YOUTH.rig, name + '-youth', near=near, far=far, kind=kind, mirror=mirror)(lambda b: fn(YOUTH, b))
        return fn
    return keep


def tool(name, near, far, young=False):
    return thing(name, near, far, 'tool', young=young)


# ---------------------------------------------------------------- simple parts

def rod(f, b, bone, a, c, r=0.0075, part=WOOD, sides=4, far=True, end=None):
    """A stick from a to c, half as thick as `r` says; `end`: its thickness at c."""
    b.tube(bone, [f.at(a), f.at(c)], [r * f.h, (r if end is None else end) * f.h], part=part, sides=sides, tip=False, closed=True, far=far)


def turned(f, b, bone, at, profile, part, sides=8, axis=(0, 0, 1), far=True):
    """A turned thing, its measures in shares of the height."""
    b.lathe(bone, f.at(at), [(r * f.h, z * f.h) for r, z in profile], part=part, sides=sides, axis=axis, far=far)


def jar(f, b, bone, at, tall=0.24, part=POT, sides=9, axis=(0, 0, 1), wide=1.0):
    """A round-bottomed water jar standing at `at`."""
    k, w = tall / 0.246, wide * tall / 0.246
    turned(f, b, bone, at, [(0.0, 0.0), (0.060 * w, 0.026 * k), (0.090 * w, 0.085 * k), (0.080 * w, 0.145 * k), (0.040 * w, 0.190 * k), (0.034 * w, 0.215 * k), (0.049 * w, 0.240 * k), (0.030 * w, 0.236 * k)],
           part, sides, axis)
    way = np.asarray(axis, float) / np.linalg.norm(axis)
    turned(f, b, bone, tuple(np.asarray(at) + way * 0.228 * k), [(0.036 * w, 0.0), (0.0, 0.001)], BLACK, 5, axis, far=False)


def basket(f, b, bone, at, low, wide, tall, part=CANE, fill=None, sides=9, heap=0.35):
    """A round basket, `low` and `wide` its half breadths at the foot and the brim."""
    turned(f, b, bone, at, [(0.0, 0.0), (low, 0.004), (wide, tall), (wide * 0.92, tall)], part, sides)
    turned(f, b, bone, at, [(wide * 0.995, tall * 0.78), (wide * 1.05, tall), (wide * 0.93, tall * 1.02)], RIB, sides, far=False)
    if fill:
        turned(f, b, bone, (at[0], at[1], at[2] + tall * 0.94), [(wide * 0.93, 0.0), (wide * 0.60, wide * heap * 0.7), (0.0, wide * heap)], fill, max(5, sides - 2))


def heaped(f, b, bone, at, places, size, part, flat=0.62, sides=5):
    """Loaves, fruit, lumps: low domes at (x, y, z) from `at`."""
    for k, (x, y, z) in enumerate(places):
        r = size * (1 + 0.14 * math.sin(k * 2.7))
        turned(f, b, bone, (at[0] + x, at[1] + y, at[2] + z), [(r * 0.86, 0.0), (r, r * flat * 0.5), (r * 0.55, r * flat), (0.0, r * flat * 1.12)], part, sides)


def block(f, b, bone, at, size, part, far=True):
    """A box with its middle at `at`."""
    c, s = np.asarray(at, float) * f.h, np.asarray(size, float) * f.h / 2
    p = [c + s * (x, y, z) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    b.solid(bone, p, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (3, 2, 6, 7), (1, 3, 7, 5), (2, 0, 4, 6)], part=part, far=far)


def bundle(f, b, bone, line, r, part, ties=(0.25, 0.75), sides=7, ends=1.25, tie=RIB):
    """Stalks tied together: a fat rope of them that spreads at the ends."""
    line = np.asarray(line, float) * f.h
    n = len(line)
    thick = [r * f.h * (ends if k in (0, n - 1) else 1.0) for k in range(n)]
    b.tube(bone, line, thick, part=part, sides=sides, tip=False, closed=True)
    along = np.linspace(0, 1, n)
    for t in ties:
        c = np.array([np.interp(t, along, line[:, k]) for k in range(3)])
        way = np.array([np.interp(min(1, t + 0.03), along, line[:, k]) for k in range(3)]) - c
        b.tube(bone, [c - way, c + way], r * 1.07 * f.h, part=tie, sides=sides, tip=False, far=False)


def grip(f):
    return f.p['palm']


# ---------------------------------------------------------------- on the head

TOP = 0.990                                                       # where a load rests on the crown


def ring(f, b):
    """The pad of cloth between the head and what stands on it."""
    turned(f, b, 'head', (f.p['crown'][0], 0, TOP - 0.002), [(0.026, 0.0), (0.046, 0.005), (0.046, 0.015), (0.028, 0.018)], LINEN, 7, far=False)


@thing('basket-head', 200, 60, young=True)
def basket_head(f, b):
    """A round basket of bread and vegetables."""
    ring(f, b)
    x, _, z = at = (f.p['crown'][0], 0.0, TOP + 0.012)
    basket(f, b, 'head', at, 0.095, 0.142, 0.088)
    turned(f, b, 'head', (x, 0.0, z + 0.052), [(0.126, 0.0), (0.0, 0.012)], RIB, 8)
    # flat loaves that lean on one another, and a bunch of onions with their green
    for k, (i, j, up, r, lean, way) in enumerate(((0.058, 0.030, 0.070, 0.062, 24, 200), (-0.050, 0.048, 0.072, 0.058, 20, 310), (-0.040, -0.052, 0.074, 0.060, 26, 70), (0.010, 0.000, 0.092, 0.056, 12, 120))):
        a, w = math.radians(lean), math.radians(way)
        turned(f, b, 'head', (x + i, j, z + up), [(r * 0.84, 0.0), (r, 0.009), (r * 0.80, 0.021), (0.0, 0.027)], LOAF if k % 3 else CRUST, 7, axis=(math.sin(a) * math.cos(w), math.sin(a) * math.sin(w), math.cos(a)))
    for k, (i, j) in enumerate(((0.066, -0.070), (0.044, -0.086), (0.086, -0.050))):
        b.tube('head', [f.at((x + i, j, z + 0.084)), f.at((x + i * 1.35, j * 1.30, z + 0.104)), f.at((x + i * 1.9, j * 1.62, z + 0.070))], [0.017 * f.h, 0.010 * f.h, 0.004 * f.h], part=GREEN, sides=4, tip=False, closed=True, far=k == 0)


@thing('grain-head', 120, 50, young=True)
def grain_head(f, b):
    """A round basket of grain on its way into the store or out of it."""
    ring(f, b)
    x, _, z = at = (f.p['crown'][0], 0.0, TOP + 0.012)
    basket(f, b, 'head', at, 0.095, 0.142, 0.088)
    turned(f, b, 'head', (x, 0.0, z + 0.064), [(0.131, 0.0), (0.0, 0.004)], '#8f7340', 9)
    turned(f, b, 'head', (x + 0.012, -0.016, z + 0.064), [(0.104, 0.0), (0.070, 0.022), (0.022, 0.040), (0.0, 0.041)], '#ad8c4c', 8)


@thing('cane-head', 170, 56)
def cane_head(f, b):
    """The tapering box of canes with dark ribs of the women who bring food, m4 to m7; the neck of a jar and loaves look out."""
    ring(f, b)
    x, z, lo, hi, tall = f.p['crown'][0], TOP + 0.010, 0.092, 0.150, 0.205
    square = lambda r, h: [f.at((x + r * i, r * j, z + h)) for i, j in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    low, high = square(lo, 0), square(hi, tall)
    b.solid('head', low + high, [(3, 2, 1, 0)] + [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)] + [(4, 5, 6, 7)], part=CANE)
    for k in range(4):
        b.tube('head', [low[k], high[k]], 0.008 * f.h, part=RIB, sides=3, tip=False, far=False)
        for h in (0.45, 1.0):
            one, two = (np.array(low[q]) * (1 - h) + np.array(high[q]) * h for q in (k, (k + 1) % 4))
            b.tube('head', [one, two], 0.007 * f.h, part=RIB, sides=3, tip=False, far=False)
    heaped(f, b, 'head', (x, 0, z + tall), [(0.070, 0.060, -0.01), (0.075, -0.055, -0.01), (-0.075, 0.050, -0.01)], 0.058, BREAD, flat=0.9)
    jar(f, b, 'head', (x - 0.060, -0.060, z + tall - 0.085), 0.170, PALE, 7)


@thing('mortar-head', 90, 40)
def mortar_head(f, b):
    """Wet mud in a shallow basket, carried up to the bricklayers."""
    ring(f, b)
    basket(f, b, 'head', (f.p['crown'][0], 0.0, TOP + 0.012), 0.085, 0.130, 0.068, fill=MUD, heap=0.42)


@thing('linen-head', 60, 24, young=True)
def linen_head(f, b):
    """Folded linen, going to the bank or coming from it."""
    x = f.p['crown'][0]
    for k, (w, y) in enumerate(((0.21, 0.004), (0.20, -0.004), (0.205, 0.002))):
        block(f, b, 'head', (x, y, TOP + 0.022 + 0.040 * k), (w * 0.86, w, 0.037), LINEN if k != 1 else '#cfc4ab', far=k < 2)


@thing('wood-head', 80, 24, young=True)
def wood_head(f, b):
    """Brushwood for the oven."""
    ring(f, b)
    x, z = f.p['crown'][0], TOP + 0.055
    bundle(f, b, 'head', [(x, -0.33, z + 0.006), (x, -0.12, z), (x, 0.12, z), (x, 0.33, z + 0.006)], 0.046, '#6f5a42', ties=(0.3, 0.7), sides=6, ends=1.45)


# ---------------------------------------------------------------- on the shoulder

TIP = 0.838                                                       # the top of the shoulder


@thing('sack-shoulder', 90, 36)
def sack_shoulder(f, b):
    """A sack of grain over the right shoulder."""
    line = [(0.215, 0.092, 0.800), (0.150, 0.092, 0.858), (0.030, 0.090, 0.915), (-0.095, 0.092, 0.878), (-0.180, 0.095, 0.800)]
    b.tube('chest', np.array(line) * f.h, [0.030 * f.h, 0.066 * f.h, 0.082 * f.h, 0.080 * f.h, 0.040 * f.h], part='#b39c69', sides=8, tip=False, closed=True)
    b.tube('chest', np.array([(0.205, 0.092, 0.810), (0.238, 0.092, 0.776)]) * f.h, [0.018 * f.h, 0.034 * f.h], part='#b39c69', sides=6, tip=False, closed=True, far=False)


@thing('jar-shoulder', 150, 50, young=True)
def jar_shoulder(f, b):
    """A big jar upright on the shoulder, held by its neck or foot."""
    up = f.p['arm'][2] + 0.034
    jar(f, b, 'chest', (-0.012, 0.128, up), 0.300, POT, 10, axis=(0.05, 0.10, 1.0))


@thing('box-shoulder', 40, 20)
def box_shoulder(f, b):
    """A flat wooden chest, 0.9 m long."""
    block(f, b, 'chest', (0.020, 0.105, TIP + 0.064), (0.545, 0.205, 0.118), '#a07c50')
    for x in (-0.16, 0.20):
        block(f, b, 'chest', (x, 0.105, TIP + 0.064), (0.022, 0.212, 0.125), DARK, far=False)


@thing('bricks-shoulder', 70, 24)
def bricks_shoulder(f, b):
    """Four or five dry bricks, both hands up to them (m8)."""
    for k, (x, y) in enumerate(((0.0, 0.110), (0.006, 0.113), (-0.004, 0.107), (0.003, 0.111))):
        block(f, b, 'chest', (0.010 + x, y, TIP + 0.030 + 0.056 * k), (0.225, 0.120, 0.052), BRICK if k % 2 else '#836d53', far=k in (0, 3))


@thing('beam-shoulder', 24, 12)
def beam_shoulder(f, b):
    """A squared beam or a plank of 2.4 m."""
    block(f, b, 'chest', (0.05, 0.098, TIP + 0.032), (1.45, 0.075, 0.058), '#96714a')


@thing('reeds-shoulder', 90, 30, young=True)
def reeds_shoulder(f, b):
    """Reeds, rushes or papyrus from the marsh."""
    bundle(f, b, 'chest', [(0.56, 0.112, 0.800), (0.20, 0.108, 0.872), (-0.12, 0.108, 0.892), (-0.52, 0.116, 0.838)], 0.056, REED, ties=(0.22, 0.60), ends=1.3)


@thing('sheaf-shoulder', 90, 30, young=True)
def sheaf_shoulder(f, b):
    """Grain or flax, tied round the middle."""
    bundle(f, b, 'chest', [(0.34, 0.104, 0.812), (0.10, 0.100, 0.892), (-0.12, 0.102, 0.888), (-0.36, 0.112, 0.800)], 0.058, STRAW, ties=(0.45, 0.55), ends=1.65, tie='#9b7f45')


@thing('mat-shoulder', 70, 22)
def mat_shoulder(f, b):
    """His sleeping mat, rolled up and tied twice: as long as it is broad when it lies (`mat` in laid.py), .68 m."""
    y, z, half, r = 0.104, TIP + 0.046, 0.34 * M, 0.040
    b.tube('chest', [f.at((0.02 - half, y, z - 0.004)), f.at((0.02 + half, y, z - 0.010))], r * f.h, part=MAT, sides=8, tip=False, closed=True)
    # The loose edge lies on the roll, and at the ends one sees how it is wound.
    b.sheet('chest', [[f.at((0.02 - half, y + s * r * math.cos(a), z + r * math.sin(a))), f.at((0.02 + half, y + s * r * math.cos(a), z - 0.006 + r * math.sin(a)))]
                      for s, a in ((1.05, 1.15), (1.20, 0.70), (1.24, 0.30))], part=RUSH, two=True, far=False)
    for x in (-0.55, 0.55):
        c = 0.02 + x * half
        b.tube('chest', [f.at((c - 0.009, y, z - 0.007)), f.at((c + 0.009, y, z - 0.007))], r * 1.10 * f.h, part=ROPE, sides=8, tip=False, far=False)


@thing('net-shoulder', 80, 30)
def net_shoulder(f, b):
    """The long net, folded, with its floats."""
    line = [(0.115, 0.098, 0.640), (0.120, 0.098, 0.800), (0.020, 0.094, 0.885), (-0.095, 0.100, 0.800), (-0.100, 0.102, 0.600)]
    b.tube('chest', np.array(line) * f.h, [0.052 * f.h, 0.046 * f.h, 0.034 * f.h, 0.048 * f.h, 0.056 * f.h], part='#8a7552', sides=7, tip=False, closed=True)
    for z, x in ((0.70, 0.158), (0.62, 0.150), (0.68, -0.140)):
        block(f, b, 'chest', (x, 0.100, z), (0.030, 0.050, 0.030), '#b79a6a', far=False)


# ---------------------------------------------------------------- on the yoke

ENDS = 0.415


def yoke(f, b, low, cords=1):
    """The stick across the shoulders and the cords at its ends, down to `low`."""
    z = f.p['neck'][2] + 0.018
    b.tube('chest', np.array([(-0.036, -ENDS, z - 0.018), (-0.036, -0.15, z), (-0.036, 0.15, z), (-0.036, ENDS, z - 0.018)]) * f.h, 0.0095 * f.h, part=WOOD, sides=4, tip=False, closed=True)
    for q in (1, -1):
        for k in range(cords):
            x = 0.0 if cords == 1 else (0.075, -0.075)[k]
            b.tube('chest', [f.at((-0.036, q * ENDS * 0.97, z - 0.018)), f.at((-0.036 + x, q * ENDS * 0.97, low))], 0.0045 * f.h, part=ROPE, sides=3, tip=False, far=k == 0)


@thing('pots-yoke', 230, 80)
def pots_yoke(f, b):
    """Two round pots of water for the beds of the garden."""
    yoke(f, b, 0.52)
    for q in (1, -1):
        jar(f, b, 'chest', (-0.036, q * ENDS * 0.97, 0.330), 0.200, POT, 9, wide=1.12)


@thing('baskets-yoke', 230, 80)
def baskets_yoke(f, b):
    """Two baskets of vegetables or fruit."""
    yoke(f, b, 0.44, cords=2)
    for q in (1, -1):
        basket(f, b, 'chest', (-0.036, q * ENDS * 0.97, 0.335), 0.070, 0.105, 0.105, fill=GREEN, sides=8, heap=0.5)


@thing('bricks-yoke', 130, 54)
def bricks_yoke(f, b):
    """Three dry bricks in a sling of rope at each end (m8)."""
    yoke(f, b, 0.42, cords=2)
    for q in (1, -1):
        for k in range(3):
            block(f, b, 'chest', (-0.036, q * ENDS * 0.97, 0.330 + 0.056 * k), (0.215, 0.110, 0.052), BRICK if k % 2 else '#836d53', far=k != 1)


@thing('fish-yoke', 200, 70)
def fish_yoke(f, b):
    """The catch goes up from the river in two baskets."""
    yoke(f, b, 0.44, cords=2)
    for q in (1, -1):
        basket(f, b, 'chest', (-0.036, q * ENDS * 0.97, 0.335), 0.075, 0.108, 0.085, fill=FISH, sides=7, heap=0.35)
        for k, x in enumerate((0.040, -0.045)):
            b.tube('chest', np.array([(x - 0.036, q * ENDS * 0.97 - 0.09, 0.448), (x - 0.036, q * ENDS * 0.97, 0.462), (x - 0.036, q * ENDS * 0.97 + 0.10, 0.446)]) * f.h, [0.006 * f.h, 0.026 * f.h, 0.004 * f.h], part='#b9bfb4', sides=4, far=False)


@thing('birds-yoke', 190, 70)
def birds_yoke(f, b):
    """Ducks in two crates of slats."""
    yoke(f, b, 0.48, cords=2)
    for q in (1, -1):
        y = q * ENDS * 0.97
        block(f, b, 'chest', (-0.036, y, 0.338), (0.250, 0.160, 0.016), DARK)
        block(f, b, 'chest', (-0.036, y, 0.480), (0.250, 0.160, 0.012), WOOD)
        for x in (-0.120, -0.040, 0.040, 0.120):
            for s in (-0.074, 0.074):
                rod(f, b, 'chest', (-0.036 + x, y + s, 0.340), (-0.036 + x, y + s, 0.480), 0.006, WOOD, 3, far=False)
        heaped(f, b, 'chest', (-0.036, y, 0.350), [(0.050, 0.0, 0.0), (-0.055, 0.01, 0.0)], 0.062, '#8a7560', flat=1.1)


# ---------------------------------------------------------------- before the body

BEFORE = (0.165, 0.0, 0.560)


@thing('basket-hands', 170, 56, young=True)
def basket_hands(f, b):
    """A wide basket held by its rim: figs, dates, onions."""
    at = (BEFORE[0], 0.0, f.p['waist'][2] - 0.058)
    basket(f, b, 'waist', at, 0.066, 0.098, 0.075, sides=9)
    heaped(f, b, 'waist', at, [(0.036, 0.028, 0.062), (-0.034, 0.034, 0.062), (0.0, -0.042, 0.062), (0.004, 0.0, 0.074)], 0.036, FIG, flat=0.9)


@thing('earth-hands', 90, 40)
def earth_hands(f, b):
    """Earth from the ditch, as before the king who opens a canal (m3)."""
    basket(f, b, 'waist', (BEFORE[0], 0.0, 0.548), 0.064, 0.100, 0.070, fill='#5b4837', heap=0.5)


@thing('grain-hands', 90, 40)
def grain_hands(f, b):
    """A measure of grain."""
    basket(f, b, 'waist', (BEFORE[0], 0.0, 0.546), 0.074, 0.094, 0.078, fill=GRAIN, heap=0.45)


@thing('jar-hands', 130, 50, young=True)
def jar_hands(f, b):
    """A jar of water or beer held round the belly with both arms."""
    jar(f, b, 'waist', (BEFORE[0] - 0.004, 0.0, f.p['waist'][2] - 0.120), 0.240, POT, 10)


@thing('linen-hands', 40, 20)
def linen_hands(f, b):
    """Cloth, folded."""
    for k, z in enumerate((0.562, 0.595, 0.628)):
        block(f, b, 'waist', (BEFORE[0], 0.0, z), (0.130, 0.205 - 0.006 * k, 0.031), LINEN if k != 1 else '#cfc4ab', far=k != 1)


@thing('stone-hands', 16, 12)
def stone_hands(f, b):
    """A small block, a rough stone."""
    block(f, b, 'waist', (BEFORE[0] - 0.006, 0.0, 0.600), (0.120, 0.170, 0.095), LIME)


@thing('chest-hands', 50, 24)
def chest_hands(f, b):
    """A small box: the physician's, a scribe's, the goldsmith's."""
    block(f, b, 'waist', (BEFORE[0] - 0.004, 0.0, 0.594), (0.112, 0.176, 0.076), '#94693f')
    block(f, b, 'waist', (BEFORE[0] - 0.004, 0.0, 0.637), (0.120, 0.184, 0.012), DARK)


@thing('bricks-hands', 40, 24)
def bricks_hands(f, b):
    """Two or three bricks flat on the forearms."""
    for k in range(3):
        block(f, b, 'waist', (BEFORE[0] - 0.004, 0.0, 0.575 + 0.054 * k), (0.104, 0.215, 0.050), BRICK if k % 2 else '#836d53', far=k != 1)


# ---------------------------------------------------------------- on the palm, in one hand, on the hip

@thing('loaves-tray', 170, 50)
def loaves_tray(f, b):
    """A tray of loaves on the flat of the right hand. That hand is turned back (`level(down=100)`), so in the resting body the tray hangs behind it."""
    g = np.array(grip(f))
    a = math.radians(100)
    out, up = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])          # world x and z, as the resting hand sees them
    place = lambda x, y, z: f.at(tuple(g + out * x + up * z + np.array([0, y, 0])))
    b.lathe('handR', place(0, 0, 0.014), [(0.0, 0.0), (0.110 * f.h, 0.002 * f.h), (0.122 * f.h, 0.018 * f.h), (0.108 * f.h, 0.014 * f.h), (0.0, 0.010 * f.h)], part=CANE, sides=9, axis=up)
    for k, (x, y) in enumerate(((0.055, 0.035), (-0.045, 0.050), (-0.020, -0.055), (0.060, -0.035), (0.005, 0.0))):
        r = 0.040 * f.h
        b.lathe('handR', place(x, y, 0.028 + (0.026 if k == 4 else 0)), [(r * 0.86, 0.0), (r, r * 0.35), (r * 0.5, r * 0.75), (0.0, r * 0.85)], part=BREAD, sides=5, axis=up, far=k < 4)


@thing('duck-bag', 90, 36, young=True)
def duck_bag(f, b):
    """A live duck, held by the wings at the shoulders: the body hangs, the neck is lifted."""
    g = np.array(grip(f))
    p = lambda x, y, z: f.at(tuple(g + (x, y, z)))
    b.tube('handR', [p(-0.085, 0, -0.120), p(-0.040, 0, -0.095), p(0.022, 0, -0.085), p(0.066, 0, -0.082), p(0.092, 0, -0.045), p(0.096, 0, -0.020), p(0.128, 0, -0.018)],
           [v * f.h for v in (0.004, 0.030, 0.038, 0.024, 0.011, 0.015, 0.005)], part='#8a7459', sides=6)
    for q in (1, -1):
        b.sheet('handR', [[p(0.036, q * 0.010, -0.052), p(-0.012, q * 0.012, -0.058)], [p(0.020, q * 0.005, 0.006), p(-0.016, q * 0.006, 0.004)], [p(0.004, q * 0.012, 0.048), p(-0.030, q * 0.014, 0.036)]], part='#5f5140', far=q > 0)


@thing('fish-bag', 60, 24, young=True)
def fish_bag(f, b):
    """Two fish on a cord through the gills."""
    g = np.array(grip(f))
    p = lambda x, y, z: f.at(tuple(g + (x, y, z)))
    for y, long, part in ((0.012, 0.230, FISH), (-0.016, 0.190, '#a7a894')):
        b.tube('handR', [p(0.004, y, -0.020), p(0.006, y, -0.035), p(0.004, y, -0.035 - long * 0.35), p(0.0, y, -0.035 - long * 0.85), p(0.0, y, -0.035 - long)],
               [v * f.h for v in (0.006, 0.018, 0.040, 0.010, 0.030)], part=part, sides=6, flat=((0, 1, 0), 0.45), tip=False, closed=True, far=y > 0)


@thing('skin-bag', 60, 28)
def skin_bag(f, b):
    """Water in the skin of a goat, slung from the hand."""
    g = np.array(grip(f))
    p = lambda x, y, z: f.at(tuple(g + (x, y, z)))
    b.tube('handR', [p(0.070, 0, -0.030), p(0.050, 0, -0.085), p(0.0, 0, -0.150), p(-0.055, 0, -0.120), p(-0.080, 0, -0.060)], [v * f.h for v in (0.010, 0.036, 0.056, 0.040, 0.010)], part=HIDE, sides=6, tip=False, closed=True)
    b.tube('handR', [p(0.070, 0, -0.030), p(0.0, 0, 0.006), p(-0.080, 0, -0.060)], 0.004 * f.h, part=ROPE, sides=3, tip=False, far=False)


@thing('jug-bag', 90, 36, young=True)
def jug_bag(f, b):
    """A small jar in a net, hanging from the hand."""
    g = np.array(grip(f))
    jar(f, b, 'handR', (g[0], g[1], g[2] - 0.190), 0.150, POT, 8)
    rod(f, b, 'handR', (g[0], g[1] + 0.022, g[2] - 0.075), (g[0], g[1], g[2] + 0.004), 0.003, ROPE, 3, far=False)


@thing('basket-bag', 100, 40, young=True)
def basket_bag(f, b):
    """A small basket with a handle."""
    g = np.array(grip(f))
    basket(f, b, 'handR', (g[0], g[1], g[2] - 0.170), 0.044, 0.062, 0.080, fill='#a08a58', sides=7, heap=0.4)
    b.tube('handR', [f.at((g[0] + 0.060, g[1], g[2] - 0.092)), f.at((g[0] + 0.030, g[1], g[2] - 0.012)), f.at((g[0] - 0.030, g[1], g[2] - 0.012)), f.at((g[0] - 0.060, g[1], g[2] - 0.092))], 0.0045 * f.h, part=RIB, sides=3, tip=False)


@thing('baby-hip', 170, 60)
def baby_hip(f, b):
    """A child of one or two on the left hip, its arm round her neck. It has its mother's colours."""
    h = f.h
    b.layers[-1].update(cell=0.0030 * h / 0.36, soft=0.014 * h, part=0)
    p = lambda x, y, z: f.at((x, y, z))
    b.cone('waist', p(0.022, -0.128, 0.628), p(0.016, -0.126, 0.700), 0.038 * h, 0.034 * h)
    b.cone('waist', p(0.014, -0.128, 0.752), p(0.020, -0.128, 0.782), 0.036 * h, 0.034 * h, fine=1.6)
    b.cone('waist', p(0.036, -0.118, 0.616), p(0.110, -0.080, 0.590), 0.022 * h, 0.015 * h)
    b.cone('waist', p(0.110, -0.080, 0.590), p(0.118, -0.082, 0.528), 0.015 * h, 0.010 * h)
    b.cone('waist', p(-0.010, -0.140, 0.610), p(-0.080, -0.110, 0.570), 0.022 * h, 0.014 * h)
    b.cone('waist', p(0.016, -0.104, 0.708), p(0.030, -0.040, 0.742), 0.013 * h, 0.010 * h)
    b.paint(1, lambda q: (q[:, 2] > 0.770 * h) & (q[:, 0] < 0.034 * h))


# ================================================================ tools: +x through the right fist

@tool('staff', 14, 8)
def staff(f, b):
    """As high as a man, or nearly: elders, officials, whoever oversees."""
    g = grip(f)
    rod(f, b, 'handR', tuple(g - (0.655, 0, 0)), tuple(g + (0.300, 0, 0)), 0.0075, '#7b5a3a')


@tool('cane', 14, 8)
def cane(f, b):
    """To the shoulder, with a fork at the top: old men and herdsmen."""
    g = grip(f)
    rod(f, b, 'handR', tuple(g - (0.655, 0, 0)), tuple(g + (0.130, 0, 0)), 0.0080, '#86673f')


@tool('crook', 14, 8)
def crook(f, b):
    """The same stick as `cane`, held near its foot and stretched out over the backs of cattle or geese."""
    g = grip(f)
    rod(f, b, 'handR', tuple(g - (0.130, 0, 0)), tuple(g + (0.655, 0, 0)), 0.0080, '#86673f')


@tool('stick', 14, 8, young=True)
def stick(f, b):
    """A drover's stick."""
    g = grip(f)
    rod(f, b, 'handR', tuple(g - (0.060, 0, 0)), tuple(g + (0.480, 0, 0)), 0.0065, '#86673f', end=0.0045)


@tool('whip', 40, 16)
def whip(f, b):
    """Three thongs on a short handle: the driver of a plough."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.040, 0, 0)), tuple(g + (0.230, 0, 0)), 0.0070, '#86673f')
    for y in (-0.016, 0.0, 0.016):
        b.tube('handR', [f.at(tuple(g + (0.226, 0, 0))), f.at(tuple(g + (0.330, y, -0.030))), f.at(tuple(g + (0.390, y * 2, -0.110)))], 0.0035 * f.h, part=HIDE, sides=3, far=y == 0)


@tool('hoe', 80, 36)
def hoe(f, b):
    """The wooden hoe, set like a narrow A and braced with a twisted rope."""
    h, g = f.h, f.grip('R')
    top = g + np.array([HANDLE * 0.93, 0, 0]) * h
    way = np.array([-math.cos(math.radians(NARROW)), 0, -math.sin(math.radians(NARROW))])
    tip = top + way * BLADE * h
    b.tube('handR', [g - np.array([HANDLE * 0.10, 0, 0]) * h, top + np.array([0.02, 0, 0]) * h], 0.0085 * h, part='#8a6a44', sides=4, tip=False, closed=True)
    b.tube('handR', [top - way * 0.03 * h, top + way * BLADE * 0.55 * h, tip], [0.012 * h, 0.021 * h, 0.019 * h], part='#a07c50', sides=4, tip=False, closed=True, flat=((-way[2], 0, way[0]), 0.38))
    b.tube('handR', [g + np.array([HANDLE * 0.52, 0, 0]) * h, top + way * BLADE * 0.46 * h], 0.005 * h, part='#b59a68', sides=3, tip=False, far=False)


@tool('sickle', 60, 24)
def sickle(f, b):
    """Curved wood with teeth of flint in its inner edge, about 0.45 m."""
    g = np.array(grip(f))
    line = [(-0.040, 0.0), (0.045, 0.004), (0.110, 0.026), (0.170, 0.030), (0.225, -0.002), (0.255, -0.050)]
    b.tube('handR', [f.at(tuple(g + (x, y, 0))) for x, y in line], [v * f.h for v in (0.0085, 0.0095, 0.012, 0.013, 0.011, 0.004)], part='#8a5b3a', sides=4, flat=((0, 0, 1), 0.5), closed=True)
    b.tube('handR', [f.at(tuple(g + (x, y - 0.011, 0))) for x, y in line[2:]], 0.0050 * f.h, part=FLINT, sides=3, far=False)


@tool('scoops', 40, 16)
def scoops(f, b):
    """A flat wooden scoop in each hand, shaped like the sole of a foot, 0.36 by 0.13 m."""
    for q, bone in ((1, 'handR'), (-1, 'handL')):
        g = grip(f) * (1, q, 1)
        at = lambda x, y, z: f.at(tuple(g + (x, y, z)))
        rows = [[at(-0.020, 0.012, 0.0), at(-0.020, -0.012, 0.0)], [at(0.050, 0.030, -0.004), at(0.050, -0.030, -0.004)], [at(0.140, 0.040, -0.004), at(0.140, -0.040, -0.004)], [at(0.200, 0.024, 0.004), at(0.200, -0.024, 0.004)]]
        b.sheet(bone, rows, part='#b08c5c')


@tool('sieve', 60, 24)
def sieve(f, b):
    """A round sieve of rushes between the two hands."""
    g = np.array(grip(f))
    turned(f, b, 'handR', tuple(g + (0.0, -0.105, -0.010)), [(0.0, 0.002), (0.100, 0.0), (0.108, 0.026), (0.098, 0.026), (0.094, 0.008), (0.0, 0.010)], '#c1a366', 10)


@tool('broom', 40, 16, young=True)
def broom(f, b):
    """A bundle of stalks or twigs, bent over and bound."""
    g = np.array(grip(f))
    b.tube('handR', [f.at(tuple(g + (x, 0, 0))) for x in (-0.050, 0.050, 0.120, 0.270)], [v * f.h for v in (0.010, 0.012, 0.018, 0.036)], part=STRAW, sides=5, tip=False, closed=True, flat=((0, 0, 1), 0.5))
    b.tube('handR', [f.at(tuple(g + (0.052, 0, 0))), f.at(tuple(g + (0.070, 0, 0)))], 0.0155 * f.h, part=RIB, sides=5, tip=False, far=False)


@tool('fork', 60, 24)
def fork(f, b):
    """The wooden fork with three prongs, as high as a man's chest."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.200, 0, 0)), tuple(g + (0.440, 0, 0)), 0.0080, WOOD)
    for y in (-0.050, 0.0, 0.050):
        b.tube('handR', [f.at(tuple(g + (0.425, 0, 0))), f.at(tuple(g + (0.480, y * 0.8, 0.0))), f.at(tuple(g + (0.590, y, 0.018)))], 0.0060 * f.h, part=WOOD, sides=3, far=True)


@tool('pot', 130, 50)
def pot(f, b):
    """A jar held at its side, to dip and to pour."""
    g = np.array(grip(f))
    jar(f, b, 'handR', tuple(g + (0.0, -0.058, -0.130)), 0.200, POT, 9)


@tool('chisel', 90, 32)
def chisel(f, b):
    """A wooden mallet in the right hand, a copper chisel in the left."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.030, 0, 0)), tuple(g + (0.060, 0, 0)), 0.0085, WOOD)
    b.tube('handR', [f.at(tuple(g + (x, 0, 0))) for x in (0.052, 0.075, 0.160, 0.172)], [v * f.h for v in (0.014, 0.030, 0.038, 0.030)], part='#7d5c3c', sides=7, tip=False, closed=True)
    g = g * (1, -1, 1)
    rod(f, b, 'handL', tuple(g - (0.060, 0, 0)), tuple(g + (0.070, 0, 0)), 0.0070, COPPER)


@tool('mallet', 60, 24)
def mallet(f, b):
    """The heavy mallet that drives a stake into the bank: a club, handle and head of one piece of wood."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.050, 0, 0)), tuple(g + (0.080, 0, 0)), 0.0105, WOOD)
    b.tube('handR', [f.at(tuple(g + (x, 0, 0))) for x in (0.068, 0.096, 0.200, 0.216)], [v * f.h for v in (0.016, 0.037, 0.045, 0.035)], part='#7d5c3c', sides=8, tip=False, closed=True)


@tool('ball', 50, 20)
def ball(f, b):
    """A pounder of dolerite, about 5.5 kg."""
    g = np.array(grip(f))
    turned(f, b, 'handR', tuple(g + (0.012, -0.034, -0.060)), [(0.0, 0.0), (0.034, 0.016), (0.044, 0.046), (0.034, 0.076), (0.0, 0.092)], STONE, 8)


@tool('stone', 36, 16)
def stone(f, b):
    """The smith's hammer: a round stone held in the bare hand. Hammers with a handle come long after this game."""
    g = np.array(grip(f))
    turned(f, b, 'handR', tuple(g + (0.010, -0.006, -0.052)), [(0.0, 0.0), (0.024, 0.010), (0.029, 0.028), (0.022, 0.046), (0.0, 0.054)], STONE, 7)


@tool('rubber', 14, 12)
def rubber(f, b):
    """The rubbing stone for the last smoothness."""
    g = np.array(grip(f))
    block(f, b, 'handR', tuple(g + (0.012, -0.026, -0.020)), (0.090, 0.110, 0.036), '#8d8473')


@tool('saw', 40, 16)
def saw(f, b):
    """A pull saw of copper with a wooden grip."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.050, 0, 0)), tuple(g + (0.045, 0, 0)), 0.0100, WOOD)
    at = lambda x, z: f.at(tuple(g + (x, 0, z)))
    b.sheet('handR', [[at(0.040, 0.012), at(0.040, -0.012)], [at(0.200, 0.018), at(0.200, -0.022)], [at(0.340, 0.012), at(0.355, -0.010)]], part=COPPER)


@tool('adze', 60, 28)
def adze(f, b):
    """A blade of copper bound across the bent end of the haft."""
    g = np.array(grip(f))
    at = lambda x, z: f.at(tuple(g + (x, 0, z)))
    b.tube('handR', [at(-0.040, 0.0), at(0.190, 0.012), at(0.245, 0.004)], [0.0080 * f.h, 0.0085 * f.h, 0.012 * f.h], part=WOOD, sides=4, tip=False, closed=True)
    b.tube('handR', [at(0.250, 0.022), at(0.236, -0.036), at(0.216, -0.080)], [0.010 * f.h, 0.016 * f.h, 0.018 * f.h], part=COPPER, sides=4, tip=False, closed=True, flat=((0.95, 0, -0.3), 0.3))


@tool('axe', 60, 28)
def axe(f, b):
    """A round blade of copper lashed to the haft; its edge looks to the left."""
    g = np.array(grip(f))
    at = lambda x, y: f.at(tuple(g + (x, y, 0)))
    b.tube('handR', [at(-0.110, 0.0), at(0.120, 0.004), at(0.350, 0.0)], [0.0080 * f.h, 0.0085 * f.h, 0.0095 * f.h], part=WOOD, sides=4, tip=False, closed=True)
    b.sheet('handR', [[at(0.250, -0.004), at(0.236, -0.058)], [at(0.295, -0.004), at(0.295, -0.074)], [at(0.340, -0.004), at(0.352, -0.058)]], part=COPPER)


@tool('mould', 70, 30)
def mould(f, b):
    """The brick frame with its handle, 0.28 m."""
    g = np.array(grip(f))
    x0, y0, z0 = g + (0.0, -0.040, -0.024)
    for y in (-0.052, 0.052):
        block(f, b, 'handR', (x0, y0 + y, z0), (0.190, 0.012, 0.050), WOOD)
    for x in (-0.090, 0.090):
        block(f, b, 'handR', (x0 + x, y0, z0), (0.012, 0.100, 0.050), WOOD)
    rod(f, b, 'handR', (x0 + 0.090, y0 + 0.052, z0 + 0.012), (x0 + 0.175, y0 + 0.052, z0 + 0.016), 0.0075, WOOD, far=False)


@tool('brick', 14, 12)
def brick(f, b):
    """One brick between the two hands."""
    g = np.array(grip(f))
    block(f, b, 'handR', tuple(g + (0.010, -0.062, -0.012)), (0.180, 0.100, 0.052), BRICK)


@tool('blowpipe', 14, 8)
def blowpipe(f, b):
    """A reed with a tip of clay, for the fire of the smith."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.112, 0, 0)), tuple(g + (0.420, 0, 0)), 0.0055, '#a78f57', end=0.0075)


@tool('pestle', 40, 16)
def pestle(f, b):
    """As long as a man is high to the breast, thick at both ends."""
    g = np.array(grip(f))
    b.tube('handR', [f.at(tuple(g + (x, 0, 0))) for x in (-0.500, -0.360, -0.120, 0.180, 0.320)], [v * f.h for v in (0.020, 0.019, 0.010, 0.010, 0.016)], part='#7d5c3c', sides=6, tip=False, closed=True)


@tool('stirrer', 14, 8)
def stirrer(f, b):
    """A stick for mash, dye or glue."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.440, 0, 0)), tuple(g + (0.060, 0, 0)), 0.0085, DARK)


@tool('vat-pole', 14, 8)
def vat_pole(f, b):
    """A pole of a metre and a half, for the mash in a hot vat that one does not come close to."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.095, 0, 0)), tuple(g + (0.745, 0, 0)), 0.0085, DARK, end=0.0120)


@tool('poker', 14, 8)
def poker(f, b):
    """A stick for the fire."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.050, 0, 0)), tuple(g + (0.260, 0, 0)), 0.0060, '#4d3a2b')


@tool('spindle', 50, 20)
def spindle(f, b):
    """The thread comes from the left hand; the whorl sits at the top of the stick."""
    g = np.array(grip(f)) * (1, -1, 1)
    at = lambda z: f.at(tuple(g + (0, 0, z)))
    b.tube('handL', [at(0.0), at(-0.300)], 0.0022 * f.h, part=WHITE, sides=3, tip=False, far=False)
    b.tube('handL', [at(-0.290), at(-0.470)], 0.0050 * f.h, part=WOOD, sides=3, tip=False, closed=True)
    turned(f, b, 'handL', tuple(g + (0, 0, -0.320)), [(0.006, -0.010), (0.028, 0.0), (0.006, 0.012)], LIME, 6)


@tool('pen', 40, 20)
def pen(f, b):
    """The unrolled sheet over the knees, the palette beside it, a rush in the hand (the act `write`, seated)."""
    at = lambda x, y, z: f.at((x, y, z))
    b.sheet('root', [[at(0.150, 0.110, 0.668), at(0.150, -0.110, 0.668)], [at(0.260, 0.110, 0.616), at(0.260, -0.110, 0.616)]], part='#d9c99a')
    b.tube('root', [at(0.205, -0.125, 0.647), at(0.205, -0.112, 0.647)], 0.016 * f.h, part='#cdbb88', sides=6, tip=False, closed=True, far=False)
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g + (0.004, -0.004, -0.030)), tuple(g + (0.030, -0.006, 0.040)), 0.0028, DARK, 3, far=False)


@tool('board', 30, 14)
def board(f, b):
    """A writing board on the left palm and a rush in the right hand (the act `write-up`)."""
    g = np.array(grip(f)) * (1, -1, 1)
    a = math.radians(100)
    out, up = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
    p = lambda x, y, z: f.at(tuple(g + out * x + up * z + np.array([0, y, 0])))
    b.solid('handL', [p(-0.075, -0.055, 0.012), p(0.075, -0.055, 0.012), p(0.075, 0.075, 0.012), p(-0.075, 0.075, 0.012), p(-0.075, -0.055, 0.022), p(0.075, -0.055, 0.022), p(0.075, 0.075, 0.022), p(-0.075, 0.075, 0.022)],
            [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], part='#e2d8c0')
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g + (0.004, -0.004, -0.030)), tuple(g + (0.030, -0.006, 0.040)), 0.0028, DARK, 3, far=False)


@tool('roll', 24, 12)
def roll(f, b):
    """A closed roll of papyrus in the hand: scribe, reader, overseer."""
    g = np.array(grip(f))
    b.tube('handR', [f.at(tuple(g - (0.085, 0, 0))), f.at(tuple(g + (0.085, 0, 0)))], 0.013 * f.h, part='#d9c99a', sides=6, tip=False, closed=True)


@tool('spear', 24, 14)
def spear(f, b):
    """As long as a man is high, the point of flint or copper up."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.655, 0, 0)), tuple(g + (0.400, 0, 0)), 0.0068, WOOD)
    b.tube('handR', [f.at(tuple(g + (x, 0, 0))) for x in (0.390, 0.430, 0.505)], [0.007 * f.h, 0.018 * f.h, 0.001 * f.h], part=COPPER, sides=4, flat=((0, 1, 0), 0.4))


@tool('arms', 70, 34)
def arms(f, b):
    """The spear, and on the left arm the shield of cowhide with its pointed top (m6 to m8)."""
    spear(f, b)
    p = f.p['hand'] * (1, -1, 1)
    c = p + (0.028, -0.034, 0.070)
    shape = [(-0.095, -0.215), (0.095, -0.215), (0.105, 0.040), (0.072, 0.160), (0.0, 0.225), (-0.072, 0.160), (-0.105, 0.040)]
    q = lambda x, y, z: f.at((c[0] + x, c[1] + y, c[2] + z))
    ring_ = [q(x, -0.006, z) for x, z in shape]
    back = [q(x, 0.006, z) for x, z in shape]
    n = len(shape)
    b.solid('foreL', ring_ + back, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], part='#d9cfbd')
    b.solid('foreL', [q(x * 0.55 + 0.018, -0.0075, z * 0.42 + 0.060) for x, z in shape], [tuple(range(n))], part='#4a3a30', far=False)


@tool('bow', 50, 24)
def bow(f, b):
    """Bow and a handful of arrows."""
    g = np.array(grip(f)) * (1, -1, 1)
    at = lambda x, z: f.at(tuple(g + (x, 0, z)))
    b.tube('handL', [at(-0.080, 0.440), at(0.010, 0.270), at(0.0, 0.0), at(0.010, -0.270), at(-0.080, -0.400)], [v * f.h for v in (0.004, 0.0075, 0.009, 0.0075, 0.004)], part=DARK, sides=4, tip=False, closed=True)
    b.tube('handL', [at(-0.078, 0.436), at(-0.078, -0.396)], 0.0022 * f.h, part=WHITE, sides=3, tip=False, far=False)


# The boatmen's shafts lie with the end that works at -x of the fist (`shaft`, shore.py). How long they were no sheet says: these lengths follow from the
# height of the rail over the water and the men's reach.

def _oar(f, b, hand, q):
    """The steering oar of the small boats and of the ships before mission 7: 3.9 m, held in the hands, red-brown, the blade a long leaf that stands on edge."""
    g = np.array(grip(f)) * (1, q, 1)
    rod(f, b, hand, tuple(g + (0.300, 0, 0)), tuple(g - (1.560, 0, 0)), 0.0105, '#84543a')
    b.tube(hand, [f.at(tuple(g - (x, 0, 0))) for x in (1.540, 1.660, 1.960, 2.070)], [v * f.h for v in (0.012, 0.050, 0.046, 0.010)], part='#84543a', sides=4, tip=False, closed=True, flat=((0, 1, 0), 0.24))


@tool('oar', 40, 20)
def oar(f, b):
    _oar(f, b, 'handR', 1)


@tool('oar-left', 40, 20)
def oar_left(f, b):
    _oar(f, b, 'handL', -1)


def _paddle(f, b, hand, q):
    """1.6 m, with a pointed blade that meets the water with its broad side."""
    g = np.array(grip(f)) * (1, q, 1)
    rod(f, b, hand, tuple(g + (0.300, 0, 0)), tuple(g - (0.450, 0, 0)), 0.0090, WOOD)
    b.tube(hand, [f.at(tuple(g - (x, 0, 0))) for x in (0.430, 0.510, 0.600, 0.690)], [v * f.h for v in (0.012, 0.044, 0.036, 0.002)], part='#a07c50', sides=4, flat=((0, 0, 1), 0.22))


@tool('paddle', 40, 20)
def paddle(f, b):
    _paddle(f, b, 'handR', 1)


@tool('paddle-left', 40, 20)
def paddle_left(f, b):
    _paddle(f, b, 'handL', -1)


@tool('pole', 14, 8)
def pole(f, b):
    """The long pole of a skiff and of the man in the bow, 4.5 m."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g + (0.900, 0, 0)), tuple(g - (1.750, 0, 0)), 0.0090, '#8e7146')


@tool('fishspear', 30, 14)
def fishspear(f, b):
    """Two prongs on a long shaft, 2.6 m in all."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g + (0.420, 0, 0)), tuple(g - (1.010, 0, 0)), 0.0062, '#a78f57')
    for y in (-0.018, 0.018):
        b.tube('handR', [f.at(tuple(g - (1.000, y * 0.3, 0))), f.at(tuple(g - (1.030, y, 0))), f.at(tuple(g - (1.150, y, 0)))], 0.0035 * f.h, part=DARK, sides=3, far=y > 0)


@tool('line', 20, 10)
def line(f, b):
    """A hand line over the edge of the boat: it hangs from the fist."""
    g = np.array(grip(f))
    b.tube('handR', [f.at(tuple(g)), f.at(tuple(g + (0.120, 0.0, -0.280))), f.at(tuple(g + (0.150, 0.0, -0.560)))], 0.0022 * f.h, part=ROPE, sides=3, tip=False)


@tool('knife', 20, 10)
def knife(f, b):
    """A broad blade of flint or copper."""
    g = np.array(grip(f))
    at = lambda x, z: f.at(tuple(g + (x, 0, z)))
    rod(f, b, 'handR', tuple(g - (0.030, 0, 0)), tuple(g + (0.030, 0, 0)), 0.0080, DARK, far=False)
    b.sheet('handR', [[at(0.026, 0.008), at(0.026, -0.010)], [at(0.080, 0.014), at(0.080, -0.016)], [at(0.130, 0.012), at(0.134, 0.008)]], part=FLINT)


@tool('sistrum', 60, 24)
def sistrum(f, b):
    """The rattle of the women who sing to the god: a loop on a handle, with rods."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.040, 0, 0)), tuple(g + (0.040, 0, 0)), 0.0085, '#4d8078')
    loop = [(0.040, 0.012), (0.075, 0.028), (0.118, 0.026), (0.138, 0.0), (0.118, -0.026), (0.075, -0.028), (0.040, -0.012)]
    b.tube('handR', [f.at(tuple(g + (x, y, 0))) for x, y in loop], 0.0050 * f.h, part='#c79a4a', sides=3, tip=False)
    for x in (0.072, 0.095, 0.116):
        rod(f, b, 'handR', tuple(g + (x, -0.034, 0)), tuple(g + (x, 0.034, 0)), 0.0025, COPPER, 3, far=False)


@tool('pipe', 14, 8)
def pipe(f, b):
    """The long flute of cane."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.298, 0, 0)), tuple(g + (0.150, 0, 0)), 0.0068, '#b59657')


@tool('harp', 90, 34)
def harp(f, b):
    """The bow-shaped harp with its shovel-like foot, resting on the ground and against the shoulder; it hangs on the chest."""
    line_ = [(0.260, 0.010, 0.330), (0.235, 0.010, 0.400), (0.165, 0.012, 0.560), (0.120, 0.014, 0.740), (0.125, 0.014, 0.900), (0.165, 0.014, 1.000)]
    b.tube('chest', [f.at(p) for p in line_], [v * f.h for v in (0.046, 0.044, 0.020, 0.014, 0.011, 0.009)], part='#8f5f3a', sides=5, tip=False, closed=True)
    for k in range(5):
        u = 0.30 + 0.16 * k
        low = np.array([0.268 - 0.020 * k * 0.2, 0.010, 0.350 + 0.012 * k])
        high = np.array([np.interp(1 - u * 0.62, np.linspace(0, 1, 6), [q[i] for q in line_]) for i in range(3)])
        b.tube('chest', [f.at(tuple(low)), f.at(tuple(high))], 0.0018 * f.h, part=WHITE, sides=3, tip=False, far=False)


@tool('fan', 40, 20)
def fan(f, b):
    """A fan of ostrich feathers on a long handle, behind somebody of rank."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.300, 0, 0)), tuple(g + (0.560, 0, 0)), 0.0070, '#a8823f')
    at = lambda x, y: f.at(tuple(g + (x, y, 0)))
    b.sheet('handR', [[at(0.550, 0.018), at(0.550, 0.0), at(0.550, -0.018)], [at(0.640, 0.095), at(0.660, 0.0), at(0.640, -0.095)], [at(0.730, 0.120), at(0.790, 0.0), at(0.730, -0.120)]], part='#e4dac4')


@tool('leaf', 24, 12)
def leaf(f, b):
    """The leaf-shaped fan of m3 on its pole."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.300, 0, 0)), tuple(g + (0.520, 0, 0)), 0.0070, WOOD)
    at = lambda x, y: f.at(tuple(g + (x, y, 0)))
    b.sheet('handR', [[at(0.500, 0.030), at(0.500, -0.030)], [at(0.620, 0.075), at(0.620, -0.075)], [at(0.780, 0.008), at(0.780, -0.008)]], part='#c9ba86')


@tool('sunshade', 24, 14)
def sunshade(f, b):
    """A square of cloth on crossed struts, carried aslant over the head of a great man (m6)."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.300, 0, 0)), tuple(g + (0.720, 0, 0)), 0.0070, WOOD)
    at = lambda y, z: f.at(tuple(g + (0.720, y, z)))
    b.sheet('handR', [[at(0.190, 0.190), at(-0.190, 0.190)], [at(0.190, -0.190), at(-0.190, -0.190)]], part=LINEN)


@tool('cup', 50, 24)
def cup(f, b):
    """A bowl for beer or water, held in both hands."""
    g = np.array(grip(f))
    turned(f, b, 'handR', tuple(g + (0.012, -0.036, -0.018)), [(0.0, 0.0), (0.024, 0.006), (0.040, 0.034), (0.036, 0.034), (0.018, 0.012), (0.0, 0.010)], '#8c4c33', 8)


@tool('gift', 90, 36)
def gift(f, b):
    """A tray with a loaf, a jar and lotus, held out in both hands."""
    g = np.array(grip(f))
    c = g + (0.010, -0.078, 0.014)
    block(f, b, 'handR', tuple(c), (0.130, 0.200, 0.014), CANE)
    heaped(f, b, 'handR', tuple(c + (0, 0, 0.007)), [(0.020, 0.055, 0.0), (-0.025, 0.030, 0.0)], 0.032, BREAD, flat=0.9)
    jar(f, b, 'handR', tuple(c + (0.0, -0.050, 0.004)), 0.095, PALE, 6)


@tool('seedbag', 50, 24)
def seedbag(f, b):
    """The sower's basket on the left arm, with a band over the shoulder."""
    basket(f, b, 'waist', (0.130, -0.110, 0.548), 0.044, 0.060, 0.072, fill=GRAIN, sides=7, heap=0.35)


@tool('armbasket', 60, 28, young=True)
def armbasket(f, b):
    """The basket on the left arm of whoever gleans or picks."""
    basket(f, b, 'waist', (0.185, -0.125, f.p['waist'][2] - 0.040), 0.050, 0.070, 0.080, fill='#a8904e', sides=7, heap=0.4)


@tool('rope', 14, 8)
def rope(f, b):
    """A piece of the hauling rope at the right hip, as long as the room between two men; the act `pull` leans the hips nine degrees forward."""
    a = math.radians(9)
    c = np.array([0.0, 0.112, 0.535])
    way = np.array([math.cos(a), 0, math.sin(a)])
    b.tube('root', [f.at(tuple(c - way * 0.52)), f.at(tuple(c)), f.at(tuple(c + way * 0.52))], 0.0085 * f.h, part=ROPE, sides=4, tip=False, closed=True)


@tool('lever', 14, 8)
def lever(f, b):
    """A pole of hard wood to shift blocks with, longer than a man."""
    g = np.array(grip(f))
    rod(f, b, 'handR', tuple(g - (0.130, 0, 0)), tuple(g + (LEVER, 0, 0)), 0.0150, '#7d5c3c', sides=5, end=0.0190)


@tool('sheaf', 90, 36)
def sheaf(f, b):
    """The sheaf on the ground before whoever binds it. It hangs on the hips, which do not move in the act `bind`: they are 0.215 high and lean
    26 degrees, and here that is taken back."""
    back, hips = turning(down=-26), np.array(f.p['root'])
    lies = lambda y, z: f.at(tuple(hips + back @ np.array([0.245, y, z - 0.215])))
    line_ = [(-0.250, 0.052), (-0.120, 0.050), (0.0, 0.040), (0.110, 0.056), (0.215, 0.074), (0.290, 0.048)]
    b.tube('root', [lies(y, r) for y, r in line_[:5]], [r * f.h for _, r in line_[:5]], part=STRAW, sides=8, tip=False, closed=True)
    b.tube('root', [lies(y, r + 0.004) for y, r in line_[3:]], [(r + 0.004) * f.h for _, r in line_[3:]], part=GRAIN, sides=8, tip=False, closed=True)


@tool('band', 24, 12)
def band(f, b):
    """From the shoulder to the rope of the long net, for whoever goes up the bank with it (the act `sling`)."""
    b.tube('chest', [f.at((0.075, -0.030, 0.720)), f.at((0.060, 0.060, 0.830)), f.at((-0.070, 0.085, 0.800)), f.at((-0.200, 0.110, 0.690)), f.at((-0.330, 0.120, 0.640))], 0.0085 * f.h, part=ROPE, sides=4, tip=False, closed=True, flat=((0, 0, 1), 0.7))


@tool('balls', 60, 30, young=True)
def balls(f, b):
    """Two balls of rag and one in the air (a game of m6)."""
    for q, bone in ((1, 'handR'), (-1, 'handL')):
        g = grip(f) * (1, q, 1)
        turned(f, b, bone, tuple(g + (0.018, 0, 0.0)), [(0.0, 0.0), (0.020, 0.010), (0.020, 0.028), (0.0, 0.038)], '#b7683f' if q > 0 else '#a89a6a', 6)
    turned(f, b, 'chest', (0.200, 0.0, f.p['chest'][2] + 0.170), [(0.0, 0.0), (0.020, 0.010), (0.020, 0.028), (0.0, 0.038)], '#7f8d5a', 6)
