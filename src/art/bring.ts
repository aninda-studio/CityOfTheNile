// SPDX-License-Identifier: GPL-3.0-or-later
//
// Brings the files that the game fetches while it runs: pictures, grounds, bodies and voices. On a bad line a
// request can hang, without an answer and without an error, for as long as the browser likes. Each store has only a
// few requests under way at a time, so a few that hang would hold up everything behind them. Therefore: when nothing
// has come over the line for a while, whoever still waits is given up, and the store asks again or does without.

/** The line is listened to at every beat of so many milliseconds. */
const BEAT_MS = 1000;
/**
 * After so many beats without a single byte the line is taken for dead. Counted in beats and not by the clock, because
 * a phone that has slept for an hour has not waited for an hour. And it is the line that is judged, not the one request:
 * on a slow line a request may stand in the browser's own queue for longer than this while others are served.
 */
const SILENT_BEATS = 20;

/** The requests under way, and for how many beats nothing has come for any of them. */
const under = new Map<AbortController, number>();
let beating: ReturnType<typeof setInterval> | null = null;

function beat(): void {
  for (const [request, silent] of under) {
    if (silent + 1 >= SILENT_BEATS) request.abort();
    else under.set(request, silent + 1);
  }
}

/** Something has come, for whomever: the line is alive. */
function heard(): void {
  for (const request of under.keys()) under.set(request, 0);
}

function begin(request: AbortController): void {
  under.set(request, 0);
  beating ??= setInterval(beat, BEAT_MS);
}

function end(request: AbortController): void {
  under.delete(request);
  if (under.size > 0 || beating === null) return;
  clearInterval(beating);
  beating = null;
}

/**
 * Whether the service worker answers. It hands over a file in one piece when it has the whole of it, so that from
 * here a slow line looks like a dead one; it listens to the line itself, by the same rule (scripts/service-worker/sw.js).
 */
const behindWorker = (): boolean => typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller;

/** Reads an answer piece by piece, so that it is noticed when the pieces cease to come. */
async function whole(answer: Response): Promise<Blob> {
  const reader = answer.body?.getReader();
  if (!reader) return answer.blob();
  const pieces: BlobPart[] = [];
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    pieces.push(next.value);
    heard();
  }
  return new Blob(pieces, { type: answer.headers.get('content-type') ?? '' });
}

/**
 * The contents of a file of the game, by its path in `public/`; null when there is no such file. Rejects when it did not
 * come, whatever the reason: then it may be asked for again.
 */
export async function bring(path: string): Promise<Blob | null> {
  const request = new AbortController();
  if (!behindWorker()) begin(request);
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}${path}`, { signal: request.signal });
    heard();
    if (answer.status === 404 || answer.status === 410) return null;
    if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
    return await whole(answer);
  } finally {
    end(request);
  }
}
