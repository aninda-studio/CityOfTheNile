// SPDX-License-Identifier: GPL-3.0-or-later
//
// On which works each history note rests: the notes of src/content/text/history.en.ts and those that a mission has of
// its own (`mission.<id>.as.….h`). The history card of a mission lists the works of the notes it shows after the
// mission's own; docs/design/notes/history-notes.md says for each note where in the works the evidence stands and how
// sure it is. A note that is not named here has not been checked: a test asks for every one.

import { LIFE_WORKS } from './life-notes';
import { WORKS } from './works';

const { river, early, later, economy, society, monuments, pictures } = WORKS;
const birds = LIFE_WORKS.birds.full;
const mereruka = LIFE_WORKS.mereruka.full;

/** The low turning stand of the potters in missions 2 to 5, and the first signs of a wheel. */
const TURNING_STAND: readonly string[] = [economy.wodzinska, economy.nicholsonPottery, economy.doherty];
/** The breweries of Nekhen and Abydos. */
const FIRST_BREWERIES: readonly string[] = [
  early.breweriesNekhen,
  early.teeterBefore,
  early.peetAbydos,
  early.harvardBrewery,
];

export const NOTE_WORKS: Readonly<Record<string, readonly string[]>> = {
  // ---- buildings: homes and food
  'b.house.h': [society.kamel, early.moellerUrbanism, society.kemp, later.hartwig],
  'b.granary.h': [economy.haring, economy.katary, economy.bardonova, mereruka],
  'b.fishery.h': [early.linseele, early.vanNeer, economy.vymazalovaRations],
  'b.garden.h': [river.butzer, river.malleson, economy.vymazalovaRations],
  'b.pasture.h': [economy.aeraFeeding, economy.shurkin, river.butzer],
  'b.dateGrove.h': [river.flowers, river.butzer, pictures.zaid],
  'b.huntersCamp.h': [early.linseele, early.guyot, river.butzer, early.teeterBefore],
  'b.bakery.h': [economy.shaw, monuments.murray, economy.aeraFeeding],

  // ---- buildings: water
  'b.well.h': [economy.driauxState, economy.driauxWater, society.kemp],
  'b.nilometer.h': [river.borchardt, river.neale, early.pyramidArt],
  'b.shaduf.h': [river.malleson, river.butzer],

  // ---- buildings: materials
  'b.reedCutter.h': [early.hayesAncient, society.amarnaCemetery, early.pyramidArt],
  'b.brickyard.h': [economy.emeryBrick, monuments.emeryArchitecture],
  'b.woodcutter.h': [river.butzer, economy.lucas, early.breasted],
  'b.quarry.h': [
    economy.harrellQuarries,
    economy.bloxam,
    monuments.engelbachAswan,
    monuments.engelbachProblem,
    monuments.lightbody,
  ],

  // ---- buildings: crafts
  'b.potter.h': [economy.nicholsonPottery, economy.nicholsonKilns, economy.knoblauch],
  'b.weaver.h': [economy.lingRoth, early.hayesAncient, economy.haring],
  'b.papyrusMaker.h': [economy.leach, monuments.tallet],
  'b.coppersmith.h': [economy.davey, economy.lucas],
  'b.goldsmith.h': [economy.klemm, economy.harrellGems, economy.lucas],

  // ---- buildings: trade and transport
  'b.storehouse.h': [economy.eyreVillage, economy.haring, economy.katary],
  'b.market.h': [economy.bartaFetekti, economy.haring],
  'b.dock.h': [monuments.tallet, economy.vinsonTransport, economy.haring, economy.eyreVillage],
  'b.ferry.h': [river.butzer, river.willcocks, economy.koppJunk, economy.harrellQuarries],

  // ---- buildings: the town and its offices
  'b.townCentre.h': [later.moellerLahun, river.butzer],
  'b.scribes.h': [economy.peetRhind, society.zinn, society.lazaridis, early.teeterBefore],
  'b.school.h': [society.zinn, society.lazaridis, society.erman, society.ramesseumSchool],
  'b.court.h': [society.lippert, economy.eyreLabour, society.johnson],
  'b.physician.h': [early.breasted, economy.gardinerSinai, society.ritner, society.grassler],
  'b.guardPost.h': [early.breasted, later.peetRobberies, society.teeterMeresamun],
  'b.expeditionOffice.h': [early.breasted, economy.koppJunk],

  // ---- buildings: worship, burial and the great works
  'b.shrine.h': [society.pinch, later.stadler],
  'b.temple.h': [society.sullivanRitual, economy.haring],
  'b.cemetery.h': [society.amarnaCemetery],
  'b.mastaba.h': [monuments.emeryArchitecture, early.pyramidArt],
  'b.whiteWalls.h': [early.teeterBefore, society.herodotus],
  'b.stepPyramid.h': [
    early.pyramidArt,
    early.wilkinson,
    monuments.landreau,
    monuments.sullivanSaqqara,
    monuments.ministryPyramids,
  ],
  'b.pyramid.h': [
    monuments.dash,
    monuments.petrieGizeh,
    monuments.edwards,
    monuments.mullerRomer,
    monuments.tallet,
    monuments.associatedPress,
    monuments.ministryPyramids,
  ],
  'b.sunTemple.h': [early.barta, monuments.nuzzolo, early.pyramidArt],
  'b.greatTemple.h': [later.sullivanKarnak, later.ministryTemples],
  'b.rockTomb.h': [early.hayesScepter1, later.hayesScepter2, later.peetRobberies],
  'b.obelisks.h': [
    early.breasted,
    later.galan,
    later.digitalKarnak,
    later.sullivanKarnak,
    monuments.engelbachProblem,
  ],

  // ---- discoveries
  'disc.nilometer.h': [early.breasted, river.neale, river.strabo],
  'disc.recordKeeping.h': [early.teeterBefore, monuments.tallet, economy.katary, early.emery],
  'disc.pottersWheel.h': [economy.nicholsonPottery, economy.wodzinska, economy.doherty, early.breasted],
  'disc.brickMoulds.h': [economy.emeryBrick, later.griffithKahun],
  'disc.copperTools.h': [early.midantReynes, early.hayesAncient, economy.lucas],
  'disc.oxPlough.h': [early.emery, early.pyramidArt, river.butzer],
  'disc.granaryDesign.h': [early.wendrich, economy.bardonova],
  'disc.stoneMasonry.h': [early.pyramidArt, early.wilkinson, monuments.ministryPyramids],
  'disc.sledge.h': [economy.delvaux, economy.monnier, economy.fall],
  'disc.ramps.h': [
    economy.harrellQuarries,
    monuments.liverpoolRamp,
    monuments.edwards,
    monuments.mullerRomer,
  ],
  'disc.plankBoats.h': [economy.ward, economy.vanhulle, early.pyramidArt],
  'disc.weights.h': [economy.haring, economy.deirDatabase, society.fitzwilliam],
  'disc.medicine.h': [society.breastedSurgical, society.ritner],
  'disc.starCalendar.h': [river.parker, early.breasted],
  'disc.shaduf.h': [river.malleson, river.butzer, river.yannopoulos],
  'disc.bronze.h': [economy.davey, economy.lucas, economy.powell],

  // ---- goods
  'good.grain.h': [river.malleson, river.willcocks],
  'good.fish.h': [river.butzer, early.linseele, economy.vymazalovaRations],
  'good.vegetables.h': [economy.vymazalovaRations, river.butzer],
  'good.meat.h': [early.linseele, birds],
  'good.dates.h': [river.flowers, river.butzer],
  'good.rations.h': [economy.vymazalovaRations, economy.turinStrike, economy.grandet, economy.eyreLabour],
  'good.reeds.h': [river.butzer, early.hayesAncient, society.amarnaCemetery],
  'good.mudbrick.h': [economy.emeryBrick, society.kemp],
  'good.wood.h': [river.butzer, economy.lucas, early.breasted],
  'good.limestone.h': [economy.harrellQuarries, monuments.tallet, monuments.aeraQuarry],
  'good.granite.h': [monuments.petrieGizeh, early.pyramidArt, economy.harrellQuarries],
  'good.copper.h': [economy.davey, economy.lucas, economy.haring],
  'good.pottery.h': [economy.nicholsonPottery, monuments.murray],
  'good.flax.h': [river.butzer, pictures.foadenNotes, economy.lingRoth, economy.lucas],
  'good.linen.h': [economy.lingRoth, economy.haring],
  'good.papyrus.h': [economy.leach, economy.vymazalovaAccounts, society.woods],
  'good.tools.h': [economy.lucas, economy.davey],
  'good.jewellery.h': [economy.harrellGems, economy.lucas, economy.nicholsonFaience],
  'good.cedar.h': [early.breasted, economy.ward, early.pyramidArt],
  'good.incense.h': [later.vinsonSea, later.dominy, early.breasted],
  'good.gold.h': [economy.klemm, economy.haring],

  // ---- general notes
  'note.flood': [river.willcocks, river.foadenFletcher, river.malleson, river.lyons],
  'note.floodNames': [river.pliny],
  'note.forecast': [river.neale, river.borchardt],
  'note.land': [river.butzer, river.willcocks],
  'note.homes': [later.doyen],
  'note.labour': [economy.loprieno, economy.roth, early.breasted, monuments.ministryWorkers],
  'note.value': [economy.haring, economy.katary, economy.eyreVillage],
  'note.maat': [society.teeterMaat, society.erman],
  'note.music': [society.emerit, society.teeterMeresamun],

  // ---- notes that a mission has of its own
  'mission.m1.as.b.house.h': [early.guyot],
  'mission.m1.as.b.townCentre.h': [early.hayesAncient, early.holdaway, early.guyot],
  'mission.m1.as.b.granary.h': [early.wendrich, early.hayesAncient],
  'mission.m1.as.b.fishery.h': [early.linseele, early.vanNeer, early.guyot, early.hayesAncient],
  'mission.m1.as.b.pasture.h': [early.linseele, early.hayesAncient],
  'mission.m1.as.good.mudbrick.h': [early.teeterBefore, early.hayesAncient],
  'mission.m2.as.b.bakery.h': FIRST_BREWERIES,
  'mission.m2.as.b.granary.h': [economy.bardonova, early.souliman, early.teeterBefore],
  'mission.m2.as.b.storehouse.h': [early.moellerUrbanism, pictures.brunton],
  'mission.m3.as.b.bakery.h': FIRST_BREWERIES,
  'mission.m2.as.disc.pottersWheel.h': TURNING_STAND,
  'mission.m3.as.disc.pottersWheel.h': TURNING_STAND,
  'mission.m4.as.disc.pottersWheel.h': TURNING_STAND,
  'mission.m5.as.disc.pottersWheel.h': TURNING_STAND,
  'mission.m8.as.b.greatTemple.h': [
    later.sullivanKarnak,
    later.digitalKarnak,
    later.ministryTemples,
    monuments.memphisHall,
  ],
};
