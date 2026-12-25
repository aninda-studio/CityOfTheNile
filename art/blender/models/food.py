# SPDX-License-Identifier: GPL-3.0-or-later
"""Food: granary and others."""
from nile import *


@model('granary', 3, 3, variants=1)
def granary():
    court(0.12, 0.35, 2.76, 2.5, 0.24, 'mud', gate=(1.15, 0.46))
    for i, (x, y) in enumerate(((0.62, 0.82), (1.26, 0.74), (1.92, 0.8), (2.44, 0.9))):
        silo(x, y, 0.29 if i < 3 else 0.24, 0.78 + 0.05 * (i % 2))
    for x, y in ((0.95, 1.42), (1.72, 1.4)):
        silo(x, y, 0.29, 0.76)
    with fragile():
        ladder(1.95, 1.78, 0.72, lean=0.2)
    with item():
        grain_heap(0.62, 2.2, 0.2, 0.13)
        basket(0.94, 2.3, full='grain')
        basket(1.05, 2.42, full='grain')
        sack(2.3, 2.1)
        sack(2.42, 2.18)
        sack(2.28, 2.24)
    with working():
        person(2.1, 1.3, 'carry', 'w', holds='grain')
        person(0.82, 2.12, 'bend', 'w')
        person(1.9, 2.45, 'write', 'w', wear='long', hair='wig')
        person(1.42, 2.62, 'carry', 'n', holds='grain', phase=0.2)
