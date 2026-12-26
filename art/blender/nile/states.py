# SPDX-License-Identifier: GPL-3.0-or-later
"""The two looks a model gets for nothing: the building site and the damaged building."""
import math

import bmesh
import bpy
from mathutils import Vector

from . import stage
from .parts import STONE, bricks, cut_stone, ladder, rubble, stakes
from .shapes import box, heap, rod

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


def site(w, h, step):
    """Turns the finished solids into a building site at one of four steps and adds what lies about it."""
    chance = stage.scatter(f'site{w}{h}{step}')
    share = SITE_HEIGHT[step]
    masses = list(stage.now.masses)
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
            level = top * share + chance.uniform(-0.03, 0.03)
            _cut(o, Vector((0, 0, max(0.03, level))), Vector((chance.uniform(-0.05, 0.05), chance.uniform(-0.05, 0.05), 1)).normalized(), me=me)
    with stage.only('site'):
        if step == 0:
            stakes(0.12, 0.12, w - 0.24, h - 0.24)
            for x, y, mw, md, _, _ in masses:   # the plan scratched on the ground
                for a in ((x, y, mw, 0.05), (x, y + md - 0.05, mw, 0.05), (x, y, 0.05, md), (x + mw - 0.05, y, 0.05, md)):
                    box(*a, 0.012, 'muddark', bevel=0)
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
    """Breaks the finished building: the roof of its largest room fallen in, corners torn away, cracks, and
    rubble at the foot. The flood's tide line is in the materials."""
    chance = stage.scatter(f"hurt{stage.now.model['name']}{stage.now.variant}")
    masses = sorted(stage.now.masses, key=lambda m: -m[2] * m[4])[:3]
    for k, (x, y, mw, md, mh, stone) in enumerate(masses):
        if mw < 0.25 or mh < 0.12:
            continue
        side = 1 if (chance.random() < 0.5) == (k % 2 == 0) else -1
        r = min(mw * 0.34, mh * 0.8) * (1.0 if k == 0 else 0.7)
        cx = x + mw if side > 0 else x
        _bite([((bx, y + md, bz), br, chance.randrange(9999)) for bx, bz, br in
               ((cx, mh * 1.02, r), (cx - side * r * 0.85, mh * 1.06, r * 0.62), (cx - side * r * 1.5, mh * 1.05, r * 0.34))])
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


def _bite(lumps):
    """Takes rough lumps, [(place, radius, seed), ...], out of the building, as masonry breaks."""
    made = []
    for at, r, seed in lumps:
        chance = stage.scatter(seed)
        me = bpy.data.meshes.new('lump')
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
        for v in bm.verts:
            n = v.co.normalized()
            wave = math.sin(n.x * 5 + seed) * math.cos(n.z * 6 + seed * 0.7) * 0.12 + math.sin(n.y * 9 + n.x * 7 + seed) * 0.06
            v.co *= 1 + wave + chance.uniform(-0.07, 0.07)
            v.co.y *= 1.5
        bm.to_mesh(me)
        bm.free()
        lump = bpy.data.objects.new('lump', me)
        lump.location = (at[0], -at[1], at[2])
        bpy.context.collection.objects.link(lump)
        made.append((lump, Vector((at[0], -at[1], at[2])), r))
    bitten = []
    for o in _solids():
        lo, hi = _bounds(o)
        close = [(lump, p, r) for lump, p, r in made if all(lo[k] < p[k] + r * (1.9 if k == 1 else 1.25) and hi[k] > p[k] - r * (1.9 if k == 1 else 1.25) for k in range(3))]
        if not close:
            continue
        if o.name.startswith(('paint', 'rod')):     # thin things come away whole
            middle = (lo + hi) / 2
            if any(Vector(((middle.x - p.x), (middle.y - p.y) / 1.5, middle.z - p.z)).length < r * 1.04 for _, p, r in close):
                bpy.data.objects.remove(o, do_unlink=True)
            continue
        for lump, _, _ in close:
            cut = o.modifiers.new('bite', 'BOOLEAN')
            cut.operation, cut.object, cut.solver = 'DIFFERENCE', lump, 'EXACT'
        bitten.append(o)
    dep = bpy.context.evaluated_depsgraph_get()
    for o, me in [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dep))) for o in bitten]:
        o.modifiers.clear()
        o.data = me
    for lump, _, _ in made:
        bpy.data.objects.remove(lump, do_unlink=True)


def _bounds(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))), Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
