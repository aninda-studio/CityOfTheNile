# SPDX-License-Identifier: GPL-3.0-or-later
"""Trees, palms, reeds: grown leaf by leaf, thousands of small blades in one object each.

Sizes are those of the living plants at 4.6 m a tile. A leaf is a folded blade, so that the light plays on
it; leaves let a little light through (`through` in the materials).
"""
import math

import numpy as np

from . import stage
from .flesh import cloud, skin

__all__ = ['palm', 'tree', 'bush', 'papyrus_clump', 'reed_bed', 'grass', 'climber']

GOLDEN = math.radians(137.507)


def _chance(name):
    return np.random.default_rng(stage.rng(name).getrandbits(32))


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def blades(foot, tip, side, wide, m, fold=0.25, name='leaves'):
    """Leaves as folded lozenges: from `foot` to `tip`, half as wide as `wide` to each `side`."""
    foot, tip, side = np.asarray(foot, float), np.asarray(tip, float), np.asarray(side, float)
    n = len(foot)
    if not n:
        return None
    wide = np.broadcast_to(np.asarray(wide, float), (n,))[:, None]
    along = tip - foot
    up = _unit(np.cross(side, along))
    mid = foot + along * 0.45
    left, right = mid + side * wide * 0.5 + up * wide * fold, mid - side * wide * 0.5 + up * wide * fold
    points = np.stack([foot, left, tip, right], axis=1).reshape(-1, 3)
    k = np.arange(n)[:, None] * 4
    faces = np.concatenate([k + (0, 1, 2), k + (0, 2, 3)])
    return cloud(points, faces, m, name=name)


def stems(foot, top, r, m, taper=0.5, bow=None, name='stems'):
    """Thin upright stems, three-sided, in one object. `bow`: sideways push of their middles (n, 3)."""
    foot, top = np.asarray(foot, float), np.asarray(top, float)
    n = len(foot)
    if not n:
        return None
    r = np.broadcast_to(np.asarray(r, float), (n,))[:, None]
    mid = (foot + top) / 2 + (0 if bow is None else np.asarray(bow, float))
    along = _unit(top - foot)
    a = _unit(np.cross(along, np.array([0.31, 0.95, 0.05])))
    b = np.cross(along, a)
    rings = []
    for p, k in ((foot, 1.0), (mid, (1 + taper) / 2), (top, taper)):
        for t in (0, 2.0944, 4.1888):
            rings.append(p + (a * math.cos(t) + b * math.sin(t)) * r * k)
    points = np.stack(rings, axis=1).reshape(-1, 3)
    k = np.arange(n)[:, None] * 9
    faces = [k + (i * 3 + j, i * 3 + (j + 1) % 3, i * 3 + (j + 1) % 3 + 3, i * 3 + j + 3) for i in (0, 1) for j in range(3)]
    return cloud(points, np.concatenate(faces), m, name=name, smooth=True)


# ---------------------------------------------------------------- palms

def palm(x, y, h=1.35, spread=0.70, fronds=46, fruit=True, lean=0.10, seed=0, dead=False, sway=0.0, r=0.036, skirt=0.5):
    """A date palm. h: height of the trunk (1.35 tiles are 6 m); spread: length of a frond (3 m and more);
    skirt: how many of the dead fronds still hang under the crown, 0 (pruned) to 1. `sway` bends it east."""
    if not stage.wanted():
        return
    c = _chance(f'palm{x:.2f}{y:.2f}{seed}')
    a = c.uniform(0, math.tau)
    t = np.linspace(0, 1, 27)
    way = lean * (0.35 * t + 0.65 * t ** 2)
    trunk = np.stack([x + way * math.cos(a) + sway * t ** 2 * 0.5, y + way * math.sin(a), h * t], axis=1)
    thick = r * (1.0 - 0.18 * t + 0.5 * np.exp(-t * 14)) * np.where(np.arange(27) % 2, 1.05, 0.96)
    n = 11
    turn = np.arange(n) * math.tau / n
    ring = trunk[:, None, :] + thick[:, None, None] * np.stack([np.cos(turn), np.sin(turn), np.zeros(n)], axis=1)[None]
    k = np.arange(26)[:, None] * n + np.arange(n)[None]
    j = np.arange(26)[:, None] * n + (np.arange(n)[None] + 1) % n
    cloud(ring.reshape(-1, 3), np.stack([k, j, j + n, k + n], axis=-1).reshape(-1, 4), 'trunk', smooth=True, name='trunk')
    # stumps of cut fronds, in the spiral in which the fronds grew
    m = int(95 * h)
    i = np.arange(m)
    at = 1 - (i / m) ** 0.8 * 0.93
    centre = np.stack([np.interp(at, t, trunk[:, q]) for q in range(3)], axis=1)
    out = np.stack([np.cos(i * GOLDEN), np.sin(i * GOLDEN), np.zeros(m)], axis=1)
    side = np.stack([-out[:, 1], out[:, 0], out[:, 2]], axis=1)
    rr = np.interp(at, t, thick)[:, None]
    size = np.interp(at, [0, 0.6, 1], [0.35, 0.7, 1.25])
    blades(centre + out * rr * 0.75 - (0, 0, 0.022), centre + out * (rr + 0.016 * size[:, None]) + np.array([0, 0, 0.024]) * size[:, None], side, 0.030 * size, 'trunk', fold=0.3, name='stumps')

    top = trunk[-1]
    skin([(top - (0, 0, 0.07), top + (0, 0, 0.035), r * 1.05, r * 1.25)], 'trunk', cell=0.012, name='heart')
    live, dry = [], []
    for i in range(fronds):
        age = i / fronds                                  # 0 the newest, upright; 1 the oldest, hanging
        rise = math.radians(82 - 118 * age ** 0.85 + c.uniform(-7, 7))
        live.append((i * GOLDEN + c.uniform(-0.1, 0.1), rise, spread * c.uniform(0.86, 1.08) * (0.72 + 0.28 * min(1, age * 4)), age))
    for i in range(int(15 * skirt)):
        dry.append((c.uniform(0, math.tau), math.radians(c.uniform(-86, -68)), spread * c.uniform(0.6, 0.85), 1.0))
    if dead:
        live, dry = [], live
    for group, leaf, rib in ((live, 'palm', 'palmrib'), (dry, 'leafdry', 'leafdry')):
        if not group:
            continue
        foot, tip, across, wide, spines = [], [], [], [], []
        for turn, rise, length, age in group:
            q = np.linspace(0, 1, 13)
            slope = rise - (0.55 + 0.75 * max(0.0, math.cos(rise))) * q ** 1.6 * (1 if leaf == 'palm' else 0.25)
            step = length / 12
            u = np.concatenate([[0], np.cumsum(np.cos(slope[:-1])) * step])
            v = np.concatenate([[0], np.cumsum(np.sin(slope[:-1])) * step])
            bend = c.uniform(-0.12, 0.12) * q ** 2 * length
            ahead, beside = np.array([math.cos(turn), math.sin(turn), 0]), np.array([-math.sin(turn), math.cos(turn), 0])
            spine = top + np.array([0, 0, 0.012]) + u[:, None] * ahead + bend[:, None] * beside + np.stack([sway * q * 0.4, 0 * q, np.maximum(v, 0.03 - top[2] + 0 * v)], axis=1)
            spines.append(spine)
            pairs = 44
            w = np.linspace(0.13, 0.985, pairs)
            base = np.stack([np.interp(w, q, spine[:, k]) for k in range(3)], axis=1)
            dirn = _unit(np.stack([np.interp(w, q, np.gradient(spine[:, k])) for k in range(3)], axis=1))
            upward = _unit(np.cross(dirn, np.broadcast_to(beside, dirn.shape)))
            upward *= np.sign(upward[:, 2:3] + 1e-9)
            for s in (-1, 1):
                size = 0.128 * spread / 0.7 * np.sin(np.pi * np.clip(0.18 + w * 0.80, 0, 1)) ** 0.7 * c.uniform(0.85, 1.12, pairs)
                open_ = np.radians(np.interp(w, [0, 1], [58, 26]) + c.normal(0, 6, pairs))
                lift = 0.38 if leaf == 'palm' else -0.05
                d = dirn * np.cos(open_)[:, None] + (s * beside + upward * lift) * np.sin(open_)[:, None]
                d[:, 2] -= 0.16
                end = base + _unit(d) * size[:, None]
                foot.append(base)
                tip.append(end)
                across.append(_unit(np.cross(d, upward)))
                wide.append(np.full(pairs, 0.0098))
        blades(np.concatenate(foot), np.concatenate(tip), np.concatenate(across), np.concatenate(wide), leaf, name='fronds')
        a_, b_ = np.concatenate([s[:-1] for s in spines]), np.concatenate([s[1:] for s in spines])
        stems(a_, b_, np.tile(np.linspace(0.0085, 0.0025, 12), len(spines)), rib, taper=0.95, name='ribs')
    if fruit and not dead:
        foot, tip, ends = [], [], []
        for i in range(6):
            t0 = i * GOLDEN + 0.5
            for _ in range(26):
                q = t0 + c.normal(0, 0.16)
                reach, drop = c.uniform(0.09, 0.15), c.uniform(0.07, 0.17)
                p = top + (reach * math.cos(q), reach * math.sin(q), -drop)
                foot.append(top + (0.03 * math.cos(q), 0.03 * math.sin(q), 0.0))
                tip.append(p)
                ends += [p + c.normal(0, 0.006, 3) + (0, 0, 0.012 * k) for k in range(5)]
        stems(foot, tip, 0.0016, 'yellow', name='strands')
        ends = np.array(ends)
        blades(ends, ends + (0, 0, -0.011), np.tile([1.0, 0, 0], (len(ends), 1)), 0.009, 'dates', fold=0.6, name='dates')
        blades(ends, ends + (0, 0, -0.011), np.tile([0, 1.0, 0], (len(ends), 1)), 0.009, 'dates', fold=0.6, name='dates')


# ---------------------------------------------------------------- broad-leaved trees

KINDS = {
    # leaf material(s), leaf (length, width), leaves in a clump, clumps, how flat a clump is, height of the fork, share of clumps low at the sides
    'sycamore': dict(leaf=('fig', 'figdark'), size=(0.030, 0.024), count=780, clumps=40, flat=0.74, fork=0.22, bark='barkpale', thick=0.080, dome=0.80, ball=0.31),
    'acacia': dict(leaf=('acacia', 'acaciadry'), size=(0.026, 0.0095), count=900, clumps=30, flat=0.50, fork=0.30, bark='bark', thick=0.040, dome=0.70, ball=0.30),
    'thorn': dict(leaf=('acacia', 'acaciadry'), size=(0.022, 0.008), count=850, clumps=26, flat=0.26, fork=0.50, bark='bark', thick=0.030, dome=0.18, ball=0.30),
    'willow': dict(leaf=('willow', 'leafdry'), size=(0.030, 0.0072), count=900, clumps=30, flat=1.0, fork=0.26, bark='bark', thick=0.045, dome=0.85, ball=0.31),
    'persea': dict(leaf=('figdark', 'fig'), size=(0.024, 0.012), count=950, clumps=30, flat=0.85, fork=0.28, bark='bark', thick=0.042, dome=0.95, ball=0.33),
}


def tree(x, y, h=1.1, r=0.6, kind='sycamore', seed=0, sway=0.0, leaves=1.0):
    """A broad-leaved tree of height h with a crown of radius r. kind: 'sycamore' (sycamore fig: short thick
    trunk, wide dense dome), 'acacia' (Nile acacia: open, fine-leaved), 'thorn' (flat-topped desert acacia),
    'tamarisk' (feathery shrub of many stems), 'willow', 'persea'."""
    if not stage.wanted():
        return
    if kind == 'tamarisk':
        _tamarisk(x, y, h, r, seed, sway, leaves)
        return
    k = KINDS[kind]
    c = _chance(f'tree{x:.2f}{y:.2f}{seed}')
    foot = np.array([x, y, 0.0])
    fork = foot + (c.uniform(-0.04, 0.04) + sway * 0.1, c.uniform(-0.04, 0.04), h * k['fork'])
    thick = k['thick'] * h / 1.1
    bones = [(foot - (0, 0, 0.02), foot + (fork - foot) * 0.45, thick * 1.35, thick * 0.92), (foot + (fork - foot) * 0.45, fork, thick * 0.92, thick * 0.95)]
    if kind == 'sycamore':
        for i in range(5):      # the spreading feet of the trunk
            a = i * math.tau / 5 + c.uniform(-0.3, 0.3)
            bones.append((foot + (0, 0, 0.10), foot + (thick * 2.3 * math.cos(a), thick * 2.3 * math.sin(a), -0.01), thick * 0.5, thick * 0.2))
    # clumps of leaves on a dome, and a bough to each from the fork
    count = k['clumps']
    clumps = []
    for i in range(count):
        q = (i + 0.5) / count
        a = i * GOLDEN + c.uniform(-0.25, 0.25)
        out = math.sqrt(q) * 0.86
        height = h * (k['fork'] + 0.18) + h * (0.82 - k['fork'] - 0.10) * (1 - (1 - math.sqrt(max(0.0, 1 - out ** 2.2))) * k['dome'] / 0.8)
        if k['dome'] >= 0.7 and i % 3 == 2 and out > 0.45:
            height -= h * 0.13
        clumps.append(np.array([x + r * out * math.cos(a) + sway * (0.4 + 0.6 * q), y + r * out * math.sin(a), height + c.uniform(-0.05, 0.05) * h]))
    for i, p in enumerate(clumps):
        if i % 3:
            continue
        mid = fork + (p - fork) * (0.42, 0.42, 0.6) + c.normal(0, 0.03, 3)
        size = thick * c.uniform(0.34, 0.50)
        bones += [(fork, mid, size, size * 0.6), (mid, p, size * 0.58, size * 0.15)]
        for near in sorted(clumps, key=lambda q: float(np.linalg.norm(q - p)))[1:3]:
            bones.append((mid + (p - mid) * 0.4, near, size * 0.36, size * 0.12))
    skin(bones, k['bark'], cell=0.012, soft=0.02, name='trunk')
    ball_r = r * k['ball']
    for tone, share in ((k['leaf'][0], 0.68), (k['leaf'][1], 0.32)):
        n = int(k['count'] * leaves * share * count * (r / 0.6) ** 2)
        which = c.integers(0, count, n)
        u = c.uniform(-0.62, 1, n)
        a = c.uniform(0, math.tau, n)
        s = np.sqrt(1 - u * u)
        d = np.stack([s * np.cos(a), s * np.sin(a), u], axis=1)
        depth = 1 - 0.75 * c.random(n) ** 1.6
        centre = np.array(clumps)[which]
        size = ball_r * (0.78 + 0.44 * ((which * 7919) % 13) / 13) * (1 + 0.16 * np.sin(a * 3 + which) + 0.10 * np.sin(a * 5 + u * 5))
        p = centre + d * (size * depth)[:, None] * (1, 1, k['flat']) + c.normal(0, 0.012, (n, 3))
        face = _unit(d + c.normal(0, 0.55, (n, 3)) + (0, 0, 0.55))
        along = _unit(np.cross(face, c.normal(0, 1, (n, 3))))
        if kind == 'willow':
            along = _unit(along * 0.5 + (0, 0, -1.0))
        side = _unit(np.cross(face, along))
        length = k['size'][0] * c.uniform(0.75, 1.25, n)
        blades(p - along * length[:, None] / 2, p + along * length[:, None] / 2, side, k['size'][1] * c.uniform(0.8, 1.2, n), tone, name='leaves')


def _tamarisk(x, y, h, r, seed, sway, leaves):
    c = _chance(f'tamarisk{x:.2f}{y:.2f}{seed}')
    foot = np.array([x, y, 0.0])
    ends = []
    bones = []
    for i in range(11):
        a = i * GOLDEN + c.uniform(-0.3, 0.3)
        out = r * c.uniform(0.35, 0.8)
        p = foot + (out * math.cos(a) + sway, out * math.sin(a), h * c.uniform(0.62, 0.92))
        mid = foot + (p - foot) * (0.45, 0.45, 0.6)
        bones += [(foot + (0.02 * math.cos(a), 0.02 * math.sin(a), 0), mid, 0.016, 0.010), (mid, p, 0.010, 0.004)]
        ends += [(mid, p)] * 1
    skin(bones, 'bark', cell=0.007, soft=0.008, name='trunk')
    n = int(5200 * leaves * (r / 0.4) ** 2)
    which = c.integers(0, len(ends), n)
    t = c.uniform(0.0, 1.12, n)[:, None]
    a0, b0 = np.array([e[0] for e in ends])[which], np.array([e[1] for e in ends])[which]
    p = a0 + (b0 - a0) * t + c.normal(0, 0.055 * r / 0.4, (n, 3)) * (1, 1, 0.8)
    d = _unit(c.normal(0, 0.6, (n, 3)) + (0, 0, 0.55) + _unit(p - foot) * 0.6)
    length = c.uniform(0.035, 0.075, n)[:, None]
    tone = c.random(n) < 0.72
    for m, pick in (('tamarisk', tone), ('acacia', ~tone)):
        blades(p[pick], (p + d * length + (0, 0, -0.012))[pick], _unit(np.cross(d, c.normal(0, 1, (n, 3))))[pick], 0.0065, m, name='sprays')


def bush(x, y, r=0.1, m='leaf', seed=0, h=None):
    """A low leafy shrub."""
    if not stage.wanted():
        return
    c = _chance(f'bush{x:.2f}{y:.2f}{seed}')
    h = h or r * 1.5
    n = int(700 * (r / 0.1) ** 1.6)
    u, a = c.uniform(-0.1, 1, n), c.uniform(0, math.tau, n)
    s = np.sqrt(1 - u * u)
    lumps = 1 + 0.18 * np.sin(a * 3 + seed) + 0.1 * np.sin(a * 5 + u * 4)
    d = np.stack([s * np.cos(a), s * np.sin(a), u], axis=1)
    p = np.array([x, y, h * 0.12]) + d * (lumps * (1 - 0.5 * c.random(n) ** 2))[:, None] * (r, r, h * 0.86)
    face = _unit(d + c.normal(0, 0.5, (n, 3)) + (0, 0, 0.4))
    along = _unit(np.cross(face, c.normal(0, 1, (n, 3))))
    blades(p - along * 0.011, p + along * 0.011, _unit(np.cross(face, along)), 0.013, m)


def climber(points, m='fig', wide=0.05, seed=0):
    """Leaves along a line of points: a vine on its poles, creepers on a wall."""
    if not stage.wanted():
        return
    c = _chance(f'vine{points[0]}{seed}')
    points = np.asarray(points, float)
    length = float(np.linalg.norm(np.diff(points, axis=0), axis=1).sum())
    n = int(900 * length)
    t = c.uniform(0, len(points) - 1.001, n)
    i = t.astype(int)
    p = points[i] + (points[i + 1] - points[i]) * (t - i)[:, None] + c.normal(0, wide / 2, (n, 3)) * (1, 1, 0.6)
    face = _unit(c.normal(0, 0.6, (n, 3)) + (0, 0, 0.9))
    along = _unit(np.cross(face, c.normal(0, 1, (n, 3))))
    blades(p - along * 0.013, p + along * 0.013, _unit(np.cross(face, along)), 0.024, m)


# ---------------------------------------------------------------- waterside plants

def papyrus_clump(x, y, n=26, h=0.72, spread=0.16, seed=0, m='papyrusgreen', heads=True):
    """Papyrus standing in water or wet ground: leafless three-sided stems 2 to 4 m tall, each with a mop of
    fine rays."""
    if not stage.wanted():
        return
    c = _chance(f'papyrus{x:.2f}{y:.2f}{seed}')
    a, q = c.uniform(0, math.tau, n), spread * np.sqrt(c.random(n))
    foot = np.stack([x + q * np.cos(a) * 0.8, y + q * np.sin(a) * 0.55, np.zeros(n)], axis=1)
    tall = h * c.uniform(0.68, 1.06, n)
    top = foot + np.stack([q * np.cos(a) * 0.75 + c.normal(0, 0.02, n), q * np.sin(a) * 0.6 + c.normal(0, 0.02, n), tall], axis=1)
    bow = c.normal(0, 0.012, (n, 3)) * (1, 1, 0)
    stems(foot, top, 0.0052, m, bow=bow, name='papyrus')
    if heads:
        rays = 54
        base = np.repeat(top, rays, axis=0)
        t, u = c.uniform(0, math.tau, n * rays), c.uniform(-0.15, 1.0, n * rays)
        s = np.sqrt(np.maximum(0, 1 - u * u))
        d = np.stack([s * np.cos(t), s * np.sin(t), u], axis=1)
        length = np.repeat(c.uniform(0.045, 0.075, n), rays) * c.uniform(0.8, 1.1, n * rays)
        mid = base + d * length[:, None] * 0.6
        end = mid + _unit(d + (0, 0, -0.55)) * length[:, None] * 0.45
        flat = _unit(np.cross(d, c.normal(0, 1, (n * rays, 3))))
        blades(base, mid + (mid - base) * 0.12, flat, 0.0034, 'papyrushead')
        blades(mid, end, flat, 0.0032, 'papyrushead')


def reed_bed(x, y, w, d, n=130, h=0.5, seed=0, m='reedgreen', plumes=True):
    """Common reed on a bank: close stems with long pointed leaves and brown plumes."""
    if not stage.wanted():
        return
    c = _chance(f'reedbed{x:.2f}{y:.2f}{seed}')
    foot = np.stack([x + w * c.random(n), y + d * c.random(n), np.zeros(n)], axis=1)
    top = foot + np.stack([c.normal(0.01, 0.035, n), c.normal(0, 0.03, n), h * c.uniform(0.7, 1.1, n)], axis=1)
    stems(foot, top, 0.0036, m, name='reed')
    per = 6
    base, t = np.repeat(foot, per, axis=0), np.tile(np.linspace(0.25, 0.92, per), n)
    head = np.repeat(top, per, axis=0)
    p = base + (head - base) * t[:, None]
    a = c.uniform(0, math.tau, n * per)
    out = np.stack([np.cos(a), np.sin(a), np.full(n * per, 0.55)], axis=1)
    length = c.uniform(0.07, 0.13, n * per)[:, None]
    blades(p, p + _unit(out) * length, np.stack([-np.sin(a), np.cos(a), 0 * a], axis=1), 0.0085, m)
    if plumes:
        k = c.random(n) < 0.55
        tip = top[k]
        for _ in range(3):
            blades(tip - (0, 0, 0.01), tip + c.normal(0, 0.012, tip.shape) + (0.012, 0, 0.05), _unit(c.normal(0, 1, tip.shape)), 0.013, 'plume')


def grass(x, y, r=0.06, h=0.05, n=40, m='reedgreen', seed=0):
    """A tuft of grass."""
    if not stage.wanted():
        return
    c = _chance(f'grass{x:.2f}{y:.2f}{seed}')
    a = c.uniform(0, math.tau, n)
    q = r * 0.35 * np.sqrt(c.random(n))
    foot = np.stack([x + q * np.cos(a), y + q * np.sin(a), 0 * a], axis=1)
    out = c.uniform(0.3, 1.0, n) * r
    tip = foot + np.stack([out * np.cos(a), out * np.sin(a), h * c.uniform(0.5, 1.1, n)], axis=1)
    blades(foot, tip, np.stack([-np.sin(a), np.cos(a), 0 * a], axis=1), 0.007, m)
