# Core notes: ma'at, knowledge, goals and events

Notes from the work on `src/core/maat.ts`, `knowledge.ts`, `objectives.ts` and `events.ts`
(technical design 5.10, 5.11, 5.13, 5.14). They record what the code offers to other files, the
decisions the design left open, and changes wanted in files this work does not own.

## What other files can call

| For | Call |
|---|---|
| `research` command | `knowledge.checkResearch(s, ctx, d)`, `knowledge.research(s, ctx, d)` |
| `festival` command | `maat.checkFestival(s, ctx)`, `maat.holdFestival(s, ctx)` |
| `card` command | `events.checkCard(s, ctx, uid, option)`, `events.answerCard(...)` |
| `request` command | `events.checkRequest(s, id)`, `events.meetRequest(s, ctx, id)` |
| `tutorialNext` command | `events.checkTutorialNext(s, ctx)`, `events.tutorialNext(s, ctx)` |
| Ma'at panel | `s.maat.parts` in the order of `maat.MAAT_PARTS`; `maat.maatParts(s, ctx)` for a fresh reading; `maat.productivity(s)`; `maat.festivalCost(s)` (which good, how much, and the cost in rations); `maat.festivalDaysUntil(s)` |
| Knowledge panel | `knowledge.knowledgePerDay`, `adminLoadOf`, `adminCapacityOf`, `adminOver`, `adminFactor`, `knows` |
| Goals panel | `s.goals`, `s.mastery`; `objectives.goalFailed(g)` for a goal that can no longer be reached; `objectives.rankOf`, `prestigeOf` |
| End screen | `objectives.lossReason(s)`: `'empty'`, `'time'`, `'maat'` or null |
| Card view | `events.cardDef(ctx, id)`, `events.cardOptionPossible(s, def, index)`; the waiting card is `s.events.cards[0]` |
| Tutorial view | `events.tutorialNeedsTap(step)` |
| Anyone | `events.logEvent`, `events.giveGoods`, `events.countBuilt`, `events.yes`, `events.no`, `maat.addMaatMod`, `maat.peopleServed(s, ctx, reachId)` |

Import order, to keep the modules free of cycles: `events.ts` imports none of the others;
`knowledge.ts` and `objectives.ts` import `events.ts`; `maat.ts` imports all three.
`objectives.ts` must not import `maat.ts`.

## Names kept in the state

- `s.acc`: `adminLoad`, `adminCap` (today's administration), `festivalDay` (day of the last festival),
  `maatLowDays` (run of days with ma'at at 3 or below), `cardYear`, `cardSeed` (the yearly draw for
  chance cards), `tutDay`, `tut.<step index>` (the tutorial's starting counts).
- `s.events.flags`: `unpaidDay` (written by the great works, read here), `seen.<card id>` (day a card
  was last dealt), `lostWhy` (1 nobody left, 2 time, 3 ma'at), and whatever flags card options set.
- `GoalState.count`: the run of days of a ma'at goal; `-1` marks a goal that has failed for good.

## Log keys that need text

`log.request` (name, n, good, days), `log.requestMet` (name), `log.requestMissed` (name),
`log.card` (title, choice), `log.discovery` (name), `log.festival`, `log.strike` (days),
`log.strikeOver`, `log.goal` (n), `log.won`, `log.lost.empty`, `log.lost.time`, `log.lost.maat`.

## Decisions where the design was silent

**Ma'at**
- Shares are taken over people living in homes. The homeless share is `homeless / (people + homeless)`.
- "How well temples are supplied" is the average over finished temples of `staff/jobs * buf`.
- "Has no shrine" means no finished building that gives shrine reach; a temple counts.
- The penalties for all-year call-up and unpaid rations apply at every standing; only the court's gain
  waits for a village. Unpaid rations count for 10 days including the day itself.
- "Share of buildings damaged" is taken over every building, building sites included.
- A modifier counts for exactly the number of days it was given. The festival glow counts in full on
  its first day, then loses `festivalMaat / festivalFade` a day.
- A stoppage is rolled for only on days without one, and only below the threshold, so a contented
  settlement uses no random numbers here.
- A festival is paid wholly in rations or wholly in grain, never a mixture; the cost is not rounded.

**Goals**
- A goal, once reached, stays reached. The mission is won when every main goal has been reached at
  some time. A mission with no goals is never won.
- `foodDays` is judged only on the first day of Akhet (day of year 0), with somebody living there.
- `surviveYears n` is reached on day `n * 365`, the first day of year `n + 1`.
- `noFamine` reads `stats.yearsWithoutFamine`; `fields` reads `stats.fieldsHarvestedThisYear`.
- `before` fails on the first day after its year. A `deliver` goal fails when its request is missed.
- On one day the order is: goals, then the win, then the losses. A goal reached on the day the time
  runs out therefore still wins. After a win nothing can lose the mission; mastery goals go on.
- After a loss nothing more is judged.

**Events**
- A request opened late (the mission begins after its day) gets its full time from the day it opens.
- A reward's ma'at, like a penalty's, is a modifier lasting 120 days. A penalty always lowers ma'at,
  whether the table writes 8 or -8.
- Rewards and card gifts are added in full even if the stores are full; the excess then wastes under
  the usual rule for overfull stores.
- Each chance card gets its own day of the year from one random draw made on the first step of the
  year. A chance card still waiting unanswered is not dealt again.
- `fx 'card'` is sent when a card reaches the head of the queue, not when it joins the back.
- Alerts, most serious first: hunger, stoppage, food for under 10 days, unpaid rations, homes without
  water, homeless people, damaged buildings, a request due within 10 days, food for under 30 days,
  stores full, sites without materials, hands missing, a request due within 30 days, workplaces far
  from a store.

## Departures from the design, and why

1. **A card nobody can pay for.** If no option of the waiting card can be paid, its last option stays
   possible and takes what there is. Otherwise that card would block every later card for good.
2. **Tutorial counts.** If a `built` or `painted` step is already met when the tutorial begins (the
   homes a mission starts with), the number means "that many more"; otherwise it is the total wanted.
   A `day` number already past means that many days after the step began. A step with the `erase`
   tool waits for a tap, because erasing leaves nothing to count.
3. **Failed goals.** `GoalState` has no field for failure, so `count = -1` marks it and
   `goalFailed()` reads it.

## Numbers that live in the code, not in `constants.ts`

Strike chance 0.05 a day (`maat.ts`); loss rules: day 60, ma'at 3, 90 days (`objectives.ts`); event
modifiers last 120 days, log 100 entries, six alerts, alert thresholds (`events.ts`). All come from
the technical design. They could move to `K` if balance work wants to tune them.

## Wanted in files this work does not own

- `views.ts`: add `failed: boolean` to `GoalView` so the goals panel can show a goal that can no
  longer be reached; add the reason for a loss to the view the end screen reads.
- New-year work (`sim.ts` or `calendar`): keep `stats.yearsWithoutFamine` (add one after a year with
  no hunger day, else set to 0) and reset `stats.fieldsHarvestedThisYear`; the goals read both.
- `labour.ts`: serve only food while `s.maat.strike > 0` (design 5.4).
- Text tables: the log keys listed above are now in `src/content/text/core-world.en.ts`.

## Tests

`tests/unit/core/c2-*.test.ts` with `helpers2.ts`. The ma'at and events tests replace
`src/core/pathing` with a table (`setReach`, `resetReach`), so each test states what is within reach
and does not depend on the walking-distance code.

---

# Core notes: great works, trade, commands and views

Notes from the work on `src/core/monuments.ts`, `trade.ts`, `commands2.ts`, `selectors2.ts`,
`src/content/cards.ts` and `src/content/text/core-world.en.ts` (technical design 5.8, 5.12 and the
second halves of 5.15 and 5.17). The three items of the list above that named these files are done.

## What other files can call

| For | Call |
|---|---|
| `labour.ts` | `monuments.worksDemand(s, ctx)`: the full crews of the great works under way. `trade.workersAway(s)`: workers on expeditions |
| `sim.ts` | `monuments.updateMonuments`, `trade.updateTrade` in the order of section 4; `trade.newYearTrade(s)` at the new year |
| `commands.ts` | `commands2.applyWorldCommand(s, ctx, cmd, checkOnly)`: a verdict, or null for a command that is not one of the seven |
| Building card of a great work | `monuments.monumentOf(ctx, b)`, `stageOf(ctx, b)`, `stageMissing(b, stage, good)`, `deliveredShare(b, stage)`, `haulRate(s, ctx, b)`, `crewsToday(s, ctx)`; today's crew is also in `b.staff` |
| Trade panel | `selectors2.tradeView`; also `trade.sellPrice`, `buyPrice`, `visitBudget`, `daysToVisit`, `partnerOpen`, `hasDock`, `hasOffice`, `checkOrder`, `checkExpedition`, `expeditionCargo`, `poorChance`, `handsForExpedition` |
| Content | `COMMON_CARDS` from `src/content/cards.ts`; `TEXT` from `src/content/text/core-world.en.ts` |

Import order stays free of cycles: `monuments.ts` and `trade.ts` import `events.ts`, `knowledge.ts`
and (great works only) `maat.ts`; nothing in those four imports them back. `commands2.ts` and
`selectors2.ts` sit on top of everything.

## Text keys

- Log: `log.stage` (name, stage), `log.monument` (name, n), `log.trade` (name, sold, bought),
  `log.tradeSold` (name, sold), `log.tradeBought` (name, bought), `log.tradeNone` (name),
  `log.expeditionOut` (name, n, days), `log.expeditionBack` (name), `log.expeditionPoor` (name),
  `log.cargo` (n, good): one line for each good an expedition brings home.
- Decision cards: `line.card.cost` and `line.card.gain` (n, good), `line.card.debenCost`,
  `line.card.debenGain`, `line.card.maatUp`, `line.card.maatDown`, `line.card.peopleCome`,
  `line.card.peopleLeave`, `line.card.knowledgeUp`, `line.card.knowledgeDown` (all with n) and
  `line.card.nothing`.
- Goals: `goal.<kind>`; a goal with a time limit uses `goal.before.<kind of the goal inside>` with
  the inner goal's values plus `year`. Most goals also carry `have`, where the settlement stands now.
- **An argument that is itself a text key** (`name: 'b.mastaba'`, `good: 'good.grain'`,
  `rank: 'rank.2'`, `stage: 'stage.mastaba.pit'`, `choice: 'card.x.o1'`) must be translated by `tr`
  before it is put into the sentence. The log lines of the earlier work use the same convention.
- The option keys of a card are full text keys (`card.<id>.o<N>`), because `events.ts` logs
  `opt.key` as it stands.

## Decisions where the design was silent

**Great works**
- The crews are fed and their tools worn as one body: one paid share and one tools factor for the
  day, the same for every work. Crews eat even on a day when a work is held up for materials.
- Tools help every great work whenever tools are in store (as for builders in 5.7), at the cost of
  `K.toolWear` per hand; `bronze` adds its bonus.
- Materials are hauled in the order the stage lists them. A unit hauled costs `1 / rate`
  labour-days; what is left builds. Labour left over on the day a stage ends is not carried over.
- `built` is held at 0.999 or below until the last stage ends, then set to 1. On completion the
  stage index stays on the last stage, so the renderer draws the final form.
- `updateMonuments` writes `b.staff` (today's crew) and `b.eff` (labour-days per hand, capped at
  1.5) on each work under way, so that the building card can show them.
- A work switched off asks for nobody, eats nothing and does not move.

**Trade**
- The first call comes `every` days after the partner can first reach a working dock. A call that
  falls due while no dock is active is made on the first day one is active again.
- The budget of a visit covers sales and purchases together: what the traders take leaves less
  room for what they bring.
- Only whole units change hands. Deben are kept as fractions; the view shows them rounded down.
- A visit is logged only if an order stands with that partner.
- One standing order for each partner and good. `amount` is rounded down to a whole number. An
  order that changes direction starts its count again; one that only changes amount keeps it.
- The `order` command needs a finished dock (`noDock`), a partner whose discovery is known
  (`needsDiscovery`) and a good the partner deals in that way (`notAllowed`). Mode `none` always
  succeeds.

**Expeditions**
- One expedition to each destination at a time.
- The office must be finished; it need not be staffed that day.
- Whole units come home: half of 5 gold is 3.
- When an expedition leaves, `s.labour.free`, `worksHands`, `assigned.works` and `workers` are
  lowered at once, so a second expedition the same day cannot count the same people. The labour
  step recomputes them all the next day from `workersAway`.

## Departures from the design, and why

1. **Free workers for an expedition** are `labour.free + labour.worksHands`. Under 5.4 the great
   works take every hand left over, so with a monument under way nobody is ever "free" and no
   expedition could leave, although the pyramid missions need copper from Sinai. Both are state
   service, so a crew may be moved from one to the other.
2. **`busy`** is the verdict both for "an expedition is already away to that place" and for "too
   few workers are free": `Why` has no other fitting value. The trade view tells them apart by
   `daysLeft` (0 or more when one is away).
3. **A failed goal** is shown by `tone: 'bad'` on its line, because `GoalView` has no field for it.

## The common cards

Twelve cards, each tested once a year: boundary markers moved by the flood, a copper trader, pests
in the granary, a feast day asked for, a run of fish, a sandstorm, a fallen house, disturbed graves,
a scribe who offers to teach, neighbours in a lean year, families asking to settle, cattle in the
gardens. `needsBuilding` keeps each out of settlements, and so out of periods, where it would make
no sense (no copper without a coppersmith, no scribe without a scribes' office). Costs use only
grain, reeds, wood, pottery and papyrus, so the cards also work in the earliest missions. In every
card the last choice costs nothing but grain, so the rule "the last choice stays open" in
`events.ts` never hands out a gain for nothing. Chances add up to about two cards a year in a
settlement that has every building.

## Wanted in files this work does not own

- `src/content/index.ts`: `cards: COMMON_CARDS` (import from `./cards`) in place of `cards: []`.
- The text index (whoever merges the tables): include `TEXT` from `text/core-world.en.ts`; make
  `tr` translate arguments that are text keys (see above).
- `construction.ts`: leave buildings whose definition has `monument: true` alone. They have
  `buildWork` 0 and `built` below 1; only `updateMonuments` moves them.
- `labour.ts`: ask `worksDemand` for the works' hands; subtract `workersAway` from the workers; a
  great work has no `jobs`, so its `active` flag should not depend on staff.
- `selectors.ts` (`buildingView.work`): the helpers in the table above give stage, materials on
  site, crew and progress.
- `types.ts`: a `Why` of `noWorkers` would let the expedition button say what is wrong (see
  departure 2).
- `types.ts`: a `lacksBuilding` field on `CardDef` would let the card about disturbed graves turn up
  only where no guard post keeps watch, as the game design describes it. Today a guard post has no
  effect on that card, and its text makes no promise that it has.
- `views.ts`: `failed: boolean` on `GoalView` (see departure 3); the good a festival would be paid
  in (`maat.festivalCost(s).good`), since `costRations` alone cannot say "paid in grain".

## Tests

`c2-monuments.test.ts` (with the reach stand-in of `helpers2.ts`), `c2-trade.test.ts`,
`c2-commands.test.ts`, `c2-views.test.ts`. The last also checks the common cards and that the
English table has every key these systems emit; it reads the eight core files to find them.
