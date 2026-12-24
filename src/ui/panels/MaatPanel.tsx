// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ma'at panel: the value, the number it is moving towards, each of the eight parts that make up
// that number with what it adds or takes in plain words, and the festival with its cost and, when it
// cannot be held, why not.
import { K, type MaatView, maatView } from '../../core';
import { t } from '../game/text';
import { type Services, useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { days, Fact, Facts, Meter, Note, Refusal, Section, send, Told } from './parts';

type Part = MaatView['parts'][number];

type Way = 'up' | 'down' | 'none';

function wayOf(amount: number): Way {
  const n = Math.round(amount);
  return n > 0 ? 'up' : n < 0 ? 'down' : 'none';
}

/** "+8", "-3", or the words for nothing at all. A real minus sign would not be read aloud by every reader. */
function signed(amount: number): string {
  const n = Math.round(amount);
  if (n === 0) return t('panel.maat.none');
  return n > 0 ? `+${n}` : `-${Math.abs(n)}`;
}

function PartRow({ part }: { part: Part }) {
  const way = wayOf(part.amount);
  return (
    <li class={`p-part p-part-${way}`} data-maat-part={part.id}>
      {way === 'none' ? (
        // Neither a plus nor a minus: a small ring, since a dash would read as "less".
        <span class="p-part-dot" aria-hidden="true" />
      ) : (
        <Glyph id={way === 'up' ? 'plus' : 'minus'} size={18} />
      )}
      <span class="p-part-words">
        <span class="p-part-name">{t(`maat.${part.id}`)}</span>
        <span class="p-part-why">{t(`panel.maat.${part.id}.${way}`)}</span>
      </span>
      <span class="p-part-amount">{signed(part.amount)}</span>
    </li>
  );
}

function trendLine(view: MaatView): string {
  const gap = Math.round(view.target) - Math.round(view.value);
  return t(gap > 0 ? 'panel.maat.rising' : gap < 0 ? 'panel.maat.falling' : 'panel.maat.steady');
}

/** Why no festival can be held now, in a sentence that says what to do or how long to wait. */
function festivalRefusal(festival: MaatView['festival']): string {
  if (festival.why === 'tooSoon') return t('panel.maat.festival.wait', { days: days(festival.daysUntil) });
  if (festival.why === 'noGoods') return t('panel.maat.festival.noGoods');
  return t(`why.${festival.why}`);
}

function Festival({ services, view }: { services: Services; view: MaatView }) {
  const festival = view.festival;
  return (
    <Section title={t('panel.maat.festival')}>
      <p class="p-text">{t('panel.maat.festival.d', { n: K.festivalMaat, days: K.festivalFade })}</p>
      <p class="p-text" data-festival-cost={festival.costRations}>
        {t('panel.maat.festival.cost', { n: festival.costRations })}
      </p>
      <button
        type="button"
        class="btn primary p-wide"
        data-act="festival"
        disabled={!festival.possible}
        onClick={() => send(services, { t: 'festival' })}
      >
        {t('panel.maat.festival.hold')}
      </button>
      {festival.possible ? null : <Refusal>{festivalRefusal(festival)}</Refusal>}
    </Section>
  );
}

export function MaatPanel({ services, close }: PanelProps) {
  const view = useView(services.session, maatView);
  if (!view) return null;
  const value = Math.round(view.value);
  const target = Math.round(view.target);
  return (
    <Sheet title={t('play.panel.maat')} onClose={close} name="panel-maat">
      <Facts>
        <Fact label={t('panel.maat.value')} value={value} />
        <Fact label={t('panel.maat.target')} value={target} />
      </Facts>
      <Meter
        share={value / 100}
        mark={target / 100}
        name={t('panel.maat.meter', { value, target })}
        tone={value < 25 ? 'bad' : value < 40 ? 'warn' : undefined}
      />
      <p class="p-text">{trendLine(view)}</p>
      <p class="p-text">{t('panel.maat.pace', { n: Math.round(view.productivity * 100) })}</p>
      {view.strike > 0 ? <Told tone="bad">{t('panel.maat.strike', { days: days(view.strike) })}</Told> : null}
      <Section title={t('panel.maat.parts')} note={t('panel.maat.partsNote')}>
        <ul class="p-parts">
          {view.parts.map((part) => (
            <PartRow key={part.id} part={part} />
          ))}
        </ul>
      </Section>
      <Festival services={services} view={view} />
      <Section title={t('panel.maat.about')}>
        <Note>{t('note.maat')}</Note>
      </Section>
    </Sheet>
  );
}
