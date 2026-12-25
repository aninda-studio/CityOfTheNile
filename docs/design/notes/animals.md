# The animals

25 December 2026. The project's owner asked, in these words: "add non-human living characters and animals to the
game as well." This note holds the designer's decisions. What is true of each kind, in which period, how large and
how fast it is, when it is about and how it lived with people stands in `docs/research/life/animals-kept.md`,
`animals-wild.md`, `birds.md` and `small-life.md`, and in part 4 of `docs/research/visual/people-animals.md`. How bodies are made,
how lives are run and how they come onto the screen: Contracts 2, 3 and 4 of `living-town.md`.

## Decisions

1. **Real animals, no others.** Every kind in the game lived in the valley, or was brought there, in the period of the
   mission that shows it, and a sheet says so. No gods, no spirits, no monsters, no talking beasts: the game keeps to what
   can be known. What the Egyptians believed of an animal may be told in its note, as their belief.
2. **Each is somebody.** An animal has a home (a pen, a doorstep, a hole in the bank, a tree), an age, a sex, a size and a coat of its
   own, a place among its kind, and a temper: bolder or shyer, livelier or lazier. The temper changes how it behaves (how near it lets
   people come, who is first at the water, how long it sleeps) and is told in one dry sentence on its card. It comes out of the same
   gate every day, grows up, grows old and is followed by a young one.
3. **Needs lead, habits shape.** Hunger, thirst, tiredness, heat, fear and company decide what an animal does next; its kind says how it does it,
   and the hour, the season and the weather push. Nothing walks about only to be seen. An animal at rest is a picture
   of life too: most beasts lie or stand most of the time.
4. **Kept animals come from the town.** They stand where the rules and the ranks put them, never where nothing would explain them:

   | From | Who |
   |---|---|
   | Pasture | the herd: cattle, sheep, goats, donkeys, by the mission; its dog; as many as the place is kept well |
   | Homes, by rank | dogs, goats at a peg, a pig, geese and ducks in a pen, later cats; in a rich yard a tame crane, a gazelle, a monkey |
   | Fields | plough cows at sowing, sheep or goats to tread in the seed where the sheet has it, donkeys at the harvest, cattle on the threshing floor and on the stubble |
   | Granary, bakery | mice and sparrows, and from mission 7 the cats that hunt them; pigs at the brewer's waste |
   | Market, dock, storehouse, quarry | donkeys, from mission 3 (mission 2: at most one or two) |
   | Hunters' camp, guard post | hounds |
   | Town centre, temple | what the sheet gives to such a house in that age, and nothing more |

5. **Wild animals come from the ground.** Deep water, shallows, bank, marsh, wet field, dry field, tree, town, desert edge and cliff
   each have their own. How many there are follows how much of such ground there is and how quiet it is.
   **The wild draws back as the town grows**: a beast keeps its distance from buildings and from fields where people work, so the hippos of
   the first year lie elsewhere when there are quays, and the gazelles are seen no more near the village. Others come because of the town: sparrows,
   kites, rats, dogs' cousins at the rubbish.
6. **The year is told by animals.** Fish and frogs over the flooded fields; herds on the mounds, fed from bundles; snakes that come up to
   the houses with the water; ducks, cranes and storks in their months; wagtails and egrets behind the plough; larks and quail in the corn; mice, doves
   and sparrows at the harvest; everything panting in the shade in the great heat; everything hidden from the hot wind. Months are those of the sheets.
7. **They answer one another, and people.** Every kind has a distance at which it lifts its head, one at which it goes, and one at which it flees; from people at
   work it needs less room than from a stranger who runs. A falcon puts up the doves. A dog sees off a jackal, knows its own people and
   follows them. People keep an eye on the bank where a crocodile lies, and drive a hippo out of the corn with noise.
   Herds follow the herdsman, and the first cow follows the calf that he carries through the water.
8. **True bodies, true movement.** Sizes, speeds and gaits are the sheets' numbers: a donkey trips, an ox sways, a hyena slopes, a wagtail
   runs and stops and wags, a kite hangs and tilts its tail, a crocodile slides in without a splash. Small animals are drawn at their true size: a
   sparrow is a few points of light and is known by its flock and its movement. Nobody is made larger than life to be seen better.
9. **Gentle and honest.** Hunting, slaughter, sickness and death belong to this world. They are told in words and shown soberly: no blood, no
   chase to the end, no beaten animals. Nothing is made cute.
10. **A tap says who it is.** The card names the animal, its age, whose it is and with whom it lives, what it is doing at this moment and why, and one
    thing that is known of such animals from the time, with its source. A soft mark goes with it while the card is open.
11. **A list that fills by itself.** In the notes of the game stands a page "Beasts and birds": one line for each kind that lives in this valley. A
    line is blank until the player has met such an animal (tapped it once). Nothing announces the page, nothing is won by it, and the
    list is kept with the settings of the game, not with a saved town.
12. **Nothing depends on them.** Animals never change stores, health or Ma'at: those are the rules' own business. They show what the rules say: an
    empty pasture has no herd, a hungry year has thin beasts and few dogs, a cattle sickness (where an event tells of one) empties
    the pen, a rich year fills the yards.
13. **Names.** People gave names to dogs and cattle, and a few of these names are known. An animal in the game bears a name only from the lists of
    names that a sheet gives for its period with a source. Before writing none. No famous animal is shown as if it lived in the player's town.
14. **Measure.** At most a third of the figures in sight are animals when people are many; never more than 220 at once; their lives
    cost at most 0.7 ms a frame on a middling telephone. With reduced motion they hold still like everybody else.
15. **Voices.** An animal is heard when it is in view and does what makes it call: a donkey at noon, geese at a stranger, frogs in the flood, a
    kite over the market, the hoopoe in the palms. Quiet, rare, never a loop.

## Which kind in which mission

(Filled from the four sheets when their second readers have finished; `src/life/kinds.ts` holds the same table for the program, and a test keeps the two the same.)

## Progress

(Each part of the work adds its notes here.)
