# SPDX-License-Identifier: GPL-3.0-or-later
"""The workshops: potter, weaver, papyrus maker, coppersmith, goldsmith. Evidence: docs/research/visual/crafts-goods.md."""
import math

import bpy
import numpy as np

from nile import *
from nile import materials, stage
from nile.shapes import ball, box, cylinder, heap, lathe, mesh, rod, sheet, terrain, tube

# Tones that only the workshops need.
OWN = {
    'potwet': dict(base='#6b5a4b', shade='#554638', light='#806d5b', bump=0.2, rough=0.6),
    'potdry': dict(base='#a18f79', shade='#8a7862', light='#b5a48d', bump=0.2),
    'potred': dict(base='#a4694d', shade='#844f38', light='#bb8265', bump=0.2, rough=0.8),
    'potbuff': dict(base='#c4a581', shade='#a98a66', light='#d6bc9a', bump=0.2, rough=0.8),
    'ash': dict(base='#8b8379', shade='#6d655c', light='#a59d92', bump=0.8),
    'clayheap': dict(base='#665748', shade='#564839', light='#786754', bump=0.6, rough=0.7),
    'straw': dict(base='#c4a868', shade='#a28748', light='#d9c28a', bump=0.6, fibre='x'),
    'flax': dict(base='#c9b070', shade='#a8904f', light='#dcc790', bump=0.6),
}


def own(name):
    return materials.custom(name, **OWN[name]) if name in OWN else name


# ---------------------------------------------------------------- helpers

def turned(places, profile, m, n=11):
    """Many pots of one shape in one object. Places: (x, y, z, size) and, if it does not stand upright, (lean in degrees, way in degrees)."""
    if not stage.wanted():
        return
    v, f = [], []
    k = len(profile)
    for p in places:
        x, y, z, s = p[:4]
        lean, way = (math.radians(p[4]), math.radians(p[5])) if len(p) > 4 else (0.0, 0.0)
        a = len(v)
        for r, h in profile:
            for i in range(n):
                t = math.tau * i / n
                px, py, pz = r * s * math.cos(t), r * s * math.sin(t), h * s
                px, pz = px * math.cos(lean) + pz * math.sin(lean), pz * math.cos(lean) - px * math.sin(lean)
                v.append((x + px * math.cos(way) - py * math.sin(way), y + px * math.sin(way) + py * math.cos(way), z + pz))
        for j in range(k - 1):
            for i in range(n):
                q, w = a + j * n + i, a + j * n + (i + 1) % n
                f.append((q, w, w + n, q + n))
        f += [tuple(range(a, a + n)), tuple(range(a + (k - 1) * n, a + k * n))]
    mesh(v, f, own(m), smooth=True, name='pots')


# Shapes of the pyramid age and after, for a pot of size 1 (0.1 tile, 46 cm, high): (radius, height) from the foot up and into the mouth.
BEERJAR = [(0.008, 0), (0.022, 0.018), (0.030, 0.045), (0.031, 0.068), (0.025, 0.088), (0.022, 0.1), (0.017, 0.098), (0.016, 0.075)]
ROUNDJAR = [(0.012, 0), (0.036, 0.016), (0.047, 0.044), (0.041, 0.07), (0.023, 0.086), (0.029, 0.1), (0.021, 0.098), (0.017, 0.08)]
MOULD = [(0.014, 0), (0.02, 0.012), (0.026, 0.05), (0.046, 0.086), (0.047, 0.094), (0.038, 0.09), (0.018, 0.03)]
DISH = [(0.015, 0), (0.044, 0.02), (0.054, 0.036), (0.047, 0.036), (0.030, 0.016)]


def over(profile):
    """The same pot standing on its mouth."""
    top = max(h for _, h in profile)
    outer = profile[:max(range(len(profile)), key=lambda i: profile[i][1]) + 1]
    return [(r, top - h) for r, h in reversed(outer)]


def rows(x, y, nx, ny, dx, dy, salt, gaps=0.05, size=(0.9, 1.1), stray=0.1):
    """Places in uneven rows, a few of them empty."""
    c = rng(f'rows{salt}')
    return [(x + i * dx + c.gauss(0, stray * dx), y + j * dy + c.gauss(0, stray * dy) + i * 0.004, 0.0, c.uniform(*size)) for j in range(ny) for i in range(nx) if c.random() > gaps]


def chips(x, y, r, h, n, size, m, z=0.0, flat=0.35, long=1.6, squash=0.8, salt=0):
    """A loose heap of broken bits in one object: sherds, charcoal, pith."""
    if not stage.wanted():
        return
    c = rng(f'chips{x:.2f}{y:.2f}{salt}')
    v, f = [], []
    for _ in range(n):
        q, a = r * math.sqrt(c.random()), c.uniform(0, math.tau)
        s = size * c.uniform(0.5, 1.2)
        cx, cy, cz = x + q * math.cos(a), y + q * math.sin(a) * squash, z + h * (1 - (q / r) ** 1.5) * c.uniform(0.75, 1.0) + s * 0.1
        t, tx, ty = c.uniform(0, math.tau), c.gauss(0, 0.35), c.gauss(0, 0.35)
        k = len(v)
        for sz in (0, 1):
            for sx, sy in ((-1, -0.8), (1, -1), (0.85, 1), (-1, 0.9)):
                px, py = sx * s * long / 2, sy * s / 2
                gx, gy = px * math.cos(t) - py * math.sin(t), px * math.sin(t) + py * math.cos(t)
                v.append((cx + gx, cy + gy, max(0.001, cz + gx * tx + gy * ty + sz * s * flat)))
        f += [tuple(k + i for i in q4) for q4 in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    mesh(v, f, own(m), name='chips')


def stain(x, y, rx, ry, tone, strength=0.8, salt=0, z=0.004, wave=9.0):
    """What work leaves on the ground (ash, wet clay, dust of charcoal): a mark without an edge. Only the camera sees it, so that it throws no shadow."""
    if not stage.wanted():
        return
    if stage.now.flip is not None:
        middle = stage.now.flip - x
    else:
        middle = x
    m = bpy.data.materials.new(f'stain{x:.2f}{y:.2f}{salt}')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()

    def node(kind, **put):
        n = nt.nodes.new(kind)
        for key, val in put.items():
            setattr(n, key, val)
        return n

    def calc(op, a, b):
        n = node('ShaderNodeMath', operation=op)
        for i, val in enumerate((a, b)):
            if isinstance(val, (int, float)):
                n.inputs[i].default_value = val
            else:
                nt.links.new(val, n.inputs[i])
        return n.outputs[0]
    geo, sep = node('ShaderNodeNewGeometry'), node('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    dx, dy = calc('DIVIDE', calc('SUBTRACT', sep.outputs[0], middle), rx), calc('DIVIDE', calc('ADD', sep.outputs[1], y), ry)
    far = calc('SQRT', calc('ADD', calc('MULTIPLY', dx, dx), calc('MULTIPLY', dy, dy)), 0)
    big, fine = node('ShaderNodeTexNoise'), node('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value, fine.inputs['Scale'].default_value = wave, 60
    big.inputs['Detail'].default_value, fine.inputs['Detail'].default_value = 5, 4
    for t in (big, fine):
        nt.links.new(geo.outputs['Position'], t.inputs['Vector'])
    edge = calc('ADD', far, calc('ADD', calc('MULTIPLY', calc('SUBTRACT', big.outputs['Fac'], 0.5), 1.5), calc('MULTIPLY', calc('SUBTRACT', fine.outputs['Fac'], 0.5), 0.55)))
    span = node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
    span.inputs['From Min'].default_value, span.inputs['From Max'].default_value = 1.0, 0.3
    span.inputs['To Min'].default_value, span.inputs['To Max'].default_value = 0.0, strength
    nt.links.new(edge, span.inputs[0])
    seen = node('ShaderNodeLightPath').outputs['Is Camera Ray']
    share = calc('MULTIPLY', span.outputs[0], seen)
    ramp = node('ShaderNodeValToRGB')
    how = OWN.get(tone) or materials.TABLE[tone]
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.38, 0.64
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = materials._linear(how['shade']), materials._linear(how['light'])
    nt.links.new(fine.outputs['Fac'], ramp.inputs[0])
    skin, clear, both, out = node('ShaderNodeBsdfDiffuse'), node('ShaderNodeBsdfTransparent'), node('ShaderNodeMixShader'), node('ShaderNodeOutputMaterial')
    nt.links.new(ramp.outputs[0], skin.inputs[0])
    nt.links.new(share, both.inputs[0])
    nt.links.new(clear.outputs[0], both.inputs[1])
    nt.links.new(skin.outputs[0], both.inputs[2])
    nt.links.new(both.outputs[0], out.inputs[0])
    n = 24
    with stage.item():
        mesh([(x + rx * 1.25 * math.cos(math.tau * i / n), y + ry * 1.25 * math.sin(math.tau * i / n), z) for i in range(n)], [tuple(range(n))], m, name='stain')


def hollow(x, y, a, b, deep, tones, steps=0, floor=0.62):
    """An oval hole dug in the ground with a low trodden rim; `steps` cut into its south end. The first tone is that of its sides, the second of its floor."""
    def height(gx, gy):
        q = np.sqrt(((gx - x) / a) ** 2 + ((gy - y) / b) ** 2) + 0.035 * np.sin(gx * 31 + gy * 17) + 0.02 * np.sin(gy * 53 - gx * 23)
        z = np.interp(q, [0, floor, 1.0, 1.12, 1.34], [-deep, -deep * 0.94, 0.004, 0.014, -0.012])
        if steps:
            t = np.clip((gy - y) / (b * 0.98), 0, 1)
            tread = -deep * (1 - np.floor(t * (steps + 1)) / (steps + 0.35))
            z = np.where((np.abs(gx - x) < a * 0.62) & (gy > y) & (q < 1.06), np.minimum(np.maximum(tread, z), 0.006), z)
        return z
    with stage.paving():
        terrain(x - a * 1.4, y - b * 1.4, 2.8 * a, 2.8 * b, height, [own(t) for t in tones], which=lambda gx, gy, gz: (gz < -deep * 0.72).astype(int) if len(tones) > 1 else 0 * gz, cell=0.014, pit=True)
        if stage.wanted():
            stage.dig([(x + a * 1.1 * math.cos(math.tau * i / 28), y + b * 1.1 * math.sin(math.tau * i / 28)) for i in range(28)])


def scorched(name, cold, hot, low, high):
    """Mud brick that fire has burnt: from `cold` at height `low` to the tone `hot` at `high`, by an uneven line."""
    if name in materials._made:
        return name
    m = M(cold).copy()
    nt = m.node_tree
    skin = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    before = skin.inputs['Base Color'].links[0].from_socket
    geo, sep, noise = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 11, 5
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    nt.links.new(geo.outputs['Position'], noise.inputs['Vector'])
    lift = nt.nodes.new('ShaderNodeMath')
    lift.operation = 'MULTIPLY_ADD'
    lift.inputs[1].default_value = 0.34
    nt.links.new(noise.outputs['Fac'], lift.inputs[0])
    nt.links.new(sep.outputs[2], lift.inputs[2])
    span = nt.nodes.new('ShaderNodeMapRange')
    span.inputs['From Min'].default_value, span.inputs['From Max'].default_value = low + 0.17, high + 0.17
    span.inputs['To Max'].default_value = 0.8
    nt.links.new(lift.outputs[0], span.inputs[0])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(span.outputs[0], mix.inputs[0])
    nt.links.new(before, mix.inputs[6])
    mix.inputs[7].default_value = materials._linear(hot)
    nt.links.new(mix.outputs[2], skin.inputs['Base Color'])
    materials._made[name] = m
    return name


def embers(x, y, z, r, n=26, h=0.012):
    """Glowing charcoal: only while people work."""
    from nile.props import _fire
    with working():
        _fire()
        lathe(x, y, [(r, 0), (r * 0.7, h * 0.7), (0.002, h)], 'fire', z, n=12)
        chips(x, y, r * 1.05, h, n, r * 0.3, 'charcoal', z=z + 0.002, flat=0.7, long=1.2, squash=1.0)


# ---------------------------------------------------------------- potter

def tower_kiln(x, y, r, h, flare=0.0, firing=True, deep=0.11):
    """A round kiln of brick, open at the top, its fire hole at the foot of a sunken stoking place with steps (crafts-goods.md, potter)."""
    burnt = scorched('kilnburnt', 'mudplain', '#a8714f', 0.2, 0.42)
    lip = r * (0.86 + flare)
    hollow(x, y + r + 0.13, 0.15, 0.24, deep, ('ash', 'charcoal'), steps=2)
    lathe(x, y, [(r, -deep), (r * 1.01, 0), (r * 0.99, h * 0.3), (lip * 1.02, h * 0.85), (lip, h), (lip * 0.76, h * 1.005), (lip * 0.74, h * 0.72)], burnt, n=30)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    # a brick frame round the fire hole, sooty above
    box(x - 0.075, y + r * 0.9, 0.15, 0.05, 0.14 + deep * 0.4, 'mudplain', z=-deep, bevel=0.014)
    with stage.core():
        box(x - 0.047, y + r * 0.9 + 0.03, 0.094, 0.0235, 0.105 + deep * 0.2, 'dark', z=-deep + 0.002, bevel=0)
        box(x - 0.04, y + r * 0.9 + 0.045, 0.08, 0.008, 0.04, 'charcoal', z=-deep + 0.1 + deep * 0.2, bevel=0.003)
    inner = lip * 0.72
    c = rng(f'kiln{x}')
    with item():
        spots = [(0, 0)] + [(inner * 0.4 * math.cos(a), inner * 0.4 * math.sin(a)) for a in (0.4, 1.7, 2.9, 4.2, 5.4)] + [(inner * 0.8 * math.cos(a * 0.52), inner * 0.8 * math.sin(a * 0.52)) for a in range(12)]
        turned([(x + a, y + b, h * (0.70 if firing else 0.62) + c.uniform(-0.01, 0.012), c.uniform(0.75, 0.9)) for a, b in (spots if firing else spots[:13])], over(BEERJAR), 'potdry')
    if firing:
        with working():
            chips(x, y, inner * 1.02, 0.03, 90, 0.032, 'potred', z=h * 0.93, flat=0.2, squash=1.0)
            embers(x, y + r + 0.075, -deep + 0.006, 0.034, 14)
        smoke(x, y, h + 0.02, 1.6)


def wheel(x, y, r=0.066, h=0.05):
    """The low wheel of the pyramid age and after: a flat disc on a stone half buried in the ground, its top halfway up the calf."""
    lathe(x, y, [(0.036, 0), (0.026, h * 0.55), (0.018, h * 0.72)], 'basalt', n=14)
    lathe(x, y, [(r * 0.9, 0), (r, 0.004), (r, 0.013), (r * 0.94, 0.016)], 'clay', h * 0.7, n=26)
    lathe(x, y, [(r * 0.94, 0), (r * 0.93, 0.0015)], 'plasterwarm', h * 0.7 + 0.0155, n=26)


def grass_bundles(x, y, n, turn=0.0, length=0.3, m='straw'):
    """Fuel: dry grass tied in bundles, thrown in a low pile."""
    c = rng(f'fuel{x}{y}')
    for i in range(n):
        layer = 0 if i < (n + 1) // 2 + 1 else 1
        k = i if layer == 0 else i - (n + 1) // 2 - 0.5
        a = math.radians(turn + c.uniform(-9, 9))
        cx, cy, z = x - math.sin(a) * k * 0.066, y + math.cos(a) * k * 0.066, layer * 0.05
        long = length * c.uniform(0.85, 1.1)
        stalks = []
        for _ in range(46):
            u, w = c.gauss(0, 0.016), c.uniform(0.004, 0.056)
            e, g = long * c.uniform(0.40, 0.56), c.uniform(0.40, 0.52) * long
            stalks.append(((cx - math.cos(a) * g - math.sin(a) * u * 1.7, cy - math.sin(a) * g + math.cos(a) * u * 1.7, z + w), (cx + math.cos(a) * e - math.sin(a) * u, cy + math.sin(a) * e + math.cos(a) * u, z + w * 0.8)))
        reeds(stalks, own(m), thick=0.0055, seed=f'fuel{x}{y}{i}')
        rod((cx - math.cos(a) * 0.006, cy - math.sin(a) * 0.006, z + 0.03), (cx + math.cos(a) * 0.006, cy + math.sin(a) * 0.006, z + 0.03), 0.032, 'rope', n=10)


def kiln_bank(x, y, w, d, h):
    """The bank of earth behind the kilns, from which their tops are reached."""
    def height(gx, gy):
        side = np.clip(1.22 - np.abs((gx - x - w / 2) / (w / 2 * (1 + 0.06 * np.sin(gy * 21)))) ** 3, 0, 1)
        front = np.clip((y + d - gy + 0.03 * np.sin(gx * 13) + 0.015 * np.sin(gx * 37)) / (d * 0.5), 0, 1) ** 0.75
        z = h * side * front
        return z + 0.010 * np.sin(gx * 23) * np.sin(gy * 19) * np.clip(z / 0.05, 0, 1) - 0.004
    with paving():
        terrain(x, y, w, d, height, 'mudfoot')


def sunk_jar(x, y, r=0.05):
    """A big water jar sunk in the ground to its rim."""
    lathe(x, y, [(r * 1.0, 0), (r * 1.08, 0.012), (r * 0.98, 0.02), (r * 0.8, 0.014), (r * 0.72, 0.004)], own('potred'), n=22)
    lathe(x, y, [(r * 0.76, 0), (r * 0.75, 0.002)], 'water', 0.006, n=20)


def ring_of_stones(x, y, a, b, n, size=0.045):
    c = rng(f'stones{x}')
    for i in range(n):
        t = math.tau * (i + c.uniform(-0.25, 0.25)) / n
        s = size * c.uniform(0.6, 1.15)
        ball(x + a * math.cos(t), y + b * math.sin(t), s * 0.22, s * 0.6, 'rock', rz=s * 0.42, n=9, rough=0.16, seed=i)


@model('potter', 2, 2, variants=2)
def potter():
    if variant() == 0:
        court(0.1, 0.12, 1.8, 1.76, 0.2, 'mud', gate=(0.82, 0.4), sides='wns')
        kiln_bank(0.18, 0.17, 1.16, 0.62, 0.21)
        tower_kiln(0.48, 0.66, 0.15, 0.40)
        tower_kiln(0.95, 0.62, 0.13, 0.36, flare=0.24, firing=False)
        stain(0.5, 1.12, 0.36, 0.28, 'ash', 0.85)
        stain(0.95, 1.06, 0.26, 0.2, 'ash', 0.6)
        stain(0.46, 1.5, 0.36, 0.28, 'clayheap', 0.75)
        with item():
            chips(0.72, 0.3, 0.12, 0.04, 70, 0.035, 'potred', z=0.2, flat=0.2)
            chips(1.3, 0.28, 0.14, 0.06, 110, 0.04, 'potred', flat=0.2)
            grass_bundles(0.34, 0.92, 3, 84, 0.26)
            heap(0.3, 1.42, 0.12, 0.12, own('clayheap'), rough=0.05, seed=3)
            wheel(0.72, 1.46)
            turned([(0.72, 1.46, 0.051, 0.62)], ROUNDJAR, 'potwet')
            turned(rows(0.46, 1.68, 5, 1, 0.078, 0.08, 1), ROUNDJAR, 'potwet')
            sunk_jar(0.90, 1.52)
            turned(rows(1.36, 0.46, 6, 4, 0.083, 0.082, 2), BEERJAR, 'potdry')
            turned(rows(1.34, 0.83, 6, 3, 0.086, 0.086, 3), BEERJAR, 'potwet')
            turned(rows(1.36, 1.14, 4, 2, 0.13, 0.125, 4, size=(1.1, 1.35)), ROUNDJAR, 'potdry')
            # the last firing, sorted by the gate
            turned(rows(1.42, 1.5, 6, 2, 0.068, 0.07, 5, gaps=0), over(BEERJAR), 'potred')
            turned([(1.47 + 0.068 * i, 1.54, 0.09, 0.95) for i in range(4)] + [(1.33, 1.66, 0.03, 1.0, 90, 70)], over(BEERJAR), 'potred')
        with working():
            person(0.60, 1.46, 'turn', 'e', wear='loin')
            person(0.5, 1.13, 'squat', 'n', wear='loin')
            person(1.14, 1.36, 'yoke', 'w', wear='loin')
    else:
        court(0.12, 0.12, 1.76, 1.76, 0.19, 'mud', gate=(0.3, 0.38), sides='es')
        # one big kiln with a brick stair to its top
        tower_kiln(1.36, 0.66, 0.19, 0.43, flare=-0.08)
        for i in range(4):
            block(1.58, 0.86 - 0.085 * (i + 1), 0.17, 0.088, 0.062 * (i + 1), 'mud')
        stain(1.38, 1.2, 0.42, 0.3, 'ash', 0.85)
        hollow(0.44, 1.32, 0.27, 0.12, 0.05, ('clayheap', 'mudwet'), floor=0.75)
        stain(0.62, 1.12, 0.46, 0.36, 'clayheap', 0.7)
        with item():
            ring_of_stones(0.44, 1.32, 0.32, 0.17, 17)
            sunk_jar(0.86, 1.36, 0.055)
            heap(0.72, 0.98, 0.15, 0.05, own('clayheap'), rough=0.10, seed=5)
            wheel(1.02, 1.56)
            turned([(1.02, 1.56, 0.051, 0.8)], DISH, 'potwet')
            turned(rows(1.18, 1.68, 6, 1, 0.095, 0.08, 1), DISH, 'potwet')
            turned(rows(0.22, 0.2, 8, 3, 0.088, 0.095, 2), MOULD, 'potdry')
            turned(rows(0.2, 0.5, 7, 3, 0.088, 0.092, 3), MOULD, 'potwet')
            turned(rows(0.96, 0.24, 2, 4, 0.12, 0.12, 6, size=(1.2, 1.45)), ROUNDJAR, 'potbuff')
            grass_bundles(1.62, 1.02, 5, 82, 0.3)
            chips(1.66, 0.26, 0.15, 0.07, 120, 0.042, 'potred', flat=0.2)
            # fired bread moulds, one in another, lying in rows
            for j in range(3):
                turned([(1.42 + 0.036 * i, 1.50 + j * 0.062, 0.048, 0.8, 90, 4 * j - 5) for i in range(9 - j)], MOULD, 'potred')
        with working():
            person(0.72, 0.99, 'tread', 'w', wear='loin', phase=0.2)
            person(0.90, 1.56, 'turn', 'e', wear='loin')
            person(1.36, 1.19, 'squat', 'n', wear='loin')


# ---------------------------------------------------------------- weaver

def strip(p, q, wide, z=0.006, m='linen', salt=0, fringe=True, wave=0.5):
    """A length of cloth lying from p to q on the ground or a roof: uneven edges, soft folds, a fringe at one end."""
    if not stage.wanted():
        return
    c = rng(f'cloth{p}{q}{salt}')
    dx, dy = q[0] - p[0], q[1] - p[1]
    long = math.hypot(dx, dy)
    ux, uy = dx / long, dy / long
    nl, nw = max(6, round(long / 0.022)), 9
    a, b, e = c.uniform(0, 6), c.uniform(0, 6), c.uniform(24, 34)
    v, f = [], []
    for side in (1, 0):
        for i in range(nl + 1):
            s = long * i / nl
            for k in range(nw + 1):
                t = (k / nw - 0.5) * wide * (1 + 0.05 * math.sin(s * 9 + b)) + 0.012 * wave * math.sin(s * 7 + a)
                up = 0.004 + 0.009 * wave * max(0, math.sin(t * e + s * 11 + a) * math.sin(s * 6 + b)) + 0.005 * wave * max(0, math.sin(s * 41 + t * 8 + a))
                v.append((p[0] + ux * s - uy * t, p[1] + uy * s + ux * t, z + (up if side else 0)))
    n, w = (nl + 1) * (nw + 1), nw + 1
    for o in (0, n):
        f += [(o + i * w + k, o + i * w + k + 1, o + (i + 1) * w + k + 1, o + (i + 1) * w + k) for i in range(nl) for k in range(nw)]
    rim = [k for k in range(w)] + [i * w + nw for i in range(1, nl + 1)] + [nl * w + k for k in range(nw - 1, -1, -1)] + [i * w for i in range(nl - 1, 0, -1)]
    f += [(r, rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)] + n, r + n) for i, r in enumerate(rim)]
    mesh(v, f, m, smooth=True, name='cloth')
    if fringe:
        ends = []
        for i in range(int(wide / 0.009)):
            t = -wide / 2 + 0.005 + i * 0.009
            ends.append(((q[0] - uy * t, q[1] + ux * t, z + 0.004), (q[0] - uy * (t + c.gauss(0, 0.004)) + ux * c.uniform(0.02, 0.034), q[1] + ux * (t + c.gauss(0, 0.004)) + uy * c.uniform(0.02, 0.034), z)))
        reeds(ends, m, thick=0.0022, seed=f'fringe{p}')


def ground_loom(x, y, long=0.58, wide=0.25, along='x', done=0.4):
    """Two beams on the earth, each held by two pegs; the threads stretched flat between them a hand above the soil."""
    def at(a, b, z):       # a along the threads, b across them
        return (x + a, y + b, z) if along == 'x' else (x + b, y + a, z)
    z = 0.03
    for a in (0, long):
        rod(at(a, -0.045, z), at(a, wide + 0.045, z), 0.0125, 'wood')
        for b in (-0.025, wide + 0.025):
            out = -0.014 if a else 0.014
            rod(at(a + out, b, 0), at(a - out * 0.6, b, 0.075), 0.0105, 'woodup')
    c = rng(f'loom{x}{y}')
    n = round(wide / 0.0098)
    lines = []
    for i in range(n):
        b = wide * (i + 0.5) / n + c.gauss(0, 0.0012)
        lines.append((at(long * done, b, z + 0.004), at(long, b, z + 0.006 + 0.004 * (i % 2))))
    reeds(lines, 'linen', thick=0.0031, seed=f'warp{x}{y}')
    p, q = (at(0.004, wide / 2, 0), at(long * done, wide / 2, 0))
    strip(p[:2], q[:2], wide * 0.985, z=z + 0.002, salt=9, fringe=False, wave=0.12)
    rod(at(0, 0.004, z + 0.002), at(0, wide - 0.004, z + 0.002), 0.021, 'linen', n=12)      # what is woven, rolled on its beam
    # heddle rod on two stones, shed stick, the flat wooden beater
    h = long * (done + 0.25)
    rod(at(h, -0.05, z + 0.032), at(h, wide + 0.05, z + 0.032), 0.0075, 'woodpale')
    for b in (-0.04, wide + 0.04):
        px, py, _ = at(h, b, 0)
        ball(px, py, 0.02, 0.022, 'rock', rz=0.024, n=8, rough=0.12, seed=int(b * 100) + 7)
    rod(at(h + 0.09, -0.03, z + 0.012), at(h + 0.09, wide + 0.03, z + 0.012), 0.010, 'wood')
    s0, s1 = at(long * done + 0.03, -0.06, z + 0.011), at(long * done + 0.05, wide * 0.9, z + 0.011)
    sheet([s0, s1, (s1[0] + (0.028 if along == 'x' else 0), s1[1] + (0 if along == 'x' else 0.028), s1[2]), (s0[0] + (0.028 if along == 'x' else 0), s0[1] + (0 if along == 'x' else 0.028), s0[2])], 'wood', 0.006, 2)


def folded(x, y, n, w=0.12, d=0.085, z=0.0, m='linen'):
    """A pile of folded linen."""
    c = rng(f'folded{x}{y}')
    for i in range(n):
        k = c.uniform(0.92, 1.05)
        box(x + c.uniform(-0.006, 0.006), y + c.uniform(-0.005, 0.005), w * k, d * k, 0.017, m, z=z + i * 0.0175, turn=c.uniform(-4, 4), bevel=0.007)


def line_of_cloth(x0, x1, y, h, pieces, m='linen'):
    """Wet lengths hung over a rope between posts."""
    c = rng(f'line{x0}{y}')
    for x in (x0, x1):
        rod((x, y, 0), (x + c.uniform(-0.012, 0.012), y, h + 0.03), 0.013, 'woodup')
        rod((x + (0.05 if x == x1 else -0.05), y + 0.05, 0), (x, y, h * 0.86), 0.006, 'rope', n=5)
    sag = lambda x: 0.03 * math.sin(math.pi * (x - x0) / (x1 - x0))  # noqa: E731
    tube([(x0 + (x1 - x0) * i / 10, y, h - sag(x0 + (x1 - x0) * i / 10)) for i in range(11)], 0.005, 'rope', n=5)
    for a, b, drop in pieces:
        if not stage.wanted():
            return
        nx, nz, v, f = 26, 12, [], []
        fold = c.uniform(0, 6)
        for k in range(nz * 2 + 1):
            t = k / nz - 1             # -1 the back hem, 0 on the rope, 1 the front hem
            for i in range(nx + 1):
                px = a + (b - a) * i / nx
                ripple = (0.011 * math.sin(px * 58 + fold) + 0.006 * math.sin(px * 113 + fold * 2)) * min(1, abs(t) * 1.6)
                long = drop * (0.72 if t < 0 else 1)
                v.append((px + 0.01 * abs(t) * math.sin(fold + i), y + 0.012 * (1 if t > 0 else -1) * min(1, abs(t) * 5) + ripple, h - sag(px) + 0.006 - long * abs(t)))
        w = nx + 1
        f = [(k * w + i, k * w + i + 1, (k + 1) * w + i + 1, (k + 1) * w + i) for k in range(nz * 2) for i in range(nx)]
        o = mesh(v, f, m, smooth=True, name='cloth')
        if o:
            thick = o.modifiers.new('thick', 'SOLIDIFY')
            thick.thickness = 0.004


def thread_balls(x, y, n, z=0.0, m='linen'):
    c = rng(f'balls{x}{y}')
    for i in range(n):
        ball(x + c.uniform(-0.05, 0.05), y + c.uniform(-0.035, 0.035), z + 0.013, 0.0135, m, n=9)


def flax_heap(x, y, length=0.2, r=0.1, n=260, m='flax'):
    """Stripped fibre and stalks in a loose yellow heap."""
    c = rng(f'flax{x}{y}')
    lines = []
    for _ in range(n):
        q, a, t = r * math.sqrt(c.random()), c.uniform(0, math.tau), c.gauss(0, 0.35)
        cx, cy, z = x + q * math.cos(a), y + q * math.sin(a) * 0.7, 0.085 * (1 - (q / r) ** 1.6) * c.uniform(0.6, 1.0) + 0.004
        k = length * c.uniform(0.3, 0.5)
        lines.append(((cx - k * math.cos(t), cy - k * math.sin(t), z * 0.7), (cx + k * math.cos(t), cy + k * math.sin(t), z * 0.8)))
    reeds(lines, own(m), thick=0.005, seed=f'flax{x}')


@model('weaver', 2, 2, variants=2)
def weaver():
    if variant() == 0:
        walls(0.12, 0.16, 1.42, 0.6, 0.5, 'mud', door=(0.98, 0.17, 0.34), windows=((0.2, 0.33), (0.62, 0.34)), beams=6)
        low_wall(0.12, 0.72, 0.07, 1.14, 0.2, 'mud')
        with item():
            # the roof: lengths laid out to bleach, one over the parapet
            strip((0.28, 0.29), (1.36, 0.31), 0.13, z=0.505)
            strip((0.3, 0.52), (0.98, 0.50), 0.12, z=0.505, salt=2)
            folded(1.2, 0.46, 4, z=0.5)
            sheet([(0.46, 0.70, 0.592), (0.64, 0.70, 0.592), (0.645, 0.792, 0.33), (0.455, 0.792, 0.33)], 'linen', 0.005, 8, 0, 0.004, 3)
            ground_loom(0.32, 0.98, 0.64, 0.25, 'x', 0.42)
            ground_loom(1.24, 1.06, 0.6, 0.23, 'y', 0.25)
            strip((1.68, 0.5), (1.70, 1.52), 0.17, salt=4)
            strip((0.3, 1.74), (1.02, 1.72), 0.15, salt=5)
            flax_heap(0.36, 1.48)
            basket(0.62, 1.52, 0.055, 0.05)
            thread_balls(0.62, 1.52, 7, 0.04)
            jars([(0.98, 1.50), (1.07, 1.53)], 'potpale', 0.8)
            bowl(0.90, 1.44, 0.04)
        with working():
            person(0.70, 0.90, 'weave', 's', woman=True)
            person(0.70, 1.33, 'weave', 'n', woman=True)
            person(1.05, 1.40, 'spin', 's', woman=True)
            person(0.50, 1.50, 'sit', 'w', woman=True)
    else:
        walls(0.12, 0.14, 0.66, 1.16, 0.54, 'mud', door=(0.36, 0.17, 0.34), windows=((0.12, 0.36),), beams=3)
        walls(0.76, 0.14, 0.5, 0.42, 0.4, 'mud', parapet=0.05, beams=0)
        low_wall(1.24, 0.14, 0.64, 0.07, 0.24, 'mud')
        with fragile():
            pole_shade(0.96, 0.66, 0.56, 0.34, 0.36, slope=0.02)
        with item():
            strip((0.3, 0.26), (0.32, 1.16), 0.15, z=0.545)
            folded(0.5, 0.96, 3, z=0.54)
            mat_on_roof(0.82, 0.2, 0.36, 0.26, 0.4)
            ground_loom(0.94, 0.96, 0.66, 0.24, 'x', 0.5)
            basket(1.02, 0.72, 0.05, 0.045)
            thread_balls(1.02, 0.72, 5, 0.035)
            strip((0.98, 1.54), (1.80, 1.50), 0.15, salt=3)
            strip((0.94, 1.75), (1.66, 1.74), 0.15, salt=4)
            flax_heap(0.36, 1.62)
            box(0.56, 1.5, 0.09, 0.07, 0.04, 'rock', bevel=0.012)
            rod((0.60, 1.62, 0.012), (0.72, 1.68, 0.012), 0.011, 'woodpale', r2=0.015)
            jars([(0.2, 1.42), (0.29, 1.40)], 'pot', 0.8)
        with fragile():
            line_of_cloth(1.24, 1.84, 0.42, 0.42, ((1.29, 1.5, 0.3), (1.55, 1.79, 0.26)))
        with working():
            person(1.22, 0.90, 'weave', 's', woman=True)
            person(1.22, 1.31, 'weave', 'n', woman=True)
            person(0.80, 1.54, 'pound', 'w', woman=True)
            person(1.74, 1.18, 'spin', 'w', woman=True)


def mat_on_roof(x, y, w, d, z, m='reedx'):
    """A mat laid out on a roof, one corner turned by the wind."""
    c = rng(f'mat{x}{y}')
    n = round(d / 0.011)
    reeds([((x + c.uniform(0, 0.012), y + d * i / n, z + 0.004), (x + w - c.uniform(0, 0.012), y + d * i / n + c.gauss(0, 0.002), z + 0.004 + (0.014 if i > n - 4 else 0))) for i in range(n)], m, thick=0.0062, seed=f'mat{x}{y}')
    for t in (0.12, 0.5, 0.88):
        rod((x + w * t, y, z + 0.012), (x + w * t, y + d, z + 0.014), 0.0035, 'rope', n=4)
