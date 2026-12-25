# SPDX-License-Identifier: GPL-3.0-or-later
"""Food: grain pits, granary, bakery, fishery, fishing place, garden, pasture, date grove, hunters' camp.
Evidence: docs/research/visual/homes-food.md and land-plants.md."""
import math

import numpy as np

from nile import *
from nile import plants, stage
from nile.flesh import cloud, skin

LIFT = stage.LIFT

# ---------------------------------------------------------------- what only this file needs

custom('binmud', base='#978469', shade='#7c6a52', light='#ab987c', kind='earth', bricks=(0.068, 0.0195, 0.0026, 0.36), bump=0.6)   # grey mud of the bins, darker than a house
custom('emmer', base='#a98145', shade='#876231', light='#c6a064', bump=1.0, grain=24)         # ears and spikelets, not clean grain
custom('coil', base='#b3945a', shade='#8d7142', light='#ceb47e', bump=0.8)                    # straw laid round and round
custom('lidclay', base='#cebc98', shade='#b5a27d', light='#dccfb1', bump=0.5, speckle=0.15)  # clay, shell and small pebbles
custom('lidold', base='#bda983', shade='#a38e69', light='#cebc98', bump=0.6, speckle=0.2)
custom('chaff', base='#c9ad79', shade='#b3955f', light='#dac495', bump=0.9, grain=26)
custom('crust', base='#d3c6a8', shade='#bba988', light='#e2d9c2', bump=0.9)
custom('roughpot', base='#8f5f45', shade='#6c4433', light='#a87a5d', bump=0.4)
custom('reedgrey', base='#a8966f', shade='#857351', light='#c0b08a', bump=0.8, fibre='z')     # mats that have stood a summer

# On a modeller's sheet the acts of the living town are painted with the nearest pose the kit has.
LOOKS = {'scoop': 'bend', 'head': 'carry', 'shoulder': 'carry', 'hands': 'reach', 'split': 'kneel', 'grind': 'kneel', 'stir': 'reach', 'squat': 'sit', 'lean': 'stand',
         'tend': 'kneel', 'bake': 'kneel', 'pound': 'up', 'knead': 'bend', 'pour': 'bend', 'pluck': 'reach', 'count': 'stand', 'haul': 'pull', 'spear': 'stand', 'climb': 'up',
         'bundle': 'bend', 'chisel': 'kneel', 'blow': 'kneel', 'tread': 'walk', 'hoe': 'stand', 'watch': 'stand', 'cut': 'bend', 'glean': 'bend', 'wrap': 'stand', 'talk': 'stand', 'eat': 'sit'}


def folk(x, y, act, face='s', **how):
    person(x, y, LOOKS.get(act, act) if stage.now.painted else act, face, **how)


def building():
    """0 to 3 on a building site, else None."""
    return int(state()[4]) if state().startswith('site') else None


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
    c = rng(f'spill{x:.2f}{y:.2f}{seed}')
    p = [c.uniform(0, math.tau) for _ in range(4)]

    def height(gx, gy):
        dx, dy = (gx - x) / r, (gy - y) / (r * squash)
        a, q = np.arctan2(dy, dx), np.hypot(dx, dy)
        edge = 0.80 + 0.13 * np.sin(2 * a + p[0]) + 0.09 * np.sin(3 * a + p[1]) + 0.05 * np.sin(7 * a + p[2])
        k = np.clip((edge - q) / 0.30, -0.2, 1)
        return h * np.sqrt(np.maximum(k, 0)) * (1 - dish * np.clip(1 - q / 0.75, 0, 1)) - 0.004 * (k <= 0) + 0.0015 * np.sin(gx * 90 + p[3]) * np.sin(gy * 77)
    terrain(x - r * 1.15, y - r * 1.15 * squash, r * 2.3, r * 2.3 * squash, height, m, cell=max(0.008, r / 16), name='spill')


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
    side a small square hatch with frame and shutter. Everything of grey mud."""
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


def gateway(x, y, w, h, thick=0.08):
    """A narrow door in a yard wall: posts and lintel painted dark red, a white sill. The wall's middle line is at y."""
    for px in (x - 0.035, x + w - 0.005):
        box(px, y - thick / 2 - 0.012, 0.04, thick + 0.024, h, 'red', bevel=0.005)
    box(x - 0.06, y - thick / 2 - 0.014, w + 0.12, thick + 0.028, 0.045, 'red', z=h, bevel=0.006)
    with paving():
        box(x - 0.03, y - thick / 2 - 0.03, w + 0.06, thick + 0.06, 0.014, 'white', bevel=0.004)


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
    for i, (x, y, r, h) in enumerate(row):
        bin_(x, y, r, h, hatch='open' if i == (1, 2)[v] and state() == 'work' else True, open_=i == (3, 0)[v])
    with fragile():                                 # two poles from bin to bin, on which the men with the sacks walk
        x0, x1, y, z = poles
        for dy, dz in ((0.0, 0.0), (0.045, -0.026)):
            rod((x0, y + dy, z + dz), (x1, y + dy + 0.01, z + dz + 0.01), 0.014, 'wood')
        ladder(*ladder_at, lean=0.27, rungs=5)
    x, y = heap_at
    with item():
        spill(x, y, 0.36, 'chaff', 0.006, squash=0.75)
        grain_heap(x, y, 0.23, 0.17, 'emmer')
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
