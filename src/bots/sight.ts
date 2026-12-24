// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the steward sees on one day, and the temper it was given. The steward decides from what a
// player has on the screen: the top strip, the stores, the alerts, the cards of buildings, the build
// bar and the map. `Sight` gathers those once a day so that every duty reads the same picture.
import {
  type Building,
  type BuildingDef,
  type BuildingId,
  buildOptions,
  type Command,
  checkCommand,
  type DiscoveryId,
  type GameState,
  GOOD_IDS,
  type GoodId,
  type HudView,
  hudView,
  type KnowledgeView,
  knowledgeView,
  labourView,
  type SimContext,
  stockView,
} from '../core';
import type { Bearings } from './survey';

/** Hands short, as a share of those asked for, before the steward holds back a new workplace. */
const SHORT_OF_HANDS_SHARE = 0.1;

/** How careful or how greedy a steward is. Every field has a sensible value in `CAREFUL`. */
export interface StewardOptions {
  /**
   * Homes first, food late: the steward builds homes for everyone who would come and thinks of food
   * only once the alerts speak of it. For tests that must see a settlement suffer.
   */
  homesFirst: boolean;
  /** Days of food kept in hand, beyond what the sums need, before more people are invited. */
  spareFoodDays: number;
  /** Homes and workshops go only on ground that a flood below this many cubits leaves dry. */
  safeHeight: number;
  /** Fields are marked only where a flood of this many cubits reaches. */
  fieldHeight: number;
  /** Building sites the builders may have in hand at once. */
  sitesAtOnce: number;
  /** Days between one building placed and the next: nobody places a building every day of the year. */
  daysBetweenBuildings: number;
  /** When labour is called up for great works. */
  callUp: 'akhet' | 'always';
  /** Whether a festival is held when the stores can bear it. */
  festivals: boolean;
  /** The most people the steward plans homes for; 0 means as many as the land will feed. */
  peopleAimedAt: number;
  /** A great work to raise even if the mission does not ask for one. */
  greatWork: BuildingId | null;
}

/** A sensible, unhurried steward. */
export const CAREFUL: StewardOptions = {
  homesFirst: false,
  spareFoodDays: 75,
  safeHeight: 18,
  fieldHeight: 15,
  sitesAtOnce: 3,
  daysBetweenBuildings: 3,
  callUp: 'akhet',
  festivals: true,
  peopleAimedAt: 0,
  greatWork: null,
};

/** A greedy steward: homes before food, low ground, labour called up all year, no feasts. */
export const CARELESS: StewardOptions = {
  ...CAREFUL,
  homesFirst: true,
  spareFoodDays: 0,
  safeHeight: 16,
  sitesAtOnce: 5,
  daysBetweenBuildings: 2,
  callUp: 'always',
  festivals: false,
};

/** What the steward did, for the tests and the balance tables. */
export interface Deeds {
  placed: Partial<Record<BuildingId, number>>;
  cardsAnswered: number;
  requestsMet: number;
  festivals: number;
  discoveries: DiscoveryId[];
  ordersSet: number;
  /** Expeditions sent out. */
  expeditions: number;
  fieldsMarked: number;
  roadTiles: number;
  canalTiles: number;
  dikeTiles: number;
  /** Times a building was wanted and no spot was found for it, by kind. */
  noSpot: Partial<Record<BuildingId, number>>;
}

export function noDeeds(): Deeds {
  return {
    placed: {},
    cardsAnswered: 0,
    requestsMet: 0,
    festivals: 0,
    discoveries: [],
    ordersSet: 0,
    expeditions: 0,
    fieldsMarked: 0,
    roadTiles: 0,
    canalTiles: 0,
    dikeTiles: 0,
    noSpot: {},
  };
}

/** One day's picture of the settlement, and the list of commands the steward is writing. */
export class Sight {
  readonly hud: HudView;
  readonly stock: Record<GoodId, number>;
  /** Room in the stores by class, and how much of it is used. */
  readonly stores: ReturnType<typeof stockView>;
  readonly commands: Command[] = [];
  /** Tiles that the commands written down today build or paint on. */
  private readonly taken = new Set<number>();
  private knowledge: KnowledgeView | null = null;
  private offered: Map<BuildingId, boolean> | null = null;

  constructor(
    readonly s: GameState,
    readonly ctx: SimContext,
    readonly land: Bearings,
    readonly opt: StewardOptions,
    readonly deeds: Deeds,
    /** Days since the steward took office. */
    readonly day: number,
  ) {
    this.hud = hudView(s, ctx);
    this.stores = stockView(s, ctx);
    this.stock = {} as Record<GoodId, number>;
    for (const g of GOOD_IDS) this.stock[g] = 0;
    for (const row of this.stores.rows) this.stock[row.good] = row.n;
  }

  /**
   * Writes a command down if the game would accept it today. The day's commands are all carried out
   * after the steward has spoken, so a building is not set out on ground that an earlier command of
   * the same day has taken (a street, a dike, another building): the game would refuse it.
   */
  send(cmd: Command): boolean {
    if (!checkCommand(this.s, this.ctx, cmd).ok) return false;
    const tiles = this.tilesOf(cmd);
    if (cmd.t === 'place' && tiles.some((i) => this.taken.has(i))) return false;
    for (const i of tiles) this.taken.add(i);
    this.commands.push(cmd);
    return true;
  }

  /** True if a command written down earlier today builds or paints on the tile. */
  isTaken(i: number): boolean {
    return this.taken.has(i);
  }

  /** The tiles a command builds or paints on; none for a command that touches no ground. */
  private tilesOf(cmd: Command): number[] {
    if (cmd.t === 'paint') return cmd.tool === 'erase' ? [] : cmd.tiles;
    if (cmd.t !== 'place') return [];
    const def = this.def(cmd.b);
    const tiles: number[] = [];
    for (let y = cmd.y; y < cmd.y + def.h; y++) {
      for (let x = cmd.x; x < cmd.x + def.w; x++) tiles.push(y * this.s.map.w + x);
    }
    return tiles;
  }

  def(type: BuildingId): BuildingDef {
    return this.ctx.content.buildings[type];
  }

  all(type: BuildingId): Building[] {
    return this.s.buildings.filter((b) => b.type === type);
  }

  /** Buildings of a kind, finished or still going up. */
  count(type: BuildingId): number {
    return this.all(type).length;
  }

  done(type: BuildingId): number {
    return this.all(type).filter((b) => b.built >= 1).length;
  }

  /** Finished and switched on. */
  running(type: BuildingId): number {
    return this.all(type).filter((b) => b.built >= 1 && !b.paused).length;
  }

  siteOf(type: BuildingId): boolean {
    return this.all(type).some((b) => b.built < 1);
  }

  /** Ordinary building sites in hand (great works are raised by their own crews). */
  sites(): Building[] {
    return this.s.buildings.filter((b) => b.built < 1 && !this.def(b.type).monument);
  }

  get learning(): KnowledgeView {
    this.knowledge ??= knowledgeView(this.s, this.ctx);
    return this.knowledge;
  }

  knows(d: DiscoveryId): boolean {
    return this.learning.items.some((item) => item.id === d && item.known);
  }

  /** True if the build bar offers this building today. */
  offers(type: BuildingId): boolean {
    if (!this.offered) {
      this.offered = new Map();
      for (const option of buildOptions(this.s, this.ctx)) this.offered.set(option.id, option.available);
    }
    return this.offered.get(type) === true;
  }

  /** Materials spoken for by sites that have not yet taken theirs from the stores. */
  spokenFor(good: GoodId): number {
    let n = 0;
    for (const b of this.sites()) if (!b.paid && !b.paused) n += this.def(b.type).cost[good] ?? 0;
    return n;
  }

  /** True if the stores cover the cost of this building beside what waiting sites will take. */
  canPay(type: BuildingId): boolean {
    const cost = this.def(type).cost;
    return GOOD_IDS.every((g) => this.stock[g] - this.spokenFor(g) >= (cost[g] ?? 0));
  }

  hasAlert(kind: HudView['alerts'][number]['kind']): boolean {
    return this.hud.alerts.some((a) => a.kind === kind);
  }

  /**
   * True if the labour panel shows the town more than a tenth short of the hands it asks for (great
   * works apart). The game's own alert speaks only after a workplace has stood idle for ten days,
   * which is too late for a steward deciding whether to build one more workplace today.
   */
  shortOfHands(): boolean {
    // In a stoppage the missing hands are the stoppage, not a want of people.
    if (this.hasAlert('strike')) return false;
    let asked = 0;
    let short = 0;
    for (const row of labourView(this.s, this.ctx).rows) {
      if (row.cat === 'works') continue;
      asked += row.demand;
      short += Math.max(0, row.demand - row.assigned);
    }
    return short >= 1 && short > asked * SHORT_OF_HANDS_SHARE;
  }
}
