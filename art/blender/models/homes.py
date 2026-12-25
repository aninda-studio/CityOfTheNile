# SPDX-License-Identifier: GPL-3.0-or-later
"""Homes, ranks 1 to 5."""
from nile import *


@model('house', 2, 2, variants=4, levels=(1, 2, 3, 4, 5))
def house():
    v, lv = variant(), level()
    c = rng()
    if lv == 2:
        walls(0.18, 0.3, 1.5, 0.95, 0.5, 'mud', door=(0.95, 0.19, 0.31), windows=((0.24, 0.32), (0.52, 0.32)), beams=6)
        with fragile():
            pole_shade(0.3, 0.42, 0.55, 0.42, 0.27, z=0.5)
        stair(1.69, 0.62, 0.17, 0.62, 0.5)
        with item():
            jars([(0.34, 1.52), (0.45, 1.6), (0.33, 1.66)])
            hearth(1.5, 1.62)
            quern(0.86, 1.62)
        with working():
            person(1.24, 1.66, 'kneel', 'e', woman=True)
            person(0.72, 1.62, 'kneel', 'e', woman=True)
    else:
        walls(0.2, 0.3, 1.4, 0.9, 0.45, 'mud', door=(0.6, 0.2, 0.3))
