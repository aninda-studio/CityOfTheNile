# SPDX-License-Identifier: GPL-3.0-or-later
"""Food: grain pits, granary, bakery, fishery, fishing place, garden, pasture, date grove, hunters' camp.
Evidence: docs/research/visual/homes-food.md and land-plants.md."""
import math

import numpy as np

from nile import *
from nile import plants, stage
from nile.earth import swell
from nile.flesh import cloud, skin
from nile.materials import M
from models.fabric import strew

LIFT = stage.LIFT

# ---------------------------------------------------------------- what only this file needs

custom('binmud', base='#978469', shade='#7c6a52', light='#ab987c', kind='earth', bricks=(0.068, 0.0195, 0.0026, 0.36), bump=0.6)   # grey mud of the bins, darker than a house
custom('emmer', base='#a98145', shade='#876231', light='#c6a064', bump=1.0, grain=24)         # ears and spikelets, not clean grain
custom('coil', base='#b3945a', shade='#8d7142', light='#ceb47e', bump=0.8)                    # straw laid round and round
custom('lidclay', base='#cebc98', shade='#b5a27d', light='#dccfb1', bump=0.5, speckle=0.15)  # clay, shell and small pebbles
custom('lidold', base='#bda983', shade='#a38e69', light='#cebc98', bump=0.6, speckle=0.2)
custom('chaff', base='#c9ad79', shade='#b3955f', light='#dac495', bump=0.9, grain=26)
custom('ash', base='#77706a', shade='#4b4541', light='#a29b92', bump=0.9, grain=11)
custom('ashfloor', base='#575049', shade='#302b28', light='#99918a', bump=1.0, grain=17)
custom('sootstone', base='#a3937b', shade='#77685a', light='#bdae94', kind='stone', bump=0.8)
custom('ashblack', base='#3b3532', shade='#282321', light='#565049', bump=0.9, grain=12)
custom('sootwall', base='#8b7a64', shade='#5b4e41', light='#a8977d', kind='earth', bump=0.9, grain=9)     # rough stone and mud, blackened
custom('sootreed', base='#7f7058', shade='#51463a', light='#a08f70', bump=0.8, fibre='y')
custom('breadpot', base='#a5674a', shade='#7d4a35', light='#bd8160', bump=0.6, grain=20)
custom('breadburnt', base='#6b4535', shade='#432c24', light='#8d6049', bump=0.6, grain=16)
custom('crumb', base='#c2935a', shade='#9a6c3a', light='#d9b17c', bump=0.5)
custom('crust', base='#d3c6a8', shade='#bba988', light='#e2d9c2', bump=0.9)
custom('roughpot', base='#8f5f45', shade='#6c4433', light='#a87a5d', bump=0.4)
custom('reedgrey', base='#a8966f', shade='#857351', light='#c0b08a', bump=0.8, fibre='z')     # mats that have stood a summer

# On a modeller's sheet the acts of the living town are painted with the nearest pose the kit has.
LOOKS = {'scoop': 'bend', 'head': 'carry', 'shoulder': 'carry', 'hands': 'reach', 'split': 'kneel', 'grind': 'kneel', 'stir': 'reach', 'stir-vat': 'reach', 'squat': 'sit', 'lean': 'stand',
         'tend': 'kneel', 'bake': 'kneel', 'pound': 'up', 'knead': 'bend', 'pour': 'bend', 'pluck': 'reach', 'count': 'stand', 'haul': 'pull', 'spear': 'stand', 'climb': 'up',
         'bundle': 'bend', 'chisel': 'kneel', 'blow': 'kneel', 'tread': 'walk', 'hoe': 'stand', 'watch': 'stand', 'cut': 'bend', 'glean': 'bend', 'wrap': 'stand', 'talk': 'stand', 'eat': 'sit'}


def folk(x, y, act, face='s', **how):
    person(x, y, LOOKS.get(act, act) if stage.now.painted else act, face, **how)


def chance(name):
    return np.random.default_rng(rng(name).getrandbits(32))


def scattered(x, y, n, spread, size, m, z=0.0, h=0.0, name='bits', squash=0.8, flat=0.5):
    """Many small broken pieces (sherds, bones, chips) in one object, on a low heap `h` high."""
    if not stage.wanted():
        return
    c = chance(f'{name}{x:.2f}{y:.2f}')
    a, q = c.uniform(0, math.tau, n), np.sqrt(c.random(n))
    p = np.stack([x + spread * q * np.cos(a), y + spread * q * np.sin(a) * squash, z + 0.006 + h * (1 - q ** 1.6) * c.uniform(0.8, 1.05, n)], axis=1)
    d = c.normal(0, 1, (n, 3)) * (1, 1, flat)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    s = np.cross(d, c.normal(0, 1, (n, 3)) * (0.5, 0.5, 1))
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    length = size * c.uniform(0.5, 1.4, n)[:, None]
    plants.blades(p - d * length / 2, p + d * length / 2, s, length[:, 0] * c.uniform(0.5, 1.0, n), m, fold=0.22, name=name)


def spill(x, y, r, m, h=0.012, squash=0.8, dish=0.0, seed=0):
    """A thin uneven patch lying on the ground: ash, spilt mortar, dung. `dish`: how far its middle sinks."""
    if not stage.wanted():
        return
    c = rng(f'spill{x:.2f}{y:.2f}{seed}')
    p = [c.uniform(0, math.tau) for _ in range(4)]
    n, rings = 72, 13
    a = np.arange(n) * math.tau / n
    edge = r * (0.86 + 0.13 * np.sin(2 * a + p[0]) + 0.09 * np.sin(3 * a + p[1]) + 0.05 * np.sin(7 * a + p[2]) + 0.025 * np.sin(17 * a + p[3]))
    q = np.linspace(1, 0.02, rings)[:, None]
    px, py = x + q * edge * np.cos(a), y + q * edge * np.sin(a) * squash
    pz = h * np.sqrt(np.clip((1 - q) / 0.42, 0, 1)) * (1 - dish * np.clip(1 - q / 0.75, 0, 1)) * (1 + 0.14 * np.sin(px * 90 + p[3]) * np.sin(py * 77)) + 0.0012 * (q < 1)
    k = (np.arange(rings - 1)[:, None] * n + np.arange(n)[None]).ravel()
    j = (np.arange(rings - 1)[:, None] * n + (np.arange(n)[None] + 1) % n).ravel()
    cloud(np.stack([px, py, pz], axis=-1).reshape(-1, 3), np.stack([k, k + n, j + n, j], axis=1), m, smooth=True, name='spill')
    cloud(np.stack([px[-1], py[-1], pz[-1]], axis=-1), np.arange(n)[None, ::-1].copy(), m, name='spill')


def straw(x, y, w, d, n=60, size=0.05, m='thatch', z=0.004):
    """Loose straw, chaff and reed ends trodden into the ground."""
    c = rng(f'straw{x:.2f}{y:.2f}')
    lines = []
    for _ in range(n):
        px, py, a, k = x + w * c.random(), y + d * c.random(), c.uniform(0, math.pi), size * c.uniform(0.4, 1.2)
        lines.append(((px, py, z), (px + k * math.cos(a), py + k * math.sin(a), z)))
    reeds(lines, m, 0.0032, seed=f'straw{x:.2f}{y:.2f}')


def mats(x0, y0, x1, y1, h, m='reedgrey', lean=0.0, foot=0.0):
    """A stretch of reed matting tied upright between two ground points: close stems, three cords across."""
    c = rng(f'mats{x0:.2f}{y0:.2f}{x1:.2f}')
    n = max(4, round(math.hypot(x1 - x0, y1 - y0) / 0.0095))
    stems = []
    for i in range(n):
        t = (i + c.uniform(-0.3, 0.3)) / n
        px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        stems.append(((px, py, foot), (px + c.gauss(0, 0.004), py + lean + c.gauss(0, 0.004), h * c.uniform(0.94, 1.05))))
    foots, tops = np.array([s[0] for s in stems]), np.array([s[1] for s in stems])
    if stage.wanted():
        plants.stems(foots, tops, 0.0062, m, taper=0.75, name='mat')
    for t in (0.15, 0.5, 0.86):
        z = foot + (h - foot) * t
        for q in (-0.006, 0.006):
            rod((x0, y0 + lean * t + q, z), (x1, y1 + lean * t + q, z), 0.0036, 'rope', n=5)


def screen(points, h, post=0.012, m='reedgrey', wide=0.02):
    """Mats tied to posts along ground points."""
    for i, (x, y) in enumerate(points):
        rod((x, y - 0.012, 0), (x + 0.006 * (-1) ** i, y - 0.012, h + wide * (1 + i % 2)), post, 'woodup')
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        mats(x0, y0, x1, y1, h, m)


def coils(x, y, r, rows, thick, m='coil', z=0.0, shrink=0.0):
    """Rings of straw rope one on the other."""
    for i in range(rows):
        k = r - shrink * i
        tube([(x + k * math.cos(t * math.tau / 26), y + k * math.sin(t * math.tau / 26), z + thick * (0.7 + 1.5 * i)) for t in range(27)], thick, m, n=6)


def flat_basket(x, y, long=0.09, wide=0.054, h=0.02, m='coil', turn=0.0, full=None):
    """The shallow boat-shaped basket of the Faiyum."""
    lathe(x, y, [(long * 0.26, 0), (long * 0.44, h * 0.6), (long * 0.5, h), (long * 0.45, h), (long * 0.38, h * 0.55), (0.003, h * 0.4)], m, squash=wide / long, turn=turn, n=22)
    if full:
        lathe(x, y, [(long * 0.40, 0), (long * 0.25, h * 0.4), (0.003, h * 0.7)], full, h * 0.6, squash=wide / long, turn=turn, n=16)


# ---------------------------------------------------------------- grain pits (mission 1)

def pit(x, y, r, deep, lined=True, full=None):
    """A real hole in the ground with upright sides. Only what is seen through its mouth is built: the ground of the
    pictures hides nothing. `full`: depth at which the grain lies."""
    if not stage.wanted():
        return
    dig([(x + r * math.cos(i * math.tau / 40), y + r * math.sin(i * math.tau / 40)) for i in range(40)])
    n, c = 72, chance(f'pit{x:.2f}{y:.2f}')
    bottom = full if full else deep
    row = 0.0135                                    # one coil of straw, 6 cm
    t = np.linspace(0, bottom, max(8, int(bottom / row * 5)))
    bulge = 0.0055 * np.abs(np.sin(np.pi * t / row)) if lined else 0.004 * np.cumsum(c.normal(0, 0.5, len(t))) / 3
    for m in (('coil',) if lined else ('sand',)):
        a = np.linspace(-math.pi, 0, n)                          # the north half
        seen = np.minimum(bottom, np.maximum(0, -2 * r * np.sin(a) / LIFT))
        z = np.minimum(t[None, :], seen[:, None])
        rr = r + 0.002 - bulge[None, :] * np.where(z < seen[:, None] - 1e-9, 1, 0)
        p = np.stack([x + rr * np.cos(a)[:, None], y + rr * np.sin(a)[:, None], -z], axis=-1).reshape(-1, 3)
        k = (np.arange(n - 1)[:, None] * len(t) + np.arange(len(t) - 1)[None]).ravel()
        cloud(p, np.stack([k, k + 1, k + len(t) + 1, k + len(t)], axis=1), m, smooth=True, name='pit')
    # its floor, or the grain in it
    px = np.linspace(-r, r, 41)
    half = np.sqrt(np.maximum(0, r * r - px * px))
    rows = np.linspace(0, 1, 15)
    y0, y1 = -half, np.maximum(-half, half - LIFT * bottom)
    gy = y0[:, None] + (y1 - y0)[:, None] * rows[None]
    gx = np.repeat(px[:, None], 15, axis=1)
    k = (np.arange(40)[:, None] * 15 + np.arange(14)[None]).ravel()
    cloud(np.stack([x + gx, y + gy, np.full_like(gx, -bottom)], axis=-1).reshape(-1, 3), np.stack([k, k + 1, k + 16, k + 15], axis=1), 'emmer' if full else ('muddark' if lined else 'sand'), name='floor')
    if full:
        q, a = r * 0.86 * np.sqrt(c.random(220)), c.uniform(0, math.tau, 220)
        ex, ey = q * np.cos(a), q * np.sin(a)
        ok = ey < np.sqrt(np.maximum(0, r * r - ex * ex)) - LIFT * bottom - 0.012
        e = np.stack([x + ex, y + ey, np.full(220, -bottom + 0.004)], axis=1)[ok]
        w = c.uniform(0, math.tau, len(e))
        way = np.stack([np.cos(w), np.sin(w), 0.25 * np.ones(len(e))], axis=1)
        plants.blades(e, e + way * 0.02, np.stack([-np.sin(w), np.cos(w), 0 * w], axis=1), 0.008, 'emmer', name='ears')


def lid(x, y, r, m='lidclay', at=None, rim=True):
    """A hard flat lid of clay mortar; the rim of the basket shows round it."""
    c = rng(f'lid{x:.2f}{y:.2f}')
    if rim:
        coils(x, y, r * 1.0, 1, 0.0095)
    wob = [c.uniform(-1, 1) for _ in range(5)]
    pts = []
    for i in range(30):
        a = i * math.tau / 30
        q = r * (0.955 + 0.02 * math.sin(2 * a + wob[0] * 3) + 0.02 * wob[1] * math.sin(3 * a + wob[2] * 3) + 0.012 * math.sin(7 * a + wob[3] * 4))
        pts.append((x + q * math.cos(a), y + q * math.sin(a)))
    prism(pts, 0.017, m, z=0.002, bevel=0.006)
    if c.random() < 0.35:       # a crack across, and where it was mended with a dab of new mortar
        a = c.uniform(0, math.pi)
        px, py = x - r * 0.8 * math.cos(a), y - r * 0.8 * math.sin(a)
        for i in range(5):
            nx, ny = x + r * (-0.8 + 0.32 * (i + 1)) * math.cos(a) + c.uniform(-.01, .01), y + r * (-0.8 + 0.32 * (i + 1)) * math.sin(a) + c.uniform(-.01, .01)
            rod((px, py, 0.0185), (nx, ny, 0.0185), 0.0028, 'muddark', n=4)
            px, py = nx, ny


def leaning_lid(x, y, r, m='lidclay'):
    """A lid tipped on its edge against a stone, and the piece that broke off it."""
    v, n = [], 24
    for s in (0, 1):
        for i in range(n):
            a = i * math.tau / n
            q = r * (0.95 + 0.03 * math.sin(3 * a))
            if 0.6 < a < 1.7:
                q *= 0.74                                        # broken corner
            u, w = q * math.cos(a), q * math.sin(a)
            v.append((x + u, y - w * 0.80 - 0.012 * s, 0.02 + (w + r * 0.95) * 0.42 + 0.016 * s))
    mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, 0.004)
    ball(x + r * 0.3, y - r * 0.5, 0.03, 0.035, 'rock', rough=0.12)
    box(x + r * 0.55, y + r * 0.75, r * 0.6, r * 0.42, 0.016, m, turn=28, bevel=0.005)


PITS = (
    ([(0.40, 0.46, .125, 0), (0.70, 0.36, .105, 1), (0.66, 0.66, .115, 0), (0.33, 0.80, .080, 1), (1.72, 0.40, .115, 1), (2.03, 0.55, .150, 'open'), (2.40, 0.36, .100, 0), (2.42, 0.68, .125, 0),
      (2.72, 0.55, .070, 1), (1.12, 1.30, .155, 'empty'), (1.46, 1.20, .110, 0), (1.42, 1.50, .130, 1), (0.36, 1.86, .120, 'empty2'), (0.62, 2.04, .095, 1), (0.40, 2.22, .145, 0), (2.62, 1.52, .105, 0),
      (2.36, 1.68, .130, 1), (2.60, 1.92, .115, 'plain')],
     dict(jar=(0.84, 2.34), hollow=(1.62, 2.38), away=(2.32, 0.98), heap=(2.74, 2.24))),
    ([(1.20, 0.42, .130, 1), (1.50, 0.34, .095, 0), (1.46, 0.60, .115, 0), (1.82, 0.52, .150, 'empty'), (0.34, 1.02, .110, 'empty2'), (0.62, 0.90, .135, 1), (0.60, 1.22, .100, 0), (0.30, 1.32, .075, 0),
      (2.36, 1.16, .125, 0), (2.66, 1.06, .105, 1), (2.62, 1.38, .130, 0), (1.42, 1.62, .155, 'open'), (1.10, 1.76, .115, 0), (1.26, 2.06, .125, 1), (2.36, 2.30, .110, 'plain'), (2.66, 2.12, .090, 0)],
     dict(jar=(0.84, 2.02), hollow=(0.44, 2.42), away=(1.76, 1.92), heap=(2.14, 2.56))),
)


@model('storePit', 3, 3, variants=2, uneven=0.6, site='own', margin=(0.3, 0.5, 0.6, 0.3))
def store_pit():
    pits, at = PITS[variant()]
    step = building()
    if step is not None:                            # the pits are dug one after another, lined, filled and closed
        with only('site'):
            for i, (x, y, r, kind) in enumerate(pits):
                done = (0, 5, 11, 16)[step] - i
                if done > 5:
                    lid(x, y, r, 'lidclay')
                elif done > 2:
                    pit(x, y, r, 0.13)
                    coils(x, y, r, 1, 0.0095)
                elif done > 0:
                    pit(x, y, r, 0.05 + 0.04 * done, lined=False)
                    spill(x + r + 0.12, y + 0.05, 0.12, 'sand', 0.05)
            x, y = at['hollow']
            for i in range(3 - min(step, 2)):
                coils(x + 0.02 * i, y - 0.13 * i, 0.08 - 0.012 * i, 4, 0.012)
            basket(x + 0.24, y - 0.04, 0.05, 0.05)
            if step in (1, 2):
                x, y = pits[(4, 10)[step - 1]][:2]
                folk(x - 0.05, y + 0.32, 'hoe', 'n', holds='hoe', wear='loin', who='early-man')
                folk(at['hollow'][0] + 0.3, at['hollow'][1] - 0.3, 'head', 'w', holds='basket', wear='loin', who='early-man')
        return
    for i, (x, y, r, kind) in enumerate(pits):
        if kind == 'open':
            pit(x, y, r, 0.16, full=0.045)
            coils(x, y, r, 1, 0.0105)
        elif kind in ('empty', 'empty2'):
            pit(x, y, r, 0.15)
            coils(x, y, r, 1, 0.0105)
        elif kind == 'plain':
            pit(x, y, r, 0.12, lined=False)
        else:
            lid(x, y, r, ('lidclay', 'lidold')[kind], rim=i % 3 != 1)
    x, y = at['jar']                                # a large jar in a pit of its own, its mouth just above the ground
    lathe(x, y, [(0.085, 0), (0.074, 0.018), (0.058, 0.026), (0.066, 0.036), (0.054, 0.036), (0.050, 0.02)], 'roughpot', n=24)
    lathe(x, y, [(0.052, 0), (0.05, 0.002)], 'dark', 0.022, n=20)
    x, y = at['hollow']                             # where the mortar was mixed
    with paving():
        spill(x, y, 0.19, 'crust', 0.020, dish=0.8)
        spill(x + 0.30, y + 0.07, 0.12, 'crust', 0.014, dish=0.7)
        spill(x - 0.01, y, 0.085, 'lidclay', 0.009)
    spill(*at['heap'], 0.16, 'sand', 0.06)   # clean sand out of the last pit
    with item():
        ox_, oy, r = next((p[0], p[1], p[2]) for p in pits if p[3] == 'open')
        leaning_lid(*at['away'], 0.125)
        flat_basket(ox_ - r - 0.10, oy + 0.10, full='emmer', turn=20)
        ball(ox_ + r + 0.05, oy + 0.11, 0.008, 0.02, 'white', rx=0.026, ry=0.014, rz=0.008, n=12)       # the mussel shell
        for a, b in (((-0.06, 0.20), (0.10, 0.245)), ((-0.02, 0.25), (0.12, 0.20))):                    # sticks of tamarisk for beating out the ears
            rod((ox_ + a[0], oy + a[1], 0.008), (ox_ + b[0], oy + b[1], 0.012), 0.006, 'wood', r2=0.004)
        ex, ey, er = next((p[0], p[1], p[2]) for p in pits if p[3] == 'empty')
        rod((ex + er + 0.05, ey + 0.13, 0.01), (ex + er + 0.16, ey + 0.10, 0.01), 0.0065, 'woodpale')   # straight sickle, flints set in its edge
        rod((ex + er + 0.055, ey + 0.137, 0.013), (ex + er + 0.12, ey + 0.119, 0.013), 0.0035, 'charcoal')
        basket(ex - er - 0.10, ey + 0.05, 0.05, 0.05, m='coil')
        for dx, dy, s in ((0.18, -0.05, 0.6), (0.25, 0.02, 0.48)):
            bowl(at['jar'][0] + dx, at['jar'][1] + dy, 0.045 * s / 0.6, 'roughpot')
        coils(at['hollow'][0] + 0.30, at['hollow'][1] - 0.20, 0.055, 2, 0.011)      # a lining half made
    with working():
        folk(ox_ + r + 0.13, oy + 0.02, 'scoop', 'w', woman=True, who='early-woman')
        folk(ex - er - 0.16, ey + 0.16, 'hands', 'e', holds='basket', wear='loin', who='early-man')
        folk(at['hollow'][0] - 0.02, at['hollow'][1] - 0.18, 'tread', 's', wear='loin', who='early-man')


# ---------------------------------------------------------------- granary

def bin_(x, y, r, h, hatch=True, open_=False):
    """A round grain bin: a short upright drum that closes to a rounded top, a knob of clay in the hole on top, and low in its
    side a small square hatch with frame and shutter. Everything of grey mud. Call it in core(): on a building site it rises
    as an open drum."""
    foot = [(1.02, 0), (1.03, 0.04), (1.0, 0.12), (0.995, 0.30), (0.97, 0.47), (0.90, 0.63), (0.77, 0.77), (0.58, 0.88), (0.36, 0.955), (0.19, 0.985)]
    lathe(x, y, [(r * a, h * b) for a, b in foot] + [(r * 0.17, h * 0.99)], 'binmud', n=34)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    if open_:                                       # its lid off, and lying beside the hole
        lathe(x, y, [(r * 0.24, 0), (r * 0.25, 0.014), (r * 0.17, 0.018), (r * 0.15, 0.004)], 'mudplain', h * 0.975, n=18)
        lathe(x, y, [(r * 0.16, 0), (r * 0.15, 0.002)], 'dark', h * 0.985, n=16)
    else:
        lathe(x, y, [(r * 0.25, 0), (r * 0.27, 0.012), (r * 0.22, 0.024), (r * 0.09, 0.030), (r * 0.085, 0.044), (r * 0.12, 0.056), (r * 0.10, 0.070), (0.003, 0.075)], 'mudplain', h * 0.972, n=18)
    if hatch:
        w, z, face = 0.088, 0.105, y + r * 0.985
        for bx, bz, bw, bh in ((x - w / 2 - 0.016, z - 0.016, w + 0.032, 0.018), (x - w / 2 - 0.016, z + w, w + 0.032, 0.018), (x - w / 2 - 0.016, z, 0.018, w), (x + w / 2 - 0.002, z, 0.018, w)):
            box(bx, face - 0.05, bw, 0.066, bh, 'wood', z=bz, bevel=0.003)
        box(x - w / 2, face - 0.04, w, 0.046, w, 'dark' if hatch == 'open' else 'woodpale', z=z, bevel=0.002)
        if hatch == 'open':                         # the shutter pulled up, grain on the sill
            box(x - w / 2 + 0.004, face - 0.01, w - 0.008, 0.02, w * 0.5, 'woodpale', z=z + w * 0.6, bevel=0.002)
            ball(x, face + 0.004, z + 0.008, 0.02, 'emmer', rx=0.036, ry=0.018, rz=0.022, n=10)
        else:
            rod((x - 0.02, face + 0.009, z + w * 0.5), (x + 0.02, face + 0.009, z + w * 0.5), 0.006, 'wood')


def grain_cone(x, y, r, bite=70, salt=0, m='emmer'):
    """Grain tipped out on a swept floor: a low cone as steep as grain lies, with a tip, loose grain round its foot, and a bite where a
    measure went in (`bite`: the side, in degrees, 90 south)."""
    if not stage.wanted():
        return
    a = math.radians(bite)
    bx, by = x + r * 0.86 * math.cos(a), y + r * 0.86 * math.sin(a)
    cell = 0.0125
    n = round(r * 1.35 / cell)
    gx, gy = np.meshgrid(x + np.arange(-n, n + 1) * cell, y + np.arange(-n, n + 1) * cell)
    far = np.hypot(gx - x, (gy - y) * 1.06) / r + 0.07 * swell(gx, gy, 0.22, salt + 40) + 0.025 * swell(gx, gy, 0.06, salt + 41)
    slope = 0.60                                    # grain lies at about thirty degrees
    gz = r * slope * np.where(far < 0.16, 1 - 0.55 * far - 0.045, 1 - far)
    gone = np.hypot(gx - bx, gy - by) / (r * 0.52)
    gz = np.minimum(gz, r * slope * np.maximum(0.0, 0.95 * gone - 0.30))
    gz = np.maximum(gz, 0.0) + 0.0016 * swell(gx, gy, 0.03, salt + 42) * (gz > 0.004)
    lies = gz > 0.0008
    w = 2 * n + 1
    k = (np.arange(w - 1)[:, None] * w + np.arange(w - 1)[None]).ravel()
    faces = np.stack([k, k + w, k + w + 1, k + 1], axis=1)
    faces = faces[lies.ravel()[faces].any(axis=1)]
    if stage.now.flip is not None:
        faces = faces[:, ::-1]
    cloud(np.stack([gx, gy, np.maximum(gz, 0.0006)], axis=-1).reshape(-1, 3), faces, M(m), smooth=True, name='graincone')
    strew(x, y, r * 1.22, r * 1.14, 260, m, 0.0062, salt=salt)
    strew(bx, by, r * 0.62, r * 0.50, 90, m, 0.0062, salt=salt + 1)


def gateway(x, y, w, h, thick=0.08):
    """A narrow door in a yard wall: posts and lintel painted dark red, a sill of worn limestone. The wall's middle line is at y."""
    for px in (x - 0.035, x + w - 0.005):
        box(px, y - thick / 2 - 0.012, 0.04, thick + 0.024, h, 'red', bevel=0.005)
    box(x - 0.06, y - thick / 2 - 0.014, w + 0.12, thick + 0.028, 0.045, 'red', z=h, bevel=0.006)
    with paving():
        box(x - 0.03, y - thick / 2 - 0.03, w + 0.06, thick + 0.06, 0.014, 'sill', bevel=0.004)


def measure(x, y, z=0.0, tipped=False):
    """The grain measure: a small tapering tub of staves, bound twice."""
    if tipped:
        rod((x, y, 0.036), (x + 0.075, y + 0.02, 0.030), 0.036, 'woodpale', r2=0.029, n=16)
        rod((x - 0.001, y, 0.036), (x + 0.002, y, 0.036), 0.030, 'dark', n=14)
        return
    lathe(x, y, [(0.036, 0), (0.031, 0.075), (0.026, 0.075), (0.028, 0.02)], 'woodpale', z, n=16)
    for zz in (0.018, 0.055):
        lathe(x, y, [(0.036, 0), (0.0365, 0.004), (0.035, 0.008)], 'wood', z + zz, n=16)


def grain_sack(x, y, lying=None, full=True):
    """A sack of undyed cloth; lying: the way its neck points, in degrees."""
    if lying is None:
        sack(x, y, 1.0 if full else 0.8, 'sackcloth')
        return
    a = math.radians(lying)
    skin([((x - 0.03 * math.cos(a), y - 0.03 * math.sin(a), 0.036), (x + 0.035 * math.cos(a), y + 0.035 * math.sin(a), 0.032), 0.042, 0.036),
          ((x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), 0.030), (x + 0.085 * math.cos(a), y + 0.085 * math.sin(a), 0.026), 0.014, 0.024)], 'sackcloth', cell=0.006, name='sack')


custom('sackcloth', base='#cfc09f', shade='#b3a27f', light='#e0d4b8', bump=0.3, grain=30)


@model('granary', 3, 3, variants=2)
def granary():
    v = variant()
    high = 0.42                                      # the yard wall, as high as a man's reach
    wall = ('mud', 'plasterwarm')[v]
    door_at = (1.62, 0.86)[v]
    court(0.10, 0.16, 2.80, 2.70, high, wall, gate=(door_at, 0.24), thick=0.085)
    gateway(0.10 + door_at, 0.16 + 2.70 - 0.0425, 0.24, 0.36, 0.085)
    if v == 0:      # one row of six, shoulder to shoulder, along the north wall
        row = [(0.445, 0.53, .235, .60), (0.90, 0.51, .245, .635), (1.37, 0.53, .24, .615), (1.83, 0.50, .245, .64), (2.27, 0.53, .225, .585), (2.645, 0.57, .175, .47)]
        poles, ladder_at = (0.36, 2.40, 0.735, 0.385), (2.02, 1.06, 0.46)
        heap_at, scribe, donkey_at = (0.70, 1.72), (1.42, 1.98), (2.42, 1.92)
    else:           # built in two goes: four large ones behind, three small ones later along the east wall
        row = [(0.46, 0.55, .25, .635), (0.955, 0.52, .255, .66), (1.46, 0.54, .25, .64), (1.95, 0.53, .24, .61), (2.50, 0.62, .205, .50), (2.52, 1.04, .205, .51), (2.54, 1.45, .19, .47)]
        poles, ladder_at = (0.36, 2.04, 0.765, 0.40), (0.64, 1.08, 0.47)
        heap_at, scribe, donkey_at = (1.62, 1.70), (0.88, 1.92), (2.42, 2.22)
    with core():
        for i, (x, y, r, h) in enumerate(row):
            bin_(x, y, r, h, hatch='open' if i == (1, 2)[v] and state() == 'work' else True, open_=i == (3, 0)[v])
    with fragile():                                 # two poles from bin to bin, on which the men with the sacks walk
        x0, x1, y, z = poles
        for dy, dz in ((0.0, 0.0), (0.045, -0.026)):
            rod((x0, y + dy, z + dz), (x1, y + dy + 0.01, z + dz + 0.01), 0.014, 'wood')
        ladder(*ladder_at, lean=0.27, rungs=5)
    x, y = heap_at
    with item():
        grain_cone(x, y, 0.29, bite=100, salt=v)
        measure(x + 0.30, y + 0.05)
        measure(x + 0.24, y - 0.20, tipped=True)
        basket(x - 0.30, y + 0.06, 0.055, 0.05, full='emmer', m='basket')
        for dx, dy, way in ((0.44, 0.17, None), (0.55, 0.21, None), (0.47, 0.27, None), (0.60, 0.33, 200)):
            grain_sack(x + dx, y + dy, way)
        hx, hy, hr = row[(1, 2)[v]][:3]
        tall_jar(hx + 0.13, hy + hr + 0.12, 0.8, 'pot', lid=None)
        if v == 0:
            mat_on_ground(0.24, 2.20, 0.42, 0.30, 'reed')
            jars([(0.24, 1.14), (0.34, 1.10)], 'potpale', 1.1)
            rod((2.72, 1.10, 0.0), (2.76, 1.02, 0.46), 0.008, 'wood')           # a winnowing broom left against the wall
        else:
            mat_on_ground(0.30, 2.24, 0.36, 0.34, 'reedx')
            jars([(0.26, 1.18), (0.36, 1.25), (0.25, 1.32)], 'potpale', 1.05)
            bricks(2.30, 2.58, 4, 1, 2)
        bowl(scribe[0] + 0.10, scribe[1] + 0.09, 0.02, 'potpale')
    with working():
        folk(x - 0.06, y + 0.29, 'scoop', 'n', holds='grain')
        folk(ladder_at[0] + 0.22, ladder_at[1] + 0.12, 'shoulder', 'n', holds='sack', wear='loin')
        folk(*scribe, 'write', 'e' if v == 0 else 'e', holds='board', wear='long', hair='wig')
        donkey(*donkey_at, face=('w', 's')[v], load='basket')


# ---------------------------------------------------------------- bakery

def bread_pot(x, y, z=0.0, size=1.0, down=False, m='breadpot', full=None):
    """A heavy clay bread pot, a thick-walled bell 35 cm wide. down: standing on its rim, as they were heated and as lids."""
    r, h = 0.039 * size, 0.080 * size
    if down:
        lathe(x, y, [(r * 0.98, 0), (r, h * 0.12), (r * 0.80, h * 0.5), (r * 0.60, h * 0.86), (r * 0.44, h), (0.003, h * 1.01)], m, z, n=16)
        return
    lathe(x, y, [(r * 0.45, 0), (r * 0.62, h * 0.15), (r * 0.82, h * 0.55), (r, h), (r * 0.74, h), (r * 0.6, h * 0.6)], m, z, n=16)
    if full:
        lathe(x, y, [(r * 0.72, 0), (r * 0.4, 0.006), (0.003, 0.008)], full, z + h * 0.82, n=12)


def rough_wall(x, y, w, d, h, m='sootwall'):
    """A low wall of field stones and mud, its top worn by use as a work-top."""
    low_wall(x, y, w, d, h, m)
    c, long = rng(f'stones{x:.2f}{y:.2f}'), max(w, d)
    for i in range(round(long / 0.075)):
        t = (i + c.uniform(0.1, 0.9)) / round(long / 0.075)
        px, py = (x + w * t, y + d * c.uniform(0.3, 0.7)) if w > d else (x + w * c.uniform(0.3, 0.7), y + d * t)
        r = c.uniform(0.018, 0.034)
        ball(px, py, h - 0.004, r, c.choice(('sootstone', 'sootwall', 'sootwall')), rz=r * 0.45, rough=0.2, seed=i, n=8)
        if w > d:                                   # stones showing in its south face
            ball(px + 0.02, y + d - 0.004, h * c.uniform(0.2, 0.8), r, c.choice(('sootstone', 'sootwall', 'sootwall')), ry=r * 0.5, rz=r * 0.7, rough=0.2, seed=i + 50, n=8)


def ash_floor(x, y, w, d, deep):
    """Ash left where it fell until it filled the room, trodden into hollows."""
    c = rng(f'ash{x:.2f}{y:.2f}')
    p = [c.uniform(0, 6) for _ in range(4)]

    def height(gx, gy):
        return deep * (0.9 + 0.16 * np.sin(gx * 11 + p[0]) * np.cos(gy * 9 + p[1]) + 0.10 * np.sin(gx * 27 + p[2]) * np.sin(gy * 31 + p[3]))

    with litter():                      # it comes with the fires, not with the walls
        terrain(x, y, w, d, height, 'ashfloor', cell=0.02, name='ashes')


def vat(x, y, r=0.085, h=0.09, z=0.0, full='dough', m='breadburnt'):
    """A big clay vat; sunk to half its height, so that its rim stands a hand above the ash."""
    lathe(x, y, [(r * 0.80, 0), (r * 0.94, h * 0.4), (r, h), (r * 0.86, h), (r * 0.80, h * 0.7)], m, z, n=22)
    lathe(x, y, [(r * 0.84, 0), (r * 0.5, 0.004), (0.003, 0.006)], full, z + h * 0.72, n=20)


def bake_room(x, y, w, d, side=1, pots=14, seed=0):
    """One bakery as they were dug up at Giza: a raised hearth with pots heating in one corner, three vats sunk in the
    opposite one, and along a wall two rows of hollows in the ash with pot upon pot."""
    c = rng(f'room{x:.2f}{seed}')
    ash_floor(x, y, w, d, 0.045)
    at = lambda u: x + (u if side > 0 else w - u)       # noqa: E731    from the hearth's side
    with core():
        hx, hy = at(0.14), y + 0.14
        box(hx - 0.13, hy - 0.12, 0.26, 0.24, 0.085, 'ashblack', bevel=0.02)
        for k, (px, py) in enumerate(((-0.06, -0.05), (0.03, -0.06), (-0.05, 0.035), (0.04, 0.03), (0.085, -0.02))):
            bread_pot(hx + px, hy + py, 0.09, 0.98, True, c.choice(('breadburnt', 'breadpot', 'breadburnt')))
        for px, py in ((-0.012, -0.012), (0.028, 0.004)):
            bread_pot(hx + px, hy + py, 0.165, 0.95, True, 'breadpot')
        for px, py in ((0.10, 0.13), (0.22, 0.17), (0.20, 0.06)):
            vat(at(w - px), y + d - py, 0.062, 0.10, 0.0, c.choice(('dough', 'dough', 'mudwet')))
    with item():
        for i in range(pots // 2):                      # the egg box
            for j in (0, 1):
                px, py = at(w - 0.052 - 0.088 * j + c.uniform(-.004, .004)), y + 0.055 + 0.086 * i
                if py > y + d - 0.28:
                    continue
                lid_on = c.random() < 0.72
                bread_pot(px, py, 0.012, 0.95, m='breadpot', full='dough')
                if lid_on:
                    bread_pot(px, py, 0.082, 0.98, True, c.choice(('breadpot', 'breadburnt', 'breadpot', 'breadpotred')))
        for i in range(5):                              # brushwood by the hearth
            a = at(0.06 + 0.012 * i)
            rod((a, y + 0.32 + 0.01 * i, 0.055 + 0.006 * i), (a + 0.02 * side, y + 0.50 + 0.012 * i, 0.06), 0.006, 'bark', r2=0.004)
    with working():
        ball(at(0.14), y + 0.265, 0.055, 0.03, 'red', rx=0.07, rz=0.012, n=10)
    smoke(at(0.14), y + 0.14, 0.22, 0.8)


def loaves(x, y, w, d, seed=0):
    """Bread cooling on a mat: tall cones from the pots, flat rounds and ovals."""
    c = rng(f'loaves{x:.2f}{seed}')
    mat_on_ground(x, y, w, d, 'reed')
    keep_off(x, y, w, d)
    nx, ny = round(w / 0.082), round(d / 0.082)
    for j in range(ny):
        for i in range(nx):
            px, py = x + w * (i + 0.5) / nx + c.uniform(-.02, .02), y + d * (j + 0.5) / ny + c.uniform(-.018, .018)
            if c.random() < 0.18:
                continue
            if i < nx * 0.55:
                lathe(px, py, [(0.030, 0), (0.030, 0.012), (0.019, 0.05), (0.010, 0.068), (0.002, 0.07)], c.choice(('bread', 'crumb')), 0.007, n=14)
            elif j % 2:
                ball(px, py, 0.016, 0.034, c.choice(('bread', 'crumb')), rz=0.012, n=14)
            else:
                ball(px, py, 0.018, 0.034, 'bread', rx=0.040, ry=0.022, rz=0.016, n=14)


def beer_jars(points, m='potpale'):
    c = rng(f'beer{points[0]}')
    for x, y in points:
        tall_jar(x, y, c.uniform(0.88, 1.08), m, lid='mudblack')


def saddle_stone(x, y, z=0.0):
    """A sloping grinding stone in its low mud setting, the miller kneels at its east end; meal falls into a pan at the west."""
    box(x - 0.085, y - 0.045, 0.17, 0.09, 0.03, 'mudplain', z=z, bevel=0.012)
    box(x - 0.075, y - 0.032, 0.15, 0.064, 0.02, 'granite', z=z + 0.028, tilt=-9, bevel=0.01)
    ball(x + 0.005, y, z + 0.06, 0.013, 'basalt', ry=0.036, n=10)
    bowl(x - 0.115, y, 0.034, 'potpale', z, full='white')


custom('beer', base='#a5834f', shade='#8a6a3c', light='#c0a06c', bump=0.3)
custom('dough', base='#cfb994', shade='#b39b74', light='#e2d1b2', bump=0.3)
custom('breadpotred', base='#b06a48', shade='#8b4e36', light='#c68763', bump=0.6, grain=20)
custom('mudblack', base='#3a302a', shade='#29211d', light='#50443b', bump=0.5)


@model('bakery', 3, 2, variants=2, site='own')
def bakery():
    v = variant()
    if v == 0:      # three narrow rooms against one back wall, the store built on at the end
        x0, y0, rooms, d = 0.12, 0.16, (0.60, 0.56, 0.60), 0.98
        store = (2.13, 0.16, 0.75, 0.80, 0.50)
    else:           # the store in front at the west, two rooms behind and a wide one for the beer
        x0, y0, rooms, d = 1.02, 0.14, (0.55, 0.55, 0.55), 0.92
        store = (0.12, 0.30, 0.82, 0.86, 0.54)
    thick, low = 0.07, 0.17
    sx, sy, sw, sd, sh = store
    walls(sx, sy, sw, sd, sh, 'mud', door=(0.30, 0.18, 0.33) if v == 0 else (0.42, 0.18, 0.33), windows=((0.10, 0.36),), beams=4)
    whole = sum(rooms) + thick * (len(rooms) + (v == 1))
    rough_wall(x0, y0, whole, thick, low + 0.05)
    x = x0
    rough_wall(x, y0 + thick * 0.8, thick, d - thick * 0.8, low)
    for i, w in enumerate(rooms):
        x += thick
        depth = d - (0.0, 0.10, 0.05)[i]
        gap = (0.12, 0.26, 0.20)[i]
        brew = (v == 1 and i == 2)
        if brew:
            ash_floor(x, y0 + thick * 0.8, w, depth - thick, 0.02)
            with core():
                for px, py, r, full in ((0.13, 0.14, 0.095, 'beer'), (0.34, 0.13, 0.085, 'dough'), (0.15, 0.37, 0.08, 'beer')):
                    vat(x + px, y0 + thick + py, r, 0.19, 0, full, 'pot')
        else:
            bake_room(x, y0 + thick * 0.8, w, depth - thick * 0.8, (1, -1, 1)[i] * (1 if v == 0 else -1), seed=i)
        rough_wall(x, y0 + depth - thick * 0.4, gap, thick, low - 0.02)             # the front, with the way in
        rough_wall(x + gap + 0.22, y0 + depth - thick * 0.4, w - gap - 0.22, thick, low - 0.02)
        x += w
        if i < len(rooms) - 1 or v == 1:
            rough_wall(x, y0 + thick * 0.8, thick, depth - thick * 0.4, low - 0.01 * i)
    with fragile():                                 # one room has a light roof on posts, black with smoke
        rx = x0 + thick + rooms[0] + thick if v == 0 else x0 + 3 * thick + rooms[0] + rooms[1]
        rw = rooms[1] if v == 0 else rooms[2]
        pole_shade(rx + 0.02, y0 + 0.05, rw - 0.04, 0.40 if v == 0 else 0.34, 0.50, m='sootreed', slope=0.05, post=0.019)
    if building() is not None:
        with only('site'):
            step = building()
            bricks(2.35, 1.70, 4, 2, 3 - step // 2)
            scattered(0.5, 1.72, 40 - 9 * step, 0.16, 0.055, 'rock', h=0.06, flat=0.9)
            spill(1.0, 1.75, 0.13, 'clay', 0.05)
            folk(1.4, 1.62, 'lay' if step else 'hoe', 'n', wear='loin')
            if step in (1, 2):
                folk(2.2, 1.74, 'shoulder', 'w', holds='bricks', wear='loin')
        return
    with core():                                    # the store's roof: fuel, and a mat with dates or malt drying
        if v == 0:
            for i in range(9):
                rod((sx + 0.12 + 0.012 * (i % 5), sy + 0.12 + 0.035 * i, sh + 0.02 + 0.012 * (i % 3)), (sx + 0.42 + 0.02 * (i % 3), sy + 0.10 + 0.037 * i, sh + 0.03 + 0.01 * (i % 2)), 0.012, 'bark', r2=0.008)
            box(sx + 0.50, sy + 0.14, 0.17, 0.30, 0.008, 'reed', z=sh, bevel=0.002)
        else:
            box(sx + 0.12, sy + 0.14, 0.36, 0.42, 0.008, 'reed', z=sh, bevel=0.002)
            box(sx + 0.15, sy + 0.17, 0.30, 0.36, 0.012, 'emmer', z=sh + 0.004, bevel=0.006)
    with item():
        if v == 0:
            hx, hy = 0.50, 1.62                     # ash and broken bread pots, thrown out at the door by the basketful
            loaves(1.02, 1.42, 0.42, 0.34)
            beer_jars([(2.80, 1.06), (2.69, 1.08), (2.80, 1.17), (2.70, 1.20), (2.61, 1.13)])
            bx, by, qx, qy = 2.60, 1.66, 1.90, 1.52
        else:
            hx, hy = 2.52, 1.62
            loaves(1.02, 1.36, 0.42, 0.34)
            beer_jars([(0.20, 1.28), (0.30, 1.27), (0.22, 1.38), (0.32, 1.38), (0.21, 1.48)])
            bx, by, qx, qy = 2.02, 1.52, 0.72, 1.62
        spill(hx, hy, 0.44, 'ash', 0.03, squash=0.62, seed=1)
        spill(hx - 0.02, hy - 0.03, 0.30, 'ashblack', 0.05, squash=0.6, seed=2)
        spill(hx, hy - 0.04, 0.27, 'ash', 0.085, squash=0.6, seed=3)
        scattered(hx, hy, 190, 0.33, 0.034, 'breadpotred', h=0.085, name='sherds', squash=0.62)
        scattered(hx + 0.02, hy, 90, 0.36, 0.034, 'breadburnt', h=0.085, name='sherds2', squash=0.62)
        for dx, dy in ((0.36, -0.10), (0.41, -0.02)):
            bread_pot(hx + dx, hy + dy, 0, 1.0, True)
        vat(bx, by, 0.085, 0.19, 0, 'beer', 'pot')  # waist-high, a man leans into it with both arms
        lathe(bx + 0.19, by - 0.05, [(0.03, 0), (0.055, 0.05), (0.052, 0.055), (0.04, 0.03)], 'basket', n=18)
        for k in (0, 1):
            saddle_stone(qx, qy + 0.20 * k)
        mortar(qx + (0.42 if v == 0 else -0.40), qy + 0.05, 0.05, 0.09)
        reed_bundle(2.30 if v == 0 else 1.55, 1.86, 0.34, 0.028, 'bark', turn=4)
    with working():
        for k in (0, 1):
            folk(qx + 0.13, qy + 0.20 * k, 'grind', 'w', woman=True, hair='cloth')
        folk(bx, by + 0.14, 'knead', 'n', wear='loin')
        folk(x0 + thick + 0.24, y0 + 0.52, 'bake', 'n', wear='loin')
        folk(qx + (0.42 if v == 0 else -0.40) - 0.13, qy + 0.08, 'pound', 'e', wear='loin')


# ---------------------------------------------------------------- fishery and fishing place

custom('twine', base='#8d7350', shade='#6d5639', light='#a88e69', bump=0.4)
custom('fishdry', base='#b98d5e', shade='#97693f', light='#d2ab7c', bump=0.5, rough=0.6)              # split fish, orange-brown inside
custom('fishskin', base='#8f948f', shade='#6d736f', light='#b5b9b1', bump=0.15, rough=0.4)
custom('catfish', base='#5c5e5b', shade='#434543', light='#7d7f79', bump=0.1, rough=0.35)
custom('tilapia', base='#a8a496', shade='#88867c', light='#c9b8ae', bump=0.1, rough=0.35)
custom('bonebits', base='#d6cbb4', shade='#b5a88d', light='#e8dfcd', bump=0.3)


def draped_net(x, y, w, h, posts=6, hang=0.235, floats=True, slope=0.0):
    """The long net hung in deep loops over a pole across a row of posts, floats along its upper rope."""
    c = rng(f'rail{x:.2f}{y:.2f}')
    step = w / (posts - 1)
    top = lambda px: h + 0.008 * math.sin(px * 5)       # noqa: E731
    for i in range(posts):
        px = x + step * i + (c.uniform(-.02, .02) if 0 < i < posts - 1 else 0)
        rod((px, y, 0), (px + c.uniform(-.012, .012), y, h + c.uniform(0.02, 0.055)), 0.0125, 'woodup', r2=0.010)
    for a, b in ((0, 0.58), (0.42, 1)):
        rod((x + w * a - 0.04 * (a == 0), y, top(x + w * a)), (x + w * b + 0.04 * (b == 1), y, top(x + w * b)), 0.011, 'wood')
    if not stage.wanted():
        return
    # each loop between two posts hangs in front of the pole: threads down it and threads along it
    n, m = round(w / 0.0085), 23
    u = np.linspace(0, 1, n)
    v = np.linspace(0, 1, m)
    ripple = 0.5 + 0.5 * np.cos(u * math.tau * (posts - 1))      # 1 at a post, 0 at the lowest point of a loop
    k = np.array([c.uniform(0.75, 1.15) for _ in range(posts)])
    deep = hang * (0.50 + 0.50 * np.sqrt(np.maximum(0, 1 - ripple))) * np.interp(u * (posts - 1), np.arange(posts), k)
    X = x + w * u[:, None] + 0.006 * np.sin(v[None] * 5 + u[:, None] * 40)
    Y = y + 0.014 + (0.012 * np.sin(u * 47) + 0.030)[:, None] * v[None] ** 0.8
    Z = h + 0.012 - deep[:, None] * v[None]
    p = np.stack([X, Y, Z], axis=-1)
    plants.stems(p[:, :-1].reshape(-1, 3), p[:, 1:].reshape(-1, 3), 0.0017, 'twine', taper=1.0, name='net')
    plants.stems(p[:-1].reshape(-1, 3), p[1:].reshape(-1, 3), 0.0017, 'twine', taper=1.0, name='net')
    b = p + (0, -0.03, 0)                                         # its other side, behind the pole
    plants.stems(b[:, :12].reshape(-1, 3), b[:, 1:13].reshape(-1, 3), 0.0017, 'twine', taper=1.0, name='net')
    tube([tuple(q) for q in p[::3, -1]], 0.0045, 'rope', n=5)
    if floats:                                                    # wooden wedges, narrow end down
        f = p[5::11, -1]
        plants.blades(f + (0, 0.008, 0.012), f + (0, 0.010, -0.030), np.tile([1.0, 0, 0], (len(f), 1)), 0.026, 'woodpale', fold=0.35, name='floats')


def split_fish(points, z=0.012, size=1.0, hang=False):
    """Fish slit down the back and opened flat like a book, the head and backbone left in. points: (x, y, turn)."""
    c = rng(f'fish{points[0]}{hang}')
    for x, y, turn in points:
        k = size * c.uniform(0.8, 1.2)
        a = math.radians(turn + c.uniform(-9, 9))
        ring = [(0.062, 0), (0.05, 0.014), (0.036, 0.020), (0.022, 0.036), (-0.005, 0.040), (-0.034, 0.024), (-0.052, 0.008), (-0.074, 0.022), (-0.068, 0)]
        ring += [(u, -w) for u, w in ring[-2:0:-1]]

        def at(u, w, up):
            u, w = u * k, w * k
            if hang:
                return (x + w, y + abs(w) * 0.35 + up, z - (0.062 * k - u))
            return (x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a), z + up + abs(w) * 0.12)
        n = len(ring)
        mesh([at(u, w, 0.006) for u, w in ring] + [at(u, w, 0) for u, w in ring], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 'fishdry', name='fish')
        rod(at(0.040, 0, 0.008), at(-0.05, 0, 0.007), 0.0035 * k, 'bonebits', r2=0.002, n=5)
        p = at(0.048, 0, 0.007)
        ball(*p, 0.013 * k, 'fishskin', rx=0.012 * k, ry=0.012 * k, rz=0.009 * k, n=8)


def fish(x, y, turn=0.0, size=1.0, kind='tilapia', z=0.0):
    """A whole fish lying on its side: 'tilapia' (deep round body, about 30 cm), 'catfish' (long, flat head, whiskers)."""
    a = math.radians(turn)
    at = lambda u, w, up: (x + (u * math.cos(a) - w * math.sin(a)) * size, y + (u * math.sin(a) + w * math.cos(a)) * size, z + up * size)     # noqa: E731
    if kind == 'tilapia':
        skin([(at(0.012, 0, 0.012), at(-0.012, 0, 0.012), 0.022 * size, 0.018 * size, ((0, 0, 1), 0.5)), (at(-0.012, 0, 0.012), at(-0.036, 0, 0.012), 0.014 * size, 0.005 * size, ((0, 0, 1), 0.6))], 'tilapia', cell=0.0034, soft=0.006, name='fish')
        mesh([at(-0.034, 0, 0.012), at(-0.050, 0.013, 0.012), at(-0.050, -0.013, 0.012)], [(0, 1, 2)], 'fishskin')
        mesh([at(0.012, -0.018, 0.013), at(-0.022, -0.012, 0.013), at(-0.022, -0.026, 0.013)], [(0, 1, 2)], 'fishskin')
        return
    skin([(at(0.062, 0, 0.012), at(0.036, 0, 0.014), 0.015 * size, 0.018 * size, ((0, 0, 1), 0.7)), (at(0.036, 0, 0.015), at(-0.02, 0.004, 0.014), 0.017 * size, 0.014 * size), (at(-0.02, 0.004, 0.014), at(-0.075, -0.004, 0.010), 0.013 * size, 0.005 * size)],
         'catfish', cell=0.0036, soft=0.006, name='fish')
    mesh([at(-0.068, 0, 0.010), at(-0.094, 0.012, 0.010), at(-0.094, -0.012, 0.010)], [(0, 1, 2)], 'catfish')
    for q in (-1, 1):
        for far in (0.030, 0.045):
            tube([at(0.074, q * 0.006, 0.012), at(0.082, q * far * 0.6, 0.010), at(0.070, q * far, 0.004)], 0.0014 * size, 'catfish', n=4)


def trap(x, y, turn=0.0, long=0.33, wide=0.11):
    """A basket trap like a long bottle, of rushes bound round with cord, lying on the ground."""
    a = math.radians(turn)
    prof = [(0.0, 0.42), (0.14, 0.50), (0.40, 0.48), (0.66, 0.30), (0.84, 0.13), (0.93, 0.12), (1.0, 0.17)]
    at = lambda t, w, up: (x + (t - 0.5) * long * math.cos(a) - w * math.sin(a), y + (t - 0.5) * long * math.sin(a) + w * math.cos(a), up)     # noqa: E731
    stems = []
    for i in range(26):
        q = i * math.tau / 26
        line = [at(t, r * wide * math.cos(q), wide * 0.5 + r * wide * math.sin(q)) for t, r in prof]
        stems += list(zip(line, line[1:]))
    if stage.wanted():
        plants.stems(np.array([s[0] for s in stems]), np.array([s[1] for s in stems]), 0.0036, 'reedgrey', taper=1.0, name='trap')
    for t, r in ((0.0, .43), (0.10, .49), (0.20, .505), (0.30, .50), (0.41, .485), (0.52, .41), (0.63, .33), (0.75, .22), (0.88, .13)):
        tube([at(t, r * wide * math.cos(k * math.tau / 14), wide * 0.5 + r * wide * math.sin(k * math.tau / 14)) for k in range(15)], 0.0038, 'rope', n=5)
    if stage.wanted():
        rod(at(0.012, 0, wide * 0.5), at(0.016, 0, wide * 0.5), wide * 0.36, 'dark', n=14)


def reed_hut(x, y, w, d, h):
    """A marsh man's cabin: upright bundles of reeds side by side, bound with cord, open to the south, its roof of loose reeds
    falling to the back."""
    c = rng('hut')

    def bundles(x0, y0, x1, y1, tall):
        n = max(2, round(math.hypot(x1 - x0, y1 - y0) / 0.040))
        for i in range(n + 1):
            t = i / n
            px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            z = tall(t) * c.uniform(0.97, 1.05)
            r = 0.022 * c.uniform(0.9, 1.15)
            rod((px, py, 0), (px + c.gauss(0, 0.004), py + c.gauss(0, 0.003), z), r * 1.1, c.choice(('reedgrey', 'thatch', 'reedgrey')), r2=r * 0.86, n=9)
        for q in (0.22, 0.55, 0.86):
            za, zb = tall(0) * q, tall(1) * q
            for s in (-1, 1):
                ox_, oy = (0, 0.023 * s) if abs(x1 - x0) > abs(y1 - y0) else (0.023 * s, 0)
                rod((x0 + ox_, y0 + oy, za), (x1 + ox_, y1 + oy, zb), 0.0055, 'rope', n=6)
    back = h * 0.80
    bundles(x, y, x + w, y, lambda t: back)
    bundles(x, y + 0.04, x, y + d, lambda t: back + (h - back) * t)
    bundles(x + w, y + 0.04, x + w, y + d, lambda t: back + (h - back) * t)
    bundles(x, y + d, x + w * 0.20, y + d, lambda t: h)             # the corners return a little at the front
    bundles(x + w * 0.80, y + d, x + w, y + d, lambda t: h)
    mat_on_ground(x + 0.06, y + 0.10, w - 0.12, d - 0.06, 'reed')
    with fragile():
        rod((x - 0.04, y + d, h + 0.01), (x + w + 0.04, y + d, h + 0.01), 0.014, 'wood')
        reed_roof(x - 0.045, y - 0.05, w + 0.09, d + 0.12, back + 0.025, 'reedgrey', slope=back - h - 0.012, ragged=0.05)
        reed_roof(x - 0.02, y - 0.03, w * 0.62, d * 0.72, back + 0.042, 'reed', slope=(back - h) * 0.72, ragged=0.05)   # last year's leak, laid over
    with core():
        box(x + 0.02, y + 0.02, w - 0.04, 0.012, back * 0.96, 'dark', bevel=0)
    with item():                                    # floats and lines hung up at the front
        for i in range(5):
            px = x + w * (0.12 + 0.05 * i)
            rod((px, y + d + 0.004, h), (px, y + d + 0.006, h - 0.10 - 0.02 * (i % 2)), 0.0025, 'rope', n=4)
            lathe(px, y + d + 0.008, [(0.002, 0), (0.012, 0.030), (0.010, 0.034)], 'woodpale', h - 0.15 - 0.02 * (i % 2), n=6)


def splitting_board(x, y):
    """A low block of wood, a fish on it, and the scraps beside it."""
    box(x - 0.09, y - 0.05, 0.19, 0.10, 0.036, 'woodpale', turn=6, bevel=0.010)
    split_fish([(x, y, 0)], 0.038, 0.95)
    scattered(x - 0.03, y + 0.09, 26, 0.09, 0.018, 'bonebits', name='scraps')


@model('fishery', 2, 2, variants=2, uneven=0.7, site='own')
def fishery():
    v, step = variant(), building()
    if v == 0:
        hut, rail, board, basket_at = (0.20, 0.17, 0.50, 0.44, 0.44), (0.86, 0.30, 0.98), (0.44, 1.12), (0.92, 1.18)
        rows, coil, brazier = [(1.12 + 0.105 * i, 0.72 + 0.115 * j, 78) for j in range(3) for i in range(7)], (0.20, 1.52), (0.22, 0.86)
        mat = (1.05, 0.63, 0.80, 0.37)
    else:
        hut, rail, board, basket_at = (1.30, 0.15, 0.48, 0.42, 0.43), (0.12, 0.62, 1.02), (1.36, 1.14), (1.72, 1.28)
        rows, coil, brazier = [(0.20 + 0.112 * i, 1.02 + 0.115 * j, 94) for j in range(3) for i in range(7)], (1.76, 1.62), (1.80, 0.86)
        mat = (0.12, 0.93, 0.84, 0.37)
    stage.mass(hut[0], hut[1], 0.05, 0.05, hut[4], True)
    if step is not None and step > 0 or step is None:
        reed_hut(*hut)
    if step is not None:
        with only('site'):
            for i in range(4 - min(step, 3)):
                reed_bundle(1.0, 1.30 + 0.075 * i, 0.46, 0.032, ('reed', 'reedgreen')[i % 2], turn=3 * i - 4)
            for i in range(5):
                rod((0.75 + 0.02 * i, 1.70 + 0.024 * i, 0.014), (1.40 + 0.03 * i, 1.74 + 0.018 * i, 0.014), 0.012, 'wood')
            if step == 3:
                for i in range(6):
                    px = rail[0] + rail[2] * i / 5
                    rod((px, rail[1], 0), (px, rail[1], 0.30), 0.012, 'woodup')
            if step in (1, 2):
                folk(hut[0] + hut[2] / 2, hut[1] + hut[3] + 0.16, 'bundle', 'n', wear='loin')
                folk(1.55, 1.36, 'shoulder', 'w', holds='reeds', wear='loin')
        return
    with fragile():
        draped_net(rail[0], rail[1], rail[2], 0.30)
    with item():
        mat_on_ground(*mat, 'reed')
        keep_off(*mat)
        c = rng('gaps')
        split_fish([(p[0] + c.uniform(-.012, .012), p[1] + c.uniform(-.012, .012), p[2] + c.uniform(-14, 14)) for p in rows if c.random() < 0.84])
        splitting_board(*board)
        bx, by = basket_at                                      # the morning's catch: a few big fish, not a heap of small ones
        basket(bx, by, 0.075, 0.07)
        fish(bx - 0.01, by - 0.01, 30, 1.0, 'tilapia', 0.066)
        fish(bx + 0.015, by + 0.012, -50, 0.9, 'tilapia', 0.078)
        fish(bx + 0.16, by + 0.04, 20, 1.5, 'catfish')
        fish(bx + 0.12, by + 0.11, -12, 1.15, 'tilapia')
        rope_coil(*coil, 0.062)
        rope_coil(coil[0] + 0.02, coil[1] + 0.16, 0.045, 2)
        x, y = brazier                                          # a small clay brazier
        lathe(x, y, [(0.035, 0), (0.030, 0.03), (0.050, 0.062), (0.042, 0.062), (0.03, 0.045)], 'pot', n=16)
        lathe(x, y, [(0.040, 0), (0.003, 0.010)], 'charcoal', 0.048, n=12)
    smoke(brazier[0], brazier[1], 0.09, 0.4)
    with working():
        folk(board[0] - 0.17, board[1] + 0.01, 'split', 'e', wear='loin')
        folk(rail[0] + rail[2] * 0.62, rail[1] + 0.18, 'pluck', 'n', wear='loin')          # mends the hanging net
        folk(mat[0] + mat[2] * (0.5 if v == 0 else 0.6), mat[1] + mat[3] + 0.10, 'tend' if v == 0 else 'squat', 'n', wear='loin')
        folk(basket_at[0] - 0.02, basket_at[1] + 0.17 if v == 0 else basket_at[1] + 0.16, 'scoop', 'n', wear='kilt')


def hurdle(x, y, w, h, turn=0.0, flat=False, seed=0):
    """A length of barrier: stakes with brushwood woven between them, standing or lying."""
    c, a = rng(f'hurdle{x:.2f}{y:.2f}{seed}'), math.radians(turn)

    def at(u, up, out=0.0):
        if flat:
            return (x + u * math.cos(a) - up * math.sin(a), y + u * math.sin(a) + up * math.cos(a), 0.018 + out)
        return (x + u * math.cos(a) - out * math.sin(a), y + u * math.sin(a) + out * math.cos(a), up)
    n = max(3, round(w / 0.085))
    for i in range(n + 1):
        rod(at(w * i / n, -0.01 if flat else 0), at(w * i / n + c.uniform(-.01, .01), h * c.uniform(1.05, 1.3)), 0.0085, 'bark', r2=0.006)
    for j in range(round(h / 0.0125)):
        z = 0.012 + j * 0.0125
        if z > h * 0.97:
            break
        m = 26
        tube([at(-0.02 + (w + 0.04) * i / m, z + c.uniform(-.004, .004), 0.013 * math.cos(i / m * (w + 0.04) / w * n * math.pi) * (-1) ** j) for i in range(m + 1)], 0.0052 * c.uniform(0.7, 1.2), c.choice(('bark', 'wood', 'bark')), n=5)


def fire_place(x, y, r=0.13, lit=True, seed=0, smoky=0.6):
    """A hearth of the river camps: a shallow patch of charcoal under a layer of fire-cracked stones the size of a fist."""
    c = rng(f'fireplace{x:.2f}{y:.2f}{seed}')
    with paving():
        spill(x, y, r * 1.5, 'ash', 0.006, squash=0.85, seed=seed)
        spill(x, y, r * 1.12, 'ashblack', 0.014, squash=0.85, seed=seed + 1)
    with item():
        for i in range(34):
            a, q = i * 2.4, r * 0.95 * math.sqrt((i + 0.5) / 34)
            s = c.uniform(0.012, 0.021)
            ball(x + q * math.cos(a) + c.uniform(-.008, .008), y + q * math.sin(a) * 0.85, 0.014 + s * 0.4, s, c.choice(('burntstone', 'burntstone', 'rock', 'ashblack')), ry=s * 0.85, rz=s * 0.7, rough=0.22, seed=i, n=8)
        for i in range(4):
            a = c.uniform(0, math.pi)
            rod((x - r * 0.7 * math.cos(a), y - r * 0.6 * math.sin(a), 0.036), (x + r * 0.6 * math.cos(a), y + r * 0.6 * math.sin(a), 0.044), 0.008, 'charcoal' if i % 2 else 'bark', r2=0.006)
    if lit:
        with working():
            for i in range(4):
                a = i * 1.7
                ball(x + 0.028 * math.cos(a), y + 0.02 * math.sin(a), 0.036, 0.013, 'red', n=8, rough=0.2)
        smoke(x, y, 0.06, smoky)


custom('burntstone', base='#8b7462', shade='#5f4d42', light='#a8917d', kind='stone', bump=0.7)


def harpoon(p, q):
    """A wooden shaft with a small barbed head of bone and its line."""
    rod(p, q, 0.0065, 'woodpale')
    d = [q[k] - p[k] for k in range(3)]
    n = math.sqrt(sum(k * k for k in d))
    e = [q[k] + d[k] / n * 0.045 for k in range(3)]
    rod(q, e, 0.0062, 'bonebits', r2=0.001, n=6)
    b = [q[k] + d[k] / n * 0.018 for k in range(3)]
    rod(b, (b[0] - d[0] / n * 0.014 + 0.008, b[1] - d[1] / n * 0.014 + 0.004, b[2]), 0.003, 'bonebits', r2=0.001, n=5)


def pole_rack(x, y, w, d, h, fish_n=7, seed=0):
    """A drying rack of poles: two rails on forked posts, split fish hung over the rods between them."""
    c = rng(f'rack{x:.2f}{y:.2f}')
    for px in (x, x + w):
        for py in (y, y + d):
            rod((px, py, 0), (px + c.uniform(-.012, .012), py, h), 0.012, 'woodup', r2=0.010)
            for q in (-1, 1):
                rod((px, py, h - 0.008), (px, py + q * 0.022, h + 0.026), 0.007, 'woodup', r2=0.005)
    for py in (y, y + d):
        rod((x - 0.05, py, h + 0.008), (x + w + 0.05, py + c.uniform(-.01, .01), h + 0.012), 0.010, 'wood')
    n = max(4, round(w / 0.115))
    for i in range(n):
        px = x + w * (i + 0.5) / n
        rod((px, y - 0.03, h + 0.022), (px + c.uniform(-.015, .015), y + d + 0.03, h + 0.022), 0.0065, 'bark')
    split_fish([(x + w * (i + 0.5) / fish_n, y + d * c.uniform(0.3, 0.75), 90) for i in range(fish_n)], h + 0.032, 1.05)
    split_fish([(x + w * (i + 0.8) / (fish_n - 1), y + d + 0.016, 90) for i in range(fish_n - 2)], h - 0.004, 1.1, hang=True)


def reed_float(x, y, long, turn):
    """A bundle of reeds for one man: three sheaves bound side by side, blunt at one end, tapering at the other. No boat."""
    a = math.radians(turn)
    at = lambda u, w, z: (x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a), z)     # noqa: E731
    for w, m in ((-0.048, 'reedraft'), (0.048, 'reedraft'), (0.0, 'reedgrey')):
        us = np.linspace(-0.5, 0.5, 9)
        tube([at(u * long, w * (1 - 0.7 * max(0, u * 2) ** 2), 0.030 + 0.03 * max(0, u * 2) ** 3 + (0.012 if w == 0 else 0)) for u in us], [0.031 * (1 - 0.72 * max(0, u * 2) ** 2) for u in us], m, n=9)
    c = rng('float')
    ends = [(at(-0.5 * long, w * 0.055, 0.03 + 0.012 * c.uniform(-1, 1)), at(-0.5 * long - c.uniform(0.02, 0.07), w * 0.065, 0.028 + 0.016 * c.uniform(-1, 1))) for w in np.linspace(-1.2, 1.2, 34)]
    reeds(ends, 'reedgrey', 0.004, seed='ends')
    for u in (-0.38, -0.16, 0.06, 0.25, 0.40):
        k = 1 - 0.7 * max(0, u * 2) ** 2
        tube([at(u * long, w * k, z) for w, z in ((-0.080, 0.01), (-0.070, 0.050), (-0.03, 0.068), (0.03, 0.068), (0.070, 0.050), (0.080, 0.01))], 0.0055, 'rope', n=5)


custom('reedraft', base='#a39a63', shade='#807846', light='#bcb482', bump=0.8, fibre='x')


@model('fishingPlace', 2, 2, variants=2, uneven=0.7, site='own')
def fishing_place():
    v, step = variant(), building()
    if v == 0:
        shade, rack, hearths, traps = ((0.16, 0.44), (0.22, 0.16), (0.78, 0.14)), (1.08, 0.28, 0.62, 0.26, 0.30), ((0.50, 0.86), (1.12, 1.02)), ((1.60, 1.20, 24), (1.66, 1.38, -8))
        weir, raft, waste, hole, jars_at = (0.98, 1.62, 0.74, 0.17, -5), (0.40, 1.66, 0.62, 12), (0.24, 1.22), (1.76, 0.86), (0.34, 0.34)
    else:
        shade, rack, hearths, traps = ((1.28, 0.14), (1.80, 0.16), (1.86, 0.48)), (0.20, 0.52, 0.66, 0.24, 0.31), ((1.40, 0.82), (0.88, 1.20)), ((0.34, 1.22, -30), (0.30, 1.40, 6))
        weir, raft, waste, hole, jars_at = (0.24, 1.76, 0.80, 0.16, 3), (1.50, 1.62, 0.66, -9), (1.78, 1.10), (0.24, 0.24), (1.60, 0.32)
    if step is not None:
        with only('site'):
            for i in range(1 + step):
                px, py = shade[i % 3]
                rod((px, py, 0), (px, py, 0.40), 0.013, 'woodup')
            if step > 1:
                screen(shade, 0.36)
                hurdle(weir[0], weir[1], weir[2] * (0.5 if step == 2 else 1), weir[3], weir[4], flat=True)
            if step == 3:
                fire_place(*hearths[0], lit=False)
                for px in (rack[0], rack[0] + rack[2]):
                    rod((px, rack[1], 0), (px, rack[1], rack[4]), 0.012, 'woodup')
            for i in range(4 - step):
                reed_bundle(1.1, 1.0 + 0.07 * i, 0.44, 0.03, ('reed', 'reedgreen')[i % 2], turn=5 * i)
            for i in range(6 - step):
                rod((0.5 + 0.02 * i, 1.30 + 0.02 * i, 0.012), (0.98 + 0.03 * i, 1.26 + 0.025 * i, 0.012), 0.010, 'bark')
            if step in (1, 2):
                folk(1.0, 0.78, 'bundle', 's', wear='loin', who='early-man')
        return
    with fragile():
        screen(shade, 0.38)
        xs = [p[0] for p in shade]                              # a scrap of matting for a roof
        x0, x1 = min(xs), max(xs)
        reed_roof(x0 + 0.02, 0.13, (x1 - x0) * 0.86, 0.27, 0.385, 'reed', slope=0.03, ragged=0.05)
        for px in (x0 + 0.03, x1 - 0.08):
            rod((px, 0.41, 0), (px, 0.41, 0.375), 0.012, 'woodup')
        pole_rack(*rack)
    with only('wreck'):                                         # what the flood left of it
        hurdle(rack[0], rack[1] + 0.2, 0.5, 0.15, 20, flat=True)
        for i in range(5):
            rod((shade[0][0] + 0.06 * i, 0.32 + 0.05 * i, 0.012), (shade[0][0] + 0.38 + 0.05 * i, 0.22 + 0.07 * i, 0.02), 0.011, 'wood')
    for i, (x, y) in enumerate(hearths):
        fire_place(x, y, (0.13, 0.115)[i], seed=i)
    pit(hole[0], hole[1], 0.10, 0.12, lined=False)              # a storage pit
    with item():
        hurdle(*weir[:4], turn=weir[4], flat=True)              # panels of the barrier, ready to be set in the side channel
        hurdle(weir[0] + 0.12, weir[1] - 0.07, weir[2] * 0.62, weir[3] * 0.8, weir[4] + 9, flat=True, seed=1)
        for x, y, turn in traps:
            trap(x, y, turn)
        reed_float(*raft)
        x, y = waste                                            # bones and shells where the fish are cleaned
        spill(x, y, 0.21, 'ash', 0.008, seed=4)
        scattered(x, y, 150, 0.18, 0.020, 'bonebits', name='bones', h=0.012)
        for i in range(5):
            a = i * 2.2
            ball(x + 0.11 * math.cos(a), y + 0.08 * math.sin(a), 0.010, 0.02, 'white' if i % 2 else 'bonebits', rx=0.024, ry=0.013, rz=0.007, n=10)
        jx, jy = jars_at
        jar(jx, jy, 1.45, 'roughpot')
        jar(jx + 0.15, jy + 0.03, 1.15, 'roughpot')
        fx, fy = hearths[1][0] + (0.10 if v == 0 else 0.12), hearths[1][1] + 0.26
        fish(fx, fy, 14, 1.9, 'catfish')
        fish(fx + 0.10, fy + 0.10, -8, 1.45, 'catfish')
        fish(fx - 0.09, fy + 0.10, 35, 1.1, 'tilapia')
        rx, ry = rack[0] + rack[2] + 0.06, rack[1] + rack[3]     # harpoons leaning on the rack
        harpoon((rx + 0.09, ry + 0.10, 0.0), (rx, ry, 0.38))
        harpoon((rx + 0.14, ry + 0.06, 0.0), (rx + 0.01, ry - 0.02, 0.36))
    with working():
        folk(waste[0] + (0.22 if v == 0 else -0.22), waste[1], 'split', 'w' if v == 0 else 'e', wear='loin', who='early-man')
        folk(rack[0] + rack[2] * 0.4, rack[1] + rack[3] + 0.15, 'pluck', 'n', woman=True, who='early-woman')
        folk(hearths[0][0] + 0.21, hearths[0][1] + 0.06, 'tend', 'w', wear='loin', who='early-man')
        folk(traps[0][0] + (-0.22 if v == 0 else 0.24), traps[0][1] + 0.08, 'bundle', 'e' if v == 0 else 'w', wear='loin', who='early-man')


# ---------------------------------------------------------------- vegetable garden

custom('bedwet', base='#46372b', shade='#33271e', light='#5b4a3b', bump=0.6, rough=0.5)
custom('beddry', base='#7a634b', shade='#614d39', light='#937b60', bump=0.8)
custom('rimmud', base='#a58e6f', shade='#8a7457', light='#baa587', bump=0.6)
custom('lettuce', base='#a9ba68', shade='#879c4a', light='#cdd795', bump=0.1, grain=40, through=0.35, rough=0.6)
custom('onion', base='#6f8a5e', shade='#546d46', light='#93ab80', bump=0.1, grain=40, through=0.2, rough=0.5)
custom('coriander', base='#6b8440', shade='#516a2d', light='#8ea45e', bump=0.1, grain=40, through=0.35)
custom('vine', base='#5f7a45', shade='#486032', light='#809a62', bump=0.1, grain=40, through=0.3)
custom('melon', base='#8d9a55', shade='#6c7b3b', light='#b0ba7c', bump=0.1, rough=0.5)

STEP = 0.092            # one square of the waffle, 42 cm


def leaves(place, n, out, up, wide, m, base=0.004, seed='x', droop=0.0, fold=0.3):
    """A tuft of leaves at each of the places (k, 3): `out`, `up` how far their tips reach sideways and upwards."""
    if not len(place) or not stage.wanted():
        return
    c = chance(f'leaves{seed}{len(place)}')
    p = np.repeat(np.asarray(place, float), n, axis=0)
    k = len(p)
    size = np.repeat(c.uniform(0.75, 1.2, len(place)), n)
    a = c.uniform(0, math.tau, k)
    ahead = np.stack([np.cos(a), np.sin(a), 0 * a], axis=1)
    o, u = out * size * c.uniform(0.35, 1.1, k), up * size * c.uniform(0.6, 1.1, k)
    foot = p + ahead * base
    tip = foot + ahead * o[:, None] + np.stack([0 * u, 0 * u, u - droop * o], axis=1)
    side = np.stack([-np.sin(a), np.cos(a), 0 * a], axis=1)
    plants.blades(foot, tip, side, wide * size, m, fold=fold, name='tuft')


def waffle(x, y, nx, ny, crops, wet, seed=0):
    """A grid of small squares parted by low rims of mud, each square holding one plant or a tuft. crops: function (i, j) ->
    kind or None; wet: function (i, j) -> 0 dry, 1 damp, 2 water still standing."""
    c = chance(f'waffle{x:.2f}{y:.2f}')
    w, d, h = nx * STEP, ny * STEP, 0.026
    keep_off(x + 0.02, y + 0.02, w - 0.04, d - 0.04)        # one walks on the rim and not among the onions
    box(x - 0.012, y - 0.012, w + 0.024, d + 0.024, 0.008, 'beddry', bevel=0)
    # the lines between the squares wander a little, as they were drawn by hand
    gx = x + STEP * np.arange(nx + 1)[:, None] + c.normal(0, 0.0045, (nx + 1, ny + 1))
    gy = y + STEP * np.arange(ny + 1)[None] + c.normal(0, 0.0045, (nx + 1, ny + 1))
    for i in range(nx + 1):
        tube([(gx[i, j], gy[i, j], 0.012 + c.uniform(-.002, .003)) for j in range(ny + 1)], 0.0125 if i in (0, nx) else 0.0095, 'rimmud', n=7)
    for j in range(ny + 1):
        tube([(gx[i, j], gy[i, j], 0.012 + c.uniform(-.002, .003)) for i in range(nx + 1)], 0.0125 if j in (0, ny) else 0.0095, 'rimmud', n=7)
    soils, plots = {0: [], 1: [], 2: []}, {}
    for i in range(nx):
        for j in range(ny):
            soils[wet(i, j)].append((gx[i, j], gy[i, j], gx[i + 1, j + 1], gy[i + 1, j + 1]))
            kind = crops(i, j)
            if kind:
                plots.setdefault(kind, []).append((x + STEP * (i + 0.5) + c.normal(0, 0.006), y + STEP * (j + 0.5) + c.normal(0, 0.006), 0.012))
    for k, m, z in ((1, 'bedwet', 0.011), (2, 'pudding', 0.0145)):
        for a, b, e, f in soils[k]:
            box(a, b, e - a, f - b, 0.003, m, z=z - 0.003, bevel=0)
    with fragile():
        for kind, place in plots.items():
            crop(kind, np.array(place), f'{kind}{seed}{x:.2f}')
    return h


def crop(kind, p, seed):
    c = chance('crop' + seed)
    if kind == 'lettuce':                           # the tall pointed lettuce of the offering tables
        leaves(p, 11, 0.034, 0.055, 0.021, 'lettuce', seed=seed)
        leaves(p, 6, 0.012, 0.105, 0.017, 'lettuce', seed=seed + 'i')
    elif kind == 'young':
        leaves(p, 7, 0.022, 0.024, 0.013, 'lettuce', seed=seed)
    elif kind == 'onion':
        q = np.concatenate([p + (dx, dy, 0) for dx, dy in ((-0.018, -0.014), (0.017, -0.012), (0.0, 0.018))])
        leaves(q, 5, 0.024, 0.085, 0.0068, 'onion', base=0.002, seed=seed, fold=0.6)
    elif kind == 'coriander':
        n = 46
        q = np.repeat(p, n, axis=0) + c.normal(0, 1, (len(p) * n, 3)) * (0.018, 0.018, 0) + np.stack([np.zeros(len(p) * n)] * 2 + [c.uniform(0.012, 0.055, len(p) * n)], axis=1)
        leaves(q, 1, 0.014, 0.008, 0.012, 'coriander', base=0.001, seed=seed)
    elif kind == 'bean':
        leaves(p, 16, 0.036, 0.085, 0.022, 'vine', seed=seed, droop=0.3)
        leaves(p, 9, 0.026, 0.120, 0.018, 'coriander', seed=seed + 'b')
    elif kind == 'melon':                           # vines running over the rims from square to square, long fruit among the leaves
        foots = []
        for x, y, z in p:
            a = c.uniform(0, math.tau)
            line = [(x, y, z)]
            for i in range(6):
                a += c.normal(0, 0.5)
                line.append((line[-1][0] + 0.026 * math.cos(a), line[-1][1] + 0.026 * math.sin(a), 0.026 + c.uniform(0, 0.01)))
            foots += line
            tube(line, 0.0026, 'vine', n=4)
        foots = np.array(foots)
        leaves(foots, 3, 0.026, 0.020, 0.034, 'vine', seed=seed)
        for x, y, z in p[::3]:
            a = c.uniform(0, math.pi)
            ox_, oy = 0.028 * math.cos(a), 0.028 * math.sin(a)
            skin([((x - ox_, y - oy, 0.032), (x + ox_, y + oy, 0.032), 0.012, 0.015)], 'melon', cell=0.005, name='fruit')


custom('pudding', base='#5d4c3b', shade='#483a2d', light='#77654f', bump=0.08, rough=0.12)        # brown water in a square just filled


def bunches(x, y, n, turn=0.0, m='lettuce', seed=0):
    """Tied bunches with long pointed leaves, laid side by side."""
    c, a = rng(f'bunch{x:.2f}{y:.2f}'), math.radians(turn)
    if not stage.wanted():
        return
    foot, tip = [], []
    for i in range(n):
        ox_, oy = x - math.sin(a) * 0.036 * i, y + math.cos(a) * 0.036 * i
        for k in range(12):
            b = a + c.gauss(0, 0.10)
            foot.append((ox_ + c.gauss(0, 0.004), oy + c.gauss(0, 0.004), 0.012))
            tip.append((ox_ + 0.105 * math.cos(b), oy + 0.105 * math.sin(b), 0.014 + c.uniform(0, 0.022)))
        rod((ox_ + 0.022 * math.cos(a), oy + 0.022 * math.sin(a), 0.012), (ox_ + 0.030 * math.cos(a), oy + 0.030 * math.sin(a), 0.013), 0.011, 'rope', n=7)
    foot, tip = np.array(foot), np.array(tip)
    along = tip - foot
    side = np.stack([-along[:, 1], along[:, 0], 0 * along[:, 0]], axis=1)
    plants.blades(foot, tip, side / np.linalg.norm(side, axis=1, keepdims=True), 0.018, m, name='bunch')
    plants.blades(foot - along * 0.18, foot + along * 0.04, side / np.linalg.norm(side, axis=1, keepdims=True), 0.007, 'linen', name='roots')


def garden_wall(x, y, w, d, gate, h=0.105, thick=0.045):
    """A low wall one brick thick round the plot, one end of it slumped and patched with field stones."""
    court(x, y, w, d, h, 'mud', gate=gate, thick=thick)
    c = rng('patch')
    for i in range(7):
        ball(x + w - thick / 2 + c.uniform(-.008, .008), y + d * 0.62 + 0.045 * i, h * 0.75 + c.uniform(-.02, .015), c.uniform(0.022, 0.032), 'rock', rz=0.022, rough=0.18, seed=i, n=9)


@model('garden', 2, 2, variants=2, uneven=0.8, site='own')
def garden():
    v, step = variant(), building()
    c = rng('crops')
    garden_wall(0.07, 0.07, 1.86, 1.86, (0.82, 0.22) if v == 0 else (1.42, 0.22))
    if v == 0:                                      # three grids of five by fourteen, paths between them
        grids = ((0.17, 0.42, 5, 14), (0.74, 0.36, 5, 14), (1.31, 0.42, 5, 13))
        kinds = (('lettuce', 'lettuce', 'young'), ('onion', 'coriander', 'onion'), ('melon', 'melon', 'bean'))
    else:                                           # two wide grids and a small one, laid the other way
        grids = ((0.17, 0.17, 13, 5), (0.17, 0.74, 14, 5), (0.62, 1.30, 7, 4))
        kinds = (('onion', 'lettuce', 'onion'), ('melon', 'lettuce', 'young'), ('coriander', 'bean', 'coriander'))
    for g, (x, y, nx, ny) in enumerate(grids):
        if step is not None and (step == 0 or g > step - 1):
            continue
        k = kinds[g]
        long = max(nx, ny)
        cut = (c.randrange(4, 6), c.randrange(9, 11))
        bare = {(c.randrange(nx), c.randrange(ny)) for _ in range(5 + 3 * g)}
        front = (6, 9, 3)[g]                        # how far the man with the pots has come

        def crops(i, j, k=k, cut=cut, bare=bare):
            t = max(i, j) if False else (j if ny >= nx else i)
            if (i, j) in bare:
                return None
            return k[0] if t < cut[0] else k[1] if t < cut[1] else k[2]

        def wet(i, j, front=front, long=long):
            t = j if ny >= nx else i
            return 2 if t == front - 1 and (i + j) % 3 else 1 if t < front else 0
        waffle(x, y, nx, ny, crops, wet, g)
    if step is not None:
        with only('site'):
            if step:
                spill(1.55, 1.62, 0.20, 'silt', 0.07)       # river soil carried up from the plain
                spill(0.45, 1.60, 0.14, 'silt', 0.05, seed=2)
                basket(1.30, 1.66, 0.055, 0.05, full='silt')
            bricks(1.10, 1.62, 3, 2, 3 - min(step, 2))
            if step in (1, 2):
                folk(1.38, 1.46, 'hoe', 'n', holds='hoe', wear='loin')
                folk(0.80, 1.70, 'head', 'w', holds='basket', wear='loin')
        return
    if v == 0:
        steps, tree_at, palm_at, row, water = (0.64, 1.735), (1.77, 0.20), (0.22, 0.24), [(0.46, 0.215), (0.60, 0.20), (0.77, 0.22), (1.10, 0.20), (1.24, 0.225), (1.41, 0.20)], (0.40, 1.80)
    else:
        steps, tree_at, palm_at, row, water = (0.50, 1.55), (0.26, 1.62), (1.74, 0.24), [(1.42 + 0.02 * (i % 2), 1.32 + 0.15 * i) for i in range(2)] + [(1.60, 0.30 + 0.15 * i) for i in range(2)], (1.36, 1.74)
    for i in range(2):                              # two steps of brick, from which the inner squares are reached
        box(steps[0], steps[1] + 0.05 * i, 0.13, 0.055, 0.07 - 0.035 * i, 'mudplain', bevel=0.008)
    with fragile():
        tree(tree_at[0], tree_at[1], 0.62, 0.24, 'tamarisk' if v == 0 else 'sycamore', leaves=0.8)
        palm(palm_at[0], palm_at[1], 0.42, 0.34, fronds=22, fruit=False, lean=0.05, skirt=0.0, r=0.030)
        for i in range(5):                          # shoots round its foot
            a = i * 1.26
            grass(palm_at[0] + 0.05 * math.cos(a), palm_at[1] + 0.04 * math.sin(a), 0.09, 0.13, 9, 'palm', seed=i)
        for i, (x, y) in enumerate(row):
            bush(x, y, 0.062 * c.uniform(0.7, 1.3), ('leaf', 'leafdark')[i % 2], h=0.13 * c.uniform(0.7, 1.35), seed=i)
        for x, y in ((0.10, 1.96), (1.95, 1.30), (0.04, 0.9), (1.96, 0.5)):
            grass(x if 0.05 < x < 1.95 else (0.06 if x < 1 else 1.95), y, 0.05, 0.05, 24, 'reedgreen')
    with item():
        x, y = water
        jars([(x, y), (x + 0.10, y + 0.02)], 'pot', 1.0)
        bx, by = (1.40, 1.78) if v == 0 else (1.78, 1.50)
        basket(bx, by, 0.062, 0.05, full='lettuce')
        bunches(bx + 0.13, by - 0.05, 4, 8, 'lettuce') if v == 0 else bunches(bx - 0.05, by - 0.20, 3, 75, 'lettuce')
        bunches(bx - 0.26, by - 0.03, 2, 12, 'onion') if v == 0 else None
        rod((steps[0] + 0.20, 1.80, 0.010), (steps[0] + 0.34, 1.85, 0.012), 0.008, 'wood')         # a wooden hoe left lying
        rod((steps[0] + 0.34, 1.85, 0.012), (steps[0] + 0.33, 1.79, 0.012), 0.010, 'woodpale', r2=0.005)
    with working():
        if v == 0:
            folk(1.255, 1.02, 'pour', 'e', holds='jar', wear='loin')
            folk(0.69, 1.62, 'yoke', 'n', holds='jar', wear='loin')
        else:
            folk(0.86, 0.685, 'pour', 's', holds='jar', wear='loin')
            folk(1.60, 1.50, 'yoke', 'n', holds='jar', wear='loin')


# ---------------------------------------------------------------- pasture

custom('fencemud', base='#a08b6e', shade='#816c52', light='#b7a284', kind='earth', bump=0.8)
custom('dung', base='#6b5640', shade='#503f2e', light='#86705a', bump=0.9)
custom('trodden', base='#9d835e', shade='#846b4a', light='#b39970', bump=1.0, grain=26)
custom('bowlwater', base='#6f7466', shade='#5a5f54', light='#8d9182', bump=0.05, rough=0.1)
custom('fodder', base='#a09a5c', shade='#7f7a43', light='#c0b985', bump=0.9, grain=30)


def oval(cx, cy, a, b, start, end, n, power=2.6, wob=0):
    """Ground points along a rounded oval from one angle to another (degrees, 0 east, 90 south)."""
    c = rng(f'oval{cx:.2f}{cy:.2f}{wob}')
    p = [c.uniform(0, 6) for _ in range(2)]
    out = []
    for i in range(n + 1):
        t = math.radians(start + (end - start) * i / n)
        k = 1 + 0.018 * math.sin(3 * t + p[0]) + 0.012 * math.sin(5 * t + p[1])
        u, w = math.cos(t), math.sin(t)
        out.append((cx + a * k * math.copysign(abs(u) ** (2 / power), u), cy + b * k * math.copysign(abs(w) ** (2 / power), w)))
    return out


def mat_fence(points, h=0.27, share=1.0, bare=False, coat=1):
    """The fence of Hierakonpolis: crooked acacia posts, reed mats tied to them with twine, mud smeared on the outer side.
    coat: which side of the way along the points is the outer one (1 right hand, -1 left, 0 no mud)."""
    c = rng(f'matfence{points[0]}')
    pts = np.array(points, float)
    along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    whole = along[-1] * share
    at = lambda s: (np.interp(s, along, pts[:, 0]), np.interp(s, along, pts[:, 1]))      # noqa: E731
    s = 0.0
    while s <= whole + 1e-6:                        # posts, unevenly set, some of them forked, some leaning
        x, y = at(s)
        tall = h * c.uniform(1.02, 1.34)
        mid = (x + c.uniform(-.010, .010), y + c.uniform(-.008, .008), tall * 0.5)
        tube([(x, y, 0), mid, (x + c.uniform(-.018, .018), y + c.uniform(-.012, .012), tall)], [0.0145, 0.0125, 0.010], 'bark', n=7)
        if c.random() < 0.18:
            rod(mid, (mid[0] + c.uniform(-.05, .05), mid[1], tall * 1.0), 0.007, 'bark', r2=0.004)
        s += c.uniform(0.125, 0.185)
    if bare or not stage.wanted():
        return
    n = round(whole / 0.0088)
    k = chance(f'mats{points[0]}')
    t = np.sort(k.uniform(0, whole, n))
    x, y = at(t)
    sag = 0.90 + 0.07 * np.sin(t * 4.1 + 1) + 0.05 * np.sin(t * 9.7)
    foot = np.stack([x, y, 0 * x], axis=1)
    top = foot + np.stack([k.normal(0, 0.007, n), k.normal(0, 0.006, n), h * sag * k.uniform(0.90, 1.08, n)], axis=1)
    old = k.random(n) < 0.4
    plants.stems(foot[old], top[old], 0.0060, 'thatch', taper=0.7, name='mat')
    plants.stems(foot[~old], top[~old], 0.0060, 'reedgrey', taper=0.7, name='mat')
    for z in (0.22, 0.52, 0.82):
        line = [(*at(q), h * z * (0.95 + 0.05 * math.sin(q * 4.1 + 1)) + c.uniform(-.003, .003)) for q in np.arange(0, whole, 0.07)]
        for q in (-1, 1):
            tube([(a, b + 0.008 * q, e) for a, b, e in line], 0.0042, 'rope', n=5)
    if coat:                                        # the coat of mud: gone along the top and in patches
        step = 0.028
        m = round(whole / step)
        t = np.linspace(0, whole, m + 1)
        x, y = at(t)
        dx, dy = np.gradient(x), np.gradient(y)
        long = np.hypot(dx, dy)
        nx, ny = -dy / long * coat, dx / long * coat
        reach = h * (0.62 + 0.12 * np.sin(t * 5.3) + 0.08 * np.sin(t * 13 + 2) + 0.05 * k.normal(0, 1, m + 1))
        rows = np.linspace(0, 1, 6)
        thick = np.array([0.026, 0.017, 0.014, 0.013, 0.010, 0.003])
        X = x[:, None] + nx[:, None] * thick[None]
        Y = y[:, None] + ny[:, None] * thick[None]
        Z = reach[:, None] * rows[None]
        j = (np.arange(m)[:, None] * 6 + np.arange(5)[None]).ravel()
        cloud(np.stack([X, Y, Z], axis=-1).reshape(-1, 3), np.stack([j, j + 6, j + 7, j + 1], axis=1), 'fencemud', smooth=True, name='coat')


def feed_tray(x, y, turn=0.0, long=0.34, full=True):
    """A low oblong feed-tray bound of reeds, fodder in it."""
    a = math.radians(turn)
    at = lambda u, w, z: (x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a), z)      # noqa: E731
    for w in (-0.055, 0.055):
        for z in (0.014, 0.036):
            rod(at(-long / 2, w, z), at(long / 2, w, z), 0.013, 'reedx', n=7)
    for u in (-long / 2, long / 2):
        for z in (0.014, 0.036):
            rod(at(u, -0.055, z), at(u, 0.055, z), 0.013, 'reed', n=7)
    for u in (-0.3, 0.0, 0.3):
        for w in (-0.055, 0.055):
            rod(at(u * long - 0.006, w, 0.026), at(u * long + 0.006, w, 0.026), 0.026, 'rope', n=8)
    if full and stage.wanted():
        c = chance(f'tray{x:.2f}')
        n = 260
        p = np.array([at(u, w, z) for u, w, z in zip(c.uniform(-long * 0.46, long * 0.46, n), c.uniform(-0.045, 0.045, n), c.uniform(0.02, 0.058, n))])
        d = c.normal(0, 1, (n, 3)) * (1, 1, 0.25)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        plants.blades(p - d * 0.02, p + d * 0.02, np.cross(d, (0, 0, 1)), 0.007, 'fodder', name='fodder')


def fodder_heap(x, y, r, h, m='fodder', seed=0):
    """Cut grass and straw thrown down in a heap."""
    if not stage.wanted():
        return
    ball(x, y, 0, r * 0.86, m, ry=r * 0.7, rz=h * 0.86, rough=0.12, seed=seed)
    c = chance(f'fodder{x:.2f}{y:.2f}')
    n = int(2600 * (r / 0.2) ** 2)
    a, u = c.uniform(0, math.tau, n), c.uniform(0.02, 1, n)
    s = np.sqrt(1 - u * u)
    p = np.stack([x + r * 0.9 * s * np.cos(a), y + r * 0.74 * s * np.sin(a), h * 0.9 * u], axis=1)
    d = c.normal(0, 1, (n, 3)) * (1, 1, 0.35)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    k = c.random(n) < 0.45
    side = np.cross(d, (0.1, 0.1, 1.0))
    plants.blades((p - d * 0.024)[k], (p + d * 0.024)[k], side[k], 0.006, m, name='fodder')
    plants.blades((p - d * 0.024)[~k], (p + d * 0.024)[~k], side[~k], 0.006, 'thatch', name='fodder')


def peg(x, y, dx, dy):
    """A tethering peg and its rope, lying where the beast has pulled it."""
    rod((x, y, 0), (x + 0.012, y, 0.05), 0.010, 'woodup')
    pts = [(x + dx * t + 0.03 * math.sin(t * 7), y + dy * t + 0.02 * math.sin(t * 9 + 1), 0.006) for t in np.linspace(0, 1, 10)]
    tube(pts, 0.0042, 'rope', n=5)


@model('pasture', 3, 3, variants=2, site='own')
def pasture():
    v, step = variant(), building()
    if v == 0:      # one long oval, its way in at the south, the posts doubled back into a short lane
        runs = [oval(1.44, 1.24, 1.20, 0.94, 109, 109 + 318, 44)]
        lane = [((1.05, 2.12), (1.00, 2.30), (1.02, 2.52)), ((1.37, 2.15), (1.36, 2.32), (1.33, 2.52))]
        gate = (1.19, 2.40)
        runs[0] = [lane[0][0]] + runs[0][1:-1] + [lane[1][0]]
        shade, trays, heap_at, bowl_at = (1.52, 0.50, 0.66, 0.34), ((0.62, 0.86, 80), (1.00, 0.62, 6)), (2.20, 0.98), (1.60, 1.86)
        extra, trees = [], []
    else:           # two pens side by side, as on the mace-head of Narmer: cattle in the large one, sheep and goats in the small one
        runs = [oval(1.02, 1.30, 0.86, 1.02, 66, 66 + 322, 40), oval(2.30, 1.66, 0.50, 0.64, 134, 134 + 316, 24)]
        lane = [((1.36, 2.24), (1.42, 2.42), (1.40, 2.62)), ((1.66, 2.06), (1.70, 2.30), (1.68, 2.58))]
        gate = (1.54, 2.50)
        runs[0] = [lane[0][0]] + runs[0][1:-1] + [(1.74, 1.80), lane[1][0]]
        shade, trays, heap_at, bowl_at = (0.62, 0.46, 0.72, 0.36), ((0.40, 1.24, 84), (1.56, 1.02, 100)), (1.40, 0.62), (0.98, 2.02)
        extra, trees = [(1.98, 2.36, 0.2)], [(2.52, 0.62)]
    share, bare = {None: (1, False), 0: (0, True), 1: (0.45, True), 2: (1, True), 3: (0.72, False)}[step]
    stage.door(*gate)
    with only('site') if step is not None else only('solid'):
        if step != 0:
            for r in runs:
                if step == 3:
                    mat_fence(r, share=1, bare=True)
                mat_fence(r, share=share, bare=bare, coat=0 if step == 3 else -1)
        if step in (None, 3):
            for i, p in enumerate(lane):
                mat_fence(list(p), h=0.25, bare=step == 3, coat=(1, -1)[i])
        if step is not None:
            for i in range(5 - step):               # mats still rolled, posts still lying
                reed_bundle(2.36, 2.56 + 0.07 * (i % 3) , 0.42, 0.036, 'reedx', turn=5 * i - 6, z=0.05 * (i // 3))
            for i in range(9 - 3 * min(step, 2)):
                rod((0.30 + 0.018 * i, 2.52 + 0.03 * i, 0.013), (0.78 + 0.02 * i, 2.54 + 0.032 * (i % 5), 0.013), 0.013, 'bark', r2=0.010)
            if step > 1:
                spill(1.96, 2.72, 0.14, 'clay', 0.06)
                jar(2.14, 2.70, 1.1, 'roughpot')
            if step in (1, 2):
                folk(1.80, 2.52, 'hoe' if step == 1 else 'bundle', 'n', holds='hoe' if step == 1 else None, wear='loin')
                folk(1.00, 2.72, 'shoulder', 'n', holds='reeds', wear='loin')
            return
    x, y, w, d = shade                              # a light shade of reeds in the lee of the fence, for the heat of the day
    with fragile():
        pole_shade(x, y, w, d, 0.36, m='reed', slope=0.05, post=0.015, middle=True)
    with only('wreck'):
        for i in range(6):
            rod((x + 0.10 * i, y + 0.05 * (i % 3), 0.014), (x + 0.10 * i + 0.40, y + 0.12 + 0.07 * (i % 2), 0.03), 0.012, 'wood')
        scattered(x + 0.3, y + 0.2, 120, 0.30, 0.10, 'reedgrey', name='torn', h=0.02, flat=0.1)
    c = rng('litter')
    with paving():
        for i in range(10 if v == 0 else 9):        # trodden dung and spilt fodder
            a, q = i * 2.4, math.sqrt((i + 0.5) / 10)
            cx, cy, ra, rb = (1.44, 1.24, 0.90, 0.66) if v == 0 else (1.02, 1.30, 0.60, 0.74)
            spill(cx + ra * q * math.cos(a), cy + rb * q * math.sin(a), c.uniform(0.07, 0.19), c.choice(('trodden', 'trodden', 'chaff')), 0.005, seed=i)
        straw(trays[1][0] - 0.25, trays[1][1] - 0.05, 0.5, 0.3, 70)
        straw(trays[0][0] - 0.12, trays[0][1] - 0.22, 0.32, 0.5, 70)
        if v == 1:
            for i in range(4):
                spill(2.30 + 0.24 * math.cos(i * 2.4), 1.68 + 0.30 * math.sin(i * 2.4), 0.10, 'trodden', 0.005, seed=i)
    with item():
        for t in trays:
            feed_tray(*t)
        fodder_heap(*heap_at, 0.17, 0.09)
        fodder_heap(heap_at[0] - 0.14, heap_at[1] + 0.07, 0.11, 0.05, seed=3)
        for i in range(22):                         # dry dung pats
            cx, cy, ra, rb = (1.44, 1.24, 0.96, 0.72) if v == 0 else (1.02, 1.30, 0.64, 0.80)
            a, q = c.uniform(0, 6.28), math.sqrt(c.random())
            r = c.uniform(0.014, 0.026)
            lathe(cx + ra * q * math.cos(a), cy + rb * q * math.sin(a), [(r, 0), (r * 0.8, 0.010), (0.002, 0.012)], 'dung', 0.004, n=10)
        bowl(*bowl_at, 0.085, 'potpale', full=None)
        lathe(*bowl_at, [(0.074, 0), (0.003, 0.001)], 'bowlwater', 0.043, n=22)
        jar(bowl_at[0] + 0.14, bowl_at[1] - 0.02, 1.1, 'pot')
        gx, gy = gate
        for i in range(2):                          # the two poles that close the gap, drawn aside for the day
            rod((gx + 0.30 + 0.05 * i, gy + 0.16, 0.014), (gx + 0.78 + 0.03 * i, gy + 0.22 + 0.05 * i, 0.016), 0.014, 'wood')
        for t in trees:
            tree(*t, 1.15, 0.52, 'acacia', leaves=0.75)
        if v == 0:
            peg(0.98, 1.42, 0.20, 0.10)
            peg(2.10, 1.50, -0.16, -0.10)
        else:
            peg(0.76, 1.42, 0.18, 0.08)
            peg(1.20, 1.58, -0.16, 0.12)
    for ex, ey, er in extra:
        with item():
            fodder_heap(ex, ey, 0.13, 0.10, 'thatch', seed=5)
    with working():
        if v == 0:
            ox(1.80, 1.10, 'w', coat='redpied', act='lie')
            folk(1.42, 1.12, 'squat', 'e', holds='reeds', wear='loin')              # feeds the ox by hand
            ox(0.86, 1.10, 200, coat='pied', act='stand')
            ox(1.34, 1.52, 20, coat='dun', act='stand', long_horns=False)
            sheep(2.26, 1.42, 'w', coat='wool')
            sheep(2.06, 1.70, 200, coat='black', act='graze')
            goat(0.88, 1.66, 330, coat='goatpied')
            folk(1.52, 2.46, 'lean', 'w', holds='staff', wear='loin')
            folk(1.18, 2.30, 'head', 'n', holds='reeds', wear='loin')
        else:
            ox(0.84, 1.06, 'e', coat='pied', act='lie')
            folk(1.24, 1.08, 'squat', 'w', holds='reeds', wear='loin')
            ox(0.74, 1.44, 185, coat='red')
            ox(1.14, 1.68, 10, coat='redpied', long_horns=False)
            sheep(2.18, 1.50, 'e', coat='wool', act='graze')
            sheep(2.40, 1.78, 200, coat='black')
            goat(2.26, 2.02, 340, coat='goat')
            folk(1.88, 2.58, 'lean', 'w', holds='staff', wear='loin')
            folk(1.52, 2.36, 'head', 'n', holds='reeds', wear='loin')


# ---------------------------------------------------------------- date grove

GROVES = (
    # clumps, each from one root: (x, y), then its trunks (dx, dy, height of the grown trunk, way it leans, how far, bears fruit)
    (((0.58, 0.74), ((0, 0, 1.80, 200, .16, 1), (0.12, 0.05, 1.42, 350, .30, 0), (-0.06, 0.12, 1.00, 130, .34, 1))),
     ((2.16, 0.66), ((0, 0, 1.95, 300, .14, 1), (0.13, 0.09, 1.50, 20, .34, 1), (-0.12, 0.06, 1.66, 185, .36, 0), (0.02, 0.16, 0.74, 95, .22, 0))),
     ((1.34, 1.46), ((0, 0, 1.52, 240, .22, 1),)),
     ((2.44, 1.92), ((0, 0, 1.34, 20, .20, 1), (-0.10, 0.10, 0.66, 170, .24, 0))),
     ((0.44, 2.10), ((0, 0, 1.24, 215, .12, 1),))),
    (((1.46, 0.60), ((0, 0, 1.92, 260, .12, 1), (0.13, 0.05, 1.50, 5, .36, 1), (-0.12, 0.08, 1.66, 190, .36, 0), (0.04, 0.17, 0.80, 80, .20, 1))),
     ((0.50, 1.36), ((0, 0, 1.50, 215, .18, 1), (0.12, 0.08, 1.02, 40, .30, 1))),
     ((2.50, 1.12), ((0, 0, 1.62, 330, .18, 1), (-0.09, 0.11, 0.92, 160, .26, 0))),
     ((1.86, 2.04), ((0, 0, 1.62, 20, .16, 1), (-0.07, 0.12, 0.58, 150, .20, 0)))),
)
GROWN = {0.0: 0, 0.25: 1, 0.5: 2, 0.75: 3, 1.0: 4}


def frond(x, y, turn, long=0.55, m='leafdry', z=0.006):
    """A cut palm frond lying on the ground."""
    if not stage.wanted():
        return
    a = math.radians(turn)
    c = chance(f'frond{x:.2f}{y:.2f}')
    ahead, beside = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
    t = np.linspace(0.15, 0.98, 34)
    base = np.array([x, y, z]) + ahead * (t * long)[:, None] + beside * (0.05 * long * np.sin(t * 2.6))[:, None] + (0, 0, 0.012) * np.sin(t * 3)[:, None]
    for q in (-1, 1):
        size = 0.19 * long * np.sin(np.pi * np.clip(0.2 + t * 0.78, 0, 1)) ** 0.7 * c.uniform(0.8, 1.15, 34)
        end = base + (ahead * 0.75 + beside * 0.66 * q) * size[:, None] + (0, 0, 0.004)
        plants.blades(base, end, np.tile(np.cross(ahead * 0.75 + beside * 0.66 * q, (0, 0, 1.0)), (34, 1)), 0.0095, m, name='frond')
    rod((x, y, z + 0.004), tuple(base[-1]), 0.006, m, r2=0.002, n=5)


def palm_at(x, y, h, way, lean, n=0, **how):
    """A palm that leans the way it is told (the kit's leans as chance will have it): finds the seed that does. Returns its top."""
    want = math.radians(way)
    seed = min(range(400 * n, 400 * n + 60), key=lambda k: abs(math.remainder(plants._chance(f'palm{x:.2f}{y:.2f}{k}').uniform(0, math.tau) - want, math.tau)))
    palm(x, y, h, lean=lean, seed=seed, **how)
    return x + lean * math.cos(want), y + lean * math.sin(want), h


def fruit_bunches(x, y, z, seed=0, n=10):
    """Heavy bunches of dates on arching yellow stalks, hanging out under the crown: some half ripe, some brown."""
    if not stage.wanted():
        return
    c = chance(f'fruit{x:.2f}{y:.2f}{seed}')
    for i in range(n):
        a = i * 2.4 + c.uniform(-0.2, 0.2)
        out, drop = c.uniform(0.24, 0.34), c.uniform(-0.03, 0.07)
        top = np.array([x + 0.03 * math.cos(a), y + 0.03 * math.sin(a), z + 0.01])
        end = np.array([x + out * math.cos(a), y + out * math.sin(a), z - drop])
        tube([tuple(top), tuple((top + end) / 2 + (0.02 * math.cos(a), 0.02 * math.sin(a), 0.085)), tuple(end)], 0.0045, 'datestalk', n=5)
        m = 70
        d = c.normal(0, 1, (m, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        p = end + d * (0.037, 0.037, 0.066) * c.uniform(0.55, 1.0, (m, 1)) - (0, 0, 0.045)
        ripe = c.choice(('dates', 'datesgold', 'datesgold', 'datesred'))
        for side in ((1.0, 0, 0), (0, 1.0, 0)):
            plants.blades(p + (0, 0, 0.007), p - (0, 0, 0.008), np.tile(side, (m, 1)), 0.0115, ripe, fold=0.6, name='dates')


custom('datestalk', base='#c79a3e', shade='#a87c2b', light='#dcb765', bump=0.1)
custom('datesgold', base='#c48a38', shade='#a56d27', light='#dba858', bump=0.2)
custom('datesred', base='#a84e24', shade='#873a18', light='#c26c3d', bump=0.2)


@model('dateGrove', 3, 3, variants=2, steps=(0, 0.25, 0.5, 0.75, 1), uneven=0.5, site='own', margin=(0.8, 2.5, 1.9, 0.6))
def date_grove():
    v, age = variant(), min(GROWN.items(), key=lambda kv: abs(kv[0] - growth()))[1]
    clumps, step, c = GROVES[v], building(), rng(f'grove{age}')
    if step is not None:                            # holes dug, side shoots cut from old palms brought and set
        with only('site'):
            k = 0
            for (x, y), trunks in clumps:
                for dx, dy, *_ in trunks[:2]:
                    px, py = x + dx * 3.2, y + dy * 3.0
                    if step == 0:
                        continue
                    if k < (0, 4, 7, 9)[step]:
                        if k < (0, 0, 4, 8)[step]:
                            spill(px, py, 0.13, 'silt', 0.012, seed=k)
                            palm(px, py, 0.05, 0.25, fronds=9, fruit=False, lean=0.02, skirt=0, seed=k, r=0.026)
                        else:
                            pit(px, py, 0.075, 0.09, lined=False)
                            spill(px + 0.13, py + 0.04, 0.10, 'clay', 0.045, seed=k)
                    k += 1
            for i in range(4 - step):               # the shoots, their leaves tied up for the journey
                reed_bundle(1.62 + 0.03 * i, 2.52 + 0.075 * i, 0.34, 0.026, 'palm', turn=8 * i - 10)
            basket(2.12, 2.62, 0.06, 0.06, full='silt')
            jar(2.28, 2.60, 1.1, 'pot')
            if step in (1, 2):
                folk(1.30, 2.30, 'hoe', 'n', holds='hoe', wear='loin')
                folk(2.05, 2.30, 'yoke', 'w', holds='jar', wear='loin')
        return
    with only('item' if age == 0 else 'solid'):
        n = 0
        for (x, y), trunks in clumps:
            for i, (dx, dy, h, way, lean, fruit) in enumerate(trunks):
                n += 1
                if age == 0:                        # single side shoots, set wide; what will be clumps grows from them later
                    if i < 2:
                        px, py = x + dx * 3.2, y + dy * 3.0
                        with paving():
                            spill(px, py, 0.14 * c.uniform(0.8, 1.2), 'silt', 0.010, seed=n)
                        palm(px, py, 0.05, 0.27 * c.uniform(0.85, 1.15), fronds=10, fruit=False, lean=0.02, skirt=0, seed=n, r=0.026)
                    continue
                late = i / 6.0                      # the younger trunks of a clump come up after the first
                grown = (0, 0.08, 0.34, 0.66, 1.0)[age] * (1 - late * (1 - age / 4))
                if age == 1 and i > 1:
                    continue
                spread = (0, 0.40, 0.56, 0.66, 0.70)[age] * c.uniform(0.92, 1.08) * (0.86 if h < 0.9 else 1)
                bears = bool(fruit) and age == 4
                top = palm_at(x + dx * (1.6 if age == 1 else 1), y + dy * (1.6 if age == 1 else 1), max(0.07, h * grown), way, lean * (0, 0.15, 0.35, 0.7, 1)[age], n, spread=spread, fronds=(0, 18, 28, 34, 36)[age], fruit=False,
                              skirt=0.12 if bears else (0, 0, 0.3, 0.8, 1.3)[age], r=0.034 * (0.9 if h < 1 else 1))
                if bears:                           # the dead fronds are cut away under the crowns that bear
                    fruit_bunches(*top, seed=n)
            if age >= 2:                            # young shoots round the foot, like a fountain of stiff leaves
                for i in range(2 if age < 4 else 3):
                    a = c.uniform(0, 6.28)
                    palm(x + 0.17 * math.cos(a), y + 0.13 * math.sin(a) + 0.05, 0.04, 0.24 * c.uniform(0.8, 1.2), fronds=11, fruit=False, lean=0.02, skirt=0, seed=40 + i, r=0.020)
    if age == 0:
        with fragile():
            for i in range(3):
                grass((0.9, 1.75, 2.6)[i], (1.3, 0.35, 1.3)[i], 0.06, 0.06, 26, 'reedgreen', seed=i)
    with item():                                    # a bank with tufts and low growth, no lawn
        for i in range(13 if age else 7):
            x, y = c.uniform(0.15, 2.85), c.uniform(0.25, 2.8)
            grass(x, y, c.uniform(0.04, 0.085), c.uniform(0.04, 0.09), 26, c.choice(('leafdry', 'reedgreen', 'reedgreen')), seed=i)
        if age >= 2:
            for i in range(3):
                bush(c.uniform(0.2, 2.8), c.uniform(0.3, 2.2), c.uniform(0.05, 0.08), 'tamarisk', seed=i, h=0.10)
        if age >= 3:                                # dead fronds cut for fences and mats
            fx, fy = (1.55, 2.58) if v == 0 else (0.52, 2.44)
            for i in range(9):
                frond(fx + c.uniform(-.06, .06), fy + c.uniform(-.07, .07), c.uniform(-22, 18), c.uniform(0.45, 0.6), z=0.006 + 0.009 * i)
            frond(0.95, 1.95, 140, 0.55)
            frond(2.05, 1.40, 35, 0.5)
        if age <= 2:
            jars([(1.42, 2.66), (1.54, 2.70)], 'pot', 1.05)
        if age == 4:
            drying_floor(*((0.92, 2.52) if v == 0 else (1.42, 2.56)))
    with only('wreck'):                             # one thrown down by the water
        if age >= 2:
            h = (0, 0, 0.5, 0.9, 1.3)[age]
            tube([(1.75, 2.35, 0.04), (1.75 + h * 0.5, 2.42, 0.045), (1.75 + h, 2.40, 0.05)], 0.036, 'trunk', n=9)
            for i in range(9):
                frond(1.75 + h, 2.40, -60 + 15 * i, 0.5, z=0.03)
    with working():
        if age <= 2:                                # the young ones are watered by hand
            folk(*((0.86, 2.42) if v == 0 else (2.28, 2.44)), 'pour', 'w', holds='jar', wear='loin')
            folk(*((1.76, 2.30) if v == 0 else (1.10, 2.36)), 'yoke', 'w', holds='jar', wear='loin')
        elif age == 3:
            folk(1.24 if v == 0 else 0.92, 2.56, 'bundle', 'e' if v == 0 else 'w', wear='loin')
            folk(2.10 if v == 0 else 1.30, 2.62, 'shoulder', 's', holds='reeds', wear='loin')
        else:
            (x, y), (_, _, h, way, lean, _) = clumps[2 if v == 0 else 3][0], clumps[2 if v == 0 else 3][1][0]
            z = 0.50                                # up on the trunk, a rope round it and his back
            off = lean * (0.35 * z / h + 0.65 * (z / h) ** 2)
            folk(x + off * math.cos(math.radians(way)), y + off * math.sin(math.radians(way)) + 0.065, 'climb', 'n', wear='loin', z=z)
            folk(1.70 if v == 0 else 0.72, 2.50, 'head', 's' if v == 0 else 'w', holds='basket', woman=True)


def drying_floor(x, y):
    """Dates drying on clean ground ringed with stones, a mat with whole bunches, and a big plaited basket."""
    c = chance(f'dates{x:.2f}')
    r = 0.20
    keep_off(x - r, y - r * 0.82, 2 * r, 1.64 * r, round=True)
    keep_off(x + 0.27, y - 0.12, 0.30, 0.22)
    for i in range(17):
        a = i * math.tau / 17
        s = c.uniform(0.016, 0.028)
        ball(x + r * math.cos(a), y + r * 0.82 * math.sin(a), s * 0.4, s, 'rock', rz=s * 0.7, rough=0.2, seed=i, n=8)
    n = 420
    a, q = c.uniform(0, math.tau, n), r * 0.86 * np.sqrt(c.random(n))
    p = np.stack([x + q * np.cos(a), y + q * 0.82 * np.sin(a), np.full(n, 0.008)], axis=1)
    b = c.uniform(0, math.pi, n)
    d = np.stack([np.cos(b), np.sin(b), 0 * b], axis=1) * 0.0075
    for m, k in (('dates', a < 3.4), ('datesdark', a >= 3.4)):
        plants.blades((p - d)[k], (p + d)[k], np.stack([-np.sin(b), np.cos(b), 0 * b], axis=1)[k], 0.0085, m, fold=0.5, name='dates')
    mat_on_ground(x + 0.27, y - 0.12, 0.30, 0.22, 'reed')
    for i in range(4):                              # whole bunches, cut with their yellow stalks
        bx, by = x + 0.32 + 0.065 * i, y - 0.03 + 0.03 * (i % 2)
        rod((bx, by - 0.07, 0.014), (bx, by - 0.01, 0.018), 0.004, 'yellow', r2=0.007)
        m = 90
        t = c.random(m)
        w = c.uniform(0, math.tau, m)
        e = np.stack([bx + (0.008 + 0.020 * t) * np.cos(w), by - 0.01 + 0.09 * t, 0.018 + 0.012 * np.abs(np.sin(w))], axis=1)
        plants.blades(e, e + (0, 0.013, 0), np.tile([1.0, 0, 0], (m, 1)), 0.009, 'dates', fold=0.6, name='bunch')
    basket(x + 0.68, y - 0.06, 0.085, 0.09, full='dates')


custom('datesdark', base='#5b3322', shade='#412316', light='#7a4a33', bump=0.3)


# ---------------------------------------------------------------- hunters' camp

custom('gazelle', base='#b98f62', shade='#9c7449', light='#cfa97c', bump=0.12, grain=28)
custom('rawhide', base='#c3a084', shade='#a37f65', light='#d9bda3', bump=0.35)
custom('duck', base='#857868', shade='#5f554a', light='#a99d8b', bump=0.15, grain=40)
custom('coot', base='#3b3836', shade='#292725', light='#504c49', bump=0.1)
custom('flint', base='#8e7f6c', shade='#6a5d4e', light='#b3a590', bump=0.2, rough=0.5)


def carcass(x, y, turn=0.0, size=0.15):
    """A gazelle lying dead on its side, legs stretched out, ringed horns."""
    a = math.radians(turn)

    def at(u, w, z):
        return (x + (u * math.cos(a) - w * math.sin(a)) * size, y + (u * math.sin(a) + w * math.cos(a)) * size, z * size)
    k = size
    body = [(at(0.32, 0, 0.15), at(0.0, 0.02, 0.17), 0.15 * k, 0.16 * k), (at(0.0, 0.02, 0.17), at(-0.32, 0, 0.16), 0.16 * k, 0.14 * k),
            (at(0.38, -0.06, 0.14), at(0.62, -0.16, 0.10), 0.085 * k, 0.055 * k), (at(0.62, -0.16, 0.10), at(0.82, -0.06, 0.07), 0.062 * k, 0.034 * k)]
    for u, bend in ((0.32, 0.10), (0.24, 0.02), (-0.30, -0.10), (-0.38, -0.02)):
        body += [(at(u, 0.10, 0.12), at(u + bend, 0.40, 0.07), 0.055 * k, 0.028 * k), (at(u + bend, 0.40, 0.07), at(u + bend * 0.4, 0.70, 0.03), 0.026 * k, 0.018 * k)]
    skin(body, 'gazelle', cell=0.0034, soft=0.007, name='gazelle')
    skin([(at(0.26, 0.09, 0.15), at(-0.26, 0.10, 0.15), 0.105 * k, 0.10 * k)], 'linen', cell=0.0036, soft=0.004, name='belly')
    for q in (0, 1):
        tube([at(0.60, -0.20, 0.13 - 0.06 * q), at(0.54, -0.36, 0.13 - 0.05 * q), at(0.60, -0.52, 0.10 - 0.04 * q)], 0.015 * k, 'basalt', n=6, ends=0.4)
    tube([at(-0.46, 0, 0.14), at(-0.58, 0.05, 0.05)], 0.018 * k, 'coot', n=5)


def dead_bird(x, y, z=0.012, turn=0.0, m='duck', hang=False, size=0.075):
    """A duck or a coot, lying, or hung by the feet."""
    a = math.radians(turn)

    def at(u, w, up):
        if hang:
            return (x + w * size, y + up * size * 0.6, z - u * size)
        return (x + (u * math.cos(a) - w * math.sin(a)) * size, y + (u * math.sin(a) + w * math.cos(a)) * size, z + up * size)
    skin([(at(0.1, 0, 0.1), at(0.55, 0, 0.12), 0.09 * size, 0.18 * size), (at(0.55, 0, 0.12), at(0.72, 0, 0.12), 0.18 * size, 0.09 * size), (at(0.72, 0, 0.10), at(1.10, 0.10, 0.04), 0.055 * size, 0.045 * size),
          (at(1.10, 0.10, 0.04), at(1.18, 0.12, 0.04), 0.062 * size, 0.055 * size), (at(0.25, 0.16, 0.08), at(0.62, 0.20, 0.06), 0.05 * size, 0.07 * size)], m, cell=0.0034, soft=0.005, name='bird')
    rod(at(1.20, 0.12, 0.03), at(1.34, 0.14, 0.0), 0.03 * size, 'beak', r2=0.018 * size, n=6)
    for q in (-1, 1):
        rod(at(0.12, q * 0.05, 0.1), at(-0.16, q * 0.03, 0.08), 0.016 * size, 'beak', n=5)


def pegged_hide(x, y, turn=0.0, size=0.30):
    """A skin stretched flat on the ground with pegs, hair side down."""
    ring = [(0.50, 0.05), (0.42, 0.10), (0.36, 0.30), (0.27, 0.32), (0.22, 0.19), (0.0, 0.17), (-0.20, 0.20), (-0.30, 0.34), (-0.40, 0.31), (-0.38, 0.12), (-0.52, 0.03)]
    ring += [(u, -w * 0.94) for u, w in ring[::-1]]
    a = math.radians(turn)
    at = lambda u, w, z: (x + (u * math.cos(a) - w * math.sin(a)) * size, y + (u * math.sin(a) + w * math.cos(a)) * size, z)        # noqa: E731
    n = len(ring)
    mesh([at(u, w, 0.009) for u, w in ring] + [at(u * 1.02, w * 1.02, 0.003) for u, w in ring], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 'rawhide', name='hide')
    for u, w in ring[::2] + [ring[3], ring[-4]]:
        rod(at(u * 1.05, w * 1.05, 0), at(u * 1.09, w * 1.09, 0.032), 0.005, 'woodup', n=6)


def bow(x, y, z=0.0, h=0.22, away=0.06):
    """A bow of two curves that meet at the grip, leaning against something to its north."""
    pts = []
    for i in range(13):
        t = i / 12
        u = abs(t - 0.5) * 2
        pts.append((x + 0.034 * math.sin(math.pi * min(1, u * 1.0)) * 0.9, y - away * t, z + h * t))
    tube(pts, 0.0052, 'wood', n=6)
    rod(pts[0], pts[-1], 0.0016, 'linen', n=4)


def spear(p, q):
    """A spear nearly as long as a man, with a leaf-shaped head of flint."""
    rod(p, q, 0.0060, 'woodpale')
    p, q = np.array(p, float), np.array(q, float)
    d = (q - p) / np.linalg.norm(q - p)
    if stage.wanted():
        plants.blades([q - d * 0.006], [q + d * 0.052], [np.cross(d, (0, 1, 0.2))], 0.022, 'flint', fold=0.25, name='head')
    rod(tuple(q - d * 0.016), tuple(q + d * 0.004), 0.0085, 'rope', n=7)


def arrows(x, y, turn=0.0, n=7, seed=0):
    """A handful of reed arrows with small flint heads, laid down."""
    c, a = rng(f'arrows{x:.2f}{seed}'), math.radians(turn)
    tips = []
    for i in range(n):
        b = a + c.gauss(0, 0.05)
        px, py = x + c.uniform(-.008, .008), y + 0.011 * (i - n / 2)
        rod((px, py, 0.008), (px + 0.155 * math.cos(b), py + 0.155 * math.sin(b), 0.010), 0.0028, 'reedgrey', n=5)
        tips.append((px + 0.155 * math.cos(b), py + 0.155 * math.sin(b), 0.010, b))
    if stage.wanted():
        t = np.array(tips)
        d = np.stack([np.cos(t[:, 3]), np.sin(t[:, 3]), 0 * t[:, 0]], axis=1)
        plants.blades(t[:, :3], t[:, :3] + d * 0.018, np.stack([-d[:, 1], d[:, 0], 0 * t[:, 0]], axis=1), 0.012, 'flint', name='heads')


def throwstick(x, y, turn=0.0):
    a = math.radians(turn)
    pts = [(x + (u * math.cos(a) - w * math.sin(a)), y + (u * math.sin(a) + w * math.cos(a)), 0.009) for u, w in ((-0.07, 0.0), (-0.02, 0.014), (0.03, 0.012), (0.075, -0.014))]
    tube(pts, 0.0075, 'wood', n=6)


@model('huntersCamp', 2, 2, variants=2, uneven=0.7, site='own')
def hunters_camp():
    v, step = variant(), building()
    if v == 0:      # a wind-break in a shallow curve along the north, two fires before it
        wall = [(0.24, 0.52), (0.36, 0.28), (0.64, 0.17), (0.94, 0.17), (1.18, 0.30)]
        fires, hide, gaz, knap, tools = ((0.72, 0.72), (1.36, 0.98)), (1.55, 1.50, -20), (0.44, 1.38, 158), (0.46, 0.84), (1.24, 0.42)
        roof, birds = (0.36, 0.20, 0.52, 0.26), (1.42, 0.40)
    else:           # an angle of mats at the east, three smaller fires
        wall = [(1.00, 0.18), (1.34, 0.16), (1.70, 0.20), (1.80, 0.46), (1.82, 0.78)]
        fires, hide, gaz, knap, tools = ((1.28, 0.66), (0.66, 0.92), (1.30, 1.40)), (0.52, 1.52, 25), (1.02, 1.80, 205), (1.62, 1.08), (0.92, 0.36)
        roof, birds = (1.30, 0.20, 0.46, 0.32), (0.26, 0.46)
    if step is not None:
        with only('site'):
            for px, py in wall[:(0, 3, 5, 5)[step]]:
                rod((px, py - 0.012, 0), (px + 0.005, py - 0.012, 0.42), 0.012, 'woodup')
            if step == 3:
                screen(wall[:4], 0.38)
                fire_place(*fires[0], 0.12, lit=False)
            for i in range(4 - step):
                reed_bundle(1.40, 1.50 + 0.075 * i, 0.42, 0.034, 'reedx', turn=6 * i - 6)
            for i in range(6 - step):
                rod((0.40 + 0.03 * i, 1.50 + 0.028 * i, 0.012), (0.86 + 0.02 * i, 1.46 + 0.03 * i, 0.012), 0.011, 'bark')
            if step in (1, 2):
                folk(0.95, 0.72, 'bundle', 'n', wear='loin')
        return
    with fragile():
        screen(wall, 0.39, m='reedgrey')
        x, y, w, d = roof                           # an extra mat thrown over two poles, for the noon
        for px in (x + 0.03, x + w - 0.03):
            rod((px, y + d, 0), (px, y + d, 0.38), 0.012, 'woodup')
        rod((x - 0.03, y + d, 0.385), (x + w + 0.03, y + d, 0.39), 0.010, 'wood')
        reed_roof(x, y - 0.05, w, d + 0.09, 0.395, 'reed', ragged=0.045)
    with only('wreck'):
        for i, (px, py) in enumerate(wall):
            rod((px, py, 0), (px + 0.03, py + 0.02, 0.10 + 0.05 * (i % 3)), 0.012, 'woodup')
        scattered(0.8, 0.4, 160, 0.42, 0.11, 'reedgrey', name='torn', h=0.02, flat=0.1)
        for i in range(4):
            rod((0.5 + 0.14 * i, 0.44 + 0.05 * i, 0.014), (0.92 + 0.12 * i, 0.36 + 0.09 * i, 0.02), 0.011, 'wood')
    for i, (x, y) in enumerate(fires):
        fire_place(x, y, (0.135, 0.125, 0.11)[i], lit=i != 1, seed=i, smoky=0.5)
    with item():
        pegged_hide(*hide)
        carcass(*gaz)
        x, y, w, d = roof                           # a bed of cut grass in its lee
        straw(x + 0.04, y + 0.06, w - 0.08, d - 0.02, 130, 0.09, 'leafdry')
        x, y = birds                                # two posts and a string with ducks and a coot on it
        for px in (x, x + 0.34):
            rod((px, y, 0), (px, y, 0.32), 0.010, 'woodup')
        tube([(x + 0.34 * t, y, 0.31 - 0.05 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 8)], 0.003, 'rope', n=5)
        for i, m in enumerate(('duck', 'duck', 'coot', 'duck')):
            t = 0.16 + 0.21 * i
            dead_bird(x + 0.34 * t, y + 0.006, 0.295 - 0.05 * math.sin(math.pi * t), m=m, hang=True, size=0.085)
        x, y = tools                                # weapons leaning on the end of the screen, the rest on the ground
        px, py = (wall[-1] if v == 0 else wall[0])
        spear((px + 0.03, py + 0.14, 0), (px, py + 0.01, 0.34))
        spear((px + 0.09, py + 0.13, 0), (px + 0.02, py, 0.35))
        harpoon((px - 0.06, py + 0.14, 0), (px - 0.02, py + 0.01, 0.34))
        qx, qy = (wall[2] if v == 0 else wall[3])
        bow(qx + (0.42 if v == 0 else -0.05), qy + 0.09)
        rope_coil(x + 0.12, y + 0.20, 0.05, 2)
        x, y = knap
        scattered(x, y + 0.10, 60, 0.07, 0.014, 'flint', name='chips')
        for i in range(3):
            ball(x - 0.10 + 0.035 * i, y + 0.11 + 0.02 * (i % 2), 0.014, 0.018, 'flint', rough=0.25, seed=i, n=8)
        arrows(x + 0.10, y + 0.17, 12)
        hx, hy = hide[:2]
        throwstick(hx - 0.34, hy + 0.06, 24)
        throwstick(hx - 0.30, hy + 0.17, 8)
        rod((hx - 0.36, hy + 0.24, 0.012), (hx - 0.24, hy + 0.27, 0.012), 0.007, 'wood')     # a club with a stone head
        ball(hx - 0.37, hy + 0.238, 0.018, 0.020, 'limeplain', rz=0.017, n=10)
        gx, gy = gaz[:2]
        ball(gx + 0.26, gy + 0.10, 0.018, 0.026, 'goatskin', rx=0.045, ry=0.024, rz=0.022, n=10)       # a water-skin
        jar(fires[0][0] + 0.22, fires[0][1] - 0.10, 0.9, 'roughpot')
    with working():
        folk(*knap, 'chisel', 's', wear='loin')
        folk(hx + 0.02, hy - 0.20 if v == 0 else hy - 0.20, 'scoop', 's', wear='loin')
        folk(1.02 if v == 0 else 0.98, 1.26 if v == 0 else 1.14, 'shoulder', 'n', holds='', wear='loin')
        dog(1.00 if v == 0 else 1.40, 1.02 if v == 0 else 1.00, 200, coat='white', act='stand')
        dog(0.86 if v == 0 else 0.90, 1.52 if v == 0 else 1.42, 160, coat='hound', act='lie')


custom('goatskin', base='#4f3f33', shade='#392d25', light='#6a5647', bump=0.2)
