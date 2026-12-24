// SPDX-License-Identifier: GPL-3.0-or-later
//
// The briefing: where and when the mission is set, the situation, the goals as the game itself words
// them, the way to the history card, and Start. For free building, which is reached straight from
// the title, the size of the valley (if there is more than one) and the difficulty are chosen here.
import { useMemo, useState } from 'preact/hooks';
import { type FreeChoice, rememberFreeChoice } from '../../app/missions';
import type { GoalView } from '../../core';
import { HistorySheet } from './HistoryCard';
import type { ScreenProps } from './index';
import {
  difficultyLine,
  freeValleys,
  goalsBefore,
  isFree,
  lockOf,
  missionOf,
  placeAndDate,
} from './missions';
import { DifficultyPicker, GoalList, Page, Paragraphs, SizePicker, useProgress } from './parts';
import { t } from './text';
import './menus.css';

export function Briefing({ services, back, choice, choose, start }: ScreenProps) {
  const { content } = services.session;
  const progress = useProgress(services.progress);
  const [problem, setProblem] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const mission = missionOf(content, choice?.missionId);
  const difficulty = choice?.difficulty ?? 'standard';
  const goals = useMemo<GoalView[]>(
    () => (mission ? goalsBefore(content, mission, difficulty) : []),
    [content, mission, difficulty],
  );

  if (!mission) {
    return (
      <Page name="briefing" title={t('ui.briefing.title')} back={back}>
        <p class="m-text">{t('ui.briefing.none')}</p>
      </Page>
    );
  }

  const lock = lockOf(content, progress, mission);
  const free = isFree(mission);

  /** Free building: the valley and the difficulty are chosen here, and kept for the next time. */
  function chooseFree(next: FreeChoice): void {
    rememberFreeChoice(services.storage, next);
    choose(next);
  }

  function onStart(missionId: string): void {
    if (free) rememberFreeChoice(services.storage, { missionId, difficulty });
    setProblem(start(missionId, difficulty));
  }
  const main = goals.filter((goal) => !goal.mastery);
  const mastery = goals.filter((goal) => goal.mastery);
  const footer = (
    <>
      <button type="button" class="btn" data-act="history" onClick={() => setHistory(true)}>
        {t('ui.briefing.history')}
      </button>
      <button
        type="button"
        class="btn primary"
        data-act="start"
        disabled={!lock.open}
        onClick={() => onStart(mission.id)}
      >
        {t('ui.briefing.start')}
      </button>
    </>
  );

  return (
    <Page
      name="briefing"
      kicker={placeAndDate(mission)}
      title={t(`${mission.text}.title`)}
      back={back}
      footer={footer}
      overlay={history ? <HistorySheet mission={mission} onClose={() => setHistory(false)} /> : null}
    >
      {problem ? <p class="notice tone-bad">{problem}</p> : null}
      {lock.open || !lock.after ? null : (
        <p class="notice">{t('ui.missions.opens', { name: t(`${lock.after.text}.title`) })}</p>
      )}
      <Paragraphs text={t(`${mission.text}.brief`)} />
      <section class="m-section">
        <h2 class="m-label">{t('ui.briefing.goals')}</h2>
        {main.length > 0 ? <GoalList goals={main} /> : <p class="m-text">{t('ui.briefing.goals.none')}</p>}
        {mission.lastYear > 0 ? (
          <p class="m-note">{t('ui.briefing.limit', { year: mission.lastYear })}</p>
        ) : null}
      </section>
      {mastery.length > 0 ? (
        <section class="m-section">
          <h2 class="m-label">{t('ui.briefing.mastery')}</h2>
          <p class="m-note">{t('ui.briefing.mastery.note')}</p>
          <GoalList goals={mastery} />
        </section>
      ) : null}
      {free ? (
        <>
          <SizePicker
            valleys={freeValleys(content)}
            value={mission.id}
            onChange={(missionId) => chooseFree({ missionId, difficulty })}
          />
          <DifficultyPicker
            value={difficulty}
            onChange={(d) => chooseFree({ missionId: mission.id, difficulty: d })}
          />
        </>
      ) : (
        <section class="m-section">
          <h2 class="m-label">{t('ui.briefing.difficulty', { name: `ui.diff.${difficulty}` })}</h2>
          <p class="m-note">{difficultyLine(difficulty)}</p>
        </section>
      )}
    </Page>
  );
}
