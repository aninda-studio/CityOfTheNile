// SPDX-License-Identifier: GPL-3.0-or-later
//
// The trade panel: the credit with the traders, the standing orders in words, each trader with what
// they sell and buy and when they next call, with steppers that set the orders, and the expeditions
// with what each needs and brings home. Without a dock or an expedition office it says so plainly
// and still shows what there would be to trade. Value is always reckoned in measures of grain.
import {
  type GameState,
  type GoodId,
  type SimContext,
  type StockView,
  stockView,
  type TradeView,
  tradeView,
} from '../../core';
import { t } from '../game/text';
import { type Services, useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import {
  days,
  Fact,
  Facts,
  GoodLabel,
  goodName,
  listOf,
  measures,
  Note,
  Refusal,
  Section,
  Stepper,
  send,
  Told,
  whole,
} from './parts';

type Partner = TradeView['partners'][number];
type Order = TradeView['orders'][number];
type Expedition = TradeView['expeditions'][number];
type Mode = Order['mode'];

/** How much one press of a stepper adds or takes. */
const STEP = 10;

interface TradeData {
  trade: TradeView;
  /** What is in store, for the level a new selling order starts from. */
  stock: StockView;
}

function tradeData(s: GameState, ctx: SimContext): TradeData {
  return { trade: tradeView(s, ctx), stock: stockView(s, ctx) };
}

function findOrder(trade: TradeView, partner: string, good: GoodId, mode: Mode): Order | undefined {
  return trade.orders.find((o) => o.partner === partner && o.good === good && o.mode === mode);
}

// ---------------------------------------------------------------- standing orders, in words

function orderLine(order: Order): string {
  return t(`panel.trade.order.${order.mode}`, {
    partner: t(`partner.${order.partner}`),
    good: goodName(order.good),
    amount: order.amount,
    done: whole(order.done),
  });
}

function Orders({ trade }: { trade: TradeView }) {
  return (
    <Section title={t('panel.trade.orders')}>
      {trade.orders.length === 0 ? (
        <Note>{t('panel.trade.noOrders')}</Note>
      ) : (
        <ul class="p-orders">
          {trade.orders.map((order) => (
            <li
              key={`${order.partner}:${order.good}`}
              data-order={`${order.partner}:${order.good}:${order.mode}`}
            >
              {orderLine(order)}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------- the traders

interface WareProps {
  services: Services;
  data: TradeData;
  partner: Partner;
  good: GoodId;
  price: number;
  /** False without a dock or while the trader does not call: the ware is listed, but no order can be set. */
  canOrder: boolean;
}

/** Something the trader sells: the price, and how much to buy in a year at most. Nothing means no order. */
function Bought({ services, data, partner, good, price, canOrder }: WareProps) {
  const amount = findOrder(data.trade, partner.id, good, 'import')?.amount ?? 0;
  const names = { good: goodName(good), partner: t(`partner.${partner.id}`) };
  function set(next: number): void {
    const to = Math.max(0, next);
    send(services, { t: 'order', partner: partner.id, good, mode: to > 0 ? 'import' : 'none', amount: to });
  }
  return (
    <li class="p-ware" data-ware={`${partner.id}:${good}:import`}>
      <div class="p-ware-what">
        <GoodLabel good={good} />
        <span class="p-ware-price">{t('panel.trade.costs', { worth: measures(price) })}</span>
      </div>
      {canOrder ? (
        <Stepper
          label={t('panel.trade.buyYear')}
          value={amount}
          lower={() => set(amount - STEP)}
          raise={() => set(amount + STEP)}
          canLower={amount > 0}
          canRaise
          lowerName={t('panel.trade.buyLess', names)}
          raiseName={t('panel.trade.buyMore', names)}
        />
      ) : null}
    </li>
  );
}

/**
 * Something the trader buys: the price, a switch that starts or stops selling, and the amount to
 * keep back. A new order keeps back all there is now, so that pressing Sell never empties a store
 * by surprise: the player lowers the level to let goods go.
 */
function Sold({ services, data, partner, good, price, canOrder }: WareProps) {
  const order = findOrder(data.trade, partner.id, good, 'export');
  const inStore = data.stock.rows.find((row) => row.good === good)?.n ?? 0;
  const names = { good: goodName(good), partner: t(`partner.${partner.id}`) };
  function set(mode: 'export' | 'none', amount: number): void {
    send(services, { t: 'order', partner: partner.id, good, mode, amount: Math.max(0, amount) });
  }
  const keep = order?.amount ?? 0;
  return (
    <li class="p-ware" data-ware={`${partner.id}:${good}:export`}>
      <div class="p-ware-row">
        <div class="p-ware-what">
          <GoodLabel good={good} />
          <span class="p-ware-price">{t('panel.trade.pays', { worth: measures(price) })}</span>
        </div>
        {canOrder ? (
          <button
            type="button"
            class={order ? 'choice p-pick on' : 'choice p-pick'}
            data-act="sell"
            aria-pressed={order !== undefined}
            aria-label={t('panel.trade.sellName', names)}
            onClick={() => (order ? set('none', 0) : set('export', Math.floor(inStore / STEP) * STEP))}
          >
            {order ? <Glyph id="tick" size={18} /> : null}
            <span>{t(order ? 'panel.trade.sellOn' : 'panel.trade.sell')}</span>
          </button>
        ) : null}
      </div>
      {canOrder && order ? (
        <Stepper
          label={t('panel.trade.keep')}
          value={keep}
          lower={() => set('export', keep - STEP)}
          raise={() => set('export', keep + STEP)}
          canLower={keep > 0}
          canRaise
          lowerName={t('panel.trade.keepLess', names)}
          raiseName={t('panel.trade.keepMore', names)}
        />
      ) : null}
    </li>
  );
}

/** Why a partner does not call, in a sentence that says what would bring it. */
function closedLine(partner: Partner): string {
  if (partner.closed === 'needsDiscovery' && partner.needs) {
    return t('ui.trade.closed.needsDiscovery', { name: `disc.${partner.needs}` });
  }
  return t(partner.closed ? `ui.trade.closed.${partner.closed}` : 'panel.trade.closed');
}

function visitLine(partner: Partner): string {
  return partner.nextVisit <= 1
    ? t('panel.trade.nextVisitOne')
    : t('panel.trade.nextVisit', { n: partner.nextVisit });
}

function PartnerCard({ services, data, partner }: { services: Services; data: TradeData; partner: Partner }) {
  const hasDock = data.trade.hasDock;
  const canOrder = hasDock && partner.open;
  return (
    <li class="p-card" data-partner={partner.id} data-closed={partner.closed ?? undefined}>
      <div class="p-card-head">
        <span class="p-card-name">{t(`partner.${partner.id}`)}</span>
        {partner.open ? <span class="p-card-cost">{visitLine(partner)}</span> : null}
      </div>
      {/* Without a dock the panel says so once, above; with one, each partner says what keeps it away. */}
      {hasDock && !partner.open ? <Refusal>{closedLine(partner)}</Refusal> : null}
      {partner.sells.length > 0 ? (
        <>
          <h4 class="p-sub">{t('panel.trade.sells')}</h4>
          <ul class="p-wares">
            {partner.sells.map(({ good, price }) => (
              <Bought
                key={good}
                services={services}
                data={data}
                partner={partner}
                good={good}
                price={price}
                canOrder={canOrder}
              />
            ))}
          </ul>
        </>
      ) : null}
      {partner.buys.length > 0 ? (
        <>
          <h4 class="p-sub">{t('panel.trade.buys')}</h4>
          <ul class="p-wares">
            {partner.buys.map(({ good, price }) => (
              <Sold
                key={good}
                services={services}
                data={data}
                partner={partner}
                good={good}
                price={price}
                canOrder={canOrder}
              />
            ))}
          </ul>
        </>
      ) : null}
    </li>
  );
}

// ---------------------------------------------------------------- expeditions

function needsLine(e: Expedition): string {
  return listOf([
    t('panel.trade.exp.workers', { n: e.workers }),
    t('panel.trade.exp.rations', { n: e.rations }),
    ...e.cost.map(({ good, n }) => t('panel.amount', { n, good: goodName(good) })),
  ]);
}

function bringsLine(e: Expedition): string {
  return listOf(e.returns.map(({ good, n }) => t('panel.amount', { n, good: goodName(good) })));
}

/** Why an expedition cannot leave. The core says which of its two meanings "busy" has. */
function expeditionRefusal(e: Expedition): string {
  if (e.busyWith === 'noHands') return t('panel.trade.exp.noHands', { n: e.workers });
  return t(`why.${e.why}`);
}

function ExpeditionCard({
  services,
  e,
  hasOffice,
}: {
  services: Services;
  e: Expedition;
  hasOffice: boolean;
}) {
  const name = t(`exp.${e.id}`);
  const away = e.daysLeft >= 0;
  return (
    <li class="p-card" data-expedition={e.id}>
      <div class="p-card-head">
        <span class="p-card-name">{name}</span>
        <span class="p-card-cost">{t('panel.trade.exp.away', { n: e.days })}</span>
      </div>
      <dl class="p-pairs">
        <dt>{t('panel.trade.exp.needs')}</dt>
        <dd>{needsLine(e)}</dd>
        <dt>{t('panel.trade.exp.brings')}</dt>
        <dd>{bringsLine(e)}</dd>
      </dl>
      {away ? <Told tone="good">{t('panel.trade.exp.underWay', { days: days(e.daysLeft) })}</Told> : null}
      {hasOffice && !away ? (
        <div class="p-card-act">
          <button
            type="button"
            class="btn primary"
            data-act="send"
            disabled={!e.open}
            onClick={() => send(services, { t: 'expedition', dest: e.id })}
            aria-label={t('panel.trade.exp.sendName', { name })}
          >
            {t('panel.trade.exp.send')}
          </button>
          {e.open ? null : <Refusal>{expeditionRefusal(e)}</Refusal>}
        </div>
      ) : null}
    </li>
  );
}

function Expeditions({ services, trade }: { services: Services; trade: TradeView }) {
  if (trade.expeditions.length === 0) {
    return (
      <Section title={t('panel.trade.expeditions')}>
        <Note>{t('panel.trade.noExpeditions')}</Note>
      </Section>
    );
  }
  return (
    <Section title={t('panel.trade.expeditions')} note={t('panel.trade.expeditions.d')}>
      {trade.hasOffice ? null : <Told tone="warn">{t('panel.trade.noOffice')}</Told>}
      <ul class="p-cards">
        {trade.expeditions.map((e) => (
          <ExpeditionCard key={e.id} services={services} e={e} hasOffice={trade.hasOffice} />
        ))}
      </ul>
      <Note>{t('panel.trade.exp.risk')}</Note>
    </Section>
  );
}

export function TradePanel({ services, close }: PanelProps) {
  const data = useView(services.session, tradeData);
  if (!data) return null;
  const { trade } = data;
  return (
    <Sheet title={t('play.panel.trade')} onClose={close} name="panel-trade">
      <Facts>
        <div class="p-span">
          <Fact label={t('panel.trade.credit')} value={<span data-credit>{trade.deben}</span>} />
        </div>
      </Facts>
      <Note>{t('panel.trade.how')}</Note>
      {trade.hasDock ? <Orders trade={trade} /> : <Told tone="warn">{t('panel.trade.noDock')}</Told>}
      <Section title={t('panel.trade.partners')}>
        {trade.partners.length === 0 ? (
          <Note>{t('panel.trade.noPartners')}</Note>
        ) : (
          <ul class="p-cards">
            {trade.partners.map((partner) => (
              <PartnerCard key={partner.id} services={services} data={data} partner={partner} />
            ))}
          </ul>
        )}
      </Section>
      <Expeditions services={services} trade={trade} />
    </Sheet>
  );
}
