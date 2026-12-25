# SPDX-License-Identifier: GPL-3.0-or-later
"""One smooth skin over a set of bones: bodies of people and beasts, trunks, statues.

Every bone is a rounded cone between two points. The skin is the surface at which a softened union of all
of them ends (a field of distances, cut at nought by the method of "surface nets"), so that a shoulder
flows into a chest instead of showing where two balls meet.
"""
import bpy
import numpy as np

from . import stage
from .materials import M


def _cone(p, a, b, r1, r2, flat):
    """Distance from the points p to a bone from a to b. `flat` presses it thinner along one axis: (axis, amount)."""
    if flat is not None:
        axis, amount = flat
        axis = np.asarray(axis, float)
        axis = axis / np.linalg.norm(axis)
        mid = (a + b) / 2
        k = ((p - mid) @ axis)[..., None] * axis
        p = p + k * (1 / amount - 1)
    d = b - a
    length = float(d @ d)
    t = np.clip(((p - a) @ d) / length, 0, 1) if length > 1e-12 else np.zeros(p.shape[:-1])
    near = a + t[..., None] * d
    return np.linalg.norm(p - near, axis=-1) - (r1 + (r2 - r1) * t)


def skin(bones, m, cell=0.006, soft=0.012, cuts=(), smooth=True, name='body'):
    """Adds one body. bones: [(a, b, radius at a, radius at b) or the same with `flat` as a fifth], in tiles.

    cell   size of the net's meshes; soft  how far neighbouring bones melt into each other
    cuts   [(point, direction), ...] flat cuts: what lies beyond the point in that direction is taken away
    """
    if not stage.wanted() or not bones:
        return None
    ends = np.array([[*b[0], *b[1]] for b in bones], float)
    r = max(max(b[2], b[3]) for b in bones) + soft + 2 * cell
    lo = np.minimum(ends[:, :3].min(0), ends[:, 3:].min(0)) - r
    hi = np.maximum(ends[:, :3].max(0), ends[:, 3:].max(0)) + r
    n = np.maximum(4, np.ceil((hi - lo) / cell).astype(int) + 1)
    axes = [lo[k] + np.arange(n[k]) * cell for k in range(3)]
    total = np.full(tuple(n), 1e3)
    for bone in bones:
        a, b, r1, r2 = np.asarray(bone[0], float), np.asarray(bone[1], float), bone[2], bone[3]
        flat = bone[4] if len(bone) > 4 else None
        reach = max(r1, r2) + soft * 1.5 + 2 * cell
        i0 = [max(0, int((min(a[k], b[k]) - reach - lo[k]) / cell)) for k in range(3)]
        i1 = [min(int(n[k]), int((max(a[k], b[k]) + reach - lo[k]) / cell) + 2) for k in range(3)]
        box = tuple(slice(i0[k], i1[k]) for k in range(3))
        p = np.stack(np.meshgrid(*(axes[k][box[k]] for k in range(3)), indexing='ij'), axis=-1)
        d = _cone(p, a, b, r1, r2, flat)
        old = total[box]
        h = np.clip(0.5 + 0.5 * (old - d) / soft, 0, 1)
        total[box] = old * (1 - h) + d * h - soft * h * (1 - h)
    if cuts:
        p = np.stack(np.meshgrid(*axes, indexing='ij'), axis=-1)
        for point, way in cuts:
            way = np.asarray(way, float)
            total = np.maximum(total, (p - np.asarray(point, float)) @ (way / np.linalg.norm(way)))
    return _net(total, lo, cell, m, smooth, name)


CORNERS = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (0, 0, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1)]
EDGES = [(0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)]


def _net(f, lo, cell, m, smooth, name):
    def corner(k):
        x, y, z = CORNERS[k]
        return f[x:f.shape[0] - 1 + x, y:f.shape[1] - 1 + y, z:f.shape[2] - 1 + z]

    values = [corner(k) for k in range(8)]
    count = sum((v < 0).astype(np.int8) for v in values)
    live = (count > 0) & (count < 8)
    where = np.argwhere(live)
    if not len(where):
        return None
    number = np.full(live.shape, -1, np.int64)
    number[live] = np.arange(len(where))
    v = [a[live] for a in values]
    place, hits = np.zeros((len(where), 3)), np.zeros(len(where))
    for a, b in EDGES:
        cross = (v[a] < 0) != (v[b] < 0)
        t = np.where(cross, v[a] / np.where(cross, v[a] - v[b], 1), 0)
        ca, cb = np.array(CORNERS[a], float), np.array(CORNERS[b], float)
        place += cross[:, None] * (ca + t[:, None] * (cb - ca))
        hits += cross
    points = lo + (where + place / hits[:, None]) * cell
    faces = []
    neg = f < 0
    for axis in range(3):
        u, w = [k for k in range(3) if k != axis]
        first, second = [slice(None)] * 3, [slice(None)] * 3
        first[axis], second[axis] = slice(0, -1), slice(1, None)
        change = neg[tuple(first)] != neg[tuple(second)]
        at = np.argwhere(change)
        at = at[(at[:, u] > 0) & (at[:, w] > 0) & (at[:, u] < f.shape[u] - 1) & (at[:, w] < f.shape[w] - 1)]
        if not len(at):
            continue
        ring = []
        for du, dw in ((1, 1), (0, 1), (0, 0), (1, 0)):
            c = at.copy()
            c[:, u] -= du
            c[:, w] -= dw
            ring.append(number[c[:, 0], c[:, 1], c[:, 2]])
        quad = np.stack(ring, axis=1)
        flip = neg[at[:, 0], at[:, 1], at[:, 2]] == (axis == 1)
        quad[flip] = quad[flip][:, ::-1]
        faces.append(quad)
    return cloud(points, np.concatenate(faces), m, smooth, name)


def cloud(points, faces, m, smooth=False, name='mesh'):
    """An object from arrays of points in tiles (x east, y south, z up) and of faces, all of one size."""
    if not stage.wanted():
        return None
    points = np.asarray(points, float) * (1, -1, 1)
    if stage.now.flip is not None:
        points[:, 0] = stage.now.flip - points[:, 0]
    return raw(points, faces, m, smooth, name)


def raw(points, faces, m, smooth=False, name='mesh'):
    """An object straight from arrays: points (n, 3) in Blender's coordinates (y north), faces (k, 3 or 4)."""
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(points))
    me.vertices.foreach_set('co', np.asarray(points, np.float32).ravel())
    size = faces.shape[1]
    me.loops.add(faces.size)
    me.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set('loop_start', np.arange(0, faces.size, size, dtype=np.int32))
    if smooth:
        me.polygons.foreach_set('use_smooth', np.ones(len(faces), bool))
    me.materials.append(M(m) if isinstance(m, str) else m)
    me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    stage.register(o)
    return o
