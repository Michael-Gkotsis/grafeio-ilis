// Every list and column of «Αναλύσεις» on a form of «Έντυπα»: `rec` tables and `x:` columns. A new thing or column is
// tested here with no new code: the lists are read from the catalogue.
import { describe, expect, it } from 'vitest';
import { resolveRec } from '../src/core/reports/recResolve';
import { readRec, recRow, type RecOf } from '../src/core/reports/recShape';
import { xDefs } from '../src/core/reports/xCols';
import { paperGrid } from '../src/core/tableview/paper';
import { THINGS } from '../src/core/tableview/things/catalogue';
import type { ThingKey } from '../src/core/tableview/types';
import { upper } from '../src/core/lib/text';
import { dmy } from '../src/core/lib/dates';
import { apply } from '../src/core/commands';
import { body, built, col, emptyForm, filled, paperOf, recForm, TODAY } from './support/rec-paper';
import { thingsWorld, WHEN } from './support/tableview-things-world';

const ALL: RecOf[] = ['soldier', ...(Object.keys(THINGS) as ThingKey[])];
const month = { k: 'month' as const };
const rec = (of: RecOf, more: object = {}) => ({ v: 1 as const, of, period: month, ...more });

/** A cell of the file as the page would write it. */
const shown = (v: unknown): string =>
  v instanceof Date ? dmy(v.toISOString().slice(0, 10)) : v === null || v === undefined ? '' : String(v);
/** The text of the page after the rules of a form: no «—», «ΝΑΙ» or empty, capitals, plain numbers. */
const onForm = (text: string, got: unknown, yesNo: boolean): string => {
  if (text === '—') return '';
  if (yesNo && (text === 'Ναι' || text === 'Όχι')) return text === 'Ναι' ? 'ΝΑΙ' : '';
  if (typeof got === 'number') return text.replace(/\./g, '').replace('−', '-');
  return upper(text);
};

describe('every column of every list', () => {
  it.each(ALL)('«%s»: each cell is the cell of the page', async (of) => {
    const s = thingsWorld();
    const [label, ...rest] = xDefs(s, of);
    // the app finds the headings of a sheet in its first 40 columns, so a wide list goes on more than one form
    for (let at = 0; at < rest.length; at += 39) await sameAsPage(s, of, [label, ...rest.slice(at, at + 39)]);
  });
});

async function sameAsPage(s: ReturnType<typeof thingsWorld>, of: RecOf, defs: ReturnType<typeof xDefs>) {
  const cols = defs.map((d, i) => col(d.k, 'Σ' + i));
  const heads = cols.map((c) => upper(c.h));
  const ids = defs.slice(1).map((d) => d.k.slice(2));
  const def = { v: 1 as const, row: recRow(of), cols: ids, period: month, ends: [] };
  const page = paperGrid(s, def, { ...WHEN, paper: TODAY });
  expect(page.problem).toBe('');
  const p = await paperOf(s, cols, recForm(rec(of)));
  const rows = page.rows.slice(0, 2000); // the most a table of a form takes
  expect(p.out.warnings).toHaveLength(page.rows.length > 2000 ? 1 : 0);
  const got = body(p.grid, heads, rows.length);
  expect(rows.length).toBeGreaterThan(0);
  const yesNo = defs.map((d) => of !== 'soldier' && d.w === 8);
  const want = rows.map((row, j) => row.map((t, i) => onForm(t, got[j][i], yesNo[i])));
  expect(got.map((row) => row.map(shown))).toEqual(want);
}

describe('a table of records', () => {
  it('numbers and dates are real numbers and dates of Excel', async () => {
    const s = thingsWorld();
    const km = await paperOf(s, [col('x:label', 'ΟΝΟΜΑ'), col('x:veh.km', 'ΧΛΜ')], recForm(rec('vehicle')));
    expect(body(km.grid, ['ΟΝΟΜΑ', 'ΧΛΜ'], 40).some((r) => typeof r[1] === 'number')).toBe(true);
    const cols = [col('x:label', 'ΟΝΟΜΑ'), col('x:seat.day', 'ΜΕΡΑ')];
    const p = await paperOf(s, cols, recForm(rec('seat')));
    const rows = body(p.grid, ['ΟΝΟΜΑ', 'ΜΕΡΑ'], 40);
    expect(rows.every((r) => r[1] instanceof Date)).toBe(true);
    expect(rows.flat()).not.toContain('—');
  });
  it('sort, filter and «only the first n»', async () => {
    const s = thingsWorld();
    const cols = [col('x:label', 'ΟΝΟΜΑ'), col('x:veh.km', 'ΧΛΜ')];
    const who = [[{ f: 'veh.km', op: 'min' as const, v: 1 }]];
    const p = await paperOf(s, cols, recForm(rec('vehicle', { who, sort: { col: 'veh.km', dir: 'down' }, n: 3 })));
    const km = body(p.grid, ['ΟΝΟΜΑ', 'ΧΛΜ'], 4).map((r) => (r[1] ?? null) as number | null);
    expect(km.slice(0, 3)).toEqual([...km.slice(0, 3)].sort((a, b) => b! - a!));
    expect(km[3]).toBeNull();
  });
  it('the old fields of the person of a row work: soldiers and cadre', async () => {
    const s = thingsWorld();
    const p = await paperOf(s, [col('aa', 'ΑΑ'), col('name', 'ΟΝΟΜΑ'), col('phone', 'ΤΗΛ')], recForm(rec('soldier')));
    const names = body(p.grid, ['ΑΑ', 'ΟΝΟΜΑ', 'ΤΗΛ'], 5);
    expect(names.map((r) => r[0])).toEqual([1, 2, 3, 4, 5]);
    expect(names.every((r) => typeof r[1] === 'string' && r[1])).toBe(true);
    const c = await paperOf(s, [col('name', 'ΟΝΟΜΑ'), col('rank', 'ΒΑΘ')], recForm(rec('cadre')));
    expect(body(c.grid, ['ΟΝΟΜΑ', 'ΒΑΘ'], 3).every((r) => r[0] && r[1])).toBe(true);
  });
  it('a combination of an `x:` column and a field, on a list with and with no person', async () => {
    const s = thingsWorld();
    const o = { parts: ['x:label', 'x:veh.type'], fmt: '{1} / {2}' };
    const p = await paperOf(s, [col('combo', 'ΟΧΗΜΑ', { o }), col('aa', 'ΑΑ')], recForm(rec('vehicle')));
    expect(String(body(p.grid, ['ΟΧΗΜΑ', 'ΑΑ'], 1)[0][0])).toMatch(/ \/ /);
    const o2 = { parts: ['name', 'x:dt.disch'], fmt: '{1} ({2})' };
    const q = await paperOf(s, [col('combo', 'ΑΝΔΡΑΣ', { o: o2 }), col('aa', 'ΑΑ')], recForm(rec('soldier')));
    expect(String(body(q.grid, ['ΑΝΔΡΑΣ', 'ΑΑ'], 1)[0][0])).toMatch(/^\S.*/);
  });
  it('splits by room when the rows have soldiers; a vehicle list stays on one sheet', async () => {
    const s = thingsWorld();
    const cols = [col('x:label', 'ΟΝΟΜΑ'), col('x:f.room', 'ΘΑΛ')];
    const p = await paperOf(s, cols, recForm(rec('soldier'), { split: 'room' }));
    expect(p.names.length).toBeGreaterThan(1);
    const rows = p.grids.map((g) => body(g, ['ΟΝΟΜΑ', 'ΘΑΛ'], 80).filter((r) => r[0]));
    for (const sheet of rows) expect(new Set(sheet.map((r) => r[1])).size).toBe(1);
    const page = paperGrid(s, { v: 1, row: { by: 'person' }, cols: ['f.room'], period: month, ends: [] }, WHEN);
    expect(rows.flat()).toHaveLength(page.rows.length);
    const v = await paperOf(s, [col('x:label', 'ΟΝΟΜΑ')], recForm(rec('vehicle'), { split: 'room' }));
    expect(v.names).toHaveLength(1);
  });
  it('is also table 2 of a form, with more than 200 rows and with none', async () => {
    const s = thingsWorld();
    const first = [col('x:label', 'ΟΝΟΜΑ')];
    const more = [{ id: 'm1', title: 'ΘΕΣΕΙΣ', kind: 'blank' as const, cols: [col('x:seat.day', 'ΜΕΡΑ')], nrows: 1 }];
    const stored = {
      id: 'm1',
      kind: 'blank' as const,
      head: 1,
      cols: [],
      pick: { from: 'all' as const, mode: 'all' as const },
      sort: 'name' as const,
    };
    const r0 = recForm(rec('vehicle'), { more: [{ ...stored, rec: rec('seat') }] });
    const p = await paperOf(s, first, r0, TODAY, { more });
    const page = paperGrid(s, { v: 1, row: recRow('seat'), cols: ['seat.day'], period: month, ends: [] }, WHEN);
    expect(page.rows.length).toBeGreaterThan(200);
    expect(p.grid.flat().filter((v) => v instanceof Date)).toHaveLength(Math.min(page.rows.length, 2000));
    const who = [[{ f: 'veh.km', op: 'min' as const, v: 999999 }]];
    const none = await paperOf(s, first, recForm(rec('vehicle', { who })));
    expect(body(none.grid, ['ΟΝΟΜΑ'], 3).flat()).toEqual([null, null, null]);
    expect(none.out.warnings).toEqual([]);
  });
  it('a column that is gone stays empty and one warning names it', async () => {
    const s = thingsWorld();
    const cols = [col('x:label', 'ΟΝΟΜΑ'), col('x:seat.day', 'ΠΑΛΙΑ'), col('x:veh.km', 'ΧΛΜ')];
    const p = await paperOf(s, cols, recForm(rec('vehicle')));
    const [row] = body(p.grid, ['ΟΝΟΜΑ', 'ΠΑΛΙΑ', 'ΧΛΜ'], 1);
    expect(row[0]).toBeTruthy();
    expect(row[1]).toBeNull();
    expect(p.out.warnings).toEqual(['Η στήλη «ΠΑΛΙΑ» δεν ταιριάζει σε αυτές τις γραμμές. Μένει κενή.']);
    const g = await paperOf(s, [col('x:veh.nothing', 'ΣΒΗΣΤΗ'), col('x:label', 'ΟΝΟΜΑ')], recForm(rec('vehicle')));
    expect(g.out.warnings).toEqual(['Δεν υπάρχει πια η στήλη «ΣΒΗΣΤΗ». Μένει κενή.']);
  });
  it('a `rec` that cannot be read, or that the engine refuses: headings, no rows, a sentence', async () => {
    const s = thingsWorld();
    const cols = [col('x:label', 'ΟΝΟΜΑ')];
    for (const bad of [null, 5, { v: 2 }, rec('ships' as RecOf), { ...rec('vehicle'), period: { k: 'decade' } }]) {
      expect(readRec(bad)).toBeNull();
      if (bad === null) continue;
      const p = await paperOf(s, cols, recForm(bad));
      expect(p.out.warnings).toEqual(['Ο πίνακας «Δοκιμή» δεν διαβάστηκε και μένει κενός.']);
      expect(body(p.grid, ['ΟΝΟΜΑ'], 2).flat()).toEqual([null, null]);
    }
    const who = [[{ f: 'veh.gone', op: 'yes' as const }]];
    const p = await paperOf(s, cols, recForm(rec('vehicle', { who })));
    expect(p.out.warnings).toHaveLength(1);
    expect(p.out.warnings[0]).toContain('veh.gone');
    expect(body(p.grid, ['ΟΝΟΜΑ'], 1).flat()).toEqual([null]);
  });
  it('unknown fields of a newer version are left out, not refused', () => {
    expect(readRec({ ...rec('vehicle'), colour: 'red', n: -1 })).toEqual(rec('vehicle'));
  });
});

describe('`x:` columns in the lists of people', () => {
  const page = (s: ReturnType<typeof thingsWorld>, ids: string[], period: object = month) =>
    paperGrid(s, { v: 1, row: { by: 'person' }, cols: ids, period: period as never, ends: [] }, WHEN);
  it('soldiers: the value of each row is the value of that soldier, each column with its own days', async () => {
    const s = thingsWorld();
    const year = { k: 'year' as const };
    const cols = [
      col('name', 'ΟΝΟΜΑ'),
      col('x:pd.duty', 'ΜΗΝΑΣ'),
      col('x:pd.duty', 'ΕΤΟΣ', { o: { per: year } }),
      col('combo', 'ΜΑΖΙ', { o: { parts: ['x:pd.duty', 'x:label'], fmt: '{1} {2}' } }),
    ];
    const p = await paperOf(s, cols, emptyForm('people'));
    expect(p.out.warnings).toEqual([]);
    const rows = body(p.grid, ['ΟΝΟΜΑ', 'ΜΗΝΑΣ', 'ΕΤΟΣ', 'ΜΑΖΙ'], 10);
    const of = (period: object) => new Map(page(s, ['pd.duty'], period).rows.map((r) => [upper(r[0]), r[1]]));
    const [m, y] = [of(month), of(year)];
    for (const [name, mine, all, both] of rows) {
      expect(String(mine)).toBe(m.get(String(name)));
      expect(String(all)).toBe(y.get(String(name)));
      expect(String(both)).toBe(String(mine) + ' ' + String(name));
    }
    expect(rows.some((r) => r[1] !== r[2])).toBe(true);
  });
  it('cadre take `cadre.*`, a soldier column on them stays empty with a warning', async () => {
    const s = thingsWorld();
    const cols = [col('name', 'ΟΝΟΜΑ'), col('x:cadre.duties', 'ΥΠ'), col('x:pd.duty', 'ΞΕΝΗ')];
    const p = await paperOf(s, cols, emptyForm('cadre'));
    const rows = body(p.grid, ['ΟΝΟΜΑ', 'ΥΠ', 'ΞΕΝΗ'], 3);
    expect(rows.every((r) => typeof r[1] === 'number' && r[2] === null)).toBe(true);
    expect(p.out.warnings).toEqual(['Η στήλη «ΞΕΝΗ» δεν ταιριάζει σε αυτές τις γραμμές. Μένει κενή.']);
  });
  it.each(['status', 'duty', 'weapon', 'wmove'] as const)(
    '«%s» rows take the columns of their soldier',
    async (kind) => {
      const s = thingsWorld();
      const p = await paperOf(s, [col('last', 'ΕΠ'), col('x:label', 'ΟΝΟΜΑ')], emptyForm(kind));
      const rows = body(p.grid, ['ΕΠ', 'ΟΝΟΜΑ'], 5).filter((r) => r[0]);
      expect(rows.length).toBeGreaterThan(0);
      for (const [last, full] of rows) expect(String(full).startsWith(String(last))).toBe(true);
    },
  );
  it('a blank table takes the columns of the person of each row, and typed cells win', async () => {
    const s = thingsWorld();
    const man = s.people.find((p) => p.active)!;
    const boss = s.cadreList.find((c) => c.active)!;
    const r0 = emptyForm('blank', {
      who: ['p:' + man.id, 'c:' + boss.id, null],
      pick: { from: 'all', mode: 'all', n: 3 },
    });
    const o = { vals: ['', '', 'χέρι'] };
    const p = await paperOf(s, [col('x:label', 'ΟΝΟΜΑ', { o })], r0, TODAY, { nrows: 3, who: r0.who });
    const got = body(p.grid, ['ΟΝΟΜΑ'], 3).flat();
    expect(got).toEqual([upper(man.last + ' ' + man.first), upper(boss.last + ' ' + boss.first), 'ΧΕΡΙ']);
  });
});

describe('what is stored', () => {
  it('a form with no `rec` and no `x:` column comes back as the same object', () => {
    const r = emptyForm('people', { cols: [{ c: 1, f: 'name' }] });
    expect(resolveRec(thingsWorld(), r, TODAY).r).toBe(r);
  });
  it('the command keeps `rec` and `per`; the values of one paper are never in the saved form', async () => {
    const s = thingsWorld();
    const { r, tpl } = await built(s, [col('x:veh.km', 'ΧΛΜ', { o: { per: { k: 'year' } } })], recForm(rec('vehicle')));
    const saved = apply(
      s,
      { t: 'setSettings', settings: { reports: [r] }, text: 'x' },
      { today: TODAY, newId: () => 'n1' },
    ).state;
    const kept = saved.settings.reports![0];
    expect(kept.rec).toEqual(rec('vehicle'));
    expect(kept.cols[0].o).toEqual({ per: { k: 'year' } });
    const before = JSON.stringify(kept);
    await filled(saved, tpl, kept);
    expect(JSON.stringify(kept)).toBe(before);
    expect(JSON.stringify(resolveRec(saved, kept, TODAY).r)).toContain('xv');
    expect(before).not.toContain('xv');
  });
});
