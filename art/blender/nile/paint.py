# SPDX-License-Identifier: GPL-3.0-or-later
"""Painted walls: bands, friezes, rows of figures and columns of signs on a south wall.

Every function takes the wall's west end `x`, its face `y`, a width, and heights above the ground. `back`
is how far the wall leans back for each tile of height (a gateway tower: lean / height).

The figures follow the manner of Egyptian wall painting (head and legs from the side, shoulders from the
front, men red-brown and women yellow). The only writing is three signs that Egyptian walls repeat as a
border: life, stability and dominion. No king is named and no text is made up.
"""
import math

from . import stage
from .shapes import mesh

__all__ = ['bands', 'frieze', 'relief', 'signs', 'winged_disc', 'panel']

EPS = 0.006


def _flat(x, y, pts, m, back, layer=0):
    """A flat patch of paint: points are (along the wall, height above the ground)."""
    if stage.now.state.startswith('site'):      # a wall is painted when it is finished
        return
    off = EPS + layer * 0.0016
    v = [(x + u, y - back * z + off, z) for u, z in pts]
    n = len(v)
    mesh(v + [(a, b - off * 0.9, c) for a, b, c in v], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, name='paint')


def panel(x, y, w, z, h, m, back=0.0):
    """One painted field."""
    _flat(x, y, [(0, z), (w, z), (w, z + h), (0, z + h)], m, back)


def bands(x, y, w, z, colours, h=0.016, gap=0.005, back=0.0):
    """Thin painted bands one above the other, the first at height z."""
    for i, m in enumerate(colours):
        if m:
            panel(x, y, w, z + i * (h + gap), h, m, back)


def frieze(x, y, w, z, h=0.07, kind='kheker', back=0.0, colours=('blue', 'red', 'green')):
    """A border along the top of a wall. 'kheker': a row of tied bundles; 'blocks': coloured blocks."""
    if kind == 'blocks':
        n = max(4, round(w / (h * 1.1)))
        for i in range(n):
            panel(x + w * (i + 0.1) / n, y, w / n * 0.8, z, h, colours[i % len(colours)], back)
        return
    n = max(4, round(w / (h * 0.72)))
    step = w / n
    for i in range(n):
        c = step * (i + 0.5)
        r = step * 0.34
        m = colours[i % len(colours)]
        _flat(x, y, [(c - r, z), (c + r, z), (c + r * 0.55, z + h * 0.34), (c + r * 1.1, z + h * 0.62), (c, z + h), (c - r * 1.1, z + h * 0.62), (c - r * 0.55, z + h * 0.34)], m, back)
        _flat(x, y, [(c - r * 0.6, z + h * 0.29), (c + r * 0.6, z + h * 0.29), (c + r * 0.6, z + h * 0.4), (c - r * 0.6, z + h * 0.4)], 'yellow', back, 1)


def _oval(cx, cz, rx, rz, n=12, a0=0.0, a1=math.tau):
    return [(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cz + rz * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n)]


def _figure(x, y, cx, z, h, face, back, woman=False, king=False, gift='tray', seated=False, dress='white', god=False):
    """One figure of a wall painting, `h` tall to the top of the hair, facing east (1) or west (-1)."""
    skin = 'yellow' if woman else 'skin1'

    def put(pts, m, layer=0):
        _flat(x, y, [(cx + face * u * h, z + v * h) for u, v in pts], m, back, layer)

    up = 0.0
    if seated:
        up = -0.13
        put([(-0.24, 0), (0.10, 0), (0.10, 0.05), (-0.12, 0.05), (-0.12, 0.33), (-0.19, 0.33), (-0.19, 0.5), (-0.24, 0.5)], 'blue')
        put([(-0.10, 0.35), (0.20, 0.35), (0.20, 0.05), (0.12, 0.05), (0.10, 0.23), (-0.10, 0.23)], dress, 1)
        put([(0.12, 0.0), (0.29, 0.0), (0.27, 0.035), (0.20, 0.06), (0.12, 0.06)], skin, 1)
    elif woman:
        put([(-0.05, 0.0), (0.07, 0.0), (0.06, 0.03), (-0.05, 0.04)], skin)
        put([(-0.065, 0.04), (0.075, 0.04), (0.085, 0.45), (0.06, 0.56), (0.07, 0.72), (-0.07, 0.72), (-0.05, 0.56), (-0.075, 0.45)], dress, 1)
    else:
        put([(-0.19, 0.0), (-0.04, 0.0), (-0.07, 0.035), (-0.12, 0.05), (-0.015, 0.36), (-0.09, 0.4)], skin)
        put([(0.08, 0.0), (0.24, 0.0), (0.21, 0.035), (0.15, 0.05), (0.09, 0.38), (0.0, 0.36)], skin)
        if king:
            put([(-0.10, 0.52), (0.075, 0.52), (0.20, 0.25), (-0.11, 0.29)], 'white', 1)
            put([(-0.10, 0.52), (0.075, 0.52), (0.08, 0.555), (-0.09, 0.555)], 'gold', 2)
        else:
            put([(-0.09, 0.53), (0.07, 0.53), (0.14, 0.29), (-0.11, 0.32)], 'white', 1)
    s = up
    if not woman:
        put([(-0.065, 0.53 + s), (0.055, 0.53 + s), (0.15, 0.78 + s), (0.1, 0.81 + s), (-0.1, 0.81 + s), (-0.15, 0.78 + s)], skin)
    else:
        put([(-0.1, 0.76 + s), (0.11, 0.76 + s), (0.08, 0.81 + s), (-0.08, 0.81 + s)], skin)
    put([(-0.085, 0.75 + s), (0.085, 0.75 + s), (0.045, 0.815 + s), (-0.045, 0.815 + s)], 'turquoise', 2)
    # arms: one held out with the gift, one hanging or raised beside it
    if gift:
        put([(0.10, 0.80 + s), (0.15, 0.76 + s), (0.23, 0.64 + s), (0.38, 0.68 + s), (0.38, 0.71 + s), (0.22, 0.69 + s)], skin, 1)
        put([(-0.14, 0.79 + s), (-0.09, 0.78 + s), (0.10, 0.60 + s), (0.34, 0.62 + s), (0.34, 0.65 + s), (0.08, 0.65 + s)], skin, 2)
    else:
        put([(0.11, 0.80 + s), (0.15, 0.77 + s), (0.17, 0.45 + s), (0.13, 0.45 + s)], skin, 1)
        put([(-0.14, 0.79 + s), (-0.09, 0.78 + s), (-0.12, 0.44 + s), (-0.16, 0.44 + s)], skin, 1)
    # head, hair, crown
    put([(-0.025, 0.79 + s), (0.03, 0.79 + s), (0.03, 0.85 + s), (-0.025, 0.85 + s)], skin)
    put(_oval(0.012, 0.895 + s, 0.052, 0.06), skin, 1)
    put([(0.055, 0.875 + s), (0.078, 0.885 + s), (0.055, 0.915 + s)], skin, 1)
    if king or god:
        put([(-0.06, 0.88 + s), (0.045, 0.92 + s), (0.055, 0.95 + s), (0.02, 1.1 + s), (-0.03, 1.15 + s), (-0.055, 1.08 + s)], 'white' if king else 'blue', 2)
        put([(-0.06, 0.78 + s), (-0.02, 0.78 + s), (-0.01, 0.92 + s), (-0.06, 0.92 + s)], 'black', 1)
        if god:
            put(_oval(0.0, 1.13 + s, 0.07, 0.07), 'gold', 3)
    else:
        low = 0.72 if woman else 0.80
        put([(-0.075, low + s), (-0.02, low + s), (0.0, 0.88 + s), (0.03, 0.915 + s), (0.055, 0.925 + s), (0.03, 0.962 + s), (-0.02, 0.968 + s), (-0.065, 0.93 + s)], 'black', 2)
    if gift == 'tray':
        put([(0.26, 0.715 + s), (0.46, 0.715 + s), (0.44, 0.745 + s), (0.28, 0.745 + s)], 'yellow', 3)
        put(_oval(0.32, 0.775 + s, 0.035, 0.035, 8), 'red', 3)
        put(_oval(0.40, 0.775 + s, 0.035, 0.035, 8), 'green', 3)
    elif gift == 'jar':
        put([(0.33, 0.70 + s), (0.40, 0.70 + s), (0.425, 0.80 + s), (0.385, 0.85 + s), (0.40, 0.88 + s), (0.33, 0.88 + s), (0.345, 0.85 + s), (0.305, 0.80 + s)], 'blue', 3)
    elif gift == 'flowers':
        for k, a in enumerate((-0.10, 0.0, 0.10)):
            put([(0.35, 0.64 + s), (0.37, 0.64 + s), (0.375 + a, 0.86 + s), (0.345 + a, 0.86 + s)], 'green', 2)
            put([(0.36 + a, 0.85 + s), (0.40 + a, 0.94 + s), (0.36 + a, 0.915 + s), (0.32 + a, 0.94 + s)], ('blue', 'red', 'blue')[k], 3)
    elif gift == 'staff':
        put([(0.355, 0.0), (0.375, 0.0), (0.375, 1.0 + s), (0.355, 1.0 + s)], 'yellow', 3)


def signs(x, y, w, z, h, back=0.0, size=0.045, colours=('blue', 'green', 'red'), rules=True, salt=0):
    """Columns of painted signs, filling w by h, with thin lines between the columns. They are three real
    signs over and over, as on the borders of Egyptian walls: life, stability and dominion."""
    cols = max(1, round(w / (size * 1.25)))
    step = w / cols
    rows = max(1, int(h / (size * 1.32)))

    def bar(cx, cz, x0, z0, x1, z1, m, layer=0):
        s = size * 0.5
        _flat(x, y, [(cx + x0 * s, cz + z0 * s), (cx + x1 * s, cz + z0 * s), (cx + x1 * s, cz + z1 * s), (cx + x0 * s, cz + z1 * s)], m, back, layer)

    for i in range(cols):
        if rules:
            panel(x + step * i - 0.002, y, 0.004, z, h, 'black', back)
        for j in range(rows):
            cx, cz, s = step * (i + 0.5), z + h - (j + 0.5) * h / rows, size * 0.5
            k = (i + j + salt) % 3
            m = colours[k % len(colours)]
            if k == 0:      # life: a loop on a cross
                _flat(x, y, _oval(cx, cz + s * 0.52, s * 0.36, s * 0.46, 12), m, back)
                _flat(x, y, _oval(cx, cz + s * 0.52, s * 0.15, s * 0.24, 8), 'limeplain', back, 1)
                bar(cx, cz, -0.11, -1.0, 0.11, 0.12, m)
                bar(cx, cz, -0.55, -0.10, 0.55, 0.12, m)
            elif k == 1:    # stability: a pillar with four bars
                bar(cx, cz, -0.13, -0.85, 0.13, 0.95, m)
                bar(cx, cz, -0.42, -1.0, 0.42, -0.8, m)
                for q in range(4):
                    bar(cx, cz, -0.46, 0.16 + q * 0.22, 0.46, 0.29 + q * 0.22, m)
            else:           # dominion: a staff with a beast's head and a forked foot
                bar(cx, cz, -0.08, -0.8, 0.08, 0.78, m)
                _flat(x, y, [(cx - s * 0.10, cz + s * 0.66), (cx + s * 0.52, cz + s * 0.40), (cx + s * 0.55, cz + s * 0.56), (cx + s * 0.12, cz + s * 1.0), (cx - s * 0.18, cz + s * 0.98)], m, back)
                _flat(x, y, [(cx - s * 0.30, cz - s * 1.0), (cx - s * 0.16, cz - s * 1.0), (cx, cz - s * 0.82), (cx + s * 0.16, cz - s * 1.0), (cx + s * 0.30, cz - s * 1.0), (cx + s * 0.08, cz - s * 0.68), (cx - s * 0.08, cz - s * 0.68)], m, back)
    if rules:
        panel(x + w - 0.002, y, 0.004, z, h, 'black', back)


def relief(x, y, w, z, h, scene='offering', towards='e', back=0.0):
    """Painted figures filling w by h from height z.

    scene  'offering'  the king brings gifts to a seated god; signs above and between them
           'bearers'   rows of men and women carrying gifts
           'signs'     nothing but columns of the three signs
           'garden'    a row of papyrus and lotus
    """
    f = 1 if towards == 'e' else -1
    chance = stage.rng(f'relief{x:.2f}{z:.2f}')
    if scene == 'signs':
        signs(x, y, w, z, h, back)
        return
    if scene == 'garden':
        n = max(3, round(w / (h * 0.42)))
        for i in range(n):
            c = w * (i + 0.5) / n
            r = h * 0.18
            _flat(x, y, [(c - 0.005, z), (c + 0.005, z), (c + 0.005, z + h * 0.7), (c - 0.005, z + h * 0.7)], 'green', back)
            m = 'green' if i % 2 == 0 else 'blue'
            _flat(x, y, [(c - r * 0.25, z + h * 0.62), (c + r * 0.25, z + h * 0.62), (c + r, z + h), (c, z + h * (0.9 if i % 2 else 0.97)), (c - r, z + h)], m, back, 1)
        return
    if scene == 'bearers':
        rows = max(1, round(h / 0.34))
        rh = h / rows
        for j in range(rows):
            panel(x, y, w, z + j * rh, 0.008, 'red', back)
            n = max(1, int(w / (rh * 0.62)))
            for i in range(n):
                _figure(x, y, w * (i + 0.45) / n, z + j * rh + 0.012, rh * 0.86, f, back, woman=chance.random() < 0.4, gift=chance.choice(('tray', 'jar', 'flowers')))
        return
    # the great scene
    tall = h * 0.80
    a, b = (0.27, 0.80) if f > 0 else (0.73, 0.20)
    panel(x, y, w, z, 0.01, 'red', back)
    _figure(x, y, w * a, z + 0.012, tall, f, back, king=True, gift=chance.choice(('tray', 'jar', 'flowers')))
    _figure(x, y, w * b, z + 0.012, tall * 0.98, -f, back, seated=True, god=True, gift='staff', dress=chance.choice(('green', 'red', 'white')))
    mid = w * (a + b) / 2
    signs(x + mid - h * 0.13, y, h * 0.26, z + h * 0.68, h * 0.3, back, size=max(0.03, h * 0.07))


def winged_disc(x, y, w, z, back=0.0):
    """The sun's disc between spread wings, over a gate: middle at (x, z), w from tip to tip."""
    h = w * 0.13
    for q in (-1, 1):
        for k, m in enumerate(('blue', 'green', 'red')):
            a, b = 0.10 + k * 0.012, 0.5 - k * 0.09
            _flat(x, y, [(q * w * a, z + h * (0.42 - k * 0.3)), (q * w * b, z + h * (0.52 - k * 0.3)), (q * w * (b - 0.03), z + h * (0.24 - k * 0.3)), (q * w * a, z + h * (0.10 - k * 0.3))], m, back)
    _flat(x, y, _oval(0, z, h * 0.62, h * 0.62, 16), 'red', back, 1)
    _flat(x, y, _oval(0, z, h * 0.42, h * 0.42, 14), 'gold', back, 2)
