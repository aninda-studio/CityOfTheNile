# SPDX-License-Identifier: GPL-3.0-or-later
"""Homes, ranks 1 to 5: hut, small house, house with a yard, house round a court, rich man's house with a garden.
Evidence: docs/research/visual/homes-food.md, the five parts on house. Four plans for each rank."""
import math

import bpy
import numpy as np

from nile import *
from nile import props, stage, states
from nile.plants import stems
from nile.props import _fire
from nile.weather import field

# ---------------------------------------------------------------- mud walls, laid by hand


def _own():
    """Tones the kit has no name for: greyer and browner mud, pale marl clay, old mats, twigs, dung, coarse pots."""
    custom('mudgrey', base='#97856b', shade='#7b6a53', light='#ae9b7e', kind='earth', bricks=(0.054, 0.0165, 0.0026, 0.42), bump=0.65)
    custom('mudbrown', base='#a18260', shade='#83684a', light='#b89b78', kind='earth', bricks=(0.068, 0.0195, 0.0026, 0.42), bump=0.65)
    custom('daub', base='#9c886a', shade='#7e6b50', light='#b3a081', kind='earth', bump=0.9)
    custom('marl', base='#cfbd99', shade='#b8a37c', light='#ddcfb0', kind='plaster', bump=0.3)
    custom('matold', base='#aa957b', shade='#8a755d', light='#c2ae93', bump=0.7, fibre='y')
    custom('twig', base='#7d6a50', shade='#5d4d39', light='#988467', bump=0.6)
    custom('straw', base='#c6b384', shade='#a5905f', light='#dbcca3', bump=1.0)
    custom('dung', base='#6d583f', shade='#53422e', light='#857056', bump=1.0)
    custom('ash', base='#8d857a', shade='#5f574e', light='#b0a89c', bump=0.8)
    custom('potcoarse', base='#87523a', shade='#5f392a', light='#a3694c', bump=0.3, rough=0.6)
    custom('chalk', base='#ddcfb1', shade='#c6b594', light='#e9dec7', kind='plaster', bump=0.25)
    custom('whitewash', base='#e9e1d0', shade='#d3c8b1', light='#f3ede0', kind='plaster', bump=0.22)
    custom('pond', base='#54705c', shade='#3c5648', light='#6b8871', bump=0.04, rough=0.12)
    custom('redfaint', base='#cdb9a2', shade='#bca68e', light='#d8c7b3', bump=0.05)
    custom('reedgrey', base='#ba9f7a', shade='#927757', light='#d0b897', bump=0.7, fibre='y')
    custom('oxblood', base='#7e3f2c', shade='#653122', light='#955440', kind='paint', bump=0.15)


def _corners(x, y, w, d, r):
    """The outline of a room as four pieces that meet in the middles of its sides, each a list of
    (x, y, outward x, outward y, nearness to the corner)."""
    out = []
    for cx, cy, a0 in ((x + w - r, y + r, -90), (x + w - r, y + d - r, 0), (x + r, y + d - r, 90), (x + r, y + r, 180)):
        first, last = math.radians(a0), math.radians(a0 + 90)
        n0, n1 = (math.cos(first), math.sin(first)), (math.cos(last), math.sin(last))
        half = [w / 2 - r, d / 2 - r] if a0 % 180 else [d / 2 - r, w / 2 - r]
        run = []
        k = max(1, round(half[0] / 0.09))
        for i in range(k):
            s = half[0] * (1 - i / k)
            run.append((cx + n0[0] * r - n1[0] * s, cy + n0[1] * r - n1[1] * s, *n0, s))
        for i in range(6):
            t = first + (last - first) * i / 5
            run.append((cx + r * math.cos(t), cy + r * math.sin(t), math.cos(t), math.sin(t), 0.0))
        k = max(1, round(half[1] / 0.09))
        for i in range(1, k + 1):
            s = half[1] * i / k
            run.append((cx + n1[0] * r - n0[0] * s, cy + n1[1] * r - n0[1] * s, *n1, s))
        out.append([(a, b, nx, ny, max(0.0, 1 - s / 0.4) ** 2) for a, b, nx, ny, s in run])
    return out


def _oval(cx, cy, rx, ry):
    out = []
    for q in range(4):
        run = []
        for i in range(11):
            t = (q + i / 10) * math.pi / 2
            nx, ny = math.cos(t) / rx, math.sin(t) / ry
            k = math.hypot(nx, ny)
            run.append((cx + rx * math.cos(t), cy + ry * math.sin(t), nx / k, ny / k, 0.0))
        out.append(run)
    return out


def _shell(pieces, h, thick, m, foot=0.03, flare=0.008, horns=0.02, z=0.0, inner=None, holes=(), crisp=False):
    """A mud wall round a room, broad at the foot, a little wider again at its rounded top, higher at the corners."""
    c = rng(f'shell{pieces[0][0][0]:.2f}{pieces[0][0][1]:.2f}{h:.2f}{z:.2f}')
    p1, p2 = c.uniform(0, 6), c.uniform(0, 6)
    low, high = min(q[1] for r in pieces for q in r), max(q[1] for r in pieces for q in r)
    west, east = min(q[0] for r in pieces for q in r), max(q[0] for r in pieces for q in r)
    # places where the top has been trodden or washed down
    dips = [(c.uniform(west, east), c.choice((low, high)), c.uniform(0.008, 0.02), c.uniform(0.05, 0.11)) for _ in range(2)]
    dips.append((c.choice((west, east)), c.uniform(low, high), c.uniform(0.008, 0.02), c.uniform(0.05, 0.11)))
    prof = [(foot, 0), (foot * 0.6, 0.1), (foot * 0.25, 0.35), (0, 0.72), (flare * 0.6, 0.92), (flare, -0.022), (flare * 0.4 - 0.004, -0.006),
            (-thick * 0.5, 0.0), (-thick + 0.006, -0.006), (-thick, -0.022), (-thick, 0.5), (-thick, 0)]
    if crisp:       # built by masons to a line, plastered smooth, the top flat
        prof = [(foot, 0), (foot * 0.7, 0.1), (foot * 0.4, 0.35), (0, 0.72), (0, 0.92), (0, -0.009), (-0.004, -0.002),
                (-thick * 0.5, 0.0), (-thick + 0.004, -0.002), (-thick, -0.009), (-thick, 0.5), (-thick, 0)]
    made = []
    for run in pieces:
        v, f = [], []
        for px, py, nx, ny, near in run:
            worn = sum(q * math.exp(-((px - a) ** 2 + (py - b) ** 2) / e ** 2) for a, b, q, e in dips) if horns else 0
            top = h + horns * near + 0.007 * math.sin(px * 7 + p1) + 0.006 * math.sin(py * 9 + p2) - 0.004 - worn
            for off, up in prof:
                qx, qy = px + nx * off, py + ny * off
                if off <= -thick and inner:
                    qx, qy = min(max(qx, inner[0]), inner[2]), min(max(qy, inner[1]), inner[3])
                zz = top + up if up < 0 or (up == 0 and off == -thick * 0.5) else top * up
                v.append((qx, qy, z + zz))
        n = len(prof)
        for i in range(len(run) - 1):
            f += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
        f += [tuple(range(n)), tuple(range((len(run) - 1) * n, len(run) * n))]
        o = mesh(v, f, m, smooth=True, name='shell')
        if o:
            o.data.polygons[len(f) - 1].use_smooth = o.data.polygons[len(f) - 2].use_smooth = False
            made.append(o)
    _pierce(made, holes)


def _pierce(made, holes):
    """Cuts real openings through walls; holes are boxes (x, y, w, d, h, z)."""
    if not made:
        return
    for hole in holes:
        cutter = box(*hole[:5], 'dark', z=hole[5], bevel=0)
        stage.now.objects[stage.now.tag[-1]].remove(cutter)
        lo, hi = states._bounds(cutter)
        for o in made:
            a, b = states._bounds(o)
            if any(a[k] > hi[k] or b[k] < lo[k] for k in range(3)):
                continue
            cut = o.modifiers.new('hole', 'BOOLEAN')
            cut.operation, cut.object, cut.solver = 'DIFFERENCE', cutter, 'EXACT'
            me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            o.modifiers.clear()
            o.data = me
        bpy.data.objects.remove(cutter, do_unlink=True)


def _roof(x, y, w, d, z, m='mudroof', bulge=0.014, thick=0.045):
    """A flat roof of beaten mud over poles: soft, a little higher in its middle, never level."""
    c = rng(f'roof{x:.2f}{y:.2f}{z:.2f}')
    p = [c.uniform(0, 6) for _ in range(3)]
    nx, ny = max(3, round(w / 0.07)), max(3, round(d / 0.07))
    v = []
    for up in (1, 0):
        for j in range(ny + 1):
            for i in range(nx + 1):
                u, t = i / nx, j / ny
                wave = bulge * math.sin(math.pi * u) * math.sin(math.pi * t) + 0.005 * math.sin(u * 5 + p[0] + t * 3) + 0.004 * math.sin(t * 6 + p[1]) if up else -thick
                v.append((x + w * u, y + d * t, z + wave))
    n, k = nx + 1, (nx + 1) * (ny + 1)
    f = [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(ny) for i in range(nx)]
    f += [tuple(k + q for q in t) for t in f]
    rim = list(range(nx)) + [nx + n * j for j in range(ny)] + [k - 1 - i for i in range(nx)] + [n * (ny - j) for j in range(ny)]
    f += [(a, b, b + k, a + k) for a, b in zip(rim, rim[1:] + rim[:1])]
    mesh(v, f, m, smooth=True, name='roof')


def _poles(x, y, w, d, z, side='s', n=None, out=0.045, r=0.0085, m='twig'):
    """Roof poles whose uneven ends stick out of the wall under the roof."""
    c = rng(f'poles{x:.2f}{y:.2f}{side}')
    n = n or round((w if side in 'ns' else d) / 0.095)
    foot, top, rr = [], [], []
    for i in range(n):
        t = (i + 0.5 + c.uniform(-0.25, 0.25)) / n
        if c.random() < 0.12:
            continue
        e = out * c.uniform(0.35, 1.25)
        zz = z + c.uniform(-0.006, 0.006)
        a, b = {'s': ((x + w * t, y + d - 0.05), (x + w * t + c.uniform(-.006, .006), y + d + e)), 'n': ((x + w * t, y + 0.05), (x + w * t, y - e)),
                'e': ((x + w - 0.05, y + d * t), (x + w + e, y + d * t)), 'w': ((x + 0.05, y + d * t), (x - e, y + d * t))}[side]
        foot.append((*a, zz))
        top.append((*b, zz - 0.004))
        rr.append(r * c.uniform(0.75, 1.35))
    for a, b, q in zip(foot, top, rr):
        rod(a, b, q, m, n=6)


def room(x, y, w, d, h, m='mud', rim=0.045, thick=0.07, r=0.075, foot=0.03, flare=0.008, horns=0.02, z=0.0, door=None, windows=(), roof='mudroof',
         poles='s', bulge=0.014, logs=True, mass=True, crisp=False):
    """One flat-roofed room of mud. h: height of its roof; rim: how far the wall stands above it.

    door     (side, from the north or west corner, width, height, kind): kind 'mat', 'plank', 'open'
    windows  [(side, from the corner, height above the ground), ...], small, right under the roof"""
    holes = []

    def hole(side, at, wide, low, high):
        deep = thick + 0.12
        if side in 'ns':
            holes.append((x + at, (y if side == 'n' else y + d) - deep / 2 - (0 if side == 'n' else 0.01), wide, deep, high - low, z + low))
        else:
            holes.append(((x if side == 'w' else x + w) - deep / 2, y + at, deep, wide, high - low, z + low))
    if door:
        hole(door[0], door[1], door[2], 0.012, door[3])
    for side, at, low in windows:
        hole(side, at, 0.07, low, low + 0.052)
    _shell(_corners(x, y, w, d, r), h + rim, thick, m, foot, flare, horns, z, (x + thick, y + thick, x + w - thick, y + d - thick), holes, crisp)
    if mass:
        stage.mass(x, y, w, d, z + h + rim)
    with core():
        if roof:
            _roof(x + thick * 0.6, y + thick * 0.6, w - thick * 1.2, d - thick * 1.2, z + h, roof, bulge)
        if z == 0:
            box(x + thick * 0.7, y + thick * 0.7, w - thick * 1.4, d - thick * 1.4, 0.006, 'muddark', bevel=0)
        if door:                # nothing but the dark is seen through the door, even in the flood
            along, wide, far = door[1] - 0.03, door[2] + 0.06, thick * 0.92
            a = {'s': (x + along, y + d - far, wide, 0.012), 'n': (x + along, y + far, wide, 0.012), 'e': (x + w - far, y + along, 0.012, wide), 'w': (x + far, y + along, 0.012, wide)}[door[0]]
            box(*a, door[3] + 0.03, 'dark', bevel=0)
        for i in range(3):      # the beams under the roof: seen only where it has fallen in
            by = y + d * (i + 0.8) / 3.6
            rod((x + 0.03, by, z + h - 0.07), (x + w - 0.03, by, z + h - 0.07), 0.016, 'wood')
        for side in poles or '':
            _poles(x, y, w, d, z + h - 0.022, side)
    if door:
        side, at, wide, high, kind = door
        if side in 'ns':
            entrance(x + at, y if side == 'n' else y + d, wide, high, side, kind)
        else:
            entrance(x if side == 'w' else x + w, y + at, wide, high, side, kind)
    if logs:
        for side, at, low in windows:
            if side == 's':
                for zz in (low - 0.012, low + 0.064):
                    rod((x + at - 0.03, y + d + 0.002, z + zz), (x + at + 0.105, y + d + 0.004, z + zz + 0.003), 0.012, 'twig')


def entrance(x, y, wide, high, side='s', kind='mat', sill='mudplain'):
    """What sits in and round a door hole: a crooked log over it, the rolled-up mat that closes it, the worn sill.
    (x, y): its north or west corner on the face of the wall."""
    c = rng(f'door{x:.2f}{y:.2f}')
    if side in 'ns':
        stage.door(x + wide / 2, y + (0.02 if side == 's' else -0.02))
    else:
        stage.door(x + (0.02 if side == 'e' else -0.02), y + wide / 2)
    q = 1 if side in 'se' else -1

    def at(along, out, up):
        return (x + along, y + q * out, up) if side in 'ns' else (x + q * out, y + along, up)
    shut = state() in ('idle', 'hurt')
    if kind == 'mat':
        a, b = c.uniform(0.045, 0.075), c.uniform(0.045, 0.075)
        tube([at(-a, 0.004, high + 0.016), at(wide * 0.4, 0.011, high + 0.022), at(wide + b, 0.005, high + 0.013)], [0.021, 0.024, 0.02], 'twig', n=9)
        with fragile():
            if shut:
                hang = [(at(wide * (i + 0.5) / 17, 0.004, high - 0.004), at(wide * (i + 0.5) / 17 + c.uniform(-.004, .004), 0.014, 0.02)) for i in range(17)]
                reeds(hang, 'matold', 0.0058)
                for t in (0.25, 0.55, 0.85):
                    tube([at(0.004, 0.016, high * t), at(wide - 0.004, 0.018, high * t + 0.004)], 0.004, 'rope', n=5)
            else:
                rod(at(0.0, 0.016, high - 0.018), at(wide, 0.018, high - 0.022), 0.0235, 'reedx', n=10)
                for t in (0.2, 0.8):
                    rod(at(wide * t - 0.004, 0.017, high - 0.02), at(wide * t + 0.004, 0.017, high - 0.02), 0.0255, 'rope', n=10)
        a, b = at(-0.02, -0.03, 0), at(wide + 0.02, 0.05, 0)
        box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), 0.022, sill, bevel=0.01)
    elif kind in ('plank', 'fine'):
        for t in (-0.024, wide - 0.004):
            a, b = at(t, -0.025, 0), at(t + 0.028, 0.02, 0)
            box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), high + 0.005, 'oxblood', bevel=0.004)
        a, b = at(-0.045, -0.025, 0), at(wide + 0.045, 0.024, 0)
        box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), 0.038, 'oxblood', z=high, bevel=0.006)
        a, b = at(-0.03, -0.03, 0), at(wide + 0.03, 0.065, 0)
        box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), 0.02, 'sill', bevel=0.008)
        if shut:
            n = 4
            for i in range(n):
                a, b = at(wide * i / n + 0.001, -0.02, 0), at(wide * (i + 1) / n - 0.002, 0.002, 0)
                box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), high, 'woodpale' if kind == 'fine' else 'woodup', bevel=0.002)


def yardwall(x0, y0, x1, y1, h=0.26, thick=0.06, m='mud', posts=False, wave=0.0, band=False):
    """A yard wall from point to point with a rounded, sagging top. With `posts` it is a fence of posts and mats
    under a thin coat of mud: the tips of the posts and a few bare patches show."""
    c = rng(f'yard{x0:.2f}{y0:.2f}{x1:.2f}{y1:.2f}')
    length = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / length, (y1 - y0) / length
    n = max(2, round(length / (0.035 if wave else 0.08)))
    k = thick / 2
    prof = [(-k - 0.022, 0), (-k - 0.006, 0.25), (-k + 0.004, 0.8), (-k * 0.7, 0.96), (0, 1), (k * 0.7, 0.96), (k - 0.004, 0.8), (k + 0.006, 0.25), (k + 0.022, 0)]
    if band:        # only a painted foot, standing a hair proud of a wall made before
        prof = [(-k - 0.026, 0), (-k - 0.013, 0.9), (0, 1), (k + 0.013, 0.9), (k + 0.026, 0)]
    a, b = c.uniform(0, 6), c.uniform(0, 6)
    v = []
    for i in range(n + 1):
        s = length * i / n
        top = h * (1 + 0.05 * math.sin(s * 6 + a) + 0.04 * math.sin(s * 13 + b)) + wave * (math.sin(s * 29 + a) - 0.5) * 0.5
        side = 0.006 * math.sin(s * 5 + b)
        for off, up in prof:
            v.append((x0 + ux * s - uy * (off + side), y0 + uy * s + ux * (off + side), top * up))
    p = len(prof)
    f = [(i * p + j, i * p + (j + 1) % p, (i + 1) * p + (j + 1) % p, (i + 1) * p + j) for i in range(n) for j in range(p)]
    f += [tuple(range(p)), tuple(range(n * p, n * p + p))]
    o = mesh(v, f, m, smooth=True, name='yardwall')
    if o:
        o.data.polygons[len(f) - 1].use_smooth = o.data.polygons[len(f) - 2].use_smooth = False
    lo, hi = (min(x0, x1), min(y0, y1)), (max(x0, x1), max(y0, y1))
    if not band:
        stage.mass(lo[0] - k * abs(uy), lo[1] - k * abs(ux), hi[0] - lo[0] + thick * abs(uy), hi[1] - lo[1] + thick * abs(ux), h)
    if posts:
        count = max(2, round(length / 0.17))
        for i in range(count + 1):
            s = length * min(1, max(0, (i + c.uniform(-0.2, 0.2)) / count))
            px, py = x0 + ux * s, y0 + uy * s
            rod((px, py, 0), (px + c.uniform(-.012, .012), py + c.uniform(-.008, .008), h * c.uniform(1.12, 1.4)), 0.0115, 'twig', r2=0.008, n=7)


# ---------------------------------------------------------------- things about the house

def mat(x, y, w, d, z=0.0, turn=0.0, m='reed'):
    """A reed mat lying on ground or roof; (x, y) is its middle."""
    a = math.radians(turn)
    c = rng(f'mat{x:.2f}{y:.2f}')

    def at(u, t):
        return (x + u * math.cos(a) - t * math.sin(a), y + u * math.sin(a) + t * math.cos(a), z + 0.002)
    n = round(w / 0.0105)
    with item():
        reeds([(at(w * ((i + 0.5) / n - 0.5), -d / 2 + c.uniform(0, 0.012)), at(w * ((i + 0.5) / n - 0.5), d / 2 - c.uniform(0, 0.012))) for i in range(n)], m, 0.0055, seed=f'mat{x:.2f}{y:.2f}')
        for t in (-0.38, -0.12, 0.14, 0.39):
            p, q = at(-w / 2, d * t), at(w / 2, d * t)
            rod((p[0], p[1], z + 0.009), (q[0], q[1], z + 0.009), 0.0035, 'rope', n=5)


def faggot(x, y, length=0.26, r=0.035, z=0.0, turn=0.0, m='twig', n=34):
    """A bundle of brushwood tied once, its ends spreading."""
    a = math.radians(turn)
    c = rng(f'faggot{x:.2f}{y:.2f}{z:.2f}')
    sticks = []
    for _ in range(n):
        b, q = c.uniform(0, math.tau), r * math.sqrt(c.random())
        side, up = q * math.cos(b), z + r + q * math.sin(b)
        ends = []
        for s in (-1, 1):
            spread = 1 + 0.5 * c.random()
            along = s * length / 2 * c.uniform(0.75, 1.12)
            lat = side * spread + c.uniform(-.008, .008)
            ends.append((x + along * math.cos(a) - lat * math.sin(a), y + along * math.sin(a) + lat * math.cos(a), max(z + 0.004, up + c.uniform(-.01, .012))))
        sticks.append(tuple(ends))
    with item():
        reeds(sticks, m, 0.0062, seed=f'faggot{x:.2f}{y:.2f}')
        rod((x - 0.006 * math.cos(a), y - 0.006 * math.sin(a), z + r), (x + 0.006 * math.cos(a), y + 0.006 * math.sin(a), z + r), r * 1.18, 'rope', n=12)


def straw(x, y, r=0.12, z=0.0):
    """Loose straw kept for fuel, brick and beasts: a low pile that has slid to one side."""
    c = rng(f'straw{x:.2f}{y:.2f}')
    old, new = [], []
    heap(x, y, r * 0.8, r * 0.3, 'thatch', z=z, rough=0.2, seed=3, squash=0.8)
    for i in range(int(3400 * r)):
        a, q = c.uniform(0, math.tau), min(1.25, abs(c.gauss(0, 0.52)))
        px, py = x + r * q * math.cos(a) + r * 0.2 * q, y + r * 0.8 * q * math.sin(a)
        up = z + 0.004 + r * 0.34 * max(0.0, 1 - q) ** 0.8 + c.uniform(0, 0.008)
        b, k = c.uniform(0, math.pi), c.uniform(0.02, 0.05)
        s = ((px - k * math.cos(b), py - k * math.sin(b), up), (px + k * math.cos(b), py + k * math.sin(b), up + c.uniform(-0.008, 0.008) * (q < 0.8)))
        (old if c.random() < 0.4 else new).append(s)
    reeds(new, 'straw', 0.0034, seed=f'straw{x:.2f}')
    reeds(old, 'thatch', 0.0034, seed=f'strawold{x:.2f}')


def roof_jars(z, points, m='pot', size=1.0):
    """Jars put by on a roof, of two sizes, the last one lying on its side."""
    c = rng(f'roofjars{points[0]}')
    for i, (x, y) in enumerate(points):
        s = size * c.uniform(0.8, 1.15)
        if i and i == len(points) - 1:
            a = c.uniform(0, math.tau)
            r, h = 0.05 * s, 0.135 * s
            p = [(x + math.cos(a) * h * t, y + math.sin(a) * h * t, z + r * 0.9) for t in (0, 0.16, 0.42, 0.68, 0.86, 0.94, 1.0)]
            tube(p, [r * q for q in (0.32, 0.8, 1, 0.88, 0.46, 0.42, 0.6)], m, n=14)
        else:
            jar(x, y, s, m, z=z)


def quern(x, y, turn=0.0):
    """The kit's saddle quern, brought when the house is finished."""
    with item():
        props.quern(x, y, turn)


def dung(x, y, n=9):
    """Cakes of dried dung, stacked and leaning, for the fire."""
    c = rng(f'dung{x:.2f}{y:.2f}')
    with item():
        for i in range(n):
            lathe(x + (i % 3) * 0.052 + c.uniform(-.01, .01), y + c.uniform(-.012, .012), [(0.027, 0), (0.031, 0.008), (0.024, 0.016)], 'dung', z=(i // 3) * 0.016, n=12)


def firepit(x, y, r=0.1, pot=None, smoking=0.8):
    """An open hearth: a shallow hollow black with charcoal, grey ash blown to one side, burnt sticks, a few red lumps."""
    c = rng(f'fire{x:.2f}{y:.2f}')
    with item():
        heap(x, y, r, 0.012, 'charcoal', rough=0.16, seed=3, squash=0.88)
        heap(x + r * 0.35, y + r * 0.2, r * 0.62, 0.014, 'ash', rough=0.2, seed=5, squash=0.8)
        for i in range(5):
            a, q = c.uniform(0, math.tau), r * c.uniform(0.6, 1.0)
            ball(x + q * math.cos(a), y + q * math.sin(a) * 0.88, 0.01, 0.013 * c.uniform(0.7, 1.3), 'red' if i < 2 else 'clay', n=7, rough=0.2, seed=i)
        for i in range(4):
            a = c.uniform(0, math.tau)
            rod((x + 0.02 * math.cos(a), y + 0.02 * math.sin(a), 0.018), (x + r * 0.95 * math.cos(a), y + r * 0.85 * math.sin(a), 0.016), 0.0085, 'charcoal' if i < 2 else 'twig', n=6)
        if pot:
            for i in range(3):
                a = i * 2.1 + 0.4
                ball(x + 0.032 * math.cos(a), y + 0.032 * math.sin(a), 0.016, 0.017, 'clay', n=8, rough=0.15, seed=i)
            jar(x, y, 0.85, pot, z=0.028)
    with working():
        ball(x - 0.01, y + 0.014, 0.022, r * 0.3, 'fire' if _fire() else 'red', rz=0.026, n=8, rough=0.3)
    smoke(x, y, 0.05, smoking)


def sunk_jar(x, y, r=0.042, m='pot'):
    """A storage pot sunk in the ground to its rim."""
    with item():
        heap(x, y, r * 1.9, 0.012, 'mudfoot', seed=2)
        lathe(x, y, [(r * 1.05, 0), (r * 1.12, 0.02), (r * 0.9, 0.024), (r * 0.8, 0.012)], m, n=18)
        lathe(x, y, [(r * 0.86, 0), (r * 0.8, 0.002)], 'dark', z=0.012, n=16)


def pit(x, y, r=0.11, lid=False):
    """A round store pit with its trodden rim; one is closed with a mat and lumps of mud."""
    with item():
        lathe(x, y, [(r * 1.45, 0), (r * 1.2, 0.015), (r * 1.02, 0.024), (r * 0.9, 0.016), (r * 0.84, 0.004)], 'mudfoot', n=24, squash=0.94)
        lathe(x, y, [(r * 0.94, 0), (r * 0.9, 0.003)], 'muddark', z=0.005, n=22, squash=0.94)
        lathe(x + r * 0.08, y + r * 0.12, [(r * 0.7, 0), (r * 0.6, 0.002)], 'dark', z=0.008, n=20, squash=0.8)
    if lid:
        mat(x, y, r * 2.0, r * 1.9, 0.024, 12, 'matold')
        with item():
            for a, b in ((-0.6, 0.5), (0.7, 0.35), (0.1, -0.75)):
                ball(x + r * a, y + r * b, 0.04, 0.019, 'clay', n=8, rough=0.2, seed=int(a * 10))


def bread_oven(x, y, r=0.085):
    """A big jar without a bottom packed round with mud, thick with ash (about half a metre inside)."""
    keep_off(x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5, round=True)
    lathe(x, y, [(r * 1.25, 0), (r * 1.2, 0.05), (r * 1.02, 0.105), (r * 0.8, 0.13), (r * 0.62, 0.128), (r * 0.6, 0.09)], 'daub', n=22)
    lathe(x, y, [(r * 0.62, 0), (r * 0.6, 0.002)], 'charcoal', z=0.085, n=16)
    with item():
        heap(x + 0.02, y + r * 1.5, r * 0.8, 0.016, 'ash', seed=4, squash=0.6)
    with working():
        ball(x - r * 0.1, y - r * 0.12, 0.086, r * 0.26, 'fire' if _fire() else 'red', rz=0.012, n=8, rough=0.3)
    smoke(x, y, 0.13, 1.0)


def bin_(x, y, r=0.14, h=0.3, m='mudplain', feet=False):
    """A household grain bin: a cone of mud brick with a rounded top and a lid, filled from above."""
    z = 0.055 if feet else 0.0
    if feet:
        for a in range(5):
            b = a * math.tau / 5 + 0.3
            box(x + r * 0.7 * math.cos(b) - 0.025, y + r * 0.7 * math.sin(b) - 0.025, 0.05, 0.05, z + 0.01, 'mudplain', bevel=0.008)
    lathe(x, y, [(r, 0), (r * 1.0, h * 0.12), (r * 0.93, h * 0.42), (r * 0.76, h * 0.68), (r * 0.52, h * 0.87), (r * 0.3, h * 0.97), (r * 0.27, h)], m, z=z, n=26)
    lathe(x, y, [(r * 0.3, 0), (r * 0.36, 0.01), (r * 0.31, 0.024), (0.004, 0.028)], 'mudfoot', z=z + h - 0.01, n=16)
    box(x - r * 0.26, y + r * 0.9, r * 0.52, 0.028, r * 0.45, 'twig', z=z + 0.03, bevel=0.004)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h + z, round=True)


def shed(x, y, w, d, h, slope=0.03, m='reed', posts=(3, 2), wall=None):
    """An open shed of crooked posts under mats and reeds."""
    c = rng(f'shed{x:.2f}{y:.2f}')
    for i in range(posts[0]):
        for j in range(posts[1]):
            px, py = x + w * i / max(1, posts[0] - 1), y + d * j / max(1, posts[1] - 1)
            top = h - slope * j / max(1, posts[1] - 1)
            tube([(px, py, 0), (px + c.uniform(-.014, .014), py + c.uniform(-.01, .01), top * 0.5), (px + c.uniform(-.008, .008), py, top + 0.02)], [0.0135, 0.012, 0.0105], 'twig', n=7)
    with fragile():
        for j in range(posts[1]):
            t = j / max(1, posts[1] - 1)
            rod((x - 0.05, y + d * t, h - slope * t + 0.01), (x + w + 0.05, y + d * t, h - slope * t + 0.013), 0.0125, 'twig', n=7)
        reed_roof(x - 0.045, y - 0.05, w + 0.09, d + 0.1, h + 0.02, m, slope=slope, ragged=0.045)


def _coat(p, out, rows, cols, share, m, salt, wave, thick=0.013, keep=None, bare=None, bias=0.0):
    """A thin coat of mud over a surface given as rows of points with their outward directions, whole in places
    and gone in others. `keep`, `bare`: masks of points where it always holds, or never."""
    if not stage.wanted():
        return
    k = variant() * 17 + salt
    q = field(p, wave, k) + 0.45 * field(p, wave * 0.27, k + 1) + bias
    edge = np.quantile(q, 1 - share)
    ok = q > edge
    if keep is not None:
        ok |= keep
    if bare is not None:
        ok &= ~bare
    lift = np.where(keep, thick, np.clip((q - edge) * 0.05, -0.003, thick)) if keep is not None else np.clip((q - edge) * 0.05, -0.003, thick)
    v = p + out * lift[:, None]
    ok = ok.reshape(rows, cols)
    f = [(j * cols + i, j * cols + i + 1, j * cols + cols + i + 1, j * cols + cols + i) for j in range(rows - 1) for i in range(cols - 1)
         if int(ok[j, i]) + ok[j, i + 1] + ok[j + 1, i] + ok[j + 1, i + 1] >= 3]
    used = sorted({i for t in f for i in t})
    at = {i: j for j, i in enumerate(used)}
    if f:
        mesh([tuple(v[i]) for i in used], [tuple(at[i] for i in t) for t in f], m, smooth=True, name='coat')


def crust(x, y, w, d, z, slope=0.0, share=0.5, m='daub', salt=0, wave=0.17, inside=None):
    """Mud in patches on a reed roof. `inside`: tells whether a point belongs to the roof."""
    nx, ny = max(2, round(w / 0.0125)) + 1, max(2, round(d / 0.0125)) + 1
    gx, gy = np.meshgrid(np.linspace(x, x + w, nx), np.linspace(y, y + d, ny))
    zz = z(gx, gy) if callable(z) else z - slope * (gy - y) / d
    p = np.stack([gx.ravel(), gy.ravel(), np.broadcast_to(zz, gx.shape).ravel()], axis=1)
    rim = np.minimum(np.minimum(p[:, 0] - x, x + w - p[:, 0]), np.minimum(p[:, 1] - y, y + d - p[:, 1]))
    bias = 0.0 if inside else -0.9 * np.exp(-rim / 0.03) * (1 + field(p, 0.09, 77 + salt))     # the rain takes its edge first
    _coat(p, np.array([[0, 0, 1.0]]), ny, nx, share, m, salt, wave, bare=None if inside is None else ~inside(p[:, 0], p[:, 1]), bias=bias)


# ---------------------------------------------------------------- rank 1: a hut of posts, twigs, reeds and clay

def hut(x, y, w, d, h, door=None, oval=False, bald=0.24, roof=0.6, over=0.05, slope=0.02, salt=0, m='daub', roofed='reedgrey'):
    """A hut of posts with twigs woven between them, coated with clay by hand, under reeds with mud on them.
    door: (side, from the corner, width, height). bald: share of the walls that has lost its coat."""
    pieces = _oval(x + w / 2, y + d / 2, w / 2, d / 2) if oval else _corners(x, y, w, d, 0.05)
    c = rng(f'hut{x:.2f}{y:.2f}')
    line = [p for run in pieces for p in run[:-1]]
    holes = []
    if door:
        side, at, wide, high = door
        deep = 0.16
        if side in 'ns':
            holes = [(x + at, (y if side == 'n' else y + d) - deep / 2, wide, deep, high, 0.008)]
        else:
            holes = [((x if side == 'w' else x + w) - deep / 2, y + at, deep, wide, high, 0.008)]
    _shell(pieces, h, 0.036, 'muddark', foot=0.012, flare=0, horns=0, inner=None, holes=holes)
    if oval and state() == 'site0':     # its round plan scratched on the ground
        with stage.only('site'):
            ring = [(x + w / 2 + (w / 2 - 0.02) * math.cos(i * math.tau / 28), y + d / 2 + (d / 2 - 0.02) * math.sin(i * math.tau / 28), 0.002) for i in range(29)]
            tube(ring, 0.018, 'muddark', n=6)
    else:
        stage.mass(x, y, w, d, h, round=oval)

    def shut_out(px, py, grow=0.012):       # inside the door hole
        return any(a - grow < px < a + hw + grow and b < py < b + hd for a, b, hw, hd, _, _ in holes)
    # twigs woven round the posts, seen where the coat has dropped off
    pts = np.array([q[:4] for q in line])
    nxt = np.roll(pts, -1, axis=0)
    seg = np.hypot(*(nxt - pts)[:, :2].T)
    cum = np.concatenate([[0], np.cumsum(seg)])

    def along(s):
        s = s % cum[-1]
        i = min(len(pts) - 1, int(np.searchsorted(cum, s, side='right')) - 1)
        t = (s - cum[i]) / max(seg[i], 1e-9)
        return pts[i] * (1 - t) + nxt[i] * t
    sticks = []
    n = round(cum[-1] / 0.017)
    for i in range(n):
        px, py, nx, ny = along(cum[-1] * (i + c.uniform(-0.3, 0.3)) / n)
        low = door[3] if door and shut_out(px, py) else 0
        lean = c.uniform(-0.006, 0.006)
        sticks.append(((px + nx * 0.012, py + ny * 0.012, low), (px + nx * 0.004 + lean, py + ny * 0.004, h * c.uniform(0.97, 1.05))))
    stems([a for a, _ in sticks], [b for _, b in sticks], 0.0052, 'twig', name='wattle')
    foot, top = [], []
    for k in range(6):
        z = h * (k + 0.6) / 6
        for i in range(0, round(cum[-1] / 0.06)):
            a, b = along(i * 0.06 + k * 0.03), along(i * 0.06 + 0.075 + k * 0.03)
            if door and z < door[3] and (shut_out(a[0], a[1]) or shut_out(b[0], b[1])):
                continue
            zz = z + c.uniform(-0.006, 0.006)
            foot.append((a[0] + a[2] * 0.017, a[1] + a[3] * 0.017, zz))
            top.append((b[0] + b[2] * 0.009, b[1] + b[3] * 0.009, zz + c.uniform(-0.004, 0.004)))
    stems(foot, top, 0.005, 'thatch', taper=0.8, name='woven')
    for i in range(max(5, round(cum[-1] / 0.36))):      # the posts themselves
        px, py, nx, ny = along(cum[-1] * (i + c.uniform(-0.12, 0.12)) / max(5, round(cum[-1] / 0.36)))
        if shut_out(px, py, 0.02) or state() == 'site0':
            continue
        with stage.only('site' if state().startswith('site') else 'solid'):      # they stand first, at their full height
            rod((px + nx * 0.01, py + ny * 0.01, 0), (px + nx * 0.004, py + ny * 0.004, h + c.uniform(0.0, 0.03)), 0.0155, 'twig', n=8)
    # the clay
    with fragile():
        cols, rows = round(cum[-1] / 0.0125) + 1, round(h / 0.0125) + 1
        ring = np.array([along(cum[-1] * i / (cols - 1)) if i < cols - 1 else along(0) for i in range(cols)])
        zz = np.linspace(0, h, rows)
        out = 0.017 + 0.016 * (1 - np.clip(zz / (h * 0.45), 0, 1))
        p = np.stack([np.stack([ring[:, 0] + ring[:, 2] * o, ring[:, 1] + ring[:, 3] * o, np.full(cols, z)], axis=1) for z, o in zip(zz, out)]).reshape(-1, 3)
        nn = np.stack([np.stack([ring[:, 2], ring[:, 3], np.zeros(cols)], axis=1)] * rows).reshape(-1, 3)
        gap = None
        if door:
            a, b, hw, hd, hh, _ = holes[0]
            gap = (p[:, 0] > a) & (p[:, 0] < a + hw) & (p[:, 1] > b) & (p[:, 1] < b + hd) & (p[:, 2] < hh + 0.006)
        _coat(p, nn, rows, cols, 1 - bald, m, salt + 5, 0.13, keep=p[:, 2] < 0.035, bare=gap)
    with core():
        box(x + w * 0.12, y + d * 0.12, w * 0.76, d * 0.76, 0.006, 'muddark', bevel=0)
        for t in (0.2, 0.5, 0.8):
            half = w / 2 * (math.sqrt(1 - (2 * t - 1) ** 2) if oval else 1)
            rod((x + w / 2 - half - 0.03, y + d * t, h + 0.012 - slope * t), (x + w / 2 + half + 0.03, y + d * t, h + 0.014 - slope * t), 0.013, 'twig', n=7)
        if door:
            side, at, wide, high = door
            far = 0.036
            a = {'s': (x + at - 0.03, y + d - far, wide + 0.06, 0.01), 'n': (x + at - 0.03, y + far, wide + 0.06, 0.01),
                 'e': (x + w - far, y + at - 0.03, 0.01, wide + 0.06), 'w': (x + far, y + at - 0.03, 0.01, wide + 0.06)}[side]
            box(*a, high + 0.03, 'dark', bevel=0)
    with fragile():
        if oval:
            lathe(x + w / 2, y + d / 2, [((w / 2 + 0.03) * a, b) for a, b in ((1, 0), (0.94, 0.012), (0.6, 0.036), (0.01, 0.052))], 'muddark', h + 0.012, n=24, squash=(d + 0.06) / (w + 0.06))
            _round_roof(x + w / 2, y + d / 2, w / 2 + over, d / 2 + over, h + 0.028, 0.05, roofed)
            rx, ry = w / 2 + over * 0.6, d / 2 + over * 0.6
            cx, cy = x + w / 2, y + d / 2
            crust(cx - rx, cy - ry, 2 * rx, 2 * ry, lambda a, b: h + 0.05 + 0.05 * (1 - ((a - cx) / rx) ** 2), share=roof * 0.75, m=m, salt=salt,
                  inside=lambda a, b: ((a - cx) / rx) ** 2 + ((b - cy) / ry) ** 2 < 0.96)
        else:
            under = [(x - 0.03, y - 0.03, h + 0.024), (x + w + 0.03, y - 0.03, h + 0.024), (x + w + 0.03, y + d + 0.03, h + 0.024 - slope), (x - 0.03, y + d + 0.03, h + 0.024 - slope)]
            sheet(under, 'muddark', 0.008, 4)      # old reeds beneath: no light falls through
            reed_roof(x - over, y - over, w + 2 * over, d + 2 * over, h + 0.026, roofed, slope=slope, ragged=0.05)
            crust(x - over * 0.5, y - over * 0.4, w + over, d + over * 0.8, h + 0.05, slope, roof, m, salt)
    if door:
        side, at, wide, high = door
        if side in 'ns':
            entrance(x + at, (y - 0.02 if side == 'n' else y + d + 0.02), wide, high, side, 'mat', 'mudfoot')
        else:
            entrance((x - 0.02 if side == 'w' else x + w + 0.02), y + at, wide, high, side, 'mat', 'mudfoot')


def _round_roof(cx, cy, rx, ry, z, rise, m):
    """Reeds laid across an oval hut, a little arched, tied down with cord."""
    c = rng(f'round{cx:.2f}{cy:.2f}')
    new, old = [], []
    n = round(2 * rx / 0.0105)
    for layer in range(3):
        for i in range(n):
            u = min(0.995, max(-0.995, 2 * (i + c.uniform(-0.6, 0.6)) / n - 1))
            half = ry * math.sqrt(1 - u * u)
            up = z + rise * (1 - u * u) + layer * 0.007 + c.uniform(0, 0.005)
            s = ((cx + rx * u, cy - half - c.uniform(-0.02, 0.035), up), (cx + rx * u + c.gauss(0, 0.012), cy + half + c.uniform(-0.02, 0.035), up - 0.012))
            (old if c.random() < 0.35 else new).append(s if c.random() < 0.5 else s[::-1])
    reeds(new, m, 0.0062, seed=f'new{cx:.2f}')
    reeds(old, 'thatch', 0.0062, seed=f'old{cx:.2f}')
    for t in (-0.5, 0.05, 0.55):
        k = math.sqrt(1 - t * t)
        tube([(cx + rx * k * u, cy + ry * t, z + 0.026 + rise * (1 - (k * u) ** 2)) for u in (-1, -0.7, -0.35, 0, 0.35, 0.7, 1)], 0.0045, 'rope', n=5)


def hut_site():
    """What lies about where a hut is being built: posts, bundles of reeds, clay trodden with straw. No bricks."""
    stage.now.model = dict(stage.now.model, site='own')
    if not state().startswith('site'):
        return
    step = int(state()[4])
    with stage.only('site'):
        if step < 3:
            for i in range(5 - step):
                tube([(1.5, 1.74 + i * 0.034, 0.014), (1.66, 1.745 + i * 0.034, 0.018), (1.88, 1.735 + i * 0.036, 0.014)], [0.015, 0.0135, 0.011], 'twig', n=7)
            heap(1.3, 1.82, 0.1, 0.06, 'clay', seed=3)
        for i in range(4 - step):
            reed_bundle(0.34 + 0.05 * (i % 2), 1.72 + i * 0.075, 0.44, 0.033, 'reedgrey', turn=4 - 5 * i)
        if step in (1, 2):
            person(1.1, 1.84, 'carry', 'n', holds='reeds', wear='loin')
        if step == 2:
            person(1.36, 1.68, 'bend', 's', wear='loin')


def mats(points, h=0.24):
    """A straight fence of posts and reeds: put up last."""
    with item():
        fence(points, h=h)


def way(x, y):
    """The gap in a fence by which people come and go: the first one made is the main door."""
    stage.door(x, y)


def huts(v):
    hut_site()
    if v == 0:
        # Tell el-Samara: a rectangle with a side room, a fenced porch before the door, long straight fences
        way(0.86, 1.88)
        hut(0.34, 0.42, 0.86, 0.6, 0.29, door=('s', 0.46, 0.16, 0.225), salt=1)
        hut(1.2, 0.5, 0.36, 0.42, 0.25, bald=0.4, roof=0.35, salt=2)
        mats([(0.12, 0.3), (1.72, 0.3)], 0.24)
        mats([(0.13, 0.36), (0.13, 1.6)], 0.24)
        mats([(0.56, 1.2), (0.56, 1.56)], 0.2)
        firepit(1.16, 1.34, 0.095, 'potcoarse')
        pit(1.6, 1.24, 0.11, True)
        pit(1.72, 1.56, 0.095)
        with item():
            jars([(0.26, 1.18), (0.36, 1.21)], 'potcoarse', 1.0)
            bowl(1.34, 1.42, 0.035, 'potblack')
        mat(0.4, 1.54, 0.24, 0.26, 0, 4, 'matold')
        quern(0.42, 1.36, 80)
        with working():
            person(0.98, 1.42, 'squat', 'e', woman=True)
            person(0.42, 1.5, 'grind', 'n', woman=True)
    elif v == 1:
        # Merimde: an oval hut and a small round one for stores, no two alike
        way(0.88, 1.88)
        hut(0.56, 0.36, 0.88, 0.68, 0.3, door=('w', 0.3, 0.15, 0.22), oval=True, bald=0.3, roof=0.55, salt=3)
        hut(1.46, 0.98, 0.4, 0.36, 0.235, oval=True, bald=0.12, roof=1.0, over=0.035, salt=4, m='mudplain')
        mats([(0.2, 0.22), (1.86, 0.22), (1.86, 0.84)], 0.23)
        firepit(0.76, 1.44, 0.1)
        pit(1.24, 1.66, 0.12)
        with item():
            jars([(1.42, 1.5), (1.52, 1.55)], 'potcoarse', 1.15)
            jar(0.52, 1.36, 0.9, 'potblack')
        quern(1.12, 1.3, 14)
        faggot(0.24, 1.7, 0.36, 0.045, 0, 14)
        faggot(0.32, 1.8, 0.3, 0.038, 0, -6)
        with working():
            person(0.56, 1.55, 'squat', -20, woman=True)
            person(0.96, 1.28, 'grind', 'e', woman=True)
    elif v == 2:
        # the burnt house of Hierakonpolis: four metres by three and a half, posts of a porch before the door; a pen
        way(1.34, 1.88)
        hut(0.92, 0.36, 0.88, 0.76, 0.32, door=('s', 0.3, 0.17, 0.24), bald=0.2, roof=0.72, slope=0.035, salt=5)
        shed(1.02, 1.2, 0.62, 0.3, 0.27, 0.03, 'matold', posts=(3, 2))
        mats([(0.14, 0.5), (0.8, 0.5)], 0.26)
        mats([(0.14, 0.5), (0.14, 1.42), (0.62, 1.42)], 0.26)
        with item():
            straw(0.32, 0.72, 0.1)
            jars([(1.84, 1.32), (1.78, 1.42)], 'potcoarse', 1.05)
        sunk_jar(0.86, 1.3)
        firepit(0.92, 1.66, 0.09, 'potblack')
        dung(0.24, 1.6)
        with working():
            goat(0.5, 0.84, -1)
            goat(0.38, 1.14, 1, act='graze')
            person(1.12, 1.7, 'squat', 'w', woman=True)
    else:
        # a long low hut end-on to the street, its door to a yard behind a mat fence
        way(0.1, 1.36)
        hut(1.12, 0.3, 0.6, 1.02, 0.28, door=('w', 0.58, 0.16, 0.225), bald=0.28, roof=0.42, salt=6)
        shed(0.4, 0.42, 0.5, 0.34, 0.26, 0.04, 'reed', posts=(3, 2))
        mats([(0.16, 0.3), (1.04, 0.3)], 0.24)
        mats([(0.16, 0.34), (0.16, 1.12)], 0.24)
        mats([(0.2, 1.62), (1.3, 1.62)], 0.17)
        firepit(0.66, 1.2, 0.09, 'potcoarse')
        pit(1.56, 1.62, 0.11, True)
        with item():
            basket(0.46, 0.62)
            basket(0.58, 0.56, 0.05, 0.06, full='grain')
            jars([(0.98, 1.36), (1.06, 1.42)], 'potcoarse')
        quern(0.36, 0.98, 4)
        with working():
            person(0.84, 1.24, 'squat', 'w', woman=True)
            person(0.36, 1.1, 'grind', 'n', woman=True)


# ---------------------------------------------------------------- rank 2: one low box of mud in its own yard

def small_house(v):
    if v == 0:
        # the clay model of el-Amra at full size, its short end to the street
        room(0.16, 0.2, 1.06, 1.38, 0.49, 'mudgrey', foot=0.05, horns=0.05, flare=0.014, door=('s', 0.56, 0.2, 0.38, 'mat'), bulge=0.03)
        mat(0.6, 0.62, 0.3, 0.46, 0.52, 8)
        faggot(0.95, 0.46, 0.34, 0.038, 0.51, 78)
        faggot(1.02, 0.52, 0.3, 0.034, 0.51, 84)
        mats([(1.3, 0.34), (1.86, 0.34), (1.86, 1.2)], 0.27)
        with item():
            jars([(0.36, 1.68), (0.27, 1.72)], 'pot', 1.1)
            jar(1.5, 0.46, 1.0, 'potcoarse')
            box(1.42, 1.02, 0.28, 0.24, 0.035, 'daub', bevel=0.014)
        firepit(1.56, 1.14, 0.08, 'potblack')
        sunk_jar(1.36, 0.62)
        with working():
            person(1.4, 1.36, 'squat', -40, woman=True)
            goat(1.62, 0.66, -1)
    elif v == 1:
        # its long side to the street, a lower room built on later with other bricks
        room(0.12, 0.2, 1.12, 0.84, 0.5, 'mud', foot=0.045, horns=0.045, flare=0.012, door=('s', 0.66, 0.19, 0.38, 'mat'), bulge=0.025)
        room(1.2, 0.34, 0.62, 0.68, 0.4, 'mudbrown', foot=0.035, horns=0.02, windows=(('s', 0.3, 0.31),), rim=0.035)
        mat(0.9, 0.5, 0.26, 0.4, 0.525, -6)
        with item():
            roof_jars(0.52, [(0.3, 0.42), (0.4, 0.38)], 'pot')
            straw(1.5, 0.62, 0.14, z=0.41)
        shed(0.2, 1.24, 0.5, 0.34, 0.31, 0.04, 'reedgrey', posts=(2, 2))
        quern(0.5, 1.5)
        bread_oven(1.6, 1.36)
        dung(1.72, 1.6)
        with item():
            jars([(1.3, 1.16), (1.36, 1.24)], 'potpale')
        with working():
            person(0.34, 1.5, 'grind', 'e', woman=True)
            person(1.38, 1.5, 'bake', 'e', woman=True)
    elif v == 2:
        # four metres by three and a half in the corner of a big yard behind mats
        way(0.62, 1.8)
        room(0.94, 0.2, 0.92, 0.82, 0.46, 'mudbrown', foot=0.045, horns=0.035, flare=0.012, door=('w', 0.42, 0.19, 0.38, 'mat'), bulge=0.03)
        faggot(1.62, 0.44, 0.4, 0.045, 0.48, 8)
        faggot(1.56, 0.54, 0.34, 0.038, 0.48, -4)
        mat(1.2, 0.66, 0.24, 0.36, 0.49, 5, 'matold')
        yardwall(0.14, 0.26, 0.92, 0.26, 0.28, 0.04, 'daub', posts=True)
        mats([(0.13, 0.32), (0.13, 1.78), (0.44, 1.78)], 0.26)
        mats([(0.84, 1.78), (1.86, 1.78), (1.86, 1.08)], 0.26)
        shed(1.3, 1.2, 0.46, 0.38, 0.28, 0.03, 'matold', posts=(2, 2))
        firepit(0.52, 1.02, 0.085, 'potblack')
        sunk_jar(0.86, 1.18)
        sunk_jar(0.98, 1.24, 0.036)
        with item():
            jars([(0.28, 0.44), (0.4, 0.42), (0.3, 0.54)], 'pot')
        with working():
            person(0.36, 1.12, 'squat', -20, woman=True)
            goat(1.5, 1.42, 1)
            person(1.06, 1.5, 'spin', 's', woman=True)
    else:
        # turned round: the two little windows of the back wall look south, the door north
        room(0.36, 0.14, 1.04, 1.3, 0.51, 'mudplain', foot=0.05, horns=0.05, flare=0.014, door=('n', 0.24, 0.2, 0.38, 'mat'),
             windows=(('s', 0.42, 0.4), ('s', 0.56, 0.395)), bulge=0.03)
        with item():
            straw(0.66, 0.42, 0.15, z=0.51)
            roof_jars(0.53, [(1.24, 0.34), (1.18, 0.42), (1.26, 0.46)], 'pot')
        mat(1.0, 0.96, 0.28, 0.44, 0.535, -7)
        mats([(1.48, 0.5), (1.86, 0.5), (1.86, 1.72), (1.44, 1.72)], 0.25)
        quern(0.62, 1.66, 5)
        faggot(1.12, 1.6, 0.34, 0.04, 0, 6)
        faggot(1.06, 1.68, 0.3, 0.036, 0, -8)
        firepit(1.66, 1.4, 0.075, 'potblack')
        sunk_jar(0.24, 1.3)
        with item():
            jar(0.4, 1.56, 1.1, 'potpale')
        with working():
            person(0.46, 1.7, 'grind', 'e', woman=True)
            pig(1.66, 0.78, -1)


# ---------------------------------------------------------------- rank 3: rooms of one storey and a shed round a closed yard
# The sheet gives an early form (missions 2 and 3: no stair, no upper room, no pale plaster, a mud-coated fence)
# and a late one. These four keep to what both had: long mud rooms, a yard closed with posts, mats and mud, a shed, a bin.

def yard_house(v):
    if v == 0:
        # a long room across the back, a second one built against it, the yard in the corner
        way(0.98, 1.88)
        room(0.08, 0.16, 1.84, 0.66, 0.52, 'mud', foot=0.04, horns=0.035, flare=0.01, rim=0.06, door=('s', 0.78, 0.19, 0.38, 'mat'), windows=(('s', 1.38, 0.41),))
        room(0.09, 0.76, 0.62, 0.88, 0.43, 'mudgrey', foot=0.035, horns=0.02, rim=0.05, door=('e', 0.4, 0.18, 0.37, 'mat'), windows=(('s', 0.36, 0.32),))
        yardwall(1.9, 0.84, 1.9, 1.88, 0.3, 0.05, 'daub', posts=True)
        yardwall(1.14, 1.88, 1.88, 1.88, 0.28, 0.05, 'daub', posts=True)
        yardwall(0.7, 1.86, 0.84, 1.88, 0.27, 0.05, 'daub', posts=True)
        yardwall(0.68, 1.62, 0.68, 1.86, 0.27, 0.05, 'daub')
        shed(1.4, 1.06, 0.42, 0.46, 0.33, 0.03, 'reedgrey', posts=(2, 2))
        bin_(1.2, 1.02, 0.13, 0.31)
        bread_oven(0.86, 1.02, 0.075)
        with fragile():
            ladder(0.48, 0.94, 0.62, lean=0.15)
        mat(0.4, 0.42, 0.3, 0.42, 0.545, 6)
        faggot(1.3, 0.34, 0.42, 0.045, 0.53, 4)
        faggot(1.36, 0.44, 0.36, 0.04, 0.53, -5)
        with item():
            straw(1.72, 0.56, 0.12, z=0.525)
            roof_jars(0.54, [(0.8, 0.36), (0.9, 0.4), (0.82, 0.46)], 'pot')
            roof_jars(0.445, [(0.34, 1.34), (0.44, 1.38)], 'potcoarse')
            for f in ((0.26, 1.02),):
                heap(*f, 0.1, 0.035, 'dung', z=0.435, seed=6)
        for q in ((0.78, 1.36), (0.8, 1.48)):
            sunk_jar(*q)
        dung(1.62, 1.72)
        with working():
            person(0.98, 1.2, 'bake', 'w', woman=True)
            goat(1.62, 1.44, -1)
            person(1.26, 1.52, 'spin', 'w', woman=True)
    elif v == 1:
        # two long rooms facing each other, as at Tell el-Farkha, mats stretched between them
        way(1.02, 1.88)
        room(0.08, 0.14, 0.72, 1.52, 0.52, 'mudbrown', foot=0.04, horns=0.035, flare=0.01, rim=0.055, door=('e', 0.9, 0.19, 0.38, 'mat'), windows=(('s', 0.2, 0.41), ('s', 0.34, 0.405)))
        room(1.36, 0.28, 0.56, 1.04, 0.42, 'mudgrey', foot=0.035, horns=0.02, rim=0.045, door=('s', 0.18, 0.18, 0.36, 'mat'))
        yardwall(0.78, 0.2, 1.4, 0.2, 0.32, 0.055, 'mudgrey')
        with fragile():
            for x in (0.9, 1.28):
                for y in (0.38, 0.86):
                    rod((x, y, 0), (x + 0.008, y, 0.42), 0.012, 'twig', n=7)
            for y in (0.38, 0.86):
                rod((0.78, y, 0.41), (1.38, y, 0.405), 0.012, 'twig', n=7)
            reed_roof(0.8, 0.3, 0.56, 0.64, 0.425, 'matold', ragged=0.05)
        yardwall(0.76, 1.64, 0.76, 1.88, 0.28, 0.05, 'daub', posts=True)
        yardwall(0.76, 1.88, 0.9, 1.88, 0.27, 0.05, 'daub', posts=True)
        yardwall(1.16, 1.88, 1.9, 1.88, 0.27, 0.05, 'daub', posts=True)
        yardwall(1.9, 1.3, 1.9, 1.86, 0.29, 0.05, 'daub', posts=True)
        bin_(1.7, 1.58, 0.13, 0.3, 'mudplain')
        firepit(1.3, 1.62, 0.085, 'potblack')
        mat(0.44, 0.5, 0.36, 0.5, 0.545, -4)
        faggot(0.3, 1.24, 0.4, 0.045, 0.53, 82)
        faggot(0.4, 1.28, 0.36, 0.04, 0.53, 95)
        with item():
            roof_jars(0.54, [(0.6, 1.36), (0.52, 1.44)], 'pot')
            straw(1.62, 0.58, 0.14, z=0.42)
            jars([(0.9, 1.36), (0.88, 1.47)], 'potcoarse', 1.1)
        sunk_jar(1.46, 1.44)
        quern(1.06, 1.29, 86)
        with working():
            person(1.12, 1.66, 'squat', 'e', woman=True)
            person(1.06, 1.16, 'grind', 's', woman=True)
            goat(1.62, 1.8, 1)
    elif v == 2:
        # the big room at the back of the plot, a low one before it, the yard entered from the west
        way(0.1, 1.24)
        room(0.72, 0.12, 1.2, 0.86, 0.54, 'mud', foot=0.045, horns=0.045, flare=0.012, rim=0.055, door=('s', 0.16, 0.19, 0.38, 'mat'))
        room(1.24, 0.92, 0.68, 0.78, 0.43, 'mudbrown', foot=0.035, horns=0.02, rim=0.05, door=('w', 0.3, 0.18, 0.37, 'mat'), windows=(('s', 0.16, 0.32), ('s', 0.42, 0.325)))
        yardwall(0.1, 0.2, 0.74, 0.2, 0.3, 0.05, 'daub', posts=True)
        yardwall(0.1, 0.22, 0.1, 1.1, 0.3, 0.05, 'daub', posts=True)
        yardwall(0.1, 1.38, 0.1, 1.86, 0.28, 0.05, 'daub', posts=True)
        yardwall(0.12, 1.88, 1.28, 1.88, 0.27, 0.05, 'daub', posts=True)
        yardwall(1.27, 1.68, 1.27, 1.88, 0.27, 0.05, 'daub')
        bin_(0.29, 0.46, 0.13, 0.32)
        bin_(0.57, 0.42, 0.11, 0.27, 'daub')
        shed(0.68, 1.36, 0.46, 0.34, 0.31, 0.03, 'reedgrey', posts=(2, 2))
        bread_oven(0.32, 1.62, 0.08)
        dung(0.2, 0.92)
        mat(1.6, 0.5, 0.3, 0.44, 0.565, 3)
        with item():
            roof_jars(0.56, [(1.0, 0.36), (1.1, 0.32), (1.08, 0.43)], 'pot')
            straw(1.66, 1.16, 0.13, z=0.44)
        faggot(1.42, 1.42, 0.34, 0.042, 0.44, 86)
        faggot(1.2, 0.78, 0.36, 0.04, 0.55, -3)
        sunk_jar(0.6, 1.0)
        sunk_jar(0.68, 1.08, 0.036)
        with working():
            person(0.5, 1.68, 'bake', 'w', woman=True)
            person(0.36, 1.06, 'carry', 'e', holds='jar', woman=True)
            goat(0.86, 1.56, 1)
    else:
        # the house of el-Amra at its full size, seven and a half metres long, and a shed; the gate looks east
        way(1.9, 1.5)
        room(0.1, 0.14, 1.5, 0.98, 0.52, 'mudgrey', foot=0.05, horns=0.055, flare=0.015, rim=0.05, door=('s', 0.98, 0.2, 0.38, 'mat'), bulge=0.03)
        room(1.54, 0.34, 0.38, 0.72, 0.38, 'mudbrown', foot=0.03, horns=0.015, rim=0.04, thick=0.06)
        yardwall(0.1, 1.08, 0.1, 1.86, 0.29, 0.05, 'daub', posts=True)
        yardwall(0.12, 1.88, 1.88, 1.88, 0.26, 0.05, 'daub', posts=True)
        yardwall(1.9, 1.06, 1.9, 1.36, 0.29, 0.05, 'daub', posts=True)
        yardwall(1.9, 1.64, 1.9, 1.86, 0.29, 0.05, 'daub', posts=True)
        shed(0.2, 1.3, 0.56, 0.36, 0.33, 0.04, 'matold', posts=(3, 2))
        firepit(1.42, 1.44, 0.085, 'potblack')
        bin_(0.93, 1.24, 0.115, 0.28)
        mat(0.46, 0.56, 0.36, 0.5, 0.55, 5)
        mat(0.92, 0.46, 0.26, 0.4, 0.55, -8, 'matold')
        faggot(1.32, 0.38, 0.42, 0.045, 0.53, 80)
        with item():
            roof_jars(0.54, [(1.2, 0.86), (1.1, 0.9)], 'pot')
            straw(1.73, 0.66, 0.1, z=0.385)
            jars([(1.74, 1.18), (1.66, 1.24), (1.78, 1.27)], 'potcoarse', 1.05)
        dung(0.9, 1.7)
        sunk_jar(1.12, 1.66)
        quern(0.58, 1.55, 4)
        with working():
            person(1.26, 1.58, 'squat', -30, woman=True)
            person(0.44, 1.54, 'grind', 'e', woman=True)
            goat(0.68, 1.78, 1)


# ---------------------------------------------------------------- rank 4: rooms turned inwards round a court with one tree

def post8(x, y, h, m='woodup'):
    """An eight-sided wooden post on a round disc of stone."""
    lathe(x, y, [(0.056, 0), (0.058, 0.012), (0.05, 0.02)], 'limeplain', n=18)
    rod((x, y, 0.018), (x, y, h), 0.026, m, n=8)


def bars(x, y, z, n=2, wide=0.07, high=0.052, m='mudplain'):
    """Upright bars in a small window whose hole is at (x, z) in a south wall at y."""
    for i in range(n):
        px = x + wide * (i + 1) / (n + 1)
        rod((px, y - 0.012, z), (px, y - 0.012, z + high), 0.0065, m, n=6)


def inner_wall(x, y, w, h=0.42, gaps=()):
    """The painted wall of a court: off-white, a dark band along its foot, a black and a red line above. It is
    left out over the doors: gaps [(from x, to x), ...]."""
    y += 0.013
    runs, at = [], x
    for a, b in sorted(gaps):
        runs.append((at, a))
        at = b
    runs.append((at, x + w))
    for a, b in runs:
        if b - a > 0.03:
            panel(a, y + 0.006, b - a, 0.0, 0.055, 'black')
            panel(a, y + 0.004, b - a, 0.055, h - 0.055, 'plaster')
            panel(a, y + 0.006, b - a, 0.215, 0.010, 'black')
            panel(a, y + 0.006, b - a, 0.235, 0.014, 'red')


def porch(x, y, w, d, h, posts=3, m='marl'):
    """A shady porch on the south side of a court, open to the north wind: a flat roof on plain posts."""
    for i in range(posts):
        post8(x + w * (i + 0.5) / posts, y + 0.05, h - 0.03)
    with core():
        rod((x + 0.02, y + 0.05, h - 0.03), (x + w - 0.02, y + 0.05, h - 0.03), 0.022, 'wood')
        _roof(x, y, w, d, h + 0.02, m, 0.008, 0.05)


def court_tree(x, y, h=0.92, r=0.34, kind='sycamore', seed=0):
    """The one tree of the court, its trunk in a ring in the floor."""
    with stage.paving():
        lathe(x, y, [(0.1, 0), (0.105, 0.02), (0.085, 0.026), (0.075, 0.008)], 'mudplain', n=22)
        lathe(x, y, [(0.078, 0), (0.07, 0.004)], 'silt', z=0.003, n=18)
    with fragile():
        tree(x, y, h, r, kind, seed=seed)


def big_jars(points, m='potpale'):
    """Water jars on a low stand in the shade."""
    with item():
        for x, y in points:
            box(x - 0.05, y - 0.04, 0.1, 0.08, 0.03, 'mudplain', bevel=0.008)
            jar(x, y, 1.25, m, z=0.028)


NEAT = dict(foot=0.018, horns=0.01, flare=0.002, r=0.045, thick=0.066, rim=0.06, poles='', logs=False, bulge=0.008)


def side_gate(x, y, wide=0.21, high=0.4):
    """A street door in a west or east wall: piers of mud, a dark red frame, a stone sill. (x, y): the wall's middle, the north jamb."""
    way(x, y + wide / 2)
    for py, red in ((y - 0.06, y - 0.014), (y + wide, y + wide)):
        box(x - 0.045, py, 0.09, 0.06, high + 0.05, 'marl', bevel=0.014)
        box(x - 0.03, red, 0.06, 0.016, high, 'oxblood', bevel=0.003)
    box(x - 0.026, y - 0.02, 0.052, wide + 0.04, 0.034, 'oxblood', z=high, bevel=0.006)
    box(x - 0.09, y - 0.005, 0.18, wide + 0.01, 0.016, 'sill', bevel=0.006)


def court_house(v):
    W = 'marl'
    if v == 0:
        # the Western Town House of Giza: court in the middle, best room behind it, the stair up the east wall
        room(0.08, 1.12, 0.94, 0.52, 0.48, W, door=('s', 0.6, 0.19, 0.4, 'plank'), windows=(('s', 0.2, 0.38),), **NEAT)
        room(0.08, 0.18, 0.52, 0.98, 0.52, W, **NEAT)
        room(0.54, 0.14, 0.84, 0.5, 0.68, W, door=('s', 0.34, 0.18, 0.4, 'plank'), windows=(('s', 0.14, 0.55), ('s', 0.62, 0.55)), **NEAT)
        bars(0.68, 0.64, 0.55)
        bars(1.16, 0.64, 0.55)
        room(1.32, 0.18, 0.44, 1.02, 0.5, W, **NEAT)
        inner_wall(0.6, 0.64, 0.72, 0.36, gaps=((0.83, 1.11),))
        porch(0.98, 1.16, 0.4, 0.3, 0.44, 2)
        court_tree(0.98, 0.92, 0.9, 0.26)
        yardwall(1.0, 1.64, 1.9, 1.64, 0.25, 0.065, W)
        stair(1.77, 0.52, 0.15, 0.76, 0.5, 'mudplain', steps=9)
        bin_(1.17, 1.49, 0.105, 0.28, 'plasterwarm', feet=True)
        bin_(1.44, 1.42, 0.115, 0.3, 'plasterwarm', feet=True)
        mat(0.33, 0.52, 0.24, 0.44, 0.535, 3)
        faggot(1.54, 0.44, 0.34, 0.042, 0.51, 85)
        with item():
            roof_jars(0.502, [(1.46, 0.94), (1.56, 0.98), (1.48, 1.05)], 'potpale')
            straw(0.34, 0.94, 0.11, z=0.525)
        with working():
            person(0.96, 1.76, 'stool', 'w', who='elder')
            person(1.78, 1.42, 'grind', 'w', woman=True)
            person(0.52, 1.84, 'carry', 'e', holds='jar', woman=True)
        quern(1.64, 1.42)
    elif v == 1:
        # the court lies open to the lane on the east, all rooms west and north of it
        yardwall(1.88, 0.62, 1.88, 1.0, 0.4, 0.075, W)
        side_gate(1.88, 1.04)
        yardwall(1.88, 1.3, 1.88, 1.86, 0.4, 0.075, W)
        room(0.08, 0.14, 0.7, 0.62, 0.52, W, **NEAT)
        room(0.72, 0.12, 0.72, 0.56, 0.7, W, door=('s', 0.3, 0.18, 0.4, 'plank'), windows=(('s', 0.12, 0.57), ('s', 0.54, 0.57)), **NEAT)
        bars(0.84, 0.68, 0.57)
        bars(1.26, 0.68, 0.57)
        mat(1.06, 0.38, 0.4, 0.26, 0.715, 3)
        room(1.38, 0.16, 0.54, 0.5, 0.5, W, windows=(('s', 0.24, 0.4),), **NEAT)
        room(0.08, 0.7, 0.62, 1.16, 0.5, W, windows=(('s', 0.18, 0.4), ('s', 0.38, 0.4)), **NEAT)
        inner_wall(0.72, 0.68, 0.72, 0.36, gaps=((0.98, 1.24),))
        inner_wall(1.4, 0.665, 0.46, 0.36)
        porch(0.68, 1.46, 1.2, 0.38, 0.42, 4)
        yardwall(0.66, 1.84, 1.9, 1.84, 0.5, 0.075, W)
        court_tree(1.3, 1.08, 0.86, 0.3, seed=3)
        big_jars([(1.5, 0.77), (1.63, 0.79)])
        stair(0.72, 0.86, 0.15, 0.6, 0.5, 'mudplain', steps=8)
        mat(0.4, 1.0, 0.3, 0.46, 0.525, -3)
        mat(0.36, 0.46, 0.22, 0.36, 0.535, 5, 'matold')
        with item():
            roof_jars(0.502, [(0.26, 1.42), (0.36, 1.46), (0.25, 1.55), (0.52, 1.6)], 'potpale')
        faggot(1.66, 0.36, 0.34, 0.042, 0.51, 3)
        with working():
            person(1.68, 0.98, 'stool', 's', who='elder')
            person(1.04, 1.28, 'grind', 'e', woman=True)
            person(1.62, 1.34, 'carry', 'w', holds='jar', woman=True)
        quern(1.16, 1.3)
    elif v == 2:
        # the court in the north-west corner, a kitchen yard before it, the stair up the street front
        side_gate(0.11, 1.4)
        yardwall(0.11, 0.18, 0.11, 1.36, 0.42, 0.075, W)
        yardwall(0.13, 0.17, 0.86, 0.17, 0.44, 0.075, W)
        yardwall(0.11, 1.65, 0.11, 1.86, 0.36, 0.07, W)
        yardwall(0.13, 1.86, 0.96, 1.86, 0.3, 0.07, W)
        inner_wall(0.16, 0.21, 0.64, 0.33)
        porch(0.14, 0.92, 0.72, 0.32, 0.42, 3)
        yardwall(0.13, 1.24, 0.84, 1.24, 0.42, 0.07, W)
        court_tree(0.48, 0.62, 0.86, 0.28, seed=5)
        room(0.82, 0.12, 1.1, 0.6, 0.52, W, windows=(), **NEAT)
        room(0.82, 0.62, 0.74, 0.64, 0.7, W, windows=(('s', 0.2, 0.57), ('s', 0.46, 0.57)), **NEAT)
        bars(1.02, 1.26, 0.57)
        bars(1.28, 1.26, 0.57)
        room(1.5, 0.66, 0.42, 0.98, 0.5, W, **NEAT)
        room(0.92, 1.2, 0.64, 0.44, 0.48, W, **NEAT)
        stair(0.98, 1.66, 0.16, 0.86, 0.48, 'mudplain', steps=10, towards='e')
        bin_(0.28, 1.44, 0.11, 0.28, 'plasterwarm', feet=True)
        bin_(0.54, 1.43, 0.11, 0.3, 'plasterwarm', feet=True)
        bread_oven(0.78, 1.52, 0.075)
        mat(1.1, 0.42, 0.42, 0.24, 0.535, 2)
        with item():
            roof_jars(0.522, [(1.66, 0.36), (1.76, 0.4), (1.7, 0.47)], 'potpale')
            straw(1.71, 1.32, 0.11, z=0.505)
        faggot(1.7, 0.92, 0.32, 0.042, 0.51, 88)
        with working():
            person(0.28, 1.7, 'stool', 'w', who='elder')
            person(0.76, 1.74, 'bake', 'n', woman=True)
    else:
        # end-on to the street: court in the middle of a deep house, bins and kitchen in a side yard on the east
        room(0.1, 1.42, 1.26, 0.44, 0.5, W, door=('s', 0.18, 0.19, 0.4, 'plank'), windows=(('s', 0.62, 0.39), ('s', 0.98, 0.39)), **NEAT)
        bars(0.72, 1.86, 0.39)
        bars(1.08, 1.86, 0.39)
        room(0.1, 0.1, 1.26, 0.52, 0.7, W, door=('s', 0.64, 0.18, 0.4, 'plank'), windows=(('s', 0.42, 0.57), ('s', 1.0, 0.57)), **NEAT)
        bars(0.52, 0.62, 0.57)
        bars(1.1, 0.62, 0.57)
        room(0.1, 0.56, 0.42, 0.92, 0.5, W, **NEAT)
        inner_wall(0.52, 0.62, 0.82, 0.36, gaps=((0.7, 0.98),))
        yardwall(1.32, 0.6, 1.32, 1.46, 0.46, 0.075, W)
        porch(0.5, 1.16, 0.82, 0.3, 0.42, 3)
        court_tree(0.96, 0.92, 0.92, 0.29, seed=9)
        stair(1.375, 0.62, 0.15, 0.84, 0.5, 'mudplain', steps=9)
        yardwall(1.36, 0.2, 1.88, 0.2, 0.34, 0.07, W)
        yardwall(1.9, 0.2, 1.9, 1.86, 0.32, 0.07, W)
        yardwall(1.34, 1.85, 1.6, 1.85, 0.23, 0.065, W)
        way(1.74, 1.86)
        bin_(1.72, 0.44, 0.12, 0.31, 'plasterwarm', feet=True)
        bin_(1.72, 0.74, 0.11, 0.29, 'plasterwarm', feet=True)
        bread_oven(1.74, 1.1, 0.08)
        big_jars([(1.58, 0.4), (1.57, 0.52)])
        with item():
            box(1.7, 1.5, 0.12, 0.18, 0.05, 'limeplain', bevel=0.012)
        mat(0.3, 0.9, 0.24, 0.4, 0.525, 4)
        faggot(0.46, 1.64, 0.4, 0.042, 0.51, 5)
        mat(0.42, 0.34, 0.3, 0.3, 0.715, -4, 'matold')
        with item():
            roof_jars(0.502, [(1.02, 1.62), (1.12, 1.58), (1.2, 1.66)], 'potpale')
        with working():
            person(1.62, 1.32, 'bake', -60, woman=True)
            person(1.56, 1.6, 'carry', 'n', holds='jar', woman=True)
            person(0.62, 1.93, 'stool', 'w', who='elder')


# ---------------------------------------------------------------- rank 5: house, garden, bins and yard inside one wall

def wavy(x0, y0, x1, y1, h=0.42):
    """The garden wall: pale, with a red-brown band at its foot and a wavy top."""
    yardwall(x0, y0, x1, y1, h, 0.075, 'chalk', wave=0.05)
    with core():
        yardwall(x0, y0, x1, y1, 0.088, 0.075, 'oxblood', band=True)


def gate(x, y, wide=0.24, high=0.44, side='s'):
    """The one gate in the garden wall: a frame of dark red with a hollow-curved cornice over it."""
    stage.door(x + wide / 2, y) if side in 'ns' else stage.door(x, y + wide / 2)
    if side in 'ns':
        for px in (x - 0.05, x + wide):
            box(px, y - 0.055, 0.05, 0.11, high, 'chalk', bevel=0.008)
            box(px + (0.034 if px < x else 0), y - 0.05, 0.016, 0.112, high, 'oxblood', bevel=0.003)
        box(x - 0.05, y - 0.055, wide + 0.1, 0.11, 0.05, 'oxblood', z=high, bevel=0.005)
        cornice(x - 0.05, y + 0.055, wide + 0.1, high + 0.05, 0.11, 'chalk', h=0.055, out=0.03)
        box(x - 0.075, y - 0.08, wide + 0.15, 0.16, 0.012, 'chalk', z=high + 0.098, bevel=0.004)
        box(x - 0.02, y - 0.06, wide + 0.04, 0.15, 0.016, 'limeplain', bevel=0.006)
    else:
        for py in (y - 0.05, y + wide):
            box(x - 0.055, py, 0.11, 0.05, high, 'chalk', bevel=0.008)
            box(x - 0.05, py + (0.034 if py < y else 0), 0.112, 0.016, high, 'oxblood', bevel=0.003)
        box(x - 0.055, y - 0.05, 0.11, wide + 0.1, 0.05, 'oxblood', z=high, bevel=0.005)
        cornice(x - 0.055, y + wide + 0.05, 0.11, high + 0.05, wide + 0.1, 'chalk', h=0.055, out=0.03)
        box(x - 0.08, y - 0.075, 0.16, wide + 0.15, 0.012, 'chalk', z=high + 0.098, bevel=0.004)
        box(x - 0.08, y - 0.02, 0.16, wide + 0.04, 0.016, 'limeplain', bevel=0.006)


def hood(x, y, w=0.2, d=0.24, h=0.17, z=0.0):
    """A wind hood on a roof: a wedge whose high open side catches the north wind."""
    a, t = z + h, 0.018
    for px in (x, x + w - t):
        mesh([(px, y, z), (px + t, y, z), (px + t, y + d, z), (px, y + d, z),
              (px, y - 0.01, a + 0.026), (px + t, y - 0.01, a + 0.026), (px + t, y + d + 0.012, z + 0.058), (px, y + d + 0.012, z + 0.058)],
             [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'whitewash', 0.005)
    q = [(x + 0.004, y - 0.02, a + 0.004), (x + w - 0.004, y - 0.02, a + 0.004), (x + w - 0.004, y + d + 0.02, z + 0.03), (x + 0.004, y + d + 0.02, z + 0.03)]
    mesh([(a_, b, c - 0.022) for a_, b, c in q] + q, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'chalk', 0.004)


def courses(x, y, w, h, z=0.0, gaps=()):
    """Fine lines that make a whitewashed wall look like blocks of stone; gaps (from x, to x, up to z) are doors and windows."""
    if state().startswith('site'):
        return
    v, f = [], []

    def bar(x0, x1, z0, z1):
        if any(x0 < b and x1 > a and z0 < t and z1 > u for a, b, u, t in gaps):
            return
        n = len(v)
        v.extend([(x0, y + 0.0065, z0), (x1, y + 0.0065, z0), (x1, y + 0.0055, z1), (x0, y + 0.0055, z1)])
        f.append((n, n + 1, n + 2, n + 3))
    step, k = 0.066, 0
    zz = z + 0.11
    while zz < z + h - 0.03:
        for i in range(round(w / 0.03)):
            bar(x + 0.03 * i, min(x + w, x + 0.03 * i + 0.031), zz, zz + 0.0028)
        px = x + 0.04 + (k % 2) * 0.066
        while px < x + w - 0.02:
            bar(px, px + 0.0026, zz, min(z + h, zz + step))
            px += 0.132
        zz += step
        k += 1
    with core():
        mesh(v, f, 'redfaint', name='paint') if v else None


def lattice(x, y, z, frame='yellow'):
    """A small high window in a south wall at y: yellow frame, bars painted red, blue and white."""
    with core():
        for a in ((x - 0.014, z - 0.012, 0.098, 0.013), (x - 0.014, z + 0.052, 0.098, 0.013), (x - 0.014, z, 0.014, 0.053), (x + 0.07, z, 0.014, 0.053)):
            box(a[0], y - 0.016, a[2], 0.026, a[3], frame, z=a[1], bevel=0.003)
        for i, m in enumerate(('red', 'white', 'blue', 'white', 'red')):
            rod((x + 0.007 + i * 0.014, y - 0.006, z), (x + 0.007 + i * 0.014, y - 0.006, z + 0.052), 0.0042, m, n=5)


FINE = dict(foot=0.008, horns=0.0, flare=0.0, r=0.022, thick=0.05, rim=0.045, poles='', logs=False, bulge=0.005, crisp=True)


def wing(x, y, w, d, h, z=0.0, windows=(), door=None, lines=True, roof='chalk', m='whitewash'):
    """One block of the rich man's house: whitewashed, with fine block lines and painted lattices."""
    room(x, y, w, d, h, m, z=z, windows=tuple(('s', a, b) for a, b in windows), door=door, roof=roof, **FINE)
    for a, b in windows:
        lattice(x + a, y + d, z + b)
    if lines:
        gaps = [(x + a - 0.02, x + a + 0.09, z + b - 0.02, z + b + 0.07) for a, b in windows]
        if door and door[0] == 's':
            gaps.append((x + door[1] - 0.06, x + door[1] + door[2] + 0.06, 0, door[3] + 0.12))
        courses(x + 0.05, y + d, w - 0.1, h, z, gaps)
    if door and door[0] == 's':
        cornice(x + door[1] - 0.045, y + d + 0.02, door[2] + 0.09, door[3] + 0.038, 0, 'oxblood', h=0.045, out=0.028)


def garden_porch(x, y, w, d, h=0.44, n=4, rows=2):
    """The porch before the garden: a flat roof on slim painted columns, water spouts at its edge."""
    for j in range(rows):
        for i in range(n):
            column(x + w * (i + 0.5) / n, y + d - 0.05 - j * (d - 0.1), h, 0.02, 'papyrus', 'limeplain', capital='green', rings=('red', 'yellow', 'blue'))
    with core():
        box(x, y, w, d, 0.05, 'whitewash', z=h, bevel=0.008)
        panel(x + 0.01, y + d, w - 0.02, h + 0.008, 0.014, 'red')
        for t in (0.2, 0.55, 0.86):
            box(x + w * t, y + d - 0.02, 0.026, 0.075, 0.018, 'limeplain', z=h + 0.03, bevel=0.004)


def palm_small(x, y, h=0.86, spread=0.34, seed=0):
    with fragile():
        palm(x, y, h, spread, fronds=34, seed=seed, r=0.026, skirt=0.15)


def clipped(points, h=0.36, r=0.09, seed=0):
    """Small fruit trees of one kind in a straight row, kept to one height, each in its earth ring."""
    for i, (x, y) in enumerate(points):
        with stage.paving():
            lathe(x, y, [(0.055, 0), (0.058, 0.014), (0.045, 0.018), (0.038, 0.004)], 'silt', n=16)
        with fragile():
            tree(x, y, h, r, 'persea', seed=seed + i)


def fig(x, y, h=0.66, r=0.24, seed=0):
    with fragile():
        tree(x, y, h, r, 'sycamore', seed=seed)


def trellis(x, y, w, d, h=0.36):
    """Vines on a trellis carried by slim papyrus posts."""
    for px in (x, x + w):
        for py in (y, y + d):
            column(px, py, h, 0.013, 'papyrus', 'limeplain', capital='green')
    with fragile():
        c = rng(f'vine{x}{y}')
        n = max(3, round(w / 0.09))
        for i in range(n + 1):
            px = x + w * i / n
            rod((px, y - 0.03, h + 0.005), (px, y + d + 0.03, h + 0.005), 0.006, 'twig', n=6)
            climber([(px + c.uniform(-.03, .03), y + d * t + c.uniform(-.02, .02), h + 0.02 + c.uniform(0, 0.02)) for t in (0, 0.25, 0.5, 0.75, 1)], 'fig', 0.05, seed=i)
        for py in (y, y + d):
            rod((x - 0.03, py, h), (x + w + 0.03, py, h), 0.008, 'twig', n=6)


def well(x, y, r=0.085):
    """A well mouth with a coping of mud and stone."""
    lathe(x, y, [(r * 1.4, 0), (r * 1.35, 0.05), (r * 1.2, 0.07), (r * 0.95, 0.068), (r * 0.9, 0.03)], 'limerough', n=22)
    lathe(x, y, [(r * 0.93, 0), (r * 0.9, 0.002)], 'dark', z=0.0335, n=20)
    with item():
        jar(x + r * 1.9, y + 0.02, 1.0, 'potpale')


def villa(v):
    if v == 0:
        # house at the back on the left, the garden before it, bins and yard on the right
        gate(1.46, 1.88)
        wavy(0.08, 0.1, 1.92, 0.1, 0.46)
        wavy(0.08, 0.12, 0.08, 1.88)
        wavy(1.92, 0.12, 1.92, 1.88)
        wavy(0.1, 1.88, 1.42, 1.88, 0.38)
        wavy(1.76, 1.88, 1.9, 1.88, 0.38)
        wing(0.14, 0.16, 1.08, 0.72, 0.52, windows=((0.12, 0.4), (0.9, 0.4)), door=('s', 0.2, 0.18, 0.4, 'fine'))
        wing(0.42, 0.38, 0.56, 0.36, 0.17, z=0.5, windows=((0.1, 0.085), (0.245, 0.085), (0.39, 0.085)), lines=False)
        wing(0.14, 0.16, 0.8, 0.3, 0.38, z=0.5, windows=((0.08, 0.25), (0.6, 0.25)))
        hood(0.22, 0.2, 0.16, 0.18, 0.13, 0.885)
        hood(0.62, 0.22, 0.14, 0.16, 0.115, 0.885)
        garden_porch(0.52, 0.89, 0.66, 0.22)
        pool(0.42, 1.24, 0.56, 0.26, 'limeplain', 'pond')
        clipped([(0.24, 1.2), (0.24, 1.44)], 0.3, 0.08, seed=1)
        clipped([(0.72, 1.7), (0.95, 1.7), (1.17, 1.69)], 0.3, 0.08, seed=5)
        fig(0.36, 1.7, 0.48, 0.17, 2)
        palm_small(1.16, 1.24, 0.84, 0.3, 3)
        yardwall(1.3, 1.22, 1.3, 1.84, 0.22, 0.055, 'marl')
        for i, (x, r) in enumerate(((1.4, 0.115), (1.63, 0.12), (1.82, 0.075))):
            bin_(x, 0.3 + 0.02 * i, r, 0.34 - 0.03 * i, 'plasterwarm')
        shed(1.6, 0.66, 0.26, 0.36, 0.34, 0.03, 'reed', posts=(2, 2))
        well(1.5, 1.24, 0.075)
        with item():
            roof_jars(0.522, [(1.04, 0.3), (1.12, 0.34)], 'potpale')
        mat(1.06, 0.6, 0.2, 0.32, 0.545, 4)
        with working():
            person(1.4, 1.72, 'stool', 'e', who='elder')
            person(0.85, 1.0, 'stool', 's', wear='long', hair='wig', who='noble')
            person(1.08, 1.56, 'yoke', 'w', wear='loin')
            person(0.7, 1.58, 'carry', 'n', holds='tray', woman=True)
            donkey(1.74, 0.94, -1)
    elif v == 1:
        # garden down the whole west side with a long pool, the house east of it, the gate in the east wall
        gate(1.92, 1.42, side='e')
        wavy(0.08, 0.1, 1.92, 0.1, 0.46)
        wavy(0.08, 0.12, 0.08, 1.88)
        wavy(1.92, 0.12, 1.92, 1.37)
        wavy(1.92, 1.71, 1.92, 1.88)
        wavy(0.1, 1.88, 1.9, 1.88, 0.38)
        wing(0.92, 0.3, 0.94, 0.88, 0.52, windows=((0.1, 0.4), (0.24, 0.4)), door=('s', 0.66, 0.18, 0.4, 'fine'))
        wing(1.12, 0.56, 0.52, 0.42, 0.17, z=0.5, windows=((0.08, 0.085), (0.22, 0.085), (0.36, 0.085)), lines=False)
        wing(1.3, 0.3, 0.56, 0.48, 0.37, z=0.5, windows=((0.12, 0.25), (0.36, 0.25)))
        wing(0.92, 0.3, 0.42, 0.3, 0.37, z=0.5, windows=((0.16, 0.25),))
        hood(1.46, 0.4, 0.18, 0.2, 0.14, 0.875)
        for i, (x, r) in enumerate(((0.24, 0.105), (0.47, 0.115), (0.71, 0.1))):
            bin_(x, 0.29, r, 0.33 - 0.02 * (i % 2), 'plasterwarm')
        yardwall(0.12, 0.5, 0.62, 0.5, 0.2, 0.05, 'marl')
        pool(0.34, 0.78, 0.26, 0.52, 'limeplain', 'pond')
        palm_small(0.2, 0.78, 0.84, 0.33, 1)
        palm_small(0.76, 1.44, 0.72, 0.3, 4)
        clipped([(0.2, 1.08), (0.2, 1.34)], 0.3, 0.08, seed=3)
        clipped([(0.76, 0.74), (0.76, 0.96), (0.76, 1.18)], 0.3, 0.08, seed=9)
        trellis(0.3, 1.46, 0.34, 0.24)
        well(1.12, 1.5, 0.08)
        bread_oven(1.32, 1.74, 0.07)
        mat(1.04, 0.92, 0.18, 0.3, 0.545, -3)
        with working():
            person(1.76, 1.32, 'stool', 's', who='elder')
            person(0.66, 1.34, 'yoke', 'n', wear='loin')
            person(1.4, 1.42, 'carry', 'w', holds='jar', woman=True)
            person(1.2, 1.62, 'bake', 'e', woman=True)
    elif v == 2:
        # the house in the middle of the back wall, a T-shaped pool and a trellis before it, the gate in the west wall
        gate(0.08, 1.4, side='w')
        wavy(0.1, 0.1, 1.9, 0.1, 0.46)
        wavy(0.08, 0.12, 0.08, 1.35)
        wavy(0.08, 1.69, 0.08, 1.88)
        wavy(1.92, 0.12, 1.92, 1.88)
        wavy(0.1, 1.88, 1.9, 1.88, 0.38)
        wing(0.5, 0.15, 1.02, 0.74, 0.52, windows=((0.1, 0.4), (0.26, 0.4)), door=('s', 0.76, 0.18, 0.4, 'fine'))
        wing(0.74, 0.4, 0.5, 0.36, 0.17, z=0.5, windows=((0.07, 0.085), (0.215, 0.085), (0.36, 0.085)), lines=False)
        wing(1.12, 0.15, 0.4, 0.58, 0.38, z=0.5, windows=((0.16, 0.25),))
        wing(0.5, 0.15, 0.66, 0.28, 0.38, z=0.5, windows=((0.1, 0.25), (0.3, 0.25)))
        hood(1.23, 0.24, 0.16, 0.18, 0.13, 0.885)
        hood(0.64, 0.19, 0.14, 0.16, 0.115, 0.885)
        garden_porch(0.56, 0.9, 0.62, 0.2, n=4)
        pool(0.78, 1.42, 0.62, 0.2, 'limeplain', 'pond')
        pool(0.98, 1.2, 0.22, 0.2, 'limeplain', 'pond')
        with stage.paving():
            box(0.98, 1.36, 0.22, 0.09, 0.013, 'pond', z=0.024, bevel=0)
        for i, (x, r) in enumerate(((0.21, 0.1), (0.4, 0.085))):
            bin_(x, 0.3, r, 0.33, 'plasterwarm')
        well(0.28, 0.98, 0.08)
        yardwall(1.6, 0.96, 1.88, 0.96, 0.24, 0.055, 'marl')
        shed(1.63, 0.34, 0.22, 0.4, 0.36, 0.03, 'matold', posts=(2, 2))
        palm_small(1.74, 1.2, 0.86, 0.32, 2)
        palm_small(0.4, 1.74, 0.7, 0.28, 6)
        fig(1.62, 1.6, 0.56, 0.2, 4)
        clipped([(0.86, 1.72), (1.06, 1.72), (1.26, 1.72)], 0.32, 0.085, seed=2)
        trellis(0.5, 1.2, 0.3, 0.2, 0.33)
        mat(0.62, 0.62, 0.18, 0.28, 0.545, 5)
        with working():
            person(0.24, 1.34, 'stool', 'w', who='elder')
            person(0.87, 1.0, 'stool', 's', wear='long', hair='wig', who='noble')
            person(1.46, 1.4, 'yoke', 'w', wear='loin')
            person(0.42, 1.52, 'carry', 'e', holds='jar', woman=True)
            ox(1.72, 0.84, -1, coat='red', long_horns=False)
    else:
        # the house stands forward on the west behind an outer yard; servants' rooms and bins behind, the garden east
        gate(0.3, 1.9)
        wavy(0.08, 0.1, 1.92, 0.1, 0.46)
        wavy(0.08, 0.12, 0.08, 1.88)
        wavy(1.92, 0.12, 1.92, 1.88)
        wavy(0.1, 1.9, 0.25, 1.9, 0.4)
        wavy(0.6, 1.9, 1.9, 1.9, 0.38)
        room(0.12, 0.14, 0.94, 0.36, 0.42, 'marl', roof='mudroof', **NEAT)
        wing(0.14, 0.62, 0.94, 0.78, 0.52, windows=((0.42, 0.4), (0.58, 0.4), (0.74, 0.4)), door=('s', 0.12, 0.18, 0.4, 'fine'))
        wing(0.36, 0.82, 0.5, 0.4, 0.17, z=0.5, windows=((0.07, 0.085), (0.215, 0.085), (0.36, 0.085)), lines=False)
        wing(0.14, 0.62, 0.36, 0.52, 0.37, z=0.5, windows=((0.14, 0.25),))
        wing(0.46, 0.62, 0.62, 0.28, 0.37, z=0.5, windows=((0.12, 0.25), (0.38, 0.25)))
        hood(0.23, 0.74, 0.16, 0.18, 0.13, 0.875)
        for i, (x, r) in enumerate(((1.24, 0.1), (1.46, 0.11), (1.69, 0.105))):
            bin_(x, 0.3, r, 0.32 + 0.02 * (i % 2), 'plasterwarm')
        yardwall(1.12, 0.52, 1.66, 0.52, 0.2, 0.05, 'marl')
        yardwall(1.14, 1.62, 1.14, 1.86, 0.24, 0.055, 'marl')
        pool(1.36, 0.92, 0.3, 0.42, 'limeplain', 'pond')
        fig(1.36, 1.66, 0.5, 0.19, 3)
        palm_small(1.76, 0.8, 0.82, 0.32, 5)
        clipped([(1.8, 1.08), (1.8, 1.32), (1.8, 1.56)], 0.32, 0.085, seed=4)
        clipped([(1.22, 0.82), (1.22, 1.06), (1.22, 1.3)], 0.32, 0.075, seed=8)
        well(0.92, 1.66, 0.08)
        mat(0.96, 1.16, 0.16, 0.3, 0.545, -4)
        with working():
            person(0.24, 1.76, 'stool', 'e', who='elder')
            person(1.52, 1.56, 'yoke', 'n', wear='loin')
            person(0.7, 1.7, 'carry', 'w', holds='jar', woman=True)
            person(1.46, 1.42, 'stool', 'n', wear='long', hair='wig', who='noble')


@model('house', 2, 2, variants=4, levels=(1, 2, 3, 4, 5))
def house():
    _own()
    v, lv = variant(), level()
    with mirrored((lv, v) == (2, 3)):
        (huts, small_house, yard_house, court_house, villa)[lv - 1](v)


