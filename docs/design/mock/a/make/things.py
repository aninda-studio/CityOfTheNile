# SPDX-License-Identifier: GPL-3.0-or-later
"""Photographs of things for the sheets: taken in the workshop of the game (art/blender), on nothing, with the shadow they throw
on the paper. One picture holds the thing and its shadow; the light is the light of the map.

    NILE_THREADS=1 python things.py OUT goods | labels | beings | buildings [NAME ...]
"""
import math
import os
import random
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.join(HERE, '..', '..', '..', '..', '..', 'art', 'blender')
sys.path.insert(0, KIT)
sys.dont_write_bytecode = True
import bpy  # noqa: E402
from PIL import Image  # noqa: E402

import bake  # noqa: E402
from nile import *  # noqa: E402,F403
from nile import stage  # noqa: E402
from nile.materials import M, custom  # noqa: E402
from nile.shapes import ball, box, cylinder, heap, lathe, mesh, rod, tube  # noqa: E402

bake.load()
OUT, WHAT, ONLY = sys.argv[1], sys.argv[2], set(sys.argv[3:])
SAMPLES = int(os.environ.get('NILE_SAMPLES', '24'))
FOOD = sys.modules.get('models.food')
if FOOD is None:
    import importlib.util
    spec = importlib.util.spec_from_file_location('models.food', os.path.join(KIT, 'models', 'food.py'))
    FOOD = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(FOOD)


def join(body, shade, dark=0.60):
    """The thing over its shadow, as one picture."""
    out = Image.new('RGBA', body.size, (38, 24, 20, 0))
    out.putalpha(shade.resize(body.size, Image.BICUBIC).point(lambda v: round(max(0, v - 8) * 255 / 247 * dark)))
    out.alpha_composite(body)
    return out


def take(frame, ppt, samples=SAMPLES):
    """The picture of what stands on the stage: body, then its shadow."""
    stage.frame(*frame, ppt)
    ground = stage.ground()
    tmp = tempfile.mkdtemp(prefix='mock')
    things = stage.everything()
    ground.visible_camera = False
    stage.shoot(tmp + '/b.png', samples)
    body = Image.open(tmp + '/b.png').convert('RGBA')
    ground.visible_camera, ground.is_shadow_catcher = True, True
    for o in things:
        o.visible_camera = False
    stage.shoot(tmp + '/s.png', max(12, samples // 2))
    return body, Image.open(tmp + '/s.png').convert('RGBA').getchannel('A')


def begin(name):
    stage.fresh()
    n = stage.now
    n.model = dict(name=name, w=1, h=1)
    n.state, n.variant, n.level, n.facing, n.at, n.painted = 'work', 0, 0, 'e', 1.0, True
    stage.fresh()


# ---------------------------------------------------------------- goods: each on a plot of 0.5 by 0.44 tile

custom('bulb', base='#e9e2cd', shade='#cfc3a0', light='#f6f1e2', bump=0.1, rough=0.5)
custom('beef', base='#8c3f33', shade='#6d2c25', light='#a85a49', bump=0.2, rough=0.5)
custom('fat', base='#e4d3b4', shade='#cdb68f', light='#f1e6cf', bump=0.2, rough=0.6)
custom('flaxdry', base='#a99a68', shade='#877847', light='#c3b688', bump=0.7, fibre='y')


def grain():
    grain_heap(0.235, 0.235, 0.15, 0.10)
    basket(0.40, 0.31, 0.055, 0.06, 'grain')


def catch():
    FOOD.fish(0.20, 0.17, 16, 1.75, 'tilapia')
    FOOD.fish(0.32, 0.25, -14, 1.9, 'catfish')
    FOOD.fish(0.17, 0.31, 28, 1.6, 'tilapia')


def greens():
    FOOD.bunches(0.13, 0.20, 3, 12, 'lettuce', 3)
    FOOD.bunches(0.15, 0.32, 3, 80, 'lettuce', 5)
    for i, (x, y) in enumerate(((0.33, 0.17), (0.37, 0.20), (0.33, 0.24), (0.38, 0.26), (0.355, 0.215))):
        ball(x, y, 0.02 + (0.026 if i == 4 else 0), 0.022, 'bulb', rz=0.02, n=12)
        tube([(x, y, 0.035), (x + 0.03, y + 0.02, 0.055), (x + 0.09, y + 0.045 + i * 0.006, 0.02)], 0.005, 'leaf', n=5)


def meat():
    skin([((0.14, 0.18, 0.055), (0.24, 0.23, 0.05), 0.075, 0.05), ((0.24, 0.23, 0.05), (0.33, 0.28, 0.035), 0.045, 0.022)], 'beef', cell=0.006, soft=0.01)
    skin([((0.12, 0.165, 0.06), (0.17, 0.195, 0.075), 0.055, 0.05)], 'fat', cell=0.006, soft=0.01)
    rod((0.32, 0.275, 0.035), (0.41, 0.33, 0.022), 0.012, 'fat', r2=0.014, n=8)
    ball(0.415, 0.333, 0.02, 0.02, 'horn', n=8)


def dates():
    basket(0.23, 0.24, 0.105, 0.075, None)
    c = random.Random(4)
    for i in range(70):
        a, q = i * 2.4, 0.092 * math.sqrt(i / 70)
        z = 0.078 + 0.035 * (1 - (q / 0.1) ** 2) + c.uniform(-.004, .006)
        t = c.uniform(0, 6.28)
        ball(0.23 + q * math.cos(a), 0.24 + q * math.sin(a), z, 0.011, 'dates', rx=0.016 if t > 3 else 0.010, ry=0.010 if t > 3 else 0.016, rz=0.009, n=8)
    for x, y in ((0.36, 0.31), (0.39, 0.28), (0.12, 0.36)):
        ball(x, y, 0.009, 0.011, 'dates', rx=0.016, ry=0.010, rz=0.009, n=8)


def bread():
    tall_jar(0.12, 0.17, 1.15)
    tall_jar(0.21, 0.15, 1.05)
    for x, y, k in ((0.31, 0.23, 'cone'), (0.24, 0.29, 'cone'), (0.36, 0.31, 'cone')):
        loaf(x, y, 0, 0.044, k)
    loaf(0.15, 0.33, 0, 0.05, 'round')


def reeds_():
    for i, t in enumerate((8, 12, 5)):
        reed_bundle(0.07 + i * 0.012, 0.30 - i * 0.075, 0.36, 0.036, 'reedgreen' if i < 2 else 'reed', t, 0.0 if i < 2 else 0.0)


def flax():
    for i, t in enumerate((-14, -6, 4)):
        reed_bundle(0.08, 0.15 + i * 0.085, 0.34, 0.032, 'flaxdry', t)


def bricks_():
    bricks(0.09, 0.15, 3, 2, 3, 'mudplain', (0.10, 0.052, 0.040))


def timber():
    logs(0.07, 0.17, 0.36, 0.036, 3)


def stone():
    cut_stone(0.08, 0.15, 0.17, 0.13, 0.11)
    cut_stone(0.28, 0.23, 0.13, 0.11, 0.08, turn=12)


def pots():
    jar(0.14, 0.18, 1.35)
    jar(0.27, 0.16, 1.2)
    bowl(0.35, 0.27, 0.055)
    bowl(0.21, 0.31, 0.06)
    jar(0.10, 0.31, 0.75)


def linen():
    for i in range(4):
        bale(0.11 + (i % 2) * 0.008, 0.17 + i * 0.003, 0.23, 0.14, 0.034, 'linen', z=i * 0.036, turn=0)


def rolls():
    for i, (x, y, t, z) in enumerate(((0.10, 0.31, 8, 0), (0.12, 0.25, 4, 0), (0.11, 0.285, 6, 0.045))):
        a = math.radians(t)
        p, q = (x, y, 0.026 + z), (x + 0.28 * math.cos(a), y - 0.28 * math.sin(a), 0.026 + z)
        rod(p, q, 0.026, 'papyrus', n=18)
        rod((p[0] - 0.001, p[1], p[2]), (p[0] + 0.004, p[1], p[2]), 0.012, 'dark', n=10)


def copper():
    for i, (x, y) in enumerate(((0.13, 0.17), (0.26, 0.22), (0.15, 0.30))):
        box(x, y, 0.13, 0.055, 0.026, 'copper', bevel=0.012, turn=(8, -14, 3)[i])


GOODS = dict(grain=grain, fish=catch, vegetables=greens, meat=meat, dates=dates, rations=bread, reeds=reeds_, mudbrick=bricks_, wood=timber,
             limestone=stone, pottery=pots, linen=linen, flax=flax, papyrus=rolls, copper=copper)

if WHAT == 'goods':
    for name, fn in GOODS.items():
        if ONLY and name not in ONLY:
            continue
        begin(name)
        fn()
        body, shade = take((-0.02, -0.06, 0.54, 0.44), 340, 20)
        join(body, shade).save(f'{OUT}/good-{name}.png')
        print(name, flush=True)

# ---------------------------------------------------------------- beings

if WHAT == 'beings':
    if not ONLY or 'donkey' in ONLY:
        begin('donkey')
        donkey(0.42, 0.42, 1, 0.235, load=None, act='stand')
        body, shade = take((0.0, -0.10, 1.0, 0.62), 560, 32)
        join(body, shade).save(f'{OUT}/being-donkey.png')
        print('donkey', flush=True)
    if not ONLY or 'woman' in ONLY:
        begin('woman')
        person(0.30, 0.42, 'walk', 25, skin=0, woman=True, holds='jar', phase=0.12)
        body, shade = take((0.0, -0.16, 0.9, 0.56), 640, 32)
        join(body, shade).save(f'{OUT}/being-woman.png')
        print('woman', flush=True)

# ---------------------------------------------------------------- buildings, for the register and for the map

if WHAT == 'buildings':
    for asked in ONLY:
        name, _, look = asked.partition('/')
        m = stage.MODELS[name]
        for full, lk in bake.looks(m):
            if (look and full.endswith('/' + look)) or (not look):
                shot = bake.shoot(m, lk, os.environ.get('STATE', 'work'), SAMPLES, int(os.environ.get('PPT', '96')), ('body', 'shadow'))
                join(bake.finish(shot['body']), shot['shadow'], 0.62).save(f'{OUT}/b-{name}{("-" + full.split("/")[1]) if "/" in full else ""}.png')
                print(full, shot['frame'], flush=True)
                break
