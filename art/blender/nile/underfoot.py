# SPDX-License-Identifier: GPL-3.0-or-later
"""The light that falls on those who stand on something low: a mat, a paved floor, a step.

The sheet with the shadows of a picture says how dark the ground is, and the living ask it how much of the sun they get.
But under a mat the ground is always dark, also where the mat lies in the sun, and whoever knelt on one looked as if she
knelt behind a wall. So the ground under all that is low is given the light that falls on top of it. That is worked out
from the picture itself: the front sheet tells how high everything stands that is seen, and from each place on something
low one looks towards the sun, whether anything stands higher than the line."""
import numpy as np

LIFT = 0.78                         # so far up the picture a thing stands for each tile of its height
LOW = 0.3                           # higher up nobody asks for the light of the ground (`pack.ts`)
SUN = (-0.837, 0.547, 1.033)        # to the right, down the map, and up: where the sun stands
SHADED = 188                        # what the sheets hold where only the sky lights the ground
ROUGH = 0.08                        # what stands no higher over a floor than that throws no shadow worth the name
STEPS = 2.2                         # nor what is no higher than so many steps in which the sheet counts heights


def _tops(south, small):
    """Which points of the picture belong to something that lies flat, and not to the face of a wall: from one row
    to the next a floor comes nearer by a row, a wall by nothing."""
    ok = np.isfinite(south)
    rows = np.arange(south.shape[0], dtype=float)[:, None]
    known = np.where(ok, south * small, 0)

    def window(values):
        total = np.cumsum(np.pad(values, ((4, 3), (0, 0))), axis=0)
        return total[7:] - total[:-7]

    n, r = window(ok * 1.0), window(ok * rows)
    s, rr, rs = window(known), window(ok * rows * rows), window(known * rows)
    spread = n * rr - r * r
    return ok & (n >= 4) & (np.where(spread > 0, n * rs - r * s, 0) > 0.55 * spread)


def _less(mask):
    """A mask without the points of its rim."""
    m = np.pad(mask, 1)
    return m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]


def _more(mask):
    """A mask and the points all round it."""
    return ~_less(~mask)


def _share(values, mask):
    """For each point of a mask, the mean of its value and of those beside it that belong to the mask too."""
    v, m = np.pad(values * mask, 1), np.pad(mask * 1.0, 1)
    total = sum(np.roll(np.roll(v, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1))
    count = sum(np.roll(np.roll(m, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1))
    return (total / np.maximum(count, 1))[1:-1, 1:-1]


def lit(shade, front, body, small, h, top):
    """The shadow sheet of one state, put right under all that is low. Three pictures of one size, as arrays of bytes:
    `shade`, how dark the ground is; `front`, how far south each point stands (0: nothing is seen there); `body`, how
    much of the point is covered. `small`: points a tile; `h`: tiles of the plot from north to south; `top`: the first
    row of the pictures, in tiles from the plot's northern edge."""
    height, width = shade.shape
    at = (np.arange(height) + 0.5) / small + top
    south = np.where((front > 0) & (body > 150), front.astype(float) * (h + 2) / 255 - 1, np.nan)
    up = np.maximum(0, (south - at[:, None]) / LIFT)            # how high what is seen there stands
    # Where on the ground there is something low, and how high it is there.
    tops = np.where(_tops(south, small), up, np.nan)
    low, over = np.zeros(shade.shape, bool), np.zeros(shade.shape)
    for step in range(int(LOW * LIFT * small) + 1):
        here = step / small / LIFT
        seen = np.full(shade.shape, np.nan)
        seen[step:] = tops[:height - step]
        new = (np.abs(seen - here) <= 0.02 + 0.5 / small / LIFT) & ~low
        low, over = low | new, np.where(new, here, over)
    # Only where the picture hides the ground: nothing that is seen of the shadows changes. Small gaps are closed, and
    # what is too narrow to stand on is left out.
    inside = _less(_less(_more(low)) & (body > 150))
    inside &= _more(_less(inside))
    if not inside.any():
        return shade
    # The heights of all that is seen, laid out on the ground; a row between two that nobody sees is filled in.
    ground = np.zeros(shade.shape)
    i, j = np.nonzero(np.isfinite(south))
    row = np.round((south[i, j] - top) * small - 0.5).astype(int)
    fits = (row >= 0) & (row < height)
    np.maximum.at(ground, (row[fits], j[fits]), up[i, j][fits])
    between = np.minimum(np.pad(ground, ((1, 0), (0, 0)))[:-1], np.pad(ground, ((0, 1), (0, 0)))[1:])
    ground = np.maximum(ground, between)
    # From each place on something low towards the sun.
    i, j = np.nonzero(low)
    line, dark = over[i, j] + max(ROUGH, STEPS * (h + 2) / 255 / LIFT), np.zeros(len(i), bool)
    for step in range(1, int(ground.max() / SUN[2] * small) + 2):
        y, x = np.round(i + SUN[1] * step).astype(int), np.round(j + SUN[0] * step).astype(int)
        there = (y >= 0) & (y < height) & (x >= 0) & (x < width)
        stands = np.zeros(len(i))
        stands[there] = ground[y[there], x[there]]
        dark |= stands > line + step / small * SUN[2]
    shaded = np.zeros(shade.shape)
    shaded[i, j] = dark
    return np.where(inside, np.where(_share(shaded, low) > 0.5, SHADED, 0), shade).astype(np.uint8)
