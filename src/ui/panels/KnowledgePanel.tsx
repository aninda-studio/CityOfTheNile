// SPDX-License-Identifier: GPL-3.0-or-later
//
// The knowledge panel: the points in hand and how fast they come, what the scribes can run against
// what is asked of them, and the discoveries of this mission, each with its cost, what it does and a
// button to learn it. A discovery that cannot be learnt yet says what is missing.
import { type DiscoveryId, type KnowledgeView, knowledgeView } from '../../core';
import { t } from '../game/text';
import { HistoryNote } from '../history';
import { type Services, useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { days, Fact, Facts, Meter, Note, oneDecimal, Refusal, Section, send, Told, whole } from './parts';

type Item = KnowledgeView['items'][number];

/** Points a day are small numbers: two places while under one a day, so that a slow trickle does not read as none. */
function perDay(n: number): string {
  return n < 1 ? String(Math.round(n * 100) / 100) : oneDecimal(n);
}

/** Why a discovery cannot be learnt now: what must be learnt first, or how many points are missing. */
function whyNot(item: Item, view: KnowledgeView): string {
  const known = new Set<DiscoveryId>(view.items.filter((other) => other.known).map((other) => other.id));
  const first = item.needs.find((need) => !known.has(need));
  if (first) return t('panel.knowledge.needFirst', { name: t(`disc.${first}`) });
  if (!item.offered) return t('panel.knowledge.notOffered');
  const missing = Math.max(1, Math.ceil(item.cost - view.points));
  if (view.perDay <= 0) return t('panel.knowledge.needPoints', { n: missing });
  return t('panel.knowledge.needPointsDays', { n: missing, days: days(Math.ceil(missing / view.perDay)) });
}

function Discovery({ services, item, view }: { services: Services; item: Item; view: KnowledgeView }) {
  const name = t(`disc.${item.id}`);
  return (
    <li class={item.known ? 'p-card p-card-done' : 'p-card'} data-discovery={item.id}>
      <div class="p-card-head">
        <span class="p-card-name">{name}</span>
        {item.known ? (
          <span class="p-known">
            <Glyph id="tick" size={18} />
            {t('panel.knowledge.isKnown')}
          </span>
        ) : (
          <span class="p-card-cost">{t('panel.knowledge.cost', { n: item.cost })}</span>
        )}
      </div>
      <p class="p-card-text">{t(`disc.${item.id}.d`)}</p>
      {item.known ? null : (
        <div class="p-card-act">
          <button
            type="button"
            class="btn primary"
            data-act="learn"
            disabled={!item.ready}
            onClick={() => send(services, { t: 'research', d: item.id })}
            aria-label={t('panel.knowledge.learnName', { name })}
          >
            {t('panel.knowledge.learn')}
          </button>
          {item.ready ? null : <Refusal>{whyNot(item, view)}</Refusal>}
        </div>
      )}
      <HistoryNote keys={[`disc.${item.id}.h`]} about={name} />
    </li>
  );
}

function Records({ admin }: { admin: KnowledgeView['admin'] }) {
  const load = Math.round(admin.load);
  const capacity = Math.round(admin.capacity);
  const over = load > capacity;
  return (
    <Section title={t('panel.knowledge.records')} note={t('panel.knowledge.recordsNote')}>
      <Facts>
        <Fact label={t('panel.knowledge.load')} value={load} tone={over ? 'bad' : undefined} />
        <Fact label={t('panel.knowledge.capacity')} value={capacity} />
      </Facts>
      <Meter
        share={capacity > 0 ? load / capacity : 1}
        name={t('panel.knowledge.meter', { load, capacity })}
        tone={over ? 'bad' : undefined}
      />
      <Told tone={over ? 'bad' : 'good'}>{t(over ? 'panel.knowledge.over' : 'panel.knowledge.fine')}</Told>
    </Section>
  );
}

function Discoveries({ services, view }: { services: Services; view: KnowledgeView }) {
  const open = view.items.filter((item) => !item.known);
  const known = view.items.filter((item) => item.known);
  return (
    <>
      <Section title={t('panel.knowledge.toLearn')}>
        {open.length === 0 ? (
          <Note>{t(known.length > 0 ? 'panel.knowledge.allKnown' : 'panel.knowledge.none')}</Note>
        ) : (
          <ul class="p-cards">
            {open.map((item) => (
              <Discovery key={item.id} services={services} item={item} view={view} />
            ))}
          </ul>
        )}
      </Section>
      {known.length > 0 ? (
        <Section title={t('panel.knowledge.known')}>
          <ul class="p-cards">
            {known.map((item) => (
              <Discovery key={item.id} services={services} item={item} view={view} />
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
}

export function KnowledgePanel({ services, close }: PanelProps) {
  const view = useView(services.session, knowledgeView);
  if (!view) return null;
  return (
    <Sheet title={t('play.panel.knowledge')} onClose={close} name="panel-knowledge">
      <Facts>
        <Fact label={t('panel.knowledge.points')} value={<span data-points>{whole(view.points)}</span>} />
        <Fact label={t('panel.knowledge.perDay')} value={perDay(view.perDay)} />
      </Facts>
      <Note>{t('panel.knowledge.how')}</Note>
      <Discoveries services={services} view={view} />
      <Records admin={view.admin} />
    </Sheet>
  );
}
