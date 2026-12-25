# SPDX-License-Identifier: GPL-3.0-or-later
"""Papyrus, built as it is made.

Pith of the stem is cut into strips. A layer of strips lies side by side, their edges just over one another; a second layer lies across it; the two are
pressed until they hold. In the pith run bundles of fibre, long, parallel, a little woody, and darker than what is between them. On the
side that is written on they run with the writing. So here: first where the strips lie, then how thick the sheet is at each point and how much
fibre is in it, then what light does: more is swallowed where there is more fibre, and the ridges that the press has left catch it from the upper left.

Everything wraps round at the borders, so a piece repeats without a seam.
"""
import sys

import numpy as np
from scipy import ndimage as nd

from common import SUN, chance, contrast, linear, luminance, noise, save, screen, shrink, smooth

# Fresh pith, seen as light sent back. New papyrus is pale; brown is what four thousand years do to it.
PITH = linear([235, 217, 182])
# What fibre swallows of red, green and blue.
FIBRE = np.array([0.34, 0.52, 0.80])
INK = [38, 30, 25]
RED = [140, 42, 22]
FINE = 2  # points worked for each point of the picture


def layer(rng, h, w, strip=(46, 84), bundle=2.7):
    """One layer of strips running across the picture: (fibre, height, how far into the overlap of two strips)."""
    H, W = h * FINE, w * FINE
    y = np.arange(H)[:, None]
    # The strips are never quite straight: a slow bend all share, and a little of their own.
    bend = 2.2 * FINE * noise(rng, H, W, 60 * FINE, 110 * FINE) + 0.22 * FINE * noise(rng, H, W, 5 * FINE, 80 * FINE)
    v = np.mod(y + bend, H)

    # Edges of the strips.
    edges = [0.0]
    while edges[-1] < h - strip[0]:
        edges.append(edges[-1] + rng.uniform(*strip))
    edges = np.array(edges[:-1] if h - edges[-1] < strip[0] else edges) * FINE
    line = np.arange(H)

    # Bundles: about one to three points of the picture from one to the next, thick ones and thin ones.
    prof = np.zeros(H)
    p = 0.0
    while p < H:
        p += rng.gamma(7, bundle * FINE / 7)
        size = rng.lognormal(-0.70, 0.55)
        half = FINE * rng.uniform(0.34, 0.55) * (1 + 0.30 * min(size, 2))
        d = np.abs((line - p + H / 2) % H - H / 2)
        prof += size * np.exp(-((d / half) ** 2))
    # Now and then a bundle is woody and dark, a clear thin line.
    for _ in range(rng.poisson(h / 42)):
        d = np.abs((line - rng.uniform(0, H) + H / 2) % H - H / 2)
        prof += rng.uniform(1.2, 2.6) * np.exp(-((d / (0.36 * FINE)) ** 2))
    tone = np.zeros(H)
    lap = np.zeros(H)
    for i, e in enumerate(edges):
        f = edges[(i + 1) % len(edges)] + (H if i + 1 == len(edges) else 0)
        inside = np.mod(line - e, H) < f - e
        # Strips from the middle of the stem are paler and smoother than those from near its rind.
        tone[inside] = rng.normal(0, 1)
        prof[inside] *= np.clip(1 + 0.24 * tone[inside][0] + rng.normal(0, 0.12), 0.55, 1.6)
        wide = FINE * rng.uniform(2.0, 5.5)
        d = np.mod(line - e, H)
        lap = np.maximum(lap, np.where(d < wide, rng.uniform(0.35, 1.0), 0))

    def at(profile):
        return nd.map_coordinates(profile, [v.ravel()], order=1, mode='grid-wrap').reshape(H, W)

    # A bundle comes and goes along its length: it dives into the pith and rises again.
    length = 0.92 + 0.24 * noise(rng, H, W, 0.9 * FINE, 85 * FINE) + 0.15 * noise(rng, H, W, 0.6 * FINE, 10 * FINE)
    fibre = at(prof) * np.clip(length, 0.15, 1.8)
    fine = noise(rng, H, W, 0.42 * FINE, 14 * FINE)
    return fibre, at(tone), at(nd.gaussian_filter1d(lap, 0.5 * FINE, mode='wrap')), fine


def flecks(rng, h, w, number):
    """Short brown marks along the fibres, where a bundle is bruised or a bit of rind was left."""
    H, W = h * FINE, w * FINE
    a = np.zeros((H, W))
    for _ in range(number):
        y, x = rng.integers(H), rng.integers(W)
        long, high, dark = FINE * rng.uniform(1.5, 7), FINE * rng.uniform(0.35, 0.8), rng.uniform(0.35, 1.1)
        yy = np.arange(-int(4 * high) - 1, int(4 * high) + 2)
        xx = np.arange(-int(2.5 * long) - 1, int(2.5 * long) + 2)
        spot = dark * np.exp(-((yy[:, None] / high) ** 2) - (xx[None, :] / long) ** 2)
        a[np.ix_((y + yy) % H, (x + xx) % W)] += spot
    return a


def papyrus(name, h, w, quiet=1.0, spots=1.0, depth=0.0):
    """Light sent back by a piece h by w points (linear), and its height. quiet: 1 for under text, less for a livelier piece."""
    rng = chance(name)
    top, tone1, lap1, fine1 = layer(rng, h, w)
    a, b, c, d = layer(rng, w, h)
    low, tone2, lap2, fine2 = a.T, b.T, c.T, d.T
    # The layer behind is seen through the one in front, and softly.
    low = nd.gaussian_filter(low, 0.42 * FINE, mode='wrap')
    lap2 = nd.gaussian_filter(lap2, 0.6 * FINE, mode='wrap')
    stain = noise(rng, h * FINE, w * FINE, 38 * FINE, 60 * FINE)
    marks = flecks(rng, h, w, int(spots * h * w / 9000))
    gain = 1.0 / (0.35 + 0.65 * quiet)

    amount = (
        0.185 * top + 0.125 * low + 0.085 * lap1 + 0.085 * lap2
        + 0.026 * tone1 + 0.013 * tone2 + 0.030 * fine1 + 0.018 * fine2
        + 0.55 * marks
    )
    slow = nd.gaussian_filter(amount, 34 * FINE, mode='wrap')
    # What is broad and dark in one place would be seen again at every repeat: most of it is taken out.
    amount = amount - (0.70 * quiet) * (slow - slow.mean()) + 0.022 * (1 - quiet) * stain
    amount = depth + amount.mean() + gain * (amount - amount.mean())

    # No mark is so dark that a red word over it could not be read: beyond a point more fibre adds less and less.
    knee, room = amount.mean() + 0.16 * gain, 0.24
    amount = np.where(amount > knee, knee + room * np.tanh((amount - knee) / room), amount)

    height = 0.55 * top + 0.42 * low + 0.9 * lap1 + 0.7 * lap2 + 0.12 * fine1
    height = nd.gaussian_filter(height, 0.4 * FINE, mode='wrap')
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2 * FINE
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2 * FINE
    # The slope that faces the light: its height falls towards the light.
    lit = 1 + 0.080 * gain * np.tanh(-(gx * -SUN[0] + gy * -SUN[1]) * -0.9)
    light = PITH * np.exp(-np.maximum(amount, 0)[..., None] * FIBRE * 1.0) * lit[..., None]
    return shrink(light, FINE), shrink(height, FINE)


def cut(rng, n, wear):
    """How far a cut edge lies back from the straight line, along n points: the knife wandered slowly, the fibres broke here and there."""
    slow = 0.9 * noise(rng, 1, n, 0, 46)[0] + 0.35 * noise(rng, 1, n, 0, 9)[0]
    nick = np.maximum(noise(rng, 1, n, 0, 3.2)[0] - 1.7, 0) * 2.4
    return wear * (slow + nick)


# The frame of a sheet: outside the cut there are OUTSIDE points for the shadow and for fibres that stick out; the paper of the frame reaches
# INSIDE points inwards and thins out over the paper of the sheet.
OUTSIDE, INSIDE = 14, 34
BAND = OUTSIDE + INSIDE


def signed(h, w, rng, wear, sides='tblr', ends=True):
    """How far each point is inside the cut (points of the fine picture), with corners a little rubbed."""
    H, W = h * FINE, w * FINE
    y, x = np.mgrid[0:H, 0:W].astype(float)
    o = OUTSIDE * FINE
    far = np.full((H, W), 1e3)
    # Across the fibres (left and right) the edge is rougher than along them.
    if 't' in sides:
        far = np.minimum(far, y - o - cut(rng, W, 0.8 * wear * FINE)[None, :])
    if 'b' in sides:
        far = np.minimum(far, H - 1 - y - o - cut(rng, W, 0.8 * wear * FINE)[None, :])
    if 'l' in sides:
        far = np.minimum(far, x - o - cut(rng, H, 1.0 * wear * FINE)[:, None])
    if 'r' in sides:
        far = np.minimum(far, W - 1 - x - o - cut(rng, H, 1.0 * wear * FINE)[:, None])
    return far


def hairs(rng, h, w, sides, each=0.075):
    """Fibres that stick out of a cut by a hair: along the upper layer at the left and right, along the lower one above and below."""
    H, W = h * FINE, w * FINE
    a = np.zeros((H, W))
    o = OUTSIDE * FINE

    for s in sides:
        n = h if s in 'lr' else w
        for at in np.flatnonzero(rng.random(n) < each * (1.5 if s in 'lr' else 0.7)):
            # They reach out from some way inside, so that they are seen to belong to the sheet.
            long = rng.uniform(4, 6) + rng.gamma(1.6, 1.5)
            inside = 3.5 * FINE
            edge = o + inside if s in 'lt' else (W if s in 'lr' else H) - o - inside
            along = (edge - long * FINE) if s in 'lt' else edge + long * FINE
            t = np.linspace(0, 1, int(long * FINE * 3))
            lean = rng.normal(0, 0.16) * long * FINE
            curl = rng.normal(0, 0.12) * long * FINE
            go = edge + (along - edge) * t
            across = at * FINE + lean * t + curl * np.sin(np.pi * t)
            ys, xs = (across, go) if s in 'lr' else (go, across)
            k = np.linspace(1.0, 0.45, t.size)
            for dy in (0, 1):
                for dx in (0, 1):
                    iy, ix = np.floor(ys).astype(int) + dy, np.floor(xs).astype(int) + dx
                    ok = (iy >= 0) & (iy < H) & (ix >= 0) & (ix < W)
                    part = (1 - np.abs(ys - iy)) * (1 - np.abs(xs - ix)) * k
                    np.maximum.at(a, (iy[ok], ix[ok]), part[ok])
    return a


def edged(name, light, sides='tblr', wear=1.0, fade=True):
    """Cuts a piece of papyrus along the named sides, frays it, lays a thin shadow under it. Returns light and cover."""
    rng = chance(name + ' cut')
    h, w = light.shape[:2]
    far = signed(h, w, rng, wear, sides)
    big = np.repeat(np.repeat(light, FINE, 0), FINE, 1)
    cover = smooth(-0.6 * FINE, 0.6 * FINE, far)
    hair = np.clip(hairs(rng, h, w, sides), 0, 1) * 0.9

    # Along a cut the two layers open a little, dust sits in them, and the thickness of the sheet shows as a fine dark line away from the light.
    uneven = 1 + 0.5 * noise(rng, h * FINE, w * FINE, 12 * FINE, 12 * FINE)
    dust = 0.16 * np.exp(-np.maximum(far, 0) / (3.2 * FINE)) + 0.075 * np.exp(-np.maximum(far, 0) / (12 * FINE)) * np.clip(uneven, 0, 2)
    gy, gx = np.gradient(nd.gaussian_filter(np.clip(far, -4 * FINE, 4 * FINE), 0.7 * FINE))
    n = np.hypot(gx, gy) + 1e-6
    away = (gx * SUN[0] + gy * SUN[1]) / n  # below 0 at the upper left, where the light comes from
    rim = np.exp(-(((far - 0.7 * FINE) / (0.9 * FINE)) ** 2))
    big = big * np.exp(-dust[..., None] * FIBRE * 2.2) * (1 + rim * np.where(away < 0, -0.05 * away, -0.30 * away))[..., None]
    straw = linear([206, 180, 132])
    body = np.maximum(cover, hair)
    big = np.where((hair > cover)[..., None], straw * (0.9 + 0.1 * hair[..., None]), big)

    # The shadow: close and dark where the sheet touches the ground, and thrown a little to the lower right.
    s = FINE
    touch = nd.shift(nd.gaussian_filter(body, 0.9 * s, mode='nearest'), (1.2 * s, 1.0 * s), order=1, mode='nearest')
    cast = nd.shift(nd.gaussian_filter(body, 2.4 * s, mode='nearest'), (3.4 * s, 2.7 * s), order=1, mode='nearest')
    shade = np.clip(1 - (1 - 0.42 * touch) * (1 - 0.40 * cast), 0, 1)
    earth = linear([30, 20, 12])
    # Under the paper there is no shadow to see.
    shade = shade * (1 - smooth(0, 1.5 * FINE, far))
    if fade:
        # The frame thins out inwards, over the paper of the sheet.
        inner = 1 - smooth(0.35 * INSIDE * FINE, 0.92 * INSIDE * FINE, far)
        body = body * inner
    alpha = body + shade * (1 - body)
    # Light mixes in proportion to cover.
    lin = (big * body[..., None] + earth * (shade * (1 - body))[..., None]) / np.maximum(alpha, 1e-6)[..., None]
    a = shrink(alpha, FINE)
    out = shrink(lin * alpha[..., None], FINE) / np.maximum(a, 1e-6)[..., None]
    return out, a


def join(name, h, w=72):
    """Where one sheet of a roll is pasted over the next: twice as thick, so darker, with the ledge of the upper sheet at one side."""
    rng = chance(name)
    H, W = h * FINE, w * FINE
    x = np.arange(W)[None, :] / FINE
    left = 13 + 0.8 * noise(rng, H, 1, 60 * FINE, 0) + 0.25 * noise(rng, H, 1, 5 * FINE, 0)
    right = w - 17 + 1.2 * noise(rng, H, 1, 70 * FINE, 0) + 0.5 * noise(rng, H, 1, 4 * FINE, 0)
    inside = smooth(left - 7, left + 5, x) * (1 - smooth(right - 0.7, right + 0.7, x))
    a, b, c, d = layer(rng, max(w, 128), h)
    wash = a.T[:, :W]
    dark = inside * (0.062 + 0.040 * np.clip(wash, 0, 2.2)) * (1 + 0.22 * noise(rng, H, W, 40 * FINE, 9 * FINE))
    ledge = np.exp(-(((x - right - 0.9) / 1.0) ** 2)) * (0.34 + 0.09 * noise(rng, H, 1, 14 * FINE, 0))
    ledge += np.where(x > right, np.exp(-np.maximum(x - right, 0) / 4.0), 0) * 0.13
    alpha = np.clip(dark + ledge, 0, 0.6)
    bright = np.exp(-(((x - right + 1.0) / 0.8) ** 2)) * 0.10
    lin = np.broadcast_to(linear([104, 74, 36]), (H, W, 3)).copy()
    glow = np.broadcast_to(bright, (H, W)) > alpha * 0.8
    lin = np.where(glow[..., None], linear([246, 236, 208]), lin)
    alpha = np.where(glow, bright * 2.4, alpha)
    A = shrink(alpha, FINE)
    return shrink(lin * alpha[..., None], FINE) / np.maximum(A, 1e-6)[..., None], A


def report(light, what):
    lum = light @ np.array([0.2126, 0.7152, 0.0722])
    lo, hi = lum.min(), lum.max()
    ink, red = luminance(INK), luminance(RED)
    print(f'{what}: luminance darkest {lo:.3f}, middle {np.median(lum):.3f}, palest {hi:.3f}; '
          f'ink {contrast(lo, ink):.2f} to {contrast(hi, ink):.2f}, red {contrast(lo, red):.2f} to {contrast(hi, red):.2f}')


def make(only=None):
    S = 640
    quiet, _ = papyrus('paper', S, S, quiet=1.0, spots=0.8)
    save('paper', quiet, quality=93)
    report(quiet, 'paper')
    if only == 'paper':
        return

    lively, _ = papyrus('paper of the frame', S, S, quiet=0.45, spots=2.0)
    frame, a = edged('frame', lively)
    save('sheet-frame', frame, a, quality=84, alpha_quality=80)
    # The same kind of edge as four single strips, for sheets that show only some of their sides. Along its length each repeats without a seam.
    for side, name in dict(t='top', b='bottom', l='left', r='right').items():
        long = 640
        shape = (BAND, long) if side in 'tb' else (long, BAND)
        body, _ = papyrus('edge ' + name, max(shape[0], 128), max(shape[1], 128), quiet=0.45, spots=2.0)
        lin, a = edged('edge ' + name, body[: shape[0], : shape[1]], sides=side)
        save('edge-' + name, lin, a, quality=84, alpha_quality=80)

    j, a = join('join', S)
    save('join', j, a, quality=60, alpha_quality=70)

    # The strip at the top of the screen: one length of papyrus, its lower edge cut, its shadow on the land.
    strip, _ = papyrus('strip', 232, 1024, quiet=0.8, spots=0.9, depth=0.02)
    lin, a = edged('strip', strip, sides='b', wear=1.15, fade=False)
    save('strip', lin, a, quality=92, alpha_quality=80)
    report(strip, 'strip')


if __name__ == '__main__':
    make(*sys.argv[1:2])
