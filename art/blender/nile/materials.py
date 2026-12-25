# SPDX-License-Identifier: GPL-3.0-or-later
"""What things are made of. `M('mud')` gives a finished material; the same name always gives the same one.

The colours are the pigments of src/art/palette.ts. A lit flat top shows about the colour named here;
upright faces and shade come out darker by themselves, so never darken a colour by hand to "shade" it.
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
#   grain   size of the patches and of the fine grain (higher is finer)
#   bump    how rough the surface is
#   bricks  (length, height, joint) draws courses on upright faces
#   fibre   'x', 'y' or 'z' stretches the grain that way (planks, reeds)
TABLE = {
    # walls and ground
    'mud': dict(base='#bd8d61', shade='#a87a50', light='#cfa277', bricks=(0.13, 0.055, 0.005, 0.28), bump=0.45),
    'mudplain': dict(base='#c0916a', shade='#a97d55', light='#d3a880', bump=0.45),
    'mudroof': dict(base='#cda177', shade='#b98c61', light='#debb93', bump=0.5),
    'muddark': dict(base='#8f6843', shade='#755233', light='#a57c54', bump=0.5),
    'mudwet': dict(base='#5d4a3a', shade='#46362a', light='#6f5946', bump=0.4, rough=0.45),
    'plaster': dict(base='#efe5cd', shade='#dccaa5', light='#faf4e4', bump=0.2),
    'plasterwarm': dict(base='#e6cfa6', shade='#d3b887', light='#f0dfbd', bump=0.25),
    'limestone': dict(base='#ece1c6', shade='#d8c9a5', light='#f7f0dd', bricks=(0.3, 0.13, 0.005, 0.22), bump=0.25),
    'limeplain': dict(base='#eee4cb', shade='#dccdab', light='#f8f2e0', bump=0.22),
    'limerough': dict(base='#dccba2', shade='#bfa97d', light='#ecdfbf', bump=0.7),
    'corestone': dict(base='#d3b885', shade='#b49663', light='#e3cd9f', bricks=(0.2, 0.1, 0.012, 0.45), bump=0.7),
    'sandstone': dict(base='#dcb27c', shade='#c4965f', light='#eac898', bricks=(0.3, 0.13, 0.005, 0.22), bump=0.3),
    'granite': dict(base='#b0716a', shade='#8c5450', light='#c78d84', bump=0.35, speckle=0.5),
    'basalt': dict(base='#4a4541', shade='#36322f', light='#5e5853', bump=0.35),
    'earth': dict(base='#cfab7c', shade='#b8925f', light='#dec097', bump=0.6),
    'silt': dict(base='#4a382b', shade='#34261c', light='#5f4a3a', bump=0.7),
    'sand': dict(base='#e3c98f', shade='#d2b377', light='#efdcae', bump=0.5),
    'rock': dict(base='#cba978', shade='#a98757', light='#dfc398', bump=0.9),
    'clay': dict(base='#8a6a50', shade='#6b503b', light='#a38264', bump=0.4),
    # made things
    'pot': dict(base='#bd6b40', shade='#9c5230', light='#d0855a', bump=0.12, rough=0.7),
    'potpale': dict(base='#d9b88a', shade='#c39f70', light='#e8cda6', bump=0.12, rough=0.7),
    'potblack': dict(base='#3c2a22', shade='#2a1c16', light='#523a2e', bump=0.1, rough=0.5),
    'wood': dict(base='#93602f', shade='#734820', light='#b07b45', bump=0.3, fibre='x'),
    'woodup': dict(base='#93602f', shade='#734820', light='#b07b45', bump=0.3, fibre='z'),
    'woodpale': dict(base='#c69a62', shade='#a97d48', light='#dab583', bump=0.3, fibre='x'),
    'trunk': dict(base='#84633f', shade='#64482b', light='#a38056', bump=0.9, fibre='z'),
    'reed': dict(base='#cdb064', shade='#a98c44', light='#e2c985', bump=0.6, fibre='y'),
    'reedx': dict(base='#cdb064', shade='#a98c44', light='#e2c985', bump=0.6, fibre='x'),
    'reedgreen': dict(base='#8aa04a', shade='#6b8238', light='#a5b966', bump=0.6, fibre='y'),
    'thatch': dict(base='#c4a557', shade='#9d8040', light='#dcc27c', bump=1.0, fibre='z'),
    'rope': dict(base='#b99a63', shade='#977a48', light='#cfb581', bump=0.6),
    'basket': dict(base='#c79f55', shade='#a47e3a', light='#dcb973', bricks=(0.03, 0.018, 0.004, 0.45), bump=0.6),
    'linen': dict(base='#f4ecd9', shade='#e3d6ba', light='#fffaf0', bump=0.08),
    'bread': dict(base='#c98a45', shade='#a96d30', light='#dea766', bump=0.3),
    'grain': dict(base='#e0b54a', shade='#c4972f', light='#eecb72', bump=0.9),
    'hide': dict(base='#b98f66', shade='#9a724c', light='#cfa982', bump=0.15),
    'fish': dict(base='#8fa9b0', shade='#6c8890', light='#c4d3d3', bump=0.1, rough=0.35),
    'copper': dict(base='#cf7d45', shade='#a95f30', light='#e79c66', bump=0.05, rough=0.32, metal=0.8),
    'gold': dict(base='#eebf43', shade='#cf9a26', light='#ffdc7a', bump=0.03, rough=0.24, metal=0.9),
    'charcoal': dict(base='#2c2320', shade='#1c1614', light='#40342f', bump=0.8),
    'dark': dict(base='#2b1d14', shade='#20150e', light='#36261b', bump=0.1),
    'papyrus': dict(base='#e6d5a0', shade='#d0ba7c', light='#f3e7c0', bump=0.15, fibre='x'),
    # pigments
    'red': dict(base='#b4482a', shade='#983a20', light='#c65f40', bump=0.08),
    'blue': dict(base='#2f5fa3', shade='#264e88', light='#4675b8', bump=0.08),
    'turquoise': dict(base='#3fa7a0', shade='#338b86', light='#5fbcb5', bump=0.08),
    'green': dict(base='#3f8f5a', shade='#327649', light='#59a673', bump=0.08),
    'yellow': dict(base='#dba93e', shade='#c08f2b', light='#e8bd60', bump=0.08),
    'black': dict(base='#241a14', shade='#19120d', light='#33261d', bump=0.08),
    'white': dict(base='#fbf6e8', shade='#ebe0c8', light='#ffffff', bump=0.05),
    # bodies
    'skin0': dict(base='#a8683c', shade='#96592f', light='#b97a4d', bump=0.03, rough=0.6),
    'skin1': dict(base='#93552e', shade='#814824', light='#a4663d', bump=0.03, rough=0.6),
    'skin2': dict(base='#b97a4a', shade='#a5693b', light='#c98c5d', bump=0.03, rough=0.6),
    'skin3': dict(base='#7d4526', shade='#6b391d', light='#8f5634', bump=0.03, rough=0.6),
    'hair': dict(base='#1f1712', shade='#140e0a', light='#30241c', bump=0.2, rough=0.6),
    # growing things
    'leaf': dict(base='#4f8a3a', shade='#33662f', light='#6fa64c', bump=0.3),
    'leafdark': dict(base='#3c7034', shade='#285226', light='#558c44', bump=0.3),
    'leafdry': dict(base='#a3934f', shade='#83743a', light='#bfae6b', bump=0.3),
    'palm': dict(base='#5c9440', shade='#3d7030', light='#86b258', bump=0.2),
    'dates': dict(base='#a8501f', shade='#85390f', light='#c96f35', bump=0.3),
    'water': dict(base='#2f88a4', shade='#1f6f8f', light='#58b0b6', bump=0.25, rough=0.12, grain=6),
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


def _build(name, base, shade, light, grain=14.0, bump=0.3, bricks=None, fibre=None, rough=0.88, metal=0.0, speckle=0.0):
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
    where = geo.outputs['Position']
    if fibre:
        stretch = nodes.new('ShaderNodeVectorMath')
        stretch.operation = 'MULTIPLY'
        stretch.inputs[1].default_value = tuple(0.12 if axis == fibre else 2.2 for axis in 'xyz')
        link(where, stretch.inputs[0])
        where = stretch.outputs[0]

    def noise(scale, detail):
        n = nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        link(where, n.inputs['Vector'])
        return n

    patches = noise(grain * 0.25, 3)
    fine = noise(grain * 2.4, 6)
    ramp = nodes.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.32, _linear(shade)
    el[1].position, el[1].color = 0.70, _linear(light)
    mid = el.new(0.5)
    mid.color = _linear(base)
    link(patches.outputs['Fac'], ramp.inputs[0])
    tone = ramp.outputs[0]

    def times(a, factor, low, high):
        """Multiplies colour `a` by a grey between low and high, chosen by `factor`."""
        r = nodes.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.3, 0.7
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = low, high
        link(factor, r.inputs[0])
        mix = nodes.new('ShaderNodeVectorMath')
        mix.operation = 'SCALE'
        link(a, mix.inputs[0])
        link(r.outputs[0], mix.inputs['Scale'])
        return mix.outputs[0]

    tone = times(tone, fine.outputs['Fac'], 0.92 - speckle * 0.35, 1.07 + speckle * 0.2)
    relief = fine.outputs['Fac']

    if bricks:
        length, height, joint, strength = bricks
        axes = nodes.new('ShaderNodeSeparateXYZ')
        link(geo.outputs['Position'], axes.inputs[0])
        along = nodes.new('ShaderNodeMath')
        link(axes.outputs['X'], along.inputs[0])
        link(axes.outputs['Y'], along.inputs[1])
        face = nodes.new('ShaderNodeCombineXYZ')
        link(along.outputs[0], face.inputs[0])
        link(axes.outputs['Z'], face.inputs[1])
        course = nodes.new('ShaderNodeTexBrick')
        course.inputs['Scale'].default_value = 1
        course.inputs['Brick Width'].default_value = length
        course.inputs['Row Height'].default_value = height
        course.inputs['Mortar Size'].default_value = joint
        course.inputs['Mortar Smooth'].default_value = 0.7
        k = 1 - strength
        course.inputs['Color1'].default_value = (1, 1, 1, 1)
        course.inputs['Color2'].default_value = (1 - strength * 0.45,) * 3 + (1,)
        course.inputs['Mortar'].default_value = (k, k, k, 1)
        link(face.outputs[0], course.inputs['Vector'])
        tilt = nodes.new('ShaderNodeSeparateXYZ')
        link(geo.outputs['Normal'], tilt.inputs[0])
        level = nodes.new('ShaderNodeMath')
        level.operation = 'ABSOLUTE'
        link(tilt.outputs['Z'], level.inputs[0])
        upright = nodes.new('ShaderNodeMath')
        upright.operation = 'LESS_THAN'
        upright.inputs[1].default_value = 0.7
        link(level.outputs[0], upright.inputs[0])
        worn = nodes.new('ShaderNodeMath')  # the courses show in patches, where the mud coat has worn
        worn.operation = 'MULTIPLY'
        r = nodes.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.38, 0.6
        r.inputs['To Min'].default_value = 0.35
        link(patches.outputs['Fac'], r.inputs[0])
        link(r.outputs[0], worn.inputs[0])
        link(upright.outputs[0], worn.inputs[1])
        laid = nodes.new('ShaderNodeMix')
        laid.data_type, laid.blend_type = 'RGBA', 'MULTIPLY'
        link(worn.outputs[0], laid.inputs[0])
        link(tone, laid.inputs[6])
        link(course.outputs['Color'], laid.inputs[7])
        tone = laid.outputs[2]

    # Dust and damp gather in corners: a touch darker and warmer where little sky is seen.
    corner = nodes.new('ShaderNodeAmbientOcclusion')
    corner.samples = 6
    corner.inputs['Distance'].default_value = 0.14
    tone = times(tone, corner.outputs['AO'], 0.72, 1.0)

    if stage.tide() > 0:
        # Mud left by the flood, up to an uneven line.
        axes = nodes.new('ShaderNodeSeparateXYZ')
        link(geo.outputs['Position'], axes.inputs[0])
        wander = nodes.new('ShaderNodeMath')
        wander.operation = 'MULTIPLY_ADD'
        wander.inputs[1].default_value = -0.22
        link(patches.outputs['Fac'], wander.inputs[0])
        link(axes.outputs['Z'], wander.inputs[2])
        r = nodes.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value = stage.tide() - 0.13
        r.inputs['From Max'].default_value = stage.tide() - 0.10
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = 0.8, 0.0
        link(wander.outputs[0], r.inputs[0])
        mud = nodes.new('ShaderNodeMix')
        mud.data_type = 'RGBA'
        link(r.outputs[0], mud.inputs[0])
        link(tone, mud.inputs[6])
        mud.inputs[7].default_value = _linear('#54402f')
        tone = mud.outputs[2]

    link(tone, skin.inputs['Base Color'])
    b = nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = bump
    b.inputs['Distance'].default_value = 0.02
    link(relief, b.inputs['Height'])
    link(b.outputs[0], skin.inputs['Normal'])
    return m
