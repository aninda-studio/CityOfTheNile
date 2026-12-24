// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the pause menu: resume, save, load the last save, settings, the history card and
// leaving the mission. The finished menu, with the three named save places, replaces this file.
import { useState } from 'preact/hooks';
import { t } from '../game/text';
import { Sheet } from '../sheet';
import type { PauseMenuProps } from './index';

export function PauseMenu({ services, close, go, openPanel, leave }: PauseMenuProps) {
  const [said, setSaid] = useState<string | null>(null);
  const { session } = services;

  function save(): void {
    setSaid(t(session.save('slot1') ? 'play.standin.saved' : 'play.standin.notSaved'));
  }

  function load(): void {
    if (session.load('slot1') || session.load('auto')) close();
  }

  return (
    <Sheet title={t('play.standin.paused')} onClose={close} modal name="pause">
      {said ? <p class="line">{said}</p> : null}
      <div class="rows">
        <button type="button" class="btn primary" data-act="resume" onClick={close}>
          {t('play.standin.resume')}
        </button>
        <button type="button" class="btn" data-act="save" onClick={save}>
          {t('play.standin.save')}
        </button>
        <button type="button" class="btn" data-act="load" onClick={load}>
          {t('play.standin.load')}
        </button>
        <button type="button" class="btn" data-act="settings" onClick={() => go('settings')}>
          {t('play.standin.settings')}
        </button>
        <button type="button" class="btn" data-act="history" onClick={() => openPanel('history')}>
          {t('play.panel.history')}
        </button>
        <button type="button" class="btn" data-act="leave" onClick={leave}>
          {t('play.standin.leave')}
        </button>
      </div>
    </Sheet>
  );
}
