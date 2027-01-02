# SPDX-License-Identifier: GPL-3.0-or-later
"""Landing places on the river: stakes to tie to, and what lies about there.

No quay of stone, no pier: none is known for the river in these ages. The slope of trodden earth down to the water
belongs to the bank, so the painter of the land makes it (src/render/land/landings.ts), and what stands here stands on
level ground at the top of it. The water is outside the footprint, on the side that facing() names. Everything is laid
out along the shore: `u` runs along it, `v` goes inland from the water."""
import math

from nile import *

PAINTED = {'squat': 'sit', 'count': 'write', 'shoulder': 'carry', 'hammer': 'strike', 'pole': 'reach', 'talk': 'stand', 'lift': 'bend', 'head': 'carry', 'lean': 'stand'}


class Shore:
    """The footprint seen from the water: L tiles long, D tiles deep."""

    def __init__(self):
        m, self.side = stage.now.model, facing()
        self.W, self.H = m['w'], m['h']
        self.L, self.D = (self.W, self.H) if self.side in 'ns' else (self.H, self.W)
        # which way inland is, in degrees (0 east, 90 south)
        self.inland = {'w': 0, 'e': 180, 'n': 90, 's': 270}[self.side]
        self.along = {'w': 90, 'e': 90, 'n': 0, 's': 0}[self.side]

    def at(self, u, v):
        return {'w': (v, u), 'e': (self.W - v, u), 'n': (u, v), 's': (u, self.H - v)}[self.side]

    def turn(self, degrees):
        """The direction that makes this angle with the way inland, turned towards rising u."""
        q = 1 if (self.along - self.inland) % 360 == 90 else -1
        return self.inland + q * degrees

    def folk(self, u, v, act, way=0, **how):
        """Somebody on the bank, facing `way` degrees off the way inland."""
        x, y = self.at(u, v)
        act = PAINTED.get(act, act) if stage.now.painted else act
        person(x, y, act, self.turn(way), **how)

    def mats(self, u, v, along, inland):
        """Two mats side by side, for goods that come and go: (u, v) is the middle of the place."""
        c = stage.rng(f'mats{u}')
        w, d = (along, inland) if self.side in 'ns' else (inland, along)
        x, y = self.at(u, v)
        pile(x - w / 2, y - d / 2, w, d)
        with item():
            for q in (-1, 1):
                wide = w > d
                mw, md = (w * 0.47, d * 0.9) if wide else (w * 0.9, d * 0.47)
                mx, my = (x + q * w * 0.25, y) if wide else (x, y + q * d * 0.25)
                box(mx - mw / 2, my - md / 2, mw, md, 0.007, 'reed', turn=c.uniform(-5, 5), bevel=0.002)


def stake(s, u, v, h=0.2, r=0.026, lean=8, rope=None):
    """A heavy stake driven in with mallets, its head beaten broad; turns of rope round it, perhaps the end of one. The
    game ties its boats to it."""
    x, y = s.at(u, v)
    z = 0
    a = math.radians(s.inland)
    k = h * math.tan(math.radians(lean))
    tx, ty = x + k * math.cos(a), y + k * math.sin(a)
    post(x + (tx - x) * 0.4, y + (ty - y) * 0.4, z + h * 0.4)
    ready = building() == 3 or (building() == 2 and u < s.L * 0.6)            # the last thing done on a new landing place
    with stage.only('site') if ready else item():
        rod((x, y, z - 0.02), (tx, ty, z + h), r, 'trunk', r2=r * 0.92, n=10)
        lathe(tx, ty, [(r * 0.92, 0), (r * 1.18, 0.012), (r * 1.0, 0.02)], 'woodpale', z + h - 0.006, n=12)
        for i in range(3):
            q = 0.3 + 0.09 * i
            cx, cy, cz = x + (tx - x) * q, y + (ty - y) * q, z + h * q
            tube([(cx + (r + 0.006) * math.cos(t), cy + (r + 0.006) * math.sin(t), cz + 0.004 * math.sin(t * 2)) for t in [k * math.tau / 10 for k in range(11)]], 0.0075, 'rope', n=5)
        if rope:
            p, e = (x + (tx - x) * 0.4, y + (ty - y) * 0.4, z + h * 0.4), rope
            tube([tuple(p[k] + (e[k] - p[k]) * t - (0.10 * t * (1 - t) if k == 2 else 0) for k in range(3)) for t in (0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1)], 0.0075, 'rope', n=5)


def pole_on_ground(s, u0, v0, u1, v1, r=0.011, up=0.0, blade=False, m='wood'):
    """An oar or a boat pole lying on the bank."""
    a, b = s.at(u0, v0), s.at(u1, v1)
    p, q = (*a, r + up), (*b, r + up)
    rod(p, q, r, m, n=7)
    if blade:                                           # a long leaf-shaped blade, flat on the ground
        d = [(q[i] - p[i]) / math.dist(p, q) for i in range(3)]
        side = (-d[1], d[0])
        out = []
        for along, w in ((0.0, 0.010), (0.07, 0.030), (0.17, 0.034), (0.235, 0.020), (0.25, 0.006)):
            for e in (-1, 1):
                out.append((q[0] - d[0] * (0.25 - along) + side[0] * w * e, q[1] - d[1] * (0.25 - along) + side[1] * w * e, q[2] - d[2] * (0.25 - along) + r * 0.6))
        n = len(out)
        solid = out + [(x, y, zz - 0.009) for x, y, zz in out]
        faces = [(i, i + 1, i + 3, i + 2) for i in range(0, n - 2, 2)] + [(n + i, n + i + 2, n + i + 3, n + i + 1) for i in range(0, n - 2, 2)]
        faces += [(i, i + 2, n + i + 2, n + i) for i in range(n - 2)] + [(0, 1, n + 1, n), (n - 2, n - 1, 2 * n - 1, 2 * n - 2)]
        mesh(solid, faces, m, name='blade')


def washed_up(s, spots):
    """What a high flood leaves on a bank: drifts of broken reed and brushwood in a line, a loose log."""
    c = stage.rng('drift')
    with stage.only('wreck'):
        for u, v, n in spots:
            stems = []
            for _ in range(n):
                a, b = s.at(u + c.gauss(0, 0.13), v + c.gauss(0, 0.035)), c.uniform(-0.5, 0.5)
                a = (min(s.W - 0.12, max(0.12, a[0])), min(s.H - 0.12, max(0.12, a[1])))
                k, t = c.uniform(0.04, 0.13), math.radians(s.along) + b
                q = c.uniform(0.004, 0.03)
                stems.append(((a[0] - k * math.cos(t) * 0.7, a[1] - k * math.sin(t) * 0.7, q), (a[0] + k * math.cos(t) * 0.7, a[1] + k * math.sin(t) * 0.7, q + c.uniform(-.004, .01))))
            reeds(stems, 'thatch', 0.006, f'drift{u}')
        u, v, _ = spots[0]
        a, b = s.at(u - 0.2, v + 0.08), s.at(u + 0.22, v - 0.03)
        rod((*a, 0.03), (*b, 0.03), 0.028, 'trunk', r2=0.022, n=9)


@model('dock', 3, 2, facings=('w', 'e', 'n', 's'), uneven=0.5, site='own')
def dock():
    """A bank trodden smooth, with heavy stakes for the ropes of the ships and a clerk's mat. The ships themselves, the
    plank to their decks, and whatever is landed or waits to be taken along come and go: the game puts them there."""
    s = Shore()
    deep = s.D > 2.5                                    # three tiles inland and two along the shore, or the other way
    for u, v, h, r, lean in ((0.80, 0.98, 0.2, 0.026, 8), (1.24, 0.40, 0.21, 0.028, 8), (1.84, 0.36, 0.18, 0.025, 12)) if deep else ((0.88, 0.92, 0.2, 0.026, 8), (1.30, 0.40, 0.21, 0.028, 8), (2.12, 0.36, 0.18, 0.025, 12), (2.82, 0.42, 0.2, 0.027, 5)):
        stake(s, u, v, h, r, lean)
    with item():
        for u, v, r in ((1.10, 0.55, 0.06), (1.74 if deep else 2.0, 0.55, 0.07)):
            coil(s, u, v, r)
        # the clerk's place: a mat, his box and pot
        u, v = (1.62, 1.86) if deep else (1.44, 1.62)
        x, y = s.at(u, v)
        box(x - 0.14, y - 0.11, 0.28, 0.22, 0.008, 'reed', turn=9, bevel=0.002)
        x, y = s.at(u + 0.14, v + 0.04)
        box(x - 0.04, y - 0.025, 0.08, 0.05, 0.045, 'wood', turn=20, bevel=0.004)
        bowl(x + 0.02, y + 0.07, 0.022, 'potpale')
    # mats for what has been landed, and for what is to go
    for u, v, along, inland in ((0.44, 2.34, 0.66, 0.56), (1.40, 2.52, 0.74, 0.44)) if deep else ((2.48, 1.50, 0.66, 0.56), (0.60, 1.58, 0.74, 0.44)):
        s.mats(u, v, along, inland)
    poles(s, 0.5, 0.95)
    if building():                                      # first the slope is trodden and hoed level, then the stakes are driven in
        with stage.only('site'):
            u, v = (1.50, 1.30) if deep else (1.90, 1.20)
            for du, dv in ((0, 0), (0.15, 0.06)):
                basket(*s.at(u + du, v + dv), 0.055, 0.045, full='silt' if building() == 1 else None)
            if building() > 1:
                coil(s, 1.10, 0.55, 0.06)
            if building() == 1:
                s.folk(u - 0.28, v - 0.20, 'hoe', 180, holds='hoe', wear='loin')
            if building() == 2:
                s.folk(*((1.135, 0.425) if deep else (1.195, 0.425)), 'hammer', 90, wear='loin')
    washed_up(s, ((1.15, 1.25, 70), (1.62, 1.05, 60), (0.9, 1.5, 40)) if deep else ((1.5, 1.05, 70), (2.2, 0.95, 60), (1.2, 1.2, 40)))
    with working():
        if deep:
            s.folk(1.62, 1.86, 'write', 200, wear='long', hair='wig', who='official')
            s.folk(1.735, 0.385, 'hammer', 90, wear='loin')     # at the last stake, out of the way of a ship's own man
            # the two who carry: landward of the mats, for on the side of the water a ship's own men go to and fro
            s.folk(1.08, 2.90, 'shoulder', 205, holds='sack', wear='loin', phase=0.2)
            s.folk(0.86, 2.84, 'lift', 155, wear='loin')
        else:
            s.folk(1.44, 1.62, 'write', 200, wear='long', hair='wig', who='official')
            s.folk(2.715, 0.43, 'hammer', 90, wear='loin')
            s.folk(1.52, 1.86, 'shoulder', 205, holds='sack', wear='loin', phase=0.2)
            s.folk(1.30, 1.80, 'lift', 155, wear='loin')


def coil(s, u, v, r):
    x, y = s.at(u, v)
    for i in range(4):
        q = r * (1 - 0.13 * i)
        tube([(x + q * math.cos(t * math.tau / 14), y + q * math.sin(t * math.tau / 14), 0.012 + i * 0.012) for t in range(15)], 0.0095, 'rope', n=6)


def poles(s, u, v, n=5):
    """On a building site: the timber that was brought for the stakes and the plank."""
    if building() in (1, 2):
        with stage.only('site'):
            for i in range(n if building() == 1 else n - 3):
                a, b = s.at(u + 0.062 * i, v), s.at(u + 0.03 + 0.06 * i, v + 0.42)
                rod((*a, 0.03), (*b, 0.03), 0.026, 'trunk', n=9)


@model('ferry', 1, 2, facings=('w', 'e', 'n', 's'), uneven=0.5, site='own')
def ferry():
    """The least that can be: one stake at the head of the slope, pole and paddle, a mat on four poles where people wait.
    The boat itself lies down at the water, wherever that is."""
    s = Shore()
    c = rng()
    deep = s.D > 1.5                                    # two tiles inland and one along the shore, or the other way
    with item():
        pole_on_ground(s, *((0.13, 1.10, 0.17, 0.24) if deep else (0.16, 0.30, 0.44, 0.94)), 0.009)
        pole_on_ground(s, *((0.20, 1.02, 0.215, 0.32) if deep else (0.26, 0.26, 0.52, 0.86)), 0.009, blade=True)
    u, v = (0.82, 0.40) if deep else (0.50, 0.24)
    stake(s, u, v, 0.21, 0.029, rope=(*s.at(u - 0.17, v - 0.10), 0.012))
    poles(s, 0.2, 0.42 if not deep else 1.1, 4)
    # the shade
    su, sv = (0.52, 1.52) if deep else (1.58, 0.72)
    a, b = s.at(su - 0.24, sv - 0.17), s.at(su + 0.24, sv + 0.17)
    x0, x1, y0, y1 = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])
    with fragile():
        for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
            h = 0.42 - (0.05 if py == y1 else 0)
            rod((px, py, 0), (px + c.uniform(-.015, .015), py, h + 0.03), 0.0125, 'bark')
        for py, h in ((y0, 0.42), (y1, 0.37)):
            rod((x0 - 0.05, py, h), (x1 + 0.05, py, h + 0.01), 0.010, 'bark')
        reed_roof(x0 - 0.05, y0 - 0.05, x1 - x0 + 0.1, y1 - y0 + 0.1, 0.435, slope=0.05, ragged=0.04, thick=0.01)
    if building():                                      # reeds for the shade, and then its poles
        with stage.only('site'):
            for i in range(4 - building()):
                reed_bundle(*s.at(su, sv + (0.08 if deep else -0.08) + 0.085 * i), 0.44, 0.032, ('reed', 'reedgreen')[i % 2], turn=(0 if s.side in 'ns' else 90) + 4 * i - 5)
            if building() > 2:
                for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                    rod((px, py, 0), (px, py, 0.44 - (0.05 if py == y1 else 0)), 0.0125, 'bark')
    with item():
        for du, dv, k in ((-0.36, -0.12, 0.9), (-0.34, 0.02, 1.1), (-0.30, 0.13, 0.75)) if deep else ((-0.36, 0.06, 0.95), (-0.33, 0.17, 1.1), (0.33, 0.12, 0.8)):
            px, py = s.at(su + du, sv + dv)
            jar(px, py, k, 'pot' if k > 0.8 else 'potpale')
        coil(s, *((0.60, 0.26) if deep else (0.32, 0.12)), 0.055)
        px, py = s.at(*((0.86, 1.72) if deep else (1.86, 0.44)))
        basket(px, py, 0.055, 0.07, 'dates')
    washed_up(s, ((0.62, 0.8, 40), (0.5, 1.3, 40)) if deep else ((1.2, 0.5, 40), (1.6, 0.72, 40)))
    with working():
        s.folk(*((0.84, 0.62) if deep else (0.62, 0.42)), 'squat', 180, wear='loin')
        s.folk(su + 0.02, sv + (0.24 if s.side in 'nw' else -0.24), 'squat', 180)
        s.folk(*((0.84, 1.18) if deep else (1.9, 0.6)), 'stand', 180, woman=True, holds='basket')
