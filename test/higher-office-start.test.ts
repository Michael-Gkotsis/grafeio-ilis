// @vitest-environment jsdom
// Higher office, step 1: an office with offices below opens on their total, and its own pages stay its own.
//
// Purpose: the start scope (with offices, without, on a desk that is not the main one), the own pages in the menu and in
//   every scope, the order of the guard against the page, the way back to the chosen scope, and that no banner is left.
// Does NOT: compute the numbers of «Σήμερα» of all offices (levels-all) or decide the guard per method (levels-scope).
// Covering: app/ScopeProvider.tsx, app/OwnPageScope.tsx, app/ScopeBanner.tsx.
import { afterEach, describe, expect, it } from 'vitest';
import { type Opened, openApp } from './support/higher-office';

let app: Opened | null = null;
afterEach(() => {
  app?.close();
  app = null;
});

const scopeName = () => app!.text('.topbar__scope');
const total = () =>
  app!.until(() => scopeName().includes('Όλη η Μονάδα') && !!document.querySelector('.ut'), 'the total');
const menu = (label: string) => app!.press(label, '.sidenav');

describe('the start', () => {
  it('opens on the total when there are offices below, with no page of the own office before it', async () => {
    app = await openApp();
    await total();
    expect(app.guarded()).toBe(false); // «Σήμερα» of all offices is a page of the own office too
    expect(app.text('.main')).not.toContain('Γύρνα στο γραφείο σου');
    expect(document.querySelector('.main .next-step--info')).toBeNull();
  });
  it('stays on the own office with nothing below', async () => {
    app = await openApp({ hasOffices: false, org: (o) => ({ ...o, children: [] }) });
    await app.until(() => !!document.querySelector('.sidenav'), 'the shell');
    expect(document.querySelector('.topbar__scope')).toBeNull();
    expect(document.querySelector('.ut')).toBeNull();
  });
  it('stays on the own office on a desk that is not the main one', async () => {
    app = await openApp({
      hasOffices: false,
      org: (o) => ({
        ...o,
        desks: [
          { id: 'main', name: 'Κύριο' },
          { id: 'd2', name: '2ο', areas: ['duty'] },
        ],
        desk: 'd2',
      }),
    });
    await app.until(() => !!document.querySelector('.sidenav'), 'the shell');
    expect(document.querySelector('.ut')).toBeNull();
    expect(app.calls.some((c) => c.name === 'orgMerged')).toBe(false);
  });
});

describe('the pages of the own office under the total', () => {
  it('are in the menu, run on the own store with the guard off, and the total comes back after them', async () => {
    app = await openApp();
    await total();
    const rows = app.text('.sidenav');
    for (const own of ['Ανταλλαγή', 'Έντυπα', 'Ημερήσια Διαταγή', 'Σημειώσεις', 'Ρυθμίσεις'])
      expect(rows).toContain(own);
    for (const [row, title] of [
      ['Ρυθμίσεις', 'Ρυθμίσεις'],
      ['Ανταλλαγή', 'Ανταλλαγή'],
      ['Έντυπα', 'Έντυπα'],
    ]) {
      await menu(row);
      await app.until(() => app!.text('.main h1').includes(title), title);
      expect(app.guarded()).toBe(false);
      expect(scopeName()).toContain('μόνη της');
      expect(scopeName()).not.toContain('Όλη η Μονάδα');
    }
    expect(app.blocked).toEqual([]); // the guard was off before the effects of each page
    // the guard is on before the copy screen is drawn
    const drawnOpen: string[] = [];
    const watch = new MutationObserver(() => {
      const h1 = app!.text('.main h1');
      if (h1.includes('Στρατιώτες') && !app!.guarded()) drawnOpen.push(h1);
    });
    watch.observe(document.body, { childList: true, subtree: true });
    await menu('Στρατιώτες');
    await app.until(() => app!.text('.main h1').includes('Στρατιώτες'), 'the soldiers');
    watch.disconnect();
    expect(drawnOpen).toEqual([]);
    expect(app.guarded()).toBe(true);
    expect(scopeName()).toContain('Όλη η Μονάδα');
    expect(app.blocked).toEqual([]);
  });
});

describe('one office below', () => {
  it('has no banner, and one line only when its data is late', async () => {
    app = await openApp();
    await total();
    const choose = async (name: string) => {
      await app!.press('', '.topbar__scope');
      await app!.press(name, '.more__menu');
    };
    await choose('3ος');
    await app.until(() => app!.text('.main').includes('Τα στοιχεία αυτού του γραφείου είναι της'), 'the late line');
    expect(app.text('.main')).not.toContain('Γύρνα στο γραφείο σου');
    await choose('1ος');
    await app.until(() => scopeName().includes('1ος') && !!document.querySelector('.main h1'), 'the first office');
    expect(app.text('.main')).not.toContain('Τα στοιχεία αυτού του γραφείου');
    expect(app.text('.main')).not.toContain('Βλέπεις');
  });
});
