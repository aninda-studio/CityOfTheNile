// SPDX-License-Identifier: GPL-3.0-or-later
//
// The card of a building: its name and level, what it is doing, the one thing that would help most,
// a home's needs or a great work's stage, and the buttons (pause work, demolish, a link to the panel
// that goes with it). Demolishing asks first.
import { useState } from 'preact/hooks';
import type { PanelId } from '../../app/contract';
import type { BuildingId, BuildingView, GoodId, Line, NeedView } from '../../core';
import { HistoryNote } from '../history';
import { feedback, type Services } from '../hooks';
import { ArtIcon, Glyph, type GlyphId } from '../icons';
import { Sheet } from '../sheet';
import { CostList } from './BuildSheet';
import { t } from './text';

/** The panel that goes with a building, where one helps. */
const LINK: Partial<Record<BuildingId, PanelId>> = {
  dock: 'trade',
  expeditionOffice: 'trade',
  school: 'knowledge',
  scribes: 'knowledge',
  granary: 'stores',
  storehouse: 'stores',
  market: 'stores',
  shrine: 'maat',
  temple: 'maat',
  townCentre: 'labour',
  nilometer: 'calendar',
};

const TONE_GLYPH: Record<NonNullable<Line['tone']>, GlyphId | null> = {
  good: 'tick',
  warn: 'alert',
  bad: 'alert',
  plain: null,
};

/** One line from a view, with a sign when it is good news or bad. */
export function ViewLine({ line }: { line: Line }) {
  const tone = line.tone ?? 'plain';
  const glyph = TONE_GLYPH[tone];
  return (
    <p class={`line tone-${tone}`}>
      {glyph ? <Glyph id={glyph} size={18} /> : null}
      <span>{t(line.key, line.args)}</span>
    </p>
  );
}

/** The advice: a warning when the player should act, a plain note when it only explains. */
function Advice({ line }: { line: Line }) {
  const acts = line.tone === 'warn' || line.tone === 'bad';
  return (
    <p class={`advice ${acts ? 'tone-warn' : 'tone-plain'}`}>
      <Glyph id={acts ? 'alert' : 'note'} size={20} />
      <span>{t(line.key, line.args)}</span>
    </p>
  );
}

function Goods({ label, goods }: { label: string; goods: readonly { good: GoodId; n: number }[] }) {
  if (goods.length === 0) return null;
  return (
    <span class="goods">
      <span class="caption">{label}</span>
      <CostList cost={goods} />
    </span>
  );
}

function Production({ production }: { production: NonNullable<BuildingView['production']> }) {
  const every =
    production.perDays > 1 ? t('play.card.everyDays', { n: production.perDays }) : t('play.card.everyDay');
  return (
    <div class="card-block production">
      <Goods label={t('play.card.makes')} goods={production.outputs} />
      <Goods label={t('play.card.uses')} goods={production.inputs} />
      <span class="caption">{every}</span>
    </div>
  );
}

function Needs({ title, needs }: { title: string; needs: readonly NeedView[] }) {
  if (needs.length === 0) return null;
  return (
    <div class="card-block">
      <h3 class="block-title">{title}</h3>
      <ul class="needs">
        {needs.map((need) => (
          <li key={need.id} class={`need ${need.met ? 'need-met' : 'need-unmet'}`}>
            <Glyph id={need.met ? 'tick' : 'cross'} size={18} />
            <span class="need-text">
              <span class="need-name">
                {t(`need.${need.id}`)}
                <span class="visually-hidden">
                  : {t(need.met ? 'play.card.needMet' : 'play.card.needUnmet')}
                </span>
              </span>
              {need.met ? null : <span class="need-hint">{t(`play.hint.${need.id}`)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Home({ home }: { home: NonNullable<BuildingView['home']> }) {
  return (
    <>
      <Needs title={t('play.card.needsNow')} needs={home.needs.filter((n) => !n.next)} />
      <Needs title={t('play.card.needsNext')} needs={home.needs.filter((n) => n.next)} />
      {home.upgradeCost.length > 0 ? (
        <div class="card-block">
          <span class="caption">{t('play.card.upgradeCost')}</span>
          <CostList cost={home.upgradeCost} />
        </div>
      ) : null}
    </>
  );
}

function Work({ work }: { work: NonNullable<BuildingView['work']> }) {
  const pct = Math.round(work.progress * 100);
  return (
    <div class="card-block">
      {work.materials.length > 0 ? (
        <>
          <span class="caption">{t('play.card.materials')}</span>
          <CostList
            cost={work.materials.map((m) => ({ good: m.good, n: m.need, have: Math.floor(m.have) }))}
          />
        </>
      ) : null}
      <p class="line">
        {t('play.card.workDone', { done: Math.floor(work.workDone), of: Math.ceil(work.workNeeded) })}
      </p>
      <div class="meter" aria-hidden="true">
        <div class="meter-fill" style={{ width: `${pct}%` }} />
      </div>
      <p class="caption">{t('play.card.whole', { pct })}</p>
    </div>
  );
}

function cardTitle(view: BuildingView): string {
  const name = t(`b.${view.type}`);
  if (view.built < 1) return t('play.card.site', { name });
  if (view.home) return t('play.card.homeLevel', { name, n: view.home.level });
  return name;
}

/**
 * The history notes of a kind of building: its own, and for the nilometer the note that says the
 * forecast is the game's own device (the designer's ruling of 24 December 2026).
 */
function historyKeys(type: BuildingId): string[] {
  return type === 'nilometer' ? [`b.${type}.h`, 'note.forecast'] : [`b.${type}.h`];
}

export interface BuildingCardProps {
  services: Services;
  /** The building's view, or null if it has gone (demolished, or taken back by undo). */
  view: BuildingView | null;
  openPanel(panel: PanelId): void;
  close(): void;
  /** The card has grown or shrunk (its history note was opened or folded away). */
  resized?(): void;
}

export function BuildingCard({ services, view, openPanel, close, resized }: BuildingCardProps) {
  const [asking, setAsking] = useState(false);
  if (!view) {
    return (
      <Sheet title={t('play.card.gone')} onClose={close} compact name="building">
        {null}
      </Sheet>
    );
  }
  const { session } = services;
  const link = LINK[view.type];
  const canPause = view.jobs > 0 || view.work !== null || view.built < 1;
  const hasStaffLine = view.lines.some((line) => line.key === 'line.staff');

  function demolish(): void {
    if (!view) return;
    const verdict = session.command({ t: 'demolish', id: view.id });
    feedback(services, verdict.ok ? 'demolish' : 'refuse', verdict.ok ? 'heavy' : 'reject');
    if (verdict.ok) close();
    else setAsking(false);
  }

  function togglePause(): void {
    if (!view) return;
    session.command({ t: 'pause', id: view.id, paused: !view.paused });
    feedback(services, 'tap', 'tick');
  }

  const buttons = asking ? (
    <>
      <p class="foot-question">{t('play.card.askDemolish', { name: `b.${view.type}` })}</p>
      <button type="button" class="btn" data-act="keep" onClick={() => setAsking(false)}>
        {t('play.card.keep')}
      </button>
      <button type="button" class="btn danger" data-act="demolish-sure" onClick={demolish}>
        <Glyph id="demolish" />
        <span>{t('play.card.demolish')}</span>
      </button>
    </>
  ) : (
    <>
      {view.canDemolish ? (
        <button type="button" class="btn danger-quiet" data-act="demolish" onClick={() => setAsking(true)}>
          <Glyph id="demolish" />
          <span>{t('play.card.demolish')}</span>
        </button>
      ) : null}
      {canPause ? (
        <button type="button" class="btn" data-act="pause" aria-pressed={view.paused} onClick={togglePause}>
          <Glyph id={view.paused ? 'play' : 'pause'} />
          <span>{t(view.paused ? 'play.card.resume' : 'play.card.pause')}</span>
        </button>
      ) : null}
      {link ? (
        <button type="button" class="btn" data-act="link" onClick={() => openPanel(link)}>
          <span>{t(`play.card.link.${link}`)}</span>
          <Glyph id="forward" />
        </button>
      ) : null}
    </>
  );

  return (
    <Sheet title={cardTitle(view)} onClose={close} name="building" footer={buttons}>
      <div class="card-head">
        <ArtIcon id={view.type} size={56} />
        <div class="card-lines">
          {view.lines.map((line) => (
            <ViewLine key={line.key} line={line} />
          ))}
          {view.jobs > 0 && view.built >= 1 && !hasStaffLine ? (
            <p class="line">{t('play.card.hands', { have: Math.round(view.staff), want: view.jobs })}</p>
          ) : null}
        </div>
      </div>
      {view.advice ? <Advice line={view.advice} /> : null}
      {view.production && view.built >= 1 ? <Production production={view.production} /> : null}
      {view.home ? <Home home={view.home} /> : null}
      {view.work ? <Work work={view.work} /> : null}
      {/* Last, and folded on a phone: the note must never push what it explains off the screen. */}
      <HistoryNote keys={historyKeys(view.type)} about={t(`b.${view.type}`)} resized={resized} />
    </Sheet>
  );
}
