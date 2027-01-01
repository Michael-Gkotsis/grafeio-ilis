// «Πίνακας με αριθμούς»: every day column of «Αναλύσεις» is a measure `x:<column id>`.
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogueOf, runTable } from '../src/core/tableview';
import { dayMetricsOf, SAME_AS_OLD, sameAsOld } from '../src/core/reports/dayMetrics';
import { formMetricByTag, formMetricGroups, formMetricOf } from '../src/core/reports/formMetrics';
import { blankTags } from '../src/core/reports/blankTags';
import { blankFill, metricFn } from '../src/core/reports/blankFill';
import { metricsOf } from '../src/core/reports/metrics';
import { vctx } from '../src/core/reports/valueCtx';
import { evalTables, rowValue, valsMissing } from '../src/core/reports/valueEval';
import { isMan, markRow, rowOn } from '../src/core/reports/valueRows';
import { tagId } from '../src/core/reports/valueTags';
import { strengthAt } from '../src/core/duty/presence';
import { addDays } from '../src/core/lib/dates';
import type { VRow } from '../src/core/model/reportTypes';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, thingsWorld } from './support/tableview-things-world';

let s: AppState;
// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(() => {
  s = thingsWorld();
}, 60_000);

const row = (metric: string, more: Partial<VRow> = {}): VRow => ({
  label: 'Γραμμή',
  expr: [{ sign: '+', metric }],
  ...more,
});
const at = (d: string) => strengthAt(s.rules, d, WHEN.today, WHEN.now);
const value = (d: string, r: VRow) => rowValue(s, d, at(d), r, vctx(s, d, at(d), WHEN.today));

describe('the extra measures', () => {
  it('give the number of the cell of «Αναλύσεις» on every day', () => {
    const list = dayMetricsOf(s);
    expect(list.length).toBeGreaterThan(80);
    for (const i of [0, -3, -12, 4]) {
      const d = addDays(TODAY, i);
      const ids = list.map((m) => m.id.slice(2));
      for (let from = 0; from < ids.length; from += 12) {
        const cols = ids.slice(from, from + 12);
        const r = runTable(s, { v: 1, row: { by: 'day' }, cols, period: { k: 'range', from: d, to: d } }, WHEN);
        if (!r.ok) throw new Error(r.error);
        const got = cols.map((id) => [d, id, value(d, row('x:' + id))]);
        expect(got).toEqual(cols.map((id, k) => [d, id, r.rows[0].cells[k]]));
      }
    }
  }, 30_000);

  it('leave out a column whose number an old measure gives', () => {
    const old = new Set(metricsOf(s).map((m) => m.id));
    const extra = dayMetricsOf(s).map((m) => m.id.slice(2));
    expect(extra.filter((id) => old.has(id))).toEqual([]);
    const cols = catalogueOf(s).filter((c) => c.day && c.rows.includes('day'));
    expect(extra.length + cols.filter((c) => sameAsOld(s, c.id)).length).toBe(cols.length);
    for (const [col, to] of SAME_AS_OLD) {
      if (col.endsWith(':')) continue;
      expect([col, cols.some((c) => c.id === col), old.has(to)]).toEqual([col, true, true]);
      for (const d of [TODAY]) {
        const r = runTable(s, { v: 1, row: { by: 'day' }, cols: [col], period: { k: 'range', from: d, to: d } }, WHEN);
        expect([col, r.ok && r.rows[0].cells[0]]).toEqual([col, value(d, row(to))]);
      }
    }
  });

  it('never take the label of an old measure, which also wins a {ΕΤΙΚΕΤΑ}', () => {
    const old = new Set(metricsOf(s).map((m) => tagId(m.label)));
    expect(dayMetricsOf(s).filter((m) => old.has(tagId(m.label)))).toEqual([]);
    for (const m of metricsOf(s).slice(0, 40)) expect(formMetricByTag(s, m.label)?.id).not.toMatch(/^x:/);
    expect(formMetricByTag(s, 'Στελέχη σε άδεια')?.id).toBe('x:cadre.leave');
    const groups = formMetricGroups(s);
    expect(new Set(groups.map((g) => g.group)).size).toBe(groups.length);
    expect(groups.find((g) => g.group === 'Λήξεις')?.items.map((m) => m.id)).toContain('x:ends.week');
    expect(formMetricOf(s, 'x:no.such')).toBeUndefined();
  });

  it('a number kept only for today gives «—» on another day, never 0', () => {
    const d = addDays(TODAY, -2);
    expect(value(TODAY, row('x:veh.all'))).not.toBeNull();
    expect(value(d, row('x:veh.all'))).toBeNull();
    const sum = { ...row('str.total'), expr: [...row('str.total').expr, ...row('x:veh.all').expr] };
    expect(value(d, sum)).toBeNull();
    expect(value(d, row('str.total', { percentOf: row('x:veh.all').expr }))).toBeNull();
    const cell = blankFill(
      '{Οχήματα (όλα)}',
      blankTags(
        s,
        {},
        [],
        metricFn(s, d, () => at(d), WHEN.today),
        () => '',
      ),
    );
    expect(cell).toEqual({ v: '—' });
  });

  it('a set of men takes «Μόνο κάποιοι…» and counts each man once', () => {
    const all = value(TODAY, row('x:miss.weapon'))!;
    const room = s.people.find((p) => p.active && !p.weapon && p.room)!.room!;
    const one = value(TODAY, { label: 'α', expr: [{ sign: '+', metric: 'x:miss.weapon', filter: { room } }] })!;
    expect(one).toBeGreaterThan(0);
    expect(one).toBeLessThanOrEqual(all);
    const twice = { label: 'α', expr: [...row('x:miss.weapon').expr, ...row('x:miss.weapon').expr] };
    expect(value(TODAY, twice)).toBe(all);
  });
});

describe('a stored row with an extra measure', () => {
  /** The rule of an older version: a hand value wins; a measure it does not know is skipped. */
  const oldRule = (r: VRow): string | number => {
    if (r.man != null) return r.man.trim() ? r.man : '—';
    const known = new Set(metricsOf(s).map((m) => m.id));
    return r.expr.filter((t) => known.has(t.metric)).length;
  };

  it('is a hand value that is empty for an older version, and computed here', () => {
    const marked = markRow(row('x:cadre.leave'));
    expect(marked).toMatchObject({ man: '', calc: true });
    expect(oldRule(marked)).toBe('—');
    expect(isMan(marked)).toBe(false);
    expect(rowOn(marked)).toBe(true);
    expect(value(TODAY, marked)).toBe(value(TODAY, row('x:cadre.leave')));
    const [t] = evalTables(s, TODAY, at(TODAY), [{ id: 't', title: '', rows: [marked] }], WHEN.today);
    expect(t.rows[0].txt).toBeUndefined();
    expect(valsMissing(s, [{ id: 't', title: '', rows: [markRow(row('x:gone'))] }])).toEqual(['x:gone']);
    expect(markRow(row('str.total', { percentOf: row('x:cadre.leave').expr }))).toMatchObject({ calc: true });
  });

  it('loses the mark when no extra measure is left, and a real hand value stays', () => {
    const back = markRow({ ...markRow(row('x:cadre.leave')), expr: row('str.total').expr });
    expect(back).toEqual(row('str.total'));
    const hand = row('x:cadre.leave', { man: '7' });
    expect(markRow(hand)).toBe(hand);
    const plain = row('str.total');
    expect(markRow(plain)).toBe(plain);
  });
});
