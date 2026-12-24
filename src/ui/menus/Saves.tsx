// SPDX-License-Identifier: GPL-3.0-or-later
//
// The places a game is kept in, as a list to save into or to load from. Each place shows its game
// (the mission, the date in the game, how many people and when it was saved), or says that it is
// empty or cannot be read. Saving over a game and loading one ask first; the answer, and the reason
// for a refusal, appear under the place that was touched. Under the places, the game in play can be
// written to a file, or a game read from one, so that a town can be kept outside the app or carried
// to another device.
import { useState } from 'preact/hooks';
import type { SaveSlot } from '../../app/contract';
import { lastProblem, loadFromFile, saveToFile } from '../../app/session';
import type { SlotStatus, StorageVerdict } from '../../app/storage';
import { feedback, type Services } from '../hooks';
import { Glyph } from '../icons';
import { gameDate, peopleLine, savedMission, savedWhen } from './missions';
import { hasText, t } from './text';
import './menus.css';

/**
 * The sentence for a save or a load that was refused: the game's own sentence if it gave one (shown
 * as written), otherwise ours for the reason, which says what happened and what can be done.
 */
export function whyLine(verdict: StorageVerdict | null): string {
  if (verdict?.message) return verdict.message;
  const key = `ui.save.why.${verdict?.why ?? 'other'}`;
  return t(hasText(key) ? key : 'ui.save.why.other');
}

const placeName = (slot: SaveSlot): string => t(`ui.save.slot.${slot}`);

/** A file stands beside the places in the list and has the same line of answer under it. */
type Place = SaveSlot | 'file';

/** What was last said under a place: that it worked, or why it did not. */
interface Said {
  slot: Place;
  text: string;
  good: boolean;
}

export interface SaveListProps {
  services: Services;
  mode: 'save' | 'load';
  /** Called once a game has been loaded. */
  loaded(): void;
}

export function SaveList({ services, mode, loaded }: SaveListProps) {
  const { session, storage } = services;
  const [asking, setAsking] = useState<SaveSlot | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  // The automatic save is the game's own: it can be loaded, but nothing is saved into it by hand.
  const places = storage.slots().filter((status) => mode === 'load' || status.slot !== 'auto');

  function save(slot: SaveSlot): void {
    setAsking(null);
    const good = session.save(slot);
    feedback(services, good ? 'place' : 'refuse', good ? 'confirm' : 'reject');
    setSaid({
      slot,
      good,
      text: good ? t('ui.save.done', { place: placeName(slot) }) : whyLine(lastProblem(session)),
    });
  }

  function load(slot: SaveSlot): void {
    setAsking(null);
    if (session.load(slot)) {
      loaded();
      return;
    }
    feedback(services, 'refuse', 'reject');
    setSaid({ slot, good: false, text: whyLine(lastProblem(session)) });
  }

  /**
   * To a file, or from one. The device's own file dialog does the asking, so there is no second
   * question here; closing it without choosing is said plainly, since nothing has changed.
   */
  async function file(): Promise<void> {
    setAsking(null);
    setSaid(null);
    feedback(services, 'tap', 'tick');
    const good = mode === 'save' ? await saveToFile(session) : await loadFromFile(session);
    if (good && mode === 'load') {
      loaded();
      return;
    }
    feedback(services, good ? 'place' : 'refuse', good ? 'confirm' : 'reject');
    setSaid({ slot: 'file', good, text: good ? t('ui.file.saved') : whyLine(lastProblem(session)) });
  }

  function touch(status: SlotStatus): void {
    setSaid(null);
    feedback(services, 'tap', 'tick');
    // An empty place, or one whose save cannot be read, has nothing worth asking about.
    if (mode === 'save' && !status.info) save(status.slot);
    else setAsking(status.slot);
  }

  return (
    <ul class="m-slots">
      {places.map((status) => (
        <li key={status.slot} class="m-slot">
          <button
            type="button"
            class="m-slot-btn"
            data-slot={status.slot}
            // There is nothing to load from an empty place or from a save that cannot be read.
            disabled={mode === 'load' && !status.info}
            aria-expanded={asking === status.slot}
            onClick={() => touch(status)}
          >
            <span class="m-slot-name">{placeName(status.slot)}</span>
            <SlotLines services={services} status={status} />
          </button>
          {asking === status.slot ? (
            <div class="m-ask">
              <p class="m-ask-question">
                {t(mode === 'save' ? 'ui.save.over.ask' : 'ui.load.ask', { place: placeName(status.slot) })}
              </p>
              <p class="m-note">{t(mode === 'save' ? 'ui.save.over.text' : 'ui.load.text')}</p>
              <div class="m-ask-row">
                <button type="button" class="btn" data-act="ask-cancel" onClick={() => setAsking(null)}>
                  {t('ui.cancel')}
                </button>
                <button
                  type="button"
                  class="btn primary"
                  data-act={mode === 'save' ? 'save-sure' : 'load-sure'}
                  onClick={() => (mode === 'save' ? save(status.slot) : load(status.slot))}
                >
                  {t(mode === 'save' ? 'ui.save.over.yes' : 'ui.load.yes')}
                </button>
              </div>
            </div>
          ) : null}
          {said?.slot === status.slot ? <SaidLine said={said} /> : null}
        </li>
      ))}
      <li class="m-slot m-slot-file">
        <button
          type="button"
          class="btn m-wide"
          data-act={mode === 'save' ? 'save-file' : 'load-file'}
          onClick={file}
        >
          {t(mode === 'save' ? 'ui.file.save' : 'ui.file.load')}
        </button>
        <p class="m-note">{t(mode === 'save' ? 'ui.file.save.for' : 'ui.file.load.for')}</p>
        {said?.slot === 'file' ? <SaidLine said={said} /> : null}
      </li>
    </ul>
  );
}

/** What was said under a place: a tick and the news, or a warning sign and the reason. */
function SaidLine({ said }: { said: Said }) {
  return (
    <p
      class={`m-said ${said.good ? 'tone-good' : 'tone-bad'}`}
      role="status"
      data-said={said.good ? 'good' : 'bad'}
    >
      <Glyph id={said.good ? 'tick' : 'alert'} size={20} />
      <span>{said.text}</span>
    </p>
  );
}

/** What a place holds, in three short lines; or that it is empty; or why its save cannot be read. */
function SlotLines({ services, status }: { services: Services; status: SlotStatus }) {
  const { info, problem } = status;
  if (info) {
    const mission = savedMission(services.session.content, info);
    return (
      <>
        {mission ? <span class="m-slot-mission">{mission}</span> : null}
        <span class="m-slot-line" data-slot-detail="game">
          {t('ui.slot.game', { date: gameDate(info.day), people: peopleLine(info.people) })}
        </span>
        <span class="m-slot-line" data-slot-detail="saved">
          {savedWhen(info)}
        </span>
      </>
    );
  }
  if (problem === 'empty' || problem === 'none') return <span class="m-slot-line">{t('ui.save.empty')}</span>;
  return (
    <>
      <span class="m-slot-mission">{t('ui.save.unreadable')}</span>
      <span class="m-slot-line">{whyLine({ ok: false, why: problem, message: null })}</span>
    </>
  );
}
