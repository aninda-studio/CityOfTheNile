# SPDX-License-Identifier: GPL-3.0-or-later
"""Beasts of the river: the hippopotamus with its calf, the Nile crocodile, and on the same sprawling skeleton the monitor, the small lizards and the
softshell turtle. Sizes, colours and what is wrongly drawn: docs/research/life/animals-wild.md. Hippo: 3.5 m long, 1.5 m at the shoulder,
purple-grey or slate brown, brownish pink below and round eyes and ears. Crocodile: 3 m, green to bronze with black bands, belly yellowish.
Monitor: 1.35 m, olive brown with a dark net and yellow spots. Turtle: a flat leathery disc with a yellowish edge, a snout like a short pipe.
"""
import math

import numpy as np

from .four import Four
from .gaits import bump, ease, wave
from .kit import body

HIPPO = Four('hippo', 1.50, joints=dict(
    hip=(-0.74, 0.70), stifle=(-0.58, 0.47), hock=(-0.76, 0.24), heel=(-0.75, 0.085), toeB=(-0.67, 0.0),
    shoulder=(0.56, 0.60), elbow=(0.45, 0.40), wrist=(0.475, 0.215), ankle=(0.475, 0.085), toeF=(0.555, 0.0),
    croup=(-0.72, 0.95), waist=(-0.08, 0.70), neck=(0.60, 0.67), nape=(0.76, 0.70), poll=(0.92, 0.725), chin=(0.95, 0.56), nose=(1.40, 0.58),
    tail=[(-0.98, 0.80), (-1.02, 0.68), (-1.03, 0.56)]),
    wide=dict(hip=0.19, hind=0.20, shoulder=0.19, fore=0.20, ear=0.12),
    ways=dict(walk=0.86, trot=1.35, run=1.55, lift=0.06, high=0.09, nod=1.6, sway=2.6, bob=0.008, bounce=0.02, wrist=36, tip=30, up=5.0, walking=5.0, graze=44, drink=48,
              crane=0.93, lie=0.185, lean=5.0, tail=12.0, ear=1.6, call=-14.0, gape=30.0))
HIPPO.module = __name__
HIPPO.acts('stand alert walk trot call')
HIPPO.rig.acts['run'] = HIPPO.rig.acts['trot']                         # it trots at every speed


@body(HIPPO.rig, 'hippo', near=700, far=200)
def hippo(b):
    f, h = HIPPO, HIPPO.h
    b.layers[0].update(cell=0.0068, soft=0.03)
    f.flesh(b, chest=0.330, belly=0.372, rump=0.300, narrow=0.96, sag=0.02, back=-0.015, neck=(0.285, 0.205), thin=0.90, skull=0.165, muzzle=0.135, thigh=0.215, arm=0.150, bone=0.082,
            foot=0.096, hooves=2, jaw=0.0, wither=0.10, brow=1.0, hooks=0.0)
    b.cone('head', f.at((0.93, 0.775)), f.at((1.10, 0.72)), 0.150 * h, 0.125 * h, flat=1.05)
    # the great muzzle, wider than the brow, broad and square in front, closed between its two halves; the cheeks run into it without a waist
    b.pair('head', f.at((1.04, 0.660), y=0.075), f.at((1.20, 0.640), y=0.095), 0.118 * h, 0.112 * h, fine=1.3, soft=0.030)
    b.pair('head', f.at((1.20, 0.640), y=0.100), f.at((1.355, 0.612), y=0.128), 0.116 * h, 0.110 * h, fine=1.6, soft=0.026)
    b.cone('head', f.at((1.372, 0.618), y=0.0), f.at((1.360, 0.612), y=0.128), 0.112 * h, 0.108 * h, fine=1.6, soft=0.026)
    # bumps of eyes and nostrils, that stay above the water
    b.pair('head', f.at((1.045, 0.875), y=0.110), f.at((1.070, 0.880), y=0.110), 0.046 * h, 0.040 * h, fine=1.8, soft=0.006)
    b.pair('head', f.at((1.37, 0.715), y=0.085), f.at((1.39, 0.710), y=0.085), 0.040 * h, 0.036 * h, fine=1.8, soft=0.006)
    f.spots(b, f.at((1.395, 0.748), y=0.088), 0.024, out=(0.35, 0.1, 1), long=(0.6, 0.8, 0))
    f.spots(b, f.at((1.062, 0.893), y=0.150), 0.020, out=(0.1, 1, 0.45))
    f.ears(b, [(-0.030, 0.118, 0.135), (-0.040, 0.142, 0.172), (-0.040, 0.158, 0.205), (-0.034, 0.165, 0.226)], [0.026, 0.044, 0.040, 0.0], part=0, thick=0.6)
    f.rope(b, (0.040, 0.020), tuft=(0.12, 0.030), tuft_part=2)
    b.paint(1, lambda p: (p[:, 2] < 0.27 * h) & (p[:, 0] < 0.42 * h) & (p[:, 0] > -0.45 * h) & (np.abs(p[:, 1]) < 0.17 * h))
    b.paint(1, lambda p: (p[:, 2] < 0.530 * h) & (p[:, 0] > 1.02 * h) & (np.abs(p[:, 1]) < 0.13 * h))          # the roof of the mouth
    # the lower jaw is a skin of its own, so that the mouth is open when it yawns
    b.layer(cell=0.0068, soft=0.012)
    b.cone('jaw', f.at((0.98, 0.53)), f.at((1.30, 0.480)), 0.105 * h, 0.092 * h, flat=1.80)
    b.paint(1, lambda p: p[:, 2] > 0.545 * h)
    for x, y, long in ((1.31, 0.125, 0.13), (1.36, 0.040, 0.10)):
        b.tube('jaw', [f.at((x, 0.52), y=y), f.at((x + 0.015, 0.52 + long), y=y * 1.10)], [0.024 * h, 0.0], part=3, sides=4, both=True, far=False)


def mouth(p, t, low, steep, side=0.0):
    """The broad lips on the grass; the thick neck stays nearly level."""
    f = HIPPO
    f.bow(p, 8)
    f.muzzle(p, None, low, steep, right=9 * side, y=0.06 * side)


@HIPPO.rig.act('graze', moments=8, ms=3600)
def graze(p, t):
    """Mown with the lips, in short swings from side to side."""
    side = math.sin(math.tau * t)
    mouth(p, t, 0.125 + 0.015 * wave(t, 0, 3), 42 - 2 * wave(t, 0, 3), side)
    HIPPO.plant(p, {'hoofL': (0.08, 0.0), 'hoofR': (-0.05, 0.0), 'footR': (0.05, 0), 'footL': (-0.06, 0)})
    HIPPO.idle(p, t, 0.8)


@HIPPO.rig.act('drink', moments=6, ms=3000)
def drink(p, t):
    mouth(p, t, 0.110 + 0.008 * wave(t, 0, 2), 42)
    HIPPO.plant(p, {'hoofL': (0.05, 0.0), 'footL': (-0.05, 0)})
    HIPPO.idle(p, t, 0.8)


def on_the_belly(p, t):
    """Flat on the belly like a sack, the short legs folded under its sides."""
    f, h = HIPPO, HIPPO.h
    breath = wave(t)
    p.move(z=(-f.ways['lie'] + 0.006 * breath) * h).turn('root', over=-3).turn('chest', over=2.4, down=0.6 - 0.6 * breath)
    f.plant(p, {'footR': (0.18, 0.07), 'footL': (0.10, -0.07), 'hoofR': (0.10, 0.05), 'hoofL': (0.03, -0.05)})
    for k, bone in enumerate(f.tail):
        p.turn(bone, down=14, over=6)


@HIPPO.rig.act('lie', moments=5, ms=5000)
def lie(p, t):
    on_the_belly(p, t)
    HIPPO.carry(p, 2 + 1.0 * wave(t, 0.1), 0, right=8 * math.sin(math.tau * t))
    HIPPO.flick(p, t)


@HIPPO.rig.act('sleep', moments=4, ms=5600)
def sleep(p, t):
    """The chin on the sand."""
    on_the_belly(p, t)
    HIPPO.muzzle(p, None, 0.165, 13, right=5)
    p.turn('earR', right=-26 * bump(t, 0.5, 0.15))


@HIPPO.rig.act('float', moments=8, ms=4800)
def float_(p, t):
    """Resting in the water: eyes, ears and nostrils are out in one line, and behind them a low island, which is the back.
    The ears flick the water away."""
    f, h = HIPPO, HIPPO.h
    p.move(z=0.010 * h * wave(t))
    f.plant(p, {'footR': (0.04, 0), 'footL': (-0.06, 0), 'hoofL': (0.05, 0)})
    p.turn('neck', down=-14 + 1.0 * wave(t, 0.1)).turn('nape', down=-9)
    p.level('head', down=-20 + 1.2 * wave(t, 0.15), right=7 * math.sin(math.tau * t))
    for s, q in (('R', 1), ('L', -1)):
        k = bump(t, 0.30, 0.10) + bump(t, 0.42, 0.06)
        p.turn('ear' + s, right=-q * 60 * k, over=q * 25 * k)


@HIPPO.rig.act('yawn', moments=12, ms=3400)
def yawn(p, t):
    """The threat that looks like a yawn: head thrown back, the lower jaw down as far as it goes."""
    f, h = HIPPO, HIPPO.h
    wide = ease(t, 0.10, 0.38) * (1 - ease(t, 0.66, 0.90))
    f.plant(p, {'footR': (0.04, 0), 'footL': (-0.06, 0), 'hoofL': (0.05, 0)})
    p.move(z=0.05 * h * wide).turn('chest', down=-6 * wide)
    p.turn('neck', down=-8 - 10 * wide).turn('nape', down=-6 - 12 * wide)
    p.level('head', down=-14 - 34 * wide, right=4 * math.sin(math.tau * t))
    p.set('jaw', down=66 * wide)


# ---------------------------------------------------------------- those that sprawl

class Crawl(Four):
    """Elbows and knees out to the sides; trunk and tail swing with every step."""

    def foot(self, p, foot, x=0.0, y=0.0, z=0.0, tip=0.0, bend=None):
        from .pose import turning
        hind, s = foot.startswith('foot'), foot[-1]
        q = 1 if s == 'R' else -1
        rest = self.at('toeB' if hind else 'toeF', y=q * self.w['hind' if hind else 'fore'])
        joint = self.rig[foot]
        goal = rest + np.array([x, y, z]) * self.h + turning(down=tip) @ (joint - rest)
        if hind:
            p.leg('thigh' + s, 'shank' + s, 'cannon' + s, joint, goal, (0.6, 1.0 * q, 0.25))
        else:
            p.leg('arm' + s, 'fore' + s, 'shin' + s, joint, goal, (-0.7, 1.0 * q, 0.15), bend=0.0)
        p.level(foot, down=tip, right=q * 22)

    def wag(self, p, t, much, beats=1, late=0.13):
        """The tail follows the trunk in one long wave."""
        for k, bone in enumerate(self.tail):
            p.turn(bone, right=much * (0.55 + 0.25 * k) * math.sin(math.tau * (beats * t - late * k)))

    def do_walk(self, p, t, lower=None, share=1.0):
        from . import gaits
        w = self.ways
        swing = w['sway']
        p.move(z=-0.03 * self.h, y=0.02 * self.h * math.sin(math.tau * t))
        p.turn('root', right=swing * wave(t, 0.0), over=2 * math.sin(math.tau * t)).turn('chest', right=-swing * 1.9 * wave(t, 0.0), over=-3 * math.sin(math.tau * t))
        self.stride(p, t, gaits.even(gaits.WALK, self.ALL['walk'][0]), w['walk'] * share, w['lift'], 0, scapula=0.0, roll=w.get('roll', 0.5))
        p.turn('neck', right=swing * 0.55 * wave(t, 0.05)).turn('nape', right=swing * 0.45 * wave(t, 0.08))
        self.wag(p, t + 0.42, swing * 1.9)

    def do_run(self, p, t):
        from . import gaits
        w = self.ways
        swing = w['sway'] * 1.25
        p.move(z=0.04 * self.h)
        p.turn('root', right=swing * wave(t, 0.0)).turn('chest', right=-swing * 1.9 * wave(t, 0.0))
        self.stride(p, t, gaits.even(gaits.TROT, self.ALL['run'][0]), w['run'], w['high'], 0, scapula=0.0, roll=w.get('roll', 0.5))
        p.turn('neck', right=swing * 0.5 * wave(t, 0.05)).turn('nape', right=swing * 0.4 * wave(t, 0.08))
        self.wag(p, t + 0.42, swing * 2.0)

    def do_stand(self, p, t):
        p.move(z=(-0.04 + 0.006 * wave(t)) * self.h)
        self.plant(p, {'footR': (0.06, 0), 'footL': (-0.08, 0), 'hoofL': (0.06, 0)})
        p.turn('nape', right=6 * math.sin(math.tau * t))
        self.wag(p, t, 3)

    def do_alert(self, p, t):
        self.do_stand(p, t)
        p.turn('neck', down=-13).turn('nape', down=-9).turn('head', down=9)

    def flat_out(self, p, t):
        """Belly on the ground, the legs out to the sides."""
        p.move(z=(-self.ways['lie'] + 0.006 * wave(t)) * self.h)
        self.plant(p, {'footR': (0.02, 0.16), 'footL': (-0.22, -0.14), 'hoofR': (0.04, 0.10), 'hoofL': (-0.10, -0.12)})
        for k, bone in enumerate(self.tail):
            p.turn(bone, right=[-5, -9, -12, -10][min(k, 3)], down=[2, 4, 3, 2][min(k, 3)])

    def do_lie(self, p, t):
        self.flat_out(p, t)
        p.turn('nape', right=3).turn('neck', right=2)

    def do_sleep(self, p, t):
        self.do_lie(p, t)

    def do_graze(self, p, t):
        """Nosing and tasting along the ground."""
        side = math.sin(math.tau * t)
        p.move(z=-0.05 * self.h)
        self.plant(p, {'footR': (0.06, 0), 'footL': (-0.08, 0), 'hoofL': (0.08, 0)})
        p.turn('neck', down=11, right=14 * side).turn('nape', down=8, right=10 * side).turn('head', down=5 + 3 * wave(t, 0, 3))
        self.wag(p, t, 4)

    def do_swim(self, p, t):
        """The tail drives, the legs lie back along the body, and the head is held up to the surface."""
        a = self.ways['sway'] * 0.45
        p.turn('root', down=-3, right=a * wave(t, 0.0)).turn('chest', right=-a * 1.2 * wave(t, 0.0))
        self.look_out(p, 9)
        for s, q in (('R', 1), ('L', -1)):
            p.turn('arm' + s, down=62, over=q * 10).turn('fore' + s, down=12).turn('hoof' + s, down=30)
            p.turn('thigh' + s, down=52, over=q * 8).turn('shank' + s, down=18).turn('cannon' + s, down=12).turn('foot' + s, down=26)
        self.wag(p, t + 0.35, self.ways['sway'] * 2.6, late=0.17)

    def look_out(self, p, up):
        """Eyes and nostrils in one line at the surface, whatever the trunk does below."""
        p.turn('neck', down=-up).turn('nape', down=-up * 0.8)
        p.level('head', down=-12)

    def do_float(self, p, t):
        """Like a log that hangs a little by its tail: eyes and nostrils are out, then some plates of the back, and nothing stirs."""
        p.move(z=0.015 * self.h * wave(t))
        p.turn('root', down=-4.5).turn('chest', down=-1)
        for s, q in (('R', 1), ('L', -1)):
            p.turn('arm' + s, down=48, over=q * 16).turn('thigh' + s, down=42, over=q * 14)
        self.look_out(p, 8)
        self.wag(p, t, 3.5, late=0.16)


Crawl.ALL = Four.ALL | dict(walk=(16, 0), run=(14, 0), float=(6, 4600), graze=(8, 2600), lie=(4, 4600))

CROC = Crawl('crawler', 0.45, joints=dict(
    hip=(-1.25, 0.50), stifle=(-1.00, 0.43), hock=(-1.26, 0.23), heel=(-1.30, 0.075), toeB=(-1.10, 0.0),
    shoulder=(1.10, 0.47), elbow=(0.95, 0.37), wrist=(1.05, 0.19), ankle=(1.08, 0.075), toeF=(1.26, 0.0),
    croup=(-1.20, 0.76), waist=(-0.08, 0.52), neck=(1.25, 0.50), nape=(1.52, 0.50), poll=(1.78, 0.50), chin=(1.84, 0.40), nose=(2.98, 0.34),
    tail=[(-1.62, 0.50), (-2.35, 0.40), (-3.00, 0.28), (-3.55, 0.17)]),
    wide=dict(hip=0.20, hind=0.50, shoulder=0.21, fore=0.49, ear=0.10),
    ways=dict(walk=1.20, run=1.75, lift=0.16, high=0.20, sway=8.0, tip=12, lie=0.215))
CROC.module = __name__
CROC.acts('stand alert walk run graze lie swim float')


@CROC.rig.act('gape', moments=4, ms=5200)
def gape(p, t):
    """In the sun with the mouth open."""
    CROC.flat_out(p, t)
    p.turn('neck', down=-6).turn('nape', down=-5).turn('head', down=-14)
    p.set('jaw', down=30 + 0.8 * wave(t))


def crawler(b, f, trunk, wide, neck, tail, legs, thin=0.55, part=0):
    """`trunk`: half its depth at shoulder, belly and hip; `wide`: breadth to depth; `neck` (at the breast, behind the head); `tail`: half its depth
    at the root, at a third, two thirds and the tip; `legs` a measure for their thickness; `thin`: breadth to depth of the tail's end."""
    h, at = f.h, f.at
    b.layers[0]['cuts'].append(((0, 0, 0), (0, 0, -1)))
    b.cone('chest', at((1.12, 0.50)), at((0.35, 0.52)), trunk[0] * h, trunk[1] * h, flat=wide, part=part)
    b.cone('chest', at((0.35, 0.52)), at((-0.08, 0.52)), trunk[1] * h, trunk[1] * h, flat=wide, part=part)
    b.cone('root', at((-0.08, 0.52)), at((-0.60, 0.52)), trunk[1] * h, trunk[1] * 0.97 * h, flat=wide, part=part)
    b.cone('root', at((-0.60, 0.52)), at((-1.25, 0.50)), trunk[1] * 0.97 * h, trunk[2] * h, flat=wide, part=part)
    b.cone('neck', at((1.12, 0.50)), at((1.50, 0.50)), neck[0] * h, neck[1] * h, flat=wide * 0.96, part=part)
    b.cone('nape', at((1.50, 0.50)), at((1.78, 0.49)), neck[1] * h, neck[1] * 0.92 * h, flat=wide * 0.96, part=part)
    line = [(-1.25, 0.50), *f.j['tail'][1:], (-3.95, 0.12)]
    for k, bone in enumerate(('root', 'tail1', 'tail2', 'tail3')):
        a, c = (line[0], f.j['tail'][0]) if k == 0 else (f.j['tail'][k - 1], f.j['tail'][k])
        size = np.interp([k / 4, (k + 1) / 4], [0, 1 / 3, 2 / 3, 1], tail)
        share = wide + (thin - wide) * min(1, (k + 0.6) / 3)
        b.cone(bone, at(a), at(c), size[0] * h, size[1] * h, flat=share, part=part, fine=1.2)
    b.cone('tail3', at(f.j['tail'][3]), at((-3.98, 0.095)), np.interp(0.93, [0, 1 / 3, 2 / 3, 1], tail) * h, 0.022 * h, flat=thin, part=part, fine=1.4)
    for s, bones, joints, y, y0, r in (('hind', ('thighR', 'shankR', 'cannonR', 'footR'), ('hip', 'stifle', 'hock', 'heel', 'toeB'), f.w['hind'], f.w['hip'], (0.135, 0.090, 0.066, 0.052)),
                                       ('fore', ('armR', 'foreR', 'shinR', 'hoofR'), ('shoulder', 'elbow', 'wrist', 'ankle', 'toeF'), f.w['fore'], f.w['shoulder'], (0.115, 0.080, 0.060, 0.050))):
        r = [v * legs * h for v in r]
        b.cone(bones[0], at(joints[0], y=y0), at(joints[1], y=y), r[0], r[1], part=part, soft=0.03 * h / 0.0978)
        b.cone(bones[1], at(joints[1], y=y), at(joints[2], y=y), r[1], r[2], part=part, fine=1.5)
        b.cone(bones[2], at(joints[2], y=y), at(joints[3], y=y), r[2], r[3], part=part, fine=1.6)
        toe = f.j[joints[4]]
        for q in (-0.055, 0.0, 0.055):
            b.cone(bones[3], at(joints[3], y=y, z=-0.02), at((toe[0], 0.018), y=y + q * 1.5), 0.045 * legs * h, 0.022 * h, part=part, fine=2)


@body(CROC.rig, 'crocodile', near=700, far=210)
def crocodile(b):
    f, h = CROC, CROC.h
    b.layers[0].update(cell=0.0040, soft=0.016)
    crawler(b, f, (0.225, 0.285, 0.210), 1.34, (0.205, 0.180), (0.200, 0.150, 0.095, 0.030), 1.0, thin=0.50)
    # flat skull, long snout that widens at the nostrils
    b.cone('head', f.at((1.78, 0.50)), f.at((2.14, 0.475)), 0.155 * h, 0.118 * h, flat=1.42)
    b.cone('head', f.at((2.14, 0.465)), f.at((2.86, 0.385)), 0.108 * h, 0.066 * h, flat=1.45, fine=1.3)
    b.cone('head', f.at((2.84, 0.390)), f.at((2.93, 0.385)), 0.074 * h, 0.066 * h, flat=1.35, fine=1.5)
    b.pair('head', f.at((2.02, 0.605), y=0.095), f.at((2.08, 0.600), y=0.095), 0.044 * h, 0.036 * h, fine=1.8)
    # rows of horny plates along back and tail
    ridge = [(1.05, 0.715), (0.35, 0.795), (-0.35, 0.795), (-1.05, 0.715), (-1.62, 0.665), (-2.35, 0.525), (-3.00, 0.365), (-3.60, 0.215)]
    bones = ['chest', 'chest', 'root', 'root', 'tail1', ('tail2', 'tail1', 0.5), ('tail3', 'tail2', 0.5), 'tail3']
    high = (0.02, 0.05, 0.05, 0.05, 0.075, 0.085, 0.080, 0.03)
    # low keels of the hide's own colour on the trunk, nothing like a seam; on the tail they rise to a dark crest
    for y in (0.055, 0.150):
        b.sheet(bones[:5], [[f.at(q, y=y * (1 if k < 4 else 0.6), z=-0.06 - 0.3 * y), f.at(q, y=y * (1.05 if k < 4 else 0.6), z=0.020 - 0.25 * y)] for k, q in enumerate(ridge[:5])],
                part=0, both=True, far=False)
    b.sheet(bones[3:], [[f.at(q, y=0.055 if k == 0 else 0.026, z=-0.05), f.at(q, y=0.055 if k == 0 else 0.026, z=high[k + 3] if k else 0.012)] for k, q in enumerate(ridge[3:])], part=1, both=True)
    # pale teeth line and belly, dark bands over back and tail
    b.paint(2, lambda p: (p[:, 2] < 0.335 * h) & (p[:, 0] < 1.7 * h) & (p[:, 0] > -1.4 * h) & (np.abs(p[:, 1]) < 0.36 * h))
    # (the bands of a grown one are broken up over the back, and whole only on the tail)
    def bands(p):
        x, y = p[:, 0] / h, p[:, 1] / h
        torn = 0.42 * np.sin(x * 23 + y * 17 + 1.3) * np.sin(y * 29 - x * 7) * np.clip(1.6 + x, 0, 1)
        return (p[:, 2] > 0.47 * h + 0.10 * np.minimum(0, x + 1.5) * h) & (x < 1.0) & (np.sin(x * 9.5 + 0.8 * np.sin(y * 9)) + torn > 0.84)
    b.paint(1, bands)
    b.sheet('head', [[f.at((x, z), y=y), f.at((x, z - 0.035), y=y)] for x, z, y in ((2.80, 0.355, 0.092), (2.45, 0.385, 0.120), (2.10, 0.395, 0.155))], part=3, both=True, far=False)
    b.paint(2, lambda p: (p[:, 0] > 1.95 * h) & (p[:, 2] < (0.372 - 0.045 * (p[:, 0] / h - 2.1)) * h))                      # pale palate
    b.layer(cell=0.0040, soft=0.010)
    b.cone('jaw', f.at((1.86, 0.375)), f.at((2.88, 0.302)), 0.074 * h, 0.040 * h, flat=1.72)
    b.paint(2, lambda p: p[:, 2] > (0.392 - 0.062 * (p[:, 0] / h - 1.86)) * h)


@body(CROC.rig, 'monitor', near=620, far=170)
def monitor(b):
    """Drawn on the crocodile's bones, less than half its length: slender, a long neck, a small pointed head, a whip of a tail."""
    f, h = CROC, CROC.h
    b.layers[0].update(cell=0.0036, soft=0.014)
    crawler(b, f, (0.165, 0.215, 0.165), 1.22, (0.140, 0.112), (0.150, 0.105, 0.065, 0.018), 0.92, thin=0.62)
    b.cone('head', f.at((1.78, 0.50)), f.at((2.05, 0.485)), 0.118 * h, 0.098 * h, flat=1.10)
    b.cone('head', f.at((2.05, 0.480)), f.at((2.42, 0.440)), 0.092 * h, 0.050 * h, flat=1.05, fine=1.4)
    b.cone('jaw', f.at((1.84, 0.420)), f.at((2.36, 0.405)), 0.062 * h, 0.036 * h, flat=1.2, fine=1.4)
    b.paint(1, lambda p: (p[:, 2] > 0.40 * h - 0.12 * np.maximum(0, -p[:, 0] / h - 1.5) * h) & (p[:, 0] < -1.5 * h) & (np.sin(p[:, 0] / h * 12) > 0.6))
    b.paint(2, lambda p: (p[:, 2] < 0.36 * h) & (p[:, 0] < 1.9 * h) & (p[:, 0] > -1.3 * h) & (np.abs(p[:, 1]) < 0.2 * h))


@body(CROC.rig, 'lizard', near=300, far=0)
def lizard(b):
    """Agama and skink of walls and stones."""
    f, h = CROC, CROC.h
    b.layers[0].update(cell=0.0050, soft=0.016)
    crawler(b, f, (0.200, 0.245, 0.190), 1.35, (0.165, 0.150), (0.160, 0.090, 0.055, 0.020), 1.15, thin=0.9)
    b.cone('head', f.at((1.78, 0.50)), f.at((2.20, 0.470)), 0.175 * h, 0.085 * h, flat=1.15)


@body(CROC.rig, 'turtle', near=420, far=130)
def turtle(b):
    """The softshell turtle: a leathery disc, broad paddles, a long neck and a snout like a pipe."""
    f, h = CROC, CROC.h
    b.layers[0].update(cell=0.0050, soft=0.012)
    b.layers[0]['cuts'].append(((0, 0, 0), (0, 0, -1)))
    b.cone('neck', f.at((0.95, 0.40)), f.at((1.50, 0.42)), 0.150 * h, 0.115 * h, fine=1.2)
    b.cone('nape', f.at((1.50, 0.42)), f.at((1.78, 0.44)), 0.115 * h, 0.110 * h, fine=1.2)
    b.cone('head', f.at((1.78, 0.45)), f.at((2.05, 0.44)), 0.125 * h, 0.085 * h, flat=1.15, fine=1.3)
    b.cone('head', f.at((2.05, 0.44)), f.at((2.26, 0.42)), 0.050 * h, 0.030 * h, fine=2)
    for bones, joints, y, y0 in ((('thighR', 'shankR', 'cannonR', 'footR'), ('hip', 'stifle', 'hock', 'heel', 'toeB'), f.w['hind'], f.w['hip']),
                                 (('armR', 'foreR', 'shinR', 'hoofR'), ('shoulder', 'elbow', 'wrist', 'ankle', 'toeF'), f.w['fore'], f.w['shoulder'])):
        b.cone(bones[0], f.at(joints[0], y=y0, x=0.16 if bones[0] == 'thighR' else -0.10, z=-0.22), f.at(joints[1], y=y, z=-0.15), 0.09 * h, 0.09 * h)
        b.cone(bones[1], f.at(joints[1], y=y, z=-0.15), f.at(joints[2], y=y), 0.09 * h, 0.10 * h)
        b.cone(bones[2], f.at(joints[2], y=y), f.at(joints[3], y=y), 0.10 * h, 0.085 * h)
        toe = f.j[joints[4]]
        b.cone(bones[3], f.at(joints[3], y=y), f.at((toe[0] + 0.06, 0.03), y=y + 0.05), 0.085 * h, 0.11 * h, flat=((0, 0, 1), 0.45))
    middle = f.at((-0.10, 0.40))
    b.lathe('root', middle, [(1.05 * h, -0.05 * h), (1.42 * h, 0.0), (1.36 * h, 0.055 * h)], part=1, sides=14)
    b.lathe('root', middle, [(1.36 * h, 0.050 * h), (1.10 * h, 0.17 * h), (0.60 * h, 0.255 * h), (0.0, 0.285 * h)], part=0, sides=14)


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # skin, belly and rims of eyes and ears, toenails, tusks
    'hippo': [dict(name='purple-grey', colours=['#6a5c5e', '#9a7268', '#3a3032', '#d9cba6'], pied=0, common=0.55, missions=ALWAYS),
              dict(name='slate-brown', colours=['#5d5350', '#936c60', '#352d2c', '#d9cba6'], pied=0, common=0.45, missions=ALWAYS)],
    # back, bands and plates, belly, teeth
    'crocodile': [dict(name='bronze', colours=['#625c49', '#423d2e', '#a39a78', '#d8cda8'], pied=0, common=0.55, missions=ALWAYS),
                  dict(name='olive', colours=['#565642', '#393a2b', '#a09a79', '#d8cda8'], pied=0, common=0.45, missions=ALWAYS)],
    'monitor': [dict(name='olive-brown', colours=['#575037', '#857547', '#a9985f', '#b8a35a'], pied=0.22, common=1.0, missions=ALWAYS)],
    'lizard': [dict(name='sandy', colours=['#9c8156', '#6f5a3b', '#c9b48e', '#4a3c29'], pied=0.0, common=0.6, missions=ALWAYS),
               dict(name='grey-brown', colours=['#7b6b54', '#51463a', '#bfae90', '#3b3228'], pied=0.0, common=0.4, missions=ALWAYS)],
    'turtle': [dict(name='olive', colours=['#5f5a3d', '#a3925c', '#cfc4a0', '#3a3626'], pied=0, common=1.0, missions=ALWAYS)],
}
