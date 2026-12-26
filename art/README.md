# The workshop: how the pictures are made

Everything that stands on the map (homes, workshops, temples, pyramids, people, trees, boats) is built as
a three-dimensional model in [Blender](https://www.blender.org) from archaeological evidence, lit by one
sun, photographed at the game's own angle and saved as a picture. The models are Python scripts, so the whole look of the game can
be made again from this folder, and changed.

The scripts are under the game's licence (GPL-3.0-or-later); the pictures are CC BY-SA 4.0.

| Place | What is there |
|---|---|
| `blender/nile/` | the kit: solids (`shapes`), building parts (`parts`), things (`props`), people, beasts, plants, painted walls (`paint`), one skin over bones (`flesh`), materials that age, weathering (`weather`), the stage with sun and camera |
| `blender/models/` | the models, one file for each group of buildings |
| `blender/bake.py` | takes the pictures |
| `blender/listing.py` | keeps the list of pictures that the game reads |
| `../public/art/` | the finished pictures (WebP) |
| `voices/` | the voices of the animals: field recordings under free licences, cut and cleaned (its own [README](voices/README.md)) |
| `../src/art/pictures.json` | their list: sizes, places, shadows, where smoke rises |
| `../.github/workflows/pictures.yml` | makes all pictures on GitHub's machines, many at a time |

## The look

**Realistic, authentic, accurate.** A picture should pass for a photograph of the real place, taken from the
air on a clear afternoon, by somebody who had been there.

- **Evidence first.** What a thing looked like is in `docs/research/visual/`: one sheet for each group,
  from museums, universities, excavations and peer-reviewed work only, checked by a second reader. Build
  what the sheet says. Where it says "guess", keep it plain, and add nothing of your own that looks like
  knowledge.
- **Angle.** Ground is seen from straight above; heights go up the screen by 0.78 of their measure (a camera
  looking down at 52 degrees). South faces and tops are seen; the other sides are not.
- **Light.** The sun stands in the west-south-west, 46 degrees high. Tops are bright, south faces are lit
  from the left, shadows fall to the right and a little up the screen. Never paint a shadow or a highlight
  by hand.
- **Scale.** One unit is one ground tile, about 4.6 m. A person 1.65 m tall is 0.36, a door for people
  0.38 to 0.42, a storey 0.55 to 0.7, a mud-brick wall 0.07 to 0.11 thick. Great works are the exception:
  true proportions, but smaller than life.
- **Worn and hand-made.** Mud walls are never straight: the kit bends every line a little (`uneven` in
  `@model`: 1 for mud brick, 0.5 for plastered brick, 0.25 for good masonry), lays washed-down mud along the
  foot of mud walls, splashes and streaks the walls, shows the courses of brick in patches where the coat of
  mud has gone, wears paint and lays dust on level surfaces. Do not add dirt by hand where it already is. What
  you add: a repaired corner, a leaning pole, a pot on its side, uneven spacing, two sizes of the same thing.
- **Colour.** Use the names in `materials.py`; they are natural colours in sunlight. Real pigments (red and
  yellow ochre, Egyptian blue and green, white, black) stay where the evidence has them.
- **Size on the screen.** On a telephone a tile is most often 64 pixels wide, sometimes 30: whatever tells
  one building from another must still be seen at 30.
- **No ground under a building.** The game paints the earth, so a model has no yard floor. A floor that was
  really built (paving, a mat, a pool) is allowed.
- **People and beasts are alive.** `person(...)`, `ox(...)`, `donkey(...)`, `goat(...)`, `goose(...)` inside `working()` mark places
  where the game puts living figures (`docs/design/notes/living-town.md`). On your sheet they are painted in; in
  the finished pictures they are not. So the place must make sense without them, and every place needs room
  for a body and a way to it from the door or the gate. The pose names are the acts of that note.
- **Doors.** `doorway` and the gate of `court` tell the game where people go in and out: the first one made is the
  main door. It must face free ground.
- **Writing.** Only the three border signs of `paint.signs` (life, stability, dominion). No invented texts,
  no king's name.

## A model

```python
from nile import *

@model('potter', 2, 2, variants=2, uneven=1)
def potter():
    with mirrored(variant() == 1):            # the second look is laid out the other way round
        walls(0.2, 0.3, 0.9, 0.8, 0.5, 'mud', door=(0.5, 0.18, 0.3), windows=((0.2, 0.34),), beams=4)
        kiln(1.55, 0.7)
        with item():                          # loose things: not on a building site
            jars([(0.4, 1.5), (0.52, 1.56)])
        with fragile():                       # torn away when the building is damaged
            awning(0.25, 1.1, 0.8, 0.4, 0.4)
        with working():                       # only while people work here
            person(1.3, 1.6, 'turn', 'w', holds='jar')
        smoke(1.55, 0.7, 0.4)                 # the game draws the smoke, so that it moves
```

`x` runs east, `y` runs **south** (down the screen), `z` up; (0, 0) is the north-west corner of the
footprint. Everything that stands must keep inside the footprint, except a crown of leaves or a flag.
The function describes the finished, busy building once. The kit makes the other states from it:

| State | What the kit does |
|---|---|
| idle | leaves out what is in `working()`; doors made with `doorway` are shut |
| work | everything; people and beasts as places for living figures |
| building site, 4 steps | cuts the walls at rising heights, leaves out `core`, `item`, `fragile`, adds pegs, brick, scaffolds, builders |
| damaged | breaks a corner out of the largest rooms, adds rubble, cracks and flood mud, leaves out `fragile` |

So put walls and stairs in plain, roofs and inner solids in `core()` (the kit's `walls` does it), loose
things in `item()`. `block`, `walls`, `low_wall`, `vault`, `silo` tell the kit where the masses are.

Plants (`plants.py`): `palm`, `tree` (kinds `sycamore`, `acacia`, `thorn`, `tamarisk`, `willow`, `persea`), `bush`, `climber`, `papyrus_clump`,
`reed_bed`, `grass`, leaf by leaf, in natural size: a grown palm stands taller than a house. Beasts (`beasts.py`): `ox`, `donkey`,
`goat`, `sheep`, `pig`, `dog`, `cat`, `goose`, with `act` and `phase`. A body, a gnarled trunk or a statue of your own: `flesh.skin(bones, material)`.
Many small parts (reeds, straw, leaves) go into one object: `reeds(...)`, `plants.blades(...)`, `plants.stems(...)`; hundreds of separate boxes
make a picture slow.

## Looking and making

```
pip install -r art/blender/requirements.txt          # Blender as a Python module, for Python 3.13
python art/blender/bake.py list
python art/blender/bake.py look potter               # a sheet of all states: art/blender/out/look-potter.png
python art/blender/bake.py bake potter               # finished pictures into the game
python art/blender/listing.py tidy                   # drops pictures that are no longer used
```

The sheet also shows each picture at the size it has on a telephone. Judge that row first.
