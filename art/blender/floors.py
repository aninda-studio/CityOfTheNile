# SPDX-License-Identifier: GPL-3.0-or-later
"""Where one can stand in a yard: the floor of every building, read off its model.

    python floors.py look MODEL [MODEL ...]   floors as pictures, to look at: out/floor-<look>.png
    python floors.py make [MODEL ...]         writes src/art/floors.json (all, or only those of these models anew)

The pictures of a building do not tell the game what in them is floor, what is wall, jar or oven, and what lies under
a roof. So the model at work is looked at from above, sixteen times along each side of a tile. A cell is floor when
nothing stands on it that is higher than a step, and when it can be come to from a door or from a place where the
picture has somebody. Holes in the ground are no floor, nor is water where nobody in the picture wades, nor anything
that lies or stands about, however low: nobody treads on a fish, a basket or a heap of grain, nor in the gap between two
of them. What is built and yet not to be trodden on, a bank with hot vats in it, the model names itself (`stage.keep_off`).
Floor with something over it lower than the sky (a reed roof, an awning, a room) is marked, for whoever stands there is
hidden by it.

Each look is one line of text: rows from north to south, cells from west to east, runs of the same cell as a letter
and a number. `a` is no floor; `b` open floor, `c` floor under a roof, on the ground; `d` and `e` the same one step of
0.04 tiles higher, and so on. src/life/floors.ts reads it.
"""
import json
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import bake  # noqa: E402
from nile import stage  # noqa: E402

LIST = os.path.join(HERE, '..', '..', 'src', 'art', 'floors.json')
PER = 16                 # cells along one side of a tile
HEAD = 0.295             # so high a man reaches, in tiles (1.71 m): what hangs lower cannot be gone under
STEP = 0.036             # the highest step that one takes without thinking
RISE = 0.04              # tiles of height for one letter
LEVELS = 12              # floors higher than so many of them are left out: nobody but a builder goes there
HOLE = -0.02             # what lies lower than this is a pit and not a floor
WATER = ('water', 'pond')  # materials whose names hold one of these words are water
LOOSE = ('item', 'fragile', 'work')     # how the kit marks what is not built: jars, stores, tools, awnings, goods in hand
THIN = 0.017             # one walks on a mat, and on nothing thicker that lies about
LARGEST = 20             # square tiles: the great works are left out
DOWN, UP = Vector((0, 0, -1)), Vector((0, 0, 1))
CROSS = [Vector(way) for way in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0))]
ROUND = [Vector((math.cos(a), math.sin(a), 0)) for a in (0.3, 1.1, 1.9, 2.7, 3.5, 4.3, 5.1, 5.9)]


def tree():
    """The whole model as one tree of faces, and for each face whether it is water, and whether it is of something that only
    lies or stands there."""
    dep = bpy.context.evaluated_depsgraph_get()
    points, faces, wet, loose = [], [], [], []
    lying = {o.name for tag in LOOSE for o in stage.now.objects.get(tag, [])}
    for o in stage.everything():
        me = o.evaluated_get(dep).to_mesh()
        at = len(points)
        water = [m is not None and any(word in m.name for word in WATER) for m in me.materials] or [False]
        points += [o.matrix_world @ v.co for v in me.vertices]
        faces += [tuple(at + i for i in p.vertices) for p in me.polygons]
        wet += [water[p.material_index] for p in me.polygons]
        loose += [o.name in lying] * len(me.polygons)
        o.to_mesh_clear()
    return BVHTree.FromPolygons(points, faces, epsilon=0.0), wet, loose


def within(bvh, at):
    """Whether a point is inside something solid: whichever way one looks, one sees the backs of its faces."""
    backs = fronts = 0
    for way in ROUND:
        hit, normal, _, _ = bvh.ray_cast(at, way, 1.5)
        if hit is None:
            fronts += 1
        elif normal.dot(way) > 0:
            backs += 1
        else:
            fronts += 1
    return backs > fronts


def crossed(bvh, x, y, floor):
    """Whether something thin stands in the cell: a fence of reeds or a post is slimmer than a cell is wide."""
    for z in (0.045, 0.12, 0.2):
        for way in CROSS:
            if bvh.ray_cast(Vector((x, y, floor + z)), way, 0.5 / PER)[0] is not None:
                return True
    return False


def heights(bvh, wet, loose, w, h):
    """Three tables, rows from north to south: the height of the floor of each cell (nan: none), whether it is roofed and
    whether it is water."""
    size = (h * PER, w * PER)
    floor, roofed, water, goods = np.full(size, np.nan), np.zeros(size, bool), np.zeros(size, bool), np.zeros(size, bool)
    for j in range(h * PER):
        for i in range(w * PER):
            x, y = (i + 0.5) / PER, -(j + 0.5) / PER
            hit, _, face, _ = bvh.ray_cast(Vector((x, y, 30)), DOWN)
            top = 0.0 if hit is None else hit.z
            if hit is not None and top < HOLE:
                continue
            water[j, i] = hit is not None and wet[face]
            if top <= HEAD:
                goods[j, i] = hit is not None and loose[face] and top > THIN
                floor[j, i] = np.nan if goods[j, i] or crossed(bvh, x, y, max(0.0, top)) else max(0.0, top)
                continue
            at = Vector((x, y, HEAD))
            if within(bvh, at) or within(bvh, Vector((x, y, HEAD * 0.4))):
                continue
            under, _, face, _ = bvh.ray_cast(at, DOWN)
            if under is not None and under.z < HOLE:
                continue
            water[j, i] = under is not None and wet[face]
            z = 0.0 if under is None else max(0.0, under.z)
            goods[j, i] = under is not None and loose[face] and z > THIN
            floor[j, i] = np.nan if goods[j, i] or crossed(bvh, x, y, z) else z
            roofed[j, i] = True
    floor[between(goods)] = np.nan
    return floor, roofed, water


def between(goods):
    """The cells with something lying close by on both sides of them: no foot finds room there."""
    g = np.pad(goods, 1)
    return (g[1:-1, :-2] & g[1:-1, 2:]) | (g[:-2, 1:-1] & g[2:, 1:-1])


def reached(floor, starts):
    """The cells to which one can come from the starts, step by step. A start: where, and how high the floor may be there."""
    seen = np.zeros(floor.shape, bool)
    rows, cols = floor.shape
    todo = []
    for x, y, high in starts:
        j, i = int(y * PER), int(x * PER)
        # A sill or a place may lie half a cell inside a wall.
        for dj in (0, -1, 1, -2, 2):
            for di in (0, -1, 1, -2, 2):
                a, b = j + dj, i + di
                if 0 <= a < rows and 0 <= b < cols and floor[a, b] < high and not seen[a, b]:
                    seen[a, b] = True
                    todo.append((a, b))
    while todo:
        j, i = todo.pop()
        for a, b in ((j - 1, i), (j + 1, i), (j, i - 1), (j, i + 1)):
            if 0 <= a < rows and 0 <= b < cols and not seen[a, b] and abs(floor[a, b] - floor[j, i]) <= STEP:
                seen[a, b] = True
                todo.append((a, b))
    return seen


def cells(m, look):
    """The cells of one look at work, as numbers: 0 no floor, else 1 + twice the level, and one more under a roof."""
    stage.now.painted = False
    bake.build(m, look, 'work', whole=False)
    floor, roofed, water = heights(*tree(), m['w'], m['h'])
    starts = [(x, y, max(0.0, z) + STEP) for x, y, z, *_ in stage.now.folk if z < 0.12] + [(x, y, 0.06 + STEP) for x, y in stage.now.doors]
    if not any(water[min(int(y * PER), water.shape[0] - 1), min(int(x * PER), water.shape[1] - 1)] for x, y, *_ in stage.now.folk):
        floor[water] = np.nan
    for x, y, w, d in stage.now.piles:                  # goods lie there most of the time
        floor[int(y * PER):math.ceil((y + d) * PER), int(x * PER):math.ceil((x + w) * PER)] = np.nan
    cy, cx = (np.mgrid[:floor.shape[0], :floor.shape[1]] + 0.5) / PER
    bins = [(x, y, w, d, True) for x, y, w, d, _, _, round_ in stage.now.feet if round_]    # bins, ovens, kilns: low at the foot, and no stair
    for x, y, w, d, oval in stage.now.kept + bins:
        u, v = np.abs(cx - x - w / 2) * 2 / w, np.abs(cy - y - d / 2) * 2 / d
        floor[(u * u + v * v < 1) if oval else (u < 1) & (v < 1)] = np.nan
    level = np.round(np.nan_to_num(floor, nan=99.0) / RISE)
    good = reached(floor, starts) & (level < LEVELS)
    return np.where(good, 1 + 2 * np.minimum(level, LEVELS) + roofed, 0).astype(int)


def written(table):
    """The table as a line of letters and numbers."""
    out, flat = [], table.reshape(-1)
    at = 0
    while at < len(flat):
        end = at
        while end < len(flat) and flat[end] == flat[at]:
            end += 1
        out.append(chr(97 + flat[at]) + (str(end - at) if end - at > 1 else ''))
        at = end
    return ''.join(out)


def wanted(names):
    """Models with a yard to stand in: not trees and plants, nor the great works."""
    for m, looks in bake.pick(names):
        if bake.HOME_OF[m['name']] == 'trees' or m['w'] * m['h'] > LARGEST:
            continue
        for name, look in bake.looks(m):
            if looks is None or name in looks:
                yield m, name, look


def key(m, name):
    tag = name.partition('/')[2]
    return m['name'] + ('-' + tag if tag else '')


def look_at(names):
    from PIL import Image, ImageDraw
    os.makedirs(bake.OUT, exist_ok=True)
    for m, name, look in wanted(names):
        t = time.time()
        table = cells(m, look)
        scale = 14
        im = Image.new('RGB', (table.shape[1] * scale, table.shape[0] * scale), (60, 50, 44))
        pen = ImageDraw.Draw(im)
        for (j, i), v in np.ndenumerate(table):
            if v:
                level, roof = divmod(v - 1, 2)
                shade = 150 + 8 * int(level)
                pen.rectangle((i * scale, j * scale, (i + 1) * scale - 2, (j + 1) * scale - 2), fill=(shade // 2, shade // 2, shade) if roof else (shade + 40, shade + 20, shade - 30))
        for x, y, z, face, act, who, _ in stage.now.folk:
            px, py = x * PER * scale, y * PER * scale
            a = math.radians(face)
            pen.ellipse((px - 5, py - 5, px + 5, py + 5), fill=(200, 40, 30))
            pen.line((px, py, px + math.cos(a) * 18, py + math.sin(a) * 18), fill=(200, 40, 30), width=2)
            pen.text((px + 6, py + 4), who, fill=(20, 20, 20))
        for x, y in stage.now.doors:
            pen.rectangle((x * PER * scale - 5, y * PER * scale - 5, x * PER * scale + 5, y * PER * scale + 5), fill=(30, 120, 40))
        path = os.path.join(bake.OUT, 'floor-' + key(m, name) + '.png')
        im.save(path)
        print(f"{path}  {np.count_nonzero(table) / table.size:.0%} floor  {len(written(table))} letters  {time.time() - t:.1f} s", flush=True)


def make(names):
    known = {}
    if names:
        with open(LIST) as f:
            known = json.load(f)['looks']
        for m, _ in bake.pick(names):
            for name, _ in bake.looks(m):
                known.pop(key(m, name), None)
    for m, name, look in wanted(names or ['all']):
        t = time.time()
        table = cells(m, look)
        if table.any():
            known[key(m, name)] = written(table)
        print(f"{name}  {np.count_nonzero(table) / table.size:.0%} floor  {time.time() - t:.1f} s", flush=True)
    with open(LIST, 'w') as f:
        json.dump(dict(v=1, per=PER, rise=RISE, looks=dict(sorted(known.items()))), f, indent=2)
        f.write('\n')
    print(os.path.getsize(LIST), 'bytes')


if __name__ == '__main__':
    bake.load()
    if len(sys.argv) > 2 and sys.argv[1] == 'look':
        look_at(sys.argv[2:])
    elif len(sys.argv) > 1 and sys.argv[1] == 'make':
        make(sys.argv[2:])
    else:
        sys.exit(__doc__)
