# SPDX-License-Identifier: GPL-3.0-or-later
"""How a boat is put together: a hull from its lines, a deck laid on beams, houses of matting, masts, sails, ropes, oars.

A boat lies with its bow at +x, its right-hand side at y > 0 and its water line at z = 0; all in tiles (4.6 m). `s` runs from the stern (0) to the
bow (1). The boats themselves and where their measures come from: boats.py.
"""
import math

import numpy as np

from .gaits import ease
from .shore import fists

M = 1 / 4.6                                                         # a metre in tiles
MAN = 1.65 * M                                                      # a grown man, for whatever hands must reach
PLANK = 0.058                                                       # a plank of the deck, some 27 centimetres broad


def strip(b, bones, rows, part, out, both=False, far=True, wind=0.0):
    """A sheet that is seen from one side only: the side that looks along `out`."""
    rows = np.asarray(rows, float)
    a = rows[1:, 1:] - rows[:-1, :-1]
    c = rows[:-1, 1:] - rows[1:, :-1]
    if (np.cross(c, a).reshape(-1, 3).sum(0) @ np.asarray(out, float)) < 0:
        rows = rows[:, ::-1]
    b.sheet(bones, rows, part, wind=wind, both=both, far=far, two=False)


def cells(b, bone, faces, far=True):
    """Flat squares by colour: faces = [(part, (four points), the way it looks)]."""
    by = {}
    for part, four, out in faces:
        four = [np.asarray(p, float) for p in four]
        if np.cross(four[1] - four[0], four[2] - four[0]) @ np.asarray(out, float) < 0:
            four = four[::-1]
        by.setdefault(part, []).append(four)
    for part, list_ in by.items():
        points = [p for four in list_ for p in four]
        b.solid(bone, points, [tuple(range(4 * k, 4 * k + 4)) for k in range(len(list_))], part=part, far=far)


def box(b, bone, lo, hi, part, far=True, bottom=False):
    """A block between two corners."""
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    p = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    faces = [(4, 5, 7, 6), (0, 1, 5, 4), (3, 2, 6, 7), (1, 3, 7, 5), (2, 0, 4, 6)] + ([(0, 2, 3, 1)] if bottom else [])
    b.solid(bone, p, faces, part=part, far=far)


PAINTED = {2: '#b89c70', 3: '#a68a60'}                              # what the boards that take a colour of the boat's own look like, about


def mixed(one, two, share):
    """A colour between two, both written as #rrggbb."""
    return '#' + ''.join(f'{round(int(one[k:k + 2], 16) * (1 - share) + int(two[k:k + 2], 16) * share):02x}' for k in (1, 3, 5))


class Worn:
    """A way over a deck that feet have worn pale, or a place that is dark with water: [(x, y, half its breadth)] from the stern to the bow."""

    def __init__(self, way, colour, strong=0.5, painted=PAINTED):
        self.way, self.colour, self.strong, self.painted = np.array(sorted(way), float), colour, strong, painted

    def at(self, x):
        """Its middle and half its breadth there."""
        w = self.way
        return np.interp(x, w[:, 0], w[:, 1]), np.interp(x, w[:, 0], w[:, 2], left=0, right=0) + 0.004

    def on(self, wood):
        """The colour of this wood in its middle: one still tells the boards apart there."""
        return mixed(self.painted.get(wood, wood), self.colour, self.strong)


def spot(x, y, rx, ry, colour, strong=0.5, painted=PAINTED):
    """A round place on the deck that is worn or wet."""
    return Worn([(x + rx * u, y, ry * math.sqrt(1 - u * u)) for u in np.linspace(-1, 1, 9)], colour, strong, painted)


def rod(b, bone, a, c, r, part, r2=None, sides=4, far=True, both=False):
    b.tube(bone, [a, c], [r, r if r2 is None else r2], part=part, sides=sides, tip=False, closed=True, far=far, both=both)


def rope(b, bone, a, c, part='#8d774f', sag=0.0, r=0.0030, far=False, both=False, n=2):
    """A rope from a to c, hanging through by `sag`."""
    a, c = np.asarray(a, float), np.asarray(c, float)
    line = [a + (c - a) * t - (0, 0, 4 * sag * t * (1 - t)) for t in np.linspace(0, 1, n if not sag else max(n, 6))]
    b.tube(bone, line, r, part=part, sides=3, tip=False, far=far, both=both)


class Hull:
    """The lines of a hull.

    length, breadth   over all, at the rail
    mid, bow, stern   height of the rail above the water amidships and at both ends
    deck              how far the deck lies under the rail amidships (it comes up to it at the ends)
    cut               breadth of the ends, as a share: 0 pointed, 0.3 cut square
    high              how late the ends rise: 2 an even curve, 4 only the last piece
    flat              the share of the length that lies in the water with a level bottom; the ends hang over it
    """

    def __init__(self, length, breadth, mid, bow, stern, deck=0.055, draft=0.085, cut=(0.0, 0.0), high=(2.0, 2.0), flat=0.42, sharp=2.4, full=0.75, rows=15):
        self.length, self.breadth, self.mid, self.bow, self.stern = length, breadth, mid, bow, stern
        self.under, self.draft, self.cut, self.high, self.flat, self.sharp, self.full = deck, draft, cut, high, flat, sharp, full
        self.closed = (0.0, 1.0)                                    # from where to where her deck is open: see `ends`
        self.rows = [0.5 - 0.5 * math.cos(math.pi * k / (rows - 1)) * (0.72 + 0.28 * abs(math.cos(math.pi * k / (rows - 1)))) for k in range(rows)]

    def x(self, s):
        return self.length * (s - 0.5)

    def s(self, x):
        return x / self.length + 0.5

    def wide(self, s):
        """Half the breadth at the rail."""
        u = 2 * s - 1
        c = self.cut[1 if u > 0 else 0]
        return self.breadth / 2 * (c + (1 - c) * max(0.0, 1 - abs(u) ** self.sharp) ** self.full)

    def rail(self, s):
        u = 2 * s - 1
        return self.mid + (self.bow - self.mid) * max(0.0, u) ** self.high[1] + (self.stern - self.mid) * max(0.0, -u) ** self.high[0]

    def keel(self, s):
        a = abs(2 * s - 1)
        k = max(0.0, (a - self.flat) / (1 - self.flat))
        return -self.draft + (self.rail(s) - 0.030 + self.draft) * k ** 1.7

    def deck(self, s):
        a = abs(2 * s - 1)
        return self.rail(s) - self.under * (1 - 0.86 * ease(a, 0.45, 0.97))

    def floor(self, s):
        """What one stands on: the deck, or one of the little decks that close the ends (`ends`)."""
        return self.deck(s) if self.closed[0] < s < self.closed[1] else self.rail(s) - 0.003

    def on(self, x, y=0.0, z=0.0):
        """A point so high above the deck."""
        return (x, y, self.deck(self.s(x)) + z)

    def edge(self, x, side=1):
        """The top of the rail."""
        s = self.s(x)
        return (x, side * self.wide(s), self.rail(s))

    # -------------------------------------------------------- the parts

    def skin(self, b, part=0, line=None, below=None):
        """The outside. `line`: colour of a stripe under the rail; `below`: colour of what lies near the water."""
        shape = ((1.0, 0.0), (0.985, 0.30), (0.86, 0.72), (0.0, 1.0))
        rows = []
        for s in self.rows:
            w, r, k = self.wide(s), self.rail(s), self.keel(s)
            rows.append([(self.x(s), w * q, r - (r - k) * d) for q, d in shape])
        rows = np.array(rows)
        if line:
            top = rows[:, 0] + (rows[:, 1] - rows[:, 0]) * 0.42
            strip(b, 'root', np.stack([rows[:, 0], top], 1), line, (0, 1, 0.2), both=True, far=False)
            strip(b, 'root', np.stack([top, rows[:, 1], rows[:, 2], rows[:, 3]], 1), part, (0, 1, -0.4), both=True)
        else:
            strip(b, 'root', rows, part, (0, 1, -0.4), both=True)

        ends = [(s, 1 if s > 0.5 else -1) for s in (0.0, 1.0) if self.cut[1 if s > 0.5 else 0] > 0]
        for s, q in ends:                                           # the board that closes an end cut square
            x, w, r, k = self.x(s), self.wide(s), self.rail(s), self.keel(s)
            cells(b, 'root', [(part, [(x, -w, r), (x, w, r), (x, w * 0.86, k), (x, -w * 0.86, k)], (q, 0, 0))])

    def seams(self, b, part, at=(0.40,)):
        """The dark lines where one plank lies on the next."""
        for d in at:
            rows = []
            for s in self.rows[1:-1]:
                w, r, k = self.wide(s), self.rail(s), self.keel(s)
                q = np.interp(d, (0.0, 0.30, 0.72, 1.0), (1.0, 0.985, 0.86, 0.0)) * w + 0.002
                rows.append([(self.x(s), q, r - (r - k) * d + 0.0035), (self.x(s), q, r - (r - k) * d - 0.0035)])
            strip(b, 'root', rows, part, (0, 1, 0), both=True, far=False)

    def cap(self, b, part=1, wide=0.024, inner=None):
        """The rail, and the inside of the hull down to the deck."""
        rail, inside = [], []
        for s in self.rows:
            x, w, r, d = self.x(s), self.wide(s), self.rail(s), self.deck(s)
            i = max(0.0, w - wide)
            rail.append([(x, w + 0.005, r - 0.013), (x, w + 0.005, r + 0.004), (x, i, r + 0.004)])
            inside.append([(x, i, r + 0.004), (x, max(0.0, i - 0.004), d)])
        strip(b, 'root', rail, part, (0, 0.3, 1), both=True)
        strip(b, 'root', inside, part if inner is None else inner, (0, -1, 0.1), both=True, far=False)

    def boards(self, b, parts, bars=None, bays=16, wide=0.024, bar=0.022, keelson=False, ends=(0.03, 0.97), tones=(), worn=()):
        """The deck: loose planks laid across, no two of the same breadth and some of two lengths. `parts` and `tones`: the shades of their wood;
        `bars`: the colour of the beams that show between them, one for each bay; `worn`: where feet and water have left their marks, what is named
        first lies on top. The plain body has one piece for a bay."""
        inner = lambda s: max(0.0, self.wide(s) - wide - 0.003)
        piece = lambda part, s0, s1, y0=-1, y1=1, up=0.0: (part, [(self.x(q), y * inner(q), self.deck(q) + up) for q, y in ((s0, y0), (s0, y1), (s1, y1), (s1, y0))], (0, 0, 1))
        cut = np.linspace(ends[0], ends[1], bays + 1)
        t = bar / self.length / 2 if bars else 0.0
        if bars:
            cells(b, 'root', [piece(bars, s - t, s + t, up=0.002) for s in cut[:-1]])
        cells(b, 'root', [piece(parts[k % len(parts)], cut[k] + t, cut[k + 1] - t) for k in range(bays)], far='only')
        rng, woods, last = np.random.default_rng(round(self.length * 100)), [*parts, *tones], -1
        for k in range(bays):
            n = max(1, round((cut[k + 1] - cut[k]) * self.length / PLANK))
            at = np.cumsum([0.0, *rng.uniform(0.6, 1.4, n)])
            at = cut[k] + t + (cut[k + 1] - cut[k] - 2 * t) * at / at[-1]
            for s0, s1 in zip(at, at[1:]):
                joint = rng.uniform(-0.6, 0.6)
                for y0, y1 in ((-1, joint), (joint, 1)) if rng.random() < 0.3 else ((-1, 1),):
                    last = int(rng.choice([w for w in range(len(woods)) if w != last or len(woods) == 1]))
                    self.plank(b, woods[last], s0, s1, y0, y1, inner, worn)
        if keelson:
            line = [[(self.x(s), y * min(bar * 0.6, inner(s)), self.deck(s) + 0.003) for y in (-1, 1)] for s in np.linspace(ends[0], ends[1], 9)]
            strip(b, 'root', line, bars, (0, 0, 1), far=False)

    def plank(self, b, wood, s0, s1, y0, y1, inner, worn):
        """One board from y0 to y1 (shares of the breadth of the deck). Where a worn way crosses it, it goes over slowly from its own wood into the
        colour of the way: there is no edge. Points between its ends also let the shade of the sides fade towards the middle."""
        s = (s0 + s1) / 2
        way = next((w for w in worn if w.at(self.x(s))[1] > 0.015), None)
        if way:
            columns = [(lambda s, v=v: way.at(self.x(s))[0] + v * way.at(self.x(s))[1], way.on(wood) if abs(v) < 1 else wood) for v in (-1, -0.4, 0.4, 1)]
        else:
            columns = [(lambda s, v=v: v * inner(s), wood) for v in (-0.45, 0.45)]
        left, right = (lambda s: y0 * inner(s)), (lambda s: y1 * inner(s))
        columns = [(y, c) for y, c in columns if left(s) + 0.008 < y(s) < right(s) - 0.008]
        columns = [(left, wood), *columns, (right, wood)]
        points = [(self.x(q), y(q), self.deck(q)) for q in (s1, s0) for y, _ in columns]
        n = len(columns)
        b.solid('root', points, [(k, k + 1, k + 1 + n, k + n) for k in range(n - 1)], part=[c for _ in range(2) for _, c in columns], far=False)

    def ends(self, b, part, edge, at=(0.08, 0.92), wide=0.024, tones=()):
        """The little decks that close the hull at both ends, level with the rail, and the rail that runs across an end cut square.
        With `tones` they are laid of planks, as the deck is."""
        self.closed = at
        inner = lambda s: max(0.0, self.wide(s) - wide * 0.5)
        rng = np.random.default_rng(round(self.length * 1000))
        for s0, s1, q in ((0.0, at[0], -1), (at[1], 1.0, 1)):
            rows = [[(self.x(s), y * inner(s), self.rail(s) - 0.003) for y in (-1, 0, 1)] for s in np.linspace(s0, s1, 3)]
            strip(b, 'root', rows, part, (0, 0, 1), far='only' if tones else True)
            if tones:
                n = max(2, round((s1 - s0) * self.length / PLANK))
                cut = np.cumsum([0.0, *rng.uniform(0.7, 1.3, n)])
                cut = s0 + (s1 - s0) * cut / cut[-1]
                cells(b, 'root', [(tones[(k + (q > 0)) % len(tones)], [(self.x(s), y * inner(s), self.rail(s) - 0.003) for s, y in ((a, -1), (a, 1), (c, 1), (c, -1))], (0, 0, 1))
                                  for k, (a, c) in enumerate(zip(cut, cut[1:]))], far=False)
            s = s0 if q > 0 else s1                                 # the step down to the deck
            x, w = self.x(s), inner(s)
            cells(b, 'root', [(part, [(x, -w, self.deck(s)), (x, w, self.deck(s)), (x, w, self.rail(s) - 0.003), (x, -w, self.rail(s) - 0.003)], (-q, 0, 0))], far=False)
            if self.cut[1 if q > 0 else 0] > 0:
                s = 1.0 if q > 0 else 0.0
                x, w, r = self.x(s), self.wide(s) + 0.005, self.rail(s)
                box(b, 'root', (min(x, x - q * wide), -w, r - 0.013), (max(x, x - q * wide) + 0.0, w, r + 0.0045), edge, far=False)

    def beam_ends(self, b, part, n=12, size=0.022, low=0.030, span=(0.2, 0.8)):
        """The ends of the deck beams, which come out through the side in a row."""
        faces = []
        for s in np.linspace(span[0], span[1], n):
            x, w, r = self.x(s), self.wide(s) + 0.007, self.rail(s) - low
            h = size / 2
            for q in (1, -1):
                faces.append((part, [(x - h, q * w, r - h), (x + h, q * w, r - h), (x + h, q * w, r + h), (x - h, q * w, r + h)], (0, q, 0)))
                faces.append((part, [(x - h, q * w, r + h), (x + h, q * w, r + h), (x + h, q * (w - 0.012), r + h), (x - h, q * (w - 0.012), r + h)], (0, 0, 1)))
        cells(b, 'root', faces, far=False)


# ---------------------------------------------------------------- houses on the deck

def chequered(at, across, up, nx, nz, out, dark, pale):
    """Faces of a wall of matting in squares; `at` a corner, `across` and `up` the two edges."""
    at, across, up = (np.asarray(v, float) for v in (at, across, up))
    faces = []
    for i in range(nx):
        for k in range(nz):
            p = [at + across * (i + di) / nx + up * (k + dk) / nz for di, dk in ((0, 0), (1, 0), (1, 1), (0, 1))]
            faces.append((dark if (i + k) % 2 else pale, p, out))
    return faces


def banded(at, across, up, bands, out):
    """Faces of a wall in level bands: [(part, share of the height)], from below."""
    at, across, up = (np.asarray(v, float) for v in (at, across, up))
    faces, low = [], 0.0
    whole = sum(h for _, h in bands)
    for part, h in bands:
        a, c = low / whole, (low + h) / whole
        faces.append((part, [at + up * a, at + across + up * a, at + across + up * c, at + up * c], out))
        low += h
    return faces


def vaulted(b, x0, x1, half, foot, tall, part, rib=None, ribs=(0.0, 1.0), n=9, front=None, square=0.45, far=True):
    """A cabin with a round roof: matting bent over hoops. `foot(x)`: the height of the deck; `square`: how upright its sides are."""
    def hoop(x, out=0.0):
        row = []
        for k in range(n):
            a = math.pi * k / (n - 1)
            c, s = math.cos(a), math.sin(a)
            y = math.copysign(abs(c) ** square, c) * (half + out)
            z = s ** (0.5 + square * 0.6) * (tall + out)
            row.append((x, y, foot(x) + z))
        return row
    strip(b, 'root', [hoop(x) for x in np.linspace(x0, x1, 4)], part, (0, 0, 1), far=far)
    if rib:
        for t in ribs:
            x = x0 + (x1 - x0) * t
            strip(b, 'root', [hoop(x - 0.011, 0.004), hoop(x + 0.011, 0.004)], rib, (0, 0, 1), far=False)
    for x, look in ((x0, -1), (x1, 1)):
        ring = hoop(x)
        middle = (x, 0.0, foot(x))
        colour = front if look > 0 and front else '#241a12'
        points, faces = [middle, *ring], []
        for k in range(1, n):
            faces.append((0, k, k + 1) if look < 0 else (0, k + 1, k))
        flat = np.cross(np.subtract(points[faces[3][1]], middle), np.subtract(points[faces[3][2]], middle))
        if flat[0] * look < 0:
            faces = [f[::-1] for f in faces]
        b.solid('root', points, faces, part=colour, far=far)


# ---------------------------------------------------------------- oars

class Oar:
    """One oar and its rower. He faces the stern; his fists follow `row` (shore.py), the oar turns in its loop of rope at the rail and goes with them.

    seat   where he sits: (x, y) in the boat, on the deck
    """
    def __init__(self, hull, number, x, arm=0.19, side=1, reach=0.36, lift=0.0):
        self.name, self.side = f'oar{number}' + ('R' if side > 0 else 'L'), side
        s = hull.s(x)
        self.pin = np.array([x, side * (hull.wide(s) - 0.008), hull.rail(s) + 0.012])
        (far, high, _), (near, _, _) = fists(0.0), fists(0.55)
        self.middle = (far + near) / 2                                       # his fists half way through the pull
        self.seat = (x + self.middle * MAN, side * (hull.wide(s) - 0.008 - arm))
        self.floor = hull.deck(hull.s(self.seat[0])) + lift
        self.arm, self.reach = arm, reach
        self.rest = math.atan2(self.floor + high * MAN - self.pin[2], arm)

    def angles(self, t):
        """(turned to its own right, rolled over) in degrees at the moment t of the act `row`."""
        x, z, _ = fists(t)
        dx = self.seat[0] - x * MAN - self.pin[0]
        slope = math.atan2(self.floor + z * MAN - self.pin[2], math.hypot(dx, self.arm))
        return self.side * math.degrees(math.atan2(dx, self.arm)), self.side * math.degrees(slope - self.rest)

    def make(self, b, shaft, blade, broad=0.022):
        """The shaft from his fists to the leaf in the water."""
        c, s = math.cos(self.rest), math.sin(self.rest)
        at = lambda out: tuple(self.pin + np.array([0.0, self.side * c, -s]) * out)
        r = 0.0068
        b.tube(self.name, [at(-self.arm / c - 0.030), at(self.reach * 0.78)], r, part=shaft, sides=4, tip=False, closed=True)
        # the leaf stands on edge, so that its broad side meets the water when he pulls
        b.tube(self.name, [at(self.reach * q) for q in (0.74, 0.84, 1.02, 1.12)], [r, broad, broad * 0.9, r * 0.7], part=blade, sides=4, tip=False, closed=True, flat=((1, 0, 0), 0.24))


def stroke(p, oars, t):
    for o in oars:
        right, over = o.angles(t)
        p.set(o.name, right=right, over=over)


def shipped(p, oars, back=78.0, up=0.10):
    """The oars out of the water, swung back along the side."""
    for o in oars:
        rise = math.degrees(o.rest) + math.degrees(math.atan2(up, o.reach))
        p.set(o.name, right=o.side * back, over=-o.side * rise)


# ---------------------------------------------------------------- mast and sail

def bulge(t):
    """How full a sail is between its yards, from the upper one (0) to the lower one (1): it is laced to both."""
    return max(0.0, math.sin(math.pi * t ** 1.1)) ** 0.7


def cloths(b, bones, grid, parts, wind=0.35, patch=None):
    """A sail of narrow cloths sewn side by side, each a little lighter or darker than the next, as linen is. `patch`: (row, cloth, colour) of a place that
    has been mended."""
    rows, cols = grid.shape[:2]
    blows = [wind * bulge(i / (rows - 1)) for i in range(rows)]
    for j in range(cols - 1):
        b.sheet(bones, grid[:, j:j + 2], parts[(j * 5 + j * j) % len(parts)], wind=blows)
    if patch:
        i, j, colour = patch
        q = lambda di, dj: grid[i, j] * (1 - di) * (1 - dj) + grid[i + 1, j] * di * (1 - dj) + grid[i, j + 1] * (1 - di) * dj + grid[i + 1, j + 1] * di * dj
        name = lambda k: bones if isinstance(bones, str) else bones[k]
        for out in (0.0022, -0.0022):
            b.sheet([name(i), name(i + 1)], [[q(di, dj) + (out, 0, 0) for dj in (0.12, 0.88)] for di in (0.15, 0.80)], colour, wind=[blows[i], blows[i + 1]], far=False)


def sail(b, bone, x, top, foot, wide_top, wide_foot, belly, parts, rows=7, cols=8, wind=0.35, curl=0.0, patch=None):
    """A square sail before the mast, filled from behind. `bone`: one name, or one for each row from the top down.
    `curl`: how far the ends of the yards bend up."""
    grid = []
    for i in range(rows):
        t = i / (rows - 1)
        z0 = top + (foot - top) * t
        half = (wide_top + (wide_foot - wide_top) * t) / 2
        half *= 1 - 0.05 * math.sin(math.pi * t)                    # the free edges are drawn in
        row = []
        for j in range(cols):
            q = 2 * j / (cols - 1) - 1
            full = (1 - abs(q) ** 2.3) * bulge(t)
            row.append((x + belly * full, half * q, z0 + curl * q * q * (1 if t < 0.5 else 0.8) + 0.012 * math.sin(math.pi * t) * (1 - q * q)))
        grid.append(row)
    cloths(b, bone, np.array(grid), parts, wind, patch)


def rolled(b, bone, a, c, r, cloth, tie, ties=6):
    """A sail rolled round its yard."""
    a, c = np.asarray(a, float), np.asarray(c, float)
    b.tube(bone, [a + (c - a) * t for t in (0.0, 0.04, 0.35, 0.65, 0.96, 1.0)], [r * 0.4, r * 0.9, r * 1.1, r, r * 0.9, r * 0.4], part=cloth, sides=6, tip=False, closed=True)
    for t in np.linspace(0.08, 0.92, ties):
        way = (c - a) * 0.006
        m = a + (c - a) * t
        b.tube(bone, [m - way, m + way], r * 1.16, part=tie, sides=6, tip=False, far=False)
