// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// biome-ignore-all lint/suspicious/noExplicitAny: test stubs
// Own fields, stage 2: «Συμπλήρωση σε πίνακα…»: the command `setOwnMany`, the rules of the cells and the window.
import { afterEach, describe, expect, it } from 'vitest';
import React from 'react';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { OwnField } from '../src/core/model/ownField';
import type { AppState } from '../src/core/model/state';
import { tableChanges, fillAll, filterRows, moveCursor, parseTsv, pasteCells, setCellRaw, tableRows } from '../src/renderer/features/own-fields/model/table';
import { ownSection } from '../src/renderer/features/own-fields/model/menu';
import { OwnTableDialog } from '../src/renderer/features/own-fields/ui/OwnTableDialog';
import { fakeState } from './fixtures';
import { $, all, btn, click, mount, paste, press, text, unmount, write } from './support/own-mount';

afterEach(unmount);

const ctx: Ctx = { today: '2027-01-01', newId: () => 'z' };
const fld = (o: Partial<OwnField> = {}): OwnField => ({ id: 'f1', desk: 'main', name: 'Ταυτότητα', kind: 'text', who: 'p', vals: {}, ...o });
const FIELDS = [
  fld(),
  fld({ id: 'f2', name: 'Ομάδα', kind: 'list', items: ['Α', 'Β'], grow: false }),
  fld({ id: 'f3', name: 'Λήξη', kind: 'date' }),
  fld({ id: 'f4', name: 'Άλλου', desk: 'd3' }),
];
const state = (n = 4): AppState => ({ ...fakeState(n), ownFields: FIELDS });
const rowsOf = (s: AppState) => tableRows(s, 'p');
const many = (rows: object[]): Command => ({ t: 'setOwnMany', rows, desk: 'main' }) as Command;

describe('setOwnMany', () => {
  it('many people in one step, one undo, with its words; the other fields are the same objects', () => {
    const s = state();
    const r = apply(s, many([{ who: 'p:1', vals: { f1: 'Χ', f3: '2027-03-15' } }, { who: 'p:2', vals: { f1: 'Ψ' } }]), ctx);
    expect(r.text).toBe('Δικά μου πεδία: 3 τιμές σε 2 άτομα');
    expect(r.state.ownFields![0].vals).toEqual({ 'p:1': 'Χ', 'p:2': 'Ψ' });
    expect(r.state.ownFields![1]).toBe(s.ownFields![1]);
    expect(s.ownFields).toEqual(FIELDS);
    expect(apply(s, many([{ who: 'p:1', vals: { f1: 'Χ' } }]), ctx).text).toBe('Δικά μου πεδία: 1 τιμή σε 1 άτομο');
  });
  it('a wrong value or a field of another desk: nothing is saved', () => {
    expect(() => apply(state(), many([{ who: 'p:1', vals: { f1: 'Χ', f2: 'Γ' } }]), ctx)).toThrow(/«Ομάδα»/);
    expect(() => apply(state(), many([{ who: 'p:1', vals: { f4: 'Χ' } }]), ctx)).toThrow(/άλλο γραφείο/);
  });
});

describe('the cells', () => {
  const s = state();
  const rows = rowsOf(s);
  const cols = FIELDS.slice(0, 3);
  it('the rows are in strength, by room and name; the filters', () => {
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.room ?? 99)).toEqual([...rows.map((r) => r.room ?? 99)].sort((a, b) => a - b));
    const word = rows[0].name.split(' ')[1].toLowerCase();
    expect(filterRows(rows, { q: word, room: null, empty: false }, cols)[0]).toBe(rows[0]);
    const full = { ...FIELDS[0], vals: { [rows[0].ref]: 'x' } };
    expect(filterRows(rows, { q: '', room: null, empty: true }, [full]).length).toBe(3);
  });
  it('a copy of Excel: tabs, quotes with a new line, CRLF', () => {
    expect(parseTsv('α\tβ\r\n"γ\nδ ""ε"""\tζ\r\n')).toEqual([['α', 'β'], ['γ\nδ "ε"', 'ζ']]);
    expect(parseTsv('α\t\tγ')).toEqual([['α', '', 'γ']]);
  });
  it('a paste goes over the rows and columns shown; bad ones stay as typed; empty ones change nothing', () => {
    const got = pasteCells({}, parseTsv('Χ\tΓ\t15/3/2027\textra\n\tβ\t\n'), { r: 2, c: 0 }, rows, cols);
    expect(got.count).toBe(4);
    const ch = tableChanges(cols, got.draft);
    expect(ch).toMatchObject({ errors: 1, values: 3 });
    expect(ch.rows).toEqual([{ who: rows[2].ref, vals: { f1: 'Χ', f3: '2027-03-15' } }, { who: rows[3].ref, vals: { f2: 'Β' } }]);
    expect(pasteCells({}, parseTsv('1\n2\n3'), { r: 3, c: 0 }, rows, cols).count).toBe(1);
  });
  it('a text equal to the saved one is not a change; «Βάλε σε όλους» fills the empty ones or all', () => {
    const f = { ...FIELDS[0], vals: { [rows[0].ref]: 'x' } };
    expect(setCellRaw({}, f, rows[0].ref, 'x')).toEqual({});
    expect(fillAll({}, f, rows, 'y', true).count).toBe(3);
    expect(fillAll({}, f, rows, 'y', false).count).toBe(4);
  });
  it('the keys', () => {
    const size = { rows: 3, cols: 2 };
    expect(moveCursor({ r: 0, c: 0 }, 'Enter', false, size, false)).toEqual({ r: 1, c: 0 });
    expect(moveCursor({ r: 2, c: 0 }, 'ArrowDown', false, size, false)).toEqual({ r: 2, c: 0 });
    expect(moveCursor({ r: 0, c: 1 }, 'Tab', false, size, false)).toEqual({ r: 1, c: 0 });
    expect(moveCursor({ r: 2, c: 1 }, 'Tab', false, size, false)).toBeNull();
    expect(moveCursor({ r: 1, c: 0 }, 'ArrowRight', false, size, true)).toEqual({ r: 1, c: 1 });
    expect(moveCursor({ r: 1, c: 0 }, 'ArrowRight', false, size, false)).toEqual({ r: 1, c: 0 });
  });
  it('the menu row shows only with something to fill', () => {
    expect(ownSection('p', () => {}).rows.map((r) => r.key)).toEqual(['ownf']);
    expect(ownSection('p', () => {}, () => {}).rows.map((r) => r.label)).toEqual(['Δικά μου πεδία…', 'Συμπλήρωση σε πίνακα…']);
  });
});

describe('the window', () => {
  const open = async (s = state(), runs: Command[] = [], onClose = () => {}) => mount(React.createElement(OwnTableDialog, { who: 'p', onClose }), s, runs);
  const cell = (r: number, c: number) => $(`[data-r="${r}"][data-c="${c}"]`);
  const active = () => document.activeElement as HTMLInputElement;

  it('one row for each soldier, a column for each field of this desk; another desk is named in a line', async () => {
    await open();
    expect(all('.owtb__row')).toHaveLength(4);
    expect(all('.owtb__th > span').map((x) => x.textContent)).toEqual(['Ταυτότητα', 'Ομάδα', 'Λήξη']);
    expect(text()).toContain('«Άλλου»: τα αλλάζει άλλο γραφείο');
    expect(btn('Αποθήκευση').disabled).toBe(true);
    expect(all('input.owtb__input')).toHaveLength(0);
  });
  it('one editor; Enter goes down, Tab to the side; «Αποθήκευση» sends only what changed', async () => {
    const runs: Command[] = [];
    await open(state(), runs);
    await press(cell(0, 0), 'mousedown');
    expect(all('input.owtb__input')).toHaveLength(1);
    await write(active(), 'Χ');
    await press(active(), 'keydown', { key: 'Enter' });
    await write(active(), 'Ψ');
    await press(active(), 'keydown', { key: 'Tab' });
    await press(active(), 'keydown', { key: 'Tab' });
    await write(active(), '15/3/2027');
    await click(btn('Αποθήκευση'));
    const rows = tableRows(state(), 'p');
    expect(runs).toEqual([{ t: 'setOwnMany', desk: 'main', rows: [{ who: rows[0].ref, vals: { f1: 'Χ' } }, { who: rows[1].ref, vals: { f1: 'Ψ', f3: '2027-03-15' } }] }]);
  });
  it('Esc puts the cell back, then leaves it, and the window stays', async () => {
    let closed = 0;
    await open(state(), [], () => closed++);
    await press(cell(0, 0), 'mousedown');
    await write(active(), 'Χ');
    await press(active(), 'keydown', { key: 'Escape' });
    expect(active().value).toBe('');
    await press(active(), 'keydown', { key: 'Escape' });
    expect(all('input.owtb__input')).toHaveLength(0);
    expect(closed).toBe(0);
    expect(text()).not.toContain('Αν κλείσεις');
    expect(active().getAttribute('aria-label')).toBe('Αναζήτηση στον πίνακα');
  });
  it('a paste from Excel: the count, a red cell with its reason, «Αποθήκευση» gray with why', async () => {
    await open();
    await press(cell(0, 0), 'mousedown');
    await paste(active(), 'Χ\tΓ\nΨ\tΑ\n');
    expect(text()).toContain('Επικολλήθηκαν 4 τιμές');
    expect(all('.owtb__cell.is-bad')).toHaveLength(1);
    expect($('.owtb__cell.is-bad').getAttribute('data-tip')).toBeTruthy();
    expect(btn('Αποθήκευση').getAttribute('data-tip')).toBe('1 τιμή δεν διαβάζεται');
  });
  it('«Άκυρο» asks when something was typed', async () => {
    let closed = 0;
    await open(state(), [], () => closed++);
    await press(cell(0, 0), 'mousedown');
    await write(active(), 'Χ');
    await click(btn('Άκυρο'));
    expect(text()).toContain('Αν κλείσεις');
    expect(closed).toBe(0);
  });
  it('a list cell is plain until a key opens it; «Βάλε σε όλους…» fills the empty ones', async () => {
    const runs: Command[] = [];
    await open(state(), runs);
    await press(cell(0, 1), 'mousedown');
    expect(all('[role="listbox"]')).toHaveLength(0);
    await press(active(), 'keydown', { key: ' ' });
    expect(all('[role="listbox"]')).toHaveLength(1);
    await click(all('[role="option"]').find((o) => o.textContent === 'Β')!);
    expect(all('.owtb__cell.is-cur')[0].textContent).toBe('Β');
    await click(btn('Βάλε σε όλους…'));
    await write($('.ownf__wide input'), 'Ω');
    await click(all('button').find((b) => b.textContent === 'Βάλε')!);
    await click(btn('Αποθήκευση'));
    const sent = (runs[0] as any).rows as { vals: Record<string, string> }[];
    expect(sent.map((r) => r.vals.f1)).toEqual(['Ω', 'Ω', 'Ω', 'Ω']);
    expect(sent.some((r) => r.vals.f2 === 'Β')).toBe(true);
  });
});
