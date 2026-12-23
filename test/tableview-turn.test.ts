// @vitest-environment jsdom
// «Γραμμές ⇄ Στήλες»: the corner button turns every kind of table; the heads, the closing columns, the long tables, the
// menus, the Excel and the saved views of a turned table.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { apply } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import { runTable, type TableDef } from '../src/core/tableview';
import { readViews, viewDef } from '../src/core/tableview/savedView';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { PAGE_COLS } from '../src/renderer/pages/tableview/model/longTable';
import { formGrid, sheetOf, turnedEnds } from '../src/renderer/pages/tableview/model/sheet';
import { colOf } from '../src/renderer/pages/tableview/model/edit';
import { fakeState } from './fixtures';
import { $, $$, byText, open, pick, press, setUp, show, tearDown, TODAY } from './support/tableview-screen';
import { thingDef, thingsWorld } from './support/tableview-things-world';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const state = fakeState(20);
const WHEN = { today: TODAY, now: 600 };
const gridFor = (def: TableDef, s = state) => {
  const a = runTable(s, def, WHEN);
  if (!a.ok) throw new Error(a.error);
  return gridOf(
    def,
    a,
    def.cols.map((id) => colOf(s, def, id)!),
    TODAY,
  );
};
const turn = () => press($('.tv__turn'));
const colHeads = () => $$('.tv__t--turned .tv__heads .tv__h').map((e) => e.textContent);
const lineKeys = () => $$('.tv__t--turned tbody tr[data-key]').map((e) => e.dataset.key);

describe('the corner button', () => {
  it('turns the days into columns and back, and keeps the focus', async () => {
    await show();
    const button = $('.tv__turn')!;
    expect(button.getAttribute('aria-label')).toBe('Γραμμές ⇄ Στήλες');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(byText('.tv__tool', 'Γραμμές ⇄')).toBeUndefined();
    await turn();
    expect($('.tv__turn')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe($('.tv__turn'));
    expect(lineKeys().length).toBeGreaterThan(1);
    // the 31 days of December and the closing columns, in the order of the lines
    const heads = colHeads();
    expect(heads).toHaveLength(31 + 2);
    expect(heads[0]).toContain('Τρί');
    expect(heads[21]).toContain('σήμερα');
    expect($('.tv__heads .tv__tc--today')?.textContent).toContain('22/12');
    expect($$('.tv__heads .tv__tc--we').length).toBeGreaterThan(0);
    expect(heads.slice(31).map((h) => h!.split(' ')[0])).toEqual(['Μέσος', 'Μεγαλύτερο']);
    await turn();
    expect($('.tv__t--turned')).toBeNull();
    expect($('.tv__mark')).toBeNull();
    expect(document.activeElement).toBe($('.tv__turn'));
  });
  it('a table with no rows has no button', async () => {
    const empty = fakeState(20);
    empty.people = [];
    await show({ tvw: 'month-duty-people' }, empty);
    expect($('.tv__turn')).toBeNull();
  });
});

describe('a long turned table', () => {
  it('draws the first columns and then more', async () => {
    const many = fakeState(100);
    await show({ tvw: 'month-duty-people' }, many);
    const all = $$('tbody tr[data-key]').length;
    expect(all).toBeGreaterThan(PAGE_COLS);
    await turn();
    expect($$('.tv__heads .tv__rowbtn')).toHaveLength(PAGE_COLS);
    const more = $('.tv__morecol button')!;
    expect(more.textContent).toContain('(από ' + all + ')');
    await press(more);
    expect($$('.tv__heads .tv__rowbtn')).toHaveLength(Math.min(all, 2 * PAGE_COLS));
  });
});

describe('the menus and the ticks of a turned table', () => {
  it('a head is a row, a line is a column', async () => {
    await show({ tvw: 'month-duty-rooms' });
    await turn();
    await press($('.tv__rh--col .tv__headbtn'));
    expect($$('.tv__menu .tv__mi').map((e) => e.textContent)).toContain('Πιο κάτω');
    await press($('.tv__rh--col .tv__headbtn'));
    await press($('.tv__heads .tv__rowbtn'));
    await press(byText('.tv__mi', 'Διάλεξε γραμμές…'));
    expect($$('.tv__heads .tv__tickbox').length).toBeGreaterThan(1);
    await press($('.tv__heads .tv__tickbox'));
    await press(byText('button', 'Κρύψε'));
    expect($('.tv__unhide')).not.toBeNull();
  });
  it('the groups over soldiers are columns of their own', async () => {
    await show({ tvw: 'month-duty-people' }, fakeState(20));
    await open('rows');
    await pick('Κάτω από γραμμές ομάδας', 'Βαθμός');
    const groups = $$('tbody tr.tv__r--group').length;
    expect(groups).toBeGreaterThan(0);
    await turn();
    expect($$('.tv__heads .tv__tc--group')).toHaveLength(groups);
    expect($('.tv__heads .tv__tc--group .tv__count')).not.toBeNull();
  });
});

describe('the Excel and the form', () => {
  it('writes every row and every closing line as a column, with the weekday', async () => {
    const { sheets } = await show();
    await turn();
    await press(byText('button', 'Αποθήκευση σε Excel'));
    const [sheet] = sheets[0].list;
    expect(sheet.heads).toHaveLength(1 + 31 + 2);
    expect(sheet.heads[1]).toBe('Τρί 01/12');
    expect(sheet.rows.every((r) => r.length === sheet.heads.length)).toBe(true);
  });
  it('a form takes only the total of a turned table', () => {
    const def: TableDef = {
      v: 1,
      row: { by: 'group', key: 'room' },
      cols: ['pd.duty'],
      period: { k: 'month' },
      ends: ['total', 'mean'],
      turned: true,
    };
    const g = gridFor(def);
    const screen = sheetOf('', g, true, '').heads;
    const form = sheetOf('', formGrid(g, true), true, '').heads;
    expect(screen.slice(-2)).toEqual(['Σύνολο', 'Μέσος όρος']);
    expect(form).toEqual(screen.slice(0, -1));
  });
});

describe('the things', () => {
  it('a table of cadre turns', () => {
    const world = thingsWorld();
    const def = thingDef('cadre', ['cadre.rank'], { turned: true });
    const g = gridFor(def, world);
    const sheet = sheetOf('', g, true, '');
    expect(g.rows.length).toBeGreaterThan(0);
    expect(sheet.heads).toHaveLength(1 + g.rows.length + turnedEnds(g).length);
    expect(sheet.rows).toHaveLength(1);
  });
});

describe('saved views', () => {
  it('a turned table of days or soldiers is kept', () => {
    for (const by of ['day', 'person'] as const) {
      const def: TableDef = { v: 1, row: { by }, cols: ['str.present'], period: { k: 'month' }, turned: true };
      const view = { id: 'v1', name: 'Γυρισμένη', def, at: TODAY, share: 'desks' as const };
      const s = apply(emptyState(), { t: 'saveView', view }, { today: TODAY, newId: () => 'u1' }).state;
      expect(viewDef(readViews(s.tableViews)[0])).toEqual(def);
    }
  });
});
