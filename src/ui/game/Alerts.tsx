// SPDX-License-Identifier: GPL-3.0-or-later
//
// The alerts under the top strip: up to three lines, the most serious first, each a sign and a
// sentence. A tap goes to the place or the panel that helps; "2 more" opens the log.
import type { PanelId } from '../../app/contract';
import type { Alert, AlertKind } from '../../core';
import { alertLine } from '../../core';
import { Glyph } from '../icons';
import { t } from './text';

const SHOWN_MAX = 3;

/** From the most serious to the least. A kind that is not listed counts as the least serious. */
const ORDER: readonly AlertKind[] = [
  'hunger',
  'strike',
  'floodDamage',
  'homeless',
  'lowFood',
  'noWater',
  'decline',
  'unpaidRations',
  'request',
  'noWorkers',
  'noStoreRoom',
  'noMaterials',
  'farFromStore',
];
/** The alerts that mean trouble now; the others are warnings. */
const SERIOUS: readonly AlertKind[] = ['hunger', 'strike', 'floodDamage', 'homeless'];

/** Where an alert with no place on the map leads. */
const PANEL_OF: Partial<Record<AlertKind, PanelId>> = {
  hunger: 'stores',
  lowFood: 'stores',
  noStoreRoom: 'stores',
  unpaidRations: 'stores',
  noMaterials: 'stores',
  noWorkers: 'labour',
  strike: 'maat',
  request: 'goals',
  homeless: 'labour',
};

function rank(kind: AlertKind): number {
  const at = ORDER.indexOf(kind);
  return at < 0 ? ORDER.length : at;
}

/** The panel that helps with an alert, for one that has no place on the map. */
export function alertPanel(alert: Alert): PanelId {
  return PANEL_OF[alert.kind] ?? 'log';
}

export interface AlertsProps {
  alerts: readonly Alert[];
  /** A sentence of the app's own shown under the alerts (no saves on this device, the mission is over), or null. */
  notice: string | null;
  onAlert(alert: Alert): void;
  onMore(): void;
}

export function Alerts({ alerts, notice, onAlert, onMore }: AlertsProps) {
  const sorted = [...alerts].sort((a, b) => rank(a.kind) - rank(b.kind));
  const shown = sorted.slice(0, SHOWN_MAX);
  const more = sorted.length - shown.length;
  if (shown.length === 0 && !notice) return null;
  return (
    <div class="alerts" role="status">
      {shown.map((alert) => {
        const line = alertLine(alert);
        const serious = SERIOUS.includes(alert.kind);
        return (
          <button
            type="button"
            key={`${alert.kind}:${alert.tile}`}
            class={`alert ${serious ? 'tone-bad' : 'tone-warn'}`}
            onClick={() => onAlert(alert)}
          >
            <Glyph id={serious ? 'alert' : 'note'} size={22} />
            <span class="alert-text">{t(line.key, line.args)}</span>
          </button>
        );
      })}
      {more > 0 ? (
        <button type="button" class="alert alert-more" onClick={onMore}>
          <Glyph id="more" size={22} />
          <span class="alert-text">{t('play.alerts.more', { n: more })}</span>
        </button>
      ) : null}
      {notice ? (
        <p class="alert alert-notice">
          <Glyph id="note" size={22} />
          <span class="alert-text">{notice}</span>
        </p>
      ) : null}
    </div>
  );
}
