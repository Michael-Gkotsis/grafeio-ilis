// @vitest-environment jsdom
// «Θάλαμοι» of a total: one line for each office, the same numbers as at home, and a press opens that office.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { officeNodes, type OrgFile } from '../src/core/org';
import { coverageOf } from '../src/core/rooms/coverage';
import { roomStates } from '../src/core/rooms/offices';
import { RoomsScreen } from '../src/renderer/pages/rooms';
import { officeCovers, totalNoBed, totalTable, totalView } from '../src/renderer/pages/rooms/model/total';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import { OrgCtx } from '../src/renderer/shared/model/org';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model/scope';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { DAY, SELF, joinedRooms, office } from './support/room-offices';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });

const ORG: OrgFile = {
  self: office(SELF, 'Μονάδα'),
  children: [
    { ...office('a', '1ος Λόχος') },
    { ...office('b', '2ος Λόχος') },
    { ...office('n', '4ος Λόχος'), noApp: true },
  ],
  below: [{ ...office('c', '1η Διμοιρία'), up: 'b', via: 'b' }],
  remindDays: 1,
};

function table(open: string[] = []) {
  const { all, joined } = joinedRooms();
  const covers = officeCovers(roomStates(joined), DAY, undefined);
  return { all, joined, covers, t: totalTable(officeNodes(ORG, true), covers, new Set(open)) };
}

describe('the table of a total', () => {
  it('has one line for each office with its subtree, and the total of the lines', () => {
    const { all, t } = table();
    const beds = (i: number) => coverageOf(all[i].state).total.all.beds;
    expect(t.lines.map((l) => [l.line.name, l.line.beds, l.twist])).toEqual([
      ['Μονάδα', beds(0), 'closed'],
      ['1ος Λόχος', beds(1), 'closed'],
      ['2ος Λόχος', beds(2) + beds(3), 'closed'],
    ]);
    expect(t.total.beds).toBe(all.reduce((n, _, i) => n + beds(i), 0));
    expect(t.total.tonight.of).toBe(t.lines.reduce((n, l) => n + l.line.tonight.of, 0));
  });

  it('opens an office on its θάλαμοι first, then the offices under it', () => {
    const { t } = table(['b']);
    const from = t.lines.findIndex((l) => l.key === 'b');
    const under = t.lines.slice(from + 1);
    expect(under.map((l) => [l.line.name, !!l.room, l.depth, l.to])).toEqual([
      ['Θάλαμος 1', true, 1, 'b'],
      ['Θάλαμος 2', true, 1, 'b'],
      ['Στελεχών', true, 1, 'b'],
      ['Χωρίς θάλαμο', true, 1, 'b'],
      ['1η Διμοιρία', false, 1, 'c'],
    ]);
  });

  it('counts who has no bed office by office', () => {
    const { joined } = joinedRooms();
    const offices = roomStates(joined);
    const { kinds } = totalView(offices, '');
    const rows = totalNoBed(offices, '', kinds);
    expect(rows.length).toBe(offices.reduce((n, o) => n + coverageOf(o.state).total.all.noBed, 0));
    expect(new Set(rows.map((r) => r.office)).size).toBe(4);
  });
});

describe('the screen of a total', () => {
  let stop = () => {};
  afterEach(() => stop());

  function open(params: Record<string, unknown> = {}) {
    const { joined } = joinedRooms();
    const went: unknown[] = [];
    const store = { state: joined, today: DAY } as unknown as StoreValue;
    const nav = { view: 'rooms', params, set: (m: object) => went.push(m), go: () => {} } as unknown as Nav;
    const scope = {
      office: null,
      all: ORG.children,
      loading: false,
      setScope: (to: string | null, route: unknown) => went.push({ to, route }),
    } as unknown as ScopeValue;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const el = React.createElement;
    act(() =>
      root.render(
        el(
          OrgCtx.Provider,
          { value: { org: ORG, setOrg: () => {}, sentAt: undefined, reload: async () => {} } },
          el(
            ScopeCtx.Provider,
            { value: scope },
            el(StoreCtx.Provider, { value: store }, el(NavCtx.Provider, { value: nav }, el(RoomsScreen))),
          ),
        ),
      ),
    );
    stop = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host, went };
  }
  // the total is a lazy chunk
  const shown = async (host: HTMLElement, selector: string) => {
    for (let i = 0; i < 200 && !host.querySelector(selector); i++)
      await act(() => new Promise((r) => setTimeout(r, 5)));
    return host.querySelector(selector)!;
  };
  const click = (el: Element) => act(async () => void el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  const button = (host: HTMLElement, label: string) =>
    [...host.querySelectorAll('button')].find((b) => b.textContent === label)!;

  it('opens on «Πίνακας», names the office with no app and shows a θάλαμος in its office', async () => {
    const { host, went } = open({ rmK: 's' });
    await shown(host, '.cover__table');
    expect(host.querySelector('thead th')!.textContent).toBe('Γραφείο');
    expect(host.querySelector('.cover__out')!.textContent).toBe('Δεν μετράνε εδώ: 4ος Λόχος (χωρίς εφαρμογή)');
    await click(host.querySelectorAll('.cover__tw')[1]);
    await click(button(host, 'Θάλαμος 2'));
    expect(went).toEqual([{ to: 'a', route: { view: 'rooms', params: { rmK: 's', rmId: 2, rmTab: undefined } } }]);
  });

  it('draws the cards of each office and opens one there', async () => {
    const { host, went } = open({ rmTab: 'plan' });
    await shown(host, '.roomcard__open');
    const names = [...host.querySelectorAll('.roomstotal__office > h2:first-child')].map((h) => h.textContent);
    expect(names).toEqual(['Μονάδα', '1ος Λόχος', '2ος Λόχος']);
    await click(host.querySelectorAll('.roomstotal__office')[1].querySelector('.roomcard__open')!);
    expect(went).toEqual([{ to: 'a', route: { view: 'rooms', params: { rmId: 1, rmTab: undefined } } }]);
    expect(host.querySelector('.rooms__add')).toBeNull();
  });

  it('lists who has no bed with his office and no button to give one', async () => {
    const { host } = open({ rmTab: 'nobed' });
    await shown(host, '.totallist');
    expect(host.querySelector('.totallist')!.textContent).toContain('1ος Λόχος');
    expect(button(host, 'Βρες κρεβάτι')).toBeUndefined();
  });

  it('prints only «Κάλυψη» of the total: the window asks main with the scope', async () => {
    const asked: unknown[] = [];
    Object.assign(window, {
      api: {
        roomPreview: async (p: unknown) => {
          asked.push(p);
          return { css: '', warnings: [], marks: [], ms: 0, sheets: [] };
        },
      },
    });
    const { host } = open({ rmK: 's' });
    await shown(host, '.cover__table');
    await click(button(host, 'Εκτύπωση…'));
    for (let i = 0; i < 200 && !asked.length; i++) await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(asked[0]).toMatchObject({ what: 'cover', scope: 'ALL', only: 's', rooms: [] });
    expect(document.querySelector('.rprint__rooms')).toBeNull();
  });
});
