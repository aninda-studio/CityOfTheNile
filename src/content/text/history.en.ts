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
//  - nothing the research marks "(unverified)" is stated as fact;
//  - the king is "the king"; values are reckoned in grain; a year before our era carries "c.";
//  - no discovery is given a date, because the research found none it could stand behind;
//  - nothing from the list of myths in docs/research/egypt/08-sites-gazetteer-and-pitfalls.md.

export const TEXT: Readonly<Record<string, string>> = {
  // ---- buildings: homes and food
  'b.house.h':
    "Ordinary homes were of sun-dried mud brick, with a flat roof used for sleeping, storage and cooking. Most stood on the plain and now lie under later towns, so what is known comes mainly from three towns founded by the state at the desert's edge, none of them typical.",
  'b.granary.h':
    'Under the kings, long after the first villages, grain was collected as tax or rent, kept in granaries and paid out again as rations. A full granary could carry a town through a poor flood, as long as order held. Real granaries were brick silos; rows of domed ones, shaped like beehives, are known from the Middle Kingdom.',
  'b.fishery.h':
    "The river fed people long before anyone farmed beside it. At the earliest farming sites found in Egypt most of the animal bones are of fish, and more than three thousand years later dried fish was still part of a workman's pay. Fish were plentiful in every season; that the catch is best during the flood is the game's own rule.",
  'b.garden.h':
    "Gardens lay on the high river banks, beside the villages, and vegetables were part of some workmen's pay. Grain grew on the water the flood left in the soil, but garden plots on higher ground had to be watered by hand. Before the shaduf, that meant buckets hung from a yoke across the shoulders.",
  'b.pasture.h':
    "Cattle drew the plough, threshed the grain and gave milk and meat. In the builders' town at Giza the excavators found bones of cattle, sheep and goats, enough by their own reckoning to feed several thousand people. Herds grazed the plain for eight or nine months of the year and moved to the river banks or the desert's edge when the flood came.",
  'b.dateGrove.h':
    "Date palms grew on the river banks, the highest ground of the plain, among the villages and gardens. Before about 2000 BC the finds speak of single palms and small clumps, not of groves, so a grove in an earlier town is the game's own idea. So is the rule that a palm bears in the harvest season, and only two years after planting.",
  'b.huntersCamp.h':
    'Farming did not replace the older way of life: crops and herds were added to fishing, fowling, hunting and gathering. Ducks and geese came to the marshes in great flocks on their yearly journeys, and even the hippopotamus was eaten.',
  'b.bakery.h':
    "Bread and beer were the daily food and the usual wage, and both begin with grain, so baking and brewing went together. The builders' town at Giza had bakeries and royal granaries. Its heavy clay bread pots lie there broken in hundreds of thousands of pieces.",

  // ---- buildings: water
  'b.well.h':
    "Away from the river, water came from a well or was carried. At the city of Akhetaten (Amarna) wells stood in the yards of officials' houses and in open spaces shared by the smaller houses. The tomb-builders' village near Waset (Thebes) relied on water-carriers: its main well was half an hour's walk away.",
  'b.nilometer.h':
    "A nilometer measured how high the flood rose. The one at Abu (Elephantine) was a stairway down the bank with level marks, and it saw the flood before any other in Egypt. The readings served to reckon the harvest and set the tax; the forecast is the game's own device.",
  'b.shaduf.h':
    "A shaduf is a pole on a pivot, with a bucket at one end and a weight at the other, that lifts water more than a metre. It appears in Egypt in the New Kingdom, the age of the great temples, and its pictures are later than Hatshepsut's time. It watered gardens and plots on the banks, not grain fields; the game lets it keep a field damp as well, which is a simplification.",

  // ---- buildings: materials
  'b.reedCutter.h':
    'Reeds and papyrus grew in the marshes. Reed matting had many uses: the huts of one early village were probably of posts and matting, and at the city of Akhetaten (Amarna) ordinary people were buried wrapped in cloth and a mat. Under the Step Pyramid, rooms are lined with blue tiles that imitate it.',
  'b.brickyard.h':
    'Mud brick was the building material of Egypt: river mud mixed with chopped straw, shaped in an open wooden mould and dried in the sun. Houses, granaries, town walls and palaces were built of it. Stone was kept for tombs and temples, and for a long time not even for those.',
  'b.woodcutter.h':
    'The trees of the valley were acacia, sycamore fig, tamarisk, willow and palms. Timber for great works was fetched from abroad: the annals of one king of the pyramid age record forty shiploads of conifer wood.',
  'b.quarry.h':
    'Limestone was cut with copper chisels and saws, and ordinary blocks were quarried as close to the building as possible. Granite was pounded away with balls of dolerite, a harder stone, and sawn or drilled with copper tools fed with sand, which did the cutting.',

  // ---- buildings: crafts
  'b.potter.h':
    'Pots were the containers of daily life: beer jars, bread moulds, cooking pots and storage jars. Everyday wares were made of Nile mud, which fires red-brown, and baked in kilns fuelled with dung, chaff and scrub.',
  'b.weaver.h':
    'Almost all clothing was linen, woven from flax and usually left undyed. Women sold cloth at market, and linen was a common means of payment. The first known signs of weaving in Egypt come from its earliest farming sites.',
  'b.papyrusMaker.h':
    'Papyrus is a tall plant of the marshes. Its pith was sliced, laid in two crossed layers, beaten and dried into sheets for writing. The oldest written papyri yet found are the logbook of a boat crew that carried stone for the Great Pyramid.',
  'b.coppersmith.h':
    'The working metal of the pyramid age was copper hardened with arsenic. Its ore came from the Eastern Desert and Sinai and was smelted over charcoal. Copper chisels, saws and drills cut wood and stone, and flint tools stayed in use beside them.',
  'b.goldsmith.h':
    'Gold came from mines in the Eastern Desert and in Nubia, to the south. Goldsmiths made collars, amulets and ornaments, set with stones such as carnelian and turquoise.',

  // ---- buildings: storage and movement
  'b.storehouse.h':
    "Goods were collected as tax or rent, stored, and paid out again as rations: historians call this redistribution. The king had a treasury under a high official, and temples collected and gave out grain on the state's behalf. Beside the great stores there was real barter between households.",
  'b.market.h':
    'Goods changed hands for goods, with no coins: a price could be reckoned in grain or metal and paid in whatever the buyer had. Scenes of such barter are first carved in tombs of the Old Kingdom, the age of the pyramids. For earlier times there is neither picture nor text, so an earlier market is a guess.',
  'b.dock.h':
    "The river carried almost everything. Boats went north with the current and sailed south on the wind, and the Egyptian word for 'riverbank' also meant 'marketplace'. A boat crew's logbook from the reign of Khufu tells of a harbour at Giza where stone for his pyramid was landed.",
  'b.ferry.h':
    "The river in the valley is about 800 to 1,000 metres wide. It was a barrier and at the same time Egypt's great road. There were no paved roads in the valley; the oldest one known led from a desert quarry to a lake shore. On land everything went on people's backs, on donkeys or on sledges. The ferry landing itself is the game's own device.",

  // ---- buildings: civic
  'b.townCentre.h':
    "The town centre is the game's own device: a first store and gathering place for a new settlement. Real villages stood on the high river banks. One town founded by a king of the Middle Kingdom was planned, with rows of houses inside a wall and another wall between rich and poor.",
  'b.scribes.h':
    'Scribes filled every office: they measured the fields with knotted ropes, reckoned the harvest and kept the accounts. By one much-quoted estimate only about one person in a hundred could read. The earliest writing yet found is short: labels and seals on goods, and the names of years.',
  'b.school.h':
    "Boys meant for office learned to write in a 'house of instruction' attached to a palace, temple or office. They copied classic texts for years; one of them mocks every trade except the scribe's. Standard histories place such schools in the Middle Kingdom, some centuries after the great pyramids; we could not re-read them.",
  'b.court.h':
    "Disputes over debts, hired donkeys, inheritance and theft went before a council of local notables. Both sides spoke for themselves, women as well as men, and the court used oaths, witnesses and written records. Much of the evidence comes from the tomb-builders' village of the New Kingdom.",
  'b.physician.h':
    "Standard works say that physicians served the palace, the great estates and the work gangs; we could not check them. Healing joined remedies to spells, for the Egyptians did not separate medicine from magic. Medical texts survive on papyrus, and the records of one tomb-builders' crew note a man let off work to make remedies.",
  'b.guardPost.h':
    "Stores and tombs needed guarding. A papyrus of c. 1100 BC records an official inspection of royal tombs at Waset (Thebes), which found one king's tomb robbed and the private tombs disturbed. Policing fell to patrolmen called Medjay, a name that first belonged to a desert people of Nubia.",
  'b.expeditionOffice.h':
    'Copper, gold, fine stone, cedar and incense were not bought at a market: the king sent expeditions for them, some as large as armies. One quarrying expedition of the twelfth century BC numbered 8,368 men, and its own inscription records that 900 of them died.',

  // ---- buildings: religion and burial
  'b.shrine.h':
    'Religion began at home and in the village, with wall niches, images of protecting gods and small local shrines. Ordinary people did not go inside the great temples. They prayed at the gates and met the god when the statue was carried out at festivals.',
  'b.temple.h':
    "A temple was the house of a god, not a hall for worshippers. Each day priests washed, dressed and fed the god's statue, and the food then went to the staff as pay. Temples also owned fields, herds, boats and workshops, and stored and gave out grain on the state's behalf.",
  'b.cemetery.h':
    'Most people had a simple grave. At the city of Akhetaten (Amarna) ordinary people lay in pits, wrapped in cloth and a mat, and only 40 of 381 graves held a wooden coffin. Tombs fill our picture of Egypt because they stood in dry desert, while the towns lay on the wet plain.',

  // ---- great works
  'b.mastaba.h':
    'A mastaba is a flat-topped tomb shaped like a bench. The early ones were of mud brick, and most stayed so even after building in stone began; large stone ones came later. The Step Pyramid itself began as a square mastaba of stone.',
  'b.whiteWalls.h':
    "Standard histories give Inebu-hedj, 'White Walls', as the first name of the city later called Memphis, where the valley meets the Delta. Tradition credits its founding to a king called Menes. The early city has not been found, so the walls shown in the game are imagined.",
  'b.stepPyramid.h':
    "The Step Pyramid of King Djoser at Saqqara was Egypt's first pyramid. It began as a square, flat-topped tomb of stone and was enlarged, then built over with four steps and at last with six; some of these stages are inferred. The official Imhotep is credited with it, but no text of his time says who designed it.",
  'b.pyramid.h':
    'The Great Pyramid of King Khufu at Giza (c. 2570 BC) holds about 2.3 million blocks, laid in about 26 years: a rough sum gives some 240 a day. Sledges, ropes, levers and ramps of some kind were used, and half the stone rose less than 30 metres. How the highest courses were raised is not known, and the game shows one plain ramp.',
  'b.sunTemple.h':
    'Kings of the Fifth Dynasty, in the generations after the great pyramids, built temples to the sun god Ra. As many as six or seven were built, and only two have been found. One of them had an altar of alabaster blocks and an obelisk on a high base, built of masonry and not cut from one stone.',
  'b.greatTemple.h':
    'The great temples of the New Kingdom grew by stages: a sanctuary, a hall of columns in front of it and gateway towers before that, each king adding to the last. The temple of Amun at Ipet-sut (Karnak) in Waset (Thebes) was begun under Senusret I and enlarged by about thirty kings; its great hall of columns is of the thirteenth century BC. The game raises such a temple in a single reign: a simplification.',
  'b.rockTomb.h':
    'Governors of the late Old Kingdom and of the divided age after it were buried in decorated tombs cut into the cliffs of their own districts. Some six centuries later, by the standard histories, the kings gave up pyramids for hidden tombs cut in a desert valley opposite Waset (Thebes). The men who cut and painted those tombs lived in a village of their own, and court papers record tomb robbery.',
  'b.obelisks.h':
    'An obelisk is a tall shaft cut from one piece of stone; no Egyptian record explains how one was set upright. Hatshepsut set up two pairs at Ipet-sut (Karnak): one of the second pair still stands, about 30 metres tall, and the inscription on its base gives seven months for the quarry work. By the inscription on the base, their upper parts were of electrum, a natural mix of gold and silver; the game uses gold.',

  // ---- discoveries (no dates: the research found none it could stand behind)
  'disc.nilometer.h':
    'A stone carved with the annals of the early kings gives the height of the flood year by year, from the first line of kings onward. Several gauges were in use along the river, not one. The readings told officials what harvest, and so what tax, to expect.',
  'disc.recordKeeping.h':
    'The earliest Egyptian writing yet found is short: labels and seals on goods, and the names of years. The oldest written papyri yet found are centuries later, from the reign of Khufu, who built the Great Pyramid. With records came a treasury and a count of the herds for tax, usually every second year.',
  'disc.pottersWheel.h':
    "Egyptian potters first built their pots by hand and later turned them on a wheel. The research behind this game found no firm date for the wheel's arrival, so none is given. One god, Khnum, was said to shape people on a potter's wheel.",
  'disc.brickMoulds.h':
    "A brick mould is an open wooden frame. Mud mixed with chopped straw, which stops it cracking, is pressed into the frame, the frame is lifted away and the brick dries in the sun. House bricks were roughly 30 by 15 by 8 centimetres, and those for the state's works were larger.",
  'disc.copperTools.h':
    'Copper was in use in Egypt before the first kings: copper adzes have been found in a village of that time in the north. By the pyramid age masons had copper chisels, saws and drills, used with sand as the cutting grit. Flint tools stayed in use beside them.',
  'disc.oxPlough.h':
    'The Egyptian plough was a wooden scratch-plough drawn by a team of oxen, with one man guiding it and another driving the animals with a stick; it never changed. Seed was thrown by hand on to the soil the flood had left wet. No date for its first use was found, so none is given.',
  'disc.granaryDesign.h':
    "The earliest farmers are said to have kept their grain in pits. Later towns had brick silos, and rows of domed bins shaped like beehives are known. No ancient figure for how much stored grain spoiled has been found: the game's rates are its own.",
  'disc.stoneMasonry.h':
    'For centuries the kings built in mud brick. Building in cut stone on a great scale begins with the Step Pyramid at Saqqara, called the earliest colossal stone building in Egypt, though a stone enclosure near it may be older.',
  'disc.sledge.h':
    'Heavy loads were dragged on wooden sledges; wheels played almost no part in haulage. A scene in one tomb shows 172 men hauling a huge statue while water is poured on the sand before the sledge. A modern study found that wetting sand stiffens it and can cut the pull needed by as much as half.',
  'disc.ramps.h':
    'Remains of ramps survive at several quarries and building sites, and ramps of some kind were used on the pyramids. Their layout is another matter. A straight ramp, a zigzag, a spiral and a ramp inside the pyramid have all been proposed, and none is proven for the upper courses.',
  'disc.plankBoats.h':
    'Boats with many oars appear in paintings from before the first kings. Wooden hulls were built shell first, the planks joined edge to edge and lashed with rope; a ship of cedar buried in pieces beside the Great Pyramid, 43 metres long, has been put together again. No date for the first plank boat was found, so none is given.',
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
    "The grains of Egypt were emmer, a kind of wheat, for bread, and barley for beer. Seed was sown on the wet soil in October and November, and the harvest came five to six months later, first in the south, with no further watering. So this summer's flood decided next year's food. In the game the grain ripens faster than that.",
  'good.fish.h':
    "Fish were plentiful in every season: Nile perch, catfish, mullet and others. Split and dried in the sun, they kept, and were given out as part of workmen's pay.",
  'good.vegetables.h':
    "Vegetables went with the daily bread and were sent to the king's tomb-builders as part of their pay. They grew in garden plots on the river banks, watered by hand.",
  'good.meat.h':
    "Cattle, sheep, goats and pigs were all kept from the earliest farming times, and pigs and poultry were household animals of the river banks. The game's meat stands for all of these, and for wild game and fowl.",
  'good.dates.h':
    'Dates were a staple food. The palms grew on the high river banks, among the villages and gardens: singly at first, and in groves from about 2000 BC on.',
  'good.rations.h':
    "Wages were paid in food: the king's tomb-builders drew wheat for bread and barley for beer each month. In year 29 of Ramesses III, in the twelfth century BC, they stopped work, saying that 18 days of the month had passed without their rations. It is the earliest stoppage of work by a whole crew that is recorded.",
  'good.reeds.h':
    'Reeds and papyrus grew in the marshes. The huts of one early village were probably of posts and reed matting, and at one later city ordinary people were buried wrapped in cloth and a mat.',
  'good.mudbrick.h':
    'Bricks of river mud and chopped straw, shaped in a mould and dried in the sun. Nearly everything was built of them, from houses to palaces: the city of Akhetaten (Amarna) was brick, apart from its stone temples.',
  'good.wood.h':
    "Wood from the valley's own trees: acacia, sycamore fig and tamarisk. Timber for great works, such as cedar, was brought from abroad by ship.",
  'good.limestone.h':
    'Ordinary blocks were quarried as near the building as possible. The fine white limestone for the smooth outer casing of the Great Pyramid came by boat from Tura, about 10 km away.',
  'good.granite.h':
    'Red granite came from the quarries at modern Aswan, more than 900 km upriver from Giza, and travelled by barge. It was used in the burial chamber of the Great Pyramid in blocks of 25 to 80 tonnes, and obelisks were cut from it in one piece. In the game an expedition fetches it from Abu (Elephantine), the island beside the quarries.',
  'good.copper.h':
    'Copper ore was mined in the Eastern Desert and in Sinai and smelted with charcoal. Copper was the working metal of the pyramid age. In later records prices are stated as weights of copper, though payment was made in goods.',
  'good.pottery.h':
    "Fired clay jars, bowls and bread moulds, needed by every household. In the builders' town at Giza broken bread pots lie in hundreds of thousands of pieces.",
  'good.flax.h':
    'Flax was a winter field crop, grown on flooded land like the grain. Its stems give the fibre for linen and rope, and its seed gives oil.',
  'good.linen.h':
    'Linen, woven from flax, clothed almost everyone, in grades from coarse cloth to a fine, nearly transparent weave. Cloth was also a common means of payment.',
  'good.papyrus.h':
    'Sheets made from the pith of the papyrus plant, written on with brush and ink: black, with red for headings and totals. Prices, notes and school exercises were also written on potsherds and flakes of stone.',
  'good.tools.h':
    'Chisels, saws, adzes and drills of copper, with wooden mallets, stone hammers and sand as the cutting grit. No iron tools were in use when the pyramids were built.',
  'good.jewellery.h':
    'Collars, amulets and ornaments of gold, set with stones such as carnelian and turquoise. Cheaper pieces used faience, a glazed blue-green material made from crushed quartz.',
  'good.cedar.h':
    'Long beams and ship planks of cedar came by sea from Lebanon. The annals of King Sneferu record forty shiploads of conifer wood, and the ship buried beside the Great Pyramid is of cedar.',
  'good.incense.h':
    'Incense and myrrh are tree resins, offered to the gods. Egyptian ships fetched them from Punt, a land reached by way of the Red Sea. Where Punt lay is still uncertain: most scholars place it in Africa south-east of Egypt, around the Horn of Africa.',
  'good.gold.h':
    'Gold was mined in the Eastern Desert and in Nubia, to the south, by crushing and washing quartz rock. It paid for wars and went to foreign courts as royal gifts. For much of the New Kingdom gold was reckoned at twice the worth of silver, which Egypt had to import.',

  // ---- general notes
  'note.flood':
    'Each summer, rains over the highlands of Ethiopia swelled the river. It rose from early June, peaked in early September and drew back, leaving the fields wet and ready to sow. The timing was regular; the height was not. The Egyptians did not know the cause: they held that a god released the flood, and linked good floods to a just king. In the game, as in nature, the river does not answer prayer.',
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
    'No melody of ancient Egypt survives: no written music is known, and nobody knows what was played. The music is made by the game itself as it plays: an evocation that imitates the kinds of instrument the Egyptians are known to have played, such as the harp, the flute, the drum and the sistrum, a sacred rattle. It claims nothing about how Egyptian music sounded.',

  // ---- the list of sources on the About screen (src/content/sources.ts)
  'note.sources.intro':
    'These are the works that were opened for the history in this game, most of them online in December 2026; some were read only in part. Many are encyclopaedia articles, not works of scholarship, and some standard books were consulted only from memory and are not listed. Where the reading left a point in doubt, the game says so or leaves it out.',
  'note.sources.wikipedia':
    'Wikipedia, the free encyclopedia, articles in English read in December 2026: {titles}.',
  'note.sources.river': 'The river, the flood and the farming year',
  'note.sources.early': 'From the first farmers to the age of the pyramids',
  'note.sources.later': 'The Middle and New Kingdoms',
  'note.sources.economy': 'Work, pay, crafts and trade',
  'note.sources.society': 'Society, belief and daily life',
  'note.sources.monuments': 'Great works and how they were built',
  'note.sources.places': 'Places, names and common mistakes',
};
