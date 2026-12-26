# SPDX-License-Identifier: GPL-3.0-or-later
"""Reads the finished files, not what they were made from, and says how heavy they are and how well words can be read on them.

    python art/interface/measure.py

Contrast is that of WCAG 2.2: 4.5 to 1 is asked of words. The darkest single point of a ground is a hard judge, since no letter stands on one point.
"""
import sys

import numpy as np
from PIL import Image

from common import OUT, contrast, luminance

INK, RED, PALE = [38, 30, 25], [140, 42, 22], [240, 229, 202]
FAINT = [84, 72, 59]


def ground(name, box=None):
    im = np.asarray(Image.open(OUT / f'{name}.webp').convert('RGBA'))
    if box:
        im = im[box]
    return luminance(im[..., :3][im[..., 3] == 255].astype(float))


def say(what, lum, **inks):
    lo, hi = lum.min(), lum.max()
    worst = {k: min(contrast(lo, luminance(v)), contrast(hi, luminance(v))) for k, v in inks.items()}
    print(f'{what:18} luminance {lo:.3f} to {hi:.3f}, middle {np.median(lum):.3f};  ' + ', '.join(f'{k} at least {v:.2f}' for k, v in worst.items()))
    return min(worst.values())


def main():
    least = [
        say('paper', ground('paper'), ink=INK, red=RED),
        # The strip down to where its cut edge begins.
        say('strip', ground('strip', np.s_[:200, :]), ink=INK, red=RED),
    ]
    # Where words stand on a label: away from the rim, the hole and the string.
    face = np.s_[30 + 26 : 30 + 96 - 14, 8 + 40 : -(12 + 40)]
    for kind, inks in dict(bone=dict(ink=INK), ebony=dict(pale=PALE), pale=dict(ink=INK, faint=FAINT)).items():
        files = sorted(p.stem for p in OUT.glob(f'label-{kind}-*.webp'))
        least.append(say(f'{kind} ({len(files)})', np.concatenate([ground(f, face) for f in files]), **inks))
    pictures = sum(p.stat().st_size for p in OUT.glob('*.webp'))
    letters = sum(p.stat().st_size for p in OUT.glob('*.woff2'))
    print(f'pictures {len(list(OUT.glob("*.webp")))} files, {pictures} bytes; letters {letters} bytes')
    if min(least) < 4.5 or pictures > 500_000 or letters > 220_000:
        sys.exit('Too dark, too pale or too heavy.')


if __name__ == '__main__':
    main()
