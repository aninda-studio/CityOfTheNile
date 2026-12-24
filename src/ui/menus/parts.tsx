// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the menu screens share: the page with its heading, scrolling body and row of actions at the
// foot; the choice of difficulty; a list of goals; the campaign progress kept up to date; and text
// set as paragraphs.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Progress } from '../../app/contract';
import type { ProgressStore } from '../../app/progress';
import type { Difficulty, GoalView } from '../../core';
import { Glyph } from '../icons';
import { DIFFICULTIES, difficultyLine } from './missions';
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
    <fieldset class="m-diff">
      <legend class="m-label">{t('ui.diff.title')}</legend>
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
    </fieldset>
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
              <span>{t(goal.line.key, goal.line.args)}</span>
              {verdicts ? <span class="m-goal-state">{t(`ui.end.goal.${state}`)}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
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
