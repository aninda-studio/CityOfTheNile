# SPDX-License-Identifier: GPL-3.0-or-later
"""The boats of the river, each in the form of its age (docs/research/visual/town-boats.md, "The boats").

    skiff                       bundles of papyrus, for the marsh and the banks, every age
    canoe, crescent             before the kings (mission 2): paddled, green over white, no mast
    boat, boat-m7, boat-m8      small boats of planks: the ferry, and small loads
    ship-m3, ship, ship-m7, ship-m8    the cargo boats: one pole near the bow; the tall sail on two legs; one pole and one oar on a post; the low wide sail

What changes from journey to journey hangs on a boat as a load of its own, so that no hull is stored twice: NAME-sail is the mast with its sail
set, NAME-down the mast laid down for the way north, and the cargoes stand on the open deck before the mast. The oars are bones of the
boat; the men who move them are not, but the boat says where they sit (`b.seat`), and the game places them there.

Measures in metres after the sheet; the ships are at the lower end of what it gives, 12 metres, because the river of the game is five tiles wide.
"""
import math

import numpy as np

from .hulls import M, MAN, Hull, Oar, banded, box, cells, chequered, rod, rolled, rope, sail, shipped, strip, stroke, vaulted
from .kit import Rig, body

ROPE, DARK, LINEN, SEAM = '#8f7a52', '#2b2119', '#d9ceb6', '#cfc3a9'
BLACK, OCHRE, RED, WHITE = '#33281e', '#c09a4c', '#8a3f2b', '#ddd3bf'
MAT, MATDARK, WOOD, POLE = '#b99c63', '#84683d', '#8a6947', '#a3855a'


def rig(name, oars=(), more=()):
    r = Rig('boats', name, [('root', None, (0, 0, 0)), *((o.name, 'root', tuple(o.pin)) for o in oars), *more])
    r.height = 0.3
    return r


# What is done with a sail: it is down, comes down, or goes up. The hull has acts of the same names, in which her oars stay
# as they are when she lies still: (moments, milliseconds, done once). Six men hoisted the great sail of a copy that was
# sailed (docs/research/life/nature-in-numbers.md 6.4); how long that took is a guess.
SAIL = dict(moored=(2, 6000, False), lower=(9, 7000, True), hoist=(13, 15000, True))


def handles(r, lie, before=''):
    for name, (_, ms, once) in SAIL.items():
        r.act(before + name, moments=2, ms=ms, once=once)(lie)


def acts(r, oars=(), helm=None, still=78.0, up=0.10, sails=False):
    """`stand`: the oars shipped along the side; `row`: they pull; the steering oar on its post goes a little to and fro."""
    @r.act('stand', moments=4, ms=6000)
    def lie(p, t):
        shipped(p, oars, still, up)
        if helm:
            p.set(helm, right=2.5 * math.sin(math.tau * t))

    if sails:
        handles(r, lie)

    if oars:
        @r.act('row', moments=12, ms=2500)
        def pull(p, t):
            stroke(p, oars, t)
            if helm:
                p.set(helm, right=2.5 * math.sin(math.tau * t))


def benches(b, oars, hull, part=2):
    """The low thwarts on which the rowers sit."""
    for o in oars:
        x, y = o.seat
        z = hull.deck(hull.s(x))
        high = 0.205 * MAN
        box(b, 'root', (x - 0.030, y - 0.050, z), (x + 0.030, y + 0.050, z + high), part, far=False)


# ---------------------------------------------------------------- the raft of papyrus

SKIFF = rig('skiff')
acts(SKIFF)


@body(SKIFF, 'skiff', near=900, far=260)
def skiff(b):
    """4.6 m long, less than one broad: three bundles tied side by side, thick to the ends, which stand clear of the water."""
    def bundle(y, r, out, part, sides=8):
        line, thick, n = [], [], 13
        for k in range(n):
            u = 2 * k / (n - 1) - 1
            a = abs(u)
            rise = 0.105 * max(0.0, (a - 0.42) / 0.58) ** 1.8 * (1.0 if u > 0 else 1.12)
            line.append((0.50 * u, y * (1 - 0.62 * a ** 2.6), 0.010 + rise - out * 0.008))
            thick.append(r * (1 - 0.40 * a ** 3))
        b.tube('root', line, thick, part=part, sides=sides, tip=False, closed=True)
        return line, thick

    line, thick = bundle(0.0, 0.041, 0, 0)
    for q in (1, -1):
        bundle(0.063 * q, 0.039, 1, 0)
    # the cords that hold them, every half metre
    for k, x in enumerate(np.arange(-0.44, 0.45, 0.11)):
        a = abs(x) / 0.50
        r = np.interp(x, [p[0] for p in line], thick) + 0.0035
        z = np.interp(x, [p[0] for p in line], [p[2] for p in line])
        half = 0.063 * (1 - 0.62 * a ** 2.6)
        ring = [(x + 0.004 * dx, y, z + zz) for dx, y, zz in [(0, half + r, -0.008), (0, half + r * 0.72, r * 0.72), (0, half * 0.4, r * 0.98), (0, -half * 0.4, r * 0.98), (0, -half - r * 0.72, r * 0.72), (0, -half - r, -0.008)]]
        rows = [[(p[0] + d, p[1], p[2]) for p in ring] for d in (-0.0075, 0.0075)]
        strip(b, 'root', rows, 1, (0, 0, 1), far=k % 2 == 0)
    # stalks that stand out of the bundles, darker ones between
    rng = np.random.default_rng(5)
    for k in range(26):
        x0, y = rng.uniform(-0.44, 0.30), rng.uniform(-0.078, 0.078)
        x1 = x0 + rng.uniform(0.10, 0.22)
        lift = lambda x: np.interp(x, [p[0] for p in line], [p[2] for p in line]) + 0.041 * math.sqrt(max(0.05, 1 - (min(abs(y), abs(abs(y) - 0.063)) / 0.043) ** 2)) + 0.001
        rows = [[(x, y - 0.0028, lift(x)), (x, y + 0.0028, lift(x))] for x in (x0, (x0 + x1) / 2, min(x1, 0.46))]
        strip(b, 'root', rows, 2 if k % 3 else 3, (0, 0, 1), far=False)
    b.seat('pole', -0.20, 0.0, 0.052)
    b.seat('fish', 0.16, 0.0, 0.052)
    b.seat('paddle', -0.22, 0.0, 0.052)


# ---------------------------------------------------------------- before the kings (mission 2)

CANOE = Hull(1.42, 0.42, mid=0.085, bow=0.24, stern=0.26, deck=0.040, draft=0.080, cut=(0.0, 0.0), high=(2.4, 2.4), flat=0.30, sharp=2.1, full=0.80, rows=13)
CANOE_RIG = rig('canoe')
acts(CANOE_RIG)


@body(CANOE_RIG, 'canoe', near=900, far=330)
def canoe(b):
    """A plain hull with pointed, raised ends, three times as long as broad, as the clay boats of the graves show it."""
    CANOE.skin(b, 0)
    CANOE.cap(b, 1, wide=0.018, inner=0)
    CANOE.boards(b, (2, 3), bays=9, wide=0.018, ends=(0.13, 0.87))
    CANOE.ends(b, 0, 1, (0.13, 0.87), 0.018)
    for x, q in ((0.30, 1), (0.06, -1), (-0.18, 1)):
        b.seat('paddle' if q > 0 else 'paddle-left', x, q * 0.105, CANOE.deck(CANOE.s(x)))
    b.seat('steer', -0.46, 0.0, CANOE.deck(CANOE.s(-0.46)))
    for x, y in ((0.18, -0.05), (-0.04, 0.05), (-0.29, -0.05), (0.42, 0.0)):
        b.seat('deck', x, y, CANOE.deck(CANOE.s(x)))


CRESCENT = Hull(2.60, 0.62, mid=0.125, bow=0.50, stern=0.52, deck=0.060, draft=0.095, cut=(0.10, 0.10), high=(2.6, 2.6), flat=0.26, sharp=2.2, full=0.80, rows=17)
CRESCENT_RIG = rig('crescent')
acts(CRESCENT_RIG)


@body(CRESCENT_RIG, 'crescent', near=2000, far=520)
def crescent(b):
    """The boat on the painted jars and on the wall of the tomb at Nekhen: both ends raised high, two small cabins of matting close together amidships,
    looped posts on their roofs, a pole with a standard, a branch over the bow."""
    h = CRESCENT
    h.skin(b, 0)
    h.cap(b, 1, wide=0.022, inner=0)
    h.boards(b, (2, 3), bays=13, wide=0.022, ends=(0.10, 0.90))
    h.ends(b, 0, 1, (0.10, 0.90), 0.022)
    for x0, x1 in ((-0.33, -0.05), (0.05, 0.33)):
        z, tall, y = h.deck(0.5), 0.265, 0.125
        for q in (1, -1):
            cells(b, 'root', banded((x0, q * y, z), (x1 - x0, 0, 0), (0, 0, tall), [('#8f4d33', 5), ('#6d3524', 0.6), ('#a05b3e', 4), ('#6d3524', 0.8)], (0, q, 0)))
        for x, q in ((x0, -1), (x1, 1)):
            cells(b, 'root', [('#874730', [(x, -y, z), (x, y, z), (x, y, z + tall), (x, -y, z + tall)], (q, 0, 0))])
        roof = [[(x, yy, z + tall + 0.030 * (1 - (yy / y) ** 2) + 0.004) for yy in (-y * 1.10, -y * 0.5, 0.0, y * 0.5, y * 1.10)] for x in (x0 - 0.015, (x0 + x1) / 2, x1 + 0.015)]
        strip(b, 'root', roof, '#a8875a', (0, 0, 1))
        for x in (x0, x1):                                          # the posts, bent over to a loop
            for q in (1, -1):
                top = z + tall
                line = [(x, q * y, top - 0.02), (x, q * y, top + 0.075), (x, q * (y + 0.022), top + 0.102), (x, q * (y + 0.040), top + 0.082), (x, q * (y + 0.028), top + 0.060)]
                b.tube('root', line, 0.0062, part='#6d3524', sides=4, tip=False, far=False)
        cells(b, 'root', [(DARK, [(x1 + 0.002, -0.045, z + 0.01), (x1 + 0.002, 0.045, z + 0.01), (x1 + 0.002, 0.045, z + 0.19), (x1 + 0.002, -0.045, z + 0.19)], (1, 0, 0))], far=False)
    # the standard beside the after cabin: a pole with two streamers
    z = h.deck(0.5)
    rod(b, 'root', (-0.375, 0.10, z), (-0.375, 0.10, z + 0.62), 0.0075, '#7a4a30')
    b.sheet('root', [[(-0.375, 0.10, z + 0.60), (-0.375, 0.10, z + 0.55)], [(-0.31, 0.10, z + 0.585), (-0.31, 0.10, z + 0.545)], [(-0.24, 0.10, z + 0.555), (-0.24, 0.10, z + 0.525)]], part=RED, wind=[0.0, 0.5, 1.0])
    b.tube('root', [(-0.375, 0.05, z + 0.655), (-0.375, 0.10, z + 0.615), (-0.375, 0.15, z + 0.655)], 0.009, part='#d9cfb8', sides=4, tip=False)
    # the branch over the bow
    foot = np.array([0.98, 0.0, h.deck(h.s(0.98))])
    b.tube('root', [foot, foot + (0.03, 0, 0.20), foot + (0.10, 0, 0.36), foot + (0.22, 0, 0.47)], [0.009, 0.008, 0.006, 0.003], part='#7c6a3a', sides=4)
    for k in range(9):
        t = 0.30 + 0.075 * k
        c = foot + np.array([0.24 * t ** 2, 0, 0.60 * t - 0.12 * t * t])
        for q in (1, -1):
            tip = c + (0.055 + 0.03 * t, q * (0.125 - 0.055 * t), -0.045)
            side = np.array([0.008, 0.0, 0.010])
            b.sheet('root', [[c - side, c + side], [(c + tip) / 2 + (0, 0, 0.022) - side * 0.8, (c + tip) / 2 + (0, 0, 0.022) + side * 0.8], [tip, tip + (0.001, 0, 0.001)]], part='#7d8a45', wind=[0.1, 0.5, 1.0], far=k % 2 == 0)
    rope(b, 'root', h.edge(1.12, 1), (1.02, 0.12, 0.06), sag=0.02)
    for k, x in enumerate((0.80, 0.58, 0.36, 0.14, -0.08, -0.30, -0.52)):
        for q in (1, -1):
            b.seat('paddle' if q > 0 else 'paddle-left', x + 0.05 * (q < 0), q * (h.wide(h.s(x)) - 0.105), h.deck(h.s(x)))
    for q in (1, -1):
        b.seat('steer', -0.86, q * 0.07, h.deck(h.s(-0.86)))
    b.seat('look', 0.86, 0.0, h.deck(h.s(0.86)))


# ---------------------------------------------------------------- small boats of planks

def small(name, hull, plan, coat):
    """The ferry and the boat for small loads: no mast and no cabin; two long oars near the bow, one man at the steering oar."""
    oars = [Oar(hull, 1, plan['pull'], arm=0.170, side=q, reach=0.42) for q in (1, -1)]
    r = rig(name, oars)
    acts(r, oars)

    @body(r, name, near=1300, far=420)
    def make(b):
        coat(b, hull)
        for o in oars:
            o.make(b, *plan['oar'])
        benches(b, oars, hull)
        for o in oars:
            b.seat('row', *o.seat, o.floor, 180)
        b.seat('steer', plan['steer'], 0.0, hull.deck(hull.s(plan['steer'])))
        for x, y in plan['deck']:
            b.seat('deck', x, y, hull.deck(hull.s(x)))
    return make


PLACES = [(0.16, 0.12), (0.10, -0.12), (-0.10, 0.10), (-0.16, -0.11), (-0.36, 0.11), (-0.33, -0.08)]

BOAT = Hull(1.66, 0.54, mid=0.110, bow=0.185, stern=0.215, deck=0.052, draft=0.080, cut=(0.40, 0.34), high=(2.2, 2.2), flat=0.34, sharp=3.0, full=0.70, rows=13)


def plain(b, h):
    """Broad and shallow, the ends cut square and hanging over the water: thick short planks, bare wood and a red line."""
    h.skin(b, 0, line=1)
    h.cap(b, 1, wide=0.026, inner=0)
    h.boards(b, (2, 3), bars=0, bays=8, wide=0.026, bar=0.030, ends=(0.09, 0.91))
    h.ends(b, 2, 1, (0.09, 0.91), 0.026)
    h.seams(b, '#5f452e')


small('boat', BOAT, dict(pull=0.36, steer=-0.62, deck=PLACES, oar=(POLE, WOOD)), plain)

BOAT_7 = Hull(1.74, 0.50, mid=0.105, bow=0.185, stern=0.240, deck=0.050, draft=0.080, cut=(0.0, 0.12), high=(2.8, 2.4), flat=0.34, sharp=2.5, full=0.72, rows=15)


def striped(b, h, bays=11, curl=1.0):
    """The boats of the models in the tombs: yellow ochre, a dark red rail, white loose boards between red cross-bars, the stern curled up."""
    h.skin(b, 0)
    h.cap(b, 1, wide=0.026, inner=0)
    h.boards(b, (2,), bars=1, bays=bays, wide=0.026, bar=0.026, keelson=True, ends=(0.10, 0.88))
    h.ends(b, 0, 1, (0.10, 0.88), 0.026)
    x, z = h.x(0.0), h.rail(0.0)
    line = [(x + 0.100, 0, z - 0.050), (x + 0.010, 0, z - 0.005), (x - 0.055 * curl, 0, z + 0.075 * curl), (x - 0.060 * curl, 0, z + 0.150 * curl), (x - 0.010, 0, z + 0.195 * curl), (x + 0.050, 0, z + 0.180 * curl)]
    b.tube('root', line, [0.026, 0.030, 0.026, 0.021, 0.017, 0.012], part=0, sides=6, tip=False, closed=True, flat=((0, 1, 0), 0.75))


small('boat-m7', BOAT_7, dict(pull=0.36, steer=-0.58, deck=PLACES, oar=(RED, WHITE)), striped)

BOAT_8 = Hull(1.84, 0.48, mid=0.100, bow=0.235, stern=0.265, deck=0.046, draft=0.075, cut=(0.30, 0.30), high=(3.0, 3.0), flat=0.40, sharp=3.0, full=0.72, rows=15)


def late(b, h):
    """Long and low with raised ends, yellow; the ends of the deck beams show in a row under the rail."""
    h.skin(b, 0)
    h.cap(b, 1, wide=0.024, inner=0)
    h.boards(b, (2, 3), bays=11, wide=0.024, ends=(0.09, 0.91))
    h.ends(b, 2, 1, (0.09, 0.91), 0.024)
    h.beam_ends(b, '#6b4a2e', n=9, size=0.020, low=0.030, span=(0.22, 0.78))


small('boat-m8', BOAT_8, dict(pull=0.38, steer=-0.64, deck=PLACES, oar=(POLE, WOOD)), late)


# ---------------------------------------------------------------- the ships with sails

def stowed(p, oars, hull):
    """A ship that is paddled shows no oars: they lie under the hull, where the brown water hides them."""
    for o in oars:
        p.set(o.name, right=o.side * 90)
        p.move(x=-o.pin[0], y=-o.pin[1], z=-0.45 - o.pin[2], bone=o.name)


RIGGING = rig('rigging')
acts(RIGGING)


class Rows:
    """The skeleton of a sail between two yards. The upper yard is hoisted and lowered; each row of the cloth has a bone of its
    own, so that it comes down with the yard and lies in folds on the lower one. `drop`: how far the yard comes down."""

    def __init__(self, name, rows, drop, belly):
        self.rows, self.names = rows, ['yard', *(f'row{k}' for k in range(1, rows - 1)), 'root']
        self.rig = rig(name, more=[(b, 'root', (0, 0, 0)) for b in self.names[:-1]])

        def down(p, q):
            for k, b in enumerate(self.names[:-1]):
                fold = 0 if k == 0 else (0.018 if k % 2 else -0.014) - belly * 0.45
                p.move(x=fold * q, z=-drop * (1 - k / (rows - 1)) * q, bone=b)

        def gentle(t):
            return t * t * (3 - 2 * t)

        self.rig.act('stand', moments=2, ms=6000)(lambda p, t: down(p, 0))
        for before in ('', 'paddle-') if name == 'rigging-ship' else ('',):
            for act, how in dict(moored=lambda t: 1, lower=gentle, hoist=lambda t: 1 - gentle(t)).items():
                moments, ms, once = SAIL[act]
                self.rig.act(before + act, moments=moments, ms=ms, once=once)(lambda p, t, how=how: down(p, how(t)))

    def brace(self, b, a, c, sag=0.05, n=6, **more):
        """A rope from the upper yard to the deck: it comes down with it."""
        a, c = np.asarray(a, float), np.asarray(c, float)
        line = [a + (c - a) * t - (0, 0, 4 * sag * t * (1 - t)) for t in np.linspace(0, 1, n)]
        b.tube([self.names[round(t * (self.rows - 1))] for t in np.linspace(0, 1, n)], line, 0.0030, part=ROPE, sides=3, tip=False, far=False, **more)


def crew(b, hull, oars, steer, look, roof=(), cargo=(), paddle=()):
    for o in oars:
        b.seat('row', *o.seat, o.floor, 180)
    for x in paddle:
        for q in (1, -1):
            b.seat('paddle' if q > 0 else 'paddle-left', x, q * (hull.wide(hull.s(x)) - 0.105), hull.deck(hull.s(x)))
    for role, x, y in steer:
        b.seat(role, x, y, hull.deck(hull.s(x)))
    b.seat('look', look, 0.0, hull.deck(hull.s(look)))
    for x, y, z in roof:
        b.seat('roof', x, y, z, 180)
    for x, y in cargo:
        b.seat('cargo', x, y, hull.deck(hull.s(x)))


# The Old Kingdom: broad, shallow, the ends cut square; a long deck house of coloured matting, a mast on two legs, a tall narrow sail.
SHIP = Hull(2.66, 0.78, mid=0.150, bow=0.270, stern=0.330, deck=0.062, draft=0.095, cut=(0.42, 0.36), high=(2.4, 2.4), flat=0.34, sharp=3.2, full=0.62, rows=17)
SHIP_OARS = [Oar(SHIP, k + 1, x, arm=0.165, side=q, reach=0.43) for k, x in enumerate((-0.52, -0.29, -0.06, 0.17)) for q in (1, -1)]
SHIP_RIG = rig('ship', SHIP_OARS)
acts(SHIP_RIG, SHIP_OARS, sails=True)
HOUSE = dict(x0=-0.66, x1=0.12, half=0.155, tall=0.275)


@SHIP_RIG.act('paddle', moments=2, ms=1700)
def ship_paddled(p, t):
    stowed(p, SHIP_OARS, SHIP)


handles(SHIP_RIG, ship_paddled, 'paddle-')


@body(SHIP_RIG, 'ship', near=2400, far=700)
def ship(b):
    h, x0, x1, y, tall = SHIP, HOUSE['x0'], HOUSE['x1'], HOUSE['half'], HOUSE['tall']
    h.skin(b, 0, line=1)
    h.cap(b, 1, wide=0.028, inner=0)
    h.boards(b, (2, 3), bays=14, wide=0.028, ends=(0.08, 0.92))
    h.ends(b, 2, 1, (0.08, 0.92), 0.028)
    h.seams(b, '#5a4028')
    z = h.deck(0.5)
    for q in (1, -1):
        cells(b, 'root', banded((x0, q * y, z), (x1 - x0, 0, 0), (0, 0, tall * 0.42), [(OCHRE, 7), (BLACK, 1.1), (OCHRE, 1.6), (BLACK, 1.1)], (0, q, 0)))
        cells(b, 'root', chequered((x0, q * y, z + tall * 0.42), (x1 - x0, 0, 0), (0, 0, tall * 0.42), 13, 2, (0, q, 0), BLACK, OCHRE))
        cells(b, 'root', banded((x0, q * y, z + tall * 0.84), (x1 - x0, 0, 0), (0, 0, tall * 0.16), [(BLACK, 1), (OCHRE, 1.8)], (0, q, 0)))
    for x, q in ((x0, -1), (x1, 1)):                                # the front with its white panel between red posts, the back with the way in
        cells(b, 'root', [(OCHRE, [(x, -y, z), (x, y, z), (x, y, z + tall), (x, -y, z + tall)], (q, 0, 0))])
        cells(b, 'root', [(WHITE if q > 0 else DARK, [(x + q * 0.003, yy, zz) for yy, zz in ((-0.075, z + 0.012), (0.075, z + 0.012), (0.075, z + tall * 0.82), (-0.075, z + tall * 0.82))], (q, 0, 0))])
        for yy in (-y + 0.006, y - 0.006):
            box(b, 'root', (min(x, x + q * 0.016), yy - 0.008, z), (max(x, x + q * 0.016), yy + 0.008, z + tall + 0.006), RED, far=False)
    roof = z + tall
    for k in range(6):                                              # mats laid side by side over the beams
        a, c = x0 - 0.020 + (x1 - x0 + 0.040) * k / 6, x0 - 0.020 + (x1 - x0 + 0.040) * (k + 1) / 6
        cells(b, 'root', [('#c4aa74' if k % 2 else '#b89d67', [(a, -y - 0.014, roof + 0.008), (c, -y - 0.014, roof + 0.008), (c, y + 0.014, roof + 0.008), (a, y + 0.014, roof + 0.008)], (0, 0, 1))])
    for q in (1, -1):
        box(b, 'root', (x0 - 0.022, min(q * (y + 0.004), q * (y + 0.020)), roof - 0.006), (x1 + 0.022, max(q * (y + 0.004), q * (y + 0.020)), roof + 0.012), RED, far=False)
    benches(b, SHIP_OARS, h)
    for o in SHIP_OARS:
        o.make(b, '#8f5a3c', '#a26a48')
    # a coil of rope and two jars in the stern, a stone to hold her by at the bow
    b.lathe('root', (-0.84, 0.02, h.deck(h.s(-0.84))), [(0.020, 0.0), (0.050, 0.004), (0.054, 0.018), (0.040, 0.026), (0.022, 0.022)], part=ROPE, sides=9, far=False)
    crew(b, h, SHIP_OARS, [('steer', -1.02, 0.10), ('steer', -0.98, -0.13)], 1.03, roof=[(-0.05, 0.05, roof + 0.008), (-0.42, -0.05, roof + 0.008)],
         cargo=[(0.52, 0.0), (0.78, 0.0)], paddle=(-0.70, -0.46, -0.22, 0.02, 0.26, 0.50))


def stays(b, top, feet, r=0.0032):
    for k, f in enumerate(feet):
        rope(b, 'root', top, f, ROPE, r=r, far=k % 2 == 0)


SHIP_ROWS = Rows('rigging-ship', 7, 1.292, 0.105)


@body(SHIP_ROWS.rig, 'ship-sail', near=900, far=260, kind='load', mirror=False)
def ship_sail(b):
    """The mast is two poles close together, joined by rungs; five ropes run from its head to the stern. The sail is much taller than wide."""
    h, foot, top = SHIP, 0.34, 1.86
    z = h.deck(h.s(foot))
    leg = lambda q, k: np.array([foot - 0.03 * k, q * (0.075 - 0.055 * k), z + (top - z) * k])
    for q in (1, -1):
        b.tube('root', [leg(q, 0), leg(q, 0.5), leg(q, 1.0)], [0.0135, 0.012, 0.009], part=POLE, sides=5, tip=False, closed=True)
    for k in np.linspace(0.22, 0.94, 8):
        rod(b, 'root', leg(-1, k), leg(1, k), 0.0055, WOOD, far=False)
    yard, boom = top - 0.09, 0.40
    for bone, zz, half, r in (('yard', yard, 0.50, 0.0105), ('root', boom, 0.43, 0.0095)):
        b.tube(bone, [(foot + 0.030, y, zz + 0.012 * (1 - abs(y) / half)) for y in (-half, -half / 2, 0, half / 2, half)], [r * 0.6, r, r * 1.15, r, r * 0.6], part=WOOD, sides=5, tip=False, closed=True)
    sail(b, SHIP_ROWS.names, foot + 0.045, yard - 0.008, boom + 0.010, 0.95, 0.82, 0.105, LINEN, SEAM)
    stays(b, (foot - 0.035, 0.0, top), [(-0.72, 0.30, 0.17), (-0.90, 0.27, 0.19), (-1.06, 0.0, 0.25), (-0.90, -0.27, 0.19), (-0.72, -0.30, 0.17)])
    rope(b, 'root', (foot, 0, top), h.edge(1.20, 0), ROPE, far=True)
    for q in (1, -1):                                               # the braces, from the ends of the yard to the man on the roof
        SHIP_ROWS.brace(b, (foot + 0.03, q * 0.49, yard), (-0.42, q * 0.10, 0.46))


@body(RIGGING, 'ship-down', near=420, far=140, kind='load', mirror=False)
def ship_down(b):
    """For the way north the mast lies along the house, the sail rolled round its yard beside it."""
    z = SHIP.deck(0.5) + HOUSE['tall'] + 0.022
    for q in (1, -1):
        rod(b, 'root', (0.56, q * 0.055, z - 0.02), (-1.22, q * 0.020, z + 0.045), 0.0125, POLE, 0.009, sides=5)
    for k in np.linspace(0.1, 0.85, 7):
        rod(b, 'root', (0.56 - 1.78 * k, -0.055 + 0.035 * k, z - 0.02 + 0.065 * k), (0.56 - 1.78 * k, 0.055 - 0.035 * k, z - 0.02 + 0.065 * k), 0.0052, WOOD, far=False)
    rolled(b, 'root', (0.30, 0.105, z + 0.022), (-0.64, 0.110, z + 0.026), 0.034, LINEN, ROPE)
    for x, y in ((0.50, 0.0), (-1.06, 0.0)):
        s = SHIP.s(x)
        rod(b, 'root', (x, y, SHIP.deck(s)), (x, y, z - 0.02 + (0.055 if x < 0 else 0)), 0.013, WHITE, sides=4)


# The first kings: narrower, both ends a little raised, one pole near the bow with a square sail, a small house of matting aft; paddled.
SHIP_3 = Hull(2.54, 0.60, mid=0.135, bow=0.330, stern=0.350, deck=0.058, draft=0.090, cut=(0.16, 0.16), high=(2.6, 2.6), flat=0.32, sharp=2.5, full=0.68, rows=17)
SHIP_3_RIG = rig('ship-m3')
acts(SHIP_3_RIG, sails=True)


@body(SHIP_3_RIG, 'ship-m3', near=1500, far=460)
def ship_3(b):
    h = SHIP_3
    h.skin(b, 0)
    h.cap(b, 1, wide=0.024, inner=0)
    h.boards(b, (2, 3), bays=13, wide=0.024, ends=(0.09, 0.91))
    h.ends(b, 2, 1, (0.09, 0.91), 0.024)
    h.seams(b, '#5a4028')
    x0, x1, y, tall, z = -0.56, -0.12, 0.120, 0.250, h.deck(0.5)
    for q in (1, -1):
        cells(b, 'root', banded((x0, q * y, z), (x1 - x0, 0, 0), (0, 0, tall), [(MAT, 5), (MATDARK, 0.7), (MAT, 4), (MATDARK, 0.7), (MAT, 2)], (0, q, 0)))
        box(b, 'root', (x0, min(q * y, q * (y + 0.010)), z), (x0 + 0.016, max(q * y, q * (y + 0.010)), z + tall + 0.02), WOOD, far=False)
        box(b, 'root', (x1 - 0.016, min(q * y, q * (y + 0.010)), z), (x1, max(q * y, q * (y + 0.010)), z + tall + 0.02), WOOD, far=False)
    for x, q in ((x0, -1), (x1, 1)):
        cells(b, 'root', [(MAT, [(x, -y, z), (x, y, z), (x, y, z + tall), (x, -y, z + tall)], (q, 0, 0))])
    cells(b, 'root', [(DARK, [(x1 + 0.003, yy, zz) for yy, zz in ((-0.05, z + 0.01), (0.05, z + 0.01), (0.05, z + 0.20), (-0.05, z + 0.20))], (1, 0, 0))])
    roof = [[(x, yy, z + tall + 0.026 * (1 - (yy / y) ** 2) + 0.004) for yy in (-y * 1.12, -y * 0.5, 0.0, y * 0.5, y * 1.12)] for x in (x0 - 0.02, (x0 + x1) / 2, x1 + 0.02)]
    strip(b, 'root', roof, '#c0a771', (0, 0, 1))
    b.lathe('root', (0.98, 0.05, h.deck(h.s(0.98))), [(0.018, 0.0), (0.042, 0.004), (0.045, 0.016), (0.032, 0.022), (0.018, 0.018)], part=ROPE, sides=8, far=False)
    crew(b, h, [], [('steer', -0.86, 0.06), ('steer', -0.80, -0.10)], 0.66, cargo=[(0.08, 0.0), (0.36, 0.0)], paddle=(-0.64, -0.40, -0.16, 0.08, 0.32, 0.56))


SHIP_3_ROWS = Rows('rigging-ship-m3', 6, 0.722, 0.085)


@body(SHIP_3_ROWS.rig, 'ship-m3-sail', near=560, far=180, kind='load', mirror=False)
def ship_3_sail(b):
    h, foot, top = SHIP_3, 0.80, 1.34
    b.tube('root', [(foot, 0, h.deck(h.s(foot))), (foot, 0, 0.8), (foot, 0, top)], [0.016, 0.014, 0.009], part=POLE, sides=6, tip=False, closed=True)
    for bone, zz, half in (('yard', top - 0.10, 0.44), ('root', 0.44, 0.44)):
        rod(b, bone, (foot + 0.022, -half, zz), (foot + 0.022, half, zz), 0.0092, WOOD, sides=5)
    sail(b, SHIP_3_ROWS.names, foot + 0.034, top - 0.108, 0.450, 0.83, 0.83, 0.085, LINEN, SEAM, rows=6)
    stays(b, (foot, 0, top), [(-0.10, 0.27, 0.14), (-0.10, -0.27, 0.14), (1.20, 0.0, 0.30)])
    for q in (1, -1):
        SHIP_3_ROWS.brace(b, (foot + 0.02, q * 0.43, top - 0.10), (0.02, q * 0.24, 0.15), sag=0.03)


@body(RIGGING, 'ship-m3-down', near=300, far=110, kind='load', mirror=False)
def ship_3_down(b):
    z = SHIP_3.deck(0.5) + 0.250 + 0.050
    rod(b, 'root', (0.74, 0.030, 0.30), (-0.66, 0.030, z + 0.010), 0.015, POLE, 0.010, sides=6)
    rolled(b, 'root', (0.40, -0.045, 0.325), (-0.46, -0.045, z + 0.014), 0.032, LINEN, ROPE)
    rod(b, 'root', (0.62, 0.0, SHIP_3.deck(SHIP_3.s(0.62))), (0.62, 0.0, 0.30), 0.012, WOOD)


# The Middle Kingdom: yellow ochre with a red rail, the stern curled up high; a round-roofed cabin; one great red steering oar on a red post.
SHIP_7 = Hull(2.50, 0.62, mid=0.125, bow=0.205, stern=0.300, deck=0.056, draft=0.090, cut=(0.0, 0.10), high=(3.0, 2.4), flat=0.34, sharp=2.6, full=0.68, rows=17)
SHIP_7_OARS = [Oar(SHIP_7, k + 1, x, arm=0.165, side=q, reach=0.44) for k, x in enumerate((-0.34, -0.11, 0.12, 0.35)) for q in (1, -1)]
POST_7 = (-0.86, 0.035, 0.60)
SHIP_7_RIG = rig('ship-m7', SHIP_7_OARS, [('helm', 'root', POST_7)])
acts(SHIP_7_RIG, SHIP_7_OARS, 'helm', sails=True)


def shield(b, at, out, tall, coat='#7a5638'):
    """A cowhide shield hung on the side of the cabin: straight below, pointed round above."""
    x, y, z = at
    face = [(x + dx * tall, y, z + dz * tall) for dx, dz in ((-0.24, 0.0), (0.24, 0.0), (0.27, 0.62), (0.16, 0.90), (0.0, 1.0), (-0.16, 0.90), (-0.27, 0.62))]
    n = np.cross(np.subtract(face[1], face[0]), np.subtract(face[2], face[0]))
    b.solid('root', face, [tuple(range(7)) if n[1] * out > 0 else tuple(range(6, -1, -1))], part=coat, far=False)
    spot = [(x + dx * tall, y + out * 0.002, z + dz * tall) for dx, dz in ((-0.14, 0.18), (0.08, 0.12), (0.16, 0.42), (0.02, 0.60), (-0.12, 0.46))]
    b.solid('root', spot, [tuple(range(5)) if n[1] * out > 0 else tuple(range(4, -1, -1))], part='#d5c6a8', far=False)


@body(SHIP_7_RIG, 'ship-m7', near=2400, far=700)
def ship_7(b):
    h = SHIP_7
    striped(b, h, bays=15, curl=1.55)
    z = h.deck(h.s(-0.55))
    vaulted(b, -0.76, -0.42, 0.140, lambda x: z, 0.300, '#cdbb90', rib=RED, ribs=(0.03, 0.5, 0.97), n=11, front='#c2ae80')
    cells(b, 'root', [(RED, [(-0.417, yy, zz) for yy, zz in ((-0.055, z), (0.055, z), (0.055, z + 0.21), (-0.055, z + 0.21))], (1, 0, 0))])
    for q in (1, -1):
        for x in (-0.665, -0.515):
            shield(b, (x, q * 0.1475, z + 0.055), q, 0.165, '#7a5638' if x < -0.6 else '#4a3626')
    # the post, and the oar that rests on it and on the stern
    x, y, top = POST_7
    rod(b, 'root', (x, y, h.deck(h.s(x))), (x, y, top + 0.02), 0.017, RED, sides=6)
    for q in (1, -1):
        rod(b, 'root', (x, y, top - 0.03), (x, y + q * 0.030, top + 0.055), 0.010, RED)
    a, c = np.array([x + 0.22, y, top + 0.145]), np.array([-1.72, y + 0.025, -0.06])
    way = c - a
    b.tube('helm', [a, a + way * 0.72], 0.0165, part=RED, sides=6, tip=False, closed=True)
    b.tube('helm', [a + way * q for q in (0.70, 0.78, 0.94, 1.02)], [0.0165, 0.060, 0.066, 0.030], part=RED, sides=4, tip=False, closed=True, flat=((0, 1, 0), 0.22))
    rod(b, 'helm', a + way * 0.05, a + way * 0.05 + (0.02, 0.0, -0.30), 0.0085, RED)     # the tiller that hangs down to his hand
    # the forked rest for the mast on its way north
    for x in (0.62,):
        w = h.deck(h.s(x))
        rod(b, 'root', (x, 0, w), (x, 0, w + 0.20), 0.013, WHITE)
        for q in (1, -1):
            rod(b, 'root', (x, 0, w + 0.19), (x, q * 0.035, w + 0.255), 0.010, WHITE, far=False)
    for o in SHIP_7_OARS:
        o.make(b, RED, '#d8cdb8')
    benches(b, SHIP_7_OARS, h, part='#d8cdb8')
    crew(b, h, SHIP_7_OARS, [('helm', -0.92, -0.03)], 1.00, cargo=[(0.72, 0.0)], roof=[])


def banded_pole(b, a, c, r0, r1, parts):
    """One mast is banded red, white and green in the models."""
    a, c = np.asarray(a, float), np.asarray(c, float)
    n = len(parts)
    for k, part in enumerate(parts):
        t0, t1 = k / n, (k + 1) / n
        rod(b, 'root', a + (c - a) * t0, a + (c - a) * t1, r0 + (r1 - r0) * t0, part, r0 + (r1 - r0) * t1, sides=6)


SHIP_7_ROWS = Rows('rigging-ship-m7', 7, 1.012, 0.120)


@body(SHIP_7_ROWS.rig, 'ship-m7-sail', near=760, far=220, kind='load', mirror=False)
def ship_7_sail(b):
    """One pole before the middle, a square sail between two yards."""
    h, foot, top = SHIP_7, 0.24, 1.66
    rod(b, 'root', (foot, 0, h.deck(h.s(foot))), (foot, 0, top), 0.0165, '#b08a56', 0.010, sides=6)
    yard, boom = top - 0.12, 0.45
    for bone, zz, half in (('yard', yard, 0.66), ('root', boom, 0.66)):
        b.tube(bone, [(foot + 0.026, y, zz + 0.030 * (abs(y) / half) ** 2) for y in (-half, -half / 2, 0, half / 2, half)], [0.006, 0.0095, 0.011, 0.0095, 0.006], part=WOOD, sides=5, tip=False, closed=True)
    sail(b, SHIP_7_ROWS.names, foot + 0.040, yard - 0.008, boom + 0.010, 1.26, 1.26, 0.120, LINEN, SEAM, rows=7, cols=10, curl=0.030)
    stays(b, (foot, 0, top), [(1.12, 0.0, 0.19), (-0.40, 0.26, 0.16), (-0.40, -0.26, 0.16), (-1.10, 0.03, 0.40)])
    for q in (1, -1):
        SHIP_7_ROWS.brace(b, (foot + 0.02, q * 0.64, yard + 0.03), (-0.72, q * 0.20, 0.17))
        for y in (0.22, 0.46):                                      # what carries the lower yard
            rope(b, 'root', (foot, 0, top - 0.02), (foot + 0.026, q * y, boom + 0.01), ROPE, r=0.0026)


@body(RIGGING, 'ship-m7-down', near=360, far=120, kind='load', mirror=False)
def ship_7_down(b):
    """The mast lies on its white fork and on the cabin, the sail rolled up beside it."""
    w = SHIP_7.deck(SHIP_7.s(0.62)) + 0.225
    roof = SHIP_7.deck(SHIP_7.s(-0.55)) + 0.318
    banded_pole(b, (0.84, 0.0, w - 0.012), (-0.72, 0.0, roof), 0.0165, 0.010, ['#b08a56', '#b08a56', '#b08a56', RED, '#d8cdb8', '#5f7a4c', RED, '#d8cdb8'])
    rolled(b, 'root', (0.70, 0.062, w + 0.012), (-0.60, 0.062, roof - 0.004), 0.033, LINEN, ROPE, ties=7)


# The New Kingdom: long and low with raised ends, the beam ends in a row under the rail; a house amidships, a railed stand at each end; the sail low and very wide.
SHIP_8 = Hull(2.76, 0.70, mid=0.140, bow=0.315, stern=0.345, deck=0.058, draft=0.090, cut=(0.30, 0.28), high=(3.4, 3.4), flat=0.44, sharp=3.4, full=0.66, rows=17)
SHIP_8_OARS = [Oar(SHIP_8, k + 1, x, arm=0.165, side=q, reach=0.43) for k, x in enumerate((-0.56, -0.33, -0.10, 0.13)) for q in (1, -1)]
POSTS_8 = {'helmR': (-0.93, 0.185, 0.46), 'helmL': (-0.93, -0.185, 0.46)}
SHIP_8_RIG = rig('ship-m8', SHIP_8_OARS, [(k, 'root', v) for k, v in POSTS_8.items()])


@SHIP_8_RIG.act('stand', moments=4, ms=6000)
def ship_8_lies(p, t):
    shipped(p, SHIP_8_OARS)


handles(SHIP_8_RIG, ship_8_lies)


@SHIP_8_RIG.act('row', moments=12, ms=2500)
def ship_8_rows(p, t):
    stroke(p, SHIP_8_OARS, t)
    for k in POSTS_8:
        p.set(k, right=2.5 * math.sin(math.tau * t))


def stand_(b, hull, x0, x1, half, floor, rail, wood, panel):
    """A railed stand at the end of the ship: posts, two rails, painted panels between them."""
    y = half
    for x in (x0, x1):
        for q in (1, -1):
            rod(b, 'root', (x, q * y, floor - 0.02), (x, q * y, floor + rail), 0.0075, wood)
    for q in (1, -1):
        rod(b, 'root', (x0, q * y, floor + rail), (x1, q * y, floor + rail), 0.0065, wood)
        cells(b, 'root', [(panel, [(x0, q * y, floor + 0.012), (x1, q * y, floor + 0.012), (x1, q * y, floor + rail * 0.62), (x0, q * y, floor + rail * 0.62)], (0, q, 0)),
                          (panel, [(x0, q * y - q * 0.004, floor + 0.012), (x1, q * y - q * 0.004, floor + 0.012), (x1, q * y - q * 0.004, floor + rail * 0.62), (x0, q * y - q * 0.004, floor + rail * 0.62)], (0, -q, 0))])


@body(SHIP_8_RIG, 'ship-m8', near=2500, far=760)
def ship_8(b):
    h = SHIP_8
    h.skin(b, 0, line=1)
    h.cap(b, 1, wide=0.026, inner=0)
    h.boards(b, (2, 3), bays=14, wide=0.026, ends=(0.09, 0.91))
    h.ends(b, 2, 1, (0.09, 0.91), 0.026)
    h.beam_ends(b, '#5f3f28', n=13, size=0.022, low=0.040, span=(0.20, 0.80))
    x0, x1, y, tall, z = -0.44, 0.10, 0.150, 0.285, h.deck(0.5)
    dark, pale = '#8a3f2b', '#d6c29a'
    for q in (1, -1):
        cells(b, 'root', banded((x0, q * y, z), (x1 - x0, 0, 0), (0, 0, tall * 0.30), [(OCHRE, 4), ('#4f6a56', 1)], (0, q, 0)))
        cells(b, 'root', chequered((x0, q * y, z + tall * 0.30), (x1 - x0, 0, 0), (0, 0, tall * 0.54), 9, 3, (0, q, 0), dark, pale))
        cells(b, 'root', banded((x0, q * y, z + tall * 0.84), (x1 - x0, 0, 0), (0, 0, tall * 0.16), [('#4f6a56', 1), (OCHRE, 2)], (0, q, 0)))
    for x, q in ((x0, -1), (x1, 1)):
        cells(b, 'root', [(pale, [(x, -y, z), (x, y, z), (x, y, z + tall), (x, -y, z + tall)], (q, 0, 0))])
    cells(b, 'root', [(RED, [(x1 + 0.003, yy, zz) for yy, zz in ((-0.052, z + 0.006), (0.052, z + 0.006), (0.052, z + 0.215), (-0.052, z + 0.215))], (1, 0, 0))])
    roof = z + tall
    for k in range(5):
        a, c = x0 - 0.018 + (x1 - x0 + 0.036) * k / 5, x0 - 0.018 + (x1 - x0 + 0.036) * (k + 1) / 5
        cells(b, 'root', [('#cdb98c' if k % 2 else '#c2ad7f', [(a, -y - 0.012, roof + 0.006), (c, -y - 0.012, roof + 0.006), (c, y + 0.012, roof + 0.006), (a, y + 0.012, roof + 0.006)], (0, 0, 1))])
    for x0_, x1_ in ((0.86, 1.10), (-1.16, -0.98)):
        stand_(b, h, x0_, x1_, 0.115, h.deck(h.s((x0_ + x1_) / 2)) + 0.012, 0.150, RED, '#c79f4e')
    for name, (x, yy, top) in POSTS_8.items():                      # two steering oars, each on its post at the side
        q = 1 if yy > 0 else -1
        rod(b, 'root', (x, yy, h.deck(h.s(x))), (x, yy, top + 0.012), 0.014, RED, sides=5)
        a, c = np.array([x + 0.20, yy - q * 0.02, top + 0.115]), np.array([-1.62, yy + q * 0.12, -0.05])
        way = c - a
        b.tube(name, [a, a + way * 0.72], 0.0135, part='#a9774a', sides=5, tip=False, closed=True)
        b.tube(name, [a + way * t for t in (0.70, 0.78, 0.93, 1.02)], [0.0135, 0.050, 0.054, 0.026], part='#a9774a', sides=4, tip=False, closed=True, flat=((0, 1, 0), 0.24))
        rod(b, name, a + way * 0.05, a + way * 0.05 + (0.02, -q * 0.03, -0.22), 0.0072, '#a9774a')
    for o in SHIP_8_OARS:
        o.make(b, '#a07850', '#b08a5e')
    benches(b, SHIP_8_OARS, h)
    crew(b, h, SHIP_8_OARS, [('helm', -1.04, 0.0)], 0.98, roof=[(-0.10, 0.03, roof + 0.006)], cargo=[(0.42, 0.0), (0.70, 0.0)])


SHIP_8_ROWS = Rows('rigging-ship-m8', 6, 0.662, 0.110)


@body(SHIP_8_ROWS.rig, 'ship-m8-sail', near=1100, far=300, kind='load', mirror=False)
def ship_8_sail(b):
    """Two yards of two poles each, much longer than the sail is high; a fan of ropes from the head of the mast carries the lower one."""
    h, foot, top, half = SHIP_8, 0.20, 1.52, 1.06
    rod(b, 'root', (foot, 0, h.deck(h.s(foot))), (foot, 0, top), 0.0165, '#a07a4c', 0.0105, sides=6)
    yard, boom = 1.24, 0.50
    bent = lambda y, zz, up: (foot + 0.026, y, zz + up * (abs(y) / half) ** 2.0)
    ys = np.linspace(-half, half, 9)
    b.tube('yard', [bent(y, yard, 0.050) for y in ys], [0.006, *([0.0095] * 7), 0.006], part=WOOD, sides=5, tip=False, closed=True)
    b.tube('root', [bent(y, boom, 0.110) for y in ys], [0.006, *([0.0095] * 7), 0.006], part=WOOD, sides=5, tip=False, closed=True)
    rows = []
    for i in range(6):
        t = i / 5
        row = []
        for y in np.linspace(-half * 0.965, half * 0.965, 13):
            q = y / half
            full = (1 - abs(q) ** 2.6) * (0.25 + 0.75 * math.sin(math.pi * min(1.0, 0.10 + t * 0.92)))
            zz = (yard + 0.050 * q * q - 0.008) * (1 - t) + (boom + 0.110 * q * q + 0.010) * t
            row.append((foot + 0.040 + 0.110 * full, y, zz))
        rows.append(row)
    rows = np.array(rows)
    for j in range(12):
        b.sheet(SHIP_8_ROWS.names, rows[:, j:j + 2], LINEN if j % 2 else SEAM, wind=[0.35 * math.sin(math.pi * min(1.0, 0.1 + i / 5)) for i in range(6)])
    for q in (1, -1):
        for y in (0.18, 0.38, 0.58, 0.78, 0.98):
            rope(b, 'root', (foot, 0, top - 0.015), bent(q * y, boom, 0.110), ROPE, r=0.0026, far=y in (0.38, 0.78))
        SHIP_8_ROWS.brace(b, bent(q * half * 0.98, yard, 0.050), (-0.74, q * 0.24, 0.17))
    stays(b, (foot, 0, top), [(1.16, 0.0, 0.27), (-1.00, 0.0, 0.30)])


@body(RIGGING, 'ship-m8-down', near=460, far=150, kind='load', mirror=False)
def ship_8_down(b):
    """The mast is taken down too; mast, yards and sail lie along the house."""
    z = SHIP_8.deck(0.5) + 0.285 + 0.022
    rod(b, 'root', (0.76, -0.040, z - 0.03), (-0.66, -0.040, z + 0.010), 0.0165, '#a07a4c', 0.0105, sides=6)
    rolled(b, 'root', (0.86, 0.050, z + 0.004), (-0.88, 0.056, z + 0.026), 0.034, LINEN, ROPE, ties=9)
    for x in (0.60, -0.70):
        rod(b, 'root', (x, 0.0, SHIP_8.deck(SHIP_8.s(x))), (x, 0.0, z - 0.012), 0.012, RED)


# ---------------------------------------------------------------- how they are painted
#        the hull; the rail and the beams; the boards; what lies between them

def coat(name, share, missions, hull, rail, boards, other):
    return dict(name=name, colours=[hull, rail, boards, other], pied=0, common=share, missions=missions)


COATS = {
    'skiff': [coat('yellow', 0.6, [2, 3, 4, 5, 6, 7], '#a5966a', '#5f5036', '#857650', '#bfb286'),
              coat('greenish', 0.4, [2, 3, 4, 5, 6, 7], '#8d8f5c', '#5f5236', '#71754a', '#aba672'),
              coat('green', 1.0, [8], '#7f8a55', '#c9bc92', '#677246', '#98a068')],
    'canoe': [coat('green over white', 0.7, [2], '#8ba083', '#d8d2be', '#a08a5e', '#8d7850'), coat('white', 0.3, [2], '#cfc9b4', '#94a68b', '#a08a5e', '#8d7850')],
    'crescent': [coat('green over white', 1.0, [2], '#84a07f', '#dad4c0', '#a48f63', '#907b54')],
    'boat': [coat('bare wood', 0.6, [3, 4, 5, 6], '#93714a', '#7a3d2a', '#b89c70', '#a68a60'), coat('yellow', 0.4, [3, 4, 5, 6], '#b38f49', '#7a3d2a', '#b89c70', '#a68a60')],
    'boat-m7': [coat('ochre', 1.0, [7], '#b9924a', '#86402c', '#d3c8b0', '#c9bda2')],
    'ship-m3': [coat('yellow', 0.5, [3], '#b99a55', '#cfc4a8', '#b89c70', '#a68a60'), coat('bare wood', 0.5, [3], '#93714a', '#6b4a30', '#b89c70', '#a68a60')],
    'ship': [coat('yellow', 0.6, [4, 5, 6], '#b99348', '#3f3024', '#b89c70', '#a68a60'), coat('red', 0.4, [4, 5, 6], '#8a4a33', '#3f3024', '#b89c70', '#a68a60')],
    'ship-m7': [coat('ochre', 1.0, [7], '#bb944a', '#86402c', '#d3c8b0', '#c9bda2')],
    'ship-m8': [coat('yellow', 0.6, [8], '#b8924a', '#7d3c28', '#b79a6c', '#a5885c'), coat('bare wood', 0.4, [8], '#93714a', '#6e472e', '#b79a6c', '#a5885c')],
    'boat-m8': [coat('yellow', 0.6, [8], '#b18c47', '#7d4a2e', '#b79a6c', '#a5885c'), coat('bare wood', 0.4, [8], '#8f6d47', '#6e472e', '#b79a6c', '#a5885c')],
}
