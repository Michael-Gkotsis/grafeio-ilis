// L6.1: the pure core of the Excel packages (carrier sheet, fill-in form, kept sums).
import { describe, expect, it } from 'vitest';
import { packName } from '../src/main/features/org/names';
import { XL_CHUNK, carrierCells, carrierName, isCarrierName, readCarrier } from '../src/core/org/xlCarrier';
import {
  FORM_COLS,
  FORM_MAX_DAYS,
  formLayout,
  formMetaCells,
  readFormMeta,
  readFormRows,
  readSums,
  takeSums,
  type FormMeta,
} from '../src/core/org/xlForm';

const META = { from: 'Α', to: 'Β', at: '2026-12-17T10:20:30' };

describe('carrier', () => {
  it.each([0, 5, 100000, XL_CHUNK, XL_CHUNK + 1, XL_CHUNK * 2])('round trip of %i characters', (n) => {
    const b64 = 'abcdefghij'.repeat(Math.ceil(n / 10)).slice(0, n);
    const cells = carrierCells(b64, 'ff00', META);
    expect(cells.slice(7).every((r) => r.length === 1 && r[0].length <= XL_CHUNK)).toBe(true);
    expect(cells[6]).toEqual(['parts', String(Math.ceil(n / XL_CHUNK))]);
    const got = readCarrier(cells);
    expect(got).toEqual({ ok: true, b64, sha1: 'ff00', ...META });
  });

  it('reads numbers, null and spaces in key cells', () => {
    const cells: unknown[][] = carrierCells('12345', 'aa', META);
    cells[0] = [' ΓΛ ', 'carrier', 1];
    cells[4] = ['len ', 5];
    cells[7] = [12345];
    expect(readCarrier(cells)).toMatchObject({ ok: true, b64: '12345' });
  });

  it('refuses every bad shape without throwing', () => {
    const good = carrierCells('abc', 'aa', META);
    const bad: unknown[] = [
      null,
      undefined,
      {},
      'x',
      [],
      [[1]],
      [['ΓΛ', 'form', '1']],
      [['ΓΛ', 'carrier', 'x']],
      good.slice(0, 7),
      [...good.slice(0, 4), ['len', '4'], ...good.slice(5)],
      good.map((r, i) => (i === 7 ? [null] : r)),
      [...good.slice(0, 5), ['sha', 'aa'], ...good.slice(6)],
    ];
    for (const b of bad) expect(readCarrier(b).ok).toBe(false);
    const newer = good.map((r, i) => (i === 0 ? ['ΓΛ', 'carrier', '2'] : r));
    expect(readCarrier(newer)).toEqual({ ok: false, error: 'Το αρχείο είναι από νεότερη έκδοση της εφαρμογής.' });
    expect(readCarrier(good.slice(0, 7))).toEqual({ ok: false, error: 'Το αρχείο Excel δεν έχει όλο το πακέτο.' });
  });

  it('knows carrier names', () => {
    expect(isCarrierName('Α προς Β 17-12-2026 102030.XLSX')).toBe(true);
    expect(isCarrierName('Α προς Β.gil')).toBe(false);
    expect(isCarrierName('ΗΚΑΙ 17-12-2026.xlsx')).toBe(false);
  });

  it('names a file like the .gil package apart from the extension', () => {
    const at = new Date(2026, 11, 7, 9, 5, 3);
    const name = carrierName('Α/Β', 'Γ', at);
    expect(name).toBe('Α_Β προς Γ 07-12-2026 090503.xlsx');
    expect(name.replace(/\.xlsx$/, '')).toBe(packName('Α/Β', 'Γ', '2026-12-07T09:05:03').replace(/\.gil$/, ''));
  });
});

const FORM: FormMeta = {
  v: 1,
  kind: 'form',
  to: 'u1',
  office: 'c1',
  name: 'Φυλάκιο',
  from: '2026-12-01',
  until: '2026-12-31',
  made: '2026-12-01T08:00:00',
};

describe('form meta and layout', () => {
  it('round trips the meta', () => {
    expect(readFormMeta(formMetaCells(FORM))).toEqual({ ok: true, meta: FORM });
  });
  it('refuses junk and newer versions', () => {
    const junk = [null, {}, [[1]], 'x', [['ΓΛ', 'carrier', '1']], formMetaCells(FORM).slice(0, 3)];
    for (const b of junk) expect(readFormMeta(b).ok).toBe(false);
    const newer = formMetaCells(FORM);
    newer[0] = ['ΓΛ', 'form', '9'];
    expect(readFormMeta(newer)).toEqual({ ok: false, error: 'Το αρχείο είναι από νεότερη έκδοση της εφαρμογής.' });
    const wrong = formMetaCells({ ...FORM, until: '2026-11-01' });
    expect(readFormMeta(wrong).ok).toBe(false);
  });
  it('makes one row for each day and refuses bad ranges', () => {
    const l = formLayout('Τίτλος', '2026-02-27', '2026-03-02');
    expect(l).toMatchObject({ ok: true, heads: FORM_COLS });
    expect(l.ok && l.rows.map((r) => r.label)).toEqual(['27/02/2026', '28/02/2026', '01/03/2026', '02/03/2026']);
    expect(formLayout('t', '2026-03-02', '2026-03-01').ok).toBe(false);
    expect(formLayout('t', '2026-01-01', '2026-03-04').ok).toBe(false);
    expect(formLayout('t', '2026-01-01', '2026-03-03')).toMatchObject({ ok: true });
    expect(FORM_MAX_DAYS).toBe(62);
  });
});

const TODAY = '2026-12-20';
const row = (d: unknown, t: unknown, a: unknown = '', k: unknown = '', av: unknown = '', g: unknown = '') => [
  d,
  t,
  a,
  k,
  av,
  g,
];

describe('readFormRows', () => {
  it('reads the three kinds of day cell', () => {
    const serial = (Date.UTC(2026, 11, 3) - Date.UTC(1899, 11, 30)) / 86400000;
    const r = readFormRows(
      FORM,
      [row('01/12/2026', 10), row(new Date(Date.UTC(2026, 11, 2)), '11'), row(serial, 12), row('4/12/2026', 13)],
      TODAY,
    );
    expect(Object.keys(r.days)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
    expect(r.days['2026-12-02'].total).toBe(11);
    expect(r.problems).toEqual([]);
  });
  it('recomputes avail and defaults guards to 0', () => {
    const r = readFormRows(FORM, [row('01/12/2026', 20, 3, 2, 999, '')], TODAY);
    expect(r.days['2026-12-01']).toEqual({ total: 20, apo: 3, kol: 2, avail: 17, guardsN: 0 });
    const g = readFormRows(FORM, [row('01/12/2026', '20', 3, 2, null, 4)], TODAY);
    expect(g.days['2026-12-01'].guardsN).toBe(4);
  });
  it('skips empty rows with no problem', () => {
    const r = readFormRows(FORM, [row('01/12/2026', ''), row('02/12/2026', null, null, null, 5), [], null], TODAY);
    expect(r.days).toEqual({});
    expect(r.problems).toEqual([]);
  });
  it('refuses bad numbers', () => {
    const r = readFormRows(
      FORM,
      [
        row('01/12/2026', '12,5'),
        row('02/12/2026', -1),
        row('03/12/2026', 'abc'),
        row('04/12/2026', 10000),
        row('05/12/2026', 5, 1.5),
      ],
      TODAY,
    );
    expect(r.days).toEqual({});
    expect(r.problems).toHaveLength(5);
    expect(r.problems[0]).toContain('01/12/2026');
  });
  it('refuses apo + kol over the strength', () => {
    const r = readFormRows(FORM, [row('01/12/2026', 5, 3, 3)], TODAY);
    expect(r.days).toEqual({});
    expect(r.problems).toEqual(['01/12/2026: απόντες και κωλυόμενοι είναι περισσότεροι από τη δύναμη.']);
  });
  it('refuses a future day and a day outside the form', () => {
    const r = readFormRows(FORM, [row('21/12/2026', 5), row('30/11/2026', 5), row('31/12/2026', 5)], TODAY);
    expect(r.days).toEqual({});
    expect(r.problems).toHaveLength(3);
    expect(readFormRows(FORM, [row('21/12/2026', 5)], '2026-12-21').days['2026-12-21']).toBeDefined();
  });
  it('the last row of a day wins and the problem names the day', () => {
    const r = readFormRows(FORM, [row('01/12/2026', 5), row('01/12/2026', 7)], TODAY);
    expect(r.days['2026-12-01'].total).toBe(7);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toContain('01/12/2026');
  });
  it('names a row with no readable day', () => {
    const r = readFormRows(FORM, [row('x', 5), row('31/02/2026', 5), row(null, null)], TODAY);
    expect(r.problems).toHaveLength(2);
  });
  it('lists at most 20 problems', () => {
    const rows = Array.from({ length: 30 }, () => row('01/12/2026', 'abc'));
    const r = readFormRows(FORM, rows, TODAY);
    expect(r.problems).toHaveLength(21);
    expect(r.problems[20]).toBe('και 10 ακόμα');
  });
  it('never throws on junk', () => {
    for (const j of [null, undefined, 5, 'x', {}, [null, 3, 'a']])
      expect(readFormRows(FORM, j, TODAY).days).toEqual({});
  });
});

const R = (n: number) => ({ total: n, apo: 0, kol: 0, avail: n, guardsN: 0 });

describe('sums', () => {
  it('merges and the newest take wins', () => {
    const a = takeSums(null, { '2026-12-01': R(1), '2026-12-02': R(2) }, 't1', 'f1');
    const b = takeSums(a, { '2026-12-02': R(9), '2026-12-03': R(3) }, 't2', 'f2');
    expect(b).toEqual({
      v: 1,
      days: { '2026-12-01': R(1), '2026-12-02': R(9), '2026-12-03': R(3) },
      at: 't2',
      file: 'f2',
    });
  });
  it('keeps the newest 400 days', () => {
    const days = Object.fromEntries(
      Array.from({ length: 450 }, (_, i) => [new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), R(i)]),
    );
    const s = takeSums(null, days, 't', 'f');
    const keys = Object.keys(s.days).sort();
    expect(keys).toHaveLength(400);
    expect(keys[399]).toBe(Object.keys(days).sort()[449]);
  });
  it('reads junk safely', () => {
    for (const j of [null, 1, 'x', [], {}, { v: 2 }]) expect(readSums(j)).toBeNull();
    const s = readSums({
      v: 1,
      at: 5,
      days: { '2026-12-01': R(1), bad: R(1), '2026-12-02': { total: 'x' }, '2026-02-30': R(1), '2026-12-03': null },
    });
    expect(Object.keys(s?.days ?? {})).toEqual(['2026-12-01']);
    expect(takeSums('junk', { '2026-12-01': R(1) }, 't', 'f').days).toEqual({ '2026-12-01': R(1) });
  });
});
