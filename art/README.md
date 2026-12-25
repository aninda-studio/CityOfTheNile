# The workshop: how the pictures are made

Everything that stands on the map (homes, workshops, temples, pyramids, people, trees, boats) is built as
a three-dimensional model in [Blender](https://www.blender.org) from archaeological evidence, lit by one
sun, photographed at the game's own angle and saved as a picture. The models are Python scripts, so the whole look of the game can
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

**Realistic, authentic, accurate.** A picture should pass for a photograph of the real place, taken from the
air on a clear afternoon, by somebody who had been there.

- **Evidence first.** What a thing looked like is in `docs/research/visual/`: one sheet for each group,
  from museums, universities, excavations and peer-reviewed work only, checked by a second reader. Build
  what the sheet says. Where it says "guess", keep it plain, and add nothing of your own that looks like
  knowledge.
- **Angle.** Ground is seen from straight above; heights are moved up the screen by the same measure. A
  wall one tile high covers one tile of screen. South faces and tops are seen; the other sides are not.
- **Light.** The sun stands in the west-south-west, 46 degrees high. Tops are bright, south faces are lit
  from the left, shadows fall to the right and a little up the screen. Never paint a shadow or a highlight
  by hand.
- **Scale.** One unit is one ground tile, about 4.6 m. A person 1.65 m tall is 0.36, a door for people
  0.38 to 0.42, a storey 0.55 to 0.7, a mud-brick wall 0.07 to 0.11 thick. Great works are the exception:
  true proportions, but smaller than life.
- **Worn and hand-made.** Mud walls are never straight: corners are rounded, tops uneven, the foot is
  stained by splashes, plaster has patches and cracks, dust lies on every level surface. The kit does most
  of this by itself (`weather.py`); do not add dirt by hand where it already is.
- **Colour.** Use the names in `materials.py`; they are natural colours in sunlight. Real pigments (red and
  yellow ochre, Egyptian blue and green, white, black) stay where the evidence has them.
- **Size on the screen.** On a telephone a tile is most often 64 pixels wide, sometimes 30: whatever tells
  one building from another must still be seen at 30.
- **No ground under a building.** The game paints the earth, so a model has no yard floor. A floor that was
  really built (paving, a mat, a pool) is allowed.
- **Writing.** Only the three border signs of `paint.signs` (life, stability, dominion). No invented texts,
  no king's name.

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
