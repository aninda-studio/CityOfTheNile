# Boats on the river

For whoever changes the boats: what was decided, on what it rests, what is a guess, what one sees that is not true yet, and what was tried and given up. State of 31 December 2026.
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
| `boats/mooring.ts` | the rope from her bow to a stake: who drives it in, ties her up and unties her |
| `boats/crew.ts` | the places on board, and how one gets from one to another, and over the rail |
| `boats/duties.ts` | what each man of a large boat has to do, at which place and with what in his hands |
| `boats/leisure.ts` | what those do who have nothing to do |
| `boats/camp.ts`, `boats/bank.ts` | where they sleep for whom there is no room on board, and the ways over the bank to that place |
| `boats/voyages.ts` | the ships that pass, and those that call at a dock |
| `boats/cargo.ts` | what lies on deck and on the mats of a dock, and how it is stowed |
| `boats/loading.ts` | the plank, and the file of men who carry over it |
| `quayside.ts`, `porters.ts` | the men of the town who carry between the mats of a dock and the houses and stores |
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
- **The yard of a sail needs room as well as the hull under it.** In mission 8 it reaches more than a tile to each side. Large boats keep farther from the middle than small ones for that reason (0.83 instead of 0.65 tile in mission 8), and steer round the crowns of trees on the bank as far as the channel leaves room for that; in narrow places the wide sail of mission 8 still goes among the leaves.
  It passes over small boats, whose men are lower, but never over another ship. Where the river is too narrow for the yard it may reach over the bank; the hull never does.
- **Where the river is too narrow for two, the ship that goes up waits**, because the one that the stream carries cannot. She goes on from one place where two can pass to the next only if she will be there six seconds before the other. She
  looks 60 tiles ahead for that. This is the rule of a railway with one track, and the only one of three attempts that kept hulls apart (see 15).
- Two hulls that touch all the same rub along each other and are pushed apart, slowly. In a year of eight towns they came into each other by 40 centimetres at the most, for two seconds.
- A boat that lies at the bank moves out and in with the water, by up to half a tile within twenty seconds at the lowest water, where the bed is flat. She is not pushed out before the bow of one who is just passing.
- A ship that makes ready beside the bank to go on up the river lets whoever comes round her pass; whoever comes up behind her waits. Before this rule one boat after another kept a ship of mission 8 at the bank for a year.
- **Whoever waits, or gets on slowly, holds her bow into the stream** and lets the water set her over to her lane; steered for a point she would turn broadside. A ship that waits for a ferry does so well below the landing to which the stream carries that one down.
- A ferry crosses when the river is free for her. She asks each side by itself: whoever keeps to the side from which she sets out may come once she has left it.

## 5. At the bank

- A boat lies with her bow on the earth and her stern afloat, pointing up the river. There is no pier, no wall, no ring: the pictures show none.
- **One rope holds her, from her bow to a stake up the river and inland of her**, so that the stream keeps it tight. At a dock and at a ferry's landing stakes stand in the picture. Anywhere else one of the crew goes over the bow with the rope, drives a stake in with five blows of a heavy mallet, and ties up; before
  she leaves he unties her. She is not pushed off before that. The evidence sheet has the stakes, the mallets and the man who bends to the peg at her bow; how far off the stake stands (0.25 to 2.2 tiles), how long it takes, and that a stake is left for the next ship are guesses.
- When the river has carried her too far from her stake, or stands over it, she gets another one. If he finds no place he looks again after fifteen seconds; where the whole bank is under water she lies there without a rope.
- The ferry is held by hand, by a man on the bank with her rope. When nobody comes for a while he ties it to the stake.
- Where landings are is settled by the painter's ways down the bank (`src/render/land/landings.ts`), so that the way is worn where people walk. Every ferry has a second one across the river, at the nearest road's end or on open ground. Where it lies is a guess.
- For the night a ship looks for a place an hour before the wind dies: on the west bank first, along which she comes, and on the other where a town leaves nothing free. Neither her mast nor her yards may come among the branches of a tree there, and beside her the widest ship must still get past.
  A built-up bank leaves little: in six saved towns a large ship found room at 8 to 25 of the 88 to 116 rows of the town's bank, and at 59 to 76 of the other. She may tie up below a dike or a path too.
- **A boat and her helm are put into a berth together** (`traffic.putInBerth`), and one that is put into her lane loses the way that she had on (`putInLane`). Without the first a ship lay at the corner of the map when a town was opened and crept across the land to her dock; without the second one that had turned beyond the edge drifted back into sight.

## 6. The ships

- Two to four pass on every river, one for 26 rows of the map; one more for every dock. Every second one is small.
- Hours: the breeze comes at about 9 in the north and 11 in the south, and dies between 16.5 and 19 h, depending on month and place. Nobody sets out within two and a half hours of its end. When it blows hot from the south, everybody lies at the bank.
- Months: with the lowest water nobody sets out with a large ship, from the first week of April to about 20 July (days 285 to 25). A 40-ton ship could use the river for nine months of the year.
- She calls at each dock and stays for 200 to 400 seconds, a night or two, and never leaves before her goods are over the plank. Down the river her crew rows for 40 to 70 seconds, and then lets her drift for 15 to 30.
- The sail goes up in 18 seconds and comes down in 9, row by row, and never before the hands stand at its rope. At the bank it lies rolled on its lower yard. The evidence has six men on each rope for the sail of a 20-metre copy; how long it took nobody wrote down.
- In missions 7 and 8 the yards are turned along the ship as soon as the sail is down: across her they would stand over the wharf, the trees and the neighbour.
- **Guesses:** how many there are, how long they stay, how long they row, the seconds for the sail, that the yards were turned.
- **Why one may lie at the bank for minutes:** a shown day is 180 seconds, a year of the calendar 328. While the clock of a boat under way almost stands, half a minute at the bank in the evening is half the night. And she waits for the breeze, the season and a free river. That is no fault.
  Her clock almost stands as well while her crew brings her in, hoists the sail or only waits for a free river; at full pace the breeze was over before she was off the bank.

## 7. What she carries

- Jars, sacks of grain, bales of linen, baskets, beams, and in mission 5 a block of white limestone on two bearers, on one ship in three from July to November, when the river is high. All of it lies on the open deck. A ship that calls at a dock of a town that trades has on board what that town's trade
  brings and takes; the others have goods of their age. One in ten is all but empty.
- **Things are bodies without life** (`laid.ts`) that go with her; in a crowded picture four of them count as much as one person. Nobody of the crew steps, sits or lies in them: a bench or a bed that they cover is given to nobody.
- She gets other goods only where nobody looks, or at a dock on the shoulders of her crew.
- **Guesses:** what goes up the river and what down, how much of it there is, and how it is stowed. The room for it is measured on each hull (`hold` in `boats.py`).

## 8. At a dock

- **One long plank and a file of men.** It lies on the ground beside her; one of the crew hauls its head up to her rail with a rope, and lets it down again when nobody needs it any more. First what she has brought goes ashore, then what waits on the mats comes on board. The plank is as narrow as a man. So all go over it one behind the other and all come back in the opposite order, and nobody has to pass
  anybody, on deck or at the heaps. Each has his own place at a heap, bends down to a thing, lifts it, and carries it on one shoulder.
- The goods stand on the two mats that the dock's picture has: sacks in a round-topped heap, jars in rows. A thing that lies under another is not taken first.
- **Nobody begins a round that the river would cut short.** A round takes about fifty days of the calendar; from the middle of May until the water is at its highest none is begun, and what stands on a mat is gone before the flood gets there. She may then come and leave without anything having been carried.
- **Between two ships men of the town see to the mats**: two of the dock's own and three from the houses near by, by day, one behind the other. They carry what has been landed into houses and stores within fourteen tiles, and bring out what the next ship takes. A crew at work goes first. Where all houses are far away a mat may stay
  full; then it is emptied when nobody looks.
- That men went over one plank in a file with sacks on the shoulder, that heaps and jars stood on the bank, and that men carried to and from it, is seen. **Guesses:** how many carry, how much, how fast; how the plank is brought out; where the goods go in the town.

## 9. The crew of a large boat

| Who | Under way | At the bank | By night |
|---|---|---|---|
| Look-out, or pilot | feels for the bed with a long pole from the bow, and shows the way with his arm | has the pole at the bow when she comes in or goes off | in the deck house |
| Steersmen: two with an oar each in their hands (missions 2 to 6), one under the red oar (7), one between two oars (8) | steer | rest | in the deck house, as far as there is room |
| Man on the roof (4 to 6) | holds the ropes of the yard while the sail is up or moves | rests | on the roof |
| Eight hands | row facing the stern, or paddle on their heels facing the bow; under sail they rest | those of the right side haul the sail up and down; the hindmost of one side has the second pole; some carry at a dock, one ties her up | on the open deck, in the house, or on the bank |

- **Everybody has a place of his own**, given with the hull in `boats.py` and measured against it: the paddle passes the rail, the pole goes down beside the hull, the sleeper lies on planks. `figures.py aboard BOAT` draws a boat with her whole crew.
- One walks over the deck at seven tenths of one's pace, round the deck house by its corners and into it by its door (`wayOver`). A step on board is finished before the next one begins: whoever was called away half-way stood in a wall.
- The poles stand on the side of the river while she comes in, and on that of the bank while she goes off. On a small boat the steersman has the pole.
- **At rest nobody does the same as his neighbour for long.** The two of one bench turn to each other and talk; the others eat, drink from a cup, twist cord, or look out over the river under a hand, each for a while and turned another way.
- Within the last hour before 20 h they lie down one after another, those who steer and look out first, and get up so before 5 h. They lie along the slope of the deck, or creep into the deck house.
- **For three to seven of them there is no room to lie on board. They sleep on the bank beside her, each on his own mat.** From 17 h on they go over the rail one after another with the mat rolled up on the shoulder, sit on it, eat and talk until it is time, and are back on board with it in the morning. A place is dry ground for days to come, near the others,
  out of the way of the rope and of the townspeople; the way there goes round trunks, walls, corn and other sleepers, and through no more than a stroke or two of deep water. At a dock the open floor will do. When the river comes in the night they get up and go on board. Where the whole bank is flooded nobody goes ashore: they sit it out on
  board, and the card says that they keep watch. In eight saved towns all 25 ships had room for everybody by night on a day in winter.
- That a crew spent the evening on the bank stands in the evidence sheet (`ranks.md` 2.7, "a fire on the bank"). **That some slept there, on mats, and how they lay, is a guess.** They have no fire yet.
- When a town is opened everybody is at his work already.
- **Guesses:** that there are eight hands; which of them haul and pole; who sleeps where; the lengths of the steering oar (3.9 m), the paddle (1.6 m), the pole (4.5 m) and the fishing spear (2.6 m), which follow from the height of the rail over the water and from the reach of the men.

## 10. The ferry

- **She crosses with her bow held into the stream**, as ferrymen do. Where the other landing lies down the river the water carries her there while the oars rest; it takes her way off before she lands, and a pole brings her in. A ferry driven straight at the bank came in as if she had brakes.
- One steersman, two at the oars; the boat is the small one of the age. No picture of a ferry is known; the evidence sheet says so.
- **Most of her passengers live on the bank with the homes** and cross to gather greens and dry sticks. Seven in ten; the others live far off on the other side. She waits 12 seconds for one more, and nobody sits on board for longer than half a minute for the sake of others. She crosses six to eight times in twelve minutes, with nobody to four people.
- **Nobody sets out who would be caught by the river.** The calendar runs while people walk: a walk of 25 tiles takes three months of it. Whoever would come back after the water has risen over the way does not go, for an errand or home. Whoever is stranded all the same stays at the landing, and sleeps under the ferry's mat shade.
- The place where one steps on and off keeps to ground that will still be dry in five seconds (`land.soonAt`), because the river can rise by a cubit and a half in that time.
- Her steersman has a pole while she is brought in and pushed off. One of the crew stands at her bow with both hands on it while people step on board.
- By night her crew sleeps on board. Whoever is on board in the evening is still taken over; nobody else is.
- **Guesses:** who crosses, how often, what for, how long she waits.

## 11. The fishermen

- Two men live in the reed hut of the fishery, for "fishers lived in small cabins of reeds". They set out at dawn, one poles, the other fishes with a line sitting, once the skiff lies still, or in missions 2 and 3 at every second place standing with a spear, turned to the river. They are back before noon, and he who fished carries the catch up on a yoke.
- They stay within seven tiles of their landing, close to their own bank, and never at a place that another skiff makes for. A landing of others close beside theirs shuts off the river on that side only. While the flood stands at the landing they stay at home; if it catches them on the water they come back and stay on their skiff until bank and hut are dry.
- No skiff lies at a fishery whose landing is next to that of a dock or a ferry: a ship would lie on top of her.
- **Guesses:** that the first four fisheries of a town have one, how long they stay at a place, that nobody fishes near a landing.

## 12. What is pulled down

The ferry leaves down the river for good, whatever she was at: a passenger who has not come on board yet loses his place, and she turns down the stream without a landing on the other bank to make for. The ship of a dock casts off and goes on her way, or passes the place by if she was still coming up to it. The skiff of a fishery, whose men have gone, lies there until nobody looks.

## 13. What one sees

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

## 14. What one sees and what is not true yet

- No rope between two boats, or from the roof man's hands to a cleat; and none at all where the whole bank is under water.
- **No shadow falls on mats, low floors and decks**, neither that of people nor that of goods. The shadow of a pole on the water is a row of faint dashes, because shadows are drawn at half the size.
- In a flooded bank a ship may run through a bush, which nobody has counted among the things to keep clear of.
- At a dock she lies as the dock leaves room: sometimes with her side to the bank and her bow afloat, and perhaps under a crown. Only for the night does she choose her place.
- A ship that has to let another through a narrow place waits for her under a full sail. She then makes just as much way through the water as the stream comes against her, and stands over the ground; her card says that she waits. A real crew would let the yard down half-way.
- Tools are there only while they are used: a paddle vanishes when its man rests, and a pole while he walks to his place with it.
- Paddlers kneel beside benches that nobody uses.
- Two men or four haul the sail, where the evidence has six on each rope.
- At one dock of the saved towns the plank lies across her own rope. Where a dock lies low men wade a metre deep to the foot of the plank.
- Passengers of a ferry step over deep water at one landing of Thebes. A papyrus skiff is brushed by another boat now and then for two or three seconds, and so are two ships beside the ferry in the narrow river of mission 2. A long ship may graze the bank in a sharp bend at the lowest water.
- After she has set out in a light wind a ship may be borne back for some seconds, by up to half her length.
- At the lowest water a ship at the dock of mission 2 lies partly over dry sand, and a skiff at a fishery may lie on the mud for some weeks while the flood falls. The second is what a skiff does.

## 15. Tried and given up

- **A forecast of where two ships will meet**, looked at again every quarter of a second, with 30 and then 45 tiles of view: with three ships the forecast changed while one was already in the narrow place. The longer view was worse.
- **The one who comes down rests on her oars**: the stream carries her on all the same.
- **Letting hulls hang a quarter of a tile over the side of the channel**, to gain room: the painted sand showed it.
- **Waves of the river whose speed hangs on the distance to the bank.** The pattern was pulled into streaks within a minute and a half of play, and no picture showed it, because all of them were taken in the first seconds. Now two patterns go at one speed each and are laid over each other. `shader-texts.test.ts` watches over it.
- **Keeping the yards clear at any price**: in a narrow place neither ship could go on.
- **Seventeen sets of rules for waiting and passing** were let run in saved towns of seven missions and compared by the seconds in which hulls touched. The one in use was the best of them; what is left stands in section 14.
- **Straight ways only from the rail to a sleeper's mat**: in the trees of mission 7 and at most docks nobody found a place.

## 16. How it is checked

`tests/unit/life/boats.test.ts` lets a year go by on the rivers of missions 5 and 8 and asks at every look; `cargo.test.ts`, `loading.test.ts`, `camp.test.ts` and `bank.test.ts` do so for goods, docks and the bank. What they look with stands in `river.ts` and `docks.ts`.

- Of the hulls: none on dry ground, no two in one another, no yard among trees or over another ship, none that jumps or spins, ships in both directions, south only under sail, a call at every dock.
- Of the crews: everybody on board while she is under way, nobody in the wall of the deck house, nobody under a laid mast, every stroke in time with the others, hands at the rope whenever the sail moves, a pole on the right side whenever she is pushed, nobody awake at an oar by night, and no card that says anything else than what the man does.
  By night everybody lies in a bed of the ship or on his own dry mat on the bank, and nobody has a foot on that of another.
- Of the ropes: every boat that has one is tied up while she lies at the bank, and untied before she goes.
- Of the goods: none comes or goes in full view without a man who bends down to it, nobody stands in it, two men are never in one another, nothing is put down in the water.
- Of the water: a wake behind whoever has way on and below whoever is held, none on dry ground.

Four things that trials here taught: seven minutes are too short, for some faults show only at the lowest water; one hour of opening is not enough, for others show only towards evening; three towns are not enough, for the narrow river of mission 7 found faults that no other did; and
a picture must also be taken after some minutes of play.

Speed: 0.27 to 0.32 thousandths of a second a look for all boats and people of the river in the four largest saved towns.

## 17. Not there yet

- Ropes from boat to boat, and to men who tow her along the bank in a calm.
- An ox or a calf on deck; cattle, baskets and a donkey on the ferry. The scribe who counts what is landed. A fire on the bank in the evening.
- Small boats under sail. The great stone barges. Net gangs.
- Skiffs over the flooded fields, and beside a fishery that stands in the flood; the men who split fish and mend nets in the afternoon.
- A town whose people have fields on the other bank does not send them across yet.
- **Rare, and left so:** with nine rows between the two landings of a ferry (one saved town of mission 4) four boats in a row made her passengers wait for three minutes. A skiff's side may lie over dry ground for up to four seconds.
