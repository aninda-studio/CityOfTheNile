// SPDX-License-Identifier: GPL-3.0-or-later
//
// Gathers the text keys of everything a player could be shown on one day: every panel, every
// building card, a sample of tile cards, the alerts, the log, the open card and the requests. The
// whole-game tests call it as they go, and the text test then asks for English for each key.
import { rankOf } from '../../../src/core/objectives';
import {
  alertLine,
  buildingView,
  buildOptions,
  hudView,
  labourView,
  paintOptions,
  stockView,
  tileView,
} from '../../../src/core/selectors';
import {
  cardView,
  goalViews,
  knowledgeView,
  maatView,
  requestViews,
  tradeView,
} from '../../../src/core/selectors2';
import type { GameState, SimContext } from '../../../src/core/types';
import type { Line } from '../../../src/core/views';

/** The key of a line, and those of its parameters that are themselves keys ('good.grain', 'b.dock'). */
export function keysOfLine(line: Line | null | undefined): string[] {
  if (!line) return [];
  const keys = [line.key];
  for (const value of Object.values(line.args ?? {})) {
    if (typeof value === 'string' && value.includes('.')) keys.push(value);
  }
  return keys;
}

function panelKeys(s: GameState, ctx: SimContext): string[] {
  const hud = hudView(s, ctx);
  const keys = [`season.${hud.date.season}`, `month.${hud.date.month}`, `rank.${rankOf(s, ctx)}`];
  for (const alert of hud.alerts) keys.push(...keysOfLine(alertLine(alert)));
  for (const option of buildOptions(s, ctx)) {
    keys.push(`b.${option.id}`, `b.${option.id}.d`, `cat.${option.category}`, `why.${option.why}`);
    for (const cost of option.cost) keys.push(`good.${cost.good}`);
  }
  for (const option of paintOptions(s, ctx)) keys.push(`why.${option.why}`);
  const labour = labourView(s, ctx);
  keys.push(...keysOfLine(labour.note));
  for (const row of labour.rows) keys.push(`labour.${row.cat}`);
  const maat = maatView(s, ctx);
  keys.push(`why.${maat.festival.why}`);
  for (const part of maat.parts) keys.push(`maat.${part.id}`);
  for (const row of stockView(s, ctx).rows) keys.push(`good.${row.good}`);
  for (const goal of goalViews(s, ctx)) keys.push(...keysOfLine(goal.line));
  for (const item of knowledgeView(s, ctx).items) keys.push(`disc.${item.id}`, `disc.${item.id}.d`);
  return keys;
}

function worldKeys(s: GameState, ctx: SimContext): string[] {
  const keys: string[] = [];
  const trade = tradeView(s, ctx);
  for (const partner of trade.partners) keys.push(`partner.${partner.id}`);
  for (const journey of trade.expeditions) keys.push(`exp.${journey.id}`, `why.${journey.why}`);
  const card = cardView(s, ctx);
  if (card) {
    keys.push(`card.${card.id}.title`, `card.${card.id}.text`);
    for (const option of card.options) keys.push(option.key, ...option.effects.flatMap(keysOfLine));
  }
  for (const request of requestViews(s, ctx)) {
    keys.push(`req.${request.id}.title`, `req.${request.id}.text`, `good.${request.good}`);
  }
  for (const entry of s.events.log) keys.push(...keysOfLine(entry));
  return keys;
}

function buildingKeys(s: GameState, ctx: SimContext): string[] {
  const keys: string[] = [];
  for (const b of s.buildings) {
    const view = buildingView(s, ctx, b.id);
    if (!view) continue;
    keys.push(`b.${view.type}`, ...view.lines.flatMap(keysOfLine), ...keysOfLine(view.advice));
    for (const need of view.home?.needs ?? []) keys.push(`need.${need.id}`);
    if (view.work) keys.push(view.work.stageKey);
    // Two tile cards beside each building: open ground, fields, water and roads all turn up.
    for (const [x, y] of [
      [b.x + b.w + 1, b.y],
      [b.x - 6, b.y + 3],
    ] as const) {
      const tile = tileView(s, ctx, x, y);
      if (!tile) continue;
      keys.push(`terrain.${tile.terrain}`, `feature.${tile.feature}`, ...tile.lines.flatMap(keysOfLine));
      if (tile.crop > 0) keys.push(`crop.${tile.crop}`, `stage.crop.${tile.cropStage}`);
    }
  }
  return keys;
}

/** Every text key on show today. */
export function keysOnShow(s: GameState, ctx: SimContext): string[] {
  return [...panelKeys(s, ctx), ...worldKeys(s, ctx), ...buildingKeys(s, ctx)];
}

/** Collects keys over a whole game: call `look` on the days to sample. */
export interface KeyWatch {
  seen: Set<string>;
  look(s: GameState, ctx: SimContext): void;
}

export function keyWatch(): KeyWatch {
  const seen = new Set<string>();
  return {
    seen,
    look(s, ctx) {
      for (const key of keysOnShow(s, ctx)) seen.add(key);
    },
  };
}
