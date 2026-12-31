// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a building looked in the age of a mission. Three thousand years lie between the first village and
// the last town, and for some buildings one picture would be plainly wrong in part of them: a town's
// temple was of mud brick until shortly before mission 8, and the headman of mission 2 had an oval court
// with four great posts and no white house. The rules are the same for every form; only the picture
// changes (`MissionDef.drawAs`), and the footprint stays the building's own.
//
// The names are those of the photographs (src/art/pictures.json, made by art/blender). What was seen in
// which age stands under "When" in the evidence sheets of docs/research/visual: homes-food.md,
// crafts-goods.md, religion-works.md and town-boats.md. Mission 1 has a table of its own beside its words
// (m1-village.ts). A valley for free building has no date and shows every building's own picture.
import type { BuildingId } from '../../core/types';

export type Forms = Readonly<Partial<Record<BuildingId, string>>>;

export const FORMS: Readonly<Record<'m2' | 'm3' | 'm4' | 'm5' | 'm6' | 'm7', Forms>> = {
  m2: {
    townCentre: 'townCentrePosts',
    shrine: 'shrineEarly',
    cemetery: 'cemeteryEarly',
    granary: 'granaryEarly',
    storehouse: 'storehousePits',
    bakery: 'bakeryVats',
    potter: 'potterEarly',
  },
  m3: {
    townCentre: 'townCentreEarly',
    shrine: 'shrineEarly',
    granary: 'granaryRooms',
    storehouse: 'storehouseRooms',
    bakery: 'bakeryBank',
    potter: 'potterEarly',
    coppersmith: 'coppersmithEarly',
  },
  m4: {
    townCentre: 'townCentreEarly',
    temple: 'templeEarly',
    potter: 'potterEarly',
    coppersmith: 'coppersmithEarly',
  },
  m5: {
    townCentre: 'townCentreEarly',
    temple: 'templeEarly',
    mastaba: 'mastabaStone',
    potter: 'potterEarly',
    coppersmith: 'coppersmithEarly',
  },
  m6: {
    temple: 'templeEarly',
    coppersmith: 'coppersmithEarly',
  },
  m7: {
    temple: 'templeEarly',
  },
};
