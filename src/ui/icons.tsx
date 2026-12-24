// SPDX-License-Identifier: GPL-3.0-or-later
//
// Pictures in the interface. ArtIcon shows a good, a building or a paint tool as the art code draws
// it; Glyph shows the interface's own signs (pause, close, arrows, the menu), drawn here as simple
// shapes in the same hand: dark umber lines with round ends, flat fills, nothing borrowed.
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { drawIcon, type IconId, iconDrawnAs } from '../art';

// ---------------------------------------------------------------- pictures from the art code

/** Finished pictures by id and size in device pixels. A picture is drawn once and copied from then on. */
const PICTURES = new Map<string, HTMLCanvasElement>();
/** Far more than the game has pictures at the sizes the interface uses; a guard, not a budget. */
const PICTURES_MAX = 400;

function pixelRatio(): number {
  return Math.min(3, Math.max(1, Math.round(window.devicePixelRatio || 1)));
}

function picture(id: IconId, px: number): HTMLCanvasElement | null {
  // Kept under the drawing's name: a mission may show a building or a good with another drawing than
  // its own, and a home at a lower rank than the usual one.
  const key = `${iconDrawnAs(id)}@${px}`;
  const kept = PICTURES.get(key);
  if (kept) return kept;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const c = canvas.getContext('2d');
  if (!c) return null;
  drawIcon(c, id, px);
  if (PICTURES.size >= PICTURES_MAX) PICTURES.clear();
  PICTURES.set(key, canvas);
  return canvas;
}

export interface ArtIconProps {
  id: IconId;
  /** Side of the square in CSS pixels. */
  size: number;
  class?: string;
}

/** A good, a building or a paint tool, as the map's own art draws it. Decoration: the words beside it say what it is. */
export function ArtIcon({ id, size, class: className }: ArtIconProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const px = size * pixelRatio();
  // The drawing is watched as well as the id: another mission may show the same thing otherwise.
  const drawing = iconDrawnAs(id);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext('2d');
    const source = picture(id, px);
    if (!canvas || !c || !source) return;
    c.clearRect(0, 0, px, px);
    c.drawImage(source, 0, 0);
  }, [id, px, drawing]);
  // The canvas sits in a box that is hidden from screen readers: the words beside it say what it is.
  return (
    <span
      class={className ? `art-icon ${className}` : 'art-icon'}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-hidden="true"
    >
      <canvas ref={ref} width={px} height={px} />
    </span>
  );
}

// ---------------------------------------------------------------- the interface's own signs

export type GlyphId =
  | 'pause'
  | 'play'
  | 'close'
  | 'back'
  | 'forward'
  | 'up'
  | 'down'
  | 'steady'
  | 'menu'
  | 'lens'
  | 'undo'
  | 'tick'
  | 'cross'
  | 'plus'
  | 'minus'
  | 'person'
  | 'river'
  | 'feather'
  | 'goal'
  | 'alert'
  | 'note'
  | 'move'
  | 'more'
  | 'tools'
  | 'demolish'
  | 'map';

/** Each sign on a 24 by 24 grid. Lines take the text colour; `fill` marks shapes that are filled with it. */
const SHAPES: Record<GlyphId, ComponentChildren> = {
  pause: (
    <>
      <rect x="6" y="5" width="4" height="14" rx="1" class="fill" />
      <rect x="14" y="5" width="4" height="14" rx="1" class="fill" />
    </>
  ),
  play: <path d="M8 5 L19 12 L8 19 Z" class="fill" />,
  close: <path d="M6 6 L18 18 M18 6 L6 18" />,
  back: <path d="M14 5 L7 12 L14 19 M7 12 H19" />,
  forward: <path d="M9 5 L16 12 L9 19" />,
  up: <path d="M12 19 V6 M6 11 L12 5 L18 11" />,
  down: <path d="M12 5 V18 M6 13 L12 19 L18 13" />,
  steady: <path d="M5 12 H19" />,
  menu: <path d="M5 7 H19 M5 12 H19 M5 17 H19" />,
  // Three sheets laid over one another: the map seen through a lens.
  lens: <path d="M12 4 L20 8.5 L12 13 L4 8.5 Z M4 12.5 L12 17 L20 12.5 M4 16 L12 20.5 L20 16" />,
  undo: <path d="M9 5 L4 10 L9 15 M4 10 H14 a5 5 0 0 1 0 10 H10" />,
  tick: <path d="M5 13 L10 18 L19 6" />,
  cross: <path d="M6 6 L18 18 M18 6 L6 18" />,
  plus: <path d="M12 5 V19 M5 12 H19" />,
  minus: <path d="M5 12 H19" />,
  person: (
    <>
      <circle cx="12" cy="7" r="3.2" class="fill" />
      <path d="M5.5 20 C5.5 14.5 8.5 12.5 12 12.5 C15.5 12.5 18.5 14.5 18.5 20 Z" class="fill" />
    </>
  ),
  river: (
    <path d="M3 8 C6 5 9 11 12 8 S18 5 21 8 M3 13 C6 10 9 16 12 13 S18 10 21 13 M3 18 C6 15 9 21 12 18 S18 15 21 18" />
  ),
  // The feather of Ma'at.
  feather: (
    <path d="M12 21 V8 M12 3 C17 5 17.5 12 12 17 C6.5 12 7 5 12 3 Z M12 9 L15 7 M12 12 L15.5 10 M12 9 L9 7 M12 12 L8.5 10" />
  ),
  // A standard on a pole: something to reach.
  goal: <path d="M7 21 V4 M7 5 H18 L15 9 L18 13 H7" />,
  alert: (
    <>
      <path d="M12 4 L21 20 H3 Z" />
      <path d="M12 10 V14.5" />
      <circle cx="12" cy="17.2" r="0.9" class="fill" />
    </>
  ),
  note: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11 V16.5" />
      <circle cx="12" cy="7.8" r="0.9" class="fill" />
    </>
  ),
  move: (
    <path d="M12 3 V21 M3 12 H21 M9 6 L12 3 L15 6 M9 18 L12 21 L15 18 M6 9 L3 12 L6 15 M18 9 L21 12 L18 15" />
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.8" class="fill" />
      <circle cx="12" cy="12" r="1.8" class="fill" />
      <circle cx="18.5" cy="12" r="1.8" class="fill" />
    </>
  ),
  // A hoe: the tool behind every field, dike and canal.
  tools: <path d="M6 20 L16 6 M12.5 4.5 L19.5 9.5 L17.5 12 L13 9" />,
  demolish: <path d="M4 20 H20 M6 20 V13 L9 10 L11 14 L14 9 L18 13 V20 M15 4 L18 7 M18 4 L15 7" />,
  map: <path d="M4 6 L9 4 L15 6 L20 4 V18 L15 20 L9 18 L4 20 Z M9 4 V18 M15 6 V20" />,
};

export interface GlyphProps {
  id: GlyphId;
  /** Side in CSS pixels; 24 if left out. */
  size?: number;
  class?: string;
}

/** One of the interface's signs. It takes the colour of the text around it. */
export function Glyph({ id, size = 24, class: className }: GlyphProps) {
  return (
    <svg
      class={className ? `glyph ${className}` : 'glyph'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES[id]}
    </svg>
  );
}
