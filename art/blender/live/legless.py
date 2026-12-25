# SPDX-License-Identifier: GPL-3.0-or-later
"""Those without legs: the Egyptian cobra and the grey mullet that leaps out of the river.

Cobra (docs/research/life/animals-wild.md, "cobra"): to 1.8 m long, thick, brown above, some pale or spotted yellow, yellowish below, a broad dark
collar under the throat; the hood shows only when it rears, and there is no spectacle mark on it. Mullet (small-life.md, "mullet"): commonly half a
metre, a silver torpedo with thin dark lines along the side, blunt head, two short back fins, forked tail; it leaps clear of the water to the height of a metre.
"""
import math

import numpy as np

from .gaits import bump, ease, wave
from .kit import Rig, body

METRE = 1 / 4.6

# ---------------------------------------------------------------- the snake: a chain, stretched along x, the root in its middle

LONG = 1.60 * METRE
FORE = [0.400, 0.345, 0.290, 0.235, 0.165, 0.050, 0.0]                       # where the bones before the root begin, as shares of its length behind the snout; the last one is the snout itself
HIND = [0.455, 0.510, 0.565, 0.620, 0.675, 0.730, 0.790, 0.850, 0.920, 1.0]        # and behind it
GROUND = 0.020 * LONG                                               # half the thickness of its middle
MIDDLE = 0.428                                                      # the joint of the root


def at(s, y=0.0, z=0.0):
    """A point of the stretched body: `s` from the snout (0) to the tip of the tail (1), beside and above its middle line."""
    return np.array([(MIDDLE - s) * LONG, y * LONG, GROUND + z * LONG])


FRONT = ['n1', 'n2', 'n3', 'n4', 'nape', 'head']                          # from the root on
BACK = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9']
SNAKE = Rig('beasts', 'snake', [('root', None, at(MIDDLE))]
            + [(n, FRONT[k - 1] if k else 'root', at(FORE[k])) for k, n in enumerate(FRONT)]
            + [(n, BACK[k - 1] if k else 'root', at(HIND[k])) for k, n in enumerate(BACK)]
            + [('hoodR', 'nape', at(0.10)), ('hoodL', 'nape', at(0.10)), ('bib', 'nape', at(0.10))])
SNAKE.height = 2 * GROUND
WAVE = 0.44                                                         # one bend and its counter-bend, as a share of the length


def curve(s, bend, much):
    """Which way the body points (degrees to its right) at `s`, on a line that swings to and fro."""
    return much * math.sin(math.tau * (s / WAVE - bend))


def laid(p, way, lift=lambda s: 0.0):
    """Lays the chain so that at `s` it points `way(s)` degrees to its right and is tipped up by `lift(s)`."""
    p.level('root', right=way(MIDDLE), down=-lift(MIDDLE))
    for bone, a, b in zip(FRONT, FORE, FORE[1:]):
        p.level(bone, right=way((a + b) / 2), down=-lift((a + b) / 2))
    for bone, a, b in zip(BACK, HIND, HIND[1:]):
        p.level(bone, right=way((a + b) / 2), down=-lift((a + b) / 2))


HOOD = 0.043                                                        # half its breadth when spread, as a share of the length


def hood(p, much):
    """0: folded away against the neck; 1: spread."""
    for s, q in (('R', 1), ('L', -1)):
        p.move(y=-q * HOOD * LONG * (1 - much), bone='hood' + s)
    p.move(z=0.017 * LONG * (1 - much), bone='bib')


def path(much, n=400):
    """How far a body on that line gets by one bend, as a share of the bend."""
    return float(np.mean([math.cos(math.radians(much * math.sin(math.tau * k / n))) for k in range(n)]))


GLIDE = 50.0


@SNAKE.act('walk', moments=10, stride=WAVE * path(GLIDE) * LONG)
def glide(p, t):
    """Every part of it goes the way that the head has gone before."""
    laid(p, lambda s: curve(s, -t, GLIDE * (0.55 + 0.45 * min(1, s / 0.25))))
    # the middle keeps to that line too
    side = np.mean([math.sin(math.radians(curve(MIDDLE - u, -t, GLIDE))) for u in np.linspace(0, WAVE / 2, 12)])
    p.move(y=side * WAVE * LONG * 0.16)
    p.turn('head', down=-4)
    hood(p, 0)


SNAKE.acts['run'] = SNAKE.acts['walk']
SNAKE.acts['swim'] = SNAKE.acts['walk']


@SNAKE.act('stand', moments=8, ms=5200)
def stand(p, t):
    """Stretched out in loose bends, the head a finger's breadth above the ground, feeling to both sides."""
    laid(p, lambda s: curve(s, 0.1, 58 * min(1, 0.25 + s * 1.4)), lambda s: 7 if 0.05 < s < 0.16 else 0)
    p.level('head', right=26 * math.sin(math.tau * t) + 5 * wave(t, 0, 3), down=-2)
    hood(p, 0)


def round_and_round(s):
    """Coiled: from the head, which lies on top across the middle, outwards."""
    return -150 - 360 * 2.5 * max(0.0, s - 0.190)


@SNAKE.act('lie', moments=5, ms=6000)
def lie(p, t):
    laid(p, round_and_round)
    p.move(z=0.0006 * wave(t) * LONG)
    for bone in ('n3', 'n4', 'nape'):
        p.move(z=0.012 * LONG, bone=bone)
    p.turn('head', right=12 * math.sin(math.tau * t))
    hood(p, 0)


SNAKE.acts['sleep'] = SNAKE.acts['lie']


def reared(p, high, sway=0.0, wide=1.0):
    """The front third stands up, the hood spread, the head level above it; the rest lies in bends behind and holds it."""
    laid(p, lambda s: sway if s < 0.40 else curve(s, 0.40 / WAVE, 62), lambda s: high * 88 * ease(0.40 - s, 0.02, 0.14))
    p.level('head', down=8 * high, right=sway * 1.5)
    hood(p, wide * high)


@SNAKE.act('alert', moments=8, ms=3000)
def alert(p, t):
    """Upright and swaying before whoever has come too near."""
    reared(p, 1.0, sway=7 * math.sin(math.tau * t), wide=1.0 - 0.06 * wave(t, 0, 2))


@SNAKE.act('pounce', moments=12, ms=760, once=True)
def strike(p, t):
    """Up, forward and down upon a toad, and back."""
    up = ease(t, 0.0, 0.22) * (1 - ease(t, 0.34, 0.52))
    out = ease(t, 0.30, 0.50) * (1 - ease(t, 0.72, 1.0))
    laid(p, lambda s: curve(s, 0.1, 58 * min(1, 0.25 + s * 1.4) * (1 - 0.85 * out * (s < 0.5))), lambda s: 52 * up * ease(0.36 - s, 0.0, 0.1) + 7 * (1 - out) * (0.05 < s < 0.16))
    p.move(x=0.07 * LONG * out)
    p.level('head', down=-2 + 14 * out)
    hood(p, 0.6 * up)


def held(s):
    """On which two bones a ring of the skin hangs, and how much on the first: from the middle of one to the middle of the next it goes over slowly, so that
    the chain bends like a rope and not like a rule."""
    ends = [*FORE[::-1], *HIND]
    order = [*FRONT[::-1], 'root', *BACK]
    middle = [(a + b) / 2 for a, b in zip(ends, ends[1:])]
    k = next((i for i, m in enumerate(middle) if s <= m), len(middle))
    if k in (0, len(middle)):
        return order[min(k, len(middle) - 1)]
    return (order[k], order[k - 1], (s - middle[k - 1]) / (middle[k] - middle[k - 1]))


@body(SNAKE, 'cobra', near=420, far=130)
def cobra(b):
    # thickness along the body: snout, head, neck, then slowly to the middle and out to a thin tail
    s = [0.000, 0.012, 0.030, 0.050, 0.075, 0.105, 0.140, 0.165, 0.198, 0.230, 0.270, 0.310, 0.355, 0.400, 0.445, 0.490, 0.530, 0.565, 0.600, 0.635, 0.670, 0.705, 0.740, 0.775, 0.810, 0.845, 0.880, 0.925, 1.000]
    r = [0.0055, 0.0115, 0.0145, 0.0110, 0.0115, 0.0130, 0.0145, 0.0155, 0.0165, 0.0175, 0.0185, 0.0190, 0.0195, 0.0200, 0.0200, 0.0198, 0.0195, 0.0190, 0.0180, 0.0170, 0.0160, 0.0148, 0.0135, 0.0120, 0.0105, 0.0090, 0.0075, 0.0052, 0.0]
    b.tube([held(x) for x in s], [at(x, z=q - 0.020) for x, q in zip(s, r)], [q * LONG for q in r], part=0, sides=6, flat=((0, 0, 1), 0.86), closed=True)
    # the hood in strips from the middle outwards, each drawn in by its own breadth when it folds: brown behind, yellowish with the broad dark collar in front
    edge = [(0.048, 0.013), (0.059, 0.025), (0.072, 0.034), (0.100, 0.043), (0.130, 0.039), (0.148, 0.028), (0.164, 0.015)]
    for (s0, w0), (s1, w1), front in zip(edge, edge[1:], (1, 1, 2, 2, 1, 1)):
        bone = ('hoodR', 'nape', (w0 + w1) / 2 / HOOD)
        for z, part in ((0.004, 0), (-0.017, front)):
            b.sheet(['nape' if part == 0 else 'bib', bone], [[at(s0, z=z), at(s1, z=z)], [at(s0, y=w0, z=z * 0.4), at(s1, y=w1, z=z * 0.4)]], part=part, both=True)
    # eyes
    b.tube('head', [at(0.020, y=0.009, z=-0.002), at(0.027, y=0.0125, z=-0.001)], [0.0035 * LONG, 0.0], part=2, sides=3, both=True, far=False)


# ---------------------------------------------------------------- the fish

FISH_LONG = 0.50 * METRE


def spot(x, y=0.0, z=0.0):
    """Shares of its length: x from the middle to the snout, z from its middle line up."""
    return np.array([x, y, z + 0.115]) * FISH_LONG


FISH = Rig('beasts', 'fish', [('root', None, spot(0.10)), ('mid', 'root', spot(-0.10)), ('back', 'mid', spot(-0.26)), ('fin', 'back', spot(-0.38)), ('sideR', 'root', spot(0.20, 0.085, -0.02)), ('sideL', 'root', spot(0.20, -0.085, -0.02))])
FISH.height = 0.23 * FISH_LONG


def swing(p, t, much, lead=0.0):
    """The tail beats: each part a little after the one before it."""
    for k, bone in enumerate(('root', 'mid', 'back', 'fin')):
        p.turn(bone, right=much * (-0.22, 0.55, 0.9, 1.1)[k] * math.sin(math.tau * (t - 0.13 * k)) + lead * (0.0, 1.0, 1.0, 0.8)[k])


@FISH.act('swim', moments=8, stride=0.62 * FISH_LONG)
def swim(p, t):
    swing(p, t, 15)


FISH.acts['walk'] = FISH.acts['swim']


@FISH.act('stand', moments=6, ms=2600)
def hang(p, t):
    """Nearly still in the water, fanning with the fins."""
    swing(p, t, 5)
    for s, q in (('R', 1), ('L', -1)):
        p.turn('side' + s, right=q * 22 * wave(t))


@FISH.act('leap', moments=12, ms=900, once=True)
def leap(p, t):
    """Out of the water with a stroke of the tail, bent like a bow at the top, straight again as it goes in."""
    swing(p, t * 1.5, 26 * (1 - ease(t, 0.15, 0.5)) + 5)
    bow = bump(t, 0.5, 0.4)
    p.turn('mid', right=16 * bow).turn('back', right=20 * bow).turn('fin', right=14 * bow)
    for s, q in (('R', 1), ('L', -1)):
        p.turn('side' + s, right=q * 40 * bow)


@body(FISH, 'mullet', near=230, far=70)
def mullet(b):
    ring = [(0.500, 0.020), (0.465, 0.052), (0.400, 0.080), (0.290, 0.102), (0.140, 0.112), (-0.020, 0.106), (-0.160, 0.086), (-0.280, 0.056), (-0.370, 0.034), (-0.410, 0.030)]
    hang_on = ['root', 'root', 'root', 'root', 'root', ('root', 'mid', 0.4), ('mid', 'back', 0.6), ('back', 'mid', 0.75), ('fin', 'back', 0.5), 'fin']
    b.tube(hang_on, [spot(x) for x, _ in ring], [r * FISH_LONG for _, r in ring], part=0, sides=6, flat=((0, 1, 0), 0.72), tip=False, closed=True)
    # the dark back
    top = [(x, r) for x, r in ring if x < 0.48]
    b.tube(hang_on[1:], [spot(x, z=r * 0.36) for x, r in top], [r * 0.80 * FISH_LONG for _, r in top], part=1, sides=5, flat=((0, 1, 0), 0.76), tip=False)
    # the forked tail, two short fins on the back, one below, and the pair at its sides
    b.sheet(['fin', 'fin'], [[spot(-0.385, z=0.026), spot(-0.385), spot(-0.385, z=-0.026)], [spot(-0.560, z=0.130), spot(-0.455), spot(-0.560, z=-0.120)]], part=2)
    b.sheet(['root', 'root'], [[spot(0.120, z=0.105), spot(0.010, z=0.100)], [spot(0.060, z=0.190), spot(0.000, z=0.115)]], part=2)
    b.sheet(['mid', 'mid'], [[spot(-0.150, z=0.080), spot(-0.260, z=0.055)], [spot(-0.200, z=0.150), spot(-0.280, z=0.080)]], part=2, far=False)
    b.sheet(['mid', 'mid'], [[spot(-0.130, z=-0.085), spot(-0.240, z=-0.060)], [spot(-0.190, z=-0.150), spot(-0.260, z=-0.080)]], part=2, far=False)
    b.sheet(['sideR', 'sideR'], [[spot(0.215, 0.072, 0.010), spot(0.200, 0.072, -0.030)], [spot(0.090, 0.120, 0.020), spot(0.085, 0.115, -0.035)]], part=2, both=True, far=False)
    b.tube('root', [spot(0.415, 0.050, 0.020), spot(0.420, 0.062, 0.021)], [0.015 * FISH_LONG, 0.0], part=3, sides=4, both=True, far=False)


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # above, below, collar
    'cobra': [dict(name='brown', colours=['#5d4732', '#b99c66', '#2b2119', '#2b2119'], pied=0, common=0.6, missions=ALWAYS),
              dict(name='pale', colours=['#8a7048', '#cdb380', '#3b2c1e', '#2b2119'], pied=0, common=0.2, missions=ALWAYS),
              dict(name='spotted yellow', colours=['#66502f', '#c3a566', '#2f2419', '#2b2119'], pied=0.35, common=0.2, missions=ALWAYS)],
    # sides, back, fins, eye
    'mullet': [dict(name='silver', colours=['#b9bdb6', '#57605a', '#868a80', '#23221e'], pied=0, common=1.0, missions=ALWAYS)],
}
