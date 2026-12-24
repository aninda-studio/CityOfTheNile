// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the end of a mission: won or lost, why it was lost, and where to go next. The
// finished screen replaces this file.
import { hudView } from '../../core';
import { t } from '../game/text';
import { useView } from '../hooks';
import type { ScreenProps } from './index';

export function End({ services, go, start }: ScreenProps) {
  const { session } = services;
  const hud = useView(session, hudView);
  const s = session.state();
  const won = hud?.outcome === 'won';

  function toTitle(): void {
    session.leave();
    go('title');
  }

  return (
    <main class="screen screen-title">
      <h1 class="screen-name">{t(won ? 'play.standin.won' : 'play.standin.lost')}</h1>
      {hud?.lossReason ? <p class="screen-line">{t(`log.lost.${hud.lossReason}`)}</p> : null}
      {won ? <p class="screen-line">{t('log.won')}</p> : null}
      <div class="screen-actions">
        {won ? (
          <button type="button" class="btn primary" data-act="play-on" onClick={() => go('play')}>
            {t('play.standin.playOn')}
          </button>
        ) : null}
        {!won && s ? (
          <button
            type="button"
            class="btn primary"
            data-act="again"
            onClick={() => start(s.missionId, s.difficulty)}
          >
            {t('play.standin.again')}
          </button>
        ) : null}
        <button type="button" class="btn" data-act="title" onClick={toTitle}>
          {t('play.standin.toTitle')}
        </button>
      </div>
    </main>
  );
}
