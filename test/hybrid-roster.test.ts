// Michael 29/12: the guests of a hosted ΕΣΣΟ stay out of the unit's Δυναμολόγιο Excel. Only invented names.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { planImport } from '../src/core/commands/importPlan';
import { leftAsGuest, moreOrganic, organicState } from '../src/core/esso/guestRoster';
import { planPeopleNew } from '../src/core/excel-in/newRoster';
import { planOutSheet } from '../src/core/excel-in/outsideMove';
import { planPeopleWrite } from '../src/core/excel-in/personnelBack';
import { planSource } from '../src/core/excel-in/planSource';
import { planOutsideWrite } from '../src/core/excel-in/postsBack';
import { planOutside } from '../src/core/excel-in/postsIn';
import type { ImportRow } from '../src/core/model/importRow';
import { readBook, writeSource } from '../src/main/sources';
import { Workbook } from '../src/main/xlsx';
import { apply } from '../src/shared/commands';
import type { AppState, Person } from '../src/shared/domain';
import type { RawSheet } from '../src/shared/roster';
import { bestFor, snapFromSheet, type ListKind, type SourceBinding } from '../src/shared/sources';
import { fakeState } from './fixtures';

const TODAY = '2026-12-29';
const G = { s: 'Δ' as const, y: 2026, from: '2026-12-17' };
const HEAD = ['Α/Α', 'Βαθμός', 'Ο/Σ', 'Επώνυμο', 'Όνομα', 'Πατρώνυμο', 'ΑΣΜ', 'Κινητό Τηλέφωνο', 'ΘΑΛΑΜΟΣ'];
const row = (p: Person, i: number) => [i + 1, p.rank, p.spec, p.last, p.first, p.father, p.asm, p.phone, p.room];
const mainSheet = (people: Person[]): RawSheet => ({
  name: 'ΣΥΝΟΛΙΚΟ',
  rows: [['ΔΥΝΑΜΟΛΟΓΙΟ'], ['ΣΥΝΟΛΙΚΟ'], HEAD, ...people.map(row)],
});
const outSheet = (): RawSheet => ({ name: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ', rows: [['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ']] });
const bind = (kind: ListKind, sh: RawSheet): SourceBinding => {
  const x = bestFor(kind, [sh])!;
  return { file: 'Δ.xlsx', sheet: x.sheet, header: x.header, cols: x.cols, write: true };
};
// men 1–6 = the unit (they have rows), 7–10 = the guests (no rows)
function mk(over: object = {}, on: object = { centreToo: true }): AppState {
  const s0 = fakeState(10);
  return {
    ...s0,
    people: s0.people.map((p) => ({ ...p, active: true, essos: p.id > 6 ? '2026 Δ΄' : '2026 Γ΄' })),
    settings: { ...s0.settings, mode: 'unit', guests: [{ ...G, ...over }], ...on } as never,
  };
}
const s = mk();
const sh = mainSheet(s.people.slice(0, 6));
const b = bind('people', sh);
const plan = (st: AppState) => planPeopleWrite(sh, b, st, snapFromSheet(sh, b, st.people));
const end = (st: AppState, pids: number[], stay: number[] = []) =>
  apply(
    st,
    { t: 'leaveStrength', pids, on: TODAY, at: '13:00', why: 'Τέλος ΕΣΣΟ', esso: { s: 'Δ', y: 2026, stay } },
    { today: TODAY, newId: () => 'm' + Math.random() },
  ).state;

describe('the linked Δυναμολόγιο', () => {
  it('a guest gets no row; the same men with the switch off do', () => {
    expect(plan(s)).toMatchObject({ added: 0, fresh: [], sets: [] });
    expect(plan(mk({}, {})).fresh.sort((x, y) => x - y)).toEqual([7, 8, 9, 10]);
  });
  it('a man who is organic (from the start, or after the end) gets his row', () => {
    expect(plan(mk({ own: [8] })).fresh).toEqual([8]);
    expect(plan(mk({ stay: [9] })).fresh).toEqual([9]);
  });
  it('a guest typed by hand gets none either; a guest who has a row keeps it and its corrections', () => {
    expect(plan({ ...s, people: s.people.map((p) => ({ ...p, added: p.id > 6 })) } as AppState).added).toBe(0);
    const old = mainSheet(s.people);
    const moved = { ...s, people: s.people.map((p) => (p.id === 8 ? { ...p, phone: '6900000000' } : p)) };
    const p = planPeopleWrite(old, b, moved, snapFromSheet(old, b, s.people));
    expect(p.deletes).toEqual([]);
    expect(p.sets).toEqual([{ r: 10, c: b.cols.phone, v: '6900000000' }]);
  });
  it('a new Δυναμολόγιο has only the organic men', () => {
    expect(Object.keys(planPeopleNew(b, s).snap ?? {})).toHaveLength(6);
    expect(Object.keys(planPeopleNew(b, mk({}, {})).snap ?? {})).toHaveLength(10);
  });
  it('the totals count the organic men; with no guests the state is the same object', () => {
    expect(organicState(s).people.map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6]);
    const off = mk({}, {});
    expect(organicState(off)).toBe(off);
  });
});

describe('the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ»', () => {
  const after = end(s, [7, 8, 9, 10]);
  it('after «Τέλος ΕΣΣΟ…» the guests are not written there, also when the series was taken off', () => {
    expect(after.people.filter(leftAsGuest).map((p) => p.id)).toEqual([7, 8, 9, 10]);
    expect(planOutSheet(outSheet(), after).n).toBe(0);
    const gone = { ...after, settings: { ...after.settings, guests: undefined } };
    expect(planOutSheet(outSheet(), gone).n).toBe(0);
  });
  it('a man who has a row leaves the main sheet and is written there, guest or not', () => {
    const all = mainSheet(s.people);
    const p = planSource('people', all, b, after, { snap: snapFromSheet(all, b, s.people) }, TODAY, [all, outSheet()]);
    expect(p.cleared).toBe(4);
    expect(new Set(p.other?.map((x) => x.r)).size).toBe(4);
  });
  it('an organic man who leaves goes there as before', () => {
    const st = apply(
      s,
      { t: 'leaveStrength', pids: [2], on: TODAY, at: '13:00', why: 'ΑΠΟΛΥΣΗ' },
      { today: TODAY, newId: () => 'm' },
    ).state;
    expect(planOutSheet(outSheet(), st).n).toBe(1);
  });
  it('the sheet linked by itself: nothing is written, and a new read does not bring the guests back', () => {
    const o = outSheet();
    const ob = bind('outside', o);
    expect(planOutsideWrite(o, ob, after).added).toBe(0);
    expect(planOutside(o, ob, after).changes).toEqual([]);
  });
});

describe('a new read of the Δυναμολόγιο', () => {
  it('with the box for the missing men, a guest does not leave; an organic man does', () => {
    const rows = s.people.slice(0, 5).map((p) => ({ ...p }) as unknown as ImportRow);
    expect(planImport(s, rows, 'Δ.xlsx', true, 99).outMissing).toEqual([6]);
    expect(planImport(mk({}, {}), rows, 'Δ.xlsx', true, 99).outMissing).toHaveLength(5);
  });
  it('only a new organic man of a hosted series asks for a write', () => {
    expect(moreOrganic(s.settings, mk({ own: [8] }).settings)).toBe(true);
    expect(moreOrganic(mk({ own: [8] }).settings, s.settings)).toBe(false);
    expect(moreOrganic(s.settings, { ...s.settings, guests: undefined })).toBe(false);
  });
});

describe('a real file', () => {
  it('the guests are not in the file; the man marked organic is', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hybrid-'));
    const file = path.join(dir, 'Δ.xlsx');
    const fresh = { ...b, file };
    expect((await writeSource('people', fresh, s, undefined, TODAY, { create: true })).ok).toBe(true);
    const names = async () => JSON.stringify((await readBook(file)).sheets.map((x) => x.rows));
    const first = await names();
    for (const p of s.people) expect(first.includes(p.asm), String(p.id)).toBe(p.id <= 6);
    expect((await writeSource('people', fresh, mk({ own: [8] }), undefined, TODAY)).ok).toBe(true);
    const then = await names();
    for (const p of s.people) expect(then.includes(p.asm), String(p.id)).toBe(p.id <= 6 || p.id === 8);
    expect(await Workbook.open(fs.readFileSync(file))).toBeTruthy();
    fs.rmSync(dir, { recursive: true });
  });
});
