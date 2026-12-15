// PR 2.31 (M-12 M-13 M-14, Q5 / P-139): the four family fields of a soldier. Fake names only.
// Purpose: the command, the stored form, the search, the quick table, the Έντυπα columns and the Excel import by heading.
// Does NOT: write any paper: the linked Δυναμολόγιο writer and the golden outputs stay as they were (test/golden-outputs.test.ts).
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { FKEYS, normFamily } from '../src/shared/personal';
import { FIELDS, fieldValue, guessField, type Row } from '../src/shared/reports';
import { parseRoster, type RawSheet } from '../src/shared/roster';
import { emptyRow, parsePaste, toNewPerson } from '../src/shared/quickAdd';
import { searchPeople } from '../src/renderer/entities/person/model/search';
import { fakeState } from './fixtures';

const D = '2026-12-15';
const ctx = { today: D, newId: () => 'x' };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const BASE = ['Α/Α', 'ΒΑΘΜΟΣ', 'Ο/Σ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΑΣΜ', 'ΚΙΝΗΤΟ', 'ΘΑΛΑΜΟΣ', 'Σ.Ι'];
const s0 = fakeState(4);
const rowOf = (p: AppState['people'][number], i: number, extra: unknown[] = []) => [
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
  ...extra,
];
const sheetOf = (head: string[], rows: unknown[][]): RawSheet => ({
  name: 'ΣΥΝΟΛΙΚΟ',
  rows: [head, ...rows] as RawSheet['rows'],
});

describe('PR 2.31: the stored form', () => {
  it('names and addresses in capitals with single spaces, phones without spaces', () => {
    expect(normFamily('matro', '  μαρία   ')).toBe('ΜΑΡΙΑ');
    expect(normFamily('resid', 'αθήνα,  πατησίων 10')).toBe('ΑΘΗΝΑ, ΠΑΤΗΣΙΩΝ 10');
    expect(normFamily('momPhone', '69 0000 0001')).toBe('6900000001');
    expect(normFamily('dadPhone', '6900000002.0')).toBe('6900000002');
  });
  it('`setPersonal` saves, clears and leaves the others alone; the person survives JSON (the db keeps a JSON blob)', () => {
    let s = run(s0, {
      t: 'setPersonal',
      pid: 2,
      matro: 'ελένη',
      resid: 'λάρισα',
      momPhone: '69 0000 0001',
      dadPhone: '6900000002',
    });
    expect(s.people[1]).toMatchObject({
      matro: 'ΕΛΕΝΗ',
      resid: 'ΛΑΡΙΣΑ',
      momPhone: '6900000001',
      dadPhone: '6900000002',
    });
    expect('matro' in s.people[0]).toBe(false);
    s = run(s, { t: 'setPersonal', pid: 2, resid: ' ' });
    expect('resid' in s.people[1]).toBe(false);
    expect(s.people[1].matro).toBe('ΕΛΕΝΗ');
    expect(JSON.parse(JSON.stringify(s.people[1]))).toMatchObject({ matro: 'ΕΛΕΝΗ', momPhone: '6900000001' });
    const s2 = run(s, { t: 'updatePerson', person: { ...s.people[1], phone: '6911111111' } });
    expect(s2.people[1]).toMatchObject({ matro: 'ΕΛΕΝΗ', dadPhone: '6900000002' });
  });
  it('a command that changes nothing leaves the state as it was', () => {
    const s = run(s0, { t: 'setPersonal', pid: 1, matro: 'ΜΑΡΙΑ' });
    expect(run(s, { t: 'setPersonal', pid: 1, matro: 'μαρία' })).toBe(s);
  });
});

describe('PR 2.31: search, quick table, Έντυπα', () => {
  it('the people search finds a soldier by his mother, residence or a parent phone', () => {
    const s = run(run(s0, { t: 'setPersonal', pid: 3, matro: 'ΖΩΗ', resid: 'ΒΟΛΟΣ' }), {
      t: 'setPersonal',
      pid: 3,
      dadPhone: '6900000009',
    });
    for (const q of ['ζωη', 'βολος', '6900000009'])
      expect(
        searchPeople(s.people, q).map((p) => p.id),
        q,
      ).toEqual([3]);
  });
  it('quick table: the cells make the soldier; a row without them makes the same soldier as before', () => {
    const base = { ...emptyRow(), last: 'ΔΟΚΙΜΗ', first: 'ΝΙΚΟΣ' };
    expect(toNewPerson(base, '2026 Γ΄')).not.toHaveProperty('matro');
    const p = toNewPerson({ ...base, matro: 'μαρία', momPhone: '69 000 00001' }, '2026 Γ΄');
    expect(p).toMatchObject({ matro: 'ΜΑΡΙΑ', momPhone: '6900000001' });
    expect(p).not.toHaveProperty('dadPhone');
  });
  it('quick table: a paste with headings puts the columns in their place', () => {
    const rows = parsePaste('ΕΠΩΝΥΜΟ\tΟΝΟΜΑ\tΜΗΤΡΩΝΥΜΟ\tΤΗΛΕΦΩΝΟ ΠΑΤΕΡΑ\nΔΟΚΙΜΗ\tΝΙΚΟΣ\tΜΑΡΙΑ\t6900000002', 0)!;
    expect(rows[0]).toMatchObject({ last: 'ΔΟΚΙΜΗ', matro: 'ΜΑΡΙΑ', dadPhone: '6900000002' });
  });
  it('Έντυπα: the columns exist where the soldier is, the values read, an old form is not changed', () => {
    for (const kind of ['people', 'status', 'duty', 'weapon', 'blank'] as const)
      expect(
        FIELDS[kind].map((f) => f.k),
        kind,
      ).toEqual(expect.arrayContaining(FKEYS));
    expect(FIELDS.cadre.map((f) => f.k)).not.toContain('matro');
    const s = run(s0, { t: 'setPersonal', pid: 1, matro: 'ΜΑΡΙΑ', momPhone: '6900000001' });
    expect(fieldValue(s, 'people', s.people[0] as Row, 'matro', 0, D)).toBe('ΜΑΡΙΑ');
    expect(fieldValue(s, 'people', s.people[0] as Row, 'momPhone', 0, D)).toBe('6900000001');
    expect(fieldValue(s, 'people', s.people[1] as Row, 'resid', 1, D)).toBe('');
    expect(guessField('people', 'Μητρώνυμο')).toBe('matro');
    expect(guessField('people', 'Τηλέφωνο μητέρας')).toBe('momPhone');
    expect(guessField('people', 'Τηλέφωνο')).toBe('phone');
  });
});

describe('PR 2.31: the roster Excel import finds the columns by heading', () => {
  const HEAD = [...BASE, 'ΜΗΤΡΩΝΥΜΟ', 'Κατοικία διαμονής', 'Τηλέφωνο μητέρας', 'Τηλέφωνο πατέρα'];
  it('reads them, and the soldier own phone stays the soldier own phone', () => {
    const rows = s0.people.map((p, i) =>
      rowOf(p, i, i === 1 ? ['μαρία', 'ΑΘΗΝΑ', '69 0000 0001', 6900000002] : ['', '', '', '']),
    );
    const r = parseRoster([sheetOf(HEAD, rows)]).rows;
    expect(r[1]).toMatchObject({
      phone: s0.people[1].phone,
      matro: 'ΜΑΡΙΑ',
      resid: 'ΑΘΗΝΑ',
      momPhone: '6900000001',
      dadPhone: '6900000002',
    });
    const s = run(s0, { t: 'importPeople', rows: r, source: 'Δ.xlsx', deactivateMissing: false });
    expect(s.people[1]).toMatchObject({ matro: 'ΜΑΡΙΑ', momPhone: '6900000001' });
    expect('matro' in s.people[0]).toBe(false);
  });
  it('with the column choice the user saved before these fields existed, they are still found by heading and the choice wins', () => {
    const rows = s0.people.map((p, i) => rowOf(p, i, ['', '', '6900000001', '']));
    const cols = { rank: 1, spec: 2, last: 3, first: 4, father: 5, asm: 6, phone: 7, room: 8, si: 9 };
    const r = parseRoster([sheetOf(HEAD, rows)], { main: { sheet: 'ΣΥΝΟΛΙΚΟ', header: 0, cols } }).rows;
    expect(r[0]).toMatchObject({ phone: s0.people[0].phone, momPhone: '6900000001' });
  });
  it('without the columns, what the app has stays; an empty cell in a column clears', () => {
    let s = run(s0, { t: 'setPersonal', pid: 1, matro: 'ΜΑΡΙΑ' });
    const plain = parseRoster([
      sheetOf(
        BASE,
        s0.people.map((p, i) => rowOf(p, i)),
      ),
    ]).rows;
    expect('matro' in plain[0]).toBe(false);
    s = run(s, { t: 'importPeople', rows: plain, source: 'Δ.xlsx', deactivateMissing: false });
    expect(s.people[0].matro).toBe('ΜΑΡΙΑ');
    const empty = parseRoster([
      sheetOf(
        HEAD,
        s0.people.map((p, i) => rowOf(p, i, ['', '', '', ''])),
      ),
    ]).rows;
    s = run(s, { t: 'importPeople', rows: empty, source: 'Δ.xlsx', deactivateMissing: false });
    expect('matro' in s.people[0]).toBe(false);
  });
});
