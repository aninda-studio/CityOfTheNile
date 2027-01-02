# SPDX-License-Identifier: GPL-3.0-or-later
"""Papyrus, cut edges, ruled lines and pen marks for the sheets of this mock.

    python3 paper.py            writes ../pic/*.webp (two points to one point of the page)

What it follows (docs/research/visual/scribes-desk.md): the side that is written on has its fibres lying level; edges are cut
straight, without a fringe; ruled lines are thinner than the writing, start blunt and wet at the left and dry out to the right;
the ink of a line of words is deep black for a few signs, turns grey-brown and starts black again.
"""
import os

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
PIC = os.path.join(HERE, '..', 'pic')
R = np.random.default_rng(2150)


def noise(h, w, sy, sx, wrap=True):
    n = gaussian_filter(R.standard_normal((h, w)), (sy, sx), mode='wrap' if wrap else 'nearest')
    return n / (n.std() + 1e-9)


def hexa(c):
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)


def save(name, a, quality=88, lossless=False):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA' if a.shape[2] == 4 else 'RGB')
    im.save(os.path.join(PIC, name + '.webp'), quality=quality, method=6, lossless=lossless, exact=False)
    print(name, im.size, os.path.getsize(os.path.join(PIC, name + '.webp')))


# ---------------------------------------------------------------- papyrus

def papyrus(h, w):
    """Strips of pith lying level over strips standing upright. Repeats on all sides."""
    tone = np.zeros((h, w))
    # level strips: 14 to 26 mm wide on the page, i.e. 44 to 84 points of the picture; each has its own tone and slants a hair
    y, edges = 0, []
    while y < h - 40:
        edges.append(y)
        y += int(R.uniform(44, 84))
    yy = np.arange(h)[:, None] + np.sin(np.arange(w) / w * 2 * np.pi)[None, :] * 3.0 + noise(1, w, 0, 40)[0][None, :] * 0.7
    for k, e in enumerate(edges):
        nxt = edges[k + 1] if k + 1 < len(edges) else h + edges[0]
        inside = 1 / (1 + np.exp(-(yy - e) / 1.2)) - 1 / (1 + np.exp(-(yy - nxt) / 1.2))
        tone += inside * R.normal(0, 0.55)
        # where two strips lap: a thin darker line, a paler one beside it
        tone -= np.exp(-((yy - e) / 1.3) ** 2) * R.uniform(0.5, 1.5) * (0.55 + 0.45 * noise(1, w, 0, 60)[0][None, :].clip(-1, 1))
        tone += np.exp(-((yy - e - 3.2) / 1.8) ** 2) * R.uniform(0.2, 0.7)
    # the bundles of fibre within a strip: long level hairs
    fine = noise(h, w, 0.75, 95) * 0.62 + noise(h, w, 0.55, 34) * 0.30 + noise(h, w, 2.4, 160) * 0.42
    dark = (noise(h, w, 0.6, 60) - 1.75).clip(0) * 1.9
    # the upright layer shines through, broad and faint
    under = noise(h, w, 170, 1.6) * 0.20 + noise(h, w, 220, 9) * 0.26
    patch = noise(h, w, 60, 80) * 0.45
    grain = noise(h, w, 0.6, 0.6) * 0.22
    t = tone + fine - dark + under + patch + grain
    t = (t - t.mean()) / t.std()
    a = hexa('#e2cda4')
    img = a[None, None, :] + t[..., None] * np.array([5.3, 5.9, 7.2])[None, None, :]
    img -= dark[..., None] * np.array([6, 9, 13])[None, None, :]
    return img.clip(0, 255)


SHEET = papyrus(880, 1024)


# ---------------------------------------------------------------- a sheet's cut sides: a frame in nine parts

def cut(n, rough=0.55):
    """How far a straight cut wanders, in points: almost nothing, with a few places where a fibre tore out."""
    w = noise(1, n, 0, 90)[0] * rough + noise(1, n, 0, 5)[0] * 0.22
    for _ in range(max(1, n // 260)):
        c, d, s = R.integers(20, n - 20), R.uniform(0.8, 2.4), R.uniform(1.2, 5)
        w += d * np.exp(-((np.arange(n) - c) / s) ** 2)
    return w


def frame(size=720, out=26, inner=70):
    """The sheet lies `out` points inside the picture; its middle is empty."""
    n = size
    x, y = np.meshgrid(np.arange(n) + 0.5, np.arange(n) + 0.5)
    left, right, top, bottom = out + cut(n), n - out - cut(n), out + cut(n), n - out - cut(n)
    dist = np.minimum.reduce([x - left[:, None], right[:, None] - x, y - top[None, :], bottom[None, :] - y])
    paper = np.clip(dist + 0.5, 0, 1)
    body = np.tile(SHEET, (2, 2, 1))[:n, :n].copy()
    # light from the left and a little from below: the left and lower edges catch it, the right and upper ones turn away
    lit = np.exp(-((x - left[:, None]) / 1.5) ** 2) + np.exp(-((bottom[None, :] - y) / 1.5) ** 2) * 0.8
    dim = np.exp(-((right[:, None] - x) / 1.7) ** 2) + np.exp(-((y - top[None, :]) / 1.7) ** 2) * 0.8
    body += lit[..., None] * 15 - dim[..., None] * np.array([46, 48, 50])
    # handling: the outermost millimetres are a little darker
    body -= np.exp(-np.clip(dist, 0, None) / 13)[..., None] * np.array([9, 12, 17])
    # shadow: runs right and a hair up. A narrow hard one where the sheet touches, a wide soft one where the edge lifts
    s = np.clip(dist + 0.5, 0, 1)
    near = gaussian_filter(np.roll(np.roll(s, 4, 1), -3, 0), 1.6)
    far = gaussian_filter(np.roll(np.roll(s, 9, 1), -6, 0), 6.5)
    dark = np.maximum(near * 0.55, far * 0.42) * (1 - paper)
    alpha = paper * np.clip((inner - np.clip(dist, 0, None)) / 26, 0, 1)     # thins out over the quiet paper, so that no seam shows
    a = alpha + dark * (1 - alpha)
    rgb = body * (alpha / np.maximum(a, 1e-6))[..., None] + np.array([34, 22, 15]) * ((dark * (1 - alpha)) / np.maximum(a, 1e-6))[..., None]
    return np.dstack([rgb, a * 255])


# ---------------------------------------------------------------- the pen

def ruled(length, thick, colour, wet=0.32):
    """One ruled line: starts blunt and wet at the left and dries out to the right."""
    h = 8
    x, y = np.arange(length), np.arange(h)[:, None] + 0.5
    s = x / length
    mid = h / 2 + noise(1, length, 0, 120)[0] * 0.45
    body = thick * (0.52 + 0.30 * np.exp(-s / wet) + 0.55 * np.exp(-x / 7.0)) * (1 + noise(1, length, 0, 9)[0] * 0.10)
    body *= np.clip((length - 6 - x) / 40, 0, 1) ** 0.5 * np.clip((x - 2) / 3, 0, 1)
    a = np.clip(body[None, :] / 2 - np.abs(y - mid[None, :]) + 0.5, 0, 1)
    full = 0.94 - 0.42 * np.clip((s - 0.10) / 0.9, 0, 1) ** 0.8
    dry = noise(h, length, 0.5, 5) * 0.34 * np.clip((s - 0.3) * 1.6, 0, 1)
    a *= np.clip(full[None, :] - np.clip(dry, 0, 1) + noise(1, length, 0, 30)[0][None, :] * 0.05, 0.10, 1)
    c = hexa(colour)
    return np.dstack([np.full((h, length), v) for v in c] + [a * 255])


def stroke(w, h, pts, wide, colour, dry=0.25, taper=0.55):
    """A stroke of the rush pen through the points: blunt where it is set down, thinner where it is lifted."""
    k = 4
    W, H = w * k, h * k
    yy, xx = np.mgrid[0:H, 0:W] / k
    pts = np.array(pts, float)
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    total, run, a = seg.sum(), 0.0, np.zeros((H, W))
    grainy = gaussian_filter(R.standard_normal((H, W)), 1.4)
    grainy /= grainy.std()
    for i, L in enumerate(seg):
        p, q = pts[i], pts[i + 1]
        d = (q - p) / L
        t = np.clip((xx - p[0]) * d[0] + (yy - p[1]) * d[1], 0, L)
        far = np.hypot(xx - p[0] - t * d[0], yy - p[1] - t * d[1])
        s = (run + t) / total
        half = wide / 2 * (1 - (1 - taper) * s ** 1.3) + grainy * 0.10
        cover = np.clip((half - far) * 1.6 + 0.5, 0, 1) * np.clip(1 - dry * s ** 2 * (0.9 + 0.5 * grainy).clip(0, 1.6), 0.2, 1)
        a = np.maximum(a, cover)
        run += L
    a = a.reshape(h, k, w, k).mean((1, 3))
    c = hexa(colour)
    return np.dstack([np.full((h, w), v) for v in c] + [a * 255])


BLACK, RED = '#231a14', '#8a2612'

# ---------------------------------------------------------------- the ink in the words: laid over letters with background-clip

def ink(first, last, w=1024, h=512):
    """Dips of the pen, running along the line and down the page: dark, paler, dark again."""
    x, y = np.meshgrid(np.arange(w), np.arange(h))
    out = np.zeros((h, w))
    line = 48
    for k in range(-1, h // line + 2):
        cuts = [0]
        while cuts[-1] < w - 90:
            cuts.append(cuts[-1] + R.integers(90, 230))
        off = R.integers(0, 160)
        s = np.zeros(w)
        for a, b in zip(cuts, cuts[1:] + [w]):
            s[a:b] = np.linspace(0, 1, b - a) ** 1.25
        s = np.roll(gaussian_filter1d(s, 1.6, mode='wrap'), off)
        out[(y // line) == k] = np.tile(s, int(((y // line) == k).sum() / w))
    out += noise(h, w, 1.1, 1.6) * 0.07
    a, b = hexa(first), hexa(last)
    return a + (b - a) * out.clip(0, 1)[..., None]


if __name__ == '__main__':
    os.makedirs(PIC, exist_ok=True)
    save('paper', SHEET, 82)
    save('frame', frame(), 90)
    for i in range(4):
        save(f'h{i + 1}', ruled(1400, 2.1, BLACK), 90)
    for i in range(2):
        save(f'hr{i + 1}', ruled(1400, 2.1, RED), 90)
    for i in range(3):
        save(f'v{i + 1}', np.rot90(ruled(1100, 2.0, BLACK, 0.4), -1), 90)
    save('vr1', np.rot90(ruled(1100, 2.0, RED, 0.4), -1), 90)
    for n, c in (('black', BLACK), ('red', RED)):
        save('counts-' + n, stroke(44, 36, [(6, 30), (20, 19), (38, 5)], 5.2, c, 0.35, 0.5), 92)         # one stroke, rising to the right (Lahun VI.20)
        save('dot-' + n, stroke(22, 22, [(9, 11), (12.5, 11.6)], 11.5, c, 0.1, 0.8), 92)                  # present (Lahun XLI.1)
        save('missing-' + n, stroke(22, 26, [(11.5, 3), (10.6, 23)], 4.4, c, 0.4, 0.5), 92)               # did not come: a red stroke (UC 32366)
        save('one-' + n, stroke(16, 44, [(8.6, 5), (7.6, 39)], 6.4, c, 0.2, 0.6), 92)
    save('today', stroke(24, 96, [(13, 5), (11, 90)], 6.4, RED, 0.5, 0.42), 92)
    # the sign for the year, which parts the years of the annals: a notched rib of palm whose top bends to the left
    save('year', stroke(56, 1040, [(8, 30), (20, 14), (36, 14), (43, 34), (42, 330), (43, 700), (42, 1030)], 5.4, BLACK, 0.55, 0.5), 90)
    save('notch', stroke(22, 16, [(20, 8), (5, 6)], 4.6, BLACK, 0.2, 0.5), 92)
    save('ink', ink('#1d1510', '#4a382b'), 80)
    save('inkred', ink('#7f1d0c', '#97321a'), 80)
