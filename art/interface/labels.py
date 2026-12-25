# SPDX-License-Identifier: GPL-3.0-or-later
"""Labels of bone and of ebony, tied with linen string, and a pale one without hole or string for what cannot be had.

Looked at for this: the ivory label of king Den known as the MacGregor plaque (British Museum; hole in the upper corner, lower corners cut off, not one
side quite straight, surface pitted and stained, lines filled with dark paste) and the wooden label Metropolitan Museum of Art 01.4.162 (corner
rubbed round, hole close to the corner, saw marks). Bone differs from ivory: it has a grain of fine dark canals along its length. That grain is what
is made here.

Each label is a small slab seen from above and a little from the front, as the buildings on the map are: its upper face, the thickness of its lower edge,
its shadow. The face has a true height at every point (worn rim, hollows, pits, the hole), and light is reckoned from that.

Nine parts: LEFT, RIGHT, TOP and BOTTOM points stay as they are, the middle stretches.
"""
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

from common import SUN, chance, contrast, linear, luminance, noise, over, save, shrink, smooth
from pen import curve

FINE = 4
# Room around the slab, in points of the finished picture: string above, shadow below and at the right.
ROOM = dict(l=8, r=12, t=30, b=16)
BODY = 96  # height of the slab: 48 points of the page
WIDTHS = dict(narrow=176, wide=288)
LEFT = RIGHT = 60
TOP, BOTTOM = 66, 48
THICK = dict(bone=7, ebony=8, pale=4)

# Corners (clockwise from upper left) moved by so much, how round each is, how far each side bows out, and where the hole is.
SHAPES = {
    'a': dict(move=[(1, 2), (-2, 0), (0, -1), (2, 1)], round=[13, 7, 10, 20], bow=[1.2, 0.6, -1.0, 0.8], hole=(25, 23)),
    'b': dict(move=[(3, 0), (0, 3), (-4, 0), (0, -2)], round=[8, 12, 22, 6], bow=[-0.8, 1.0, 1.3, -0.6], hole=(-24, 25)),
    'c': dict(move=[(0, 3), (-3, 1), (0, 1), (3, 0)], round=[18, 6, 8, 11], bow=[1.6, -0.5, 0.7, 1.0], hole=(27, 26)),
    'd': dict(move=[(2, 1), (-1, 2), (-2, -2), (1, 0)], round=[6, 16, 7, 9], bow=[0.7, 0.9, -0.7, -0.9], hole=(-27, 24)),
}


def slab(shape, w, h, H, W, rng):
    """Distance from each point to the outline, above 0 inside. All in fine points."""
    x0, y0 = ROOM['l'], ROOM['t']
    corner = [(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h)]
    corner = [np.array(c, float) + np.array(m) for c, m in zip(corner, shape['move'])]
    line = []
    for i in range(4):
        a, b, c = corner[i - 1], corner[i], corner[(i + 1) % 4]
        r = shape['round'][i]
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        t = np.linspace(0, 1, 24)[:, None]
        p, q = b + u * r, b + v * r
        bend = (1 - t) ** 2 * p + 2 * t * (1 - t) * (b * 0.86 + (p + q) * 0.07) + t**2 * q
        line.append(bend)
        # The side to the next corner bows a little and is not smooth.
        d = corner[(i + 1) % 4]
        r2 = shape['round'][(i + 1) % 4]
        e = d - (d - b) / np.linalg.norm(d - b) * r2
        n = np.array([v[1], -v[0]])
        s = np.linspace(0, 1, 160)[1:-1]
        rough = 0.35 * noise(rng, 1, s.size, 0, 9, ('reflect', 'reflect'))[0] * np.sin(np.pi * s)
        line.append(q + (e - q) * s[:, None] + n * (shape['bow'][i] * np.sin(np.pi * s) + rough)[:, None])
    poly = np.vstack(line) * FINE
    # Inside or outside: by even and odd crossings, row by row.
    from PIL import Image, ImageDraw
    im = Image.new('L', (W, H))
    ImageDraw.Draw(im).polygon([tuple(p) for p in poly], fill=255)
    m = np.asarray(im) > 0
    return nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)


def bone(rng, H, W, pale):
    """Colour that is sent back, and height of the grain."""
    f = FINE
    r = ('reflect', 'reflect')
    # Bone that has been scraped and rubbed is nearly smooth. Its canals show as short fine dashes along the slab, close together on the side
    # where the marrow was and few on the other; where one is cut open there is a pit.
    grain = noise(rng, H, W, 0.7 * f, 26 * f)
    side = np.linspace(-1, 1, H)[:, None] * rng.choice([-1, 1]) + 0.5 * noise(rng, H, W, 12 * f, 30 * f, r)
    canal = np.clip(noise(rng, H, W, 0.24 * f, 1.5 * f) - 2.05 + 0.42 * side, 0, 1.2)
    pit = np.clip(noise(rng, H, W, 0.34 * f, 0.42 * f) - 2.75 + 0.45 * noise(rng, H, W, 6 * f, 9 * f, r), 0, 1.2)
    # Brown has come in from the edges and stands in clouds, as in the old plaques.
    cloud = 0.7 * noise(rng, H, W, 7 * f, 13 * f, r) + 0.45 * noise(rng, H, W, 2.6 * f, 4 * f, r)
    # One or two fine cracks along the bone.
    crack = np.zeros((H, W))
    x = np.arange(W)
    for _ in range(rng.integers(1, 3)):
        at = rng.uniform(0.38, 0.86) * H + 1.1 * f * noise(rng, 1, W, 0, 26 * f, r)[0] + 0.25 * f * noise(rng, 1, W, 0, 2 * f, r)[0]
        mid, long = rng.uniform(0.1, 0.9) * W, rng.uniform(0.10, 0.22) * W
        crack += np.exp(-(((np.arange(H)[:, None] - at) / (0.26 * f)) ** 2)) * np.exp(-(((x - mid) / long) ** 4))
    base = linear([222, 214, 195] if pale else [211, 199, 171])
    k = np.array([0.55, 0.86, 1.42])
    much = 0.35 if pale else 1.0
    dirt = much * (0.13 + 0.011 * grain + 0.085 * np.tanh(cloud) + 0.45 * canal + 0.60 * pit + 0.55 * crack)
    return base * np.exp(-np.maximum(dirt, 0)[..., None] * k), 0.02 * f * grain - much * f * (0.40 * canal + 0.8 * pit + 0.5 * crack)


def ebony(rng, H, W, pale):
    f = FINE
    bend = 3 * f * noise(rng, H, W, 30 * f, 80 * f)
    y = np.arange(H)[:, None] + bend
    ring = np.interp(np.mod(y, H), np.arange(H), noise(rng, H, 1, 1.6 * f, 0)[:, 0])
    grain = noise(rng, H, W, 0.45 * f, 24 * f)
    pore = np.clip(noise(rng, H, W, 0.28 * f, 2.6 * f) - 1.7, 0, 1.2)
    t = np.clip(0.26 + 0.10 * ring + 0.09 * grain + 0.10 * noise(rng, H, W, 12 * f, 30 * f), 0, 1)[..., None]
    c = linear([39, 29, 25]) * (1 - t) + linear([88, 64, 49]) * t
    return c * np.exp(-pore * 1.1)[..., None], 0.05 * f * grain - 0.5 * f * pore


def cord(way, radius, H, W, rng, fray=True):
    """Twisted linen string along a way (points of the finished picture): light, cover."""
    c = curve([(x, y, 0, 0) for x, y in way])[:, :2] * FINE
    yy, xx = np.mgrid[0:H, 0:W] + 0.5
    x0, y0 = c.min(0) - 6 * radius * FINE
    x1, y1 = c.max(0) + 6 * radius * FINE
    box = (slice(max(int(y0), 0), min(int(y1), H)), slice(max(int(x0), 0), min(int(x1), W)))
    X, Y = xx[box], yy[box]
    d, near = cKDTree(c).query(np.stack([X.ravel(), Y.ravel()], 1), workers=1)
    d, near = d.reshape(X.shape), near.reshape(X.shape)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(c, axis=0).T))]) / FINE
    go = np.gradient(c, axis=0)
    go /= np.linalg.norm(go, axis=1)[:, None] + 1e-9
    g = go[near]
    side = np.sign(g[..., 0] * (Y - c[near, 1]) - g[..., 1] * (X - c[near, 0]))
    u = np.clip(side * d / (radius * FINE), -1.4, 1.4)
    at = s[near]
    # Two strands turned round each other: a slanting ridge every half turn.
    turn = np.mod(at / (radius * 2.3) + 0.42 * u, 1)
    ridge = np.sin(np.pi * turn)
    r = 1 + 0.10 * (ridge - 0.6)
    cover = smooth(1.0, 0.72, np.abs(u) / r)
    # A cylinder with ridges, lit from the upper left.
    nx = np.where(np.abs(u) < 1, u, np.sign(u))
    across = np.stack([-g[..., 1], g[..., 0]], -1)
    slope = np.cos(np.pi * turn) * 0.75
    n = across * nx[..., None] - g * slope[..., None]
    z = np.sqrt(np.clip(1 - nx**2, 0.05, 1))
    lit = n[..., 0] * SUN[0] + n[..., 1] * SUN[1]
    lit = np.clip((0.70 * lit + 0.72 * z) / np.sqrt(1 + slope**2 * 0.6), 0, 2)
    hair = 1 + 0.10 * noise(rng, *X.shape, 0.4 * FINE, 0.4 * FINE, ('reflect', 'reflect'))
    colour = linear([206, 186, 148]) * ((0.25 + 0.95 * lit) * (0.42 + 0.58 * ridge**0.7) * hair)[..., None]
    light, a = np.zeros((H, W, 3)), np.zeros((H, W))
    light[box], a[box] = np.clip(colour, 0, 1), cover
    return light, a


def thrown(a, far, soft, dark):
    """The shadow of a thing with cover a, thrown to the lower right."""
    return dark * nd.shift(nd.gaussian_filter(a, soft * FINE, mode='constant'), (far * 0.95 * FINE, far * 0.75 * FINE), order=1, mode='constant')


def label(kind, letter, size):
    rng = chance(f'label {kind} {letter} {size}')
    shape = SHAPES[letter]
    w, h = WIDTHS[size], BODY
    W, H = (w + ROOM['l'] + ROOM['r']) * FINE, (h + ROOM['t'] + ROOM['b']) * FINE
    pale = kind == 'pale'
    thick = THICK[kind]
    far = slab(shape, w, h, H, W, rng)
    stuff, low = (ebony if kind == 'ebony' else bone)(rng, H, W, pale)

    # The upper face: the rim worn round, more in some places than in others; a very shallow hollow; the grain.
    worn = FINE * np.clip(3.4 + 1.3 * noise(rng, H, W, 14 * FINE, 14 * FINE, ('reflect', 'reflect')), 1.6, 7)
    t = np.clip(far / worn, 0, 1)
    top = 2.6 * FINE * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * (0.6 if pale else 1)
    top += 0.55 * FINE * noise(rng, H, W, 15 * FINE, 30 * FINE, ('reflect', 'reflect'))
    top += low
    face = smooth(-0.5 * FINE, 0.5 * FINE, far)

    hx = hy = None
    if not pale:
        dx, dy = shape['hole']
        hx = (ROOM['l'] + (dx if dx > 0 else w + dx)) * FINE
        hy = (ROOM['t'] + dy) * FINE
        yy, xx = np.mgrid[0:H, 0:W] + 0.5
        # Bored by hand from one side: not quite round, its rim worn by the string at the side it pulls to.
        turn = np.arctan2(yy - hy, xx - hx)
        r = 5.6 * FINE * (1 + 0.05 * np.cos(2 * turn + 1) + 0.03 * np.cos(3 * turn))
        ray = np.hypot(xx - hx, yy - hy)
        pull = 1 + 0.9 * np.clip(-np.sin(turn), 0, 1)
        top -= 2.2 * FINE * np.exp(-np.clip((ray - r) / (1.5 * FINE * pull), 0, None)) * (ray > r - FINE)
        inhole = smooth(r + 0.5 * FINE, r - 0.5 * FINE, ray)

    gy, gx = np.gradient(nd.gaussian_filter(top, 0.35 * FINE))
    n = np.stack([-gx, -gy, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    high = 0.80
    l = np.array([SUN[0] * np.sqrt(1 - high**2), SUN[1] * np.sqrt(1 - high**2), high])
    l /= np.linalg.norm(l)
    sun = np.clip(n @ l, 0, 1) / l[2]
    # Hollows see less of the sky, and dirt stays in them.
    deep = np.clip(nd.gaussian_filter(top, 2.2 * FINE) - top, 0, None) / FINE
    lit = 0.72 * sun + 0.28 * (0.45 + 0.55 * n[..., 2]) * np.exp(-0.5 * deep)
    warm = np.array([1.0, 0.985, 0.95])
    face_light = stuff * lit[..., None] * warm
    rim = np.exp(-np.clip(far, 0, None) / (2.0 * FINE))
    if kind == 'ebony':
        # Oiled wood shines where it bends away, and the rubbed rim is paler.
        face_light = face_light * (1 + 0.55 * rim)[..., None]
        half = l + np.array([0, 0, 1.0])
        half /= np.linalg.norm(half)
        face_light = face_light + (0.050 * np.clip(n @ half, 0, 1) ** 60 + 0.10 * np.clip(n @ half, 0, 1) ** 18 * rim)[..., None] * np.array([1, 0.93, 0.82])
    else:
        grime = np.clip(0.8 + 0.6 * noise(rng, H, W, 10 * FINE, 10 * FINE, ('reflect', 'reflect')), 0, 2) * np.exp(-np.clip(far, 0, None) / (5 * FINE))
        face_light = face_light * np.exp(-(0.05 if pale else 0.17) * grime[..., None] * np.array([0.6, 0.9, 1.4]))
        half = l + np.array([0, 0, 1.0])
        half /= np.linalg.norm(half)
        face_light = face_light + (0.03 * np.clip(n @ half, 0, 1) ** 40)[..., None]

    # The lower edge: the face again, moved down by the thickness, in its own shade.
    body = face.copy()
    for k in range(1, thick * FINE + 1):
        body = np.maximum(body, np.roll(face, k, 0))
    under = np.roll(far, thick * FINE, 0)
    band = 0.50 + 0.05 * noise(rng, H, W, 1.0 * FINE, 9 * FINE, ('reflect', 'reflect'))
    bottom = np.exp(-np.clip(under, 0, None) / (1.6 * FINE))
    side = stuff * (np.clip(band, 0.25, 0.8) * (1 - 0.45 * bottom))[..., None] * np.array([1.0, 0.94, 0.84])
    if kind == 'ebony':
        side = side * 0.8 + 0.004
    solid = side * (1 - face)[..., None] + face_light * face[..., None]

    if not pale:
        # In the hole: its far wall in shade, its near wall catching some light, dark below.
        wall = np.clip((yy - hy) / (6 * FINE) * 0.9 + (xx - hx) / (6 * FINE) * 0.5, 0, 1)
        pit = stuff * (0.05 + 0.30 * wall)[..., None]
        solid = solid * (1 - inhole)[..., None] + pit * inhole[..., None]

    # Shadows on the ground: one close under the slab, one thrown.
    a = body
    if pale:
        ground = 1 - (1 - thrown(a, 1.4, 1.0, 0.30)) * (1 - thrown(a, 2.6, 2.2, 0.16))
    else:
        ground = 1 - (1 - thrown(a, 1.8, 1.0, 0.45)) * (1 - thrown(a, 4.6, 2.6, 0.38))
    earth = np.broadcast_to(linear([26, 17, 10]), (H, W, 3))
    light, cover = earth, ground

    if not pale:
        lean = 1 if shape['hole'][0] > 0 else -1
        X, Y = hx / FINE, hy / FINE
        up = ROOM['t']
        # The string comes round from behind over the upper edge and meets its other half.
        meet = (X + 3.2 * lean, up - 9)
        end = (X + rng.uniform(5, 8) * lean, 3.5)
        back, ab = cord([(X + 9 * lean, up + 8), (X + 8 * lean, up - 1), (X + 5.4 * lean, up - 7), meet], 2.1, H, W, rng)
        front, af = cord([(X, Y + 1.0), (X - 0.6 * lean, Y - 9), (X + 0.4 * lean, up - 2), meet], 2.1, H, W, rng)
        tail, at = cord([(X + 1.5 * lean, up - 6), (X + 4.0 * lean, up - 12), end], 2.7, H, W, rng)
        loose = np.clip(nd.gaussian_filter(at, 0.5 * FINE) - 0.10, 0, 1)
        light, cover = over(back * 0.72, ab, light, cover)
    light, cover = over(solid, body, light, cover)
    if not pale:
        # The string darkens the slab where it lies on it, and goes down into the hole.
        fall = thrown(af, 1.7, 0.8, 0.62) * body
        light = light * (1 - fall)[..., None]
        sink = 1 - 0.75 * smooth(hy - 2.5 * FINE, hy + 2.5 * FINE, yy)
        light, cover = over(tail, at, light, cover)
        light, cover = over(front * sink[..., None], af * smooth(hy + 5.2 * FINE, hy + 3.2 * FINE, yy), light, cover)

    A = shrink(cover, FINE)
    lin = shrink(light * cover[..., None], FINE) / np.maximum(A, 1e-6)[..., None]
    save(f'label-{kind}-{letter}-{size}', lin, A, quality=84, alpha_quality=80)
    # What stands behind the words: the part of the face away from rim, hole and string.
    x0, y0 = ROOM['l'], ROOM['t']
    return lin[y0 + 24 : y0 + h - 14, x0 + 44 : x0 + w - 44] @ np.array([0.2126, 0.7152, 0.0722])


def string():
    """A length of the same string, hanging: it repeats downwards."""
    h, w = 128, 16
    rng = chance('string')
    # Whole turns in the length, so that it closes on itself.
    radius = h / 2.3 / round(h / 2.3 / 2.7)
    big = 3 * h
    light, a = cord([(8, -20), (8, h), (8, 2 * h), (8, big + 20)], radius, big * FINE, w * FINE, rng)
    save_part = slice(h * FINE, 2 * h * FINE)
    light, a = light[save_part], a[save_part]
    fall = np.roll(nd.gaussian_filter(a, 1.0 * FINE, mode=('wrap', 'constant')), int(1.8 * FINE), 1) * 0.5
    lin, cover = over(light, a, np.broadcast_to(linear([26, 17, 10]), (*a.shape, 3)), fall)
    A = shrink(cover, FINE)
    save('string', shrink(lin * cover[..., None], FINE) / np.maximum(A, 1e-6)[..., None], A, quality=80)


def make():
    lums = {}
    for kind, letters in dict(bone='abcd', ebony='abcd', pale='abc').items():
        for letter in letters:
            for size in WIDTHS:
                lums.setdefault(kind, []).append(label(kind, letter, size).ravel())
    string()
    ink, light = luminance([35, 27, 23]), luminance([240, 229, 202])
    for kind, words in (('bone', ink), ('pale', ink), ('ebony', light)):
        v = np.concatenate(lums[kind])
        print(f'label {kind}: luminance {v.min():.3f} to {v.max():.3f}, middle {np.median(v):.3f}; words {min(contrast(v.min(), words), contrast(v.max(), words)):.2f} at the worst point, {contrast(np.median(v), words):.2f} at the middle')


if __name__ == '__main__':
    make()
