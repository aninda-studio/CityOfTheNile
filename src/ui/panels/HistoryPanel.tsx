// SPDX-License-Identifier: GPL-3.0-or-later
//
// The history card: what is known about the place and time of the mission and about the things the
// game shows, in the words of the history notes (src/content/text/history.en.ts). The reader picks
// a subject; the notes of that subject are listed under their names.
import { useState } from 'preact/hooks';
import { GOOD_IDS, type MissionDef } from '../../core';
import { t } from '../game/text';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import { cap, Note } from './parts';

type Subject = 'place' | 'notes' | 'buildings' | 'goods' | 'discoveries';

const SUBJECTS: readonly Subject[] = ['place', 'notes', 'buildings', 'goods', 'discoveries'];

/** The general notes, in the order a newcomer would want them. */
const GENERAL_NOTES = [
  'land',
  'flood',
  'floodNames',
  'forecast',
  'labour',
  'homes',
  'value',
  'maat',
  'music',
] as const;

interface Entry {
  key: string;
  title: string;
  text: string;
}

/** True if the text tables have the key: `t` hands back the key itself when they do not. */
const hasText = (key: string): boolean => t(key) !== key;

/** The notes of a list of things, leaving out any thing that has none. */
function notesOf(prefix: string, ids: readonly string[]): Entry[] {
  return ids
    .filter((id) => hasText(`${prefix}.${id}.h`))
    .map((id) => ({ key: id, title: cap(t(`${prefix}.${id}`)), text: t(`${prefix}.${id}.h`) }));
}

/** What the mission says of its own place and time, and its own history cards. */
function placeEntries(mission: MissionDef): Entry[] {
  const entries: Entry[] = [];
  const root = mission.text;
  if (hasText(`${root}.brief`)) {
    entries.push({
      key: 'brief',
      title: [`${root}.place`, `${root}.date`]
        .filter(hasText)
        .map((key) => t(key))
        .join(', '),
      text: t(`${root}.brief`),
    });
  }
  for (const card of mission.historyCards) {
    if (hasText(card))
      entries.push({ key: card, title: hasText(`${card}.title`) ? t(`${card}.title`) : '', text: t(card) });
  }
  return entries;
}

function entriesOf(subject: Subject, mission: MissionDef): Entry[] {
  switch (subject) {
    case 'place':
      return placeEntries(mission);
    case 'notes':
      return GENERAL_NOTES.map((id) => ({
        key: id,
        title: t(`panel.history.note.${id}`),
        text: t(`note.${id}`),
      }));
    case 'buildings':
      return notesOf('b', mission.allowed.buildings);
    case 'goods':
      return notesOf('good', GOOD_IDS);
    case 'discoveries':
      return notesOf('disc', mission.allowed.discoveries);
  }
}

export function HistoryPanel({ services, close }: PanelProps) {
  const [subject, setSubject] = useState<Subject>('place');
  const mission = services.session.ctx()?.mission;
  if (!mission) return null;
  const subjects = SUBJECTS.filter((s) => entriesOf(s, mission).length > 0);
  const shown = subjects.includes(subject) ? subject : (subjects[0] ?? 'notes');
  const entries = entriesOf(shown, mission);
  return (
    <Sheet
      title={t('play.panel.history')}
      subtitle={t('play.panel.history.d')}
      onClose={close}
      name="panel-history"
    >
      <fieldset class="choice-group">
        <legend class="caption">{t('panel.history.which')}</legend>
        <div class="choices p-choices">
          {subjects.map((s) => (
            <button
              type="button"
              key={s}
              class={s === shown ? 'choice p-pick on' : 'choice p-pick'}
              data-subject={s}
              aria-pressed={s === shown}
              onClick={() => setSubject(s)}
            >
              {t(`panel.history.${s}`)}
            </button>
          ))}
        </div>
      </fieldset>
      {entries.length === 0 ? <Note>{t('panel.history.none')}</Note> : null}
      <ul class="p-notes">
        {entries.map((entry) => (
          <li key={entry.key} class="p-history">
            {entry.title ? <h3 class="p-history-title">{entry.title}</h3> : null}
            <p class="p-history-text">{entry.text}</p>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
