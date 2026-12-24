// SPDX-License-Identifier: GPL-3.0-or-later
import { it } from 'vitest';
import { buildingView, hudView } from '../../../src/core/selectors';
import { runTown } from './town-player';

it('probe', () => {
  const FROM = Number(process.env.FROM ?? 400);
  const TO = Number(process.env.TO ?? 800);
  const EVERY = Number(process.env.EVERY ?? 30);
  runTown({
    years: Math.ceil(TO / 365),
    difficulty: 'standard',
    eachDay: (s, ctx, day) => {
      if (day < FROM || day > TO || day % EVERY !== 0) return;
      const h = hudView(s, ctx);
      const adv: Record<string, number> = {};
      for (const b of s.buildings) {
        const v = buildingView(s, ctx, b.id);
        const k = v?.advice?.key;
        if (k) adv[`${b.type}:${k.replace('line.advice', '')}`] = (adv[`${b.type}:${k.replace('line.advice', '')}`] ?? 0) + 1;
      }
      const lv = [0, 0, 0, 0, 0];
      for (const b of s.buildings) if (b.type === 'house' && b.built >= 1) lv[(b.level ?? 1) - 1] += 1;
      console.log(`d${s.day} p${s.people}+${s.homeless} fd${h.foodDays} gr${s.stock.grain | 0} fi${s.stock.fish | 0} ve${s.stock.vegetables | 0} ra${s.stock.rations | 0} po${s.stock.pottery | 0} li${s.stock.linen | 0} homes${lv.join('/')} lab${JSON.stringify(Object.values(s.labour.assigned).map((x) => Math.round(x)))}/${JSON.stringify(Object.values(s.labour.demand).map((x) => Math.round(x)))} ${JSON.stringify(adv)}`);
    },
  });
});
