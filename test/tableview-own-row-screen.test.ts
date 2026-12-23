// @vitest-environment jsdom
// «Δική μου γραμμή» as the user does it: make, look at, change and delete a row of their own, also in a turned table.
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { $, $$, byText, key, pick, press, setUp, show, tearDown, text, type } from './support/tableview-screen';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const ROOMS = 'month-duty-rooms';
/** The table is asked after a short pause. */
const pause = () => act(async () => new Promise((r) => setTimeout(r, 450)));
const plus = () => press($('[data-plusrow]'));
const button = (t: string) => $$('button').find((b) => b.textContent === t);
const kind = (t: string) => press($$('.tv__own-kind').find((b) => b.textContent === t));
const nameIt = (name: string) => type($('.tv__own-name'), name);
const item = (label: string) => press($$('.tv__mi').find((b) => b.textContent === label));
const tickRow = (i: number) => press($$('.tv__rowticks input')[i]);
const mine = () => $$('tbody .tv__r--mine');
const cellsOf = (tr: Element) => [...tr.querySelectorAll('td.tv__c')].map((c) => c.textContent);
const roomRows = () => $$('tbody tr[data-key]:not(.tv__r--mine)');
const num = (t: string | null) => Number((t ?? '').replace('.', '').replace(',', '.').replace('−', '-'));
const nameMenu = (name: string) => press($$('[data-rowhead]').find((b) => b.textContent === name));

/** A row «Δύο θάλαμοι» that adds the first two rooms. */
async function make(name = 'Δύο θάλαμοι') {
  await plus();
  await tickRow(0);
  await tickRow(1);
  await pause();
  await nameIt(name);
  await press(button('Αποθήκευση γραμμής'));
  await pause();
}

describe('a new row', () => {
  it('shows in the table while it is made, with the numbers of its rows added', async () => {
    await show({ tvw: ROOMS });
    await plus();
    expect(text('.tv__ptitle')).toBe('Δική μου γραμμή');
    await tickRow(0);
    await tickRow(1);
    await pause();
    expect(mine()).toHaveLength(1);
    const [a, b] = roomRows().map(cellsOf);
    expect(num(cellsOf(mine()[0])[0])).toBe(num(a[0]) + num(b[0]));
    expect($$('.tv__own-trial tr').length).toBeGreaterThan(0);
    await press(button('Αποθήκευση γραμμής'));
    expect(text('.tv__own-bad')).toBe('Γράψε όνομα');
    await nameIt('Δύο θάλαμοι');
    await press(button('Αποθήκευση γραμμής'));
    await pause();
    expect($('.tv__panel--own')).toBeNull();
    expect(mine()[0].textContent).toContain('Δύο θάλαμοι');
    expect(text('.tv__dock')).toContain('και 1 δική μου γραμμή');
    expect($('.tv__changed')).toBeTruthy();
    // the closing lines do not count it again
    const total = $$('tfoot .tv__end')[0];
    expect(num(cellsOf(total)[0])).toBe(roomRows().reduce((t, r) => t + num(cellsOf(r)[0]), 0));
    expect(byText('.tv__panel--setup .tv__ownrow', 'Δύο θάλαμοι')).toBeTruthy();
  });

  it('goes with «Άκυρο»', async () => {
    await show({ tvw: ROOMS });
    await plus();
    await tickRow(0);
    await tickRow(1);
    await pause();
    await press(button('Άκυρο'));
    await pause();
    expect(mine()).toHaveLength(0);
    expect($('.tv__changed')).toBeNull();
  });

  it('changes to «Διαφορά» from its menu, and is deleted', async () => {
    await show({ tvw: ROOMS });
    await make();
    await nameMenu('Δύο θάλαμοι');
    await item('Άλλαξε…');
    await kind('Διαφορά');
    const rooms = roomRows().map((r) => r.querySelector('.tv__rh')!.textContent!);
    await pick('Πρώτη γραμμή', rooms[1]);
    await pick('Δεύτερη γραμμή', rooms[0]);
    await press(button('Αποθήκευση γραμμής'));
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
    expect($('.tv__changed')).toBeNull();
  });

  it('moves among the own rows, and a number of a row that adds lists the people', async () => {
    await show({ tvw: ROOMS });
    await make('Α');
    await make('Β');
    await nameMenu('Β');
    await item('Πιο πάνω');
    await key('Escape');
    expect(mine().map((r) => r.querySelector('.tv__rh')!.textContent)).toEqual(['Β', 'Α']);
    await press(mine()[0].querySelector('.tv__num'));
    expect(text('.tv__panel')).toContain('Β');
  });

  it('takes a free formula of rows, without the keys that rows do not have', async () => {
    await show({ tvw: ROOMS });
    await plus();
    await kind('Δικός τύπος');
    expect(button('% του συνόλου')).toBeUndefined();
    expect(button('+ Γραμμή…')).toBeTruthy();
    await press(button('+ Γραμμή…'));
    await press($$('.tv__picker-col')[0]);
    expect($$('.tv__fline .tv__tok')).toHaveLength(1);
  });

  it('is not offered a 13th time', async () => {
    await show({ tvw: ROOMS });
    for (let i = 0; i < 12; i++) await make(`Γ${i + 1}`);
    expect($('[data-plusrow]')).toBeNull();
    expect(text('.tv__plusoff')).toBe('Ως 12 δικές σου γραμμές');
  });
});

describe('a turned table', () => {
  it('has the row as a column, made with «+ Στήλη» at the right', async () => {
    await show({ tvw: ROOMS });
    await press($('.tv__turn'));
    await plus();
    expect(text('.tv__ptitle')).toBe('Δική μου στήλη');
    await tickRow(0);
    await tickRow(1);
    await pause();
    await nameIt('Δύο');
    await press(button('Αποθήκευση στήλης'));
    await pause();
    expect($$('thead .tv__h--own [data-rowhead]').map((b) => b.textContent)).toEqual(['Δύο']);
    expect(text('.tv__dock')).toContain('δική μου στήλη');
    await press($('thead .tv__h--own [data-rowhead]'));
    expect($$('.tv__mi').map((b) => b.textContent)).toContain('Σβήσε τη στήλη');
  });
});
