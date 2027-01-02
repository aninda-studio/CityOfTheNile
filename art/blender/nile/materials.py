# SPDX-License-Identifier: GPL-3.0-or-later
"""What things are made of. `M('mud')` gives a finished material; the same name always gives the same one.

A lit flat top shows about the colour named here; upright faces and shade come out darker by themselves,
so never darken a colour by hand to "shade" it. Age comes by itself too: splashes and damp at the foot of
walls, streaks below their tops, dust on everything level, worn paint.
"""
import bpy

from . import stage


def _linear(hexa):
    h = hexa.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


# name: base, shade, light, then options. The three tones are mixed in soft patches.
#   kind    how it ages: 'earth' (mud brick, mud coat), 'plaster', 'stone', 'paint' (worn away in places), '' (does not)
#   grain   size of the patches and of the fine grain (higher is finer)
#   bump    how rough the surface is
#   bricks  (length, height, joint, strength) draws courses on upright faces
#   fibre   'x', 'y' or 'z' stretches the grain that way (planks, reeds)
#
# The colours are those of real things in sunlight, not of paint. An Egyptian house brick of about
# 30 by 15 by 8 cm is 0.066 by 0.018 tile on the face of a wall.
TABLE = {
    # walls and ground
    'mud': dict(base='#a38c6d', shade='#867057', light='#baa585', kind='earth', bricks=(0.068, 0.0195, 0.0026, 0.42), bump=0.6),
    'mudplain': dict(base='#ae9879', shade='#927c60', light='#c4b091', kind='earth', bump=0.5),
    'mudroof': dict(base='#b9a383', shade='#9f8967', light='#ccb898', kind='earth', bump=0.6),
    'mudfoot': dict(base='#a68a65', shade='#8b6f4e', light='#b99e7a', bump=0.7),
    'muddark': dict(base='#7d6549', shade='#644e37', light='#94795a', kind='earth', bump=0.55),
    'mudwet': dict(base='#54453a', shade='#3f332a', light='#685749', bump=0.4, rough=0.4),
    'plaster': dict(base='#e2d8c2', shade='#c9ba9d', light='#eee6d6', kind='plaster', bump=0.25),
    'plasterwarm': dict(base='#d8c39d', shade='#bfa67d', light='#e5d3b3', kind='plaster', bump=0.3),
    'limestone': dict(base='#d8ccb1', shade='#bfae8e', light='#e7ddc8', kind='stone', bricks=(0.26, 0.12, 0.005, 0.36), bump=0.35),
    'limeplain': dict(base='#dcd1b8', shade='#c4b495', light='#eae1cd', kind='stone', bump=0.3),
    'limerough': dict(base='#cbb994', shade='#a99570', light='#ddceae', kind='stone', bump=0.8),
    'corestone': dict(base='#c2a878', shade='#a18659', light='#d5bf94', kind='stone', bricks=(0.2, 0.1, 0.010, 0.45), bump=0.8),
    'sandstone': dict(base='#cda776', shade='#b1895a', light='#dcbb8f', kind='stone', bricks=(0.28, 0.12, 0.005, 0.26), bump=0.35),
    'granite': dict(base='#a2706a', shade='#7f524e', light='#ba8d85', kind='stone', bump=0.35, speckle=0.5),
    'basalt': dict(base='#494643', shade='#353230', light='#5d5955', kind='stone', bump=0.35),
    'earth': dict(base='#b89b74', shade='#9f815b', light='#cbb18c', bump=0.6),
    'silt': dict(base='#4b3c30', shade='#352920', light='#604e40', bump=0.7),
    'sand': dict(base='#d9bf8e', shade='#c6a975', light='#e6d2aa', bump=0.5),
    'rock': dict(base='#c0a47b', shade='#9d815a', light='#d5bc95', kind='stone', bump=0.9),
    'clay': dict(base='#83694f', shade='#66503b', light='#9b8165', bump=0.45),
    # made things
    'pot': dict(base='#b1684a', shade='#8f5037', light='#c68365', bump=0.15, rough=0.75),
    'potpale': dict(base='#d0b48c', shade='#b99b72', light='#e0c9a7', bump=0.15, rough=0.75),
    'potblack': dict(base='#3d2d26', shade='#2a1e19', light='#523f35', bump=0.1, rough=0.5),
    'wood': dict(base='#8c6a48', shade='#6c4e33', light='#a98763', bump=0.4, fibre='x'),
    'woodup': dict(base='#8c6a48', shade='#6c4e33', light='#a98763', bump=0.4, fibre='z'),
    'woodpale': dict(base='#bd9b6d', shade='#a07e52', light='#d2b48b', bump=0.35, fibre='x'),
    'trunk': dict(base='#7b6650', shade='#5c4a38', light='#98836b', bump=1.0, fibre='z'),
    'reed': dict(base='#b9a06a', shade='#957c4a', light='#d0ba8a', bump=0.7, fibre='y'),
    'reedx': dict(base='#b9a06a', shade='#957c4a', light='#d0ba8a', bump=0.7, fibre='x'),
    'reedgreen': dict(base='#7f8a4c', shade='#606b36', light='#9ba56a', bump=0.6, fibre='y'),
    'thatch': dict(base='#a9905c', shade='#836c40', light='#c2aa77', bump=1.0, fibre='z'),
    'rope': dict(base='#ab9066', shade='#896f49', light='#c3aa82', bump=0.6),
    'basket': dict(base='#b8965a', shade='#957340', light='#cfb07a', bricks=(0.03, 0.018, 0.004, 0.45), bump=0.6),
    'linen': dict(base='#ece4d2', shade='#d5c9b0', light='#f7f1e5', bump=0.12),
    'bread': dict(base='#bd874d', shade='#9b6a36', light='#d3a36c', bump=0.35),
    'grain': dict(base='#d0a955', shade='#b38a3a', light='#e2c27a', bump=0.9),
    'hide': dict(base='#a98360', shade='#8a6747', light='#c19d7b', bump=0.2),
    'fish': dict(base='#8c9ea2', shade='#697d83', light='#bcc8c8', bump=0.1, rough=0.35),
    'copper': dict(base='#c17a4c', shade='#9b5c36', light='#dc9a6d', bump=0.08, rough=0.36, metal=0.8),
    'gold': dict(base='#e2b64a', shade='#c2922c', light='#f6d47c', bump=0.04, rough=0.26, metal=0.9),
    'charcoal': dict(base='#2d2522', shade='#1d1715', light='#413631', bump=0.8),
    'dark': dict(base='#2a1f17', shade='#1f1610', light='#35281e', bump=0.1),
    'papyrus': dict(base='#dccb9c', shade='#c5b17a', light='#eaddb9', bump=0.15, fibre='x'),
    # pigments, a little worn
    'red': dict(base='#a3462c', shade='#873721', light='#b75c41', kind='paint', bump=0.1),
    'blue': dict(base='#33608f', shade='#294e76', light='#4a77a5', kind='paint', bump=0.1),
    'turquoise': dict(base='#4a9c95', shade='#3c817b', light='#68b0a9', kind='paint', bump=0.1),
    'green': dict(base='#4a805c', shade='#3b694b', light='#639674', kind='paint', bump=0.1),
    'yellow': dict(base='#c99b45', shade='#ad8132', light='#d9b166', kind='paint', bump=0.1),
    'black': dict(base='#2a211b', shade='#1d1612', light='#3a2f27', kind='paint', bump=0.1),
    'white': dict(base='#f1ebdd', shade='#ddd2bd', light='#faf6ec', kind='paint', bump=0.08),
    # bodies
    'skin0': dict(base='#8e6447', shade='#7a5339', light='#a0775a', bump=0.03, rough=0.55),
    'skin1': dict(base='#785038', shade='#66422d', light='#8a6249', bump=0.03, rough=0.55),
    'skin2': dict(base='#a07a5a', shade='#8b6749', light='#b28d6e', bump=0.03, rough=0.55),
    'skin3': dict(base='#62422f', shade='#523525', light='#745241', bump=0.03, rough=0.55),
    'horn': dict(base='#b9a98c', shade='#8f8064', light='#d3c7ae', bump=0.1, rough=0.5),
    'beak': dict(base='#c9793b', shade='#a9602b', light='#dc9459', bump=0.05, rough=0.5),
    'hair': dict(base='#211a16', shade='#151010', light='#332a24', bump=0.25, rough=0.6),
    # growing things; `through`: share of the light that shines through a leaf
    'leaf': dict(base='#72843f', shade='#56672e', light='#94a55f', bump=0.1, grain=40, through=0.3, rough=0.6),
    'leafdark': dict(base='#5a6c3c', shade='#445329', light='#75874f', bump=0.1, grain=40, through=0.25, rough=0.6),
    'leafdry': dict(base='#a18c60', shade='#7f6b46', light='#bba67c', bump=0.1, grain=40, through=0.15),
    'fig': dict(base='#7f8c4b', shade='#626e36', light='#a3ae6c', bump=0.1, grain=40, through=0.3, rough=0.55),
    'figdark': dict(base='#5f6e3b', shade='#485528', light='#7c8a50', bump=0.1, grain=40, through=0.22, rough=0.55),
    'acacia': dict(base='#7e8758', shade='#636c41', light='#a0a879', bump=0.1, grain=40, through=0.3, rough=0.7),
    'acaciadry': dict(base='#8c8557', shade='#6f693f', light='#a8a174', bump=0.1, grain=40, through=0.25),
    'willow': dict(base='#74824f', shade='#59673a', light='#95a26f', bump=0.1, grain=40, through=0.3),
    'tamarisk': dict(base='#7e876a', shade='#646d52', light='#9ca487', bump=0.1, grain=40, through=0.25),
    'palm': dict(base='#72815a', shade='#566545', light='#96a37f', bump=0.05, grain=40, through=0.25, rough=0.5),
    'palmrib': dict(base='#9aa06b', shade='#7c8250', light='#b5b98a', bump=0.1),
    'papyrusgreen': dict(base='#6a8040', shade='#4f642d', light='#869b5a', bump=0.1, grain=30, through=0.2),
    'papyrushead': dict(base='#93a052', shade='#75833b', light='#b2ba74', bump=0.05, grain=40, through=0.4),
    'plume': dict(base='#a5896a', shade='#836a4e', light='#c1a88a', bump=0.1, grain=40, through=0.3),
    'bark': dict(base='#5f4d3d', shade='#45372b', light='#7b6754', bump=1.0, fibre='z'),
    'barkpale': dict(base='#94835f', shade='#756548', light='#ad9d7b', bump=0.8, fibre='z'),
    'datesripe': dict(base='#5f341e', shade='#442213', light='#7e4a2c', bump=0.3, rough=0.6),
    'dates': dict(base='#9a5327', shade='#7a3c17', light='#ba703f', bump=0.3),
    'water': dict(base='#46584f', shade='#33423c', light='#627365', bump=0.25, rough=0.12, grain=6),     # river water standing in a vessel: green-brown, the sky lies on it
    'sill': dict(base='#bfb091', shade='#9c8b69', light='#d3c7aa', bump=0.6, grain=20, speckle=0.3),      # a threshold of limestone, worn and full of dust
}

_made = {}


def forget():
    _made.clear()


def colour(name):
    """The linear colour of a material's base tone."""
    return _linear(TABLE[name]['base'])


def custom(name, **how):
    """A material of your own, made the same way as those in TABLE. Give base, shade and light tones."""
    if name not in TABLE:
        TABLE[name] = how
    return M(name)


def M(name):
    if name in _made:
        return _made[name]
    _made[name] = _build(name, **TABLE[name])
    return _made[name]


def faded(m, gently=False):
    """The same material where the mesh's own number `share` is high, and nothing where it is low; the line between
    wanders and is broken, as where one ground runs out over another. `gently`: there is no line at all, it grows
    thinner and thinner, as blown sand does between the stones of the desert."""
    name = m.name + ('~thin' if gently else '~faded')
    if name in _made:
        return _made[name]
    c = _made[name] = m.copy()
    c.name = name
    nodes, link = c.node_tree.nodes, c.node_tree.links.new
    out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
    seen = out.inputs[0].links[0].from_socket
    share, where, grain = nodes.new('ShaderNodeAttribute'), nodes.new('ShaderNodeNewGeometry'), nodes.new('ShaderNodeTexNoise')
    share.attribute_name = 'share'
    grain.inputs['Scale'].default_value, grain.inputs['Detail'].default_value = 34, 6
    link(where.outputs['Position'], grain.inputs['Vector'])
    line, cut = nodes.new('ShaderNodeMath'), nodes.new('ShaderNodeMapRange')
    line.operation, line.inputs[1].default_value = 'MULTIPLY_ADD', 0.9
    link(grain.outputs['Fac'], line.inputs[0])
    link(share.outputs['Fac'], line.inputs[2])
    cut.inputs['From Min'].default_value, cut.inputs['From Max'].default_value = (0.55, 1.40) if gently else (0.86, 1.04)
    link(line.outputs[0], cut.inputs[0])
    clear, both = nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeMixShader')
    if gently:                                      # and where the share is nothing there is nothing, whatever the grain says
        most, less = nodes.new('ShaderNodeMath'), nodes.new('ShaderNodeMath')
        most.operation, most.inputs[1].default_value = 'MULTIPLY', 3.0
        less.operation = 'MINIMUM'
        link(share.outputs['Fac'], most.inputs[0])
        link(cut.outputs[0], less.inputs[0])
        link(most.outputs[0], less.inputs[1])
        link(less.outputs[0], both.inputs[0])
    else:
        link(cut.outputs[0], both.inputs[0])
    link(clear.outputs[0], both.inputs[1])
    link(seen, both.inputs[2])
    link(both.outputs[0], out.inputs[0])
    return c


def _build(name, base, shade, light, grain=14.0, bump=0.3, bricks=None, fibre=None, rough=0.88, metal=0.0, speckle=0.0, kind='', through=0.0, spots=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nodes, link = nt.nodes, nt.links.new
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    skin = nodes.new('ShaderNodeBsdfPrincipled')
    link(skin.outputs[0], out.inputs[0])
    skin.inputs['Roughness'].default_value = rough
    skin.inputs['Metallic'].default_value = metal
    skin.inputs['Specular IOR Level'].default_value = 0.25
    geo = nodes.new('ShaderNodeNewGeometry')
    place = geo.outputs['Position']

    def math_(op, a, b=None, c=None):
        n = nodes.new('ShaderNodeMath')
        n.operation = op
        for k, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            else:
                link(v, n.inputs[k])
        return n.outputs[0]

    def span(v, a, b, low=0.0, high=1.0):
        """v from a..b to low..high, held at the ends."""
        n = nodes.new('ShaderNodeMapRange')
        n.inputs['From Min'].default_value, n.inputs['From Max'].default_value = a, b
        n.inputs['To Min'].default_value, n.inputs['To Max'].default_value = low, high
        link(v, n.inputs[0])
        return n.outputs[0]

    def stretched(sx, sy, sz):
        n = nodes.new('ShaderNodeVectorMath')
        n.operation = 'MULTIPLY'
        n.inputs[1].default_value = (sx, sy, sz)
        link(place, n.inputs[0])
        return n.outputs[0]

    where = stretched(*(0.12 if axis == fibre else 2.2 for axis in 'xyz')) if fibre else place

    def noise(scale, detail, at=None, rough_=0.6):
        n = nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough_
        link(at or where, n.inputs['Vector'])
        return n.outputs['Fac']

    def mixed(amount, a, b, how='MIX'):
        n = nodes.new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', how
        for v, k in ((amount, 0), (a, 6), (b, 7)):
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            elif isinstance(v, tuple):
                n.inputs[k].default_value = v
            else:
                link(v, n.inputs[k])
        return n.outputs[2]

    def times(a, grey):
        """Colour `a` made lighter or darker by the number `grey`."""
        n = nodes.new('ShaderNodeVectorMath')
        n.operation = 'SCALE'
        link(a, n.inputs[0])
        link(grey, n.inputs['Scale'])
        return n.outputs[0]

    patches = noise(grain * 0.27, 4)
    fine = noise(grain * 2.6, 7, rough_=0.68)
    ramp = nodes.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.36, _linear(shade)
    el[1].position, el[1].color = 0.66, _linear(light)
    mid = el.new(0.51)
    mid.color = _linear(base)
    link(math_('ADD', math_('MULTIPLY', patches, 0.62), math_('MULTIPLY', fine, 0.38)), ramp.inputs[0])
    tone = times(ramp.outputs[0], span(fine, 0.3, 0.7, 0.92 - speckle * 0.35, 1.07 + speckle * 0.2))
    relief = fine
    if spots:       # a pied coat: (colour, share left plain, size of the patches: higher is smaller)
        patch = noise(spots[2], 3, place, 0.4)
        tone = mixed(span(patch, spots[1] - 0.012, spots[1] + 0.012), tone, _linear(spots[0]))

    axes = nodes.new('ShaderNodeSeparateXYZ')
    link(place, axes.inputs[0])
    tilt = nodes.new('ShaderNodeSeparateXYZ')
    link(geo.outputs['Normal'], tilt.inputs[0])
    level = math_('ABSOLUTE', tilt.outputs['Z'])
    upright = math_('LESS_THAN', level, 0.7)

    if bricks:
        length, height, joint, strength = bricks
        face = nodes.new('ShaderNodeCombineXYZ')
        link(math_('ADD', axes.outputs['X'], axes.outputs['Y']), face.inputs[0])
        link(axes.outputs['Z'], face.inputs[1])
        course = nodes.new('ShaderNodeTexBrick')
        for key, v in (('Scale', 1), ('Brick Width', length), ('Row Height', height), ('Mortar Size', joint), ('Mortar Smooth', 0.7)):
            course.inputs[key].default_value = v
        k = 1 - strength
        course.inputs['Color1'].default_value = (1.04, 1.04, 1.04, 1)
        course.inputs['Color2'].default_value = (1 - strength * 0.55,) * 3 + (1,)
        course.inputs['Mortar'].default_value = (k, k, k, 1)
        link(face.outputs[0], course.inputs['Vector'])
        # the courses show in patches, where the coat of mud has worn; stone shows them everywhere
        bare = noise(2.3, 5, place, 0.62)
        worn = math_('MULTIPLY', span(bare, 0.50, 0.60, 0.10) if kind == 'earth' else span(patches, 0.40, 0.56, 0.6), upright)
        tone = mixed(worn, tone, course.outputs['Color'], 'MULTIPLY')
        relief = math_('ADD', math_('MULTIPLY', fine, 0.7), math_('MULTIPLY', math_('MULTIPLY', course.outputs['Fac'], worn), -0.6))

    if kind in ('earth', 'plaster', 'stone'):
        # streaks where rain and dust have run down
        run = noise(1.0, 5, stretched(17, 17, 1.6))
        depth = {'earth': (0.86, 1.06), 'plaster': (0.84, 1.04), 'stone': (0.88, 1.05)}[kind]
        streak = span(run, 0.34, 0.62, *depth)
        tone = mixed(math_('MULTIPLY', upright, 0.85), tone, times(tone, streak))
        # the foot of the wall: splashed, damp, salt-eaten, up to an uneven line
        line = math_('ADD', math_('MULTIPLY', noise(5.5, 5), 0.26), -0.055)
        foot = math_('MULTIPLY', span(math_('SUBTRACT', axes.outputs['Z'], line), -0.035, 0.03, 1.0, 0.0), upright)
        soil = {'earth': '#8d7153', 'plaster': '#a98d69', 'stone': '#b39c78'}[kind]
        tone = mixed(math_('MULTIPLY', foot, {'earth': 0.55, 'plaster': 0.62, 'stone': 0.42}[kind]), tone, _linear(soil))
        # dust on everything level
        dust = math_('MULTIPLY', span(tilt.outputs['Z'], 0.75, 0.97), span(noise(3.1, 5), 0.30, 0.68, 0.15, 0.62))
        tone = mixed(dust, tone, _linear('#c6ad86'))
    if kind == 'plaster':
        # patches where the white has come off the mud
        gone = math_('MULTIPLY', span(noise(4.2, 6, rough_=0.7), 0.635, 0.665), upright)
        tone = mixed(math_('MULTIPLY', gone, 0.8), tone, _linear('#ab8f6b'))
    if kind == 'paint':
        gone = span(noise(19, 6, rough_=0.72), 0.60, 0.67)
        tone = mixed(math_('MULTIPLY', gone, 0.55), tone, _linear('#cfc0a2'))

    # Dirt gathers in corners: a touch darker and warmer where little sky is seen.
    corner = nodes.new('ShaderNodeAmbientOcclusion')
    corner.samples = 4
    corner.inputs['Distance'].default_value = 0.09
    tone = times(tone, span(corner.outputs['AO'], 0.25, 0.85, 0.74, 1.0))

    if stage.tide() > 0:
        # Mud left by the flood, up to an uneven line.
        wander = math_('MULTIPLY_ADD', patches, -0.22, axes.outputs['Z'])
        tone = mixed(span(wander, stage.tide() - 0.13, stage.tide() - 0.10, 0.82, 0.0), tone, _linear('#56463a'))

    link(tone, skin.inputs['Base Color'])
    if through:
        behind = nodes.new('ShaderNodeBsdfTranslucent')
        link(mixed(0.5, tone, (0.42, 0.47, 0.10, 1), 'MIX'), behind.inputs['Color'])
        both = nodes.new('ShaderNodeMixShader')
        both.inputs[0].default_value = through
        link(skin.outputs[0], both.inputs[1])
        link(behind.outputs[0], both.inputs[2])
        link(both.outputs[0], out.inputs[0])
    b = nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = bump
    b.inputs['Distance'].default_value = 0.014
    link(relief, b.inputs['Height'])
    link(b.outputs[0], skin.inputs['Normal'])
    return m
