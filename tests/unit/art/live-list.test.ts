// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living bodies as the workshop wrote them (art/blender/figures.py): does the list
// (src/art/live.json) fit the files in public/art/live, and can the graphics chip draw what they hold?
// Docs: src/art/live-types.ts and docs/design/notes/living-town.md, Contract 2.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import listFile from '../../../src/art/live.json';
import coatsFile from '../../../src/art/live-coats.json';
import type { ActEntry, LiveList, ModelEntry, SetEntry, Span } from '../../../src/art/live-types';
import { hullOf } from '../../../src/life/kinds/boats';
import { PEOPLE } from '../../../src/life/kinds/people';

interface Coat {
  readonly name: string;
  readonly colours: readonly string[];
  readonly pied: number;
  readonly common: number;
  readonly missions: readonly number[];
}

const LIST = listFile as unknown as LiveList;
const COATS = coatsFile as unknown as { v: number; kinds: Record<string, readonly Coat[]> };
const SETS = Object.entries(LIST.sets) as [string, SetEntry][];
const HEX = /^#[0-9a-f]{6}$/;
const POINT = 16;
/** A tile is so many metres wide. */
const METRES = 4.6;
const TEXEL = 8;

const FILES = new Map(
  SETS.map(([name, set]) => {
    const bytes = readFileSync(new URL(`../../../public/${set.file}`, import.meta.url));
    return [name, bytes] as const;
  }),
);

function bytesOf(name: string): Buffer {
  const bytes = FILES.get(name);
  if (!bytes) throw new Error(`no file for ${name}`);
  return bytes;
}

/** A 16-bit float, as the poses are kept. */
function half(v: number): number {
  const sign = v & 0x8000 ? -1 : 1;
  const power = (v >> 10) & 31;
  const rest = v & 1023;
  if (power === 31) return rest ? Number.NaN : sign * Number.POSITIVE_INFINITY;
  return sign * (power ? 2 ** (power - 15) * (1 + rest / 1024) : 2 ** -14 * (rest / 1024));
}

function models(set: SetEntry): [string, ModelEntry][] {
  return Object.entries(set.models);
}

/** The near body and, where there is one, the far body. */
function spans(model: ModelEntry): [string, Span][] {
  return model.far
    ? [
        ['near', model.near],
        ['far', model.far],
      ]
    : [['near', model.near]];
}

describe('the list of living bodies', () => {
  it('is of the form the game reads, and small enough', () => {
    expect(LIST.v).toBe(2);
    expect(SETS.length).toBeGreaterThan(0);
    let all = 0;
    for (const [name, set] of SETS) {
      expect(['people', 'beasts', 'boats', 'things']).toContain(name);
      expect(set.file).toBe(`art/live/${name}.bin`);
      all += bytesOf(name).length;
    }
    expect(all).toBeLessThanOrEqual(4_000_000);
  });

  it.each(SETS)('%s: the mark is that of the file, so nobody is served an old one', (name, set) => {
    const sum = createHash('sha1').update(bytesOf(name)).digest('hex');
    expect(set.mark).toBe(sum.slice(0, 8));
  });

  it.each(SETS)('%s: points, triangles and poses lie inside the file, one after another', (name, set) => {
    const parts = [
      [set.points[0], set.points[1] * POINT, 4],
      [set.indices[0], set.indices[1] * 2, 2],
      [set.poses[0], set.poses[1] * TEXEL, 8],
    ] as const;
    let end = 0;
    for (const [at, long, step] of parts) {
      expect(at % step).toBe(0);
      expect(at).toBeGreaterThanOrEqual(end);
      end = at + long;
    }
    expect(end).toBeLessThanOrEqual(bytesOf(name).length);
    for (const c of set.colours) expect(c).toMatch(HEX);
  });
});

describe.each(SETS)('the bodies of %s', (name, set) => {
  it.each(models(set))('%s can be drawn', (id, model) => {
    const file = bytesOf(name);
    const rig = set.rigs[model.rig];
    if (!rig) throw new Error(`${id}: no skeleton ${model.rig}`);
    for (const [which, [first, count, from, indices]] of spans(model)) {
      expect(first + count, which).toBeLessThanOrEqual(set.points[1]);
      expect(from + indices, which).toBeLessThanOrEqual(set.indices[1]);
      expect(indices % 3).toBe(0);
      expect(indices / 3, which).toBeLessThanOrEqual(name === 'boats' ? 2500 : 700);
      let most = 0;
      for (let i = 0; i < indices; i++) {
        most = Math.max(most, file.readUInt16LE(set.indices[0] + (from + i) * 2));
      }
      expect(most, which).toBe(count - 1);
      let bone = 0;
      let part = 0;
      let offLength = 0;
      let lowShade = 127;
      let lowWind = 0;
      for (let i = first; i < first + count; i++) {
        const at = set.points[0] + i * POINT;
        lowWind = Math.min(lowWind, file.readInt16LE(at + 6));
        const n = Math.hypot(file.readInt8(at + 8), file.readInt8(at + 9), file.readInt8(at + 10));
        offLength = Math.max(offLength, Math.abs(n / 127 - 1));
        lowShade = Math.min(lowShade, file.readInt8(at + 11));
        bone = Math.max(bone, file.readUInt8(at + 12), file.readUInt8(at + 13));
        part = Math.max(part, file.readUInt8(at + 15));
      }
      expect(bone, which).toBeLessThan(rig.bones.length);
      expect(part, which).toBeLessThan(4 + set.colours.length);
      expect(offLength, which).toBeLessThan(0.03);
      expect(lowShade, which).toBeGreaterThanOrEqual(0);
      expect(lowWind, which).toBeGreaterThanOrEqual(0);
    }
  });

  it.each(models(set).filter(([, m]) => m.kind === 'body'))('%s is seen from outside', (_id, model) => {
    // The space inside a closed skin, summed over its triangles, is above nought when all of them turn the right way.
    const file = bytesOf(name);
    const [first, , from, indices] = model.near;
    const place = (i: number): [number, number, number] => {
      const p = first + file.readUInt16LE(set.indices[0] + (from + i) * 2);
      const at = set.points[0] + p * POINT;
      return [file.readInt16LE(at), file.readInt16LE(at + 2), file.readInt16LE(at + 4)];
    };
    let space = 0;
    for (let i = 0; i < indices; i += 3) {
      const a = place(i);
      const b = place(i + 1);
      const c = place(i + 2);
      space +=
        a[0] * (b[1] * c[2] - b[2] * c[1]) +
        a[1] * (b[2] * c[0] - b[0] * c[2]) +
        a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
    expect(space).toBeGreaterThan(0);
  });
});

describe('the bodies of people', () => {
  const set = LIST.sets.people as SetEntry;
  const file = bytesOf('people');
  const bodies = models(set).filter(([, model]) => model.kind === 'body');
  /** The points of a body: their height above the ground in tiles, and the bones on which each hangs. */
  const pointsOf = ([first, count]: Span): { high: number; bones: number[] }[] =>
    Array.from({ length: count }, (_, k) => {
      const at = set.points[0] + (first + k) * POINT;
      const share = file.readUInt8(at + 14);
      const bones = [
        ...(share > 8 ? [file.readUInt8(at + 12)] : []),
        ...(share < 247 ? [file.readUInt8(at + 13)] : []),
      ];
      return { high: (file.readInt16LE(at + 4) / 32767) * set.reach, bones };
    });

  it.each(bodies)('%s has both arms and both legs, from near and from afar', (id, model) => {
    const names = set.rigs[model.rig]?.bones ?? [];
    expect(names).toHaveLength(17);
    for (const [which, span] of spans(model)) {
      const bare = new Set(names);
      for (const { bones } of pointsOf(span)) for (const bone of bones) bare.delete(names[bone] ?? '');
      // Whoever has wrapped a cloak round them keeps the arms in it.
      const inTheCloak = /cloaked/.test(id) ? names.filter((bone) => /^(arm|fore|hand)/.test(bone)) : [];
      expect([...bare].sort(), `${id}, ${which}`).toEqual(inTheCloak.sort());
    }
  });

  it('are as tall as the bones from the graves say, women shorter than men', () => {
    const tall = (id: string): number =>
      Math.max(...pointsOf((set.models[id] as ModelEntry).near).map((p) => p.high)) * METRES;
    const middle = (kind: string): number => {
      const [small, large] = PEOPLE.find((k) => k.name === kind)?.size ?? [0, 0];
      return (small + large) / 2;
    };
    // The averages of men and of women in docs/research/visual/people-animals.md, part 1.
    const man = tall('worker') * middle('man');
    expect(man).toBeGreaterThan(1.61);
    expect(man).toBeLessThan(1.68);
    const woman = tall('worker') * middle('woman');
    expect(woman).toBeGreaterThan(1.5);
    expect(woman).toBeLessThan(1.54);
  });
});

describe.each(SETS)('the movements of %s', (name, set) => {
  it.each(Object.entries(set.rigs))('%s: every moment is sound', (_id, rig) => {
    const file = bytesOf(name);
    expect(Object.keys(rig.acts)).toContain('stand');
    expect(new Set(rig.bones).size).toBe(rig.bones.length);
    const wide = rig.bones.length * 2;
    for (const [act, entry] of Object.entries(rig.acts) as [string, ActEntry][]) {
      const [at, moments, stride, ms, once] = entry;
      expect(moments, act).toBeGreaterThan(0);
      expect(at + moments * wide, act).toBeLessThanOrEqual(set.poses[1]);
      // It goes by the ground it covers or by the clock, never by both.
      expect(stride > 0, act).toBe(ms === 0);
      let offLength = 0;
      let leastAlike = 1;
      let farthest = 0;
      const turning = (moment: number, bone: number): number[] => {
        const byte = set.poses[0] + (at + moment * wide + bone * 2 + 1) * TEXEL;
        return [0, 2, 4, 6].map((o) => half(file.readUInt16LE(byte + o)));
      };
      for (let bone = 0; bone < rig.bones.length; bone++) {
        let before = once ? undefined : turning(moments - 1, bone);
        for (let m = 0; m < moments; m++) {
          const q = turning(m, bone);
          offLength = Math.max(offLength, Math.abs(Math.hypot(...q) - 1));
          if (before) {
            const b = before;
            leastAlike = Math.min(
              leastAlike,
              q.reduce((sum, v, k) => sum + v * (b[k] ?? 0), 0),
            );
          }
          before = q;
          const byte = set.poses[0] + (at + m * wide + bone * 2) * TEXEL;
          for (const o of [0, 2, 4]) {
            farthest = Math.max(farthest, Math.abs(half(file.readUInt16LE(byte + o))));
          }
        }
      }
      expect(offLength, act).toBeLessThan(0.01);
      // Neighbours keep their sign, and the last leads to the first: a straight blend never turns the long way round.
      expect(leastAlike, act).toBeGreaterThan(0);
      expect(farthest, act).toBeLessThan(set.reach * 2);
    }
  });
});

describe('the coats', () => {
  const bodies = new Set(SETS.flatMap(([, set]) => Object.keys(set.models)));

  it('are of the form agreed', () => {
    expect(COATS.v).toBe(1);
  });

  it.each(Object.entries(COATS.kinds))(
    '%s: four colours each, and shares that make a whole herd in every age it is worn in',
    (kind, coats) => {
      expect(bodies).toContain(kind);
      expect(new Set(coats.map((c) => c.name)).size).toBe(coats.length);
      const shares = new Map<number, number>();
      for (const c of coats) {
        expect(c.colours).toHaveLength(4);
        for (const colour of c.colours) expect(colour).toMatch(HEX);
        expect(c.pied).toBeGreaterThanOrEqual(0);
        expect(c.pied).toBeLessThanOrEqual(1);
        expect(c.common).toBeGreaterThan(0);
        expect(c.missions.length).toBeGreaterThan(0);
        for (const m of c.missions) {
          expect(m >= 1 && m <= 8 && Number.isInteger(m)).toBe(true);
          shares.set(m, (shares.get(m) ?? 0) + c.common);
        }
      }
      for (const [m, all] of shares) expect(all, `mission ${m}`).toBeCloseTo(1, 2);
    },
  );
});

describe('the places of the crews', () => {
  const boats = LIST.sets.boats as SetEntry;
  const file = bytesOf('boats');
  const hulls = models(boats).filter(([, model]) => model.kind === 'body');
  const seatsOf = (model: ModelEntry, ...roles: string[]) =>
    (model.seats ?? []).filter(([role]) => roles.includes(role));
  /** What a man can do aboard, and the act of the people with which he does it. */
  const DOES: Readonly<Record<string, string>> = {
    row: 'row',
    paddle: 'paddle',
    'paddle-left': 'paddle-left',
    steer: 'steer',
    'steer-left': 'steer-left',
    helm: 'helm',
    helms: 'helms',
    pole: 'pole',
    fish: 'angle',
    look: 'sound',
    haul: 'haul',
    roof: 'braces',
    deck: 'sit',
    cargo: 'stand',
    lie: 'sleep',
    cabin: 'sleep',
    // On these one only sets foot: beside the deck house, and before its door.
    corner: 'stand',
    door: 'stand',
  };
  /** Somebody asleep, from his feet to his head: so far to the right of where he stood, and from there to there before it. */
  const SLEEPER = [
    [-0.155, 0.03, 0.06],
    [-0.1, 0.015, 0.08],
    [-0.045, -0.03, 0.1],
    [0, -0.03, 0.09],
    [0.06, -0.02, 0.084],
    [0.1, -0.005, 0.061],
    [0.16, 0.022, 0.075],
  ] as const;
  const LIES_HIGH = 0.09;

  /** Where her rope is made fast, where one steps on board, and where a plank from the bank lies. */
  const ON_THE_RAIL: readonly string[] = ['tie', 'over', 'plank'];

  type Corner = readonly [ahead: number, side: number, high: number];

  /** How high the surfaces of a hull are over a point of it, from the keel up. Her oars, which move, do not count. */
  function levelsOf(model: ModelEntry): (ahead: number, side: number) => number[] {
    const [first, , from, indices] = model.near;
    const bones = boats.rigs[model.rig]?.bones ?? [];
    const faces: [Corner, Corner, Corner][] = [];
    for (let i = 0; i < indices; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => {
        const point = first + file.readUInt16LE(boats.indices[0] + (from + i + k) * 2);
        const at = boats.points[0] + point * POINT;
        const [ahead, side, high] = [0, 2, 4].map((o) => (file.readInt16LE(at + o) / 32767) * boats.reach);
        return { moves: bones[file.readUInt8(at + 12)] !== 'root', corner: [ahead, side, high] as unknown };
      });
      if (!a || !b || !c || a.moves || b.moves || c.moves) continue;
      faces.push([a.corner as Corner, b.corner as Corner, c.corner as Corner]);
    }
    return (x, y) =>
      faces
        .flatMap(([a, b, c]) => {
          const all = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
          if (Math.abs(all) < 1e-9) return [];
          const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / all;
          const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / all;
          return Math.min(u, v, 1 - u - v) < -1e-6 ? [] : [u * a[2] + v * b[2] + (1 - u - v) * c[2]];
        })
        .sort((p, q) => p - q);
  }

  /** Tiles from a point to the nearest surface over or under it. */
  const offDeck = (levels: readonly number[], high: number): number =>
    Math.min(...levels.map((level) => Math.abs(level - high)));

  it('there are ten boats', () => {
    expect(hulls.map(([name]) => name).sort()).toEqual(
      'boat boat-m7 boat-m8 canoe crescent ship ship-m3 ship-m7 ship-m8 skiff'.split(' '),
    );
  });

  it.each(hulls)('%s: each place lies on the deck, and the people have the act for it', (_name, model) => {
    const acts = LIST.sets.people?.rigs.adult?.acts ?? {};
    const [length, breadth] = model.box;
    const levels = levelsOf(model);
    expect(model.seats?.length).toBeGreaterThan(2);
    for (const [role, ahead, side, height] of model.seats ?? []) {
      // What lies on her rail and not on her deck: these have tests of their own below.
      if (ON_THE_RAIL.includes(role)) continue;
      expect(Object.keys(DOES)).toContain(role);
      expect(Object.keys(acts)).toContain(DOES[role]);
      expect(Math.abs(ahead)).toBeLessThan(length / 2);
      expect(Math.abs(side)).toBeLessThan(breadth / 2);
      // Six centimetres: no foot sinks in farther than that or stands higher above the planks.
      expect(offDeck(levels(ahead, side), height), `${role} ${ahead} ${side}`).toBeLessThan(0.013);
      expect(height).toBeGreaterThan(0.02);
      // He who has the yard's ropes stands on the deck house, over the others' heads.
      if (role === 'roof') expect(height).toBeGreaterThan(0.25);
    }
  });

  const moored = hulls.filter(([name]) => name !== 'skiff');

  it.each(moored)('%s: the rope that holds her is made fast at her bow', (_name, model) => {
    const ties = seatsOf(model, 'tie');
    expect(ties.length).toBe(1);
    for (const [, ahead, side, height] of ties) {
      // Before everybody's place, also before that of the look-out at the bow.
      for (const [role, at] of model.seats ?? [])
        if (role !== 'tie') expect(ahead).toBeGreaterThan(at + (role === 'over' ? 0 : 0.1));
      expect(side).toBe(0);
      expect(offDeck(levelsOf(model)(ahead, side), height)).toBeLessThan(0.013);
    }
  });

  it.each(hulls)('%s: one steps on board over her rail, at the bow', (name, model) => {
    const levels = levelsOf(model);
    const over = seatsOf(model, 'over');
    // The prow of the crescent curls up high above a man's head: there one comes in on either side of it.
    expect(over.map(([, , side]) => Math.sign(side))).toEqual(name === 'crescent' ? [1, -1] : [0]);
    for (const [, ahead, side, height] of over) {
      expect(ahead).toBe(over[0]?.[1]);
      expect(Math.abs(side)).toBeCloseTo(Math.abs(over[0]?.[2] ?? 0), 5);
      expect(offDeck(levels(ahead, side), height), `${ahead} ${side}`).toBeLessThan(0.013);
      // Nothing of her stands in his way there up to a man's head.
      expect(levels(ahead, side).filter((level) => level > height + 0.013 && level < height + 0.33)).toEqual(
        [],
      );
      if (name === 'crescent') continue;
      // Everybody who works or lies on board has his place behind it.
      for (const [role, at] of model.seats ?? [])
        if (!ON_THE_RAIL.includes(role)) expect(ahead, role).toBeGreaterThan(at + 0.05);
    }
  });

  it.each(hulls.filter(([, model]) => seatsOf(model, 'cabin').length > 0))(
    '%s: a plank from the bank finds her rail, on either side',
    (_name, model) => {
      const levels = levelsOf(model);
      const [right, left, ...more] = seatsOf(model, 'plank');
      if (!right || !left) throw new Error('no place for a plank');
      expect(more).toEqual([]);
      expect(right[2]).toBeGreaterThan(0.1);
      expect(left).toEqual([left[0], right[1], -right[2], right[3], -right[4]]);
      for (const [, ahead, side, height] of [right, left]) {
        expect(offDeck(levels(ahead, side), height), `${side}`).toBeLessThan(0.013);
        // It is her outermost board: just beside it there is nothing of her any more at that height.
        const beside = levels(ahead, side + Math.sign(side) * 0.05);
        expect(beside.filter((level) => level > height - 0.03)).toEqual([]);
      }
    },
  );

  it.each(moored)(
    '%s: whoever sleeps on deck lies on the planks from head to feet, in nobody and in no wall',
    (_name, model) => {
      const levels = levelsOf(model);
      const beds = seatsOf(model, 'lie');
      expect(beds.length).toBeGreaterThan(1);
      const bodies = beds.map(([, ahead, side, height, turn, rise = 0]) => {
        expect(Math.abs(turn)).toBe(90);
        const q = Math.sign(turn);
        // He faces the rail or the middle of the deck, and lies along it.
        return SLEEPER.map(([right, from, to]) => {
          const ax = ahead - q * right;
          const floor = height + (ax - ahead) * Math.tan((rise * Math.PI) / 180);
          for (const before of [from, (from + to) / 2, to]) {
            const at = side + q * before;
            const over = levels(ax, at);
            const where = `${ahead} ${side}: ${ax.toFixed(3)} ${at.toFixed(3)}`;
            expect(offDeck(over, floor), where).toBeLessThan(0.013);
            expect(
              over.filter((z) => z > floor + 0.013 && z < floor + LIES_HIGH),
              where,
            ).toEqual([]);
          }
          const [a, b] = [side + q * from, side + q * to];
          return { ahead: ax, from: Math.min(a, b), to: Math.max(a, b) };
        });
      });
      for (const [k, a] of bodies.entries())
        for (const b of bodies.slice(k + 1))
          for (const p of a)
            for (const r of b)
              if (Math.abs(p.ahead - r.ahead) < 0.02)
                expect(Math.max(p.from, r.from), `${p.ahead}`).toBeGreaterThan(Math.min(p.to, r.to));
    },
  );

  it.each(hulls.filter(([, model]) => seatsOf(model, 'cabin').length > 0))(
    '%s: whoever sleeps in the deck house has its floor under him and its roof above',
    (_name, model) => {
      const levels = levelsOf(model);
      for (const [, ahead, side, height, turn] of seatsOf(model, 'cabin')) {
        expect(Math.abs(turn)).toBe(90);
        for (const along of [-0.12, 0, 0.12])
          expect(offDeck(levels(ahead + along, side), height)).toBeLessThan(0.03);
        expect(Math.max(...levels(ahead, side))).toBeGreaterThan(height + 0.15);
      }
    },
  );

  const housed = hulls.filter(([, model]) => seatsOf(model, 'corner').length > 0);

  it('the game knows how far their yards reach out to each side, and which of them have a mast', () => {
    for (const [name] of hulls) {
      const { yard, mast } = hullOf({ name });
      const sail = boats.models[`${name}-sail`];
      expect([name, mast > 0]).toEqual([name, sail !== undefined]);
      expect(yard, name).toBeCloseTo((sail?.box[1] ?? 0) / 2, 2);
    }
  });

  it('the five large boats have a house on deck, the small ones none', () => {
    expect(housed.map(([name]) => name).sort()).toEqual('crescent ship ship-m3 ship-m7 ship-m8'.split(' '));
  });

  it.each(housed)('%s: one gets past the house on either side, and to its door', (_name, model) => {
    const levels = levelsOf(model);
    const [front, back] = seatsOf(model, 'corner');
    if (!front || !back) throw new Error('no way past the house');
    // Up to a man's head nothing stands over the planks where he goes.
    const isFree = (ahead: number, side: number): boolean => {
      const all = levels(ahead, side);
      const high = front[3] + ((back[3] - front[3]) * (front[1] - ahead)) / (front[1] - back[1]);
      const deck = all.reduce((a, b) => (Math.abs(a - high) < Math.abs(b - high) ? a : b));
      return !all.some((level) => level > deck + 0.03 && level < deck + 0.33);
    };
    expect(front[2]).toBeCloseTo(back[2], 5);
    for (let k = 0; k <= 40; k++) {
      const ahead = front[1] + ((back[1] - front[1]) * k) / 40;
      for (const side of [-front[2], front[2]]) expect(isFree(ahead, side), `${ahead} ${side}`).toBe(true);
    }
    // Between the beds and the door there is no wall; the door stands before the first bed or behind the last.
    const doors = seatsOf(model, 'door');
    const cabin = seatsOf(model, 'cabin');
    expect(doors.length).toBe(Math.ceil(cabin.length / (doors.length > 1 ? 2 : cabin.length)));
    for (const [, ahead, side] of doors) {
      expect(side).toBe(0);
      expect(ahead).toBeLessThanOrEqual(front[1] + 1e-6);
      expect(ahead).toBeGreaterThanOrEqual(back[1] - 1e-6);
    }
  });

  it.each(hulls)('%s: a rower for each oar, looking back; and somebody who steers', (_name, model) => {
    const seats = model.seats ?? [];
    const oars = (boats.rigs[model.rig]?.bones ?? []).filter((bone) => bone.startsWith('oar'));
    const rowers = seats.filter(([role]) => role === 'row');
    expect(rowers.length).toBe(oars.length);
    for (const [, , , , turn] of rowers) expect(turn).toBe(180);
    expect(seatsOf(model, 'steer', 'steer-left', 'helm', 'helms', 'pole').length).toBeGreaterThan(0);
  });
});
