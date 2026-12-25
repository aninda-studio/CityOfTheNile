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
        q = r[up[0] + 1] if len(up) and up[0] + 1 < len(r) else 0.04
        out.append((cx + q * math.cos(a), cy + q * math.sin(a)))
    return out


def pond():
    return custom('pond', base='#5d5038', shade='#4a3f2c', light='#6f6248', bump=0.06, rough=0.05, grain=9)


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
