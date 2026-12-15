// L25.4b: the list of data (B3): groups, search, and what a press does to the question.
import { describe, expect, it } from 'vitest';
import { checkQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import { byChips, dataGroups, MAX_BY, pressBy, pressSource } from '../src/renderer/pages/analyses/model/dataList';

const RANGE = { from: '2026-10-01', to: '2026-10-15' };
const base: Query = { source: 'people', range: RANGE, measure: { kind: 'count' } };
const items = (q: Query, id: 'measure' | 'by' | 'only', text = '', all = false) =>
  dataGroups(q, all, text).find((g) => g.id === id)?.items ?? [];

describe('the three groups', () => {
  it('«ΤΙ ΜΕΤΡΑΣ» lists the sources and marks the current one', () => {
    const g = dataGroups(base, false, '');
    expect(g.map((x) => x.title)).toEqual(['ΤΙ ΜΕΤΡΑΣ', 'ΑΝΑ…', 'ΜΟΝΟ…']);
    const on = items(base, 'measure').filter((i) => i.on);
    expect(on.map((i) => i.key)).toEqual(['people']);
    expect(items(base, 'measure').length).toBeGreaterThanOrEqual(16);
  });
  it('«ΑΝΑ…» has no number fields and marks the groups in use; «ΜΟΝΟ…» has every field', () => {
    const q: Query = { ...base, by: [{ field: 'room' }], filters: [{ op: 'is', field: 'hasWeapon', value: true }] };
    const by = items(q, 'by');
    expect(by.some((i) => i.mark === '#')).toBe(false);
    expect(by.find((i) => i.key === 'room')?.on).toBe(true);
    expect(by.find((i) => i.key === 'rank')?.on).toBe(false);
    const only = items(q, 'only');
    expect(only.some((i) => i.mark === '#')).toBe(true);
    expect(only.find((i) => i.key === 'hasWeapon')?.on).toBe(true);
    expect(only.length).toBeGreaterThan(by.length);
  });
  it('the type marks are text, never an emoji', () => {
    const all = dataGroups({ ...base, source: 'duties' }, false, '').flatMap((g) => g.items.map((i) => i.mark));
    expect([...new Set(all)].sort()).toEqual(['#', 'Αα', 'Ν/Ο', 'ημ.']);
  });
  it('the search ignores case and accents and works in every group', () => {
    expect(items(base, 'by', 'θαλαμ').map((i) => i.key)).toEqual(['room']);
    expect(items(base, 'by', 'ΘΑΛΑΜΟΣ').map((i) => i.key)).toEqual(['room']);
    expect(items(base, 'measure', 'στρατιωτ').map((i) => i.key)).toEqual(['people']);
    expect(items(base, 'only', 'οπλο').length).toBeGreaterThan(0);
    expect(items(base, 'only', 'zzzz')).toEqual([]);
  });
  it('the field «Γραφείο» is offered only to «Όλη η Μονάδα»', () => {
    expect(items(base, 'by', '', false).some((i) => i.key === 'office')).toBe(false);
    expect(items(base, 'by', '', true).some((i) => i.key === 'office')).toBe(true);
  });
});

describe('a press', () => {
  it('a source keeps what it still has, drops the rest and says what went', () => {
    const q: Query = {
      ...base,
      by: [{ field: 'room' }, { field: 'rank' }],
      filters: [{ op: 'is', field: 'hasWeapon', value: true }],
    };
    const r = pressSource(q, 'hkai', false);
    expect(r.q.source).toBe('hkai');
    expect(r.q.by).toBeUndefined();
    expect(r.q.filters).toBeUndefined();
    expect(r.note).toContain('Θάλαμος');
    expect(r.note).toContain('Έχει όπλο');
    expect(checkQuery(r.q)).toBeNull();
    const same = pressSource(q, 'people', false);
    expect(same).toEqual({ q, note: null });
    // a source that has the same fields drops nothing and says nothing
    expect(pressSource({ ...base, by: [{ field: 'room' }] }, 'duties', false).note).toBeNull();
  });
  it('a field of «ΑΝΑ…» goes in as the next group, a date starts by day, and a second press takes it out', () => {
    const one = pressBy(base, 'room');
    expect(one.q.by).toEqual([{ field: 'room' }]);
    const two = pressBy({ ...one.q, source: 'duties' }, 'day');
    expect(two.q.by).toEqual([{ field: 'room' }, { field: 'day', by: 'day' }]);
    expect(checkQuery(two.q)).toBeNull();
    expect(pressBy(two.q, 'room').q.by).toEqual([{ field: 'day', by: 'day' }]);
    expect(pressBy(two.q, 'day').q.by).toEqual([{ field: 'room' }]);
  });
  it('a third group is refused with a note and the question stays', () => {
    const full: Query = { ...base, by: [{ field: 'room' }, { field: 'rank' }] };
    expect(MAX_BY).toBe(2);
    const r = pressBy(full, 'unit');
    expect(r.q).toBe(full);
    expect(r.note).toContain('δύο');
  });
  it('the chips of the groups say a date by its field word and mark it', () => {
    const q: Query = {
      source: 'duties',
      range: RANGE,
      measure: { kind: 'count' },
      by: [{ field: 'day', by: 'month' }, { field: 'room' }],
    };
    expect(byChips(q)).toEqual([
      { i: 0, text: 'Μέρα', date: true },
      { i: 1, text: 'Θάλαμος', date: false },
    ]);
  });
});
