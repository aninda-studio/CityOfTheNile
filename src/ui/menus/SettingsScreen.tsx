// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the settings screen: the two volumes and the five switches, all working. The finished
// screen replaces this file.
import type { Settings } from '../../app/contract';
import { t } from '../game/text';
import { useSettings } from '../hooks';
import { Glyph } from '../icons';
import type { ScreenProps } from './index';

type Flag = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
type Volume = Exclude<keyof Settings, Flag>;

const VOLUMES: readonly Volume[] = ['music', 'sound'];
const FLAGS: readonly Flag[] = ['reducedMotion', 'autoSlow', 'largeText', 'haptics', 'keepAwake'];
const VOLUME_STEP = 0.2;

export function SettingsScreen({ services, back }: ScreenProps) {
  const settings = useSettings(services.settings);
  const set = (patch: Partial<Settings>) => services.settings.set(patch);
  return (
    <main class="screen">
      <header class="screen-head">
        <button type="button" class="icon-btn" data-act="back" aria-label={t('play.back')} onClick={back}>
          <Glyph id="back" />
        </button>
        <h1 class="sheet-title">{t('play.standin.settings')}</h1>
      </header>
      <div class="rows">
        {VOLUMES.map((name) => (
          <div key={name} class="setting-row">
            <span class="row-name">{t(`play.standin.set.${name}`)}</span>
            <div class="stepper">
              <button
                type="button"
                class="icon-btn"
                aria-label={t('play.standin.quieter')}
                disabled={settings[name] <= 0}
                onClick={() => set({ [name]: Math.max(0, settings[name] - VOLUME_STEP) })}
              >
                <Glyph id="minus" />
              </button>
              <output class="stepper-value">{Math.round(settings[name] * 100)}%</output>
              <button
                type="button"
                class="icon-btn"
                aria-label={t('play.standin.louder')}
                disabled={settings[name] >= 1}
                onClick={() => set({ [name]: Math.min(1, settings[name] + VOLUME_STEP) })}
              >
                <Glyph id="plus" />
              </button>
            </div>
          </div>
        ))}
        {FLAGS.map((name) => (
          <button
            type="button"
            key={name}
            class="row-btn"
            role="switch"
            data-setting={name}
            aria-checked={settings[name]}
            onClick={() => set({ [name]: !settings[name] })}
          >
            <span class="row-text">
              <span class="row-name">{t(`play.standin.set.${name}`)}</span>
            </span>
            <span class={`switch-mark${settings[name] ? ' on' : ''}`}>
              {settings[name] ? <Glyph id="tick" size={18} /> : null}
              {t(settings[name] ? 'play.standin.on' : 'play.standin.off')}
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}
