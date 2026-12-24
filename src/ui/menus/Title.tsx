// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the title screen: the name, Continue if there is an automatic save, one button for
// each mission in the content, settings and about. The finished screen replaces this file.
import { useState } from 'preact/hooks';
import { t } from '../game/text';
import type { ScreenProps } from './index';

export function Title({ services, go, start, resume }: ScreenProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const missions = [...services.session.content.missions].sort((a, b) => a.order - b.order);
  const saved = services.storage.info('auto');
  return (
    <main class="screen screen-title">
      <h1 class="screen-name">{t('play.standin.title')}</h1>
      <p class="screen-line">{t('play.standin.tagline')}</p>
      {services.storage.available ? null : <p class="notice">{t('play.notice.noStorage')}</p>}
      {problem ? <p class="notice tone-bad">{problem}</p> : null}
      <div class="screen-actions">
        {saved ? (
          <button type="button" class="btn primary" data-act="continue" onClick={() => resume('auto')}>
            {t('play.standin.continue')}
          </button>
        ) : null}
        {missions.map((mission) => (
          <button
            type="button"
            key={mission.id}
            class={saved ? 'btn' : 'btn primary'}
            data-mission={mission.id}
            onClick={() => setProblem(start(mission.id, 'standard'))}
          >
            {t(`${mission.text}.title`)}
          </button>
        ))}
        <button type="button" class="btn" data-act="missions" onClick={() => go('missions')}>
          {t('play.standin.missions')}
        </button>
        <button type="button" class="btn" data-act="settings" onClick={() => go('settings')}>
          {t('play.standin.settings')}
        </button>
        <button type="button" class="btn" data-act="about" onClick={() => go('about')}>
          {t('play.standin.about')}
        </button>
      </div>
    </main>
  );
}
