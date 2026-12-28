// SPDX-License-Identifier: GPL-3.0-or-later
//
// What each mission's history card rests on: the works behind its three parts and its afterword, out of
// src/content/works.ts, so that a card names a work as the "About and sources" screen does. The card shows a mission's
// list under its text through the key `<mission text>.sources`; the works of the notes below it are added from
// note-works.ts.

import { LIFE_WORKS } from '../life-notes';
import { WORKS } from '../works';

const { river, early, later, economy, society, monuments } = WORKS;

/**
 * The valleys for free building state little history: how the plain lies and how the flood waters it (Butzer), and the
 * twelve centuries between the step pyramid of mission 4 and the obelisks of mission 8 (the two books of the museum).
 */
const FREE_VALLEY: readonly string[] = [river.butzer, early.pyramidArt, later.hayesScepter2];

/** Short citations for each mission's history card, by mission id. */
export const MISSION_SOURCES: Readonly<Record<string, readonly string[]>> = {
  // Linseele, Wendrich, Holdaway: the Faiyum, its bones, its pits, and no houses. Teeter, Hayes: Merimde and el-Omari,
  // the clay boat, the linen. Guyot: the huts of Tell el-Samara. Malleson: the grain and the date of el-Omari. Van
  // Neer: the fish of the flood. Kuper: the drying of the Sahara.
  m1: [
    early.linseele,
    early.wendrich,
    early.holdaway,
    early.teeterBefore,
    early.hayesAncient,
    early.guyot,
    river.malleson,
    early.vanNeer,
    early.kuper,
  ],
  // Teeter: breweries, the oval court, the buried beasts and their date. Van Neer and De Cupere: which beasts. Moeller:
  // how many people, and when. Aziz: the river at the town's door. Petrie and Quibell, Emery: mud brick in this age.
  // Nicholson, Wodzińska: pots without a wheel. Doherty: when the wheel came. Butzer: the oldest digging to lead the
  // flood. Dee: the dates.
  m2: [
    early.teeterBefore,
    LIFE_WORKS.nekhen30.full,
    early.moellerUrbanism,
    early.aziz,
    early.midantReynes,
    early.dee,
    river.butzer,
    early.petrieNaqada,
    economy.emeryBrick,
    economy.nicholsonPottery,
    economy.wodzinska,
    economy.doherty,
  ],
  // Teeter: the name of the city, the tombs at Saqqara and Abydos. Hayes 1953, Emery: Menes, Narmer or Aha. Herodotus:
  // the founding story. Midant-Reynes, Hayes 1965: Maadi and its copper. Egyptian Art: the annals. Tallet: the oldest
  // written papyri. Leach: the older blank roll. Ghoneim: the river's move eastward. Rossel: the donkey. Dee: the dates.
  m3: [
    early.dee,
    early.teeterBefore,
    early.emery,
    early.hayesScepter1,
    society.herodotus,
    early.midantReynes,
    early.hayesAncient,
    early.pyramidArt,
    monuments.tallet,
    economy.leach,
    early.rossel,
    river.ghoneim,
  ],
  // Egyptian Art: the pyramid's stages and height, Imhotep's titles, the stone vases. Landreau, Sullivan: its measures
  // and the tunnels. Bussmann: the pyramids of the afterword. Breasted: Sneferu's ships. Lucas: the copper of Sinai.
  m4: [
    early.bronkRamsey,
    early.pyramidArt,
    monuments.landreau,
    monuments.sullivanSaqqara,
    monuments.ministryPyramids,
    early.bussmann,
    early.breasted,
    economy.lucas,
  ],
  // Dash, Petrie: size. Edwards, Müller-Römer, Tallet, Associated Press: time, builders, ramps. Lehner 2004: gangs; 2014: the harbour.
  // Tallet: the boats from Tura and the last known year. AERA, Shaw, the plateau reports, Murray: the workers' town, its
  // date and its bakeries, and the town that nobody has dug. Harrell and Storemyr, Lightbody: the way from Tura. Lehner
  // 1991: Khafre or Khufu for the Sphinx. Breasted: the ships of 100 cubits. Lippert: courts are of later evidence.
  m5: [
    early.bronkRamsey,
    monuments.dash,
    monuments.petrieGizeh,
    monuments.edwards,
    monuments.mullerRomer,
    monuments.tallet,
    monuments.lehnerGangs,
    monuments.lehnerWaterfront,
    monuments.aeraLostCity,
    monuments.lehnerPlateau,
    monuments.murray,
    economy.shaw,
    monuments.associatedPress,
    economy.harrellQuarries,
    monuments.lightbody,
    monuments.ministryPyramids,
    monuments.lehnerSphinx,
    early.breasted,
    early.bussmann,
    society.lippert,
  ],
  // Müller-Wollermann: the end of the Old Kingdom and the rival houses. Coulon, Manassa: Ankhtifi and the famine.
  // Moeller: the floods at Abu. McKay, Walker, Zhao: the dry phase and the doubts about it. Butzer: low floods and
  // feeble government. Hayes: the governors' tombs, the reunion, and the kings' rock tombs of a later age.
  m6: [
    early.mullerWollermann,
    river.coulon,
    river.manassa,
    river.moellerFamine,
    river.butzer,
    river.mckay,
    river.walker,
    river.zhao,
    early.hayesScepter1,
    later.hayesScepter2,
  ],
  // Petrie, University College London, Doyen, Moeller, Hartwig: the town, its plan, houses, granaries and people.
  // Petrie 1891 with Griffith, Parkinson: the papers and their date. Butzer, Petrie 1889, Gardiner, Cruz-Uribe: the lake
  // country, its channel, its names and who is credited. Grajetzki: Amenemhat III. Murnane, Breasted, Mahfouz, Boston
  // University: the harbour for Punt. Breasted, Ancient Egypt Transformed: the stone of the king's first year. The
  // Inscriptions of Sinai: the mines and the physicians. Peet, Hayes 1959: the measuring of fields and the tomb that
  // shows it. Zinn, Lazaridis: schools. Lippert: courts. Lucas: bronze and copper.
  m7: [
    later.petrieKahun,
    later.petrieIllahun,
    later.parkinson,
    later.uclLahun,
    later.doyen,
    later.moellerLahun,
    later.hartwig,
    river.butzer,
    later.petrieHawara,
    later.gardinerWilbour,
    later.cruzUribe,
    later.grajetzki,
    early.hayesScepter1,
    later.hayesScepter2,
    later.murnane,
    early.breasted,
    later.mahfouz,
    later.bostonGawasis,
    later.oppenheim,
    economy.gardinerSinai,
    economy.peetRhind,
    society.zinn,
    society.lazaridis,
    society.lippert,
    economy.lucas,
  ],
  // Hayes, Creativity and Innovation: her reign, the terraced temple and its overseers. Breasted: the inscriptions of the
  // obelisk's base and of the voyage to Punt. Digital Karnak, Sullivan, University of Memphis, the ministry: Ipet-sut
  // and its obelisks. Engelbach: the obelisk left in the quarry, and how one is set up. Vinson, Ward, Dominy: ships and
  // Punt. Bard and Fattovich: the state of the harbour in her time. Darnell, Jauhiainen, Stadler: the festivals. Winlock,
  // Szafrański: the excavation. Lucas: bronze. Manassa Darnell: the court in the north. Lippert: courts. Butzer: the
  // shaduf and its pictures.
  m8: [
    later.hayesScepter2,
    later.galan,
    early.breasted,
    later.digitalKarnak,
    later.sullivanKarnak,
    later.ministryTemples,
    monuments.memphisHall,
    monuments.engelbachAswan,
    monuments.engelbachProblem,
    later.vinsonSea,
    later.bardFattovich,
    economy.ward,
    later.dominy,
    society.darnell,
    later.jauhiainen,
    later.stadler,
    later.winlock,
    later.szafranski,
    economy.lucas,
    later.manassaDarnell,
    society.lippert,
    river.butzer,
  ],
  'free-small': FREE_VALLEY,
  'free-medium': FREE_VALLEY,
  'free-large': FREE_VALLEY,
};
