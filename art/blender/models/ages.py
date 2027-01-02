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
from nile.props import _fire as glow
from models.crafts import BASIN, DISH, EWER, ROUNDJAR, balance, blade, chips, embers, grass_bundles, hollow, mat_on_roof, over, own, pipe, ring_of_stones, rows, stain, turned
from models.fabric import brush, lying_jar, mat, matfence, mound, mudwall, ribs, sherds, stalks, strew, sunk_jar, thorns
from models.food import LIFT, building, chance, folk, grain_cone, grain_sack, measure, pit, scattered, spill, straw
from models.stores import full_sack, rolled_mats, sealed, store_jars

custom('ages-bin', base='#a08c70', shade='#837058', light='#b5a287', kind='earth', bump=0.9, grain=9)             # mud laid on by hand, not brick
custom('ages-binold', base='#94816a', shade='#786652', light='#aa977d', kind='earth', bump=1.0, grain=8)
custom('ages-floor', base='#b7a07c', shade='#9f8763', light='#c8b492', bump=0.35, grain=9)                        # earth beaten hard and swept
custom('ages-ash', base='#ab9f8d', shade='#867b6b', light='#cabfae', bump=0.8, grain=15)                          # white and grey ash
custom('ages-soot', base='#74675a', shade='#5b4f44', light='#8a7d6f', bump=0.6, grain=12)                        # where a fire burnt again and again
custom('ages-mended', base='#8f7859', shade='#7a6448', light='#a28a69', bump=0.7, grain=8)                       # mud plaster that is not dry yet
custom('ages-ashbed', base='#8f8576', shade='#786e60', light='#a39988', bump=0.4, grain=9)                       # fine ash trodden into the earth
custom('ages-crust', base='#2f2825', shade='#201b19', light='#453c37', bump=1.0, grain=26)                       # what boiled dry in the vats, black and cracked
custom('ages-vat', base='#8d5f47', shade='#694534', light='#a87a5f', bump=0.6, grain=18)
custom('ages-mash', base='#a68457', shade='#8a6a41', light='#c3a274', bump=0.7, grain=30)                         # crushed grain and water, warm
custom('ages-crucible', base='#d3bb97', shade='#b59b77', light='#e4d0b0', bump=0.35, grain=30)                    # thick clay baked pale by the fire in it
custom('ages-lid', base='#c4a886', shade='#a68a69', light='#d8bf9d', bump=0.35, grain=30)
custom('ages-bank', base='#957f64', shade='#77634d', light='#ab967a', kind='earth', bump=1.0, grain=10)           # mud over clay bars and sherds


# ---------------------------------------------------------------- parts

def beaten(x, y, w, d, m='ages-floor', salt=0, soft=0.62, high=0.0022, holes=()):
    """Ground trodden and swept until it is smooth. It has no edge: it runs out raggedly into the loose earth around it.
    `holes`: circles (x, y, radius) that it leaves open."""
    if not stage.wanted():
        return
    nx, ny = max(12, round(w / 0.026)), max(12, round(d / 0.026))
    gx, gy = np.meshgrid(np.linspace(x, x + w, nx), np.linspace(y, y + d, ny))
    half = min(w, d) / 2                            # a long one is a strip with round ends, not an oval
    u, v = np.maximum(np.abs(gx - x - w / 2) - w / 2 + half, 0) / half, np.maximum(np.abs(gy - y - d / 2) - d / 2 + half, 0) / half
    far = (u ** 2.4 + v ** 2.4) ** (1 / 2.4)
    share = ramp(1.0 - far + 0.13 * swell(gx, gy, 0.42, salt) * ramp(far, 0.3, 0.8) + 0.05 * swell(gx, gy, 0.12, salt + 1), 0.0, soft) * ramp(1.0 - far, 0.0, 0.16)
    k = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
    faces = np.stack([k, k + nx, k + nx + 1, k + 1], axis=1)
    for hx, hy, hr in holes:
        faces = faces[(np.hypot(gx.ravel()[faces] - hx, gy.ravel()[faces] - hy) > hr).all(axis=1)]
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


def sheaf(x, y, turn=0, z=0.0, long=0.17):
    """Emmer as it came from the field: a handful cut half way up the stalk, tied with a few of its own stalks, the ears at one end."""
    c = rng(f'sheaf{x:.2f}{y:.2f}')
    a = math.radians(turn)

    def at(u, w, up):
        return x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a), z + up
    straws, heads = [], []
    for i in range(30):
        t, q = i * 2.4, 0.021 * math.sqrt((i + 0.5) / 30)
        w, up = q * math.cos(t), 0.022 + 0.8 * q * math.sin(t)
        end = (0.5 + c.uniform(-0.05, 0.05)) * long
        top = at(end, w * 2.1, max(0.007, 0.022 + (up - 0.022) * 1.7))
        straws.append((at(-0.5 * long + c.uniform(-0.008, 0.008), w * 1.3, up), top))
        heads.append((top, at(end + 0.030, w * 2.5 + c.uniform(-0.004, 0.004), max(0.006, up * 1.02))))
    reeds(straws, 'fab-straw', thick=0.0032, seed=f'straws{x:.2f}')
    reeds(heads, 'emmer', thick=0.0074, seed=f'heads{x:.2f}')
    lathe_at = at(-0.04 * long, 0, 0)
    tube([(lathe_at[0] - 0.024 * math.sin(a) * math.cos(k * math.tau / 12), lathe_at[1] + 0.024 * math.cos(a) * math.cos(k * math.tau / 12), z + 0.022 + 0.021 * math.sin(k * math.tau / 12)) for k in range(13)], 0.0030, 'thatch', n=5)


def trough_stone(x, y, turn=0):
    """A stone with a hollow, in which grain is pounded, and the chaff that jumped out of it."""
    lathe(x, y, [(0.062, 0), (0.070, 0.030), (0.062, 0.052), (0.044, 0.052), (0.030, 0.026), (0.003, 0.022)], 'rock', n=18, squash=0.9)
    lathe(x, y, [(0.040, 0), (0.003, 0.004)], 'emmer', 0.034, n=14)
    strew(x, y, 0.17, 0.13, 90, 'chaff', 0.010)


def pack(x, y, w, d, h, m, turn=0, layers=5):
    """Cloth or hides, folded, laid flat on one another and tied: two cords across and one along. It is soft: the folds show in its
    sides, the cords cut in, and its corners hang. x, y: its middle."""
    if not stage.wanted():
        return
    c, a = chance(f'pack{x:.2f}{y:.2f}'), math.radians(turn)
    n, up, inward = 88, layers * 6, 11
    t = (np.arange(n) + 0.5) * math.tau / n
    ox, oy = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** 0.40 * w / 2, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** 0.40 * d / 2
    ties = (-0.25 * w, 0.23 * w)
    slip, loose = c.uniform(-0.0045, 0.0045, (layers, 2)), c.uniform(0.965, 1.02, layers)

    def tight(u, v):
        return np.maximum(np.maximum(*(np.exp(-((u - q) / 0.011) ** 2) for q in ties)), np.exp(-(v / 0.010) ** 2))

    def top(u, v):
        p, q = np.minimum(1, np.abs(2 * u / w)), np.minimum(1, np.abs(2 * v / d))
        return h * (1.0 + 0.07 * (1 - p * p) * (1 - q * q) - 0.20 * (p * q) ** 5 + 0.03 * np.sin(31 * u + 47 * v) - 0.13 * tight(u, v))
    rows = []
    for k in range(up + 1):                         # the sides, fold upon fold
        z, fold = k / up, min(layers - 1, k * layers // up)
        part = (z * layers) % 1.0 if k < up else 1.0
        out = 1 - 0.060 * (1 - abs(math.sin(math.pi * part)) ** 0.5)
        out = (out * loose[fold] - 0.055 * tight(ox, oy)) * (1 - 0.05 * (z > 0.97))
        rows.append(np.stack([ox * out + slip[fold, 0], oy * out + slip[fold, 1], z * top(ox, oy)], axis=-1))
    for k in range(1, inward + 1):                  # and the top
        q = 0.95 * (1 - k / inward) ** 0.8
        u, v = ox * q + slip[-1, 0], oy * q + slip[-1, 1]
        rows.append(np.stack([u, v, top(u, v)], axis=-1))
    p = np.concatenate(rows)
    i = (np.arange(len(rows) - 1)[:, None] * n + np.arange(n)[None]).ravel()
    j = (np.arange(len(rows) - 1)[:, None] * n + (np.arange(n)[None] + 1) % n).ravel()
    faces = np.stack([i, j, j + n, i + n], axis=1)
    place = lambda q: np.stack([x + q[:, 0] * math.cos(a) - q[:, 1] * math.sin(a), y + q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a), q[:, 2]], axis=-1)  # noqa: E731
    cloud(place(p), faces[:, ::-1] if stage.now.flip is None else faces, m, smooth=True, name='pack')
    for q, across in ((ties[0], True), (ties[1], True), (0.0, False)):
        far = (d if across else w) / 2
        line = [(-0.968 * far, 0.004), (-0.968 * far, 0.5 * h), (-0.955 * far, 0.86 * h)] + [(s * far, None) for s in np.linspace(-0.90, 0.90, 9)] + [(0.955 * far, 0.86 * h), (0.968 * far, 0.5 * h), (0.968 * far, 0.004)]
        spots = np.array([((q, s) if across else (s, q)) + (float(top(*((q, s) if across else (s, q)))) + 0.0025 if z is None else z,) for s, z in line])
        tube([tuple(r) for r in place(spots)], 0.0036, 'rope', n=5)
    knot = place(np.array([(ties[0], 0.0, float(top(ties[0], 0.0)) + 0.005), (ties[0] + 0.022, 0.014, float(top(ties[0] + 0.02, 0.014)) + 0.003), (ties[0] - 0.006, 0.024, float(top(ties[0] - 0.006, 0.024)) + 0.003)]))
    ball(*knot[0], 0.0080, 'rope', rz=0.0055, n=8)
    for end in knot[1:]:
        rod(tuple(knot[0]), tuple(end), 0.0032, 'rope', n=5)


def slumped(x, y, r=0.110, h=0.196, way=60, m='ages-bin', full='emmer'):
    """A bin of mud that stood in water: one side of it has come down, and the grain has run out after it. `way`: where to (0 east,
    90 south)."""
    if not stage.wanted():
        return
    c, a0 = chance(f'slumped{x:.2f}{y:.2f}'), math.radians(way)
    n, rows = 60, 9
    t = np.arange(n) * math.tau / n
    fell = ramp(0.5 + 0.5 * np.cos(t - a0), 0.45, 0.80)
    high = h * (1 - 0.90 * fell) * (1 + 0.05 * np.sin(5 * t + 1) + 0.035 * np.sin(11 * t))
    at = lambda z: r * np.interp(z / h, (0, 0.06, 0.20, 0.42, 0.64, 0.82, 0.94, 1.0), (1.05, 1.02, 0.99, 0.93, 0.83, 0.69, 0.55, 0.48))  # noqa: E731
    skins = [(high * k / rows, 0.0) for k in range(rows + 1)] + [(high * (1 - k / rows) + 0.002, 0.016) for k in range(rows + 1)]
    p = np.concatenate([np.stack([x + (at(z) - thin) * np.cos(t), y + (at(z) - thin) * np.sin(t), z], axis=-1) for z, thin in skins])
    i = (np.arange(len(skins) - 1)[:, None] * n + np.arange(n)[None]).ravel()
    j = (np.arange(len(skins) - 1)[:, None] * n + (np.arange(n)[None] + 1) % n).ravel()
    faces = np.stack([i, j, j + n, i + n], axis=1)
    cloud(p, faces[:, ::-1] if stage.now.flip is None else faces, m, smooth=True, name='slumped')
    out = lambda q: (x + q * r * math.cos(a0), y + q * r * math.sin(a0))  # noqa: E731
    lathe(x - 0.2 * r * math.cos(a0), y - 0.2 * r * math.sin(a0), [(r * 0.84, 0), (r * 0.5, h * 0.20), (0.003, h * 0.26)], full, 0.012, n=26)
    spill(*out(1.25), r * 1.25, full, 0.030, squash=0.8, seed=4)
    spill(*out(1.15), r * 1.7, 'mudwet', 0.006, squash=0.8, seed=5)
    for k in range(9):                              # the wall itself, in lumps
        q, s = c.uniform(0.9, 2.1), a0 + c.uniform(-0.65, 0.65)
        ball(x + q * r * math.cos(s), y + q * r * math.sin(s), 0.010, c.uniform(0.016, 0.034), m, rz=c.uniform(0.010, 0.019), n=10, rough=0.22, seed=k)


def melted(x, y, groups, salt=0):
    """Raw pots that the rain or the river has reached: clay again, and a few of them still to be made out."""
    long = max(n * 2 * max(r for r, _ in SHAPES[kind]) * size for kind, n, size in groups)
    c = rng(f'melted{x:.2f}{y:.2f}{salt}')
    for k in range(3):
        spill(x + long * (0.2 + 0.3 * k), y + 0.05 + 0.03 * (k % 2), 0.13, 'crafts.potwet' if k != 1 else 'mudwet', 0.012, squash=0.7, seed=salt + k)
    for k in range(7):
        px, py, s = x + long * (k + 0.5) / 7 + c.uniform(-0.02, 0.02), y + c.uniform(-0.01, 0.13), c.uniform(0.7, 1.15)
        if k % 3 == 1:                              # the foot of a pot, its wall sunk outwards
            lathe(px, py, [(0.046 * s, 0), (0.050 * s, 0.010 * s), (0.040 * s, 0.021 * s), (0.030 * s, 0.022 * s), (0.022 * s, 0.010 * s), (0.003, 0.008 * s)], own('potdry'), 0.006, n=18, squash=c.uniform(0.72, 0.95), turn=c.uniform(0, 90))
        else:
            ball(px, py, 0.010, 0.026 * s, own('potwet'), ry=0.021 * s, rz=0.014 * s, n=12, rough=0.16, seed=k)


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
        grain_cone(ex, ey, er * (1.0 if v == 0 else 0.86), bite=95 if v == 0 else 160, salt=v + 4)
        side = 1 if v == 0 else -1                  # what is still to be beaten out lies on the other side of the floor
        for dx, dy, turn, up in ((0.44, -0.13, 74, 0), (0.50, -0.10, 98, 0), (0.56, -0.12, 86, 0), (0.62, -0.08, 71, 0), (0.48, -0.115, 83, 0.036), (0.545, -0.11, 95, 0.036), (0.40, 0.06, 20, 0))[:7 - 2 * v]:
            sheaf(ex + side * dx, ey + dy, turn, up)
        basket(ex - side * (er + 0.12), ey + 0.13, 0.055, 0.05, full='emmer')
        basket(ex + side * (er + 0.08), ey + 0.17, 0.045, 0.045)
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
    """A small round bin of brick with its hatch high in the side, or two of them one above the other, as the clay models have it.
    The hatch is a board set flush into the wall in a frame of wet mud. `full`: it stands open, and the grain can be seen."""
    shape = ((1.06, 0), (1.03, 0.05), (1.0, 0.16), (0.995, 0.38), (0.97, 0.58), (0.89, 0.755), (0.74, 0.885), (0.52, 0.962), (0.30, 0.99), (0.20, 1.0))
    lathe(x, y, [(r * a, h * b) for a, b in shape], 'ages-bin', n=40)
    lathe(x, y, [(r * 0.30, 0), (r * 0.31, 0.010), (r * 0.24, 0.020), (r * 0.12, 0.024), (r * 0.11, 0.034), (r * 0.16, 0.045), (r * 0.12, 0.056), (0.003, 0.058)], 'mudplain', h * 0.975, n=18)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)

    def side(z):                                    # how far from its middle the wall stands at a height
        for (q0, h0), (q1, h1) in zip(shape, shape[1:]):
            if z <= h * h1:
                return r * (q0 + (q1 - q0) * (z - h * h0) / (h * (h1 - h0)))
        return 0.0

    def patch(w, z0, z1, out, m):                   # a piece of the wall's own round face, `out` before it
        n = 8
        reach = math.asin(w / 2 / r)
        v = [(x + (side(z) + out) * math.sin(q), y + (side(z) + out) * math.cos(q), z)
             for z in (z0 + (z1 - z0) * j / 4 for j in range(5)) for q in (reach * (2 * i / n - 1) for i in range(n + 1))]
        mesh(v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(4) for i in range(n)], m, smooth=True, name='hatch')
    w = 0.064
    for k in range(hatches):
        z = h * (0.53 - 0.33 * k)
        open_ = full and k == hatches - 1
        patch(w + 0.030, z - 0.015, z + w + 0.013, 0.0022, 'mudplain')
        patch(w + 0.007, z - 0.0035, z + w + 0.0035, 0.0030, 'dark')
        if open_:
            patch(w, z, z + w * 0.42, 0.0040, 'emmer')
        else:
            patch(w - 0.004, z + 0.002, z + w - 0.002, 0.0042, 'woodpale')
            zz = z + w * 0.5
            rod((x - 0.013, y + side(zz) + 0.010, zz), (x + 0.013, y + side(zz) + 0.010, zz), 0.0042, 'wood')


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
        yard = ((2.54, 1.33, .165, .36, 2), (2.60, 2.30, .155, .33, 1), (0.62, 1.36, .170, .37, 1), (0.60, 1.83, .145, .31, 1), (0.64, 2.29, .150, .33, 1))
        heap_at, size, mat_at, sacks_at, jars_at = (1.50, 1.70), 0.205, (1.06, 2.24), (2.02, 2.32), ((2.36, 2.56), (2.46, 2.61), (2.25, 2.60))
        stone, clerk = (0.92, 1.74), (2.04, 1.46)
        roof = (0.12, 0.16, 0.46)
    else:           # a long wing on the east side, the bins in a row under the north wall
        court(0.12, 0.16, 2.76, 2.68, high, 'mud', gate=(0.72, 0.26), thick=thick)
        plain_gate(0.12 + 0.72, 0.16 + 2.68 - thick / 2, 0.26, high - 0.02, thick)
        walls(2.02, 0.16, 0.86, 0.72, 0.47, 'mud', door=(0.16, 0.17, 0.32), windows=((0.60, 0.37),), beams=4)
        walls(2.02, 1.62, 0.86, 0.68, 0.43, 'mud', door=(0.30, 0.17, 0.32), beams=4)
        low_wall(1.98, 0.90, 0.08, 0.22, 0.34, 'mud')
        low_wall(1.98, 1.40, 0.08, 0.24, 0.34, 'mud')
        inner = ((2.32, 1.32, .150, .32, 1), (2.66, 1.29, .145, .31, 1))
        yard = ((1.32, 0.51, .165, .36, 1), (0.62, 0.52, .175, .38, 2), (0.975, 0.47, .155, .34, 1), (1.65, 0.48, .145, .31, 1), (0.63, 1.16, .150, .32, 1), (0.62, 1.70, .160, .34, 2))
        heap_at, size, mat_at, sacks_at, jars_at = (1.34, 1.56), 0.165, (1.02, 2.30), (1.56, 2.40), ((2.52, 2.56), (2.62, 2.50), (2.70, 2.60))
        stone, clerk = (0.80, 2.02), (1.62, 1.18)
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
    fx, fy = yard[0][0], yard[0][1] + yard[0][2]    # the bin that is open
    with item():
        beaten(hx - 0.62, hy - 0.40, 1.24, 0.92, salt=v)
        grain_cone(hx, hy, size, bite=70 if v == 0 else 200, salt=v)
        measure(hx + 0.10 * (1 if v == 0 else -2.4), hy + size * 0.98)
        for i, (dx, dy, r, full) in enumerate(((-0.30, 0.10, 0.055, 'emmer'), (-0.24, 0.23, 0.050, None)) if v == 0 else ((0.27, 0.13, 0.052, None), (0.36, 0.05, 0.047, 'emmer'), (0.33, 0.21, 0.055, 'emmer'))):
            basket(hx + dx, hy + dy, r, 0.048, full=full)
        mat_on_ground(mat_at[0], mat_at[1], 0.38, 0.28, 'reedgrey')
        keep_off(*mat_at, 0.38, 0.28)
        spill(mat_at[0] + 0.19, mat_at[1] + 0.14, 0.12, 'emmer', 0.012)
        for dx, dy, way in ((0, 0, None), (0.12, 0.05, None), (0.03, 0.12, None), (0.16, 0.17, 200))[v:]:
            grain_sack(sacks_at[0] + dx, sacks_at[1] + dy, way)
        for i, (x, y) in enumerate(jars_at):        # tall jars closed with cones of clay, ready to be sealed
            tall_jar(x, y, (1.05, 0.95, 1.0)[i], 'potpale', lid='clay')
        trough_stone(*stone)
        bowl(fx + 0.10, fy + 0.10, 0.045, 'pot', full='emmer')
        strew(fx + 0.02, fy + 0.09, 0.12, 0.05, 40, 'emmer', 0.008)
    with working():
        folk(fx - 0.01, fy + 0.15, 'reach', 'n', wear='loin')
        folk(hx + (0.06 if v == 0 else -0.10), hy + size + 0.15, 'scoop', 'n', holds='grain', wear='loin')
        folk(stone[0] + 0.14, stone[1] + 0.02, 'pound', 'w', wear='loin')
        folk(mat_at[0] + (-0.16 if v == 0 else 0.20), mat_at[1] - (0.10 if v == 0 else 0.13), 'head', 'n', holds='basket', wear='loin', phase=0.2)
        folk(*clerk, 'count', 'w' if v == 0 else 200, wear='long')


# ---------------------------------------------------------------- bread and beer before there were bakeries: works of great vats

def works():
    """What is built, but does not rise like a wall: on a building site only where the model itself says so."""
    return only('site' if stage.now.tag[-1] == 'site' else 'core')


def raised(x, y, w, d, h, m='ages-bank', salt=0, slope=0.075, wander=0.030, mouths=(), round_=0.16, cell=0.0145):
    """A low platform or bank of mud with washed, uneven sides and round corners, higher here and lower there; it is
    hollow where a vat stands in it."""
    if not stage.wanted():
        return
    keep_off(x, y, w, d + 0.045)                    # with the low wall before it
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
        wide_ = out * c.uniform(1.3, 1.9)
        beaten(x - wide_ / 2 + c.uniform(-.02, .02), y - 0.030, wide_, out * c.uniform(1.2, 1.6), 'ages-soot', salt=round(x * 40), soft=1.0, high=0.0030 + 0.0001 * (round(x * 40) % 5))
        strew(x, y + 0.045, out * 0.45, 0.05, 14, 'charcoal', 0.007)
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
    keep_off(x - r * 1.75, y - r * 1.75, r * 3.5, r * 3.5, round=True)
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


BEERPOT = [(0.008, 0), (0.024, 0.022), (0.034, 0.062), (0.035, 0.100), (0.027, 0.138), (0.0185, 0.155), (0.0225, 0.171), (0.0175, 0.171)]


def pot_pit(x, y, r=0.26, salt=0):
    """Tall jars for the beer, fired in an open pit beside the works: ash, sherds, and what is ready to be taken out, laid side by side
    and on top of each other, the necks all one way."""
    keep_off(x - r * 1.05, y - r * 0.80, r * 2.1, r * 1.45, round=True)
    beaten(x - r * 1.45, y - r * 1.10, r * 2.9, r * 2.4, 'ages-ash', salt=salt + 60, soft=1.0, high=0.0034)
    beaten(x - r * 1.02, y - r * 0.72, r * 2.04, r * 1.6, 'ages-soot', salt=salt + 61, soft=0.9, high=0.0040)
    c = rng(f'pit{x:.2f}{salt}')
    n, step_ = 6 - salt % 2, 0.076
    lie = [(x + (i - (n - 1) / 2) * step_ + c.uniform(-.006, .006), y - 0.085 + c.uniform(-.016, .016), 0.036, c.uniform(0.86, 1.0), 90, 90 + c.uniform(-7, 7)) for i in range(n)]
    lie += [(x + (i - (n - 2) / 2 + 0.05) * step_, y - 0.080 + c.uniform(-.018, .018), 0.100, c.uniform(0.84, 0.97), 90, 90 + c.uniform(-9, 9)) for i in range(n - 1) if i != 1 + salt % 2]
    lie.append((x - r * 0.86, y + 0.10, 0.034, 0.9, 90, 28))                # and one that rolled off
    turned([p for i, p in enumerate(lie) if i % 4 != 2], BEERPOT, 'pot', 18)
    turned([p for i, p in enumerate(lie) if i % 4 == 2], BEERPOT, 'potpale', 18)
    turned([(p[0], p[1], p[2], p[3], p[4], p[5]) for p in lie], [(0.0165, 0.170), (0.0160, 0.171), (0.002, 0.171)], 'dark', 12)
    sherds(x + 0.02, y + r * 0.62, r * 1.3, r * 0.5, 46, salt=salt, size=0.024)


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
        stirred, side = (0, 10), 1                  # the vat at the east end
    else:
        places = ((0.16, 0.30, 0.98, 0.76, ((0.38, 0.53), (0.65, 0.49), (0.91, 0.55), (0.42, 0.82), (0.68, 0.79), (0.93, 0.83))),
                 (1.52, 0.44, 1.28, 0.74, ((1.78, 0.65), (2.05, 0.61), (2.32, 0.66), (2.58, 0.63), (1.70, 0.93), (1.98, 0.90), (2.27, 0.95), (2.55, 0.91))))
        pit_at, wood, jars_at, sieve_at = (0.60, 1.60), (1.36, 1.74), ((1.28, 0.62), (1.36, 0.76), (1.24, 0.84)), (2.36, 1.70)
        fence = ((1.40, 0.16), (2.20, 0.14), (2.90, 0.24), (2.92, 0.92))
        holes = (0.34, 0.66, 0.96, 1.78, 2.12, 2.46)
        stirred, side = (1, 4), -1                  # the vat at the west end of the eastern one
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
            mouth(px, py, z, r, 'mash' if (k, i) == stirred else kinds[(i * 5 + k * 3) % 16], seed=i)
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
    with working():
        x, y, w, d, vats = places[-1]
        folk(holes[-1] + 0.02, y + d + 0.17, 'stoke', 'n', wear='loin', who='early-man')
        px, py = places[stirred[0]][4][stirred[1]]
        folk(px + side * 0.233, py, 'stir-vat', 'w' if side > 0 else 'e', wear='loin', who='early-man')
        folk(sieve_at[0] - 0.13, sieve_at[1], 'sieve', 'e', woman=True, who='early-woman')
        folk(jars_at[1][0] - 0.12 * v, jars_at[1][1] + 0.28 + 0.06 * v, 'head', 'n', holds='jar', wear='loin', who='early-man', phase=0.2)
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
        bin_at, jars_at, wood, sieve_at = (2.64, 0.50), ((2.90, 0.70), (2.93, 0.82), (2.89, 0.93), (2.82, 1.03)), (0.32, 1.80), (0.30, 1.34)
        fence = ((0.08, 0.14), (0.80, 0.10), (1.62, 0.13))

    def stretch(k, t):
        """What is being done at a place of a bank (0 its west end, 1 its east end): the work moves along it, day by day."""
        t = (t * (1.0 if v == 0 else -1.0) + (0.0, 0.42)[k] + 0.31 * v) % 1.0
        return 'heated' if t < 0.40 else 'cooling' if t < 0.66 else 'empty' if t < 0.93 else 'mended'

    def vats(bank):                                 # the second row stands in the gaps of the first
        x, y, w, d, n, _ = bank
        return [(x + 0.13 + 0.174 * i + 0.087 * j + 0.006 * math.sin(i * 5 + j), y + d * (0.31, 0.70)[j]) for j in (0, 1) for i in range(n - j)]
    stirred = vats(banks[1 - v])[banks[1 - v][4] - 1]   # the vat at the east end, beside which there is room to stand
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
                done = banks[0][4] * (step - 0.4) / 2.3     # at the end of the row that is growing
                folk(banks[0][0] + 0.13 + 0.174 * done, banks[0][1] + banks[0][3] + 0.10, 'lay', 'n', wear='loin', who='early-man')
        return
    for k, bank in enumerate(banks):
        x, y, w, d, n, open_ = bank
        if state() == 'hurt':                       # what the water has taken: another piece of each bank
            open_ += (4, 2)[k]
        here = vats(bank)
        shut = [(px, py) for px, py in here if px < x + w - 0.06 - open_ * 0.174]
        front = y + d + 0.004
        beaten(x - 0.05, y + d - 0.16, w + 0.10, 0.44, 'ages-ash', salt=k + 7, soft=1.0)
        raised(x, y, w - open_ * 0.174, d, z, salt=k + 3 * v, slope=0.06, wander=0.020, mouths=[(px, py, r) for px, py in shut], round_=0.12)
        c = rng(f'bank{k}{v}')
        for i, (px, py) in enumerate(shut):
            now_ = stretch(k, (px - x) / w)
            what = 'mash' if (px, py) == stirred else {'heated': c.choice(('mash', 'mash', 'mash', 'mash', 'lid')), 'cooling': c.choice(('lid', 'lid', 'lid', 'mash')), 'empty': c.choice(('crust', 'crust', 'crust', 'crust', 'mash')), 'mended': 'crust'}[now_]
            mouth(px, py, z, r * (1 + 0.05 * math.sin(i * 2.3)), what, seed=i)
            if now_ == 'mended' and py > y + d * 0.5:       # fresh mud daubed round the pots, and more of it on a mat
                beaten(px - 0.13, py - 0.20, 0.26, 0.32, 'ages-mended', salt=i, soft=0.6, high=z + 0.012)
                with item():
                    basket(px + 0.02, front + 0.20, 0.050, 0.045, full='mudwet')
        for px, py in here:                         # where the bank has fallen: the pots bare, their bars red and black
            if (px, py) not in shut:
                bare_vat(px, py, r, 0.10, broken=0.35)
        if open_:
            ex = x + w - open_ * 0.087
            scattered(ex, y + d * 0.55, 60, 0.30, 0.034, 'breadpotred', h=0.02, name='bars', squash=0.75)
            beaten(ex - 0.40, y + d * 0.55 - 0.32, 0.80, 0.66, 'ages-ash', salt=4, soft=1.0, high=0.0036)
        i, holes = c.randrange(2), [px for px, py in shut if py > y + d * 0.5]
        while i < len(holes):                       # a hole now and then, not one like the other
            hot = stretch(k, (holes[i] - x) / w)
            stoke_hole(holes[i] + 0.087 + c.uniform(-0.02, 0.02), front, c.uniform(0.032, 0.044), c.uniform(0.038, 0.048), fire=hot == 'heated' and c.random() < 0.8, out={'heated': 0.13, 'cooling': 0.11, 'empty': 0.09, 'mended': 0.06}[hot])
            i += c.choice((1, 2, 2, 2, 3))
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
        jars(((2.04, 1.02), (2.16, 1.00)) if v == 0 else ((0.40, 1.12), (0.48, 1.20)), 'potpale', 1.1)
    with working():
        a, b = banks[0], banks[1]
        folk(a[0] + 0.62, a[1] + a[3] + 0.16, 'stoke', 'n', wear='loin')
        folk(stirred[0] + 0.236, stirred[1], 'stir-vat', 'w', wear='loin')
        folk(b[0] + 0.96, b[1] + b[3] + 0.15, 'stoke', 'n', wear='loin')
        folk(sieve_at[0] - 0.13, sieve_at[1] + 0.02, 'sieve', 'e', wear='loin')
        folk(a[0] + a[2] - 0.42, a[1] + a[3] + 0.26, 'head', 'w', holds='jar', wear='loin', phase=0.2)
        folk(bin_at[0] - 0.02, bin_at[1] + 0.42, 'scoop', 'n', woman=True, who='early-woman')
    for x, y, w, d, n, open_ in banks:
        for t in (0.12, 0.38, 0.64, 0.88)[:4 if w > 2.5 else 3]:
            smoke(x + (w - open_ * 0.174) * t, y + d * 0.5, z + 0.03, 0.45)


# ---------------------------------------------------------------- pots built by hand and fired in the open

SHAPES = {'jar': ROUNDJAR, 'bowl': DISH, 'tall': BEERPOT}      # what the excavators of a potter's yard at Hierakonpolis name first: jars, large and small bowls


def put_out(x, y, groups, m, salt=0, shapes=SHAPES):
    """Pots set out on the ground as they were made, one kind after another: groups [(shape, how many, size), ...], each in a line of its
    own that is not quite straight. A few lie, a few have been taken away; bowls stand in each other or on their mouths."""
    c = rng(f'putout{x:.2f}{y:.2f}{salt}')
    lots = {}
    py = y
    for kind, n, size in groups:
        wide = max(r for r, _ in shapes[kind]) * size
        px, bow, slip = x + c.uniform(0, 0.10), c.uniform(-0.05, 0.05), c.uniform(-0.03, 0.03)
        for i in range(n):
            t = (i + 0.5) / n - 0.5
            if c.random() > 0.13:
                s = size * c.uniform(0.88, 1.10)
                qx, qy = px + c.gauss(0, 0.007), py + bow * t * t * 4 + slip * t * 2 + c.gauss(0, 0.009)
                how = c.random()
                if kind == 'bowl' and how < 0.34:
                    top = max(h for _, h in shapes['bowl']) * s
                    lots.setdefault('over', []).append((qx, qy, 0.0, s))
                    if how < 0.17:
                        lots['over'].append((qx + 0.004, qy, top * 0.42, s * 0.96))
                elif kind == 'bowl' and how < 0.55:
                    lots.setdefault('bowl', []).extend([(qx, qy, 0.0, s), (qx, qy + 0.003, 0.012 * s, s * 0.93)])
                elif kind != 'bowl' and how < 0.16:
                    lots.setdefault(kind, []).append((qx, qy, wide * 0.92, s, 88, c.uniform(20, 160)))
                else:
                    lots.setdefault(kind, []).append((qx, qy, 0.0, s, c.uniform(0, 5), c.uniform(0, 360)))
            px += wide * 2 + c.uniform(0.006, 0.030)
        py += wide * 2 + c.uniform(0.020, 0.040)
    for kind, spots in lots.items():
        turned(spots, over(shapes['bowl']) if kind == 'over' else shapes[kind], m, 14)
        if kind in ('jar', 'tall'):                 # the mouth is dark inside
            r, h = shapes[kind][-1]
            turned([p for p in spots if len(p) > 4 and p[4] < 20], [(r * 0.98, h * 0.97), (0.002, h * 0.965)], 'dark', 10)


def firing_heap(x, y, r, h, salt=0):
    """Pots in layers with straw and brushwood, covered over with mud and broken pots. It smokes for a day and a night."""
    keep_off(x - r * 1.06, y - r * 0.94, r * 2.12, r * 1.88, round=True)
    beaten(x - r * 2.3, y - r * 1.75, r * 4.6, r * 3.9, 'ages-ash', salt=salt + 70, soft=1.0, high=0.0030)
    beaten(x - r * 1.55, y - r * 1.05, r * 3.1, r * 2.6, 'ages-soot', salt=salt + 71, soft=0.9, high=0.0036)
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


def heap_set(x, y, r, salt=0):
    """The next load, not covered yet: on a bed of straw jars stand close together with their dark mouths up, bowls are stacked in one
    another, a few jars lie on top, and there is straw between them all."""
    straw(x - r * 1.3, y - r, r * 2.6, r * 2.0, 260, 0.05, 'fab-straw')
    c = rng(f'set{x:.2f}')
    up, bowls, gap, k = [], [], 0.074, 0
    for row in range(-2, 3):
        for i in range(-3, 4):
            px, py = (i + 0.5 * (row % 2)) * gap, row * gap * 0.84
            if (px / r) ** 2 + (py / (0.84 * r)) ** 2 > 1.0:
                continue
            px, py, k = x + px + c.uniform(-.006, .006), y + py + c.uniform(-.005, .005), k + 1
            if k % 4 == 2:
                s = c.uniform(0.60, 0.72)
                bowls += [(px + 0.002 * (j % 2), py, 0.006 + 0.0125 * j, s, c.uniform(0, 4), 90 * j) for j in range(4)]
            else:
                up.append((px, py, 0.004, c.uniform(0.66, 0.86), c.uniform(0, 7), c.uniform(0, 360)))
    turned(up, ROUNDJAR, 'potdry', 16)
    turned([(px, py, z, s, lean, way) for px, py, z, s, lean, way in up], [(0.0205, 0.0965), (0.002, 0.096)], 'dark', 12)
    turned(bowls, DISH, 'potdry', 16)
    turned([(x - r * 0.52, y - r * 0.10, 0.108, 0.72, 88, 150), (x + r * 0.30, y + r * 0.12, 0.110, 0.70, 88, 20)], ROUNDJAR, 'potdry', 16)
    turned([(x + r * 0.55, y + r * 1.10, 0.030, 0.8, 90, 12)], BEERPOT, 'potdry', 16)
    stalks(x, y, r * 1.05, r * 0.90, 130, 'fab-straw', 0.06)
    stalks(x, y, r * 0.80, r * 0.60, 40, 'fab-straw', 0.06, on=lambda i, j: 0.066)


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


def windbreak(points, salt=0, share=1.0):
    """A knee-high bank of mud, ash and broken pots thrown up round a fire: it keeps the wind off, and the sparks in."""
    c = rng(f'windbreak{points[0][0]:.2f}{salt}')
    bumps = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        n = max(2, round(math.hypot(x1 - x0, y1 - y0) / 0.085))
        bumps += [(x0 + (x1 - x0) * i / n + c.uniform(-.014, .014), y0 + (y1 - y0) * i / n + c.uniform(-.012, .012), c.uniform(0.075, 0.105), c.uniform(0.070, 0.095), share * c.uniform(0.066, 0.104)) for i in range(n + 1)]
    for x, y, rx, ry, _ in bumps:
        keep_off(x - rx, y - ry, 2 * rx, 2 * ry, round=True)
    on = mound(bumps, 'ages-bank', 0.007, salt=salt + 11, cell=0.017)
    for k, m in enumerate(('breadpotred', 'potbuff', 'potblack')):
        for i, (x, y, rx, ry, _) in enumerate(bumps[k::3]):
            sherds(x, y, rx * 0.9, ry * 0.8, 9, on=on, m=own(m), salt=k + 7 * i, size=0.024)


def boulders(spots, salt=0):
    for i, (x, y, r) in enumerate(spots):
        ball(x, y, r * 0.26, r, 'rock', ry=r * 0.8, rz=r * 0.62, n=14, rough=0.16, seed=salt + i)


@model('potterEarly', 2, 2, variants=2, uneven=0.9, site='own', margin=(0.3, 0.6, 0.7, 0.3))
def potter_early():
    """Missions 2 to 5: no wheel that spins and no kiln like a tower. Pots are built up by hand from rolls of clay, some on a
    low stand turned slowly, and fired in a heap on the ground. Nothing here has a roof."""
    v = variant()
    if v == 0:
        burning, spent, next_ = (0.52, 0.54, 0.27, 0.165), (1.52, 0.44), (1.05, 0.48, 0.15)
        clay_at, trodden, jar_at = (0.40, 1.54, 0.27, 0.13), (0.80, 1.32), (0.84, 1.64)
        stand, coils_at = (1.20, 1.56), (1.50, 1.74)
        bank = ((0.15, 0.86), (0.12, 0.56), (0.20, 0.26), (0.46, 0.14), (0.80, 0.16))
        stones = ((0.10, 0.30, 0.085), (0.24, 0.12, 0.100), (0.08, 0.74, 0.050), (0.64, 0.07, 0.060), (0.94, 0.10, 0.045), (1.88, 0.16, 0.070), (1.93, 0.29, 0.040))
        fence = ((1.93, 1.12), (1.96, 1.50), (1.90, 1.86))    # nothing stands before whoever kneels at the clay
        fuel, ribs_at, fired = (1.82, 1.44, 84), (1.64, 1.56), (1.22, 0.78)
        wet, dry = (0.92, 1.02), (1.32, 1.14)
        wet_, dry_ = (('jar', 4, 0.95), ('bowl', 3, 1.25)), (('bowl', 4, 0.80), ('jar', 4, 1.15))
        fired_ = ((('jar', 4, 0.95), 'potred'), (('tall', 3, 0.80), 'potbuff'))
    else:
        burning, spent, next_ = (1.44, 0.56, 0.28, 0.17), (0.52, 0.40), (0.95, 0.52, 0.14)
        clay_at, trodden, jar_at = (1.52, 1.58, 0.26, 0.13), (1.14, 1.42), (1.14, 1.72)
        stand, coils_at = (0.76, 1.54), (0.44, 1.74)
        bank = ((1.24, 0.13), (1.56, 0.15), (1.80, 0.28), (1.88, 0.56), (1.82, 0.88))
        stones = ((1.90, 0.24, 0.095), (1.74, 0.09, 0.075), (1.94, 0.76, 0.055), (1.12, 0.08, 0.050), (1.93, 0.44, 0.045), (0.12, 0.16, 0.070), (0.22, 0.08, 0.040))
        fence = ((0.08, 1.10), (0.05, 1.52), (0.11, 1.88))
        fuel, ribs_at, fired = (0.17, 1.44, 96), (0.36, 1.32), (0.62, 0.76)
        wet, dry = (0.20, 0.96), (0.92, 1.04)
        wet_, dry_ = (('tall', 4, 0.82), ('jar', 5, 0.90)), (('jar', 3, 1.20), ('bowl', 4, 1.10))
        fired_ = ((('bowl', 4, 1.15), 'potred'),)
    step = building()
    ring = ('clayheap', 'mudwet')
    edge = [(clay_at[0] + (clay_at[2] + 0.05) * math.cos(a), clay_at[1] + (clay_at[3] + 0.045) * math.sin(a), r) for a, r in ((0.1, .030), (0.55, .022), (1.5, .034), (2.4, .026), (2.8, .018), (3.5, .036), (4.6, .024), (5.0, .030), (5.75, .020))]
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
                windbreak(bank[:2 + step], v, 0.45 + 0.17 * step)
            if step >= 2:
                boulders(edge, 30)
                heap(trodden[0], trodden[1], 0.11, 0.09, 'clay', rough=0.08, seed=4)
                sunk_jar(*jar_at, 0.05)
                matfence(fence[:step], 0.24, coat=0.1, salt=v)
            if step in (1, 2):
                folk(clay_at[0] + (0.40 if v == 0 else -0.40), clay_at[1] - 0.08, 'hoe', 'w' if v == 0 else 'e', wear='loin', holds='hoe', who='early-man')
                folk(bank[2][0] + (0.26 if v == 0 else -0.26), bank[2][1] + 0.26, 'lay', 'n', wear='loin', who='early-man')
        return
    # the whole yard is trodden earth full of broken pots; they lie thickest where the fires are
    beaten(0.02, 0.62, 1.96, 1.34, 'ages-floor', salt=v + 20, soft=0.8)
    for k, (m, n) in enumerate((('breadpotred', 110), ('potbuff', 90), ('potblack', 40))):
        sherds(1.0, 0.98, 0.98, 0.94, n, m=own(m), salt=20 + k + 5 * v, size=0.018)
        sherds(1.0, 0.56, 0.92, 0.50, n, m=own(m), salt=40 + k + 5 * v, size=0.022)
    hollow(*clay_at, 0.05, ring, floor=0.75)
    keep_off(clay_at[0] - clay_at[2] * 1.06, clay_at[1] - clay_at[3] * 1.06, clay_at[2] * 2.12, clay_at[3] * 2.12, round=True)
    stain(trodden[0], trodden[1], 0.34, 0.26, 'clayheap', 0.75)
    stain(stand[0], stand[1] + 0.02, 0.26, 0.18, 'clayheap', 0.45)
    hurt = state() == 'hurt'
    with core():
        firing_heap(*burning, salt=v)
        windbreak(bank, v, 0.62 if hurt else 1.0)
    matfence(fence, 0.24, coat=0.12, salt=v, down=(1,) if hurt else ())
    with item():
        boulders(stones)
        boulders(edge, 30)
        heap(trodden[0], trodden[1], 0.12, 0.10, 'clay', rough=0.07, seed=4)
        sunk_jar(*jar_at, 0.052)
        # the last fire: ash and broken pots, and what came out of it whole
        keep_off(spent[0] - 0.27, spent[1] - 0.18, 0.54, 0.36, round=True)
        beaten(spent[0] - 0.44, spent[1] - 0.32, 0.88, 0.70, 'ages-ash', salt=v + 30, soft=1.0, high=0.0032)
        beaten(spent[0] - 0.26, spent[1] - 0.18, 0.52, 0.40, 'ages-soot', salt=v + 31, soft=0.9, high=0.0040)
        for k, (m, n) in enumerate((('breadpotred', 48), ('potbuff', 46), ('potblack', 30))):
            sherds(spent[0], spent[1], 0.30, 0.22, n, m=own(m), salt=3 + k, size=0.030)
        turned([(spent[0] - 0.12, spent[1] - 0.05, 0.036, 0.85, 88, 35), (spent[0] + 0.02, spent[1] + 0.07, 0.036, 0.80, 88, 200), (spent[0] + 0.13, spent[1] - 0.02, 0.004, 0.8, 8, 0)], ROUNDJAR, 'potred')
        turned([(spent[0] - 0.02, spent[1] - 0.09, 0.006, 0.9), (spent[0] - 0.20, spent[1] + 0.06, 0.030, 1.0, 62, 130)], DISH, 'potbuff', 14)
        turned([(spent[0] + 0.22, spent[1] + 0.10, 0.034, 0.78, 90, 70)], BEERPOT, 'potred', 16)
        for i, (group, m) in enumerate(fired_):
            put_out(fired[0] + 0.04 * i, fired[1] + 0.115 * i, (group,), m, 4 + v + i)
        heap_set(*next_, salt=v)
        if hurt:                                    # what was not fired yet is mud again
            melted(*wet, wet_, 1 + v)
            melted(*dry, dry_, 2 + v)
        else:
            put_out(*wet, wet_, 'potwet', 1 + v)
            put_out(*dry, dry_, 'potdry', 2 + v)
        low_stand(*stand)
        clay_coils(*coils_at, turn=(8, -6)[v])
        turned([(stand[0] + 0.02, stand[1] - 0.18, 0, 0.9), (stand[0] + 0.12, stand[1] - 0.16, 0, 0.75)], ROUNDJAR, 'potwet')
        grass_bundles(fuel[0], fuel[1], 3, fuel[2], 0.26)
        ribs(ribs_at[0], ribs_at[1], 30, 0.30, (78, 8)[v], 0.05, 0.05)
    with working():
        folk(stand[0] - 0.13, stand[1] + 0.02, 'turn', 'e', wear='loin', who='early-man')
        folk(coils_at[0] - 0.02, coils_at[1] + 0.17, 'knead', 'n', wear='loin', who='early-man')
        folk(clay_at[0] + (0.17 if v == 0 else -0.17), clay_at[1], 'tread', 's', wear='loin', who='early-man', phase=0.2, z=-0.04)
        folk(burning[0] + (0.40 if v == 0 else -0.40), burning[1] + 0.22, 'stoke', 'w' if v == 0 else 'e', wear='loin', who='early-man')
        folk(fired[0] + 0.18, fired[1] + (0.30 if v == 0 else 0.15), 'hands', 'n', holds='jar', wear='loin', who='early-man')
    smoke(burning[0], burning[1], burning[3] + 0.02, 1.1)


# ---------------------------------------------------------------- stores before the vaults

def clay_bin(x, y, r=0.110, h=0.196, lid='slab', m='ages-bin'):
    """A round bin of mud standing on the ground, as high as a man's waist: a metre wide at its foot, half of that at its mouth.
    One that was found was still closed with a rough slab of limestone."""
    c = rng(f'claybin{x:.2f}{y:.2f}')
    turn = c.uniform(0, 180)
    lathe(x, y, [(r * a, h * b) for a, b in ((1.05, 0), (1.02, 0.06), (0.99, 0.20), (0.93, 0.42), (0.83, 0.64), (0.69, 0.82), (0.55, 0.94), (0.48, 1.0), (0.40, 1.0), (0.38, 0.93))], m, n=34, squash=c.uniform(0.94, 1.0), turn=turn)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    if lid == 'slab':
        ball(x + r * 0.03, y, h + 0.010, r * 0.62, 'limerough', rz=0.015, n=9, rough=0.22, seed=int(x * 70))
    elif lid == 'mat':
        lathe(x, y, [(r * 0.60, 0), (r * 0.61, 0.006), (r * 0.3, 0.013), (0.003, 0.012)], 'fab-hairmat', h, n=20)
        ball(x + r * 0.1, y - r * 0.05, h + 0.022, 0.020, 'rock', rz=0.014, n=8, rough=0.18, seed=3)
    else:
        lathe(x, y, [(r * 0.40, 0), (0.003, 0.002)], 'dark', h * 0.93, n=18)


def mud_pit(x, y, r, deep):
    """A store pit lined with mud, standing open. Only what is seen through its mouth is built: the ground of the pictures hides nothing."""
    if not stage.wanted():
        return
    dig([(x + r * math.cos(i * math.tau / 40), y + r * math.sin(i * math.tau / 40)) for i in range(40)])
    n, m, c = 72, 26, chance(f'mudpit{x:.2f}{y:.2f}')
    t, a = np.linspace(0, deep, m), np.linspace(-math.pi, 0, n)      # its north side
    seen = np.minimum(deep, np.maximum(0, -2 * r * np.sin(a) / LIFT))[:, None]
    z = np.minimum(t[None], seen)
    rr = r + 0.002 - 0.0035 * np.cumsum(c.normal(0, 0.5, m))[None] / 3 * (z < seen - 1e-9) - 0.004 * np.sin(a * 5 + 1)[:, None] * (z < seen - 1e-9)
    k = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)[None]).ravel()
    cloud(np.stack([x + rr * np.cos(a)[:, None], y + rr * np.sin(a)[:, None], -z], axis=-1).reshape(-1, 3), np.stack([k, k + 1, k + m + 1, k + m], axis=1), 'ages-bank', smooth=True, name='mudpit')
    px = np.linspace(-r, r, 41)
    half = np.sqrt(np.maximum(0, r * r - px * px))
    y0, y1 = -half, np.maximum(-half, half - LIFT * deep)
    gy = y0[:, None] + (y1 - y0)[:, None] * np.linspace(0, 1, 15)[None]
    gx = np.repeat(px[:, None], 15, axis=1)
    k = (np.arange(40)[:, None] * 15 + np.arange(14)[None]).ravel()
    cloud(np.stack([x + gx, y + gy, np.full_like(gx, -deep)], axis=-1).reshape(-1, 3), np.stack([k, k + 1, k + 16, k + 15], axis=1), 'ages-floor', name='pitfloor')


def pit_rim(x, y, r, salt=0):
    """The low collar of mud round the mouth of a store pit: a ring, open in the middle."""
    if not stage.wanted():
        return
    n, profile = 60, ((1.36, -0.002), (1.26, 0.007), (1.13, 0.0125), (1.02, 0.010), (0.985, -0.006))
    a = np.arange(n) * math.tau / n
    wave = 1 + 0.020 * np.sin(3 * a + salt) + 0.014 * np.sin(7 * a + 2.3 * salt)
    p = [np.stack([x + r * q * (wave if q > 1.05 else 1) * np.cos(a), y + r * q * (wave if q > 1.05 else 1) * np.sin(a), np.full(n, h)], axis=-1) for q, h in profile]
    k = (np.arange(len(profile) - 1)[:, None] * n + np.arange(n)[None]).ravel()
    j = (np.arange(len(profile) - 1)[:, None] * n + (np.arange(n)[None] + 1) % n).ravel()
    cloud(np.concatenate(p), np.stack([k, j, j + n, k + n], axis=1), 'mudplain', smooth=True, name='pitrim')


def covered_pit(x, y, r, stones=5, salt=0):
    """A store pit shut with a mat over sticks. Mud is smeared over the edge of the mat all round, by hand, and stones hold it against the wind."""
    c = rng(f'covered{x:.2f}{y:.2f}')
    lathe(x, y, [(r * 1.42, 0), (r * 1.28, 0.006), (r * 1.06, 0.010), (r * 0.9, 0.008)], 'mudplain', n=30, squash=0.95, turn=c.uniform(0, 90))
    turn = c.uniform(-24, 24)
    mat(x, y, r * 2.05, r * 1.80, turn, ('thatch', 'reedgrey')[salt % 2], z=0.010)
    if stage.wanted():
        n, k = 64, 5
        a = np.arange(n) * math.tau / n
        cs, sn = np.cos(a), np.sin(a)
        square = 1 / (np.abs(cs) ** 3.4 + np.abs(sn) ** 3.4) ** (1 / 3.4)       # along the edge of the mat, not in a circle
        wave = 0.10 * np.sin(3 * a + salt * 2.1) + 0.07 * np.sin(5 * a + 1.3 + salt) + 0.05 * np.sin(11 * a + 0.7)
        t = math.radians(turn)
        rings = []
        for far, high in ((0.80, 0.0150), (0.90, 0.0215), (1.02, 0.0220), (1.16, 0.0130), (1.32, 0.0010)):
            q = far + wave * (0.9 if far < 1 else 0.5)
            u, v = r * 1.02 * square * q * cs, r * 0.90 * square * q * sn
            rings.append(np.stack([x + u * math.cos(t) - v * math.sin(t), y + u * math.sin(t) + v * math.cos(t), high + 0.002 * np.sin(13 * a + far * 9)], axis=-1))
        i = (np.arange(k - 1)[:, None] * n + np.arange(n)[None]).ravel()
        j = (np.arange(k - 1)[:, None] * n + (np.arange(n)[None] + 1) % n).ravel()
        faces = np.stack([i, j, j + n, i + n], axis=1)
        if stage.now.flip is None:
            faces = faces[:, ::-1]
        cloud(np.concatenate(rings), faces, 'ages-bin' if salt % 3 else 'mudplain', smooth=True, name='smeared')
    for i in range(stones):
        a = math.tau * (i + c.uniform(0.05, 0.95)) / stones
        q = c.uniform(0.55, 1.0)
        ball(x + r * q * math.cos(a), y + r * 0.84 * q * math.sin(a), 0.024, 0.024 * c.uniform(0.6, 1.3), 'rock', rz=0.015, n=8, rough=0.18, seed=i)


PIT_STORES = (
    dict(fence=((1.02, 2.72), (0.34, 2.60), (0.16, 1.96), (0.18, 0.92), (0.46, 0.34), (1.24, 0.20), (2.10, 0.26), (2.66, 0.58), (2.80, 1.32), (2.72, 2.16), (2.40, 2.66), (1.56, 2.74)),
         door=(1.29, 2.73), floor=(0.40, 0.46, 2.10, 2.00),
         bins=((0.62, 0.78, 'slab'), (0.92, 0.62, 'mat'), (0.60, 1.10, 'slab'), (1.24, 0.70, None)),
         shut=((1.76, 0.66, 0.150), (2.24, 0.86, 0.165)), open_=((1.94, 1.18, 0.155, 0.13), (2.38, 1.44, 0.150, 0.09)),
         sunk=((0.50, 1.63, 0), (0.62, 1.60, 1), (0.77, 1.65, 2), (0.45, 1.79, 3), (0.58, 1.75, 4), (0.71, 1.80, 0), (0.92, 1.73, 1), (0.63, 1.91, 2)),
         taken=((1.62, 1.16), (1.66, 1.30), (1.72, 1.42)), mat=(2.22, 1.92, 0.52, 0.34, 6), full=((2.06, 1.86, 0.062, 'dates'), (2.22, 1.98, 0.055, None), (2.38, 1.88, 0.050, 'emmer')),
         rolls=(0.62, 2.22, 4), bales=((1.02, 1.20, 0.17, 14, 'sackcloth'), (0.99, 1.34, 0.16, -8, 'hide')), old_mat=(1.20, 2.18, 0.46, 0.34, -7), fallen=(1.40, 2.06, 0.9, 24), broken=(0.50, 2.40),
         stones=((2.56, 0.98, 0.07), (2.60, 1.10, 0.045)), people=((1.94, 1.44, 'n'), (1.64, 2.02, 'n'), (0.94, 1.90, 'n'))),
    dict(fence=((2.16, 2.70), (2.70, 2.46), (2.82, 1.70), (2.72, 0.80), (2.28, 0.30), (1.44, 0.22), (0.62, 0.32), (0.20, 0.84), (0.16, 1.66), (0.36, 2.40), (0.98, 2.74), (1.66, 2.76)),
         door=(1.91, 2.73), floor=(0.36, 0.46, 2.24, 2.06),
         bins=((2.44, 0.78, 'slab'), (2.16, 0.62, 'mat'), (2.50, 1.66, 'mat'), (2.36, 1.92, 'slab'), (2.60, 1.98, None)),
         shut=((0.62, 0.78, 0.140), (1.06, 0.62, 0.160), (0.50, 1.26, 0.150)), open_=((1.10, 1.14, 0.165, 0.12),),
         sunk=((1.60, 0.50, 1), (1.73, 0.53, 0), (1.63, 0.64, 3), (1.80, 0.67, 2), (1.51, 0.60, 4)),
         taken=((1.38, 1.02), (1.42, 1.14), (1.33, 1.30), (1.50, 1.24)), mat=(1.78, 1.52, 0.56, 0.36, -9), full=((1.62, 1.48, 0.060, 'emmer'), (1.84, 1.60, 0.052, 'dates')),
         rolls=(0.42, 1.80, 3), bales=((0.98, 2.16, 0.17, -20, 'hide'), (1.14, 2.24, 0.15, 24, 'hide'), (0.92, 2.30, 0.16, 4, 'sackcloth')), old_mat=(0.62, 2.18, 0.40, 0.32, 12), fallen=(2.06, 1.12, 0.95, 70), broken=(1.46, 2.52),
         stones=((0.40, 1.62, 0.06), (2.12, 2.30, 0.05)), people=((1.10, 1.42, 'n'), (1.86, 2.16, 'n'), (1.64, 0.80, 'n'))),
)


@model('storehousePits', 3, 3, variants=2, uneven=0.9, site='own', margin=(0.3, 0.6, 0.7, 0.3))
def storehouse_pits():
    """Mission 2: no store of brick is known from so early. Goods lie in pits lined with mud, in jars sunk to their necks and in
    small round bins, inside a fence of posts and reeds."""
    at = PIT_STORES[variant()]
    fence, bins, shut, open_, row = at['fence'], at['bins'], at['shut'], at['open_'], at['sunk']
    step = building()
    if step is not None:
        with only('site'):
            for i, (x, y) in enumerate(fence[1:3 + 3 * step]):
                rod((x, y, 0), (x + 0.004 * (i % 3), y, 0.27), 0.013, 'woodup')
            if step >= 2:
                matfence(fence[1:1 + 3 * step], 0.23, coat=0.2, salt=3)
            for x, y, r in shut[:max(0, step)]:
                mud_pit(x, y, r, 0.12)
                spill(x + r * 1.6, y + r * 1.1, r * 0.9, 'earth', 0.045, seed=2)
            if step >= 1:
                for x, y, _ in bins[:step]:
                    bin_going_up(x, y, 0.105, 0.196, 0.25 * step, deep=0.0)
                spill(1.20, 1.56, 0.20, 'clay', 0.05, seed=9)
                basket(1.42, 1.66, 0.05, 0.05, full='clay')
                jar(1.02, 1.72, 1.0, 'pot')
            for x, y, _ in row[:3 * max(0, step - 1)]:
                sunk_jar(x, y, 0.048)
            brush(2.10, 2.30, 0.40, 0.10, 0.07, 90, 12)
            if step in (1, 2):
                folk(1.20, 1.58, 'tread', 's', wear='loin', who='early-man')
                folk(1.80, 2.24, 'bundle', 'e', wear='loin', who='early-man')
        return
    stage.door(*at['door'])
    beaten(*at['floor'], salt=5 + 3 * variant(), holes=[(x, y, r * 1.02) for x, y, r, _ in open_])
    hurt = state() == 'hurt'
    matfence(fence, 0.24, coat=0.22, salt=3, gap=(4,) if variant() == 0 else (7,), down=(0, 1) if hurt else ())
    with core():
        for i, (x, y, lid) in enumerate(bins):
            if hurt and i == 2:                     # the one that stands lowest
                slumped(x, y, way=40 if variant() == 0 else 140)
            else:
                clay_bin(x, y, 0.110 - 0.006 * (i % 3 == 1), 0.196 - 0.014 * (i % 3 == 1), lid=lid, m='ages-binold' if i == 3 else 'ages-bin')
    for x, y, r, deep in open_:
        pit_rim(x, y, r, x)
        mud_pit(x, y, r, deep)
    with item():
        px, py, _, deep = open_[-1]
        for dx, dy, size, m in ((-0.05, -0.04, 0.95, 'pot'), (0.04, -0.07, 0.85, 'potblack'), (0.02, 0.02, 0.8, 'pot')):
            jar(px + dx, py + dy, size, m, z=-deep)     # goods still lying in the pit
        for i, (x, y, r) in enumerate(shut):
            covered_pit(x, y, r, 3 + i, i + 3 * variant())
        for x, y, i in row:
            sunk_jar(x, y, (0.050, 0.040, 0.055, 0.045, 0.036)[i], ('pot', 'potpale', 'pot', 'potblack', 'pot')[i], lid=(None, 'basket', 'clay', 'clay', 'fab-hairmat')[i])
        # what was taken out of the open pit, and what waits to go in
        for i, (x, y) in enumerate(at['taken']):
            jar(x, y, (1.05, 0.9, 1.0, 0.8)[i], ('potblack', 'pot', 'potblack', 'pot')[i])
        mat(*at['mat'], 'reedgrey')
        for x, y, r, full in at['full']:
            basket(x, y, r, 0.055, full)
        rolled_mats(*at['rolls'])
        for i, (x, y, w, turn, m) in enumerate(at['bales']):
            pack(x + w / 2, y + 0.055, w * 1.05, 0.115, 0.058 + 0.006 * (i % 2), m, turn, layers=4 + i % 2)
        mat(*at['old_mat'], 'thatch')
        lying_jar(*at['fallen'][:3], 'pot', at['fallen'][3])
        sherds(*at['broken'], 0.16, 0.10, 26, salt=4)
        boulders(at['stones'], salt=2)
        straw(1.0, 1.4, 1.4, 0.9, 60, 0.035, 'chaff')
    with working():
        (ax, ay, a), (bx, by, b), (cx, cy, c) = at['people']
        folk(ax, ay, 'scoop', a, holds='basket', wear='loin', who='early-man')
        folk(bx, by, 'shoulder', b, wear='loin', holds='sack', phase=0.3, who='early-man')
        folk(cx, cy, 'scoop', c, woman=True, who='early-woman')


TALLJAR = [(0.0105, 0), (0.0294, 0.028), (0.0420, 0.100), (0.0399, 0.144), (0.0210, 0.172), (0.0202, 0.188)]
STOPPER = [(0.0225, 0.180), (0.0262, 0.190), (0.0225, 0.204), (0.0110, 0.213), (0.0020, 0.215)]


def leaning_jars(places):
    """Tall jars that cannot stand by themselves: they lean on a wall and on each other. (x, y, size, lean in degrees, towards where: 0 east,
    90 south, tone, stopped with clay or empty)."""
    for tone in ('potpale', 'pot'):
        lot = [(x, y, 0.036 * s if lean > 70 else 0.0, s, lean, way) for x, y, s, lean, way, m, _ in places if m == tone]
        if lot:
            turned(lot, TALLJAR, tone, 18)
    turned([(x, y, 0.036 * s if lean > 70 else 0.0, s, lean, way) for x, y, s, lean, way, _, shut in places if shut], STOPPER, 'clay', 14)


def shade_of_reeds(x0, x1, y0, y1, posts, h=0.33):
    """A light roof of reeds along the front of a store, on a pole and a few posts."""
    for xx in posts:
        rod((xx, y1 - 0.06, 0), (xx + 0.004, y1 - 0.06, h - 0.02), 0.0135, 'woodup', r2=0.011)
    rod((x0 + 0.01, y1 - 0.06, h - 0.015), (x1 - 0.01, y1 - 0.06, h - 0.018), 0.0115, 'wood')
    c = rng(f'courtshade{x0}')
    n = round((x1 - x0) / 0.0106)
    reeds([((x0 + (x1 - x0) * i / n, y0, h + c.uniform(0, 0.006)), (x0 + (x1 - x0) * i / n + c.gauss(0, 0.004), y1 + c.uniform(-0.03, 0.03), h - 0.008 + c.uniform(0, 0.006))) for i in range(n + 1)], 'reedx', thick=0.0075, seed=f'courtshade{x0}')
    for yy in (y0 + 0.09, y1 - 0.10):
        rod((x0, yy, h + 0.011), (x1 - 0.01, yy, h + 0.009), 0.0045, 'rope', n=5)


def swept_sealings(places):
    """Sealings broken off a door and swept from its sill."""
    for k, (sx, sy) in enumerate(places):
        for i in range(9):
            a = rng(f'broken{k}{i}')
            ball(sx + a.gauss(0, 0.05), sy + abs(a.gauss(0, 0.03)), 0.004, 0.0085, 'clay', rz=0.006, n=7, rough=0.2, seed=i)


@model('storehouseRooms', 3, 3, variants=2)
def storehouse_rooms():
    """Mission 3: long rooms of brick, three and a half metres wide and ten metres long, round an open court: on three sides of it, or in two
    wings round a corner. Flat roofs of beams, stems and mud: nobody is known to have built a vault over a store yet."""
    v, thick = variant(), 0.088
    if v == 0:
        west, east = (0.12, 0.15, 0.86, 2.20), (2.02, 0.15, 0.86, 2.12)
        # the court is shut towards the south by a wall; its gate is the way in, and is noted first
        court(0.12, 2.20, 2.76, 0.66, 0.265, 'mud', gate=(1.14, 0.30), thick=0.080, sides='wes')
        plain_gate(1.26, 2.82, 0.30, 0.31, 0.080)
        walls(*west, 0.45, 'mud', parapet=0.05, door=(0.36, 0.17, 0.33), thick=thick)
        walls(*east, 0.42, 'mud', parapet=0.05, door=(0.30, 0.17, 0.32), thick=thick, shut=True)
        walls(0.97, 0.20, 1.06, 0.74, 0.36, 'mud', parapet=0.045, door=(0.20, 0.17, 0.30), windows=((0.72, 0.27),), beams=6, thick=thick)
        with fragile():
            mat(0.50, 1.02, 0.40, 0.46, 4, 'reedx', z=0.45)
            basket(0.68, 1.58, 0.050, 0.045, z=0.45)
            basket(0.79, 1.66, 0.045, 0.040, full='dates', z=0.45)
            for i, (yy, m) in enumerate(((0.52, 'reedgrey'), (1.02, 'reedx'))):     # mats put out to dry on the other roof, and jars turned over
                mat(2.40 + 0.05 * i, yy, 0.36, 0.40, 5 - 12 * i, m, z=0.42)
            for i, (xx, yy) in enumerate(((2.24, 1.54), (2.35, 1.61), (2.25, 1.70))):
                jar(xx, yy, 0.8 + 0.1 * (i % 2), ('pot', 'potpale', 'pot')[i], z=0.42)
            shade_of_reeds(1.01, 1.99, 0.95, 1.36, (1.10, 1.50, 1.92))
            ladder(0.76, 2.46, 0.60, w=0.12, lean=0.07, rungs=7)
        with item():
            sealed(east[0] + 0.30 + 0.105, east[1] + east[3], 0.18)
            # tall jars stopped with clay, leaning on the wall of the court; some have been taken, one has slid down
            leaning_jars(((1.950, 1.480, 1.06, 13, 4, 'potpale', True), (1.944, 1.578, 0.97, 15, -9, 'potpale', True), (1.952, 1.668, 1.10, 12, 5, 'pot', True), (1.948, 1.905, 1.00, 15, 12, 'potpale', True), (1.953, 1.998, 0.94, 13, -6, 'potpale', False),
                          (1.862, 1.526, 0.95, 17, 10, 'potpale', True), (1.866, 1.632, 0.74, 14, -14, 'pot', True), (1.858, 1.716, 0.72, 16, -30, 'potpale', True), (1.860, 1.955, 0.75, 17, 5, 'pot', True), (1.700, 2.100, 0.94, 90, 52, 'potpale', False)))
            store_jars([(2.71 + 0.004 * i, 2.40 + 0.115 * i) for i in range(3)], 'pot', salt=2)
            store_jars([(2.59, 2.47)], 'potpale', salt=3)
            for x, y, z, turn in ((1.76, 2.56, 0, 78), (1.85, 2.58, 0, 96), (1.80, 2.57, 0.066, 88), (1.96, 2.62, 0, 70)):    # sacks, bales and baskets on their way in or out
                full_sack(x, y, z, turn)
            pack(1.645, 1.10, 0.18, 0.12, 0.066, 'hide', 6)
            pack(1.675, 1.245, 0.16, 0.11, 0.056, 'sackcloth', -11, layers=4)
            rolled_mats(0.36, 2.64, 4, 0.26)
            for x, y, r, full in ((1.20, 1.16, 0.060, 'dates'), (1.33, 1.12, 0.052, None), (1.24, 1.02, 0.050, 'dates')):
                basket(x, y, r, 0.066, full)
            swept_sealings(((0.58, 2.40), (2.42, 2.33), (1.27, 0.99)))
        with working():
            folk(1.62, 1.60, 'count', 'e', wear='long')
            folk(1.36, 2.36, 'shoulder', 'n', wear='loin', holds='sack', phase=0.3)
            folk(0.57, 2.58, 'head', 'n', wear='loin', holds='basket', phase=0.2)
        return
    north, east = (0.12, 0.15, 1.92, 0.84), (2.02, 0.15, 0.86, 2.30)
    court(0.12, 0.90, 2.76, 1.96, 0.265, 'mud', gate=(0.34, 0.30), thick=0.080, sides='ws')
    low_wall(2.80, 2.40, 0.080, 0.42, 0.265, 'mud')
    plain_gate(0.46, 2.82, 0.30, 0.31, 0.080)
    walls(*north, 0.41, 'mud', parapet=0.045, door=(1.46, 0.17, 0.32), windows=((0.34, 0.30), (0.92, 0.30)), beams=9, thick=thick)
    walls(*east, 0.45, 'mud', parapet=0.05, door=(0.34, 0.17, 0.33), thick=thick)
    with fragile():
        mat(0.52, 0.55, 0.44, 0.34, -6, 'reedx', z=0.41)
        mat(1.24, 0.58, 0.40, 0.32, 5, 'reedgrey', z=0.41)
        basket(1.60, 0.66, 0.048, 0.042, z=0.41)
        for i, (xx, yy) in enumerate(((2.30, 0.58), (2.40, 0.66), (2.28, 0.70), (2.62, 0.50))):
            jar(xx, yy, 0.85 - 0.08 * (i % 3), ('potpale', 'pot', 'pot', 'potpale')[i], z=0.45)
        shade_of_reeds(0.26, 1.22, 0.99, 1.42, (0.34, 0.80, 1.16), 0.35)
        ladder(1.34, 1.06, 0.56, w=0.12, lean=0.07, rungs=7)
    with item():
        leaning_jars(((1.952, 1.250, 1.08, 13, -5, 'potpale', True), (1.946, 1.345, 0.98, 14, 7, 'pot', True), (1.953, 1.620, 1.04, 13, 6, 'potpale', True), (1.947, 1.716, 0.95, 16, -8, 'potpale', True), (1.952, 1.806, 1.08, 12, 3, 'potpale', True),
                      (1.864, 1.300, 0.75, 16, 9, 'potpale', True), (1.862, 1.670, 0.76, 15, 0, 'pot', True), (1.868, 1.762, 0.72, 18, -16, 'potpale', False)))
        store_jars([(0.36, 1.14), (0.49, 1.10), (0.35, 1.28)], 'potpale', salt=5)
        store_jars([(2.68, 2.58), (2.70, 2.71)], 'pot', salt=6)
        for x, y, z, turn in ((0.72, 1.12, 0, 82), (0.81, 1.10, 0, 101), (0.90, 1.13, 0, 86), (0.77, 1.11, 0.066, 93)):
            full_sack(x, y, z, turn)
        straw(0.60, 1.60, 1.0, 0.8, 46, 0.030, 'chaff')
        pack(1.45, 2.34, 0.19, 0.13, 0.064, 'sackcloth', -14)
        pack(1.59, 2.50, 0.17, 0.11, 0.058, 'hide', 10, layers=4)
        pack(1.37, 2.53, 0.16, 0.11, 0.054, 'hide', 62, layers=4)
        for x, y, r, full in ((1.10, 1.14, 0.056, None), (1.66, 2.30, 0.060, 'dates')):
            basket(x, y, r, 0.066, full)
        rolled_mats(1.86, 2.62, 3, 0.28)
        swept_sealings(((2.45, 2.51), (1.66, 1.05)))
    with working():
        folk(1.62, 1.48, 'count', 'e', wear='long')
        folk(0.94, 2.10, 'shoulder', 'n', wear='loin', holds='sack', phase=0.3)
        folk(2.44, 2.66, 'head', 'n', wear='loin', holds='basket', phase=0.2)


# ---------------------------------------------------------------- copper before there were hearths and bellows

CRUCIBLE = 2.1                                       # how much larger than life: a hand's breadth of clay cannot be seen on a telephone


def lidded_crucible(x, y, way, s=CRUCIBLE):
    """The crucible of the first kings and of the pyramid age: a clay pot a hand wide and not quite as high, with a lid. The fire burns
    inside it; it is blown, and glows, through a hole low in its side, which looks `way` (degrees: 0 east, 90 south)."""
    a = math.radians(way)
    lathe(x, y, [(q * s, h * s) for q, h in ((0.0098, 0), (0.0124, 0.0040), (0.0132, 0.0105), (0.0122, 0.0172), (0.0112, 0.0178))], 'ages-crucible', n=26)
    lathe(x, y, [(q * s, h * s) for q, h in ((0.0122, 0.0176), (0.0138, 0.0188), (0.0134, 0.0208), (0.0104, 0.0232), (0.0052, 0.0246), (0.0014, 0.0248))], 'ages-lid', n=26)
    for r, m, part in ((0.0056, 'dark', only('item')), (0.0050, 'fire', working())):
        with part:
            if m == 'fire':
                glow()
            q = 0.0112 if m == 'dark' else 0.0124
            ball(x + q * s * math.cos(a), y + q * s * math.sin(a), 0.0098 * s, r * s, m, rz=r * s * 0.95, n=12)


def blower(x, y, way, at):
    """Where a man squats whose pipe ends at the hole of the crucible that stands at x, y: `way` is where the hole looks, `at` where he
    sits. From the middle between his feet to the clay tip it is 0.23."""
    hx, hy = x + 0.0132 * CRUCIBLE * math.cos(math.radians(way)), y + 0.0132 * CRUCIBLE * math.sin(math.radians(way))
    folk(hx + 0.230 * math.cos(math.radians(at)), hy + 0.230 * math.sin(math.radians(at)), 'blow', (at + 180) % 360, wear='kilt')


@model('coppersmithEarly', 2, 2)
def coppersmith_early():
    """Missions 3 to 6: no hearth and no bellows. The fire burns inside two small lidded crucibles that stand back to back; men squat on
    both sides and blow through long pipes. The metal is run out on a flat slab and beaten into sheet with stones held in the bare hand."""
    fx, fy = 0.72, 0.98
    two = ((fx - 0.0285, fy + 0.003, 152), (fx + 0.0285, fy, 27))
    court(0.1, 0.12, 1.8, 1.76, 0.24, 'mud', gate=(1.26, 0.34))
    walls(1.02, 0.14, 0.86, 0.54, 0.46, 'mud', door=(0.16, 0.17, 0.32), windows=((0.62, 0.33),), beams=4)
    with item():
        stain(0.44, 0.47, 0.25, 0.27, 'charcoal', 0.9, salt=1)
    if building() is None:
        beaten(fx - 0.27, fy - 0.17, 0.54, 0.40, 'ages-ashbed', salt=2, soft=0.95, high=0.003)
    with item():
        # charcoal where it was tipped out, and a basket of it not far from the fire
        heap(0.36, 0.42, 0.21, 0.15, 'charcoal', rough=0.10, seed=6)
        chips(0.36, 0.43, 0.25, 0.145, 380, 0.023, 'charcoal', flat=0.8, long=1.5, salt=2)
        basket(0.42, 0.86, 0.060, 0.058, 'charcoal')
        # two crucibles back to back on their own ash, and the few coals that fell when they were filled
        chips(fx + 0.02, fy + 0.055, 0.090, 0.002, 15, 0.0085, 'charcoal', flat=0.7, long=1.3, squash=0.50, salt=4)
        for x, y, way in two:
            lidded_crucible(x, y, way)
        # north of it: a crucible that broke, pads of damp clay to take hold of a hot one with, and moulds that cool
        sherds(0.78, 0.56, 0.060, 0.045, 16, m=own('firedclay'), salt=5)
        for x, y in ((0.90, 0.52), (0.95, 0.58)):
            ball(x, y, 0.006, 0.019, 'clay', rz=0.010, n=11, rough=0.12, seed=int(x * 90))
        # tools were cast in open moulds: thick pottery with a chisel or an axe cut into its top
        for i, (x, y) in enumerate(((0.66, 0.32), (0.78, 0.37), (0.69, 0.43))):
            box(x, y, 0.085, 0.05, 0.026, own('firedclay'), turn=(-7, 13, 4)[i], bevel=0.008)
            blade(x + 0.042, y + 0.025, 0.055, 0.017, (-7, 13, 4)[i], 0.0235, 'copper' if i == 0 else own('mouldtop'))
        # the flat slab on which the metal is run out, with the last pouring on it
        box(1.13, 0.96, 0.20, 0.14, 0.020, own('firedclay'), turn=-5, bevel=0.007)
        lathe(1.225, 1.030, [(0.052, 0), (0.054, 0.002), (0.049, 0.0036)], 'copper', 0.0205, n=15, smooth=False, squash=0.72, turn=20)
        # sheets are beaten on a low block of hard stone
        ball(1.06, 1.46, 0.0, 0.098, 'basalt', ry=0.074, rz=0.026, n=18, rough=0.16, seed=8)
        lathe(1.070, 1.455, [(0.050, 0), (0.054, 0.002), (0.051, 0.0032)], 'copper', 0.0245, n=11, smooth=False, squash=0.86, turn=16)
        for x, y in ((0.97, 1.565), (1.17, 1.375)):
            ball(x, y, 0.017, 0.018, 'granite' if x < 1.0 else 'basalt', n=9)
        # what is finished: basins, ewers and blades on a mat in the sun
        mat_on_roof(0.39, 1.36, 0.38, 0.26, 0.0, 'reedx')
        turned([(0.455, 1.425, 0.008, 1.0), (0.565, 1.415, 0.008, 0.80), (0.440, 1.555, 0.040, 0.8, 74, 100)], BASIN, 'copper', 18)
        turned([(0.660, 1.420, 0.008, 1.05), (0.725, 1.445, 0.008, 0.85)], EWER, 'copper', 16)
        for i in range(4):
            blade(0.545 + i * 0.058, 1.550 + 0.007 * (i % 2), 0.085 - 0.007 * (i % 3), 0.026, 90 + (i * 41) % 13 - 6, 0.012)
        jar(1.50, 0.79, 1.0, 'pot')
        jar(1.72, 0.80, 0.9, 'pot')
        balance(1.60, 1.30, left=lambda x, y, z: chips(x, y, 0.022, 0.014, 9, 0.016, 'copper', z=z, flat=0.6, salt=9), right=lambda x, y, z: ball(x, y, z + 0.012, 0.015, 'granite', n=9))
        for i, s in enumerate((0.022, 0.018, 0.014)):
            ball(1.71 + i * 0.030, 1.40 + 0.012 * i, s * 0.7, s, 'granite', rz=s * 0.8, n=9)
        for a, b in (((0.53, 0.70, 0.006), (0.72, 0.66, 0.006)), ((0.55, 0.73, 0.006), (0.73, 0.71, 0.006))):
            pipe(b, a)
        # the store's roof: bowls put out to dry as they came to hand, a mat
        mat_on_roof(1.40, 0.25, 0.38, 0.27, 0.46)
        turned([(1.140, 0.300, 0.46, 0.52), (1.204, 0.322, 0.46, 0.46), (1.160, 0.372, 0.46, 0.55), (1.262, 0.284, 0.46, 0.42), (1.300, 0.420, 0.46, 0.50), (1.238, 0.452, 0.478, 0.48, 60, 40)], DISH, 'clay')
    with working():
        blower(*two[0], 152)
        blower(*two[1], 27)
        folk(0.895, 1.45, 'hammer', 'e', wear='loin')
        folk(1.225, 1.49, 'hammer', 'w', wear='loin')
        blower(*two[0], 108)
        folk(1.41, 1.33, 'count', 'e', wear='long')
    smoke(fx, fy, 0.05, 0.35)
