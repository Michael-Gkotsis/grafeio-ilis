// @vitest-environment jsdom
// An own row of an older saved view, as the user reads, changes and deletes it, also in a turned table.
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { OwnRow } from '../src/core/tableview';
import { readyViews } from '../src/core/tableview/ready';
import { $, $$, byText, key, open, pick, press, setUp, show, tearDown, text, type } from './support/tableview-screen';
import { fakeState } from './fixtures';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const ROOMS = 'month-duty-rooms';
/** The table is asked after a short pause. */
const pause = () => act(async () => new Promise((r) => setTimeout(r, 450)));
const button = (t: string) => $$('button').find((b) => b.textContent === t);
const kind = (t: string) => press($$('.tv__own-kind').find((b) => b.textContent === t));
const nameIt = (name: string) => type($('.tv__own-name'), name);
const item = (label: string) => press($$('.tv__mi').find((b) => b.textContent === label));
const mine = () => $$('tbody .tv__r--mine');
const cellsOf = (tr: Element) => [...tr.querySelectorAll('td.tv__c')].map((c) => c.textContent);
const roomRows = () => $$('tbody tr[data-key]:not(.tv__r--mine)');
const num = (t: string | null) => Number((t ?? '').replace('.', '').replace(',', '.').replace('−', '-'));
const nameMenu = (name: string) => press($$('[data-rowhead]').find((b) => b.textContent === name));
const save = () => press(button('Αποθήκευση γραμμής'));

/** A saved view of an older version: one row for each name, each adds the first two rooms. */
async function old(...names: string[]) {
  await show({ tvw: ROOMS });
  const [a, b] = roomRows().map((r) => r.dataset.key!);
  tearDown();
  const def = readyViews(false).find((v) => v.id === ROOMS)!.def;
  const ownRows: OwnRow[] = names.map((name, i) => ({
    id: 'row:old000' + (i + 1),
    name,
    kind: 'sum',
    f: { t: 'op', op: 'plus', a: { t: 'col', id: a }, b: { t: 'col', id: b } },
  }));
  const view = { id: 'vr', name: 'Παλιά προβολή', at: '', share: 'mine' as const, def: { ...def, ownRows } };
  await show({ tvw: 'vr' }, { ...fakeState(20), tableViews: [view] });
  await pause();
}

describe('the own rows of an older view', () => {
  it('show with the numbers of their rows added, and nothing makes a new one', async () => {
    await old('Δύο θάλαμοι');
    expect(mine()).toHaveLength(1);
    const [a, b] = roomRows().map(cellsOf);
    expect(num(cellsOf(mine()[0])[0])).toBe(num(a[0]) + num(b[0]));
    expect(mine()[0].textContent).toContain('Δύο θάλαμοι');
    expect(text('.tv__dock')).toContain('και 1 δική μου γραμμή');
    expect($('[data-plusrow]')).toBeNull();
    // the closing lines do not count it again
    const total = $$('tfoot .tv__end')[0];
    expect(num(cellsOf(total)[0])).toBe(roomRows().reduce((t, r) => t + num(cellsOf(r)[0]), 0));
    await open('rows');
    expect(byText('.tv__panel--setup .tv__ownrow', 'Δύο θάλαμοι')).toBeTruthy();
    await press($('[aria-label="Άλλαξε: Δύο θάλαμοι"]'));
    expect(text('.tv__ptitle')).toBe('Δική μου γραμμή');
    expect($$('.tv__own-trial tr').length).toBeGreaterThan(0);
  });

  it('asks for a name, and «Άκυρο» keeps the row as it was', async () => {
    await old('Δύο θάλαμοι');
    await nameMenu('Δύο θάλαμοι');
    await item('Άλλαξε…');
    await nameIt('');
    await save();
    expect(text('.tv__own-bad')).toBe('Γράψε όνομα');
    await nameIt('Άλλο');
    await press(button('Άκυρο'));
    await pause();
    expect(mine()[0].textContent).toContain('Δύο θάλαμοι');
    expect($('.tv__changed')).toBeNull();
  });

  it('changes to «Διαφορά» from its menu, and is deleted', async () => {
    await old('Δύο θάλαμοι');
    await nameMenu('Δύο θάλαμοι');
    await item('Άλλαξε…');
    await kind('Διαφορά');
    const rooms = roomRows().map((r) => r.querySelector('.tv__rh')!.textContent!);
    await pick('Πρώτη γραμμή', rooms[1]);
    await pick('Δεύτερη γραμμή', rooms[0]);
    await save();
    await pause();
    const [a, b] = roomRows().map(cellsOf);
    const d = num(b[0]) - num(a[0]);
    expect(num((cellsOf(mine()[0])[0] ?? '').replace('+', ''))).toBe(d);
    // a difference has no list behind it
    expect(mine()[0].querySelector('.tv__num')).toBeNull();
    await nameMenu('Δύο θάλαμοι');
    await item('Τι σημαίνει');
    expect(text('.tv__panel--setup')).toContain(`${rooms[1]} − ${rooms[0]}`);
    await key('Escape');
    await nameMenu('Δύο θάλαμοι');
    await item('Σβήσε τη γραμμή');
    await pause();
    expect(mine()).toHaveLength(0);
    expect(text('.tv__dock')).not.toContain('δική μου');
  });

  it('moves among the own rows, and a number of a row that adds lists the people', async () => {
    await old('Α', 'Β');
    await nameMenu('Β');
    await item('Πιο πάνω');
    await key('Escape');
    expect(mine().map((r) => r.querySelector('.tv__rh')!.textContent)).toEqual(['Β', 'Α']);
    await press(mine()[0].querySelector('.tv__num'));
    expect(text('.tv__panel')).toContain('Β');
  });

  it('takes a free formula of rows, without the keys that rows do not have', async () => {
    await old('Δύο θάλαμοι');
    await nameMenu('Δύο θάλαμοι');
    await item('Άλλαξε…');
    await kind('Δικός τύπος');
    expect(button('% του συνόλου')).toBeUndefined();
    expect(button('+ Γραμμή…')).toBeTruthy();
    const before = $$('.tv__fline .tv__tok').length;
    await press(button('+ Γραμμή…'));
    await press($$('.tv__picker-col')[0]);
    expect($$('.tv__fline .tv__tok')).toHaveLength(before + 1);
  });
});

describe('a turned table', () => {
  it('has the own row as a column, with its menu', async () => {
    await old('Δύο');
    await press($('.tv__turn'));
    expect($$('thead .tv__h--own [data-rowhead]').map((b) => b.textContent)).toEqual(['Δύο']);
    expect(text('.tv__dock')).toContain('δική μου στήλη');
    await press($('thead .tv__h--own [data-rowhead]'));
    expect($$('.tv__mi').map((b) => b.textContent)).toContain('Σβήσε τη στήλη');
  });
});
