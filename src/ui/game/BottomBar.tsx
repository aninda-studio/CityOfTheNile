// SPDX-License-Identifier: GPL-3.0-or-later
//
// The bottom bar: one button for each build category that offers something in this mission, then
// Tools (roads, fields, dikes, canals, clearing) and More (the panels that have no chip of their
// own). It scrolls sideways when the buttons do not fit.
import type { IconId } from '../../art';
import type { BuildCategory, BuildOption } from '../../core';
import { ArtIcon, Glyph } from '../icons';
import { t } from './text';

/** The categories in the order of the bar. */
export const CATEGORIES: readonly BuildCategory[] = [
  'housing',
  'food',
  'water',
  'materials',
  'crafts',
  'storage',
  'civic',
  'religion',
  'works',
];

/** What the bar has open above it, if anything. */
export type BarChoice = BuildCategory | 'tools' | 'more' | null;

/** The buildings a mission offers. Those it leaves out altogether are not shown anywhere. */
export function offered(options: readonly BuildOption[]): BuildOption[] {
  return options.filter((o) => o.why !== 'notAllowed');
}

/** The categories with something to offer, in the bar's order. */
export function categoriesOf(options: readonly BuildOption[]): BuildCategory[] {
  const present = new Set(offered(options).map((o) => o.category));
  return CATEGORIES.filter((c) => present.has(c));
}

/** The picture a category is known by wherever the mission offers that building: its most familiar one. */
const FAMILIAR: Record<BuildCategory, IconId> = {
  housing: 'house',
  food: 'granary',
  water: 'well',
  materials: 'brickyard',
  crafts: 'potter',
  storage: 'storehouse',
  civic: 'scribes',
  religion: 'shrine',
  works: 'pyramid',
};

/**
 * The picture that stands for a category. Where the mission offers the category's familiar building
 * that one is shown, so that a button looks the same from mission to mission. A mission of an early
 * age has no brickyard and no storehouse: there the first building it does offer in the category is
 * shown, so that the picture is always of something the player can build here. Null if nothing is
 * offered.
 */
export function pictureOf(category: BuildCategory, options: readonly BuildOption[]): IconId | null {
  const here = offered(options).filter((o) => o.category === category);
  const first = here[0];
  if (!first) return null;
  const familiar = FAMILIAR[category];
  return here.some((o) => o.id === familiar) ? familiar : first.id;
}

export interface BottomBarProps {
  options: readonly BuildOption[];
  /** True if the mission allows any paint tool. */
  hasTools: boolean;
  active: BarChoice;
  choose(choice: Exclude<BarChoice, null>): void;
}

export function BottomBar({ options, hasTools, active, choose }: BottomBarProps) {
  return (
    <nav class="bottom-bar" data-bar="build">
      {categoriesOf(options).map((category) => {
        const picture = pictureOf(category, options);
        return (
          <button
            type="button"
            key={category}
            class={`stack-btn bar-btn${active === category ? ' on' : ''}`}
            data-point={`cat.${category}`}
            aria-label={t(`cat.${category}`)}
            aria-pressed={active === category}
            onClick={() => choose(category)}
          >
            {picture ? <ArtIcon id={picture} size={32} /> : null}
            <span class="stack-label">{t(`play.short.${category}`)}</span>
          </button>
        );
      })}
      {hasTools ? (
        <button
          type="button"
          class={`stack-btn bar-btn${active === 'tools' ? ' on' : ''}`}
          data-point="tools"
          aria-pressed={active === 'tools'}
          onClick={() => choose('tools')}
        >
          <ArtIcon id="grain-field" size={32} />
          <span class="stack-label">{t('play.bar.tools')}</span>
        </button>
      ) : null}
      <button
        type="button"
        class={`stack-btn bar-btn${active === 'more' ? ' on' : ''}`}
        data-point="more"
        aria-pressed={active === 'more'}
        onClick={() => choose('more')}
      >
        <Glyph id="more" size={32} />
        <span class="stack-label">{t('play.bar.more')}</span>
      </button>
    </nav>
  );
}
