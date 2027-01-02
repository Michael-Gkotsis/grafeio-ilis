// Wishes and «Όχι μαζί»: the commands, what drops them, the stored keys and the desks. Made-up names only.
import { describe, expect, it } from 'vitest';
import { applyRows } from '../src/core/org/changes';
import { pruneWishes, readApart, readWishes } from '../src/core/duty/wishes';
import { AREA_OF_KV } from '../src/core/org/journalAreas';
import { areasChanged, KV_DESK } from '../src/core/org/deskMap';
import { stayData } from '../src/core/esso/stayers';
import { KV_ENTRIES, KV_KEYS } from '../src/main/shared/db/kv';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2027-01-01';
let n = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'w' + ++n };
const go = (s: AppState, c: Command) => apply(s, c, ctx);
const wish = (pid: number, from = '2027-01-10', to = '2027-01-12', extra = {}) => ({
  pid,
  from,
  to,
  want: 'no' as const,
  ...extra,
});
const base = fakeState(5);

describe('εντολές', () => {
  it('προσθήκη, αλλαγή, σβήσιμο: μία αναίρεση, χωρίς το κείμενο στο ιστορικό', () => {
    const a = go(base, { t: 'saveWish', wish: wish(1, '2027-01-10', '2027-01-12', { text: 'Οικογενειακό' }) });
    expect(a.state.wishes).toHaveLength(1);
    expect(a.text).toContain('δεν θέλει υπηρεσία 10–12/01');
    expect(a.text).not.toContain('Οικογενειακό');
    const id = a.state.wishes![0].id;
    const b = go(a.state, { t: 'saveWish', wish: { ...wish(1), id, want: 'yes' } });
    expect(b.state.wishes).toEqual([{ id, ...wish(1), want: 'yes' }]);
    expect(go(b.state, { t: 'dropWish', id }).state.wishes).toEqual([]);
    expect(() => go(base, { t: 'dropWish', id: 'x' })).toThrow();
    expect(() => go(base, { t: 'saveWish', wish: wish(1, '2027-01-12', '2027-01-10') })).toThrow('Έως');
    expect(() => go(base, { t: 'saveWish', wish: wish(99) })).toThrow('στρατιώτης');
  });
  it('«Όχι μαζί»: όχι ο ίδιος, όχι δύο φορές', () => {
    const a = go(base, { t: 'saveApart', apart: { a: 1, b: 2, how: 'svc' } });
    expect(a.text).toContain('στην ίδια υπηρεσία');
    expect(() => go(a.state, { t: 'saveApart', apart: { a: 2, b: 1, how: 'day' } })).toThrow('υπάρχει');
    expect(() => go(base, { t: 'saveApart', apart: { a: 1, b: 1, how: 'day' } })).toThrow();
    expect(go(a.state, { t: 'dropApart', id: a.state.apart![0].id }).state.apart).toEqual([]);
  });
  it('όσα έληξαν πριν από 60 μέρες φεύγουν σε μια αλλαγή', () => {
    const s: AppState = {
      ...base,
      wishes: [
        { id: 'old', ...wish(1, '2026-10-01', '2026-10-02') },
        { id: 'new', ...wish(1, '2026-12-01', '2026-12-02') },
      ],
      apart: [{ id: 'a', a: 1, b: 2, how: 'day', to: '2026-10-01' }],
    };
    const r = pruneWishes(s, TODAY);
    expect(r.wishes!.map((w) => w.id)).toEqual(['new']);
    expect(r.apart).toEqual([]);
    expect('wishes' in pruneWishes(base, TODAY)).toBe(false);
  });
});

describe('όσοι φεύγουν', () => {
  const s: AppState = {
    ...base,
    wishes: [
      { id: 'w1', ...wish(1) },
      { id: 'w2', ...wish(2) },
      { id: 'w3', ...wish(1, '2026-12-28', '2027-01-20') },
    ],
    apart: [
      { id: 'a', a: 1, b: 3, how: 'day' },
      { id: 'b', a: 2, b: 3, how: 'day' },
    ],
  };
  it('διαγραφή', () => {
    const r = go(s, { t: 'deletePerson', pid: 1 }).state;
    expect(r.wishes!.map((w) => w.id)).toEqual(['w2']);
    expect(r.apart!.map((a) => a.id)).toEqual(['b']);
  });
  it('«Εκτός δύναμης»: τελειώνουν την παραμονή', () => {
    const planned = go(s, { t: 'leaveStrength', pids: [1], on: '2027-01-05', at: '08:00', why: 'ΜΕΤΑΘΕΣΗ', where: '' });
    // a planned departure writes no end yet; it does on its day
    const r = apply(planned.state, { t: 'applyMoves' }, { ...ctx, today: '2027-01-05' }).state;
    expect(r.wishes!.map((w) => [w.id, w.to])).toEqual([
      ['w2', '2027-01-12'],
      ['w3', '2027-01-04'],
    ]);
    expect(r.apart!.find((a) => a.id === 'a')!.to).toBe('2027-01-04');
    expect(r.apart!.find((a) => a.id === 'b')!.to).toBeUndefined();
  });
  it('«Νέα ΕΣΣΟ»: μένουν όσων μένουν', () => {
    const r = stayData(s, new Set([1, 3]));
    expect(r.wishes!.map((w) => w.id)).toEqual(['w1', 'w3']);
    expect(r.apart!.map((a) => a.id)).toEqual(['a']);
    expect('wishes' in stayData(base, new Set([1]))).toBe(false);
  });
});

describe('αποθήκευση και γραφεία', () => {
  it('νέα κλειδιά στο τέλος, περιοχή «Υπηρεσίες»', () => {
    expect(KV_KEYS.slice(-2)).toEqual(['wishes', 'apart']);
    for (const k of ['wishes', 'apart'] as const)
      expect([KV_ENTRIES[k], KV_DESK[k], AREA_OF_KV[k]]).toEqual(['ids', 'duty', 'duty']);
  });
  it('γραφείο: η αλλαγή είναι των «Υπηρεσιών»', () => {
    const a = go(base, { t: 'saveWish', wish: wish(1) });
    expect([...areasChanged(base, a.state)]).toEqual(['duty']);
  });
  it('παλιά εφαρμογή: μια γραμμή με άγνωστο κλειδί δεν πειράζει τίποτα άλλο', () => {
    const kv = new Map<string, string>([['rules', '{}']]);
    const target = {
      getKv: (k: string) => kv.get(k) ?? null,
      putKv: (k: string, v: string | null) => void kv.set(k, v!),
      put: () => {},
      del: () => {},
    };
    applyRows(target, [{ n: 1, tbl: 'kv', key: 'wishes|w1', data: '{"id":"w1"}' }], () => undefined);
    expect(kv.get('rules')).toBe('{}');
    expect(kv.has('wishes')).toBe(false);
  });
  it('τα χαλασμένα φεύγουν χωρίς σφάλμα', () => {
    expect(
      readWishes([null, { id: 'a' }, { id: 'b', ...wish(1) }, { id: 'c', ...wish(1), want: 'maybe' }]).map((w) => w.id),
    ).toEqual(['b']);
    expect(
      readApart([
        { id: 'a', a: 1, b: 1, how: 'day' },
        { id: 'b', a: 1, b: 2, how: 'x' },
        { id: 'c', a: 1, b: 2, how: 'svc', to: 'x' },
      ]),
    ).toEqual([{ id: 'c', a: 1, b: 2, how: 'svc' }]);
    expect(readWishes('junk')).toEqual([]);
  });
});
