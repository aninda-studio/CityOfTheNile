# SPDX-License-Identifier: GPL-3.0-or-later
"""What lies on the ground, or on the deck of a boat, for a while because somebody put it down. One bone and no movement; nobody walks round it.

Fodder (docs/research/life/animals-kept.md, "cattle", its year): from July to October, while the fields are under water, the herds stand on high ground
and are fed chaff, straw, reeds, sedges and pondweed. How large such a heap was is a guess: an armful, spread a little.
"""
import math

import numpy as np

from .kit import Rig, body

METRE = 1 / 4.6
LAID = Rig('things', 'laid', [('root', None, (0, 0, 0))])
LAID.height = 0.13 * METRE


@LAID.act('stand', moments=2, ms=4000)
def lies(p, t):
    """It lies there."""


WIDE, TALL = 0.62 * METRE, 0.12 * METRE                             # half its breadth, and its height


def dome(x, y):
    """How high the heap is at a point: lumpy, and flat towards its rim."""
    r = math.hypot(x / 1.15, y) / WIDE
    lump = 0.16 * math.sin(9.0 * x / WIDE + 1.3) * math.cos(7.0 * y / WIDE)
    return TALL * max(0.0, (1 - r * r) * (1 + lump))


@body(LAID, 'fodder', near=320, far=90)
def fodder(b):
    rng = np.random.default_rng(11)
    sides = 10

    def ring(share, high):
        out = []
        for k in range(sides):
            a, r = math.tau * (k + 0.35 * rng.uniform(-1, 1)) / sides, WIDE * share * rng.uniform(0.82, 1.12)
            x, y = 1.15 * r * math.cos(a), r * math.sin(a)
            out.append((x, y, dome(x, y) * rng.uniform(0.85, 1.1) if high else 0.0))
        return out

    points = ring(0.80, False) + ring(0.48, True) + [(0.02 * METRE, 0.0, dome(0, 0))]
    faces = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)]
    faces += [(sides + k, sides + (k + 1) % sides, 2 * sides) for k in range(sides)]
    b.solid('root', points, faces, part=0, smooth=True)
    # stalks and leaves as they fell: more of them lie one way than the other, and many reach over the rim
    for k in range(66):
        a = rng.normal(0.5, 0.85)
        r, turn = WIDE * math.sqrt(rng.random()), rng.random() * math.tau
        x, y = 1.15 * r * math.cos(turn), r * math.sin(turn)
        long, broad = rng.uniform(0.28, 0.60) * METRE, rng.uniform(0.013, 0.026) * METRE
        c, s = math.cos(a), math.sin(a)
        rows = []
        for q in (0.5, 0.0, -0.5):
            px, py = x + c * long * q, y + s * long * q
            z = dome(px, py) + rng.uniform(0.012, 0.040) * METRE
            tilt = rng.uniform(-0.3, 0.3) * broad
            rows.append([(px + s * broad / 2, py - c * broad / 2, z), (px - s * broad / 2, py + c * broad / 2, max(0.002, z + tilt))])
        b.sheet('root', rows, part=1 if k % 3 else 2, far=k % 3 == 0, two=False)


# ---------------------------------------------------------------- what holds a boat at the bank
#
# docs/research/visual/town-boats.md, "dock": heavy stakes hold the ropes, a man bends to such a peg at the bow (seen); one long plank from the bank to
# the deck. docs/research/life/ranks.md 6: the captain has the mallet struck and the post driven in. How thick and how long these things were is a guess.

def m_(*place):
    """A place in metres."""
    return tuple(METRE * v for v in place)


def turned(b, middle, profile, part, sides, axis=(0, 0, 1), far=True):
    """A round thing: (half its breadth, its height) in metres from its foot to its top."""
    b.lathe('root', m_(*middle), [(METRE * r, METRE * h) for r, h in profile], part=part, sides=sides, axis=axis, far=far)


def block(b, lo, hi, part, far=True, askew=0.0):
    """A block between two corners, in metres; `askew`: turned by so many radians."""
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    mx, my, c, s = (x0 + x1) / 2, (y0 + y1) / 2, math.cos(askew), math.sin(askew)
    p = [m_(mx + (x - mx) * c - (y - my) * s, my + (x - mx) * s + (y - my) * c, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    b.solid('root', p, [(4, 5, 7, 6), (0, 1, 5, 4), (3, 2, 6, 7), (1, 3, 7, 5), (2, 0, 4, 6)], part=part, far=far)


def strung(b, long, sag, r=0.021):
    """A rope from (0, 0, 0) to a point so many metres before it; it hangs a little. The game turns it, and makes it a little longer or shorter."""
    b.tube('root', [m_(long * q, 0, -4 * sag * q * (1 - q)) for q in (0, 0.14, 0.32, 0.5, 0.68, 0.86, 1)], METRE * r, part=0, sides=4, tip=False)


@body(LAID, 'mooring-short', near=60, far=30)
def mooring_short(b):
    strung(b, 2.3, 0.16)


@body(LAID, 'mooring', near=60, far=30)
def mooring(b):
    strung(b, 4.6, 0.34)


@body(LAID, 'mooring-long', near=60, far=30)
def mooring_long(b):
    strung(b, 9.0, 0.72)


@body(LAID, 'post', near=150, far=40)
def post(b):
    """A stake as thick as a leg, driven in, its head beaten broad; three turns of the rope round it. It leans away from the boat, which lies before it."""
    # Its foot is in the earth, pointed: the game shows only what stands out of the ground, and lets it sink in at each blow.
    a = (-0.16, 0.0, 1.0)
    turned(b, (0.0672, 0, -0.42), [(0.016, 0.0), (0.070, 0.16), (0.068, 0.94), (0.086, 0.975), (0.078, 1.005), (0.0, 1.010)], 0, 8, axis=a)
    for k in range(3):
        h = 0.20 + 0.048 * k
        turned(b, (-0.16 * (h + 0.10), 0.0, h), [(0.070, -0.022), (0.094, 0.0), (0.070, 0.022)], 1, 8, axis=a, far=False)


@body(LAID, 'gangplank', near=40, far=20)
def gangplank(b):
    """One long plank, 5.3 m, that gives a little in the middle. It begins at (0, 0, 0) and lies on what is under it."""
    rng, n = np.random.default_rng(5), 6
    line = [(5.3 * k / n, -0.05 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    side = [(0.19 + rng.uniform(-0.012, 0.012), 0.19 + rng.uniform(-0.012, 0.012)) for _ in line]
    for z, q in ((0.055, 1), (0.0, -1)):
        if q > 0:
            b.sheet('root', [[m_(x, -l, z + dz), m_(x, r, z + dz)] for (x, dz), (l, r) in zip(line, side)][::-1], part=0, two=False)
    for q in (0, 1):
        b.sheet('root', [[m_(x, (1 if q else -1) * w[q], dz + z) for z in ((0.0, 0.055) if q else (0.055, 0.0))] for (x, dz), w in zip(line, side)], part=1, two=False)
    for x, dz, back in ((0.0, 0.0, True), (5.3, 0.0, False)):
        w = side[0] if back else side[-1]
        four = [m_(x, -w[0], dz), m_(x, w[1], dz), m_(x, w[1], dz + 0.055), m_(x, -w[0], dz + 0.055)]
        b.solid('root', four, [(3, 2, 1, 0) if back else (0, 1, 2, 3)], part=1)


# ---------------------------------------------------------------- goods, one by one, as people carry them (things.py)

@body(LAID, 'sack', near=130, far=36)
def sack(b):
    """A sack of grain on its side, 0.7 m long, flat under its own weight; its neck is tied."""
    line = [(-0.30, 0, 0.085), (-0.24, 0, 0.100), (-0.10, 0, 0.105), (0.08, 0, 0.102), (0.21, 0, 0.092), (0.27, 0, 0.080)]
    b.tube('root', [m_(*p) for p in line], [METRE * r for r in (0.060, 0.128, 0.156, 0.152, 0.110, 0.040)], part=0, sides=8, tip=False, closed=True, flat=((0, 0, 1), 0.66))
    b.tube('root', [m_(0.262, 0, 0.080), m_(0.345, 0.01, 0.062)], [METRE * 0.030, METRE * 0.056], part=0, sides=6, tip=False, closed=True, far=False)
    b.tube('root', [m_(0.255, 0, 0.081), m_(0.275, 0, 0.079)], METRE * 0.045, part=1, sides=6, tip=False, far=False)


@body(LAID, 'jar', near=170, far=44)
def big_jar(b):
    """A big jar upright, half a metre tall, its mouth stopped with a lump of mud."""
    turned(b, (0, 0, 0), [(0.0, 0.0), (0.110, 0.045), (0.180, 0.165), (0.164, 0.290), (0.082, 0.385), (0.066, 0.425)], 0, 10)
    turned(b, (0, 0, 0.410), [(0.080, 0.0), (0.088, 0.045), (0.050, 0.092), (0.0, 0.098)], 1, 7)


@body(LAID, 'bale', near=70, far=24)
def bale(b):
    """Folded linen, tied up with cord."""
    for k, (w, y, turn) in enumerate(((0.350, 0.006, 0.05), (0.335, -0.006, -0.04), (0.342, 0.003, 0.02))):
        block(b, (-0.150, y - w / 2, 0.066 * k), (0.150, y + w / 2, 0.066 * k + 0.062), 0 if k != 1 else 1, far=k != 1, askew=turn)
    for y in (-0.085, 0.080):
        block(b, (-0.158, y - 0.008, 0.0), (0.158, y + 0.008, 0.202), 2, far=False)


@body(LAID, 'basket', near=170, far=50)
def basket(b):
    """A round basket of canes, filled over its brim with bread and vegetables."""
    turned(b, (0, 0, 0), [(0.157, 0.0), (0.234, 0.145), (0.215, 0.146)], 0, 10)
    turned(b, (0, 0, 0), [(0.233, 0.113), (0.246, 0.145), (0.218, 0.148)], 1, 10, far=False)
    turned(b, (0, 0, 0.130), [(0.218, 0.0), (0.140, 0.050), (0.0, 0.066)], 2, 7)
    for k, (x, y, z) in enumerate(((0.09, 0.05, 0.150), (-0.075, 0.09, 0.150), (-0.05, -0.09, 0.150), (0.08, -0.07, 0.152), (0.0, 0.0, 0.176))):
        r = 0.078 * (1 + 0.14 * math.sin(2.7 * k))
        turned(b, (x, y, z), [(r * 0.86, 0.0), (r, r * 0.30), (r * 0.55, r * 0.62), (0.0, r * 0.70)], 2 if k % 2 else 3, 6, far=False)


@body(LAID, 'beam', near=24, far=12)
def beam(b):
    """A squared beam of 2.4 m, as men carry it on the shoulder."""
    block(b, (-1.20, -0.062, 0.0), (1.20, 0.062, 0.096), 0, askew=0.0)
    for x in (-1.202, 1.202):
        four = [m_(x, -0.062, 0.0), m_(x, 0.062, 0.0), m_(x, 0.062, 0.096), m_(x, -0.062, 0.096)]
        b.solid('root', four, [(3, 2, 1, 0) if x < 0 else (0, 1, 2, 3)], part=1, far=False)


@body(LAID, 'stone-block', near=60, far=24)
def stone(b):
    """A block of white stone of two and a half tonnes, 1.3 m long, on two bearers: docs/research/visual/town-boats.md, "m5"."""
    for x in (-0.42, 0.40):
        block(b, (x - 0.07, -0.56, 0.0), (x + 0.07, 0.56, 0.10), 2, askew=0.03)
    rng = np.random.default_rng(3)
    corner = lambda x, y, z: m_(x + rng.uniform(-0.025, 0.025), y + rng.uniform(-0.025, 0.025), z + rng.uniform(-0.02, 0.02))
    p = [corner(x, y, z) for z in (0.10, 0.84) for y in (-0.44, 0.44) for x in (-0.65, 0.65)]
    b.solid('root', p, [(4, 5, 7, 6)], part=0)
    b.solid('root', p, [(0, 1, 5, 4), (3, 2, 6, 7), (1, 3, 7, 5), (2, 0, 4, 6)], part=1)


@body(LAID, 'mat', near=40, far=12)
def mat(b):
    """A mat of rushes on which one sits and sleeps, 1.5 m long, its ends bent up a little."""
    xs = (-0.78, -0.66, 0.0, 0.66, 0.78)
    up = lambda x: 0.016 + (0.022 if abs(x) > 0.7 else 0.0)
    b.sheet('root', [[m_(x, -0.34, up(x)), m_(x, 0.34, up(x))] for x in xs][::-1], part=0, two=False)
    b.sheet('root', [[m_(x, -0.34, up(x) - 0.016), m_(x, 0.34, up(x) - 0.016)] for x in xs], part=1, two=False)
    for y in (-0.25, 0.25):
        b.sheet('root', [[m_(x, y - 0.026, up(x) + 0.006), m_(x, y + 0.026, up(x) + 0.006)] for x in xs][::-1], part=1, two=False, far=False)


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
FROM_2 = ALWAYS[1:]


def coat(name, share, missions, *colours):
    """Its four colours: what is named last stands for those that are left."""
    return dict(name=name, colours=[*colours, *([colours[-1]] * (4 - len(colours)))], pied=0, common=share, missions=missions)


COATS = {
    # the heap in the shade, its stalks, and others between them
    'fodder': [dict(name='straw', colours=['#9d8550', '#c4ad73', '#8b884d', '#8b884d'], pied=0, common=0.55, missions=ALWAYS),
               dict(name='reeds', colours=['#666b40', '#8b9557', '#b5a368', '#b5a368'], pied=0, common=0.45, missions=ALWAYS)],
    'mooring-short': [coat('palm fibre', 0.7, FROM_2, '#8f7a52'), coat('grass', 0.3, FROM_2, '#a08a58')],
    'mooring': [coat('palm fibre', 0.7, FROM_2, '#8f7a52'), coat('grass', 0.3, FROM_2, '#a08a58')],
    'mooring-long': [coat('palm fibre', 0.7, FROM_2, '#8f7a52'), coat('grass', 0.3, FROM_2, '#a08a58')],
    'post': [coat('acacia', 1.0, FROM_2, '#7d6448', '#8f7a52')],
    'gangplank': [coat('sycamore', 0.6, FROM_2, '#a98e67', '#80684a'), coat('grey with age', 0.4, FROM_2, '#978669', '#6f604b')],
    # the cloth, yellow as in docs/research/visual/town-boats.md, "storehouse", and the cord
    'sack': [coat('linen', 0.55, FROM_2, '#b39c69', '#75603e'), coat('old linen', 0.35, FROM_2, '#998459', '#6a5638'), coat('hide', 0.1, FROM_2, '#84684a', '#5f4a32')],
    'jar': [coat('red clay', 0.4, FROM_2, '#a4603e', '#6b5644'), coat('pale clay', 0.6, FROM_2, '#c0a981', '#6b5644')],
    'bale': [coat('linen', 0.7, FROM_2, '#ddd3be', '#cfc4ab', '#94794f'), coat('raw linen', 0.3, FROM_2, '#c9b993', '#bba981', '#7d6642')],
    # the canes, their ribs, and two sorts of loaves
    'basket': [coat('bread', 0.6, FROM_2, '#b8965a', '#7a5a34', '#b98d55', '#a67844'), coat('onions and greens', 0.4, FROM_2, '#ad9058', '#7a5a34', '#c9bf9a', '#6f8248')],
    'beam': [coat('acacia', 0.5, FROM_2, '#8d6b48', '#b08d62'), coat('sycamore', 0.5, FROM_2, '#a98a60', '#c0a274')],
    'stone-block': [coat('white limestone', 1.0, FROM_2, '#d8ceb8', '#c3b79f', '#7d6448')],
    'mat': [coat('rushes', 0.6, FROM_2, '#b79d62', '#94793f'), coat('old rushes', 0.4, FROM_2, '#a18c5e', '#7f6a40')],
}
