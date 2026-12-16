// L25.13b «Δικό μου πεδίο»: the pure part. Tokens to a tree and back, the precedence, the brackets, every reason a row is not
// whole, the words, the trial questions and table, the check lines, the terms to press, and the `$who` group the trial needs.
import { describe, expect, it } from 'vitest';
import { termWords } from '../src/core/analytics/formulaText';
import { runQuery } from '../src/core/analytics/query';
import type { Term } from '../src/core/analytics/types';
import { fieldChecks } from '../src/renderer/pages/analyses/model/fieldChecks';
import { termToTokens, tokensToTerm, type Item, type Token } from '../src/renderer/pages/analyses/model/fieldDraft';
import { applyOwnPick, isOwnPick, ownRows } from '../src/renderer/pages/analyses/model/fieldPick';
import { nextFieldId, searchTerms, termChoices } from '../src/renderer/pages/analyses/model/fieldTerms';
import { buildTrial, fmtResult, fmtVal, trialQueries } from '../src/renderer/pages/analyses/model/fieldTrial';
import { fakeState } from './fixtures';

const A: Item = { t: 'leaf', source: 'duties', measure: { kind: 'count' } };
const B: Item = { t: 'leaf', source: 'status', measure: { kind: 'sum', field: 'days' } };
const DAYS: Item = { t: 'days' };
const it_ = (item: Item): Token => ({ k: 'item', item });
const op = (o: 'plus' | 'minus' | 'times' | 'div'): Token => ({ k: 'op', op: o });
const num = (v: number): Token => ({ k: 'num', v });
const OPEN: Token = { k: 'open' };
const CLOSE: Token = { k: 'close' };
const term = (t: Token[]): Term => {
  const r = tokensToTerm(t);
  if (!r.ok) throw new Error(r.reason);
  return r.term;
};
const reason = (t: Token[]): string => {
  const r = tokensToTerm(t);
  return r.ok ? '' : r.reason;
};

describe('tokens to a tree', () => {
  it('reads × ÷ before + −, left to right', () => {
    expect(term([it_(A), op('plus'), it_(B), op('times'), num(2)])).toEqual({
      t: 'op',
      op: 'plus',
      a: A,
      b: { t: 'op', op: 'times', a: B, b: { t: 'num', v: 2 } },
    });
    expect(term([it_(A), op('minus'), it_(B), op('minus'), num(1)])).toEqual({
      t: 'op',
      op: 'minus',
      a: { t: 'op', op: 'minus', a: A, b: B },
      b: { t: 'num', v: 1 },
    });
  });
  it('brackets win: A ÷ (days − B) × 10', () => {
    const t = term([it_(A), op('div'), OPEN, it_(DAYS), op('minus'), it_(B), CLOSE, op('times'), num(10)]);
    expect(t).toEqual({
      t: 'op',
      op: 'times',
      a: { t: 'op', op: 'div', a: A, b: { t: 'op', op: 'minus', a: DAYS, b: B } },
      b: { t: 'num', v: 10 },
    });
    expect(termWords(t)).toContain('διά');
  });
  it('«% του…» and «Διαφορά από…» are the loosest, «Μέσος όρος» takes the next term', () => {
    expect(term([it_(A), op('plus'), it_(B), { k: 'pct' }, it_(DAYS)])).toEqual({
      t: 'op',
      op: 'pctOf',
      a: { t: 'op', op: 'plus', a: A, b: B },
      b: DAYS,
    });
    expect(term([it_(A), { k: 'diff' }, { k: 'avg' }, it_(A)])).toEqual({
      t: 'op',
      op: 'diffFrom',
      a: A,
      b: { t: 'avg', of: A },
    });
    expect(term([{ k: 'avg' }, OPEN, it_(A), op('plus'), it_(B), CLOSE])).toEqual({
      t: 'avg',
      of: { t: 'op', op: 'plus', a: A, b: B },
    });
  });
  it('a lonely term and a lonely number are whole', () => {
    expect(term([it_(A)])).toEqual(A);
    expect(term([num(3.5)])).toEqual({ t: 'num', v: 3.5 });
  });
});

describe('the reason a row is not whole', () => {
  it('says what is missing', () => {
    expect(reason([])).toBe('Πάτησε ένα στοιχείο για να αρχίσεις.');
    expect(reason([it_(A), op('minus')])).toBe('Λείπει ένας αριθμός μετά το «−»');
    expect(reason([it_(A), { k: 'pct' }])).toBe('Λείπει ένας αριθμός μετά το «% του…»');
    expect(reason([{ k: 'avg' }])).toBe('Λείπει ένας αριθμός μετά το «Μέσος όρος»');
    expect(reason([op('times'), it_(A)])).toBe('Λείπει ένας αριθμός πριν το «×»');
    expect(reason([it_(A), op('plus'), op('times'), it_(B)])).toBe('Λείπει ένας αριθμός μεταξύ «+» και «×»');
    expect(reason([OPEN, it_(A), op('plus'), it_(B)])).toBe('Κλείσε την παρένθεση.');
    expect(reason([it_(A), CLOSE])).toContain('δεν έχει ανοιχτή');
    expect(reason([OPEN, CLOSE])).toBe('Η παρένθεση είναι άδεια.');
    expect(reason([it_(A), it_(B)])).toContain('Λείπει μια πράξη');
    expect(reason([num(1), num(2)])).toContain('Λείπει μια πράξη');
  });
  it('refuses a formula the engine would refuse', () => {
    const seven = [A, B, A, B, A, B, A].flatMap((x, i): Token[] => (i ? [op('plus'), it_(x)] : [it_(x)]));
    expect(reason(seven)).toContain('το πολύ 6');
    expect(reason([num(5e6)])).toContain('μέχρι');
  });
});

describe('a saved formula back into tokens', () => {
  const trees: Term[] = [
    A,
    { t: 'op', op: 'plus', a: A, b: { t: 'op', op: 'plus', a: B, b: DAYS } },
    { t: 'op', op: 'times', a: { t: 'op', op: 'plus', a: A, b: B }, b: { t: 'num', v: 2 } },
    {
      t: 'op',
      op: 'diffFrom',
      a: { t: 'op', op: 'pctOf', a: A, b: B },
      b: { t: 'avg', of: { t: 'op', op: 'div', a: A, b: B } },
    },
    { t: 'op', op: 'minus', a: A, b: { t: 'op', op: 'minus', a: B, b: DAYS } },
    { t: 'avg', of: { t: 'avg', of: A } },
    { t: 'op', op: 'pctOf', a: A, b: { t: 'op', op: 'pctOf', a: B, b: DAYS } },
  ];
  it.each(trees.map((t, i) => [i, t] as const))('tree %i round trips', (_i, t) => {
    expect(term(termToTokens(t))).toEqual(t);
  });
  it('writes only the brackets the tree needs', () => {
    expect(termToTokens({ t: 'op', op: 'plus', a: A, b: { t: 'op', op: 'times', a: B, b: DAYS } })).toHaveLength(5);
    expect(
      termToTokens({ t: 'op', op: 'minus', a: A, b: { t: 'op', op: 'minus', a: B, b: DAYS } }).some(
        (t) => t.k === 'open',
      ),
    ).toBe(true);
  });
});

describe('the number the Greek way', () => {
  it('has a decimal comma and a dot for thousands', () => {
    expect(fmtVal(2010, 0)).toBe('2.010');
    expect(fmtVal(2.66, 1)).toBe('2,7');
    expect(fmtVal(-1.5, 1)).toBe('−1,5');
    expect(fmtResult(12.34, { show: 'pct', dec: 1 })).toBe('12,3%');
    expect(fmtResult(3.7, { show: 'people', dec: 2 })).toBe('4');
  });
});

describe('the terms to press', () => {
  it('a person field offers only sources with people, a total only sources with a day', () => {
    const p = termChoices('person').map((c) => c.key);
    expect(p).toContain('days');
    expect(p).toContain('duties:count');
    expect(p).toContain('status:sum:days');
    expect(p).not.toContain('hkai:count');
    const t = termChoices('total').map((c) => c.key);
    expect(t).toContain('hkai:count');
    expect(t).toContain('hkai:sum:avail');
    expect(t).not.toContain('status:count');
  });
  it('searches without accents and case, and makes new ids', () => {
    const all = termChoices('person');
    expect(searchTerms(all, 'ΜΕΡΕΣ ΠΕΡΙ').map((c) => c.key)).toContain('days');
    expect(searchTerms(all, 'zzzz')).toEqual([]);
    expect(nextFieldId([{ id: 'f2', kind: 'field', name: 'x', per: 'person', expr: A }])).toBe('f3');
    expect(nextFieldId([])).toBe('f1');
  });
});

describe('the trial, on the real engine', () => {
  const state = fakeState(16);
  const range = { from: '2026-10-01', to: '2026-10-15' };
  const expr = term([it_(A), op('div'), it_(DAYS), op('times'), num(10)]);
  const asks = trialQueries(expr, 'person', 'Υπηρεσίες ανά 10', range);
  it('asks the formula and each source, all cut by the person', () => {
    expect(asks.main.by).toEqual([{ field: '$who' }]);
    expect(asks.leaves).toHaveLength(1);
    expect(asks.leaves[0].measure).toEqual({ kind: 'count' });
  });
  it('gives a row for each person, and the total from the totals', () => {
    const main = runQuery(state, asks.main);
    const leaf = runQuery(state, asks.leaves[0]);
    expect(main.ok && leaf.ok).toBe(true);
    if (!main.ok || !leaf.ok) return;
    const view = buildTrial('person', expr, { main, leaves: [leaf], range }, state, { show: 'num', dec: 1 });
    expect(view.heads[0]).toBe('Άτομο');
    expect(view.count).toBe(main.rows.length);
    expect(view.leafTotals).toEqual([leaf.total]);
    expect(view.result).toBeCloseTo(Math.round((leaf.total / 15) * 10 * 100) / 100, 2);
    expect(view.total.label).toBe('Όλοι (' + main.rows.length + ')');
  });
  it('shows «—» for a division by 0 and names the example in the check', () => {
    const zero = term([it_(A), op('div'), OPEN, it_(DAYS), op('minus'), it_(DAYS), CLOSE]);
    const q = trialQueries(zero, 'person', 'x', range);
    const main = runQuery(state, q.main);
    const leaf = runQuery(state, q.leaves[0]);
    if (!main.ok || !leaf.ok) throw new Error('no answer');
    const view = buildTrial('person', zero, { main, leaves: [leaf], range }, state, {});
    expect(view.total.cells.at(-1)).toBe('—');
    expect(view.result).toBeNull();
    const lines = fieldChecks(
      [it_(A), op('div'), OPEN, it_(DAYS), op('minus'), it_(DAYS), CLOSE],
      zero,
      'person',
      view,
      {},
    );
    expect(lines.some((l) => l.text.startsWith('Διαίρεση με 0'))).toBe(true);
    expect(lines.find((l) => l.text.startsWith('«Όλοι»'))?.ok).toBe(false);
  });
  it('writes «Όλοι» from the totals with the numbers', () => {
    const main = runQuery(state, asks.main);
    const leaf = runQuery(state, asks.leaves[0]);
    if (!main.ok || !leaf.ok) throw new Error('no answer');
    const view = buildTrial('person', expr, { main, leaves: [leaf], range }, state, { dec: 1 });
    const toks = [it_(A), op('div'), it_(DAYS), op('times'), num(10)];
    const line = fieldChecks(toks, expr, 'person', view, { dec: 1 }).find((l) => l.text.startsWith('«Όλοι»'));
    expect(line?.text).toContain(fmtVal(leaf.total, 0) + ' ÷ 15 × 10 = ');
    expect(line?.text).toContain('όχι μέσος όρος των γραμμών');
  });
});

describe('picking an own field in step 1', () => {
  const total = { id: 'f1', kind: 'field' as const, name: 'Σύνολο', per: 'total' as const, expr: A };
  const person = { id: 'f2', kind: 'field' as const, name: 'Ανά άτομο', per: 'person' as const, expr: A };
  const q = {
    source: 'people' as const,
    range: { from: '2026-10-01', to: '2026-10-15' },
    measure: { kind: 'count' as const },
  };
  it('a total is the formula cut by the day, a person field is averaged by room', () => {
    const a = applyOwnPick(q, total);
    expect(a.measure).toMatchObject({ kind: 'formula', label: 'Σύνολο' });
    expect(a.source).toBe('duties');
    const b = applyOwnPick(q, person);
    expect(b.own?.[0].label).toBe('Ανά άτομο');
    expect(b.measure).toEqual({ kind: 'mean', field: b.own?.[0].key });
    expect(isOwnPick(b) && isOwnPick(a) && !isOwnPick(q)).toBe(true);
    expect(ownRows([total, person], b).map((r) => r.on)).toEqual([false, true]);
    expect(ownRows([total, person], b).map((r) => r.note)).toEqual(['σύνολο', 'ανά άτομο']);
  });
  it('a person field of cadre sources only is a number of the cadre, by rank', () => {
    const cadreExpr = { t: 'leaf' as const, source: 'cadreDuties' as const, measure: { kind: 'count' as const } };
    const c = applyOwnPick(q, { ...person, expr: cadreExpr });
    expect(c.source).toBe('cadre');
    expect(c.by).toEqual([{ field: 'rank' }]);
    expect(runQuery(fakeState(16), c).ok).toBe(true);
    expect(applyOwnPick(q, { ...person, expr: { t: 'days' } }).source).toBe('people');
  });
  it('the engine answers both', () => {
    const state = fakeState(16);
    expect(runQuery(state, applyOwnPick(q, total)).ok).toBe(true);
    expect(runQuery(state, applyOwnPick(q, person)).ok).toBe(true);
  });
});
