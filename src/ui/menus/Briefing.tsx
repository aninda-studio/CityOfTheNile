// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the briefing: the mission's place, date and situation, and Start. The finished screen
// replaces this file.
import { useState } from 'preact/hooks';
import { t } from '../game/text';
import { Glyph } from '../icons';
import type { ScreenProps } from './index';

export function Briefing({ services, back, choice, start }: ScreenProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const mission = services.session.content.missions.find((m) => m.id === choice?.missionId);
  return (
    <main class="screen">
      <header class="screen-head">
        <button type="button" class="icon-btn" data-act="back" aria-label={t('play.back')} onClick={back}>
          <Glyph id="back" />
        </button>
        <h1 class="sheet-title">{mission ? t(`${mission.text}.title`) : t('play.standin.missions')}</h1>
      </header>
      {mission && choice ? (
        <>
          <p class="caption">
            {t(`${mission.text}.place`)}, {t(`${mission.text}.date`)}
          </p>
          <p class="screen-line">{t(`${mission.text}.brief`)}</p>
          {problem ? <p class="notice tone-bad">{problem}</p> : null}
          <div class="screen-actions">
            <button
              type="button"
              class="btn primary"
              data-act="start"
              onClick={() => setProblem(start(mission.id, choice.difficulty))}
            >
              {t('play.standin.start')}
            </button>
          </div>
        </>
      ) : null}
    </main>
  );
}
