// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the flood report: the height, the fields watered and left dry, the damage, and a
// button to see the flood on the map. The finished report replaces this file.
import { t } from '../game/text';
import { Sheet } from '../sheet';
import type { FloodReportProps } from './index';

export function FloodReport({ report, close, showOnMap }: FloodReportProps) {
  return (
    <Sheet
      title={t('play.standin.floodReport', { year: report.year })}
      onClose={close}
      compact
      name="flood-report"
      footer={
        <button type="button" class="btn primary" data-act="see-flood" onClick={showOnMap}>
          {t('play.standin.seeOnMap')}
        </button>
      }
    >
      <p class="line">
        {t('play.standin.floodLine', {
          peak: Math.round(report.peak * 10) / 10,
          watered: report.fieldsWatered,
          dry: report.fieldsDry,
        })}
      </p>
      <p class="line">
        {t('play.standin.floodDamage', {
          damaged: report.buildingsDamaged,
          lost: report.buildingsLost,
          breached: report.dikesBreached,
        })}
      </p>
    </Sheet>
  );
}
