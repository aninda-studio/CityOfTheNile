# SPDX-License-Identifier: GPL-3.0-or-later
"""Birds, ready built, in two bodies: `Bird` for the ground, its wings folded, and `Wing` for the air, its wings spread.

    IBIS = Bird('ibis', 0.60, joints=dict(knee=(0.02, 0.41), …))        # lengths: shares of the standing height
    IBIS.acts('stand walk probe preen')
    ASLOFT = Wing('ibis-wing', 0.71, span=1.18, joints=…)                # lengths: shares of the length of the bird
    ASLOFT.acts('fly glide land')

The joint that is seen in the middle of a bird's leg is its ankle, and folds backward; the knee is hidden in the belly.
"""
import math

import numpy as np

from . import gaits
from .gaits import bump, ease, step, wave
from .kit import Rig
from .pose import turning

METRE = 1 / 4.6

JOINTS = dict(root=(0.0, 0.55), hip=(0.02, 0.42), ankle=(-0.035, 0.175), toes=(0.0, 0.018), claw=(0.10, 0.0),
              neck=(0.17, 0.61), mid=(0.26, 0.72), nape=(0.24, 0.87), head=(0.285, 0.955), beak=(0.33, 0.945), tip=(0.54, 0.80), tail=(-0.24, 0.55), rump=(-0.40, 0.50), wing=(0.12, 0.60))
WAYS = dict(walk=0.62, run=1.1, hop=0.8, lift=0.13, bob=0.45, nod=1.0, waddle=3.0, folds=60.0, dip=14.0)


def points(rig):
    return {b: rig[b] for b in rig.bones}


class Bird:
    MOMENTS = dict(stand=(8, 5600), alert=(5, 2400), walk=(12, 0), run=(10, 0), hop=(8, 0), peck=(14, 1300), probe=(10, 1700), preen=(8, 1900), sleep=(4, 4200), float=(6, 3600), call=(8, 1800), drink=(16, 3200))

    def __init__(self, name, height, joints=None, wide=0.055, ways=None, group='beasts'):
        self.h, self.name, self.wide = height * METRE, name, wide
        self.j, self.ways = JOINTS | (joints or {}), WAYS | (ways or {})
        side = lambda k, y=0.0: self.at(k, y)
        rows = [('root', None, side('root')), ('tail', 'root', side('tail')), ('neck', 'root', side('neck')), ('mid', 'neck', side('mid')), ('nape', 'mid', side('nape')), ('head', 'nape', side('head')),
                ('wingR', 'root', side('wing', wide)), ('wingL', 'root', side('wing', -wide))]
        for s, q in (('R', 1), ('L', -1)):
            rows += [('shin' + s, 'root', side('hip', q * wide)), ('leg' + s, 'shin' + s, side('ankle', q * wide)), ('toes' + s, 'leg' + s, side('toes', q * wide))]
        self.rig = Rig(group, name, rows, soles={'toes' + s: [side('claw', q * wide)] for s, q in (('R', 1), ('L', -1))}, poles={'shin': (-1, 0, 0), 'mid': (-1, 0, 0.2)})
        self.rig.height = self.h

    module = None

    def at(self, k, y=0.0, x=0.0, z=0.0):
        p = self.j[k] if isinstance(k, str) else k
        return np.array([p[0] + x, y, p[1] + z]) * self.h

    # ------------------------------------------------------------ flesh

    def fine(self, b, cell=0.020, soft=0.034):
        """How fine the skin is worked and how softly its parts melt, as shares of the height."""
        b.layers[0].update(cell=cell * self.h, soft=soft * self.h)

    def trunk(self, b, line, flat=0.86, part=0, tail=1):
        """The egg of the body: [((x, z), half thickness), …] from the breast to the end of the tail; the last `tail` pieces go with the tail."""
        n = len(line) - 1
        for k, ((p, r), (q, e)) in enumerate(zip(line, line[1:])):
            b.cone('tail' if k >= n - tail else 'root', self.at(p), self.at(q), r * self.h, e * self.h, flat=flat, part=part)

    def throat(self, b, r, part=0, upper=None, out=0.05):
        """The neck; `r`: half thickness at the breast, at the bend, behind the head and at the head; `upper`: another part above the bend."""
        x, z = self.j['neck']
        upper = part if upper is None else upper
        b.cone('neck', self.at((x - out, z - 0.015)), self.at('mid', x=-0.012, z=-0.010), r[0] * self.h, r[1] * self.h, part=part)
        b.cone('mid', self.at('mid', x=-0.008), self.at('nape'), r[1] * 0.96 * self.h, r[2] * self.h, part=upper, fine=1.6)
        b.cone('nape', self.at('nape'), self.at('head'), r[2] * self.h, r[3] * self.h, part=upper, fine=1.6)

    def skull(self, b, r, part=0, flat=0.9, back=0.012):
        b.cone('head', self.at('head', x=-back), self.at('beak', x=-r * 0.4), r * self.h, r * 0.70 * self.h, part=part, fine=2, flat=flat)

    def folded(self, b, line, parts=(0, 0), flat=0.44):
        """The folded wing over the side: [((x, z), half thickness, distance from the middle), …] from shoulder to tip; `parts`: before and behind."""
        for k, ((p, r, y), (q, e, v)) in enumerate(zip(line, line[1:])):
            b.cone('wingR', self.at(p, y), self.at(q, v), r * self.h, e * self.h, flat=flat, part=parts[min(k, len(parts) - 1)], soft=0.012 * self.h)

    def legs(self, b, thick=0.013, thigh=0.05, part=2, feather=0, toes=3, web=False):
        """Thin legs of few sides, feathered above; three long toes and a short one, or a web."""
        h, w = self.h, self.wide
        b.cone('shinR', self.at('hip', w * 0.8, z=0.02), self.at((np.array(self.j['hip']) * 0.55 + np.array(self.j['ankle']) * 0.45).tolist(), w), thigh * h, thick * 1.5 * h, part=feather, fine=1.3)
        mid = (np.array(self.j['hip']) * 0.6 + np.array(self.j['ankle']) * 0.4).tolist()
        b.tube(['shinR', ('shinR', 'legR', 0.5), ('legR', 'toesR', 0.8)], [self.at(mid, w), self.at('ankle', w), self.at('toes', w)], [thick * 1.1 * h, thick * 1.25 * h, thick * h], part=part, sides=4, both=True, tip=False)
        a, c = self.at('toes', w), self.at('claw', w)
        long = np.linalg.norm(c - a)
        if web:
            for q in (1, -1):
                r = np.array([1, q, 1])
                fan = [a * r + (0, 0, 0.004 * h)] + [np.array([a[0] + long * math.cos(k), q * w * h + long * math.sin(k), 0.003 * h]) for k in (-0.5, 0.0, 0.5)]
                b.solid('toes' + ('R' if q > 0 else 'L'), fan, [(0, 1, 2), (0, 2, 3)], part=part)
            return
        for k in (-0.45, 0.0, 0.45) if toes == 3 else (0.0,):
            end = np.array([a[0] + long * math.cos(k), a[1] + long * math.sin(k), 0.004 * h])
            b.tube('toesR', [a, end], [thick * 0.75 * h, 0], part=part, sides=3, both=True, far=k == 0.0)
        b.tube('toesR', [a, a + np.array([-long * 0.4, 0, 0.004 * h - a[2]])], [thick * 0.7 * h, 0], part=part, sides=3, both=True, far=False)

    def bill(self, b, r, part=2, sag=0.0, sides=5, bone='head'):
        """The bill from the brow to its tip; `sag`: how far its middle stands above the straight line."""
        a, c = np.array(self.j['beak']), np.array(self.j['tip'])
        way = (c - a) / np.linalg.norm(c - a)
        up = np.array([-way[1], way[0]]) if way[0] > 0 else np.array([way[1], -way[0]])
        line = [a - way * 0.02, a + (c - a) * 0.35 + up * sag * 0.9, a + (c - a) * 0.7 + up * sag * 0.84, c]
        b.tube(bone, [self.at(p.tolist()) for p in line], [r * self.h, r * 0.72 * self.h, r * 0.5 * self.h, 0.0], part=part, sides=sides)

    # ------------------------------------------------------------ poses

    def acts(self, names):
        for name in names.split():
            moments, ms = self.MOMENTS[name]
            how = getattr(self, 'do_' + name)

            def fn(p, t, how=how):
                how(p, t)
            fn.__module__ = self.module or __name__
            self.rig.act(name, moments=moments, ms=ms, stride=self.ways.get(name, 0.0) * self.h if not ms else 0.0)(fn)

    def foot(self, p, s, x=0.0, y=0.0, z=0.0, tip=0.0):
        """Brings the front of the toes to its resting place + (x, y, z), tipped up at the heel by `tip` degrees."""
        q = 1 if s == 'R' else -1
        claw, joint = self.at('claw', q * self.wide), self.rig['toes' + s]
        goal = claw + np.array([x, q * y, z]) * self.h + turning(down=tip) @ (joint - claw)
        p.reach('shin' + s, 'leg' + s, joint, goal, (-1, 0, 0))
        p.level('toes' + s, down=tip)

    def stands(self, p, x=0.03):
        self.foot(p, 'R', x)
        self.foot(p, 'L', -x)

    def head(self, p, x, z, down=0.0, y=0.0, right=0.0, base=0.0, pole=None):
        """Brings the joint of the head to a place (shares of the height); the bill then points `down` from its rest. `base`: how far the root of
        the neck leans over first. `pole`: the way the neck bulges; if not told, to the back when it stands up and forward when it hangs down,
        so that it never snaps over."""
        p.turn('neck', down=base)
        goal = np.array([x, y, z]) * self.h
        d = goal - p.world('mid')[1]
        p.reach('mid', 'nape', self.rig['head'], goal, pole or (-d[2], 0, d[0]))
        p.level('head', down=down, right=right)

    def beak(self, p, x, z, down, y=0.0, right=0.0, base=0.0, pole=None):
        """Brings the tip of the bill to a place."""
        m = turning(down, right)
        a = (np.array([x, y, z]) * self.h - m @ (self.at('tip') - self.rig['head'])) / self.h
        self.head(p, a[0], a[2], down, a[1], right, base, pole)

    def rest(self):
        j = self.j['head']
        return j[0], j[1]

    def do_stand(self, p, t):
        """Neck drawn in, hunched; the head turns by small jerks and holds still between them, as birds do."""
        x, z = self.rest()
        look = 24 * (ease(t, 0.10, 0.16) - ease(t, 0.48, 0.54)) - 18 * (ease(t, 0.62, 0.68) - ease(t, 0.92, 0.98))
        p.turn('root', down=-1.0 + 0.7 * wave(t, 0, 2)).move(y=0.006 * self.h * wave(t))
        self.stands(p)
        self.head(p, x - 0.045, z - 0.06, 8, right=look)
        p.turn('tail', down=2 * wave(t, 0.3))

    def do_alert(self, p, t):
        x, z = self.rest()
        p.turn('root', down=-7)
        self.stands(p)
        self.head(p, x - 0.02, z + 0.040, -3, right=14 * math.sin(math.tau * t))

    def gait(self, p, t, stride, stay=8 / 12, lift=None, bob=None):
        w = self.ways
        bob = w['bob'] if bob is None else bob
        p.move(z=-0.012 * self.h + 0.008 * self.h * wave(t, 0.33, 2), y=w['waddle'] * 0.004 * self.h * math.sin(math.tau * (t + 0.02)))
        p.turn('root', over=w['waddle'] * math.sin(math.tau * (t + 0.02)), right=-w['waddle'] * 0.6 * wave(t), down=0.8 * wave(t, 0.1, 2))
        for s, late in (('L', 0.0), ('R', 0.5)):
            x, z, tip, _ = step(t, late, stay, stride, lift or w['lift'], peak=0.45, roll=0.34)
            self.foot(p, s, x, 0, z, max(-10, tip * w['folds']))
        # the head waits in its place while the body walks on under it, then goes ahead with a jerk
        u = (2 * t + 0.10) % 1
        k = 0.5 - u / 0.62 if u < 0.62 else -0.5 + ease(u, 0.62, 1.0)
        x, z = self.rest()
        self.head(p, x + 0.01 + bob * stride / 2 * 0.62 * k, z - 0.01, 3)
        p.turn('tail', down=2 * wave(t, 0.1, 2), right=2 * wave(t))

    def do_walk(self, p, t):
        self.gait(p, t, self.ways['walk'])

    def do_run(self, p, t):
        p.turn('root', down=5)
        self.gait(p, t, self.ways['run'], stay=4 / 10, lift=self.ways['lift'] * 1.2, bob=0.0)

    def do_hop(self, p, t):
        """Both feet together: a push, a leap, a landing with bent legs."""
        air = math.sin(math.pi * (t - 0.375) / 0.625) if t > 0.375 else 0.0
        crouch = bump(t, 0.19, 0.24)
        stride = self.ways['hop']
        p.move(z=(0.12 * air - 0.06 * crouch) * self.h).turn('root', down=5 - 9 * air)
        for s in 'RL':
            x, _, tip, _ = step(t, 0.0, 0.375, stride, 0)
            self.foot(p, s, x, 0, 0.12 * air, max(0, tip) * 50)
        x, z = self.rest()
        self.head(p, x, z + 0.12 * air - 0.05 * crouch, 4)

    def do_peck(self, p, t):
        """Picks from the ground: down in a flash, up, a look."""
        down = ease(t, 0.14, 0.42) * (1 - ease(t, 0.54, 0.86))
        self.feeding(p, down, self.j['hip'][0] + 0.42, 8 + 46 * down)

    def feeding(self, p, down, far, steep, deep=0.0, y=0.0):
        dip = self.ways['dip']
        p.turn('root', down=dip * (0.35 + 0.65 * down)).move(z=-0.02 * down * self.h)
        self.stands(p, 0.05)
        # the head swings down in a bow about the root of the neck, never straight through it
        p.turn('neck', down=22 * down)
        off = (turning(steep) @ (self.at('tip') - self.rig['head']))[[0, 2]] / self.h
        tip, mid = np.array(self.j['tip']), p.world('mid')[1][[0, 2]] / self.h
        ends = [np.array([tip[0] - 0.02, tip[1] - 0.10]) - off - mid, np.array([far, 0.004 - deep]) - off - mid]
        (a, r), (c, q) = ((math.atan2(v[1], v[0]), np.hypot(*v)) for v in ends)
        long = sum(np.linalg.norm(self.rig[n] - self.rig[m]) for m, n in (('mid', 'nape'), ('nape', 'head'))) / self.h
        a, r = a + (c - a) * down, min(r, long * 0.99) * (1 - down) + (q if down > 0.8 else min(q, long * 0.99)) * down
        self.head(p, mid[0] + r * math.cos(a), mid[1] + r * math.sin(a), steep, y=y * down)
        p.turn('tail', down=-dip * 0.5 * down)

    def do_probe(self, p, t):
        """Bill in the mud, thrust in twice and drawn half out, feeling to and fro."""
        k = 0.88 + 0.12 * wave(t, 0.25, 2)
        self.feeding(p, k, self.j['hip'][0] + 0.49 + 0.02 * wave(t, 0.1), 34, deep=0.035 * (0.5 + 0.5 * wave(t, 0.25, 2)), y=0.05 * math.sin(math.tau * t))

    def do_preen(self, p, t):
        """The head laid back over the right shoulder, drawing the bill through the feathers of the wing."""
        j, k = self.j, wave(t, 0, 2)
        p.turn('root', down=-3, over=1.5)
        self.stands(p)
        p.turn('neck', down=-8, right=34)
        self.head(p, j['wing'][0] + 0.015, j['head'][1] - 0.07 + 0.012 * k, 16 + 7 * k, y=self.wide + 0.050, right=158 + 6 * math.sin(math.tau * t), pole=(1, -0.3, 0.6))
        p.turn('wingR', over=-7, right=4)

    def do_sleep(self, p, t):
        """On one leg, the bill laid along the back under the feathers."""
        j = self.j
        p.turn('root', down=-2 + 0.5 * wave(t)).move(y=-0.6 * self.wide * self.h)
        self.foot(p, 'L', 0.0, -0.6 * self.wide)
        p.reach('shinR', 'legR', self.rig['toesR'], self.at((j['hip'][0] + 0.03, j['hip'][1] - 0.13), self.wide * 0.5), (-1, 0, 0)).level('toesR', down=70)
        p.turn('neck', down=-10, right=20)
        self.head(p, j['wing'][0] + 0.02, j['root'][1] + 0.17, 14, y=0.035, right=170, pole=(1, -0.3, 0.6))

    def do_float(self, p, t):
        """On the water, which lies at the height of the feet's rest less `sunk`: rocks a little, the legs paddle below."""
        p.turn('root', down=1.5 * wave(t), over=1.5 * math.sin(math.tau * t))
        for s, late in (('R', 0), ('L', 0.5)):
            a = math.tau * (t - late)
            self.foot(p, s, 0.10 * math.cos(a) - 0.05, 0, 0.12 + 0.04 * math.sin(a), 30 + 25 * math.sin(a))
        x, z = self.rest()
        self.head(p, x - 0.02, z - 0.02, 2, right=10 * math.sin(math.tau * t))

    def do_call(self, p, t):
        x, z = self.rest()
        k = bump(t, 0.25, 0.2) + bump(t, 0.7, 0.2)
        p.turn('root', down=-5 * k)
        self.stands(p)
        self.head(p, x - 0.01 + 0.03 * k, z + 0.03 * k, -16 * k)

    def do_drink(self, p, t):
        """Dips the bill, then lifts the head and lets the water run down."""
        down = ease(t, 0.02, 0.27) * (1 - ease(t, 0.36, 0.62))
        up = ease(t, 0.58, 0.72) * (1 - ease(t, 0.86, 1.0))
        self.feeding(p, down, self.j['hip'][0] + 0.47, 38 * down - 26 * up)


# ---------------------------------------------------------------- in the air

FLIGHT = dict(root=(0.0, 0.0), neck=(0.20, 0.02), nape=(0.33, 0.02), head=(0.42, 0.03), tail=(-0.26, 0.0), legs=(-0.12, -0.04))


class Wing:
    """The body lies level, z = 0 is its middle; `z` in the lives lifts it into the air."""
    MOMENTS = dict(fly=(8, 0), glide=(4, 3200), soar=(4, 5200), rise=(8, 0), land=(8, 900), hover=(8, 260))
    ONCE = ('land',)

    def __init__(self, name, length, span, joints=None, ways=None, group='beasts', chord=0.30, sweep=0.0):
        self.h, self.name = length * METRE, name
        self.half, self.chord, self.sweep = span / 2 / length, chord, sweep
        self.j = FLIGHT | (joints or {})
        self.ways = dict(beat=30.0, speed=12.6, beats=5.0, up=6.0, held=5.0) | (ways or {})        # stroke in degrees, m/s, beats a second, how far the stroke lies above the level, wings held up in the glide
        side = lambda k, y=0.0: self.at(k, y)
        x, y0 = 0.10, 0.045
        a, e, w = (x, y0), (x + 0.015 - sweep * 0.3, y0 + (self.half - y0) * 0.24), (x + 0.075 - sweep * 0.3, y0 + (self.half - y0) * 0.50)
        self.bone = a, e, w
        rows = [('root', None, side('root')), ('neck', 'root', side('neck')), ('nape', 'neck', side('nape')), ('head', 'nape', side('head')), ('tail', 'root', side('tail')), ('legs', 'root', side('legs'))]
        for s, q in (('R', 1), ('L', -1)):
            rows += [(n + s, up + s if up else 'root', np.array([v[0], q * v[1], 0.03]) * self.h) for n, up, v in (('arm', None, a), ('fore', 'arm', e), ('hand', 'fore', w))]
        self.rig = Rig(group, name, rows)
        self.rig.height = self.h

    module = None
    at = Bird.at
    fine = Bird.fine

    def trunk(self, b, line, flat=0.95, part=0):
        """The body in the air: [((x, z), half thickness), …] from the breast to the root of the tail."""
        for (p, r), (q, e) in zip(line, line[1:]):
            b.cone('root', self.at(p), self.at(q), r * self.h, e * self.h, flat=flat, part=part)

    def ahead(self, b, r, skull, part=0, upper=None):
        """Neck and head stretched ahead; `r`: half thickness at the breast, at the nape and behind the head."""
        x, z = self.j['neck']
        upper = part if upper is None else upper
        b.cone('neck', self.at((x - 0.05, z - 0.004)), self.at('nape', x=-0.015), r[0] * self.h, r[1] * self.h, part=part)
        b.cone('nape', self.at('nape', x=-0.012), self.at('head'), r[1] * self.h, r[2] * self.h, part=upper, fine=1.6)
        b.cone('head', self.at('head'), self.at('head', x=skull * 1.25), skull * self.h, skull * 0.7 * self.h, part=upper, fine=2)

    def beak(self, b, line, r, part=2, sides=4):
        """The bill: [(x, z), …] away from the joint of the head."""
        n = len(line)
        b.tube('head', [self.at('head', x=x, z=z) for x, z in line], [r * self.h * (1 - 0.45 * k / max(1, n - 2)) for k in range(n - 1)] + [0.0], part=part, sides=sides)

    def fan(self, b, root, end, wide, part=0, fork=0.0, edge=None, band=0.03, narrow=0.36, corners=False):
        """The spread tail from `root` to `end` (x), `wide`: half its breadth there; `fork`: how much shorter it is in the middle (below 0: longer).
        `edge`: a part for a band `band` wide at its end; `corners`: only at its two corners."""
        ys = (1.0, 0.5, 0.0, -0.5, -1.0)
        far = lambda y: end + fork * (1 - abs(y)) ** 1.3
        rows = [[self.at((root, 0.012), y * wide * narrow) for y in ys], [self.at((far(y) + (band if edge is not None else 0.0), 0.005), y * wide * 0.97) for y in ys]]
        b.sheet(['root', 'tail'], rows, part=part, wind=[0, 0.15])
        if edge is not None:
            last = [self.at((far(y), 0.004), y * wide) for y in ys]
            for a, c in ((0, 2), (3, 5)) if corners else ((0, 5),):
                b.sheet(['tail', 'tail'], [rows[1][a:c], last[a:c]], part=edge, wind=[0.15, 0.2])
            if corners:
                b.sheet(['tail', 'tail'], [rows[1][1:4], last[1:4]], part=part, wind=[0.15, 0.2])

    def feet(self, b, end, r=0.009, part=2, y=0.020, z=-0.028):
        """Legs laid together under the tail, as far back as `end`."""
        x, down = self.j['legs']
        b.tube('legs', [self.at((x, down - 0.008), y), self.at(((x + end) / 2, z), y * 0.7), self.at((end, z + 0.006), y * 0.7)], [r * self.h, r * 0.9 * self.h, 0.0], part=part, sides=3, both=True)

    def wing(self, b, part=0, edge=None, width=0.05, fingers=4, camber=0.022, few=False):
        """A spread wing as a bent sheet, arched from front to back, thick in front. `edge`: a part for a dark hind edge `width` wide; `fingers`: how many of
        the outermost feathers stand apart at the tip; `few`: half as many places along the wing and no arch, for the smallest birds."""
        (ax, ay), (ex, ey), (wx, wy) = self.bone
        half, c, h = self.half, self.chord, self.h
        stations = [(ay * 0.5, ax + 0.02, c * 0.96, 'root'), (ay + 0.02, ax + 0.03, c * 0.98, ('armR', 'root', 0.7)), (ey, ex + 0.03, c * 1.0, ('foreR', 'armR', 0.5)),
                    ((ey + wy) / 2, (ex + wx) / 2 + 0.03, c * 0.97, 'foreR'), (wy, wx + 0.025, c * 0.93, ('handR', 'foreR', 0.5)), (wy + (half - wy) * 0.42, wx + 0.018 - self.sweep * 0.2, c * 0.80, 'handR'),
                    (wy + (half - wy) * 0.68, wx - 0.010 - self.sweep * 0.5, c * 0.58, 'handR')]
        soft = [0.0, 0.0, 0.02, 0.03, 0.05, 0.08, 0.12]
        if few:
            stations, soft = [stations[k] for k in (0, 2, 4, 6)], [soft[k] for k in (0, 2, 4, 6)]
        rows, bones, dark = [], [], []
        for y, x, long, bone in stations:
            cut = max(long * 0.35, long - width) if edge is not None else long
            z = lambda u: 0.03 + camber * math.sin(math.pi * min(1, u / long) ** 0.7)
            rows.append([np.array([x - u, y, z(u)]) * h for u in ((0.0, cut) if few else (0.0, cut * 0.38, cut))])
            dark.append([np.array([x - u, y, z(u)]) * h for u in (cut, long)])
            bones.append(bone)
        b.sheet(bones, rows, part=part, both=True, wind=soft)
        if edge is not None:
            b.sheet(bones, dark, part=edge, both=True, wind=[v * 2 for v in soft])
        # the fingers at the tip
        y, x, long, _ = stations[-1]
        for k in range(fingers):
            u0, u1 = long * k / fingers, long * (k + 0.92) / fingers
            out = (half - y) * (1.0 - 0.16 * abs(k - 0.8) ** 1.25)
            back = 0.35 * k * long / fingers + 0.02
            a, c_ = np.array([x - u0, y, 0.034]), np.array([x - u1, y, 0.034])
            tip = np.array([x - (u0 + u1) / 2 - back, y + out, 0.040])
            b.sheet('handR', [[a * h, c_ * h], [(a * 0.35 + tip * 0.65 + (0.014, 0, 0)) * h, (c_ * 0.35 + tip * 0.65 - (0.010, 0, 0)) * h], [tip * h, tip * h]], part=part if edge is None else edge if k < 3 else part, both=True, wind=[0.1, 0.2, 0.3], far=k % 2 == 0)

    def acts(self, names):
        for name in names.split():
            moments, ms = self.MOMENTS[name]
            how = getattr(self, 'do_' + name)

            def fn(p, t, how=how):
                how(p, t)
            fn.__module__ = self.module or __name__
            one = self.ways['speed'] / self.ways['beats'] * METRE               # way made good in one beat
            self.rig.act(name, moments=moments, ms=ms, stride={'fly': one, 'rise': one * 0.45}.get(name, 0.0), once=name in self.ONCE)(fn)

    def spread(self, p, up, fold=0.0, hand=0.0, twist=0.0, ahead=0.0):
        """Both wings: `up` degrees above the level at the shoulder, `hand` more at the wrist, `fold` 0 to 1 drawn in, `twist` leading edge down, `ahead` swung forward."""
        for s, q in (('R', 1), ('L', -1)):
            p.turn('arm' + s, over=-q * up, right=q * (16 * fold - ahead), down=twist)
            p.turn('fore' + s, over=-q * hand * 0.45, right=-q * 30 * fold)
            p.turn('hand' + s, over=-q * hand, right=q * 62 * fold, down=twist * 0.8)

    def flap(self, p, t, beat, rise=0.0, folding=0.55, twist=9.0, ahead=0.0):
        """One beat: wings high at 0, low at about a half; the body sinks as they rise."""
        up, fold = gaits.wingbeat(t)
        late, _ = gaits.wingbeat(t - 0.09)                             # the hand comes after the arm
        vel = -math.sin(math.tau * t)
        self.spread(p, rise + beat * up, folding * fold, hand=beat * 0.75 * (late - up) - 6 * fold, twist=-twist * vel if vel < 0 else -twist * 0.6 * vel, ahead=ahead)
        p.move(z=-0.022 * self.h * up)

    def do_fly(self, p, t):
        w = self.ways
        self.flap(p, t, w['beat'], w['up'])
        p.turn('root', down=1.0 * math.sin(math.tau * t)).turn('neck', down=-1.0 * math.sin(math.tau * t))
        p.turn('legs', down=1.5 * wave(t, 0.2)).turn('tail', down=2 * wave(t, 0.1))

    def do_glide(self, p, t):
        """Wings held a little above the level, the hand drooping, small trimmings of the balance."""
        self.spread(p, self.ways['held'] + 1.5 * wave(t), 0.10, hand=-5)
        p.turn('root', over=2.0 * math.sin(math.tau * t)).turn('tail', over=-4 * math.sin(math.tau * t))

    do_soar = do_glide

    def do_rise(self, p, t):
        """Away from the ground: steep, with deep beats, the legs still hanging."""
        p.turn('root', down=-28)
        self.flap(p, t, self.ways['beat'] * 1.45, 10, folding=0.75, twist=14, ahead=8)
        p.turn('neck', down=12).turn('nape', down=10).turn('legs', down=-34 + 5 * wave(t)).turn('tail', down=16)

    def do_hover(self, p, t):
        p.turn('root', down=-24)
        self.flap(p, t, self.ways['beat'] * 0.9, 14, folding=0.3)
        p.turn('neck', down=26).turn('tail', down=20)

    def do_land(self, p, t):
        """Comes down against the wind: wings held high and forward as a brake, body upright, legs stretched for the ground, two short beats."""
        k = ease(t, 0.0, 0.55)
        brake = math.sin(math.tau * 2 * t) * ease(t, 0.3, 0.6) * (1 - ease(t, 0.9, 1.0))
        p.turn('root', down=-46 * k + 14 * ease(t, 0.75, 1.0))
        self.spread(p, 8 + 34 * k + 16 * brake, 0.12, hand=6 * k - 8 * brake, twist=-12 * k, ahead=16 * k)
        p.turn('neck', down=22 * k).turn('nape', down=18 * k).turn('legs', down=-66 * k).turn('tail', down=30 * k)


__all__ = ['Bird', 'Wing', 'METRE']
