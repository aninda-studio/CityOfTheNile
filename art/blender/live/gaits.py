# SPDX-License-Identifier: GPL-3.0-or-later
"""How feet fall: when each comes to the ground, how long it stays, and the way it takes through the air.

Times are shares of one stride, the ground covered between two falls of the same foot. The orders are those
of M. Hildebrand's studies of walking beasts ("The quadrupedal gaits of vertebrates", BioScience 39, 1989):
most beasts walk left hind, left fore, right hind, right fore; trot with crossed pairs; gallop with a leap.
Cows at a free walk: 64 parts in a hundred of the stride on the hind foot, 67 on the fore foot, a stride of 1.2 to 1.4 m at 1 m/s
(kinematics of sound dairy cows, PLOS ONE 16, 2021, e0253479, and Journal of Dairy Science 88 and 89).
"""
import math


# When each foot comes down: right and left hind, right and left fore; then the share of the stride it stays.
WALK = dict(hindL=0.0, foreL=0.23, hindR=0.5, foreR=0.73, hind=0.64, fore=0.67)
AMBLE = dict(hindL=0.0, foreL=0.10, hindR=0.5, foreR=0.60, hind=0.62, fore=0.62)      # both of a side almost together: camels, long-legged dogs
TROT = dict(hindL=0.0, foreR=0.0, hindR=0.5, foreL=0.5, hind=0.42, fore=0.44)
CANTER = dict(hindR=0.0, hindL=0.26, foreR=0.28, foreL=0.52, hind=0.36, fore=0.36)      # three beats and a leap
GALLOP = dict(hindR=0.0, hindL=0.11, foreR=0.36, foreL=0.49, hind=0.31, fore=0.31)      # four beats, crossed: horses, asses, cattle
ROTARY = dict(hindR=0.0, hindL=0.10, foreL=0.40, foreR=0.51, hind=0.24, fore=0.25)      # four beats in a ring: dogs, cats, gazelles
BOUND = dict(hindR=0.0, hindL=0.03, foreR=0.45, foreL=0.49, hind=0.28, fore=0.26)       # both hind feet together: hares, mongooses at speed


def even(gait, moments):
    """The gait with every fall and rise of a foot on one of the moments that are drawn, so that no foot slips between two of them."""
    snap = lambda v: round(v * moments) / moments
    return {k: snap(v) if k not in ('hind', 'fore') else max(2 / moments, snap(v)) for k, v in gait.items()}


def wave(t, late=0.0, beats=1):
    """A swing between -1 and 1, highest at `late`."""
    return math.cos(math.tau * beats * (t - late))


def bump(t, at, wide):
    """0, but rising to 1 at `at` and gone again `wide` before and after: a flick, a swallow. Goes round with t."""
    d = abs((t - at + 0.5) % 1 - 0.5)
    return 0.5 + 0.5 * math.cos(math.pi * d / wide) if d < wide else 0.0


def ease(t, start=0.0, end=1.0):
    """From 0 at `start` to 1 at `end`, gently off and gently home."""
    x = min(1.0, max(0.0, (t - start) / (end - start)))
    return x * x * (3 - 2 * x)


def step(t, falls, stay, stride, lift=0.1, peak=0.42, roll=0.12):
    """Where a foot is at the point t of the stride, seen from the body that moves on above it.

    falls, stay  when it comes down and for what share of the stride it stands
    lift         how high it is carried; peak: at what share of its way through the air
    roll         for what share of its stay the heel is already up and the foot turns over its tip

    Gives (forward, up, tip, air): how far before its middle place and how high the tip of the foot is, how far the foot is tipped over its
    front, 0 to 1 (below nought: toe up, just before it comes down), and how far it is through the air, 0 to 1, or None while it stands.
    """
    s = (t - falls) % 1.0
    half = stride * stay / 2
    if s < stay:
        up = ease(s / stay, 1 - roll, 1.0) if roll else 0.0
        return half - stride * s, 0.0, 0.75 * up, None
    u = (s - stay) / (1 - stay)
    # through the air: leaves and arrives at the pace of the ground under it, so that nothing jerks
    slope = -stride * (1 - stay)
    h00, h10, h01, h11 = 2 * u**3 - 3 * u**2 + 1, u**3 - 2 * u**2 + u, -2 * u**3 + 3 * u**2, u**3 - u**2
    x = h00 * -half + h10 * slope + h01 * half + h11 * slope
    v = u ** (math.log(0.5) / math.log(peak))
    tip = 0.75 * (1 - ease(u, 0.0, 0.25)) + 1.0 * math.sin(math.pi * min(1, u / 0.62)) * 0.9 if u < 0.62 else -0.18 * math.sin(math.pi * (u - 0.62) / 0.38)
    return x, lift * math.sin(math.pi * v) ** 1.3, tip, u


def crawl(points, t, length, waves=1.6, swing=0.09):
    """A snake: every part of the body follows the track of the head, so nothing slips sideways. `points`: places along the
    resting body (x, from the head back); gives for each (y, the way it points, radians), for a wave that runs back as the snake goes on."""
    out = []
    for x in points:
        a = math.tau * (waves * x / length + t)
        out.append((swing * length * math.sin(a), math.atan(swing * math.tau * waves * math.cos(a))))
    return out


def wingbeat(t, down=0.52):
    """The flight of a wing, -1 (lowest) to 1 (highest); the beat down takes `down` of the time. Gives (height, folding 0 to 1): on the way
    up the hand of the wing is drawn in, so that it does not push the bird down again."""
    if t % 1 < down:
        u = (t % 1) / down
        return math.cos(math.pi * u), 0.0
    u = (t % 1 - down) / (1 - down)
    return -math.cos(math.pi * u), math.sin(math.pi * u) ** 1.5


__all__ = [n for n in dir() if not n.startswith('_') and n != 'math']
