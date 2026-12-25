# SPDX-License-Identifier: GPL-3.0-or-later
"""Things that stand about: jars, baskets, ovens, looms, boats, palms and beasts."""
import math

from . import stage
from .shapes import ball, box, cylinder, heap, lathe, mesh, rod, sheet, tube

__all__ = ['jar', 'jars', 'tall_jar', 'bowl', 'basket', 'sack', 'grain_heap', 'oven', 'kiln', 'hearth', 'quern', 'mortar', 'bench', 'table',
           'loaf', 'bale', 'reed_bundle', 'logs', 'fish_rack', 'net', 'scroll_jar', 'palm', 'tree', 'bush', 'papyrus_clump', 'papyrus_boat',
           'plank_boat', 'ox', 'donkey', 'goat', 'goose', 'cat', 'shield', 'stela', 'altar', 'sledge', 'crate', 'chest', 'obelisk', 'sphinx', 'rope_coil',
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
        if full in ('grain', 'charcoal', 'silt', 'clay', 'mudwet'):
            lathe(x, y, [(r * 0.86, 0), (r * 0.6, h * 0.35), (0.003, h * 0.55)], full, z + h * 0.8, n=16)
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
    """The glow of a fire: made on first use, since it shines by itself."""
    import bpy
    from . import materials
    if 'fire' not in materials._made:
        m = bpy.data.materials.new('fire')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs[0].default_value = (1.0, 0.32, 0.05, 1)
        e.inputs[1].default_value = 2.4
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
    """A corded bale."""
    box(x, y, w, d, h, m, z=z, turn=turn, bevel=0.022)
    if turn == 0:
        for t in (0.28, 0.72):
            box(x + w * t - 0.005, y - 0.003, 0.01, d + 0.006, h + 0.004, 'rope', z=z, bevel=0.002)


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


# ---------------------------------------------------------------- growing things

def palm(x, y, h=1.0, spread=0.42, fronds=15, fruit=True, lean=0.05, seed=0, dead=False, sway=0.0, r=0.036):
    """A date palm: ringed trunk, a crown of arching fronds, clusters of dates. `sway` bends the crown east."""
    if not stage.wanted():
        return
    chance = stage.rng(f'palm{x:.2f}{y:.2f}{seed}')
    a = chance.uniform(0, math.tau)
    bend = [(x + lean * math.cos(a) * (t / 6) ** 2 + sway * (t / 6) ** 2 * 0.5, y + lean * math.sin(a) * (t / 6) ** 2, h * t / 6) for t in range(7)]
    trunk = []
    for i in range(18):
        t = i / 17 * 6
        k = min(5, int(t))
        f = t - k
        p, q = bend[k], bend[k + 1]
        trunk.append((p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f))
    tube(trunk, [r * (1.45 if i == 0 else 1.1 - 0.25 * i / 17) * (1.12 if i % 2 else 0.94) for i in range(18)], 'trunk', n=10)
    tx, ty, tz = trunk[-1]
    ball(tx, ty, tz, r * 1.3, 'trunk', rz=r * 1.6, n=10, rough=0.2)
    leaf = 'leafdry' if dead else 'palm'
    verts, faces, dark_v, dark_f = [], [], [], []
    for i in range(fronds):
        turn = math.tau * i / fronds * 2.4 + chance.uniform(-0.2, 0.2)
        ring = i / fronds
        up = 0.95 - 1.25 * ring + chance.uniform(-0.1, 0.1)       # young fronds stand up, old ones hang
        length = spread * chance.uniform(0.88, 1.1)
        spine = []
        for j in range(9):
            t = j / 8
            out = length * (t - 0.12 * t * t)
            rise = up * length * t - length * (0.62 + 0.25 * ring) * t * t
            spine.append((tx + out * math.cos(turn) + sway * t * 0.4, ty + out * math.sin(turn), tz + 0.02 + rise))
        v, f = (verts, faces) if i % 3 else (dark_v, dark_f)
        px, py = -math.sin(turn), math.cos(turn)
        for j in range(8):
            for side in (-1, 1):
                for half in (0, 0.5):
                    t = (j + half) / 8
                    A, B = spine[j], spine[j + 1]
                    base = [A[k] + (B[k] - A[k]) * half for k in range(3)]
                    size = length * 0.36 * math.sin(math.pi * min(1, 0.16 + t * 0.86)) * chance.uniform(0.85, 1.1)
                    fx, fy = math.cos(turn), math.sin(turn)
                    end = (base[0] + side * px * size * 0.8 + fx * size * 0.62, base[1] + side * py * size * 0.8 + fy * size * 0.62, base[2] - size * 0.42)
                    wide = 0.011 + 0.006 * (1 - t)
                    n = len(v)
                    v += [(base[0] - fx * wide, base[1] - fy * wide, base[2]), (base[0] + fx * wide, base[1] + fy * wide, base[2] + 0.002), end]
                    f.append((n, n + 1, n + 2))
        tube(spine, 0.006, 'palm' if not dead else 'leafdry', n=4, ends=0.3)
    mesh(verts, faces, leaf, name='fronds')
    if dark_v:
        mesh(dark_v, dark_f, 'leaf' if not dead else 'leafdry', name='fronds')
    if fruit and not dead:
        for i in range(4):
            t = math.tau * i / 4 + 0.6
            cx, cy = tx + 0.07 * math.cos(t), ty + 0.07 * math.sin(t)
            for k in range(6):
                ball(cx + chance.uniform(-.018, .018), cy + chance.uniform(-.018, .018), tz - 0.05 - 0.014 * k, 0.017, 'dates', n=7)


def tree(x, y, h=0.8, r=0.4, kind='sycamore', seed=0, sway=0.0, leaves=1.0):
    """A broad shade tree. kind: 'sycamore' (dense dome), 'acacia' (flat, thin crown), 'tamarisk' (feathery, grey-green)."""
    if not stage.wanted():
        return
    chance = stage.rng(f'tree{x:.2f}{y:.2f}{seed}')
    look = {'sycamore': ('leaf', 'leafdark', 0.74, 0.62), 'acacia': ('leaf', 'leafdry', 0.36, 0.72), 'tamarisk': ('reedgreen', 'leafdark', 0.95, 0.5)}[kind]
    leaf, second, flat, fork = look
    thick = 0.05 * h / 0.8
    tube([(x, y, 0), (x + 0.015, y, h * fork * 0.5), (x + sway * 0.2, y, h * fork)], [thick * 1.5, thick, thick * 0.8], 'trunk', n=9)
    centres = []
    boughs = 7 if kind != 'tamarisk' else 9
    for i in range(boughs):
        a = math.tau * i / boughs + chance.uniform(-0.3, 0.3)
        q = r * (0.56 if i else 0.0) * chance.uniform(0.8, 1.1)
        cz = h * (fork + 0.16) + chance.uniform(-0.03, 0.05) * h + (0.10 * h if i == 0 else 0)
        c = (x + q * math.cos(a) + sway, y + q * math.sin(a) * 0.9, cz)
        centres.append(c)
        tube([(x + sway * 0.2, y, h * fork * 0.9), ((x + c[0]) / 2, (y + c[1]) / 2, h * (fork + 0.02)), c], [thick * 0.6, thick * 0.4, thick * 0.2], 'trunk', n=6)
    for tone, share in ((leaf, 0.7), (second, 0.3)):
        verts, faces = [], []
        total = int(950 * leaves * share * (r / 0.4) ** 2)
        for _ in range(total):
            c = centres[chance.randrange(len(centres))]
            br = r * 0.54
            u, a = chance.uniform(-0.55, 1), chance.uniform(0, math.tau)
            s = math.sqrt(1 - u * u)
            shell = chance.uniform(0.78, 1.04)
            px, py, pz = c[0] + br * s * math.cos(a) * shell, c[1] + br * s * math.sin(a) * shell, c[2] + br * u * flat * shell
            size = chance.uniform(0.022, 0.036) * (0.7 if kind != 'sycamore' else 1)
            t, l = chance.uniform(0, math.tau), chance.uniform(-0.5, 0.5)
            ax, ay, az = math.cos(t) * size, math.sin(t) * size, l * size
            bx, by, bz = -math.sin(t) * size * 0.62, math.cos(t) * size * 0.62, chance.uniform(-0.3, 0.3) * size
            n = len(verts)
            verts += [(px - ax, py - ay, pz - az), (px + bx, py + by, pz + bz), (px + ax, py + ay, pz + az), (px - bx, py - by, pz - bz)]
            faces.append((n, n + 1, n + 2, n + 3))
        mesh(verts, faces, tone, name='leaves')
    for c in centres:   # a dark heart, so that the crown is not seen through
        ball(c[0], c[1], c[2], r * 0.42, 'leafdark', rz=r * 0.42 * flat, n=10, rough=0.12)


def bush(x, y, r=0.1, m='leaf', seed=0):
    ball(x, y, r * 0.7, r, m, rz=r * 0.85, n=12, rough=0.2, seed=seed)


def papyrus_clump(x, y, n=9, h=0.42, spread=0.12, seed=0, m='reedgreen', heads=True):
    """Papyrus standing in water or wet ground."""
    if not stage.wanted():
        return
    chance = stage.rng(f'papyrus{x:.2f}{y:.2f}{seed}')
    for i in range(n):
        a, q = chance.uniform(0, math.tau), spread * math.sqrt(chance.random())
        bx, by = x + q * math.cos(a) * 0.5, y + q * math.sin(a) * 0.35
        hh = h * chance.uniform(0.7, 1.05)
        tx, ty = x + q * math.cos(a) * 1.5, y + q * math.sin(a) * 0.9
        tube([(bx, by, 0), ((bx + tx) / 2, (by + ty) / 2, hh * 0.55), (tx, ty, hh)], 0.0065, m, n=5, ends=0.6)
        if heads:
            v, f = [], []
            for k in range(11):
                t = math.tau * k / 11
                ex, ey = tx + 0.05 * math.cos(t), ty + 0.05 * math.sin(t)
                j = len(v)
                v += [(tx - 0.004 * math.sin(t), ty + 0.004 * math.cos(t), hh), (tx + 0.004 * math.sin(t), ty - 0.004 * math.cos(t), hh), (ex, ey, hh + 0.022)]
                f.append((j, j + 1, j + 2))
            mesh(v, f, 'palm', name='head')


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


# ---------------------------------------------------------------- beasts

def _beast(x, y, face, size, coat, belly, legs, head, tail=True, step=0.0, neck=0.5, z=0.0):
    s, f = size, face
    ball(x, y, z + s * 0.62, s * 0.2, coat, rx=s * 0.42, ry=s * 0.19, rz=s * 0.21, n=14)
    ball(x + f * s * 0.26, y, z + s * 0.68, s * 0.18, coat, rx=s * 0.22, ry=s * 0.175, rz=s * 0.2, n=12)
    for i, (lx, ly) in enumerate(((0.3, 0.1), (0.27, -0.1), (-0.3, 0.1), (-0.27, -0.1))):
        sw = step * (1 if i in (0, 3) else -1) * 0.12
        rod((x + f * s * lx, y + s * ly, z + s * 0.52), (x + f * s * (lx + sw), y + s * ly, z), s * 0.062, legs, r2=s * 0.036)
    hx, hz = x + f * s * 0.62, z + s * (0.7 + neck * 0.34)
    rod((x + f * s * 0.34, y, z + s * 0.72), (hx, y, hz), s * 0.12, coat, r2=s * 0.085)
    ball(hx + f * s * 0.07, y, hz - s * 0.01, s * 0.09, head, rx=s * 0.15, ry=s * 0.075, rz=s * 0.085, n=12)
    if tail:
        tube([(x - f * s * 0.42, y, z + s * 0.72), (x - f * s * 0.48, y, z + s * 0.5), (x - f * s * 0.46, y + 0.004, z + s * 0.26)], s * 0.018, coat, n=5)
    return hx, hz


def ox(x, y, face=1, size=0.34, coat='hide', patches=None, step=0.0, z=0.0, long_horns=True):
    """An ox or cow looking east (face 1) or west (-1)."""
    hx, hz = _beast(x, y, face, size, coat, coat, coat, coat, step=step, neck=0.42, z=z)
    s = size
    for q in (-1, 1):
        rise = 0.26 if long_horns else 0.14
        tube([(hx, y + q * s * 0.05, hz + s * 0.06), (hx + face * s * 0.02, y + q * s * 0.14, hz + s * rise * 0.6), (hx + face * s * 0.05, y + q * s * 0.1, hz + s * rise)], s * 0.024, 'white', n=6, ends=0.3)
        ball(hx - face * s * 0.02, y + q * s * 0.1, hz + s * 0.02, s * 0.03, coat, ry=s * 0.05, n=7)
    if patches:
        ball(x - face * s * 0.08, y + s * 0.075, z + s * 0.66, s * 0.13, patches, rx=s * 0.17, ry=s * 0.13, rz=s * 0.13, n=10)


def donkey(x, y, face=1, size=0.27, load=None, step=0.0, z=0.0):
    hx, hz = _beast(x, y, face, size, custom_coat('ass', '#9a8b7c', '#7f7163', '#b3a597'), None, 'hide', 'ass', step=step, neck=0.62, z=z)
    s = size
    for q in (-1, 1):
        rod((hx - face * s * 0.03, y + q * s * 0.04, hz + s * 0.05), (hx - face * s * 0.08, y + q * s * 0.07, hz + s * 0.25), s * 0.03, 'ass', r2=s * 0.012)
    if load:
        for q in (-1, 1):
            ball(x, y + q * s * 0.24, z + s * 0.62, s * 0.15, load, rx=s * 0.2, ry=s * 0.12, rz=s * 0.18, n=12)


def goat(x, y, face=1, size=0.2, coat='hide', z=0.0):
    hx, hz = _beast(x, y, face, size, coat, coat, coat, coat, tail=False, neck=0.5, z=z)
    for q in (-1, 1):
        tube([(hx, y + q * size * 0.04, hz + size * 0.06), (hx - face * size * 0.08, y + q * size * 0.08, hz + size * 0.2), (hx - face * size * 0.18, y + q * size * 0.1, hz + size * 0.22)], size * 0.02, 'potblack', n=5, ends=0.4)


def custom_coat(name, base, shade, light):
    from .materials import custom
    custom(name, base=base, shade=shade, light=light, bump=0.12)
    return name


def goose(x, y, face=1, size=0.1, z=0.0):
    ball(x, y, z + size * 0.55, size * 0.3, 'white', rx=size * 0.45, ry=size * 0.26, rz=size * 0.28, n=10)
    tube([(x + face * size * 0.35, y, z + size * 0.62), (x + face * size * 0.5, y, z + size * 0.95), (x + face * size * 0.55, y, z + size * 1.2)], size * 0.07, 'white', n=6)
    ball(x + face * size * 0.6, y, z + size * 1.24, size * 0.09, 'white', rx=size * 0.12, n=8)
    rod((x + face * size * 0.68, y, z + size * 1.22), (x + face * size * 0.86, y, z + size * 1.17), size * 0.035, 'yellow', r2=0.001)
    for q in (-1, 1):
        rod((x, y + q * size * 0.1, z), (x, y + q * size * 0.1, z + size * 0.4), size * 0.03, 'yellow')


def cat(x, y, face=1, size=0.09, coat='sand', z=0.0):
    ball(x, y, z + size * 0.4, size * 0.3, coat, rx=size * 0.34, ry=size * 0.26, rz=size * 0.42, n=10)
    ball(x + face * size * 0.16, y, z + size * 0.92, size * 0.2, coat, n=10)
    for q in (-1, 1):
        rod((x + face * size * 0.14, y + q * size * 0.11, z + size * 1.02), (x + face * size * 0.14, y + q * size * 0.13, z + size * 1.24), size * 0.07, coat, r2=0.001)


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
