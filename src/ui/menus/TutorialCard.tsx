// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the tutorial card: the step's sentence and, where the player must tap to go on, a
// Next button. The finished card, which can ring a control, replaces this file.
import { hasText, t } from '../game/text';
import type { TutorialCardProps } from './index';

export function TutorialCard({ services, view }: TutorialCardProps) {
  // Missions name a step by the root of its text key; a root with no text of its own has a `.text` under it.
  const key = hasText(view.id) ? view.id : `${view.id}.text`;
  return (
    <aside class="tutorial-card" data-point-at={view.point ?? undefined}>
      <p class="caption">{t('play.standin.step', { n: view.step + 1, of: view.steps })}</p>
      <p class="line">{t(key)}</p>
      {view.tap ? (
        <button
          type="button"
          class="btn primary"
          data-act="tutorial-next"
          onClick={() => services.session.command({ t: 'tutorialNext' })}
        >
          {t('play.standin.next')}
        </button>
      ) : null}
    </aside>
  );
}
