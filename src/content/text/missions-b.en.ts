// SPDX-License-Identifier: GPL-3.0-or-later
//
// English text of missions 5 and 6: briefings, history cards, afterwords, tutorial steps, decision
// cards, requests, and the names of trading partners and expeditions.
//
// Every statement of fact in a briefing, a history card ("known", "unsure", "changed") or an
// afterword comes from docs/research/egypt: document 7 (sections 1 and 3) and document 2 (sections
// 1 and 8) for Giza; document 2 (sections 8 and 9) and document 1 (section 8) for the lean years.
// Where the research calls something unverified, disputed or not found, the text says so or leaves it
// out. Decision cards and requests are the game's own events: the only real name in them is that of
// a gang of builders, "Friends of Khufu", which the builders' own marks record.
import { MISSION_SOURCES } from '../missions/sources';

/** A mission's sources as the history card shows them: one citation to a line. */
const sources = (id: string): string => (MISSION_SOURCES[id] ?? []).join('\n');

const M5: Record<string, string> = {
  'mission.m5.title': 'The Horizon of Khufu',
  'mission.m5.place': 'Giza',
  'mission.m5.date': 'c. 2570 BC',
  'mission.m5.line': 'Build the Great Pyramid: stone from the quarry, stone by boat, granite from far-off Abu.',
  'mission.m5.brief':
    "King Khufu has chosen the rock of Giza for his tomb: a pyramid greater than any built before it, and you are to raise it. Cut the stone of its core in the quarries beside it, and send an expedition far south to Abu for the granite of the king's chamber. Later in the work, boat crews can bring more stone by river. The crews must be housed and paid in bread and beer every day, so your fields and bakeries matter as much as your quarries.",
  'mission.m5.known':
    "The Great Pyramid of King Khufu stands at Giza. When new it was 146.6 m high (it is 138.5 m now) on a base of about 230 m. It holds about 2.3 million blocks, a typical one weighing about 2.5 tonnes.\nThe stone of the core was cut in quarries just south of the pyramid. The white casing stone came from Tura, about 10 km to the south-east, and the granite of the king's chamber from Aswan, more than 900 km upriver, in blocks of 25 to 80 tonnes.\nIn 2013 papyrus logbooks were found at Wadi al-Jarf on the Red Sea, the oldest inscribed papyri known. In them an inspector named Merer records how his crew of about 40 boatmen carried white stone from Tura to the pyramid, which they called Akhet-Khufu, \"Horizon of Khufu\": two or three round trips every ten days. They delivered it to a harbour at Giza in the charge of Ankhhaf, the king's half-brother.\nThe builders were Egyptians who owed the king their labour. They worked in named gangs, one of them called \"Friends of Khufu\", and were housed and fed. They were not slaves. Builders were buried in tombs of mud brick beside the pyramids, and their bones show worn backs.",
  'mission.m5.unsure':
    "The date depends on the scheme of dates. On the one this game follows, Khufu reigned c. 2589 to 2566 BC; another puts his reign at c. 2509 to 2483 BC. Its length is uncertain too: Merer's logbook is dated to its year 26 or 27, more than the first scheme allows.\nNobody knows how many people built the pyramid. Modern estimates run from about 10,000 at a time to 40,000 at the peak. The Greek writer Herodotus, some two thousand years later, said 100,000.\nHow the highest courses were raised is not known. Ramps of some kind were used, but no layout that has been proposed is proven.\nWhere Khufu's own builders lived has not been found. The workers' town dug at Giza, with its long galleries and bakeries, is best dated to the reigns of two later kings, Khafre and Menkaure.\nThe Great Sphinx is attributed to Khafre or to Khufu himself.",
  'mission.m5.changed':
    "The pyramid in the game needs hundreds of people and a few years. The real one is said to have taken about 26 years, and its builders were counted in thousands. The stages and what each costs are ours.\nYour town is modelled on the later workers' town, because Khufu's has not been found. The game takes the Sphinx to be Khafre's and shows none, and the other great pyramids of Giza were not yet built.\nThe game has one kind of limestone, so the boats from Tura bring the same stone as your quarries. In history they brought the fine casing stone, late in the reign. Boats built of planks were older than Khufu: the game makes you learn them first so that the boat crews come late in the work.\nIn the game an expedition fetches the granite from Abu (Elephantine), the island in the river beside modern Aswan. That a party went to Sinai for copper in these years is the game's own; so are the request from the harbour and the decisions in this mission.",
  'mission.m5.after':
    "Khufu's pyramid still stands. Two later kings of his dynasty, Khafre and Menkaure, built their pyramids beside it; Menkaure's has a tenth of its volume and was unfinished when he died. Later pyramids were far smaller: three built in the next three centuries each hold 2 to 4 per cent of the stone of Khufu's. By c. 2150 BC, where the next mission is set, the kingdom that built the pyramids had come apart.",
  'mission.m5.sources': sources('m5'),

  'mission.m5.tut.scale.title': 'A far greater work',
  'mission.m5.tut.scale.text':
    'The Pyramid is under Works. It needs about twice the stone and labour of a step pyramid: plan for wide fields, several bakeries and several quarries, and gather bread and beer before you begin.',
  'mission.m5.tut.granite.title': 'Granite from Abu',
  'mission.m5.tut.granite.text':
    "The king's chamber is built of granite, and there is none at Giza. Build an Expedition office under Town and send a crew to Abu. The journey takes months, so send it long before the chamber is due.",
  'mission.m5.tut.boats.title': 'Stone by boat',
  'mission.m5.tut.boats.text':
    'Open More and then Knowledge, and learn Plank boats. Your Expedition office can then send a boat crew to Tura, which brings back more stone in twenty days than a quarry cuts in two months.',

  'partner.m5.delta': 'The Delta',
  'partner.m5.south': 'The towns of the south',
  'exp.m5.tura': 'The quarries of Tura',
  'exp.m5.abu': 'Abu (Elephantine)',
  'exp.m5.sinai': 'Sinai',
  'req.m5.harbour.title': 'Bread for the harbour',
  'req.m5.harbour.text':
    'The crews at the harbour below the pyramid, where the stone boats unload, ask for {n} measures of {good}. Send it before the time runs out, and they will send stone in thanks.',
  'card.m5.tombPlot.title': 'A place beside the king',
  'card.m5.tombPlot.text':
    'An overseer of the works asks leave to build his own tomb near the pyramid. If you agree, others will ask the same.',
  'card.m5.tombPlot.o1': 'Grant it, and give bricks for the tomb',
  'card.m5.tombPlot.o2': 'Grant the ground only',
  'card.m5.tombPlot.o3': 'Refuse',
  'card.m5.hurt.title': 'Hurt on the ramp',
  'card.m5.hurt.text':
    'A sledge has slipped on the ramp, and men of a hauling crew are hurt. Their gang asks what will be done for them.',
  'card.m5.hurt.o1': 'Have them nursed, with bread and linen',
  'card.m5.hurt.o2': 'Send grain to their families',
  'card.m5.hurt.o3': 'The work cannot wait',
  'card.m5.gangs.title': 'The gangs race',
  'card.m5.gangs.text':
    'Two gangs are racing to haul the most stone in a month. One calls itself the Friends of Khufu, and the whole town has taken sides.',
  'card.m5.gangs.o1': 'A feast for the winners',
  'card.m5.gangs.o2': 'Praise them both',
  'card.m5.gangs.o3': 'Tell them to mind the work',
};

const M6: Record<string, string> = {
  'mission.m6.title': 'The lean years',
  'mission.m6.place': 'A town in Upper Egypt',
  'mission.m6.date': 'c. 2150 BC',
  'mission.m6.line': 'No king will help: bring your town through a run of poor floods on its own granaries.',
  'mission.m6.brief':
    'The kingdom that built the pyramids has come apart: governors rule their own districts, and you govern this one. Scholars still argue over why the old order failed; the game takes no side, and sets you a run of poor floods as the test. Fill your granaries while the river is kind, lead the low water to your fields with canals, and decide whether your neighbours may share your grain. Keep your people fed and in balance for ten years.',
  'mission.m6.known':
    "By c. 2150 BC the line of kings at Memphis had ended. From c. 2160 BC a new line of kings ruled from Nen-nesu (later called Herakleopolis), far downriver, and governors ran their own districts with their own troops and grain.\nThe governors' power had been growing for generations. Their posts had come to pass from father to son, and royal decrees had freed temples from tax.\nGovernors of this age were buried in decorated tombs cut into the rock of their own districts, with the story of their lives written on the walls. One of them, Ankhtifi of Hefat, south of Waset (Thebes), says that \"the whole of Upper Egypt died of hunger\" while he sent grain to other towns.\nMany records of climate show a dry phase that began about 2200 BC.",
  'mission.m6.unsure':
    "Why the kingdom came apart is argued over. The causes most often given are political: one very long reign, governors whose posts had become hereditary, and temples freed from tax. Low floods are often named as well. Some scholars hold that they brought the kingdom down, and at least one that they had nothing to do with it. The cautious reading is that poor floods were at most one strain on a state already weakened.\nThe evidence on the river points both ways. One study of the mud of the Delta reports failing flow, while evidence from Abu once seemed to show floods above the average in these years.\nAnkhtifi's words are of his own time, but they are self-praise: governors of this age commonly claim to have fed their towns while others starved. How bad the hunger was is not known, and neither are his exact dates.",
  'mission.m6.changed':
    "The town has no name: it stands for many. The run of poor floods is the game's own test, not a record of these ten years, and the heights are ours.\nThe requests for grain, the messenger from Nen-nesu and the other decisions are the game's own events. No real governor appears.\nThe research for this game found no record of expeditions abroad in these years. The small party your town can send into the desert for copper is the game's own.\nThe game shows no fighting, though governors of this age fought their neighbours.",
  'mission.m6.after':
    'The country stayed divided for a century or more. A line of rulers at Waset (Thebes), dated from c. 2125 BC, pushed north against the kings of Nen-nesu. Mentuhotep II of Waset became king c. 2055 BC, and later in his reign he defeated Nen-nesu and ruled the whole country; the year is not known. The age that began with him is called the Middle Kingdom.',
  'mission.m6.sources': sources('m6'),

  'mission.m6.tut.stores.title': 'Granaries first',
  'mission.m6.tut.stores.text':
    'This town has nobody to ask for grain. Open Stores and build granaries until you have three: what you store in the good years must carry you through the lean ones.',
  'mission.m6.tut.lowGround.title': 'Where a low flood reaches',
  'mission.m6.tut.lowGround.text':
    "Tap the lens button and choose Flood. The lowest ground lies far from the river, at the desert's foot, and gets water first. Sow there first: in a lean year the higher fields stay dry.",
  'mission.m6.tut.canal.title': 'Lead the water',
  'mission.m6.tut.canal.text':
    "Open Tools, choose Canal and draw a line from a flood channel along the foot of the bank. A canal carries a low flood to fields it would not reach by itself. Dig in the dry months, before the river rises.",

  'partner.m6.north': 'The towns downriver',
  'partner.m6.south': 'The towns upriver',
  'exp.m6.desert': 'The Eastern Desert',
  'req.m6.aid1.title': 'Grain for a neighbouring town',
  'req.m6.aid1.text':
    'The harvest was poor everywhere. The governor of the next district asks for {n} measures of {good} to feed his people. Send it, or let the time run out and keep it for your own.',
  'req.m6.aid2.title': 'A second plea for grain',
  'req.m6.aid2.text':
    'The towns to the south have nothing left. Their messengers ask for {n} measures of {good}: a great deal in a year like this. Send it, or let the time run out and keep it for your own.',
  'card.m6.envoy.title': 'A messenger from Nen-nesu',
  'card.m6.envoy.text':
    'A boat brings a messenger from the kings who now rule at Nen-nesu, far downriver. He asks for a gift of grain as a sign of your loyalty, and offers copper in return.',
  'card.m6.envoy.o1': 'Send grain and take the copper',
  'card.m6.envoy.o2': 'Send linen and fair words',
  'card.m6.envoy.o3': 'Send him away',
  'card.m6.hoard.title': 'A hidden store',
  'card.m6.hoard.text':
    'A wealthy household has kept grain back while its neighbours go short. The town knows, and waits to see what you will do.',
  'card.m6.hoard.o1': 'Take it for the granaries',
  'card.m6.hoard.o2': 'Buy it with bread and beer',
  'card.m6.hoard.o3': 'Leave them their grain',
  'card.m6.boats.title': 'Boats on the river',
  'card.m6.boats.text':
    'Armed boats from another district have been seen near your landing. The keepers of the granaries are uneasy.',
  'card.m6.boats.o1': 'Post watchmen, paid in bread and beer',
  'card.m6.boats.o2': 'Send a gift of grain to keep the peace',
  'card.m6.boats.o3': 'Do nothing',
};

export const TEXT: Readonly<Record<string, string>> = { ...M5, ...M6 };
