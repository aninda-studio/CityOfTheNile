# Made by hand: how the game must not look, and what it does instead

25 December 2026. The project's owner asked, in these words: "The game shall not be look and feel like a AI
made one." This note turns that into rules that can be checked. It is about the thing itself. It is not about
hiding anything: the credits and `docs/process/` go on saying truthfully how the game was made.

What gives a generated thing away is not one ugly picture. It is that nothing in it was **chosen**: every
surface is clean, every row is even, every sentence has the same tune, every box has the same corners, and nobody can
say why a thing is where it is. The cure is to choose, with a reason from the evidence, everywhere.

## The test

A person who makes games for a living looks at a picture, a screen or a text for ten seconds and is asked: "Who made
this, and what did they care about?" If the answer is "it could be anybody's", it fails, however tidy it is.
Every part of the work is held to this by a critic who did not make it, before it is called finished.

## Pictures

| Gives it away | Instead |
|---|---|
| The same house stamped along a street | Variants that differ in their masses, not in a jar; neighbours that share a wall; a room built on later, a door bricked up, a corner mended with other bricks |
| Clean, even, new | Wear where hands, feet and water come: the polished sill, the splashed foot of a wall, soot above the door, the patch where the plaster fell last year |
| Everything decorated | Plain mud for most of it. Colour only where the evidence has it, so that a painted cornice is an event |
| Generic props (crates, barrels, sacks in a pyramid) | The one thing you would only know from the dig report: finger marks in the plaster, a pot sunk to its rim, broken bread moulds by the hundred, a mat rolled up over the door |
| Everything the same size, evenly spaced | Two sizes of the same thing, one of them lying down; a cluster and then nothing |
| Symmetry | Plans that grew. Symmetry only for gods and kings, and even there a repaired side |

## The map

- The ground remembers. Feet wear paths where people really walk (the living town knows), carts do not exist, cattle
  leave their own trails to the water, an old river arm still holds a green hollow, last year's flood line is a pale band.
- Fields are plots with banks, of unequal width, following the slope and the water; no ruler was used.
- A town is not a set of buildings on a lawn. Between them lie yards, low walls, ovens, ash, goats tied to a
  peg, a lean-to, a rubbish slope on the edge, a tree somebody spared. This **fabric** fills the free ground beside homes and workshops
  by itself, grows older with the town, and gives way when the player builds there.
- Nothing is aligned to the screen that was not aligned in life.

## People

- Somebody in particular, doing something for a reason, and now and then something that is not in any plan. The painters of the
  tombs saw such things and we take them from their pictures: a girl drawing a thorn from another girl's foot, two girls pulling each other's hair
  over the gleanings, a man drinking from a skin hung in a tree, a boy scaring birds, a boatmen's brawl with poles. Each scene has its source and is rare.
- They notice each other, and the player's works.

## The interface

It must not look like a web page: no cream cards with rounded corners and hairline borders, no blue "primary" button, no grid
of equal tiles with a small picture and a word, no stock line icons, no drop shadows, no badges, no pills, no emoji, no
gradient, no capital letters spaced out over a title between two lines, no typeface that every program uses.

Instead one idea carried all the way through: **the steward's account sheet**. Egyptian scribes ruled their accounts in lines and columns, wrote in
black and used red for headings, dates, totals and what was still owing. (Check the evidence, name the source, before anything is drawn.)
So: ruled columns instead of boxes; red for headings, totals and shortages, black for the rest; ticks and dots as they made them; a sheet
has a cut edge, fibres, and lies on the land like a sheet; things are shown by photographs of the thing itself, from the workshop, not by symbols.
Few words, big enough, near the thing they speak of. What can be seen on the map is not said again in a box.

It stays a tool: contrast, target sizes, screen readers and large type as in the accessibility notes. Where beauty and
reading disagree, reading wins.

## Words

One voice: a steward who has seen thirty floods. Dry, exact, short, sometimes amused; knows names and numbers; never sells anything.

Never: "not just … but …", "whether you … or …", groups of three for the sound of it, a last sentence that sums up, "bustling", "nestled", "thriving", "rich
tapestry", "testament", "delve", "journey", "unlock", "embark", exclamation marks, questions the text then answers, dashes as breath, every
sentence of the same length, headings that say the same as the text under them, praise for the player.

Rather: a thing, a number, a name, a consequence. Where an Egyptian said it, let them say it, in a published translation, short, with the source.

## Sound

Not a loop of soft chords. The place itself, by season, weather and what is in view: wind in palms, water on a bank, mallets, a quern, geese, a far voice, a
work song with its answer; instruments only of the time, played with the unevenness of hands; and silence.

## Behaviour

- Things have weight: a sheet slides and settles; a peg goes in with a knock; the map runs on a little and stops.
- An order is followed by people, not by a progress bar: pegs and a cord first, then those who dig.
- The game keeps small things to itself for the player to find, and never announces them.

## Checks

1. A script lists banned words and phrases in the texts, fonts and colours that are not ours, and icons that are not pictures of things
   (`tests/unit/text/` and `scripts/dev/`).
2. A script measures how often two neighbours on a test town's streets show the same look, and how even the gaps are.
3. Two critics who made none of it look at the finished pictures, screens and texts, list whatever could be anybody's, and it is changed. Then once more.

## Progress

(Each part of the work adds its notes here.)
