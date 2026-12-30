# SPDX-License-Identifier: GPL-3.0-or-later
"""How people go: walking, running, and with loads on head, shoulder, yoke, hip and in the hands.

How loads were carried: docs/research/visual/people-animals.md, part 2 ("loads", "waterYoke", "haul", "plough", "sowHoe"). What is carried hangs
on the bone that an act keeps still for it, and the hands are brought to it (`Folk.on`). Which build takes up which act: builds.py.
"""
import math

import numpy as np

from .folk import act
from .gaits import bump, ease, wave
from .pose import turning

M = 1 / 1.65                                                      # a metre, as a share of the height of a grown man


@act('stand', moments=8, ms=6400)
def stand(f, p, t):
    """Weight on one leg, the other knee loose; the body sways a little and breathes, the eyes go round."""
    s = math.sin(math.tau * t)
    p.move(y=(0.014 + 0.005 * s) * f.h, z=-0.008 * f.h, x=-0.004 * f.h)
    p.turn('root', over=-3.0 - 0.6 * s, down=1).turn('waist', over=3.6 + 0.4 * s, down=1).turn('chest', over=0.6)
    f.foot(p, 'R', x=-0.005, out=9)
    f.foot(p, 'L', x=0.040, y=0.012, out=16, knee=0.18)
    f.breathe(p, t)
    f.arm(p, 'R', fwd=2 + 1.5 * s, out=7, bend=17)
    f.arm(p, 'L', fwd=5 - s, out=9, bend=23)
    f.face(p, down=3, right=9 * math.sin(math.tau * (t + 0.13)))


@act('walk', moments=12, stride=1.28 / 1.65)
def walk(f, p, t):
    f.walk(p, t, 1.28 / 1.65, stay=7 / 12)


@act('stroll', moments=12, stride=1.02 / 1.65)
def stroll(f, p, t):
    """Old or idle: short steps, a longer stay on each foot, hardly a swing of the arms."""
    f.walk(p, t, 1.02 / 1.65, stay=8 / 12, bob=0.007, sway=0.014, twist=3.5, lean=4, swing=11, heel=10, push=36, crouch=0.014)


@act('run', moments=12, stride=2.30 / 1.65)
def run(f, p, t):
    """A run has a moment with both feet in the air, and the hips are lowest over the standing leg."""
    stay = 4 / 12
    beat = wave(t, stay / 2 + 0.25, 2)                            # highest in the leap
    p.move(z=(-0.044 + 0.020 * beat) * f.h)
    twist = 8 * math.cos(math.tau * t)
    p.turn('root', down=9, right=twist).turn('waist', down=2, right=-twist).turn('chest', right=-twist * 1.1, down=1)
    f.face(p, down=4)
    for s, late in (('L', 0.0), ('R', 0.5)):
        x, z, tip = f.tread(t, late, stay, 2.30 / 1.65, heel=6, push=52, clear=0.0)
        u = (((t - late) % 1) - stay) / (1 - stay)
        if u > 0:                                                 # the heel comes up behind, the knee is carried through high
            z += 0.17 * math.sin(math.pi * u ** 0.75) ** 1.4
            tip += 26 * math.sin(math.pi * u) ** 2
        q = 1 if s == 'R' else -1
        goal = f.ground(s) + (x + 0.02, -q * 0.020, z)
        p.reach('thigh' + s, 'shin' + s, f.rig['foot' + s], goal * f.h, (1, q * 0.05, 0.15))
        p.level('foot' + s, down=tip, right=q * 3)
        k = math.cos(math.tau * (t - late - 0.5))
        f.arm(p, s, fwd=8 + 36 * k, out=11, bend=82 + 14 * k)


# ---------------------------------------------------------------- with loads: the arms are the same in going and in standing still

BEARING = {}


def bearing(name, going, **step):
    """A way to carry something. `going`: metres a stride; `step`: the walk. Makes two acts: `name`, and `name-still` for whoever waits with his load."""
    def keep(arms):
        @act(name, moments=12, stride=going * M)
        def moving(f, p, t):
            f.walk(p, t, going * M, **(dict(stay=8 / 12, bob=0.005, sway=0.007, twist=3, lean=2, swing=16, heel=11, push=40, arms='', crouch=0.015) | step))
            arms(f, p, t)

        @act(name + '-still', moments=4, ms=4800)
        def still(f, p, t):
            s = math.sin(math.tau * t)
            f.hips(p, y=0.006 * s, z=f.p['root'][2] - 0.008, down=step.get('lean', 2) * 0.6, over=-0.6 * s)
            f.feet(p, r=(-0.015, 0.012, 14, 0.06), l=(0.035, 0.012, 10, 0.06))
            for side in 'RL':
                f.arm(p, side, fwd=4 + s, out=8, bend=20)
            f.face(p, down=3, right=7 * s)
            arms(f, p, 0.0)
        for fn in (moving, still):
            fn.__doc__ = arms.__doc__
        BEARING[name] = arms
        return arms
    return keep


@bearing('head', 1.10, bob=0.005, sway=0.006, twist=4, lean=0.5, swing=13, heel=11, push=40, arms='L', crouch=0.014)
def on_head(f, p, t):
    """A load on the head: quick even steps, the back straight, the head quite level, one hand up to steady the load."""
    p.level('neck', down=-2)
    f.face(p)
    top = p.at('head', f.at('crown')) / f.h
    f.hand(p, 'R', top + (0.016, 0.078, 0.070), pole=(0.05, 1.0, -0.25))
    p.turn('handR', down=-8)


@bearing('shoulder', 1.12, bob=0.006, arms='L')
def on_shoulder(f, p, t):
    """A sack, a box, a jar, a bundle or a beam on the right shoulder, that hand on it; the body leans a little the other way."""
    p.turn('waist', over=-3).turn('chest', over=-1)
    f.face(p, down=2, right=-5, over=-4)
    f.hand(p, 'R', f.on(p, 'chest', 0.105, 0.098, 0.880), pole=(0.55, 0.75, -0.5))


@bearing('yoke', 1.02, bob=0.004, sway=0.005, twist=2, lean=3, swing=0, heel=10, push=38, crouch=0.020)
def on_yoke(f, p, t):
    """The stick across both shoulders, a hand on each cord; short quick steps and a quiet back, so that nothing swings."""
    f.face(p, down=5)
    for s, q in (('R', 1), ('L', -1)):
        f.hand(p, s, f.on(p, 'chest', 0.030, q * 0.330, 0.690), pole=(-0.5, 0.6, -0.8))


@bearing('hands', 1.00, sway=0.010, twist=2.5, lean=-3, swing=0, heel=10, push=38, crouch=0.020)
def in_hands(f, p, t):
    """A basket or a jar held before the belly with both arms: the back leans away from it."""
    f.face(p, down=8)
    for s, q in (('R', 1), ('L', -1)):
        f.hand(p, s, f.on(p, 'waist', 0.150, q * 0.092, 0.590), pole=(-0.6, 0.8, -0.3))


@bearing('tray', 1.10, bob=0.004, sway=0.006, twist=2.5, lean=1, swing=14, arms='L')
def on_tray(f, p, t):
    """A tray on the flat of the right hand at the height of the shoulder."""
    f.face(p, down=2)
    f.hand(p, 'R', f.on(p, 'chest', 0.075, 0.190, 0.840), pole=(0.0, 0.7, -0.9))
    p.level('handR', down=100)


@bearing('bag', 1.18, stay=7 / 12, twist=4, lean=2.5, swing=18, arms='L')
def in_bag(f, p, t):
    """Something that hangs from the right hand, a goose by its wings, a skin of water, a jug: that arm hardly swings."""
    f.arm(p, 'R', fwd=3 + 5 * math.cos(math.tau * t), out=9, bend=14)


@bearing('tool', 1.22, stay=7 / 12, twist=4, lean=2.5, swing=19, arms='L')
def with_tool(f, p, t):
    """A hoe, an axe, a spear or a rod over the right shoulder."""
    f.hold(p, 'R', f.on(p, 'chest', 0.118, 0.098, 0.735), turning(down=-140, right=-2), pole=(-0.1, 0.8, -0.8))


@bearing('hip', 1.06, bob=0.006, sway=0.012, lean=0, swing=15, arms='R')
def on_hip(f, p, t):
    """A small child, or a basket, on the left hip, that arm about it."""
    p.turn('waist', over=5).turn('chest', over=2)
    f.face(p, down=3, right=-6, over=-3)
    f.hand(p, 'L', f.on(p, 'root', 0.110, -0.135, 0.585), pole=(-0.5, 0.9, -0.2))


@act('staff', moments=12, stride=1.06 * M)
def staff(f, p, t):
    """With a long staff in the right hand: it is set down with the left heel, stays while the body goes past it, and is swung on."""
    stride, stay = 1.06 * M, 7 / 12
    f.walk(p, t, stride, stay=8 / 12, bob=0.006, sway=0.010, twist=3.5, lean=2.5, swing=13, heel=11, push=38, arms='L', crouch=0.014)
    f.face(p, down=2)
    if t < stay:
        x, z = 0.215 + 0.5 * stride * stay - stride * t, 0.0
    else:
        u = (t - stay) / (1 - stay)
        x, z = 0.215 + stride * stay * (ease(u) - 0.5), 0.035 * math.sin(math.pi * u)
    hand = f.on(p, 'chest', 0.150, 0.150, 0.660) + (0.28 * (x - 0.215), 0.0, z * 0.6)
    a = math.degrees(math.atan2(x - hand[0], hand[2] - z))
    f.hold(p, 'R', hand, turning(down=-90 - a), pole=(-0.7, 0.6, -0.6))


@act('staff-still', moments=8, ms=6400)
def staff_still(f, p, t):
    """Upright with the staff set down before the right foot: guards, elders, whoever oversees."""
    s = math.sin(math.tau * t)
    f.hips(p, y=0.010 + 0.004 * s, z=f.p['root'][2] - 0.008, down=1, over=-2.4 - 0.5 * s)
    p.turn('waist', over=2.8 + 0.4 * s)
    f.feet(p, r=(-0.005, 0.004, 12, 0.05), l=(0.050, 0.014, 18, 0.15))
    f.breathe(p, t)
    f.arm(p, 'L', fwd=4 - s, out=9, bend=22)
    f.face(p, down=2, right=16 * math.sin(math.tau * (t + 0.13)))
    f.hold(p, 'R', (0.150, 0.165, 0.660), turning(down=-91), pole=(-0.7, 0.6, -0.6))


@act('lead', moments=12, stride=1.10 * M)
def lead(f, p, t):
    """A beast on a rope behind: the right hand stays back and low."""
    f.walk(p, t, 1.10 * M, stay=8 / 12, bob=0.007, twist=4, lean=4, swing=17, heel=12, push=42, arms='L', crouch=0.014)
    f.face(p, down=2, right=10 * bump(t, 0.5, 0.35))
    f.hand(p, 'R', f.on(p, 'chest', -0.105, 0.160, 0.520), pole=(-0.9, 0.5, 0.2))


@act('drive', moments=12, stride=1.12 * M)
def drive(f, p, t):
    """Behind the beasts with a stick, which is raised and dropped; it touches none of them."""
    f.walk(p, t, 1.12 * M, stay=8 / 12, bob=0.007, twist=4, lean=3, swing=17, heel=12, push=42, arms='L', crouch=0.014)
    k = 0.5 - 0.5 * math.cos(math.tau * t)
    f.hold(p, 'R', f.on(p, 'chest', 0.120 + 0.06 * k, 0.190, 0.780 + 0.10 * k), turning(down=-78 + 40 * k, right=8), pole=(-0.3, 0.9, -0.5))


@act('drive-still', moments=8, ms=5600)
def drive_still(f, p, t):
    """The beasts have stopped, and so has he: the stick held out over their backs, now a little higher, now lower."""
    s = math.sin(math.tau * t)
    f.hips(p, y=-0.008 + 0.003 * s, z=f.p['root'][2] - 0.008, down=1, over=2.0)
    p.turn('waist', over=-2.2)
    f.feet(p, r=(0.045, 0.014, 16, 0.12), l=(-0.010, 0.004, 12, 0.05))
    f.breathe(p, t)
    f.arm(p, 'L', fwd=4 - s, out=8, bend=20)
    f.face(p, down=3, right=12 * math.sin(math.tau * (t + 0.2)))
    k = 0.5 - 0.5 * math.cos(math.tau * t)
    f.hold(p, 'R', f.on(p, 'chest', 0.140 + 0.03 * k, 0.190, 0.790 + 0.04 * k), turning(down=-34 + 14 * k, right=6), pole=(-0.3, 0.9, -0.5))


@act('pull', moments=12, stride=0.82 * M)
def pull(f, p, t):
    """On the hauling rope that runs at the right side at the height of the hips: upright, one hand before the body and one behind, short steps
    in time (people-animals.md, "haul")."""
    f.walk(p, t, 0.82 * M, stay=9 / 12, bob=0.004, sway=0.006, twist=2, lean=9, swing=0, heel=5, push=40, arms='', crouch=0.030)
    p.turn('chest', right=8)
    f.face(p, down=2)
    f.hand(p, 'L', (0.235, 0.085, 0.555), pole=(-0.3, 0.9, -0.6))
    f.hand(p, 'R', (-0.115, 0.140, 0.515), pole=(-0.9, 0.5, 0.1))


@act('pull-still', moments=12, ms=4200)
def pull_still(f, p, t):
    """On the same rope while the block does not move: all lean into it, hold it taut, and give way again. The hips keep the nine degrees by
    which the rope is drawn at them."""
    a = ease(t, 0.04, 0.34) * (1 - ease(t, 0.62, 0.92))
    f.hips(p, x=-0.030 + 0.055 * a, z=f.p['root'][2] - 0.030 - 0.020 * a, down=9)
    f.spine(p, down=1 + 9 * a, right=8)
    f.feet(p, r=(-0.150, 0.010, 14, 0.08), l=(0.080, 0.012, 6, 0.08))
    f.face(p, down=3 + 4 * a)
    x, z = 0.055 * a, -0.020 * a
    f.hand(p, 'L', (0.205 + x, 0.085, 0.555 + z), pole=(-0.3, 0.9, -0.6))
    f.hand(p, 'R', (-0.145 + x, 0.140, 0.515 + z), pole=(-0.9, 0.5, 0.1))


@act('sling', moments=12, stride=0.70 * M)
def sling(f, p, t):
    """At the long net: a band from the shoulder to the rope behind, the body laid into it, going step by step from the water."""
    f.walk(p, t, 0.70 * M, stay=9 / 12, bob=0.004, sway=0.008, twist=2, lean=20, swing=0, heel=2, push=44, arms='', crouch=0.045)
    p.turn('waist', down=5)
    f.face(p, down=12)
    f.hand(p, 'L', f.on(p, 'chest', 0.110, 0.030, 0.760), pole=(-0.2, 0.9, -0.7))
    f.hand(p, 'R', (-0.135, 0.120, 0.560), pole=(-0.9, 0.5, 0.2))


@act('plough', moments=12, stride=0.92 * M)
def plough(f, p, t):
    """Behind the plough: bent forward, both hands on its one low handle (people-animals.md, "plough")."""
    f.walk(p, t, 0.92 * M, stay=8 / 12, bob=0.005, sway=0.010, twist=2, lean=30, swing=0, heel=8, push=40, arms='', crouch=0.045)
    p.move(x=-0.05 * f.h)
    p.turn('waist', down=9).turn('chest', down=6)
    f.face(p, down=12)
    s = 0.008 * math.sin(math.tau * t)
    f.hand(p, 'R', (0.330, 0.030 + s, 0.400), pole=(-0.5, 0.9, 0.0))
    f.hand(p, 'L', (0.360, -0.006 + s, 0.415), pole=(-0.5, 0.9, 0.0))


@act('sow', moments=12, stride=1.06 * M)
def sow(f, p, t):
    """The seed is in a bag or small basket on the left arm; with each second step the right hand dips into it and throws in a full swing."""
    f.walk(p, t, 1.06 * M, stay=8 / 12, bob=0.006, sway=0.009, twist=3, lean=4, swing=0, heel=10, push=38, arms='', crouch=0.016)
    f.hand(p, 'L', f.on(p, 'waist', 0.130, -0.110, 0.610), pole=(-0.5, 0.9, -0.3))
    out, back = ease(t, 0.14, 0.50), ease(t, 0.62, 0.96)
    k = out * (1 - back)
    p.turn('chest', right=-10 + 34 * k)
    a = math.radians(-28 + 128 * k)                               # round the shoulder, from the bag before the belly out to the right
    r = 0.170 + 0.145 * math.sin(math.pi * min(1.0, 0.5 * k + 0.12)) * (0.4 + 0.6 * k)
    at = p.world('armR')[1] / f.h
    f.hand(p, 'R', at + (r * math.cos(a), r * math.sin(a) - 0.10 * (1 - k), -0.175 + 0.135 * k - 0.05 * back * (1 - back) * 4), pole=(-0.5, 0.6, -0.8))
    f.face(p, down=8, right=8 * k)


@act('swim', moments=16, stride=2.20 * M)
def swim(f, p, t):
    """An arm over and an arm under, the legs beating, the head kept out. The surface lies at 0.56 of the height (`draws` in the game's kinds).
    Two strokes a round: a limb that has gone round once does not come back to where it began."""
    s = math.cos(2 * math.tau * t)
    f.hips(p, z=0.475, down=76, right=0, over=16 * s)
    p.turn('waist', down=-3).turn('chest', down=-9, over=8 * s)
    p.turn('neck', down=-34)
    f.face(p, down=-6, right=0)
    for side, late in (('R', 0.0), ('L', 0.5)):
        q = 1 if side == 'R' else -1
        a = math.tau * (2 * t - late)                             # 0: stretched out before the head; then down and back through the water; over the air
        up = math.sin(a) < 0
        at = p.world('arm' + side)[1] / f.h
        reach = 0.300 if not up else 0.245
        f.hand(p, side, at + (reach * math.cos(a) + 0.03, q * (0.035 + (0.05 if up else 0.0)), -0.24 * math.sin(a) * (1.0 if not up else 0.55)), pole=(-0.2, 0.8, 0.7 if up else -0.2))
    for side, late in (('R', 0.0), ('L', 0.5)):
        k = math.sin(math.tau * (4 * t - late))
        p.turn('thigh' + side, down=6 + 13 * k).turn('shin' + side, down=14 - 11 * k)
        p.turn('foot' + side, down=58)


@act('wade', moments=12, stride=0.94 * M)
def wade(f, p, t):
    """Through water to the knee or the thigh: the feet are lifted out high, the arms held away from the wet."""
    f.walk(p, t, 0.94 * M, stay=8 / 12, bob=0.006, sway=0.016, twist=5, lean=6, swing=0, heel=2, push=30, arms='', crouch=0.012, clear=0.085)
    f.face(p, down=16)
    s = math.sin(math.tau * t)
    f.arm(p, 'R', fwd=12 + 8 * s, out=30, bend=48)
    f.arm(p, 'L', fwd=12 - 8 * s, out=30, bend=48)


@act('creep', moments=12, stride=0.90 * M)
def creep(f, p, t):
    """The old, the tired, and whoever comes with bad news: bent, slow, one hand on the back."""
    f.walk(p, t, 0.90 * M, stay=9 / 12, bob=0.005, sway=0.014, twist=2.5, lean=12, swing=8, heel=6, push=32, arms='L', crouch=0.022)
    p.turn('waist', down=6)
    f.face(p, down=16)
    f.hand(p, 'R', f.on(p, 'waist', -0.085, 0.045, 0.600), pole=(-0.6, 1.0, 0.1))
