// SPDX-License-Identifier: GPL-3.0-or-later
//
// Read-only summaries that src/core/selectors.ts builds for the interface. The interface never reads
// simulation internals directly; it shows these and sends Commands.
import type {
  Alert,
  BuildCategory,
  BuildingId,
  DiscoveryId,
  FloodReport,
  GoodId,
  LabourCategory,
  LabourState,
  LossReason,
  MaatPart,
  NeedId,
  PaintTool,
  ReachId,
  Season,
  StoreClass,
  Why,
} from './types';

/** A line of text to show: a text key plus the values to put into it. */
export interface Line {
  key: string;
  args?: Record<string, string | number>;
  /** How it should be coloured. */
  tone?: 'good' | 'warn' | 'bad' | 'plain';
}

export interface DateView {
  day: number;
  year: number; // 1-based year of the mission
  season: Season;
  month: number; // 0..11, or 12 for the five extra days
  dayOfMonth: number; // 1..30
  dayOfYear: number; // 0..364
}

export type FloodPhase = 'low' | 'rising' | 'peak' | 'falling';

export interface FloodView {
  phase: FloodPhase;
  level: number; // cubits today
  /** This year's peak if it has been reached, otherwise null. */
  peak: number | null;
  forecast: { lo: number; hi: number } | null;
  /** Days until the river starts to rise; 0 while it is in flood. */
  daysToFlood: number;
  /** Position 0..1 through the flood (rise to fall), for the gauge. */
  progress: number;
  lastReport: FloodReport | null;
  hasNilometer: boolean;
}

export interface HudView {
  date: DateView;
  people: number;
  housingRoom: number; // free places in homes
  workers: number;
  freeWorkers: number;
  foodDays: number; // days the stores would feed everyone; 999 = plenty
  foodKinds: number;
  maat: number; // rounded 0..100
  maatTrend: -1 | 0 | 1;
  rank: number; // 0 hamlet .. 4 royal city
  flood: FloodView;
  /** How full each kind of store is, 0..1. */
  storeUse: Record<StoreClass, number>;
  alerts: Alert[];
  goalsDone: number;
  goalsTotal: number;
  outcome: 'playing' | 'won' | 'lost';
  /** Why the mission was lost, for the end screen (its sentence is `log.lost.<reason>`); null unless lost. */
  lossReason: LossReason | null;
}

export interface BuildOption {
  id: BuildingId;
  category: BuildCategory;
  /** False if the mission, a missing discovery or the settlement's standing rules it out. */
  available: boolean;
  why: Why;
  cost: { good: GoodId; n: number; have: number }[];
  jobs: number;
  buildWork: number;
}

export interface PaintOption {
  tool: PaintTool;
  available: boolean;
  why: Why;
}

export interface NeedView {
  id: NeedId;
  met: boolean;
  /** True if this need belongs to the next rank rather than the present one. */
  next: boolean;
}

export interface BuildingView {
  id: number;
  type: BuildingId;
  x: number;
  y: number;
  w: number;
  h: number;
  built: number; // 0..1
  hp: number;
  paused: boolean;
  staff: number;
  jobs: number;
  eff: number; // 0..1.5
  /** What it is doing and how well, most important first. */
  lines: Line[];
  /** The one thing that would help most, if any. */
  advice: Line | null;
  production: {
    inputs: { good: GoodId; n: number }[];
    outputs: { good: GoodId; n: number }[];
    perDays: number;
  } | null;
  home: {
    level: number;
    maxLevel: number;
    people: number;
    capacity: number;
    needs: NeedView[];
    upgradeCost: { good: GoodId; n: number; have: number }[];
  } | null;
  work: {
    stage: number;
    stages: number;
    stageKey: string;
    materials: { good: GoodId; have: number; need: number }[];
    workDone: number;
    workNeeded: number;
    workers: number;
    maxWorkers: number;
    /** Whole-monument progress 0..1. */
    progress: number;
  } | null;
  storage: Partial<Record<StoreClass, number>> | null;
  reach: { id: ReachId; radius: number }[];
  canDemolish: boolean;
}

export interface TileView {
  x: number;
  y: number;
  terrain: number;
  feature: number;
  plan: number;
  /** Height in cubits. */
  height: number;
  moisture: number;
  crop: number;
  cropStage: number;
  underWater: boolean;
  /** Lowest flood peak, in cubits, that would cover this tile as things stand; null if none up to the highest possible. */
  floodsAt: number | null;
  buildingId: number;
  /**
   * True if a household standing here could fetch water today: the river, flood water, a canal that is
   * carrying water or a well is within walking reach.
   */
  waterInReach: boolean;
  lines: Line[];
}

export interface LabourView {
  workers: number;
  free: number;
  callUp: LabourState['callUp'];
  rows: { cat: LabourCategory; priority: number; demand: number; assigned: number }[];
  farmHands: number;
  farmDemand: number;
  /** A sentence for the season, for example "The fields are under water: farmers are free." */
  note: Line;
}

export interface MaatView {
  value: number;
  target: number;
  parts: { id: MaatPart; amount: number }[];
  strike: number;
  festival: { possible: boolean; why: Why; costRations: number; daysUntil: number };
  productivity: number; // multiplier shown as a percentage
}

export interface StockView {
  rows: { good: GoodId; n: number; store: StoreClass; perMonth: number }[];
  capacity: Record<StoreClass, number>;
  used: Record<StoreClass, number>;
  foodDays: number;
}

export interface GoalView {
  /** Text key such as 'goal.population' with args. */
  line: Line;
  done: boolean;
  /** True if the goal can no longer be reached: its year has passed, or its request was missed. */
  failed: boolean;
  progress: number; // 0..1
  mastery: boolean;
}

export interface KnowledgeView {
  points: number;
  perDay: number;
  items: {
    id: DiscoveryId;
    cost: number;
    known: boolean;
    offered: boolean;
    ready: boolean;
    needs: DiscoveryId[];
  }[];
  admin: { load: number; capacity: number };
}

export interface TradeView {
  deben: number;
  hasDock: boolean;
  partners: {
    id: string;
    open: boolean;
    nextVisit: number; // days
    sells: { good: GoodId; price: number }[];
    buys: { good: GoodId; price: number }[];
  }[];
  orders: { partner: string; good: GoodId; mode: 'import' | 'export'; amount: number; done: number }[];
  hasOffice: boolean;
  expeditions: {
    id: string;
    open: boolean;
    why: Why;
    days: number;
    workers: number;
    rations: number;
    cost: { good: GoodId; n: number }[];
    returns: { good: GoodId; n: number }[];
    /** Days left if one is under way, otherwise -1. */
    daysLeft: number;
  }[];
}

export interface CardView {
  uid: number;
  id: string;
  options: { key: string; possible: boolean; effects: Line[] }[];
}

export interface RequestView {
  id: string;
  good: GoodId;
  n: number;
  have: number;
  daysLeft: number;
  state: 'open' | 'met' | 'missed';
}

export interface TutorialView {
  step: number;
  steps: number;
  id: string;
  point: string | null;
  /** True if the player must tap to continue. */
  tap: boolean;
}
