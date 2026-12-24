// SPDX-License-Identifier: GPL-3.0-or-later
//
// English text that belongs to no one part of the simulation: the names Pliny gave to the heights
// of the flood (see the designer's rulings), and the words of the plain valley that free building
// and the tests are played on. The other tables in this folder hold the rest.

export const TEXT: Readonly<Record<string, string>> = {
  // ---- the flood by its height in cubits, on Pliny's scale
  'flood.band.low': 'Disaster: the river has scarcely risen',
  'flood.band.12': 'Famine',
  'flood.band.13': 'Hunger',
  'flood.band.14': 'Gladness',
  'flood.band.15': 'Freedom from worry',
  'flood.band.16': 'Delight',
  'flood.band.high': 'Too high: the water threatens the dikes and the houses',

  // ---- the plain valley (free building)
  'mission.free.title': 'A valley of your own',
  'mission.free.place': 'A stretch of the Nile valley',
  'mission.free.date': 'About 2500 BC',
  'mission.free.brief':
    'A quiet stretch of the valley, with black land on both banks and stone in the desert behind. Nothing is asked of you here. Build as you like, and see how large a town the river will feed.',
  'mission.free.changed': 'Every building and every discovery is open to you.',
  'mission.free.after':
    'The town stands on its own granaries. Whatever the river brings next year, its people will eat.',

  // ---- a request the tests send to the plain valley
  'req.residenceGrain.title': 'Grain for the Residence',
  'req.residenceGrain.text':
    'The Residence asks every town in the district for grain this year. Send {n} measures before the time runs out.',
};
