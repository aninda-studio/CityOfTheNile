# SPDX-License-Identifier: GPL-3.0-or-later
"""Homes, ranks 1 to 5: hut, small house, house with a yard, house round a court, rich man's house with a garden.
Evidence: docs/research/visual/homes-food.md, the five parts on house. Four plans for each rank."""
import math

import bpy
import numpy as np

from nile import *
from nile import stage, states
from nile.props import _fire
from nile.weather import field

# ---------------------------------------------------------------- mud walls, laid by hand


def _own():
    """Tones the kit has no name for: greyer and browner mud, pale marl clay, old mats, twigs, dung, coarse pots."""
    custom('mudgrey', base='#97856b', shade='#7b6a53', light='#ae9b7e', kind='earth', bricks=(0.054, 0.0165, 0.0026, 0.42), bump=0.65)
    custom('mudbrown', base='#a18260', shade='#83684a', light='#b89b78', kind='earth', bricks=(0.068, 0.0195, 0.0026, 0.42), bump=0.65)
    custom('daub', base='#9c886a', shade='#7e6b50', light='#b3a081', kind='earth', bump=0.9)
    custom('marl', base='#cfbd99', shade='#b8a37c', light='#ddcfb0', kind='plaster', bump=0.3)
    custom('matold', base='#a4967a', shade='#86785d', light='#bcae90', bump=0.7, fibre='y')
    custom('twig', base='#7d6a50', shade='#5d4d39', light='#988467', bump=0.6)
    custom('straw', base='#cbb274', shade='#a98f52', light='#dfca94', bump=1.0)
    custom('dung', base='#6d583f', shade='#53422e', light='#857056', bump=1.0)
    custom('ash', base='#8d857a', shade='#5f574e', light='#b0a89c', bump=0.8)
    custom('potcoarse', base='#87523a', shade='#5f392a', light='#a3694c', bump=0.3, rough=0.6)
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


def _shell(pieces, h, thick, m, foot=0.03, flare=0.008, horns=0.02, z=0.0, inner=None, holes=()):
    """A mud wall round a room, broad at the foot, a little wider again at its rounded top, higher at the corners."""
    c = rng(f'shell{pieces[0][0][0]:.2f}{pieces[0][0][1]:.2f}{h:.2f}{z:.2f}')
    p1, p2 = c.uniform(0, 6), c.uniform(0, 6)
    prof = [(foot, 0), (foot * 0.6, 0.1), (foot * 0.25, 0.35), (0, 0.72), (flare * 0.6, 0.92), (flare, -0.022), (flare * 0.4 - 0.004, -0.006),
            (-thick * 0.5, 0.0), (-thick + 0.006, -0.006), (-thick, -0.022), (-thick, 0.5), (-thick, 0)]
    made = []
    for run in pieces:
        v, f = [], []
        for px, py, nx, ny, near in run:
            top = h + horns * near + 0.007 * math.sin(px * 7 + p1) + 0.006 * math.sin(py * 9 + p2) - 0.004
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
         poles='s', bulge=0.014, logs=True, mass=True):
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
    _shell(_corners(x, y, w, d, r), h + rim, thick, m, foot, flare, horns, z, (x + thick, y + thick, x + w - thick, y + d - thick), holes)
    if mass:
        stage.mass(x, y, w, d, z + h + rim)
    with core():
        if roof:
            _roof(x + thick * 0.6, y + thick * 0.6, w - thick * 1.2, d - thick * 1.2, z + h, roof, bulge)
        if z == 0:
            box(x + thick * 0.7, y + thick * 0.7, w - thick * 1.4, d - thick * 1.4, 0.006, 'muddark', bevel=0)
        if door:                # nothing but the dark is seen through the door, even in the flood
            along, wide, far = door[1] - 0.03, door[2] + 0.06, thick + 0.09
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
    elif kind == 'plank':
        for t in (-0.024, wide - 0.004):
            a, b = at(t, -0.025, 0), at(t + 0.028, 0.02, 0)
            box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), high + 0.005, 'oxblood', bevel=0.004)
        a, b = at(-0.045, -0.025, 0), at(wide + 0.045, 0.024, 0)
        box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), 0.038, 'oxblood', z=high, bevel=0.006)
        a, b = at(-0.03, -0.03, 0), at(wide + 0.03, 0.065, 0)
        box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), 0.02, sill, bevel=0.008)
        if shut:
            n = 4
            for i in range(n):
                a, b = at(wide * i / n + 0.001, -0.02, 0), at(wide * (i + 1) / n - 0.002, 0.002, 0)
                box(min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1]), high, 'woodup', bevel=0.002)


def yardwall(x0, y0, x1, y1, h=0.26, thick=0.06, m='mud', posts=False, ends=True):
    """A yard wall from point to point with a rounded, sagging top. With `posts` it is a fence of posts and mats
    under a thin coat of mud: the tips of the posts and a few bare patches show."""
    c = rng(f'yard{x0:.2f}{y0:.2f}{x1:.2f}{y1:.2f}')
    length = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / length, (y1 - y0) / length
    n = max(2, round(length / 0.08))
    k = thick / 2
    prof = [(-k - 0.022, 0), (-k - 0.006, 0.25), (-k + 0.004, 0.8), (-k * 0.7, 0.96), (0, 1), (k * 0.7, 0.96), (k - 0.004, 0.8), (k + 0.006, 0.25), (k + 0.022, 0)]
    a, b = c.uniform(0, 6), c.uniform(0, 6)
    v = []
    for i in range(n + 1):
        s = length * i / n
        top = h * (1 + 0.05 * math.sin(s * 6 + a) + 0.04 * math.sin(s * 13 + b))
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
    lathe(x, y, [(r * 1.25, 0), (r * 1.2, 0.05), (r * 1.02, 0.105), (r * 0.8, 0.13), (r * 0.62, 0.128), (r * 0.6, 0.09)], 'daub', n=22)
    lathe(x, y, [(r * 0.62, 0), (r * 0.6, 0.002)], 'charcoal', z=0.085, n=16)
    with item():
        heap(x + 0.02, y + r * 1.5, r * 0.8, 0.016, 'ash', seed=4, squash=0.6)
    with working():
        ball(x, y, 0.09, r * 0.34, 'fire' if _fire() else 'red', rz=0.018, n=8, rough=0.3)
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


def _coat(p, out, rows, cols, share, m, salt, wave, thick=0.011, keep=None, bare=None):
    """A thin coat of mud over a surface given as rows of points with their outward directions, whole in places
    and gone in others. `keep`, `bare`: masks of points where it always holds, or never."""
    if not stage.wanted():
        return
    k = variant() * 17 + salt
    q = field(p, wave, k) + 0.45 * field(p, wave * 0.27, k + 1)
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
    _coat(p, np.array([[0, 0, 1.0]]), ny, nx, share, m, salt, wave, bare=None if inside is None else ~inside(p[:, 0], p[:, 1]))


# ---------------------------------------------------------------- rank 1: a hut of posts, twigs, reeds and clay

def hut(x, y, w, d, h, door=None, oval=False, bald=0.24, roof=0.6, over=0.05, slope=0.02, salt=0, m='daub', roofed='reed'):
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
        if not shut_out(px, py, 0.02):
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
            far = 0.13
            a = {'s': (x + at - 0.03, y + d - far, wide + 0.06, 0.01), 'n': (x + at - 0.03, y + far, wide + 0.06, 0.01), 'e': (x + w - far, y + at - 0.03, 0.01, wide + 0.06), 'w': (x + far, y + at - 0.03, 0.01, wide + 0.06)}[side]
            box(*a, high + 0.03, 'dark', bevel=0)
    with fragile():
        if oval:
            _round_roof(x + w / 2, y + d / 2, w / 2 + over, d / 2 + over, h + 0.028, 0.05, roofed)
            rx, ry = w / 2 + over * 0.6, d / 2 + over * 0.6
            cx, cy = x + w / 2, y + d / 2
            crust(cx - rx, cy - ry, 2 * rx, 2 * ry, lambda a, b: h + 0.05 + 0.05 * (1 - ((a - cx) / rx) ** 2), share=roof * 0.75, m=m, salt=salt,
                  inside=lambda a, b: ((a - cx) / rx) ** 2 + ((b - cy) / ry) ** 2 < 0.96)
        else:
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


def way(x, y):
    """The gap in a fence by which people come and go: the first one made is the main door."""
    stage.door(x, y)


def huts(v):
    if v == 0:
        # Tell el-Samara: a rectangle with a side room, a fenced porch before the door, long straight fences
        way(0.86, 1.62)
        hut(0.34, 0.42, 0.86, 0.6, 0.29, door=('s', 0.46, 0.16, 0.225), salt=1)
        hut(1.2, 0.5, 0.36, 0.42, 0.25, bald=0.4, roof=0.35, salt=2)
        fence([(0.12, 0.3), (1.72, 0.3)], h=0.24)
        fence([(0.13, 0.36), (0.13, 1.6)], h=0.24)
        fence([(0.56, 1.2), (0.56, 1.56)], h=0.2)
        firepit(1.16, 1.34, 0.095, 'potcoarse')
        pit(1.6, 1.24, 0.11, True)
        pit(1.72, 1.56, 0.095)
        with item():
            jars([(0.3, 1.2), (0.4, 1.26)], 'potcoarse', 1.0)
            bowl(1.34, 1.42, 0.035, 'potblack')
        mat(0.34, 1.52, 0.24, 0.3, 0, 4, 'matold')
        with working():
            person(0.98, 1.42, 'squat', 'e', woman=True)
            person(0.42, 1.5, 'grind', 'n', woman=True)
    elif v == 1:
        # Merimde: an oval hut and a small round one for stores, no two alike
        way(0.62, 1.2)
        hut(0.56, 0.36, 0.88, 0.68, 0.3, door=('w', 0.3, 0.15, 0.22), oval=True, bald=0.3, roof=0.55, salt=3)
        hut(1.46, 0.98, 0.4, 0.36, 0.235, oval=True, bald=0.12, roof=1.0, over=0.035, salt=4, m='mudplain')
        fence([(0.2, 0.22), (1.86, 0.22), (1.86, 0.84)], h=0.23)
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
        way(1.32, 1.66)
        hut(0.92, 0.36, 0.88, 0.76, 0.32, door=('s', 0.3, 0.17, 0.24), bald=0.2, roof=0.72, slope=0.035, salt=5)
        shed(1.02, 1.2, 0.62, 0.3, 0.27, 0.03, 'matold', posts=(3, 2))
        fence([(0.14, 0.5), (0.8, 0.5)], h=0.26)
        fence([(0.14, 0.5), (0.14, 1.42), (0.62, 1.42)], h=0.26)
        with item():
            heap(0.32, 0.72, 0.1, 0.05, 'straw', seed=2)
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
        way(0.18, 1.3)
        hut(1.12, 0.3, 0.6, 1.02, 0.28, door=('w', 0.58, 0.16, 0.225), bald=0.28, roof=0.42, salt=6)
        shed(0.4, 0.42, 0.5, 0.34, 0.26, 0.04, 'reed', posts=(3, 2))
        fence([(0.16, 0.3), (1.04, 0.3)], h=0.24)
        fence([(0.16, 0.34), (0.16, 1.12)], h=0.24)
        fence([(0.2, 1.62), (1.3, 1.62)], h=0.17)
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
        fence([(1.3, 0.34), (1.86, 0.34), (1.86, 1.2)], h=0.27)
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
            jars([(0.3, 0.42), (0.4, 0.38)], 'pot')
            heap(1.5, 0.62, 0.14, 0.05, 'straw', z=0.41, seed=4)
        shed(0.2, 1.24, 0.5, 0.34, 0.31, 0.04, 'reed', posts=(2, 2))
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
        fence([(0.13, 0.32), (0.13, 1.78), (0.44, 1.78)], h=0.26)
        fence([(0.84, 1.78), (1.86, 1.78), (1.86, 1.08)], h=0.26)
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
            heap(0.66, 0.42, 0.15, 0.06, 'straw', z=0.51, seed=4)
            jars([(1.24, 0.34), (1.18, 0.42), (1.26, 0.46)], 'pot')
        mat(1.0, 0.96, 0.28, 0.44, 0.535, -7)
        fence([(1.48, 0.5), (1.86, 0.5), (1.86, 1.72), (1.44, 1.72)], h=0.25)
        quern(0.62, 1.66, 5)
        faggot(1.12, 1.6, 0.34, 0.04, 0, 6)
        faggot(1.06, 1.68, 0.3, 0.036, 0, -8)
        firepit(1.66, 1.4, 0.075, 'potblack')
        sunk_jar(0.24, 1.3)
        with item():
            jar(0.4, 1.56, 1.1, 'potpale')
        with working():
            person(0.46, 1.7, 'grind', 'e', woman=True)
            goat(1.66, 0.78, -1)


@model('house', 2, 2, variants=4, levels=(1, 2, 3, 4, 5))
def house():
    _own()
    v, lv = variant(), level()
    (huts, small_house, small_house, small_house, small_house)[lv - 1](v)


