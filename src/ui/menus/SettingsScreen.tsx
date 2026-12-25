// SPDX-License-Identifier: GPL-3.0-or-later
//
// The settings: the seven of the contract, each with its name and one line on what it does. A change
// applies at once and is kept; there is nothing to confirm.
import type { Settings } from '../../app/contract';
import { feedback, type Services, useSettings } from '../hooks';
import { Glyph } from '../icons';
import { InstallHint } from './InstallHint';
import type { ScreenProps } from './index';
import { Page } from './parts';
import { t } from './text';
import './menus.css';

type Flag = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
type Volume = Exclude<keyof Settings, Flag>;

/** A volume moves in fifths: five steps a thumb can count. */
const VOLUME_STEPS = 5;

interface Group {
  title: string;
  volumes: readonly Volume[];
  flags: readonly Flag[];
}

const GROUPS: readonly Group[] = [
  { title: 'ui.settings.group.sound', volumes: ['music', 'sound'], flags: [] },
  { title: 'ui.settings.group.play', volumes: [], flags: ['autoSlow', 'keepAwake', 'haptics'] },
  { title: 'ui.settings.group.comfort', volumes: [], flags: ['largeText', 'reducedMotion'] },
];

interface RowProps<K extends keyof Settings> {
  services: Services;
  name: K;
  value: Settings[K];
}

/** A volume: quieter and louder buttons either side of a row of five marks and the figure. */
function VolumeRow({ services, name, value }: RowProps<Volume>) {
  const step = Math.round(value * VOLUME_STEPS);
  const label = t(`ui.set.${name}`);

  function move(by: number): void {
    const next = Math.min(VOLUME_STEPS, Math.max(0, step + by)) / VOLUME_STEPS;
    services.settings.set({ [name]: next });
    // The sound is the answer: the new volume is heard at once.
    feedback(services, 'tap', 'tick');
  }

  return (
    <div class="m-setting" data-setting={name}>
      <div class="m-setting-text">
        <span class="row-name">{label}</span>
        <span class="row-for">{t(`ui.set.${name}.for`)}</span>
      </div>
      <div class="m-volume">
        <button
          type="button"
          class="icon-btn"
          data-act="quieter"
          aria-label={t('ui.set.quieter', { name: label })}
          disabled={step <= 0}
          onClick={() => move(-1)}
        >
          <Glyph id="minus" />
        </button>
        <output class="m-volume-value">
          <span class="m-pips" aria-hidden="true">
            {Array.from({ length: VOLUME_STEPS }, (_, i) => (
              <span key={i} class={`m-pip${i < step ? ' on' : ''}`} />
            ))}
          </span>
          <span class="m-volume-figure">
            {step === 0 ? t('ui.off') : t('ui.set.volume', { n: Math.round((step / VOLUME_STEPS) * 100) })}
          </span>
        </output>
        <button
          type="button"
          class="icon-btn"
          data-act="louder"
          aria-label={t('ui.set.louder', { name: label })}
          disabled={step >= VOLUME_STEPS}
          onClick={() => move(1)}
        >
          <Glyph id="plus" />
        </button>
      </div>
    </div>
  );
}

/** A switch: the whole row is the button, and the mark at its right says On or Off in words. */
function FlagRow({ services, name, value }: RowProps<Flag>) {
  function flip(): void {
    services.settings.set({ [name]: !value });
    feedback(services, 'tap', 'tick');
  }
  return (
    <button
      type="button"
      class="row-btn m-setting m-switch-row"
      role="switch"
      data-setting={name}
      aria-checked={value}
      onClick={flip}
    >
      <span class="m-setting-text">
        <span class="row-name">{t(`ui.set.${name}`)}</span>
        <span class="row-for">{t(`ui.set.${name}.for`)}</span>
      </span>
      <span class={`m-switch${value ? ' on' : ''}`}>
        <span class="m-switch-knob" aria-hidden="true" />
        <span class="m-switch-word">{t(value ? 'ui.on' : 'ui.off')}</span>
      </span>
    </button>
  );
}

export function SettingsScreen({ services, back }: ScreenProps) {
  const settings = useSettings(services.settings);
  return (
    <Page name="settings" title={t('ui.settings.title')} back={back}>
      <div class="m-settings">
        {GROUPS.map((group) => (
          <section key={group.title} class="m-section">
            <h2 class="m-label">{t(group.title)}</h2>
            {group.volumes.map((name) => (
              <VolumeRow key={name} services={services} name={name} value={settings[name]} />
            ))}
            {group.flags.map((name) => (
              <FlagRow key={name} services={services} name={name} value={settings[name]} />
            ))}
          </section>
        ))}
        <InstallHint />
      </div>
    </Page>
  );
}
