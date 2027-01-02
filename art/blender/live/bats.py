# SPDX-License-Identifier: GPL-3.0-or-later
"""The bats of the dusk, on the narrow wings of the swallow: the fruit bat with a fox's face, 0.6 m from tip to tip, and the small house bat, which has the
same body at two fifths of the size. A skin goes from the long fingers to the hind feet, scalloped between them; it is seen only on the wing.
(docs/research/life/animals-wild.md, "bat": russet-brown; the thin skin is darker [guess].)
"""
import numpy as np

from .kit import body
from .landbirds import SWALLOW_UP

BAT = SWALLOW_UP


@body(BAT.rig, 'bat-wing', near=230, far=0)
def bat_up(b):
    f, h = BAT, BAT.h
    b.layers[0].update(cell=0.012 * h, soft=0.03 * h)
    # a short furry trunk without a neck, and a pointed face with upright ears; it is small between such wings
    f.trunk(b, [((0.150, 0.006), 0.060), ((0.050, 0.0), 0.082), ((-0.060, 0.0), 0.070), ((-0.160, 0.004), 0.034)], flat=1.05)
    b.cone('neck', f.at((0.150, 0.006)), f.at((0.215, 0.012)), 0.058 * h, 0.050 * h)
    b.cone('head', f.at((0.215, 0.012)), f.at((0.262, 0.008)), 0.050 * h, 0.034 * h, fine=1.6)
    b.cone('head', f.at((0.262, 0.008)), f.at((0.312, 0.000)), 0.028 * h, 0.017 * h, fine=1.8)
    for y in (1,):
        b.tube('head', [f.at((0.215, 0.040), 0.030 * y), f.at((0.222, 0.086), 0.046 * y), f.at((0.216, 0.118), 0.050 * y)], [0.020 * h, 0.022 * h, 0.0], part=2, sides=4, flat=((1, 0, 0), 0.5), both=True, far=False)
    # the skin of the wing: shoulder, elbow, wrist, the points of the third and fourth finger, each with the hem between them
    (ax, ay), (ex, ey), (wx, wy) = f.bone
    half = f.half
    lead = [(ax + 0.055, ay * 0.6), (ex + 0.060, ey), (wx + 0.070, wy), (wx + 0.030, wy + (half - wy) * 0.52), (wx - 0.130, half)]
    hem = [(-0.215, 0.030), (-0.175, ey * 0.98), (-0.215, wy * 1.02), (-0.190, wy + (half - wy) * 0.50), (wx - 0.145, half * 0.995)]
    bones = ['root', ('foreR', 'armR', 0.5), ('handR', 'foreR', 0.5), 'handR', 'handR']
    arch = [0.0, 0.030, 0.034, 0.022, 0.0]
    rows = []
    for (x0, y0), (x1, y1), up in zip(lead, hem, arch):
        front, back = np.array([x0, y0, 0.030]), np.array([x1, y1, 0.026])
        middle = front * 0.55 + back * 0.45 + (0, 0, up)
        rows.append([front * h, middle * h, back * h])
    b.sheet(bones, rows, part=1, both=True, wind=[0, 0.02, 0.04, 0.08, 0.12])
    # the hem draws in between the fingers
    for (p, bone0), (q, bone1), deep in (((hem[0], 'root'), (hem[1], ('foreR', 'armR', 0.5)), 0.030), ((hem[1], ('foreR', 'armR', 0.5)), (hem[2], ('handR', 'foreR', 0.5)), -0.040), ((hem[2], ('handR', 'foreR', 0.5)), (hem[3], 'handR'), -0.035)):
        if deep < 0:
            tip = np.array([(p[0] + q[0]) / 2 + deep, (p[1] + q[1]) / 2, 0.026])
            b.sheet([bone0, bone1], [[np.array([*p, 0.026]) * h, tip * h], [np.array([*q, 0.026]) * h, tip * h]], part=1, both=True)
    # arm and fingers, along the front and through the skin
    bone = lambda pts, names, r: b.tube(names, [np.array([x, y, z]) * h for x, y, z in pts], [r * h * (1 - 0.2 * k) for k in range(len(pts))], part=0, sides=3, both=True, far=False, tip=False)
    bone([(ax + 0.03, ay, 0.036), (ex + 0.050, ey, 0.040), (wx + 0.065, wy, 0.040)], ['armR', ('foreR', 'armR', 0.5), ('handR', 'foreR', 0.5)], 0.017)
    for (x, y), name in ((hem[2], ('handR', 'foreR', 0.6)), (hem[3], 'handR')):
        bone([(wx + 0.062, wy, 0.040), ((wx + 0.062 + x) / 2, (wy + y) / 2, 0.036 + 0.032), (x + 0.010, y, 0.030)], ['handR', name, name], 0.009)
    # the feet behind, with a narrow skin between them
    f.feet(b, -0.250, r=0.011, part=0, y=0.030, z=-0.006)


ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]
COATS = {
    # fur, skin of the wings, ears
    'bat-wing': [dict(name='fruit bat', colours=['#7a5a3e', '#3b2e27', '#4a372b', '#2a211c'], pied=0, common=1.0, missions=ALWAYS)],
}
