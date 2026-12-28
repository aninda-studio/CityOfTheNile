// SPDX-License-Identifier: GPL-3.0-or-later
//
// Words that several missions show in place of the common ones, because their age had the thing in another form
// (`readAs` in the missions; how the keys are made: text/index.ts). Each mission takes them into its own table under
// keys of its own, so that a history card can name the right note before the mission is on screen.

type Words = Readonly<Record<string, string>>;

/** The common keys that a mission before the potter's wheel reads otherwise: the discovery, its note, a potter's work. */
export const TURNING_STAND = ['disc.pottersWheel', 'disc.pottersWheel.h', 'life.doing.work.turn'] as const;

/** The turning stand, for the missions before the later pyramid age (2 to 5). */
export const turningStand = (mission: string): Words => ({
  [`${mission}.as.disc.pottersWheel`]: 'The turning stand',
  [`${mission}.as.disc.pottersWheel.h`]:
    'Egyptian potters first built their pots by hand, often from coils of clay. Marks on the rims of some show that they were turned slowly on a simple stand while they were shaped. The first true wheels known, which spin, are of the later pyramid age, Dynasty 5 or 6.',
  [`${mission}.as.life.doing.work.turn`]: 'Turns the pot on a low stand.',
});

/** The breweries of the age before the pyramids, for missions 2 and 3; the common note tells of the bakeries of Giza. */
export const firstBreweries = (mission: string): Words => ({
  [`${mission}.as.b.bakery.h`]:
    'At Nekhen more than ten breweries stood on the edge of the town, each with a set of great clay vats over a slow fire. At Abydos, about the time of the first kings, rows of forty vats made beer by the thousand litres.',
});
