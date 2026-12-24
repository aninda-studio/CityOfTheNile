// SPDX-License-Identifier: GPL-3.0-or-later
//
// What each mission's history card rests on, as short citations. Every entry is taken from the
// "Sources" list of a research document in docs/research/egypt (the wording follows
// src/content/sources.ts, which lists them all); nothing is added from memory. The history card
// shows a mission's list under its text through the key `<mission text>.sources`.

const DEE_2013 =
  'M. Dee and others, "An absolute chronology for early Egypt using radiocarbon dating and Bayesian statistical modelling", Proceedings of the Royal Society A 469 (2013)';
const BRONK_RAMSEY_2010 =
  'C. Bronk Ramsey and others, "Radiocarbon-based chronology for dynastic Egypt", Science 328 (2010), abstract';
const KUPER_2006 =
  'R. Kuper and S. Kröpelin, "Climate-controlled Holocene occupation in the Sahara: motor of Africa\'s evolution", Science 313 (2006), abstract';
const LINSEELE_2014 =
  'V. Linseele and others, "New archaeozoological data from the Fayum \'Neolithic\' with a critical assessment of the evidence for early stock keeping in Egypt", PLoS ONE 9 (2014), abstract';
const ROSSEL_2008 =
  'S. Rossel and others, "Domestication of the donkey: timing, processes, and indicators", Proceedings of the National Academy of Sciences 105 (2008), abstract';
const BUTZER_1976 =
  'K. W. Butzer, Early Hydraulic Civilization in Egypt: A Study in Cultural Ecology (University of Chicago Press, 1976)';
const GHONEIM_2024 =
  'E. Ghoneim and others, "The Egyptian pyramid chain was built along the now abandoned Ahramat Nile Branch", Communications Earth & Environment 5 (2024)';
const AZIZ_2026 =
  'A. M. Aziz, R. Friedman and T. Attia, "Unveiling hidden prehistoric structure via high-resolution GPR survey at Hierakonpolis, Aswan, Egypt", Scientific Reports 16 (2026)';
const AERA_LOST_CITY = 'Ancient Egypt Research Associates, "The Lost City of the Pyramid Builders"';
const AP_2010 = 'Associated Press, "More Evidence Slaves Didn\'t Build Pyramids", CBS News (2010)';
const SHAW_2003 = 'J. Shaw, "Who Built the Pyramids?", Harvard Magazine (July–August 2003)';
const UCL_LAHUN = 'University College London, Digital Egypt for Universities, "Lahun"';
const HARTWIG_2022 =
  'M. Hartwig, "Daily Life in the Village of Hetep-Senusret (Lahun)", Michael C. Carlos Museum, Emory University (2022)';
const KAHUN_PLANNED_TOWN =
  '"A Planned Town of the Middle Kingdom: Kahun", Arts and Humanities Through the Eras, on Encyclopedia.com';
const DIGITAL_KARNAK = 'Digital Karnak (University of California, Santa Cruz), "Obelisks of Wadjet Hall"';
const DARNELL_2010 = 'J. C. Darnell, "Opet Festival", UCLA Encyclopedia of Egyptology (2010)';
const OBELISK_INSCRIPTION =
  'Time Trips, "The Inscription on Hatshepsut\'s Obelisk" (an English translation, based on that of Amir Hussein)';

/** A Wikipedia article the researchers read, cited by its title. */
const wikipedia = (title: string): string => `Wikipedia, "${title}"`;

/**
 * The valleys for free building state little history: how the plain lies and how the flood waters it
 * (Butzer), the shaduf and its pictures (Butzer and "Shadoof"), and the twelve centuries between the
 * step pyramid of mission 4 ("Pyramid of Djoser") and the obelisks of mission 8 ("Hatshepsut").
 */
const FREE_VALLEY: readonly string[] = [
  BUTZER_1976,
  wikipedia('Shadoof'),
  wikipedia('Pyramid of Djoser'),
  wikipedia('Hatshepsut'),
];

/** Short citations for each mission's history card, by mission id. */
export const MISSION_SOURCES: Readonly<Record<string, readonly string[]>> = {
  m1: [LINSEELE_2014, KUPER_2006, wikipedia('Prehistoric Egypt')],
  // Butzer: the oldest evidence of digging to lead the flood, and village water works older than kings.
  m2: [AZIZ_2026, DEE_2013, BUTZER_1976, wikipedia('Hierakonpolis'), wikipedia('Prehistoric Egypt')],
  // Ghoneim: the river's move eastward. "Prehistoric Egypt": the copper adzes of Maadi. "Palermo
  // Stone": the yearly flood heights. "Umm El Qa'ab": the royal tombs at Abydos. "Diary of Merer": the
  // oldest written papyri.
  m3: [
    DEE_2013,
    ROSSEL_2008,
    GHONEIM_2024,
    wikipedia('Narmer'),
    wikipedia('Prehistoric Egypt'),
    wikipedia('Palermo Stone'),
    wikipedia("Umm El Qa'ab"),
    wikipedia('Diary of Merer'),
  ],
  // "List of Egyptian pyramids": the other height of 60 m. "Sneferu": the pyramids of the afterword.
  m4: [
    BRONK_RAMSEY_2010,
    wikipedia('Pyramid of Djoser'),
    wikipedia('Imhotep'),
    wikipedia('List of Egyptian pyramids'),
    wikipedia('Sneferu'),
  ],
  // "Great Pyramid of Giza": size, stone and time. "Construction of the Egyptian pyramids": ramps,
  // gangs and the numbers of builders. "Diary of Merer": the boats from Tura. "Khufu": the dates of
  // the reign and the other scheme. The Lost City: the workers' town and its date. Shaw: "they were
  // not slaves", the duty of labour, and the bakeries of the later town. Associated Press: the
  // builders' tombs and the estimate of 10,000. "Great Sphinx of Giza": Khafre or Khufu. "Sneferu":
  // the ship of 100 cubits in his annals. "List of Egyptian pyramids" and "Pyramid of Menkaure": the
  // pyramids of the afterword.
  m5: [
    wikipedia('Great Pyramid of Giza'),
    wikipedia('Construction of the Egyptian pyramids'),
    wikipedia('Diary of Merer'),
    wikipedia('Khufu'),
    AERA_LOST_CITY,
    SHAW_2003,
    AP_2010,
    wikipedia('Great Sphinx of Giza'),
    wikipedia('Sneferu'),
    wikipedia('List of Egyptian pyramids'),
    wikipedia('Pyramid of Menkaure'),
  ],
  // "First Intermediate Period of Egypt": the rival houses and the debate. "Ankhtifi": the famine
  // text, the governor's tomb and the floods at Abu. "Pepi II Neferkare": the long reign, the
  // governors and the temples freed from tax. "4.2-kiloyear event": the dry phase and the doubts
  // about it. Butzer: low floods and feeble government. "Mentuhotep II": the reunion and why its year
  // is not known. "Valley of the Kings": the royal rock tombs, which are of a later age.
  m6: [
    wikipedia('First Intermediate Period of Egypt'),
    wikipedia('Ankhtifi'),
    wikipedia('Pepi II Neferkare'),
    wikipedia('4.2-kiloyear event'),
    BUTZER_1976,
    wikipedia('Mentuhotep II'),
    wikipedia('Valley of the Kings'),
  ],
  // The University College London pages: the excavation of the town, its plan, houses, granaries,
  // papyri and tools. Hartwig: the town's two names, the smaller figure for its size and the estimate
  // of 3,000 to 9,000 people. "A Planned Town of the Middle Kingdom: Kahun": the other account of its
  // houses (ten great ones, some 220 small ones). "Lake Moeris": the works in the lake country, who is
  // credited with them, the lake's name and the later kings. "Senusret II": the other dates of the
  // reign and the dike credited to him. "El Lahun": seven great houses, the granaries, the tools and
  // how long the town was lived in. "Kahun Papyri": the papers and their date. Butzer: the side
  // channel and the farmland of the lake country in this age. "Middle Kingdom of Egypt": the 45 years
  // of Amenemhat III. "Mersa Gawasis": the voyages to Punt of other kings of the line. "Ancient
  // Egyptian technology": when bronze became the main working metal. "Rope stretcher": the measuring
  // of the fields, and the tomb of c. 1400 BC that shows it.
  m7: [
    UCL_LAHUN,
    HARTWIG_2022,
    KAHUN_PLANNED_TOWN,
    BUTZER_1976,
    wikipedia('Lake Moeris'),
    wikipedia('Senusret II'),
    wikipedia('El Lahun'),
    wikipedia('Kahun Papyri'),
    wikipedia('Middle Kingdom of Egypt'),
    wikipedia('Mersa Gawasis'),
    wikipedia('Ancient Egyptian technology'),
    wikipedia('Rope stretcher'),
  ],
  // "Hatshepsut": her descent, the dates, the obelisks, the expeditions and what was done to her
  // memory. "Land of Punt": the five ships, the cargo and where Punt may have lain. Digital Karnak:
  // which obelisk still stands, its height and its fallen twin. "Mortuary Temple of Hatshepsut": the
  // terraced temple, its reliefs, its unknown designer and its excavation. "Karnak": Ipet-sut, its
  // beginning under Senusret I, the thirty kings and the later hall of columns. Darnell and "Opet
  // Festival": the festival, its month and its length. "Beautiful Festival of the Valley": the
  // festival of the dead. "List of Egyptian obelisks" and "Unfinished obelisk": heights, and the
  // obelisk left in the quarry. "Ancient Egyptian technology": bronze as the main working metal.
  // "Shadoof": the shaduf and its pictures. "New Kingdom of Egypt": the age.
  // The translation of the inscription on the standing obelisk's base: the electrum of the upper
  // parts (docs/research/egypt/03, source 41; one translation, not checked against a scholarly edition).
  m8: [
    wikipedia('Hatshepsut'),
    wikipedia('Land of Punt'),
    DIGITAL_KARNAK,
    OBELISK_INSCRIPTION,
    wikipedia('Mortuary Temple of Hatshepsut'),
    wikipedia('Karnak'),
    DARNELL_2010,
    wikipedia('Opet Festival'),
    wikipedia('Beautiful Festival of the Valley'),
    wikipedia('List of Egyptian obelisks'),
    wikipedia('Unfinished obelisk'),
    wikipedia('Ancient Egyptian technology'),
    wikipedia('Shadoof'),
    wikipedia('New Kingdom of Egypt'),
  ],
  'free-small': FREE_VALLEY,
  'free-medium': FREE_VALLEY,
  'free-large': FREE_VALLEY,
};
