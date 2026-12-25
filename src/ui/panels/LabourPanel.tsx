// SPDX-License-Identifier: GPL-3.0-or-later
//
// The labour panel: who works where today (wanted, given, short), how many hands are free, the order
// in which the five kinds of work are served, with buttons to move each up or down, and the call-up
// for the great works with what it costs said in words: the rations the crews eat each day and, when
// it runs all year, the ma'at it takes.
import {
  type GameState,
  type LabourCategory,
  type LabourState,
  type LabourView,
  labourView,
  type Season,
  type SimContext,
  seasonOf,
} from '../../core';
import { t } from '../game/text';
import { type Services, useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { Fact, Facts, Note, oneDecimal, Section, say, send, Told, whole } from './parts';

type CallUp = LabourState['callUp'];

const CALL_UPS: readonly CallUp[] = ['never', 'akhet', 'always'];

interface LabourData {
  labour: LabourView;
  season: Season;
}

function labourData(s: GameState, ctx: SimContext): LabourData {
  return { labour: labourView(s, ctx), season: seasonOf(s.day) };
}

/** True if the great works take their own place in the order today; otherwise they are served last. */
function calledUpToday(callUp: CallUp, season: Season): boolean {
  return callUp === 'always' || (callUp === 'akhet' && season === 0);
}

type Row = LabourView['rows'][number];

interface RowProps {
  row: Row;
  place: number;
  last: boolean;
  /** A line under the numbers, for the kinds of work that need one. */
  extra: string | null;
  move(by: -1 | 1): void;
}

/** One kind of work: its place in the order, its numbers for today, and the two buttons that move it. */
function WorkRow({ row, place, last, extra, move }: RowProps) {
  const name = t(`labour.${row.cat}`);
  const wanted = Math.round(row.demand);
  const given = Math.round(row.assigned);
  const short = Math.max(0, wanted - given);
  return (
    <li class="p-work" data-labour={row.cat} data-place={place}>
      <span class="p-work-place" role="img" aria-label={t('panel.labour.place', { n: place })}>
        {place}
      </span>
      <div class="p-work-main">
        <span class="p-work-name">{name}</span>
        <dl class="p-work-numbers">
          <div>
            <dt>{t('panel.labour.wanted')}</dt>
            <dd data-number="wanted">{wanted}</dd>
          </div>
          <div>
            <dt>{t('panel.labour.given')}</dt>
            <dd data-number="given">{given}</dd>
          </div>
          <div class={short > 0 ? 'p-bad' : ''}>
            <dt>{t('panel.labour.short')}</dt>
            <dd data-number="short">{short}</dd>
          </div>
        </dl>
        {extra ? <span class="p-work-extra">{extra}</span> : null}
      </div>
      <button
        type="button"
        class="icon-btn"
        data-act="up"
        disabled={place === 1}
        onClick={() => move(-1)}
        aria-label={t('panel.labour.up', { name })}
      >
        <Glyph id="up" />
      </button>
      <button
        type="button"
        class="icon-btn"
        data-act="down"
        disabled={last}
        onClick={() => move(1)}
        aria-label={t('panel.labour.down', { name })}
      >
        <Glyph id="down" />
      </button>
    </li>
  );
}

/** The line under a row's numbers: the fields' share of the food work, and the great works' standing today. */
function extraLine(row: Row, data: LabourData): string | null {
  const { labour, season } = data;
  if (row.cat === 'food' && labour.farmDemand > 0) {
    return t('panel.labour.fields', {
      given: Math.round(labour.farmHands),
      wanted: Math.round(labour.farmDemand),
    });
  }
  if (row.cat === 'works' && row.demand > 0 && !calledUpToday(labour.callUp, season)) {
    return t('panel.labour.worksLast');
  }
  return null;
}

function Order({ services, data }: { services: Services; data: LabourData }) {
  const rows = data.labour.rows;
  function move(from: number, by: -1 | 1): void {
    const order: LabourCategory[] = rows.map((row) => row.cat);
    const to = from + by;
    if (to < 0 || to >= order.length) return;
    [order[from], order[to]] = [order[to], order[from]];
    send(services, { t: 'priority', order });
  }
  return (
    <Section title={t('panel.labour.today')} note={t('panel.labour.rule')}>
      <ol class="p-works">
        {rows.map((row, i) => (
          <WorkRow
            key={row.cat}
            row={row}
            place={i + 1}
            last={i === rows.length - 1}
            extra={extraLine(row, data)}
            move={(by) => move(i, by)}
          />
        ))}
      </ol>
    </Section>
  );
}

/** What the crews eat, in words: the rule, and today's figure, both from the labour view. */
function Rations({ labour }: { labour: LabourView }) {
  const cost = labour.callUpCost;
  const hands = Math.round(cost.hands);
  return (
    <>
      <Note>{t('panel.labour.rations', { n: Math.round(cost.handsPerRation) })}</Note>
      <Note>
        {hands > 0
          ? t('panel.labour.rationsToday', { hands, n: oneDecimal(cost.rations) })
          : t('panel.labour.rationsNone')}
      </Note>
    </>
  );
}

function CallUpChoice({ services, labour }: { services: Services; labour: LabourView }) {
  return (
    <Section title={t('panel.labour.callUp')}>
      <div class="choices p-choices">
        {CALL_UPS.map((mode) => (
          <button
            type="button"
            key={mode}
            class={mode === labour.callUp ? 'choice p-pick on' : 'choice p-pick'}
            data-call-up={mode}
            aria-pressed={mode === labour.callUp}
            onClick={() => send(services, { t: 'callUp', mode })}
          >
            {t(`panel.labour.callUp.${mode}`)}
          </button>
        ))}
      </div>
      <p class="p-text" data-call-up-cost>
        {t(`panel.labour.callUp.${labour.callUp}.d`, { n: Math.abs(labour.callUpCost.maatAllYear) })}
      </p>
      {labour.callUp === 'never' ? null : <Note>{t('panel.labour.excused')}</Note>}
      <Rations labour={labour} />
    </Section>
  );
}

export function LabourPanel({ services, close }: PanelProps) {
  const data = useView(services.session, labourData);
  if (!data) return null;
  const { labour } = data;
  return (
    <Sheet title={t('play.panel.labour')} onClose={close} name="panel-labour">
      <Facts>
        <Fact label={t('panel.labour.workers')} value={whole(labour.workers)} />
        <Fact label={t('panel.labour.free')} value={whole(labour.free)} />
      </Facts>
      <Told tone={labour.note.tone}>{say(labour.note)}</Told>
      <Order services={services} data={data} />
      <CallUpChoice services={services} labour={labour} />
    </Sheet>
  );
}
