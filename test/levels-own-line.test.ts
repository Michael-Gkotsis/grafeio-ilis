// The own office of a higher office as a line of the totals: who counts, the line of «Σήμερα», the paper and the words.
import { describe, expect, it } from 'vitest';
import { unitSumStale, unitSumTable, unitSumWord, type OrgFile, type UnitSumLine } from '../src/core/org';
import { ownCounts } from '../src/core/org/ownPart';
import { ownRows, selfOffice } from '../src/core/org/ownLine';
import { markOf, officesBelow, todayCells } from '../src/renderer/pages/unit-today/model/view';
import { officeWords, totalRow } from '../src/core/org';
import { countWords } from '../src/renderer/pages/tableview/model/countWords';
import type { TableAnswer, TableDef, TRow } from '../src/core/tableview';
import { emptyState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const DAY = '2026-12-10';
const org: OrgFile = {
  self: { id: 'u', level: 'unit', name: '1η Μονάδα' },
  remindDays: 1,
  children: [{ id: 'c1', level: 'company', name: '1ος Λόχος', last: { at: DAY + 'T08:00:00', file: 'a.gil' } }],
};
const nobody = emptyState();
const staff = fakeState(5);

describe('when the own office counts', () => {
  it('needs an active soldier, an active cadre member or a typed cadre number', () => {
    expect(ownCounts(nobody)).toBe(false);
    expect(ownCounts({ ...staff, people: staff.people.map((p) => ({ ...p, active: false })) })).toBe(false);
    expect(ownCounts(staff)).toBe(true);
    expect(ownCounts({ ...nobody, settings: { ...nobody.settings, cadre: { ...nobody.settings.cadre, x: 2 } } })).toBe(
      true,
    );
  });
  it('and offices below: without them, or without people, there is no line', () => {
    expect(selfOffice(org, staff)).toEqual({ ...org.self, self: true });
    expect(ownRows({ ...org, children: [] }, staff, DAY)).toEqual([]);
    expect(ownRows(org, nobody, DAY)).toEqual([]);
  });
});

const childLine = {
  office: org.children[0],
  row: { total: 40, apo: 4, kol: 2, avail: 34, guardsN: 3 },
  last: org.children[0].last,
  fresh: { ok: true as const },
};

describe('«Σήμερα» of all offices', () => {
  const lines = [...ownRows(org, staff, DAY), childLine];
  it('has the own office first, with numbers and no package words, and adds it to «Σύνολο»', () => {
    expect(lines[0]).toMatchObject({ office: { id: 'u', name: '1η Μονάδα' }, self: true });
    expect(markOf(lines[0])).toBeNull();
    expect(todayCells(lines, new Map()).get('u')?.[2]).toBe(5);
    expect(totalRow(lines)?.total).toBe(45);
  });
  it('takes the words from the offices below only', () => {
    expect(officeWords(officesBelow(lines)).one).toBe('λόχος');
    expect(officesBelow(lines).map((o) => o.id)).toEqual(['c1']);
  });
});

describe('«Συγκεντρωτική δύναμη»', () => {
  const below: UnitSumLine[] = [childLine];
  const mine = (s: typeof staff): UnitSumLine[] =>
    ownRows(org, s, DAY).map((l) => ({ ...l, last: { at: DAY, file: '' } }));
  it('has the own office in row 1, in «ΣΥΝΟΛΟ», with the day of its data and the word of all the rows', () => {
    const t = unitSumTable([...mine(staff), ...below], DAY);
    expect(t.rows.map((r) => r.cells.slice(0, 3))).toEqual([
      [1, '1η ΜΟΝΑΔΑ', 5],
      [2, '1ος ΛΟΧΟΣ', 40],
    ]);
    expect(t.rows[0].cells[7]).toBe('10/12/2026');
    expect(t.total?.[2]).toBe(45);
    expect(t.heads[1]).toBe(unitSumWord([org.self, ...org.children]));
    expect(t.heads[1]).toBe('ΓΡΑΦΕΙΟ');
  });
  it('never says the own numbers are old', () => {
    expect(unitSumStale(mine(staff), '2027-01-05')).toEqual([]);
  });
  it('with no own people is the table of today', () => {
    expect(unitSumTable([...mine(nobody), ...below], DAY)).toEqual(unitSumTable(below, DAY));
  });
});

describe('the words of a table of offices', () => {
  const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' } };
  const line = (key: string, self?: true): TRow => ({
    key,
    label: key,
    kind: 'row',
    cells: [1],
    ...(self ? { self } : {}),
  });
  const answer = (more: Partial<TableAnswer>): TableAnswer => ({
    ok: true,
    from: DAY,
    to: DAY,
    ref: DAY,
    rows: [line('u', true), line('c1'), line('c2')],
    ends: [],
    ages: [],
    officeWords: ['λόχος', 'λόχοι'],
    ...more,
  });
  it('do not count the own office as an office below', () => {
    expect(countWords(def, answer({}))).toBe('2 λόχοι');
  });
  it('nor with a line hidden by hand or filtered out', () => {
    const rows = [line('c1'), line('c2')];
    expect(countWords(def, answer({ rows, self: 'filtered', shown: { n: 2, of: 3, hidden: 0 } }))).toBe('2 λόχοι');
    expect(countWords(def, answer({ rows, self: 'hidden', shown: { n: 2, of: 3, hidden: 1 } }))).toBe('2 λόχοι');
  });
  it('say «γραφεία» for a comparison with the own office in it', () => {
    const cmp: TableDef = { ...def, cmp: { by: 'office', ids: ['u', 'c1'] } };
    expect(countWords(cmp, answer({}))).toBe('2 γραφεία');
  });
});
