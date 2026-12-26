# SPDX-License-Identifier: GPL-3.0-or-later
"""What the makers of the paper, the pen and the labels share: chance that repeats, noise that tiles, light, and saving.

All pictures are made at two picture points to one point of the page. Light is the light of the map (art/README.md): the sun stands in the
west-south-west, so it comes from the left and a little from below, and shadows fall to the right and a little up the screen.
"""
import hashlib
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import fft
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'ui'
# Towards the sun, in the picture's own axes (x to the right, y down).
SUN = np.array([-0.924, 0.383])


def chance(name):
    """The same name gives the same numbers, on every machine and in every order of making."""
    return np.random.Generator(np.random.PCG64(int.from_bytes(hashlib.sha256(name.encode()).digest()[:8], 'big')))


def noise(rng, h, w, sy, sx):
    """Soft noise, mean 0 and spread 1, that wraps round at the borders; sy and sx say how long its grains are down and across."""
    down = np.exp(-2 * (np.pi * sy * np.fft.fftfreq(h)) ** 2)[:, None]
    across = np.exp(-2 * (np.pi * sx * np.fft.rfftfreq(w)) ** 2)[None, :]
    a = fft.irfft2(fft.rfft2(rng.standard_normal((h, w))) * (down * across), s=(h, w))
    a -= a.mean()
    return a / a.std()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def thrown(a, soft, length, fine):
    """The shadow of a thing with cover a: softened, and moved away from the sun by so many points of the finished picture."""
    return nd.shift(nd.gaussian_filter(a, soft * fine, mode='nearest'), (-SUN[1] * length * fine, -SUN[0] * length * fine), order=1, mode='nearest')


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
