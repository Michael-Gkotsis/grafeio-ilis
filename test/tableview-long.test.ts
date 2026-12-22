// @vitest-environment jsdom
// A long table draws its first rows and one button for more; everything else works on all rows.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { firstDrawn, moreWords, PAGE_ROWS } from '../src/renderer/pages/tableview/model/longTable';
import type { GRow } from '../src/renderer/pages/tableview/model/grid';
import { $, $$, byText, key, open, press, setUp, show, tearDown, text } from './support/tableview-screen';
import { fakeState } from './fixtures';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const drawn = () => $$('.tv__t tbody tr[data-key]');
const more = () => $('.tv__morebtn');
const dock = () => text('.tv__dock-n');
const line = (i: number, tag?: 'today'): GRow => ({ key: 'k' + i, label: '', cells: [], ...(tag ? { tag } : {}) });

describe('the steps', () => {
  it('start with 300 rows, more when today is further down', () => {
    expect(firstDrawn([line(0)])).toBe(PAGE_ROWS);
    const rows = Array.from({ length: 700 }, (_, i) => line(i, i === 310 ? 'today' : undefined));
    expect(firstDrawn(rows)).toBe(2 * PAGE_ROWS);
  });

  it('the button says the step, and the number left at the end', () => {
    expect(moreWords(300, 3193)).toBe('Δείξε κι άλλες 300 (από 3.193)');
    expect(moreWords(3000, 3193)).toBe('Δείξε κι άλλες 193 (από 3.193)');
    expect(moreWords(300, 301)).toBe('Δείξε κι άλλη 1 (από 301)');
  });
});

/** A table of one row for each seat of the month: more than one step. */
async function seats() {
  const view = await show(undefined, fakeState(40));
  await open('rows');
  await press(byText('.tv__kinds .tv__chip', 'Υπηρεσία'));
  return view;
}
const totalOf = () => Number(dock().match(/^(\d+) θέσ/)![1]);

describe('a long table', () => {
  it('draws 300 rows, counts and adds up all of them, and shows the rest with the button', async () => {
    const { sheets } = await seats();
    const total = totalOf();
    expect(total).toBeGreaterThan(PAGE_ROWS);
    expect(drawn()).toHaveLength(PAGE_ROWS);
    expect(text('tfoot')).toContain('Σύνολο ' + total + ' θέσεις');
    expect(more()!.textContent).toBe(moreWords(PAGE_ROWS, total));
    await press(byText('button', 'Αποθήκευση σε Excel'));
    // the sheet has every row
    expect(sheets[0].list[0].rows.length).toBeGreaterThanOrEqual(total);
    await press(more());
    expect(drawn()).toHaveLength(Math.min(total, 2 * PAGE_ROWS));
    // the focus is on the first new row
    expect(document.activeElement).toBe(drawn()[PAGE_ROWS].querySelector('[data-rowhead]'));
    while (more()) await press(more());
    expect(drawn()).toHaveLength(total);
  }, 60_000);

  it('the arrows reach the button, and a new question starts from 300 again', async () => {
    await seats();
    const last = drawn()[PAGE_ROWS - 1].querySelector<HTMLElement>('[data-rowhead]')!;
    last.focus();
    await key('ArrowDown', last);
    expect(document.activeElement).toBe(more());
    await press(more());
    expect(drawn().length).toBeGreaterThan(PAGE_ROWS);
    // another order of the rows is another question
    await press($('.tv__heads [data-head="seat.seat"]'));
    await press(byText('.tv__mi', 'Α → Ω'));
    expect(drawn()).toHaveLength(PAGE_ROWS);
  }, 60_000);

  it('ticked rows are hidden out of all rows, also the ones not drawn', async () => {
    await seats();
    const total = totalOf();
    await press(drawn()[0].querySelector('[data-rowhead]'));
    await press(byText('.tv__mi', 'Διάλεξε γραμμές'));
    await press($$('.tv__tickbox')[0]);
    await press(byText('.tv__dock button', 'Κρύψε'));
    expect(dock()).toContain('1 γραμμή κρυμμένη');
    expect(text('tfoot')).toContain('Σύνολο ' + (total - 1) + ' θέσεις');
    expect(drawn()).toHaveLength(PAGE_ROWS);
  }, 60_000);
});
