# SPDX-License-Identifier: GPL-3.0-or-later
"""Landing places on the river: a bank of trodden earth cut to a slope, stakes to tie to, and what lies about there.

No quay of stone, no pier: none is known for the river in these ages. The water is outside the footprint, on the
side that facing() names. Everything is laid out along the shore: `u` runs along it, `v` goes inland from the water."""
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

    def rise(self, v):
        """Height of the bank: it climbs from the water's edge and runs out into the level ground."""
        top = 0.115
        run = min(1.0, max(0.0, v / 0.95))
        up = top * run * run * (3 - 2 * run)
        back = min(1.0, max(0.0, (self.D - 0.12 - v) / 0.55))
        return up * back * back * (3 - 2 * back)

    def folk(self, u, v, act, way=0, **how):
        """Somebody on the bank, facing `way` degrees off the way inland."""
        x, y = self.at(u, v)
        act = PAINTED.get(act, act) if stage.now.painted else act
        person(x, y, act, self.turn(way), z=self.rise(v), **how)


def bank(s, worn=(), cut=None):
    """The slope: trodden earth above, damp clay below it, black mud at the water's edge, in uneven tongues.
    `worn`: [(u, width), ...] ways worn smooth by feet, where the damp is carried up."""
    c = stage.rng('bank')
    step = 0.026
    nu, nv = round(s.L / step), round(s.D / step)
    f = [(c.uniform(0, 6.3), c.uniform(1.4, 9.0), c.uniform(0.3, 1.0)) for _ in range(9)]

    def wave(u, k=0):
        return sum(a * math.sin(q * u + p + k) for p, q, a in f) / 5.0
    tones = {'mudwet': [], 'silt': [], 'clay': [], 'earth': []}
    pts = {}

    def corner(i, j):
        if (i, j) not in pts:
            u, v = i * step, j * step
            z = s.rise(v) * min(1.0, 0.3 + 4 * min(u, s.L - u) / s.L)
            for w, wide in worn:
                z -= 0.018 * math.exp(-((u - w) / wide) ** 2) * (1 if v < 1.1 else 0.4)
            z += c.uniform(-0.0028, 0.0028)
            pts[i, j] = (*s.at(u, v), max(0.001, z + 0.003))
        return pts[i, j]
    for i in range(nu):
        for j in range(nv):
            u, v = (i + 0.5) * step, (j + 0.5) * step
            edge = min(u, s.L - u)
            if edge < 0.05 + 0.035 * (1 + wave(v * 2.3, i > nu / 2)) or v > s.D - 0.16 + 0.07 * wave(u * 1.7, 2):
                continue                                   # its rim is uneven and runs out into the ground
            low = v + 0.045 * wave(u * 1.6) + c.gauss(0, 0.022)
            for w, wide in worn:
                low -= 0.16 * math.exp(-((u - w) / wide) ** 2)
            tone = 'mudwet' if low < 0.13 else 'silt' if low < 0.2 + 0.03 * wave(u * 3) else 'clay' if low < 0.42 else 'earth'
            tones[tone].append((corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)))
    with paving():
        for m, quads in tones.items():
            index, verts, faces = {}, [], []
            for q in quads:
                face = []
                for p in q:
                    if p not in index:
                        index[p] = len(verts)
                        verts.append(p)
                    face.append(index[p])
                faces.append(tuple(face))
            if faces:
                mesh(verts, faces, m, smooth=True, name='paint-bank')


def stake(s, u, v, h=0.2, r=0.026, lean=8, rope=None):
    """A heavy stake driven in with mallets, its head beaten broad; turns of rope round it, perhaps a rope to a point."""
    x, y = s.at(u, v)
    z = s.rise(v)
    a = math.radians(s.inland)
    k = h * math.tan(math.radians(lean))
    tx, ty = x + k * math.cos(a), y + k * math.sin(a)
    rod((x, y, z - 0.02), (tx, ty, z + h), r, 'trunk', r2=r * 0.92, n=10)
    lathe(tx, ty, [(r * 0.92, 0), (r * 1.18, 0.012), (r * 1.0, 0.02)], 'woodpale', z + h - 0.006, n=12)
    with item():
        for i in range(3):
            q = 0.3 + 0.09 * i
            cx, cy, cz = x + (tx - x) * q, y + (ty - y) * q, z + h * q
            tube([(cx + (r + 0.006) * math.cos(t), cy + (r + 0.006) * math.sin(t), cz + 0.004 * math.sin(t * 2)) for t in [k * math.tau / 10 for k in range(11)]], 0.0075, 'rope', n=5)
        if rope:
            p, e = (x + (tx - x) * 0.4, y + (ty - y) * 0.4, z + h * 0.4), rope
            tube([tuple(p[k] + (e[k] - p[k]) * t - (0.10 * t * (1 - t) if k == 2 else 0) for k in range(3)) for t in (0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1)], 0.0075, 'rope', n=5)


def hull(cx, cy, angle, length, wide, h=0.15, base=0.0, tip=0.0, m='boatwood', thwarts=5, deck=(-0.55, 0.1), rail='red', worn=False):
    """A working river boat, broad and flat, lying on the bank: short thick planks joined edge to edge, ends hanging over.
    `angle`: the way its bow points; `base`, `tip`: height of the ground under stern and bow. Gives the place of a point in it."""
    a = math.radians(angle)
    rows, ring = 25, 11

    def half(t):
        return wide / 2 * max(0.10, 1 - abs(t) ** 2.7) * (1 - 0.10 * t)

    def sheer(t):
        return h + length * 0.105 * abs(t) ** 2.6

    def keel(t):
        return (sheer(t) - 0.022) * max(0.0, (abs(t) - 0.42) / 0.58) ** 1.7

    def at(t, q, z):
        lx, ly = t * length / 2, q
        ground = base + (tip - base) * (t + 1) / 2
        return (cx + lx * math.cos(a) - ly * math.sin(a), cy + lx * math.sin(a) + ly * math.cos(a), ground + z)
    outer, inner = [], []
    for i in range(rows):
        t = i / (rows - 1) * 2 - 1
        for k in range(ring):
            q = k / (ring - 1) * 2 - 1
            z = keel(t) + (sheer(t) - keel(t)) * abs(q) ** 3.0
            outer.append(at(t, half(t) * q, z))
            inner.append(at(t * 0.985, (half(t) - 0.013) * q, max(z + 0.012 * (1 - abs(q) ** 6), keel(t) + 0.012)))
    n = len(outer)
    faces = []
    for i in range(rows - 1):
        for k in range(ring - 1):
            j = i * ring + k
            faces += [(j, j + 1, j + ring + 1, j + ring), (n + j, n + j + ring, n + j + ring + 1, n + j + 1)]
        for k in (0, ring - 1):
            j = i * ring + k
            faces.append((j, j + ring, n + j + ring, n + j))
    for i in (0, rows - 1):
        faces += [(i * ring + k, i * ring + k + 1, n + i * ring + k + 1, n + i * ring + k) for k in range(ring - 1)]
    mesh(outer + inner, faces, m, smooth=False, name='hull')
    for q in (-1, 1):                                   # the gunwale, a line of worn red
        tube([at(t / 12, q * (half(t / 12) - 0.004), sheer(t / 12) + 0.004) for t in range(-12, 13)], 0.0105, rail or m, n=6)
        # the seams of the planks, broken joints
        for lift in (0.42, 0.74):
            tube([at(t / 12, q * (half(t / 12) * (lift ** (1 / 3.0)) + 0.0015), keel(t / 12) + (sheer(t / 12) - keel(t / 12)) * lift) for t in range(-10, 11)], 0.0024, 'dark', n=4)
    for i in range(thwarts):                            # beams across, let through the sides
        t = -0.62 + 1.24 * i / max(1, thwarts - 1)
        rod(at(t, -half(t) - 0.012, sheer(t) - 0.024), at(t, half(t) + 0.012, sheer(t) - 0.024), 0.0125, 'wood', n=7)
    if deck:                                            # loose boards laid on the beams, one or two gone
        c = stage.rng(f'deck{cx:.2f}')
        k = round((deck[1] - deck[0]) * length / 2 / 0.052)
        for i in range(k):
            if c.random() < 0.14:
                continue
            t = deck[0] + (deck[1] - deck[0]) * (i + 0.5) / k
            w = half(t) - 0.02
            d = 0.044 / length
            p = [at(t - d, -w, sheer(t) - 0.012), at(t + d, -w + c.uniform(0, .01), sheer(t) - 0.012), at(t + d, w - c.uniform(0, .015), sheer(t) - 0.012), at(t - d, w, sheer(t) - 0.012)]
            mesh(p + [(x, y, z + 0.009) for x, y, z in p], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'woodpale', 0.002)
    return lambda t, q, z=0.0: at(t, q * half(t), sheer(t) + z)


custom('boatwood', base='#a98455', shade='#866440', light='#c09c6c', bump=0.35, grain=18)


def plank(s, u0, v0, u1, v1, wide=0.075, up0=0.0, up1=0.0, m='woodpale'):
    """One long plank from (u0, v0) to (u1, v1) on the bank."""
    a, b = s.at(u0, v0), s.at(u1, v1)
    z0, z1 = s.rise(v0) + 0.006 + up0, s.rise(v1) + 0.006 + up1
    d = math.hypot(b[0] - a[0], b[1] - a[1])
    nx, ny = -(b[1] - a[1]) / d * wide / 2, (b[0] - a[0]) / d * wide / 2
    p = [(a[0] - nx, a[1] - ny, z0), (b[0] - nx, b[1] - ny, z1), (b[0] + nx, b[1] + ny, z1), (a[0] + nx, a[1] + ny, z0)]
    mesh(p + [(x, y, z + 0.016) for x, y, z in p], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, 0.004)


def pole_on_ground(s, u0, v0, u1, v1, r=0.011, up=0.0, blade=False, m='wood'):
    """An oar or a boat pole lying on the bank."""
    a, b = s.at(u0, v0), s.at(u1, v1)
    p, q = (*a, s.rise(v0) + r + up), (*b, s.rise(v1) + r + up)
    rod(p, q, r, m, n=7)
    if blade:
        k = 0.26 / math.hypot(q[0] - p[0], q[1] - p[1])
        for t in (0.0, 0.25, 0.5, 0.75):
            f = 1 - k * t
            rod(tuple(p[i] + (q[i] - p[i]) * (f - k * 0.27) for i in range(3)), tuple(p[i] + (q[i] - p[i]) * f for i in range(3)), r * (2.4 if t else 1.7), m, n=7)


@model('dock', 3, 2, facings=('w', 'e', 'n', 's'), uneven=0.5)
def dock():
    s = Shore()
    c = rng()
    deep = s.D > 2.5                                    # three tiles inland and two along the shore, or the other way
    bank(s, worn=((1.52, 0.2),) if deep else ((1.62, 0.24), (2.45, 0.2)))
    z = s.rise
    # a boat hauled up at one end, its bow on the dry
    bu, bv, blen = (0.42, 0.86, 1.5) if deep else (0.5, 0.80, 1.42)
    x, y = s.at(bu, bv)
    with item():
        in_boat = hull(x, y, s.turn(-5), blen, 0.46, base=z(0.12), tip=z(1.5) - 0.02)
        for t, w in ((-0.2, 0.5), (0.24, 0.2)):         # wedges that keep it upright
            px, py = s.at(bu + 0.23, bv + t)
            ball(px, py, z(bv + t) + 0.02, 0.035, 'rock', rz=0.028, n=8, rough=0.15, seed=int(w * 10))
        rope_in(in_boat)
    # mooring stakes; the first holds the boat, the others wait for those that come
    stake(s, bu + 0.38, 0.98 if deep else 0.92, 0.2, rope=in_boat(0.86, 0.2, 0.0))
    stake(s, 1.24 if deep else 1.3, 0.40, 0.21, 0.028)
    stake(s, 1.84 if deep else 2.12, 0.36, 0.18, 0.025, 12)
    if not deep:
        stake(s, 2.82, 0.42, 0.2, 0.027, 5)
    with item():
        for u, v, r in ((1.10, 0.55, 0.06), (1.74 if deep else 2.0, 0.55, 0.07)):
            coil(s, u, v, r)
        # one long plank, ready to be pushed out to a deck
        pu = 1.52 if deep else 1.66
        plank(s, pu + 0.05, 1.12, pu - 0.02, 0.05, 0.085)
        # oars, poles and a mast off the boat
        pole_on_ground(s, bu + 0.30, 1.02, bu + 0.36, 0.2, blade=True)
        pole_on_ground(s, bu + 0.345, 1.0, bu + 0.42, 0.24, blade=True)
    goods(s, c, deep)
    with working():
        if deep:
            s.folk(1.62, 1.86, 'write', 200, wear='long', hair='wig', who='official')
            s.folk(1.50, 0.86, 'shoulder', 0, holds='sack', wear='loin', phase=0.2)
            s.folk(1.40, 0.42, 'hammer', 160, wear='loin')
            s.folk(1.06, 1.60, 'lift', 60, wear='loin')
        else:
            s.folk(1.44, 1.62, 'write', 200, wear='long', hair='wig', who='official')
            s.folk(1.66, 0.84, 'shoulder', 0, holds='sack', wear='loin', phase=0.2)
            s.folk(2.27, 0.44, 'hammer', 170, wear='loin')
            s.folk(1.94, 1.36, 'lift', 60, wear='loin')


def rope_in(p):
    """What is left in a boat laid up: a coil, a bailing jar, a folded mat."""
    x, y, z = p(0.34, 0.1, -0.085)
    for i in range(3):
        r = 0.045 - 0.004 * i
        tube([(x + r * math.cos(t * math.tau / 12), y + r * math.sin(t * math.tau / 12), z + 0.012 * i) for t in range(13)], 0.008, 'rope', n=5)
    x, y, z = p(-0.12, -0.3, 0.0)
    jar(x, y, 0.7, 'pot', z=z)
    x, y, z = p(-0.3, 0.2, 0.0)
    box(x - 0.05, y - 0.05, 0.12, 0.09, 0.025, 'reed', z=z, turn=20, bevel=0.006)


def coil(s, u, v, r):
    x, y = s.at(u, v)
    for i in range(4):
        q = r * (1 - 0.13 * i)
        tube([(x + q * math.cos(t * math.tau / 14), y + q * math.sin(t * math.tau / 14), s.rise(v) + 0.012 + i * 0.012) for t in range(15)], 0.0095, 'rope', n=6)


def goods(s, c, deep):
    """What has been landed and waits to be carried off: heaps, sacks, jars, timber."""
    at, z = s.at, s.rise
    with item():
        big = ((0.44, 2.36, 0.27, 0.2), (0.98, 2.46, 0.2, 0.15)) if deep else ((2.56, 1.4, 0.27, 0.2), (2.1, 1.62, 0.2, 0.15))
        for u, v, r, h in big:                          # round-topped heaps of grain on mats
            x, y = at(u, v)
            box(x - r * 1.1, y - r * 0.98, r * 2.2, r * 1.96, 0.008, 'reed', z=z(v), turn=c.uniform(-8, 8), bevel=0.002)
            heap(x, y, r, h, 'grain', z=z(v) + 0.004, rough=0.05, seed=int(u * 10))
        u0, v0 = (1.3, 2.42) if deep else (1.42, 1.3)
        for i in range(9):                              # sacks thrown in a pile
            k, up = (i % 3, 0) if i < 6 else (i % 3 * 0.75 + 0.4, 0.062)
            x, y = at(u0 + 0.092 * k + c.uniform(-.012, .012), v0 + 0.09 * (i // 3 if i < 6 else 0.5) + c.uniform(-.012, .012))
            sack(x, y, c.uniform(0.85, 1.08), 'linen' if i % 4 else 'hide', z=z(v0) + up, turn=c.uniform(0, 180))
        u0, v0 = (1.72, 2.2) if deep else (0.98, 1.56)
        for i in range(10):                             # jars in two rows, one fallen
            x, y = at(u0 + (0.105 * (i // 5) if deep else 0.1 * (i % 5) - 0.2), v0 + (0.1 * (i % 5) if deep else 0.105 * (i // 5)))
            if i != 7:
                tall_jar(x, y, c.uniform(0.85, 1.05), 'potpale' if c.random() < 0.7 else 'pot', z=z(v0))
        if deep:
            for i in range(5):                          # squared timber and poles
                a, b = at(0.24 + 0.07 * i, 1.72 + 0.03 * (i % 2)), at(0.27 + 0.066 * i, 2.02)
                rod((*a, z(1.8) + 0.03), (*b, z(1.9) + 0.03), 0.028, 'trunk', n=9)
        else:
            for i in range(6):
                k = i if i < 4 else i - 3.5
                a, b = at(0.2, 1.62 + 0.064 * k), at(0.74 + 0.05 * (i % 3), 1.66 + 0.062 * k)
                rod((*a, 0.03 + (0.05 if i > 3 else 0)), (*b, 0.03 + (0.05 if i > 3 else 0)), 0.029, 'trunk', n=9)
        # the clerk's place: a mat, his box and pot
        u, v = (1.62, 1.86) if deep else (1.44, 1.62)
        x, y = at(u, v)
        box(x - 0.14, y - 0.11, 0.28, 0.22, 0.008, 'reed', z=z(v), turn=9, bevel=0.002)
        x, y = at(u + 0.14, v + 0.04)
        box(x - 0.04, y - 0.025, 0.08, 0.05, 0.045, 'wood', z=z(v), turn=20, bevel=0.004)
        bowl(x + 0.02, y + 0.07, 0.022, 'potpale', z(v))


@model('ferry', 1, 2, facings=('w', 'e', 'n', 's'), uneven=0.5)
def ferry():
    """The least that can be: a trodden slope, one stake, an old boat, a mat on four poles where people wait."""
    s = Shore()
    c = rng()
    deep = s.D > 1.5                                    # two tiles inland and one along the shore, or the other way
    bank(s, worn=((0.68, 0.14),) if deep else ((1.12, 0.2),))
    z = s.rise
    bu, bv, ang = (0.27, 0.60, -4) if deep else (0.50, 0.46, 52)
    x, y = s.at(bu, bv)
    with item():
        in_boat = hull(x, y, s.turn(ang), 0.98, 0.31, 0.105, base=z(0.12), tip=z(0.95) - 0.01, thwarts=4, deck=(-0.62, -0.12))
        pole_on_ground(s, *((0.47, 0.98, 0.50, 0.12) if deep else (1.42, 0.2, 1.86, 0.62)), 0.009)
        pole_on_ground(s, *((0.52, 0.9, 0.545, 0.2) if deep else (1.40, 0.28, 1.78, 0.70)), 0.009, blade=True)
    stake(s, *((0.56, 1.05) if deep else (1.0, 0.72)), 0.19, 0.027, rope=in_boat(0.8, 0.1, 0.0))
    # the shade
    su, sv = (0.52, 1.52) if deep else (1.58, 0.72)
    a, b = s.at(su - 0.24, sv - 0.17), s.at(su + 0.24, sv + 0.17)
    x0, x1, y0, y1 = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])
    ground_z = z(sv)
    with fragile():
        for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
            h = 0.42 - (0.05 if py == y1 else 0)
            rod((px, py, 0), (px + c.uniform(-.015, .015), py, ground_z + h + 0.03), 0.0125, 'bark')
        for py, h in ((y0, 0.42), (y1, 0.37)):
            rod((x0 - 0.05, py, ground_z + h), (x1 + 0.05, py, ground_z + h + 0.01), 0.010, 'bark')
        reed_roof(x0 - 0.05, y0 - 0.05, x1 - x0 + 0.1, y1 - y0 + 0.1, ground_z + 0.435, slope=0.05, ragged=0.04, thick=0.01)
    with item():
        for du, dv, k in ((-0.36, -0.12, 0.9), (-0.34, 0.02, 1.1), (-0.30, 0.13, 0.75)) if deep else ((-0.36, 0.06, 0.95), (-0.33, 0.17, 1.1), (0.33, 0.12, 0.8)):
            px, py = s.at(su + du, sv + dv)
            jar(px, py, k, 'pot' if k > 0.8 else 'potpale', z=z(sv + dv))
        coil(s, *((0.72, 1.12) if deep else (1.2, 0.8)), 0.055)
        px, py = s.at(*((0.86, 1.72) if deep else (1.86, 0.44)))
        basket(px, py, 0.055, 0.07, 'dates', z(1.72 if deep else 0.44))
    with working():
        s.folk(*((0.68, 0.34) if deep else (1.12, 0.24)), 'pole', 180, wear='loin', who='strips')
        s.folk(su + 0.02, sv + (0.24 if s.side in 'nw' else -0.24), 'squat', 180)
        s.folk(*((0.84, 1.18) if deep else (1.9, 0.6)), 'stand', 180, woman=True, holds='basket')
