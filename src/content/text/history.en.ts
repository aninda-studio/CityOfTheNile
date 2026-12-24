// SPDX-License-Identifier: GPL-3.0-or-later
//
// The history notes: what is known about each thing the game shows, in one to three plain sentences
// for a reader who knows nothing of Egypt. Keys: 'b.<building>.h', 'disc.<discovery>.h',
// 'good.<good>.h', and 'note.<subject>' for the general notes and the headings of the source list.
//
// Every sentence rests on the research in docs/research; docs/design/notes/history-notes.md names
// the section behind each note and what was left out. The rules these notes keep, which
// tests/unit/content/history.test.ts checks where a machine can:
//  - say what is known and, where it matters, what is uncertain or the game's own invention;
//  - the king is "the king"; values are reckoned in grain; a date before our era carries "c.";
//  - no discovery is given a date, because the research found none it could stand behind;
//  - nothing from the list of myths in docs/research/egypt/08-sites-gazetteer-and-pitfalls.md.

export const TEXT: Readonly<Record<string, string>> = {
  // ---- buildings: homes and food
  'b.house.h':
    "Ordinary homes were of sun-dried mud brick, with a flat roof used for sleeping, storage and cooking. Most stood on the plain and now lie under later towns. What is known comes mainly from three towns founded by the state at the desert's edge, none of them typical.",
  'b.granary.h':
    'Grain was collected as tax or rent, kept in granaries and paid out again as rations. A full granary could carry a town through a poor flood, as long as order held. Real granaries were brick silos; rows of domed ones, shaped like beehives, are known.',
  'b.fishery.h':
    "The river fed people long before anyone farmed beside it. In the earliest farming villages found in Egypt most of the animal bones are of fish, and some three thousand years later dried fish was still part of a workman's pay.",
  'b.garden.h':
    'Onions, garlic, leeks, lettuce, lentils and beans went with the daily bread. Grain grew on the water the flood left in the soil, but a garden needs water all year. Before the shaduf, that water was carried in buckets hung from a yoke across the shoulders.',
  'b.pasture.h':
    "Cattle were kept first for work: they drew the plough and trod the grain out of the ear on the threshing floor. Beef was food for feasts and offerings. Herds grazed the plain for eight or nine months of the year and moved to the river banks or the desert's edge when the flood came.",
  'b.dateGrove.h':
    'Date palms grew on the river banks, the highest ground of the plain, among the villages and gardens. Dates were a staple food.',
  'b.huntersCamp.h':
    'Farming did not replace the older way of life. Crops and herds were added to hunting, fishing and fowling, and wild food stayed in the diet ever after. Ducks and geese came to the marshes in great flocks on their yearly journeys.',
  'b.bakery.h':
    "Bread and beer were the daily food and the usual wage, and both begin with grain, so baking and brewing went together. The builders' town at Giza had bakeries and royal granaries. Its heavy clay bread pots lie there broken in hundreds of thousands of pieces.",

  // ---- buildings: water
  'b.well.h':
    "Away from the river, water came from a well or was carried. At the city of Akhetaten (Amarna) wells stood in the yards of officials' houses and in open spaces shared by the smaller houses. The tomb-builders' village near Waset (Thebes) had no well of its own: carriers kept it supplied.",
  'b.nilometer.h':
    "A nilometer measured how high the flood rose. The one at Abu (Elephantine) was a stairway down the bank with level marks, and it saw the flood before any other in Egypt. The readings served to reckon the harvest and set the tax; the forecast is the game's own device.",
  'b.shaduf.h':
    "A shaduf is a pole on a pivot, with a bucket at one end and a weight at the other, that lifts water a little over a metre. It appears in Egypt in the New Kingdom, the age of the great temples, and its pictures are later than Hatshepsut's time. It watered gardens and plots on the banks, not grain fields.",

  // ---- buildings: materials
  'b.reedCutter.h':
    'Reeds and papyrus grew thick in the marshes. They were twisted into rope and woven into mats and baskets, and papyrus stems were bundled into light boats. The huts of the first farmers were probably of posts and matting: only post-holes and pits survive.',
  'b.brickyard.h':
    'Mud brick was the building material of Egypt: river mud mixed with chopped straw, shaped in an open wooden mould and dried in the sun. Houses, granaries, town walls and palaces were built of it. Stone was kept for tombs and temples, and for a long time not even for those.',
  'b.woodcutter.h':
    "Egypt's own trees, such as acacia, tamarisk and sycomore fig, give short, knotty timber. It served for tools, furniture, coffins and small boats. Long, straight beams had to be brought from abroad.",
  'b.quarry.h':
    'Limestone was cut with copper chisels and saws, and ordinary blocks were quarried as close to the building as possible. Granite was pounded away with balls of dolerite, a harder stone, and sawn or drilled with copper tools fed with sand, which did the cutting.',

  // ---- buildings: crafts
  'b.potter.h':
    'Pots were the containers of daily life: beer jars, bread moulds, cooking pots and storage jars. Everyday wares were made of Nile mud, which fires red-brown, and baked in kilns fuelled with dung, chaff and scrub.',
  'b.weaver.h':
    'Almost all clothing was linen, woven from flax and usually left undyed. Weaving was typical work for women, and women sold cloth at market. Linen was also a common means of payment.',
  'b.papyrusMaker.h':
    'Papyrus is a tall plant of the marshes. Its pith was sliced, laid in two crossed layers, beaten and dried into sheets for writing. The oldest written papyri yet found are the logbook of a boat crew that carried stone for the Great Pyramid.',
  'b.coppersmith.h':
    'The working metal of the pyramid age was copper hardened with arsenic. Its ore came from the Eastern Desert and Sinai and was smelted over charcoal. Copper chisels, saws and drills cut wood and stone, while flint blades stayed in daily use beside them.',
  'b.goldsmith.h':
    'Gold came from mines in the Eastern Desert and in Nubia, to the south. Goldsmiths made collars, amulets and ornaments, set with stones such as carnelian and turquoise.',

  // ---- buildings: storage and movement
  'b.storehouse.h':
    'Goods were collected as tax or rent, stored, and paid out again as rations: historians call this redistribution. Great temples had rows of vaulted brick storerooms. Those around one royal temple at Waset (Thebes) still stand.',
  'b.market.h':
    'Goods changed hands for goods, with no coins: a price could be reckoned in grain or metal and paid in whatever the buyer had. Scenes of such barter are first carved in tombs of the Old Kingdom, the age of the pyramids. For earlier times there is neither picture nor text, so an earlier market is a guess.',
  'b.dock.h':
    "The river carried almost everything. Boats went north with the current and sailed south on the wind, and the Egyptian word for 'riverbank' also meant 'marketplace'. A boat crew's logbook from the reign of Khufu tells of a harbour at Giza where stone for his pyramid was landed.",
  'b.ferry.h':
    "The river in the valley is 800 to 1,000 metres wide, and it was Egypt's great road as well as a barrier. People travelled it in light skiffs of bundled papyrus and in wooden boats. The ferry landing itself is the game's own device.",

  // ---- buildings: civic
  'b.townCentre.h':
    "The town centre is the game's own device: a first store and gathering place for a new settlement. Real villages stood on the river bank or on mounds, above the ordinary flood. A few towns founded by kings were planned, with straight rows of houses inside a wall.",
  'b.scribes.h':
    'Scribes filled every office: they measured the fields with knotted ropes, reckoned the harvest and kept the accounts. By one much-quoted estimate only about one person in a hundred could read. The first writing was short: labels, seals and the names of years.',
  'b.school.h':
    "Boys meant for office learned to write in a 'house of instruction' attached to a palace, temple or office. They copied classic texts for years; one of them mocks every trade except the scribe's. Such schools are known from the Middle Kingdom, some centuries after the great pyramids.",
  'b.court.h':
    'Disputes over debts, hired donkeys, inheritance and theft went before a council of local notables. Both sides spoke for themselves, women as well as men, and the court used oaths, witnesses and written records. Most of the evidence comes from one village of the New Kingdom.',
  'b.physician.h':
    "Physicians served the palace, the great estates and the work gangs. Healing joined remedies to spells, for the Egyptians did not separate medicine from magic. Medical texts survive on papyrus, and the records of one tomb-builders' crew note a man let off work to make remedies.",
  'b.guardPost.h':
    'Stores and tombs needed guarding. Papyri of c. 1100 BC record an official inspection of royal tombs at Waset (Thebes) that found some of them robbed. Policing fell to patrolmen called Medjay, a name that first belonged to a desert people of Nubia.',
  'b.expeditionOffice.h':
    'Copper, gold, fine stone, cedar and incense did not come through markets. The king sent expeditions for them, some as large as armies. One quarrying expedition of the twelfth century BC numbered 8,368 men, and its own inscription records that 900 of them died.',

  // ---- buildings: religion and burial
  'b.shrine.h':
    'Religion began at home and in the village, with wall niches, images of protecting gods and small local shrines. Ordinary people did not go inside the great temples. They prayed at the gates and met the god when the statue was carried out at festivals.',
  'b.temple.h':
    "A temple was the house of a god, not a hall for worshippers. Each day priests washed, dressed and fed the god's statue, and the food then went to the staff as pay. Temples also owned fields, herds, boats and workshops, and stored and gave out grain on the state's behalf.",
  'b.cemetery.h':
    'The dead were usually buried in the dry desert at the edge of the valley. Most people had a simple grave: at the city of Akhetaten (Amarna) ordinary people lay in pits, wrapped in cloth and a mat. Tombs fill our picture of Egypt because the desert preserved them while towns on the wet plain decayed.',

  // ---- great works
  'b.mastaba.h':
    'A mastaba is a flat-topped tomb shaped like a bench. The first were of mud brick, and most stayed so even after building in stone began. Officials of the first kings built theirs at Saqqara.',
  'b.whiteWalls.h':
    "Inebu-hedj, 'White Walls', was the first name of the city later called Memphis, where the valley meets the Delta. Tradition credits its founding to a king called Menes. The early city has not been found, so the walls shown in the game are imagined.",
  'b.stepPyramid.h':
    "The Step Pyramid of King Djoser at Saqqara was Egypt's first pyramid. It began as a square, flat-topped tomb of stone and was enlarged, then built over with four steps and at last with six; some of these stages are inferred. The official Imhotep is credited with it, but no text of his time says who designed it.",
  'b.pyramid.h':
    'The Great Pyramid of King Khufu at Giza (c. 2570 BC) holds about 2.3 million blocks, laid in about 26 years: by one estimate, some 240 a day. Sledges, ropes, levers and ramps of some kind were used, and half the stone rose less than 30 metres. How the highest courses were raised is not known, and the game shows one plain ramp.',
  'b.sunTemple.h':
    'Kings of the Fifth Dynasty, in the generations after the great pyramids, built temples to the sun god Ra. Six or seven were built and only two have been found. One of them had an altar of alabaster blocks and an obelisk on a high base, built of masonry and not cut from one stone.',
  'b.greatTemple.h':
    "The game's great temple follows that of Hatshepsut, a woman who ruled as king, at Deir el-Bahari opposite Waset (Thebes). It rises in three terraces joined by ramps against a cliff, nearly all of limestone, and was about thirteen years in building. Who designed it is not known.",
  'b.rockTomb.h':
    'Governors were buried in their own provinces, in tombs cut into the rock. Later the kings gave up pyramids for hidden tombs cut into a desert valley opposite Waset (Thebes), and used it for nearly 500 years. Tomb robbery was a real danger, recorded in the papers of the courts.',
  'b.obelisks.h':
    'An obelisk is a single shaft of granite from the quarries at Aswan. Hatshepsut set up two pairs at the temple of Karnak; one still stands, about 30 metres tall, and the inscription on its base says the work in the quarry took seven months. No Egyptian record explains how an obelisk was set upright.',

  // ---- discoveries (no dates: the research found none it could stand behind)
  'disc.nilometer.h':
    'A stone carved with the annals of the early kings gives the height of the flood for each year, back to the first of them. Several gauges were in use along the river, not one. The readings told officials what harvest, and so what tax, to expect.',
  'disc.recordKeeping.h':
    'Egyptian writing began small, as labels, seals and the names of years, used to keep track of goods. Continuous texts came later. With writing came accounts, a treasury and the counting of herds for tax every second year.',
  'disc.pottersWheel.h':
    "Egyptian potters first built their pots by hand and later turned them on a wheel. The research behind this game found no firm date for the wheel's arrival, so none is given. One god, Khnum, was said to shape people on a potter's wheel.",
  'disc.brickMoulds.h':
    'A brick mould is an open wooden frame. Mud mixed with chopped straw is pressed into it, the frame is lifted away and the brick dries in the sun. Because moulded bricks are all one size, they can be laid quickly in long, even courses.',
  'disc.copperTools.h':
    'Copper tools were in use in quantity under the first kings, well before the pyramids. Chisels, saws and drills of copper, helped by sand, cut wood and soft stone. Flint knives and sickle blades stayed in use beside them.',
  'disc.oxPlough.h':
    'The Egyptian plough was a light wooden scratch-plough drawn by a team of oxen, with one man guiding it and another leading the animals; it never changed. Seed was thrown by hand on to the soil the flood had left wet. No date for its first use was found, so none is given.',
  'disc.granaryDesign.h':
    "The earliest villages seem to have kept their grain in pits. Later towns had brick silos, and rows of domed bins shaped like beehives are known. No ancient figure for how much stored grain spoiled has been found: the game's rates are its own.",
  'disc.stoneMasonry.h':
    'For centuries the kings built in mud brick. Building in cut stone on a great scale begins with the Step Pyramid at Saqqara, called the earliest colossal stone building in Egypt, though a stone enclosure near it may be older.',
  'disc.sledge.h':
    'Heavy loads were dragged on wooden sledges; wheels played almost no part in haulage. A scene in one tomb shows 172 men hauling a huge statue while water is poured on the sand before the sledge. A modern study found that wetting sand stiffens it and can cut the pull needed by as much as half.',
  'disc.ramps.h':
    'Remains of ramps survive at several quarries and building sites, and ramps of some kind were used on the pyramids. Their layout is another matter. A straight ramp, a zigzag, a spiral and a ramp inside the pyramid have all been proposed, and none is proven for the upper courses.',
  'disc.plankBoats.h':
    'Light craft were made of bundled papyrus; larger hulls were of wood, built shell first, with planks joined edge to edge and lashed together with rope. A ship of cedar buried in pieces beside the Great Pyramid, 43 metres long, shows the method. No date for the first plank boat was found, so none is given.',
  'disc.weights.h':
    'With no coins, prices were stated in fixed weights of metal and measures of grain, and then paid in goods. One coffin was paid for with copper, a pig, two goats and two logs. Honest scales mattered: tampering with the scales or the grain measure was among the wrongs the dead had to deny before the gods.',
  'disc.medicine.h':
    'Egyptian medical texts survive on papyrus. One sets out injuries in order from the head downward, each with an examination, a diagnosis and a plain verdict: to treat, to struggle with, or not to be treated. Remedies and spells were used together.',
  'disc.starCalendar.h':
    'The Egyptian year had 365 days: twelve months of thirty days, in three seasons, and five days over. The new year was meant to begin when the star Sirius first rose again at dawn, which announced the flood. With no leap year the calendar slowly drifted, so farmers followed the river and clerks the calendar.',
  'disc.shaduf.h':
    "Before the shaduf, water reached higher ground only in buckets carried on a yoke. The shaduf appears in Egypt in the New Kingdom, and its pictures are later than Hatshepsut's time; a far older picture comes from Mesopotamia. First shown is not first used: when Egyptians took it up is not known.",
  'disc.bronze.h':
    "Bronze is copper mixed with tin, which Egypt had to import. It is known in Egypt from the Middle Kingdom but became the main working metal only in the New Kingdom, long after the pyramids were built. The pyramid builders' tools were of copper hardened with arsenic.",

  // ---- goods
  'good.grain.h':
    "The grains of Egypt were emmer, an old kind of wheat, for bread, and barley for beer. Seed was sown on the wet soil as the flood drew back, and the crop was ripe three to four months later with no further watering. So this summer's flood decided next year's food.",
  'good.fish.h':
    "Fish were plentiful in every season: Nile perch, catfish, mullet and others. Split and dried in the sun, they kept, and were given out as part of workmen's pay.",
  'good.vegetables.h':
    'Onions, garlic, leeks, lettuce, lentils and beans were the everyday relish with bread. They grew in small plots that needed water all year.',
  'good.meat.h':
    "Beef was for feasts and offerings. Ordinary households ate pork, goat and fowl now and then. The game's meat stands for all of these.",
  'good.dates.h':
    'Dates were a staple food. The palms grew on the high river banks, among the villages and gardens.',
  'good.rations.h':
    'Wages were paid in food: a measure of grain each month, or so many loaves and jugs of beer a day. In year 29 of Ramesses III, in the twelfth century BC, the royal tomb-builders stopped work when their grain was more than half a month late. It is the earliest stoppage of work on record.',
  'good.reeds.h':
    'Reeds and papyrus from the marshes were twisted into rope and woven into mats, baskets and sandals. The simplest huts were of posts and matting.',
  'good.mudbrick.h':
    'Bricks of river mud and chopped straw, shaped in a mould and dried in the sun, not fired. Nearly everything was built of them, from huts to palaces: the whole city of Akhetaten (Amarna) was brick.',
  'good.wood.h':
    'Local wood came from acacia, tamarisk and sycomore fig: short, knotty timber, good for tools, furniture and small boats but not for long beams.',
  'good.limestone.h':
    'Ordinary blocks were quarried as near the building as possible. The fine white limestone for the smooth outer casing of the Great Pyramid came by boat from Tura, about 10 km away.',
  'good.granite.h':
    'Red granite came from Aswan, more than 900 km upriver from Giza, and travelled by barge. It was used in the burial chamber of the Great Pyramid in blocks of 25 to 80 tonnes, and obelisks were cut from it in one piece. In the game an expedition fetches it from Abu (Elephantine), the island beside the quarries.',
  'good.copper.h':
    'Copper ore was mined in the Eastern Desert and in Sinai and smelted with charcoal. Copper was the working metal of the pyramid age. In later records prices are stated as weights of copper, though payment was made in goods.',
  'good.pottery.h':
    "Fired clay jars, bowls and bread moulds, needed by every household. In the builders' town at Giza broken bread pots lie in hundreds of thousands of pieces.",
  'good.flax.h':
    'Flax was a winter field crop, grown on flooded land like the grain. Its stems give the fibre for linen and rope, and its seed gives oil.',
  'good.linen.h':
    'Linen, woven from flax, clothed almost everyone, in grades from coarse cloth to a fine, nearly transparent weave. Cloth was also a common means of payment.',
  'good.papyrus.h':
    'Sheets made from the pith of the papyrus plant, written on with brush and ink: black, with red for headings and totals. Notes, receipts and school exercises were also written on potsherds and flakes of stone.',
  'good.tools.h':
    'Chisels, saws, adzes and drills of copper, with wooden mallets, stone hammers and sand as the cutting grit. No iron tools were in use when the pyramids were built.',
  'good.jewellery.h':
    'Collars, amulets and ornaments of gold, set with stones such as carnelian and turquoise. Cheaper pieces used faience, a glazed blue-green material made from crushed quartz.',
  'good.cedar.h':
    'Egypt's own trees give only short timber, so long beams and ship planks of cedar came by sea from Lebanon. The annals of King Sneferu record forty shiploads of conifer wood, and the ship buried beside the Great Pyramid is of cedar.',
  'good.incense.h':
    'Incense and myrrh are tree resins, burnt before the gods. They came from Punt, a land reached by ship on the Red Sea. Where Punt lay is still uncertain: most scholars place it in Africa south-east of Egypt, around the Horn of Africa.',
  'good.gold.h':
    'Gold was mined in the Eastern Desert and in Nubia, to the south, by crushing and washing quartz rock. It paid for wars and went to foreign courts as royal gifts. For much of the New Kingdom gold was reckoned at twice the worth of silver, which Egypt had to import.',

  // ---- general notes
  'note.flood':
    'Each summer, rains over the highlands of Ethiopia swelled the river. It began to rise in early June, peaked in early September and then drew back, leaving the fields wet and ready to sow. The timing was regular; the height was not. The Egyptians did not know the cause: they held that a god released the flood, and that offerings and a just king brought good ones. In the game, as in nature, the river does not answer prayer.',
  'note.floodNames':
    'The names of the flood heights follow Pliny, a Roman writer of the first century AD: 12 cubits famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight. He does not say where his gauge stood, and he wrote more than two thousand years after the pyramids. The game uses his words as its own scale, at every place and date.',
  'note.forecast':
    "The forecast is the game's own device. In history, nilometers recorded how high the river rose, and officials used the height to reckon the coming harvest and the tax. What people could count on was the season, which hardly changed from year to year.",
  'note.land':
    "Most people expect a valley to be lowest beside its river. The plain of the Nile is the other way round. The river built up its own banks, so the banks are the highest ground; the fields lie in lower basins behind them; and the wettest hollows are far from the river, at the desert's foot. That is why the villages stood on the banks.",
  'note.homes':
    "The ladder of five homes is the game's simplification. In Egypt a household's standing came from office and the king's favour, not from the goods it was supplied with. The spread was wide: in one planned town the largest houses were 20 to 50 times the size of the smallest, depending on the account.",
  'note.labour':
    'The great works were built by Egyptians in named gangs, housed, paid and fed by the state: never by slaves. Skilled men worked all year, and others served in turns, as a duty owed by almost everyone below the rank of official. It is thought that many farmers served while their fields lay under water. The duty was a burden: some fled it and were punished.',
  'note.value':
    "Egypt had no coins until late in its history. Value was reckoned against grain and weights of metal and paid in goods, and wages were rations. The game reckons every good against grain: 'worth 12 measures of grain'. Scholars describe a mixed economy, with barter between households beside the great stores; the game shows mostly the stores.",
  'note.maat':
    "Ma'at meant truth, justice and right order, pictured as a goddess wearing a feather. Upholding it was the king's duty: to supply the gods, judge fairly, feed the people and guard the borders. It was an ideal, not a code of law, and nobody in Egypt gave it a number. The number in the game is the game's own measure, built from those duties.",
  'note.music':
    'No melody of ancient Egypt survives: no written music is known, and nobody knows what was played. The music of the game is an evocation, made with the kinds of instrument that tomb scenes and finds show, such as the harp, the flute, the drum and the sistrum, a sacred rattle. It claims nothing about how Egyptian music sounded.',

  // ---- the list of sources on the About screen (src/content/sources.ts)
  'note.sources.intro':
    'These are the works that were opened and read for the history in this game, most of them online in December 2026. Many are encyclopaedia articles, not works of scholarship, and some standard books were consulted only from memory and are not listed. Where the reading left a point in doubt, the game says so or leaves it out.',
  'note.sources.wikipedia': 'Wikipedia, the free encyclopedia, articles in English read in December 2026: {titles}.',
  'note.sources.river': 'The river, the flood and the farming year',
  'note.sources.early': 'From the first farmers to the age of the pyramids',
  'note.sources.later': 'The Middle and New Kingdoms',
  'note.sources.economy': 'Work, pay, crafts and trade',
  'note.sources.society': 'Society, belief and daily life',
  'note.sources.monuments': 'Great works and how they were built',
  'note.sources.places': 'Places, names and common mistakes',
};
