// PE.1 «Λήξεις»: the rows of endsOf (each kind, grouping, colour steps, late rows, the switches, junk settings).
import { describe, expect, it } from 'vitest';
import { endsOf, endCounts, endsWithin } from '../src/core/ends/ends';
import type { AppState, Cadre, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2026-12-15';
const st = (o: Partial<Status>): Status =>
  ({ id: 's' + Math.random(), pid: 1, type: 'EY', from: '2026-12-10', to: '2026-12-16', ...o }) as Status;
const base = (statuses: Status[] = []): AppState => ({ ...fakeState(8), statuses });
const cadre = (o: Partial<Cadre>): Cadre =>
  ({ id: 'c1', rank: 'ΕΠΛΧΙΑΣ', hk: 'x', last: 'ΣΑΜΠΙ', first: 'Σοφία', active: true, ...o }) as Cadre;

describe('endsOf: soldiers', () => {
  it('lists a medical record that ends tomorrow with its words, days of warning and step', () => {
    const rows = endsOf(base([st({ pid: 2 })]), TODAY, 7);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: 'med',
      day: '2026-12-16',
      what: 'ΕΥ',
      warnDays: 3,
      daysLeft: 1,
      late: false,
    });
    expect(rows[0].step).toBe(4);
  });
  it('groups the same day, kind and item in one row with several names; a penalty row mixes its kinds', () => {
    const s = base([
      st({ id: 'a', pid: 1 }),
      st({ id: 'b', pid: 2 }),
      st({ id: 'c', pid: 3, type: 'PUN', kind: 'ΠΕΡΙΟΡΙΣΜΟΣ' }),
      st({ id: 'd', pid: 4, type: 'PUN', kind: 'ΚΡΑΤΗΣΗ' }),
    ]);
    const rows = endsOf(s, TODAY, 7);
    expect(rows.map((r) => [r.kind, r.who.length])).toEqual([
      ['med', 2],
      ['pun', 2],
    ]);
    expect(rows[1].what).toBe('ΠΕΡΙΟΡΙΣΜΟΣ, ΚΡΑΤΗΣΗ');
    expect(rows[1].refs).toHaveLength(2);
  });
  it('a leave uses its own days, honorary leave 1 day; an open record and a record of a man out of the strength have no end', () => {
    const s = base([
      st({ id: 'a', pid: 1, type: 'HON', to: '2026-12-18' }),
      st({ id: 'b', pid: 2, type: 'LEAVE', kind: 'Κανονική', to: '2026-12-18' }),
      st({ id: 'c', pid: 3, open: true }),
    ]);
    s.people = s.people.map((p) => (p.id === 4 ? { ...p, active: false } : p));
    s.statuses.push(st({ id: 'd', pid: 4 }));
    const rows = endsOf(s, TODAY, 7);
    expect(rows.map((r) => [r.what, r.warnDays, r.step])).toEqual([
      ['Κανονική', 3, 1],
      ['Τιμητική άδεια', 1, 0],
    ]);
  });
  it('does not list a leave when the man goes on with another absence', () => {
    const s = base([
      st({ id: 'a', pid: 1, type: 'LEAVE', to: '2026-12-18' }),
      st({ id: 'b', pid: 1, type: 'NOS', from: '2026-12-19', to: '2026-12-30' }),
    ]);
    expect(endsOf(s, TODAY, 30).map((r) => r.kind)).toEqual(['med']);
  });
  it('the range cuts the rows and endsWithin cuts the same way', () => {
    const s = base([st({ id: 'a', pid: 1, to: '2026-12-16' }), st({ id: 'b', pid: 2, to: '2026-12-30' })]);
    expect(endsOf(s, TODAY, 7)).toHaveLength(1);
    const all = endsOf(s, TODAY, 30);
    expect(all).toHaveLength(2);
    expect(endsWithin(all, 7)).toHaveLength(1);
    expect(endCounts(all)).toEqual({ med: 2 });
  });
});

describe('endsOf: moves, late secondments, ΕΣΣΟ, cadre', () => {
  it('a secondment that ended with no return written is late, first, and asks for an answer', () => {
    const s = base([
      st({ id: 'a', pid: 1, type: 'APS', kind: 'ΑΠΟΣΠΑΣΗ', note: 'ΚΕΥ', from: '2026-12-01', to: '2026-12-14' }),
      st({ id: 'b', pid: 2 }),
    ]);
    const rows = endsOf(s, TODAY, 7);
    expect(rows[0]).toMatchObject({ kind: 'move', late: true, step: 5, daysLeft: -1 });
    expect(rows[0].what).toContain('δεν γράφτηκε επιστροφή');
    expect(rows[1].late).toBe(false);
  });
  it('a secondment with a written return, or that goes on, is not late', () => {
    const s = base([st({ id: 'a', pid: 1, type: 'APS', kind: 'ΣΧΟΛΕΙΟ', from: '2026-12-01', to: '2026-12-14' })]);
    s.people = s.people.map((p) =>
      p.id === 1
        ? {
            ...p,
            moves: [
              { id: 'm', dir: 'out', why: 'ΣΧΟΛΕΙΟ', on: '2026-12-01', st: 'a', done: true },
              { id: 'n', dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on: '2026-12-15', of: 'm', done: true },
            ],
          }
        : p,
    );
    expect(endsOf(s, TODAY, 7)).toEqual([]);
  });
  it('a school move warns 7 days ahead, a secondment 14', () => {
    const s = base([
      st({ id: 'a', pid: 1, type: 'APS', kind: 'ΣΧΟΛΕΙΟ', from: '2026-12-10', to: '2026-12-20' }),
      st({ id: 'b', pid: 2, type: 'APS', from: '2026-12-10', to: '2026-12-20' }),
    ]);
    const rows = endsOf(s, TODAY, 7);
    expect(rows.map((r) => r.warnDays).sort((a, b) => a - b)).toEqual([7, 14]);
  });
  it('the planned discharge of a series is ONE ΕΣΣΟ row; a planned move out is a «Εκτός δύναμης» row', () => {
    const s = base();
    s.people = s.people.map((p) =>
      p.id <= 3
        ? { ...p, essos: '2025 Γ΄', moves: [{ id: 'm' + p.id, dir: 'out' as const, why: 'ΑΠΟΛΥΣΗ', on: '2026-12-21' }] }
        : p.id === 4
          ? { ...p, moves: [{ id: 'x', dir: 'out' as const, why: 'ΜΕΤΑΘΕΣΗ', where: 'ΚΕΝ', on: '2026-12-18' }] }
          : p,
    );
    const rows = endsOf(s, TODAY, 7);
    const esso = rows.find((r) => r.kind === 'esso')!;
    expect(esso.who).toHaveLength(3);
    expect(esso.whoText).toBe('ΕΣΣΟ 2025 Γ΄ · 3 στρατιώτες');
    expect(esso.warnDays).toBe(14);
    expect(rows.find((r) => r.kind === 'move')!.what).toContain('ΜΕΤΑΘΕΣΗ');
  });
  it('cadre absences end, a state that goes on does not, a post of the day never', () => {
    const s = base();
    s.cadreList = [cadre({}), cadre({ id: 'c2', last: 'ΓΑΜΜΑ' })];
    s.cadreAbs = [
      { id: 'a1', cid: 'c1', kind: 'ka', from: '2026-12-10', to: '2026-12-18' },
      { id: 'a2', cid: 'c2', kind: 'ka', from: '2026-12-10', to: '2026-12-18' },
      { id: 'a3', cid: 'c2', kind: 'an', from: '2026-12-19', to: '2026-12-22' },
      { id: 'a4', cid: 'c1', kind: 'yp', from: '2026-12-15', to: '2026-12-15' },
    ];
    const rows = endsOf(s, TODAY, 7);
    expect(rows.map((r) => [r.kind, r.what, r.who[0].name])).toEqual([
      ['cadre', 'Κανονική άδεια', 'ΕΠΛΧΙΑΣ ΣΑΜΠΙ Σ.'],
      ['cadre', 'Αναρρωτική άδεια', 'ΕΠΛΧΙΑΣ ΓΑΜΜΑ Σ.'],
    ]);
  });
});

describe('endsOf: switches and settings', () => {
  const s = (endDays: unknown) => {
    const x = base([
      st({ id: 'a', pid: 1 }),
      st({ id: 'b', pid: 2, type: 'LEAVE', kind: 'Κανονική', to: '2026-12-17' }),
    ]);
    x.settings = { ...x.settings, endDays: endDays as never };
    return x;
  };
  it('a kind that is off gives no rows', () => {
    expect(endsOf(s({ kinds: { med: false } }), TODAY, 7).map((r) => r.kind)).toEqual(['leave']);
  });
  it('own days change the step', () => {
    expect(endsOf(s({ kinds: { med: 1 } }), TODAY, 7).find((r) => r.kind === 'med')!.step).toBe(1);
  });
  it('junk settings fall back to the defaults', () => {
    expect(endsOf(s({ kinds: 'x', items: 4, today: 'a' }), TODAY, 7)).toHaveLength(2);
  });
  it('the exceptions are off until the user turns them on', () => {
    const x = s({});
    x.people = x.people.map((p) =>
      p.id === 5 ? { ...p, skips: [{ id: 'k', from: '2026-12-10', to: '2026-12-17', why: 'ΤΕΣΤ' }] } : p,
    );
    expect(endsOf(x, TODAY, 7).some((r) => r.kind === 'skip')).toBe(false);
    x.settings = { ...x.settings, endDays: { kinds: { skip: 2 } } };
    expect(endsOf(x, TODAY, 7).find((r) => r.kind === 'skip')!.what).toBe('ΤΕΣΤ');
  });
});
