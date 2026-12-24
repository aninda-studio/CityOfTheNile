// SPDX-License-Identifier: GPL-3.0-or-later
//
// The goals panel: what the mission asks, each goal as a sentence with how far along it is and
// whether it is reached, failed or still open; the mastery goals apart, since they are not needed to
// win; and the requests that have come in, with a button to hand over the goods.
import {
  type GameState,
  type GoalView,
  goalViews,
  type RequestView,
  requestViews,
  type SimContext,
} from '../../core';
import { t } from '../game/text';
import { goalSentence } from '../goals';
import { type Services, useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { days, goodName, Meter, Note, Refusal, Section, send } from './parts';

interface GoalsData {
  goals: GoalView[];
  requests: RequestView[];
}

function goalsData(s: GameState, ctx: SimContext): GoalsData {
  return { goals: goalViews(s, ctx), requests: requestViews(s, ctx) };
}

type GoalState = 'done' | 'failed' | 'open';

/** A goal that can no longer be reached is failed, not merely unfinished. */
function stateOf(goal: GoalView): GoalState {
  return goal.done ? 'done' : goal.failed ? 'failed' : 'open';
}

const STATE_GLYPH = { done: 'tick', failed: 'cross', open: 'goal' } as const;

function Goal({ goal }: { goal: GoalView }) {
  const state = stateOf(goal);
  const pct = Math.round(Math.min(1, Math.max(0, goal.progress)) * 100);
  const sentence = goalSentence(goal);
  return (
    <li class={`p-goal p-goal-${state}`} data-goal={state}>
      <Glyph id={STATE_GLYPH[state]} size={20} />
      <div class="p-goal-words">
        <span class="p-goal-name">{sentence}</span>
        {state === 'open' && pct > 0 ? (
          <Meter share={goal.progress} name={t('panel.goals.progress', { n: pct })} />
        ) : null}
        <span class="p-goal-state">
          {t(`panel.goals.${state}`)}
          {state === 'open' && pct > 0 ? ` ${t('panel.goals.progress', { n: pct })}` : ''}
        </span>
      </div>
    </li>
  );
}

function GoalList({ goals }: { goals: GoalView[] }) {
  return (
    <ul class="p-goals">
      {goals.map((goal) => (
        <Goal key={`${goal.line.key}:${JSON.stringify(goal.line.args ?? {})}`} goal={goal} />
      ))}
    </ul>
  );
}

function Request({ services, request }: { services: Services; request: RequestView }) {
  const title = t(`req.${request.id}.title`);
  const enough = request.have >= request.n;
  return (
    <li class="p-card" data-request={request.id} data-request-state={request.state}>
      <div class="p-card-head">
        <span class="p-card-name">{title}</span>
        {request.state === 'open' ? (
          <span class="p-card-cost">
            {request.daysLeft > 0
              ? t('panel.goals.request.left', { days: days(request.daysLeft) })
              : t('panel.goals.request.lastDay')}
          </span>
        ) : (
          <span class={request.state === 'met' ? 'p-known' : 'p-known p-bad'}>
            <Glyph id={request.state === 'met' ? 'tick' : 'cross'} size={18} />
            {t(`panel.goals.request.${request.state}`)}
          </span>
        )}
      </div>
      <p class="p-card-text">{t(`req.${request.id}.text`, { n: request.n, good: goodName(request.good) })}</p>
      {request.state === 'open' ? (
        <>
          <p class="p-card-text">
            {t('panel.goals.request.ask', {
              n: request.n,
              good: goodName(request.good),
              have: request.have,
            })}
          </p>
          <div class="p-card-act">
            <button
              type="button"
              class="btn primary"
              data-act="hand-over"
              disabled={!enough}
              onClick={() => send(services, { t: 'request', id: request.id })}
              aria-label={t('panel.goals.request.handOverName', { name: title })}
            >
              {t('panel.goals.request.handOver')}
            </button>
            {enough ? null : (
              <Refusal>{t('panel.goals.request.short', { have: request.have, n: request.n })}</Refusal>
            )}
          </div>
        </>
      ) : null}
    </li>
  );
}

/** Open requests first: they are the ones that want something done. */
function ordered(requests: RequestView[]): RequestView[] {
  return [...requests.filter((r) => r.state === 'open'), ...requests.filter((r) => r.state !== 'open')];
}

export function GoalsPanel({ services, close }: PanelProps) {
  const data = useView(services.session, goalsData);
  if (!data) return null;
  const main = data.goals.filter((goal) => !goal.mastery);
  const mastery = data.goals.filter((goal) => goal.mastery);
  return (
    <Sheet title={t('play.panel.goals')} onClose={close} name="panel-goals">
      <Section title={t('panel.goals.main')}>
        {main.length === 0 ? <Note>{t('panel.goals.none')}</Note> : <GoalList goals={main} />}
      </Section>
      {data.requests.length > 0 ? (
        <Section title={t('panel.goals.requests')}>
          <ul class="p-cards">
            {ordered(data.requests).map((request) => (
              <Request key={request.id} services={services} request={request} />
            ))}
          </ul>
        </Section>
      ) : null}
      {mastery.length > 0 ? (
        <Section title={t('panel.goals.mastery')} note={t('panel.goals.masteryNote')}>
          <GoalList goals={mastery} />
        </Section>
      ) : null}
    </Sheet>
  );
}
