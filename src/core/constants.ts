// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tunable numbers for the simulation. Balance work changes this file and the content tables, not the
// formulas. Heights are in cubits here; code converts to quarter cubits (QC) where it touches the map.

/** 2: moisture is all the map keeps about a tile's soil; an older save holds an array this game has not. */
export const SAVE_VERSION = 2;

/** Quarter cubits per cubit: map heights are stored as integers in this unit. */
export const QC = 4;

export const K = {
  // ---- calendar
  daysPerYear: 365,
  seasonDays: 120,

  // ---- river and flood (cubits)
  lowWater: 3,
  riseStart: 5, // day of the year the river starts to rise
  riseEnd: 55, // day it reaches the peak
  fallStart: 72, // day it starts to fall
  fallEnd: 118, // day it is back at low water
  floodMin: 9,
  floodMax: 21,
  floodPersistence: 0.4, // how much of last year's departure from the mean carries into this year's peak
  dikeHeight: 5, // a sound dike holds water up to its ground height plus this
  dikeBreachDamage: 34, // condition lost per day while overtopped
  canalBed: 6, // a canal's bed lies this far below the ground it was dug through
  canalSeep: 2, // tiles within this distance of a canal carrying water are moistened
  soakPerDay: 5, // moisture the ground takes up per day under water: soaked through after 20 days
  wetDecay: 0.45, // moisture lost per day once dry
  shadufRadius: 3,
  shadufWet: 70,
  forecastStartDay: 330, // day of the year the first forecast appears
  forecastWide: 3.5, // half-width of the first forecast, cubits
  forecastNarrow: 0.5, // half-width once the river is rising fast

  // ---- fields
  sowMoisture: 50, // least moisture for sowing
  grainFrom: 90, // day of the year from which grain is sown: the first of the fourth month of Akhet
  flaxFrom: 120, // and flax: the first day of Peret
  sowWork: 2, // labour-days to sow one tile
  harvestWork: 4, // labour-days to harvest one tile
  careWork: 0.02, // workers needed per growing tile
  growDays: 150, // days from sowing to ripe grain
  flaxDays: 120, // and to flax that can be pulled
  ripeGrace: 30, // days a ripe crop stands before it starts to waste
  ripeLoss: 0.03, // share of the yield lost per day after that
  stubbleDays: 85, // days until the stubble is grazed off and trodden down, and the ground lies bare
  grainYield: 6, // units from one tile sown in soil that is wet through
  flaxYield: 4,
  oxPloughSowFactor: 0.6,

  // ---- people
  workerShare: 0.5,
  fieldsShareMax: 0.5, // the most of the workers the fields may call on: someone must mind the stores
  shortOfHandsDays: 10, // days running a workplace stands idle for want of hands before the alert
  foodPerPersonDay: 1 / 30,
  arrivalBase: 0.5, // people per day
  arrivalPerHead: 0.004,
  arrivalMinFoodDays: 30,
  arrivalMinMaat: 35,
  leaveHungerDays: 5, // days of hunger before people start to leave
  leaveShare: 0.03, // share of the people who leave per hungry day after that
  upgradeDays: 20,
  declineDays: 30,
  homelessLeaveDays: 30, // days people turned out of a home wait for a place before they go
  potteryPerHomeDay: 0.3 / 30,
  linenPerHomeDay: 0.2 / 30,
  rationsPerPersonDay: 0.3 / 30,
  finePerHomeDay: 0.05 / 30,

  madeFoodShareMax: 0.25, // the most of the food stores that fish, bread or any other made food may fill
  madeFoodTotalMax: 0.75, // the most that all made foods together may fill: the rest is kept for grain

  // ---- reach (in half ground tiles: a road tile costs 1, open ground 2)
  costRoad: 1,
  costGround: 2,
  costMarsh: 4,
  costFloodedFactor: 3,
  ferryCost: 12,
  waterReach: 10, // ground tiles a household will walk for water
  storeNear: 12, // ground tiles: full efficiency inside this
  storeFar: 36, // ground tiles: efficiency falls to storeFarFactor at this distance
  storeFarFactor: 0.4,
  storeNone: 0.25, // efficiency with no store in reach at all

  // ---- work
  toolsBonus: 0.4, // extra output for workplaces that use tools, while tools are in store
  bronzeBonus: 0.2,
  toolWear: 0.004, // tools used up per worker-day at tool-using workplaces
  siteCrewPerWork: 1 / 6, // builders wanted per labour-day of work outstanding
  siteCrewMax: 12,
  earthCrewPerTile: 0.5,
  repairWorkPerHp: 0.2, // labour-days per point of condition
  repairBrickPerHp: 0.1,
  dikeWork: 3, // labour-days per tile
  canalWork: 4,
  demolishRefund: 0.5,
  floodDamagePerDay: 10, // condition lost per day under water by ordinary buildings
  floodStoreLoss: 0.05, // share of a flooded store's contents lost per day

  // ---- great works
  rationsPerWorksDay: 0.1, // rations eaten per labour-day on great works and expeditions
  unpaidWorkFactor: 0.5,
  haulPerDay: 3, // units a hauler moves per day when the site is next to the store
  sledgeBonus: 0.5,
  rampsBonus: 0.3,
  callUpAlwaysMaat: -8,

  // ---- ma'at
  maatStart: 55,
  maatDrift: 1, // points per day towards the target
  festivalCostRations: 0.25, // rations per person
  festivalMaat: 10,
  festivalFade: 120, // days
  festivalGap: 90, // least days between festivals
  strikeBelow: 15,
  strikeDays: 12,
  productivityMin: 0.8,
  productivityMax: 1.15,

  // ---- scribes and knowledge
  adminBase: 40,
  adminPerOffice: 45,
  adminHomeLoad: 0.25,
  adminFieldLoad: 0.05,
  adminOverPenalty: 0.25, // largest loss of efficiency when badly over capacity
  knowledgeBase: 0.03, // points per day
  knowledgePerHead: 1 / 3000,
  knowledgePerSchool: 0.35,

  // ---- standing (index = rank)
  rankPeople: [0, 60, 200, 600, 1400],
  rankPrestige: [0, 0, 200, 1200, 3500],

  // ---- difficulty: [gentle, standard, hard]
  diffFloodSpread: [0.6, 1, 1.3],
  diffStartStock: [1.5, 1, 0.75],
  diffPatience: [1.5, 1, 0.75],
} as const;

/** Index into the difficulty arrays above. */
export const DIFF_INDEX = { gentle: 0, standard: 1, hard: 2 } as const;
