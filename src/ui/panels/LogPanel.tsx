// SPDX-License-Identifier: GPL-3.0-or-later
//
// The log panel: what has happened, newest first, each event with its date. The core keeps the
// events as text keys with their values; they are put into words here.
import { dateView, type GameState } from '../../core';
import { t } from '../game/text';
import { useView } from '../hooks';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { Note } from './parts';

/** More than a phone will scroll through; older events stay in the save but are not listed. */
const SHOWN = 60;

interface Entry {
  date: string;
  text: string;
}

function dateOf(day: number): string {
  const date = dateView(day);
  return t('panel.log.date', { year: date.year, month: t(`month.${date.month}`), day: date.dayOfMonth });
}

interface LogData {
  entries: Entry[];
  /** True if there are older events than those listed. */
  more: boolean;
}

function logData(s: GameState): LogData {
  const log = s.events.log;
  const entries = log
    .slice(-SHOWN)
    .reverse()
    .map((entry) => ({ date: dateOf(entry.day), text: t(entry.key, entry.args) }));
  return { entries, more: log.length > SHOWN };
}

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
            <span class="p-log-date">{entry.date}</span>
            <span class="p-log-text">{entry.text}</span>
          </li>
        ))}
      </ol>
      {data.more ? <Note>{t('panel.log.older')}</Note> : null}
    </Sheet>
  );
}
