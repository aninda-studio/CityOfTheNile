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

The four sheets say it, each in the table of its part 2 or 4, and nobody copies it by hand: `src/life/beasts/presence.ts` holds the table
of the wild kinds, `keeps.ts` that of the kept ones and `STOCK` in `herd.ts` what a pasture has. Tests read the tables in the sheets and
compare, so evidence and game cannot drift apart. Which kinds have a line on the page "Beasts and birds" in which age follows from the same tables
(`valley.ts`).

## What was decided while building

**Who is there**

16. **Seldom means seldom.** The sheets say of a wild kind that it was there every day, most weeks, a few times a year or once in years. So a band of
    gazelles comes for a while and is gone again, and most games never see a hyena. A visit is thrown from the town's own seed: the same
    town has the same guests.
17. **Whoever is out at night goes into a hole by day** and is not drawn: the game has no night light, so jackal, fox, hyena, hedgehog and
    bat are met at dusk and at dawn. The barn owl and the night heron have bodies, but nobody sends them out: they would only be seen in the dark.
18. **The smallest live only where one is looking.** A lizard on a wall is a few points of light. Lizards, rats and mice are told only while the map is seen
    from near by, round the middle of the picture.
19. **What would be smaller than a point is not made.** Frogs, toads, crickets, scarabs, butterflies, dragonflies, flies and scorpions have no bodies. They show
    themselves by signs (a ring on the water, a splash before somebody's feet), by voices and in words.
20. **A herd is one of cattle, or one of sheep and goats**, never all together, because they graze differently; the mission says of what sort.
21. **Yards belong to ranks.** Tame cranes, a gazelle, a monkey and flocks of geese stand only where the sheet has them: with the great, not at every door.

**How they live**

22. **One gate, one way.** The herd gathers inside, goes out one after the other, the bold first and the donkey last, and comes home by the same gate before
    sunset. Whoever is shy waits. That order comes from the temper of each, so it is nearly the same every morning.
23. **Dogs know their people and the wild.** A dog barks at a stranger who comes near its door, goes at the heel of its own people, and runs at a jackal that comes
    near; the barking spreads from yard to yard. It never catches it.
24. **Egrets belong to a herd**, not to a place: they live on what its feet put up, and fly after it when it moves on.
25. **One skeleton for many.** Thirty skeletons carry 123 bodies. A sheep moves like a goat of its weight; what sets a kind apart is its size, its pace, its body and
    what it does. Without this the bodies would not fit into three megabytes.
26. **True speed, true length.** A cow walks a quarter of a tile in a second. The first version had them faster, so that more would happen; it looked
    like a film run too fast.
27. **In the air a bird has a second body** with spread wings, and its own size there: a stork with folded wings is a post, a flying one is two metres wide.

**How one gets to know them**

28. **A tap finds beasts a little beside the finger**: within twenty points on the screen, and never more than half a tile. A building or a field under the finger wins
    unless the animal is nearer to it than a few points. The card tells only what the engine really does with this one: if it says "shy", this animal lifts its
    head sooner.
29. **The page has a line for each kind of the mission's valley** and is blank until the player has tapped one. No count of what is missing, no reward.

**Voices**

30. **Recordings, not oscillators.** Birds were first made from sine tones. A made call is at best like the bird, a recorded one is the bird, and whoever knows
    the valley hears that. Free field recordings were found for 40 kinds of voices; who has none is silent, and storks and ibises are silent because they are.
31. **The voice belongs to the movement.** Where a head is large enough to be seen, the voice comes a quarter of a second after the movement began, when the mouth
    opens, and is left out if the movement was broken off.
32. **The ear is where the eye is**, a hundred metres above the ground at the usual distance. The air swallows high tones first. So a crane is heard over
    the whole valley, and a wagtail when one looks closely.
33. **Silence is part of it.** At most one animal at a time begins of its own accord, then there is quiet, mostly for seconds, now and then for a
    minute; and a kind that was just heard waits.
34. **Those of the river come with the river.** Hippos, crocodiles, turtles and monitors enter and leave where the water crosses the edge of the map, never
    where that edge is nearest: in a narrow map this is the desert, and a crocodile once lay eighty metres from the bank. When the flood runs off, whoever
    was left on the drying plain goes after the water. A test follows them through a year in three towns.

**What was tried and given up**

- *Herds that graze as one block.* They looked like a pattern; now each seeks its next mouthful a few steps on, away from the others.
- *Beasts that go round each other by turning on the spot.* Long bodies locked their horns and stood. Now one steps aside or backs, by rank and by who is in a hurry.
- *Voices at the moment when the animal is told to call.* It was often still getting up, and barked lying down.

## Not made, with the reason

- Viper: seen only at night. Water snake: rare. Otter, genet, porcupine, wild elephant, giraffe, rhinoceros: gone from the valley, or no sure sign that they were there.
- A pair of horses: only before a chariot, and there is none in the game. Bees and a dove loft: no picture of such a yard yet. A hyena kept in a yard:
  too little is known to show it as usual.
- Monkey, hyena, crocodile, gazelle, sacred ibis, Egyptian plover, pelican and cormorant are silent: no free recording was found.
