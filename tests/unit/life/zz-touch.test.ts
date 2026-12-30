import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { deserialize } from '../../../src/core/save';
import { makeContext } from '../../../src/core/state';
import { isBoat, overlap, river, Year } from './river';
import { openTown } from './towns';

// Who touches whom on a river, over several starts.
const S = process.env.S as string;
const TOWN = process.env.TOWN ?? 'm5';
it('touches', () => {
  const out = `${S}/zz-touch-${TOWN}${process.env.TAG ?? ''}.txt`;
  writeFileSync(out, '');
  for (const seed of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) {
    let t: any;
    if (/^m[58]$/.test(TOWN)) t = openTown(TOWN as 'm5');
    else {
      const state = deserialize(readFileSync(`${S}/towns2/${TOWN}.json`, 'utf8'), CONTENT) as never;
      t = { state, ctx: makeContext(CONTENT, state) };
    }
    t.state.seed = seed;
    const r = river(t, Number(process.env.HOUR ?? 8));
    const { town } = r.life;
    const year = new Year(r.life);
    let s = 0;
    const over = new Map<string, { from: number; to: number; deep: number; where: string }>();
    r.pass(Number(process.env.SECS ?? 700), (dt) => {
      s += dt;
      year.look(dt);
      const boats = town.beings.filter((me) => isBoat(me) && !me.hidden && me.y > 1.5 && me.y < town.land.h - 1.5);
      for (const [k, a] of boats.entries())
        for (const b of boats.slice(k + 1)) {
          const o = overlap(a, b);
          if (o < 0.04) continue;
          const name = `${a.company.sort.name}-${a.company.site}/${b.company.sort.name}-${b.company.site}`;
          const e = over.get(name);
          const where = `${(a.company as any).phase} ${a.x.toFixed(1)},${a.y.toFixed(1)} hd${((a.heading * 180) / Math.PI).toFixed(0)} | ${(b.company as any).phase} ${b.x.toFixed(1)},${b.y.toFixed(1)} hd${((b.heading * 180) / Math.PI).toFixed(0)} day ${town.day.toFixed(0)} lvl ${town.land.cubits.toFixed(1)}`;
          if (e && s - e.to < 3) {
            e.to = s;
            if (o > e.deep) Object.assign(e, { deep: o, where });
          } else {
            if (e) appendFileSync(out, `   ${name} ${e.from.toFixed(0)}-${e.to.toFixed(0)} deep ${e.deep.toFixed(2)} ${e.where}\n`);
            over.set(name, { from: s, to: s, deep: o, where });
          }
        }
    });
    for (const [name, e] of over) appendFileSync(out, `   ${name} ${e.from.toFixed(0)}-${e.to.toFixed(0)} deep ${e.deep.toFixed(2)} ${e.where}\n`);
    appendFileSync(out, `${TOWN} seed ${seed}: touch ${year.touch.toFixed(2)} touching ${year.touching.toFixed(1)} toiling ${year.toiling.toFixed(1)} crossed ${year.crossed} jump ${year.jump.toFixed(2)} spin ${year.spin.toFixed(2)} aground ${year.aground} empty ${year.empty.toFixed(1)}\n`);
  }
}, 300_000);
