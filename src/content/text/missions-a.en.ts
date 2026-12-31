// SPDX-License-Identifier: GPL-3.0-or-later
//
// English text of missions 1 to 4: briefings, history cards, afterwords, tutorial steps, decision
// cards, requests, and the names of trading partners and expeditions.
//
// Every statement of fact in a briefing, a history card ("known", "unsure", "changed") or an
// afterword comes from docs/research/egypt (mainly document 2). Where the research calls something
// unverified, disputed or not found, the text says so. Decision cards and requests are the game's own
// events: they name no real person and claim nothing about what happened.
import { MISSION_SOURCES } from '../missions/sources';
import { firstBreweries, turningStand } from './early-crafts.en';

/** A mission's sources as the history card shows them: one citation to a line. */
const sources = (id: string): string => (MISSION_SOURCES[id] ?? []).join('\n');

const M1: Record<string, string> = {
  'mission.m1.title': 'A village by the river',
  'mission.m1.place': 'Northern Egypt',
  'mission.m1.date': 'c. 4500 BC',
  'mission.m1.line': 'Fish, sow and store grain: bring a few families through three floods.',
  'mission.m1.brief':
    'A few families have settled where the flood leaves black mud each year. They live mostly on fish, and they have begun to sow wheat and barley, food that can be kept. Bring them through three floods, one of them poor: catch fish, sow the wet ground when the water falls, and fill a store of grain before the lean year comes.',
  'mission.m1.known':
    'Farming reached Egypt late and from outside: wheat, barley, sheep and goats came from south-west Asia.\nIn the Faiyum, beside a lake fed by the Nile, a few bones of sheep or goats are as old as c. 5400 BC, and those of cattle a little younger. Wheat and barley are sure only at the main sites, c. 4850 to 4250 BC. Yet fish still make up most of the bones there. The people made pottery, and a piece of their linen cloth has been found.\nAt Merimde, on the western edge of the Delta (c. 5000 to 4100 BC), people grew wheat and barley and kept cattle, sheep, goats and pigs. They lived in small huts and later raised round buildings of mud, for homes, stores or pens. The dead were buried in parts of the village where nobody lived any more.\nAt el-Omari, another village of the north, no metal was found: the tools were of stone.\nFrom c. 5300 BC the Sahara slowly dried, and people left it for the river.',
  'mission.m1.unsure':
    "In the Faiyum there are hearths and camps but no solid houses, though 176 of the farmers' grain pits have been counted. Where the people slept is not known.\nThe date of el-Omari is not quite settled; the latest study puts it at c. 4500 to 4100 BC.\nNobody knows how these villages were led. At el-Omari one man was buried with a carved wooden staff in his hand, and some take him for a chief. No temple has been found. No boat has been found either, but a small clay model of one from Merimde shows that its people had boats.",
  'mission.m1.changed':
    "The real villages that have been found lay beside a lake, at the edge of the Delta or on sand hills above its floods, not on a river bank like this one, and the first farmers may have moved with the seasons; the game shows one settled village. It has no name because none is known.\nThe store pit and the dried mud follow the rules that the grain store and its building material follow in every mission. Lumps of dried mud are known from the round buildings of Merimde; that digging a pit uses them up is the game's own device. You begin with a stock of dried mud and cannot make more.\nThe reed huts follow Tell el-Samara in the Delta, where the first farmers built with posts, reeds and twigs coated in clay. Only the feet of such huts are left, so their height and their roofs are a guess. The fishing place has no boats, though a clay model from Merimde shows that such villages had them; its racks, weir and traps are a guess. The meeting ground at the heart of the village is the game's own device: no such place has been found.\nThe poor flood of the third year and the two decisions are the game's own. The word ma'at, the season names Akhet, Peret and Shemu, and the names given to flood heights all come from much later Egypt. The game uses them in every mission, so that there is one clear set of words.",
  'mission.m1.after':
    'In the centuries that followed, farming villages became common along the Nile. By c. 3500 BC a few places in the south were outgrowing their neighbours. One of them was Nekhen, where the next mission is set.',
  'mission.m1.sources': sources('m1'),

  'mission.m1.tut.look.title': 'The river bank',
  'mission.m1.tut.look.text':
    'Drag to move over the land and pinch to come closer. The families camp on the high bank beside the river; the low ground behind it floods each year.',
  'mission.m1.tut.fishing.title': 'Catch fish',
  'mission.m1.tut.fishing.text':
    "Open Food and choose Fishing place. Place it at the water's edge: fish will feed the village until the first harvest.",
  'mission.m1.tut.home.title': 'Build a home',
  'mission.m1.tut.home.text':
    'Open Homes and place a Home on the high bank near the centre. People move in when there is food and room.',
  'mission.m1.tut.reeds.title': 'Cut reeds',
  'mission.m1.tut.reeds.text':
    'Homes and fishing places are built of reeds. Open Materials and place a Reed cutter beside the marsh.',
  'mission.m1.tut.fields.title': 'Mark out fields',
  'mission.m1.tut.fields.text':
    'Open Tools, choose Grain field and drag over the low ground the flood covers. Mark at least twelve tiles; only wet ground can be sown.',
  'mission.m1.tut.sowing.title': 'Wait for the water to fall',
  'mission.m1.tut.sowing.text':
    'The season is shown at the top. When the flood drains away, late in Akhet, the wet fields are sown by themselves.',
  'mission.m1.tut.store.title': 'A store for the grain',
  'mission.m1.tut.store.text':
    'Open Food and place a Store pit on ground that stays dry, near the fields. Without a store the harvest is lost.',
  'mission.m1.tut.harvest.title': 'The harvest',
  'mission.m1.tut.harvest.text':
    'In the dry season the grain is cut and carried to the store pit. Watch the food at the top rise; it must last until the next harvest.',
  'mission.m1.tut.goals.title': 'What you are asked to do',
  'mission.m1.tut.goals.text':
    'Tap the goals at the top to read them. More homes near a store pit bring more people, and enough people make a village.',
  'mission.m1.tut.flood.title': 'The flood returns',
  'mission.m1.tut.flood.text':
    'Each year the river rises and covers the low ground. Anything built there is lost, so keep homes and stores on the bank.',
  'mission.m1.tut.lens.title': 'See where the water goes',
  'mission.m1.tut.lens.text':
    'Tap the lens button and choose Flood. It shows how high the river must rise to reach each piece of ground.',
  'mission.m1.tut.after.title': 'Not every flood is the same',
  'mission.m1.tut.after.text':
    'A low flood waters fewer fields, and a high one drowns the bank. Keep more grain in store than one year needs.',
  'mission.m1.tut.alone.title': 'The village is yours',
  'mission.m1.tut.alone.text':
    'You know enough to go on alone. Bring the village through three floods with grain to spare.',

  'card.m1.herders.title': 'Herders from the west',
  'card.m1.herders.text':
    'Families with their herds have come in from the drying country to the west. They ask to camp beside the village.',
  'card.m1.herders.o1': 'Share our fish and let them stay',
  'card.m1.herders.o2': 'Give them fish for the road',
  'card.m1.herders.o3': 'Turn them away',
  'card.m1.lowRiver.title': 'The river is slow to rise',
  'card.m1.lowRiver.text':
    'The water is coming late and low this year. Fewer fields will be watered, and the harvest will be small.',
  'card.m1.lowRiver.o1': 'Set reed traps in the shrinking pools',
  'card.m1.lowRiver.o2': 'Tell everyone what to expect',

  // ---- What this mission shows under another name (designer's ruling 5 of 24 December 2026). The
  // mission's `readAs` table sends each key to the key here that ends with it: 'b.granary' is read as
  // 'mission.m1.as.b.granary'. The rules stay those of the granary, of mud bricks and of the fishing
  // wharf; only the words are of this age, which had none of the three. The three notes hold to
  // docs/research/egypt/02, section 3, and to the sheets homes-food.md and town-boats.md in
  // docs/research/visual, and say what nobody has found.
  'mission.m1.as.b.granary': 'Store pit',
  'mission.m1.as.b.granary.d':
    'A lined pit on ground that stays dry. It stores food, and gives every food in store to homes within reach.',
  'mission.m1.as.b.granary.h':
    'In the Faiyum the first farmers kept their wheat and barley in pits on a dry ridge above the lake. Excavators counted 176, many lined with a great coiled basket and sealed with a lid of clay mortar.',
  'mission.m1.as.b.fishery': 'Fishing place',
  'mission.m1.as.b.fishery.d':
    'Catches fish all year, most of all during the flood. Set it beside the river.',
  'mission.m1.as.b.fishery.h':
    'At many of the earliest farming sites most of the animal bones are of fish, often of big catfish that swam into the shallows to spawn as the flood began: that was the best time to fish. Bone harpoons, a hook of horn, stone weights for nets and a little clay boat have been found at Merimde. No trap, weir or drying rack has: those shown here follow what the specialists think likely.',
  'mission.m1.as.good.mudbrick': 'dried mud',
  'mission.m1.as.good.mudbrick.h':
    "At Merimde, on the western edge of the Delta, round buildings were raised from lumps of mud, and nothing shaped in a mould is reported from these villages. That a store pit uses up dried mud is the game's own rule.",
  // The general note on homes speaks of mud brick and flat roofs, which this age did not have.
  'mission.m1.as.b.house.h':
    'At Tell el-Samara in the Delta the first farmers, more than 6,000 years ago, built with posts, reeds and twigs coated in clay. Only the feet of such huts are left, so the height and the roof shown here are a reasoned guess.',
  // The town centre of every mission, as this age could have had it: no brick hall, no walls, no mast.
  'mission.m1.as.b.townCentre': 'Meeting ground',
  'mission.m1.as.b.townCentre.d':
    'The heart of the village: a small store, and food shared out to the homes within reach.',
  'mission.m1.as.b.townCentre.h':
    "No meeting place has been found in the farming villages of this age: what is reported from them is huts, hearths and pits. The meeting ground is the game's own device, a first store and a place to share out food.",
  // The general note on pastures speaks of the plough and of the builders' town at Giza.
  'mission.m1.as.b.pasture.h':
    'At Merimde, on the western edge of the Delta, people kept cattle, sheep, goats and pigs. Sheep and goats were not native to Egypt: they came from south-west Asia, as wheat and barley did.',
  // Advice, alerts and log lines that name the three things, or a storehouse, scribes, walls, a dike
  // or a town, none of which this village has.
  'mission.m1.as.alert.lowFood': 'Only {n} days of food left. Add fishing places or fields.',
  'mission.m1.as.alert.noStoreRoom': 'A store is {n}% full. Dig another store pit.',
  'mission.m1.as.alert.floodDamage': 'Damaged buildings: {n}. Builders repair them faster with dried mud.',
  'mission.m1.as.alert.farFromStore': 'Workplaces far from any store: {n}. Dig a store pit near them.',
  'mission.m1.as.line.adviceFoodReach': 'No food reaches this home. Dig a store pit within reach.',
  'mission.m1.as.line.adviceNoFood': 'The stores have no food for this home. Add fishing places or fields.',
  'mission.m1.as.line.adviceFoodKinds':
    "Needs {n} kinds of food in store. Add a fishing place, a hunters' camp or fields.",
  'mission.m1.as.line.adviceNoRoom.food': 'The food stores are full. Dig another store pit.',
  'mission.m1.as.line.adviceNoRoom.goods':
    'The stores for goods are full. Use what is in store before gathering more.',
  'mission.m1.as.line.adviceNoRoom.bulk':
    'The stores for materials are full. Use what is in store before gathering more.',
  'mission.m1.as.line.adviceEnoughFood':
    'The stores hold enough {good} for now; room is kept for the harvest. More store pits hold more.',
  'mission.m1.as.line.adviceNoStore': 'No store can be reached from here. Dig a store pit on this bank.',
  'mission.m1.as.line.adviceRepair': 'Damaged. Builders will repair it; dried mud in store makes it faster.',
  'mission.m1.as.line.adviceScribes':
    'There is more here than anyone can keep count of, so work is slower. A smaller village works better.',
  'mission.m1.as.line.tileRiver': 'The river. Fishing places stand on its bank.',
  'mission.m1.as.log.harvestLost':
    'The stores were full: {n} of the harvest was left to rot. Dig a store pit.',
  'mission.m1.as.card.rebuild.text': 'An old hut has fallen in. The family asks for help to rebuild.',
  'mission.m1.as.panel.stores.noRoom.food': 'No store room for food: dig a store pit.',
  // The usual lines advise a storehouse, which this mission does not offer.
  'mission.m1.as.panel.stores.noRoom.goods':
    'No store room for goods: use what is in store before gathering more.',
  'mission.m1.as.panel.stores.noRoom.bulk':
    'No store room for heavy materials: use what is in store before gathering more.',
  // Three texts the interface keeps in tables of its own (see the note on `readAs` in
  // docs/design/notes/art-buildings.md for what must ask `readAs` before they show).
  'mission.m1.as.play.reach.granary': 'Store pit',
  'mission.m1.as.play.hint.food1': 'Dig a store pit within reach and keep food in store.',
  'mission.m1.as.ui.tip.reserve':
    'Fill the store pits before you take in more people: a village that eats as fast as it harvests has nothing for a lean year.',
  'mission.m1.as.ui.tip.maat.order':
    "Damaged buildings left the village in disrepair, and ma'at fell. Keep buildings above the flood, on the high bank.",
  'mission.m1.as.ui.leave.finished':
    'This mission has ended, so it is not kept for "Continue". To come back to this village, save it in a place of your own first.',
  // Places as the cards of living beings name them, inside a sentence.
  'mission.m1.as.life.place.granary': 'the store pits',
  'mission.m1.as.life.place.fishery': 'the fishing place',
  'mission.m1.as.life.place.townCentre': 'the meeting ground',
};

const M2: Record<string, string> = {
  ...turningStand('mission.m2'),
  ...firstBreweries('mission.m2'),
  'mission.m2.as.b.granary.h':
    'Built pits for grain first appear between c. 3800 and c. 3500 BC, and small clay models show round bins from about this time. The excavators of Nekhen speak of grain stores near its breweries. How many bins stood together, and in what kind of yard, is not known: the few low ones shown here, half sunk in the ground, are a reasoned guess.',
  'mission.m2.as.b.storehouse.h':
    'No storehouse built of brick is known from this age. What has been found is simpler: pits lined with mud, jars sunk in the ground up to the neck, and low round bins of mud, one of them closed with a rough slab of limestone. That such stores stood together behind a fence is a guess.',
  'mission.m2.title': 'Nekhen',
  'mission.m2.place': 'Nekhen, in the far south',
  'mission.m2.date': 'c. 3500 BC',
  'mission.m2.line': 'A village becomes a town of crafts, beer and river trade.',
  'mission.m2.brief':
    'Nekhen stands on the west bank in the far south, and it is growing into one of the largest settlements on the Nile. Make it a town: potters and weavers, a brewery, a shrine for its feasts, and boats trading with the towns downriver. The river is not always kind here, so learn to move earth: dikes to keep water out, canals to lead it in.',
  'mission.m2.known':
    "Nekhen, which the Greeks later called Hierakonpolis, lies on the west bank about 17 km north of modern Edfu. People lived there from c. 4400 BC, and the town came to spread along nearly 3 km of low desert, with houses, cemeteries, workshops and places of ceremony.\nThe town's breweries go back to c. 3600 BC; one of them could give 400 litres of beer a day, perhaps twice that. Houses were built with wooden posts. One ceremonial centre had an oval court, where the finds point to feasting.\nWild animals were buried round the graves of its rulers, c. 3650 BC: two elephants, two wild cattle, hippopotami, a leopard, two crocodiles, a hartebeest and 16 baboons. A tomb known as Tomb 100 was painted with boats and animals.\nHigh floods wrecked the settlement more than once. A channel of the Nile then ran along the edge of the desert.\nThe two other leading towns of the south at this time were Nubt (Naqada) and Tjeni.",
  'mission.m2.unsure':
    "How many people lived at Nekhen is not known. One study reckons 5,000 to 10,000 while the town was widest, c. 3800 to 3500 BC; after that it drew together on a much smaller area.\nThe oval court, some 40 to 45 metres long, was in use for centuries, more than five hundred years by its excavator's reckoning; what was done there beside the feasting is guessed from the bones. A fence of posts round part of the town may also have kept out floodwater.\nDikes and canals are early here. The oldest evidence in our sources for digging to lead the flood is some four centuries later: a carved macehead found at Nekhen, on which a king holds a hoe beside a waterway. Such village works are thought to be older than the kings, but nothing proves them for this town at this date.\nThere was no writing yet, so no ruler of Nekhen is known by name. That the falcon god Horus was already worshipped here is inferred from later evidence.",
  'mission.m2.changed':
    "The shrine in the game stands for the ceremonial centre, and its god is not named. The market and the local court are our guesses: how goods were shared out and how disputes were settled at this time is not known.\nThe houses found at Nekhen were built of wooden posts, but mud brick was in use by this age: Nubt had houses and a thick wall of it. For brick moulds no first date is known, so they are offered as a discovery. Potters may learn here to work on a stand that turns slowly; the true wheel is about a thousand years younger. No single moment of discovery is meant.\nBoats were painted in a tomb at Nekhen, but that the town traded by river with Nubt and Tjeni is our assumption. Trade is counted in measures of grain, which is a later way of reckoning. The requests and decisions in this mission are the game's own events.\nThe word ma'at, the season names Akhet, Peret and Shemu, and the names given to flood heights come from later Egypt. The game uses them in every mission, so that there is one clear set of words. The channel beside the desert is not on the game's map.",
  'mission.m2.after':
    'By c. 3100 BC the channel beside Nekhen had dried up, and its people moved to a mound in the flood plain. About that time, on the modern estimate, the First Dynasty of kings began. Tradition says its founder built a new capital far to the north, where the valley meets the Delta. It was called White Walls.',
  'mission.m2.sources': sources('m2'),

  'mission.m2.tut.bricks.title': 'Mud bricks',
  'mission.m2.tut.bricks.text':
    'Better homes and every workshop need mud bricks. Open Materials and place a Brickyard near wet ground.',
  'mission.m2.tut.potter.title': 'A potter',
  'mission.m2.tut.potter.text':
    'Homes ask for pots before they improve, and other towns will buy them. Open Crafts and place a Potter.',
  'mission.m2.tut.market.title': 'A market',
  'mission.m2.tut.market.text':
    'A market hands out food and goods to the homes around it. Open Stores and place a Market among the homes.',
  'mission.m2.tut.brewery.title': 'Bread and beer',
  'mission.m2.tut.brewery.text':
    'Open Food and place a Bakery and brewery. It turns grain into rations of bread and beer, which better homes ask for and feasts use up.',
  'mission.m2.tut.shrine.title': 'A shrine',
  'mission.m2.tut.shrine.text':
    'A growing town wants a place for its ceremonies and feasts. Open Gods and place a Shrine within reach of the homes.',
  'mission.m2.tut.dock.title': 'A dock',
  'mission.m2.tut.dock.text':
    "Open Stores and place a Dock at the water's edge. Boats from other towns will call, and you can set what to sell and buy.",
  'mission.m2.tut.canal.title': 'Dikes and canals',
  'mission.m2.tut.canal.text':
    'Under Tools, a Dike keeps floodwater out and a Canal leads it to dry fields. Both take workers, so begin them in the dry season.',

  'partner.m2.nubt': 'Nubt',
  'partner.m2.tjeni': 'Tjeni',
  'req.m2.nubtGrain.title': 'Grain for Nubt',
  'req.m2.nubtGrain.text':
    'The fields around Nubt, downriver, have given a poor harvest. Its people ask for {n} measures of {good}, and offer timber in return.',
  'card.m2.feast.title': 'A feast at the great court',
  'card.m2.feast.text':
    'People are gathering at the court of the shrine. A feast of bread and beer would be long remembered.',
  'card.m2.feast.o1': 'Hold a great feast',
  'card.m2.feast.o2': 'Hold a modest one',
  'card.m2.feast.o3': 'Not this year',
  'card.m2.wildAnimal.title': 'A beast from the desert',
  'card.m2.wildAnimal.text':
    "Hunters have brought a young hartebeest alive from the desert. The leading families want it kept, as a sign of the town's standing.",
  'card.m2.wildAnimal.o1': 'Keep it and feed it',
  'card.m2.wildAnimal.o2': 'It is meat for the town',
  'card.m2.wildAnimal.o3': 'Let it go',
};

const M3: Record<string, string> = {
  ...turningStand('mission.m3'),
  ...firstBreweries('mission.m3'),
  'mission.m3.title': 'White Walls',
  'mission.m3.place': 'Inebu-hedj, where the valley meets the Delta',
  'mission.m3.date': 'c. 3100 BC',
  'mission.m3.line': "Found the king's new capital and keep it above the flood.",
  'mission.m3.brief':
    'Tradition says that a king chose this place, where the narrow valley opens into the Delta, for his capital: Inebu-hedj, the White Walls. You are to build it. Raise the walls, set up a gauge to read the river, and send for copper so that your people work with metal tools. In one of these years the river will rise higher than its bank. Read the gauge, and have your dikes ready.',
  'mission.m3.known':
    'The date c. 3100 BC is a modern estimate, from radiocarbon dating, for the start of the First Dynasty of kings.\nThe city\'s first name was Inebu-hedj, "White Walls". It stood on the river bank where the valley meets the Delta, was later called Men-nefer, and is known to us as Memphis.\nThe kings of the First Dynasty were buried at Abydos, far to the south. The writing known from their time is short: kings\' names, seals, and labels that name a year.\nCopper tools were already in use: copper axes and fish-hooks come from Maadi, an older village of the north. By now such tools were becoming common, with flint still in daily use beside them.\nBones from Abydos show that donkeys were carrying loads about 5,000 years ago.',
  'mission.m3.unsure':
    "Of the early missions this one stands on the thinnest ground. The city's first name, White Walls, is sound; the story of its founding is not.\nNo record of its own time tells of the founding. Later tradition says that a king called Menes founded the city. No object of his own time clearly names him: some take him for the king Narmer, others for Aha, who came next.\nThe early city and its walls have not been found. The walls are thought to have been of plastered mud brick, and their size is not known.\nThe story that Menes turned the river aside to build here was told by the Greek writer Herodotus some 2,500 years later. Treat it as legend.\nLarge brick tombs of this time stand at North Saqqara. Recent scholars give them to high officials, while the man who dug them thought that some were the kings' own; the game's mastaba tomb follows the recent scholars.",
  'mission.m3.changed':
    "The walls in the game are imagined, and so is the white stone that finishes them. The high flood is the game's own test, not a recorded event, and the request and the decisions are the game's own events.\nStone and copper come by the king's expeditions. In our sources such expeditions are first recorded some centuries later, so the expedition office is early here.\nThe oldest written papyri known are about five centuries younger than this city, but a blank roll lay in a tomb of c. 3000 BC, so the papyrus maker and the scribes' office are at most a little early here. The market is our guess.\nThe nilometer is partly a guess. Royal annals, probably carved centuries later, give a flood height for each year back to the First Dynasty, so the river seems to have been measured. What the gauge looked like is not known, and its forecast is the game's own device.\nThe plough and better granaries are offered as discoveries. Clay models of round brick bins are of about this age; the plough is early here, for the first one known is painted in a tomb early in the pyramid age, some centuries later.\nThe river later moved east, away from the old city; in the game it stays where it is.",
  'mission.m3.after':
    'The city lasted: it was still the capital in the age of the pyramids. Its cemetery lay on the desert edge above it, at Saqqara. About 450 years after the date of this mission, a king named Djoser had his tomb built there, in stone.',
  'mission.m3.sources': sources('m3'),

  'mission.m3.tut.learn.title': 'What your people learn',
  'mission.m3.tut.learn.text':
    'Open More and then Knowledge to see what can be learnt. Choose the Nilometer first: it lets you build a gauge that foretells the flood.',
  'mission.m3.tut.walls.title': 'The White Walls',
  'mission.m3.tut.walls.text':
    'The walls are under Works. They need a wide piece of dry ground, a great many mud bricks, and crews paid in bread and beer.',
  'mission.m3.tut.office.title': "The king's expeditions",
  'mission.m3.tut.office.text':
    'Copper and white stone are not sold on the river. When Inebu-hedj is a town, build an Expedition office under Town and send crews for them.',
  'mission.m3.tut.gauge.title': 'Read the river',
  'mission.m3.tut.gauge.text':
    "Open Water and place a Nilometer at the water's edge. Before each flood it gives a range for how high the river will rise.",
  'mission.m3.tut.dike.title': 'Raise a dike',
  'mission.m3.tut.dike.text':
    'Open Tools, choose Dike and draw a line round low buildings. A dike holds back a flood that would cover the ground it stands on.',

  'partner.m3.delta': 'The Delta',
  'partner.m3.south': 'The towns of the south',
  'exp.m3.sinai': 'Sinai',
  'exp.m3.cliffs': 'The white cliffs',
  'req.m3.kingsGrain.title': "Grain for the king's stores",
  'req.m3.kingsGrain.text':
    "The king's stewards ask the new city for {n} measures of {good} for the royal stores. They will not forget who sent it.",
  'card.m3.highRiver.title': 'The river rises fast',
  'card.m3.highRiver.text':
    'The water is climbing faster than anyone here remembers. Low ground on the bank will go under: raise dikes round what you cannot lose.',
  'card.m3.highRiver.o1': 'Send bread and beer to the dike crews',
  'card.m3.highRiver.o2': 'Carry on as usual',
  'card.m3.labels.title': 'Marks on the jars',
  'card.m3.labels.text':
    'The keeper of the stores wants every jar and bundle to carry a label saying what it holds and whose it is.',
  'card.m3.labels.o1': 'Train people to write labels',
  'card.m3.labels.o2': 'Mark the jars only',
  'card.m3.labels.o3': 'The old way will do',
};

const M4: Record<string, string> = {
  ...turningStand('mission.m4'),
  'mission.m4.title': 'The Step Pyramid',
  'mission.m4.place': 'Saqqara, beside White Walls',
  'mission.m4.date': 'c. 2650 BC',
  'mission.m4.line': "Build Egypt's first pyramid, stage by stage.",
  'mission.m4.brief':
    'King Djoser wants a tomb such as nobody in Egypt has built: stone upon stone, rising in steps above the desert edge at Saqqara. Open quarries, keep the crews in bread and beer, and raise it stage by stage. The fields must still feed everyone, and the people must still believe the land is well ruled.',
  'mission.m4.known':
    "The Step Pyramid of King Djoser stands at Saqqara. It is Egypt's first pyramid. Radiocarbon dating puts the start of his reign at c. 2691 to 2625 BC.\nThe pyramid began as a square, flat-topped tomb of stone, 63 m on a side. It was enlarged, then built over with four steps, and at last with six.\nThe finished pyramid has a base of 109 by 121 m and is about 60 m high.\nA wall 10.5 m high and more than 1.6 km long, cased in fine limestone from Tura, enclosed 15 hectares. Nearly 7 km of tunnels and rooms run below, and about 40,000 stone vessels were found there. Blue glazed tiles in some rooms imitate reed matting.",
  'mission.m4.unsure':
    "Some of the building stages are inferred: to prove them, the pyramid would have to be taken apart.\nThe official Imhotep is credited with the design. The credit rests on a statue base in the complex that bears his name, on his titles, and on a remark written about 2,400 years later. No text of his time says who designed the pyramid. The statue base calls him the king's seal-bearer, high priest of Iunu (Heliopolis), builder and sculptor.\nHow many people built the pyramid, and how long it took, were not found. That is why this mission sets no time limit.\nSome hold that a stone enclosure nearby, the Gisr el-Mudir, is older.",
  'mission.m4.changed':
    "The game builds the tomb in six stages. Three follow the order the excavators worked out: a square tomb of stone to begin with, then four steps, then six. The other stages, and what each costs in stone and labour, are ours.\nHow Djoser's crews were raised and paid is not recorded. The game uses the system known from later reigns: a call-up, paid in bread and beer. How the stone was hauled and raised here is not recorded either: the game's sledges and ramps follow later evidence.\nThe physician's house is our guess: physicians are known at the courts of the pyramid age, but no house of theirs.\nThe expedition to Sinai brings copper in the game. The king's men went to Sinai for turquoise and for copper: at Wadi Maghara their settlements have left slag, crucibles and part of a mould for ingots.\nThe request for wall stone and the decisions in this mission are the game's own events.",
  'mission.m4.after':
    "It was Egypt's first pyramid, and the builders went on learning. King Sneferu built three: one at Meidum and two at Dahshur, where the slope of one was changed part-way up. Then came Giza, where the next mission is set, c. 2570 BC.",
  'mission.m4.sources': sources('m4'),

  'mission.m4.tut.quarry.title': 'Open a quarry',
  'mission.m4.tut.quarry.text':
    'The pyramid is built of limestone. Open Materials and place a Quarry on a limestone outcrop in the rock, with a storehouse near it.',
  'mission.m4.tut.rations.title': 'Bread and beer for the crews',
  'mission.m4.tut.rations.text':
    'Crews on a great work are paid in rations, and unpaid crews work at half speed. Build bakeries and gather 120 rations before you begin.',
  'mission.m4.tut.site.title': 'Choose the ground',
  'mission.m4.tut.site.text':
    'The Step pyramid is under Works. It needs a wide piece of sand or rock, and it rises one stage at a time as stone and labour arrive.',
  'mission.m4.tut.callUp.title': 'The call-up',
  'mission.m4.tut.callUp.text':
    'Open More and then Labour to set the call-up. In the flood season the fields are under water and farmers can work on the pyramid; calling them at other times costs the harvest.',

  'partner.m4.delta': 'The Delta',
  'partner.m4.south': 'The towns of the south',
  'exp.m4.sinai': 'Sinai',
  'req.m4.wallStone.title': 'Stone for the great wall',
  'req.m4.wallStone.text':
    "The builders of the wall round the king's tomb ask for {n} loads of {good}. Send it before the time runs out.",
  'card.m4.newPlan.title': 'The plan grows',
  'card.m4.newPlan.text':
    "The king's builders want the tomb larger than it was first planned. A change now means more work for every crew.",
  'card.m4.newPlan.o1': 'Feast the crews and begin',
  'card.m4.newPlan.o2': 'Give stone for the change',
  'card.m4.newPlan.o3': 'Keep to the old plan',
  'card.m4.crews.title': 'The crews ask for their bread',
  'card.m4.crews.text':
    'The hauling crews say their bread and beer came late this month. They ask for what they are owed.',
  'card.m4.crews.o1': 'Pay them in full, and more',
  'card.m4.crews.o2': 'Give them grain instead',
  'card.m4.crews.o3': 'They must wait',
};

export const TEXT: Readonly<Record<string, string>> = { ...M1, ...M2, ...M3, ...M4 };
