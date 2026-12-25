// SPDX-License-Identifier: GPL-3.0-or-later
//
// Decision cards that can turn up in any mission: small situations from the life of a town beside the
// Nile, each with two or three choices whose costs and gains are shown before the player decides.
// Nothing here is supernatural and nothing is drawn from a particular recorded event; the cards show
// the ordinary troubles and chances of a farming town. Amounts are the game's own, not history's.
//
// What the research attests behind each kind of card (docs/design/notes/history-check-things.md):
// fields measured again each year because the flood blurred their edges; traders who served a temple
// or a great household; festivals at which work stopped; robbed tombs; towns that fed their
// neighbours in a lean year. The rest (pests, a storm, a fallen house, stray cattle, a run of fish,
// newcomers) is everyday life that needs no source. No card shows a strike: the one stoppage of work
// on record is of year 29 of Ramesses III, and the rules, not a card, stop the work when rations fail.
// A card with no `needsBuilding` can turn up in the first village, c. 4500 BC, so its text must not
// speak of boats, towns, scribes, metal or a market.
//
// Each card is tested once a year (see events.ts). `needsBuilding` keeps a card out of settlements
// where it would make no sense, and so out of periods that did not have the thing it speaks of.
import type { CardDef, CardOptionDef } from '../core/types';

/** A choice of card `id`; its text key is `card.<id>.o<n>`. */
const option = (id: string, n: number, effects: Omit<CardOptionDef, 'key'> = {}): CardOptionDef => ({
  key: `card.${id}.o${n}`,
  ...effects,
});

export const COMMON_CARDS: readonly CardDef[] = [
  {
    // The flood has blurred the edges of the fields; two families claim the same strip.
    id: 'boundary',
    chance: 0.25,
    minYear: 2,
    options: [
      option('boundary', 1, { cost: { grain: 12 }, maat: 4 }), // measure again, feeding the measurers
      option('boundary', 2, { maat: 1 }), // split the strip
      option('boundary', 3, { goods: { grain: 20 }, maat: -3 }), // farm the strip for the common stores
    ],
  },
  {
    // A trader in the service of a temple has its spare linen to exchange and wants grain for it. The
    // research attests such traders only in the service of a temple or a great household, exchanging
    // its surplus, textiles among it (egypt/05, section 1.5). Copper comes only by expedition, so the
    // card gives none; its id is older than that ruling and stays because saved games hold it. It
    // needs a scribes' office, which no mission before the first kings has: there, no trader comes.
    id: 'copperTrader',
    chance: 0.2,
    minYear: 2,
    needsBuilding: 'scribes',
    options: [
      option('copperTrader', 1, { cost: { grain: 60 }, goods: { linen: 14 } }),
      option('copperTrader', 2, { deben: -70, goods: { linen: 14 } }),
      option('copperTrader', 3),
    ],
  },
  {
    // Pests have got into the grain bins.
    id: 'granaryPests',
    chance: 0.2,
    needsBuilding: 'granary',
    options: [
      option('granaryPests', 1, { cost: { grain: 8, reeds: 15 } }), // clean the bins and line them afresh
      option('granaryPests', 2, { cost: { grain: 40 }, maat: 2 }), // share out the doubtful grain now
      option('granaryPests', 3, { cost: { grain: 25 } }), // throw out the worst bins
    ],
  },
  {
    // The people ask for a feast day in honour of the town's god.
    id: 'feastAsked',
    chance: 0.2,
    minYear: 2,
    needsBuilding: 'shrine',
    options: [
      option('feastAsked', 1, { cost: { grain: 50 }, maat: 6 }),
      option('feastAsked', 2, { cost: { grain: 15 }, maat: 2 }),
      option('feastAsked', 3, { maat: -2 }),
    ],
  },
  {
    // The fishers report a great run of fish in the river.
    id: 'fishRun',
    chance: 0.25,
    needsBuilding: 'fishery',
    options: [
      option('fishRun', 1, { cost: { reeds: 12 }, goods: { fish: 70 } }), // more nets and baskets
      option('fishRun', 2, { goods: { fish: 25 } }), // the fishers take what they can
      option('fishRun', 3, { goods: { fish: 10 }, maat: 3 }), // a meal of fish for everyone
    ],
  },
  {
    // A sandstorm from the desert has torn roofs and buried the paths.
    id: 'sandstorm',
    chance: 0.15,
    minYear: 2,
    options: [
      option('sandstorm', 1, { cost: { reeds: 20 }, maat: 3 }), // mend the roofs from the common stores
      option('sandstorm', 2, { cost: { grain: 15 }, maat: 1 }), // feed a working party to clear the paths
      option('sandstorm', 3, { maat: -2 }), // each household sees to its own
    ],
  },
  {
    // A family's house has fallen in and they ask for help to rebuild.
    id: 'rebuild',
    chance: 0.2,
    minYear: 2,
    options: [
      option('rebuild', 1, { cost: { wood: 8, reeds: 10 }, maat: 4 }), // timber and matting for a sound house
      option('rebuild', 2, { cost: { reeds: 10 }, maat: 1 }), // reeds for a hut
      option('rebuild', 3, { maat: -2, people: -4 }), // they go to kin in another town
    ],
  },
  {
    // Graves in the burial ground have been disturbed at night.
    id: 'tombRobbers',
    chance: 0.2,
    minYear: 3,
    needsBuilding: 'cemetery',
    options: [
      option('tombRobbers', 1, { cost: { grain: 30 }, maat: 3 }), // pay watchmen for the season
      option('tombRobbers', 2, { cost: { pottery: 6 }, maat: 1 }), // rebury the dead with new offerings
      option('tombRobbers', 3, { maat: -5 }),
    ],
  },
  {
    // A scribe passing through offers to stay and teach.
    id: 'scribeTeacher',
    chance: 0.15,
    minYear: 2,
    needsBuilding: 'scribes',
    options: [
      option('scribeTeacher', 1, { cost: { grain: 40 }, knowledge: 12 }), // keep him for the year
      option('scribeTeacher', 2, { cost: { papyrus: 4 }, knowledge: 6 }), // have him copy what he knows
      option('scribeTeacher', 3),
    ],
  },
  {
    // A neighbouring settlement has had a lean year and asks for grain.
    id: 'neighbours',
    chance: 0.15,
    minYear: 3,
    options: [
      option('neighbours', 1, { cost: { grain: 80 }, maat: 6, flag: 'helpedNeighbours' }),
      option('neighbours', 2, { people: 6, maat: 2 }), // take some of their families in
      option('neighbours', 3, { maat: -4 }),
    ],
  },
  {
    // Families from upriver ask to settle. They come on foot: the first village has no boats.
    id: 'newcomers',
    chance: 0.2,
    options: [
      option('newcomers', 1, { cost: { grain: 30 }, people: 8, maat: 1 }), // welcome them with food
      option('newcomers', 2, { people: 4 }), // those who can feed themselves may stay
      option('newcomers', 3),
    ],
  },
  {
    // Cattle have broken out of the pasture and trampled the gardens.
    id: 'strayCattle',
    chance: 0.15,
    minYear: 2,
    needsBuilding: 'pasture',
    options: [
      option('strayCattle', 1, { cost: { grain: 25 }, maat: 3 }), // make good the growers' loss
      option('strayCattle', 2, { goods: { meat: 15 }, maat: -2 }), // the herders give up a beast
    ],
  },
];
