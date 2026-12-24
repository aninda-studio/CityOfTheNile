// SPDX-License-Identifier: GPL-3.0-or-later
//
// English text of missions 7 and 8 and of the three valleys for free building: briefings, history
// cards, afterwords, tutorial steps, decision cards, requests, and the names of trading partners and
// expeditions.
//
// Every statement of fact in a briefing, a history card ("known", "unsure", "changed") or an
// afterword comes from docs/research/egypt: document 3 (sections 2.2, 2.3 and 6.5), document 6
// (section 6.1, where the accounts of the town differ), document 8 (gazetteer, Lahun) and document 1
// (section 4) for the lake country; document 3 (sections 4.2, 5.1 and 6.6) and document 7 (section
// 4.3) for Waset. Where the research calls something unverified, disputed or not found, or takes it
// from a standard work that nobody re-read, the text says so or leaves it out. Decision cards and
// requests are the game's own events (designer's ruling 6 of 24 December 2026). The valleys for free
// building are no real place and no single age: their card says that they mix the things of many
// ages, and states no history beyond that and the ruling on the shaduf. Each statement, with what
// supports it, is listed in docs/design/notes/history-check-missions-5-8.md.
//
// Rulings the wording keeps to (docs/design/notes/designer-rulings.md): Senusret II is "credited
// with" the works in the lake country; Egyptian names, not the later Greek ones; the great temple of
// mission 8 is Amun's at Ipet-sut, is shown as "Temple of Amun" and is never called Hatshepsut's;
// "the inscription on its base" for the seven months and for the electrum, and never a gilded shaft;
// no years for the building of the terraced temple; the king is "the king".
import { MISSION_SOURCES } from '../missions/sources';

/** A mission's sources as the history card shows them: one citation to a line. */
const sources = (id: string): string => (MISSION_SOURCES[id] ?? []).join('\n');

const M7: Record<string, string> = {
  'mission.m7.title': 'The lake country',
  'mission.m7.place': 'Ta-she (the Faiyum)',
  'mission.m7.date': 'c. 1875 BC',
  'mission.m7.line':
    'Cut a canal through to a dry basin, win new fields and found the town of Hetep-Senusret.',
  'mission.m7.brief':
    'King Senusret II has sent you to Ta-she, the lake country, where a side channel of the river turns west through a gap in the desert. Behind a ridge of sand beside your plain lies a wide, low basin that no flood reaches: cut a canal through the ridge, and the flood will water it. Harvest fields enough for a town, raise the new town of Hetep-Senusret with a school of scribes, and fill its granaries against a poor year.',
  'mission.m7.known':
    'The lake country is a basin west of the Nile valley, fed by a side channel of the river that enters through a gap in the desert. The Egyptians called the country Ta-she, "Lake Land", its lake Mer-wer, and the place where the channel enters Ra-henet, "Mouth of the Canal". "Moeris" is a later, Greek name for the lake.\nThere Senusret II built his pyramid and the town that went with it: Hetep-Senusret, "Senusret is satisfied". The town was first excavated in 1889 and 1890. It was a walled rectangle of about 384 by 335 metres, laid out on a grid, with a few great houses of 2,500 square metres or more and many small ones; an inner wall set a quarter of small houses apart.\nThe granaries of the great houses could hold grain for the whole town. About 1,000 pieces of papyrus were found there: the business papers of a temple, lists of the households of the town, and texts of law, sums and medicine. Most of them are of c. 1825 BC, about fifty years after this mission.\nCopper tools and flint tools were found in the town. Copper, not bronze, was still the everyday metal: bronze was known, but became the main working metal only centuries later.',
  'mission.m7.unsure':
    'Senusret II is the king usually credited with beginning the works that won land from the lake for farming. It is not proven: other accounts begin them under earlier kings of his line, and we found no text of his time that describes them.\nA dike at the mouth of the channel is what historians usually suppose; we found no text of the time and no excavated remains for it. How much land was gained is not known. One study reckons the farmland of the lake country in this age at 275 to 450 square kilometres.\nThe dates depend on the scheme of dates. On the one this game follows, Senusret II reigned c. 1877 to 1870 BC; another puts him c. 1897 to 1878 BC.\nAccounts of the town differ. One counts seven great houses of about 2,700 square metres, and small houses of 50 or less; another, ten great houses of about 2,520 and small houses of about 120. One makes the whole town a quarter smaller. How many people lived in it is not known: modern estimates run from about 3,000 to 9,000. The papyri also give the town a second name, Sekhem-Senusret, and scholars do not agree on how the two names were used.',
  'mission.m7.changed':
    "The basin behind the ridge, the canal you cut and the number of fields asked for are the game's own: they stand for works whose real form is not known. In the game one short canal opens the basin in a season; nobody knows how long the real works took.\nThe river on your map stands for the side channel that feeds the lake country. Your town grows house by house, where the real one was laid out on a plan, and the king's pyramid beside it is not built in the game.\nThe school of scribes first appears here because standard histories, which we could not re-read, place such schools in this age. That Hetep-Senusret had one is not recorded, though its many papers were the work of scribes. The measuring of fields with ropes is shown in a tomb of c. 1400 BC, long after this mission. The local court is our guess for this date: what our sources say of such courts is later too.\nThe party you send to the mines of Sinai is the game's own; by accounts we could not check, those mines were worked in this age. We found voyages to Punt recorded for other kings of this line, such as Senusret I, and none for Senusret II, so there is none here. The works of later kings in the lake country are not shown.",
  'mission.m7.after':
    'Hetep-Senusret was lived in for generations, into the time of the kings who followed this line. A later king of the line, Amenemhat III, reigned about 45 years and had the channel into the lake country dug out; Greek writers long afterwards knew him as King Moeris. The Greek writer Herodotus took the whole lake to be the work of men. The far larger winning of land there came much later, under King Ptolemy II, in the third century BC.',
  'mission.m7.sources': sources('m7'),

  'mission.m7.tut.basin.title': 'The dry basin',
  'mission.m7.tut.basin.text':
    'Tap the lens button and choose Flood. West of your plain, behind a ridge of sand, lies a wide basin lower than the flood, yet no water reaches it. The plain alone cannot bear the harvest that is asked.',
  'mission.m7.tut.cut.title': 'Cut through the ridge',
  'mission.m7.tut.cut.text':
    'Open Tools, choose Canal and draw a line across the ridge of sand, from the plain into the basin. At the next flood the water runs through, and the basin can be sown. Dig in the dry months, before the river rises.',
  'mission.m7.tut.school.title': 'A school of scribes',
  'mission.m7.tut.school.text':
    'When Hetep-Senusret has the standing of a town, build a School of scribes under Town. It needs Record-keeping, which you know already, and it turns papyrus into knowledge for discoveries.',

  'partner.m7.itjtawy': 'The Residence at Itjtawy',
  'partner.m7.shedet': 'Shedet',
  'exp.m7.sinai': 'Sinai',
  'req.m7.residence.title': 'Grain for the Residence',
  'req.m7.residence.text':
    'The Residence at Itjtawy asks for {n} measures of {good} from the new fields of the lake country. Send it before the time runs out, and copper will come in thanks.',

  'card.m7.ropes.title': 'The fields are measured again',
  'card.m7.ropes.text':
    'The flood has washed out the marks between the fields, as it does every year, and the new land has never been measured at all. The scribes ask leave to stretch their ropes over it.',
  'card.m7.ropes.o1': 'Measure every field and write it down',
  'card.m7.ropes.o2': 'Send a few men with ropes, paid in bread and beer',
  'card.m7.ropes.o3': 'Let the farmers settle it among themselves',
  'card.m7.settlers.title': 'Families for the new land',
  'card.m7.settlers.text':
    'Word of new fields has travelled. Families from the valley stand at the edge of the town and ask for land in the basin, and for grain to live on until their first harvest.',
  'card.m7.settlers.o1': 'Give them land and grain',
  'card.m7.settlers.o2': 'Take in those who can feed themselves',
  'card.m7.settlers.o3': 'Send them back',
  'card.m7.census.title': 'A count of the households',
  'card.m7.census.text':
    'The scribes of the school offer to write down every household of the town, and who lives in each house. It will take a good deal of papyrus.',
  'card.m7.census.o1': 'Count every household',
  'card.m7.census.o2': 'Count the great houses only',
  'card.m7.census.o3': 'Not this year',
};

const M8: Record<string, string> = {
  'mission.m8.title': 'Obelisks for Amun',
  'mission.m8.place': 'Waset (Thebes)',
  'mission.m8.date': 'c. 1470 BC',
  'mission.m8.line':
    'Enlarge the temple of Amun, send ships to Punt for incense and raise a pair of granite obelisks.',
  'mission.m8.brief':
    "Hatshepsut rules as king, and at Waset she builds for the god Amun: across the river her terraced temple is rising, and here on the east bank you are to enlarge Amun's own temple at Ipet-sut. While it is building, raise a pair of obelisks, each cut in one piece from the granite of Abu, far to the south. Send ships to Punt for incense, and keep ma'at high for a whole year. Cedar comes from Byblos and gold from Nubia, and every journey takes months, so send them early.",
  'mission.m8.known':
    'Hatshepsut was the daughter of King Thutmose I and, by the standard histories, the widow of Thutmose II. She ruled first for the child Thutmose III and then took the full titles of a king beside him. On the dates this game follows she was king c. 1473 to 1458 BC.\nReliefs in her terraced temple across the river, Djeser-djeseru ("Holy of Holies"), show a voyage to Punt, dated to year 9 of the reign: five ships, which came home with gold, ivory, ebony, incense, skins, live animals and living myrrh trees. The temple has three terraces joined by ramps and is nearly all of limestone.\nAt Ipet-sut (Karnak), the main temple of Amun, she set up two pairs of obelisks and a shrine for the god\'s boat. One obelisk of the later pair still stands, about 30 metres tall. It was inscribed for her jubilee in year 16, c. 1464 BC, and the inscription on its base says that the work in the quarry took seven months.\nThe reliefs of the terraced temple also show two obelisks being shipped from Abu. The oldest known evidence for the festival of Opet, in the second month of the flood season, when the statues of Amun, Mut and Khonsu went out in procession, is on her shrine at Ipet-sut.',
  'mission.m8.unsure':
    'Where Punt lay is still argued: most scholars place it in Africa, south-east of Egypt. We did not find the size of the ships, the number of their crews or the harbour they sailed from.\nWho designed the terraced temple is not known. Senenmut, Overseer of Works, and Hapuseneb, High Priest of Amun, are both named as men who may have directed the work. By the one account we found, it was more than ten years in building.\nWhere her earlier pair of obelisks stood, and how tall they were, is not settled. An obelisk that cracked in the quarry still lies near Abu; it is often linked with her, but that is not proven.\nWhat the living city of Waset looked like in her day, and how many people lived in it, we did not find. Standard histories, which we could not re-read, say that in this age the court usually sat far to the north, and that Waset was the city of the god and of the royal tombs. What our sources say of local courts and of physicians rests on evidence two to three centuries later than her, or on works we could not check.',
  'mission.m8.changed':
    "The great temple you build is Amun's temple at Ipet-sut, not the terraced temple across the river, which is not built in the game. It is drawn with gateway towers and a hall of columns, as the great temples of later reigns came to look. Ipet-sut in her day was smaller.\nThe mission begins about year 10 of the reign, so its seventh year is year 16, when the later obelisks stood. In history the king's ships sailed to Punt in c. 1471 BC, the year before this mission begins. The voyage you send, the half year it takes and what it brings are the game's own. So are your journeys to Byblos, Nubia and Sinai, though she is recorded as sending expeditions to Byblos and to Sinai.\nThe journey to Abu takes seven months, the time that the inscription on the obelisk's base gives for the work in the quarry. One journey brings the granite of both great works: a simplification. The obelisks' last stage takes gold: by the inscription on its base, in the one translation we found, the upper parts of the standing obelisk and its twin were of electrum, a natural mix of gold and silver. How far down the shafts the metal went is not known.\nIn the New Kingdom, the age of this mission, bronze became the main working metal; the game leaves it for you to learn. The shaduf is left out: it appears in Egypt in the New Kingdom, and its pictures are later than Hatshepsut's time. None of the later temples and great statues of Waset is shown.",
  'mission.m8.after':
    "One obelisk of the later pair still stands at Ipet-sut, and the top of its fallen twin lies beside the temple's sacred lake. Thutmose III reigned on after her, and late in his reign he had the evidence of her kingship erased. Her terraced temple was excavated between 1893 and 1906, and a Polish mission has been restoring it since 1961. The festival of Opet, for which the oldest known evidence is hers, lasted 11 days under Thutmose III and 24 days or more under a later king, Ramesses III.",
  'mission.m8.sources': sources('m8'),

  'mission.m8.tut.temple.title': 'The temple of Amun',
  'mission.m8.tut.temple.text':
    'The Temple of Amun is under Great works. It rises in five stages and wants mud brick, limestone, granite, cedar and, at the last, gold, incense and linen. Begin it early, and cut limestone nearby: the work is long.',
  'mission.m8.tut.punt.title': 'Ships and journeys',
  'mission.m8.tut.punt.text':
    'Build an Expedition office under Town. Send a crew to Abu for granite at once, for the journey takes seven months, and ships to Punt for incense. Each journey needs workers, and bread and beer for the road.',
  'mission.m8.tut.obelisks.title': 'A pair of obelisks',
  'mission.m8.tut.obelisks.text':
    'The Pair of obelisks is under Great works too. Begin it while the temple is building: its shafts are of granite from Abu, and cedar is needed to raise them. Both works draw on the same crews and the same bread and beer.',

  // The great temple under its own name in this mission (designer's ruling 1 of the historians'
  // reports; `readAs` in src/content/missions/m8-waset.ts): the interface shows these three in place of
  // 'b.greatTemple', its description and its history note. The rules stay those of the great temple.
  'mission.m8.as.b.greatTemple': 'Temple of Amun',
  'mission.m8.as.b.greatTemple.d':
    "Amun's temple at Ipet-sut, enlarged in stages: a sanctuary, a hall of columns and gateway towers.",
  'mission.m8.as.b.greatTemple.h':
    'Ipet-sut, "the most select of places", is the temple now called Karnak: the main temple of Amun at Waset (Thebes). Building began there under Senusret I, about five centuries before Hatshepsut, and about thirty kings added to it. She set up two pairs of obelisks there and a shrine for the god\'s boat. The great hall of columns that stands there now was built nearly two centuries after her: the game draws the temple as it later came to look.',

  'partner.m8.north': 'The towns downriver',
  'partner.m8.south': 'The towns upriver',
  'exp.m8.abu': 'Abu (Elephantine)',
  'exp.m8.byblos': 'Byblos',
  'exp.m8.punt': 'Punt',
  'exp.m8.nubia': 'Nubia',
  'exp.m8.sinai': 'Sinai',
  'req.m8.opet.title': 'Bread and beer for the festival of Opet',
  'req.m8.opet.text':
    'In the second month of the flood season Amun, Mut and Khonsu go out in procession, and the whole city will watch from the bank. The temple asks for {n} measures of {good} for the feast. Send it before the time runs out, and linen will come in thanks.',

  'card.m8.crack.title': 'A crack in the stone',
  'card.m8.crack.text':
    'Word comes from the granite quarry near Abu: a crack has opened in a shaft that the stonecutters had almost freed from the rock. They must begin again on sound stone, and the crews have lost heart.',
  'card.m8.crack.o1': 'Send bread and beer for the crews',
  'card.m8.crack.o2': 'Send them new tools',
  'card.m8.crack.o3': 'Tell them to work faster',
  'card.m8.trees.title': 'Trees from Punt',
  'card.m8.trees.text':
    "Living myrrh trees that the king's ships carried home from Punt are to be shown to the people of Waset. The priests ask your town to mark the day.",
  'card.m8.trees.o1': 'Hold a feast with bread and beer',
  'card.m8.trees.o2': 'Burn incense before the god',
  'card.m8.trees.o3': 'Let the day pass',
  'card.m8.valley.title': 'The festival of the Valley',
  'card.m8.valley.text':
    'At the new moon the boats of the gods cross the river to the temples of the west bank, and families go over to the tombs of their dead with flowers, food and drink. The crews ask to go with them.',
  'card.m8.valley.o1': 'Give them the day, and bread and beer to take',
  'card.m8.valley.o2': 'Give them the day',
  'card.m8.valley.o3': 'Keep the crews at work',
};

/** What all three valleys say of themselves; each adds its own title, size and line. */
const valley = (id: string, own: { title: string; size: string; line: string; brief: string }) => ({
  [`mission.${id}.title`]: own.title,
  [`mission.${id}.place`]: 'A stretch of the Nile valley',
  [`mission.${id}.date`]: 'no single age',
  [`mission.${id}.size`]: own.size,
  [`mission.${id}.line`]: own.line,
  [`mission.${id}.brief`]: `${own.brief} Nothing is asked of you here and no year is the last: every building and every discovery is open, and the goals are a ladder to climb at your own pace, from a town to a royal city and each of the great works. The valley is lost only if its last people leave it, or if ma'at lies at its lowest for three months.`,
  [`mission.${id}.changed`]:
    "This valley is no real place and belongs to no single age. Everything the eight missions offer is open here at once, and the game mixes the things of many ages: in history the step pyramid of mission 4 is about twelve centuries older than the obelisks of mission 8.\nThe shaduf is offered here and in no mission. It appears in Egypt in the New Kingdom, and its pictures are later than Hatshepsut's time.\nStone, metal, cedar and incense come by expedition, as in the missions; the river traders deal in everyday goods.",
  [`mission.${id}.sources`]: sources(id),
  [`mission.${id}.after`]:
    'In this game a town lives by its granaries and by the peace among its people. The valley is still there, and the river will rise again next year. Begin again whenever you like.',
});

const FREE: Record<string, string> = {
  ...valley('free-small', {
    title: 'The small valley',
    size: 'Small valley',
    line: 'A short stretch with its wide bank to the west: room for a city, and soon known by heart.',
    brief:
      'A short, quiet stretch of the valley, with the wider plain on the west bank and stone in the desert behind.',
  }),
  ...valley('free-medium', {
    title: 'The wide valley',
    size: 'Wide valley',
    line: 'A broad plain on the east bank and good fields across the river: room for a large city.',
    brief:
      'A wide stretch of the valley, with a broad plain on the east bank and good fields across the river.',
  }),
  ...valley('free-large', {
    title: 'The great valley',
    size: 'Great valley',
    line: 'The longest valley, with broad banks on both sides: room for a royal city and every great work.',
    brief: 'The longest and widest valley, with broad plains on both banks and stone in the desert behind.',
  }),

  'partner.free.north': 'The towns downriver',
  'partner.free.south': 'The towns upriver',
  'exp.free.sinai': 'Sinai',
  'exp.free.abu': 'Abu (Elephantine)',
  'exp.free.nubia': 'Nubia',
  'exp.free.byblos': 'Byblos',
  'exp.free.punt': 'Punt',
};

/** English text of missions 7 and 8 and of the valleys for free building. */
export const TEXT: Readonly<Record<string, string>> = { ...M7, ...M8, ...FREE };
