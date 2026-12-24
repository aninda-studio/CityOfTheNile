# The Anno series

**Genre research note 02 for *Civilization of the Nile*.** Compiled 23 December 2026. It covers Anno 1602 (1998) to Anno 117: Pax Romana (2025) and its 2026 expansions, with most depth on Anno 1404, 2070, 1800 and 117.

Reading notes: numbers in square brackets point to the Sources list. "(unverified)" marks a detail that no source read for this note confirmed. Figures called "derived" are this note's own arithmetic on game values published in community calculators; they were not checked inside the games.

## Summary

- **What Anno is.** A German-made series of real-time city-building and trading games with eight main entries since 1998. The newest, Anno 117: Pax Romana, came out on 13 November 2025; its third expansion, set on the Roman-era Nile, followed on 5 November 2026 [1][9][44].
- **The loop.** House people, meet their needs, upgrade them to a richer class, and find that the new class wants goods you cannot yet make. Each good needs a production chain; each chain needs land, labour or a crop your island lacks; so you expand and trade.
- **Why it works.** The next goal is always visible, early chains are short with whole-number ratios, needs arrive one at a time, and upgrades visibly transform the city.
- **Where it fails.** The games are poor at showing why something is short; late-game play becomes trade-route administration; paid add-ons pile up tiers and goods; tutorials are weak; combat has been the weakest part since 1998; controller and touch versions struggle with a dense interface.
- **Removing depth is not the cure.** Anno 2205 (2015) automated logistics and scored lowest. Anno 117's better answer is optional depth: players choose which needs to supply.
- **For a phone game played in 5–15 minute sessions** the evidence supports three tiers, chains of one to three buildings with ratios no harder than 2 : 1 : 2, one shared city store, built-in ratio and shortage read-outs, and no manual trade routes or compulsory combat (section 16).

## 1. The series at a glance

The first two games were made by Max Design in Austria; since Anno 1701 the series has been made in Mainz, Germany, by the studio now called Ubisoft Mainz (earlier Related Designs, then Blue Byte) [1][11]. Metacritic, quoted below, is a website that averages critics' review scores out of 100.

| Entry (first release) | Developer | Setting | Population tiers | Main additions or changes | Metacritic (PC) |
|---|---|---|---|---|---|
| Anno 1602 (1998) | Max Design | Colonial-era islands | 4 named in [2] | The template: islands, tiers, needs, trade. Combat was added late in development [13] | not found |
| Anno 1503 (2002) | Max Design | As above | 5 [3] | Climate zones and foreign cultures; promised multiplayer was cancelled [11] | not found |
| Anno 1701 (2006) | Related Designs | 18th century | 5, implied by [5]; names not verified | First 3D entry and first by the Mainz team [11]; secret agents sent from a lodge (spy, poisoner, demagogue), natural disasters [4] | 79 [4] |
| Anno 1404 (2009) | Related Designs, Blue Byte | Medieval Occident and Orient | 4 + 2 [5][48] | Two interdependent cultures, items, monuments built in stages, diplomacy [5][11][22] | 82 [5] |
| Anno 2070 (2011) | Related Designs, Blue Byte | Flooded near future | Three factions; tier names not verified | Ecological balance per island, energy, underwater sites [6] | 83 [6] |
| Anno 2205 (2015) | Blue Byte | Earth, Arctic, Moon | not verified | Separate maps ("sessions"); logistics abstracted; combat moved to side maps; no multiplayer [7][53] | 72 [7] |
| Anno 1800 (2019) | Ubisoft Blue Byte (Mainz) | 19th-century industrial age | 5 + 2 at launch; 14 with all add-ons [47] | Workforce per tier, influence, attractiveness, expeditions, blueprint mode; 12 expansions [8] | 81 [8] |
| Anno 117: Pax Romana (2025) | Ubisoft Mainz | Roman Empire | 4 in Latium; branching 3-step ladders in Albion and Aegyptus [49] | Choice of needs, attributes, diagonal building, land combat; PC and consoles on day one [9][34][39] | 84 [9] |

Commercial context: Anno 1602 had sold about 2.7 million copies by September 2004 [2]; Anno 1800 reached 3.5 million players by November 2023 [59]; Anno 117 reached 1.17 million players by 22 April 2026 [40][76], counting purchases and subscription players together [9][40].

The pattern matters for design: the three best-received entries (1404, 1800, 117) each added systems around an intact logistics core, while the one entry that removed logistics (2205) is the series' low point.

### The four focus games compared

| System | Anno 1404 | Anno 2070 | Anno 1800 | Anno 117 |
|---|---|---|---|---|
| Needs model | Fixed ladder; goods grouped into need types; Occident tiers need Orient goods [5][48] | Three playable factions (Ecos, Tycoons, Techs); details not verified [6] | Fixed ladder; basic and luxury needs; optional lifestyle needs added in 2022 [30][47] | Needs in categories with thresholds; the player picks which to supply [34] |
| Residents per house | 8 / 15 / 25 / 40; Orient 15 / 25 [48] | not verified | 10 / 20 / 30 / 40 / 50 [47] | Not fixed: each fulfilled need adds population or other attributes [35] |
| Labour | Not a per-tier pool (inferred: [18] calls the 1800 model a change for veterans) | not verified | Each tier is a separate workforce pool [18] | Per-tier pools kept, with much smaller numbers [49] |
| Land pressure | Up to four fertilities per island [5] | Ecobalance changes farm output; ore deposits run out [6][17] | Fertilities and permanent deposits; a second region from tier 3 [17][47] | About 30 fertility and deposit types; top tier reachable in one province [34][49] |
| Combat | Land armies via camps, plus ships [5][13] | Ships, aircraft, submarines; no land troops [6][13] | Ships only [8][36] | Land and sea; rivals and pirates can be switched off [36] |

## 2. The core loop: tiers, needs and upgrading

A *tier* is a social class of residents with its own type of house. A *need* is a good or service that a house consumes. Meeting needs fills the house and lets it be upgraded to the next tier, which houses more people, unlocks new buildings and brings new needs. The Anno 1800 team describes a game "where you have to provide the infrastructure and amenities for your citizens in order to advance" [18].

### 2.1 Anno 1800: a fixed ladder with drip-fed needs

Base-game values for the first region, from the data file of a community calculator [47]:

| Tier | Residents per full house | Basic needs (residents each one houses) | Luxury needs |
|---|---|---|---|
| Farmers | 10 | Market 5, fish 3, work clothes 2 | Schnapps, pub |
| Workers | 20 | The three above, plus sausages 3, bread 3, soap 2, school 2 | Schnapps, pub, church, beer |
| Artisans | 30 | Sausages 6, bread 6, soap 4, school 4, canned food 4, sewing machines 2, fur coats 2, university 2 | Church, beer, variety theatre, rum |
| Engineers | 40 | Canned food 12, sewing machines 6, fur coats 6, university 6, spectacles 4, coffee 2, electricity 2, light bulbs 2 | Variety theatre, rum, penny farthings, pocket watches, bank |
| Investors | 50 | Spectacles 16, coffee 8, electricity 8, light bulbs 8, champagne 2, cigars 2, chocolate 2, steam carriages 4 | Penny farthings, pocket watches, bank, members' club, jewellery, gramophones |

What the table shows:

1. **Needs are concrete.** Each basic need houses a fixed number of residents and the numbers add up to the house size, so a missing good shows directly as fewer residents.
2. **Needs are drip-fed.** Fish appears at 50 farmers, work clothes and schnapps at 100, the pub at 150; bread at 150 workers, soap at 300, beer at 500, the school at 750 [47]. The player solves one small problem at a time.
3. **Needs roll forward.** Artisans drop the market, fish and work clothes but keep sausages, bread and soap. Old chains stay useful, and no tier has more than eight basic needs in the base game.
4. **Luxury needs are the first optional layer.** They add no residents; in the data they add happiness (schnapps 8 points, pub 12 for farmers) [47].
5. **One building serves dozens of houses.** The calculator's consumption rates are per resident, not per house, as the per-residence rates in the community wiki show [47][74]. One fishery covers about 800 farmers, which is 80 full farmer houses; one framework knitter (work clothes) covers 65 farmer houses and one schnapps distillery 60; one bakery covers about 1,100 workers, which is 55 full worker houses. The wiki lists the same house counts [74]. A new need means "build one small chain", not "build twenty".
6. **Lifestyle needs came late.** Game Update 15 (20 September 2022) added a third category to every tier; these needs "provide additional income and population without increasing the consumption of the regular needs" [30].

### 2.2 Anno 1404: grouped needs and two cultures

- Six tiers: peasants, citizens, patricians and noblemen in the Occident; nomads and envoys in the Orient [5].
- Goods are grouped by type; fish, spices and bread all count towards "food" [5]. Later goods unlock at population thresholds: cider at 60 peasants; beer at 510 patricians, leather jerkins at 690, books at 940; for noblemen fur coats at 950, wine at 1,500, glasses at 2,200, candlesticks at 3,000 and brocade robes at 4,000 [48].
- The cultures depend on each other early: citizens, the second Occident tier, already need spices, an Orient crop [5][48].
- Only a set share of each tier's houses may advance ("ascension rights"), which forces a pyramid-shaped society [5]. The calculator data file carries a maximum upgrade share of 80% for citizens, 60% for patricians, 40% for noblemen and 70% for envoys [48]; how the game applies these shares was not checked (unverified).

### 2.3 Anno 117: choose which needs to meet

Anno 117 keeps tiers but changes the rule for upgrading. Needs sit in categories (food, fashion, public services, later household goods and more). Each need has a supply value and each category a threshold that is always lower than the sum of the values, so not every need must be met [34]. The rule: "Reach the required supply threshold in all categories and the residence is ready to be upgraded" [34].

Every need also grants *attributes*, which are per-house scores: population, income, happiness, health, fire safety, belief, knowledge and prestige [35][49]. The six standard needs of the first Latium tier, the Liberti [49]:

| Category | Need | Attribute points |
|---|---|---|
| Food | Sardines | +1 income, +1 population |
| Food | Porridge | +2 population |
| Public service | Market | +1 income, +1 population |
| Public service | Tavern | +1 happiness, +1 population |
| Fashion | Tunics | +2 income |
| Fashion | Pileus (felt cap) | +1 happiness, +1 income |

- Some needs carry drawbacks (beer: −1 knowledge) [49], and production buildings affect their neighbours; a bakery adds income but lowers fire safety nearby [35]. Placement becomes a small puzzle.
- Ladders branch. In Albion, first-tier Waders upgrade either the Roman way (Mercators, then Nobles) or the local way (Smiths, then Aldermen), with different chains and services [32][49].
- Supply per producer is on the same scale as in Anno 1800. One fishing hut covers about 56 Liberti houses and one porridge stand about 72 at the lowest consumption setting (derived, assuming the data set's rates are per residence; not checked in the game) [49]. Anno 1800's early producers cover 55–80 houses each (section 2.1).
- The stated aim was to "let players choose the level of complexity for the game themselves" [34].

### 2.4 Upgrading in place

In Anno 1800 every residence occupies 3 × 3 tiles, so houses upgrade where they stand and districts never need rebuilding [18]. The catch is deliberate: an upgraded house stops supplying its old class of workers, so the player must keep building lower-tier housing. In the developers' words, "lower tier workforce never becomes obsolete" [20].

## 3. Production chains, with worked ratios

A *production chain* is the row of buildings that turns a raw material into a finished good. *Cycle time* is how long a building takes to make one tonne. A chain is balanced when each step makes exactly what the next step uses: a mill that needs 30 seconds per tonne makes 2 t per minute, so it uses the grain of two farms that each make 1 t per minute and feeds two bakeries that each use 1 t per minute.

| Game | Good | Chain and cycle times | Balanced ratio | Comment |
|---|---|---|---|---|
| 1800 | Schnapps (tier 1) | Potato farm 30 s, distillery 30 s | 1 : 1 | First chain; nothing to calculate [47] |
| 1800 | Bread (tier 2) | Grain farm 60 s, flour mill 30 s, bakery 60 s | 2 : 1 : 2 | An early three-step chain; the fast middle step teaches ratios [47] |
| 1800 | Beer (tier 2 luxury) | Grain farm 60 s to malthouse 30 s; hop farm 90 s; both to brewery 60 s | 2 grain : 3 hop : 1 malthouse : 2 breweries | Two inputs and a 90 s farm give the first awkward ratio [47] |
| 1800 | Steel beams (building material) | Iron mine 15 s and charcoal kiln 30 s to furnace 30 s, then steelworks 45 s | 1 : 2 : 2 : 3 | Needs 870 workers: a labour wall rather than a land wall [47] |
| 1800 | Steam carriages (tier 5) | Chassis (wood and rubber) plus steam motors (steel and brass) to cab assembly line 60 s | About 11 building types in two regions | End-game depth; one assembly line needs 500 engineers [47] |
| 1404 | Leather jerkins | Pig farm 2 t/min; salt mine 4 to salt works 4 (burns coal); tannery 4 | 4 pig farms : 2 tanneries : 1 salt mine : 1 salt works : 1 charcoal burner | Salt is shared with the meat and fur-coat chains [48] |
| 1404 | Candlesticks | Apiaries and hemp to candlemaker; copper mine to smelter; both to redsmith | 12 apiaries : 6 hemp : 6 candlemakers : 3 mines : 3 smelters : 2 charcoal burners : 4 redsmiths | Whole-number balance needs 36 buildings (derived) [48] |
| 117 | Bread | Wheat farm 60 s, grain mill 20 s, bakery 60 s (also burns coal) | 3 : 1 : 3 | The first-tier chains (porridge, tunics) are 1 : 1 [49] |
| 117 | Togas (tier 3) | Flax farm 90 s to weaver 120 s; snailery 90 s to dye works 120 s; both to loom 60 s | 3 : 4 : 3 : 4 : 2 | [49] |
| 117, Aegyptus | Beer | Barley farm 60 s, malthouse 30 s, brewery 60 s | 2 : 1 : 2 | Mud bricks: mud drier, reed gatherer and mud stacker, all 30 s, 1 : 1 : 1 [49] |

Observations:

- **Depth rises on three axes:** number of steps (one to four), number of inputs (one to two or more) and distance (same island, other island, other region).
- **Cycle times do the teaching.** Almost all Anno 1800 cycle times are 15, 30, 45, 60, 90 or 120 seconds [47]. Multiples of 30 give clean ratios; the 45 and 90 second buildings create the awkward ones.
- **Anno 1404's ratios get ugly late.** Inputs such as 0.75 t of hemp per tonne of candles [48] mean late chains balance only at large multiples; that is where external calculators become necessary.
- **Shared intermediates** (salt in 1404, steel in 1800, coal as fuel in 117) make chains compete, which is interesting, but they also hide the cause of a shortage.
- **The first food is one building.** An early Anno 1800 build opened with a sausage chain; the team found "we had turned up the complexity a bit too early" and restored the one-building fishery [12].

## 4. Fertilities, deposits and the push to settle more islands

A *fertility* is an island's ability to grow one crop; a *deposit* is a mining site. No island has everything. The Anno 1800 team states the purpose plainly: you must "either settle on other islands or establish trading routes", because "the scarcity of some resources drives the economic aspect of the game" [17]. Deposits are placed randomly each game and, unlike in Anno 2070, never run out [17].

The pressure escalates by design. In Anno 1404 an island has up to four fertilities and the second Occident tier already needs an Orient crop [5][48]. In the Anno 1800 base game rum, coffee, cotton fabric and rubber come only from the second region [47], so from the third tier upwards every city depends on ocean shipping. The Land of Lions expansion later added Old World factories that make coffee, rum and cotton fabric from local inputs [47], which reads as an admission that cross-region shipping had become a chore. Anno 117 lets a player reach the top tier inside one province [34].

## 5. Logistics: warehouses, streets and trade routes

**Within an island (Anno 1800).** Goods are physical: porters carry them from one workshop to the next and carts take surplus to a warehouse. Routes follow streets, and "deliveries are prioritized by the necessary travel distance on streets" [14]. Paving a dirt road speeds carts and so extends a building's reach. Warehouses have loading bays; upgrades add bays, and carts queue visibly when a warehouse is overloaded. All warehouses on an island share one stock, so the player never moves goods between them [14]. The stated goal was "a complex logistics system while enhancing the visibility and readability" [14]. Whether public buildings such as markets also measure their coverage along streets was not confirmed (unverified).

**Between islands.** A *trade route* is a standing order for ships: stops, and what to load and unload at each. Anno 1800 offers full routes (several ships and stops, options such as waiting until full or dumping surplus, crossing between regions) and simpler *charter routes*, where a hired ship carries one good one way at a higher running cost [16]. Game Update 4 (30 July 2019) added a minimum-stock setting for goods at the trading post [28].

**The 2205 experiment.** Anno 2205 turned logistics into a number: in one critic's words it "became an abstracted stat handled by warehouses", and the game "feels like a AAA idle game" [53]. The Anno 1800 team wrote that in the previous game the location of goods hardly mattered, and brought physical transport back [14].

## 6. Workforce: Anno 1800 against earlier and later models

*Workforce* is the number of workers a tier supplies to staff buildings. Anno 1800 made it explicit: "every citizen tier has its own workforce type, which is required to run the specific production buildings of that tier" [18], which the devblog calls a change for series veterans. Consequences:

- Output falls in proportion to missing workers; working conditions can be adjusted, with strikes as a risk [20].
- Housing is always needed to create workers. Surplus can be shared between islands [19] through a commuter pier, which unlocks at the fourth tier and does not link the two main regions [60].
- The numbers are large: a potato farm needs 20 farmers, a steelworks 200 workers, a cab assembly line 500 engineers [47].

Anno 117 keeps per-tier pools but shrinks the numbers. Workforce is a share of population (0.5 per Liberti resident, falling to 0.1 for Patricians); a fishing hut needs 4 workers, a vintner 14 [49]. Soldiers also cost workforce [36]. Small numbers are far easier to read.

## 7. Influence and attractiveness (Anno 1800)

*Influence* is a global points budget, introduced as "a new global resource, which you can invest depending on your playstyle" [23]. It is spent on six areas (propaganda, trade, military, optimisation, culture, expansion) and refunded when the investment is reversed, so no choice is a permanent mistake [23]. In effect it is a soft cap on sprawl.

*Attractiveness* is a per-island beauty score. Culture, nature and festivity raise it; ugly buildings, pollution and unrest lower it; a high score brings paying visitors and rare specialists [21]. It gives beauty-building a mechanical reward and sets a pretty capital against dirty industry.

## 8. Sessions, regions and provinces

A *session* is a separate map that keeps running in parallel and is linked to the others only by ships. Anno 2205 introduced the idea [11]. Anno 1800 launched with two sessions and add-ons raised that to five (Old World, New World, Cape Trelawney, the Arctic, Enbesa) [47]. Anno 117 has two provinces, Latium and Albion [9], and a third, Aegyptus, as paid content [44]. Each session multiplies content, but also the number of places where something can go wrong unseen.

## 9. Items, specialists and expeditions

An *item* is a collectable bonus that is slotted into a building or ship. Items arrived in Anno 1404, grew in 2070, were absent from 2205 and returned in 1800, where slot buildings (trade union, town hall, harbour office) apply them to everything within a radius [22]. The team promised that all of them "will be solely acquired through gameplay" [22]. Anno 117 renames them specialists; its developers wrote that they had followed the discussion about "the sheer volume of different items" in Anno 1800 and decided to adjust the system "on some levels" [38]. The post gives no item counts. Sources differ on rarity: that post, written before release, describes four rarity levels [38], while the calculator data set tags its 227 item entries with six labels (common, rare, epic, legendary, mythic and unique) [49].

An *expedition* is a text adventure: a ship is equipped with rations and specialists and sent away, and events are resolved through choices. Morale acts as a health bar; at zero the ship, crew and cargo are lost [25]. Expeditions unlock at the third tier [25] and add story and rewards without new simulation systems.

## 10. AI rivals, diplomacy and combat

- **Rivals.** Anno 1800's computer opponents are meant to "behave like, and follow the same rules as, the player", with personalities that shape their cities [24]. Anno 2070's used simpler scripts [6] (not re-confirmed; see section 17); Anno 2205 removed expanding rivals from the map [7].
- **Diplomacy.** Reputation is moved by flattery, insults, gifts and quests; treaties are trade rights, alliance, peace and war [27]. Players can also buy shares in a rival's island and eventually take it over without fighting [61]. Anno 117 allows up to three rival governors and shows in tooltips why an offer is accepted or refused, for "more transparency than in the past" [37].
- **Combat.** The creative director of Anno 1800 wrote that "Anno 1602 was originally not even supposed to have any combat elements whatsoever" [13]. The studio's surveys of tens of thousands of players found that 45–55% prefer peaceful play, 35–45% are flexible and 5–15% want large-scale war [13]. Anno 1800 kept ships and dropped land units: Wikipedia lists naval warfare among its features [8], and the Anno 117 team writes that land combat "makes its return" in that game [36]. Anno 117 brings land armies back but frames this as "making war and combat very much a choice" [36].

## 11. Planning and information tools

- **Blueprint mode** means placing buildings as free outlines that are built later. In Anno 1800, "placing buildings in blueprint mode will not cost you any resources or money", and all blueprints can be built with one click once materials arrive [26]. Anno 117's Update 3.0 added *stamps*, saved and shareable layout templates [43].
- **Statistics screen.** Detailed production and consumption figures for all goods across all islands reached Anno 1800 only with Game Update 6 on 10 December 2019, almost eight months after release [8][29]. Anno 117 added storage and specialist tabs to its statistics in Update 3.0 [43].
- **Community calculators.** Players build their own tools to answer "how many of each building do I need?". The studio's community page lists seven web tools for Anno 117 (calculators, planners, encyclopaedias) plus phone companion apps, and needs calculators and a layout designer for Anno 1800 [46][50]. The data files of three such tools supplied the figures in this note [47][48][49].

So many external tools are praise and criticism at once: the systems reward planning, and the games do not show the sums.

## 12. The DLC model and complexity creep

DLC (downloadable content) means paid add-ons; a *season pass* sells a year of them in advance. Anno 1800 received four season passes with twelve gameplay expansions between 2019 and 2022 [8] and thirteen cosmetic packs by November 2023 [59]; Steam listed 35 add-on entries on 23 December 2026 [51]. One DLC guide remarks on "a surprising amount" of add-ons while praising individual expansions [58].

The cost is accumulation. With every add-on installed, the community data set lists 14 tiers, 5 sessions and 219 production-building entries (regional variants counted separately). A farmer has 14 need entries instead of 5, an investor 48 [47]. Nothing is removed, so each addition raises the reading load for everyone.

Anno 117 repeats the commercial model: three Year 1 expansions (30 April, 20 August and 5 November 2026), the last two arriving with free Updates 2.0 and 3.0, and a Year 2 pass with three more announced on 10 December 2026 [41][43][45]. Its design at least contains the growth, because new needs are alternatives inside a category rather than additions to a mandatory list [34].

## 13. Console, handheld and mobile versions

| Product | Platform, date | How the interface was adapted | Reception |
|---|---|---|---|
| Anno 1701: Dawn of Discovery | Nintendo DS, 2007 [10] | Touch-screen play; details not found | Metacritic 78 [10] |
| Anno: Create A New World | Wii and DS, 2009 [10] | Wii pointer as mouse; hold one button to pan; one button opens the build menu or copies the building under the cursor; round menu buttons clustered in one corner; help on demand; a seven-chapter story as tutorial [66] | Metacritic 81 for the Wii version [10]; "the Wii's pointer makes a good mouse replacement"; warfare judged the weakest part [66] |
| Anno Online | Browser, 2013 to 31 January 2018 [10] | Free-to-play browser game | Shut down [10] |
| Anno: Build an Empire | iOS 20 November 2014, Android 23 April 2015 per [64]; listed as 2015 in [1] | Free-to-play with timers and premium currency; always online; interface reused from the browser game [64][65] | 6.2/10 in one review: impractical on a phone, fiddly two-point road placement, fairly aggressive monetisation [65]. Listed as shut down; date not found [1] |
| Anno 1800 Console Edition | PlayStation 5, Xbox Series, 16 March 2023 [8] | Radial menus (rings of options chosen with a stick) replace lists; fewer entries per menu; text sized for sofa distance; trade-route setup split into steps; wider cursor; no mouse support [31] | Metacritic 83 and 78 [8]; praised for a "completely revamped control scheme" [62], criticised as clunky, with many separate radial menus [63] |
| Anno 117: Pax Romana | PC and consoles together, 2025 | Two complete interface flows, one per input type; radial build menu; mouse and keyboard supported on PlayStation 5 [39] | Console reviews: "busy UI that is hard to use with a gamepad" [69]; "console controls could be better" [68] |

Lessons from the adaptations:

1. **Lists do not survive a change of input.** The console team found early that "navigating lists would be slow and tiring" [31].
2. **Readability is the hard part.** They named reading the interface from sofa distance as one of their biggest challenges [31]. A phone has the same problem on a much smaller screen.
3. **Even a well-funded port stays clumsy for placement.** One reviewer wrote that "getting a single building placed in one's city with this system is unfortunately cumbersome" [63]. A senior programmer on Anno 117 named the root cause: "Anno is just a very UI heavy game" [39].
4. **The only true phone entry failed on interface and business model** [65], and it, Anno Online and a 2015 companion app have all been switched off [1][10].

## 14. Anno 117: Pax Romana at 23 December 2026

**Release and reception.** Released 13 November 2025 on PC, PlayStation 5 and Xbox Series X/S (Steam shows 12 November) [9][51]. Metacritic 84 (PC), 83 (PS5) and 81 (Xbox); on OpenCritic, 90% of critics recommend it [9]. One review called it "the most approachable Anno game in years" and "a marked return to simplicity", with a campaign of about 6 hours against about 15 for Anno 1800 and combat that is still basic [67]. Another found that "diagnosing problems is occasionally tricky" and could not trace a worker shortage [68].

**Players and sales.** Ubisoft called it the fastest-selling Anno game; its Steam peak was 50,484 simultaneous players [9][70]. Steam user reviews were "Mixed" at launch [70]. One cause was an AI-generated loading image, which Ubisoft called "a placeholder asset that unintentionally slipped through our review process" [71]; press summaries also mention bugs, a short campaign and co-op connection problems (not read in full). On 23 December 2026 the Steam store page (English-language view) showed 65% positive from 5,841 reviews overall and 73% from 249 in the last 30 days; Anno 1800 stood at 78% from 12,298 [51].

**Post-launch.** Year 1 brought Prophecies of Ash (30 April 2026, a volcanic island), The Hippodrome (20 August 2026) and Dawn of the Delta (5 November 2026) [41][44][76]. Free updates added a notes function, photo mode, stamps, more statistics and a "very high" consumption setting about 75% above normal [41][43]. A Year 2 pass ("Ascent to Power", three more expansions) was announced on 10 December 2026; the same post lists a built-in mod manager and mod browser among the features still to come [45].

**Dawn of the Delta: the neighbour to watch.** This expansion adds Aegyptus, a Roman-era Nile province, and overlaps directly with our theme.

- **Map.** A river delta of separate strips of land, which the developers still call "islands", divided by narrow river branches instead of open sea; ships are still needed to move goods between them [42][44]. Each buildable area has three zones: farmland (a fertile belt at the water's edge and the only place for a harbour), floodplain (the largest zone, beside the river) and arid land that needs irrigation [42][44].
- **Flood cycle.** Two seasons alternate: flood (Akhet) and harvest (Shemu) [44]. In the flood season, production buildings on the floodplain run at 25% output and health drops across the province; in the harvest season every production building on the floodplain yields one extra tonne per cycle [42][44]. Sources disagree on length: Ubisoft says each season lasts about two hours of game time [44], a German test reports a two-hour flood and a three-hour fertile phase [72], and one reviewer experienced about an hour depending on game speed [73]. The sources describe a regular cycle; none mentions floods of varying height.
- **Buffers and irrigation.** Granaries add storage and boost nearby farms, and overfilled ones attract rats; basins and canals, or water wheels with aqueducts, turn arid land into farmland [42].
- **Society.** First-tier Threshers upgrade either the Egyptian way (Potters, then Chanters) or the Graeco-Roman way (Scribes, then Gymnasiarchs) [42][49]. Thresher needs are dates and porridge, a market and a fire pit, bead collars and tunics; later chains include beer, mud bricks, linen kilts, glazed talismans coloured with Egyptian blue, oil lamps, papyrus, limestone and granite [49].
- **Monument.** Restoring the pyramids as a province-wide project in four stages; when rivals are in the game it becomes a race, and the governor who delivers a share first gets the stronger bonus [44][75].
- **Reception.** One reviewer called the flood "a smart addition to a game that, until now, has lacked a seasonal cycle" [73]; the German test rated it the best expansion so far while wishing for a fourth tier [72].

## 15. Critical assessment

### 15.1 Why "just one more chain" works

This is analysis, built on the evidence above.

1. **A ladder with a visible next rung.** Every house states what is missing, so the player always knows the next useful action.
2. **Each solution creates the next problem.** Upgrading raises demand, removes lower-tier workers and reveals new needs. The game writes its own to-do list.
3. **Small, closable tasks.** An early chain is two or three buildings with a whole-number ratio, and it serves dozens of houses (sections 2.1 and 3). Each task takes minutes and ends cleanly.
4. **Drip-feed.** Population thresholds release one need at a time, and the first food is a single building [12].
5. **The reward is visible.** Houses change shape, streets fill, and building animations show productive and idle states; the artists describe feedback as helping players understand "what is currently going on in their metropolis" [15].
6. **Scarcity gives geography meaning.** Missing fertilities turn the map into a puzzle [17].
7. **Low threat.** About half of players prefer peaceful play [13], and the loop works without an enemy.
8. **Layout is a second game.** Anno 117 kept the building grid when it added diagonal roads, to preserve what fans call "Anno-Tetris" [33].

### 15.2 Where it fails

| Failure | Evidence | Root cause |
|---|---|---|
| Unreadable shortages | Anno 1800 is "terrible at telling you when one of the plates starts to wobble" [55]; a 117 reviewer could not find the cause of a worker shortage [68] | Many interacting causes (goods, workers, street reach, ship delays), few diagnostics |
| Spreadsheet play | Statistics arrived eight months late [29]; players rely on external calculators [46]; GameSpot's review, whose headline is listed in [8] as "The Prettiest Spreadsheet" (page not opened), called the game "strangely cold" [57] | Ratios and consumption rates are not shown in the game |
| Late-game logistics tedium | "I genuinely wish the game would allow you to automate the trading or chartering system" [56]; later DLC lets players make New World goods at home [47] | Routes multiply with goods, islands and sessions |
| Complexity creep | 14 tiers, 5 sessions and 48 need entries for one tier with all add-ons [47]; the 117 team reworked items after player discussion of their sheer volume in 1800 [38] | Additive DLC; nothing is ever retired |
| Weak teaching | "Lackluster tutorial and so-so campaign"; a critic needed over ten hours to learn that buildings rotate [55]; "an annoying story mode" [54]; the console edition added a larger tutorial and an in-game encyclopaedia [62] | The campaign is a story wrapper, not a teaching sequence |
| Combat as the weak leg | Added late in 1602 [13]; "insipid RTS-lite elements" in 2205 [52]; weakest part on Wii [66]; still basic in 117 [67] | A second game competing with the first for attention |
| Over-correction | 2205 left "too little room for forward-planning" [52] and was criticised as over-simple [7] | Removing logistics removed the decisions |
| Platform lock-in | Anno 2070's online copy protection, which Wikipedia describes as always-online, drew criticism and was later relaxed or removed [6]; the mobile and browser games are gone [1][10] | Dependence on servers |
| Theme without reflection | "It's a game about colonialism, but it's unwilling to engage with what that historically entailed" [55] | Setting used as decoration |

### 15.3 What Anno teaches

| Topic | Lesson | Anno evidence |
|---|---|---|
| Pacing | Release one need at a time, tied to population, and make the first chains trivially balanced | Thresholds in [47][48]; the fish decision: "we also want this complexity to ramp up over time" [12] |
| Feedback | Show state in the world (animation, queues, emptier houses) before showing it in a panel | [14][15] |
| Readable shortages | Every warning needs a cause and a route to the fix; ratios and balances belong in the game | Critics in [55][68]; late statistics [29]; tooltips explaining rival decisions in 117 [37] |
| Optional depth | Put depth beside the main path, not on it: luxury and lifestyle needs, items, influence, and in 117 the choice of needs | [23][30][34] |
| Reversibility | Let players undo: refunded influence, free blueprints | [23][26] |

## 16. Design implications for Civilization of the Nile

Recommendations for an original, offline, free and open-source phone game with sessions of 5–15 minutes. They borrow structure, not content.

1. **Three tiers at launch; a fourth only as an end-game goal.** Anno's own province ladders in Albion and Aegyptus have three steps [49]. By one reviewer's estimate, Anno 1800's five-tier ladder comes with a campaign of about 15 hours, against about 6 for Anno 117 [67]. A critic's wish for a fourth tier in Aegyptus [72] argues for a later prestige tier, not a longer core ladder.
2. **Four to six needs per tier, in three categories, with a threshold.** Use the Anno 117 rule: meet a threshold per category, not every need [34]. On a phone this turns "you failed to supply X" into "choose two of three", and later goods can arrive as alternatives without lengthening the mandatory list.
3. **Cap chain depth and keep ratios whole.** Tier 1: one building, or two at 1 : 1. Tier 2: three steps, no harder than 2 : 1 : 2. Tier 3: at most one two-input chain per good and no chain over four buildings. Make every cycle time a multiple of one base tick so that no balanced chain needs more than three of any building. Anno's beer (2 : 3 : 1 : 2) is the upper limit of pleasant; Anno 1404's 36-building candlestick balance is what to avoid (section 3).
4. **Tune "houses per producer" deliberately.** It is the hidden number behind pacing: about 55–80 houses in Anno 1800 (600–1,100 residents) and about 56–72 houses in Anno 117 for early goods (derived) [47][49][74]. Phone maps are small, so one producer should serve a district of perhaps 10–30 houses; each new need is then one placement and one clear goal for a session.
5. **Start with a one-building food.** Follow the fish lesson [12]: fishing or gathering first; grain, flour and bread only once the player has succeeded.
6. **Put the calculator in the game.** Tapping a building should state its ratio in words ("this mill can serve two more bakeries"), and each good should show a plus or minus rate and the time until it runs out. Anno added statistics eight months late and left ratios to fan tools [29][46].
7. **Make shortages readable.** Keep one problems list, sorted by severity; each entry names the cause (no input, no workers, out of reach, store full) and jumps to the place. Mirror it in the world with idle animations and emptier houses [14][15][55][68].
8. **Use the Nile instead of islands.** Anno forces expansion with missing fertilities and separate sessions, which later becomes route administration [47][56]. One continuous valley with distinct land types (floodplain, desert edge, quarry and mine sites) gives the same "I must expand to get X" pull on a single scrolling map.
9. **No manual trade routes in the first version.** Use one shared city store, as Anno does per island [14], and automatic haulage along roads and river. If trade is added, use the charter model: one good, one direction, one tap [16].
10. **One simple labour model with small numbers.** Keep the idea that lower tiers never become obsolete [20], which suits a society of farmers, artisans and officials, but show labour as one bar per tier with building costs in single or low double digits, as in Anno 117 (2–14 per building) [49], not the 5–500 of the Anno 1800 base game [47].
11. **Keep optional depth optional.** Luxury-style needs, a few named specialists and monuments should add bonuses and never block an upgrade [30][34]. Avoid loot tables and long item lists; the Anno 117 team reworked items after players discussed their sheer volume in Anno 1800 [38].
12. **No compulsory combat.** Half of Anno's own audience prefers peace, and combat is the series' weakest part on every platform [13][66][67]. If threats are wanted, resolve them as events against a defence rating, with an option to switch them off [36].
13. **Design for the thumb from the first screen.** No long lists; radial or bottom-sheet menus with few entries; step-by-step dialogs for anything complex; text sized for a phone [31]. Build roads by dragging, not by placing two end points [65]. Provide free blueprint placement, undo and a move tool so that mistakes on a small screen cost nothing [26].
14. **Make the flood the core, and make it ours.** Dawn of the Delta already has a flood season that cuts floodplain output to 25%, a harvest bonus, granaries and irrigation [42][44]. Ours should differ in kind: a full year of three seasons within about one session rather than one to three hours; a forecast the player can read; floods of varying height (too low, good, too high) so that granaries and planning matter; and the flood present from the first minute. The setting also differs: pharaonic Egypt, not a Roman province, and one continuous map (point 8) where Dawn of the Delta still links separate strips of land by ship (section 14).
15. **Guard scope and independence.** Fix a small content budget (for example about 25 goods and 30 production buildings) and ship teaching, statistics and shortage tools before more content; Anno shows how additive growth raises the reading load [47]. Stay fully offline with no timers or premium currency: the one Anno phone game required a connection, was criticised for its monetisation and no longer runs [1][64][65]. Use no Anno names, icons, texts or balance values; the calculator projects note that these belong to Ubisoft [47][49]. Finally, treat the history honestly rather than as scenery, a gap one critic found in Anno 1800's handling of its own period [55].

## 17. Gaps and unverified points

- Tier names for Anno 1701, 2070 and 2205, and Anno 2070's house sizes, were not verified. Source [2] names four tiers for Anno 1602; a fifth (aristocrats) is confirmed only for Anno 1503 [3].
- Metacritic scores for Anno 1602 and 1503 were not found.
- How Anno 1404 applies its ascension-right shares (values from [48] in section 2.2), and whether public-service coverage in Anno 1800 follows streets, were not confirmed.
- "Houses per producer", the 36-building candlestick balance and all ratios are derived from community calculator data [47][48][49]; patches may have changed game values. The Anno 1800 house counts were cross-checked against the community wiki [74]; the Anno 117 counts were not cross-checked.
- Four details credited to [5] and [6] are not in the English editions of those articles, and the German editions could not be re-opened in the verification pass: Anno 1404's "up to four fertilities per island" (sections 1 and 4) and its counting of fish, spices and bread as one "food" need (section 2.2); Anno 2070's effect of ecobalance on farm output (section 1) and the "simpler scripts" of its rivals (section 10). Treat them as not re-confirmed.
- Control details of the Nintendo DS games and the shutdown date of Anno: Build an Empire were not found.
- Several review sites refused automated access (GameSpot, Destructoid, GameStar, Rock Paper Shotgun) and fan wikis were not read for the first draft; their views appear only where a readable source quotes them. The Anno 1800 community wiki was read only in the verification pass [74].
- Anno 117 sales and review figures are a snapshot of 23 December 2026.

## Sources

All web sources were read on 23 December 2026.

**Reference pages**

1. Wikipedia, "Anno (video game series)". https://en.wikipedia.org/wiki/Anno_(video_game_series)
2. Wikipedia, "Anno 1602". https://en.wikipedia.org/wiki/Anno_1602
3. Wikipedia, "Anno 1503". https://en.wikipedia.org/wiki/Anno_1503
4. Wikipedia, "Anno 1701". https://en.wikipedia.org/wiki/Anno_1701
5. Wikipedia, "Anno 1404", English and German editions. https://en.wikipedia.org/wiki/Anno_1404 and https://de.wikipedia.org/wiki/Anno_1404
6. Wikipedia, "Anno 2070", English and German editions. https://en.wikipedia.org/wiki/Anno_2070 and https://de.wikipedia.org/wiki/Anno_2070
7. Wikipedia, "Anno 2205". https://en.wikipedia.org/wiki/Anno_2205
8. Wikipedia, "Anno 1800". https://en.wikipedia.org/wiki/Anno_1800
9. Wikipedia, "Anno 117: Pax Romana" (version of 9 December 2026). https://en.wikipedia.org/wiki/Anno_117:_Pax_Romana
10. Wikipedia, "Anno Online", "Anno: Create A New World" and "Anno 1701: Dawn of Discovery". https://en.wikipedia.org/wiki/Anno_Online ; https://en.wikipedia.org/wiki/Anno:_Create_A_New_World ; https://en.wikipedia.org/wiki/Anno_1701:_Dawn_of_Discovery

**Developer and publisher sources** (Anno Union is the studio's official community site)

11. Anno Union, "A journey through the history of Anno", 1 September 2017. https://www.anno-union.com/a-journey-through-the-history-of-anno/
12. Anno Union, "DevBlog: So where is the fish?", 13 October 2017. https://www.anno-union.com/devblog-so-where-is-the-fish/
13. Anno Union, "DevBlog: The Art of War I", 16 November 2017. https://www.anno-union.com/devblog-the-art-of-war-i/
14. Anno Union, "DevBlog: Pushing carts", 13 December 2017. http://www.anno-union.com/?p=9737
15. Anno Union, "DevBlog: Visual Feedback", 18 January 2018. https://www.anno-union.com/devblog-visual-feedback/
16. Anno Union, "DevBlog: Your own trading empire", 1 February 2018. http://www.anno-union.com/devblog-your-own-trading-empire/
17. Anno Union, "DevBlog: Treasures of the soil", 16 February 2018. http://www.anno-union.com/?p=9773
18. Anno Union, "DevBlog: Residential Tiers", 22 February 2018. https://www.anno-union.com/en/devblog-residential-tiers/
19. Anno Union, "Union Update: Workforce and production isles?", 26 February 2018. https://www.anno-union.com/union-update-workforce-and-production-isles/
20. Anno Union, "DevBlog: Working Conditions", 21 March 2018. https://www.anno-union.com/en/devblog-working-conditions
21. Anno Union, "DevBlog: Beauty Building Part 1 – City Attractiveness", 19 April 2018. http://www.anno-union.com/?p=9826
22. Anno Union, "DevBlog: All about items", 26 April 2018. https://www.anno-union.com/devblog-all-about-items/
23. Anno Union, "DevBlog: Influence", 5 July 2018. http://www.anno-union.com/?p=9894
24. Anno Union, "DevBlog: Construction AI", 2 August 2018. http://www.anno-union.com/turing-tested-asimov-proofed/
25. Anno Union, "DevBlog: Let's go on an adventure", 21 September 2018. http://www.anno-union.com/im-going-on-an-adventure/
26. Anno Union, "DevBlog: This belongs in a museum!", 5 October 2018. http://www.anno-union.com/?p=9965
27. Anno Union, "DevBlog: Back-Room Politics", 22 November 2018. http://www.anno-union.com/?p=9984
28. Anno Union, "Game Update 4" release notes, 30 July 2019. https://www.anno-union.com/game-update-4-30-juli-2019/
29. Ubisoft, "Anno 1800: The Passage" (expansion and Game Update 6), December 2019. https://www.ubisoft.com/en-gb/game/anno/1800/news-updates/6mdByyQSPxzhHoaesWJdGd/anno-1800-the-passage
30. Anno Union, Game Update 15 release notes, 15 September 2022. http://www.anno-union.com/?p=17179
31. Ubisoft News, "Anno 1800 Console Edition – Accessibility Spotlight", 7 March 2023. https://news.ubisoft.com/en-gb/article/6xDLQxuay1FASfTGQyquJl/anno-1800-console-edition-accessibility-spotlight
32. Anno Union, "DevBlog: Cultural crossroads in the provinces", 22 August 2024. https://www.anno-union.com/devblog-cultural-crossroads-in-the-provinces/
33. Anno Union, "DevBlog: Roads & building in the grid", 28 March 2025. https://www.anno-union.com/devblog-roads-building-in-the-grid/
34. Anno Union, "DevBlog: Fulfil Needs Your Way", 17 April 2025. http://www.anno-union.com/?p=20803
35. Anno Union, "DevBlog: Attributes & Building Buffs", 25 April 2025. http://www.anno-union.com/?p=20806
36. Anno Union, "DevBlog: The Art of War in Anno 117: Pax Romana", 1 July 2025. https://www.anno-union.com/devblog-the-art-of-war-in-anno-117-pax-romana/
37. Anno Union, "DevBlog: Diplomacy, Rivals and the Emperor", 7 October 2025. https://www.anno-union.com/devblog-diplomacy-rivals-and-the-emperor/
38. Anno Union, "DevBlog: An Empire built on Specialists", 31 October 2025. https://www.anno-union.com/devblog-an-empire-built-on-specialists/
39. Ubisoft News, "Anno 117: Pax Romana brings Anno to consoles on day 1", 10 November 2025. https://news.ubisoft.com/en-gb/article/1T6eG5tvvFlTQ0AfDc7GpD/anno-117-pax-romana-brings-anno-to-consoles-on-day-1
40. Ubisoft News, "Anno 117: Pax Romana celebrates 1.17 million players", 22 April 2026. https://news.ubisoft.com/en-gb/article/7FK06qQE7cN6hvjbVJrI0i/anno-117-pax-romana-celebrates-117-million-players
41. Ubisoft, "Year 1 DLC and Update plans overview", 30 April 2026. https://www.ubisoft.com/en-us/game/anno/117-pax-romana/news-updates/4jz0kxVkH6JAk5ChEciaZf/year-1-dlc-and-update-plans-overview
42. Anno Union, "DevBlog: Arriving in Aegyptus", 15 October 2026, and "DevBlog: Population, Floods and the power of knowledge", 22 October 2026. https://www.anno-union.com/devblog-arriving-in-aegyptus/ ; https://www.anno-union.com/devblog-population-floods-and-the-power-of-knowledge/
43. Anno Union, "Highlights of Update 3.0 – Changes and Improvements", 28 October 2026. https://www.anno-union.com/highlights-of-update-3-0-changes-and-improvements/
44. Ubisoft News, "Anno 117: Pax Romana – Dawn of the Delta", 5 November 2026. https://news.ubisoft.com/en-gb/article/5xL1wFjtjRfkTs6AzfAbCF/anno-117-pax-romana-dawn-of-the-delta-explore-aegyptus-discover-new-deities-and-ships-and-shape-culture
45. Anno Union, "Happy Holidays 2026 and a brief look into the future", 10 December 2026. https://www.anno-union.com/happy-holidays-2026-and-a-brief-look-into-the-future/
46. Anno Union, "Community Page" (list of community tools), undated. http://www.anno-union.com/?p=20587

**Data sets and tools**

47. Anno 1800 Calculator (community project), data file `js/params.js`. https://github.com/NiHoel/Anno1800Calculator ; https://raw.githubusercontent.com/NiHoel/Anno1800Calculator/master/js/params.js
48. Anno 1404 Calculator (community project), data file `params.js`. https://github.com/NiHoel/Anno1404Calculator ; https://raw.githubusercontent.com/NiHoel/Anno1404Calculator/master/params.js
49. Anno 117 Calculator (community project), data file `js/params.js`. https://github.com/anno-mods/anno-117-calculator ; https://raw.githubusercontent.com/anno-mods/anno-117-calculator/main/js/params.js
50. Anno Designer (community layout tool), project README. https://github.com/AnnoDesigner/anno-designer
51. Steam store pages and store data for Anno 1800 and Anno 117: Pax Romana. https://store.steampowered.com/app/916440/ ; https://store.steampowered.com/app/3274580/

**Reviews and press**

52. Morrison, A., "Anno 2205 review", PC Gamer, 10 November 2015. https://www.pcgamer.com/anno-2205-review/
53. Bycer, J., "The Makings of a AAA Idle Game", Game Developer, 27 May 2020. https://www.gamedeveloper.com/design/the-makings-of-a-aaa-idle-game
54. Lane, R., "Anno 1800 review", PC Gamer, 15 April 2019. https://www.pcgamer.com/uk/anno-1800-review/
55. Dingman, H., "Anno 1800 review", PCWorld, 15 April 2019. https://www.pcworld.com/article/403544/anno-1800-review.html
56. Wray, C., "Anno 1800 Review", Wccftech, 7 July 2019. https://wccftech.com/review/anno-1800-review/
57. OpenCritic, "Anno 1800" (aggregate and review excerpts, including GameSpot's 7/10). https://opencritic.com/game/7085/anno-1800/reviews
58. Robinson, J., "The best Anno 1800 DLC", PCGamesN, updated 17 December 2021. https://www.pcgamesn.com/anno-1800/dlc-best
59. Worthplaying, "Anno 1800 celebrates 3.5 million players worldwide", 14 November 2023. https://worthplaying.com/article/2023/11/14/news/139769-anno-1800-celebrates-35-million-players-worldwide-hands-out-freebie
60. GIGA, "Der Pendlerkai kurz erklärt" (Anno 1800 guide, in German), 31 December 2019. https://www.giga.de/tipp/der-pendlerkai-kurz-erklaert-anno-1800/
61. Gamepressure, "Anno 1800 – How to Buy Shares and Is It Worth It", 27 June 2023. https://www.gamepressure.com/newsroom/anno-1800-how-to-buy-shares-and-is-it-worth-it/zd5996
62. Adam, K., "Anno 1800 Console Edition review", Push Square, 15 March 2023. https://www.pushsquare.com/reviews/ps5/anno-1800-console-edition
63. Kluz, A., "Review: Anno 1800 Console Edition", But Why Tho?, 20 March 2023. https://butwhytho.net/2023/03/review-anno-1800-console-edition/
64. Gamepressure, "Anno: Build an Empire" (game entry). https://www.gamepressure.com/games/anno-build-an-empire/zc4035
65. Pugliese, T., "Anno: Build an Empire" review (in Italian), Multiplayer.it, 6 December 2014. https://multiplayer.it/recensioni/141824-anno-build-an-empire-limpero-costruisce-ancora.html
66. Aaron, S., "ANNO: Create a New World (Wii)" review, Nintendo Life, 27 November 2009. https://www.nintendolife.com/reviews/2009/11/anno_create_a_new_world_wii
67. Wood, D., "Anno 117: Pax Romana review", TechRadar, 10 November 2025. https://www.techradar.com/gaming/anno-117-pax-romana-review
68. McMullen, C., "Anno 117: Pax Romana review", GameSpew, 10 November 2025. https://www.gamespew.com/2025/11/anno-117-pax-romana-review/
69. Hargreaves, J., "Anno 117: Pax Romana review", TheSixthAxis, 17 November 2025. https://www.thesixthaxis.com/2025/11/17/anno-117-pax-romana-review/
70. Livingston, C., "Despite mixed Steam reviews … Anno 117: Pax Romana has the best launch in series history", PC Gamer, 18 November 2025. https://www.pcgamer.com/games/city-builder/despite-mixed-steam-reviews-and-a-touch-of-ai-slop-strategy-city-builder-anno-117-pax-romana-has-the-best-launch-in-series-history
71. Video Games Chronicle, "Ubisoft says AI-generated art in Anno 117 was a placeholder which 'slipped through our review process'", 17 November 2025. https://www.videogameschronicle.com/news/ubisoft-says-ai-generated-art-in-anno-117-was-a-placeholder-which-slipped-through-our-review-process
72. Eippert, V., "Anno 117: Ägypten-DLC im Test – Erwachen des Deltas" (in German), PC Games, 3 November 2026. https://www.pcgames.de/Anno-117-Pax-Romana-Spiel-74719/Specials/Aegypten-DLC-Test-Erwachen-des-Deltas-1558631/
73. McMullen, C., "Anno 117's Dawn of the Delta expansion brings new challenges and a change of scenery", GameSpew, 3 November 2026. https://www.gamespew.com/2026/11/anno-117-dawn-of-the-delta/

**Added in the verification pass**

74. Anno 1800 Wiki (community-edited, hosted by Fandom), pages "Fishery", "Bakery", "Framework Knitters", "Schnapps Distillery", "Fish", "Bread", "Work Clothes", "Schnapps", "Farmer Residence", "Commuter Pier", "Expeditions" and "Statistics". https://anno1800.fandom.com/wiki/Fishery
75. Anno Union, "DevBlog: Of unsatiable deities and warmongering rivals", 29 October 2026. https://www.anno-union.com/devblog-of-unsatiable-deities-and-warmongering-rivals/
76. Anno Union, "Union Update: Release Delay, Player Milestone and Free Weekend", 22 April 2026. https://www.anno-union.com/union-update-release-delay-player-milestone-and-free-weekend/

## Verification log

Method: adversarial fact-check on 23 December 2026. 42 claims or groups of claims were checked against sources re-opened that day: the three calculator data files [47][48][49] (downloaded again and re-computed), the Anno 1800 community wiki [74], 32 Anno Union posts, the Ubisoft News article [44], the Steam store page for Anno 117 [51] and twelve English Wikipedia articles [1]–[10]. About 22 web requests were made and 13 returned content: Wikipedia answered six of seven requests with "too many requests" (HTTP 429), including the only one to the German edition, and Steam's review interface redirected three. Copies saved earlier the same day were used for Steam's store data and the calculator README files. Result: 23 confirmed, 15 corrected, 4 uncertain, none removed.

| Claim | Verdict | Source checked |
|---|---|---|
| Anno 1800: one fishery covers about 800 farmer houses, a framework knitter 650, a distillery 600 and a bakery about 1,100 worker houses (sections 2.1, 15.1 and 16) | corrected: those figures are residents; the house counts are 80, 65, 60 and 55 | Anno 1800 wiki building pages [74]; calculator data [47], whose rates are per resident (for fish, the wiki's rate per residence ÷ the calculator's rate, both per minute, gives 10 for farmers and 20 for workers, the house sizes) |
| Anno 117 producers cover "roughly a tenth" of the Anno 1800 figures (section 2.3) | corrected: same scale, 56–72 against 55–80 houses | [49] re-computed; [74] |
| Anno 1800 house sizes, needs table and unlock thresholds (section 2.1) | confirmed | [47] re-read; [74] for the fishery (50 farmers), knitters and distillery (100 farmers) and bakery (150 workers) |
| Anno 1800 chains: bread 2 : 1 : 2, beer 2 : 3 : 1 : 2, steel 1 : 2 : 2 : 3 with 870 workers, cab assembly line with 500 engineers (section 3) | confirmed | [47] re-computed; [74] for cycle times |
| Anno 1800 buildings need "20–500" workers (section 16, point 10) | corrected: 5–500 in the base game; 2–14 in Anno 117 | [47], [49] |
| Anno 1404 house sizes, need thresholds, leather-jerkin and candlestick balances (36 buildings) | confirmed | [48] re-computed |
| Anno 1404 ascension-right percentages "not found" (section 2.2) | corrected: the data file gives 80%, 60%, 40% and 70%; how the game applies them stays unverified | [48] |
| Anno 117: Liberti needs and attribute points, workforce shares, chain ratios, tier names and branches (sections 2.3, 3, 6 and 14) | confirmed | [49] re-read; [42], [44] |
| Anno 117 upgrade rule: a threshold per category, always lower than the sum of the supply values | confirmed | Anno Union post [34] |
| Player surveys: 45–55% peaceful, 35–45% flexible, 5–15% want large-scale war; combat added late to Anno 1602 | confirmed | Anno Union post [13] |
| All 22 direct quotes of three or more words taken from developer posts [12]–[15], [17], [18], [20], [22]–[24], [26], [34], [36]–[38], and the term "Anno-Tetris" [33] | confirmed: each found word for word by a text search of the saved posts | Anno Union posts |
| Dawn of the Delta map is "one connected delta" instead of an archipelago (section 14) | corrected: separate strips of land divided by river branches; ships are still needed | Anno Union [42]; Ubisoft News [44] |
| Flood season cuts floodplain output to 25%; harvest bonus; seasons of about two hours according to Ubisoft | confirmed; wording tightened (two named seasons; the bonus is one extra tonne per cycle for every production building on the floodplain) | [42], [44] |
| Granaries, rats, and irrigation by basins, canals and water wheels with aqueducts | confirmed | [42] |
| Pyramid restored "in four stages, as a race against a rival [42][44]" | corrected: wording and citation; the two posts in [42] do not cover the pyramids | [44]; Anno Union post [75] |
| Year 1 expansions on 30 April, 20 August and 5 November 2026; Update 3.0 added stamps, statistics tabs and a "very high" setting about 75% above normal | confirmed | Anno Union [43], [76] and the site's post index (release-day posts dated 20 August and 5 November 2026); [44] |
| A Year 2 pass and a mod browser "were announced on 10 December 2026" | corrected (softened): the pass was announced then; the mod browser was already listed as planned in April 2026 | [45]; Anno Union, "Union Update: Free Update Highlights in Version 1.5", 20 April 2026 |
| Anno 117 reached 1.17 million players by 22 April 2026, including subscription players | confirmed; second source added | [76]; Wikipedia [9] |
| Anno 117: released 13 November 2025 (Steam shows 12 November); Metacritic 84, 83 and 81; Steam peak of 50,484; fastest-selling entry | confirmed | Wikipedia [9]; Steam store page [51] |
| "OpenCritic average 83 [9]" | corrected: [9] gives 90% of critics recommending the game and no average | Wikipedia [9] |
| Steam reviews for Anno 117 on 23 December 2026: 65% of 5,841 overall and 73% of 249 recent | confirmed (a later reading the same day: 65% of 5,842 and 73% of 252). The Anno 1800 figure, 78% of 12,298, was not re-read | Steam store page [51] |
| Metacritic: Anno 1701 79, 1404 82, 2070 83, 2205 72, 1800 81 (consoles 83 and 78), the DS game 78, the Wii game 81 | confirmed; "Wii version" added | Wikipedia [4]–[8], [10]; Steam store data saved earlier the same day for 1404, 2070, 2205, 1800 and 117 |
| Release years, developers, Anno 1701 as the first 3D entry and the first by the Mainz team, the cancelled Anno 1503 multiplayer, sessions and removed rivals in Anno 2205 | confirmed | Wikipedia [2]–[8]; Anno Union [11] |
| Anno 1602 had sold about 2.7 million copies by September 2004; four tiers named | confirmed as stated by the source; whether Anno 1602 has a fifth tier stays unverified | Wikipedia [2] |
| Anno 1701 tiers "not verified" (section 1) | corrected: five, implied by [5], which calls Anno 1404's six levels "one more than" Anno 1701's; names not verified | Wikipedia [5] |
| Anno Online ran from 2013 to 31 January 2018; Anno: Build an Empire (2015) and a 2015 companion app are shut down | confirmed | Wikipedia [1], [10] |
| Anno 2070's "always-online" copy protection was "later relaxed" | corrected (attributed and softened): the English edition says "always online" and "later removed" | Wikipedia [6], English edition only |
| Commuter pier at tier 4 and within one region; expeditions at tier 3; statistics screen with Game Update 6 on 10 December 2019; residences of 3 × 3 tiles | confirmed | [74]; Anno Union [25] |
| Land of Lions added Old World factories that make coffee, rum and cotton fabric from local inputs | confirmed (inputs: malt; potatoes and coal; wool and wood) | [47] |
| Data-set counts: 14 tiers, 5 sessions, 219 production entries; 14 and 48 need entries; almost all cycle times are one of six values | confirmed (215 of 219 entries) | [47] |
| "Faience talismans" among the Aegyptus goods (section 14) | corrected: the data lists talismans made from mud and "Aegyptian Blue"; no faience | [49] |
| Campaigns of about 15 hours (Anno 1800) and about 6 hours (Anno 117), stated as fact in section 16 | corrected: attributed to the reviewer; the figures themselves were not re-checked | [67] not re-opened |
| Game Update 15 on 20 September 2022 and its lifestyle-needs quote [30]; the minimum-stock setting of Game Update 4 [28]; the community page's count of fan tools [46] | uncertain: the three pages could not be retrieved | none |
| Anno 1404: up to four fertilities per island; fish, spices and bread counted together as "food" | uncertain: not in the English edition of [5]; the German edition refused the request | Wikipedia [5], English edition only |
| Statements and quotes that rest only on sources not re-opened in this pass: Ubisoft pages [31] and [39] (console interface) and reviews and press [52]–[59] and [61]–[73], including Anno 1800's 3.5 million players and thirteen cosmetic packs [59], buying shares in a rival's island [61], campaign lengths [67] and the flood lengths reported in [72] and [73] | uncertain: not re-opened within the request budget | none |
| Anno 1701 added "saboteurs" [4] (section 1) | corrected: the source names a spy, a poisoner and a demagogue sent from a lodge, and natural disasters; no saboteur | Wikipedia [4] |
| Anno 117 "uses four rarity levels and reduced their number" of items [38] (sections 9, 15.2 and 16) | corrected: the post says only that the team decided to adjust the item system and gives no counts; four rarity levels is its pre-release figure and the data set shows six labels, so both are now given | Anno Union post [38]; [49] |
| Anno 2070's rivals "used simpler scripts" [6] (section 10); ecobalance "changes farm output" [6] (section 1) | uncertain: neither is in the English edition; listed in section 17 as not re-confirmed | Wikipedia [6], English edition only; Anno Union [24] says only that Anno 1800 returns to the Anno 1404 approach, in which rivals largely follow the player's rules |
| Anno 1800: four season passes with twelve expansions, 2019 to 2022; rum, coffee, cotton fabric and rubber made only in the New World in the base game; 35 add-on entries on Steam | confirmed | Wikipedia [8]; [47]; Steam store data saved earlier the same day [51] |
| The calculator projects state that the games' assets belong to Ubisoft (section 16, point 15) | confirmed | README files of [47] and [49], copies saved earlier the same day |
| Mechanics paraphrased from developer posts: paved roads extend reach; warehouse upgrades add loading bays; output falls with missing workers; six influence areas with points that can be taken back; three pairs of attractiveness factors; four treaties and four diplomatic actions; sausages as the first food in an early build; Anno 2205's combat on separate maps | confirmed | Anno Union posts [12], [13], [14], [20], [21], [23], [27] |
| "Anno 1800 kept ships and dropped land units [13]" (sections 1 and 10) | corrected (citation): [13] does not describe Anno 1800's combat and defers it to a later post; now cited to [8] and [36]. [13] added as a second source for the Anno 1404 and Anno 2070 combat cells | Anno Union [13], [36]; Wikipedia [8] |
