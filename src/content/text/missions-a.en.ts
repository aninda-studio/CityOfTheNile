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
    'Farming reached Egypt late and from outside. Emmer wheat, barley, flax, sheep, goats and pigs were first farmed in south-west Asia.\nIn the Faiyum, beside a lake fed by the Nile, farmed plants and animals appear from about 5400 BC, and the main sites date to c. 4850 to 4250 BC. People there grew emmer and barley and kept sheep, goats, cattle and pigs, yet fish still make up most of the bones. They made pottery, and theirs is the first evidence of weaving.\nAt Merimde, on the western edge of the Delta (c. 5000 to 4100 BC), people lived in small huts and later in sturdier ones built of slabs of mud. They buried their dead inside the settlement.\nAt el-Omari, a village of c. 4600 to 4350 BC, no metal was found.\nFrom about 5300 BC herders were leaving the Sahara as it dried.',
  'mission.m1.unsure':
    'No solid houses have been found in the Faiyum, only hearths and camps, so we cannot say how settled those first farmers were.\nTheir grain is said to have been kept in pits lined with basketry on higher ground, more than 150 in all. We could not check this.\nThe dates of el-Omari are disputed: another source puts it at 4000 to 3100 BC.\nNo chief or temple is attested for these villages, and nobody knows how they were led.',
  'mission.m1.changed':
    "The real villages lay beside a lake and at the edge of the Delta, not on a river bank like this one. The village has no name because none is known.\nThe granary in the game is built of mud bricks, which belong to a later age: read it as a store pit, and the bricks as slabs of dried mud. You begin with a stock of them and cannot make more.\nThe poor flood of the third year is the game's own test. The word ma'at, the names of the seasons and the names given to floods all come from much later Egypt.",
  'mission.m1.after':
    'Villages like this one grew slowly for a thousand years. By about 3500 BC a few places in the south had become towns. One of them was Nekhen, where the next mission is set.',
  'mission.m1.sources': sources('m1'),

  'mission.m1.tut.look.title': 'The river bank',
  'mission.m1.tut.look.text':
    'Drag to move over the land and pinch to come closer. The families camp on the high bank beside the river; the low ground behind it floods each year.',
  'mission.m1.tut.wharf.title': 'Catch fish',
  'mission.m1.tut.wharf.text':
    "Open Food and choose Fishing wharf. Place it at the water's edge: fish will feed the village until the first harvest.",
  'mission.m1.tut.home.title': 'Build a home',
  'mission.m1.tut.home.text':
    'Open Homes and place a Home on the high bank near the centre. People move in when there is food and room.',
  'mission.m1.tut.reeds.title': 'Cut reeds',
  'mission.m1.tut.reeds.text':
    'Homes and wharves are built of reeds. Open Materials and place a Reed cutter beside the marsh.',
  'mission.m1.tut.fields.title': 'Mark out fields',
  'mission.m1.tut.fields.text':
    'Open Tools, choose Grain field and drag over the low ground the flood covers. Mark at least twelve tiles; only wet ground can be sown.',
  'mission.m1.tut.sowing.title': 'Wait for the water to fall',
  'mission.m1.tut.sowing.text':
    'The season is shown at the top. When the flood drains away, the season of growing begins and the fields are sown by themselves.',
  'mission.m1.tut.granary.title': 'A store for the grain',
  'mission.m1.tut.granary.text':
    'Open Food and place a Granary on ground that stays dry, near the fields. Without a store the harvest is lost.',
  'mission.m1.tut.harvest.title': 'The harvest',
  'mission.m1.tut.harvest.text':
    'In the dry season the grain is cut and carried to the granary. Watch the food at the top rise; it must last until the next harvest.',
  'mission.m1.tut.goals.title': 'What you are asked to do',
  'mission.m1.tut.goals.text':
    'Tap the goals at the top to read them. More homes near a granary bring more people, and enough people make a village.',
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
    'Families with goats and cattle have come in from the dry country to the west. They ask to camp beside the village.',
  'card.m1.herders.o1': 'Share our fish and let them stay',
  'card.m1.herders.o2': 'Give them fish for the road',
  'card.m1.herders.o3': 'Turn them away',
  'card.m1.lowRiver.title': 'The river is slow to rise',
  'card.m1.lowRiver.text':
    'The water is coming late and low this year. Fewer fields will be watered, and the harvest will be small.',
  'card.m1.lowRiver.o1': 'Set reed traps in the shrinking pools',
  'card.m1.lowRiver.o2': 'Tell everyone what to expect',
};

const M2: Record<string, string> = {
  'mission.m2.title': 'Nekhen',
  'mission.m2.place': 'Nekhen, in the far south',
  'mission.m2.date': 'c. 3500 BC',
  'mission.m2.line': 'A village becomes a town of crafts, beer and river trade.',
  'mission.m2.brief':
    'Nekhen stands on the west bank in the far south, and it is growing into one of the largest settlements on the Nile. Make it a town: potters and weavers, a brewery, a shrine for its feasts, and boats trading with the towns downriver. The river is not always kind here, so learn to move earth: dikes to keep water out, canals to lead it in.',
  'mission.m2.known':
    'Nekhen, which the Greeks later called Hierakonpolis, lies on the west bank about 17 km north of Edfu. People lived there from c. 4400 BC, and the town came to spread along nearly 3 km of low desert.\nRemains of brewing found there date to c. 3500 to 3400 BC. Houses were built with wooden posts, and the town had a ceremonial centre with an oval court.\nAbout 3500 BC wild animals were buried there: two elephants, hippopotami, a leopard, two crocodiles, hartebeest and baboons. A tomb at Nekhen, known as Tomb 100, was painted with boats.\nHigh floods wrecked the settlement more than once. A channel of the Nile then ran along the edge of the desert.\nTwo other towns of the south had also outgrown their neighbours: Nubt (Naqada) and Tjeni.',
  'mission.m2.unsure':
    'How many people lived at Nekhen is not known. One estimate gives 5,000 to perhaps 10,000 from c. 3400 BC, and it rests on a single general source.\nThe date of the oval court was not found. A fence of posts round part of the town may also have kept out floodwater.\nThere was no writing yet, so no ruler of Nekhen is known by name. That the falcon god Horus was already worshipped here is inferred from later evidence.',
  'mission.m2.changed':
    "The shrine in the game stands for the ceremonial centre, and its god is not named. The market is our guess: how food and goods were shared out at this time is not known.\nThe potter's wheel and brick moulds are offered as discoveries. When each first appeared in Egypt we could not establish, and no single moment of discovery is meant.\nTrade is counted in measures of grain, which is a later way of reckoning. The requests and decisions in this mission are the game's own events.\nThe word ma'at, the names of the seasons and the names given to floods come from later Egypt. The channel beside the desert is not on the game's map.",
  'mission.m2.after':
    'Towards 3100 BC the channel beside Nekhen dried up. About that time, on the modern estimate, the First Dynasty of kings began. Tradition says its founder built a new capital far to the north, where the valley meets the Delta. It was called White Walls.',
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
    'A village is expected to honour its gods. Open Gods and place a Shrine within reach of the homes.',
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
    'The harvest is in and people are gathering at the court of the shrine. A feast of bread and beer would be long remembered.',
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
  'mission.m3.title': 'White Walls',
  'mission.m3.place': 'Inebu-hedj, where the valley meets the Delta',
  'mission.m3.date': 'c. 3100 BC',
  'mission.m3.line': "Found the king's new capital and keep it above the flood.",
  'mission.m3.brief':
    'The king has chosen this place, where the narrow valley opens into the Delta, for his capital: Inebu-hedj, the White Walls. Raise the walls, set up a gauge to read the river, and send for copper so that your people work with metal tools. In one of these years the river will rise higher than its bank. Read the gauge, and have your dikes ready.',
  'mission.m3.known':
    'Inebu-hedj means "White Walls". The city stood on the west bank where the valley meets the Delta, and was later called Men-nefer; we know it as Memphis.\nThe date c. 3100 BC is the modern estimate for the start of the First Dynasty of kings.\nWriting at this time meant labels, seals and the names given to years. Copper tools were in use in quantity. Bones from Abydos show that donkeys were carrying loads about 5,000 years ago.\nThe kings of the First Dynasty were buried at Abydos, in the south.',
  'mission.m3.unsure':
    'Later tradition says that a king called Menes founded the city. No object of his own time clearly names him: most scholars think he was the king Narmer, and a strong minority think he was Aha.\nThe early city and its walls have not been found. The walls are thought to have been of plastered mud brick, and their size is not known.\nThe story that Menes turned the river aside to build here was told by the Greek writer Herodotus some 2,500 years later. Treat it as legend.\nThat high officials of this time built their large tombs at North Saqqara could not be checked.',
  'mission.m3.changed':
    "The walls in the game are imagined, and so is the white stone that finishes them. The high flood is the game's own test, not a recorded event.\nStone and copper come by the king's expeditions. Expeditions are recorded only from later reigns, so the expedition office is early here.\nThe oldest written papyri known are about five centuries younger than this city, so the papyrus maker and the scribes' office are early here too. The market is our guess.\nThe river later moved east, away from the old city; in the game it stays where it is.",
  'mission.m3.after':
    'The city lasted. Its cemetery lay on the desert edge to the west, at Saqqara. About four and a half centuries after the founding, a king named Djoser had his tomb built there, in stone.',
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
  'mission.m4.title': 'The Step Pyramid',
  'mission.m4.place': 'Saqqara, beside White Walls',
  'mission.m4.date': 'c. 2650 BC',
  'mission.m4.line': 'Build the first great monument of stone, stage by stage.',
  'mission.m4.brief':
    'King Djoser wants a tomb such as nobody has built: stone upon stone, rising in steps above the desert edge at Saqqara. Open quarries, keep the crews in bread and beer, and raise it stage by stage. The fields must still feed everyone, and the people must still believe the land is well ruled.',
  'mission.m4.known':
    "The Step Pyramid of King Djoser stands at Saqqara. Radiocarbon dating puts the start of his reign between 2691 and 2625 BC.\nThe pyramid began as a square, flat-topped tomb 63 m on a side. It was enlarged, then built up into four steps, and at last into six.\nThe finished pyramid has a base of 109 by 121 m and is about 62.5 m high; another source gives 60 m.\nA wall 10.5 m high and more than 1.6 km long, cased in fine limestone from Tura, enclosed 15 hectares. Nearly 6 km of tunnels run below, and more than 40,000 stone vessels were found. Blue glazed tiles there imitate reed matting.\nFrom this dynasty onwards the king's expeditions went to Sinai for turquoise.",
  'mission.m4.unsure':
    'Some of the building stages are inferred from the stonework; no text records them.\nThe official Imhotep is credited with the design, but that rests on much later tradition. The title he is known to have held in his own time is chancellor.\nHow many people built the pyramid, and how long it took, were not found. That is why this mission sets no time limit.\nAnother great enclosure at Saqqara, the Gisr el-Mudir, may be older.',
  'mission.m4.changed':
    "The six stages follow the real order, but what each costs in stone and labour is ours.\nHow Djoser's crews were raised and paid is not recorded. The game uses the system known from later reigns: a call-up, paid in bread and beer.\nThe expedition to Sinai brings copper in the game; the record for this time speaks of turquoise.\nThe request for wall stone and the decisions in this mission are the game's own events.",
  'mission.m4.after':
    'Nothing so large had been built in stone before. The kings who followed went on learning: a pyramid at Meidum, the Bent Pyramid at Dahshur, and then Giza, where the next mission is set, c. 2570 BC.',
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
    "The king's builders want the tomb larger than it was first drawn. A change now means more work for every crew.",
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
