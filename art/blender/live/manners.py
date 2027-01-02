# SPDX-License-Identifier: GPL-3.0-or-later
"""What people do when they are not at work, or with one another: sitting, resting, talking, greeting, eating, praying, mourning, music and dance;
and how the body answers to glare, dust and cold.

Postures: docs/research/visual/people-animals.md, part 2 ("market", "music", "mourners", "priestWork", "guards", "herding"); greetings and
what one rank does before another: docs/research/life/ranks.md; heat, cold and dust: docs/research/life/weather-and-people.md.
"""
import math

from .folk import act
from .gaits import bump, ease, wave
from .pose import turning


# ---------------------------------------------------------------- sitting and resting

@act('sit', moments=8, ms=7000)
def sit(f, p, t):
    """On the ground with crossed legs, the wrap drawn tight between the knees, hands in the lap; now and then a look round."""
    s = math.sin(math.tau * t)
    f.crossed(p)
    p.turn('waist', down=11 + 0.8 * s).turn('chest', down=8 - 0.8 * wave(t, 0, 2)).turn('neck', down=-4)
    f.hand(p, 'R', (0.165, 0.060, 0.150), pole=(-0.5, 0.8, -0.4))
    f.hand(p, 'L', (0.185, -0.035, 0.150), pole=(-0.5, 0.8, -0.4))
    f.face(p, down=8, right=16 * math.sin(math.tau * (t + 0.1)) + 6 * bump(t, 0.6, 0.12))


@act('squat', moments=8, ms=6800)
def squat(f, p, t):
    """Down on the heels, the forearms on the knees: how men and women wait, talk and rest."""
    s = math.sin(math.tau * t)
    f.squat(p, z=0.166, down=16 + 0.6 * s)
    f.spine(p, down=22 - 0.8 * wave(t, 0, 2))
    f.hand(p, 'R', (0.235, 0.030, 0.235), pole=(-0.3, 1.0, -0.2))
    f.hand(p, 'L', (0.240, -0.045, 0.225), pole=(-0.3, 1.0, -0.2))
    f.face(p, down=6, right=18 * math.sin(math.tau * (t + 0.1)))


@act('stool', moments=8, ms=6800)
def stool(f, p, t):
    """On a stool, a block or a doorstep, the hands on the thighs."""
    s = math.sin(math.tau * t)
    f.stool(p)
    f.spine(p, down=9 + 0.8 * s)
    f.hand(p, 'R', (0.150, 0.075, 0.322), pole=(-0.7, 0.7, -0.2))
    f.hand(p, 'L', (0.165, -0.070, 0.322), pole=(-0.7, 0.7, -0.2))
    f.face(p, down=5, right=15 * math.sin(math.tau * (t + 0.1)))


@act('lean', moments=8, ms=7200)
def lean(f, p, t):
    """Bent over his staff, both hands and his chin's weight on it, one leg slack: a herdsman or an old man who watches."""
    s = math.sin(math.tau * t)
    f.hips(p, x=-0.050, y=0.012 + 0.003 * s, z=f.p['root'][2] - 0.012, down=17, over=-3)
    f.spine(p, down=15 + 0.6 * s, over=3)
    f.feet(p, r=(-0.055, 0.004, 12, 0.02), l=(0.025, 0.020, 20, 0.20))
    m = turning(down=-83)
    f.hold(p, 'R', (0.245, 0.012, 0.690), m, pole=(-0.5, 0.9, -0.5))
    f.hold(p, 'L', (0.250, -0.010, 0.735), m, pole=(-0.5, 0.9, -0.5))
    f.face(p, down=6, right=14 * math.sin(math.tau * (t + 0.1)))


@act('sleep', moments=6, ms=5600)
def sleep(f, p, t):
    """On the right side with drawn-up knees, the head on the hand. The head lies to the right of the way he faces."""
    s = math.sin(math.tau * t)
    f.hips(p, z=0.122, over=86, down=2)
    p.turn('waist', down=10, over=2).turn('chest', down=14 + 1.2 * s, over=2).turn('neck', down=12, over=10)
    for side, a, b in (('R', -58, 84), ('L', -72, 96)):
        p.turn('thigh' + side, down=a).turn('shin' + side, down=b).turn('foot' + side, down=22)
    p.turn('thighL', over=-5)
    head = p.world('head')[1] / f.h
    # The elbow lies on the ground before the chest, and the hand comes back from it to the cheek.
    f.hand(p, 'R', (head[0] + 0.030, head[1] + 0.010, 0.030), pole=(0.5, -0.87, -0.05))
    f.hand(p, 'L', (0.190, 0.130, 0.035), pole=(0.5, 0.2, 0.9))


# ---------------------------------------------------------------- with one another

@act('talk', moments=12, ms=5200)
def talk(f, p, t):
    """Words with the hands: the right goes out and opens, the left helps; the head nods to the end of the sentence."""
    s = math.sin(math.tau * t)
    f.hips(p, y=0.010 + 0.004 * s, z=f.p['root'][2] - 0.008, down=2, over=-2)
    p.turn('waist', over=2, down=1).turn('chest', right=3 * math.sin(math.tau * (t + 0.2)))
    f.feet(p, r=(-0.005, 0.004, 10, 0.05), l=(0.050, 0.016, 20, 0.18))
    a = ease(t, 0.02, 0.16) * (1 - ease(t, 0.62, 0.80))
    b = bump(t, 0.24, 0.09) + bump(t, 0.40, 0.09) + 0.7 * bump(t, 0.54, 0.09)
    c = bump(t, 0.40, 0.22)
    f.arm(p, 'R', fwd=5 + 24 * a + 7 * b, out=9 + 8 * a, bend=18 + 66 * a - 16 * b)
    f.arm(p, 'L', fwd=4 + 14 * c, out=9, bend=20 + 48 * c)
    f.face(p, down=3 + 6 * bump(t, 0.60, 0.08) - 2 * b, right=8 * math.sin(math.tau * (t + 0.3)))


@act('greet', moments=10, ms=2600)
def greet(f, p, t):
    """The open right hand is lifted before the face and the head bows a little."""
    a = ease(t, 0.05, 0.30) * (1 - ease(t, 0.66, 0.95))
    f.hips(p, y=0.008, z=f.p['root'][2] - 0.008, down=1 + 5 * a)
    f.spine(p, down=7 * a)
    f.feet(p, r=(-0.005, 0.002, 10, 0.04), l=(0.045, 0.012, 16, 0.12))
    f.arm(p, 'R', fwd=3 + 40 * a, out=8 + 6 * a, bend=17 + 92 * a)
    p.turn('handR', down=-28 * a)
    f.arm(p, 'L', fwd=5, out=9, bend=22)
    f.face(p, down=3 + 11 * a)


@act('bow', moments=10, ms=4200)
def bow(f, p, t):
    """Before a man of rank: bent from the hips, the hands slide down to the knees, and stays so for a breath."""
    a = ease(t, 0.04, 0.26) * (1 - ease(t, 0.74, 0.98))
    f.hips(p, x=-0.055 * a, z=f.p['root'][2] - 0.008 - 0.012 * a, down=1 + 38 * a)
    f.spine(p, down=20 * a)
    f.feet(p, r=(0.0, 0.0, 8, 0.0), l=(0.022, 0.0, 8, 0.0))
    low = 0.435 - 0.115 * a
    f.hand(p, 'R', (0.040 + 0.055 * a, 0.120 - 0.040 * a, low), pole=(-0.8, 0.7, 0.1))
    f.hand(p, 'L', (0.055 + 0.055 * a, -0.120 + 0.040 * a, low), pole=(-0.8, 0.7, 0.1))
    f.face(p, down=3 + 36 * a)


@act('prostrate', moments=10, ms=6000)
def prostrate(f, p, t):
    """Before a king or a god's image: on the knees, the hands on the ground before them, the brow almost down."""
    a = 0.84 + 0.16 * math.sin(math.tau * t)
    f.kneel(p, x=-0.02, z=0.205, down=52 + 10 * a)
    f.spine(p, down=26)
    f.hand(p, 'R', (0.470, 0.085, 0.020), pole=(-0.2, 1.0, 0.3))
    f.hand(p, 'L', (0.470, -0.085, 0.020), pole=(-0.2, 1.0, 0.3))
    f.face(p, down=66 + 8 * a)


@act('humble', moments=6, ms=5200)
def humble(f, p, t):
    """A man of the household while his lord looks at him: one hand on the other shoulder, the other arm down (seen on walls of m7)."""
    s = math.sin(math.tau * t)
    f.hips(p, y=0.006, z=f.p['root'][2] - 0.008, down=3)
    f.spine(p, down=4 + 0.6 * s)
    f.feet(p, r=(0.0, 0.0, 9, 0.0), l=(0.030, 0.004, 9, 0.04))
    f.hand(p, 'R', f.on(p, 'chest', 0.050, -0.070, 0.800), pole=(0.4, 0.9, -0.6))
    f.arm(p, 'L', fwd=3, out=7, bend=16)
    f.face(p, down=10)


# ---------------------------------------------------------------- glare, dust, cold

@act('shade', moments=8, ms=5000)
def shade(f, p, t):
    """The hand over the eyes: looking out over river or fields."""
    s = math.sin(math.tau * t)
    f.hips(p, y=0.010, z=f.p['root'][2] - 0.008, down=1, over=-2)
    p.turn('waist', over=2)
    p.turn('chest', right=7 * s, down=-2)
    f.feet(p, r=(-0.005, 0.002, 10, 0.04), l=(0.050, 0.014, 18, 0.15))
    f.face(p, down=0, right=14 * s)
    brow = p.at('head', (f.p['head'] + (0.066, 0.030, 0.088)) * f.h) / f.h
    f.hand(p, 'R', brow, pole=(0.15, 1.0, -0.35))
    f.arm(p, 'L', fwd=4, out=9, bend=22)


@act('cover', moments=8, ms=1800)
def cover(f, p, t):
    """In blowing dust: bent, the back half turned to the wind, an arm before the face, the other hand holding the cloth."""
    s = math.sin(math.tau * t)
    f.hips(p, x=-0.02, z=f.p['root'][2] - 0.035 + 0.003 * s, down=13)
    f.spine(p, down=20 + 1.5 * s)
    f.feet(p, r=(-0.060, 0.012, 12, 0.08), l=(0.060, 0.012, 10, 0.08))
    f.face(p, down=26 + 2 * s, right=-16)
    face = p.at('head', (f.p['head'] + (0.088, -0.010, 0.050)) * f.h) / f.h
    f.hand(p, 'R', face, pole=(0.7, 0.8, -0.2))
    f.hand(p, 'L', f.on(p, 'waist', 0.080, -0.030, 0.640), pole=(-0.4, 0.9, -0.4))


@act('cower', moments=6, ms=2200)
def cower(f, p, t):
    """The same on the ground: whoever finds no wall crouches with the back to the wind and the cloth over the head."""
    s = math.sin(math.tau * t)
    f.squat(p, z=0.160, down=26 + s, wide=0.0, knee=0.12)
    f.spine(p, down=46)
    f.hand(p, 'R', (0.205, -0.020, 0.300), pole=(0.3, 1.0, 0.0))
    f.hand(p, 'L', (0.215, 0.020, 0.285), pole=(0.3, 1.0, 0.0))
    f.face(p, down=60 + 2 * s)


@act('shiver', moments=8, ms=1500)
def shiver(f, p, t):
    """A cold morning: the arms round the body, from one foot to the other."""
    s = math.sin(math.tau * t)
    f.hips(p, y=0.012 * s, z=f.p['root'][2] - 0.010, down=5, over=-2 * s)
    f.spine(p, down=12, over=1.5 * s)
    f.feet(p, r=(0.0, -0.010, 6, 0.0), l=(0.018, -0.010, 6, 0.0))
    f.hand(p, 'R', f.on(p, 'chest', 0.055, -0.092, 0.740 + 0.006 * s), pole=(0.3, 0.9, -0.9))
    f.hand(p, 'L', f.on(p, 'chest', 0.075, 0.092, 0.725 - 0.006 * s), pole=(0.3, 0.9, -0.9))
    f.face(p, down=12)


@act('fan', moments=8, ms=1500)
def fan(f, p, t):
    """Moves a fan on a long handle to and fro behind somebody of rank."""
    s = math.sin(math.tau * t)
    f.hips(p, z=f.p['root'][2] - 0.008, down=1)
    f.feet(p, r=(-0.020, 0.004, 12, 0.04), l=(0.045, 0.006, 10, 0.08))
    f.hold(p, 'R', (0.150, 0.070, 0.770), turning(down=-62 - 11 * s), pole=(-0.3, 0.9, -0.7))
    f.hold(p, 'L', (0.118 - 0.010 * s, 0.020, 0.640), turning(down=-62 - 11 * s), pole=(-0.3, 0.9, -0.7))
    f.face(p, down=2)


# ---------------------------------------------------------------- gods, the dead, a feast

@act('pray', moments=8, ms=5600)
def pray(f, p, t):
    """Both hands lifted before the face, the palms turned away: how a god is greeted."""
    s = math.sin(math.tau * t)
    f.hips(p, y=0.0, z=f.p['root'][2] - 0.008, down=2)
    f.spine(p, down=4 + 0.8 * s)
    f.feet(p, r=(-0.015, 0.0, 9, 0.0), l=(0.045, 0.0, 9, 0.05))
    for q, side in ((1, 'R'), (-1, 'L')):
        f.hand(p, side, (0.245, q * 0.090, 0.835 + 0.006 * s), pole=(-0.1, 0.7, -0.9), palm=False)
        p.level('hand' + side, down=-165)
    f.face(p, down=6)


@act('offer', moments=8, ms=5200)
def offer(f, p, t):
    """Holds a tray or a loaf out with both hands, and bows over it."""
    a = 0.5 + 0.5 * math.sin(math.tau * t)
    f.hips(p, x=-0.02 * a, z=f.p['root'][2] - 0.010, down=4 + 9 * a)
    f.spine(p, down=5 + 8 * a)
    f.feet(p, r=(-0.020, 0.0, 9, 0.0), l=(0.050, 0.0, 9, 0.05))
    f.both(p, (0.285 + 0.02 * a, 0.0, 0.690 - 0.030 * a), apart=0.078, pole=(-0.5, 0.7, -0.9))
    f.face(p, down=8 + 10 * a)


@act('mourn', moments=12, ms=2800)
def mourn(f, p, t):
    """Women at a burial: both arms go up over the head and fall back upon it."""
    a = 0.5 - 0.5 * math.cos(math.tau * t)
    f.hips(p, z=f.p['root'][2] - 0.012, down=2 + 7 * (1 - a))
    f.spine(p, down=12 * (1 - a) - 4 * a)
    f.feet(p, r=(-0.010, 0.0, 9, 0.0), l=(0.035, 0.0, 9, 0.04))
    f.face(p, down=16 * (1 - a) - 6 * a)
    top = p.at('head', f.at('crown')) / f.h
    f.hand(p, 'R', top + (0.030 + 0.075 * a, 0.060 + 0.050 * a, 0.012 + 0.150 * a), pole=(0.25, 1.0, -0.2))
    f.hand(p, 'L', top + (0.030 + 0.075 * a, -0.060 - 0.050 * a, 0.012 + 0.150 * a), pole=(0.25, 1.0, -0.2))


@act('dance', moments=12, ms=1700)
def dance(f, p, t):
    """In a row and in time: the arms bowed over the head, the right foot and then the left stretched forward from a bent knee."""
    k = math.sin(math.tau * t)
    r, l = max(0.0, k) ** 0.8, max(0.0, -k) ** 0.8
    f.hips(p, y=-0.016 * k, x=-0.012, z=f.p['root'][2] - 0.022 - 0.012 * math.cos(2 * math.tau * t), down=-4, over=3 * k)
    f.spine(p, down=-5, over=-5 * k)
    for side, up, q in (('R', r, 1), ('L', l, -1)):
        if up > 0.02:
            f.ankle(p, side, f.ground(side) + (0.235 * up, -0.02 * q * up, 0.110 * up), (1, 0.1 * q, 0.2), down=18 * up)
        else:
            f.foot(p, side, out=10, knee=0.10)
    f.face(p, down=2, right=6 * k)
    top = p.at('head', f.at('crown')) / f.h
    f.hand(p, 'R', top + (0.050, 0.030, 0.100), pole=(-0.05, 1.0, 0.05))
    f.hand(p, 'L', top + (0.050, -0.030, 0.100), pole=(-0.05, 1.0, 0.05))


@act('clap', moments=8, ms=850)
def clap(f, p, t):
    """The hands beat the time, the knees give a little."""
    a = 0.5 + 0.5 * math.cos(math.tau * t)
    f.hips(p, z=f.p['root'][2] - 0.014 - 0.008 * a, down=1)
    f.spine(p, down=3)
    f.feet(p, r=(-0.010, 0.004, 12, 0.05), l=(0.035, 0.004, 12, 0.05))
    f.both(p, (0.200, 0.0, 0.725 + 0.012 * (1 - a)), apart=0.010 + 0.075 * (1 - a), pole=(-0.3, 1.0, -0.7))
    f.face(p, down=2)


@act('flute', moments=8, ms=4200)
def flute(f, p, t):
    """The long pipe, held slanting down to the right, the fingers far apart; on one knee."""
    s = math.sin(math.tau * t)
    f.half(p, z=0.186, down=2, over=1.5 * s)
    f.spine(p, down=6 + s, right=6)
    f.face(p, down=8, right=10, over=6)
    mouth = p.at('head', (f.p['head'] + (0.066, 0.010, 0.018)) * f.h) / f.h
    end = mouth + (0.200, 0.330, -0.300)
    way = (end - mouth) / math.dist(end, mouth)
    m = turning(down=math.degrees(math.asin(-way[2])), right=math.degrees(math.atan2(way[1], way[0])))
    f.hold(p, 'R', mouth + way * 0.300, m, pole=(-0.5, 0.9, -0.5))
    f.hold(p, 'L', mouth + way * 0.135, m, pole=(0.2, 1.0, -0.8))


@act('harp', moments=8, ms=2400)
def harp(f, p, t):
    """On one heel, the other knee up, the bow-shaped harp against the shoulder; the hands go over the strings by turns."""
    s = math.sin(math.tau * t)
    f.half(p, z=0.178, down=0)
    f.spine(p, down=5, right=-4)
    f.hand(p, 'R', (0.225, 0.060, 0.455 + 0.040 * s), pole=(-0.4, 1.0, -0.4))
    f.hand(p, 'L', (0.245, -0.045, 0.420 - 0.040 * s), pole=(-0.4, 1.0, -0.4))
    f.face(p, down=4, right=3 * s, over=-3)


@act('drink', moments=10, ms=3600)
def drink(f, p, t):
    """Lifts a bowl to the mouth with both hands and lets the head go back."""
    a = ease(t, 0.10, 0.34) * (1 - ease(t, 0.70, 0.92))
    f.hips(p, y=0.006, z=f.p['root'][2] - 0.008, down=1 - 2 * a)
    f.spine(p, down=4 - 7 * a)
    f.feet(p, r=(-0.005, 0.0, 10, 0.02), l=(0.045, 0.010, 14, 0.10))
    f.face(p, down=8 - 24 * a)
    mouth = p.at('head', (f.p['head'] + (0.082, 0.0, 0.014)) * f.h) / f.h
    rest = f.on(p, 'chest', 0.190, 0.0, 0.660)
    at = rest * (1 - a) + mouth * a
    f.both(p, at, apart=0.036, pole=(-0.2, 0.9, -0.8))


@act('eat', moments=10, ms=3800)
def eat(f, p, t):
    """Squatting round the dish: the right hand goes from the bowl to the mouth, the left arm rests on the knee."""
    a = ease(t, 0.12, 0.34) * (1 - ease(t, 0.48, 0.72))
    f.squat(p, z=0.166, down=18)
    f.spine(p, down=24 - 4 * a)
    f.face(p, down=20 - 12 * a, right=6 * bump(t, 0.85, 0.12))
    mouth = p.at('head', (f.p['head'] + (0.078, 0.010, 0.012)) * f.h) / f.h
    f.hand(p, 'R', (0.330 * (1 - a) + mouth[0] * a, 0.030 * (1 - a) + mouth[1] * a, 0.090 * (1 - a) + mouth[2] * a + 0.02 * math.sin(math.pi * a)), pole=(-0.1, 1.0, -0.2))
    f.hand(p, 'L', (0.225, -0.080, 0.235), pole=(-0.3, 1.0, -0.2))
