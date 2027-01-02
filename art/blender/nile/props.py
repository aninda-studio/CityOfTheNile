# SPDX-License-Identifier: GPL-3.0-or-later
"""Things that stand about: jars, baskets, ovens, looms, boats, palms and beasts."""
import math

from . import stage
from .shapes import ball, box, cylinder, heap, lathe, mesh, rod, sheet, tube

__all__ = ['jar', 'jars', 'tall_jar', 'bowl', 'basket', 'sack', 'grain_heap', 'oven', 'kiln', 'hearth', 'quern', 'mortar', 'bench', 'table',
           'loaf', 'bale', 'reed_bundle', 'logs', 'fish_rack', 'net', 'scroll_jar', 'papyrus_boat',
           'plank_boat', 'shield', 'stela', 'altar', 'sledge', 'crate', 'chest', 'obelisk', 'sphinx', 'rope_coil',
           'mat_on_ground', 'cloth', 'loom']


def jar(x, y, size=1.0, m='pot', z=0.0, lid=None):
    """A storage jar about 0.13 tile high at size 1."""
    r, h = 0.05 * size, 0.135 * size
    lathe(x, y, [(r * 0.32, 0), (r * 0.8, h * 0.16), (r, h * 0.42), (r * 0.88, h * 0.68), (r * 0.46, h * 0.86), (r * 0.42, h * 0.94), (r * 0.6, h), (r * 0.48, h), (r * 0.34, h * 0.92)], m, z, n=16)
    if lid:
        lathe(x, y, [(r * 0.5, 0), (r * 0.56, 0.012 * size), (0.003, 0.026 * size)], lid, z + h - 0.004, n=12)


def jars(points, m='pot', size=1.0, salt=0):
    """Several jars at [(x, y), ...], each a little different."""
    chance = stage.rng(f'jars{salt}{points[0]}')
    for x, y in points:
        jar(x, y, size * chance.uniform(0.85, 1.12), m)


def tall_jar(x, y, size=1.0, m='potpale', z=0.0, lid='clay'):
    """A tall wine or beer jar with a clay stopper, about 0.2 tile high."""
    r, h = 0.042 * size, 0.2 * size
    lathe(x, y, [(r * 0.25, 0), (r * 0.7, h * 0.14), (r, h * 0.5), (r * 0.95, h * 0.72), (r * 0.5, h * 0.86), (r * 0.48, h * 0.94)], m, z, n=16)
    if lid:
        ball(x, y, z + h * 0.97, r * 0.62, lid, n=10)


def bowl(x, y, r=0.05, m='pot', z=0.0, full=None):
    lathe(x, y, [(r * 0.4, 0), (r * 0.8, r * 0.3), (r, r * 0.62), (r * 0.9, r * 0.62), (r * 0.7, r * 0.34)], m, z, n=16)
    if full:
        lathe(x, y, [(r * 0.8, 0), (r * 0.6, r * 0.18), (0.003, r * 0.26)], full, z + r * 0.45, n=12)


def basket(x, y, r=0.06, h=0.075, full=None, z=0.0, m='basket'):
    lathe(x, y, [(r * 0.78, 0), (r, h * 0.55), (r * 0.98, h), (r * 0.86, h), (r * 0.8, h * 0.6)], m, z, n=18)
    if full:
        chance = stage.rng(f'basket{x:.2f}{y:.2f}')
        if full in ('grain', 'emmer', 'charcoal', 'silt', 'clay', 'mudwet'):
            lathe(x, y, [(r * 0.86, 0), (r * 0.6, h * 0.35), (0.003, h * 0.55)], full, z + h * 0.8, n=16)
        elif full == 'dates':                       # as long as a thumb, dark, by the hundred
            lathe(x, y, [(r * 0.86, 0), (r * 0.62, h * 0.24), (0.003, h * 0.36)], 'datesripe', z + h * 0.8, n=16)
            for i in range(60):
                q = 0.80 * math.sqrt((i + 0.5) / 60)
                a, turn = i * 2.39996 + chance.uniform(-0.3, 0.3), chance.uniform(0, math.tau)
                px, py, pz = x + r * q * math.cos(a), y + r * q * math.sin(a), z + h * (0.8 + 0.40 * (1 - q * q)) + 0.002
                rod((px - 0.0052 * math.cos(turn), py - 0.0052 * math.sin(turn), pz), (px + 0.0052 * math.cos(turn), py + 0.0052 * math.sin(turn), pz + chance.uniform(-0.002, 0.002)), 0.0046, 'datesripe' if i % 4 else 'dates', n=6)
        else:
            for i in range(7):
                a, q = i * 2.4, r * 0.62 * math.sqrt(i / 7)
                ball(x + q * math.cos(a), y + q * math.sin(a), z + h + 0.012 + chance.uniform(0, 0.01) + (0.014 if i < 2 else 0), r * 0.3, full, n=8)


def sack(x, y, size=1.0, m='linen', z=0.0, turn=0.0):
    """A filled sack, tied at the neck."""
    r, h = 0.055 * size, 0.12 * size
    lathe(x, y, [(r * 0.8, 0), (r * 1.05, h * 0.2), (r * 1.0, h * 0.5), (r * 0.66, h * 0.76), (r * 0.26, h * 0.88), (r * 0.42, h)], m, z, n=14, squash=0.8, turn=turn)


def grain_heap(x, y, r=0.16, h=0.11, m='grain'):
    heap(x, y, r, h, m, rough=0.05)


def oven(x, y, r=0.11, h=0.2, m='mudplain', lit=True):
    """A tall clay bread oven, open at the top, with a stoking hole in front."""
    lathe(x, y, [(r, 0), (r * 1.02, h * 0.3), (r * 0.86, h * 0.75), (r * 0.62, h), (r * 0.5, h), (r * 0.56, h * 0.8)], m, n=22)
    box(x - r * 0.3, y + r * 0.92, r * 0.6, 0.02, r * 0.55, 'dark', z=0.006, bevel=0)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    if lit:
        with stage.working():
            ball(x, y + r * 0.96, r * 0.24, r * 0.2, 'fire' if _fire() else 'red', ry=0.02, n=8)
        stage.smoke(x, y, h, 1.0)


def kiln(x, y, r=0.17, h=0.36, m='mud', lit=True):
    """A pottery kiln: a drum of brick, narrower at the top, stoked from below."""
    lathe(x, y, [(r, 0), (r * 1.0, h * 0.35), (r * 0.9, h * 0.8), (r * 0.82, h), (r * 0.66, h), (r * 0.66, h * 0.86)], m, n=26)
    lathe(x, y, [(r * 0.66, 0), (r * 0.64, 0.01)], 'charcoal', h * 0.86, n=20)
    box(x - r * 0.32, y + r * 0.9, r * 0.64, 0.035, r * 0.62, 'dark', z=0.004, bevel=0)
    stage.mass(x - r, y - r, 2 * r, 2 * r, h, round=True)
    if lit:
        with stage.working():
            ball(x, y + r * 0.96, r * 0.26, r * 0.24, 'fire' if _fire() else 'red', ry=0.03, n=8)
        stage.smoke(x, y, h, 1.6)


def _fire():
    """The glow of a fire: made on first use, since it shines by itself. Embers, not a lamp: a black crust, cracks that
    glow red, and yellow only where the air reaches."""
    import bpy
    from . import materials
    if 'fire' not in materials._made:
        m = bpy.data.materials.new('fire')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        e = nt.nodes.new('ShaderNodeEmission')
        place, noise, tone = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeValToRGB')
        noise.inputs['Scale'].default_value = 85
        noise.inputs['Detail'].default_value = 3
        steps = ((0.40, (0.020, 0.004, 0.002, 1)), (0.49, (0.62, 0.065, 0.010, 1)), (0.58, (1.0, 0.27, 0.035, 1)), (0.70, (1.0, 0.62, 0.20, 1)))
        while len(tone.color_ramp.elements) < len(steps):
            tone.color_ramp.elements.new(0.5)
        for stop, (at, colour) in zip(tone.color_ramp.elements, steps):
            stop.position, stop.color = at, colour
        e.inputs[1].default_value = 2.2
        nt.links.new(place.outputs['Position'], noise.inputs['Vector'])
        nt.links.new(noise.outputs[0], tone.inputs[0])
        nt.links.new(tone.outputs[0], e.inputs[0])
        nt.links.new(e.outputs[0], out.inputs[0])
        materials._made['fire'] = m
    return True


def hearth(x, y, r=0.075, pot=True):
    """A cooking fire between stones."""
    chance = stage.rng(f'hearth{x:.2f}{y:.2f}')
    lathe(x, y, [(r * 0.9, 0), (r * 0.7, 0.01)], 'charcoal', n=14)
    for i in range(7):
        a = i * math.tau / 7
        ball(x + r * math.cos(a), y + r * math.sin(a) * 0.9, 0.012, r * 0.27, 'rock', n=8, rough=0.15, seed=i)
    for i in range(3):
        a = chance.uniform(0, math.pi)
        rod((x - r * 0.6 * math.cos(a), y - r * 0.6 * math.sin(a), 0.014), (x + r * 0.6 * math.cos(a), y + r * 0.6 * math.sin(a), 0.03), 0.011, 'charcoal')
    with stage.working():
        ball(x, y + 0.012, 0.03, r * 0.42, 'fire' if _fire() else 'red', rz=0.035, n=8, rough=0.3)
    if pot:
        jar(x, y - 0.004, 0.8, 'potblack', z=0.045)
    stage.smoke(x, y, 0.13 if pot else 0.05, 0.7)


def quern(x, y, turn=0.0):
    """A saddle quern for grinding grain, with its rubbing stone."""
    box(x - 0.07, y - 0.04, 0.14, 0.08, 0.035, 'rock', turn=turn, tilt=8, bevel=0.012)
    ball(x + 0.005, y, 0.05, 0.018, 'basalt', ry=0.035, n=8)
    lathe(x - 0.085, y + 0.02, [(0.035, 0), (0.02, 0.006)], 'white', n=10)


def mortar(x, y, r=0.05, h=0.08):
    lathe(x, y, [(r * 0.8, 0), (r, h * 0.3), (r, h), (r * 0.72, h), (r * 0.6, h * 0.5)], 'rock', n=16)
    rod((x + 0.01, y, h * 0.5), (x + 0.045, y - 0.02, h * 2.4), 0.012, 'woodup', r2=0.018)


def bench(x, y, w, d=0.1, h=0.07, m='mudplain'):
    box(x, y, w, d, h, m, bevel=0.012)


def table(x, y, w, d, h=0.1, m='wood'):
    for px in (x + 0.02, x + w - 0.02):
        for py in (y + 0.02, y + d - 0.02):
            rod((px, py, 0), (px, py, h), 0.011, 'woodup')
    box(x, y, w, d, 0.018, m, z=h, bevel=0.005)


def loaf(x, y, z=0.0, r=0.026, kind='cone'):
    if kind == 'cone':
        lathe(x, y, [(r, 0), (r * 0.9, r * 0.6), (r * 0.4, r * 1.9), (0.003, r * 2.3)], 'bread', z, n=12)
    else:
        ball(x, y, z + r * 0.4, r, 'bread', rz=r * 0.5, n=12)


def bale(x, y, w=0.13, d=0.09, h=0.08, m='linen', z=0.0, turn=0.0):
    """A soft bale, bulging between the two cords that hold it. x, y: its corner; it turns about its own middle."""
    chance = stage.rng(f'bale{x:.2f}{y:.2f}')
    a, cx, cy = math.radians(turn), x + w / 2, y + d / 2
    along, round_ = 27, 20
    ties = (0.27 + chance.uniform(-0.03, 0.03), 0.73 + chance.uniform(-0.03, 0.03))
    sag = [chance.uniform(-0.05, 0.05) for _ in range(6)]

    def skin(t, q, out=1.0):
        end = max(0.0, 1 - abs(2 * t - 1) ** 6) ** 0.42
        tight = 1 - sum(0.20 * math.exp(-((t - p) / 0.045) ** 2) for p in ties)
        k = (0.30 + 0.70 * end) * tight * out * (1 + sag[0] * math.sin(5 * t + sag[1] * 40) + 0.5 * sag[2] * math.sin(3 * q + 9 * t))
        c, s = math.cos(q), math.sin(q)
        u, v = (t - 0.5) * w, d / 2 * k * math.copysign(abs(c) ** 0.62, c)
        up = h / 2 * (1 - (1 - tight) * 0.6) * (1 + k / tight * math.copysign(abs(s) ** 0.62, s))
        return cx + u * math.cos(a) - v * math.sin(a), cy + u * math.sin(a) + v * math.cos(a), z + max(0.0, up)
    v = [skin(i / (along - 1), math.tau * j / round_) for i in range(along) for j in range(round_)]
    f = [(i * round_ + j, i * round_ + (j + 1) % round_, (i + 1) * round_ + (j + 1) % round_, (i + 1) * round_ + j) for i in range(along - 1) for j in range(round_)]
    mesh(v, f + [tuple(range(round_)), tuple(range((along - 1) * round_, along * round_))], m, smooth=True, name='bale')
    for t in ties:
        tube([skin(t, math.tau * j / 18, 1.03) for j in range(19)], 0.0042, 'rope', n=5)


def reed_bundle(x, y, length=0.3, r=0.03, m='reedgreen', turn=0.0, z=0.0, up=False):
    """Cut reeds tied in a sheaf, lying down (east to west, turned by `turn` degrees) or standing."""
    if up:
        lathe(x, y, [(r * 1.1, 0), (r * 0.7, length * 0.4), (r * 0.75, length * 0.55), (r * 1.7, length * 0.95), (r * 0.6, length)], m, z, n=12)
        lathe(x, y, [(r * 0.78, 0), (r * 0.86, 0.01), (r * 0.78, 0.022)], 'rope', z + length * 0.42, n=12)
        return
    a = math.radians(turn)
    dx, dy = math.cos(a) * length / 2, math.sin(a) * length / 2
    rod((x - dx, y - dy, z + r), (x + dx, y + dy, z + r), r * 1.05, m, r2=r * 0.85, n=10)
    for t in (-0.45, 0.4):
        cx, cy = x + dx * t, y + dy * t
        rod((cx - math.cos(a) * 0.007, cy - math.sin(a) * 0.007, z + r), (cx + math.cos(a) * 0.007, cy + math.sin(a) * 0.007, z + r), r * 1.14, 'rope', n=10)


def logs(x, y, length=0.4, r=0.03, rows=3, m='trunk'):
    """A pile of logs lying east to west."""
    for k in range(rows):
        for i in range(rows - k):
            py, pz = y + (i + k * 0.5) * r * 2, r + k * r * 1.75
            rod((x, py, pz), (x + length, py, pz), r, m)
            rod((x + length - 0.001, py, pz), (x + length + 0.004, py, pz), r * 0.86, 'woodpale')


def fish_rack(x, y, w=0.4, h=0.24, n=6, full=True):
    """Split fish hung up to dry."""
    for px in (x, x + w):
        rod((px - 0.03, y - 0.05, 0), (px, y, h), 0.012, 'woodup')
        rod((px + 0.03, y + 0.05, 0), (px, y, h), 0.012, 'woodup')
    rod((x - 0.03, y, h), (x + w + 0.03, y, h), 0.011, 'wood')
    if full:
        for i in range(n):
            fx = x + w * (i + 0.5) / n
            ball(fx, y + 0.012, h - 0.075, 0.018, 'fish', rx=0.02, ry=0.009, rz=0.055, n=10)
            mesh([(fx - 0.018, y + 0.012, h - 0.145), (fx + 0.018, y + 0.012, h - 0.145), (fx, y + 0.012, h - 0.115)], [(0, 1, 2)], 'fish')


def net(x, y, w=0.4, h=0.2):
    """A fishing net spread on poles to dry."""
    for px in (x, x + w):
        rod((px, y, 0), (px, y, h + 0.03), 0.011, 'woodup')
    n, k = 9, 5
    for i in range(n + 1):
        t = i / n
        sag = 0.05 * math.sin(math.pi * t)
        rod((x + w * t, y, h - sag), (x + w * t, y + 0.02, 0.03), 0.0035, 'rope', n=4)
    for j in range(k):
        q = j / (k - 1)
        tube([(x + w * i / 8, y + 0.02 * q, (h - 0.05 * math.sin(math.pi * i / 8)) * (1 - q) + 0.03 * q) for i in range(9)], 0.0035, 'rope', n=4)


def scroll_jar(x, y, size=1.0, m='potpale'):
    """A jar of papyrus rolls."""
    jar(x, y, size * 1.05, m)
    for i, (dx, dy) in enumerate(((-0.02, 0), (0.012, 0.008), (0.022, -0.008), (-0.004, -0.014))):
        rod((x + dx * 0.4 * size, y + dy * 0.4 * size, 0.09 * size), (x + dx * 1.9 * size, y + dy * size, (0.21 + 0.012 * i) * size), 0.0115 * size, 'papyrus')


# ---------------------------------------------------------------- boats

def papyrus_boat(x, y, length=0.8, wide=0.16, z=0.0, m='reedx', turn=0.0):
    """A skiff of bundled papyrus lying east to west, both ends turned up."""
    a = math.radians(turn)
    for side in (-1, -0.45, 0.45, 1):
        pts, rad = [], []
        for i in range(15):
            t = i / 14 * 2 - 1
            w = wide * 0.42 * side * (1 - abs(t) ** 2.2)
            lx, ly = t * length / 2, w
            lift = 0.02 + 0.17 * abs(t) ** 3.4 * length + (0.018 if abs(side) > 0.9 else 0)
            pts.append((x + lx * math.cos(a) - ly * math.sin(a), y + lx * math.sin(a) + ly * math.cos(a), z + lift))
            rad.append(wide * 0.2 * (1 - 0.62 * abs(t) ** 2))
        tube(pts, rad, m, n=8)
    for t in (-0.66, -0.33, 0, 0.33, 0.66):
        lx = t * length / 2
        w = wide * 0.62 * (1 - abs(t) ** 2.2)
        p = [(lx, s * w, 0.03 + 0.17 * abs(t) ** 3.4 * length + 0.02 * (1 - (s ** 2))) for s in (-1, -0.5, 0, 0.5, 1)]
        tube([(x + px * math.cos(a) - py * math.sin(a), y + px * math.sin(a) + py * math.cos(a), z + pz + 0.018) for px, py, pz in p], 0.006, 'rope', n=5)


def plank_boat(x, y, length=1.6, wide=0.42, h=0.17, z=0.0, m='wood', deck=True, turn=0.0, cabin=False, stripe=None):
    """A wooden river boat lying east to west, with a long overhang at both ends."""
    a = math.radians(turn)

    def place(lx, ly, lz):
        return (x + lx * math.cos(a) - ly * math.sin(a), y + lx * math.sin(a) + ly * math.cos(a), z + lz)
    rows = 17
    v, f = [], []
    ring = 9
    for i in range(rows):
        t = i / (rows - 1) * 2 - 1
        w = wide / 2 * max(0.05, (1 - abs(t) ** 2.4))
        sheer = h + 0.16 * length * abs(t) ** 3 * 0.55
        keel = 0.0 + (sheer - 0.03) * abs(t) ** 2.6
        for k in range(ring):
            q = k / (ring - 1) * 2 - 1
            v.append(place(t * length / 2, w * q, keel + (sheer - keel) * abs(q) ** 2.4))
    for i in range(rows - 1):
        for k in range(ring - 1):
            j = i * ring + k
            f.append((j, j + 1, j + ring + 1, j + ring))
    o = mesh(v, f, m, smooth=True, name='hull')
    if o:
        s = o.modifiers.new('thick', 'SOLIDIFY')
        s.thickness, s.offset = 0.018, 0
    for q in (-1, 1):
        rail = []
        for i in range(rows):
            t = i / (rows - 1) * 2 - 1
            w = wide / 2 * max(0.05, (1 - abs(t) ** 2.4))
            rail.append(place(t * length / 2, w * q, h + 0.16 * length * abs(t) ** 3 * 0.55))
        tube(rail, 0.012, stripe or 'woodpale', n=6)
    if deck:
        for i in range(9):
            t = (i + 0.5) / 9 * 1.5 - 0.75
            w = wide / 2 * (1 - abs(t) ** 2.4) * 0.92
            p = [place(t * length / 2 + dx, dy, h * 0.78 + 0.16 * length * abs(t) ** 3 * 0.4) for dx, dy in ((-length * 0.036, -w), (length * 0.036, -w), (length * 0.036, w), (-length * 0.036, w))]
            mesh(p + [(px, py, pz + 0.012) for px, py, pz in p], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'woodpale', 0.003)
    if cabin:
        cx, cy, cz = place(-length * 0.05, 0, h * 0.8)
        box(cx - 0.17, cy - wide * 0.27, 0.34, wide * 0.54, 0.17, 'reed', z=cz, bevel=0.02)
        box(cx - 0.19, cy - wide * 0.31, 0.38, wide * 0.62, 0.02, 'reedx', z=cz + 0.17, bevel=0.008)


# ---------------------------------------------------------------- made things

def shield(x, y, z=0.0, size=0.2, m='hide', second='white'):
    """A cowhide shield with a rounded top, leaning against something to its north."""
    w, h = size * 0.62, size
    pts = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(t * math.pi / 8), h - w / 2 + w / 2 * math.sin(t * math.pi / 8)) for t in range(9)]
    v = [(x + a, y - b * 0.18, z + b) for a, b in pts] + [(x + a, y - b * 0.18 + 0.014, z + b) for a, b in pts]
    k = len(pts)
    mesh(v, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], m, name='shield')
    ball(x - w * 0.12, y - h * 0.1 + 0.012, z + h * 0.56, w * 0.24, second, ry=0.006, rz=w * 0.3, n=10)


def stela(x, y, w=0.13, h=0.22, d=0.035, m='limeplain', lines=3, z=0.0):
    """A round-topped stone with lines of writing, facing south; its foot's middle at (x, y)."""
    pts = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(t * math.pi / 10), h - w / 2 + w / 2 * math.sin(t * math.pi / 10)) for t in range(11)]
    k = len(pts)
    v = [(x + a, y - d / 2, z + b) for a, b in pts] + [(x + a, y + d / 2, z + b) for a, b in pts]
    mesh(v, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], m, 0.004, name='stela')
    for i in range(lines):
        box(x - w * 0.34, y + d / 2 - 0.001, w * 0.68, 0.003, 0.008, 'red' if i == 0 else 'muddark', z=z + h * (0.62 - 0.15 * i), bevel=0)


def altar(x, y, w=0.2, d=0.14, h=0.12, m='limeplain', offerings=True):
    box(x - w / 2, y - d / 2, w, d, h, m, bevel=0.01)
    box(x - w * 0.58, y - d * 0.58, w * 1.16, d * 1.16, 0.022, m, z=h, bevel=0.006)
    if offerings:
        loaf(x - w * 0.25, y, h + 0.02)
        loaf(x - w * 0.05, y - 0.01, h + 0.02)
        ball(x + w * 0.2, y, h + 0.036, 0.02, 'dates', n=8)
        ball(x + w * 0.3, y + 0.02, h + 0.034, 0.017, 'leaf', n=8)


def sledge(x, y, length=0.5, wide=0.22, load=None, face=1):
    """A wooden sledge; load: None or a (w, d, h, material) block."""
    for q in (-1, 1):
        tube([(x - face * length / 2, y + q * wide / 2, 0.018), (x + face * length * 0.3, y + q * wide / 2, 0.018), (x + face * length * 0.5, y + q * wide / 2, 0.06)], 0.016, 'wood', n=6)
    for t in (-0.35, 0.0, 0.3):
        rod((x + length * t, y - wide / 2, 0.036), (x + length * t, y + wide / 2, 0.036), 0.013, 'wood')
    if load:
        w, d, h, m = load
        box(x - w / 2, y - d / 2, w, d, h, m, z=0.05, bevel=0.012)
        for t in (-0.25, 0.25):
            box(x + w * t - 0.005, y - d / 2 - 0.003, 0.01, d + 0.006, h + 0.004, 'rope', z=0.05, bevel=0.002)


def crate(x, y, w=0.13, d=0.1, h=0.09, m='woodpale', z=0.0, turn=0.0):
    box(x, y, w, d, h, m, z=z, turn=turn, bevel=0.005)
    if not turn:
        for zz in (0.012, h - 0.026):
            box(x - 0.004, y + d - 0.002, w + 0.008, 0.008, 0.014, 'wood', z=z + zz, bevel=0.002)


def chest(x, y, w=0.16, d=0.1, h=0.09, m='wood', band='blue', z=0.0):
    box(x, y, w, d, h, m, z=z, bevel=0.005)
    box(x - 0.006, y - 0.006, w + 0.012, d + 0.012, 0.02, m, z=z + h, bevel=0.005)
    box(x + 0.01, y + d - 0.001, w - 0.02, 0.004, 0.018, band, z=z + h * 0.62, bevel=0)


def sphinx(x, y, size=0.4, m='limeplain', face='s', base=True):
    """A couched lion with a man's head and head cloth on a low plinth; (x, y) is the middle of its front.
    `face`: 's', or 'e' and 'w' for rows that line a way."""
    s = size
    q = {'s': 0, 'e': -90, 'w': 90}[face]

    def at(u, v, w):    # u to its left, v back from the front, w up
        a = math.radians(q)
        return (x + u * math.cos(a) + v * math.sin(a), y - v * math.cos(a) + u * math.sin(a), w)

    def lump(u, v, w, ru, rv, rw, mm=m):
        px, py, pz = at(u, v, w)
        turned = face != 's'
        ball(px, py, pz, 1, mm, rx=rv if turned else ru, ry=ru if turned else rv, rz=rw, n=14)

    b = 0.05 * s if base else 0
    if base:
        cx, cy, _ = at(0, s * 0.5, 0)
        long, wide = s * 1.12, s * 0.46
        w, d = (wide, long) if face == 's' else (long, wide)
        box(cx - w / 2, cy - d / 2, w, d, b, m, bevel=0.005)
    lump(0, s * 0.62, b + s * 0.17, s * 0.16, s * 0.34, s * 0.17)               # body
    for u in (-1, 1):
        lump(u * s * 0.15, s * 0.82, b + s * 0.13, s * 0.08, s * 0.16, s * 0.13)    # haunches
        lump(u * s * 0.11, s * 0.17, b + s * 0.05, s * 0.05, s * 0.2, s * 0.05)     # fore legs
    lump(0, s * 0.34, b + s * 0.25, s * 0.13, s * 0.14, s * 0.2)                # chest
    lump(0, s * 0.31, b + s * 0.47, s * 0.085, s * 0.085, s * 0.11)             # head
    lump(0, s * 0.35, b + s * 0.47, s * 0.15, s * 0.07, s * 0.13, 'yellow' if s > 0.5 else m)  # head cloth
    for u in (-1, 1):
        lump(u * s * 0.1, s * 0.29, b + s * 0.36, s * 0.04, s * 0.04, s * 0.09, 'yellow' if s > 0.5 else m)


def obelisk(x, y, h=2.0, w=0.24, m='granite', tip='gold', z=0.0):
    """A tapering four-sided shaft with a pointed, gilded top; (x, y) is the middle of its foot."""
    a, b = w / 2, w * 0.36
    k = h - w * 1.05
    v = [(x - a, y - a, z), (x + a, y - a, z), (x + a, y + a, z), (x - a, y + a, z), (x - b, y - b, z + k), (x + b, y - b, z + k), (x + b, y + b, z + k), (x - b, y + b, z + k)]
    mesh(v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, 0.006, name='shaft')
    v = [(x - b, y - b, z + k), (x + b, y - b, z + k), (x + b, y + b, z + k), (x - b, y + b, z + k), (x, y, z + h)]
    mesh(v, [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], tip, name='tip')
    stage.mass(x - a, y - a, w, w, h, True)


def rope_coil(x, y, r=0.05, turns=3):
    for i in range(turns):
        rr = r * (1 - 0.06 * i)
        tube([(x + rr * math.cos(t * math.tau / 14), y + rr * math.sin(t * math.tau / 14), 0.01 + i * 0.016) for t in range(15)], 0.009, 'rope', n=6)


def mat_on_ground(x, y, w, d, m='reed', edge=None):
    with stage.item():
        box(x, y, w, d, 0.007, m, bevel=0.002)
        if edge:
            for ex in (x, x + w - 0.02):
                box(ex, y, 0.02, d, 0.009, edge, bevel=0)


def cloth(x, y, w, h, m='linen', y2=None, sag=0.02, z=0.0):
    """A length of linen hung over a line between two poles."""
    for px in (x, x + w):
        rod((px, y, z), (px, y, z + h + 0.03), 0.012, 'woodup')
    rod((x, y, z + h), (x + w, y, z + h), 0.005, 'rope')
    sheet([(x + 0.03, y, z + h + 0.004), (x + w - 0.03, y, z + h + 0.004), (x + w - 0.04, y + 0.03, z + h * 0.32), (x + 0.04, y + 0.03, z + h * 0.32)], m, 0.005, 8, 0, 0.007, 2.5)


def loom(x, y, w=0.36, d=0.26, m='linen'):
    """A ground loom: threads stretched between two beams pegged to the ground."""
    for py in (y, y + d):
        rod((x - 0.03, py, 0.035), (x + w + 0.03, py, 0.035), 0.013, 'wood')
        for px in (x - 0.02, x + w + 0.02):
            rod((px, py, 0), (px, py, 0.06), 0.011, 'woodup')
    box(x, y + d * 0.42, w, d * 0.58, 0.006, m, z=0.034, bevel=0)
    for i in range(13):
        px = x + w * (i + 0.5) / 13
        rod((px, y, 0.04), (px, y + d * 0.45, 0.04), 0.0035, 'linen', n=4)
    rod((x - 0.03, y + d * 0.36, 0.055), (x + w + 0.03, y + d * 0.36, 0.055), 0.009, 'woodpale')
