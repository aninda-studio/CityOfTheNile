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
    'potred': dict(base='#9c664b', shade='#7d4c37', light='#b48062', bump=0.2, rough=0.8),
    'potbuff': dict(base='#c4a581', shade='#a98a66', light='#d6bc9a', bump=0.2, rough=0.8),
    'ash': dict(base='#8b8379', shade='#6d655c', light='#a59d92', bump=0.8),
    'clayheap': dict(base='#665748', shade='#564839', light='#786754', bump=0.6, rough=0.7),
    'straw': dict(base='#c3ac7c', shade='#a48c5d', light='#d6c39a', bump=0.6, fibre='x'),
    'stalkgreen': dict(base='#77854e', shade='#5c6a39', light='#919d66', bump=0.2, fibre='y'),
    'stalkdry': dict(base='#a39c68', shade='#857d4c', light='#bab484', bump=0.3, fibre='y'),
    'linenold': dict(base='#d9cdb2', shade='#c2b392', light='#e7ddc7', bump=0.15),
    'newrope': dict(base='#8f8a5b', shade='#716c42', light='#aaa577', bump=0.6),
    'mouldtop': dict(base='#3a302a', shade='#2b231e', light='#4b3f37', bump=0.3),
    'stalkroot': dict(base='#8a6246', shade='#6c4a34', light='#a57d5c', bump=0.3),
    'pith': dict(base='#e6dfc6', shade='#cfc6a6', light='#f2eddb', bump=0.15),
    'papyrusfresh': dict(base='#e4d9b4', shade='#d2c596', light='#efe7ca', bump=0.15, fibre='y'),
    'firedclay': dict(base='#a4785b', shade='#825a42', light='#bd9374', bump=0.4),
    'jarwater': dict(base='#3f5552', shade='#2f413f', light='#5b716c', bump=0.1, rough=0.15),
    'flax': dict(base='#c9b070', shade='#a8904f', light='#dcc790', bump=0.6),
}


def own(name):
    """A tone of this file (kept under a name of its own: all model files share one table), or the kit's."""
    return materials.custom('crafts.' + name, **OWN[name]) and 'crafts.' + name if name in OWN else name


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


def rows(x, y, nx, ny, dx, dy, salt, gaps=0.05, size=(0.88, 1.12), stray=0.15):
    """Places in uneven rows, a few of them empty."""
    c = rng(f'rows{salt}')
    bow, lean = [c.uniform(-0.3, 0.3) * dy for _ in range(ny)], [c.gauss(0, 0.25) * dx for _ in range(ny)]
    return [(x + i * dx + lean[j] + c.gauss(0, stray * dx), y + j * dy + bow[j] * math.sin(3 * i / nx) + c.gauss(0, stray * dy * 0.7), 0.0, c.uniform(*size)) for j in range(ny) for i in range(nx) if c.random() > gaps]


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
    rim = node('ShaderNodeMapRange')                # nothing is left of it where the sheet that carries it ends
    rim.inputs['From Min'].default_value, rim.inputs['From Max'].default_value = 1.2, 0.85
    nt.links.new(far, rim.inputs[0])
    seen = node('ShaderNodeLightPath').outputs['Is Camera Ray']
    share = calc('MULTIPLY', calc('MULTIPLY', span.outputs[0], rim.outputs[0]), seen)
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
        o = mesh([(x + rx * 1.25 * math.cos(math.tau * i / n), y + ry * 1.25 * math.sin(math.tau * i / n), z) for i in range(n)], [tuple(range(n))], m, name='stain')
    if o is not None:                               # there is none on a building site
        o.visible_shadow = False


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
    new = state().startswith('site')        # not yet fired: no ash, no scorching
    hollow(x, y + r + 0.13, 0.15, 0.24, deep, ('mudfoot', 'muddark') if new else ('ash', 'charcoal'), steps=2)
    if new:         # laid brick by brick as a ring, so that the kit's cut leaves it open
        n = 20
        for i in range(n):
            t0, t1 = math.tau * i / n, math.tau * (i + 1.04) / n
            v = [(x + q * math.cos(t), y + q * math.sin(t), z) for q0, q1, z in ((r, r * 0.74, -deep), (r, r * 0.74, h * 0.3), (lip, lip * 0.74, h)) for q, t in ((q0, t0), (q0, t1), (q1, t1), (q1, t0))]
            mesh(v, [(0, 1, 2, 3), (8, 9, 10, 11)] + [(k + a, k + (a + 1) % 4, k + 4 + (a + 1) % 4, k + 4 + a) for k in (0, 4) for a in range(4)], 'mudplain', name='ring')
    else:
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
            embers(x, y + r + 0.066, -deep + 0.006, 0.03, 34)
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
    lathe(x, y, [(r * 1.0, 0), (r * 1.08, 0.012), (r * 0.98, 0.02), (r * 0.8, 0.014), (r * 0.72, 0.004)], own('potwet'), n=22)
    lathe(x, y, [(r * 0.76, 0), (r * 0.75, 0.002)], own('jarwater'), 0.006, n=20)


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
            wheel(0.72, 1.44)
            turned([(0.72, 1.44, 0.051, 0.62)], ROUNDJAR, 'potwet')
            turned(rows(0.44, 1.63, 5, 1, 0.078, 0.08, 1), ROUNDJAR, 'potwet')
            sunk_jar(0.90, 1.52)
            turned(rows(1.36, 0.46, 6, 4, 0.083, 0.082, 2), BEERJAR, 'potdry')
            turned(rows(1.34, 0.83, 6, 3, 0.086, 0.086, 3), BEERJAR, 'potwet')
            turned(rows(1.36, 1.14, 4, 2, 0.13, 0.125, 4, size=(1.1, 1.35)), ROUNDJAR, 'potdry')
            # the last firing, sorted by the gate
            turned(rows(1.42, 1.5, 6, 2, 0.068, 0.07, 5, gaps=0), over(BEERJAR), 'potred')
            turned([(1.47 + 0.068 * i, 1.54, 0.09, 0.95) for i in range(4)] + [(1.33, 1.66, 0.03, 1.0, 90, 70)], over(BEERJAR), 'potred')
        with working():
            person(0.60, 1.44, 'turn', 'e', wear='loin')
            person(0.60, 1.15, 'squat', 250, wear='loin')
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
            wheel(1.06, 1.50)
            turned([(1.06, 1.50, 0.051, 0.8)], DISH, 'potwet')
            turned(rows(0.72, 1.64, 5, 1, 0.105, 0.08, 1), DISH, 'potwet')
            turned(rows(0.22, 0.2, 8, 3, 0.088, 0.095, 2), MOULD, 'potdry')
            turned(rows(0.2, 0.5, 7, 3, 0.088, 0.092, 3), MOULD, 'potwet')
            turned(rows(0.96, 0.24, 2, 4, 0.12, 0.12, 6, size=(1.2, 1.45)), ROUNDJAR, 'potbuff')
            grass_bundles(1.76, 1.06, 3, 86, 0.3)
            chips(1.66, 0.26, 0.15, 0.07, 120, 0.042, 'potred', flat=0.2)
            # fired bread moulds, one in another, lying in rows
            for j in range(3):
                turned([(1.42 + 0.036 * i, 1.50 + j * 0.062, 0.048, 0.8, 90, 4 * j - 5) for i in range(9 - j)], MOULD, 'potred')
        stain(0.96, 1.70, 0.10, 0.05, 'red', 0.55, wave=26)
        with working():
            person(0.72, 0.99, 'tread', 'w', wear='loin', phase=0.2)
            person(0.94, 1.50, 'turn', 'e', wear='loin')
            person(1.27, 1.21, 'squat', 295, wear='loin')


# ---------------------------------------------------------------- weaver

def strip(p, q, wide, z=0.006, m='linen', salt=0, fringe=True, wave=0.5):
    """A length of cloth lying from p to q on the ground or a roof: uneven edges, soft folds, a fringe at one end."""
    if not stage.wanted():
        return
    c = rng(f'cloth{p}{q}{salt}')
    dx, dy = q[0] - p[0], q[1] - p[1]
    long = math.hypot(dx, dy)
    ux, uy = dx / long, dy / long
    if z < 0.05:                                    # nobody treads on clean linen
        hx, hy = wide / 2 * abs(uy), wide / 2 * abs(ux)
        keep_off(min(p[0], q[0]) - hx, min(p[1], q[1]) - hy, abs(dx) + 2 * hx, abs(dy) + 2 * hy)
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
            pole_shade(0.96, 0.62, 0.56, 0.32, 0.36, slope=0.02)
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


# ---------------------------------------------------------------- papyrus maker

def papyrus_stalks(x, y, long, wide, n, layers=3, salt=0, turn=0.0, splay=0.05, dry=0.25, tied=()):
    """Cut papyrus lying in a heap, feet to the south: green, brown at the root, thick as a wrist below and thin above."""
    c = rng(f'stalks{x}{y}{salt}')
    green, old, root = [], [], []
    s, k = math.sin(math.radians(turn)), math.cos(math.radians(turn))
    for i in range(n):
        layer = c.randrange(layers)
        u = c.uniform(-0.5, 0.5) * wide * (1 - 0.22 * layer)
        z = 0.004 + layer * 0.021 + c.uniform(0, 0.006)
        a, b = c.uniform(-0.05, 0.07) * long, long * c.uniform(0.84, 1.04)
        t = c.gauss(0, splay)
        p = lambda q, off: (x + (u + t * q + off) * k + q * s, y - q * k + (u + t * q) * s)  # noqa: E731
        foot, neck, tip = p(a, 0), p(a + 0.10, 0), p(b, 0)
        (old if c.random() < dry else green).append(((*neck, z), (*tip, z * 0.9)))
        root.append(((*foot, z), (*neck, z)))
    reeds(green, own('stalkgreen'), thick=0.0082, seed=f'green{x}{salt}')
    reeds(old, own('stalkdry'), thick=0.0078, seed=f'old{x}{salt}')
    reeds(root, own('stalkroot'), thick=0.0092, seed=f'root{x}{salt}')
    for q in tied:
        cx, cy, half = x + q * long * s, y - q * long * k, wide * 0.56
        tube([(cx - half * k, cy - half * s, 0.004), (cx - half * 0.7 * k, cy - half * 0.7 * s, layers * 0.024), (cx, cy, layers * 0.024 + 0.012), (cx + half * 0.7 * k, cy + half * 0.7 * s, layers * 0.024), (cx + half * k, cy + half * s, 0.004)], 0.0055, 'rope', n=5)


def brush(places, dx=0.0, dy=-1.0, size=0.10):
    """Mops of fine rays, lying where they were cut off."""
    c = rng(f'mop{places[0]}')
    rays = []
    for x, y, z in places:
        for _ in range(26):
            a = math.atan2(dy, dx) + c.gauss(0, 0.62)
            r = size * c.uniform(0.6, 1.1)
            rays.append(((x, y, z + 0.004), (x + r * math.cos(a), y + r * math.sin(a), max(0.003, z + c.gauss(0.0, 0.016)))))
    reeds(rays, 'papyrushead', thick=0.0021, seed=f'mop{places[0]}')


def peelings(x, y, r, h, n=150):
    """Long curled strips of green rind, thrown aside for rope and sandals."""
    c = rng(f'peel{x}{y}')
    for part, tone in ((0, own('stalkgreen')), (1, own('stalkdry'))):
        lines = []
        for _ in range(n // (1 + part)):
            q, a, t = r * math.sqrt(c.random()), c.uniform(0, math.tau), c.uniform(0, math.pi)
            cx, cy, z = x + q * math.cos(a), y + q * math.sin(a) * 0.75, h * (1 - (q / r) ** 1.6) * c.uniform(0.5, 1) + 0.003
            k = c.uniform(0.05, 0.11)
            lines.append(((cx - k * math.cos(t), cy - k * math.sin(t), max(0.003, z - 0.02)), (cx + k * math.cos(t), cy + k * math.sin(t), max(0.003, z - 0.01))))
        reeds(lines, tone, thick=0.0062, seed=f'peel{x}{part}')


def coil(x, y, r):
    """New rope of twisted rind, laid down in a loose coil."""
    c = rng(f'coil{x}{y}')
    points, a = [], 0.0
    for i in range(60):
        a += math.tau / 15
        k = r * (0.62 + 0.38 * abs(math.sin(i * 0.23 + x * 9))) + c.gauss(0, 0.001)
        points.append((x + k * math.cos(a), y + k * math.sin(a) * 0.92, 0.007 + 0.022 * i / 60 + 0.004 * math.sin(i * 0.9)))
    tube(points, 0.0072, own('newrope'), n=6)


def sheets_drying(x, y, nx, ny, step=0.079, size=0.064, z=0.012, gaps=0.08, salt=0):
    """Fresh sheets of papyrus lying flat in the sun, pale straw with faint bands where the strips lie."""
    c = rng(f'sheets{salt}')
    if z < 0.05:
        keep_off(x - step / 2, y - step / 2, nx * step, ny * step * 1.12)
    for m, share in (('papyrus', 0.0), (own('papyrusfresh'), 0.62)):
        v, f = [], []
        d = rng(f'sheets{salt}')
        for j in range(ny):
            for i in range(nx):
                there, tone = d.random() > gaps, d.random()
                w, l, t = size * d.uniform(0.86, 1.08), size * d.uniform(0.92, 1.16), d.gauss(0, 0.05)
                cx, cy = x + i * step + d.gauss(0, 0.004), y + j * step * 1.12 + d.gauss(0, 0.004)
                if not there or (tone > 0.62) != (share > 0):
                    continue
                k = len(v)
                for sz in (0, 1):
                    for sx, sy in ((-1, -1), (0, -1), (1, -1), (1, 1), (0, 1), (-1, 1)):
                        px, py = sx * w / 2, sy * l / 2
                        v.append((cx + px * math.cos(t) - py * math.sin(t), cy + px * math.sin(t) + py * math.cos(t), z + sz * 0.003 + abs(sx) * d.uniform(0, 0.006)))
                f += [tuple(k + a for a in q) for q in ((0, 1, 4, 5), (1, 2, 3, 4), (6, 7, 10, 11), (7, 8, 9, 10), (0, 1, 7, 6), (1, 2, 8, 7), (2, 3, 9, 8), (3, 4, 10, 9), (4, 5, 11, 10), (5, 0, 6, 11))]
        mesh(v, f, m, name='sheets')
    return c


def slab_with_strips(x, y, w=0.13, d=0.10, h=0.035):
    """A flat stone with strips of pith laid side by side, a second layer half laid across them."""
    box(x, y, w, d, h, 'limerough', bevel=0.01)
    c = rng(f'slab{x}')
    n = 7
    reeds([((x + 0.02 + (w - 0.04) * i / n, y + 0.012, h + 0.001), (x + 0.02 + (w - 0.04) * i / n + c.gauss(0, 0.001), y + d - 0.010, h + 0.001)) for i in range(n + 1)], own('pith'), thick=0.0062, seed=f'lay{x}')
    reeds([((x + 0.014, y + 0.018 + i * 0.012, h + 0.004), (x + w - 0.014, y + 0.018 + i * 0.012, h + 0.004)) for i in range(4)], 'papyrus', thick=0.0055, seed=f'across{x}')


def roll(x, y, z=0.0, turn=0.0, long=0.05, r=0.0095):
    a = math.radians(turn)
    rod((x - math.cos(a) * long / 2, y - math.sin(a) * long / 2, z + r), (x + math.cos(a) * long / 2, y + math.sin(a) * long / 2, z + r), r, 'papyrus', n=10)
    rod((x - 0.003 * math.cos(a), y - 0.003 * math.sin(a), z + r), (x + 0.003 * math.cos(a), y + 0.003 * math.sin(a), z + r), r * 1.1, 'rope', n=10)


@model('papyrusMaker', 2, 2)
def papyrus_maker():
    # a low wall keeps the north wind off the sheets; the rest of the place lies open to the marsh
    low_wall(0.12, 0.14, 1.0, 0.075, 0.26, 'mud')
    low_wall(0.12, 0.2, 0.075, 0.86, 0.22, 'mud')
    with fragile():
        pole_shade(0.32, 0.32, 0.62, 0.36, 0.38, m=own('stalkdry'))
    stain(1.42, 1.0, 0.4, 0.34, 'silt', 0.5)
    with item():
        papyrus_stalks(1.60, 1.14, 0.84, 0.28, 80, splay=0.06)
        papyrus_stalks(1.42, 1.10, 0.80, 0.16, 34, salt=2, layers=2, turn=-7, splay=0.05)
        papyrus_stalks(1.72, 1.18, 0.82, 0.16, 30, salt=3, layers=4, turn=9, splay=0.03, dry=0.5)
        papyrus_stalks(1.24, 0.34, 0.66, 0.15, 36, salt=8, layers=3, turn=86, splay=0.05, dry=0.2)      # brought this morning
        c = rng('mops')
        brush([(1.12 + 0.045 * (i % 4) + c.gauss(0, 0.012), 0.84 - 0.05 * (i // 4) + c.gauss(0, 0.012), 0.008 + 0.012 * (i // 4)) for i in range(11)], c.uniform(-0.3, 0), -1.0, 0.085)
        peelings(1.06, 1.18, 0.15, 0.08)
        chips(0.86, 0.98, 0.075, 0.035, 44, 0.02, 'pith', flat=0.8, long=3.0)
        slab_with_strips(0.46, 0.84)
        slab_with_strips(0.24, 0.80, 0.11, 0.12)
        ball(0.63, 0.90, 0.016, 0.016, 'basalt', n=9)
        mat_on_roof(0.16, 1.26, 0.72, 0.25, 0.0, 'reedx')
        mat_on_roof(0.20, 1.55, 0.80, 0.27, 0.0, 'reedx')
        sheets_drying(0.205, 1.31, 9, 3, salt=1)
        sheets_drying(0.25, 1.60, 9, 3, salt=2, gaps=0.2)
        for i, (a, b, z, t) in enumerate(((0.42, 0.50, 0, 5), (0.43, 0.523, 0, -4), (0.42, 0.546, 0, 3), (0.425, 0.512, 0.017, 0), (0.42, 0.535, 0.017, 6), (0.56, 0.53, 0, 60))):
            roll(a, b, z, t)
        scroll_jar(0.72, 0.52, 0.8)
        coil(1.10, 1.46, 0.062)
        coil(1.23, 1.55, 0.05)
        papyrus_stalks(1.255, 1.27, 0.2, 0.05, 16, salt=6, layers=2, turn=4, splay=0.01, dry=0.6, tied=(0.5,))      # his seat
        # a stack of finished sheets under a flat stone
        folded(0.76, 0.80, 5, 0.075, 0.07, m='papyrus')
        box(0.775, 0.815, 0.05, 0.045, 0.022, 'limerough', z=0.088, turn=12, bevel=0.007)
        papyrus_stalks(1.36, 1.74, 0.52, 0.085, 34, salt=4, layers=4, turn=82, splay=0.02, tied=(0.24, 0.76))
    with working():
        person(1.24, 1.20, 'split', 'w', wear='loin')
        person(0.53, 1.06, 'polish', 'n', wear='loin')
        person(1.72, 1.44, 'shoulder', 'n', wear='loin', holds='reeds')


# ---------------------------------------------------------------- coppersmith

def balance(x, y, h=0.38, arm=0.13, left=None, right=None, face=0.0):
    """A standing balance as tall as a man: a post, a beam, two pans on cords."""
    c, s = math.cos(math.radians(face)), math.sin(math.radians(face))
    lathe(x, y, [(0.05, 0), (0.045, 0.018), (0.016, 0.03)], 'wood', n=14)
    rod((x, y, 0), (x, y, h), 0.011, 'woodup')
    rod((x, y, h - 0.03), (x + 0.03 * -s, y + 0.03 * c, h - 0.012), 0.006, 'wood')
    rod((x - arm * c, y - arm * s, h - 0.012), (x + arm * c, y + arm * s, h - 0.024), 0.0085, 'wood')
    for k, load in ((-1, left), (1, right)):
        px, py, top = x + arm * c * k, y + arm * s * k, h - 0.018 - 0.006 * k
        low = 0.13 - 0.012 * k
        for a in range(3):
            t = a * math.tau / 3 + 0.4
            rod((px, py, top), (px + 0.036 * math.cos(t), py + 0.036 * math.sin(t), low + 0.006), 0.0022, 'rope', n=4)
        lathe(px, py, [(0.006, 0), (0.030, 0.004), (0.040, 0.012), (0.034, 0.011)], 'copper', low, n=18)
        if load:
            load(px, py, low + 0.006)


EWER = [(0.018, 0), (0.030, 0.012), (0.034, 0.034), (0.024, 0.052), (0.014, 0.062), (0.020, 0.074), (0.014, 0.073), (0.011, 0.06)]
BASIN = [(0.026, 0), (0.044, 0.018), (0.058, 0.044), (0.053, 0.044), (0.038, 0.017)]


def blade(x, y, long=0.075, wide=0.026, turn=0.0, z=0.012, m='copper'):
    a = math.radians(turn)
    p = [(-long / 2, -wide * 0.3), (long * 0.3, -wide * 0.5), (long / 2, -wide * 0.62), (long / 2 + 0.004, 0), (long / 2, wide * 0.62), (long * 0.3, wide * 0.5), (-long / 2, wide * 0.3)]
    v = [(x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a), z + t) for t in (0, 0.004) for u, w in p]
    n = len(p)
    mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, name='blade')


def smiths_fire(x, y, r=0.10):
    """One low fire on the ground: a red-burnt ring, charcoal, a crucible in the glow; the reed pipes that blow it, tipped with clay."""
    lathe(x, y, [(r * 1.28, 0), (r * 1.18, 0.02), (r * 0.98, 0.028), (r * 0.86, 0.012), (r * 0.8, 0.002)], own('firedclay'), n=26)
    chips(x, y, r * 0.86, 0.02, 80, 0.026, 'charcoal', flat=0.8, long=1.2, squash=1.0)
    embers(x, y, 0.018, r * 0.72, 20, 0.022)
    lathe(x, y, [(0.012, 0), (0.024, 0.012), (0.029, 0.028), (0.024, 0.028), (0.016, 0.012)], own('firedclay'), 0.03, n=14)


def pipe(p, q):
    """A reed blowpipe with its clay tip at q."""
    rod(p, q, 0.0058, 'reedx', n=6)
    d = [q[k] - p[k] for k in range(3)]
    n = math.sqrt(sum(e * e for e in d))
    a = tuple(q[k] - d[k] / n * 0.03 for k in range(3))
    rod(a, q, 0.006, own('firedclay'), r2=0.0115, n=8)


@model('coppersmith', 2, 2)
def coppersmith():
    court(0.1, 0.12, 1.8, 1.76, 0.24, 'mud', gate=(1.16, 0.36))
    walls(0.12, 0.14, 0.84, 0.56, 0.48, 'mud', door=(0.52, 0.17, 0.33), windows=((0.16, 0.33),), beams=4)
    stain(1.12, 1.06, 0.62, 0.5, 'charcoal', 0.78)
    stain(1.58, 0.52, 0.34, 0.32, 'charcoal', 0.9)
    with item():
        # charcoal, heaped where it was tipped out, and a basket of it by the fire
        heap(1.55, 0.44, 0.23, 0.17, 'charcoal', rough=0.10, seed=4)
        chips(1.55, 0.45, 0.27, 0.165, 420, 0.023, 'charcoal', flat=0.8, long=1.5)
        basket(1.40, 0.82, 0.062, 0.06, 'charcoal')
        logs(1.0, 0.26, 0.24, 0.022, 3, 'barkpale')
        smiths_fire(1.12, 1.06)
        # the store's roof: spare moulds drying, a mat, a basket
        mat_on_roof(0.24, 0.26, 0.4, 0.27, 0.48)
        turned([(0.74 + 0.05 * (i % 3), 0.34 + 0.055 * (i // 3), 0.48, 0.55) for i in range(8)], DISH, 'clay')
        # a flat stone where the metal is beaten into sheet
        ball(0.44, 1.04, 0.0, 0.085, 'basalt', ry=0.07, rz=0.05, n=16, rough=0.05, seed=3)
        lathe(0.44, 1.04, [(0.055, 0), (0.058, 0.003), (0.056, 0.0045)], 'copper', 0.049, n=13, smooth=False)
        ball(0.36, 1.13, 0.018, 0.019, 'granite', n=9)
        ball(0.55, 0.95, 0.017, 0.018, 'basalt', n=9)
        # moulds of thick pottery, each with a chisel or an axe cut in its top
        for i, (a, b) in enumerate(((0.94, 1.36), (1.05, 1.40), (0.97, 1.46))):
            box(a, b, 0.085, 0.05, 0.026, own('firedclay'), turn=(6, -8, 3)[i], bevel=0.008)
            blade(a + 0.042, b + 0.025, 0.055, 0.017, (6, -8, 3)[i], 0.0235, 'copper' if i == 1 else own('mouldtop'))
        # finished: basins, ewers, blades in a row on a mat
        mat_on_roof(0.22, 1.36, 0.62, 0.27, 0.0, 'reedx')
        turned([(0.30, 1.43, 0.008, 1.05), (0.43, 1.425, 0.008, 0.9), (0.54, 1.435, 0.008, 0.72), (0.30, 1.56, 0.044, 0.8, 78, 80)], BASIN, 'copper', 18)
        turned([(0.645, 1.43, 0.008, 1.1), (0.725, 1.435, 0.008, 0.95), (0.79, 1.43, 0.008, 0.8)], EWER, 'copper', 16)
        for i in range(7):
            blade(0.43 + i * 0.053, 1.555 + 0.004 * (i % 2), 0.085 - 0.006 * (i % 3), 0.026, 90 + (i * 37) % 11 - 5, 0.012)
        jar(1.72, 0.92, 1.0, 'pot')
        balance(1.62, 1.28, left=lambda x, y, z: chips(x, y, 0.022, 0.014, 9, 0.016, 'copper', z=z, flat=0.6), right=lambda x, y, z: ball(x, y, z + 0.012, 0.015, 'granite', n=9))
        for i, s in enumerate((0.022, 0.018, 0.014)):
            ball(1.74 + i * 0.03, 1.44 + 0.012 * i, s * 0.7, s, 'granite', rz=s * 0.8, n=9)
        for a, b in (((1.33, 1.30, 0.006), (1.24, 1.44, 0.006)), ((1.37, 1.32, 0.006), (1.31, 1.47, 0.006))):
            pipe(b, a)
    with working():
        person(0.92, 1.10, 'blow', 'e', wear='kilt')
        person(1.33, 1.13, 'blow', 200, wear='kilt')
        person(0.28, 1.03, 'hammer', 'e', wear='loin')
        person(0.61, 1.06, 'hammer', 'w', wear='loin')
    smoke(1.12, 1.06, 0.06, 0.6)


# ---------------------------------------------------------------- goldsmith

def gold_rings(x, y, n, z=0.0, r=0.017):
    """Gold as it was stored and weighed: plain rings, thick as a finger, in piles."""
    c = rng(f'rings{x}{y}')
    for i in range(n):
        a, b = x + c.uniform(-0.004, 0.004), y + c.uniform(-0.004, 0.004)
        tube([(a + r * math.cos(t * math.tau / 12), b + r * math.sin(t * math.tau / 12), z + 0.004 + i * 0.0075) for t in range(13)], 0.0042, 'gold', n=6)


def broad_collar(x, y, r=0.046, z=0.0, turn=0.0):
    """A broad collar lying flat: half-moons of blue-green, dark blue, red and gold beads."""
    a0 = math.radians(turn)
    bands = (('gold', 0.52, 0.58), ('turquoise', 0.58, 0.68), ('red', 0.68, 0.75), ('blue', 0.75, 0.86), ('turquoise', 0.86, 0.94), ('gold', 0.94, 1.04))
    for m, r0, r1 in bands:
        v, f, n = [], [], 22
        for i in range(n + 1):
            t = a0 + math.radians(-25 + 230 * i / n)
            for q in (r0, r1):
                v.append((x + r * q * math.cos(t), y + r * q * math.sin(t), z + 0.003))
        f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]
        mesh(v, f, m, name='collar')


def low_table(x, y, w=0.2, d=0.11, h=0.075):
    for a in (0.014, w - 0.014):
        for b in (0.014, d - 0.014):
            rod((x + a, y + b, 0), (x + a, y + b, h), 0.008, 'woodup')
    box(x, y, w, d, 0.013, 'woodpale', z=h, bevel=0.004)


def black_box(x, y, w=0.12, d=0.075, h=0.06, z=0.0):
    """A small box, black with red and white borders."""
    box(x, y, w, d, h, 'black', z=z, bevel=0.003)
    box(x - 0.004, y - 0.004, w + 0.008, d + 0.008, 0.012, 'red', z=z + h, bevel=0.002)
    box(x + 0.012, y + 0.012, w - 0.024, d - 0.024, 0.003, 'black', z=z + h + 0.0115, bevel=0)
    for q in (0.006, h - 0.013):
        box(x + 0.003, y + d - 0.002, w - 0.006, 0.0035, 0.007, 'white', z=z + q, bevel=0)


def three_legs(x, y, h=0.075):
    """A low three-legged stool."""
    for t in (0.5, 2.6, 4.7):
        rod((x + 0.036 * math.cos(t), y + 0.036 * math.sin(t), 0), (x + 0.02 * math.cos(t), y + 0.02 * math.sin(t), h), 0.0065, 'woodup')
    lathe(x, y, [(0.036, 0), (0.042, 0.006), (0.04, 0.013), (0.02, 0.010)], 'wood', h - 0.004, n=16)


@model('goldsmith', 2, 2, uneven=0.6)
def goldsmith():
    # one strong-room, one yard, one door: whoever comes in or goes out is seen
    wall = 'plasterwarm'
    block(1.16, 1.76, 0.12, 0.12, 0.47, wall)
    block(1.44, 1.76, 0.12, 0.12, 0.47, wall)
    block(1.16, 1.76, 0.40, 0.12, 0.09, wall, z=0.40)
    doorway(1.28, 1.88, 0.16, 0.38)
    walls(0.12, 0.14, 1.76, 0.54, 0.54, wall, thick=0.10, door=(0.26, 0.15, 0.34), windows=((0.9, 0.42), (1.36, 0.42)), shut=True)
    low_wall(0.12, 0.64, 0.09, 1.24, 0.34, wall)
    low_wall(1.79, 0.64, 0.09, 1.24, 0.34, wall)
    low_wall(0.12, 1.79, 1.05, 0.09, 0.32, wall)
    low_wall(1.55, 1.79, 0.33, 0.09, 0.34, wall)
    stain(1.06, 1.24, 0.17, 0.14, 'charcoal', 0.7)
    with fragile():
        for x, h in ((0.62, 0.36), (1.16, 0.35), (1.70, 0.36)):
            rod((x, 1.04, 0), (x, 1.04, h + 0.03), 0.013, 'woodup')
        rod((0.56, 1.04, 0.345), (1.76, 1.04, 0.345), 0.010, 'wood')
        # an awning of plain linen: narrow lengths as they came from the loom, none quite like the next, laced to the pole
        c, x = rng('awning'), 0.57
        for i in range(5):
            w = (0.235, 0.21, 0.25, 0.225, 0.24)[i]
            low = 1.075 + c.uniform(-0.012, 0.03)
            sheet([(x, 0.69, 0.468), (x + w, 0.69, 0.468), (x + w - 0.002, low, 0.366), (x + 0.004, low + c.uniform(-0.008, 0.008), 0.366)], own('linenold') if i in (1, 4) else 'linen', 0.004, 12, 0.012, 0.0025, 1.5)
            for t in (0.15, 0.85):
                rod((x + w * t, 1.02, 0.382), (x + w * t, 1.055, 0.338), 0.004, 'rope', n=4)
            x += w - 0.004
    with item():
        # the roof of the strong-room: a mat and reeds, nothing that invites a climb
        mat_on_roof(0.5, 0.29, 0.62, 0.26, 0.54)
        rod((1.36, 0.33, 0.566), (1.68, 0.36, 0.566), 0.027, 'reedx', n=12)
        # stringing a collar on a yellow sheet
        low_table(0.30, 1.15, 0.24, 0.14)
        box(0.312, 1.162, 0.216, 0.116, 0.003, 'yellow', z=0.088, bevel=0)
        three_legs(0.43, 1.06)
        for i, m in enumerate(('turquoise', 'red', 'blue')):
            bowl(0.29 + 0.044 * i, 1.335, 0.019, 'potpale', full=m)
        # beating a plate on a black block
        lathe(0.80, 1.28, [(0.066, 0), (0.07, 0.01), (0.062, 0.062), (0.05, 0.066)], 'black', n=9, smooth=False)
        ball(0.90, 1.34, 0.017, 0.018, 'basalt', n=9)
        # the bowl of fire, tongs and pipe
        lathe(1.07, 1.24, [(0.026, 0), (0.022, 0.03), (0.046, 0.066), (0.052, 0.072), (0.042, 0.068), (0.03, 0.05)], own('firedclay'), n=18)
        chips(1.07, 1.24, 0.04, 0.008, 26, 0.017, 'charcoal', z=0.058, flat=0.8, squash=1.0)
        embers(1.07, 1.24, 0.062, 0.026, 8, 0.008)
        rod((1.13, 1.33, 0.006), (1.27, 1.30, 0.006), 0.0045, 'copper', n=5)
        pipe((1.13, 1.38, 0.007), (1.31, 1.36, 0.007))
        three_legs(1.20, 1.17)
        # the bead maker's bow and his drills
        tube([(0.545, 1.23, 0.006), (0.60, 1.205, 0.006), (0.66, 1.20, 0.006), (0.72, 1.215, 0.006)], 0.0045, 'woodpale', n=5)
        rod((0.545, 1.23, 0.006), (0.72, 1.215, 0.006), 0.0018, 'rope', n=4)
        for i in range(3):
            rod((0.57 + 0.018 * i, 1.26, 0.005), (0.575 + 0.018 * i, 1.33, 0.005), 0.0032, 'copper', n=5)
        # weighing: rings in one pan, a weight in the other
        balance(1.56, 1.22, h=0.39, right=lambda x, y, z: ball(x, y, z + 0.016, 0.02, 'copper', ry=0.015, rz=0.016, n=10))
        # finished work, set out for the count
        low_table(0.28, 1.42, 0.52, 0.15, 0.07)
        black_box(0.86, 1.43)
        black_box(1.0, 1.46, 0.10, 0.07, 0.05)
    with working():
        # the gold itself: weighed out in the morning, locked away at night
        broad_collar(0.42, 1.205, 0.05, 0.0915)
        lathe(0.80, 1.28, [(0.050, 0), (0.052, 0.003), (0.050, 0.0045)], 'gold', 0.065, n=13, smooth=False)
        gold_rings(1.70, 1.38, 9)
        gold_rings(1.655, 1.41, 5)
        gold_rings(1.735, 1.425, 3)
        broad_collar(0.36, 1.495, 0.052, 0.0865)
        broad_collar(0.49, 1.50, 0.046, 0.0865)
        turned([(0.60, 1.48, 0.083, 0.95), (0.67, 1.51, 0.083, 0.75)], EWER, 'gold', 16)
        turned([(0.745, 1.48, 0.083, 0.55)], BASIN, 'gold', 18)
        gold_rings(1.43, 1.22, 6, 0.148)
        person(0.43, 1.07, 'stool', 's', wear='kilt')
        person(0.69, 1.30, 'hammer', 'e', wear='kilt')
        person(1.20, 1.18, 'stool', 160, wear='kilt')
    smoke(1.07, 1.24, 0.09, 0.3)
