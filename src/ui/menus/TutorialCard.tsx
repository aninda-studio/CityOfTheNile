// SPDX-License-Identifier: GPL-3.0-or-later
//
// The tutorial card: the present step's title and sentence above the bottom bar and, where the step
// waits for it, a Next button. A step can name a control to point at: the card then draws a ring
// round that control. Neither the card nor the ring takes a touch meant for the map or the control.
import { useEffect } from 'preact/hooks';
import type { TutorialCardProps } from './index';
import { hasText, optional, t } from './text';
import './menus.css';

/** How often the ring looks again for its control: bars scroll, sheets open and the phone is turned. */
const LOOK_EVERY_MS = 200;
/** Room between a control and the ring round it, in CSS pixels. */
const RING_MARGIN = 4;

/**
 * Missions name a step by the root of its text keys: `<root>.title` and `<root>.text`, or the root
 * alone for a step that is one sentence.
 */
function stepText(id: string): { title: string | null; text: string } {
  return {
    title: optional(`${id}.title`),
    text: hasText(`${id}.text`) ? t(`${id}.text`) : t(id),
  };
}

/** The control a step points at, if it is on the screen and nothing lies over it. */
function findControl(point: string): DOMRect | null {
  const target = document.querySelector(`[data-point="${CSS.escape(point)}"]`);
  if (!target || getComputedStyle(target).visibility === 'hidden') return null;
  const box = target.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return top && (target === top || target.contains(top)) ? box : null;
}

/**
 * Draws a ring round the named control for as long as the step points at it. The ring is a box of
 * its own on the page, so that it can lie over any bar; it lets every touch through.
 */
function useRing(point: string | null): void {
  useEffect(() => {
    if (!point) return;
    const ring = document.createElement('div');
    ring.className = 'm-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.hidden = true;
    (document.getElementById('app') ?? document.body).appendChild(ring);

    function follow(): void {
      const box = point ? findControl(point) : null;
      ring.hidden = box === null;
      if (!box) return;
      ring.style.left = `${box.left - RING_MARGIN}px`;
      ring.style.top = `${box.top - RING_MARGIN}px`;
      ring.style.width = `${box.width + RING_MARGIN * 2}px`;
      ring.style.height = `${box.height + RING_MARGIN * 2}px`;
    }

    follow();
    const timer = window.setInterval(follow, LOOK_EVERY_MS);
    window.addEventListener('resize', follow);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', follow);
      ring.remove();
    };
  }, [point]);
}

export function TutorialCard({ services, view }: TutorialCardProps) {
  useRing(view.point);
  const { title, text } = stepText(view.id);
  return (
    <aside class="tutorial-card m-tutorial" data-point-at={view.point ?? undefined} aria-live="polite">
      <div class="m-tutorial-text">
        <p class="m-kicker">{t('ui.tutorial.step', { n: view.step + 1, of: view.steps })}</p>
        {title ? <h2 class="m-tutorial-title">{title}</h2> : null}
        <p class="m-tutorial-line">{text}</p>
      </div>
      {view.tap ? (
        <button
          type="button"
          class="btn primary m-tutorial-next"
          data-act="tutorial-next"
          onClick={() => services.session.command({ t: 'tutorialNext' })}
        >
          {t('ui.tutorial.next')}
        </button>
      ) : null}
    </aside>
  );
}
