# SPDX-License-Identifier: GPL-3.0-or-later
"""The man of the fields and the streets: barefoot, bare-chested, a short white wrap to just above the knee, hair
cropped close (docs/research/visual/people-animals.md, "menDress", "hair", "loads", "sowHoe").

Everybody of a grown build shares his skeleton, `adult`, and his acts; other modules add their own acts and bodies to it.
"""
import math

import numpy as np

from .folk import Folk
from .gaits import bump, ease, wave
from .kit import body
from .pose import turning

ADULT = Folk('adult', 1.65)
RIG = ADULT.rig


@body(RIG, 'man', near=700, far=190)
def man(b):
    ADULT.flesh(b)
    ADULT.crop(b)
    ADULT.wrap(b)


# ---------------------------------------------------------------- standing and going

@RIG.act('stand', moments=8, ms=6400)
def stand(p, t):
    """Weight on one leg, the other knee loose; the body sways a little and breathes, the eyes go round."""
    f = ADULT
    s = math.sin(math.tau * t)
    p.move(y=(0.014 + 0.005 * s) * f.h, z=-0.008 * f.h, x=-0.004 * f.h)
    p.turn('root', over=-3.0 - 0.6 * s, down=1).turn('waist', over=3.6 + 0.4 * s, down=1).turn('chest', over=0.6)
    f.foot(p, 'R', x=-0.005, out=9)
    f.foot(p, 'L', x=0.040, y=0.012, out=16, knee=0.18)
    f.breathe(p, t)
    f.arm(p, 'R', fwd=2 + 1.5 * s, out=7, bend=17)
    f.arm(p, 'L', fwd=5 - s, out=9, bend=23)
    f.face(p, down=3, right=9 * math.sin(math.tau * (t + 0.13)))


@RIG.act('walk', moments=12, stride=1.28 / 4.6)
def walk(p, t):
    ADULT.walk(p, t, 1.28 / 1.65, stay=7 / 12)


@RIG.act('stroll', moments=12, stride=1.02 / 4.6)
def stroll(p, t):
    """Old or idle: short steps, a longer stay on each foot, hardly a swing of the arms."""
    f = ADULT
    f.walk(p, t, 1.02 / 1.65, stay=8 / 12, bob=0.007, sway=0.014, twist=3.5, lean=4, swing=11, heel=10, push=36, crouch=0.014)


@RIG.act('run', moments=12, stride=2.30 / 4.6)
def run(p, t):
    """A run has a moment with both feet in the air, and the hips are lowest over the standing leg."""
    f = ADULT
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


@RIG.act('head', moments=12, stride=1.10 / 4.6)
def head(p, t):
    """A load on the head: quick even steps, the back straight, the head quite level, one hand up to steady the load."""
    f = ADULT
    f.walk(p, t, 1.10 / 1.65, stay=8 / 12, bob=0.005, sway=0.006, twist=4, lean=0.5, swing=13, heel=11, push=40, arms='L', crouch=0.014)
    p.level('neck', down=-2)
    f.face(p)
    top = p.at('head', f.at('crown')) / f.h
    f.hand(p, 'R', top + (0.016, 0.078, 0.070), pole=(0.05, 1.0, -0.25))
    p.turn('handR', down=-8)


@body(RIG, 'jar-head', near=150, far=60, kind='load', mirror=False)
def jar_head(b):
    """A round-bottomed water jar on a ring of cloth, held by the act `head`."""
    h, top = ADULT.h, ADULT.at('crown', z=-0.010)
    b.lathe('head', top, [(0.028 * h, 0.0), (0.050 * h, 0.006 * h), (0.050 * h, 0.018 * h), (0.030 * h, 0.022 * h)], part='#cbbfa4', sides=8, far=False)
    b.lathe('head', top, [(0.0, 0.012 * h), (0.062 * h, 0.040 * h), (0.092 * h, 0.098 * h), (0.082 * h, 0.155 * h), (0.040 * h, 0.198 * h), (0.034 * h, 0.222 * h), (0.050 * h, 0.246 * h), (0.030 * h, 0.244 * h)],
            part='#96573a', sides=11)
    b.lathe('head', top + np.array([0, 0, 0.236 * h]), [(0.036 * h, 0.0), (0.0, 0.001 * h)], part='#3a241a', sides=6, far=False)


# ---------------------------------------------------------------- the hoe

HANDLE, BLADE = 0.54 / 1.65, 0.47 / 1.65                          # a real one: people-animals.md, "sowHoe"
NARROW = 46.0                                                    # degrees between handle and blade


@body(RIG, 'hoe', near=80, far=36, kind='tool', mirror=False)
def hoe(b):
    """The wooden hoe, set like a narrow A and braced with a twisted rope. In the resting hand its handle points forward."""
    h, g = ADULT.h, ADULT.grip('R')
    top = g + np.array([HANDLE * 0.93, 0, 0]) * h
    way = np.array([-math.cos(math.radians(NARROW)), 0, -math.sin(math.radians(NARROW))])
    tip = top + way * BLADE * h
    b.tube('handR', [g - np.array([HANDLE * 0.10, 0, 0]) * h, top + np.array([0.02, 0, 0]) * h], 0.0085 * h, part='#8a6a44', sides=4, tip=False, closed=True)
    b.tube('handR', [top - way * 0.03 * h, top + way * BLADE * 0.55 * h, tip], [0.012 * h, 0.021 * h, 0.019 * h], part='#a07c50', sides=4, tip=False, closed=True, flat=((-way[2], 0, way[0]), 0.38))
    b.tube('handR', [g + np.array([HANDLE * 0.52, 0, 0]) * h, top + way * BLADE * 0.46 * h], 0.005 * h, part='#b59a68', sides=3, tip=False, far=False)


@RIG.act('hoe', moments=12, ms=1900)
def hoeing(p, t):
    """Bent double from the hips, the legs nearly straight: the hoe goes up beside the head, falls, bites, and is drawn towards the feet."""
    f = ADULT
    up = ease(t, 0.0, 0.42) * (1 - ease(t, 0.46, 0.62))           # lifted slowly, falls fast
    pull = ease(t, 0.62, 0.84) * (1 - ease(t, 0.86, 1.0))
    p.move(x=(-0.095 - 0.015 * pull) * f.h, z=(-0.092 + 0.060 * up) * f.h)
    p.turn('root', down=69 - 28 * up + 2 * pull).turn('waist', down=16 - 6 * up).turn('chest', down=13 - 5 * up)
    p.turn('neck', down=-14)
    f.face(p, down=34 - 16 * up)
    f.foot(p, 'L', x=0.090, y=0.020, out=8)
    f.foot(p, 'R', x=-0.080, y=0.020, out=14)
    # the edge of the blade: on the ground before the feet, drawn in, lifted high
    edge = np.array([0.46 - 0.10 * pull - 0.02 * up, 0.0, -0.012 + 0.60 * up + 0.025 * math.sin(math.pi * ease(t, 0.84, 1.0))])
    a = math.radians(4 + 80 * up + 8 * pull)
    top = np.array([math.cos(a), 0, math.sin(a)]) * HANDLE * 0.93
    c = a + math.pi + math.radians(NARROW)
    grip = edge - top - np.array([math.cos(c), 0, math.sin(c)]) * BLADE
    m = turning(down=-math.degrees(a))
    f.hold(p, 'R', grip + (0, 0.004, 0), m, pole=(-0.5, 0.8, 0.1))
    f.hold(p, 'L', grip + m @ (0.075, 0, 0) + (0, -0.004, 0), m, pole=(-0.5, 0.8, 0.1))


# ---------------------------------------------------------------- sitting

@RIG.act('sit', moments=8, ms=7000)
def sit(p, t):
    """On the ground with crossed legs, the wrap drawn tight between the knees, hands in the lap; now and then a look round."""
    f = ADULT
    s = math.sin(math.tau * t)
    p.move(z=(0.074 - f.p['root'][2]) * f.h, x=-0.03 * f.h)
    p.turn('root', down=-6).turn('waist', down=11 + 0.8 * s).turn('chest', down=8 - 0.8 * wave(t, 0, 2)).turn('neck', down=-4)
    f.ankle(p, 'R', (0.150, -0.040, 0.030), (1, 0.95, 0.12), over=62, right=-104)
    f.ankle(p, 'L', (0.205, 0.045, 0.030), (1, -0.95, 0.12), over=-62, right=104)
    f.hand(p, 'R', (0.165, 0.060, 0.150), pole=(-0.5, 0.8, -0.4))
    f.hand(p, 'L', (0.185, -0.035, 0.150), pole=(-0.5, 0.8, -0.4))
    f.face(p, down=8, right=16 * math.sin(math.tau * (t + 0.1)) + 6 * bump(t, 0.6, 0.12))


SKINS = {'light brown': '#a8744c', 'brown': '#8a5a38', 'dark brown': '#6b432b', 'black': '#4c3125'}

COATS = {
    'man': [
        dict(name=name, colours=[skin, hair, '#ddd3be', '#cbbfa4'], pied=0, common=common, missions=[3, 4, 5, 6, 7, 8])
        for (name, skin), hair, common in zip(SKINS.items(), ('#2a201a', '#231b16', '#1d1713', '#171210'), (0.2, 0.4, 0.28, 0.12))
    ],
}
