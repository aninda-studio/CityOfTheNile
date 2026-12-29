# Boats on the river

For whoever changes the boats: what was decided, on what it rests, what is a guess, and what was tried and given up. State of 29 December 2026.
The evidence is in `docs/research/visual/town-boats.md` (what they looked like, who sat where), `docs/research/life/nature-in-numbers.md` 6 (speeds,
stream, turning, wakes) and `docs/research/life/weather-and-people.md` ("boats' day"), all read a second time. The bodies are made by `art/blender/live/boats.py`,
the lives are in `src/life/boats/`. How a company of beings is written is in `life-engine.md`.

| File | What it does |
|---|---|
| `kinds/boats.ts` | what is true of each boat: size, how she is driven, how far she glides, how slowly she gathers way and turns |
| `afloat.ts` | moves a hull: under way, or brought to a place by poles |
| `boats/fairway.ts` | the channel: where the river is deep enough for a whole hull, and the stream |
| `boats/traffic.ts` | how the boats of one river keep out of one another's way |
| `boats/berth.ts` | where a boat lies at the bank, and whether there is ground to tie up at |
| `boats/crew.ts` | who sits where |
| `boats/voyages.ts` | the ships that pass, and those that call at a dock |
| `boats/ferry.ts`, `boats/fishers.ts` | the ferry with her passengers; two men on a papyrus skiff |

## 1. Which boats

| Mission | Small | Large | Skiff |
|---|---|---|---|
| 1 | none | none | none |
| 2 | canoe, paddled | crescent, paddled, no mast | yes |
| 3 | rowing boat | one pole mast near the bow, paddled down the river | yes |
| 4 to 6, free valleys | rowing boat | two-legged mast, tall narrow sail; down the river paddled in 4, paddled or rowed in 5, rowed in 6 | yes |
| 7 | rowing boat | one mast, one red steering oar on a post | yes |
| 8 | rowing boat | low wide sail, two steering oars | yes |

- No boat of any kind comes into mission 1, and no word about one. That is tested ("the first village"), and the words for boats are left out of the test on words that mission 1 may show for this reason alone.
- **A ship goes south under sail and comes north with her mast laid down**, because the wind blows from the north and the stream runs to it. Without a north wind she waits at the bank. By night everybody lies at the bank.
- **Small boats are seen on their way down only**, except where they are paddled (mission 2). They had sails too; nobody has modelled a small one yet, and a boat that rows south against the stream for a whole day would be wrong.
- The visits of traders in the rules come every few weeks of the calendar, that is every few seconds: far too quick for a boat of true speed. So the ship at a dock is one that lives on the river and calls there; it does not stand for a particular visit.

## 2. The channel

The river is five tiles wide by the map, but its bed is painted and has a shape: sand shelves out on the inner side of each bend. At the lowest water a hull has between 1.4 and 1.9 tiles at the narrowest places and
two to three in the middle of the range. `fairway.ts` keeps the middle of that channel and its breadth for every half row, for the lowest water and for full banks, from the *painted* edge, which wavers
by up to 0.3 tile against the stored line of the bank. Whoever asks that line lays a hull on dry sand.

The stream is 0.14 tiles a second at the lowest water and 0.3 in the flood, the means of the evidence sheet (its section 4.1).

## 3. How a hull moves

- Every speed is that through the water; the stream carries the hull besides. A ship makes as much way as sail and wind give her, up to the speed that her length allows, and stands still over the ground when the breeze is weaker than the stream.
- She gathers way slowly (twelve seconds for a large one), and has no brake. From a good speed a large ship needs seven tiles to stop with poles; without them she has lost only half her speed after eighteen. So every place where she may have to stop is looked for before she needs it (`paceBefore`).
- **She turns in a tighter curve than a real ship.** With way on a ship of this size needs a curve of several boat lengths. The river of the map is only five tiles wide, two lengths of her. Poles and oars always help here, and the curve comes out at two thirds of her length.
- **A hull that only drifts cannot be steered**: the water moves with her. A ship that let herself be carried down and then wanted to change to the other side turned broadside and blocked the river. So her crew gives her
  way as soon as she is off her course or somebody is before her, and her bow never points more than 0.7 radians out of the stream.
- Brought to a place by poles (`warps`) she goes by at most 0.1 tiles a second, with way and turn done at the same moment.

## 4. How they pass one another

- Whoever goes up keeps to the west bank, whoever comes down to the east. **A guess**: no such rule has come down to us. It was chosen because the stream is weaker near the bank and because something has to be the same for all.
- Oars and paddles are taken in where two pass close. One goes no faster than the one before.
- **Where the river is too narrow for two, the ship that goes up waits**, because the one that the stream carries cannot. She goes on from one place where two can pass to the next only if she will be there six seconds before the other. She
  looks 60 tiles ahead for that. This is the rule of a railway with one track, and the only one of three attempts that kept hulls apart (see 11).
- Two hulls that touch all the same rub along each other and are pushed apart, slowly. In 1,000 seconds of life in four towns that happened five times, for two to four seconds, by 20 to 50 centimetres.
- A boat that lies at the bank moves out and in with the water, by up to half a tile within twenty seconds at the lowest water, where the bed is flat. She is not pushed out before the bow of one who is just passing.
- A ferry crosses when the river is free for her. She asks each side by itself: whoever keeps to the side from which she sets out may come once she has left it.

## 5. At the bank

- A boat lies with her bow on the earth and her stern afloat, pointing up the river. There is no pier, no wall, no ring: the pictures show none. One of the men holds the ferry by her bow; ropes and stakes for the others are still missing.
- Where landings are is settled by the painter's ways down the bank (`src/render/land/landings.ts`), so that the way is worn where people walk. Every ferry has a second one across the river, at the nearest road's end or on open ground. Where it lies is a guess.
- For the night a ship looks for a place an hour before the wind dies: on the town's bank first, and on the other where the town leaves nothing free. A built-up town leaves almost nothing: in five saved towns a large ship found room at 10 to 19 of the 80 to 104 rows of the town's bank, and at 45 to 81 of the other. Since then she may tie up below a dike or a path too.
- **A boat and her helm are put into a berth together** (`traffic.putInBerth`), and one that is put into her lane loses the way that she had on (`putInLane`). Without the first a ship lay at the corner of the map when a town was opened and crept across the land to her dock; without the second one that had turned beyond the edge drifted back into sight.

## 6. The ships

- Two to four pass on every river, one for 26 rows of the map; one more for every dock. Every second one is small.
- Hours: the breeze comes at about 9 in the north and 11 in the south, and dies between 16.5 and 19 h, depending on month and place. Nobody sets out within two and a half hours of its end. When it blows hot from the south, everybody lies at the bank.
- Months: with the lowest water nobody sets out with a large ship, from the first week of April to about 20 July (days 285 to 25). A 40-ton ship could use the river for nine months of the year.
- She calls at each dock and stays for 200 to 400 seconds, a night or two. Down the river her crew rows for 40 to 70 seconds, and then lets her drift for 15 to 30.
- The sail goes up and comes down row by row, in 15 and 7 seconds. Six men on each rope hoisted that of a 20-metre copy; how long it took nobody wrote down.
- **Guesses:** how many there are, how long they stay, how long they row, the seconds for the sail.
- **Why one may lie at the bank for minutes:** a shown day is 180 seconds, a year of the calendar 328. While the clock of a boat under way almost stands, half a minute at the bank in the evening is half the night. And she waits for the breeze, the season and a free river. That is no fault.

## 7. The ferry

- One steersman, two at the oars; the boat is the small one of the age. No picture of a ferry is known; the evidence sheet says so.
- **Most of her passengers live on the bank with the homes** and cross to gather greens and dry sticks. Seven in ten; the others live far off on the other side. She waits 12 seconds for one more, and nobody sits on board for longer than half a minute for the sake of others. She crosses five to seven times in twelve minutes, with nobody to four people.
- **Nobody sets out who would be caught by the river.** The calendar runs while people walk: a walk of 25 tiles takes three months of it. Whoever would come back after the water has risen over the way does not go, for an errand or home. Whoever is stranded all the same stays at the landing, and sleeps under the ferry's mat shade.
- The place where one steps on and off keeps to ground that will still be dry in five seconds (`land.soonAt`), because the river can rise by a cubit and a half in that time.
- By night her crew sleeps on board. Whoever is on board in the evening is still taken over; nobody else is.
- **Guesses:** who crosses, how often, what for, how long she waits.

## 8. The fishermen

- Two men live in the reed hut of the fishery, for "fishers lived in small cabins of reeds". They set out at dawn, one poles, the other fishes with a line sitting, or in missions 2 and 3 at every second place standing with a spear. They are back before noon, and he who fished carries the catch up on a yoke.
- They stay within seven tiles of their landing, close to their own bank, and never at a place that another skiff makes for. While the flood stands at the landing they stay at home.
- No skiff lies at a fishery whose landing is next to that of a dock or a ferry: a ship would lie on top of her.
- **Guesses:** that the first four fisheries of a town have one, how long they stay at a place, that nobody fishes near a landing.

## 9. What is pulled down

The ferry leaves down the river for good. The ship of a dock casts off and goes on her way. The skiff of a fishery, whose men have gone, lies there until nobody looks.

## 10. What one sees

- **The wake is worked out and not painted.** For every point of the water the shader asks how many seconds ago the bow and the stern passed it, and how fast, and adds up the waves that a moving point leaves behind (Kelvin's): arms at 19.5 degrees whatever the speed, with cross waves
  closer together behind a slower boat. It is laid in pieces along her track, so that it bends with her, goes with the stream, ends at the bank and is darker in a shadow. A hull that only drifts has none, because the water goes with her.
- A boat counts as seen as soon as the top of her sail is in the picture, and her crew with her. Neither is ever left out of a crowded picture. One can tap her anywhere on hull or sail.
- **Nothing of the living is drawn beyond the edge of the map.** Hulls and people are cut there; what is high, sails and birds, comes out of a haze.
- A boat's card says what a boat does, and never takes the sentence of a man whose act has the same name as hers.
- The map knows no darkness: a ship that is tied up for the night is seen by daylight.

## 11. Tried and given up

- **A forecast of where two ships will meet**, looked at again every quarter of a second, with 30 and then 45 tiles of view: with three ships the forecast changed while one was already in the narrow place. The longer view was worse.
- **The one who comes down rests on her oars**: the stream carries her on all the same.
- **Letting hulls hang a quarter of a tile over the side of the channel**, to gain room: the painted sand showed it.

## 12. How it is checked

`tests/unit/life/boats.test.ts` lets a year go by on the rivers of missions 5 and 8 and asks at every look: no hull on dry ground, no two in one another, nobody in deep water, no crew off its boat, all asleep by night, every ferry with passengers, ships in both directions.
Two things that trials here taught: seven minutes are too short, for some faults show only at the lowest water; and one hour of opening is not enough, for others show only towards evening.

Speed: 0.35 to 0.41 thousandths of a second a look for all boats and people of the river in the four largest saved towns.

## 13. Not there yet

- Ropes from boat to stake, from boat to boat, and to men who tow her along the bank in a calm.
- Cargo on deck and porters between dock and ship; cattle, baskets and a donkey on the ferry.
- Small boats under sail. The great stone barges. Net gangs.
- Skiffs over the flooded fields, and beside a fishery that stands in the flood; the men who split fish and mend nets in the afternoon.
- A town whose people have fields on the other bank does not send them across yet.
- **Rare, and left so:** with nine rows between the two landings of a ferry (one saved town of mission 4) four boats in a row made her passengers wait for three minutes. A skiff's side may lie over dry ground for up to four seconds.
