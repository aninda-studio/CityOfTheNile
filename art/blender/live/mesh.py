# SPDX-License-Identifier: GPL-3.0-or-later
"""Skins as fields of distances, cut into triangles, and made plain enough for a telephone.

All of it is numbers only (no Blender scene), so it runs in any process and gives the same body every time.
Triangles are seen from outside when cross(b - a, c - a), worked out on (x, y, z) as they stand, points out.
"""
import heapq

import numpy as np


# ---------------------------------------------------------------- the field

class Cone:
    """A bone's flesh: a rounded cone from a to b. `flat`: (axis, share), pressed to that share of its breadth
    along the axis. `bone`, `part`: numbers. `fine`: how much more than others it is worth its triangles. `chain`: the name of the row it belongs to."""

    def __init__(self, a, b, r1, r2, flat, bone, part, fine, soft, chain=None):
        self.a, self.b, self.r1, self.r2 = np.asarray(a, float), np.asarray(b, float), float(r1), float(r2)
        self.flat = None if flat is None else (np.asarray(flat[0], float) / np.linalg.norm(flat[0]), float(flat[1]))
        self.bone, self.part, self.fine, self.soft, self.chain = bone, part, fine, soft, chain

    def away(self, p):
        """Distance of the points p from the surface of this cone, below nought inside."""
        if self.flat is not None:
            axis, share = self.flat
            k = (p - (self.a + self.b) / 2) @ axis
            p = p + (k * (1 / share - 1))[..., None] * axis
        d = self.b - self.a
        length = float(d @ d)
        t = np.clip(((p - self.a) @ d) / length, 0, 1) if length > 1e-14 else np.zeros(p.shape[:-1])
        out = np.linalg.norm(p - (self.a + t[..., None] * d), axis=-1) - (self.r1 + (self.r2 - self.r1) * t)
        return out if self.flat is None else np.where(out > 0, out, out * self.flat[1])


def melt(old, d, soft):
    """The union of two bodies that flow into one another over `soft`."""
    h = np.clip(0.5 + 0.5 * (old - d) / soft, 0, 1)
    return old * (1 - h) + d * h - soft * h * (1 - h)


class Chain:
    """Cones that follow one another end to end, like the barrel of a trunk, the ridge of a back or a leg. Two bodies that flow into one
    another swell where they meet; along a row that would give a hump at every link, so the links are joined hard and only the whole row flows."""

    def __init__(self, links):
        self.links, self.soft = links, links[0].soft
        self.a = np.min([np.minimum(c.a, c.b) for c in links], 0)
        self.b = np.max([np.maximum(c.a, c.b) for c in links], 0)
        self.r1 = self.r2 = max(max(c.r1, c.r2) for c in links)
        self.close = 0.10 * min(max(c.r1, c.r2) for c in links)

    def away(self, p):
        out = self.links[0].away(p)
        for c in self.links[1:]:
            out = melt(out, c.away(p), self.close)
        return out


def _rows(cones):
    """The cones, those of one chain put together, in the order in which they were told."""
    chains, out = {}, []
    for c in cones:
        if c.chain is None:
            out.append(c)
        elif c.chain in chains:
            chains[c.chain].append(c)
        else:
            chains[c.chain] = [c]
            out.append(chains[c.chain])
    return [Chain(c) if isinstance(c, list) else c for c in out]


class Layer:
    """One skin over its cones; `cuts`: [(point, way)], what lies beyond the point is taken away; `dents`: cones that are hollowed out."""

    def __init__(self, cones, soft, cell, cuts=(), dents=()):
        self.cones, self.soft, self.cell = cones, soft, cell
        self.rows = _rows(cones)
        self.cuts = [(np.asarray(p, float), np.asarray(w, float) / np.linalg.norm(w)) for p, w in cuts]
        self.dents = dents

    def field(self, p):
        total = np.full(p.shape[:-1], 1e3)
        for c in self.rows:
            total = melt(total, c.away(p), c.soft or self.soft)
        for c in self.dents:
            total = -melt(-total, c.away(p), c.soft or self.soft)
        for point, way in self.cuts:
            total = np.maximum(total, (p - point) @ way)
        return total

    def normals(self, p):
        """The way the surface faces at the points p."""
        e = self.cell * 0.35
        g = np.stack([self.field(p + d) - self.field(p - d) for d in np.eye(3) * e], -1)
        return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-12)

    def net(self, mirror):
        """Points and triangles of the surface; with `mirror` only the half with y >= 0, its edge exactly on y = 0."""
        r = max(max(c.r1, c.r2) for c in self.cones) + self.soft + 2 * self.cell
        ends = np.array([c.a for c in self.cones] + [c.b for c in self.cones])
        lo, hi = ends.min(0) - r, ends.max(0) + r
        cell = self.cell
        if mirror:
            lo[1] = -1.5 * cell
        else:
            lo[1] = (np.floor(lo[1] / cell) + 0.5) * cell
        n = np.maximum(4, np.ceil((hi - lo) / cell).astype(int) + 1)
        axes = [lo[k] + np.arange(n[k]) * cell for k in range(3)]
        total = np.full(tuple(n), 1e3)
        for signs, cones in ((1, self.rows), (-1, self.dents)):
            for c in cones:
                soft = c.soft or self.soft
                reach = max(c.r1, c.r2) + soft * 1.5 + 2 * cell
                i0 = [max(0, int((min(c.a[k], c.b[k]) - reach - lo[k]) / cell)) for k in range(3)]
                i1 = [min(int(n[k]), int((max(c.a[k], c.b[k]) + reach - lo[k]) / cell) + 2) for k in range(3)]
                if any(i1[k] <= i0[k] for k in range(3)):
                    continue
                box = tuple(slice(i0[k], i1[k]) for k in range(3))
                p = np.stack(np.meshgrid(*(axes[k][box[k]] for k in range(3)), indexing='ij'), axis=-1)
                total[box] = signs * melt(signs * total[box], c.away(p), soft)
        if self.cuts:
            p = np.stack(np.meshgrid(*axes, indexing='ij'), axis=-1)
            for point, way in self.cuts:
                total = np.maximum(total, (p - point) @ way)
        points, quads = _net(total, lo, cell)
        if mirror:
            points[np.abs(points[:, 1]) < cell * 0.51, 1] = 0.0
            quads = quads[(points[quads][:, :, 1] > -cell * 0.6).all(1)]
        return tidied(points, np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]))


CORNERS = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (0, 0, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1)]
EDGES = [(0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)]


def _net(f, lo, cell):
    """The surface where f is nought, by the method of "surface nets": one point in every mesh it crosses."""
    values = [f[x:f.shape[0] - 1 + x, y:f.shape[1] - 1 + y, z:f.shape[2] - 1 + z] for x, y, z in CORNERS]
    count = sum((v < 0).astype(np.int8) for v in values)
    live = (count > 0) & (count < 8)
    where = np.argwhere(live)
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
    faces, neg = [], f < 0
    for axis in range(3):
        u, w = [k for k in range(3) if k != axis]
        first, second = [slice(None)] * 3, [slice(None)] * 3
        first[axis], second[axis] = slice(0, -1), slice(1, None)
        at = np.argwhere(neg[tuple(first)] != neg[tuple(second)])
        at = at[(at[:, u] > 0) & (at[:, w] > 0) & (at[:, u] < f.shape[u] - 1) & (at[:, w] < f.shape[w] - 1)]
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
    return points, np.concatenate(faces)


def tidied(points, tris):
    """Without the points that no triangle uses."""
    used = np.unique(tris)
    number = np.full(len(points), -1)
    number[used] = np.arange(len(used))
    return points[used], number[tris]


def whole(points, tris, least=80):
    """Without crumbs: pieces of fewer than `least` triangles that are left where most of a skin was taken away."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    if not len(tris):
        return tris
    ends = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]]])
    _, which = connected_components(coo_matrix((np.ones(len(ends)), ends.T), shape=(len(points),) * 2), directed=False)
    size = np.bincount(which[tris[:, 0]], minlength=which.max() + 1)
    return tris[size[which[tris[:, 0]]] >= least]


# ---------------------------------------------------------------- fewer triangles

def _plane(n, d, w):
    a, b, c = n
    return [w * a * a, w * a * b, w * a * c, w * a * d, w * b * b, w * b * c, w * b * d, w * c * c, w * c * d, w * d * d]


def _error(q, x, y, z):
    return (q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z
            + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9])


def reduce(points, tris, part, wants, worth, hold, middle, thick):
    """Takes away points one by one, the one that is missed least first (quadric errors), down to `wants`
    triangles: several numbers, falling; one body for each is given back, ((points, triangles), parts).

    part    (k) the part of each triangle: borders between parts keep their line, no triangle changes part
    worth   (n) how much an error at this point counts
    hold    (n, m) what hangs on what: points that move differently are joined last, so that joints keep
            the rings they need to bend
    middle  True when points with y = 0 are the edge of a half body: they stay on y = 0
    thick   (n) half the thickness of the limb here, the measure for errors
    """
    n = len(points)
    pos = [tuple(p) for p in points.tolist()]
    tris = [tuple(t) for t in tris.tolist()]
    part = list(part)
    around = [set() for _ in range(n)]
    for k, t in enumerate(tris):
        for v in t:
            around[v].add(k)
    quad = [[0.0] * 10 for _ in range(n)]
    seam = [middle and abs(p[1]) < 1e-9 for p in pos]
    border = [False] * n
    P = np.asarray(points, float)
    T = np.asarray(tris, int)
    normal = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    size = np.linalg.norm(normal, axis=1)
    normal = normal / np.maximum(size, 1e-20)[:, None]
    edges = {}
    for k, (a, b, c) in enumerate(tris):
        w = size[k] * 0.5
        q = _plane(normal[k].tolist(), -float(normal[k] @ P[a]), w)
        for v in (a, b, c):
            quad[v] = [s + t for s, t in zip(quad[v], q)]
        for e in ((a, b), (b, c), (c, a)):
            edges.setdefault((min(e), max(e)), []).append(k)
    open_edge = set()
    for (a, b), ks in edges.items():
        lone = len(ks) == 1
        if not lone and len({part[k] for k in ks}) == 1:
            continue
        on_seam = lone and seam[a] and seam[b]
        if on_seam:
            continue
        # a border: a wall stands on the edge, so that leaving its line costs as much as leaving the skin
        way = P[b] - P[a]
        length = float(np.linalg.norm(way)) or 1e-12
        for k in ks:
            m = np.cross(normal[k], way / length)
            q = _plane(m.tolist(), -float(m @ P[a]), length * length * (4.0 if lone else 1.5))
            for v in (a, b):
                quad[v] = [s + t for s, t in zip(quad[v], q)]
        border[a] = border[b] = True
        if lone:
            open_edge.update((a, b))
    worth = [float(w) / float(h) ** 1.25 for w, h in zip(worth, thick)]
    hold = [np.asarray(h, float) for h in hold]
    area = [q[0] + q[4] + q[7] for q in quad]
    parts_at = [frozenset(part[k] for k in ks) for ks in around]
    stamp = [0] * n
    alive = [True] * n
    heap = []

    def best(a, b):
        q = [s + t for s, t in zip(quad[a], quad[b])]
        pa, pb = pos[a], pos[b]
        mid = tuple((s + t) / 2 for s, t in zip(pa, pb))
        flat_y = seam[a] or seam[b]
        if flat_y and not (seam[a] and seam[b]):
            choice = [pa if seam[a] else pb]
        elif border[a] != border[b]:
            choice = [pa if border[a] else pb]
        else:
            choice = [pa, pb, mid]
            a11, a12, a13, b1, a22, a23, b2, a33, b3 = q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]
            if flat_y:
                det = a11 * a33 - a13 * a13
                if abs(det) > 1e-3 * (a11 + a33) ** 2 / 4:
                    choice.append(((-b1 * a33 + b3 * a13) / det, 0.0, (-b3 * a11 + b1 * a13) / det))
            else:
                c11, c12, c13 = a22 * a33 - a23 * a23, a13 * a23 - a12 * a33, a12 * a23 - a13 * a22
                det = a11 * c11 + a12 * c12 + a13 * c13
                if abs(det) > 1e-3 * ((a11 + a22 + a33) / 3) ** 3:
                    c22, c23, c33 = a11 * a33 - a13 * a13, a12 * a13 - a11 * a23, a11 * a22 - a12 * a12
                    choice.append((-(c11 * b1 + c12 * b2 + c13 * b3) / det, -(c12 * b1 + c22 * b2 + c23 * b3) / det, -(c13 * b1 + c23 * b2 + c33 * b3) / det))
        far = sum((s - t) ** 2 for s, t in zip(pa, pb))
        cost, place = min((max(0.0, _error(q, *p)), p) for p in choice if sum((s - t) ** 2 for s, t in zip(p, mid)) <= 1.2 * far + 1e-18)
        w = max(worth[a], worth[b])
        d = hold[a] - hold[b]
        moved = float(d @ d)
        weight = area[a] + area[b]
        # besides the error itself: a little for length (even triangles), more where the two hang on different bones
        return w * (cost + weight * far * (0.0015 + 0.05 * moved)), place

    def push(a, b):
        cost, place = best(a, b)
        heapq.heappush(heap, (cost, min(a, b), max(a, b), stamp[a] + stamp[b], place))

    for a, b in edges:
        push(a, b)
    left, ease = len(tris), 0
    out = []

    def now():
        keep = sorted({k for ks in around for k in ks})
        return tidied(np.array(pos), np.array([tris[k] for k in keep])), np.array([part[k] for k in keep])

    def turned(v, other, place):
        """Whether moving v to `place` would flip a triangle or draw it out to a needle."""
        for k in around[v]:
            t = tris[k]
            if other in t:
                continue
            i = t.index(v)
            x, y, z = pos[t[(i + 1) % 3]], pos[t[(i + 2) % 3]], pos[v]
            e = (y[0] - x[0], y[1] - x[1], y[2] - x[2])
            f, g = (z[0] - x[0], z[1] - x[1], z[2] - x[2]), (place[0] - x[0], place[1] - x[1], place[2] - x[2])
            old = (e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0])
            new = (e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0])
            so, sn = sum(s * s for s in old) ** 0.5, sum(s * s for s in new) ** 0.5
            if sn < 1e-14 or sum(s * t for s, t in zip(old, new)) < (0.35, 0.1, -0.5)[ease] * so * sn:
                return True
            h = (place[0] - y[0], place[1] - y[1], place[2] - y[2])
            longest = max(sum(s * s for s in w) for w in (e, g, h))
            if sn < (0.06, 0.03, 0.002)[ease] * longest and sn < so * 0.8:
                return True
        return False

    # `ease`: the tests are less strict when nothing else can go
    while len(out) < len(wants):
        if left <= wants[len(out)]:
            out.append(now())
            continue
        if not heap:
            if ease == 2:
                break
            ease += 1
            for a, b in sorted({(min(e), max(e)) for k in {k for ks in around for k in ks} for e in zip(tris[k], tris[k][1:] + tris[k][:1])}):
                push(a, b)
            continue
        cost, a, b, when, place = heapq.heappop(heap)
        if not (alive[a] and alive[b]) or when != stamp[a] + stamp[b]:
            continue
        shared = around[a] & around[b]
        if not shared:
            continue
        near_a = {v for k in around[a] for v in tris[k]} - {a}
        near_b = {v for k in around[b] for v in tris[k]} - {b}
        if len(near_a & near_b) != len(shared) or len(near_a | near_b) < 5:
            continue                                    # would pinch the skin
        if border[a] and border[b] and len(shared) == 2 and len({part[k] for k in shared}) == 1 and a not in open_edge and not ease:
            continue                                    # would join two borders across a part
        if ease < 2 and border[a] and border[b] and parts_at[a] != parts_at[b] and max(len(parts_at[a]), len(parts_at[b])) > 2:
            continue
        if seam[a] and seam[b] and len(shared) != 1 and middle:
            continue
        if turned(a, b, place) or turned(b, a, place):
            continue
        for k in shared:
            for v in tris[k]:
                around[v].discard(k)
            left -= 1
        for k in around[b]:
            tris[k] = tuple(a if v == b else v for v in tris[k])
            around[a].add(k)
        around[b] = set()
        alive[b] = False
        ra, rb = area[a], area[b]
        t = rb / (ra + rb) if ra + rb > 0 else 0.5
        d2a, d2b = sum((s - u) ** 2 for s, u in zip(place, pos[a])), sum((s - u) ** 2 for s, u in zip(place, pos[b]))
        t = d2a / (d2a + d2b) if d2a + d2b > 1e-20 else t
        hold[a] = hold[a] * (1 - t) + hold[b] * t
        worth[a] = max(worth[a], worth[b])
        quad[a] = [s + u for s, u in zip(quad[a], quad[b])]
        area[a] = ra + rb
        pos[a] = place
        seam[a] = seam[a] or seam[b]
        border[a] = border[a] or border[b]
        if b in open_edge:
            open_edge.add(a)
        parts_at[a] = parts_at[a] | parts_at[b]
        stamp[a] += stamp[b] + 1
        for v in {v for k in around[a] for v in tris[k]} - {a}:
            push(a, v)
    while len(out) < len(wants):
        out.append(now())                               # as plain as it can be made
    return out


# ---------------------------------------------------------------- the shade in the folds

def _sky(n):
    """n ways into the half of the world above z = 0, evenly spread, more of them upright."""
    k = np.arange(n) + 0.5
    up = np.sqrt(1 - k / n)
    turn = k * 2.399963
    side = np.sqrt(1 - up * up)
    return np.stack([side * np.cos(turn), side * np.sin(turn), up], 1)


def folds(points, normals, corners, reach, rays=56):
    """How open each point is, 0 to 1: the share of rays from it that leave the body. `corners` (k, 3, 3): triangles
    that stand in the way; `reach`: beyond this nothing counts."""
    ways = _sky(rays)
    ref = np.where(np.abs(normals[:, :1]) < 0.8, [[1.0, 0, 0]], [[0, 1.0, 0]])
    u = np.cross(normals, ref)
    u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9)
    v = np.cross(normals, u)
    a, e1, e2 = corners[:, 0], corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]
    open_ = np.zeros(len(points))
    start = points + normals * reach * 0.012
    for w in ways:
        d = u * w[0] + v * w[1] + normals * w[2]
        nearest = np.full(len(points), np.inf)
        for part in range(0, len(points), 200):
            s = slice(part, part + 200)
            h = np.cross(d[s][:, None], e2[None])
            det = (h * e1[None]).sum(-1)
            det = np.where(np.abs(det) < 1e-15, 1e-15, det)
            gap = start[s][:, None] - a[None]
            p = (gap * h).sum(-1) / det
            q = np.cross(gap, e1[None])
            r = (d[s][:, None] * q).sum(-1) / det
            t = (e2[None] * q).sum(-1) / det
            hit = (p >= 0) & (r >= 0) & (p + r <= 1) & (t > 0)
            nearest[s] = np.where(hit, t, np.inf).min(1)
        open_ += np.clip(nearest / reach, 0, 1)
    return open_ / rays
