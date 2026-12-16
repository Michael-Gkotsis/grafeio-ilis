// L25.8a «Βάλ' το σε έντυπο…»: a table of «Αναλύσεις» inside an own form of «Έντυπα». The relative periods, the reader of the stored
// table, the grid (the SAME rows as the page), the cells of the paper on a fixed state and day, and an older version.
import { describe, expect, it } from 'vitest';
import { anaGrid, NOBODY } from '../src/core/analytics/anaGrid';
import { PER_IDS, perOf, rangeFor } from '../src/core/analytics/anaPer';
import { anaOfAnswer, anaOfPeople, anaOn, readAna, withPer, type AnaTable } from '../src/core/analytics/anaTable';
import { buildPeople } from '../src/core/analytics/peopleTable';
import { buildPeople as pageBuildPeople } from '../src/renderer/pages/analyses/model/peopleTable';
import { defaultPeople, type PeopleDef } from '../src/core/analytics/peopleDef';
import { runQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import { anaAdd, anaNewForm, anaNewOpts, anaTargets } from '../src/core/reports/anaForm';
import { resolveAna } from '../src/core/reports/anaResolve';
import type { Report } from '../src/core/model/reportTypes';
import { emptyState } from '../src/core/model/state';
import { buildTemplate, fillReport } from '../src/main/reports';
import { forBuild, pickText, rowsOf, rowsSay, withBuilt } from '../src/shared/reports';
import { Workbook } from '../src/main/xlsx';
import { world } from './support/analyses-people-world';

const DAY = '2026-12-14';
const people = (per: AnaTable['per'] = 'month', o: Partial<PeopleDef> = {}): AnaTable =>
  anaOfPeople({ ...defaultPeople('people', rangeFor(per, DAY)), ...o }, 'Πίνακας ατόμων', DAY);

describe('the days of a table on a paper', () => {
  it('count from the day of the paper: day, week from Monday, month, 30 days, year', () => {
    expect(rangeFor('day', '2026-12-09')).toEqual({ from: '2026-12-09', to: '2026-12-09' });
    expect(rangeFor('week', '2026-12-09')).toEqual({ from: '2026-12-07', to: '2026-12-09' });
    expect(rangeFor('week', '2026-12-13')).toEqual({ from: '2026-12-07', to: '2026-12-13' }); // Sunday is the 7th day
    expect(rangeFor('month', '2026-12-09')).toEqual({ from: '2026-12-01', to: '2026-12-09' });
    expect(rangeFor('days30', '2026-12-09')).toEqual({ from: '2026-11-10', to: '2026-12-09' });
    expect(rangeFor('year', '2026-12-09')).toEqual({ from: '2026-01-01', to: '2026-12-09' });
  });
  it('the period nearest to the days the page showed; the same days win', () => {
    for (const p of PER_IDS) expect(perOf(rangeFor(p, '2026-12-16'), '2026-12-16')).toBe(p); // a Wednesday: the week has 3 days
    expect(perOf({ from: '2026-02-01', to: '2026-12-14' }, DAY)).toBe('year');
    expect(perOf({ from: '2026-12-01', to: '2026-12-20' }, DAY)).toBe('month');
    expect(perOf({ from: '2026-11-01', to: '2026-12-14' }, DAY)).toBe('days30');
    expect(perOf({ from: '2026-12-14', to: '2026-12-14' }, DAY)).toBe('day');
  });
  it('the table on another paper day has other days; the stored days are never read', () => {
    const a = people('month');
    const w = anaOn(a, '2026-12-09');
    expect(w.t === 'people' && w.def.range).toEqual({ from: '2026-12-01', to: '2026-12-09' });
    expect(
      anaOn(withPer(a, 'day'), '2026-12-09').t === 'people' &&
        (anaOn(withPer(a, 'day'), '2026-12-09') as { def: PeopleDef }).def.range.from,
    ).toBe('2026-12-09');
  });
});

describe('the reader of a stored table', () => {
  const answer = (): AnaTable =>
    anaOfAnswer(
      { source: 'people', range: rangeFor('month', DAY), by: [{ field: 'room' }], measure: { kind: 'count' } },
      'Ανά θάλαμο',
      DAY,
    );
  it('keeps a good people table and a good question exactly (also after JSON)', () => {
    for (const a of [people(), answer()]) expect(readAna(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });
  it('never throws and drops what it cannot use', () => {
    const a = people();
    const bad: unknown[] = [
      null,
      3,
      'x',
      [],
      {},
      { ...a, v: 2 },
      { ...a, per: 'decade' },
      { ...a, what: null },
      { ...a, what: { t: 'other' } },
      { ...a, what: { t: 'people', def: { ...(a.what as { def: PeopleDef }).def, source: 'weapons' } } },
      {
        ...a,
        what: {
          t: 'people',
          def: {
            ...(a.what as { def: PeopleDef }).def,
            cols: [{ id: 'x', kind: 'num', label: 'a', source: 'nope', measure: { kind: 'count' } }],
          },
        },
      },
      {
        ...a,
        what: {
          t: 'people',
          def: { ...(a.what as { def: PeopleDef }).def, cols: [{ id: 'f', kind: 'field', field: 'no-such-field' }] },
        },
      },
      {
        ...answer(),
        what: { t: 'answer', q: { source: 'people', range: { from: 'x', to: 'y' }, measure: { kind: 'count' } } },
      },
    ];
    for (const x of bad) expect(readAna(x), JSON.stringify(x)?.slice(0, 60)).toBeNull();
  });
  it('drops unknown fields and keeps a name of at most 60 letters', () => {
    const a = { ...people(), extra: 1, name: ' ' + 'α'.repeat(100) } as unknown;
    const r = readAna(a);
    expect(r).not.toBeNull();
    expect(r).not.toHaveProperty('extra');
    expect(r?.name).toHaveLength(60);
  });
  it('a form with no table of an analysis comes back as the SAME object (old forms are untouched)', () => {
    const r = form({ kind: 'people' });
    expect(resolveAna(world(), r, DAY)).toEqual({ r, ids: null, warnings: [] });
    expect(resolveAna(world(), r, DAY).r).toBe(r);
  });
});

function form(x: Partial<Report> = {}): Report {
  return {
    id: 'r1',
    name: 'Δοκιμή',
    tpl: 't1',
    kind: 'people',
    sheet: '',
    head: 1,
    cols: [],
    cells: [],
    pick: { from: 'all', mode: 'all' },
    sort: 'name',
    day: 'today',
    out: 'file',
    ...x,
  };
}
const heads = (a: AnaTable): string[] => anaGrid(world(), a, DAY).heads;

describe('the rows: the SAME function as the page', () => {
  it('the page and the paper use one buildPeople, and the grid is its rows (heads, group lines, people)', () => {
    expect(pageBuildPeople).toBe(buildPeople);
    const s = world();
    const a = people();
    const g = anaGrid(s, a, DAY);
    const d = (anaOn(a, DAY) as { def: PeopleDef }).def;
    const v = buildPeople(
      d,
      (q: Query) => {
        const r = runQuery(s, q);
        return r.ok ? r : null;
      },
      s,
    );
    expect(g.heads).toEqual(v.heads);
    expect(g.rows).toEqual(
      v.groups.flatMap((x) => [[x.line, '', ''], ...x.rows.map((r) => [r.name, ...r.cells.map((c) => c.text)])]),
    );
    expect(g.lines).toEqual([0, 3, 6]);
    expect(g.problem).toBe('');
  });
  it('the exact text: heads, a line for each room, every person, «—» for no room', () => {
    const g = anaGrid(world(), people(), DAY);
    expect(g.heads).toEqual(['Βαθμός και όνομα', 'Θάλαμος', 'Υπηρεσίες (πλήθος)']);
    expect(g.rows.slice(0, 3)).toEqual([
      ['Θ1 · 2 άτομα · 4 υπηρεσίες · μ.ό. 2,0', '', ''],
      ['ΣΤΡ ΕΠΩΝΥΜΟ1 ΟΝΟΜΑ', 'Θ1', '2'],
      ['ΣΤΡ ΕΠΩΝΥΜΟ2 ΟΝΟΜΑ', 'Θ1', '2'],
    ]);
    expect(g.rows.at(-1)).toEqual(['ΣΤΡ ΕΠΩΝΥΜΟ5 ΟΝΟΜΑ', '—', '2']);
  });
  it('a table with nobody says ΚΑΝΕΙΣ; a question that fails says why', () => {
    const none = people('month', { groups: [[{ op: 'is', field: 'room', value: 99 }]] });
    expect(anaGrid(world(), none, DAY).rows).toEqual([[NOBODY, '', '']]);
    const bad = anaOfAnswer({ source: 'people', range: rangeFor('month', DAY), measure: { kind: 'count' } }, 'x', DAY);
    expect(anaGrid(world(), bad, DAY).heads).toEqual(['Αριθμός', 'Τιμή']);
  });
  it('the cadre source works too', () => {
    const s = world();
    s.cadreList = [{ id: 'c1', rank: 'ΛΧΙΑΣ', hk: 'y', last: 'Αλφα', first: 'Βητα', active: true } as never];
    const a = anaOfPeople({ ...defaultPeople('cadre', rangeFor('month', DAY)) }, 'Στελέχη', DAY);
    const g = anaGrid(s, a, DAY);
    expect(g.problem).toBe('');
    expect(g.rows.some((r) => r[0].includes('ΑΛΦΑ') || r[0].includes('Αλφα'))).toBe(true);
  });
  it('the table view of an answer: its rows, a total row for a count, comma decimals', () => {
    const a = anaOfAnswer(
      { source: 'people', range: rangeFor('month', DAY), by: [{ field: 'room' }], measure: { kind: 'count' } },
      'Ανά θάλαμο',
      DAY,
    );
    const g = anaGrid(world(), a, DAY);
    expect(g.heads).toEqual(['Θάλαμος', 'Τιμή']);
    expect(g.rows.at(-1)).toEqual(['Σύνολο', '5']);
  });
});

async function paper(a: AnaTable, day = DAY, s = world()) {
  const opts = anaNewOpts(a, heads(a));
  const r0 = anaNewForm(a, 'n1');
  const b = await buildTemplate(forBuild(opts, r0), 'blank');
  const r = { ...withBuilt(r0, b, opts), sigs: [] };
  const out = await fillReport(
    b.data,
    s,
    r,
    rowsOf(s, r, day).map((x) => x.id),
    day,
    { clock: { today: day, now: 12 * 60 } },
  );
  const wb = await Workbook.open(out.data);
  return { r, out, g: await wb.values(wb.sheetNames()[0], 400, 12), s };
}
const hr = (g: unknown[][], text: string) => g.findIndex((row) => row.includes(text));

describe('the paper', () => {
  it('a new form: the heads, the group lines, every person, CAPITALS, numbers, «—»', async () => {
    const { g, out } = await paper(people());
    const h = hr(g, 'ΘΑΛΑΜΟΣ');
    expect(h).toBeGreaterThan(-1);
    const c = g[h].indexOf('ΘΑΛΑΜΟΣ') - 1;
    expect(g[h].slice(c, c + 3)).toEqual(['ΒΑΘΜΟΣ ΚΑΙ ΟΝΟΜΑ', 'ΘΑΛΑΜΟΣ', 'ΥΠΗΡΕΣΙΕΣ (ΠΛΗΘΟΣ)']);
    const rows = g.slice(h + 1, h + 4).map((row) => row.slice(c, c + 3));
    expect(rows).toEqual([
      ['Θ1 · 2 ΑΤΟΜΑ · 4 ΥΠΗΡΕΣΙΕΣ · Μ.Ο. 2,0'],
      ['ΣΤΡ ΕΠΩΝΥΜΟ1 ΟΝΟΜΑ', 'Θ1', '2'],
      ['ΣΤΡ ΕΠΩΝΥΜΟ2 ΟΝΟΜΑ', 'Θ1', '2'],
    ]);
    expect(g.some((row) => row.includes('—'))).toBe(true);
    expect(out.warnings).toEqual([]);
  });
  it('the days follow the day of the paper: the same form made for another day has other numbers', async () => {
    const a = people('day');
    const mon = await paper(a, '2026-12-07');
    const tue = await paper(a, '2026-12-08');
    expect(JSON.stringify(mon.g)).not.toBe(JSON.stringify(tue.g));
    // 07/12: soldier 1 and 5 have a duty; 08/12: soldier 2
    expect(JSON.stringify(mon.g)).toContain('ΕΠΩΝΥΜΟ5');
    expect(JSON.stringify(tue.g)).toContain('ΕΠΩΝΥΜΟ2');
  });
  it('month to the day, and the last 30 days, are counted from the day of the paper', async () => {
    const cnt = async (per: AnaTable['per'], day: string) => {
      const { g } = await paper(withPer(people(), per), day);
      return g.flat().filter((v) => typeof v === 'string' && /^ΣΤΡ ΕΠΩΝΥΜΟ/.test(v)).length;
    };
    expect(await cnt('month', DAY)).toBe(5);
    expect(await cnt('days30', DAY)).toBe(5);
  });
  it('more than 200 people all come out (no cut), with the lines', async () => {
    const { g, out } = await paper(people('month', { groupBy: null }), DAY, world(250));
    expect(g.flat().filter((v) => typeof v === 'string' && /^ΣΤΡ ΕΠΩΝΥΜΟ/.test(v))).toHaveLength(250);
    expect(out.warnings).toEqual([]);
  });
  it('nobody: one line ΚΑΝΕΙΣ', async () => {
    const { g } = await paper(people('month', { groups: [[{ op: 'is', field: 'room', value: 99 }]] }));
    expect(JSON.stringify(g)).toContain(NOBODY);
  });
  it('the table in a saved form that has another table: it goes below, the first table is as before', async () => {
    const a = people();
    const s = world();
    const opts = {
      title: 'ΔΟΚΙΜΗ',
      head: true,
      date: true,
      sig: 'none' as const,
      land: false,
      sz: 11 as const,
      fill: 'gray' as const,
      cols: [{ f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 'auto' as const }],
    };
    const r1 = form({ pick: { from: 'all', mode: 'first', n: 2 } });
    const { form: next, build } = anaAdd(r1, opts, a, heads(a), 'm1');
    const bo = forBuild(build, next);
    const b = await buildTemplate(bo, next.kind);
    const r = { ...withBuilt(next, b, bo), sigs: [] };
    expect(r.more?.[0].ana).toEqual(a);
    const out = await fillReport(
      b.data,
      s,
      r,
      rowsOf(s, r, DAY).map((x) => x.id),
      DAY,
      { clock: { today: DAY, now: 720 } },
    );
    const wb = await Workbook.open(out.data);
    const g = await wb.values(wb.sheetNames()[0], 200, 12);
    const first = hr(g, 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ');
    const second = hr(g, 'ΘΑΛΑΜΟΣ');
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
    expect(
      g.slice(first + 1, second).filter((row) => row.some((v) => typeof v === 'string' && v.includes('ΕΠΩΝΥΜΟ')))
        .length,
    ).toBe(2);
  });
});

describe('an older version', () => {
  it('does not know `ana`: the same code path with the field removed writes the heads and ONE empty row, no wrong text', async () => {
    const a = people();
    const s = world();
    const opts = anaNewOpts(a, heads(a));
    const r0 = anaNewForm(a, 'n1');
    const b = await buildTemplate(forBuild(opts, r0), 'blank');
    const withAna = { ...withBuilt(r0, b, opts), sigs: [] };
    const { ana: _drop, ...old } = withAna;
    const out = await fillReport(b.data, s, old as Report, [0], DAY, { clock: { today: DAY, now: 720 } });
    const wb = await Workbook.open(out.data);
    const g = await wb.values(wb.sheetNames()[0], 200, 12);
    const h = hr(g, 'ΘΑΛΑΜΟΣ');
    expect(h).toBeGreaterThan(-1);
    expect(JSON.stringify(g)).not.toContain('ΕΠΩΝΥΜΟ'); // no person, no number
    expect(out.warnings).toEqual([]);
  });
  it('the stored form is plain JSON: a newer form read after a round trip is the same', () => {
    const r = anaNewForm(people(), 'n1');
    expect(JSON.parse(JSON.stringify(r))).toEqual(r);
  });
});

describe('the forms that can take the table', () => {
  const reports = [
    form({ id: 'a', tpl: 'ta' }),
    form({ id: 'b', tpl: 'tb' }),
    form({ id: 'c', tpl: 'tc' }),
    form({ id: 'd', tpl: 'td', out: 'sheet' }),
  ];
  const built = {
    title: 'X',
    head: true,
    date: true,
    sig: 'none' as const,
    land: false,
    sz: 11 as const,
    fill: 'none' as const,
    cols: [],
  };
  const tpls = [
    { id: 'ta', name: 'a', file: 'a.xlsx', built },
    { id: 'tb', name: 'b', file: 'b.xlsx' }, // a file of the user
    { id: 'tc', name: 'c', file: 'c.xlsx', built: { ...built, nopeople: true } },
    { id: 'td', name: 'd', file: 'd.xlsx', built },
  ];
  it('only the forms the app makes with a people table; the others are counted with the reason', () => {
    const t = anaTargets(reports, tpls);
    expect(t.forms.map((f) => f.id)).toEqual(['a']);
    expect(t).toMatchObject({ onFile: 1, other: 2 });
  });
  it('a new form follows the ★ header and is a blank table with the heads', () => {
    const f = anaNewForm(people(), 'x');
    expect(f).toMatchObject({ kind: 'blank', hdId: 'default', out: 'file' });
    expect(anaNewOpts(people(), ['Α', 'Β']).cols.map((c) => [c.f, c.h])).toEqual([
      ['col', 'Α'],
      ['col', 'Β'],
    ]);
    expect(emptyState().settings.reports).toBeUndefined();
  });
  it('the list, the toast and the «Ιστορικό» name the table of the analysis, never «1 γραμμή που γράφεις εσύ»', () => {
    const f = { ...anaNewForm(people(), 'x'), ana: people() };
    expect(pickText(f, emptyState())).toBe('Από ανάλυση: Πίνακας ατόμων');
    expect(rowsSay(f, 1)).toBe('πίνακας από ανάλυση');
    const { ana: _a, ...plain } = f;
    expect(pickText(plain, emptyState())).toMatch(/που γράφεις εσύ$/);
    expect(rowsSay({ kind: 'people' }, 20)).toBe('20 άτομα');
  });
});
