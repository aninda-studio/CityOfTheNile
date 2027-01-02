# SPDX-License-Identifier: GPL-3.0-or-later
"""The two looks a model gets for nothing: the building site and the damaged building."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from . import stage
from .parts import STONE, bricks, cut_stone, ladder, rubble, stakes
from .shapes import box, heap, lathe, rod

# The share of its full height a site has reached in each of its four pictures.
SITE_HEIGHT = (0.0, 0.24, 0.58, 0.92)


def _solids(tags=('solid', 'core')):
    out = []
    for tag in tags:
        for o in stage.now.objects.get(tag, []):
            try:
                o.name
                out.append(o)
            except ReferenceError:
                pass
    return out


def _cut(o, point, normal, keep_below=True, me=None):
    """Cuts an object with a plane, closes the cut and keeps the side the normal points away from."""
    me = me or bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new()
    bm.from_mesh(me)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=point, plane_no=normal, clear_outer=keep_below, clear_inner=not keep_below)
    edges = [e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    if edges:
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    empty = len(bm.verts) == 0
    bm.to_mesh(me)
    bm.free()
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    o.data = me
    if empty:
        bpy.data.objects.remove(o, do_unlink=True)
        return False
    return True


# How a round bin of brick draws in towards its top: share of its height, share of its radius.
DOME = ((0.0, 1.06), (0.05, 1.03), (0.16, 1.0), (0.38, 0.995), (0.58, 0.97), (0.755, 0.89), (0.885, 0.74), (0.962, 0.52), (1.0, 0.28))


def _drum(x, y, r, h, level):
    """A round bin of brick going up: one ring of bricks on the ground, and then a drum that is open at the top."""
    chance = stage.scatter(f'drum{x:.2f}{y:.2f}')
    if level < 0.03:
        n = round(math.tau * r / 0.086)
        for i in range(n):
            a = math.tau * (i + chance.uniform(-0.08, 0.08)) / n
            box(x + r * 0.94 * math.cos(a) - 0.037, y + r * 0.94 * math.sin(a) - 0.019, 0.074, 0.038, 0.024, 'mudplain', turn=math.degrees(a) + 90 + chance.uniform(-5, 5), bevel=0.005)
        return
    top = min(level * chance.uniform(0.92, 1.1), h * 0.95)

    def wide(t):
        for (t0, q0), (t1, q1) in zip(DOME, DOME[1:]):
            if t <= t1:
                return r * (q0 + (q1 - q0) * (t - t0) / (t1 - t0))
        return r * DOME[-1][1]
    outside = [(wide(t), h * t) for t, _ in DOME if h * t < top] + [(wide(top / h), top)]
    inside = [(max(0.01, q - 0.036), z) for q, z in outside[::-1]]
    lathe(x, y, outside + inside + [(0.003, 0.003)], 'mud', n=32)
    lathe(x, y, [(max(0.012, inside[-1][0] - 0.004), 0), (0.003, 0.001)], 'dark' if top > 0.12 else 'mudfoot', 0.004, n=24)
    n = round(math.tau * wide(top / h) / 0.086)         # the ring that is being laid
    for i in range(round(n * chance.uniform(0.3, 0.7))):
        a = math.tau * i / n + 1.1
        q = wide(top / h) - 0.018
        box(x + q * math.cos(a) - 0.037, y + q * math.sin(a) - 0.018, 0.074, 0.036, 0.024, 'mudplain', z=top - 0.002, turn=math.degrees(a) + 90, bevel=0.005)


def site(w, h, step):
    """Turns the finished solids into a building site at one of four steps and adds what lies about it."""
    chance = stage.scatter(f'site{w}{h}{step}')
    share = SITE_HEIGHT[step]
    masses = [m for m in stage.now.masses if m not in stage.now.drums]
    top = max((m[4] for m in masses), default=0.0)
    stone = any(m[5] for m in masses)
    solids = _solids(('solid',))
    if share <= 0:
        for o in solids:
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        dep = bpy.context.evaluated_depsgraph_get()
        shapes = [bpy.data.meshes.new_from_object(o.evaluated_get(dep)) for o in solids]
        for o, me in zip(solids, shapes):
            level = top * share + (-0.035 if o.get('opening') else chance.uniform(-0.03, 0.03))
            _cut(o, Vector((0, 0, max(0.03, level))), Vector((chance.uniform(-0.05, 0.05), chance.uniform(-0.05, 0.05), 1)).normalized(), me=me)
    with stage.only('site'):
        if step == 0:
            stakes(0.12, 0.12, w - 0.24, h - 0.24)
            for x, y, mw, md, _, _ in masses:   # the plan scratched on the ground
                for a in ((x, y, mw, 0.05), (x, y + md - 0.05, mw, 0.05), (x, y, 0.05, md), (x + mw - 0.05, y, 0.05, md)):
                    box(*a, 0.012, 'muddark', bevel=0)
        for x, y, mw, _, mh, _ in stage.now.drums:
            _drum(x + mw / 2, y + mw / 2, mw / 2, mh, top * share)
        if stage.now.model['site'] == 'own':    # no bricks, scaffolds or builders: the model says itself what lies about, in only('site')
            return
        bricks(w - 0.46, h - 0.24, nz=4 - min(step, 2))
        if step < 3:
            heap(w - 0.62, h - 0.2, 0.1, 0.07, 'clay', seed=3)
        if stone:
            cut_stone(0.14, h - 0.3, turn=6)
            if step < 3:
                cut_stone(0.38, h - 0.26, 0.17, 0.12, 0.1, turn=-9)
        if step >= 2 and masses:
            x, y, mw, md, mh, _ = max(masses, key=lambda m: m[2] * m[4])
            front = y + md + 0.06
            reach = mh * share
            n = max(2, round(mw / 0.45) + 1)
            for i in range(n):
                px = x + mw * i / (n - 1)
                rod((px, front, 0), (px + chance.uniform(-.01, .01), front, reach + 0.2), 0.014, 'woodup')
            for z in (reach * 0.5, reach * 0.96):
                rod((x - 0.05, front, z), (x + mw + 0.05, front, z), 0.011, 'wood')
                box(x + 0.02, front - 0.055, mw - 0.04, 0.05, 0.012, 'woodpale', z=z + 0.008, bevel=0.002)
            ladder(x + mw * 0.3, front + 0.14, reach * 0.98, lean=0.12)
        if stage.now.model['w'] * stage.now.model['h'] >= 4:
            from .people import person
            if step in (1, 2):
                person(w - 0.7, h - 0.12, 'carry', 'w', holds='bricks', wear='loin')
            if step == 1:
                person(0.45, h - 0.32, 'bend', 'n', wear='loin')


def hurt(w, h):
    """Breaks the finished building: the roof of its largest rooms fallen in, walls broken down along their bricks, cracks, and
    rubble at the foot. The flood's tide line is in the materials."""
    chance = stage.scatter(f"hurt{stage.now.model['name']}{stage.now.variant}")
    masses = sorted(stage.now.masses, key=lambda m: -m[2] * m[4])[:3]
    for k, mass in enumerate(masses):
        x, y, mw, md, mh, stone = mass
        if mw < 0.25 or mh < 0.12:
            continue
        side = 1 if (chance.random() < 0.5) == (k % 2 == 0) else -1
        r = min(mw * 0.34, mh * 0.8) * (1.0 if k == 0 else 0.7)
        room = not stone and min(mw, md) > 0.42 and not any(f[:5] == mass[:5] and f[6] for f in stage.now.feet)
        propped = {s for s in (-1, 1) for m in stage.now.masses if m is not mass and min(m[2], m[3]) > 0.42 and m[4] > mh * 0.5
                   and m[0] < x + (mw if s > 0 else 0) + s * 0.1 < m[0] + m[2] and m[1] < y + md - 0.05 < m[1] + m[3]}
        if side in propped:                         # not where the next room props it up
            side = -side
        cx = x + mw if side > 0 else x
        if side in propped and room:                # rooms on both sides: the middle of the wall gives way
            cx = x + mw * 0.5 + side * r * 0.8
        size = (0.10, 0.075) if stone else (0.041, 0.027)
        _take_out([_lump((bx, y + md, bz), br, chance.randrange(9999), *size, deep=0.095 if room else None) for bx, bz, br in
                   ((cx, mh * 1.02, r), (cx - side * r * 0.85, mh * 1.06, r * 0.62), (cx - side * r * 1.5, mh * 1.05, r * 0.34))])
        if room:
            _fallen_in(x, y, mw, md, mh, side, cx, r, chance, stage.now.vaults.get(mass))
        m = 'limerough' if stone else 'mudplain'
        with stage.only('wreck'):
            rubble(cx - side * r * 0.6, y + md + 0.09, 0.2 if k == 0 else 0.13, m, n=18 if k == 0 else 9, seed=k)
            for j in range(3 if k == 0 else 1):   # cracks run down from the break
                px = cx - side * r * chance.uniform(0.9, 1.6 + j * 0.5)
                pz = mh * chance.uniform(0.66, 0.84)
                for _ in range(chance.randrange(3, 6)):
                    nx, nz = px + chance.uniform(-0.05, 0.05), pz - mh * chance.uniform(0.09, 0.16)
                    if nz < 0.04 or not x + 0.04 < nx < x + mw - 0.04 or not x + 0.04 < px < x + mw - 0.04:
                        break
                    rod((px, y + md + 0.014, pz), (nx, y + md + 0.014, nz), 0.0075, 'dark', r2=0.005, n=4)
                    px, pz = nx, nz


def _fallen_in(x, y, mw, md, mh, side, cx, r, chance, vault=None):
    """The roof over one end of a room has come down behind the broken wall, whose corner or middle is at `cx`: a hole with a
    ragged edge, in it the mud and the bricks of the roof, its beams, which still hang on the wall at one end, and what lay on it.
    `vault`: the height of the floor under a vault, which is all brick and has no beams."""
    wall = 0.085
    rx, ry = min(mw / 2 - wall, r * 0.95), min(md / 2 - wall, r * 1.05)
    hx, hy, low = min(x + mw - wall - rx, max(x + wall + rx, cx - side * r * 0.8)), y + md - wall - ry, mh * 0.34 if vault is None else vault
    if any(m[4] > mh + 0.05 and m[0] < hx + rx and m[0] + m[2] > hx - rx and m[1] < hy + ry and m[1] + m[3] > hy - ry for m in stage.now.masses):
        return                                      # an upper storey stands there, and holds
    wave = [(k, chance.uniform(0.02, 0.09) / math.sqrt(k), chance.uniform(0, math.tau)) for k in (2, 3, 5, 9, 14)]
    n, ring = 56, []
    for i in range(n):
        a = math.tau * i / n
        ca, sa = math.cos(a), math.sin(a)
        q = (abs(ca) ** 3.2 + abs(sa) ** 3.2) ** (-1 / 3.2) * min(1.0, 0.92 + sum(b * math.sin(k * a + p) for k, b, p in wave))
        ring.append((hx + rx * q * ca, -(hy + ry * q * sa)))
    me = bpy.data.meshes.new('gap')
    me.from_pydata([(px, py, low) for px, py in ring] + [(px, py, mh + 0.4) for px, py in ring], [],
                   [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('gap', me)
    bpy.context.collection.objects.link(o)
    _take_out([(o, Vector((hx, -hy, (low + mh + 0.4) / 2)), Vector((rx, ry, (mh + 0.4 - low) / 2)))])
    high = (mh - low) * 0.55
    ex, ey, far, near = hx + side * rx * 0.16, hy + ry * 0.05, rx * 0.9, ry * 0.9
    if vault is not None:                           # much more has come down, and it lies up against the walls
        far, near = min(mw / 2 - 0.05, rx * 2), min(md / 2 - 0.05, rx * 2)
        ex, ey = min(x + mw - 0.05 - far, max(x + 0.05 + far, hx)), y + md - 0.1 - near
    down = Matrix.Translation((hx, -hy, low + high * 0.7)) @ Matrix.Rotation(math.radians(chance.choice((-17, 17))), 4, 'Y') \
        @ Matrix.Translation((-hx, hy, -mh))
    for o in _solids(('item',)):                    # what lay on the roof has gone down with it
        lo, hi = _bounds(o)
        if lo.z > mh - 0.08 and ((lo.x + hi.x) / 2 - hx) ** 2 / rx ** 2 + ((lo.y + hi.y) / 2 + hy) ** 2 / ry ** 2 < 1.2:
            o.matrix_world = down @ o.matrix_world
    with stage.only('wreck'):
        heap(ex, ey, far, high, 'mudplain', z=low - 0.004, rough=0.16, seed=chance.randrange(99), squash=near / far)
        for i in range(26 if vault is None else 70):    # bricks and lumps of the roof
            a, t = chance.uniform(0, math.tau), math.sqrt(chance.random()) * 0.86
            s = chance.uniform(0.013, 0.030)
            px, py = (hx + rx * t * math.cos(a), hy + ry * t * math.sin(a)) if vault is None else (ex + far * t * math.cos(a), ey + near * t * math.sin(a))
            box(px - s, py - s * 0.55, s * 2, s * 1.1, s * 0.9, 'mudplain',
                z=low + high * max(0.0, 1 - t * 1.1) * 0.8, turn=chance.uniform(0, 180), tilt=chance.uniform(-25, 25), bevel=0.004)
        across = md <= mw                           # beams lie over the shorter side of a room
        for i in range(4 if vault is None else 0):
            t = (i + chance.uniform(0.2, 0.8)) / 4 * 2 - 1
            if across:
                rod((hx + rx * 0.86 * t, hy - ry * 0.94, mh - 0.05), (hx + rx * 0.86 * t + chance.uniform(-0.07, 0.07), hy + ry * chance.uniform(0.0, 0.6), low + high * chance.uniform(0.5, 0.95)), 0.0125, 'wood', r2=0.011)
            else:
                rod((hx - side * rx * 0.94, hy + ry * 0.86 * t, mh - 0.05), (hx + side * rx * chance.uniform(0.0, 0.6), hy + ry * 0.86 * t + chance.uniform(-0.07, 0.07), low + high * chance.uniform(0.5, 0.95)), 0.0125, 'wood', r2=0.011)


def _lump(at, r, seed, wide, high, deep=None):
    """A rough lump to be taken out of the building, as masonry breaks: along its joints, so that the edge goes down in steps of
    a brick or a stone, half as long as it is, `wide`, and `high`. `deep`: it goes no further in than the wall is thick.
    Returns the lump, its middle and its half sizes."""
    for go in range(40):            # two steps that touch along one edge only make a lump that cannot be taken out of a thin shell
        me = _steps(r, seed + 101 * go, wide, high, deep)
        if _sound(me):
            break
    lump = bpy.data.objects.new('lump', me)
    bpy.context.collection.objects.link(lump)
    lump.location = (at[0], -at[1], at[2])
    return lump, Vector((at[0], -at[1], at[2])), Vector((r, deep or r * 1.5, r))


def _steps(r, seed, wide, high, deep):
    """The shape of a lump round its own middle."""
    chance = stage.scatter(seed)
    me = bpy.data.meshes.new('lump')
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    for v in bm.verts:
        n = v.co.normalized()
        wave = math.sin(n.x * 5 + seed) * math.cos(n.z * 6 + seed * 0.7) * 0.12 + math.sin(n.y * 9 + n.x * 7 + seed) * 0.06
        v.co *= 1 + wave + chance.uniform(-0.07, 0.07)
        v.co.y *= 1.5
        if deep:
            v.co.y = max(-deep, min(deep, v.co.y * 4))
        v.co.z *= wide / high
    size = max(max(v.co[k] for v in bm.verts) - min(v.co[k] for v in bm.verts) for k in range(3))
    bm.to_mesh(me)
    bm.free()
    lump = bpy.data.objects.new('lump', me)
    bpy.context.collection.objects.link(lump)
    blocks = lump.modifiers.new('blocks', 'REMESH')
    blocks.mode, blocks.use_remove_disconnected = 'BLOCKS', False
    blocks.octree_depth = max(1, math.ceil(math.log2(size / wide / 0.98)))
    blocks.scale = size / wide / 2 ** blocks.octree_depth
    me = bpy.data.meshes.new_from_object(lump.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    for v in me.vertices:
        v.co.z *= high / wide
    bpy.data.objects.remove(lump, do_unlink=True)
    return me


def _sound(me):
    """Whether a surface is closed, with two faces at every edge."""
    bm = bmesh.new()
    bm.from_mesh(me)
    good = all(e.is_manifold for e in bm.edges)
    bm.free()
    return good


def _untouched(o, me, boxes):
    """How many corners of a thing lie outside all of these boxes, and so must still be there after the cut."""
    pts = [o.matrix_world @ v.co for v in me.vertices]
    return sum(1 for p in pts if not any(all(lo[k] - 0.001 < p[k] < hi[k] + 0.001 for k in range(3)) for lo, hi in boxes))


def _take_out(lumps):
    """Takes lumps, [(object, middle, half sizes), ...], out of all that stands."""
    bitten, dep = [], bpy.context.evaluated_depsgraph_get()
    bpy.context.view_layer.update()
    boxes = [_bounds(lump) for lump, _, _ in lumps]
    for o in _solids():
        lo, hi = _bounds(o)
        close = [(lump, p, q) for lump, p, q in lumps if all(lo[k] < p[k] + q[k] * 1.25 and hi[k] > p[k] - q[k] * 1.25 for k in range(3))]
        if not close:
            continue
        if o.name.startswith(('paint', 'rod')):     # thin things come away whole
            middle = (lo + hi) / 2
            if any(Vector([(middle[k] - p[k]) / q[k] for k in range(3)]).length < 1.04 for _, p, q in close):
                bpy.data.objects.remove(o, do_unlink=True)
            continue
        whole = bpy.data.meshes.new_from_object(o.evaluated_get(dep))
        bitten.append((o, _untouched(o, whole, boxes)))
        for lump, _, _ in close:
            cut = o.modifiers.new('bite', 'BOOLEAN')
            cut.operation, cut.object, cut.solver = 'DIFFERENCE', lump, 'EXACT'
    dep = bpy.context.evaluated_depsgraph_get()
    cuts = [(o, kept, bpy.data.meshes.new_from_object(o.evaluated_get(dep))) for o, kept in bitten]
    for o, kept, me in cuts:
        if len(me.vertices) < kept * 0.9:           # more has gone than was taken out: once more, slowly
            for cut in o.modifiers:
                if cut.type == 'BOOLEAN':
                    cut.use_self = True
            me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            if len(me.vertices) < kept * 0.9:
                raise ValueError(f'the break swallows {o.name}: {len(me.vertices)} of {kept} corners left')
        o.modifiers.clear()
        o.data = me
    for lump, _, _ in lumps:
        bpy.data.objects.remove(lump, do_unlink=True)


def _bounds(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))), Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
