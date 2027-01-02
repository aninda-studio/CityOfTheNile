# SPDX-License-Identifier: GPL-3.0-or-later
"""The town's fabric: yards, ovens, pens, walls, ash and ruins that fill the free ground between the buildings.

Contract 5 of docs/design/notes/living-town.md; evidence in docs/research/visual/homes-food.md and land-plants.md.
Names: the larger footprint has the plain name, the smaller ends in Small, a stretch that runs north to south in Down;
Early forms are for missions 1 and 2. Yards open to the north in looks 0 and 1, to the south in look 2."""
import math

import numpy as np

from nile import *
from nile import stage
from nile.flesh import cloud
from nile.plants import _chance, _unit, blades, stems

FABRIC = dict(site=False, hurt=False, margin=(0.4, 0.9, 1.0, 0.4))

custom('fab-ash', base='#aa9a80', shade='#8f7f66', light='#beb096', bump=0.6, rough=0.95)
custom('fab-soot', base='#4a4038', shade='#352d27', light='#625649', bump=0.6, rough=0.95)
custom('fab-dung', base='#7d6646', shade='#624e34', light='#977f5c', bump=0.9)
custom('fab-straw', base='#d3bd88', shade='#b59d68', light='#e6d5a8', bump=0.3)
custom('fab-bone', base='#e3d9c2', shade='#c9bda2', light='#f1eadb', bump=0.1)
custom('fab-mudmelt', base='#ab9371', shade='#917a5a', light='#c0aa8a', kind='earth', bump=0.8)       # brick washed back to mud
custom('fab-mudyoung', base='#8a725a', shade='#725c46', light='#a0876c', bump=0.5)                    # bricks half dry
custom('fab-soilwet', base='#54443a', shade='#3f332b', light='#6b594b', bump=0.8, rough=0.7)
custom('fab-twig', base='#86735c', shade='#695843', light='#a39079', bump=0.6)
custom('fab-twiggrey', base='#a59a86', shade='#857a67', light='#bfb5a2', bump=0.5)
custom('fab-lettuce', base='#9aa95e', shade='#7a8a43', light='#b9c680', bump=0.1, through=0.3)
custom('fab-onion', base='#7f9a63', shade='#62794a', light='#9fb685', bump=0.1, through=0.3)
custom('fab-driedates', base='#5e3a26', shade='#432819', light='#7b5138', bump=0.4)
custom('fab-slag', base='#3c3632', shade='#2a2522', light='#565049', bump=0.8, rough=0.45)
custom('fab-hairmat', base='#a08d63', shade='#84734c', light='#b8a57c', bump=0.8, fibre='x')          # an old mat gone grey


# ---------------------------------------------------------------- helpers

def act(x, y, name, face, look='stand', **how):
    """A place for a living figure. `name` is an act of Contract 2; `look` is the nearest pose the kit can paint on our sheets."""
    person(x, y, look if stage.now.painted else name, face, **how)


def _wave(t, salt):
    return 0.6 * math.sin(t * 5.1 + salt) + 0.4 * math.sin(t * 11.7 + salt * 2.3)


def mudwall(points, h, thick=0.06, m='mud', salt=0, rough=1.0, wander=0.012):
    """A yard wall along ground points: foot spread by the wash, top worn round. `h`: a height, or [(share of its length, height), ...]
    for a wall that has come down in places."""
    pts, run = [np.array(p, float) for p in points], [0.0]
    for a, b in zip(pts, pts[1:]):
        run.append(run[-1] + float(np.linalg.norm(b - a)))
    whole = run[-1]
    n = max(3, round(whole / 0.045))
    c = rng(f'mudwall{salt}{points[0]}')
    seed = c.uniform(0, 6)
    hs = [(0, h), (1, h)] if isinstance(h, (int, float)) else h
    v, f = [], []
    for i in range(n + 1):
        s = whole * i / n
        k = min(len(run) - 2, max(j for j in range(len(run)) if run[j] <= s + 1e-9))
        d = (pts[k + 1] - pts[k]) / (run[k + 1] - run[k])
        p = pts[k] + d * (s - run[k])
        if len(pts) > 2:                                # round the corners
            soft = 0.05
            ahead = np.array([np.interp(min(whole, s + soft), run, [q[j] for q in pts]) for j in (0, 1)])
            back = np.array([np.interp(max(0, s - soft), run, [q[j] for q in pts]) for j in (0, 1)])
            p, d = (ahead + back) / 2 if 0.05 < s < whole - 0.05 else p, _unit(ahead - back)
        side = np.array([-d[1], d[0]])
        p = p + side * wander * _wave(s * 0.8, seed + 2)
        high = max(0.012, np.interp(s / whole, [q[0] for q in hs], [q[1] for q in hs]) * (1 + 0.07 * rough * _wave(s * 1.7, seed)) + c.uniform(-0.007, 0.007) * rough)
        t = thick / 2 * (1 + 0.10 * _wave(s * 1.3, seed + 4))
        low = min(1.0, high / 0.10)
        if high > 0.04:                                 # nobody walks along the top of a wall, be it ever so low
            stage.keep_off(p[0] - 0.045, p[1] - 0.045, 0.09, 0.09, round=True)
        for off, z in ((-t - 0.024 * low - 0.006, 0), (-t - 0.004, min(0.03, high * 0.4)), (-t * 0.93, high * 0.86), (-t * 0.55, high), (t * 0.55, high * 0.995), (t * 0.93, high * 0.86), (t + 0.004, min(0.03, high * 0.4)), (t + 0.024 * low + 0.006, 0)):
            v.append((p[0] + side[0] * off, p[1] + side[1] * off, z))
    for i in range(n):
        for j in range(7):
            a = i * 8 + j
            f.append((a, a + 1, a + 9, a + 8))
    f += [tuple(range(8)), tuple(range(n * 8, n * 8 + 8))]
    return mesh(v, f, m, name='mudwall')


def strew(x, y, rx, ry, n, m, size=0.012, on=None, thick=0.4, salt=0):
    """Small flat bits lying about, thicker in the middle and nothing at the rim: ash, straw, sherds, dung. `on`: a mound to lie on."""
    if not stage.wanted():
        return
    c = _chance(f'strew{x:.2f}{y:.2f}{m}{salt}')
    a, q = c.uniform(0, math.tau, n), np.sqrt(c.random(n)) * c.uniform(0.35, 1.0, n)
    px, py = x + rx * q * np.cos(a), y + ry * q * np.sin(a)
    z = 0.002 + 0.003 * c.random(n) + (0 if on is None else np.array([on(i, j) for i, j in zip(px, py)]))
    s = size * c.uniform(0.45, 1.35, n)
    points = []
    for k in range(5):
        t = a * 3 + k * math.tau / 5 + c.uniform(-0.4, 0.4, n)
        r = s * c.uniform(0.6, 1.1, n)
        points.append(np.stack([px + r * np.cos(t), py + r * np.sin(t) * 0.9, z + c.uniform(-0.25, 0.25, n) * s * (1 if on else 0.3)], axis=1))
    points.append(np.stack([px, py, z + s * thick], axis=1))
    points = np.stack(points, axis=1).reshape(-1, 3)
    points[:, 2] = np.maximum(points[:, 2], 0.001)
    k = np.arange(n)[:, None] * 6
    cloud(points, np.concatenate([k + (j, (j + 1) % 5, 5) for j in range(5)]), m, name='bits')


def stalks(x, y, rx, ry, n, m='fab-straw', long=0.05, on=None, salt=0):
    """Loose stalks of straw lying every way."""
    if not stage.wanted():
        return
    c = _chance(f'stalks{x:.2f}{y:.2f}{salt}')
    a, q, t = c.uniform(0, math.tau, n), np.sqrt(c.random(n)), c.uniform(0, math.pi, n)
    px, py = x + rx * q * np.cos(a), y + ry * q * np.sin(a)
    z = 0.004 + 0.004 * c.random(n) + (0 if on is None else np.array([on(i, j) for i, j in zip(px, py)]))
    d = np.stack([np.cos(t), np.sin(t), 0 * t], axis=1) * (long * c.uniform(0.5, 1.1, n))[:, None] / 2
    p = np.stack([px, py, z], axis=1)
    stems(p - d, p + d, 0.0016, m, taper=0.9)


def mound(bumps, m, rough=0.012, salt=0, cell=0.022):
    """A heap made of many loads tipped side by side: bumps [(x, y, radius east, radius south, height), ...].
    Gives back the function of its height, for things that lie on it."""
    c = rng(f'mound{salt}')
    waves = [(k * math.cos(t), k * math.sin(t), c.uniform(0, 9)) for k, t in ((9, 0.3), (13, 2.2), (21, 1.2), (29, 2.8), (37, 0.8))]
    # single baskets emptied on the big heap: small cones, so that no two parts of its skin are alike
    tips = [(bx + rx * c.gauss(0, 0.42), by + ry * c.gauss(0, 0.42), c.uniform(0.07, 0.13), h * c.uniform(0.06, 0.16))
            for bx, by, rx, ry, h in bumps for _ in range(int(rx * ry * 90))]

    def high(x, y):
        z, w = 0.0, 0.05 * sum(math.sin(a * x + b * y + s0) for a, b, s0 in waves)
        for bx, by, rx, ry, h in bumps:
            q = 1 - ((x - bx) / rx) ** 2 - ((y - by) / ry) ** 2 + w
            if q > 0:
                z = max(z, h * q ** 1.25) + 0.25 * min(z, h * q ** 1.25)
        if z > 0.012:
            z += max([0] + [th * (1 - math.hypot(x - tx, y - ty) / tr) for tx, ty, tr, th in tips])
        return z
    x0, x1 = min(b[0] - b[2] * 1.15 for b in bumps), max(b[0] + b[2] * 1.15 for b in bumps)
    y0, y1 = min(b[1] - b[3] * 1.15 for b in bumps), max(b[1] + b[3] * 1.15 for b in bumps)
    nx, ny = max(4, round((x1 - x0) / cell)), max(4, round((y1 - y0) / cell))
    v, f, top = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            z = high(x, y)
            top.append(z)
            v.append((x + c.uniform(-0.3, 0.3) * cell, y + c.uniform(-0.3, 0.3) * cell, max(0.0012, z + c.uniform(-rough, rough) * min(1, z / 0.05))))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            q = (a, a + 1, a + nx + 2, a + nx + 1)
            if max(top[k] for k in q) > 0:
                f.append(q)
    mesh(v, f, m, smooth=True, name='mound')
    return high


def sherds(x, y, rx, ry, n, on=None, m='pot', salt=0, size=0.016):
    """Broken pots: curved bits, here and there half a jar."""
    strew(x, y, rx, ry, n * 2 // 3, m, size, on, 0.25, salt)
    strew(x, y, rx, ry, n // 3, 'potpale' if m == 'pot' else m, size * 0.9, on, 0.25, salt + 1)


def lying_jar(x, y, size=1.0, m='pot', turn=30, z=0.0):
    """A jar on its side."""
    r, h, a = 0.05 * size, 0.135 * size, math.radians(turn)
    prof = [(0.3, 0), (0.8, 0.16), (1, 0.42), (0.88, 0.68), (0.46, 0.86), (0.42, 0.94), (0.6, 1.0), (0.42, 0.99), (0.30, 0.9)]
    v, f, n = [], [], 14
    for q, t in prof:
        for k in range(n):
            b = math.tau * k / n
            along, across, up = (t - 0.5) * h, r * q * math.cos(b), r * q * math.sin(b)
            v.append((x + along * math.cos(a) - across * math.sin(a), y + along * math.sin(a) + across * math.cos(a), z + r * 0.95 + up))
    for i in range(len(prof) - 1):
        f += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    f.append(tuple(range(n)))
    mesh(v, f, m, smooth=True, name='jar')
    p = (x + 0.44 * h * math.cos(a), y + 0.44 * h * math.sin(a), z + r * 0.95)
    rod(p, (p[0] + 0.05 * h * math.cos(a), p[1] + 0.05 * h * math.sin(a), p[2]), r * 0.42, 'dark', n=12)


def sunk_jar(x, y, r=0.05, m='pot', lid=None, full='dark'):
    """A storage jar sunk in the ground to its rim."""
    lathe(x, y, [(r * 1.45, 0), (r * 1.2, 0.010), (r * 1.02, 0.012)], 'mudplain', n=18)
    lathe(x, y, [(r, 0), (r * 1.08, 0.024), (r * 0.96, 0.028), (r * 0.80, 0.020)], m, n=18)
    lathe(x, y, [(r * 0.82, 0), (0.002, 0.002)], full, 0.020, n=16)
    if lid:
        lathe(x, y, [(r * 0.9, 0), (r * 0.95, 0.008), (r * 0.7, 0.016), (0.003, 0.018)], lid, 0.026, n=16)


def jar_stand(x, y, n=2, m='mudplain'):
    """Water jars set in a bench of mud, in the shade if there is any; a cup beside them."""
    w = 0.125 * n + 0.03
    box(x, y, w, 0.135, 0.055, m, bevel=0.02)
    c = rng(f'stand{x}{y}')
    for i in range(n):
        jar(x + 0.075 + i * 0.125 + c.uniform(-0.006, 0.006), y + 0.066, c.uniform(1.05, 1.3), 'potpale' if i % 2 else 'pot', z=0.03)
    bowl(x + w + 0.03, y + 0.12, 0.022)


def quern_bed(x, y):
    """A saddle quern on its low mud bed, with the flour basin at its lower end; one kneels behind the high end (north)."""
    box(x - 0.06, y - 0.085, 0.12, 0.19, 0.045, 'mudplain', bevel=0.02)
    mesh([(x - 0.04, y - 0.07, 0.085), (x + 0.04, y - 0.07, 0.085), (x + 0.04, y + 0.045, 0.058), (x - 0.04, y + 0.045, 0.058),
          (x - 0.045, y - 0.07, 0.04), (x + 0.045, y - 0.07, 0.04), (x + 0.045, y + 0.045, 0.04), (x - 0.045, y + 0.045, 0.04)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'rock', 0.008)
    rod((x - 0.038, y - 0.012, 0.086), (x + 0.038, y - 0.010, 0.086), 0.013, 'basalt')
    lathe(x, y + 0.075, [(0.030, 0), (0.018, 0.010), (0.003, 0.013)], 'white', 0.044, n=12)


def mat(x, y, w, d, turn=0, m='reedx', spread=None, z=0.0):
    """A worn mat, never quite square to anything; `spread` dries on it."""
    c = rng(f'mat{x}{y}')
    a = math.radians(turn)
    pts = []
    for u, v in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
        px, py = u * w * c.uniform(0.94, 1.05), v * d * c.uniform(0.94, 1.05)
        pts.append((x + px * math.cos(a) - py * math.sin(a), y + px * math.sin(a) + py * math.cos(a), z + 0.010))
    sheet(pts, m, 0.006, 8, 0.0, 0.0012, 3)
    if spread:
        if z == 0:
            keep_off(x - w / 2, y - d / 2, w, d)
        strew(x, y, w * 0.40, d * 0.38, int(9000 * w * d), spread, 0.011, on=lambda i, j: z + 0.009)


def brush(x, y, long=0.30, wide=0.16, h=0.10, n=90, turn=10, m='fab-twig', salt=0):
    """Cut brushwood thrown in a heap, all more or less one way."""
    if not stage.wanted():
        return
    c = _chance(f'brush{x:.2f}{y:.2f}{salt}')
    a = np.radians(turn + c.normal(0, 13, n))
    off, up = c.normal(0, 0.36, n).clip(-1, 1) * wide, c.random(n)
    lift = 0.006 + h * up * (1 - (off / wide) ** 2)
    mid = np.stack([x - off * math.sin(math.radians(turn)) + c.normal(0, long * 0.08, n), y + off * math.cos(math.radians(turn)), lift], axis=1)
    d = np.stack([np.cos(a), np.sin(a), c.normal(0, 0.09, n)], axis=1) * (long * c.uniform(0.3, 0.56, n))[:, None]
    p, q = mid - d, mid + d
    p[:, 2], q[:, 2] = np.maximum(p[:, 2], 0.004), np.maximum(q[:, 2], 0.004)
    stems(p, q, c.uniform(0.0025, 0.0065, n), m, taper=0.4, bow=c.normal(0, 0.010, (n, 3)))
    k = np.repeat(np.arange(n), 4)      # side twigs
    f = p[k] + (q - p)[k] * c.uniform(0.35, 0.95, n * 4)[:, None]
    g = f + (_unit(d[k]) * 0.7 + c.normal(0, 0.5, (n * 4, 3))) * c.uniform(0.03, 0.08, n * 4)[:, None]
    g[:, 2] = np.maximum(g[:, 2], 0.004)
    stems(f, g, 0.0018, m)


def thorns(points, h=0.17, wide=0.09, per=190, salt=0):
    """A barrier of cut thorn: dead branches of acacia dragged together, tangled, the butts outward."""
    if not stage.wanted():
        return
    c = _chance(f'thorns{points[0]}{salt}')
    for p0, p1 in zip(points, points[1:]):
        p0, p1 = np.array([*p0, 0.0]), np.array([*p1, 0.0])
        long = float(np.linalg.norm(p1 - p0))
        along = (p1 - p0) / long
        side = np.array([-along[1], along[0], 0])
        n = max(6, int(per * long * 0.22))
        t = np.sort(c.random(n))
        foot = p0 + along * (t * long)[:, None] + side * c.normal(0, wide * 0.35, n)[:, None] + np.stack([0 * t, 0 * t, c.uniform(0.004, h * 0.3, n)], axis=1)
        way = _unit(along * c.choice((-1.0, 1.0), n)[:, None] * c.uniform(0.3, 1.0, n)[:, None] + side * c.normal(0, 0.35, n)[:, None] + np.stack([0 * t, 0 * t, c.uniform(0.15, 0.8, n)], axis=1))
        tip = foot + way * (c.uniform(0.10, 0.22, n))[:, None]
        over = (tip - p0) @ along       # keeps the ends within the stretch
        tip += along * (np.clip(over, 0.02, long - 0.02) - over)[:, None]
        tip[:, 2] = np.minimum(tip[:, 2], h * c.uniform(0.75, 1.15, n))
        stems(foot, tip, c.uniform(0.004, 0.007, n), 'fab-twig', taper=0.4, bow=c.normal(0, 0.014, (n, 3)))
        k = np.repeat(np.arange(n), 13)
        f = foot[k] + (tip - foot)[k] * c.uniform(0.2, 1.0, len(k))[:, None]
        d = _unit(way[k] * 0.6 + c.normal(0, 0.8, (len(k), 3)))
        g = f + d * c.uniform(0.03, 0.09, len(k))[:, None]
        g[:, 2] = np.clip(g[:, 2], 0.004, h * 1.25)
        stems(f, g, 0.0022, 'fab-twiggrey', taper=0.3)
        j = np.repeat(np.arange(len(k)), 4)     # the thorns themselves, seen only as a bloom of fine pale points
        f = f[j] + (g - f)[j] * c.random(len(j))[:, None]
        stems(f, f + _unit(c.normal(0, 1, (len(j), 3))) * 0.013, 0.0011, 'fab-twiggrey')


def matfence(points, h=0.22, coat=0.0, salt=0, gap=None, down=()):
    """Posts with reed mats tied between them; `coat`: how much of it still wears a thin skin of mud. `down`: the stretches (0 the
    first) that have been pushed over, towards the inside: the posts are snapped, the mats lie on the ground."""
    c = rng(f'matfence{points[0]}{salt}')
    mx, my = (sum(p[k] for p in points) / len(points) for k in (0, 1))
    for stretch, ((x0, y0), (x1, y1)) in enumerate(zip(points, points[1:])):
        long = math.hypot(x1 - x0, y1 - y0)
        n = max(1, round(long / 0.24))
        at = lambda t: (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)  # noqa: E731
        lies = stretch in down
        ix, iy = (y1 - y0) / long, (x0 - x1) / long             # square to the stretch, towards the middle of the yard
        if ix * (mx - x0) + iy * (my - y0) < 0:
            ix, iy = -ix, -iy
        for i in range(n + 1):
            px, py = at(i / n)
            tall = h * c.uniform(1.02, 1.28)
            sway, lean, thick = c.uniform(-0.02, 0.02), c.uniform(-0.012, 0.012), c.uniform(0.010, 0.014)
            if lies:
                rod((px, py, 0), (px + 0.4 * sway + 0.012 * ix, py + 0.4 * lean + 0.012 * iy, 0.045 + 1.2 * abs(sway)), thick, 'woodup', r2=0.006)
                rod((px + 0.03 * ix, py + 0.03 * iy, 0.016), (px + 2.5 * sway + tall * 0.86 * ix, py + 2.5 * sway + tall * 0.86 * iy, 0.020), thick, 'woodup', r2=0.009)
            else:
                rod((px, py, 0), (px + sway, py + lean, tall), thick, 'woodup', r2=0.009)
        for i in range(n):
            (ax, ay), (bx, by) = at(i / n), at((i + 1) / n)
            if gap and i in gap and not lies:
                continue
            ha, hb = h * c.uniform(0.80, 1.0), h * c.uniform(0.80, 1.0)
            muddy = c.random() < coat
            if lies:
                fa, fb, near = ha * 0.96, hb * 0.96, 0.05 + 0.02 * (i % 2)
                sheet([(ax + near * ix, ay + near * iy, 0.022), (bx + near * ix, by + near * iy, 0.012), (bx + (near + fb) * ix, by + (near + fb) * iy, 0.026), (ax + (near + fa) * ix, ay + (near + fa) * iy, 0.012)], ('thatch', 'fab-hairmat')[i % 2], 0.008, 7, 0, 0.006, 2.5)
                continue
            sheet([(ax, ay + 0.008, ha), (bx, by + 0.008, hb), (bx, by + 0.014, 0.004), (ax, ay + 0.014, 0.004)], 'mudplain' if muddy else c.choice(('thatch', 'fab-hairmat', 'thatch')), 0.014 if muddy else 0.008, 6, 0, 0.005, 1.5)
            for z in (0.35, 0.8):
                rod((ax, ay + 0.018, ha * z), (bx, by + 0.018, hb * z), 0.0035, 'rope', n=5)


def tuft(x, y, r=0.05, h=0.07, n=60, m='fab-straw', salt=0):
    c = _chance(f'tuft{x:.2f}{y:.2f}{salt}')
    a, q = c.uniform(0, math.tau, n), np.sqrt(c.random(n))
    foot = np.stack([x + r * 0.35 * q * np.cos(a), y + r * 0.35 * q * np.sin(a), 0 * a], axis=1)
    tip = foot + np.stack([r * q * np.cos(a), r * q * np.sin(a) + 0.01, h * c.uniform(0.5, 1.1, n)], axis=1)
    blades(foot, tip, np.stack([-np.sin(a), np.cos(a), 0 * a], axis=1), 0.005, m)


def cakes(x, y, n, r=0.030, wide=0.20, deep=0.14, salt=0):
    """Cakes of dung and chaff laid out flat to dry, a hand's print in each."""
    c = rng(f'cakes{x}{y}{salt}')
    placed = []
    for _ in range(n * 6):
        px, py = x + c.uniform(-wide, wide), y + c.uniform(-deep, deep)
        if len(placed) < n and all(math.hypot(px - a, py - b) > r * 2.1 for a, b in placed):
            placed.append((px, py))
            q = r * c.uniform(0.8, 1.12)
            lathe(px, py, [(q * 0.9, 0), (q, 0.006), (q * 0.8, 0.013), (q * 0.4, 0.010), (0.003, 0.009)], 'fab-dung', n=12, squash=c.uniform(0.85, 1.0), turn=c.uniform(0, 90))


def cake_stack(x, y, r=0.10, rows=5, salt=0):
    """Dry cakes stacked in rings into a rough beehive."""
    c = rng(f'stack{x}{y}{salt}')
    for k in range(rows):
        rr = r * (1 - 0.62 * (k / rows) ** 1.6)
        n = max(3, round(math.tau * rr / 0.050))
        for i in range(n):
            a = math.tau * (i + 0.5 * (k % 2)) / n + c.uniform(-0.08, 0.08)
            ball(x + rr * math.cos(a), y + rr * math.sin(a) * 0.92, 0.014 + k * 0.024, 0.03, 'fab-dung', rx=0.030, ry=0.028, rz=0.0135, n=10, rough=0.12, seed=i + k * 20)
    ball(x, y, rows * 0.022 * 0.6, 0.05, 'fab-dung', rx=r * 0.8, ry=r * 0.75, rz=rows * 0.014, n=12, rough=0.1)


def ribs(x, y, n=26, long=0.55, turn=0, h=0.06, wide=0.07, m='reedx', salt=0):
    """Palm ribs in a stack, their broad butts mostly to one end."""
    if not stage.wanted():
        return
    c = _chance(f'ribs{x:.2f}{y:.2f}{salt}')
    a = np.radians(turn + c.normal(0, 3.5, n))
    off = c.uniform(-1, 1, n)
    z = 0.006 + h * c.random(n) * (1 - off ** 2 * 0.8)
    t = math.radians(turn)
    mid = np.stack([x - off * wide * math.sin(t) + c.normal(0, 0.02, n), y + off * wide * math.cos(t), z], axis=1)
    d = np.stack([np.cos(a), np.sin(a), c.normal(0, 0.02, n)], axis=1) * (long / 2 * c.uniform(0.75, 1.05, n))[:, None]
    d[c.random(n) < 0.25] *= -1
    p, q = mid - d, mid + d
    p[:, 2], q[:, 2] = np.maximum(p[:, 2], 0.005), np.maximum(q[:, 2], 0.005)
    stems(p, q, 0.0075, m, taper=0.35, bow=c.normal(0, 0.010, (n, 3)) * (1, 1, 0.3))


def bricklay(spots, m, size=(0.062, 0.031, 0.019), salt=0):
    """Many bricks in one object: spots [(x, y, z, turn in degrees, on edge or not), ...]."""
    if not stage.wanted() or not spots:
        return
    c = _chance(f'bricklay{salt}{m}')
    corners = np.array([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0), (-0.93, -0.88, 1), (0.93, -0.88, 1), (0.93, 0.88, 1), (-0.93, 0.88, 1)], float)
    quads = np.array([(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    points, faces = [], []
    for i, (x, y, z, turn, edge) in enumerate(spots):
        w, d, h = size if not edge else (size[0], size[2], size[1])
        q = corners * (w / 2, d / 2, h) + c.normal(0, 0.0012, (8, 3))
        a = math.radians(turn)
        points.append(np.stack([x + q[:, 0] * math.cos(a) - q[:, 1] * math.sin(a), y + q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a), z + np.maximum(q[:, 2], 0.0)], axis=1))
        faces.append(quads + i * 8)
    cloud(np.concatenate(points), np.concatenate(faces), m, name='bricks')


def peg(x, y, rope=None):
    """A tethering peg, and the rope that lies about it."""
    rod((x, y, 0), (x + 0.008, y - 0.004, 0.055), 0.010, 'woodup', r2=0.013)
    if rope:
        (tx, ty), c = rope, rng(f'peg{x}{y}')
        pts = [(x, y, 0.022)]
        for i in range(1, 9):
            t = i / 8
            pts.append((x + (tx - x) * t + 0.03 * math.sin(t * 7 + c.uniform(0, 1)) * (1 - t), y + (ty - y) * t + 0.025 * math.cos(t * 6) * math.sin(math.pi * t), 0.006))
        tube(pts, 0.0045, 'rope', n=5)


def tethering_stone(x, y, r=0.05):
    """A rough stone with a hole through its top for the rope."""
    ball(x, y, r * 0.55, r, 'limerough', rx=r * 1.15, ry=r * 0.8, rz=r * 0.95, n=12, rough=0.12, seed=3)
    rod((x, y + r * 0.45, r * 0.95), (x, y + r * 0.92, r * 0.85), r * 0.20, 'dark', n=8)


def trough(x, y, w=0.20, d=0.10, h=0.075, m='limerough', full='water', turn=0):
    """A trough cut from one stone."""
    a = math.radians(turn)

    def at(u, v, z):
        return (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z)
    ring = lambda sx, sy, z: [at(-sx, -sy, z), at(sx, -sy, z), at(sx, sy, z), at(-sx, sy, z)]  # noqa: E731
    w, d = w / 2, d / 2
    v = ring(w, d, 0) + ring(w * 0.97, d * 0.96, h) + ring(w * 0.80, d * 0.66, h) + ring(w * 0.74, d * 0.56, h * 0.4)
    f = [(i + k * 4, (i + 1) % 4 + k * 4, (i + 1) % 4 + k * 4 + 4, i + k * 4 + 4) for k in range(3) for i in range(4)] + [(0, 1, 2, 3), (12, 13, 14, 15)]
    mesh(v, f, m, 0.007, name='trough')
    if full:
        mesh(ring(w * 0.79, d * 0.65, h * 0.78), [(0, 1, 2, 3)], full, name='fill')


def oval(x, y, rx, ry, start, stop, n=22, square=2.6):
    """Points along an oval with rounded corners, from one angle to another in degrees (0 east, 90 south)."""
    out = []
    for i in range(n + 1):
        t = math.radians(start + (stop - start) * i / n)
        c, s = math.cos(t), math.sin(t)
        out.append((x + rx * math.copysign(abs(c) ** (2 / square), c), y + ry * math.copysign(abs(s) ** (2 / square), s)))
    return out


# ---------------------------------------------------------------- yards

@model('fab-yard', 2, 1, variants=3, **FABRIC)
def fab_yard():
    v = variant()
    if v == 0:      # before a house: closed to the lane, a gap to come in by
        mudwall([(0.08, 0.02), (0.09, 0.90), (1.22, 0.91)], [(0, 0.24), (0.25, 0.27), (0.6, 0.25), (0.93, 0.26), (1, 0.20)])
        mudwall([(1.52, 0.91), (1.91, 0.90), (1.92, 0.03)], [(0, 0.23), (0.4, 0.27), (0.9, 0.22), (1, 0.14)], salt=1)
        stage.door(1.37, 0.91)
        with item():
            jar_stand(0.17, 0.10, 2)
            quern_bed(0.58, 0.42)
            mat(1.62, 0.38, 0.34, 0.26, 6, spread='grain')
            sunk_jar(1.05, 0.74, lid='clay')
            basket(0.80, 0.66, 0.045, 0.05, full='grain')
            lying_jar(1.72, 0.76, 0.9, turn=200)
            strew(0.95, 0.45, 0.6, 0.32, 260, 'fab-straw', 0.007)
        with working():
            act(0.58, 0.26, 'grind', 's', 'kneel', woman=True)
            act(1.24, 0.36, 'spin', 's', woman=True, who='woman')
    elif v == 1:    # a corner roofed with old mats, the wall mended with thorn where it fell
        mudwall([(0.08, 0.02), (0.08, 0.52)], [(0, 0.20), (0.8, 0.25), (1, 0.21)])
        mudwall([(0.08, 0.72), (0.09, 0.91), (0.98, 0.90)], [(0, 0.16), (0.3, 0.25), (0.72, 0.24), (0.86, 0.11), (1, 0.05)], salt=1)
        mudwall([(1.32, 0.90), (1.92, 0.91), (1.91, 0.02)], [(0, 0.07), (0.12, 0.20), (0.4, 0.26), (1, 0.23)], salt=2)
        stage.door(0.08, 0.62)
        thorns([(0.92, 0.90), (1.36, 0.90)], 0.15, 0.06)
        with fragile():
            pole_shade(1.36, 0.18, 0.44, 0.32, 0.36, slope=0.04, m='thatch')
        with item():
            quern_bed(0.62, 0.36)
            jar_stand(0.18, 0.12, 1)
            sunk_jar(0.98, 0.20)
            sunk_jar(1.12, 0.26, 0.042, 'potpale', lid='clay')
            mat(1.60, 0.62, 0.30, 0.18, -4, 'fab-hairmat')
            cakes(0.40, 0.72, 9, deep=0.09)
            strew(0.80, 0.55, 0.5, 0.28, 180, 'fab-straw', 0.007)
        with working():
            act(0.62, 0.20, 'grind', 's', 'kneel', woman=True)
            act(1.14, 0.60, 'sit', 'w', 'sit', woman=True, hair='cloth', who='crone')
    else:           # behind a house: its wall lies to the north, the yard opens on the south
        mudwall([(0.09, 0.97), (0.08, 0.09), (0.92, 0.08)], [(0, 0.10), (0.12, 0.22), (0.5, 0.27), (1, 0.25)])
        mudwall([(0.92, 0.08), (1.92, 0.09), (1.91, 0.97)], [(0, 0.25), (0.3, 0.19), (0.45, 0.26), (0.85, 0.24), (1, 0.12)], salt=1)
        stage.door(1.0, 0.96)
        with item():
            jar_stand(1.40, 0.18, 3)
            quern_bed(0.40, 0.48)
            mat(1.18, 0.60, 0.32, 0.24, 12, spread='fab-driedates')
            hearth(1.66, 0.70, 0.06)
            strew(1.66, 0.72, 0.16, 0.12, 180, 'fab-ash', 0.010)
            brush(0.72, 0.22, 0.30, 0.07, 0.07, 46, 4)
            basket(0.62, 0.62, 0.05, 0.05)
            strew(0.9, 0.62, 0.7, 0.28, 220, 'fab-straw', 0.007)
        with working():
            act(0.40, 0.32, 'grind', 's', 'kneel', woman=True)
            act(1.50, 0.80, 'stir', 'e', 'kneel', woman=True)


@model('fab-yardSmall', 1, 1, variants=3, **FABRIC)
def fab_yard_small():
    v = variant()
    if v == 0:
        mudwall([(0.08, 0.02), (0.09, 0.90), (0.50, 0.91)], [(0, 0.23), (0.5, 0.26), (1, 0.18)])
        mudwall([(0.80, 0.91), (0.91, 0.89), (0.92, 0.03)], [(0, 0.16), (0.3, 0.25), (1, 0.21)], salt=1)
        stage.door(0.65, 0.91)
        with item():
            jar_stand(0.17, 0.10, 2)
            quern_bed(0.66, 0.40)
            sunk_jar(0.24, 0.72, lid='clay')
            basket(0.47, 0.58, 0.042, 0.045, full='grain')
        with working():
            act(0.66, 0.24, 'grind', 's', 'kneel', woman=True)
    elif v == 1:
        mudwall([(0.92, 0.02), (0.91, 0.90), (0.30, 0.91)], [(0, 0.24), (0.55, 0.26), (0.8, 0.22), (1, 0.10)])
        matfence([(0.08, 0.05), (0.09, 0.62)], 0.20)
        stage.door(0.19, 0.88)
        with item():
            mat(0.54, 0.52, 0.32, 0.24, 8, spread='grain')
            jar_stand(0.68, 0.10, 1)
            lying_jar(0.72, 0.78, 0.85, turn=160)
            cakes(0.36, 0.20, 6, wide=0.15, deep=0.08)
        with working():
            act(0.26, 0.48, 'sieve', 'e', 'kneel', woman=True, holds='basket')
    else:
        mudwall([(0.09, 0.96), (0.08, 0.09), (0.92, 0.08), (0.91, 0.70)], [(0, 0.12), (0.2, 0.24), (0.6, 0.26), (0.9, 0.17), (1, 0.06)])
        stage.door(0.5, 0.95)
        with item():
            jar_stand(0.55, 0.16, 2)
            quern_bed(0.30, 0.44)
            sunk_jar(0.76, 0.52, 0.045, 'potpale')
            strew(0.5, 0.65, 0.33, 0.24, 150, 'fab-straw', 0.007)
        with working():
            act(0.30, 0.28, 'grind', 's', 'kneel', woman=True)


def _hearth_pit(x, y, r=0.10):
    """A shallow hearth pit, black, with burnt lumps and bones in it: no ring of stones."""
    lathe(x, y, [(r * 1.25, 0), (r * 1.05, 0.010), (r * 0.95, 0.008), (r * 0.75, 0.004)], 'mudplain', n=20)
    lathe(x, y, [(r * 0.96, 0), (r * 0.6, 0.004), (0.003, 0.003)], 'charcoal', 0.006, n=20)
    strew(x, y, r * 1.5, r * 1.2, 300, 'fab-ash', 0.009)
    strew(x, y, r * 0.8, r * 0.7, 60, 'fab-soot', 0.012, on=lambda i, j: 0.008)
    strew(x, y, r * 1.3, r, 9, 'fab-bone', 0.008, on=lambda i, j: 0.008)
    strew(x, y, r * 1.2, r, 12, 'red', 0.009, on=lambda i, j: 0.006)


@model('fab-yardEarly', 2, 1, variants=2, **FABRIC)
def fab_yard_early():
    """Missions 1 and 2: posts and reed mats, a hearth pit, storage pits lined with mud, a jar sunk to its rim."""
    v = variant()
    with mirrored(v == 1):
        matfence([(0.09, 0.03), (0.08, 0.90), (1.16, 0.92)], 0.24, coat=0.35 if v == 0 else 0.7, gap=(3,) if v else None)
        matfence([(1.50, 0.91), (1.92, 0.90), (1.91, 0.32)], 0.22, coat=0.2, salt=1)
        stage.door(1.33, 0.91)
        with item():
            _hearth_pit(1.55, 0.42 if v else 0.38)
            jar(1.72, 0.52, 0.9, 'potblack')
            sunk_jar(0.30, 0.26, 0.055, 'pot', lid='fab-hairmat')
            sunk_jar(0.48, 0.20, 0.045, 'potblack')
            quern(0.66, 0.60, 90)
            mat(1.02, 0.34, 0.30, 0.22, -7, 'fab-hairmat', spread='grain' if v == 0 else None)
            basket(0.80, 0.72, 0.045, 0.05, full='grain')
            brush(0.36, 0.76, 0.32, 0.07, 0.06, 40, 3)
        with working():
            act(0.66, 0.44, 'grind', 's', 'kneel', woman=True, wear='kilt', who='early-woman')
            act(1.36, 0.54, 'stir', 'e', 'kneel', woman=True, wear='kilt', who='early-woman')


@model('fab-yardSmallEarly', 1, 1, variants=2, **FABRIC)
def fab_yard_small_early():
    v = variant()
    with mirrored(v == 1):
        matfence([(0.08, 0.04), (0.09, 0.91), (0.55, 0.92)], 0.23, coat=0.5)
        if v == 0:
            matfence([(0.91, 0.60), (0.92, 0.05)], 0.21, salt=1)
        else:
            thorns([(0.90, 0.88), (0.91, 0.30)], 0.16, 0.06)
        stage.door(0.72, 0.90)
        with item():
            _hearth_pit(0.62, 0.34, 0.085)
            sunk_jar(0.26, 0.22, 0.050, lid='fab-hairmat')
            quern(0.34, 0.66, 90)
            jar(0.78, 0.24, 0.8, 'potblack')
        with working():
            act(0.34, 0.50, 'grind', 's', 'kneel', woman=True, wear='kilt', who='early-woman')


# ---------------------------------------------------------------- ovens

def _packed_oven(x, y, r=0.105, h=0.17, broken=False):
    """An oven made of a big jar without its bottom, half a metre wide, packed round with mud; soot about the mouth."""
    c = rng(f'oven{x}{y}')
    if broken:
        mound([(x, y, r * 1.35, r * 1.1, h * 0.42)], 'fab-mudmelt', 0.010, salt=x)
        lathe(x, y, [(r * 0.62, 0), (r * 0.60, h * 0.5), (r * 0.52, h * 0.52), (r * 0.50, h * 0.2)], 'red', n=18)
        lathe(x, y, [(r * 0.52, 0), (0.002, 0.003)], 'fab-ash', h * 0.36, n=14)
        return
    lathe(x, y, [(r * 1.22, 0), (r * 1.08, h * 0.22), (r * 0.98, h * 0.55), (r * 0.80, h * 0.92), (r * 0.68, h), (r * 0.60, h * 0.98)], 'mudplain', n=22, squash=c.uniform(0.92, 1.0), turn=c.uniform(0, 30))
    lathe(x, y, [(r * 0.86, 0), (r * 0.74, h * 0.10), (r * 0.62, h * 0.11), (r * 0.56, h * 0.06)], 'fab-soot', h * 0.92, n=20)
    lathe(x, y, [(r * 0.58, 0), (0.002, 0.002)], 'dark', h * 0.90, n=18)
    with working():
        ball(x, y, h * 0.86, r * 0.34, 'charcoal', rz=0.022, n=8, rough=0.3)
    smoke(x, y, h, 0.9)


@model('fab-oven', 1, 1, variants=2, **FABRIC)
def fab_oven():
    v = variant()
    if v == 0:      # behind a screen of reeds against the north wind
        matfence([(0.08, 0.20), (0.44, 0.12), (0.80, 0.16)], 0.27)
        _packed_oven(0.42, 0.42)
        with item():
            m = mound([(0.36, 0.64, 0.20, 0.13, 0.030), (0.54, 0.70, 0.13, 0.09, 0.022)], 'fab-ash', 0.005)
            strew(0.40, 0.62, 0.30, 0.22, 420, 'fab-ash', 0.010)
            strew(0.40, 0.60, 0.22, 0.16, 90, 'fab-soot', 0.009, on=m)
            brush(0.72, 0.34, 0.26, 0.09, 0.08, 60, 82)
            cakes(0.84, 0.66, 5, wide=0.07, deep=0.10)
            bowl(0.18, 0.44, 0.045, 'pot', full='bread')
            box(0.13, 0.52, 0.13, 0.08, 0.02, 'woodpale', bevel=0.004, turn=8)
            for x, y in ((0.17, 0.545), (0.225, 0.565)):
                loaf(x, y, 0.02, 0.024, 'flat')
        with working():
            act(0.60, 0.56, 'bake', 'w', 'kneel', woman=True)
    else:           # in the angle of two old walls; the oven before it stands broken
        mudwall([(0.08, 0.62), (0.09, 0.12), (0.88, 0.10)], [(0, 0.08), (0.25, 0.25), (0.6, 0.29), (0.85, 0.24), (1, 0.13)])
        _packed_oven(0.28, 0.32, 0.10, 0.16)
        _packed_oven(0.68, 0.30, 0.10, 0.15, broken=True)
        with item():
            m = mound([(0.34, 0.60, 0.22, 0.12, 0.034), (0.62, 0.52, 0.16, 0.12, 0.028)], 'fab-ash', 0.005)
            strew(0.46, 0.60, 0.38, 0.24, 460, 'fab-ash', 0.010)
            strew(0.40, 0.58, 0.26, 0.16, 110, 'fab-soot', 0.009, on=m)
            sherds(0.74, 0.60, 0.16, 0.14, 22)
            cake_stack(0.80, 0.80, 0.075, 4)
            ribs(0.34, 0.88, 14, 0.42, 3, 0.03, 0.045)
        with working():
            act(0.50, 0.44, 'bake', 'w', 'kneel', woman=True)


@model('fab-ovenEarly', 1, 1, variants=2, **FABRIC)
def fab_oven_early():
    """Missions 1 and 2: a hearth pit in the open, a mat on posts against the wind."""
    v = variant()
    matfence([(0.12, 0.16), (0.62, 0.12)] if v == 0 else [(0.34, 0.12), (0.86, 0.18)], 0.25, coat=0.0)
    with item():
        x = 0.40 if v == 0 else 0.60
        _hearth_pit(x, 0.46, 0.115)
        jar(x + 0.01, 0.44, 1.0, 'potblack', z=0.012)
        if v == 1:
            jar(x - 0.09, 0.50, 0.7, 'pot', z=0.008)
        brush(0.78 if v == 0 else 0.20, 0.60, 0.30, 0.09, 0.08, 60, 70)
        bowl(x + 0.16, 0.64, 0.038, 'potblack')
        sherds(0.5, 0.80, 0.3, 0.10, 12, m='potblack')
        strew(x, 0.66, 0.28, 0.16, 260, 'fab-ash', 0.010)
    with working():
        act(x - 0.21 if v == 0 else x + 0.20, 0.50, 'stir', 'e' if v == 0 else 'w', 'kneel', woman=True, wear='kilt', who='early-woman')
    smoke(x, 0.46, 0.12, 0.8)


# ---------------------------------------------------------------- pens

def _trodden(x, y, rx, ry):
    """Dung and chaff that beasts have trodden in."""
    strew(x, y, rx, ry, int(3800 * rx * ry), 'fab-dung', 0.010, thick=0.2)
    strew(x, y, rx, ry, int(1300 * rx * ry), 'muddark', 0.013, thick=0.15, salt=1)
    stalks(x, y, rx * 0.9, ry * 0.9, int(900 * rx * ry))


def _bars(x0, y0, x1, y1, z=(0.08, 0.17)):
    """Two poles laid across the way in."""
    for k in z:
        rod((x0, y0, k), (x1, y1, k + 0.012), 0.010, 'wood')


@model('fab-pen', 2, 1, variants=3, **FABRIC)
def fab_pen():
    v = variant()
    if v == 0:
        mudwall(oval(1.0, 0.50, 0.90, 0.41, 72, 408), [(0, 0.27), (0.3, 0.25), (0.62, 0.28), (1, 0.27)])
        _bars(1.16, 0.91, 1.60, 0.86)
        stage.door(1.38, 0.90)
        with item():
            _trodden(1.0, 0.50, 0.76, 0.30)
            trough(0.60, 0.28, 0.22, 0.10, turn=-6)
            stalks(1.52, 0.30, 0.12, 0.06, 130, on=lambda i, j: 0.02 * max(0, 1 - ((i - 1.52) / 0.12) ** 2))
        with working():
            goat(0.62, 0.54, 'n', act='stand')
            goat(1.02, 0.40, 'e', coat='goat', size=0.15)
            sheep(1.38, 0.42, 20, act='graze')
            sheep(0.96, 0.66, 170)
    elif v == 1:    # a corner roofed over with branches and mats
        mudwall(oval(1.0, 0.50, 0.90, 0.41, -165, 150), [(0, 0.24), (0.2, 0.28), (0.7, 0.26), (1, 0.22)])
        _bars(0.13, 0.38, 0.18, 0.74)
        stage.door(0.14, 0.56)
        with fragile():
            pole_shade(1.28, 0.20, 0.46, 0.34, 0.34, slope=0.05, m='thatch')
        with item():
            _trodden(0.95, 0.52, 0.74, 0.30)
            trough(0.72, 0.24, 0.20, 0.10, turn=4)
            bowl(0.94, 0.74, 0.06, 'pot', full='water')
        with working():
            sheep(0.62, 0.44, 200, act='graze')
            sheep(1.06, 0.56, 10, size=0.15)
            goat(1.40, 0.70, 'w')
            act(0.36, 0.66, 'stand', 'e', holds='basket', size=0.76)
    else:           # an older wall, let down on one side and closed with thorn
        mudwall(oval(1.0, 0.50, 0.90, 0.41, 95, 330), [(0, 0.05), (0.08, 0.18), (0.3, 0.26), (0.8, 0.25), (0.95, 0.16), (1, 0.06)])
        thorns(oval(1.0, 0.50, 0.88, 0.40, -32, 62, 7), 0.17, 0.07)
        stage.door(1.24, 0.90)
        with item():
            _trodden(0.98, 0.50, 0.74, 0.30)
            peg(0.70, 0.40, (0.82, 0.58))
            bowl(1.30, 0.34, 0.06, 'potpale', full='water')
        with working():
            goat(0.86, 0.62, 'w')
            goat(1.20, 0.56, 240, size=0.15)
            goat(0.48, 0.44, 'e', act='graze', size=0.14)


@model('fab-penSmall', 1, 1, variants=3, **FABRIC)
def fab_pen_small():
    v = variant()
    if v == 0:
        mudwall(oval(0.50, 0.50, 0.41, 0.41, 60, 370), [(0, 0.26), (0.5, 0.24), (1, 0.27)])
        _bars(0.67, 0.89, 0.89, 0.66)
        stage.door(0.80, 0.80)
        with item():
            _trodden(0.50, 0.50, 0.30, 0.30)
            trough(0.38, 0.27, 0.17, 0.09, turn=-10)
        with working():
            goat(0.40, 0.52, 'n')
            goat(0.62, 0.42, 200, size=0.14)
    elif v == 1:    # geese: a lower wall, a bowl of water let into the ground
        mudwall(oval(0.50, 0.52, 0.40, 0.37, 118, 420), [(0, 0.15), (0.5, 0.17), (1, 0.14)], thick=0.05)
        stage.door(0.5, 0.89)
        with item():
            lathe(0.62, 0.42, [(0.105, 0), (0.095, 0.016), (0.080, 0.012)], 'mudwet', n=20)
            lathe(0.62, 0.42, [(0.082, 0), (0.002, 0.001)], 'water', 0.010, n=20)
            strew(0.50, 0.54, 0.30, 0.26, 130, 'fab-bone', 0.006)
            stalks(0.34, 0.58, 0.14, 0.12, 90)
            basket(0.27, 0.40, 0.045, 0.045)
        with working():
            goose(0.52, 0.60, 'n')
            goose(0.66, 0.60, 210)
            goose(0.40, 0.70, 'e', act='graze')
    else:           # thorn alone, round a peg
        thorns(oval(0.50, 0.50, 0.39, 0.38, 75, 395, 12), 0.18, 0.08)
        stage.door(0.66, 0.86)
        with item():
            _trodden(0.50, 0.50, 0.28, 0.28)
            peg(0.42, 0.42, (0.54, 0.58))
            bowl(0.66, 0.36, 0.05, 'pot', full='water')
        with working():
            sheep(0.52, 0.62, 190)
            sheep(0.36, 0.52, 300, size=0.13)


@model('fab-penEarly', 2, 1, variants=2, **FABRIC)
def fab_pen_early():
    """Missions 1 and 2: acacia posts and mats, one side with a thin coat of mud, the posts doubled at the way in."""
    v = variant()
    with mirrored(v == 1):
        matfence(oval(0.98, 0.50, 0.88, 0.40, 75, 400, 13), 0.25, coat=0.45 if v == 0 else 0.15)
        for x, y in ((1.24, 0.93), (1.28, 0.90), (1.62, 0.82), (1.66, 0.79)):
            rod((x, y, 0), (x + 0.01, y, 0.31), 0.013, 'woodup')
        _bars(1.22, 0.93, 1.68, 0.79)
        stage.door(1.45, 0.87)
        with item():
            _trodden(0.98, 0.50, 0.72, 0.28)
            bowl(0.60, 0.32, 0.06, 'potblack', full='water')
            peg(1.40, 0.36)
        with working():
            goat(0.64, 0.50, 'n')
            sheep(1.06, 0.44, 15, act='graze')
            if v == 0:
                sheep(0.90, 0.66, 180, size=0.15)
            else:
                pig(0.92, 0.66, 170)
                pig(1.32, 0.52, 40, size=0.12)


@model('fab-penSmallEarly', 1, 1, variants=2, **FABRIC)
def fab_pen_small_early():
    v = variant()
    if v == 0:
        matfence(oval(0.50, 0.50, 0.40, 0.39, 70, 380, 10), 0.24, coat=0.3)
        _bars(0.60, 0.88, 0.90, 0.62)
        stage.door(0.78, 0.78)
    else:
        thorns(oval(0.50, 0.50, 0.39, 0.38, 125, 440, 12), 0.18, 0.08)
        stage.door(0.40, 0.88)
    with item():
        _trodden(0.50, 0.50, 0.28, 0.27)
        bowl(0.36, 0.36, 0.05, 'potblack', full='water')
    with working():
        goat(0.40, 0.54, 'n') if v == 0 else pig(0.42, 0.54, 'n')
        goat(0.60, 0.44, 160, size=0.14) if v == 0 else pig(0.62, 0.52, 200, size=0.12)


# ---------------------------------------------------------------- household grain bins

def _bin(x, y, r, h, lid=True, hatch=True, m='mud', feet=False):
    """A round bin of brick and mud: a short drum that closes to a rounded top, a knob of clay on the filling hole."""
    z = 0.04 if feet else 0.0
    if feet:
        for k in range(5):
            a = k * math.tau / 5 + 0.4
            box(x + r * 0.72 * math.cos(a) - 0.03, y + r * 0.72 * math.sin(a) - 0.03, 0.06, 0.06, 0.05, 'mudplain', bevel=0.01)
    lathe(x, y, [(r * 1.05, 0), (r * 1.01, h * 0.08), (r, h * 0.38), (r * 0.94, h * 0.58), (r * 0.80, h * 0.76), (r * 0.58, h * 0.90), (r * 0.34, h * 0.975), (r * 0.20, h)], m, z, n=26)
    lathe(x, y, [(r * 0.24, 0), (r * 0.26, 0.010), (r * 0.20, 0.022)], 'mudplain', z + h - 0.010, n=16)
    if lid:
        lathe(x, y, [(r * 0.20, 0), (r * 0.17, 0.016), (r * 0.08, 0.026), (r * 0.09, 0.040), (0.003, 0.046)], 'clay', z + h + 0.008, n=14)
    else:
        lathe(x, y, [(r * 0.19, 0), (0.002, 0.001)], 'dark', z + h + 0.011, n=14)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    if hatch:
        w = 0.085
        box(x - w / 2 - 0.012, y + r * 0.90, w + 0.024, 0.030, w + 0.022, 'mudplain', z=z + 0.085, bevel=0.006)
        box(x - w / 2, y + r * 0.90 + 0.008, w, 0.028, w, 'woodup', z=z + 0.095, bevel=0.004)


@model('fab-bins', 1, 1, variants=3, **FABRIC)
def fab_bins():
    v = variant()
    if v == 0:      # a pair, shoulder to shoulder
        _bin(0.30, 0.36, 0.195, 0.46)
        _bin(0.68, 0.40, 0.170, 0.40)
        with item():
            grain_heap(0.70, 0.74, 0.07, 0.035)
            basket(0.84, 0.76, 0.045, 0.045, full='grain')
            strew(0.70, 0.74, 0.16, 0.10, 120, 'grain', 0.006)
        with working():
            act(0.58, 0.82, 'scoop', 'e', 'kneel', woman=True, holds='basket')
    elif v == 1:    # three of three sizes, one on brick feet against the mice
        _bin(0.24, 0.30, 0.150, 0.38)
        _bin(0.56, 0.28, 0.165, 0.42, feet=True)
        _bin(0.80, 0.52, 0.125, 0.30, lid=False)
        with item():
            jar(0.30, 0.62, 1.0)
            jar(0.42, 0.66, 0.85, 'potpale')
            sack(0.58, 0.66)
            strew(0.55, 0.66, 0.2, 0.12, 80, 'grain', 0.006)
        with working():
            act(0.62, 0.84, 'pour', 'n', 'bend', woman=True, holds='sack')
    else:           # one in use, one fallen in
        _bin(0.32, 0.34, 0.200, 0.47)
        c = [(0.70 + 0.155 * math.cos(t), 0.46 + 0.150 * math.sin(t)) for t in np.linspace(0, math.tau, 21)]
        mudwall(c, [(0, 0.12), (0.2, 0.05), (0.42, 0.10), (0.7, 0.24), (0.86, 0.20), (1, 0.12)], 0.05)
        with item():
            m = mound([(0.70, 0.48, 0.12, 0.11, 0.045)], 'fab-mudmelt', 0.010)
            sherds(0.72, 0.50, 0.10, 0.09, 10, on=m)
            strew(0.62, 0.70, 0.22, 0.10, 34, 'fab-mudmelt', 0.022, thick=0.7)
            tuft(0.86, 0.60, 0.05, 0.06, 40)
            jar(0.22, 0.68, 0.95)
        with working():
            act(0.42, 0.78, 'scoop', 'n', 'kneel', woman=True)


@model('fab-binsEarly', 1, 1, variants=2, **FABRIC)
def fab_bins_early():
    """Missions 1 and 2: pits lined with basketry or mud, their lids of clay mortar, and jars sunk in the ground."""
    v = variant()
    with mirrored(v == 1):
        def lidded(x, y, r):
            lathe(x, y, [(r * 1.12, 0), (r * 1.06, 0.012), (r * 0.98, 0.010)], 'basket', n=24)
            lathe(x, y, [(r, 0), (r * 0.97, 0.014), (r * 0.6, 0.020), (0.003, 0.022)], 'plasterwarm', 0.004, n=22)
            strew(x, y, r * 1.35, r * 1.2, 60, 'mudplain', 0.012)

        with item():
            lidded(0.30, 0.34, 0.115)
            lidded(0.36, 0.68, 0.10)
            x, y, r = 0.66, 0.44, 0.115      # the open one: coils of straw, grain low down in the shade
            for k in range(3):
                rr = r * (1.10 - 0.10 * k)
                tube([(x + rr * math.cos(t), y + rr * math.sin(t), 0.012 - k * 0.002) for t in np.linspace(0, math.tau, 25)], 0.0085, 'basket', n=6)
            lathe(x, y, [(r * 0.86, 0), (0.003, 0.0)], 'dark', 0.005, n=20)
            lathe(x - 0.01, y + 0.02, [(r * 0.62, 0), (0.003, 0.003)], 'grain', 0.006, n=16)
            mesh([(0.80 + 0.105 * math.cos(t) * 0.55, 0.66 + 0.105 * math.sin(t) * 0.8, 0.05 + 0.05 * math.cos(t)) for t in np.linspace(0, 5.6, 12)]
                 + [(0.816 + 0.105 * math.cos(t) * 0.55, 0.665 + 0.105 * math.sin(t) * 0.8, 0.045 + 0.05 * math.cos(t)) for t in np.linspace(0, 5.6, 12)],
                 [tuple(range(12)), tuple(range(12, 24))] + [(i, (i + 1) % 12, 12 + (i + 1) % 12, 12 + i) for i in range(12)], 'plasterwarm', name='lid')
            sunk_jar(0.82, 0.28, 0.045, 'potblack')
            basket(0.56, 0.72, 0.05, 0.035, full='grain')
        with working():
            act(0.52, 0.58, 'scoop', -40, 'kneel', woman=True, wear='kilt', who='early-woman')


# ---------------------------------------------------------------- shade

@model('fab-shade', 1, 1, variants=3, **FABRIC)
def fab_shade():
    v = variant()
    if v == 0:
        with fragile():
            pole_shade(0.18, 0.20, 0.62, 0.44, 0.44)
        with item():
            mat(0.46, 0.52, 0.46, 0.30, 3, 'fab-hairmat')
            jar(0.22, 0.66, 1.15, 'potpale')
            bowl(0.31, 0.72, 0.024)
            box(0.58, 0.34, 0.20, 0.09, 0.07, 'mudplain', bevel=0.02)
        with working():
            act(0.44, 0.70, 'sit', 's', 'sit', holds=None)
            act(0.66, 0.68, 'talk', 'w', 'sit', wear='kilt')
    elif v == 1:    # old: the roof sags, one corner is propped, half of it renewed with palm branches
        with fragile():
            for x, y, h in ((0.16, 0.22, 0.42), (0.80, 0.18, 0.40), (0.20, 0.66, 0.37), (0.78, 0.70, 0.34)):
                rod((x, y, 0), (x + 0.015, y, h + 0.03), 0.015, 'woodup')
            rod((0.90, 0.80, 0), (0.79, 0.70, 0.35), 0.011, 'woodup')
            for y, a, b in ((0.22, 0.43, 0.41), (0.68, 0.38, 0.35)):
                rod((0.10, y, a), (0.88, y - 0.02, b), 0.012, 'wood')
            sheet([(0.10, 0.15, 0.445), (0.52, 0.14, 0.440), (0.52, 0.76, 0.375), (0.12, 0.76, 0.395)], 'fab-hairmat', 0.014, 9, 0.03)
            reed_roof(0.50, 0.13, 0.40, 0.62, 0.425, 'thatch', slope=0.065)
        with item():
            jar_stand(0.24, 0.30, 2)
            mat(0.58, 0.60, 0.34, 0.24, -5)
            basket(0.36, 0.76, 0.05, 0.05)
        with working():
            act(0.56, 0.74, 'sleep', 'e', 'sit')
    else:           # a lean-to of mats, open to the south
        matfence([(0.12, 0.22), (0.86, 0.20)], 0.24)
        with fragile():
            for x in (0.14, 0.50, 0.86):
                rod((x, 0.62, 0), (x + 0.01, 0.62, 0.36), 0.013, 'woodup')
            rod((0.08, 0.62, 0.35), (0.92, 0.62, 0.345), 0.011, 'wood')
            reed_roof(0.08, 0.16, 0.84, 0.50, 0.29, 'reed', slope=-0.075)
        with item():
            mat(0.34, 0.66, 0.34, 0.20, 4, 'fab-hairmat')
            jar(0.78, 0.70, 1.1)
            jar(0.68, 0.74, 0.8, 'potpale')
        with working():
            act(0.34, 0.76, 'sit', 's', 'sit', woman=True)
            act(0.56, 0.80, 'talk', 'w', 'kneel', woman=True)


# ---------------------------------------------------------------- walls and fences

def _wall(points, v, salt=0):
    """A stretch of low wall in three ages: standing, let down in the middle, all but gone."""
    ages = ([(0, 0.30), (0.2, 0.33), (0.55, 0.29), (0.8, 0.32), (1, 0.30)], [(0, 0.31), (0.26, 0.28), (0.36, 0.14), (0.46, 0.05), (0.60, 0.04), (0.70, 0.16), (0.80, 0.26), (1, 0.29)], [(0, 0.27), (0.12, 0.20), (0.3, 0.10), (0.5, 0.13), (0.66, 0.05), (0.85, 0.09), (1, 0.20)])
    mudwall(points, ages[v], 0.075, salt=salt, rough=1.0 + v * 0.5, wander=0.022)
    (x0, y0), (x1, y1) = points[0], points[-1]
    at = lambda t, off: (x0 + (x1 - x0) * t + off * (y1 != y0 and abs(y1 - y0) > abs(x1 - x0)), y0 + (y1 - y0) * t + off * (abs(x1 - x0) >= abs(y1 - y0)))  # noqa: E731
    long = math.hypot(x1 - x0, y1 - y0)
    flat = abs(x1 - x0) >= abs(y1 - y0)
    c = rng(f'wall{salt}')
    with item():
        if v:       # what fell lies at its foot, half melted
            t = 0.53 if v == 1 else 0.42
            x, y = at(t, 0.07)
            r = 0.20 if v == 1 else 0.30
            mound([(x, y, r if flat else 0.13, 0.13 if flat else r, 0.055), (*at(t + 0.16 / long, 0.12), 0.11, 0.10, 0.035)], 'fab-mudmelt', 0.010, salt=salt)
            spots = []
            for _ in range(9 if v == 1 else 5):
                px, py = at(t + c.uniform(-0.28, 0.28) / long, c.uniform(0.06, 0.20))
                spots.append((px, py, 0.0, c.uniform(0, 180), c.random() < 0.3))
            bricklay(spots, 'mudplain', salt=salt)
        x, y = at(0.16, 0.13)
        tuft(x, y, 0.045, 0.06, 40, salt=salt)
        if v == 0:
            x, y = at(0.80, 0.11)
            lying_jar(x, y, 0.8, turn=25)
            sherds(*at(0.70, 0.13), 0.09, 0.05, 9)


# A wall runs from the wall of one building to that of the next, so it goes on beyond its own tiles: a house's wall
# stands up to 0.14 of a tile inside its plot (`TOUCHES` in src/life/fabric.ts). What is too long goes under the
# neighbour's picture, except in the north, where nothing is drawn over it.
OUT, NORTH = 0.16, 0.08


@model('fab-wall', 2, 1, variants=3, **FABRIC)
def fab_wall():
    v = variant()
    if v == 0:      # with a way through: brick jambs, a thick sill, no door any more
        mudwall([(-OUT, 0.49), (0.62, 0.50), (1.14, 0.49)], [(0, 0.31), (0.5, 0.34), (0.94, 0.33), (1, 0.30)], 0.075, wander=0.02)
        mudwall([(1.46, 0.50), (2.0 + OUT, 0.51)], [(0, 0.33), (0.4, 0.30), (1, 0.31)], 0.075, salt=1)
        box(1.15, 0.465, 0.30, 0.07, 0.025, 'mudplain', bevel=0.01)
        stage.door(1.30, 0.50)
        with item():
            tuft(0.24, 0.60, 0.045, 0.06, 40)
            ribs(0.60, 0.60, 12, 0.46, 2, 0.03, 0.035)
            sherds(1.72, 0.64, 0.12, 0.06, 12)
    else:
        _wall([(-OUT, 0.49), (0.7, 0.51), (1.4, 0.48), (2.0 + OUT, 0.51)], v)


@model('fab-wallDown', 1, 2, variants=3, **FABRIC)
def fab_wall_down():
    v = variant()
    if v == 0:
        mudwall([(0.48, -NORTH), (0.51, 0.70)], [(0, 0.31), (0.6, 0.33), (1, 0.30)], 0.075, wander=0.02)
        mudwall([(0.50, 1.02), (0.48, 2.0 + OUT)], [(0, 0.32), (0.5, 0.29), (1, 0.31)], 0.075, salt=1, wander=0.02)
        stage.door(0.50, 0.86)
        with item():
            lying_jar(0.66, 1.42, 0.8, turn=70)
            tuft(0.36, 1.70, 0.045, 0.06, 40)
            sherds(0.34, 0.40, 0.07, 0.10, 10)
    else:
        _wall([(0.48, -NORTH), (0.52, 0.7), (0.49, 1.4), (0.52, 2.0 + OUT)], v)


@model('fab-wallSmall', 1, 1, variants=2, **FABRIC)
def fab_wall_small():
    """Whole: a gap of one tile leaves no room for a stretch that has come down."""
    _wall([(-OUT, 0.49), (0.5, 0.52 if variant() == 0 else 0.47), (1.0 + OUT, 0.49)], 0, salt=variant())


@model('fab-wallShort', 1, 1, variants=2, **FABRIC)
def fab_wall_short():
    """The same from north to south."""
    _wall([(0.49, -NORTH), (0.52 if variant() == 0 else 0.47, 0.5), (0.50, 1.0 + OUT)], 0, salt=2 + variant())


@model('fab-wallEarly', 2, 1, variants=2, **FABRIC)
def fab_wall_early():
    """Missions 1 and 2: posts and mats with a thin skin of mud on one side."""
    v = variant()
    matfence([(-OUT, 0.48), (1.0, 0.51), (2.0 + OUT, 0.50)], 0.28, coat=0.7 if v == 0 else 0.35, gap=None if v == 0 else (2,))
    with item():
        if v == 1:
            sheet([(0.52, 0.56, 0.05), (0.74, 0.54, 0.03), (0.77, 0.74, 0.008), (0.50, 0.76, 0.010)], 'fab-hairmat', 0.007, 7, 0.0, 0.004, 2)
            strew(0.62, 0.62, 0.2, 0.12, 40, 'mudplain', 0.018)
        tuft(1.60, 0.60, 0.05, 0.06, 40)


@model('fab-wallDownEarly', 1, 2, variants=2, **FABRIC)
def fab_wall_down_early():
    v = variant()
    matfence([(0.48, -NORTH), (0.51, 1.0), (0.50, 2.0 + OUT)], 0.28, coat=0.6, gap=None if v == 0 else (1,))
    with item():
        if v == 1:
            sheet([(0.54, 0.26, 0.05), (0.74, 0.28, 0.012), (0.75, 0.48, 0.008), (0.54, 0.50, 0.03)], 'fab-hairmat', 0.007, 7, 0.0, 0.004, 2)
        tuft(0.62, 1.50, 0.05, 0.06, 40)


@model('fab-wallSmallEarly', 1, 1, variants=2, **FABRIC)
def fab_wall_small_early():
    matfence([(-OUT, 0.49), (1.0 + OUT, 0.51)], 0.28, coat=0.8 if variant() == 0 else 0.25, salt=variant())


@model('fab-wallShortEarly', 1, 1, variants=2, **FABRIC)
def fab_wall_short_early():
    matfence([(0.50, -NORTH), (0.49, 1.0 + OUT)], 0.28, coat=0.8 if variant() == 0 else 0.25, salt=variant())


def _fence(points, v, salt=0):
    if v == 0:
        fence(points, 0.24)
    elif v == 1:
        thorns(points, 0.19, 0.10, salt=salt)
    else:           # mended: reeds, an old mat, thorn in the gap
        (x0, y0), (x1, y1) = points[0], points[-1]
        at = lambda t: (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)  # noqa: E731
        fence([at(0.0), at(0.42)], 0.23)
        thorns([at(0.40), at(0.64)], 0.17, 0.07, salt=salt)
        matfence([at(0.64), at(1.0)], 0.21)


@model('fab-fence', 2, 1, variants=3, **FABRIC)
def fab_fence():
    _fence([(0.02, 0.49), (0.68, 0.52), (1.30, 0.48), (1.98, 0.51)], variant())


@model('fab-fenceDown', 1, 2, variants=3, **FABRIC)
def fab_fence_down():
    _fence([(0.49, 0.02), (0.52, 0.68), (0.48, 1.30), (0.51, 1.98)], variant())


# ---------------------------------------------------------------- rubbish, fuel, bricks

def _midden(bumps, spread, n, salt=0):
    """Years of ash and sweepings tipped from baskets: grey, with sherds, straw, bones and burnt lumps in it."""
    m = mound(bumps, 'fab-ash', 0.007, salt=salt)
    for x, y, rx, ry in spread:
        strew(x, y, rx, ry, n, 'fab-ash', 0.011, on=m)
        strew(x, y, rx * 0.8, ry * 0.8, n // 4, 'fab-soot', 0.010, on=m)
        strew(x, y, rx * 0.95, ry * 0.95, n // 4, 'fab-mudmelt', 0.016, on=m)
        sherds(x, y, rx, ry, n // 7, on=m, salt=salt)
        stalks(x, y, rx * 0.8, ry * 0.8, n // 4, on=m)
        strew(x, y, rx * 0.85, ry * 0.85, max(4, n // 40), 'fab-bone', 0.010, on=m)
    return m


@model('fab-ash', 2, 2, variants=3, **FABRIC)
def fab_ash():
    v = variant()
    with litter():
        if v == 0:
            m = _midden([(0.70, 0.85, 0.52, 0.44, 0.17), (1.28, 0.72, 0.42, 0.36, 0.13), (1.10, 1.24, 0.50, 0.38, 0.10), (0.50, 1.36, 0.30, 0.24, 0.07), (1.62, 1.12, 0.20, 0.20, 0.05)], [(0.72, 0.90, 0.60, 0.52), (1.32, 0.98, 0.52, 0.56), (0.80, 1.45, 0.55, 0.34)], 330)
            with item():
                lying_jar(1.34, 1.30, 1.1, turn=40, z=m(1.34, 1.30))
                lathe(0.62, 1.12, [(0.030, 0), (0.055, 0.03), (0.060, 0.05), (0.050, 0.046), (0.03, 0.02)], 'pot', m(0.62, 1.12) - 0.012, n=16)
                brush(1.50, 0.62, 0.22, 0.05, 0.03, 16, 40)
        elif v == 1:    # the tip has crept down the slope towards the south
            m = _midden([(0.52, 0.52, 0.38, 0.32, 0.15), (0.86, 0.80, 0.40, 0.36, 0.13), (1.22, 1.12, 0.42, 0.36, 0.11), (1.46, 1.52, 0.34, 0.26, 0.06), (0.60, 1.20, 0.26, 0.26, 0.05)], [(0.60, 0.66, 0.50, 0.46), (1.12, 1.05, 0.52, 0.46), (1.42, 1.56, 0.40, 0.28)], 330)
            with item():
                lying_jar(0.90, 1.08, 1.0, 'potpale', turn=110, z=m(0.90, 1.08))
                tuft(0.34, 1.10, 0.06, 0.08, 60)
        else:           # old, sunk and grown over; a fresh grey load on one side
            m = mound([(0.86, 0.90, 0.72, 0.60, 0.13), (1.36, 1.30, 0.40, 0.34, 0.08)], 'fab-mudmelt', 0.010, salt=2)
            for x, y, rx, ry in ((0.86, 0.95, 0.75, 0.62), (1.35, 1.30, 0.44, 0.38)):
                sherds(x, y, rx, ry, 70, on=m)
                strew(x, y, rx, ry, 200, 'fab-ash', 0.012, on=m)
                strew(x, y, rx, ry, 9, 'fab-bone', 0.010, on=m)
            for x, y in ((0.62, 1.38), (1.18, 0.70), (0.34, 0.92), (1.52, 1.52)):
                with item():
                    tuft(x, y, 0.07, 0.09, 70)
            _midden([(1.40, 0.62, 0.22, 0.18, 0.07), (1.62, 0.78, 0.14, 0.12, 0.05)], [(1.46, 0.68, 0.30, 0.24)], 260, salt=5)
    with working():
        act(1.62, 1.40 if v != 1 else 0.76, 'pour', 'w', 'bend', woman=True, holds='basket')
        if v == 0:
            dog(0.52, 1.66, 'e', act='lie' if stage.now.painted else 'stand')


@model('fab-ashSmall', 1, 1, variants=3, **FABRIC)
def fab_ash_small():
    v = variant()
    with litter():
        if v == 0:
            m = _midden([(0.42, 0.44, 0.30, 0.26, 0.09), (0.64, 0.62, 0.22, 0.20, 0.06)], [(0.48, 0.52, 0.40, 0.34)], 380)
            with item():
                lying_jar(0.30, 0.72, 0.9, turn=15, z=m(0.30, 0.72))
        elif v == 1:
            m = _midden([(0.60, 0.46, 0.26, 0.24, 0.07), (0.32, 0.56, 0.20, 0.17, 0.05), (0.58, 0.74, 0.15, 0.12, 0.03)], [(0.50, 0.54, 0.40, 0.34)], 360, salt=1)
            with item():
                brush(0.36, 0.40, 0.22, 0.05, 0.03, 14, 60)
        else:           # sweepings of the potter's and the kitchen side: more sherd than ash
            m = _midden([(0.50, 0.52, 0.34, 0.26, 0.06)], [(0.50, 0.54, 0.41, 0.35)], 230, salt=2)
            sherds(0.48, 0.52, 0.34, 0.28, 80, on=m, salt=7, size=0.020)
            with item():
                tuft(0.80, 0.80, 0.05, 0.07, 45)
    with working():
        if v == 0:
            dog(0.66, 0.84, 'w', act='lie' if stage.now.painted else 'stand')
        elif v == 1:
            act(0.84, 0.76, 'pour', 'w', 'bend', woman=True, holds='basket', size=0.76)


@model('fab-wood', 1, 1, variants=3, **FABRIC)
def fab_wood():
    """Fuel for the ovens: brushwood, cakes of dung and chaff, ribs of palm fronds."""
    v = variant()
    with item():
        if v == 0:
            brush(0.36, 0.34, 0.50, 0.17, 0.17, 150, 6)
            cake_stack(0.76, 0.64, 0.105, 6)
            cakes(0.36, 0.76, 11, wide=0.24, deep=0.11)
            strew(0.5, 0.6, 0.34, 0.26, 120, 'fab-straw', 0.007)
        elif v == 1:
            ribs(0.44, 0.30, 60, 0.62, 3, 0.11, 0.10)
            ribs(0.52, 0.52, 22, 0.55, -8, 0.05, 0.06, 'thatch', salt=2)
            brush(0.60, 0.76, 0.34, 0.09, 0.08, 60, 12)
            for x, y, r in ((0.16, 0.74, 0.024), (0.17, 0.80, 0.020)):
                rod((x, y, r), (x + 0.22, y + 0.03, r), r, 'trunk')
        else:
            cake_stack(0.28, 0.32, 0.12, 7)
            cake_stack(0.56, 0.26, 0.085, 4, salt=1)
            cakes(0.52, 0.66, 20, wide=0.34, deep=0.18)
            ribs(0.82, 0.36, 26, 0.42, 86, 0.06, 0.05)
    with working():
        if v != 1:
            act(0.62 if v == 0 else 0.20, 0.80 if v == 0 else 0.72, 'squat', 'w' if v == 0 else 'e', 'kneel', woman=True, size=0.76)


@model('fab-bricks', 1, 1, variants=3, **FABRIC)
def fab_bricks():
    """A few rows of bricks struck beside the pit they came from: dark while wet, pale when dry, then stacked on edge."""
    v = variant()
    c = rng('bricks')
    with mirrored(v == 1):
        with item():
            m = mound([(0.23, 0.30, 0.17, 0.15, 0.03)], 'mudwet', 0.008)        # what is trodden and ready
            lathe(0.24, 0.29, [(0.10, 0), (0.002, 0.001)], 'fab-soilwet', 0.030, n=18, squash=0.8)
            strew(0.24, 0.32, 0.22, 0.18, 130, 'fab-soilwet', 0.014)
            stalks(0.26, 0.32, 0.22, 0.18, 70, on=m)
            wet, half, dry = [], [], []
            rows = (7, 5, 3)[v]
            for j in range(rows):
                y = 0.50 + j * 0.050 + (0.05 if v == 1 else 0) + (0.18 if v == 2 else 0)
                n = 8 if j < rows - 1 else 4 + 2 * v
                for i in range(n):
                    if c.random() < 0.03:
                        continue
                    x = 0.12 + i * 0.074 + 0.006 * j + c.uniform(-0.003, 0.003)
                    (dry if j < 2 or v == 2 else half if j < 4 else wet).append((x, y + c.uniform(-0.002, 0.002), 0.0, c.uniform(-3, 3), False))
            bricklay(wet, 'fab-soilwet', salt=1)
            bricklay(half, 'fab-mudyoung', salt=2)
            bricklay(dry, 'mudplain', salt=3)
            stack = []
            for k in range(4 if v != 1 else 5):
                for i in range(9 - (k == 3) * 4):
                    for d in (0, 1):
                        stack.append((0.62 + i * 0.033 + c.uniform(-0.002, 0.002), 0.22 + d * 0.068, k * 0.032, 90 + c.uniform(-3, 3), True))
                        if v == 2:      # the batch is dry and nearly all of it stands in stacks
                            stack.append((0.16 + i * 0.033 + c.uniform(-0.002, 0.002), 0.50 + d * 0.068, min(k, 2) * 0.032, 90 + c.uniform(-3, 3), True))
                            stack.append((0.62 + i * 0.033 + c.uniform(-0.002, 0.002), 0.55 + d * 0.068, k * 0.032, 90 + c.uniform(-3, 3), True))
            bricklay(stack, 'mudplain', salt=4)
            bricklay([(0.88, 0.40, 0, 24, False), (0.80, 0.42, 0, 110, False), (0.86, 0.46, 0, 60, True)], 'mudplain', salt=5)
            jar(0.42, 0.20, 1.1)
            for q in (0, 0.036) if v != 2 else ():            # the mould, a box of four boards with a handle
                box(0.735, 0.60 + q, 0.075, 0.006, 0.02, 'wood', bevel=0)
            for q in (0, 0.069) if v != 2 else ():
                box(0.735 + q, 0.60, 0.006, 0.042, 0.02, 'wood', bevel=0)
            if v != 2:
                rod((0.80, 0.605, 0.014), (0.86, 0.60, 0.014), 0.006, 'wood')
        with working():
            if v == 2:
                act(0.50, 0.80, 'scoop', 'w', 'kneel', wear='loin')
                return
            act(0.78, 0.76, 'mould', 'w', 'bend', wear='loin')
            act(0.44, 0.36, 'hoe', 'w', holds='hoe', wear='loin')


# ---------------------------------------------------------------- kitchen beds

def _waffle(x, y, nx, ny, step=0.088, rim=0.020, salt=0, late=0.25):
    """A bed of small squares parted by low rims of mud, one plant or a tuft in each, some empty."""
    c = _chance(f'waffle{x:.2f}{y:.2f}{salt}')
    w, d, h = nx * step + rim, ny * step + rim, 0.034
    stage.keep_off(x + 0.03, y + 0.03, w - 0.06, d - 0.06)
    box(x, y, w, d, h * 0.62, 'fab-soilwet', bevel=0)
    for i in range(nx + 1):
        box(x + i * step, y, rim, d, h + c.uniform(-0.004, 0.004), 'mudplain', bevel=0.007)
    for j in range(ny + 1):
        box(x, y + j * step, w, rim, h + c.uniform(-0.004, 0.004), 'mudplain', bevel=0.007)
    sets = {'fab-lettuce': [], 'fab-onion': [], 'leaf': []}
    for j in range(ny):
        kind = ('fab-lettuce', 'fab-onion', 'leaf')[int(c.integers(0, 3)) if j % 2 == 0 else 0]
        for i in range(nx):
            if c.random() < late:
                continue
            sets[kind].append((x + rim + i * step + (step - rim) / 2, y + rim + j * step + (step - rim) / 2))
    with stage.fragile():
        for kind, spots in sets.items():
            foot, tip, side, wide = [], [], [], []
            for px, py in spots:
                grown = c.uniform(0.55, 1.1)
                n = {'fab-lettuce': 13, 'fab-onion': 11, 'leaf': 22}[kind]
                a = c.uniform(0, math.tau, n)
                reach, high = {'fab-lettuce': (0.018, 0.075), 'fab-onion': (0.016, 0.062), 'leaf': (0.034, 0.030)}[kind]
                q = np.linspace(0.2, 1.0, n) * reach * grown
                f = np.tile([px, py, h * 0.6], (n, 1)) + c.normal(0, 0.004, (n, 3)) * (1, 1, 0)
                foot.append(f)
                tip.append(f + np.stack([q * np.cos(a), q * np.sin(a), high * grown * c.uniform(0.7, 1.05, n)], axis=1))
                side.append(np.stack([-np.sin(a), np.cos(a), 0 * a], axis=1))
                wide.append(np.full(n, {'fab-lettuce': 0.018, 'fab-onion': 0.0045, 'leaf': 0.015}[kind]))
            if foot:
                blades(np.concatenate(foot), np.concatenate(tip), np.concatenate(side), np.concatenate(wide), kind)


def _channel(points, basin):
    """A little ditch in the mud that brings water as far as a dipping hole; from there it goes by the pot."""
    c = rng(f'channel{points[0]}')
    tube([(x, y, 0.002) for x, y in points], 0.030, 'mudplain', n=8)
    v, f = [], []
    for i, (x, y) in enumerate(points):
        a = points[max(0, i - 1)]
        b = points[min(len(points) - 1, i + 1)]
        n = math.hypot(b[0] - a[0], b[1] - a[1])
        ox, oy, w = -(b[1] - a[1]) / n, (b[0] - a[0]) / n, 0.016 + c.uniform(-0.002, 0.003)
        v += [(x - ox * w, y - oy * w, 0.0345), (x + ox * w, y + oy * w, 0.0345)]
        if i:
            f.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    mesh(v, f, 'water', name='water')
    x, y = basin
    lathe(x, y, [(0.090, 0), (0.078, 0.030), (0.064, 0.034), (0.056, 0.030)], 'mudwet', n=18, squash=0.85)
    lathe(x, y, [(0.062, 0), (0.002, 0.001)], 'water', 0.031, n=18, squash=0.85)


@model('fab-plot', 2, 1, variants=2, **FABRIC)
def fab_plot():
    v = variant()
    with mirrored(v == 1):
        mudwall([(1.10, 0.08), (0.08, 0.09), (0.09, 0.91), (1.28, 0.92)], [(0, 0.04), (0.1, 0.10), (0.6, 0.12), (0.94, 0.09), (1, 0.04)], 0.045)
        if v == 0:
            _waffle(0.17, 0.20, 9, 7, salt=v)
            _waffle(1.12, 0.36, 4, 5, salt=v + 5, late=0.4)
        else:
            _waffle(0.17, 0.18, 6, 7, salt=v)
            _waffle(0.86, 0.32, 7, 5, salt=v + 5, late=0.35)
        _channel([(1.97, 0.18), (1.80, 0.20), (1.66, 0.17), (1.50, 0.20), (1.34, 0.19)], (1.26, 0.20)) if v == 0 else _channel([(1.97, 0.66), (1.86, 0.62), (1.78, 0.52), (1.74, 0.38)], (1.72, 0.30))
        with item():
            jar(1.62, 0.36 if v == 0 else 0.80, 0.95)
            jar(1.72, 0.42 if v == 0 else 0.86, 0.85, 'potpale')
            basket(1.66, 0.72 if v == 0 else 0.62, 0.05, 0.05, full='fab-lettuce')
        with fragile():
            tuft(1.86, 0.84, 0.06, 0.08, 60, 'fab-onion')
        with working():
            act(1.04, 0.70 if v == 0 else 0.86, 'pour', 'w' if v == 0 else 'n', 'bend', holds='jar', wear='loin')
            act(1.60, 0.56 if v == 0 else 0.48, 'pluck', 'w', 'kneel', wear='loin')


@model('fab-plotSmall', 1, 1, variants=2, **FABRIC)
def fab_plot_small():
    v = variant()
    with mirrored(v == 1):
        mudwall([(0.70, 0.08), (0.08, 0.09), (0.09, 0.80)], [(0, 0.04), (0.2, 0.10), (0.7, 0.11), (1, 0.05)], 0.045)
        _waffle(0.17, 0.18, 6, 7 - v, salt=v)
        _channel([(0.98, 0.16), (0.90, 0.20), (0.87, 0.30), (0.86, 0.38)], (0.85, 0.46))
        with item():
            jar(0.88, 0.66, 0.9)
            bowl(0.80, 0.72, 0.03)
        with working():
            act(0.80, 0.86, 'pluck', 'n', 'kneel', woman=True)


def _patch(x, y, rx, ry, salt=0):
    """Ground scratched with a hoe: uneven, no grid, a few plants."""
    c = _chance(f'patch{salt}')
    stage.keep_off(x - rx * 0.86, y - ry * 0.86, rx * 1.72, ry * 1.72, round=True)
    m = mound([(x - rx * 0.16, y - ry * 0.2, rx * 0.84, ry * 0.76, 0.018), (x + rx * 0.3, y + ry * 0.3, rx * 0.70, ry * 0.64, 0.016)], 'fab-soilwet', 0.010, salt=salt)
    strew(x, y, rx, ry, int(2500 * rx * ry), 'muddark', 0.018, on=m, thick=0.6)
    with stage.fragile():
        for _ in range(int(240 * rx * ry)):
            a, q = c.uniform(0, math.tau), math.sqrt(c.random())
            tuft(x + rx * 0.8 * q * math.cos(a), y + ry * 0.75 * q * math.sin(a), 0.028, 0.050, 12, 'fab-onion' if c.random() < 0.5 else 'fab-lettuce', salt=1)


@model('fab-plotEarly', 2, 1, variants=2, **FABRIC)
def fab_plot_early():
    """Missions 1 and 2: patches scratched with a hoe, no two alike, thorn against the goats."""
    v = variant()
    with mirrored(v == 1):
        _patch(0.52, 0.50, 0.40, 0.33)
        _patch(1.36, 0.58, 0.34, 0.26, 1)
        thorns([(0.08, 0.70), (0.10, 0.24), (0.36, 0.09), (0.90, 0.10)], 0.14, 0.06)
        if v == 0:
            thorns([(1.40, 0.20), (1.86, 0.26), (1.90, 0.70)], 0.13, 0.06, salt=1)
        with item():
            jar(0.98, 0.30, 0.9, 'potblack')
        with working():
            act(0.98, 0.56, 'hoe', 'e', holds='hoe', wear='loin', who='early-man')


@model('fab-plotSmallEarly', 1, 1, variants=2, **FABRIC)
def fab_plot_small_early():
    v = variant()
    _patch(0.50, 0.52, 0.38, 0.32)
    thorns([(0.10, 0.60), (0.12, 0.28), (0.34, 0.12)] if v == 0 else [(0.50, 0.10), (0.84, 0.20), (0.91, 0.52)], 0.13, 0.06)
    with item():
        jar(0.86 if v == 0 else 0.14, 0.76, 0.85, 'potblack')
    with working():
        act(0.80 if v == 0 else 0.20, 0.52, 'hoe', 'w' if v == 0 else 'e', holds='hoe', wear='loin', who='early-man')


# ---------------------------------------------------------------- loom

@model('fab-loom', 1, 1, variants=2, **FABRIC)
def fab_loom():
    """A ground loom: two beams on four pegs, white threads a hand's breadth above the soil, the cloth growing at one end."""
    v = variant()
    c = rng('loom')
    x0, y0, w, long = (0.16, 0.34, 0.26, 0.62) if v == 0 else (0.36, 0.12, 0.27, 0.66)       # west to east, or north to south

    def at(u, k, z):    # u along the threads, k across
        return (x0 + u, y0 + k, z) if v == 0 else (x0 + k, y0 + u, z)
    with item():
        for u in (0, long):
            rod(at(u, -0.05, 0.036), at(u, w + 0.05, 0.036), 0.013, 'wood')
            for k in (-0.035, w + 0.035):
                rod(at(u + (0.02 if u else -0.02), k, 0), at(u + (0.02 if u else -0.02), k, 0.075), 0.011, 'woodup')
        done = 0.42 if v == 0 else 0.30
        cloth_ = [at(0.012, 0.012, 0.040), at(long * done, 0.016, 0.040), at(long * done, w - 0.012, 0.040), at(0.012, w - 0.014, 0.040)]
        sheet(cloth_, 'linen', 0.004, 6, 0.003)
        ks = np.linspace(0.014, w - 0.014, 44)
        stems([at(long * done, k, 0.038) for k in ks], [at(long, k, 0.040) for k in ks], 0.0016, 'linen', taper=1.0)
        for u, z in ((done + 0.14, 0.058), (done + 0.24, 0.050)):       # the heddle rod on its stones, and the rod that keeps the threads apart
            rod(at(long * u, -0.03, z), at(long * u, w + 0.03, z), 0.0085, 'woodpale')
        for k in (-0.035, w + 0.035):
            p = at(long * (done + 0.14), k, 0.022)
            ball(*p, 0.024, 'rock', n=8, rough=0.2, seed=int(k * 100) % 7)
        rod(at(long * done + 0.02, w * 0.3, 0.050), at(long * done + 0.05, w + 0.06, 0.050), 0.006, 'wood')
        basket(0.80, 0.16, 0.05, 0.05, full='linen') if v == 0 else basket(0.16, 0.24, 0.05, 0.05, full='linen')
        jar(0.92 if v == 0 else 0.86, 0.24 if v == 0 else 0.20, 0.85, 'potpale')
        stalks(0.84, 0.78, 0.09, 0.06, 60, 'fab-straw', 0.08)
        mat(0.42, 0.78, 0.26, 0.14, 2, 'fab-hairmat') if v == 0 else mat(0.80, 0.42, 0.14, 0.28, 3, 'fab-hairmat')
    with working():
        if v == 0:
            act(0.42, 0.74, 'weave', 'n', 'kneel', woman=True)
            act(0.40, 0.20, 'weave', 's', 'kneel', woman=True)
        else:
            act(0.78, 0.36, 'weave', 'w', 'kneel', woman=True)
            act(0.22, 0.42, 'weave', 'e', 'kneel', woman=True)


# ---------------------------------------------------------------- ruins

@model('fab-ruin', 2, 2, variants=3, **FABRIC)
def fab_ruin():
    """A house given up long ago: its walls washed down to stumps in their own mud, and a path across."""
    v = variant()
    if v == 0:      # two rooms; people cut through by the old door
        with item():
            m = mound([(0.42, 0.42, 0.34, 0.26, 0.07), (1.30, 0.40, 0.40, 0.24, 0.06), (0.34, 1.10, 0.24, 0.34, 0.055), (1.60, 1.10, 0.22, 0.40, 0.06), (1.36, 1.60, 0.36, 0.18, 0.045)], 'fab-mudmelt', 0.010)
        mudwall([(1.22, 0.28), (0.26, 0.26), (0.25, 1.60), (0.62, 1.62)], [(0, 0.10), (0.1, 0.24), (0.26, 0.34), (0.42, 0.22), (0.62, 0.12), (0.8, 0.17), (1, 0.05)], 0.08, rough=1.6)
        mudwall([(1.02, 1.63), (1.70, 1.60), (1.72, 0.30), (1.44, 0.28)], [(0, 0.06), (0.2, 0.14), (0.42, 0.08), (0.66, 0.20), (0.88, 0.30), (1, 0.08)], 0.08, salt=1, rough=1.6)
        mudwall([(0.98, 0.32), (1.00, 0.86)], [(0, 0.20), (0.5, 0.12), (1, 0.04)], 0.07, salt=2, rough=1.6)
        with item():
            sunk_jar(0.44, 1.38, 0.05, full='fab-mudmelt')
            sherds(1.40, 0.90, 0.24, 0.22, 26, on=m)
            strew(0.60, 0.60, 0.26, 0.22, 26, 'fab-mudmelt', 0.026, on=m, thick=0.7)
            tuft(0.40, 0.62, 0.07, 0.09, 60)
            tuft(1.56, 1.42, 0.08, 0.10, 70)
            tuft(1.52, 0.46, 0.05, 0.07, 40)
    elif v == 1:    # older: hardly more than a plan drawn in low banks; ash has been tipped into one corner
        with item():
            m = mound([(0.30, 0.90, 0.20, 0.66, 0.06), (0.95, 0.30, 0.70, 0.18, 0.07), (1.70, 0.80, 0.18, 0.54, 0.055), (0.96, 1.06, 0.42, 0.14, 0.045)], 'fab-mudmelt', 0.010)
        mudwall([(0.28, 1.66), (0.30, 0.30), (0.92, 0.28)], [(0, 0.03), (0.2, 0.09), (0.45, 0.07), (0.68, 0.15), (0.85, 0.11), (1, 0.05)], 0.09, rough=2)
        mudwall([(1.30, 0.29), (1.70, 0.32), (1.70, 1.30)], [(0, 0.04), (0.3, 0.13), (0.6, 0.08), (1, 0.03)], 0.09, salt=1, rough=2)
        mudwall([(0.60, 1.07), (1.32, 1.05)], [(0, 0.03), (0.5, 0.09), (1, 0.03)], 0.08, salt=2, rough=2)
        with item():
            _midden([(1.38, 0.62, 0.22, 0.20, 0.07)], [(1.38, 0.64, 0.28, 0.26)], 230, salt=3)
            for x, y in ((0.46, 1.60), (0.56, 0.50), (1.60, 1.56), (1.04, 0.86)):
                tuft(x, y, 0.07, 0.09, 60)
            sherds(0.80, 1.50, 0.36, 0.2, 22)
    else:           # not long empty: one corner still stands to a man's height, the roof poles are gone, bricks were carried off
        mudwall([(1.18, 0.26), (0.24, 0.24), (0.26, 0.96)], [(0, 0.14), (0.12, 0.28), (0.3, 0.52), (0.55, 0.56), (0.72, 0.42), (0.9, 0.18), (1, 0.08)], 0.085, rough=1.3)
        mudwall([(0.27, 1.24), (0.26, 1.68), (0.78, 1.70)], [(0, 0.06), (0.4, 0.16), (0.7, 0.11), (1, 0.04)], 0.08, salt=1, rough=1.5)
        mudwall([(1.12, 1.70), (1.72, 1.68), (1.70, 0.62)], [(0, 0.07), (0.3, 0.13), (0.6, 0.18), (0.85, 0.09), (1, 0.03)], 0.08, salt=2, rough=1.5)
        with item():
            m = mound([(0.46, 0.46, 0.30, 0.26, 0.09), (0.40, 1.52, 0.22, 0.20, 0.05), (1.52, 1.50, 0.24, 0.22, 0.05), (1.10, 0.42, 0.26, 0.16, 0.05)], 'fab-mudmelt', 0.012)
            c = rng('fallen')
            bricklay([(0.50 + c.gauss(0, 0.14), 0.62 + c.gauss(0, 0.10), 0.0, c.uniform(0, 180), c.random() < 0.3) for _ in range(20)], 'mudplain')
            rod((0.60, 0.80, 0.03), (1.16, 0.62, 0.02), 0.016, 'wood')
            strew(0.9, 1.0, 0.36, 0.26, 90, 'fab-straw', 0.010)
            lying_jar(1.30, 1.20, 0.9, turn=70)
            tuft(1.56, 0.96, 0.05, 0.07, 45)


@model('fab-ruinSmall', 2, 1, variants=2, **FABRIC)
def fab_ruin_small():
    v = variant()
    with mirrored(v == 1):
        with item():
            m = mound([(0.42, 0.40, 0.34, 0.24, 0.07), (1.56, 0.44, 0.24, 0.30, 0.055), (0.84, 0.28, 0.30, 0.14, 0.05)], 'fab-mudmelt', 0.010)
        mudwall([(1.04, 0.18), (0.20, 0.20), (0.22, 0.80), (0.60, 0.82)], [(0, 0.05), (0.2, 0.16), (0.42, 0.32), (0.58, 0.20), (0.8, 0.11), (1, 0.04)] if v == 0 else [(0, 0.03), (0.3, 0.10), (0.5, 0.15), (0.7, 0.08), (1, 0.03)], 0.08, rough=1.7)
        mudwall([(1.38, 0.20), (1.74, 0.19), (1.75, 0.82), (1.40, 0.83)], [(0, 0.06), (0.25, 0.20), (0.5, 0.13), (0.75, 0.16), (1, 0.04)], 0.08, salt=1, rough=1.7)
        with item():
            sherds(1.52, 0.56, 0.18, 0.18, 18, on=m)
            strew(0.60, 0.56, 0.22, 0.18, 22, 'fab-mudmelt', 0.026, on=m, thick=0.7)
            tuft(0.40, 0.66, 0.07, 0.09, 60)
            tuft(1.62, 0.34, 0.05, 0.07, 45)
            if v == 1:
                sunk_jar(0.52, 0.42, 0.05, full='fab-mudmelt')


@model('fab-ruinEarly', 2, 2, variants=2, **FABRIC)
def fab_ruin_early():
    """Missions 1 and 2: a hut that was left: stumps of posts, a heap of daub and rotten reeds, the hearth still black."""
    v = variant()
    c = rng('posts')
    with mirrored(v == 1):
        for i in range(17):
            x, y = oval(0.86, 0.84, 0.58, 0.44, 0, 360 * 16 / 17, 16, 3.4)[i]
            if i in (4, 5):
                continue
            h = c.choice((0.03, 0.05, 0.09, 0.16, 0.26)) if v == 0 else c.choice((0.02, 0.03, 0.05, 0.07))
            rod((x, y, 0), (x + c.uniform(-0.03, 0.03), y + c.uniform(-0.02, 0.02), h), 0.013, 'woodup')
        with item():
            m = mound([(0.52, 0.54, 0.26, 0.20, 0.05), (1.20, 0.50, 0.26, 0.18, 0.045), (0.44, 1.14, 0.18, 0.16, 0.03)], 'fab-mudmelt', 0.010)
            strew(0.80, 0.84, 0.56, 0.42, 60, 'mudplain', 0.024, on=m, thick=0.6)
            stalks(0.84, 0.70, 0.50, 0.34, 330, 'fab-hairmat', 0.16, on=m)
            brush(1.10, 1.02, 0.44, 0.10, 0.04, 30, -14, 'fab-twiggrey')
            _hearth_pit(0.70, 1.02, 0.09)
            sherds(1.40, 1.40, 0.24, 0.18, 18, m='potblack')
            tuft(1.52, 0.80, 0.07, 0.09, 60)
            tuft(0.30, 1.52, 0.06, 0.08, 50)


@model('fab-ruinSmallEarly', 2, 1, variants=2, **FABRIC)
def fab_ruin_small_early():
    v = variant()
    c = rng('posts')
    with mirrored(v == 1):
        for i, (x, y) in enumerate(oval(0.84, 0.48, 0.56, 0.32, 0, 338, 15, 3.2)):
            if i in (4, 5):
                continue
            rod((x, y, 0), (x + c.uniform(-0.03, 0.03), y, c.choice((0.03, 0.05, 0.08, 0.14, 0.22))), 0.013, 'woodup')
        with item():
            m = mound([(0.52, 0.32, 0.24, 0.15, 0.045), (1.16, 0.34, 0.22, 0.15, 0.04)], 'fab-mudmelt', 0.010)
            strew(0.80, 0.50, 0.52, 0.30, 46, 'mudplain', 0.024, on=m, thick=0.6)
            stalks(0.82, 0.44, 0.46, 0.24, 230, 'fab-hairmat', 0.15, on=m)
            _hearth_pit(0.96, 0.62, 0.08)
            tuft(1.64, 0.62, 0.07, 0.09, 60)


# ---------------------------------------------------------------- where beasts are tied; what workshops throw out

@model('fab-post', 1, 1, variants=3, **FABRIC)
def fab_post():
    v = variant()
    with item():
        _trodden(0.50, 0.56, 0.40, 0.32)
        if v == 0:
            tethering_stone(0.24, 0.40, 0.058)
            tethering_stone(0.72, 0.34, 0.050)
            trough(0.48, 0.24, 0.26, 0.12, 0.08, turn=3)
            tube([(0.24, 0.45, 0.05), (0.28, 0.52, 0.01), (0.36, 0.56, 0.006), (0.40, 0.50, 0.006), (0.34, 0.46, 0.008)], 0.0045, 'rope', n=5)
        elif v == 1:
            peg(0.26, 0.44, (0.44, 0.60))
            peg(0.76, 0.48, (0.62, 0.66))
            box(0.36, 0.20, 0.30, 0.12, 0.045, 'reedx', bevel=0.012)       # a feed tray bound of reeds
            box(0.375, 0.215, 0.27, 0.09, 0.006, 'fab-straw', z=0.044, bevel=0)
            stalks(0.51, 0.27, 0.16, 0.05, 90, on=lambda i, j: 0.05)
        else:       # one great stone, and a mud manger long since mended
            tethering_stone(0.28, 0.62, 0.066)
            mudwall([(0.20, 0.20), (0.80, 0.18)], 0.085, 0.13, rough=0.6)
            box(0.24, 0.165, 0.52, 0.055, 0.012, 'fab-straw', z=0.078, bevel=0.004)
            stalks(0.5, 0.19, 0.25, 0.03, 60, on=lambda i, j: 0.09)
            tuft(0.86, 0.80, 0.05, 0.06, 40)
    with working():
        if v == 0:
            donkey(0.42, 0.56, 280)
            donkey(0.72, 0.62, 250, size=0.22)
        elif v == 1:
            goat(0.46, 0.50, 270)
            donkey(0.66, 0.66, 200)
        else:
            ox(0.52, 0.56, 275)


@model('fab-heap', 1, 1, variants=4, **FABRIC)
def fab_heap():
    """What lies beside a workshop. Look 0: clay for the potter; 1: sherds and wasters; 2: chips of stone; 3: slag and charcoal."""
    v = variant()
    with item():
        if v == 0:
            m = mound([(0.42, 0.42, 0.28, 0.24, 0.17), (0.64, 0.54, 0.20, 0.17, 0.10)], 'clay', 0.009)
            strew(0.50, 0.50, 0.40, 0.32, 170, 'clay', 0.020, on=m, thick=0.7)
            mound([(0.34, 0.76, 0.17, 0.09, 0.03)], 'mudwet', 0.006, salt=1)
            jar(0.80, 0.70, 1.1)
            basket(0.62, 0.80, 0.055, 0.05, full='clay')
        elif v == 1:
            m = mound([(0.46, 0.46, 0.32, 0.26, 0.11), (0.66, 0.62, 0.18, 0.16, 0.06)], 'pot', 0.016)
            sherds(0.50, 0.50, 0.36, 0.30, 420, on=m, size=0.022)
            strew(0.52, 0.54, 0.41, 0.35, 130, 'potblack', 0.017, on=m)
            strew(0.50, 0.54, 0.38, 0.32, 150, 'fab-ash', 0.012, on=m)
            for x, y, s, t in ((0.40, 0.42, 1.0, 30), (0.58, 0.54, 0.85, 140), (0.30, 0.66, 0.9, 80), (0.66, 0.36, 0.8, 200)):
                lying_jar(x, y, s, 'pot' if t % 20 else 'potblack', turn=t, z=m(x, y) - 0.012)
        elif v == 2:
            m = mound([(0.44, 0.44, 0.30, 0.25, 0.12), (0.66, 0.58, 0.20, 0.18, 0.07)], 'limerough', 0.014)
            strew(0.50, 0.50, 0.38, 0.32, 420, 'limeplain', 0.022, on=m, thick=0.5)
            strew(0.52, 0.52, 0.42, 0.36, 200, 'limerough', 0.014, on=m, salt=2)
            cut_stone(0.16, 0.70, 0.15, 0.11, 0.08, 'limerough', turn=14)
        else:
            m = mound([(0.42, 0.46, 0.26, 0.22, 0.08), (0.66, 0.60, 0.18, 0.15, 0.05)], 'fab-soot', 0.012)
            strew(0.48, 0.52, 0.34, 0.28, 330, 'fab-slag', 0.020, on=m, thick=0.7)
            strew(0.52, 0.54, 0.40, 0.34, 260, 'fab-ash', 0.012, on=m)
            strew(0.48, 0.52, 0.30, 0.24, 60, 'red', 0.016, on=m)
            strew(0.46, 0.50, 0.28, 0.22, 26, 'turquoise', 0.009, on=m)
            brush(0.76, 0.32, 0.26, 0.06, 0.06, 34, 60)
