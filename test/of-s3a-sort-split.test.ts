// «Σειρά» by an own field and one sheet for each value of one: the order, the sheets and what an older version reads.
import { describe, expect, it } from 'vitest';
import { groupsOf, outPlan, splitFits } from '../src/core/reports/groups';
import { candidates, defaultPick, rowsOf } from '../src/shared/reports';
import { D, form, run, world } from './support/of-s3a-world';

const ids = (rows: unknown[]) => rows.map((x) => (x as { id: number }).id);

describe('order by an own field', () => {
  it('numbers and dates by value, no value last, ties by name; `sort` stays name', () => {
    const { s, keys } = world();
    const r = form({ sortBy: keys.num });
    expect(ids(rowsOf(s, r, D)).slice(0, 3)).toEqual([2, 1, 3]);
    expect(ids(rowsOf(s, form({ sortBy: keys.date }), D)).slice(0, 2)).toEqual([2, 1]);
    expect(r.sort).toBe('name');
  });
  it('a hidden field leaves the order by name', () => {
    const { s, keys } = world();
    const f = s.ownFields!.find((x) => 'of:' + x.id === keys.num)!;
    const hid = run(s, { t: 'saveOwnField', field: { ...f, hidden: true } });
    expect(ids(rowsOf(hid, form({ sortBy: keys.num }), D))).toEqual(ids(rowsOf(hid, form({}), D)));
  });
});

describe('one sheet for each value', () => {
  const rows = (s: ReturnType<typeof world>['s']) => candidates(s, { kind: 'people', pick: defaultPick() }, D);

  it('sheets in the order of the list, «ΧΩΡΙΣ …» last, each man on one sheet', () => {
    const { s, keys } = world();
    const g = groupsOf(s, 'people', rows(s), keys.one);
    expect(g.map((x) => x.label)).toEqual(['Β', 'Γ', 'Δ', 'ΧΩΡΙΣ ΔΙΠΛΩΜΑ']);
    expect(g.reduce((n, x) => n + x.rows.length, 0)).toBe(6);
    expect(groupsOf(s, 'people', rows(s), keys.yes).map((x) => x.label)).toEqual(['ΝΑΙ', 'ΟΧΙ', 'ΧΩΡΙΣ ΚΟΛΥΜΒΗΤΗΣ']);
  });
  it('only «Μία από λίστα» and «Ναι / Όχι», for the persons of the kind; cadre with a field of στελέχη', () => {
    const { s, keys } = world();
    expect(splitFits(s, 'people', keys.many)).toBe(false);
    expect(splitFits(s, 'people', keys.num)).toBe(false);
    expect(splitFits(s, 'cadre', keys.one)).toBe(true);
    expect(splitFits(s, 'cadre', 'room')).toBe(false);
    expect(splitFits(s, 'blank', keys.one)).toBe(false);
    const g = groupsOf(s, 'cadre', candidates(s, { kind: 'cadre', pick: defaultPick() }, D), keys.one);
    expect(g.map((x) => x.label)).toEqual(['Β']);
    expect(
      groupsOf(s, 'duty', candidates(s, { kind: 'duty', pick: defaultPick() }, D), keys.one).map((x) => x.label),
    ).toEqual(['Β', 'Γ']);
  });
  it('the plan says the sheets; an older version (no splitBy) makes one', () => {
    const { s, keys } = world();
    const r = form({ split: 'none', splitBy: keys.one });
    const plan = outPlan(s, r, rows(s), D);
    expect(plan.groups).toHaveLength(4);
    expect(plan.text).toContain('για κάθε τιμή του πεδίου «Δίπλωμα»');
    expect(outPlan(s, { ...r, splitBy: undefined }, rows(s), D).groups).toEqual([]);
  });
});
