# SPDX-License-Identifier: GPL-3.0-or-later
"""Raw materials: reeds, bricks, wood, stone."""
import math

import numpy as np

from nile import *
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


def sheaf(x, y, length=0.42, r=0.045, turn=0.0, z=0.0, m='reedgreen', head='papyrushead', up=False, lean=(0.0, 0.0), count=46, ties=(0.2, 0.52), salt=0, flare=0.55):
    """A bundle of cut stems, stem by stem, tied with twisted reed; lying (its heads to the east, turned by `turn`
    degrees), or standing with its butts spread."""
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
            tube([(cx + r * f * math.cos(i * math.tau / 12), cy + r * f * math.sin(i * math.tau / 12), cz + 0.003 * math.sin(i)) for i in range(13)], 0.0055, 'rope', n=5)
        else:
            s, w = (k - 0.5) * length, r * 0.98
            pts = []
            for i in range(13):
                g = i * math.tau / 12
                across, high = w * math.cos(g), z + r * 0.92 + w * 0.98 * math.sin(g)
                pts.append((x + math.cos(t) * s - math.sin(t) * across, y + math.sin(t) * s + math.cos(t) * across, max(z + 0.003, high)))
            tube(pts, 0.0055, 'rope', n=5)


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


def marsh(shore, x0, y0, x1, y1, deep=0.09, salt=0):
    """Wet mud running down into still water north of `shore(x)`; gives the height of its ground."""
    def height(x, y):
        s = y - shore(x) + 0.035 * swell(x, y, 0.26, salt) + 0.018 * swell(x, y, 0.09, salt + 1)
        z = -deep * (1 - ramp(s, -0.17, 0.02)) + 0.010 + 0.007 * swell(x, y, 0.06, salt + 2)
        side = np.minimum(x - x0, x1 - x) - 0.07 + 0.03 * swell(x, y, 0.15, salt + 3)
        back = y - y0 - 0.05
        rim_ = np.minimum(side, back)
        z = np.where(z < 0.008, 0.012 - (0.012 - z) * ramp(rim_, 0.0, 0.10), z)
        return z - 0.10 * ramp(s, 0.10, 0.42) + 0.016 * swell(x, y, 0.05, salt + 4) * ramp(s, 0.05, 0.2) * (1 - ramp(s, 0.3, 0.45))

    def tone(x, y, z):
        up = (z + 0.03) / 0.075 + 0.35 * swell(x, y, 0.10, salt + 5) + 0.25 * ramp(y - shore(x), 0.0, 0.3)
        return np.floor(np.clip(up, 0, 0.99) * 8 + 0.6 * grains(x, y))
    with paving():
        terrain(x0, y0, x1 - x0, y1 - y0, height, soils('#43382c', '#a88f6a', 9, 'marsh'), tone, cell=0.014, pit=True)
        box(x0 + 0.03, y0 + 0.03, x1 - x0 - 0.06, y1 - y0 - 0.06, 0.01, custom('stillwater', base='#5e5c42', shade='#494934', light='#747155', bump=0.04, rough=0.05, grain=6), z=-0.032, bevel=0)
    dig_low(height, lambda x, y: (y < shore(x) + 0.12) & (x > x0 + 0.03) & (x < x1 - 0.03) & (y > y0 + 0.02), x0, y0, x1, y1, 0.025)
    return height


def cutters(boat):
    c = rng('reeds')
    marsh(lambda x: 0.80 + 0.10 * np.sin(np.asarray(x) * 2.6 + 0.4), 0.02, 0.10, 1.98, 1.35)
    # the wall of plants, with the bay the men have cut into it
    with fragile():
        for i in range(17):
            x = 0.10 + 1.80 * (i + 0.5) / 17
            bay = 0.95 < x < 1.52
            for j in range(3):
                y = 0.16 + 0.15 * j + c.uniform(-0.03, 0.03)
                if bay and j > 0:
                    continue
                if x < 0.42 and boat or j == 2 and c.random() < 0.35:
                    continue
                papyrus_clump(x + c.uniform(-0.04, 0.04), y, 17, c.uniform(0.70, 0.98) - 0.07 * j, 0.105, seed=i * 3 + j)
        for x, y, w, d, n in ((0.05, 0.14, 0.40, 0.42, 130), (1.72, 0.42, 0.22, 0.26, 50)):
            reed_bed(x, y, w, d, n, 0.70)
        # stubble in the bay
        p = strewn(1.22, 0.48, 0.24, 0.19, 90, 1)
        z0 = np.full((len(p), 1), -0.05)
        stems(np.concatenate([p, z0], axis=1), np.concatenate([p + 0.004, z0 + 0.075 + 0.03 * np.sin(np.arange(len(p)) * 7)[:, None]], axis=1), 0.0052, 'papyrusgreen', taper=0.95)
    return c


def stooks(places, seed=0):
    """Bundles set up on their butts to dry, leaning together: fresh ones green, older ones straw."""
    for i, (x, y, m) in enumerate(places):
        sheaf(x, y, 0.40 + 0.04 * (i % 3), 0.046, up=True, m=m, head='papyrushead' if m != 'reed' else 'plume', lean=(0.03 * math.cos(i * 2.4), 0.03 * math.sin(i * 2.4)), salt=seed + i, count=40)


@model('reedCutter', 2, 2, variants=2, uneven=0.3)
def reed_cutter():
    with mirrored(variant() == 1):
        cutters(True)
        with item():
            skiff(0.44, 0.84, 0.84, 0.18, turn=-16, z=-0.028, m='reedgreen' if variant() == 0 else 'reedx')
            sheaf(0.40, 0.83, 0.34, 0.034, turn=-14, z=0.035, salt=9)
            # the stack, green on top, fading below
            for i in range(5):
                sheaf(1.34 + 0.01 * (i % 2), 1.20 + 0.088 * i, 0.46, 0.044, turn=c_(i, 5), m='reed', head='plume' if i % 2 else 'papyrushead', salt=i)
            for i in range(4):
                sheaf(1.33, 1.245 + 0.088 * i, 0.46, 0.044, turn=c_(i + 7, 5), z=0.075, m='reedgreen' if i > 1 else 'reed', salt=i + 20)
            for i in range(2):
                sheaf(1.35, 1.29 + 0.09 * i, 0.44, 0.042, turn=c_(i + 3, 7), z=0.148, m='reedgreen', salt=i + 40)
            litter(strewn(1.0, 1.20, 0.75, 0.42, 420, 3), 'reed', 0.05, 0.006, 3)
            litter(strewn(1.15, 1.05, 0.5, 0.22, 160, 4), 'reedgreen', 0.06, 0.006, 4)
            coil(0.40, 1.42, 0.045)
            coil(0.54, 1.50, 0.035, 3)
        with fragile():
            stooks([(1.74, 1.30, 'reedgreen'), (1.82, 1.38, 'reedgreen'), (1.72, 1.42, 'reed'), (1.80, 1.62, 'reed'), (1.71, 1.70, 'reed'), (1.84, 1.76, 'reed')])
        if variant() == 1:      # a second skiff being bound on the bank
            with item():
                skiff(0.62, 1.66, 0.72, 0.17, turn=5, m='reedgreen', done=0.55)
        with working():
            person(1.18, 0.62, 'pull', 'n', wear='loin', z=-0.03)
            person(0.95, 1.06, 'shoulder', 's', wear='loin', holds='reeds', phase=0.3)
            person(0.98, 1.42, 'bundle', 'e', wear='loin')


def c_(i, spread):
    return spread * math.sin(i * 12.9898)


@model('reedBank', 2, 2, variants=2, uneven=0.3)
def reed_bank():
    """Mission 1: the same bank without a boat; the day's cut is spread on the ground to dry."""
    with mirrored(variant() == 1):
        cutters(False)
        with item():
            # swathes laid out loose, side by side, the older ones pale
            c = rng('swathe')
            for k, (y, m, x0, x1) in enumerate(((1.12, 'reedgreen', 0.22, 0.86), (1.32, 'reedgreen', 0.18, 0.92), (1.52, 'reed', 0.20, 0.80), (1.71, 'reed', 0.26, 0.74))):
                pairs = []
                for i in range(int((x1 - x0) / 0.0085)):
                    x = x0 + (x1 - x0) * c.random()
                    up = 0.004 + 0.022 * c.random()
                    pairs.append(((x, y + 0.085 + c.uniform(-.02, .02), up), (x + c.gauss(0, 0.03), y - 0.085 + c.uniform(-.03, .03), up + 0.008)))
                reeds(pairs, m, 0.0052, seed=f'swathe{k}')
            for i in range(4):
                sheaf(1.32, 1.24 + 0.088 * i, 0.44, 0.044, turn=c_(i, 6), m='reed' if i else 'reedgreen', head='plume', salt=i)
            for i in range(2):
                sheaf(1.32, 1.30 + 0.09 * i, 0.44, 0.042, turn=c_(i + 3, 8), z=0.075, m='reedgreen', salt=i + 40)
            litter(strewn(0.95, 1.25, 0.8, 0.45, 420, 3), 'reed', 0.05, 0.006, 3)
            coil(1.06, 1.74, 0.035, 3)
            # a wooden sickle set with flints
            tube([(1.18 + 0.05 * math.sin(t), 1.72 - 0.05 * math.cos(t), 0.012) for t in (0.0, 0.5, 1.0, 1.5, 2.0, 2.5)] + [(1.17, 1.80, 0.012)], 0.0085, 'woodpale', n=6)
        with fragile():
            stooks([(1.70, 1.28, 'reedgreen'), (1.79, 1.34, 'reedgreen'), (1.72, 1.42, 'reed'), (1.80, 1.66, 'reed'), (1.71, 1.74, 'reed')])
        with working():
            person(1.18, 0.62, 'cut', 'n', wear='loin', who='early-man', z=-0.03)
            person(1.02, 1.04, 'shoulder', 's', wear='loin', who='early-man', holds='reeds', phase=0.3)
            person(1.00, 1.46, 'bundle', 'e', wear='loin', who='early-woman', woman=True)
