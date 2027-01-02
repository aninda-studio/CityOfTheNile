# SPDX-License-Identifier: GPL-3.0-or-later
"""The stage: light, camera, the states a building is shown in, and the taking of pictures.

A model is a function that builds one thing. It is run once for every state (idle, working, building
site, damaged), and the kit leaves out what does not belong to that state, so a model describes the
finished, busy building once and gets the other pictures for nothing:

    @model('potter', 2, 2, variants=2)
    def potter():
        walls(0.2, 0.3, 0.9, 0.8, 0.5, 'mud', door=(0.5, 0.18, 0.3))
        with fragile():                 # torn away when the building is damaged
            awning(...)
        with working():                 # only while people work here
            person(...)
"""
import contextlib
import math
import os
import random
import time

import bpy
from mathutils import Vector

LIFT = 0.78              # how far one tile of height goes up the screen (docs/design/notes/pictures.md)

# Light: the sun stands in the west-south-west, so it runs to the right and a little up the screen.
# Tops are bright, south faces are lit from the side and show their relief, shadows fall to the right.
SUN_AZIMUTH = 33
SUN_HEIGHT = 46
# Sun and sky of an average day: 0.35 of the light on level ground came from the sky in twelve years of measuring at Cairo
# (Robaa 2006, https://doi.org/10.1002/joc.1349). With less, whatever lies in the shade of a wall turns black.
LIGHT = (3.6, 0.50)
# The same when shadows on the ground are taken: how dark they are the game decides (`SKYLIGHT` in its shaders), for this light.
LIGHT_ON_GROUND = (3.9, 0.31)

MODELS = {}


class Now:
    """What is being built at this moment."""
    model = None
    state = 'work'      # idle, work, site0..site3, hurt
    variant = 0
    facing = 'e'        # side on which the water lies, for buildings on a bank
    level = 0
    at = 1.0            # growth or progress, 0 to 1, or stages for a great work
    tag = ['solid']
    flip = None         # width about which everything is mirrored, or None
    objects = {}
    masses = []         # standing solids: (x, y, w, d, h, stone)
    feet = []           # the same with a mark for round ones, for the mud at the foot of walls
    smokes = []
    folk = []           # places where people and beasts are: (x, y, z, face, act, who, thing)
    doors = []          # middles of sills: (x, y)
    posts = []          # stakes to which a boat can be tied: (x, y, height of the rope round them)
    piles = []          # places for goods that come and go: (x, y, w, d)
    kept = []           # places that are low enough to tread on and that nobody treads on: (x, y, w, d, oval)
    drums = []          # those of the masses that are round bins of brick and rise as rings on a building site
    vaults = {}         # those of the masses that lie under a vault of brick, and the height of the floor below it
    pits = []           # outlines of holes dug into the ground: lists of (x, y)
    painted = True      # paint people and beasts into the picture (a modeller's look), or only note their places


now = Now()


def model(name, w, h, ppt=128, variants=1, facings=(), levels=(), steps=(), site=True, hurt=True, margin=(0.35, 1.2, 1.5, 0.35), z=0.0, uneven=1.0):
    """Registers a model. `w`, `h`: footprint in tiles. `ppt`: picture pixels a tile. `variants`: looks
    kept for variety. `facings`: sides the water may lie on. `levels`: ranks of a home. `steps`: points
    of growth or of a great work's progress to take pictures at. `margin`: room round the footprint for
    the picture (west, north, east, south); pictures are trimmed, so give plenty. `site`: 'own' for what is
    not built of brick or stone: the kit lays out no bricks, scaffolds or builders, the model does. `uneven`: how far its lines
    stray, 1 for mud brick, about 0.25 for good masonry."""
    def keep(fn):
        MODELS[name] = dict(name=name, fn=fn, w=w, h=h, ppt=ppt, variants=variants, facings=tuple(facings),
                            levels=tuple(levels), steps=tuple(steps), site=site, hurt=hurt, margin=margin, uneven=uneven)
        return fn
    return keep


# ---------------------------------------------------------------- what a model may ask

def state():
    return now.state


def building():
    """0 to 3 on a building site, else None."""
    return int(now.state[4]) if now.state.startswith('site') else None


def variant():
    """Which of the looks is being made, from 0."""
    return now.variant


def facing():
    """The side the water lies on: 'w', 'e', 's' or 'n'."""
    return now.facing


def level():
    """The rank of the home, 1 to 5."""
    return now.level


def growth():
    """How far it has grown, 0 to 1 (date grove)."""
    return now.at


def stage_at():
    """How far a great work has come: stages finished plus the share of the present one (2.5: half-way
    through the third)."""
    return now.at


def rng(salt=0):
    """Fixed chance: the same numbers every time for this model, variant and salt."""
    return scatter(f"{now.model and now.model['name']}/{now.variant}/{now.level}/{salt}")


def scatter(seed):
    return random.Random(str(seed))


def smoke(x, y, z, size=1.0):
    """A place where smoke rises while the building works. The game draws the smoke, so that it moves."""
    if now.state == 'work':
        x = x if now.flip is None else now.flip - x
        now.smokes.append((round(x, 3), round(y, 3), round(z, 3), round(size, 2)))


def tide():
    """Height of the flood mud on walls: only on a damaged building."""
    return 0.2 if now.state == 'hurt' else 0.0


# ---------------------------------------------------------------- what belongs to which state

SHOWN = {
    'solid': ('idle', 'work', 'site', 'hurt'),   # walls, floors, stairs: rise with the building site
    'core': ('idle', 'work', 'hurt'),            # roofs, inside of walls: not on a site
    'paving': ('idle', 'work', 'site', 'hurt'),  # floors and basins that lie on the ground: whole from the first
    'item': ('idle', 'work', 'hurt'),            # jars, tools, stores
    'litter': ('idle', 'work', 'hurt'),          # what lies so thick that one walks on it: the ash of a bakery, a rubbish heap
    'fragile': ('idle', 'work'),                 # awnings, poles, plants: gone when damaged
    'work': ('work',),                           # people, fires, open doors
    'site': ('site',),                           # scaffolding, heaps of brick
    'wreck': ('hurt',),                          # rubble
}


@contextlib.contextmanager
def _tagged(tag):
    now.tag.append(tag)
    try:
        yield
    finally:
        now.tag.pop()


def core():
    """Roofs, floors above the ground, the solid inside of walls. Left out on a building site."""
    return _tagged('core')


def paving():
    """Floors, basins, beds: lie on the ground and are there from the first day of the site."""
    return _tagged('paving')


def item():
    """Loose things: jars, tools, stores. Left out on a building site."""
    return _tagged('item')


def litter():
    """Ash and rubbish that have grown into the ground people walk on. Left out on a building site."""
    return _tagged('litter')


def fragile():
    """Awnings, mats, poles, plants. Left out on a building site and when the building is damaged."""
    return _tagged('fragile')


def working():
    """People, beasts at work, fires, goods in hand. Shown only while the building works."""
    return _tagged('work')


def only(tag):
    return _tagged(tag)


def wanted():
    s = 'site' if now.state.startswith('site') else now.state
    return s in SHOWN[now.tag[-1]]


def register(o):
    now.objects.setdefault(now.tag[-1], []).append(o)


def mass(x, y, w, d, h, stone=False, round=False, vault=None):
    """Notes a standing solid, for scaffolding, for the damaged look and for the washed-down mud at its foot. `vault`: it lies
    under a vault of brick, and this is the height of the floor that is seen where the vault has fallen in."""
    if now.tag[-1] in ('solid', 'core'):
        x = x if now.flip is None else now.flip - x - w
        now.masses.append((x, y, w, d, h, stone))
        if round and now.tag[-1] == 'core':
            now.drums.append(now.masses[-1])
        if vault is not None:
            now.vaults[now.masses[-1]] = vault
        now.feet.append((x, y, w, d, h, stone, round))


def place(x, y, z, face, act, who, thing=''):
    """Notes where somebody stands or works, for the game to put a living figure there (contract 1 of
    docs/design/notes/living-town.md). `face` in degrees, 0 east, 90 south. True if nothing is to be painted."""
    if now.tag[-1] not in ('work', 'site'):
        return False                        # a statue, or a figure that is part of the building
    if now.flip is not None:
        x, face = now.flip - x, 180 - face
    now.folk.append((round(x, 2), round(y, 2), round(z, 2), round(face) % 360, act, who, thing or ''))
    return not now.painted


def door(x, y, z=0.0):
    """Notes the middle of a sill at which people go in and out. The first one noted is the main door."""
    if now.tag[-1] in ('solid', 'core') and z < 0.06:
        now.doors.append((round(x if now.flip is None else now.flip - x, 2), round(y, 2)))


def post(x, y, z):
    """Notes a stake to which the game may tie a boat, and how high the rope goes round it."""
    now.posts.append((round(x if now.flip is None else now.flip - x, 3), round(y, 3), round(z, 3)))


def pile(x, y, w, d):
    """Notes a free place on which goods lie that come and go. Nothing is painted there: the game puts them down."""
    now.piles.append((round(x if now.flip is None else now.flip - x - w, 2), round(y, 2), round(w, 2), round(d, 2)))


def keep_off(x, y, w, d, round=False):
    """Notes what is built no higher than a step and is yet no place to tread on: a bank with hot vats in it, a clay pit, a
    grave, a bed of onions. `round`: an oval that fills the box. floors.py asks for it."""
    if wanted():
        now.kept.append((x if now.flip is None else now.flip - x - w, y, w, d, round))


def dig(outline):
    """Opens the ground inside an outline [(x, y), ...], so that what lies below z = 0 is lit and seen (water-holes,
    trenches). Line the hole yourself: `terrain` in shapes.py makes the sides and the bottom."""
    now.pits.append([(x if now.flip is None else now.flip - x, y) for x, y in outline])


@contextlib.contextmanager
def mirrored(yes=True):
    """Everything built inside is laid out the other way round, west for east, about the middle of the
    footprint. The light is not mirrored, so the picture is a true second look: `with mirrored(variant() == 1):`."""
    before = now.flip
    if yes:
        now.flip = now.model['w'] if before is None else None
    try:
        yield
    finally:
        now.flip = before


# ---------------------------------------------------------------- scene

def fresh():
    from . import materials
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials.forget()
    now.objects, now.tag, now.flip = {}, ['solid'], None
    now.masses, now.feet, now.smokes, now.folk, now.doors, now.posts, now.piles, now.kept, now.drums, now.pits = [], [], [], [], [], [], [], [], [], []
    now.vaults = {}
    s = bpy.context.scene
    r, c = s.render, s.cycles
    r.engine = 'CYCLES'
    c.device = 'CPU'
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 3, 2
    c.transparent_max_bounces = 16
    c.seed = 11
    r.film_transparent = True
    r.use_persistent_data = False
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    r.image_settings.color_depth = '8'
    s.view_settings.view_transform = os.environ.get('NILE_VIEW', 'Khronos PBR Neutral')
    threads = int(os.environ.get('NILE_THREADS', '0'))
    if threads:
        r.threads_mode, r.threads = 'FIXED', threads
    _light(s)


def _light(s):
    w = bpy.data.worlds.new('sky')
    s.world = w
    w.use_nodes = True
    nodes = w.node_tree.nodes
    bg = next((n for n in nodes if n.type == 'BACKGROUND'), None)
    if bg is None:
        bg = nodes.new('ShaderNodeBackground')
        out = nodes.new('ShaderNodeOutputWorld')
        w.node_tree.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs[0].default_value = (0.70, 0.82, 1.0, 1)
    lamp = bpy.data.lights.new('sun', 'SUN')
    lamp.color, lamp.angle = (1.0, 0.915, 0.78), math.radians(1.1)
    o = bpy.data.objects.new('sun', lamp)
    shine(*LIGHT)
    bpy.context.collection.objects.link(o)
    a, e = math.radians(SUN_AZIMUTH), math.radians(SUN_HEIGHT)
    run = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), -math.sin(e)))
    o.rotation_euler = run.to_track_quat('-Z', 'Y').to_euler()


def shine(sun, sky):
    """How strong the sun and the sky are."""
    bpy.data.lights['sun'].energy = sun
    nodes = bpy.context.scene.world.node_tree.nodes
    next(n for n in nodes if n.type == 'BACKGROUND').inputs[1].default_value = sky
    if 'above' in nodes:                            # the ground is open somewhere: see _no_sky_below
        nodes['above'].inputs[1].default_value = sky


def frame(x0, y0, x1, y1, ppt):
    """Points the camera so that the picture shows x0..x1 by y0..y1 (tiles; y down the screen).

    The camera looks down at an angle that moves a thing one tile high LIFT tiles up the screen; the
    picture is then stretched upright so that the ground is true to the game's square tiles."""
    s = bpy.context.scene
    down = math.atan2(1, LIFT)      # how steeply it looks: 45 degrees for LIFT 1, 90 for a plan
    cam = bpy.data.cameras.new('cam')
    cam.type, cam.sensor_fit, cam.ortho_scale, cam.clip_end = 'ORTHO', 'HORIZONTAL', x1 - x0, 400
    o = bpy.data.objects.new('cam', cam)
    bpy.context.collection.objects.link(o)
    look = Vector((0, math.cos(down), -math.sin(down)))
    o.location = Vector(((x0 + x1) / 2, -(y0 + y1) / 2, 0)) - look * 120
    o.rotation_euler = (math.pi / 2 - down, 0, 0)
    s.camera = o
    s.render.pixel_aspect_x, s.render.pixel_aspect_y = 1 / math.sin(down), 1
    s.render.resolution_x, s.render.resolution_y = round((x1 - x0) * ppt), round((y1 - y0) * ppt)
    s.render.resolution_percentage = 100


def ground(tone='earth'):
    """The ground: throws light back up on walls, catches shadows, and is never seen itself."""
    from .materials import M
    me = bpy.data.meshes.new('ground')
    me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(M(tone))
    o = bpy.data.objects.new('ground', me)
    bpy.context.collection.objects.link(o)
    if now.pits:
        _open(me)
        _no_sky_below()
    return o


def _no_sky_below():
    """Under the ground it is dark: otherwise the sky would shine into a pit from beneath."""
    nt = bpy.context.scene.world.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    way, part, up = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMath')
    up.operation, up.inputs[1].default_value = 'GREATER_THAN', 0.0
    strong = nt.nodes.new('ShaderNodeMath')
    strong.name, strong.operation, strong.inputs[1].default_value = 'above', 'MULTIPLY', bg.inputs[1].default_value
    nt.links.new(way.outputs['Generated'], part.inputs[0])
    nt.links.new(part.outputs['Z'], up.inputs[0])
    nt.links.new(up.outputs[0], strong.inputs[0])
    nt.links.new(strong.outputs[0], bg.inputs[1])


def _open(me):
    """Cuts the dug holes out of the ground."""
    from mathutils.geometry import delaunay_2d_cdt
    rim = [(-60, -60), (60, -60), (60, 60), (-60, 60)]
    points, rings = [Vector(p) for p in rim], [list(range(4))]
    for pit in now.pits:
        rings.append(list(range(len(points), len(points) + len(pit))))
        points += [Vector((x, -y)) for x, y in pit]
    edges = [(r[i], r[(i + 1) % len(r)]) for r in rings for i in range(len(r))]
    v, _, f, _, _, _ = delaunay_2d_cdt(points, edges, [], 0, 1e-6)

    def inside(p, ring):
        hit = False
        for i in range(len(ring)):
            (ax, ay), (bx, by) = ring[i], ring[i - 1]
            if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
                hit = not hit
        return hit
    pits = [[(x, -y) for x, y in pit] for pit in now.pits]
    keep = [t for t in f if not any(inside(sum((v[k] for k in t), Vector((0, 0))) / len(t), pit) for pit in pits)]
    me.clear_geometry()
    me.from_pydata([(p[0], p[1], 0) for p in v], [], keep)


def shoot(path, samples):
    s = bpy.context.scene
    s.cycles.samples = samples
    s.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t


def everything():
    return [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name != 'ground']


def join_all():
    """One object for the whole model: quicker to render than hundreds. A second one for the films that lie on the ground
    (trodden earth, ash, washed-down mud): they throw no shadow, and no corner is darkened by them."""
    solids, films = [o for o in everything() if o.visible_shadow], [o for o in everything() if not o.visible_shadow]
    _join('whole', solids)
    _join('films', films)


def _join(name, parts):
    if len(parts) < 2:
        return
    dark, spread = parts[0].visible_shadow, all(o.visible_diffuse for o in parts)
    dep = bpy.context.evaluated_depsgraph_get()
    import bmesh
    mats, slot, verts = [], {}, []
    bm = bmesh.new()
    for o in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dep))
        start = len(bm.faces)
        me.transform(o.matrix_world)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        table = []
        for m in (o.data.materials if len(o.data.materials) else [None]):
            if m not in slot:
                slot[m] = len(mats)
                mats.append(m)
            table.append(slot[m])
        for f in bm.faces[start:]:
            f.material_index = table[min(f.material_index, len(table) - 1)]
        bpy.data.meshes.remove(me)
    whole = bpy.data.meshes.new(name)
    bm.to_mesh(whole)
    bm.free()
    for m in mats:
        whole.materials.append(m)
    for o in parts:
        bpy.data.objects.remove(o, do_unlink=True)
    o = bpy.data.objects.new(name, whole)
    o.visible_shadow, o.visible_diffuse = dark, spread
    bpy.context.collection.objects.link(o)
