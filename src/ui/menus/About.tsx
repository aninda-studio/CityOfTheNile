// SPDX-License-Identifier: GPL-3.0-or-later
//
// "About and sources": what the game is, that it is free and keeps to the device, the licences, the work of
// others in it, how it was made, the credit for the music, the voices of the animals and who recorded them, the
// general history notes and the works the history rests on, grouped by subject.
// The notes, the makers of the recordings and the sources are read from the content, so what is written there
// appears here.
import type { ComponentChildren } from 'preact';
import recordings from '../../content/recordings.json';
import { SOURCES, SOURCES_INTRO_KEY } from '../../content/sources';
import { TEXT_EN } from '../../content/text';
import { SourceWorks } from './HistoryCard';
import type { ScreenProps } from './index';
import { firstSentence } from './missions';
import { Page, Paragraphs } from './parts';
import { hasText, optional, t } from './text';
import './menus.css';

const NOTE = /^note\.(\w+)$/;
/** The credit for the music, in the words of the history notes. It has a part of its own on this screen. */
const MUSIC_NOTE = 'note.music';
/** Shown in full above, so not repeated among the folded notes. */
const NOTES_LEFT_OUT: readonly string[] = [MUSIC_NOTE];

/** One line for each animal and whoever recorded it, as their licences ask; the same is in THIRD-PARTY-NOTICES.md. */
const RECORDED: readonly string[] = [...new Set(recordings.map((one) => t('ui.about.voices.one', one)))];

/** The general history notes that are written: 'note.<subject>', but not the headings of the source list. */
function generalNotes(): string[] {
  return Object.keys(TEXT_EN).filter((key) => NOTE.test(key) && !NOTES_LEFT_OUT.includes(key));
}

/** A heading that opens to show what is under it: long reading stays out of the way until asked for. */
function Fold({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <details class="m-fold">
      <summary class="m-fold-title">{title}</summary>
      <div class="m-fold-body">{children}</div>
    </details>
  );
}

export function About({ back }: ScreenProps) {
  const notes = generalNotes();
  return (
    <Page name="about" title={t('ui.about.title')} back={back}>
      <section class="m-section">
        <h2 class="m-label">{t('ui.about.game')}</h2>
        <p class="m-text">{t('ui.about.game.text')}</p>
        <p class="m-text">{t('ui.about.independent')}</p>
      </section>
      <section class="m-section">
        <h2 class="m-label">{t('ui.about.free')}</h2>
        <p class="m-text">{t('ui.about.free.text')}</p>
      </section>
      <section class="m-section">
        <h2 class="m-label">{t('ui.about.licences')}</h2>
        <p class="m-text">{t('ui.about.licences.code')}</p>
        <p class="m-text">{t('ui.about.licences.art')}</p>
        <p class="m-text">{t('ui.about.licences.you')}</p>
      </section>
      <section class="m-section" data-part="open-source">
        <h2 class="m-label">{t('ui.about.others')}</h2>
        <p class="m-text">{t('ui.about.others.text')}</p>
        <ul class="m-works">
          <li>{t('ui.about.others.pixi')}</li>
          <li>{t('ui.about.others.pixi.parts')}</li>
          <li>{t('ui.about.others.preact')}</li>
          <li>{t('ui.about.others.letters')}</li>
          <li>{t('ui.about.others.androidx')}</li>
          <li>{t('ui.about.others.kotlin')}</li>
          <li>{t('ui.about.others.electron')}</li>
          <li>{t('ui.about.others.windows')}</li>
          <li>{t('ui.about.others.gradle')}</li>
        </ul>
      </section>
      <section class="m-section">
        <h2 class="m-label">{t('ui.about.made')}</h2>
        <p class="m-text">{t('ui.about.made.text')}</p>
      </section>
      {hasText(MUSIC_NOTE) ? (
        <section class="m-section" data-part="music">
          <h2 class="m-label">{t('ui.note.music')}</h2>
          <Paragraphs text={t(MUSIC_NOTE)} />
        </section>
      ) : null}
      <section class="m-section" data-part="voices">
        <h2 class="m-label">{t('ui.about.voices')}</h2>
        <p class="m-text">{t('ui.about.voices.text')}</p>
        <Fold title={t('ui.about.voices.makers')}>
          <ul class="m-works">
            {RECORDED.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Fold>
      </section>
      <section class="m-section" data-part="history">
        <h2 class="m-label">{t('ui.about.history')}</h2>
        <p class="m-text">{t('ui.about.history.text')}</p>
        {notes.map((key) => (
          <Fold key={key} title={optional(`ui.${key}`) ?? firstSentence(t(key))}>
            <Paragraphs text={t(key)} />
          </Fold>
        ))}
      </section>
      {SOURCES.length > 0 ? (
        <section class="m-section" data-part="sources">
          <h2 class="m-label">{t('ui.about.sources')}</h2>
          {hasText(SOURCES_INTRO_KEY) ? <p class="m-text">{t(SOURCES_INTRO_KEY)}</p> : null}
          {SOURCES.map((group) => (
            <Fold key={group.title} title={t(group.title)}>
              <SourceWorks group={group} />
            </Fold>
          ))}
        </section>
      ) : null}
    </Page>
  );
}
