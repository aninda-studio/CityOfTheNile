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

/**
 * The picture that stands for a category: the first building this mission offers in it. A mission of
 * an early age has no brickyard and no storehouse, so no fixed picture would be true of every mission;
 * the first thing offered is always something the player can build here. Null if nothing is offered.
 */
export function pictureOf(category: BuildCategory, options: readonly BuildOption[]): IconId | null {
  return offered(options).find((o) => o.category === category)?.id ?? null;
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
