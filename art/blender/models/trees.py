# SPDX-License-Identifier: GPL-3.0-or-later
"""Trees and wild plants that stand on the land by themselves: one foot in one tile, crowns as wide as in life.

What each looks like: docs/research/visual/land-plants.md, the section "The plants"."""
import math

import numpy as np

from nile import *
from nile import plants, stage
from nile.earth import ramp, swell
from nile.flesh import cloud, skin
from nile.materials import M, faded
from nile.plants import GOLDEN, _chance, _unit, blades, stems

X, Y = 0.5, 0.88                 # the foot: the middle of the tile, a little above its south edge
TREE = dict(site=False, hurt=False, uneven=0)

custom('tree-barkgrey', base='#91887a', shade='#6c6459', light='#afa798', bump=1.0, fibre='z')      # sidder: light grey, much cracked
custom('tree-deadwood', base='#a2947f', shade='#7b6d5a', light='#c0b39f', bump=0.9, fibre='z')      # barkless wood gone silver
custom('tree-sidder', base='#6c7a42', shade='#505d2f', light='#8d9a60', bump=0.1, grain=40, through=0.25, rough=0.5)
custom('tree-twigpale', base='#b5ab93', shade='#948a73', light='#cfc7b3', bump=0.3)
custom('tree-doum', base='#87906a', shade='#69724e', light='#a7ae88', bump=0.05, grain=40, through=0.2, rough=0.55)
custom('tree-doumnut', base='#6d3f22', shade='#512c16', light='#8d5a36', bump=0.05, rough=0.3)
custom('tree-halfa', base='#a5a783', shade='#868866', light='#c2c3a1', bump=0.05, grain=40, through=0.2)
custom('tree-halfadry', base='#d6c59b', shade='#b8a47a', light='#e8dcba', bump=0.05, grain=40, through=0.15)
custom('tree-dustleaf', base='#a3a687', shade='#83866a', light='#bfc1a4', bump=0.05, grain=40, through=0.15)
custom('tree-dustleafdry', base='#b5a988', shade='#94896b', light='#cdc3a5', bump=0.05, grain=40, through=0.15)
custom('tree-reedleaf', base='#86905e', shade='#687246', light='#a4ac7c', bump=0.1, grain=40, through=0.25)
custom('tree-reedblade', base='#8c9869', shade='#6c784e', light='#b0ba8d', bump=0.1, grain=40, through=0.22)   # grey-green, never emerald
custom('tree-reedold', base='#84784f', shade='#5f5638', light='#a79a6e', bump=0.2, grain=40)                      # last year's stems and leaves, low down
custom('tree-reedfoot', base='#3a3828', shade='#29281c', light='#504c37', bump=0.5, grain=26)                     # what lies between the stems: shade, litter, black water
custom('tree-reedplume', base='#b8a28b', shade='#96806b', light='#d6c6b0', bump=0.1, grain=40, through=0.4)
custom('tree-papyrus', base='#717f57', shade='#566441', light='#8f9c74', bump=0.1, grain=30, through=0.12)
custom('tree-papyrusmop', base='#9ca97a', shade='#7e8c5e', light='#b9c498', bump=0.05, grain=40, through=0.25)   # dusty green, as the sheet has it
custom('tree-mace', base='#6a4327', shade='#4f2f1a', light='#865a38', bump=0.4)
custom('tree-pad', base='#66753c', shade='#4e5b2c', light='#83914f', bump=0.05, grain=10, rough=0.35)
custom('tree-padred', base='#77694a', shade='#5f5036', light='#8c7f5c', bump=0.05, grain=10, rough=0.35)
custom('tree-petal', base='#f0ece0', shade='#dcd6c4', light='#fbf9f2', bump=0.02, through=0.2)
custom('tree-petalblue', base='#8794bd', shade='#6c7aa6', light='#a9b4d3', bump=0.02, through=0.2)
custom('tree-pinkbrush', base='#d3b3a6', shade='#bb978a', light='#e6cfc4', bump=0.05, through=0.3)
custom('tree-fruit', base='#b9793f', shade='#9a5a2f', light='#cf9a5a', bump=0.05)
custom('tree-drift', base='#c1ab90', shade='#ad967a', light='#d0bca4', bump=0.35)      # sand that the wind has laid down, no yellower than the ground
custom('tree-flint', base='#5b4a3b', shade='#42352a', light='#77634f', bump=0.3, rough=0.6)
custom('tree-quartz', base='#ddd3bf', shade='#c3b69c', light='#eee7d8', bump=0.3)

# The sidder's crown is thick and tangled, no flat umbrella, so it gets a kind of its own beside the kit's.
plants.KINDS['tree-sidder'] = dict(leaf=('tree-sidder', 'tree-acaciaold'), size=(0.020, 0.013), count=900, clumps=34, flat=0.80, fork=0.26, bark='tree-barkgrey', thick=0.046, dome=0.92, ball=0.31)
# Kinds of our own beside the kit's: leaves dulled by dust as the sheet asks (grey-green, not emerald), grey bark.
custom('tree-barkash', base='#80766a', shade='#5e564c', light='#9d9385', bump=1.0, fibre='z')
custom('tree-figleaf', base='#6e7550', shade='#555b3b', light='#8c9370', bump=0.1, grain=40, through=0.12, rough=0.6)
custom('tree-figshade', base='#555c3c', shade='#40462b', light='#6f7654', bump=0.1, grain=40, through=0.10, rough=0.6)
custom('tree-acaciagrey', base='#8f957b', shade='#727861', light='#adb29a', bump=0.1, grain=40, through=0.15, rough=0.7)
custom('tree-acaciaold', base='#9d9a7c', shade='#7f7c61', light='#b8b598', bump=0.1, grain=40, through=0.12, rough=0.7)
custom('tree-willowgrey', base='#97a188', shade='#79836c', light='#b6beaa', bump=0.1, grain=40, through=0.15, rough=0.6)
custom('tree-willowgreen', base='#808b66', shade='#646e4d', light='#9da785', bump=0.1, grain=40, through=0.18, rough=0.6)
custom('tree-persealeaf', base='#5a6547', shade='#434d33', light='#76815f', bump=0.08, grain=40, through=0.08, rough=0.4)
custom('tree-perseadark', base='#48523a', shade='#353e2a', light='#616b50', bump=0.08, grain=40, through=0.06, rough=0.4)
plants.KINDS['figtree'] = dict(leaf=('tree-figleaf', 'tree-figshade'), size=(0.036, 0.028), count=820, clumps=36, flat=0.70, fork=0.20, bark='barkpale', thick=0.074, dome=0.80, ball=0.255)
plants.KINDS['nileacacia'] = dict(leaf=('tree-acaciagrey', 'tree-acaciaold'), size=(0.026, 0.0095), count=900, clumps=30, flat=0.42, fork=0.26, bark='tree-barkash', thick=0.042, dome=0.62, ball=0.28)
plants.KINDS['bankwillow'] = dict(leaf=('tree-willowgrey', 'tree-willowgreen'), size=(0.030, 0.0072), count=900, clumps=28, flat=0.95, fork=0.24, bark='tree-barkash', thick=0.044, dome=0.85, ball=0.27)
plants.KINDS['perseatree'] = dict(leaf=('tree-persealeaf', 'tree-perseadark'), size=(0.026, 0.013), count=950, clumps=30, flat=0.88, fork=0.24, bark='tree-barkash', thick=0.042, dome=0.95, ball=0.32)


def grown(fn):
    """Runs a model and flattens what reaches below the ground, so that trunks end at the soil and not in a round knob."""
    def rooted():
        fn()
        for group in stage.now.objects.values():
            for o in group:
                me = o.data
                p = np.empty(len(me.vertices) * 3, dtype=np.float32)
                me.vertices.foreach_get('co', p)
                if len(p) and p[2::3].min() < 0.0008:
                    p[2::3] = np.maximum(p[2::3], 0.0008)
                    me.vertices.foreach_set('co', p)
                    me.update()
    return rooted


# ---------------------------------------------------------------- palms

def _crown(x, y, h, lean, seed):
    """Top of the trunk that the kit's palm(x, y, h, lean=, seed=) grows."""
    a = _chance(f'palm{x:.2f}{y:.2f}{seed}').uniform(0, math.tau)
    return np.array([x + lean * math.cos(a), y + lean * math.sin(a), h])


def _towards(x, y, deg):
    """A seed with which the kit's palm leans about that way (0 east, 90 south, 180 west)."""
    for seed in range(1, 400):
        a = math.degrees(_chance(f'palm{x:.2f}{y:.2f}{seed}').uniform(0, math.tau))
        if abs((a - deg + 180) % 360 - 180) < 9:
            return seed
    return 0


def _hanging(top, n, length, seed, low=(-66, -22)):
    """Dead fronds that nobody has cut: they stand off under the green ones, straw-coloured and curled."""
    c = _chance(f'hanging{seed}')
    foot, tip, side, wide, a0, b0 = [], [], [], [], [], []
    for _ in range(n):
        t, rise, long = c.uniform(0, math.tau), math.radians(c.uniform(*low)), length * c.uniform(0.7, 1.0)
        out, across = np.array([math.cos(t), math.sin(t), 0]), np.array([-math.sin(t), math.cos(t), 0])
        q = np.linspace(0, 1, 9)
        slope = rise - 0.75 * q
        spine = top - (0, 0, 0.02) + np.cumsum(np.cos(slope))[:, None] * long / 9 * out + np.cumsum(np.sin(slope))[:, None] * long / 9 * np.array([0, 0, 1])
        spine[:, 2] = np.maximum(spine[:, 2], 0.02)
        a0.append(spine[:-1])
        b0.append(spine[1:])
        w = np.linspace(0.2, 0.98, 30)
        base = np.stack([np.interp(w, q, spine[:, k]) for k in range(3)], axis=1)
        ahead = _unit(np.stack([np.interp(w, q, np.gradient(spine[:, k])) for k in range(3)], axis=1))
        for s in (-1, 1):
            d = _unit(ahead * 1.0 + s * across * 0.55 + c.normal(0, 0.12, (30, 3)) - (0, 0, 0.35))
            foot.append(base)
            tip.append(base + d * (0.11 * np.sin(np.pi * (0.12 + w * 0.8)))[:, None])
            side.append(_unit(np.cross(d, (0.2, 0.3, 1.0))))
            wide.append(np.full(30, 0.0095))
    blades(np.concatenate(foot), np.concatenate(tip), np.concatenate(side), np.concatenate(wide), 'leafdry')
    stems(np.concatenate(a0), np.concatenate(b0), 0.005, 'leafdry', taper=0.9)


def _bunches(top, n, seed):
    """Heavy bunches of dates on bent yellow stalks, pushing out between the fronds."""
    c = _chance(f'bunches{seed}')
    foot, tip, ends = [], [], []
    for i in range(n):
        t = i * GOLDEN + c.uniform(-0.3, 0.3)
        reach, drop = c.uniform(0.20, 0.30), c.uniform(0.03, 0.12)
        neck = top + (reach * math.cos(t), reach * math.sin(t), -drop)
        for _ in range(30):
            q = neck + (0, 0, -c.uniform(0.04, 0.19)) + c.normal(0, 0.024, 3)
            foot += [top + (0.03 * math.cos(t), 0.03 * math.sin(t), 0), neck]
            tip += [neck, q]
            ends += [q + c.normal(0, 0.007, 3) + (0, 0, 0.014 * k) for k in range(5)]
    stems(np.array(foot), np.array(tip), 0.0018, 'yellow')
    ends = np.array(ends)
    for side in ((1.0, 0, 0), (0, 1.0, 0)):
        blades(ends, ends + (0, 0, -0.013), np.tile(side, (len(ends), 1)), 0.011, 'dates', fold=0.6)


def _shoots(x, y, n, seed, r=0.34):
    """Young side shoots round the foot of a palm: fountains of stiff short fronds."""
    c = _chance(f'shoots{seed}')
    for i in range(n):
        t = i * GOLDEN + seed
        q = c.uniform(0.09, 0.15)
        palm(x + q * math.cos(t), y + q * 0.7 * math.sin(t), 0.045, r * c.uniform(0.7, 1.1), fronds=13, fruit=False, lean=0.01, skirt=0, r=0.022, seed=seed + i)


def _palm(x, y, h, spread=0.78, fronds=44, lean=0.15, way=0, dry=6, dates=0, r=0.036, skirt=0.4):
    """A date palm that leans `way` degrees round from the east, with `dry` dead fronds and `dates` bunches."""
    seed = _towards(x, y, way)
    palm(x, y, h, spread, fronds=fronds, fruit=False, lean=lean, seed=seed, skirt=skirt, r=r)
    top = _crown(x, y, h, lean, seed)
    _hanging(top, dry, spread * 0.95, seed)
    if dates:
        _bunches(top, dates, seed)


@model('tree-palm', 1, 1, variants=4, margin=(1.4, 2.8, 3.2, 0.7), **TREE)
@grown
def tree_palm():
    v = variant()
    if v == 0:                      # grown, bearing
        _palm(X, Y, 1.70, 0.80, 40, lean=0.20, way=20, dates=9, dry=5)
    elif v == 1:                    # two trunks from one root
        _palm(X - 0.05, Y - 0.01, 2.00, 0.74, 38, lean=0.40, way=195, dry=8)
        _palm(X + 0.07, Y + 0.02, 1.20, 0.68, 34, lean=0.46, way=15, dry=6)
    elif v == 2:                    # nobody tends it: a skirt of dead fronds, a thicket at the foot
        _palm(X, Y - 0.03, 1.45, 0.78, 34, lean=0.12, way=150, dry=44, skirt=2.0)
        _shoots(X + 0.02, Y - 0.01, 3, 3, 0.26)
    else:                           # old and tall, pruned every year
        _palm(X, Y, 2.35, 0.68, 34, lean=0.44, way=340, dry=2, skirt=0, r=0.033)


@model('tree-palmgroup', 2, 2, variants=2, margin=(1.4, 3.0, 3.2, 0.7), **TREE)
@grown
def tree_palmgroup():
    if variant() == 0:              # one root on the left, a gap, two more on the right
        _palm(0.55, 1.10, 2.40, 0.70, 34, lean=0.46, way=200, dry=4, r=0.034)
        _palm(0.66, 1.05, 1.95, 0.74, 38, lean=0.38, way=300, dry=6)
        _palm(0.72, 1.16, 1.30, 0.72, 36, lean=0.42, way=40, dry=12, dates=8)
        _shoots(0.62, 1.18, 3, 5, 0.26)
        _palm(1.52, 1.70, 1.55, 0.76, 38, lean=0.24, way=350, dry=8, dates=9)
        _palm(1.60, 1.77, 0.70, 0.62, 30, lean=0.24, way=60, dry=3)
    else:
        _palm(1.36, 0.60, 2.20, 0.72, 36, lean=0.30, way=30, dry=5)
        _palm(1.26, 0.68, 1.55, 0.74, 36, lean=0.40, way=170, dry=26, skirt=1.2)
        _palm(0.40, 1.40, 1.80, 0.76, 38, lean=0.32, way=230, dry=6, dates=9)
        _palm(1.24, 1.74, 1.05, 0.72, 34, lean=0.18, way=20, dry=34, skirt=1.5)
        _shoots(1.24, 1.80, 3, 8, 0.28)


def _fan(place, seed, n=20, size=0.17):
    """One small crown of a doum: stiff ragged fans on thorny stalks, dead ones hanging below."""
    c = _chance(f'fan{seed}')
    green, dry, a0, b0 = [], [], [], []
    for i in range(n + 6):
        dead = i >= n
        age = min(1.0, i / n)
        t = i * GOLDEN + c.uniform(-0.3, 0.3)
        rise = math.radians(c.uniform(-82, -58) if dead else 86 - 104 * age ** 0.9 + c.uniform(-10, 10))
        out, across = np.array([math.cos(t), math.sin(t), 0]), np.array([-math.sin(t), math.cos(t), 0])
        d = out * math.cos(rise) + np.array([0, 0, math.sin(rise)])
        hub = place + d * size * (0.25 + 0.65 * age) * c.uniform(0.8, 1.2)
        a0.append(place)
        b0.append(hub)
        roll = c.uniform(-0.7, 0.7)             # no fan hangs quite level
        across = _unit(across * math.cos(roll) + np.cross(d, across) * math.sin(roll))
        up = _unit(np.cross(d, across))
        turn = np.radians(np.linspace(-82, 82, 15) + c.normal(0, 3, 15))
        long = size * (0.72 + 0.4 * age) * c.uniform(0.78, 1.08, 15) * (0.70 + 0.30 * np.cos(turn))
        ray = d * np.cos(turn)[:, None] + across * np.sin(turn)[:, None] + up * (0.45 * np.abs(np.sin(turn)))[:, None] - np.array([0, 0, 0.12 + 0.35 * age])
        tip = hub + _unit(ray) * long[:, None]
        (dry if dead else green).append((np.tile(hub, (15, 1)), tip, _unit(np.cross(ray, up))))
    for group, m in ((green, 'tree-doum'), (dry, 'leafdry')):
        blades(*(np.concatenate([g[k] for g in group]) for k in range(3)), 0.021, m, fold=0.4)
    stems(np.array(a0), np.array(b0), 0.0045, 'palmrib')


@model('tree-dom', 1, 1, variants=3, margin=(1.4, 3.0, 3.2, 0.7), **TREE)
@grown
def tree_dom():
    v = variant()
    c = _chance('dom')
    h, first, levels, wide = ((2.10, 0.55, 3, 0.70), (1.45, 0.42, 2, 0.62), (2.65, 0.90, 3, 0.62))[v]
    bones, ends = [], []

    def grow(p, d, length, r, left):
        """A stretch of trunk, then a fork into two, again and again."""
        mid, q = p + d * length * 0.5 + c.normal(0, 0.012, 3), p + d * length
        bones.extend([(p, mid, r, r * 0.95), (mid, q, r * 0.95, r * 1.02)])
        if not left:
            ends.append(q)
            return
        t = (0.25, 1.35, 0.0, 0.4)[levels - left] + c.uniform(-0.35, 0.35)      # forks across each other, the first one broad to the eye
        for s in (-1, 1):
            part = _unit(d * 1.0 + s * wide * np.array([math.cos(t), math.sin(t), 0]) + (0, 0, 0.30))
            grow(q, part, (h - first) / levels * c.uniform(0.72, 1.12), r * 0.80, left - 1 if c.random() > 0.10 else 0)
    foot = np.array([X, Y, 0.0])
    grow(foot - (0, 0, 0.02), _unit(np.array([c.uniform(-0.1, 0.1), c.uniform(-0.1, 0.1), 1.0])), first, 0.040, levels)
    skin(bones, 'bark', cell=0.010, soft=0.012, name='trunk')
    for i, p in enumerate(ends):
        _fan(p, i + v * 40)
        if i % 3 == 0:
            for _ in range(9):
                a, q = c.uniform(0, math.tau), c.uniform(0.04, 0.085)
                ball(p[0] + q * math.cos(a), p[1] + q * math.sin(a), p[2] - c.uniform(0.02, 0.10), 0.013, 'tree-doumnut', n=8)


# ---------------------------------------------------------------- broad-leaved trees

@model('tree-sycamore', 1, 1, variants=3, margin=(1.4, 2.5, 3.4, 1.0), **TREE)
@grown
def tree_sycamore():
    v = variant()
    c = _chance('figtree')
    h, r = ((2.15, 1.02), (1.75, 0.86), (2.55, 1.20))[v]
    tree(X, Y, h, r, 'figtree', seed=v, sway=(0, 0.12, -0.08)[v], leaves=0.78)
    thick = 0.074 * h / 1.1
    roots = []
    for i in range(6):              # the trunk spreads where it enters the ground
        a = i * math.tau / 6 + c.uniform(-0.3, 0.3)
        d = np.array([math.cos(a), math.sin(a), 0])
        long = thick * c.uniform(1.7, 2.3)
        roots += [(np.array([X, Y, 0.13]) + d * thick * 0.7, np.array([X, Y, 0.04]) + d * long * 0.75, thick * 0.42, thick * 0.26), (np.array([X, Y, 0.04]) + d * long * 0.75, np.array([X, Y, -0.02]) + d * long * 1.15, thick * 0.26, thick * 0.08)]
    roots.append((np.array([X, Y, -0.02]), np.array([X, Y, 0.2]), thick * 1.35, thick * 1.0))
    skin(roots, 'barkpale', cell=0.012, soft=0.045, name='trunk')
    for _ in range(46):             # figs sit in clusters on the bare wood
        a, z = c.uniform(0, math.tau), c.uniform(0.18, 0.42)
        q = thick * c.uniform(0.95, 1.12)
        ball(X + q * math.cos(a), Y + q * math.sin(a), z, 0.0085, 'tree-fruit', n=7)


@model('tree-acacia', 1, 1, variants=4, margin=(1.4, 2.6, 3.2, 0.9), **TREE)
@grown
def tree_acacia():
    v = variant()
    if v == 0:
        tree(X, Y, 1.55, 0.74, 'nileacacia', seed=1, sway=0.10, leaves=0.62)
    elif v == 1:                    # forked at the ground, the stems leaning apart
        tree(X - 0.04, Y, 1.40, 0.56, 'nileacacia', seed=2, sway=-0.38, leaves=0.7)
        tree(X + 0.04, Y + 0.01, 1.75, 0.60, 'nileacacia', seed=3, sway=0.34, leaves=0.62)
    elif v == 2:                    # a shrub, browsed by goats
        tree(X - 0.05, Y, 0.72, 0.42, 'nileacacia', seed=4, sway=-0.12, leaves=0.8)
        tree(X + 0.10, Y - 0.05, 0.58, 0.34, 'nileacacia', seed=5, sway=0.14, leaves=0.8)
    else:                           # on wet ground: tall, in flower
        tree(X, Y, 2.35, 0.95, 'nileacacia', seed=6, sway=-0.12, leaves=0.55)


@model('tree-thorn', 1, 1, variants=3, margin=(1.2, 2.2, 2.6, 0.9), **TREE)
@grown
def tree_thorn():
    """Sidder, Christ's thorn: thick tangled crown, light grey bark, whitish twigs that hang."""
    v = variant()
    c = _chance('tree-sidder')
    parts = (((X, Y, 1.10, 0.60, 0.08),), ((X - 0.12, Y - 0.02, 0.85, 0.44, -0.10), (X + 0.16, Y + 0.02, 0.62, 0.40, 0.10)), ((X, Y, 1.65, 0.78, -0.10),))[v]
    for i, (x, y, h, r, sway) in enumerate(parts):
        tree(x, y, h, r, 'tree-sidder', seed=v * 5 + i, sway=sway, leaves=0.85)
        n = int(130 * r / 0.6)
        a = c.uniform(0, math.tau, n)
        q = r * c.uniform(0.80, 1.06, n)
        foot = np.stack([x + sway + q * np.cos(a), y + q * np.sin(a), h * c.uniform(0.42, 0.66, n)], axis=1)
        out = np.stack([np.cos(a), np.sin(a), np.full(n, -1.5)], axis=1)
        tip = foot + _unit(out) * c.uniform(0.08, 0.16, n)[:, None]
        stems(foot, tip, 0.0022, 'tree-twigpale', bow=np.stack([np.cos(a), np.sin(a), 0 * a], axis=1) * 0.02)
        k = np.repeat(np.arange(n), 5)
        p = foot[k] + (tip - foot)[k] * c.random(n * 5)[:, None]
        d = _unit(c.normal(0, 1, (n * 5, 3)))
        blades(p, p + d * 0.018, _unit(np.cross(d, (0.1, 0.2, 1.0))), 0.011, 'tree-sidder')


def _hillock(x, y, r, h, tail, salt):
    """Sand that a bush has caught. The wind comes from the north: the drift is round on that side and trails off behind
    the bush in a low tongue. It grows thinner on every side, so that no line parts it from the ground."""
    if not stage.wanted():
        return
    nx, ny = 110, 130
    gx, gy = np.meshgrid(np.linspace(x - 2.0 * r, x + 2.0 * r, nx), np.linspace(y - 1.9 * r, y + 1.3 * tail, ny))
    gone = np.clip((gy - y) / tail, 0, 1)
    sway = 0.20 * swell(gx, gy, 0.75, salt) + 0.10 * swell(gx, gy, 0.3, salt + 1) + 0.05 * swell(gx, gy, 0.13, salt + 2)
    dome = np.hypot((gx - x) / r, (gy - y) / (0.92 * r))
    # The tongue: a ridge that wanders, broad at the bush and hardly narrower at its end, where it is thin instead.
    ridge = x + 0.20 * r * np.sin(gone * 2.6 + salt)
    aside = np.abs(gx - ridge) / (r * (0.80 - 0.22 * gone))
    long_ = np.hypot(aside, np.clip((gy - y) / tail, 0, None) ** 1.5)
    long_ = np.where(gy > y, long_, 9.0)
    near = np.minimum(dome, long_)
    near = near - 0.09 * np.exp(-((dome - long_) / 0.22) ** 2)
    body = np.clip(1 - near + sway * 0.6, 0, 1)
    gz = h * ramp(body, 0.04, 0.75) * (1 - 0.72 * gone) + 0.001
    gz = gz + 0.0020 * ramp(body, 0.12, 0.4) * np.sin((gy + 0.06 * swell(gx, gy, 0.5, salt + 4)) * math.tau / 0.08)
    q = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
    faces = np.stack([q, q + nx, q + nx + 1, q + 1], axis=1)
    share = (ramp(body, 0.0, 0.46) * (1 - 0.45 * gone)).ravel()
    faces = faces[share[faces].max(axis=1) > 0.02]
    if stage.now.flip is not None:
        faces = faces[:, ::-1]
    o = cloud(np.stack([gx, gy, gz], axis=-1).reshape(-1, 3), faces, faded(M('tree-drift'), gently=True), smooth=True, name='drift')
    o.data.attributes.new('share', 'FLOAT', 'POINT').data.foreach_set('value', share.astype(np.float32))
    # Its slopes are gentler than the sun stands high, so it throws no shadow; the thin rim must not darken the ground.
    o.visible_shadow = o.visible_diffuse = False


@model('tree-hillock', 1, 1, variants=2, margin=(1.1, 1.9, 2.4, 1.3), **TREE)
@grown
def tree_hillock():
    """A tamarisk on the hillock of sand that it has caught: one to four metres high in life, the lower ones here. The
    sand buries the stems, so the bush comes out of the whole top of the mound and not out of one point."""
    if variant() == 0:
        _hillock(X, Y, 0.60, 0.24, 0.90, 5)
        tree(X - 0.05, Y - 0.10, 0.74, 0.40, 'tamarisk', seed=2)
        tree(X - 0.20, Y + 0.06, 0.52, 0.26, 'tamarisk', seed=5)
        tree(X + 0.20, Y + 0.02, 0.60, 0.28, 'tamarisk', seed=7)
    else:
        _hillock(X, Y - 0.02, 0.74, 0.33, 1.05, 15)
        tree(X - 0.22, Y - 0.10, 0.82, 0.38, 'tamarisk', seed=3)
        tree(X + 0.20, Y - 0.16, 0.90, 0.40, 'tamarisk', seed=6)
        tree(X - 0.02, Y + 0.14, 0.66, 0.30, 'tamarisk', seed=8)
        tree(X + 0.36, Y + 0.08, 0.56, 0.24, 'tamarisk', seed=9)


@model('tree-tamarisk', 1, 1, variants=2, margin=(1.1, 1.9, 2.4, 0.9), **TREE)
@grown
def tree_tamarisk():
    v = variant()
    c = _chance('tamarisk')
    if v == 0:                      # a bush of many stems
        tree(X, Y, 0.72, 0.46, 'tamarisk', seed=1)
    else:                           # a small tree in flower
        tree(X - 0.03, Y, 1.35, 0.52, 'tamarisk', seed=4, sway=0.10)
        tree(X + 0.03, Y, 0.90, 0.40, 'tamarisk', seed=5, sway=-0.16)
        n = 420
        a, u = c.uniform(0, math.tau, n), c.uniform(0.0, 1.0, n)
        r = 0.46 * np.sqrt(1 - 0.75 * u ** 2)
        p = np.stack([X + 0.07 + r * np.cos(a), Y + r * np.sin(a), 0.72 + 0.56 * u], axis=1) + c.normal(0, 0.04, (n, 3))
        d = _unit(np.stack([np.cos(a), np.sin(a), np.full(n, 0.7)], axis=1) + c.normal(0, 0.4, (n, 3)))
        blades(p, p + d * 0.05, _unit(np.cross(d, c.normal(0, 1, (n, 3)))), 0.012, 'tree-pinkbrush')


@model('tree-willow', 1, 1, variants=3, margin=(1.2, 2.2, 2.8, 0.9), **TREE)
@grown
def tree_willow():
    v = variant()
    if v == 2:                      # several stems from an old stool
        tree(X - 0.07, Y, 1.05, 0.46, 'bankwillow', seed=7, sway=-0.24, leaves=0.7)
        tree(X + 0.06, Y - 0.02, 1.30, 0.50, 'bankwillow', seed=8, sway=0.26, leaves=0.65)
    else:
        tree(X, Y, (1.45, 1.05)[v], (0.66, 0.50)[v], 'bankwillow', seed=v, sway=(0.30, -0.26)[v], leaves=0.66)


@model('tree-persea', 1, 1, variants=3, margin=(1.2, 2.5, 3.0, 0.9), **TREE)
@grown
def tree_persea():
    v = variant()
    tree(X, Y, (1.65, 1.25, 2.05)[v], (0.62, 0.54, 0.74)[v], 'perseatree', seed=v + 2, sway=(0.03, -0.05, 0.06)[v])


@model('tree-dead', 1, 1, variants=3, margin=(1.0, 2.2, 2.6, 0.9), **TREE)
@grown
def tree_dead():
    """Two bare acacias and the trunk of a palm whose heart has died."""
    v = variant()
    c = _chance('dead')
    if v == 2:
        palm(X, Y, 1.55, 0.6, fronds=0, fruit=False, lean=0.20, skirt=0, seed=6)
        _hanging(_crown(X, Y, 1.55, 0.20, 6), 9, 0.55, 6, low=(-88, -50))
        return
    bones = []

    def limb(p, d, length, r, left):
        q = p + d * length
        mid = (p + q) / 2 + c.normal(0, 0.055 * length, 3)
        bones.extend([(p, mid, r, r * 0.84), (mid, q, r * 0.84, r * 0.66)])
        if left and r > 0.004:
            for k in range(2 if left < 3 else 3):
                t = k * GOLDEN + c.uniform(0, math.tau)
                part = _unit(d * c.uniform(0.7, 1.1) + 0.75 * np.array([math.cos(t), math.sin(t), c.uniform(-0.1, 0.5)]))
                limb(q if k else mid + (q - mid) * 0.7, part, length * c.uniform(0.62, 0.86), r * (0.62 if k else 0.5), left - 1)
    foot = np.array([X, Y, -0.02])
    if v == 0:
        limb(foot, _unit(np.array([0.10, 0.02, 1.0])), 0.46, 0.046, 4)
    else:                           # forked at the ground; one stem has come down
        limb(foot, _unit(np.array([-0.42, -0.1, 1.0])), 0.42, 0.036, 3)
        limb(foot, _unit(np.array([0.30, 0.0, 1.0])), 0.20, 0.036, 0)
        bones.extend([((X + 0.09, Y + 0.02, 0.05), (X + 0.44, Y - 0.10, 0.03), 0.032, 0.022), ((X + 0.44, Y - 0.10, 0.03), (X + 0.78, Y - 0.10, 0.05), 0.022, 0.010),
                      ((X + 0.40, Y - 0.09, 0.03), (X + 0.62, Y - 0.30, 0.10), 0.015, 0.006), ((X + 0.52, Y - 0.10, 0.04), (X + 0.70, Y + 0.05, 0.13), 0.012, 0.005)])
    skin([(np.array(a), np.array(b), r1, r2) for a, b, r1, r2 in bones], 'tree-deadwood', cell=0.0075, soft=0.008, name='trunk')


# ---------------------------------------------------------------- waterside plants

@model('plant-papyrus', 1, 1, variants=3, margin=(0.5, 1.2, 1.4, 0.5), **TREE)
@grown
def plant_papyrus():
    v = variant()
    c = _chance('stand')
    spots = (((0.30, 0.62, 46, 0.86, 0.26), (0.64, 0.58, 54, 1.02, 0.28), (0.52, 0.80, 40, 0.78, 0.30)),
             ((0.34, 0.68, 60, 0.94, 0.30), (0.72, 0.76, 26, 0.66, 0.20)),
             ((0.24, 0.80, 26, 0.70, 0.20), (0.58, 0.54, 60, 1.05, 0.30), (0.74, 0.78, 38, 0.86, 0.24)))[v]
    for i, (x, y, n, h, r) in enumerate(spots):
        papyrus_clump(x, y, n, h, r, seed=i, m='tree-papyrus', mop='tree-papyrusmop')
        k = n // 3                  # closed brown buds lower down, and dead stems, some of them snapped
        a, q = c.uniform(0, math.tau, k), r * np.sqrt(c.random(k))
        foot = np.stack([x + q * np.cos(a) * 0.85, y + q * np.sin(a) * 0.6, 0 * a], axis=1)
        top = foot + np.stack([c.normal(0, 0.05, k), c.normal(0, 0.05, k), h * c.uniform(0.4, 0.85, k)], axis=1)
        half = k * 2 // 3
        stems(foot[:half], top[:half], 0.0048, 'tree-papyrus')
        for turn in (0.0, 1.5):
            blades(top[:half] - (0, 0, 0.01), top[:half] + (0, 0, 0.075), np.tile([math.cos(turn), math.sin(turn), 0], (half, 1)), 0.020, 'plume', fold=0.1)
        stems(foot[half:], top[half:], 0.0046, 'thatch')
        lean = _unit(c.normal(0, 1, (k - half, 3)) * (1, 1, 0.2) - (0, 0, 0.5))
        stems(top[half:], top[half:] + lean * 0.22, 0.004, 'thatch')


def _foot(x, y, rx, ry, bend, seed):
    """The dark ground of a stand: no light comes down between the stems, and what falls stays lying. It runs out softly."""
    c = _chance(f'reedfoot{seed}{x:.2f}')
    u, v = np.meshgrid(np.linspace(-1.35, 1.35, 60), np.linspace(-1.6, 1.6, 34))
    rough = sum(c.uniform(0.5, 1) * np.sin(u * k * c.uniform(0.8, 1.2) + v * k * c.uniform(-0.6, 0.6) + c.uniform(0, 6)) for k in (3, 5, 9, 14)) * 0.05
    share = np.clip((1.02 - (np.abs(u) ** 2.4 + np.abs(v) ** 2.6) ** 0.42 + rough) / 0.42, 0, 1)
    gx, gy = x + rx * u, y + ry * v + bend(u)
    n = u.shape[1]
    q = (np.arange(u.shape[0] - 1)[:, None] * n + np.arange(n - 1)[None]).ravel()
    faces = np.stack([q, q + n, q + n + 1, q + 1], axis=1)
    faces = faces[share.ravel()[faces].max(axis=1) > 0.02]
    if stage.now.flip is not None:
        faces = faces[:, ::-1]
    o = cloud(np.stack([gx, gy, np.full_like(gx, 0.001)], axis=-1).reshape(-1, 3), faces, faded(M('tree-reedfoot'), gently=True), smooth=True, name='reedfoot')
    if o is not None:
        o.data.attributes.new('share', 'FLOAT', 'POINT').data.foreach_set('value', share.ravel().astype(np.float32))
        o.visible_shadow = False


def _reeds(spots, lean=(0.05, 0.05), leaf=(0.055, 0.105), wide=0.0090, plume=0.62, seed=0):
    """Pieces of a reed bed (x, y, rx, ry, number, height): a closed wall of straight stems on a dark foot. It has no
    straight front and no square corners: towards its ends it bends, thins out and grows lower. Low down stand last year's
    stems and dead leaves, higher up the leaves rise off the stems; the wind has turned them all to one side, and to the
    same side the plumes hang over."""
    c = _chance(f'reeds{seed}')
    for i, (x, y, rx, ry, n, h) in enumerate(spots):
        turn = 1.9 * seed + 2.3 * i

        def bend(u, ry=ry, turn=turn):
            return ry * (0.42 * np.sin(u * 2.4 + turn) + 0.20 * np.sin(u * 6.1 + 2 * turn))

        _foot(x, y, rx, ry, bend, f'{seed}{i}')
        u, v = c.uniform(-1.12, 1.12, n * 4), c.uniform(-1, 1, n * 4)
        k = np.flatnonzero(np.abs(u) ** 2.6 + np.abs(v) ** 3 < c.uniform(0.30, 1.22, n * 4))[:n]     # a strip with frayed ends, not a round tuft
        u, v, n = u[k], v[k], len(k)
        foot = np.stack([x + rx * u, y + ry * v + bend(u), 0 * u], axis=1)
        wave = 0.07 * np.sin(u * 4.3 + turn) + 0.04 * np.sin(u * 11.3 + 2 * turn)
        ends = np.clip((np.abs(u) - 0.42) / 0.6, 0, 1.2) ** 1.3
        tall = h * (c.uniform(0.84, 1.05, n) + wave) * (1 - ends * c.uniform(0.30, 0.62, n))
        top = foot + np.stack([(c.normal(lean[0], 0.016, n) + 0.10 * u * ends) * tall, c.normal(lean[1], 0.016, n) * tall, tall], axis=1)
        stems(foot, foot + (top - foot) * 0.45, 0.0042, 'tree-reedold', taper=0.9)
        stems(foot + (top - foot) * 0.40, top, 0.0040, 'tree-reedblade', taper=0.6)
        # The foot: dead leaves and broken stems that nobody has cleared, closed as thatch.
        per = 5
        base = np.repeat(foot, per, axis=0) + c.normal(0, 1, (n * per, 3)) * (0.016, 0.012, 0)
        long = c.uniform(0.07, 0.24, n * per)[:, None] * np.repeat(tall / h, per)[:, None]
        d = _unit(np.stack([c.normal(0.10, 0.22, n * per), c.normal(0.06, 0.16, n * per), np.ones(n * per)], axis=1))
        a = c.uniform(0, math.pi, n * per)
        blades(base, base + d * long, np.stack([np.cos(a), np.sin(a), 0 * a], axis=1), 0.0100, 'tree-reedold')
        # The leaves: they leave the stem steeply and rise.
        per = 10
        t = np.tile(np.linspace(0.34, 0.99, per), n)[:, None] + c.normal(0, 0.03, (n * per, 1))
        p = np.repeat(foot, per, axis=0) + np.repeat(top - foot, per, axis=0) * t
        a = c.normal(0.55, 0.55, n * per)                       # to the east and a little south
        d = _unit(np.stack([np.cos(a), np.sin(a), c.uniform(0.75, 2.1, n * per)], axis=1))
        long = c.uniform(*leaf, n * per)[:, None]
        blades(p, p + d * long, _unit(np.cross(d, (0.0, 0.1, 1.0))), wide, 'tree-reedblade')
        k = c.random(n) < plume
        for _ in range(7):
            tip = top[k] + c.normal(0, 0.010, top[k].shape) + (0.030, 0.012, 0.050)
            blades(top[k] - (0, 0, 0.010), tip, _unit(c.normal(0, 1, top[k].shape)), 0.013, 'tree-reedplume')


def _mace(x, y, rx, ry, n, h, seed=0):
    """Reed mace: narrow upright leaves from the ground, brown heads like sausages on straight stalks."""
    c = _chance(f'mace{seed}')
    _foot(x, y, rx * 0.95, ry * 0.95, lambda u: 0 * u, f'mace{seed}')
    k = n * 7
    a, q = c.uniform(0, math.tau, k), np.sqrt(c.random(k))
    foot = np.stack([x + rx * q * np.cos(a), y + ry * q * np.sin(a), 0 * a], axis=1)
    low = 1 - 0.38 * q ** 3                                  # lower towards the rim, and leaning out of the crowd
    top = foot + np.stack([c.normal(0.02, 0.05, k) + 0.09 * q ** 3 * np.cos(a), c.normal(0.05, 0.05, k), h * low * c.uniform(0.7, 1.05, k)], axis=1)
    t = c.uniform(0, math.tau, k)
    blades(foot, top, np.stack([np.cos(t), np.sin(t), 0 * t], axis=1), 0.0105, 'tree-reedleaf', fold=0.1)
    a, q = c.uniform(0, math.tau, n), np.sqrt(c.random(n))
    foot = np.stack([x + rx * q * np.cos(a), y + ry * q * np.sin(a), 0 * a], axis=1)
    top = foot + np.stack([c.normal(0.01, 0.03, n) + 0.07 * q ** 3 * np.cos(a), c.normal(0.03, 0.03, n), h * (1 - 0.30 * q ** 3) * c.uniform(0.85, 1.05, n)], axis=1)
    stems(foot, top, 0.0030, 'tree-reedleaf')
    d = _unit(top - foot)
    stems(top - d * 0.02, top + d * 0.045, 0.0085, 'tree-mace', taper=0.9)
    stems(top + d * 0.045, top + d * 0.085, 0.0025, 'plume')


@model('plant-reed', 1, 1, variants=3, margin=(0.5, 1.1, 1.2, 0.5), **TREE)
@grown
def plant_reed():
    """Pieces of a bed, laid side by side by the game into a closed wall; in winter it turns them to straw (scene/wet.ts)."""
    v = variant()
    if v == 0:
        _reeds([(0.50, 0.66, 0.60, 0.21, 270, 0.76)])
    elif v == 1:                    # reed mace stands among the reeds in clumps of its own
        _mace(0.64, 0.64, 0.42, 0.18, 54, 0.74)
        _reeds([(0.14, 0.70, 0.27, 0.17, 115, 0.66)], seed=1)
    else:
        _reeds([(0.26, 0.62, 0.38, 0.18, 155, 0.66), (0.78, 0.72, 0.34, 0.17, 145, 0.80)], seed=2)


@model('plant-lotus', 1, 1, variants=3, margin=(0.3, 0.4, 0.4, 0.3), **TREE)
@grown
def plant_lotus():
    """Pads flat on the water, a broken skin; few flowers. White lotus in the first look, blue in the second, both in the third."""
    _lilies(variant())


@model('plant-lotusLeaves', 1, 1, variants=3, margin=(0.3, 0.4, 0.4, 0.3), **TREE)
@grown
def plant_lotus_leaves():
    """The same patches, leaf for leaf, from the end of autumn until the next summer, when lilies have no flowers."""
    _lilies(variant(), flowers=False)


def _lilies(v, flowers=True):
    c = _chance('lotus')
    plants_ = (((0.30, 0.52), (0.52, 0.70), (0.66, 0.44), (0.24, 0.82)), ((0.62, 0.60), (0.80, 0.78), (0.42, 0.78)), ((0.36, 0.42), (0.62, 0.80), (0.20, 0.62), (0.76, 0.52), (0.44, 0.66)))[v]
    pads = []
    for i, (x, y) in enumerate(plants_):
        for _ in range(c.integers(13, 24)):
            a, q = c.uniform(0, math.tau), 0.15 * math.sqrt(c.random())
            r = c.uniform(0.016, 0.036)
            px, py = x + q * math.cos(a), y + q * math.sin(a)
            if any(math.hypot(px - ox, py - oy) < (r + o) * 0.86 for ox, oy, o in pads):
                continue
            pads.append((px, py, r))
            t0 = c.uniform(0, math.tau)
            rim = [(px, py, 0.006)] + [(px + r * math.cos(t0 + 0.16 + 5.96 * k / 13), py + r * math.sin(t0 + 0.16 + 5.96 * k / 13), 0.004 + 0.005 * c.random() ** 3) for k in range(14)]
            mesh(rim, [(0, k, k + 1) for k in range(1, 14)], 'tree-padred' if c.random() < 0.18 else 'tree-pad', name='tree-pad')
        for _ in range(c.integers(1, 4)):
            a = c.uniform(0, math.tau)
            blue = v == 1 or (v == 2 and i % 2)
            fx, fy, fz = x + 0.10 * math.cos(a), y + 0.10 * math.sin(a), c.uniform(0.02, 0.045) if blue else 0.012
            if not flowers:
                continue
            stems([(fx, fy, 0)], [(fx, fy, fz)], 0.003, 'tree-pad')
            for ring, (n, rise, long) in enumerate(((8, 0.45, 0.036), (7, 1.0, 0.030))):
                t = np.arange(n) * math.tau / n + ring * 0.4
                rise += 0.35 if blue else 0
                d = np.stack([np.cos(t) * math.cos(rise), np.sin(t) * math.cos(rise), np.full(n, math.sin(rise))], axis=1)
                foot = np.tile([fx, fy, fz], (n, 1))
                blades(foot, foot + d * long, np.stack([-np.sin(t), np.cos(t), 0 * t], axis=1), 0.011 if blue else 0.015, 'tree-petalblue' if blue else 'tree-petal', fold=0.2)
            ball(fx, fy, fz + 0.010, 0.006, 'yellow', n=8)


# ---------------------------------------------------------------- dry ground

def _tuft(x, y, r, h, n, seed=0, dry=0.5):
    """A tussock of halfa: stiff sharp leaves, the old ones straw, bent over by the wind from the north."""
    c = _chance(f'tuft{x:.2f}{y:.2f}{seed}')
    a, q = c.uniform(0, math.tau, n), np.sqrt(c.random(n))
    foot = np.stack([x + r * 0.42 * q * np.cos(a), y + r * 0.32 * q * np.sin(a), 0 * a], axis=1)
    out = (0.25 + 0.75 * q) * r * c.uniform(0.6, 1.25, n)
    mid = foot + np.stack([out * 0.42 * np.cos(a), out * 0.42 * np.sin(a), h * c.uniform(0.45, 0.75, n)], axis=1)
    tip = foot + np.stack([out * np.cos(a) + 0.02, out * np.sin(a) * 0.9 + 0.035, h * c.uniform(0.35, 1.05, n) * (1.05 - 0.45 * q)], axis=1)
    side = np.stack([-np.sin(a), np.cos(a), 0 * a], axis=1)
    old = c.random(n) < dry
    for m, k in (('tree-halfadry', old), ('tree-halfa', ~old)):
        blades(foot[k], mid[k] + (mid - foot)[k] * 0.25, side[k], 0.0052, m)
        blades(mid[k], tip[k], side[k], 0.0042, m)


@model('plant-grass', 1, 1, variants=4, margin=(0.3, 0.5, 0.6, 0.3), **TREE)
@grown
def plant_grass():
    v = variant()
    sets = (((0.32, 0.70, 0.13, 0.17, 0.35), (0.52, 0.80, 0.11, 0.13, 0.5), (0.68, 0.62, 0.09, 0.11, 0.5), (0.42, 0.56, 0.06, 0.08, 0.7)),
            ((0.58, 0.74, 0.16, 0.20, 0.55), (0.30, 0.84, 0.07, 0.09, 0.7)),
            ((0.22, 0.60, 0.08, 0.10, 0.8), (0.38, 0.78, 0.10, 0.12, 0.85), (0.56, 0.66, 0.12, 0.15, 0.75), (0.78, 0.82, 0.08, 0.09, 0.9), (0.70, 0.52, 0.06, 0.07, 0.9)),
            ((0.36, 0.82, 0.12, 0.15, 0.25), (0.62, 0.86, 0.09, 0.12, 0.3), (0.48, 0.66, 0.10, 0.14, 0.4)))[v]
    c = _chance('blades')
    for i, (x, y, r, h, dry) in enumerate(sets):
        _tuft(x, y, r, h, int(1500 * r), i, dry)
    for _ in range(9):              # seedlings and creeping shoots between the tussocks
        _tuft(c.uniform(0.12, 0.88), c.uniform(0.48, 0.93), 0.028, 0.035, 14, 7, 0.6)


@model('plant-scrub', 1, 1, variants=3, margin=(0.3, 0.6, 0.8, 0.3), **TREE)
@grown
def plant_scrub():
    """Low bushes of the desert's edge: more twig than leaf, grey with dust, one of them dead."""
    v = variant()
    c = _chance('scrub')
    sets = (((0.42, 0.74, 0.19, 0.22, 1.0), (0.72, 0.84, 0.10, 0.11, 0.5)), ((0.30, 0.80, 0.13, 0.15, 0.8), (0.60, 0.68, 0.15, 0.17, 0.15), (0.80, 0.88, 0.07, 0.08, 1.0)), ((0.54, 0.76, 0.22, 0.17, 0.7), (0.24, 0.66, 0.08, 0.09, 0.9)))[v]
    for x, y, r, h, leafy in sets:
        n = int(420 * r)
        a, u = c.uniform(0, math.tau, n), c.uniform(0.15, 1.0, n)
        foot = np.tile([x, y, 0.0], (n, 1)) + c.normal(0, r * 0.08, (n, 3)) * (1, 1, 0)
        top = foot + np.stack([r * np.sqrt(1 - u * u * 0.85) * np.cos(a), r * np.sqrt(1 - u * u * 0.85) * np.sin(a), h * u], axis=1) * c.uniform(0.75, 1.05, n)[:, None]
        stems(foot, top, 0.0036, 'tree-deadwood', bow=c.normal(0, 0.012, (n, 3)))
        k = np.repeat(np.arange(n), 5)
        p = foot[k] + (top - foot)[k] * c.uniform(0.5, 0.95, n * 5)[:, None]
        q = p + _unit(c.normal(0, 0.8, (n * 5, 3)) + (0, 0, 0.6)) * c.uniform(0.03, 0.055, n * 5)[:, None]
        stems(p, q, 0.0018, 'tree-deadwood')
        if leafy > 0.2:
            j = np.repeat(np.arange(n * 5), int(16 * leafy))
            f = p[j] + (q - p)[j] * c.uniform(0.2, 1.1, len(j))[:, None] + c.normal(0, 0.006, (len(j), 3))
            d = _unit(c.normal(0, 1, (len(j), 3)) + (0, 0, 0.5))
            tone = c.random(len(j)) < 0.6
            for m, w in (('tree-dustleaf', tone), ('tree-dustleafdry', ~tone)):
                blades(f[w], f[w] + d[w] * 0.015, _unit(np.cross(d, c.normal(0, 1, (len(j), 3))))[w], 0.0065, m)
    _tuft(0.14 + 0.2 * v, 0.90, 0.05, 0.06, 40, 3, 0.95)


@model('plant-stones', 1, 1, variants=3, margin=(0.2, 0.3, 0.4, 0.2), **TREE)
@grown
def plant_stones():
    """Gravel of the low desert: flints with a brown to black skin, white quartz pebbles, lumps of the hill's rock."""
    v = variant()
    c = rng('stones')
    big = ((0.42, 0.66, 0.085), (0.58, 0.74, 0.055), (0.30, 0.80, 0.04)), ((0.66, 0.62, 0.06), (0.24, 0.72, 0.045)), ((0.34, 0.80, 0.07), (0.46, 0.72, 0.10), (0.62, 0.84, 0.05), (0.72, 0.66, 0.035))
    for i, (x, y, r) in enumerate(big[v]):
        ball(x, y, r * 0.30, r, 'rock' if i % 3 else 'limerough', rx=r * c.uniform(0.9, 1.35), ry=r * c.uniform(0.7, 0.95), rz=r * c.uniform(0.55, 0.75), n=12, rough=0.20, seed=i + v)
    for i in range(70):
        a, q = c.uniform(0, math.tau), 0.42 * c.random() ** 0.7
        x, y = 0.5 + q * math.cos(a), 0.70 + q * 0.62 * math.sin(a)
        r = c.choice((0.006, 0.008, 0.008, 0.011, 0.015, 0.021))
        m = c.choice(('tree-flint', 'tree-flint', 'rock', 'rock', 'rock', 'limerough', 'tree-quartz'))
        ball(x, y, r * 0.4, r, m, rx=r * c.uniform(0.9, 1.4), ry=r, rz=r * 0.7, n=7, rough=0.22, seed=i)
