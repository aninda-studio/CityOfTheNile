# SPDX-License-Identifier: GPL-3.0-or-later
"""The scribe's rush: a line that starts blunt and full of ink, runs dry, and is taken up again.

Looked at for this: the ruled account Metropolitan Museum of Art 22.3.525 and the list of men 22.3.528 with its column of small hooked marks. The lines there
waver a little, swell where the brush was set down, fade over a hand's breadth and are gone over again; where the brush is nearly dry, only the ridges
of the papyrus take the ink. The marks are a short stroke up to the right that turns and drops: that is the tick here.
"""
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

from common import chance, linear, noise, save, screen, shrink, smooth

FINE = 4
# Soot in gum, and red ochre. Thin ink lets the paper through and looks browner.
BLACK, BLACK_THIN = linear([35, 27, 23]), linear([66, 46, 32])
RED, RED_THIN = linear([140, 42, 22]), linear([158, 62, 36])


def tooth(rng, h, w):
    """The ridges of the papyrus under the pen, 0 to 1: a dry pen leaves ink on the high ones only."""
    g = 0.8 * noise(rng, h, w, 0.32 * FINE, 5.0 * FINE) + 0.55 * noise(rng, h, w, 6 * FINE, 0.32 * FINE) + 0.5 * noise(rng, h, w, 0.3 * FINE, 0.3 * FINE)
    g /= g.std()
    return 0.5 + 0.5 * np.tanh(0.75 * g)


def ink(cover, load, colour, rng, streak, grain):
    """Cover and light of the ink. cover: 0 to 1 by shape. load: how wet the pen was here, 1 full, 0 dry."""
    wet = smooth(0.0, 1.0, load)
    bite = smooth(-0.16, 0.16, (load * 1.05 + 0.20) - (0.62 * grain + 0.38 * streak))
    a = cover * bite * (0.60 + 0.37 * wet) * (1 - 0.16 * (grain - 0.5) * (1.4 - wet))
    full, thin = (BLACK, BLACK_THIN) if colour == 'black' else (RED, RED_THIN)
    t = (1 - wet)[..., None] * 0.8
    return full * (1 - t) + thin * t, a


def down(lin, a):
    A = shrink(a, FINE)
    return shrink(lin * a[..., None], FINE) / np.maximum(A, 1e-6)[..., None], A


# A ruled line is a picture of three parts: END points of blunt beginning, a middle that repeats, END points of lifting off.
LONG, WIDE, END = 1024, 20, 32


def ruled(name, colour, half, dips, upright=False):
    """half: half the thickness in points of the picture. dips: where along the middle (0 to 1) the pen was dipped again."""
    rng = chance('line ' + name)
    h, w = WIDE * FINE, LONG * FINE
    mid = (LONG - 2 * END) * FINE
    e = END * FINE
    x = np.arange(w)
    m = np.mod(x - e, mid)

    def along(sig):
        return noise(rng, 1, mid, 0, sig * FINE)[0][m]

    # How wet: full at each dip, then falling over a length that is never the same.
    load = np.zeros(mid)
    s = np.arange(mid)
    swell = np.zeros(mid)
    for i, d in enumerate(dips):
        at = d * mid
        run = np.mod(s - at, mid)
        gap = (dips[(i + 1) % len(dips)] - d) % 1.0 or 1.0
        fall = rng.uniform(0.34, 0.60) * gap * mid
        # A little of the new ink overlaps the end of the old.
        here = np.exp(-((run / fall) ** 1.5))
        load = np.maximum(load, here)
        swell = np.maximum(swell, (rng.uniform(0.3, 0.6) if i else 0.10) * np.exp(-((run / (4 * FINE)) ** 2)) + 0.18 * np.exp(-run / (26 * FINE)))
        back = np.mod(at - s, mid)
        if i:
            swell = np.maximum(swell, 0.35 * np.exp(-((back / (1.6 * FINE)) ** 2)))
            load = np.maximum(load, np.exp(-((back / (1.4 * FINE)) ** 2)))
    # Whatever length of the middle is shown, the line begins full and ends nearly dry.
    before, after = x < e, x >= e + mid
    spent = np.clip(x / e, 0, 1)
    load = np.where(before, 1 - 0.50 * spent, np.where(after, 0.10, load[m]))
    swell = np.where(before, 0.14 * (1 - spent), np.where(after, 0, swell[m]))
    load = np.clip(0.27 + 0.73 * load, 0, 1) + 0.045 * along(30)
    thick = half * FINE * (0.80 + swell + 0.10 * along(24) + 0.07 * along(5)) * (0.86 + 0.14 * load)
    middle = h / 2 + FINE * (0.62 * along(75) + 0.16 * along(12))
    y = np.arange(h)[:, None]
    across = np.abs(y + 0.5 - middle)
    edge = (0.17 * FINE * noise(rng, h, mid, 1.0 * FINE, 1.3 * FINE) + 0.22 * FINE * (tooth(rng, h, mid) - 0.5))[:, m]
    # Blunt ends: round, and at the beginning a little thicker.
    start = np.clip((x - 5 * FINE) / (thick + 1e-3), -1, 1)
    stop = np.clip((w - 7 * FINE - x) / (thick * 1.6 + 1e-3), -1, 1)
    cap = np.sqrt(np.clip(1 - (1 - np.clip(start, 0, 1)) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (1 - np.clip(stop, 0, 1)) ** 2, 0, 1))
    first = np.exp(-(((x - 9 * FINE) / (6 * FINE)) ** 2))
    far = thick * (cap * (1 + 0.30 * first)) - across + edge
    cover = smooth(-0.45 * FINE, 0.45 * FINE, far) * (cap > 0)
    wet = np.maximum(load, first)
    wet = wet * (1 - 0.5 * smooth(w - 26 * FINE, w - 7 * FINE, x))
    streak = 0.5 + 0.5 * np.tanh(noise(rng, h, mid, 0.35 * FINE, 40 * FINE))[:, m]
    grain = tooth(rng, h, mid)[:, m]
    lin, a = ink(cover, np.broadcast_to(wet, (h, w)), colour, rng, streak, grain)
    lin, a = down(lin, a)
    if upright:
        lin, a = lin.transpose(1, 0, 2), a.T
    save(name, lin, a, quality=62, alpha_quality=78)


def curve(points, n=600):
    """A smooth way through a few points (Catmull and Rom's), with thickness and wetness carried along."""
    p = np.array(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        a, b, c, d = p[i - 1 : i + 3]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.vstack(out + [p[-2][None]])


def stroke(name, size, colour, strokes, wobble=0.05, seed=None):
    """Free strokes. Each is a list of (x, y, half thickness, wetness), in points of the finished picture."""
    w, h = size
    rng = chance(seed or name)
    H, W = h * FINE, w * FINE
    yy, xx = np.mgrid[0:H, 0:W] + 0.5
    grain = tooth(rng, H, W)
    lin, alpha = np.zeros((H, W, 3)), np.zeros((H, W))
    rough = noise(rng, H, W, 1.1 * FINE, 1.1 * FINE)
    for points in strokes:
        c = curve(points)
        dist, near = cKDTree(c[:, :2] * FINE).query(np.stack([xx.ravel(), yy.ravel()], 1), workers=1)
        dist, near = dist.reshape(H, W), near.reshape(H, W)
        thick = c[near, 2] * FINE
        way = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(c[:, :2], axis=0).T))]) * FINE
        # The hairs of the brush draw streaks along the way.
        side = np.gradient(c[:, 0])[near] * (yy / FINE - c[near, 1]) - np.gradient(c[:, 1])[near] * (xx / FINE - c[near, 0])
        lane = np.sign(side) * dist / FINE
        lanes = noise(rng, 1, 200, 0, 1.2)[0]
        streak = 0.5 + 0.5 * np.tanh(np.interp(lane * 9 + 100, np.arange(200), lanes) + 0.4 * np.interp(way[near], np.arange(0, 4000, 10), noise(rng, 1, 400, 0, 2)[0]))
        # Along the rim the ink runs a hair further on some fibres than on others.
        far = thick * (1 + wobble * rough) - dist + 0.55 * FINE * (0.5 - grain)
        cover = smooth(-0.45 * FINE, 0.45 * FINE, far)
        # Ink stands thicker at the rim of a wet stroke.
        l, a = ink(cover, np.clip(c[near, 3], 0, 1), colour, rng, streak, grain)
        new = a + alpha * (1 - a)
        lin = (l * a[..., None] + lin * (alpha * (1 - a))[..., None]) / np.maximum(new, 1e-6)[..., None]
        alpha = new
    lin, a = down(lin, alpha)
    save(name, lin, a, quality=70, alpha_quality=85)


# The mark of the list of men: up to the right, a turn, and down; in the hand of somebody who has made four hundred of them.
TICKS = {
    1: [[(8, 27, 2.0, 0.9), (15, 21, 3.5, 1), (24, 14, 3.5, 1), (30, 11, 2.6, 1)], [(30, 11, 2.4, 1), (29, 19, 2.6, 0.8), (25.5, 28, 1.4, 0.45)]],
    2: [[(6, 28, 2.7, 1), (15, 20.5, 3.0, 0.9), (26, 11.5, 2.5, 0.75), (31, 9.5, 2.7, 0.85)], [(31, 9.5, 2.6, 0.9), (31, 18, 3.1, 0.7), (28.5, 30, 1.7, 0.3)]],
    3: [[(8, 25, 1.9, 0.75), (17, 19, 4.0, 0.95), (27, 12.5, 3.7, 1)], [(28, 12.5, 2.8, 1), (26.5, 20, 2.5, 0.9), (22, 27.5, 1.2, 0.6)]],
}


def make():
    # name: half thickness, where the pen was dipped
    level = {1: (1.55, [0.0, 0.31, 0.72]), 2: (1.45, [0.0, 0.47]), 3: (1.75, [0.0, 0.21, 0.49, 0.83]), 4: (0.85, [0.0, 0.38, 0.66])}
    for k, (half, dips) in level.items():
        for colour in ('black', 'red'):
            ruled(f'line-h{k}-{colour}', colour, half, dips)
            ruled(f'line-v{k}-{colour}', colour, half, [round(d * 0.87, 3) for d in dips], upright=True)
    for colour in ('black', 'red'):
        for k, way in TICKS.items():
            stroke(f'tick-{k}-{colour}', (40, 40), colour, way, seed=f'tick {k}')
        stroke(f'dot-{colour}', (24, 24), colour, [[(11, 11.4, 4.6, 1), (12.6, 12.4, 4.3, 0.95)]], wobble=0.10, seed='dot')
        # Drawn under a word that is chosen: set down at the left, quicker towards the right, running out.
        stroke(f'under-{colour}', (240, 24), colour, [[(7, 12.5, 2.9, 1), (30, 11.0, 2.5, 1), (90, 11.6, 2.3, 0.85), (165, 12.6, 2.0, 0.55), (222, 10.4, 1.5, 0.28), (233, 9.6, 0.9, 0.15)]], seed='under')
    # Today on the river's line: one short stroke down, a little out of the upright.
    stroke('today-red', (24, 72), 'red', [[(12.8, 7, 3.6, 1), (12.4, 24, 3.0, 1), (11.6, 46, 2.7, 0.8), (11.0, 64, 1.7, 0.45)]])


if __name__ == '__main__':
    make()
