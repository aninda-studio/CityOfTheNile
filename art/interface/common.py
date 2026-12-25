# SPDX-License-Identifier: GPL-3.0-or-later
"""What the makers of the paper, the pen and the labels share: chance that repeats, noise that tiles, light, and saving.

All pictures are made at two picture points to one point of the page. Light comes from the upper left, as on the map.
"""
import hashlib
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'ui'
# Towards the light, in the picture's own axes (x to the right, y down), and how steeply it falls.
SUN = np.array([-0.62, -0.78])


def chance(name):
    """The same name gives the same numbers, on every machine and in every order of making."""
    return np.random.Generator(np.random.PCG64(int.from_bytes(hashlib.sha256(name.encode()).digest()[:8], 'big')))


def noise(rng, h, w, sy, sx, wrap=('wrap', 'wrap')):
    """Soft noise, mean 0 and spread 1; sy and sx say how long its grains are down and across."""
    a = rng.standard_normal((h, w))
    a = nd.gaussian_filter1d(a, sy, axis=0, mode=wrap[0], truncate=3) if sy else a
    a = nd.gaussian_filter1d(a, sx, axis=1, mode=wrap[1], truncate=3) if sx else a
    a -= a.mean()
    return a / a.std()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shrink(a, n):
    """Averages n by n points into one."""
    h, w = a.shape[0] // n, a.shape[1] // n
    return a[: h * n, : w * n].reshape(h, n, w, n, *a.shape[2:]).mean(axis=(1, 3))


def linear(srgb):
    c = np.asarray(srgb, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def screen(lin):
    lin = np.clip(lin, 0, 1)
    return 255 * np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)


def luminance(srgb):
    return linear(srgb) @ np.array([0.2126, 0.7152, 0.0722])


def contrast(a, b):
    a, b = np.maximum(a, b), np.minimum(a, b)
    return (a + 0.05) / (b + 0.05)


def over(rgb, alpha, under_rgb, under_alpha):
    """One layer of light (linear) laid over another; both with their cover."""
    a = alpha + under_alpha * (1 - alpha)
    c = (rgb * alpha[..., None] + under_rgb * (under_alpha * (1 - alpha))[..., None]) / np.maximum(a, 1e-6)[..., None]
    return c, a


def save(name, lin, alpha=None, quality=82, alpha_quality=90):
    """Writes public/ui/<name>.webp from linear light. Colour under nothing is spread from its neighbours, so that no dark hem shows."""
    OUT.mkdir(parents=True, exist_ok=True)
    rgb = np.rint(screen(lin)).astype(np.uint8)
    path = OUT / f'{name}.webp'
    if alpha is None:
        Image.fromarray(rgb).save(path, 'WEBP', quality=quality, method=6, use_sharp_yuv=True)
    else:
        a = np.rint(np.clip(alpha, 0, 1) * 255).astype(np.uint8)
        near = nd.distance_transform_edt(a < 3, return_distances=False, return_indices=True)
        rgb = rgb[near[0], near[1]]
        Image.fromarray(np.dstack([rgb, a])).save(path, 'WEBP', quality=quality, alpha_quality=alpha_quality, method=6, use_sharp_yuv=True)
    return path
