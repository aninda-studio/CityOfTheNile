# SPDX-License-Identifier: GPL-3.0-or-later
"""Religion: shrine, temple, cemetery."""
from nile import *

STRIPES = ('red', None, 'blue', None, 'green', None)


@model('temple', 4, 5, variants=1, margin=(0.35, 1.6, 1.7, 0.35))
def temple():
    W = 'limestone'
    slab(0.2, 0.2, 3.6, 4.15, 'limeplain', joints=0.45)
    # the sanctuary at the back, with a chapel on its roof and slabs of paving
    block(0.7, 0.3, 2.6, 0.95, 0.88, W, lean=0.03)
    cornice(0.73, 1.22, 2.54, 0.85, 0.88, 'limeplain', stripes=STRIPES)
    with core():
        slabs = [(0.86 + i * 0.4, 0.44 + j * 0.34) for i in range(6) for j in range(2)]
        for x, y in slabs:
            box(x, y, 0.385, 0.325, 0.012, 'limeplain', z=0.885, bevel=0.004)
        block(1.62, 0.5, 0.76, 0.42, 0.24, 'limeplain', z=0.89)
        cornice(1.62, 0.92, 0.76, 1.12, 0.42, 'limeplain', h=0.06, out=0.035, stripes=STRIPES)
        bands(1.7, 0.92, 0.6, 1.02, ('blue', 'red'))
        for x in (0.98, 1.2, 2.72, 2.94):   # openings that let light down into the rooms below
            box(x, 0.62, 0.06, 0.14, 0.006, 'dark', z=0.897, bevel=0)
    # the hall of columns, open to the court
    block(0.55, 1.2, 0.1, 0.95, 0.75, W)
    block(3.35, 1.2, 0.1, 0.95, 0.75, W)
    with core():
        box(0.65, 1.23, 2.7, 0.02, 0.74, 'limeplain', bevel=0)
        relief(0.7, 1.25, 2.6, 0.08, 0.58, 'bearers')
    for j in range(2):
        for i in range(6):
            column(0.86 + i * 0.456, 1.5 + j * 0.52, 0.72, 0.062, 'papyrus', capital='green', rings=('red', 'yellow', 'blue'))
    with core():
        box(0.55, 1.18, 2.9, 0.98, 0.07, 'limeplain', z=0.72, bevel=0.01)
        cornice(0.55, 2.16, 2.9, 0.79, 0.98, 'limeplain', stripes=STRIPES)
        frieze(0.6, 2.16, 2.8, 0.725, 0.055, 'blocks')
        for i in range(7):
            box(0.68 + i * 0.378, 1.3, 0.365, 0.74, 0.012, 'limeplain', z=0.79, bevel=0.004)
    # court walls
    low_wall(0.3, 2.1, 0.12, 1.5, 0.42, W, 'limeplain')
    low_wall(3.58, 2.1, 0.12, 1.5, 0.42, W, 'limeplain')
    # the gateway
    pylon(0.15, 3.5, 1.45, 0.5, 1.3, W, scene='offering', towards='e')
    pylon(2.4, 3.5, 1.45, 0.5, 1.3, W, scene='offering', towards='w')
    block(1.55, 3.58, 0.9, 0.36, 0.84, W)
    doorway(1.78, 3.94, 0.44, 0.60, 'limeplain')
    for x in (1.70, 2.235):
        signs(x, 3.976, 0.065, 0.08, 0.5, size=0.04)
    winged_disc(2.0, 3.98, 0.62, 0.70)
    cornice(1.58, 3.94, 0.84, 0.82, 0.0, 'limeplain', stripes=STRIPES)
    with fragile():
        for x, c in ((0.5, 'red'), (1.22, 'blue'), (2.78, 'blue'), (3.5, 'red')):
            mast(x, 4.07, 1.85, c, length=0.34)
        palm(0.42, 4.68, 0.72, 0.34)
        palm(3.58, 4.68, 0.8, 0.34, seed=2)
    for x in (0.98, 1.36, 2.64, 3.02):      # rams' or lions' bodies are too small to tell: plain couched beasts
        sphinx(x, 4.62, 0.26)
    with item():
        altar(2.0, 2.9)
        for x in (1.45, 2.55):
            jars([(x, 2.62), (x + 0.09, 2.66)], 'potpale')
    with working():
        person(1.74, 2.96, 'reach', 'e', wear='priest')
        person(2.3, 3.0, 'up', 'w', wear='priest')
        person(2.0, 4.35, 'walk', 'n', wear='priest', phase=0.15)
        person(2.24, 4.62, 'carry', 'n', holds='tray', woman=True, phase=0.4)
        person(1.8, 4.78, 'carry', 'n', holds='jar', phase=0.6)
    smoke(1.93, 2.86, 0.2, 0.7)
