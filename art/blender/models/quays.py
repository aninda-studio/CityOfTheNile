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


def stake(s, u, v, h=0.2, r=0.026, lean=8, rope=None):
    """A heavy stake driven in with mallets, its head beaten broad; turns of rope round it, perhaps a rope to a point."""
    x, y = s.at(u, v)
    z = 0
    a = math.radians(s.inland)
    k = h * math.tan(math.radians(lean))
    tx, ty = x + k * math.cos(a), y + k * math.sin(a)
    ready = state() == 'site3' or (state() == 'site2' and u < s.L * 0.6)      # the last thing done on a new landing place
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


def sheer(t, length, h):
    """Height of a hull's rim, from the stern (-1) to the bow (1): the ends rise."""
    return h + length * 0.105 * abs(t) ** 2.6


def keel(t, length, h):
    """Height of a hull's bottom above the line that it lies on: flat in the middle, lifted at the ends."""
    return (sheer(t, length, h) - 0.022) * max(0.0, (abs(t) - 0.42) / 0.58) ** 1.7


def hull(cx, cy, angle, length, wide, h=0.15, base=0.0, tip=0.0, m='town-boatwood', thwarts=5, deck=(-0.55, 0.1), rail='town-boatred', worn=False):
    """A working river boat, broad and flat, lying on the bank: short thick planks joined edge to edge, ends hanging over.
    `angle`: the way its bow points; `base`, `tip`: height of the ground under stern and bow. Gives the place of a point in it."""
    a = math.radians(angle)
    rows, ring = 25, 11

    def half(t):
        return wide / 2 * (1 - 0.66 * abs(t) ** 2.8) * (1 - 0.08 * t)

    def rim(t):
        return sheer(t, length, h)

    def low(t):
        return keel(t, length, h)

    def at(t, q, z):
        lx, ly = t * length / 2, q
        ground = base + (tip - base) * (t + 1) / 2
        return (cx + lx * math.cos(a) - ly * math.sin(a), cy + lx * math.sin(a) + ly * math.cos(a), ground + z)
    outer, inner = [], []
    for i in range(rows):
        t = i / (rows - 1) * 2 - 1
        for k in range(ring):
            q = k / (ring - 1) * 2 - 1
            z = low(t) + (rim(t) - low(t)) * abs(q) ** 3.0
            outer.append(at(t, half(t) * q, z))
            inner.append(at(t * 0.985, (half(t) - 0.013) * q, max(z + 0.012 * (1 - abs(q) ** 6), low(t) + 0.012)))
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
        tube([at(t / 12, q * (half(t / 12) - 0.004), rim(t / 12) + 0.004) for t in range(-12, 13)], 0.0105, rail or m, n=6)
        # the seams of the planks, broken joints
        for lift in (0.42, 0.74):
            tube([at(t / 12, q * (half(t / 12) * (lift ** (1 / 3.0)) + 0.0015), low(t / 12) + (rim(t / 12) - low(t / 12)) * lift) for t in range(-10, 11)], 0.0024, 'dark', n=4)
    for i in range(thwarts):                            # beams across, let through the sides
        t = -0.62 + 1.24 * i / max(1, thwarts - 1)
        rod(at(t, -half(t) - 0.012, rim(t) - 0.024), at(t, half(t) + 0.012, rim(t) - 0.024), 0.0125, 'wood', n=7)
    if deck:                                            # loose boards laid on the beams, one or two gone
        c = stage.rng(f'deck{cx:.2f}')
        k = round((deck[1] - deck[0]) * length / 2 / 0.052)
        for i in range(k):
            if c.random() < 0.14:
                continue
            t = deck[0] + (deck[1] - deck[0]) * (i + 0.5) / k
            w = half(t) - 0.02
            d = 0.044 / length
            p = [at(t - d, -w, rim(t) - 0.012), at(t + d, -w + c.uniform(0, .01), rim(t) - 0.012), at(t + d, w - c.uniform(0, .015), rim(t) - 0.012), at(t - d, w, rim(t) - 0.012)]
            mesh(p + [(x, y, z + 0.009) for x, y, z in p], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'woodpale', 0.002)
    return lambda t, q, z=0.0: at(t, q * half(t), rim(t) + z)


custom('town-boatred', base='#8d4c36', shade='#6f3a29', light='#a56a50', kind='paint', bump=0.15)
custom('town-boatwood', base='#a98455', shade='#866440', light='#c09c6c', bump=0.35, grain=18)


def plank(s, u0, v0, u1, v1, wide=0.075, up0=0.0, up1=0.0, m='woodpale'):
    """One long plank from (u0, v0) to (u1, v1) on the bank."""
    a, b = s.at(u0, v0), s.at(u1, v1)
    z0, z1 = 0.006 + up0, 0.006 + up1
    d = math.hypot(b[0] - a[0], b[1] - a[1])
    nx, ny = -(b[1] - a[1]) / d * wide / 2, (b[0] - a[0]) / d * wide / 2
    p = [(a[0] - nx, a[1] - ny, z0), (b[0] - nx, b[1] - ny, z1), (b[0] + nx, b[1] + ny, z1), (a[0] + nx, a[1] + ny, z0)]
    mesh(p + [(x, y, z + 0.016) for x, y, z in p], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, 0.004)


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


@model('dock', 3, 2, facings=('w', 'e', 'n', 's'), uneven=0.5)
def dock():
    s = Shore()
    c = rng()
    deep = s.D > 2.5                                    # three tiles inland and two along the shore, or the other way
    # a boat hauled up at one end, on logs and wedged upright
    bu, bv, blen = (0.42, 0.86, 1.5) if deep else (0.5, 0.74, 1.36)
    x, y = s.at(bu, bv)
    with item():
        stern, bow = 0.036, 0.056
        in_boat = hull(x, y, s.turn(-5), blen, 0.46, base=stern, tip=bow)
        for t, w in ((-0.2, 0.5), (0.24, 0.2)):         # wedges that keep it upright
            for q in (-1, 1):
                a, b = s.at(bu + 0.17 * q, bv + t), s.at(bu + 0.29 * q, bv + t + 0.05 * w)
                rod((*a, stern + (bow - stern) * (t / blen + 0.5) + 0.05), (*b, 0.01), 0.013, 'bark', n=7)
        for v in (bv - 0.26, bv + 0.02, bv + 0.30):
            r = (stern + (bow - stern) * ((v - bv) / blen + 0.5)) / 2
            rod((*s.at(bu - 0.2, v), r), (*s.at(bu + 0.21, v + 0.02), r), r, 'trunk', n=9)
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
        plank(s, pu + 0.05, 1.02, pu - 0.02, 0.03, 0.085, up0=0.012, up1=0.022)
        # oars, poles and a mast off the boat
        pole_on_ground(s, bu + 0.30, 1.02, bu + 0.36, 0.2, blade=True)
        pole_on_ground(s, bu + 0.345, 1.0, bu + 0.42, 0.24, blade=True)
    goods(s, c, deep)
    poles(s, 0.5, 0.95)
    washed_up(s, ((1.15, 1.25, 70), (1.62, 1.05, 60), (0.9, 1.5, 40)) if deep else ((1.5, 1.05, 70), (2.2, 0.95, 60), (1.2, 1.2, 40)))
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
        tube([(x + q * math.cos(t * math.tau / 14), y + q * math.sin(t * math.tau / 14), 0.012 + i * 0.012) for t in range(15)], 0.0095, 'rope', n=6)


def poles(s, u, v, n=5):
    """On a building site: the timber that was brought for the stakes and the plank."""
    if state() in ('site1', 'site2'):
        with stage.only('site'):
            for i in range(n if state() == 'site1' else n - 3):
                a, b = s.at(u + 0.062 * i, v), s.at(u + 0.03 + 0.06 * i, v + 0.42)
                rod((*a, 0.03), (*b, 0.03), 0.026, 'trunk', n=9)


def goods(s, c, deep):
    """What has been landed and waits to be carried off: heaps, sacks, jars, timber."""
    at = s.at
    with item():
        big = ((0.42, 2.4, 0.25, 0.19), (0.93, 2.5, 0.16, 0.11)) if deep else ((2.58, 1.42, 0.25, 0.19), (2.15, 1.66, 0.16, 0.11))
        for u, v, r, h in big:                          # round-topped heaps of grain on mats
            x, y = at(u, v)
            box(x - r * 1.1, y - r * 0.98, r * 2.2, r * 1.96, 0.008, 'reed', turn=c.uniform(-8, 8), bevel=0.002)
            heap(x, y, r, h, 'grain', z=0.004, rough=0.05, seed=int(u * 10))
        u0, v0 = (1.3, 2.42) if deep else (1.42, 1.3)
        for i in range(9):                              # sacks thrown in a pile
            k, up = (i % 3, 0) if i < 6 else (i % 3 * 0.75 + 0.4, 0.062)
            x, y = at(u0 + 0.092 * k + c.uniform(-.012, .012), v0 + 0.09 * (i // 3 if i < 6 else 0.5) + c.uniform(-.012, .012))
            sack(x, y, c.uniform(0.85, 1.08), 'linen' if i % 4 else 'hide', z=up, turn=c.uniform(0, 180))
        u0, v0 = (1.72, 2.2) if deep else (0.98, 1.56)
        for i in range(10):                             # jars in two rows, one fallen
            x, y = at(u0 + (0.105 * (i // 5) if deep else 0.1 * (i % 5) - 0.2), v0 + (0.1 * (i % 5) if deep else 0.105 * (i // 5)))
            if i != 7:
                tall_jar(x, y, c.uniform(0.85, 1.05), 'potpale' if c.random() < 0.7 else 'pot')
        if deep:
            for i in range(5):                          # squared timber and poles
                a, b = at(0.24 + 0.07 * i, 1.72 + 0.03 * (i % 2)), at(0.27 + 0.066 * i, 2.02)
                rod((*a, 0.03), (*b, 0.03), 0.028, 'trunk', n=9)
        else:
            for i in range(5):
                k, up = (i, 0) if i < 3 else (i - 2.5, 0.05)
                a, b = at(0.14, 1.74 + 0.064 * k), at(0.62 + 0.05 * (i % 3), 1.77 + 0.062 * k)
                rod((*a, 0.03 + up), (*b, 0.03 + up), 0.029 - 0.003 * (i % 2), 'trunk', n=9)
        # the clerk's place: a mat, his box and pot
        u, v = (1.62, 1.86) if deep else (1.44, 1.62)
        x, y = at(u, v)
        box(x - 0.14, y - 0.11, 0.28, 0.22, 0.008, 'reed', turn=9, bevel=0.002)
        x, y = at(u + 0.14, v + 0.04)
        box(x - 0.04, y - 0.025, 0.08, 0.05, 0.045, 'wood', turn=20, bevel=0.004)
        bowl(x + 0.02, y + 0.07, 0.022, 'potpale')


@model('ferry', 1, 2, facings=('w', 'e', 'n', 's'), uneven=0.5)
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
