# SPDX-License-Identifier: GPL-3.0-or-later
"""Shaped ground: smooth chance, tones of wet and dry mud, runnels, and the opening of holes that `terrain` lines.

Import what you need by name: `from nile.earth import swell, ramp, soils`.
"""
import math

import numpy as np

from .materials import custom
from .shapes import mesh
from .stage import dig, variant
from .weather import field


def swell(x, y, wave, salt=0):
    """Smooth chance over the ground, about -1 to 1."""
    p = np.stack([np.ravel(x), np.ravel(y), np.zeros(np.size(x))], axis=1).astype(float)
    return field(p, wave, salt + 7 * variant()).reshape(np.shape(x))


def ramp(v, a, b):
    """0 below a, 1 above b, smooth between."""
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grains(x, y):
    """A number between -1 and 1 for each face, without any order: it breaks up the line between two tones."""
    v = np.sin(np.asarray(x) * 12989.8 + np.asarray(y) * 78233.1) * 43758.5
    return (v - np.floor(v)) * 2 - 1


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
