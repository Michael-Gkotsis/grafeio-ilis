// @vitest-environment jsdom
// «Αναλύσεις» as the user uses it with «Δικά μου πεδία»: the buttons of the lines, the sums and the Excel.
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { OwnField } from '../src/core/model/ownField';
import { StoreCtx } from '../src/renderer/shared/model';
import type { Hand } from '../src/renderer/pages/tableview/model/hand';
import { RowsTab } from '../src/renderer/pages/tableview/ui/setup/RowsTab';
import { fakeState } from './fixtures';
import { $, $$, byText, heads, open, press, setUp, show, tearDown, text, tick } from './support/tableview-screen';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const withFields = () => {
  const s = fakeState(20);
  const vals = (f: (i: number) => string) => Object.fromEntries(s.people.map((p, i) => ['p:' + p.id, f(i)]));
  const fields: OwnField[] = [
    {
      id: 'l',
      desk: 'main',
      name: 'Δίπλωμα',
      kind: 'list',
      who: 'p',
      items: ['Αυτοκίνητο', 'Φορτηγό'],
      vals: vals((i) => (i % 2 ? 'Φορτηγό' : 'Αυτοκίνητο')),
    },
    { id: 'n', desk: 'main', name: 'Νούμερο', kind: 'text', as: 'num', who: 'p', vals: vals(() => '42') },
  ];
  return { ...s, ownFields: fields };
};
const names = () => $$('tbody tr[data-key] .tv__rh').map((e) => e.textContent);
const own = () => byText('.tv__csec-btn', 'Δικά μου πεδία');

describe('the screen', () => {
  it('offers the fields for the lines and a number field its sum and mean, also in the Excel', async () => {
    const { sheets } = await show(undefined, withFields());
    await open('rows');
    expect(text('.tv__panel')).toContain('Δικά μου πεδία');
    await press(byText('.tv__pick', 'Δίπλωμα'));
    expect(heads()[0]).toBeTruthy();
    expect(text('.tv__t thead')).toContain('Δίπλωμα');
    expect(names().join('|')).toMatch(/Αυτοκίνητο.*Φορτηγό/);
    await open('cols');
    if (own()?.getAttribute('aria-expanded') !== 'true') await press(own());
    await press(byText('.tv__fam', 'Άθροισμα και μέσος όρος'));
    await press(tick('Άθροισμα: Νούμερο'));
    await press(tick('Μέσος όρος: Νούμερο'));
    expect(heads()).toEqual(expect.arrayContaining(['Άθροισμα: Νούμερο', 'Μέσος όρος: Νούμερο']));
    await press(byText('.tv__dock button', 'Excel'));
    const cells = JSON.stringify(sheets);
    expect(cells).toContain('"Δίπλωμα",');
    expect(cells).toContain('"Άθροισμα: Νούμερο","Μέσος όρος: Νούμερο"');
  }, 60_000);

  it('offers over all offices only the fields that two offices share, as groups and above the soldiers', () => {
    const s = withFields();
    const list = s.ownFields[0];
    s.ownFields = [
      { ...list, common: true },
      { ...list, id: 'x', name: 'Μόνο εδώ' },
    ];
    const draw = (row: Hand['def']['row'], allOffices: boolean) => {
      const hand = { def: { v: 1, row, cols: [], period: { k: 'today' } }, allOffices } as unknown as Hand;
      const store = { state: s, today: '2026-12-10' } as never;
      return renderToStaticMarkup(h(StoreCtx.Provider, { value: store }, h(RowsTab, { hand } as never)));
    };
    for (const row of [{ by: 'office' }, { by: 'person' }] as const) {
      expect(draw(row, true)).toContain('Δίπλωμα');
      expect(draw(row, true)).not.toContain('Μόνο εδώ');
      expect(draw(row, false)).toContain('Μόνο εδώ');
    }
  });

  it('shows nothing about own fields when the office has none', async () => {
    await show();
    await open('rows');
    expect(text('.tv__panel')).not.toContain('Δικά μου πεδία');
    await open('cols');
    expect(own()).toBeUndefined();
    expect($('.tv__panel')).toBeTruthy();
  }, 60_000);
});
