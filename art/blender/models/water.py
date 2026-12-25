# SPDX-License-Identifier: GPL-3.0-or-later
"""Water works: the water-hole, the flood marks on the bank, the shaduf."""
import math

import numpy as np

from nile import *
from nile.weather import field

# How deep the digging has got at each of the four pictures of a building site.
DUG = {'site0': 0.0, 'site1': 0.35, 'site2': 0.7, 'site3': 1.0}


def dug():
    return DUG.get(state(), 1.0)


def swell(x, y, wave, salt=0):
    """Smooth chance over the ground, about -1 to 1."""
    p = np.stack([np.ravel(x), np.ravel(y), np.zeros(np.size(x))], axis=1).astype(float)
    return field(p, wave, salt + 7 * variant()).reshape(np.shape(x))


def ramp(v, a, b):
    """0 below a, 1 above b, smooth between."""
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rim(height, cx, cy, reach, n=72):
    """The line round (cx, cy) just inside which `height` last stands above the ground: what to dig."""
    r = np.linspace(reach, 0.02, 90)
    out = []
    for i in range(n):
        a = math.tau * i / n
        z = height(cx + r * math.cos(a), cy + r * math.sin(a))
        up = np.flatnonzero((z > 0.003) & (np.append(z[1:], 1) > 0.003))
        q = r[up[0] + 1] if len(up) else r[int(np.argmax(z))]
        out.append((min(0.985, max(0.015, cx + q * math.cos(a))), min(0.985, max(0.015, cy + q * math.sin(a)))))
    return out


def dig_low(height, where, x0=0.0, y0=0.0, x1=1.0, y1=1.0, cell=0.02):
    """Opens the ground wherever `height` sinks under it, inside the area for which `where(x, y)` is true."""
    nx, ny = round((x1 - x0) / cell), round((y1 - y0) / cell)
    gx, gy = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1))
    low = (height(gx, gy) < 0.0025) & where(gx, gy)
    low = low[:-1, :-1] | low[1:, :-1] | low[:-1, 1:] | low[1:, 1:]
    for j in range(ny):
        i = 0
        while i < nx:
            k = i
            while k < nx and low[j, k]:
                k += 1
            if k > i:
                a, b, c, d = x0 + i * cell, y0 + j * cell, x0 + k * cell, y0 + (j + 1) * cell
                dig([(a, b), (c, b), (c, d), (a, d)])
            i = max(k, i + 1)


def apart(x, y, pts):
    """How far each point lies from the line through pts."""
    out = np.full(np.shape(x), 9.0)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        out = np.minimum(out, np.hypot(x - ax - t * dx, y - ay - t * dy))
    return out


def ribbon(pts, wide, z, m):
    """A flat strip along a line: water in a runnel."""
    v = []
    for i, (x, y) in enumerate(pts):
        ax, ay = pts[max(0, i - 1)]
        bx, by = pts[min(len(pts) - 1, i + 1)]
        n = math.hypot(bx - ax, by - ay)
        ox, oy = -(by - ay) / n * wide / 2, (bx - ax) / n * wide / 2
        v += [(x + ox, y + oy, z), (x - ox, y - oy, z)]
    mesh(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)], m, name='ribbon')


def pond():
    return custom('pond', base='#736a4e', shade='#5c543c', light='#877e60', bump=0.06, rough=0.05, grain=9)


def water(x, y, w, d, z):
    with paving():
        box(x, y, w, d, 0.01, pond(), z=z - 0.01, bevel=0)


# ---------------------------------------------------------------- the water-hole

def soils(low='#4a3c31', high='#bda27d', n=9, name='bank'):
    """Tones of mud from the water's edge up to the dry ground, close enough to each other to run together."""
    def hexa(v):
        return '#' + ''.join(f'{max(0, min(255, round(c))):02x}' for c in v)
    a, b = ([int(t[i:i + 2], 16) for i in (1, 3, 5)] for t in (low, high))
    out = []
    for i in range(n):
        t = (i / (n - 1)) ** 0.85
        mid = [p + (q - p) * t for p, q in zip(a, b)]
        custom(f'{name}{i}', base=hexa(mid), shade=hexa([c * 0.84 for c in mid]), light=hexa([c * 1.13 for c in mid]), bump=0.55, rough=0.45 + 0.45 * min(1, t * 2.2))
        out.append(f'{name}{i}')
    return out


def grains(x, y):
    """A number between -1 and 1 for each face, without any order: it breaks up the line between two tones."""
    v = np.sin(np.asarray(x) * 12989.8 + np.asarray(y) * 78233.1) * 43758.5
    return (v - np.floor(v)) * 2 - 1


def hole(cx, cy, rx, ry, deep, way, long=0.5, spoil=None, salt=0, level_=0.70, down=None, within=(0.01, 0.01, 0.99, 0.99)):
    """A hollow dug by hand down to the water. `way`: the side (degrees, 90 south) worn into a slope, which runs out
    `long` times further than the others; `spoil`: the side on which the dug mud lies as a low bank."""
    deep *= dug() if down is None else down
    if deep <= 0:
        return
    zw = -deep * level_

    def height(x, y):
        a = np.arctan2((y - cy) / ry, (x - cx) / rx)
        q = np.hypot((x - cx) / rx, (y - cy) / ry)
        q = q * (1 + 0.13 * swell(x, y, 0.23, salt) + 0.05 * swell(x, y, 0.08, salt + 1))
        toward = np.clip(np.cos(a - math.radians(way)), 0, 1) ** 3
        q = q / (1 + long * toward)
        side = ramp(q, 0.24, 1.02) * 0.80 + 0.20 * ramp(q, 0.5, 0.94)
        z = -deep * (1 - side) + 0.010 * swell(x, y, 0.06, salt + 6) * ramp(q, 0.3, 0.6)
        # what was dug out lies on one side; everywhere else the edge is trodden level and frays out into the ground
        lip = 0.009 + 0.003 * swell(x, y, 0.1, salt + 2)
        if spoil is not None:
            lip = lip + 0.075 * np.clip(np.cos(a - math.radians(spoil)), 0, 1) ** 2 * (1 + 0.6 * swell(x, y, 0.10, salt + 3))
        z = z + lip * ramp(q, 0.80, 1.05)
        far = q - 1.06
        fray = 0.007 * swell(x, y, 0.045, salt + 7) + 0.006 * swell(x, y, 0.02, salt + 8)
        return z + np.where(far > 0, fray * ramp(far, 0, 0.10) - (0.034 + lip) * ramp(far, 0.02, 0.62) - 0.1 * ramp(far, 0.45, 0.8), 0)

    def tone(x, y, z):
        a = np.arctan2(y - cy, x - cx)
        wet = np.clip(np.cos(a - math.radians(way)), 0, 1) ** 5      # the way up is always wet
        up = (z - zw) / (deep * level_ + 0.02) * 0.92 - 0.42 * wet + 0.22 * swell(x, y, 0.10, salt + 4) + 0.10 * swell(x, y, 0.035, salt + 5)
        if spoil is not None:
            up = np.where(z > 0.022, up - 0.16, up)
        return np.floor(np.clip(up, 0, 0.99) * 9 + 0.55 * grains(x, y))

    with paving():
        wide = 1.8 * (1 + long * 0.75)
        x0, x1 = max(within[0], cx - rx * wide), min(within[2], cx + rx * wide)
        y0, y1 = max(within[1], cy - ry * wide), min(within[3], cy + ry * wide)
        terrain(x0, y0, x1 - x0, y1 - y0, height, soils(), tone, cell=0.010, pit=True)
    dig(rim(height, cx, cy, 0.62))
    if dug() > 0.5:
        water(cx - rx * (1 + long * 0.5), cy - ry, 2 * rx * (1 + long * 0.5), 2 * ry, zw)
    return lambda x, y: float(height(np.array([x]), np.array([y]))[0])


def coil(x, y, r=0.035, turns=4):
    """Thin palm-fibre rope thrown down in rings."""
    c = rng(f'coil{x}')
    pts = []
    for i in range(turns * 14):
        a = i * math.tau / 14
        q = r * (1 - 0.10 * math.sin(i * 0.31) - 0.05 * c.random())
        pts.append((x + q * math.cos(a) + 0.004 * math.sin(i * 0.2), y + q * math.sin(a) * 0.9, 0.005 + 0.0045 * i / 14))
    tube(pts + [(x + r * 1.7, y + r * 0.6, 0.004), (x + r * 2.4, y + r * 0.2, 0.004)], 0.0034, 'rope', n=5)


def jar_place(x, y, n=3, size=1.25, salt=0):
    """Big round jars that keep the water cool, each in its ring of stones and mud."""
    c = rng(f'place{salt}')
    spots = [(0, 0), (0.155, 0.035), (0.05, 0.14), (-0.13, 0.10)][:n]
    with item():
        for i, (dx, dy) in enumerate(spots):
            px, py, s = x + dx, y + dy, size * c.uniform(0.86, 1.08)
            r = 0.05 * s
            lathe(px, py, [(r * 1.5, 0), (r * 1.35, 0.018), (r * 0.9, 0.028), (r * 0.7, 0.026)], 'mudplain', n=16)
            for k in range(8):
                a = k * math.tau / 8 + c.uniform(-0.2, 0.2)
                ball(px + r * 1.35 * math.cos(a), py + r * 1.3 * math.sin(a), 0.012, r * c.uniform(0.26, 0.42), 'rock', n=8, rough=0.2, seed=k + i)
            lathe(px, py, [(r * 0.3, 0), (r * 0.95, 0.045 * s), (r * 1.12, 0.085 * s), (r * 0.9, 0.122 * s), (r * 0.55, 0.142 * s), (r * 0.56, 0.152 * s), (r * 0.74, 0.158 * s),
                           (r * 0.62, 0.158 * s), (r * 0.45, 0.146 * s)], 'potpale' if i == 1 else 'pot', 0.012, n=20)
            if i == 0:
                lathe(px, py, [(r * 0.86, 0), (r * 0.8, 0.007), (0.004, 0.012)], 'reed', 0.012 + 0.158 * s, n=14)


def yoke(x, y, turn=0.0, size=0.9):
    """A carrying pole laid down with its two jars, in their rope slings."""
    a = math.radians(turn)
    with item():
        dx, dy = math.cos(a) * 0.17, math.sin(a) * 0.17
        rod((x - dx, y - dy, 0.012), (x + dx, y + dy, 0.02), 0.008, 'wood', n=7)
        for q in (-1, 1):
            jx, jy = x + dx * q * 0.95 - dy * 0.32, y + dy * q * 0.95 + dx * 0.32
            jar(jx, jy, size * (1.02 if q > 0 else 0.92))
            tube([(x + dx * q * 0.9, y + dy * q * 0.9, 0.02), (jx, jy, 0.10 * size), (jx + 0.02, jy + 0.03, 0.05), (jx + 0.05, jy + 0.05, 0.004)], 0.0032, 'rope', n=4)


@model('well', 1, 1, variants=3, uneven=0.7)
def well():
    v = variant()
    if v == 0:      # a round hole, the way down on the east; the jar place under a mat
        z = hole(0.38, 0.62, 0.28, 0.25, 0.25, way=15, long=0.55, spoil=235) or (lambda x, y: 0)
        jar_place(0.70, 0.27, 3)
        with fragile():
            pole_shade(0.60, 0.13, 0.31, 0.20, 0.36, over=0.035, post=0.010, slope=0.05)
            grass(0.10, 0.22, 0.07, 0.07, 60, 'leafdry')
            grass(0.17, 0.16, 0.05, 0.05, 40, 'reedgreen')
        with item():
            jar(0.70, 0.83, 0.85, z=max(0, z(0.70, 0.83)))
            coil(0.52, 0.93, 0.030)
        with working():
            person(0.59, 0.66, 'scoop', 'w', woman=True, holds='jar', z=z(0.59, 0.66))
            person(0.86, 0.66, 'head', 'n', woman=True, holds='jar', phase=0.3)
    elif v == 1:    # a long hole, worn down from the east by feet and donkeys; a tamarisk was spared beside it
        z = hole(0.34, 0.62, 0.26, 0.20, 0.23, way=0, long=0.95, spoil=250, salt=3) or (lambda x, y: 0)
        with fragile():
            tree(0.80, 0.24, 0.62, 0.20, 'tamarisk', seed=4)
            grass(0.10, 0.90, 0.06, 0.06, 60, 'reedgreen')
        jar_place(0.50, 0.22, 2, 1.35)
        yoke(0.70, 0.90, -8)
        with working():
            person(0.58, 0.63, 'scoop', 'w', holds='jar', wear='loin', z=z(0.58, 0.63))
            person(0.90, 0.56, 'yoke', 'n', holds='jar', wear='loin', phase=0.3)
    else:           # the old hole has silted up and grown over; the new one is dug beside it
        hole(0.215, 0.235, 0.155, 0.125, 0.045, way=60, long=0.15, salt=8, level_=1.0, down=1.0, within=(0.01, 0.01, 0.42, 0.42))
        with fragile():
            for i, (x, y) in enumerate(((0.16, 0.20), (0.25, 0.26), (0.26, 0.18), (0.14, 0.27), (0.20, 0.23))):
                grass(x, y, 0.065, 0.09, 70, 'reedgreen' if i % 2 else 'leaf', seed=i)
        z = hole(0.65, 0.63, 0.24, 0.25, 0.26, way=165, long=0.55, spoil=320, salt=5) or (lambda x, y: 0)
        jar_place(0.62, 0.17, 4, 1.1)
        with item():
            tall_jar(0.12, 0.86, 1.15, lid=None)
            tall_jar(0.19, 0.90, 1.1, lid=None)
            coil(0.40, 0.94, 0.030)
        with working():
            person(0.46, 0.70, 'scoop', 'e', holds='jar', wear='loin', z=z(0.46, 0.70))
            donkey(0.17, 0.62, 'w')


# ---------------------------------------------------------------- the shaduf

@model('shaduf', 1, 1, facings=('w', 'e', 'n', 's'), uneven=0.7)
def shaduf():
    """Free play only: a mud pillar, a pole rocking on it, a lump of mud against a bucket; a runnel leads to small beds."""
    side = facing()
    turn = {'w': lambda u, v: (1 - v, u), 'e': lambda u, v: (v, u), 's': lambda u, v: (u, v), 'n': lambda u, v: (u, 1 - v)}[side]
    back = {'w': lambda x, y: (y, 1 - x), 'e': lambda x, y: (y, x), 's': lambda x, y: (x, y), 'n': lambda x, y: (x, 1 - y)}[side]

    def at(u, v, z):        # u along the bank, v from the land (0) to the water (1)
        return (*turn(u, v), z)

    # the runnel: from beside the man, round the pillar, back to the beds
    run = [(0.60, 0.60), (0.73, 0.57), (0.80, 0.48), (0.81, 0.30), (0.80, 0.12)]
    deep, zw = 0.17 * dug(), -0.09

    def basin(u, v):
        """0 on the bank, 1 in the hollow from which the water is lifted; a cut leads to it from the river."""
        q = np.hypot((u - 0.40) / 0.29, (v - 0.845) / 0.125) * (1 + 0.09 * swell(u, v, 0.16, 5))
        cut = np.abs(u - 0.30 + 0.02 * swell(u, v, 0.1, 6)) / 0.05 + (v < 0.86) * 9
        return np.maximum(1 - ramp(q, 0.70, 1.0), 1 - ramp(cut, 0.7, 1.4)), q, cut

    def height(x, y):
        u, v = back(x, y)
        u, v = u + 0.012 * swell(x, y, 0.13), v + 0.012 * swell(x, y, 0.12, 1)
        bite, q, cut = basin(u, v)
        lip = np.maximum(1 - ramp(q, 1.22, 1.5), 1 - ramp(cut, 1.7, 2.6))
        z = -0.03 + lip * (0.040 + 0.006 * swell(x, y, 0.05, 2)) + 0.012 * swell(x, y, 0.045, 8) * (1 - lip) * (np.minimum(q, cut) < 2.2)
        z = z * (1 - bite) - deep * bite
        off = apart(u, v, run)
        z = np.maximum(z, np.where(off < 0.10, (0.027 + 0.013 * swell(x, y, 0.06, 9)) * ramp(off, 0.020, 0.042) * (1 - ramp(off, 0.046, 0.090)) + 0.013 - 0.05 * ramp(off, 0.06, 0.10), -1))
        # square beds between ridges on the land side
        bu, bv = (u - 0.04) / 0.235, (v - 0.04) / 0.17
        inside = ramp(u, 0.02, 0.05) * (1 - ramp(u, 0.73, 0.76)) * ramp(v, 0.02, 0.05) * (1 - ramp(v, 0.37, 0.40))
        ridge = np.minimum(np.abs(bu - np.round(bu)) * 0.235, np.abs(bv - np.round(bv)) * 0.17)
        bed_ = 0.012 + (0.024 + 0.006 * swell(x, y, 0.04, 7)) * (1 - ramp(ridge, 0.010, 0.030))
        return np.where(inside > 0, z + (bed_ - z) * inside, z)

    def tone(x, y, z):
        u, v = back(x, y)
        _, q, cut = basin(u, v)
        up = 0.90 - 0.62 * (1 - ramp(np.minimum(q, cut * 0.8), 1.0, 1.5)) - 0.3 * ramp(-z, 0.0, 0.08)
        up = up - 0.72 * (1 - ramp(apart(u, v, run), 0.022, 0.062))
        up = np.where((u > 0.03) & (u < 0.75) & (v < 0.39), np.where(z < 0.024, 0.26, 0.55), up) + 0.16 * swell(x, y, 0.08, 4)
        return np.floor(np.clip(up, 0, 0.99) * 9 + 0.55 * grains(x, y))

    with paving():
        terrain(0.01, 0.01, 0.98, 0.98, height, soils(), tone, cell=0.0105, pit=True)
        if dug() > 0.5:
            xs, ys = zip(*(turn(u, v) for u, v in ((0.06, 0.70), (0.72, 0.99))))
            water(min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys), zw)
            ribbon([turn(*p) for p in run], 0.052, 0.019, pond())
    if dug() > 0:
        def near(x, y):
            _, q, cut = basin(*back(x, y))
            return (q < 1.18) | ((cut < 1.6) & (back(x, y)[1] < 0.985))
        dig_low(height, near)
    c = rng('shaduf')
    # a tapering pillar of mud, thicker below, with the pole tied to a cross piece on its top
    u0, v0 = 0.40, 0.55
    px, py, _ = at(u0, v0, 0)
    lathe(px, py, [(0.088, 0), (0.074, 0.03), (0.062, 0.20), (0.054, 0.36), (0.048, 0.44), (0.030, 0.462)], 'mudplain', n=18)
    with core():
        rod(at(u0 - 0.055, v0, 0.468), at(u0 + 0.055, v0, 0.472), 0.012, 'wood', n=7)
    with fragile():
        # the pole hangs heavy end down: 0.33 behind the pillar, 0.40 out over the water
        def pole(t):        # t from -0.35 (weight) to 0.40 (bucket)
            return at(u0 + 0.012 * math.sin(t * 5), v0 + t, 0.488 + 0.30 * t - 0.30 * (t - 0.02) ** 2)
        tube([pole(-0.35 + 0.75 * i / 12) for i in range(13)], [0.017 - 0.009 * i / 12 for i in range(13)], custom('polewood', base='#8a5a3f', shade='#6b432e', light='#a27355', bump=0.4), n=8)
        for s in (-0.012, 0.012):
            a, b = pole(s), at(u0, v0, 0.462)
            tube([a, (a[0] + 0.02, a[1], a[2] - 0.012), b], 0.005, 'rope', n=5)
        w = pole(-0.31)
        ball(w[0], w[1], w[2] - 0.030, 0.062, 'muddark', rz=0.056, n=16, rough=0.05, seed=2)
        for s in (-0.018, 0.020):       # the bands that hold the lump
            q = pole(-0.31 + s)
            pts = []
            for i in range(13):
                a = math.tau * i / 12
                du = 0.0625 * math.sin(a)
                g = at(u0 + 0.012 * math.sin(-1.55) + du, v0 - 0.31 + s * 1.3, 0)
                pts.append((g[0], g[1], w[2] - 0.030 + 0.058 * math.cos(a)))
            tube(pts, 0.0055, 'linen', n=5)
        tip = pole(0.385)
        low = at(u0 + 0.012, v0 + 0.375, 0.115)
        rod(tip, low, 0.0042, 'rope', n=5)
        lathe(low[0], low[1], [(0.010, 0), (0.022, 0.018), (0.036, 0.055), (0.030, 0.055), (0.014, 0.018)], 'pot', low[2] - 0.058, n=14)
        # onions and lettuce in the beds
        for i in range(3):
            for j in range(2):
                if (i, j) == (2, 0):
                    continue        # one bed lies fallow
                for k in range(9):
                    gx, gy, _ = at(0.04 + 0.235 * (i + 0.5) + ((k % 3) - 1) * 0.062 + c.uniform(-.008, .008), 0.04 + 0.17 * (j + 0.5) + ((k // 3) - 1) * 0.044 + c.uniform(-.006, .006), 0)
                    if (i + j) % 2:
                        grass(gx, gy, 0.020, 0.052, 12, 'leaf', seed=k)
                    else:
                        bush(gx, gy, 0.021 * c.uniform(0.75, 1.2), 'fig', seed=k, h=0.036)
    with working():
        x, y, _ = at(u0 - 0.02, v0 + 0.17, 0)
        person(x, y, 'lift', {'w': 'w', 'e': 'e', 'n': 'n', 's': 's'}[side], wear='loin')


# ---------------------------------------------------------------- where the height of the flood is read

@model('nilometer', 1, 2, facings=('w', 'e', 'n', 's'), uneven=0.3)
def nilometer():
    """Open steps on a stone-faced bank, and level lines cut one above the other in a stone of the quay."""
    side = facing()
    deep = 0.46 * dug()
    zw = -0.27
    cut = deep > 0
    stone = 'sandstone'
    river = custom('river', base='#6b6549', shade='#575239', light='#807a5c', bump=0.12, rough=0.06, grain=7)

    def quay(x, y, w, d, top, back=True):
        """A block of masonry whose south face stands in the water and bears the lines."""
        block(x, y, w, d, top + 0.5, stone, z=-0.5, bevel=0.010)
        for i in range(max(2, round(w / 0.19))):        # the slabs on its top, one of them sunk
            n = max(2, round(w / 0.19))
            box(x - 0.008 + (w + 0.016) * i / n, y + 0.004, (w + 0.016) / n - 0.006, d + 0.012, 0.028, 'limeplain', z=top - (0.010 if i == 1 else 0.002), bevel=0.006)
        face = y + d
        c = rng('lines')
        groove = custom('groove', base='#6d5438', shade='#5a432b', light='#7d6346', bump=0.2)
        for i, z in enumerate((0.052, 0.012, -0.030, -0.062, -0.125, -0.178)):
            if z > top - 0.05:
                continue
            long = c.choice((0.15, 0.19, 0.24)) * min(1, w / 0.5)
            x0 = x + 0.05 + (w - 0.12 - long) * c.random()
            box(x0, face - 0.004, long, 0.0055, 0.0085, groove, z=z, bevel=0)
        # what the river leaves on the stone: dark and wet up to a hand above the water, then the grey of old mud
        for z0, z1, m in ((-0.5, zw + 0.05, custom('slime', base='#4c4531', shade='#3a3425', light='#5d553d', bump=0.4, rough=0.35)),
                          (zw + 0.05, zw + 0.115, custom('oldmud', base='#96805f', shade='#7f6a4c', light='#a9936f', bump=0.5))):
            n = max(6, round(w / 0.045))
            v, f = [], []
            for i in range(n + 1):
                px = x + w * i / n
                v += [(px, face + 0.0022, z0), (px, face + 0.0022, z1 + 0.016 * math.sin(i * 1.9 + z1 * 90) + c.uniform(-.006, .006))]
            f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
            with core():
                mesh(v, f, m, name='paint')

    if side == 'n':
        # the river lies to the north: the steps go down away from us, the marked stone stands beyond the water
        x0, x1, y0, y1 = 0.30, 0.62, 0.86, 1.72

        def height(x, y):
            px, py = x + 0.02 * swell(x, y, 0.2), y + 0.02 * swell(x, y, 0.2, 1)
            shore = ramp(py, 0.62, 1.02) + ramp(px, 0.80, 1.0) * (py > 0.2)
            z = -deep * (1 - np.clip(shore, 0, 1)) + 0.016 * ramp(shore, 0.8, 1.0)
            z = np.where((x > x0 - 0.05) & (x < x1 + 0.05) & (y > 0.8) & (y < y1), -deep, z)
            return z - 0.2 * ramp(py, 1.10, 1.45) + 0.007 * swell(x, y, 0.05, 3)
        steps = [(y1 - 0.095 * (i + 1), -0.046 * i) for i in range(10)]
        hole_ = [(0.03, 0.015), (0.985, 0.015), (0.985, 0.60), (0.90, 0.88), (x1 + 0.04, 0.97), (x1 + 0.03, y1 - 0.01), (x0 - 0.03, y1 - 0.01), (x0 - 0.04, 0.97), (0.03, 0.97)]
        with paving():
            terrain(0.02, 0.01, 0.97, 1.5, height, soils(), lambda x, y, z: np.floor(np.clip((z - zw + 0.02) / 0.30 + 0.2 * swell(x, y, 0.1, 4), 0, 0.99) * 9 + 0.5 * grains(x, y)), cell=0.0125, pit=True)
    else:
        # the steps go down along the bank towards us, beside the stone of the quay; the river lies on the open side
        x0, x1, y0, y1 = 0.13, 0.41, 0.34, 1.30
        south = side == 's'

        def height(x, y):
            px, py = x + 0.03 * swell(x, y, 0.22), y + 0.03 * swell(x, y, 0.22, 1)
            if south:
                shore = np.maximum(ramp(px, 0.74, 0.97), 1 - ramp(px, 0.03, 0.18))
            else:
                shore = np.maximum(ramp(py, 1.48, 1.80), (1 - ramp(px, 0.05, 0.24)) * ramp(py, 1.2, 1.3))
            z = -deep * (1 - shore) + 0.016 * ramp(shore, 0.8, 1.0)
            fall = ramp(py, 1.80, 1.98) if not south else 0
            return z - 0.05 * fall + 0.007 * swell(x, y, 0.05, 3)
        steps = [(y0 + 0.105 * i, -0.046 * i) for i in range(10)]
        if south:
            hole_ = [(x0 - 0.04, y0 + 0.01), (0.965, y0 + 0.01), (0.965, 1.985), (0.055, 1.985), (0.055, 1.24), (x0 - 0.04, 1.2)]
        else:
            hole_ = [(x0 - 0.04, y0 + 0.01), (0.965, y0 + 0.01), (0.985, 0.98), (0.985, 1.76), (0.80, 1.80), (0.30, 1.79), (0.09, 1.70), (0.075, 1.30), (x0 - 0.04, 1.2)]
        with paving():
            terrain(0.02, 1.0, 0.97, 0.985, height, soils(), lambda x, y, z: np.floor(np.clip((z - zw + 0.02) / 0.30 + 0.2 * swell(x, y, 0.1, 4), 0, 0.99) * 9 + 0.5 * grains(x, y)), cell=0.0125, pit=True)

    with mirrored(side == 'w'):
        if cut:
            dig(hole_)
        if dug() > 0.5:
            with paving():
                ys = (0.01, 1.1) if side == 'n' else (0.90, 1.985)
                box(0.05, ys[0], 0.935, ys[1] - ys[0], 0.01, river, z=zw - 0.01, bevel=0)
        c = rng('steps')
        long = 0.095 if side == 'n' else 0.105
        for i, (sy, z) in enumerate(steps):
            if i == 0:
                box(x0 - 0.02, sy, x1 - x0 + 0.04, long + 0.03, 0.04, 'limeplain', z=-0.022, bevel=0.008)
                continue
            m = 'limeplain' if z > zw - 0.01 else custom('slime', base='#4c4531', shade='#3a3425', light='#5d553d', bump=0.4, rough=0.35)
            with paving():
                box(x0 + c.uniform(-.004, .004), sy, x1 - x0, long + 0.012, z + 0.55, m, z=-0.55, bevel=0.010)
        # the walls that hold the bank on both sides of the steps
        if side == 'n':
            for x in (x0 - 0.085, x1):
                low_wall(x, 1.0, 0.085, 0.76, 0.05, stone, 'limeplain')
                box(x, 1.0, 0.085, 0.76, 0.5, stone, z=-0.5, bevel=0.006)
            quay(0.12, 0.13, 0.60, 0.26, 0.17)
        else:
            low_wall(x0 - 0.09, 0.32, 0.09, 0.92, 0.05, stone, 'limeplain')
            box(x0 - 0.09, 0.32, 0.09, 0.92, 0.5, stone, z=-0.5, bevel=0.006)
            quay(x1 + 0.005, 0.36, 0.55, 0.60, 0.11)
        with item():
            if side == 'n':
                rod((0.80, 1.30, 0), (0.77, 1.62, 0.012), 0.008, 'woodpale', n=6)
                tall_jar(0.20, 1.80, 0.9)
            else:
                rod((0.52, 0.52, 0.145), (0.86, 0.44, 0.145), 0.008, 'woodpale', n=6)   # the measuring rod
        with fragile():
            if side == 'n':
                reed_bed(0.80, 0.55, 0.12, 0.18, 26, 0.42)
            elif not south:
                reed_bed(0.10, 1.60, 0.20, 0.14, 30, 0.40)
                grass(0.62, 1.86, 0.06, 0.06, 50, 'reedgreen')
            else:
                reed_bed(0.80, 1.55, 0.14, 0.26, 34, 0.40)
        with working():
            if side == 'n':
                person((x0 + x1) / 2, 1.06, 'count', 'n', wear='long', hair='wig', holds='staff', z=steps[7][1])
            else:
                person((x0 + x1) / 2, steps[5][0] + 0.05, 'count', 'e', wear='long', hair='wig', holds='staff', z=steps[5][1])
