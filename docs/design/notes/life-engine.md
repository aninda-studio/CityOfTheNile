# The engine of lives

For whoever adds a company, a kind or a movement to the living town. What the town shall be is in `living-town.md`; what was decided on the animals is in
`animals.md`, on the boats in `boats.md`; this note says how the machine in `src/life/` works and where it bites. State of 31 December 2026.

## The parts

| File | What it does |
|---|---|
| `town.ts` | the engine: who lives here, whose turn it is, steps begun and ended, fear, rising water, who is in sight |
| `company.ts` | the class to write: beings that belong together and to a place |
| `companies.ts` | the list of all sorts of company. Its order is the order in which they are founded |
| `being.ts` | one person or beast: place, speed, act, size, temper, clock, its rows of steps |
| `steps.ts` | the steps of which a life is written: `go`, `stay`, `follow`, `fly`, `soar`, `ride`, `aboard`, `ashore`, `sail`, `leap`, `waitFor` |
| `whys.ts` | the closed list of reasons. Each has its sentence on the card |
| `walk.ts` | how a body moves over ground and through water |
| `flight.ts` | how it flies, circles, darts, hangs, leaps |
| `afloat.ts` | how a hull moves on the water |
| `ways.ts` | the way from place to place over the tiles, for each sort of walker |
| `land.ts`, `places.ts` | what each tile is now, how deep the water stands; and "the nearest quiet bank", "shade", "a rubbish heap" |
| `floors.ts`, `folds.ts` | the inside of yards and pens: where one can stand, and the way round a wall inside a footprint |
| `fabric.ts` | the yards, pens, ovens and walls that grow between the buildings |
| `kinds/` | what is true of a kind: length, speed, weight in a curve, how near a man may come, and the looks that it is seen in |
| `clock.ts`, `weather.ts`, `needs.ts` | hours, wind and heat, hunger and thirst, and how alarmed the shy are by one who comes |
| `crowd.ts`, `unrest.ts` | who stands near whom now; and where people have gone about in the last minutes |
| `laid.ts`, `traces.ts` | things without life: what somebody has put down, goods, ropes, stakes, planks, mats; rings, wakes and splashes on the water |
| `quayside.ts`, `porters.ts` | what there is to carry at a dock between two ships, and the men of the town who do it |
| `ids.ts` | which body, movement and coat of the files belongs to a name |
| `boats/` | the companies of the boats, their channel, their traffic and their places at the bank: `boats.md` |
| `beasts/` | the companies of the animals. `presence.ts` says which wild kind is met in which mission and month, `keeps.ts` the same for the tame ones, `valley.ts` puts both together for the page "Beasts and birds" |
| `errands.ts` | the day of the people in the homes, still in a simple form: water, work, rest, the doorstep |
| `hands.ts` | who works where: as many as the rules count there, by rank, by sex and by the age of the mission |
| `atwork.ts`, `handwork.ts`, `loads.ts` | work at the places that the pictures name: the movement, the tool, the load, and the way to and fro with it |
| `fieldwork.ts` | rows of reapers and hoers, the sower, gleaners and a piper, where the corn is painted and not where the tiles have it |
| `wardrobe.ts`, `sticks.ts` | who wears what; the stick of herdsmen, drivers and old men |
| `telling.ts` | the lines of the card. Words: `src/content/text/life.en.ts`, chosen by `src/ui/game/being-words.ts` |
| `voices.ts` | who is heard, and when. Sounds: `audio.md` |

## To write a company

```ts
class Doorstep extends Company {
  muster() { this.keep('dog', 'dog', 1); }              // who belongs to it now
  think(seconds) { … }                                  // about twice a second, for all together
  *live(me) {                                           // what one of them does next
    yield go(bank, 'water', { near: 0.1 });
    yield stay('drink', 4);
  }
  startled(me, by, alarm) { return null; }              // a row of steps, 'again', 'calm', or the usual answer
  arrive(me) { … }  *depart(me) { … }                   // from where it comes, and how it goes for good
  card(me) { return { lines: [line('door')] }; }
}
```

and an entry in `companies.ts`: `{ name, sites: (town) => numbers, found: (town, site, sort) => new Doorstep(town, site, sort) }`.

- `sites` is asked every two seconds. The same company must always give the same number: the id of a building, a tile, a running number. Only a sort that says `ofBuildings: true` has a `building`; a band of gazelles with the number 3 does not belong to building 3.
- `keep(role, kind, count)` asks for so many. New ones arrive; one too many goes after 25 seconds, because numbers in the state waver. `town.dismiss` sends somebody away at once.
- A kind without a body does not appear. In the tests every kind has one with every act (`stand-in.ts`): **a new act has to be added there by hand.**
- All chance comes from `dice` or `scatter`, never from `Math.random`: the same state and clock give the same town.
- What several companies share (who works where, the rows in the fields, the traffic on the river, the count of the ground) belongs to `town.inCommon(Class)`: one of each for a town, made when first asked for and gone when another game is opened. Do not keep a table beside the town: people are numbered from 1 again in every game, and until 30 December 2026 four such tables gave the work of those who were gone to whoever bore their numbers next.
- When a town is opened, everybody is put where they would be by now: `think(0)` once for each company, then passes in which steps are skipped (`me.skips`): a `go` puts somebody at its goal, a `follow` beside the one
  before, a short `stay` is over at once. **A wait of three seconds or more ends this for whoever has it**, and there they stand: so no row may begin with one if somebody is to be in place. A herd may be
  out already. A test about its pen lets a day pass first. After these passes nobody skips a step any more: whoever has not arrived walks there, because somebody looks.
- `me.temper.bold` and `me.temper.lively` may be told on the card only where they change what somebody does (`telling.ts` keeps the list).
- `joins(role)` and `parts(me)` say whether somebody may come or go just now: a calf appears in the pen, not in the field. The fourth word of `keep` says for each number whether it is there at all.
- `keepYoung(role, kind, most, births, birthday)` keeps the young of a year: each comes on its own day, grows (`me.grown`, `me.days`), and goes when it counts as grown.
- `lay('fodder', x, y)` puts something on the ground (`this.laid`). It is drawn like a body, four of them count as one figure in a crowded picture, and it is neither tapped nor walked round: so it has to be low, or its company
  keeps everybody off it. A thing that does not lie still has `moves`, which puts it where it belongs at every look and says whether anything is seen of it: goods go with the ship, a rope follows her bow, the tide covers a stake.
- What a kind may look like stands in `Kind.looks`: a share for each look, by age. `me.look` is drawn once from the seed; `me.horns` hangs on the head as a load.

## In turns

The living may cost a middling telephone two thousandths of a second a look, and a browser that runs without its optimiser takes three to four times as long for the same. So nothing is worked out more often than anybody can see.

- Who is in sight lives on at every look. Whoever is out of sight does so at every eighth, in one larger step; as soon as they come into view they are brought up to the hour.
- Each company thinks about twice a second (`THINKS_EVERY`), each at a moment of its own. `think(seconds)` says how much time has passed.
- Who stands near whom (`crowd`) is entered anew twenty times a second.
- When something has been built, the sorts with a building of their own are founded at once, the others one after the other, one sort a look; companies are asked four at a look who belongs to them now.
- A count of ground ("how much quiet bank is there") stands for eight seconds. Prices of ways change only where the land has changed (`land.turned`), and the map falls into new parts only when a tile has opened or closed.
- Whether two places of a yard hang together is read off a drawing (`floor.joined`), not searched. The search was what stopped the game for a second whenever a house was finished.

`turns.test.ts` compares each of them with doing it all at once. Loops that run over everybody use an index: without the optimiser `for … of` is slow. Measured on m5 in a cloud machine, normal zoom, in thousandths of a second a look, mean and longest:
before 0.45 and 66, without optimiser 2.2 and 1,024; now 0.18 and 10, without 0.89 and 28. The whole script of the
game, in the largest test town at phone size with all its figures: 3.5 a picture, without optimiser 6.3
(28 December 2026).

## Hours

A shown day takes about three minutes, and each company is at another hour of it: `Clock.of(seed, day)`, another one when the town is opened on another day. Tests open a town at an hour of their choice.

- The clock almost stands while its people are on the way (`goesOn`, 0.12): sixty metres would else cost half a morning. Whoever goes about for its own sake, a dog or a cat, sets it higher.
- `haste(clock)` slows the hours that are worth looking at. A herd feeds at 0.3 of the usual pace. Without it beasts walked most of the time, because ways are as long as in life and meals were not.

## Steps

- A step ends with true if it went as wanted, else false: the way was closed, the one to be followed has gone. `me.arrived` says the same.
- Each step has a reason from `whys.ts`. A reason without a sentence in `life.en.ts` fails a test, and so does a sentence that nobody can ever cause.
- `go` takes `near` (close enough), `pace`, `by` (another walker's ways), `into` (a building, by its door), `gate` (a pen between the houses), `face`, `waits` (the leader stands as long as this is
  true) and `gait` (creep, or feed while creeping, instead of walk). `atMost` gives the highest speed on the way out through a yard and its gate, asked at every look: heavy beasts cannot stop at once, so slow them down
  instead of stopping them. `insists: false` is for steps that do not matter: whoever is held up for half a second leaves it and thinks again. Without it a grazing cow trod to and fro for a quarter of a minute
  because a neighbour stood on its next bite. Ask `town.hasRoom` and `town.clearTo` before such a step; they are cheap.
- **A goal may bring its own way** (`Point.way`, the ends of its straight stretches). With `trodden: true` one keeps to that way and not to a side of one's own, and goes on over the dry edge of a tile that is river by the count:
  so people go down the bank. Without it a flight or a detour keeps the side on which its walker always goes. **Such a trodden way is kept when the land changes on the way**, because its walker has seen it itself; any other is
  asked for anew by the tiles. Inside a yard it leads straight past things that the drawing of the floor shows as closed. Until 30 December 2026 it was asked for anew too, and with a calendar that turns every second whoever went down to the water stopped in the middle of the last dry tile.
- `deep` says at how much water a walker stops: a crane that wades goes no farther than to the brink of a deep pool, although its goal lies beyond it.
- A `go` that takes far too long is broken off. If less than a tile was left, it counts as arrived: ask how far it is to the spot before anything depends on it.
- `follow` keeps `behind` and `side` of another; `towards` says where that one is going, if the way it faces does not; `most` is the quickest it hurries. Beside a wall it keeps in the track of the one
  before, and through a gate it goes the way of the one before. Three or more in a row walk like a raft unless each has its own distance and waits until the one before has set out (`inFile`, `band.ts`). Nobody
  may wait for one that only follows it: both would stand for ever.
- Where one is going, for those who follow, is told by the way it has come, as by the rope of a sledge (`goesTowards`). By the way it faces the whole file swung at each step it took aside. Whoever follows one that stands
  where it cannot get to, on the other bank, goes as near as it can and waits there.
- `ride` puts somebody on a back or a deck. The rider's `bearer` moves it; it has no ways of its own and nothing gives way to it.
- `aboard(boat, seat, act, …)` is a ride on which one walks: over the deck to the seat, up on a roof, and by a seat that lies on the bank back to the ground. The act begins, and its seconds count, when one is there.
  `on` says how high the deck lies where one is on the way: without it men walked across a curved deck at the height of their goal.
  The step after it must be able to begin on the ground: **a `go` neither lowers whoever still stands on a deck nor shows whoever was hidden by hand.** Bring them down by an `aboard` to the bank first, and set `me.hidden` back yourself.
  A `sail` and a `ride` claim no room, so `town.taken` knows neither a boat nor her crew.
- `ashore(boat, point, act, …)` takes one of a crew to a point of the bank beside her, or from one to the next. He stays hers all the while (`me.bearer`, `me.ashore`), goes straight there, wades, and swims where he must. So whoever writes such a row looks for the way first (`boats/bank.ts`) and
  brings him back over her rail at the end. His place counts for `town.taken`. **Whoever is aboard gets no `stay` and no `go`**: both drop him from the boat.
- `sail(helm, seconds, why)` moves a boat. Its `helm` is asked at every look for the point to make for, the speed through the water, the stream, whether oars, poles or a sail drive her (`driven`; without it she only drifts and cannot be
  turned), the act of her hull, and `berth`, the heading in which she is to lie: with it she is brought there by poles, without it she is under way. One object for each boat, written anew each time.
- `stay('under', …)` is out of sight: a hippo on the river bed, a mouse in its hole. `town.putUnder` begins there. `me.holed` is a hole in the ground.
- A `stay` for somebody in the air becomes circling, with the same reason.
- **Whoever waits with something in the hands holds it as on the way**: for each manner of bearing there is a standing movement (`hands-still`, `yoke-still`, `staff-still` …), and `stand` takes it by itself (`atRest` in `walk.ts`).
- An act on the spot begins only when the body stands. A call is heard when the body really does it (`Town.calls`), a quarter of a second later, when the mouth opens.

## Size, speed, room

- Lengths and speeds are true ones; a tile is 4.6 metres. `Kind.length` and `breadth` measure a middling one of the kind. `Kind.size` is the scale against the model, which
  may be borrowed from a larger cousin; `Kind.aloft` is the scale of the body in the air against that. `being.room` is the half of what it needs to stand.
- The step advances with the ground covered (`stride` of the act), so no foot slides. A curve is as wide as speed and `grip` allow: speed × speed ÷ grip. Small beasts need a larger `grip` and `brake`, else they
  circle round their goal.
- **Who gives way:** the tiny to the large and small beasts to people, quickly. Of two equals who have come to stand in one another, the one that walks makes room, else the one that came to the town
  later; whoever lies is left lying. A big one pushes a small one aside more than the other way round. Whoever cannot get on for 2.2 seconds takes a step to the side, turns and goes round, and after two tries squeezes past.
  Nobody goes round the tiny, round those of its own heap of young, round its mother who lies there to be sucked, or round a boat at the bank to which it goes.
- **Water:** those who are at home on it (`atHomeOnWater`) float and drift; others swim if `Kind.swims` says so, else they stay out of what is deeper than `wades`. How deep the body lies: `draws`. How much it
  stirs the water: `stirs`.
- **How deep it is** is asked with `land.depthAt(x, y)`, which reckons as the painted water does (`src/render/land/edge.ts`): whoever changes the formula in the shader changes it there. `land.lasting(x, y)` leaves
  out what will have run off in 45 days. At the height of the flood nothing lasts in this sense: ask `places` for a `basin` then. `town.dry(x, y)` means dry now and for some weeks, `high` ground (`land.safe`) is where
  neither this flood nor the next one comes.
- **The bare bed** is ground of its own (`G.Shelf`): sand of the river that has come out of the water, by the painted level and not by that of the rules. One walks on it, herds go down over it to drink, a crocodile
  suns itself at its edge, and nobody builds or grazes there. The water off it is shallow for a tile and more: whoever dives must first run to where it is deep enough (`plunge` in `beasts/river.ts`), or it vanishes in
  water to the ankles.
- **Who goes into a field stands in it** (`me.corn`, eased towards `me.amid`): `land.cornAt(x, y)` gives how high the grain, flax or stubble stands that one looks over to see a pair of feet there. It reckons with the painter's own
  outlines, banks and heights (`src/render/land/corn.ts`), so whoever changes a formula in the land's shader changes it there; `corn.test.ts` reads both. Two fifths of that height hide the body, because reapers have trodden down
  what is next to them, and never more than .45 of its own height, so that nobody is lost in the corn. Both shares were chosen by eye. It is asked for at every fourth look and costs about two hundredths of the time that the
  living take, measured in Giza's harvest without the optimiser.
- **A swamp is mud with pools.** `G.Marsh` is ground to walk on, and the pools between its reeds are water for `depthAt` as for the painter (`WaterEdge.pool`): ducks swim there, frogs sit at the edge. Whoever goes on foot is
  given a place on wholly dry ground (`places.near`), and a flock that does not swim looks at the whole of its next step before it takes it (`Flock.passes`). Where the arm has fallen dry the ground is `G.Parched`:
  cracked mud, dust, good to cross, nothing to eat.
- **A herd at a gate:** the pasture's gate is 0.32 tiles wide. The large go through its middle, the small on two sides (`sideIn`). How it goes changes when sizes change by one part in a hundred; run the herd tests
  after any change to `kinds/kept.ts`.
- **How one comes to a stand:** at full pace until the way left is just enough to stop in (`stopsIn`), so that it stands within six hundredths of a tile of its goal and never goes past it. Beds, heaps and troughs are measured
  as finely. Whoever is stopped on the way glides on, a cow about a hand's breadth: reckon with it before asking what lies under its mouth (`hasABite`).

- **People and a rising river.** `town.waterComes` sends away whoever *stands* where the water comes up, also in the flood season where it will come within weeks; whoever is on a `go` walks on, by a way that was dry when it set out. The
  calendar goes 95 days while somebody walks 25 tiles. So a company whose people walk far asks before they set out whether the way will hold (`inTime` in `boats/ferry.ts`). `land.soonAt(x, y)` tells how deep it will be in five seconds.

## Over the edge of the map

- **Whoever comes or goes does so through the haze** (30 December 2026). Land, river and all that lives fade out over 1.25 tiles beyond the edge (`OUTSKIRTS` in `src/render/land/water-glsl.ts`). If somebody looks there, a newcomer
  is set 1.4 tiles out and walks in; else it begins on the first tile inside. `town.dismiss` lets one go out in the same way, after the farewell of its company (`depart`). `yield* town.over(me, why)` leads out whoever will come back:
  a hedgehog whose hole lies beyond the edge, a man who lives over there. Birds come from three tiles out, large boats from three, skiffs from two.
- **Beside the map there is no ground**: `land.holds(x, y)` is false there and `groundAt` says closed. Only a trodden `go` with a way of its own leads across, and nobody leaves footprints there.
- **Whom the flood or a wall keeps from leaving waits**, tries again every half minute, and is taken away only while nobody looks. Before, a fawn was taken off a wet plain in the middle of the map before one's eyes.
- `tests/unit/life/edge.test.ts` goes through the first village and asks of everybody who is new or gone where they were at the last look. Doors, holes and the water under which somebody dived are the only other ways out.

## Ways

- One search (A*) for each journey, a bounded number of tiles at each look; whoever waits for a way looks about. `ways.near` and `sameLand` answer cheaply whether one can get somewhere at all.
- **For water one goes down a trodden way** (`places.landingNear`, `places.wayDown`; the ways themselves are those that the painter wears into the bank, `src/render/land/landings.ts`). Everybody keeps to the right, so that those with
  full jars come up past those who go down. At the foot there is room for seven, 80 cm apart and just before the brink. Whoever finds it full waits beside the top and not on the way, and where somebody waits already
  one rather goes four tiles farther to the next way. In the flood the water's edge is nearer than any of them. A `go` ends up to a twentieth of a tile from its goal, so a place at a steep edge lies a tenth of a tile
  before it (`brink` in the wish), or somebody stands in water over the head.
- **A swimmer's ways lead over land too**, because a crocodile may walk. Whoever wants "over the water" asks for the ways of a boat: `town.edgeFrom('boat', x, y)`.
- `Closed` ground is houses, walls, pens. Beasts of a herd keep off sown and standing corn; the wild keep off roads, dikes and houses.
- **What is near as the kite flies may be half round the village.** `ways.around` measures the way on foot to every tile within reach, `ways.afoot` reads it. It counts tiles, not what they cost.
- A few steps need no search: `ways.hop` goes straight, close along a wall too.
- **Inside a footprint the tiles know nothing.** Yards, pens and houses have a floor (`places.yard(b)`, `places.yardIn(piece)`), read off the models; `across(yard, from, to)` gives the way over it. A model that has changed
  needs `floors.py make NAME`, or its people walk through its new walls.
- **A beast has a head and a rump as well as a middle.** Its ways through a yard are found for the whole of its body (`leeway.ts`): straight stretches between stands at which it turns, each measured against every cell of the
  floor that the body so much as touches (`floor.bears`). Where it cannot turn it goes backwards for as far as it must, at three times the cost. `me.careful` says that it keeps to such a way: it walks on only when it faces
  along it, stops at each bend, and comes to within two hundredths of a tile of it. If there is no such way it goes by the way for its middle, as people do. Whoever is stopped before a gate goes on by that gate and not
  through the wall beside it (`isBefore`). One search costs up to nine thousandths of a second without the optimiser, and there is about one in three seconds in a large town.
- **`me.tie()`** gives a beast collar, rope and peg as long as it stays; the next step that moves it takes them off.

## In the air

- **A `fly` ends in an approach.** The bird makes for a point 2.4 tiles downwind of its place, comes lower on the way, turns into the wind (`me.coming`) and lets itself down. Who is too high above its place for that
  goes round on still wings first (`me.winds`, `windDown`): from six tiles up, about once, for seven to twelve seconds. Nothing but a `plunge` sinks faster than `SINKS`.

## Fright

- `Kind.shy` has three distances for a man who walks straight up: it looks up, it goes, it flees. `alarmAt` shortens them for the bold, for those who are used to people (`company.used`), for who only goes past, and
  most for who stands at work; it lengthens them for who runs. In a test a man who is merely put somewhere counts as standing at work: let him walk.
- Only kinds with `scares` or `awes` frighten anybody, and most only smaller ones. `town.fallsOn` frightens whoever is under a falcon that drops.
- `town.unrest.at(x, y)` says about how many people go about there: a wish with `calm` keeps away from it.
- A flock that was put up is not put up again at once, and one that was driven off twice leaves the ground.
- **Which way it flees** (`town.awayFrom`): straight on, at most at a right angle to whoever comes; where walls stand there, round their corner (`ways.out`), keeping off that one and off everybody else it fears on every step of
  the way; past the other only out of a dead end. A small one in the corner of its tile goes at least to the middle of it: an empty way once sent a goose to nowhere. The step gets the way with it (`Go.way`), or the engine would look for a shorter one, and the shorter one led a jackal past the dog.
- **A new fright takes the place of the last** (`interrupt(me, row, true)`). An interrupted flight used to be taken up again, so that a beast frightened twice ran back to
  where it had been running at first, past the very one that had turned it. A prowler that a dog has seen off bends towards its hole, as far as the dog leaves room (`awayFrom`, last argument).
- When a flight is over call `me.gotAway()`: it looks back, and whoever comes after it frightens it anew. Else it stood there for up to seven seconds and let them come.
- `Kind.looksRound` is how often it looks for danger, 0.6 seconds for most, 0.25 for those who let one come near. `Kind.wary` never gets used to people.

## What is watched

`tests/unit/life/watch.ts` looks at every being thirty times a second for what cannot be: in a wall, in deep water, far from the water, standing in another, walking through another, sliding, jumping, spinning, out of nothing, waiting
for ever, waiting for a way, to and fro, off the floor of a yard with any part of the body (`onItsFloor`; people so far only with their middle), no steps. By hand:

```
node scripts/dev/life-diary.mjs --town m5 --seconds 330 --check            three saved towns: m1, m5, m8
node scripts/dev/life-diary.mjs --town m5 --seconds 200 --of herds --role cow    what one of them does
node scripts/dev/life-diary.mjs --town m8 --seconds 60 --time              milliseconds for each look
node scripts/dev/shot-town.mjs --town m5 --find cow,ibis --zoom 2.4        pictures from the real game
```

`--still` stops the calendar, which otherwise runs 200 days while a shown day passes. Watch both: with it the flood comes and goes over the beasts' heads, without it their day can be followed. On 25 December: 34 cases in 27,000 minutes of life, most of them two
backs that touch at a gate.

Helpers for tests stand beside it: `in-town.ts` opens a town at a day and an hour and holds the hour, `one-company.ts` has one company and a man, `herd-of.ts` a pasture, `listen.ts` hears the town where its houses stand closest, `report.ts` plays the real rules to a day.

## Not there yet

- The people: every rank with its home, age, trade and day (`folk.ts`, `plan.ts`, `trades/`). Today `errands.ts` lets them fetch water, go to work, rest at noon and sit before the door. Their bodies, dress, tools and the
  movements of their work are there (`living-town.md`, progress of 30 December 2026); their households, their names and the order of steps in each trade are not.
- Feasts, burials, visitors and small scenes (`happenings.ts`). What the boats still lack stands in `boats.md`.
- Whatever joins beast and man: donkeys under loads, oxen before the plough and on the threshing floor, ropes from a hand to a collar.
