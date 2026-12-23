// @vitest-environment jsdom
// «Δικός μου υπολογισμός» as the user does it: make, look at, change, copy and delete a column of their own.
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { OwnCol } from '../src/core/tableview';
import { READY_VIEWS } from '../src/core/tableview/ready';
import {
  $,
  $$,
  byText,
  heads,
  key,
  open,
  pick,
  press,
  setUp,
  show,
  tearDown,
  text,
  tick,
  type,
} from './support/tableview-screen';
import { thingsWorld } from './support/tableview-things-world';
import { fakeState } from './fixtures';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const PEOPLE = 'month-duty-people';
/** The table is asked after a short pause. */
const pause = () => act(async () => new Promise((r) => setTimeout(r, 450)));
const addBtn = () => byText('.tv__panel--setup .ui-btn', 'Δικός μου υπολογισμός');
const button = (t: string) => $$('button').find((b) => b.textContent === t);
const keys_ = () => press(button('Πιο σύνθετος τύπος…'));
const sign = (n: number, s: string) => pick('Πράξη ' + n, s);
const save = () => press(button("Βάλ' το στον πίνακα"));
const nameIt = (name: string) => type($('.tv__own-name'), name);
const headMenu = (name: string) => press($$('.tv__headbtn').find((b) => b.textContent === name));
const item = (label: string) => press($$('.tv__mi').find((b) => b.textContent === label));
const trial = () => $$('.tv__own-trial tr').map((r) => r.textContent);
const chips = () => $$('.tv__fline .tv__tok').map((c) => c.textContent);
const col = (name: string) => $$('.tv__t thead th').findIndex((th) => th.textContent?.includes(name));

async function start(view = PEOPLE, state = fakeState(20)) {
  const r = await show({ tvw: view }, state);
  await open('cols');
  await press(addBtn());
  return r;
}

const two = async (a = 'Υπηρεσίες', b = 'ΣΚ και αργίες') => {
  await pick('Στήλη 1', a);
  await pick('Στήλη 2', b);
  await pause();
};

describe('a new column', () => {
  it("shows in the table while it is made, and stays after «Βάλ' το στον πίνακα»", async () => {
    await start();
    expect(button("Βάλ' το στον πίνακα")).toHaveProperty('disabled', true);
    await two();
    expect(heads()).toContain('Νέα στήλη');
    expect(trial().length).toBeGreaterThan(1);
    await save();
    expect(text('.tv__own-bad')).toBe('Γράψε όνομα');
    await nameIt('Υπηρεσίες');
    expect(text('.tv__own-bad')).toBe('Υπάρχει ήδη στήλη με αυτό το όνομα');
    await nameIt('Σύνολο όλα');
    await save();
    expect(heads()).toContain('Σύνολο όλα');
    expect($('.tv__panel--own')).toBeNull();
    expect(byText('.tv__panel--setup .tv__csec-btn', 'Δικοί μου υπολογισμοί')).toBeTruthy();
    expect(tick('Σύνολο όλα')).toHaveProperty('checked', true);
    expect($('.tv__changed')).toBeTruthy();
    expect($('.tv__c--own')).toBeTruthy();
  });

  it('goes with «Άκυρο», also after a change, and asks nothing', async () => {
    await start();
    const before = heads();
    await two();
    await press(button('Άκυρο'));
    expect(heads()).toEqual(before);
    expect($('.tv__changed')).toBeNull();
    expect($('.ui-dialog')).toBeNull();
  });

  it('takes each sign, a third line and a plain number', async () => {
    await start();
    await two();
    expect(heads()).toContain('Νέα στήλη');
    for (const s of ['−', '×', '÷']) {
      await sign(2, s);
      await pause();
      expect(heads()).toContain('Νέα στήλη');
    }
    await press(button('Ποσοστό'));
    await pause();
    expect(text('.tv__own-trial')).toMatch(/%|—/);
    expect($('.tv__paper-n--result')?.textContent).toMatch(/%|—/);
    await press(button('+ Πρόσθεσε'));
    await pause();
    expect(heads()).not.toContain('Νέα στήλη'); // the third line is not chosen yet
    expect(trial()).toEqual([]);
    await press($('[aria-label="Βγάλε τη γραμμή 3"]'));
    await pause();
    expect(heads()).toContain('Νέα στήλη');
    await pick('Στήλη 2', 'Αριθμός…');
    await type($('[aria-label="Αριθμός 2"]'), '2');
    await pause();
    expect(heads()).toContain('Νέα στήλη');
    expect(trial().length).toBeGreaterThan(1);
  });

  it('computes Δύναμη − Ένοπλοι = Άοπλοι from data that are not in the table', async () => {
    await show({ tvw: 'today-rooms' });
    await open('cols');
    await press(addBtn());
    await pick('Στήλη 1', 'Δύναμη');
    await sign(2, '−');
    await pick('Στήλη 2', 'Ένοπλοι (Σ.Ι.)');
    await type($('.tv__own-name'), 'Χωρίς όπλο εδώ');
    await pause();
    expect(heads()).not.toContain('Ένοπλοι (Σ.Ι.)');
    const first = $$('tbody tr[data-key] .tv__rh')[0].textContent;
    expect(text('.tv__paper-row')).toBe(first);
    await press(button("Βάλ' το στον πίνακα"));
    await press(tick('Άοπλοι (Σ.Ι.)'));
    await pause();
    const at = (name: string) => heads().findIndex((h) => h?.startsWith(name));
    const [own, ready] = [at('Χωρίς όπλο εδώ'), at('Άοπλοι (Σ.Ι.)')];
    expect(Math.min(own, ready)).toBeGreaterThanOrEqual(0);
    const rows = $$('tbody tr[data-key]').map((r) => [...r.querySelectorAll('.tv__c')].map((c) => c.textContent));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((r) => r[own])).toEqual(rows.map((r) => r[ready]));
  });

  it('says «διαίρεση με 0» in the trial', async () => {
    const state = fakeState(20);
    await start(PEOPLE, { ...state, guards: {}, dutyLog: {} });
    await two('Υπηρεσίες', 'ΣΚ και αργίες');
    await sign(2, '÷');
    await pause();
    expect(trial()[0]).toContain('διαίρεση με 0');
    expect(trial()[0]).toContain('—');
  });
});

describe('«Πιο σύνθετος τύπος…»', () => {
  const press_ = async (label: string) => press($$('.tv__keys .tv__key').find((b) => b.textContent === label));
  const column = async (name: string) => {
    await press_('+ Στήλη…');
    await press($$('.tv__picker-col').find((b) => b.textContent === name));
  };

  it('is written by presses and by keys, and says where it is wrong', async () => {
    await start();
    await keys_();
    expect(chips()).toEqual([]);
    expect($('.tv__own-bad')).toBeNull();
    await column('Υπηρεσίες');
    await press_('+');
    expect(text('.tv__own-bad')).toContain('Λείπει αριθμός ή στήλη μετά το «+»');
    expect(button("Βάλ' το στον πίνακα")).toHaveProperty('disabled', true);
    const line = $('.tv__fline')!;
    await key('2', line);
    await key(',', line);
    await key('5', line);
    expect(chips()).toEqual(['Υπηρεσίες', '+', '2,5']);
    await key('Backspace', line);
    await key('ArrowLeft', line);
    await key('ArrowLeft', line);
    await key('ArrowLeft', line);
    await key('(', line);
    await key('End', line);
    await key(')', line);
    await key('*', line);
    await key('2', line);
    expect(chips()).toEqual(['(', 'Υπηρεσίες', '+', '2', ')', '×', '2']);
    await pause();
    expect(heads()).toContain('Νέα στήλη');
    await press_('⌫');
    expect(chips()).toHaveLength(6);
    await press($$('.tv__fline .tv__tok')[0]);
    await key('Delete', $('.tv__fline')!);
    expect(chips()[1]).toBe('+');
  });

  it('takes a number from its box, a rank direction and an «Αν»', async () => {
    await start();
    await keys_();
    await press_('Θέση στη σειρά');
    await column('Υπηρεσίες');
    await press($$('.tv__fline .tv__tok')[0]);
    await pick('Ποιος πρώτος', 'το μικρότερο πρώτο');
    expect(chips()[0]).toBe('Θέση στη σειρά από το μικρότερο');
    await pause();
    expect(heads()).toContain('Νέα στήλη');
    await press($$('.tv__fline .tv__tok')[1]);
    await press_('⌫');
    await press_('⌫');
    await press_('Αν … τότε');
    const parts = () => $$('.tv__ifbox .tv__formula');
    const put = async (part: number, label: string) => {
      // only the part the user is in has keys
      await press(parts()[part].querySelector('.tv__fline'));
      await press([...parts()[part].querySelectorAll('.tv__key')].find((b) => b.textContent === label) as Element);
    };
    const num = async (part: number, value: string) => {
      await put(part, 'Αριθμός');
      await type($('.tv__numbox'), value);
      await key('Enter', $('.tv__numbox')!);
    };
    await put(0, '+ Στήλη…');
    await press($$('.tv__picker-col').find((b) => b.textContent === 'Υπηρεσίες'));
    await num(1, '1');
    await num(2, '10');
    await num(3, '0');
    expect($('.tv__own-bad')).toBeNull();
    await pause();
    expect(heads()).toContain('Νέα στήλη');
    expect(trial()[0]).toContain('Αν');
  });
});

describe('a saved formula with «Αν»', () => {
  const col: OwnCol = {
    id: 'own:ifif11',
    name: 'Με Αν',
    kind: 'free',
    f: {
      t: 'if',
      op: 'ge',
      a: { t: 'col', id: 'pd.duty' },
      b: { t: 'num', v: 1 },
      yes: { t: 'num', v: 10 },
      no: { t: 'num', v: 0 },
    },
    show: 'num',
    dec: 0,
    end: 'same',
  };

  it('opens in the line of keys with its parts, not as lines', async () => {
    const def = READY_VIEWS.find((v) => v.id === PEOPLE)!.def;
    const view = {
      id: 'v9',
      name: 'Παλιά',
      at: '',
      share: 'mine' as const,
      def: { ...def, cols: [...def.cols, col.id], own: [col] },
    };
    await show({ tvw: 'v9' }, { ...fakeState(20), tableViews: [view] });
    await headMenu('Με Αν');
    await item('Άλλαξε τη στήλη…');
    expect($('.tv__paper')).toBeNull();
    expect(chips()[0]).toContain('Αν');
  });
});

describe('«Αν … τότε» has one key pad', () => {
  const keyOf = (label: string) => press($$('.tv__keys .tv__key').find((b) => b.textContent === label));
  const lines = () => $$('.tv__ifbox .tv__fline');
  const mainLine = () => $('.tv__formula .tv__fline')!;
  /** The part whose line has the keys; -1 = the main line has them. There is never a second pad. */
  const padAt = () => {
    expect($$('.tv__keys')).toHaveLength(1);
    return $$('.tv__ifpart').findIndex((p) => p.querySelector('.tv__keys'));
  };
  const added = async () => {
    await start();
    await keys_();
    await keyOf('Αν … τότε');
  };

  it('opens on the first part, and a press or the focus of a line moves the keys there', async () => {
    await added();
    expect(lines()).toHaveLength(4);
    expect(padAt()).toBe(0);
    expect(document.activeElement).toBe(lines()[0]);
    await press(lines()[2]);
    expect(padAt()).toBe(2);
    await act(async () => lines()[3].focus());
    expect(padAt()).toBe(3);
    await keyOf('+ Στήλη…');
    expect($$('.tv__picker')).toHaveLength(1);
    await press(lines()[1]);
    expect($('.tv__picker')).toBeNull();
    await press(lines()[3]);
    expect($('.tv__picker')).toBeNull(); // a part that was left opens closed
  });

  it('goes on after the «Αν» with one press on the main line', async () => {
    await added();
    await press(mainLine());
    expect($('.tv__ifbox')).toBeNull();
    expect(padAt()).toBe(-1);
    await keyOf('+');
    await key('1', mainLine());
    expect(chips().slice(1)).toEqual(['+', '1']);
    await keyOf('⌫');
    await keyOf('⌫');
    expect(padAt()).toBe(-1); // taking parts out does not open the box again
    await press($$('.tv__fline .tv__tok')[0]);
    expect(padAt()).toBe(0);
  });

  it('opens again when an arrow key puts the caret after the «Αν»', async () => {
    await added();
    await press(mainLine());
    await key('ArrowLeft', mainLine());
    expect($('.tv__ifbox')).toBeNull();
    await key('ArrowRight', mainLine());
    expect(padAt()).toBe(0);
  });
});

describe('the sentences under the title', () => {
  it('say the same number twice without a warning of React', async () => {
    const def = READY_VIEWS.find((v) => v.id === PEOPLE)!.def;
    const all = { ...def, who: [[{ f: 'pd.duty', op: 'min' as const, v: 0 }]] };
    const view = { id: 'v3', name: 'Όλοι', at: '', share: 'mine' as const, def: all };
    vi.mocked(console.error).mockClear();
    await show({ tvw: 'v3' }, { ...fakeState(20), tableViews: [view] });
    expect(text('.tv__say')).toBe('20 από 20 στρατιώτες περνούν τα φίλτρα');
    expect(vi.mocked(console.error).mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
  });
});

describe('a saved own column', () => {
  const made = async () => {
    const r = await start();
    await two();
    await nameIt('Δική');
    await save();
    return r;
  };

  it("is changed from the head menu, and «Πάρ' το πίσω» takes the change back", async () => {
    await made();
    await headMenu('Δική');
    await item('Άλλαξε τη στήλη…');
    await nameIt('Άλλο όνομα');
    await save();
    expect(heads()).toContain('Άλλο όνομα');
    await press(byText('.tv__changed .tv__link', 'Πάρ'));
    expect(heads()).not.toContain('Άλλο όνομα');
    expect(heads()).not.toContain('Δική');
  });

  it('says its meaning and opens the window from there', async () => {
    await made();
    await headMenu('Δική');
    await item('Τι σημαίνει');
    expect(text('.tv__means-big')).toContain('Υπηρεσίες + ΣΚ και αργίες');
    expect($$('.tv__phead3').map((h) => h.textContent)).toEqual(['Υπηρεσίες', 'ΣΚ και αργίες']);
    await press(button('Άλλαξε τη στήλη…'));
    expect($('.tv__panel--own')).toBeTruthy();
  });

  it('is deleted without a question', async () => {
    await made();
    await headMenu('Δική');
    await item('Διαγραφή της στήλης');
    expect(heads()).not.toContain('Δική');
    expect($('.ui-dialog')).toBeNull();
  });

  it('goes to the Excel sheet with its number format', async () => {
    const { sheets } = await made();
    await press(button('Αποθήκευση σε Excel'));
    const sheet = sheets[0].list[0];
    expect(sheet.heads.at(-1)).toBe('Δική');
    expect(sheet.formats?.[0].at(-1)).toBe('0');
    expect(sheet.totalFormats?.at(-1)).toBe('0');
  });

  it('starts from a heading of numbers', async () => {
    await show({ tvw: PEOPLE });
    await headMenu('Υπηρεσίες');
    await item('Νέα στήλη από αυτή…');
    expect(text('[aria-label="Στήλη 1"]')).toContain('Υπηρεσίες');
  });
});

describe('own columns of other views and other tables', () => {
  const other: OwnCol = {
    id: 'own:zzzzzz',
    name: 'Από αλλού',
    kind: 'sum',
    f: { t: 'op', op: 'plus', a: { t: 'col', id: 'pd.duty' }, b: { t: 'col', id: 'pd.hol' } },
    show: 'num',
    dec: 0,
    end: 'same',
  };
  const def = READY_VIEWS.find((v) => v.id === PEOPLE)!.def;
  const withView = (own: OwnCol) => ({
    ...fakeState(20),
    tableViews: [{ id: 'v1', name: 'Η δική μου', at: '', share: 'mine' as const, def: { ...def, own: [own] } }],
  });

  it('are offered in the list, and a tick copies one', async () => {
    await show({ tvw: PEOPLE }, withView(other));
    await open('cols');
    await press(tick('Από αλλού'));
    expect(heads()).toContain('Από αλλού');
    expect(byText('.tv__panel--setup button', 'Άλλαξε')).toBeTruthy();
  });

  it('the view opens without a column that needs a gone column, and says so', async () => {
    const gone = {
      ...other,
      f: { t: 'op' as const, op: 'plus' as const, a: { t: 'col' as const, id: 'pd.svc:b:gone' }, b: other.f },
    };
    const state = withView(gone);
    state.tableViews[0].def = { ...def, cols: [...def.cols, gone.id], own: [gone] };
    await show({ tvw: 'v1' }, state);
    expect(heads()).not.toContain('Από αλλού');
    expect(text()).toContain('Η στήλη «Από αλλού» δεν βγαίνει');
  });

  it('turns with a turned table', async () => {
    const gaps = READY_VIEWS.find((v) => v.id === 'gaps')!.def;
    const [x, y] = gaps.cols;
    const sum = {
      ...other,
      f: { t: 'op' as const, op: 'plus' as const, a: { t: 'col' as const, id: x }, b: { t: 'col' as const, id: y } },
    };
    const state = {
      ...fakeState(20),
      tableViews: [
        {
          id: 'v2',
          name: 'Κενά',
          at: '',
          share: 'mine' as const,
          def: { ...gaps, cols: [...gaps.cols, sum.id], own: [sum] },
        },
      ],
    };
    const { sheets } = await show({ tvw: 'v2' }, state);
    expect($$('.tv__h--own').length).toBeGreaterThan(0);
    await press(button('Αποθήκευση σε Excel'));
    // turned: the own column is the last row
    expect(sheets[0].list[0].formats?.at(-1)?.[1]).toBe('0');
  });

  it('works on a table of other things', async () => {
    await show({ tvw: PEOPLE }, thingsWorld());
    await open('rows');
    await press(byText('.tv__pick', 'Στελέχη'));
    await open('cols');
    await press(addBtn());
    await keys_();
    await press($$('.tv__keys .tv__key').find((b) => b.textContent === '+ Στήλη…'));
    const first = $$('.tv__picker-col')[0];
    const name = first.textContent!;
    await press(first);
    await press($$('.tv__keys .tv__key').find((b) => b.textContent === '% του συνόλου'));
    expect(chips()).toEqual([name, '% του συνόλου']);
    await press($$('.tv__keys .tv__key').find((b) => b.textContent === '⌫'));
    await pause();
    expect(heads()).toContain('Νέα στήλη');
    expect(col('Νέα στήλη')).toBeGreaterThan(0);
  });
});
