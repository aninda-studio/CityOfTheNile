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
        side = np.minimum(x - x0, x1 - x) - 0.11 + 0.05 * swell(x, y, 0.20, salt + 3) + 0.02 * swell(x, y, 0.06, salt + 6)
        back = y - y0 - 0.10 + 0.05 * swell(x, y, 0.23, salt + 7)
        rim_ = np.minimum(np.minimum(side, back), 0.7 * np.hypot(np.minimum(side - 0.12, 0), np.minimum(back - 0.12, 0)) * -1 + 0.12)
        z = np.where(z < 0.008, 0.012 - (0.012 - z) * ramp(rim_, 0.0, 0.10), z)
        z = z - 0.05 * ramp(-rim_, 0.025, 0.09)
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
        sheaf(x, y, 0.40 + 0.04 * (i % 3), 0.056, up=True, m=m, head='papyrushead' if m != 'reed' else 'plume', lean=(0.03 * math.cos(i * 2.4), 0.03 * math.sin(i * 2.4)), salt=seed + i, count=60)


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
            person(1.18, 0.62, 'cut', 'n', wear='loin', z=-0.03)
            person(0.95, 1.06, 'shoulder', 's', wear='loin', holds='reeds', phase=0.3)
            person(*((0.98, 1.42) if variant() == 0 else (0.60, 1.45)), 'bundle', 'e' if variant() == 0 else 's', wear='loin')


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


# ---------------------------------------------------------------- the brickyard

LONG, WIDE, THICK = 0.064, 0.031, 0.020        # a town brick of 30 by 14 by 9 cm
GAP = 0.0065                                   # as wide as the side of the wooden frame


def mudbricks():
    return (custom('brickwet', base='#54443a', shade='#43352b', light='#66544a', bump=0.35, rough=0.45),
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


@model('brickyard', 3, 2, variants=2, uneven=0.35)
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
                box(wx - wa, wy - wb, 2 * wa, 2 * wb, 0.01, custom('stillwater', base='#5e5c42', shade='#494934', light='#747155', bump=0.04, rough=0.05, grain=6), z=-0.075, bevel=0)
            dig_low(height, lambda x, y: (np.minimum(*shape(x, y)) < 0.03) & (x > 0.03), 0.0, 0.0, 1.12, 2.0, 0.02)
        with item():
            # straw in the mud, and the heaps it comes from
            litter([(x, y, 0.012) for x, y in strewn(px, py, pr * 0.9, pr * 0.8, 260, 1)], 'reed', 0.045, 0.0045, 1)
            hx, hy = (0.24, 1.74) if v == 0 else (0.25, 0.30)
            heap(hx, hy, 0.17, 0.11, 'thatch', seed=5, rough=0.12)
            litter([(x, y, 0.11 * max(0, 1 - math.hypot(x - hx, y - hy) / 0.19) + 0.006) for x, y in strewn(hx, hy, 0.25, 0.20, 500, 2, 1.1)], 'reed', 0.055, 0.0045, 2, flat=0.5)
            ex, ey = (0.62, 1.78) if v == 0 else (0.66, 0.28)
            heap(ex, ey, 0.20, 0.13, custom('drymud', base='#8c755a', shade='#745f46', light='#a38c6e', bump=0.9), seed=8, rough=0.10)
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
                mx, my = 1.66, 1.86
            else:
                field_of(1.14, 0.20, 14, 13, wet, turn=-1.5, cut=6, salt=1)
                field_of(1.16, 1.36, 27, 7, damp, turn=0.8, salt=2)
                field_of(1.80, 0.18, 13, 14, damp, turn=1.0, salt=4)
                field_of(2.40, 0.17, 14, 9, dry, edge=True, turn=-1.0, salt=3)
                for k, (x, y, w, h, m) in enumerate(((2.40, 1.12, 0.50, 5, dry), (2.38, 1.30, 0.52, 5, dry), (2.42, 1.49, 0.50, 4, dry), (2.40, 1.67, 0.50, 5, dry), (2.41, 1.84, 0.28, 3, damp))):
                    drying_wall(x, y, w, h, m, turn=c.uniform(-1.5, 1.5), salt=k)
                mx, my = 1.60, 1.20
            frame_(mx, my, 12)
            heap(mx - 0.16, my + 0.01, 0.075, 0.045, wet, seed=3, rough=0.15)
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
            person(mx + 0.02, my - 0.02, 'mould', 'n' if v == 0 else 'w', wear='loin')
            person(px + 0.60, py + 0.14, 'shoulder', 'e', wear='loin', holds='basket', phase=0.3)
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


@model('woodcutter', 2, 2, variants=2, uneven=0.25, margin=(0.6, 1.7, 1.9, 0.35))
def woodcutter():
    v = variant()
    chips = custom('chips', base='#d3b88c', shade='#b99b6c', light='#e4cfa8', bump=0.1)
    if v == 0:
        # an acacia half cut through, one felled and being lopped, its logs and brush
        with fragile():
            tree(0.36, 0.46, 1.25, 0.44, 'acacia', seed=3, leaves=0.8)
        with item():
            lathe(0.375, 0.485, [(0.050, 0), (0.036, 0.030), (0.036, 0.040), (0.050, 0.070)], 'woodpale', 0.155, n=14)      # the notch, at breast height
            stump(1.62, 0.92, 0.062, 0.09, salt=1)
            timber([(1.46, 0.98, 0.075), (1.22, 1.05, 0.085), (1.00, 1.03, 0.070), (0.80, 1.12, 0.080)], 0.058, stubs=4, salt=1)
            crown(0.62, 1.20, 0.085, 0.30, salt=1)
            for i, (y, x0, long) in enumerate(((1.56, 1.26, 0.42), (1.665, 1.22, 0.47), (1.77, 1.28, 0.40), (1.875, 1.25, 0.38))):
                timber([(x0, y, 0.046), (x0 + long * 0.45, y + 0.022 * (-1) ** i, 0.052), (x0 + long, y + 0.008, 0.044)], 0.044 - 0.004 * (i % 2), stubs=1, salt=i + 5)
            for i, (y, x0, long) in enumerate(((1.62, 1.30, 0.36), (1.72, 1.24, 0.40), (1.82, 1.30, 0.33))):
                timber([(x0, y, 0.120), (x0 + long * 0.5, y - 0.016 * (-1) ** i, 0.128), (x0 + long, y, 0.118)], 0.038, stubs=1, salt=i + 11)
            timber([(1.30, 1.68, 0.188), (1.48, 1.70, 0.196), (1.62, 1.67, 0.186)], 0.034, salt=17)
            brush(1.36, 0.40, 0.86, 0.44, 0.25, salt=2)
            # a log dressed with the adze, on two billets
            for x in (0.30, 0.62):
                rod((x, 1.62, 0.028), (x + 0.02, 1.80, 0.028), 0.027, 'bark', n=10)
            timber([(0.20, 1.71, 0.085), (0.46, 1.70, 0.090), (0.74, 1.72, 0.084)], 0.040, salt=21, peeled=True)
            for x, y, a, b, n, k in ((0.47, 0.56, 0.24, 0.18, 150, 1), (1.56, 0.98, 0.24, 0.17, 230, 2), (0.48, 1.76, 0.34, 0.15, 330, 3), (1.0, 1.10, 0.35, 0.12, 90, 4)):
                litter(strewn(x, y, a, b, n, k), chips, 0.026, 0.013, k, flat=0.35)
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
            lathe(1.628, 0.535, [(0.040, 0), (0.028, 0.025), (0.028, 0.034), (0.040, 0.060)], 'woodpale', 0.16, n=14)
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
            for i, (y, x0, long) in enumerate(((1.58, 1.24, 0.44), (1.69, 1.20, 0.50), (1.80, 1.27, 0.42))):
                timber([(x0, y, 0.047), (x0 + long * 0.5, y + 0.010 * (-1) ** i, 0.048), (x0 + long, y, 0.045)], 0.045, m='trunk', salt=i + 5)
            for i, (y, x0, long) in enumerate(((1.635, 1.27, 0.40), (1.745, 1.24, 0.42))):
                timber([(x0, y, 0.124), (x0 + long * 0.5, y - 0.02 * (-1) ** i, 0.130), (x0 + long, y, 0.120)], 0.040, stubs=2, salt=i + 11)
            brush(0.56, 1.68, 0.86, 0.42, 0.24, salt=2)
            for x, y, a, b, n, k in ((1.52, 0.62, 0.22, 0.16, 150, 1), (0.36, 0.72, 0.22, 0.15, 170, 2), (0.96, 0.40, 0.18, 0.12, 90, 3), (1.45, 1.45, 0.34, 0.10, 170, 4)):
                litter(strewn(x, y, a, b, n, k), chips, 0.026, 0.013, k, flat=0.35)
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
