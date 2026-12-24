// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the menu screens share: the page with its heading, scrolling body and row of actions at the
// foot; the choice of difficulty; a list of goals; the campaign progress kept up to date; and text
// set as paragraphs.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Progress } from '../../app/contract';
import type { ProgressStore } from '../../app/progress';
import type { Difficulty, GoalView, MissionDef } from '../../core';
import { goalSentence } from '../goals';
import { Glyph } from '../icons';
import { DIFFICULTIES, difficultyLine, sizeLabel, sizeLine } from './missions';
import { t } from './text';
import './menus.css';

export interface PageProps {
  /** The screen's id, for tests (`data-screen`). */
  name: string;
  title: string;
  /** A short line over the title: where and when, or which mission. */
  kicker?: string;
  back(): void;
  /** Buttons kept in view under the scrolling body, in thumb reach. The main one goes last (on the right). */
  footer?: ComponentChildren;
  /** A sheet shown over the whole page (the history card). */
  overlay?: ComponentChildren;
  children?: ComponentChildren;
}

/** A menu screen: a back button and a heading, a body that scrolls, and the actions at the foot. */
export function Page({ name, title, kicker, back, footer, overlay, children }: PageProps) {
  return (
    <main class="m-page" data-screen={name}>
      <header class="m-head">
        <button type="button" class="icon-btn" data-act="back" aria-label={t('ui.back')} onClick={back}>
          <Glyph id="back" />
        </button>
        <div class="m-head-text">
          {kicker ? <p class="m-kicker">{kicker}</p> : null}
          <h1 class="m-heading">{title}</h1>
        </div>
      </header>
      <div class="m-body">
        <div class="m-column">{children}</div>
      </div>
      {footer ? (
        <footer class="m-foot">
          <div class="m-column m-foot-row">{footer}</div>
        </footer>
      ) : null}
      {overlay}
    </main>
  );
}

/** Text from the tables as paragraphs: a blank line or a line break in the text starts a new one. */
export function Paragraphs({ text, class: className = 'm-text' }: { text: string; class?: string }) {
  const parts = text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    <>
      {parts.map((part) => (
        <p key={part} class={className}>
          {part}
        </p>
      ))}
    </>
  );
}

export interface DifficultyPickerProps {
  value: Difficulty;
  onChange(difficulty: Difficulty): void;
}

/** Gentle, standard or hard, with one line on what the chosen one changes. */
export function DifficultyPicker({ value, onChange }: DifficultyPickerProps) {
  return (
    <section class="m-diff" aria-label={t('ui.diff.title')}>
      <h2 class="m-label">{t('ui.diff.title')}</h2>
      <div class="m-seg">
        {DIFFICULTIES.map((difficulty) => (
          <button
            type="button"
            key={difficulty}
            class={`choice${difficulty === value ? ' on' : ''}`}
            data-difficulty={difficulty}
            aria-pressed={difficulty === value}
            onClick={() => onChange(difficulty)}
          >
            {t(`ui.diff.${difficulty}`)}
          </button>
        ))}
      </div>
      <p class="m-note" aria-live="polite">
        {difficultyLine(value)}
      </p>
    </section>
  );
}

const goalState = (goal: GoalView): 'done' | 'failed' | 'open' =>
  goal.done ? 'done' : goal.failed ? 'failed' : 'open';

export interface GoalListProps {
  goals: readonly GoalView[];
  /** Says under each goal whether it was reached: for the end of a mission. */
  verdicts?: boolean;
}

/** Goals as sentences, each with a sign for its state; the state is also said in words when asked for. */
export function GoalList({ goals, verdicts }: GoalListProps) {
  return (
    <ul class="m-goals">
      {goals.map((goal) => {
        const state = goalState(goal);
        return (
          <li
            key={`${goal.line.key}:${JSON.stringify(goal.line.args ?? {})}`}
            class={`m-goal m-goal-${state}`}
          >
            <Glyph id={state === 'done' ? 'tick' : state === 'failed' ? 'cross' : 'goal'} size={20} />
            <span class="m-goal-text">
              <span>{goalSentence(goal)}</span>
              {verdicts ? <span class="m-goal-state">{t(`ui.end.goal.${state}`)}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export interface SizePickerProps {
  /** The valleys for free building, in order. */
  valleys: readonly MissionDef[];
  /** The id of the chosen one. */
  value: string;
  onChange(missionId: string): void;
}

/**
 * The valleys for free building as a choice of size, like the difficulty. With one valley there is
 * nothing to choose and nothing is shown.
 */
export function SizePicker({ valleys, value, onChange }: SizePickerProps) {
  if (valleys.length < 2) return null;
  const chosen = valleys.find((valley) => valley.id === value);
  const line = chosen ? sizeLine(chosen) : null;
  return (
    <section class="m-diff" data-part="size" aria-label={t('ui.size.title')}>
      <h2 class="m-label">{t('ui.size.title')}</h2>
      <div class="m-seg">
        {valleys.map((valley) => (
          <button
            type="button"
            key={valley.id}
            class={`choice${valley.id === value ? ' on' : ''}`}
            data-size={valley.id}
            aria-pressed={valley.id === value}
            onClick={() => onChange(valley.id)}
          >
            {sizeLabel(valley)}
          </button>
        ))}
      </div>
      {line ? <p class="m-note">{line}</p> : null}
    </section>
  );
}

export type SignId = 'save' | 'load' | 'settings' | 'history' | 'leave';

/** The menus' own signs, on the same 24 by 24 grid and in the same hand as the interface's (icons.tsx). */
const SIGNS: Record<SignId, string> = {
  // Into the store, and out of it again.
  save: 'M12 4 V14 M8 10 L12 14 L16 10 M5 16 V20 H19 V16',
  load: 'M12 14 V4 M8 8 L12 4 L16 8 M5 16 V20 H19 V16',
  // Three sliders.
  settings: 'M4 7 H10 M14 7 H20 M12 5 V9 M4 12 H7 M11 12 H20 M9 10 V14 M4 17 H13 M17 17 H20 M15 15 V19',
  // A written sheet.
  history: 'M7 4 H17 V20 H7 Z M10 8 H14 M10 12 H14 M10 16 H13',
  // Out through a doorway.
  leave: 'M11 4 H6 V20 H11 M10 12 H19 M15 8 L19 12 L15 16',
};

/** One of the menus' signs. It takes the colour of the text around it. */
export function Sign({ id }: { id: SignId }) {
  return (
    <svg class="glyph" width={24} height={24} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={SIGNS[id]} />
    </svg>
  );
}

/** The campaign progress, kept up to date. */
export function useProgress(store: ProgressStore): Progress {
  const [progress, setProgress] = useState(store.get());
  useEffect(() => {
    setProgress(store.get());
    return store.subscribe(setProgress);
  }, [store]);
  return progress;
}
