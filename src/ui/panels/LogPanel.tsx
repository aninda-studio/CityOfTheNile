// SPDX-License-Identifier: GPL-3.0-or-later
//
// The log panel: what has happened, newest first, each event with its date. The core's log view
// gives the events as lines (text keys with their values); they are put into words here.
import { type DateView, type GameState, logView, type SimContext } from '../../core';
import { t } from '../game/text';
import { useView } from '../hooks';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { Note, say } from './parts';

/** More than a phone will scroll through; older events stay in the save but are not listed. */
const SHOWN = 60;

function dateOf(date: DateView): string {
  return t('panel.log.date', { year: date.year, month: t(`month.${date.month}`), day: date.dayOfMonth });
}

const logData = (s: GameState, ctx: SimContext) => logView(s, ctx, SHOWN);

export function LogPanel({ services, close }: PanelProps) {
  const data = useView(services.session, logData);
  if (!data) return null;
  return (
    <Sheet title={t('play.panel.log')} subtitle={t('play.panel.log.d')} onClose={close} name="panel-log">
      {data.entries.length === 0 ? <Note>{t('panel.log.empty')}</Note> : null}
      <ol class="p-log">
        {data.entries.map((entry, i) => (
          // The list is drawn afresh each time and its lines have no other key.
          <li key={i} class="p-log-entry">
            <span class="p-log-date">{dateOf(entry.date)}</span>
            <span class="p-log-text">{say(entry.line)}</span>
          </li>
        ))}
      </ol>
      {data.older > 0 ? <Note>{t('panel.log.older')}</Note> : null}
    </Sheet>
  );
}
