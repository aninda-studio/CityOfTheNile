# SPDX-License-Identifier: GPL-3.0-or-later
"""Birds that swim: ducks, geese, coot and pelican on one skeleton, the cormorant upright on its own; in the air on short quick wings, only the
pelican sails on the broad ones of the herons. Sizes and colours: docs/research/life/birds.md, by the name of each bird;
the geese of the yards: docs/research/life/animals-kept.md, "goose, duck in pens".
"""
import copy
import math

import numpy as np

from .bird import Bird, Wing
from .gaits import bump, ease, wave
from .kit import body
from .waders import HERON_UP


class Fowl(Bird):
    MOMENTS = Bird.MOMENTS | dict(dabble=(12, 3000), doze=(4, 4400), graze=(10, 1500))

    def do_doze(self, p, t):
        """Afloat, the bill laid back under the feathers of the shoulder; the feet hardly stir."""
        self.do_float(p, t, paddle=0.12)
        self.laid_back(p, t)

    def laid_back(self, p, t):
        j = self.j
        for bone in ('neck', 'mid', 'nape', 'head'):
            p.set(bone)
        p.turn('neck', down=-24, right=20)
        self.head(p, j['wing'][0] + 0.08, j['root'][1] + 0.30 + 0.004 * wave(t), 10, y=0.05, right=168, pole=(1, -0.3, 0.7))

    def do_sleep(self, p, t):
        """Lying on the breast on the ground, the bill in the feathers."""
        p.move(z=(-self.ways['squat'] + 0.004 * wave(t)) * self.h)
        for s, q in (('R', 1), ('L', -1)):
            p.reach('shin' + s, 'leg' + s, self.rig['toes' + s], np.array([0.0, q * self.wide, 0.03]) * self.h, (-1, 0, 0)).level('toes' + s)
        self.laid_back(p, t)

    def do_graze(self, p, t):
        """Plucks grass with quick tugs, the neck stays down."""
        tug = bump(t, 0.15, 0.10) + bump(t, 0.50, 0.10) + bump(t, 0.82, 0.10)
        self.feeding(p, 0.96 - 0.10 * tug, self.j['hip'][0] + 0.50, 50, y=0.05 * math.sin(math.tau * t))

    def do_dabble(self, p, t):
        """Tips over in the water: head and neck below, the tail to the sky, the feet hold the balance."""
        over = ease(t, 0.02, 0.36) * (1 - ease(t, 0.62, 0.98))
        self.do_float(p, t)
        p.turn('root', down=74 * over).move(z=0.02 * over * self.h, x=0.05 * over * self.h)
        p.turn('neck', down=26 * over).turn('mid', down=20 * over).turn('nape', down=10 * over).turn('head', down=-10 * over)


DUCK = Fowl('duck', 0.35, joints=dict(
    root=(-0.05, 0.440), hip=(0.030, 0.360), ankle=(-0.030, 0.150), toes=(0.0, 0.028), claw=(0.150, 0.0),
    neck=(0.340, 0.520), mid=(0.445, 0.620), nape=(0.415, 0.790), head=(0.455, 0.915), beak=(0.540, 0.905), tip=(0.735, 0.850), tail=(-0.520, 0.470), rump=(-0.80, 0.50), wing=(0.20, 0.560)),
    wide=0.115, ways=dict(walk=0.75, run=1.05, lift=0.10, bob=0.25, waddle=6.5, folds=50.0, dip=20.0, squat=0.20))
DUCK.module = __name__
DUCK.acts('stand alert walk run peck graze preen sleep float dabble doze drink')
DUCK.rig.acts['probe'] = DUCK.rig.acts['peck']


def fowl(b, f, breast=0.170, belly=0.185, neck=(0.125, 0.072, 0.052, 0.056), upper=None, skull=0.072, wings=(1, 1), thigh=0.10, web=True, feather=0, legs=2, long=1.0):
    f.fine(b, 0.026, 0.045)
    f.trunk(b, [((0.270, 0.490), breast), ((-0.05, 0.460), belly), ((-0.42, 0.465), belly * 0.62), ((-0.52 - 0.18 * long, 0.500), 0.030)], flat=0.96)
    f.throat(b, neck, part=3 if upper is None else 0, upper=upper, out=0.10)
    f.skull(b, skull, part=3 if upper is None else upper, flat=0.86)
    f.folded(b, [((0.220, 0.560), 0.105, 0.135), ((-0.18, 0.530), 0.100, 0.150), ((-0.62, 0.510), 0.026, 0.040)], wings, flat=0.42)
    f.legs(b, thick=0.024, thigh=thigh, web=web, part=legs, feather=feather)


def dabbler(b, f=DUCK, bill=1.0):
    """What pintail and teal have in common: only the breast is pale; back and flanks have the colour of the wings, whose tips are dark."""
    h, at = f.h, f.at
    fowl(b, f)
    x, z = 0.520, 0.892
    b.tube('head', [at((x, z + 0.013)), at((x + 0.120 * bill, z - 0.020)), at((x + 0.225 * bill, z - 0.040))], [0.042 * h, 0.036 * h, 0.020 * h], part=2, sides=5, flat=((0, 0.2, 1), 0.55), tip=False)
    b.paint(1, lambda p: (p[:, 0] < 0.255 * h) & (p[:, 2] > 0.36 * h))
    b.paint('#4d483f', lambda p: (p[:, 0] < -0.36 * h) & (p[:, 2] > 0.47 * h - 0.3 * (p[:, 0] + 0.36 * h)))


@body(DUCK.rig, 'duck', near=360, far=110)
def duck(b):
    """The pintail, the duck of the pictures: brown head, a white breast that runs up the neck in a point, grey back and flanks, needle tail;
    under its other coat the mottled brown female."""
    h, at = DUCK.h, DUCK.at
    dabbler(b)
    b.paint(0, lambda p: (p[:, 0] > 0.30 * h) & (p[:, 2] < 0.62 * h + 0.9 * np.maximum(0, p[:, 0] - 0.40 * h)))
    b.tube(['tail', 'tail'], [at((-0.62, 0.505)), at((-1.02, 0.560))], [0.026 * h, 0.0], part='#38342f', sides=3)


@body(DUCK.rig, 'teal', near=340, far=100)
def teal(b):
    """The smallest of the ducks (its size makes it so, the body is worked as large as the pintail's): a grey bird with a chestnut head and
    a buff breast; under its other coat the brown female. The green patch by the drake's eye is left out: both share this one body."""
    h, at = DUCK.h, DUCK.at
    dabbler(b, bill=0.90)
    b.paint(0, lambda p: (p[:, 0] > 0.30 * h) & (p[:, 2] < 0.58 * h))


@body(DUCK.rig, 'coot', near=300, far=100)
def coot(b):
    """Round and slate-black, a white bill and forehead; the moorhen, smaller and browner, has a red one."""
    f, h, at = DUCK, DUCK.h, DUCK.at
    fowl(b, f, breast=0.200, belly=0.225, neck=(0.150, 0.098, 0.076, 0.074), upper=0, skull=0.088, wings=(1, 1), web=False, long=0.45)
    b.tube('head', [at('head', x=0.03, z=0.075), at('beak', x=-0.005, z=0.02), at((0.660, 0.870))], [0.024 * h, 0.038 * h, 0.0], part=3, sides=5)


def goose_(b, f=DUCK):
    h, at = f.h, f.at
    fowl(b, f, breast=0.178, belly=0.200, neck=(0.125, 0.062, 0.050, 0.054), upper=0, skull=0.066, wings=(1, 1), thigh=0.095)
    b.tube('head', [at('beak', x=-0.02), at((0.610, 0.875)), at((0.685, 0.850))], [0.044 * h, 0.036 * h, 0.0], part=2, sides=5)
    b.paint(3, lambda p: (p[:, 0] < -0.42 * h) & (p[:, 2] < 0.47 * h))
    b.paint(3, lambda p: (p[:, 0] > 0.535 * h) & (p[:, 2] > 0.86 * h))


body(DUCK.rig, 'goose', near=360, far=110)(goose_)
body(DUCK.rig, 'gosling', near=360, far=110)(goose_)          # a third of the size, in yellow down


@body(DUCK.rig, 'nilegoose', near=380, far=120)
def nilegoose(b):
    """Buff, a chestnut patch round the eye and one on the breast, white shoulders, dark green and black hind wing."""
    f, h, at = DUCK, DUCK.h, DUCK.at
    fowl(b, f, breast=0.176, belly=0.190, neck=(0.118, 0.060, 0.048, 0.052), upper=0, skull=0.064, wings=(3, 1), thigh=0.09)
    b.tube('head', [at('beak', x=-0.02), at((0.600, 0.878)), at((0.665, 0.858))], [0.038 * h, 0.032 * h, 0.0], part=2, sides=5)
    b.pair('head', at((0.485, 0.930), 0.040), at((0.510, 0.925), 0.042), 0.026 * h, 0.022 * h, part='#6e3a24', fine=2, soft=0.004)
    b.paint('#6e3a24', lambda p: (p[:, 0] > 0.36 * h) & (p[:, 2] < 0.47 * h) & (np.abs(p[:, 1]) < 0.07 * h) & (p[:, 2] > 0.38 * h))


@body(DUCK.rig, 'pelican', near=420, far=130)
def pelican(b):
    """The great bill with its yellow pouch lies on the neck when it rests."""
    f, h, at = DUCK, DUCK.h, DUCK.at
    fowl(b, f, breast=0.170, belly=0.190, neck=(0.115, 0.070, 0.052, 0.050), upper=0, skull=0.062, wings=(0, 1), thigh=0.08, long=0.5)
    a = at('beak', x=-0.02)
    b.tube('head', [a, at((0.700, 0.800)), at((0.905, 0.660))], [0.034 * h, 0.026 * h, 0.010 * h], part=2, sides=5, flat=((0, 0.3, 1), 0.6), tip=False)
    b.tube('head', [at((0.520, 0.862)), at((0.640, 0.770)), at((0.780, 0.720)), at((0.900, 0.655))], [0.030 * h, 0.060 * h, 0.040 * h, 0.0], part=3, sides=5, flat=((0, 1, 0), 0.62))


SHAG = Bird('shag', 0.65, joints=dict(
    root=(-0.06, 0.330), hip=(0.000, 0.240), ankle=(-0.040, 0.110), toes=(0.0, 0.020), claw=(0.090, 0.0),
    neck=(0.080, 0.560), mid=(0.140, 0.660), nape=(0.105, 0.800), head=(0.130, 0.920), beak=(0.175, 0.925), tip=(0.275, 0.905), tail=(-0.180, 0.160), rump=(-0.30, 0.06), wing=(0.035, 0.540)),
    wide=0.065, ways=dict(walk=0.34, run=0.46, lift=0.07, bob=0.1, waddle=8.0, folds=40.0, dip=26.0))
SHAG.module = __name__
SHAG.acts('alert walk run preen peck')


@SHAG.rig.act('stand', moments=8, ms=5200)
def shag_stand(p, t):
    SHAG.do_stand(p, t)


@SHAG.rig.act('float', moments=6, ms=3600)
def shag_float(p, t):
    """Deep in the water, level, the bill held up."""
    f = SHAG
    p.turn('root', down=50 + 1.0 * wave(t), over=1.5 * math.sin(math.tau * t)).move(z=-0.02 * f.h)
    for s in 'RL':
        p.turn('shin' + s, down=20 + 16 * math.sin(math.tau * (t + (s == 'L') * 0.5))).turn('toes' + s, down=30)
    p.turn('neck', down=-34).turn('mid', down=-16).turn('nape', down=-6)
    p.level('head', down=-12 + 2 * wave(t, 0.2), right=12 * math.sin(math.tau * t))


@SHAG.rig.act('sleep', moments=4, ms=4400)
def shag_dry(p, t):
    """Drying its wings: both held out sideways, half open."""
    f = SHAG
    f.do_stand(p, 0.0)
    for s, q in (('R', 1), ('L', -1)):
        p.turn('wing' + s, right=-q * (74 + 3 * wave(t)), down=-62, over=-q * 20)


SHAG.rig.acts['doze'] = SHAG.rig.acts['float']


@body(SHAG.rig, 'cormorant', near=360, far=110)
def cormorant(b):
    f, h, at = SHAG, SHAG.h, SHAG.at
    f.fine(b)
    f.trunk(b, [((0.045, 0.530), 0.094), ((-0.02, 0.400), 0.104), ((-0.11, 0.255), 0.078), ((-0.24, 0.085), 0.030)], flat=0.90)
    f.throat(b, (0.080, 0.050, 0.036, 0.034), part=0)
    f.skull(b, 0.036, part=0)
    b.paint(3, lambda p: (p[:, 0] > 0.135 * h) & (p[:, 2] > 0.86 * h) & (p[:, 2] < 0.915 * h))
    f.bill(b, 0.0165, part=2, sides=4)
    f.folded(b, [((0.030, 0.555), 0.060, 0.080), ((-0.07, 0.360), 0.060, 0.092), ((-0.21, 0.150), 0.016, 0.026)], (1, 1))
    f.legs(b, thick=0.015, thigh=0.05, web=True)


# ---------------------------------------------------------------- in the air

DUCK_UP = Wing('duck-wing', 0.58, 0.90, joints=dict(neck=(0.150, 0.0), nape=(0.240, 0.010), head=(0.330, 0.016), tail=(-0.230, 0.0), legs=(-0.16, -0.03)), chord=0.215, sweep=0.10,
               ways=dict(beat=38.0, speed=20.0, beats=7.0, held=2.0, up=8.0))
DUCK_UP.module = __name__
DUCK_UP.acts('fly glide rise land')
DUCK_UP.rig.acts['stand'] = DUCK_UP.rig.acts['glide']


def fowl_up(b, f=DUCK_UP, thick=1.0, neck=(0.062, 0.036, 0.034), neck_part=0, upper=None, skull=0.044, back=1, edge=1, width=0.06, tail=1, belly=0, chord=None, half=None, fingers=3, feet=None):
    f.fine(b, 0.0165, 0.026)
    f.trunk(b, [((0.110, -0.012), 0.078 * thick), ((-0.06, -0.012), 0.086 * thick), ((-0.24, 0.0), 0.036 * thick)], part=belly)
    b.paint(back, lambda p: (p[:, 2] > 0.022 * f.h) & (p[:, 0] < 0.12 * f.h))
    f.ahead(b, neck, skull, part=neck_part, upper=upper)
    g = copy.copy(f)
    g.chord, g.half = chord or f.chord, half or f.half
    g.wing(b, part=back, edge=edge, width=width, fingers=fingers)
    f.fan(b, -0.20, -0.33, 0.062, part=tail)
    if feet:
        f.feet(b, feet, r=0.012)


@body(DUCK_UP.rig, 'duck-wing', near=280, far=160)
def duck_up(b):
    f = DUCK_UP
    fowl_up(b, f, neck_part=0, upper=3)
    f.beak(b, [(0.040, -0.002), (0.090, -0.006), (0.125, -0.008)], 0.022)
    b.tube('tail', [f.at((-0.30, 0.008)), f.at((-0.46, 0.012))], [0.012 * f.h, 0.0], part=1, sides=3)


@body(DUCK_UP.rig, 'teal-wing', near=270, far=150)
def teal_up(b):
    f = DUCK_UP
    fowl_up(b, f, neck_part=0, upper=3)
    f.beak(b, [(0.040, -0.002), (0.085, -0.006), (0.115, -0.008)], 0.022)


@body(DUCK_UP.rig, 'coot-wing', near=260, far=150)
def coot_up(b):
    f = DUCK_UP
    fowl_up(b, f, thick=1.18, neck=(0.075, 0.050, 0.046), upper=0, skull=0.050, chord=0.235, feet=-0.44)
    f.beak(b, [(0.040, 0.004), (0.110, -0.006)], 0.024, part=3)


@body(DUCK_UP.rig, 'goose-wing', near=280, far=160)
def goose_up(b):
    f = DUCK_UP
    fowl_up(b, f, thick=0.98, neck=(0.056, 0.030, 0.028), upper=0, skull=0.038, edge=3, width=0.018, chord=0.235, half=0.86)
    f.beak(b, [(0.034, -0.002), (0.095, -0.010)], 0.022)
    b.paint(3, lambda p: (p[:, 0] < -0.17 * f.h) & (np.abs(p[:, 1]) < 0.09 * f.h))


@body(DUCK_UP.rig, 'nilegoose-wing', near=300, far=160)
def nilegoose_up(b):
    """The white fore wing shines, the flight feathers are black and green."""
    f = DUCK_UP
    fowl_up(b, f, thick=0.98, neck=(0.056, 0.030, 0.028), upper=0, skull=0.038, back=3, edge=1, width=0.115, tail=1, chord=0.240, half=0.92)
    f.beak(b, [(0.034, -0.002), (0.090, -0.008)], 0.020)
    b.paint(0, lambda p: (p[:, 2] > 0.022 * f.h) & (np.abs(p[:, 1]) < 0.070 * f.h) & (p[:, 0] < 0.13 * f.h))


@body(DUCK_UP.rig, 'cormorant-wing', near=270, far=150)
def cormorant_up(b):
    f = DUCK_UP
    fowl_up(b, f, thick=0.88, neck=(0.054, 0.036, 0.032), upper=0, skull=0.034, back=1, edge=None, chord=0.215, half=0.80, tail=0)
    f.fan(b, -0.24, -0.42, 0.050, part=0)
    f.beak(b, [(0.030, 0.0), (0.100, -0.004)], 0.016)


@body(HERON_UP.rig, 'pelican-wing', near=340, far=170)
def pelican_up(b):
    """The widest wings in the sky: white before, black behind; head drawn in, the great bill resting on the neck."""
    from .waders import drawn_in
    f = HERON_UP
    drawn_in(b, f, thick=1.20, chest=0, edge=1, width=0.125, legs=0, fingers=5)
    f.beak(b, [(0.030, 0.002), (0.130, -0.006), (0.260, -0.022)], 0.0180)
    b.tube('head', [f.at('head', x=0.025, z=-0.012), f.at('head', x=0.120, z=-0.030), f.at('head', x=0.235, z=-0.026)], [0.018 * f.h, 0.026 * f.h, 0.0], part=3, sides=4)


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
one = lambda name, *colours: [dict(name=name, colours=list(colours), pied=0, common=1.0, missions=ALWAYS)]
COATS = {
    # breast and belly, back, flanks and wings, bill and legs, head
    'duck': [dict(name='drake', colours=['#d6cfbf', '#8d8b84', '#5b6066', '#5c3d29'], pied=0, common=0.45, missions=ALWAYS),
             dict(name='female', colours=['#9b8163', '#7a6248', '#5d5a52', '#8d7052'], pied=0.16, common=0.55, missions=ALWAYS)],
    'teal': [dict(name='drake', colours=['#b3a68c', '#827f77', '#41423f', '#6b3b24'], pied=0, common=0.45, missions=ALWAYS),
             dict(name='female', colours=['#957d61', '#6f5b45', '#4c4a44', '#84694e'], pied=0.16, common=0.55, missions=ALWAYS)],
    'coot': one('slate', '#33363a', '#2b2d31', '#6f7a5c', '#e0dccf'),
    # head, neck and body, wings, bill and legs, brow and under the tail
    'goose': [dict(name='white-fronted', colours=['#85755f', '#6b5c4b', '#c07a35', '#d6cebc'], pied=0, common=0.55, missions=ALWAYS),
              dict(name='greylag', colours=['#8f8472', '#75695a', '#c08d78', '#cfc7b6'], pied=0, common=0.45, missions=ALWAYS)],
    'gosling': one('down', '#b8a560', '#8d7f4d', '#6a6254', '#c9ba80'),
    'nilegoose': one('buff', '#b09672', '#3b3a31', '#b9776c', '#e2dbca'),
    # body, flight feathers, bill, pouch
    'pelican': [dict(name='white', colours=['#e8ded0', '#2a2828', '#a99667', '#d0a03c'], pied=0, common=0.75, missions=ALWAYS),
                dict(name='grey-white', colours=['#cfcabf', '#4a4744', '#8f8a7c', '#c48a63'], pied=0, common=0.25, missions=ALWAYS)],
    # body, wings, bill and legs, cheeks
    'cormorant': [dict(name='black-green', colours=['#262b28', '#2f3630', '#5b5747', '#d3ccba'], pied=0, common=0.7, missions=ALWAYS),
                  dict(name='young', colours=['#4b4238', '#3a342d', '#6b6350', '#c6bba4'], pied=0, common=0.3, missions=ALWAYS)],
}
for name in list(COATS):
    COATS[f'{name}-wing'] = COATS[name]
