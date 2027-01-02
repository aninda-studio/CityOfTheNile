// SPDX-License-Identifier: GPL-3.0-or-later
//
// The flood report, shown once a year when the water has gone: how high the river rose and what that
// height is called, the fields watered and left dry, ripe fields it took, what was damaged, one line of advice, and a
// button that closes the report and shows that flood on the map.
import type { FloodReport as FloodReportData } from '../../core';
import { t } from '../game/text';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import { floodBandKey, floodTone } from './CalendarPanel';
import type { FloodReportProps } from './index';
import { Fact, Facts, oneDecimal, Told } from './parts';

/** The one thing most worth saying about this flood. */
function advice(report: FloodReportData): { key: string; tone: 'good' | 'warn' | 'bad' } {
  if (report.buildingsDamaged + report.buildingsLost + report.dikesBreached > 0) {
    return { key: 'panel.flood.harm', tone: 'bad' };
  }
  if (report.ripeLost) return { key: 'panel.flood.ripe', tone: 'warn' };
  if (report.fieldsDry > 0) return { key: 'panel.flood.someDry', tone: 'warn' };
  if (report.fieldsWatered > 0) return { key: 'panel.flood.allWatered', tone: 'good' };
  return { key: 'panel.flood.noFields', tone: 'warn' };
}

const bad = (n: number): 'bad' | undefined => (n > 0 ? 'bad' : undefined);

export function FloodReport({ report, close, showOnMap }: FloodReportProps) {
  const word = advice(report);
  return (
    <Sheet
      title={t('panel.flood.title', { year: report.year })}
      onClose={close}
      name="flood-report"
      footer={
        <>
          <button type="button" class="btn" data-act="close-report" onClick={close}>
            {t('panel.flood.close')}
          </button>
          <button type="button" class="btn primary" data-act="see-flood" onClick={showOnMap}>
            <Glyph id="map" size={20} />
            <span>{t('panel.flood.see')}</span>
          </button>
        </>
      }
    >
      <div class="p-headline" data-flood-peak={oneDecimal(report.peak)}>
        <span class="p-headline-label">{t('panel.flood.peak')}</span>
        <span class={`p-headline-value p-${floodTone(report.peak)}`}>
          {t('panel.cubits', { n: oneDecimal(report.peak) })}
        </span>
        <span class="p-headline-word">{t(floodBandKey(report.peak))}</span>
      </div>
      <Facts>
        <Fact label={t('panel.flood.watered')} value={report.fieldsWatered} />
        <Fact
          label={t('panel.flood.dry')}
          value={report.fieldsDry}
          tone={report.fieldsDry > 0 ? 'warn' : undefined}
        />
        {report.ripeLost ? (
          <Fact label={t('panel.flood.ripeLost')} value={report.ripeLost} tone="warn" />
        ) : null}
        <Fact
          label={t('panel.flood.damaged')}
          value={report.buildingsDamaged}
          tone={bad(report.buildingsDamaged)}
        />
        <Fact label={t('panel.flood.lost')} value={report.buildingsLost} tone={bad(report.buildingsLost)} />
        <Fact
          label={t('panel.flood.breached')}
          value={report.dikesBreached}
          tone={bad(report.dikesBreached)}
        />
        <Fact
          label={t('panel.flood.foodLost')}
          value={Math.round(report.foodLost)}
          tone={bad(report.foodLost)}
        />
      </Facts>
      <Told tone={word.tone}>{t(word.key)}</Told>
    </Sheet>
  );
}
