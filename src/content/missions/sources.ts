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
const AZIZ_2026 =
  'A. M. Aziz, R. Friedman and T. Attia, "Unveiling hidden prehistoric structure via high-resolution GPR survey at Hierakonpolis, Aswan, Egypt", Scientific Reports 16 (2026)';

/** A Wikipedia article the researchers read, cited by its title. */
const wikipedia = (title: string): string => `Wikipedia, "${title}"`;

/** Short citations for each mission's history card, by mission id. */
export const MISSION_SOURCES: Readonly<Record<string, readonly string[]>> = {
  m1: [LINSEELE_2014, KUPER_2006, wikipedia('Prehistoric Egypt')],
  m2: [AZIZ_2026, DEE_2013, wikipedia('Hierakonpolis'), wikipedia('Prehistoric Egypt')],
  m3: [DEE_2013, ROSSEL_2008, wikipedia('Narmer'), wikipedia('Diary of Merer')],
  m4: [BRONK_RAMSEY_2010, wikipedia('Pyramid of Djoser'), wikipedia('Imhotep')],
};
