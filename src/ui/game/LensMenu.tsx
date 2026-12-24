// SPDX-License-Identifier: GPL-3.0-or-later
//
// The lens menu: none, flood, fertility, water and reach. The flood lens has a stepper for the height
// of the flood; the reach lens asks which service. One line always says what the marks mean, since
// the lenses tell wet from dry and near from far by pattern as well as by colour.
import { REACH_IDS, type ReachId } from '../../core';
import type { Lens } from '../../render/types';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import { t } from './text';

/** The floods the stepper offers, in cubits (interface design, "Right-hand column"). */
export const FLOOD_LENS_MIN = 10;
export const FLOOD_LENS_MAX = 22;

const LENSES: readonly Lens[] = ['none', 'flood', 'fertility', 'water', 'reach'];

/** Which lens is on, and how the two that have a choice are set. */
export interface LensChoice {
  lens: Lens;
  /** Flood height in cubits. */
  level: number;
  reach: ReachId;
}

export interface LensMenuProps {
  choice: LensChoice;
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

function ReachChoice({ choice, change }: Pick<LensMenuProps, 'choice' | 'change'>) {
  return (
    <div class="choice-group" role="group" aria-label={t('play.lens.which')}>
      <p class="caption">{t('play.lens.which')}</p>
      <div class="choices">
        {REACH_IDS.map((id) => (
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
    </div>
  );
}

export function LensMenu({ choice, change, close }: LensMenuProps) {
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
      {choice.lens === 'reach' ? <ReachChoice choice={choice} change={change} /> : null}
      <p class="lens-line">{t(`play.lens.${choice.lens}.d`, { n: choice.level })}</p>
    </Sheet>
  );
}
