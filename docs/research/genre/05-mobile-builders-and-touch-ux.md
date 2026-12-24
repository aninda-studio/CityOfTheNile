# Mobile city-builders, touch interface patterns and FOSS strategy games on Android

*Genre research note 05 for Civilization of the Nile. Compiled on 24 December 2026; store listings, ratings and repository data are as read on that date. Numbers in square brackets refer to the Sources section. A dagger (†) marks a statement made from the author's knowledge of a game or paper that was not re-checked for this document. "(unverified)" marks a point that could not be checked.*

## Summary

- Respected phone builders cut scope to fit the device, give the finger one or two verbs, and are paid for once (Mini Metro, Pocket City [19]) or are free with paid additions that add content and sell no time (The Battle of Polytopia)†.
- Free-to-play builders are polished in onboarding and layout, but their difficulty is the wall clock: wait timers, action meters and a bought currency that removes the wait†. None of this belongs in our game.
- A Google Play search for an ancient Egypt city-builder found no free, offline, advert-free, real-time builder among the results examined [9][10].
- On F-Droid, the one city-builder found is Andropolis, a port of Micropolis first published in October 2026. Simutrans, Freeciv, Antiyoy and Lincity-ng are not in the main index [1].
- Shattered Pixel Dungeon shows that a free, open-source Android game can last: on F-Droid since 15 November 2014, updated on 23 December 2026, funded by donations [1][16].
- Firm numbers exist: 48 by 48 dp touch targets [5], 4.5:1 text contrast [5][6], a non-dragging alternative for every drag [6], and compulsory edge-to-edge layout from Android 15 [7].
- Section 6 turns these into 20 testable requirements: both orientations, ghost preview with confirm and cancel, two fingers always move the camera, undo, save on every interruption, and no internet permission.

## Terms used

| Term | Meaning |
|---|---|
| dp | Density-independent pixel, Android's unit of 1/160 inch; one CSS pixel in our WebView equals one dp. |
| HUD | Heads-up display: the controls and read-outs drawn over the map. |
| Ghost preview | A translucent image of a building shown on the map before the player commits to it. |
| Inset | A strip of screen taken by system bars, a camera cut-out or a system gesture. |
| Free-to-play | Free to install, paid for through adverts and purchases inside the game. |
| Premium currency | In-game money bought with real money. |
| Energy system | A stock of permitted actions that refills with real-world time. |
| Loot box | A paid item that gives a random reward [14]. |
| FOSS | Free and open-source software, which anyone may read, change and share. |
| F-Droid | An Android app catalogue that carries only FOSS and builds each app from its source [2]. |
| Anti-feature | F-Droid's label for something users may object to, such as adverts or tracking [3]. |
| Reproducible build | A build that gives a byte-for-byte identical file each time, so anyone can check that the app matches its source [4]. |

## 1. Premium and offline builders on phones

| Game (developer or mobile publisher) | Model on Android | What it shows | Weakness on a phone |
|---|---|---|---|
| TheoTown (blueflower) | Free; listing says "Contains ads" and "In-app purchases"; updated 9 November 2026; rated 4.7 [9][10] | A full zone-and-road simulation in pixel art; both orientations† | Not premium on Android: adverts and a bought currency [10]†; crowded toolbars† |
| Pocket City 1 and 2 (Codebrew Games) | Paid once: £2.99 and £4.89 in the United Kingdom store on 24 December 2026 [19]; no purchases inside† | Unlocks by city level, not timers; both orientations; quests teach the game† | Shallow simulation beside desktop builders† |
| Townsmen (HandyGames) | Free with adverts and purchases; paid edition also sold† | Production chains and seasons fit a phone† | Free edition sells a currency that skips building time† |
| Tropico (Feral Interactive) | Paid once† | A desktop builder with its interface rebuilt for touch† | Landscape only; long sessions† |
| Northgard (Playdigious) | Paid; extra clans sold† | Real-time strategy works when orders go to areas, not single units† | Landscape and two hands; small text† |
| Bad North (Raw Fury) | Paid† | Two verbs (choose squad, choose tile); short sessions† | Small tiles in a rotating 3D view invite mis-taps† |
| Townscaper (Raw Fury) | Paid† | One tap is enough for a building toy† | No goals† |
| Kingdom Two Crowns (Raw Fury) | Paid† | An economy run with two inputs: move and pay† | Rules hidden, learnt by failure† |
| Mini Metro (Dinosaur Polo Club) | Paid: £1.09 in the United Kingdom store on 24 December 2026 [19] | Touch-first: the only verb is dragging a line between stations; a run lasts minutes† | Little to manage beyond the network† |
| Mini Motorways | Not on Android: iOS (Apple Arcade), macOS, tvOS, Windows, Switch [12]; a Google Play search on 24 December 2026 returned no listing for it [19] | Drag-to-draw roads on a grid† | Not applicable |
| Dorfromantik | No phone release recorded; a mobile version was announced on 7 May 2025 and is "under development" [11]; a Google Play search on 24 December 2026 returned no listing for it [19] | Not applicable | Not applicable |
| Civilization VI (Aspyr) | Free for 60 turns, then a one-off purchase and paid expansions† | Desktop depth can run on a phone† | Desktop interface scaled down: small text and targets, heat, slow late turns† |
| The Battle of Polytopia (Midjiwan) | Free base game; extra tribes sold† | Scope cut to fit: small maps, a 30-turn mode, both orientations, one thumb† | Online play needs a purchase† |

Two lessons follow. The ports that work were redesigned for the finger (Tropico, Mini Metro); the one that shrank a desktop screen (Civilization VI) is the one faulted for legibility†. Bounded sessions (Polytopia's 30 turns, a Mini Metro run) suit the phone better than an endless sandbox†.

## 2. Free-to-play builders: a critique

| Mechanism | How it works | Examples† | Cost to the player |
|---|---|---|---|
| Wait timer | A building or upgrade finishes after real-world minutes, hours or days | SimCity BuildIt factories; Clash-style upgrades; Township crops | The game, not the player, decides when a session ends |
| Energy system | Actions draw on a meter that refills by the clock | Forge of Empires "Forge Points", one an hour up to a cap | The same, with a hard stop |
| Pay-to-skip | Premium currency removes the wait | SimCash, Diamonds, Gems, T-cash, Megabucks | The game sells relief from friction it created |
| Loot box | Paid random reward [14] | Event chests and prize wheels | No known price for a wanted item |
| Required connection | Play needs a server | Forge of Empires, Rise of Cultures, Megapolis | No offline play; the game dies with its server |

SimCity BuildIt was released in December 2014 and was rated 4.0 on 24 December 2026; Forge of Empires was rated 4.2 [9][15]. These games are well made at the surface: large buttons, one clear next goal, a placement ghost with tick and cross†. The fault is structural: the city cannot fail, and the scarce resource is real time, which is for sale†. Zagal, Björk and Lewis (2013) call these patterns "playing by appointment" and "pay to skip" and class them as dark patterns, designs that work against the player's interest†.

Loot boxes now draw regulators. Belgium's Gaming Commission ruled in April 2018 that paid loot boxes in three games were games of chance; Apple has required published odds since December 2017 and Google did so by May 2019; Brazil's law 15.211/2025 bans the sale of loot-box games to under-18s, enforced from March 2026 [14].

**Egypt-themed builders on Google Play.** One search ("ancient egypt city builder", United Kingdom store) gave, in order [9]:

| Result | Developer | Rating | Kind |
|---|---|---|---|
| Anocris: Egypt Civilizations | Lionmoon | 3.7 | City building with real-time strategy, diplomacy and warfare in a shared world; in-app purchases; updated 5 December 2026 [10] |
| Egypt: Old Kingdom | Clarus Victoria | 3.7 | Turn-based; free for 53 turns [17] |
| Fate of the Pharaoh: Egypt | Cateia Games | 4.3 | Time-management builder† |
| Ancient Egypt | Sapieal Solution | None shown | Not examined |
| Age of Dynasties Pharaoh Egypt | RoboBot Studio | 3.8 | Turn-based ruler game† |
| Predynastic Egypt | Clarus Victoria | 4.9 | Turn-based; £3.49 |

The other results were generic builders and children's, puzzle and board games [9]. One search in one store is thin evidence, and one result was not examined; with that caveat, no free, offline, advert-free, real-time Egyptian city-builder appeared. Rise of Cultures includes Egypt as an allied culture (unverified).

## 3. FOSS strategy and simulation games on F-Droid

The F-Droid main index of 23 December 2026 holds 5,169 packages, 33 in the category "Strategy Game" [1].

| Game | On F-Droid [1] | Licence [1] | Internet permission [1] | Lesson† |
|---|---|---|---|---|
| Unciv | Since 25 September 2019; version 5.0.8, 23 December 2026; 27.7 MB | MPL-2.0 | Yes | Civilization V's rules in plain 2D by volunteers; frequent releases; dense screens with small controls on phones |
| Mindustry | Since 28 August 2019; build of 23 November 2026; 78.2 MB | GPL-3.0-or-later | Yes | Placements queue as ghosts that the player confirms or cancels; conveyors are drawn by dragging |
| OpenTTD | Since 24 June 2022; version 14.1, last updated 23 July 2024 | LGPL-2.1-or-later | Yes | A desktop window interface on a phone: tiny buttons, mouse-precision dragging |
| Shattered Pixel Dungeon | Since 15 November 2014; version 4.0.4, 23 December 2026; 30.6 MB | GPL-3.0-only | Yes | Portrait, one thumb, turn-based, so an interruption costs nothing |
| Andropolis | Since 3 October 2026; version 0.1.7; 6.1 MB | GPL-3.0-or-later | No | The only city-builder found: a port of Micropolis, the open-source release of the original SimCity [1]. Interface not examined |
| Feudal Tactics | Updated 19 September 2026 | GPL-3.0-or-later | No | Conquest of an island of hexagons [1]; close in form to Antiyoy |
| Simutrans, Freeciv, Antiyoy, Lincity-ng | Not in the main index; the Antiyoy package page returned "not found" [1][18] | Not applicable | Not applicable | Whether removed, archived or never included was not checked |

Julius, the open-source Caesar III engine, is covered in note 01 [17].

**Shattered Pixel Dungeon as a model.** It carries no anti-features, lists a Patreon donation link, and says it is updated roughly every three months [1]. Its README links Google Play and Steam releases beside the source [16]. It is free on Android with an optional supporter purchase, and paid elsewhere†.

**What F-Droid users expect.** The inclusion policy requires FOSS code, a build from source with free tools, and no proprietary advertising, tracking or analytics libraries; artwork may carry a less permissive licence if it can be redistributed [2]. Adverts, tracking ("even when it can be turned off") and non-free assets are flagged as anti-features [3]; 78 packages carry the tracking flag and 31 the adverts flag [1]. F-Droid can publish the developer's own signed file if it matches F-Droid's build exactly [4]. Of the 33 strategy games, 20 request no internet permission [1]. An offline game that requests none makes a privacy claim users can check.

## 4. Interface evidence and rules

| Topic | Evidence | Rule derived |
|---|---|---|
| Touch target size | Android: at least 48 by 48 dp, "Larger is even better" [5]; 48 dp is 7.6 mm by definition. WCAG 2.2: 24 by 24 CSS pixels at level AA, 44 by 44 at AAA [6]. Parhi, Karlson and Bederson (2006) found 9.2 mm adequate for single one-thumb taps†, about 58 dp, and 9.6 mm for runs of taps†, about 60 dp | 48 dp minimum; 56 dp or more for frequent or costly actions |
| How phones are held | Of 780 people seen touching a phone, 49% used one hand, 36% cradled it in two, 15% used two thumbs; 67% of one-handed users used the right thumb [8] | Design for one thumb first; allow left-hand mirroring |
| Thumb reach, portrait | Hoober charts zones of easy reach, stretch and change of grip [8]; the zones far from the thumb's base are the hard ones† | Actions in the lower half; read-only figures at the top |
| Thumb reach, landscape | No measured source found. Two thumbs rest at the lower corners; the top centre is furthest from both (reasoning, not data) | Actions on side rails; nothing interactive at top centre |
| Gestures and conflicts | One-finger drag means both "pan" and "draw a road"; pinch and two-finger rotate are confused; long-press is slow and hidden†. Android reserves gesture zones at the edges [7]. WCAG requires a single-pointer, non-dragging way to do anything done by dragging or by several fingers [6] | One meaning per gesture per mode; two fingers always move the camera; every drag has a tap alternative; nothing by long-press alone |
| Finger hiding the cursor | Published fixes†: an offset cursor (Potter, Weldon and Shneiderman 1988) and a call-out of the hidden area (Vogel and Baudisch, "Shift", 2007). Game practice: ghost, then confirm or cancel (Julius [17], Mindustry†, SimCity BuildIt†) | Ghost plus confirm, with the label drawn clear of the finger |
| Mis-taps and undo | Placement on first touch turns every pan error into a purchase† | Nothing spent before confirmation; undo; confirmed demolition |
| HUD placement | A common low-end phone is about 360 dp high in landscape (720 pixels at an assumed scale of 2) [13]; two 56 dp bars would take 31% of that | Side rails in landscape, not top and bottom bars |
| Text and contrast | 4.5:1 for small text and 3:1 for large text [5][6]; 3:1 for meaningful graphics [6]; text must enlarge to 200% without loss [6] | Meet these in every overlay |
| Portrait or landscape | WCAG: do not lock orientation unless essential [6]. Portrait suits one hand [8]; landscape shows more map width | Support both |
| Sessions and interruption | Android may stop a background app at any time†; calls and app switches come unannounced | Save on leaving the foreground; resume exactly |
| Battery and heat | A builder's screen is mostly static; redrawing it 60 times a second wastes power† | Draw only on change; offer a 30 frames-per-second cap; stop when hidden |
| Low-end devices in 2026 | Samsung Galaxy A06 (16 August 2024, entry level): MediaTek Helio G85, 4 or 6 GB memory, 64 or 128 GB storage, 6.7-inch 720 by 1600 LCD at 60 Hz, 5,000 mAh [13]. Our minimum, Android 8.0 [17], also admits 2017-era phones with about 2 GB (assumption) | Test on both classes |
| Accessibility | Colour must not be the only signal [6]; about 8% of men have a red-green colour deficiency†; motion triggered by interaction should be switchable off, and nothing may flash more than three times a second [6] | Shape and text beside colour; reduced-motion mode; named controls for screen readers |
| Safe areas | Edge-to-edge is enforced on Android 15 and later for apps targeting API 35 or above; insets describe system bars, cut-outs and gesture zones [7] | Map full-bleed; controls inside the insets |
| Haptics | No source opened | Short, optional, tied to the player's own action |

## 5. Interface patterns compared

Judgements on games are the author's (†) unless a source is given, and were not re-checked against current versions.

| Pattern | Who does it well | Who does it badly | Recommendation |
|---|---|---|---|
| Interface designed for touch | Mini Metro, Tropico, Polytopia | Civilization VI, OpenTTD | Design every screen at phone size first |
| Ghost with confirm and cancel | Mindustry, SimCity BuildIt, Julius [17] | Desktop ports that build on first touch | Adopt; nothing spent before confirmation |
| Drawing roads by dragging | Mini Metro, Mini Motorways | OpenTTD | Adopt for roads and canals, with tap-start, tap-end as the alternative [6] |
| Camera kept apart from building | Mini Metro (the camera is automatic) | Julius: while building, the map scrolls only from the screen edges [17], where Android's gesture zones lie [7] | Two fingers always pan and zoom |
| Both orientations | Polytopia, Pocket City, Shattered Pixel Dungeon | Tropico, Northgard, Civilization VI (landscape only) | Support both; re-flow the HUD |
| One-handed play | Polytopia, Shattered Pixel Dungeon, Townscaper | Northgard | Every action reachable by one thumb in portrait |
| Legible text | Polytopia, Pocket City | Civilization VI on phones, OpenTTD | 14 dp minimum; honour system font scale |
| Bounded sessions | Polytopia, Mini Metro, Bad North | Clash-style appointment timers | A stopping point every few minutes; never a forced wait |
| Interruption-proof state | Shattered Pixel Dungeon | Online builders that need a server to resume | Save on leaving the foreground |
| Progress without timers | Pocket City | SimCity BuildIt, Forge of Empires, Township | Game time passes only while the game runs |
| Funding without manipulation | Shattered Pixel Dungeon [1][16], Unciv, Mindustry | Free-to-play builders | No adverts, purchases or tracking; donations outside the game |
| Small, permission-free package | Andropolis: 6.1 MB, no internet permission [1] | Not assessed | No internet permission; small download |

## 6. Design implications for Civilization of the Nile

Everything here is our interface design, not a statement about ancient Egypt, and every number is a starting value to confirm in playtests. "px" means CSS pixels, equal to dp in our WebView. The canvas map, HTML interface and saves in the WebView are existing project decisions [17].

| No. | Requirement | Test |
|---|---|---|
| 1 | Full play in portrait and landscape, with a setting for automatic, portrait or landscape [6] | Rotate during a placement: camera centre, ghost and open panel are unchanged |
| 2 | Portrait: read-only figures at the top, tools in a bottom bar. Landscape: tools on a side rail, no full-width bars. A setting mirrors the layout for the left hand [8] | At 360 by 640 px and 640 by 360 px the HUD covers at most 25% of the screen |
| 3 | Controls are at least 48 by 48 px [5] with 8 px between neighbours; confirm, cancel and demolish at least 56 px (the 8 px gap and the 56 px size are our own values: [5] states neither) | Automated size check at 320 px width and at 200% font scale |
| 4 | Building takes two steps: a tap shows a ghost with cost and validity; Confirm commits; Cancel or the system back action discards | Scripted run: 100 random map taps change no resources |
| 5 | Confirm and Cancel sit at a fixed place in thumb reach, never over the ghost; the ghost's name, cost and validity are drawn at least 72 px from the touch point, switching side near an edge | With a 15 mm opaque disc on the touch point, the label stays visible |
| 6 | Validity is shown by shape and words as well as colour: tick or cross, and a reason such as "needs road" [6] | Screens pass in simulated colour deficiencies and in greyscale |
| 7 | One finger: tap selects, drag pans; in a line tool (roads, canals) drag draws. Two fingers pan and zoom in every mode and never build. No rotation gesture, no double-tap, nothing by long-press alone | Automated gesture tests; two fingers during a line tool leave the plan unchanged |
| 8 | Every drag has a tap alternative: tap start tile, tap end tile, confirm [6] | A road can be built without dragging |
| 9 | Building is refused when a tile is under 32 px across; the game offers to zoom in | Zoom out fully and tap: a prompt appears, not a ghost |
| 10 | Undo reverses the last 20 confirmed placements with full refund until the game day advances; demolition asks for confirmation | Place, undo, compare with the earlier state: identical |
| 11 | Building works while paused; the back action steps out one level (tool, panel, menu) and never loses state | Manual script on gesture and three-button navigation |
| 12 | Text is at least 14 px; text contrast at least 4.5:1, icons and overlay colours at least 3:1; layout survives 200% font scale [5][6] | Automated contrast audit; screenshots at 100%, 130% and 200% |
| 13 | Overlays use one light-to-dark colour ramp with a legend and tap-to-read values, not red against green | As 6 |
| 14 | Menus, settings, reports and adviser text work with TalkBack, Android's screen reader; events are announced as text. Screen-reader play of the map is not promised | TalkBack walk-through of each screen |
| 15 | A reduced-motion setting, on when the system requests it, removes camera easing and decorative animation; nothing flashes more than three times a second [6] | Toggle and inspect; automated flash check |
| 16 | The game saves on leaving the foreground and at least once a minute, keeps the previous save, pauses while hidden, and resumes at the same camera, tool and speed | Background the app, kill the process, relaunch: at most one game day lost |
| 17 | Game time advances only while the game is open and unpaused. No wait timers, energy, premium currency, random paid rewards, adverts or return-to-play notifications | Changing the device clock changes nothing in a save |
| 18 | No internet permission; no analytics, crash-report or advertising library; all artwork and sound under free licences [2][3] | Build fails if the merged manifest lists `INTERNET`; F-Droid's scanner reports no anti-features |
| 19 | The map draws under system bars and cut-outs; every control lies inside the system-bar, cut-out and gesture insets [7] | Screenshots on a punch-hole phone in portrait and both landscape directions, with both navigation modes |
| 20 | The canvas redraws only on change; a 30 frames-per-second cap is offered; a large city holds 30 frames a second on the low-end reference phone [13]; battery use and temperature in a scripted 30-minute session are recorded for each release | Frame-time log on a Helio G85-class phone with 4 GB and on an Android 8 phone with 2 GB; a release is held if battery use rises more than 20% |

Decisions that are not tests:

- **Sessions.** Offer a stopping point every three to five minutes. If the game year has seasons, a season's end is the natural one; its length in minutes is our abstraction, not history.
- **Haptics.** One short pulse on Confirm and a different one on a refused placement, with an off switch.
- **Release builds.** Pin tool versions and build twice in automated checks, comparing the files, so that F-Droid can verify and publish our signed file [4].
- **Funding.** A donation link on the About screen that opens in the browser. Shattered Pixel Dungeon's F-Droid entry carries a Patreon donation link [1]; where that game places the link inside the app was not checked.

## 7. Gaps and unverified points

- Every statement marked † rests on memory, including the price models, orientations and controls of the commercial games and the touch schemes of Mindustry, Unciv and OpenTTD. Check each on a device before relying on it. Note 01 records that its own check of Julius's touch scheme was incomplete [17].
- No measured study of thumb reach in landscape was found, and no figure for session length was sourced.
- Material Design's pages, Android's haptics and thermal guidance, and published postmortems were not opened; the request budget went on policy texts and store data.
- The Google Play evidence is one search in one store; download counts were not read; one result was not examined. The fact-check repeated the search on 24 December 2026 and got the same order and ratings.
- The W3C site refused the fact-checker's request (HTTP 403, a browser challenge), so the WCAG 2.2 figures [6] rest on the author's reading alone.
- Why four FOSS games are absent from the F-Droid index was not checked; nor was the F-Droid archive.
- How our WebView handles system font scale, insets and vibration needs a device test.
- The 8% colour-deficiency figure and the 2 GB assumption were not checked.

## Sources

All opened on 24 December 2026.

1. F-Droid main repository index, `index-v2.json`, timestamp 23 December 2026. https://f-droid.org/repo/index-v2.json
2. F-Droid, "Inclusion Policy". https://f-droid.org/docs/Inclusion_Policy/
3. F-Droid, "Anti-Features". https://f-droid.org/docs/Anti-Features/
4. F-Droid, "Reproducible Builds". https://f-droid.org/docs/Reproducible_Builds/
5. Android Developers, accessibility guide for apps (touch targets, colour contrast). https://developer.android.com/guide/topics/ui/accessibility/apps
6. W3C, Web Content Accessibility Guidelines (WCAG) 2.2, success criteria 1.3.4, 1.4.1, 1.4.3, 1.4.4, 1.4.11, 2.3.1, 2.3.3, 2.5.1, 2.5.5, 2.5.7 and 2.5.8. https://www.w3.org/TR/WCAG22/
7. Android Developers, "Display content edge-to-edge in views". https://developer.android.com/develop/ui/views/layout/edge-to-edge
8. Steven Hoober, "How Do Users Really Hold Mobile Devices?", UXmatters, February 2013. https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php
9. Google Play, search for "ancient egypt city builder", United Kingdom store, first 20 results. https://play.google.com/store/search?q=ancient%20egypt%20city%20builder&c=apps
10. Google Play listings for TheoTown and Anocris: Egypt Civilizations. https://play.google.com/store/apps/details?id=info.flowersoft.theotown.theotown and https://play.google.com/store/apps/details?id=com.lionmoon.osiris
11. Wikipedia, "Dorfromantik". https://en.wikipedia.org/wiki/Dorfromantik
12. Wikipedia, "Mini Motorways". https://en.wikipedia.org/wiki/Mini_Motorways
13. Wikipedia, "Samsung Galaxy A06". https://en.wikipedia.org/wiki/Samsung_Galaxy_A06
14. Wikipedia, "Loot box". https://en.wikipedia.org/wiki/Loot_box
15. Wikipedia, "SimCity: BuildIt". https://en.wikipedia.org/wiki/SimCity:_BuildIt
16. Shattered Pixel Dungeon, project README. https://github.com/00-Evan/shattered-pixel-dungeon
17. Project documents: `docs/research/tech-decisions.md` and `docs/research/genre/01-historical-city-builders.md` (Julius, Clarus Victoria; see that note's sources).
18. F-Droid package page for Antiyoy (`yio.tro.antiyoy`), which returned "404 Not Found". https://f-droid.org/packages/yio.tro.antiyoy/

Opened by the fact-checker on 24 December 2026:

19. Google Play, United Kingdom store: searches for "dorfromantik", "mini motorways" and "pocket city codebrew" (first results only). https://play.google.com/store/search?q=dorfromantik&c=apps (and the same address with the other search words). Sources [1], [5], [7], [8], [9] and the TheoTown listing in [10] were also opened again in this check.

## Standard references (not re-read for this document)

- Zagal, J. P., Björk, S. and Lewis, C., "Dark Patterns in the Design of Games", Foundations of Digital Games, 2013.
- Parhi, P., Karlson, A. K. and Bederson, B. B., "Target Size Study for One-Handed Thumb Use on Small Touchscreen Devices", MobileHCI, 2006.
- Potter, R. L., Weldon, L. J. and Shneiderman, B., "Improving the Accuracy of Touch Screens: An Experimental Evaluation of Three Strategies", CHI, 1988.
- Vogel, D. and Baudisch, P., "Shift: A Technique for Operating Pen-Based Interfaces Using Touch", CHI, 2007.

## Verification log

**Author's note.** Twenty web requests were made on 24 December 2026. Confirmed against the source cited: all F-Droid data (parsed from the index file) [1]; F-Droid policy points [2][3][4]; touch-target, contrast, gesture, orientation and edge-to-edge rules [5][6][7]; Hoober's figures [8]; Google Play search order, ratings, prices and the two listings [9][10]. Confirmed only as Wikipedia states: [11] to [15]. Not checked: every statement marked †. Two requests returned nothing usable (an unrelated Wikipedia article for "Pocket City" and a redirect page).

**Independent fact-check.** Done on 24 December 2026: twelve claims chosen (first the numbers that the requirements in section 6 rest on, then store facts that date quickly), ten web requests made, of which one failed (the W3C page for WCAG 2.2 answered HTTP 403 with a browser challenge and was not retried).

| Claim | Verdict | Source checked |
|---|---|---|
| F-Droid index of 23 December 2026: 5,169 packages, 33 strategy games, 20 of them without the internet permission; 78 tracking and 31 advert flags | Confirmed by parsing the index afresh | [1] |
| Dates, versions, sizes, licences and internet permission of Unciv, Mindustry, OpenTTD, Shattered Pixel Dungeon, Andropolis and Feudal Tactics | Confirmed (every cell of the table in section 3) | [1] |
| Andropolis is the only city-builder in the index and is a port of Micropolis; Simutrans, Freeciv, Antiyoy and Lincity-ng are absent | Confirmed for the main index; a search of English names, summaries and descriptions found no other city-builder. The F-Droid archive was not searched | [1] |
| Touch targets at least 48 by 48 dp, "Larger is even better"; text contrast 4.5:1 and 3:1 | Confirmed. Corrected: the page gives no figure for graphics and none for spacing, so the citations in section 4 and requirement 3 were narrowed | [5] |
| Edge-to-edge is enforced on Android 15 and later for apps targeting API 35 | Confirmed | [7] |
| Of 780 people touching a phone: 49% one hand, 36% cradled, 15% two thumbs; 67% of one-handed users used the right thumb | Confirmed (article dated 18 February 2013; 1,333 observations in all) | [8] |
| TheoTown: free, "Contains ads", "In-app purchases", rated 4.7, updated 9 November 2026 | Confirmed | Listing in [10] |
| The Egypt search: order, developers, ratings and the £3.49 price; SimCity BuildIt 4.0 and Forge of Empires 4.2 | Confirmed by repeating the search | [9] |
| Dorfromantik has no phone release; Mini Motorways is not on Android | Confirmed as far as a store search can show: neither appears among the first results for its own name; Mini Metro does, at £1.09 | [19] |
| Pocket City 1 and 2 are paid once; summary claim that respected phone builders are "paid for once or not at all" | Prices confirmed (£2.99 and £4.89). Summary softened: Polytopia is free with paid tribes, as section 1 itself says. "No purchases inside" was not checked | [19] |
| The donation link "as Shattered Pixel Dungeon does" on its About screen | Softened: the F-Droid entry carries the Patreon link; the in-app placement was not checked | [1] |
| WCAG 2.2 figures (24 and 44 pixel targets, dragging alternative, orientation, 200% text, three flashes) | Uncertain: source refused the request; not re-checked | [6], not opened |

Not re-checked: the loot-box regulation dates [14], the Galaxy A06 specification [13], the release month of SimCity BuildIt [15], the four papers under "Standard references", and every other statement marked †.
