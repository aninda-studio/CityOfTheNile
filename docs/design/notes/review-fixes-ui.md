# Review fixes: interface, map and art

The findings of the reviews in the interface's area, each checked before it was changed.

## Progress

- hist-15: fixed. The name is set in one size and style on two lines, "Civilization" above "of the Nile", without wide letter-spacing. Test: tests/e2e/menus.spec.ts, "the title sets the whole name in one size and one style".
- hist-8: fixed. Farmers and porters are women or men (looks 4 to 7 are women, in a long strap dress with hair to the shoulder): bearers with a basket or a water jar on the head, and women bent over in the fields with a basket. Women carry for the bakery, the weaver, the market and the well; men for the quarry, the timber and the hunt; two in three of the other carriers are women, because scribes and priests are all men. Builders and haulers stay men. Tests: src/art/people-life.test.ts and tests/unit/render/actors.test.ts.
- hist-14: fixed. "Read the history" stands at the foot of the end screen, won or lost, and opens the same card as the briefing. Tests: tests/e2e/menus.spec.ts, the two tests of the end of a mission.
- shell-6: fixed. index.html carries a Content-Security-Policy, stricter than the reviewer's trial (no data: or blob: pictures or media, which the game does not use). One difference: connections to the page's own host stay allowed, because the development server's live reload needs them; every other host is refused. Test: tests/e2e/smoke.spec.ts, "the page's security policy lets the whole game run and refuses everything from outside".
- Rulings 1 and 2 (shell-3, shell-4), the About screen's part: done. It says that saves stay on the device unless the player moves them, and has a part "Open-source licences" naming Preact, AndroidX and the Gradle wrapper. The backup setting, the licence texts and the file of notices belong to the shell's area. Test: tests/e2e/menus.spec.ts, "about and sources".

## Notes

- Women in the fields are also shown at sowing. The research names gleaning only; the Metropolitan Museum's page on the tomb of Sennedjem (https://www.metmuseum.org/art/collection/search/548354, read as a search extract on 25 December 2026) describes the couple sowing, harvesting and pulling flax together. It does not say which of the two sows.
- That the quarry, the timber and the hunt were men's work is the engineer's reading of "expeditions stay men", not a line in the research.
