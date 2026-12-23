// @vitest-environment jsdom
// «Σύγκριση» as the user uses it, on the real engine: the panel, the chips, the menus, the title and the Excel.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runTable } from '../src/core/tableview';
import { fmtCell } from '../src/core/tableview/fmt';
import { viewOf } from '../src/renderer/pages/tableview/model/views';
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
  TODAY,
  type,
} from './support/tableview-screen';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const title = () => text('.tv__view');
const chips = () => $$('.tv__cmp-chip').map((e) => e.textContent!.replace('×', ''));
const kind = (label: string) => byText('.tv__panel .tv__chip', label);
const box = (label: string) =>
  $$('.tv__cmp-list .tv__tick')
    .find((l) => l.querySelector('span')?.textContent === label)!
    .querySelector('input')!;
/** The cells of the line `name` of the turned table. */
const line = (name: string) => {
  const row = $$('.tv__t tbody tr[data-key]').find((r) => r.querySelector('.tv__headbtn')?.textContent === name)!;
  return [...row.querySelectorAll('td')].map((td) => td.textContent);
};
const menu = () => $$('[role^="menuitem"]').map((e) => e.textContent);
const count = () => text('.tv__dock-n');
const ROOMS = { tvw: 'month-duty-rooms' };

describe('the panel «Σύγκριση»', () => {
  it('opens on the kind of the table and changes nothing before the first tick', async () => {
    await show(ROOMS);
    const before = heads();
    await open('compare');
    expect(text('.tv__ptitle')).toBe('Σύγκριση');
    expect($('.tv__tabs')).toBeNull();
    expect(kind('Θάλαμοι')!.getAttribute('aria-pressed')).toBe('true');
    expect($$('.tv__panel .tv__chip').map((e) => e.textContent)).toEqual([
      'Θάλαμοι',
      'Ουλαμοί',
      'Σειρές ΕΣΣΟ',
      'Περίοδοι',
      'Στρατιώτες',
    ]);
    await press(kind('Περίοδοι'));
    expect(heads()).toEqual(before);
    expect($('.tv__cmp')).toBeNull();
  });
});

describe('a comparison of rooms', () => {
  it('shows each room as a column with the numbers of the ordinary table, and the difference', async () => {
    const { state, sheets } = await show(ROOMS);
    const def = viewOf('month-duty-rooms', false).def;
    const plain = runTable(state, def, { today: TODAY, now: 0 });
    if (!plain.ok) throw new Error(plain.error);
    await open('compare');
    await press(box('Θ3'));
    await press(box('Θ1'));
    // in the order of the rooms, not of the ticks
    expect(chips()).toEqual(['Θ1', 'Θ3']);
    expect(text('.tv__panel')).toContain('2 από 8');
    expect(text('.tv__tool[data-tool="rows"]')).toContain('Σύγκριση: 2 θάλαμοι');
    expect($('.tv__tool[data-tool="sort"]')).toBeNull();
    expect($('.tv__tool[data-tool="compare"]')).toBeNull();
    expect(byText('.tv__tool', 'Γραμμές ⇄ Στήλες')).toBeUndefined();
    expect(text('.tv__say')).toBe('');
    expect(count()).toBe('2 θάλαμοι');
    expect(title()).toBe(viewOf('month-duty-rooms', false).name);
    const at = def.cols.indexOf('pd.duty');
    const want = ['g:1', 'g:3'].map((k) => fmtCell(plain.rows.find((r) => r.key === k)!.cells[at], 0, false));
    expect(line('Υπηρεσίες')).toEqual(want);
    await press($('.tv__cmp-diff input'));
    expect(heads()).toContain('Διαφορά');
    expect(line('Υπηρεσίες')).toHaveLength(3);
    await press(byText('.tv__dock button', 'Αποθήκευση σε Excel'));
    expect(sheets[0].list[0].heads).toEqual(['', 'Θ1', 'Θ3', 'Διαφορά']);
  });

  it('a chip takes a room out, the last one brings the table back', async () => {
    await show(ROOMS);
    const before = heads();
    await open('compare');
    await press(box('Θ1'));
    await press(box('Θ2'));
    await press($('.tv__cmp-x'));
    expect(chips()).toEqual(['Θ2']);
    expect($('.tv__cmp-diff')).toBeNull();
    expect(document.activeElement).toBe($('.tv__cmp-x'));
    expect($('.tv__cmp-x')!.getAttribute('aria-label')).toBe('Βγάλε «Θ2» από τη σύγκριση');
    await press($('.tv__cmp-x'));
    expect($('.tv__cmp')).toBeNull();
    expect(heads()).toEqual(before);
    expect($('.tv__mark')).toBeNull();
  });

  it('the menu of a room moves it or takes it out; the menu of a number has no sort, filter of lines or bar', async () => {
    await show(ROOMS);
    await open('compare');
    await press(box('Θ1'));
    await press(box('Θ2'));
    await press($('.tv__close'));
    await press($('.tv__heads [data-rowhead]'));
    expect(menu()).toEqual(['Αριστερά', 'Δεξιά', "Βγάλ' το από τη σύγκριση"]);
    await press(byText('[role^="menuitem"]', 'Δεξιά'));
    expect(chips()).toEqual(['Θ2', 'Θ1']);
    await press($('.tv__t [data-head="pd.duty"]'));
    expect(menu()).toContain('Τι σημαίνει');
    expect(menu()).toContain('Πιο κάτω');
    expect(menu().join()).not.toMatch(/αριθμοί πρώτα|Μπάρα/);
  });

  it('another kind starts its own list', async () => {
    await show(ROOMS);
    await open('compare');
    await press(box('Θ1'));
    await press(kind('Σειρές ΕΣΣΟ'));
    expect(text('.tv__panel')).toContain('0 από 8');
    expect(chips()).toEqual(['Θ1']);
    await press($$('.tv__cmp-list input')[0]);
    expect(chips()).toHaveLength(1);
    expect(chips()[0]).not.toBe('Θ1');
  });
});

describe('a comparison of periods', () => {
  it('has the days under each name, no «Περίοδος» and its own title', async () => {
    const { sheets } = await show(ROOMS);
    await open('compare');
    await press(kind('Περίοδοι'));
    await press(box('Δεκέμβριος'));
    await press(box('Νοέμβριος'));
    expect(chips()).toEqual(['Νοέμβριος', 'Δεκέμβριος']);
    expect($$('.tv__hsub').map((e) => e.textContent)).toEqual(['01/11–22/11', '01/12–22/12']);
    expect($('.tv__tool[data-tool="period"]')).toBeNull();
    expect(title()).toBe('Σύγκριση περιόδων');
    expect(count()).toBe('2 περίοδοι');
    expect(text('.tv__secs')).not.toContain('01/12');
    await press(byText('.tv__dock button', 'Αποθήκευση σε Excel'));
    expect(sheets[0].list[0].heads).toEqual(['', 'Νοέμβριος 01/11–22/11', 'Δεκέμβριος 01/12–22/12']);
  });

  it('takes other days with «Άλλες μέρες…»', async () => {
    await show(ROOMS);
    await open('compare');
    await press(kind('Περίοδοι'));
    await press(byText('.tv__panel .tv__link', 'Άλλες μέρες'));
    await press(byText('.tv__panel button', 'Πρόσθεσε'));
    expect(chips()).toEqual(['22/12–22/12']);
  });
});

describe('a comparison of soldiers', () => {
  it('takes four, closes the other boxes and says why', async () => {
    await show({ tvw: 'month-duty-people' });
    await open('compare');
    expect(kind('Στρατιώτες')!.getAttribute('aria-pressed')).toBe('true');
    for (let i = 0; i < 4; i++) await press($$('.tv__cmp-list input:not(:checked)')[0]);
    expect(chips()).toHaveLength(4);
    const off = $$('.tv__cmp-list .tv__tick').find((l) => l.querySelector('input')!.disabled)!;
    expect(off.dataset.tip).toBe('Ως 4 στρατιώτες σε μια σύγκριση');
    expect(count()).toBe('4 στρατιώτες');
  });

  it('the search finds a soldier by name, and draws at most 60', async () => {
    await show({ tvw: 'month-duty-people' });
    await open('compare');
    expect($$('.tv__cmp-list input').length).toBeLessThanOrEqual(60);
    const first = $$('.tv__cmp-list .tv__tick span')[0].textContent!.split(' ')[1];
    await type($('.tv__panel .tv__search'), first);
    expect($$('.tv__cmp-list .tv__tick span')[0].textContent).toContain(first);
    await type($('.tv__panel .tv__search'), 'ζζζζ');
    expect($$('.tv__cmp-list input')).toHaveLength(0);
  });
});
