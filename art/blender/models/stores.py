# SPDX-License-Identifier: GPL-3.0-or-later
"""The storehouse (long vaulted magazines on one court) and the market (people and baskets on bare ground). Evidence: docs/research/visual/town-boats.md."""
import math

import numpy as np

from nile import *
from nile import materials, stage
from nile.shapes import ball, box, cylinder, heap, lathe, mesh, rod, sheet, terrain, tube

OWN = {
    'vaultold': dict(base='#b39d7c', shade='#97815f', light='#c6b190', kind='earth', bump=0.7),
    'vaultnew': dict(base='#a78d69', shade='#8f7653', light='#b79d79', kind='earth', bump=0.35),
    'vaultbare': dict(base='#94795a', shade='#775f44', light='#ab9070', bump=0.9),
    'doorred': dict(base='#8f4a34', shade='#743a28', light='#a6604a', kind='paint', bump=0.3),
    'sackcloth': dict(base='#cdb688', shade='#b09867', light='#dfcca4', bump=0.35),
    'onion': dict(base='#d9c9b4', shade='#b48f86', light='#efe6d8', bump=0.1),
    'greens': dict(base='#5f7a3a', shade='#465f2b', light='#829a55', bump=0.3),
    'cane': dict(base='#cfb173', shade='#ad8d4e', light='#e0c891', bump=0.5),
    'zigzag': dict(base='#5a3d28', shade='#46301f', light='#6d4d35', bump=0.3),
    'matold': dict(base='#b5a47c', shade='#93815a', light='#ccbc97', bump=0.8, fibre='x'),
    'sandal': dict(base='#cbb079', shade='#a98d57', light='#dcc697', bump=0.4),
}


def own(name):
    """A tone of this file (kept under a name of its own: all model files share one table), or the kit's."""
    return materials.custom('stores.' + name, **OWN[name]) and 'stores.' + name if name in OWN else name


# ---------------------------------------------------------------- storehouse

NORTH, FRONT, SPRING = 0.14, 1.98, 0.43
ROOMS = ((0.23, 0.80, 0.355), (1.11, 0.79, 0.385), (1.98, 0.79, 0.345))      # west wall's inner face, width, rise of the vault


def _hump(gx, room):
    """The curve of a mud-brick vault: steeper at the foot than a half circle, a little pointed by its own weight."""
    x, w, rise = room
    u = np.clip(np.abs((gx - x - w / 2) / (w / 2 + 0.045)), 0, 1)
    return SPRING + rise * (1 - u ** 2.25) ** 0.72


def vaults():
    """The three long vaults and the earth trodden into the hollows between them: one surface."""
    def bare(gx, gy, i, y0, y1, u0, u1):
        x, w, _ = ROOMS[i]
        edge = 0.035 * np.sin(gx * 47 + gy * 13) + 0.03 * np.sin(gy * 39 - gx * 21)
        u = (gx - x - w / 2) / (w / 2)
        return (gy > y0 + edge) & (gy < y1 + edge * 0.8) & (u > u0 + edge) & (u < u1 - edge)
    patches = ((0, 0.42, 0.72, -0.85, -0.15), (0, 1.42, 1.62, 0.1, 0.7), (2, 1.05, 1.42, -0.75, 0.15))

    def height(gx, gy):
        z = np.full_like(gx, SPRING + 0.014) + 0.008 * np.sin(gy * 9 + gx * 5)
        for i, room in enumerate(ROOMS):
            sag = 0.020 * np.sin(gy * 2.3 + i * 2.1) + 0.008 * np.sin(gy * 7.1 + i)
            z = np.maximum(z, _hump(gx, room) + sag * (_hump(gx, room) > SPRING + 0.1))
        ledge = np.minimum(np.minimum(gx - 0.124, 2.876 - gx), gy - NORTH + 0.012)       # the outer walls are capped and rounded by the same coat of mud
        z = np.where(ledge < 0.02, SPRING - 0.012, z)
        # chips, sherds and earth fill the hollows, higher in one than in the other
        for x, fill in ((1.07, 0.085), (1.94, 0.055)):
            z = np.maximum(z, SPRING + fill + 0.012 * np.sin(gy * 11 + x) + 0.008 * np.sin(gx * 60 + gy * 31) - 2.2 * np.maximum(0, np.abs(gx - x) - 0.10))
        for p in patches:        # where the coat of mud has gone, the rings of brick
            z = np.where(bare(gx, gy, *p), z - 0.010 - 0.006 * (np.sin(gy * 2 * math.pi / 0.032) > 0.55), z)
        return z

    def which(gx, gy, gz):
        t = np.where((gx > 1.06) & (gx < 1.95), 1, 0)       # the middle vault had its new coat this year
        for p in patches:
            t = np.where(bare(gx, gy, *p), 2, t)
        return t
    if state() == 'hurt':       # one vault breaks at its front corner, the others stand
        stage.mass(1.96, NORTH, 0.86, FRONT - NORTH, SPRING + 0.32, vault=0.0)
    else:
        stage.mass(0.12, NORTH, 2.76, FRONT - NORTH, SPRING + 0.36)
    if state() == 'site3':      # the vaults are laid last, ring upon ring from the north wall
        with only('site'):
            for (x, w, rise), y1 in zip(ROOMS, (1.52, 0.78)):
                def laid(gx, gy, room=(x, w, rise), y1=y1):
                    lean = y1 - 0.16 * (_hump(gx, room) - SPRING) / room[2]
                    return np.where((gx > room[0] - 0.045) & (gx < room[0] + room[1] + 0.045) & (gy < lean), _hump(gx, room) - 0.012 - 0.007 * (np.sin(gy * 2 * math.pi / 0.032) > 0.5), -1)
                terrain(x - 0.05, NORTH + 0.02, w + 0.1, y1, laid, own('vaultbare'), cell=0.013)
                arch = [x - 0.03 + (w + 0.06) * i / 24 for i in range(25)]
                tube([(px, y1 - 0.16 * (float(_hump(np.array(px), (x, w, rise))) - SPRING) / rise, float(_hump(np.array(px), (x, w, rise))) - 0.032) for px in arch], 0.021, own('vaultbare'), n=6)
    with core():
        shell = terrain(0.124, NORTH - 0.012, 2.752, FRONT - NORTH - 0.03, height, [own('vaultold'), own('vaultnew'), own('vaultbare')], which=which, cell=0.018 if state() == 'hurt' else 0.013, name='vaults')
        if shell:       # one brick thick, so that a break in it shows an edge
            thick = shell.modifiers.new('thick', 'SOLIDIFY')
            thick.thickness, thick.offset = 0.034, -1
        for x, w, rise in ROOMS:
            for k, y in enumerate((0.62, 1.42)):            # the only light: round holes in the crown, 60 cm wide
                y += 0.05 * (x > 1) - 0.07 * (x > 1.9)
                top = SPRING + rise + 0.004 + 0.020 * math.sin(y * 2.3 + ROOMS.index((x, w, rise)) * 2.1)
                cx = x + w / 2
                lathe(cx, y, [(0.092, -0.02), (0.084, 0.012), (0.066, 0.016), (0.058, 0.006)], own('vaultnew'), top, n=20)
                lathe(cx, y, [(0.060, 0), (0.058, 0.002)], 'dark', top + 0.006, n=18)
                if (x < 1) == (k == 0) and not 1 < x < 1.9:                # stopped with a slab against the damp
                    box(cx - 0.075, y - 0.07, 0.15, 0.13, 0.019, 'rock', z=top + 0.013, turn=14 - 30 * k, tilt=3, bevel=0.006)


def gable(room, y, thick=0.095):
    """The short wall of one room towards the court, following the curve of its vault."""
    x, w, rise = room
    outline = [(x - 0.055, 0.0), (x - 0.055, SPRING + 0.05)]
    for i in range(25):
        px = x - 0.045 + (w + 0.09) * i / 24
        outline.append((px, float(_hump(np.array(px), room)) + 0.038))
    outline += [(x + w + 0.055, SPRING + 0.05), (x + w + 0.055, 0.0)]
    k = len(outline)
    v = [(px, y - thick, pz) for px, pz in outline] + [(px, y, pz) for px, pz in outline]
    mesh(v, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], 'mud', 0.012, name='gable')


def lattice(cx, y, z, r):
    """The upper part of the vault's end: an opening closed by bars of wood."""
    n = 14
    arch = [(cx - r * math.cos(math.pi * i / n), z + r * 0.92 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    with core():
        mesh([(a, y + 0.002, b) for a, b in arch] + [(a, y - 0.03, b) for a, b in arch], [tuple(range(n + 1)), tuple(range(n + 1, 2 * n + 2))] + [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], 'dark', name='opening')
        tube([(a, y + 0.004, b) for a, b in arch], 0.0085, 'mudplain', n=6)
        for i in range(1, 7):
            px = cx - r + 2 * r * i / 7
            rod((px, y + 0.006, z), (px, y + 0.006, z + 0.92 * math.sqrt(max(0, r * r - (px - cx) ** 2))), 0.0062, 'woodup', n=6)
        rod((cx - r - 0.012, y + 0.008, z), (cx + r + 0.012, y + 0.008, z), 0.0095, 'wood', n=6)
        rod((cx - r * 0.8, y + 0.011, z + r * 0.46), (cx + r * 0.8, y + 0.011, z + r * 0.46), 0.0055, 'wood', n=6)


def sealed(x, y, z=0.2):
    """A cord round a small peg, closed with a lump of stamped clay."""
    rod((x, y, z), (x, y + 0.035, z), 0.007, 'wood', n=6)
    tube([(x - 0.045, y + 0.006, z + 0.006), (x - 0.02, y + 0.018, z - 0.002), (x + 0.004, y + 0.026, z + 0.003), (x - 0.02, y + 0.02, z - 0.012), (x - 0.045, y + 0.006, z - 0.008)], 0.003, 'rope', n=4)
    ball(x + 0.002, y + 0.036, z - 0.004, 0.0135, 'clay', n=9, rough=0.1)


def store_jars(points, m='potpale', salt=0):
    """Big round-bottomed jars, each upright in its own small hollow in the floor, tied down and stopped with clay."""
    c = rng(f'store{salt}')
    for x, y in points:
        s = c.uniform(0.9, 1.12)
        lathe(x, y, [(0.062 * s, 0), (0.058 * s, 0.008), (0.046 * s, 0.006)], 'mudfoot', n=16)
        lathe(x, y, [(0.030 * s, 0), (0.053 * s, 0.028 * s), (0.058 * s, 0.066 * s), (0.050 * s, 0.108 * s), (0.028 * s, 0.134 * s), (0.024 * s, 0.150 * s), (0.031 * s, 0.160 * s), (0.024 * s, 0.161 * s)], m, 0.002, n=18)
        if c.random() < 0.8:
            lathe(x, y, [(0.034 * s, 0), (0.036 * s, 0.012), (0.022 * s, 0.026), (0.003, 0.030)], 'clay', 0.156 * s, n=14)


def full_sack(x, y, z=0.0, turn=0.0, size=1.0):
    """A full sack lying down, its neck tied."""
    a = math.radians(turn)
    v, f, n, rows = [], [], 14, 9
    c = rng(f'sack{x}{y}')
    for i in range(rows):
        t = i / (rows - 1)
        r = size * 0.043 * (0.55 + 0.45 * math.sin(math.pi * min(1, t * 0.95 + 0.1))) if t < 0.86 else size * (0.013 if t < 0.95 else 0.024)
        for k in range(n):
            q = math.tau * k / n
            u, w, up = (t - 0.5) * 0.2 * size, r * 1.22 * math.cos(q) * c.uniform(0.96, 1.04), r * 0.82 * math.sin(q)
            v.append((x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a), z + 0.035 * size + up))
    f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(rows - 1) for k in range(n)]
    mesh(v, f + [tuple(range(n)), tuple(range((rows - 1) * n, rows * n))], own('sackcloth'), smooth=True, name='sack')


def rolled_mats(x, y, n, length=0.3, m='reedx'):
    c = rng(f'rolls{x}')
    for i in range(n):
        k, row = (i, 0) if i < 3 else (i - 2.5, 1)
        py, pz, r = y + k * 0.052, 0.024 + row * 0.042, 0.025 * c.uniform(0.85, 1.1)
        long = length * c.uniform(0.85, 1.08)
        rod((x, py, pz), (x + long, py + c.uniform(-0.008, 0.008), pz), r, m, n=12)
        rod((x + long, py, pz), (x + long + 0.002, py, pz), r * 0.5, 'dark', n=8)
        for t in (0.25, 0.75):
            rod((x + long * t, py, pz), (x + long * t + 0.007, py, pz), r * 1.07, 'rope', n=12)


@model('storehouse', 3, 3)
def storehouse():
    # the court first: its gate is the way in
    court(0.12, 1.94, 2.76, 0.94, 0.27, 'mud', gate=(1.22, 0.42), sides='wes')
    # outer walls thick, inner ones shared by two rooms
    block(0.12, NORTH, 0.11, FRONT - NORTH - 0.02, SPRING - 0.004, 'mud', lean=0.006)
    block(2.77, NORTH, 0.11, FRONT - NORTH - 0.02, SPRING - 0.004, 'mud', lean=0.006)
    (box if state() == 'hurt' else block)(0.13, NORTH - 0.02, 2.74, 0.11, SPRING - 0.004, 'mud', lean=0.006)     # where it breaks nobody would see it
    for x, w in ((1.03, 0.08), (1.90, 0.08)):
        box(x, NORTH + 0.06, w, FRONT - NORTH - 0.12, SPRING, 'mud')
    vaults()
    for i, room in enumerate(ROOMS):
        gable(room, FRONT)
        gable(room, NORTH + 0.09, 0.08)
        cx = room[0] + room[1] / 2 + (0.02, -0.03, 0.03)[i]
        doorway(cx - 0.085, FRONT, 0.17, 0.35, own('doorred'), shut=True if i == 2 else None, leaf='woodup')
        lattice(cx, FRONT, 0.475, 0.155)
    with item():
        sealed(ROOMS[2][0] + ROOMS[2][1] / 2 + 0.03 + 0.105, FRONT, 0.19)
    # a narrow porch on thin wooden columns along the west side of the court
    with fragile():
        for y in (2.12, 2.42, 2.72):
            rod((0.47, y, 0), (0.47, y, 0.40), 0.0145, 'woodup', r2=0.012)
            rod((0.17, y, 0.402), (0.52, y, 0.412), 0.011, 'wood')
        rod((0.47, 2.06, 0.405), (0.47, 2.78, 0.405), 0.012, 'wood')
        c = rng('porch')
        n = 64
        reeds([((0.155, 2.05 + 0.74 * i / n, 0.424 + c.uniform(0, 0.006)), (0.535 + c.uniform(-0.02, 0.025), 2.05 + 0.74 * i / n + c.gauss(0, 0.004), 0.424 + c.uniform(0, 0.006))) for i in range(n)], 'reedx', thick=0.0075, seed='porch')
        for x in (0.24, 0.45):
            rod((x, 2.05, 0.441), (x, 2.79, 0.441), 0.0045, 'rope', n=5)
    with item():
        store_jars([(0.26, 2.14 + 0.128 * i) for i in range(5)], salt=1)
        store_jars([(2.74 - 0.004 * i, 2.16 + 0.13 * i) for i in range(4)], 'pot', salt=2)
        store_jars([(2.61, 2.24), (2.60, 2.38)], 'potpale', salt=3)
        # sacks set down on their way to the middle door
        for k, (x, y, z, t) in enumerate(((1.84, 2.12, 0, 78), (1.94, 2.13, 0, 96), (2.04, 2.11, 0, 84), (1.89, 2.13, 0.066, 90), (2.02, 2.30, 0, 20))):
            full_sack(x, y, z, t, 1.0 - 0.06 * (k % 3))
        chest(1.02, 2.10, 0.19, 0.11, 0.095, 'wood', 'red')
        chest(1.04, 2.24, 0.16, 0.10, 0.08, 'woodpale', 'white')
        rolled_mats(2.12, 2.56, 5)
        for x, y, r in ((1.02, 2.46, 0.062), (1.13, 2.52, 0.05)):
            basket(x, y, r, 0.07, 'dates' if r > 0.055 else None)
        bale(2.30, 2.12, 0.16, 0.11, 0.075)
        bale(2.31, 2.14, 0.15, 0.10, 0.065, z=0.075, turn=6)
        # broken sealings swept from the sill of the first door
        for i in range(16):
            a, q = c_store(i)
            ball(0.80 + a, 2.09 + q, 0.004, 0.0085, 'clay', rz=0.006, n=7, rough=0.2, seed=i)
    with working():
        person(0.86, 2.20, 'write', 's', wear='long', hair='wig')
        person(1.55, 2.32, 'shoulder', 'n', wear='loin', holds='sack', phase=0.3)


def c_store(i):
    c = rng(f'seal{i}')
    return c.gauss(0, 0.05), abs(c.gauss(0, 0.03))


# ---------------------------------------------------------------- market

def mat_shade(corners, heights, m='matold', worn=0.10, salt=0):
    """A mat tied on four poles, no two of them alike: corners in order round the edge."""
    c = rng(f'shade{salt}')
    tops = []
    for (x, y), h in zip(corners, heights):
        lx, ly = c.uniform(-0.025, 0.025), c.uniform(-0.02, 0.02)
        rod((x, y, 0), (x + lx, y + ly, h + 0.05), 0.0125, 'woodup', r2=0.0095)
        tops.append((x + lx, y + ly, h))
    a, b, d, e = tops[0], tops[1], tops[2], tops[3]
    mix = lambda p, q, t: tuple(p[k] + (q[k] - p[k]) * t for k in range(3))  # noqa: E731
    for p, q in ((a, b), (e, d)):
        rod(mix(p, q, -0.08), mix(p, q, 1.08), 0.0085, 'wood')
    long = math.dist(a[:2], b[:2])
    n = round(long / 0.0095)
    new, old = [], []
    for i in range(n + 1):
        t = -0.05 + 1.1 * i / n
        p, q = mix(a, b, t), mix(e, d, t)
        s0, s1 = -c.uniform(0.02, 0.10), 1 + c.uniform(0.02, 0.10)
        if c.random() < worn:
            s1 = c.uniform(0.5, 0.95)
        r, s = mix(p, q, s0), mix(p, q, s1)
        dip = 0.018 * math.sin(math.pi * min(1, max(0, t)))
        line = ((r[0], r[1], r[2] + 0.012 - dip), (s[0], s[1], s[2] + 0.012 - dip))
        (old if c.random() < 0.35 else new).append(line)
    reeds(new, own(m), thick=0.0068, seed=f'new{salt}')
    reeds(old, 'thatch', thick=0.0066, seed=f'old{salt}')
    for t in (0.06, 0.37, 0.66, 0.95):
        p, q = mix(a, e, t), mix(b, d, t)
        tube([(*mix(p, q, k / 6)[:2], mix(p, q, k / 6)[2] + 0.026 - 0.018 * math.sin(math.pi * k / 6)) for k in range(7)], 0.0038, 'rope', n=5)


def big_basket(x, y, r=0.085, h=0.085, full='loaves', tall=False):
    """The round coiled basket of the market scene at Abusir: on a low foot, a dark zigzag round its rim."""
    if tall:
        h, r = 0.15, r * 0.82
    lathe(x, y, [(r * 0.55, 0), (r * 0.52, 0.012), (r * 0.7, 0.018), (r * 0.94, h * 0.55), (r, h * 0.94), (r * 0.97, h), (r * 0.88, h * 0.98), (r * 0.82, h * 0.7)], own('cane'), n=26)
    n = 26
    tube([(x + (r * 1.0 + 0.001) * math.cos(math.tau * i / n), y + (r * 1.0 + 0.001) * math.sin(math.tau * i / n), h * (0.90 if i % 2 else 0.62)) for i in range(n + 1)], 0.0034, own('zigzag'), n=5)
    if tall:
        for s in (-1, 1):
            tube([(x + s * r, y - 0.018, h * 0.8), (x + s * r * 1.32, y - 0.012, h * 0.95), (x + s * r * 1.32, y + 0.012, h * 0.95), (x + s * r, y + 0.018, h * 0.8)], 0.006, own('zigzag'), n=5)
    goods(x, y, r * 0.8, h * 0.9, full)


def goods(x, y, r, z, what):
    c = rng(f'goods{x:.2f}{y:.2f}')
    lathe(x, y, [(r, 0), (r * 0.6, r * 0.16), (0.003, r * 0.22)], {'loaves': 'bread', 'onions': own('onion'), 'greens': own('greens'), 'figs': 'dates', 'fish': 'fish'}[what], z - 0.012, n=16)
    if what == 'fish':
        for i in range(9):
            a, q = c.uniform(0, math.pi), r * 0.62 * math.sqrt(c.random())
            t = c.uniform(0, math.tau)
            px, py = x + q * math.cos(t), y + q * math.sin(t)
            fish(px, py, z + 0.012 + 0.012 * (1 - q / r) + 0.003 * (i % 3), 0.075, math.degrees(a))
        return
    n, s, m = {'loaves': (13, 0.30, 'bread'), 'onions': (26, 0.20, own('onion')), 'figs': (34, 0.16, 'dates'), 'greens': (0, 0, '')}[what]
    for i in range(n):
        q, a = r * 0.86 * math.sqrt((i + 0.4) / n), i * 2.4
        ball(x + q * math.cos(a), y + q * math.sin(a), z + 0.010 + (1 - q / r) * r * 0.30, r * s * c.uniform(0.85, 1.12), m, rz=r * s * (0.55 if what == 'loaves' else 0.9), n=9)
    if what == 'greens':
        bunches(x, y, r, z, 9)


def bunches(x, y, r, z, n, long=0.07):
    """Lettuce and leeks in bunches: white stalks, green blades."""
    c = rng(f'greens{x:.2f}{y:.2f}')
    leaf, stalk = [], []
    for i in range(n):
        q, a, t = r * 0.7 * math.sqrt((i + 0.5) / n), i * 2.4, c.uniform(-0.5, 0.5)
        px, py = x + q * math.cos(a), y + q * math.sin(a) * 0.9
        for _ in range(12):
            u, w = c.gauss(0, 0.008), c.uniform(0.003, 0.022)
            dx, dy = math.cos(t + c.gauss(0, 0.14)), math.sin(t + c.gauss(0, 0.14))
            m = (px + u, py + u * 0.6)
            leaf.append(((m[0], m[1], z + w), (m[0] + dx * long, m[1] + dy * long, z + w * 0.8 + 0.004)))
            stalk.append(((m[0] - dx * long * 0.35, m[1] - dy * long * 0.35, z + w), (m[0] + dx * 0.004, m[1] + dy * 0.004, z + w)))
    reeds(leaf, own('greens'), thick=0.0068, seed=f'leaf{x}')
    reeds(stalk, own('onion'), thick=0.0055, seed=f'stalk{x}')


def fish(x, y, z, long=0.09, turn=0.0):
    a = math.radians(turn)
    v, f, rows, n = [], [], 7, 8
    for i in range(rows):
        t = i / (rows - 1)
        w = long * 0.17 * math.sin(math.pi * min(1, t * 0.9 + 0.06)) ** 0.75 + 0.001
        for k in range(n):
            q = math.tau * k / n
            u, s, up = (t - 0.5) * long * 0.86, w * math.cos(q), w * 0.5 * math.sin(q)
            v.append((x + u * math.cos(a) - s * math.sin(a), y + u * math.sin(a) + s * math.cos(a), z + up))
    f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(rows - 1) for k in range(n)]
    mesh(v, f + [tuple(range(n)), tuple(range((rows - 1) * n, rows * n))], 'fish', smooth=True, name='fish')
    e, g = (0.33 * long, 0.52 * long), 0.12 * long
    p = [(e[0], 0), (e[1], g), (e[1], -g)]
    mesh([(x + u * math.cos(a) - s * math.sin(a), y + u * math.sin(a) + s * math.cos(a), z + 0.002) for u, s in p], [(0, 1, 2)], 'fish', name='tail')


def folded_linen(x, y, n, w=0.13, d=0.09):
    c = rng(f'linen{x}{y}')
    for i in range(n):
        box(x + c.uniform(-0.005, 0.005), y + c.uniform(-0.005, 0.005), w * c.uniform(0.93, 1.05), d * c.uniform(0.93, 1.05), 0.016, 'linen', z=0.008 + i * 0.0165, turn=c.uniform(-5, 5), bevel=0.0065)


def ground_mat(x, y, w, d, turn=0.0, m='matold'):
    c = rng(f'mat{x}{y}')
    a, n = math.radians(turn), round(d / 0.0105)

    def at(u, v):
        return (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), 0.003)
    reeds([(at(-w / 2 + c.uniform(-0.008, 0.008), -d / 2 + d * i / n), at(w / 2 + c.uniform(-0.008, 0.008), -d / 2 + d * i / n + c.gauss(0, 0.002))) for i in range(n + 1)], own(m), thick=0.0062, seed=f'mat{x}{y}')


def sandals(x, y, pairs, turn=0.0):
    c = rng(f'sandals{x}')
    for i in range(pairs):
        for s in (0, 1):
            a = math.radians(turn + 90 + c.uniform(-8, 8))
            cx, cy = x + (i * 0.062 + s * 0.026), y + c.uniform(-0.006, 0.006)
            p = [(-0.028, -0.008), (0.0, -0.0095), (0.026, -0.011), (0.031, 0), (0.026, 0.011), (0.0, 0.0095), (-0.028, 0.008), (-0.031, 0)]
            v = [(cx + u * math.cos(a) - w * math.sin(a), cy + u * math.sin(a) + w * math.cos(a), 0.010 + t) for t in (0, 0.004) for u, w in p]
            mesh(v, [tuple(range(8)), tuple(range(8, 16))] + [(k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k) for k in range(8)], own('sandal'), name='sandal')


def beads(x, y, n, turn=0.0):
    """Strings of beads laid out side by side."""
    c = rng(f'beads{x}')
    for i in range(n):
        m, r = ('turquoise', 'white', 'red', 'blue')[i % 4], 0.021 * c.uniform(0.85, 1.2)
        cx, cy = x + 0.05 * (i % 3), y + 0.055 * (i // 3)
        tube([(cx + r * math.cos(math.tau * k / 14), cy + r * 1.25 * math.sin(math.tau * k / 14), 0.013) for k in range(15)], 0.0042, m, n=5)


def oil_jars(points):
    """Small stone vessels of scented oil, tied down with a scrap of cloth."""
    for i, (x, y) in enumerate(points):
        s = 0.9 + 0.25 * ((i * 7) % 3) / 2
        lathe(x, y, [(0.012 * s, 0), (0.019 * s, 0.018 * s), (0.021 * s, 0.040 * s), (0.013 * s, 0.050 * s), (0.017 * s, 0.056 * s)], 'limeplain', n=14)
        lathe(x, y, [(0.018 * s, 0), (0.016 * s, 0.006), (0.004, 0.009)], 'linen', 0.054 * s, n=12)


def fan(x, y, turn=0.0, r=0.034):
    """A round fan of plaited palm leaf with a short handle, lying down."""
    a = math.radians(turn)
    lathe(x, y, [(r, 0), (r * 0.98, 0.003), (r * 0.8, 0.004)], own('sandal'), 0.010, n=18)
    rod((x + r * 0.7 * math.cos(a), y + r * 0.7 * math.sin(a), 0.014), (x + r * 2.4 * math.cos(a), y + r * 2.4 * math.sin(a), 0.010), 0.0042, 'woodpale', n=6)


def litter(x, y, r, n, m, size=0.012):
    """Onion skins, leaves and straw trodden into the ground where people have stood all morning."""
    c = rng(f'litter{x}{y}')
    lines = []
    for _ in range(n):
        q, a, t = r * math.sqrt(c.random()), c.uniform(0, math.tau), c.uniform(0, math.pi)
        k = size * c.uniform(0.4, 1.4)
        px, py = x + q * math.cos(a), y + q * math.sin(a) * 0.8
        lines.append(((px, py, 0.002), (px + k * math.cos(t), py + k * math.sin(t), 0.003)))
    reeds(lines, own(m), thick=0.0036, seed=f'litter{x}{y}')


SHADES = (([(0.20, 0.32), (0.84, 0.22), (0.90, 0.62), (0.25, 0.72)], (0.40, 0.41, 0.34, 0.32)),
          ([(1.02, 0.20), (1.56, 0.30), (1.50, 0.62), (0.97, 0.54)], (0.38, 0.39, 0.31, 0.32)))


def new_market():
    """Nothing is built here: poles and mats are brought, the shade is put up, and the first baskets come. Returns False where
    the market is held."""
    step = building()
    if step is None:
        return False
    v = variant()
    corners, heights = SHADES[v]
    x, y = ((0.55, 1.00), (1.26, 0.86))[v]
    with only('site'):
        if step in (1, 2):
            for i in range(3 - step):
                rod((x - 0.24, y + 0.10 + 0.05 * i, 0.014), (x + 0.26, y + 0.12 + 0.045 * i, 0.014), 0.012, 'woodup')
            reed_bundle(x + 0.02, y, 0.52, 0.036, 'reed', turn=4)
            person(x - 0.05, y + 0.28, 'bundle', 'n', wear='loin')
        if step == 2:
            for (px, py), h in zip(corners, heights):
                rod((px, py, 0), (px, py, h + 0.05), 0.0125, 'woodup', r2=0.0095)
        if step == 3:
            mat_shade(corners, heights, salt=3 * v)
            big_basket(x - 0.15, y - 0.06, 0.088, full='onions')
            big_basket(x + 0.06, y - 0.03, 0.078, full='greens')
    return True


@model('market', 2, 2, variants=2, site='own')
def market():
    # no building: sellers on bare ground behind their baskets, gaps between them, the middle left to those who buy
    if new_market():
        return
    if variant() == 0:
        with fragile():
            mat_shade(*SHADES[0], salt=0)
        with item():
            big_basket(0.36, 0.92, 0.092, full='loaves')
            big_basket(0.57, 0.95, 0.078, full='loaves')
            big_basket(0.76, 0.84, 0.085, full='figs')
            litter(0.55, 1.06, 0.22, 30, 'cane')
            bunches(1.22, 0.42, 0.13, 0.002, 14)
            big_basket(1.42, 0.40, 0.09, full='greens')
            big_basket(1.19, 0.24, 0.07, full='onions')
            litter(1.30, 0.58, 0.25, 60, 'greens')
            big_basket(1.76, 0.84, 0.095, full='fish', tall=True)
            box(1.50, 0.90, 0.17, 0.09, 0.016, 'woodpale', turn=8, bevel=0.004)
            fish(1.58, 0.945, 0.026, 0.12, 12)
            fish(1.60, 1.04, 0.008, 0.11, -20)
            fish(1.68, 1.06, 0.008, 0.095, 35)
            ground_mat(0.46, 1.52, 0.56, 0.25, -5)
            folded_linen(0.21, 1.46, 7)
            folded_linen(0.36, 1.50, 4, 0.11, 0.08)
            sandals(0.52, 1.49, 3)
            fan(0.56, 1.59, 40)
            jars([(1.52, 1.52), (1.63, 1.50), (1.74, 1.56), (1.57, 1.63), (1.69, 1.67)], 'pot', 0.95)
            jars([(1.42, 1.60)], 'potpale', 1.15)
            big_basket(1.06, 1.68, 0.088, full='onions')
            big_basket(1.21, 1.74, 0.062, full='figs')
        with working():
            person(0.47, 0.78, 'sit', 's', woman=True)
            person(0.47, 1.16, 'talk', 'n')
            person(1.58, 0.78, 'split', 's', wear='loin')
            person(1.56, 1.22, 'stand', 'n', woman=True, holds='basket')
            person(0.80, 1.52, 'squat', 'w')
    else:
        with fragile():
            mat_shade(*SHADES[1], salt=3)
            mat_shade([(0.18, 0.86), (0.56, 0.78), (0.62, 1.10), (0.23, 1.18)], (0.38, 0.37, 0.30, 0.29), m='cane', worn=0.2, salt=5)
        with item():
            big_basket(1.12, 0.80, 0.092, full='onions')
            big_basket(1.33, 0.83, 0.078, full='greens')
            bunches(1.52, 0.80, 0.09, 0.002, 8)
            litter(1.25, 0.98, 0.24, 55, 'greens')
            big_basket(0.28, 1.36, 0.088, full='loaves')
            big_basket(0.48, 1.34, 0.076, full='loaves')
            big_basket(0.24, 0.34, 0.092, full='fish', tall=True)
            big_basket(0.70, 0.30, 0.075, full='fish')
            box(0.37, 0.38, 0.17, 0.09, 0.016, 'woodpale', turn=-7, bevel=0.004)
            fish(0.45, 0.425, 0.026, 0.12, -12)
            fish(0.44, 0.52, 0.008, 0.10, 20)
            ground_mat(1.54, 1.40, 0.54, 0.27, 6)
            folded_linen(1.29, 1.29, 6)
            oil_jars([(1.51 + 0.052 * i, 1.33 + 0.02 * (i % 2)) for i in range(5)])
            beads(1.47, 1.42, 6)
            fan(1.68, 1.46, 60)
            jars([(1.78, 0.98), (1.82, 1.10)], 'pot', 1.0)
            big_basket(0.72, 1.72, 0.09, full='figs')
            big_basket(0.92, 1.74, 0.07, full='onions')
            jars([(0.40, 1.70), (0.50, 1.75), (0.44, 1.60)], 'pot', 0.9)
        with working():
            person(1.24, 0.68, 'sit', 's', woman=True)
            person(1.20, 1.06, 'talk', 'n')
            person(1.56, 1.66, 'squat', 'n')
            person(0.46, 0.28, 'split', 's', wear='loin')
            person(0.60, 0.66, 'stand', 'n', woman=True, holds='basket')
