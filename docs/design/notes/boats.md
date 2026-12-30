# Boats on the river

For whoever changes the boats: what was decided, on what it rests, what is a guess, what one sees that is not true yet, and what was tried and given up. State of 30 December 2026.
The evidence is in `docs/research/visual/town-boats.md` (what they looked like, who sat where), `docs/research/life/nature-in-numbers.md` 6 (speeds,
stream, turning, wakes), `docs/research/life/ranks.md` 5.2 (who is on board) and `docs/research/life/weather-and-people.md` ("boats' day"), all read a second time. The bodies are made by `art/blender/live/boats.py`,
the movements of the crews by `art/blender/live/shore.py`, the lives are in `src/life/boats/`. How a company of beings is written is in `life-engine.md`.

| File | What it does |
|---|---|
| `kinds/boats.ts` | what is true of each boat: size, how far her yards reach, how she is driven, how far she glides, how slowly she gathers way and turns |
| `afloat.ts` | moves a hull: under way, or brought to a place by poles |
| `boats/fairway.ts` | the channel: where the river is deep enough for a whole hull, and the stream |
| `boats/traffic.ts` | how the boats of one river keep out of one another's way |
| `boats/berth.ts` | where a boat lies at the bank, and whether there is ground to tie up at |
| `boats/crew.ts` | the places on board, and how one gets from one to another |
| `boats/duties.ts` | what each man of a large boat has to do, at which place and with what in his hands |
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
- **That the small boats of missions 3 and 4 are rowed is a guess.** Oars on such a boat are known from a picture of mission 6; the large boats of that time are paddled.
- **A ship goes south under sail and comes north with her mast laid down**, because the wind blows from the north and the stream runs to it. Without a north wind she waits at the bank. By night everybody lies at the bank.
- **Small boats are seen on their way down only**, except where they are paddled (mission 2). They had sails too; nobody has modelled a small one yet, and a boat that rows south against the stream for a whole day would be wrong.
- The visits of traders in the rules come every few weeks of the calendar, that is every few seconds: far too quick for a boat of true speed. So the ship at a dock is one that lives on the river and calls there; it does not stand for a particular visit.

## 2. The channel

The river is five tiles wide by the map, but its bed is painted and has a shape: sand shelves out on the inner side of each bend. At the lowest water a hull has between 1.4 and 1.9 tiles at the narrowest places and
two to three in the middle of the range. `fairway.ts` keeps the middle of that channel and its breadth for every half row, for the lowest water and for full banks, from the *painted* edge, which wavers
by up to 0.3 tile against the stored line of the bank. Whoever asks that line lays a hull on dry sand.

The stream is 0.14 tiles a second at the lowest water and 0.3 in the flood, the means of the evidence sheet (its section 4.1). Over the shallows beside the banks it runs at a little more than a third of that.

## 3. How a hull moves

- Every speed is that through the water; the stream carries the hull besides. A ship makes as much way as sail and wind give her, up to the speed that her length allows, and stands still over the ground when the breeze is weaker than the stream.
- She gathers way slowly (twelve seconds for a large one), and has no brake. From a good speed a large ship needs seven tiles to stop with poles; without them she has lost only half her speed after eighteen. So every place where she may have to stop is looked for before she needs it (`paceBefore`).
- **She turns in a tighter curve than a real ship.** With way on a ship of this size needs a curve of several boat lengths. The river of the map is only five tiles wide, two lengths of her. Poles and oars always help here, and the curve comes out at two thirds of her length.
- **A hull that only drifts cannot be steered**: the water moves with her. A ship that let herself be carried down and then wanted to change to the other side turned broadside and blocked the river. So her crew gives her
  way as soon as she is off her course or somebody is before her, and her bow never points more than 0.7 radians out of the stream.
- Brought to a place by poles (`warps`) she goes by at most 0.1 tiles a second, with way and turn done at the same moment.
- **A hull that has been held in the stream and is let go keeps the way through the water that the stream has given her** (`letGo`). Without that a ship that had just been pushed off the bank drifted back under a full sail.

## 4. How they pass one another

- Whoever goes up keeps to the west bank, whoever comes down to the east. **A guess**: no such rule has come down to us. It was chosen because the stream is weaker near the bank and because something has to be the same for all.
- Oars and paddles are taken in where two pass close. One goes no faster than the one before.
- **The yard of a sail needs room as well as the hull under it.** In mission 8 it reaches more than a tile to each side. Large boats keep farther from the middle than small ones for that reason (0.83 instead of 0.65 tile in mission 8), and steer round the crowns of trees on the bank.
  It passes over small boats, whose men are lower, but never over another ship. Where the river is too narrow for the yard it may reach over the bank; the hull never does.
- **Where the river is too narrow for two, the ship that goes up waits**, because the one that the stream carries cannot. She goes on from one place where two can pass to the next only if she will be there six seconds before the other. She
  looks 60 tiles ahead for that. This is the rule of a railway with one track, and the only one of three attempts that kept hulls apart (see 13).
- Two hulls that touch all the same rub along each other and are pushed apart, slowly. In a year of eight towns they came into each other by 40 centimetres at the most, for two seconds.
- A boat that lies at the bank moves out and in with the water, by up to half a tile within twenty seconds at the lowest water, where the bed is flat. She is not pushed out before the bow of one who is just passing.
- A ship that makes ready beside the bank to go on up the river lets whoever comes round her pass; whoever comes up behind her waits. Before this rule one boat after another kept a ship of mission 8 at the bank for a year.
- A ferry crosses when the river is free for her. She asks each side by itself: whoever keeps to the side from which she sets out may come once she has left it.

## 5. At the bank

- A boat lies with her bow on the earth and her stern afloat, pointing up the river. There is no pier, no wall, no ring: the pictures show none. One of the men holds the ferry by her bow; ropes and stakes are still missing.
- Where landings are is settled by the painter's ways down the bank (`src/render/land/landings.ts`), so that the way is worn where people walk. Every ferry has a second one across the river, at the nearest road's end or on open ground. Where it lies is a guess.
- For the night a ship looks for a place an hour before the wind dies: on the west bank first, along which she comes, and on the other where a town leaves nothing free. Neither her mast nor her yards may come among the branches of a tree there, and beside her the widest ship must still get past.
  A built-up bank leaves little: in six saved towns a large ship found room at 8 to 25 of the 88 to 116 rows of the town's bank, and at 59 to 76 of the other. She may tie up below a dike or a path too.
- **A boat and her helm are put into a berth together** (`traffic.putInBerth`), and one that is put into her lane loses the way that she had on (`putInLane`). Without the first a ship lay at the corner of the map when a town was opened and crept across the land to her dock; without the second one that had turned beyond the edge drifted back into sight.

## 6. The ships

- Two to four pass on every river, one for 26 rows of the map; one more for every dock. Every second one is small.
- Hours: the breeze comes at about 9 in the north and 11 in the south, and dies between 16.5 and 19 h, depending on month and place. Nobody sets out within two and a half hours of its end. When it blows hot from the south, everybody lies at the bank.
- Months: with the lowest water nobody sets out with a large ship, from the first week of April to about 20 July (days 285 to 25). A 40-ton ship could use the river for nine months of the year.
- She calls at each dock and stays for 200 to 400 seconds, a night or two. Down the river her crew rows for 40 to 70 seconds, and then lets her drift for 15 to 30.
- The sail goes up in 18 seconds and comes down in 9, row by row, and never before the hands stand at its rope. At the bank it lies rolled on its lower yard. The evidence has six men on each rope for the sail of a 20-metre copy; how long it took nobody wrote down.
- In missions 7 and 8 the yards are turned along the ship as soon as the sail is down: across her they would stand over the wharf, the trees and the neighbour.
- **Guesses:** how many there are, how long they stay, how long they row, the seconds for the sail, that the yards were turned.
- **Why one may lie at the bank for minutes:** a shown day is 180 seconds, a year of the calendar 328. While the clock of a boat under way almost stands, half a minute at the bank in the evening is half the night. And she waits for the breeze, the season and a free river. That is no fault.
  Her clock almost stands as well while her crew brings her in, hoists the sail or only waits for a free river; at full pace the breeze was over before she was off the bank.

## 7. The crew of a large boat

| Who | Under way | At the bank | By night |
|---|---|---|---|
| Look-out, or pilot | feels for the bed with a long pole from the bow, and shows the way with his arm | has the pole at the bow when she comes in or goes off | in the deck house |
| Steersmen: two with an oar each in their hands (missions 2 to 6), one under the red oar (7), one between two oars (8) | steer | rest | in the deck house, as far as there is room |
| Man on the roof (4 to 6) | holds the ropes of the yard while the sail is up or moves | rests | on the roof |
| Eight hands | row facing the stern, or paddle on their heels facing the bow; under sail they sit | those of the right side haul the sail up and down; the hindmost of one side has the second pole | on the open deck and in the house |

- **Everybody has a place of his own**, given with the hull in `boats.py` and measured against it: the paddle passes the rail, the pole goes down beside the hull, the sleeper lies on planks. `figures.py aboard BOAT` draws a boat with her whole crew.
- One walks over the deck at seven tenths of one's pace, round the deck house by its corners and into it by its door (`wayOver`). A step on board is finished before the next one begins: whoever was called away half-way stood in a wall.
- The poles stand on the side of the river while she comes in, and on that of the bank while she goes off. On a small boat the steersman has the pole.
- Within the last hour before 20 h they lie down one after another, those who steer and look out first, and get up so before 5 h. Whoever finds no room to lie sits it out at his place.
- When a town is opened everybody is at his work already.
- **Guesses:** that there are eight hands; which of them haul and pole; who sleeps where; the lengths of the steering oar (3.9 m), the paddle (1.6 m), the pole (4.5 m) and the fishing spear (2.6 m), which follow from the height of the rail over the water and from the reach of the men.

## 8. The ferry

- One steersman, two at the oars; the boat is the small one of the age. No picture of a ferry is known; the evidence sheet says so.
- **Most of her passengers live on the bank with the homes** and cross to gather greens and dry sticks. Seven in ten; the others live far off on the other side. She waits 12 seconds for one more, and nobody sits on board for longer than half a minute for the sake of others. She crosses six to eight times in twelve minutes, with nobody to four people.
- **Nobody sets out who would be caught by the river.** The calendar runs while people walk: a walk of 25 tiles takes three months of it. Whoever would come back after the water has risen over the way does not go, for an errand or home. Whoever is stranded all the same stays at the landing, and sleeps under the ferry's mat shade.
- The place where one steps on and off keeps to ground that will still be dry in five seconds (`land.soonAt`), because the river can rise by a cubit and a half in that time.
- Her steersman has a pole while she is brought in and pushed off. One of the crew stands at her bow with both hands on it while people step on board.
- By night her crew sleeps on board. Whoever is on board in the evening is still taken over; nobody else is.
- **Guesses:** who crosses, how often, what for, how long she waits.

## 9. The fishermen

- Two men live in the reed hut of the fishery, for "fishers lived in small cabins of reeds". They set out at dawn, one poles, the other fishes with a line sitting, or in missions 2 and 3 at every second place standing with a spear, turned to the river. They are back before noon, and he who fished carries the catch up on a yoke.
- They stay within seven tiles of their landing, close to their own bank, and never at a place that another skiff makes for. A landing of others close beside theirs shuts off the river on that side only. While the flood stands at the landing they stay at home; if it catches them on the water they come back and stay on their skiff until bank and hut are dry.
- No skiff lies at a fishery whose landing is next to that of a dock or a ferry: a ship would lie on top of her.
- **Guesses:** that the first four fisheries of a town have one, how long they stay at a place, that nobody fishes near a landing.

## 10. What is pulled down

The ferry leaves down the river for good, whatever she was at: a passenger who has not come on board yet loses his place, and she turns down the stream without a landing on the other bank to make for. The ship of a dock casts off and goes on her way, or passes the place by if she was still coming up to it. The skiff of a fishery, whose men have gone, lies there until nobody looks.

## 11. What one sees

- **The wake is worked out and not painted.** For every point of the water the shader asks how many seconds ago the bow and the stern passed it, and how fast, and adds up the waves that a moving point leaves behind (Kelvin's): arms at 19.5 degrees whatever the speed, with cross waves
  closer together behind a slower boat. It is laid in pieces along her track, so that it bends with her, goes with the stream, ends at the bank and is darker in a shadow. A hull that only drifts has none, because the water goes with her.
- **Short waves die sooner than long ones**, and the river's own ripples break them up. So a ship under sail has a broken bow wave, and a ferry only a faint one. Before that every slow boat trailed fine even lines like combed hair.
- **The arms begin where her sides part the water and close it again**, at her shoulders behind the bow and at her quarters, not at a point amidships. Both arms are lit: one by the sun, the other by the bright sky in the north, as on real water; with the sun alone one arm was hardly seen.
- **How strong a wake is depends only on how fast she goes through the water**, whoever drives her: wind, oars, paddles or poles.
- **A boat that is held in the stream leaves a small smooth strip below her stern**, because there the water moves past her. The evidence sheet infers it; no picture shows it. Only there is a wake drawn a little stronger than it would be, since such a boat lies still over the ground.
- **Each stroke of an oar or a paddle leaves a small ring** where the blade comes out of the water. It stays where it is and drifts with the river while she goes on.
- **Whatever is thinner than two or three points of the screen gets one light over its whole breadth** (a pole, an oar, a heron's leg). When each point was lit by itself, bright and dark took turns along it, and every pole on a telephone looked like a twisted cord.
- A boat counts as seen as soon as the top of her sail is in the picture, and her crew with her. Neither is ever left out of a crowded picture. One can tap her anywhere on hull or sail.
- **At the edge of the map a boat goes out into the haze together with the river**, a tile and a quarter beyond it (`OUTSKIRTS`). Her wake and her shadow do the same.
- The linen of a sail lets some of the sun through, so that its shaded side is not dark.
- A boat's card says what a boat does, and never takes the sentence of a man whose act has the same name as hers. A man's card says what he himself does: he hauls at the rope, has the pole, feels for the bed, goes to another place on board.
- The map knows no darkness: a ship that is tied up for the night is seen by daylight.

## 12. What one sees and what is not true yet

- **No ropes** between boat and stake, between two boats, or from the roof man's hands to a cleat. A boat at the bank is held by nothing that one could see.
- At a dock she lies as the dock leaves room: sometimes with her side to the bank and her bow afloat, and perhaps under a crown. Only for the night does she choose her place.
- A ship that has to let another through a narrow place waits for her under a full sail. She then makes just as much way through the water as the stream comes against her, and stands over the ground. A real crew would let the yard down half-way.
- Tools are there only while they are used: a paddle vanishes when its man rests, and a pole while he walks to his place with it.
- Paddlers kneel beside benches that nobody uses.
- Two men or four haul the sail, where the evidence has six on each rope.
- The painted reed boat in the picture of the fishery is a hollow canoe, which a papyrus raft never was; the living raft beside it is right. The picture is to be made anew.
- After she has set out in a light wind a ship may be borne back for some seconds, by up to half her length.
- At the lowest water a ship at the dock of mission 2 lies partly over dry sand, and a skiff at a fishery may lie on the mud for some weeks while the flood falls. The second is what a skiff does.

## 13. Tried and given up

- **A forecast of where two ships will meet**, looked at again every quarter of a second, with 30 and then 45 tiles of view: with three ships the forecast changed while one was already in the narrow place. The longer view was worse.
- **The one who comes down rests on her oars**: the stream carries her on all the same.
- **Letting hulls hang a quarter of a tile over the side of the channel**, to gain room: the painted sand showed it.
- **Waves of the river whose speed hangs on the distance to the bank.** The pattern was pulled into streaks within a minute and a half of play, and no picture showed it, because all of them were taken in the first seconds. Now two patterns go at one speed each and are laid over each other. `shader-texts.test.ts` watches over it.
- **Keeping the yards clear at any price**: in a narrow place neither ship could go on.

## 14. How it is checked

`tests/unit/life/boats.test.ts` lets a year go by on the rivers of missions 5 and 8 and asks at every look.

- Of the hulls: none on dry ground, no two in one another, no yard among trees or over another ship, none that jumps or spins, ships in both directions, south only under sail, a call at every dock.
- Of the crews: everybody on board while she is under way, nobody in the wall of the deck house, nobody under a laid mast, every stroke in time with the others, hands at the rope whenever the sail moves, a pole on the right side whenever she is pushed, nobody awake at an oar by night, and no card that says anything else than what the man does.
  By night at least a quarter of all lie down; the others sit at their places, because there is no more room.
- Of the water: a wake behind whoever has way on and below whoever is held, none on dry ground.

Four things that trials here taught: seven minutes are too short, for some faults show only at the lowest water; one hour of opening is not enough, for others show only towards evening; three towns are not enough, for the narrow river of mission 7 found faults that no other did; and
a picture must also be taken after some minutes of play.

Speed: 0.27 to 0.32 thousandths of a second a look for all boats and people of the river in the four largest saved towns.

## 15. Not there yet

- Ropes from boat to stake, from boat to boat, and to men who tow her along the bank in a calm.
- Cargo on deck and porters between dock and ship; cattle, baskets and a donkey on the ferry.
- Small boats under sail. The great stone barges. Net gangs.
- Skiffs over the flooded fields, and beside a fishery that stands in the flood; the men who split fish and mend nets in the afternoon.
- A town whose people have fields on the other bank does not send them across yet.
- **Rare, and left so:** with nine rows between the two landings of a ferry (one saved town of mission 4) four boats in a row made her passengers wait for three minutes. A skiff's side may lie over dry ground for up to four seconds.
