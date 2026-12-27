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
   (`tests/unit/text/` and `scripts/dev/`): `npm run check:hand-made`.
2. A script measures how often two neighbours on a test town's streets show the same look, and how even the gaps are:
   `npm run check:streets`.
3. Two critics who made none of it look at the finished pictures, screens and texts, list whatever could be anybody's, and it is changed. Then once more.

## Progress

(Each part of the work adds its notes here.)

### The two scripts (27 December 2026)

Both end with an error while the game breaks a rule. GitHub does not run them yet. They can join its checks when
both end without an error on the shared version; until then they would stop every other piece of work.

**`npm run check:hand-made`** reads every table of texts, the sentences outside them (the page, the Android app, the desktop
program, messages in the code) and all code, style sheets and drawings a player gets to see. What this note forbids and a
program can see for certain counts against the game: the words it names, "not just ... but ...", "whether you ... or ...",
dashes as breath, exclamation marks, praise; letters without a file in the game, or that every program uses; colours that
`src/art/palette.ts` does not have; line drawings up to 48 pixels, emoji, arrows and dingbats. What only a reader can judge is
listed apart and never counts as passed: three in a row, endings that sum up, questions with something behind them,
sentences of one length, headings that repeat their text, words that sell, any of the forbidden things inside quoted words,
colours put together while the game runs, small shapes that a style sheet turns into an arrowhead or a lozenge.

It does not see: colours in photographs, the mean tones that stand in for the photographed ground, and colours inside the
graphics chip's programs; signs that the map's code draws stroke by stroke (today a star, a plus and a cross in
`src/render/effects.ts` and `overlay.ts`); rounded corners, shadows and gradients; titles in spaced capitals; and whether the voice is
the steward's.

**`npm run check:streets`** lets the test player lay out the towns of all eight missions for four years and looks at
every two neighbours: next to one another on the same side of a road, or facing one another across it. A side street
between two houses is no gap: there the row ends.

| Measure | Limit | Why |
|---|---|---|
| Neighbours of one kind that show exactly the same picture, all towns together | 1 pair in 20 | Four looks dealt out by chance would give 1 in 4. A real street has the odd pair of twins too, as at Dahshur |
| How uneven the gaps on one side of a street are: standard deviation divided by mean, in the towns that grew by themselves, together and each with ten gaps or more | at least 0.47 | As uneven as between the loose homes of Nekhen, 0.5 to 5 m; that all widths between were equally common is a guess |

The evidence is in `docs/research/life/town-plans.md`. On this version that sheet is still a draft; the full one comes with the
living town (pull request 1). The limit for the gaps is one for the eye. It is no fact about every age: in later towns homes
stood wall to wall and the lanes between the blocks differed less, in the fourth mission's time 1.3 to 2 m. The fifth and the
seventh mission have towns laid out by the state, where even gaps are right; they are told, not judged.

It does not see whether two different pictures are different enough. Yards, low walls and trees in a gap are counted, but the
gap counts all the same. The gaps are laid by the test player, not by the game, so they say how a town looks that is built that
way, not how every player's town looks. And the map has whole tiles of 4.6 m only, so that most gaps are one or two tiles wide; the
commonest width is told beside each town.
