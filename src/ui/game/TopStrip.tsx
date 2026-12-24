// SPDX-License-Identifier: GPL-3.0-or-later
//
// The strip along the top of the play screen: the season ring with the date and the goals, and under
// them the river, the people, the food and ma'at. Each chip is a picture, a number and a short label,
// and a tap opens the panel behind it (interface design, section 3). The number sits beside the
// picture and the label under both, so that four chips fit side by side on the narrowest phone.
import type { ComponentChildren } from 'preact';
import type { PanelId } from '../../app/contract';
import type { HudView } from '../../core';
import { ArtIcon, Glyph } from '../icons';
import { t } from './text';

/** Days of food below which the chip turns amber, and red (interface design, "Top strip"). */
const FOOD_LOW_DAYS = 60;
const FOOD_OUT_DAYS = 20;
/** The core's way of saying "more than anyone needs to count". */
const FOOD_PLENTY_DAYS = 999;

const YEAR_DAYS = 365;
const RING_RADIUS = 15;
const RING_ROUND = 2 * Math.PI * RING_RADIUS;
/** The four parts of the year on the ring: first day, length and the class that colours it. */
const RING_PARTS = [
  { from: 0, days: 120, tone: 'ring-flood' },
  { from: 120, days: 120, tone: 'ring-growing' },
  { from: 240, days: 120, tone: 'ring-harvest' },
  { from: 360, days: 5, tone: 'ring-extra' },
];
/** A sliver of the ring left open between two parts, in days, so that they differ by more than colour. */
const RING_GAP_DAYS = 5;

/** The year as a ring, starting at the top and running clockwise, with a marker for today. */
function SeasonRing({ dayOfYear }: { dayOfYear: number }) {
  const angle = (dayOfYear / YEAR_DAYS) * 360;
  return (
    <svg class="season-ring" width="40" height="40" viewBox="-20 -20 40 40" aria-hidden="true">
      <g transform="rotate(-90)">
        {RING_PARTS.map((part) => {
          const shown = Math.max(1.5, part.days - RING_GAP_DAYS);
          return (
            <circle
              key={part.tone}
              class={part.tone}
              r={RING_RADIUS}
              fill="none"
              stroke-width="6"
              stroke-dasharray={`${(shown / YEAR_DAYS) * RING_ROUND} ${RING_ROUND}`}
              stroke-dashoffset={-(part.from / YEAR_DAYS) * RING_ROUND}
            />
          );
        })}
      </g>
      <g transform={`rotate(${angle})`}>
        <path class="ring-marker" d="M0 -20 L4.5 -9.5 L-4.5 -9.5 Z" />
      </g>
    </svg>
  );
}

interface ChipProps {
  /** The name the tutorial points at (`data-point`). */
  point: string;
  picture: ComponentChildren;
  value: ComponentChildren;
  label: string;
  /** Said by a screen reader in place of the short label. */
  name: string;
  tone?: 'warn' | 'bad';
  onOpen(): void;
}

function Chip({ point, picture, value, label, name, tone, onOpen }: ChipProps) {
  return (
    <button
      type="button"
      class={`chip chip-${point}${tone ? ` tone-${tone}` : ''}`}
      data-point={`chip.${point}`}
      aria-label={name}
      onClick={onOpen}
    >
      <span class="chip-picture">{picture}</span>
      <span class="chip-value">{value}</span>
      <span class="chip-label">{label}</span>
    </button>
  );
}

function dateLine(hud: HudView): string {
  const { month, dayOfMonth, year } = hud.date;
  return t(month === 12 ? 'play.chip.fiveDays' : 'play.chip.day', { day: dayOfMonth, year });
}

function foodChip(hud: HudView): { value: string; label: string; tone?: 'warn' | 'bad' } {
  const days = hud.foodDays;
  if (days >= FOOD_PLENTY_DAYS)
    return { value: t('play.chip.foodPlenty'), label: t('play.chip.foodPlentyLabel') };
  if (days < FOOD_OUT_DAYS) return { value: String(days), label: t('play.chip.foodOut'), tone: 'bad' };
  if (days < FOOD_LOW_DAYS) return { value: String(days), label: t('play.chip.foodLow'), tone: 'warn' };
  return { value: String(days), label: t('play.chip.food') };
}

const MAAT_LABEL = { '-1': 'play.chip.maatDown', '0': 'play.chip.maat', '1': 'play.chip.maatUp' } as const;
const MAAT_ARROW = { '-1': 'down', '0': 'steady', '1': 'up' } as const;

export interface TopStripProps {
  hud: HudView;
  open(panel: PanelId): void;
}

export function TopStrip({ hud, open }: TopStripProps) {
  const month = t(`month.${hud.date.month}`);
  const date = dateLine(hud);
  const level = hud.flood.level.toFixed(1);
  const forecast = hud.flood.forecast;
  const riverLabel = forecast ? t('play.chip.forecast', forecast) : t('play.chip.river');
  const people = Math.floor(hud.people);
  const food = foodChip(hud);
  const goals = t('play.chip.goalsCount', { done: hud.goalsDone, total: hud.goalsTotal });
  const trend = String(hud.maatTrend) as keyof typeof MAAT_LABEL;
  return (
    <header class="top-strip">
      <div class="strip-row strip-main">
        <Chip
          point="season"
          picture={<SeasonRing dayOfYear={hud.date.dayOfYear} />}
          value={month}
          label={date}
          name={`${t('play.chip.season')}: ${month}, ${date}`}
          onOpen={() => open('calendar')}
        />
        <Chip
          point="goals"
          picture={<Glyph id="goal" size={20} />}
          value={goals}
          label={t('play.chip.goals')}
          name={`${t('play.chip.goals')}: ${goals}`}
          onOpen={() => open('goals')}
        />
      </div>
      <div class="strip-row strip-facts">
        <Chip
          point="river"
          picture={<Glyph id="river" size={20} />}
          value={level}
          label={riverLabel}
          name={`${t('play.chip.river')}: ${level}. ${forecast ? riverLabel : ''}`}
          onOpen={() => open('calendar')}
        />
        <Chip
          point="people"
          picture={<Glyph id="person" size={20} />}
          value={people}
          label={t('play.chip.free', { n: hud.freeWorkers })}
          name={t('play.chip.peopleName', { people, free: hud.freeWorkers })}
          onOpen={() => open('labour')}
        />
        <Chip
          point="food"
          picture={<ArtIcon id="grain" size={22} />}
          value={food.value}
          label={food.label}
          name={`${food.label}: ${food.value}`}
          tone={food.tone}
          onOpen={() => open('stores')}
        />
        <Chip
          point="maat"
          picture={<Glyph id="feather" size={20} />}
          value={
            <>
              {hud.maat}
              <Glyph id={MAAT_ARROW[trend]} size={16} class="chip-arrow" />
            </>
          }
          label={t('play.chip.maat')}
          name={`${t(MAAT_LABEL[trend])}: ${hud.maat}`}
          onOpen={() => open('maat')}
        />
      </div>
    </header>
  );
}
