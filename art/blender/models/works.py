# SPDX-License-Identifier: GPL-3.0-or-later
"""Great works: what their models share. Stones laid by hand in unequal courses, ramps of rubble or brick,
sledges, stocks of blocks. The models are in works_city.py, works_pyramids.py and works_temples.py."""
import contextlib
import math

import numpy as np

from nile import *
from nile import flesh, materials, stage
from nile.weather import field

# Stone and earth of the great works, beside the kit's own. Several tones of one stone, dealt out block by block.
TONES = {
    'core1': dict(base='#c3ac83', shade='#a68c62', light='#d3bf99', kind='stone', bump=0.8),
    'core2': dict(base='#b79f77', shade='#99805a', light='#c9b38c', kind='stone', bump=0.8),
    'core3': dict(base='#cdb993', shade='#b39b71', light='#dccba8', kind='stone', bump=0.8),
    'tura1': dict(base='#f0e8d8', shade='#e2d7c1', light='#f8f3e8', kind='stone', bump=0.14, rough=0.7),
    'tura2': dict(base='#ece3d1', shade='#dccfb7', light='#f5efe2', kind='stone', bump=0.14, rough=0.7),
    'tura3': dict(base='#f4eee1', shade='#e8dfcd', light='#faf6ee', kind='stone', bump=0.12, rough=0.7),
    'joint': dict(base='#b9aa8d', shade='#9f8f72', light='#c9bb9f', bump=0.3),
    'pave1': dict(base='#dccfb4', shade='#c5b592', light='#e8dec8', bump=0.3),
    'pave2': dict(base='#d2c3a5', shade='#baa884', light='#e0d4bb', bump=0.3),
    'ledge': dict(base='#cbb894', shade='#b3a07a', light='#d9c9a9', bump=0.5),
    'dimwater': dict(base='#6d8583', shade='#52696a', light='#8fa29c', bump=0.1, rough=0.15, grain=6),
    'chips': dict(base='#dccfb2', shade='#c0ae8b', light='#ece3cf', bump=0.9),
    'rampside': dict(base='#bfa980', shade='#98825b', light='#d6c39e', kind='stone', bricks=(0.15, 0.05, 0.012, 0.28), grain=30.0, bump=1.0),
    'ramptop': dict(base='#cbb78f', shade='#b39c72', light='#dac9a6', bump=0.9),
    'track': dict(base='#a68f6b', shade='#8d7654', light='#b9a27d', bump=0.5),
    'bedrock': dict(base='#d0bf9c', shade='#b6a27c', light='#dfd1b4', bump=0.6),
    'rockrough': dict(base='#c0a980', shade='#a18961', light='#d2bd97', bump=1.0),
    'saq1': dict(base='#b3a286', shade='#94836a', light='#c5b59a', kind='stone', bump=0.8),
    'saq2': dict(base='#a69579', shade='#88775d', light='#b9a98d', kind='stone', bump=0.8),
    'saq3': dict(base='#bdad90', shade='#a08f73', light='#cebfa4', kind='stone', bump=0.8),
    'turawall': dict(base='#ece4d3', shade='#d9ccb4', light='#f5f0e4', kind='stone', bricks=(0.075, 0.034, 0.0022, 0.2), bump=0.15, rough=0.75),
    'gleam': dict(base='#ece5d6', shade='#d8ccb6', light='#f6f2e8', kind='plaster', bump=0.25),
    'gleamworn': dict(base='#dccfb7', shade='#b99c77', light='#ece3d2', kind='plaster', bump=0.4),
    'mudcoat': dict(base='#a48c6c', shade='#8a7255', light='#b69f7f', kind='earth', bump=0.45),
    'basalt1': dict(base='#3f3d3b', shade='#302e2d', light='#4e4b48', bump=0.12, rough=0.5),
    'basalt2': dict(base='#484643', shade='#383634', light='#595652', bump=0.12, rough=0.5),
    'rose1': dict(base='#b58377', shade='#91635a', light='#cba096', kind='stone', bump=0.3, speckle=0.6),
    'rose2': dict(base='#a8786d', shade='#855951', light='#bf948a', kind='stone', bump=0.3, speckle=0.6),
    'polished': dict(base='#bb8f84', shade='#966a61', light='#d6b3a8', bump=0.06, speckle=1.1, grain=30.0, rough=0.45),
    'pounded': dict(base='#b8958b', shade='#97736a', light='#cdb0a6', bump=0.8, speckle=0.6, rough=0.9),
    'electrum': dict(base='#ecd9a2', shade='#dbc383', light='#f7ebc6', bump=0.05, rough=0.4, metal=0.45),
    'electrumdark': dict(base='#c4a868', shade='#ad9052', light='#d4bc84', bump=0.05, rough=0.45, metal=0.6),
    'quartzite': dict(base='#a4523d', shade='#87402f', light='#ba6b54', kind='stone', bump=0.3),
    'sandpale1': dict(base='#d2b185', shade='#ba966a', light='#e0c49c', kind='stone', bump=0.3),
    'sandpale2': dict(base='#cba87a', shade='#b28d60', light='#dabb91', kind='stone', bump=0.3),
    'alabaster': dict(base='#efe3c8', shade='#dcc9a4', light='#f8f1df', bump=0.05, rough=0.4),
}
SAQQARA = ('saq1', 'saq2', 'saq3')
CORE, TURA, PAVE, ROSE = ('core1', 'core2', 'core3'), ('tura1', 'tura2', 'tura3'), ('pave1', 'pave2'), ('rose1', 'rose2')
BRICK = ('mud', 'mudplain')
for _name, _how in TONES.items():
    materials.TABLE.setdefault(_name, _how)


def sharp(points, faces, m, name='stones'):
    """An object from arrays with flat faces and hard edges (`flesh.cloud` leaves its faces rounded in the light)."""
    o = flesh.cloud(points, faces, m, name=name)
    if o is not None:
        o.data.polygons.foreach_set('use_smooth', np.zeros(len(o.data.polygons), bool))
    return o


def share(stage_no, a=0.0, b=1.0):
    """How far the great work has come between the points a and b of one of its stages, 0 to 1."""
    return min(1.0, max(0.0, (stage_at() - stage_no - a) / (b - a)))


def between(stage_no, a=0.0, b=1.0):
    return 0 < share(stage_no, a, b) < 1


def courses(total, mean, salt, spread=0.35, thin=1.0):
    """Heights of courses that make up `total`: no two alike; `thin` below 1 makes them lower towards the top."""
    chance = rng(f'courses{salt}')
    out, z = [], 0.0
    while z < total - 1e-6:
        h = mean * (1 + (thin - 1) * z / total) * chance.uniform(1 - spread, 1 + spread)
        if total - z - h < mean * 0.4:
            h = total - z
        out.append(h)
        z += h
    return out


class Stones:
    """Gathers many stones and makes one object of each tone."""

    def __init__(self, tones, salt='stones', shares=None):
        self.tones, self.lots, self.chance = tones, {}, rng(f'{salt}{tones}')
        self.shares = shares

    def lump(self, pts, tone=None):
        """Eight corners: four of the hidden side, then four of the seen one, in the same order."""
        tone = tone or (self.chance.choices(self.tones, self.shares)[0] if self.shares else self.chance.choice(self.tones))
        self.lots.setdefault(tone, []).append(pts)

    def block(self, x, y, z, w, d, h, turn=0.0, rough=0.0, tone=None):
        """A stone lying on z, its middle at (x, y), turned by `turn` degrees, corners off by `rough`."""
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        r = lambda: self.chance.uniform(-rough, rough)  # noqa: E731
        pts = []
        for zz in (z, z + h):
            for u, v in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)):
                a, b = u + r(), v + r()
                pts.append((x + a * c - b * s, y + a * s + b * c, zz + (r() * 0.7 if zz > z else 0)))
        self.lump(pts, tone)

    def lay(self):
        sides = np.array([(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
        for tone, lot in self.lots.items():
            p = np.asarray(lot, float).reshape(-1, 3)
            f = (sides[None] + (np.arange(len(lot)) * 8)[:, None, None]).reshape(-1, 4)
            sharp(p, f, tone)
        self.lots = {}


def face(st, a, b, c, d, rows, length=0.14, gap=0.003, rough=0.004, deep=0.03, upto=None, ragged=0.0, wear=0.0):
    """Lays courses of blocks on a flat or leaning wall. Corners seen from outside: a foot left, b foot right,
    c top right, d top left. `rows`: heights of the courses (shares of the whole). `upto`: share of the
    height that stands; `ragged` breaks its upper edge; `wear`: share of blocks that sit a little back."""
    a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d))
    n = np.cross(d - a, (b - a) if np.linalg.norm(b - a) > 1e-6 else (c - d))
    n /= np.linalg.norm(n)
    chance, total, z = st.chance, sum(rows), 0.0
    tall = np.linalg.norm(d - a)
    for h in rows:
        t0, t1 = z / total, (z + h) / total
        z += h
        l0, r0, l1, r1 = a + (d - a) * t0, b + (c - b) * t0, a + (d - a) * t1, b + (c - b) * t1
        wide = np.linalg.norm(r0 - l0)
        if wide < 0.03:
            continue
        cuts = [0.0]
        while cuts[-1] < 1:
            q = cuts[-1] + length * chance.uniform(0.6, 1.45) * min(1.6, max(0.7, h / (total / len(rows)))) / wide
            cuts.append(1.0 if q > 1 - 0.45 * length / wide else q)
        g, v = gap / wide, gap / max(1e-6, h) * total / tall if tall else 0
        for u0, u1 in zip(cuts, cuts[1:]):
            if upto is not None and t1 > upto + (chance.uniform(-ragged, ragged) if ragged else 0):
                continue
            if u1 - u0 < 2.2 * g:
                continue
            out = chance.uniform(-rough, rough) - (deep * 0.3 if wear and chance.random() < wear else 0)
            quad = []
            for u, w in ((u0 + g, v), (u1 - g, v), (u1 - g, 1 - v), (u0 + g, 1 - v)):
                lo, hi = l0 + (r0 - l0) * u, l1 + (r1 - l1) * u
                quad.append(lo + (hi - lo) * w)
            st.lump([tuple(p - n * deep) for p in quad] + [tuple(p + n * (out + chance.uniform(-rough, rough) * 0.35)) for p in quad])


def smooth_face(tones, a, b, c, d, rows, length=0.2, wave=0.003, salt=0, shares=None):
    """A dressed face with joints too fine to see: only the tone changes from block to block, and the surface is
    nearly but not quite even. Corners as in `face`."""
    a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d))
    n = np.cross(d - a, b - a if np.linalg.norm(b - a) > 1e-6 else c - d)
    n /= np.linalg.norm(n)
    chance, total, z, lots = rng(f'smooth{salt}{a[0]:.2f}{a[1]:.2f}{b[0]:.2f}'), sum(rows), 0.0, {}
    out = lambda t: n * wave * math.sin(t * 37.0 + a[0] * 5)  # noqa: E731
    for h in rows:
        t0, t1 = z / total, min(1.0, (z + h) / total)
        z += h
        l0, r0, l1, r1 = a + (d - a) * t0 + out(t0), b + (c - b) * t0 + out(t0), a + (d - a) * t1 + out(t1), b + (c - b) * t1 + out(t1)
        wide = max(np.linalg.norm(r0 - l0), 1e-4)
        u, mostly = 0.0, chance.choice(tones)       # stones of one course often come from one bed of the quarry
        while u < 1:
            v = u + length * chance.uniform(0.6, 1.5) / wide
            v = 1.0 if v > 1 - 0.4 * length / wide else v
            tone = chance.choices(tones, shares)[0] if shares else mostly if chance.random() < 0.45 else chance.choice(tones)
            lots.setdefault(tone, []).append([l0 + (r0 - l0) * u, l0 + (r0 - l0) * v, l1 + (r1 - l1) * v, l1 + (r1 - l1) * u])
            u = v
    for tone, lot in lots.items():
        p = np.asarray(lot, float).reshape(-1, 3)
        sharp(p, np.arange(len(p)).reshape(-1, 4), tone, 'dressed')


def smooth_body(tones, x0, y0, x1, y1, z0, h, lean, rows, sides='swe', top=None, **how):
    """A leaning body with dressed faces; `top`: tone of its upper side."""
    lo = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)]
    k = lean
    hi = [(x0 + k, y0 + k, z0 + h), (x1 - k, y0 + k, z0 + h), (x1 - k, y1 - k, z0 + h), (x0 + k, y1 - k, z0 + h)]
    for side, (p, q) in {'s': (3, 2), 'e': (2, 1), 'n': (1, 0), 'w': (0, 3)}.items():
        if side in sides:
            smooth_face(tones, lo[p], lo[q], hi[q], hi[p], rows, **how)
    if 'n' not in sides:
        mesh([lo[1], lo[0], hi[0], hi[1]], [(0, 1, 2, 3)], tones[0], name='back')
    if top:
        mesh(hi, [(0, 1, 2, 3)], top, name='top')


def slabs(tones, x0, y0, x1, y1, z, size=0.16, h=0.012, side='pave1', salt=0):
    """Close-laid paving or a stone roof: joints without gaps, seen only by the tone of the slabs."""
    box(x0, y0, x1 - x0, y1 - y0, h, side, z=z, bevel=0)
    zz = z + h + 0.0012
    smooth_face(tones, (x0, y1, zz), (x1, y1, zz), (x1, y0, zz), (x0, y0, zz), courses(y1 - y0, size * 0.8, f'slabs{x0:.2f}{y0:.2f}{salt}', 0.3), length=size * 1.2, wave=0.0006, salt=f'{salt}s')


def ringed(st, x0, y0, x1, y1, z0, h, lean, rows, sides='swe', **how):
    """The faces of a four-sided body that leans in by `lean` at its top, laid in courses."""
    lo = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)]
    k = lean
    hi = [(x0 + k, y0 + k, z0 + h), (x1 - k, y0 + k, z0 + h), (x1 - k, y1 - k, z0 + h), (x0 + k, y1 - k, z0 + h)]
    for side, (p, q) in {'s': (3, 2), 'e': (2, 1), 'n': (1, 0), 'w': (0, 3)}.items():
        if side in sides:
            face(st, lo[p], lo[q], hi[q], hi[p], rows, **how)


def solid(x0, y0, x1, y1, z, h, lean, m, stone=True):
    """The body behind the stones, a plain leaning block."""
    box(x0, y0, x1 - x0, y1 - y0, h, m, z=z, lean=lean, bevel=0)
    stage.mass(x0, y0, x1 - x0, y1 - y0, z + h, stone)


def floor(st, x0, y0, x1, y1, z, h=0.02, size=0.2, rough=0.004, gap=0.004, hole=None, tone=None, part=1.0, turned=False):
    """Paving or the top of a course: rows of unequal slabs, joints broken. `part`: share laid, from the north.
    `hole` (x0, y0, x1, y1) is left open."""
    chance = st.chance
    y = y0
    while y < y1 - 1e-6:
        d = size * chance.uniform(0.7, 1.2)
        d = y1 - y if y1 - y - d < size * 0.45 else d
        if y + d > y0 + (y1 - y0) * part + 1e-6 and part < 1:
            break
        x = x0
        while x < x1 - 1e-6:
            w = size * chance.uniform(0.7, 1.7)
            w = x1 - x if x1 - x - w < size * 0.5 else w
            if not (hole and x + w > hole[0] and x < hole[2] and y + d > hole[1] and y < hole[3]):
                st.block(x + w / 2, y + d / 2, z, w - gap * 2, d - gap * 2, h + chance.uniform(-rough, rough), rough=min(rough, gap), tone=tone)
            x += w
        y += d


class Ribbed:
    """A wall whose outer face is folded into tall ribs and niches, built bay by bay, so that every bay can have a
    height and a coat of its own. (x, y) is where its inner line begins; it runs `long` tiles towards the east
    (out 's' or 'n') or the south (out 'e' or 'w'); `out` is the side of the ribs."""

    def __init__(self, x, y, long, out, thick, bay=0.2, depth=0.05, batter=0.06, salt=0):
        self.x, self.y, self.out, self.t, self.depth, self.batter = x, y, out, thick, depth, batter
        self.n = max(1, round(long / bay))
        self.p, self.long = long / self.n, long
        self.chance = rng(f'ribbed{x:.2f}{y:.2f}{out}{salt}')

    def at(self, u, v):
        return {'s': (self.x + u, self.y + v), 'n': (self.x + u, self.y - v), 'e': (self.x + v, self.y + u), 'w': (self.x - v, self.y + u)}[self.out]

    def lump(self, st, u0, u1, v0, v1, z0, z1, tone, inner=0.0):
        b = self.batter
        low = [(u0, v0 + inner * z0), (u1, v0 + inner * z0), (u1, v1 - b * z0), (u0, v1 - b * z0)]
        high = [(u0, v0 + inner * z1), (u1, v0 + inner * z1), (u1, v1 - b * z1), (u0, v1 - b * z1)]
        st.lump([(*self.at(u, v), z0) for u, v in low] + [(*self.at(u, v), z1) for u, v in high], tone)

    def raise_(self, st, height, coat, top, deep=3, skip=None):
        """height(k) and coat(k) for the bay at k (0 to 1 along the wall). `deep`: every so many bays a deeper niche.
        `skip` (from, to) along the wall is left open, a gateway."""
        tops = []
        for i in range(self.n):
            k = (i + 0.5) / self.n
            h = height(k)
            u, p = i * self.p, self.p
            if h <= 0 or (skip and u + p > skip[0] and u < skip[1]):
                continue
            tone, d = coat(k), self.depth
            t = self.t - d
            self.lump(st, u, u + p, 0, t, 0, h, tone, inner=0.02)
            foot = min(h, 0.06)
            self.lump(st, u, u + p, t - 0.01, t + d * 0.96, 0, foot, tone)     # the ribs stand on a low plinth
            if h > 0.1:
                wide = p * 0.5 * self.chance.uniform(0.93, 1.07)
                a = u + (p - wide) / 2
                self.lump(st, a, a + wide, t - 0.01, self.t, foot - 0.002, h, tone)
                if deep and i % deep != 1:              # a step inside the niche, except in the deep ones
                    self.lump(st, a - p * 0.12, a + wide + p * 0.12, t - 0.01, t + d * 0.45, foot - 0.002, h, tone)
            tops.append((u, h))
        # the top of the wall runs on without a break as long as its height is the same
        while tops:
            u0, h = tops[0]
            n = 1
            while n < len(tops) and tops[n][1] == h and abs(tops[n][0] - tops[n - 1][0] - self.p) < 1e-6:
                n += 1
            zz = h + self.chance.uniform(0.007, 0.012)
            self.lump(st, u0, u0 + n * self.p, 0.01, self.t - 0.01, h - 0.012, zz, top, inner=0.02)
            tops = tops[n:]


def scree(points, m='chips', salt=0, low=0.008, high=0.03):
    """Loose chips and small stones at [(x, y, z), ...]."""
    st = Stones((m,), f'scree{salt}{len(points)}')
    for x, y, z in points:
        s = low + (high - low) * st.chance.random() ** 2.2
        st.block(x, y, z - s * 0.2, s * st.chance.uniform(0.8, 1.9), s * st.chance.uniform(0.7, 1.2), s * st.chance.uniform(0.5, 1.0), st.chance.uniform(0, 180), s * 0.2)
    st.lay()


def spill(x, y, r, n, m='chips', salt=0, squash=0.7, z=0.0, **how):
    """Chips spread round a point, thicker in the middle."""
    chance = rng(f'spill{x:.2f}{y:.2f}{salt}')
    pts = []
    for _ in range(n):
        a, q = chance.uniform(0, math.tau), abs(chance.gauss(0, r * 0.5))
        pts.append((x + q * math.cos(a), y + q * math.sin(a) * squash, z))
    scree(pts, m, f'{salt}{x:.2f}{y:.2f}', **how)


def spoil(x, y, r, h, m='chips', seed=1, squash=0.8):
    """A heap of what the masons threw away: chips and dust, coarser at its foot."""
    heap(x, y, r, h, m, rough=0.05, seed=seed, squash=squash, n=34)
    chance, pts = rng(f'spoil{x:.2f}{y:.2f}'), []
    for _ in range(int(900 * r)):
        a, t = chance.uniform(0, math.tau), min(1.15, abs(chance.gauss(0.75, 0.3)))
        z = h * (1 - t ** 1.7) if t < 1 else 0
        pts.append((x + r * t * math.cos(a), y + r * t * math.sin(a) * squash, z))
    scree(pts, m, f'spoil{x:.2f}{y:.2f}', 0.012, 0.05)


def stock(x, y, n=6, size=(0.19, 0.13, 0.1), tones=CORE, salt=0, rows=3, two=True, z=0.0):
    """Blocks waiting to be laid: rows not quite straight, sizes not quite alike, a few on top of others."""
    st = Stones(tones, f'stock{x:.2f}{y:.2f}{salt}')
    c, spots = st.chance, []
    for i in range(n):
        w, d, h = (s * c.uniform(0.8, 1.2) for s in size)
        px, py = x + (i % rows) * size[0] * 1.22 + c.uniform(-.015, .015), y + (i // rows) * size[1] * 1.45 + c.uniform(-.012, .012)
        st.block(px, py, z, w, d, h, c.gauss(0, 5), 0.005)
        spots.append((px, py, h))
    if two:
        for px, py, h in spots[:: 3][: max(1, n // 4)]:
            st.block(px + 0.02, py + 0.01, z + h + 0.004, size[0] * 0.85, size[1] * 0.9, size[2] * 0.8, c.gauss(0, 9), 0.005)
    st.lay()


def pots(points, tones=('pot', 'potpale'), size=0.075, salt=0):
    """Rough jars by the hundred, each its own size, some fallen over: points [(x, y), ...]."""
    prof, n = ((0.10, 0), (0.24, 0.3), (0.27, 0.62), (0.19, 0.86), (0.15, 0.95), (0.2, 1.0)), 8
    chance, lots = rng(f'pots{salt}'), {}
    ring = [(math.cos(math.tau * k / n), math.sin(math.tau * k / n)) for k in range(n)]
    for x, y in points:
        s, lying = size * chance.uniform(0.75, 1.25), chance.random() < 0.3
        a = chance.uniform(0, math.tau)
        ca, sa = math.cos(a), math.sin(a)
        v = []
        for r, h in prof:
            for c, q in ring:
                u, w, t = r * c * s, r * q * s, h * s
                if lying:
                    u, t = t, 0.2 * s + u * 0.8
                v.append((x + u * ca - w * sa, y + u * sa + w * ca, max(0.001, t)))
        lots.setdefault(chance.choice(tones), []).append(v)
    m = len(prof)
    f = np.array([(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(m - 1) for k in range(n)])
    for tone, lot in lots.items():
        p = np.asarray(lot, float).reshape(-1, 3)
        flesh.cloud(p, (f[None] + (np.arange(len(lot)) * m * n)[:, None, None]).reshape(-1, 4), tone, True, name='pots')


def drying(x, y, nx, ny, step=(0.082, 0.05), size=(0.066, 0.034, 0.018), tones=('mudplain', 'mud', 'mudfoot'), salt=0):
    """Bricks fresh from the mould, drying in rows on the ground, a few already taken away."""
    st = Stones(tones, f'drying{x:.2f}{y:.2f}{salt}')
    c = st.chance
    for j in range(ny):
        gone = c.random() * 0.25
        for i in range(nx):
            if c.random() > gone:
                st.block(x + step[0] * i + c.gauss(0, 0.003), y + step[1] * j + c.gauss(0, 0.003), 0, *size, c.gauss(0, 3), 0.002, 'mudwet' if j >= ny - 2 else None)
    st.lay()


def _along(path, step):
    """Points at even distances along a bent line [(x, y, z), ...], corners kept."""
    out = [np.asarray(path[0], float)]
    for p, q in zip(path, path[1:]):
        p, q = np.asarray(p, float), np.asarray(q, float)
        n = max(1, round(np.linalg.norm(q - p) / step))
        out += [p + (q - p) * i / n for i in range(1, n + 1)]
    return out


def bank(path, w, m='rampside', top='ramptop', batter=0.16, foot=0.0, step=0.11, track=None, kerb=0.0, chips=0, salt=0, both=True):
    """A ramp: a bank along the middle line `path` [(x, y, height), ...], w wide at its top, its sides sloping out
    to `foot` (a height, or a function of x and y). `kerb`: rough stones along its edges, that high. `track`:
    material of the worn middle on which the sledges run."""
    pts = _along(path, step)
    chance = rng(f'bank{path[0]}{salt}')
    ground = foot if callable(foot) else (lambda x, y: foot)
    left, right, side_v, top_v, mid_v, edge = [], [], [], [], [], []
    for i, p in enumerate(pts):
        t = pts[min(len(pts) - 1, i + 1)] - pts[max(0, i - 1)]
        long = math.hypot(t[0], t[1]) or 1
        nx, ny = -t[1] / long, t[0] / long
        row = []
        for q in (1, -1):
            r = w / 2 * (1 + chance.uniform(-0.05, 0.05))
            tx, ty = p[0] + nx * r * q, p[1] + ny * r * q
            g = min(p[2], ground(tx, ty))
            out = batter * (p[2] - g) * chance.uniform(0.85, 1.2)
            row.append(((tx, ty, p[2] + chance.uniform(-.006, .006)), (tx + nx * out * q, ty + ny * out * q, g)))
            if kerb and i % 1 == 0:
                edge.append((tx - nx * 0.025 * q, ty - ny * 0.025 * q, p[2], math.degrees(math.atan2(t[1], t[0]))))
        (a, b), (c, d) = row
        side_v += [b, a, c, d]
        top_v += [a, tuple((np.array(a) * 0.62 + np.array(c) * 0.38) + (0, 0, 0.004)), tuple((np.array(a) * 0.38 + np.array(c) * 0.62) + (0, 0, 0.004)), c]
        mid_v += [tuple(np.array(a) * (1 - k) + np.array(c) * k + (0, 0, 0.0065)) for k in (0.36 + chance.uniform(-.02, .02), 0.64 + chance.uniform(-.02, .02))]
    n = len(pts)
    f = []
    for i in range(n - 1):
        k = i * 4
        f += [(k, k + 1, k + 5, k + 4), (k + 2, k + 3, k + 7, k + 6)]
    f += [(0, 1, 2, 3), tuple(4 * (n - 1) + j for j in range(4))]
    mesh(side_v, f, m, name='bank')
    mesh(top_v, [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for i in range(n - 1) for j in range(3)], top, name='banktop')
    if track:
        mesh(mid_v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n - 1)], track, name='track')
    if kerb:
        st = Stones(CORE, f'kerb{salt}{path[0]}')
        for x, y, z, turn in edge:
            if st.chance.random() < 0.86:
                st.block(x, y, z - 0.02, 0.11 * st.chance.uniform(0.6, 1.1), 0.045 * st.chance.uniform(0.8, 1.3), 0.02 + kerb * st.chance.uniform(0.5, 1.2), turn + st.chance.gauss(0, 7), 0.006)
        st.lay()
    if chips:
        out = []
        for _ in range(chips):
            p = pts[chance.randrange(n)]
            a, r = chance.uniform(0, math.tau), chance.uniform(0.2, 0.5) * w
            out.append((p[0] + r * math.cos(a), p[1] + r * math.sin(a), p[2]))
        scree(out, 'chips', f'b{salt}{path[0]}', 0.008, 0.024)


def terrain(x0, y0, x1, y1, height, tone, step=0.09, ragged=0.12):
    """Ground cut or left rough: `height(x, y)` arrays of heights, `tone(x, y)` arrays of tone numbers and the names."""
    nx, ny = max(1, round((x1 - x0) / step)), max(1, round((y1 - y0) / step))
    xs, ys = np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1)
    gx, gy = np.meshgrid(xs, ys)
    z = np.maximum(height(gx, gy), 0.004)       # what sinks under the ground would be black: no light comes there
    z[0, :] = z[-1, :] = 0.003
    z[:, 0] = z[:, -1] = 0.003
    if ragged:          # cut rock ends where the men stopped, not along a ruler
        near = np.clip(1 - np.minimum(np.minimum(gx - x0, x1 - gx), np.minimum(gy - y0, y1 - gy)) / (3 * ragged), 0, 1) ** 2
        gx = gx + ragged * near * (0.7 * swell(gx, gy, 0.9, 31) + 0.5 * swell(gx, gy, 0.27, 33))
        gy = gy + ragged * near * (0.7 * swell(gx, gy, 0.9, 32) + 0.5 * swell(gx, gy, 0.27, 34))
        gx, gy = np.clip(gx, x0 - 0.1, x1 + 0.1), np.clip(gy, y0 - 0.09, y1 + 0.1)
    p = np.stack([gx, gy, z], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nx), np.arange(ny))
    a = (j * (nx + 1) + i).ravel()
    f = np.stack([a, a + 1, a + nx + 2, a + nx + 1], 1)
    mx, my = (xs[:-1] + xs[1:])[i] / 2, (ys[:-1] + ys[1:])[j] / 2
    kind, names = tone(mx, my)
    for k, name in enumerate(names):
        part = f[kind.ravel() == k]
        if len(part):
            used, back = np.unique(part, return_inverse=True)
            sharp(p[used], back.reshape(part.shape), name, 'ground_cut')


def swell(x, y, wave, salt):
    """Soft chance over the ground, -1 to 1, as arrays."""
    p = np.stack([x.ravel(), y.ravel(), np.zeros(x.size)], 1)
    return field(p, wave, salt).reshape(x.shape)


@contextlib.contextmanager
def nothing():
    yield


def haul(x, y, z=0.0, heading=0.0, slope=0.0, men=5, load=(0.2, 0.14, 0.11), tone='core3', water=True, behind=True, wear='loin', gap=0.16, pushers=0):
    """A block on a sledge at (x, y) and the file of men who draw it uphill along `heading` (degrees, 0 east, 90
    south), the leader with the rope over his shoulder; a man pours water before the runners."""
    a = math.radians(heading)
    c, s = math.cos(a), math.sin(a)
    at = lambda u, v, w=0.0: (x + u * c - v * s, y + u * s + v * c, z + u * slope + w)  # noqa: E731
    w, d, h = load
    r = w * 0.66
    for q in (-1, 1):
        tube([at(-r, q * d * 0.52, 0.016), at(r * 0.8, q * d * 0.52, 0.016), at(r * 1.35, q * d * 0.52, 0.05)], 0.014, 'wood', n=5)
    for t in (-0.7, 0.6):
        rod(at(r * t, -d * 0.6, 0.034), at(r * t, d * 0.6, 0.034), 0.011, 'wood')
    st = Stones((tone,), f'haul{x:.2f}{y:.2f}')
    pts = [at(u * w / 2, v * d / 2, zz) for zz in (0.042, 0.042 + h) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    st.lump(pts)
    st.lay()
    for t in (-0.24, 0.26):
        tube([at(w * t, -d * 0.52, 0.03), at(w * t, -d * 0.52, 0.045 + h), at(w * t, d * 0.52, 0.045 + h), at(w * t, d * 0.52, 0.03)], 0.006, 'rope', n=4)
    with working():
        first = r * 1.35 + 0.24
        for i in range(men):
            px, py, pz = at(first + gap * i, 0.032 if i % 2 else -0.032)
            person(px, py, 'pull', heading, wear=wear, phase=(i * 0.37) % 1, z=pz)
        tube([at(r * 1.2, 0, 0.05), at(first, 0, 0.17), at(first + gap * (men - 0.6), 0, 0.225)], 0.0055, 'rope', n=5)
        if water:
            px, py, pz = at(r * 1.35 + 0.1, -d * 0.5 - 0.13)
            person(px, py, 'pour', heading + 90, z=pz, holds='jar', wear=wear)
        if behind:
            px, py, pz = at(-r - 0.13, 0.02)
            person(px, py, 'lever', heading, z=pz, wear=wear)


def pegs(x0, y0, x1, y1, step=0.6, h=0.1, z=0.0):
    """Pegs and a cord round a rectangle; the cord hangs a little and one peg leans."""
    chance = rng(f'pegs{x0:.2f}{y0:.2f}')
    pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
    line = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, round(math.hypot(bx - ax, by - ay) / step))
        for i in range(n):
            px, py = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
            q = (px + chance.uniform(-.02, .02), py + chance.uniform(-.01, .01), z + h * chance.uniform(0.85, 1.15))
            rod((px, py, z), q, 0.012, 'woodup')
            line.append((q[0], q[1], q[2] - 0.02))
    line.append(line[0])
    full = []
    for p, q in zip(line, line[1:]):
        full += [p, tuple((p[k] + q[k]) / 2 - (0.018 if k == 2 else 0) for k in range(3))]
    tube(full + [line[-1]], 0.0055, 'linen', n=4)


def tools(x, y, salt=0):
    """What masons leave lying: a maul, a set square of wood, a coil of rope, a jar of water."""
    chance = rng(f'tools{x:.2f}{y:.2f}{salt}')
    rope_coil(x, y, 0.05, 2)
    jar(x + 0.13, y - 0.03, 0.9)
    a = chance.uniform(0, 3)
    rod((x + 0.02, y + 0.1, 0.012), (x + 0.02 + 0.16 * math.cos(a), y + 0.1 + 0.05 * math.sin(a), 0.012), 0.009, 'wood')
    rod((x + 0.1, y + 0.09, 0.02), (x + 0.15, y + 0.11, 0.02), 0.022, 'woodpale')


def poles(x0, x1, y, h, lifts=2, salt=0, z=0.0, deep=0.1):
    """A scaffold of thin poles tied with cord before a south wall at y."""
    chance = rng(f'poles{x0:.2f}{y:.2f}{salt}')
    n = max(2, round((x1 - x0) / 0.42) + 1)
    for i in range(n):
        px = x0 + (x1 - x0) * i / (n - 1)
        rod((px, y + deep, z), (px + chance.uniform(-.02, .02), y + deep, z + h * chance.uniform(1.04, 1.16)), 0.012, 'woodup')
    for k in range(1, lifts + 1):
        zz = z + h * k / lifts - 0.03
        rod((x0 - 0.06, y + deep + 0.012, zz + chance.uniform(-.01, .01)), (x1 + 0.06, y + deep + 0.012, zz + chance.uniform(-.01, .01)), 0.01, 'wood')
        for i in range(n):
            px = x0 + (x1 - x0) * i / (n - 1)
            rod((px + 0.012, y + 0.0, zz + 0.012), (px + 0.012, y + deep + 0.05, zz + 0.012), 0.009, 'wood')
        box(x0 + 0.02, y + 0.012, x1 - x0 - 0.04, deep * 0.72, 0.01, 'woodpale', z=zz + 0.02, bevel=0)
