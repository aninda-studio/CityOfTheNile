# SPDX-License-Identifier: GPL-3.0-or-later
"""People, ready built: a skeleton in true proportion, flesh, cloth, hair, and the steps of a walk.

    @act('greet', moments=8, ms=2600)           # an act of the human body, for skeletons of any age
    def greet(f, p, t):                         # f: the Folk, p: the Pose, t: 0 to 1
        f.foot(p, 'R'); f.foot(p, 'L'); f.arm(p, 'R', fwd=40, bend=70); f.face(p, down=4)

    ADULT.acts('greet')                         # and which skeleton does it (builds.py)

    @body(ADULT.rig, 'priest')
    def priest(b):
        ADULT.flesh(b)
        ADULT.wrap(b, hem=0.12)

Lengths are shares of the person's own height: x forward, y to the right, z up. In the resting body the arms hang a little away from the
sides, the palms towards the thighs. What is held hangs on a hand and is drawn beside the resting hand (`grip`); an act then turns the hand so that the thing
points where it should. Men 1.61 to 1.68 m, women 1.50 to 1.54 m, long shins and forearms: docs/research/visual/people-animals.md, part 1.
"""
import math

import numpy as np

from .gaits import ease, wave
from .kit import Rig
from .pose import turning

METRE = 1 / 4.6

# Joints of a grown body, on the right-hand side. From Egyptian skeletons: long in thigh, shin and forearm for the trunk.
JOINTS = dict(
    root=(0.0, 0.0, 0.530), waist=(0.004, 0.0, 0.610), chest=(-0.004, 0.0, 0.700), neck=(-0.014, 0.0, 0.828), head=(-0.006, 0.0, 0.880), crown=(-0.004, 0.0, 1.0),
    arm=(-0.012, 0.102, 0.802), thigh=(0.0, 0.050, 0.527), shin=(0.006, 0.054, 0.282), foot=(-0.012, 0.055, 0.038),
)
AWAY = 18.0              # degrees by which the resting arms stand off
BENT = 10.0              # and the resting elbow is bent
UPPER, FORE, HAND = 0.188, 0.158, 0.058
HEEL, TOE = -0.040, 0.108                                                # from the ankle, along the sole


ACTS = {}


def act(name, moments=8, ms=0, stride=0.0, once=False):
    """Registers an act that every build of people can take up (`Folk.acts`): fn(f, p, t). `stride`: a share of the height."""
    def keep(fn):
        ACTS[name] = dict(fn=fn, moments=moments, ms=ms, stride=stride, once=once)
        return fn
    return keep


class Folk:
    def __init__(self, name, height, joints=None, group='people', arms=1.0, stoop=0.0):
        self.h = height * METRE
        self.stoop = stoop                                        # degrees by which the back is bent in everything they do
        self.j = JOINTS | (joints or {})
        j = {k: np.array(v, float) for k, v in self.j.items()}
        a, b = math.radians(AWAY), math.radians(BENT)
        down = np.array([0, math.sin(a), -math.cos(a)])
        fore = down * math.cos(b) + np.array([math.sin(b), 0, 0])
        j['fore'] = j['arm'] + down * UPPER * arms
        j['hand'] = j['fore'] + fore * FORE * arms
        j['palm'] = j['hand'] + fore * HAND * 0.75 * arms
        j['tips'] = j['hand'] + fore * HAND * 1.25 * arms
        self.p, self.fore = j, fore
        bones = [('root', None), ('waist', 'root'), ('chest', 'waist'), ('neck', 'chest'), ('head', 'neck')]
        rows = [(b_, up, j[b_] * self.h) for b_, up in bones]
        for s, q in (('R', 1), ('L', -1)):
            side = np.array([1, q, 1]) * self.h
            rows += [('arm' + s, 'chest', j['arm'] * side), ('fore' + s, 'arm' + s, j['fore'] * side), ('hand' + s, 'fore' + s, j['hand'] * side)]
        for s, q in (('R', 1), ('L', -1)):
            side = np.array([1, q, 1]) * self.h
            rows += [('thigh' + s, 'root', j['thigh'] * side), ('shin' + s, 'thigh' + s, j['shin'] * side), ('foot' + s, 'shin' + s, j['foot'] * side)]
        x, y = self.p['foot'][:2]
        soles = {'foot' + s: [np.array([x + HEEL, q * y, 0]) * self.h, np.array([x + TOE, q * y, 0]) * self.h] for s, q in (('R', 1), ('L', -1))}
        self.rig = Rig(group, name, rows, soles=soles, poles={'arm': (-1, 0, 0), 'thigh': (1, 0, 0)})
        self.rig.height = self.h

    def at(self, name, x=0.0, y=0.0, z=0.0):
        """A joint and a step away from it, or a place, in tiles."""
        p = self.p[name] if isinstance(name, str) else np.array(name, float)
        return (p + (x, y, z)) * self.h

    def acts(self, names):
        """Takes up acts by their names."""
        for name in names.split():
            d = ACTS[name]

            def fn(p, t, do=d['fn']):
                if self.stoop:
                    p.turn('waist', down=self.stoop * 0.35).turn('chest', down=self.stoop * 0.65).turn('neck', down=self.stoop * 0.5)
                do(self, p, t)
            fn.__module__ = d['fn'].__module__
            self.rig.act(name, moments=d['moments'], ms=d['ms'], stride=d['stride'] * self.h, once=d['once'])(fn)

    # ------------------------------------------------------------ flesh and cloth

    def flesh(self, b, woman=False, stout=1.0, arms=1.0, legs=1.0, bosom=0.0, belly=0.0, head=1.0, nose=1.0, armless=False):
        """The bare body. `stout` thickens the trunk, `arms` and `legs` the limbs; `belly` hangs over the belt. `armless`: they are under a cloak."""
        h, at, cone = self.h, self.at, b.cone
        limb = b.cone if b.mirror else b.pair                     # a body made whole gets its left arm and leg here
        b.layers[-1].update(cell=0.0030 * h / 0.36, soft=0.020 * h)
        b.layers[-1]['cuts'].append(((0, 0, 0), (0, 0, -1)))
        w = 0.92 if woman else 1.0
        # trunk: hips, waist, ribs, shoulders
        b.pair('root', at('thigh', z=0.012, y=-0.006, x=-0.010), at('waist', y=0.030, x=-0.004), (0.060 if woman else 0.054) * h * stout, 0.046 * h * stout)
        b.pair('waist', at('waist', y=0.030), at('chest', y=0.036), 0.046 * h * stout, 0.052 * h * stout * w)
        b.pair('chest', at('chest', y=0.036, x=0.004), at('chest', y=0.046, z=0.062, x=0.004), 0.052 * h * stout * w, 0.053 * h * stout * w)
        b.pair('chest', at('chest', y=0.048, z=0.066, x=0.012), at('neck', y=0.040, z=-0.026), 0.048 * h * w, 0.030 * h)
        b.pair('chest', at('neck', y=0.016, z=0.012), at('arm', y=-0.014, z=0.000), 0.029 * h, 0.033 * h * w)            # the slope of the shoulders
        if belly:
            cone('waist', at('waist', x=0.028 + 0.030 * belly, z=0.012), at('waist', x=0.024 + 0.022 * belly, z=0.055), 0.050 * h * (1 + belly * 0.5), 0.045 * h, soft=0.05 * h)
        if bosom:
            b.pair('chest', at('chest', x=0.040, y=0.038, z=0.036), at('chest', x=0.048, y=0.039, z=0.028), 0.027 * bosom * h, 0.025 * bosom * h, soft=0.012 * h)
        # neck and head
        cone('neck', at('neck', z=-0.010), at('head', z=0.012), 0.034 * h * w, 0.031 * h * w, fine=1.5)
        k, at_head = head * h, lambda x, z: self.at('head', x=x * head, z=z * head)
        cone('head', at_head(-0.014, 0.072), at_head(0.014, 0.070), 0.0480 * k, 0.0460 * k, flat=0.94, fine=2.4)
        cone('head', at_head(0.010, 0.050), at_head(0.030, 0.010), 0.040 * k, 0.020 * k, flat=0.90, fine=2.4)
        cone('head', at_head(0.054, 0.058), at_head(0.066, 0.036), 0.006 * k, 0.0085 * k * nose, fine=2.4, soft=0.008 * h)      # nose
        # arms
        q = self.p
        cone = (lambda *a, **k: None) if armless else limb
        cone('armR', at('arm', z=0.002), at(q['arm'] + (q['fore'] - q['arm']) * 0.35), 0.034 * h * arms * w, 0.029 * h * arms * w, fine=1.4)
        cone('armR', at(q['arm'] + (q['fore'] - q['arm']) * 0.35), at('fore'), 0.029 * h * arms * w, 0.0215 * h * arms * w, fine=1.4)
        belly_ = q['fore'] + (q['hand'] - q['fore']) * 0.28
        cone('foreR', at('fore'), at(belly_), 0.0215 * h * arms * w, 0.0225 * h * arms * w, fine=1.4)
        cone('foreR', at(belly_), at('hand'), 0.0225 * h * arms * w, 0.0140 * h * w, fine=1.4)
        cone('handR', at('hand'), at('palm'), 0.0145 * h, 0.0190 * h, flat=((0, 1, 0), 0.62), fine=1.8)
        cone('handR', at('palm'), at('tips'), 0.0185 * h, 0.0100 * h, flat=((0, 1, 0), 0.62), fine=1.8)
        # legs
        cone = limb
        thigh, shin, foot = q['thigh'], q['shin'], q['foot']
        cone('thighR', at('thigh', z=-0.010), at(thigh + (shin - thigh) * 0.45), 0.059 * h * legs, 0.049 * h * legs)
        cone('thighR', at(thigh + (shin - thigh) * 0.45), at('shin', z=0.010), 0.049 * h * legs, 0.034 * h * legs, fine=1.3)
        calf = shin + (foot - shin) * 0.30 + (-0.012, 0.0, 0.0)
        cone('shinR', at('shin', z=0.010), at(calf), 0.033 * h * legs, 0.0355 * h * legs, fine=1.5)
        cone('shinR', at(calf), at('foot', z=0.012), 0.0355 * h * legs, 0.0185 * h, fine=1.5)
        cone('footR', at('foot', x=-0.016, z=-0.016), at('foot', x=0.030, z=-0.018), 0.0215 * h, 0.021 * h, flat=0.92, fine=1.8)
        cone('footR', at('foot', x=0.030, z=-0.018), at('foot', x=0.088, z=-0.028, y=0.006), 0.021 * h, 0.0150 * h, fine=1.8)

    def crop(self, b, down=0.0, part=1, head=1.0):
        """Hair cut close: a cap from the brow to the nape, painted on the skull. `down`: how far lower than that it reaches."""
        m, h = self.at('head'), self.h * head
        way = np.array([0.72, 0, -0.69])
        way /= np.linalg.norm(way)
        b.paint(part, lambda p: ((p - m - np.array([0.040, 0, 0.076 - down]) * h) @ way < 0) & (p[:, 2] > m[2] + (0.022 - down) * h))

    def wrap(self, b, hem=0.312, top=0.592, room=0.009, wide=0.069, flare=1.0, part=2, knot=True, soft=0.038):
        """The linen wrap round the hips. `hem`, `top`: heights; `room`: how far it stands off the skin; `wide`: half thickness round the
        thigh at the hem."""
        h, at, q = self.h, self.at, self.p
        long = hem < q['shin'][2]
        b.layer(cell=0.0034 * h / 0.36, soft=soft * h, part=part, over=-0.004 * h, cuts=[(at((0, 0, hem)), (0, 0, -1)), (at((0, 0, top)), (-0.10, 0, 1))])
        b.pair('root', at('thigh', z=0.012, y=-0.006, x=-0.010), at('waist', y=0.030, x=-0.004), (0.058 + room) * h, (0.046 + room) * h)
        b.pair('waist', at('waist', y=0.030), at('chest', y=0.034, z=-0.02), (0.046 + room) * h, (0.048 + room) * h)
        # one tube of cloth round both legs, a little wider below than at the hips; its middle hangs between the two thighs
        below = q['shin'] * (1, 1, 0) + (0, 0, q['shin'][2] if long else hem - 0.03)
        for y0, y1 in ((0.0, 0.0), (-0.030, -0.036)):
            b.pair('thighR', at('thigh', y=y0, z=-0.01), at(below, y=y1), (0.058 + room) * h, wide * h * flare)
            if long:
                b.pair('shinR', at(below, y=y1), at('foot', y=y1, z=max(0.0, hem - 0.07)), wide * h * flare, wide * 1.06 * h * flare)
        low = (hem + 0.16) * h
        b.wind(lambda p: np.where(self.cloth(p, hem, top), np.clip((low - p[:, 2]) / (0.16 * h), 0, 1) * 0.45, 0))
        if knot:                                                    # the end that is tucked in and hangs down in front, a little to one side
            y0, x0 = 0.022, self.front(b, top - 0.012, 0.022)
            x1 = self.front(b, 0.50, 0.030)
            x2 = self.front(b, hem + 0.055, 0.044)
            rows = [[at((x0 + 0.006, y0 + 0.016, top - 0.006)), at((x0 + 0.006, y0 - 0.016, top - 0.006))], [at((x1 + 0.010, y0 + 0.032, 0.50)), at((x1 + 0.012, y0 - 0.014, 0.50))],
                    [at((x2 + 0.006, y0 + 0.046, hem + 0.055)), at((x2 + 0.010, y0 - 0.004, hem + 0.07))]]
            b.sheet(['root', ('root', 'thighR', 0.6), 'thighR'], rows, part=part, wind=[0.0, 0.25, 0.7], two=False)

    def front(self, b, z, y, way=1):
        """How far forward the skin of the layer begun last reaches at a height, in shares of the height."""
        from .mesh import Layer
        d = b.layers[-1]
        field = Layer(d['cones'], d['soft'], d['cell'], d['cuts'], d['dents'])
        x = np.linspace(0, 0.3, 400)
        inside = field.field(np.stack([way * x, np.full(400, y), np.full(400, z)], 1) * self.h) < 0
        return float(x[inside].max()) if inside.any() else 0.0

    def back(self, b, z, y):
        """The same behind."""
        return self.front(b, z, y, -1)

    def cloth(self, p, hem, top):
        """Which points lie on a wrap: outside the hands, between hem and belt."""
        h = self.h
        return (p[:, 2] < top * h) & (p[:, 2] >= (hem - 0.004) * h) & (np.abs(p[:, 1]) < 0.125 * h)

    # ------------------------------------------------------------ postures: the hips first, then back, feet, hands, and last the face

    def hips(self, p, x=0.0, y=0.0, z=None, down=0.0, right=0.0, over=0.0):
        """Where the hips are (`z` above the ground; None: as in standing) and how they are tipped."""
        p.move(x * self.h, y * self.h, 0.0 if z is None else (z - self.p['root'][2]) * self.h)
        p.turn('root', down, right, over)

    def spine(self, p, down=0.0, right=0.0, over=0.0):
        """Bends the back, half in the waist and half in the chest; the neck goes back a little."""
        p.turn('waist', down / 2, right / 2, over / 2).turn('chest', down / 2, right / 2, over / 2).turn('neck', down=-0.2 * down)

    def feet(self, p, r=(0.0, 0.0, 10.0, 0.0), l=(0.0, 0.0, 10.0, 0.0)):
        """Both soles on the ground: for each (forward, out, degrees turned out, how far the knee turns out)."""
        for s, (x, y, out, knee) in (('R', r), ('L', l)):
            self.foot(p, s, x=x, y=y, out=out, knee=knee)

    def squat(self, p, x=-0.050, z=0.168, down=14.0, right=0.0, over=0.0, ahead=0.045, wide=0.022, out=18.0, knee=0.35, y=0.0):
        """Down on the heels, the soles flat, the knees before the chest: the posture of most work on the ground."""
        self.hips(p, x=x, y=y, z=z, down=down, right=right, over=over)
        for s in 'RL':
            self.foot(p, s, x=ahead, y=wide, out=out, knee=knee)

    def shank(self, p, s, wide=0.0, lift=0.0, back=0.0):
        """A knee on the ground and the shin along it, the sole turned up. `back`: the knee so much farther back."""
        q = 1 if s == 'R' else -1
        hip = p.world('thigh' + s)[1] / self.h
        thigh = self.p['thigh'][2] - self.p['shin'][2]
        drop = hip[2] - 0.036
        knee = hip[0] + math.sqrt(max(0.0, thigh ** 2 - drop ** 2)) - back
        shin = self.p['shin'][2] - self.p['foot'][2]
        self.ankle(p, s, (knee - shin * 0.995, q * (0.052 + wide), 0.042 + lift), (1, q * 0.15, -0.5), down=162)

    def kneel(self, p, x=0.0, z=0.176, down=0.0, right=0.0, over=0.0, wide=0.012, y=0.0):
        """On both knees; at the least height the seat rests on the heels."""
        self.hips(p, x=x, y=y, z=z, down=down, right=right, over=over)
        self.shank(p, 'R', wide)
        self.shank(p, 'L', wide)

    def half(self, p, x=0.0, z=0.185, down=6.0, right=0.0, over=0.0, knee='R', ahead=0.13, y=0.0):
        """One knee on the ground, the other foot flat before it."""
        self.hips(p, x=x, y=y, z=z, down=down, right=right, over=over)
        self.shank(p, knee, 0.020)
        self.foot(p, 'L' if knee == 'R' else 'R', x=ahead, y=0.010, out=12, knee=0.25)

    def stool(self, p, x=-0.02, z=0.262, down=-2.0, right=0.0, over=0.0, ahead=0.175, wide=0.020, y=0.0):
        """Seated on a stool, a block or a step whose top is a quarter of the height above the ground."""
        self.hips(p, x=x, y=y, z=z, down=down, right=right, over=over)
        for s in 'RL':
            self.foot(p, s, x=ahead, y=wide, out=12, knee=0.22)

    def crossed(self, p, z=0.074, x=-0.03, down=-6.0, right=0.0):
        """On the ground with crossed legs."""
        self.hips(p, x=x, z=z, down=down, right=right)
        self.ankle(p, 'R', (x + 0.180, -0.040, 0.030), (1, 0.95, 0.12), over=62, right=-104)
        self.ankle(p, 'L', (x + 0.235, 0.045, 0.030), (1, -0.95, 0.12), over=-62, right=104)

    def on(self, p, bone, x, y, z):
        """Where a point of the resting body (shares of the height) that hangs on this bone is now, in the same shares."""
        return p.at(bone, np.array([x, y, z]) * self.h) / self.h

    def both(self, p, goal, apart=0.05, pole=(-0.4, 0.9, -0.5)):
        """Both hands to a place, `apart` from the middle on either side."""
        x, y, z = goal
        self.hand(p, 'R', (x, y + apart, z), pole)
        self.hand(p, 'L', (x, y - apart, z), pole)

    # ------------------------------------------------------------ poses

    def ground(self, s):
        """The resting place of an ankle."""
        q = 1 if s == 'R' else -1
        return self.p['foot'] * (1, q, 1)

    def foot(self, p, s, x=0.0, y=0.0, z=0.0, tip=0.0, out=6.0, knee=0.0, over='ball'):
        """Puts a foot down: x, y from its resting place, `tip` degrees: up on its toes (or, below nought, on its heel), turned
        outward by `out`. `knee`: how far the knee turns out."""
        q = 1 if s == 'R' else -1
        turn = turning(down=tip, right=q * out)
        flat = turning(right=q * out)
        lever = np.array([(TOE if tip > 0 else HEEL), 0, -self.p['foot'][2]])
        ankle = self.ground(s) + (x, q * y, z) + flat @ lever - turn @ lever
        p.reach('thigh' + s, 'shin' + s, self.rig['foot' + s], ankle * self.h, (1, q * (0.10 + knee), 0.05))
        p.point('foot' + s, turn)

    def ankle(self, p, s, goal, pole, down=0.0, right=0.0, over=0.0):
        """Brings the ankle to a place in the world and turns the foot so: for sitting, kneeling, squatting."""
        p.reach('thigh' + s, 'shin' + s, self.rig['foot' + s], np.array(goal) * self.h, pole)
        p.level('foot' + s, down=down, right=right, over=over)

    def arm(self, p, s, fwd=0.0, out=8.0, bend=16.0, turn=0.0):
        """An arm by its angles: how far the upper arm hangs forward and out from the side, how far the elbow is bent."""
        q = 1 if s == 'R' else -1
        p.set('arm' + s, over=q * (AWAY - out))
        p.local[p.rig.number['arm' + s]] = turning(down=-fwd, right=q * turn) @ p.local[p.rig.number['arm' + s]]
        p.set('fore' + s, down=-(bend - BENT))
        p.set('hand' + s, down=-6)

    def hand(self, p, s, goal, pole=(-0.6, 0.6, -0.6), palm=True):
        """Brings the palm (or the wrist) of a hand to a place in the world, shares of the height; `pole`: the way the elbow points (y outward)."""
        q = 1 if s == 'R' else -1
        end = self.p['palm' if palm else 'hand'] * (1, q, 1) * self.h
        p.reach('arm' + s, 'fore' + s, end, np.array(goal, float) * self.h, (pole[0], q * pole[1], pole[2]))

    def grip(self, s='R'):
        """The middle of the resting fist, in tiles: a thing held is drawn through this point."""
        return self.p['palm'] * (1, 1 if s == 'R' else -1, 1) * self.h

    def hold(self, p, s, goal, m, pole=(-0.6, 0.6, -0.6)):
        """Brings the fist to `goal` with the hand turned in the world by the matrix `m`: what it holds is turned with it."""
        q = 1 if s == 'R' else -1
        rest = self.p['palm'] * (1, q, 1) - self.p['hand'] * (1, q, 1)
        wrist = np.array(goal, float) - m @ rest
        p.reach('arm' + s, 'fore' + s, self.rig['hand' + s], wrist * self.h, (pole[0], q * pole[1], pole[2]))
        p.point('hand' + s, m)

    def face(self, p, down=0.0, right=0.0, over=0.0):
        """Holds the head level in the world, then turned so."""
        p.level('head', down=down, right=right, over=over)

    def tread(self, t, falls, stay, stride, heel=16.0, push=46.0, clear=0.022):
        """A human step: down on the heel, over on to the sole, off from the toes; then the leg swings through with a bent knee. Gives the place of
        the ankle (x from its resting place, z) and the tip of the foot in degrees."""
        s = (t - falls) % 1.0
        half = stride * stay / 2

        def stand(s):
            """On the ground: the sole lies at `half - stride * s`, the ankle turns over the heel first and over the toes last."""
            u = s / stay
            tip = -heel * (1 - ease(u, 0.0, 0.17)) + push * ease(u, 0.52, 1.06) ** 1.25
            lever = np.array([(TOE if tip > 0 else HEEL), 0, -self.p['foot'][2]])
            up = lever - turning(down=tip) @ lever
            return half - stride * s + up[0], up[2], tip
        if s < stay:
            return stand(s)
        u = (s - stay) / (1 - stay)
        d = 0.004
        a, b = np.array(stand(stay)), np.array(stand(0.0))
        va, vb = (a - np.array(stand(stay - d))) / d * (1 - stay), (np.array(stand(d)) - b) / d * (1 - stay)
        va[2], vb[2] = 40.0, 0.0
        va[1], vb[1] = min(va[1], 0.12), max(vb[1], -0.05)
        x, z, tip = (2 * u**3 - 3 * u**2 + 1) * a + (u**3 - 2 * u**2 + u) * va + (-2 * u**3 + 3 * u**2) * b + (u**3 - u**2) * vb
        return x, z + clear * math.sin(math.pi * u) ** 2, tip

    def walk(self, p, t, stride, stay=7 / 12, bob=0.010, sway=0.010, twist=5.0, lean=2.5, swing=20.0, crouch=0.012, heel=16.0, push=46.0, arms='RL', wide=0.0, clear=0.022):
        """One whole stride, two steps: the left heel comes down at 0, the right at a half. `stay` in twelfths, for an act of twelve
        moments: a foot that comes down between two moments slips."""
        beat = wave(t, stay / 2, 2)                               # highest over the standing leg
        p.move(z=(-crouch - bob * (1 - beat) / 2 * 1.6) * self.h, y=-sway * self.h * math.cos(math.tau * (t - stay / 2)), x=0.0)
        p.turn('root', down=lean, right=-twist * math.cos(math.tau * t) * -1, over=1.6 * math.cos(math.tau * (t - stay / 2)))
        p.turn('waist', right=-twist * 0.9 * math.cos(math.tau * t), over=-1.6 * math.cos(math.tau * (t - stay / 2)))
        p.turn('chest', right=-twist * 0.9 * math.cos(math.tau * t), down=-0.3 * lean)
        self.face(p, down=2.0 - 1.0 * beat)
        for s, late in (('L', 0.0), ('R', 0.5)):
            x, z, tip = self.tread(t, late, stay, stride, heel, push, clear)
            q = 1 if s == 'R' else -1
            goal = self.ground(s) + (x, -q * (0.012 - wide), z)
            p.reach('thigh' + s, 'shin' + s, self.rig['foot' + s], goal * self.h, (1, q * 0.08, 0.05))
            p.level('foot' + s, down=tip, right=q * 5)
        for s, late in (('L', 0.5), ('R', 0.0)):                  # each arm goes with the other leg
            if s in arms:
                k = math.cos(math.tau * (t - late))
                self.arm(p, s, fwd=swing * k + 0.12 * swing, out=6, bend=14 + 0.6 * swing * (0.5 + 0.5 * k))

    def breathe(self, p, t, much=1.0):
        p.turn('chest', down=-0.8 * much * wave(t, 0, 2))
