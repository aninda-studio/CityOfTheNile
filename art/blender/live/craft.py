# SPDX-License-Identifier: GPL-3.0-or-later
"""Work with stone, brick, wood, clay and metal, and with the pen. Postures and tools: docs/research/visual/people-animals.md, part 2 ("bricks",
"haul", "scribeWork"); the steps of each craft: docs/research/life/work-steps.md.
"""
import math

import numpy as np

from .folk import act
from .gaits import bump, ease
from .pose import turning


# ---------------------------------------------------------------- lifting and moving

@act('lift', moments=12, ms=3400)
def lift(f, p, t):
    """Down to a block or a basket with bent knees, the hands under it, and up with a straight back."""
    a = ease(t, 0.02, 0.28) * (1 - ease(t, 0.44, 0.76))
    f.hips(p, x=-0.030 - 0.055 * a, z=f.p['root'][2] - 0.012 - 0.230 * a, down=4 + 30 * a)
    f.spine(p, down=6 + 20 * a)
    f.feet(p, r=(-0.020, 0.034, 18, 0.22), l=(0.035, 0.034, 18, 0.22))
    f.face(p, down=16 + 18 * a)
    f.both(p, (0.215 + 0.050 * a, 0.0, 0.545 - 0.440 * a), apart=0.092, pole=(-0.6, 0.9, 0.0))


LEVER = 1.02                                                      # from the right hand to its far end, as a share of the height


@act('lever', moments=12, ms=2800)
def lever(f, p, t):
    """The end of a long wooden lever is pressed down with the weight of the body, held, and let up. Its other end stays where it is, on the
    ground a man's length ahead."""
    a = ease(t, 0.06, 0.40) * (1 - ease(t, 0.60, 0.92))
    f.hips(p, x=-0.030 + 0.025 * a, z=f.p['root'][2] - 0.012 - 0.085 * a, down=8 + 18 * a)
    f.spine(p, down=8 + 20 * a)
    f.feet(p, r=(-0.095, 0.014, 16, 0.12), l=(0.060, 0.014, 8, 0.14))
    f.face(p, down=14 + 14 * a)
    z = 0.700 - 0.310 * a
    slope = math.asin((z - 0.045) / LEVER)
    m = turning(down=math.degrees(slope))
    f.hold(p, 'R', (0.205, 0.0, z), m, pole=(-0.6, 1.0, 0.3))
    f.hold(p, 'L', (0.205 + 0.100 * math.cos(slope), 0.0, z - 0.100 * math.sin(slope)), m, pole=(-0.4, 1.0, 0.3))


@act('heave', moments=12, ms=2600)
def heave(f, p, t):
    """The shoulder against a block or a boat, the feet far behind: pushed in jerks."""
    a = 0.5 - 0.5 * math.cos(math.tau * t)
    f.hips(p, x=-0.075 + 0.030 * a, z=f.p['root'][2] - 0.085, down=36 + 3 * a)
    f.spine(p, down=10)
    f.feet(p, r=(-0.300, 0.004, 8, 0.0), l=(-0.035 + 0.004, 0.010, 8, 0.10))
    f.face(p, down=20)
    f.hand(p, 'R', (0.285 + 0.020 * a, 0.095, 0.600), pole=(-0.3, 1.0, -0.5))
    f.hand(p, 'L', (0.285 + 0.020 * a, -0.095, 0.600), pole=(-0.3, 1.0, -0.5))


# ---------------------------------------------------------------- stone and wood

@act('chisel', moments=10, ms=1150)
def chisel(f, p, t):
    """On one knee before the stone: the left hand sets the chisel, the mallet falls on it."""
    up = ease(t, 0.0, 0.46) * (1 - ease(t, 0.54, 0.72))
    f.half(p, z=0.200, down=8)
    f.spine(p, down=17 - 3 * up, right=-3 + 7 * up)
    f.face(p, down=20, right=-3)
    f.hold(p, 'L', (0.305, -0.010, 0.330), turning(down=28), pole=(-0.3, 1.0, -0.3))
    f.hold(p, 'R', (0.265 - 0.080 * up, 0.085 + 0.035 * up, 0.420 + 0.170 * up), turning(down=-32 - 58 * up, right=-16 + 14 * up), pole=(-0.6, 1.0, -0.2))


@act('hammer', moments=10, ms=1500)
def hammer(f, p, t):
    """Granite: down on the heels, a ball of hard stone lifted in both hands and let fall straight down between the feet."""
    up = ease(t, 0.0, 0.48) * (1 - ease(t, 0.54, 0.70))
    f.squat(p, x=-0.055, z=0.178 + 0.010 * up, down=24 - 8 * up, wide=0.045)
    f.spine(p, down=30 - 16 * up)
    f.face(p, down=38 - 10 * up)
    f.both(p, (0.300 - 0.020 * up, 0.0, 0.100 + 0.330 * up), apart=0.034, pole=(-0.4, 1.0, 0.0))


@act('beat', moments=10, ms=900)
def beat(f, p, t):
    """On the heels at a low block: one hand lies on the sheet of metal, the other swings a round stone up over the head and down on it."""
    up = ease(t, 0.0, 0.46) * (1 - ease(t, 0.52, 0.70))
    f.squat(p, x=-0.050, z=0.176, down=22 - 6 * up, wide=0.030)
    f.spine(p, down=26 - 12 * up, right=9 * up)
    f.face(p, down=34)
    f.hand(p, 'L', (0.300, -0.060, 0.150), pole=(-0.3, 1.0, 0.0))
    f.hand(p, 'R', (0.300 - 0.110 * up, 0.030 + 0.080 * up, 0.185 + 0.560 * up), pole=(-0.4, 1.0, -0.2))


@act('polish', moments=10, ms=1300)
def polish(f, p, t):
    """On the knees, a rubbing stone under both hands, to and fro over wet sand."""
    s = math.sin(math.tau * t)
    f.kneel(p, x=0.012 * s, z=0.236 + 0.012 * s, down=22 + 3 * s)
    f.spine(p, down=22 + 3 * s)
    f.face(p, down=36)
    f.hand(p, 'R', (0.355 + 0.075 * s, 0.026, 0.205), pole=(-0.4, 1.0, 0.2))
    f.hand(p, 'L', (0.340 + 0.075 * s, -0.026, 0.212), pole=(-0.4, 1.0, 0.2))


@act('saw', moments=10, ms=1400)
def saw(f, p, t):
    """The timber is tied upright to a post; the saw is drawn down towards the body and lifted again."""
    s = math.sin(math.tau * t)
    f.hips(p, x=-0.030, z=f.p['root'][2] - 0.022, down=12 - 4 * s)
    f.spine(p, down=14 - 5 * s)
    f.feet(p, r=(-0.080, 0.014, 14, 0.08), l=(0.070, 0.012, 8, 0.08))
    f.face(p, down=18)
    m = turning(down=-24)
    at = np.array([0.235 + 0.050 * s, 0.018, 0.560 + 0.110 * s])
    f.hold(p, 'R', at, m, pole=(-0.7, 0.9, -0.2))
    f.hand(p, 'L', at + (0.012, -0.036, -0.026), pole=(-0.7, 0.9, -0.2))


@act('adze', moments=10, ms=1200)
def adze(f, p, t):
    """Standing over the plank: short strokes of the adze down and towards the feet."""
    up = ease(t, 0.0, 0.46) * (1 - ease(t, 0.52, 0.70))
    f.hips(p, x=-0.060, z=f.p['root'][2] - 0.040, down=34 - 5 * up)
    f.spine(p, down=24 - 6 * up)
    f.feet(p, r=(-0.060, 0.030, 16, 0.12), l=(0.060, 0.030, 14, 0.12))
    f.face(p, down=38)
    f.hold(p, 'R', (0.270 - 0.020 * up, 0.050, 0.330 + 0.200 * up), turning(down=22 - 70 * up), pole=(-0.6, 1.0, 0.0))
    f.hand(p, 'L', f.on(p, 'thighL', 0.075, -0.030, 0.330), pole=(-0.4, 1.0, 0.0))


@act('chop', moments=10, ms=1500)
def chop(f, p, t):
    """The axe swung against a trunk from the side, both hands on the haft."""
    up = ease(t, 0.0, 0.50) * (1 - ease(t, 0.56, 0.72))
    f.hips(p, x=-0.020, z=f.p['root'][2] - 0.022, down=10 - 6 * up, right=-8 + 30 * up)
    f.spine(p, down=13 - 8 * up, right=-6 + 26 * up)
    f.feet(p, r=(-0.050, 0.034, 20, 0.12), l=(0.070, 0.026, 6, 0.10))
    f.face(p, down=12, right=2)
    m = turning(down=2 - 52 * up, right=-8 + 74 * up)
    at = np.array([0.255 - 0.075 * up, 0.010 + 0.140 * up, 0.505 + 0.245 * up])
    f.hold(p, 'R', at, m, pole=(-0.5, 1.0, -0.4))
    f.hold(p, 'L', at - m @ (0.085, 0, 0), m, pole=(-0.4, 1.0, -0.5))


# ---------------------------------------------------------------- brick and clay

@act('mould', moments=12, ms=3600)
def mould(f, p, t):
    """Bent double from the hips, the legs almost straight: mud is pressed into the frame, smoothed, and the frame lifted off and set down beside."""
    press = bump(t, 0.12, 0.08) + bump(t, 0.28, 0.08)
    off = ease(t, 0.52, 0.66) * (1 - ease(t, 0.80, 0.98))
    f.hips(p, x=-0.120, z=f.p['root'][2] - 0.095, down=76 - 5 * off)
    f.spine(p, down=30 - 6 * off, right=8 * off)
    f.feet(p, r=(-0.030, 0.040, 14, 0.04), l=(0.045, 0.040, 14, 0.04))
    f.face(p, down=62)
    y = 0.090 * math.sin(math.pi * off / 2) * off
    z = 0.055 - 0.014 * press + 0.085 * math.sin(math.pi * off)
    f.hold(p, 'R', (0.270, 0.040 + y, z), turning(down=8, right=0), pole=(-0.2, 1.0, 0.3))
    f.hand(p, 'L', (0.270, -0.040 + y, z), pole=(-0.2, 1.0, 0.3))


@act('tread', moments=12, ms=1500)
def tread(f, p, t):
    """Mud, dough or grapes under the feet: knee after knee, the hands on the thighs."""
    k = math.sin(math.tau * t)
    f.hips(p, y=-0.022 * k, x=-0.02, z=f.p['root'][2] - 0.030, down=10, over=-2 * k)
    f.spine(p, down=14, over=2 * k)
    for side, up in (('R', max(0.0, k)), ('L', max(0.0, -k))):
        if up > 0.02:
            q = 1 if side == 'R' else -1
            f.ankle(p, side, f.ground(side) + (0.035 * up, 0.0, 0.125 * up), (1, 0.15 * q, 0.1), down=24 * up)
        else:
            f.foot(p, side, out=10, knee=0.12)
    for side, q in (('R', 1), ('L', -1)):
        f.hand(p, side, f.on(p, 'thigh' + side, 0.062, q * 0.062, 0.400), pole=(-0.7, 1.0, 0.0))
    f.face(p, down=26)


@act('lay', moments=12, ms=3000)
def lay(f, p, t):
    """On the wall or the floor, down on the heels: a brick is set with both hands, pressed home and tapped."""
    a = ease(t, 0.0, 0.22) * (1 - ease(t, 0.66, 0.94))
    tap = bump(t, 0.40, 0.06) + bump(t, 0.52, 0.06)
    f.squat(p, x=-0.045, z=0.186, down=22 + 6 * a, wide=0.034)
    f.spine(p, down=24 + 10 * a, right=10 * (1 - a))
    f.face(p, down=34)
    y = 0.150 * (1 - a)
    f.hand(p, 'R', (0.300 + 0.040 * a, 0.062 + y, 0.120 - 0.055 * a + 0.05 * math.sin(math.pi * a) - 0.012 * tap), pole=(-0.3, 1.0, 0.1))
    f.hand(p, 'L', (0.300 + 0.040 * a, -0.062 + y, 0.120 - 0.055 * a + 0.05 * math.sin(math.pi * a)), pole=(-0.3, 1.0, 0.1))


@act('turn', moments=8, ms=1300)
def turn(f, p, t):
    """The potter on his heels at the low wheel: the left hand turns it, the right draws up the wall of the pot."""
    s, c = math.sin(math.tau * t), math.cos(math.tau * t)
    f.squat(p, x=-0.060, z=0.176, down=22, wide=0.050, knee=0.60, ahead=0.060)
    f.spine(p, down=26)
    f.face(p, down=30)
    f.hand(p, 'R', (0.290, 0.030, 0.245 + 0.020 * s), pole=(-0.3, 1.0, -0.2))
    f.hand(p, 'L', (0.290 + 0.036 * c, -0.040 + 0.036 * s, 0.165), pole=(-0.3, 1.0, -0.2))


@act('blow', moments=8, ms=3000)
def blow(f, p, t):
    """On the heels before the fire, a long reed at the lips: the cheeks fill, the breath goes into the coals."""
    a = 0.5 - 0.5 * math.cos(math.tau * t)
    f.squat(p, x=-0.060, z=0.170, down=20 + 4 * a)
    f.spine(p, down=22 + 5 * a)
    f.face(p, down=22)
    mouth = p.at('head', (f.p['head'] + (0.070, 0.0, 0.014)) * f.h) / f.h
    m = turning(down=38)
    f.hold(p, 'R', mouth + m @ (0.115, 0, 0), m, pole=(-0.3, 1.0, -0.4))
    f.hold(p, 'L', mouth + m @ (0.230, 0, 0), m, pole=(-0.3, 1.0, -0.4))


@act('mend', moments=10, ms=2000)
def mend(f, p, t):
    """Small work of the hands before the body, seated on the ground: netting, twisting cord, stringing beads, sewing sandals, plucking a bird."""
    s = math.sin(math.tau * t)
    k = bump(t, 0.30, 0.22)
    f.crossed(p)
    f.spine(p, down=26 + s)
    f.face(p, down=32)
    f.hand(p, 'L', (0.205, -0.035, 0.225), pole=(-0.3, 1.0, -0.3))
    f.hand(p, 'R', (0.215 - 0.02 * k, 0.030 + 0.115 * k, 0.235 + 0.075 * k), pole=(-0.3, 1.0, -0.3))


# ---------------------------------------------------------------- the pen

@act('write', moments=10, ms=3200)
def write(f, p, t):
    """Cross-legged, the kilt stretched tight as a table, the sheet unrolled on it: the right hand writes from right to left, dips and goes on."""
    dip = bump(t, 0.86, 0.10)
    s = math.sin(5 * math.tau * t)
    f.crossed(p)
    f.spine(p, down=24)
    f.face(p, down=30)
    f.hand(p, 'L', (0.225, -0.085, 0.165), pole=(-0.3, 1.0, -0.3))
    f.hand(p, 'R', (0.235 + 0.004 * s - 0.02 * dip, 0.035 - 0.050 * t * (1 - dip) + 0.10 * dip, 0.188 + 0.05 * dip), pole=(-0.3, 1.0, -0.3))


@act('write-up', moments=10, ms=3200)
def write_up(f, p, t):
    """Standing, the sheet or the board on the left palm, the head bent over it."""
    dip = bump(t, 0.86, 0.10)
    s = math.sin(5 * math.tau * t)
    f.hips(p, y=0.008, z=f.p['root'][2] - 0.008, down=1, over=-2)
    f.spine(p, down=12, over=2)
    f.feet(p, r=(-0.005, 0.002, 10, 0.04), l=(0.050, 0.012, 16, 0.14))
    f.face(p, down=26, right=-4)
    f.hand(p, 'L', (0.205, -0.030, 0.690), pole=(-0.4, 0.9, -0.8))
    f.hand(p, 'R', (0.205 + 0.004 * s, 0.030 - 0.040 * t * (1 - dip) + 0.05 * dip, 0.725 + 0.02 * dip), pole=(-0.4, 1.0, -0.7))


@act('count', moments=12, ms=3600)
def count(f, p, t):
    """The arm out over what lies there, a nod for every one."""
    k = bump(t, 0.20, 0.07) + bump(t, 0.36, 0.07) + bump(t, 0.52, 0.07) + bump(t, 0.68, 0.07)
    a = ease(t, 0.02, 0.14) * (1 - ease(t, 0.76, 0.94))
    f.hips(p, y=0.008, z=f.p['root'][2] - 0.008, down=2, over=-2)
    f.spine(p, down=6, right=-8 + 16 * t if t < 0.76 else 4 - 50 * (t - 0.76), over=2)
    f.feet(p, r=(-0.005, 0.002, 10, 0.04), l=(0.050, 0.012, 16, 0.14))
    f.arm(p, 'R', fwd=4 + 52 * a - 9 * k * a, out=9, bend=18 + 14 * a)
    f.arm(p, 'L', fwd=6, out=9, bend=30)
    f.face(p, down=12 + 5 * k * a)
