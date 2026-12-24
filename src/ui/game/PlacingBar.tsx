// SPDX-License-Identifier: GPL-3.0-or-later
//
// The bar that takes the bottom bar's place while a building or a paint tool is in hand. Cancel is
// on the left and confirm on the right, and they never swap. One line says whether the spot is good
// and, if not, why; it sits right above the confirm button it explains.
import type { BuildOption, Content, GameState, SimContext } from '../../core';
import { Terrain, tileView } from '../../core';
import type { PlacementController, PlacementView } from '../../input/placement';
import type { Ghost } from '../../render/types';
import { feedback, type Services } from '../hooks';
import { ArtIcon, Glyph, type GlyphId } from '../icons';
import { Sheet } from '../sheet';
import { CostList, TOOL_PICTURE } from './BuildSheet';
import { t } from './text';

interface StatusLine {
  text: string;
  tone: 'good' | 'warn' | 'bad' | 'plain';
  /** True on the flood line when it also says that a dike cannot close on the river side. */
  noDike?: boolean;
}

const TONE_GLYPH: Record<StatusLine['tone'], GlyphId> = {
  good: 'tick',
  warn: 'alert',
  bad: 'cross',
  plain: 'note',
};

function buildingStatus(view: PlacementView): StatusLine {
  if (view.reason) return { text: t(view.reason), tone: 'bad' };
  if (view.warning) return { text: t(view.warning), tone: 'warn' };
  if (!view.canConfirm) return { text: t('play.place.hintBuilding'), tone: 'plain' };
  return { text: t('play.place.ok'), tone: 'good' };
}

/**
 * The lowest flood, in cubits, that would cover any tile the building in hand stands on; null if no
 * flood reaches it or nothing is in hand. On the river bank nearly every spot has such a height, and
 * the player should know it before building, not after the first high flood.
 */
export function floodUnder(
  s: GameState,
  ctx: SimContext,
  content: Content,
  ghost: Ghost | null,
): number | null {
  if (ghost?.kind !== 'building') return null;
  const def = content.buildings[ghost.b];
  let lowest: number | null = null;
  for (let dy = 0; dy < def.h; dy++) {
    for (let dx = 0; dx < def.w; dx++) {
      const at = tileView(s, ctx, ghost.x + dx, ghost.y + dy)?.floodsAt ?? null;
      if (at !== null && (lowest === null || at < lowest)) lowest = at;
    }
  }
  return lowest;
}

/**
 * True if the building in hand would stand at the water's edge: some tile beside it (not at a
 * corner) is river. A dike is a tile of earth, so on that side there is nowhere to raise one.
 */
export function touchesRiver(s: GameState, ctx: SimContext, content: Content, ghost: Ghost | null): boolean {
  if (ghost?.kind !== 'building') return false;
  const def = content.buildings[ghost.b];
  const isRiver = (x: number, y: number) => tileView(s, ctx, x, y)?.terrain === Terrain.Water;
  for (let dx = 0; dx < def.w; dx++) {
    if (isRiver(ghost.x + dx, ghost.y - 1) || isRiver(ghost.x + dx, ghost.y + def.h)) return true;
  }
  for (let dy = 0; dy < def.h; dy++) {
    if (isRiver(ghost.x - 1, ghost.y + dy) || isRiver(ghost.x + def.w, ghost.y + dy)) return true;
  }
  return false;
}

/**
 * The line that says at what flood the spot goes under water; a warning if an ordinary good flood
 * does it. A spot that can flood and touches the river cannot be ringed by a dike, and the line
 * says so: the player should hear it before building there, not when the dike will not close.
 */
function floodStatus(services: Services, placement: PlacementController): StatusLine | null {
  const s = services.session.state();
  const ctx = services.session.ctx();
  const ghost = placement.ghost();
  if (!s || !ctx || ghost?.kind !== 'building') return null;
  const at = floodUnder(s, ctx, services.session.content, ghost);
  if (at === null) return null;
  const risky = ghost.check.warnings.includes('floodRisk');
  const height = t('play.place.floodsAt', { n: Math.ceil(at) });
  const noDike = touchesRiver(s, ctx, services.session.content, ghost);
  return {
    text: noDike ? `${height} ${t('play.place.noDike')}` : height,
    tone: risky ? 'warn' : 'plain',
    noDike,
  };
}

function paintStatus(view: PlacementView): StatusLine {
  if (view.refused > 0) return { text: t('play.place.refused', { n: view.refused }), tone: 'warn' };
  if (view.reason) return { text: t(view.reason), tone: 'bad' };
  if (view.moveMode) return { text: t('play.place.hintMove'), tone: 'plain' };
  return { text: t('play.place.hintPaint'), tone: 'plain' };
}

/** What is in hand: its picture, its name and what it costs or how much is marked. */
function InHand({ view, options }: { view: PlacementView; options: readonly BuildOption[] }) {
  if (view.building) {
    const option = options.find((o) => o.id === view.building);
    return (
      <>
        <ArtIcon id={view.building} size={40} />
        <span class="placing-name">{t(`b.${view.building}`)}</span>
        <span class="placing-facts">
          <CostList cost={option?.cost ?? []} />
          {view.placed > 0 ? <span class="fact">{t('play.place.placed', { n: view.placed })}</span> : null}
        </span>
      </>
    );
  }
  if (!view.tool) return null;
  return (
    <>
      <ArtIcon id={TOOL_PICTURE[view.tool]} size={40} />
      <span class="placing-name">{t(`play.tool.${view.tool}`)}</span>
      <span class="placing-facts">
        <span class="fact">{t('play.place.tiles', { n: view.tiles })}</span>
        {view.work > 0 ? <span class="fact">{t('play.place.work', { n: Math.ceil(view.work) })}</span> : null}
      </span>
    </>
  );
}

export interface PlacingBarProps {
  services: Services;
  placement: PlacementController;
  view: PlacementView;
  options: readonly BuildOption[];
  /** Finished dikes or canals are among the marked tiles: the player must be asked. */
  ask(): void;
}

export function PlacingBar({ services, placement, view, options, ask }: PlacingBarProps) {
  const painting = view.mode === 'paint';
  // A spot that is refused says why and nothing else: at what flood it would go under is beside the point.
  const flood = painting || view.reason ? null : floodStatus(services, placement);
  // The height says more than the general warning that a flood will reach the spot: it takes its place.
  const repeats = flood?.tone === 'warn' && view.warning === 'warn.floodRisk' && !view.reason;
  const status = painting ? paintStatus(view) : repeats && flood ? flood : buildingStatus(view);
  const second = repeats ? null : flood;

  function confirm(): void {
    const result = placement.confirm();
    if (result.ask) ask();
    else if (result.ok) feedback(services, painting ? 'paint' : 'place', 'confirm');
    else feedback(services, 'refuse', 'reject');
  }

  function undo(): void {
    if (placement.undo()) feedback(services, 'tap', 'tick');
  }

  function cancel(): void {
    placement.cancel();
    feedback(services, 'close');
  }

  function toggleMove(): void {
    placement.setMoveMode(!view.moveMode);
    feedback(services, 'tap', 'tick');
  }

  return (
    <div class="placing-bar" data-bar="placing" data-mode={view.mode}>
      <div class="placing-hand">
        <InHand view={view} options={options} />
      </div>
      <div class="placing-lines">
        <p
          class={`placing-status tone-${status.tone}`}
          role="status"
          data-status={status.tone}
          data-no-dike={status.noDike ? 'true' : undefined}
        >
          <Glyph id={TONE_GLYPH[status.tone]} size={20} />
          <span>{status.text}</span>
        </p>
        {second ? (
          <p
            class={`placing-status tone-${second.tone}`}
            data-flood-at
            data-no-dike={second.noDike ? 'true' : undefined}
          >
            <Glyph id="river" size={20} />
            <span>{second.text}</span>
          </p>
        ) : null}
      </div>
      <div class="placing-actions">
        <div class="placing-left">
          <button type="button" class="stack-btn" data-act="cancel" onClick={cancel}>
            <Glyph id="cross" />
            <span class="stack-label">{t('play.place.cancel')}</span>
          </button>
          <button type="button" class="stack-btn" data-act="undo" disabled={!view.canUndo} onClick={undo}>
            <Glyph id="undo" />
            <span class="stack-label">{t('play.place.undo')}</span>
          </button>
          {painting ? (
            <button
              type="button"
              class={`stack-btn${view.moveMode ? ' on' : ''}`}
              data-act="move"
              role="switch"
              aria-checked={view.moveMode}
              aria-label={t(view.moveMode ? 'play.place.moveOn' : 'play.place.paintOn')}
              onClick={toggleMove}
            >
              <Glyph id="move" />
              <span class="stack-label">{t('play.place.move')}</span>
            </button>
          ) : null}
        </div>
        <button
          type="button"
          class="btn primary placing-confirm"
          data-act="confirm"
          data-point="confirm"
          disabled={!view.canConfirm}
          onClick={confirm}
        >
          <Glyph id="tick" />
          <span>{t(painting ? 'play.place.confirmPaint' : 'play.place.confirm')}</span>
        </button>
      </div>
    </div>
  );
}

export interface AskClearProps {
  /** Finished dike and canal tiles that would go. */
  tiles: number;
  /** The player agreed. */
  remove(): void;
  keep(): void;
}

/** Asked before clearing removes a finished dike or canal: the work in it cannot be had back. */
export function AskClear({ tiles, remove, keep }: AskClearProps) {
  return (
    <Sheet
      title={t('play.place.askTitle')}
      onClose={keep}
      modal
      compact
      name="ask-clear"
      footer={
        <>
          <button type="button" class="btn" data-act="keep" onClick={keep}>
            {t('play.place.askKeep')}
          </button>
          <button type="button" class="btn danger" data-act="remove" onClick={remove}>
            {t('play.place.askRemove')}
          </button>
        </>
      }
    >
      <p>{t('play.place.askClear', { n: tiles })}</p>
    </Sheet>
  );
}
