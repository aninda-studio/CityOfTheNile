// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the decision card: the title, the text and one button for each answer with what it
// costs and gives. It works, so that a game with cards can be played; the finished card replaces this file.
import { t } from '../game/text';
import { feedback } from '../hooks';
import { Sheet } from '../sheet';
import type { DecisionCardProps } from './index';

export function DecisionCard({ services, card }: DecisionCardProps) {
  function answer(option: number): void {
    const verdict = services.session.command({ t: 'card', uid: card.uid, option });
    feedback(services, verdict.ok ? 'tap' : 'refuse', verdict.ok ? 'confirm' : 'reject');
  }
  return (
    <Sheet title={t(`card.${card.id}.title`)} onClose={() => {}} modal locked name="decision">
      <p class="line">{t(`card.${card.id}.text`)}</p>
      <div class="rows">
        {card.options.map((option, i) => (
          <button
            type="button"
            key={option.key}
            class="row-btn"
            data-option={i}
            disabled={!option.possible}
            onClick={() => answer(i)}
          >
            <span class="row-text">
              <span class="row-name">{t(option.key)}</span>
              <span class="row-for">{option.effects.map((line) => t(line.key, line.args)).join('. ')}</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
