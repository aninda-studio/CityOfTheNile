# SPDX-License-Identifier: GPL-3.0-or-later
"""Raw materials: reeds, bricks, wood, stone."""
import contextlib
import math

import numpy as np

from nile import *
from nile import stage
from nile.earth import apart, dig_low, grains, ramp, ribbon, soils, swell
from nile.flesh import cloud, skin
from nile.stage import mass as note_mass
from nile.plants import blades, stems

DUG = {'site0': 0.0, 'site1': 0.4, 'site2': 0.75, 'site3': 1.0}


def dug():
    return DUG.get(state(), 1.0)


def many(boxes, m, name='bricks'):
    """Hundreds of small blocks as one object. boxes: (middle x, middle y, foot z, length, width, height, turn in degrees, tilt)."""
    b = np.asarray(boxes, float)
    if not len(b):
        return None
    corner = np.array([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0), (-0.95, -0.92, 1), (0.95, -0.92, 1), (0.95, 0.92, 1), (-0.95, 0.92, 1)], float)
    p = corner[None] * np.stack([b[:, 3] / 2, b[:, 4] / 2, b[:, 5]], axis=1)[:, None]
    if b.shape[1] > 7:
        t = np.radians(b[:, 7])[:, None]
        y, z = p[..., 1].copy(), p[..., 2].copy()
        p[..., 1], p[..., 2] = y * np.cos(t) - z * np.sin(t), y * np.sin(t) + z * np.cos(t)
    a = np.radians(b[:, 6])[:, None]
    x, y = p[..., 0].copy(), p[..., 1].copy()
    p[..., 0], p[..., 1] = x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)
    p += b[:, None, :3]
    faces = np.array([(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    return cloud(p.reshape(-1, 3), (np.arange(len(b))[:, None, None] * 8 + faces[None]).reshape(-1, 4), m, name=name)


def litter(points, m, size=0.02, wide=0.006, salt=0, flat=0.15):
    """Chips, straw, broken reed: thin pieces lying any way about, one object."""
    c = np.random.default_rng(rng(f'litter{salt}').getrandbits(32))
    p = np.asarray(points, float)
    n = len(p)
    a = c.uniform(0, math.tau, n)
    d = np.stack([np.cos(a), np.sin(a), c.uniform(-flat, flat, n)], axis=1) * (size * c.uniform(0.5, 1.2, n))[:, None] / 2
    side = np.stack([-np.sin(a), np.cos(a), c.uniform(-0.6, 0.6, n)], axis=1)
    foot = np.concatenate([p, np.full((n, 1), 0.005)], axis=1) if p.shape[1] == 2 else p
    foot[:, 2] += np.abs(d[:, 2])
    return blades(foot - d, foot + d, side, wide * c.uniform(0.6, 1.4, n), m, fold=0.12, name='litter')


def strewn(x, y, rx, ry, n, salt=0, edge=1.0):
    """n places scattered thickly in the middle and thinly at the rim of an oval."""
    c = np.random.default_rng(rng(f'strewn{salt}').getrandbits(32))
    a, q = c.uniform(0, math.tau, n), c.random(n) ** (0.5 * edge)
    return np.stack([x + rx * q * np.cos(a), y + ry * q * np.sin(a)], axis=1)


def sheaf(x, y, length=0.42, r=0.045, turn=0.0, z=0.0, m='reedgreen', head='papyrushead', up=False, lean=(0.0, 0.0), count=46, ties=(0.2, 0.52), salt=0, flare=0.55, tie='rope', butt=None):
    """A bundle of cut stems, stem by stem, tied with twisted reed; lying (its heads to the east, turned by `turn`
    degrees), or standing with its butts spread. `butt`: the material of the lowest quarter, where the stem was in
    the mud."""
    if not wanted_():
        return
    c = np.random.default_rng(rng(f'sheaf{x:.3f}{y:.3f}{salt}').getrandbits(32))
    a, q = c.uniform(0, math.tau, count), np.sqrt(c.random(count))
    ox, oy = q * np.cos(a), q * np.sin(a)
    long = c.uniform(0.88, 1.06, count) * length
    t = math.radians(turn)
    if up:
        foot = np.stack([x + ox * r * 1.25, y + oy * r * 1.25, np.zeros(count) + z], axis=1)
        waist = np.stack([x + ox * r * 0.55 + lean[0] * 0.5, y + oy * r * 0.55 + lean[1] * 0.5, z + long * 0.55], axis=1)
        top = np.stack([x + ox * r * (0.6 + flare) + lean[0], y + oy * r * (0.6 + flare) + lean[1], z + long], axis=1)
    else:
        def lie(s, w, k):
            along = s
            across = w * ox * k
            high = z + r * 0.92 + np.maximum(-0.9, oy) * r * 0.92 * k
            return np.stack([x + math.cos(t) * along - math.sin(t) * across, y + math.sin(t) * along + math.cos(t) * across, np.maximum(high, z + 0.004)], axis=1)
        foot, waist, top = lie(-length / 2 + c.uniform(-0.012, 0.012, count), r, 1.0), lie(np.zeros(count), r, 0.86), lie(long - length / 2, r, 1.0 + flare * 0.7)
    if butt:
        above = foot + (waist - foot) * 0.48
        stems(foot, above, 0.0054, butt, taper=0.98, name='sheaf')
        foot = above
    stems(foot, waist, 0.0052, m, taper=0.92, name='sheaf')
    stems(waist, top, 0.0048, m, taper=0.62, name='sheaf')
    if head:
        n = 9
        base = np.repeat(top, n, axis=0)
        d = _unit(np.repeat(_unit(top - waist), n, axis=0) + c.normal(0, 0.42, (count * n, 3)))
        blades(base - d * 0.004, base + d * c.uniform(0.026, 0.052, count * n)[:, None], _unit(np.cross(d, c.normal(0, 1, (count * n, 3)))), 0.0045 if head == 'papyrushead' else 0.009, head, name='heads')
    for k in ties:
        if up:
            f = 0.58 + abs(k - 0.55) * 1.4
            cx, cy, cz = x + lean[0] * k, y + lean[1] * k, z + length * k
            tube([(cx + r * f * math.cos(i * math.tau / 12), cy + r * f * math.sin(i * math.tau / 12), cz + 0.003 * math.sin(i)) for i in range(13)], 0.0055, tie, n=5)
        else:
            s, w = (k - 0.5) * length, r * 0.98
            pts = []
            for i in range(13):
                g = i * math.tau / 12
                across, high = w * math.cos(g), z + r * 0.92 + w * 0.98 * math.sin(g)
                pts.append((x + math.cos(t) * s - math.sin(t) * across, y + math.sin(t) * s + math.cos(t) * across, max(z + 0.003, high)))
            tube(pts, 0.0055, tie, n=5)


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def wanted_():
    from nile import stage
    return stage.wanted()


def coil(x, y, r=0.04, turns=5, z=0.0):
    """Rope laid down in rings."""
    c = rng(f'coil{x}{y}')
    pts = []
    for i in range(turns * 14):
        a = i * math.tau / 14
        q = r * (1 - 0.12 * math.sin(i * 0.31) - 0.06 * c.random())
        pts.append((x + q * math.cos(a) + 0.005 * math.sin(i * 0.2), y + q * math.sin(a) * 0.95, z + 0.006 + 0.005 * i / 14))
    tube(pts + [(x + r * 1.6, y + r * 0.7, z + 0.005), (x + r * 2.3, y + r * 0.3, z + 0.005)], 0.0045, 'rope', n=5)


# ---------------------------------------------------------------- the reed cutters' bank

def skiff(x, y, length=0.82, wide=0.17, turn=0.0, z=0.0, m='reedgreen', done=1.0):
    """A papyrus skiff: long bundles bound together with rope every hand's breadth, both ends drawn up."""
    a = math.radians(turn)

    def put(lx, ly, lz):
        return (x + lx * math.cos(a) - ly * math.sin(a), y + lx * math.sin(a) + ly * math.cos(a), z + lz)

    def lift(t):
        return 0.022 + (0.215 * max(0.0, -t) ** 3.2 + 0.15 * max(0.0, t) ** 3.4) * length * done
    n = 21
    for k, side in enumerate((-1.0, -0.62, -0.22, 0.22, 0.62, 1.0)):
        pts, rad = [], []
        for i in range(n):
            t = i / (n - 1) * 2 - 1
            w = wide * 0.40 * side * (1 - abs(t) ** 2.4) ** 0.8
            pts.append(put(t * length / 2, w, lift(t) + (0.020 if abs(side) == 1.0 else 0)))
            rad.append(wide * 0.135 * (1 - 0.70 * abs(t) ** 2.2))
        tube(pts, rad, m if k % 3 else ('papyrusgreen' if m == 'reedgreen' else m), n=9)
    ties = 15
    for i in range(ties):
        t = (i + 0.5) / ties * 1.8 - 0.9
        w = wide * 0.545 * (1 - abs(t) ** 2.4) ** 0.8 + 0.012
        p = []
        for j in range(9):
            g = math.pi * j / 8
            p.append(put(t * length / 2, -w * math.cos(g), lift(t) + 0.022 + (0.016 if j in (0, 1, 7, 8) else 0.006) * (1 - abs(t) ** 2) + 0.004 * math.sin(g) - (0.02 if j in (0, 8) else 0)))
        tube(p, 0.0046, custom('tie', base='#c9a85a', shade='#a98a42', light='#dcc07c', bump=0.5), n=5)
    # the butts of the stems at the tips, bound off
    for t in (-1, 1):
        q = put(t * length / 2, 0, lift(t))
        ball(*q, wide * 0.075, 'reed', n=8)


YELLOW = 'tie'          # the cords round bundles and skiffs


def fresh_and_foot():
    """Stems of the day, and the lowest part of a stem, which was in the mud."""
    custom('tie', base='#c9a85a', shade='#a98a42', light='#dcc07c', bump=0.5)
    custom('cutgreen', base='#858a5a', shade='#666b42', light='#a1a578', bump=0.6, fibre='y')
    custom('reedbutt', base='#7f624a', shade='#644a37', light='#9a7d61', bump=0.4, fibre='y')


def bundle(x, y, turn=0.0, z=0.0, m='cutgreen', up=False, lean=(0.0, 0.0), salt=0, head=None):
    """What a man carries on his back: shorter than he is and as thick as his body, red-brown at the foot, one yellow
    cord round the middle."""
    fresh_and_foot()
    c = rng(f'bundle{x:.3f}{y:.3f}{salt}')
    long = c.uniform(0.235, 0.285)
    sheaf(x, y, long, c.uniform(0.038, 0.047), turn=turn, z=z, m=m, head=head, up=up, lean=lean, count=70,
          ties=(c.uniform(0.36, 0.48),), salt=salt, flare=0.30, tie=YELLOW, butt='reedbutt')


def stack(x, y, rows, turn=0.0, tones=('reed', 'cutgreen'), salt=0):
    """Bundles laid down side by side and on top of each other, the older ones below."""
    c = rng(f'stack{x:.3f}{y:.3f}{salt}')
    a = math.radians(turn + 90)
    z = 0.0
    for k, n in enumerate(rows):
        for i in range(n):
            s = (i - (n - 1) / 2) * 0.088 + c.uniform(-0.006, 0.006)
            m = tones[min(k, len(tones) - 1)]
            bundle(x + s * math.cos(a) + c.uniform(-0.02, 0.02), y + s * math.sin(a), turn=turn + c.gauss(0, 4) + 180 * (c.random() < 0.3), z=z, m=m, salt=salt * 20 + k * 8 + i)
        z += 0.070


def stooks(places, seed=0):
    """Bundles set up on their feet to dry, leaning together: fresh ones green, older ones straw."""
    for i, (x, y, m) in enumerate(places):
        bundle(x, y, up=True, m=m, lean=(0.03 * math.cos(i * 2.4), 0.03 * math.sin(i * 2.4)), salt=seed + i,
               head={'cutgreen': 'papyrushead'}.get(m, 'plume') if i % 2 else None)


def swathe(x, y, length, broad, n, m, turn=0.0, salt=0, head=None):
    """Whole stems laid out loose side by side to dry, feet to one side."""
    c = np.random.default_rng(rng(f'swathe{salt}{x:.2f}').getrandbits(32))
    t = math.radians(turn)
    s = c.uniform(-broad / 2, broad / 2, n)
    long = length * c.uniform(0.78, 1.06, n)
    skew = c.normal(0, 0.055, n)
    off = c.uniform(-0.03, 0.03, n)
    up = 0.004 + 0.020 * c.random(n) * (1 - (2 * np.abs(s) / broad) ** 2)

    def at(along, side, z):
        return np.stack([x + math.cos(t) * along - math.sin(t) * side, y + math.sin(t) * along + math.cos(t) * side, z], axis=1)
    foot, top = at(off - long / 2, s, up), at(off + long / 2, s + skew * long, up + 0.006)
    fresh_and_foot()
    low = foot + (top - foot) * 0.14
    stems(foot, low, 0.0056, 'reedbutt', taper=1.0, name='swathe')
    stems(low, top, 0.0054, m, taper=0.7, name='swathe')
    if head:
        k = 8
        base, d = np.repeat(top, k, axis=0), np.repeat(_unit(top - foot), k, axis=0)
        d = _unit(d + c.normal(0, 0.5, d.shape) * (1, 1, 0.3))
        d[:, 2] = np.abs(d[:, 2]) * 0.3
        blades(base, base + d * c.uniform(0.03, 0.055, len(d))[:, None], _unit(np.cross(d, c.normal(0, 1, d.shape))), 0.005, head, name='heads')


def prop(x, y, turn=0.0):
    """Two short logs on which one end of a skiff lies while it is bound."""
    a = math.radians(turn)
    for k in (0, 1):
        dx, dy = (0.02 * k - 0.01) * math.cos(a), (0.02 * k - 0.01) * math.sin(a)
        rod((x + dx - 0.10 * math.sin(a), y + dy + 0.10 * math.cos(a), 0.018 + 0.03 * k), (x + dx + 0.10 * math.sin(a), y + dy - 0.10 * math.cos(a), 0.018 + 0.03 * k), 0.018, 'woodpale', n=8)


def pole(x, y, length, turn, z=0.0):
    """The long pole with a forked foot that pushes a skiff through the reeds."""
    a = math.radians(turn)
    q = (x + length * math.cos(a), y + length * math.sin(a))
    rod((x, y, z + 0.008), (*q, z + 0.012), 0.0075, 'woodpale', r2=0.006, n=7)
    for s in (-1, 1):
        rod((*q, z + 0.012), (q[0] + 0.05 * math.cos(a + s * 0.35), q[1] + 0.05 * math.sin(a + s * 0.35), z + 0.012), 0.006, 'woodpale', n=6)


def first_cut():
    """A new workplace of the reed cutters. Nothing is built here: the cord is stretched and the first bundles are
    brought, and day by day more lies about, all of it still green. Returns False where the place is finished."""
    if not state().startswith('site'):
        return False
    step = int(state()[4])
    with mirrored(variant() == 1), only('site'):
        stack(1.50, 0.48, ((2,), (3,), (4, 2), (5, 3))[step], turn=6, tones=('cutgreen',))
        coil(1.06, 0.66, 0.035, 3)
        if step > 0:
            swathe(0.62, 0.94, 0.80, 0.24, 150, 'cutgreen', turn=9, salt=1, head='papyrushead')
            litter(strewn(0.8, 0.85, 0.70, 0.45, 120 * step, 3), 'cutgreen', 0.05, 0.006, 3)
        if step > 1:
            swathe(0.52, 1.44, 0.70, 0.28, 130, 'cutgreen', turn=-12, salt=3)
        if step > 2:
            stooks([(1.70, 1.00, 'cutgreen'), (1.78, 1.07, 'cutgreen'), (1.66, 1.08, 'cutgreen')])
    return True


@model('reedCutter', 2, 2, variants=2, uneven=0.3, site='own')
def reed_cutter():
    """The place on dry ground beside the swamp to which the reeds are brought: a skiff that is bound together there or
    drawn up, bundles in a stack and on their feet, stems laid out to dry. What grows is the swamp's own."""
    if first_cut():
        return
    if variant() == 0:              # three men bind a new skiff: it lies on the ground, one end on a prop, and they stand in it
        with item():
            prop(0.86, 0.50, turn=-8)
            skiff(0.62, 0.52, 0.90, 0.19, turn=-8, m='reedgreen', done=0.8)
            swathe(0.64, 0.95, 0.80, 0.24, 150, 'cutgreen', turn=9, salt=1, head='papyrushead')
            stack(1.52, 0.46, (5, 4, 2), turn=6)
            stack(1.46, 1.52, (3, 1), turn=-24, tones=('cutgreen',), salt=2)
            swathe(0.50, 1.46, 0.70, 0.28, 130, 'reed', turn=-14, salt=3)
            coil(0.20, 0.76, 0.045)
            coil(1.04, 0.72, 0.035, 3)
            litter(strewn(0.75, 0.80, 0.75, 0.45, 420, 3), 'cutgreen', 0.05, 0.006, 3)
            litter(strewn(1.2, 1.30, 0.75, 0.55, 420, 4), 'reed', 0.05, 0.006, 4)
        with fragile():
            stooks([(1.72, 0.98, 'cutgreen'), (1.80, 1.05, 'cutgreen'), (1.70, 1.09, 'reed'), (1.79, 1.17, 'reed'), (1.60, 1.04, 'reed')])
        with working():
            person(0.27, 0.57, 'pull', 'e', wear='loin', z=0.04)
            person(0.62, 0.53, 'pull', 'w', wear='loin', z=0.03)
            person(0.98, 0.48, 'pull', 'w', wear='loin', z=0.04)
            person(1.22, 0.96, 'shoulder', 's', wear='loin', holds='reeds', phase=0.3)
            person(1.10, 1.50, 'bundle', 'w', wear='loin')
    else:                           # the skiff of last year drawn up, straw-coloured; bundles from the morning's cut
        with item():
            skiff(1.36, 0.42, 0.94, 0.20, turn=14, m='reedx')
            pole(0.78, 0.66, 0.92, 7)
            stack(0.44, 0.48, (6, 4, 3), turn=-12, salt=5)
            stack(0.50, 1.42, (4, 2), turn=20, tones=('reed', 'reed'), salt=6)
            swathe(1.40, 1.04, 0.84, 0.28, 170, 'cutgreen', turn=-9, salt=7, head='papyrushead')
            swathe(1.36, 1.56, 0.74, 0.25, 130, 'reed', turn=11, salt=8)
            coil(1.00, 0.24, 0.045)
            litter(strewn(1.1, 1.20, 0.80, 0.55, 460, 3), 'reed', 0.05, 0.006, 3)
            litter(strewn(0.9, 0.85, 0.70, 0.35, 280, 4), 'cutgreen', 0.05, 0.006, 4)
        with fragile():
            stooks([(0.20, 0.92, 'cutgreen'), (0.29, 0.98, 'cutgreen'), (0.18, 1.03, 'reed'), (0.31, 1.09, 'reed')], 9)
        with working():
            person(0.74, 0.98, 'shoulder', 'w', wear='loin', holds='reeds', phase=0.3)
            person(0.86, 1.34, 'bundle', 'e', wear='loin')
            person(1.72, 1.32, 'bundle', 'w', wear='loin')


@model('reedBank', 2, 2, variants=2, uneven=0.3, site='own')
def reed_bank():
    """Mission 1: the same place without a boat; the day's cut is spread on the ground to dry."""
    if first_cut():
        return
    with mirrored(variant() == 1):
        with item():
            if variant() == 0:
                swathe(0.56, 0.42, 0.78, 0.30, 170, 'cutgreen', turn=-5, salt=1)
                swathe(0.52, 0.86, 0.74, 0.30, 160, 'cutgreen', turn=4, salt=2)
                swathe(0.60, 1.38, 0.72, 0.34, 160, 'reed', turn=-3, salt=3)
                stack(1.48, 0.50, (4, 2), turn=10, salt=4)
            else:
                swathe(0.50, 0.50, 0.76, 0.34, 170, 'reed', turn=7, salt=1)
                swathe(1.42, 1.40, 0.80, 0.32, 170, 'cutgreen', turn=-8, salt=2)
                stack(1.50, 0.52, (5, 3, 1), turn=-6, salt=4)
                stack(0.50, 1.46, (3, 1), turn=22, tones=('reed',), salt=5)
            litter(strewn(1.0, 1.0, 0.85, 0.70, 480, 3), 'reed', 0.05, 0.006, 3)
            litter(strewn(0.8, 0.75, 0.60, 0.45, 260, 4), 'cutgreen', 0.05, 0.006, 4)
            coil(1.06, 1.66, 0.035, 3)
            # a wooden sickle set with flints
            tube([(1.18 + 0.05 * math.sin(t), 1.72 - 0.05 * math.cos(t), 0.012) for t in (0.0, 0.5, 1.0, 1.5, 2.0, 2.5)] + [(1.17, 1.80, 0.012)], 0.0085, 'woodpale', n=6)
        with fragile():
            stooks([(1.66, 0.98, 'cutgreen'), (1.75, 1.04, 'cutgreen'), (1.64, 1.09, 'reed'), (1.76, 1.16, 'reed')])
        with working():
            person(1.12, 0.84, 'shoulder', 's', wear='loin', who='early-man', holds='reeds', phase=0.3)
            person(1.10, 1.32, 'bundle', 'e', wear='loin', who='early-woman', woman=True)
            person(1.04, 0.42, 'lay', 'w', wear='loin', who='early-man')


# ---------------------------------------------------------------- the brickyard

LONG, WIDE, THICK = 0.064, 0.031, 0.020        # a town brick of 30 by 14 by 9 cm
GAP = 0.0065                                   # as wide as the side of the wooden frame


def mudbricks():
    return (custom('brickwet', base='#5d4a3a', shade='#4a3a2c', light='#705c4a', bump=0.35, rough=0.45),
            custom('brickdamp', base='#7a654d', shade='#66533e', light='#8d7760', bump=0.45),
            custom('brickdry', base='#a68e6c', shade='#8f7857', light='#bba481', bump=0.5))


def field_of(x, y, n, rows, tone, edge=False, turn=0.0, cut=0, salt=0):
    """Bricks set down row by row, one frame's width apart. `cut`: how many are missing at the end of the last row;
    `edge`: turned up on their sides to dry through."""
    c = rng(f'field{salt}')
    a = math.radians(turn)
    step = (THICK + 0.014) if edge else (WIDE + GAP)
    out = []
    drift = 0.0
    for r in range(rows):
        drift += c.uniform(-0.006, 0.006)
        for i in range(n - (cut if r == rows - 1 else 0) - c.choice((0, 0, 0, 1))):
            if c.random() < 0.012:
                continue            # one that broke
            lx, ly = i * step + drift + c.gauss(0, 0.0012), r * (LONG + (0.018 if edge else GAP + 0.003)) + c.gauss(0, 0.0018) + 0.006 * math.sin(i * 0.17 + r * 0.4)
            px, py = x + lx * math.cos(a) - ly * math.sin(a), y + lx * math.sin(a) + ly * math.cos(a)
            out.append((px, py, 0.002, THICK if edge else WIDE, LONG, WIDE if edge else THICK, turn + c.gauss(0, 1.6)))
    many(out, tone)


def drying_wall(x, y, length, high, tone, turn=0.0, salt=0):
    """Half-dry bricks stood on edge in a low open wall, so that the wind goes through."""
    c = rng(f'wall{salt}')
    a = math.radians(turn)
    out = []
    for k in range(high):
        n = int(length / 0.036)
        for i in range(n):
            if k == high - 1 and (i > n * 0.72 or c.random() < 0.12):
                continue
            s = (i + 0.5 * (k % 2)) * 0.036 + c.uniform(-.003, .003)
            out.append((x + s * math.cos(a), y + s * math.sin(a) + c.uniform(-.004, .004), k * (WIDE + 0.001), THICK, LONG, WIDE, turn + (14 if k % 2 else -14) + c.uniform(-4, 4)))
    many(out, tone)


def clods(x, y, r, h, n, m='drymud', size=0.018, salt=0):
    """Broken lumps on a heap and round its foot."""
    c = rng(f'clods{salt}{x:.2f}')
    for i in range(n):
        a, q = c.uniform(0, math.tau), r * c.random() ** 0.55
        s = size * c.uniform(0.5, 1.35)
        ball(x + q * math.cos(a), y + q * math.sin(a), max(s * 0.4, h * (1 - (q / (r * 0.87)) ** 1.6) + s * 0.1), s, m, rx=s * c.uniform(0.8, 1.4), rz=s * 0.75, n=7, rough=0.25, seed=i)


def frame_(x, y, turn=0.0):
    """The brickmaker's mould: four thin boards, one of them drawn out into a handle."""
    a = math.radians(turn)
    for lx, ly, w, d in ((-0.040, -0.021, 0.115, 0.007), (-0.040, 0.016, 0.080, 0.007), (-0.040, -0.021, 0.007, 0.044), (0.034, -0.021, 0.007, 0.044)):
        cx, cy = lx + w / 2, ly + d / 2
        px, py = x + cx * math.cos(a) - cy * math.sin(a), y + cx * math.sin(a) + cy * math.cos(a)
        box(px - w / 2, py - d / 2, w, d, 0.021, 'woodpale', z=0.003, turn=turn, bevel=0.002)


def hoe(x, y, turn=0.0, z=0.006):
    """The Egyptian hoe laid down: handle and blade like a letter A, held by a twist of rope."""
    a = math.radians(turn)

    def at(u, v, w=0.0):
        return (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z + w)
    rod(at(0, 0), at(0.17, 0.0), 0.0065, 'wood', n=6)
    tube([at(0, 0), at(0.05, 0.045), at(0.12, 0.085)], [0.007, 0.010, 0.013], 'woodpale', n=6)
    rod(at(0.075, 0.0, 0.003), at(0.068, 0.055, 0.004), 0.003, 'rope', n=4)


@model('brickyard', 3, 2, variants=2, uneven=0.35, site='own')
def brickyard():
    v = variant()
    wet, damp, dry = mudbricks()
    # places: the water, and the round pit in which earth, water and straw are trodden together
    wx, wy, wa, wb = (0.44, 0.40, 0.36, 0.25) if v == 0 else (0.46, 1.60, 0.38, 0.24)
    px, py, pr = (0.50, 1.24, 0.36) if v == 0 else (0.52, 0.86, 0.35)

    def shape(x, y):
        nx, ny = x + 0.05 * swell(x, y, 0.3) + 0.016 * swell(x, y, 0.1, 1), y + 0.05 * swell(x, y, 0.3, 2) + 0.016 * swell(x, y, 0.1, 3)
        return (np.hypot((nx - wx) / wa, (ny - wy) / wb) - 1) * wb, (np.hypot(nx - px, (ny - py) / 0.86) / pr - 1) * pr

    def height(x, y):
        a, b = shape(x, y)
        z = -0.034 + 0.046 * np.maximum(1 - ramp(a, 0.03, 0.17), 1 - ramp(b, 0.03, 0.20)) + 0.012 * swell(x, y, 0.05, 4)
        z = z - 0.17 * dug() * ramp(-a, -0.03, 0.13)
        lumps = 0.016 * np.abs(swell(x, y, 0.055, 5)) + 0.010 * swell(x, y, 0.11, 6)      # churned by feet
        inside = ramp(-b, -0.03, 0.035)
        z = z * (1 - inside) + (-0.026 * dug() + lumps) * inside
        return z + 0.018 * ramp(b, -0.05, 0.0) * (1 - ramp(b, 0.02, 0.08)) * (b < 0.08)

    def tone(x, y, z):
        a, b = shape(x, y)
        up = np.minimum(0.02 + 0.9 * ramp(b, 0.0, 0.20) + 0.10 * (z > 0.0), (z + 0.10) / 0.10 * 0.55 + 0.6 * ramp(a, 0.02, 0.14)) + 0.18 * swell(x, y, 0.08, 7)
        return np.floor(np.clip(up, 0, 0.99) * 9 + 0.6 * grains(x, y))

    with mirrored(v == 1):
        if dug() > 0:
            with paving():
                terrain(0.015, 0.02, 1.10, 1.96, height, soils('#46392f', '#b1976f', 9, 'yard'), tone, cell=0.0135, pit=True)
                box(wx - wa, wy - wb, 2 * wa, 2 * wb, 0.01, custom('stillwater', base='#5f5139', shade='#4a3e2c', light='#7a694b', bump=0.04, rough=0.04, grain=7), z=-0.075, bevel=0)
            dig_low(height, lambda x, y: (np.minimum(*shape(x, y)) < 0.03) & (x > 0.03), 0.0, 0.0, 1.12, 2.0, 0.02)
        # where the chaff lies, the earth, and the newest bricks
        hx, hy = (0.24, 1.74) if v == 0 else (0.25, 0.30)
        ex, ey = (0.62, 1.78) if v == 0 else (0.66, 0.28)
        mx, my = (1.43, 1.84) if v == 0 else (1.53, 1.09)
        earth = custom('drymud', base='#8c755a', shade='#745f46', light='#a38c6e', bump=0.9)
        step = building()
        if step:            # earth and chaff are brought while the pit is dug; then the first bricks are laid out
            with only('site'):
                heap(ex, ey, 0.11 + 0.03 * step, 0.04 + 0.03 * step, earth, seed=8, rough=0.10)
                clods(ex, ey, 0.14 + 0.03 * step, 0.04 + 0.03 * step, 20 * step)
                hoe(ex + 0.02, ey - 0.14, 200 if v == 0 else 20, z=0.03)
                basket(px + 0.44, py + 0.24, 0.062, 0.045, full='mudwet')
                if step > 1:
                    heap(hx, hy, 0.08 + 0.03 * step, 0.03 + 0.027 * step, 'thatch', seed=5, rough=0.12)
                if step < 3:
                    person(px + pr + 0.10, py - 0.04, 'hoe', 'w', holds='hoe', wear='loin')
                    person(*((0.99, 0.90) if v == 0 else (1.00, 1.20)), 'shoulder', 'e', wear='loin', holds='basket', phase=0.3)
                else:
                    field_of(*((1.12, 1.10, 14, 3, wet) if v == 0 else (1.14, 0.20, 14, 3, wet)), turn=1.5 if v == 0 else -1.5, cut=5, salt=1)
                    frame_(mx, my, 12)
                    heap(mx + 0.13, my + 0.04, 0.075, 0.045, wet, seed=3, rough=0.15)
                    person(mx + 0.07, my + 0.02, 'mould', 'w', wear='loin')
        with item():
            # straw in the mud, and the heaps it comes from
            litter([(x, y, 0.012) for x, y in strewn(px, py, pr * 0.9, pr * 0.8, 260, 1)], 'reed', 0.045, 0.0045, 1)
            heap(hx, hy, 0.17, 0.11, 'thatch', seed=5, rough=0.12)
            litter([(x, y, 0.11 * max(0, 1 - math.hypot(x - hx, y - hy) / 0.19) + 0.006) for x, y in strewn(hx, hy, 0.25, 0.20, 500, 2, 1.1)], 'reed', 0.055, 0.0045, 2, flat=0.5)
            heap(ex, ey, 0.20, 0.13, earth, seed=8, rough=0.10)
            clods(ex, ey, 0.23, 0.13, 60)
            hoe(ex + 0.02, ey - 0.14, 200 if v == 0 else 20, z=0.03)
            for jx, jy, s in ((0.86, 0.36, 1.25), (0.95, 0.45, 1.15), (0.87, 0.52, 1.2)) if v == 0 else ((0.92, 1.50, 1.25), (0.98, 1.60, 1.1), (0.90, 1.68, 1.2)):
                jar(jx, jy, s)
            c = rng('yard')
            # the field: laid today and still dark, laid the days before, turned up on edge
            if v == 0:
                field_of(1.12, 1.10, 14, 11, wet, turn=1.5, cut=8, salt=1)
                field_of(1.74, 0.80, 15, 15, damp, turn=-1.0, salt=2)
                field_of(2.40, 0.70, 14, 13, dry, edge=True, turn=1.0, salt=3)
                field_of(2.42, 1.80, 11, 1, dry, edge=True, turn=2, salt=6)
                for k, (x, y, w, h, m) in enumerate(((1.16, 0.17, 0.74, 5, dry), (1.18, 0.33, 0.70, 4, dry), (1.17, 0.50, 0.46, 3, damp), (2.12, 0.18, 0.72, 5, dry), (2.13, 0.36, 0.74, 5, dry), (2.15, 0.53, 0.40, 2, dry))):
                    drying_wall(x, y, w, h, m, turn=c.uniform(-1.5, 1.5), salt=k)
            else:
                field_of(1.14, 0.20, 14, 13, wet, turn=-1.5, cut=6, salt=1)
                field_of(1.16, 1.36, 27, 7, damp, turn=0.8, salt=2)
                field_of(1.80, 0.18, 13, 14, damp, turn=1.0, salt=4)
                field_of(2.40, 0.17, 14, 9, dry, edge=True, turn=-1.0, salt=3)
                for k, (x, y, w, h, m) in enumerate(((2.40, 1.12, 0.50, 5, dry), (2.38, 1.30, 0.52, 5, dry), (2.42, 1.49, 0.50, 4, dry), (2.40, 1.67, 0.50, 5, dry), (2.41, 1.84, 0.28, 3, damp))):
                    drying_wall(x, y, w, h, m, turn=c.uniform(-1.5, 1.5), salt=k)
            frame_(mx, my, 12)
            heap(mx + 0.13, my + 0.04, 0.075, 0.045, wet, seed=3, rough=0.15)
            litter(strewn(1.55, 1.1, 0.75, 0.95, 500, 6), 'reed', 0.04, 0.004, 6)
            basket(px + 0.44, py + 0.24, 0.062, 0.045, full='mudwet')
            basket(px + 0.40, py + 0.36, 0.060, 0.045)
            # the overseer's seat: a pile of bricks with a mat on it
            sx, sy = (2.09, 1.94) if v == 0 else (2.18, 1.92)
            many([(sx + 0.034 * i - 0.05, sy - 0.03, 0.021 * k, WIDE, LONG, THICK, c.uniform(-3, 3)) for i in range(4) for k in range(4)], dry)
            box(sx - 0.075, sy - 0.066, 0.14, 0.075, 0.006, 'reedx', z=0.085, turn=4, bevel=0.002)
        with working():
            person(px + 0.02, py - 0.02, 'tread', 'e', wear='loin', z=-0.01)
            person(wx + wa * 0.55, wy + (0.08 if v == 0 else -0.10), 'scoop', 'w', wear='loin', holds='jar', z=-0.03)
            person(mx + 0.07, my + 0.02, 'mould', 'w', wear='loin')
            person(*((0.99, 0.90) if v == 0 else (1.00, 1.20)), 'shoulder', 'e', wear='loin', holds='basket', phase=0.3)
            person(sx, sy + 0.02, 'stool', 'w', holds='staff', z=0.0)


# ---------------------------------------------------------------- the woodcutters

def timber(points, r, m='bark', stubs=0, salt=0, peeled=False):
    """A crooked log through the points [(x, y, z), ...], pale where the axe went through, with stubs of lopped boughs."""
    c = rng(f'timber{salt}{points[0][0]:.2f}')
    p = [np.array(q, float) for q in points]
    n = len(p)
    radii = [r * (1 - 0.32 * i / (n - 1)) * c.uniform(0.94, 1.06) for i in range(n)]
    skin([(p[i], p[i + 1], radii[i], radii[i + 1]) for i in range(n - 1)], 'woodpale' if peeled else m, cell=0.0085, soft=0.012, cuts=[(p[0], p[0] - p[1]), (p[-1], p[-1] - p[-2])], name='timber')
    for end, nxt, rr in ((p[0], p[1], radii[0]), (p[-1], p[-2], radii[-1])):
        d = (end - nxt) / np.linalg.norm(end - nxt)
        rod(tuple(end - d * 0.002), tuple(end + d * 0.0035), rr * 0.93, 'woodpale', n=14)
        rod(tuple(end + d * 0.002), tuple(end + d * 0.0045), rr * 0.45, 'wood', n=10)
    for i in range(stubs):
        k = c.randrange(1, n - 1) if n > 2 else 0
        t = c.random()
        q = p[k] + (p[min(k + 1, n - 1)] - p[k]) * t
        a = c.uniform(0, math.tau)
        d = np.array([math.cos(a), math.sin(a), c.uniform(0.3, 1.0)])
        d /= np.linalg.norm(d)
        s = q + d * r * 0.7
        e = q + d * (r * 0.8 + c.uniform(0.02, 0.05))
        rod(tuple(s), tuple(e), r * 0.36, 'woodpale' if peeled else m, r2=r * 0.30)
        rod(tuple(e), tuple(e + d * 0.003), r * 0.27, 'woodpale')


def woodpile(x, south, n, long, m='bark', salt=0):
    """Short crooked logs in a heap, their cut ends towards us; none is longer than a man."""
    c = rng(f'pile{salt}')
    across = x
    first = []
    for i in range(n):
        r = c.uniform(0.032, 0.052)
        across += r
        first.append((across, r))
        end = south - c.uniform(0, 0.07)
        far = end - long * c.uniform(0.72, 1.0)
        timber([(across, end, r + 0.004), (across + c.uniform(-.022, .022), (end + far) / 2, r + 0.008), (across + c.uniform(-.014, .014), far, r + 0.004)], r, m if c.random() < 0.7 else 'bark', stubs=c.choice((0, 1)), salt=salt * 50 + i)
        across += r + 0.004
    row, high = first, 0.0
    for k in (1, 2):
        up = []
        for (a, ra), (b, rb) in zip(row, row[1:]):
            if c.random() < (0.12 if k == 1 else 0.45):
                continue
            r = c.uniform(0.028, 0.044)
            z = high + (ra + rb) + r * 0.62
            end = south - c.uniform(0.0, 0.09)
            far = end - long * c.uniform(0.7, 0.95)
            timber([((a + b) / 2, end, z), ((a + b) / 2 + c.uniform(-.02, .02), (end + far) / 2, z + 0.006), ((a + b) / 2 + c.uniform(-.03, .03), far, z)], r, m if c.random() < 0.5 else 'bark', stubs=c.choice((0, 0, 1)), salt=salt * 50 + 20 * k + len(up))
            up.append(((a + b) / 2, r))
        row, high = up, high + 0.062


def stump(x, y, r=0.06, h=0.09, m='bark', salt=0, palm_=False):
    c = rng(f'stump{salt}')
    bones = [((x, y, -0.01), (x, y, h), r * 1.12, r)]
    if not palm_:
        for i in range(5):
            a = i * math.tau / 5 + c.uniform(-0.3, 0.3)
            bones.append(((x, y, h * 0.35), (x + r * 1.9 * math.cos(a), y + r * 1.9 * math.sin(a), -0.012), r * 0.42, r * 0.16))
    skin(bones, 'trunk' if palm_ else m, cell=0.008, soft=0.014, cuts=[((x, y, h), (-0.10, 0.22, 1))], name='stump')
    # the cut slopes: one side hewn, a torn hinge left on the other
    lathe(x, y, [(r * 0.96, 0), (r * 0.94, 0.004), (r * 0.5, 0.006), (0.003, 0.006)], 'woodpale', h - 0.002, n=16)
    for i in range(6):
        a = 2.2 + i * 0.2
        rod((x + r * 0.8 * math.cos(a), y - r * 0.8 * math.sin(a), h - 0.01), (x + r * 0.85 * math.cos(a), y - r * 0.85 * math.sin(a), h + c.uniform(0.015, 0.045)), 0.006, 'woodpale', r2=0.001, n=5)


def brush(x, y, w, d, h, salt=0, leaf='leafdry', count=420):
    """Lopped boughs and twigs thrown on a heap for the hearth and the charcoal burner."""
    if not wanted_():
        return
    c = np.random.default_rng(rng(f'brush{salt}').getrandbits(32))
    a, q = c.uniform(0, math.tau, count), np.sqrt(c.random(count))
    mid = np.stack([x + w / 2 * q * np.cos(a), y + d / 2 * q * np.sin(a), 0.01 + h * c.random(count) * (1 - q ** 2)], axis=1)
    way = c.normal(0.15, 0.55, count) + (c.random(count) < 0.35) * 1.3
    dirn = _unit(np.stack([np.cos(way), np.sin(way), c.normal(0, 0.22, count)], axis=1))
    long = c.uniform(0.10, 0.30, count)[:, None]
    r = 0.0022 + 0.0065 * c.random(count) ** 3
    foot, top = mid - dirn * long / 2, mid + dirn * long / 2
    foot[:, 2], top[:, 2] = np.maximum(foot[:, 2], 0.004), np.maximum(top[:, 2], 0.004)
    grey = c.random(count) < 0.5
    bow = c.normal(0, 0.014, (count, 3))
    for m, k in ((custom('twig', base='#8a7862', shade='#6d5d4a', light='#a7947b', bump=0.6), grey), ('bark', ~grey)):
        stems(foot[k], top[k], r[k], m, bow=bow[k], taper=0.35, name='brush')
    n = count * 5
    i = c.integers(0, count, n)
    p = foot[i] + (top - foot)[i] * c.uniform(0.3, 1.05, n)[:, None] + c.normal(0, 0.014, (n, 3))
    p[:, 2] = np.maximum(p[:, 2], 0.005)
    v = _unit(c.normal(0, 1, (n, 3)))
    green = c.random(n) < 0.35
    for m, k in ((leaf, ~green), ('acacia', green)):
        blades(p[k] - v[k] * 0.011, p[k] + v[k] * 0.011, _unit(np.cross(v[k], c.normal(0, 1, (k.sum(), 3)))), 0.008, m, name='twigs')


def crown(x, y, z, r, count=2600, salt=0, flat=0.6):
    """The leafy head of a felled acacia, crushed on the ground."""
    if not wanted_():
        return
    c = np.random.default_rng(rng(f'crown{salt}').getrandbits(32))
    ends, bones = [], []
    for i in range(13):
        a = i * 2.4 + c.uniform(-0.3, 0.3)
        q = r * c.uniform(0.45, 0.95)
        e = np.array([x + q * math.cos(a), y + q * math.sin(a) * 0.8, z * c.uniform(0.3, 2.3) + 0.03])
        mid = np.array([x, y, z]) * 0.5 + e * 0.5 + (0, 0, 0.04)
        bones += [((x, y, z), mid, 0.013, 0.009), (mid, e, 0.009, 0.003)]
        ends += [mid, e, e]
    skin(bones, 'bark', cell=0.0075, soft=0.008, name='boughs')
    ends = np.array(ends)
    i = c.integers(0, len(ends), count)
    p = ends[i] + c.normal(0, r * 0.17, (count, 3)) * (1, 1, flat)
    p[:, 2] = np.maximum(np.abs(p[:, 2]), 0.006)
    v = _unit(c.normal(0, 1, (count, 3)))
    k = c.random(count) < 0.6
    for m, w in (('acacia', k), ('acaciadry', ~k)):
        blades(p[w] - v[w] * 0.013, p[w] + v[w] * 0.013, _unit(np.cross(v[w], c.normal(0, 1, (w.sum(), 3)))), 0.0095, m, name='leaves')


def axe(x, y, turn=0.0, z=0.008, lean=0.0):
    """A handle as long as an arm, split at the end, the blade lashed in with a thong."""
    a = math.radians(turn)

    def at(u, v, w=0.0):
        return (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z + w + lean * u)
    tube([at(0, 0), at(0.07, 0.004), at(0.155, 0)], [0.0062, 0.0056, 0.0078], 'wood', n=7)
    blade = custom('flint', base='#6f675c', shade='#575046', light='#8b8377', bump=0.15, rough=0.55)
    pts = [at(0.128, 0.006), at(0.160, 0.006), at(0.170, 0.050), at(0.145, 0.060), at(0.120, 0.050)]
    mesh(pts + [(px, py, pz + 0.007) for px, py, pz in pts], [(0, 1, 2, 3, 4), (5, 6, 7, 8, 9)] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)], blade, 0.002, name='blade')
    for u in (0.130, 0.143, 0.156):
        rod(at(u, -0.009, 0.006), at(u, 0.013, 0.007), 0.0032, 'rope', n=5)


def first_trees(chips):
    """A new place of the woodcutters. Nothing is built: the trees still stand, and are felled one after another. Returns False
    where the place is finished."""
    step = building()
    if step is None:
        return False
    with only('site'):
        if variant() == 0:
            tree(0.36, 0.46, 1.25, 0.44, 'acacia', seed=3, leaves=0.8)
            if step < 2:
                tree(1.62, 0.92, 1.10, 0.40, 'acacia', seed=6, leaves=0.8)
            else:
                stump(1.62, 0.92, 0.062, 0.09, salt=1)
                timber([(1.46, 0.98, 0.075), (1.22, 1.05, 0.085), (1.00, 1.03, 0.070), (0.80, 1.12, 0.080)], 0.058, stubs=4, salt=1)
                crown(0.62, 1.20, 0.085, 0.30, salt=1)
                litter(strewn(1.56, 0.98, 0.24, 0.17, 460, 2), chips, 0.034, 0.019, 2, flat=0.4)
            if step > 2:
                brush(1.36, 0.42, 0.60, 0.34, 0.20, salt=2, count=400)
                woodpile(1.14, 1.88, 3, 0.44, salt=1)
            if step == 1:
                litter(strewn(1.56, 0.98, 0.18, 0.12, 160, 2), chips, 0.034, 0.019, 2, flat=0.4)
                person(1.47, 1.00, 'hammer', 'e', wear='loin', holds='axe')
            if step == 2:
                person(0.52, 0.54, 'hammer', 'w', wear='loin', holds='axe')
        else:
            palm(1.62, 0.52, 1.30, 0.62, 34, lean=0.16, seed=5, skirt=0.3)
            if step < 3:
                palm(0.96, 0.34, 1.12, 0.58, 32, lean=0.10, seed=8, skirt=0.5)
            else:
                stump(0.96, 0.34, 0.044, 0.07, salt=2, palm_=True)
                woodpile(1.28, 1.88, 3, 0.46, m='trunk', salt=2)
                brush(0.56, 1.68, 0.60, 0.32, 0.20, salt=2, count=400)
            if step < 2:
                palm(0.30, 0.66, 1.20, 0.60, 32, lean=-0.06, seed=2, skirt=0.4)
            else:
                stump(0.30, 0.66, 0.046, 0.10, salt=1, palm_=True)
                timber([(0.42, 0.74, 0.050), (0.80, 0.86, 0.052), (1.15, 0.93, 0.050), (1.42, 0.98, 0.048)], 0.046, m='trunk', salt=2)
                fronds(0.36, 1.26, 13, 0.50, salt=3)
                litter(strewn(0.36, 0.72, 0.22, 0.15, 340, 2), chips, 0.034, 0.019, 2, flat=0.4)
            if step == 1:
                litter(strewn(0.36, 0.72, 0.17, 0.12, 160, 2), chips, 0.034, 0.019, 2, flat=0.4)
                person(0.44, 0.74, 'hammer', 'w', wear='loin', holds='axe')
            if step == 2:
                person(0.83, 0.43, 'hammer', 'e', wear='loin', holds='axe')
    return True


@model('woodcutter', 2, 2, variants=2, uneven=0.25, margin=(0.6, 1.7, 1.9, 0.35), site='own')
def woodcutter():
    v = variant()
    chips = custom('chips', base='#d3b88c', shade='#b99b6c', light='#e4cfa8', bump=0.1)
    if first_trees(chips):
        return
    if v == 0:
        # an acacia half cut through, one felled and being lopped, its logs and brush
        with fragile():
            tree(0.36, 0.46, 1.25, 0.44, 'acacia', seed=3, leaves=0.8)
        with item():
            ball(0.375, 0.500, 0.185, 0.03, 'woodpale', rx=0.034, ry=0.012, rz=0.034, n=12)      # the notch, at breast height
            stump(1.62, 0.92, 0.062, 0.09, salt=1)
            timber([(1.46, 0.98, 0.075), (1.22, 1.05, 0.085), (1.00, 1.03, 0.070), (0.80, 1.12, 0.080)], 0.058, stubs=4, salt=1)
            crown(0.62, 1.20, 0.085, 0.30, salt=1)
            woodpile(1.14, 1.88, 6, 0.44, salt=1)
            brush(1.36, 0.42, 0.80, 0.42, 0.32, salt=2, count=800)
            # a log dressed with the adze, on two billets
            for x in (0.30, 0.62):
                rod((x, 1.62, 0.028), (x + 0.02, 1.80, 0.028), 0.027, 'bark', n=10)
            timber([(0.20, 1.71, 0.085), (0.46, 1.70, 0.090), (0.74, 1.72, 0.084)], 0.040, salt=21, peeled=True)
            for x, y, a, b, n, k in ((0.47, 0.56, 0.24, 0.18, 150, 1), (1.56, 0.98, 0.24, 0.17, 230, 2), (0.48, 1.76, 0.34, 0.15, 330, 3), (1.0, 1.10, 0.35, 0.12, 90, 4)):
                litter(strewn(x, y, a, b, n * 2, k), chips, 0.034, 0.019, k, flat=0.4)
            axe(1.62, 0.89, 160, z=0.10)
        with working():
            person(0.52, 0.54, 'hammer', 'w', wear='loin', holds='axe')
            person(1.10, 1.20, 'hammer', 'n', wear='loin', holds='axe')
            person(0.50, 1.86, 'polish', 'n', wear='loin', holds='adze')
    else:
        # palms, as in the one felling scene that is known; tamarisk for fuel
        with fragile():
            palm(1.62, 0.52, 1.30, 0.62, 34, lean=0.16, seed=5, skirt=0.3)
        with item():
            ball(1.628, 0.553, 0.185, 0.03, 'woodpale', rx=0.030, ry=0.011, rz=0.030, n=12)
            stump(0.30, 0.66, 0.046, 0.10, salt=1, palm_=True)
            stump(0.96, 0.34, 0.044, 0.07, salt=2, palm_=True)
            # the felled palm: its trunk with the stumps of old fronds, its crown cut off beside it
            timber([(0.42, 0.74, 0.050), (0.80, 0.86, 0.052), (1.15, 0.93, 0.050), (1.42, 0.98, 0.048)], 0.046, m='trunk', salt=2)
            c = np.random.default_rng(4)
            n = 170
            t, a = c.random(n), c.uniform(0.0, math.pi, n)
            x, y = 0.42 + 1.0 * t, 0.74 + 0.33 * t ** 0.75
            out = np.stack([-0.30 * np.cos(a), np.cos(a), np.sin(a)], axis=1)
            foot = np.stack([x, y, np.full(n, 0.050)], axis=1) + out * 0.036
            blades(foot, foot + out * 0.018 + (0.024, 0.008, 0), _unit(np.cross(out, (1.0, 0.3, 0))), 0.024, 'trunk', fold=0.3, name='stumps')
            fronds(0.36, 1.26, 13, 0.50, salt=3)
            woodpile(1.28, 1.88, 5, 0.46, m='trunk', salt=2)
            brush(0.56, 1.68, 0.80, 0.40, 0.30, salt=2, count=800)
            for x, y, a, b, n, k in ((1.52, 0.62, 0.22, 0.16, 150, 1), (0.36, 0.72, 0.22, 0.15, 170, 2), (0.96, 0.40, 0.18, 0.12, 90, 3), (1.45, 1.45, 0.34, 0.10, 170, 4)):
                litter(strewn(x, y, a, b, n * 2, k), chips, 0.034, 0.019, k, flat=0.4)
            axe(1.02, 1.14, -20)
            coil(1.02, 1.36, 0.04)
        with working():
            person(1.46, 0.60, 'hammer', 'e', wear='loin', holds='axe')
            person(1.18, 1.08, 'hammer', 'n', wear='loin', holds='axe')
            person(1.10, 1.60, 'hands', 'w', wear='loin', phase=0.2)


def fronds(x, y, n, length, salt=0):
    """Palm fronds cut off and thrown down in a fan, going yellow."""
    if not wanted_():
        return
    c = np.random.default_rng(rng(f'fronds{salt}').getrandbits(32))
    for group, m in ((range(0, n, 2), 'palm'), (range(1, n, 2), 'leafdry')):
        foot, tip, side, a_, b_ = [], [], [], [], []
        for i in group:
            a = -0.55 + 1.5 * i / n + c.uniform(-0.12, 0.12)
            bend = c.uniform(-0.25, 0.25)
            t = np.linspace(0, 1, 14)
            ang = a + bend * t
            step = length * c.uniform(0.8, 1.05) / 13
            sx = x - 0.10 + np.concatenate([[0], np.cumsum(np.cos(ang[:-1]) * step)]) + c.uniform(-0.05, 0.05)
            sy = y - 0.05 + np.concatenate([[0], np.cumsum(np.sin(ang[:-1]) * step)]) + c.uniform(-0.05, 0.05)
            sz = 0.012 + 0.006 * i + 0.05 * np.sin(t * np.pi) * c.uniform(0.3, 1)
            p = np.stack([sx, sy, sz], axis=1)
            a_.append(p[:-1])
            b_.append(p[1:])
            w = np.linspace(0.16, 0.98, 34)
            base = np.stack([np.interp(w, t, p[:, k]) for k in range(3)], axis=1)
            way = np.interp(w, t, ang)
            for s in (-1, 1):
                g = way + s * np.interp(w, [0, 1], [1.0, 0.45])
                size = 0.10 * np.sin(np.pi * np.clip(0.2 + w * 0.76, 0, 1)) ** 0.7
                foot.append(base)
                tip.append(base + np.stack([np.cos(g), np.sin(g), c.uniform(-0.1, 0.25, 34)], axis=1) * size[:, None])
                side.append(np.stack([-np.sin(g), np.cos(g), 0 * g], axis=1))
        blades(np.concatenate(foot), np.maximum(np.concatenate(tip), (-9, -9, 0.004)), np.concatenate(side), 0.0095, m, name='fronds')
        stems(np.concatenate(a_), np.concatenate(b_), 0.006, 'palmrib' if m == 'palm' else m, taper=0.95, name='ribs')


# ---------------------------------------------------------------- the quarries

def strokes(x, face, w, z0, z1, salt=0, band=0.085, step=0.016, m='toolmark', slant=0.045):
    """Long rows of slanting parallel chisel strokes, band above band, on a wall that looks south."""
    if not wanted_():
        return
    c = np.random.default_rng(rng(f'strokes{x:.2f}{face:.2f}{salt}').getrandbits(32))
    custom('toolmark', base='#c0ac86', shade='#a8946d', light='#cfbc98', bump=0.2)
    v, f = [], []
    z = z0
    k = 0
    while z < z1 - 0.02:
        top = min(z1, z + band * c.uniform(0.85, 1.15))
        way = slant * (1 if k % 2 else -1)
        n = int(w / step)
        for i in range(n):
            if c.random() < 0.10:
                continue
            px = x + 0.006 + (w - 0.012) * (i + c.uniform(-0.2, 0.2)) / n
            q = min(x + w - 0.004, max(x + 0.004, px + way * c.uniform(0.8, 1.2)))
            a, b = z + 0.004 + c.uniform(0, 0.012), top - 0.004 - c.uniform(0, 0.012)
            t = 0.0022 * c.uniform(0.7, 1.5)
            j = len(v)
            v += [(px - t, face + 0.0016, a), (px + t, face + 0.0016, a), (q + t, face + 0.0016, b), (q - t, face + 0.0016, b)]
            f.append((j, j + 1, j + 2, j + 3))
        z, k = top, k + 1
    if f:
        with core() if building() is None else paving():
            cloud(np.array(v), np.array(f), m, name='paint')


def rubble_slope(x, y, rx, ry, h, m, n=70, salt=0, big=0.045):
    """A tip of waste: dust below, broken stone of every size on it and round it."""
    c = rng(f'tip{salt}')
    heap(x, y, rx, h, m, seed=salt + 3, squash=ry / rx, rough=0.13)
    out = []
    for i in range(n):
        a, q = c.uniform(0, math.tau), c.random() ** 0.6 * 1.08
        s = big * (0.25 + 0.9 * c.random() ** 2.2)
        z = max(0.0, h * (1 - q ** 1.7) - s * 0.25)
        out.append((x + rx * q * math.cos(a), y + ry * q * math.sin(a), z, s * c.uniform(1.0, 1.8), s, s * 0.75, c.uniform(0, 180), c.uniform(-28, 28)))
    many(out, m, 'stones')


def lever(x0, y0, z0, x1, y1, z1, r=0.014):
    tube([(x0, y0, z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2 + 0.008), (x1, y1, z1)], [r * 1.25, r, r * 0.8], 'wood', n=8)


def stone_sledge(x, y, load, turn=0.0, z=0.0):
    """Two heavy runners turned up in front, joined by cross-bars; the block lies on it under ropes. It goes south."""
    a = math.radians(turn)

    def at(u, v, w):
        return (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z + w)
    for q in (-0.070, 0.070):
        tube([at(q, -0.19, 0.020), at(q, 0.08, 0.020), at(q * 0.96, 0.16, 0.030), at(q * 0.9, 0.215, 0.066)], [0.019, 0.019, 0.018, 0.013], 'wood', n=8)
    for v in (-0.15, -0.02, 0.11):
        rod(at(-0.095, v, 0.042), at(0.095, v, 0.042), 0.011, 'wood', n=7)
    if load:
        w, d, h, m = load
        cx, cy, _ = at(0, -0.035, 0)
        box(cx - w / 2, cy - d / 2, w, d, h, m, z=z + 0.052, turn=turn, bevel=0.014)
        for v in (-0.10, 0.03):
            tube([at(-w / 2 - 0.004, v, 0.05), at(-w / 2 - 0.004, v, 0.052 + h), at(0, v, 0.057 + h), at(w / 2 + 0.004, v, 0.052 + h), at(w / 2 + 0.004, v, 0.05)], 0.0052, 'rope', n=5)
    tube([at(-0.02, 0.20, 0.050), at(-0.05, 0.36, 0.020), at(-0.03, 0.52, 0.006), at(-0.07, 0.66, 0.006)], 0.0052, 'rope', n=5)
    tube([at(0.02, 0.20, 0.050), at(0.05, 0.34, 0.020), at(0.03, 0.50, 0.006), at(0.06, 0.62, 0.006)], 0.0052, 'rope', n=5)


def limestone():
    fresh = custom('limefresh', base='#e9dfc9', shade='#d6c9ac', light='#f4ecdb', bump=0.35, kind='')
    face = custom('limeface', base='#ddcfb0', shade='#c6b48f', light='#ebdfc6', kind='stone', bump=0.45)
    old = custom('limeold', base='#b39d79', shade='#94805f', light='#c9b48f', kind='stone', bump=1.0)
    dust = custom('limedust', base='#e0d3b8', shade='#cdbd9b', light='#ede3cd', bump=0.6)
    c = rng('lime')
    share, step = dug(), building()
    # a new quarry is driven into the hill from its foot: how much further out its face stands than it will in the end
    out = 0.0 if step is None else (0.66, 0.42, 0.20, 0.0)[step]
    gentle = 0.42 if step == 0 else 0.0     # where nobody has cut anything the hill runs out
    rising = paving if step is not None else contextlib.nullcontext

    # the natural hill at the back, browner than the cut
    def hill(x, y):
        edge = np.minimum(np.minimum(x - 0.03, 2.97 - x), y - 0.03) + 0.07 * swell(x, y, 0.35) + 0.03 * swell(x, y, 0.1, 1) - 0.05
        front = 0.62 + (out if step == 0 else 0.84 * out) + 0.07 * swell(x, y, 0.5, 2) + (0.6 - 0.6 * out) * ramp(np.abs(x - 1.35), 1.15, 1.5)
        top = 0.93 + 0.10 * swell(x, y, 0.6, 3) + 0.03 * swell(x, y, 0.12, 4)
        beds = np.round(top * ramp(edge, 0.0, 0.30) / 0.115) * 0.115 * 0.6 + top * ramp(edge, 0.0, 0.30) * 0.4     # it weathers in beds
        return beds * (1 - ramp(y, front - gentle, front + 0.06)) - 0.02
    with paving():
        terrain(0.01, 0.01, 2.98, 1.35 + 0.4 * out, hill, old, cell=0.022)
    # the cut: bays of different depth, step below step
    bays = ((0.30, 0.52, 0.46, 0.92, 0.36), (0.76, 0.40, 0.60, 0.92, 0.36), (1.36, 0.50, 0.50, 0.90, 0.40), (1.86, 0.36, 0.52, 0.94, 0.36), (2.38, 0.55, 0.34, 0.74, 0.30))
    if step != 0:
        with rising():
            for i, (x, y, w, h, _) in enumerate(bays):
                block(x, y + out, w + 0.004, 0.30, h + 0.03 * math.sin(i * 5), face, bevel=0.008)
                strokes(x, y + out + 0.30, w, 0.02, h - 0.03, salt=i)
    for i, (x, w, y0, y1, h) in enumerate(() if step is not None and step < 3 else ((0.34, 0.42, 0.80, 1.06, 0.60), (0.76, 0.34, 0.68, 1.00, 0.56), (1.10, 0.27, 0.68, 0.92, 0.32), (1.38, 0.48, 0.78, 1.02, 0.58), (1.86, 0.30, 0.64, 0.98, 0.34), (2.16, 0.40, 0.64, 0.92, 0.50))):
        with rising():
            block(x, y0 - 0.02, w, y1 - y0 + 0.02, h, face, bevel=0.009)
            strokes(x, y1, w, 0.02, h - 0.01, salt=20 + i)
        with core():
            box(x + 0.012, y0 + 0.004, w - 0.024, y1 - y0 - 0.014, 0.004, fresh, z=h - 0.001, bevel=0)
    # the lowest step: a long bench with a trench behind the next row
    for i, (x, w, y1, h) in enumerate(() if step is not None and step < 2 else ((0.40, 0.36, 1.26, 0.26), (0.79, 0.33, 1.22, 0.24), (1.50, 0.38, 1.22, 0.27))):
        with rising():
            block(x, y1 - 0.18, w, 0.18, h, fresh, bevel=0.009)
            strokes(x, y1, w, 0.02, h, salt=40 + i, m='toolmark')
    # red lines of the overseer on the rock
    with core():
        for x, z, w, y in ((0.80, 0.74, 0.40, 0.703), (1.42, 0.66, 0.30, 0.803), (0.40, 0.47, 0.30, 1.063)):
            box(x, y - 0.001, w, 0.0036, 0.008, 'red', z=z, bevel=0)
        for x in (0.80, 1.00, 1.20):
            box(x, 0.702, 0.008, 0.0036, 0.07, 'red', z=0.70, bevel=0)

    # the floor: low square blocks still joined to the rock, narrow trenches between them
    gx, gy = [0.22, 0.60, 0.99, 1.36, 1.72], [1.46, 1.80, 2.13, 2.46]
    trench, deep = 0.115, 0.17 * share

    def floor(x, y):
        nx, ny = x + 0.006 * swell(x, y, 0.2, 5), y + 0.006 * swell(x, y, 0.2, 6)
        off = np.minimum(np.min([np.abs(nx - g) for g in gx], axis=0), np.min([np.abs(ny - g) for g in gy], axis=0))
        inside = (nx > gx[0] - trench / 2) & (nx < gx[-1] + trench / 2) & (ny > gy[0] - trench / 2) & (ny < gy[-1] + trench / 2)
        z = 0.012 + 0.004 * swell(x, y, 0.07, 7)
        cut = np.where(inside, 1 - ramp(off, trench / 2 - 0.012, trench / 2 + 0.004), 0)
        z = z - (deep + 0.02 * swell(x, y, 0.15, 8)) * cut
        # two blocks already gone: their beds lie deeper, with a torn ridge where they were broken loose
        for (i, j) in ((3, 2), (2, 2), (3, 1)):
            bed_ = (nx > gx[i] - 0.03) & (nx < gx[i + 1] + 0.03) & (ny > gy[j] - 0.03) & (ny < gy[j + 1] + 0.03)
            z = np.where(bed_, -deep * 0.92 + 0.020 * np.abs(swell(x, y, 0.05, 9)) * share, z)
        rim_ = np.minimum(np.minimum(x - 0.12, 2.02 - x), np.minimum(y - 1.10, 2.66 - y)) + 0.045 * swell(x, y, 0.16, 10) + 0.02 * swell(x, y, 0.05, 11)
        return np.where(inside, z, z - 0.05 * ramp(-rim_, -0.05, 0.05))

    def tone(x, y, z):
        return np.where(z < -0.02, 1, np.where(swell(x, y, 0.09, 12) + 0.5 * swell(x, y, 0.03, 13) > 0.25, 2, 0))
    if share > 0:
        with paving():
            terrain(0.05, 1.08, 2.02, 1.66, floor, [face, fresh, dust], tone, cell=0.0145, pit=True, soft=True)
        dig_low(floor, lambda x, y: (x > 0.15) & (x < 1.79) & (y > 1.39) & (y < 2.53), 0.0, 1.0, 2.2, 2.8, 0.0125)
    with item():
        # one block levered up, others squared and waiting; none like the next
        box(1.40, 1.86, 0.25, 0.19, 0.125, fresh, z=-0.10, turn=9, tilt=-9, bevel=0.012)
        lever(1.61, 2.16, -0.06, 1.90, 2.30, 0.16)
        lever(1.52, 2.12, -0.05, 1.70, 2.42, 0.17)
        cut_stone(2.10, 1.30, 0.21, 0.14, 0.11, fresh, turn=4)
        cut_stone(2.36, 1.20, 0.24, 0.13, 0.115, fresh, turn=-7)
        cut_stone(2.38, 1.215, 0.20, 0.12, 0.10, 'limeplain', turn=-4, z=0.116)
        cut_stone(2.62, 1.36, 0.19, 0.15, 0.10, 'limeplain', turn=18)
        # the sledge way: cleared and wetted, running out to the south
        litter(strewn(1.2, 1.9, 1.1, 0.95, 700, 5), fresh, 0.028, 0.020, 5, flat=0.5)
        coil(2.62, 1.74, 0.05)
        jar(2.72, 1.92, 1.1)
        jar(2.80, 1.98, 0.95)
        # wedge-shaped mallets like clubs, and a chisel
        for x, y, t in ((0.36, 1.66, 20), (1.17, 1.98, 130)):
            a = math.radians(t)
            rod((x, y, 0.026), (x + 0.045 * math.cos(a), y + 0.045 * math.sin(a), 0.028), 0.016, 'woodpale', r2=0.019, n=9)
            rod((x, y, 0.026), (x - 0.045 * math.cos(a), y - 0.045 * math.sin(a), 0.024), 0.007, 'woodpale', n=7)
            rod((x + 0.03, y - 0.05, 0.022), (x + 0.075, y - 0.04, 0.022), 0.0035, 'copper', n=6)
    if step:
        note_mass(2.60, 2.38, 0.30, 0.34, 0.20, stone=True)     # so that the shelter rises with the work
        with only('site'):
            coil(2.62, 1.74, 0.05)
            jar(2.72, 1.92, 1.1)
            litter(strewn(1.2, 1.9, 1.1, 0.95, 220 * step, 5), fresh, 0.028, 0.020, 5, flat=0.5)
            if step > 1:
                rubble_slope(0.36, 2.76, 0.16 + 0.04 * step, 0.08 + 0.02 * step, 0.04 * step, dust, 30 * step, 1)
            if step < 3:
                person(0.95, 1.27 if step == 1 else 1.36, 'chisel', 'n', wear='loin')
                person(1.60, 1.38 if step == 1 else 1.36, 'chisel', 'n', wear='loin')
                person(2.20, 2.24, 'hands', 's', wear='loin')
    with paving() if step is None or step > 1 else stage.item():
        track(((2.32, 1.62), (2.33, 2.0), (2.36, 2.4), (2.34, 2.96)), 0.13, custom('wettrack', base='#9d8a69', shade='#867455', light='#b19d7b', bump=0.5, rough=0.5))
    with item():
        stone_sledge(2.33, 1.98, (0.12, 0.23, 0.11, fresh), turn=-2)
    # the tips of waste along both sides
    with item():
        rubble_slope(0.36, 2.76, 0.30, 0.15, 0.13, dust, 90, 1)
        rubble_slope(0.92, 2.80, 0.34, 0.14, 0.10, dust, 90, 2)
        rubble_slope(2.76, 0.92, 0.17, 0.20, 0.12, dust, 60, 3)
        rubble_slope(1.24, 1.10, 0.16, 0.10, 0.10, dust, 50, 4)
    # a small shelter of dry stones under a mat
    dry_hut(2.60, 2.38, 0.30, 0.34, 0.20)
    with working():
        for x, y, f, act in ((0.60, 1.62, 'e', 'chisel'), (0.79, 1.80, 's', 'chisel'), (0.99, 2.30, 'w', 'chisel'), (0.42, 2.13, 'n', 'chisel'), (1.36, 1.62, 'w', 'chisel')):
            person(x, y, act, f, wear='loin', z=-deep)
        person(0.95, 1.36, 'chisel', 'n', wear='loin')
        person(1.92, 2.32, 'lever', 'n', wear='loin')
        person(1.76, 2.46, 'lever', 'n', wear='loin', phase=0.5)
        person(2.28, 2.52, 'pull', 's', wear='loin')
        person(2.40, 2.58, 'pull', 's', wear='loin', phase=0.5)
        person(2.20, 2.24, 'pour', 'e', wear='loin', holds='jar')
        person(2.16, 1.62, 'count', 'w', wear='long', hair='wig', holds='staff')


def track(pts, wide, m):
    """A cleared way with a ragged edge, a finger above the ground."""
    def height(x, y):
        off = apart(x, y, pts) + 0.030 * swell(x, y, 0.13, 30) + 0.018 * swell(x, y, 0.045, 31)
        return 0.006 - 0.02 * ramp(off, wide * 0.75, wide * 1.35) + 0.003 * swell(x, y, 0.03, 32) - 0.004 * (1 - ramp(np.abs(off - wide * 0.52), 0.012, 0.03))
    xs, ys = zip(*pts)
    x0, x1, y0, y1 = max(0.01, min(xs) - wide * 1.6), min(2.99, max(xs) + wide * 1.6), max(0.01, min(ys) - wide * 1.3), min(2.99, max(ys) + wide * 1.3)
    terrain(x0, y0, x1 - x0, y1 - y0, height, m, cell=0.013)


def dry_hut(x, y, w, d, h, m=None, roof=True):
    """Walls of unhewn stones laid without mortar, open to the south, a mat over poles for a roof."""
    c = rng(f'hut{x}')
    m = m or custom('fieldstone', base='#b9a47f', shade='#97835f', light='#cfbc97', bump=0.9)
    out = []
    for (x0, y0, x1, y1) in ((x, y, x + w, y), (x, y, x, y + d), (x + w, y, x + w, y + d)):
        long = math.hypot(x1 - x0, y1 - y0)
        z = 0.0
        while z < h:
            t, hh = 0.0, c.uniform(0.028, 0.040)
            while t < long:
                n = c.uniform(0.04, 0.085)
                if z + hh < h * (1.0 - 0.35 * (t / long) * (x0 != x1 or 1)) or c.random() < 0.4:
                    out.append((x0 + (x1 - x0) * (t + n / 2) / long + c.uniform(-.006, .006), y0 + (y1 - y0) * (t + n / 2) / long + c.uniform(-.006, .006), z, n * 0.98, c.uniform(0.05, 0.07), hh * 1.05,
                                (0 if y0 == y1 else 90) + c.uniform(-9, 9), c.uniform(-6, 6)))
                t += n
            z += hh
    many(out, m, 'stones')
    with fragile():
        if roof:
            for i in range(4):
                px = x + w * (i + 0.5) / 4
                rod((px, y - 0.05, h + 0.015), (px + 0.01, y + d * 0.80, h + 0.03), 0.009, 'woodup', n=6)
            reed_roof(x - 0.03, y - 0.05, w + 0.06, d * 0.82, h + 0.035)
    with item():
        jar(x + w * 0.32, y + d * 0.86, 0.9)


def granite_():
    fresh = custom('granitefresh', base='#b98578', shade='#8f6156', light='#d3a99b', kind='', bump=0.35, speckle=0.9, grain=26)
    worked = custom('graniteworked', base='#a58a80', shade='#87706a', light='#bda69b', bump=0.5, speckle=0.6, grain=26)       # bruised by the pounding, grey-pink
    old = custom('graniteold', base='#6a5648', shade='#4e3f36', light='#836d5b', bump=0.8, speckle=0.4, grain=20)
    dust = custom('granitedust', base='#bfa793', shade='#aa927e', light='#d0bba8', bump=0.5)
    soot = custom('soot', base='#3b302a', shade='#2a211d', light='#4d403a', bump=0.6)
    share, step = dug(), building()
    c = rng('granite')
    # a low whale-back of rock; in it a long block with a trench beaten out all round
    bx, by, bl, bw, turn = 1.28, 1.22, 0.86, 0.165, math.radians(-7)
    way = 0.15          # width of the trench: 70 cm
    deep = 0.27 * share

    def local(x, y):
        dx, dy = x - bx, y - by
        return dx * math.cos(turn) + dy * math.sin(turn), -dx * math.sin(turn) + dy * math.cos(turn)

    def hump(x, y):
        q = np.hypot((x - 1.30) / 1.27, (y - 1.20) / 0.86) * (1 + 0.10 * swell(x, y, 0.5) + 0.04 * swell(x, y, 0.16, 1))
        return 0.36 * (1 - ramp(q, 0.15, 1.02)) ** 0.8 + 0.018 * swell(x, y, 0.4, 2) - 0.03 * ramp(q, 0.92, 1.1), q

    def rock(x, y):
        z, q = hump(x, y)
        if step == 0:
            return z
        u, v = local(x, y)
        level_ = 0.285 + 0.008 * u          # the crown was levelled first
        near = 1 - ramp(np.maximum(np.abs(u) - bl - way, np.abs(v) - bw - way), 0.0, 0.09)
        z = z * (1 - near) + np.minimum(z, level_ + 0.012 * swell(x, y, 0.09, 3)) * near
        # rounded corners everywhere: distance from the block's edge
        du, dv = np.maximum(np.abs(u) - bl + 0.05, 0), np.maximum(np.abs(v) - bw + 0.05, 0)
        off = np.hypot(du, dv) - 0.05
        along = np.where(np.abs(v) > bw, u, v)
        scoop = np.abs(np.sin(along / 0.13 * math.pi))        # each man sinks his own hollow; between them low saddles stay
        inner = ramp(off, -0.012, 0.038) * (1 - ramp(off, way - 0.045, way + 0.018))
        uneven_ = 0.72 + 0.28 * ramp(u, -1.0, 0.4) - 0.5 * ramp(u, 0.35, 0.95) * (v > 0)      # not all parts are equally far
        cut = z - deep * inner * uneven_ * (0.80 + 0.20 * scoop)
        return np.where(q < 0.99, np.maximum(cut, 0.008 + 0.004 * swell(x, y, 0.06, 4)), cut)       # where the hill is low the trench ends on the plain, on bruised rock

    def tone(x, y, z):
        h, q = hump(x, y)
        u, v = local(x, y)
        off = np.maximum(np.abs(u) - bl, np.abs(v) - bw)
        t = np.where((off > -0.02) & (off < way + 0.02), 1, 0)
        t = np.where(off <= -0.02, 0, t)
        grown = off > way + 0.10 + 0.09 * swell(x, y, 0.12, 5) + 0.05 * swell(x, y, 0.04, 6)
        t = np.where(grown, 2, t)
        if step == 0:
            t = np.full_like(t, 2)
        if step is None or step > 1:
            fire = np.hypot(x - 2.12, (y - 1.58) * 1.2) + 0.05 * swell(x, y, 0.09, 7)
            t = np.where(fire < 0.17, 4, t)
            fresh_ = np.hypot((x - 0.42) / 0.26, (y - 1.62) / 0.17) + 0.25 * swell(x, y, 0.10, 8)       # where a slab came away last week
            t = np.where((fresh_ < 1) & (t == 2), 0, t)
        t = np.where((z < 0.030 + 0.03 * swell(x, y, 0.05, 9)) & (off > way + 0.1), 3, t)
        return t
    with paving():
        terrain(0.02, 0.22, 2.60, 2.02, rock, [fresh, worked, old, dust, soot], tone, cell=0.0145, soft=True)
    # boulders lying where they weathered out of the hill
    lumps = ((0.36, 0.34, 0.25, 0.21, 0.24), (0.78, 0.22, 0.19, 0.15, 0.17), (1.06, 0.36, 0.12, 0.10, 0.10), (2.52, 0.46, 0.33, 0.27, 0.34), (2.06, 0.26, 0.21, 0.17, 0.19), (2.74, 0.94, 0.17, 0.17, 0.17),
             (0.20, 0.80, 0.12, 0.11, 0.11), (1.62, 0.20, 0.13, 0.10, 0.11), (0.17, 2.44, 0.13, 0.11, 0.10), (2.40, 0.86, 0.10, 0.09, 0.08))
    with paving() if step is not None else contextlib.nullcontext():
        for i, (x, y, rx, ry, rz) in enumerate(lumps):
            boulder(x, y, rx, ry, rz, old, i)
        # one was split: its two halves show the red heart of the stone
        boulder(0.60, 2.36, 0.24, 0.17, 0.19, old, 31, **(dict(cut=((0.62, 2.40, 0), (0.25, 1.0, 0.18)), heart=fresh) if step is None or step > 1 else {}))
    with item():
        # balls of dolerite by the dozen, whole and broken
        ballstone = custom('dolerite', base='#454a49', shade='#343938', light='#5c6261', bump=0.35, speckle=0.3)
        spots = [(bx - 0.75 + 1.5 * c.random(), by + c.choice((-1, 1)) * (bw + way + c.uniform(0.03, 0.16))) for _ in range(26)]
        spots += [(1.02 + c.gauss(0, 0.10), 2.16 + c.gauss(0, 0.06)) for _ in range(20)]
        for i, (x, y) in enumerate(spots):
            r = c.uniform(0.017, 0.031)
            z = max(0.0, float(rock(np.array([x]), np.array([y]))[0]))
            if c.random() < 0.25:
                box(x - r, y - r, 2 * r, 1.5 * r, 1.1 * r, ballstone, z=z, turn=c.uniform(0, 180), tilt=c.uniform(-20, 20), bevel=r * 0.4)
            else:
                ball(x, y, z + r * 0.85, r, ballstone, rx=r * c.uniform(0.95, 1.15), n=12, rough=0.05, seed=i)
        # the shares measured off in red on the edge of the trench
        ca, sa = math.cos(turn), math.sin(turn)
        for i in range(12):
            u = -0.72 + 0.132 * i
            for v0, v1 in ((bw - 0.055, bw - 0.012),):
                p, q = (bx + u * ca - v0 * sa, by + u * sa + v0 * ca), (bx + u * ca - v1 * sa, by + u * sa + v1 * ca)
                zz = float(rock(np.array([p[0]]), np.array([p[1]]))[0])
                rod((*p, zz + 0.004), (*q, zz + 0.002), 0.0042, 'red', n=5)
        rod((bx - 0.80 * ca - (bw - 0.075) * -sa * -1, by - 0.80 * sa + (bw - 0.075) * ca, 0.285), (bx + 0.80 * ca - (bw - 0.075) * sa, by + 0.80 * sa + (bw - 0.075) * ca, 0.297), 0.0036, 'red', n=5)
        # wood ready for the next fire, levers, rope
        brush(2.52, 1.66, 0.34, 0.20, 0.11, salt=3, count=200)
        lever(0.76, 2.52, 0.02, 0.98, 2.34, 0.16)
        lever(1.30, 2.36, 0.012, 1.74, 2.44, 0.012)
        lever(1.34, 2.42, 0.012, 1.72, 2.38, 0.030)
        coil(1.20, 2.46, 0.05)
        jar(2.72, 1.36, 1.1)
        jar(2.80, 1.44, 0.95)
        litter(strewn(1.3, 1.9, 1.1, 0.75, 260, 5), fresh, 0.016, 0.012, 5, flat=0.5)
        for i in range(16):
            a, q = c.uniform(0, math.tau), 0.10 * c.random() ** 0.5
            p = (2.13 + q * math.cos(a), 1.62 + q * math.sin(a) * 0.7)
            zz = max(0, float(rock(np.array([p[0]]), np.array([p[1]]))[0]))
            t = c.uniform(0, math.pi)
            rod((p[0] - 0.04 * math.cos(t), p[1] - 0.04 * math.sin(t), zz + 0.01), (p[0] + 0.04 * math.cos(t), p[1] + 0.04 * math.sin(t), zz + 0.025), 0.007, 'charcoal' if i % 3 else 'bark', n=6)
        with working():
            hearth_fire(2.13, 1.61, max(0, float(rock(np.array([2.13]), np.array([1.61]))[0])))
    smoke(2.13, 1.60, 0.12, 1.1)
    # the slipway: a bank of rough stones down to the river side, with the wetted track on it
    if step is None or step > 1:
        slipway(1.62, 2.52, 1.36, 0.36)
    if step:
        with only('site'):
            ballstone = custom('dolerite', base='#454a49', shade='#343938', light='#5c6261', bump=0.35, speckle=0.3)
            for i in range(8 * step):
                r = c.uniform(0.017, 0.031)
                x, y = 1.02 + c.gauss(0, 0.10), 2.16 + c.gauss(0, 0.06)
                ball(x, y, max(0.0, float(rock(np.array([x]), np.array([y]))[0])) + r * 0.85, r, ballstone, rx=r * c.uniform(0.95, 1.15), n=12, rough=0.05, seed=i)
            coil(1.20, 2.46, 0.05)
            jar(2.72, 1.36, 1.1)
            brush(2.52, 1.66, 0.34, 0.20, 0.11, salt=3, count=200)
            litter(strewn(1.3, 1.9, 1.1, 0.75, 80 * step, 5), fresh, 0.016, 0.012, 5, flat=0.5)
            if step < 3:
                for u, f in ((-0.59, 'w'), (-0.07, 'w'), (0.19, 'e')):
                    v = bw + way / 2
                    x, y = bx + u * math.cos(turn) - v * math.sin(turn), by + u * math.sin(turn) + v * math.cos(turn)
                    person(x, y, 'pound', f, wear='loin', z=float(rock(np.array([x]), np.array([y]))[0]))
                person(1.66, 2.34, 'hands', 'w', wear='loin')
    with item():
        stone_sledge_east(1.98, 2.56, (0.30, 0.14, 0.13, fresh), z=0.095)
    with working():
        ca, sa = math.cos(turn), math.sin(turn)
        for i, u in enumerate((-0.59, -0.33, -0.07, 0.19)):
            v = bw + way / 2
            x, y = bx + u * ca - v * sa, by + u * sa + v * ca
            person(x, y, 'pound', 'e' if i % 2 else 'w', wear='loin', z=float(rock(np.array([x]), np.array([y]))[0]))
        for i, u in enumerate((-0.46, 0.06)):
            v = -bw - way / 2
            x, y = bx + u * ca - v * sa, by + u * sa + v * ca
            person(x, y, 'pound', 'w', wear='loin', z=float(rock(np.array([x]), np.array([y]))[0]))
        person(1.00, 2.44, 'lever', 'w', wear='loin')
        person(2.32, 1.76, 'blow', 'w', wear='loin')
        person(2.42, 2.50, 'pull', 'e', wear='loin', z=0.075)
        person(2.56, 2.62, 'pull', 'e', wear='loin', z=0.065, phase=0.5)
        person(1.72, 2.50, 'lever', 'e', wear='loin', z=0.09)
        person(1.42, 2.16, 'count', 'n', wear='long', hair='wig', holds='staff')


def hearth_fire(x, y, z):
    from nile import materials
    from nile.props import _fire
    _fire()
    for dx, dy, r in ((0, 0, 0.026), (0.035, 0.012, 0.018), (-0.03, 0.014, 0.016)):
        ball(x + dx, y + dy, z + 0.028, r, materials._made['fire'], rz=r * 1.5, n=8, rough=0.3, seed=int(r * 1000))


def boulder(x, y, rx, ry, rz, m, salt=0, cut=None, heart=None):
    """A woolsack of granite: a block whose corners the weather has rounded off."""
    c = rng(f'boulder{salt}')
    bones = []
    for i in range(5):
        a = c.uniform(0, math.tau)
        d = np.array([math.cos(a) * rx * 0.36, math.sin(a) * ry * 0.36, 0])
        r = min(rx, ry, rz * 1.2) * c.uniform(0.62, 0.82)
        bones.append(((x + d[0], y + d[1], max(0.0, rz * 0.35)), (x - d[0] * 0.9, y - d[1] * 0.9, rz * c.uniform(0.35, 0.62) + 0.01), r, r * c.uniform(0.75, 1.0)))
    cell = max(0.013, max(rx, ry) / 13)
    cuts = [((x, y, -0.02), (0, 0, -1))]
    if cut:
        cuts.append(cut)
    skin(bones, m, cell=cell, soft=0.05, cuts=cuts, name='boulder')
    if cut:         # the fresh face laid on the cut, and the other half fallen forward
        (px, py, _), (nx, ny, nz) = cut
        n = math.hypot(nx, ny)
        nx, ny = nx / n, ny / n
        pts = []
        for i in range(18):
            a = math.tau * i / 18
            q = 0.80 + 0.06 * math.sin(3 * a + 1)
            u, w = rx * q * math.cos(a), max(0.004, rz * 0.56 + rz * 0.62 * q * math.sin(a))
            pts.append((px - ny * u + nx * (0.004 - w * nz), py + nx * u + ny * (0.004 - w * nz), w))
        mesh(pts, [tuple(range(18))], heart, name='heart')
        box(px - rx * 0.62, py + 0.06, rx * 1.15, 0.12, 0.075, heart, z=0.0, turn=9, bevel=0.022)
    note_mass(x - rx * 0.8, y - ry * 0.8, rx * 1.6, ry * 1.6, 0.11, stone=True)


def slipway(x, y, w, d):
    """An embankment of rough stones, sloping down to the east, its top beaten smooth."""
    dust = custom('granitedust', base='#bfa793', shade='#aa927e', light='#d0bba8', bump=0.5)

    def top(px):
        return 0.10 - 0.065 * (px - x) / w

    def height(px, py):
        side = np.minimum(py - y + 0.035, y + d - 0.02 - py) + 0.018 * swell(px, py, 0.08, 40)
        end = px - x + 0.03 * swell(px, py, 0.1, 41)
        return top(px) * ramp(np.minimum(side, end), 0.0, 0.05) + 0.004 * swell(px, py, 0.03, 42) - 0.004
    with paving():
        terrain(x - 0.03, y - 0.05, min(w, 2.985 - x), d + 0.07, height, [dust, custom('wettrack', base='#9d8a69', shade='#867455', light='#b19d7b', bump=0.5, rough=0.5)],
                lambda px, py, pz: (np.abs(py - y - d / 2 + 0.01) + 0.02 * swell(px, py, 0.06, 43) < 0.10).astype(int), cell=0.014)
        c = rng('slip')
        out = []
        for side in (y - 0.012, y + d - 0.022):
            for k in range(3):
                px = x
                while px < x + w - 0.10:
                    n = c.uniform(0.045, 0.10)
                    h = c.uniform(0.026, 0.040)
                    if h * k < top(px) - 0.004:
                        out.append((px + n / 2, side + (0.010 * (2 - k) if side > y else -0.010 * (2 - k)) + c.uniform(-.006, .006), h * k * 0.92, n, 0.055, h, c.uniform(-10, 10), c.uniform(-8, 8)))
                    px += n * 1.02
        many(out, custom('roughgranite', base='#8b6f62', shade='#6b5349', light='#a58a7c', bump=0.8, speckle=0.5), 'stones')


def stone_sledge_east(x, y, load, z=0.0):
    """The sledge of `stone_sledge`, going east."""
    def at(u, v, w):
        return (x + v, y - u, z + w - 0.048 * v)
    for q in (-0.070, 0.070):
        tube([at(q, -0.21, 0.020), at(q, 0.08, 0.020), at(q * 0.96, 0.18, 0.030), at(q * 0.9, 0.235, 0.066)], [0.019, 0.019, 0.018, 0.013], 'wood', n=8)
    for v in (-0.16, -0.02, 0.12):
        rod(at(-0.095, v, 0.042), at(0.095, v, 0.042), 0.011, 'wood', n=7)
    w, d, h, m = load
    box(x - w / 2 - 0.03, y - d / 2, w, d, h, m, z=z + 0.054, bevel=0.030)
    for v in (-0.12, 0.05):
        tube([at(-d / 2 - 0.004, v, 0.05), at(-d / 2 - 0.004, v, 0.052 + h), at(0, v, 0.060 + h), at(d / 2 + 0.004, v, 0.052 + h), at(d / 2 + 0.004, v, 0.05)], 0.0052, 'rope', n=5)
    for q in (-0.03, 0.03):
        tube([at(q, 0.22, 0.050), at(q * 2.4, 0.38, 0.022), at(q * 1.6, 0.56, 0.010), at(q * 3.0, 0.70, 0.010)], 0.0052, 'rope', n=5)


@model('quarry', 3, 3, variants=2, uneven=0.2, site='own')
def quarry():
    if variant() == 0:
        limestone()
    else:
        granite_()
