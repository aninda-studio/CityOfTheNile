# SPDX-License-Identifier: GPL-3.0-or-later
"""Great works in and beside the town: the White Walls and the pair of obelisks."""
from models.works import *

# ---------------------------------------------------------------- the White Walls
# After the one great brick enclosure that still stands (Khasekhemwy's, at Hierakonpolis): ribs and niches under
# white plaster, one gateway near a corner, a low second wall round about.

WX0, WX1, WY0, WY1, THICK, HIGH = 0.28, 5.72, 0.28, 5.34, 0.4, 0.8
GX0, GX1, GY, GH = 3.92, 5.16, 5.74, 0.93        # the gateway, its front and its height


@model('whiteWalls', 6, 6, ppt=96, steps=(0.0, 0.35, 0.7, 1.0, 1.3, 1.65, 2.0, 2.35, 2.7, 3.0, 3.35, 3.7, 4.0), site=False, hurt=False, uneven=0.9, margin=(0.3, 0.9, 1.0, 0.3))
def whiteWalls():
    at = stage_at()
    laid, up, gate, wash = share(0), share(1), share(2), share(3)
    chance = rng('coat')
    worn = [chance.random() < 0.13 for _ in range(400)]

    def height(u0, u1):         # the wall goes up in stretches, the north side first, each step back from the one before
        def h(k):
            u = u0 + (u1 - u0) * k
            foot = 0.075 if laid >= 1 or u < laid - 0.02 else 0.0
            got = min(1.0, max(0.0, (up * 1.3 - u) / 0.3))
            return max(foot, HIGH if got >= 1 else math.ceil(HIGH * got / 0.11) * 0.11)
        return h

    def coat(x0, x1, salt):     # plaster comes along the walls from the west: first a coat of mud, then the white
        def c(k):
            x = x0 + (x1 - x0) * k
            edge = -0.6 + 7.6 * wash
            if wash >= 1 or x < edge - 0.7:
                return 'gleamworn' if worn[int(k * 60) + salt] else 'gleam'
            return 'mudcoat' if wash > 0 and x < edge else 'mud'
        return c

    st = Stones(('mud',), 'ring')
    if laid > 0:
        top = 'mudroof' if up >= 1 else 'mudplain'
        long, deep = WX1 - WX0, WY1 - WY0 - 2 * THICK
        north = Ribbed(WX0, WY0 + THICK, long, 'n', THICK, 0.2, 0.05, 0.075, 1)
        west = Ribbed(WX0 + THICK, WY0 + THICK - 0.02, deep + 0.04, 'w', THICK, 0.2, 0.05, 0.075, 2)
        east = Ribbed(WX1 - THICK, WY0 + THICK - 0.02, deep + 0.04, 'e', THICK, 0.2, 0.05, 0.075, 3)
        south = Ribbed(WX0, WY1 - THICK, long, 's', THICK, 0.2, 0.05, 0.075, 4)
        for wall, h, c in ((north, height(0, 0.28), coat(WX0, WX1, 0)), (west, height(0.28, 0.62), coat(WX0, WX0, 70)), (east, height(0.3, 0.64), coat(WX1, WX1, 140))):
            wall.raise_(st, h, c, top)
        south.raise_(st, height(0.66, 1.0), coat(WX0, WX1, 210), top, skip=(GX0 - WX0, GX1 - WX0) if up > 0 else None)
        st.lay()
        for x, y, w, d in ((WX0, WY0, long, THICK), (WX0, WY1 - THICK, GX0 - WX0, THICK), (GX1, WY1 - THICK, WX1 - GX1, THICK), (WX0, WY0 + THICK, THICK, deep), (WX1 - THICK, WY0 + THICK, THICK, deep)):
            stage.mass(x, y, w, d, HIGH if up >= 1 else 0.13 if up > 0.3 else 0)
    if 0 < up < 1:          # reed mats lie between the courses; their edges show where the wall is going up
        mats = Stones(('reed', 'reedx', 'thatch'), 'mats')
        c = mats.chance
        for wall, h in ((north, height(0, 0.28)), (west, height(0.28, 0.62)), (east, height(0.3, 0.64)), (south, height(0.66, 1.0))):
            for i in range(wall.n):
                hh = h((i + 0.5) / wall.n)
                if 0.075 < hh < HIGH and c.random() < 0.75:
                    a = i * wall.p
                    wall.lump(mats, a + 0.01, a + wall.p * 0.97, -0.02, THICK - 0.04, hh + 0.008, hh + 0.016, None)
                    for _ in range(3):
                        px, py = wall.at(a + c.uniform(0.03, wall.p - 0.03), c.uniform(0.05, THICK - 0.1))
                        mats.block(px, py, hh + 0.016, 0.066, 0.034, 0.018, c.uniform(0, 90), 0.002, c.choice(('mud', 'mudplain')))
        mats.lay()
    if gate > 0:
        _gateway(min(1.0, gate / 0.85), coat(GX0, GX1, 300), wash)
        _rooms(gate)
    if laid < 1 or at < 3:
        _brickfield(at)
    if at >= 2.6:
        _outer_wall(share(2, 0.6, 1.0))
    if at >= 4:
        with stage.paving():        # small pieces of sandstone before the gate
            c, st = rng('cobbles'), Stones(('sandstone', 'sandpale1', 'sandpale2'), 'paving')
            for i in range(120):
                st.block(4.54 + c.uniform(-0.5, 0.5), 5.86 + c.uniform(-0.09, 0.1), 0, 0.07 * c.uniform(0.6, 1.3), 0.05, 0.012, c.uniform(0, 90), 0.008)
            st.lay()
    if at == 0:
        pegs(WX0, WY0, WX1, WY1, 0.55)
        pegs(WX0 + THICK, WY0 + THICK, WX1 - THICK, WY1 - THICK, 0.7)
    _wall_people(at)


def _gateway(k, coat, wash):
    """The gateway stands forward from the wall, with richer niches; behind its door the way turns twice."""
    h = GH * k
    tone = coat(0.5)
    st = Stones(('mud',), 'gate')
    top = 'mudroof'

    def wall(x0, y0, x1, y1, hh=h, t=tone):
        st.lump([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), (x0 + 0.012, y0 + 0.012, hh), (x1 - 0.012, y0 + 0.012, hh), (x1 - 0.012, y1 - 0.02, hh), (x0 + 0.012, y1 - 0.02, hh)], t)
        st.lump([(x0 + 0.014, y0 + 0.014, hh - 0.01), (x1 - 0.014, y0 + 0.014, hh - 0.01), (x1 - 0.014, y1 - 0.022, hh - 0.01), (x0 + 0.014, y1 - 0.022, hh - 0.01),
                 (x0 + 0.02, y0 + 0.02, hh + 0.01), (x1 - 0.02, y0 + 0.02, hh + 0.01), (x1 - 0.02, y1 - 0.026, hh + 0.008), (x0 + 0.02, y1 - 0.026, hh + 0.01)], top)
        stage.mass(x0, y0, x1 - x0, y1 - y0, hh)

    front = GY - 0.1
    door0, door1 = 4.39, 4.69
    wall(GX0, 5.42, door0, front)
    wall(door1, 5.42, GX1, front)
    wall(GX0, 4.86, GX0 + 0.16, 5.44)
    wall(GX1 - 0.16, 4.86, GX1, 5.44)
    wall(GX0 + 0.14, 5.12, 4.72, 5.24, h * 0.94)
    wall(GX0 + 0.14, 4.86, 4.42, 4.96, h * 0.9)
    if k >= 1:
        wall(door0 - 0.02, 5.42, door1 + 0.02, front, h)
    for a, b in ((GX0, door0 - 0.02), (door1 + 0.02, GX1)):      # ribs within ribs
        n = 3
        for i in range(n):
            c, p = a + (b - a) * (i + 0.5) / n, (b - a) / n
            for w, out in ((0.86, 0.035), (0.62, 0.07), (0.36, 0.1)):
                st.lump([(c - p * w / 2, front - 0.05, 0), (c + p * w / 2, front - 0.05, 0), (c + p * w / 2, front + out, 0), (c - p * w / 2, front + out, 0),
                         (c - p * w / 2, front - 0.05, h), (c + p * w / 2, front - 0.05, h), (c + p * w / 2, front + out - 0.02, h), (c - p * w / 2, front + out - 0.02, h)], tone)
    st.lay()
    if k >= 1:
        doorway(door0 + 0.01, front + 0.005, 0.28, 0.44, 'wood' if stage_at() >= 2.95 else None, shut=None if stage_at() >= 4 else False)


def _rooms(k):
    """Behind the gate a maze of small brick rooms, courts and grain bins, and on the line of the gate a niched platform."""
    if k > 0.25:
        q = min(1.0, (k - 0.25) / 0.6)
        whole = q >= 1
        for x, y, w, d, h, door, win in ((3.42, 2.62, 0.72, 0.52, 0.42, (0.42, 0.16, 0.3), ((0.14, 0.3),)), (4.22, 2.5, 0.5, 0.66, 0.38, (0.16, 0.16, 0.29), ()), (4.78, 2.66, 0.48, 0.8, 0.44, (0.14, 0.17, 0.31), ()),
                                         (3.36, 3.5, 0.46, 0.7, 0.36, (0.14, 0.16, 0.29), ()), (3.9, 3.46, 0.62, 0.46, 0.4, (0.34, 0.16, 0.3), ((0.1, 0.3),)), (4.72, 3.78, 0.56, 0.52, 0.38, (0.12, 0.16, 0.29), ())):
            if whole:
                walls(x, y, w, d, h, 'mud', door=door, windows=win, beams=4 if w > 0.55 else 0)
            else:
                for a in ((x, y, w, 0.07), (x, y + 0.06, 0.07, d - 0.12), (x + w - 0.07, y + 0.06, 0.07, d - 0.12), (x, y + d - 0.07, w * 0.55, 0.07)):
                    low_wall(*a, max(0.05, h * q))
        if whole:
            # a small court of grain bins on the west side, its wall mended with newer brick
            for x, y, w, d, m in ((2.28, 2.74, 1.1, 0.07, 'mud'), (2.28, 2.8, 0.07, 1.06, 'mud'), (2.28, 3.86, 0.5, 0.07, 'mudplain'), (3.06, 3.86, 0.3, 0.07, 'mud')):
                low_wall(x, y, w, d, 0.21, m)
            for x, y, r, h in ((2.56, 3.02, 0.15, 0.36), (2.9, 3.0, 0.14, 0.33), (3.19, 3.06, 0.11, 0.26), (2.52, 3.38, 0.12, 0.28)):
                silo(x, y, r, h, 'mudcoat')
            walls(2.3, 4.0, 0.6, 0.5, 0.36, 'mud', door=(0.34, 0.16, 0.29), beams=3)
            low_wall(3.36, 4.3, 0.95, 0.06, 0.2)
            with fragile():
                pole_shade(4.3, 3.98, 0.34, 0.24, 0.27)
            with item():
                jars([(4.42, 4.02), (4.52, 4.08), (4.44, 4.12)])
                quern(4.5, 4.36, 12)
                basket(3.0, 3.5, full='grain')
                basket(3.12, 3.56)
                loom(3.44, 2.2, 0.32, 0.22)
    h = 0.32 * min(1.0, k / 0.7)
    x0, y0, x1, y1 = 4.02, 1.1, 5.02, 2.0
    st = Stones(('mud',), 'platform')
    st.lump([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), (x0 + .02, y0 + .02, h), (x1 - .02, y0 + .02, h), (x1 - .02, y1 - .02, h), (x0 + .02, y1 - .02, h)])
    st.lump([(x0 + .03, y0 + .03, h - .01), (x1 - .03, y0 + .03, h - .01), (x1 - .03, y1 - .03, h - .01), (x0 + .03, y1 - .03, h - .01), (x0 + .04, y0 + .04, h + .01), (x1 - .04, y0 + .04, h + .01), (x1 - .04, y1 - .04, h + .01), (x0 + .04, y1 - .04, h + .01)], 'mudroof')
    for i in range(6):
        for w, out in ((0.11, 0.025), (0.07, 0.05)):
            c = x0 + 0.09 + 0.164 * i
            st.lump([(c - w / 2, y1 - 0.04, 0), (c + w / 2, y1 - 0.04, 0), (c + w / 2, y1 + out, 0), (c - w / 2, y1 + out, 0), (c - w / 2, y1 - 0.04, h), (c + w / 2, y1 - 0.04, h), (c + w / 2, y1 + out - 0.015, h), (c - w / 2, y1 + out - 0.015, h)])
            c = y0 + 0.09 + 0.145 * i
            for q, xx in ((-1, x0), (1, x1)):
                a = sorted((xx - q * 0.04, xx + q * out))
                st.lump([(a[0], c - w / 2, 0), (a[1], c - w / 2, 0), (a[1], c + w / 2, 0), (a[0], c + w / 2, 0), (a[0], c - w / 2, h), (a[1], c - w / 2, h), (a[1], c + w / 2, h), (a[0], c + w / 2, h)])
    st.lay()
    stage.mass(x0, y0, x1 - x0, y1 - y0, h)
    if h > 0.3:
        for x, y in ((4.24, 1.32), (4.8, 1.32), (4.24, 1.78), (4.8, 1.78)):
            cylinder(x, y, 0.032, 0.004, 'dark', z=h + 0.0105, n=10)
        stair(5.06, 1.36, 0.2, 0.4, h * 0.98, steps=5, towards='w')


def _outer_wall(k):
    """The low second wall that runs round at a small distance."""
    st, h = Stones(('mudcoat', 'mud'), 'outer', (3, 1)), 0.19
    runs = [((0.05, 5.6), (GX0 - 0.03, 5.6)), ((GX1 + 0.03, 5.6), (5.95, 5.6)), ((0.05, 0.05), (0.05, 5.52)), ((5.87, 0.05), (5.87, 5.52)), ((0.05, 0.05), (5.95, 0.05))]
    for (x0, y0), (x1, y1) in runs[:max(1, round(len(runs) * k))]:
        level = y0 == y1
        long = (x1 - x0) if level else (y1 - y0)
        n = max(1, round(long / 0.3))
        for i in range(n):
            a = long * i / n
            w, d = (long / n, 0.08) if level else (0.08, long / n)
            st.block(x0 + (a + w / 2 if level else 0.04), y0 + (0.04 if level else a + d / 2), 0, w, d, h * st.chance.uniform(0.9, 1.08), 0, 0.003)
        stage.mass(x0, y0, long if level else 0.08, 0.08 if level else long, h)
    st.lay()


def _brickfield(at):
    """Mud from the river plain, bricks drying in rows, stacks ready to be carried."""
    chance = rng('field')
    if at < 1:
        for i in range(int(8 + 20 * at)):       # earth thrown out along the footings
            x = WX0 + 0.6 + chance.random() * 4.4
            heap(x, chance.choice((WY0 + THICK + 0.1, WY1 - THICK - 0.1)), 0.13, 0.04, 'clay', rough=0.2, seed=i, n=10)
    drying(0.95, 3.55, 14, 12)
    drying(0.98, 4.3, 12, 7, salt=1)
    lathe(2.75, 4.35, [(0.34, 0), (0.33, 0.03), (0.27, 0.035), (0.25, 0.012), (0.01, 0.01)], 'mudwet', n=22, squash=0.75)
    heap(2.3, 4.62, 0.2, 0.1, 'thatch', rough=0.25, seed=3)
    for x, y, a, b, c in ((1.1, 2.6, 5, 3, 6), (1.75, 2.5, 4, 3, 4), (2.5, 2.9, 5, 3, 5), (2.55, 1.4, 4, 3, 3)):
        st = Stones(('mudplain', 'mud'), f'stack{x}')
        for k in range(c):
            for j in range(b):
                for i in range(a):
                    if k < c - 1 or st.chance.random() < 0.6:
                        st.block(x + 0.07 * i, y + 0.037 * j, k * 0.0195, 0.066, 0.034, 0.018, st.chance.gauss(0, 3), 0.002)
        st.lay()
    with item():
        jars([(2.35, 3.95), (2.45, 4.0)], 'potpale')
        for i, (x, y) in enumerate(((1.7, 3.2), (1.86, 3.24))):
            basket(x, y, 0.055, 0.05)
        for i in range(3):          # mats rolled up, ready to lie between the courses
            rod((3.1, 1.2 + 0.09 * i, 0.04), (3.6, 1.22 + 0.09 * i, 0.04), 0.036, 'reedx')


def _wall_people(at):
    if at >= 4:
        chance = rng('beer')
        line = [(chance.uniform(0.74, 3.9), WY0 + THICK + 0.05 + abs(chance.gauss(0, 0.05))) for _ in range(210)]
        line += [(WX0 + THICK + 0.05 + abs(chance.gauss(0, 0.05)), chance.uniform(0.8, 3.4)) for _ in range(110)]
        pots(line, salt=1)           # rough beer jars lie by the hundred along the foot of such walls
        with item():
            bale(1.5, 3.0)
            bale(1.66, 3.06, turn=20)
            sack(1.4, 3.22)
            sack(1.52, 3.26)
        with working():
            person(4.12, 5.86, 'watch', 's', holds='staff')
            person(4.95, 5.88, 'watch', 's')
            person(1.8, 3.3, 'write', 'w', wear='long')
            person(1.35, 3.1, 'count', 'e')
            person(4.36, 4.36, 'grind', 'e', woman=True)
            person(1.9, 2.1, 'head', 'w', holds='jar', woman=True, phase=0.3)
            person(2.9, 4.05, 'head', 'n', phase=0.7, holds='basket')
        return
    with working():
        if at < 1:
            for x, y, act, f in ((0.9 + 3.6 * at, 0.85, 'hoe', 'e'), (1.4 + 3.6 * at, 0.8, 'hoe', 'w'), (5.15, 2.4, 'hoe', 'n'), (1.2, 4.85, 'mould', 'e'), (1.9, 4.8, 'mould', 'w'), (2.75, 4.3, 'tread', 'e')):
                person(x, y, act, f, wear='loin')
            person(3.4, 3.2, 'yoke', 'n', wear='loin', phase=0.2)
            person(3.7, 4.2, 'watch', 'n', wear='long', holds='staff')
            return
        if at < 3:
            for x, y, act, f in ((1.9, 4.8, 'mould', 'w'), (2.75, 4.3, 'tread', 'e'), (2.1, 4.35, 'stir', 'e')):
                person(x, y, act, f, wear='loin')
            person(2.2, 3.2, 'yoke', 'n', wear='loin', phase=0.2)
            person(1.35, 2.2, 'yoke', 'n', wear='loin', phase=0.6)
            person(3.2, 3.4, 'watch', 'n', wear='long', holds='staff')
            up = share(1)
            if at < 2:
                k = min(0.9, max(0.12, up * 1.3 - 0.15))
                z = HIGH * 0.42
                spots = [(WX0 + 5.4 * k / 0.28, WY0 + 0.2, HIGH * 0.5)] if k < 0.28 else [(WX0 + 0.2, WY0 + 5 * (k - 0.28) / 0.36, z), (WX1 - 0.2, WY0 + 5 * (k - 0.28) / 0.36, z)] if k < 0.64 else [(WX0 + 5.4 * (k - 0.66) / 0.4, WY1 - 0.2, z)]
                for i, (x, y, zz) in enumerate(spots):
                    person(x, y, 'lay', 'e' if i == 0 else 's', wear='loin', z=zz)
                person(1.0, 0.95, 'lift', 'n', wear='loin')
                person(1.5, 1.0, 'lift', 'n', wear='loin')
            else:
                person(4.55, 5.9, 'lift', 'n', wear='loin')
                person(4.2, 4.6, 'lay', 'n', wear='loin')
                person(3.2, 2.9, 'lay', 'e', wear='loin')
        else:
            x = -0.6 + 7.6 * share(3)
            for dx, act in ((-0.9, 'reach'), (-0.45, 'reach'), (0.1, 'up')):
                px = x + dx
                if 0.4 < px < 3.8:
                    person(px, WY1 + 0.14, act, 'n', wear='loin')
            person(min(4.6, max(0.8, x)), 0.92, 'reach', 'n', wear='loin')
            person(2.4, 3.9, 'stir', 'w', wear='loin')
            person(2.0, 2.4, 'yoke', 'w', wear='loin')
            person(3.1, 3.3, 'watch', 'w', wear='long', holds='staff')
    if 3 <= at < 4:
        x = -0.6 + 7.6 * share(3)
        with item():        # lime and mud coat, mixed on the spot
            for i, m in enumerate(('white', 'mudwet')):
                lathe(2.0 + 0.62 * i, 3.7, [(0.24, 0), (0.23, 0.035), (0.18, 0.04), (0.16, 0.015), (0.01, 0.012)], m if i else 'tura3', n=20, squash=0.75)
            jars([(1.6, 3.6), (1.7, 3.68), (1.62, 3.74)], 'potpale')
        with fragile():
            for px in (x - 0.5, x + 0.25):
                if 0.4 < px < 3.7:
                    ladder(px, WY1 + 0.2, HIGH * 0.95, lean=0.2)
                if 0.8 < px < 5.0:
                    ladder(px, WY0 + THICK + 0.22, HIGH * 0.95, lean=0.2)


# ---------------------------------------------------------------- the pair of obelisks
# Twelve times as high as their foot is wide, the point a tenth of the height (Hatshepsut's, that still stands).
# Smaller than life: at full size they would be 6.4 tiles high.

OH, OW, BASE, OY, OX = 3.8, 0.316, 0.17, 0.72, (0.98, 3.02)


def _shaft(foot, axis=(0, 0, 1), side=(1, 0, 0), h=OH, tone='polished', gold=0.0, face_='polished', name='shaft'):
    """One shaft in one piece; `foot`: middle of its foot; `axis`: the way it points; `gold`: share of the
    height, from the top, under sheets of electrum."""
    a, s = np.array(axis, float), np.array(side, float)
    a /= np.linalg.norm(a)
    t = np.cross(a, s)
    c = np.array(foot, float)
    k = h * 0.9
    levels = [0.0, 1.0] if not gold else [0.0, max(0.0, (1 - gold) * h / k), 1.0]
    wide = lambda q: OW / 2 * h / OH * (1 - q * 0.265)  # noqa: E731

    def ring(q):
        w, m = wide(q), c + a * k * q
        return [m - s * w - t * w, m + s * w - t * w, m + s * w + t * w, m - s * w + t * w]

    for i, (p, q) in enumerate(zip(levels, levels[1:])):
        if q - p < 1e-4:
            continue
        v = ring(p) + ring(q)
        mesh([tuple(x) for x in v], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'electrum' if gold and i == len(levels) - 2 else tone, 0.004, name=name)
    v = ring(1.0) + [c + a * h]
    mesh([tuple(x) for x in v], [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'electrum' if gold else tone, name='point')


def _carving(x, y, z, gold, part=1.0):
    """One column of signs down the middle of the south face; on the upper half small scenes to both sides of it:
    two figures facing each other. Life, stability and dominion only, no name."""
    back = OW / 2 * 0.265 / (OH * 0.9)
    face_y, k = y + OW / 2, OH * 0.9
    low = k * (1 - part)
    a, b = z + max(0.16, low + 0.02), z + k - 0.05
    if b - a < 0.2:
        return
    signs(x - 0.03, face_y + back * z + 0.001, 0.06, a, b - a, back, size=0.052, colours=('turquoise', 'turquoise', 'green'))
    if gold <= 0:
        return
    st = Stones(('electrumdark',), f'scenes{x}')
    for j in range(8):
        zz = z + k * 0.5 + 0.03 + j * 0.205
        if zz < z + low or zz > z + k - 0.18:
            continue
        for q in (-1, 1):
            for u, w, h0, h1 in ((0.068, 0.02, 0, 0.085), (0.066, 0.03, 0.06, 0.12), (0.066, 0.016, 0.12, 0.148)):
                yy = lambda hh: face_y - back * (zz - z + hh) + 0.002  # noqa: E731
                c = x + q * (u + 0.004 * (j % 2))
                st.lump([(c - w / 2, yy(h0) - 0.004, zz + h0), (c + w / 2, yy(h0) - 0.004, zz + h0), (c + w / 2, yy(h1) - 0.004, zz + h1), (c - w / 2, yy(h1) - 0.004, zz + h1),
                         (c - w / 2, yy(h0), zz + h0), (c + w / 2, yy(h0), zz + h0), (c + w / 2, yy(h1), zz + h1), (c - w / 2, yy(h1), zz + h1)])
    st.lay()


def _pedestal(x):
    """A square block of granite on a bed of sandstone slabs, a narrow groove along one edge of its top."""
    with stage.paving():
        slabs(('sandpale1', 'sandpale2'), x - 0.42, OY - 0.4, x + 0.42, OY + 0.42, 0, 0.2, 0.02, 'sandpale2', salt=f'bed{x}')
    w = 0.52
    box(x - w / 2, OY - w / 2, w, w, BASE - 0.02, 'polished', z=0.02, bevel=0.008)
    box(x - 0.16, OY + 0.19, 0.32, 0.009, 0.002, 'dark', z=BASE, bevel=0)
    stage.mass(x - w / 2, OY - w / 2, w, w, BASE, True)


def _great_sledge(x, y, long):
    """The long sledge of timbers lashed together that carried a shaft."""
    for q in (-1, 1):
        tube([(x, y + q * 0.17, 0.03), (x + long * 0.94, y + q * 0.17, 0.03), (x + long, y + q * 0.17, 0.09)], 0.03, 'wood', n=6)
    n = 9
    for i in range(n):
        xx = x + long * (0.04 + 0.88 * i / (n - 1))
        rod((xx, y - 0.2, 0.066), (xx, y + 0.2, 0.066), 0.02, 'woodpale' if i % 3 == 1 else 'wood')


@model('obelisks', 4, 2, ppt=96, steps=(0.0, 0.5, 1.0, 1.35, 1.7, 2.0, 2.35, 2.7, 3.0, 3.35, 3.7, 4.0), site=False, hurt=False, uneven=0.12, margin=(0.3, 2.7, 2.6, 0.3))
def obelisks():
    at = stage_at()
    a, b = OX
    chance = rng('yard')
    if at < 1:
        for x in OX:        # a trench filled with clean sand, on which the first blocks lie
            with stage.paving():
                box(x - 0.44, OY - 0.42, 0.88, 0.86, 0.008, 'sand', bevel=0)
            for i in range(9):
                t = math.tau * i / 9
                heap(x + 0.52 * math.cos(t), OY + 0.5 * math.sin(t), 0.13, 0.05, 'clay', rough=0.2, seed=i, n=10)
        pegs(0.36, 0.14, 3.64, 1.3, 0.5)
        if at > 0:
            _pedestal(a)
            with stage.paving():
                slabs(('sandpale1', 'sandpale2'), b - 0.42, OY - 0.4, b + 0.42, OY + 0.05, 0, 0.2, 0.02, 'sandpale2')
            stock(1.75, 1.62, 5, (0.22, 0.16, 0.07), ('sandpale1', 'sandpale2'), 1)
        with item():
            tools(3.2, 1.7)
            sack(0.4, 1.72, m='basket')
        with working():
            for x, y, act, f in ((b - 0.1, OY + 0.62, 'lever', 'n'), (b + 0.3, OY + 0.55, 'scoop', 'n'), (1.55, 1.2, 'yoke', 's'), (a, 1.5, 'polish', 'n')):
                person(x, y, act, f, wear='loin')
            person(2.0, 0.6, 'stand', 'e', wear='long', holds='staff')
        return
    done = at >= 4
    _pedestal(a)
    raised = [at >= 2.7, at >= 3.0]
    if not (at in (2.0, 2.35)):
        _pedestal(b)
    gold = [1.0 if at >= 3.7 else 0.6 if at >= 3.35 else 0, 1.0 if done else 0.45 if at >= 3.7 else 0]
    for i, x in enumerate(OX):
        if raised[i]:
            _shaft((x, OY, BASE), gold=0.5 * gold[i] if gold[i] else 0, tone='polished' if at >= 3.35 or i == 0 else 'pounded')
            stage.mass(x - OW / 2, OY - OW / 2, OW, OW, OH, True)
            if at >= 3.35:
                _carving(x, OY, BASE, gold[i], (1.0 if at >= 3.7 or i == 0 else 0.55) if not done else 1.0)
    if 1 <= at < 2:
        with stage.paving():        # the way for the sledge, covered with wet mud
            box(0.06, 1.3, 3.88, 0.5, 0.006, 'track', bevel=0)
            box(0.06, 1.42, 3.88, 0.26, 0.009, 'mudwet', bevel=0)
    lying = None
    if at == 1.35:
        _great_sledge(0.08, 1.55, 3.6)
    if at in (1.7, 2.0, 2.7):
        lying = 1.55
        _great_sledge(0.1, lying, 3.62)
        _shaft((0.1, lying, 0.09 + OW / 2), (1, 0, 0.012), (0, 1, 0), tone='pounded')
        for x in (0.5, 1.2, 1.9, 2.6, 3.2):
            w = OW / 2 * (1 - (x - 0.1) / OH * 0.24) + 0.008
            tube([(x, lying + w, 0.06), (x, lying + w, 0.09 + OW / 2 + w), (x, lying - w, 0.09 + OW / 2 + w), (x, lying - w, 0.06)], 0.011, 'rope', n=5)
    if at in (2.0, 2.35):           # a short ramp of earth between brick walls; the shaft tips over its edge, foot first
        bank([(3.92, OY, 0.03), (1.62, OY, 1.0)], 0.62, 'mud', 'mudfoot', batter=0.06, track='track', kerb=0, chips=0, salt=1)
        stage.mass(1.6, OY - 0.34, 0.5, 0.68, 0.9)
        rod((1.62, OY - 0.36, 1.02), (1.62, OY + 0.36, 1.02), 0.045, 'trunk')
        if at == 2.35:
            ang = math.radians(50)
            _shaft((a + 0.02, OY, BASE + 0.13), (math.cos(ang), 0, math.sin(ang)), (0, 1, 0), tone='pounded')
            for q in (-1, 1):       # ropes from its head back over the ramp
                p = np.array((a + 0.02, OY, BASE + 0.13)) + np.array((math.cos(ang), 0, math.sin(ang))) * OH * 0.82
                r = np.array((3.72, OY + q * 0.52 + 0.1, 0.22))
                tube([tuple(p + (r - p) * t - np.array((0, 0, 0.35 * t * (1 - t)))) for t in (0, 0.25, 0.5, 0.75, 1)], 0.0085, 'rope', n=5)
        else:
            for dx in (0.0, 0.3):
                rod((2.0 + dx, OY - 0.3, 0.9 - 0.4 * dx), (2.0 + dx, OY + 0.32, 0.9 - 0.4 * dx), 0.032, 'trunk')
    if at in (2.7, 3.0):            # the bank of bricks and earth is taken away again
        x = a if at == 2.7 else b
        side = 1 if at == 2.7 else -1
        bank([(x + side * 1.5, OY + 0.02, 0.02), (x + side * 0.62, OY + 0.02, 0.2), (x + side * 0.42, OY + 0.02, 0.2)], 0.6, 'mud', 'mudfoot', batter=0.3, salt=f'left{at}')
        st = Stones(('mud', 'mudplain', 'mudfoot'), f'cleared{at}')
        for _ in range(150):
            r, t = abs(chance.gauss(0, 0.3)), chance.uniform(0, math.tau)
            st.block(x + side * 0.72 + r * 1.5 * math.cos(t), OY + 0.2 + r * 0.8 * math.sin(t), 0.02 if r > 0.3 else 0.19, 0.075, 0.04, 0.025, chance.uniform(0, 180), 0.004)
        st.lay()
    if at in (3.35, 3.7):           # poles tied with cord about the shafts, for those who polish, carve and lay the metal on
        for i, x in enumerate(OX):
            if at == 3.35 and i == 1 or at == 3.7 and i == 0:
                continue
            _tower(x)
    with item():
        if not done:
            tools(3.3, 1.72 if lying is None else 1.12, 4)
            for i in range(3):
                rod((1.6 + 0.03 * i, 1.12 + 0.05 * i, 0.025), (2.3 + 0.05 * i, 1.14 + 0.045 * i, 0.025), 0.022, 'woodpale')
            if at >= 3:
                bowl(1.7, 1.6)
                bowl(1.82, 1.66, m='potpale')
                jar(1.6, 1.68)
                scree([(1.2 + 1.6 * chance.random(), 1.2 + 0.6 * chance.random(), 0) for _ in range(90)], 'pounded', 'granite')
                for i in range(4):          # balls of dolerite, for pounding
                    ball(2.05 + 0.09 * i, 1.66 + 0.03 * (i % 2), 0.028, 0.028, 'basalt', n=10)
    if at == 1.0:
        logs(0.4, 1.6, 1.0, 0.03, 2)
        with item():
            rope_coil(1.8, 1.6, 0.09, 4)
            rope_coil(2.05, 1.66, 0.08, 3)
    with working():
        if done:
            person(1.0, 1.42, 'offer', 'n', wear='priest', holds='tray')
            person(2.0, 1.6, 'walk', 'w', wear='priest', phase=0.3)
            person(3.1, 1.5, 'pray', 'n', woman=True)
        elif at < 2:
            for x, y, act, f in ((0.55, 1.18, 'lever', 's'), (1.7, 1.2, 'pour', 's'), (2.7, 1.2, 'lever', 's'), (3.5, 1.2, 'lever', 's'), (1.2, 1.88, 'lever', 'n'), (2.2, 1.9, 'lever', 'n')):
                person(x, y, act, f, wear='loin')
            person(2.05, 0.7, 'clap', 's', wear='long')
        elif at < 3:
            for x, y, act, f in ((1.5, 1.25, 'pull', 'e'), (1.75, 1.22, 'pull', 'e'), (3.7, 1.24, 'pull', 'e'), (0.32, 1.2, 'lever', 'e'), (0.5, 0.45, 'scoop', 'e')):
                person(x, y, act, f, wear='loin')
            person(2.6, 1.85 if lying is None else 1.18, 'clap', 'n', wear='long')
        else:
            for x, y, act, f in ((a - 0.05, 1.2, 'polish', 'n'), (b, 1.2, 'polish', 'n'), (2.0, 1.45, 'hammer', 's'), (2.4, 1.75, 'write', 'w')):
                person(x, y, act, f, wear='long' if act == 'write' else 'loin')


def _tower(x):
    chance = rng(f'tower{x}')
    r, top = 0.36, OH + BASE - 0.2
    for dx in (-r, r):
        for dy in (-r, r * 1.05):
            z = 0
            while z < top:          # poles lashed one above the other
                q = min(top, z + 1.35)
                rod((x + dx + chance.uniform(-.015, .015), OY + dy, z), (x + dx * 0.92, OY + dy * 0.95, q + 0.1), 0.014, 'woodup')
                z = q
    for i in range(1, 6):
        z = top * i / 5 - 0.12
        for dy in (-r, r):
            rod((x - r - 0.08, OY + dy, z), (x + r + 0.08, OY + dy, z + chance.uniform(-.02, .02)), 0.011, 'wood')
        for dx in (-r, r):
            rod((x + dx, OY - r - 0.06, z + 0.02), (x + dx, OY + r + 0.06, z + 0.02), 0.011, 'wood')
        box(x - r, OY + 0.19, 2 * r, 0.13, 0.012, 'woodpale', z=z + 0.028, bevel=0)
        if i < 5:
            ladder(x + (-0.24 if i % 2 else 0.12), OY + 0.36, top / 5, 0.1, 0.06, z=z + 0.03)
    ladder(x + 0.12, OY + 0.42, top / 5 - 0.1, 0.11, 0.08)
