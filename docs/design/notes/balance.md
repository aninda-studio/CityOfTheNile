# Balance notes: the development mission under the steward

Written 24 December 2026. The figures come from whole games played by the steward
(`src/bots/steward.ts`), a player that follows the rules and sees only what a player sees. To see the
tables again:

    npx vitest run tests/unit/bots --reporter=verbose

Every game is the development mission (`dev`) from its usual seed, with the steward told to build a
mastaba. The same game played twice gives the same table, line for line (checked in two separate runs).

**Read the last dated section first.** Since 29 December 2026 grain takes 150 days and flax 120; every
table and day above that section was played with 105 for both, when the first harvest came on day 202
instead of 247.

## In short

- **No number in `src/core/constants.ts`, `src/content/` or `src/core/mapgen.ts` was changed.** Three
  changes were tried and taken back; each is listed under "Numbers tried" with its tables.
- The rules are sound for a first mission: nobody goes hungry under a careful steward on any
  difficulty, lean floods cut the harvest by a fifth to two fifths without ending the game, and a flood
  over the bank on hard wrecks 51 buildings and the town recovers.
- The weak point is the land, not the numbers. The bank of the development valley is too narrow for a
  town: it is full at 460 to 560 people in year 4 to 6, and nothing changes after that.
- Careless play is punished too lightly to matter in this mission: its only goal is 300 people, and a
  steward who builds homes first reaches it sooner than a careful one.

## How the steward plays

Homes and workshops go on the crest of the bank and along a street at the desert's edge; wharves at the
water in the rows beside the town centre; gardens on the slope behind the wharves; fields in the basin,
lowest ground first, within reach of a granary; a canal from the nearest flood channel towards the town
from year 2; dikes round buildings whose ground the flood lens shows under 18 cubits, and higher at once
when a narrowed forecast says so. It learns the river gauge first, then the rest in a fixed order,
opens trade when the dock stands, answers every card and holds the yearly festival.

`createSteward(options)` takes: `homesFirst`, `spareFoodDays`, `safeHeight`, `fieldHeight`,
`sitesAtOnce`, `daysBetweenBuildings`, `callUp`, `festivals`, `peopleAimedAt` and `greatWork`.
`CAREFUL` and `CARELESS` in `src/bots/sight.ts` are the two ready-made characters. The steward also
keeps `deeds` (what it did) and `thoughts` (what it wanted on the last day and why each thing waited).

Not played by the steward, so these games say nothing about them: hunters' camp, date grove, shaduf,
guard post, expedition office and the great works beyond the mastaba. The development mission sends no
requests, so meeting requests is written but was never exercised.

## The games

### Standard, 15 years

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1      98         0 14 0 0 0                 91       76 (50)   village   14.8      688            0
       2     295         5 0 30 0 0                126       97 (57)      town   15.1     2315            0
       3     446        0 1 32 13 0                118       97 (86)      town   14.6     5558            0
       4     460        0 1 29 16 0                197       97 (93)      town   13.2     4514            0
       5     460        0 1 29 16 0                185       97 (93)      town   14.9     5613            0
       6     460        0 1 29 16 0                229      100 (93)      town   13.9     4976            0
       7     460        0 1 29 16 0                219      100 (93)      town   16.2     5420            0
       8     460        0 1 29 16 0                233       97 (93)      town   15.8     5269            0
       9     460        0 1 29 16 0                235       97 (93)      town   15.1     5223            0
      10     460        0 1 29 16 0                238       97 (93)      town   13.9     4973            0
      11     460        0 1 29 16 0                229       97 (93)      town   14.0     4972            0
      12     460        0 1 29 16 0                228      100 (93)      town   15.8     5359            0
      13     475        3 1 29 16 0                225       96 (92)      town   15.9     5221            0
      14     511        1 5 31 16 0                194       99 (92)      town   17.9     5311            0
      15     511        1 5 31 16 0                193       97 (92)      town   14.6     5207            0

Milestones (the game starts on day 96 of year 1): a home of rank 2, year 1 day 116; first granary, day
158; village, day 182; first harvest, day 202; dock, day 234; first shrine, day 242; mastaba begun, day
336; first discovery, year 2 day 9; 100 people, year 2 day 119; a home of rank 3, year 2 day 267; town,
year 2 day 338; school, year 2 day 346; 300 people and mission won, year 3 day 5; mastaba finished, year
3 day 24; a home of rank 4, year 3 day 356; every discovery, year 5 day 334.

### Gentle and hard, 15 years

| year | gentle: people | least food days | flood | hard: people | least food days | flood | harvest (hard) |
|---|---|---|---|---|---|---|---|
| 1 | 98 | 110 | 14.9 | 98 | 74 | 14.7 | 649 |
| 2 | 284 | 119 | 15.0 | 270 | 114 | 15.1 | 1,792 |
| 3 | 414 | 113 | 14.7 | 405 | 135 | 14.4 | 5,337 |
| 4 | 414 | 231 | 13.3 | 405 | 257 | 11.3 | 3,116 |
| 5 | 528 | 255 | 14.3 | 405 | 223 | 13.0 | 4,350 |
| 6 | 528 | 186 | 14.1 | 510 | 190 | 13.3 | 4,635 |
| 8 | 528 | 154 | 14.4 | 510 | 157 | 12.5 | 4,011 |
| 9 | 528 | 136 | 14.6 | 510 | 129 | 11.8 | 3,582 |
| 10 | 528 | 135 | 15.0 | 510 | 115 | 14.1 | 5,088 |
| 13 | 538 | 142 | 15.3 | 510 | 165 | 14.5 | 5,251 |
| 14 | 538 | 134 | 16.1 | 560 | 53 | 18.1 | 4,967 |
| 15 | 538 | 138 | 14.9 | 563 | 60 | 14.5 | 4,918 |

No hunger day in any year on either difficulty. Gentle: village year 1 day 190, rank 3 year 2 day 215,
town and mission won year 3 day 6, mastaba finished year 3 day 28, rank 4 year 5 day 322. Hard: village
year 1 day 206, rank 3 year 2 day 206, town year 2 day 348, mastaba finished year 3 day 27, mission won
year 3 day 121, rank 4 year 6 day 67.

### A careless steward, then a careful one (standard)

The careless steward (`CARELESS`: homes first, no spare food, low ground, labour called up all year, no
festivals) plays year 1; the careful one takes the same town on to year 10.

| year | steward | people | least food days | ma'at (least) | harvest | low-food alert, days | hunger days |
|---|---|---|---|---|---|---|---|
| 1 | careless | 187 | 25 | 57 (29) | 77 | 28 | 0 |
| 2 | careful | 406 | 42 | 96 (55) | 4,224 | 0 | 0 |
| 3 | careful | 486 | 80 | 96 (86) | 5,377 | 0 | 0 |
| 5 | careful | 486 | 93 | 96 (83) | 5,462 | 0 | 0 |
| 10 | careful | 493 | 145 | 96 (92) | 4,736 | 0 | 0 |

The careless town suffers: almost no harvest, a month of low-food warnings, ma'at down to 29, homes that
lack food. It does not starve, because newcomers stay away while the stores hold under 30 days of food,
so a town cannot outgrow its food. Under the careful steward it is a town by year 2 day 277 and finishes
the mastaba on year 2 day 365. Left to itself for two years the careless steward wins the mission on
year 2 day 241, sooner than the careful one (year 3 day 5): see "Findings" 6.

### Lean floods: 13, then 12 (standard, floods of years 6 and 7 set by hand)

| year | flood | harvest | least food days | ma'at (least) | hunger days |
|---|---|---|---|---|---|
| 5 | 14.9 | 5,655 | 187 | 97 (93) | 0 |
| 6 | 13.0 | 4,382 | 233 | 100 (93) | 0 |
| 7 | 12.0 | 3,615 | 204 | 100 (93) | 0 |
| 8 | 14.2 | 5,183 | 156 | 97 (89) | 0 |
| 9 | 14.5 | 5,295 | 190 | 97 (93) | 0 |

A flood of 13 costs about a fifth of the harvest and one of 12 about a third. Two in a row take 77 days
off the reserve of a steward who keeps 200 days in store. On hard the natural floods of 11.3, and of
12.5 followed by 11.8, cut the harvest by 42 %, 25 % and 33 %; the reserve fell to 115 days. The lean
flood hurts and does not end the game. A player who keeps two months in store, not six, would be on
short commons in the second year: that is the right size of threat. (Made with the exploration run, whose
figures differ from the test's tables by a few people.)

## Findings

1. **The first year is neither too hard nor too slow.** From day 96: a home of rank 2 after 20 days, a
   village after 86 to 110 days, first harvest on day 202, 98 people at the year's end, food never under
   74 days, ma'at dipping to 50. One wart: the "no workers" alert shows on 124 to 142 of the 269 days of
   year 1 and on 171 to 210 days of year 2. An alert that shows half the time stops being read.
2. **Homes climb at a good pace.** Rank 2 in the first month (the soonest the rules allow), rank 3 in
   year 2, rank 4 in year 3 (standard), 5 (gentle) or 6 (hard). Rank 5 is never reached: it needs a
   temple, and no plot of 4 by 5 is free on this bank (looked for 29 times in vain on standard).
3. **Is the bank of the development valley wide enough for a town? No.** The crest is two tiles wide and
   the desert strip five or six. The steward's town is full at 460 to 560 people in year 4 to 6. In a
   standard game (exploration run) it looked in vain for a plot 40 times for a home, 48 for a garden, 44 for a pasture,
   46 for a shrine, 44 for a physician. After that the table does not change for ten years.
4. **How often is a crest home flooded?** In 15 years: gentle, never (highest flood 16.1); standard,
   one year in 15 (17.9 in year 14: 2 buildings, 1 of them a home); hard, one year in 15 (18.1 in year
   14: 51 buildings, 16 of them homes). The hard town went on to 563 people, with the reserve down to
   53 days.
5. **Does the warning come in time to dike? Yes for time, no for room.** In an earlier game on hard a
   flood of 18.8 was forecast on day 330 as 17.1 to 20.5; the steward's ring of 113 dike tiles stood by
   day 353 (16 builders at most), and the river reached the crest about day 48 of the new year: 80 days
   of warning for 18 days of work. But a home on a two-tile crest touches the river, a dike cannot be
   laid on water, and so the homes that flood are the ones no ring can save. On a crest three or four
   tiles wide the same ring would hold.
6. **The mission's one goal makes care optional.** `goals: [{ k: 'population', n: 300 }]` is met in
   year 2 or 3 whatever the style of play, and homes-first meets it first. This is a development
   mission, so it was left alone; a shipped mission wants a second goal that haste cannot meet (ma'at
   held for a year, or food in store).
7. **Goods.** At the end of the standard game: grain 2,900, fish 1,925, vegetables 920, wood 440,
   mud-brick 235, limestone 78; meat and dates none. Nothing a home needs is short at the end. Bricks
   are the one brake in year 2 ("no materials" on 48 to 57 days): a fair one. Fish sits at its cap (a
   quarter of the food stores) with six wharves, so the later wharves stand idle much of the year under
   "enough fish": the cap works as designed, and three wharves would have done. Food stores are 76 to
   81 % full and "no room in store" shows 12 to 50 days a year with ten granaries: a granary of 600 is
   small beside 1,000 fields (the figure is fixed by a core test, see "Asked of others" 4).
8. **A yearly gap in services.** Each year some homes are without a physician or a court for 19 to 39
   days, which shows the decline warning but is shorter than their patience, so no home falls back. The
   physician and court were at work throughout (checked). The cause was not pinned down: most likely
   the old flood channels under water at the height of the flood, which cut the bank into islands.
9. **Is a five-minute year full enough?** Commands given per season (Akhet, Peret, Shemu) on standard:
   year 1: 7, 29, 21; year 2: 7, 45, 40; year 3: 34, 14, 23; years 5 to 12: about 12, 10, 14. While the
   town grows, every season has something to decide. Once the bank is full, a year holds a festival,
   some cards, trade orders and dike mending: too thin, and again a matter of room, not of numbers.

## Numbers tried, and taken back

| number | from | to | what play showed | kept? |
|---|---|---|---|---|
| `K.arrivalBase`, `K.arrivalPerHead` | 0.5, 0.004 | 0.3, 0.002 | see table below: no slower | no |
| `K.knowledgeBase` | 0.03 | 0.05 | every discovery known in year 5 either way (day 257 against 334; the trial also changed the steward's first building, so the gain is not cleanly the number's) | no |
| `plainEast` of the development valley | 9 | 20 | four core tests failed (`c1-village` 2, `c3-town` 2), which fit a scripted town to the present bank | no |

Slower arrivals, standard, years 1 to 8 (before: numbers as they are; after: the trial):

| year | people before | people after | flood before | flood after |
|---|---|---|---|---|
| 1 | 98 | 100 | 14.8 | 14.8 |
| 2 | 295 | 304 | 15.1 | 15.1 |
| 3 | 446 | 412 | 14.6 | 14.6 |
| 4 | 460 | 412 | 13.2 | 12.2 |
| 5 | 460 | 460 | 14.9 | 13.8 |
| 8 | 460 | 460 | 15.8 | 13.9 |

| milestone | before | after |
|---|---|---|
| village | year 1 day 182 | year 1 day 210 |
| a home of rank 3 | year 2 day 267 | year 2 day 214 |
| town | year 2 day 337 | year 2 day 358 |
| mission won | year 3 day 8 | year 2 day 362 |
| mastaba finished | year 3 day 33 | year 3 day 25 |

Newcomers arrive faster than homes can be built at either setting, so the pace of the town is set by
bricks and builders, not by the arrival numbers. The numbers stay as they were. (The floods differ after
year 3 because arrivals and floods draw from the same run of chance.)

After each trial the file was restored and `npx vitest run tests/unit/core` passes: 25 files, 704
tests.

## 25 December 2026: granaries of 900, a quieter alert, a steward that reckons better

Settled of the findings and requests in this file: the "no workers" alert (asked 3) now shows on 0, 30 and 46 of the first 635 days on gentle, standard and hard (it was about half of them); a granary holds 900 (asked 4); the yearly gap in services (finding 8) has two causes, given in `core-rules.md`, same date, 3. The tables of games above were played before these changes.

What the steward learnt, each from a game it lost or stalled in:

- **Streets in one piece.** Every stretch of street is joined to the town centre, across channels too.
- **The harvest first.** While more ripe crop stands than a week's reaping, food goes to the head of the order of work. Without it mission 8 on gentle reaped 5,300 of 8,700 and starved in year 6.
- **An honest reckoning of the harvest.** What has been reaped counts with what still stands. It used to believe at the end of each harvest that it could feed nobody, and opened new land: 27 granaries in a town of 270 in mission 2, and no hands left to bake.
- **Bread for the crews** of a great work is taken off what the town can feed.
- **A great work only with twenty hands to spare**, beyond the staff of the workplaces.
- **A first potter or weaver** may be set out though no hands are free, but in its turn.

A steward plays with levers every player has. These faults were its own; no rule or number was changed to hide them.

## 25 December 2026, second half: a steward that recovers and sends its journeys

The tables of the development mission, printed afresh; they replace those under "The games" for the careful steward.

Standard, 15 years (won in year 2, day 256):

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     105         0 15 0 0 0                 91       78 (50)   village   14.8      757            0
       2     396         0 0 44 0 0                174       98 (71)      town   15.1     3063            0
       3     432         0 0 48 0 0                 98       95 (77)      town   14.6     5383            0
       4     432         0 0 48 0 0                210       95 (91)      town   13.2     4521            0
       5     540        0 0 12 36 0                259       99 (90)      town   14.9     5679            0
       6     540        0 0 12 36 0                208      100 (95)      town   13.9     5010            0
       7     540        0 0 12 36 0                162      100 (95)      town   16.2     5678            0
       8     540        0 0 12 36 0                164       99 (95)      town   15.8     5681            0
       9     540        0 0 12 36 0                168       99 (95)      town   15.1     5678            0
      10     540        0 0 12 36 0                176       99 (95)      town   13.9     5008            0
      11     540        0 0 12 36 0                147       99 (95)      town   14.0     5007            0
      12     540        0 0 12 36 0                121      100 (95)      town   15.8     5677            0
      13     555        3 0 12 36 0                113      100 (82)      town   15.9     5415            0
      14     555        3 0 12 36 0                100       98 (90)      town   16.3     5502            0
      15     555        3 0 12 36 0                 96       98 (90)      town   13.5     4470            0

Gentle, 15 years (won in year 2, day 260):

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     112         0 16 0 0 0                110       77 (50)   village   14.9      767            0
       2     375        0 15 30 0 0                169       96 (71)      town   15.0     3200            0
       3     432         0 0 48 0 0                107       95 (87)      town   14.7     5626            0
       4     432         0 0 48 0 0                217       95 (91)      town   13.9     5035            0
       5     513        0 0 21 27 0                253       98 (91)      town   14.9     5678            0
       6     513        0 0 21 27 0                233      100 (94)      town   14.3     5300            0
       7     513        0 0 21 27 0                216      100 (94)      town   15.7     5678            0
       8     513        0 0 21 27 0                226       98 (94)      town   15.5     5680            0
       9     513        0 0 21 27 0                225       98 (94)      town   15.1     5676            0
      10     513        0 0 21 27 0                237       98 (94)      town   14.3     5297            0
      11     513        0 0 21 27 0                222       98 (94)      town   14.4     5295            0
      12     522        2 0 21 27 0                215      100 (94)      town   15.5     5677            0
      13     528        3 0 21 27 0                205       97 (92)      town   15.6     5528            0
      14     542        3 2 21 27 0                201       99 (92)      town   16.8     5485            0
      15     542        3 2 21 27 0                202       98 (92)      town   14.8     5488            0

Hard, 15 years (won in year 2, day 242):

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     119         0 17 0 0 0                 74       77 (50)   village   14.7      763            0
       2     358        0 19 25 0 0                165       96 (70)      town   15.1     3207            0
       3     432         0 0 48 0 0                109       95 (87)      town   14.4     5417            0
       4     432         0 0 48 0 0                207       95 (91)      town   12.6     4153            0
       5     543        0 0 11 37 0                211       99 (90)      town   14.8     5729            0
       6     543        0 0 11 37 0                190      100 (95)      town   13.5     4671            0
       7     555        3 0 12 36 0                128      100 (94)      town   16.6     5579            0
       8     568        0 4 12 36 0                110       98 (94)      town   16.0     5545            0
       9     568        0 4 12 36 0                 99       98 (90)      town   14.7     5358            0
      10     568        0 4 12 36 0                 84       98 (82)      town   13.4     4477            0
      11     568        0 4 12 36 0                 60       98 (77)      town   15.5     5510            0
      12     568        0 4 12 36 0                 76      100 (82)      town   13.1     4329            0
      13     568        0 4 12 36 0                 57      100 (76)      town   14.8     5513            0
      14     568        0 4 12 36 0                 70       98 (82)      town   15.5     5538            0
      15     568        0 4 12 36 0                 72       96 (82)      town   12.6     3964            0

The free valleys, ten years, people at each year's end (none lost, no day of hunger):

| Valley | Gentle | Standard | Hard |
|---|---|---|---|
| Small | 161 279 279 279 279 279 279 279 279 279 | 161 270 270 270 270 270 258 258 264 270 | 189 279 279 279 279 279 279 279 279 279 |
| Wide | 182 389 441 441 441 483 588 588 588 588 | 161 377 441 441 441 448 546 567 603 603 | 168 359 441 441 441 443 494 520 532 535 |
| Great | 152 446 594 594 636 759 783 783 847 857 | 154 357 593 557 584 683 725 773 704 773 | 172 452 588 582 603 762 799 845 914 932 |

The small valley stands still at 260 to 280 people from year 2 on, on every difficulty, with food for years in store. That is the steward's caution over its narrow bank and not a rule: after a flood that made it lay the town out anew, it grew to 400 to 700 in the same valley.

What the steward learnt:

- **To rebuild after a great flood** (`src/bots/recovery.ts`). When three homes in ten are gone it closes workplaces, least needed first, until the hands that are left can staff the rest, builds shelter before all else, and opens the others as people come back. Tried with 37 floods forced by hand (18.6 to 21 cubits, years 4 to 8, mostly the small valley): the town recovers in every one but is slow in some. Small valley on standard after a flood of 18.9 or 19.9 cubits in year 8: 258 people before, 217 to 243 four years later.
- **To send a journey the town is waiting for** (`src/bots/journeys.ts`): it closes workshops for a day to find the hands, lets no lesser journey go first, and sends none on a morning when a card, a request or a feast has just drawn on the stores.
- **To stop at the wharves it needs.** No wharf past the second is begun on a day when the stores hold all the fish they may. It still ends with six or seven in the larger missions: there the stores have grown, fish is no longer at its limit, and every wharf is at work. Waiting longer than a day before building cost missions 5 and 8 about half a year.
- **To pave a way over the reeds** for homes that a flood channel shuts in.

## 29 December 2026: the harvest in its season

Grain now ripens in 150 days and flax in 120; both took 105, so that the reaping fell in the middle of winter. Why, with the evidence, the numbers that follow from it and the results of all eight missions: `missions.md`, 13. Here is what the steward had to learn, each point from a game that stalled or lost time:

- **Flax is not grain.** It was pulled a month earlier when this was written; since 30 December, when it got a sowing season of its own, both can ripen from the same day (`missions.md`, 14). The steward took the first flax for the beginning of the grain harvest, counted a third less grain for the year and let fields and homes wait. It keeps the two apart now.
- **The first crop counts as soon as it is sown.** Until its first harvest the steward knew nothing of its own yields and let the town grow by hope: at Thebes 270 people stood against a crop for 213, and the stores were empty for 75 days of the second year. From the last day of sowing on it reckons with what stands in the fields.
- **Bread for the crews is baked before the flood.** The crews of the great works stood idle for want of bread in every flood season while 2,400 to 3,700 grain lay in store, because a bakery was thought of only when the bread was gone. Now it adds one at a time in the dry months, when the town is fed and has grain.
- **A standing nearly reached is finished.** On gentle, mission 2 could stand for ever at 86 hundredths of the standing "town" with full stores and no place for one more home. When four fifths are reached, up to eight shrines more than usual may stand (14 for 280 people).
- **This season's fields only.** What is ripe while the river is still high is last year's tail. It counted for next year's bread, and flax counted as grain.

These are levers that every player has. No rule was changed to hide them. Together they won back about half of the time that the later harvest had cost the White Walls, and most or all of it at the other great works (`missions.md`, 13).

(30 December 2026: seed has its season now, grain from day 90 and flax from day 120; `missions.md`, 14. The steward therefore counts on the harvest for day 276 instead of 270.)

The tables of the development mission, printed afresh on 29 December, a day before the later sowing; they replace those of 25 December.

Standard, 15 years (won in year 3, day 154):

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1      98         0 14 0 0 0                 89       75 (50)   village   14.8      751            0
       2     234         0 0 26 0 0                150       98 (74)   village   15.1     1774            0
       3     412         0 1 45 0 0                112       94 (78)      town   14.6     5608            0
       4     466        0 1 27 18 0                204       97 (92)      town   13.2     4640            0
       5     466        0 1 27 18 0                211       97 (93)      town   14.9     5844            0
       6     466        0 1 27 18 0                286      100 (93)      town   13.9     5164            0
       7     466        0 1 27 18 0                280      100 (93)      town   16.2     5847            0
       8     466        0 1 27 18 0                309       97 (93)      town   15.8     5847            0
       9     466        0 1 27 18 0                339       97 (93)      town   15.1     5843            0
      10     466        0 1 27 18 0                362       97 (93)      town   13.9     5161            0
      11     466        0 1 27 18 0                340       97 (93)      town   14.0     5161            0
      12     481        3 1 27 18 0                323      100 (93)      town   15.8     5846            0
      13     495        2 4 27 18 0                324       96 (91)      town   15.9     5633            0
      14     566       1 12 21 24 0                255       97 (90)      town   17.9     5537            0
      15     566       1 12 21 24 0                232       96 (90)      town   14.6     5360            0

Gentle, 15 years (won in year 2, day 337):

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1      98         0 14 0 0 0                107       66 (50)   village   14.9      761            0
       2     330         0 6 32 0 0                127       88 (62)   village   15.0     2930            0
       3     423         0 0 47 0 0                 71      100 (78)      town   14.7     5629            0
       4     423         0 0 47 0 0                208       95 (91)      town   13.3     4670            0
       5     440         0 0 40 7 0                287       96 (91)      town   14.3     5297            0
       6     477        0 0 29 18 0                293       97 (93)      town   14.1     5167            0
       7     477        0 0 29 18 0                292       98 (93)      town   14.7     5496            0
       8     477        0 0 29 18 0                314      100 (93)      town   14.4     5298            0
       9     477        0 0 29 18 0                309       97 (93)      town   14.6     5494            0
      10     477        0 0 29 18 0                326       97 (93)      town   15.0     5675            0
      11     477        0 0 29 18 0                339       97 (93)      town   14.6     5496            0
      12     487        2 0 29 18 0                336       99 (93)      town   14.9     5676            0
      13     531        3 0 16 31 0                290      100 (94)      town   15.3     5509            0
      14     531        3 0 16 31 0                260       98 (93)      town   16.1     5508            0
      15     531        3 0 16 31 0                255       98 (93)      town   14.9     5507            0

Hard, 15 years (won in year 2, day 343):

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     112         0 16 0 0 0                 74       74 (49)   village   14.7      751            0
       2     353        7 11 27 0 0                111       93 (73)      town   15.1     3075            0
       3     446         0 2 48 0 0                 60      100 (77)      town   14.4     5409            0
       4     446         0 2 48 0 0                166       94 (90)      town   11.3     3089            0
       5     511        0 1 28 21 0                133       97 (82)      town   13.4     4767            0
       6     491        0 5 28 17 0                135       97 (92)      town   12.9     4445            0
       7     491        0 5 28 17 0                123       98 (92)      town   14.3     5442            0
       8     496        0 4 28 18 0                162      100 (92)      town   13.7     4960            0
       9     491        0 5 28 17 0                169       97 (93)      town   14.2     5303            0
      10     491        0 5 28 17 0                198       97 (93)      town   15.0     5831            0
      11     491        0 5 28 17 0                243       97 (92)      town   14.2     5306            0
      12     501        2 5 28 17 0                242       98 (92)      town   14.9     5832            0
      13     526        3 1 28 21 0                210       99 (92)      town   15.7     5688            0
      14     547        3 4 28 21 0                193       96 (91)      town   17.3     5632            0
      15     547        3 4 28 21 0                190       96 (92)      town   14.7     5455            0

The free valleys, ten years, people at each year's end (none lost, no day of hunger):

| Valley | Gentle | Standard | Hard |
|---|---|---|---|
| Small | 147 270 270 270 270 270 270 270 270 270 | 133 277 277 277 277 277 277 277 277 277 | 119 277 277 277 277 277 277 310 310 310 |
| Wide | 147 349 414 414 414 462 503 552 552 557 | 126 288 441 441 441 472 474 540 594 618 | 105 293 379 439 439 439 540 608 608 608 |
| Great | 145 336 612 476 612 828 828 828 828 828 | 147 339 608 556 583 723 795 780 795 795 | 154 306 594 492 573 729 835 843 851 860 |

## Asked of others

1. **A wider bank for the development valley** (land and its tests): a crest of four tiles and an east
   plain of 14 to 20, with the scripted town of `tests/unit/core/town-player.ts` fitted to it. This
   answers findings 2, 3, 5 and 9 together.
2. **`tests/unit/input/placement.test.ts` line 317** names the discovery `basinIrrigation`, which no
   longer exists: the one error `npx tsc --noEmit` reports.
3. **The "no workers" alert** (rules): show it only after a workplace has stood short for some days.
4. **Granary size**: `c1-village` fixes `{ food: 600 }`; 800 to 1,000 would spare a town its tenth
   granary.
5. **A second goal** for any shipped mission whose only goal is a head count (finding 6).
6. **Tell the player** that a building at the water's edge cannot be diked, in the placement hint or
   the flood lens.
