// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the page has the service worker keep the pictures (src/app/install.ts): lot after lot, and on a bad line again
// after a while. What the worker does with a lot is tested in scripts/ci/service-worker.test.ts.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keepPictures } from '../../../src/app/install';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Lets the worker answer these numbers one after the other, and tells how often it has been asked. */
function answering(...left: number[]) {
  const seen = { asked: 0, done: false };
  const next = async () => left[Math.min(seen.asked++, left.length - 1)] as number;
  keepPictures(next).then(() => (seen.done = true));
  return seen;
}
const seconds = (n: number) => vi.advanceTimersByTimeAsync(n * 1000);

it('has lot after lot kept until nothing is left', async () => {
  const seen = answering(80, 40, 0);
  await seconds(0);
  expect(seen).toEqual({ asked: 1, done: false });
  await seconds(10);
  expect(seen).toEqual({ asked: 3, done: true });
  await seconds(1000);
  expect(seen.asked).toBe(3);
});

it('tries again after a minute when a file did not come, and goes on from there', async () => {
  const seen = answering(80, -1, 40, 0);
  await seconds(30);
  expect(seen.asked).toBe(2);
  await seconds(60);
  expect(seen).toEqual({ asked: 4, done: true });
});

it('leaves the rest to the next visit when it fails again and again', async () => {
  const seen = answering(-1);
  await seconds(3600);
  expect(seen).toEqual({ asked: 5, done: true });
});
