// «Δικά μου πεδία» in the Δυναμολόγιο and in the Excel of the στελέχη: read by heading, write only where the column
// exists. Made-up names only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { apply, rosterChanges, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import type { RawSheet } from '../src/shared/roster';
import { parseRoster } from '../src/shared/roster';
import {
  bestFor,
  defaultBinding,
  planSource,
  snapFromSheet,
  snapPeople,
  type SourceBinding,
} from '../src/shared/sources';
import { cadreMeta, planCadres, planCadresWrite } from '../src/shared/cadreSource';
import { cadreOwn, ownWrites, rosterOwn, withOwnSnap } from '../src/core/excel-in/ownColumns';
import { fromCell, ownKey } from '../src/core/people/ownExcel';
import { guestRows } from '../src/core/esso/guests';
import { freshState } from '../src/core/esso/esso';
import type { OwnField } from '../src/core/model/ownField';
import { Workbook } from '../src/main/xlsx';
import { readBook, writeSource, type SourceMeta } from '../src/main/sources';
import { fakeState } from './fixtures';

const D = '2026-11-03';
const ctx = {
  today: D,
  newId: (() => {
    let i = 0;
    return () => 'n' + ++i;
  })(),
};
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const field = (id: string, name: string, f: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'pc',
  vals: {},
  ...f,
});
// one field of each of the nine types
const NINE: OwnField[] = [
  field('f1', 'Ντουλάπα'),
  field('f2', 'Σημειώσεις', { as: 'long' }),
  field('f3', 'Νούμερο μπότας', { as: 'num' }),
  field('f4', 'Λήξη άδειας', { kind: 'date' }),
  field('f5', 'Ώρα αναφοράς', { as: 'time' }),
  field('f6', 'Δεύτερο τηλέφωνο', { as: 'phone' }),
  field('f7', 'Δίπλωμα', { kind: 'yes' }),
  field('f8', 'Γλώσσα', { kind: 'list', items: ['Αγγλικά', 'Γαλλικά'] }),
  field('f9', 'Άδειες οδήγησης', { as: 'many', items: ['Α', 'Β', 'Γ/Ε'] }),
];
const VALUES = ['12α', 'Πρώτη γραμμή\nδεύτερη', '41,5', '2027-02-05', '07:30', '2101234567', '1', 'Αγγλικά', 'Α, Γ/Ε'];
const HEADS = NINE.map((f) => f.name);
const PBASE = ['Α/Α', 'ΒΑΘΜΟΣ', 'Ο/Σ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΑΣΜ', 'ΚΙΝΗΤΟ', 'ΘΑΛΑΜΟΣ', 'Σ.Ι'];

const withFields = (s: AppState, fields: OwnField[] = NINE): AppState => ({ ...s, ownFields: fields });
const filled = (s: AppState, key: string): AppState => ({
  ...s,
  ownFields: s.ownFields!.map((f, i) => ({ ...f, vals: { ...f.vals, [key]: VALUES[i] } })),
});
const valsOf = (s: AppState, key: string) => (s.ownFields || []).map((f) => f.vals[key] || '');

const people = (s: AppState, extra: (i: number) => unknown[] = () => [], head: string[] = HEADS): RawSheet => ({
  name: 'ΣΥΝΟΛΙΚΟ',
  rows: [
    [...PBASE, ...head],
    ...s.people.map((p, i) => [
      i + 1,
      p.rank,
      p.spec,
      p.last,
      p.first,
      p.father,
      p.asm,
      p.phone,
      p.room,
      p.si,
      ...extra(i),
    ]),
  ] as RawSheet['rows'],
});
const bind = (sh: RawSheet): SourceBinding => {
  const x = bestFor('people', [sh])!;
  return { file: 'Δ.xlsx', sheet: x.sheet, header: x.header, cols: x.cols, write: true };
};
const asCell = (v: unknown) =>
  v && typeof v === 'object' && 'date' in v ? new Date(String(v.date) + 'T00:00:00Z') : v;
/** The sheet with the cells of a plan written, as Excel would keep them (the app writes capitals). */
const written = (sh: RawSheet, sets: { r: number; c: number; v: unknown }[]): RawSheet => {
  const rows = sh.rows.map((r) => (r || []).slice());
  for (const { r, c, v } of sets) (rows[r] ||= [])[c] = (typeof v === 'string' ? v.toUpperCase() : asCell(v)) as never;
  return { ...sh, rows };
};
const read = (s: AppState, sh: RawSheet, held?: Record<number, Record<string, string>>) => {
  const rows = rosterOwn(s, sh, null, parseRoster([sh]).rows, null).rows;
  return { rows, state: run(s, { t: 'importPeople', rows, source: 'Δ.xlsx', deactivateMissing: false, held }) };
};

describe('own fields: the roster', () => {
  it('writes the nine types in capitals, and reading the file back changes nothing', () => {
    const s = filled(withFields(fakeState(3)), 'p:2');
    const sh = people(s);
    const b = bind(sh);
    const meta = { psnap: snapPeople(s.people), snap: snapFromSheet(sh, b, s.people) };
    const plan = planSource('people', sh, b, s, meta, D);
    const done = written(sh, plan.sets);
    expect(done.rows[2].slice(10).map((v) => v ?? '')).toEqual([
      '12Α',
      'ΠΡΏΤΗ ΓΡΑΜΜΉ ΔΕΎΤΕΡΗ'.normalize('NFD').replace(/\u0301/g, ''),
      41.5,
      new Date('2027-02-05T00:00:00Z'),
      '07:30',
      '2101234567',
      'ΝΑΙ',
      'ΑΓΓΛΙΚΑ',
      'Α, Γ/Ε',
    ]);
    const held = plan.snap!;
    const back = read(s, done, held);
    expect(back.state.ownFields).toBe(s.ownFields);
    expect(back.state.ownFields![7].vals['p:2']).toBe('Αγγλικά');
    // also with no memory of a sync, and a second write has nothing to do
    expect(read(s, done).state.ownFields).toBe(s.ownFields);
    const again = planSource('people', done, b, s, { psnap: plan.psnap, snap: plan.snap }, D);
    expect(again.sets).toEqual([]);
  });

  it('a column of numbers or dates written as text stays text', () => {
    const s = filled(withFields(fakeState(3)), 'p:2');
    const texts = ['', '', '43', '01/03/2027'];
    const sh = people(s, (i) => (i === 0 ? texts : []));
    const plan = planSource('people', sh, bind(sh), s, undefined, D);
    const at = (c: number) => plan.sets.find((x) => x.r === 2 && x.c === c)?.v;
    expect([at(12), at(13)]).toEqual(['41,5', '05/02/2027']);
  });

  it('reads every type, adds a new choice, reports bad cells, and one undo takes all back', () => {
    const s = withFields(fakeState(3));
    const cells = [' 7β ', 'γραμμή', '1,75', new Date(Date.UTC(2027, 1, 5)), 0.3125, 6900000001, 'Χ', 'Ρωσικά', 'Β; Α'];
    const sh = people(s, (i) => (i === 0 ? cells : i === 1 ? ['', '', 'πολλά', 'αύριο', '', '', 'ίσως'] : []));
    const got = rosterOwn(s, sh, null, parseRoster([sh]).rows, null);
    expect(got.note).toBe('Δικά μου πεδία: ' + HEADS.join(', ') + ' · 3 τιμές δεν διαβάστηκαν (γραμμή 3)');
    const r = apply(s, { t: 'importPeople', rows: got.rows, source: 'Δ.xlsx', deactivateMissing: false }, ctx);
    expect(valsOf(r.state, 'p:1')).toEqual([
      '7β',
      'γραμμή',
      '1,75',
      '2027-02-05',
      '07:30',
      '6900000001',
      '1',
      'Ρωσικά',
      'Α, Β',
    ]);
    expect(valsOf(r.state, 'p:2')).toEqual(Array(9).fill(''));
    expect(r.state.ownFields![7].items).toEqual(['Αγγλικά', 'Γαλλικά', 'Ρωσικά']);
    // the command returns the one new list, so the undo of the action puts the old list and its choices back
    expect(s.ownFields![7].items).toEqual(['Αγγλικά', 'Γαλλικά']);
    expect(r.state.ownFields).not.toBe(s.ownFields);
  });

  it('a closed list takes no new choice', () => {
    const f = field('f', 'Γλώσσα', { kind: 'list', items: ['Αγγλικά'], grow: false });
    expect(fromCell(f, 'ΡΩΣΙΚΑ')).toEqual({ bad: true });
    expect(fromCell(f, 'ΑΓΓΛΙΚΑ')).toEqual({ v: 'Αγγλικά' });
  });

  it('a heading the app reads keeps its own meaning', () => {
    const s = withFields(fakeState(2), [field('f', 'Κινητό')]);
    const sh = people(s, () => [], []);
    const got = rosterOwn(s, sh, null, parseRoster([sh]).rows, null);
    expect(got).toMatchObject({ note: '' });
    expect(got.rows.some((r) => r.own)).toBe(false);
  });

  it('a field of another desk is not read and the preview says so', () => {
    const s = withFields(fakeState(2), [field('f', 'Ντουλάπα', { desk: 'd2' })]);
    const sh = people(s, () => ['9'], ['Ντουλάπα']);
    const got = rosterOwn(s, sh, null, parseRoster([sh]).rows, 'main');
    expect(got.note).toBe('Τα αλλάζει άλλο γραφείο, δεν διαβάζονται: Ντουλάπα');
    expect(got.rows.some((r) => r.own)).toBe(false);
  });

  it('a column that was never synced is not emptied, and an empty cell does not clear a new card value', () => {
    const s = withFields(fakeState(2), [field('f', 'Ντουλάπα', { vals: { 'p:1': '5' } })]);
    const sh = people(s, (i) => (i === 1 ? ['8'] : ['']), ['Ντουλάπα']);
    const back = read(s, sh);
    expect(back.state.ownFields![0].vals).toEqual({ 'p:1': '5', 'p:2': '8' });
    // emptied in Excel after a sync that saw «5»: the card is cleared
    const cleared = read(s, sh, { 1: { [ownKey('f')]: '5' } });
    expect(cleared.state.ownFields![0].vals).toEqual({ 'p:2': '8' });
  });

  it('a newer value of the card wins over a file that did not change', () => {
    const s = withFields(fakeState(1), [field('f', 'Ντουλάπα', { vals: { 'p:1': '6' } })]);
    const sh = people(s, () => ['5'], ['Ντουλάπα']);
    const held = { 1: { [ownKey('f')]: '5' } };
    expect(read(s, sh, held).state.ownFields).toBe(s.ownFields);
    expect(
      ownWrites(s, 'p', sh, bind(sh), { snap: held as never }, { sets: [], changed: 0, snap: {} } as never).sets,
    ).toEqual([{ r: 1, c: 10, v: '6' }]);
  });

  it('what the file holds is remembered with the snapshot', () => {
    const s = withFields(fakeState(1), [field('f', 'Ντουλάπα', { vals: { 'p:1': '5' } })]);
    const sh = people(s, () => ['5'], ['Ντουλάπα']);
    const b = bind(sh);
    const snap = withOwnSnap(snapFromSheet(sh, b, s.people), s, sh, b, undefined);
    expect(snap[1]).toMatchObject({ [ownKey('f')]: '5' });
  });

  it('with no column of a field nothing is added to a plan', () => {
    const s = filled(withFields(fakeState(2)), 'p:1');
    const sh = people(s, () => [], []);
    const b = bind(sh);
    const meta = { psnap: snapPeople(s.people), snap: snapFromSheet(sh, b, s.people) };
    const plain = planSource('people', sh, b, { ...s, ownFields: undefined }, meta, D);
    expect(planSource('people', sh, b, s, meta, D)).toEqual(plain);
  });

  it('«Φέρε κι άλλους…» keeps the values of the new men', () => {
    const s = withFields(fakeState(1), [field('f', 'Ντουλάπα')]);
    const other = withFields({ ...fakeState(3) }, s.ownFields);
    const sh = people(other, () => ['4'], ['Ντουλάπα']);
    const rows = rosterOwn(s, sh, null, parseRoster([sh]).rows, null).rows;
    const g = guestRows(s, rows, { s: 'Α', y: 2027, from: D } as never, D);
    expect(g.rows.length).toBeGreaterThan(0);
    expect(g.rows.every((r) => r.own?.f === '4')).toBe(true);
  });

  it('«Νέα ΕΣΣΟ…»: the field stays and the values of the new roster go to the new ids', () => {
    const s = filled(withFields(fakeState(3)), 'p:3');
    const fresh = freshState(s, { s: 'Α', y: 2027, from: D } as never, D, '/new');
    const sh = people(fakeState(2), (i) => (i === 0 ? ['Ν1'] : []), ['Ντουλάπα']);
    const t = read(fresh, sh).state;
    expect(t.ownFields![0].vals).toEqual({ ['p:' + t.people[0].id]: 'Ν1' });
  });
});

describe('own fields: the στελέχη', () => {
  const base = (): AppState => {
    let s = fakeState(1);
    s = run(s, {
      t: 'saveCadre',
      cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΙΔΗΣ', first: 'ΑΛΦΑΣ', am: '12345' },
    });
    return withFields(s);
  };
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-own-'));
  const first = (w: Awaited<ReturnType<typeof writeSource>>) => {
    if (!w.ok) throw new Error(w.error);
    return w;
  };
  const meta = (m: Partial<SourceMeta>): SourceMeta => ({ mtime: 0, size: 0, keys: [], at: 'x', ...m });
  const sheet = async (file: string) => (await readBook(file)).sheets.find((x) => x.name === 'ΣΤΕΛΕΧΗ')!;
  /** A file of the app, with the headings of the fields added by the user at the end. */
  async function fileWithColumns(s: AppState) {
    const file = path.join(tmp(), 'ΣΤΕΛΕΧΗ.xlsx');
    const w = first(await writeSource('cadres', defaultBinding('cadres', file), s, undefined, D, { create: true }));
    const head = (await sheet(file)).rows[1];
    const wb = await Workbook.open(fs.readFileSync(file));
    const ws = await wb.sheet('ΣΤΕΛΕΧΗ');
    HEADS.forEach((h, i) => ws.set(String.fromCharCode(65 + head.length + i) + '2', h));
    fs.writeFileSync(file, await wb.save());
    return { file, w, b: w.binding || defaultBinding('cadres', file), at: head.length };
  }

  it('the app never makes the column, and a file without it keeps its bytes', async () => {
    const s = base();
    const file = path.join(tmp(), 'ΣΤΕΛΕΧΗ.xlsx');
    const w = first(await writeSource('cadres', defaultBinding('cadres', file), s, undefined, D, { create: true }));
    const before = fs.readFileSync(file);
    const again = first(
      await writeSource(
        'cadres',
        w.binding || defaultBinding('cadres', file),
        filled(s, 'c:' + s.cadreList[0].id),
        meta(w.meta),
        D,
      ),
    );
    expect(again.unchanged).toBe(true);
    expect(fs.readFileSync(file).equals(before)).toBe(true);
  });

  it('write and read back: no change; then an edit in Excel comes in with one command', async () => {
    const s0 = base();
    const key = 'c:' + s0.cadreList[0].id;
    const { file, w, b, at } = await fileWithColumns(s0);
    const s = filled(s0, key);
    const w2 = first(await writeSource('cadres', b, s, meta(w.meta), D));
    expect(w2.changed).toBe(1);
    const sh = await sheet(file);
    expect(sh.rows[2].slice(at).map(String)[7]).toBe('ΑΓΓΛΙΚΑ');
    const m = { keys: w2.meta.keys!, base: w2.meta.base! };
    const r = cadreOwn(planCadres(sh, b, s, m), sh, b, s, m, null);
    expect(r.updates).toEqual([]);
    expect(r.ownNote).toBe('Δικά μου πεδία: ' + HEADS.join(', '));
    expect(planCadresWrite(sh, b, s, m).sets).toEqual([]);
    expect(ownWrites(s, 'c', sh, b, m, planCadresWrite(sh, b, s, m) as never).sets).toEqual([]);
    expect(JSON.parse(cadreMeta('cadres', sh, b, s, D, m.base).base![s.cadreList[0].id])[ownKey('f8')]).toBe('ΑΓΓΛΙΚΑ');

    const edited = {
      ...sh,
      rows: sh.rows.map((row, i) => (i === 2 ? Object.assign(row.slice(), { [at]: '99', [at + 7]: 'ΙΤΑΛΙΚΑ' }) : row)),
    };
    const r2 = cadreOwn(planCadres(edited, b, s, m), edited, b, s, m, null);
    expect(r2.updates).toHaveLength(1);
    const u = r2.updates[0];
    expect(u.own).toEqual({ f1: '99', f8: 'ΙΤΑΛΙΚΑ' });
    const t = run(s, {
      t: 'importCadres',
      adds: [],
      updates: [{ id: u.id, patch: u.patch, own: u.own }],
      source: 'Σ.xlsx',
    });
    expect(t.cadreList).toBe(s.cadreList);
    expect(t.ownFields![0].vals[key]).toBe('99');
    expect(t.ownFields![7].items).toContain('ΙΤΑΛΙΚΑ');
  });

  it('a new member of the Excel brings the values', () => {
    const s = run(base(), {
      t: 'importCadres',
      source: 'Σ.xlsx',
      updates: [],
      adds: [{ rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΝΕΟΣ', first: 'ΒΗΤΑΣ', own: { f1: '3' } }],
    });
    const nu = s.cadreList.find((c) => c.last === 'ΝΕΟΣ')!;
    expect(s.ownFields![0].vals['c:' + nu.id]).toBe('3');
    expect('own' in nu).toBe(false);
  });

  it('a preview names the fields that change for a man', () => {
    const s = withFields(fakeState(1), [field('f', 'Ντουλάπα')]);
    const rows = rosterOwn(
      s,
      people(s, () => ['2'], ['Ντουλάπα']),
      null,
      parseRoster([people(s)]).rows,
      null,
    ).rows;
    expect(rosterChanges(s, rows).changes).toEqual([
      { who: s.people[0].last + ' ' + s.people[0].first, what: 'Ντουλάπα άλλαξε' },
    ]);
  });
});
