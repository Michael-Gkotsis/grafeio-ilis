// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// Improvement 1, step 2: the card «Δύο γραφεία άλλαξαν το ίδιο» on «Σήμερα»: its rows, its buttons, nothing without desks.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { addDesk, type DeskClash, type OrgFile } from '../src/core/org';
import { emptyState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { OrgCtx, StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { ClashCard } from '../src/renderer/widgets/desk-clash';
import { clashRows } from '../src/renderer/widgets/desk-clash/model/view';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const one: OrgFile = { self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: [], remindDays: 1 };
const add = (org: OrgFile, name: string, areas: string[], id: string) => { const a = addDesk(org, name, areas as never, id); if (!a.ok) throw new Error(a.error); return a.org; };
const desks = add(add(one, '2ο Γραφείο', ['duty'], 'd2'), '3ο Γραφείο', ['status'], 'd3');
const clash = (o: Partial<DeskClash> = {}): DeskClash => ({ id: 'c1', key: 'kv|notes|n1', area: 'any', desk: 'd2', other: 'd3', at: '2027-01-01T11:04:00.000Z', win: JSON.stringify({ id: 'n1', text: 'Παρασκευή 10:00', at: '2026-12-30' }), lose: JSON.stringify({ id: 'n1', text: 'Πέμπτη 10:00', at: '2026-12-30' }), ...o });

async function mount(org: OrgFile | null, deskClash: DeskClash[], runs: Command[] = []) {
  const store = { state: { ...emptyState(), deskClash }, today: '2027-01-01', run: async (c: Command) => { runs.push(c); return emptyState(); } };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(StoreCtx.Provider, { value: store as unknown as StoreValue }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(ClashCard))));
  });
}
const buttons = () => [...document.body.querySelectorAll('button')];
const click = async (label: string) => { await act(async () => { buttons().find((b) => b.textContent?.trim() === label)!.click(); }); };

describe('the rows', () => {
  it('one row for each unseen clash, with both desks; nothing without desks', () => {
    const s = { ...emptyState(), deskClash: [clash(), clash({ id: 'c2', seen: true })] };
    expect(clashRows(s, desks)).toMatchObject([{ id: 'c1', winDesk: '2ο Γραφείο', loseDesk: '3ο Γραφείο', take: 'Βάλε του 3ου Γραφείου' }]);
    expect(clashRows(s, one)).toEqual([]);
    expect(clashRows(s, null)).toEqual([]);
  });
  it('no button to put the value back when this desk may not change the area or the value was too big', () => {
    const notMine = { ...emptyState(), deskClash: [clash({ area: 'duty' })] };
    expect(clashRows(notMine, desks)[0].take).toBeNull();
    expect(clashRows(notMine, { ...desks, desk: 'd2' })[0].take).not.toBeNull();
    expect(clashRows({ ...emptyState(), deskClash: [clash({ big: true })] }, desks)[0].take).toBeNull();
  });
});

describe('the card', () => {
  it('shows the title with the count and both values; the buttons run the two commands', async () => {
    const runs: Command[] = [];
    await mount(desks, [clash()], runs);
    const text = document.body.textContent ?? '';
    expect(text).toContain('Δύο γραφεία άλλαξαν το ίδιο (1)');
    expect(text).toContain('Ισχύει: Παρασκευή 10:00');
    expect(text).toContain('Πέμπτη 10:00');
    await click('Βάλε του 3ου Γραφείου');
    await click('Εντάξει');
    expect(runs).toEqual([{ t: 'clashTake', id: 'c1' }, { t: 'clashSeen', id: 'c1' }]);
  });
  it('draws nothing in an office with one desk or with everything seen', async () => {
    await mount(one, [clash()]);
    expect(host!.innerHTML).toBe('');
    act(() => root!.unmount()); host!.remove();
    await mount(desks, [clash({ seen: true })]);
    expect(host!.innerHTML).toBe('');
  });
});
