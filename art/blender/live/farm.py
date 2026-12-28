# SPDX-License-Identifier: GPL-3.0-or-later
"""Beasts of the farm: ox, cow and calf of the old long-horned breed, and the donkey; on their skeletons the wild cattle, the wild ass and the horse.

Cattle: tall, lean, straight-backed, without a hump, horns like a lyre, a long tail with a tuft (docs/research/visual/people-animals.md,
"cattle": the cattle of Qenamun, the stable of Meketre). Shoulder height 1.25 to 1.4 m. The donkey: grey, white muzzle and belly, a
black stripe over the shoulders, very long upright ears, slim legs, 1.1 to 1.25 m at the shoulder (there, "donkey"). Wild cattle: larger than any
farm ox, dark, long wide horns like a lyre; wild ass: pale grey with a reddish sheen (docs/research/life/animals-wild.md). Horse, eighth mission
only: 1.27 m, slim, cream or red-brown, the mane tied in tufts (docs/research/life/animals-kept.md).
"""
import numpy as np

from .four import Four
from .gaits import ease, wave
from .kit import body

CATTLE = dict(poll=(0.80, 1.045), nose=(1.005, 0.735), chin=(0.83, 0.93), nape=(0.63, 0.93), neck=(0.45, 0.79), tail=[(-0.530, 0.880), (-0.602, 0.70), (-0.618, 0.46), (-0.615, 0.20)])

OX = Four('ox', 1.36, joints=CATTLE, ways=dict(walk=1.0, trot=1.5, run=2.25, gaze=24.0))
OX.module = __name__
OX.acts('stand alert walk trot run forage graze drink lie chew sleep shake scratch call plough down up swim')


def horns(b, f, line, r=0.031, thin=0.78, sides=5):
    """Two horns: `line` [(x, y, z), …] from the poll, root to tip, in shares of the height; `r`: half thickness at the root; `thin`: how much of it is gone at the tip."""
    n = len(line)
    b.tube('head', [f.at('poll', x=x, y=y, z=z) for x, y, z in line], [r * f.h * (1 - thin * (k / (n - 1)) ** 1.3) for k in range(n)], part=2, sides=sides, both=True)


def cattle(b, f, udder=0.0, stout=1.0, **flesh):
    """Horns are things of their own that the lives give to most of them (below): so one body does for long-horned, short-horned and hornless beasts."""
    h = f.h
    f.flesh(b, **(dict(chest=0.232 * stout, belly=0.222 * stout, rump=0.172 * stout, narrow=0.66, neck=(0.165, 0.104), thin=0.52, skull=0.094, muzzle=0.066, brow=0.88, jaw=0.042,
                       thigh=0.128 * stout, bone=0.027, foot=0.038, hooves=3, hooks=0.35, wither=0.045) | flesh))
    # the loose skin under the throat and between the forelegs
    b.cone('chest', f.at((0.50, 0.56)), f.at((0.62, 0.70)), 0.050 * h, 0.040 * h, flat=0.42, soft=0.02)
    b.cone('neck', f.at((0.62, 0.70)), f.at((0.76, 0.86)), 0.040 * h, 0.028 * h, flat=0.42, soft=0.02)
    # a broad brow between the horns, and a broad blunt muzzle
    b.cone('head', f.on_head(0.015, -0.045, 0.012), f.on_head(0.015, 0.045, 0.012), 0.050 * h, 0.050 * h, fine=2)
    long = float(np.linalg.norm(np.subtract(f.j['nose'], f.j['poll'])))
    b.cone('head', f.on_head(long - 0.050, -0.026, -0.006), f.on_head(long - 0.050, 0.026, -0.006), 0.052 * h, 0.052 * h, fine=2.2)
    if udder:
        b.cone('root', f.at((-0.27, 0.565), y=0.0), f.at((-0.20, 0.555), y=0.0), 0.062 * udder * h, 0.046 * udder * h, soft=0.02)
    nose = f.at('nose')
    b.paint(3, lambda p: np.linalg.norm(p - nose, axis=1) < 0.074 * h)
    # the ears stand out behind the horns and a little back, so that they are seen from the side too
    f.ears(b, [(-0.010, 0.058, -0.015), (-0.045, 0.110, -0.014), (-0.090, 0.165, -0.028), (-0.115, 0.205, -0.052)], [0.022, 0.048, 0.042, 0.0])
    f.eyes(b, 0.115, 0.082, 0.020, 0.022)
    f.rope(b, (0.026, 0.013), tuft=(0.22, 0.034))


# Out, up and in at the tips again: the lyre of the paintings. It lies in the plane of the forehead, as horns do, so it leans back over the neck: seen
# from above and from the side each of the two horns is then a bow of its own, where an upright pair would be one long spike and a stump.
LYRE = [(0.0, 0.045, 0.030), (-0.015, 0.165, 0.052), (-0.062, 0.266, 0.116), (-0.130, 0.312, 0.216), (-0.190, 0.298, 0.325), (-0.212, 0.250, 0.430)]
SHORT = [(0.0, 0.045, 0.030), (0.015, 0.125, 0.045), (0.060, 0.175, 0.090), (0.105, 0.160, 0.155)]


@body(OX.rig, 'ox', far=300)
def ox(b):
    cattle(b, OX)


@body(OX.rig, 'cow', far=300)
def cow(b):
    cattle(b, OX, udder=1.0, chest=0.222, rump=0.170, neck=(0.142, 0.094), belly=0.228, sag=0.012, skull=0.089)


@body(OX.rig, 'horns-lyre', near=90, far=90, kind='load')
def horns_lyre(b):
    horns(b, OX, LYRE)


@body(OX.rig, 'horns-short', near=90, far=90, kind='load')
def horns_short(b):
    horns(b, OX, SHORT, r=0.034)


@body(OX.rig, 'aurochs', far=300)
def aurochs(b):
    """The wild bull: high at the withers, heavy in the neck, slim behind."""
    cattle(b, OX, chest=0.262, belly=0.222, rump=0.160, neck=(0.215, 0.130), skull=0.100, muzzle=0.068, wither=0.085, hooks=1.0, thigh=0.128, bone=0.029, foot=0.039)
    horns(b, OX, [(x * 1.2, y * 1.12, z * 1.05) for x, y, z in LYRE], r=0.040)


# A calf: the legs nearly as long as its mother's for the body, the body short and slight, the head large.


CALF = Four('calf', 0.86, joints=dict(
    hip=(-0.34, 0.81), stifle=(-0.23, 0.595), hock=(-0.43, 0.41), heel=(-0.395, 0.09), toeB=(-0.35, 0.0),
    shoulder=(0.43, 0.70), elbow=(0.335, 0.575), wrist=(0.355, 0.325), ankle=(0.345, 0.09), toeF=(0.392, 0.0),
    croup=(-0.35, 0.975), waist=(-0.03, 0.85), neck=(0.37, 0.82), nape=(0.54, 0.95), poll=(0.70, 1.08), chin=(0.73, 0.96), nose=(0.90, 0.80),
    tail=[(-0.475, 0.865), (-0.530, 0.74), (-0.535, 0.56), (-0.53, 0.40)]),
    wide=dict(hip=0.09, hind=0.09, shoulder=0.09, fore=0.08), ways=dict(walk=1.12, trot=1.75, run=2.4, lift=0.13, lie=0.52, graze=22, drink=12, bows=2.4, tail=12.0, ear=1.3, walking=2.0))
CALF.module = __name__
CALF.acts('stand alert walk trot run forage graze drink lie sleep shake call')


@body(CALF.rig, 'calf', near=560, far=160)
def calf(b):
    cattle(b, CALF, chest=0.185, belly=0.178, rump=0.150, neck=(0.120, 0.088), skull=0.098, muzzle=0.066, thigh=0.105, arm=0.075, bone=0.030, foot=0.042)


# All head and ears: a short straight neck held up, a long heavy head, ears a third of the head and more, a thin tail with a tuft, small upright hooves.
ASS = Four('donkey', 1.14, joints=dict(
    hip=(-0.37, 0.81), stifle=(-0.245, 0.585), hock=(-0.475, 0.425), heel=(-0.435, 0.095), toeB=(-0.40, 0.0),
    shoulder=(0.47, 0.685), elbow=(0.365, 0.565), wrist=(0.385, 0.325), ankle=(0.375, 0.09), toeF=(0.415, 0.0),
    croup=(-0.37, 0.975), waist=(-0.03, 0.84), neck=(0.42, 0.84), nape=(0.575, 1.03), poll=(0.70, 1.215), chin=(0.72, 1.07), nose=(0.985, 0.90),
    tail=[(-0.520, 0.855), (-0.578, 0.70), (-0.585, 0.50), (-0.575, 0.34)]),
    wide=dict(hip=0.09, hind=0.078, shoulder=0.085, fore=0.070, ear=0.045),
    ways=dict(walk=1.16, trot=1.68, run=2.35, lift=0.075, high=0.15, nod=3.5, sway=1.6, bounce=0.03, up=9.0, walking=9.0, lie=0.47, graze=26, drink=16, prick=0.65, tail=7.0,
              call=-34.0, gape=19.0))
ASS.module = __name__
ASS.acts('stand alert walk trot run forage graze drink lie shake down up')


@body(ASS.rig, 'donkey')
def donkey(b):
    f, h = ASS, ASS.h
    b.layers[0]['cell'] = 0.004
    f.flesh(b, chest=0.215, belly=0.222, rump=0.170, narrow=0.68, sag=0.012, back=0.012, neck=(0.150, 0.092), thin=0.50, skull=0.098, muzzle=0.060, thigh=0.115, arm=0.080, bone=0.0265,
            foot=0.036, hooves=2, jaw=0.042, wither=0.05)
    nose, belly = f.at('nose'), 0.528 * h
    b.paint(1, lambda p: np.linalg.norm(p - nose, axis=1) < 0.125 * h)
    b.paint(1, lambda p: (p[:, 2] > 0.44 * h) & (p[:, 2] < belly - 0.9 / h * (p[:, 0] + 0.02 * h) ** 2))
    f.ears(b, [(-0.010, 0.040, 0.050), (-0.030, 0.062, 0.140), (-0.040, 0.076, 0.235), (-0.025, 0.080, 0.330)], [0.022, 0.044, 0.036, 0.0], thick=0.4)
    f.rope(b, (0.026, 0.014), tuft=(0.24, 0.028))
    # the mane: short, stiff, upright; then the thin cross on back and shoulders
    crest = [(0.37, 1.00), (0.47, 1.09), (0.565, 1.185), (0.635, 1.255)]
    b.sheet([('neck', 'chest', 0.5), 'neck', ('nape', 'neck', 0.5), 'nape'], [[f.at(c, z=-0.035), f.at(c, z=0.028)] for c in crest], part=3, wind=0.15)
    f.shoulder_cross(b)


@body(ASS.rig, 'wildass')
def wildass(b):
    """Slimmer than the pack ass, a short upright mane, dark cross on the shoulders, pale legs and belly."""
    f, h = ASS, ASS.h
    b.layers[0]['cell'] = 0.004
    f.flesh(b, chest=0.208, belly=0.206, rump=0.168, narrow=0.66, neck=(0.142, 0.088), thin=0.50, skull=0.094, muzzle=0.056, thigh=0.116, arm=0.080, bone=0.0265, foot=0.036, hooves=2,
            jaw=0.040, wither=0.05)
    nose, belly = f.at('nose'), 0.575 * h
    b.paint(1, lambda p: np.linalg.norm(p - nose, axis=1) < 0.115 * h)
    b.paint(1, lambda p: (p[:, 2] < belly - 0.5 / h * (p[:, 0] + 0.02 * h) ** 2))
    f.ears(b, [(-0.010, 0.040, 0.050), (-0.030, 0.060, 0.135), (-0.038, 0.072, 0.220), (-0.025, 0.076, 0.300)], [0.022, 0.042, 0.034, 0.0], thick=0.4)
    f.rope(b, (0.026, 0.014), tuft=(0.24, 0.028))
    crest = [(0.37, 1.00), (0.47, 1.09), (0.565, 1.185), (0.635, 1.255)]
    b.sheet([('neck', 'chest', 0.5), 'neck', ('nape', 'neck', 0.5), 'nape'], [[f.at(c, z=-0.035), f.at(c, z=0.034)] for c in crest], part=3, wind=0.15)
    f.shoulder_cross(b, low=0.66, wide=0.022)


@body(ASS.rig, 'horse', near=700, far=200)
def horse(b):
    """A slim pony: high neck, small head, short ears, full tail, the mane tied in a row of tufts."""
    f, h = ASS, ASS.h
    b.layers[0]['cell'] = 0.004
    f.flesh(b, chest=0.202, belly=0.188, rump=0.168, narrow=0.66, sag=-0.005, neck=(0.160, 0.086), thin=0.48, skull=0.088, muzzle=0.050, thigh=0.122, arm=0.080, bone=0.0265, foot=0.037,
            hooves=2, jaw=0.042, wither=0.055)
    b.cone('neck', f.at((0.46, 0.94)), f.at((0.62, 1.16)), 0.080 * h, 0.062 * h, flat=0.55, soft=0.02)
    f.ears(b, [(-0.005, 0.034, 0.045), (-0.012, 0.046, 0.095), (-0.010, 0.052, 0.135), (0.000, 0.052, 0.165)], [0.018, 0.028, 0.020, 0.0], thick=0.45)
    # the tufts of the mane stand up like the teeth of a comb
    for k, (x, z) in enumerate([(0.42, 1.045), (0.475, 1.105), (0.53, 1.165), (0.585, 1.215), (0.64, 1.265)]):
        bone = [('neck', 'chest', 0.5), 'neck', ('nape', 'neck', 0.5), 'nape', 'nape'][k]
        b.tube([bone] * 3, [f.at((x, z - 0.03)), f.at((x - 0.020, z + 0.035)), f.at((x - 0.045, z + 0.085))], [0.024 * h, 0.030 * h, 0.0], part=3, sides=4, wind=[0, 0.1, 0.3])
    pts = [f.at((-0.50, 0.90)), *[f.at(q) for q in f.j['tail']]]
    end = pts[-1] + np.array([0.02, 0, -0.20]) * h
    b.tube(['tail1', 'tail1', ('tail2', 'tail1', 0.5), ('tail3', 'tail2', 0.5), 'tail3', 'tail3'], [*pts, end], [k * h for k in (0.026, 0.040, 0.056, 0.060, 0.050, 0.0)], part=3, sides=5,
           wind=[0, 0.1, 0.3, 0.5, 0.7, 1.0])


@ASS.rig.act('sleep', moments=4, ms=6000)
def doze(p, t):
    """An ass dozes on its feet: head as low as the back, ears fallen aside, one hind foot resting on its tip."""
    f = ASS
    p.move(z=-0.008 * f.h, y=0.010 * f.h).turn('root', over=2.6, down=0.4 * wave(t)).turn('chest', over=-2.2, down=-0.6 * wave(t))
    f.plant(p, {'footL': (0.04, 0.005)}, {'footL': 24})
    f.carry(p, 27 + 1.2 * wave(t, 0.1), 7 + wave(t, 0.15))
    for s, q in (('R', 1), ('L', -1)):
        p.turn('ear' + s, over=q * 40, down=-18)


@ASS.rig.act('scratch', moments=8, ms=1700)
def scratch(p, t):
    """Rubs its nose on the inside of a foreleg that is put forward."""
    f = ASS
    f.bow(p, 6)
    f.plant(p, {'hoofR': (0.17, 0), 'footL': (-0.06, 0), 'hoofL': (-0.03, 0)})
    rub = wave(t, 0, 2)
    f.muzzle(p, 0.52, 0.30 + 0.035 * rub, 62, y=0.055, right=8)
    f.idle(p, t, 0.7)


@ASS.rig.act('call', moments=12, ms=3200)
def bray(p, t):
    """The bray: head out, ears laid back, in and out like a saw, the whole trunk pumping with it."""
    f = ASS
    voice = ease(t, 0.02, 0.18) * (1 - ease(t, 0.80, 0.98))
    saw = wave(t, 0.1, 4) * voice
    p.turn('root', down=0.8 * saw).turn('chest', down=-2.2 * voice - 1.8 * saw)
    f.plant(p, {'hoofL': (0.05, 0), 'footL': (-0.06, 0)})
    f.carry(p, 10 * voice + 3.0 * saw, f.ways['call'] * voice + 3 * saw)
    p.set('jaw', down=f.ways['gape'] * voice * (0.75 + 0.25 * wave(t, 0.1, 4)))
    for s, q in (('R', 1), ('L', -1)):
        p.turn('ear' + s, down=-52 * voice, over=q * 8 * voice)
    for k, bone in enumerate(f.tail):
        p.turn(bone, down=(16 if k == 0 else 2) * voice)


RED, DARK_RED, DUN, BLACK, WHITE = '#7a4a30', '#5d3623', '#a07f5a', '#2a231e', '#d8cfbd'
HORN, PALE_HORN, MUZZLE = '#5a554f', '#b9ab8c', '#3b2f29'
ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]


def _herd(shares):
    """The coats seen in one herd of the paintings: red-brown, black, white, black and red patches on white, speckled."""
    rows = [('red', RED, WHITE, HORN, 0), ('dark-red', DARK_RED, WHITE, HORN, 0), ('dun', DUN, WHITE, PALE_HORN, 0), ('black', BLACK, WHITE, HORN, 0), ('white', WHITE, BLACK, PALE_HORN, 0),
            ('black-on-white', WHITE, BLACK, HORN, 0.45), ('red-on-white', WHITE, RED, PALE_HORN, 0.45), ('white-on-red', RED, WHITE, HORN, 0.25), ('speckled', WHITE, DARK_RED, HORN, 0.18)]
    return [dict(name=name, colours=[a, b, horn, MUZZLE], pied=pied, common=share, missions=ALWAYS) for (name, a, b, horn, pied), share in zip(rows, shares)]


# How common each is [guess]: the painters mix them so that no two neighbours are alike, red-brown leads, and calves are plain red-brown or spotted.
COATS = {
    'ox': _herd((0.24, 0.15, 0.10, 0.11, 0.08, 0.05, 0.13, 0.08, 0.06)),
    'cow': _herd((0.24, 0.11, 0.12, 0.08, 0.08, 0.05, 0.15, 0.08, 0.09)),
    'calf': _herd((0.38, 0.10, 0.06, 0.04, 0.02, 0.04, 0.16, 0.08, 0.12)),
    # coat, muzzle and belly, hooves, stripe and mane
    'aurochs': [dict(name='black-brown', colours=['#33271f', '#4d3b2d', PALE_HORN, '#1c1613'], pied=0, common=0.6, missions=ALWAYS),
                dict(name='dark-brown', colours=['#443023', '#5a4433', PALE_HORN, '#1c1613'], pied=0, common=0.4, missions=ALWAYS)],
    'wildass': [dict(name='pale-grey', colours=['#a5968a', '#d8d0c2', '#3a332c', '#3f342c'], pied=0, common=1.0, missions=ALWAYS)],
    'horse': [dict(name='red-brown', colours=['#7d4a30', '#6b3f29', '#3a332c', '#2b211b'], pied=0, common=0.55, missions=[8]),
              dict(name='cream', colours=['#cfbd9b', '#b9a47f', '#4a4238', '#5a4632'], pied=0, common=0.45, missions=[8])],
    'donkey': [
        dict(name='grey', colours=['#8b867e', '#d6d0c3', '#3a332c', '#2a2521'], pied=0, common=0.6, missions=[2, 3, 4, 5, 6, 7, 8]),
        dict(name='pale-grey', colours=['#a49d92', '#ddd7ca', '#453d35', '#3a332d'], pied=0, common=0.25, missions=[2, 3, 4, 5, 6, 7, 8]),
        dict(name='dark-grey', colours=['#655f58', '#c4bdaf', '#2f2924', '#201c19'], pied=0, common=0.15, missions=[2, 3, 4, 5, 6, 7, 8]),
    ],
}
