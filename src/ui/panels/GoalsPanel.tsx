// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the goals panel: each goal as a sentence with its state (reached, failed or still
// open) said in a sign and in words. The finished panel, with requests, replaces this file.
import { goalViews } from '../../core';
import { t } from '../game/text';
import { useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';

export function GoalsPanel({ services, close }: PanelProps) {
  const goals = useView(services.session, goalViews) ?? [];
  return (
    <Sheet title={t('play.panel.goals')} onClose={close} name="panel-goals">
      <ul class="needs">
        {goals.map((goal) => {
          // A goal that can no longer be reached is failed, not merely unfinished.
          const state = goal.done ? 'done' : goal.failed ? 'failed' : 'open';
          return (
            <li key={`${goal.line.key}:${JSON.stringify(goal.line.args ?? {})}`} class={`need goal-${state}`}>
              <Glyph id={state === 'done' ? 'tick' : state === 'failed' ? 'cross' : 'goal'} size={18} />
              <span class="need-text">
                <span class="need-name">{t(goal.line.key, goal.line.args)}</span>
                <span class="need-hint">
                  {t(`play.goal.${state}`)}
                  {goal.mastery ? ` ${t('play.goal.mastery')}` : ''}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
