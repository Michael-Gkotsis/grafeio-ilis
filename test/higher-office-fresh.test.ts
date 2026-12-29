// @vitest-environment jsdom
// Higher office, step 1b: a total that stays on the screen all day does not go stale, and the own office's work goes on.
//
// Purpose: a package taken while a total is shown (the list and «Σήμερα» change with no remount), a failed quiet fetch, a
//   removed office, the day's jobs under the guard, a failed read of the office file, an own page by Ctrl+K and «· όλο».
// Does NOT: test the poll of main (levels-pack) or the join of the copies (levels-all).
// Covering: app/{OrgProvider,ScopeProvider,useStoreValue}.tsx, shared/ipc/guard.ts.
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrgFile } from '../src/core/org';
import { clockChanged } from '../src/renderer/shared/lib/clock';
import type { Api } from '../src/shared/api';
import { type Opened, type OpenOpts, openApp } from './support/higher-office';

let app: Opened | null = null;
afterEach(() => {
  app?.close();
  app = null;
  vi.useRealTimers();
});

const scopeName = () => app!.text('.topbar__scope');
const total = () =>
  app!.until(() => scopeName().includes('Όλη η Μονάδα') && !!document.querySelector('.ut'), 'the total');

/** A unit whose first company sends a new package when `take()` is called: one more soldier and one more in the row. */
function arriving() {
  const state = { taken: false, fail: false, removed: false, reads: 0 };
  const opts: OpenOpts = {
    org: (o: OrgFile) => ({
      ...o,
      children: o.children.flatMap((c, i) => {
        if (state.removed) return [];
        return [i === 0 && state.taken ? { ...c, last: { ...c.last!, at: '2031-01-01T10:00:00' } } : c];
      }),
    }),
    api: (mock: Api) => ({
      orgMerged: async (root) => {
        state.reads++;
        if (state.fail) return { ok: false, error: 'χάλασε' };
        const r = await mock.orgMerged(root);
        if (!r.ok || !state.taken) return r;
        const extra = { ...r.state.people[0], id: 999999999, last: 'ΝΕΟΦΕΡΜΕΝΟΣ' };
        return { ...r, state: { ...r.state, people: [extra, ...r.state.people] } };
      },
      orgRows: async (date, root) => {
        const r = await mock.orgRows(date, root);
        if (!r.ok || !state.taken) return r;
        return { ...r, rows: r.rows.map((l) => (l.row ? { ...l, row: { ...l.row, total: 7777 } } : l)) };
      },
    }),
  };
  return { state, opts };
}

const soldiers = async () => {
  await app!.press('Στρατιώτες', '.sidenav');
  await app!.until(() => app!.text('.main h1').includes('Στρατιώτες') && app!.guarded(), 'the soldiers');
};
const type = async (input: HTMLInputElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

describe('a package taken while a total is shown', () => {
  it('changes the list of the soldiers with no remount', async () => {
    const world = arriving();
    app = await openApp(world.opts);
    await total();
    await soldiers();
    const input = document.querySelector<HTMLInputElement>('.main input')!;
    await type(input, 'ΝΕΟΦΕΡ');
    expect(app.text('.main')).not.toContain('ΝΕΟΦΕΡΜΕΝΟΣ');
    world.state.taken = true;
    await app.emitRemote();
    await app.until(() => app!.text('.main').includes('ΝΕΟΦΕΡΜΕΝΟΣ'), 'the new soldier');
    expect(document.querySelector('.main input')).toBe(input);
    expect(input.value).toBe('ΝΕΟΦΕΡ');
    expect(app.guarded()).toBe(true);
    expect(app.blocked).toEqual([]);
  });
  it('changes the table of «Σήμερα» of the total, and an event with nothing new reads no copy again', async () => {
    const world = arriving();
    app = await openApp(world.opts);
    await total();
    const page = document.querySelector('.ut')!;
    const reads = world.state.reads;
    await app.emitRemote();
    expect(world.state.reads).toBe(reads);
    world.state.taken = true;
    await app.emitRemote();
    await app.until(() => app!.text('.officetable').includes('7777'), 'the new numbers');
    expect(document.querySelector('.ut')).toBe(page);
    expect(world.state.reads).toBe(reads + 1);
    expect(app.text('.main')).not.toContain('Φόρτωση');
  });
  it('keeps the old copy when the new one cannot be read', async () => {
    const world = arriving();
    app = await openApp(world.opts);
    await total();
    await soldiers();
    const rows = app.text('.main');
    world.state.taken = true;
    world.state.fail = true;
    const reads = world.state.reads;
    await app.emitRemote();
    await app.until(() => world.state.reads > reads, 'the quiet read');
    expect(app.text('.main')).toBe(rows);
    expect(app.guarded()).toBe(true);
  });
  it('goes to the own office when no office is left', async () => {
    const world = arriving();
    app = await openApp(world.opts);
    await total();
    world.state.removed = true;
    await app.emitRemote();
    await app.until(
      () => !document.querySelector('.topbar__scope') && !document.querySelector('.ut'),
      'the own office',
    );
    expect(app.guarded()).toBe(false);
  });
});

describe('the own office under the guard', () => {
  it('runs the jobs of a new day once while a total stays on the screen', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 29, 12, 0));
    app = await openApp();
    await total();
    await soldiers();
    const ran = () => app!.calls.filter((c) => c.name === 'dayCheck');
    expect(ran()).toEqual([]);
    vi.setSystemTime(new Date(2026, 11, 30, 12, 0));
    await act(async () => clockChanged());
    await app.until(() => ran().length > 0, 'the day check');
    expect(ran()).toEqual([{ name: 'dayCheck', guarded: true }]);
    expect(app.blocked).toEqual([]);
    expect(app.text('.main h1')).toContain('Στρατιώτες');
  });
  it('opens on itself when the office file cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    app = await openApp({
      api: () => ({
        orgRead: async () => {
          throw new Error('χάλασε');
        },
      }),
    });
    await app.until(
      () => !!document.querySelector('.sidenav') && app!.text('.main h1').includes('Σήμερα'),
      'the own day',
    );
    expect(app.text('.main')).not.toContain('Φόρτωση');
    expect(app.guarded()).toBe(false);
    vi.restoreAllMocks();
  });
  it('opens an own page with Ctrl+K from the total', async () => {
    app = await openApp();
    await total();
    await soldiers();
    await act(async () =>
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })),
    );
    await app.until(() => !!document.querySelector('.picker__list'), 'the palette');
    const input = document.activeElement as HTMLInputElement;
    await type(input, 'Επίπεδο γραφείου');
    const row = () =>
      [...document.querySelectorAll<HTMLElement>('.picker__opt')].find((o) => o.textContent!.startsWith('Ρυθμίσεις'));
    await app.until(() => !!row(), 'the settings row');
    await act(async () => row()!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await app.until(() => app!.text('.main h1').includes('Ρυθμίσεις'), 'the settings');
    expect(app.guarded()).toBe(false);
    expect(app.blocked).toEqual([]);
  });
  it('shows no job of its own on «<office> · όλο»', async () => {
    app = await openApp({
      org: (o) => ({
        ...o,
        below: [
          {
            id: 'd1',
            level: 'company',
            name: '1η Διμοιρία',
            up: o.children[0].id,
            via: o.children[0].id,
            last: o.children[0].last,
          },
        ],
      }),
    });
    await total();
    await app.press('', '.topbar__scope');
    await app.press('· όλο', '.more__menu');
    await app.until(() => scopeName().includes('· όλο') && !!document.querySelector('.ut'), 'the part of the tree');
    expect(app.text('.main')).not.toContain('Οι δουλειές της μέρας');
  });
});
