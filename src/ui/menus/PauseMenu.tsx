// SPDX-License-Identifier: GPL-3.0-or-later
//
// The pause menu: a sheet over the stopped game with resume, save, load, settings, the history card
// and leaving the mission. Saving, loading, the history and the question before leaving each take
// the menu's place on the same sheet and lead back to it, so the clock stays stopped throughout.
import { useState } from 'preact/hooks';
import { hudView } from '../../core';
import { feedback, useView } from '../hooks';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import { HistorySheet } from './HistoryCard';
import type { PauseMenuProps } from './index';
import { gameDate } from './missions';
import { Sign, type SignId } from './parts';
import { SaveList } from './Saves';
import { t } from './text';
import './menus.css';

type View = 'menu' | 'save' | 'load' | 'history' | 'leave';

/** What becomes of the game when the player leaves, and the few words for it on the menu's last row. */
type Leaving = 'saved' | 'notSaved' | 'finished';

const LEAVE_WORD: Record<Leaving, string> = {
  saved: 'ui.pause.leave.for',
  notSaved: 'ui.pause.leave.lost',
  finished: 'ui.pause.leave.finished',
};

interface RowProps {
  act: string;
  sign: SignId;
  name: string;
  what: string;
  onPress(): void;
}

/** One line of the menu: a sign, what it does and a word more on it. */
function Row({ act, sign, name, what, onPress }: RowProps) {
  return (
    <button type="button" class="row-btn m-row" data-act={act} onClick={onPress}>
      <Sign id={sign} />
      <span class="row-text">
        <span class="row-name">{name}</span>
        <span class="row-for">{what}</span>
      </span>
      <Glyph id="forward" size={20} />
    </button>
  );
}

export function PauseMenu({ services, close, go, leave }: PauseMenuProps) {
  const { session, storage } = services;
  const [view, setView] = useState<View>('menu');
  const hud = useView(session, hudView);
  const mission = session.ctx()?.mission ?? null;
  const toMenu = () => setView('menu');
  // What leaving does with the game: a mission that has ended is not kept for "Continue".
  const leaving: Leaving = !storage.available
    ? 'notSaved'
    : hud && hud.outcome !== 'playing'
      ? 'finished'
      : 'saved';

  function show(next: View): void {
    feedback(services, 'tap', 'tick');
    setView(next);
  }

  if (view === 'history' && mission) return <HistorySheet mission={mission} onClose={toMenu} />;

  if (view === 'save' || view === 'load') {
    return (
      <Sheet
        title={t(`ui.${view}.title`)}
        subtitle={t(`ui.${view}.intro`)}
        onClose={toMenu}
        modal
        name={view}
      >
        {storage.available ? null : <p class="notice">{t('ui.save.why.unavailable')}</p>}
        <SaveList services={services} mode={view} loaded={close} />
      </Sheet>
    );
  }

  if (view === 'leave') {
    const footer = (
      <>
        <button type="button" class="btn" data-act="stay" onClick={toMenu}>
          {t('ui.leave.stay')}
        </button>
        <button type="button" class="btn primary" data-act="leave-sure" onClick={leave}>
          {t('ui.leave.go')}
        </button>
      </>
    );
    return (
      <Sheet title={t('ui.leave.ask')} onClose={toMenu} modal compact footer={footer} name="pause">
        <p class="m-text">{t(`ui.leave.${leaving}`)}</p>
      </Sheet>
    );
  }

  const subtitle =
    mission && hud
      ? t('ui.pause.where', { mission: `${mission.text}.title`, date: gameDate(hud.date.day) })
      : undefined;
  return (
    <Sheet title={t('ui.pause.title')} subtitle={subtitle} onClose={close} modal name="pause">
      <div class="m-menu">
        <button type="button" class="btn primary m-wide" data-act="resume" onClick={close}>
          <Glyph id="play" />
          <span>{t('ui.pause.resume')}</span>
        </button>
        <Row
          act="save"
          sign="save"
          name={t('ui.pause.save')}
          what={t('ui.pause.save.for')}
          onPress={() => show('save')}
        />
        <Row
          act="load"
          sign="load"
          name={t('ui.pause.load')}
          what={t('ui.pause.load.for')}
          onPress={() => show('load')}
        />
        <Row
          act="settings"
          sign="settings"
          name={t('ui.pause.settings')}
          what={t('ui.pause.settings.for')}
          onPress={() => go('settings')}
        />
        {mission ? (
          <Row
            act="history"
            sign="history"
            name={t('ui.pause.history')}
            what={t('ui.pause.history.for')}
            onPress={() => show('history')}
          />
        ) : null}
        <Row
          act="leave"
          sign="leave"
          name={t('ui.pause.leave')}
          what={t(LEAVE_WORD[leaving])}
          onPress={() => show('leave')}
        />
      </div>
    </Sheet>
  );
}
