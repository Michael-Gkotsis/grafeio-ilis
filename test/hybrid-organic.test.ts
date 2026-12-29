// @vitest-environment jsdom
// Michael 29/12: a man of the unit with the SAME ΕΣΣΟ as the hosted series can be marked organic from the start (`GuestEsso.own`).
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { guestBlock, guestIds, guestOf, readGuests } from '../src/core/esso/guests';
import { splitCounts, splitOf } from '../src/core/esso/guestSplit';
import { ownCmd, ownLine } from '../src/renderer/pages/settings/model/centreView';
import { seriesMen } from '../src/renderer/pages/settings/model/essoEnd';
import { CentreCard } from '../src/renderer/pages/settings/ui/sections/CentreCard';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

const TODAY = '2026-12-29';
const G = { s: 'Δ' as const, y: 2026, from: '2026-12-17' };
// men 11–15 have the hosted series; 11 and 12 belong to the unit
function mk(over: object = {}): AppState {
  const s0 = fakeState(15);
  return {
    ...s0,
    people: s0.people.map((p) => ({ ...p, active: true, essos: p.id > 10 ? '2026 Δ΄' : '2026 Γ΄' })),
    settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [{ ...G, ...over }] } as never,
  };
}
const own = mk({ own: [11, 12] });

describe('organic from the start: the rule', () => {
  it('the men of `own` are not guests: counts, split and duty rule', () => {
    expect([...guestIds(mk())]).toEqual([11, 12, 13, 14, 15]);
    expect([...guestIds(own)]).toEqual([13, 14, 15]);
    expect(guestOf(own.settings, own.people[10])).toBeNull();
    expect(guestBlock(own.settings, own.people[10], false)).toBeNull();
    expect(guestBlock(own.settings, own.people[12], false)).toContain('δεν μοιράζεται');
    expect(splitCounts(splitOf(own)!, own.people)).toMatchObject({ organic: 12, guests: 3 });
  });
  it('the reader keeps clean ids, and no key for an empty or wrong list', () => {
    expect(readGuests([{ ...G, own: [11, 11, 'x', 1.5] }])).toEqual([{ ...G, own: [11] }]);
    expect(readGuests([{ ...G, own: [] }])).toEqual([G]);
    expect(readGuests([{ ...G, own: 'x' }])).toEqual([G]);
  });
  it('«Τέλος ΕΣΣΟ…» does not list them, so it cannot take them out', () => {
    expect(seriesMen(own.people, readGuests(own.settings.guests)[0]).map((p) => p.id)).toEqual([13, 14, 15]);
  });
  it('the command is one `setSettings`; nobody ticked removes the list', () => {
    const list = readGuests(own.settings.guests);
    expect(ownCmd(list, 0, [])).toMatchObject({ t: 'setSettings', settings: { guests: [G] } });
    expect(ownCmd(list, 0, [])).not.toHaveProperty('settings.guests.0.own');
    const r = apply(mk(), ownCmd([G], 0, [12, 11]), { today: TODAY, newId: () => 'x' });
    expect(r.state.settings.guests).toEqual([{ ...G, own: [11, 12] }]);
    expect(r.state.people).toEqual(mk().people);
    expect(ownLine(own.people, list[0])).toBe('2 της ίδιας ΕΣΣΟ είναι οργανικοί.');
    expect(ownLine(own.people, { ...G, own: [] })).toBe('');
  });
});

describe('organic from the start: the window', () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;
  beforeAll(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const none = { observe() {}, unobserve() {}, disconnect() {} };
    Object.assign(globalThis, {
      ResizeObserver: function RO() {
        return none;
      },
    });
    Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  });
  afterEach(() => {
    if (root) act(() => root!.unmount());
    host?.remove();
  });
  const btn = (t: string) =>
    [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t));
  const men = () => [
    ...document.body.querySelectorAll<HTMLInputElement>('.ui-dialog li input[type=checkbox]:not([aria-label])'),
  ];
  async function open(state: AppState) {
    const cmds: Command[] = [];
    const store = {
      state,
      today: TODAY,
      run: async (c: Command) => (cmds.push(c) ? state : null),
      audit: [],
      boot: {},
    } as never;
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    const card = React.createElement(StatefulNav, null, React.createElement(CentreCard));
    const provided = React.createElement(StoreCtx.Provider, { value: store }, card);
    await act(async () => root!.render(React.createElement(ToastProvider, null, provided)));
    return cmds;
  }
  it('lists the men of the series with the marks; a tick and «Αποθήκευση» = one command', async () => {
    const cmds = await open(own);
    expect(document.body.textContent).toContain('2 της ίδιας ΕΣΣΟ είναι οργανικοί.');
    await act(async () => btn('Ποιοι είναι οργανικοί…')!.click());
    expect(men()).toHaveLength(5);
    expect(men().filter((x) => x.checked)).toHaveLength(2);
    await act(async () =>
      men()
        .find((x) => !x.checked)!
        .click(),
    );
    await act(async () => btn('Αποθήκευση')!.click());
    expect(cmds).toHaveLength(1);
    const g = (cmds[0] as unknown as { settings: { guests: { own: number[] }[] } }).settings.guests[0];
    expect(g.own).toHaveLength(3);
    expect(g.own).toEqual(expect.arrayContaining([11, 12]));
  });
  it('no button with no man of the series, or after the end of the series', async () => {
    const none = mk();
    await open({ ...none, people: none.people.slice(0, 10) });
    expect(btn('Ποιοι είναι οργανικοί…')).toBeUndefined();
    act(() => root!.unmount());
    host!.remove();
    await open(mk({ stay: [11], to: '2026-12-28' }));
    expect(btn('Ποιοι είναι οργανικοί…')).toBeUndefined();
  });
});
