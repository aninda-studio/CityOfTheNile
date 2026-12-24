// SPDX-License-Identifier: GPL-3.0-or-later
//
// The calendar and river panel: the year as a ring with today marked on it, the river's level today
// on a gauge with the forecast, the last five floods by height and by name, and the last flood
// report with a way back to it on the map. Two quiet notes at the foot say whose names these are and
// that the forecast is the game's own device.
import {
  type DateView,
  type FloodReport,
  type FloodView,
  type GameState,
  hudView,
  K,
  type SimContext,
} from '../../core';
import { FLOOD_LENS_MAX, FLOOD_LENS_MIN } from '../game/LensMenu';
import { t } from '../game/text';
import { useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { Fact, Facts, Note, oneDecimal, Section, Told } from './parts';

/** One flood of the record. */
interface PastFlood {
  year: number;
  peak: number;
}

interface CalendarData {
  date: DateView;
  flood: FloodView;
  /** The last floods, newest first. */
  floods: PastFlood[];
}

const FLOODS_SHOWN = 5;

/**
 * The date, the river and the record of floods. No view of the core lists past floods, so the record
 * is read from the state: one peak for each year that has ended, and this year's once it is known.
 */
function calendarData(s: GameState, ctx: SimContext): CalendarData {
  const hud = hudView(s, ctx);
  const floods = s.flood.history.map((peak, i) => ({ year: i + 1, peak }));
  const thisYear = hud.date.year;
  const report = hud.flood.lastReport;
  if (floods.length < thisYear) {
    if (hud.flood.peak !== null) floods.push({ year: thisYear, peak: hud.flood.peak });
    else if (report && report.year === thisYear) floods.push({ year: thisYear, peak: report.peak });
  }
  return { date: hud.date, flood: hud.flood, floods: floods.slice(-FLOODS_SHOWN).reverse() };
}

// ---------------------------------------------------------------- flood heights in words

/** The name of a flood height on the game's scale (text keys `flood.band.*`): under 12, 12 to 16, 17 and over. */
export function floodBandKey(peak: number): string {
  const cubits = Math.floor(peak + 1e-9);
  if (cubits < 12) return 'flood.band.low';
  if (cubits > 16) return 'flood.band.high';
  return `flood.band.${cubits}`;
}

/** Gladness and better are good years; hunger and famine are lean; the two ends are trouble. */
export function floodTone(peak: number): 'good' | 'warn' | 'bad' {
  const cubits = Math.floor(peak + 1e-9);
  if (cubits < 12 || cubits > 16) return 'bad';
  return cubits >= 14 ? 'good' : 'warn';
}

// ---------------------------------------------------------------- the year ring

const YEAR_DAYS = K.daysPerYear;
const SEASON_DAYS = 120;
const RING_RADIUS = 46;
const RING_ROUND = 2 * Math.PI * RING_RADIUS;
const WATER_RADIUS = 34;
const WATER_ROUND = 2 * Math.PI * WATER_RADIUS;
/** Days left open between two parts of the ring, so that they read as parts. */
const RING_GAP_DAYS = 2;

const RING_PARTS = [
  { season: 0, tone: 'ring-flood', from: 0, days: SEASON_DAYS },
  { season: 1, tone: 'ring-growing', from: SEASON_DAYS, days: SEASON_DAYS },
  { season: 2, tone: 'ring-harvest', from: 2 * SEASON_DAYS, days: SEASON_DAYS },
  { season: 3, tone: 'ring-extra', from: 3 * SEASON_DAYS, days: YEAR_DAYS - 3 * SEASON_DAYS },
] as const;

/** The year as a ring, read clockwise from the top: three seasons, the five days, and a marker for today. */
function YearRing({ date }: { date: DateView }) {
  const angle = (date.dayOfYear / YEAR_DAYS) * 360;
  return (
    <svg
      class="p-ring"
      width="128"
      height="128"
      viewBox="-64 -64 128 128"
      role="img"
      aria-label={t('panel.calendar.ring', { day: date.dayOfYear + 1 })}
    >
      <g transform="rotate(-90)">
        {RING_PARTS.map((part) => {
          const shown = Math.max(3, part.days - RING_GAP_DAYS);
          return (
            <circle
              key={part.tone}
              class={part.tone}
              r={RING_RADIUS}
              fill="none"
              stroke-width="12"
              stroke-dasharray={`${(shown / YEAR_DAYS) * RING_ROUND} ${RING_ROUND}`}
              stroke-dashoffset={-(part.from / YEAR_DAYS) * RING_ROUND}
            />
          );
        })}
        {/* The weeks the river stands above its banks, as a thin line inside the ring. */}
        <circle
          class="p-ring-water"
          r={WATER_RADIUS}
          fill="none"
          stroke-width="3"
          stroke-dasharray={`${((K.fallEnd - K.riseStart) / YEAR_DAYS) * WATER_ROUND} ${WATER_ROUND}`}
          stroke-dashoffset={-(K.riseStart / YEAR_DAYS) * WATER_ROUND}
        />
      </g>
      <g transform={`rotate(${angle})`}>
        <path class="ring-marker" d="M0 -41 L7 -63 L-7 -63 Z" />
      </g>
      <text class="p-ring-word" y="-7" text-anchor="middle">
        {t('panel.calendar.yearWord')}
      </text>
      <text class="p-ring-number" y="17" text-anchor="middle">
        {date.year}
      </text>
    </svg>
  );
}

/** What the colours of the ring stand for, with the present season marked in words as well as in weight. */
function RingKey({ season }: { season: number }) {
  return (
    <ul class="p-ring-key">
      {RING_PARTS.map((part) => (
        <li key={part.tone} class={part.season === season ? 'p-key-row p-key-now' : 'p-key-row'}>
          <span class={`p-swatch p-swatch-${part.tone}`} aria-hidden="true" />
          <span>
            {t(`season.${part.season}`)}
            {part.season === season ? <span class="p-now"> {t('panel.calendar.now')}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- the river gauge

const GAUGE_MAX = FLOOD_LENS_MAX;
const GAUGE_TICKS = [0, 4, 8, 12, 16, 20];

const along = (cubits: number): string => `${Math.min(1, Math.max(0, cubits / GAUGE_MAX)) * 100}%`;

/** The river's level today as a bar on a scale of cubits, with the range of the forecast hatched over it. */
function Gauge({ flood }: { flood: FloodView }) {
  const range = flood.forecast;
  return (
    <div class="p-gauge" role="img" aria-label={t('panel.calendar.gauge', { n: oneDecimal(flood.level) })}>
      <div class="p-gauge-bar">
        <div class="p-gauge-fill" style={{ width: along(flood.level) }} />
        {range ? (
          <div class="p-gauge-range" style={{ left: along(range.lo), width: along(range.hi - range.lo) }} />
        ) : null}
        {GAUGE_TICKS.slice(1).map((c) => (
          <div key={c} class="p-gauge-tick" style={{ left: along(c) }} />
        ))}
      </div>
      <div class="p-gauge-scale" aria-hidden="true">
        {GAUGE_TICKS.map((c) => (
          <span key={c} style={{ left: along(c) }}>
            {c}
          </span>
        ))}
      </div>
      <div class="p-gauge-key" aria-hidden="true">
        <span class="p-key-row">
          <span class="p-swatch p-swatch-river" />
          {t('panel.calendar.gaugeToday')}
        </span>
        {range ? (
          <span class="p-key-row">
            <span class="p-swatch p-swatch-range" />
            {t('panel.calendar.gaugeForecast')}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function phaseLine(flood: FloodView): string {
  if (flood.phase !== 'low') return t(`panel.calendar.phase.${flood.phase}`);
  return flood.daysToFlood === 1
    ? t('panel.calendar.phase.lowOne')
    : t('panel.calendar.phase.low', { n: flood.daysToFlood });
}

function forecastLine(flood: FloodView): string {
  if (flood.forecast) return t('line.forecast', flood.forecast);
  return flood.hasNilometer ? t('line.forecastNone') : t('panel.calendar.noNilometer');
}

function River({ flood }: { flood: FloodView }) {
  const range = flood.forecast;
  return (
    <Section title={t('panel.calendar.river')}>
      <Facts>
        <Fact label={t('panel.calendar.level')} value={t('panel.cubits', { n: oneDecimal(flood.level) })} />
        {flood.peak !== null ? (
          <Fact
            label={t('panel.calendar.peak')}
            value={t('panel.cubits', { n: oneDecimal(flood.peak) })}
            tone={floodTone(flood.peak)}
          />
        ) : (
          <Fact
            label={t('panel.calendar.forecast')}
            value={range ? t('panel.calendar.range', range) : t('panel.calendar.unknown')}
          />
        )}
      </Facts>
      <Gauge flood={flood} />
      <p class="p-text">{phaseLine(flood)}</p>
      {flood.peak !== null ? <p class="p-text">{t(floodBandKey(flood.peak))}.</p> : null}
      <p class="p-text">{forecastLine(flood)}</p>
    </Section>
  );
}

// ---------------------------------------------------------------- the record

function PastFloods({ floods, thisYear }: { floods: PastFlood[]; thisYear: number }) {
  return (
    <Section title={t('panel.calendar.floods')}>
      {floods.length === 0 ? <Note>{t('panel.calendar.noFloods')}</Note> : null}
      <ul class="p-floods">
        {floods.map((flood) => {
          const tone = floodTone(flood.peak);
          return (
            <li key={flood.year} class={`p-flood tone-${tone}`} data-flood-year={flood.year}>
              <Glyph id={tone === 'good' ? 'tick' : 'alert'} size={18} />
              <span class="p-flood-year">
                {flood.year === thisYear
                  ? t('panel.calendar.thisYear', { n: flood.year })
                  : t('panel.calendar.year', { n: flood.year })}
              </span>
              <span class="p-flood-peak">{t('panel.cubits', { n: oneDecimal(flood.peak) })}</span>
              <span class="p-flood-name">{t(floodBandKey(flood.peak))}</span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function LastReport({ report, show }: { report: FloodReport | null; show(level: number): void }) {
  if (!report) {
    return (
      <Section title={t('panel.calendar.report')}>
        <Note>{t('panel.calendar.noReport')}</Note>
      </Section>
    );
  }
  const harmed = report.buildingsDamaged + report.buildingsLost + report.dikesBreached > 0;
  const level = Math.min(FLOOD_LENS_MAX, Math.max(FLOOD_LENS_MIN, Math.round(report.peak)));
  return (
    <Section title={t('panel.calendar.report')}>
      <p class="p-text">
        {t('panel.calendar.reportLine', { year: report.year, peak: oneDecimal(report.peak) })}
      </p>
      <p class="p-text">
        {t('panel.calendar.fields', { watered: report.fieldsWatered, dry: report.fieldsDry })}
      </p>
      {harmed ? (
        <Told tone="bad">
          {t('panel.calendar.damage', {
            damaged: report.buildingsDamaged,
            lost: report.buildingsLost,
            breached: report.dikesBreached,
          })}
        </Told>
      ) : (
        <p class="p-text">{t('panel.calendar.noDamage')}</p>
      )}
      <button type="button" class="btn p-wide" data-act="see-flood" onClick={() => show(level)}>
        <Glyph id="map" size={20} />
        <span>{t('panel.calendar.see')}</span>
      </button>
    </Section>
  );
}

export function CalendarPanel({ services, close, showLens }: PanelProps) {
  const data = useView(services.session, calendarData);
  if (!data) return null;
  const { date, flood, floods } = data;
  return (
    <Sheet title={t('play.panel.calendar')} onClose={close} name="panel-calendar">
      <div class="p-year">
        <YearRing date={date} />
        <div class="p-year-words">
          <p class="p-date">
            {t('panel.calendar.date', { month: t(`month.${date.month}`), day: date.dayOfMonth })}
          </p>
          <RingKey season={date.season} />
        </div>
      </div>
      <River flood={flood} />
      <PastFloods floods={floods} thisYear={date.year} />
      <LastReport report={flood.lastReport} show={(level) => showLens({ lens: 'flood', level })} />
      <Section title={t('panel.calendar.about')}>
        <Note>{t('note.floodNames')}</Note>
        <Note>{t('note.forecast')}</Note>
      </Section>
    </Sheet>
  );
}
