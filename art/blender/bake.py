# SPDX-License-Identifier: GPL-3.0-or-later
"""Takes the pictures.

    python bake.py look  MODEL [MODEL ...]   quick pictures of every state on one sheet, to look at
    python bake.py bake  MODEL [MODEL ...]   finished pictures and their list, for the game
    python bake.py list                      the models there are

`all` stands for every model; `homes:*` for every model of models/homes.py; `all#3/16` for the third of
sixteen equal shares of the work (for machines that share it). A name may carry a look, that is a rank,
variant, side and step as `list` shows them: `house/l3v1`, `dock/w`, `pyramid/s07`.

`look` writes to the folder named by the environment variable NILE_OUT (default: art/blender/out, which
is not kept in the repository); NILE_STATES=work,hurt limits it to some states. `bake` writes the
pictures to public/art/b and their list to src/art/pictures.json, or to NILE_OUT when that is set.
"""
import fcntl
import fnmatch
import glob
import hashlib
import importlib.util
import json
import os
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import bpy  # noqa: E402
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter  # noqa: E402

from nile import stage, states  # noqa: E402

OUT = os.environ.get('NILE_OUT', os.path.join(HERE, 'out'))
SMALL = 40               # shadows and flood lines are soft, so their pictures are small: pixels a tile
FLOOD = 0.075            # height of flood water standing round a building, in tiles
HOME_OF = {}


def load():
    for path in sorted(glob.glob(os.path.join(HERE, 'models', '*.py'))):
        name = os.path.basename(path)[:-3]
        before = set(stage.MODELS)
        spec = importlib.util.spec_from_file_location('models.' + name, path)
        spec.loader.exec_module(importlib.util.module_from_spec(spec))
        for m in set(stage.MODELS) - before:
            HOME_OF[m] = name


def looks(m):
    """Every look of a model: (name of the look, settings)."""
    out = []
    for lv in m['levels'] or (0,):
        for v in range(m['variants']):
            for f in m['facings'] or ('',):
                for i, at in enumerate(m['steps'] or (None,)):
                    tag = (f'l{lv}' if lv else '') + (f'v{v}' if m['variants'] > 1 else '') + f + (f's{i:02}' if at is not None else '')
                    out.append((m['name'] + ('/' + tag if tag else ''), dict(level=lv, variant=v, facing=f or 'e', at=1.0 if at is None else at, step=i)))
    return out


def build(m, look, state):
    stage.fresh()
    n = stage.now
    n.model, n.state, n.variant, n.level, n.facing, n.at = m, state, look['variant'], look['level'], look['facing'], look['at']
    stage.fresh()
    m['fn']()
    if state.startswith('site'):
        states.site(m['w'], m['h'], int(state[4]))
    elif state == 'hurt':
        states.hurt(m['w'], m['h'])
    stage.join_all()


def shoot(m, look, state, samples, ppt, only=('body', 'shadow', 'flood')):
    """Builds one look in one state and takes its pictures: the body, its shadow on the ground, and the
    strip of it that stands under flood water. All cover the same frame."""
    build(m, look, state)
    w, h = m['w'], m['h']
    a, b, c, d = m['margin']
    x0, y0, x1, y1 = -a, -b, w + c, h + d
    stage.frame(x0, y0, x1, y1, ppt)
    ground = stage.ground()
    s = bpy.context.scene
    out = {}
    tmp = tempfile.mkdtemp(prefix='nile')
    things = stage.everything()
    if 'body' in only:
        ground.visible_camera = False
        stage.shoot(os.path.join(tmp, 'body.png'), samples)
        out['body'] = Image.open(os.path.join(tmp, 'body.png')).convert('RGBA')
    if 'shadow' in only:
        ground.visible_camera, ground.is_shadow_catcher = True, True
        for o in things:
            o.visible_camera = False
        size = s.render.resolution_x, s.render.resolution_y
        s.render.resolution_x, s.render.resolution_y = round((x1 - x0) * SMALL), round((y1 - y0) * SMALL)
        stage.shoot(os.path.join(tmp, 'shadow.png'), max(24, samples // 2))
        shade = Image.open(os.path.join(tmp, 'shadow.png')).convert('RGBA').getchannel('A')
        out['shadow'] = shade.point([0 if v < 10 else round((v - 10) * 255 / 245) for v in range(256)])
        s.render.resolution_x, s.render.resolution_y = size
        ground.is_shadow_catcher = False
        for o in things:
            o.visible_camera = True
    if 'flood' in only:
        ground.hide_render = True
        for o in things:
            for i in range(len(o.data.materials)):
                o.data.materials[i] = _by_height()
        s.view_settings.view_transform = 'Raw'
        s.cycles.use_denoising = False
        stage.shoot(os.path.join(tmp, 'height.png'), 4)
        z = Image.open(os.path.join(tmp, 'height.png')).convert('RGBA')
        out['flood'] = ImageChops.multiply(z.getchannel('R'), z.getchannel('A')).filter(ImageFilter.MaxFilter(3))
    out['smoke'] = list(stage.now.smokes)
    out['frame'] = (x0, y0, x1, y1)
    return out


def _by_height():
    """White where a thing stands below the flood line, black above."""
    m = bpy.data.materials.get('byheight')
    if m:
        return m
    m = bpy.data.materials.new('byheight')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    geo, sep = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ')
    low, glow, out = nt.nodes.new('ShaderNodeMapRange'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    low.inputs['From Min'].default_value, low.inputs['From Max'].default_value = FLOOD - 0.008, FLOOD + 0.008
    low.inputs['To Min'].default_value, low.inputs['To Max'].default_value = 1, 0
    nt.links.new(sep.outputs['Z'], low.inputs[0])
    nt.links.new(low.outputs[0], glow.inputs[0])
    nt.links.new(glow.outputs[0], out.inputs[0])
    return m


SOIL = {'sand': (222, 193, 140), 'silt': (92, 70, 54), 'earth': (205, 172, 126)}


def compose(shot, soil='earth', flooded=False):
    """The picture as the game shows it: ground, shadow, body."""
    body = finish(shot['body'])
    bg = Image.new('RGBA', body.size, SOIL[soil] + (255,))
    shade = shot['shadow'].resize(body.size, Image.BICUBIC)
    dark = Image.new('RGBA', body.size, (38, 24, 20, 255))
    dark.putalpha(shade.point(lambda v: round(v * 0.62)))
    bg.alpha_composite(dark)
    if flooded:
        water = Image.new('RGBA', body.size, (74, 150, 156, 190))
        bg.alpha_composite(water)
        body = body.copy()
        body.putalpha(ImageChops.subtract(body.getchannel('A'), shot['flood']))
    bg.alpha_composite(body)
    return bg


def look_at(names, samples=24, ppt=96):
    """A sheet for each model: every state of its first look, then the other looks at work; below, all of
    them at the sizes they have on a phone."""
    os.makedirs(OUT, exist_ok=True)
    for m, wanted in pick(names):
        t = time.time()
        shots, tags = [], []
        all_looks = [(n, l) for n, l in looks(m) if wanted is None or n in wanted]
        for i, (name, look) in enumerate(all_looks):
            kinds = ['work']
            if i == 0 or (m['levels'] and look['variant'] == 0) or wanted:
                kinds = ['work', 'idle'] + (['site0', 'site1', 'site2', 'site3'] if m['site'] else []) + (['hurt'] if m['hurt'] else [])
            if os.environ.get('NILE_STATES'):
                kinds = os.environ['NILE_STATES'].split(',')
            for k in kinds:
                shot = shoot(m, look, k, samples, ppt)
                shots.append(compose(shot, 'earth'))
                tags.append(f"{name.split('/')[-1] if '/' in name else ''} {k}")
                if k == 'work' and i == 0:
                    shots.append(compose(shot, 'silt', flooded=True))
                    tags.append('flooded')
        w, h = shots[0].size
        cols = min(len(shots), max(2, 1900 // (w + 8)))
        rows = -(-len(shots) // cols)
        small = 2 if m['w'] <= 4 else 4
        sheet = Image.new('RGB', (cols * (w + 8), rows * (h + 22) + h // small + 30), (60, 50, 44))
        pen = ImageDraw.Draw(sheet)
        for i, (im, tag) in enumerate(zip(shots, tags)):
            x, y = (i % cols) * (w + 8), (i // cols) * (h + 22)
            sheet.paste(im.convert('RGB'), (x, y + 16))
            pen.text((x + 4, y + 2), tag, fill=(240, 230, 210))
        x = 0
        for im in shots[:max(1, cols * small)]:
            s = im.resize((w // small, h // small), Image.LANCZOS)
            sheet.paste(s.convert('RGB'), (x, rows * (h + 22) + 20))
            x += w // small + 4
        path = os.path.join(OUT, 'look-' + m['name'] + '.png')
        sheet.save(path)
        print(f"{path}  {len(shots)} pictures  {time.time() - t:.0f} s", flush=True)


def finish(im):
    """The last touch on a finished picture: a little more colour and bite, and a darker edge, so that a
    mud wall stands off the mud it stands on."""
    alpha = im.getchannel('A')
    rgb = im.convert('RGB')
    rgb = ImageEnhance.Color(rgb).enhance(1.10)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.04)
    rgb = rgb.filter(ImageFilter.UnsharpMask(1.2, 45, 2))
    rim = ImageChops.subtract(alpha, alpha.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(0.8)))
    rgb = Image.composite(Image.new('RGB', im.size, (52, 34, 24)), rgb, rim.point(lambda v: round(v * 0.30)))
    out = rgb.convert('RGBA')
    out.putalpha(alpha)
    return out


def _trim(im, x0, y0, ppt):
    """The picture without its empty rim, and where it lies: [x, y, w, h] in its own pixels, from the
    footprint's north-west corner."""
    box = im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox()
    if not box:
        return None, None
    box = (max(0, box[0] - 1), max(0, box[1] - 1), min(im.width, box[2] + 1), min(im.height, box[3] + 1))
    return im.crop(box), [box[0] + round(x0 * ppt), box[1] + round(y0 * ppt), box[2] - box[0], box[3] - box[1]]


def _changed(work, idle):
    """What the busy picture shows and the idle one does not, as a picture to lay over the idle one."""
    flat = [Image.alpha_composite(Image.new('RGBA', im.size, (120, 100, 80, 255)), im).convert('RGB') for im in (work, idle)]
    d = ImageChops.difference(*flat).convert('RGB').split()
    d = ImageChops.lighter(ImageChops.lighter(d[0], d[1]), d[2]).point(lambda v: 255 if v > 26 else 0)
    d = d.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1))
    out = work.copy()
    out.putalpha(ImageChops.multiply(work.getchannel('A'), d))
    return out


def _mask(alpha, colour):
    im = Image.new('RGBA', alpha.size, colour + (0,))
    im.putalpha(alpha.point(lambda v: 0 if v < 6 else v // 6 * 6))
    return im


def _pack(cells):
    """Puts small pictures on one sheet: [(name, picture, place), ...] -> sheet, {name: [sx, sy, x, y, w, h]}."""
    cells = [c for c in cells if c[1] is not None]
    if not cells:
        return None, {}
    wide = max(max(c[1].width for c in cells) + 2, 2 * round(sum((c[1].width + 2) * (c[1].height + 2) for c in cells) ** 0.5 * 0.6))
    x = y = row = 0
    at = {}
    for name, im, place in sorted(cells, key=lambda c: -c[1].height):
        if x + im.width + 2 > wide:
            x, y, row = 0, y + row + 2, 0
        at[name] = [x + 1, y + 1] + place
        x, row = x + im.width + 2, max(row, im.height)
    sheet = Image.new('RGBA', (wide, y + row + 2), (0, 0, 0, 0))
    for name, im, _ in cells:
        sheet.paste(im, tuple(at[name][:2]))
    return sheet, at


STATES = ('idle', 'work', 'hurt', 'site0', 'site1', 'site2', 'site3')
SHADE, MUD = (38, 24, 20), (92, 70, 52)


def bake(names, samples=int(os.environ.get('NILE_SAMPLES', '96'))):
    """The finished pictures of every look, and their entry in the list the game reads.

    For each look: <look>.webp (idle), <look>-work.webp (what changes when it is busy: people, fire, open
    doors, laid over the idle picture), <look>-hurt.webp, <look>-site0..3.webp; and small sheets with the
    shadows on the ground and the strips that stand under flood water: <look>-low.webp for the idle and
    the busy look, <look>-low2.webp for the others."""
    pictures = os.path.join(OUT, 'b') if 'NILE_OUT' in os.environ else os.path.join(HERE, '..', '..', 'public', 'art', 'b')
    listing = os.path.join(OUT, 'pictures.json') if 'NILE_OUT' in os.environ else os.path.join(HERE, '..', '..', 'src', 'art', 'pictures.json')
    os.makedirs(pictures, exist_ok=True)

    def save(im, name, quality=84):
        path = os.path.join(pictures, name + '.webp')
        im.save(path, 'WEBP', quality=quality, method=6, alpha_quality=88)
        with open(path, 'rb') as f:
            digest = hashlib.sha256(f.read()).hexdigest()[:6]
        return digest, os.path.getsize(path)

    for m, wanted in pick(names):
        entry = dict(w=m['w'], h=m['h'], ppt=m['ppt'], small=SMALL, variants=m['variants'], levels=list(m['levels']), facings=list(m['facings']), steps=list(m['steps']), looks={})
        for name, look in looks(m):
            if wanted is not None and name not in wanted:
                continue
            t = time.time()
            tag = name.partition('/')[2]
            file = m['name'] + ('-' + tag if tag else '')
            states_of = ['idle', 'work']
            if m['hurt']:
                states_of.append('hurt')
            if m['site'] and look['level'] in (0, 1) and look['step'] == 0:
                states_of += STATES[3:]
            rec, near, far, idle, weight, marks = dict(b={}, smoke=[]), [], [], None, 0, ''
            for state in states_of:
                shot = shoot(m, look, state, samples, m['ppt'])
                x0, y0 = shot['frame'][0], shot['frame'][1]
                body = finish(shot['body'])
                if state == 'idle':
                    idle = body
                if state == 'work':
                    body = _changed(body, idle)
                    rec['smoke'] = [list(p) for p in shot['smoke']]
                cut, place = _trim(body, x0, y0, m['ppt'])
                if cut is not None:
                    digest, size = save(cut, file + ('' if state == 'idle' else '-' + state))
                    marks, weight = marks + digest, weight + size
                    rec['b'][state] = place
                sheet = near if state in ('idle', 'work') else far
                sheet.append(('shade-' + state,) + _trim(_mask(shot['shadow'], SHADE), x0, y0, SMALL))
                if state != 'work':
                    wet = shot['flood'].resize(shot['shadow'].size, Image.BILINEAR)
                    sheet.append(('flood-' + state,) + _trim(_mask(wet, MUD), x0, y0, SMALL))
            for key, cells in (('low', near), ('low2', far)):
                sheet, at = _pack(cells)
                if sheet is not None:
                    digest, size = save(sheet, file + '-' + key, 70)
                    marks, weight = marks + digest, weight + size
                    rec[key] = at
            rec['v'] = hashlib.sha256(marks.encode()).hexdigest()[:8]
            entry['looks'][tag] = rec
            print(f"{name}  {len(states_of)} states  {weight / 1024:.0f} KB  {time.time() - t:.0f} s", flush=True)
        _note(listing, m['name'], entry, wanted is not None)


def _note(listing, name, entry, part):
    """Writes a model's entry into the list, whole or only the looks that were made afresh."""
    with open(listing + '.lock', 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        book = {}
        if os.path.exists(listing):
            with open(listing, encoding='utf-8') as f:
                book = json.load(f)
        if part and name in book:
            entry['looks'] = {**book[name]['looks'], **entry['looks']}
        book[name] = entry
        lines = []
        for k in sorted(book):
            e = book[k]
            head = {a: b for a, b in e.items() if a != 'looks'}
            rows = ',\n'.join(f"   {json.dumps(t)}: {json.dumps(r, separators=(',', ':'))}" for t, r in sorted(e['looks'].items()))
            lines.append(f"{json.dumps(k)}: {json.dumps(head, separators=(',', ':'))[:-1]},\"looks\":{{\n{rows}\n }}}}")
        with open(listing, 'w', encoding='utf-8') as f:
            f.write('{\n' + ',\n'.join(lines) + '\n}\n')
    os.remove(listing + '.lock')


def pick(names):
    """[(model, None or the set of looks asked for), ...]"""
    out = {}
    for n in list(names):
        if '#' in n:                      # a share of the work: whole looks, dealt out by their weight
            base, share = n.split('#')
            k, of = (int(v) for v in share.split('/'))
            piles = [[0.0, []] for _ in range(of)]
            every = [(name, m['w'] * m['h'] * (m['ppt'] / 128) ** 2 + 4) for m, w in pick([base]) for name, _ in looks(m) if w is None or name in w]
            for name, weight in sorted(every, key=lambda e: (-e[1], e[0])):
                pile = min(piles, key=lambda p: p[0])
                pile[0] += weight
                pile[1].append(name)
            names = [q for q in names if q != n] + piles[k - 1][1]
    for n in names:
        base, _, tag = n.partition('/')
        for m in stage.MODELS.values():
            home, _, rest = base.partition(':')
            hit = n == 'all' or m['name'] == base or (rest and HOME_OF[m['name']] == home and fnmatch.fnmatch(m['name'], rest))
            if hit:
                if tag:
                    out.setdefault(m['name'], set())
                    if out[m['name']] is not None:
                        out[m['name']].add(m['name'] + '/' + tag)
                else:
                    out[m['name']] = None
    if not out:
        sys.exit('No such model. There are: ' + ', '.join(sorted(stage.MODELS)))
    return [(stage.MODELS[k], v) for k, v in out.items()]


if __name__ == '__main__':
    load()
    if len(sys.argv) < 2 or sys.argv[1] == 'list':
        for name, m in sorted(stage.MODELS.items()):
            print(f"{HOME_OF[name]:12} {name:18} {m['w']}x{m['h']}  {len(looks(m))} looks")
    elif sys.argv[1] == 'look':
        look_at(sys.argv[2:])
    elif sys.argv[1] == 'bake':
        bake(sys.argv[2:])
    else:
        sys.exit(__doc__)
