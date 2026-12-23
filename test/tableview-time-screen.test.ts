// @vitest-environment jsdom
// The choice of time on the page «Αναλύσεις»: weeks and months as rows, steps as columns, the closed choices and
// the list behind a number of a step.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fitSteps, splitOffer } from '../src/renderer/pages/tableview/model/timeSplit';
import { stepOfId } from '../src/renderer/pages/tableview/model/splitGrid';
import { readyViews } from '../src/core/tableview';
import { fakeState } from './fixtures';
import { world } from './support/tableview-world';
import {
  $,
  $$,
  byText,
  heads,
  open,
  pick,
  press,
  setUp,
  show,
  tearDown,
  text,
  TODAY,
} from './support/tableview-screen';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const seg = (label: string) =>
  $$('.ui-seg[aria-label="Χώρισε τον χρόνο"] button').find((b) => b.textContent === label)!;
const rowNames = () => $$('tbody tr[data-key] .tv__rh').map((e) => e.textContent);
const months = () => $$('.tv__heads .tv__h--step');
const periodButton = () => text('.tv__tool[data-tool="period"]');
const chip = (label: string) => press(byText('.tv__chip', label));

describe('a table of days', () => {
  it('takes weeks and months as its rows, from the tab «Περίοδος»', async () => {
    await show({ tvw: 'month-days' });
    await open('period');
    expect(byText('.tv__chip', 'Αυτός ο χρόνος')).toBeTruthy();
    expect(seg('Όχι')).toBeUndefined();
    await press(seg('Ανά εβδομάδα'));
    expect($('.tv__heads th')?.textContent).toContain('Εβδομάδα');
    // the week of 30/11 is cut at the first of the month, so it starts there and says its days
    expect(rowNames()[0]).toContain('01/12–06/12');
    await press(seg('Ανά μήνα'));
    expect($('.tv__heads th')?.textContent).toContain('Μήνας');
    expect(rowNames()).toHaveLength(1);
    expect(rowNames()[0]).toContain('Δεκέμβριος');
    await press(seg('Ανά μέρα'));
    expect($('.tv__heads th')?.textContent).toContain('Μέρα');
  });

  it('has «Μέρα», «Εβδομάδα», «Μήνας» in the tab «Γραμμές» and keeps the columns', async () => {
    await show({ tvw: 'month-days' });
    const before = heads().length;
    await open('rows');
    for (const label of ['Μέρα', 'Εβδομάδα', 'Μήνας']) expect(byText('.tv__chip, button', label)).toBeTruthy();
    await press($$('button').find((b) => b.textContent === 'Εβδομάδα'));
    expect(heads()).toHaveLength(before);
    expect($('.tv__heads th')?.textContent).toContain('Εβδομάδα');
  });
});

describe('a table of soldiers', () => {
  it('splits one column into steps after its total, and the bar says so', async () => {
    await show({ tvw: 'month-duty-people' });
    const before = heads().length;
    await open('period');
    await chip('3 μήνες');
    await press(seg('Ανά μήνα'));
    expect(periodButton()).toContain('ανά μήνα');
    expect(months().length).toBeGreaterThanOrEqual(3);
    expect(heads()).toHaveLength(before + months().length);
    expect(text('.tv__heads')).toMatch(/Σύνολο|Μέσος όρος/);
    expect(months().some((h) => h.textContent === 'Δεκέμβριος')).toBe(true);
    // pinned total and the section heading that names the column
    expect($('.tv__t--split')).toBeTruthy();
    await press(seg('Όχι'));
    expect(months()).toHaveLength(0);
    expect(heads()).toHaveLength(before);
  });

  it('closes days when the period is longer than the steps allowed, with the reason', async () => {
    await show({ tvw: 'month-duty-people' });
    await open('period');
    await chip('Αυτός ο χρόνος');
    expect(seg('Ανά μέρα').hasAttribute('disabled')).toBe(true);
    expect(text('.tv__panel, .tv__setup, body')).toContain('Ως 62 μέρες');
    await press(seg('Ανά μήνα'));
    expect(months().length).toBe(12);
  });

  it('opens «Ποιοι είναι» for one step, with the days of that step', async () => {
    await show({ tvw: 'month-duty-rooms' }, world());
    await open('period');
    await press(seg('Ανά εβδομάδα'));
    await press($('.tv__tool[data-tool="period"]'));
    const at = $$('.tv__heads th').findIndex((h) => h.classList.contains('tv__h--step'));
    expect(at).toBeGreaterThan(0);
    const cell = $$('tbody tr[data-key]')
      .flatMap((r) => [...r.children].slice(at, at + 2))
      .map((td) => td.querySelector('button'))
      .find(Boolean);
    expect(cell).toBeTruthy();
    await press(cell);
    expect(text('.tv__side, .tv__panel, body')).toContain('Άνοιξε ως πίνακα');
    // the title of the list names the step
    expect(text()).toMatch(/Θ1 · Υπηρεσίες · 01\/12 \(01\/12–06\/12\)/);
  });

  it('shows «Ποια στήλη» when more than one column can be split', async () => {
    await show({ tvw: 'month-duty-people' });
    await open('period');
    await press(seg('Ανά εβδομάδα'));
    const select = $('[aria-label="Ποια στήλη"]');
    if (!select) return;
    await press(select);
    const other = $$('.ui-dd__pop [role="option"]').find((o) => o.getAttribute('aria-selected') !== 'true')!;
    await press(select);
    await pick('Ποια στήλη', other.textContent!);
    expect(text('.tv__heads')).toBeTruthy();
    expect(months().length).toBeGreaterThan(3);
  });

  it('turns: the steps become lines', async () => {
    await show({ tvw: 'month-duty-people' });
    await open('period');
    await press(seg('Ανά μήνα'));
    await press($('.tv__turn'));
    expect(
      $$('tbody .tv__stepname')
        .map((e) => e.textContent)
        .join(),
    ).toContain('Δεκέμβριος');
  });
});

describe('the choices of the tab, without the screen', () => {
  const state = fakeState(20);
  const view = readyViews(false).find((v) => v.id === 'month-duty-people')!;

  it('offers the columns that count over the period, and closes what cannot be', () => {
    const offer = splitOffer(state, view.def, false, TODAY);
    expect(offer.choices.length).toBeGreaterThan(0);
    expect(offer.closed).toBe('');
    const cmp = splitOffer(state, { ...view.def, cmp: { by: 'room', keys: ['1', '2'] } } as never, false, TODAY);
    expect(cmp.closed).toContain('σύγκριση');
  });

  it('takes a larger step for a period too long for the step', () => {
    const def = {
      ...view.def,
      period: { k: 'year' as const },
      split: { step: 'day' as const, col: view.def.cols.find((c) => c.startsWith('pd.')) ?? view.def.cols[0] },
    };
    expect(fitSteps(state, def, TODAY).split?.step).toBe('week');
  });

  it('reads the id of a step column', () => {
    expect(stepOfId('pd.duty@2026-12-01')).toEqual({ col: 'pd.duty', key: '2026-12-01' });
    expect(stepOfId('pd.duty')).toBeNull();
  });
});
