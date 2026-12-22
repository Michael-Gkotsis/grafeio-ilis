// «Αναλύσεις»: own columns on the tables of other things (seats, cadre, vehicles, «Μόνο οι ομάδες», «Όλη η Μονάδα»).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  colTexts,
  mergeAnswers,
  officeDef,
  ownError,
  ownPlan,
  runTable,
  termCols,
  textsOf,
  type OwnCol,
  type TableAnswer,
  type TableDef,
  type Term,
  type ThingKey,
} from '../src/core/tableview';
import type { AppState } from '../src/shared/domain';
import { thingDef, thingsWorld, TODAY, WHEN } from './support/tableview-things-world';

let s: AppState;
beforeAll(() => {
  s = thingsWorld();
});

const c = (id: string): Term => ({ t: 'col', id });
const own = (f: Term, more: Partial<OwnCol> = {}): OwnCol => ({
  id: 'own:aaaaaa',
  name: 'Δική',
  kind: 'free',
  f,
  show: 'num',
  dec: 0,
  end: 'same',
  ...more,
});
const run = (def: TableDef): TableAnswer => {
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const items = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row');
const totalOf = (a: TableAnswer) => a.ends.find((e) => e.key === 'total')!.cells;
const month = { period: { k: 'month' as const } };
const of = (def: TableDef, more: Partial<TableDef['row']>): TableDef => ({
  ...def,
  row: { ...def.row, ...more } as never,
});

describe('own columns on things', () => {
  const sum = own({ t: 'op', op: 'plus', a: c('seat.armed'), b: c('seat.empty') });
  const seat = (more: Partial<TableDef> = {}) =>
    thingDef('seat', ['seat.armed', 'seat.empty', sum.id], { own: [sum], ...month, ...more });

  it('a sum on the groups of seats is counted on the group lines, and «Σύνολο» has it', () => {
    const a = run(of(seat(), { under: 'seat.service' }));
    const groups = a.rows.filter((r) => r.kind === 'group');
    expect(groups.length).toBeGreaterThan(1);
    for (const g of groups) expect(g.cells[2]).toBe((g.cells[0] as number) + (g.cells[1] as number));
    const t = totalOf(a);
    expect(t[2]).toBe((t[0] as number) + (t[1] as number));
    expect(t[2]).toBeGreaterThan(0);
  });

  it('«Μόνο οι ομάδες» sorts by an own column, the lines keep their sums', () => {
    const a = run(of(seat({ sort: { col: sum.id, dir: 'down' } }), { under: 'seat.service', fold: true }));
    const values = items(a).map((r) => r.cells[2] as number);
    expect(values.length).toBeGreaterThan(1);
    expect(values).toEqual([...values].sort((x, y) => y - x));
  });

  it('a percentage on cadre divides by the total', () => {
    const share = own({ t: 'share', of: c('cadre.duties') }, { show: 'pct', dec: 1 });
    const a = run(thingDef('cadre', ['cadre.duties', share.id], { own: [share], ...month }));
    const all = totalOf(a)[0] as number;
    expect(all).toBeGreaterThan(0);
    for (const r of items(a)) expect(r.cells[1]).toBeCloseTo(((r.cells[0] as number) / all) * 100, 8);
    expect(totalOf(a)[1]).toBeCloseTo(100, 8);
  });

  it('«Θέση στη σειρά» on vehicles: the largest is 1, the total line has none', () => {
    const rank = own({ t: 'rank', of: c('veh.dist'), dir: 'down' });
    const a = run(thingDef('vehicle', ['veh.dist', rank.id], { own: [rank], ...month }));
    const rows = items(a);
    const best = Math.max(...rows.map((r) => (r.cells[0] as number) ?? 0));
    for (const r of rows.filter((x) => x.cells[0] === best)) expect(r.cells[1]).toBe(1);
    expect(a.ends.every((e) => e.key !== 'total' || e.cells[1] === null)).toBe(true);
  });

  it('a column of another thing is not offered and is refused by name', () => {
    const texts = textsOf(s, thingDef('cadre', []));
    const cadre = { by: 'thing' as const, of: 'cadre' as ThingKey };
    expect(termCols(texts, cadre).every((t) => t.of === 'cadre')).toBe(true);
    expect(termCols(colTexts(s), cadre)).toEqual([]);
    expect(ownError(sum, texts, cadre)).toContain('δεν υπάρχει πια');
    const r = runTable(s, thingDef('cadre', [sum.id], { own: [sum] }), WHEN);
    expect(r.ok).toBe(false);
  });

  it('«Όλη η Μονάδα»: each office adds on its own lines, the total comes from the totals', () => {
    const def = seat();
    const plan = ownPlan(def);
    const parts = ['a', 'b'].map((id) => ({ id, name: id, day: TODAY, answer: run(officeDef(plan.base, id)) }));
    const period = { from: TODAY, to: TODAY, ref: TODAY };
    const merged = plan.finish(mergeAnswers(plan.base, textsOf(s, def), parts, period)) as TableAnswer;
    const one = totalOf(run(def));
    expect(totalOf(merged)).toEqual(one.map((v) => 2 * (v as number)));
    for (const r of items(merged)) expect(r.cells[2]).toBe((r.cells[0] as number) + (r.cells[1] as number));
  });
});
