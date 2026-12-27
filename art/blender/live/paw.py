# SPDX-License-Identifier: GPL-3.0-or-later
"""Workshop for beasts that go on paws: dogs, foxes, cats, the mongoose. They are built and walk like the hoofed ones (`four.py`); what they do on
the ground is their own: they sit on the haunches, lie with the forearms stretched ahead, sleep flat on the side or rolled up, dig, creep and leap.
"""
import math

import numpy as np

from . import gaits
from .four import Four
from .gaits import bump, ease, wave

JOINTS = dict(
    hip=(-0.43, 0.80), stifle=(-0.27, 0.50), hock=(-0.56, 0.275), heel=(-0.525, 0.065), toeB=(-0.445, 0.0),
    shoulder=(0.46, 0.66), elbow=(0.325, 0.50), wrist=(0.345, 0.175), ankle=(0.352, 0.065), toeF=(0.425, 0.0),
    croup=(-0.42, 0.955), waist=(-0.05, 0.85), neck=(0.40, 0.83), nape=(0.56, 1.03), poll=(0.70, 1.20), chin=(0.74, 1.10), nose=(1.025, 1.085),
    tail=[(-0.57, 0.89), (-0.68, 0.72), (-0.735, 0.53), (-0.77, 0.33)],
)
WIDE = dict(hip=0.10, hind=0.095, shoulder=0.095, fore=0.085, ear=0.06)
WAYS = dict(walk=1.20, trot=1.95, run=3.3, gallop=gaits.ROTARY, lift=0.10, high=0.20, nod=2.5, sway=2.6, bob=0.010, bounce=0.05, wrist=52, tip=40, up=9.0, walking=9.0,
            tail=10.0, ear=0.7, graze=52, drink=44, crane=0.97, prick=0.15, lie=0.50, lean=5.0, call=-20.0, gape=20.0,
            side=0.635, haunch=0.215, trail=1)                          # how far it sinks when it lies flat on its side; how high the hip is when it sits; from which of its bones the tail lies on the ground

BEND = 0.36                                                            # a supple back that sits: how much of the steepness of the hips the shoulders take back


class Paw(Four):
    ALL = Four.ALL | dict(sit=(8, 4200), dig=(8, 900), creep=(12, 0), crouch=(6, 3600), pounce=(14, 1300), howl=(10, 4200), listen=(8, 3000), curl=(4, 5200), yawn=(10, 2600), stretch=(12, 2800),
                          sleep=(4, 4800), wag=(8, 760))

    def __init__(self, name, height, joints=None, wide=None, ways=None, group='beasts'):
        super().__init__(name, height, JOINTS | (joints or {}), WIDE | (wide or {}), WAYS | (ways or {}), group)

    def acts(self, names):
        for name in names.split():
            moments, ms = self.ALL[name]
            w = self.ways
            stride = {'walk': w['walk'], 'trot': w['trot'], 'run': w['run'], 'swim': 0.9, 'creep': w['walk'] * 0.8}.get(name, 0.0)
            how = getattr(self, 'do_' + name)

            def fn(p, t, how=how):
                how(p, t)
            fn.__module__ = self.module or __name__
            self.rig.act(name, moments=moments, ms=ms, stride=stride * self.h, once=name in self.ONCE)(fn)

    # ---- on the ground

    def arms_out(self, p, reach=0.36, wide=0.02, pull=0.0):
        """Elbows and forearms on the ground, the paws ahead."""
        h = self.h
        for s, q in (('R', 1), ('L', -1)):
            sx = p.world('arm' + s)[1][0] / h
            wrist = np.array([sx + reach - 0.06 * (s == 'L') + pull, q * (self.w['fore'] + wide), 0.045]) * h
            p.reach('arm' + s, 'fore' + s, self.rig['shin' + s], wrist, (-1, 0.45 * q, 0.30))
            p.level('shin' + s, down=-86).level('hoof' + s, down=-4)

    def haunches(self, p, hock=-0.04, foot=0.28, wide=0.05, up=0.75):
        """Hind legs folded at both sides of the belly, the whole foot on the ground; `hock`: how far ahead of the hip."""
        h, hip = self.h, p.world('root')[1][0] / self.h
        for s, q in (('R', 1), ('L', -1)):
            y = q * (self.w['hind'] + wide)
            p.reach('thigh' + s, 'shank' + s, self.rig['cannon' + s], np.array([hip + hock, y, 0.045]) * h, (1, 0.5 * q, up))
            p.level('cannon' + s, down=-84, right=q * 5).level('foot' + s, down=-4, right=q * 5)

    def lying(self, p, t):
        w = self.ways
        breath = wave(t, 0, 1)
        p.move(z=(-w['lie'] + 0.004 * breath) * self.h)
        p.turn('root', over=-w['lean']).turn('chest', over=w['lean'] * 0.8, down=-0.7 * breath)
        self.arms_out(p)
        self.haunches(p, hock=-0.10, up=0.15)
        self.trail(p, 16)

    def trail(self, p, curl=0.0, floor=0.05):
        """The tail laid along the ground, bent round to one side."""
        pts = self.j['tail']
        for k, bone in enumerate(self.tail):
            a, e = np.array(pts[k]), np.array(pts[k + 1])
            if k < self.ways['trail']:
                p.turn(bone, down=-2, over=9)
                continue
            fall = (p.world(bone)[1][2] / self.h - floor) / np.linalg.norm(e - a)
            p.level(bone, down=math.degrees(math.atan2(a[1] - e[1], a[0] - e[0])) - math.degrees(math.asin(max(-0.98, min(0.98, fall)))), right=curl * (k + 1))

    def do_lie(self, p, t):
        self.lying(p, t)
        self.carry(p, 2 + 1.2 * wave(t, 0.1), 0, right=-12 + 9 * math.sin(math.tau * t))
        self.flick(p, t)

    def do_crouch(self, p, t):
        """Flat on the ground and ready to spring, the head low."""
        self.lying(p, t)
        p.move(z=0.035 * self.h).turn('chest', down=3)
        self.arms_out(p, 0.27)
        self.haunches(p, hock=-0.10, up=0.25)
        self.carry(p, 34, 3, right=2.5 * math.sin(math.tau * t))
        self.trail(p, 5 + 5 * math.sin(math.tau * t))

    def do_sleep(self, p, t):
        """Flat on its side in the shade, all legs stretched out."""
        w, h = self.ways, self.h
        breath = wave(t)
        p.move(z=(-w['side'] + 0.004 * breath) * h, y=-0.42 * h)
        p.turn('root', over=87).turn('chest', over=1 + 0.8 * breath)
        for s, a, c, e in (('R', -20, 22, -8), ('L', -6, 14, -4)):
            p.turn('arm' + s, down=a).turn('fore' + s, down=c).turn('shin' + s, down=e).turn('hoof' + s, down=26)
        for s, a, c, e in (('R', -16, 26, -20), ('L', 2, 12, -10)):
            p.turn('thigh' + s, down=a).turn('shank' + s, down=c).turn('cannon' + s, down=e).turn('foot' + s, down=30)
        p.turn('neck', down=6, right=6).turn('nape', down=10, right=4).turn('head', down=6)
        for k, bone in enumerate(self.tail):
            p.turn(bone, down=6 - 5 * k)
        p.turn('earR', right=-16 * bump(t, 0.6, 0.2))

    def do_curl(self, p, t):
        """Rolled up, the nose under the tail."""
        breath = wave(t)
        self.lying(p, t)
        p.move(z=-0.03 * self.h).turn('chest', right=30, over=-4, down=2 - 0.8 * breath)
        self.arms_out(p, 0.13, -0.01)
        p.turn('neck', right=62, down=34).turn('nape', right=52, down=14)
        p.level('head', down=12, right=172, over=-12)
        self.trail(p, -42)

    def do_sit(self, p, t):
        """On the haunches, the forelegs upright."""
        w, h = self.ways, self.h
        breath = wave(t, 0, 2)
        hip = self.j['hip']
        front = self.j['shoulder']
        # the trunk leans back over the haunches until the forelegs just stand
        long = front[0] - hip[0]
        rise = math.degrees(math.asin(min(0.95, (front[1] - w['haunch'] - (front[1] - hip[1]) * 0.6) / math.hypot(long, front[1] - hip[1]))))
        p.move(z=(w['haunch'] - hip[1]) * h, x=0.10 * h)
        arch = w.get('arch', 0.0)
        if arch:                                                        # a supple back: drawn together and steep over the rump, flatter at the shoulders
            rise = self._arched(arch)
            p.move(x=-arch * h, bone='chest').turn('root', down=-rise).turn('chest', down=rise * BEND - 0.5 * breath)
            rise *= 1 - BEND
        else:
            p.turn('root', down=-rise * 0.92).turn('chest', down=-rise * 0.16 - 0.5 * breath)
        self.haunches(p, -0.07, 0.2, 0.045)
        for s, q in (('R', 1), ('L', -1)):
            sx = p.world('arm' + s)[1][0] / h
            goal = np.array([sx - self.j['shoulder'][0] + 0.02 - 0.03 * (s == 'L'), 0, 0])
            self.foot(p, 'hoof' + s, goal[0], 0, 0)
        p.turn('neck', down=rise * 0.55).turn('nape', down=rise * 0.25)
        p.level('head', down=-1 + 1.5 * wave(t, 0.2), right=16 * math.sin(math.tau * t))
        if self.ways['trail']:
            p.turn('tail1', down=-rise * 0.4 + 8, over=5 * math.sin(math.tau * t))
        self.trail(p, 14 + 5 * math.sin(math.tau * t))
        self.flick(p, t)

    def _arched(self, arch):
        """How steep the hips must stand so that the shoulders are as high as the forelegs are long, when the chest is drawn back by `arch`."""
        hip, waist, front = (np.array(self.j[k]) for k in ('hip', 'waist', 'shoulder'))
        (a, c), (d, e) = waist - hip - (arch, 0), front - waist
        for rise in range(20, 84):
            q, r = math.radians(rise), math.radians(rise * (1 - BEND))
            if self.ways['haunch'] + a * math.sin(q) + c * math.cos(q) + d * math.sin(r) + e * math.cos(r) >= front[1] * 1.01:
                break
        return rise

    def do_down(self, p, t):
        self._sink(p, ease(t, 0.0, 0.85))

    def do_up(self, p, t):
        self._sink(p, 1 - ease(t, 0.1, 0.95))

    def _between(self, p, fore, hind, t):
        self._sink(p, (fore + hind) / 2)

    def _sink(self, p, k):
        """From standing down on to elbows and haunches."""
        from .pose import Pose
        from .four import part_way
        a, c = Pose(self.rig), Pose(self.rig)
        self.do_stand(a, 0.0)
        self.do_lie(c, 0.0)
        for n in range(len(p.local)):
            p.local[n] = part_way(a.local[n], c.local[n], k)
            p.shift[n] = a.shift[n] * (1 - k) + c.shift[n] * k
        # no paw goes into the ground on the way, nor hangs in the air
        low = min(p.at(b, self.rig.soles[b][0])[2] for b in ('footR', 'footL', 'hoofR', 'hoofL'))
        p.move(z=-low if low < 0 else 0.0)

    # ---- on the hunt and at the rubbish heap

    def do_dig(self, p, t):
        """Both fore paws throw the earth back by turns, the nose is in the hole."""
        h = self.h
        p.move(z=-0.10 * h, x=-0.02 * h).turn('root', down=6).turn('chest', down=9)
        self.plant(p, {'footR': (0.05, 0.03), 'footL': (-0.02, -0.03)})
        for s, late in (('R', 0.0), ('L', 0.25)):
            a = math.tau * (2 * t - late * 2)
            self.foot(p, 'hoof' + s, 0.10 + 0.13 * math.cos(a), 0, max(0.006, 0.075 * math.sin(a)), 30 - 26 * math.cos(a), bend=16 + 16 * math.sin(a))
        self.carry(p, 44 + 2.5 * wave(t, 0, 2), 34 + 3 * wave(t, 0.1, 2), right=4 * math.sin(math.tau * t))
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=8 * math.sin(math.tau * (t - 0.1 * k)))

    def do_creep(self, p, t):
        """Slinking: the body low between the shoulder blades, the head stretched ahead."""
        w = dict(self.ways)
        p.move(z=-0.15 * self.h).turn('root', down=1.5).turn('chest', down=1)
        keep, self.ways = self.ways, self.ways | dict(walking=30, nod=1.0, lift=w['lift'] * 0.8, head=0)
        self.do_walk(p, t, share=0.8)
        self.ways = keep
        p.level('head', down=5)

    def do_pounce(self, p, t):
        """The leap on a mouse in the grass: gathered, up in a high bow, and down on the spot with both fore paws and the nose together."""
        h = self.h
        crouch = bump(t, 0.10, 0.16)
        k = (t - 0.16) / 0.50
        air = math.sin(math.pi * k) if 0 < k < 1 else 0.0
        pitch = -34 * air * (1 - k) * 1.6 + 46 * air * k * 1.4 if air else 0.0
        land = bump(t, 0.72, 0.16)
        p.move(x=-0.03 * crouch * h, z=(0.52 * air - 0.14 * crouch - 0.07 * land) * h)
        p.turn('root', down=pitch * 0.75 + 7 * land).turn('chest', down=pitch * 0.25 + 9 * land)
        if air:
            # the paws are drawn up under the body as far as shoulder and hip have risen, and come down where they stood
            for foot, joint, tuck, ahead in (('hoof', 'arm', 0.10, 0.12), ('foot', 'thigh', 0.06, -0.10)):
                for s in 'RL':
                    up = (p.world(joint + s)[1] - self.rig[joint + s]) / h
                    self.foot(p, foot + s, x=0.03 + (up[0] + ahead) * air, z=max(0.010, up[2] + tuck * air), tip=24 * air)
        else:
            self.plant(p, {foot + s: (0.03, 0) for foot in ('hoof', 'foot') for s in 'RL'})
        self.carry(p, 10 * crouch + 30 * land + 12 * air, 8 * crouch + 44 * land + 26 * air * max(0, k if air else 0))
        for i, bone in enumerate(self.tail):
            p.turn(bone, down=(26 * air if i == 0 else 4 * air))

    def do_listen(self, p, t):
        """Quite still, the head tipped to one side and then the other, the ears towards the ground."""
        self.plant(p, {'footL': (-0.04, 0), 'hoofR': (0.03, 0)})
        side = math.sin(math.tau * t)
        self.carry(p, 12, 20, right=8 * side, over=13 * side)
        for s, q in (('R', 1), ('L', -1)):
            p.turn('ear' + s, right=-q * 14)
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=3 * math.sin(math.tau * (t - 0.1 * k)))

    def do_howl(self, p, t):
        """The muzzle to the sky; the voice swells and dies away."""
        voice = ease(t, 0.06, 0.24) * (1 - ease(t, 0.78, 0.96))
        p.turn('chest', down=-3 * voice)
        self.plant(p, {'footL': (-0.05, 0), 'hoofL': (0.03, 0)})
        self.carry(p, -14 * voice, -52 * voice + 1.5 * wave(t, 0, 5) * voice)
        p.set('jaw', down=15 * voice)
        for s in 'RL':
            p.turn('ear' + s, down=-24 * voice)

    def do_call(self, p, t):
        """Barking: two or three short barks, each throws the head up."""
        yap = bump(t, 0.14, 0.07) + bump(t, 0.34, 0.07) + bump(t, 0.62, 0.07)
        p.turn('chest', down=-2.0 * yap).move(x=0.02 * self.h * yap)
        self.plant(p, {'footL': (-0.06, 0), 'hoofL': (0.03, 0)})
        self.carry(p, -6 + 5 * yap, -4 - 13 * yap)
        p.set('jaw', down=self.ways['gape'] * yap)
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=7 * math.sin(math.tau * (2 * t - 0.1 * k)))

    def do_yawn(self, p, t):
        """Sitting, a wide yawn."""
        self.do_sit(p, 0.0)
        wide = ease(t, 0.15, 0.45) * (1 - ease(t, 0.62, 0.85))
        p.level('head', down=-24 * wide)
        p.set('jaw', down=36 * wide)

    def do_stretch(self, p, t):
        """After sleep: the forelegs far ahead, the chest down, the rump up; then the weight comes forward."""
        k = ease(t, 0.08, 0.35) * (1 - ease(t, 0.60, 0.92))
        h = self.h
        p.move(z=-0.16 * h * k, x=-0.07 * h * k).turn('root', down=15 * k).turn('chest', down=8 * k)
        self.plant(p, {'footR': (0.0, 0), 'footL': (-0.03, 0), 'hoofR': (0.20 * k, 0), 'hoofL': (0.24 * k, 0)})
        self.carry(p, -26 * k, -10 * k)
        for i, bone in enumerate(self.tail):
            p.turn(bone, down=(20 * k if i == 0 else 0))

    def do_scratch(self, p, t):
        """Sits and scratches behind the ear with one hind foot."""
        self.do_sit(p, 0.0)
        h = self.h
        a = math.tau * 3 * t
        head = p.world('head')[1]
        goal = head + np.array([0.02 + 0.03 * math.cos(a), 0.10, -0.03 + 0.05 * math.sin(a)]) * h
        p.reach('thighR', 'shankR', self.rig['cannonR'], np.array([0.10, 0.30, 0.52 + 0.03 * math.sin(a)]) * h, (0.3, 1, 0.3))
        way = goal - p.world('cannonR')[1]
        n = np.linalg.norm(way)
        p.level('cannonR', down=-90 - math.degrees(math.asin(max(-1, min(1, way[2] / n)))), right=math.degrees(math.atan2(way[1], way[0])))
        p.level('head', down=10, right=20, over=24 + 3 * math.sin(a))

    def do_wag(self, p, t):
        """Glad of somebody: the whole hind part wags."""
        a = math.sin(math.tau * 2 * t)
        p.turn('root', right=5 * a).turn('chest', right=-7 * a)
        self.plant(p, {'footR': (0.03, 0), 'footL': (-0.03, 0)})
        self.carry(p, 4, -4, right=5 * a)
        for k, bone in enumerate(self.tail):
            p.turn(bone, right=(26 - 5 * k) * math.sin(math.tau * (2 * t - 0.08 * k)))
        for s in 'RL':
            p.turn('ear' + s, down=-16)
