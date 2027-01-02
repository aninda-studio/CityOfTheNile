# SPDX-License-Identifier: GPL-3.0-or-later
"""Religion: shrine, temple, cemetery, each with the early form it had. Evidence: docs/research/visual/religion-works.md."""
import math

import numpy as np

from nile import *
from nile import stage
from nile.weather import field

custom('graveclay', base='#c3a67a', shade='#a5885d', light='#d5bc95', bump=0.9, grain=18)
custom('gravesand', base='#cbb080', shade='#ad905f', light='#dcc59c', bump=1.0, grain=20)
custom('pinkplaster', base='#dcc7ae', shade='#c2a68a', light='#e9dac6', kind='plaster', bump=0.3)
custom('templestone', base='#cdb088', shade='#ae8f66', light='#ddc6a2', kind='stone', bricks=(0.28, 0.12, 0.005, 0.30), bump=0.4)
custom('templeworn', base='#d6bf9b', shade='#b9a07a', light='#e3d1b2', kind='stone', bump=0.5)
custom('fresh', base='#a88a5f', shade='#8a6d47', light='#c0a47a', bump=1.0, grain=22)


def _own():
    """On a site of its own a model says what stands; the kit would cut it off at a height."""
    return stage.only('site') if state().startswith('site') else stage.only('solid')


def _step():
    """Which of the four pictures of the building site is being taken, or 9 for the finished thing."""
    return int(state()[4]) if state().startswith('site') else 9


# ---------------------------------------------------------------- reed huts


def _shell(at, m, nu=14, nv=16, thick=0.014, name='roof'):
    """A curved skin of matting: `at(u, v)` gives a point for u, v from 0 to 1."""
    v, f = [], []
    n = nu + 1
    for lay in (0, 1):
        for j in range(nv + 1):
            for i in range(n):
                x, y, z = at(i / nu, j / nv)
                v.append((x, y, z - lay * thick))
    for lay in (0, 1):
        o = lay * n * (nv + 1)
        f += [(o + j * n + i, o + j * n + i + 1, o + (j + 1) * n + i + 1, o + (j + 1) * n + i) for j in range(nv) for i in range(nu)]
    rim = list(range(nu)) + [nu + n * j for j in range(nv)] + [n * (nv + 1) - 1 - i for i in range(nu)] + [n * (nv - j) for j in range(nv)]
    low = n * (nv + 1)
    f += [(a, rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)] + low, a + low) for i, a in enumerate(rim)]
    return mesh(v, f, m, smooth=True, name=name)


def _ribs(at, us, vs, c):
    """The palm ribs of such a roof lying over the mats, and the cords that hold them."""
    for u in us:
        tube([tuple(p + (0.008 if k == 2 else c.uniform(-.004, .004)) for k, p in enumerate(at(u, j / 12))) for j in range(13)], 0.0085, 'woodup', n=5)
    for v in vs:
        tube([tuple(p + (0.016 if k == 2 else 0) for k, p in enumerate(at(i / 10, v))) for i in range(11)], 0.005, 'rope', n=4)


def _reed_wall(p, q, h, c, bars=3):
    """A wall of reeds bound together, with laths across it in level bars."""
    fence([p, q], h, 'reedx', post=0.013, step=0.24)
    for i in range(bars):
        z = h * (0.2 + 0.6 * i / max(1, bars - 1))
        off = 0.022 if abs(p[1] - q[1]) < 0.01 else 0
        rod((p[0], p[1] + off, z), (q[0], q[1] + off, z + c.uniform(-.006, .006)), 0.009, 'wood')


def _emblem(x, y, h):
    """The pole in the middle of the yard with its two streamers. Which god's sign it bore is not known here."""
    rod((x, y, 0), (x, y, h), 0.016, 'woodup', r2=0.012)
    rod((x - 0.07, y, h - 0.05), (x + 0.07, y, h - 0.05), 0.009, 'wood')
    reed_bundle(x, y, 0.13, 0.022, 'reed', z=h - 0.03, up=True)
    for q in (-0.055, 0.055):
        sheet([(x + q, y, h - 0.06), (x + q + 0.022, y + 0.004, h - 0.06), (x + q + 0.075, y + 0.01, h - 0.27), (x + q + 0.06, y + 0.006, h - 0.28)], 'linen', 0.004, 5, ripple=0.004)


@model('shrineEarly', 2, 2, variants=2, uneven=0.5, site='own')
def shrine_early():
    """Posts, reeds and mats: a hut behind a low fence, two poles with pennants before it."""
    v = variant()
    c = rng()
    with mirrored(v == 1), _own():
        gate = (0.72, 1.12)
        stage.door((gate[0] + gate[1]) / 2, 1.76)
        # the fenced yard, bent where it follows the ground
        if v == 0:
            line = [(gate[0], 1.74), (0.34, 1.72), (0.16, 1.52), (0.15, 0.5), (0.3, 0.2), (1.05, 0.13), (1.72, 0.2), (1.85, 0.6), (1.84, 1.5), (1.66, 1.72), (gate[1], 1.76)]
        else:
            line = [(gate[0], 1.76), (0.2, 1.76), (0.17, 1.0), (0.19, 0.24), (1.0, 0.18), (1.84, 0.22), (1.82, 1.05), (1.84, 1.70), (gate[1], 1.76)]
        n = _step()                 # no brick here: poles first, then the reeds between them, the mats last
        if n >= 3:
            fence(line, 0.2, 'reedx')
        elif n == 2:
            fence(line[:6], 0.2, 'reedx')
        if 1 <= n <= 2:
            for px, py in line if n == 1 else line[6:]:
                rod((px, py, 0), (px + c.uniform(-.02, .02), py, 0.23), 0.012, 'woodup')
        if n < 9:
            with stage.only('site'):
                for i in range(4 if n < 3 else 2):
                    reed_bundle(1.40 + c.uniform(-.03, .03), 1.28 + i * 0.075, 0.44, 0.036, 'reed', c.uniform(-7, 7))
                for i in range(5 - n):
                    rod((0.36, 1.18 + i * 0.05, 0.02), (0.98, 1.16 + i * 0.055, 0.02), 0.017, 'trunk')
                rope_coil(0.72, 1.44, 0.045)
                if n == 0:
                    stakes(0.2, 0.2, 1.6, 1.5, 0.8, 0.09)
                else:
                    person(1.18, 1.56, 'bundle', 'e', wear='loin')
                    if n < 3:
                        person(0.50, 1.40, 'hoe', 'n', wear='loin', holds='hoe')
        # the hut
        x, y, w, d = (0.36, 0.44, 0.98, 0.52) if v == 0 else (0.82, 0.38, 0.72, 0.62)
        h = 0.40 if v == 0 else 0.44
        stage.mass(x, y, w, d, 0.62, True)
        if n >= 1:
            for px, py in ((x, y), (x + w, y), (x, y + d), (x + w, y + d)):
                rod((px, py, 0), (px, py, h + (0.02 if v == 0 else 0.36)), 0.022, 'woodup', r2=0.017)
        dx, dw = x + w * 0.5 - 0.13, 0.26       # the first hut is entered from its east end, the second from the south
        if n >= 2:
            _reed_wall((x, y), (x, y + d), h, c)
            _reed_wall((x, y), (x + w, y), h, c)
            for a, b in (((dx, y + d), (dx + dw, y + d)) if v else ((x + w, y + 0.13), (x + w, y + d - 0.13))):
                rod((a, b, 0), (a, b, h + 0.02), 0.014, 'woodup')
        if n >= 3:
            if v:
                _reed_wall((x + w, y), (x + w, y + d), h, c)
                _reed_wall((x, y + d), (dx, y + d), h, c)
                _reed_wall((dx + dw, y + d), (x + w, y + d), h, c)
            else:
                _reed_wall((x, y + d), (x + w, y + d), h, c, 4)

        def hump(s, t):             # the southern outline: a hump over the front that falls away to the back
            u = 1 - s               # 0 at the front
            rise = 0.33 * math.sin(math.pi * min(1.0, 0.16 + 0.84 * u ** 0.62)) ** 0.9 if u > 0.0 else 0.10
            side = 1 - 0.16 * abs(2 * t - 1) ** 2.4
            return x - 0.05 + (w + 0.13) * s, y - 0.045 + (d + 0.09) * t, h + 0.015 + max(rise, 0.012) * side - 0.02 * abs(2 * t - 1) ** 2

        def round_(s, t):           # the northern one: a round vault between tall corner posts
            a = math.pi * s
            return x + w / 2 - (w / 2 - 0.01) * math.cos(a), y - 0.02 + (d + 0.05) * t, h + 0.27 * math.sin(a) ** 0.8
        at = round_ if v else hump
        if n >= 3:
            _ribs(at, (0.12, 0.3, 0.5, 0.7, 0.88) if v else [i / 10 for i in range(11)], (0.12, 0.42, 0.72, 0.96), c)
        with core():
            rod((x - 0.04, y + d + 0.01, h), (x + w + 0.04, y + d + 0.01, h), 0.016, 'wood')
            _shell(at, 'reed', nu=22)
            m = 22                  # the round of the roof is closed with matting down to the wall
            pts = [at(i / m, 0.93) for i in range(m + 1)] + ([] if v else [(x + w + 0.03, 0, h), (x - 0.03, 0, h)])
            mesh([(a, y + d + 0.004, b) for a, _, b in pts] + [(a, y + d - 0.012, b) for a, _, b in pts], [tuple(range(len(pts))), tuple(range(len(pts), 2 * len(pts)))], 'reedx', name='gable')
            if v == 1:
                box(dx + 0.01, y + d - 0.012, dw - 0.02, 0.012, h, 'dark', bevel=0)
                for z in (0.09, 0.17):
                    half = (w / 2 - 0.03) * math.sqrt(max(0.05, 1 - (z / 0.27) ** 2))
                    rod((x + w / 2 - half, y + d + 0.014, h + z), (x + w / 2 + half, y + d + 0.014, h + z), 0.008, 'wood')
        with fragile():             # the mat of the door, rolled up over it
            if v:
                rod((dx - 0.02, y + d + 0.035, h - 0.045), (dx + dw + 0.02, y + d + 0.035, h - 0.05), 0.026, 'reedx', n=10)
            for px in (gate[0] - 0.03, gate[1] + 0.03):
                mast(px, 1.80, 0.98 + c.uniform(-0.05, 0.05), 'linen', r=0.015, length=0.17, tip=None)
        with core():
            _emblem(1.50 if v == 0 else 1.12, 1.06 if v == 0 else 1.36, 0.74)
        with item():                # what people bring: food in pots, a few small figures on a mat
            mat_on_ground(x + 0.03, y + d + 0.10, 0.24, 0.15, 'reedx')
            for i, m in enumerate(('turquoise', 'linen', 'pot')):
                lathe(x + 0.08 + i * 0.06, y + d + 0.17 + c.uniform(-.02, .02), [(0.013, 0), (0.010, 0.02), (0.012, 0.034), (0.006, 0.04), (0.009, 0.05), (0.003, 0.058)], m, 0.007, n=8)
            jars([(x + w - 0.08, y + d + 0.13), (x + w + 0.02, y + d + 0.17), (x + w - 0.02, y + d + 0.24)], 'pot', 0.8)
            bowl(x + w - 0.2, y + d + 0.2, 0.045, 'potblack', full='grain')
            jar(1.68 if v == 0 else 0.4, 0.44, 1.25, 'pot')
            jar(1.70 if v == 0 else 0.36, 0.58, 1.0, 'potpale')
            for i in range(9):      # bones of the last feast by the fence
                px, py, a = c.uniform(1.5, 1.72), c.uniform(1.5, 1.66), c.uniform(0, 3.1)
                rod((px, py, 0.006), (px + 0.045 * math.cos(a), py + 0.03 * math.sin(a), 0.008), 0.006, 'horn', n=5)
        with working():
            person(1.28 if v == 0 else 0.92, 1.12 if v == 0 else 1.4, 'pour', 'e', holds='jar', wear='loin')
            person(0.93, 1.88, 'hands', 'n', holds='basket', woman=True)


# ---------------------------------------------------------------- the small shrine of brick

def _pedestal(x, y, w=0.2, h=0.12, m='plaster', full=True):
    box(x - w * 0.62, y - w * 0.62, w * 1.24, w * 1.24, h * 0.3, 'mudplain', bevel=0.012)
    box(x - w / 2, y - w / 2, w, w, h, m, bevel=0.012)
    if full:
        with item():
            loaf(x - w * 0.22, y - w * 0.1, h, 0.022)
            loaf(x - w * 0.02, y - w * 0.18, h, 0.02)
            loaf(x + w * 0.1, y + w * 0.2, h, 0.026, 'round')
            bowl(x + w * 0.26, y - w * 0.12, 0.028, 'pot', z=h, full='dates')


@model('shrine', 2, 2, variants=2)
def shrine():
    """One or two small brick rooms behind a little court with a pedestal, grain bins beside them."""
    c = rng()
    if variant() == 0:              # a white room at the back of a court, stores against its side
        court(0.14, 0.86, 1.56, 0.98, 0.27, 'mud', gate=(0.86, 0.32), sides='wes')
        walls(0.60, 0.26, 0.80, 0.66, 0.60, 'plaster', door=(0.29, 0.21, 0.37), frame='wood', beams=0)
        walls(0.14, 0.36, 0.47, 0.60, 0.40, 'mud', windows=((0.2, 0.30),), beams=3)
        low_wall(1.38, 0.80, 0.32, 0.07, 0.27)
        silo(1.60, 0.56, 0.15, 0.42, hatch=False)
        silo(1.84, 0.80, 0.125, 0.34, 'mudplain', hatch=False)
        silo(1.80, 0.28, 0.13, 0.36, hatch=False)
        # the niche of three little walls in which the gifts are laid
        for a in ((0.22, 1.30, 0.05, 0.26), (0.22, 1.30, 0.24, 0.05), (0.22, 1.51, 0.24, 0.05)):
            box(*a, 0.13, 'plaster', bevel=0.01)
        with item():
            for i, m in enumerate(('turquoise', 'horn', 'pot', 'turquoise')):
                lathe(0.31 + (i % 2) * 0.06, 1.38 + (i // 2) * 0.07, [(0.012, 0), (0.010, 0.02), (0.012, 0.034), (0.005, 0.04), (0.009, 0.05), (0.003, 0.056)], m, 0.006, n=8)
            for i in range(5):
                a = c.uniform(0, 3)
                px, py = c.uniform(0.44, 0.56), c.uniform(1.36, 1.5)
                rod((px, py, 0.006), (px + 0.04 * math.cos(a), py + 0.03 * math.sin(a), 0.008), 0.006, 'horn', n=5)
            jars([(1.52, 1.0), (1.42, 0.98), (1.54, 1.12)])
            jar(0.24, 1.08, 1.2, 'potpale')
            basket(0.36, 1.10, full='bread')
        _pedestal(1.06, 1.32)
        with fragile():
            rod((0.87, 0.945, 0.40), (1.13, 0.945, 0.395), 0.026, 'reedx', n=10)      # the door mat rolled up
            box(0.24, 0.46, 0.24, 0.3, 0.008, 'reedx', z=0.405, bevel=0.002, turn=4)   # a mat with dates drying on the store
            for i in range(26):
                ball(0.27 + c.uniform(0, 0.17), 0.51 + c.uniform(0, 0.2), 0.418, 0.011, 'dates', n=6)
        with working():
            person(1.06, 1.12, 'offer', 's', holds='tray', wear='priest')
            person(1.20, 1.72, 'bow', 'n', woman=True)
    else:                           # one broad room entered round a corner, its court beside the way in
        walls(0.14, 0.22, 1.70, 0.74, 0.56, 'plaster', windows=((1.02, 0.42), (1.36, 0.42)), beams=0)
        walls(0.14, 0.90, 0.58, 0.62, 0.42, 'mud', door=(0.18, 0.21, 0.36), beams=4)
        court(0.68, 0.90, 1.16, 0.94, 0.25, 'mud', gate=(0.14, 0.30), sides='wes')
        silo(1.64, 1.12, 0.14, 0.38, hatch=True)
        with core():                # the stepped platform within lifts the roof at its back
            block(0.62, 0.30, 0.62, 0.30, 0.12, 'plaster', z=0.56)
            box(0.65, 0.33, 0.56, 0.24, 0.012, 'mudroof', z=0.68, bevel=0.003)
        _pedestal(1.22, 1.36, 0.22, 0.10)
        ladder(1.44, 1.10, 0.68, lean=0.13)
        with item():
            jars([(0.82, 1.04), (0.92, 1.02), (0.84, 1.14)])
            tall_jar(1.70, 1.66)
            tall_jar(1.62, 1.72, 0.9)
            basket(1.50, 1.70, full='grain')
        with fragile():
            box(1.42, 0.40, 0.30, 0.34, 0.008, 'reed', z=0.565, bevel=0.002, turn=-3)
            rod((0.30, 0.44, 0.60), (0.30, 0.80, 0.60), 0.03, 'reed', n=10)             # a spare mat, rolled
            rod((0.30, 1.545, 0.385), (0.55, 1.545, 0.38), 0.024, 'reedx', n=10)
        with working():
            person(1.22, 1.60, 'pour', 'n', holds='jar', wear='priest')
            person(0.46, 1.72, 'hands', 'n', holds='tray', phase=0.3)


# ---------------------------------------------------------------- temples

@model('templeEarly', 4, 5)
def temple_early():
    """A town's temple before stone: plastered brick, a court with a pedestal, a small high room at the back, bins and ovens."""
    c = rng()
    # the wall round it all, older on the west side, and the way in
    low_wall(0.12, 0.16, 3.76, 0.12, 0.44)
    low_wall(0.12, 0.27, 0.12, 4.30, 0.40)
    low_wall(3.76, 0.27, 0.12, 4.30, 0.46)
    low_wall(0.12, 4.48, 1.60, 0.13, 0.42, 'plaster')
    low_wall(2.30, 4.48, 1.58, 0.13, 0.42, 'plaster')
    block(1.62, 4.40, 0.20, 0.28, 0.62, 'plaster', lean=0.012)
    block(2.22, 4.40, 0.20, 0.28, 0.62, 'plaster', lean=0.012)
    stage.door(2.02, 4.70)
    # god's house: the small high room, the broad room before it
    walls(1.52, 0.36, 0.98, 0.72, 0.98, 'plaster')
    walls(0.98, 1.00, 2.06, 0.66, 0.74, 'plaster', door=(0.89, 0.26, 0.46), windows=((0.36, 0.56), (1.58, 0.56)))
    walls(0.98, 0.42, 0.56, 0.60, 0.60, 'mud')
    walls(2.48, 0.42, 0.56, 0.60, 0.56, 'mud')
    with core():
        for x in (1.70, 2.22):
            box(x, 0.66, 0.09, 0.09, 0.01, 'dark', z=0.98, bevel=0)
    # its court
    court(0.98, 1.62, 2.06, 1.62, 0.36, 'plaster', gate=(0.84, 0.38), thick=0.09, sides='wes')
    _pedestal(2.02, 2.36, 0.34, 0.17)
    # stores along the west wall, one of them built on later
    walls(0.22, 0.42, 0.66, 0.92, 0.46, 'mud', beams=4)
    walls(0.22, 1.36, 0.60, 0.78, 0.40, 'mud', door=(0.20, 0.20, 0.33), beams=4)
    # grain bins along the east wall, filled from a brick stair
    for x, y, r, h, m in ((3.41, 0.62, 0.27, 0.50, 'plasterwarm'), (3.44, 1.22, 0.27, 0.54, 'plasterwarm'), (3.40, 1.80, 0.25, 0.47, 'mudplain'), (3.49, 2.28, 0.19, 0.36, 'plasterwarm')):
        silo(x, y, r, h, m)
    # the house of those on duty
    walls(0.24, 3.52, 0.86, 0.66, 0.44, 'mud', door=(0.52, 0.20, 0.32), windows=((0.18, 0.31),), beams=5)
    stair(1.10, 3.56, 0.17, 0.60, 0.46)
    # the bakery: two ovens under a shade
    oven(3.52, 3.08, 0.12, 0.2)
    oven(3.24, 2.98, 0.10, 0.17, lit=False)
    low_wall(3.12, 2.76, 0.64, 0.07, 0.26)
    with fragile():
        pole_shade(3.02, 3.58, 0.60, 0.42, 0.40, slope=0.03)
        sheet([(0.32, 3.62, 0.462), (0.70, 3.60, 0.462), (0.72, 4.0, 0.462), (0.34, 4.02, 0.462)], 'reedx', 0.007)
        for i in range(30):
            ball(0.38 + c.uniform(0, 0.28), 3.67 + c.uniform(0, 0.28), 0.478, 0.012, 'dates', n=6)
        rod((1.88, 1.70, 0.505), (2.14, 1.70, 0.50), 0.028, 'reedx', n=10)
    with item():
        for i in range(14):         # bread moulds, whole and broken, thrown against the wall
            x, y = 3.10 + c.uniform(0, 0.5), 4.22 + c.uniform(0, 0.18)
            lathe(x, y, [(0.012, 0), (0.024, 0.03), (0.034, 0.062), (0.028, 0.062), (0.016, 0.02)], 'pot', n=10)
        for i in range(3):
            ball(3.0 + i * 0.09, 4.12, 0.02, 0.03, 'pot', rx=0.045, n=8)
        jars([(1.16, 1.84), (1.26, 1.80), (1.17, 1.95), (1.30, 1.90)], 'potpale')
        tall_jar(2.86, 1.82)
        tall_jar(2.78, 1.80, 0.92)
        tall_jar(2.88, 1.93, 0.96)
        table(2.60, 3.86, 0.34, 0.16)
        for i in range(4):
            loaf(2.65 + i * 0.075, 3.94, 0.118)
        basket(3.12, 1.62, full='grain')
        basket(3.16, 2.02)
        sack(3.14, 2.46)
        sack(3.24, 2.54)
        quern(2.60, 3.62)
        jars([(0.40, 2.36), (0.50, 2.30), (0.36, 2.48)])
        reed_bundle(0.55, 2.86, 0.42, 0.045, 'reed', 84)
        reed_bundle(0.66, 2.86, 0.42, 0.04, 'reed', 92)
        logs(0.30, 3.26, 0.32, 0.022, 2)
    with working():
        person(2.02, 2.66, 'pour', 'n', holds='jar', wear='priest')
        person(1.70, 2.34, 'offer', 'e', holds='tray', wear='priest')
        person(2.02, 3.46, 'hands', 'n', holds='basket', phase=0.2)
        person(1.92, 4.10, 'head', 'n', holds='jar', phase=0.5)
        person(3.10, 1.36, 'scoop', 'e', holds='basket', wear='loin')
        person(3.06, 1.86, 'write', 'e', wear='long')
        person(3.26, 3.36, 'bake', 'e', woman=True)
        person(2.40, 4.04, 'hands', 's', holds='tray', wear='priest', phase=0.7)


BARS = ('blue', 'red', 'blue', 'green', 'blue', 'red')


@model('temple', 4, 5, margin=(0.35, 1.4, 1.5, 0.35), uneven=0.45)
def temple():
    """A small stone temple of Hatshepsut's time inside a whitewashed brick wall, after the Small Temple at Medinet Habu."""
    S = 'templestone'
    c = rng()
    # the wall of brick, white outside and brown on its top
    t, h = 0.24, 0.46
    for a in ((0.08, 0.12, 3.84, t), (0.08, 0.34, t, 4.0), (3.68, 0.34, t, 4.0), (0.08, 4.32, 1.62, t), (2.30, 4.32, 1.62, t)):
        block(*a, h, 'plaster', bevel=0.02)
        with core():
            box(a[0] + 0.012, a[1] + 0.012, a[2] - 0.024, a[3] - 0.024, 0.014, 'mudroof', z=h, bevel=0.005)
    block(1.66, 4.28, 0.68, 0.32, 0.66, 'plaster', lean=0.01, bevel=0.02)
    doorway(1.87, 4.60, 0.25, 0.50, 'limeplain')
    # the stone house on its plinth
    p, top = 0.13, 0.92
    x, y, w, d = 1.02, 0.56, 1.96, 2.56
    slab(x - 0.12, y - 0.10, w + 0.24, d + 0.20, S, h=p, joints=0.55)
    b, q = 1.16, 0.13               # the rear house: six rooms behind stone walls
    for a in ((x, y, 0.72, q), (x + 0.72, y, w - 0.72, q), (x, y + b - q, 0.80, q), (x + w - 0.80, y + b - q, 0.80, q), (x, y + q, q, b - 2 * q), (x + w - q, y + q, q, b - 2 * q),
              (x + 0.62, y + q, 0.09, b - 2 * q), (x + w - 0.71, y + q, 0.09, b - 2 * q), (x + q, y + 0.56, 0.42, 0.09), (x + w - 0.13 - 0.42, y + 0.56, 0.42, 0.09), (x + 0.71, y + 0.62, w - 1.42, 0.09)):
        block(*a, top, S, z=p, bevel=0.01)
        if stage.now.feet:
            stage.now.feet.pop()    # it stands on its plinth, not in mud
    with core():
        box(x + 0.05, y + 0.05, w - 0.1, b - 0.1, 0.13, S, z=p + top - 0.13, bevel=0)
        box(x + 0.50, 1.70, w - 1.0, 0.76, top - 0.02, S, z=p, bevel=0.01)          # the room of the god's boat
        relief(x + 0.52, 2.46, 0.30, p + 0.12, 0.50, 'offering', 'e')
        relief(x + w - 0.82, 2.46, 0.30, p + 0.12, 0.50, 'offering', 'w')
        box(2.0 - 0.13, 2.45, 0.26, 0.02, 0.56, 'dark', z=p, bevel=0)
    a = 0.095                       # half a pillar: they are square, 0.875 m wide
    for px in (x + a, x + 0.58, x + w - 0.58, x + w - a):
        column(px, y + d - a, top - 0.06, a, 'plain', S, z=p)
    for j in range(3):
        for px in (x + a, x + w - a):
            column(px, 1.86 + j * 0.40, top - 0.06, a, 'plain', S, z=p)
    for q in (x + 2 * a, x + w - 0.58 + a):     # low walls with rounded tops between them
        box(q, y + d - a - 0.04, 0.58 - 3 * a, 0.075, 0.34, S, z=p, bevel=0.03)
    for j in range(4):
        for px in (x + a, x + w - a):
            box(px - 0.035, 1.72 + j * 0.40 - 0.10, 0.07, 0.24, 0.34, S, z=p, bevel=0.03)
    with core():
        box(x, 1.70, w, d - 1.14, 0.12, S, z=p + top - 0.12, bevel=0.008)
        cornice(x, y + d, w, p + top, d, S, h=0.17, out=0.055)
        n, z, face = 24, p + top, y + d
        for i in range(n):          # its bars of paint, broad enough to be told from the air
            px, pw = x + w * (i + 0.14) / n, w / n * 0.72
            mesh([(px, face + 0.010, z + 0.030), (px + pw, face + 0.010, z + 0.030), (px + pw, face + 0.047, z + 0.142), (px, face + 0.047, z + 0.142)], [(0, 1, 2, 3)], BARS[i % 6], name='paint')
        n = 8
        for i in range(n):          # the long roof slabs, some of them mended with mortar
            yy = y + 0.06 + (d - 0.12) * i / n
            for k in range(3 if i % 2 else 2):
                m = 3 if i % 2 else 2
                box(x + 0.06 + (w - 0.12) * k / m + 0.004, yy + 0.004, (w - 0.12) / m - 0.008, (d - 0.12) / n - 0.008, 0.02 + c.uniform(0, 0.006), S if (i * 2 + k) % 7 else 'templeworn', z=p + top, bevel=0.005)
        for px, py in ((1.44, 0.82), (2.52, 0.82), (1.44, 1.28), (2.52, 1.28)):     # light holes over the dark rooms
            box(px, py, 0.05, 0.12, 0.004, 'dark', z=p + top + 0.026, bevel=0)
    for i in range(6):              # the low ramp on the axis
        box(2.0 - 0.17, y + d + 0.09 + i * 0.062, 0.34, 0.064, p * (1 - (i + 0.5) / 6), S, bevel=0.004)
    # stores and bins between the stone and the brick
    walls(0.40, 0.44, 0.50, 0.72, 0.42, 'mud', beams=3)
    walls(0.40, 1.20, 0.50, 0.62, 0.40, 'mud', door=(0.15, 0.19, 0.31), beams=3)
    silo(0.61, 2.14, 0.23, 0.44)
    silo(0.60, 2.66, 0.23, 0.47)
    silo(0.58, 3.14, 0.20, 0.39, 'mudplain')
    walls(3.14, 0.44, 0.46, 1.10, 0.42, 'mud', beams=3)
    with fragile():
        pole_shade(3.20, 1.78, 0.34, 0.66, 0.38)
        rod((0.50, 0.56, 0.46), (0.50, 0.98, 0.46), 0.03, 'reed', n=10)
        box(3.20, 0.62, 0.30, 0.46, 0.008, 'reed', z=0.425, bevel=0.002, turn=3)
    with item():
        for j in range(5):
            tall_jar(3.24 + (j % 2) * 0.09, 1.90 + j * 0.10, c.uniform(0.9, 1.08))
        tall_jar(3.46, 1.94, 1.0)
        for i in range(4):
            basket(3.22 + (i % 2) * 0.14, 2.70 + (i // 2) * 0.14, full=('bread', 'grain', 'bread', None)[i])
        table(2.86, 3.46, 0.40, 0.18)
        for i in range(5):
            loaf(2.91 + i * 0.075, 3.54 + 0.03 * (i % 2), 0.118)
        for i in range(3):
            tall_jar(1.10 + i * 0.09, 3.36 + 0.02 * (i % 2), 0.9)
        jars([(0.44, 3.46), (0.54, 3.42), (0.46, 3.58)])
        sack(0.84, 2.36)
        sack(0.86, 2.50)
    with working():
        person(1.88, 3.74, 'hands', 'n', holds='tray', wear='priest', phase=0.3)
        person(1.46, 3.62, 'pour', 'n', holds='jar', wear='priest')
        person(2.62, 3.78, 'head', 'w', holds='basket', phase=0.4)
        person(0.88, 2.88, 'scoop', 'w', holds='basket', wear='loin')
        person(0.98, 3.44, 'write', 'w', wear='long')
        person(3.32, 3.52, 'lift', 'n', holds='basket')
        person(2.06, 4.80, 'shoulder', 'n', holds='sack', phase=0.2)
        person(1.72, 4.80, 'hands', 's', holds='tray', wear='priest', phase=0.6)


# ---------------------------------------------------------------- graves

def _mound(x, y, rx, ry, h, seed, m='graveclay', turn=0.0):
    """A low heap over a pit grave, slumped and wind-worn."""
    c = rng(f'mound{seed}')
    co, si, r = math.cos(math.radians(turn)), math.sin(math.radians(turn)), max(rx, ry) * 1.35
    keep_off(x - math.hypot(rx * co, ry * si), y - math.hypot(rx * si, ry * co), 2 * math.hypot(rx * co, ry * si), 2 * math.hypot(rx * si, ry * co), round=True)

    def height(X, Y):
        flat = np.stack([np.ravel(X), np.ravel(Y), np.zeros(X.size)], axis=1)
        big, fine = (field(flat, size, 90 + seed).reshape(X.shape) for size in (0.17, 0.045))
        u, v = (X - x) * co + (Y - y) * si, (Y - y) * co - (X - x) * si
        t = np.hypot(u / rx, v / ry) + 0.20 * big
        return h * np.cos(np.pi / 2 * np.clip(t, 0, 1.2)) * 1.05 + (0.007 * fine + 0.008 * big) * (t < 1) - 0.002
    terrain(x - r, y - r, 2 * r, 2 * r, height, m, cell=0.017, pit=True, name='mound')   # there is always an open grave, so the ground hides its rim
    for i in range(c.randrange(3, 8)):
        a, q = c.uniform(0, math.tau), c.uniform(0.5, 1.05)
        r = c.uniform(0.010, 0.022)
        ball(x + rx * q * math.cos(a), y + ry * q * math.sin(a), h * (1 - q) + 0.004, r, 'rock', rz=r * 0.7, n=7, rough=0.2, seed=i + seed)


def _open_grave(x, y, rx, ry, deep=0.2):
    """A grave just dug: an oval pit in clean desert, the dead in his mat with a few pots, not yet covered."""
    n = 26
    ring = [(x + rx * math.cos(math.tau * k / n), y + ry * math.sin(math.tau * k / n)) for k in range(n)]
    dig([(x + (a - x) * 0.97, y + (b - y) * 0.97) for a, b in ring])
    with stage.paving():
        v = [(x + (a - x) * 1.07, y + (b - y) * 1.07, 0.007) for a, b in ring] + [(a, b, 0.002) for a, b in ring]
        v += [(x + (a - x) * 0.92, y + (b - y) * 0.92, -deep * 0.8) for a, b in ring] + [(x + (a - x) * 0.7, y + (b - y) * 0.7, -deep) for a, b in ring]
        f = [(r * n + k, r * n + (k + 1) % n, (r + 1) * n + (k + 1) % n, (r + 1) * n + k) for r in range(3) for k in range(n)] + [tuple(range(3 * n, 4 * n))]
        mesh(v, f, 'fresh', smooth=False, name='pit')
    with working():                 # the dead curled up on its side, wrapped in a mat, on the day of the burial
        z = -deep + 0.045
        ball(x - rx * 0.12, y - ry * 0.05, z, 0.07, 'reedx', rx=rx * 0.42, ry=ry * 0.44, rz=0.055, n=14, rough=0.03)
        ball(x - rx * 0.44, y - ry * 0.16, z, 0.04, 'reedx', rx=0.05, ry=0.045, rz=0.045, n=10)
        for t in (-0.3, 0.0, 0.2):
            tube([(x + rx * t, y - ry * 0.05 + ry * 0.45 * math.cos(a), z + 0.056 * math.sin(a)) for a in [math.pi * i / 6 for i in range(7)]], 0.005, 'rope', n=4)
        jar(x + rx * 0.52, y - ry * 0.28, 0.62, 'pot', z=-deep)
        jar(x + rx * 0.60, y + ry * 0.12, 0.5, 'pot', z=-deep)
        bowl(x + rx * 0.36, y - ry * 0.52, 0.03, 'potpale', z=-deep)


@model('cemeteryEarly', 3, 3, uneven=0.3, site='own', hurt=False)      # on the desert no flood comes to it
def cemetery_early():
    """Pit graves under low heaps of desert gravel; one rich grave under a light roof of posts and mats."""
    c = rng()
    stage.door(1.5, 2.92)
    spots = [(0.36, 0.42, .25, .17, 20), (0.92, 0.32, .21, .15, -10), (0.42, 0.96, .23, .19, 60), (0.98, 0.84, .27, .18, 12), (0.30, 1.52, .20, .15, 80),
             (0.84, 1.42, .24, .17, -25), (0.40, 2.12, .26, .18, 8), (0.98, 1.96, .20, .15, 40), (1.42, 1.52, .22, .16, -5), (0.72, 2.62, .23, .16, -15),
             (2.52, 1.62, .24, .17, 30), (2.74, 1.18, .17, .13, 75), (2.62, 2.14, .22, .16, -20), (1.40, 2.10, .16, .12, 10), (2.28, 2.66, .20, .15, 5), (2.72, 2.62, .15, .12, 50)]
    n = _step()                     # a graveyard is not built: it fills, grave after grave
    with _own():
        for i, (x, y, rx, ry, a) in enumerate(spots[:(0, 4, 9, 14)[n]] if n < 9 else spots):
            _mound(x, y, rx * 1.08, ry * 1.08, 0.055 + 0.035 * c.random() + 0.10 * (rx - 0.15), i, 'graveclay' if i % 3 else 'gravesand', a)
        # the rich grave: a big pit, long filled, with posts round it and what is left of its roof
        x, y, w, d = 1.50, 0.42, 1.14, 0.66
        if n >= 2:
            stage.mass(x, y, w, d, 0.42, True)
            _mound(x + w / 2, y + d / 2, w * 0.46, d * 0.44, 0.09, 50, 'graveclay')
            posts = [(x + w * i / 4, yy) for yy in (y, y + d) for i in range(5)] + [(x, y + d / 2), (x + w, y + d / 2)]
            for px, py in posts:
                rod((px, py, 0), (px + c.uniform(-.015, .015), py + c.uniform(-.015, .015), 0.40 + c.uniform(-0.02, 0.05)), 0.02, 'woodup', r2=0.015)
    with core():
        for yy in (y, y + d):
            rod((x - 0.06, yy, 0.40), (x + w + 0.06, yy, 0.40), 0.015, 'wood')
        for i in range(7):
            rod((x + w * i / 6, y - 0.05, 0.418), (x + w * i / 6 + c.uniform(-.02, .02), y + d + 0.05, 0.418), 0.011, 'woodup')
    with fragile():
        z = 0.432
        sheet([(x - 0.05, y - 0.06, z), (x + 0.42, y - 0.05, z), (x + 0.41, y + d + 0.07, z), (x - 0.03, y + d + 0.05, z)], 'reed', 0.007, 10, 0.012, 0.004)
        sheet([(x + 0.38, y - 0.05, z + 0.008), (x + 0.80, y - 0.06, z + 0.008), (x + 0.79, y + d + 0.04, z + 0.008), (x + 0.37, y + d + 0.06, z + 0.008)], 'reedx', 0.007, 10, 0.014, 0.004)
        sheet([(x + 0.83, y - 0.05, z), (x + w + 0.05, y - 0.06, z), (x + w + 0.06, y + d * 0.62, z), (x + 0.84, y + d * 0.50, z - 0.03)], 'thatch', 0.007, 8, 0.02, 0.005)
    with item():
        jars([(1.66, 1.20), (1.76, 1.24), (2.30, 1.19)], 'pot', 0.85)
        bowl(1.90, 1.22, 0.045, 'potblack')
        for px, py in ((0.62, 0.62), (0.66, 1.15), (1.18, 1.62), (2.40, 1.90), (0.62, 2.36)):
            jar(px, py, c.uniform(0.6, 0.85), c.choice(('pot', 'pot', 'potpale')))
        bowl(0.70, 1.22, 0.04, 'pot')
        ball(1.08, 2.22, 0.03, 0.032, 'pot', rx=0.05, n=9)       # a pot fallen over
    if n < 9:
        with stage.only('site'):
            person(2.10, 2.12, 'hoe', 'w', holds='hoe', wear='loin')
            if n == 0:
                stakes(0.15, 0.15, 2.7, 2.7, 0.9, 0.09)
    _open_grave(1.86, 2.28, 0.27, 0.20)
    with _own():
        heap(2.20, 2.38, 0.17, 0.10, 'fresh', rough=0.05, seed=4, squash=0.8)
    with item():
        basket(2.10, 2.60)
        rod((1.62, 2.58, 0.012), (1.92, 2.66, 0.012), 0.011, 'woodup')
    with working():
        person(2.06, 2.12, 'hoe', 'w', holds='hoe', wear='loin')
        person(1.62, 2.72, 'mourn', 'n', woman=True)
        person(1.16, 2.62, 'hands', 'e', holds='jar', woman=True, phase=0.2)


def _tomb(x, y, w, d, h, m='plaster', court_=False, jars_=0, slit=True):
    """A low bench of brick over a grave, filled with sand, two slits in the side where the food is laid."""
    c = rng(f'tomb{x:.2f}{y:.2f}')
    block(x, y, w, d, h, m, lean=0.012, bevel=0.014)
    with core():                    # the fill shows where the coat of the top has gone
        box(x + 0.035, y + 0.035, w - 0.07, d - 0.07, 0.008, 'mudroof' if m != 'mud' else 'sand', z=h - 0.004, bevel=0.003)
    if slit:
        for t, s in ((0.24, 0.028), (0.72, 0.04)):
            box(x + w * t, y + d - 0.024, s, 0.028, h * 0.74, 'dark', z=0.012, bevel=0)
            box(x + w * t - 0.012, y + d - 0.024, s + 0.024, 0.032, 0.014, m, z=0.012 + h * 0.74, bevel=0.003)
    if court_:
        q = x + w * 0.72 + 0.02
        for a in ((q - 0.17, y + d, 0.035, 0.20), (q + 0.135, y + d, 0.035, 0.20), (q - 0.17, y + d + 0.18, 0.12, 0.035)):
            box(*a, 0.075, m, bevel=0.008)
    with item():
        for i in range(jars_):      # rough jars leaning against the wall, heaped where they were left
            jar(x - 0.05 - 0.055 * (i % 2) + c.uniform(-.01, .01), y + 0.06 + 0.05 * i, c.uniform(0.6, 0.8), 'potpale' if i % 3 else 'pot')


def _dome(x, y, r, h, m='mudplain', beehive=False):
    """A tiny domed tomb, of brick smoothed with desert clay."""
    if beehive:
        lathe(x, y, [(r, 0), (r * 0.98, h * 0.3), (r * 0.80, h * 0.34), (r * 0.76, h * 0.62), (r * 0.55, h * 0.66), (r * 0.48, h * 0.88), (r * 0.2, h), (0.003, h * 1.02)], m, n=24)
    else:
        lathe(x, y, [(r, 0), (r * 0.99, h * 0.2), (r * 0.90, h * 0.5), (r * 0.70, h * 0.76), (r * 0.40, h * 0.94), (0.003, h)], m, n=24)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    box(x - 0.022, y + r * 0.93, 0.044, 0.03, h * 0.42, 'dark', z=0.01, bevel=0)


def _slab_stone(x, y, w, h, m='limerough', turn=0.0):
    """A rough upright slab with nothing on it that can be read from here."""
    box(x - w / 2, y - 0.018, w, 0.034, h, m, turn=turn, tilt=rng(f'slab{x}').uniform(-5, 5), bevel=0.01)


def _tree_pit(x, y, seed):
    """A pit filled with river mud, a brick kerb round it, a small tree."""
    for a in ((-0.13, -0.13, 0.26, 0.04), (-0.13, 0.09, 0.26, 0.04), (-0.13, -0.13, 0.04, 0.26), (0.09, -0.13, 0.04, 0.26)):
        box(x + a[0], y + a[1], a[2], a[3], 0.03, 'mudplain', bevel=0.008)
    box(x - 0.1, y - 0.1, 0.2, 0.2, 0.012, 'silt', bevel=0)
    with fragile():
        tree(x, y, 0.55, 0.26, 'acacia', seed=seed)


@model('cemetery', 3, 3, variants=2, uneven=0.8, hurt=False)
def cemetery():
    """Low benches of whitewashed brick, small domes, a vaulted chapel, solid little tombs packed in between."""
    c = rng()
    stage.door(1.5, 2.92)
    with mirrored(variant() == 1):
        if variant() == 0:
            vault(1.72, 0.62, 0.62, 0.78, 0.50, side=0.24, m='mudplain', front='plaster', door=(0.20, 0.34), rings=0)
            court(1.62, 1.38, 0.82, 0.62, 0.13, 'plaster', gate=(0.28, 0.24), thick=0.055, sides='wes')
            _tree_pit(2.66, 1.72, 3)
            with core():
                box(1.80, 1.445, 0.10, 0.03, 0.18, 'limeplain', bevel=0.006)
            _tomb(0.20, 0.30, 0.74, 0.40, 0.20, 'plaster', True, 5)
            _tomb(1.06, 0.26, 0.46, 0.30, 0.15, 'pinkplaster')
            _tomb(0.24, 1.12, 0.62, 0.36, 0.17, 'plaster', False, 3)
            _tomb(1.00, 1.00, 0.44, 0.25, 0.13, 'mud')
            _tomb(0.18, 1.90, 0.52, 0.32, 0.14, 'pinkplaster', True)
            _tomb(0.76, 1.74, 0.40, 0.26, 0.12, 'plaster')
            _tomb(1.20, 1.72, 0.26, 0.19, 0.09, 'mud', slit=False)
            _tomb(0.94, 0.70, 0.24, 0.18, 0.09, 'mud', slit=False)
            _tomb(2.46, 0.72, 0.36, 0.25, 0.11, 'mud', slit=False)
            _tomb(2.48, 1.10, 0.34, 0.24, 0.10, 'plaster', slit=False)
            _dome(1.12, 1.40, 0.14, 0.19)
            _dome(1.38, 1.44, 0.12, 0.15, 'plasterwarm')
            _dome(0.98, 2.26, 0.16, 0.24, 'mudplain', True)
            _dome(0.36, 2.56, 0.15, 0.18, 'plasterwarm')
            _dome(2.60, 0.40, 0.17, 0.22, 'mudplain')
            for i, (x, y, a) in enumerate(((1.36, 2.30, 10), (0.70, 2.66, -20), (2.70, 2.10, 70))):
                _mound(x, y, 0.19, 0.13, 0.06, i, 'graveclay', a)
            _slab_stone(1.44, 0.66, 0.10, 0.15, turn=4)
            _slab_stone(0.60, 2.42, 0.09, 0.13)
            grave = (2.06, 2.50)
        else:
            _tomb(0.22, 0.34, 1.06, 0.56, 0.26, 'plaster', True, 8)
            vault(1.48, 0.44, 0.42, 0.56, 0.36, side=0.17, m='mudplain', front='plaster', door=(0.15, 0.25))
            vault(1.96, 0.50, 0.36, 0.48, 0.29, side=0.14, m='mudplain', front='mudplain', door=(0.12, 0.2))
            _dome(2.62, 0.46, 0.19, 0.27, 'mudplain', True)
            _dome(2.66, 0.94, 0.15, 0.19, 'plasterwarm')
            _dome(2.40, 0.90, 0.11, 0.13)
            _tomb(0.24, 1.36, 0.54, 0.34, 0.15, 'mud', False, 2)
            _tomb(0.82, 1.14, 0.24, 0.17, 0.08, 'mud', slit=False)
            _tomb(1.42, 1.54, 0.26, 0.18, 0.09, 'plaster', slit=False)
            _tomb(0.86, 1.42, 0.46, 0.30, 0.14, 'plaster', True)
            _tomb(1.56, 1.28, 0.40, 0.26, 0.12, 'pinkplaster')
            _tomb(2.10, 1.24, 0.52, 0.32, 0.15, 'plaster')
            _dome(0.32, 2.06, 0.14, 0.17)
            _dome(0.60, 2.18, 0.17, 0.22, 'plasterwarm')
            _tomb(0.92, 1.98, 0.38, 0.25, 0.11, 'plaster', slit=False)
            _dome(1.52, 1.90, 0.15, 0.20, 'mudplain', True)
            _tomb(2.28, 1.86, 0.46, 0.28, 0.13, 'mud')
            for i, (x, y, a) in enumerate(((0.40, 2.62, 10), (0.98, 2.56, -20), (2.66, 2.48, 60), (1.98, 1.80, 0))):
                _mound(x, y, 0.19, 0.13, 0.06, i, 'graveclay', a)
            _slab_stone(1.42, 1.62, 0.10, 0.14, turn=-5)
            _slab_stone(2.70, 1.70, 0.09, 0.12)
            grave = (1.96, 2.46)
        gx, gy = grave
        _open_grave(gx, gy, 0.25, 0.17, 0.22)
        heap(gx + 0.36, gy + 0.06, 0.17, 0.10, 'fresh', rough=0.05, seed=4, squash=0.9)
        with item():
            for i in range(26):     # chips of pale stone and sherds underfoot
                x, y = c.uniform(0.15, 2.85), c.uniform(1.0, 2.85)
                if abs(x - gx) < 0.3 and abs(y - gy) < 0.24:
                    continue
                r = c.uniform(0.008, 0.016)
                ball(x, y, r * 0.3, r, c.choice(('limerough', 'limerough', 'pot', 'rock')), rz=r * 0.6, n=6, rough=0.2, seed=i)
            basket(gx + 0.30, gy + 0.30)
            jars([(gx - 0.36, gy - 0.02), (gx - 0.42, gy + 0.08)], 'potpale', 0.8)
        with working():
            person(gx + 0.26, gy - 0.22, 'hoe', 'w', holds='hoe', wear='loin')
            person(gx - 0.18, gy + 0.36, 'mourn', 'n', woman=True)
            person(gx - 0.52, gy + 0.30, 'hands', 'e', holds='tray', phase=0.3)
