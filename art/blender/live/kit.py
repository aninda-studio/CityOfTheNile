# SPDX-License-Identifier: GPL-3.0-or-later
"""Bodies on bones.

    OX = Rig('beasts', 'ox', [('root', None, (0, 0, 0.2)), ('chest', 'root', (0.1, 0, 0.2)), …])

    @OX.act('stand', moments=8, ms=5200)        # one function call for each moment, t runs from 0 to 1
    def stand(p, t): …                          # p: a Pose (pose.py)

    @body(OX, 'ox', near=700, far=180)
    def ox(b):                                  # b: a Body
        b.cone('chest', (0.1, 0, 0.2), (0.0, 0, 0.2), 0.05)

The resting body faces x, its right-hand side is y, z is up, its feet stand at z = 0; all in tiles. Every
bone has a joint, the point it turns about, and lies unturned in the resting body, however it points there.
Parts 0 to 3 take the figure's own four colours; any other part is a colour, '#rrggbb'.
"""
import numpy as np

from . import mesh
from .store import OWN, Mesh

RIGS = {}                # (set, name): Rig
BODIES = {}              # (set, name): dict


class Rig:
    """A skeleton: [(bone, parent or None, joint)], parents first. `soles`: {bone: [points that touch the
    ground]}, by which the check knows a planted foot. `poles`: {bone: the way the joint at its far end points in
    the resting body}, forward if not told (a knee; an elbow points back); a name without R or L stands for both.

    `centred`: its bodies are measured from the middle between the feet, but the game is to put them on their places by the
    middle between tail and nose (`_ahead`). For whoever stands on four feet; a bird keeps its feet where it perches."""

    def __init__(self, group, name, bones, soles=None, poles=None):
        self.group, self.name = group, name
        self.bones = [b[0] for b in bones]
        self.number = {b: k for k, b in enumerate(self.bones)}
        self.parent = [None if b[1] is None else self.number[b[1]] for b in bones]
        self.joint = np.array([b[2] for b in bones], float)
        self.soles = {b: np.atleast_2d(np.asarray(p, float)) for b, p in (soles or {}).items()}
        self.height = 0.3                       # for the check of planted feet: height of the whole body
        self.poles = dict(poles or {})
        self.centred = False
        self.acts = {}
        if any(p is not None and p >= k for k, p in enumerate(self.parent)):
            raise ValueError(f'{name}: a bone stands before its parent')
        RIGS[group, name] = self

    def __getitem__(self, bone):
        """Where the joint of a bone lies in the resting body."""
        return self.joint[self.number[bone]]

    def pole(self, bone):
        return self.poles.get(bone, self.poles.get(bone.rstrip('RL'), (1, 0, 0)))

    def act(self, name, moments=8, ms=0, stride=0.0, once=False):
        """Registers an act. `ms`: length of a cycle for what stays in place; `stride`: ground covered by a cycle."""
        def keep(fn):
            self.acts[name] = dict(fn=fn, moments=moments, ms=ms, stride=stride, once=once, module=fn.__module__)
            return fn
        return keep


def body(rig, name, near=700, far=180, kind='body', mirror=True):
    """Registers a body; `mirror`: its two sides are alike, so only one is described and it is made twice as fine."""
    def keep(fn):
        BODIES[rig.group, name] = dict(fn=fn, rig=rig, near=near, far=far, kind=kind, mirror=mirror, module=fn.__module__)
        return fn
    return keep


class Body:
    """Collects flesh (`cone`) in layers and thin things (`tube`, `sheet`, `solid`), and makes meshes of them.

    With `mirror` give what lies in the middle or on the right (y >= 0): the left comes by itself, and a
    bone whose name ends in R is changed for the one that ends in L.
    """

    def __init__(self, rig, mirror=True, cell=0.005, soft=0.012):
        self.rig, self.mirror = rig, mirror
        self.colours = []
        self.layers = []
        self.thin = []                          # (function of fineness -> pieces)
        self.paints = []
        self.breeze = []
        self.seats = []                         # places for others on this body: the crew of a boat
        self.layer(cell, soft)

    # -------------------------------------------------------- saying what is there

    def layer(self, cell=0.005, soft=0.012, cuts=(), part=0, over=None):
        """Begins another skin, such as a cloth over the body. `cell`: the finest detail it can have. `over`: how far
        under this skin the layers before it are left out, because nobody can see them."""
        self.layers.append(dict(cones=[], dents=[], cell=cell, soft=soft, cuts=list(cuts), part=part, over=over))

    def part(self, p):
        if isinstance(p, int):
            return p
        if p not in self.colours:
            self.colours.append(p)
        return OWN + self.colours.index(p)

    def cone(self, bone, a, b, r1, r2=None, flat=None, part=None, fine=1.0, soft=None, chain=None):
        """Flesh from a to b, r1 thick (half) at a and r2 at b. `flat`: (axis, share), or a number: that much narrower
        from side to side. `chain`: a name that cones following one another end to end have in common: they join without a hump."""
        layer = self.layers[-1]
        flat = ((0, 1, 0), flat) if isinstance(flat, (int, float)) else flat
        part = layer['part'] if part is None else part
        layer['cones'].append(mesh.Cone(a, b, r1, r1 if r2 is None else r2, flat, self.rig.number[bone], self.part(part), fine, soft, chain))

    def pair(self, bone, a, b, r1, r2=None, flat=None, part=None, fine=1.0, soft=None):
        """The same on both sides, for flesh near the middle (y > 0) that must melt into its fellow."""
        self.cone(bone, a, b, r1, r2, flat, part, fine, soft)
        turn = lambda p: (p[0], -p[1], p[2])
        if isinstance(flat, tuple):
            flat = (turn(flat[0]), flat[1])
        self.cone(self._other(bone), turn(a), turn(b), r1, r2, flat, part, fine, soft)

    def dent(self, a, b, r1, r2=None, soft=None):
        """Hollows the skin out."""
        self.layers[-1]['dents'].append(mesh.Cone(a, b, r1, r1 if r2 is None else r2, None, 0, 0, 1, soft))

    def paint(self, part, where):
        """Gives the skin of the layer begun last another part where where(points) is true; points (n, 3)."""
        self.paints.append((len(self.layers) - 1, self.part(part), where))

    def wind(self, how):
        """how(points) gives for each point how far the wind moves it, 0 to 1; the greatest answer counts."""
        self.breeze.append(how)

    def _other(self, bone):
        return bone[:-1] + 'L' if bone.endswith('R') and bone[:-1] + 'L' in self.rig.number else bone

    def tube(self, bones, line, r, part=0, sides=6, wind=0.0, both=False, flat=None, far=True, tip=True, closed=False):
        """A few-sided tube along a line: a horn, a tail, a cord. `bones`: one name, or one for each point of the line.
        `r`: half its thickness, one number or one for each point. `flat`: (axis, share). `both`: also on the left.
        `wind`: one number or one for each point. `far`: whether the plain body has it too. `tip`: it runs out to a point
        at the end. `closed`: its root is seen too, and does not sit in the body. `far='only'`: the plain body alone has it (so for all thin parts)."""
        self._thin(dict(what='tube', bones=bones, line=np.asarray(line, float), r=r, part=part, sides=sides, wind=wind, flat=flat, far=far, tip=tip, closed=closed), both)

    def sheet(self, bones, rows, part=0, wind=0.0, both=False, far=True, two=True):
        """A thin sheet through rows of points, each as long as the next: an ear, a hem, feathers. `bones`: one name or one for each
        row; `wind`: one number or one for each row. `two`: seen from both sides; if not, from above when the rows run from left to right (y rising)
        and follow one another backward (x falling)."""
        self._thin(dict(what='sheet', bones=bones, rows=np.asarray(rows, float), part=part, wind=wind, far=far, two=two), both)

    def solid(self, bone, points, faces, part=0, both=False, far=True, smooth=False, wind=0.0):
        """Points and flat faces (seen from outside when they run as the hands of a clock on (x, y) seen from above… see mesh.py).
        `part`: one colour, or a list with one for each point: between two of them the colour changes slowly."""
        self._thin(dict(what='solid', bones=bone, points=np.asarray(points, float), faces=faces, part=part, far=far, smooth=smooth, wind=wind), both)

    def lathe(self, bone, middle, profile, part=0, sides=12, axis=(0, 0, 1), far=True, wind=0.0, smooth=True):
        """A turned thing such as a jar: profile [(half thickness, height)], from the bottom up, along `axis` from `middle`."""
        self._thin(dict(what='lathe', bones=bone, middle=np.asarray(middle, float), profile=profile, part=part, sides=sides, axis=np.asarray(axis, float), far=far, wind=wind, smooth=smooth), False)

    def _thin(self, d, both):
        d['part'] = [self.part(p) for p in d['part']] if isinstance(d['part'], list) else self.part(d['part'])
        self.thin.append((d, 1))
        if both:
            self.thin.append((d, -1))

    def seat(self, role, x, y, z, turn=0, rise=0):
        """A place for somebody of a boat's crew: his feet at (x, y, z) of the resting body, turned to its right by `turn` degrees. `rise`: for
        whoever lies there, by how many degrees the deck rises to the bow."""
        place = [role, float(x), float(y), float(z), float(turn)]
        self.seats.append(place + [float(rise)] if rise else place)

    # -------------------------------------------------------- making the mesh

    def make(self, near, far):
        thin = {level: self._thin_meshes(level) for level in ('near', 'far')}
        want = {'near': near} | ({'far': far} if far else {})
        rooms = []
        for level in want:
            rooms.append(want[level] - sum(len(t['tris']) for t in thin[level]))
            if self.layers[0]['cones'] and rooms[-1] < 24:
                raise ValueError(f'{level}: the thin parts alone take {want[level] - rooms[-1]} of {want[level]} triangles')
        skins = self._skins()
        reduced = self._reduced(skins, rooms) if skins else [None] * len(want)
        out = {level: self._finish(([r] if r else []) + thin[level]) for level, r in zip(want, reduced)}
        return out['near'], out.get('far')

    def _skins(self):
        """All layers as one fine net."""
        layers = [(l, mesh.Layer(l['cones'], l['soft'], l['cell'], l['cuts'], l['dents'])) for l in self.layers if l['cones']]
        out = []
        for k, (l, skin) in enumerate(layers):
            points, tris = skin.net(self.mirror)
            for other, cover in layers[k + 1:]:
                if other['over'] is not None:
                    hidden = cover.field(points) < -other['over']
                    tris = tris[~hidden[tris].all(1)]
            points, tris = mesh.tidied(points, mesh.whole(points, tris))
            near = np.stack([c.away(points) for c in skin.cones], 1)
            first = near.argmin(1)
            weights = self._weights(near, skin.cones, points)
            middle = points[tris].mean(1)
            part = np.array([c.part for c in skin.cones])[np.stack([c.away(middle) for c in skin.cones], 1).argmin(1)]
            index = self.layers.index(l)
            for at, p, where in self.paints:
                if at == index:
                    part = np.where(where(middle), p, part)
            thick = np.array([max(min(c.r1, c.r2), 0.5 * max(c.r1, c.r2)) * (c.flat[1] if c.flat else 1) for c in skin.cones])[first]
            fine = np.array([c.fine for c in skin.cones])[first]
            out.append(dict(skin=skin, points=points, tris=tris, part=part, weights=weights, thick=thick, fine=fine))
        return out

    def _weights(self, near, cones, points):
        """How far each point hangs on each bone: stiff along a limb, soft over a joint. The nearer a bone's flesh, the
        greater its hold; the measure is the thickness of the limb, so that a thick joint bends over a longer stretch."""
        names = len(self.rig.bones)
        away = np.full((len(points), names), np.inf)
        thick = np.zeros((len(points), names))
        for k, c in enumerate(cones):
            better = near[:, k] < away[:, c.bone]
            away[better, c.bone] = near[better, k]
            thick[better, c.bone] = (c.r1 + c.r2) / 2
        least = away.min(1, keepdims=True)
        r = thick[np.arange(len(points)), away.argmin(1)][:, None]
        w = np.exp(-np.minimum((away - least) / (0.16 * r), 60))
        w[w < 0.02] = 0
        return w / w.sum(1, keepdims=True)

    def _reduced(self, skins, rooms):
        """The skins as plain as the numbers of triangles in `rooms` ask, one body for each."""
        at, points, tris, part, weights, thick, fine, which = 0, [], [], [], [], [], [], []
        for k, s in enumerate(skins):
            points.append(s['points'])
            tris.append(s['tris'] + at)
            part.append(s['part'] + 1000 * k)               # layers never melt into one another
            weights.append(s['weights'])
            thick.append(s['thick'])
            fine.append(s['fine'])
            at += len(s['points'])
        half = 2 if self.mirror else 1
        plain = mesh.reduce(np.concatenate(points), np.concatenate(tris), np.concatenate(part).tolist(), [r // half for r in rooms],
                            np.concatenate(fine), np.concatenate(weights), self.mirror, np.concatenate(thick))
        return [self._parted(skins, *p) for p in plain]

    def _parted(self, skins, net, part):
        points, tris = net
        # each part has its own points, so that colours meet in a line; normals and weights come from the field itself
        out = dict(place=[], normal=[], weights=[], part=[], tris=[])
        at = 0
        for p in sorted(set(part.tolist())):
            mine, faces = mesh.tidied(points, tris[part == p])
            s = skins[p // 1000]
            near = np.stack([c.away(mine) for c in s['skin'].cones], 1)
            normal = s['skin'].normals(mine)
            flat = np.cross(mine[faces[:, 1]] - mine[faces[:, 0]], mine[faces[:, 2]] - mine[faces[:, 0]])
            around = np.zeros_like(mine)
            for k in range(3):
                np.add.at(around, faces[:, k], flat)
            around /= np.maximum(np.linalg.norm(around, axis=1, keepdims=True), 1e-15)
            wrong = (normal * around).sum(1) < 0.25
            normal[wrong] = around[wrong]
            weights = self._weights(near, s['skin'].cones, mine)
            if self.mirror:
                middle = mine[:, 1] == 0
                normal[middle, 1] = around[middle, 1] = 0
                lost = np.linalg.norm(normal, axis=1) < 0.05            # a fold right on the middle line
                normal[lost] = around[lost] + (0, 0, -1e-6)
                normal /= np.linalg.norm(normal, axis=1, keepdims=True)
                mine, normal, weights, faces = self._doubled(mine, normal, weights, faces)
            out['place'].append(mine)
            out['normal'].append(normal)
            out['weights'].append(weights)
            out['part'].append(np.full(len(mine), p % 1000))
            out['tris'].append(faces + at)
            at += len(mine)
        return {k: np.concatenate(v) for k, v in out.items()} | {'wind': np.zeros(at)}

    def _swap(self):
        return np.array([self.rig.number[self._other(b)] if b.endswith('R') else self.rig.number[b[:-1] + 'R'] if b.endswith('L') and b[:-1] + 'R' in self.rig.number else k
                         for k, b in enumerate(self.rig.bones)])

    def _doubled(self, place, normal, weights, faces):
        """Adds the left half."""
        off = np.flatnonzero(place[:, 1] != 0)
        number = np.arange(len(place))
        number[off] = len(place) + np.arange(len(off))
        turn = np.array([1, -1, 1])
        return (np.concatenate([place, place[off] * turn]), np.concatenate([normal, normal[off] * turn]),
                np.concatenate([weights, weights[off][:, self._swap()]]), np.concatenate([faces, number[faces][:, ::-1]]))

    def _thin_meshes(self, level):
        out = []
        for d, side in self.thin:
            if not d['far'] if level == 'far' else d['far'] == 'only':
                continue
            m = getattr(self, '_' + d['what'])(d, level)
            if side < 0:
                m['place'], m['normal'] = m['place'] * (1, -1, 1), m['normal'] * (1, -1, 1)
                m['tris'], m['weights'] = m['tris'][:, ::-1], m['weights'][:, self._swap()]
            out.append(m)
        return out

    def _rows(self, value, n):
        value = [value] * n if isinstance(value, (int, float, str)) else list(value)
        if len(value) != n:
            raise ValueError(f'{len(value)} values for {n} points')
        return value

    def _hang(self, bones):
        """Weights from names; a pair ('head', 'neck', 0.7) hangs seven parts in ten on the first."""
        w = np.zeros((len(bones), len(self.rig.bones)))
        for k, b in enumerate(bones):
            if isinstance(b, tuple):
                w[k, self.rig.number[b[0]]] += b[2]
                w[k, self.rig.number[b[1]]] += 1 - b[2]
            else:
                w[k, self.rig.number[b]] = 1
        return w

    def _tube(self, d, level):
        line, n = d['line'], len(d['line'])
        bones, r, wind = self._rows(d['bones'], n), self._rows(d['r'], n), self._rows(d['wind'], n)
        sides = d['sides']
        if level == 'far':
            sides = 3
            if n > 3:                                       # every second ring will do
                keep = sorted({0, n - 1, *range(2, n, 2)})
                line, bones, r, wind, n = line[keep], [bones[k] for k in keep], [r[k] for k in keep], [wind[k] for k in keep], len(keep)
        way = np.gradient(line, axis=0)
        way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-12)
        # one ring after the other, without a twist between them
        ref = np.array([0, 1.0, 0]) if abs(way[0][1]) < 0.9 else np.array([1.0, 0, 0])
        place, normal, weights, breeze, tris = [], [], [], [], []
        hang = self._hang(bones)
        last = n - 1 if d['tip'] else n
        for k in range(last):
            u = ref - way[k] * (ref @ way[k])
            u /= np.linalg.norm(u)
            v = np.cross(way[k], u)
            ref = u
            for i in range(sides):
                a = 2 * np.pi * (i + 0.5 * (sides == 4)) / sides
                out = np.cos(a) * u + np.sin(a) * v
                shift = out * r[k]
                if d['flat']:
                    axis, share = np.asarray(d['flat'][0], float), d['flat'][1]
                    axis = axis / np.linalg.norm(axis)
                    shift = shift - axis * (shift @ axis) * (1 - share)
                    out = out + axis * (out @ axis) * (1 / share - 1)
                    out /= np.linalg.norm(out)
                place.append(line[k] + shift)
                normal.append(out)
                weights.append(hang[k])
                breeze.append(wind[k])
        for k in range(last - 1):
            for i in range(sides):
                a, b = k * sides + i, k * sides + (i + 1) % sides
                tris += [(a, b, b + sides), (a, b + sides, a + sides)]
        for k, sign in ((0, -1), (n - 1, 1)) if d['closed'] else ((n - 1, 1),):
            tip = len(place)
            place.append(line[k])
            normal.append(way[k] * sign)
            weights.append(hang[k])
            breeze.append(wind[k])
            row = 0 if sign < 0 else (last - 1) * sides
            for i in range(sides):
                a, b = row + i, row + (i + 1) % sides
                tris.append((b, a, tip) if sign < 0 else (a, b, tip))
        return self._piece(place, normal, weights, breeze, d['part'], tris)

    def _piece(self, place, normal, weights, wind, part, tris):
        return dict(place=np.array(place, float), normal=np.array(normal, float), weights=np.array(weights, float), wind=np.array(wind, float),
                    part=np.array(part, int) if isinstance(part, list) else np.full(len(place), part), tris=np.array(tris, int).reshape(-1, 3))

    def _sheet(self, d, level):
        rows = d['rows']
        n, m = rows.shape[:2]
        bones, wind = self._rows(d['bones'], n), self._rows(d['wind'], n)
        if level == 'far' and n > 3:
            keep = sorted({0, n - 1, *range(0, n, 2)})
            rows, bones, wind, n = rows[keep], [bones[k] for k in keep], [wind[k] for k in keep], len(keep)
        if level == 'far' and m > 3:
            keep = sorted({0, m - 1, *range(0, m, 2)})
            rows, m = rows[:, keep], len(keep)
        place = rows.reshape(-1, 3)
        hang = np.repeat(self._hang(bones), m, 0)
        breeze = np.repeat(np.asarray(wind, float), m)
        tris = []
        for i in range(n - 1):
            for j in range(m - 1):
                a, b, c, e = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
                tris += [(a, b, c), (a, c, e)]
        tris = np.array([t for t in tris if np.linalg.norm(np.cross(place[t[1]] - place[t[0]], place[t[2]] - place[t[0]])) > 1e-12], int)
        flat = np.cross(place[tris[:, 1]] - place[tris[:, 0]], place[tris[:, 2]] - place[tris[:, 0]])
        normal = np.zeros_like(place)
        for k in range(3):
            np.add.at(normal, tris[:, k], flat)
        normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-15)
        normal[np.linalg.norm(normal, axis=1) < 0.5] = (0, 0, 1)
        if d['two']:
            tris = np.concatenate([tris, tris[:, ::-1] + len(place)])
            place, normal, hang, breeze = np.concatenate([place] * 2), np.concatenate([normal, -normal]), np.concatenate([hang] * 2), np.concatenate([breeze] * 2)
        return self._piece(place, normal, hang, breeze, d['part'], tris)

    def _solid(self, d, level):
        place, normal, tris = [], [], []
        points = d['points']
        middle = points.mean(0)
        for f in d['faces']:
            c = points[list(f)]
            n = np.cross(c[1] - c[0], c[2] - c[0])
            n /= np.linalg.norm(n)
            at = len(place)
            place += list(c)
            normal += [(p - middle) / np.linalg.norm(p - middle) for p in c] if d['smooth'] else [n] * len(c)
            tris += [(at, at + k, at + k + 1) for k in range(1, len(c) - 1)]
        w = self._hang([d['bones']] * len(place))
        part = [d['part'][k] for f in d['faces'] for k in f] if isinstance(d['part'], list) else d['part']
        return self._piece(place, normal, w, [d['wind']] * len(place), part, tris)

    def _lathe(self, d, level):
        sides = d['sides'] if level == 'near' else max(5, d['sides'] // 2)
        axis = d['axis'] / np.linalg.norm(d['axis'])
        ref = np.array([1.0, 0, 0]) if abs(axis[0]) < 0.9 else np.array([0, 1.0, 0])
        u = np.cross(axis, ref)
        u /= np.linalg.norm(u)
        v = np.cross(axis, u)
        prof = np.asarray(d['profile'], float)
        slope = np.gradient(prof, axis=0)
        place, normal, tris = [], [], []
        for (r, h), (dr, dh) in zip(prof, slope):
            for i in range(sides):
                a = 2 * np.pi * i / sides
                out = np.cos(a) * u + np.sin(a) * v
                n = out * dh - axis * dr
                place.append(d['middle'] + out * r + axis * h)
                normal.append(n / max(np.linalg.norm(n), 1e-12))
        for k in range(len(prof) - 1):
            for i in range(sides):
                a, b = k * sides + i, k * sides + (i + 1) % sides
                if prof[k][0] > 1e-9:
                    tris.append((a, b, b + sides))
                if prof[k + 1][0] > 1e-9:
                    tris.append((a, b + sides, a + sides))
        w = self._hang([d['bones']] * len(place))
        return self._piece(place, normal, w, [d['wind']] * len(place), d['part'], tris)

    def _finish(self, pieces):
        at, tris = 0, []
        for p in pieces:
            tris.append(p['tris'] + at)
            at += len(p['place'])
        tris = np.concatenate(tris)
        j = {k: np.concatenate([p[k] for p in pieces]) for k in ('place', 'normal', 'weights', 'wind', 'part')}
        place, w = j['place'], j['weights']
        tris = mended(place, tris)
        wind = j['wind']
        for how in self.breeze:
            wind = np.maximum(wind, how(place))
        if w.shape[1] == 1:                                         # a thing with one bone: the second is nobody's
            w = np.concatenate([w, np.zeros_like(w)], 1)
        order = np.argsort(-w, axis=1, kind='stable')[:, :2]
        two = np.take_along_axis(w, order, 1)
        share = two[:, 0] / two.sum(1)
        order[two[:, 1] <= 0.004, 1] = order[two[:, 1] <= 0.004, 0]
        reach = 0.45 * float((place.max(0) - place.min(0)).max())
        shade = mesh.folds(place, j['normal'], place[tris], reach)
        return Mesh(place, wind, j['normal'], shade, order, share, j['part'], tris, self.colours)


def mended(place, tris):
    """Triangles without any breadth (three points in one line) are turned over into their neighbour across the long side. Just
    leaving them out would open a slit there as soon as the skin bends."""
    tris = [list(map(int, t)) for t in tris]
    area = lambda t: np.linalg.norm(np.cross(place[t[1]] - place[t[0]], place[t[2]] - place[t[0]]))
    spot = lambda i: tuple(np.round(place[i], 6))
    for n in [k for k, t in enumerate(tris) if area(t) < 1e-9]:
        t = tris[n]
        if len({spot(i) for i in t}) < 3:
            tris[n] = None
            continue
        k = max(range(3), key=lambda q: np.linalg.norm(place[t[q]] - place[t[q - 1]]))
        a, b, m = t[k - 1], t[k], t[(k + 1) % 3]                # the long side runs from a to b, m lies on it
        for o, u in enumerate(tris):
            if u is None or o == n or area(u) < 1e-9:
                continue
            q = next((q for q in range(3) if spot(u[q - 1]) == spot(b) and spot(u[q]) == spot(a)), None)
            if q is not None:
                c = u[(q + 1) % 3]
                tris[n], tris[o] = [m, u[q], c], [u[q - 1], m, c]
                break
    return np.array([t for t in tris if t is not None], dtype=np.int64)


def _ahead(rig, mesh):
    """How far (tiles) before the middle between its feet the middle of the standing beast lies, from tail to nose, because of its neck and head.
    The lives reckon that everybody reaches as far before its place as behind it: so much is kept clear of fences, troughs and neighbours."""
    from . import pose
    first, last = 9.0, -9.0
    for moves in pose.moments(rig, 'stand')[0]['moves'].astype(float):
        w = mesh.weight[:, None]
        x = (pose.apply(moves, mesh.bones[:, 0], mesh.place) * w + pose.apply(moves, mesh.bones[:, 1], mesh.place) * (1 - w))[:, 0]
        first, last = min(first, x.min()), max(last, x.max())
    return float(first + last) / 2


def build(group, name):
    """The body as it is kept (store.py)."""
    d = BODIES[group, name]
    b = Body(d['rig'], d['mirror'])
    d['fn'](b)
    near, far = b.make(d['near'], d['far'])
    size = near.place.max(0) - near.place.min(0)
    ahead = _ahead(d['rig'], near) if d['rig'].centred and d['kind'] == 'body' else 0.0
    return dict(rig=d['rig'].name, kind=d['kind'], near=near, far=far, box=[float(v) for v in size], ahead=ahead, seats=b.seats)
