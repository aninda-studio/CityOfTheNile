// SPDX-License-Identifier: GPL-3.0-or-later
//
// The stores panel: how many days the food in store would last, and then the three kinds of store
// (food, goods, heavy materials), each with how much room is used and free and every good it holds
// with its amount and how that is changing by the month. A tap on a good's name unfolds its
// history note.
import { useEffect, useRef, useState } from 'preact/hooks';
import { type GoodId, type StockView, type StoreClass, stockView } from '../../core';
import { hasText, t } from '../game/text';
import { useView } from '../hooks';
import { Glyph, type GlyphId } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { GoodLabel, Meter, Note, Refusal, Section, Told, whole } from './parts';

const CLASSES: readonly StoreClass[] = ['food', 'goods', 'bulk'];

/** The core's way of saying "more than anyone needs to count". */
const PLENTY_DAYS = 999;
/** Under these the food chip turns amber and red (interface design, top strip). */
const LOW_DAYS = 60;
const VERY_LOW_DAYS = 20;
const SAFE_DAYS = 120;

/** A change of less than this in a month is shown as steady. */
const STEADY = 0.5;

type Row = StockView['rows'][number];

function foodTone(days: number): 'good' | 'plain' | 'warn' | 'bad' {
  if (days < VERY_LOW_DAYS) return 'bad';
  if (days < LOW_DAYS) return 'warn';
  return days >= SAFE_DAYS ? 'good' : 'plain';
}

const FOOD_WORDS = { good: 'good', plain: 'fair', warn: 'low', bad: 'bad' } as const;

function FoodDays({ days }: { days: number }) {
  const tone = foodTone(days);
  return (
    <div class="p-headline" data-food-days={Math.floor(days)}>
      <span class="p-headline-label">{t('panel.stores.foodDays')}</span>
      <span class={`p-headline-value p-${tone}`}>
        {days >= PLENTY_DAYS ? t('panel.stores.plenty') : whole(days)}
      </span>
      <Told tone={tone}>{t(`panel.stores.food.${FOOD_WORDS[tone]}`)}</Told>
    </div>
  );
}

/** How an amount is changing: an arrow and the words, so that the direction is not told by a sign alone. */
function Trend({ perMonth }: { perMonth: number }) {
  const n = Math.round(Math.abs(perMonth));
  const way: 'up' | 'down' | 'steady' = Math.abs(perMonth) < STEADY ? 'steady' : perMonth > 0 ? 'up' : 'down';
  const glyph: GlyphId = way;
  return (
    <span class={`p-trend p-trend-${way}`}>
      <Glyph id={glyph} size={16} />
      {t(`panel.trend.${way}`, { n })}
    </span>
  );
}

/** A good is listed when there is some of it or when its amount is on the move. Grain is always listed. */
function listed(row: Row): boolean {
  return row.n >= 1 || Math.abs(row.perMonth) >= STEADY || row.good === 'grain';
}

function Room({ cls, view }: { cls: StoreClass; view: StockView }) {
  const capacity = Math.floor(view.capacity[cls]);
  const used = Math.min(capacity, Math.round(view.used[cls]));
  if (capacity <= 0) return <Refusal>{t(`panel.stores.noRoom.${cls}`)}</Refusal>;
  const share = used / capacity;
  const full = share >= 0.995;
  return (
    <div class="p-room">
      <Meter
        share={share}
        name={t('panel.stores.meter', {
          name: t(`panel.stores.class.${cls}`),
          n: Math.round(share * 100),
        })}
        tone={full ? 'bad' : share >= 0.9 ? 'warn' : undefined}
      />
      <p class={full ? 'p-room-words p-bad' : 'p-room-words'} data-room={cls}>
        {t(full ? 'panel.stores.full' : 'panel.stores.room', { used, capacity, free: capacity - used })}
      </p>
    </div>
  );
}

/**
 * A good's history note, in a line of its own under the good. It is drawn only once it has been asked
 * for, and a note asked for at the foot of the sheet would open out of sight: it is brought into view.
 */
function GoodNote({ noteKey }: { noteKey: string }) {
  const row = useRef<HTMLTableRowElement>(null);
  useEffect(() => row.current?.scrollIntoView?.({ block: 'nearest' }), []);
  return (
    <tr ref={row} class="p-stock-note" data-history-note={noteKey}>
      <td colSpan={3}>
        <p class="history-note-text">{t(noteKey)}</p>
      </td>
    </tr>
  );
}

/**
 * One good of the table. A good that has a history note carries a mark beside its name, and a tap
 * on the name unfolds the note in a line of its own beneath; the numbers stay where they are.
 */
function GoodRow({ row, open, toggle }: { row: Row; open: boolean; toggle(): void }) {
  const noteKey = `good.${row.good}.h`;
  const hasNote = hasText(noteKey);
  return (
    <>
      <tr data-good={row.good}>
        <th scope="row">
          {hasNote ? (
            <button
              type="button"
              class="p-good-btn"
              data-act="good-history"
              aria-expanded={open}
              aria-label={t('play.history.of', { name: `good.${row.good}` })}
              onClick={toggle}
            >
              <GoodLabel good={row.good} />
              <Glyph id="note" size={16} class="p-good-mark" />
            </button>
          ) : (
            <GoodLabel good={row.good} />
          )}
        </th>
        <td class="p-stock-n">{whole(row.n)}</td>
        <td>
          <Trend perMonth={row.perMonth} />
        </td>
      </tr>
      {open && hasNote ? <GoodNote noteKey={noteKey} /> : null}
    </>
  );
}

function StoreClassBlock({ cls, view }: { cls: StoreClass; view: StockView }) {
  const rows = view.rows.filter((row) => row.store === cls && listed(row));
  // One note at a time: a second tap on the same good folds it away again.
  const [noteOf, setNoteOf] = useState<GoodId | null>(null);
  return (
    <Section title={t(`panel.stores.class.${cls}`)}>
      <Room cls={cls} view={view} />
      {rows.length === 0 ? (
        <Note>{t('panel.stores.empty')}</Note>
      ) : (
        <table class="p-stock" data-store={cls}>
          <thead>
            <tr>
              <th scope="col">
                <span class="visually-hidden">{t(`panel.stores.class.${cls}`)}</span>
              </th>
              <th scope="col">{t('panel.stores.inStore')}</th>
              <th scope="col">{t('panel.stores.change')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <GoodRow
                key={row.good}
                row={row}
                open={noteOf === row.good}
                toggle={() => setNoteOf(noteOf === row.good ? null : row.good)}
              />
            ))}
          </tbody>
        </table>
      )}
    </Section>
  );
}

export function StoresPanel({ services, close }: PanelProps) {
  const view = useView(services.session, stockView);
  if (!view) return null;
  return (
    <Sheet title={t('play.panel.stores')} onClose={close} name="panel-stores">
      <FoodDays days={view.foodDays} />
      {CLASSES.map((cls) => (
        <StoreClassBlock key={cls} cls={cls} view={view} />
      ))}
      <Note>{t('ui.stores.history')}</Note>
    </Sheet>
  );
}
