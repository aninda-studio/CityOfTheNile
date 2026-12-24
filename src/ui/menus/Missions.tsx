// SPDX-License-Identifier: GPL-3.0-or-later
//
// The missions: the difficulty, then the campaign in order as cards, then the way to free building
// (if the content has a valley for it). A card says where and when the mission is set, what it is about in one line, and how it
// stands: won (in how many years, on which difficulty, with which mastery goals), open, or locked
// with the mission that opens it. Everything is read from the content, so a new mission appears here
// by being added there.
import { useState } from 'preact/hooks';
import type { Progress } from '../../app/contract';
import { readFreeChoice } from '../../app/missions';
import type { Content, Difficulty, MissionDef } from '../../core';
import { Glyph } from '../icons';
import type { ScreenProps } from './index';
import { campaign, lockOf, oneLine, placeAndDate } from './missions';
import { DifficultyPicker, Page, useProgress } from './parts';
import { t } from './text';
import './menus.css';

/** How a won mission was won: "Won in 6 years on Standard". */
function wonLine(win: Progress['won'][string]): string {
  const args = { years: win.years, difficulty: `ui.diff.${win.difficulty}` };
  return t(win.years === 1 ? 'ui.missions.won.one' : 'ui.missions.won', args);
}

interface MissionCardProps {
  content: Content;
  progress: Progress;
  mission: MissionDef;
  /** Its place in the campaign, from 1. */
  number: number;
  pick(mission: MissionDef): void;
}

function MissionCard({ content, progress, mission, number, pick }: MissionCardProps) {
  const lock = lockOf(content, progress, mission);
  const win = progress.won[mission.id];
  const marks = mission.mastery.map((_, i) => win?.mastery[i] === true);
  return (
    <li>
      <button
        type="button"
        class="m-card"
        data-mission={mission.id}
        data-state={!lock.open ? 'locked' : win ? 'won' : 'open'}
        disabled={!lock.open}
        onClick={() => pick(mission)}
      >
        <span class="m-card-top">
          <span class="m-kicker">{t('ui.missions.number', { n: number })}</span>
          {win ? (
            <span class="m-badge m-badge-won">
              <Glyph id="tick" size={16} />
              {t('ui.missions.badge.won')}
            </span>
          ) : null}
          {lock.open ? null : <span class="m-badge">{t('ui.missions.locked')}</span>}
        </span>
        <span class="m-card-name">{t(`${mission.text}.title`)}</span>
        <span class="m-card-where">{placeAndDate(mission)}</span>
        <span class="m-card-line">{oneLine(mission)}</span>
        {lock.open || !lock.after ? null : (
          <span class="m-card-status">{t('ui.missions.opens', { name: t(`${lock.after.text}.title`) })}</span>
        )}
        {win ? <span class="m-card-status">{wonLine(win)}</span> : null}
        {lock.open && !win ? <span class="m-card-status">{t('ui.missions.open')}</span> : null}
        {marks.length > 0 && lock.open ? (
          <span class="m-card-status m-mastery">
            <span class="m-marks" aria-hidden="true">
              {marks.map((done, i) => (
                <span key={i} class={`m-mark${done ? ' on' : ''}`} />
              ))}
            </span>
            {t('ui.missions.mastery', { done: marks.filter(Boolean).length, total: marks.length })}
          </span>
        ) : null}
        {lock.open ? <Glyph id="forward" class="m-card-go" /> : null}
      </button>
    </li>
  );
}

/** The way to free building at the foot of the list: one card, whatever the number of valleys. */
function FreeCard({ pick }: { pick(): void }) {
  return (
    <li>
      <button type="button" class="m-card" data-act="free" data-state="open" onClick={pick}>
        <span class="m-card-top">
          <span class="m-kicker">{t('ui.missions.free')}</span>
        </span>
        <span class="m-card-name">{t('ui.missions.free.name')}</span>
        <span class="m-card-line">{t('ui.missions.free.line')}</span>
        <Glyph id="forward" class="m-card-go" />
      </button>
    </li>
  );
}

export function Missions({ services, back, go, choice, choose }: ScreenProps) {
  const { content } = services.session;
  const progress = useProgress(services.progress);
  const [difficulty, setDifficulty] = useState<Difficulty>(choice?.difficulty ?? 'standard');
  const list = campaign(content);
  const free = readFreeChoice(services.storage, content);

  function pick(mission: MissionDef): void {
    choose({ missionId: mission.id, difficulty });
    go('briefing');
  }

  return (
    <Page name="missions" title={t('ui.missions.title')} back={back}>
      <DifficultyPicker value={difficulty} onChange={setDifficulty} />
      {list.length === 0 ? <p class="m-text">{t('ui.missions.none')}</p> : null}
      <ol class="m-cards">
        {list.map((mission, i) => (
          <MissionCard
            key={mission.id}
            content={content}
            progress={progress}
            mission={mission}
            number={i + 1}
            pick={pick}
          />
        ))}
        {free ? (
          <FreeCard
            pick={() => {
              choose(free);
              go('briefing');
            }}
          />
        ) : null}
      </ol>
    </Page>
  );
}
