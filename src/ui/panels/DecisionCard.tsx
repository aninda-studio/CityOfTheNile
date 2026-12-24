// SPDX-License-Identifier: GPL-3.0-or-later
//
// The decision card: a title, a few sentences and two or three answers, each saying what it costs
// and gives. The clock waits until one is chosen, and the card cannot be put aside. An answer the
// settlement cannot pay for is dimmed, with the reason under it.
import type { CardView, Line } from '../../core';
import { t } from '../game/text';
import { Glyph, type GlyphId } from '../icons';
import { Sheet } from '../sheet';
import type { DecisionCardProps } from './index';
import { Note, Refusal, say, send } from './parts';

type Option = CardView['options'][number];

const EFFECT_GLYPH: Record<NonNullable<Line['tone']>, GlyphId> = {
  good: 'plus',
  warn: 'minus',
  bad: 'minus',
  plain: 'steady',
};

/** The core's lines for a cost; it marks one as trouble when the settlement cannot meet it. */
const GOODS_COST = 'line.card.cost';
const CREDIT_COST = 'line.card.debenCost';

/** What an answer costs and gives, one line each, costs first as the core lists them. */
function Effects({ lines }: { lines: Line[] }) {
  return (
    <ul class="p-effects">
      {lines.map((line) => (
        <li
          key={`${line.key}:${JSON.stringify(line.args ?? {})}`}
          class={`p-effect p-effect-${line.tone ?? 'plain'}`}
        >
          {(line.tone ?? 'plain') === 'plain' ? (
            // Neither a cost nor a gain: a small ring, since a dash would read as "less".
            <span class="p-part-dot" aria-hidden="true" />
          ) : (
            <Glyph id={EFFECT_GLYPH[line.tone ?? 'plain']} size={16} />
          )}
          <span>{say(line)}</span>
        </li>
      ))}
    </ul>
  );
}

/** True if the answer can be chosen although one of its costs cannot be met: the last resort. */
function takesWhatThereIs(option: Option): boolean {
  return (
    option.possible &&
    option.effects.some(
      (line) => line.tone === 'bad' && (line.key === GOODS_COST || line.key === CREDIT_COST),
    )
  );
}

/** Why an answer cannot be chosen: which of the two things it is paid from falls short. */
function whyNot(option: Option): string {
  const short = option.effects.filter((line) => line.tone === 'bad').map((line) => line.key);
  if (short.includes(GOODS_COST)) return t('panel.card.cannotStores');
  if (short.includes(CREDIT_COST)) return t('panel.card.cannotCredit');
  return t('panel.card.cannot');
}

export function DecisionCard({ services, card }: DecisionCardProps) {
  return (
    <Sheet title={t(`card.${card.id}.title`)} onClose={() => {}} modal locked name="decision">
      <p class="p-text p-card-story">{t(`card.${card.id}.text`)}</p>
      <ul class="p-options">
        {card.options.map((option, i) => (
          <li key={option.key}>
            <button
              type="button"
              class="p-option"
              data-option={i}
              disabled={!option.possible}
              onClick={() => send(services, { t: 'card', uid: card.uid, option: i })}
            >
              <span class="p-option-name">{t(option.key)}</span>
              <Effects lines={option.effects} />
            </button>
            {option.possible ? null : <Refusal>{whyNot(option)}</Refusal>}
            {takesWhatThereIs(option) ? <Note>{t('panel.card.lastResort')}</Note> : null}
          </li>
        ))}
      </ul>
      <Note>{t('panel.card.waits')}</Note>
    </Sheet>
  );
}
