// SPDX-License-Identifier: GPL-3.0-or-later
//
// The title: the game's name on a plaque over a small living valley, and the ways into the game.
// Continue shows only when there is an automatic save (a mission still being played), and says
// which game it is. Free building shows only when the content has a valley for it.
import { useState } from 'preact/hooks';
import type { SaveInfo } from '../../app/contract';
import { readFreeChoice } from '../../app/missions';
import { lastProblem } from '../../app/session';
import type { Content } from '../../core';
import { yearOf } from '../../core';
import { useSettings } from '../hooks';
import type { ScreenProps } from './index';
import { peopleLine, savedMission } from './missions';
import { whyLine } from './Saves';
import { TitleValley } from './TitleValley';
import { t } from './text';
import './menus.css';

/** Which game Continue goes back to: its mission, the year it has reached and how many live there. */
function continueLine(content: Content, saved: SaveInfo): string {
  const mission = savedMission(content, saved);
  const args = { mission, year: yearOf(saved.day), people: peopleLine(saved.people) };
  return t(mission ? 'ui.title.continue.for' : 'ui.title.continue.plain', args);
}

export function Title({ services, go, choose, resume }: ScreenProps) {
  const { session, storage } = services;
  const settings = useSettings(services.settings);
  const [problem, setProblem] = useState<string | null>(null);
  const auto = storage.slots().find((status) => status.slot === 'auto');
  const saved = auto?.info ?? null;
  // Free building is offered only when the content has a valley for it; it opens with the last choice.
  const free = readFreeChoice(storage, session.content);
  // A save that is there but cannot be read is said at once, not found out by a missing button.
  const unreadable = auto && auto.problem !== 'none' && auto.problem !== 'empty' ? auto.problem : null;

  function onContinue(): void {
    if (!resume('auto')) setProblem(whyLine(lastProblem(session)));
  }

  function onFree(): void {
    if (!free) return;
    choose(free);
    go('briefing');
  }

  return (
    <main class="m-title" data-screen="title">
      <TitleValley content={session.content} still={settings.reducedMotion} />
      <div class="m-title-layout">
        <header class="m-plaque">
          <h1 class="m-name" aria-label={t('ui.name')}>
            {/* The whole name in one size and one style, on two balanced lines (designer's ruling). */}
            <span class="m-name-line">{t('ui.title.name.first')}</span>
            <span class="m-name-line">{t('ui.title.name.second')}</span>
          </h1>
          <p class="m-tagline">{t('ui.title.tagline')}</p>
        </header>
        <nav class="m-title-actions" aria-label={t('ui.name')}>
          {storage.available ? null : <p class="notice">{t('ui.save.why.unavailable')}</p>}
          {unreadable ? <p class="notice tone-bad">{t(`ui.save.why.${unreadable}`)}</p> : null}
          {problem ? <p class="notice tone-bad">{problem}</p> : null}
          {saved ? (
            <button
              type="button"
              class="btn primary m-wide m-two-line"
              data-act="continue"
              onClick={onContinue}
            >
              <span class="m-btn-name">{t('ui.title.continue')}</span>
              <span class="m-btn-for">{continueLine(session.content, saved)}</span>
            </button>
          ) : null}
          <button
            type="button"
            class={`btn m-wide${saved ? '' : ' primary'}`}
            data-act="missions"
            onClick={() => go('missions')}
          >
            {t('ui.title.missions')}
          </button>
          {free ? (
            <button type="button" class="btn m-wide" data-act="free" onClick={onFree}>
              {t('ui.title.free')}
            </button>
          ) : null}
          <div class="m-pair">
            <button type="button" class="btn" data-act="settings" onClick={() => go('settings')}>
              {t('ui.title.settings')}
            </button>
            <button type="button" class="btn" data-act="about" onClick={() => go('about')}>
              {t('ui.title.about')}
            </button>
          </div>
        </nav>
      </div>
    </main>
  );
}
