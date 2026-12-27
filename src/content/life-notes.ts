// SPDX-License-Identifier: GPL-3.0-or-later
//
// On which works the notes on beasts and birds rest (`life.note.<kind>` in src/content/text/life.en.ts), with the
// page or the plate. Every one of them was opened for the sheets in docs/research/life (birds.md, animals-wild.md,
// animals-kept.md, small-life.md), and those sheets were read a second time against them.
//
// The card of a living being names the works in short; the "About and sources" screen lists them in full
// (src/content/sources.ts). Authors and titles are names and are not translated.

export interface Work {
  /** As it stands in small print under a note. */
  readonly short: string;
  /** As it stands in the list of sources. */
  readonly full: string;
}

const works = {
  birds: {
    short: 'R. Bailleul-LeSuer (ed.), Between Heaven and Earth (2012)',
    full: 'R. Bailleul-LeSuer (ed.), Between Heaven and Earth: Birds in Ancient Egypt (University of Chicago, 2012)',
  },
  avian: {
    short: 'R. Bailleul-LeSuer, The Exploitation of Live Avian Resources (2016)',
    full: 'R. F. Bailleul-LeSuer, The Exploitation of Live Avian Resources in Pharaonic Egypt: A Socio-Economic Study (doctoral thesis, University of Chicago, 2016)',
  },
  shelley: {
    short: 'G. E. Shelley, Birds of Egypt (1872)',
    full: 'G. E. Shelley, A Handbook to the Birds of Egypt (London, 1872)',
  },
  whymper: {
    short: 'C. Whymper, Egyptian Birds (1909)',
    full: 'C. Whymper, Egyptian Birds for the Most Part Seen in the Nile Valley (London, 1909)',
  },
  adams: {
    short: 'A. L. Adams, Birds of Egypt and Nubia (1864)',
    full: 'A. L. Adams, "Notes and Observations on the Birds of Egypt and Nubia", Ibis 6 (1864)',
  },
  sherman: {
    short: 'A. R. Sherman, Birds by the Wayside (1915)',
    full: 'A. R. Sherman, "Birds by the Wayside, in Egypt and Nubia", Wilson Bulletin 27 (1915)',
  },
  baldIbis: {
    short: 'J. Janák, Northern Bald Ibis (2013)',
    full: 'J. Janák, "Northern Bald Ibis (Akh-Bird)", UCLA Encyclopedia of Egyptology (2013)',
  },
  saddleStork: {
    short: 'J. Janák, Saddle-billed Stork (2014)',
    full: 'J. Janák, "Saddle-billed Stork (Ba-Bird)", UCLA Encyclopedia of Egyptology (2014)',
  },
  diversity: {
    short: 'Animal Diversity Web, University of Michigan',
    full: 'Animal Diversity Web, University of Michigan Museum of Zoology',
  },
  mereruka: {
    short: 'P. Duell and others, The Mastaba of Mereruka (1938)',
    full: 'P. Duell and others, The Mastaba of Mereruka, parts I and II (Oriental Institute, Chicago, 1938)',
  },
  beniHasan: {
    short: 'P. E. Newberry, Beni Hasan (1893–1894)',
    full: 'P. E. Newberry, Beni Hasan, parts I and II (London, 1893–1894)',
  },
  beniHasan4: {
    short: 'F. Ll. Griffith (ed.), Beni Hasan IV (1900)',
    full: 'F. Ll. Griffith (ed.), Beni Hasan, part IV (London, 1900)',
  },
  ptahhetep: {
    short: 'N. de G. Davies, The Mastaba of Ptahhetep (1900–1901)',
    full: 'N. de G. Davies, The Mastaba of Ptahhetep and Akhethetep at Saqqareh, parts I and II (London, 1900–1901)',
  },
  meir: {
    short: 'A. M. Blackman, The Rock Tombs of Meir (1914–1915)',
    full: 'A. M. Blackman, The Rock Tombs of Meir, parts I and II (London, 1914–1915)',
  },
  ermanLife: {
    short: 'A. Erman, Life in Ancient Egypt (1894)',
    full: 'A. Erman, Life in Ancient Egypt (London, 1894)',
  },
  ermanTexts: {
    short: 'A. Erman, The Literature of the Ancient Egyptians (1927)',
    full: 'A. Erman, The Literature of the Ancient Egyptians, translated by A. M. Blackman (London, 1927)',
  },
  pyramidArt: {
    short: 'Egyptian Art in the Age of the Pyramids (1999)',
    full: 'Egyptian Art in the Age of the Pyramids (The Metropolitan Museum of Art, New York, 1999)',
  },
  met: {
    short: 'The Metropolitan Museum of Art, New York',
    full: 'The Metropolitan Museum of Art, New York, collection online: 544569 (the dog Ebony) and 557717 (the desert in the tomb of Qenamun)',
  },
  klunzinger: {
    short: 'C. B. Klunzinger, Upper Egypt (1878)',
    full: 'C. B. Klunzinger, Upper Egypt: Its People and Its Products (London, 1878)',
  },
  hayes: {
    short: 'W. C. Hayes, The Scepter of Egypt I (1953)',
    full: 'W. C. Hayes, The Scepter of Egypt, part I (The Metropolitan Museum of Art, New York, 1953)',
  },
  nekhen21: { short: 'Nekhen News 21 (2009)', full: 'Nekhen News 21 (Friends of Nekhen, 2009)' },
  nekhen30: {
    short: 'W. Van Neer and B. De Cupere, Nekhen News 30 (2018)',
    full: 'W. Van Neer and B. De Cupere, "Skilled in camouflage: Barbary sheep in the elite cemetery", Nekhen News 30 (Friends of Nekhen, 2018)',
  },
  nekhen33: {
    short: 'W. Van Neer and B. De Cupere, Nekhen News 33 (2021)',
    full: 'W. Van Neer and B. De Cupere, "Animals for food, prestige and ritual", Nekhen News 33 (Friends of Nekhen, 2021)',
  },
  hierakonpolis: {
    short: 'Hierakonpolis Expedition',
    full: 'Hierakonpolis Expedition, "HK6: the elite cemetery"',
  },
  cats: {
    short: 'W. Van Neer and others, Journal of Archaeological Science 45 (2014)',
    full: 'W. Van Neer, V. Linseele, R. Friedman and B. De Cupere, "More evidence for cat taming at the Predynastic elite cemetery of Hierakonpolis (Upper Egypt)", Journal of Archaeological Science 45 (2014), abstract',
  },
  mammals: {
    short: 'D. J. Osborn and I. Helmy, Land Mammals of Egypt (1980)',
    full: 'D. J. Osborn and I. Helmy, The Contemporary Land Mammals of Egypt (Including Sinai) (Field Museum, Chicago, 1980)',
  },
  reptiles: {
    short: 'J. Anderson, Zoology of Egypt: Reptilia and Batrachia (1898)',
    full: 'J. Anderson, Zoology of Egypt: Reptilia and Batrachia (London, 1898)',
  },
  mammalia: {
    short: 'J. Anderson and W. E. de Winton, Zoology of Egypt: Mammalia (1902)',
    full: 'J. Anderson and W. E. de Winton, Zoology of Egypt: Mammalia (London, 1902)',
  },
  fishes: {
    short: 'G. A. Boulenger, The Fishes of the Nile (1907)',
    full: 'G. A. Boulenger, The Zoology of Egypt: The Fishes of the Nile (London, 1907)',
  },
  faiyum: {
    short: 'V. Linseele and others, PLoS ONE 9 (2014)',
    full: 'V. Linseele and others, "New archaeozoological data from the Fayum \'Neolithic\' with a critical assessment of the evidence for early stock keeping in Egypt", PLoS ONE 9 (2014), abstract',
  },
  gazelle: {
    short: 'Å. Strandberg, The Gazelle in Ancient Egyptian Art (2009)',
    full: 'Å. Strandberg, The Gazelle in Ancient Egyptian Art: Image and Meaning (Uppsala University, 2009)',
  },
  breasted: {
    short: 'J. H. Breasted, Ancient Records of Egypt II (1906)',
    full: 'J. H. Breasted, Ancient Records of Egypt, volume II (Chicago, 1906)',
  },
  ritner: {
    short: 'R. K. Ritner, The Mechanics of Ancient Egyptian Magical Practice (1993)',
    full: 'R. K. Ritner, The Mechanics of Ancient Egyptian Magical Practice (Oriental Institute, Chicago, 1993)',
  },
  petrie: {
    short: 'W. M. F. Petrie, Illahun, Kahun and Gurob (1891)',
    full: 'W. M. F. Petrie, Illahun, Kahun and Gurob, 1889–90 (London, 1891)',
  },
  ebers: {
    short: 'Papyrus Ebers, translated by A. Sinclair after L. Popko',
    full: 'Papyrus Ebers, translated by A. Sinclair after L. Popko, Science in Ancient Egypt, Saxon Academy of Sciences and Humanities, Leipzig',
  },
  cattle: {
    short: 'N. Leary, Arts 10 (2021)',
    full: 'N. Leary, "Fit for the Job: Proportion and the Portrayal of Cattle in Egyptian Old and Middle Kingdom Elite Tomb Imagery", Arts 10 (2021)',
  },
  pigs: {
    short: 'L. C. Bertini, doctoral thesis, Durham University (2011)',
    full: 'L. C. Bertini, "Changes in Suid and Caprine Husbandry Practices Throughout Dynastic Egypt Using Linear Enamel Hypoplasia (LEH)" (doctoral thesis, Durham University, 2011)',
  },
} as const satisfies Readonly<Record<string, Work>>;

export type WorkId = keyof typeof works;
export const LIFE_WORKS: Readonly<Record<WorkId, Work>> = works;

/** Where in a work: a page, a plate, a number; or nothing, when the whole of it is on the subject. */
export type Reference = readonly [work: WorkId, where: string];

export const LIFE_NOTES: Readonly<Record<string, readonly Reference[]>> = {
  ibis: [['avian', 'pp. 113, 437']],
  glossyibis: [['avian', 'p. 435, table 33']],
  hermitibis: [['baldIbis', '']],
  egret: [['birds', 'pp. 152–154']],
  littleegret: [['avian', 'table 33']],
  heron: [
    ['birds', 'pp. 23–28'],
    ['avian', 'figs 33–34'],
  ],
  nightheron: [
    ['avian', 'p. 139'],
    ['whymper', ''],
  ],
  stork: [['avian', 'pp. 111–118, 156']],
  blackstork: [['avian', 'table 33']],
  saddlebill: [['saddleStork', '']],
  spoonbill: [
    ['whymper', ''],
    ['avian', 'table 33'],
  ],
  flamingo: [
    ['birds', 'pp. 83–89'],
    ['avian', 'table 33'],
  ],
  pelican: [['avian', 'p. 342']],
  cormorant: [['avian', 'p. 114']],
  crane: [['whymper', '']],
  wildgoose: [['birds', 'p. 15']],
  nilegoose: [['birds', 'pp. 152–154']],
  duck: [['avian', 'pp. 132–169, fig. 12']],
  teal: [
    ['avian', 'table 33'],
    ['diversity', ''],
  ],
  coot: [
    ['birds', 'pp. 23–28'],
    ['avian', 'table 33'],
  ],
  moorhen: [['avian', 'table 31']],
  lapwing: [['adams', 'p. 30']],
  northlapwing: [
    ['birds', 'p. 88'],
    ['avian', 'pp. 9–10'],
  ],
  plover: [
    ['birds', 'p. 125'],
    ['whymper', ''],
  ],
  avocet: [['avian', 'fig. 22']],
  kingfisher: [['birds', 'pp. 91–97']],
  hoopoe: [['birds', 'pp. 23–28, 148']],
  dove: [['avian', 'p. 348']],
  sparrow: [['birds', 'pp. 171–176']],
  swallow: [['birds', 'pp. 83–89']],
  swift: [
    ['shelley', 'p. 172'],
    ['diversity', ''],
  ],
  wagtail: [['birds', 'pp. 152–154']],
  yellowwagtail: [['shelley', 'pp. 128–130']],
  quail: [['avian', 'fig. 18']],
  crow: [['adams', 'p. 7']],
  raven: [['shelley', 'p. 158']],
  kite: [['birds', 'pp. 91–97']],
  vulture: [['shelley', 'p. 211']],
  griffon: [['birds', 'p. 61']],
  falcon: [['birds', 'p. 174']],
  owl: [
    ['birds', 'pp. 175–176'],
    ['whymper', ''],
  ],
  beeeater: [
    ['avian', 'table 33'],
    ['whymper', ''],
  ],
  lark: [
    ['avian', 'table 31'],
    ['sherman', 'p. 383'],
  ],
  sandgrouse: [
    ['shelley', 'p. 218'],
    ['avian', 'p. 139'],
  ],
  cow: [['meir', 'II pl. VII']],
  ox: [
    ['cattle', ''],
    ['ermanLife', 'p. 437'],
  ],
  calf: [['ptahhetep', 'I pl. XXI']],
  donkey: [['beniHasan', 'I pl. XXX']],
  foal: [['beniHasan', 'II pl. XII']],
  sheep: [['ermanLife', 'p. 441']],
  ram: [
    ['mereruka', 'pl. 169'],
    ['beniHasan', 'I pl. XXX'],
  ],
  lamb: [['klunzinger', 'pp. 132–133']],
  goat: [['pyramidArt', 'pp. 224, 227']],
  kid: [['beniHasan', 'I pl. XXX, II pl. VII']],
  pig: [['pigs', 'pp. 106, 109']],
  piglet: [['pigs', '']],
  dog: [['ermanLife', 'p. 440']],
  cur: [['hayes', 'pp. 223–224']],
  hound: [
    ['met', '544569'],
    ['meir', 'I p. 33'],
  ],
  puppy: [['pyramidArt', 'p. 402']],
  cat: [
    ['cats', ''],
    ['nekhen33', 'p. 10'],
  ],
  goose: [['beniHasan', 'II pl. XIV']],
  gosling: [['avian', 'pp. 326–330']],
  yardduck: [['avian', 'pp. 337–338']],
  tamecrane: [['mereruka', 'pls 52–53']],
  monkey: [
    ['ermanLife', 'pp. 243–244'],
    ['nekhen21', 'pp. 24–25'],
  ],
  baboon: [['pyramidArt', 'pp. 403–406']],
  'pen-oryx': [['mereruka', 'pl. 153']],
  'pen-ibex': [['mereruka', 'pls 50–51']],
  'pen-gazelle': [['ptahhetep', 'I pl. XXI']],
  hippo: [['ermanTexts', 'p. 193']],
  hippocalf: [
    ['nekhen21', 'p. 12'],
    ['nekhen33', 'p. 7'],
  ],
  crocodile: [['ritner', 'pp. 227–228']],
  turtle: [
    ['faiyum', ''],
    ['reptiles', 'p. 34'],
  ],
  monitor: [['diversity', '']],
  mullet: [['fishes', 'p. xxxii']],
  gazelle: [['met', '557717']],
  fawn: [['gazelle', 'pp. 25–28']],
  hartebeest: [
    ['gazelle', 'p. 14'],
    ['mammals', 'p. 485'],
  ],
  oryx: [['mereruka', 'pl. 25']],
  ibex: [['mammals', 'p. 520']],
  barbarysheep: [['nekhen30', 'pp. 17–18']],
  ostrich: [
    ['faiyum', ''],
    ['hierakonpolis', ''],
  ],
  aurochs: [['breasted', '§§ 863–864']],
  wildass: [
    ['mammals', 'p. 472'],
    ['nekhen30', 'p. 17'],
  ],
  jackal: [
    ['faiyum', ''],
    ['mammals', 'p. 370'],
    ['mammalia', 'p. 215'],
  ],
  fox: [['gazelle', 'pp. 19, 85']],
  hyena: [['mereruka', 'pl. 153']],
  hare: [['met', '557717']],
  hedgehog: [['ptahhetep', 'I pl. XXII']],
  mongoose: [['mereruka', 'pl. 19']],
  junglecat: [['beniHasan4', 'pl. V']],
  boar: [
    ['faiyum', ''],
    ['mammals', 'pp. 475–477'],
  ],
  striped: [['diversity', '']],
  rat: [['petrie', 'p. 8']],
  mouse: [['ebers', 'no. 847']],
  lizard: [['reptiles', 'p. 189']],
  cobra: [['reptiles', 'pp. 314–316']],
  bat: [['beniHasan', 'II pl. IV']],
  housebat: [['mammalia', 'p. 149']],
};

const owns = Object.prototype.hasOwnProperty;

/** The small print under a note: each work in short with its page; empty for a kind without a note. */
export function referencesOf(kind: string): string {
  const list = owns.call(LIFE_NOTES, kind) ? LIFE_NOTES[kind] : [];
  return list.map(([work, where]) => LIFE_WORKS[work].short + (where && `, ${where}`)).join('; ');
}
