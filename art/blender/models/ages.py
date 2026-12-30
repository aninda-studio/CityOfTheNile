# SPDX-License-Identifier: GPL-3.0-or-later
"""Works in the form of their age: how a granary or a brewery looked before the pyramids, and after them.

The game's own drawing of a building shows it as it was in the pyramid age; the names here stand in the lists of
src/content/missions/forms.ts for the missions that need another form. Evidence: the lines "When" in
docs/research/visual/homes-food.md and crafts-goods.md."""
import math

import numpy as np

from nile import *
from nile import stage
from nile.earth import ramp, swell
from nile.flesh import cloud
from nile.materials import M, faded
from models.crafts import DISH, ROUNDJAR, grass_bundles, hollow, over, own, ring_of_stones, rows, stain, turned
from models.fabric import brush, lying_jar, mat, matfence, mound, mudwall, ribs, sherds, stalks, strew, sunk_jar, thorns
from models.food import building, folk, grain_sack, measure, pit, scattered, spill, straw

custom('ages-bin', base='#a08c70', shade='#837058', light='#b5a287', kind='earth', bump=0.9, grain=9)             # mud laid on by hand, not brick
custom('ages-binold', base='#94816a', shade='#786652', light='#aa977d', kind='earth', bump=1.0, grain=8)
custom('ages-floor', base='#b7a07c', shade='#9f8763', light='#c8b492', bump=0.35, grain=9)                        # earth beaten hard and swept
custom('ages-ash', base='#ab9f8d', shade='#867b6b', light='#cabfae', bump=0.8, grain=15)                          # white and grey ash
custom('ages-crust', base='#2f2825', shade='#201b19', light='#453c37', bump=1.0, grain=26)                       # what boiled dry in the vats, black and cracked
custom('ages-vat', base='#8d5f47', shade='#694534', light='#a87a5f', bump=0.6, grain=18)
custom('ages-mash', base='#a68457', shade='#8a6a41', light='#c3a274', bump=0.7, grain=30)                         # crushed grain and water, warm
custom('ages-bank', base='#957f64', shade='#77634d', light='#ab967a', kind='earth', bump=1.0, grain=10)           # mud over clay bars and sherds


# ---------------------------------------------------------------- parts

def beaten(x, y, w, d, m='ages-floor', salt=0, soft=0.62, high=0.0022):
    """Ground trodden and swept until it is smooth. It has no edge: it runs out raggedly into the loose earth around it."""
    if not stage.wanted():
        return
    nx, ny = max(10, round(w / 0.032)), max(10, round(d / 0.032))
    gx, gy = np.meshgrid(np.linspace(x, x + w, nx), np.linspace(y, y + d, ny))
    u, v = np.abs((gx - x) / w * 2 - 1), np.abs((gy - y) / d * 2 - 1)
    far = (u ** 2.4 + v ** 2.4) ** (1 / 2.4)
    share = ramp(1.0 - far + 0.13 * swell(gx, gy, 0.42, salt) * ramp(far, 0.3, 0.8) + 0.05 * swell(gx, gy, 0.12, salt + 1), 0.0, soft)
    k = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
    faces = np.stack([k, k + nx, k + nx + 1, k + 1], axis=1)
    if stage.now.flip is not None:
        faces = faces[:, ::-1]
    with paving():
        o = cloud(np.stack([gx, gy, np.full_like(gx, high)], axis=-1).reshape(-1, 3), faces, faded(M(m), gently=True), smooth=True, name='beaten')
    o.data.attributes.new('share', 'FLOAT', 'POINT').data.foreach_set('value', share.ravel().astype(np.float32))
    o.visible_shadow = o.visible_diffuse = False


def low_bin(x, y, r, h, lid='knob', m='ages-bin'):
    """A round bin of mud, half of it in the ground, so that only a low dome shows. The hole on top is closed with a lid of
    clay with a knob, or with a flat stone, and smeared round with wet mud; None: it stands open, its lid beside it."""
    c = rng(f'bin{x:.2f}{y:.2f}')
    squash, turn = c.uniform(0.93, 1.0), c.uniform(0, 180)
    lathe(x, y, [(r * a, h * b) for a, b in ((1.18, 0), (1.09, 0.06), (1.04, 0.20), (0.99, 0.42), (0.90, 0.64), (0.76, 0.82), (0.58, 0.94), (0.43, 0.985), (0.34, 1.0))], m, n=36, squash=squash, turn=turn)
    lathe(x, y, [(r * 0.40, 0), (r * 0.41, 0.010), (r * 0.36, 0.016), (r * 0.30, 0.014), (r * 0.27, 0.0)], 'mudplain', h * 0.975, n=22)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    top = h * 0.975
    if lid == 'knob':
        lathe(x, y, [(r * 0.34, 0), (r * 0.34, 0.010), (r * 0.22, 0.018), (r * 0.11, 0.020), (r * 0.10, 0.030), (r * 0.15, 0.040), (r * 0.11, 0.050), (0.003, 0.052)], 'mudplain', top + 0.006, n=20)
    elif lid == 'stone':
        ball(x + r * 0.03, y, top + 0.018, r * 0.36, 'rock', rx=r * c.uniform(0.38, 0.46), ry=r * c.uniform(0.32, 0.38), rz=0.013, n=12, rough=0.12, seed=round(x * 50))
    else:
        lathe(x, y, [(r * 0.29, 0), (0.003, 0.0)], 'dark', top + 0.004, n=20)
        lathe(x - r * 0.02, y + r * 0.03, [(r * 0.22, 0), (r * 0.12, 0.003), (0.003, 0.004)], 'emmer', top + 0.005, n=14)
    if lid and c.random() < 0.6:                    # sealed again not long ago
        lathe(x, y, [(r * 0.52, 0), (r * 0.47, 0.007), (r * 0.36, 0.010)], 'clay', h * 0.935, n=24, squash=squash, turn=turn)


def loose_lid(x, y, r, turn=20):
    """A knobbed lid of clay lying on the ground."""
    lathe(x, y, [(r, 0), (r, 0.010), (r * 0.62, 0.018), (r * 0.32, 0.020), (r * 0.30, 0.030), (r * 0.44, 0.040), (r * 0.32, 0.050), (0.003, 0.052)], 'mudplain', 0.002, n=20)


def bin_going_up(x, y, r, h, share, deep=0.12):
    """A bin that is being built: a round pit coated with mud, and its wall growing out of it by rolls of clay."""
    pit(x, y, r * 0.86, deep, lined=False)
    if share <= 0:
        return
    c = rng(f'up{x:.2f}{y:.2f}')
    rows = max(1, round(share * h / 0.024))
    for i in range(rows):
        q = r * (0.98 - 0.30 * (i * 0.024 / h) ** 2)
        tube([(x + q * math.cos(t * math.tau / 28), y + q * math.sin(t * math.tau / 28), 0.012 + i * 0.024 + 0.004 * math.sin(3 * t * math.tau / 28 + c.uniform(0, 6) * (i == rows - 1))) for t in range(29)], 0.0165, 'clay' if i >= rows - 2 else 'ages-bin', n=7)


def ears(x, y, r, h, turn=0):
    """Emmer as it came from the field, ears and all, on an old mat."""
    mat_on_ground(x - r * 1.5, y - r * 1.05, r * 3.0, r * 2.1, 'reedgrey')
    spill(x, y, r * 1.25, 'chaff', 0.008, squash=0.78, seed=3)
    grain_heap(x, y, r, h, 'emmer')
    stalks(x, y, r * 1.3, r, 70, 'chaff', 0.045)


def trough_stone(x, y, turn=0):
    """A stone with a hollow, in which grain is pounded, and the chaff that jumped out of it."""
    lathe(x, y, [(0.062, 0), (0.070, 0.030), (0.062, 0.052), (0.044, 0.052), (0.030, 0.026), (0.003, 0.022)], 'rock', n=18, squash=0.9)
    lathe(x, y, [(0.040, 0), (0.003, 0.004)], 'emmer', 0.034, n=14)
    strew(x, y, 0.17, 0.13, 90, 'chaff', 0.010)


# ---------------------------------------------------------------- grain, about 3500 BC

EARLY_BINS = (
    dict(bins=((0.60, 0.86, .160, .118, 'knob'), (1.02, 0.66, .140, .100, 'stone'), (1.36, 0.98, .170, .128, None), (0.86, 1.28, .145, .104, 'knob'), (1.88, 0.70, .155, .112, 'knob'), (2.30, 0.92, .170, .125, 'stone'),
               (1.84, 1.18, .125, .084, 'knob')),
         fence=((0.20, 1.56), (0.17, 0.86), (0.44, 0.38), (1.20, 0.24), (1.72, 0.30)), more=((2.12, 0.34), (2.66, 0.56), (2.74, 1.10)),
         floor=(0.50, 1.42, 1.76, 1.30), ears=(1.20, 1.98, .19, .12), stone=(1.86, 1.78), jars=((2.52, 1.42), (2.64, 1.52), (2.48, 1.60)), straw_=(2.40, 2.24), sticks=(0.74, 2.20)),
    dict(bins=((2.36, 0.72, .165, .122, 'stone'), (1.92, 0.86, .150, .108, 'knob'), (2.24, 1.20, .160, .118, None), (1.44, 0.62, .145, .104, 'knob'), (0.98, 0.84, .165, .128, 'knob'), (1.36, 1.10, .130, .088, 'stone')),
         fence=((2.80, 1.60), (2.82, 0.80), (2.56, 0.34), (1.80, 0.24)), more=((1.30, 0.24), (0.62, 0.36), (0.42, 0.72)),
         floor=(0.72, 1.40, 1.72, 1.34), ears=(1.86, 1.96, .17, .11), stone=(1.16, 1.84), jars=((0.40, 1.16), (0.30, 1.28), (0.44, 1.34)), straw_=(0.58, 2.24), sticks=(2.26, 2.24)),
)


@model('granaryEarly', 3, 3, variants=2, uneven=0.9, site='own', margin=(0.3, 0.6, 0.7, 0.3))
def granary_early():
    """Mission 2: a few round bins of mud, a metre to a metre and a half wide, half sunk in the ground, each by itself. No
    wall round them, no row, no hatch: that is more than is known of so early a time."""
    v = variant()
    at = EARLY_BINS[v]
    step = building()
    if step is not None:
        with only('site'):
            for i, (x, y, r, h, lid) in enumerate(at['bins']):
                done = (0.6, 2.4, 4.6, 7.0)[step] - i
                if done >= 2 or (step == 3 and i < 5):
                    low_bin(x, y, r, h, lid or 'stone')
                elif done > 0:
                    bin_going_up(x, y, r, h, min(1, done * 0.55 - 0.1))
                    spill(x + r * 1.5, y + r * 0.9, r * 0.75, 'earth', 0.03, seed=i)
            hx, hy = at['ears'][0], at['ears'][1] - 0.18
            spill(hx, hy, 0.24, 'clay', 0.07 - 0.012 * step, seed=9)
            stalks(hx + 0.30, hy + 0.06, 0.16, 0.12, 90 - 20 * step, 'chaff', 0.05)
            jar(hx - 0.32, hy + 0.04, 1.0, 'pot')
            basket(hx - 0.22, hy + 0.16, 0.05, 0.05, full='clay')
            if step in (1, 2):
                folk(hx + 0.02, hy + 0.02, 'tread', 's', wear='loin', who='early-man')
                x, y, r = at['bins'][step + 1][:3]
                folk(x + r + 0.14, y + 0.10, 'pound', 'w', wear='loin', who='early-man')
        return
    beaten(*at['floor'], salt=v)
    for x, y, r, h, lid in at['bins']:
        low_bin(x, y, r, h, lid, 'ages-binold' if rng(f'age{x}').random() < 0.3 else 'ages-bin')
    matfence(at['fence'], 0.23, coat=0.3, salt=v, gap=(5,) if v == 0 else (2,))
    if v == 0:
        matfence(at['more'], 0.21, coat=0.15, salt=2)
    else:
        thorns(at['more'], 0.17, 0.07)
    ox_, oy, r = next(b[:3] for b in at['bins'] if b[4] is None)
    ex, ey, er, eh = at['ears']
    with item():
        loose_lid(ox_ + r + 0.10, oy + 0.12, r * 0.36)
        ears(ex, ey, er, eh)
        basket(ex - er - 0.14, ey + 0.13, 0.055, 0.05, full='emmer')
        basket(ex + er + 0.10, ey + 0.17, 0.045, 0.045, full='grain')
        basket(ox_ - r - 0.09, oy + 0.10, 0.05, 0.045, full='emmer')
        trough_stone(*at['stone'])
        for i, (x, y) in enumerate(at['jars']):
            sunk_jar(x, y, 0.052 - 0.006 * i, ('pot', 'potblack', 'pot')[i], lid=('basket', None, 'fab-hairmat')[i])
        sx, sy = at['straw_']                       # straw beaten empty, thrown to one side
        spill(sx, sy, 0.24, 'chaff', 0.05, squash=0.8, seed=5)
        stalks(sx, sy, 0.27, 0.20, 420, 'fab-straw', 0.07, on=lambda i, j: 0.05 * max(0.0, 1 - math.hypot(i - sx, j - sy) / 0.24))
        kx, ky = at['sticks']                       # sticks for beating out the ears
        for a, b in (((0, 0), (0.20, 0.05)), ((0.02, 0.05), (0.21, 0.01)), ((0.05, -0.03), (0.23, 0.08))):
            rod((kx + a[0], ky + a[1], 0.008), (kx + b[0], ky + b[1], 0.012), 0.0065, 'wood', r2=0.0045)
        straw(ex - 0.5, ey - 0.25, 1.0, 0.6, 70, 0.04, 'chaff')
    with working():
        folk(ox_ - r - 0.13, oy + 0.02, 'scoop', 'e', woman=True, who='early-woman')
        folk(at['stone'][0] + (0.14 if v == 0 else -0.14), at['stone'][1] + 0.02, 'pound', 'w' if v == 0 else 'e', wear='loin', who='early-man')
        folk(ex + 0.02, ey + 0.44, 'head', 'n', holds='basket', wear='loin', who='early-man', phase=0.2)
        folk(kx + 0.10, ky - 0.16, 'pound', 's', wear='loin', who='early-man')


# ---------------------------------------------------------------- grain under the first kings, about 3100 BC

def house_bin(x, y, r, h, hatches=1, full=False):
    """A small round bin of brick with its hatch high in the side, or two of them one above the other, as the clay models have it."""
    lathe(x, y, [(r * a, h * b) for a, b in ((1.06, 0), (1.03, 0.05), (1.0, 0.16), (0.995, 0.38), (0.97, 0.58), (0.89, 0.755), (0.74, 0.885), (0.52, 0.962), (0.30, 0.99), (0.20, 1.0))], 'ages-bin', n=32)
    lathe(x, y, [(r * 0.30, 0), (r * 0.31, 0.010), (r * 0.24, 0.020), (r * 0.12, 0.024), (r * 0.11, 0.034), (r * 0.16, 0.045), (r * 0.12, 0.056), (0.003, 0.058)], 'mudplain', h * 0.975, n=18)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    w = 0.066
    for k in range(hatches):
        z = h * (0.56 - 0.34 * k)
        face = y + r * (0.95 if k == 0 else 1.0)
        box(x - w / 2 - 0.014, face - 0.05, w + 0.028, 0.062, w + 0.026, 'mudplain', z=z - 0.013, bevel=0.008)
        box(x - w / 2, face - 0.03, w, 0.046, w, 'dark' if full and k == hatches - 1 else 'woodpale', z=z, bevel=0.003)
        if not (full and k == hatches - 1):
            rod((x - 0.016, face + 0.018, z + w * 0.5), (x + 0.016, face + 0.018, z + w * 0.5), 0.005, 'wood')


def plain_gate(x, y, w, h, thick):
    """A way in through a yard wall: posts and a lintel of undressed wood. The wall's middle line is at y."""
    for px in (x - 0.012, x + w + 0.012):
        rod((px, y + thick / 2 - 0.012, 0), (px, y + thick / 2 - 0.012, h), 0.019, 'woodup')
    rod((x - 0.06, y + thick / 2 - 0.012, h + 0.012), (x + w + 0.06, y + thick / 2 - 0.012, h + 0.016), 0.021, 'wood')


@model('granaryRooms', 3, 3, variants=2)
def granary_rooms():
    """Mission 3: a large plain house of brick with a yard; small round bins stand in the yard and in a room without a roof."""
    v = variant()
    thick, high = 0.085, 0.36
    if v == 0:      # rooms along the north side, the middle one open to the sky
        court(0.12, 0.16, 2.76, 2.68, high, 'mud', gate=(1.24, 0.26), thick=thick)
        plain_gate(0.12 + 1.24, 0.16 + 2.68 - thick / 2, 0.26, high - 0.02, thick)
        walls(0.12, 0.16, 0.92, 0.84, 0.46, 'mud', door=(0.58, 0.17, 0.32), windows=((0.22, 0.36),), beams=4)
        walls(1.96, 0.16, 0.92, 0.80, 0.43, 'mud', door=(0.18, 0.17, 0.32), beams=4)
        low_wall(1.02, 0.92, 0.36, 0.08, 0.34, 'mud')
        low_wall(1.62, 0.92, 0.36, 0.08, 0.34, 'mud')
        inner = ((1.26, 0.46, .150, .33, 1), (1.62, 0.44, .160, .35, 2))
        yard = ((0.42, 1.36, .170, .37, 1), (0.80, 1.30, .150, .33, 2), (0.40, 1.80, .145, .31, 1), (2.56, 1.30, .165, .36, 2), (2.60, 1.74, .150, .32, 1))
        heap_at, mat_at, sacks_at, jars_at = (1.52, 1.74), (0.92, 2.26), (2.10, 2.12), ((0.30, 2.46), (0.42, 2.52), (0.30, 2.60))
        stone, clerk, ladder_at = (1.02, 1.80), (1.96, 1.42), (0.62, 1.62)
        roof = (0.12, 0.16, 0.46)
    else:           # a long wing on the east side, the bins in the corner under the north wall
        court(0.12, 0.16, 2.76, 2.68, high, 'mud', gate=(0.72, 0.26), thick=thick)
        plain_gate(0.12 + 0.72, 0.16 + 2.68 - thick / 2, 0.26, high - 0.02, thick)
        walls(2.02, 0.16, 0.86, 0.98, 0.47, 'mud', door=(0.16, 0.17, 0.32), windows=((0.60, 0.37),), beams=4)
        walls(2.02, 2.04, 0.86, 0.80, 0.43, 'mud', door=(0.44, 0.17, 0.32), beams=4)
        low_wall(1.98, 1.16, 0.08, 0.30, 0.34, 'mud')
        low_wall(1.98, 1.72, 0.08, 0.34, 0.34, 'mud')
        inner = ((2.32, 1.50, .155, .33, 1), (2.66, 1.46, .150, .32, 1))
        yard = ((0.42, 0.52, .175, .38, 2), (0.82, 0.48, .160, .35, 1), (1.20, 0.52, .165, .36, 1), (1.58, 0.47, .145, .31, 2), (0.42, 0.98, .150, .32, 1), (0.80, 0.93, .140, .29, 1))
        heap_at, mat_at, sacks_at, jars_at = (1.30, 1.62), (0.34, 1.72), (1.52, 2.22), ((1.78, 0.88), (1.88, 0.98), (1.76, 1.04))
        stone, clerk, ladder_at = (0.62, 2.32), (0.88, 1.44), (1.02, 0.82)
        roof = (2.02, 0.16, 0.47)
    with core():
        for i, (x, y, r, h, n) in enumerate(inner + yard):
            house_bin(x, y, r, h, n, full=i == len(inner))
    with fragile():                                 # a mat and a load of cut straw on the roof
        rx, ry, rz = roof
        box(rx + 0.14, ry + 0.16, 0.30, 0.38, 0.008, 'reedgrey', z=rz, bevel=0.002)
        for i in range(7):
            rod((rx + 0.54 + 0.01 * (i % 3), ry + 0.16 + 0.045 * i, rz + 0.016 + 0.010 * (i % 2)), (rx + 0.78 - 0.02 * (i % 2), ry + 0.18 + 0.045 * i, rz + 0.02), 0.013, 'thatch', r2=0.010)
    hx, hy = heap_at
    with item():
        beaten(hx - 0.62, hy - 0.40, 1.24, 0.92, salt=v)
        spill(hx, hy, 0.29, 'chaff', 0.006, squash=0.78)
        grain_heap(hx, hy, 0.20, 0.15, 'emmer')
        measure(hx + 0.27, hy + 0.06)
        basket(hx - 0.27, hy + 0.08, 0.055, 0.05, full='emmer')
        basket(hx - 0.20, hy + 0.20, 0.05, 0.045)
        mat_on_ground(mat_at[0], mat_at[1], 0.38, 0.28, 'reedgrey')
        spill(mat_at[0] + 0.19, mat_at[1] + 0.14, 0.12, 'emmer', 0.012)
        for i, (dx, dy, way) in enumerate(((0, 0, None), (0.12, 0.05, None), (0.03, 0.12, None), (0.16, 0.17, 200))):
            grain_sack(sacks_at[0] + dx, sacks_at[1] + dy, way)
        for i, (x, y) in enumerate(jars_at):        # tall jars closed with cones of clay, ready to be sealed
            tall_jar(x, y, (1.05, 0.95, 1.0)[i], 'potpale', lid='clay')
        trough_stone(*stone)
        fx, fy = yard[0][0], yard[0][1] + yard[0][2]
        bowl(fx + 0.02, fy + 0.10, 0.045, 'pot', full='emmer')
        strew(fx, fy + 0.09, 0.12, 0.06, 40, 'emmer', 0.008)
    with working():
        folk(fx + 0.02, fy + 0.17, 'reach', 'n', woman=True, who='early-woman')
        folk(hx - 0.02, hy + 0.33, 'scoop', 'n', holds='grain', wear='loin')
        folk(stone[0] + 0.14, stone[1] + 0.02, 'pound', 'w', wear='loin')
        folk(ladder_at[0], ladder_at[1] + 0.30, 'head', 'n', holds='basket', wear='loin', phase=0.2)
        folk(*clerk, 'count', 'w' if v == 0 else 'e', wear='long')


# ---------------------------------------------------------------- bread and beer before there were bakeries: works of great vats

def works():
    """What is built, but does not rise like a wall: on a building site only where the model itself says so."""
    return only('site' if stage.now.tag[-1] == 'site' else 'core')


def raised(x, y, w, d, h, m='ages-bank', salt=0, slope=0.075, wander=0.030, mouths=(), round_=0.16, cell=0.0145):
    """A low platform or bank of mud with washed, uneven sides and round corners, higher here and lower there; it is
    hollow where a vat stands in it."""
    if not stage.wanted():
        return
    gx, gy = np.meshgrid(np.arange(x - 0.06, x + w + 0.06, cell), np.arange(y - 0.06, y + d + 0.06, cell))
    qx, qy = np.abs(gx - x - w / 2) - (w / 2 - round_), np.abs(gy - y - d / 2) - (d / 2 - round_)
    inside = round_ - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0)
    inside = inside + wander * swell(gx, gy, 0.30, salt) + 0.35 * wander * swell(gx, gy, 0.08, salt + 1)
    gz = h * ramp(inside, -0.02, slope) * (0.93 + 0.09 * swell(gx, gy, 0.30, salt + 2) + 0.06 * swell(gx, gy, 0.09, salt + 3))
    for px, py, r in mouths:
        gz = np.where(np.hypot(gx - px, gy - py) < r * 0.99, 0.004, gz)
    # its foot is a line and not a stair of cells: the points just outside are drawn in to the line
    down, along = np.gradient(inside, cell)
    steep = np.maximum(down ** 2 + along ** 2, 0.2)
    out = inside < 0
    near = out & (inside > -1.6 * cell * np.sqrt(steep))
    gx, gy = np.where(near, gx - inside * along / steep, gx), np.where(near, gy - inside * down / steep, gy)
    gz = np.where(out, 0.0015, np.maximum(gz, 0.0015))
    ny, nx = gx.shape
    k = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
    faces = np.stack([k, k + nx, k + nx + 1, k + 1], axis=1)
    lost, dry = (out & ~near).ravel(), out.ravel()
    faces = faces[~lost[faces].any(axis=1) & ~dry[faces].all(axis=1)]
    if stage.now.flip is not None:
        faces = faces[:, ::-1]
    beaten(x - 0.13, y - 0.12, w + 0.26, d + 0.24, m, salt=salt + 3, soft=0.42)
    with works():
        cloud(np.stack([gx, gy, gz], axis=-1).reshape(-1, 3), faces, m, smooth=True, name='bank')


def mouth(x, y, z, r, inside='crust', seed=0):
    """The mouth of a vat, level with the mud it stands in: a thick rim, daubed round, and black depth, or the mash in it."""
    c = rng(f'mouth{x:.2f}{y:.2f}')
    with works():
        lathe(x, y, [(r * 1.0, -0.066), (r * 1.46, -0.010), (r * 1.32, 0.006), (r * 1.15, 0.015), (r * 1.02, 0.013), (r * 0.98, -0.064)], 'ages-bank', z, n=24, squash=c.uniform(0.95, 1), turn=c.uniform(0, 90))
        lathe(x, y, [(r * 0.95, -0.062), (r * 1.09, -0.004), (r * 1.07, 0.018), (r * 0.98, 0.024), (r * 0.88, 0.018), (r * 0.82, -0.012), (r * 0.74, -0.058)], 'ages-vat', z, n=24)
        lathe(x, y, [(r * 0.85, -0.050), (r * 0.80, -0.012), (r * 0.72, -0.034), (r * 0.42, -0.045), (0.003, -0.047)], 'ages-crust', z, n=22)
        if inside == 'crust':
            strew(x, y - r * 0.1, r * 0.5, r * 0.4, 9, 'ages-ash', 0.009, on=lambda i, j: z - 0.044, salt=seed)
        elif inside == 'mash':
            lathe(x, y, [(r * 0.86, 0), (r * 0.5, 0.0015), (0.003, 0.002)], 'ages-mash', z - 0.004, n=22)
            strew(x + r * 0.2, y - r * 0.1, r * 0.52, r * 0.45, 26, 'chaff', 0.0065, on=lambda i, j: z - 0.003, salt=seed)
        elif inside == 'lid':                       # covered with a mat and a weight on it
            lathe(x, y, [(r * 1.16, 0), (r * 1.1, 0.006), (0.003, 0.010)], 'reedgrey', z + 0.021, n=18, turn=c.uniform(0, 40))
            ball(x + r * 0.2, y, z + 0.036, r * 0.24, 'rock', rz=0.012, n=9, rough=0.15, seed=seed)


def stoke_hole(x, y, wide=0.040, high=0.044, fire=False, out=0.13):
    """A hole at the foot of the works through which the fire is fed, framed with bars of clay, and the ash raked out of it."""
    c = rng(f'stoke{x:.2f}{y:.2f}')
    box(x - wide / 2, y - 0.050, wide, 0.050, high, 'dark', bevel=0.004)
    for side in (-1, 1):
        rod((x + side * (wide / 2 + 0.007), y + 0.004, 0), (x + side * (wide / 2 + 0.004), y - 0.006, high + 0.006), 0.0085, c.choice(('breadburnt', 'breadpotred')), n=7)
    rod((x - wide / 2 - 0.016, y - 0.006, high + 0.010), (x + wide / 2 + 0.016, y - 0.007, high + 0.008), 0.0085, 'breadburnt', n=7)
    strew(x, y - 0.02, wide * 0.9, 0.012, 16, 'ages-crust', 0.010, on=lambda i, j: high + 0.014)
    with item():
        spill(x + c.uniform(-.02, .02), y + 0.050, out * c.uniform(0.40, 0.60), 'ages-ash', 0.006, squash=0.62, seed=1)
        strew(x, y + 0.045, out * 0.45, 0.05, 22, 'charcoal', 0.008)
        if c.random() < 0.6:                        # a branch pushed in, its far end already burning
            a = c.uniform(-0.07, 0.07)
            rod((x + a * 0.2, y - 0.02, 0.016), (x + a, y + c.uniform(0.10, 0.17), 0.010), 0.006, 'bark', r2=0.0075)
            rod((x + a * 0.2, y - 0.02, 0.017), (x + a * 0.45, y + 0.022, 0.0155), 0.0066, 'charcoal')
    if fire:
        from nile.props import _fire
        with working():
            ball(x, y - 0.002, 0.012, 0.03, 'fire' if _fire() else 'red', rx=wide * 0.42, ry=0.010, rz=0.015, n=8)


def bare_vat(x, y, r, h=0.115, bars=15, broken=0.0):
    """A vat where the bank has been opened: the pot, narrow below, and the ring of fire bars of clay leaning on it."""
    lathe(x, y, [(r * 0.30, 0), (r * 0.62, h * 0.30), (r * 0.88, h * 0.66), (r, h * 0.97), (r * 1.02, h), (r * 0.88, h), (r * 0.80, h * 0.86)], 'ages-vat', n=22)
    lathe(x, y, [(r * 0.86, 0), (0.003, -0.002)], 'ages-crust', h * 0.88, n=18)
    c = rng(f'bars{x:.2f}{y:.2f}')
    for i in range(bars):
        a = math.tau * (i + c.uniform(-0.2, 0.2)) / bars
        if c.random() < broken:
            continue
        rod((x + r * 1.75 * math.cos(a), y + r * 1.75 * math.sin(a), 0.004), (x + r * 1.02 * math.cos(a), y + r * 1.02 * math.sin(a), h * 0.92), 0.0115, c.choice(('breadpotred', 'breadburnt', 'red', 'breadpot')), r2=0.010, n=7)


def firewood(x, y, turn=8, salt=0):
    """Acacia branches cut for the stoke holes, and brushwood to light them with."""
    a = math.radians(turn)
    c = rng(f'wood{x:.2f}{salt}')
    for i in range(9):
        off, up = (i % 4 - 1.5) * 0.034, 0.014 + 0.024 * (i // 4)
        long = c.uniform(0.13, 0.19)
        px, py = x - off * math.sin(a), y + off * math.cos(a)
        rod((px - long * math.cos(a), py - long * math.sin(a), up), (px + long * math.cos(a), py + long * math.sin(a), up + 0.006), c.uniform(0.010, 0.015), c.choice(('bark', 'barkpale')), r2=0.009)
    brush(x + 0.05, y + 0.12, 0.26, 0.09, 0.07, 46, turn + 10, salt=salt)


def pot_pit(x, y, r=0.26, salt=0):
    """Tall jars for the beer, fired in an open pit beside the works: ash, sherds, and what is ready to be taken out."""
    spill(x, y, r * 1.25, 'ages-ash', 0.010, squash=0.8, seed=salt)
    spill(x, y, r * 0.95, 'ages-crust', 0.014, squash=0.78, seed=salt + 1)
    c = rng(f'pit{x:.2f}{salt}')
    for i in range(11):
        a, q = i * 2.4 + c.uniform(-0.2, 0.2), r * 0.62 * math.sqrt(i / 11)
        lying_jar(x + q * math.cos(a), y + q * math.sin(a) * 0.8, c.uniform(1.0, 1.25), c.choice(('pot', 'pot', 'town-blacktop')), turn=c.uniform(-60, 60), z=0.012 + 0.045 * (i < 4))
    sherds(x + 0.02, y + r * 0.62, r * 1.1, r * 0.4, 46, salt=salt, size=0.024)


def sieve_jar(x, y):
    """A wide pot with a basket sieve on it, through which the beer runs off, and the wet grain thrown out beside it."""
    lathe(x, y, [(0.045, 0), (0.075, 0.045), (0.082, 0.095), (0.072, 0.115), (0.060, 0.112)], 'pot', n=20)
    lathe(x, y, [(0.030, 0), (0.060, 0.022), (0.068, 0.030), (0.054, 0.022)], 'basket', 0.108, n=18)
    lathe(x, y, [(0.052, 0), (0.003, 0.010)], 'ages-mash', 0.126, n=14)
    strew(x + 0.13, y + 0.05, 0.07, 0.05, 60, 'ages-mash', 0.010)


@model('bakeryVats', 3, 2, variants=2, uneven=0.9, site='own', margin=(0.3, 0.7, 0.8, 0.3))
def bakery_vats():
    """Mission 2: beer and gruel cooked in great clay vats that stand in a platform of mud, as dug up at Hierakonpolis: one
    works had sixteen of them, others six. In the open, no house; the excavators leave open what gave shade."""
    v = variant()
    step = building()
    if v == 0:
        rows = ((0.47, (0.46, 0.77, 1.07, 1.37, 1.66)), (0.75, (0.33, 0.62, 0.91, 1.21, 1.51, 1.79)), (1.03, (0.47, 0.76, 1.06, 1.36, 1.65)))
        places = ((0.14, 0.26, 1.84, 1.02, tuple((x + 0.02 * math.sin(7 * x + 9 * y), y + 0.022 * math.sin(5 * x + y)) for y, xs in rows for x in xs)),)
        pit_at, wood, jars_at, sieve_at = (2.48, 0.62), (2.30, 1.62), ((2.14, 1.10), (2.26, 1.16), (2.40, 1.12)), (0.42, 1.72)
        fence = ((0.10, 1.10), (0.08, 0.20), (0.86, 0.10), (1.66, 0.13))
        holes = (0.40, 0.72, 1.02, 1.36, 1.66)
    else:
        places = ((0.16, 0.30, 0.98, 0.76, ((0.38, 0.53), (0.65, 0.49), (0.91, 0.55), (0.42, 0.82), (0.68, 0.79), (0.93, 0.83))),
                 (1.52, 0.44, 1.28, 0.74, ((1.78, 0.65), (2.05, 0.61), (2.32, 0.66), (2.58, 0.63), (1.70, 0.93), (1.98, 0.90), (2.27, 0.95), (2.55, 0.91))))
        pit_at, wood, jars_at, sieve_at = (0.60, 1.60), (1.36, 1.74), ((1.28, 0.62), (1.36, 0.76), (1.24, 0.84)), (2.36, 1.70)
        fence = ((1.40, 0.16), (2.20, 0.14), (2.90, 0.24), (2.92, 0.92))
        holes = (0.34, 0.66, 0.96, 1.78, 2.12, 2.46)
    kinds = ('mash', 'crust', 'mash', 'lid', 'crust', 'mash', 'mash', 'crust', 'lid', 'mash', 'crust', 'mash', 'mash', 'lid', 'crust', 'mash')
    if step is not None:
        with only('site'):
            for x, y, w, d, vats in places:          # vats set up one after another, and the mud packed round them
                for i, (px, py) in enumerate(vats):
                    if i < len(vats) * (step + 0.6) / 3.2:
                        bare_vat(px, py, 0.074, bars=0)
                if step >= 2:
                    raised(x, y, w * (0.45 if step == 2 else 0.8), d, 0.072, salt=v)
            spill(wood[0], wood[1], 0.22, 'clay', 0.09 - 0.015 * step, seed=3)
            sherds(wood[0] + 0.34, wood[1] - 0.05, 0.14, 0.10, 40, size=0.03)
            for i, (x, y) in enumerate(jars_at):
                jar(x, y, 1.0, 'pot')
            if step in (1, 2):
                folk(wood[0], wood[1] - 0.10, 'tread', 's', wear='loin', who='early-man')
                folk(places[0][0] + places[0][2] * 0.6, places[0][1] + places[0][3] + 0.14, 'lay', 'n', wear='loin', who='early-man')
        return
    z = 0.072
    for k, (x, y, w, d, vats) in enumerate(places):
        if state() == 'hurt':                       # one end has been washed out: its vats stand bare in the mud
            w -= 0.36 + 0.04 * k
            bare = [p for p in vats if p[0] > x + w - 0.09]
            vats = [p for p in vats if p not in bare]
            for px, py in bare:
                bare_vat(px, py, 0.074, bars=0)
            spill(x + w + 0.12, y + d * 0.55, 0.34, 'ages-bank', 0.03, squash=1.1, seed=k)
            sherds(x + w + 0.16, y + d * 0.80, 0.20, 0.12, 40, salt=k, size=0.03)
        wide = [0.074 + 0.009 * math.sin(i * 2.1 + v) for i in range(len(vats))]
        beaten(x - 0.12, y + d - 0.16, w + 0.24, 0.50, 'ages-ash', salt=k + 5, soft=1.0)
        raised(x, y, w, d, z, salt=v * 3 + k, mouths=[(px, py, r) for (px, py), r in zip(vats, wide)])
        for i, ((px, py), r) in enumerate(zip(vats, wide)):
            mouth(px, py, z, r, kinds[(i * 5 + k * 3) % 16], seed=i)
        # the low wall along the front, of sherds and mud, with the marks of the hands that smeared it
        front = y + d + 0.012
        cuts = [q for q in holes if x < q < x + w]
        ends = [x + 0.02] + [q + s * 0.030 for q in cuts for s in (-1, 1)] + [x + w - 0.02]
        for a, b in zip(ends[::2], ends[1::2]):
            if b - a > 0.05:
                mudwall([(a, front), ((a + b) / 2, front + 0.008), (b, front)], 0.086, 0.052, 'ages-bank', salt=k + round(a * 9), wander=0.008)
                scattered((a + b) / 2, front + 0.036, 16, (b - a) * 0.45, 0.022, 'breadpotred', z=0.012, h=0.03, name='studs', squash=0.08, flat=0.9)
        for i, q in enumerate(cuts):
            stoke_hole(q, front + 0.004, fire=i % 2 == 0)
    with fragile():
        matfence(fence, 0.24, coat=0.1, salt=v)
    with item():
        pot_pit(*pit_at, salt=v)
        firewood(*wood, turn=(6, -8)[v], salt=v)
        for i, (x, y) in enumerate(jars_at):
            jar(x, y, 1.15, ('pot', 'town-blacktop', 'pot')[i])
        sieve_jar(*sieve_at)
        basket(sieve_at[0] + 0.30, sieve_at[1] + 0.04, 0.06, 0.055, full='grain')
        bowl(sieve_at[0] + 0.16, sieve_at[1] - 0.08, 0.036, 'town-blacktop')
        stirrer = places[0]
        rod((stirrer[0] + 0.10, stirrer[1] + stirrer[3] + 0.16, 0.010), (stirrer[0] + 0.56, stirrer[1] + stirrer[3] + 0.20, 0.014), 0.008, 'wood')
    with working():
        x, y, w, d, vats = places[-1]
        folk(holes[-1] + 0.02, y + d + 0.17, 'stoke', 'n', wear='loin', who='early-man')
        x, y, w, d, vats = places[0]
        folk(holes[1] + 0.12, y + d + 0.13, 'stir', 'n', wear='loin', who='early-man')
        folk(sieve_at[0] - 0.13, sieve_at[1], 'sieve', 'e', woman=True, who='early-woman')
        folk(jars_at[1][0], jars_at[1][1] + 0.28, 'head', 'n', holds='jar', wear='loin', who='early-man', phase=0.2)
        folk(wood[0] - 0.30, wood[1] - 0.02, 'head', 'w', holds='jar', wear='loin', who='early-man', phase=0.7)
    for x, y, w, d, vats in places:
        for t in ((0.18, 0.5, 0.82) if len(places) == 1 else (0.3, 0.72)):
            smoke(x + w * t, y + d * 0.55, z + 0.03, 0.55)


@model('bakeryBank', 3, 2, variants=2, uneven=0.9, site='own', margin=(0.3, 0.7, 0.8, 0.3))
def bakery_bank():
    """Mission 3: long low banks of mud side by side, each with a double row of vats eighty centimetres apart, as dug up at
    Abydos; the clay bars that hold the vats show only where a bank has broken open."""
    v = variant()
    step = building()
    z, r = 0.070, 0.056
    if v == 0:
        banks = ((0.06, 0.20, 2.88, 0.56, 16, 0), (0.06, 1.14, 1.88, 0.54, 10, 0))
        bin_at, jars_at, wood, sieve_at = (2.66, 1.24), ((2.20, 1.20), (2.31, 1.26), (2.20, 1.34), (2.32, 1.40)), (2.46, 1.78), (2.16, 1.70)
        fence = ()
    else:
        banks = ((0.06, 0.32, 2.20, 0.56, 12, 0), (0.62, 1.22, 2.30, 0.54, 13, 3))
        bin_at, jars_at, wood, sieve_at = (2.64, 0.50), ((2.42, 0.80), (2.54, 0.84), (2.66, 0.86), (2.78, 0.82)), (0.32, 1.80), (0.30, 1.34)
        fence = ((0.08, 0.14), (0.80, 0.10), (1.62, 0.13))
    kinds = ('mash', 'crust', 'mash', 'mash', 'lid', 'crust', 'mash')

    def vats(bank):                                 # the second row stands in the gaps of the first
        x, y, w, d, n, _ = bank
        return [(x + 0.13 + 0.174 * i + 0.087 * j + 0.006 * math.sin(i * 5 + j), y + d * (0.31, 0.70)[j]) for j in (0, 1) for i in range(n - j)]
    if step is not None:
        with only('site'):
            for k, bank in enumerate(banks):
                x, y, w, d, n, _ = bank
                here = vats(bank)
                ready = n * max(0, step - 0.4 - 0.5 * k) / 2.3
                closed = n * max(0, step - 1.5 - 0.5 * k) / 1.9
                spots = [(px, py) for px, py in here if (px - x) / 0.174 < ready]
                if closed > 1.5:
                    long = min(w, closed * 0.174)
                    low = [(px, py, r) for px, py in spots if px < x + long - 0.04]
                    raised(x, y, long, d, z, salt=k + 3 * v, mouths=low)
                    for px, py, q in low:
                        mouth(px, py, z, q, 'crust')
                    spots = [p for p in spots if p[0] >= x + long - 0.04]
                for px, py in spots:
                    bare_vat(px, py, r, 0.10, bars=12 if step > 0 else 0, broken=0.1)
            spill(wood[0], wood[1] - 0.12, 0.20, 'clay', 0.09 - 0.015 * step, seed=3)
            for i in range(9 - 2 * step):           # fire bars, ready baked
                rod((bin_at[0] - 0.14, bin_at[1] + 0.03 * i, 0.012), (bin_at[0] + 0.02, bin_at[1] + 0.03 * i + 0.008, 0.014), 0.0115, 'breadpotred', n=7)
            if step in (1, 2):
                folk(wood[0], wood[1] - 0.24, 'tread', 's', wear='loin', who='early-man')
                folk(banks[0][0] + 1.4, banks[0][1] + banks[0][3] + 0.13, 'lay', 'n', wear='loin', who='early-man')
        return
    for k, bank in enumerate(banks):
        x, y, w, d, n, open_ = bank
        if state() == 'hurt':                       # what the water has taken: another piece of each bank
            open_ += (4, 2)[k]
        here = vats(bank)
        shut = [(px, py) for px, py in here if px < x + w - 0.06 - open_ * 0.174]
        beaten(x - 0.05, y + d - 0.14, w + 0.10, 0.48, 'ages-ash', salt=k + 7, soft=1.0)
        raised(x, y, w - open_ * 0.174, d, z, salt=k + 3 * v, slope=0.06, wander=0.020, mouths=[(px, py, r) for px, py in shut], round_=0.12)
        for i, (px, py) in enumerate(shut):
            mouth(px, py, z, r * (1 + 0.05 * math.sin(i * 2.3)), kinds[(i * 3 + k) % 7], seed=i)
        for px, py in here:                         # where the bank has fallen: the pots bare, their bars red and black
            if (px, py) not in shut:
                bare_vat(px, py, r, 0.10, broken=0.35)
        if open_:
            ex = x + w - open_ * 0.087
            scattered(ex, y + d * 0.55, 60, 0.30, 0.034, 'breadpotred', h=0.02, name='bars', squash=0.75)
            spill(ex, y + d * 0.55, 0.30, 'ages-ash', 0.010, squash=0.8, seed=4)
        holes = [px for px, py in shut if py > y + d * 0.5]
        front = y + d + 0.004
        for i, px in enumerate(holes):
            if i % 2 == 0:
                stoke_hole(px + 0.087, front, 0.036, 0.044, fire=i % 4 == 0, out=0.10)
    with core():
        house_bin(*bin_at, 0.165, 0.34, 1)
    if fence:
        with fragile():
            matfence(fence, 0.24, coat=0.15, salt=v)
    with item():
        for i, (x, y) in enumerate(jars_at):
            tall_jar(x, y, (1.15, 1.0, 1.08, 1.12)[i], 'potpale' if i % 2 else 'pot', lid='mudblack' if i != 1 else None)
        firewood(*wood, turn=(4, 88)[v], salt=v + 2)
        sieve_jar(*sieve_at)
        bowl(sieve_at[0] + 0.02, sieve_at[1] + 0.16, 0.036, 'pot')
        basket(bin_at[0] - 0.02, bin_at[1] + 0.27, 0.055, 0.05, full='grain')
        a = banks[0]
        rod((a[0] + a[2] * 0.40, a[1] + a[3] + 0.20, 0.010), (a[0] + a[2] * 0.40 + 0.46, a[1] + a[3] + 0.17, 0.014), 0.008, 'wood')
        jars([(a[0] + a[2] - 0.10, a[1] + a[3] + 0.16), (a[0] + a[2] - 0.22, a[1] + a[3] + 0.20)], 'potpale', 1.1)
    with working():
        a, b = banks[0], banks[1]
        folk(a[0] + 0.62, a[1] + a[3] + 0.16, 'stoke', 'n', wear='loin')
        folk(a[0] + 1.60, a[1] + a[3] + 0.11, 'stir', 'n', wear='loin')
        folk(b[0] + 0.96, b[1] + b[3] + 0.15, 'stoke', 'n', wear='loin')
        folk(sieve_at[0] - 0.13, sieve_at[1] + 0.02, 'sieve', 'e', wear='loin')
        folk(a[0] + a[2] - 0.42, a[1] + a[3] + 0.24, 'head', 'w', holds='jar', wear='loin', phase=0.2)
        folk(bin_at[0] - 0.02, bin_at[1] + 0.42, 'scoop', 'n', woman=True, who='early-woman')
    for x, y, w, d, n, open_ in banks:
        for t in (0.12, 0.38, 0.64, 0.88)[:4 if w > 2.5 else 3]:
            smoke(x + (w - open_ * 0.174) * t, y + d * 0.5, z + 0.03, 0.45)


# ---------------------------------------------------------------- pots built by hand and fired in the open

def firing_heap(x, y, r, h, salt=0):
    """Pots in layers with straw and brushwood, covered over with mud and broken pots. It smokes for a day and a night."""
    spill(x, y, r * 1.75, 'ages-ash', 0.008, squash=0.82, seed=salt)
    spill(x + r * 0.1, y + r * 0.30, r * 1.30, 'ages-crust', 0.007, squash=0.74, seed=salt + 1)
    on = mound([(x, y, r, r * 0.88, h), (x - r * 0.34, y + r * 0.12, r * 0.58, r * 0.52, h * 0.84), (x + r * 0.36, y - r * 0.10, r * 0.52, r * 0.48, h * 0.78)], 'ages-bank', 0.009, salt=salt, cell=0.017)
    for k, (m, n) in enumerate((('potbuff', 75), ('potdry', 70), ('breadpotred', 38), ('potblack', 45))):
        sherds(x, y, r * 0.95, r * 0.82, n, on=on, m=own(m), salt=salt + 3 * k, size=0.027)
    c = rng(f'draws{x:.2f}{salt}')
    for i in range(9):                              # holes by which it draws, sooty round the edge
        a, q = i * 2.4 + c.uniform(-0.3, 0.3), r * (0.30 + 0.06 * i)
        px, py = x + q * math.cos(a), y + q * math.sin(a) * 0.86
        strew(px, py, 0.034, 0.028, 26, 'ages-crust', 0.010, on=on, salt=i)
        ball(px, py, on(px, py) + 0.001, 0.013, 'dark', rz=0.004, n=8)
    return on


def heap_set(x, y, r, rows_=3, salt=0):
    """The next load: pots set close together on straw, one layer on the other, not covered yet."""
    straw(x - r * 1.3, y - r, r * 2.6, r * 2.0, 260, 0.05, 'fab-straw')
    c = rng(f'set{x:.2f}')
    spots = []
    for k in range(rows_):
        q = r * (0.92 - 0.30 * k)
        n = max(3, round(math.tau * q / 0.072))
        for ring in range(max(1, round(q / 0.07))):
            t = q - ring * 0.072
            m = max(1, round(math.tau * t / 0.074))
            spots += [(x + t * math.cos(math.tau * (i + 0.5 * k) / m) + c.uniform(-.006, .006), y + 0.86 * t * math.sin(math.tau * (i + 0.5 * k) / m), 0.012 + 0.052 * k, c.uniform(0.66, 0.82), c.uniform(-12, 12), c.uniform(0, 360)) for i in range(m)]
    turned(spots, over(ROUNDJAR), 'potdry')
    stalks(x, y, r * 1.1, r * 0.95, 150, 'fab-straw', 0.06)
    brush(x + r * 0.9, y + r * 0.9, 0.30, 0.10, 0.07, 60, -14, salt=salt)


def low_stand(x, y, size=0.75):
    """A small round stand of clay on which a pot is turned slowly by hand, and a pot on it, half built up."""
    lathe(x, y, [(0.030, 0), (0.022, 0.022), (0.020, 0.030)], 'mudplain', n=14)
    lathe(x, y, [(0.048, 0), (0.052, 0.004), (0.050, 0.012), (0.044, 0.014)], 'mudplain', 0.030, n=20)
    turned([(x, y, 0.044, size)], ROUNDJAR[:4] + [(0.036, 0.046)], 'potwet')


def clay_coils(x, y, turn=0, salt=0):
    """Rolls of clay laid ready on an old mat, a bowl of water beside them, and the stone with which a wall is beaten thin."""
    mat(x, y, 0.27, 0.18, turn, 'reedx')
    c = rng(f'coils{x:.2f}{salt}')
    for i in range(5):
        off = -0.055 + 0.026 * i
        tube([(x - 0.085 + 0.043 * k, y + off + 0.005 * math.sin(k * 1.9 + i), 0.012) for k in range(5)], 0.0085 * c.uniform(0.9, 1.15), 'crafts.potwet', n=7)
    lathe(x + 0.17, y + 0.02, [(0.018, 0), (0.036, 0.018), (0.040, 0.026), (0.030, 0.022), (0.004, 0.012)], 'pot', n=16)
    ball(x + 0.10, y + 0.10, 0.012, 0.017, 'granite', rz=0.010, n=9)


def boulders(spots, salt=0):
    for i, (x, y, r) in enumerate(spots):
        ball(x, y, r * 0.26, r, 'rock', ry=r * 0.8, rz=r * 0.62, n=14, rough=0.16, seed=salt + i)


@model('potterEarly', 2, 2, variants=2, uneven=0.9, site='own', margin=(0.3, 0.6, 0.7, 0.3))
def potter_early():
    """Missions 2 to 5: no wheel that spins and no kiln like a tower. Pots are built up by hand from rolls of clay, some on a
    low stand turned slowly, and fired in a heap on the ground. Nothing here has a roof."""
    v = variant()
    if v == 0:
        burning, spent, next_ = (0.50, 0.52, 0.27, 0.165), (1.50, 0.44), (1.04, 0.46, 0.15)
        clay_at, trodden, jar_at = (0.40, 1.52, 0.27, 0.13), (0.80, 1.30), (0.84, 1.62)
        stand, coils_at = (1.22, 1.52), (1.54, 1.70)
        wet, dry = (1.22, 0.96), (1.40, 1.16)
        fence, stones = ((0.10, 0.92), (0.08, 0.30), (0.40, 0.12), (0.92, 0.10)), ((1.84, 0.20, 0.10), (1.92, 0.36, 0.06))
        fuel, ribs_at, fired = (0.20, 1.12, 82), (1.74, 0.86), (1.22, 0.74)
    else:
        burning, spent, next_ = (1.44, 0.54, 0.28, 0.17), (0.52, 0.40), (0.98, 0.52, 0.14)
        clay_at, trodden, jar_at = (1.52, 1.58, 0.26, 0.13), (1.14, 1.40), (1.12, 1.70)
        stand, coils_at = (0.66, 1.56), (0.30, 1.72)
        wet, dry = (0.22, 0.94), (0.24, 1.16)
        fence, stones = ((1.08, 0.12), (1.60, 0.10), (1.92, 0.26), (1.94, 0.90)), ((0.14, 0.18, 0.09), (0.26, 0.10, 0.05), (0.12, 0.32, 0.05))
        fuel, ribs_at, fired = (1.78, 1.14, 96), (1.06, 0.92), (0.62, 0.72)
    step = building()
    ring = ('clayheap', 'mudwet')
    if step is not None:
        if step > 0:                                # the pit for the clay is dug first
            hollow(*clay_at, 0.02 + 0.015 * step, ring, floor=0.75)
        with only('site'):
            boulders(stones)
            spill(clay_at[0] + 0.05, clay_at[1] - 0.30, 0.18, 'earth', 0.02 + 0.02 * step, seed=2)
            if step >= 1:
                for i, (x, y) in enumerate(fence[:2 + step]):
                    rod((x, y, 0), (x, y, 0.25), 0.013, 'woodup')
                brush(fuel[0], fuel[1], 0.34, 0.12, 0.08, 90, fuel[2])
            if step >= 2:
                ring_of_stones(clay_at[0], clay_at[1], clay_at[2] + 0.05, clay_at[3] + 0.04, 17)
                heap(trodden[0], trodden[1], 0.11, 0.09, 'clay', rough=0.08, seed=4)
                sunk_jar(*jar_at, 0.05)
                matfence(fence[:step], 0.24, coat=0.1, salt=v)
            if step in (1, 2):
                folk(clay_at[0] + 0.36, clay_at[1] - 0.08, 'hoe', 'w', wear='loin', holds='hoe', who='early-man')
                folk(fence[1][0] + (0.2 if v == 0 else -0.2), fence[1][1] + 0.16, 'bundle', 'n', wear='loin', who='early-man')
        return
    hollow(*clay_at, 0.05, ring, floor=0.75)
    stain(trodden[0], trodden[1], 0.34, 0.26, 'clayheap', 0.75)
    stain(stand[0], stand[1] + 0.02, 0.26, 0.18, 'clayheap', 0.45)
    with core():
        firing_heap(*burning, salt=v)
    matfence(fence, 0.24, coat=0.12, salt=v)
    with item():
        boulders(stones)
        ring_of_stones(clay_at[0], clay_at[1], clay_at[2] + 0.05, clay_at[3] + 0.04, 17)
        heap(trodden[0], trodden[1], 0.12, 0.10, 'clay', rough=0.07, seed=4)
        sunk_jar(*jar_at, 0.052)
        # the last fire: ash and broken pots, and what came out of it whole
        spill(spent[0], spent[1], 0.34, 'ages-ash', 0.012, squash=0.78, seed=5)
        spill(spent[0] - 0.02, spent[1] + 0.02, 0.22, 'ages-crust', 0.012, squash=0.74, seed=6)
        for k, (m, n) in enumerate((('breadpotred', 48), ('potbuff', 46), ('potblack', 30))):
            sherds(spent[0], spent[1], 0.28, 0.20, n, m=own(m), salt=3 + k, size=0.030)
        turned([(spent[0] + 0.15 * math.cos(a) * q, spent[1] + 0.11 * math.sin(a) * q, 0.012, 0.8, 70 * (i % 3 == 0), 40 * i) for i, (a, q) in enumerate(((0.3, 1), (1.5, 0.8), (2.6, 1.1), (3.9, 0.9), (5.0, 0.6), (5.8, 1.2), (0, 0)))], ROUNDJAR, 'potred')
        turned(rows(fired[0], fired[1], 5, 2, 0.088, 0.086, 4 + v), over(ROUNDJAR), 'potred')
        turned(rows(fired[0] + 0.46, fired[1] + 0.02, 2, 2, 0.092, 0.09, 6), over(ROUNDJAR), 'potbuff')
        heap_set(*next_, salt=v)
        turned(rows(wet[0], wet[1], 7, 2, 0.086, 0.088, 1 + v), ROUNDJAR, 'potwet')
        turned(rows(dry[0], dry[1], 5, 2, 0.10, 0.10, 2 + v, size=(0.9, 1.3)), ROUNDJAR, 'potdry')
        turned(rows(dry[0] - 0.16, dry[1] + 0.02, 1, 2, 0.1, 0.11, 7), DISH, 'potdry')
        low_stand(*stand)
        clay_coils(*coils_at, turn=(8, -6)[v])
        turned([(stand[0] + 0.02, stand[1] - 0.18, 0, 0.9), (stand[0] + 0.12, stand[1] - 0.16, 0, 0.75)], ROUNDJAR, 'potwet')
        grass_bundles(fuel[0], fuel[1], 3, fuel[2], 0.26)
        ribs(ribs_at[0], ribs_at[1], 30, 0.36, (78, 8)[v], 0.05, 0.05)
    with working():
        folk(stand[0] - 0.13, stand[1] + 0.02, 'turn', 'e', wear='loin', who='early-man')
        folk(coils_at[0] - 0.02, coils_at[1] + 0.17, 'knead', 'n', wear='loin', who='early-man')
        folk(trodden[0], trodden[1] + 0.02, 'tread', 's', wear='loin', who='early-man', phase=0.2)
        folk(burning[0] + (0.40 if v == 0 else -0.40), burning[1] + 0.22, 'stoke', 'w' if v == 0 else 'e', wear='loin', who='early-man')
        folk(fired[0] + 0.30, fired[1] + 0.16, 'hands', 'n', holds='jar', wear='loin', who='early-man')
    smoke(burning[0], burning[1], burning[3] + 0.02, 1.1)
