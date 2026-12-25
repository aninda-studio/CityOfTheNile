// SPDX-License-Identifier: GPL-3.0-or-later
//
// The end of a mission. Won: what was achieved, how long it took, the mastery goals, what came after
// in history, and the way on. Lost: why in one sentence, two tips drawn from what went wrong, and
// another try. Either way the mission's history card, with what the game changed, is one tap away.
import { useState } from 'preact/hooks';
import type { GameState, GoalView, HudView, SimContext } from '../../core';
import { goalViews, hudView, maatView } from '../../core';
import { useView } from '../hooks';
import { HistorySheet } from './HistoryCard';
import type { ScreenProps } from './index';
import { nextMission, placeAndDate } from './missions';
import { GoalList, Page, Paragraphs } from './parts';
import { optional, t } from './text';
import './menus.css';

/** How many tips a lost mission is given. */
const TIPS = 2;
/** Food for fewer days than this counts as having run short. */
const FOOD_SHORT_DAYS = 20;
/** Flood peaks, in cubits, below and above which the last flood is counted as part of the trouble. */
const FLOOD_LOW = 13;
const FLOOD_HIGH = 17.5;
/** A part of ma'at pulling down by at least this much is worth a tip. */
const MAAT_PULL = -4;

/** The building a tip tells the player to build: the tip is only given where the mission allows it. */
const TIP_NEEDS: Readonly<Record<string, 'shrine' | 'cemetery'>> = { gods: 'shrine', burial: 'cemetery' };

/** The parts of ma'at that pulled it down, the worst first, each as the key of its tip. */
function maatTips(s: GameState, ctx: SimContext): string[] {
  const allowed = ctx.mission.allowed.buildings;
  return maatView(s, ctx)
    .parts.filter((part) => part.amount <= MAAT_PULL)
    .filter((part) => !(part.id in TIP_NEEDS) || allowed.includes(TIP_NEEDS[part.id]))
    .sort((a, b) => a.amount - b.amount)
    .map((part) => `ui.tip.maat.${part.id}`);
}

/**
 * Two tips for a lost mission, drawn from how the settlement stood at the end: first what belongs to
 * the reason it was lost, then what else was going wrong, then advice that always holds.
 */
function tipsFor(s: GameState, ctx: SimContext, hud: HudView, goals: readonly GoalView[]): string[] {
  const tips: string[] = [];
  const report = hud.flood.lastReport;
  const hungry = hud.foodDays < FOOD_SHORT_DAYS || s.stats.hungerDaysThisYear > 0;
  // The goal that can no longer be reached: a request that went unmet, or a year that passed.
  const missed = goals.find((goal) => !goal.mastery && goal.failed);
  const requestMissed = missed?.line.key.endsWith('.deliver') === true;

  if (hud.lossReason === 'maat') tips.push(...maatTips(s, ctx), 'ui.tip.maat.watch');
  if (hud.lossReason === 'time') tips.push('ui.tip.time');
  if (hud.lossReason === 'goal') tips.push(requestMissed ? 'ui.tip.request' : 'ui.tip.goal');
  if (hungry) tips.push('ui.tip.food');
  if (report && report.peak < FLOOD_LOW && report.fieldsDry > 0) tips.push('ui.tip.lowFlood');
  if (report && (report.peak >= FLOOD_HIGH || report.buildingsLost + report.buildingsDamaged > 0)) {
    tips.push('ui.tip.highFlood');
  }
  if (hud.lossReason === 'empty') tips.push('ui.tip.food', 'ui.tip.reserve');
  if (hud.lossReason !== 'maat') tips.push(...maatTips(s, ctx));
  if (s.difficulty !== 'gentle') tips.push('ui.tip.gentle');
  tips.push('ui.tip.speed', 'ui.tip.reserve');
  return [...new Set(tips)].slice(0, TIPS);
}

function Figure({ name, value }: { name: string; value: number }) {
  return (
    <div class="m-figure">
      <dt class="m-figure-name">{name}</dt>
      <dd class="m-figure-value">{value}</dd>
    </div>
  );
}

export function End({ services, go, back, choose, start }: ScreenProps) {
  const { session } = services;
  const [problem, setProblem] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const hud = useView(session, hudView);
  const goals = useView(session, goalViews) ?? [];
  const s = session.state();
  const ctx = session.ctx();

  function toTitle(): void {
    session.leave();
    go('title');
  }

  // Without a game there is nothing to report: the app shows the title in that case, so this is only a guard.
  if (!s || !ctx || !hud) return <Page name="end" title={t('ui.end.lost')} back={back} />;

  const mission = ctx.mission;
  const won = hud.outcome === 'won';
  const next = won ? nextMission(session.content, mission.id) : null;
  const main = goals.filter((goal) => !goal.mastery);
  const mastery = goals.filter((goal) => goal.mastery);
  const after = optional(`${mission.text}.after`);

  function toNext(): void {
    if (!next || !s) return;
    choose({ missionId: next.id, difficulty: s.difficulty });
    go('briefing');
  }

  const footer = won ? (
    <>
      <button type="button" class="btn" data-act="title" onClick={toTitle}>
        {t('ui.end.toTitle')}
      </button>
      <button
        type="button"
        class={`btn${next ? '' : ' primary'}`}
        data-act="play-on"
        onClick={() => go('play')}
      >
        {t('ui.end.playOn')}
      </button>
      {next ? (
        <button type="button" class="btn primary m-foot-main" data-act="next" onClick={toNext}>
          {t('ui.end.next')}
        </button>
      ) : null}
    </>
  ) : (
    <>
      <button type="button" class="btn" data-act="title" onClick={toTitle}>
        {t('ui.end.toTitle')}
      </button>
      <button
        type="button"
        class="btn primary"
        data-act="again"
        onClick={() => setProblem(start(s.missionId, s.difficulty))}
      >
        {t('ui.end.again')}
      </button>
    </>
  );

  return (
    <Page
      name="end"
      kicker={t(`${mission.text}.title`)}
      title={t(won ? 'ui.end.won' : 'ui.end.lost')}
      back={back}
      footer={footer}
      overlay={history ? <HistorySheet mission={mission} onClose={() => setHistory(false)} /> : null}
    >
      <div class="m-end" data-outcome={hud.outcome}>
        <p class="m-kicker">{placeAndDate(mission)}</p>
        {problem ? <p class="notice tone-bad">{problem}</p> : null}
        {!won && hud.lossReason ? (
          <p class="notice tone-bad m-reason" data-loss={hud.lossReason}>
            {t(`log.lost.${hud.lossReason}`)}
          </p>
        ) : null}
        <dl class="m-figures">
          <Figure name={t('ui.end.years')} value={hud.date.year} />
          <Figure name={t('ui.end.people')} value={hud.people} />
          <Figure name={t('ui.end.maat')} value={hud.maat} />
        </dl>
        {won ? (
          <>
            <section class="m-section">
              <h2 class="m-label">{t('ui.end.goals')}</h2>
              <GoalList goals={main} verdicts />
            </section>
            {mastery.length > 0 ? (
              <section class="m-section">
                <h2 class="m-label">{t('ui.end.mastery')}</h2>
                <GoalList goals={mastery} verdicts />
                {mastery.some((goal) => !goal.done && !goal.failed) ? (
                  <p class="m-note">{t('ui.end.mastery.note')}</p>
                ) : null}
              </section>
            ) : null}
            {after ? (
              <section class="m-section" data-part="after">
                <h2 class="m-label">{t('ui.end.after')}</h2>
                <Paragraphs text={after} />
              </section>
            ) : null}
          </>
        ) : (
          <>
            <section class="m-section" data-part="tips">
              <h2 class="m-label">{t('ui.end.tips')}</h2>
              <ul class="m-tips">
                {tipsFor(s, ctx, hud, goals).map((key) => (
                  <li key={key} class="m-tip" data-tip={key}>
                    {t(key)}
                  </li>
                ))}
              </ul>
            </section>
            <section class="m-section">
              <h2 class="m-label">{t('ui.briefing.goals')}</h2>
              <GoalList goals={main} verdicts />
            </section>
          </>
        )}
        <section class="m-section">
          <button type="button" class="btn m-wide" data-act="history" onClick={() => setHistory(true)}>
            {t('ui.briefing.history')}
          </button>
        </section>
      </div>
    </Page>
  );
}
