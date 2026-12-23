# Harappa (Guild Games): context for the playlist review

Research note for the "Civilization of the Nile" project. Everything below was read on 23 December 2026 unless another date is given. Numbers in square brackets point to the Sources section. Ancient dates are the developer's own figures, converted to BC.

## Summary

- **What it is.** Harappa is a single-player city-builder (a game about laying out and running a settlement) set in the Indus Valley, with no combat. One developer makes it under the studio name Guild Games, using the Godot game engine (the software framework a game is built on) [1][7][31]. The playlist under review is the developer's own channel: four mission playthroughs with spoken commentary [32].
- **Status.** A free demo (a trial version with the opening missions) has been on Steam (the main PC game store) since 18 November 2026 and has held four missions since 20 December 2026 [3][14]. Early Access (Steam's scheme for selling a game while it is still being made) is planned for 12 January 2027 with five missions at US$19.99; the full game is promised at about 18 missions and US$29.99 [2].
- **Design signature.** Households walk out and fetch what they need instead of waiting for service workers; grain is both food and money; the yearly flood feeds the fields and wrecks the houses; everyday technology such as water jars and wells changes where people can live [20][23][21][10].
- **Reception is warm but the sample is tiny.** There are no Steam reviews, and I found no press preview, curator note or third-party video. The readable public feedback is 20 player posts on Steam, five comments on itch.io (two of them the developer's) and three quotes chosen by the developer [2][29][30][28][17]. YouTube and Reddit comment text could not be read.
- **Strongest points.** A fresh setting, a flood system players single out, lively self-reliant households, visible historical sourcing, and a very fast response to feedback (demo versions 0.3.8 to 0.3.78 in 30 days) [8][15][17][29].
- **Main risks.** A very large promised scope for a spare-time solo developer; onboarding that needed repair in almost every update; labour and flood balance; an interface built for mouse and large screens; English only; AI-generated content that is still being replaced; and a price above its closest rivals [1][2][22][29][31][42].
- **For our Nile game.** Borrow the principles (river as the central system, explain every failure, soft costs instead of hard limits, show the historical working), not the content. Do the things Harappa is weakest at from day one: touch-first interface, tutorials, translation-ready text, clean asset licences and a modest, honest scope.

## 1. Overview and facts table

| Item | Detail | Source |
|---|---|---|
| Name | Harappa. Styled "Harappa: Indus Valley City Builder" on YouTube and "Harappa - City Builder" on itch.io. Called "Indus City Builder" until 23 October 2026; renamed because other games with "Indus" in the title could be confused with it | [1][25][28][32] |
| Steam app IDs | Game 5491530; demo 5540750 | [1][3] |
| Developer and publisher | Guild Games (self-published). Its only Steam listings are this game and its demo | [1][41] |
| Team | One developer, by his own statement: "I'm making Harappa on my own". He says he is not a full-time game developer and works in spare time. An outside artist is making new store artwork, and a volunteer has offered one translation | [7][19][22][30][31] |
| Engine | Godot. Earlier prototypes used Unity and C#; 3D was abandoned for 2D | [22][31] |
| Genre and mode | Strategy, city-builder, single-player, no combat. Steam lists Family Sharing; it lists no achievements, cloud saves, controller support or Steam Workshop (Steam's system for sharing player-made additions) | [1][2] |
| Platforms | Windows 10 or 11 (64-bit) and macOS 12 or later on Apple M1 or newer. No Linux version | [1] |
| Language | English interface only | [1][2] |
| Demo | Released 18 November 2026 on Windows with three missions; Mac version 30 November 2026; fourth mission added 20 December 2026. Demo saves carry into Early Access | [3][7][12][14][2] |
| Early Access date | 12 January 2027. A Steam data endpoint carries the timestamp 18:00 UTC for that day, which is probably the unlock time (my inference) | [1][16] |
| Early Access content | Five campaign missions, "from the first village at Mehrgarh to the fishing town of Balakot" | [2] |
| Full version | About 18 missions, more stand-alone missions, and open-ended revisits of earlier sites | [1][2] |
| Time in Early Access | "About six months to a year" | [2] |
| Price | US$19.99 in Early Access, US$29.99 at full release. No other currencies published yet | [2][18] |
| AI disclosure | Yes (see section 6) | [2] |
| User reviews | None yet; the store page shows "No user reviews" | [2] |
| Audience size signals | Steam community group: 211 to 219 members (Steam's group data give both figures). Official YouTube channel: about 600 subscribers. Demo players online when checked: 5 | [36][33][37] |
| Official channels | Website with devlog and press kit, Discord, YouTube, X, Bluesky | [17][18] |

**System requirements** [1]

| | Minimum | Recommended |
|---|---|---|
| Windows | Windows 10 64-bit; 4-core 2.5 GHz processor; 8 GB memory; DirectX 12 graphics card with 2 GB (GTX 960 or RX 470 class); 4 GB storage | Windows 11; 6-core 3.5 GHz; 16 GB memory; 4 GB graphics card (GTX 1660 or RX 5600 class) |
| macOS | macOS 12; Apple M1; 8 GB memory; built-in graphics; 4 GB storage | macOS 14 or later; M1 Pro, M2 or newer; 16 GB memory |

The store adds that laptops with built-in graphics "can play smaller towns" and that the game lowers the map resolution for them automatically [1]. DirectX 12 is Microsoft's graphics interface for Windows.

## 2. Feature set as advertised

The store page describes the whole planned campaign, not the Early Access build [1]. The table sets each promise beside what the developer's devlog, patch notes and videos add. A production chain is a series of buildings that turns a raw material into a finished good.

| Area | Promised on the store page [1] | Detail from devlogs, patch notes and developer videos | Caveat |
|---|---|---|---|
| Housing | Seven tiers, from reed hut through mud-brick home, courtyard house, trader's house and bathing house to a two-storey house with its own well. Homes upgrade when needs are met: water, food, pottery, tools, cloth, a covered drain "and much more" | A hut supplies two workers and the next tier three [33]. Families fetch bricks and repair or rebuild their own homes [21]. The first two missions use site-specific house types [26]. Families grow, and grown-up children ask for a plot of their own; if none is offered they put up temporary shelters, with no penalty [34][51]. A home whose walk to water becomes too long stops upgrading and may be abandoned [51] | Only the lower tiers appear in the footage I could check. Which tiers are in the five launch missions is not stated |
| Food | Grain, pulses, fruit, fish, milk and meat from more than 15 kinds of food building. Crops (wheat and barley, millet, lentils, peas, horsegram, mustard, sesame) have their own seasons. Date and jujube orchards take years to bear. Herding, buffalo pens, hunting, fishing, fish drying, snail collecting | Farms cost nothing to place [34]. Wheat yields more on fresh flood silt and barley is steadier on poorer ground, so crop choice follows the river [51]. Oxen from cattle camps let a farm run with half the workers; the camps need straw from farms [34][14] | |
| Money | Not mentioned | Grain is both the food and the currency, because no coinage has been found in the Indus cities. Surplus grain sits in the houses. Spending too freely can leave the town without food before the next harvest [23] | The full grain ledger only appears once a Citadel building exists [23] |
| Labour | Not mentioned | Workers are shown in three states: employed, busy on a temporary task, and free [33]. Work priorities (High, Normal, Low, with drag ordering) arrived on 14 December 2026 [13]. Distance from home to workplace is ignored [33] | Labour shortage is the main balance complaint (section 4) |
| Services | Not mentioned | "Fetchers": each household sends someone out for water, food and goods. This replaces the walker, the wandering service worker of the Impressions Games city-builders who serves the houses he or she passes [20] | Each trip needs its own route, which costs processing power [20][8] |
| Production | More than 20 workshops: cotton to cloth to indigo dye; pottery in open yards and kilns; flint tools and blades; shell bangles; steatite seals; carnelian beads; copper vessels; gold jewellery kept in wealthy homes | The pottery yard makes pots or water jars; the potter's kiln is faster but makes pots only; a firing yard speeds up potteries near it [34]. Similar workshops placed side by side earn a production bonus (20% in the mission 2 video) [35][51]. Pots and water jars wear out and must be replaced [34][51]. Potteries give off smoke, so they belong away from homes [51] | Chains are fragile: the developer reports a town emptying after one pottery fire cut off the supply of water jars [31] |
| Water | Not listed as a feature | River first; then water jars that let a home sit further from water; then brick-lined wells once a kiln exists [10]. Since 14 December 2026 a home up to 12 tiles from water is served, at the cost of one worker's time [13] | The rule was changed after a player complaint (section 4) |
| Drains | Covered brick drains along streets, kept clear by waste crews | The developer says the drain types follow excavated examples [31] | I could not pick out drains in any screenshot, and no video or patch note I read covers them |
| Trade | Trading yards; visiting trade parties; exports (pottery, bangles, blades, cloth, beads) and imports (copper, steatite, flint, indigo); an outpost at Shortugai for lapis, tin and gold; timber rafted from Manda; a dockyard and ships from the Gulf | Buyers pay in grain. The player sets "sell everything above N" rules, and the game holds back a grain reserve [34]. Sea trade comes "in later missions" [31] | Outposts and the dockyard do not appear in the demo material I read |
| Streets | "Grid streets" | A free basic path, with rough, wide and paved upgrades that speed walkers up [26][34]. Flood silt on a path slows walkers by up to 50% until spare workers clear it [34] | |
| Citadel | Choose a site on a high brick platform, design the layout, watch it rise in stages; each building gives a benefit | A Weights and Measures House unlocks the Grain accounts screen [23]. A "Civic management" panel has Workforce, Grain accounts and Monuments tabs [50] | |
| Great works | Listed at five sites: the fire-altar precinct of Kalibangan; the beadmakers' court of Chanhu-daro; the dockyard of Lothal; the reservoirs, gateway and signboard of Dholavira; the Great Bath of Mohenjo-daro; and its "Great Granary" and pillared halls | Built stage by stage with spare bricks and workers [1]. A time-lapse of the Kalibangan work exists [31] | Kalibangan's is the only one I found shown |
| Floods | The river floods every year, enriching fields and damaging homes. Defences: old mounds, raised platforms, flood walls, repairs | Flood size varies by site and year, and floods grow stronger as a mission goes on; walls can be damaged; ponds fill and overflow too [5][34][51]. Walls are drawn first and paid for as free workers build them; gates protect like walls but let people through; fields are best left outside the walls so they keep getting silt [51]. After each flood a report lists damage with a "Show me" button, and can trace the water's path through wall gaps [9][11][14]. The game drops to normal speed during a flood [13] | The most-patched system in the demo |
| Fire | Fires spread; neighbours run with water pots | No fire service, by design; wells shorten the run to water [34] | |
| Wildlife and crime | Nilgai and other animals raid fields; thieves target workshops and homes; guards and watch posts drive them off; "There is no combat" | Rhinos need armed guards; leopards climb walls and raid herds; tigers, and lions in Gujarat, steal livestock; a crocodile can close a stretch of riverbank. Animals never hurt people, a line the developer drew on purpose [6] | |
| Campaign | 18 missions at real sites, from Mehrgarh to Mohenjo-daro, each with a short site history saying what was kept and what was added | Each mission has goals such as "12 houses" [9]. Later missions unlock buildings through "ages" with their own goals [14]. Difficulty (Relaxed, Standard, Hard) is chosen per mission, and a custom option can tune floods [12][29] | The count has been given as about 20, 18 and about 18 at different times [19][1][2] |
| Player aids | Not listed | Guided tutorial with marked build spots, "recommend a spot", undo, a full refund for cancelled plans, building relocation for a grain fee, placement cards showing cost and workers, family requests that name the affected houses, milestone celebrations that give a short boost, periodic illustrated snapshots of the town's growth, in-game feedback on F8 [9][12][13][14][31][33][34][51] | |

**Sites named so far.** Demo: Mehrgarh, Sheri Khan Tarakai, Amri, Nausharo [14]. Also shown or mentioned: Balakot, Kalibangan, Kot Diji, Banawali, Lothal, Dholavira, Chanhu-daro, Mohenjo-daro and Harappa itself, plus the outposts Shortugai and Manda [1][2][10][31].

**Mission numbering is unstable.** Older posts and a store trailer call Kalibangan "Mission 5" and Balakot "Mission 4" [1][10][31]. Amri was inserted as mission 3 on 20 December 2026 [14], and the Early Access text now ends the five launch missions at Balakot [2]. By that order Kalibangan, where wells arrive, would be mission 6 and outside the launch set (my inference; no full mission list has been published). The same Early Access text lists "the first Citadel" among the launch content [2]. The store screenshots show a citadel only at Kalibangan, although the Balakot shots do have the Civic tab [50]. I could not resolve this.

## 3. Development history and roadmap

**History** (from the developer's devlog, social posts and the ten Steam announcements published so far [4])

| Date | Event | Source |
|---|---|---|
| Over about ten years | On-and-off hobby prototypes in Unity and C#. Revived after the developer began using AI tools in his day job, about a year before October 2026; he then moved the project to Godot and 2D and used AI help for code and some art | [22][28] |
| About mid-September 2026 | First screenshot posted to a solo-developer forum on Reddit; the response prompted a public push | [19] |
| 12 to 19 October 2026 | Website devlog starts: fetchers, floods, tools and AI use, grain as currency, a look at Mehrgarh | [19][20][21][22][23][24] |
| 23 October 2026 | Three-mission demo on itch.io; Steam developer account approved; game renamed Harappa | [25][28] |
| 29 to 30 October 2026 | Steam page live by 29 October; flood system reworked so that walls are the main defence and floods vary in size | [5][31] |
| 4 November 2026 | Announcement trailer; post on animals | [6][32] |
| 18 November 2026 | Free Steam demo (Windows), three missions | [3][7] |
| 20 November 2026 | Demo 0.3.8: graphics quality setting (Low, Medium, High) that lowers the map's drawing resolution; the processing load of walking people and animals almost halved | [8] |
| 21 November 2026 | Demo 0.3.12: step-by-step guided tutorial for missions 1 and 2; flood report; opt-in anonymous usage reports; end-of-demo rating | [9] |
| 22 to 23 November 2026 | Post explaining why wells arrive late in the campaign | [10] |
| 25 November 2026 | Demo 0.3.27: flood report traces how water got past the walls (for gaps of about 10 tiles) | [11][15] |
| 30 November 2026 | Mac version; three difficulty levels; undo; family requests | [12] |
| 4 to 16 December 2026 | Second trailer; early-tester group; Early Access date announced | [31][32] |
| 14 December 2026 | Demo 0.3.48 to 0.3.66: work priorities; longer water range; water map; floods slow the game; open cards pause the game | [13][15] |
| 20 December 2026 | Demo 0.3.67 to 0.3.78: fourth mission (Amri); ages; placement cards; markers at flood gaps; "Build first" for wall crews; gentler floods at Nausharo | [14][15] |
| 12 January 2027 | Planned Early Access release | [1][2] |

Pace: the version number rose from 0.3.8 to 0.3.78 in 30 days, and a third-party tracker lists 53 uploaded builds between 18 November and 23 December 2026 (unverified) [8][15][38]. A build is one uploaded version of the game's files. The developer says most changes came from player feedback [12][13].

**Promised roadmap** (no dates beyond the first)

- Early Access on 12 January 2027 with five missions, then "regular map drops" such as Lothal and Dholavira [2][29].
- Full release after about six months to a year: the whole campaign of about 18 missions, extra stand-alone missions, sandbox maps (maps with no set goals) and open-ended revisits of earlier sites [2][29].
- Price rise from US$19.99 to US$29.99 at full release [2].
- Hoped for but unscheduled: translations (the developer cites time and cost) [30]; a "follow" view that tracks one named villager [35]; sea flooding; fired-brick walls [31].
- Clean-up work in progress: replacing AI-made assets, including the title music; new store artwork; publishing the audio source list [2][22][31].
- The website's history material is unfinished: 8 of 10 sections of "History in the game" and 9 of 12 chapters of the free short book are marked "Coming soon" [26][27].

One shift to note: on 24 November 2026 the developer hoped for Early Access "and full release early next year"; the store text now implies a full release between about July 2027 and January 2028 [29][2].

## 4. Reception

### What could be read

| Channel | Size on 23 December 2026 | Access |
|---|---|---|
| Steam user reviews | None | Store page says "No user reviews"; the review data endpoint returned nothing for the game or the demo [2][16] |
| Steam discussions | 3 threads, 36 posts: 20 by players, 16 by the developer | Read in full [29][30] |
| Comments under Steam announcements | 5 comments; 1 to 6 upvotes (readers' "thumbs up") per post | Read [15] |
| itch.io page | 5 comments (3 by players), one rating (5 out of 5) | Read through a fetch tool [28] |
| Quotes on the official site | 3, from Reddit, chosen by the developer | Read [17] |
| Official Bluesky account | 55 posts and replies; main posts drew 6 to 18 likes | Read [31] |
| YouTube | View and like counts read. The four playlist videos carry 121, 15, 16 and 12 comments | Comment text blocked by YouTube's sign-in check; not retried [32][33][34][35][51] |
| Reddit | Unknown | Blocked (the site answered HTTP 403, "access refused"); not read |
| Discord | Unknown | Not read (needs an account) |
| Press previews, Steam curators, other YouTubers | None found | About a dozen web searches returned only store pages and the developer's own channels; the store page shows no curator section [2]. One forum poster says a YouTube video led them to the demo, but I could not identify it [29] |

Treat every theme below as a handful of voices, not a measured result.

### Themes of praise

- **Absorption and nostalgia.** Players compare the feeling with Caesar and Pharaoh; one wrote of "that wonderful feeling of being completely absorbed in a game" (a demo player on Reddit, quoted on the official site) [17][29].
- **The flood.** Named as the stand-out mechanic in two of the three featured quotes, and the developer reports hearing "some great things" about it [17][11].
- **Self-reliant, lively households.** Players like watching families fetch water and rebuild their own homes [17].
- **The setting.** Several say the Indus world is fresh or was missing from the genre; one player who identifies as Indian had been waiting for such a game [29].
- **Look and atmosphere.** Positive remarks on the art and "feel" on Steam and Bluesky [29][31].
- **Responsiveness.** A player whose complaint led to a rule change two days later remarked on the speed [29][13].

### Themes of criticism

| Theme | What players said | Developer's response |
|---|---|---|
| Rules that feel arbitrary | A house two tiles too far from the river got no water while its neighbour did; called "too gamey" | Changed: homes up to 12 tiles away are served, paid for in a worker's time [29][13] |
| Labour balance | Houses give few workers while buildings need many; mission 3 "quite frustrating"; wish for finer control | Work priorities added two days later [29][13] |
| Opaque numbers | Unclear how much each building produces | Placement cards now show cost and workers; I found no note on per-building output [29][14] |
| Flood frustration | Floods "far too frequent and destructive" for one player; others could not see how water got past walls | Path tracing, gap markers, slower game speed, gentler Nausharo schedule, custom flood difficulty [11][13][14][29] |
| Interface clutter | A water panel covered the right of the screen and would not close; too many notifications; an unexplained map marker | Fixes promised; the marker was a bug [29] |
| Missing camera rotation | One player called map rotation "a must" | A general promise to look at each point; nothing specific on rotation [29] |
| Slow systems | Taming oxen takes too long | No specific reply. The update of 20 December 2026 had already sped up straw collection and added a progress read-out [29][14] |
| Look | One player expected a warmer, more colourful palette and found animal movement clumsy | No specific reply. Greenery and weather were reworked earlier in December [29][31] |
| Labelling | "Isometric" is inaccurate; the game feels closer to Children of the Nile than to Impressions titles | Developer agreed: "strictly speaking it's dimetric (3:2 tiles), not true isometric" [29] |
| Historical logic | Why no wells? Why brick houses before pottery? | A long explanatory post on wells; a forum answer on pottery (see section 8) [10][29] |
| Performance | Slow on a laptop without a graphics card | Quality setting added within two days of launch [8] |
| Onboarding | Developer: "I still have some new players who seem to struggle with the game mechanics." | Tutorial rebuilt; a tutorial mission (Amri) added [9][14][31] |
| Stability (itch.io build) | A crash lost a player's progress; a house upgrade needed bricks that the level could not make | Autosave and error logging added; the developer called the missing upgrade information a design flaw [28] |
| Requests | Sandbox maps, a reading list, bigger maps, German and Polish, wall-building as a work priority | Sandbox confirmed; reading list published; translations unscheduled [29][30][27] |

Isometric and dimetric are both ways of drawing a tilted, top-down view; in a true isometric view all three axes share one scale, in a dimetric view only two do.

### YouTube audience figures (official channel) [32]

| Video | Published | Views | Likes |
|---|---|---|---|
| Announcement trailer | 4 November 2026 | 1,559 | 69 |
| Mission 1 Mehrgarh, full playthrough (first video in the playlist) | 24 November 2026 | 52,020 | 490 |
| Mission 2 Sheri Khan Tarakai, full playthrough | 26 November 2026 | 1,764 | 30 |
| Mission 3 Nausharo, full playthrough | 30 November 2026 | 2,677 | 34 |
| Mission 1, new playthrough | 4 December 2026 | 5,300 | 63 |
| Trailer #2 | 4 December 2026 | 73,262 | 1,390 |
| How Mehrgarh became a game level | 8 December 2026 | 2,305 | 57 |
| Early Access release date trailer | 16 December 2026 | 36,686 | 668 |

Two things stand out. First, interest falls sharply after the first playthrough: missions 2 and 3 drew about 3% and 5% of its views. Second, video reach is far larger than measurable engagement on Steam: fewer than 220 group members, single-digit demo players at any moment (a third-party tracker records a peak of 9 since it began sampling; unverified), and announcements with 1 to 6 upvotes [36][37][38][15]. I cannot tell where the video views came from. Wishlist numbers (a wishlist is Steam's "tell me when it is out" list) are not public.

The table leaves out two short clips from early November 2026 (302 and 200 views). The channel's ten videos total about 176,000 views [32].

## 5. Screenshot-based UI and art analysis

I downloaded and viewed all eight store screenshots (1920 × 1080 pixels) plus ten images from Steam posts and the official site [50]. A HUD (heads-up display) is the layer of counters and buttons drawn over the map.

### The eight store screenshots

| # | Scene | What it shows |
|---|---|---|
| 1 | Kalibangan, rainy season, population 632 | A mature town: walled quarters, dense courtyard housing, a craft quarter with smoking kilns, grey fallow fields, a white citadel platform. Full HUD: 11 resource counters plus a "+5" overflow, 12 tools |
| 2 | Mehrgarh, cool season, population 151 | A line of flat-roofed mud houses along a turquoise river, wheat plots on the bank, a small boat, a ribboned gathering tree. Minimal HUD: 2 resource counters, 6 tools |
| 3 | Balakot, population 330 | Shell-bangle workshops with grinding stones and white shell, open pottery kilns, a peacock. 14 resource counters |
| 4 | Balakot shore | Fish-drying racks, two rowing boats, a long mud-brick wall, a pale tidal flat |
| 5 | Kalibangan civic compound | Plastered two-storey buildings with blue awnings and potted trees inside a walled yard, and a large round thatched building |
| 6 | Sheri Khan Tarakai during a flood, population 102 | Grey-brown floodwater pressing on a zig-zag wall with wooden gates; rain streaks; wave-shaped markers over wet huts; a red alert marker. 6 resource counters, 7 tools |
| 7 | "Civic management" panel, Grain accounts tab | Stacked yearly bars for grain in and out, with a ledger: Grown, Trade sales, Grain eaten, Trade purchases, Construction, Animals and theft, Net |
| 8 | Kalibangan citadel, population 500 | A white stepped platform with corner bastions, a row of fire altars, ramps; brick kilns and wells outside |

### HUD layout

- **Top left.** A round landscape medallion whose sky changes with the weather, the settlement name, and counters for population and for the three worker states. Under it sit a text label for the season ("Cool season", "Rainy season") and a row of coloured pennants. The pennants grow from 2 (population 102) to 7 (population 632), so they probably mark milestones or ages; the store page does not explain them (my reading).
- **Top right.** Icon-and-number resource counters with no text labels, then icons that look like a map, a network diagram, a report sheet, an alert bell with a red count badge, a speech bubble (the feedback button [2]) and a settings gear. In the mission 2 video the developer adds a resource to this bar by hand, so the player can choose what it shows [51].
- **Bottom left.** Play or pause, three speeds and fast-forward, above a parchment-coloured minimap (a small overview map) with three toggles.
- **Bottom centre.** An icon-only build toolbar. It grows with the mission: 6 tools at Mehrgarh, 7 at Sheri Khan Tarakai, 10 at Balakot, 12 at Kalibangan.
- **Bottom right.** Text-labelled tabs: Inspect, Upgrade and Overlays, plus Civic in the Balakot and Kalibangan shots. An overlay is a map view that colours the town by one variable, such as water access.

### Information design

What works:

- **Progressive disclosure.** Counters, tools and tabs appear only when a mission introduces them, so the first mission looks simple.
- **Labour is always visible.** The employed, busy and free split matches the game's main constraint.
- **The Grain accounts ledger.** It explains a deficit in plain words (net −1,092 in the example: 1,057 in, 2,149 out) and offers "Stacked" and "Last 6 years" views. It is unlocked in-fiction by a civic building [23].
- **Markers and tracing on the map.** Flooded houses, paused sites and alerts carry small badges, and the flood report draws curved arrows from the wall gap to each house the water reached [11].
- **Colour as a signal.** The river is turquoise in normal seasons and grey-brown in flood, which reads at a glance.

What does not:

- **Icon-only counters.** Up to 14 small icons, several of them similar terracotta shapes (pots, jars, bowls), with meaning available only on hover.
- **Small type and thin outlines** at 1080p. Nothing here would be legible or tappable on a phone without redesign.
- **All four corners and the bottom centre are occupied.** Players already report panels covering the map edge on a desktop monitor [29].
- **Low-contrast badges.** Brown markers sit on brown roofs and ochre ground.
- **Buildings look alike.** Most are beige boxes told apart by small props, a cost of the faithful mud-brick palette.
- **Unexplained elements.** The pennants, and year numbers such as 355 to 360 with no era label.
- **Mouse and keyboard assumptions.** Hover cards, F8, Ctrl+Z, Shift for straight roads, R to rotate and edge scrolling [9][12][13][33][51].

### Art direction

- **Style.** 2D sprites (flat images) with a realistic, softly lit look on a 3:2 dimetric grid [29]. The developer chose realism because it was easier to keep consistent, citing Age of Empires and Corsair Cove as references [22].
- **Palette.** Sand, ochre and olive, with white plaster, indigo-blue cloth and turquoise water as accents. Steam users tag it "Colorful" and "Atmospheric" [2]; one player found it less warm than expected [29].
- **Signature shapes.** Courtyard houses with roof stairs, zig-zag mud-brick walls with gates, the white citadel platform, kilns with smoke, acacia-like trees.
- **Life.** Many small walking figures, loose goats, cattle, peacocks and ducks; vegetation that greens and dries with the seasons; rain and cloud shadows [6][31].
- **Provenance.** Some assets were made with AI help and are being replaced; menu backgrounds, website landscapes and a regional map were AI-generated [22][2].

### How the interface changed

The first public screenshot (about September 2026) had a brown top bar with a sun dial, speed buttons at the top and seven square buttons at the bottom [19]. By 19 October 2026 the HUD was dark grey with the minimap at bottom left [24]. The current store screenshots use a dark teal HUD with cream outlines [50]. Three interface generations in about three months shows fast iteration, and also that the interface is not settled.

## 6. Business model and platforms

| Item | Detail | Source |
|---|---|---|
| Model | One-off paid purchase on Steam, with a free demo. No in-app purchases, downloadable content or subscription announced | [1][2] |
| Price | US$19.99 in Early Access; US$29.99 at full release | [2] |
| Distribution | Steam only. The itch.io page hosts an earlier free playtest build and points to Steam | [18][28] |
| Platforms | Windows and macOS. No Linux build | [1][18] |
| Mobile and console | Not planned as far as I can find. The press kit lists only Windows and macOS, and the developer described the game as a Steam download for PC and Mac. A third-party mobile storefront lists it as PC only (unverified) | [18][31][39] |
| Languages | English only | [1][30] |
| Data collection | Opt-in anonymous usage reports, asked at first start; an in-game feedback form that sends a note with the town's state | [9][29] |
| AI disclosure on Steam | "Some things in the game were created with AI with human review, editing, and quality control", with replacement under way | [2] |
| Other AI use | The developer says AI assisted with code and some assets. In October 2026 he wrote that music and audio were sourced from elsewhere and that he does not generate them with AI; in December 2026 he found that the title track had been made largely with AI and said he would replace it | [22][31] |

For comparison, full (non-sale) US prices on Steam on 23 December 2026 were US$19.99 for Nebuchadnezzar, US$22.99 for Pharaoh: A New Era, and US$9.99 each for Children of the Nile: Enhanced Edition and Pharaoh + Cleopatra [42]. Harappa asks Nebuchadnezzar's full price for five missions and plans to finish above both modern rivals.

A separate, unrelated itch.io project called "Indus Valley" (16 levels, playable in desktop and mobile browsers, labelled AI-assisted) covers the same civilisation [40]. It is probably one of the similarly named games behind the rename (my inference).

## 7. Positioning against other historical city-builders

**In its own words.** Harappa is "a classic city-builder in the spirit of Pharaoh and Caesar III" [7]. The developer grew up on Caesar III, Pharaoh and Zeus [19], and one playthrough video is tagged "Pharaoh" and "Caesar III" [34]. He presents the move from walkers to fetchers as the main departure from those games [20].

**In players' words.** One forum poster argued the game does not play like an Impressions title at all, because those games are about steering walkers, and that splitting each home into workers and family is closer to Children of the Nile. The developer accepted the point, placed Children of the Nile in "the same family", and said he had never played it [29].

**In the press.** No preview or review found.

| Game | Released | Setting | How services reach homes | Money | Conflict | Notes | Sources |
|---|---|---|---|---|---|---|---|
| Caesar III | 30 September 1998 | Rome | Wikipedia: "inhabitants that provide services to buildings by walking past them" | Not checked | Enemy invasions on "military" assignments | Impressions Games; introduced the walker | [44] |
| Pharaoh | 2 November 1999 (North America) | Egypt | Walkers (mentioned for fire and police) | Coin: exports earn money and the palace holds the treasury | Land and naval combat | Housing improves as needs are met; floodplain farms; monuments need labour, materials and time; five gods | [43] |
| Children of the Nile | 9 November 2004 (North America) | Egypt | Each inhabitant belongs to a household with wants and needs | No coin treasury; bread serves as currency | Warfare is advertised | By Tilted Mill Entertainment; Metacritic (a site that averages critics' scores) shows 75 on Steam | [45][42] |
| Nebuchadnezzar | 17 February 2021 | Mesopotamia | Not checked | Not checked | None | Monument editor; more than a dozen missions; Metacritic 73 | [46][42] |
| Pharaoh: A New Era | 15 February 2023 | Egypt | As Pharaoh, with new labour options | Not checked | As Pharaoh | Remake with 50+ missions and a sandbox mode | [42][43] |
| Harappa | Early Access 12 January 2027 (planned) | Indus Valley | Fetchers | Grain is both food and currency | None; animals and thieves are scared off | 5 missions at launch, about 18 planned | [1][2][20][23] |

Two points follow. Harappa's headline ideas have precedents: food as currency and household-level simulation were in Children of the Nile in 2004 [45][42]. The developer says he has never played that game, and wrote that he was not sure whether other games had used food as currency [29][23]. And Nebuchadnezzar shows the risk of a faithful but narrow design: at its launch in February 2021 Rock Paper Shotgun wrote "There are temples, but there's no religion. There's no entertainment. No war. No disease. No taxes, even." (as quoted by Wikipedia) [46]. That game's store text now mentions deities, so it has changed since [42]. Harappa also has no combat, and its store page advertises no religion, entertainment, health or tax systems [1].

## 8. Critical assessment

### Where the design looks strong

1. **The river does real work.** The flood is at once the food supply, the main threat and the reason for walls, mounds and platforms, and it varies from year to year [5][21]. Even crop choice follows it: wheat for fresh silt, barley for poorer ground [51]. It is the feature players single out [17].
2. **Technology changes the map, not just the numbers.** Water jars widen where homes can stand; wells shorten trips; ox ploughs halve farm labour [10][34]. Each unlock alters how the player plans.
3. **Less busywork.** Families fetch goods and repair or rebuild their homes unprompted, so the player plans instead of nursing each house [21].
4. **One resource with two uses.** Grain as food and money creates a real choice between building and eating [23].
5. **History shown, not just claimed.** Mission briefings separate what was found from what was invented; a source list of 13 works is public; the store writes "Great Granary" in quotation marks, which fits the scholarly doubt about that label (Wikipedia quotes the archaeologist J. M. Kenoyer preferring "a 'Great Hall' of uncertain function") [1][26][27][47].
6. **Feedback turned into tools.** Flood path tracing, "why no water" messages and placement cards each answer a specific confusion [11][13][14].
7. **Honest handling of weak points.** The developer discloses AI use, concedes the projection label, and replaces questionable music instead of defending it [22][29][31].

### Where it looks risky or derivative

1. **Scope against capacity.** One spare-time developer promises about 18 missions, seven house tiers, more than 15 kinds of food building, more than 20 workshops, a designable citadel, great works at five sites, outposts and sea trade [1][22]. Five missions are ready [2]. Finishing the other 13 in six to twelve months means one to two new missions a month on top of balancing, fixes and art replacement.
2. **The store page sells the finished game.** Drains, the dockyard, Shortugai and two-storey houses are listed with no mark showing what is playable on 12 January 2027 [1]. The Early Access text on the same page is candid that five missions are ready, but the feature list itself does not say which features those missions contain [2].
3. **Onboarding is the standing problem.** Five of the six demo updates since launch added tutorials or explanations, and the developer says new players still struggle [9][11][12][13][14][31].
4. **Interface built for a desk.** Icon-only counters, hover cards, keyboard shortcuts and crowded screen edges (section 5). No support is stated for controllers, the Steam Deck (Valve's handheld) or mobile [2].
5. **Balance is still moving.** Labour control, flood timing and water range all changed within five weeks [13][14][29]. Good for players, but it shows the core numbers are not settled. The economy can also spiral: one burnt pottery emptied the developer's own town, because homes lost the water jars they depended on [31].
6. **Thin proof of demand.** No reviews, no press, single-digit demo players at a time, against tens of thousands of video views [2][37][38][32].
7. **Price.** US$19.99 for five missions, rising to US$29.99, above the full prices of Nebuchadnezzar and Pharaoh: A New Era [2][42].
8. **English only**, in a text-heavy history game, with translation requests arriving within three weeks [30].
9. **AI content and asset origin.** The disclosure is honest, but mixed-origin art and a title track that turned out to be AI-made are a reputational and consistency risk until replaced [2][22][31].
10. **Processing load.** Per-household route planning needed an early optimisation pass, and the stated minimum graphics card (GTX 960 class) is demanding for a 2D game [20][8][1].
11. **History-first marketing invites checking.** The developer told a forum that the first two missions predate pottery in their regions, and dated the second to 2500 BC [29]. His own mission 2 video dates that site, Sheri Khan Tarakai, to around 3500 BC and has its houses asking for pots [51]. Wikipedia describes pottery fired on site there, with occupation from the late fifth to the early third millennium BC [48]. So the forum answer looks like a slip, and the game is closer to the record than its author's defence of it (my inference; I did not check the excavation report). The point for us is that passing explanations get checked as hard as the game. The teaching order itself is defensible: the wells post says "It isn't a timeline of when humanity invented them." [10]. The developer also notes that his history chapters "haven't been reviewed by a specialist yet" [27].
12. **Derivative frame.** The housing ladder, mission ladder, overlays, staged monuments and floodplain farming are the Pharaoh formula [43], and the pitch leans on those names [7]. That is normal for the genre, but at least one player found the label misleading [29].
13. **Small polish slips.** The store text says "where the evidence is mission" for "missing", and mission numbers differ between the trailer, posts and Early Access text [1][2].

### What is unknown

- Wishlist count, sales expectations and any funding.
- How drains, the Citadel designer, great works, outposts and sea trade actually play; none appears in the demo material I read.
- Which house tiers, crops and workshops are in the five launch missions, and the order of the remaining 13.
- Performance in a large late-game city on minimum hardware.
- Whether saves will survive balance changes during Early Access (only demo-to-launch carry-over is promised [2]).
- Accessibility options (text size, colour-blind modes), modding (player-made changes) and a map editor: not mentioned anywhere I read.
- What YouTube and Reddit commenters said (blocked), and anything said on Discord.
- Whether any expert has reviewed the historical content.

## 9. What an original Nile game should learn from it

The brief is an Android game, built and published in the open on GitHub. I assume it will also be free, playable offline and without ads or tracking; that is my assumption, not a decision I was given. Those constraints differ from Harappa's, so the lessons are about method. Egyptian specifics must come from the project's own history research, not from this note.

| # | Lesson | Evidence from Harappa | What to do in Civilization of the Nile |
|---|---|---|---|
| 1 | Make the river the main character | The flood is the most praised and the most patched system [17][5][11][13][14] | Build the year around the inundation: a gain and a risk in one event, different each year, with a forecast before and a report after |
| 2 | Explain every failure on the map | Path tracing, gap markers and "why no water" messages were all added after players got stuck [11][13][14] | From the first build, every unmet need names its cause and offers a "show me" jump |
| 3 | Use soft costs, not hard cut-offs | The "two tiles too far" water rule drew the angriest post and was replaced by a time cost [29][13] | Distance should cost time or yield. Never let one tile decide between served and unserved |
| 4 | Let households look after themselves, within a budget | Fetchers are liked [17] but needed an optimisation pass and a resolution setting [20][8] | On phones, work out needs in aggregate and animate a capped number of walkers; test on a low-end Android phone early |
| 5 | Teach first | The tutorial was rebuilt three days after launch and extended again on 30 November, 14 December and 20 December 2026 [9][12][13][14] | Ship a guided, skippable first level that marks where to build, one new building at a time; add difficulty levels, undo, and pause while reading |
| 6 | Guard a dual-use resource and fragile chains | Grain as food and money can leave a town hungry before harvest, and the full ledger arrives late [23]; one workshop fire emptied the developer's own town [31] | If grain doubles as currency, show a food-versus-spending forecast from the first minute, keep a protected reserve, and give key goods a buffer stock |
| 7 | Show and steer labour early | Labour shortage was the main balance complaint; priorities came in week four [29][13] | Show employed, busy and free workers from the start, with one simple priority control |
| 8 | Design for touch from zero | Hover cards, shortcut keys, edge scrolling, tiny unlabelled icons; panels cover the map even on a monitor [29][50] | One dismissible bottom sheet, labelled counters, large touch targets, pinch and drag camera, explicit confirm and cancel, nothing that needs hover |
| 9 | Keep scope honest | The store lists the full campaign while five missions exist; history pages are mostly "Coming soon"; mission numbers drifted [1][2][26][27] | Describe only what is in the build; keep the list of changes and the roadmap in the project's GitHub repository (its public online folder); finish a small campaign before promising a large one |
| 10 | Show the historical working | Briefings split found from invented; public source list; but one forum answer contradicted the game's own mission notes [1][27][29][51] | Give each level a short history card with sources, mark conjecture, state in writing where teaching order departs from chronology, and invite corrections through GitHub issues |
| 11 | Track where every asset came from | AI disclosure; a title track that has to be replaced [2][22][31] | Keep a licence file naming author, source and licence for every asset from the first saved change. For a public repository this is a requirement |
| 12 | Be ready for translation | German and Polish were requested within three weeks; a player suggested a plain text table [30] | Keep all text in external files from day one so volunteers can translate |
| 13 | Label the game accurately | "Isometric" and "Impressions-style" were both challenged [29] | Describe what the game does in plain words; credit influences without claiming to be them |
| 14 | Plan late-game variety without combat | Harappa relies on floods, fire, wildlife and thieves [1]; Nebuchadnezzar was criticised for thin systems [46] | Decide early which distinct pressures carry the middle and late game, drawn from the Nile setting |
| 15 | Collect feedback without tracking | In-game feedback with a town snapshot; opt-in usage reports [9][29] | No telemetry (automatic usage data). Offer a "copy report" or "export save" button that players can attach to a GitHub issue |
| 16 | Protect progress | A crash lost a tester's town; autosave followed [28] | Autosave from the first build, with a versioned save format |
| 17 | Set small, concrete goals | Mission goals are 12 houses at Mehrgarh and 14 supplied homes at Sheri Khan Tarakai and at Nausharo [9][34][51]. The developer's playthroughs run about 13 and 17 minutes for mission 1, 30 for mission 2 and 36 for mission 3 [33][34][35][51] | Size early levels for sessions of about 10 to 20 minutes, with one clear target each |

Two further notes. Harappa's engine, Godot, is released under the MIT licence (which lets anyone use and change it free of charge) and can export to Android [49], so a 2D game of this kind is technically feasible on our target; the hard part is the interface, not the engine. This is an observation, not an engine recommendation. And for originality we should not reuse Harappa's text, art, names, HUD layout or its particular presentations (the fetcher label, family requests, the gathering tree, flood-gap arrows). The useful material is the reasoning behind them.

## 10. Method and limits

- Steam store data, news, discussions and the official website were read directly on 23 December 2026. The store data were fully readable.
- Steam's user-review data endpoint redirected to the store home page for every app tried; the store page itself confirms there are no reviews yet [2][16].
- The single permitted attempt to download YouTube comments failed with YouTube's "sign in to confirm you're not a bot" check and was not retried. View and like counts come from the channel's public feed; comment counts come from video metadata captured earlier the same day for this project [32][33][34][35][51].
- Reddit refused access (HTTP 403) and is also closed to the search tool. The original Reddit post is known only through the developer's own quotation of it [19].
- The Wikipedia articles on Pharaoh, Caesar III and Nebuchadnezzar were checked against their source text. The articles on Children of the Nile, Mohenjo-daro and Sheri Khan Tarakai, the itch.io pages, SteamRaw, TapTap and the Godot pages were read through a fetch tool that summarises pages, so wording taken from them is second-hand. Wikipedia turned away further direct requests as too frequent, and itch.io refused a direct download.
- One history site (harappa.com) refused the fetch tool, so the point about the "Great Granary" rests on Wikipedia [47].
- Developer commentary comes from auto-generated captions of the four playlist videos, which contain recognition errors [33][34][35][51].
- SteamRaw and TapTap are third-party sites; their figures are unverified [38][39].
- The demo was not played. All statements about how the game plays rest on the developer's text and videos and on player posts.

## Sources

1. Steam Store API, app details for Harappa (app 5491530): description, requirements, screenshots, trailers. https://store.steampowered.com/api/appdetails?appids=5491530&l=en
2. Steam store page, "Harappa": Early Access questions and answers, AI content disclosure, user tags, languages, review status. https://store.steampowered.com/app/5491530/Harappa/
3. Steam Store API, app details for Harappa Demo (app 5540750). https://store.steampowered.com/api/appdetails?appids=5540750&l=en
4. Steam Web API, news feed for app 5491530 (ten announcements, 30 October to 20 December 2026). https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=5491530&count=30&maxlength=0
5. Guild Games, "Reworking the flood system", Steam announcement, 30 October 2026. https://store.steampowered.com/news/app/5491530/view/688646863473084449 (also https://www.harappagame.com/devlog/reworking-the-flood-system.html)
6. Guild Games, "Goats, rhinos, and a lion: the animals of Harappa", Steam announcement, 4 November 2026. https://store.steampowered.com/news/app/5491530/view/688647501053428469
7. Guild Games, "The free Harappa demo is out now on Steam!", Steam announcement, 18 November 2026. https://store.steampowered.com/news/app/5491530/view/688648770285470753
8. Guild Games, "Demo update 0.3.8: Performance Improvements!", Steam announcement, 20 November 2026. https://store.steampowered.com/news/app/5491530/view/688648770285471580
9. Guild Games, "Demo 0.3.12: Improved Tutorial!", Steam announcement, 21 November 2026. https://store.steampowered.com/news/app/5491530/view/688648770285471803
10. Guild Games, "Where are the wells? Getting water in Harappa", Steam announcement, 23 November 2026 (UTC). https://store.steampowered.com/news/app/5491530/view/688648770285471911 (also "From the river to wells", 22 November 2026, https://www.harappagame.com/devlog/from-the-river-to-wells.html)
11. Guild Games, "Floods now show you how they got in", Steam announcement, 25 November 2026. https://store.steampowered.com/news/app/5491530/view/688649404028027449
12. Guild Games, "Now on Mac, with three difficulty levels and new tutorials", Steam announcement, 30 November 2026. https://store.steampowered.com/news/app/5491530/view/688649404028029510
13. Guild Games, "Demo update: choose where your workers go", Steam announcement, 14 December 2026. https://store.steampowered.com/news/app/5491530/view/680769372964259901
14. Guild Games, "Demo update: New Campaign Mission", Steam announcement, 20 December 2026. https://store.steampowered.com/news/app/5491530/view/761834895844574319
15. Steam partner-events listing for app 5491530: announcement subtitles with demo version ranges, upvote and comment counts. https://store.steampowered.com/events/ajaxgetpartnereventspageable/?clan_accountid=46645581&appid=5491530&offset=0&count=100&l=english
16. Steam review histogram endpoints (both empty). https://store.steampowered.com/appreviewhistogram/5491530?l=english and https://store.steampowered.com/appreviewhistogram/5540750?l=english
17. Harappa official website, home page. https://www.harappagame.com/
18. Harappa official website, press kit. https://www.harappagame.com/press.html
19. Harappa devlog, "It started with one screenshot", 12 October 2026. https://www.harappagame.com/devlog/the-first-screenshot.html
20. Harappa devlog, "Walkers to Fetchers", 13 October 2026. https://www.harappagame.com/devlog/walkers-to-fetchers.html
21. Harappa devlog, "Life with the flood", 14 October 2026. https://www.harappagame.com/devlog/life-with-the-flood.html
22. Harappa devlog, "Content Sources, Tools, and AI usage", 14 October 2026. https://www.harappagame.com/devlog/sources-tools-and-ai.html
23. Harappa devlog, "Grain's dual role in the game", 16 October 2026. https://www.harappagame.com/devlog/grains-dual-role.html
24. Harappa devlog, "Recent polish, and a look at Mehrgarh", 19 October 2026. https://www.harappagame.com/devlog/polish-and-mehrgarh.html
25. Harappa devlog, "A new demo, Steam, and a new name", 23 October 2026. https://www.harappagame.com/devlog/demo-steam-and-a-new-name.html
26. Harappa official website, "History in the game". https://www.harappagame.com/history-in-the-game.html
27. Harappa official website, "Everyday Life in the Indus World" (short book and source list). https://www.harappagame.com/history.html
28. itch.io, "Harappa - City Builder" (formerly Indus City Builder): page text, AI labels, rating and five comments. https://induscitybuilder.itch.io/harappa
29. Steam Community, Harappa discussions: index and pinned thread "Demo feedback" (opened 18 November 2026; 27 replies by 23 December 2026). https://steamcommunity.com/app/5491530/discussions/ and https://steamcommunity.com/app/5491530/discussions/0/572681079880729871/
30. Steam Community, thread "Languages? // Translations?" (opened 7 December 2026). https://steamcommunity.com/app/5491530/discussions/0/572682671197711790/
31. Harappa official Bluesky account, posts and replies from 29 October to 21 December 2026 (read through the public Bluesky API). https://bsky.app/profile/harappagame.bsky.social
32. YouTube, official "Harappa" channel: public video feed (titles, dates, views, likes) and the playlist "Harappa: Indus Valley City Builder Playthroughs". https://www.youtube.com/feeds/videos.xml?channel_id=UCO1pucjGhU_MVXnw5YiPmvg and https://youtube.com/playlist?list=PLFMo_OwAd1PM
33. YouTube, "Harappa: Indus Valley City Builder - Mission 1 Mehrgarh (Full Playthrough with Developer Commentary)", 24 November 2026: description, metadata and auto-generated captions. https://www.youtube.com/watch?v=Zl5M_VwMQTo
34. YouTube, "Harappa: Indus Valley City Builder – Mission 3, Nausharo (Full Playthrough with Developer Commentary)", 30 November 2026: description, tags, metadata and auto-generated captions. https://www.youtube.com/watch?v=oNZ_V4fnlLM
35. YouTube, "Building Mehrgarh, 7000 BC – Harappa: Indus Valley City Builder (Mission 1, New Playthrough)", 4 December 2026: description, metadata and auto-generated captions. https://www.youtube.com/watch?v=U56nFyIHVkw
36. Steam Community group data for app 5491530 (member count). https://steamcommunity.com/games/5491530/memberslistxml/?xml=1
37. Steam Web API, current player count for Harappa Demo (5 at about 17:00 UTC, 23 December 2026). https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=5540750
38. SteamRaw (third-party tracker), "Harappa Demo" and "Harappa": peak players, build history, tracking start. https://steamraw.com/app/5540750/harappa-demo and https://steamraw.com/app/5491530/harappa
39. TapTap (third-party storefront), "Harappa" listing, PC only. https://www.taptap.io/app/34225989
40. itch.io, "Indus Valley" (a separate project by a different creator). https://daxrax.itch.io/indus-valley
41. Steam store search by developer "Guild Games" (two results). https://store.steampowered.com/search/?developer=Guild%20Games
42. Steam Store API, app details for comparison games, US prices on 23 December 2026: Nebuchadnezzar (1157220), Pharaoh: A New Era (1351080), Children of the Nile: Enhanced Edition (17100), Pharaoh + Cleopatra (564530), Caesar 3 (517790). https://store.steampowered.com/api/appdetails?appids=1157220&l=en&cc=us (replace the number for each game)
43. Wikipedia, "Pharaoh (video game)". https://en.wikipedia.org/wiki/Pharaoh_(video_game)
44. Wikipedia, "Caesar III". https://en.wikipedia.org/wiki/Caesar_III
45. Wikipedia, "Immortal Cities: Children of the Nile". https://en.wikipedia.org/wiki/Children_of_the_Nile
46. Wikipedia, "Nebuchadnezzar (video game)", including quoted review lines from Rock Paper Shotgun. https://en.wikipedia.org/wiki/Nebuchadnezzar_(video_game)
47. Wikipedia, "Mohenjo-daro" (Wheeler's "Great Granary" and Kenoyer's doubt). https://en.wikipedia.org/wiki/Mohenjo-daro
48. Wikipedia, "Sheri Khan Tarakai". https://en.wikipedia.org/wiki/Sheri_Khan_Tarakai
49. Godot Engine, "Exporting for Android" (documentation) and licence page. https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html and https://godotengine.org/license/
50. The eight Harappa store screenshots (addresses listed in source 1) and images embedded in sources 5, 6, 11, 17, 19, 20, 24 and 26, viewed on 23 December 2026 and described in my own words.
51. YouTube, "Harappa: Indus Valley City Builder- Mission 2, Sheri Khan Tarakai (Full Playthrough with Developer )", 26 November 2026: description, metadata and auto-generated captions. https://www.youtube.com/watch?v=rpyVk4kQYbs
