// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for "About and sources": one paragraph on what the game is. The finished screen, with the
// licences, the sources and the privacy note, replaces this file.
import { t } from '../game/text';
import { Glyph } from '../icons';
import type { ScreenProps } from './index';

export function About({ back }: ScreenProps) {
  return (
    <main class="screen">
      <header class="screen-head">
        <button type="button" class="icon-btn" data-act="back" aria-label={t('play.back')} onClick={back}>
          <Glyph id="back" />
        </button>
        <h1 class="sheet-title">{t('play.standin.about')}</h1>
      </header>
      <p class="screen-line">{t('play.standin.aboutText')}</p>
    </main>
  );
}
