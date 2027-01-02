# SPDX-License-Identifier: GPL-3.0-or-later
"""Plain solids. Every function adds one object to the scene and returns it."""
import math

import bmesh
import bpy
from mathutils import Vector

from . import stage
from .materials import M


def _material(m):
    return M(m) if isinstance(m, str) else m


def mesh(verts, faces, m, bevel=0.0, segments=2, smooth=False, name='part'):
    """A solid from corner points (game coordinates) and faces (lists of point numbers)."""
    if not stage.wanted():
        return None
    me = bpy.data.meshes.new(name)
    if stage.now.flip is not None:
        verts = [(stage.now.flip - x, y, z) for x, y, z in verts]
    me.from_pydata([(x, -y, z) for x, y, z in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(_material(m))
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if bevel > 0:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = segments
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(40)
    stage.register(o)
    return o


BOX_FACES = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def box(x, y, w, d, h, m, z=0.0, lean=0.0, bevel=0.01, turn=0.0, tilt=0.0):
    """A block with its north-west corner at (x, y): w east, d south, h up from z.

    `lean` draws the top in on every side (battered walls). `turn` turns it about its own upright
    middle and `tilt` leans it over towards the east, both in degrees.
    """
    a = lean
    pts = [(x, y, z), (x + w, y, z), (x + w, y + d, z), (x, y + d, z),
           (x + a, y + a, z + h), (x + w - a, y + a, z + h), (x + w - a, y + d - a, z + h), (x + a, y + d - a, z + h)]
    if turn or tilt:
        cx, cy = x + w / 2, y + d / 2
        t, s = math.radians(turn), math.radians(tilt)
        out = []
        for px, py, pz in pts:
            dx, dy, dz = px - cx, py - cy, pz - z
            dx, dz = dx * math.cos(s) + dz * math.sin(s), dz * math.cos(s) - dx * math.sin(s)
            dx, dy = dx * math.cos(t) - dy * math.sin(t), dx * math.sin(t) + dy * math.cos(t)
            out.append((cx + dx, cy + dy, z + dz))
        pts = out
    return mesh(pts, BOX_FACES, m, min(bevel, w * 0.3, d * 0.3, max(h, 0.004) * 0.3))


def prism(points, h, m, z=0.0, lean=0.0, bevel=0.01):
    """An upright solid over a ground outline [(x, y), ...]; `lean` draws the top in to the middle."""
    n = len(points)
    cx = sum(p[0] for p in points) / n
    cy = sum(p[1] for p in points) / n
    v = [(x, y, z) for x, y in points]
    for x, y in points:
        r = math.hypot(x - cx, y - cy) or 1
        k = max(0.0, 1 - lean / r)
        v.append((cx + (x - cx) * k, cy + (y - cy) * k, z + h))
    f = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return mesh(v, f, m, bevel)


def lathe(x, y, profile, m, z=0.0, n=20, smooth=True, squash=1.0, turn=0.0):
    """A turned shape: profile [(radius, height), ...] from the bottom up. `squash` narrows it north to south."""
    v, f = [], []
    a0 = math.radians(turn)
    for r, h in profile:
        for k in range(n):
            t = a0 + 2 * math.pi * k / n
            v.append((x + r * math.cos(t), y + r * math.sin(t) * squash, z + h))
    for i in range(len(profile) - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            f.append((a, b, b + n, a + n))
    f.append(tuple(range(n)))
    f.append(tuple(range((len(profile) - 1) * n, len(profile) * n)))
    return mesh(v, f, m, smooth=smooth)


def cylinder(x, y, r, h, m, z=0.0, n=20, top=None):
    """An upright drum; `top` gives another radius for its upper end."""
    r2 = r if top is None else top
    b = min(0.008, r * 0.2, h * 0.2)
    return lathe(x, y, [(r - b, 0), (r, b), (r2, h - b), (r2 - b, h)], m, z, n)


def rod(p, q, r, m, r2=None, n=8):
    """A round bar from point p to point q, both (x, y, z); `r2` is its radius at q."""
    if not stage.wanted():
        return None
    a, b = Vector(p), Vector(q)
    d = b - a
    if d.length < 1e-6:
        return None
    d.normalize()
    u = d.orthogonal().normalized()
    w = d.cross(u)
    v = []
    for c, rr in ((a, r), (b, r if r2 is None else r2)):
        for k in range(n):
            t = 2 * math.pi * k / n
            v.append(tuple(c + u * rr * math.cos(t) + w * rr * math.sin(t)))
    f = [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    f += [tuple(range(n)), tuple(range(n, 2 * n))]
    return mesh(v, f, m, smooth=True, name='rod')


def tube(points, r, m, n=6, ends=1.0):
    """A bent round bar through the points (ropes, horns, trunks). `r` is one radius or a list;
    `ends` below 1 thins it towards the last point."""
    if not stage.wanted():
        return None
    pts = [Vector(p) for p in points]
    v, f = [], []
    up = Vector((0.13, 0.21, 0.97))
    count = len(pts)
    for i, p in enumerate(pts):
        d = (pts[min(count - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        u = d.cross(up)
        if u.length < 1e-3:
            u = d.orthogonal()
        u.normalize()
        w = d.cross(u)
        rr = r[i] if isinstance(r, (list, tuple)) else r * (1 + (ends - 1) * i / max(1, count - 1))
        for k in range(n):
            t = 2 * math.pi * k / n
            v.append(tuple(p + u * rr * math.cos(t) + w * rr * math.sin(t)))
    for i in range(count - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            f.append((a, b, b + n, a + n))
    f.append(tuple(range(n)))
    f.append(tuple(range((count - 1) * n, count * n)))
    return mesh(v, f, m, smooth=True, name='tube')


def ball(x, y, z, r, m, rx=None, ry=None, rz=None, n=16, rough=0.0, seed=0):
    """A ball, or an egg when rx, ry, rz are given. `rough` pushes its surface in and out (mounds, bushes)."""
    if not stage.wanted():
        return None
    ax, ay, az = rx or r, ry or r, rz or r
    rows = max(6, n // 2)
    noise = stage.scatter(seed * 97 + int(x * 1000) + int(y * 7000))
    v, f = [(x, y, z - az)], []
    for i in range(1, rows):
        t = math.pi * i / rows
        for k in range(n):
            p = 2 * math.pi * k / n
            q = 1 + (noise.random() - 0.5) * 2 * rough
            v.append((x + ax * q * math.sin(t) * math.cos(p), y + ay * q * math.sin(t) * math.sin(p), z - az * q * math.cos(t)))
    v.append((x, y, z + az))
    for k in range(n):
        f.append((0, 1 + (k + 1) % n, 1 + k))
        f.append((len(v) - 1, 1 + (rows - 2) * n + k, 1 + (rows - 2) * n + (k + 1) % n))
    for i in range(rows - 2):
        for k in range(n):
            a, b = 1 + i * n + k, 1 + i * n + (k + 1) % n
            f.append((a, b, b + n, a + n))
    return mesh(v, f, m, smooth=True, name='ball')


def heap(x, y, r, h, m, z=0.0, rough=0.08, seed=1, squash=1.0, n=22):
    """A loose pile (grain, clay, sand, rubble) spreading to radius r."""
    if not stage.wanted():
        return None
    noise = stage.scatter(seed * 131 + int(x * 900) + int(y * 5000))
    rings = 7
    v, f = [], []
    for i in range(rings):
        t = i / rings
        for k in range(n):
            a = 2 * math.pi * k / n
            q = 1 + (noise.random() - 0.5) * 2 * rough
            rr = r * (1 - t) * q
            v.append((x + rr * math.cos(a), y + rr * math.sin(a) * squash, z + h * (1 - (1 - t) ** 1.7) * (1 + (q - 1) * 0.5)))
    v.append((x, y, z + h))
    for i in range(rings - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            f.append((a, b, b + n, a + n))
    last = (rings - 1) * n
    for k in range(n):
        f.append((last + k, last + (k + 1) % n, len(v) - 1))
    f.append(tuple(range(n)))
    return mesh(v, f, m, smooth=True, name='heap')


def sheet(points, m, thick=0.004, grid=8, sag=0.0, ripple=0.0, waves=5):
    """Cloth or matting stretched between four corners given in order round the edge, sagging by `sag`."""
    if not stage.wanted():
        return None
    a, b, c, d = (Vector(p) for p in points)
    v, f = [], []
    for side in (0, 1):
        for j in range(grid + 1):
            for i in range(grid + 1):
                u, w = i / grid, j / grid
                p = a * (1 - u) * (1 - w) + b * u * (1 - w) + c * u * w + d * (1 - u) * w
                dip = sag * 16 * u * (1 - u) * w * (1 - w) + ripple * math.sin(u * math.pi * 2 * waves)
                v.append((p.x, p.y, p.z - dip - side * thick))
    n = grid + 1
    for side in (0, 1):
        o = side * n * n
        for j in range(grid):
            for i in range(grid):
                k = o + j * n + i
                f.append((k, k + 1, k + n + 1, k + n))
    rim = [i for i in range(grid)] + [grid + n * j for j in range(grid)] + [n * n - 1 - i for i in range(grid)] + [n * (grid - j) for j in range(grid)]
    for i, k in enumerate(rim):
        q = rim[(i + 1) % len(rim)]
        f.append((k, q, q + n * n, k + n * n))
    return mesh(v, f, m, smooth=True, name='sheet')


def terrain(x, y, w, d, height, tones, which=None, cell=0.02, pit=False, name='terrain', soft=False):
    """Shaped ground over a rectangle: `height(X, Y)` gives the height of every point (arrays in, array out).

    tones   one material, or several with `which(X, Y, Z)`: the number of the tone at each point
    pit     it goes below the ground: call `dig` with the outline of the hole, a little inside the line at which
            this surface sinks under z = 0 again. Without it, whatever lies at 0 or below is left out.
    soft    the tones run out over each other along a broken line; without it each face has one tone, which shows
            as steps where two tones differ much. Those later in the list lie on top.
    """
    if not stage.wanted():
        return None
    import numpy as np
    nx, ny = max(2, round(w / cell)) + 1, max(2, round(d / cell)) + 1
    gx, gy = np.meshgrid(np.linspace(x, x + w, nx), np.linspace(y, y + d, ny))
    gz = np.asarray(height(gx, gy), float) * np.ones_like(gx)
    k = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
    faces = np.stack([k, k + nx, k + nx + 1, k + 1], axis=1)
    points = np.stack([gx, gy, gz], axis=-1).reshape(-1, 3)
    if not pit:
        faces = faces[points[faces, 2].max(axis=1) > 0]
        points[:, 2] = np.maximum(points[:, 2], 0.0015)     # never level with the ground itself: the two would show in turns
    tones = list(tones) if isinstance(tones, (list, tuple)) else [tones]
    from .flesh import cloud
    if stage.now.flip is not None:
        faces = faces[:, ::-1]
    if soft and which is not None:
        from .materials import M, faded
        kind = np.clip(np.asarray(which(*points.T)), 0, len(tones) - 1).reshape(gx.shape)
        o = cloud(points, faces, tones[0], smooth=True, name=name)
        for t in range(1, len(tones)):
            share = (kind >= t).astype(float)
            for _ in range(2):              # what lies beside it counts too: the line gets a width of its own
                wide = np.pad(share, 1, mode='edge')
                share = (wide[1:-1, 1:-1] * 2 + wide[:-2, 1:-1] + wide[2:, 1:-1] + wide[1:-1, :-2] + wide[1:-1, 2:]) / 6
            share = share.ravel()
            part = faces[share[faces].max(axis=1) > 0.04]
            if not len(part):
                continue
            used, back = np.unique(part, return_inverse=True)
            over = cloud(points[used] + (0, 0, 0.0005 * t), back.reshape(part.shape), faded(M(tones[t]) if isinstance(tones[t], str) else tones[t]), smooth=True, name=name)
            over.data.attributes.new('share', 'FLOAT', 'POINT').data.foreach_set('value', share[used].astype(np.float32))
        return o
    o = cloud(points, faces, tones[0], smooth=True, name=name)
    if which is not None:
        for t in tones[1:]:
            o.data.materials.append(_material(t))
        mid = points[faces].mean(axis=1)
        o.data.polygons.foreach_set('material_index', np.clip(np.asarray(which(*mid.T)), 0, len(tones) - 1).astype(np.int32))
    return o
