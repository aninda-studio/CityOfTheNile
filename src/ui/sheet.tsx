// SPDX-License-Identifier: GPL-3.0-or-later
//
// The sheet every panel, card and menu is shown on. It rises from the bottom when the phone is held
// upright and stands at the right when it is on its side; it has a title, a close button and a body
// that scrolls, and the back button closes it. The look is in theme.css (`.sheet`).
import type { ComponentChildren } from 'preact';
import { getNative } from '../app/native';
import { t } from './game/text';
import { useBack, useServices } from './hooks';
import { Glyph } from './icons';

export interface SheetProps {
  title: string;
  /** Called by the close button, the back button and, on a modal sheet, a tap beside it. */
  onClose(): void;
  /** Dims what lies behind and keeps taps from it: for menus and for anything that must be answered. */
  modal?: boolean;
  /** Cannot be closed: no close button, and the back button does nothing. For a decision that must be made. */
  locked?: boolean;
  /** Leaves the bottom bar in view under the sheet when the phone is upright (the build sheet). */
  raised?: boolean;
  /** As low as its contents allow: for small menus that should hide little of the map. */
  compact?: boolean;
  /** A line under the title. */
  subtitle?: string;
  /** A row of buttons kept in view under the scrolling body. Cancel goes on the left, confirm on the right. */
  footer?: ComponentChildren;
  /** A name for tests and for the tutorial's pointer (`data-sheet`). */
  name?: string;
  children?: ComponentChildren;
}

export function Sheet(props: SheetProps) {
  const { title, onClose, modal, locked, raised, compact, subtitle, footer, name, children } = props;
  const services = useServices();
  useBack(
    services?.native ?? getNative(),
    () => {
      if (!locked) onClose();
      // A locked sheet still uses the press: nothing behind it may be reached.
      return true;
    },
    'sheet',
  );
  const classes = ['sheet', raised ? 'sheet-raised' : '', compact ? 'sheet-compact' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <>
      {modal ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: a tap beside the sheet is a short cut for touch; the close button and the back button do the same for everyone else.
        <div class="sheet-scrim" role="presentation" onClick={locked ? undefined : onClose} />
      ) : null}
      <section class={classes} role="dialog" aria-label={title} data-sheet={name}>
        <div class="sheet-handle" aria-hidden="true" />
        <header class="sheet-head">
          <div class="sheet-titles">
            <h2 class="sheet-title">{title}</h2>
            {subtitle ? <p class="sheet-subtitle">{subtitle}</p> : null}
          </div>
          {locked ? null : (
            <button type="button" class="icon-btn sheet-close" onClick={onClose} aria-label={t('play.close')}>
              <Glyph id="close" />
            </button>
          )}
        </header>
        <div class="sheet-body">{children}</div>
        {footer ? <footer class="sheet-foot">{footer}</footer> : null}
      </section>
    </>
  );
}
