// SPDX-License-Identifier: GPL-3.0-or-later
//
// The game's colours, chosen after the pigments of Egyptian wall painting: blue frit, green malachite,
// yellow and red ochre, carbon black and gypsum white, with the sand and silt of the valley.
// Art code uses these names rather than literal colours so that the whole picture stays in one key.

export const PAL = {
  // line and shade
  ink: '#2b1d14', // outlines: dark umber, never pure black
  inkSoft: '#5a4030',
  shade: 'rgba(43,29,20,0.28)', // cast shadow
  shadeLight: 'rgba(43,29,20,0.14)',

  // water
  river: '#1f6f8f', // deep channel
  riverLight: '#2f8fa8',
  riverDeep: '#17546f',
  shallows: '#58b0b6', // turquoise edge
  flood: 'rgba(92,176,174,0.58)', // water lying over land: paler and greener than the river, and thin
  foam: '#e6f1e8',

  // land
  silt: '#3a2a20', // black land, wet and rich
  siltDry: '#6b5440', // black land, dry or poor
  siltPale: '#8a7458', // exhausted soil
  marsh: '#58783e',
  marshDark: '#3f5d33',
  reed: '#9cab4e',
  papyrus: '#6f9a3c',
  sand: '#e3c98f',
  sandLight: '#efdcae',
  sandDark: '#cfae6d',
  rock: '#c9a77a',
  rockLight: '#dcc098',
  rockDark: '#9a7a54',
  cliff: '#7d6146',

  // growing things
  shoot: '#7fae45',
  leaf: '#4f8a3a',
  leafDark: '#33662f',
  grainRipe: '#e2b93b',
  grainRipeDark: '#b98a22',
  flaxFlower: '#6f9fd8',
  stubble: '#b8a06a',
  palmTrunk: '#7a5a3a',

  // building materials
  mudbrick: '#b98b5e',
  mudbrickLight: '#cfa477',
  mudbrickDark: '#8f6843',
  plaster: '#efe6cf', // whitewashed wall
  plasterShade: '#d6c9a6',
  limestone: '#f3ecd8',
  limestoneShade: '#d2c6a4',
  granite: '#b26f6b',
  graniteDark: '#8a4f50',
  wood: '#8a5a2b',
  woodDark: '#5f3c1c',
  thatch: '#c9ad5c',
  thatchDark: '#9f8540',
  linen: '#f6f1e2',
  road: '#d6b98a',
  roadEdge: '#b3966a',

  // accents (use sparingly)
  blue: '#2f5fa3', // Egyptian blue
  turquoise: '#3fa7a0',
  green: '#3f8f5a', // malachite
  red: '#b4482a', // red ochre
  redDeep: '#86321f',
  yellow: '#dba93e', // yellow ochre
  gold: '#e8c24a',
  black: '#1f1712',
  white: '#fbf7ea',

  // people
  skin: ['#a8683c', '#93552e', '#b97a4a', '#7d4526'],
  hair: '#1f1712',
  kilt: '#f6f1e2',

  // interface tints painted on the map
  ok: 'rgba(63,143,90,0.55)',
  bad: 'rgba(180,72,42,0.6)',
  warn: 'rgba(219,169,62,0.6)',
  select: '#fbf7ea',
} as const;
