# SPDX-License-Identifier: GPL-3.0-or-later
"""The sacred ibis, on the ground and in the air: white, the bare head and neck black, a long bill bent down, black legs, loose black plumes over the
tail, black tips to the wings. 0.71 m long, 0.60 m high, 1.12 to 1.24 m across the wings (docs/research/life/birds.md, "ibis"). And on the same
skeleton the hermit ibis of the cliffs, black with a bare red head (the same sheet, "hermitibis").
"""

from .bird import Bird, Wing
from .kit import body

# Seen from the side: a hunched comma on stilts.
IBIS = Bird('ibis', 0.60, joints=dict(
    root=(-0.02, 0.555), hip=(0.015, 0.435), ankle=(-0.045, 0.185), toes=(0.0, 0.020), claw=(0.115, 0.0),
    neck=(0.165, 0.615), mid=(0.262, 0.690), nape=(0.262, 0.840), head=(0.288, 0.940), beak=(0.325, 0.935), tip=(0.560, 0.735), tail=(-0.24, 0.545), rump=(-0.40, 0.47), wing=(0.13, 0.610)),
    wide=0.058, ways=dict(walk=0.60, dip=24.0))
IBIS.module = __name__
IBIS.acts('stand alert walk probe peck preen sleep drink call')
IBIS.rig.acts['feed'] = IBIS.rig.acts['probe']


@body(IBIS.rig, 'ibis', near=420, far=130)
def ibis(b):
    f, h, at = IBIS, IBIS.h, IBIS.at
    b.layers[0].update(cell=0.0024, soft=0.030 * h)
    # the body: an egg that hangs a little behind, breast full, back round
    b.cone('root', at((0.085, 0.575)), at((-0.10, 0.560)), 0.118 * h, 0.124 * h, flat=0.86)
    b.cone('root', at((-0.10, 0.560)), at((-0.27, 0.520)), 0.120 * h, 0.052 * h, flat=0.80)
    b.cone('tail', at((-0.27, 0.520)), at((-0.375, 0.485)), 0.046 * h, 0.020 * h, flat=1.0)
    b.cone('neck', at((0.10, 0.590)), at('mid', x=-0.030, z=-0.020), 0.092 * h, 0.046 * h)
    # folded wings lie over the sides
    b.cone('wingR', at((0.115, 0.605), 0.085), at((-0.16, 0.565), 0.092), 0.066 * h, 0.060 * h, flat=0.42, soft=0.012 * h)
    b.cone('wingR', at((-0.16, 0.565), 0.092), at((-0.350, 0.500), 0.030), 0.058 * h, 0.020 * h, flat=0.50, soft=0.012 * h)
    # the bare neck and the small head
    b.cone('mid', at('mid', x=-0.010), at('nape', x=0.004), 0.038 * h, 0.029 * h, part=1, fine=1.6)
    b.cone('nape', at('nape', x=0.004), at('head', x=-0.004), 0.029 * h, 0.032 * h, part=1, fine=1.6)
    b.cone('head', at('head', x=-0.012, z=0.006), at('beak', x=-0.012), 0.041 * h, 0.028 * h, part=1, fine=2, flat=0.9)
    f.bill(b, 0.0235, part=2, sag=0.050)
    f.legs(b, thick=0.0125, thigh=0.056)
    # loose plumes that fall over the tail
    for y, x, long in ((0.0, 0.0, 1.0), (0.034, 0.012, 0.86), (-0.034, 0.012, 0.86)):
        rows = [[at((-0.15 + x, 0.676), y - 0.006), at((-0.15 + x, 0.676), y + 0.006)], [at((-0.31 + x, 0.622), y * 1.5 - 0.040), at((-0.31 + x, 0.622), y * 1.5 + 0.040)],
                [at((-0.31 - 0.13 * long + x, 0.520), y * 1.7 - 0.010), at((-0.31 - 0.13 * long + x, 0.520), y * 1.7 + 0.010)]]
        b.sheet(['root', ('tail', 'root', 0.6), 'tail'], rows, part=3, wind=[0.05, 0.4, 0.9], far=y == 0.0, two=False)


ALOFT = Wing('ibis-wing', 0.71, 1.18, joints=dict(neck=(0.19, 0.0), nape=(0.27, 0.0), head=(0.345, 0.005), tail=(-0.20, 0.0), legs=(-0.12, -0.05)), chord=0.285, ways=dict(beat=31.0, speed=12.6, beats=5.0))
ALOFT.module = __name__
ALOFT.acts('fly glide rise land')
ALOFT.rig.acts['stand'] = ALOFT.rig.acts['glide']


@body(ALOFT.rig, 'ibis-wing', near=400, far=180)
def ibis_wing(b):
    f, h, at = ALOFT, ALOFT.h, ALOFT.at
    b.layers[0].update(cell=0.0024, soft=0.022 * h)
    b.cone('root', at((0.12, -0.012)), at((-0.05, -0.015)), 0.082 * h, 0.088 * h, flat=0.95)
    b.cone('root', at((-0.05, -0.015)), at((-0.20, 0.0)), 0.084 * h, 0.036 * h, flat=0.95)
    b.cone('neck', at((0.14, -0.005)), at('nape', x=-0.02), 0.070 * h, 0.030 * h)
    b.cone('nape', at('nape', x=-0.015), at('head'), 0.027 * h, 0.024 * h, part=1, fine=1.6)
    b.cone('head', at('head'), at((0.385, 0.004)), 0.032 * h, 0.022 * h, part=1, fine=2)
    b.tube('head', [at((0.380, 0.004)), at((0.455, 0.004)), at((0.535, -0.030)), at((0.590, -0.080))], [0.018 * h, 0.0135 * h, 0.010 * h, 0], part=2, sides=4)
    f.wing(b, part=0, edge=1, width=0.030, fingers=4)
    # the tail: a short fan, dark plumes over its root
    fan = [[at((-0.17, 0.012), y) for y in (0.032, 0.0, -0.032)], [at((-0.36 - 0.02 * (1 - abs(y) / 0.09), 0.006), y) for y in (0.090, 0.0, -0.090)]]
    b.sheet(['root', 'tail'], fan, part=0, wind=[0, 0.15])
    b.sheet(['root', 'tail'], [[at((-0.08, 0.075), y) for y in (-0.040, 0.040)], [at((-0.30, 0.022), y) for y in (-0.062, 0.062)]], part=3, wind=[0, 0.5], two=False)
    for y in (0.020, -0.020):                                   # feet laid together under the tail, a little beyond it
        b.tube('legs', [at((-0.12, -0.055), y), at((-0.30, -0.030), y * 0.7), at((-0.445, -0.022), y * 0.7)], [0.010 * h, 0.009 * h, 0.0], part=2, sides=3)


@body(IBIS.rig, 'hermitibis', near=400, far=125)
def hermitibis(b):
    """Black with a green and copper gloss, the head bare and red, a long bent red bill, red legs, a shaggy crest at the nape."""
    f, h, at = IBIS, IBIS.h, IBIS.at
    f.fine(b, 0.021, 0.032)
    f.trunk(b, [((0.085, 0.575), 0.112), ((-0.10, 0.560), 0.116), ((-0.27, 0.520), 0.052), ((-0.40, 0.480), 0.020)])
    f.throat(b, (0.082, 0.054, 0.042, 0.038), part=0)
    f.skull(b, 0.036, part=2, flat=0.86)
    b.paint(1, lambda p: (p[:, 0] < 0.262 * h) & (p[:, 2] > 0.86 * h))
    f.folded(b, [((0.115, 0.605), 0.064, 0.082), ((-0.16, 0.560), 0.058, 0.090), ((-0.39, 0.485), 0.018, 0.028)], (3, 1))
    f.bill(b, 0.0205, part=2, sag=0.050)
    f.legs(b, thick=0.0125, thigh=0.058)
    for y, z in ((0.0, 0.935), (0.018, 0.905), (-0.018, 0.905)):
        b.tube(['head', 'nape'], [at((0.270, z), y * 0.6), at((0.150, z - 0.095), y * 2.2)], [0.016 * h, 0.0], part=1, sides=3, wind=[0, 0.6], far=y == 0.0)


@body(ALOFT.rig, 'hermitibis-wing', near=360, far=175)
def hermitibis_wing(b):
    f, h = ALOFT, ALOFT.h
    f.fine(b, 0.017, 0.022)
    f.trunk(b, [((0.12, -0.012), 0.080), ((-0.05, -0.015), 0.086), ((-0.22, 0.0), 0.036)])
    f.ahead(b, (0.070, 0.036, 0.030), 0.032, part=0, upper=2)
    b.tube('head', [f.at((0.380, 0.004)), f.at((0.455, 0.004)), f.at((0.535, -0.030)), f.at((0.590, -0.080))], [0.017 * h, 0.0125 * h, 0.009 * h, 0], part=2, sides=4)
    f.wing(b, part=0, edge=1, width=0.070, fingers=5)
    f.fan(b, -0.19, -0.42, 0.085, part=1)


COATS = {
    'hermitibis': [dict(name='black', colours=['#2b2f2b', '#1f2022', '#a4473a', '#4a3e44'], pied=0, common=1, missions=[1, 2, 3, 4, 5, 6, 7, 8])],
    'ibis': [dict(name='white', colours=['#e6e1d6', '#1d1a19', '#262120', '#211d24'], pied=0, common=1, missions=[1, 2, 3, 4, 5, 6, 7, 8])],
}
COATS['ibis-wing'] = COATS['ibis']
COATS['hermitibis-wing'] = COATS['hermitibis']
