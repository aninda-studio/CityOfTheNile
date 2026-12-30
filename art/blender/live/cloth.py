# SPDX-License-Identifier: GPL-3.0-or-later
"""What people wear, and their hair: laid on the flesh of folk.py.

    ADULT.flesh(b, woman=True, bosom=1)
    cloth.gown(ADULT, b, hem=0.20, top=0.735, straps='RL')
    cloth.long_hair(ADULT, b)

All measures are shares of the height, as in folk.py. Who wears what, and when: docs/research/visual/people-animals.md, part 1.
"""
import math

import numpy as np

from . import mesh

LINEN, UNDYED, GOATSKIN, LEATHER = 2, '#c9bb9c', '#7d5f42', '#8a6440'


# ---------------------------------------------------------------- the surface under a strap or a collar

def surface(b, starts, ways, far=0.30, layers=None):
    """From points inside the body along a way to where they leave it: places in tiles, (n, 3)."""
    starts, ways = np.atleast_2d(np.asarray(starts, float)), np.atleast_2d(np.asarray(ways, float))
    ways = np.broadcast_to(ways / np.linalg.norm(ways, axis=1, keepdims=True), starts.shape)
    steps = np.linspace(0, far, 240)
    p = starts[:, None] + ways[:, None] * steps[None, :, None]
    field = np.full(p.shape[:2], 1e3)
    for d in b.layers if layers is None else [b.layers[k] for k in layers]:
        if d['cones']:
            whole = d['cones'] + [_other(c) for c in d['cones'] if b.mirror and max(abs(c.a[1]), abs(c.b[1])) > 1e-9]
            field = np.minimum(field, mesh.Layer(whole, d['soft'], d['cell'], d['cuts'], d['dents']).field(p))
    inside = field < 0
    last = np.where(inside.any(1), inside.shape[1] - 1 - inside[:, ::-1].argmax(1), 0)
    return p[np.arange(len(p)), last]


def _other(c):
    turn = np.array([1, -1, 1])
    flat = None if c.flat is None else (c.flat[0] * turn, c.flat[1])
    return mesh.Cone(c.a * turn, c.b * turn, c.r1, c.r2, flat, c.bone, c.part, c.fine, c.soft, c.chain and c.chain + ' (left)')


def ribbon(f, b, line, ways, wide, part, bones, gap=0.0035, wind=0.0, both=False, far=True, layers=None):
    """A strip of cloth that lies on the body. `line`: points inside it; `ways`: the way out from each, or one for all."""
    h = f.h
    line = np.asarray(line, float) * h
    ways = np.broadcast_to(np.atleast_2d(np.asarray(ways, float)), line.shape)
    ways = ways / np.linalg.norm(ways, axis=1, keepdims=True)
    along = np.gradient(line, axis=0)
    side = np.cross(along, ways)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-12)
    rows = np.stack([surface(b, line + s * side * wide * h / 2, ways, 0.30 * h, layers) + ways * gap * h for s in (-1, 1)], 1)
    b.sheet(bones, rows, part=part, wind=wind, both=both, far=far, two=False)


def collar(f, b, deep=0.05, part='#3f8478', edge='#d8cfa8', sides=12, inner=0.036, far=True):
    """The broad collar of beads round the neck: rows of colour and a pale rim. Lies on shoulders and chest. To be laid on before the hair."""
    h = f.h
    a = np.linspace(0, -math.tau, sides + 1)
    way = np.stack([np.cos(a), np.sin(a)], 1)
    rows = []
    for r in (inner, inner + deep * 0.72, inner + deep):
        out = r - (r - inner) * 0.42 * np.abs(way[:, 0]) ** 3     # the chest falls away steeply: there the same width of beads reaches less far
        at = np.stack([f.p['neck'][0] + 0.006 + way[:, 0] * out, way[:, 1] * r, np.full(len(a), 0.700)], 1) * h
        rows.append(surface(b, at, (0, 0, 1), 0.165 * h) + (0.003 * h * way[:, :1] * (1, 0, 0) + (0, 0, 0.008 * h)))
    b.sheet([('neck', 'chest', 0.4), 'chest'], rows[:2], part=part, two=False, far=far)
    b.sheet('chest', rows[1:], part=edge, two=False, far=far)


# ---------------------------------------------------------------- cloth

def gown(f, b, hem=0.20, top=0.735, room=0.010, wide=0.064, flare=1.0, bosom=0.0, stout=1.0, belly=0.0, soft=0.036, part=LINEN, straps='', strap=0.034, strap_part=None, slant=0.0, wind=0.4):
    """A tube of linen from under the breast (`top`) or from the hips to the hem. `straps`: over which shoulders. `slant`: how much lower the
    top lies behind than in front."""
    h, at, q = f.h, f.at, f.p
    long = hem < q['shin'][2]
    w = 0.92 if bosom else 1.0
    b.layer(cell=0.0034 * h / 0.36, soft=soft * h, part=part, over=-0.004 * h, cuts=[(at((0, 0, hem)), (0, 0, -1)), (at((0, 0, top)), (-slant, 0, 1))])
    b.pair('root', at('thigh', z=0.012, y=-0.006, x=-0.010), at('waist', y=0.030, x=-0.004), ((0.062 if bosom else 0.056) * stout + room) * h, (0.046 * stout + room) * h)
    b.pair('waist', at('waist', y=0.030), at('chest', y=0.036), (0.046 * stout + room) * h, (0.052 * stout * w + room * 0.8) * h)
    if belly:
        b.cone('waist', at('waist', x=0.028 + 0.030 * belly, z=0.012), at('waist', x=0.024 + 0.022 * belly, z=0.055), (0.050 * (1 + belly * 0.5) + room) * h, (0.045 + room) * h, soft=0.05 * h)
    if top > q['chest'][2] + 0.01:
        b.pair('chest', at('chest', y=0.036, x=0.004), at('chest', y=0.046, z=0.062, x=0.004), (0.052 * stout * w + room * 0.8) * h, (0.053 * stout * w + room * 0.6) * h)
        if bosom:
            b.pair('chest', at('chest', x=0.040, y=0.038, z=0.036), at('chest', x=0.048, y=0.039, z=0.028), (0.027 * bosom + room * 0.7) * h, (0.025 * bosom + room * 0.7) * h, soft=0.016 * h)
    below = q['shin'] * (1, 1, 0) + (0, 0, q['shin'][2] if long else hem - 0.03)
    for y0, y1 in ((0.0, 0.0), (-0.030, -0.036)):
        b.pair('thighR', at('thigh', y=y0, z=-0.01), at(below, y=y1), (0.058 + room) * h, wide * h * flare)
        if long:
            low = max(-0.02, hem - 0.07)
            b.pair('shinR', at(below, y=y1), (np.array([q['foot'][0], q['foot'][1] + y1, low])) * h, wide * h * flare, wide * (1 + 0.10 * (flare - 0.6)) * h * flare)
    reach = min(0.18, (top - hem) * 0.4)
    b.wind(lambda p: np.where((p[:, 2] >= (hem - 0.004) * h) & (p[:, 2] < top * h) & (np.abs(p[:, 1]) < 0.13 * h) & (np.abs(p[:, 0]) < 0.2 * h), np.clip(((hem + reach) * h - p[:, 2]) / (reach * h), 0, 1) * wind, 0))
    for s in straps:
        shoulder(f, b, s, top, strap, part if strap_part is None else strap_part)


def shoulder(f, b, side, top, wide=0.034, part=LINEN, over=None, gap=0.004):
    """A strap from the edge of a gown in front over one shoulder and down to its edge behind. `over`: where it lies on the shoulder."""
    q = 1 if side == 'R' else -1
    y = 0.050 if over is None else over
    up = f.p['arm'][2]
    half = (up - 0.015 + top) / 2 + 0.018
    line = [(0.0, 0.040, top - 0.008), (0.0, y - 0.004, half), (-0.004, y, up - 0.012), (-0.012, y + 0.002, up - 0.022), (-0.016, y, up - 0.027), (-0.010, y - 0.004, half), (-0.010, 0.036, top - 0.008)]
    ways = [(1, 0, 0), (1, 0, 0.05), (0.75, 0, 0.75), (0, 0.1, 1), (-0.75, 0, 0.75), (-1, 0, 0.05), (-1, 0, 0)]
    line = [(x, q * v, z) for x, v, z in line]
    ways = [(x, q * v, z) for x, v, z in ways]
    ribbon(f, b, line, ways, wide, part, 'chest', gap=gap)


def loincloth(f, b, part=LINEN, hanging=0.40, hem=0.452, top=0.590, room=0.008, belt=True, behind=False):
    """The triangle of linen tied round the hips and drawn between the legs: a narrow belt, cloth over hip and buttock with a curved lower edge at the
    top of the thigh, one end hanging in front (people-animals.md, "menDress")."""
    h, at = f.h, f.at
    b.layer(cell=0.0034 * h / 0.36, soft=0.020 * h, part=part, over=-0.003 * h,
            cuts=[(at((0, 0.055, hem)), (0.10, 0.50, -0.86)), (at((0, 0, top)), (-0.06, 0, 1))])
    b.pair('root', at('thigh', z=0.012, y=-0.006, x=-0.010), at('waist', y=0.030, x=-0.004), (0.054 + room) * h, (0.046 + room) * h)
    b.pair('waist', at('waist', y=0.030), at('chest', y=0.036, z=-0.03), (0.046 + room) * h, (0.050 + room) * h)
    b.pair('thighR', at('thigh', z=-0.010, x=-0.008), at('thigh', z=-0.060, x=-0.006), (0.060 + room) * h, (0.056 + room) * h)
    if hanging:
        y0 = 0.016
        x0, x1 = f.front(b, top - 0.012, 0.018), f.front(b, 0.49, 0.024)
        rows = [[at((x0 + 0.005, y0 + 0.017, top - 0.006)), at((x0 + 0.005, y0 - 0.017, top - 0.006))], [at((x1 + 0.012, y0 + 0.026, 0.49)), at((x1 + 0.013, y0 - 0.016, 0.49))],
                [at((x1 + 0.020, y0 + 0.030, hanging)), at((x1 + 0.022, y0 - 0.010, hanging + 0.012))]]
        b.sheet(['root', 'root', ('root', 'thighR', 0.7)], rows, part=part, wind=[0.0, 0.2, 0.9], two=False)
    if behind:
        x0 = -f.back(b, top - 0.012, 0.0)
        rows = [[at((x0 - 0.004, -0.014, top - 0.004)), at((x0 - 0.004, 0.012, top - 0.004))], [at((x0 - 0.012, -0.030, 0.50)), at((x0 - 0.012, 0.002, 0.50))]]
        b.sheet('root', rows, part=part, wind=[0.0, 0.9], two=False)


def band(f, b, part='#c9b890', top=0.578, ends=0.36):
    """The narrow band of m2 round the loins, its ends hanging down before and behind (people-animals.md, "menDress")."""
    h, at = f.h, f.at
    b.layer(cell=0.0034 * h / 0.36, soft=0.020 * h, part=part, over=-0.003 * h,
            cuts=[(at((0, 0.055, 0.522)), (0.05, 0.88, -0.48)), (at((0, 0, top)), (-0.05, 0, 1))])
    b.pair('root', at('thigh', z=0.012, y=-0.006, x=-0.010), at('waist', y=0.030, x=-0.004), 0.061 * h, 0.053 * h)
    b.pair('waist', at('waist', y=0.030), at('chest', y=0.036, z=-0.03), 0.053 * h, 0.057 * h)
    b.pair('thighR', at('thigh', z=-0.010, x=-0.008), at('thigh', z=-0.060, x=-0.006), 0.067 * h, 0.062 * h)
    for q, reach, wide in ((1, f.front, 0.046), (-1, f.back, 0.056)):
        rows, x = [], 0.0
        for z, share, off in ((top - 0.012, 0.8, 0.004), (0.525, 0.95, 0.007), (0.480, 1.0, 0.008), (ends, 0.9, 0.0)):
            # Over the loins it lies on the cloth, and from there it hangs straight down.
            x = max(x, *(reach(b, z, y) + off for y in (0.0, wide * 0.5, wide * 0.9))) if z > 0.45 else x
            rows.append([at((q * x, -q * wide * share, z)), at((q * x, q * wide * share, z + (0.0 if z > ends else 0.010)))][::-1])
        b.sheet(['root'] * 4, rows, part=part, wind=[0.0, 0.1, 0.25, 0.8], two=True)


def stiff_kilt(f, b, hem=0.270, top=0.600, out=0.115, wide=0.105, part=LINEN):
    """The overseer's wide starched kilt: drawn round the hips, and in front a stiff triangle that stands away from the knees."""
    h, at = f.h, f.at
    f.wrap(b, hem=hem, top=top, room=0.010, wide=0.074, flare=1.0, part=part, knot=False)
    x0, x1 = f.front(b, top - 0.012, 0.0), f.front(b, hem + 0.02, 0.0)
    a, c = at((x0 + 0.006, 0.0, top - 0.006)), at((x1 + out, 0.0, hem + 0.012))
    r = at((x1 + 0.004, wide, hem - 0.002))
    l = r * (1, -1, 1)
    e = at((x0 - 0.008, 0.052, top - 0.03))
    g = e * (1, -1, 1)
    b.sheet([('root', 'thighR', 0.9), ('root', 'thighR', 0.55)], [[e, a], [r, c]], part=part, two=True)
    b.sheet([('root', 'thighL', 0.9), ('root', 'thighL', 0.55)], [[a, g], [c, l]], part=part, two=True)


def shirt(f, b, hem=0.46, part=LINEN, sleeves=0.0, room=0.010, stout=1.0, top=0.838, wide=0.066, open_=0.040):
    """The white shirt of the net-haulers of m7, to the top of the thigh; longer, and with short sleeves, the thin tunic of m8."""
    h, at, q = f.h, f.at, f.p
    cuts = [(at((0, 0, hem)), (0, 0, -1)), (at((0.0, 0, top)), (0.42, 0, 0.9))]
    if not sleeves:
        cuts.append((at('arm', y=-0.004, z=0.0), (0, 1, 0.15)))
    b.layer(cell=0.0034 * h / 0.36, soft=0.026 * h, part=part, over=-0.004 * h, cuts=cuts)
    b.pair('root', at('thigh', z=0.012, y=-0.006, x=-0.010), at('waist', y=0.030, x=-0.004), (0.056 * stout + room) * h, (0.048 * stout + room) * h)
    b.pair('waist', at('waist', y=0.030), at('chest', y=0.036), (0.048 * stout + room) * h, (0.052 * stout + room) * h)
    b.pair('chest', at('chest', y=0.036, x=0.004), at('chest', y=0.046, z=0.062, x=0.004), (0.052 * stout + room) * h, (0.053 * stout + room) * h)
    b.pair('chest', at('chest', y=0.048, z=0.066, x=0.012), at('neck', y=0.040, z=-0.026), (0.048 + room) * h, (0.030 + room) * h)
    b.pair('chest', at('neck', y=0.018, z=-0.004), at('arm', y=-0.014, z=0.004), (0.027 + room * 0.6) * h, (0.033 + room * 0.8) * h)
    below = q['shin'] * (1, 1, 0) + (0, 0, max(hem - 0.03, q['shin'][2]))
    for y0, y1 in ((0.0, 0.0), (-0.030, -0.036)):
        b.pair('thighR', at('thigh', y=y0, z=-0.01), at(below, y=y1), (0.058 + room) * h, wide * h)
        if hem < q['shin'][2]:
            b.pair('shinR', at(below, y=y1), np.array([q['foot'][0], q['foot'][1] + y1, hem - 0.07]) * h, wide * h, wide * 1.05 * h)
    b.wind(lambda p: np.where((p[:, 2] >= (hem - 0.004) * h) & (np.abs(p[:, 1]) < 0.13 * h), np.clip(((hem + 0.12) * h - p[:, 2]) / (0.12 * h), 0, 1) * 0.5, 0))
    if sleeves:                                                   # a skin of its own, because its hem lies across the arm
        way = q['fore'] - q['arm']
        end = q['arm'] + way * sleeves
        b.layer(cell=0.0034 * h / 0.36, soft=0.020 * h, part=part, over=-0.004 * h, cuts=[(at(end), tuple(way)), (at('arm', y=-0.030), (0, -1, 0))])
        b.cone('armR', at('arm', z=0.004), at(q['arm'] + way * (sleeves + 0.1)), 0.043 * h, 0.040 * h)
        b.cone('chest', at('arm', y=-0.030), at('arm', y=-0.006, z=0.002), 0.043 * h, 0.043 * h)


def cloak(f, b, hem=0.30, top=0.836, part=LINEN, room=0.010, open_=True):
    """A second length of linen drawn round shoulders, arms and all, held together before the chest: winter mornings, the old. The arms
    under it are not made; a hand looks out."""
    h, at, q = f.h, f.at, f.p
    b.layer(cell=0.0038 * h / 0.36, soft=0.034 * h, part=part, over=-0.004 * h, cuts=[(at((0, 0, hem)), (0.10, 0, -1)), (at((0.010, 0, top)), (0.42, 0, 0.90))])
    b.pair('chest', at('neck', y=0.020, z=-0.016), at('arm', y=-0.004, z=-0.004), (0.026 + room) * h, (0.036 + room) * h)
    b.pair('chest', at('arm', y=0.002, z=-0.02), at('chest', y=0.076, z=-0.020), (0.038 + room) * h, (0.036 + room) * h)          # the upper arm at the side
    b.pair('chest', at('chest', y=0.076, z=-0.020, x=0.010), at('chest', y=0.010, z=0.018, x=0.074), (0.032 + room) * h, (0.026 + room) * h, soft=0.022 * h)   # the forearms before the chest
    b.pair('chest', at('chest', y=0.036, x=0.004), at('chest', y=0.046, z=0.062, x=0.004), (0.052 + room) * h, (0.053 + room) * h)
    b.pair('waist', at('waist', y=0.036, x=0.002), at('chest', y=0.052, x=0.002), (0.050 + room) * h, (0.052 + room) * h)
    b.pair('root', at('thigh', z=-0.01, y=0.0, x=-0.004), at('waist', y=0.052, x=0.004), (0.066 + room) * h, (0.052 + room) * h)
    for y0, y1 in ((0.006, 0.010), (-0.030, -0.036)):
        b.pair('thighR', at('thigh', y=y0, z=-0.01), np.array([0.0, 0.054 + y1, max(hem - 0.03, 0.27)]) * h, (0.062 + room) * h, 0.074 * h)
    b.wind(lambda p: np.where((p[:, 2] >= (hem - 0.004) * h), np.clip(((hem + 0.16) * h - p[:, 2]) / (0.16 * h), 0, 1) * 0.6, 0))
    if open_:                                                     # the edge that crosses the chest, thrown over the left shoulder
        line = [(0.02, 0.075, 0.560), (0.02, 0.045, 0.650), (0.02, 0.010, 0.730), (0.015, -0.034, 0.800), (0.0, -0.060, 0.800)]
        ribbon(f, b, line, [(1, 0.25, 0), (1, 0.1, 0), (1, 0, 0.1), (0.8, -0.1, 0.6), (0.1, -0.3, 1)], 0.030, part, ['waist', 'waist', 'chest', 'chest', 'chest'], gap=0.006)


def pelt(f, b, part=GOATSKIN, tail=None, hem=0.36, room=0.012, side=1):
    """A hide over one shoulder (the left) and under the other arm: a goat's in m1, the leopard's of the priest at the tomb."""
    h, at = f.h, f.at
    if b.mirror:
        raise ValueError('a hide over one shoulder needs a body made whole: body(…, mirror=False)')
    q = lambda name, x=0.0, y=0.0, z=0.0, s=1: (f.p[name] * (1, s, 1) + (x, y * s, z)) * h
    b.layer(cell=0.0038 * h / 0.36, soft=0.030 * h, part=part, over=-0.004 * h,
            cuts=[(at((0, 0, hem)), (0, -0.25, -0.97)), (at((0, 0.040, 0.700)), (0, 0.74, 0.67)), (at((0, 0, 0.842)), (0.40, 0, 0.9)), (at((0, -0.108, 0.80)), (0, -1, 0.1))])
    for s in (1, -1):
        b.cone('chest', q('chest', 0.004, 0.036, 0, s), q('chest', 0.004, 0.046, 0.062, s), (0.052 + room) * h, (0.053 + room) * h)
        b.cone('waist', q('waist', 0, 0.030, 0, s), q('chest', 0, 0.036, 0, s), (0.048 + room) * h, (0.052 + room) * h)
        b.cone('root', q('thigh', -0.010, -0.006, 0.012, s), q('waist', -0.004, 0.030, 0, s), (0.060 + room) * h, (0.050 + room) * h)
        b.cone('thighR' if s > 0 else 'thighL', q('thigh', 0, 0, -0.01, s), q('shin', 0, 0, 0.05, s), (0.060 + room) * h, 0.066 * h)
    b.cone('chest', q('chest', 0.012, 0.048, 0.066, -1), q('neck', 0, 0.040, -0.026, -1), (0.048 + room) * h, (0.030 + room) * h)
    b.cone('chest', q('neck', 0, 0.018, -0.004, -1), q('arm', 0, -0.014, 0.004, -1), (0.027 + room * 0.7) * h, (0.033 + room * 0.7) * h)
    if tail:
        x = -f.back(b, 0.50, -0.03) - 0.006
        b.tube(['root', 'root', 'thighL', 'thighL'], [at((x + 0.01, -0.030, 0.480)), at((x - 0.010, -0.034, 0.400)), at((x - 0.014, -0.030, 0.300)), at((x - 0.004, -0.026, 0.200))],
               [0.012 * h, 0.011 * h, 0.010 * h, 0.008 * h], part=tail, sides=5, wind=[0, 0.2, 0.5, 0.9])


def crossed(f, b, part='#ddd3be', wide=0.034):
    """Two bands crossed over breast and back: bowmen and guards. To be laid on before the hair."""
    for s in (1, -1):
        front = [(0.0, s * 0.066, 0.800), (0.0, s * 0.040, 0.755), (0.0, 0.0, 0.705), (0.0, -s * 0.040, 0.650), (0.0, -s * 0.062, 0.606)]
        ribbon(f, b, front, [(0.8, 0, 0.7), (1, 0, 0.1), (1, 0, 0), (1, 0, 0), (1, -s * 0.5, 0)], wide, part, ['chest', 'chest', 'chest', 'waist', 'waist'], gap=0.008 + 0.002 * s)
        rear = [(-0.004, -s * 0.062, 0.606), (-0.006, -s * 0.040, 0.650), (-0.006, 0.0, 0.705), (-0.006, s * 0.040, 0.755), (-0.006, s * 0.066, 0.800)]
        ribbon(f, b, rear, [(-1, -s * 0.5, 0), (-1, 0, 0), (-1, 0, 0), (-1, 0, 0.1), (-0.8, 0, 0.7)], wide, part, ['waist', 'waist', 'chest', 'chest', 'chest'], gap=0.008 + 0.002 * s)


def sash(f, b, side='L', part=LINEN, wide=0.050, low=0.60):
    """The reader-priest's white band: from the belt in front over one shoulder and down the back to the belt. To be laid on before the hair."""
    s = -1 if side == 'L' else 1
    front = [(0.0, -s * 0.050, low), (0.0, -s * 0.024, 0.670), (0.0, s * 0.018, 0.750), (0.0, s * 0.054, 0.795), (-0.012, s * 0.066, 0.785)]
    ribbon(f, b, front, [(1, -s * 0.3, 0), (1, 0, 0), (1, 0, 0.1), (0.7, 0, 0.75), (0, 0, 1)], wide, part, ['waist', 'waist', 'chest', 'chest', 'chest'], gap=0.010)
    rear = [(-0.012, s * 0.066, 0.785), (-0.010, s * 0.054, 0.780), (-0.006, s * 0.020, 0.740), (-0.006, -s * 0.022, 0.670), (-0.004, -s * 0.050, low)]
    ribbon(f, b, rear, [(0, 0, 1), (-0.7, 0, 0.75), (-1, 0, 0.1), (-1, 0, 0), (-1, -s * 0.3, 0)], wide, part, ['chest', 'chest', 'chest', 'waist', 'waist'], gap=0.010)


def girdle(f, b, z=0.590, part='#c9bb9c', wide=0.020, ends=0.0):
    """A cord or a cloth knotted round the hips over a gown."""
    h = f.h
    a = np.linspace(0, -math.tau, 11)
    rows = []
    for up in (wide / 2, -wide / 2):
        at = np.stack([np.zeros(11), np.zeros(11), np.full(11, z + up)], 1) * h
        way = np.stack([np.cos(a), np.sin(a), np.zeros(11)], 1)
        rows.append(surface(b, at, way, 0.20 * h) + way * 0.005 * h)
    b.sheet('waist' if z > 0.60 else 'root', rows, part=part, two=False)
    if ends:
        x = -f.back(b, z, 0.0) - 0.008
        b.sheet(['root', ('root', 'thighR', 0.6)], [[f.at((x, -0.018, z)), f.at((x, 0.022, z))], [f.at((x - 0.016, -0.030, z - ends)), f.at((x - 0.016, 0.014, z - ends))]], part=part, wind=[0.0, 0.8], two=False)


# ---------------------------------------------------------------- hair

def _cap(f, b, room, part, cuts, k=1.0, soft=0.012):
    """A layer over the skull that stands `room` off it."""
    h = f.h * k
    at = lambda x, z: f.at('head') + np.array([x, 0, z]) * h
    b.layer(cell=0.0030 * f.h / 0.36, soft=soft * f.h, part=part, over=0.001 * f.h, cuts=cuts)
    b.cone('head', at(-0.016, 0.073), at(0.012, 0.074), (0.0480 + room) * h, (0.0455 + room) * h, flat=0.95, fine=1.8)
    return at, h


def _brow(f, k=1.0, way=(0.72, 0, -0.69), at=(0.040, 0.076)):
    h = f.h * k
    return (f.at('head') + np.array([at[0], 0, at[1]]) * h, way)


def curls(f, b, room=0.006, part=1, k=1.0, nape=0.018):
    """A close cap of short curls from the brow to the nape: men of m4 to m6, soldiers of m8."""
    at, h = _cap(f, b, room, part, [_brow(f, k), (f.at('head') + np.array([0, 0, nape]) * f.h * k, (0, 0, -1))], k)
    b.cone('head', at(-0.030, 0.060), at(-0.036, 0.022), (0.036 + room) * h, (0.022 + room) * h, fine=1.8)


def bob(f, b, low=0.000, part=1, k=1.0, room=0.007, flare=0.0):
    """Hair or a wig that covers the ears and ends straight at the nape (m8), or lower and flaring behind the ears to the shoulders (officials)."""
    cuts = [(f.at('head') + np.array([0.036, 0, 0.088]) * f.h * k, (0.88, 0, -0.30)), (f.at('head') + np.array([0, 0, low]) * f.h * k, (0, 0, -1))]
    at, h = _cap(f, b, room, part, cuts, k)
    side = np.array([0, 1, 0]) * h
    b.pair('head', at(-0.004, 0.066) + side * 0.034, at(-0.018, low - 0.006) + side * (0.040 + flare), 0.022 * h, (0.020 + flare * 0.3) * h, fine=1.6)
    b.cone('head', at(-0.036, 0.060), at(-0.040, low - 0.006), 0.032 * h, 0.030 * h, fine=1.6)


def long_hair(f, b, part=1, k=1.0, room=0.007, back=-0.085, front=-0.075, wide=1.0):
    """Long black hair behind, and a tress before each shoulder: women of m4 to m7. `back`, `front`: how far below the chin joint they end."""
    cuts = [(f.at('head') + np.array([0.046, 0, 0.094]) * f.h * k, (0.90, 0, -0.42))]
    at, h = _cap(f, b, room, part, cuts, k)
    side = np.array([0, 1, 0]) * h
    b.cone('head', at(-0.036, 0.062), at(-0.044, 0.004), 0.034 * h, 0.036 * h, flat=((1, 0, 0), 0.8), fine=1.5)
    if back < -0.03:
        b.cone(('chest'), at(-0.050, 0.000), at(-0.058, back), 0.034 * h * wide, 0.030 * h * wide, flat=((1, 0, 0), 0.55), fine=1.3)
    b.pair('head', at(-0.004, 0.066) + side * 0.036, at(-0.006, 0.012) + side * 0.043, 0.020 * h, 0.017 * h, fine=1.5)
    if front:
        b.tube([('head', 'chest', 0.6), 'chest', 'chest', 'chest'], [at(0.000, 0.012) + side * 0.046, at(0.030, -0.030) + side * 0.050, at(0.058, -0.056) + side * 0.047, at(0.066, front - 0.020) + side * 0.044],
               [0.015 * h, 0.014 * h, 0.012 * h, 0.010 * h], part=part, sides=5, both=True, tip=False, closed=True)


def plaits(f, b, part=1, k=1.0, low=-0.030):
    """Fine plaits to the shoulders: women of m8."""
    bob(f, b, low=low, part=part, k=k, room=0.008, flare=0.012)


def kerchief(f, b, part='#ded5c2', k=1.0):
    """Hair under a white cloth that is knotted behind: women at dusty work, winnowers."""
    at, h = _cap(f, b, 0.007, part, [_brow(f, k, at=(0.046, 0.074), way=(0.70, 0, -0.71))], k)
    b.cone('head', at(-0.030, 0.060), at(-0.042, 0.018), 0.036 * h, 0.024 * h, fine=1.6)
    b.sheet(['head', 'head'], [[at(-0.058, 0.024) + np.array([0, -0.010, 0]) * h, at(-0.058, 0.024) + np.array([0, 0.014, 0]) * h], [at(-0.074, -0.022) + np.array([0, -0.020, 0]) * h, at(-0.070, -0.018) + np.array([0, 0.018, 0]) * h]],
            part=part, wind=[0.0, 0.8], two=True)


def thinning(f, b, part=1, k=1.0):
    """An old man's head: the brow bare, short hair round the sides and the nape."""
    m, h = f.at('head'), f.h * k
    b.paint(part, lambda p: ((p - m - np.array([0.012, 0, 0.076]) * h) @ np.array([0.86, 0, -0.10]) < 0) & (p[:, 2] < m[2] + 0.094 * h) & (p[:, 2] > m[2] + 0.018 * h))


def beard(f, b, part=1, k=1.0, long=0.020, thick=0.011):
    """A short beard at the chin."""
    m, h = f.at('head'), f.h * k
    at = lambda x, z: m + np.array([x, 0, z]) * h
    b.tube('head', [at(0.030, 0.016), at(0.046, 0.004), at(0.050, 0.004 - long)], [0.017 * h, thick * 1.2 * h, thick * 0.5 * h], part=part, sides=5, far=False)


def stubble(f, b, part=1, k=1.0):
    """Jaw and lip darkened by a few days' growth."""
    m, h = f.at('head'), f.h * k
    b.paint(part, lambda p: ((p - m) @ np.array([1, 0, 0]) > 0.012 * h) & (p[:, 2] < m[2] + 0.022 * h) & (p[:, 2] > m[2] - 0.012 * h))


def side_lock(f, b, part=1, k=1.0, long=0.075):
    """The plaited lock of a child, on the right side of the head."""
    m, h = f.at('head'), f.h * k
    at = lambda x, y, z: m + np.array([x, y, z]) * h
    b.tube('head', [at(-0.006, 0.040, 0.082), at(-0.010, 0.054, 0.050), at(-0.012, 0.058, 0.082 - long), at(-0.004, 0.060, 0.062 - long)], [0.013 * h, 0.012 * h, 0.010 * h, 0.006 * h], part=part, sides=5, wind=[0, 0, 0.3, 0.5])


def bushy(f, b, part=1, k=1.0, room=0.014, back=-0.05):
    """Full natural hair, wavy, to the nape or down the back: the first farmers, the hunters of m2."""
    cuts = [(f.at('head') + np.array([0.044, 0, 0.092]) * f.h * k, (0.86, 0, -0.50))]
    at, h = _cap(f, b, room, part, cuts, k, soft=0.018)
    side = np.array([0, 1, 0]) * h
    b.cone('head', at(-0.036, 0.062), at(-0.050, 0.008), (0.032 + room) * h, (0.030 + room * 0.6) * h, fine=1.4)
    b.pair('head', at(-0.006, 0.066) + side * 0.036, at(-0.020, 0.012) + side * 0.036, 0.024 * h, 0.018 * h, fine=1.4)
    if back < 0:
        b.cone('chest', at(-0.054, 0.0), at(-0.062, back), 0.030 * h, 0.020 * h, flat=((1, 0, 0), 0.6), fine=1.2)
