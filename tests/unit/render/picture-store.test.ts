// SPDX-License-Identifier: GPL-3.0-or-later
//
// The store of photographed pictures: it answers at once, fetches what the map asks for before what was
// ordered for later, survives a missing file, and never keeps more than its budget of memory allows,
// except for what is on the screen. The chip and the network are played by the tests.
import { describe, expect, it } from 'vitest';
import { type Decoded, NoPicture, PictureStore, RISES_MS } from '../../../src/render/pictures';

/** One picture of 30 by 10 pixels takes 1600 bytes with its smaller copies. */
const BYTES = 1600;

class Picture implements Decoded {
  readonly width = 30;
  readonly height = 10;
  closed = 0;
  close(): void {
    this.closed++;
  }
}

/** A store whose fetches are answered by the test, in any order. */
function makeStore(budget = 100 * BYTES) {
  const asked: string[] = [];
  const waiting = new Map<string, { give(p: Picture): void; fail(e: Error): void }>();
  const made: string[] = [];
  const freed: string[] = [];
  let arrivals = 0;
  let time = 0;
  const store = new PictureStore<Picture, string>({
    load: (address) => {
      asked.push(address);
      return new Promise((give, fail) => waiting.set(address, { give, fail }));
    },
    make: (_, address) => {
      made.push(address);
      return `texture of ${address}`;
    },
    free: (kept) => freed.push(kept.replace('texture of ', '')),
    budget,
    arrived: () => arrivals++,
    now: () => time,
  });
  const settle = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };
  return {
    store,
    asked,
    made,
    freed,
    arrivals: () => arrivals,
    wait: (ms: number) => {
      time += ms;
    },
    async give(address: string): Promise<Picture> {
      const picture = new Picture();
      waiting.get(address)?.give(picture);
      waiting.delete(address);
      await settle();
      return picture;
    },
    async fail(address: string, error: Error): Promise<void> {
      waiting.get(address)?.fail(error);
      waiting.delete(address);
      await settle();
    },
    settle,
  };
}

describe('asking for a picture', () => {
  it('answers null until it is there, and fetches it once', async () => {
    const t = makeStore();
    expect(t.store.want('a')).toBeNull();
    expect(t.store.want('a')).toBeNull();
    expect(t.asked).toEqual(['a']);
    expect(t.store.pending).toBe(1);
    const picture = await t.give('a');
    expect(t.store.want('a')).toBe('texture of a');
    expect(t.store.pending).toBe(0);
    expect(t.arrivals()).toBe(1);
    // The decoded picture is let go once the texture has been made from it.
    expect(picture.closed).toBe(1);
  });

  it('does not fetch what it is only asked to show if it is there', () => {
    const t = makeStore();
    expect(t.store.have('a')).toBeNull();
    expect(t.asked).toEqual([]);
  });

  it('puts what the map asks for before what was ordered for later', async () => {
    const t = makeStore();
    void t.store.order(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(t.asked).toEqual(['1', '2', '3', '4', '5', '6']);
    t.store.want('8');
    t.store.want('new');
    await t.give('1');
    await t.give('2');
    expect(t.asked.slice(6)).toEqual(['new', '8']);
    await t.give('3');
    expect(t.asked.slice(8)).toEqual(['7']);
  });
});

describe('ordering pictures beforehand', () => {
  it('is done when each is there or has failed', async () => {
    const t = makeStore();
    let done = false;
    void t.store.order(['a', 'b']).then(() => {
      done = true;
    });
    await t.give('a');
    expect(done).toBe(false);
    await t.fail('b', new NoPicture('b'));
    expect(done).toBe(true);
    expect(t.store.want('a')).toBe('texture of a');
  });

  it('is done at once when all are there', async () => {
    const t = makeStore();
    t.store.want('a');
    await t.give('a');
    let done = false;
    void t.store.order(['a']).then(() => {
      done = true;
    });
    await t.settle();
    expect(done).toBe(true);
  });
});

describe('a picture that comes late', () => {
  it('rises from the moment it comes, and only if the map had asked for it before', async () => {
    const t = makeStore();
    void t.store.order(['ahead', 'late']);
    expect(t.store.want('late')).toBeNull();
    t.wait(1000);
    await t.give('ahead');
    await t.give('late');
    expect(t.store.want('ahead')).not.toBeNull();
    expect([t.store.risen('ahead'), t.store.risen('late')]).toEqual([1, 0]);
    t.wait(RISES_MS / 2);
    expect(t.store.risen('late')).toBe(0.5);
    t.wait(RISES_MS);
    expect(t.store.risen('late')).toBe(1);
  });

  it('is on its way from the moment it is asked for until it is there or has failed once', async () => {
    const t = makeStore();
    expect(t.store.comes('a')).toBe(false);
    t.store.want('a');
    expect(t.store.comes('a')).toBe(true);
    await t.fail('a', new TypeError('broken off'));
    expect(t.store.comes('a')).toBe(false);
    // While it is tried again something has to stand in for it: nobody knows whether it will ever come.
    t.wait(1e6);
    t.store.want('a');
    expect(t.asked).toEqual(['a', 'a']);
    expect(t.store.comes('a')).toBe(false);
    await t.give('a');
    expect(t.store.comes('a')).toBe(false);
  });
});

describe('a line on which nothing comes', () => {
  it('is waited for a quarter of a minute; then the old drawings stand in for all that is still on its way', async () => {
    const t = makeStore();
    const all = ['1', '2', '3', '4', '5', '6', '7', '8'];
    void t.store.order(all);
    expect(t.store.givenUp).toBe(0);
    t.wait(14_000);
    await t.give('1');
    // One has come, so the line is only slow.
    t.wait(14_000);
    expect(t.store.givenUp).toBe(0);
    expect(all.slice(1).every((a) => t.store.comes(a))).toBe(true);
    t.wait(1500);
    expect(t.store.givenUp).toBe(1);
    expect(all.some((a) => t.store.comes(a))).toBe(false);
    // What comes in the end is shown all the same, and the others do not leave their places empty again.
    await t.give('2');
    expect(t.store.want('2')).toBe('texture of 2');
    expect(t.store.comes('3')).toBe(false);
    expect(t.store.givenUp).toBe(1);
  });

  it('is judged afresh for what is asked for later', () => {
    const t = makeStore();
    t.store.want('a');
    t.wait(16_000);
    expect(t.store.givenUp).toBe(1);
    t.store.want('b');
    expect([t.store.comes('a'), t.store.comes('b')]).toEqual([false, true]);
    t.wait(16_000);
    expect(t.store.givenUp).toBe(2);
    expect(t.store.comes('b')).toBe(false);
  });

  it('is not one that is not used: a map that has all it needs waits for nothing', async () => {
    const t = makeStore();
    t.store.want('a');
    await t.give('a');
    t.wait(1e6);
    expect(t.store.givenUp).toBe(0);
    t.store.want('b');
    expect(t.store.givenUp).toBe(0);
    expect(t.store.comes('b')).toBe(true);
  });
});

describe('a picture that does not come', () => {
  it('is not asked for again when there is no such file', async () => {
    const t = makeStore();
    t.store.want('gone');
    await t.fail('gone', new NoPicture('gone'));
    t.wait(1e6);
    expect(t.store.want('gone')).toBeNull();
    expect(t.asked).toEqual(['gone']);
    expect(t.store.pending).toBe(0);
  });

  it('is asked for again after a while when the fetch broke off, but not for ever', async () => {
    const t = makeStore();
    for (let round = 0; round < 8; round++) {
      t.store.want('a');
      await t.fail('a', new TypeError('broken off'));
      expect(t.store.want('a')).toBeNull();
      t.wait(1e6);
    }
    expect(t.asked).toEqual(['a', 'a', 'a', 'a']);
  });

  it('leaves the others alone', async () => {
    const t = makeStore();
    t.store.want('gone');
    t.store.want('a');
    await t.fail('gone', new NoPicture('gone'));
    await t.give('a');
    expect(t.store.want('a')).toBe('texture of a');
  });
});

describe('the memory', () => {
  /** Shows some pictures for one frame. */
  const show = (t: ReturnType<typeof makeStore>, addresses: string[]) => {
    t.store.beginFrame();
    for (const address of addresses) t.store.want(address);
    t.store.endFrame();
  };

  it('is held to the budget by dropping what was shown longest ago', async () => {
    const t = makeStore(2 * BYTES);
    for (const address of ['a', 'b', 'c']) {
      show(t, [address]);
      await t.give(address);
      show(t, [address]);
    }
    expect(t.freed).toEqual(['a']);
    expect(t.store.size).toEqual({ pictures: 2, bytes: 2 * BYTES });
    // What was dropped is fetched again when it is wanted.
    expect(t.store.want('a')).toBeNull();
    expect(t.asked).toEqual(['a', 'b', 'c', 'a']);
  });

  it('never loses what is on the screen, however much that is', async () => {
    const t = makeStore(BYTES);
    show(t, ['a', 'b', 'c']);
    for (const address of ['a', 'b', 'c']) await t.give(address);
    show(t, ['a', 'b', 'c']);
    expect(t.freed).toEqual([]);
    show(t, ['c']);
    expect(t.freed.sort()).toEqual(['a', 'b']);
  });

  it('is not filled up with what was only ordered for later', async () => {
    const t = makeStore(4 * BYTES);
    const order = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
    let done = false;
    void t.store.order(order).then(() => {
      done = true;
    });
    // Six are fetched at once; when three of them fill three quarters of the room, the others are let go.
    for (const address of order.slice(0, 6)) await t.give(address);
    expect(t.asked).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    for (const address of ['g', 'h']) await t.give(address);
    await t.settle();
    expect(t.asked).not.toContain('i');
    expect(t.store.pending).toBe(0);
    expect(done).toBe(true);
    // What the map itself asks for is still fetched.
    expect(t.store.want('i')).toBeNull();
    expect(t.asked).toContain('i');
  });

  it('is given back whole by a reset, and a picture still on its way is not kept', async () => {
    const t = makeStore();
    t.store.want('a');
    t.store.want('late');
    await t.give('a');
    let done = false;
    void t.store.order(['late']).then(() => {
      done = true;
    });
    t.store.reset();
    await t.settle();
    expect(done).toBe(true);
    expect(t.freed).toEqual(['a']);
    expect(t.store.size).toEqual({ pictures: 0, bytes: 0 });
    const late = await t.give('late');
    expect(late.closed).toBe(1);
    expect(t.made).toEqual(['a']);
    expect(t.store.pending).toBe(0);
  });
});
