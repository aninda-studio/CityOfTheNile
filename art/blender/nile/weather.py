# SPDX-License-Identifier: GPL-3.0-or-later
"""What hands, feet, wind and rain do to a building. Run once on the finished model.

Nothing in a town of mud brick is straight: walls lean and swell, edges are rounded, floors sag. `bend`
cuts long flat faces into small ones and moves every point a little, by a field that depends only on the
place in space, so that a door, a beam and the wall they sit in all move together and no gap opens.
`skirts` adds the low slope of washed-down mud that lies along the foot of every mud wall.
"""
import math

import bmesh
import bpy
import numpy as np

from . import stage

LONGEST = 0.13          # longest edge left before bending, in tiles


def _lattice(ix, iy, iz, salt):
    """A fixed number between -1 and 1 for every corner of a grid."""
    n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + salt * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n = (n ^ (n >> 16)) & 0xFFFFFF
    return n / 0x7FFFFF - 1.0


def field(p, wave, salt):
    """Smooth chance over space: p is an array of points (n, 3), `wave` the size of a swell in tiles."""
    q = p / wave
    base = np.floor(q)
    f = q - base
    f = f * f * (3 - 2 * f)
    b = base.astype(np.int64)
    out = np.zeros(len(p))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out += w * _lattice(b[:, 0] + dx, b[:, 1] + dy, b[:, 2] + dz, salt)
    return out


def bend(o, strength):
    """Moves every point of the finished model a little. strength 1 is mud brick, 0.25 good masonry."""
    if strength <= 0:
        return
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    for _ in range(7):
        long = [e for e in bm.edges if e.calc_length() > LONGEST]
        if not long or len(bm.faces) > 260000:
            break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bm.to_mesh(me)
    bm.free()
    n = len(me.vertices)
    p = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get('co', p)
    p = p.reshape(n, 3).astype(np.float64)
    m = stage.now.model or {}
    salt = sum(ord(c) for c in m.get('name', '')) * 7 + stage.now.variant * 31 + stage.now.level * 101
    move = np.zeros_like(p)
    for axis in range(3):
        move[:, axis] = 0.0165 * field(p, 0.55, salt + axis) + 0.0075 * field(p, 0.15, salt + axis + 10)
    height = np.clip(p[:, 2] / 0.16, 0, 1)
    move[:, 2] *= height * 0.9                      # the foot stays on the ground
    move[:, :2] *= (0.55 + 0.45 * height)[:, None]
    p += move * strength
    me.vertices.foreach_set('co', p.astype(np.float32).ravel())
    me.update()


def skirts():
    """Washed-down mud along the feet of mud walls: a low, uneven slope. Call before the parts are joined."""
    chance = stage.rng('skirt')
    for x, y, w, d, h, stone, drum in list(stage.now.feet):
        if stone or h < 0.12 or w < 0.12 or d < 0.12:
            continue
        ring = []
        if drum:
            steps = max(12, int(math.pi * w / 0.05))
            for i in range(steps):
                t = math.tau * i / steps
                nx, ny = math.cos(t), math.sin(t)
                ring.append((x + w / 2 * (1 + nx), y + d / 2 * (1 + ny), nx, ny))
        else:
            for (x0, y0, x1, y1, nx, ny) in ((x, y, x + w, y, 0, -1), (x + w, y, x + w, y + d, 1, 0), (x + w, y + d, x, y + d, 0, 1), (x, y + d, x, y, -1, 0)):
                steps = max(2, int(math.hypot(x1 - x0, y1 - y0) / 0.07))
                for i in range(steps):
                    t = i / steps
                    ring.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, nx, ny))
        verts, faces = [], []
        n = len(ring)
        for px, py, nx, ny in ring:
            out = chance.uniform(0.018, 0.052)
            up = chance.uniform(0.018, 0.046)
            verts.append((px - nx * 0.01, -(py - ny * 0.01), up))
            verts.append((px + nx * out * 0.45, -(py + ny * out * 0.45), up * 0.38))
            verts.append((px + nx * out, -(py + ny * out), 0.0))
        for i in range(n):
            a, b = i * 3, ((i + 1) % n) * 3
            faces += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1)]
        me = bpy.data.meshes.new('skirt')
        me.from_pydata(verts, [], faces)
        from .materials import M
        me.materials.append(M('mudfoot'))
        for f in me.polygons:
            f.use_smooth = True
        o = bpy.data.objects.new('skirt', me)
        bpy.context.collection.objects.link(o)
