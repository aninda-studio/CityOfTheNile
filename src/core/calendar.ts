// SPDX-License-Identifier: GPL-3.0-or-later
import { K } from './constants';
import type { Season } from './types';

/** Year of the mission, starting at 1. */
export function yearOf(day: number): number {
  return Math.floor(day / K.daysPerYear) + 1;
}

/** Day of the year, 0..364. Day 0 is the first day of Akhet. */
export function dayOfYear(day: number): number {
  return ((day % K.daysPerYear) + K.daysPerYear) % K.daysPerYear;
}

/** 0 Akhet (flood), 1 Peret (growing), 2 Shemu (harvest), 3 the five extra days. */
export function seasonOf(day: number): Season {
  const d = dayOfYear(day);
  if (d < K.seasonDays) return 0;
  if (d < K.seasonDays * 2) return 1;
  if (d < K.seasonDays * 3) return 2;
  return 3;
}

/** Month 0..11, or 12 for the five extra days. */
export function monthOf(day: number): number {
  return Math.min(12, Math.floor(dayOfYear(day) / 30));
}

/** Day of the month, 1..30 (1..5 in the extra days). */
export function dayOfMonth(day: number): number {
  return (dayOfYear(day) % 30) + 1;
}
