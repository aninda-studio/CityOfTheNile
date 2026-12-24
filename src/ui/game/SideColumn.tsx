// SPDX-License-Identifier: GPL-3.0-or-later
//
// The controls at the right-hand edge above the bottom bar: the lens button, the menu button and the
// speed of time. They sit low so that a thumb reaches them (interface design, section 3).
import type { Speed } from '../../app/contract';
import type { Lens } from '../../render/types';
import { Glyph } from '../icons';
import { t } from './text';

const SPEEDS: readonly Speed[] = [0, 1, 3, 8];

export interface SpeedControlProps {
  speed: Speed;
  /** False once the mission is lost: time cannot be started again. */
  canRun: boolean;
  setSpeed(speed: Speed): void;
}

/** Pause, 1, 3 and 8 as one control that shows the present speed. A second tap on the present speed pauses. */
export function SpeedControl({ speed, canRun, setSpeed }: SpeedControlProps) {
  return (
    // The buttons are laid out by the box inside: an old WebView cannot lay a fieldset out as a grid.
    <fieldset class="speed-group" aria-label={t('play.speed')}>
      <div class="speed" data-point="speed">
        {SPEEDS.map((option) => (
          <button
            type="button"
            key={option}
            class={`speed-btn${option === speed ? ' on' : ''}`}
            data-speed={option}
            aria-pressed={option === speed}
            aria-label={t(`play.speed.${option}`)}
            disabled={option !== 0 && !canRun}
            onClick={() => setSpeed(option === speed ? 0 : option)}
          >
            {option === 0 ? <Glyph id="pause" /> : t('play.speed.times', { n: option })}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export interface SideButtonsProps {
  /** The lens the map shows now. */
  lens: Lens;
  onLens(): void;
  onMenu(): void;
}

/** The lens button, which names the lens that is on, and the menu button. */
export function SideButtons({ lens, onLens, onMenu }: SideButtonsProps) {
  return (
    <div class="side-buttons">
      <button
        type="button"
        class={`stack-btn side-btn${lens === 'none' ? '' : ' on'}`}
        data-point="lens"
        aria-pressed={lens !== 'none'}
        onClick={onLens}
      >
        <Glyph id="lens" />
        <span class="stack-label">{t(lens === 'none' ? 'play.lens' : `play.lens.${lens}`)}</span>
      </button>
      <button type="button" class="stack-btn side-btn" data-point="menu" onClick={onMenu}>
        <Glyph id="menu" />
        <span class="stack-label">{t('play.menu')}</span>
      </button>
    </div>
  );
}
