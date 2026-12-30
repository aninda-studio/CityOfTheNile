# SPDX-License-Identifier: GPL-3.0-or-later
"""The people of the towns by rank and age: one body for each dress, on the skeletons of builds.py.

What each wears, and in which missions: docs/research/visual/people-animals.md, part 1 ("menDress", "womenDress", "children", "hair",
"elders") and part 3. Which rank wears it: docs/research/life/ranks.md, part 2. The game picks the body by mission, rank, work and weather
(src/life/wardrobe.ts). The four colours of a figure are skin, hair, cloth and trim (straps, sash, collar).
"""
from . import cloth
from .kit import body
from .builds import ADULT, OLD

A, O = ADULT.rig, OLD.rig
MATTING, HIDE, LEOPARD = '#b39a63', '#7d5f42', '#b98f55'


# ---------------------------------------------------------------- men at work

@body(A, 'man', near=640, far=180)
def man(b):
    """The short white wrap to just above the knee, hair cropped close: m3 to m8, at every work and off it."""
    ADULT.flesh(b)
    ADULT.crop(b)
    ADULT.wrap(b)


@body(A, 'worker', near=580, far=200)
def worker(b):
    """The linen loincloth of field, river and herd, m4 to m8."""
    ADULT.flesh(b)
    ADULT.crop(b)
    cloth.loincloth(ADULT, b)


@body(A, 'banded', near=560, far=245)
def banded(b):
    """m3, field hands: still the narrow band of m2, but the hair cropped."""
    ADULT.flesh(b)
    ADULT.crop(b)
    cloth.band(ADULT, b, part=2)


@body(A, 'man-bob', near=610, far=175)
def man_bob(b):
    """m8: the short wrap, and black hair that covers the ears."""
    ADULT.flesh(b)
    ADULT.wrap(b, hem=0.330)
    cloth.bob(ADULT, b, low=0.002)


@body(A, 'curly', near=610, far=175)
def curly(b):
    """m4 to m6: the short wrap, a cap of short curls and a few days' beard."""
    ADULT.flesh(b, arms=1.05)
    ADULT.wrap(b, hem=0.318)
    cloth.curls(ADULT, b)
    cloth.stubble(ADULT, b)


@body(A, 'net', near=580, far=165)
def net(b):
    """m8 only: over the loincloth the leather net, a hide cut into a mesh with an uncut patch on the seat."""
    ADULT.flesh(b)
    ADULT.crop(b)
    ADULT.wrap(b, hem=0.395, room=0.011, wide=0.066, part='#8b6a45', knot=False)
    h = ADULT.h
    b.paint('#6f4f33', lambda p: (p[:, 0] < -0.030 * h) & (abs(p[:, 1]) < 0.052 * h) & (p[:, 2] > 0.455 * h) & (p[:, 2] < 0.560 * h))
    b.paint(2, lambda p: p[:, 2] > 0.572 * h)


@body(A, 'shirt', near=600, far=170)
def shirt(b):
    """m7: the net-haulers' white shirt without sleeves, to the top of the thigh."""
    ADULT.flesh(b)
    ADULT.crop(b)
    cloth.shirt(ADULT, b, hem=0.430)


@body(A, 'herdsman', near=620, far=175)
def herdsman(b):
    """m4 to m6: an older man of the herds, hair to the nape and a short beard, a stiff kilt of plaited matting."""
    ADULT.flesh(b, stout=0.94, arms=0.95)
    ADULT.wrap(b, hem=0.330, room=0.013, wide=0.078, flare=1.08, part=MATTING, knot=False)
    cloth.bushy(ADULT, b, room=0.008, back=0)
    cloth.beard(ADULT, b, long=0.020)


# ---------------------------------------------------------------- men of rank

@body(A, 'stout', near=620, far=175)
def stout(b):
    """The overseer of the weavers: a belly, and a long white skirt to the shin with a drawstring."""
    ADULT.flesh(b, stout=1.18, arms=1.12, belly=1.0)
    cloth.gown(ADULT, b, hem=0.105, top=0.612, stout=1.14, belly=0.85, room=0.009, wide=0.070, slant=-0.12)
    cloth.curls(ADULT, b, room=0.005)


@body(A, 'official', near=640, far=185)
def official(b):
    """m4 to m6: the wide starched kilt of the man who oversees, short curls."""
    ADULT.flesh(b)
    cloth.stiff_kilt(ADULT, b)
    cloth.curls(ADULT, b, room=0.007)


@body(A, 'official-long', near=640, far=185)
def official_long(b):
    """m7: a white skirt to below the knee, lapped slantwise; black hair to the shoulder."""
    ADULT.flesh(b)
    ADULT.wrap(b, hem=0.170, top=0.600, room=0.010, wide=0.066, flare=1.04)
    cloth.bob(ADULT, b, low=-0.022, flare=0.012)


@body(A, 'official-fine', near=660, far=190)
def official_fine(b):
    """m8: over the short wrap a thin tunic to the calf with short sleeves, a wig over the ears."""
    ADULT.flesh(b)
    cloth.shirt(ADULT, b, hem=0.215, sleeves=0.62, part='#d9cbb2', wide=0.070)
    cloth.girdle(ADULT, b, z=0.600, part=2, wide=0.040)
    cloth.bob(ADULT, b, low=-0.016, flare=0.010, room=0.010)


@body(A, 'noble', near=700, far=190)
def noble(b):
    """The great man of m4 to m7: stiff kilt, a wig that flares to the shoulders, the broad collar."""
    ADULT.flesh(b, stout=1.05, arms=1.04, belly=0.25)
    cloth.stiff_kilt(ADULT, b, hem=0.250, out=0.130, wide=0.112)
    cloth.collar(ADULT, b, deep=0.056, part=3)
    cloth.bob(ADULT, b, low=-0.022, flare=0.020, room=0.010)


@body(A, 'noble-fine', near=700, far=190)
def noble_fine(b):
    """m8: tunic and pleated skirt to the ankle, wig, broad collar."""
    ADULT.flesh(b, stout=1.04, arms=1.02)
    cloth.shirt(ADULT, b, hem=0.110, sleeves=0.66, part='#ddd0b8', wide=0.072, stout=1.05)
    cloth.girdle(ADULT, b, z=0.592, part=2, wide=0.050, ends=0.0)
    cloth.collar(ADULT, b, deep=0.058, part=3)
    cloth.bob(ADULT, b, low=-0.026, flare=0.018, room=0.012)


@body(A, 'priest', near=600, far=170)
def priest(b):
    """In the temple: no hair at all, a white kilt to the calf."""
    ADULT.flesh(b)
    ADULT.wrap(b, hem=0.205, top=0.604, room=0.010, wide=0.066, flare=1.02)


@body(A, 'reader', near=640, far=180)
def reader(b):
    """m7: he who holds the book: black hair to the nape, short wrap, a broad white band over one shoulder."""
    ADULT.flesh(b)
    ADULT.wrap(b, hem=0.318)
    cloth.sash(ADULT, b, side='L', part=2)
    cloth.bob(ADULT, b, low=0.000)


@body(A, 'sem', near=680, far=190, mirror=False)
def sem(b):
    """The priest at the tomb: over the kilt a whole leopard skin, its tail hanging."""
    ADULT.flesh(b)
    ADULT.wrap(b, hem=0.280, top=0.590, room=0.008, wide=0.066, knot=False)
    cloth.pelt(ADULT, b, part=LEOPARD, tail='#8f6a3c')


@body(A, 'guard', near=680, far=190)
def guard(b):
    """m4 to m7: short curls, two white bands crossed over the chest, a short wrap with a pointed flap."""
    ADULT.flesh(b, arms=1.08, stout=1.03)
    ADULT.wrap(b, hem=0.350, wide=0.066)
    cloth.crossed(ADULT, b, part=2)
    cloth.curls(ADULT, b)


@body(A, 'nubian', near=620, far=175)
def nubian(b):
    """The bowmen from the south: a short leather kilt with a fringe, a red band, curls."""
    ADULT.flesh(b, arms=1.04, stout=0.98)
    ADULT.wrap(b, hem=0.390, room=0.010, wide=0.066, part=3, knot=True)
    cloth.curls(ADULT, b, room=0.009)
    cloth.girdle(ADULT, b, z=0.580, part='#c8b48c', wide=0.022)


@body(A, 'cloaked', near=560, far=165)
def cloaked(b):
    """A cold morning: the second length of linen round the shoulders, arms and all."""
    ADULT.flesh(b, armless=True)
    ADULT.crop(b)
    ADULT.wrap(b, hem=0.285, knot=False)
    cloth.cloak(ADULT, b, hem=0.400)


# ---------------------------------------------------------------- women

@body(A, 'woman', near=640, far=185)
def woman(b):
    """The strapped white tube of m4 to m7, wide enough to stride in; long black hair, a tress before each shoulder."""
    ADULT.flesh(b, woman=True, bosom=1.0, arms=0.90, legs=0.96)
    cloth.gown(ADULT, b, hem=0.185, top=0.742, bosom=1.0, straps='RL', slant=0.10, strap_part=3)
    cloth.long_hair(ADULT, b)


@body(A, 'woman-late', near=640, far=185)
def woman_late(b):
    """m8: a white dress to the ankle with one strap, plaits to the shoulder."""
    ADULT.flesh(b, woman=True, bosom=1.0, arms=0.90, legs=0.96)
    cloth.gown(ADULT, b, hem=0.095, top=0.742, bosom=1.0, straps='L', slant=0.10, wide=0.060, flare=1.06, strap_part=3)
    cloth.plaits(ADULT, b)


@body(A, 'workwoman', near=640, far=185)
def workwoman(b):
    """At dusty work: hair under a white cloth, a cloth knotted round the hips over the dress."""
    ADULT.flesh(b, woman=True, bosom=1.0, arms=0.95)
    cloth.gown(ADULT, b, hem=0.205, top=0.742, bosom=1.0, straps='RL', slant=0.10, flare=1.05)
    cloth.girdle(ADULT, b, z=0.585, wide=0.030, ends=0.13)
    cloth.kerchief(ADULT, b)


@body(A, 'lady', near=700, far=190)
def lady(b):
    """The wife of a great house, the priestess, m4 to m7: a tube to the ankle, long hair, broad collar, bracelets."""
    ADULT.flesh(b, woman=True, bosom=1.0, arms=0.88, legs=0.96)
    cloth.gown(ADULT, b, hem=0.100, top=0.742, bosom=1.0, straps='RL', slant=0.10, wide=0.056, strap_part=3)
    cloth.collar(ADULT, b, deep=0.046, part=3)
    cloth.long_hair(ADULT, b, room=0.010, back=-0.110, front=-0.085)


@body(A, 'lady-late', near=700, far=190)
def lady_late(b):
    """m8: a wide thin dress with short sleeves to the ground, a full wig, collar."""
    ADULT.flesh(b, woman=True, bosom=1.0, arms=0.88, legs=0.96)
    cloth.shirt(ADULT, b, hem=0.060, sleeves=0.70, part=2, wide=0.066, stout=0.98, room=0.013)
    cloth.girdle(ADULT, b, z=0.640, part=3, wide=0.022, ends=0.0)
    cloth.collar(ADULT, b, deep=0.050, part=3)
    cloth.long_hair(ADULT, b, room=0.014, back=-0.115, front=-0.080, wide=1.25)


@body(A, 'cloaked-woman', near=560, far=165)
def cloaked_woman(b):
    """The same cold morning for a woman."""
    ADULT.flesh(b, woman=True, armless=True)
    cloth.gown(ADULT, b, hem=0.175, top=0.60, bosom=0.0, wide=0.062)
    cloth.cloak(ADULT, b, hem=0.360)
    cloth.long_hair(ADULT, b, front=0, back=-0.040)


# ---------------------------------------------------------------- the first two missions

@body(A, 'first-man', near=640, far=180)
def first_man(b):
    """m1: a coarse linen kilt, over it a goat's skin with the hair inside; longish wavy hair, no beard."""
    ADULT.flesh(b)
    ADULT.wrap(b, hem=0.330, room=0.008, part=2, knot=False)
    ADULT.wrap(b, hem=0.405, top=0.600, room=0.015, wide=0.074, part=HIDE, knot=False)
    cloth.bushy(ADULT, b, room=0.010, back=-0.030)


@body(A, 'first-caped', near=640, far=180, mirror=False)
def first_caped(b):
    """m1: the skin worn over one shoulder; so on cool mornings and by the older men."""
    ADULT.flesh(b)
    ADULT.wrap(b, hem=0.300, room=0.008, part=2, knot=False)
    cloth.pelt(ADULT, b, part=HIDE, tail=None, hem=0.42)
    cloth.bushy(ADULT, b, room=0.010, back=-0.030)


@body(A, 'first-woman', near=660, far=185)
def first_woman(b):
    """m1: a longer linen skirt and a skin round breast and shoulder, hair plaited or twisted, beads."""
    ADULT.flesh(b, woman=True, bosom=1.0, arms=0.92)
    cloth.gown(ADULT, b, hem=0.190, top=0.610, wide=0.062)
    cloth.gown(ADULT, b, hem=0.430, top=0.748, bosom=1.0, room=0.018, wide=0.074, part=HIDE, straps='L', strap=0.050, slant=0.10)
    cloth.bushy(ADULT, b, room=0.008, back=-0.070)


@body(A, 'early-man', near=640, far=250)
def early_man(b):
    """m2: the narrow band with its ends hanging, bushy hair down to the shoulders, some with a trimmed beard."""
    ADULT.flesh(b)
    cloth.band(ADULT, b, part=2)
    cloth.bushy(ADULT, b, room=0.012, back=-0.040)
    cloth.beard(ADULT, b, long=0.014)


@body(A, 'early-woman', near=640, far=185)
def early_woman(b):
    """m2: the long dark skirt from the ribs to the ankle; for a family game with a strip of linen across the breast."""
    ADULT.flesh(b, woman=True, bosom=1.0, arms=0.92)
    cloth.gown(ADULT, b, hem=0.110, top=0.690, wide=0.056, flare=0.98, part=3)
    cloth.gown(ADULT, b, hem=0.660, top=0.748, bosom=1.0, room=0.013, part=2, straps='L', slant=0.10, wind=0)
    cloth.bushy(ADULT, b, room=0.010, back=-0.075)


# ---------------------------------------------------------------- the old

@body(O, 'elder', near=620, far=175)
def elder(b):
    """Bald over the brow, white hair at the sides, a short beard; a wrap to the knee."""
    OLD.flesh(b, stout=0.95, arms=0.88, legs=0.90, belly=0.35)
    cloth.thinning(OLD, b)
    OLD.wrap(b, hem=0.262, wide=0.066)
    cloth.beard(OLD, b, long=0.018)


@body(O, 'crone', near=620, far=175)
def crone(b):
    """Thin, her grey hair cropped, a plain tube to the shin."""
    OLD.flesh(b, woman=True, bosom=0.7, stout=0.92, arms=0.82, legs=0.86)
    OLD.crop(b)
    cloth.gown(OLD, b, hem=0.160, top=0.742, bosom=0.7, straps='RL', slant=0.06, stout=0.94)


@body(O, 'elder-cloaked', near=560, far=165)
def elder_cloaked(b):
    """The old feel the cold first and longest."""
    OLD.flesh(b, armless=True, legs=0.90)
    cloth.thinning(OLD, b)
    OLD.wrap(b, hem=0.200, knot=False)
    cloth.cloak(OLD, b, hem=0.340)


@body(O, 'early-elder', near=620, far=175, mirror=False)
def early_elder(b):
    """m1 and m2: grey hair to the shoulders, a goat's skin over one shoulder."""
    OLD.flesh(b, stout=0.95, arms=0.88, legs=0.90)
    OLD.wrap(b, hem=0.300, room=0.008, part=2, knot=False)
    cloth.pelt(OLD, b, part=HIDE, tail=None, hem=0.40)
    cloth.bushy(OLD, b, room=0.007, back=-0.030)


@body(O, 'early-crone', near=620, far=175)
def early_crone(b):
    """The same for an old woman."""
    OLD.flesh(b, woman=True, bosom=0.7, stout=0.92, arms=0.82, legs=0.88)
    cloth.gown(OLD, b, hem=0.150, top=0.610, wide=0.062, part=3)
    cloth.gown(OLD, b, hem=0.400, top=0.752, bosom=0.7, room=0.018, wide=0.074, part=HIDE, straps='L', strap=0.050, slant=0.06)
    cloth.bushy(OLD, b, room=0.007, back=-0.050)


SKINS = {'light brown': '#9f785a', 'brown': '#7f5943', 'dark brown': '#614333', 'black': '#46332b'}
HAIR = ('#2a201a', '#231b16', '#1d1713', '#171210')
SHARES = (0.22, 0.40, 0.27, 0.11)
ALWAYS = [1, 2, 3, 4, 5, 6, 7, 8]                                  # which body is worn in which age is the wardrobe's business


def coats(cloths, trims, grey=0.0, skins=None, hair=None):
    """The skins of the valley, each with the cloths it may wear. `cloths`, `trims`: colours; `grey`: the share of grey heads."""
    out = []
    whole = sum(s for s, name in zip(SHARES, SKINS) if not skins or name in skins)
    for k, (name, skin) in enumerate(SKINS.items()):
        if skins and name not in skins:
            continue
        for i, linen in enumerate(cloths):
            heads = [((hair or HAIR)[k], 1 - grey, '')] + ([('#8d867c', grey, ', grey')] if grey else [])
            for head, share, say in heads:
                out.append(dict(name=f'{name}{say}{f" {i + 1}" if len(cloths) > 1 else ""}', colours=[skin, head, linen, trims[i % len(trims)]],
                                pied=0, common=round(SHARES[k] / whole * share / len(cloths), 4), missions=ALWAYS))
    return out


LINENS = ('#ddd3be', '#d2c4a6', '#e2dbcb')                         # undyed: from straw to nearly white
WORN = ('#cdbf9f', '#bfae8c', '#d8ccb2')                           # washed thin, with mud in it
FINE = ('#e8e2d4', '#e4dccb')
WHITE = ('#b9b2a6',) * 4

COATS = {
    # One in ten has gone grey, whatever they have on: who changes keeps skin and hair (src/life/town.ts, `wear`).
    **{k: coats(LINENS, LINENS, grey=0.10) for k in ('man', 'man-bob', 'curly', 'woman', 'woman-late', 'reader', 'cloaked', 'cloaked-woman')},
    **{k: coats(WORN, WORN, grey=0.10) for k in ('worker', 'banded', 'net', 'shirt', 'herdsman', 'workwoman')},
    **{k: coats(FINE, FINE, skins=('light brown', 'brown', 'dark brown')) for k in ('official', 'official-long', 'official-fine', 'priest', 'sem', 'guard')},
    'stout': coats(FINE, FINE, grey=0.35, skins=('light brown', 'brown', 'dark brown')),
    **{k: coats(FINE[:1], ('#3f8478',), skins=('light brown', 'brown', 'dark brown')) for k in ('noble', 'noble-fine', 'lady', 'lady-late')},
    'nubian': [dict(name=n, colours=[s, '#171210', '#ddd3be', t], pied=0, common=c, missions=ALWAYS) for n, s, t, c in (('red leather', '#3f2c23', '#8a3f2a', 0.5), ('brown leather', '#4a3327', '#7a5636', 0.5))],
    **{k: coats(('#b9a888', '#a8956f'), ('#5b4436', '#6a5240'), grey=0.10) for k in ('first-man', 'first-caped', 'first-woman', 'early-man', 'early-woman')},
    **{k: coats(LINENS[:2], LINENS[:2], hair=WHITE) for k in ('elder', 'crone', 'elder-cloaked')},
    **{k: coats(('#b9a888',), ('#5b4436',), hair=WHITE) for k in ('early-elder', 'early-crone')},
    **{k: coats(LINENS[:2], LINENS[:2]) for k in ('boy', 'boy-lock', 'girl', 'child', 'child-girl')},
    **{k: coats(('#b9a888',), ('#6a5240',)) for k in ('early-boy', 'early-girl', 'early-child')},
}
