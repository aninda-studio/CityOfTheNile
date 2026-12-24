// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the stand-in panels share: a titled sheet that shows a view of the game as plain lines, so
// that the whole game can be played before the finished panels exist. When the last stand-in has
// been replaced this file can go.
import type { ComponentChildren } from 'preact';
import type { PanelId } from '../../app/contract';
import type { GameState, SimContext } from '../../core';
import { t } from '../game/text';
import { useView } from '../hooks';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';

/** A value as a short line of text: numbers rounded, lists and records opened one level. */
function plain(value: unknown): string {
  if (typeof value === 'number') return String(Math.round(value * 10) / 10);
  if (value === null || value === undefined) return '-';
  if (typeof value !== 'object') return String(value);
  return JSON.stringify(value, (_key, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))
    .replace(/[{}"[\]]/g, '')
    .replace(/,/g, ', ');
}

/** A view as lines of "name: value". */
export function RawView({ view }: { view: unknown }) {
  const entries = Array.isArray(view)
    ? view.map((item, i) => [String(i + 1), item] as const)
    : Object.entries((view ?? {}) as Record<string, unknown>);
  return (
    <dl class="raw-view">
      {entries.map(([name, value]) => (
        <div key={name} class="raw-row">
          <dt>{name}</dt>
          <dd>{plain(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface StandInProps<T> extends PanelProps {
  panel: PanelId;
  select(s: GameState, ctx: SimContext): T;
  children?: ComponentChildren;
}

/** A panel that shows its view as it comes. */
export function StandInPanel<T>({ services, close, panel, select, children }: StandInProps<T>) {
  const view = useView(services.session, select);
  return (
    <Sheet
      title={t(`play.panel.${panel}`)}
      subtitle={t('play.standin.note')}
      onClose={close}
      name={`panel-${panel}`}
    >
      {children}
      <RawView view={view} />
    </Sheet>
  );
}
