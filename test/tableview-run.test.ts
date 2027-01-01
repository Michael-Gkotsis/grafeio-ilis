// «Αναλύσεις», the table engine: rows, closing lines, ratios, one man in one place only, periods and the moves of looks.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  catalogueOf,
  endDec,
  fmtCell,
  fmtNum,
  readDef,
  resolvePeriod,
  runTable,
  sayOf,
  colTexts,
  whoList,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { Ctx } from '../src/core/tableview/ctx';
import { daysIn } from '../src/core/tableview/period';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

let s: AppState;
beforeAll(() => {
  s = world();
});
const ask = (def: TableDef): TableAnswer => {
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const month = { k: 'month' } as const;

describe('rows and closing lines', () => {
  it('days: no sum of days, mean with one decimal, max and min', () => {
    const r = ask({ v: 1, row: { by: 'day' }, cols: ['str.present', 'duty.empty'], period: month });
    expect(r.rows.length).toBe(31);
    expect(r.ends.map((e) => e.key)).toEqual(['mean', 'max', 'min']);
    // the month holds today and later days: the closing lines fold the days up to today only
    const present = r.rows.filter((x) => !x.future).map((x) => x.cells[0] as number);
    expect([present.length, r.endDays]).toEqual([15, 15]);
    expect(r.ends[1].cells[0]).toBe(Math.max(...present));
    expect(r.ends[0].cells[0]).toBe(Math.round((present.reduce((a, b) => a + b) / 15) * 10) / 10);
    expect(r.rows.find((x) => x.key === TODAY)?.tag).toBe('today');
  });
  it('a group table counts every man in one group only, and «Σύνολο» is counted on everybody', () => {
    const r = ask({ v: 1, row: { by: 'group', key: 'room' }, cols: ['pd.men', 'pd.duty', 'pd.per'], period: month });
    const sum = (i: number) => r.rows.reduce((t, x) => t + (x.cells[i] as number), 0);
    expect(r.ends[0].cells[0]).toBe(sum(0));
    expect(r.ends[0].cells[1]).toBe(sum(1));
    expect(r.rows.at(-1)!.label).toBe('Χωρίς θάλαμο');
    const [duties, doers] = r.ratios!['pd.per'];
    expect(r.ends[0].cells[2]).toBeCloseTo(duties / doers, 10);
  });
  it('a unit with no rooms gets one row and no group lines', () => {
    const t = { ...s, settings: { ...s.settings, rooms: { n: 0, per: 0 } } };
    const r = runTable(t, { v: 1, row: { by: 'group', key: 'room' }, cols: ['pd.men'], period: month }, WHEN);
    expect(r.ok && r.rows.map((x) => x.label)).toEqual(['Όλοι']);
  });
  it('people under a room: each man once, under his group line', () => {
    const r = ask({ v: 1, row: { by: 'person', under: 'room' }, cols: ['pd.duty'], period: month });
    const men = r.rows.filter((x) => x.kind === 'row');
    expect(new Set(men.map((x) => x.pid)).size).toBe(men.length);
    expect(r.rows.filter((x) => x.kind === 'group').reduce((t, x) => t + x.n!, 0)).toBe(men.length);
  });
  it('sorting puts empty values last', () => {
    const r = ask({
      v: 1,
      row: { by: 'person' },
      cols: ['dt.last'],
      period: month,
      sort: { col: 'dt.last', dir: 'down' },
    });
    const l = r.rows.map((x) => x.cells[0]);
    const first = l.indexOf(null);
    if (first >= 0) expect(l.slice(first).every((v) => v === null)).toBe(true);
  });
  it('a column that does not exist is a Greek error', () => {
    const r = runTable(s, { v: 1, row: { by: 'day' }, cols: ['x'], period: month }, WHEN);
    expect(r).toEqual({ ok: false, error: 'Δεν υπάρχει η στήλη «x»' });
  });
  it('every ready view answers', () => {
    for (const v of sampleViews(true)) expect([v.id, ask(v.def).ok]).toEqual([v.id, true]);
  });
});

describe('leaving and coming back', () => {
  it('a continuing leave counts once: it leaves at its first day and returns after its last', () => {
    const base = s.people[0];
    const leave = (id: string, from: string, to: string) => ({ id, pid: base.id, type: 'LEAVE' as const, from, to });
    const t: AppState = {
      ...s,
      statuses: [
        leave('a', '2026-12-18', '2026-12-20'),
        leave('b', '2026-12-20', '2026-12-22'),
        leave('c', '2026-12-23', '2026-12-24'),
      ],
    };
    const r = runTable(
      t,
      {
        v: 1,
        row: { by: 'day' },
        cols: ['look.out', 'look.back', 'look.away'],
        period: { k: 'range', from: '2026-12-17', to: '2026-12-25' },
      },
      WHEN,
    );
    if (!r.ok) throw new Error(r.error);
    const by = Object.fromEntries(r.rows.map((x) => [x.key.slice(8), x.cells]));
    expect([by['18'][0], by['20'][0], by['23'][0]]).toEqual([1, 0, 0]);
    expect([by['20'][1], by['22'][1], by['24'][1]]).toEqual([0, 0, 1]);
    expect([by['17'][2], by['18'][2], by['24'][2], by['25'][2]]).toEqual([0, 1, 1, 0]);
  });
});

describe('periods, numbers and input', () => {
  const at = { today: '2026-02-15', now: 0 };
  it('whole month, three months, ahead', () => {
    const p = (x: Parameters<typeof resolvePeriod>[1]) => resolvePeriod(s, x, at);
    expect(p({ k: 'month' })).toMatchObject({ from: '2026-02-01', to: '2026-02-28', ref: '2026-02-15' });
    expect(p({ k: 'months3' })).toMatchObject({ from: '2025-12-01', to: '2026-02-28' });
    expect(p({ k: 'ahead', days: 14 })).toMatchObject({ from: '2026-02-16', to: '2026-03-01', ref: '2026-02-16' });
    expect(daysIn('2026-02-27', '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(p({ k: 'range', from: '2026-03-02', to: '2026-03-01' }).ok).toBe(false);
  });
  it('writes numbers the Greek way', () => {
    expect([fmtNum(1240), fmtNum(2.84, 1), fmtNum(1.2, 1, true), fmtNum(-0.8, 1, true), fmtNum(0, 1, true)]).toEqual([
      '1.240',
      '2,8',
      '+1,2',
      '−0,8',
      '0,0',
    ]);
    expect(fmtCell(null)).toBe('—');
  });
  it('readDef never throws and limits the columns and the range', () => {
    expect(readDef(null).ok).toBe(false);
    expect(readDef({ v: 1, row: { by: 'day' }, cols: Array(41).fill('str.total'), period: month }).ok).toBe(false);
    const far = { k: 'range', from: '2026-01-01', to: '2027-06-01' };
    expect(readDef({ v: 1, row: { by: 'day' }, cols: ['str.total'], period: far }).ok).toBe(false);
    expect(readDef({ v: 1, row: { by: 'day' }, cols: ['str.total'], period: month }).ok).toBe(true);
  });
  it('every column has texts that end without a full stop and ids are unique', () => {
    const cols = catalogueOf(s);
    expect(new Set(cols.map((c) => c.id)).size).toBe(cols.length);
    for (const c of cols) {
      // «Σ.Ι.» is an abbreviation, not the end of a sentence
      for (const t of [c.name, c.section, c.means, c.how, c.not, c.ahead].filter(Boolean))
        expect([c.id, t!.endsWith('.') && !t!.endsWith('Σ.Ι.')]).toEqual([c.id, false]);
      expect(JSON.stringify(c.page)).not.toContain('{ΗΚΑΙ}');
      expect([c.id, !!c.name && !!c.means && !!c.how && !!c.section]).toEqual([c.id, true]);
    }
  });
});

describe('the kind of a column', () => {
  it('`val` agrees with what the column gives', () => {
    const t = s;
    for (const c of catalogueOf(t)) {
      const d = new Ctx(t, { ok: true, from: TODAY, to: TODAY, ref: TODAY }, WHEN);
      // «Μήνες θητείας» is the one fact that is a number (it takes `min` / `max`)
      const numeric = ['f.serve', 'f.bbefore', 'lv.bmonths', 'f.monthmax', 'f.nocapsn'];
      const fact = numeric.includes(c.id) ? 'num' : 'text';
      const want = c.day ? ('set' in c.day(d.day(TODAY)) ? 'set' : 'num') : c.shape === 'fact' ? fact : 'num';
      expect([c.id, c.val]).toEqual([c.id, want]);
    }
  });
});

describe('the summary', () => {
  const sentence = (def: TableDef) => sayOf(def, ask(def), colTexts(s)).map((l) => l.map((p) => p.t).join(''));
  it('says today and the highest day, in fixed words', () => {
    const l = sentence({
      v: 1,
      row: { by: 'day' },
      cols: ['str.total', 'str.present', 'str.away', 'str.free', 'duty.empty', 'cat.abs'],
      period: month,
    });
    expect(l[0]).toMatch(/^Σήμερα: \d+ (παρών|παρόντες) από \d+, \d+ (απών|απόντες), \d+ (ελεύθερος|ελεύθεροι)$/);
    expect(l.length).toBeLessThanOrEqual(3);
  });
  it('a table of people names the most duties and those with none', () => {
    const l = sentence({ v: 1, row: { by: 'person' }, cols: ['pd.duty', 'pd.diff'], period: month });
    expect(l[0]).toMatch(/^Περισσότερες υπηρεσίες: .+ με \d+\. Μέσος όρος \d+,\d$/);
  });
  it('several days with the largest number: the number, how many days, the first', () => {
    const row = (key: string, label: string, v: number) => ({ key, label, kind: 'row' as const, cells: [v] });
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['cat.abs'], period: month };
    const answer = {
      rows: [row('2026-12-21', 'Δευ 21/12', 2), row('2026-12-20', 'Κυρ 20/12', 2), row('2026-12-19', 'Σάβ 19/12', 1)],
      from: '2026-12-19',
    } as unknown as TableAnswer;
    const l = sayOf(def, answer, colTexts(s)).map((x) => x.map((p) => (p.b ? '*' + p.t + '*' : p.t)).join(''));
    expect(l).toContain('Περισσότεροι σε άδεια: *2*, σε *2* μέρες (πρώτη *Κυρ 20/12*)');
  });
  it('says nothing with fewer than three rows or with equal numbers', () => {
    const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['pd.duty'], period: month };
    expect(sentence(def)).toEqual([]);
  });
});

describe('days, their marks and their closing lines', () => {
  const range = (from: string, to: string) => ({ k: 'range', from, to }) as const;
  const table = (t: AppState, cols: string[], from: string, to: string) => {
    const def: TableDef = { v: 1, row: { by: 'day' }, cols, period: range(from, to) };
    const r = runTable(t, def, WHEN);
    if (!r.ok) throw new Error(r.error);
    return { def, r };
  };
  /** The office with no duties written after today. */
  const noPlan = (): AppState => ({
    ...s,
    guards: Object.fromEntries(Object.entries(s.guards).filter(([d]) => d <= TODAY)),
  });

  it('every day after today is `future`, also a weekend or a holiday; today stays «today»', () => {
    const { r } = table(s, ['str.total'], '2026-12-13', '2026-12-26');
    const by = Object.fromEntries(r.rows.map((x) => [x.key.slice(8), [x.tag ?? '', x.future ?? false]]));
    expect([by['13'], by['14'], by['15']]).toEqual([
      ['weekend', false],
      ['', false],
      ['today', false],
    ]);
    expect([by['16'], by['19'], by['25']]).toEqual([
      ['', true],
      ['weekend', true],
      ['holiday', true],
    ]);
    const holiday = runTable(
      s,
      { v: 1, row: { by: 'day' }, cols: ['str.total'], period: range('2026-12-25', '2026-12-25') },
      { today: '2026-12-25', now: 0 },
    );
    expect(holiday.ok && [holiday.rows[0].tag, holiday.rows[0].future]).toEqual(['today', undefined]);
  });

  it('a day with no duties yet: «Ελεύθεροι» has no value and no list, the seats stay empty', () => {
    const t = noPlan();
    const { def, r } = table(t, ['str.free', 'duty.men', 'duty.empty'], '2026-12-15', '2026-12-18');
    expect(r.rows.map((x) => !!x.unplanned)).toEqual([false, true, true, true]);
    expect(r.rows[1].cells.slice(0, 2)).toEqual([null, 0]);
    expect(r.rows[1].cells[2]).toBeGreaterThan(0);
    expect(typeof r.rows[0].cells[0]).toBe('number');
    expect(whoList(t, def, '2026-12-16', 'str.free', WHEN)).toEqual({
      ok: false,
      error: 'Δεν υπάρχουν άτομα για αυτόν τον αριθμό',
    });
    // the same when such a day is the reference day of a table of groups or of the office
    for (const row of [{ by: 'group', key: 'room' }, { by: 'office' }] as const) {
      const g: TableDef = { v: 1, row, cols: ['str.free'], period: { k: 'ahead', days: 3 } };
      const a = runTable(t, g, WHEN);
      if (!a.ok) throw new Error(a.error);
      expect(a.rows.map((x) => x.cells[0]).every((v) => v === null)).toBe(true);
      expect(whoList(t, g, a.rows[0].key, 'str.free', WHEN).ok).toBe(false);
    }
  });

  it('«Ελεύθεροι» leaves out a present man with a statement that allows no duty (ΕΥ), not one with ΕΑ', () => {
    const { def, r } = table(s, ['str.free', 'str.present'], TODAY, TODAY);
    const before = whoList(s, def, TODAY, 'str.free', WHEN);
    if (!before.ok) throw new Error(before.error);
    const [a, b] = before.rows.map((x) => x.pid!);
    const st = (id: string, pid: number, type: 'EY' | 'EA') => ({ id, pid, type, from: TODAY, to: TODAY });
    const t = { ...s, statuses: [...s.statuses, st('ey', a, 'EY'), st('ea', b, 'EA')] };
    const after = table(t, ['str.free', 'str.present'], TODAY, TODAY).r;
    expect(after.rows[0].cells).toEqual([(r.rows[0].cells[0] as number) - 1, r.rows[0].cells[1]]);
    const who = whoList(t, def, TODAY, 'str.free', WHEN);
    expect(who.ok && who.rows.map((x) => x.pid).filter((id) => id === a || id === b)).toEqual([b]);
  });

  it('«Ελεύθεροι» keeps a man with an exit until the hour he goes out', () => {
    const { def } = table(s, ['str.free'], TODAY, TODAY);
    const before = whoList(s, def, TODAY, 'str.free', WHEN);
    if (!before.ok) throw new Error(before.error);
    const pid = before.rows[0].pid!;
    const t = { ...s, statuses: [...s.statuses, { id: 'out', pid, type: 'OUT' as const, from: TODAY, to: TODAY }] };
    const at = (now: number) => {
      const who = whoList(t, def, TODAY, 'str.free', { ...WHEN, now });
      return who.ok && who.rows.some((x) => x.pid === pid);
    };
    expect([at(9 * 60), at(18 * 60)]).toEqual([true, false]);
  });

  it('the closing lines fold only up to today when the period holds today and later days', () => {
    const half = table(noPlan(), ['duty.empty'], '2026-12-13', '2026-12-20').r;
    expect(half.endDays).toBe(3);
    expect(half.ends.map((e) => e.label)).toEqual([
      'Μέσος όρος ως σήμερα (3 μέρες)',
      'Μεγαλύτερο ως σήμερα',
      'Μικρότερο ως σήμερα',
    ]);
    expect(half.ends[1].cells[0]).toBe(Math.max(...half.rows.slice(0, 3).map((x) => x.cells[0] as number)));
    const one = table(s, ['str.total'], TODAY, '2026-12-17').r;
    expect(one.ends[0].label).toBe('Μέσος όρος ως σήμερα (1 μέρα)');
    const past = table(s, ['str.total'], '2026-12-01', TODAY).r;
    expect([past.endDays, past.ends[0].label]).toEqual([15, 'Μέσος όρος 15 ημερών']);
    expect(past.ends.slice(1).map((e) => e.label)).toEqual(['Μεγαλύτερο', 'Μικρότερο']);
    const later = table(s, ['str.total'], '2026-12-16', '2026-12-16').r;
    expect([later.endDays, later.ends[0].label]).toEqual([1, 'Μέσος όρος 1 ημέρας']);
  });

  it('a mean shows one decimal also for a column of whole numbers', () => {
    expect([endDec('mean', { dec: 0 }), endDec('max', { dec: 0 }), endDec('total', { dec: 1 })]).toEqual([1, 0, 1]);
    expect(fmtNum(137, endDec('mean', { dec: 0 }))).toBe('137,0');
  });

  it('the summary names the days with no duties yet and leaves them out of the most empty seats', () => {
    const say = (from: string, to: string) => {
      const { def, r } = table(noPlan(), ['duty.empty'], from, to);
      return sayOf(def, r, colTexts(s)).map((l) => l.map((p) => (p.b ? '*' + p.t + '*' : p.t)).join(''));
    };
    const l = say('2026-12-13', '2026-12-20');
    expect(l[0]).toBe('*5* μέρες δεν έχουν ακόμα υπηρεσίες, η πρώτη είναι *Τετ 16/12*');
    expect(l.join(' ')).not.toMatch(/Περισσότερες κενές θέσεις: \*(Τετ 16|Πέμ 17|Παρ 18|Σάβ 19|Κυρ 20)/);
    expect(say(TODAY, '2026-12-16')[0]).toBe('Η *Τετ 16/12* δεν έχει ακόμα υπηρεσίες');
  });

  it('the row of the whole office takes the word of the unit', () => {
    const label = (unitKind: 'ili' | 'lochos') =>
      runTable(
        { ...s, settings: { ...s.settings, unitKind } },
        { v: 1, row: { by: 'office' }, cols: ['str.total'], period: month },
        WHEN,
      );
    const [ili, lochos] = [label('ili'), label('lochos')];
    expect(ili.ok && ili.rows[0].label).toBe('Όλη η Ίλη');
    expect(lochos.ok && lochos.rows[0].label).toBe('Όλος ο Λόχος');
  });
});
