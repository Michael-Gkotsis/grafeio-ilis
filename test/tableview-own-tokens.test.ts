// «Αναλύσεις», own columns: the free formula as keys, and back.
import { describe, expect, it } from 'vitest';
import { ownPlan, toTerm, toToks, type TableDef, type Term, type Tok } from '../src/core/tableview';

const n = (v: number): Tok => ({ t: 'num', v });
const col = (id: string): Tok => ({ t: 'col', id });
const sign = (op: 'plus' | 'minus' | 'times' | 'div'): Tok => ({ t: 'sign', op });
const open: Tok = { t: 'open' };
const close: Tok = { t: 'close' };

describe('keys to a formula', () => {
  it('× and ÷ come first, left to right; brackets and special parts', () => {
    const r = toTerm([n(1), sign('plus'), n(2), sign('times'), n(3), sign('minus'), n(4)]);
    expect(r.ok && r.f).toEqual({
      t: 'op',
      op: 'minus',
      a: {
        t: 'op',
        op: 'plus',
        a: { t: 'num', v: 1 },
        b: { t: 'op', op: 'times', a: { t: 'num', v: 2 }, b: { t: 'num', v: 3 } },
      },
      b: { t: 'num', v: 4 },
    });
    const share = toTerm([{ t: 'share' }, open, col('a'), sign('plus'), n(1), close, sign('times'), n(2)]);
    expect(share.ok && share.f.t === 'op' && share.f.a.t).toBe('share');
  });
  it('says what is wrong and where', () => {
    const why = (l: Tok[]) => {
      const r = toTerm(l);
      return r.ok ? '' : r.error + ' @' + r.at;
    };
    expect(why([])).toBe('Ο τύπος είναι άδειος @0');
    expect(why([n(1), sign('times')])).toBe('Λείπει αριθμός ή στήλη μετά το «×» @1');
    expect(why([sign('plus'), n(1)])).toBe('Λείπει αριθμός ή στήλη πριν από το «+» @0');
    expect(why([n(1), n(2)])).toBe('Λείπει σημείο (+ − × ÷) πριν από εδώ @1');
    expect(why([open, n(1)])).toBe('Μια παρένθεση δεν έκλεισε @0');
    expect(why([n(1), close])).toBe('Υπάρχει «)» χωρίς «(» @1');
    expect(why([close])).toBe('Υπάρχει «)» χωρίς «(» @0');
    expect(why([open, close])).toBe('Η παρένθεση είναι άδεια @0');
    expect(why([{ t: 'run' }])).toBe('Λείπει αριθμός ή στήλη μετά το «Τρέχον άθροισμα» @0');
    expect(why([{ t: 'if', op: 'ge', a: [n(1)], b: [], yes: [n(1)], no: [n(0)] }])).toBe(
      '«σύγκριση με»: Ο τύπος είναι άδειος @0',
    );
    expect(why([{ t: 'run' }, { t: 'share' }, col('a')])).toContain('το ένα μέσα στο άλλο');
    expect(why([col('own:aaaaaa')])).toContain('άλλη δική σου στήλη');
  });
});

/** A small seeded random (the same formulas every run). */
function rng(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 48271) % 2147483647;
    return x / 2147483647;
  };
}

/** A random formula that the reader accepts: at most `left` levels, `special` inside a special part. */
function term(r: () => number, left: number, special: boolean): Term {
  const k = left <= 1 ? Math.floor(r() * 2) : Math.floor(r() * (special ? 6 : 10));
  const sub = (s = special) => term(r, left - 1, s);
  if (k === 0) return { t: 'col', id: r() < 0.5 ? 'a' : 'b' };
  if (k === 1) return { t: 'num', v: Math.floor(r() * 9) - 3 };
  if (k <= 3)
    return { t: 'op', op: (['plus', 'minus', 'times', 'div'] as const)[Math.floor(r() * 4)], a: sub(), b: sub() };
  if (k === 4) return { t: 'mean', l: [sub(), sub()] };
  if (k === 5) return { t: 'if', op: 'le', a: sub(), b: sub(), yes: sub(), no: sub() };
  if (k === 6) return { t: 'share', of: sub(true) };
  if (k === 7) return { t: 'avgAll', of: sub(true) };
  if (k === 8) return { t: 'run', of: sub(true) };
  return { t: 'rank', of: sub(true), dir: r() < 0.5 ? 'up' : 'down' };
}

const id = 'own:aaaaaa';
const values = (f: Term): unknown => {
  const def: TableDef = {
    v: 1,
    row: { by: 'person' },
    cols: ['a', 'b', id],
    period: { k: 'month' },
    own: [{ id, name: 'x', kind: 'free', f, show: 'num', dec: 0, end: 'same' }],
  };
  const rows = [
    [1, 2],
    [0, 5],
    [null, 1],
    [4, 0],
  ];
  const r = ownPlan(def).finish({
    ok: true,
    from: '',
    to: '',
    ref: '',
    rows: rows.map((cells, i) => ({
      key: 'r' + i,
      label: '',
      kind: 'row',
      cells: ownPlan(def).base.cols.map((x) => cells[x === 'a' ? 0 : 1]),
    })),
    ends: [],
    ages: [],
  });
  return r.ok && r.rows.map((x) => x.cells[2]);
};

describe('round trip', () => {
  it('300 random formulas come back the same', () => {
    const r = rng(7);
    let checked = 0;
    while (checked < 300) {
      const f = term(r, 4, false);
      const back = toTerm(toToks(f));
      if (!back.ok && back.error.includes('πολύ μεγάλος')) continue;
      checked++;
      expect(back).toEqual({ ok: true, f });
      if (back.ok) expect(values(back.f)).toEqual(values(f));
    }
  });
});
