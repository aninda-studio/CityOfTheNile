# SPDX-License-Identifier: GPL-3.0-or-later
"""Tombs that rise in steps: the niched brick mastaba of the first kings' time, the later one of stone, and the
tomb cut into a hillside. Evidence: docs/research/visual/religion-works.md."""
import math

import numpy as np

from nile import *
from nile import stage
from nile.weather import field

custom('gypsumfloor', base='#cdbd9d', shade='#b5a17c', light='#ddd1b8', kind='stone', bump=0.3)
custom('sandfill', base='#c9ae7e', shade='#ab8f61', light='#dac396', bump=0.8)
custom('paveslab', base='#d0c09d', shade='#b5a27c', light='#e0d3b6', kind='stone', bump=0.7)
custom('gravel', base='#b59c74', shade='#937a54', light='#cdb793', bump=1.0, grain=22)
custom('chips', base='#d2c19c', shade='#b09b71', light='#e6dabd', bump=1.0, grain=30)
custom('rawbrick', base='#94795a', shade='#765d42', light='#ab8f6d', bricks=(0.068, 0.024, 0.0036, 0.62), bump=0.8)
custom('cliff', base='#c4b18d', shade='#a48f6a', light='#d9caab', bump=1.0, grain=10)
custom('cliffpale', base='#d0c09e', shade='#b3a07b', light='#e2d6bc', bump=0.9, grain=10)
custom('cliffdark', base='#b09a75', shade='#8f7955', light='#c6b18c', bump=1.0, grain=12)
custom('scree', base='#bfa980', shade='#98825c', light='#d6c5a1', bump=1.0, grain=26)
custom('cutface', base='#dccfb2', shade='#c2b18c', light='#ebe2cd', kind='stone', bump=0.55, grain=18)
custom('cutband', base='#cbb78f', shade='#ae976d', light='#dccba9', kind='stone', bump=0.55, grain=18)
custom('rosepaint', base='#b8857a', shade='#9a675d', light='#cda197', kind='paint', bump=0.1, speckle=0.8, grain=30)


def _grow(k, a, b):
    """The share of the work between the points a and b that is done at k, 0 to 1."""
    return min(1.0, max(0.0, (k - a) / (b - a)))


def _wave(X, Y, size, salt=0):
    """Smooth chance over the ground, -1 to 1."""
    p = np.stack([np.ravel(X), np.ravel(Y), np.zeros(np.size(X))], axis=1)
    return field(p, size, 500 + salt).reshape(np.shape(X))


def _sunk(x, y):
    """A finger's width of open ground under something solid: with it the ground hides whatever dips below it, so that
    heaps and slopes run out in a soft line instead of the steps of their net."""
    dig([(x, y), (x + 0.02, y), (x, y + 0.02)])


def _hole(x, y, w, d, deep, m='gravel', ragged=0.02, slope=0.05, ramp=None):
    """A pit with nearly upright sides cut into the desert; `ramp`: (side 'e' or 'w', length) of a way down left standing."""
    pad = 0.12

    def height(X, Y):
        n = _wave(X, Y, 0.16, 3) * ragged
        inside = np.minimum(np.minimum(X - x, x + w - X), np.minimum(Y - y, y + d - Y)) + n
        z = -deep * np.clip(inside / slope, -0.2, 1)
        if ramp:
            along = (x + w - X if ramp[0] == 'e' else X - x) / ramp[1]
            z = np.where(inside > 0, np.maximum(z, -deep * np.clip(along, 0, 1) - 0.004), z)
        lip = np.where(inside > -0.045 - 0.05 * np.abs(_wave(X, Y, 0.13, 6)), 0.007 + _wave(X, Y, 0.07, 5) * 0.004, -0.02)      # trodden edge, ragged
        return np.where(inside < 0, lip, z + _wave(X, Y, 0.09, 4) * 0.012 * (inside > 0.03))
    with stage.paving():
        dig([(x - 0.016, y - 0.016), (x + w + 0.016, y - 0.016), (x + w + 0.016, y + d + 0.016), (x - 0.016, y + d + 0.016)])
        terrain(x - pad, y - pad, w + 2 * pad, d + 2 * pad, height, m, cell=0.018, pit=True)


def _spoil(x, y, r, h, m='gravel', seed=1, squash=0.7, lumps=9):
    """Upcast beside a pit, with the bigger lumps that rolled to its foot."""
    def cone(X, Y):
        t = np.hypot(X - x, (Y - y) / squash) / r + 0.16 * _wave(X, Y, 0.24, 70 + seed) + 0.05 * _wave(X, Y, 0.07, 71 + seed)
        return h * np.clip(1.02 - t, -0.2, 1) * np.clip(1.5 - 0.5 * t, 0, 2) * 0.9 + 0.012 * _wave(X, Y, 0.06, 72 + seed) * (t < 0.95)
    terrain(x - r * 1.25, y - r * squash * 1.25, r * 2.5, r * squash * 2.5, cone, m, cell=0.02, pit=True)
    c = rng(f'spoil{seed}')
    for i in range(lumps):
        a = c.uniform(0, math.tau)
        q = r * c.uniform(0.75, 1.08)
        s = c.uniform(0.012, 0.03)
        ball(x + q * math.cos(a), y + q * math.sin(a) * squash, s * 0.5, s, m, rz=s * 0.7, n=8, rough=0.2, seed=i)


def _drying(x, y, nx, ny, m='mudplain', c=None):
    """New bricks laid out in rows to dry in the sun, some already lifted."""
    c = c or rng(f'dry{x}')
    for j in range(ny):
        for i in range(nx):
            if c.random() < 0.12:
                continue
            box(x + i * 0.092 + c.uniform(-.005, .005), y + j * 0.056 + c.uniform(-.004, .004), 0.066, 0.036, 0.018,
                'clay' if j == 0 and i < nx * 0.6 else m, turn=c.uniform(-5, 5), bevel=0.004)


def _scaffold(x0, x1, y, h, boards=(0.5,)):
    """Light poles lashed together before a wall, with a board to stand on."""
    c = rng(f'scaf{x0:.2f}{y:.2f}')
    n = max(2, round((x1 - x0) / 0.42) + 1)
    for i in range(n):
        px = x0 + (x1 - x0) * i / (n - 1)
        rod((px, y, 0), (px + c.uniform(-.015, .015), y + c.uniform(-.01, .01), h + c.uniform(0.02, 0.12)), 0.012, 'woodup')
    for t in boards:
        z = h * t
        rod((x0 - 0.06, y - 0.012, z), (x1 + 0.05, y - 0.012, z + c.uniform(-.01, .01)), 0.009, 'wood')
        box(x0 + 0.02, y - 0.085, x1 - x0 - 0.05, 0.065, 0.011, 'woodpale', z=z + 0.008, bevel=0.002)


# ---------------------------------------------------------------- the niched mastaba

B = dict(x=0.32, y=0.50, w=3.06, d=1.48, h=0.52, lean=0.045)


def _front(length, n, deep, plain=True):
    """One side of a niched wall: points (along, inwards) from corner to corner. Every great niche steps back three
    times; the piers between carry three small grooves. Gives the points and the numbers of the niche backs."""
    pts, backs = [(0.0, 0.0)], []
    unit = length / (n + 0.42)
    for i in range(n + 1):
        a, b = (0.0 if i == 0 else unit * (i - 0.08)), (length if i == n else unit * (i + 0.5))
        # the grooves of the pier
        g = (b - a) / 7
        for j in range(3):
            if plain:
                s = a + g * (2 * j + 1)
                pts += [(s, 0), (s + g * 0.1, deep * 0.24), (s + g * 0.9, deep * 0.24), (s + g, 0)]
        if i == n:
            break
        nxt = unit * (i + 0.92)
        gap = nxt - b
        pts += [(b, 0), (b, deep * 0.36), (b + gap * 0.13, deep * 0.36), (b + gap * 0.13, deep * 0.68),
                (b + gap * 0.27, deep * 0.68), (b + gap * 0.27, deep)]
        backs.append(len(pts) - 1)
        pts += [(b + gap * 0.73, deep), (b + gap * 0.73, deep * 0.68), (b + gap * 0.87, deep * 0.68),
                (b + gap * 0.87, deep * 0.36), (nxt, deep * 0.36), (nxt, 0)]
    return pts, backs


def _niched(x, y, w, d, z0, z1, m, lean, full, nx=9, ny=4, deep=0.085, back=None, name='niched'):
    """The body of the palace front between two heights; its sides draw in by `lean` over the height `full`."""
    ring, red = [], []
    for length, n, put in ((w, nx, lambda t, k: (x + t, y + d - k)), (d, ny, lambda t, k: (x + w - k, y + d - t)),
                           (w, nx, lambda t, k: (x + w - t, y + k)), (d, ny, lambda t, k: (x + k, y + t))):
        pts, backs = _front(length, n, deep)
        red += [len(ring) + b for b in backs]
        ring += [put(t, k) for t, k in pts]
    cx, cy = x + w / 2, y + d / 2

    def at(z):
        kx, ky = 1 - lean * z / full / (w / 2), 1 - lean * z / full / (d / 2)
        return [(cx + (px - cx) * kx, cy + (py - cy) * ky, z) for px, py in ring]
    n = len(ring)
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))]
    o = mesh(at(z0) + at(z1), faces, m, name=name)
    if o and back:
        o.data.materials.append(M(back))
        for i in red:
            o.data.polygons[i].material_index = 1
    return o


def _bull(x, y, z, c):
    """A bull's head of clay with real horns, set on the bench and looking out."""
    s = c.uniform(0.9, 1.1)
    ball(x, y, z + 0.034 * s, 0.021 * s, 'mudplain', ry=0.018, rz=0.03 * s, n=10)
    ball(x, y + 0.014, z + 0.017 * s, 0.013 * s, 'mudplain', ry=0.013, rz=0.015 * s, n=8)
    for q in (-1, 1):
        if c.random() < 0.05:
            continue
        up = c.uniform(0.85, 1.15)
        tube([(x + q * 0.013, y - 0.002, z + 0.054 * s), (x + q * 0.034 * s, y, z + 0.063 * s), (x + q * 0.045 * s, y + 0.004, z + 0.085 * s * up), (x + q * 0.036 * s, y + 0.006, z + 0.108 * s * up)],
             0.0068, 'horn', n=5, ends=0.35)


def _burial(k):
    """The pit with its row of five rooms, lined with brick, then roofed with logs and mats."""
    dug, lined = _grow(k, 0, 1), _grow(k, 1, 2)
    if dug <= 0:
        return
    x, y, w, d = 1.02 + 0.3 * (1 - dug), 0.82, 1.72 - 0.6 * (1 - dug), 0.86
    deep = 0.10 + 0.32 * dug
    _hole(x, y, w, d, deep, ramp=('e', 0.62) if lined <= 0 else None)
    if lined <= 0:
        return
    t = 0.075
    rise = min(1.0, lined / 0.6)
    top = -deep + deep * rise
    h = top + deep + 0.012
    for a in ((x, y, w, t), (x, y + d - t, w, t), (x, y, t, d), (x + w - t, y, t, d)):
        box(*a, h, 'mudplain', z=-deep, bevel=0.006)
    walls_at = [0.17, 0.35, 0.65, 0.83]
    for i, s in enumerate(walls_at):
        box(x + w * s - t / 2, y + t, t, d - 2 * t, h - (0.05 * (i % 2) if rise < 1 else 0.0), 'mudplain', z=-deep, bevel=0.006)
    if lined >= 1:      # logs from wall to wall, mats over them, the middle room still open for the burial
        c = rng('logs')
        n = 34
        for i in range(n):
            px = x + 0.03 + (w - 0.06) * (i + 0.5) / n
            if 0.36 < (px - x) / w < 0.64:
                if (px - x) / w > 0.45:
                    continue
            rod((px, y - 0.03 + c.uniform(-.03, .02), 0.028), (px + c.uniform(-.01, .01), y + d + 0.03 + c.uniform(-.02, .03), 0.028), 0.021 * c.uniform(0.8, 1.1), 'trunk')
        sheet([(x + 0.04, y + 0.05, 0.056), (x + w * 0.31, y + 0.03, 0.054), (x + w * 0.32, y + d - 0.06, 0.055), (x + 0.02, y + d - 0.03, 0.056)], 'reed', 0.006, ripple=0.004)
        sheet([(x + w * 0.7, y + 0.03, 0.056), (x + w * 0.94, y + 0.05, 0.054), (x + w * 0.95, y + d - 0.2, 0.055), (x + w * 0.69, y + d - 0.17, 0.056)], 'reed', 0.006, ripple=0.004)
        for i in range(5):
            rod((x + w * 0.5 + i * 0.05, y + d + 0.16 + 0.012 * (i % 2), 0.02), (x + w * 0.5 + i * 0.05 + 0.55, y + d + 0.2 + i * 0.03, 0.02), 0.02, 'trunk')
    elif rise > 0.5:
        for i in range(4):
            rod((x + w + 0.12, y + 0.1 + i * 0.05, 0.02), (x + w + 0.72, y + 0.13 + i * 0.047, 0.02), 0.02, 'trunk')


def _stores(k):
    """The body: a grid of store rooms with nothing but walls, filled with sand and brick, then closed."""
    up = _grow(k, 2, 2.7)
    fill = _grow(k, 2.35, 3)
    x, y, w, d = B['x'] + 0.13, B['y'] + 0.13, B['w'] - 0.26, B['d'] - 0.26
    full = B['h'] - 0.05
    h = full * (0.16 + 0.84 * up)
    nx, ny, t = 9, 3, 0.085
    c = rng('stores')
    if k >= 3:
        block(x, y, w, d, full, 'rawbrick', lean=0.03)
        with core():
            box(x + 0.05, y + 0.05, w - 0.1, d - 0.1, 0.012, 'sandfill', z=full, bevel=0.003)
        return
    lift = lambda: h + (c.choice((-0.05, 0, 0, 0.024)) if up < 1 else 0)  # noqa: E731
    for a in ((x, y, w, t), (x, y + d - t, w, t), (x, y, t, d), (x + w - t, y, t, d)):
        box(*a, lift(), 'rawbrick', bevel=0.006)
    for i in range(1, nx):
        px = x + (w - t) * i / nx
        box(px, y + 0.02, t, d - 0.04, lift(), 'rawbrick', bevel=0.006)
    for j in range(1, ny):
        py = y + (d - t) * j / ny
        box(x + 0.02, py, w - 0.04, t, lift(), 'rawbrick', bevel=0.006)
    for i in range(nx):             # sand and rubble tipped in, room after room, from the west
        for j in range(ny):
            share = min(1.0, max(0.0, fill * 1.9 - (i / nx) * 1.0 + c.uniform(-0.1, 0.1)))
            rx, ry = x + (w - t) * i / nx + t * 0.7, y + (d - t) * j / ny + t * 0.7
            rw, rd = (w - t) / nx - t * 0.4, (d - t) / ny - t * 0.4
            box(rx, ry, rw, rd, max(0.01, h * 0.86 * share), 'sandfill' if (i + j) % 3 else 'gravel', bevel=0.0)
            if 0.2 < share < 0.95:
                heap(rx + rw * 0.5, ry + rd * 0.45, min(rw, rd) * 0.62, 0.035, 'sandfill', z=h * 0.86 * share - 0.004, seed=i * 7 + j, rough=0.02)


def _palace(k):
    """The niched skin round the body, then its coat of white and the red backs of the niches."""
    up = _grow(k, 3, 3.5)
    done = k >= 4
    x, y, w, d, h, lean = (B[q] for q in ('x', 'y', 'w', 'd', 'h', 'lean'))
    band = 0.085                    # a plain strip closes the niches at the top (no top survives)
    if up <= 0:
        return
    if not done and k < 3.5:
        _niched(x, y, w, d, 0, (h - band) * up, 'rawbrick', lean, h)
        return
    coat = 'plaster' if done else 'mudplain'
    _niched(x, y, w, d, 0, h - band, coat, lean, h, back='red' if done else None)
    s = lean * (h - band) / h
    box(x + s, y + s, w - 2 * s, d - 2 * s, band, coat, z=h - band, lean=lean - s, bevel=0.012)
    stage.mass(x, y, w, d, h, True)     # no washed-down mud before the white foot
    with core():                    # flat, or a very little curved: a guess, so nothing stands on it
        a, b = lean + 0.02, 0.035

        def top(X, Y):
            u, v = (X - x - w / 2) / (w / 2), (Y - y - d / 2) / (d / 2)
            return h + b * np.clip(1 - np.maximum(np.abs(u) ** 3, np.abs(v) ** 3), 0, 1) - 0.002 + 0.005 * _wave(X, Y, 0.3, 8)
        terrain(x + a, y + a, w - 2 * a, d - 2 * a, top, 'mudroof' if done else 'mudplain', cell=0.05)


def _white_from_west(share):
    """The first coat of white on the western part of the front while the rest is still brown."""
    x, y, w, d, h, lean = (B[q] for q in ('x', 'y', 'w', 'd', 'h', 'lean'))
    pts, _ = _front(w, 9, 0.085)
    pts = [p for p in pts if p[0] <= w * share]
    cx, cy = x + w / 2, y + d / 2
    v, f = [], []
    for z in (0.0, h - 0.085):
        kx, ky = 1 - lean * z / h / (w / 2), 1 - lean * z / h / (d / 2)
        for t, k in pts:
            v.append((cx + (x + t - cx) * kx, cy + (y + d - k - cy) * ky + 0.004, z))
    n = len(pts)
    f = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    mesh(v, f, 'plaster', name='coat')
    s = lean * (h - 0.085) / h
    end = pts[-1][0]
    mesh([(x + s, y + d - s + 0.004, h - 0.085), (x + end, y + d - s + 0.004, h - 0.085), (x + end, y + d - lean + 0.004, h - 0.012), (x + lean, y + d - lean + 0.004, h - 0.012)], [(0, 1, 2, 3)], 'plaster', name='coat')


def _attendants():
    """Small graves in rows beside the wall, hardly higher than a knee."""
    c = rng('small')
    for i in range(13):
        if i in (6, 7):
            continue                # the way in
        px = 0.12 + i * 0.283 + c.uniform(-.008, .008)
        box(px, 2.735 + c.uniform(-.008, .008), 0.215, 0.13, 0.045 + c.uniform(-0.006, 0.01), 'plaster' if c.random() < 0.6 else 'mudplain', bevel=0.012, turn=c.uniform(-2, 2))
    for j in range(8):
        box(3.77 + c.uniform(-.006, .006), 0.3 + j * 0.285 + c.uniform(-.008, .008), 0.13, 0.215, 0.045 + c.uniform(-0.006, 0.01), 'plaster' if c.random() < 0.6 else 'mudplain', bevel=0.012)


def _pegs(k):
    x, y, w, d = B['x'], B['y'], B['w'], B['d']
    if k <= 0:
        stakes(x, y, w, d, 0.62, 0.09)
        with stage.paving():        # the outline of the pit scratched in the sand
            for a in ((1.02, 0.82, 1.72, 0.018), (1.02, 1.66, 1.72, 0.018), (1.02, 0.82, 0.018, 0.86), (2.72, 0.82, 0.018, 0.86)):
                box(*a, 0.005, 'gravel', bevel=0)
        rope_coil(0.5, 2.44, 0.05)
        for i in range(4):
            rod((0.72 + i * 0.05, 2.5, 0.012), (0.84 + i * 0.05, 2.42 + i * 0.01, 0.012), 0.012, 'woodup')
        basket(1.0, 2.5)
        basket(1.11, 2.56)
    elif k < 2.3:
        for px, py in ((x, y), (x + w, y), (x + w, y + d), (x, y + d), (x + w * 0.5, y + d)):
            rod((px, py, 0), (px + 0.01, py, 0.1), 0.012, 'woodup')


@model('mastaba', 4, 3, steps=(0.0, 0.35, 0.7, 1.0, 1.5, 2.0, 2.3, 2.65, 3.0, 3.3, 3.65, 4.0), site=False, hurt=False, margin=(0.4, 0.6, 0.9, 0.4), uneven=0.6)
def mastaba():
    k = stage_at()
    c = rng('site')
    _pegs(k)
    if k <= 2:
        _burial(k)
    elif k <= 3:
        _stores(k)
    elif k < 3.5:
        _stores(3)
        _palace(k)
    else:
        _palace(k)

    dug = _grow(k, 0, 1)
    if k > 2:
        _sunk(B['x'] + 0.17, B['y'] + 0.15)
    if 0 < k <= 3:                  # what came out of the pit; it goes back into the body as fill
        left = 1 if k <= 2 else 1 - _grow(k, 2.2, 3.0) * 0.75
        _spoil(0.55, 1.05, 0.34 * (0.55 + 0.45 * dug) * left ** 0.4, 0.24 * dug ** 0.5 * left, 'gravel', 2, 0.95) if k <= 2 else None
        _spoil(3.62, 2.25, 0.32 * (0.5 + 0.5 * dug) * left ** 0.4, 0.22 * dug ** 0.5 * left, 'sandfill', 3, 0.8)
        if k <= 2:
            _spoil(1.9, 0.36, 0.42 * (0.5 + 0.5 * dug), 0.13 * dug, 'gravel', 4, 0.5)
    if 0 < k <= 1:
        for px, py in ((0.95, 2.0), (1.08, 2.07), (3.05, 1.95)):
            basket(px, py)
        box(0.8, 2.28, 0.03, 0.2, 0.012, 'woodup', turn=30)
    if 1 < k < 4:                   # brick: brought in, stacked, and struck on the spot
        many = 3 if k in (1.5, 2.3, 2.65) else 2
        bricks(0.18, 2.5, nx=5, ny=2, nz=many + 1)
        bricks(0.76, 2.62, nx=3, ny=2, nz=many - 1)
        _drying(2.3, 2.52, 9, 4)
        heap(1.42, 2.62, 0.17, 0.05, 'mudwet', rough=0.12, seed=6, squash=0.7)
        jars([(1.66, 2.56), (1.72, 2.66)], 'potpale')
    if 2.2 < k <= 3:
        ladder(0.95, B['y'] + B['d'] + 0.02, 0.2 + 0.32 * _grow(k, 2, 2.9), lean=0.12)
    if 3.2 < k < 3.5:
        reed_bundle(2.0, 2.42, 0.34, 0.034, 'reed', 8)
        reed_bundle(2.04, 2.48, 0.34, 0.03, 'reed', -4)
    if 3.5 < k < 4:
        _white_from_west(0.62)
        _scaffold(1.96, 3.3, B['y'] + B['d'] + 0.13, 0.5, (0.42,))
        for px in (1.72, 1.86):     # tubs of white
            bowl(px, 2.36, 0.06, 'mudplain', full='white')
        heap(1.5, 2.36, 0.1, 0.05, 'white', seed=8)
    if k >= 4:
        x, y, w, d = B['x'], B['y'], B['w'], B['d']
        slab(0.14, 0.24, 3.48, 2.3, 'gypsumfloor', h=0.006)
        court(0.06, 0.16, 3.62, 2.46, 0.13, 'plaster', gate=(1.86, 0.34), thick=0.085)
        # the bench along the foot, with the heads on it
        t, z = 0.085, 0.034
        for a in ((x - t, y + d, w + 2 * t, t), (x - t, y - t, t, d + t), (x + w, y - t, t, d + t)):
            box(*a, z, 'plaster', bevel=0.006)
        n = 34
        for i in range(n):
            if i in (12, 27):
                continue
            _bull(x - 0.03 + (w + 0.06) * (i + 0.5) / n + c.uniform(-.004, .004), y + d + 0.048, z, c)
        for j in range(16):
            _bull(x + w + 0.045, y + 0.06 + (d - 0.1) * j / 15, z, c)
            _bull(x - 0.045, y + 0.06 + (d - 0.1) * j / 15, z, c)
        _attendants()
        with item():                # rough jars left by those who came
            jars([(2.42, 2.44), (2.5, 2.47), (2.36, 2.49)], 'potpale', 0.8)
            jars([(1.7, 2.46)], 'pot', 0.75)
            loaf(2.22, 2.42)
    with working():
        if k <= 0:
            person(0.62, 2.62, 'hammer', 'n', wear='loin', holds='mallet')
            person(3.2, 2.5, 'watch', 'w', wear='long')
        elif k <= 1:
            person(1.7, 1.3, 'hoe', 'w', holds='hoe', wear='loin', z=-0.10 - 0.32 * dug)
            person(2.0, 1.5, 'lift', 'e', holds='basket', wear='loin', z=-0.10 - 0.32 * dug)
            person(3.0, 1.62, 'shoulder', 'e', holds='basket', wear='loin', phase=0.2)
            person(1.05, 2.32, 'shoulder', 'w', holds='basket', wear='loin', phase=0.6)
        elif k <= 2:
            person(1.3, 1.95, 'hands', 'n', holds='bricks', wear='loin')
            person(2.12, 2.2, 'lay', 'n', wear='loin')
            person(2.9, 2.44, 'mould', 'w', wear='loin')
            person(1.5, 2.8, 'tread', 'e', wear='loin')
        elif k <= 3:
            person(0.72, 2.3, 'yoke', 'e', holds='bricks', wear='loin', phase=0.2)
            person(1.42, 2.8, 'tread', 'e', wear='loin')
            person(3.0, 2.44, 'mould', 'w', wear='loin')
            person(3.12, 2.24, 'shoulder', 'w', holds='basket', wear='loin', phase=0.5)
        elif k < 4:
            person(0.62, 2.3, 'lay', 'n', wear='loin')
            person(1.6, 2.24, 'polish', 'n', wear='loin')
            person(2.6, 2.44, 'lay', 'n', wear='loin')
            person(3.72, 2.5, 'watch', 'w', wear='long')
        else:
            person(2.1, 2.42, 'pour', 'n', holds='jar', wear='kilt')
            person(1.94, 2.8, 'hands', 'n', holds='tray')


# ---------------------------------------------------------------- the later mastaba, of stone

Q = dict(x=0.50, y=0.40, w=3.0, d=1.46, h=0.56, lean=0.05)
SHAFTS = ((1.28, 0.78, 0.26), (2.42, 0.92, 0.20))       # mouths in the northern half, and how wide


def _course_wall(x, y, w, d, h, m, c, along='x', size=0.17, tall=0.095, uneven=0.012):
    """A wall of squared blocks laid in level courses, seen block by block; its top course is broken off in steps."""
    rows = max(1, round(h / tall))
    length = w if along == 'x' else d
    for r in range(rows):
        t = -c.uniform(0, size * 0.7)
        end = length if r < rows - 1 else length * c.uniform(0.55, 0.95)
        while t < end - 0.02:
            s = size * c.uniform(0.75, 1.3)
            a, b = max(0.0, t), min(length, t + s)
            if b - a > 0.02:
                push = c.uniform(-uneven, uneven)
                if along == 'x':
                    box(x + a + 0.002, y + push, b - a - 0.004, d, tall - 0.003, m, z=r * tall, bevel=0.007)
                else:
                    box(x + push, y + a + 0.002, w, b - a - 0.004, tall - 0.003, m, z=r * tall, bevel=0.007)
            t += s


def _false_door(x, y, w, h):
    """A door of stone for the dead in a south face: jambs stepping back to a narrow slot, a slab over it, a lintel."""
    box(x - w / 2, y - 0.03, w, 0.046, h, 'limeplain', bevel=0.005)
    box(x - w * 0.30, y - 0.01, w * 0.60, 0.029, h * 0.60, 'limestone', z=0.01, bevel=0.002)
    box(x - w * 0.085, y - 0.01, w * 0.17, 0.034, h * 0.56, 'dark', z=0.01, bevel=0)
    rod((x - w * 0.10, y + 0.022, h * 0.54), (x + w * 0.10, y + 0.022, h * 0.54), 0.015, 'limeplain', n=10)
    box(x - w * 0.22, y + 0.012, w * 0.44, 0.012, h * 0.20, 'limestone', z=h * 0.67, bevel=0.002)
    box(x - w * 0.60, y - 0.015, w * 1.2, 0.046, h * 0.075, 'limeplain', z=h * 0.93, bevel=0.005)


def _shaft_pit(k):
    """The square shaft through sand and rock, dug from the top with ropes and baskets."""
    x, y, a = SHAFTS[0]
    a = a + 0.14
    dug = _grow(k, 0, 1)
    if dug > 0:
        _hole(x - a / 2, y - a / 2, a, a, 0.10 + 0.55 * dug, 'scree', ragged=0.008, slope=0.03)


@model('mastabaStone', 4, 3, steps=(0.0, 0.5, 1.0, 1.5, 2.0, 2.35, 2.7, 3.0, 3.4, 4.0), site=False, hurt=False, margin=(0.4, 0.6, 0.9, 0.4), uneven=0.3)
def mastaba_stone():
    """The same tomb as it was built beside the first pyramids: a plain block of pale stone, two doors for the dead."""
    k = stage_at()
    c = rng('stone')
    x, y, w, d, h, lean = (Q[q] for q in ('x', 'y', 'w', 'd', 'h', 'lean'))
    front = y + d
    if k <= 0:
        stakes(x, y, w, d, 0.6, 0.09)
        rope_coil(0.72, 2.30, 0.05)
        basket(1.0, 2.36)
        basket(1.11, 2.42)
        sx, sy, a = SHAFTS[0]
        with stage.paving():
            for b in ((sx - 0.2, sy - 0.2, 0.4, 0.016), (sx - 0.2, sy + 0.19, 0.4, 0.016), (sx - 0.2, sy - 0.2, 0.016, 0.4), (sx + 0.19, sy - 0.2, 0.016, 0.4)):
                box(*b, 0.005, 'red', bevel=0)
    elif k <= 2:
        _shaft_pit(k)
        dug, sx, sy = _grow(k, 0, 1), SHAFTS[0][0], SHAFTS[0][1]
        _spoil(2.15, 0.92, 0.36 + 0.2 * dug, 0.10 + 0.18 * dug, 'chips', 2, 0.8, 16)
        _spoil(0.62, 1.42, 0.22 + 0.12 * dug, 0.06 + 0.10 * dug, 'gravel', 3, 0.9)
        for q in (-0.26, 0.26):     # a beam across two stone kerbs, over which the baskets are drawn up by hand
            box(sx + q - 0.05, sy - 0.12, 0.10, 0.24, 0.10, 'limerough', bevel=0.012)
        rod((sx - 0.34, sy, 0.115), (sx + 0.34, sy, 0.118), 0.022, 'trunk')
        rod((sx + 0.03, sy + 0.02, 0.13), (sx + 0.035, sy + 0.03, -0.3), 0.006, 'rope', n=5)
        tube([(sx + 0.03, sy + 0.02, 0.135), (sx + 0.06, sy + 0.25, 0.03), (sx + 0.16, sy + 0.42, 0.012), (sx + 0.06, sy + 0.52, 0.012)], 0.006, 'rope', n=5)
        basket(sx - 0.1, sy + 0.42, full='clay')
        basket(sx + 0.32, sy + 0.40)
        if k > 1:                   # lining for the room below, and the great box of stone waiting on its sledge
            many = 2 if k < 2 else 1
            for i in range(3 * many + 2):
                cut_stone(0.60 + (i % 4) * 0.25 + c.uniform(-.02, .02), 2.26 + (i // 4) * 0.18, 0.2, 0.13, 0.10, 'limerough' if i % 3 else 'limeplain', turn=c.uniform(-6, 6))
            if k < 2:
                sledge(2.36, 2.06, 0.62, 0.26, (0.44, 0.22, 0.17, 'limeplain'), face=-1)
                rope_coil(1.90, 2.1, 0.05)
            else:
                sledge(2.36, 2.06, 0.62, 0.26, None, face=-1)
    else:
        _sunk(x + 0.13, y + 0.13)
        up = _grow(k, 2, 2.9)
        full = h * (0.25 + 0.75 * up) if k < 3 else h
        i0 = 0.09                   # the core stands this far inside the casing
        cx, cy, cw, cd = x + i0, y + i0, w - 2 * i0, d - 2 * i0
        if k < 4:
            tall = max(0.1, full - 0.04)
            t = 0.12
            _course_wall(cx, cy + cd - t, cw, t, tall, 'corestone', c)
            _course_wall(cx, cy, cw, t, tall, 'corestone', c)
            _course_wall(cx, cy + t, t, cd - 2 * t, tall, 'corestone', c, 'y')
            _course_wall(cx + cw - t, cy + t, t, cd - 2 * t, tall, 'corestone', c, 'y')
            fill = tall - (0.10 if k < 3 else 0.02)

            def tipped(X, Y):       # chips and rough stones tipped in between the walls
                z = fill + 0.035 * _wave(X, Y, 0.35, 61) + 0.012 * _wave(X, Y, 0.06, 62)
                for sx, sy, a in SHAFTS:
                    z = np.where(np.maximum(np.abs(X - sx), np.abs(Y - sy)) < a / 2, fill * 0.35, z)
                return z
            terrain(cx + 0.04, cy + 0.04, cw - 0.08, cd - 0.08, tipped, ('chips', 'gravel'), lambda X, Y, Z: _wave(X, Y, 0.4, 63) + 0.5 * _wave(X, Y, 0.06, 64) + 0.4 * _wave(X, Y, 0.13, 65) > 0.34, cell=0.025)
            for i in range(26):
                px, py = c.uniform(cx + 0.2, cx + cw - 0.2), c.uniform(cy + 0.2, cy + cd - 0.2)
                if any(max(abs(px - sx), abs(py - sy)) < a / 2 + 0.06 for sx, sy, a in SHAFTS):
                    continue
                r = c.uniform(0.02, 0.05)
                ball(px, py, fill + 0.01, r, c.choice(('limerough', 'corestone')), rz=r * 0.7, n=8, rough=0.2, seed=i)
            for sx, sy, a in SHAFTS:        # the shafts go on up through the fill between walls of their own
                for q in ((sx - a / 2 - 0.05, sy - a / 2 - 0.05, a + 0.1, 0.05), (sx - a / 2 - 0.05, sy + a / 2, a + 0.1, 0.05), (sx - a / 2 - 0.05, sy - a / 2, 0.05, a), (sx + a / 2, sy - a / 2, 0.05, a)):
                    box(*q, tall + 0.02, 'limerough', bevel=0.008)
        if 3 < k < 4:               # the fine skin goes on course by course from the west corner
            far = 0.60
            for r in range(5):
                s = lean * r / 5
                end = w * far - r * 0.16
                box(x + s, front - i0 - 0.02, end - s, i0 + 0.02 - s, h / 5 - 0.002, 'limestone', z=r * h / 5, bevel=0.005)
                box(x + s, y + 0.1, i0 + 0.02 - s, d - 0.2, h / 5 - 0.002, 'limestone', z=r * h / 5, bevel=0.005)
            for i in range(5):
                cut_stone(2.40 + (i % 3) * 0.29 + c.uniform(-.02, .02), 2.24 + (i // 3) * 0.2, 0.23, 0.14, 0.11, 'limeplain', turn=c.uniform(-7, 7))
            sledge(1.52, 2.42, 0.5, 0.22, (0.26, 0.17, 0.12, 'limeplain'), face=-1)
            _scaffold(1.75, 2.35, front + 0.10, 0.42, (0.62,))
        if 2 < k < 3.2:
            ladder(1.0, front + 0.02, full + 0.02, lean=0.10)
            for i in range(9):
                cut_stone(2.0 + (i % 5) * 0.24 + c.uniform(-.02, .02), 2.14 + (i // 5) * 0.2, 0.19, 0.13, 0.10, 'corestone', turn=c.uniform(-9, 9))
            _spoil(3.70, 1.5, 0.22, 0.13 * (1.4 - up), 'chips', 7, 1.2)
        if k >= 4:
            block(x, y, w, d, h, 'limestone', lean=lean, bevel=0.008)
            with core():            # the top is paved with slabs of every shape round the mouths of the shafts
                yy = y + lean + 0.03
                while yy < y + d - lean - 0.10:
                    row = min(c.uniform(0.17, 0.28), y + d - lean - 0.03 - yy)
                    xx = x + lean + 0.03
                    while xx < x + w - lean - 0.06:
                        s = min(c.uniform(0.18, 0.42), x + w - lean - 0.03 - xx)
                        if not any(abs(xx + s / 2 - sx) < a / 2 + s / 2 - 0.02 and abs(yy + row / 2 - sy) < a / 2 + row / 2 - 0.02 for sx, sy, a in SHAFTS):
                            box(xx + 0.004, yy + 0.004, s - 0.008, row - 0.008, 0.012 + c.uniform(0, 0.008), c.choice(('paveslab', 'paveslab', 'paveslab', 'limerough', 'limeplain')), z=h, turn=c.uniform(-1.5, 1.5), bevel=0.006)
                        xx += s
                    yy += row
                for sx, sy, a in SHAFTS:
                    for q in ((sx - a / 2 - 0.05, sy - a / 2 - 0.05, a + 0.1, 0.05), (sx - a / 2 - 0.05, sy + a / 2, a + 0.1, 0.05), (sx - a / 2 - 0.05, sy - a / 2, 0.05, a), (sx + a / 2, sy - a / 2, 0.05, a)):
                        box(*q, 0.045, 'limeplain', z=h, bevel=0.006)
                    box(sx - a / 2, sy - a / 2, a, a, 0.008, 'gravel' if a < 0.25 else 'dark', z=h + (0.02 if a < 0.25 else 0), bevel=0)
            _false_door(1.12, front - 0.004, 0.32, 0.43)
            # the small chapel of whitewashed brick before the greater door
            walls(2.36, front - 0.02, 0.84, 0.44, 0.40, 'plaster', door=(0.16, 0.22, 0.33), windows=((0.56, 0.27),), beams=0)
            with item():
                box(1.04, front + 0.07, 0.17, 0.11, 0.05, 'limeplain', bevel=0.006)
                loaf(1.09, front + 0.12, 0.05)
                loaf(1.15, front + 0.13, 0.05, 0.024)
                jars([(1.34, front + 0.10), (1.41, front + 0.15)], 'potpale', 0.8)
                for i in range(4):
                    jar(3.30 + 0.05 * (i % 2), front + 0.08 + i * 0.06, c.uniform(0.6, 0.85), 'potpale')
    with working():
        if k <= 0:
            person(0.86, 2.18, 'hammer', 'n', wear='loin', holds='mallet')
            person(3.2, 2.5, 'watch', 'w', wear='long')
        elif k <= 2:
            person(SHAFTS[0][0] + 0.02, 1.36, 'pull', 's', wear='loin')
            person(1.90, 1.52, 'shoulder', 'e', holds='basket', wear='loin', phase=0.3)
            person(0.52, 2.12, 'hammer', 'e', wear='loin', holds='mallet')
        elif k < 3.2:
            person(1.72, 2.30, 'hammer', 'e', wear='loin', holds='mallet')
            person(3.40, 2.36, 'shoulder', 'n', holds='basket', wear='loin', phase=0.3)
            person(2.2, 1.0, 'lay', 'w', wear='loin', z=max(0.12, full - 0.13)) if k > 2.5 else None
        elif k < 4:
            person(1.16, 2.42, 'pull', 'w', wear='loin')
            person(2.10, front + 0.26, 'polish', 'n', wear='loin')
            person(3.34, 2.52, 'hammer', 'w', wear='loin', holds='mallet')
        else:
            person(1.12, 2.24, 'offer', 'n', holds='tray')
            person(2.62, 2.50, 'hands', 'n', holds='jar', phase=0.2)


# ---------------------------------------------------------------- the tomb in the hillside

FACE = 1.16                 # where the dressed front stands
FLOOR = 0.2                 # the level of its court
TOP = 1.27                  # the upper edge of the front
WEST, EAST = 0.80, 2.18     # the sides of the court


def _hill(X, Y):
    """The untouched hill: a crumbling cliff between a stony top and an apron of fallen stone."""
    big, mid, fine = _wave(X, Y, 0.62, 21), _wave(X, Y, 0.21, 22), _wave(X, Y, 0.07, 23)
    y = Y + 0.10 * big + 0.05 * mid
    z = np.interp(y, [0.03, 0.10, 0.30, 0.62, 1.0, 1.22, 1.5, 1.78, 2.15, 2.6, 2.95],
                  [0.0, 0.62, 1.32, 1.62, 1.55, 1.36, 0.86, 0.56, 0.33, 0.13, 0.0])
    # the flanks fall away unevenly, and the apron runs out in a round foot, not along the edge of the plot
    side = np.minimum(X * 0.92, (3 - X) * 1.04) + 0.09 * mid + 0.13 * big
    s = np.clip((side - 0.05) / (0.66 + 0.16 * big), 0, 1)
    z = z * (1 - (1 - s) ** 1.8) * (1.05 - 0.07 * X)
    round_ = np.hypot((X - 1.5) / 1.52, np.maximum(0, Y - 1.35) / 1.62) + 0.05 * big + 0.03 * mid
    z = z * np.clip((1.0 - round_ ** 3) * 1.6, 0, 1) ** 1.25
    gully = np.clip(_wave(X, Y * 0.25, 0.27, 24), -1, 0.2) * 0.13 * np.clip((Y - 0.9) * 2, 0, 1) * np.clip((2.6 - Y) * 1.5, 0, 1)
    z = z + gully * np.clip(z * 3, 0, 1)
    beds = 0.030 * np.sin(2 * math.pi * (z + 0.05 * big) / 0.21) * (0.4 + 0.9 * np.abs(big)) + 0.008 * np.sin(2 * math.pi * (z + 0.03 * mid) / 0.063)
    # upright joints break the ledges into blocks
    joint = np.abs(((X + Y * 0.35 + 0.10 * mid + 0.06 * fine) / 0.23) % 1 - 0.5)
    beds = beds - 0.045 * np.clip(1 - joint / 0.07, 0, 1) * np.clip((z - 0.45) * 3, 0, 1) * np.clip(big + 0.6, 0, 1)
    # every block between two joints has slipped or weathered by its own amount
    col, row = np.floor((X + Y * 0.35 + 0.10 * mid) / 0.23 + 0.5), np.floor((z + 0.05 * big) / 0.19 + 0.4 * fine)
    slip = np.sin(col * 12.9898 + row * 78.233) * 43758.5453
    beds = beds + 0.10 * (slip - np.floor(slip) - 0.55) * np.clip((z - 0.5) * 3, 0, 1)
    z = z + beds * np.clip((z - 0.3) * 4, 0, 1) + (0.034 * mid + 0.022 * fine) * np.clip(z * 8, 0, 1)
    rim = np.minimum(np.minimum(X, 3 - X), np.minimum(Y, 3 - Y))
    return np.where(rim < 0.02 + 0.02 * (fine + 1), -0.01, z - 0.012)


def _sill(cut):
    """How far down the cutting has come."""
    return TOP - (TOP - FLOOR) * cut


def _slope(k):
    """The hill as it is at the point k: cut from the top down, its chips tipped out on the apron."""
    cut, bored = _grow(k, 0, 1), _grow(k, 1, 2)
    low = _sill(cut)
    half = 0.32 + 0.37 * min(1.0, cut * 1.25)
    mid = (WEST + EAST) / 2
    west, east = (WEST, EAST) if cut >= 0.95 else (mid - half * 1.02, mid + half * 0.9)
    tip = 0.30 * min(1, cut * 1.1) + 0.62 * bored                 # how much stone has been tipped

    def cutting(X, Y):
        inside = (X > west) & (X < east) & (Y > FACE)
        level = np.full(np.shape(X), low)
        if 0 < cut < 1:             # it is taken down in steps, and the sides hang behind the middle
            level = level + 0.10 * (np.abs(X - mid) > half * 0.62) + 0.09 * ((X > mid) & (Y < FACE + 0.22))
            for t in (west + 0.17, mid + 0.04, east - 0.19):     # trenches round the next blocks
                level = level - 0.075 * ((np.abs(X - t) < 0.020) & (Y > FACE + 0.05) & (Y < FACE + 0.40))
            level = level - 0.075 * ((np.abs(Y - FACE - 0.40) < 0.020) & (X > west + 0.16) & (X < east - 0.18))
        if 1 <= k < 2:              # a corner still to be taken away
            level = level + 0.17 * ((X > east - 0.30) & (Y > 1.62)) * (1 if k < 1.5 else 0.5)
        return inside, level

    def height(X, Y):
        z = _hill(X, Y)
        z = np.where((Y < FACE + 0.02) & (Y > 0.72) & (X > WEST - 0.06) & (X < EAST + 0.06), np.maximum(z, TOP + 0.03), z)
        if tip > 0:                 # the tongue of chips, steepest at its tip
            d = np.hypot((X - 2.30) / 0.60, (Y - 2.33) / 0.52) + 0.10 * _wave(X, Y, 0.2, 31)
            z = np.maximum(z, np.where(z > -0.005, (0.10 + 0.36 * tip) * np.clip(1.12 - d, 0, 1) ** 0.8 + 0.010 * _wave(X, Y, 0.05, 32), z))
            d = np.hypot((X - 0.72) / 0.42, (Y - 2.42) / 0.40) + 0.10 * _wave(X, Y, 0.2, 33)
            z = np.maximum(z, np.where(z > -0.005, (0.05 + 0.20 * tip) * np.clip(1.1 - d, 0, 1) ** 0.8 + 0.010 * _wave(X, Y, 0.05, 34), z))
        if cut > 0:
            inside, level = cutting(X, Y)
            z = np.where(inside, np.minimum(z, level + 0.006 * _wave(X, Y, 0.05, 35)), z)
        way = np.clip((2.96 - Y) / 0.86, 0, 1) * FLOOR
        if cut >= 1:                # the way up
            on = np.abs(X - 1.46 - 0.05 * np.sin(Y * 4)) < 0.17 + 0.02 * _wave(X, Y, 0.1, 36)
            z = np.where(on & (Y > 1.9), np.where(Y > 2.96, -0.01, way + 0.004 * _wave(X, Y, 0.04, 37)), z)
        return z

    def which(X, Y, Z):
        n = _wave(X, Y, 0.3, 41)
        bed = np.floor((Z + 0.03 * n + 0.02 * _wave(X, Y, 0.09, 42)) / 0.085).astype(int) % 7
        tone = np.choose(bed, [0, 1, 0, 0, 2, 0, 0])
        tone = np.where(_wave(X, Y, 0.17, 43) > 0.12, 0, tone)      # the beds show where the face is fresh
        tone = np.where((Y > 1.72 + 0.12 * n) | (Z < 0.3), 3, tone)
        tone = np.where((Z > 1.3) & (n > -0.1), 3, tone)
        if tip > 0:
            chips = (np.hypot((X - 2.30) / 0.60, (Y - 2.33) / 0.52) < 1.0 + 0.1 * n) & (Y > 1.85) | (np.hypot((X - 0.72) / 0.42, (Y - 2.42) / 0.40) < 0.96 + 0.1 * n)
            tone = np.where(chips, 4, tone)
        if cut > 0:
            inside, level = cutting(X, Y)
            tone = np.where(inside & (Z < level + 0.05) & (_hill(X, Y) > level + 0.03), 5, tone)
        if cut >= 1:
            tone = np.where((np.abs(X - 1.46 - 0.05 * np.sin(Y * 4)) < 0.18) & (Y > 1.95), 6, tone)
        return tone
    with stage.paving():
        terrain(0, 0, 3, 3, height, ('cliff', 'cliffpale', 'cliffdark', 'scree', 'chips', 'cutface', 'sandfill'), which, cell=0.018, pit=True)
    return height, (west, east, low)


def _dressed(height, west, east, low, coat):
    """The upright faces: the front in the bands of the rock, and the two sides of the court up to the line of the slope."""
    c = rng('beds')
    z, i = TOP + 0.05, 0
    beds = []
    while z > FLOOR:
        t = c.uniform(0.07, 0.17)
        beds.append((max(FLOOR, z - t), z, 'cutband' if i % 3 == 1 else 'cutface'))
        z, i = z - t, i + 1
    for z0, z1, m in beds:
        if z1 <= low:
            break
        z0 = max(z0, low - 0.01)
        box(west - 0.01, FACE - 0.03, east - west + 0.02, 0.05 + c.uniform(0, 0.004), z1 - z0, m, z=z0, bevel=0.002)
    for x, q in ((west, -1), (east, 1)):
        ys = np.linspace(FACE, 2.3, 40)
        tops = np.maximum(height(np.full(40, x + q * 0.03), ys), low) + 0.004
        keep = int(np.argmax(tops < low + 0.03)) or 40
        ys, tops = ys[:keep], tops[:keep]
        if keep < 3:
            continue
        v = [(x + s, y, z) for s in (0.012 * -q, 0.02 * q) for y, z in [(ys[0], low - 0.01)] + list(zip(ys, tops)) + [(ys[-1], low - 0.01)]]
        n = keep + 2
        mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 'cutband' if q < 0 else 'cutface', name='side')
    if coat > 0:                    # white plaster over the front, laid on from the top; nobody knows what was painted on it
        reach = FLOOR + 0.02 + (TOP - 0.16 - FLOOR) * (1 - coat)
        box(west + 0.02, FACE + 0.012, east - west - 0.04, 0.014, TOP - 0.14 - reach, 'plaster', z=reach, bevel=0.003)


def _slabs(points):
    """Flat slabs as they split from the rock, left leaning against the wall."""
    c = rng('slabs')
    for x, y, w, h, q in points:
        lean = c.uniform(0.05, 0.09)
        v = [(x, y, FLOOR), (x, y + w, FLOOR), (x + q * lean, y + w * 0.94, FLOOR + h), (x + q * lean, y + w * 0.1, FLOOR + h * 1.06)]
        v += [(a - q * 0.028, b, z) for a, b, z in v]
        mesh(v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'cutband', 0.006)


@model('rockTomb', 3, 3, steps=(0.0, 0.3, 0.65, 1.0, 1.5, 2.0, 2.5, 3.0), site=False, hurt=False, margin=(0.4, 1.3, 1.6, 0.4), uneven=0.3)
def rock_tomb():
    k = stage_at()
    c = rng('rock')
    cut, bored, paint = _grow(k, 0, 1), _grow(k, 1, 2), _grow(k, 2, 3)
    _sunk(1.5, 0.6)
    height, (west, east, low) = _slope(k)
    stage.door(1.46, 2.95)
    at = lambda x, y: float(height(np.array([x]), np.array([y]))[0])  # noqa: E731

    # stones that lie about on the slope, thickest below the cliff
    for i in range(110):
        x, y = c.uniform(0.2, 2.8), c.choice((c.uniform(1.75, 2.75), c.uniform(0.3, 1.0), c.uniform(1.9, 2.8)))
        r = c.choice((0.016, 0.02, 0.024, 0.03, 0.04, 0.055, 0.08)) * c.uniform(0.8, 1.2)
        if cut >= 1 and abs(x - 1.46) < 0.24 or west - 0.08 < x < east + 0.08 and FACE - 0.1 < y < 2.1:
            continue
        z = at(x, y)
        if z > 0.02:
            ball(x, y, z + r * 0.25, r, c.choice(('cliff', 'cliffdark', 'cliffpale')), ry=r * c.uniform(0.7, 1), rz=r * 0.7, n=8, rough=0.2, seed=i)
    if cut <= 0:                    # nothing yet but a line of red on the rock and pegs with a cord above
        with stage.paving():
            n = 12
            for a, b in (((WEST, 1.0), (EAST, 1.0)),):
                pts = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
                tube([(px, py, at(px, py) + 0.09) for px, py in pts], 0.005, 'linen', n=4)
            for px in (WEST, (WEST + EAST) / 2, EAST):
                rod((px, 1.0, at(px, 1.0) - 0.02), (px, 1.0, at(px, 1.0) + 0.11), 0.012, 'woodup')
                pts = [(px, y) for y in np.linspace(1.2, 1.62, 12)]
                tube([(px, py, at(px, py) + 0.006) for px, py in pts], 0.008, 'red', n=5)
            pts = [(x, 1.25) for x in np.linspace(WEST, EAST, 22)]
            tube([(px, py, at(px, py) + 0.006) for px, py in pts], 0.008, 'red', n=5)
        basket(1.3, 2.86)
        rope_coil(1.62, 2.88, 0.045)
    else:
        _dressed(height, west, east, low, min(1.0, paint * 1.7))
    if 0.5 < cut < 1:
        ladder(west + 0.08, FACE + 0.62, max(0.1, 1.5 - low), lean=0.5, z=low - 0.02)
    door_w, door_h = 0.32, 0.50
    x0 = 1.46 - door_w / 2
    if 0 < bored < 1:               # the way in is opened under its lintel first and then taken down
        box(x0, FACE - 0.02, door_w, 0.048, door_h * 0.55, 'dark', z=FLOOR + door_h * 0.45, bevel=0)
        box(x0 + 0.02, FACE - 0.01, door_w - 0.04, 0.06, door_h * 0.2, 'cutband', z=FLOOR, bevel=0.01)
    if bored >= 1:
        y = FACE + 0.026
        if paint > 0.3:             # a frame painted to look like rose granite, its leaf of wood
            for a in ((x0 - 0.075, 0.075, door_h, 0), (x0 + door_w, 0.075, door_h, 0), (x0 - 0.095, door_w + 0.19, 0.085, door_h)):
                box(a[0], y - 0.03, a[1], 0.052, a[2], 'rosepaint', z=FLOOR + a[3], bevel=0.004)
        doorway(x0, y, door_w, door_h, None, z=FLOOR, shut=None if paint >= 1 else False)
    if k >= 1:
        _slabs([(west + 0.05, 1.32, 0.20, 0.24, -1), (west + 0.07, 1.50, 0.15, 0.17, -1)] + ([(east - 0.05, 1.42, 0.22, 0.26, 1)] if k < 2.4 else []))
        for side in (-1, 1):        # the way up is edged with dark boulders
            for i in range(9):
                y = 2.90 - i * 0.092 + c.uniform(-.02, .02)
                x = 1.46 + 0.05 * math.sin(y * 4) + side * (0.20 + c.uniform(-.012, .015))
                r = c.uniform(0.026, 0.046)
                ball(x, y, max(0.0, at(x, y)) + r * 0.3, r, 'cliffdark', rz=r * 0.75, n=8, rough=0.18, seed=i + 40 * side)
    if 1 <= k <= 2:
        for x, y in ((1.2, 1.9), (1.72, 1.82)):
            basket(x, y, z=FLOOR, full='clay' if k > 1 else None)
        for i in range(12):
            r = c.uniform(0.015, 0.035)
            box(c.uniform(1.62, 2.0), c.uniform(1.28, 1.66), r * 2, r * 1.6, r, 'cutface', z=FLOOR, turn=c.uniform(0, 90), bevel=0.004)
    if 2 < k < 3:
        for px in (0.98, 1.30, 1.66, 1.98):
            rod((px, FACE + 0.16, FLOOR), (px + c.uniform(-.01, .01), FACE + 0.15, FLOOR + 0.80), 0.012, 'woodup')
        for z in (0.36, 0.72):
            rod((0.92, FACE + 0.155, FLOOR + z), (2.05, FACE + 0.155, FLOOR + z), 0.010, 'wood')
            box(0.95, FACE + 0.075, 1.06, 0.07, 0.012, 'woodpale', z=FLOOR + z + 0.008, bevel=0.002)
        for i, (px, m) in enumerate(((1.06, 'white'), (1.17, 'white'), (1.84, 'red'), (1.92, 'green'), (1.89, 'black'))):
            bowl(px, 1.62 + 0.05 * (i % 2), 0.05 if m == 'white' else 0.028, 'pot', z=FLOOR, full=m)
    if k >= 3:
        with item():
            box(1.70, 1.40, 0.17, 0.11, 0.05, 'limeplain', z=FLOOR, bevel=0.006)
            loaf(1.75, 1.45, FLOOR + 0.05)
            loaf(1.80, 1.46, FLOOR + 0.05, kind='round')
            for px, py, s in ((1.93, 1.36, 0.95), (2.02, 1.40, 0.8), (1.97, 1.47, 0.7)):
                jar(px, py, s, 'potpale', z=FLOOR)
            box(1.06, 1.62, 0.24, 0.17, 0.006, 'reed', z=FLOOR, bevel=0.002)
    with working():
        if cut <= 0:
            person(1.46, 2.7, 'watch', 'n', wear='long', z=at(1.46, 2.7))
            person(1.12, 0.92, 'hammer', 'e', wear='loin', z=at(1.12, 0.92))
        elif cut < 1:
            person(1.3, FACE + 0.26, 'chisel', 'n', wear='loin', z=low, holds='mallet')
            person(1.68, FACE + 0.34, 'hammer', 'e', wear='loin', z=low, holds='mallet')
            person(1.98, 2.42, 'shoulder', 's', holds='basket', wear='loin', phase=0.2, z=at(1.98, 2.42))
        elif k < 2:
            person(1.3, FACE + 0.22, 'chisel', 'n', wear='loin', z=FLOOR, holds='mallet')
            person(1.86, 1.72, 'lift', 'w', wear='loin', z=FLOOR, holds='basket')
            person(1.46, 2.5, 'shoulder', 's', holds='basket', wear='loin', phase=0.2, z=at(1.46, 2.5))
        elif k < 2.4:
            person(1.46, 1.5, 'shoulder', 's', holds='basket', wear='loin', phase=0.6, z=FLOOR)
            person(1.46, 2.5, 'shoulder', 's', holds='basket', wear='loin', phase=0.2, z=at(1.46, 2.5))
        elif k < 3:
            person(1.14, FACE + 0.27, 'polish', 'n', wear='loin', z=FLOOR)
            person(1.78, FACE + 0.27, 'polish', 'n', wear='kilt', z=FLOOR)
        else:
            person(1.60, 1.66, 'pour', 'n', holds='jar', wear='priest', z=FLOOR)
            person(1.20, 1.70, 'mourn', 'n', woman=True, z=FLOOR)
