// SPDX-License-Identifier: GPL-3.0-or-later
//
// The works the game's history rests on, for the "About and sources" screen. Every entry is taken
// from the "Sources" list of a research document in docs/research/egypt or docs/research/life: the
// works that document records as opened and read. Nothing is added from memory, so the standard books
// the researchers recalled but did not re-read are absent, as are pages seen only as search extracts.
//
// Also left out: works on times after the New Kingdom (the game does not go there), and those on
// museum practice and on art licences, which shaped how the game is made but not its history.
// A work that served several subjects is listed once, under the first of them.
//
// Headings and the framing sentences are text for players and live in the text table
// (src/content/text/history.en.ts); authors and titles are names and are not translated.

import { LIFE_WORKS } from './life-notes';

/** One subject's sources. */
export interface SourceGroup {
  /** Text key of the heading. */
  readonly title: string;
  /** Books, papers and web pages as short citations: author, title, year where the research gives one. */
  readonly works: readonly string[];
  /** Titles of the Wikipedia articles read; shown in one sentence through SOURCES_WIKIPEDIA_KEY. */
  readonly wikipedia: readonly string[];
}

/** Text key of the paragraph above the list: what the list is, and how far to trust it. */
export const SOURCES_INTRO_KEY = 'note.sources.intro';

/** Text key of the sentence that lists a group's Wikipedia articles; its {titles} is the joined list. */
export const SOURCES_WIKIPEDIA_KEY = 'note.sources.wikipedia';

/** What the notes on beasts and birds rest on; the paper on the Faiyum stands under the early villages. */
const BEASTS_AND_BIRDS: readonly string[] = Object.entries(LIFE_WORKS)
  .filter(([id]) => id !== 'faiyum')
  .map(([, work]) => work.full);

export const SOURCES: readonly SourceGroup[] = [
  {
    // docs/research/egypt/01-nile-geography-and-flood.md
    title: 'note.sources.river',
    works: [
      'K. W. Butzer, Early Hydraulic Civilization in Egypt: A Study in Cultural Ecology (University of Chicago Press, 1976)',
      'D. Koutsoyiannis and A. Georgakakos, "Lessons from the long flow records of the Nile: determinism vs indeterminism and maximum entropy", presentation slides, National Technical University of Athens (2006)',
      'Pliny the Elder, Natural History, book 5, sections 57 to 58: the Latin text, and the translation of J. Bostock and H. T. Riley (1855)',
      'Strabo, Geography 17.1.3, translated by H. C. Hamilton and W. Falconer',
      'O. Siegel, "Borderscape Blog 10: Nilometers", Borderscape Project (2022)',
      'E. Ghoneim and others, "The Egyptian pyramid chain was built along the now abandoned Ahramat Nile Branch", Communications Earth & Environment 5 (2024)',
      'S. L. D. Katary, "Land-Tenure in the New Kingdom: The Role of Women Smallholders and the Military", Proceedings of the British Academy 96 (1999)',
    ],
    wikipedia: [
      'Nile',
      'Flooding of the Nile',
      'Nilometer',
      'Egyptian calendar',
      'Famine Stela',
      'Ankhtifi',
      '4.2-kiloyear event',
      'African humid period',
      'Diary of Merer',
      'Cataracts of the Nile',
      'Shadoof',
    ],
  },
  {
    // docs/research/egypt/02-origins-to-old-kingdom.md
    title: 'note.sources.early',
    works: [
      'M. Dee and others, "An absolute chronology for early Egypt using radiocarbon dating and Bayesian statistical modelling", Proceedings of the Royal Society A 469 (2013)',
      'C. Bronk Ramsey and others, "Radiocarbon-based chronology for dynastic Egypt", Science 328 (2010), abstract',
      'R. Kuper and S. Kröpelin, "Climate-controlled Holocene occupation in the Sahara: motor of Africa\'s evolution", Science 313 (2006), abstract',
      'I. Crevecoeur and others, "New insights on interpersonal violence in the Late Pleistocene based on the Nile valley cemetery of Jebel Sahaba", Scientific Reports 11 (2021), abstract',
      'V. Linseele and others, "New archaeozoological data from the Fayum \'Neolithic\' with a critical assessment of the evidence for early stock keeping in Egypt", PLoS ONE 9 (2014), abstract',
      'J. Jones and others, "Evidence for prehistoric origins of Egyptian mummification in late Neolithic burials", PLoS ONE 9 (2014), abstract',
      'P. E. McGovern, A. Mirzoian and G. R. Hall, "Ancient Egyptian herbal wines", Proceedings of the National Academy of Sciences 106 (2009)',
      'S. Rossel and others, "Domestication of the donkey: timing, processes, and indicators", Proceedings of the National Academy of Sciences 105 (2008), abstract',
      'A. M. Aziz, R. Friedman and T. Attia, "Unveiling hidden prehistoric structure via high-resolution GPR survey at Hierakonpolis, Aswan, Egypt", Scientific Reports 16 (2026)',
    ],
    wikipedia: [
      'Prehistoric Egypt',
      'Hierakonpolis',
      'Narmer',
      'Ancient Egyptian retainer sacrifices',
      'Sneferu',
      'Pyramid of Djoser',
      'Palermo Stone',
      'Abu Gorab',
      'Harkhuf',
      'Autobiography of Weni',
      'Pepi II Neferkare',
      'First Intermediate Period of Egypt',
      'Mentuhotep II',
      'Imhotep',
      'Khufu',
    ],
  },
  {
    // docs/research/egypt/03-middle-and-new-kingdom.md
    title: 'note.sources.later',
    works: [
      'C. Stantis and others, "Who were the Hyksos? Challenging traditional narratives using strontium isotope (87Sr/86Sr) analysis of human remains from ancient Egypt", PLoS ONE 15 (2020)',
      'University College London, Digital Egypt for Universities, "Lahun"',
      'Digital Karnak (University of California, Santa Cruz), "Obelisks of Wadjet Hall"',
      'Time Trips, "The Inscription on Hatshepsut\'s Obelisk" (an English translation, based on that of Amir Hussein)',
    ],
    wikipedia: [
      'El Lahun',
      'Middle Kingdom of Egypt',
      'Buhen',
      'Semna Despatches',
      'Mersa Gawasis',
      'Hyksos',
      'Kerma culture',
      'New Kingdom of Egypt',
      'Hatshepsut',
      'Battle of Megiddo (15th century BC)',
      'Amarna',
      'Amarna letters',
      'Battle of Kadesh',
      'Merneptah Stele',
      'Deir el-Medina',
      'Papyrus Harris I',
      'Opet Festival',
      'Uluburun shipwreck',
      'Late Bronze Age collapse',
      'Viceroy of Kush',
      'Ramesses XI',
      'Lake Moeris',
      'Land of Punt',
      'Mortuary Temple of Hatshepsut',
      'Ramesses III',
      'Abbott Papyrus',
      'Senusret III',
      'List of Egyptian obelisks',
      'Karnak',
      'Beautiful Festival of the Valley',
      'Kahun Papyri',
    ],
  },
  {
    // docs/research/egypt/05-economy-labour-technology-trade.md
    title: 'note.sources.economy',
    works: [
      'B. Haring, "Economy", UCLA Encyclopedia of Egyptology (2009)',
      'S. L. D. Katary, "Taxation (until the End of the Third Intermediate Period)", UCLA Encyclopedia of Egyptology (2011)',
      '"Prices of Commodities", World Eras, on Encyclopedia.com',
      '"Skilled Workers at Deir el Medina", World Eras, on Encyclopedia.com',
      'J. Shaw, "Who Built the Pyramids?", Harvard Magazine (July–August 2003)',
      'Ancient Egypt Research Associates, "Feeding Pyramid Workers"',
    ],
    wikipedia: [
      'Ancient Egyptian units of measurement',
      'Deir el-Medina strikes',
      'Ushabti',
      'Slavery in ancient Egypt',
      'Giza pyramid complex',
      'Djehutihotep',
      'Khufu ship',
      'Wadi Hammamat',
      'Ancient Egyptian technology',
      'Pulley',
      'Ramesses IV',
    ],
  },
  {
    // docs/research/egypt/06-society-religion-daily-life.md
    title: 'note.sources.society',
    works: [
      '"Temple Personnel", World Eras, on Encyclopedia.com',
      'J. C. Darnell, "Opet Festival", UCLA Encyclopedia of Egyptology (2010)',
      'Herodotus, Histories, book 2, translated by G. Rawlinson',
      'The Fitzwilliam Museum, Cambridge, "Spell 125", Book of the Dead of Ramose',
      'M. Rageot and others, "Biomolecular analyses enable new insights into ancient Egyptian embalming", Nature (2023), abstract',
      'Amarna Project, "Amarna Cemetery Project"',
      '"A Planned Town of the Middle Kingdom: Kahun", Arts and Humanities Through the Eras, on Encyclopedia.com',
      'M. Hartwig, "Daily Life in the Village of Hetep-Senusret (Lahun)", Michael C. Carlos Museum, Emory University (2022)',
      'B. Kemp, "Main City", Amarna Project',
      'N. Gräßler, "Stung by a scorpion", Manuscript of the Month 2016.06, Centre for the Study of Manuscript Cultures, University of Hamburg (2016)',
      'S. Zakrzewski, "Life Expectancy", UCLA Encyclopedia of Egyptology (2015)',
      'J. H. Johnson, "Women\'s Legal Rights in Ancient Egypt", University of Chicago (2002)',
    ],
    wikipedia: ['Sed festival', 'Min (god)', 'Rope stretcher'],
  },
  {
    // docs/research/egypt/07-monuments-and-construction.md
    title: 'note.sources.monuments',
    works: [
      'J. Shurkin, "Bureaucracy, Meat Production Crucial To Building Egypt\'s Pyramids", Inside Science, American Institute of Physics (2013)',
      'University of Memphis, Karnak Great Hypostyle Hall Project, "About the Hall"',
      'Associated Press, "More Evidence Slaves Didn\'t Build Pyramids", CBS News (2010)',
      'Ancient Egypt Research Associates, "The Lost City of the Pyramid Builders"',
    ],
    wikipedia: [
      'Great Pyramid of Giza',
      'Construction of the Egyptian pyramids',
      'List of Egyptian pyramids',
      'Meidum',
      'Bent Pyramid',
      'Red Pyramid',
      'Pyramid of Khafre',
      'Great Sphinx of Giza',
      'Pyramid of Menkaure',
      'Pyramid of Unas',
      'Pyramid Texts',
      'Pyramid of Pepi II',
      'Pyramid of Senusret II',
      'Hawara',
      'Valley of the Kings',
      "Umm El Qa'ab",
      'Mastaba',
      'Unfinished obelisk',
      'Great Hypostyle Hall',
      'Luxor Temple',
      'Abu Simbel',
      'Ramesseum',
      'Colossi of Memnon',
      'Talatat',
      'Egyptian sun temple',
      'Malkata',
      'Sadd el-Kafara',
      'Lateran Obelisk',
      'Obelisk',
      'Hatnub',
      'List of largest monoliths',
      'Buried Pyramid',
      'Temple of Amenhotep IV',
    ],
  },
  {
    // docs/research/egypt/08-sites-gazetteer-and-pitfalls.md
    title: 'note.sources.places',
    works: ['Amarna Project, "South Tombs Cemetery"'],
    wikipedia: ['Abydos, Egypt', 'Kerma', 'Pharaoh', 'Senusret II', 'Arsenical bronze'],
  },
  {
    // docs/research/life/birds.md, animals-wild.md, animals-kept.md, small-life.md
    title: 'note.sources.animals',
    works: BEASTS_AND_BIRDS,
    wikipedia: [],
  },
];
