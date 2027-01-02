// SPDX-License-Identifier: GPL-3.0-or-later
//
// The works that the history and the pictures of the game rest on, each written out once and under the first of the
// subjects it served, by author. From here they reach the "About and sources" screen (sources.ts), the history cards
// of the missions (missions/sources.ts and note-works.ts) and the notes on beasts and birds (life-notes.ts), so that
// one work reads the same wherever it is named.
//
// What may stand here: a work that was opened for the research, named in the "Sources" of a document in
// docs/research, or for the notes themselves, named in docs/design/notes/history-notes.md. No encyclopaedia that
// everybody can write, no blog, nothing from memory, and no work that was only seen quoted. "Abstract" says that no
// more than that was read. Authors and titles are names and are not translated; links stand in the research.

export const WORKS = {
  /** The river, the flood and the farming year. */
  river: {
    borchardt: 'L. Borchardt, Nilmesser und Nilstandsmarken (Berlin, 1906)',
    butzer:
      'K. W. Butzer, Early Hydraulic Civilization in Egypt: A Study in Cultural Ecology (University of Chicago Press, 1976)',
    coulon: 'L. Coulon, "Famine", UCLA Encyclopedia of Egyptology (2008)',
    flowers:
      'J. M. Flowers and others, "Cross-species hybridization and the origin of North African date palms", Proceedings of the National Academy of Sciences 116 (2019)',
    foadenFletcher:
      'G. P. Foaden and F. Fletcher (eds), Text-Book of Egyptian Agriculture, volume I (Ministry of Education, Cairo, 1908)',
    ghoneim:
      'E. Ghoneim and others, "The Egyptian pyramid chain was built along the now abandoned Ahramat Nile Branch", Communications Earth & Environment 5 (2024)',
    lyons: 'H. G. Lyons, The Physiography of the River Nile and its Basin (Survey Department, Cairo, 1906)',
    malleson: 'C. Malleson, "Cereals", UCLA Encyclopedia of Egyptology (2026)',
    manassa: 'C. Manassa, "El-Mo\'alla to El-Deir", UCLA Encyclopedia of Egyptology (2011)',
    mckay:
      'N. P. McKay and others, "The 4.2 ka event is not remarkable in the context of Holocene climate variability", Nature Communications 15 (2024)',
    moellerFamine:
      'N. Moeller, "The First Intermediate Period: A Time of Famine and Climate Change?", Ägypten und Levante 15 (2005)',
    neale:
      "H. Neale, 'The kings who were after the children of Sehotepibre': the early Thirteenth Dynasty and Amenemhat III (doctoral thesis, University of Oxford, 2024)",
    parker: 'R. A. Parker, The Calendars of Ancient Egypt (Oriental Institute, Chicago, 1950)',
    pliny:
      'Pliny the Elder, Natural History, book 5, sections 57 to 58: the Latin text, and the translation of J. Bostock and H. T. Riley (1855)',
    strabo:
      'Strabo, Geography, book 17, chapter 1, section 48, translated by H. C. Hamilton and W. Falconer (London, 1903)',
    walker:
      'M. Walker and others, "Formal ratification of the subdivision of the Holocene Series/Epoch", Episodes 41 (2018)',
    willcocks: 'W. Willcocks, Egyptian Irrigation (London, 1889)',
    willcocksCraig: 'W. Willcocks and J. I. Craig, Egyptian Irrigation, third edition (London, 1913)',
    yannopoulos:
      'S. I. Yannopoulos and others, "Evolution of Water Lifting Devices (Pumps) over the Centuries Worldwide", Water 7 (2015)',
    zhao: 'X. Zhao and others, "On the long and winding road: unravelling the late emergence of Neolithic agriculture in the Nile Delta", Quaternary Science Reviews 359 (2025)',
  },

  /** From the first farmers to the age of the pyramids. */
  early: {
    aziz: 'A. M. Aziz, R. Friedman and T. Attia, "Unveiling hidden prehistoric structure via high-resolution GPR survey at Hierakonpolis, Aswan, Egypt", Scientific Reports 16 (2026)',
    barta: 'M. Bárta, "Radjedef to the Eighth Dynasty", UCLA Encyclopedia of Egyptology (2017)',
    breasted: 'J. H. Breasted, Ancient Records of Egypt, volumes I to IV (University of Chicago Press, 1906)',
    breweriesNekhen:
      'Hierakonpolis Expedition, "HK24 – Breweries by the Cultivation" and "HK11C – Wadi Breweries"',
    bronkRamsey:
      'C. Bronk Ramsey and others, "Radiocarbon-based chronology for dynastic Egypt", Science 328 (2010)',
    bussmann: 'R. Bussmann, "Pyramid Age: Huni to Radjedef", UCLA Encyclopedia of Egyptology (2015)',
    dee: 'M. Dee and others, "An absolute chronology for early Egypt using radiocarbon dating and Bayesian statistical modelling", Proceedings of the Royal Society A 469 (2013)',
    emery: 'W. B. Emery, Archaic Egypt (Penguin, 1961)',
    guyot:
      "F. Guyot and others, \"Investigating the Nile Delta's First Settlements: Excavations at Tell el-Samara 2016–2019\", Bulletin de l'Institut français d'archéologie orientale 122 (2022)",
    harvardBrewery:
      '"Excavation unearths ancient Egyptian brewery", report of a lecture by the excavator, M. Adams, Harvard Gazette (October 2021)',
    hayesScepter1:
      'W. C. Hayes, The Scepter of Egypt, part I (The Metropolitan Museum of Art, New York, 1953)',
    hayesAncient: 'W. C. Hayes, Most Ancient Egypt (University of Chicago Press, 1965)',
    holdaway:
      'S. J. Holdaway and W. Wendrich (eds), The Desert Fayum Reinvestigated (Cotsen Institute of Archaeology Press, University of California, Los Angeles, 2017)',
    kuper:
      'R. Kuper and S. Kröpelin, "Climate-controlled Holocene occupation in the Sahara: motor of Africa\'s evolution", Science 313 (2006), abstract',
    linseele:
      'V. Linseele and others, "New archaeozoological data from the Fayum \'Neolithic\' with a critical assessment of the evidence for early stock keeping in Egypt", PLoS ONE 9 (2014)',
    midantReynes: 'B. Midant-Reynes, "Prehistoric Regional Cultures", UCLA Encyclopedia of Egyptology (2014)',
    moellerUrbanism:
      'N. Moeller, The Archaeology of Urbanism in Ancient Egypt (Cambridge University Press, 2016), chapter 4',
    mullerWollermann:
      'R. Müller-Wollermann, "End of the Old Kingdom", UCLA Encyclopedia of Egyptology (2014)',
    peetAbydos:
      'T. E. Peet and W. L. S. Loat, The Cemeteries of Abydos, part III (Egypt Exploration Fund, London, 1913)',
    petrieNaqada: 'W. M. F. Petrie and J. E. Quibell, Naqada and Ballas (London, 1896)',
    pyramidArt: 'Egyptian Art in the Age of the Pyramids (The Metropolitan Museum of Art, New York, 1999)',
    rossel:
      'S. Rossel and others, "Domestication of the donkey: timing, processes, and indicators", Proceedings of the National Academy of Sciences 105 (2008), abstract',
    souliman:
      'Z. Souliman, "Models of granaries from Tell el-Dabaa-Qanan", poster, Ninth Delta Survey Conference (Egypt Exploration Society)',
    teeterBefore:
      'E. Teeter (ed.), Before the Pyramids: The Origins of Egyptian Civilization (Oriental Institute, Chicago, 2011)',
    vanNeer: 'W. Van Neer, "La pêche dans le Nil égyptien durant la Préhistoire", Archéo-Nil 4 (1994)',
    wendrich:
      'W. Wendrich and S. J. Holdaway, "Basket use, raw materials and arguments on early and Middle Holocene mobility in the Fayum, Egypt", Quaternary International (2017)',
    wilkinson: 'T. A. H. Wilkinson, "Dynasties 2 and 3", UCLA Encyclopedia of Egyptology (2014)',
  },

  /** The Middle and New Kingdoms. */
  later: {
    bostonGawasis: 'Boston University, "Archaeological Investigations at Mersa/Wadi Gawasis, Egypt"',
    bardFattovich:
      'K. A. Bard and R. Fattovich, "Spatial Use of the Twelfth Dynasty Harbor at Mersa/Wadi Gawasis for the Seafaring Expeditions to Punt", Journal of Ancient Egyptian Interconnections 2 (2010)',
    cruzUribe:
      'E. Cruz-Uribe, "The Lake of Moeris: A Reprise", in Life in a Multi-Cultural Society (Oriental Institute, Chicago, 1992)',
    digitalKarnak:
      'Digital Karnak (University of California, Santa Cruz), "Obelisks of Wadjet Hall", "Obelisks at Contra Temple" and "Obelisks of Festival Hall West Pair"',
    dominy:
      'N. J. Dominy and others, "Mummified baboons reveal the far reach of early Egyptian mariners", eLife 9 (2020), abstract',
    doyen:
      'F. Doyen, "La résidence d\'élite: un type de structure dans l\'organisation spatiale urbaine du Moyen Empire", in Cities and Urbanism in Ancient Egypt (Vienna, 2010)',
    galan:
      'J. M. Galán, B. M. Bryan and P. F. Dorman (eds), Creativity and Innovation in the Reign of Hatshepsut (Oriental Institute, Chicago, 2014)',
    gardinerWilbour: 'A. H. Gardiner, The Wilbour Papyrus, volume II (1948)',
    grajetzki: 'W. Grajetzki, "Late Middle Kingdom", UCLA Encyclopedia of Egyptology (2013)',
    griffithKahun: 'F. Ll. Griffith, Hieratic Papyri from Kahun and Gurob (London, 1898)',
    hartwig:
      'M. Hartwig, "Daily Life in the Village of Hetep-Senusret (Lahun)", Michael C. Carlos Museum, Emory University (2022)',
    hayesScepter2:
      'W. C. Hayes, The Scepter of Egypt, part II (The Metropolitan Museum of Art, New York, 1959)',
    jauhiainen:
      'H. Jauhiainen, "Do Not Celebrate Your Feast Without Your Neighbours" (doctoral thesis, University of Helsinki, 2009)',
    mahfouz: 'El-S. Mahfouz, "New Epigraphic Material from Wadi Gawasis" (2012)',
    manassaDarnell:
      'C. Manassa Darnell, "Transition 18th–19th Dynasty", UCLA Encyclopedia of Egyptology (2015)',
    ministryTemples:
      'Egyptian Ministry of Tourism and Antiquities, Discover Egypt\'s Monuments, "Hatshepsut Temple" and "Karnak"',
    moellerLahun:
      'N. Moeller, "The Foundation and Purpose of the Settlement at Lahun during the Middle Kingdom: A New Evaluation", in Essays for the Library of Seshat (Oriental Institute, Chicago, 2017)',
    murnane: 'W. J. Murnane, Ancient Egyptian Coregencies (Oriental Institute, Chicago, 1977)',
    oppenheim:
      'A. Oppenheim and others (eds), Ancient Egypt Transformed: The Middle Kingdom (The Metropolitan Museum of Art, New York, 2015)',
    parkinson:
      'R. B. Parkinson, "Libraries in Ancient Egypt, c. 2600–1600 BCE", in Libraries before Alexandria (Oxford University Press, 2019)',
    peetRobberies: 'T. E. Peet, The Great Tomb-Robberies of the Twentieth Egyptian Dynasty (1930)',
    petrieHawara: 'W. M. F. Petrie, Hawara, Biahmu, and Arsinoe (1889)',
    petrieKahun: 'W. M. F. Petrie, Kahun, Gurob, and Hawara (London, 1890)',
    petrieIllahun: 'W. M. F. Petrie, Illahun, Kahun and Gurob, 1889–90 (London, 1891)',
    stadler: 'M. Stadler, "Procession", UCLA Encyclopedia of Egyptology (2008)',
    sullivanKarnak:
      'E. Sullivan, "Karnak: Development of the Temple of Amun-Ra", UCLA Encyclopedia of Egyptology (2010)',
    szafranski:
      'Z. E. Szafrański, "Temple of Hatshepsut at Deir el-Bahari, seasons 2008–2009", Polish Archaeology in the Mediterranean 22 (2013)',
    uclLahun: 'University College London, Digital Egypt for Universities, "Lahun"',
    vinsonSea: 'S. Vinson, "Seafaring", UCLA Encyclopedia of Egyptology (2009)',
    winlock: 'H. E. Winlock, Excavations at Deir el Bahri 1911–1931 (New York, 1942)',
  },

  /** Work, pay, crafts and trade. */
  economy: {
    aeraFeeding: 'Ancient Egypt Research Associates, "Feeding Pyramid Workers"',
    bardonova:
      'M. Bardoňová, Grain Storage in Ancient Egypt (2600–1650 BC): Typology and Socio-economic Implications (doctoral thesis, Charles University, Prague, 2019)',
    bartaFetekti:
      'M. Bárta, "Fetekti – a priest from Abusir", Czech Institute of Egyptology, Charles University, Prague',
    bloxam: 'E. Bloxam, "Quarrying and Mining (Stone)", UCLA Encyclopedia of Egyptology (2010)',
    davey:
      'C. J. Davey and P. C. Hayes, "Out of the Fiery Crucible: Egyptian Old Kingdom metallurgy", Buried History 59 (2023)',
    deirDatabase: 'The Deir el-Medina Database (Leiden University), ostracon O. DeM 73',
    delvaux:
      "S. Delvaux, \"L'enseignement de la documentation iconographique de l'Ancien et du Moyen Empire quant à l'utilisation du traîneau\", Journal of Ancient Egyptian Architecture 3 (2018)",
    doherty:
      'S. K. Doherty, "The Introduction of the Potter\'s Wheel to Ancient Sudan", Interdisciplinaria Archaeologica 12 (2021)',
    driauxState:
      'D. Driaux, "Water supply of ancient Egyptian settlements: the role of the state", Water History 8 (2016)',
    driauxWater: 'D. Driaux, "Community Water Supply", UCLA Encyclopedia of Egyptology (2026)',
    emeryBrick: 'V. L. Emery, "Mud-Brick", UCLA Encyclopedia of Egyptology (2011)',
    eyreLabour:
      'C. J. Eyre, Employment and Labour Relations in the Theban Necropolis in the Ramesside Period (doctoral thesis, University of Oxford, 1980)',
    eyreVillage:
      'C. J. Eyre, "The Village Economy in Pharaonic Egypt", Proceedings of the British Academy 96 (1999)',
    fall: 'A. Fall and others, "Sliding friction on wet and dry sand", Physical Review Letters 112 (2014)',
    gardinerSinai: 'A. H. Gardiner, T. E. Peet and J. Černý, The Inscriptions of Sinai, part II (1955)',
    grandet: 'P. Grandet, "Early–Mid 20th Dynasty", UCLA Encyclopedia of Egyptology (2014)',
    haring: 'B. Haring, "Economy", UCLA Encyclopedia of Egyptology (2009)',
    harrellGems: 'J. A. Harrell, "Gemstones", UCLA Encyclopedia of Egyptology (2012)',
    harrellQuarries:
      'J. A. Harrell and P. Storemyr, "Ancient Egyptian quarries: an illustrated overview", Geological Survey of Norway Special Publication 12 (2009)',
    katary:
      'S. L. D. Katary, "Taxation (until the End of the Third Intermediate Period)", UCLA Encyclopedia of Egyptology (2011)',
    klemm:
      'D. Klemm, R. Klemm and A. Murr, "Gold of the Pharaohs: 6000 years of gold mining in Egypt and Nubia", Journal of African Earth Sciences 33 (2001)',
    knoblauch:
      'C. Knoblauch, "Pottery Production at the Middle Kingdom Fortress at Uronarti, Sudan", Bulletin de liaison de la céramique égyptienne 34 (2026)',
    koppJunk: 'H. Köpp-Junk, "Travel", UCLA Encyclopedia of Egyptology (2013)',
    leach: 'B. Leach, "Papyrus Manufacture", UCLA Encyclopedia of Egyptology (2009)',
    lingRoth: 'H. Ling Roth, Ancient Egyptian and Greek Looms (Bankfield Museum, 1913)',
    loprieno: 'A. Loprieno, "Slavery and Servitude", UCLA Encyclopedia of Egyptology (2012)',
    lucas: 'A. Lucas, Ancient Egyptian Materials and Industries, third edition (London, 1948)',
    monnier:
      'F. Monnier, "La scène de traction du colosse de Djéhoutyhotep", Journal of Ancient Egyptian Architecture 4 (2020)',
    nicholsonFaience: 'P. T. Nicholson, "Faience Technology", UCLA Encyclopedia of Egyptology (2009)',
    nicholsonKilns: 'P. T. Nicholson, "Kilns and Firing Structures", UCLA Encyclopedia of Egyptology (2010)',
    nicholsonPottery: 'P. T. Nicholson, "Pottery Production", UCLA Encyclopedia of Egyptology (2009)',
    peetRhind: 'T. E. Peet, The Rhind Mathematical Papyrus (London, 1923)',
    powell:
      'W. Powell and others, "Tin from Uluburun shipwreck shows small-scale commodity exchange fueled continental tin supply across Late Bronze Age Eurasia", Science Advances 8 (2022)',
    roth: 'A. M. Roth, Egyptian Phyles in the Old Kingdom (Oriental Institute, Chicago, 1991)',
    shaw: 'J. Shaw, "Who Built the Pyramids?", Harvard Magazine (July–August 2003)',
    shurkin:
      'J. Shurkin, "Bureaucracy, Meat Production Crucial To Building Egypt\'s Pyramids", Inside Science, American Institute of Physics (2013)',
    turinStrike: 'Museo Egizio, Turin, "Highlights: Turin Strike Papyrus"',
    vanhulle:
      'D. Vanhulle, "Boat Burials and Boat-Shaped Pits from Their Origins to the Old Kingdom", International Journal of Nautical Archaeology (2023)',
    vinsonTransport: 'S. Vinson, "Transportation", UCLA Encyclopedia of Egyptology (2013)',
    vymazalovaAccounts:
      'H. Vymazalová, The accounting documents from the papyrus archive of Neferre (dissertation, Prague, 2005)',
    vymazalovaRations: 'H. Vymazalová, "Ration System", UCLA Encyclopedia of Egyptology (2016)',
    ward: 'C. Ward, "From River to Sea: Evidence for Egyptian Seafaring Ships", Journal of Ancient Egyptian Interconnections 2 (2010)',
    wodzinska:
      'A. Wodzińska, A Manual of Egyptian Pottery, volumes 1 to 3 (Ancient Egypt Research Associates, 2009–2010)',
  },

  /** Society, belief and daily life. */
  society: {
    amarnaCemetery: 'Amarna Project, "Amarna Cemetery Project" and "South Tombs Cemetery"',
    breastedSurgical:
      'J. H. Breasted, The Edwin Smith Surgical Papyrus, volume I (Oriental Institute, Chicago, 1930)',
    darnell: 'J. C. Darnell, "Opet Festival", UCLA Encyclopedia of Egyptology (2010)',
    emerit: 'S. Emerit, "Music and Musicians", UCLA Encyclopedia of Egyptology (2013)',
    erman: 'A. Erman, The Literature of the Ancient Egyptians, translated by A. M. Blackman (London, 1927)',
    fitzwilliam: 'The Fitzwilliam Museum, Cambridge, "Spell 125", Book of the Dead of Ramose',
    grassler:
      'N. Gräßler, "Stung by a scorpion", Manuscript of the Month 2016.06, Centre for the Study of Manuscript Cultures, University of Hamburg (2016)',
    herodotus: 'Herodotus, Histories, book 2, translated by G. C. Macaulay (1890)',
    johnson: 'J. H. Johnson, "Women\'s Legal Rights in Ancient Egypt", University of Chicago (2002)',
    kamel:
      'M. E. Kamel, The Ground Plan as a Tool for the Identification and Study of Houses in an Old Kingdom Special-Purpose Settlement at Heit el-Ghurab, Giza (doctoral thesis, University of California, Los Angeles, 2015)',
    kemp: 'B. Kemp, "Main City", Amarna Project',
    lazaridis: 'N. Lazaridis, "Education and Apprenticeship", UCLA Encyclopedia of Egyptology (2010)',
    lippert: 'S. Lippert, "Law Courts", UCLA Encyclopedia of Egyptology (2012)',
    pinch: 'G. Pinch and E. A. Waraksa, "Votive Practices", UCLA Encyclopedia of Egyptology (2009)',
    ramesseumSchool:
      '"\'House of Life\' School Discovered at the Ramesseum in Luxor", Archaeology Magazine, Archaeological Institute of America (7 April 2025)',
    ritner:
      'R. K. Ritner, The Mechanics of Ancient Egyptian Magical Practice (Oriental Institute, Chicago, 1993)',
    sullivanRitual: 'E. Sullivan, "The Daily Ritual", Digital Karnak (University of California, 2008)',
    teeterMaat:
      'E. Teeter, The Presentation of Maat: Ritual and Legitimacy in Ancient Egypt (Oriental Institute, Chicago, 1997)',
    teeterMeresamun:
      'E. Teeter and J. H. Johnson (eds), The Life of Meresamun: A Temple Singer in Ancient Egypt (Oriental Institute, Chicago, 2009)',
    toivariViitala:
      'J. Toivari-Viitala, "Deir el-Medina (Development)", UCLA Encyclopedia of Egyptology (2011)',
    woods:
      'C. Woods (ed.), Visible Language: Inventions of Writing in the Ancient Middle East and Beyond (Oriental Institute, Chicago, 2010)',
    zinn: 'K. Zinn, "Education, Pharaonic Egypt" and "Literacy, Pharaonic Egypt", The Encyclopedia of Ancient History (Wiley-Blackwell, 2013)',
  },

  /** Great works and how they were built. */
  monuments: {
    aeraLostCity: 'Ancient Egypt Research Associates, "The Lost City of the Pyramid Builders"',
    aeraQuarry: 'Ancient Egypt Research Associates, "The Great Pyramid Quarry"',
    associatedPress: 'Associated Press, "More Evidence Slaves Didn\'t Build Pyramids", CBS News (2010)',
    dash: 'G. Dash, "The Great Pyramid\'s Footprint: Results from Our 2015 Survey", Aeragram 16/2 (2015)',
    edwards:
      'J. F. Edwards, "Building the Great Pyramid: Probable Construction Methods Employed at Giza", Technology and Culture 44 (2003)',
    emeryArchitecture: 'V. L. Emery, "Mud-Brick Architecture", UCLA Encyclopedia of Egyptology (2011)',
    engelbachAswan: 'R. Engelbach, The Aswân Obelisk (1922)',
    engelbachProblem: 'R. Engelbach, The Problem of the Obelisks (London, 1923)',
    landreau:
      'X. Landreau and others, "On the possible use of hydraulic force to assist with building the step pyramid of Saqqara", PLOS ONE 19 (2024), for its measurements only',
    lehnerGangs:
      'M. Lehner, "Of Gangs and Graffiti: How Ancient Egyptians Organized their Labor Force", Aeragram 7/1 (2004)',
    lehnerWaterfront:
      'M. Lehner, "On the Waterfront: Canals and Harbors in the Time of Giza Pyramid-Building", Aeragram 15/1–2 (2014)',
    lehnerSphinx:
      'M. Lehner, Archaeology of an Image: The Great Sphinx of Giza (dissertation, Yale University, 1991)',
    lehnerPlateau:
      'M. Lehner, M. Kamel and A. Tavares, Giza Plateau Mapping Project Seasons 2006–2007 Preliminary Report (Ancient Egypt Research Associates, 2009)',
    lightbody:
      'D. I. Lightbody, "Biography of a Great Pyramid Casing Stone", Journal of Ancient Egyptian Architecture 1 (2016)',
    memphisHall: 'University of Memphis, Karnak Great Hypostyle Hall Project, "About the Hall"',
    ministryPyramids:
      "Egyptian Ministry of Tourism and Antiquities, Discover Egypt's Monuments, pages on the Step Pyramid of Djoser, the Great Pyramid, the pyramid of Menkaure and the Great Sphinx",
    ministryWorkers:
      'Egyptian Ministry of Tourism and Antiquities, Discover Egypt\'s Monuments, "Workers\' Town and Cemetery"',
    mullerRomer:
      'F. Müller-Römer, "A New Consideration of the Construction Methods of the Ancient Egyptian Pyramids", Journal of the American Research Center in Egypt 44 (2008)',
    murray:
      'M. A. Murray, "Archaeological Science 2009", and M. Lehner, "Bakery or Brewery in House Unit 1?", in Giza Plateau Mapping Project Season 2009 Preliminary Report (Ancient Egypt Research Associates, 2011)',
    nuzzolo:
      'M. Nuzzolo and others, reports on the sun temple of Nyuserre in Abu Ghurab, Prague Egyptological Studies 21 (2018) and Newsletter di Archeologia CISA 11 (2020)',
    petrieGizeh: 'W. M. F. Petrie, The Pyramids and Temples of Gizeh (London, 1883)',
    sullivanSaqqara:
      'E. A. Sullivan, Constructing the Sacred (Stanford University Press, 2020), tables of measures',
    tallet:
      'P. Tallet, Les papyrus de la mer Rouge I: Le "journal de Merer" (Institut français d\'archéologie orientale, Cairo, 2017), English summary',
    liverpoolRamp:
      'University of Liverpool, "Ancient quarry ramp system may have helped workers build Egypt\'s Great Pyramids" (2 November 2018)',
  },

  /** What the pictures are drawn after, beyond the works above. */
  pictures: {
    arbuckleMacLeod: 'C. Arbuckle MacLeod, "Tamarisk", UCLA Encyclopedia of Egyptology (2026)',
    bates: 'O. Bates, "Ancient Egyptian Fishing", Harvard African Studies 1 (1917)',
    bats: 'A. Bats and N. Licitra, "Storage buildings in ancient Egypt and Nubia", in Storage in Ancient Egypt and Nubia (Sidestone Press, 2023)',
    brunton:
      'G. Brunton and G. Caton-Thompson, The Badarian Civilisation and Predynastic Remains near Badari (London, 1928)',
    bussmannState:
      'R. Bussmann, "Scaling the State: Egypt in the Third Millennium BC", Archaeology International 17 (2014)',
    daviesAmarna:
      'N. de G. Davies, The Rock Tombs of El Amarna, parts I and IV (Egypt Exploration Fund, London, 1903 and 1906)',
    daviesSculptors:
      'N. de G. Davies, The Tomb of Two Sculptors at Thebes (The Metropolitan Museum of Art, New York, 1925)',
    elHadidi:
      'M. N. El Hadidi, "Distribution of Cyperus papyrus L. and Nymphaea lotus L. in inland waters of Egypt", Mitteilungen der Botanischen Staatssammlung München 10 (1971)',
    fahmy:
      'A. G. Fahmy, M. Khodary, M. Fadl and I. El-Garf, "Plant Macroremains from an Elite Cemetery at Predynastic Hierakonpolis, Upper Egypt", International Journal of Botany 4 (2008)',
    fischer:
      'H. G. Fischer, Egyptian Women of the Old Kingdom and of the Heracleopolitan Period, second edition (The Metropolitan Museum of Art, New York, 2000)',
    foadenNotes:
      'G. P. Foaden, Notes on Egyptian Agriculture (U.S. Department of Agriculture, Washington, 1904)',
    hawass:
      'Z. Hawass, "The Discovery of the Satellite Pyramid of Khufu (GI-d)", in Studies in Honor of William Kelly Simpson (Museum of Fine Arts, Boston, 1996)',
    hierakonpolis:
      'Hierakonpolis Expedition, "HK29 – The Burnt House", "HK29A: The Ceremonial Center" and "The ceremonial enclosure of Khasekhemwy: The Fort"',
    holscher:
      'U. Hölscher, The Excavation of Medinet Habu II: The Temples of the Eighteenth Dynasty (Oriental Institute, Chicago, 1939)',
    hume: 'W. F. Hume, The Principles and Objects of Geology, with Special Reference to the Geology of Egypt (Cairo, 1911)',
    kempHouse:
      'B. J. Kemp, "Site formation processes and the reconstruction of house P46.33", Amarna Reports VI (Egypt Exploration Society, London, 1995)',
    lehnerSatellite:
      'M. Lehner, The Pyramid Tomb of Hetep-heres and the Satellite Pyramid of Khufu (German Archaeological Institute, Cairo, 1985)',
    lepsius: 'K. R. Lepsius, Denkmäler aus Aegypten und Aethiopien, part II (Berlin, 1849–59)',
    lucasRocks:
      'A. Lucas, The Blackened Rocks of the Nile Cataracts and of the Egyptian Deserts (Survey Department, Cairo, 1905)',
    met: 'The Metropolitan Museum of Art, New York, collection online: models from the tomb of Meketre (20.3.1, 20.3.8, 20.3.11 to 20.3.13), a relief of Meryneith (21.2.25), copies of tomb paintings (30.4.57, 30.4.77, 31.6.2, 33.8.16)',
    morgan:
      "J. de Morgan, Recherches sur les origines de l'Égypte: Ethnographie préhistorique et tombeau royal de Négadah (Paris, 1897)",
    newberry: 'P. E. Newberry, The Life of Rekhmara (London, 1900)',
    nekhen24:
      'J. Paulson, "Scanning the Fort in High Density", and A. La Loggia, "Counting the Costs: A Project Manager\'s View of the Fort", Nekhen News 24 (2012)',
    petrieRifeh: 'W. M. F. Petrie, Gizeh and Rifeh (London, 1907)',
    quibell1: 'J. E. Quibell, Hierakonpolis, part I (London, 1900)',
    quibell2: 'J. E. Quibell and F. W. Green, Hierakonpolis, part II (London, 1902)',
    reisner: 'G. A. Reisner, Models of Ships and Boats (Cairo, 1913)',
    sheisha:
      'H. Sheisha and others, "Nile waterscapes facilitated the construction of the Giza pyramids during the 3rd millennium BCE", Proceedings of the National Academy of Sciences 119 (2022)',
    ti: "Le tombeau de Ti, drawn by L. Épron, F. Daumas and H. Wild (Institut français d'archéologie orientale, Cairo, 1939, 1953 and 1966)",
    tylor:
      'J. J. Tylor and F. Ll. Griffith, The Tomb of Paheri at El Kab (Egypt Exploration Fund, London, 1894)',
    uclWood: 'University College London, Digital Egypt for Universities, "Types of wood"',
    vinsonBoats: 'S. Vinson, "Boats (Use of)", UCLA Encyclopedia of Egyptology (2013)',
    wegner: 'J. Wegner, "The Palatial Residence of Wah-Sut", Expedition (Penn Museum)',
    zaid: 'A. Zaid (ed.), Date Palm Cultivation (Food and Agriculture Organization of the United Nations, Rome, 2002)',
  },
} as const;
