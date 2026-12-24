// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import {
  adminCapacityOf,
  adminFactor,
  adminLoadOf,
  adminOver,
  checkResearch,
  knowledgePerDay,
  knows,
  research,
  updateKnowledge,
} from '../../../src/core/knowledge';
import { add, addFields, addHome, world } from './helpers2';

describe('administration', () => {
  it('adds the load of finished buildings and of field tiles', () => {
    const w = world();
    add(w, 'storehouse', 0, 10); // 1
    add(w, 'storehouse', 4, 10); // 1
    addHome(w, 8, 10, 4); // 0.25
    add(w, 'granary', 12, 10, { built: 0.5 }); // not finished: nothing
    add(w, 'well', 16, 10); // needs no records
    addFields(w, 20);
    expect(adminLoadOf(w.s, w.ctx)).toBeCloseTo(2.25 + 20 * K.adminFieldLoad);
  });

  it('has a base capacity without scribes', () => {
    const w = world();
    expect(adminCapacityOf(w.s, w.ctx)).toBe(K.adminBase);
  });

  it('gains capacity from each office by its staff and its supply of papyrus', () => {
    const w = world();
    const office = add(w, 'scribes', 0, 0);
    expect(adminCapacityOf(w.s, w.ctx)).toBeCloseTo(K.adminBase + K.adminPerOffice);
    office.staff = 1.5;
    office.buf = 0.5;
    expect(adminCapacityOf(w.s, w.ctx)).toBeCloseTo(K.adminBase + K.adminPerOffice * 0.25);
    add(w, 'scribes', 4, 0);
    expect(adminCapacityOf(w.s, w.ctx)).toBeCloseTo(K.adminBase + K.adminPerOffice * 1.25);
    add(w, 'scribes', 8, 0, { built: 0.8 });
    expect(adminCapacityOf(w.s, w.ctx)).toBeCloseTo(K.adminBase + K.adminPerOffice * 1.25);
  });

  it('keeps the load and capacity of the day in the carry-overs', () => {
    const w = world();
    add(w, 'storehouse', 0, 0);
    add(w, 'scribes', 4, 0);
    updateKnowledge(w.s, w.ctx);
    expect(w.s.acc.adminLoad).toBeCloseTo(1);
    expect(w.s.acc.adminCap).toBeCloseTo(K.adminBase + K.adminPerOffice);
  });

  it('is not over capacity before the first day has been worked out', () => {
    const w = world();
    expect(adminOver(w.s)).toBe(false);
    expect(adminFactor(w.s)).toBe(1);
  });

  it('slows work in step with the overload, up to the largest penalty', () => {
    const w = world();
    w.s.acc.adminCap = 40;
    w.s.acc.adminLoad = 40;
    expect(adminOver(w.s)).toBe(false);
    expect(adminFactor(w.s)).toBe(1);
    w.s.acc.adminLoad = 60;
    expect(adminOver(w.s)).toBe(true);
    expect(adminFactor(w.s)).toBeCloseTo(1 - K.adminOverPenalty * 0.5);
    w.s.acc.adminLoad = 200;
    expect(adminFactor(w.s)).toBeCloseTo(1 - K.adminOverPenalty);
  });

  it('goes over capacity through a real day when the fields outgrow the scribes', () => {
    const w = world();
    addFields(w, 900); // 45 of load against a base capacity of 40
    updateKnowledge(w.s, w.ctx);
    expect(adminOver(w.s)).toBe(true);
    add(w, 'scribes', 0, 30);
    updateKnowledge(w.s, w.ctx);
    expect(adminOver(w.s)).toBe(false);
  });
});

describe('knowledge points', () => {
  it('trickle in without a school, a little faster with more people', () => {
    const w = world();
    updateKnowledge(w.s, w.ctx);
    expect(w.s.knowledge.points).toBeCloseTo(K.knowledgeBase);
    addHome(w, 0, 0, 300);
    expect(knowledgePerDay(w.s, w.ctx)).toBeCloseTo(K.knowledgeBase + 300 * K.knowledgePerHead);
    updateKnowledge(w.s, w.ctx);
    expect(w.s.knowledge.points).toBeCloseTo(2 * K.knowledgeBase + 0.1);
  });

  it('come from schools by their staff and their supply of papyrus', () => {
    const w = world();
    const school = add(w, 'school', 0, 0);
    expect(knowledgePerDay(w.s, w.ctx)).toBeCloseTo(K.knowledgeBase + K.knowledgePerSchool);
    school.staff = 2;
    school.buf = 0.5;
    expect(knowledgePerDay(w.s, w.ctx)).toBeCloseTo(K.knowledgeBase + K.knowledgePerSchool * 0.25);
    add(w, 'school', 4, 0);
    expect(knowledgePerDay(w.s, w.ctx)).toBeCloseTo(K.knowledgeBase + K.knowledgePerSchool * 1.25);
    add(w, 'school', 8, 0, { built: 0.2 });
    add(w, 'school', 12, 0, { staff: 0 });
    expect(knowledgePerDay(w.s, w.ctx)).toBeCloseTo(K.knowledgeBase + K.knowledgePerSchool * 1.25);
  });
});

describe('research', () => {
  const offered = {
    ...world().ctx.mission.allowed,
    discoveries: ['recordKeeping', 'granaryDesign'] as const,
  };

  it('refuses a discovery the mission does not offer', () => {
    const w = world({ allowed: offered });
    w.s.knowledge.points = 100;
    expect(checkResearch(w.s, w.ctx, 'nilometer')).toEqual({ ok: false, why: 'notAllowed' });
  });

  it('refuses a discovery whose prerequisite is not known', () => {
    const w = world({ allowed: offered });
    w.s.knowledge.points = 100;
    expect(research(w.s, w.ctx, 'granaryDesign')).toEqual({ ok: false, why: 'needsDiscovery' });
    expect(w.s.knowledge.points).toBe(100);
    expect(knows(w.s, 'granaryDesign')).toBe(false);
  });

  it('refuses when the points in hand are too few', () => {
    const w = world({ allowed: offered });
    w.s.knowledge.points = 24.9;
    expect(research(w.s, w.ctx, 'recordKeeping')).toEqual({ ok: false, why: 'noPoints' });
    expect(w.s.knowledge.known).toEqual([]);
  });

  it('spends the points, makes the discovery and opens what depends on it', () => {
    const w = world({ allowed: offered });
    w.s.knowledge.points = 60;
    expect(research(w.s, w.ctx, 'recordKeeping')).toEqual({ ok: true, why: 'ok' });
    expect(w.s.knowledge.points).toBeCloseTo(35);
    expect(knows(w.s, 'recordKeeping')).toBe(true);
    expect(w.s.events.log.at(-1)).toMatchObject({
      key: 'log.discovery',
      args: { name: 'disc.recordKeeping' },
    });
    expect(checkResearch(w.s, w.ctx, 'granaryDesign').ok).toBe(true);
  });

  it('refuses a discovery already known', () => {
    const w = world({ allowed: offered });
    w.s.knowledge.points = 100;
    research(w.s, w.ctx, 'recordKeeping');
    expect(research(w.s, w.ctx, 'recordKeeping')).toEqual({ ok: false, why: 'alreadyKnown' });
    expect(w.s.knowledge.points).toBeCloseTo(75);
    expect(w.s.knowledge.known).toEqual(['recordKeeping']);
  });

  it('counts what the mission starts with as known', () => {
    const w = world({
      start: { people: 0, stock: {}, known: ['recordKeeping'], deben: 0 },
      allowed: offered,
    });
    expect(knows(w.s, 'recordKeeping')).toBe(true);
    expect(checkResearch(w.s, w.ctx, 'recordKeeping').why).toBe('alreadyKnown');
  });
});
