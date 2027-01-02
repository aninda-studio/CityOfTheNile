# SPDX-License-Identifier: GPL-3.0-or-later
"""The ground: seamless pictures of sand, earth, crops, reeds and rock for the land layer of the map.

    python ground.py list                       the pictures there are
    python ground.py look  NAME [NAME ...]      a trial: each picture laid three by three, to look for seams
    python ground.py bake  NAME [NAME ...]      finished pictures into public/art/land
    python ground.py ripples                    the waves of the water (no photograph: worked out as slopes)

Each picture shows 4 by 4 tiles of ground (about 18 by 18 metres) under the kit's own sun, seen at the
game's own angle: the ground from straight above, plants leaning up the screen. Everything in it repeats
after 4 tiles in both directions, so copies laid side by side join without a seam. The relief is real
(clods, cracks, pebbles, ears of grain are modelled and throw their own shadows); large differences of tone
are taken out again at the end, because the game adds its own over the whole map and a repeated blot
would show.

Next to its colours every picture has a height map, which the game uses to let one kind of ground give
way to another along pebbles, tufts and cracks, and to let water stand in the furrows first.

NILE_THREADS=2 keeps Blender from taking the whole processor, and NILE_LIMIT=40 stops a picture after so
many seconds with the light paths it has by then. NILE_OUT names the folder for trials
(default: art/blender/out, which is not kept in the repository).
"""
import json
import math
import os
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

from nile import stage  # noqa: E402

OUT = os.environ.get('NILE_OUT', os.path.join(HERE, 'out'))
FINISHED = os.path.join(HERE, '..', '..', 'public', 'art', 'land')

SPAN = 4                 # tiles after which everything repeats
PPT = 128                # picture pixels a tile
SIZE = SPAN * PPT
FINE = 1024              # samples across the span for relief and colour worked out here
ROOM = 1.0               # ground modelled beyond each edge of the picture, for tall things and shadows

GROUNDS = {}


def ground(name, samples=16, smooth=0.6, top=0.1, contrast=1.0, tone=None):
    """Registers a ground. `samples`: light paths a pixel; the picture is rendered at twice its
    size and halved, so each finished pixel gets four times as many.
    `smooth`: how much of the large differences of tone is taken out, 0 to 1. `top`: the height in tiles
    that the height map shows as white. `contrast`: pulls tones apart or together at the end. `tone`: the
    mean colour the finished picture is brought to, so that all grounds agree with each other whatever
    the kit's light is."""
    def keep(fn):
        GROUNDS[name] = dict(fn=fn, samples=samples, smooth=smooth, top=top, contrast=contrast, tone=tone)
        return fn
    return keep


# ---------------------------------------------------------------- numbers that repeat

def dice(seed):
    return np.random.default_rng(seed)


def _spectrum(seed, shape):
    """White noise in frequency space, and the frequencies (in cycles a tile)."""
    white = np.fft.fft2(dice(seed).standard_normal((FINE, FINE)))
    f = np.fft.fftfreq(FINE, 1 / FINE) / SPAN
    fx, fy = np.meshgrid(f, f)
    return white * shape(fx, fy)


def _even(a):
    a = a - a.mean()
    return a / (a.std() + 1e-9)


def noise(seed, wave, rough=1.6, finest=0.03):
    """Natural unevenness, mean 0 and deviation 1. `wave`: the largest swell in tiles; `rough`: how fast
    smaller swells die away (1 is stony, 2.5 is smooth); `finest`: the smallest swell in tiles."""
    def shape(fx, fy):
        f = np.hypot(fx, fy) + 1e-9
        return np.where((f >= 0.9 / wave) & (f <= 1 / finest), f ** -rough, 0)
    return _even(np.fft.ifft2(_spectrum(seed, shape)).real)


def waves(seed, wave, heading, spread=0.22, waver=0.16):
    """Parallel waves with forks and gaps, as wind makes them in sand. `wave`: from crest to crest in tiles;
    `heading`: the direction in which they follow each other, degrees from east, southward."""
    a = math.radians(heading)

    def shape(fx, fy):
        f = np.hypot(fx, fy) + 1e-9
        turn = np.arctan2(fy, fx) - a
        turn = (turn + np.pi / 2) % np.pi - np.pi / 2
        return np.exp(-(((f * wave) - 1) / spread) ** 2) * np.exp(-(turn / waver) ** 2)
    return _even(np.fft.ifft2(_spectrum(seed, shape)).real)


def grid():
    """x and y (tiles) of every fine sample."""
    a = (np.arange(FINE) + 0.5) * SPAN / FINE
    return np.meshgrid(a, a)


def cells(seed, across, jitter=0.85, bend=0.0, stretch=1.0):
    """Cells round scattered points: distance to the nearest point and to the border between the two
    nearest, both in tiles, and a chance number for each cell. `across`: cells along the span."""
    d = dice(seed)
    rows = max(1, int(round(across / stretch)))
    px = (np.arange(across)[None, :] + 0.5 + (d.random((rows, across)) - 0.5) * jitter) * SPAN / across
    py = (np.arange(rows)[:, None] + 0.5 + (d.random((rows, across)) - 0.5) * jitter) * SPAN / rows
    mark = d.random((rows, across))
    x, y = grid()
    if bend:
        x = x + noise(seed + 501, 1.0, 1.8) * bend
        y = y + noise(seed + 502, 1.0, 1.8) * bend
    cx, cy = np.floor(x / SPAN * across).astype(int), np.floor(y / SPAN * rows).astype(int)
    near, second = np.full(x.shape, 9.0), np.full(x.shape, 9.0)
    n1 = [np.zeros_like(x), np.zeros_like(x), np.zeros_like(x)]
    n2 = [np.zeros_like(x), np.zeros_like(x)]
    for j in range(-2, 3):
        for i in range(-2, 3):
            gx, gy = cx + i, cy + j
            wx, wy = gx % across, gy % rows
            qx = px[wy, wx] + (gx - wx) * SPAN / across
            qy = py[wy, wx] + (gy - wy) * SPAN / rows
            dist = np.hypot(x - qx, y - qy)
            first = dist < near
            other = ~first & (dist < second)
            second = np.where(first, near, np.where(other, dist, second))
            for k, v in enumerate((qx, qy)):
                n2[k] = np.where(first, n1[k], np.where(other, v, n2[k]))
                n1[k] = np.where(first, v, n1[k])
            n1[2] = np.where(first, mark[wy, wx], n1[2])
            near = np.where(first, dist, near)
    # The border between two cells is the line half-way between their points.
    mx, my = (n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2
    nx, ny = n2[0] - n1[0], n2[1] - n1[1]
    edge = ((mx - x) * nx + (my - y) * ny) / (np.hypot(nx, ny) + 1e-9)
    return near, np.maximum(edge, 0), n1[2]


def step(lo, hi, a):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, radius):
    """Smooths a repeating field; `radius` in tiles."""
    f = np.fft.fftfreq(FINE, 1 / FINE) / SPAN
    fx, fy = np.meshgrid(f, f)
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * radius) ** 2 * (fx ** 2 + fy ** 2))).real


def pick(field, x, y):
    """The value of a fine field at points given in tiles."""
    i = (np.floor(np.asarray(x) / SPAN * FINE).astype(int)) % FINE
    j = (np.floor(np.asarray(y) / SPAN * FINE).astype(int)) % FINE
    return field[j, i]


def spots(seed, count, apart=0.0):
    """Scattered points over the span, none closer than `apart` tiles to another."""
    d = dice(seed)
    if apart <= 0:
        return d.random((count, 2)) * SPAN
    size = max(apart / math.sqrt(2), 1e-3)
    n = max(1, int(SPAN / size))
    size = SPAN / n
    seen = {}
    out = []
    for p in d.random((count * 12, 2)) * SPAN:
        gx, gy = int(p[0] / size) % n, int(p[1] / size) % n
        ok = True
        for j in range(-2, 3):
            for i in range(-2, 3):
                q = seen.get(((gx + i) % n, (gy + j) % n))
                if q is None:
                    continue
                dx = (p[0] - q[0] + SPAN / 2) % SPAN - SPAN / 2
                dy = (p[1] - q[1] + SPAN / 2) % SPAN - SPAN / 2
                if dx * dx + dy * dy < apart * apart:
                    ok = False
                    break
            if not ok:
                break
        if ok:
            seen[(gx, gy)] = p
            out.append(p)
            if len(out) == count:
                break
    return np.array(out)


# ---------------------------------------------------------------- colour

def rgb(hexa):
    """A colour as seen (#rrggbb) in linear light."""
    h = hexa.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    """Mixes colours (or pictures of colour) by a field t, 0 to 1."""
    t = np.clip(np.asarray(t, dtype=float), 0, 1)[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def tones(field, *stops):
    """Colours along a scale: stops are (value, '#rrggbb') in rising order."""
    out = np.zeros((*field.shape, 3)) + rgb(stops[0][1])
    for (lo, _), (hi, col) in zip(stops, stops[1:]):
        out = mix(out, rgb(col), (field - lo) / (hi - lo))
    return out


# ---------------------------------------------------------------- things to photograph

def _mesh(name, verts, faces, mats=(), tint=None, uv=None, smooth=False):
    """A mesh from arrays. All faces have the same number of corners."""
    me = bpy.data.meshes.new(name)
    verts = np.asarray(verts, dtype=np.float32)
    faces = np.asarray(faces, dtype=np.int32)
    n, k = faces.shape
    me.vertices.add(len(verts))
    me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(n * k)
    me.loops.foreach_set('vertex_index', faces.ravel())
    me.polygons.add(n)
    me.polygons.foreach_set('loop_start', np.arange(0, n * k, k, dtype=np.int32))
    if smooth:
        me.polygons.foreach_set('use_smooth', np.ones(n, dtype=bool))
    for m in mats:
        me.materials.append(m)
    if tint is not None:
        a = me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.c_[np.asarray(tint, dtype=np.float32), np.ones(len(verts), np.float32)].ravel())
    if uv is not None:
        layer = me.uv_layers.new(name='uv')
        layer.data.foreach_set('uv', np.asarray(uv, dtype=np.float32)[faces.ravel()].ravel())
    me.update()
    me.validate()
    return me


def _place(me, at=(0, 0, 0)):
    o = bpy.data.objects.new(me.name, me)
    o.location = at
    bpy.context.collection.objects.link(o)
    return o


def _nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return m, nt, out


def picture(name, data):
    """A fine field of colour (rows run south) as a Blender image that repeats."""
    im = bpy.data.images.new(name, FINE, FINE, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    px = np.ones((FINE, FINE, 4), dtype=np.float32)
    px[..., :3] = data[::-1]
    im.pixels.foreach_set(px.ravel())
    im.update()
    return im


def earth(colour, rough=0.95, shine=0.2):
    """A surface with the given picture of colour. `rough` may be a fine field."""
    m, nt, out = _nodes('earth')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = picture('colour', np.clip(colour, 0, 1))
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Specular IOR Level'].default_value = shine
    nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
    if np.isscalar(rough):
        b.inputs['Roughness'].default_value = rough
    else:
        t2 = nt.nodes.new('ShaderNodeTexImage')
        t2.image = picture('rough', np.repeat(np.clip(rough, 0, 1)[..., None], 3, axis=2))
        nt.links.new(t2.outputs['Color'], b.inputs['Roughness'])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def living(name='living', through=0.25, rough=0.7, shine=0.25):
    """Leaves, stalks, stones: colour from the mesh's own tint times the object's colour; `through`: the
    share of light that shines through."""
    m, nt, out = _nodes(name)
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'tint'
    info = nt.nodes.new('ShaderNodeObjectInfo')
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
    mul.inputs[0].default_value = 1
    nt.links.new(at.outputs['Color'], mul.inputs[6])
    nt.links.new(info.outputs['Color'], mul.inputs[7])
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = shine
    nt.links.new(mul.outputs[2], b.inputs['Base Color'])
    last = b.outputs[0]
    if through:
        tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
        nt.links.new(mul.outputs[2], tr.inputs['Color'])
        mx = nt.nodes.new('ShaderNodeMixShader')
        mx.inputs[0].default_value = through
        nt.links.new(b.outputs[0], mx.inputs[1])
        nt.links.new(tr.outputs[0], mx.inputs[2])
        last = mx.outputs[0]
    nt.links.new(last, out.inputs[0])
    return m


def bed(height, colour, rough=0.95, shine=0.2, fine=110):
    """The bare ground: relief (tiles) and colour, both fine fields. It reaches beyond the picture's edges."""
    lo, hi = -ROOM, SPAN + ROOM
    n = int(round((hi - lo) * fine)) + 1
    a = np.linspace(lo, hi, n)
    x, y = np.meshgrid(a, a)
    z = _smooth_pick(height, x, y)
    verts = np.stack([x, -y, z], axis=-1).reshape(-1, 3)
    i = np.arange(n * n).reshape(n, n)
    faces = np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], axis=-1).reshape(-1, 4)
    uv = np.stack([x / SPAN, 1 - y / SPAN], axis=-1).reshape(-1, 2)
    me = _mesh('bed', verts, faces, [earth(colour, rough, shine)], uv=uv, smooth=True)
    now['bed'] = height
    return _place(me)


def _smooth_pick(field, x, y):
    """Reads a repeating field between its samples."""
    u, v = x / SPAN * FINE - 0.5, y / SPAN * FINE - 0.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    s, t = u - i, v - j
    f = lambda a, b: field[b % FINE, a % FINE]
    return (f(i, j) * (1 - s) + f(i + 1, j) * s) * (1 - t) + (f(i, j + 1) * (1 - s) + f(i + 1, j + 1) * s) * t


now = {}


def scatter(meshes, points, seed, size=(0.8, 1.2), tall=0.3, colours=None, turn=True, sink=0.0, side=0.12, squash=None):
    """Sets copies of the given meshes on the bed at the given points, and again round the edges so that the
    picture repeats. `tall`: the height of the tallest, so that enough are set south of the picture. `turn`:
    True for any direction, or a function of x and y that gives the angle.
    `colours`: a function (chance generator, n) giving n colours that tint the copies."""
    d = dice(seed)
    n = len(points)
    which = d.integers(0, len(meshes), n)
    scale = d.uniform(size[0], size[1], n)
    if callable(turn):
        angle = turn(points[:, 0], points[:, 1])
    else:
        angle = d.uniform(0, 2 * math.pi, n) if turn else np.zeros(n)
    tint = colours(d, n) if colours else np.ones((n, 3))
    z = pick(now['bed'], points[:, 0], points[:, 1]) - sink
    if squash:
        flat = d.uniform(squash[0], squash[1], n)
    coll = bpy.context.collection
    for sx in (-SPAN, 0, SPAN):
        for sy in (-SPAN, 0, SPAN):
            x, y = points[:, 0] + sx, points[:, 1] + sy
            seen = (x > -side - tall) & (x < SPAN + side + 0.1) & (y > -side - 0.1) & (y < SPAN + tall * 1.1 + side)
            for k in np.nonzero(seen)[0]:
                o = bpy.data.objects.new('one', meshes[which[k]])
                o.location = (x[k], -y[k], z[k])
                o.rotation_euler = (0, 0, angle[k])
                o.scale = (scale[k], scale[k], scale[k] * (flat[k] if squash else 1))
                o.color = (*tint[k], 1)
                coll.objects.link(o)


def tinted(light=0.12, warm=0.05):
    """Copies that differ a little in brightness and warmth."""
    def make(d, n):
        b = 1 + d.normal(0, light, n)
        w = d.normal(0, warm, n)
        return np.clip(np.stack([b * (1 + w), b, b * (1 - w)], axis=-1), 0.2, 2)
    return make


# ---------------------------------------------------------------- taking the picture

def _shoot(samples, height_top=None):
    """Renders the span with a rim, cuts the rim off, and gives the picture as numbers 0 to 1 (as seen)."""
    s = bpy.context.scene
    rim = 0.125
    if 'cam' not in now:
        stage.frame(-rim, -rim, SPAN + rim, SPAN + rim, PPT * 2)
        now['cam'] = True
    s.cycles.samples = samples
    # On a busy computer the picture is taken with fewer light paths rather than not at all.
    s.cycles.time_limit = float(os.environ.get('NILE_LIMIT', '0'))
    s.cycles.use_denoising = False
    s.render.film_transparent = False
    s.render.image_settings.color_mode = 'RGB'
    s.render.image_settings.color_depth = '16'
    path = os.path.join(tempfile.gettempdir(), f'ground-{os.getpid()}.png')
    s.render.filepath = path
    layer = bpy.context.view_layer
    layer.material_override = _height_paint(height_top) if height_top else None
    s.view_settings.view_transform = 'Raw' if height_top else 'Standard'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    px = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    os.remove(path)
    a = px.reshape(h, w, 4)[::-1, :, :3].astype(float)
    r = int(round(rim * PPT * 2))
    return a[r:h - r, r:w - r]


def _height_paint(top):
    """A material that shows height above the bed's level as light, 0 at `-top/3` and 1 at `top`."""
    m, nt, out = _nodes('height')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ran = nt.nodes.new('ShaderNodeMapRange')
    ran.inputs['From Min'].default_value = -top / 3
    ran.inputs['From Max'].default_value = top
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ran.inputs['Value'])
    nt.links.new(ran.outputs['Result'], em.inputs['Strength'])
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def _linear(a):
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def _seen(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def _halve(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4


def _level(a, share, beyond=1.1):
    """Takes out `share` of the differences of tone wider than about `beyond` tiles."""
    n = a.shape[0]
    f = np.fft.fftfreq(n, 1 / n) / SPAN
    fx, fy = np.meshgrid(f, f)
    keep = np.exp(-2 * (np.pi * beyond / 4) ** 2 * (fx ** 2 + fy ** 2))
    out = np.empty_like(a)
    for c in range(a.shape[2]):
        wide = np.fft.ifft2(np.fft.fft2(a[..., c]) * keep).real
        out[..., c] = a[..., c] * (1 + share * (wide.mean() / np.maximum(wide, 1e-4) - 1))
    return out


def make(name, quick=False):
    """Builds and photographs one ground. Gives its colours (as seen) and its height map, 0 to 1."""
    g = GROUNDS[name]
    now.clear()
    stage.fresh()
    t = time.time()
    g['fn']()
    built = time.time() - t
    colour = _halve(_linear(_shoot(6 if quick else g['samples'])))
    height = _halve(_shoot(4, g['top']))[..., 0]
    colour = _level(colour, g['smooth'])
    if g['contrast'] != 1:
        mean = colour.mean(axis=(0, 1))
        colour = np.clip(mean + (colour - mean) * g['contrast'], 0, 1)
    before = colour.mean(axis=(0, 1))
    if g['tone']:
        # The brightest straws and stones may not burn out, so the gain is eased towards white.
        gain = np.clip(rgb(g['tone']) / np.maximum(before, 1e-4), 0.5, 2.2)
        colour = colour * gain / (1 + np.maximum(colour * gain - 0.75, 0) * 0.5)
    print(f'{name}: built in {built:.1f} s, whole {time.time() - t:.1f} s, tone {hexa(before)} to', hexa(colour.mean(axis=(0, 1))),
          f'height {height.min():.2f} to {height.max():.2f}, mean {height.mean():.2f}, seam {seam(colour):.2f}', flush=True)
    return _seen(colour), height


def hexa(linear):
    return '#' + ''.join(f'{int(round(v * 255)):02x}' for v in _seen(np.asarray(linear)))


def seam(a):
    """How much more neighbours differ across the picture's edges than elsewhere (1: no seam at all)."""
    g = a.mean(axis=2)
    inside = (np.abs(np.diff(g, axis=0)).mean() + np.abs(np.diff(g, axis=1)).mean()) / 2
    across = (np.abs(g[0] - g[-1]).mean() + np.abs(g[:, 0] - g[:, -1]).mean()) / 2
    return across / (inside + 1e-9)


def save(name, colour, height, folder, quality=80):
    """The finished picture: colours above, the height map at half size below."""
    os.makedirs(folder, exist_ok=True)
    small = _halve(height[..., None])[..., 0]
    both = np.zeros((SIZE + SIZE // 2, SIZE, 3))
    both[:SIZE] = colour
    both[SIZE:] = height.mean()
    both[SIZE:, :SIZE // 2] = small[..., None]
    path = os.path.join(folder, name + '.webp')
    Image.fromarray((np.clip(both, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=quality, method=6)
    return os.path.getsize(path)


# ---------------------------------------------------------------- stones

def stones(seed, looks=6, rough=0.22, flat=0.62, detail=2):
    """A few different pebbles, half a tile... of size 1 across, to be scattered at their true size."""
    import bmesh
    out = []
    skin = living('stone', through=0, rough=0.8, shine=0.3)
    for k in range(looks):
        d = dice(seed * 100 + k)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=0.5)
        v = np.array([p.co for p in bm.verts])
        f = np.array([[q.index for q in face.verts] for face in bm.faces])
        bm.free()
        # A few flat faces struck off a lump make a stone; a ball does not.
        shape = np.array([1, d.uniform(0.6, 0.95), flat * d.uniform(0.75, 1.2)])
        for _ in range(9):
            n = d.standard_normal(3)
            n /= np.linalg.norm(n)
            far = d.uniform(0.33, 0.47)
            over = np.maximum(v @ n - far, 0)
            v -= over[:, None] * n
        v *= shape
        v += d.normal(0, rough * 0.05, v.shape)
        tone = 1 + d.normal(0, 0.05, (len(v), 1)) * np.ones((1, 3))
        out.append(_mesh(f'stone{k}', v, f, [skin], tint=tone, smooth=False))
    return out


def stone_tones(*hexas, spread=0.1):
    """Colours for stones: one of the given tones each, a little lighter or darker."""
    base = np.array([rgb(h) for h in hexas])

    def make(d, n):
        c = base[d.integers(0, len(base), n)]
        return np.clip(c * (1 + d.normal(0, spread, (n, 1))), 0.005, 1)
    return make


# ---------------------------------------------------------------- plants

class Plant:
    """Gathers the leaves and stalks of one clump into a single mesh. Heights and widths are in tiles."""

    def __init__(self):
        self.verts, self.faces, self.tints = [], [], []

    def _strip(self, rings, tints, closed):
        """Joins rings of points into faces; `closed` joins the last point of a ring to its first."""
        k = len(rings[0])
        start = len(self.verts)
        for ring, tint in zip(rings, tints):
            self.verts.extend(ring)
            self.tints.extend([tint] * k)
        for i in range(len(rings) - 1):
            for j in range(k if closed else k - 1):
                a, b = start + i * k + j, start + i * k + (j + 1) % k
                self.faces.append((a, b, b + k, a + k))

    def leaf(self, at, high, reach, wide, low, tip, bend=2.0, parts=4):
        """A blade that rises from `at` (x, y, z) to `high` and arches over by `reach` (dx, dy)."""
        at, reach = np.array(at, float), np.array(reach, float)
        side = np.array([-reach[1], reach[0]]) / (np.hypot(*reach) + 1e-6)
        rings, tints = [], []
        for i in range(parts + 1):
            t = i / parts
            p = np.array([at[0] + reach[0] * t ** bend, at[1] + reach[1] * t ** bend, at[2] + high * (t - 0.28 * t ** 4 * min(1, np.hypot(*reach) / max(high, 1e-4)))])
            w = wide * (1 - t) ** 0.55 / 2 + 0.0004
            rings.append([p + [side[0] * w, side[1] * w, 0], p - [side[0] * w, side[1] * w, 0]])
            tints.append(low * (1 - t) + tip * t)
        self._strip(rings, tints, False)

    def stalk(self, at, high, reach, wide, low, tip, parts=2):
        """A straight or slightly bent stem. Gives the point where it ends."""
        at, reach = np.array(at, float), np.array(reach, float)
        rings, tints = [], []
        for i in range(parts + 1):
            t = i / parts
            p = np.array([at[0] + reach[0] * t ** 1.7, at[1] + reach[1] * t ** 1.7, at[2] + high * t])
            w = wide / 2 * (1 - 0.35 * t)
            rings.append([p + [w * math.cos(a), w * math.sin(a), 0] for a in (0.3, 2.4, 4.5)])
            tints.append(low * (1 - t) + tip * t)
        self._strip(rings, tints, True)
        return p

    def head(self, at, along, long, wide, tone, light=None):
        """An ear, a bud or a seed head: a spindle from `at` in the direction `along`."""
        along = np.array(along, float)
        along /= np.linalg.norm(along) + 1e-9
        side = np.cross(along, [0.3, 0.2, 1.0])
        side /= np.linalg.norm(side) + 1e-9
        up = np.cross(side, along)
        light = tone if light is None else light
        rings, tints = [], []
        for t, w in ((0, 0.35), (0.3, 1.0), (0.7, 0.8), (1, 0.12)):
            c = np.array(at) + along * long * t
            rings.append([c + (side * math.cos(a) + up * math.sin(a)) * wide * w / 2 for a in (0, 1.571, 3.142, 4.712)])
            tints.append(tone * (1 - t) + light * t)
        self._strip(rings, tints, True)

    def mesh(self, name, skin):
        return _mesh(name, np.array(self.verts), np.array(self.faces), [skin], tint=np.array(self.tints))


def away(d, far):
    """A chance direction, `far` long."""
    a = d.uniform(0, 2 * math.pi)
    return np.array([math.cos(a), math.sin(a)]) * far


def tufts(seed, looks, blades, high, spread, wide, low, tip, arch=0.6, skin=None):
    """Clumps of grass. `high`, `spread` (how wide the clump sits) and `wide` (of a blade) in tiles."""
    skin = skin or living('grass', through=0.3)
    out = []
    for k in range(looks):
        d = dice(seed * 100 + k)
        p = Plant()
        for _ in range(blades):
            h = high * d.uniform(0.45, 1.05)
            at = away(d, spread * math.sqrt(d.random()))
            lean = at / (spread + 1e-6) * h * arch * 0.6 + away(d, h * arch * d.uniform(0.1, 0.8))
            f = d.uniform(0.85, 1.15)
            p.leaf((*at, 0), h, lean, wide * d.uniform(0.7, 1.2), rgb(low) * f, rgb(tip) * f)
        out.append(p.mesh(f'tuft{seed}-{k}', skin))
    return out


def tracks(d, count, long, wide):
    """The prints of feet or hooves, one over the other: 1 where they are pressed in, below 0 on the rim round them."""
    out = np.zeros((FINE, FINE))
    r = int(math.ceil(1.6 * long * FINE / SPAN)) + 3
    for _ in range(count):
        px, py, a = d.random() * SPAN, d.random() * SPAN, d.normal(0.4, 0.9)
        i0, j0 = int(px / SPAN * FINE), int(py / SPAN * FINE)
        i, j = np.meshgrid(np.arange(i0 - r, i0 + r + 1), np.arange(j0 - r, j0 + r + 1))
        dx, dy = (i + 0.5) * SPAN / FINE - px, (j + 0.5) * SPAN / FINE - py
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        far = np.sqrt((u / long) ** 2 + (v / wide) ** 2)
        s = ((1 - step(0.7, 1.05, far)) - 0.45 * np.exp(-((far - 1.25) / 0.22) ** 2)) * d.uniform(0.25, 1)
        old = out[j % FINE, i % FINE]
        out[j % FINE, i % FINE] = np.where(np.abs(s) > np.abs(old), s, old)
    return out


# ---------------------------------------------------------------- the desert

@ground('sand', samples=24, top=0.05, tone='#d3b98f')
def sand():
    """Wind-blown sand of the low desert: ripples a hand or two apart across the north wind, hardly to be seen from above."""
    swell = noise(1, 1.8, 2.4)
    ripple = waves(2, 0.046, 97, 0.30, 0.24)
    fine = noise(3, 0.30, 1.5, 0.02)
    # Ripples are steep on the lee side; they fade a little where the sand lies packed.
    crest = step(-1.7, 1.9, ripple) ** 1.35
    where = 0.35 + 0.65 * step(-1.2, 0.6, noise(4, 1.0, 1.8))
    grain = noise(5, 0.12, 0.7, 0.008)
    height = swell * 0.004 + crest * 0.0026 * where + fine * 0.0009 + grain * 0.0005
    colour = tones(crest * where * 0.40 + noise(6, 0.9, 1.5) * 0.11 + fine * 0.05 + grain * 0.11,
                   (-0.35, '#bb9f78'), (0.18, '#cbb08a'), (0.7, '#dac3a0'))
    bed(height, colour, rough=0.96)
    scatter(stones(7), spots(8, 420), 9, size=(0.006, 0.02), tall=0.03, side=0.05, sink=0.002,
            colours=stone_tones('#9d8467', '#84694e', '#c1ab8a', '#6a5747'))


def pebbles(seed, across, share, biggest, sink=0.3):
    """Small stones worked into the relief: height and a mark for each stone (0 where there is none)."""
    near, edge, mark = cells(seed, across, 0.8)
    r = biggest * (0.35 + 0.65 * ((mark * 97.3) % 1) ** 1.6)
    dome = np.sqrt(np.maximum(0, 1 - (near / r) ** 2))
    there = (mark < share) & (near < r)
    return np.where(there, np.maximum(dome - sink, 0) * r, 0), np.where(there & (dome > sink), 0.05 + 0.95 * ((mark * 53.7) % 1), 0)


@ground('gravel', samples=28, top=0.06, tone='#bda27c')
def gravel():
    """Desert pavement: sand swept away until pebbles lie side by side, none larger than a hand. Flint has a dark skin
    and quartz stays white, so the ground looks peppered (docs/research/visual/land-plants.md, "Low desert")."""
    base = noise(21, 1.0, 1.7)
    height = base * 0.004 + noise(22, 0.1, 0.8, 0.01) * 0.0009
    colour = tones(base * 0.22 + noise(23, 0.12, 0.7, 0.008) * 0.16, (-0.6, '#a58a69'), (0.0, '#b89d7a'), (0.6, '#cab18e'))
    stone = [rgb(h) for h in ('#8b7358', '#a78c6b', '#6d5946', '#d6c8ab', '#4f4035', '#97805f')]
    for k, (across, share, big) in enumerate(((300, 0.50, 0.0055), (190, 0.42, 0.0080), (112, 0.30, 0.0125))):
        h, m = pebbles(24 + k, across, share, big)
        height = height + h * 0.85
        for i, c in enumerate(stone):
            mine = (m > 0) & (((m * 6).astype(int) % 6) == i)
            colour[mine] = c * (0.88 + 0.24 * ((m[mine] * 31.7) % 1))[:, None]
    bed(height, colour, rough=0.9, fine=190)
    scatter(stones(31, 8), spots(32, 1300, 0.02), 33, size=(0.010, 0.026), tall=0.05, side=0.06, sink=0.003,
            colours=stone_tones('#8b7358', '#a78c6b', '#6d5946', '#d6c8ab', '#4c3e33'))


# ---------------------------------------------------------------- the black land

@ground('dry', samples=28, top=0.03, tone='#8b7760')
def dry():
    """Black land dried out: grey-brown plates of silt, a step wide or less, with cracks between them that a hand fits
    into. From a boat's mast it is a fine grain and no drawing of lines (docs/research/visual/land-plants.md, "Black
    land, wet and dry")."""
    _, wide_edge, mark = cells(41, 42, 0.9, bend=0.035)
    _, thin_edge, small = cells(42, 88, 0.9, bend=0.025)
    _, hair, _ = cells(43, 150, 0.9, bend=0.02)
    lump = noise(44, 0.8, 1.6)
    fine = noise(45, 0.12, 0.9, 0.008)
    some = step(-0.9, 0.8, noise(46, 1.1, 1.6))
    main = (1 - step(0.002, 0.0105, wide_edge)) * step(-1.5, 0.3, noise(50, 0.7, 1.5) + noise(51, 0.2, 1.2) * 0.7)
    second = (1 - step(0.001, 0.0055, thin_edge)) * (0.15 + 0.6 * some)
    third = (1 - step(0.000, 0.0035, hair)) * 0.3 * some
    curl = np.exp(-(wide_edge / 0.017)) * 0.35 + np.exp(-(thin_edge / 0.010)) * 0.22
    height = lump * 0.0035 + curl * 0.005 + fine * 0.0012 - main * 0.019 - second * 0.008 - third * 0.003
    colour = tones(lump * 0.12 + (mark - 0.5) * 0.30 + (small - 0.5) * 0.26 + fine * 0.13 + curl * 0.25,
                   (-0.5, '#77634f'), (0.0, '#8c7761'), (0.55, '#a48f77'))
    colour = mix(colour, rgb('#4c3d30'), np.clip(main * 0.75 + second * 0.5 + third * 0.3, 0, 1))
    bed(height, colour, rough=0.97, fine=220)
    scatter(stones(47, 6, rough=0.5, flat=0.8), spots(48, 700), 49, size=(0.008, 0.026), tall=0.03, side=0.05,
            sink=0.002, colours=stone_tones('#8a745d', '#7a6450', '#9a846b'))


@ground('mud', samples=14, top=0.03, smooth=0.8, tone='#5a4838')
def mud():
    """Silt the river has just left: smooth and dark, with little runnels, faint ripples and the first hair cracks."""
    lump = noise(61, 1.1, 2.1)
    fine = noise(62, 0.12, 1.2, 0.010)
    flow = waves(64, 0.070, 63, 0.35, 0.5)
    where = step(-0.6, 0.9, noise(66, 0.9, 1.8))
    vein = np.abs(noise(67, 0.62, 1.9) + noise(68, 0.2, 1.4) * 0.12)
    runnel = (1 - step(0.015, 0.085, vein)) * step(-0.9, 0.4, noise(69, 1.3, 1.8))
    _, edge, mark = cells(63, 26, 0.9, bend=0.06)
    crack = (1 - step(0.0, 0.0055, edge)) * step(0.2, 1.3, lump + noise(65, 0.6, 1.5) * 0.5)
    height = lump * 0.0052 + fine * 0.0008 + flow * 0.0013 * where - runnel * 0.0048 - crack * 0.0045
    colour = tones(lump * 0.22 + fine * 0.05 + flow * where * 0.05 + (mark - 0.5) * 0.05,
                   (-0.5, '#4a3b2e'), (0.0, '#5a493a'), (0.6, '#70604e'))
    colour = mix(colour, rgb('#382c22'), np.clip(runnel * 0.42 + crack * 0.55, 0, 1))
    bed(height, colour, rough=0.46 - 0.12 * step(0.4, -1.0, lump), shine=0.5, fine=150)


@ground('grass', samples=10, top=0.09, smooth=0.55, tone='#645c3c')
def grass():
    """Weeds and grass on moist black land between the fields."""
    lump = noise(81, 0.9, 1.7)
    fine = noise(82, 0.14, 0.9, 0.01)
    height = lump * 0.004 + fine * 0.0014
    colour = tones(lump * 0.2 + fine * 0.18, (-0.5, '#4b3c2e'), (0.0, '#5f4d3b'), (0.6, '#75614c'))
    bed(height, colour)
    where = blur(noise(83, 0.8, 1.3), 0.02)
    points = spots(84, 9000)
    points = points[pick(where, points[:, 0], points[:, 1]) > dice(85).normal(-0.5, 0.5, len(points))]
    low = tufts(86, 9, 15, 0.034, 0.026, 0.0042, '#4a5a2a', '#7d8f4c', arch=1.0)
    scatter(low, points, 87, size=(0.6, 1.25), tall=0.06, colours=tinted(0.14, 0.09))
    tall = tufts(88, 7, 18, 0.082, 0.02, 0.0040, '#56642f', '#99a05c', arch=0.75)
    scatter(tall, spots(89, 620, 0.05), 90, size=(0.6, 1.2), tall=0.1, colours=tinted(0.14, 0.12))
    straw = tufts(91, 5, 14, 0.07, 0.018, 0.0036, '#8d7b4c', '#c0ad78', arch=0.8)
    scatter(straw, spots(92, 210), 93, size=(0.5, 1.1), tall=0.1, colours=tinted(0.12, 0.05))


@ground('trodden', samples=14, top=0.03, smooth=0.85, tone='#b39a78')
def trodden():
    """Earth beaten hard by feet and hooves: dust, footprints, chaff, crumbs of mud, small stones."""
    lump = noise(101, 0.7, 1.7)
    fine = noise(102, 0.10, 0.8, 0.008)
    d = dice(103)
    prints = tracks(d, 900, 0.030, 0.0125)
    _, edge, mark = cells(107, 60, 0.9, bend=0.03)
    crust = (1 - step(0, 0.006, edge)) * step(0.0, 1.1, noise(108, 0.9, 1.6))
    dust = step(-0.6, 1.4, noise(109, 0.22, 1.0))
    height = lump * 0.0036 + fine * 0.0011 - prints * 0.0062 - crust * 0.003
    colour = tones(lump * 0.10 + fine * 0.18 - np.maximum(prints, 0) * 0.26 + dust * 0.16 + (mark - 0.5) * 0.10,
                   (-0.5, '#8f7758'), (0.1, '#ab9170'), (0.65, '#cbb48f'))
    colour = mix(colour, rgb('#75604a'), crust * 0.6)
    ash = step(1.0, 1.9, noise(110, 0.5, 1.4))
    colour = mix(colour, rgb('#8b8276'), ash * 0.5)
    h, m = pebbles(104, 120, 0.16, 0.010)
    height = height + h * 0.8
    colour = mix(colour, rgb('#86705a'), (m > 0) * 0.7)
    bed(height, colour, fine=190)
    scatter(stones(111, 7), spots(112, 620, 0.02), 113, size=(0.010, 0.034), tall=0.05, side=0.06, sink=0.004,
            colours=stone_tones('#8d775c', '#a78f70', '#6f5b47', '#c6b391', '#9a6a4b'))
    p = Plant()
    for _ in range(11):
        at = away(d, 0.06 * d.random())
        p.stalk((*at, 0.003), 0.001, away(d, d.uniform(0.010, 0.030)), 0.0030, rgb('#cdb684'), rgb('#e6d5a8'), parts=1)
    scatter([p.mesh('chaff', living('straw', through=0.1))], spots(105, 620), 106, tall=0.02, side=0.07, colours=tinted(0.14, 0.03))


# ---------------------------------------------------------------- the fields
#
# Seed was strewn by hand on the wet mud and trodden in by sheep and goats, or scratched in with a hoe or a light plough that
# does not turn the soil. So a field is an even carpet and never stands in rows; the stubble of grain is thigh-high, and flax,
# which is pulled up with its roots, leaves bare earth (docs/research/visual/land-plants.md, "fields" and "flax").

def tilth(deep=0.0045, clods=1.0, hooves=0):
    """Mud that was scratched and trodden over, not turned: shallow scores that cross, crumbs, and the prints of the flock.
    Its relief and its colour."""
    score = waves(121, 0.125, 82, 0.55, 0.42) * 0.7 + waves(120, 0.15, 112, 0.6, 0.5) * 0.45
    score = np.clip(score, -1.7, 1.2) * step(-1.6, 0.6, noise(118, 0.9, 1.6))
    lump, fine = noise(122, 0.25, 1.1, 0.012), noise(123, 0.09, 0.7, 0.008)
    _, edge, mark = cells(124, 110, 0.9)
    clod = np.minimum(edge / 0.012, 1) * (mark > 0.45) * clods
    height = score * deep + lump * 0.0026 * clods + clod * 0.0050 + fine * 0.0009
    tone = score * 0.13 + lump * 0.10 + fine * 0.10 + (mark - 0.5) * 0.22 * clods + noise(125, 1.2, 1.7) * 0.05
    if hooves:
        prints = tracks(dice(119), hooves, 0.0125, 0.0070)
        height = height - prints * 0.0052
        tone = tone - np.maximum(prints, 0) * 0.30
    return height, tones(tone, (-0.35, '#46382c'), (0.2, '#5f4d3d'), (0.75, '#7a6551'))


@ground('sown', samples=14, top=0.04, tone='#665240')
def sown():
    """A field just sown: dark mud, scratched and trodden over by the flock, with some of the seed still to be seen."""
    height, colour = tilth(0.0050, 0.9, hooves=3400)
    bed(height, colour, rough=0.92, fine=190)
    seed = [_mesh('seed', *_grain(), [living('seed', through=0.05, rough=0.6)], tint=np.ones((14, 3)), smooth=True)]
    scatter(seed, spots(126, 1900), 128, size=(0.010, 0.016), tall=0.03, side=0.03, sink=0.0005,
            colours=stone_tones('#d9c28c', '#c4a970', '#e0cfa4', spread=0.07))


def _grain():
    """A plump seed lying on its side, 1 long."""
    v = [(-0.5, 0, 0.12), (0.5, 0, 0.12)]
    for x in (-0.25, 0.0, 0.25):
        for a in (0.0, 1.571, 3.142, 4.712):
            v.append((x, 0.27 * math.cos(a), 0.16 + 0.22 * math.sin(a)))
    f = []
    for k in range(4):
        a, b = 2 + k, 2 + (k + 1) % 4
        f += [(0, 0, a, b), (a, a + 4, b + 4, b), (a + 4, a + 8, b + 8, b + 4), (a + 8, 1, 1, b + 8)]
    return np.array(v), np.array(f)


def cereal(seed, looks, stalks, high, spread, leaves, low, tip, ear=None, droop=0.3, lean=0.10, awn=None, wide=0.0045):
    """Clumps of emmer or barley. `ear`: (length, width, tone, light) or None; `awn`: tone of the bristles.
    They lean towards east, so that a turned copy leans where the wind field says."""
    skin = living('cereal', through=0.28, rough=0.65)
    out = []
    for k in range(looks):
        d = dice(seed * 100 + k)
        p = Plant()
        for _ in range(stalks):
            at = away(d, spread * math.sqrt(d.random()))
            h = high * d.uniform(0.78, 1.08)
            tilt = np.array([h * lean * d.uniform(0.4, 1.8), 0]) + away(d, h * 0.10)
            f = d.uniform(0.84, 1.16)
            end = p.stalk((*at, 0), h, tilt, 0.0030, rgb(low) * f * 0.9, rgb(tip) * f)
            for _ in range(leaves):
                t = d.uniform(0.15, 0.85)
                root = np.array([at[0] + tilt[0] * t ** 1.7, at[1] + tilt[1] * t ** 1.7, h * t])
                p.leaf(root, h * d.uniform(0.18, 0.34), away(d, h * d.uniform(0.18, 0.42)), wide, rgb(low) * f, rgb(tip) * f, parts=3)
            if ear:
                long, thick, tone, light = ear
                along = np.array([tilt[0] / h * 3 + droop, tilt[1] / h * 3, 1 - droop * 1.3])
                p.head(end, along, long * d.uniform(0.8, 1.2), thick, rgb(tone) * f, rgb(light) * f)
                if awn:
                    along /= np.linalg.norm(along)
                    for _ in range(4):
                        b = end + along * long * d.uniform(0.2, 0.9)
                        w = along * long * 1.1 + d.normal(0, long * 0.22, 3)
                        p.leaf(b, max(w[2], 0.001), w[:2], 0.0011, rgb(awn) * f, rgb(awn) * f * 1.1, bend=1, parts=1)
        out.append(p.mesh(f'cereal{seed}-{k}', skin))
    return out


def wind(d, x, y):
    """The way each clump leans: mostly south-east, turning in slow swirls, but some every way."""
    return -0.6 + 0.75 * pick(blur(noise(131, 1.3, 2.0), 0.05), x, y) + d.normal(0, 0.6, len(x))


def crop(meshes, pts, seed, size, tall, light=0.10, warm=0.05):
    d = dice(seed)
    keep = pts[pick(noise(seed + 7, 0.7, 1.5), pts[:, 0], pts[:, 1]) > d.normal(-2.6, 0.4, len(pts))]
    scatter(meshes, keep, seed, size=size, tall=tall, colours=tinted(light, warm), turn=lambda x, y: wind(d, x, y))


@ground('grain1', samples=11, top=0.12, tone='#67603f')
def grain1():
    """Grain as sprouts: a thin green all over dark earth."""
    height, colour = tilth(0.004, 0.5)
    bed(height, colour, fine=150)
    crop(cereal(141, 10, 5, 0.036, 0.022, 2, '#5f7f33', '#93ad55', lean=0.3, wide=0.005), spots(142, 4300, 0.034), 143, (0.7, 1.25), 0.05)


@ground('grain2', samples=9, top=0.18, tone='#606436')
def grain2():
    """Grain knee-high: it closes, and a little earth shows between the plants."""
    height, colour = tilth(0.003, 0.4)
    bed(height, colour * 0.9, fine=110)
    crop(cereal(151, 10, 7, 0.105, 0.030, 3, '#4a6a2b', '#86a04b', lean=0.2, wide=0.0055), spots(152, 4300, 0.036), 153, (0.8, 1.2), 0.14)


@ground('grain3', samples=8, top=0.32, tone='#67713c')
def grain3():
    """Grain full grown and green, coming into ear, as high as a man's chest."""
    height, colour = tilth(0.003, 0.2)
    bed(height, colour * 0.7, fine=110)
    ear = (0.026, 0.0082, '#7f9152', '#a9b276')
    crop(cereal(161, 12, 7, 0.245, 0.033, 3, '#4b6a34', '#7b9250', ear, droop=0.12, awn='#b5bd85'), spots(162, 4200, 0.038), 163, (0.86, 1.12), 0.31)


@ground('grain4', samples=7, top=0.32, contrast=0.85, tone='#b39a66')
def grain4():
    """Ripe emmer and barley: gold, the bearded ears bent every way; here and there a tall weed with a small blue head."""
    height, colour = tilth(0.003, 0.2)
    bed(height, colour * 0.8, fine=110)
    ear = (0.029, 0.0095, '#b8904a', '#d9b873')
    crop(cereal(171, 12, 7, 0.240, 0.033, 2, '#a5823f', '#c9a75f', ear, droop=0.42, lean=0.16, awn='#e0c78d', wide=0.0042), spots(172, 4200, 0.038), 173, (0.85, 1.12), 0.31, 0.11, 0.05)
    d = dice(174)
    p = Plant()
    for _ in range(3):
        at, lean = away(d, 0.012), away(d, 0.03)
        end = p.stalk((*at, 0), 0.262 * d.uniform(0.9, 1.05), lean, 0.0030, rgb('#7d8a72'), rgb('#95a08a'))
        p.head(end, (0.1, 0.1, 1), 0.012, 0.0115, rgb('#5d76b8'), rgb('#8ba0d6'))
        for _ in range(4):
            p.leaf(np.array([*at, 0.262 * d.uniform(0.3, 0.8)]), 0.03, away(d, 0.03), 0.0045, rgb('#74826a'), rgb('#98a48c'), parts=2)
    scatter([p.mesh('cornweed', living('weed', through=0.3))], spots(175, 60, 0.2), 176, size=(0.9, 1.1), tall=0.3, colours=tinted(0.1, 0.05))


@ground('stubble', samples=11, top=0.18, tone='#b19a6e')
def stubble():
    """After the harvest: the ears are gone and the straw stands, stiff and pale, up to a man's thigh; some of it is trodden down."""
    height, colour = tilth(0.003, 0.4)
    colour = mix(colour, rgb('#a08a69'), 0.55 + 0.10 * noise(181, 0.6, 1.4))
    bed(height, colour, fine=130)
    skin = living('straw', through=0.25)
    clumps = []
    for k in range(9):
        d = dice(18200 + k)
        p = Plant()
        for _ in range(8):
            at = away(d, 0.030 * math.sqrt(d.random()))
            f = d.uniform(0.85, 1.15)
            p.stalk((*at, 0), 0.150 * d.uniform(0.82, 1.08), away(d, 0.016), 0.0044, rgb('#a88d56') * f, rgb('#ecd9a4') * f, parts=2)
        clumps.append(p.mesh(f'stub{k}', skin))
    stand = spots(183, 3600, 0.040)
    d = dice(188)
    stand = stand[pick(blur(noise(189, 0.6, 1.2), 0.02), stand[:, 0], stand[:, 1]) > d.normal(-1.1, 0.35, len(stand))]
    scatter(clumps, stand, 184, size=(0.8, 1.1), tall=0.18, colours=tinted(0.10, 0.03))
    d = dice(185)
    p = Plant()
    for _ in range(8):
        p.stalk((*away(d, 0.05 * d.random()), 0.006), 0.002, away(d, d.uniform(0.03, 0.08)), 0.0042, rgb('#d3ba82'), rgb('#ecdcae'), parts=1)
    scatter([p.mesh('fallen', skin)], spots(186, 900), 187, tall=0.03, side=0.1, colours=tinted(0.10, 0.03))


def flax(seed, looks, stalks, high, spread, low, tip, flowers=0.0, pods=0.0):
    """Clumps of flax: thin stems crowded with small leaves, blue flowers or round seed heads at the top."""
    skin = living('flax', through=0.3, rough=0.65)
    out = []
    for k in range(looks):
        d = dice(seed * 100 + k)
        p = Plant()
        for _ in range(stalks):
            at = away(d, spread * math.sqrt(d.random()))
            h = high * d.uniform(0.75, 1.08)
            tilt = away(d, h * 0.14)
            f = d.uniform(0.84, 1.16)
            p.stalk((*at, 0), h, tilt, 0.0024, rgb(low) * f, rgb(tip) * f)
            for _ in range(5):
                t = d.uniform(0.25, 1.0)
                root = np.array([at[0] + tilt[0] * t ** 1.7, at[1] + tilt[1] * t ** 1.7, h * t])
                p.leaf(root, h * 0.10 + 0.004, away(d, 0.008), 0.0030, rgb(low) * f, rgb(tip) * f, bend=1.2, parts=1)
            end = np.array([at[0] + tilt[0], at[1] + tilt[1], h])
            if d.random() < flowers:
                a0 = d.uniform(0, 1.2)
                for j in range(5):
                    a = a0 + j * 1.2566
                    p.leaf(end, 0.0035, np.array([math.cos(a), math.sin(a)]) * 0.0085, 0.0085, rgb('#5f7fc4'), rgb('#8ea6dd'), bend=1, parts=1)
            if d.random() < pods:
                p.head(end - [0, 0, 0.002], (0.1, 0.1, 1), 0.0085, 0.0085, rgb('#a5823f'), rgb('#cfb06e'))
        out.append(p.mesh(f'flax{seed}-{k}', skin))
    return out


@ground('flax1', samples=11, top=0.12, tone='#645c40')
def flax1():
    """Flax a hand high: fine blue-green shoots, thickly sown."""
    height, colour = tilth(0.003, 0.4)
    bed(height, colour, fine=150)
    crop(flax(191, 10, 9, 0.052, 0.030, '#52703f', '#86a066'), spots(192, 4200, 0.036), 193, (0.75, 1.2), 0.07)


@ground('flax2', samples=9, top=0.24, tone='#5f6a52')
def flax2():
    """Flax in flower: fine green stems under a haze of blue."""
    height, colour = tilth(0.003, 0.2)
    bed(height, colour * 0.7, fine=110)
    crop(flax(201, 12, 11, 0.185, 0.034, '#4f6d3e', '#7f9a60', flowers=0.36), spots(202, 4200, 0.038), 203, (0.85, 1.12), 0.22)


@ground('flax3', samples=7, top=0.24, tone='#7f764a')
def flax3():
    """Flax ready to be pulled: stems between green and yellow under a bloom of brown seed heads, and no flower left."""
    height, colour = tilth(0.003, 0.2)
    bed(height, colour * 0.75, fine=110)
    crop(flax(211, 12, 11, 0.180, 0.034, '#7d8848', '#bcb26a', pods=0.8), spots(212, 4200, 0.038), 213, (0.85, 1.12), 0.22)


# ---------------------------------------------------------------- the marsh

@ground('reeds', samples=8, top=0.62, smooth=0.5, tone='#575d38')
def reeds():
    """Reed marsh: tall reeds and rushes standing in black mud and still water."""
    lump = noise(221, 1.1, 1.8)
    height = lump * 0.008
    colour = tones(lump * 0.3, (-0.5, '#262a22'), (0.1, '#37362a'), (0.7, '#4a4333'))
    bed(height, colour, rough=0.25, shine=0.5)
    skin = living('reed', through=0.3)
    where = noise(222, 0.8, 1.4)
    clumps = []
    for k in range(12):
        d = dice(22300 + k)
        p = Plant()
        for _ in range(13):
            at = away(d, 0.052 * math.sqrt(d.random()))
            h = 0.40 * d.uniform(0.55, 1.12)
            tilt = np.array([h * d.uniform(0.02, 0.2), 0]) + away(d, h * 0.10)
            f = d.uniform(0.8, 1.2)
            end = p.stalk((*at, 0), h, tilt, 0.0052, rgb('#4d5a2c') * f, rgb('#8a9152') * f, parts=3)
            for _ in range(4):
                t = d.uniform(0.25, 0.95)
                root = np.array([at[0] + tilt[0] * t ** 1.7, at[1] + tilt[1] * t ** 1.7, h * t])
                p.leaf(root, h * d.uniform(0.12, 0.3), away(d, h * d.uniform(0.15, 0.36)), 0.0072, rgb('#56652f') * f, rgb('#98a35c') * f, parts=3)
            if d.random() < 0.38:
                p.head(end, (0.35, 0.1, 1), 0.050, 0.013, rgb('#83694a') * f, rgb('#b39d78') * f)
        clumps.append(p.mesh(f'reed{k}', skin))
    pts = spots(224, 1050, 0.05)
    d = dice(225)
    pts = pts[pick(where, pts[:, 0], pts[:, 1]) > d.normal(-0.75, 0.35, len(pts))]
    scatter(clumps, pts, 226, size=(0.65, 1.15), tall=0.55, colours=tinted(0.13, 0.08), turn=lambda x, y: wind(d, x, y))
    low = tufts(227, 6, 16, 0.10, 0.03, 0.0055, '#46552a', '#84934f', arch=0.8)
    scatter(low, spots(228, 560), 229, size=(0.6, 1.2), tall=0.12, colours=tinted(0.14, 0.08))


# ---------------------------------------------------------------- rock

@ground('rock', samples=16, top=0.09, tone='#cbb28a')
def rock():
    """The high desert: weathered limestone, joints filled with sand, broken slabs and flint lying about."""
    swell = noise(241, 1.4, 1.9)
    fine = noise(242, 0.2, 1.0, 0.008)
    _, joint, mark = cells(243, 13, 0.9, bend=0.09)
    _, crack, small = cells(244, 34, 0.95, bend=0.05)
    open_ = 1 - step(0.004, 0.030, joint + fine * 0.004)
    thin = (1 - step(0.001, 0.009, crack)) * step(-0.4, 0.8, noise(245, 0.9, 1.6))
    slab = (mark - 0.5) * 0.020 + (small - 0.5) * 0.0060
    pit = step(0.6, 2.0, noise(246, 0.16, 1.1, 0.02))
    height = slab * (1 - open_) + swell * 0.006 + fine * 0.0016 - thin * 0.006 - pit * 0.0045 - open_ * 0.010
    colour = tones((mark - 0.5) * 0.35 + (small - 0.5) * 0.28 + fine * 0.14 + swell * 0.10,
                   (-0.5, '#a8906d'), (0.0, '#c1aa85'), (0.55, '#d6c3a1'))
    colour = mix(colour, rgb('#c9ae84'), open_ * 0.7)
    colour = mix(colour, rgb('#83694c'), thin * 0.55 + pit * 0.45)
    h, m = pebbles(247, 120, 0.22, 0.014)
    height = height + h * 0.8
    colour = mix(colour, rgb('#8c7355'), (m > 0.5) * 0.75)
    colour = mix(colour, rgb('#cbb895'), ((m > 0) & (m <= 0.5)) * 0.75)
    bed(height, colour, rough=0.92, fine=190)
    scatter(stones(248, 8, flat=0.45), spots(249, 520, 0.03), 250, size=(0.02, 0.085), tall=0.06, side=0.08, sink=0.005,
            colours=stone_tones('#c3ad88', '#ab9370', '#d4c19f', '#8c7355'))


def beds(seed, rows_, longest, waver):
    """Straight joints in two directions, as bedded stone breaks: distance to the nearest joint, and a mark
    for each block. Rows run east and west and wander a little; blocks in a row have different lengths."""
    x, y = grid()
    y = y + noise(seed, 1.7, 2.2) * waver
    x = x + noise(seed + 1, 1.7, 2.2) * waver
    row = np.floor(y / SPAN * rows_).astype(int) % rows_
    v = (y / SPAN * rows_) % 1
    across = np.minimum(v, 1 - v) * SPAN / rows_
    d = dice(seed + 2)
    near = np.full(x.shape, 9.0)
    mark = np.zeros(x.shape)
    for r in range(rows_):
        n = max(3, int(SPAN / longest + d.integers(0, 4)))
        cuts = np.sort((np.arange(n) + d.uniform(-0.36, 0.36, n)) * SPAN / n + d.uniform(0, SPAN)) % SPAN
        cuts = np.sort(cuts)
        here = row == r
        px = x[here] % SPAN
        k = np.searchsorted(cuts, px) % n
        right = (cuts[k] - px) % SPAN
        left = (px - cuts[k - 1]) % SPAN
        near[here] = np.minimum(left, right)
        mark[here] = d.random(n)[k]
    return np.minimum(across, near), mark


@ground('limestone', samples=16, top=0.12, smooth=0.5, tone='#c2ab85')
def limestone():
    """Good building stone where nobody has broken it yet: worn beds in the tone of the hills, half under sand. Only a
    fresh face is white, and that belongs to the quarry (docs/research/visual/land-plants.md, "Low desert")."""
    swell = noise(261, 1.3, 1.9)
    fine = noise(262, 0.16, 1.0, 0.008)
    edge, mark = beds(270, 7, 0.95, 0.06)
    thin, small = beds(274, 19, 0.36, 0.03)
    _, crack, _ = cells(264, 30, 0.9, bend=0.04)
    level = np.floor(((mark * 7.31) % 1) * 4) / 4
    joint = 1 - step(0.004, 0.022, edge + fine * 0.004)
    seam_ = (1 - step(0.0, 0.010, thin + fine * 0.003)) * step(-0.5, 0.7, noise(265, 0.9, 1.6))
    hair = (1 - step(0.0, 0.005, crack)) * step(0.2, 1.4, noise(266, 0.7, 1.6))
    # Worn edges: every bed is a little rounded where it breaks off.
    worn = np.exp(-edge / 0.03)
    height = (level * 0.070 + (small - 0.5) * 0.008 + swell * 0.005 + fine * 0.0018 - worn * 0.014
              - joint * 0.010 - seam_ * 0.004 - hair * 0.003)
    colour = tones((mark - 0.5) * 0.26 + (small - 0.5) * 0.24 + fine * 0.17 + swell * 0.14,
                   (-0.5, '#a38d6b'), (0.0, '#bda683'), (0.5, '#d3c19c'))
    colour = mix(colour, rgb('#8f7656'), np.clip(joint * 0.5 + seam_ * 0.35 + hair * 0.3, 0, 1))
    # The wind fills the low beds and every joint with sand, up to a level that wanders.
    sea = 0.016 + noise(273, 1.5, 2.0) * 0.011
    drift = step(-0.004, 0.006, sea - height)
    height = np.where(drift > 0, height + (sea - height) * drift * 0.9, height) + fine * 0.0008
    colour = mix(colour, tones(swell * 0.12 + fine * 0.18, (-0.5, '#b89d78'), (0.0, '#c8ae88'), (0.6, '#d6be9a')), drift)
    bed(height, colour, rough=0.92, fine=190)
    rubble = spots(267, 760, 0.03)
    low = pick(level, rubble[:, 0], rubble[:, 1]) < 0.3
    scatter(stones(268, 8, flat=0.6), rubble[low | (dice(269).random(len(rubble)) < 0.25)], 271, size=(0.012, 0.06), tall=0.09,
            side=0.1, sink=0.004, colours=stone_tones('#c9b48f', '#b29a76', '#98815f'))


@ground('granite', samples=16, top=0.22, smooth=0.35, tone='#a97f69')
def granite():
    """Red granite of the south: round grey-pink boulders and split slabs, sand between them."""
    swell = noise(281, 1.2, 1.8)
    fine = noise(282, 0.1, 0.6, 0.006)
    near, edge, mark = cells(283, 11, 0.9, bend=0.05)
    round_ = np.minimum(edge / 0.12, 1)
    dome = np.sqrt(np.maximum(0, 1 - (1 - round_) ** 2)) * (0.35 + 0.65 * mark)
    dome = np.where(mark < 0.16, 0, dome)
    _, split, small = cells(284, 30, 0.95, bend=0.05)
    crack = (1 - step(0.0, 0.008, split)) * (small > 0.55)
    height = dome * 0.15 + swell * 0.004 + fine * 0.0010 - crack * 0.010 * (dome > 0.1)
    stone = tones((mark - 0.5) * 0.4 + fine * 0.22 + swell * 0.08, (-0.5, '#7b5f55'), (0.0, '#9b776a'), (0.6, '#bb978a'))
    stone = mix(stone, rgb('#3f332f'), step(1.2, 2.0, noise(285, 0.05, 0.4, 0.006)) * 0.7)
    stone = mix(stone, rgb('#d8c0b4'), step(1.3, 2.1, noise(286, 0.05, 0.4, 0.006)) * 0.6)
    sandy = tones(fine * 0.2 + swell * 0.1, (-0.5, '#b0946f'), (0.5, '#cbb28e'))
    colour = mix(sandy, stone, step(0.10, 0.30, dome))
    colour = mix(colour, rgb('#4d3b34'), crack * 0.7 * (dome > 0.1))
    bed(height, colour, rough=0.8, fine=170)
    scatter(stones(287, 8, flat=0.8, rough=0.1), spots(288, 520, 0.03), 289, size=(0.02, 0.10), tall=0.1, side=0.1, sink=0.006,
            colours=stone_tones('#9b776a', '#836356', '#b08d80'))


# ---------------------------------------------------------------- the command line

def tiled(colour, across=3):
    return np.tile(colour, (across, across, 1))


def ripples():
    """The waves of the water as slopes: how steeply the surface rises to the east (upper half) and to the
    south (lower half), grey for level. Two crossing trains of wind ripples from the north, and slack water."""
    wave = (waves(301, 0.34, 96, 0.30, 0.55) * 1.0 + waves(302, 0.20, 72, 0.42, 0.5) * 0.42
            + waves(303, 0.115, 104, 0.55, 0.5) * 0.17 + noise(304, 0.5, 1.4, 0.05) * 0.5)
    # Real ripples have sharper crests than troughs.
    wave = blur(np.exp(wave * 0.42), 0.008)
    east = (np.roll(wave, -1, 1) - np.roll(wave, 1, 1)) / 2
    south = (np.roll(wave, -1, 0) - np.roll(wave, 1, 0)) / 2
    much = 3.2 * max(east.std(), south.std())
    both = np.concatenate([_halve(east[..., None])[..., 0], _halve(south[..., None])[..., 0]])
    os.makedirs(FINISHED, exist_ok=True)
    path = os.path.join(FINISHED, 'ripples.webp')
    grey = (np.clip(0.5 + both / much * 0.5, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(np.stack([grey] * 3, axis=-1)).save(path, quality=80, method=6)
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(grey).save(os.path.join(OUT, 'ripples.png'))
    print('ripples.webp', os.path.getsize(path) // 1024, 'KB')


def main(argv):
    if not argv or argv[0] == 'list':
        for n, g in GROUNDS.items():
            print(n, '-', (g['fn'].__doc__ or '').strip().split('\n')[0])
        return
    if argv[0] == 'ripples':
        ripples()
        return
    verb, names = argv[0], argv[1:]
    names = list(GROUNDS) if names == ['all'] else names
    for n in names:
        if n not in GROUNDS:
            sys.exit(f'No ground is called {n}. There are: {", ".join(GROUNDS)}.')
        colour, height = make(n, quick=verb == 'look')
        if verb == 'bake':
            print(f'{n}.webp', save(n, colour, height, FINISHED) // 1024, 'KB', flush=True)
        os.makedirs(OUT, exist_ok=True)
        whole = tiled(colour, 3)
        Image.fromarray((np.clip(whole, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, f'ground-{n}.png'))
        Image.fromarray((np.clip(height, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, f'ground-{n}-height.png'))


if __name__ == '__main__':
    main(sys.argv[1:])
