# SPDX-License-Identifier: GPL-3.0-or-later
"""Gazelle, hartebeest and oryx of the desert edge, on one slim skeleton of the dorcas gazelle, 0.55 m at the shoulder; the lives draw the others
larger. The kept ones of the great yards wear a broad collar of rope. (docs/research/life/animals-wild.md and docs/research/life/animals-kept.md,
"oryx, ibex, gazelle".) The ibex and the Barbary sheep stand on the skeleton of the goat.
"""
import copy

import numpy as np

from . import gaits
from .flock import SMALL
from .four import Four
from .kit import body

SLIM = Four('antelope', 0.57, joints=dict(
    hip=(-0.44, 0.80), stifle=(-0.31, 0.60), hock=(-0.57, 0.41), heel=(-0.53, 0.080), toeB=(-0.475, 0.0),
    shoulder=(0.48, 0.70), elbow=(0.365, 0.575), wrist=(0.385, 0.325), ankle=(0.375, 0.080), toeF=(0.425, 0.0),
    croup=(-0.47, 0.990), waist=(-0.05, 0.86), neck=(0.43, 0.86), nape=(0.60, 1.14), poll=(0.70, 1.40), chin=(0.74, 1.29), nose=(1.02, 1.215),
    tail=[(-0.595, 0.895), (-0.665, 0.79), (-0.68, 0.66), (-0.675, 0.52)]),
    wide=dict(hip=0.095, hind=0.09, shoulder=0.09, fore=0.075, ear=0.055),
    ways=dict(walk=1.25, trot=2.1, run=4.2, roll=0.65, gallop=gaits.ROTARY, lift=0.12, high=0.26, nod=4.0, sway=1.5, bounce=0.085, wrist=66, up=10.0, walking=9.0, lie=0.50, lean=5.0,
              graze=34, drink=34, crane=0.975, tail=9.0, ear=1.1, call=-14.0, gape=12.0))
SLIM.module = __name__
SLIM.acts('stand alert walk trot run forage graze browse drink lie chew sleep shake scratch call down up swim')


def slim(b, f, **flesh):
    b.layers[0].update(cell=0.0026, soft=0.010)
    f.flesh(b, **(dict(chest=0.176, belly=0.172, rump=0.136, narrow=0.62, sag=0.0, back=0.0, neck=(0.090, 0.062), thin=0.62, skull=0.072, muzzle=0.040, thigh=0.106, arm=0.062,
                       bone=0.022, foot=0.028, hooves=2, jaw=0.030, wither=0.045, brow=0.82, hooks=0.0) | flesh))


def horns(b, f, line, r, part=2, sides=5, share=0.85):
    n = len(line)
    b.tube('head', [f.at('poll', x=x, y=y, z=z) for x, y, z in line], [r * f.h * (1 - share * (k / (n - 1)) ** 1.3) for k in range(n)], part=part, sides=sides, both=True)


def pale_belly(b, h, up=0.665, part=1):
    b.paint(part, lambda p: (p[:, 2] < up * h) & (p[:, 0] < 0.40 * h) & (p[:, 0] > -0.36 * h) & (p[:, 2] > 0.50 * h) & (np.abs(p[:, 1]) < 0.12 * h))


def rump_patch(b, h, part=1):
    b.paint(part, lambda p: (p[:, 0] < -0.585 * h) & (p[:, 2] > 0.60 * h))


@body(SLIM.rig, 'gazelle', near=660, far=170)
def gazelle(b):
    """Reddish brown, white below, a dark stripe along the side, ringed horns that bend back and up again."""
    f, h = SLIM, SLIM.h
    slim(b, f)
    f.ears(b, [(-0.015, 0.045, -0.005), (-0.040, 0.095, 0.030), (-0.045, 0.140, 0.075), (-0.035, 0.170, 0.130)], [0.022, 0.046, 0.040, 0.0], thick=0.45)
    horns(b, f, [(0.030, 0.030, 0.040), (0.010, 0.050, 0.140), (-0.060, 0.085, 0.260), (-0.095, 0.095, 0.370), (-0.060, 0.080, 0.450)], 0.024)
    b.tube('tail1', [f.at((-0.545, 0.900)), f.at((-0.640, 0.845)), f.at((-0.665, 0.73))], [0.020 * h, 0.026 * h, 0.0], part=3, sides=4, wind=[0, 0.2, 0.5])
    pale_belly(b, h)
    rump_patch(b, h)
    b.paint(3, lambda p: (p[:, 2] >= 0.665 * h) & (p[:, 2] < 0.715 * h) & (p[:, 0] < 0.33 * h) & (p[:, 0] > -0.30 * h) & (np.abs(p[:, 1]) > 0.05 * h))


@body(SLIM.rig, 'hartebeest', near=700, far=180)
def hartebeest(b):
    """High at the shoulder, the back falling away to a low rump; a very long narrow face, horns bent twice."""
    f, h = copy.copy(SLIM), SLIM.h
    f.j = SLIM.j | dict(croup=(-0.45, 0.885), hip=(-0.44, 0.755))
    slim(b, f, chest=0.210, belly=0.170, rump=0.124, back=-0.005, neck=(0.122, 0.072), skull=0.070, muzzle=0.042, wither=0.075, brow=0.74, bone=0.022, foot=0.029)
    b.cone('chest', f.at((0.36, 1.005)), f.at((-0.02, 0.905)), 0.070 * h, 0.050 * h, soft=0.06 * h)
    # the long face
    b.cone('head', f.at('nose', x=-0.06, z=0.025), f.at('nose', x=0.070, z=-0.090), 0.043 * h, 0.040 * h, flat=0.86, fine=2)
    f.ears(b, [(-0.010, 0.050, 0.010), (-0.035, 0.105, 0.045), (-0.040, 0.150, 0.080), (-0.030, 0.185, 0.125)], [0.020, 0.036, 0.028, 0.0], thick=0.45)
    horns(b, f, [(0.010, 0.025, 0.050), (-0.005, 0.060, 0.130), (0.060, 0.115, 0.190), (0.075, 0.125, 0.250), (-0.030, 0.110, 0.315), (-0.140, 0.100, 0.330)], 0.034, share=0.7)
    f.rope(b, (0.018, 0.012), tuft=(0.24, 0.030), tuft_part=3)


@body(SLIM.rig, 'oryx', near=700, far=180)
def oryx(b):
    """Whitish, neck and breast rusty red, horns as long as a man's arm curving back like a sickle."""
    f, h = SLIM, SLIM.h
    slim(b, f, chest=0.206, belly=0.208, rump=0.160, neck=(0.138, 0.086), skull=0.084, muzzle=0.050, thigh=0.120, arm=0.074, bone=0.026, foot=0.034, wither=0.06)
    f.ears(b, [(-0.010, 0.050, 0.000), (-0.035, 0.100, 0.020), (-0.040, 0.145, 0.045), (-0.030, 0.170, 0.080)], [0.022, 0.040, 0.034, 0.0], thick=0.45)
    horns(b, f, [(0.005, 0.026, 0.035), (-0.080, 0.042, 0.250), (-0.240, 0.066, 0.460), (-0.440, 0.092, 0.590), (-0.640, 0.112, 0.640)], 0.022, share=0.8)
    f.rope(b, (0.020, 0.014), tuft=(0.26, 0.036), tuft_part=3)
    b.paint(1, lambda p: (p[:, 0] > 0.40 * h) & (p[:, 2] > 0.56 * h) & (p[:, 2] < 1.30 * h) & (p[:, 0] + 0.4 * p[:, 2] < 1.13 * h))


# ---- on the goat's skeleton

@body(SMALL.rig, 'ibex', near=700, far=190)
def ibex(b):
    """The buck: a long beard, knobbed horns that sweep back in a great bow, dark lines on the legs."""
    from .flock import _tail_up, goat_like
    f, h = SMALL, SMALL.h
    b.layers[0]['cell'] = 0.0028
    goat_like(b, f, chest=0.206, belly=0.206, rump=0.156, neck=(0.130, 0.084), skull=0.084, muzzle=0.050, thigh=0.114, arm=0.078, bone=0.027, foot=0.034)
    f.ears(b, [(-0.015, 0.045, -0.010), (-0.035, 0.100, -0.010), (-0.030, 0.150, -0.025), (-0.010, 0.180, -0.050)], [0.018, 0.034, 0.028, 0.0], thick=0.4)
    line = [(0.020, 0.030, 0.030), (0.000, 0.048, 0.170), (-0.090, 0.075, 0.330), (-0.260, 0.108, 0.430), (-0.450, 0.135, 0.420), (-0.590, 0.150, 0.310)]
    b.tube('head', [f.at('poll', x=x, y=y, z=z) for x, y, z in line], [k * h for k in (0.044, 0.041, 0.036, 0.030, 0.021, 0.0)], part=2, sides=5, both=True)
    for k in (1, 2, 3):                                          # a few of the knobs
        x, y, z = line[k]
        b.tube('head', [f.at('poll', x=x + 0.012, y=y, z=z - 0.02), f.at('poll', x=x + 0.030, y=y, z=z + 0.035)], [0.046 * h * (1 - 0.12 * k), 0.0], part=2, sides=4, both=True, far=False)
    _tail_up(b, f, 0.17, 0.038)
    a = f.at('chin', x=0.060, z=-0.045)
    b.tube('jaw', [a, a + np.array([0.004, 0, -0.080]) * h, a + np.array([-0.030, 0, -0.185]) * h], [0.024 * h, 0.028 * h, 0.0], part=1, sides=4, wind=[0.1, 0.3, 0.7])
    b.paint(1, lambda p: ((p[:, 2] < 0.36 * h) & (p[:, 2] > 0.13 * h)) | ((p[:, 2] < 0.70 * h) & (p[:, 2] > 0.645 * h) & (p[:, 0] < 0.30 * h) & (p[:, 0] > -0.26 * h) & (np.abs(p[:, 1]) > 0.06 * h)))


@body(SMALL.rig, 'barbarysheep', near=700, far=190)
def barbarysheep(b):
    """Heavy at the shoulder, thick smooth horns sweeping out and in, a long pale fringe from the throat over breast and forelegs."""
    from .flock import goat_like
    f, h = SMALL, SMALL.h
    b.layers[0]['cell'] = 0.0028
    goat_like(b, f, chest=0.224, belly=0.206, rump=0.150, neck=(0.150, 0.092), skull=0.084, muzzle=0.050, thigh=0.114, arm=0.082, bone=0.027, foot=0.034, wither=0.065)
    f.ears(b, [(-0.015, 0.045, -0.010), (-0.030, 0.100, -0.015), (-0.020, 0.145, -0.030), (0.000, 0.170, -0.055)], [0.018, 0.034, 0.028, 0.0], thick=0.4)
    line = [(0.010, 0.036, 0.030), (-0.010, 0.120, 0.130), (-0.090, 0.230, 0.165), (-0.210, 0.280, 0.110), (-0.290, 0.240, 0.020)]
    b.tube('head', [f.at('poll', x=x, y=y, z=z) for x, y, z in line], [k * h for k in (0.050, 0.048, 0.040, 0.028, 0.0)], part=2, sides=5, both=True)
    f.rope(b, (0.030, 0.018), tuft=(0.12, 0.034), tuft_part=1)
    for y in (0.0, 0.040):
        top = [(0.735, 1.11), (0.655, 0.985), (0.585, 0.86), (0.530, 0.70), (0.44, 0.58)]
        drop = (0.10, 0.17, 0.24, 0.27, 0.24)
        rows = [[f.at(q, y=y), f.at((q[0] + 0.025, q[1] - d * 0.5), y=y * 1.5), f.at((q[0] - 0.01, q[1] - d), y=y * 1.3)] for q, d in zip(top, drop)]
        b.sheet(['nape', ('nape', 'neck', 0.4), 'neck', ('neck', 'chest', 0.5), 'chest'], rows, part=1, wind=0.25, both=y > 0, far=y == 0)


EARLY, ALWAYS = [1, 2, 3], [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    'gazelle': [dict(name='red-brown', colours=['#a5744c', '#ddd2bf', '#3d342c', '#5a3b28'], pied=0, common=0.6, missions=ALWAYS),
                dict(name='sandy', colours=['#b18a60', '#ddd2bf', '#3d342c', '#6b4a33'], pied=0, common=0.4, missions=ALWAYS)],
    'hartebeest': [dict(name='pale-red', colours=['#a87a50', '#c0a27c', '#38302a', '#2f2620'], pied=0, common=0.6, missions=ALWAYS),
                   dict(name='yellowish', colours=['#b08d60', '#c9b08a', '#38302a', '#2f2620'], pied=0, common=0.4, missions=ALWAYS)],
    'oryx': [dict(name='whitish', colours=['#d3c8b4', '#a0643f', '#4a423a', '#5a3d2b'], pied=0, common=1.0, missions=ALWAYS)],
    'ibex': [dict(name='tan', colours=['#a08259', '#3c3029', '#5b5146', '#2a231e'], pied=0, common=0.7, missions=ALWAYS),
             dict(name='pale-tan', colours=['#ad9169', '#463930', '#5b5146', '#2a231e'], pied=0, common=0.3, missions=ALWAYS)],
    'barbarysheep': [dict(name='tawny', colours=['#a67c4f', '#bf9c6d', '#6a5a45', '#2a231e'], pied=0, common=1.0, missions=ALWAYS)],
}
