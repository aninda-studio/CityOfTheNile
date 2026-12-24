// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the log panel: the last events in words, newest first, until the finished panel replaces this file.
import type { GameState } from '../../core';
import { t } from '../game/text';
import { useView } from '../hooks';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';

const SHOWN = 40;

function lastEntries(s: GameState): string[] {
  return s.events.log
    .slice(-SHOWN)
    .reverse()
    .map((entry) => t(entry.key, entry.args));
}

export function LogPanel({ services, close }: PanelProps) {
  const lines = useView(services.session, lastEntries) ?? [];
  return (
    <Sheet title={t('play.panel.log')} subtitle={t('play.standin.note')} onClose={close} name="panel-log">
      {lines.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the list is drawn afresh and has no other key.
        <p key={i} class="line">
          {line}
        </p>
      ))}
    </Sheet>
  );
}
