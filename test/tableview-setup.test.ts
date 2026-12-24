// @vitest-environment jsdom
// «Ρύθμιση του πίνακα» as the user uses it, on the real engine: columns, search, filters, rows, sorting, the changed
// mark and the Excel.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runTable } from '../src/core/tableview';
import { defOf } from '../src/renderer/pages/tableview/model/views';
import {
  $,
  $$,
  byText,
  heads,
  key,
  open,
  people,
  pick,
  press,
  setUp,
  show,
  tearDown,
  text,
  tick,
  TODAY,
  type,
} from './support/tableview-screen';
import { sampleView } from './support/sample-views';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const tab = () => $('.tv__tab[aria-selected="true"]')?.textContent;
const changed = () => !!$('.tv__mark');
const tool = (id: string) => text(`.tv__tool[data-tool="${id}"]`);

describe('the panel', () => {
  it('opens on the tab of the button, switches, and closes on a second press', async () => {
    await show();
    await open('cols');
    expect(text('.tv__ptitle')).toBe('Ρύθμιση του πίνακα');
    expect(tab()).toBe('Τι');
    await open('sort');
    expect(text('.tv__ptitle')).toBe('Ταξινόμηση');
    await open('cols');
    await key('ArrowRight', $('.tv__tab[aria-selected="true"]')!);
    expect(tab()).toBe('Πότε');
    await open('period');
    expect($('.tv__panel')).toBeNull();
    expect(changed()).toBe(false);
  });
});

describe('the columns', () => {
  it('a tick puts the column in the table, the mark comes and «Πάρ’ το πίσω» takes it away', async () => {
    await show();
    await open('cols');
    const before = heads();
    const free = $$('.tv__col label.tv__tick').find((l) => !l.querySelector<HTMLInputElement>('input')!.checked)!;
    const label = free.textContent!;
    await press(free.querySelector('input'));
    expect(heads()).toContain(label);
    expect(changed()).toBe(true);
    expect(tool('cols')).toContain('Στήλες ' + (before.length + 1));
    await press(tick(label));
    expect(changed()).toBe(false);
    await press(tick(label));
    await press($('.tv__changed .tv__link'));
    expect(changed()).toBe(false);
    expect(heads()).toEqual(before);
  });
  it('searches without accents, says when nothing matches and keeps the focus on a moved column', async () => {
    await show();
    await open('cols');
    await type($('.tv__search'), 'παροντες');
    expect(text('.tv__panel')).toContain('από');
    expect($$('.tv__cname b').length).toBeGreaterThan(0);
    await type($('.tv__search'), 'ζζζζ');
    expect(text('.tv__panel')).toContain('Καμία στήλη με «ζζζζ»');
    await type($('.tv__search'), '');
    await press(byText('.tv__chip', 'Στον πίνακα'));
    const down = $$('.tv__mv[aria-label^="Πιο δεξιά"]')[0];
    const first = heads()[0];
    await press(down);
    expect(heads()[1]).toBe(first);
    expect(document.activeElement).toBe(down);
    // «Στον πίνακα» lists the columns as the table has them, so the line moved with its column
    expect($$('.tv__cname')[1].textContent).toBe(first);
  });
  it('a family goes in as one', async () => {
    await show();
    await open('cols');
    await type($('.tv__search'), 'υπηρεσία');
    const family = $$('.tv__col--family')[0];
    const before = heads().length;
    await press(family.querySelector('.tv__link'));
    expect(heads().length).toBeGreaterThan(before);
  });
});

describe('the filters', () => {
  it('filters to the soldiers of a room, says how many, and comes back', async () => {
    const { state } = await show({ tvw: 'month-duty-people' });
    const all = people().length;
    await open('filters');
    await press(byText('.tv__panel .tv__link', '+ Όρος'));
    await pick('Στήλη του όρου', 'Θάλαμος');
    expect(people()).toHaveLength(all);
    await press($('.tv__values-btn'));
    await press($$('.tv__values-list input')[0]);
    const room = runTable(
      state,
      { ...defOf(sampleView('month-duty-people'), undefined), who: [[{ f: 'f.room', op: 'is', v: ['1'] }]] },
      { today: TODAY, now: 600 },
    );
    const n = room.ok ? room.shown!.n : -1;
    expect(n).toBeGreaterThan(0);
    expect(people()).toHaveLength(n);
    expect(text('.tv__count-f')).toBe(n + ' από ' + all + ' στρατιώτες');
    expect(tool('filters')).toContain('1 όρος');
    expect(text('.tv__dock-n')).toBe(n + ' από ' + all + ' στρατιώτες');
    // the whole of room 1 passes, so its group line keeps the plain count
    expect(text('tbody .tv__r--group')).toContain(n + ' στρατιώτες');
    await press($('.tv__x'));
    expect(people()).toHaveLength(all);
    expect(changed()).toBe(false);
  });
  it('with nobody left shows the chips and «Βγάλε όλα τα φίλτρα»', async () => {
    await show({ tvw: 'month-duty-people' });
    const all = people().length;
    await open('filters');
    await press(byText('.tv__panel .tv__link', '+ Όρος'));
    await pick('Στήλη του όρου', 'Υπηρεσίες');
    await type($('.tv__value'), '9999');
    expect(text('.tv__empty h2')).toBe('Κανένας στρατιώτης με αυτά τα φίλτρα');
    expect($$('.tv__empty .tv__chip')).toHaveLength(1);
    await press(byText('.tv__empty button', 'Βγάλε όλα τα φίλτρα'));
    expect(people()).toHaveLength(all);
    expect(changed()).toBe(false);
  });
});

describe('the rows', () => {
  it('turns the days into soldiers and back with the columns of the view', async () => {
    await show();
    const before = heads();
    await open('rows');
    await press(byText('.tv__pick', 'Στρατιώτες'));
    expect(text('.tv__heads .tv__rh')).toBe('Στρατιώτης');
    expect(tool('rows')).toContain('Στρατιώτες');
    await pick('Κάτω από γραμμές ομάδας', 'Βαθμός');
    expect(tool('rows')).toContain('Στρατιώτες ανά βαθμό');
    await press(byText('.tv__pick', 'Μέρες'));
    expect(heads()).toEqual(before);
    expect(changed()).toBe(false);
    expect(text('.tv__pbody')).toContain('Οι αριθμοί μιας μέρας δεν αθροίζονται');
  });
  it('a table of groups turns to columns and back', async () => {
    await show({ tvw: 'month-duty-rooms' });
    await press($('.tv__turn'));
    expect($('.tv__t--turned')).not.toBeNull();
    expect(changed()).toBe(true);
    await press($('.tv__turn'));
    expect(changed()).toBe(false);
  });
});

describe('the order', () => {
  it('sorts by a column in words that fit it', async () => {
    await show({ tvw: 'month-duty-people' });
    await open('sort');
    await pick('Πρώτα κατά', 'Υπηρεσίες');
    expect(tool('sort')).toContain('Υπηρεσίες ↓');
    await pick('Πρώτα κατά: φορά', 'Από το μικρότερο');
    expect(tool('sort')).toContain('Υπηρεσίες ↑');
    expect(changed()).toBe(true);
    await pick('Πρώτα κατά', 'Στρατιώτης');
    expect(changed()).toBe(false);
  });
});

describe('the period', () => {
  it('a new period is a change and the day of the numbers stays in the period', async () => {
    await show({ tvw: 'month-duty-rooms' });
    await open('period');
    expect($('[aria-label="Οι αριθμοί μιας μέρας δείχνουν"]')).not.toBeNull();
    await press(byText('.tv__panel button', 'Προηγούμενος μήνας'));
    expect(changed()).toBe(true);
    expect(tool('period')).toContain('Νοέμβριος');
    await press($('.tv__changed .tv__link'));
    expect(tool('period')).toContain('Δεκέμβριος');
  });
});

describe('the Excel', () => {
  it('writes the table as it shows after changes', async () => {
    const { sheets } = await show({ tvw: 'month-duty-people' });
    await open('sort');
    await pick('Πρώτα κατά', 'Υπηρεσίες');
    await press(byText('.tv__dock button', 'Excel'));
    const sheet = sheets[0].list[0];
    expect(sheet.heads.slice(1)).toEqual(heads());
    // the group lines have their count in brackets; the soldier lines are the names on the screen, in their order
    const names = sheet.rows.map((r) => String(r[0])).filter((n) => !n.includes('('));
    expect(names.slice(0, people().length)).toEqual(people());
  });
});

describe('the title after a change of what a row is', () => {
  const title = () => text('.tv__view');

  it('names the new rows, on the page, in the Excel and in «Αποθήκευση ως…»; «Πάρ’ το πίσω» brings it back', async () => {
    const { sheets } = await show({ tvw: 'month-duty-rooms' });
    const old = title();
    await open('rows');
    await press(byText('.tv__pick', 'Υπηρεσίες'));
    expect(title()).toBe('Υπηρεσίες · Δεκέμβριος 2026');
    expect(changed()).toBe(true);
    await press(byText('.tv__dock button', 'Excel'));
    expect(sheets[0].title).toBe('Υπηρεσίες · Δεκέμβριος 2026');
    await press(byText('.tv__changed button', 'Αποθήκευση ως…'));
    expect($<HTMLInputElement>('#tv-name')!.value).toBe('Υπηρεσίες · Δεκέμβριος 2026');
    await press(byText('.ui-dialog button', 'Άκυρο'));
    await press($('.tv__changed .tv__link'));
    expect(title()).toBe(old);
  });
  it('another group is another title; another column is not', async () => {
    await show({ tvw: 'month-duty-rooms' });
    await open('rows');
    await press(byText('.tv__pick', 'Βαθμοί'));
    expect(title()).toBe('Βαθμοί · Δεκέμβριος 2026');
    await press($('.tv__changed .tv__link'));
    await open('cols');
    await press(
      $$('.tv__col label.tv__tick')
        .find((l) => !l.querySelector<HTMLInputElement>('input')!.checked)!
        .querySelector('input'),
    );
    expect(changed()).toBe(true);
    expect(title()).toBe('Υπηρεσίες του μήνα ανά θάλαμο');
  });
});

describe('the bar', () => {
  const names = () => $$('.tv__tools > *').map((e) => e.textContent!.replace(/\s+/g, ' ').trim());
  it('has «Πίνακας | Γράφημα» first, then rows, columns, who counts, when and «Περισσότερα»', async () => {
    await show({ tvw: 'month-duty-rooms' });
    const all = names();
    expect(all[0]).toMatch(/^ΠίνακαςΓράφημα/);
    expect(all[1]).toMatch(/^Γραμμές/);
    expect(all[2]).toMatch(/^Στήλες \d+$/);
    expect(all[3]).toBe('Μετράνε Στρατιώτες');
    expect(all[4]).toMatch(/^Πότε/);
    expect(all[5]).toContain('Περισσότερα');
    expect(all).toHaveLength(6);
    await press($('.tv__turn'));
    expect(names()[1]).toMatch(/^Στήλες /);
    expect(names()[2]).toMatch(/^Γραμμές \d+$/);
  });
  it('the chart is chosen in «Εμφάνιση» and shows in place of the table', async () => {
    await show({ tvw: 'month-duty-rooms' });
    await open('view');
    expect(tab()).toBe('Εμφάνιση');
    await press(byText('.tv__panel .tv__pick', 'Γράφημα'));
    await vi.waitFor(() => expect($('.tv__chart')).toBeTruthy());
    expect($('.tv__t')).toBeNull();
    await press(byText('.tv__panel .tv__pick', 'Πίνακας'));
    expect($('.tv__t')).toBeTruthy();
  });
});
