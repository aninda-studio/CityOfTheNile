// SPDX-License-Identifier: GPL-3.0-or-later
//
// The part of the settings that tells how to install the web version: a button where the browser
// offers it, Apple's steps in words on an iPhone or iPad, and nothing anywhere else.
import { useEffect, useState } from 'preact/hooks';
import { install } from '../../app/install';
import { t } from './text';

export function InstallHint() {
  const [way, setWay] = useState(install.way());
  useEffect(() => install.subscribe(() => setWay(install.way())), []);
  if (way === 'none') return null;
  return (
    <section class="m-section" data-install={way}>
      <h2 class="m-label">{t('ui.install.title')}</h2>
      {way === 'button' ? (
        <button
          type="button"
          class="row-btn m-setting"
          data-act="install"
          onClick={() => void install.ask().catch(() => undefined)}
        >
          <span class="m-setting-text">
            <span class="row-name">{t('ui.install.button')}</span>
            <span class="row-for">{t('ui.install.button.for')}</span>
          </span>
        </button>
      ) : (
        <div class="m-setting">
          <p class="m-text">{t('ui.install.apple')}</p>
          <p class="m-text">{t('ui.install.apple.why')}</p>
          <p class="m-note">{t('ui.install.apple.saves')}</p>
        </div>
      )}
    </section>
  );
}
