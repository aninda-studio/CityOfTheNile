// SPDX-License-Identifier: GPL-3.0-or-later
//
// The lens menu: none, flood, water and reach. The flood lens has a stepper for the height
// of the flood; the reach lens asks which service. One line always says what the marks mean, since
// the lenses tell wet from dry and near from far by pattern as well as by colour.
import { type BuildOption, type Content, type GameState, REACH_IDS, type ReachId } from '../../core';
import type { Lens } from '../../render/types';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import { t } from './text';

/** The floods the stepper offers, in cubits (interface design, "Right-hand column"). */
export const FLOOD_LENS_MIN = 10;
export const FLOOD_LENS_MAX = 22;

const LENSES: readonly Lens[] = ['none', 'flood', 'water', 'reach'];

/** Which lens is on, and how the two that have a choice are set. */
export interface LensChoice {
  lens: Lens;
  /** Flood height in cubits. */
  level: number;
  reach: ReachId;
}

/**
 * The services the reach lens can show in this game: those of the buildings the mission offers and
 * of the buildings that stand, and water, which the river gives everywhere. A mission without
 * temples or courts does not ask the player about them.
 */
export function reachesOffered(s: GameState, content: Content, options: readonly BuildOption[]): ReachId[] {
  const types = new Set([
    ...options.filter((o) => o.why !== 'notAllowed').map((o) => o.id),
    ...s.buildings.map((b) => b.type),
  ]);
  const found = new Set<ReachId>(['water']);
  for (const type of types) {
    for (const reach of content.buildings[type].reach ?? []) found.add(reach.id);
  }
  return REACH_IDS.filter((id) => found.has(id));
}

export interface LensMenuProps {
  choice: LensChoice;
  /** The services the reach lens offers, in the order they are shown. */
  reaches: readonly ReachId[];
  change(choice: LensChoice): void;
  close(): void;
}

function FloodStepper({ choice, change }: Pick<LensMenuProps, 'choice' | 'change'>) {
  const step = (by: number) =>
    change({ ...choice, level: Math.min(FLOOD_LENS_MAX, Math.max(FLOOD_LENS_MIN, choice.level + by)) });
  return (
    <div class="stepper">
      <button
        type="button"
        class="icon-btn"
        aria-label={t('play.lens.lower')}
        disabled={choice.level <= FLOOD_LENS_MIN}
        onClick={() => step(-1)}
      >
        <Glyph id="minus" />
      </button>
      <output class="stepper-value">{t('play.lens.cubits', { n: choice.level })}</output>
      <button
        type="button"
        class="icon-btn"
        aria-label={t('play.lens.higher')}
        disabled={choice.level >= FLOOD_LENS_MAX}
        onClick={() => step(1)}
      >
        <Glyph id="plus" />
      </button>
    </div>
  );
}

function ReachChoice({ choice, reaches, change }: Pick<LensMenuProps, 'choice' | 'reaches' | 'change'>) {
  return (
    <fieldset class="choice-group">
      <legend class="caption">{t('play.lens.which')}</legend>
      <div class="choices">
        {reaches.map((id) => (
          <button
            type="button"
            key={id}
            class={`choice${id === choice.reach ? ' on' : ''}`}
            aria-pressed={id === choice.reach}
            onClick={() => change({ ...choice, reach: id })}
          >
            {t(`play.reach.${id}`)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function LensMenu({ choice, reaches, change, close }: LensMenuProps) {
  return (
    <Sheet title={t('play.lens.title')} onClose={close} compact name="lens">
      <div class="choices">
        {LENSES.map((lens) => (
          <button
            type="button"
            key={lens}
            class={`choice${lens === choice.lens ? ' on' : ''}`}
            data-lens={lens}
            aria-pressed={lens === choice.lens}
            onClick={() => change({ ...choice, lens })}
          >
            {t(`play.lens.${lens}`)}
          </button>
        ))}
      </div>
      {choice.lens === 'flood' ? <FloodStepper choice={choice} change={change} /> : null}
      {/* What the marks on the map mean comes before the long list of services: on a phone the
          list fills the sheet, and a legend under it would be found only by scrolling. */}
      <p class="lens-line">{t(`play.lens.${choice.lens}.d`, { n: choice.level })}</p>
      {choice.lens === 'reach' ? <ReachChoice choice={choice} reaches={reaches} change={change} /> : null}
    </Sheet>
  );
}
