// @vitest-environment jsdom
// A column as a percentage on the screen: the menu presses, the cells, the turned table, the sort and the card of «Σήμερα».
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runTable, type TableDef, colById } from '../src/core/tableview';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { cardTable } from '../src/renderer/pages/tableview/model/todayTable';
import { fakeState } from './fixtures';
import {
  $,
  $$,
  byText,
  heads,
  open,
  press,
  setUp,
  show,
  tearDown,
  text,
  tick,
  TODAY,
  type,
} from './support/tableview-screen';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const head = (name: string) => $$('.tv__headbtn').find((e) => e.textContent === name)!;
const item = (label: string) =>
  $$('.tv__mi').find((e) => e.querySelector('.tv__mtext')?.textContent === label || e.textContent === label)!;
const checked = () => $$('.tv__mi[aria-checked="true"]').map((e) => e.textContent);
const percents = () => $$('tbody .tv__pct').map((e) => e.textContent);

describe('the menu of a column', () => {
  it('shows the number, the percentage and both, and says from what', async () => {
    await show();
    await press(head('Ελεύθεροι'));
    expect(checked()).toContain('Αριθμό');
    expect(byText('.tv__mi', 'Τη Δύναμη της γραμμής')).toBeUndefined();
    await press(item('Αριθμό και ποσοστό'));
    expect($('.tv__menu')).toBeTruthy();
    expect(percents().some((p) => p?.endsWith('%'))).toBe(true);
    expect(item('Τη Δύναμη της γραμμής').getAttribute('aria-checked')).toBe('true');
    await press(item('Ποσοστό'));
    expect(percents()).toEqual([]);
    const at = heads().indexOf('Ελεύθεροι');
    const cells = $$('tbody tr[data-key] .tv__c').filter((_, i) => i % heads().length === at);
    expect(cells.some((c) => c.textContent?.endsWith('%'))).toBe(true);
    await press(item('Αριθμό'));
    expect($$('tbody .tv__c').every((c) => !c.textContent?.includes('%'))).toBe(true);
  });
  it('a column chosen from the list is named on its row', async () => {
    await show();
    await press(head('Ελεύθεροι'));
    await press(item('Ποσοστό'));
    await press(item('Άλλη στήλη…'));
    const first = $('.tv__menu input');
    expect(first).toBeTruthy();
    await press($('.tv__menu .tv__picker-col'));
    expect($$('.tv__mi').some((e) => e.textContent?.startsWith('Στήλη «'))).toBe(true);
  });
});

describe('the cells', () => {
  const state = fakeState(20);
  const def = (over: Omit<Partial<TableDef>, 'v'> = {}): TableDef => ({
    v: 1,
    row: { by: 'group', key: 'room' },
    period: { k: 'today' },
    cols: ['str.total', 'str.present'],
    pct: { 'str.present': { show: 'both', of: 'row' } },
    ...over,
  });
  const grid = (d: TableDef) => {
    const a = runTable(state, d, { today: TODAY, now: 600 });
    if (!a.ok) throw new Error(a.error);
    return gridOf(
      d,
      a,
      d.cols.map((c) => colById(state, c)!),
    );
  };
  it('a number with its percentage, also in the closing line and turned', () => {
    const g = grid(def());
    expect(g.rows[0].cells[1].pct?.text).toMatch(/%$/);
    expect(g.ends[0].cells[1].pct?.text).toMatch(/%$/);
    expect(grid(def({ turned: true })).rows[0].cells[1].pct?.text).toMatch(/%$/);
  });
  it('sorting a column shown only as percentage goes by the percentage', () => {
    const d = def({ pct: { 'str.present': { show: 'pct', of: 'row' } }, sort: { col: 'str.present', dir: 'down' } });
    const values = grid(d).rows.map((r) => Number.parseFloat(r.cells[1].text.replace(',', '.')));
    expect(values).toEqual([...values].sort((x, y) => y - x));
  });
  it('the card of «Σήμερα» says both', () => {
    const d = def();
    const t = cardTable(grid(d), d, true);
    expect(t.rows[0].cells[1]).toMatch(/\(\d+,\d%\)$/);
    expect(t.rows[0].cells[0]).not.toContain('%');
  });
});

describe('a percentage in «Τι»', () => {
  const both = async (turned: boolean) => {
    await show({ tvw: 'today-rooms' });
    if (turned) await press($('.tv__turn'));
    await open('cols');
    await type($('.tv__search'), 'αποσπασμεν');
    await press(tick('Αποσπασμένοι σε εμάς'));
    await press($$('.tv__pctpick button').find((b) => b.textContent === '%'));
  };
  it('is one press on a ticked datum, from the «Δύναμη»', async () => {
    await both(false);
    expect(text('[aria-label="Ποσοστό από: Αποσπασμένοι σε εμάς"]')).toBe('Δύναμη');
    expect($$('tbody .tv__c').some((c) => c.textContent?.endsWith('%'))).toBe(true);
  });
  it('works the same with the data as rows', async () => {
    await both(true);
    expect($('.tv__t--turned')).toBeTruthy();
    expect($$('tbody .tv__c').some((c) => c.textContent?.endsWith('%'))).toBe(true);
  });
});
