# SPDX-License-Identifier: GPL-3.0-or-later
"""Town: the headman's or mayor's house in its three ages, the meeting ground, and the houses where clerks,
judges, teachers, healers, guards and expedition men did their work."""
from nile import *

custom('town-ash', base='#8f877c', shade='#6d665d', light='#b0a89b', bump=0.6)
custom('town-ore', base='#a09c80', shade='#6d8b75', light='#c4b899', bump=0.9)      # malachite in grey rock
custom('town-slag', base='#3a3430', shade='#26211e', light='#544b44', bump=0.9)
custom('town-bone', base='#d9cdb4', shade='#b9a988', light='#e8dfcc', bump=0.1)
custom('town-potbrown', base='#8f5f45', shade='#6f4733', light='#a8775a', bump=0.3)
custom('town-meat', base='#8a3a30', shade='#6d2a23', light='#a4574a', bump=0.1, rough=0.45)
custom('town-honey', base='#b9812e', shade='#94631f', light='#d3a04c', bump=0.02, rough=0.3)
custom('town-blacktop', base='#5a3a2c', shade='#2b1f1a', light='#8c5038', bump=0.1, rough=0.5)

# Acts of the living town that the painted figures of the kit do not know yet, and what stands in for them.
PAINTED = {'talk': 'stand', 'lean': 'stand', 'teach': 'stand', 'watch': 'stand', 'squat': 'sit', 'tend': 'kneel', 'stir': 'kneel', 'pound': 'kneel',
           'count': 'write', 'head': 'carry', 'shoulder': 'carry', 'hands': 'reach', 'eat': 'sit', 'lift': 'bend', 'lead': 'walk', 'greet': 'up'}


def folk(x, y, act, face='e', **how):
    """Somebody doing something: the act of the living town, painted with the nearest pose on a modeller's sheet."""
    person(x, y, PAINTED.get(act, act) if stage.now.painted else act, face, **how)


# ---------------------------------------------------------------- parts of my own

def post8(x, y, h, r=0.03, m='woodup', rings=(), foot='limeplain', z=0.0):
    """A wooden column with eight sides on a wide flat round stone. `rings`: paint below its head, from the top down."""
    with core():
        lathe(x, y, [(r * 2.05, 0), (r * 2.1, 0.012), (r * 1.95, 0.024)], foot, z, n=18)
        lathe(x, y, [(r * 1.04, 0.02), (r, h * 0.3), (r * 0.9, h - 0.02)], m, z, n=8, smooth=False, turn=22.5)
        box(x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5, 0.03, 'wood', z=z + h - 0.028, bevel=0.004)
        for i, paint in enumerate(rings):
            lathe(x, y, [(r * 0.96, 0), (r * 0.98, 0.02)], paint, z + h - 0.056 - i * 0.023, n=8, smooth=False, turn=22.5)


def porch(x, y, w, d, h, n, r=0.03, m='mudplain', col='woodup', rings=(), spouts=0, inset=0.08, foot='limeplain'):
    """A flat roof along the south side of a house: beam and `n` columns in front, its north edge on the wall."""
    front = y + d - r * 2.2
    for i in range(n):
        post8(x + inset + (w - 2 * inset) * (i / (n - 1) if n > 1 else 0.5), front, h, r, col, rings, foot)
    with core():
        box(x + 0.01, front - r, w - 0.02, 2 * r, 0.045, 'wood', z=h - 0.002, bevel=0.006)
        box(x, y - 0.02, w, d + 0.02, 0.075, m, z=h + 0.04, bevel=0.016)
        box(x + 0.035, y + 0.0, w - 0.07, d - 0.035, 0.008, 'mudroof', z=h + 0.112, bevel=0)
        for i in range(max(4, round(w / 0.16))):      # ends of the cross poles
            k = max(4, round(w / 0.16))
            rod((x + w * (i + 0.5) / k, y + d - 0.03, h + 0.062), (x + w * (i + 0.5) / k, y + d + 0.026, h + 0.062), 0.011, 'wood', n=6)
        for i in range(spouts):                       # short spouts throw the rare rain clear of the wall
            sx = x + w * (i + 0.5) / spouts
            box(sx - 0.022, y + d - 0.03, 0.044, 0.115, 0.03, 'limeplain', z=h + 0.10, bevel=0.005)
            box(sx - 0.011, y + d - 0.03, 0.022, 0.117, 0.008, 'dark', z=h + 0.124, bevel=0)


def half_round(x, y, w, z, m='limeplain', deep=0.05):
    """A half-round stone over a doorway in a south wall whose face is at y; its foot at height z."""
    import math
    pts = [(w / 2 * math.cos(t * math.pi / 12), w / 2 * math.sin(t * math.pi / 12)) for t in range(13)]
    k = len(pts)
    v = [(x + a, y - 0.02, z + b) for a, b in pts] + [(x + a, y + deep - 0.02, z + b) for a, b in pts]
    mesh(v, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], m, 0.005, name='lintel')


def mat(x, y, w, d, turn=0.0, m='reed', z=0.0):
    """A mat lying on the ground, its middle at (x, y), a little askew."""
    with item():
        box(x - w / 2, y - d / 2, w, d, 0.008, m, z=z, turn=turn, bevel=0.002)


def roll_mat(x, y, z, w=0.3, turn=0.0):
    """A sleeping mat rolled up on the roof."""
    import math
    a = math.radians(turn)
    with item():
        rod((x, y, z + 0.022), (x + w * math.cos(a), y + w * math.sin(a), z + 0.022), 0.022, 'reedx', n=9)


def fuel(x, y, z=0.0, n=16, length=0.24, seed=0):
    """Brushwood and straw kept dry on a roof."""
    c = rng(f'fuel{x:.2f}{y:.2f}{seed}')
    with item():
        reeds([((x + c.uniform(-.02, .02), y + c.uniform(-.05, .05), z + 0.008 + 0.0022 * i), (x + length + c.uniform(-.05, .05), y + c.uniform(-.06, .06), z + 0.012 + 0.0022 * i)) for i in range(n)], 'bark', 0.007, f'fuel{x}')
        heap(x + length * 0.5, y + 0.1, 0.07, 0.035, 'thatch', z=z, seed=3)


def heap_of(x, y, r, n, m, size=0.012, seed=0, h=0.03):
    """A low scatter of small broken things: sealings, flakes, sherds."""
    import math
    c = rng(f'bits{x:.2f}{y:.2f}{seed}')
    with item():
        for i in range(n):
            a, q = c.uniform(0, math.tau), r * c.random() ** 0.7
            s = size * c.uniform(0.6, 1.5)
            box(x + q * math.cos(a) - s / 2, y + q * math.sin(a) * 0.8 - s / 2, s * c.uniform(1, 1.7), s, s * 0.4, m if isinstance(m, str) else c.choice(m),
                z=max(0, (1 - q / r) * h), turn=c.uniform(0, 180), tilt=c.uniform(-25, 25), bevel=0.002)


def roll_box(x, y, turn=0.0, z=0.0, size=1.0):
    """A small wooden box for rolls, its lid off beside it, two or three rolls in it."""
    w, d, h = 0.09 * size, 0.05 * size, 0.042 * size
    with item():
        box(x - w / 2, y - d / 2, w, d, h, 'wood', z=z, turn=turn, bevel=0.004)
        for i in (-1, 0, 1):
            rod((x - w * 0.36, y + i * 0.014 * size, z + h + 0.004), (x + w * 0.36, y + i * 0.014 * size, z + h + 0.004), 0.0075 * size, 'papyrus', n=7)


def kit_of_clerk(x, y, c, face=1):
    """What lies beside a clerk: water pot, palette, a whitened board, a bag."""
    with item():
        bowl(x + 0.075 * face, y + 0.02, 0.022, 'potpale')
        box(x - 0.012, y + 0.065, 0.06, 0.012, 0.006, 'wood', z=0.008, turn=c.uniform(-20, 20), bevel=0.001)
        box(x - 0.08 * face, y + 0.03, 0.05, 0.085, 0.008, 'white', z=0.008, turn=c.uniform(-25, 25), bevel=0.002)


def hatch(x, y, z, w=0.17, d=0.22):
    """Where the inner stair comes up through the roof: a dark opening with a low rim of mud on three sides."""
    with core():
        box(x, y, w, d, 0.006, 'dark', z=z + 0.001, bevel=0)
        for a in ((x - 0.035, y - 0.035, w + 0.07, 0.04), (x - 0.035, y - 0.035, 0.04, d + 0.04), (x + w - 0.005, y - 0.035, 0.04, d + 0.04)):
            box(*a, 0.05, 'mudplain', z=z, bevel=0.01)
        box(x + 0.01, y + d - 0.05, w - 0.02, 0.045, 0.008, 'mudroof', z=z + 0.002, bevel=0.002)


def fire_pit(fx, fy, c):
    """A shallow pit nearly a metre wide with ash and burnt bones in it; no ring of stones."""
    import math
    with paving():
        for r, z, m in ((0.21, 0.003, 'muddark'), (0.165, 0.006, 'charcoal'), (0.11, 0.009, 'town-ash')):
            prism([(fx + r * c.uniform(0.84, 1.14) * math.cos(t * math.tau / 15), fy + r * 0.92 * c.uniform(0.84, 1.14) * math.sin(t * math.tau / 15)) for t in range(15)], z, m, bevel=0)
    heap_of(fx + 0.04, fy, 0.18, 12, ('town-bone', 'town-bone', 'charcoal'), 0.013, h=0.012)
    with item():
        for a in (0.3, 1.3, 2.5):
            rod((fx - 0.09 * math.cos(a), fy - 0.09 * math.sin(a), 0.014), (fx + 0.1 * math.cos(a), fy + 0.1 * math.sin(a), 0.028), 0.012, 'charcoal')
        jar(fx + 0.16, fy + 0.13, 0.9, 'potblack')
    with working():
        ball(fx, fy, 0.024, 0.035, 'red', rz=0.02, n=8, rough=0.3)
    smoke(fx, fy, 0.06, 0.7)


def flat_reeds(feet, way, length, seed=0):
    """A fence that has gone over: its reeds lying side by side, pointing `way` degrees (0 east, 90 south)."""
    import math
    c = rng(f'flat{feet[0]}{seed}')
    out = []
    for x, y in feet:
        a, k = math.radians(way + c.gauss(0, 7)), length * c.uniform(0.7, 1.1)
        out.append(((x, y, 0.01), (x + k * math.cos(a), y + k * math.sin(a), 0.012 + c.uniform(0, 0.02))))
    reeds(out, 'thatch', 0.006, f'flat{feet[0]}')


def tree_pit(x, y, r=0.13, m='mudplain'):
    """A round pit edged with brick, black soil in it."""
    with paving():
        lathe(x, y, [(r, 0), (r, 0.03), (r - 0.028, 0.032), (r - 0.032, 0.006)], m, n=18, smooth=False)
        lathe(x, y, [(r - 0.03, 0.004), (r - 0.05, 0.012)], 'silt', n=16)


def patched(x, y, w, h, z=0.0):
    """Where a wall was mended with other bricks: a low lighter patch on a south wall whose face is at y."""
    box(x, y - 0.03, w, 0.036, h, 'mudplain', z=z, bevel=0.012)


# ---------------------------------------------------------------- the headman's or mayor's house

@model('townCentre', 3, 3, variants=1, uneven=0.7)
def town_centre():
    """Missions 6 to 8: a long low white house with a columned porch, tree pits in its court, bins and clerks at one side."""
    c = rng()
    W = 'plaster'
    # the outer wall, with its gate; the gate is first, for it is the main door
    walls(1.28, 2.6, 0.5, 0.26, 0.52, 'plasterwarm', parapet=0.05, door=(0.15, 0.2, 0.37), frame='limeplain')
    half_round(1.53, 2.86, 0.27, 0.41)
    low_wall(0.1, 0.1, 2.8, 0.085, 0.4, 'mudplain')
    low_wall(0.1, 0.17, 0.085, 2.62, 0.4, 'mudplain')
    low_wall(2.815, 0.17, 0.085, 2.62, 0.4, 'mudplain')
    low_wall(0.1, 2.775, 1.2, 0.085, 0.36, 'mudplain')
    low_wall(1.76, 2.775, 1.14, 0.085, 0.36, 'mudplain')
    # the house: two wings and the higher hall between them, lit from the top of its walls
    walls(0.26, 0.24, 0.78, 0.92, 0.47, W)
    walls(1.96, 0.2, 0.8, 0.96, 0.56, W)
    walls(0.98, 0.26, 1.04, 0.9, 0.80, W, parapet=0.06, windows=((0.2, 0.70), (0.44, 0.70), (0.70, 0.70)))
    hatch(2.4, 0.42, 0.56)
    porch(0.32, 1.16, 2.36, 0.36, 0.47, 4, 0.045, W, 'red', ('turquoise', 'white', 'yellow'), spouts=3, inset=0.16)
    fuel(0.4, 0.46, 0.475, 14)
    roll_mat(0.48, 0.92, 0.475, 0.34, 8)
    with item():
        jar(2.12, 0.84, 1.0, 'pot', z=0.565)
        jar(2.22, 0.9, 0.8, 'potpale', z=0.565)
        box(1.2, 0.5, 0.42, 0.26, 0.008, 'reed', z=0.805, turn=6, bevel=0.002)
    # the bins at the west side, where the grain is counted
    for x, y, r, h in ((0.41, 1.86, 0.165, 0.46), (0.40, 2.22, 0.175, 0.5), (0.39, 2.56, 0.14, 0.38)):
        silo(x, y, r, h, 'plasterwarm')
    # the doorkeeper's room faces the gate
    walls(2.24, 2.36, 0.56, 0.42, 0.36, 'mudplain', parapet=0.06)
    # sycamore figs, planted young; one pit waits for its tree
    for i, (x, y) in enumerate(((1.14, 2.22), (1.94, 2.12), (2.52, 2.14), (1.1, 2.6))):
        tree_pit(x, y)
        with fragile():
            if i < 3:
                tree(x, y, (0.55, 0.62, 0.42)[i], (0.22, 0.25, 0.16)[i], 'sycamore', seed=i + 2)
            else:
                tree(x, y, 0.24, 0.07, 'sycamore', seed=9, leaves=0.3)
    mat(0.74, 1.9, 0.17, 0.5, 4)
    with item():
        grain_heap(0.72, 2.38, 0.11, 0.075)
        basket(0.86, 2.48, full='grain')
        roll_box(0.9, 2.0, 80)
        sack(1.0, 2.66)
        sack(0.93, 2.7, 0.9)
        jars([(2.7, 1.72), (2.6, 1.7), (2.72, 1.82)], 'potpale', 1.1)
    with working():
        folk(1.52, 1.64, 'lean', 's', wear='long', hair='wig', holds='staff', who='noble')
        folk(0.74, 1.8, 'write', 'e', wear='long', hair='wig')
        folk(0.74, 2.04, 'write', 'e')
        folk(1.52, 2.28, 'head', 'n', holds='grain', phase=0.2)
        folk(1.94, 2.68, 'stand', 'w', holds='staff')


@model('townCentreEarly', 3, 3, variants=1, uneven=0.8)
def town_centre_early():
    """Missions 3 to 5: the white gate in a wall folded into niches, as at Nekhen; courts and thin-walled rooms behind."""
    W = 'plaster'
    T, F = 0.8, 2.56                                    # height of the wall, line of its face
    stage.door(1.5, F)
    for x0, x1 in ((0.12, 1.2), (1.8, 2.88)):
        block(x0, F - 0.24, x1 - x0, 0.2, T, W)
        n = 5
        step = (x1 - x0) / (n * 2 - 1)
        for i in range(n):                              # ribs in two steps: the folds of the wall
            box(x0 + step * 2 * i, F - 0.06, step, 0.06, T, W, bevel=0.008)
            if i < n - 1:
                box(x0 + step * (2 * i + 1), F - 0.05, step * 0.24, 0.026, T - 0.01, W, bevel=0.004)
                box(x0 + step * (2 * i + 1.76), F - 0.05, step * 0.24, 0.026, T - 0.01, W, bevel=0.004)
    for x in (1.1, 1.8):                                # the jambs run in beside the way
        block(x, F - 0.5, 0.1, 0.32, T, W)
    # the plainer walls away from the gate, with square buttresses
    block(0.12, 0.14, 0.2, F - 0.32, 0.66, W)
    block(2.68, 0.14, 0.2, F - 0.32, 0.66, W)
    block(0.3, 0.14, 2.4, 0.18, 0.66, W)
    for y in (0.4, 0.92, 1.44, 1.96):
        box(0.065, y, 0.08, 0.2, 0.62, W, bevel=0.01)
        box(2.855, y, 0.08, 0.2, 0.62, W, bevel=0.01)
    # the brick floor before the gate, and the slabs of a later repair
    with paving():
        prism([(0.8, F - 0.02), (2.22, F - 0.02), (2.27, F + 0.2), (2.2, F + 0.34), (1.7, F + 0.37), (1.2, F + 0.35), (0.84, F + 0.36), (0.76, F + 0.16)], 0.018, 'mudroof', bevel=0.006)
        c = rng()
        for i in range(8):
            box(1.2 + 0.15 * (i % 4) + c.uniform(-.01, .01), F + 0.04 + 0.13 * (i // 4), c.uniform(0.11, 0.145), c.uniform(0.09, 0.125), 0.026, 'limerough' if i % 3 else 'sandstone', turn=c.uniform(-7, 7), bevel=0.005)
    with fragile():
        rod((0.98, F + 0.06, 0), (0.98, F + 0.06, 1.75), 0.024, 'woodup', r2=0.015)
    # inside: a low niched platform on the line of the gate
    block(1.14, 0.98, 0.8, 0.72, 0.12, W)
    for i in range(5):
        box(1.16 + 0.16 * i, 1.69, 0.1, 0.03, 0.115, W, bevel=0.004)
    # small rooms with thin walls, built at different times
    walls(0.32, 0.32, 0.8, 0.44, 0.42, 'mudplain', parapet=0.06, thick=0.055, door=(0.3, 0.16, 0.33), beams=4)
    walls(1.12, 0.32, 0.52, 0.38, 0.36, 'mud', parapet=0.05, thick=0.055, door=(0.2, 0.15, 0.3))
    walls(2.12, 0.32, 0.56, 0.62, 0.44, 'mudplain', parapet=0.06, thick=0.055, door=(0.16, 0.16, 0.34), beams=3)
    low_wall(0.32, 1.3, 0.52, 0.05, 0.2, 'mudplain')
    low_wall(2.3, 1.42, 0.38, 0.05, 0.2, 'mudplain')
    for x, y, r, h in ((2.5, 1.2, 0.1, 0.24), (2.29, 1.18, 0.085, 0.2)):
        silo(x, y, r, h, 'mudplain')
    with item():
        hearth(0.52, 1.56, 0.06)
    fuel(0.42, 0.5, 0.42, 12)
    with item():
        for x, y in ((0.98, 1.14), (0.95, 1.34), (0.9, 1.5)):         # jars sunk in the floor to the neck
            lathe(x, y, [(0.052, 0), (0.05, 0.02), (0.036, 0.03), (0.034, 0.02)], 'pot', n=14)
            lathe(x, y, [(0.034, 0), (0.03, 0.006)], 'dark', 0.019, n=12)
        jars([(2.55, 1.62), (2.45, 1.68), (2.58, 1.75)])
        basket(2.2, 1.62, full='grain')
    mat(2.1, 1.86, 0.16, 0.4, 5)
    with working():
        folk(1.52, 1.4, 'lean', 's', wear='long', hair='wig', holds='staff', who='noble', z=0.12)
        folk(2.1, 1.78, 'write', 'w', wear='long')
        folk(1.5, 2.1, 'head', 'n', holds='basket', phase=0.2)
        folk(1.98, 2.74, 'stand', 's', holds='staff', who='guard')


@model('townCentrePosts', 3, 3, variants=1, site=False)
def town_centre_posts():
    """Mission 2: one end of an oval court with a floor of beaten mud, a fence of logs and four enormous posts, as at Nekhen."""
    import math
    c = rng()
    cx, cy, rx, ry = 1.5, 1.62, 1.3, 1.24
    with paving():
        v = [(cx + (rx - 0.06) * math.cos(t * math.tau / 40), min(2.62, cy + (ry - 0.06) * math.sin(t * math.tau / 40))) for t in range(40)]
        prism(v, 0.012, 'mudroof', bevel=0.004)
    stage.door(1.5, 2.6)
    # the log fence round the curve, open in the south between the great posts
    logs_ = []
    for i in range(120):
        t = math.radians(118 + (360 - 56) * i / 119)
        x, y = cx + rx * math.cos(t), cy + ry * math.sin(t)
        if y > 2.62:
            continue
        logs_.append((x, y))
    for x, y in logs_:
        h = c.uniform(0.32, 0.42)
        if state() == 'hurt' and (x > 2.3 and y > 1.2 or c.random() < 0.12):        # washed out of its hole
            a = math.atan2(cy - y, cx - x) + c.uniform(-0.6, 0.6)          # they fall inwards
            rod((x, y, 0.024), (x + h * math.cos(a), y + h * math.sin(a), 0.024 + c.uniform(0, 0.03)), 0.021, 'barkpale', n=7)
            continue
        rod((x, y, 0), (x + c.uniform(-.008, .008), y + c.uniform(-.008, .008), h), c.uniform(0.018, 0.026), 'barkpale' if c.random() < 0.7 else 'woodup', n=7)
    # the four posts of the gate, with smaller ones behind
    for x, y, h, r in ((0.98, 2.5, 1.5, 0.075), (1.3, 2.62, 1.62, 0.085), (1.74, 2.62, 1.56, 0.085), (2.06, 2.5, 1.46, 0.075)):
        cylinder(x, y, r * 1.5, 0.03, 'clay')
        with core():
            rod((x, y, 0), (x + c.uniform(-.03, .03), y, h), r, 'trunk', r2=r * 0.74, n=14)
            cylinder(x, y, r * 0.7, 0.006, 'woodpale', z=h - 0.004)
    for x in (1.02, 1.36, 1.68, 2.02):
        rod((x, 2.28, 0), (x, 2.28, 0.72), 0.03, 'trunk', n=9)
    fire_pit(1.5, 1.42, c)
    with item():
        for x, y in ((2.32, 1.0), (2.42, 1.12), (2.26, 1.16), (2.46, 0.98)):
            lathe(x, y, [(0.02, 0), (0.05, 0.05), (0.055, 0.11), (0.035, 0.15), (0.042, 0.165), (0.03, 0.16)], 'town-blacktop', n=16)
        lathe(0.62, 1.1, [(0.11, 0), (0.1, 0.09), (0.055, 0.19), (0.045, 0.19)], 'mudplain', n=18)
        lathe(0.86, 0.98, [(0.095, 0), (0.09, 0.08), (0.05, 0.17), (0.04, 0.17)], 'mudplain', n=18)
        basket(0.66, 1.34, full='grain')
    for x, y, t in ((1.02, 1.5, 20), (1.98, 1.44, -14), (1.56, 0.94, 4)):
        mat(x, y, 0.36, 0.2, t)
    with working():
        folk(1.56, 0.96, 'lean', 's', holds='staff', who='early-elder')
        folk(1.04, 1.5, 'squat', 'e', wear='loin', who='early-man')
        folk(1.98, 1.44, 'talk', 'w', wear='loin', who='early-man')
        folk(1.52, 2.0, 'head', 'n', holds='basket', woman=True, phase=0.2, who='early-woman')


# ---------------------------------------------------------------- the first village

@model('meetingGround', 3, 3, variants=1, site=False)
def meeting_ground():
    """Mission 1: no building; mats round a pit of ash behind a windbreak of stakes and reeds, store pits, one mud bin."""
    import math
    c = rng()
    if state() == 'hurt':                       # the water has laid half of it flat
        fence([(0.3, 0.52), (1.05, 0.40)], 0.36, step=0.19, post=0.014)
        flat_reeds([(1.1 + 0.0125 * i, 0.42 - 0.02 * (i / 60)) for i in range(62)], 80, 0.36)
        flat_reeds([(0.22, 0.7 + 0.0125 * i) for i in range(34)], 20, 0.28)
    else:
        fence([(0.3, 0.52), (1.05, 0.40), (1.96, 0.36)], 0.36, step=0.19, post=0.014)
        fence([(0.24, 0.62), (0.2, 1.2)], 0.3, step=0.2, post=0.013)
    # the fireplace: a shallow pit nearly a metre wide, black, grey in the middle, with burnt bones
    fx, fy = 1.42, 1.62
    fire_pit(fx, fy, c)
    # mats round it, where people sit; nobody's place is higher than another's
    for i, (a, q) in enumerate(((18, 0.57), (72, 0.52), (90, 0.70), (128, 0.6), (190, 0.6))):
        t = math.radians(a)
        mat(fx + q * math.cos(t), fy + q * 0.92 * math.sin(t), (0.24, 0.3, 0.22, 0.4, 0.3)[i], (0.2, 0.18, 0.17, 0.22, 0.2)[i], a + 90 + c.uniform(-15, 15), 'reed' if i % 3 else 'thatch')
    # a shade: thin poles, mats laid over
    with fragile():
        for x, y, h in ((2.0, 0.72, 0.42), (2.62, 0.66, 0.45), (2.04, 1.2, 0.36), (2.68, 1.18, 0.38), (2.34, 0.7, 0.43)):
            rod((x, y, 0), (x + c.uniform(-.02, .02), y, h + 0.04), 0.0125, 'bark')
        for y, h in ((0.69, 0.43), (1.19, 0.37)):
            rod((1.94, y, h), (2.76, y - 0.02, h + 0.02), 0.011, 'bark')
        reed_roof(1.92, 0.64, 0.82, 0.62, 0.445, slope=0.06, ragged=0.05)
    # store pits, one open, one closed with a mat and earth, one lined with a coiled basket
    for x, y, r, kind in ((2.5, 1.86, 0.1, 'basket'), (2.72, 2.12, 0.085, 'mudplain'), (2.36, 2.2, 0.095, 'clay')):
        with paving():
            lathe(x, y, [(r + 0.03, 0), (r + 0.012, 0.018), (r, 0.018), (r * 0.94, 0.004)], kind, n=20)
            lathe(x, y, [(r * 0.95, 0), (r * 0.9, 0.006)], 'dark', n=18)
    with item():
        box(2.28, 2.13, 0.17, 0.15, 0.01, 'reed', z=0.018, turn=12, bevel=0.002)
        ball(2.36, 2.2, 0.03, 0.03, 'rock', rz=0.02, n=8, rough=0.2)
    # the mud bin with its stone lid, pots in the sand, the grinding stone, fish bones
    with core():
        lathe(0.56, 0.86, [(0.112, 0), (0.108, 0.04), (0.085, 0.12), (0.055, 0.195), (0.045, 0.197)], 'mudplain', n=22)
        box(0.495, 0.8, 0.13, 0.12, 0.018, 'rock', z=0.195, turn=14, bevel=0.006)
    with item():
        for x, y, s, m in ((0.84, 0.72, 1.0, 'town-potbrown'), (0.95, 0.78, 0.8, 'clay'), (0.42, 1.14, 0.95, 'town-potbrown')):
            lathe(x, y, [(0.03 * s, 0), (0.056 * s, 0.035 * s), (0.06 * s, 0.075 * s), (0.045 * s, 0.11 * s), (0.036 * s, 0.108 * s)], m, n=16)
        lathe(1.12, 0.74, [(0.02, 0), (0.05, 0.03), (0.058, 0.05), (0.05, 0.048)], 'town-potbrown', n=16)
        quern(0.62, 2.18)
        rod((1.34, 0.66, 0.026), (1.68, 0.6, 0.026), 0.026, 'reedx', n=9)          # a mat rolled up
        reed_bundle(0.42, 1.62, 0.42, 0.035, 'reed', 74)
        reed_bundle(0.5, 1.66, 0.38, 0.03, 'thatch', 82)
    heap_of(0.86, 2.42, 0.14, 14, 'town-bone', 0.011, seed=2, h=0.01)
    with working():
        folk(fx - 0.02, fy - 0.56, 'talk', 's', wear='loin', who='early-elder')
        folk(fx + 0.55, fy + 0.18, 'squat', 'w', wear='loin', who='early-man')
        folk(fx - 0.59, fy - 0.1, 'eat', 'e', woman=True, who='early-woman')
        folk(fx - 0.36, fy + 0.46, 'squat', 310, wear='loin', who='early-man')
        folk(fx + 0.14, fy + 0.5, 'eat', 'n', wear='loin', size=0.7, who='early-boy')


# ---------------------------------------------------------------- clerks

@model('scribes', 2, 2, variants=2)
def scribes():
    """An office: a hall open to its court through a porch on thin columns; a row of clerks on one long mat."""
    c = rng()
    v = variant()
    if v == 0:
        low_wall(0.1, 1.82, 0.78, 0.075, 0.25, 'mud')
        low_wall(1.26, 1.82, 0.64, 0.075, 0.25, 'mud')
        stage.door(1.07, 1.86)
        low_wall(0.1, 0.9, 0.075, 0.96, 0.25, 'mud')
        low_wall(1.825, 0.9, 0.075, 0.96, 0.25, 'mud')
        walls(0.1, 0.12, 1.32, 0.66, 0.58, 'mud', windows=())
        walls(1.4, 0.12, 0.5, 0.86, 0.46, 'mudplain', door=(0.14, 0.18, 0.35), beams=3)
        porch(0.16, 0.76, 1.24, 0.3, 0.44, 3, 0.026, 'mudplain')
        hatch(0.52, 0.32, 0.58)
        rows = [(0.42 + 0.26 * i, 1.3) for i in range(4)]
        mat(0.82, 1.29, 1.08, 0.2, -1.5)
        door, heapat, seal = (1.63, 1.16), (1.72, 1.32), (1.52, 1.2)
        fuel(1.52, 0.3, 0.465, 10, 0.2)
    else:
        walls(0.1, 0.12, 0.72, 1.4, 0.52, 'mud')
        walls(0.8, 0.12, 1.1, 0.56, 0.6, 'mudplain')
        low_wall(1.825, 0.62, 0.075, 1.26, 0.27, 'mud')
        low_wall(1.36, 1.815, 0.5, 0.075, 0.27, 'mud')
        low_wall(0.1, 1.48, 0.075, 0.4, 0.27, 'mud')
        low_wall(0.1, 1.815, 0.84, 0.075, 0.27, 'mud')
        stage.door(1.15, 1.85)
        porch(0.84, 0.66, 0.98, 0.28, 0.44, 2, 0.028, 'mudplain')
        stair(0.2, 1.52, 0.17, 0.52, 0.5, 'mud', 7, 'w')
        rows = [(1.0 + 0.27 * i, 1.2 + 0.02 * i) for i in range(3)]
        mat(1.28, 1.21, 0.86, 0.2, 3)
        door, heapat, seal = (0.9, 1.6), (1.66, 1.5), (1.62, 1.62)
        roll_mat(0.3, 0.44, 0.525, 0.3, 14)
        with item():
            jar(0.62, 1.2, 0.9, z=0.525)
            jar(0.52, 1.3, 0.8, z=0.525)
    for i, (x, y) in enumerate(rows):
        kit_of_clerk(x, y, c, 1 if i % 2 else -1)
    roll_box(rows[0][0] - 0.02, rows[0][1] - 0.15, 8)
    roll_box(rows[-1][0] + 0.02, rows[-1][1] - 0.14, -12, size=1.15)
    # the day's opened bags, and the clay sealings knocked off them
    with item():
        for k in range(4):
            sack(heapat[0] + c.uniform(-.09, .06), heapat[1] + c.uniform(-.07, .07), c.uniform(0.65, 0.95), c.choice(('linen', 'hide')), turn=c.uniform(0, 90))
        rope_coil(heapat[0] - 0.24, heapat[1] + 0.12, 0.055, 4)
        scroll_jar(rows[0][0] - 0.2, rows[0][1] - 0.14, 0.85)
    heap_of(seal[0], seal[1] + 0.1, 0.11, 34, ('clay', 'muddark', 'clay'), 0.0115)
    with working():
        for x, y in rows[:3]:
            folk(x, y - 0.03, 'write', 's', wear='long' if x == rows[0][0] else 'kilt', who='official' if x == rows[0][0] else 'man')
        folk(rows[1][0] + 0.03, rows[1][1] + 0.34, 'talk', 'n', wear='loin')


# ---------------------------------------------------------------- the school

def flakes(x, y, n, r, seed=0, size=0.03, h=0.0):
    """Flakes of white limestone and sherds that boys have written on."""
    heap_of(x, y, r, n, ('limeplain', 'white', 'limeplain', 'potpale'), size, seed, h)


@model('school', 3, 2, variants=2)
def school():
    """No school house was ever found: a yard in the shade beside an office, loose rows of boys on the ground."""
    c = rng()
    v = variant()
    if v == 0:      # the shade of the office falls over the yard, and that is where they sit
        low_wall(0.86, 0.12, 2.02, 0.075, 0.27, 'mud')
        low_wall(2.81, 0.18, 0.075, 1.2, 0.27, 'mud')
        walls(0.1, 0.12, 0.8, 0.98, 0.62, 'mud')
        walls(0.1, 1.06, 0.72, 0.62, 0.48, 'mudplain', door=(0.28, 0.18, 0.35), beams=4)
        stair(0.92, 0.2, 0.15, 0.5, 0.6, 'mud', 8)
        fuel(0.2, 0.36, 0.625, 12)
        seats = [(1.32, 0.78), (1.62, 0.72), (1.94, 0.8), (1.24, 1.12), (1.56, 1.1), (1.86, 1.16), (1.4, 1.44), (1.74, 1.46)]
        tx, ty, tr = 2.42, 0.66, 0.44
        teacher, face = (2.34, 1.12), 'w'
        dump, water, blank = (2.68, 1.62), (2.66, 0.94), (2.14, 1.42)
    else:           # a tree somebody spared shades the yard behind a store
        low_wall(0.1, 1.0, 0.075, 0.86, 0.24, 'mud')
        low_wall(0.1, 1.82, 1.0, 0.075, 0.24, 'mud')
        walls(0.1, 0.1, 1.34, 0.6, 0.5, 'mud', door=(0.86, 0.19, 0.35), beams=6)
        walls(1.42, 0.1, 0.84, 0.74, 0.6, 'mudplain', windows=((0.18, 0.46), (0.5, 0.46)))
        low_wall(2.24, 0.1, 0.66, 0.075, 0.24, 'mud')
        low_wall(2.82, 0.16, 0.075, 1.0, 0.24, 'mud')
        roll_mat(0.3, 0.36, 0.505, 0.34, -6)
        seats = [(1.2, 1.12), (1.5, 1.06), (1.82, 1.12), (1.12, 1.42), (1.46, 1.4), (1.8, 1.46), (1.32, 1.7), (1.66, 1.72)]
        tx, ty, tr = 0.6, 1.3, 0.46
        teacher, face = (2.24, 1.34), 'w'
        dump, water, blank = (2.55, 1.02), (2.6, 0.5), (2.14, 1.62)
    with fragile():
        tree(tx, ty, 0.98, tr, 'persea' if v else 'sycamore', seed=4)
    mat(seats[0][0] + 0.17, seats[0][1] - 0.01, 0.62, 0.2, 3)
    mat(seats[3][0] + 0.18, seats[3][1] + 0.01, 0.6, 0.19, -4, 'thatch')
    for i, (x, y) in enumerate(seats):
        with item():                    # what each is writing on
            if i % 3 == 0:
                box(x + 0.055, y + 0.03, 0.05, 0.022, 0.008, 'white', z=0.008, turn=c.uniform(-40, 40), bevel=0.001)
            else:
                box(x + 0.05, y + 0.02, 0.036, 0.03, 0.008, c.choice(('limeplain', 'white', 'potpale')), z=0.008, turn=c.uniform(0, 90), bevel=0.003)
        flakes(x + 0.02, y + 0.07, 2, 0.05, i, 0.02)
    flakes(*dump, 60, 0.17, 5, 0.032, 0.06)
    flakes(dump[0] - 0.12, dump[1] + 0.06, 16, 0.2, 6, 0.026)
    with item():
        basket(*blank, 0.07, 0.07)
        for i in range(6):
            box(blank[0] - 0.045 + c.uniform(0, .06), blank[1] - 0.045 + c.uniform(0, .06), 0.035, 0.03, 0.008, 'white', z=0.066 + 0.006 * i, turn=c.uniform(0, 90), tilt=c.uniform(-15, 15), bevel=0.002)
        jar(*water, 1.5, 'potpale')
        bowl(water[0] - 0.1, water[1] + 0.05, 0.03)
        box(teacher[0] + 0.05, teacher[1] - 0.05, 0.1, 0.1, 0.055, 'wood', bevel=0.012)       # his low stool
        bowl(teacher[0] - 0.02, teacher[1] + 0.13, 0.02, 'red')                                # red ink
        box(teacher[0] - 0.09, teacher[1] + 0.12, 0.045, 0.09, 0.008, 'white', turn=14, bevel=0.002)
    with working():
        folk(teacher[0] - 0.04, teacher[1], 'teach', face, wear='long', hair='wig')
        for i, (x, y) in enumerate(seats[:6]):
            folk(x, y, 'write', c.uniform(-12, 12), size=0.62 + 0.06 * (i % 3), wear='loin', hair='none', holds='board', who='boy')


# ---------------------------------------------------------------- the law court

@model('court', 2, 2, variants=2)
def law_court():
    """No court house: a gateway in a mud-brick wall. The council sits under its porch, the parties stand before it."""
    c = rng()
    v = variant()
    x0 = 0.42 if v == 0 else 0.16               # the gate is not in the middle
    w = 1.16 if v == 0 else 0.98
    n = 4 if v == 0 else 2
    # two thick jambs with the way through between them, open to the sky; the wall runs on to both sides
    gap = 0.34
    j = (w - gap) / 2
    for x, h in ((x0, 0.74), (x0 + w - j, 0.71 if v == 0 else 0.76)):
        block(x, 0.12, j, 0.54, h, 'mudplain', lean=0.02, bevel=0.018)
        with core():
            box(x + 0.055, 0.175, j - 0.11, 0.42, 0.008, 'mudroof', z=h, bevel=0)
            for q in ((x + 0.02, 0.14, j - 0.04, 0.05), (x + 0.02, 0.59, j - 0.04, 0.05), (x + 0.02, 0.14, 0.05, 0.5), (x + j - 0.07, 0.14, 0.05, 0.5)):
                box(*q, 0.05, 'mudplain', z=h - 0.004, bevel=0.012)
    with core():                                # the lintel: three logs, and the leaf of the gate thrown back against the jamb
        for k in range(3):
            rod((x0 + j - 0.07, 0.56 + 0.045 * k, 0.6), (x0 + j + gap + 0.07, 0.565 + 0.045 * k, 0.61), 0.026, 'trunk', n=9)
        box(x0 + j + gap - 0.03, 0.2, 0.022, 0.3, 0.52, 'woodup', bevel=0.004)
    block(0.04, 0.3, x0 - 0.02, 0.17, 0.46, 'mud')
    block(x0 + w - 0.02, 0.28, 1.98 - x0 - w, 0.17, 0.5, 'mud')
    if v:
        walls(1.28, 0.42, 0.62, 0.6, 0.42, 'mud', parapet=0.06, door=(0.12, 0.17, 0.33))
        hatch(1.5, 0.6, 0.42)
    else:
        low_wall(1.8, 0.44, 0.12, 0.62, 0.34, 'mud')
        patched(0.1, 0.47, 0.2, 0.2)
    porch(x0 - 0.04, 0.655, w + 0.08, 0.32, 0.44, n, 0.028, 'mudplain')
    # three stools for the judges, in front of them a mat with the rolls of the case
    mid = x0 + w / 2
    judges = [(mid - 0.27, 1.02), (mid, 1.0), (mid + 0.26, 1.03)]
    mat(mid, 1.0, 0.82, 0.2, 1)
    mat(mid + 0.02, 1.27, 0.34, 0.16, -4, 'thatch')
    with item():
        for x, y in judges:
            for dx in (-0.034, 0.034):
                box(x + dx - 0.009, y - 0.045, 0.018, 0.09, 0.05, 'wood', bevel=0.003)
            box(x - 0.055, y - 0.05, 0.11, 0.1, 0.016, 'hide' if x == mid else 'reed', z=0.05, bevel=0.006)
        for i, (dx, t) in enumerate(((-0.1, 0.03), (-0.02, -0.02), (0.05, 0.03), (0.09, -0.01))):
            rod((mid + dx, 1.22 + t, 0.018), (mid + dx + 0.012 * (i - 1), 1.31 + t, 0.018), 0.0085, 'papyrus', n=8)
    # the clerk's place at one side; the waiting sit along the wall
    cx, cy = (mid - 0.56, 1.24) if v == 0 else (mid + 0.56, 1.28)
    mat(cx, cy, 0.22, 0.2, 10)
    kit_of_clerk(cx, cy + 0.02, c)
    roll_box(cx + (-0.02), cy - 0.15, 14)
    wx = 1.66 if v == 0 else 1.74
    mat(wx, 0.80 if v == 0 else 1.2, 0.18, 0.34, 4)
    with item():
        jar(wx + (0.1 if v == 0 else 0.04), 1.14 if v == 0 else 1.46, 1.3, 'potpale')
        bowl(wx, 1.2 if v == 0 else 1.5, 0.028)
    with working():
        folk(cx, cy, 'write', 'e' if v == 0 else 'w')
        folk(mid + (0.56 if v == 0 else -0.5), 1.38, 'watch', 'w' if v == 0 else 'e', holds='staff', who='guard')
        for i, (x, y) in enumerate(judges):
            folk(x, y + 0.02, 'stool', 's', wear='long', hair='wig' if i == 1 else 'short', who='elder' if i != 1 else 'official')
        folk(mid - 0.2, 1.62, 'talk', 'n', wear='kilt')
        folk(mid + 0.24, 1.6, 'talk', 'n', woman=True)


# ---------------------------------------------------------------- the healer

def sickbed(x, y, c):
    """The surgical book's own remedy for a wounded head: the patient sits upright between two supports of brick under his arms."""
    mat(x, y + 0.02, 0.3, 0.26, 3)
    with item():
        for q in (-1, 1):
            for k in range(3):
                box(x + q * 0.092 - 0.032, y - 0.05, 0.064, 0.105, 0.032, 'mudplain', z=0.033 * k, turn=c.uniform(-5, 5), bevel=0.006)


def remedies(x, y, c, turn=0.0):
    """The healer's mat: folded linen, rolls of bandage, splints, honey, grease, a piece of fresh meat, a willow branch."""
    mat(x, y, 0.5, 0.28, turn)
    with item():
        for i in range(3):
            box(x - 0.23, y - 0.11, 0.1, 0.075, 0.016, 'white', z=0.008 + 0.016 * i, turn=c.uniform(-6, 6), bevel=0.005)
        for i, (dx, dy) in enumerate(((-0.07, -0.08), (-0.04, -0.05), (-0.075, -0.035), (-0.02, -0.088))):
            rod((x + dx, y + dy, 0.02), (x + dx + 0.028, y + dy + 0.006, 0.02), 0.0125, 'white', n=10)
        for i in range(3):              # three splints wrapped in linen
            rod((x + 0.03, y - 0.1 + 0.022 * i, 0.016), (x + 0.2, y - 0.105 + 0.022 * i, 0.016), 0.0072, 'linen', n=6)
        bowl(x - 0.18, y + 0.06, 0.032, 'potpale', 0.006, 'town-honey')
        bowl(x - 0.1, y + 0.075, 0.028, 'pot', 0.006, 'white')
        lathe(x - 0.02, y + 0.07, [(0.034, 0), (0.038, 0.01), (0.03, 0.012)], 'pot', 0.008, n=16)
        ball(x - 0.02, y + 0.07, 0.026, 0.022, 'town-meat', ry=0.016, rz=0.01, n=10, rough=0.12)
        tall = ((0.07, 0.06, 0.55, 'potpale'), (0.115, 0.075, 0.5, 'potblack'), (0.155, 0.055, 0.6, 'limeplain'))
        for dx, dy, s, m in tall:
            jar(x + dx, y + dy, s, m, 0.006, 'linen')
    with fragile():
        climber([(x + 0.2, y - 0.02, 0.02), (x + 0.3, y + 0.05, 0.025), (x + 0.4, y + 0.1, 0.02)], 'willow', 0.03, 3)


@model('physician', 2, 2, variants=2)
def physician():
    """An ordinary house of mud brick; what goes on in its court tells whose it is."""
    c = rng()
    v = variant()
    with mirrored(v == 1):
        if v == 0:
            stage.door(1.16, 1.85)
            walls(0.12, 0.14, 0.92, 0.72, 0.52, 'mud', windows=((0.2, 0.36), (0.42, 0.36)), beams=5)
            walls(0.12, 0.82, 0.56, 0.72, 0.44, 'mudplain', door=(0.18, 0.17, 0.34), parapet=0.07)
            stair(1.06, 0.2, 0.15, 0.56, 0.5, 'mud', 7)
            low_wall(1.18, 0.14, 0.74, 0.07, 0.24, 'mud')
            low_wall(1.85, 0.2, 0.07, 1.62, 0.24, 'mud')
            low_wall(1.36, 1.8, 0.52, 0.07, 0.24, 'mud')
            low_wall(0.12, 1.5, 0.07, 0.3, 0.24, 'mud')
            low_wall(0.12, 1.8, 0.84, 0.07, 0.24, 'mud')
            fuel(0.24, 0.34, 0.525, 14)
            with item():
                jar(0.82, 0.36, 0.9, z=0.525)
            with fragile():
                pole_shade(1.34, 0.42, 0.44, 0.4, 0.38, slope=0.05)
            sickbed(0.98, 1.12, c)
            with item():
                jars([(1.44, 0.6), (1.55, 0.56), (1.68, 0.62)], 'potpale', 1.15)
            remedies(1.45, 1.13, c, 4)
            hx, hy, mx, my, fx, fy = 1.7, 1.52, 1.44, 1.52, 0.76, 1.66
            nurse, patient, foot = (1.13, 1.02), (0.98, 1.12), (0.52, 1.68)
        else:
            stage.door(1.02, 1.85)
            walls(0.12, 0.14, 1.76, 0.6, 0.5, 'mud', door=(1.1, 0.19, 0.35), beams=7)
            walls(0.12, 0.7, 0.5, 0.5, 0.36, 'mud', parapet=0.05)
            patched(1.6, 0.74, 0.18, 0.2)
            low_wall(0.12, 1.2, 0.07, 0.68, 0.2, 'mudplain')
            low_wall(0.12, 1.82, 0.62, 0.07, 0.2, 'mudplain')
            fence([(1.86, 0.8), (1.86, 1.84), (1.3, 1.84)], 0.26)
            with fragile():
                pole_shade(0.78, 0.88, 0.5, 0.34, 0.36, slope=0.06)
            roll_mat(0.36, 0.4, 0.505, 0.36, 7)
            with item():
                jars([(1.5, 0.32), (1.6, 0.36)][:1])
            sickbed(0.86, 1.42, c)
            remedies(1.4, 1.3, c, -5)
            hx, hy, mx, my, fx, fy = 0.36, 1.42, 0.38, 1.64, 1.56, 1.62
            nurse, patient, foot = (1.02, 1.36), (0.86, 1.42), (1.42, 1.66)
        # a small fire with a stick heating in it, the only instrument the book names
        with item():
            hearth(hx, hy, 0.055, pot=False)
        with item():
            rod((hx - 0.13, hy + 0.05, 0.05), (hx, hy, 0.02), 0.006, 'woodpale', r2=0.005)
            mortar(mx, my, 0.042, 0.065)
            jars([(hx + 0.02, hy - 0.16), (hx - 0.08, hy - 0.17)], 'pot', 0.85)
        mat((fx + foot[0]) / 2, foot[1], 0.4, 0.16, 2, 'thatch')
        with working():
            folk(*nurse, 'tend', 160, wear='long', hair='none')
            folk(patient[0], patient[1] - 0.01, 'sit', 's')
            folk(mx - 0.13, my + 0.03, 'pound', 'e')
            folk(foot[0], foot[1], 'sit', 'e' if v == 0 else 'e', woman=True)


# ---------------------------------------------------------------- the guard

def spear(x, y, lean=0.12, h=0.44):
    rod((x, y, 0), (x + 0.02, y - lean, h), 0.006, 'woodup', n=6)
    rod((x + 0.02, y - lean, h - 0.01), (x + 0.0235, y - lean * 1.17, h + 0.055), 0.0125, 'copper', r2=0.002, n=6)


def jar_stand(x, y, h=0.12):
    """A tall wooden stand with a jar in it."""
    with item():
        for dx, dy in ((-0.035, -0.03), (0.035, -0.03), (-0.035, 0.03), (0.035, 0.03)):
            rod((x + dx * 1.35, y + dy * 1.35, 0), (x + dx * 0.8, y + dy * 0.8, h), 0.0075, 'woodup', n=6)
        for q in (-1, 1):
            rod((x - 0.032, y + q * 0.028, h * 0.7), (x + 0.032, y + q * 0.028, h * 0.7), 0.006, 'wood', n=6)
        jar(x, y, 0.9, 'potpale', z=h * 0.62, lid='clay')


@model('guardPost', 1, 1, variants=2)
def guard_post():
    """A blockhouse with a ledge of rounded battlements inside a ring of rope; the second look is the hut on a pillar of brick."""
    c = rng()

    def merlon(px, py, along, c):               # a slab of mud with a round head
        wide, high = 0.029 * c.uniform(0.9, 1.08), 0.074 * c.uniform(0.85, 1.05)
        pts = [(-wide, 0), (wide, 0), (wide, high * 0.55), (wide * 0.72, high * 0.88), (0, high), (-wide * 0.72, high * 0.88), (-wide, high * 0.55)]
        v = [((px + a, py + o, h + 0.045 + b) if along == 'x' else (px + o, py + a, h + 0.045 + b)) for o in (-0.017, 0.017) for a, b in pts]
        k = len(pts)
        mesh(v, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], 'mudplain', 0.006, name='merlon')
    if variant() == 0:
        x, y, w, h = 0.2, 0.12, 0.6, 1.06
        walls(x + 0.055, y + 0.055, w - 0.11, w - 0.11, h - 0.05, 'mud', parapet=0.05, thick=0.11, lean=0.055)
        doorway(x + 0.2, y + w - 0.004, 0.16, 0.36)
        tx, tw = x + 0.012, w - 0.024
        ty = y + 0.012
        block(tx, ty, tw, tw, 0.06, 'mudplain', z=h - 0.005, lean=-0.008)
        with core():
            box(tx + 0.05, ty + 0.05, tw - 0.1, tw - 0.1, 0.01, 'mudroof', z=h + 0.055, bevel=0)
            box(tx + 0.3, ty + 0.16, 0.14, 0.13, 0.008, 'dark', z=h + 0.064, bevel=0)
        n = 6                                   # small rounded battlements round all four sides
        for i in range(n + 1):
            p = tx + 0.012 + (tw - 0.024) * i / n
            q = ty + 0.012 + (tw - 0.024) * i / n
            merlon(p, ty + 0.014, 'x', c)
            merlon(p, ty + tw - 0.014, 'x', c)
            if 0 < i < n:
                merlon(tx + 0.014, q, 'y', c)
                merlon(tx + tw - 0.014, q, 'y', c)
        ring = [(0.07, 0.4), (0.07, 0.72), (0.1, 0.93), (0.32, 0.95), None, (0.68, 0.95), (0.91, 0.92), (0.94, 0.7), (0.94, 0.4)]
        with item():
            shield_of_hide(0.76, 0.79)
            spear(0.34, 0.785)
            spear(0.3, 0.79, 0.1, 0.4)
        jar_stand(0.17, 0.82)
        bread = (0.27, 0.86)
        guard, second = (0.6, 0.89), (0.66, 0.42, h + 0.065)
    else:
        # a hut like a box on a narrow pillar, about twice a man's height, with a steep ramp up to its open door
        T = 0.72
        block(0.46, 0.14, 0.44, 0.42, T, 'mud', lean=0.03, bevel=0.02)
        for i in range(9):                      # the ramp: worn steps climbing eastwards
            f = (i + 1) / 9
            box(0.05 + 0.4 * i / 9, 0.24, 0.4 / 9 + 0.03, 0.22, T * f - 0.02, 'mud', bevel=0.012)
        stage.mass(0.05, 0.24, 0.42, 0.22, 0.4)
        stage.door(0.5, 0.86)
        hx, hy, hw, hd = 0.51, 0.17, 0.36, 0.34
        for a in ((hx, hy, hw, 0.05), (hx, hy, 0.05, hd), (hx + hw - 0.05, hy, 0.05, hd), (hx, hy + hd - 0.05, 0.09, 0.05), (hx + 0.26, hy + hd - 0.05, 0.1, 0.05), (hx, hy + hd - 0.05, hw, 0.05)):
            top = a[3] == 0.05 and a[2] == hw and a[1] > hy
            box(*a, 0.08 if top else 0.4, 'mudplain', z=T - 0.01 + (0.32 if top else 0), bevel=0.01)
        with core():
            box(hx + 0.04, hy + 0.04, hw - 0.08, hd - 0.055, 0.31, 'dark', z=T - 0.01, bevel=0)
            box(hx - 0.02, hy - 0.02, hw + 0.04, hd + 0.05, 0.05, 'mudplain', z=T + 0.38, bevel=0.014)
            box(hx + 0.01, hy + 0.01, hw - 0.02, hd - 0.01, 0.006, 'mudroof', z=T + 0.428, bevel=0)
        ring = [(0.06, 0.6), (0.1, 0.9), (0.36, 0.94), None, (0.7, 0.94), (0.92, 0.88), (0.94, 0.62)]
        with item():
            shield_of_hide(0.82, 0.64)
            spear(0.7, 0.62)
            box(hx + 0.04, hy + 0.06, 0.24, 0.14, 0.008, 'reed', z=T + 0.434, turn=8, bevel=0.002)
        jar_stand(0.2, 0.62)
        bread = (0.33, 0.66)
        guard, second = (0.63, 0.86), None
    with item():
        bowl(*bread, 0.036, 'pot')
        for dx, dy in ((-0.012, 0), (0.014, 0.008), (0.002, -0.014)):
            loaf(bread[0] + dx, bread[1] + dy, 0.02, 0.016, 'round')
    # posts joined by a rope, knee to hip high
    with fragile():
        last = None
        for p in ring:
            if p:
                rod((*p, 0), (*p, 0.17), 0.013, 'woodup')
                if last:
                    for z in (0.09, 0.145):
                        tube([(last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t, z - 0.05 * t * (1 - t)) for t in (0, 0.25, 0.5, 0.75, 1)], 0.005, 'rope', n=5)
            last = p
    with working():
        folk(*guard, 'watch', 's', wear='kilt', holds='staff', who='guard')
        if second:
            folk(second[0], second[1], 'watch', 's', wear='kilt', who='guard', z=second[2])
        else:
            folk(0.24, 0.8, 'squat', 'e', wear='kilt', who='guard')


def shield_of_hide(x, y, size=0.155):
    """An ox-hide shield: white with black patches and a red border, pointed at the top and flat at the foot, leaning on a wall."""
    w, h = size * 0.62, size
    pts = [(-w / 2, 0), (w / 2, 0), (w * 0.52, h * 0.55), (w * 0.36, h * 0.84), (0, h), (-w * 0.36, h * 0.84), (-w * 0.52, h * 0.55)]
    for k, m, off in ((1.0, 'red', 0.0), (0.86, 'white', 0.006)):
        cz = h * 0.46
        q = [(a * k, cz + (b - cz) * k) for a, b in pts]
        v = [(x + a, y - b * 0.3 + off, b) for a, b in q] + [(x + a, y - b * 0.3 + off + 0.008, b) for a, b in q]
        n = len(q)
        mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, name='shield')
    for a, b, r in ((-0.016, 0.55, 0.017), (0.02, 0.34, 0.013), (0.012, 0.74, 0.010)):
        ball(x + a, y - b * h * 0.3 + 0.0145, b * h, r, 'black', ry=0.004, rz=r * 1.3, n=9)


# ---------------------------------------------------------------- the expedition office

def egg_jar(x, y, size=1.0, lean=0.35, m='potpale', to='n'):
    """A large egg-shaped water jar leaning against the wall behind it."""
    h, r = 0.17 * size, 0.056 * size
    prof = [(0.12, 0), (0.62, 0.14), (0.95, 0.38), (1.0, 0.58), (0.8, 0.8), (0.42, 0.92), (0.4, 0.97), (0.52, 1.0), (0.36, 1.0)]
    import math
    v, f, n = [], [], 14
    for rr, t in prof:
        for k in range(n):
            a = math.tau * k / n
            px, py, pz = r * rr * math.cos(a), r * rr * math.sin(a), h * t
            s = py * math.cos(lean) - pz * math.sin(lean)
            z = py * math.sin(lean) + pz * math.cos(lean) + 0.012
            v.append((x + px, y + s, z) if to == 'n' else (x + (s if to == 'w' else -s), y + px, z))
    for i in range(len(prof) - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            f.append((a, b, b + n, a + n))
    f.append(tuple(range(n)))
    f.append(tuple(range((len(prof) - 1) * n, len(prof) * n)))
    mesh(v, f, m, smooth=True, name='jar')


def panniers(x, y, turn=0.0):
    """A pair of bags of plaited reed rope for a donkey, set down on the ground."""
    import math
    a = math.radians(turn)
    with item():
        for q in (-1, 1):
            cx, cy = x + q * 0.07 * math.cos(a + 1.57), y + q * 0.07 * math.sin(a + 1.57)
            lathe(cx, cy, [(0.075, 0), (0.088, 0.04), (0.08, 0.085), (0.066, 0.086), (0.06, 0.05)], 'basket', n=16, squash=0.62, turn=0)
        tube([(x + 0.0, y - 0.06, 0.085), (x + 0.02, y, 0.1), (x, y + 0.06, 0.085)], 0.012, 'rope', n=6)


@model('expeditionOffice', 3, 2, variants=1)
def expedition_office():
    """After the two houses at Tell Edfu: thick leaning walls, a wide court for donkeys, water jars in rows, ore from the mines."""
    c = rng()
    H = 0.55
    stage.door(1.62, 1.86)
    # the block along the back, thicker at its foot, in two parts of different height
    k = 0.075
    for x, w, h, m in ((0.1, 1.62, H, 'mud'), (1.7, 1.18, H - 0.09, 'mudplain')):
        walls(x + k, 0.1 + k, w - 2 * k, 0.68 - 2 * k, h, m, parapet=0.06, thick=0.13, lean=k)
    doorway(1.0, 0.775, 0.19, 0.38, 'wood')
    for x in (0.2, 0.42, 0.68, 1.36, 1.56):
        rod((x, 0.68, H - 0.05), (x, 0.755, H - 0.05), 0.014, 'wood')
    fuel(0.4, 0.4, H + 0.012, 16)
    roll_mat(1.1, 0.36, H + 0.012, 0.38, 5)
    with item():
        for x, y in ((2.1, 0.34), (2.22, 0.38), (2.12, 0.46)):
            jar(x, y, 0.95, z=H - 0.078)
    # the court, with a wide gap for laden beasts
    low_wall(0.1, 0.72, 0.1, 1.16, 0.3, 'mud')
    low_wall(2.78, 0.72, 0.1, 1.16, 0.3, 'mud')
    low_wall(0.1, 1.78, 1.12, 0.1, 0.3, 'mud')
    low_wall(2.02, 1.78, 0.86, 0.1, 0.3, 'mud')
    # rows of water jars leaning against the walls
    with item():
        for i in range(9):
            egg_jar(1.84 + 0.104 * i + c.uniform(-.008, .008), 0.865, c.uniform(0.92, 1.08), m='potpale' if c.random() < 0.75 else 'pot')
        for i in range(6):
            egg_jar(1.9 + 0.107 * i + c.uniform(-.01, .01), 0.99, c.uniform(0.9, 1.05), m='potpale' if c.random() < 0.7 else 'pot')
        lathe(2.64, 1.06, [(0.03, 0), (0.052, 0.05), (0.055, 0.1), (0.03, 0.15)], 'potpale', n=14)
    # ore, slag, melting pots
    with item():
        heap(0.38, 1.0, 0.13, 0.075, 'town-ore', rough=0.16, seed=4)
        heap(0.36, 1.24, 0.075, 0.035, 'town-slag', rough=0.2, seed=5)
        for x, y in ((0.5, 1.22), (0.56, 1.15), (0.48, 1.31)):
            bowl(x, y, 0.024, 'clay')
    heap_of(0.44, 1.02, 0.2, 18, ('town-ore', 'rock', 'town-ore'), 0.022, 1, 0.01)
    # the kitchen corner: hearth, bread moulds, beer jars, a small bin
    silo(0.36, 1.6, 0.11, 0.26, 'mudplain')
    with item():
        hearth(0.72, 1.56, 0.065)
    with item():
        for i in range(9):
            lathe(0.58 + 0.052 * (i % 5), 1.7 - 0.05 * (i // 5), [(0.012, 0), (0.024, 0.03), (0.021, 0.03), (0.01, 0.012)], 'pot', n=10)
        for x, y in ((0.9, 1.66), (0.96, 1.6), (0.98, 1.69)):
            lathe(x, y, [(0.01, 0), (0.03, 0.04), (0.034, 0.09), (0.024, 0.125), (0.027, 0.135)], 'pot', n=12)
        for x, y in ((0.8, 0.9), (0.89, 0.93)):
            lathe(x, y, [(0.018, 0), (0.042, 0.045), (0.046, 0.08), (0.05, 0.09), (0.04, 0.088)], 'town-blacktop', n=14)
    heap_of(1.27, 0.93, 0.09, 22, ('clay', 'muddark'), 0.011, 2)
    heap_of(1.0, 1.24, 0.06, 7, ('white', 'town-bone'), 0.013, 3, 0.004)              # shells from the Red Sea
    # what goes on the donkeys' backs, set out in pairs
    panniers(1.5, 1.2, 10)
    panniers(1.72, 1.02, -14)
    with item():
        rope_coil(1.24, 1.5, 0.06, 4)
        rope_coil(2.62, 1.42, 0.055, 3)
        for i in range(3):
            sack(2.5 + 0.09 * i, 1.6 + 0.03 * (i % 2), 0.85, 'hide', turn=20 * i)
        for x in (2.02, 2.38):                  # tethering stones
            ball(x, 1.6, 0.02, 0.045, 'rock', rz=0.03, n=9, rough=0.14)
    # a pile of stones by the gap, like those that mark the desert roads
    with item():
        for i in range(12):
            a = c.uniform(0, 6.28)
            q = 0.07 * (1 - i / 14)
            ball(1.94 + q * (1 if i % 2 else -1) * c.random(), 1.9 + q * 0.4 * (1 if i % 3 else -1), 0.02 + 0.013 * i, 0.035 * c.uniform(0.8, 1.2), 'rock', rz=0.024, n=8, rough=0.15, seed=i)
    with working():
        folk(1.26, 1.14, 'count', 'e', wear='long', hair='wig')
        folk(2.08, 1.34, 'lift', 'e', wear='loin')
        donkey(2.2, 1.56, 1, load='basket')
        donkey(2.46, 1.3, -1, load='basket')
        donkey(1.6, 1.52, -1)
