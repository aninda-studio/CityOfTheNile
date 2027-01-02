# SPDX-License-Identifier: GPL-3.0-or-later
"""Takes the pictures.

    python bake.py look  MODEL [MODEL ...]   quick pictures of every state on one sheet, to look at
    python bake.py bake  MODEL [MODEL ...]   finished pictures and their list, for the game
    python bake.py check MODEL [MODEL ...]   builds every look in every state without pictures: does all of it stand?
    python bake.py list                      the models there are, and their looks

`all` stands for every model; `homes:*` for every model of models/homes.py. A name may carry a look, that
is a rank, variant, side and step as `list` shows them: `house/l3v1`, `dock/w`, `pyramid/s07`. With
`--share 3/16` only the third of sixteen equal shares of the work is done.

`look` writes to the folder named by the environment variable NILE_OUT (default: art/blender/out, which
is not kept in the repository); NILE_STATES=work,hurt limits it to some states, NILE_PPT=160 enlarges
it, NILE_SAMPLES=40 cleans it. NILE_THREADS=2 keeps it from taking the whole processor. `bake` writes the
pictures to public/art/b and their list to src/art/pictures.json, or to NILE_OUT when that is set.
"""
import fnmatch
import glob
import hashlib
import importlib.util
import json
import os
import sys
import tempfile
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image, ImageChops, ImageDraw, ImageFilter  # noqa: E402

from listing import LISTING, PICTURES, note  # noqa: E402
from nile import stage, states, weather  # noqa: E402
from nile.underfoot import lit  # noqa: E402

OUT = os.environ.get('NILE_OUT', os.path.join(HERE, 'out'))
FLOOD = 0.075            # height of flood water standing round a building, in tiles
HOME_OF = {}


def small(m):
    """Shadows, flood lines and the map of what stands in front are small pictures: their pixels a tile."""
    return 64 if m['w'] * m['h'] < 25 else 40


def load():
    for path in sorted(glob.glob(os.path.join(HERE, 'models', '*.py'))):
        spec = importlib.util.spec_from_file_location('models.' + os.path.basename(path)[:-3], path)
        spec.loader.exec_module(importlib.util.module_from_spec(spec))
    for m, how in stage.MODELS.items():             # one file may use the parts of another, whichever is read first
        HOME_OF[m] = how['fn'].__module__.split('.')[-1]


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


def build(m, look, state, whole=True):
    """Sets up one look in one state. `whole`: joined into one object for the camera, or each part still by itself."""
    stage.fresh()
    n = stage.now
    n.model, n.state, n.variant, n.level, n.facing, n.at = m, state, look['variant'], look['level'], look['facing'], look['at']
    stage.fresh()
    m['fn']()
    if state.startswith('site'):
        states.site(m['w'], m['h'], int(state[4]))
    elif state == 'hurt':
        states.hurt(m['w'], m['h'])
    if not state.startswith('site'):
        weather.skirts()
    if whole:
        stage.join_all()
    for o in stage.everything():
        weather.bend(o, m['uneven'])


def shoot(m, look, state, samples, ppt, only=('body', 'shadow', 'flood', 'front'), painted=True):
    """Builds one look in one state and takes its pictures: the body, its shadow on the ground, and the
    strip of it that stands under flood water, and how far south each point of it stands. All cover the same
    frame. `painted`: people and beasts are in the picture, or only their places are noted."""
    stage.now.painted = painted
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
        ground.visible_camera = ground.is_holdout = bool(stage.now.pits)     # the ground hides what lies under it, and is not seen
        stage.shoot(os.path.join(tmp, 'body.png'), samples)
        ground.is_holdout = False
        out['body'] = Image.open(os.path.join(tmp, 'body.png')).convert('RGBA')
    if 'shadow' in only:
        stage.shine(*stage.LIGHT_ON_GROUND)
        ground.visible_camera, ground.is_shadow_catcher = True, True
        for o in things:
            o.visible_camera = False
        size = s.render.resolution_x, s.render.resolution_y
        s.render.resolution_x, s.render.resolution_y = round((x1 - x0) * small(m)), round((y1 - y0) * small(m))
        stage.shoot(os.path.join(tmp, "shadow.png"), max(min(24, samples), samples // 2))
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
    if 'front' in only:
        ground.hide_render = True
        for o in things:
            for i in range(len(o.data.materials)):
                o.data.materials[i] = _by_south(h)
        s.view_settings.view_transform = 'Raw'
        s.cycles.use_denoising = False
        s.cycles.pixel_filter_type = 'BOX'
        s.cycles.filter_width = 0.01
        s.render.resolution_x, s.render.resolution_y = round((x1 - x0) * small(m)), round((y1 - y0) * small(m))
        stage.shoot(os.path.join(tmp, 'south.png'), 1)
        z = Image.open(os.path.join(tmp, 'south.png')).convert('RGBA')
        out['front'] = ImageChops.multiply(z.getchannel('R'), z.getchannel('A').point(lambda v: 255 if v > 127 else 0))
    out['smoke'] = list(stage.now.smokes)
    out['folk'], out['doors'] = list(stage.now.folk), list(stage.now.doors)
    out['posts'], out['piles'] = list(stage.now.posts), list(stage.now.piles)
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


def _by_south(depth):
    """Grey by how far south a surface stands: 0 one tile north of the footprint, 255 one tile south of it."""
    m = bpy.data.materials.new('bysouth')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    geo, sep = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ')
    span, glow, out = nt.nodes.new('ShaderNodeMapRange'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    span.inputs['From Min'].default_value, span.inputs['From Max'].default_value = 1, -(depth + 1)
    span.inputs['To Min'].default_value, span.inputs['To Max'].default_value = 1 / 255, 1
    nt.links.new(sep.outputs['Y'], span.inputs[0])
    nt.links.new(span.outputs[0], glow.inputs[0])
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


def look_at(names, samples=int(os.environ.get('NILE_SAMPLES', '12')), ppt=None):
    """A sheet for each model: every state of its first look, then the other looks at work; below, all of
    them at the sizes they have on a phone."""
    os.makedirs(OUT, exist_ok=True)
    for m, wanted in pick(names):
        t = time.time()
        shots, tags = [], []
        ppt = int(os.environ.get('NILE_PPT', '0')) or (96 if m['w'] * m['h'] < 25 else 56)
        all_looks = [(n, l) for n, l in looks(m) if wanted is None or n in wanted]
        for i, (name, look) in enumerate(all_looks):
            kinds = ['work']
            if i == 0 or (m['levels'] and look['variant'] == 0) or wanted:
                kinds = ['work', 'idle'] + (['site0', 'site1', 'site2', 'site3'] if m['site'] else []) + (['hurt'] if m['hurt'] else [])
            if os.environ.get('NILE_STATES'):
                kinds = os.environ['NILE_STATES'].split(',')
            for k in kinds:
                shot = shoot(m, look, k, samples, ppt, ('body', 'shadow', 'flood'))
                shots.append(compose(shot, 'earth'))
                tags.append(f"{name.split('/')[-1] if '/' in name else ''} {k}")
                if k == 'work' and i == 0:
                    shots.append(compose(shot, 'silt', flooded=True))
                    tags.append('flooded')
        w, h = shots[0].size
        cols = min(len(shots), max(2, 1900 // (w + 8)))
        rows = -(-len(shots) // cols)
        small = 2 if ppt > 60 else 1.2
        sheet = Image.new('RGB', (cols * (w + 8), rows * (h + 22) + round(h / small) + 30), (60, 50, 44))
        pen = ImageDraw.Draw(sheet)
        for i, (im, tag) in enumerate(zip(shots, tags)):
            x, y = (i % cols) * (w + 8), (i // cols) * (h + 22)
            sheet.paste(im.convert('RGB'), (x, y + 16))
            pen.text((x + 4, y + 2), tag, fill=(240, 230, 210))
        x = 0
        for im in shots[:max(1, int(cols * small))]:
            s = im.resize((round(w / small), round(h / small)), Image.LANCZOS)
            sheet.paste(s.convert('RGB'), (x, rows * (h + 22) + 20))
            x += round(w / small) + 4
        path = os.path.join(OUT, 'look-' + m['name'] + '.png')
        sheet.save(path)
        print(f"{path}  {len(shots)} pictures  {time.time() - t:.0f} s", flush=True)


def finish(im):
    """The last touch on a finished picture: a trace of sharpness, as a good lens has."""
    alpha = im.getchannel('A')
    out = im.convert('RGB').filter(ImageFilter.UnsharpMask(0.9, 35, 2)).convert('RGBA')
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


def _shade(shot, m, state):
    """How dark the ground is; and under a mat or a paved floor how dark it is on top of that, for those who stand there."""
    if state == 'hurt':         # nobody works in a damaged building, and it has no sheet of heights
        return shot['shadow']
    body = shot['body'].getchannel('A').resize(shot['shadow'].size, Image.BOX)
    return Image.fromarray(lit(*(np.asarray(i) for i in (shot['shadow'], shot['front'], body)), small(m), m['h'], shot['frame'][1]))


def _pack(cells, mode='RGBA'):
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
    sheet = Image.new(mode, (wide, y + row + 2))
    for name, im, _ in cells:
        sheet.paste(im, tuple(at[name][:2]))
    return sheet, at


STATES = ('idle', 'work', 'hurt', 'site0', 'site1', 'site2', 'site3')
SHADE, MUD = (38, 24, 20), (92, 70, 52)


def bake(names, share=None, samples=int(os.environ.get('NILE_SAMPLES', '96'))):
    """The finished pictures of every look, and their entry in the list the game reads.

    For each look: <look>.webp (idle), <look>-work.webp (what changes when it is busy: fire, open doors, laid
    over the idle picture), <look>-hurt.webp, <look>-site0..3.webp; small sheets with the shadows on the ground:
    <look>-low.webp for the idle look, which the busy one throws too, <look>-low2.webp for the others; and
    <look>-front.webp, which tells what stands before what, and so how high everything is and what goes under
    in the flood. A damaged look has no such sheet, and a damaged great work is shown by mud at its foot: for
    these two the strip that stands under flood water lies beside the shadows.
    People and beasts are not painted: the list says where they stand. A look that fails does not hold up
    the others; the names of those that failed are given back."""
    pictures, listing = (os.path.join(OUT, 'b'), os.path.join(OUT, 'pictures.json')) if 'NILE_OUT' in os.environ else (PICTURES, LISTING)
    os.makedirs(pictures, exist_ok=True)

    def save(im, name, quality=76):         # beside 84 no eye finds the difference at twice the size, and it weighs a third less
        path = os.path.join(pictures, name + '.webp')
        im.save(path, 'WEBP', quality=quality, method=6, alpha_quality=60)
        with open(path, 'rb') as f:
            digest = hashlib.sha256(f.read()).hexdigest()[:6]
        return digest, os.path.getsize(path)

    def make(m, name, look):
        """One look: its pictures saved, its entry for the list given back."""
        t = time.time()
        tag = name.partition('/')[2]
        file = m['name'] + ('-' + tag if tag else '')
        states_of = states_for(m, look)
        rec, near, far, fronts, idle, weight, marks = dict(b={}, smoke=[]), [], [], [], None, 0, ''
        for state in states_of:
            shot = shoot(m, look, state, samples, m['ppt'], painted=False)
            x0, y0 = shot['frame'][0], shot['frame'][1]
            body = finish(shot['body'])
            if state == 'idle':
                idle = body
            if state == 'work':
                body = _changed(body, idle)
                rec['smoke'] = [list(p) for p in shot['smoke']]
                if shot['folk']:
                    rec['folk'] = [list(p) for p in shot['folk']]
                for noted in ('doors', 'posts', 'piles'):
                    if shot[noted]:
                        rec[noted] = [list(p) for p in shot[noted]]
            elif state.startswith('site') and shot['folk']:
                rec.setdefault('folkSite', {})[state] = [list(p) for p in shot['folk']]
            if state == 'idle' or state.startswith('site'):
                box = shot['front'].getbbox()
                if box:
                    fronts.append((state, shot['front'].crop(box), [box[0] + round(x0 * small(m)), box[1] + round(y0 * small(m)), box[2] - box[0], box[3] - box[1]]))
            cut, place = _trim(body, x0, y0, m['ppt'])
            if cut is not None:
                # A building site stands for some weeks of the calendar only, and is packed more tightly.
                digest, size = save(cut, file + ('' if state == 'idle' else '-' + state), 70 if state.startswith('site') else 76)
                marks, weight = marks + digest, weight + size
                rec['b'][state] = place
            if state == 'work':
                continue
            sheet = near if state == 'idle' else far
            sheet.append(('shade-' + state,) + _trim(_mask(_shade(shot, m, state), SHADE), x0, y0, small(m)))
            if state == 'hurt' or (state == 'idle' and m['steps']):
                wet = shot['flood'].resize(shot['shadow'].size, Image.BILINEAR)
                sheet.append(('flood-' + state,) + _trim(_mask(wet, MUD), x0, y0, small(m)))
        for key, cells in (('low', near), ('low2', far)):
            sheet, at = _pack(cells)
            if sheet is not None:
                digest, size = save(sheet, file + '-' + key, 64)
                marks, weight = marks + digest, weight + size
                rec[key] = at
        sheet, at = _pack(fronts, 'L')
        if sheet is not None:
            path = os.path.join(pictures, file + '-front.webp')
            sheet.convert('RGB').save(path, 'WEBP', lossless=True, quality=100, method=6)
            with open(path, 'rb') as f:
                marks += hashlib.sha256(f.read()).hexdigest()[:6]
            weight += os.path.getsize(path)
            rec['front'] = at
        rec['v'] = hashlib.sha256(marks.encode()).hexdigest()[:8]
        print(f"{name}  {len(states_of)} states  {weight / 1024:.0f} KB  {time.time() - t:.0f} s", flush=True)
        return rec

    failed = []
    for m, wanted in pick(names, share):
        entry = dict(w=m['w'], h=m['h'], ppt=m['ppt'], small=small(m), variants=m['variants'], levels=list(m['levels']), facings=list(m['facings']), steps=list(m['steps']), looks={})
        for name, look in looks(m):
            if wanted is not None and name not in wanted:
                continue
            try:
                entry['looks'][name.partition('/')[2]] = make(m, name, look)
            except Exception:       # one look that fails must not cost the others, but it is never passed over in silence
                traceback.print_exc(file=sys.stdout)
                failed.append(name)
        if entry['looks']:
            note(listing, m['name'], entry, wanted is not None, {n.partition('/')[2] for n, _ in looks(m)})
    return failed


def states_for(m, look):
    """The states one look is photographed in."""
    out = ['idle', 'work']
    if m['hurt']:
        out.append('hurt')
    if m['site'] and look['level'] in (0, 1) and look['step'] == 0:
        out += STATES[3:]
    return out


def check(names, share=None):
    """Builds every look in every state and takes no pictures: the names of those that cannot be built."""
    failed, count, t = [], 0, time.time()
    for m, wanted in pick(names, share):
        for name, look in looks(m):
            for state in states_for(m, look) if wanted is None or name in wanted else ():
                stage.now.painted = False
                count += 1
                try:
                    build(m, look, state)
                except Exception:
                    traceback.print_exc(file=sys.stdout)
                    failed.append(name + ' ' + state)
    print(count, 'states built,', len(failed), 'failed,', round(time.time() - t), 's')
    return failed


def pick(names, share=None):
    """[(model, None or the set of looks asked for), ...]"""
    if share:                             # whole looks, dealt out by their weight
        k, of = (int(v) for v in share.split('/'))
        piles = [[0.0, []] for _ in range(of)]
        every = [(name, m['w'] * m['h'] * (m['ppt'] / 128) ** 2 + 4) for m, w in pick(names) for name, _ in looks(m) if w is None or name in w]
        for name, weight in sorted(every, key=lambda e: (-e[1], e[0])):
            pile = min(piles, key=lambda p: p[0])
            pile[0] += weight
            pile[1].append(name)
        names = piles[k - 1][1]
        if not names:
            return []
    out = {}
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
            print(f"{HOME_OF[name]:12} {name:16} {m['w']}x{m['h']}  {' '.join(n.partition('/')[2] or '-' for n, _ in looks(m))}")
    elif sys.argv[1] == 'look':
        look_at(sys.argv[2:])
    elif sys.argv[1] in ('bake', 'check'):
        args = sys.argv[2:]
        part = args.pop(args.index('--share') + 1) if '--share' in args else None
        lost = {'bake': bake, 'check': check}[sys.argv[1]]([a for a in args if a != '--share'], part)
        if lost:
            sys.exit('FAILED: ' + ', '.join(lost))
    else:
        sys.exit(__doc__)
