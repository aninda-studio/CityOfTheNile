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
//  - a discovery is dated only as far as the finds go, by a line of kings and never by a year;
//  - nothing from the list of myths in docs/research/egypt/08-sites-gazetteer-and-pitfalls.md.

export const TEXT: Readonly<Record<string, string>> = {
  // ---- buildings: homes and food
  'b.house.h':
    "Ordinary homes were of sun-dried mud brick, with a flat roof that gave more room for storage and work. Most stood on the plain and now lie under later towns. The best-known plans come from towns founded by the state at the desert's edge; Abu (Elephantine) and Abydos show how homes grew in towns nobody had planned.",
  'b.granary.h':
    'Under the kings grain was collected as tax or rent, kept in granaries and paid out again as rations. A full granary could carry a town through a poor flood, as long as order held. The usual one was a round bin of mud brick, filled through a hole in the top and emptied by a hatch in the side; clay models of it go back to the first kings, and in the Middle Kingdom great houses had square rooms for grain instead.',
  'b.fishery.h':
    "The river fed people long before anyone farmed beside it. At many of the earliest farming sites most of the animal bones are of fish, and more than three thousand years later fish was still part of a workman's pay. There were fish in every season, but the best catches came with the flood: as it spread, big fish swam into the shallows to spawn, and as it fell, smaller ones were left behind in pools.",
  'b.garden.h':
    "Gardens lay on the high river banks, beside the villages, and vegetables were part of some workmen's pay. Grain grew on the water the flood left in the soil, but garden plots on higher ground had to be watered by hand. Before the shaduf, that meant pots of water hung from a yoke across the shoulders.",
  'b.pasture.h':
    "Cattle drew the plough, threshed the grain and gave milk and meat. In the builders' town at Giza the excavators found bones of cattle, sheep and goats, enough by their own reckoning to feed several thousand people. Herds grazed the plain for eight or nine months of the year and moved to the river banks or the desert's edge when the flood came.",
  'b.dateGrove.h':
    "Date palms grew on the river banks, the highest ground of the plain, among the villages and gardens. Before c. 2000 BC the finds speak of single palms and small clumps, not of groves, so a grove in an earlier town is the game's own idea. So is the rule that a palm bears in the harvest season, and only two years after planting.",
  'b.huntersCamp.h':
    'Farming did not replace the older way of life: crops and herds were added to fishing, fowling, hunting and gathering. Ducks came to the marshes in great flocks every winter, and the hippopotamus was hunted for its meat and to save the fields. Yet game was rarely on the table: in some early villages it is less than one bone in a hundred, and long before the first kings the hunt had become a show of skill and power.',
  'b.bakery.h':
    "Bread and beer were the daily food and the usual wage, and both begin with grain, so baking and brewing went together. The builders' town at Giza had bakeries and royal granaries. Its heavy clay bread pots lie there broken in hundreds of thousands of pieces.",

  // ---- buildings: water
  'b.well.h':
    "In most towns water was carried, by people and donkeys, from the river, a canal or a shallow water-hole in the fields. Deep wells with stairs are known from the city of Akhetaten (Amarna), in the yards of large houses and in open spaces. The tomb-builders' village near Waset (Thebes) had its water carried up to it; where the carriers drew it is not known.",
  'b.nilometer.h':
    "A nilometer measured how high the flood rose, and a stone of royal annals gives a height for each year back to the first kings. The oldest marks known are lines cut in the river rock in Nubia; the stairway at Abu (Elephantine) that visitors see has scales of Roman times. The forecast is the game's own device.",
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
    'Limestone was cut free with copper chisels and wooden mallets, along narrow trenches, and ordinary blocks were quarried as close to the building as possible. Granite was pounded away with balls of dolerite, a stone too tough to splinter easily, sometimes with the help of fire; in the workshop it was sawn and drilled with copper tools fed with sand, which did the cutting.',

  // ---- buildings: crafts
  'b.potter.h':
    'Pots were the containers of daily life: beer jars, bread moulds, cooking pots and storage jars. Everyday wares were made of Nile mud, which fires red-brown. At first they were baked in pits or heaps, under mud and broken pots; round kilns of brick are first pictured c. 2450 BC, and one of a later age, dug up in Nubia, had burned mostly grass.',
  'b.weaver.h':
    'Almost all clothing was linen, woven from flax and usually left undyed. Women probably sold cloth at market, and linen was a common means of payment. The first known signs of weaving in Egypt come from its earliest farming sites.',
  'b.papyrusMaker.h':
    'Papyrus is a tall plant of the marshes. Its pith was sliced, laid in two crossed layers, beaten and dried into sheets for writing. The oldest written papyri yet found are the logbook of a boat crew that carried stone for the Great Pyramid.',
  'b.coppersmith.h':
    'The working metal of the pyramid age was copper, often with a little arsenic from the ore, which makes it harder. The ore came from the Eastern Desert and Sinai; the metal was melted in lidded clay pots about 12 cm wide, with the charcoal burning inside them, and men blew the fire through long pipes. Copper chisels, saws and drills cut wood and stone, and flint tools stayed in use beside them.',
  'b.goldsmith.h':
    'Gold came from mines in the Eastern Desert and in Nubia, to the south. Goldsmiths made collars, amulets and ornaments, set with stones such as carnelian and turquoise.',

  // ---- buildings: storage and movement
  'b.storehouse.h':
    'Goods were collected as tax or rent, stored under seal, and paid out again as rations; how large a share of all goods went this way is disputed. The king had a treasury under a high official, and temples kept large stores of their own. Beside the great stores there was real barter between households.',
  'b.market.h':
    'Goods changed hands for goods, with no coins: a price could be reckoned in grain or metal and paid in whatever the buyer had. Scenes of such barter first appear in tombs of the Old Kingdom, the age of the pyramids. For earlier times there is neither picture nor text, so an earlier market is a guess.',
  'b.dock.h':
    "The river carried almost everything. Boats went north with the current and sailed south on the wind, and in the New Kingdom the word for 'riverbank' could also mean 'marketplace'. A boat crew's logbook from the reign of Khufu tells of a harbour at Giza where stone for his pyramid was landed.",
  'b.ferry.h':
    "In the valley the river, when full, is on average 800 to 1,000 metres wide: a barrier, and at the same time Egypt's great road. No road there was paved, and on land everything went on people's backs, on donkeys or on sledges. The ferry landing itself is the game's own device.",

  // ---- buildings: civic
  'b.townCentre.h':
    "The town centre is the game's own device: a first store and gathering place for a new settlement. Real villages stood on the high river banks. One town founded by a king of the Middle Kingdom was planned, with rows of houses inside a wall and a second wall that set one quarter of small houses apart.",
  'b.scribes.h':
    'Scribes filled every office: they measured the fields with knotted ropes, reckoned the harvest and kept the accounts. Perhaps one to five people in a hundred could read. The earliest writing yet found is short: labels and seals on goods, and the names of years.',
  'b.school.h':
    "Boys meant for office learned to write in a 'house of instruction' attached to a palace, temple or office. They copied classic texts for years; one of them mocks every trade except the scribe's. Schools of this kind are known from the Middle Kingdom, some centuries after the great pyramids; in 2025 excavators reported the remains of one beside a temple of Ramesses II at Waset (Thebes).",
  'b.court.h':
    "Disputes over debts, hired donkeys, inheritance and theft went before a council of local notables. Both sides spoke for themselves, women as well as men, and the court used oaths, witnesses and written records. Much of the evidence comes from the tomb-builders' village of the New Kingdom.",
  'b.physician.h':
    "Physicians served the king's court from the pyramid age on, and in the Middle Kingdom some went with the parties sent to the mines of Sinai. Healing joined remedies to spells, for the Egyptians did not separate medicine from magic. Medical texts survive on papyrus, and the records of one tomb-builders' crew note a man let off work to make remedies.",
  'b.guardPost.h':
    "Stores and tombs needed guarding. A papyrus of c. 1100 BC records an official inspection of royal tombs at Waset (Thebes), which found one king's tomb robbed and every private tomb broken into. Policing fell to patrolmen called Medjay, a name that first belonged to a desert people of Nubia.",
  'b.expeditionOffice.h':
    'Copper, gold, fine stone, cedar and incense were not bought at a market: the king sent expeditions for them, some as large as armies. One quarrying expedition of the twelfth century BC numbered 8,368 men, and its own inscription adds 900 dead.',

  // ---- buildings: religion and burial
  'b.shrine.h':
    'Small figures left at local shrines are among the oldest known traces of religion in Egypt. At first such places were probably open to everybody; later only priests went inside a temple. From c. 2000 BC the god was carried out at certain feasts, as a rule hidden in a cabin; for the age of the pyramids no source tells of it.',
  'b.temple.h':
    "A temple was the house of a god, not a hall for worshippers. Priests set food before the god's statue, and afterwards it went to the staff as pay; in the New Kingdom they also washed and dressed the statue every day. Temples owned fields, herds, ships and workshops and kept large stores of grain; whether these fed the people in bad years is disputed.",
  'b.cemetery.h':
    'Most people had a simple grave. At the city of Akhetaten (Amarna) ordinary people lay in pits, wrapped in cloth and a mat, and the 381 graves dug in one of its cemeteries gave only 40 wooden coffins. Tombs fill our picture of Egypt because they stood in dry desert, while the towns lay on the wet plain.',

  // ---- great works
  'b.mastaba.h':
    'A mastaba is a flat-topped tomb shaped like a bench. The early ones were of mud brick, and most stayed so even after building in stone began; large stone ones came later. The Step Pyramid itself began as a square mastaba of stone.',
  'b.whiteWalls.h':
    "Inebu-hedj, 'White Walls', was the first name of the city later called Memphis, where the valley meets the Delta. Tradition credits its founding to a king called Menes. The early city has not been found, so the walls shown in the game are imagined.",
  'b.stepPyramid.h':
    "The Step Pyramid of King Djoser at Saqqara was Egypt's first pyramid. It began as a square, flat-topped tomb of stone and was enlarged, then built over with four steps and at last with six; some of these stages are inferred. The base of a statue of Djoser found at the site names the official Imhotep, who is usually taken for its builder; so far as is known, no text of his time says so.",
  'b.pyramid.h':
    'The Great Pyramid of King Khufu at Giza (c. 2570 BC) holds about 2.3 million blocks; how long it took is not recorded, and modern reckonings run from 10 to more than 30 years, which means hundreds of blocks every day. Sledges, ropes, levers and ramps of some kind were used, and half the stone rose less than 30 metres. How the highest courses were raised is not known, and the game shows one plain ramp.',
  'b.sunTemple.h':
    'Kings of the Fifth Dynasty, in the generations after the great pyramids, built temples to the sun god Ra. As many as six or seven were built, and only two have been found. One of them had an altar of alabaster blocks and an obelisk on a high base, built of masonry and not cut from one stone.',
  'b.greatTemple.h':
    'The great temples of the New Kingdom grew by stages: a sanctuary, a hall of columns in front of it and gateway towers before that, each king adding to the last. The oldest temple of Amun known for certain at Ipet-sut (Karnak) was a small one of mud brick; Senusret I replaced it in white limestone, and nearly every king of the New Kingdom added to it. The game raises such a temple in a single reign: a simplification.',
  'b.rockTomb.h':
    'Governors of the late Old Kingdom and of the divided age after it were buried in decorated tombs cut into the cliffs of their own districts. Some six centuries later the kings gave up pyramids for hidden tombs in a desert valley opposite Waset (Thebes), and their high officials had tombs cut in the hillside there, with a court in front. The tomb-cutters had a village of their own, and trial records tell of robbery.',
  'b.obelisks.h':
    'An obelisk is a tall shaft cut from one piece of stone; no Egyptian record explains how it was raised. Hatshepsut set up two pairs at Ipet-sut (Karnak) and finished a pair begun for her husband; one shaft of her second pair still stands, about 30 metres tall. By the inscription on its base the quarry work took seven months and the upper parts were of electrum, a natural mix of gold and silver; the game uses gold.',

  // ---- discoveries (dated by the finds, never to a year)
  'disc.nilometer.h':
    "A stone carved with the annals of the early kings gives a height of the river for each year, from the first line of kings onward. A good reading promised a good harvest. Strabo, a Greek writer of Roman times, says that the governors set the year's revenue by the gauge; for the time of the kings nobody has proved that.",
  'disc.recordKeeping.h':
    'The earliest Egyptian writing yet found is short: labels and seals on goods, and the names of years. The oldest written papyri yet found are centuries later, from the reign of Khufu, who built the Great Pyramid. With records came a treasury and a count of the herds for tax, usually every second year.',
  'disc.pottersWheel.h':
    "Egyptian potters first built their pots by hand, some on a low stand that turned slowly. The first signs found of a true wheel, which spins, are small pots made for a pyramid of Sneferu, the king before Khufu. One god, Khnum, was said to shape people on a potter's wheel.",
  'disc.brickMoulds.h':
    "A brick mould is an open wooden frame: mud mixed with chopped straw, which stops it cracking, is pressed into it, the frame is lifted away and the brick dries in the sun. There was no standard size. In one town of the Middle Kingdom house bricks measured 28 by 14 by 9 centimetres; those of the king's pyramid beside it measured 42 by 21 by 13.",
  'disc.copperTools.h':
    'Copper was in use in Egypt before the first kings: copper axes, fish-hooks and needles have been found in a village of that time in the north. By the pyramid age masons had copper chisels, saws and drills, used with sand as the cutting grit. Flint tools stayed in use beside them.',
  'disc.oxPlough.h':
    'The Egyptian plough was a wooden scratch-plough drawn by a team of oxen, with one man guiding it and another driving the animals with a stick; it hardly changed. Seed was thrown by hand on to the soil the flood had left wet. The plough is painted in a tomb early in the pyramid age; for the time of the first kings only the hoe is certain.',
  'disc.granaryDesign.h':
    "The earliest farmers kept their grain in pits lined with baskets. Under the kings it was mostly kept above the ground, in round bins of mud brick that often stood in rows. No ancient figure for how much stored grain spoiled has been found: the game's rates are its own.",
  'disc.stoneMasonry.h':
    'For centuries the kings built in mud brick. Building in cut stone on a great scale begins with the Step Pyramid at Saqqara, called the earliest colossal stone building in Egypt, though a stone enclosure near it may be older.',
  'disc.sledge.h':
    'Heavy loads were dragged on wooden sledges; wheels played almost no part in haulage. A scene in one tomb shows about 170 men hauling a huge statue while water is poured on the ground before the sledge. A modern study found that a little water stiffens sand and can cut the pull needed by almost half; what ground that sledge ran on is not shown.',
  'disc.ramps.h':
    'Remains of ramps survive at several quarries and building sites, and ramps of some kind were used on the pyramids. Their layout is another matter. A straight ramp, a zigzag, a spiral and a ramp inside the pyramid have all been proposed, and none is proven for the upper courses.',
  'disc.plankBoats.h':
    'Boats with many paddles appear in paintings from before the first kings. Boats of joined planks are known from the First Dynasty: fourteen boat-shaped graves lie beside walled enclosures of early kings at Abydos, and the one partly opened held such a hull. The planks were joined edge to edge and lashed with rope; a ship of cedar buried in pieces beside the Great Pyramid, 43 metres long, has been put together again.',
  'disc.weights.h':
    'With no coins, prices were stated in fixed weights of metal and measures of grain, and then paid in goods. One coffin was paid for with copper, a pig, goats and wood. Honest scales mattered: tampering with the scales or the grain measure was among the wrongs the dead had to deny before the gods.',
  'disc.medicine.h':
    'Egyptian medical texts survive on papyrus. One sets out injuries in order from the head downward, each with an examination, a diagnosis and a plain verdict: to treat, to struggle with, or not to be treated. Remedies and spells were used together.',
  'disc.starCalendar.h':
    'The Egyptian year had 365 days: twelve months of thirty days, in three seasons, and five days over. The new year was meant to begin when the star Sirius first rose again at dawn, which announced the flood. With no leap year the calendar slowly drifted, so farmers followed the river and clerks the calendar.',
  'disc.shaduf.h':
    "Before the shaduf, water reached higher ground by hand, in pots hung from a yoke. The shaduf appears in Egypt in the New Kingdom, and its pictures are later than Hatshepsut's time; a far older picture comes from Mesopotamia. First shown is not first used: when Egyptians took it up is not known.",
  'disc.bronze.h':
    "Bronze is copper mixed with tin, which Egypt had to import. A few early pieces apart, it is known in Egypt from the Middle Kingdom and became common only in the New Kingdom, long after the pyramids were built. The pyramid builders' tools were of copper, some of it hardened by a little arsenic that came with the ore.",

  // ---- goods
  'good.grain.h':
    "The grains of Egypt were emmer, a kind of wheat, for bread, and barley for beer. It was sown on the wet soil in October and November and reaped five to six months later, first in the south, with no further watering, so one summer's flood decided the next year's food. In the game it takes five months wherever it grows.",
  'good.fish.h':
    "Fish were plentiful in every season: tilapia, catfish, Nile perch and others. Split and dried in the sun, they kept, and were given out as part of workmen's pay.",
  'good.vegetables.h':
    "Vegetables went with the daily bread and were sent to the king's tomb-builders as part of their pay. They grew in garden plots on the river banks, watered by hand.",
  'good.meat.h':
    "Cattle, sheep, goats and pigs were kept from the earliest farming times. Ducks and geese were caught wild in the marshes and fattened in yards. The game's meat stands for all of these, and for wild game.",
  'good.dates.h':
    'From the Middle Kingdom at the latest, dates were an everyday food. The palms grew on the high river banks, among the villages and gardens: singly at first, and in groves from c. 2000 BC on.',
  'good.rations.h':
    "Wages were paid in food: the king's tomb-builders drew wheat for bread and barley for beer each month. In year 29 of Ramesses III, in the twelfth century BC, they stopped work, saying that 18 days of the month had passed without their rations. It is the earliest stoppage of work by a whole crew that is recorded.",
  'good.reeds.h':
    'Reeds and papyrus grew in the marshes. The huts of one early village were probably of posts and reed matting, and at one later city ordinary people were buried wrapped in cloth and a mat.',
  'good.mudbrick.h':
    'Bricks of river mud and chopped straw, shaped in a mould and dried in the sun. Nearly everything was built of them, from houses to palaces: the city of Akhetaten (Amarna) was brick, apart from its stone temples.',
  'good.wood.h':
    "Wood from the valley's own trees: acacia, sycamore fig and tamarisk. Timber for great works, such as cedar, was brought from abroad by ship.",
  'good.limestone.h':
    'Ordinary blocks were quarried as near the building as possible. The fine white limestone for the smooth outer casing of the Great Pyramid came by boat from Tura, some 17 km away on the other side of the river.',
  'good.granite.h':
    'Red granite came from the quarries at modern Aswan, more than 900 km upriver from Giza, and travelled by barge. Its beams over the burial chamber of the Great Pyramid weigh about 55 tonnes each on average, and obelisks were cut from it in one piece. In the game an expedition fetches it from Abu (Elephantine), the island beside the quarries.',
  'good.copper.h':
    'Copper ore was mined in the Eastern Desert and in Sinai. It was probably smelted with wood and dung; charcoal was kept for melting the metal again. In later records prices are stated as weights of copper, though payment was made in goods.',
  'good.pottery.h':
    "Fired clay jars, bowls and bread moulds, needed by every household. In the builders' town at Giza broken bread pots lie in hundreds of thousands of pieces.",
  'good.flax.h':
    'Flax was a winter field crop, grown like the grain on land that the flood had left wet, and pulled up whole, not cut, some weeks before the grain was ripe. Its stems give the fibre for linen and rope, and its seed can be pressed for oil. In the game it takes four months.',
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
    'Each summer, rains over the highlands of Ethiopia swelled the river. It rose in July, was highest early in September, a little later in the north, then drew back and left the fields wet for sowing. The timing was regular; the height was not. The Egyptians did not know the cause: they held that a god released the flood, and linked good floods to a just king. In the game, as in nature, the river does not answer prayer.',
  'note.floodNames':
    'The names of the flood heights follow Pliny, a Roman writer of the first century AD: 12 cubits famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight. He does not say where his gauge stood, and he wrote more than two thousand years after the pyramids. The game uses his words as its own scale, at every place and date.',
  'note.forecast':
    "A forecast before the water comes is the game's own device. In history the height of the flood was written down year by year; how far the kings' officials used it to reckon the harvest or the tax is not known. What people could count on was the season, which hardly changed from year to year.",
  'note.land':
    "Most people expect a valley to be lowest beside its river. The plain of the Nile is the other way round. The river built up its own banks, so the banks are the highest ground; the fields lie in lower basins behind them; and the wettest hollows are far from the river, at the desert's foot. That is why the villages stood on the banks.",
  'note.homes':
    "The ladder of five homes is the game's simplification. In Egypt a household's standing came from office and the king's favour, not from the goods it was supplied with. The spread was wide: in one planned town a great house had about 40 times the ground of the usual home.",
  'note.labour':
    "The pyramids were built by Egyptians in named gangs, housed, paid and fed by the state: never by slaves. Later kings also set captives of war to work on temples. Skilled men worked all year; others served in turns, a duty on almost everyone below the rank of official, and some fled it. Farmers are said to have served while their fields lay under water, but dates on one pyramid's stones suggest work all year round.",
  'note.value':
    "Egypt had no coins until late in its history. Value was reckoned against grain and weights of metal and paid in goods, and wages were rations. The game reckons every good against grain: 'worth 12 measures of grain'. Scholars describe a mixed economy, with barter between households beside the great stores; the game shows mostly the stores.",
  'note.maat':
    "Ma'at meant truth, justice and right order, pictured as a goddess with a feather. Upholding it was the king's duty. Old texts of advice, written as from a king to his son, name the work: give to the gods, judge fairly, guard the borders and let nobody go hungry. Nobody in Egypt gave it a number; the one in the game is the game's own measure, built from those duties.",
  'note.music':
    'No melody of ancient Egypt survives: no written music from that age is known, and nobody knows what was played. The music is made by the game itself as it plays: an evocation that imitates the kinds of instrument the Egyptians are known to have played, such as the harp, the flute, the drum and the sistrum, a sacred rattle. It claims nothing about how Egyptian music sounded.',

  // ---- the list of sources on the About screen (src/content/sources.ts)
  'note.sources.intro':
    "These are the works that the history and pictures in this game rest on. All were opened for it, most of them online in December 2026, some only in part. They are excavation reports, museum books and records, theses, peer-reviewed articles, handbooks old and new, ancient writers, pages of Egypt's ministry of antiquities and a few news reports. Where the reading left a point in doubt, the game says so or leaves it out.",
  'note.sources.river': 'The river, the flood and the farming year',
  'note.sources.early': 'From the first farmers to the age of the pyramids',
  'note.sources.later': 'The Middle and New Kingdoms',
  'note.sources.economy': 'Work, pay, crafts and trade',
  'note.sources.society': 'Society, belief and daily life',
  'note.sources.monuments': 'Great works and how they were built',
  'note.sources.animals': 'Beasts and birds',
  'note.sources.pictures': 'What the pictures are drawn after',
};
