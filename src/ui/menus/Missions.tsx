// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the missions screen: the missions in order and the three difficulties. Choosing one
// goes to its briefing. The finished screen replaces this file.
import { useState } from 'preact/hooks';
import type { Difficulty } from '../../core';
import { t } from '../game/text';
import { Glyph } from '../icons';
import type { ScreenProps } from './index';

const DIFFICULTIES: readonly Difficulty[] = ['gentle', 'standard', 'hard'];

export function Missions({ services, back, go, choice, choose }: ScreenProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>(choice?.difficulty ?? 'standard');
  const missions = [...services.session.content.missions].sort((a, b) => a.order - b.order);
  return (
    <main class="screen">
      <header class="screen-head">
        <button type="button" class="icon-btn" data-act="back" aria-label={t('play.back')} onClick={back}>
          <Glyph id="back" />
        </button>
        <h1 class="sheet-title">{t('play.standin.missions')}</h1>
      </header>
      <div class="choices">
        {DIFFICULTIES.map((d) => (
          <button
            type="button"
            key={d}
            class={`choice${d === difficulty ? ' on' : ''}`}
            aria-pressed={d === difficulty}
            onClick={() => setDifficulty(d)}
          >
            {t(`play.standin.difficulty.${d}`)}
          </button>
        ))}
      </div>
      <div class="rows">
        {missions.map((mission) => (
          <button
            type="button"
            key={mission.id}
            class="row-btn"
            data-mission={mission.id}
            onClick={() => {
              choose({ missionId: mission.id, difficulty });
              go('briefing');
            }}
          >
            <span class="row-text">
              <span class="row-name">{t(`${mission.text}.title`)}</span>
              <span class="row-for">
                {t(`${mission.text}.place`)}, {t(`${mission.text}.date`)}
              </span>
            </span>
            <Glyph id="forward" />
          </button>
        ))}
      </div>
    </main>
  );
}
