# SPDX-License-Identifier: GPL-3.0-or-later
"""Looks at the finished light bodies as the game will show them: read back from the pieces that go into the files, moved by the
same sum as on the graphics chip, seen at the game's angle under the game's sun, with their shadow on the ground.

It draws with numbers only (no Blender), a few seconds for a sheet.
"""
import colorsys
import math
import os

import numpy as np
from PIL import Image, ImageDraw

from . import pose, store

OUT = os.path.abspath(os.path.join(store.HERE, '..', 'out'))
LIFT = 0.78                                                     # a height is seen 0.78 of its measure further up
SUN = np.array([-0.81, 0.53, 1.0]) / math.sqrt(0.81**2 + 0.53**2 + 1)      # the way to the sun: shadows run 0.81 right and 0.53 up for each tile of height
GROUND = np.array([176, 150, 112]) / 255
RIVER = np.array([96, 92, 66]) / 255                             # what a boat lies in on a sheet: one of the river's colours of the year


def light(hexes):
    """Colours as they are, before light falls on them."""
    c = np.array([[int(h[k:k + 2], 16) for k in (1, 3, 5)] for h in hexes], float) / 255
    return c ** 2.2


class Canvas:
    """A picture of the ground, `ppt` pixels a tile, drawn twice as fine as it is shown."""

    def __init__(self, width, height, ppt, fine=3, water=False):
        self.ppt, self.fine, self.water = ppt * fine, fine, water
        self.w, self.h = int(width * fine), int(height * fine)
        self.colour = np.tile((RIVER if water else GROUND) ** 2.2, (self.h, self.w, 1))
        self.depth = np.full((self.h, self.w), -1e9)
        self.shade = np.zeros((self.h, self.w), bool)

    def _cover(self, x, y, corners):
        """Every pixel that lies in a triangle: (triangle, row, column, three shares)."""
        px, py = x[corners], y[corners]
        x0, x1 = np.clip(np.ceil(px.min(1) - 0.5), 0, self.w).astype(int), np.clip(np.floor(px.max(1) - 0.5) + 1, 0, self.w).astype(int)
        y0, y1 = np.clip(np.ceil(py.min(1) - 0.5), 0, self.h).astype(int), np.clip(np.floor(py.max(1) - 0.5) + 1, 0, self.h).astype(int)
        wide, high = np.maximum(x1 - x0, 0), np.maximum(y1 - y0, 0)
        many = wide * high
        which = np.repeat(np.arange(len(corners)), many)
        k = np.arange(len(which)) - np.repeat(np.cumsum(many) - many, many)
        col, row = x0[which] + k % np.maximum(wide[which], 1), y0[which] + k // np.maximum(wide[which], 1)
        cx, cy = col + 0.5, row + 0.5
        ax, bx, dx = px[which].T
        ay, by, dy = py[which].T
        area = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax)
        area = np.where(np.abs(area) < 1e-12, 1e-12, area)
        u = ((bx - cx) * (dy - cy) - (by - cy) * (dx - cx)) / area
        v = ((dx - cx) * (ay - cy) - (dy - cy) * (ax - cx)) / area
        w = 1 - u - v
        inside = (u >= 0) & (v >= 0) & (w >= 0)
        return which[inside], row[inside], col[inside], np.stack([u, v, w], 1)[inside]

    def draw(self, place, normal, colour, shade, tris):
        """Points in tiles of the picture (x right, y down, z up). Shadows go on the ground, the nearest surface wins."""
        s = self.ppt
        above = np.maximum(place[:, 2], 0) if self.water else place[:, 2]
        gx, gy = (place[:, 0] + 0.81 * above) * s, (place[:, 1] - 0.53 * above) * s
        _, row, col, _ = self._cover(gx, gy, tris)
        self.shade[row, col] = True
        x, y = place[:, 0] * s, (place[:, 1] - LIFT * place[:, 2]) * s
        p = place[tris]
        flat = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        front = flat @ np.array([0, LIFT, 1.0]) > 0             # what faces the eye
        tris = tris[front]
        which, row, col, share = self._cover(x, y, tris)
        c = tris[which]
        # towards the eye: south and up
        near = ((place[:, 1] * 1.0 + place[:, 2] * LIFT)[c] * share).sum(1)
        n = (normal[c] * share[..., None]).sum(1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        open_ = (shade[c] * share).sum(1)
        col0 = (colour[c] * share[..., None]).sum(1)
        sun = np.maximum(n @ SUN, 0)
        sky = 0.5 + 0.5 * n[:, 2]
        lit = sun[:, None] * np.array([1.22, 1.12, 0.94]) * (0.35 + 0.65 * open_[:, None])
        lit += (sky * open_)[:, None] * np.array([0.30, 0.36, 0.46]) + ((1 - sky) * open_)[:, None] * np.array([0.16, 0.13, 0.09])
        order = np.argsort(near, kind='stable')
        row, col, near = row[order], col[order], near[order]
        better = near > self.depth[row, col]
        self.depth[row[better], col[better]] = near[better]
        final = np.abs(self.depth[row, col] - near) < 1e-12
        seen = (col0 * lit)[order][final]
        if self.water:                                          # a hand's breadth down nothing is seen any more
            high = (place[:, 2][c] * share).sum(1)[order][final]
            clear = np.where(high < 0, 0.72 * np.exp(np.minimum(high, 0) / 0.028), 1.0)[:, None]
            seen = seen * clear + RIVER ** 2.2 * (1 - clear)
        self.colour[row[final], col[final]] = seen

    def picture(self):
        c = self.colour.copy()
        ground = self.depth < -1e8
        c[ground & self.shade] *= (0.42, 0.45, 0.53)
        f = self.fine
        c = c.reshape(self.h // f, f, self.w // f, f, 3).mean((1, 3))
        return Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8))


def patches(place, pied, seed, colour, second):
    """Coats that differ from beast to beast: a stand-in for the patches that the graphics chip lays."""
    if pied <= 0:
        return colour
    rng = np.random.default_rng(seed)
    k, turn = rng.normal(size=(5, 3)) * 24, rng.uniform(0, 6.28, 5)
    v = np.sin(place @ k.T + turn).sum(1)
    cut = np.quantile(v, 1 - pied)
    return np.where((v > cut)[:, None], second, colour)


def put(canvas, mesh, moves, colours, at, heading, pied=0.0, seed=1, size=1.0, up=0.0):
    """Draws one figure with its feet at `at` (tiles in the picture) and `up` above the ground, facing `heading` degrees (0 east, 90 south)."""
    one, two = mesh.bones.T
    w = mesh.weight[:, None]
    place = pose.apply(moves, one, mesh.place) * w + pose.apply(moves, two, mesh.place) * (1 - w)
    still = moves.copy()
    still[:, 0] = 0
    normal = pose.apply(still, one, mesh.normal) * w + pose.apply(still, two, mesh.normal) * (1 - w)
    a = math.radians(heading)
    turn = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    table = light([*colours, *mesh.colours])
    colour = table[mesh.part]
    coat = mesh.part == 0
    colour[coat] = patches(mesh.place[coat], pied, seed, colour[coat], table[1])
    canvas.draw(place @ turn.T * size + (at[0], at[1], up), normal @ turn.T, colour, mesh.shade, mesh.tris)
    return place


def pieces():
    """Everything there is: the files, and over them what lies in the cache."""
    have = store.read()
    for kind, group, name, data in store.kept():
        have.setdefault(group, {'rigs': {}, 'acts': {}, 'models': {}})[kind + 's'][name] = data
    return have


def find(name):
    have = pieces()
    for group, s in have.items():
        if name in s['models']:
            m = s['models'][name]
            acts = {k.split(':')[1]: a for k, a in s['acts'].items() if k.split(':')[0] == m['rig']}
            return group, m, acts, s
    raise SystemExit(f'there is no body {name}')


def sheet(name, colours, pied=0.0, acts=None, ppt=160, moments=6, headings=(35, 145, 215, 325), level='near', out=None, carried=()):
    """One row for each act: some moments from one side, then the first from others; and all of it small, at true size."""
    group, m, have, s = find(name)
    mesh = m[level] or m['near']
    things = [s['models'][c] for c in carried]
    names = [a for a in (acts or sorted(have, key=lambda a: (a != 'stand', a != 'walk', a))) if a in have]
    reach = 0.0
    boxes = {}
    for a in names:
        rows = have[a]['moves'].astype(float)
        lo, hi = np.full(3, 9.0), np.full(3, -9.0)
        for r in rows:
            p = pose.apply(r, mesh.bones[:, 0], mesh.place)
            lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
        boxes[a] = lo, hi
        reach = max(reach, np.abs(np.stack([lo, hi])[:, :2]).max(), )
    tall = max(b[1][2] for b in boxes.values())
    cell = max(reach * 2.05, 0.02)
    up = LIFT * tall + reach * 0.75
    row_h = up + reach * 0.75
    cols = moments + len(headings)
    label = 13
    W, H = int(cell * ppt), int(row_h * ppt)
    page = Image.new('RGB', (W * cols, (H + label) * len(names)), (90, 80, 66))
    draw = ImageDraw.Draw(page)
    low = []
    for i, a in enumerate(names):
        rows, once = have[a]['moves'].astype(float), have[a]['once']
        big = Canvas(W * cols, H, ppt)
        for k in range(cols):
            t = (k / max(1, moments - 1) if once else k / moments) if k < moments else (0.0 if not once else 1.0)
            h = headings[0] if k < moments else headings[k - moments]
            if k < moments:
                h = 0 if i % 2 == 0 else 20
            moves = pose.blend(rows, t, once)
            where = ((k + 0.5) * cell, up)
            p = put(big, mesh, moves, colours, where, h, pied)
            for c in things:
                put(big, c[level] or c['near'], moves, colours, where, h)
            deep = int(p[:, 2].argmin())
            low.append((p[deep, 2], a, round(t, 2), s['rigs'][m['rig']][mesh.bones[deep, 0]]))
        page.paste(big.picture(), (0, i * (H + label) + label))
        e = have[a]
        draw.text((3, i * (H + label)), f'{a}   {len(rows)} moments   ' + (f'stride {e["stride"] * 4.6:.2f} m' if e['stride'] else f'{e["ms"]} ms') + ('   once' if once else '')
                  + f'   lowest {min(v for v, b, *_ in low if b == a) * 460:.1f} cm ({min(q for q in low if q[1] == a)[3]})', fill=(250, 240, 220))
    # true sizes
    strips = []
    for small in (64, 32):
        w = page.width
        n = min(int(w / (cell * small)), 4 * len(names))
        c = Canvas(w, int(row_h * small), small)
        for k in range(n):
            a = names[k % len(names)]
            rows = have[a]['moves'].astype(float)
            moves = pose.blend(rows, (k * 0.37) % 1, have[a]['once'])
            where, h = ((k + 0.5) * cell, up), headings[(k // len(names) + k) % len(headings)]
            put(c, (m['far'] or m['near']) if small == 32 else mesh, moves, colours, where, h, pied)
            for q in things:
                put(c, (q['far'] or q['near']) if small == 32 else q['near'], moves, colours, where, h)
        strips.append(c.picture())
    whole = Image.new('RGB', (page.width, page.height + sum(s.height for s in strips)))
    whole.paste(page, (0, 0))
    y = page.height
    for s_ in strips:
        whole.paste(s_, (0, y))
        y += s_.height
    path = out or os.path.join(OUT, f'live-{name}.png')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    whole.save(path)
    return path, min(low)


# Who has which place on a boat, what he does there, and what he holds. Rowers and paddlers squat while the boat has no act of theirs.
CREW = {
    'row': ('worker', 'row', None), 'paddle': ('early-man', 'paddle', 'paddle'), 'paddle-left': ('early-man', 'paddle-left', 'paddle-left'),
    'steer': ('worker', 'steer', 'oar'), 'steer-left': ('worker', 'steer-left', 'oar-left'), 'helm': ('worker', 'helm', None), 'helms': ('worker', 'helms', None),
    'look': ('man', 'sound', 'pole'), 'pole': ('worker', 'pole', 'pole'), 'haul': ('worker', 'haul', None), 'roof': ('worker', 'braces', None),
    'lie': ('worker', 'sleep', None), 'cabin': ('worker', 'sleep', None), 'deck': ('man', 'squat', None), 'fish': ('early-man', 'spear', 'fishspear'),
}
STROKES = ('row', 'paddle', 'paddle-left')
BY_REQUEST = ('pole', 'haul', 'lie', 'cabin')                       # places that the same men take at other times


def aboard(name, act, colours, carried=(), roles=None, ppt=150, headings=(0, 90, 180, 270), times=(0.0,), out=None, level='near', wide=None):
    """A boat on the water with its crew in their places: one column for each heading, one row for each moment of the act."""
    group, m, have, s = find(name)
    folk = pieces()['people']
    mine = have.get(act, have['stand'])                            # a boat that is paddled has no oars of its own
    things = [s['models'][c] for c in carried]
    long = wide or max(m['box'][:2]) * 1.12
    tall = max([m['box'][2]] + [c['box'][2] for c in things])
    W, H = int(long * ppt), int((long * 0.98 + LIFT * tall * 0.9) * ppt)
    page = Image.new('RGB', (W * len(headings), H * len(times)))
    for i, t in enumerate(times):
        for k, h in enumerate(headings):
            c = Canvas(W, H, ppt, water=True)
            at = (long / 2, H / ppt - long * 0.49)
            for body in (m, *things):                              # a sail has bones of its own, and acts of the same names
                a = mine if body is m else s['acts'].get(f'{body["rig"]}:{act}') or s['acts'][body['rig'] + ':stand']
                put(c, body[level] or body['near'], pose.blend(a['moves'].astype(float), t, a['once']), colours, at, h)
            a = math.radians(h)
            for n, (role, x, y, z, turn) in enumerate(m['seats']):
                if role not in CREW or (role in BY_REQUEST if roles is None else role not in roles):
                    continue
                who, busy, tool = CREW[role]
                man = folk['models'][who]
                deed = 'squat' if role in STROKES and act not in STROKES else busy
                key = f'{man["rig"]}:{deed}'
                d = folk['acts'].get(key) or folk['acts'][f'{man["rig"]}:stand']
                own = t if deed in STROKES else (t + 0.37 * n) % 1
                spot = at[0] + x * math.cos(a) - y * math.sin(a), at[1] + x * math.sin(a) + y * math.cos(a)
                p = pose.blend(d['moves'].astype(float), own, 0)
                dress = [['#7a4a30', '#1f1712', '#d9d0bc', '#c9bca0'], ['#6d4029', '#1f1712', '#cfc4ab', '#b9a988'], ['#83523a', '#241a14', '#e0d7c4', '#c9bca0']][n % 3]
                put(c, man[level] or man['near'], p, dress, spot, h + turn, up=z)
                if tool and deed == busy and tool in folk['models']:
                    q = folk['models'][tool]
                    put(c, q['near'], p, dress, spot, h + turn, up=z)
            page.paste(c.picture(), (k * W, i * H))
    path = out or os.path.join(OUT, f'aboard-{name}.png')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    page.save(path)
    return path


def tone(hexed, by):
    """A colour a little lighter or darker."""
    r, g, b = (int(hexed[k:k + 2], 16) / 255 for k in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    return '#' + ''.join(f'{round(v * 255):02x}' for v in colorsys.hls_to_rgb(h, min(1, max(0, l * by)), s))
