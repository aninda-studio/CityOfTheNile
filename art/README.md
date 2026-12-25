# The workshop: how the pictures are made

Everything that stands on the map (homes, workshops, temples, pyramids, people, trees, boats) is built as
a small three-dimensional model in [Blender](https://www.blender.org), lit by one sun, photographed at the
game's own angle and saved as a picture. The models are Python scripts, so the whole look of the game can
be made again from this folder, and changed.

The scripts are under the game's licence (GPL-3.0-or-later); the pictures are CC BY-SA 4.0.

| Place | What is there |
|---|---|
| `blender/nile/` | the kit: solids, materials, building parts, props, people, painted walls, the stage |
| `blender/models/` | the models, one file for each group of buildings |
| `blender/bake.py` | takes the pictures |
| `blender/listing.py` | keeps the list of pictures that the game reads |
| `../public/art/` | the finished pictures (WebP) |
| `../src/art/pictures.json` | their list: sizes, places, shadows, where smoke rises |
| `../.github/workflows/pictures.yml` | makes all pictures on GitHub's machines, many at a time |

## The look

A painted model under real sunlight: matte mud brick, plaster and limestone, clear pigments, plain
rounded figures. No black outlines, no glow, no gloss except water and metal. Calm large shapes first,
then a few telling things that say what the place is for.

- **Angle.** Ground is seen from straight above; heights are moved up the screen by the same measure. A
  wall one tile high covers one tile of screen. South faces and tops are seen; the other sides are not.
- **Light.** The sun stands in the west-south-west. Tops are bright, south faces are lit from the left,
  shadows fall to the right and a little up the screen. Never paint a shadow or a highlight by hand.
- **Size.** One unit is one ground tile. A grown person is 0.36 tile, a door 0.30, a one-storey wall
  0.45 to 0.55. On a telephone a tile is most often 64 pixels wide, sometimes 30: whatever tells one
  building from another must still be seen at 30.
- **Colour.** Use the names in `materials.py`. Mud brick is the ground tone; white plaster marks rank;
  red, blue, green and yellow are pigments and stay small. Each building needs one accent of its own.
- **No ground under a building.** The game draws the trodden earth, so a model has no yard floor. A
  floor that was really built (paving, a mat, a pool) is allowed.
- **Honest.** What is shown should be known from ancient Egypt or be a plain guess that the notes own up
  to. No arches or domes except the barrel vaults of store rooms and the round grain bins. Writing is
  limited to the three border signs of `paint.signs` (life, stability, dominion).

## A model

```python
from nile import *

@model('potter', 2, 2, variants=2)
def potter():
    with mirrored(variant() == 1):            # the second look is laid out the other way round
        walls(0.2, 0.3, 0.9, 0.8, 0.5, 'mud', door=(0.5, 0.18, 0.3), windows=((0.2, 0.34),), beams=4)
        kiln(1.55, 0.7)
        with item():                          # loose things: not on a building site
            jars([(0.4, 1.5), (0.52, 1.56)])
        with fragile():                       # torn away when the building is damaged
            awning(0.25, 1.1, 0.8, 0.4, 0.4)
        with working():                       # only while people work here
            person(1.3, 1.6, 'kneel', 'w', holds='jar')
        smoke(1.55, 0.7, 0.4)                 # the game draws the smoke, so that it moves
```

`x` runs east, `y` runs **south** (down the screen), `z` up; (0, 0) is the north-west corner of the
footprint. Everything that stands must keep inside the footprint, except a crown of leaves or a flag.
The function describes the finished, busy building once. The kit makes the other states from it:

| State | What the kit does |
|---|---|
| idle | leaves out what is in `working()`; doors made with `doorway` are shut |
| work | everything |
| building site, 4 steps | cuts the walls at rising heights, leaves out `core`, `item`, `fragile`, adds pegs, brick, scaffolds, builders |
| damaged | breaks a corner out of the largest rooms, adds rubble, cracks and flood mud, leaves out `fragile` |

So put walls and stairs in plain, roofs and inner solids in `core()` (the kit's `walls` does it), loose
things in `item()`. `block`, `walls`, `low_wall`, `vault`, `silo` tell the kit where the masses are.

## Looking and making

```
pip install -r art/blender/requirements.txt          # Blender as a Python module, for Python 3.13
python art/blender/bake.py list
python art/blender/bake.py look potter               # a sheet of all states: art/blender/out/look-potter.png
python art/blender/bake.py bake potter               # finished pictures into the game
python art/blender/listing.py tidy                   # drops pictures that are no longer used
```

The sheet also shows each picture at the size it has on a telephone. Judge that row first.
