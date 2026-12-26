# The engine of lives

For whoever adds a company, a kind or a movement to the living town. What the town shall be is in `living-town.md`; what was decided on the animals is in
`animals.md`; this note says how the machine in `src/life/` works and where it bites. State of 25 December 2026.

## The parts

| File | What it does |
|---|---|
| `town.ts` | the engine: who lives here, whose turn it is, steps begun and ended, fear, rising water, who is in sight |
| `company.ts` | the class to write: beings that belong together and to a place |
| `companies.ts` | the list of all sorts of company. Its order is the order in which they are founded |
| `being.ts` | one person or beast: place, speed, act, size, temper, clock, its rows of steps |
| `steps.ts` | the steps of which a life is written: `go`, `stay`, `follow`, `fly`, `soar`, `ride`, `leap`, `waitFor` |
| `whys.ts` | the closed list of reasons. Each has its sentence on the card |
| `walk.ts` | how a body moves over ground and through water |
| `flight.ts` | how it flies, circles, darts, hangs, leaps |
| `ways.ts` | the way from place to place over the tiles, for each sort of walker |
| `land.ts`, `places.ts` | what each tile is now, how deep the water stands; and "the nearest quiet bank", "shade", "a rubbish heap" |
| `kinds/` | what is true of a kind: length, speed, weight in a curve, how near a man may come |
| `clock.ts`, `weather.ts`, `needs.ts` | hours, wind and heat, hunger and thirst |
| `beasts/` | the companies of the animals. `presence.ts` says which wild kind is met in which mission and month, `keeps.ts` the same for the tame ones, `valley.ts` puts both together for the page "Beasts and birds" |
| `errands.ts`, `hands.ts` | the people of the homes, still in a simple form |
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

- `sites` is asked every two seconds. The same company must always give the same number: the id of a building, a tile, a running number.
- `keep(role, kind, count)` asks for so many. New ones arrive; one too many goes after 25 seconds, because numbers in the state waver. `town.dismiss` sends somebody away at once.
- A kind without a body does not appear. In the tests every kind has one with every act (`stand-in.ts`): **a new act has to be added there by hand.**
- All chance comes from `dice` or `scatter`, never from `Math.random`: the same state and clock give the same town.
- When a town is opened, everybody is put where they would be by now: `think(0)` once for each company, then passes in which steps are skipped (`me.skips`). A herd may
  therefore be out already. A test about its pen lets a day pass first.
- `me.temper.bold` and `me.temper.lively` may be told on the card only where they change what somebody does (`telling.ts` keeps the list).

## Steps

- A step ends with true if it went as wanted, else false: the way was closed, the one to be followed has gone. `me.arrived` says the same.
- Each step has a reason from `whys.ts`. A reason without a sentence in `life.en.ts` fails a test, and so does a sentence that nobody can ever cause.
- `go` takes `near` (close enough), `pace`, `by` (another walker's ways), `into` (a building, by its door), `gate` (a pen between the houses), `face`, `waits` (the leader stands as long as this is
  true) and `gait` (creep instead of walk).
- `follow` keeps `behind` and `side` of another; `towards` says where that one is going, if the way it faces does not; `most` is the quickest it hurries.
- `ride` puts somebody on a back or a deck. The rider's `bearer` moves it; it has no ways of its own and nothing gives way to it.
- `stay('under', …)` is out of sight: a hippo on the river bed, a mouse in its hole. `town.putUnder` begins there. `me.holed` is a hole in the ground.
- A `stay` for somebody in the air becomes circling, with the same reason.
- An act on the spot begins only when the body stands. A call is heard when the body really does it (`Town.calls`), a quarter of a second later, when the mouth opens.

## Size, speed, room

- Lengths and speeds are true ones; a tile is 4.6 metres. `Kind.length` and `breadth` measure a middling one of the kind. `Kind.size` is the scale against the model, which
  may be borrowed from a larger cousin; `Kind.aloft` is the scale of the body in the air against that. `being.room` is the half of what it needs to stand.
- The step advances with the ground covered (`stride` of the act), so no foot slides. A curve is as wide as speed and `grip` allow: speed × speed ÷ grip. Small beasts need a larger `grip` and `brake`, else they
  circle round their goal.
- **Who gives way:** the tiny to the large and small beasts to people, quickly. Of two equals who have come to stand in one another, the one that walks makes room, else the one that came to the town
  later; whoever lies is left lying. A big one pushes a small one aside more than the other way round. Whoever cannot get on for 2.2 seconds takes a step to the side, turns and goes round, and after two tries squeezes past.
- **Water:** those who are at home on it (`atHomeOnWater`) float and drift; others swim if `Kind.swims` says so, else they stay out of what is deeper than `wades`. How deep the body lies: `draws`.
- **A herd at a gate:** the pasture's gate is 0.32 tiles wide. How it goes through changes when sizes change by one part in a hundred; run the herd tests after any change to `kinds/kept.ts`.

## Ways

- One search (A*) for each journey, a bounded number of tiles at each look; whoever waits for a way looks about. `ways.near` and `sameLand` answer cheaply whether one can get somewhere at all.
- **A swimmer's ways lead over land too**, because a crocodile may walk. Whoever wants "over the water" asks for the ways of a boat: `town.edgeFrom('boat', x, y)`.
- `Closed` ground is houses, walls, pens. Beasts of a herd keep off sown and standing corn; the wild keep off roads, dikes and houses.

## What is watched

`tests/unit/life/watch.ts` looks at every being thirty times a second for what cannot be: in a wall, in deep water, far from the water, standing in another, walking through another, sliding, jumping, spinning, out of nothing, waiting
for ever, waiting for a way, to and fro, no steps. By hand:

```
node scripts/dev/life-diary.mjs --town m5 --seconds 330 --check            three saved towns: m1, m5, m8
node scripts/dev/life-diary.mjs --town m5 --seconds 200 --of herds --role cow    what one of them does
node scripts/dev/life-diary.mjs --town m8 --seconds 60 --time              milliseconds for each look
node scripts/dev/shot-town.mjs --town m5 --find cow,ibis --zoom 2.4        pictures from the real game
```

`--still` stops the calendar, which otherwise runs 200 days while a shown day passes. Watch both: with it the flood comes and goes over the beasts' heads, without it their day can be followed. On 25 December: 34 cases in 27,000 minutes of life, most of them two
backs that touch at a gate.

## Not there yet

- The people: every rank with its home, age, trade and day (`folk.ts`, `plan.ts`, `trades/`), their bodies and tools. Today `errands.ts` lets them fetch water, go to work, rest at noon and sit before the door.
- Boats with crews (`boats.ts`), feasts, burials, visitors and small scenes (`happenings.ts`).
- Whatever joins beast and man: donkeys under loads, oxen before the plough and on the threshing floor, ropes from a hand to a collar.
