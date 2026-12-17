// «Δείκτες» (Michael 17/12): «Στελέχη απόντες» counts PEOPLE, and the card «Ποιοι είναι» lists the people of a measure with
// the reason and the value of each, also when the measure has no «Γιατί» field.
import { describe, expect, it } from 'vitest';
import { MEASURES } from '../src/core/analytics/measureCat';
import { measureQuery } from '../src/core/analytics/measureUse';
import { runQuery } from '../src/core/analytics/query';
import type { Result } from '../src/core/analytics/types';
import { answersOf, pageJobs } from '../src/renderer/pages/analyses/model/measureAsk';
import { WHO_FIRST, hkaiWho, whoData } from '../src/renderer/pages/analyses/model/measureWho';
import { hkaiPeople } from '../src/core/analytics/hkaiPeople';
import { WORLD_DAY, cadreWorld } from './support/measure-who-world';
import { benchState } from '../bench/state';

const range = { from: '2026-10-01', to: WORLD_DAY };
const byId = (id: string) => MEASURES.find((m) => m.id === id)!;
const s = cadreWorld();
const ask = (def: ReturnType<typeof byId>) => {
  const got = new Map<string, Result>();
  for (const j of pageJobs(def, range, false, false)) got.set(j.key, runQuery(s, j.query) as Result);
  return answersOf(def, range, (k) => {
    const r = got.get(k);
    return r?.ok ? r : undefined;
  });
};

describe('«Στελέχη απόντες»', () => {
  const def = byId('cat:cadre-away');
  it('counts people: an officer with two leaves is 1, «Δεν θέλει υπηρεσία» is not an absence', () => {
    const r = runQuery(s, measureQuery(def, range).main) as Result;
    expect(r.ok && r.total).toBe(2);
  });
  it('lists the people with the kind of absence they were in', () => {
    const w = whoData(def, ask(def), s)!;
    expect(w.lines.map((l) => [l.name.split(' ')[0], l.reason])).toEqual([
      ['ΑΛΦΑ', 'Κανονική άδεια'],
      ['ΒΗΤΑ', 'Ελεύθερος υπηρεσίας'],
    ]);
    expect(w.reasonHead).toBe('Είδος');
    expect(w.valueHead).toBeNull(); // a count has no value for each person
  });
});

describe('a sum has a value for each person', () => {
  it('«Μέρες άδειας»-like: biggest value first, the header is the field', () => {
    const def = {
      ...byId('cat:cadre-away'),
      id: 'd1',
      base: { ...byId('cat:cadre-away').base, measure: { kind: 'sum' as const, field: 'days' } },
    };
    const w = whoData(def, ask(def), s)!;
    expect(w.lines.map((l) => [l.name.split(' ')[0], l.value])).toEqual([
      ['ΑΛΦΑ', 6],
      ['ΒΗΤΑ', 2],
    ]);
    expect(w.valueHead).toBe('Μέρες μέσα στο διάστημα');
  });
});

describe('no people', () => {
  it('a measure with no person behind its rows gives null; an unanswered main gives null', () => {
    expect(whoData(byId('cat:papers'), ask(byId('cat:papers')), s)).toBeNull();
    expect(whoData(byId('cat:cadre-away'), {}, s)).toBeNull();
  });
  it('the first lines number is 25', () => expect(WHO_FIRST).toBe(25));
});

describe('a ΗΚΑΙ number on its page', () => {
  const day = '2026-12-15';
  const bs = benchState({ n: 40, days: 10, end: day });
  it('lists the same people as the press of its tile, with the ΗΚΑΙ group of each and the day', () => {
    const w = hkaiWho(byId('cat:total'), bs, day)!;
    const r = hkaiPeople(bs, day, 'total');
    expect(w.lines).toHaveLength(r.groups.reduce((a, g) => a + g.keys.length, 0));
    expect(w.reasonHead).toBe('Στην ΗΚΑΙ');
    expect(new Set(w.lines.map((l) => l.reason))).toEqual(new Set(r.groups.map((g) => g.label)));
    expect(w.notes?.[0]).toBe('Στις 15/12/2026, όπως τους μετρά η ΗΚΑΙ.');
  });
  it('is null for a measure that is not a ΗΚΑΙ number', () => {
    expect(hkaiWho(byId('cat:cadre-away'), bs, day)).toBeNull();
  });
});
