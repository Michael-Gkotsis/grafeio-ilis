// An own ΗΚΑΙ column («Δικές μου στήλες») is also a cadre status (user report 17/12: it was missing from the status dropdowns).
//
// Purpose: `cadreAbsKinds` (the choices of the cadre status dropdowns) lists every own ΗΚΑΙ column that no item of
//   «Καταστάσεις στελεχών» already uses; a status of that kind counts in that column. Does NOT: draw the dropdowns.
// Covering: src/core/people/kinds.ts `cadreAbsKinds`, `cadreAbsOf`. Only made-up names.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/core/commands';
import type { AppState } from '../src/core/model/state';
import { cadreAbsKinds, cadreAbsOf } from '../src/core/people/kinds';
import { itemKey as itemKeyOf } from '../src/core/people/ranks';
import { fakeState } from './fixtures';

const D = '2026-12-17';
let n = 0;
const go = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'o' + ++n }).state;
const withCols = (s: AppState) =>
  go(s, {
    t: 'setHkCols',
    cols: [
      { name: 'Καραντίνα', grp: 'abs' },
      { name: 'Συνοδεία', grp: 'kol' },
    ],
  });

describe('own ΗΚΑΙ columns as cadre statuses', () => {
  it('with no own column the list is the same as before', () => {
    const s = fakeState(4);
    expect(cadreAbsKinds(s.settings.lists).map((k) => k[0])).not.toContain('Καραντίνα');
  });
  it('every own column is a choice with its column key', () => {
    const s = withCols(fakeState(4));
    const kinds = cadreAbsKinds(s.settings.lists);
    expect(kinds.filter((k) => k[2] === 'u1' || k[2] === 'u2')).toEqual([
      ['Καραντίνα', 'Καραντίνα', 'u1'],
      ['Συνοδεία', 'Συνοδεία', 'u2'],
    ]);
    expect(cadreAbsOf('Καραντίνα', s.settings.lists)?.[2]).toBe('u1');
  });
  it('a list item that already uses the column is not doubled', () => {
    const s0 = withCols(fakeState(4));
    const lists = { ...s0.settings.lists, cadreAbs: { add: [{ name: 'Σε καραντίνα', col: 'u1' }], hide: [] } };
    const kinds = cadreAbsKinds(lists);
    expect(kinds.filter((k) => k[2] === 'u1')).toEqual([['Σε καραντίνα', 'Σε καραντίνα', 'u1']]);
  });
  it('«Απόκρυψη» of the name hides it, but old records still find it', () => {
    const s0 = withCols(fakeState(4));
    const lists = { ...s0.settings.lists, cadreAbs: { add: [], hide: ['Συνοδεία'] } };
    expect(cadreAbsKinds(lists).map((k) => k[0])).not.toContain('Συνοδεία');
    expect(cadreAbsKinds(lists, true).map((k) => k[0])).toContain('Συνοδεία');
  });
  it('a column named like an item of the list is left out (one name, one status)', () => {
    const s0 = withCols(fakeState(4));
    const lists = { ...s0.settings.lists, cadreAbs: { add: [{ name: 'συνοδεία', col: '' }], hide: [] } };
    expect(cadreAbsKinds(lists).filter((k) => itemKeyOf(k[1]) === itemKeyOf('Συνοδεία'))).toHaveLength(1);
  });
});
