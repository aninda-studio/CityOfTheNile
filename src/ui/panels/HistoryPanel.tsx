// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the history card: the mission's place and date, until the finished card replaces this file.
import { t } from '../game/text';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';

export function HistoryPanel({ services, close }: PanelProps) {
  const mission = services.session.ctx()?.mission;
  return (
    <Sheet
      title={t('play.panel.history')}
      subtitle={t('play.standin.note')}
      onClose={close}
      name="panel-history"
    >
      {mission ? (
        <>
          <p class="line">
            {t(`${mission.text}.place`)}, {t(`${mission.text}.date`)}
          </p>
          <p class="line">{t(`${mission.text}.brief`)}</p>
        </>
      ) : null}
    </Sheet>
  );
}
