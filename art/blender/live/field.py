# SPDX-License-Identifier: GPL-3.0-or-later
"""Work in field, garden and threshing floor. Postures and tools: docs/research/visual/people-animals.md, part 2 ("sowHoe", "reap", "sheaves",
"thresh", "winnow", "waterYoke"). Ploughing and sowing go forward and stand in going.py.
"""
import math

import numpy as np

from .folk import act
from .gaits import bump, ease
from .pose import turning

HANDLE, BLADE = 0.54 / 1.65, 0.47 / 1.65                          # a real hoe: people-animals.md, "sowHoe"
NARROW = 46.0                                                    # degrees between its handle and its blade


@act('hoe', moments=16, ms=1900)
def hoeing(f, p, t):
    """Bent double from the hips, the legs nearly straight: the hoe goes up over the head, the body bends with it as it falls, it bites, and is drawn towards the feet."""
    up = ease(t, 0.0, 0.42) * (1 - ease(t, 0.46, 0.62))           # lifted slowly, falls fast
    pull = ease(t, 0.62, 0.84) * (1 - ease(t, 0.86, 1.0))
    p.move(x=(-0.095 - 0.015 * pull) * f.h, z=(-0.092 + 0.060 * up) * f.h)
    p.turn('root', down=69 - 47 * up + 2 * pull).turn('waist', down=16 - 11 * up).turn('chest', down=13 - 10 * up)
    p.turn('neck', down=-14)
    f.face(p, down=34 - 14 * up)
    f.foot(p, 'L', x=0.090, y=0.020, out=8)
    f.foot(p, 'R', x=-0.080, y=0.020, out=14)
    # the edge of the blade: on the ground before the feet, drawn in, lifted high
    edge = np.array([0.46 - 0.10 * pull - 0.10 * up, 0.0, -0.012 + 0.99 * up + 0.025 * math.sin(math.pi * ease(t, 0.84, 1.0))])
    a = math.radians(4 + 98 * up + 8 * pull)
    top = np.array([math.cos(a), 0, math.sin(a)]) * HANDLE * 0.93
    c = a + math.pi + math.radians(NARROW)
    grip = edge - top - np.array([math.cos(c), 0, math.sin(c)]) * BLADE
    m = turning(down=-math.degrees(a))
    out = (-0.5 + 0.9 * up, 0.9, 0.1 - 0.6 * up)                  # the elbows: back when low, apart when high
    f.hold(p, 'R', grip + (0, 0.004, 0), m, pole=out)
    f.hold(p, 'L', grip + m @ (0.075, 0, 0) + (0, -0.004, 0), m, pole=out)


def _reap(f, p, t, root, back, crouch, high):
    """The left hand takes a bunch of stalks under the ears, the right draws the sickle through below it, and the bunch is laid behind."""
    take = ease(t, 0.02, 0.20) * (1 - ease(t, 0.66, 0.84))        # the left hand out at the stalks
    cut = ease(t, 0.24, 0.52)                                     # the sickle through them
    away = ease(t, 0.52, 0.70) * (1 - ease(t, 0.84, 1.0))         # the bunch laid aside
    f.hips(p, x=-0.05, z=f.p['root'][2] - crouch, down=root)
    f.spine(p, down=back, right=8 * away - 6 * take)
    f.feet(p, r=(-0.090, 0.020, 14, 0.06), l=(0.085, 0.016, 10, 0.06))
    f.face(p, down=26 - 0.12 * root)
    grip = np.array([0.300 + 0.080 * take, -0.050 - 0.030 * take, high])
    aside = np.array([0.170, -0.260, high - 0.13])
    f.hand(p, 'L', grip * (1 - away) + aside * away, pole=(-0.3, 1.0, -0.2))
    k = cut * (1 - ease(t, 0.72, 0.98))
    f.hold(p, 'R', (0.330 + 0.050 * math.sin(math.pi * k), 0.215 - 0.185 * k, high - 0.115), turning(down=6, right=-14 - 74 * k), pole=(-0.5, 1.0, -0.1))


@act('reap', moments=12, ms=2300)
def reap(f, p, t):
    """m3 to m7: bent from the hips."""
    _reap(f, p, t, root=38, back=26, crouch=0.040, high=0.470)


@act('reap-up', moments=12, ms=2300)
def reap_up(f, p, t):
    """m8: almost upright; the ears are cut short."""
    _reap(f, p, t, root=9, back=14, crouch=0.014, high=0.640)


def _pluck(f, p, t, root, back, crouch, low, high):
    """Flax is pulled up by the roots: both hands round the stalks, then the back pulls; earth is beaten off against the foot."""
    down = ease(t, 0.0, 0.22) * (1 - ease(t, 0.34, 0.60))
    shake = bump(t, 0.72, 0.07) + bump(t, 0.84, 0.07)
    f.hips(p, x=-0.050 - 0.020 * down, z=f.p['root'][2] - 0.020 - crouch * down, down=root * (0.37 + 0.63 * down))
    f.spine(p, down=back * (0.56 + 0.44 * down))
    f.feet(p, r=(-0.055, 0.024, 14, 0.10), l=(0.070, 0.020, 12, 0.10))
    f.face(p, down=30)
    x, z = 0.250 + 0.080 * down, high + (low - high) * down - 0.045 * shake
    f.hand(p, 'R', (x, 0.024, z), pole=(-0.5, 1.0, -0.1))
    f.hand(p, 'L', (x + 0.012, -0.024, z + 0.040), pole=(-0.5, 1.0, -0.1))


@act('pluck', moments=12, ms=2500)
def pluck(f, p, t):
    """m1 to m7: bent double, the arms down to the knee."""
    _pluck(f, p, t, root=58, back=34, crouch=0.055, low=0.200, high=0.520)


@act('pluck-up', moments=12, ms=2300)
def pluck_up(f, p, t):
    """m8: hardly stooping, the hands round the bunch between hip and knee, and a sharp pull upwards."""
    _pluck(f, p, t, root=17, back=25, crouch=0.020, low=0.430, high=0.600)


@act('glean', moments=12, ms=3000)
def glean(f, p, t):
    """Stooping: ears are picked from the ground and dropped into the basket on the left arm."""
    a = ease(t, 0.0, 0.24) * (1 - ease(t, 0.40, 0.66))
    f.hips(p, x=-0.075, z=f.p['root'][2] - 0.060 - 0.045 * a, down=50 + 12 * a)
    f.spine(p, down=26 + 10 * a, right=6 * a)
    f.feet(p, r=(-0.070, 0.016, 12, 0.10), l=(0.085, 0.014, 10, 0.10))
    f.face(p, down=44)
    f.hand(p, 'L', f.on(p, 'waist', 0.180, -0.120, 0.640), pole=(-0.4, 1.0, 0.1))
    f.hand(p, 'R', (0.290 - 0.060 * (1 - a), 0.100 - 0.130 * (1 - a), 0.055 + 0.280 * (1 - a)), pole=(-0.3, 1.0, 0.0))


@act('bind', moments=12, ms=3200)
def bind(f, p, t):
    """A knee on the sheaf, the band of straw drawn tight round it and twisted."""
    pull = 0.5 - 0.5 * math.cos(2 * math.tau * t)
    f.half(p, z=0.215, down=26)
    f.spine(p, down=30 - 5 * pull)
    f.face(p, down=46)
    f.hand(p, 'R', (0.245, 0.060 + 0.085 * pull, 0.150 + 0.060 * pull), pole=(-0.3, 1.0, 0.0))
    f.hand(p, 'L', (0.245, -0.060 - 0.085 * pull, 0.150 + 0.060 * pull), pole=(-0.3, 1.0, 0.0))


@act('winnow', moments=14, ms=3600)
def winnow(f, p, t):
    """A flat scoop in each hand: bent down into the heap, then up, edge to edge high above the head, and there they part: the grain falls between them and the wind takes the chaff."""
    up = ease(t, 0.18, 0.46) * (1 - ease(t, 0.78, 0.98))
    fall = ease(t, 0.48, 0.74) * (1 - ease(t, 0.80, 0.98))
    f.hips(p, x=-0.075 * (1 - up), z=f.p['root'][2] - 0.012 - 0.105 * (1 - up), down=60 * (1 - up) - 3 * up)
    f.spine(p, down=26 * (1 - up) - 7 * up)
    f.feet(p, r=(-0.050, 0.020, 14, 0.08), l=(0.060, 0.018, 12, 0.08))
    f.face(p, down=40 * (1 - up) - 14 * up)
    x, z = 0.340 * (1 - up) + 0.180 * up, 0.105 * (1 - up) + 1.020 * up + 0.07 * math.sin(math.pi * up)
    apart = 0.085 * (1 - up) + (0.042 + 0.088 * fall) * up
    m = turning(down=16 * (1 - up) - 4 * up + 40 * fall)
    f.hold(p, 'R', (x + 0.06 * math.sin(math.pi * up), apart, z), m, pole=(-0.2, 1.0, -0.3))
    f.hold(p, 'L', (x + 0.06 * math.sin(math.pi * up), -apart, z), m, pole=(-0.2, 1.0, -0.3))


@act('sieve', moments=8, ms=700)
def sieve(f, p, t):
    """Bent over, the round sieve shaken from side to side in both hands."""
    s = math.sin(math.tau * t)
    f.hips(p, x=-0.055, z=f.p['root'][2] - 0.035, down=34)
    f.spine(p, down=22, right=2 * s)
    f.feet(p, r=(-0.040, 0.028, 14, 0.10), l=(0.055, 0.024, 12, 0.10))
    f.face(p, down=38)
    f.hand(p, 'R', (0.300, 0.105 + 0.030 * s, 0.430), pole=(-0.4, 1.0, 0.0))
    f.hand(p, 'L', (0.300, -0.105 + 0.030 * s, 0.430), pole=(-0.4, 1.0, 0.0))


@act('sweep', moments=10, ms=1500)
def sweep(f, p, t):
    """The short broom of stalks or twigs: bent low, the strokes go from side to side."""
    s = math.sin(math.tau * t)
    f.hips(p, x=-0.075, z=f.p['root'][2] - 0.055, down=52)
    f.spine(p, down=26, right=9 * s)
    f.feet(p, r=(-0.070, 0.018, 12, 0.08), l=(0.080, 0.016, 10, 0.08))
    f.face(p, down=42, right=5 * s)
    f.hold(p, 'R', (0.270, 0.050 + 0.110 * s, 0.215 + 0.012 * abs(s)), turning(down=48, right=16 * s), pole=(-0.4, 1.0, 0.0))
    f.hand(p, 'L', f.on(p, 'thighL', 0.040, -0.060, 0.360), pole=(-0.4, 1.0, 0.2))


@act('fork', moments=12, ms=2600)
def fork(f, p, t):
    """Straw and sheaves are lifted with the three-pronged wooden fork and thrown up on the stack."""
    up = ease(t, 0.16, 0.44) * (1 - ease(t, 0.56, 0.90))
    f.hips(p, x=-0.045 + 0.02 * up, z=f.p['root'][2] - 0.045 + 0.030 * up, down=28 - 26 * up, right=6 - 10 * up)
    f.spine(p, down=22 - 24 * up, right=6 - 10 * up)
    f.feet(p, r=(-0.080, 0.018, 18, 0.12), l=(0.080, 0.018, 8, 0.10))
    f.face(p, down=22 - 26 * up)
    a = 24 - 78 * up
    m = turning(down=a, right=-6)
    at = np.array([0.185 + 0.02 * up, 0.070, 0.470 + 0.170 * up])
    f.hold(p, 'R', at, m, pole=(-0.7, 0.9, -0.2))
    f.hold(p, 'L', at + m @ (0.185, 0, 0) + (0, -0.010, 0), m, pole=(-0.1, 1.0, -0.4))


@act('pour', moments=12, ms=3400)
def pour(f, p, t):
    """Bent over a bed of the garden, a jar or before the runners of a sledge: the pot is tipped with both hands until it is empty."""
    a = ease(t, 0.04, 0.26) * (1 - ease(t, 0.72, 0.96))
    f.hips(p, x=-0.030 - 0.035 * a, z=f.p['root'][2] - 0.018 - 0.030 * a, down=12 + 28 * a)
    f.spine(p, down=12 + 14 * a)
    f.feet(p, r=(-0.050, 0.018, 12, 0.08), l=(0.065, 0.014, 10, 0.08))
    f.face(p, down=26 + 8 * a)
    m = turning(down=64 * a)
    f.hold(p, 'R', (0.235 + 0.055 * a, 0.060, 0.520 - 0.120 * a), m, pole=(-0.6, 0.9, -0.1))
    f.hand(p, 'L', (0.225 + 0.030 * a, -0.055, 0.500 - 0.060 * a), pole=(-0.6, 0.9, -0.1))


@act('fill', moments=12, ms=3800)
def fill(f, p, t):
    """At the edge of the water: down on the heels, the mouth of the jar pushed under, held there while it drinks, and drawn up full."""
    a = ease(t, 0.04, 0.24) * (1 - ease(t, 0.62, 0.88))
    f.squat(p, x=-0.055, z=0.200 - 0.030 * a, down=24 + 10 * a, ahead=0.030)
    f.spine(p, down=22 + 14 * a)
    f.face(p, down=34)
    m = turning(down=20 + 60 * a)
    f.hold(p, 'R', (0.290 + 0.070 * a, 0.055, 0.215 - 0.170 * a), m, pole=(-0.4, 1.0, 0.0))
    f.hand(p, 'L', (0.270 + 0.070 * a, -0.055, 0.225 - 0.160 * a), pole=(-0.4, 1.0, 0.0))


@act('draw', moments=12, ms=2400)
def draw(f, p, t):
    """At a well: the rope comes up hand over hand."""
    s = math.cos(math.tau * t)
    f.hips(p, x=-0.040, z=f.p['root'][2] - 0.030, down=16 + 3 * math.sin(2 * math.tau * t))
    f.spine(p, down=18, right=5 * s)
    f.feet(p, r=(-0.060, 0.022, 14, 0.10), l=(0.060, 0.020, 12, 0.10))
    f.face(p, down=30)
    # each hand grips low, comes up along the rope, lets go and reaches down again beside it
    for side, late, q in (('R', 0.0, 1), ('L', 0.5, -1)):
        u = (t - late) % 1.0
        up = ease(u, 0.0, 0.56) if u < 0.56 else 1 - ease(u, 0.56, 1.0)
        off = 0.0 if u < 0.56 else 0.045 * math.sin(math.pi * (u - 0.56) / 0.44)
        f.hand(p, side, (0.255 + off, q * (0.012 + off), 0.380 + 0.290 * up), pole=(-0.5, 1.0, -0.3))


@act('shaduf', moments=12, ms=4200)
def shaduf(f, p, t):
    """m8: the dipping pole is drawn down with the weight of the body, and then the clay weight lifts the full skin by itself."""
    a = ease(t, 0.04, 0.36) * (1 - ease(t, 0.50, 0.86))
    f.hips(p, x=-0.050 * a, z=f.p['root'][2] - 0.010 - 0.075 * a, down=2 + 30 * a)
    f.spine(p, down=2 + 22 * a)
    f.feet(p, r=(-0.050, 0.018, 12, 0.10), l=(0.055, 0.016, 10, 0.10))
    f.face(p, down=8 + 26 * a)
    f.hand(p, 'R', (0.210 + 0.030 * a, 0.016, 0.840 - 0.470 * a), pole=(-0.3, 1.0, -0.6))
    f.hand(p, 'L', (0.215 + 0.030 * a, -0.016, 0.760 - 0.470 * a), pole=(-0.3, 1.0, -0.6))


@act('pick', moments=12, ms=3000)
def pick(f, p, t):
    """Grapes, figs and dates: one arm goes up into the leaves and lays what it finds into the basket on the other."""
    a = ease(t, 0.0, 0.26) * (1 - ease(t, 0.44, 0.72))
    f.hips(p, x=0.010 * a, z=f.p['root'][2] - 0.008, down=1 - 4 * a)
    f.spine(p, down=5 - 12 * a, over=-4 * a)
    f.feet(p, r=(-0.010, 0.006, 12, 0.04), l=(0.045, 0.012, 14, 0.12))
    f.face(p, down=14 - 34 * a)
    f.hand(p, 'L', f.on(p, 'waist', 0.140, -0.110, 0.620), pole=(-0.5, 0.9, -0.3))
    f.hand(p, 'R', (0.150 + 0.080 * a, 0.150 * a - 0.050 * (1 - a), 0.620 + 0.500 * a), pole=(-0.1, 1.0, -0.4))
