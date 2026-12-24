// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the panels share: how numbers and the core's lines are put into words, and the few small
// pieces every panel is built from (a titled section, a number with its label, a stepper, a reason
// why not). The look is in panels.css.
import type { ComponentChildren } from 'preact';
import type { Command, GoodId, Line, Verdict } from '../../core';
import { t } from '../game/text';
import { feedback, type Services } from '../hooks';
import { ArtIcon, Glyph, type GlyphId } from '../icons';
import './panels.css';

// ---------------------------------------------------------------- words and numbers

/** The same words with a capital first letter: the names of goods are kept in lower case. */
export function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A whole number as it is counted in the stores: what is not yet a whole unit does not show. */
export function whole(n: number): string {
  return String(Math.floor(n + 1e-9));
}

/** A number to one decimal place at most: "3.2", "15". */
export function oneDecimal(n: number): string {
  return String(Math.round(n * 10) / 10);
}

export function goodName(good: GoodId): string {
  return t(`good.${good}`);
}

/** A line from the core in words. */
export function say(line: Line): string {
  return t(line.key, line.args);
}

export function days(n: number): string {
  return n === 1 ? t('panel.day.one') : t('panel.days', { n });
}

/** A value reckoned in grain: "12 measures of grain". The simulation's own unit is never named. */
export function measures(n: number): string {
  const shown = Math.round(n * 100) / 100;
  return shown === 1 ? t('panel.measures.one') : t('panel.measures', { n: shown });
}

/** "30 workers, 60 rations and 10 wood". */
export function listOf(parts: readonly string[]): string {
  if (parts.length < 2) return parts.join('');
  return t('panel.list.and', { list: parts.slice(0, -1).join(', '), last: parts[parts.length - 1] });
}

/** Sends a command and answers the finger: a soft tap when it was done, the refusing sound when not. */
export function send(services: Services, cmd: Command): Verdict {
  const verdict = services.session.command(cmd);
  feedback(services, verdict.ok ? 'tap' : 'refuse', verdict.ok ? 'confirm' : 'reject');
  return verdict;
}

// ---------------------------------------------------------------- pieces

export interface SectionProps {
  title: string;
  /** A quiet line under the title. */
  note?: string;
  children?: ComponentChildren;
}

/** A part of a panel under a small heading, ruled off from the part above. */
export function Section({ title, note, children }: SectionProps) {
  return (
    <section class="p-section">
      <h3 class="block-title">{title}</h3>
      {note ? <p class="p-note p-note-top">{note}</p> : null}
      {children}
    </section>
  );
}

export interface FactProps {
  label: string;
  value: ComponentChildren;
  tone?: Line['tone'];
  /** A word or two after the number, such as a unit. */
  unit?: string;
}

/** A number with its label: the label small above, the number large below. */
export function Fact({ label, value, tone, unit }: FactProps) {
  return (
    <div class={`p-fact${tone && tone !== 'plain' ? ` p-${tone}` : ''}`}>
      <dt class="p-fact-label">{label}</dt>
      <dd class="p-fact-value">
        {value}
        {unit ? <span class="p-fact-unit"> {unit}</span> : null}
      </dd>
    </div>
  );
}

/** Numbers side by side, two to a row. */
export function Facts({ children }: { children: ComponentChildren }) {
  return <dl class="p-facts">{children}</dl>;
}

/** A quiet line: an explanation, not something to act on. */
export function Note({ children }: { children: ComponentChildren }) {
  return <p class="p-note">{children}</p>;
}

const TONE_GLYPH: Record<NonNullable<Line['tone']>, GlyphId> = {
  good: 'tick',
  warn: 'alert',
  bad: 'alert',
  plain: 'note',
};

/** A sentence with a sign before it; the sign and the weight of the words carry the tone, not colour alone. */
export function Told({ tone = 'plain', children }: { tone?: Line['tone']; children: ComponentChildren }) {
  return (
    <p class={`line p-told tone-${tone}`}>
      <Glyph id={TONE_GLYPH[tone]} size={18} />
      <span>{children}</span>
    </p>
  );
}

/** Why something cannot be done, beside the control that is switched off. */
export function Refusal({ children }: { children: ComponentChildren }) {
  return (
    <p class="p-refusal" data-refusal>
      <Glyph id="cross" size={16} />
      <span>{children}</span>
    </p>
  );
}

/** The picture of a good with its name beside it. */
export function GoodLabel({ good, size = 24 }: { good: GoodId; size?: number }) {
  return (
    <span class="p-item">
      <ArtIcon id={good} size={size} />
      <span class="p-item-name">{cap(goodName(good))}</span>
    </span>
  );
}

export interface StepperProps {
  /** What the number is: shown above it. */
  label: string;
  value: ComponentChildren;
  lower(): void;
  raise(): void;
  canLower: boolean;
  canRaise: boolean;
  /** What the two buttons do, for a screen reader. */
  lowerName: string;
  raiseName: string;
}

/** A number between a minus and a plus button, each large enough for a thumb. */
export function Stepper(props: StepperProps) {
  const { label, value, lower, raise, canLower, canRaise, lowerName, raiseName } = props;
  return (
    <div class="p-stepper">
      <button
        type="button"
        class="icon-btn"
        data-act="less"
        disabled={!canLower}
        onClick={lower}
        aria-label={lowerName}
      >
        <Glyph id="minus" />
      </button>
      <span class="p-stepper-value">
        <span class="p-stepper-label">{label}</span>
        <span class="p-stepper-number">{value}</span>
      </span>
      <button
        type="button"
        class="icon-btn"
        data-act="more"
        disabled={!canRaise}
        onClick={raise}
        aria-label={raiseName}
      >
        <Glyph id="plus" />
      </button>
    </div>
  );
}

export interface MeterProps {
  /** 0 to 1. */
  share: number;
  /** Said by a screen reader. */
  name: string;
  tone?: 'warn' | 'bad';
  /** A mark on the bar, 0 to 1: where the value is heading. */
  mark?: number;
}

/** A bar that fills from the left. The number it shows always stands beside it in words as well. */
export function Meter({ share, name, tone, mark }: MeterProps) {
  const pct = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <div class={`meter p-meter${tone ? ` p-meter-${tone}` : ''}`} role="img" aria-label={name}>
      <div class="meter-fill" style={{ width: `${pct}%` }} />
      {mark === undefined ? null : (
        <div class="p-meter-mark" style={{ left: `${Math.round(Math.min(1, Math.max(0, mark)) * 100)}%` }} />
      )}
    </div>
  );
}
