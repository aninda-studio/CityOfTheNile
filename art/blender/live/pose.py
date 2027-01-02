# SPDX-License-Identifier: GPL-3.0-or-later
"""One moment of an act: how each bone is turned, and where the whole body is.

Angles are degrees, told as a body feels them: `down` tips the front end of a bone down (a hanging leg swings
back), `right` turns it to its own right, `over` rolls it on to its right side. Turnings are told against
the parent, so a head goes with its neck. `reach` and `leg` work the other way round: they are given the
place for the foot or the hand and find the bones' turnings.
"""
import math

import numpy as np


def turning(down=0.0, right=0.0, over=0.0):
    """A turning as a matrix: first over, then down, then right."""
    a, b, c = math.radians(down), math.radians(right), math.radians(-over)
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    y = np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]])
    z = np.array([[cb, -sb, 0], [sb, cb, 0], [0, 0, 1]])
    x = np.array([[1, 0, 0], [0, cc, -sc], [0, sc, cc]])
    return z @ y @ x


def unit(v):
    v = np.asarray(v, float)
    return v / max(np.linalg.norm(v), 1e-12)


def shortest(a, b):
    """The smallest turning that lays the way a on the way b."""
    a, b = unit(a), unit(b)
    c, k = np.cross(a, b), float(a @ b)
    if k < -0.9999:
        raise ValueError('straight back: there is no smallest turning')
    m = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]])
    return np.eye(3) + m + m @ m / (1 + k)


def frame(way, pole):
    """Three crossed axes: along `way`, and towards `pole` as far as that is possible."""
    u = unit(way)
    w = np.asarray(pole, float) - u * (np.asarray(pole, float) @ u)
    if np.linalg.norm(w) < 1e-6:
        w = np.cross(u, (0, 1, 0)) if abs(u[1]) < 0.9 else np.cross(u, (1, 0, 0))
    w = unit(w)
    return np.stack([u, w, np.cross(u, w)], 1)


def quaternion(m):
    """(x, y, z, w) of a turning matrix."""
    t = [m[0, 0] - m[1, 1] - m[2, 2], m[1, 1] - m[0, 0] - m[2, 2], m[2, 2] - m[0, 0] - m[1, 1], m.trace()]
    k = int(np.argmax(t))
    s = math.sqrt(max(1 + t[k], 1e-12)) * 2
    if k == 3:
        return np.array([(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4])
    i, j, l = k, (k + 1) % 3, (k + 2) % 3
    q = np.zeros(4)
    q[i], q[j], q[l], q[3] = s / 4, (m[j, i] + m[i, j]) / s, (m[l, i] + m[i, l]) / s, (m[l, j] - m[j, l]) / s
    return q


class Pose:
    """The resting body until it is told otherwise."""

    def __init__(self, rig):
        self.rig = rig
        self.local = [np.eye(3) for _ in rig.bones]
        self.shift = [np.zeros(3) for _ in rig.bones]
        self.short, self.limb = 0.0, ''           # how far a foot or hand could not reach its place, and whose it is

    def turn(self, bone, down=0.0, right=0.0, over=0.0):
        """Turns a bone, on top of what was told before."""
        k = self.rig.number[bone]
        self.local[k] = turning(down, right, over) @ self.local[k]
        return self

    def set(self, bone, down=0.0, right=0.0, over=0.0):
        self.local[self.rig.number[bone]] = turning(down, right, over)
        return self

    def move(self, x=0.0, y=0.0, z=0.0, bone=None):
        """Shifts the whole body, or one bone out of its joint (shoulder blades and ribs do that)."""
        k = 0 if bone is None else self.rig.number[bone]
        self.shift[k] = self.shift[k] + (x, y, z)
        return self

    def world(self, bone):
        """(turning, place of the joint) of a bone as it is now."""
        k = bone if isinstance(bone, int) else self.rig.number[bone]
        up = self.rig.parent[k]
        if up is None:
            return self.local[k], self.rig.joint[k] + self.shift[k]
        r, j = self.world(up)
        return r @ self.local[k], j + r @ (self.rig.joint[k] - self.rig.joint[up] + self.shift[k])

    def at(self, bone, point):
        """Where a point of the resting body that belongs to this bone is now."""
        r, j = self.world(bone)
        return j + r @ (np.asarray(point, float) - self.rig[bone])

    def point(self, bone, m):
        """Gives a bone its turning in the world, whatever its parent does."""
        k = self.rig.number[bone]
        up = self.rig.parent[k]
        self.local[k] = m if up is None else self.world(up)[0].T @ m
        return self

    def level(self, bone, down=0.0, right=0.0, over=0.0):
        """Holds a bone level in the world and then turns it so far: a head that stays upright, a hoof flat on the ground."""
        return self.point(bone, turning(down, right, over))

    def reach(self, upper, lower, end, goal, pole):
        """Two bones (upper arm and forearm) so that `end`, a point of the resting body on the lower one, comes to `goal`.
        `pole`: the way the joint between them points (the knee forward, the elbow back)."""
        a, b, c = self.rig[upper], self.rig[lower], np.asarray(end, float)
        self._two(upper, lower, b - a, c - b, goal, pole)
        return self

    def _two(self, upper, lower, v1, v2, goal, pole):
        l1, l2 = np.linalg.norm(v1), np.linalg.norm(v2)
        start = self.world(upper)[1]
        d = np.asarray(goal, float) - start
        n = np.linalg.norm(d)
        far = min(max(n, abs(l1 - l2) * 1.001 + 1e-6), (l1 + l2) * 0.9995)
        if abs(n - far) > self.short:
            self.short, self.limb = abs(n - far), upper
        along = (l1 * l1 - l2 * l2 + far * far) / (2 * far)
        out = math.sqrt(max(0.0, l1 * l1 - along * along))
        f = frame(d, pole)
        elbow = f[:, 0] * along + f[:, 1] * out
        # the bend lies in one plane: the hinge of the resting limb goes over into the hinge of the bent one
        hinge, rest = f[:, 2], frame(v1 + v2, self.rig.pole(upper))[:, 2]
        self.point(upper, _onto(v1, rest, elbow, hinge))
        self.point(lower, _onto(v2, rest, f[:, 0] * far - elbow, hinge))

    def leg(self, upper, middle, lower, end, goal, pole, bend=None, both=0.9):
        """Three bones, such as thigh, shank and cannon bone, so that `end`, a point of the resting body on the lowest, comes to `goal`.
        `bend` (degrees) folds the joint between middle and lower beyond its rest: the wrist of a foreleg is given so, straight while it bears
        weight. Without it the lower joint folds as the upper one does (`both`: how much), as in the hind legs of horse and ox, where
        sinews tie stifle and hock together. A foreleg folds back (bend > 0), a hind cannon bone forward."""
        a, b, c, e = self.rig[upper], self.rig[middle], self.rig[lower], np.asarray(end, float)
        v1, v2, v3 = b - a, c - b, e - c
        goal = np.asarray(goal, float)
        if bend is None:
            n = np.linalg.norm(goal - self.world(upper)[1])

            def folded(d):
                """How far the upper joint folds from its rest, when the lower one folds by d."""
                w = v2 + turning(down=-d) @ v3
                l1, l2 = np.linalg.norm(v1), np.linalg.norm(w)
                between = lambda x, y: math.degrees(math.acos(max(-1, min(1, x))) - math.acos(max(-1, min(1, y))))
                open_ = (l1 * l1 + l2 * l2 - n * n) / (2 * l1 * l2)
                return between(open_, -float(v1 @ w) / (l1 * l2))

            low, high = -40.0, 140.0
            for _ in range(22):
                d = (low + high) / 2
                if d > -both * folded(d):
                    high = d
                else:
                    low = d
            bend = -(low + high) / 2
        elif bend:                                        # a leg that must reach far cannot be folded far
            n = np.linalg.norm(goal - self.world(upper)[1]) - np.linalg.norm(v1) * 0.998
            while abs(bend) > 0.5 and np.linalg.norm(v2 + turning(down=bend) @ v3) < n:
                bend *= 0.93
        m = turning(down=bend)
        self._two(upper, middle, v1, v2 + m @ v3, goal, pole)
        self.local[self.rig.number[lower]] = m
        return self

    def moves(self):
        """(bones, 2, 4): shift and turning of each bone from the resting body, as the graphics chip wants them."""
        out = np.zeros((len(self.rig.bones), 2, 4))
        for k in range(len(self.rig.bones)):
            r, j = self.world(k)
            out[k, 0, :3] = j - r @ self.rig.joint[k]
            out[k, 1] = quaternion(r)
        return out


def _onto(v, hinge, w, axis):
    """The turning that lays v on w and the hinge of the one on the hinge of the other."""
    def crossed(way, h):
        u = unit(way)
        h = unit(h - u * (h @ u))
        return np.stack([u, h, np.cross(u, h)], 1)
    return crossed(w, axis) @ crossed(v, hinge).T


def moments(rig, name):
    """All moments of an act, (moments, bones, 2, 4) in half floats, and what the check found."""
    a = rig.acts[name]
    n, rows, short = a['moments'], [], (0.0, '')
    for k in range(n):
        p = Pose(rig)
        a['fn'](p, k / max(1, n - 1) if a['once'] else k / n)
        rows.append(p.moves())
        short = max(short, (p.short, f'{p.limb} at moment {k}'))
    rows = np.array(rows)
    if not np.isfinite(rows).all():
        raise ValueError(f'{rig.name}:{name}: a pose is not a number')
    for k in range(1, n):                               # neighbours keep the sign of their turnings
        rows[k, :, 1] *= np.where((rows[k, :, 1] * rows[k - 1, :, 1]).sum(-1, keepdims=True) < 0, -1, 1)
    if not a['once'] and n > 1:
        # and the last leads into the first
        off = (rows[-1, :, 1] * rows[0, :, 1]).sum(-1) < 0
        if off.any():
            raise ValueError(f'{rig.name}:{name}: {[b for b, o in zip(rig.bones, off) if o]} make a whole turn, so the last moment does not lead into the first')
    return dict(moves=rows.astype('<f2'), stride=a['stride'], ms=a['ms'], once=int(a['once'])), dict(short=short, slide=slide(rig, a, rows))


def blend(rows, t, once=False):
    """The bones at a point of the cycle, 0 to 1, between two moments as the graphics chip does it."""
    n = len(rows)
    x = t * (n - 1) if once else (t % 1) * n
    k = int(x)
    f = x - k
    a, b = rows[k % n], rows[min(k + 1, n - 1) if once else (k + 1) % n]
    m = a * (1 - f) + b * f
    m = m.copy()
    m[..., 1, :] /= np.maximum(np.linalg.norm(m[..., 1, :], axis=-1, keepdims=True), 1e-9)
    return m


def apply(moves, bones, p):
    """Points p (n, 3), each on a bone (n), carried to where the bones are."""
    q, s = moves[bones, 1], moves[bones, 0, :3]
    r = q[:, :3]
    return p + 2 * np.cross(r, np.cross(r, p) + q[:, 3:] * p) + s


def slide(rig, act, rows, steps=4):
    """How far (tiles) a foot that stands on the ground slips, at worst, in one stay on it, while the body moves on by its stride,
    and which; looked at between the moments too. A foot stands from a moment where its sole is on the ground to the last such one."""
    if not rig.soles or act['once']:
        return 0.0, ''
    n = len(rows)
    worst = 0.0, ''
    for bone, soles in rig.soles.items():
        k = np.full(len(soles), rig.number[bone])
        track = np.array([apply(blend(rows, i / steps / n), k, soles) + (act['stride'] * i / steps / n, 0, 0) for i in range(n * steps + 1)])
        down = track[::steps, :, 2] < 0.0035 * rig.height           # at the moments themselves
        for s in range(len(soles)):
            start = next((i for i in range(n) if not down[i, s]), 0)
            stay = []
            for i in range(start, start + n + 1):
                j = i % n
                if down[j, s] and down[(j + 1) % n, s] and i < start + n:
                    stay += [track[j * steps + m, s, :2] + (act['stride'] * (i // n), 0) for m in range(steps + 1)]
                elif stay:
                    stay = np.array(stay)
                    worst = max(worst, (float(np.linalg.norm(stay.max(0) - stay.min(0))), f'{bone} until {j / n:.2f}'))
                    stay = []
    return worst
