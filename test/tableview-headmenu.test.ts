// @vitest-environment jsdom
// The menu on a column heading and on a row name, «+ Στήλη», rows hidden by hand and bars: the pure rows and the
// screen on the real engine.
import { act, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { colById, MAX_COLS, runTable, type TableDef } from '../src/core/tableview';
import { type Grid, gridOf } from '../src/renderer/pages/tableview/model/grid';
import { GridBody } from '../src/renderer/pages/tableview/ui/Grid';
import { colMenu, neighbour, rowMenu, withFilterLine } from '../src/renderer/pages/tableview/model/headMenu';
import { hideRows, MAX_HIDDEN, hideOff } from '../src/renderer/pages/tableview/model/edit';
import { sortDirs } from '../src/renderer/pages/tableview/model/sortDirs';
import { defOf } from '../src/renderer/pages/tableview/model/views';
import { fakeState } from './fixtures';
import {
  $,
  $$,
  byText,
  heads,
  key,
  open,
  people,
  press,
  setUp,
  show,
  tearDown,
  text,
  TODAY,
} from './support/tableview-screen';
import { sampleView } from './support/sample-views';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const state = fakeState(20);
const col = (id: string) => colById(state, id)!;
const labels = (g: { label: string }[][]) => g.map((x) => x.map((i) => i.label));
const items = () => $$('.tv__mi').map((e) => e.textContent);
const item = (label: string) => byText('.tv__mi', label)!;
const head = (name: string) => $$('.tv__headbtn').find((e) => e.textContent === name)!;
const rowName = (i = 0) => $$('tbody tr[data-key]:not(.tv__r--group) .tv__rowbtn')[i];
const menu = () => $('.tv__menu');
const focused = () => document.activeElement?.textContent;
const def = (over: Partial<TableDef> = {}): TableDef => ({ ...defOf(sampleView('month-days'), undefined), ...over });
const flushTimers = () => act(async () => new Promise((r) => setTimeout(r, 5)));

describe('the rows of the menu of a column', () => {
  const ids = ['str.present', 'str.away', 'str.free'];
  const input = (over: Partial<TableDef> = {}, id = 'str.away') => ({
    col: col(id),
    def: def({ cols: ids, ...over }),
    numeric: true,
    filter: true,
  });
  it('a number column: sort, filter, move, hide, bar, meaning', () => {
    expect(labels(colMenu(input()))).toEqual([
      ['Από το μεγαλύτερο', 'Από το μικρότερο', 'Φίλτρο σε αυτή τη στήλη…'],
      ['Πιο αριστερά', 'Πιο δεξιά', 'Κρύψε τη στήλη'],
      ['Μπάρα στα κελιά'],
      ['Μέσος όρος', 'Μικρότερο', 'Μεγαλύτερο'],
      ['Τι σημαίνει'],
    ]);
  });
  it('words and dates have their own words; a column of words has no bar; with no filter the row is gone', () => {
    expect(sortDirs(col('f.rank')).map((d) => d.label)).toEqual(['Α → Ω', 'Ω → Α']);
    const date = colById(state, 'f.birth') ?? { ...col('f.rank'), date: true as const };
    expect(sortDirs(date).map((d) => d.label)).toEqual(['Από την πιο παλιά μέρα', 'Από την πιο νέα μέρα']);
    const g = colMenu({ ...input({}, 'str.away'), col: col('f.rank'), numeric: false, filter: false });
    expect(labels(g).flat()).not.toContain('Μπάρα στα κελιά');
    expect(labels(g).flat()).not.toContain('Φίλτρο σε αυτή τη στήλη…');
  });
  it('the ends and the last column are closed; ticks say what is on', () => {
    const [first, move] = colMenu(
      input({ sort: { col: 'str.present', dir: 'down' }, bars: ['str.present'] }, 'str.present'),
    );
    expect(first[0].check).toBe(true);
    expect(first[1].check).toBe(false);
    expect(move[0].off).toBeTruthy();
    expect(move[1].off).toBeUndefined();
    expect(colMenu(input({ cols: ['str.away'] }))[1][2].off).toBe('Ο πίνακας θέλει μία στήλη');
  });
  it('a turned table goes up and down and has no bar', () => {
    const g = labels(colMenu(input({ turned: true }))).flat();
    expect(g).toContain('Πιο πάνω');
    expect(g).toContain('Πιο κάτω');
    expect(g).not.toContain('Μπάρα στα κελιά');
  });
});

describe('the rows of the menu of a row', () => {
  it('a soldier, a group line and another line', () => {
    expect(labels(rowMenu('person', true))).toEqual([['Άνοιξε την καρτέλα'], ['Κρύψε τη γραμμή', 'Διάλεξε γραμμές…']]);
    expect(labels(rowMenu('person', false))).toEqual([['Κρύψε τη γραμμή', 'Διάλεξε γραμμές…']]);
    expect(labels(rowMenu('group', true))).toEqual([['Κρύψε όλη την ομάδα', 'Διάλεξε γραμμές…']]);
    expect(labels(rowMenu('row', true))).toEqual([['Κρύψε τη γραμμή', 'Διάλεξε γραμμές…']]);
  });
  it('the focus goes to the next one, else the one before', () => {
    expect(neighbour(['a', 'b', 'c'], 'b')).toBe('c');
    expect(neighbour(['a', 'b', 'c'], 'c')).toBe('b');
    expect(neighbour(['a'], 'a')).toBeUndefined();
    expect(neighbour(['g', 'a', 'b', 'h'], 'g', new Set(['g', 'a', 'b']))).toBe('h');
  });
  it('no more than the limit can be hidden', () => {
    const full = def({ hide: Array.from({ length: MAX_HIDDEN }, (_, i) => 'k' + i) });
    expect(hideRows(full, ['new'])).toBe(full);
    expect(hideOff(full, 1)).toContain(String(MAX_HIDDEN));
    expect(hideRows(def(), ['a', 'b']).hide).toEqual(['a', 'b']);
  });
  it('a new filter line replaces the empty one', () => {
    const lines = withFilterLine([[{ f: '', op: '', v: '' }]], col('pd.duty'), 'who')!;
    expect(lines).toEqual([[{ f: 'pd.duty', op: 'min', v: '' }]]);
  });
});

describe('bars', () => {
  const answer = () => {
    const d = { ...defOf(sampleView('month-duty-rooms'), undefined) };
    const r = runTable(state, d, { today: TODAY, now: 600 });
    if (!r.ok) throw new Error(r.error);
    return { d, r };
  };
  it('go from zero to the largest number of the rows, and not on closing lines', () => {
    const { d, r } = answer();
    const id = d.cols.find((c) => r.rows.some((row) => Number(row.cells[d.cols.indexOf(c)]) > 0))!;
    const at = d.cols.indexOf(id);
    const g = gridOf({ ...d, bars: [id] }, r, d.cols.map(col));
    const bars = g.rows.map((row) => row.cells[at].bar);
    expect(Math.max(...bars.filter((b): b is number => b !== undefined))).toBe(100);
    for (const row of g.rows) if (!row.cells[at].value) expect(row.cells[at].bar).toBeUndefined();
    expect(g.ends.every((e) => e.cells.every((c) => c.bar === undefined))).toBe(true);
  });
});

describe('the menu on the screen', () => {
  it('opens under a heading with the focus on the first row, Esc gives it back', async () => {
    await show();
    await press(head('Ελεύθεροι'));
    expect(menu()?.getAttribute('role')).toBe('menu');
    expect(focused()).toBe('Από το μεγαλύτερο');
    await key('ArrowDown', menu()!.querySelector('.tv__mi')!);
    expect(focused()).toBe('Από το μικρότερο');
    await key('End');
    expect(focused()).toBe('Τι σημαίνει');
    await key('Escape');
    expect(menu()).toBeNull();
    expect(focused()).toBe('Ελεύθεροι');
  });
  it('a second press on the heading and a press outside close it', async () => {
    await show();
    await press(head('Ελεύθεροι'));
    await press(head('Ελεύθεροι'));
    expect(menu()).toBeNull();
    await press(head('Ελεύθεροι'));
    await act(async () => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await flushTimers();
    expect(menu()).toBeNull();
    expect(focused()).toBe('Ελεύθεροι');
  });
  it('sorts, marks the heading, and a second press takes the order off', async () => {
    await show();
    await press(head('Παρόντες'));
    await press(item('Από το μεγαλύτερο'));
    const th = () => head('Παρόντες').closest('th')!;
    expect(th().getAttribute('aria-sort')).toBe('descending');
    expect(head('Παρόντες').className).toContain('tv__headbtn--down');
    expect(text('.tv__tool[data-tool="sort"]')).toContain('Παρόντες ↓');
    await press(head('Παρόντες'));
    expect(item('Από το μεγαλύτερο').getAttribute('aria-checked')).toBe('true');
    await press(item('Από το μεγαλύτερο'));
    expect(th().getAttribute('aria-sort')).toBeNull();
  });
  it('moves a column, stays open and follows it; hiding gives the focus to the next heading', async () => {
    await show();
    const [first, second] = heads();
    await press(head(first!));
    await press(item('Πιο δεξιά'));
    expect(heads()[1]).toBe(first);
    expect(menu()).toBeTruthy();
    await press(item('Πιο δεξιά'));
    expect(heads()[2]).toBe(first);
    await press(item('Κρύψε τη στήλη'));
    expect(menu()).toBeNull();
    expect(heads()).not.toContain(first);
    expect(heads()[0]).toBe(second);
    expect(document.activeElement?.className).toContain('tv__headbtn');
    expect(document.activeElement).not.toBe(document.body);
    expect($$('.tv__t [data-x][tabindex="0"]')).toHaveLength(1);
  });
  it('a bar, its tick and the mark of a changed table', async () => {
    await show({ tvw: 'month-duty-rooms' });
    const at = heads().findIndex((_, i) =>
      $$('tbody tr[data-key]').some((r) => Number(r.querySelectorAll('.tv__c')[i]?.textContent) > 0),
    );
    const name = heads()[at]!;
    await press(head(name));
    await press(item('Μπάρα στα κελιά'));
    expect($$('tbody .tv__bar').length).toBeGreaterThan(0);
    expect($('.tv__mark')).toBeTruthy();
    await press(head(name));
    expect(item('Μπάρα στα κελιά').getAttribute('aria-checked')).toBe('true');
  });
  it('a filter line opens with the column and the focus on the next field', async () => {
    await show({ tvw: 'month-duty-people' });
    await press(head('Βαθμός'));
    await press(item('Φίλτρο σε αυτή τη στήλη…'));
    await flushTimers();
    expect(text('.tv__ptitle')).toBe('Φίλτρα');
    expect($('.tv__cond [aria-label="Στήλη του όρου"]')?.textContent).toContain('Βαθμός');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Πώς συγκρίνει');
  });
  it('a turned table', async () => {
    await show({ tvw: 'gaps' });
    await press($$('.tv__rh--col .tv__headbtn')[0]);
    expect(items()).toContain('Πιο κάτω');
    expect(items()).not.toContain('Μπάρα στα κελιά');
    // the data are the rows here, so the one «+» is under them
    expect($('.tv__heads [data-plus]')).toBeNull();
    expect(text('.tv__plusrow')).toBe('+ Γραμμή');
    await key('Escape');
    await press($('.tv__heads .tv__rowbtn'));
    expect(items()).toEqual(['Κρύψε τη γραμμή', 'Διάλεξε γραμμές…']);
  });
});

describe('«+ Στήλη»', () => {
  it('is one stop of the heading line, not a column, and opens the search of the columns', async () => {
    await show();
    const n = heads().length;
    const plus = $('.tv__plusbtn')!;
    expect(plus.dataset.x).toBe(String(n + 1));
    await press(plus);
    await flushTimers();
    expect(text('.tv__tab[aria-selected="true"]')).toBe('Τι');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Βρες στήλη');
    expect(heads()).toHaveLength(n);
  });
  it('is not there when the table is full', () => {
    const one = { key: 'r', label: '01/01', cells: [] };
    const drawn = (n: number) => {
      const cols = Array.from({ length: n }, (_, i) => ({ id: 'c' + i, name: 'Στήλη ' + i, numeric: true }));
      const grid = { cols, sections: [{ label: '', span: n }], rows: [], ends: [], rowHead: 'Μέρα', one };
      const body = createElement(GridBody, { grid: grid as unknown as Grid, mark: null, ticked: null });
      return renderToStaticMarkup(createElement('table', null, body));
    };
    expect(drawn(MAX_COLS - 1)).toContain('+ Στήλη');
    expect(drawn(MAX_COLS)).not.toContain('+ Στήλη');
  });
});

describe('rows hidden by hand', () => {
  it('one soldier: card first, hide, the dock says so and brings him back', async () => {
    const { sheets } = await show({ tvw: 'month-duty-people' });
    const all = people().length;
    const gone = rowName(0).textContent!;
    await press(rowName(0));
    expect(items()).toEqual(['Άνοιξε την καρτέλα', 'Κρύψε τη γραμμή', 'Διάλεξε γραμμές…']);
    await press(item('Κρύψε τη γραμμή'));
    expect(people()).toHaveLength(all - 1);
    expect(people()).not.toContain(gone);
    expect(document.activeElement?.className).toContain('tv__rowbtn');
    expect(text('.tv__dock')).toContain(all - 1 + ' στρατιώτες · 1 κρυμμένος με το χέρι');
    expect($('.tv__mark')).toBeTruthy();
    await press(byText('button', 'Αποθήκευση σε Excel'));
    expect(sheets[0].list[0].heads).toEqual(['Στρατιώτης', ...heads()]);
    expect(JSON.stringify(sheets[0].list[0].rows)).not.toContain(gone);
    await press(byText('button', 'Δείξε τους'));
    expect(people()).toHaveLength(all);
  });
  it('the tick boxes, a range with Shift, hide and «Μόνο αυτές»', async () => {
    await show({ tvw: 'month-duty-people' });
    const all = people().length;
    const boxes = () => $$('tbody .tv__tickbox') as HTMLInputElement[];
    await press(rowName(0));
    await press(item('Διάλεξε γραμμές…'));
    await flushTimers();
    expect(boxes()).toHaveLength(all);
    await press(byText('button', 'Κρύψε'));
    expect(people()).toHaveLength(all);
    await press(boxes()[1]);
    await act(async () => boxes()[3].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })));
    await flushTimers();
    expect(text('.tv__picking')).toContain('3 διαλεγμένες');
    await press(byText('.tv__picking button', 'Μόνο αυτές'));
    expect(people()).toHaveLength(3);
    expect(boxes()).toHaveLength(0);
    expect(text('.tv__dock')).toContain(all - 3 + ' κρυμμένοι με το χέρι');
  });
  it('«Άκυρο» and Esc leave the tick boxes', async () => {
    await show({ tvw: 'month-duty-people' });
    for (const way of ['button', 'key']) {
      await press(rowName(0));
      await press(item('Διάλεξε γραμμές…'));
      await flushTimers();
      if (way === 'button') await press(byText('.tv__picking button', 'Άκυρο'));
      else await key('Escape');
      expect($$('.tv__tickbox')).toHaveLength(0);
      await flushTimers();
    }
  });
  it('a group line hides its soldiers', async () => {
    await show({ tvw: 'month-duty-people' });
    const all = people().length;
    const group = $('tbody tr.tv__r--group .tv__rowbtn')!;
    await press(group);
    expect(items()).toEqual(['Κρύψε όλη την ομάδα', 'Διάλεξε γραμμές…']);
    await press(item('Κρύψε όλη την ομάδα'));
    expect(people().length).toBeLessThan(all);
    expect($('tbody tr.tv__r--group .tv__rowbtn')?.textContent).not.toBe(group.textContent);
  });
  it('the office mean of the difference does not move', async () => {
    await show({ tvw: 'month-duty-people' });
    await open('cols');
    const add = $$('.tv__col label.tv__tick').find((l) => l.textContent === 'Διαφορά από τον μέσο όρο');
    if (add && !add.querySelector<HTMLInputElement>('input')!.checked) await press(add.querySelector('input'));
    const at = heads().indexOf('Διαφορά από τον μέσο όρο');
    expect(at).toBeGreaterThan(-1);
    const read = () =>
      $$('tbody tr[data-key]:not(.tv__r--group)').map((r) => [
        r.dataset.key,
        r.querySelectorAll('.tv__c')[at].textContent,
      ]);
    const before = new Map(read() as [string, string][]);
    await press(rowName(0));
    await press(item('Κρύψε τη γραμμή'));
    for (const [k, v] of read()) expect(v).toBe(before.get(k!));
  });
});

describe('the closing lines in the menu of a column', () => {
  const ends = (d: TableDef, id = 'str.away', numeric = true) => {
    const all = colMenu({ col: col(id), def: d, numeric, filter: true }).flat();
    return all.filter((i) => i.id.startsWith('end:'));
  };
  const persons: TableDef = { v: 1, row: { by: 'person' }, cols: ['pd.duty', 'f.rank'], period: { k: 'month' } };
  it('soldiers have «Σύνολο», days do not; the ticks are those of the panel', () => {
    expect(ends(persons, 'pd.duty').map((i) => i.label)).toEqual(['Σύνολο', 'Μέσος όρος', 'Μικρότερο', 'Μεγαλύτερο']);
    expect(ends(persons, 'pd.duty')[0].head).toBe('Στο τέλος του πίνακα');
    expect(ends(def()).map((i) => i.label)).not.toContain('Σύνολο');
    expect(ends({ ...persons, ends: ['min'] }, 'pd.duty').map((i) => i.check)).toEqual([false, false, true, false]);
  });
  it('a column of words and a comparison have none', () => {
    expect(ends(persons, 'f.rank', false)).toEqual([]);
    const cmp: TableDef = {
      ...persons,
      cmp: {
        by: 'period',
        list: [
          { k: 'back', n: 0 },
          { k: 'back', n: 1 },
        ],
      },
    };
    expect(ends(cmp, 'pd.duty')).toEqual([]);
  });
  it('a press puts the line under the table, a second press takes it off', async () => {
    await show();
    const line = () => text('.tv__t tfoot').includes('Μεγαλύτερο');
    const had = line();
    await press(head('Ελεύθεροι'));
    expect(menu()!.querySelector('[role="group"][aria-label="Στο τέλος του πίνακα"]')).toBeTruthy();
    await press(item('Μεγαλύτερο'));
    expect(line()).toBe(!had);
    await press(head('Ελεύθεροι'));
    expect(item('Μεγαλύτερο').getAttribute('aria-checked')).toBe(String(!had));
    await press(item('Μεγαλύτερο'));
    expect(line()).toBe(had);
  });
});
