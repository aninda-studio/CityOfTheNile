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

- `commands2.ts`: route the five commands to the functions in the table above.
- `selectors2.ts`: build the views from the functions in the table above.
- `views.ts`: add `failed: boolean` to `GoalView` so the goals panel can show a goal that can no
  longer be reached; add the reason for a loss to the view the end screen reads.
- New-year work (`sim.ts` or `calendar`): keep `stats.yearsWithoutFamine` (add one after a year with
  no hunger day, else set to 0) and reset `stats.fieldsHarvestedThisYear`; the goals read both.
- `monuments.ts`: set `s.events.flags.unpaidDay = s.day` on a day rations fall short (design 5.8).
- `labour.ts`: serve only food while `s.maat.strike > 0` (design 5.4).
- Text tables: the log keys listed above.

## Tests

`tests/unit/core/c2-*.test.ts` with `helpers2.ts`. The ma'at and events tests replace
`src/core/pathing` with a table (`setReach`, `resetReach`), so each test states what is within reach
and does not depend on the walking-distance code.
