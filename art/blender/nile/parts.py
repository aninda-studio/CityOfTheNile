# SPDX-License-Identifier: GPL-3.0-or-later
"""Parts of buildings: walls, doors, awnings, stairs, columns, cornices, gateway towers, masts."""
import math

from . import stage
from .shapes import box, lathe, mesh, prism, rod, sheet, tube

__all__ = ['reeds', 'walls', 'block', 'doorway', 'window', 'awning', 'reed_roof', 'pole_shade', 'stair', 'ladder', 'column', 'cornice',
           'pylon', 'mast', 'niches', 'low_wall', 'court', 'fence', 'vault', 'silo', 'pool', 'bed', 'slab', 'beam_ends', 'rubble',
           'bricks', 'cut_stone', 'stakes']

STONE = ('limestone', 'limeplain', 'limerough', 'corestone', 'sandstone', 'granite')


def walls(x, y, w, d, h, m='mud', parapet=0.085, thick=0.075, lean=0.012, door=None, windows=(), roof='mudroof', z=0.0,
          frame='wood', beams=0, shut=None):
    """A flat-roofed room: four walls that lean in a little, a parapet round a sunken roof.

    door     (from the west corner, width, height) of a doorway in the south wall
    windows  [(from the west corner, height above the ground), ...] small high openings in the south wall
    beams    number of roof beams whose ends show under the parapet of the south wall
    """
    top = h + parapet
    lean_ = lean * top / max(0.2, top)

    def side(x0, y0, w0, d0, foot=0.0):
        # each wall is a bar whose foot is a little wider than its top on the outside
        k = lean_ * (1 - foot / top)
        pts = [(x0 - (k if x0 <= x + 1e-6 else 0), y0 - (k if y0 <= y + 1e-6 else 0), z + foot),
               (x0 + w0 + (k if x0 + w0 >= x + w - 1e-6 else 0), y0 - (k if y0 <= y + 1e-6 else 0), z + foot),
               (x0 + w0 + (k if x0 + w0 >= x + w - 1e-6 else 0), y0 + d0 + (k if y0 + d0 >= y + d - 1e-6 else 0), z + foot),
               (x0 - (k if x0 <= x + 1e-6 else 0), y0 + d0 + (k if y0 + d0 >= y + d - 1e-6 else 0), z + foot),
               (x0, y0, z + top), (x0 + w0, y0, z + top), (x0 + w0, y0 + d0, z + top), (x0, y0 + d0, z + top)]
        mesh(pts, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, 0.014)

    side(x, y, w, thick)
    gap = bool(door) and stage.state().startswith('site')
    if gap:                     # while the wall rises its doorway is a gap; what lies over the lintel comes last
        side(x, y + d - thick, door[0], thick)
        side(x + door[0] + door[1], y + d - thick, w - door[0] - door[1], thick)
        side(x + door[0], y + d - thick, door[1], thick, foot=door[2] + 0.042)
    else:
        side(x, y + d - thick, w, thick)
    side(x, y + thick * 0.6, thick, d - thick * 1.2)
    side(x + w - thick, y + thick * 0.6, thick, d - thick * 1.2)
    stage.mass(x, y, w, d, top, m in STONE)
    with stage.core():
        box(x + thick * 0.5, y + thick * 0.5, w - thick, d - thick, h, roof, z=z, bevel=0)
        for i in range(beams):
            bx = x + w * (i + 0.7) / (beams + 0.4)
            rod((bx, y + d - 0.03, z + h - 0.045), (bx, y + d + 0.045, z + h - 0.045), 0.014, 'wood')
    if door:
        doorway(x + door[0], y + d, door[1], door[2], frame, z=z, shut=shut, gap=gap)
    for wx, wz in windows:
        window(x + wx, y + d, z + wz)


def block(x, y, w, d, h, m='limestone', lean=0.0, z=0.0, bevel=0.012):
    """A solid block of masonry that counts as part of the structure."""
    o = box(x, y, w, d, h, m, z=z, lean=lean, bevel=bevel)
    stage.mass(x, y, w, d, z + h, m in STONE)
    return o


def doorway(x, y, w, h, frame='wood', z=0.0, shut=None, leaf='woodup', deep=0.02, gap=False):
    """An opening in a south wall whose face is at y. Dark inside while people work, a plank door when not. `gap`: the wall
    itself is open there, and nothing has to be painted dark."""
    stage.door(x + w / 2, y, z)
    if frame:
        box(x - 0.032, y - 0.03, 0.036, 0.065, h + 0.01, frame, z=z, bevel=0.005)
        box(x + w - 0.004, y - 0.03, 0.036, 0.065, h + 0.01, frame, z=z, bevel=0.005)
        box(x - 0.05, y - 0.03, w + 0.10, 0.07, 0.042, frame, z=z + h, bevel=0.006)
    if gap:
        return
    closed = (stage.state() in ('idle', 'hurt')) if shut is None else shut
    if closed:
        box(x, y - 0.02, w, 0.042, h, leaf, z=z, bevel=0.003)
        for t in (0.34, 0.67):      # the joints between its planks
            box(x + w * t - 0.003, y - 0.02, 0.006, 0.0435, h, 'dark', z=z, bevel=0)
    else:
        _opening(box(x, y - 0.02, w, deep + 0.018, h, 'dark', z=z, bevel=0))


def _opening(o):
    """Marks what is painted dark for an opening: on a building site it never stands higher than the wall round it."""
    if o:
        o['opening'] = True


def window(x, y, z, w=0.085, h=0.055, frame=None):
    """A small high opening in a south wall whose face is at y."""
    if frame:
        box(x - 0.014, y - 0.02, w + 0.028, 0.032, h + 0.028, frame, z=z - 0.014, bevel=0.004)
    _opening(box(x, y - 0.02, w, 0.038 if frame else 0.034, h, 'dark', z=z, bevel=0))


def reeds(points, m='reed', thick=0.006, seed='reeds', across=None):
    """A layer of loose stems between pairs of points [(start, end), ...]: one object, every stem its own bend
    and thickness. `across`: material of nothing but the cords that tie them, given as (from, to) pairs."""
    if not stage.wanted():
        return None
    chance = stage.rng(seed)
    verts, faces = [], []
    for a, b in points:
        n, r = len(verts), thick * chance.uniform(0.7, 1.25)
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dy) or 1
        ox, oy = -dy / length * r, dx / length * r
        bow = chance.uniform(-0.4, 0.4) * r + chance.uniform(0, 1.2) * r
        for t in (0.0, 0.35, 0.7, 1.0):
            k = bow * math.sin(math.pi * t)
            rr = 1 - 0.45 * t
            px, py, pz = a[0] + dx * t + ox * k / r, a[1] + dy * t + oy * k / r, a[2] + (b[2] - a[2]) * t + abs(k) * 0.4
            verts += [(px + ox * rr, py + oy * rr, pz), (px, py, pz + 1.5 * r * rr), (px - ox * rr, py - oy * rr, pz)]
        for i in range(3):
            q = n + i * 3
            faces += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4)]
        faces += [(n, n + 2, n + 1), (n + 9, n + 10, n + 11)]
    return mesh(verts, faces, m, name='reeds')


def reed_roof(x, y, w, d, z, m='reed', step=0.011, ragged=0.035, slope=0.0, thick=0.014):
    """A roof of loose reeds or palm ribs laid north to south, tied down with cord, darker old ones among the
    pale. `slope`: how much lower its south edge is."""
    chance = stage.rng(f'reeds{x:.2f}{y:.2f}')
    box(x + 0.01, y + 0.012, w - 0.02, d - 0.024, 0.006, 'muddark', z=z - slope * 0.5, bevel=0) if slope == 0 else None
    old, new = [], []
    n = max(4, round(w / step))
    for layer in (0, 1):
        for i in range(n):
            px = x + w * (i + chance.uniform(-0.6, 0.6)) / n
            skew = chance.gauss(0, 0.012)
            a, b = y - chance.uniform(-0.6, 1) * ragged, y + d + chance.uniform(-0.6, 1) * ragged
            up = z + 0.004 + layer * 0.008 + chance.uniform(0, 0.005)
            stem = ((px, a, up), (px + skew, b, up - slope))
            if chance.random() < 0.5:
                stem = stem[::-1]
            (old if chance.random() < 0.3 else new).append(stem)
    reeds(new, m, seed=f'new{x:.2f}{y:.2f}')
    reeds(old, 'thatch', seed=f'old{x:.2f}{y:.2f}')
    for t in (0.18, 0.5, 0.82):
        cy, cz = y + d * t, z + 0.026 - slope * t
        tube([(x - 0.012 + (w + 0.024) * k / 6, cy + chance.uniform(-0.004, 0.004), cz + chance.uniform(-0.002, 0.003)) for k in range(7)], 0.0042, 'rope', n=5)


def pole_shade(x, y, w, d, h, z=0.0, m='reed', slope=0.0, post=0.016, over=0.05, middle=False):
    """A shade of reed matting on poles."""
    xs = [x, x + w / 2, x + w] if middle else [x, x + w]
    for px in xs:
        rod((px, y, z), (px, y, z + h + 0.03), post, 'woodup')
        rod((px, y + d, z), (px, y + d, z + h - slope + 0.03), post, 'woodup')
    for py, zz in ((y, z + h), (y + d, z + h - slope)):
        rod((x - over, py, zz + 0.012), (x + w + over, py, zz + 0.012), post * 0.8, 'wood')
    reed_roof(x - over, y - over, w + 2 * over, d + 2 * over, z + h + 0.024, m, slope=slope)


def awning(x, y, w, d, h, stripe='red', cloth='linen', slope=0.1, stripes=7, z=0.0, posts=True, over=0.03, sag=0.02):
    """A striped linen awning on two poles in front, fixed to a wall behind."""
    if posts:
        for px in (x + 0.02, x + w - 0.02):
            rod((px, y + d - 0.01, z), (px, y + d - 0.01, z + h - slope + 0.03), 0.014, 'woodup')
        rod((x - over, y + d - 0.01, z + h - slope + 0.004), (x + w + over, y + d - 0.01, z + h - slope + 0.004), 0.011, 'wood')
    n = stripes
    for i in range(n):
        x0, x1 = x - over + (w + 2 * over) * i / n, x - over + (w + 2 * over) * (i + 1) / n
        m = stripe if i % 2 == 0 else cloth
        sheet([(x0, y, z + h + 0.012), (x1, y, z + h + 0.012), (x1, y + d + 0.01, z + h - slope + 0.018), (x0, y + d + 0.01, z + h - slope + 0.018)], m, 0.006, 5, sag)
        # the front edge hangs down
        sheet([(x0, y + d + 0.012, z + h - slope + 0.018), (x1, y + d + 0.012, z + h - slope + 0.018), (x1, y + d + 0.02, z + h - slope - 0.035), (x0, y + d + 0.02, z + h - slope - 0.035)], m, 0.005, 2, 0)


def stair(x, y, w, length, h, m='mud', steps=7, towards='n'):
    """An outside stair whose lowest step is at the south end (towards='n') or at the west ('e') or east ('w') end."""
    for i in range(steps):
        sh = h * (i + 1) / steps
        if towards == 'n':
            box(x, y + length * (1 - (i + 1) / steps), w, length / steps + 0.004, sh, m, bevel=0.008)
        elif towards == 'e':
            box(x + length * i / steps, y, length / steps + 0.004, w, sh, m, bevel=0.008)
        else:
            box(x + length * (1 - (i + 1) / steps), y, length / steps + 0.004, w, sh, m, bevel=0.008)


def ladder(x, y, h, w=0.13, lean=0.16, rungs=6, z=0.0):
    """A pole ladder leaning north against something, its foot at (x, y)."""
    for px in (x, x + w):
        rod((px, y, z), (px, y - lean, z + h), 0.012, 'woodup')
    for i in range(1, rungs + 1):
        t = i / (rungs + 0.6)
        rod((x - 0.01, y - lean * t, z + h * t), (x + w + 0.01, y - lean * t, z + h * t), 0.009, 'wood')


def column(x, y, h, r=0.06, kind='papyrus', m='limeplain', band=None, z=0.0, base=True, capital=None, rings=()):
    """A column. kind: 'papyrus' (closed bud), 'open' (open papyrus bell), 'palm', 'plain' (square pillar), 'post' (wooden).
    `capital` paints its head; `rings` are bands of paint below the head, from the top down."""
    if kind == 'post':
        rod((x, y, z), (x, y, z + h), r, 'woodup')
        box(x - r * 1.7, y - r * 1.7, r * 3.4, r * 3.4, 0.03, 'wood', z=z + h - 0.03, bevel=0.004)
        return
    if kind == 'plain':
        box(x - r, y - r, 2 * r, 2 * r, h, m, z=z, bevel=0.006)
        return
    if base:
        lathe(x, y, [(r * 1.45, 0), (r * 1.5, 0.012), (r * 1.4, 0.032), (r * 1.1, 0.034)], m, z)
    cap = min(h * 0.26, r * 4.2)
    s = h - cap
    if kind == 'papyrus':
        prof = [(r * 0.86, 0.03), (r, h * 0.12), (r * 0.93, s * 0.8), (r * 0.8, s), (r * 1.16, s + cap * 0.22), (r * 1.1, s + cap * 0.5), (r * 0.74, s + cap * 0.86)]
    elif kind == 'open':
        prof = [(r * 0.86, 0.03), (r, h * 0.12), (r * 0.9, s * 0.86), (r * 0.82, s), (r * 0.95, s + cap * 0.3), (r * 1.45, s + cap * 0.74), (r * 1.62, s + cap * 0.84)]
    else:
        prof = [(r * 0.98, 0.03), (r * 0.94, s * 0.6), (r * 0.86, s), (r * 1.0, s + cap * 0.3), (r * 1.3, s + cap * 0.7), (r * 1.42, s + cap * 0.84)]
    if capital:
        cut = next(i for i, p in enumerate(prof) if p[1] >= s - 1e-9)
        lathe(x, y, prof[:cut + 1], m, z, n=18)
        lathe(x, y, prof[cut:], capital, z, n=18)
    else:
        lathe(x, y, prof, m, z, n=18)
    for i, paint in enumerate(rings):
        if paint:
            top = s - 0.004 - i * 0.021
            lathe(x, y, [(r * 0.8, 0), (r * 0.93, 0.003), (r * 0.93, 0.017), (r * 0.8, 0.02)], paint, z + top - 0.02, n=18)
    if band:
        lathe(x, y, [(r * 0.84, 0), (r * 0.98, 0.006), (r * 0.98, 0.03), (r * 0.84, 0.036)], band, z + s - 0.03, n=18)
    box(x - r * 0.95, y - r * 0.95, r * 1.9, r * 1.9, cap * 0.16, m, z=z + h - cap * 0.16, bevel=0.004)


def cornice(x, y, w, z, d=0.0, m='limeplain', h=0.09, out=0.055, roll=True, stripes=None):
    """The hollow Egyptian cornice along the top of a south wall whose face is at y; with `d` it runs round
    all four sides of a building that deep, as a rim about its roof. `stripes`: paint names for upright
    bars on the south side, None for a gap."""
    # from the wall's face outwards and up, over the lip, and back down to the roof
    prof = [(0, 0), (0.12, 0.30), (0.34, 0.58), (0.72, 0.82), (1, 0.9), (1, 1), (-0.8, 1), (-0.8, 0.5)]
    n = len(prof)
    corners = [(-1, 1, x, y), (1, 1, x + w, y)] + ([(1, -1, x + w, y - d), (-1, -1, x, y - d)] if d else [])
    v = []
    for sx, sy, cx, cy in corners:
        for a, b in prof:
            v.append((cx + sx * out * (a if d or a > 0 else 0), cy + sy * out * a, z + h * b))
    rings = len(corners)
    f = []
    for i in range(rings if d else rings - 1):
        a, b = i * n, ((i + 1) % rings) * n
        f += [(a + k, b + k, b + (k + 1) % n, a + (k + 1) % n) for k in range(n)]
    if not d:
        f += [tuple(range(n)), tuple(range(n, 2 * n))]
    mesh(v, f, m, name='cornice')
    if roll:
        rod((x - 0.008, y + 0.004, z - 0.004), (x + w + 0.008, y + 0.004, z - 0.004), 0.013, m)
    if stripes:
        bars = max(5, round(w / 0.055))
        for i in range(bars):
            paint = stripes[i % len(stripes)]
            if not paint:
                continue
            bx = x + w * (i + 0.2) / bars
            bw = w / bars * 0.6
            mesh([(bx, y + out * 0.13 + 0.002, z + h * 0.26), (bx + bw, y + out * 0.13 + 0.002, z + h * 0.26),
                  (bx + bw, y + out * 0.80 + 0.003, z + h * 0.80), (bx, y + out * 0.80 + 0.003, z + h * 0.80)], [(0, 1, 2, 3)], paint)


def pylon(x, y, w, d, h, m='limestone', lean=0.09, top=True, band=None, poles=0, pennant='red', scene=None, towards='e'):
    """One of the two leaning towers of a temple gateway. `scene` paints its front (see `relief`), the
    figures walking `towards` the gate."""
    block(x, y, w, d, h, m, lean=lean)
    if top:
        cornice(x + lean, y + d - lean, w - 2 * lean, h - 0.005, d - 2 * lean, m, h=0.10, out=0.055, stripes=('red', None, 'blue', None, 'green', None) if scene else None)
    if scene:
        from .paint import bands, frieze, relief
        back = lean / h
        inset = lean * 0.9 + 0.05
        bands(x + inset, y + d, w - 2 * inset, h * 0.80, ('blue', 'yellow', 'red'), back=back)
        frieze(x + inset, y + d, w - 2 * inset, h * 0.845, h * 0.075, back=back)
        relief(x + inset, y + d, w - 2 * inset, h * 0.21, h * 0.55, scene, towards, back=back)
        bands(x + lean * 0.3, y + d, w - lean * 0.6, h * 0.155, ('red', 'yellow'), back=back)
    if band:
        k = lean * 0.12
        box(x + k, y + d - 0.03, w - 2 * k, 0.034 - k, 0.05, band, z=h * 0.1, bevel=0)
    for i in range(poles):
        mast(x + w * (i + 1) / (poles + 1), y + d + 0.05, h * 1.32, pennant if i % 2 == 0 else 'linen')


def mast(x, y, h, pennant='red', r=0.018, length=0.26, z=0.0, tip='gold'):
    """A flag mast with a long pennant blown to the east."""
    rod((x, y, z), (x, y, z + h), r, 'woodup', r2=r * 0.7)
    if tip:
        rod((x, y, z + h), (x, y, z + h + 0.05), r * 0.72, tip, r2=0.002)
    if pennant:
        a, b = z + h - 0.02, z + h - 0.13
        sheet([(x, y, a), (x + length, y + 0.02, a - 0.05), (x + length, y + 0.02, a - 0.075), (x, y, b)], pennant, 0.005, 8, 0.0, 0.010, 1.5)


def niches(x, y, w, h, n, m='mudplain', depth=0.02, z=0.0, foot=0.05):
    """The panelled front of early royal walls: upright ribs along a south wall whose face is at y."""
    step = w / (n * 2 + 1)
    for i in range(n + 1):
        box(x + step * 2 * i, y - 0.01, step, depth + 0.012, h - foot, m, z=z + foot, bevel=0.006)
        box(x + step * (2 * i + 0.25), y - 0.01, step * 0.5, depth * 1.6 + 0.012, h - foot - 0.02, m, z=z + foot, bevel=0.004)


def low_wall(x, y, w, d, h=0.16, m='mud', cap=None):
    """A yard wall along its longer side."""
    box(x, y, w, d, h, m, bevel=0.014)
    stage.mass(x, y, w, d, h, m in STONE)
    if cap:
        box(x - 0.008, y - 0.008, w + 0.016, d + 0.016, 0.022, cap, z=h, bevel=0.006)


def court(x, y, w, d, h=0.17, m='mud', gate=None, thick=0.07, cap=None, sides='wnes'):
    """Yard walls round a rectangle; gate (from the west corner, width) is an opening in the south wall."""
    if 'n' in sides:
        low_wall(x, y, w, thick, h, m, cap)
    if 'w' in sides:
        low_wall(x, y + thick * 0.9, thick, d - thick * 1.8, h, m, cap)
    if 'e' in sides:
        low_wall(x + w - thick, y + thick * 0.9, thick, d - thick * 1.8, h, m, cap)
    if 's' in sides:
        if gate:
            stage.door(x + gate[0] + gate[1] / 2, y + d - thick / 2)
            low_wall(x, y + d - thick, gate[0], thick, h, m, cap)
            low_wall(x + gate[0] + gate[1], y + d - thick, w - gate[0] - gate[1], thick, h, m, cap)
        else:
            low_wall(x, y + d - thick, w, thick, h, m, cap)


def fence(points, h=0.17, m='reedx', post=0.011, step=0.16):
    """A fence of reeds standing side by side, tied to rails, along ground points [(x, y), ...]."""
    chance = stage.rng(f'fence{points[0]}')
    upright = {'reedx': 'thatch', 'reed': 'thatch'}.get(m, m)
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        length = math.hypot(x1 - x0, y1 - y0)
        at = lambda t, off=0.0: (x0 + (x1 - x0) * t + off, y0 + (y1 - y0) * t)  # noqa: E731
        n = max(1, round(length / step))
        for i in range(n + 1):
            px, py = at(i / n)
            rod((px, py, 0), (px + chance.uniform(-.008, .008), py, h + chance.uniform(0, 0.03)), post, 'woodup')
        stems = []
        count = max(3, round(length / 0.0125))
        for i in range(count):
            px, py = at((i + chance.uniform(-0.4, 0.4)) / count)
            stems.append(((px, py + 0.004, 0), (px + chance.gauss(0, 0.007), py + 0.004, h * chance.uniform(0.86, 1.14))))
        _standing(stems, upright, f'fence{x0:.2f}{y0:.2f}{x1:.2f}')
        for z in (h * 0.3, h * 0.72):
            rod((x0, y0 + 0.012, z + chance.uniform(-.006, .006)), (x1, y1 + 0.012, z + chance.uniform(-.006, .006)), 0.006, 'rope')


def _standing(stems, m, seed):
    """Upright stems as three-sided spikes, one object."""
    if not stage.wanted():
        return
    chance = stage.rng(seed)
    verts, faces = [], []
    for a, b in stems:
        n, r = len(verts), 0.0055 * chance.uniform(0.7, 1.3)
        turn = chance.uniform(0, 2)
        for p, rr in ((a, r), (b, r * 0.55)):
            for k in range(3):
                t = turn + k * 2.094
                verts.append((p[0] + rr * math.cos(t), p[1] + rr * math.sin(t), p[2]))
        faces += [(n, n + 1, n + 4, n + 3), (n + 1, n + 2, n + 5, n + 4), (n + 2, n, n + 3, n + 5), (n + 3, n + 4, n + 5)]
    mesh(verts, faces, m, name='stems')


def vault(x, y, w, d, h, side=0.18, m='mudplain', front='mud', door=None, rings=0):
    """A long barrel-vaulted room running north from its south front. `h` is the height of its crown."""
    n = 12
    arch = []
    for i in range(n + 1):
        t = math.pi * i / n
        arch.append((x + w / 2 - w / 2 * math.cos(t), side + (h - side) * math.sin(t)))
    outline = [(x, 0)] + arch + [(x + w, 0)]
    k = len(outline)
    v = [(px, y, pz) for px, pz in outline] + [(px, y + d, pz) for px, pz in outline]
    f = [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)] + [tuple(range(k)), tuple(range(k, 2 * k))]
    mesh(v, f, m, 0.012, smooth=False, name='vault')
    stage.mass(x, y, w, d, h, vault=h * 0.3)
    # the front wall stands a little proud of the vault
    v = [(px, y + d - 0.01, pz * 1.03 if pz else 0) for px, pz in outline] + [(px, y + d + 0.035, pz * 1.03 if pz else 0) for px, pz in outline]
    mesh(v, f, front, 0.008, name='front')
    for i in range(rings):
        yy = y + d * (i + 0.6) / (rings + 0.2)
        tube([(px, yy, pz + 0.004) for px, pz in arch], 0.012, m, n=5)
    if door:
        doorway(x + w / 2 - door[0] / 2, y + d + 0.035, door[0], door[1])


def silo(x, y, r, h, m='plasterwarm', hatch=True, cap='mudplain'):
    """A tall round grain bin with a rounded top; filled from above, emptied by a hatch at the foot."""
    lathe(x, y, [(r * 0.98, 0), (r, h * 0.05), (r * 1.0, h * 0.42), (r * 0.93, h * 0.62), (r * 0.74, h * 0.8), (r * 0.46, h * 0.93), (r * 0.2, h * 0.985), (r * 0.17, h)], m, n=28)
    lathe(x, y, [(r * 0.2, 0), (r * 0.24, 0.012), (r * 0.2, 0.03), (0.004, 0.034)], cap, h - 0.012, n=16)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    if hatch:
        box(x - r * 0.24, y + r * 0.94, r * 0.48, 0.03, r * 0.5, 'wood', z=0.03, bevel=0.005)


def pool(x, y, w, d, rim='limeplain', water='water', lip=0.05, h=0.035):
    """A basin of water with a stone or brick rim, level with the ground."""
    with stage.paving():
        box(x, y, w, d, 0.012, water, z=0.002, bevel=0)
        for bx, by, bw, bd in ((x - lip, y - lip, w + 2 * lip, lip), (x - lip, y + d, w + 2 * lip, lip), (x - lip, y, lip, d), (x + w, y, lip, d)):
            box(bx, by, bw, bd, h, rim, bevel=0.008)


def bed(x, y, w, d, crop='leaf', rows=3, plants=6, size=0.035, soil='silt', h=0.03):
    """A garden bed with plants in rows."""
    from .shapes import ball
    chance = stage.rng(f'bed{x:.2f}{y:.2f}')
    with stage.paving():
        box(x, y, w, d, h, soil, bevel=0.012)
    with stage.fragile():
        for j in range(rows):
            for i in range(plants):
                px = x + w * (i + 0.5) / plants + chance.uniform(-.008, .008)
                py = y + d * (j + 0.5) / rows + chance.uniform(-.008, .008)
                r = size * chance.uniform(0.8, 1.15)
                ball(px, py, h + r * 0.7, r, crop, rz=r * 0.85, n=8, rough=0.18, seed=i + 13 * j)


def slab(x, y, w, d, m='limeplain', h=0.016, joints=0):
    """Paving laid on the ground."""
    with stage.paving():
        if not joints:
            box(x, y, w, d, h, m, bevel=0.005)
            return
        nx, ny = max(1, round(w / joints)), max(1, round(d / joints))
        for j in range(ny):
            for i in range(nx):
                box(x + w * i / nx + 0.003, y + d * j / ny + 0.003, w / nx - 0.006, d / ny - 0.006, h, m, bevel=0.004)


def beam_ends(x, y, w, z, n, m='wood', out=0.05):
    """Ends of roof beams showing on a south wall whose face is at y."""
    for i in range(n):
        bx = x + w * (i + 0.5) / n
        rod((bx, y - 0.02, z), (bx, y + out, z), 0.014, m)


def rubble(x, y, r, m='mud', n=14, size=0.05, seed=0):
    """Broken masonry fallen in a loose heap."""
    chance = stage.rng(f'rubble{x:.2f}{y:.2f}{seed}')
    for i in range(n):
        a, q = chance.uniform(0, math.tau), r * math.sqrt(chance.random())
        s = size * chance.uniform(0.5, 1.3)
        box(x + q * math.cos(a) - s / 2, y + q * math.sin(a) * 0.7 - s / 2, s * chance.uniform(0.9, 1.7), s, s * 0.7, m,
            z=max(0, (1 - q / r) * size * 0.8), turn=chance.uniform(0, 180), tilt=chance.uniform(-25, 25), bevel=0.006)


def bricks(x, y, nx=4, ny=2, nz=3, m='mudplain', size=(0.085, 0.045, 0.035), loose=True):
    """A stack of sun-dried bricks."""
    chance = stage.rng(f'bricks{x:.2f}{y:.2f}')
    bw, bd, bh = size
    for k in range(nz):
        for j in range(ny):
            for i in range(nx):
                if loose and k == nz - 1 and chance.random() < 0.35:
                    continue
                box(x + i * (bw + 0.006) + chance.uniform(-.004, .004), y + j * (bd + 0.006), bw, bd, bh, m, z=k * (bh + 0.002), turn=chance.uniform(-4, 4), bevel=0.005)


def cut_stone(x, y, w=0.2, d=0.14, h=0.12, m='limeplain', turn=0.0, z=0.0):
    """A squared block ready to be set."""
    box(x, y, w, d, h, m, z=z, turn=turn, bevel=0.01)


def stakes(x, y, w, d, step=0.5, h=0.1):
    """Pegs and cord marking out a plot."""
    pts = [(x, y), (x + w, y), (x + w, y + d), (x, y + d), (x, y)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, round(max(abs(x1 - x0), abs(y1 - y0)) / step))
        for i in range(n):
            t = i / n
            rod((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0), (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, h), 0.012, 'woodup')
        rod((x0, y0, h * 0.7), (x1, y1, h * 0.7), 0.005, 'linen')
